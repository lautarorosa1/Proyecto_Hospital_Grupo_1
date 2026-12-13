import type { NextFunction, Request, Response } from 'express';
import { TooManyRequestsError, UnauthorizedError } from '../../errors';

const HEARTBEAT_MS = 25_000;
/** Si un cliente acumula más que esto sin leer, se lo corta (consumidor lento). */
const MAX_BUFFER_BYTES = 1_000_000;

const entero = (valor: string | undefined, porDefecto: number): number => {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : porDefecto;
};

/** Límites de conexiones. Se pueden ajustar por entorno sin tocar código. */
export interface SseLimites {
  /** Conexiones simultáneas en todo el canal. */
  maxTotal: number;
  /** Conexiones simultáneas por usuario autenticado en este canal. */
  maxPorUsuario: number;
  /** Conexiones simultáneas por IP en este canal (varios puestos pueden compartir NAT). */
  maxPorIp: number;
  /** Vida máxima de una conexión. El cliente reconecta y se revalida la sesión. */
  timeoutMs: number;
}

export const LIMITES_SSE_POR_DEFECTO: SseLimites = {
  maxTotal: entero(process.env.SSE_MAX_TOTAL, 500),
  maxPorUsuario: entero(process.env.SSE_MAX_POR_USUARIO, 5),
  maxPorIp: entero(process.env.SSE_MAX_POR_IP, 30),
  timeoutMs: entero(process.env.SSE_TIMEOUT_MS, 30 * 60_000),
};

interface Cliente<F> {
  res: Response;
  filtro: F;
  usuarioId: string;
  ip: string;
  cerrar: () => void;
}

/**
 * Canal de Server-Sent Events reutilizable (monitores en tiempo real).
 *
 * Seguridad (se aplica ANTES de abrir la conexión):
 *  - Exige sesión: `req.user` lo completa `authenticateJWT` en la ruta. Si falta,
 *    el canal responde 401 y no abre nada (falla cerrado aunque la ruta olvide el middleware).
 *  - `leerFiltro` interpreta y VALIDA el objeto escuchado (puede lanzar 400/403).
 *  - Límites de conexiones por usuario, por IP y totales (429).
 *  - Timeout total: la conexión se cierra al llegar a `timeoutMs` o al vencer el token,
 *    lo que ocurra primero; el cliente reconecta y vuelve a autenticarse.
 *
 * `aceptar` decide si un mensaje le llega a ese cliente.
 */
export class SseChannel<F = undefined> {
  private readonly clientes = new Set<Cliente<F>>();
  private readonly limites: SseLimites;

  constructor(
    private readonly leerFiltro: (req: Request) => F = () => undefined as F,
    limites: Partial<SseLimites> = {},
  ) {
    this.limites = { ...LIMITES_SSE_POR_DEFECTO, ...limites };
  }

  difundir(
    evento: string,
    datos: unknown,
    aceptar: (filtro: F) => boolean = () => true,
  ): void {
    const mensaje = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;
    for (const c of [...this.clientes]) {
      if (!aceptar(c.filtro)) continue;
      try {
        if (c.res.writableLength > MAX_BUFFER_BYTES) {
          c.cerrar(); // no lee: no se acumula memoria por él
          continue;
        }
        c.res.write(mensaje);
      } catch {
        c.cerrar();
      }
    }
  }

  get cantidadClientes(): number {
    return this.clientes.size;
  }

  private contar(campo: 'usuarioId' | 'ip', valor: string): number {
    let n = 0;
    for (const c of this.clientes) if (c[campo] === valor) n++;
    return n;
  }

  suscribir = (req: Request, res: Response, next: NextFunction) => {
    try {
      // 1. Autenticación antes de abrir nada
      const usuarioId = req.user?.userId;
      if (!usuarioId) throw new UnauthorizedError();

      // 2. Objeto escuchado (lanza 400/403 si no corresponde)
      const filtro = this.leerFiltro(req);

      // 3. Límites de conexiones
      const ip = req.ip ?? 'desconocida';
      if (
        this.clientes.size >= this.limites.maxTotal ||
        this.contar('usuarioId', usuarioId) >= this.limites.maxPorUsuario ||
        this.contar('ip', ip) >= this.limites.maxPorIp
      ) {
        res.setHeader('Retry-After', '30');
        throw new TooManyRequestsError();
      }

      // 4. Vida máxima: timeout total o vencimiento del token
      const msHastaVencer =
        req.user?.exp !== undefined ? req.user.exp * 1000 - Date.now() : Infinity;
      if (msHastaVencer <= 0) throw new UnauthorizedError('Token inválido o expirado');
      const vidaMs = Math.min(this.limites.timeoutMs, msHastaVencer);

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 3000\n\n');

      let heartbeat: ReturnType<typeof setInterval> | undefined;
      let vencimiento: ReturnType<typeof setTimeout> | undefined;
      let abierto = true;

      const cliente: Cliente<F> = {
        res,
        filtro,
        usuarioId,
        ip,
        cerrar: () => {
          if (!abierto) return;
          abierto = false;
          clearInterval(heartbeat);
          clearTimeout(vencimiento);
          this.clientes.delete(cliente);
          if (!res.writableEnded) res.end();
        },
      };
      this.clientes.add(cliente);

      // Comentario periódico para que proxies y balanceadores no corten la conexión.
      heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          cliente.cerrar();
        }
      }, HEARTBEAT_MS);
      // Los temporizadores de un cliente no deben mantener vivo el proceso
      heartbeat.unref?.();

      vencimiento = setTimeout(() => {
        try {
          res.write('event: cierre\ndata: {"motivo":"timeout"}\n\n');
        } catch {
          /* el cliente ya no está */
        }
        cliente.cerrar();
      }, vidaMs);
      vencimiento.unref?.();

      req.on('close', cliente.cerrar);
      res.on('close', cliente.cerrar);
    } catch (err) {
      next(err);
    }
  };
}
