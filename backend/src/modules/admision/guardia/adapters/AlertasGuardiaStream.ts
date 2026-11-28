import { Request, Response, NextFunction } from 'express';
import type { IEventBus } from '../../../../shared/domain/events/IEventBus';
import { DomainEvents } from '../../../../shared/domain/events/DomainEvents';
import { ForbiddenError } from '../../../../shared/errors';
import { profesionalIdObjetivo } from '../../../../shared/http/actor';
import { esAdministrador } from '../../../../shared/http/auth';
import { SseChannel } from '../../../../shared/infrastructure/sse/SseChannel';

/** Si viene, el monitor solo recibe alertas dirigidas a ese médico. */
type FiltroMonitor = { profesionalId?: number };

/**
 * Canal de alertas en tiempo real hacia los monitores de los médicos de guardia
 * (Server-Sent Events: sin dependencias extra, el front usa `EventSource`).
 *
 *   GET /guardia/alertas/stream                    -> monitor general de la guardia
 *   GET /guardia/alertas/stream?profesionalId=me   -> mis alertas (también acepta mi propio id)
 *
 * Emite dos tipos de evento:
 *   - `riesgo_vital`:   triaje Código Rojo en la guardia (Admisión).
 *   - `signos_vitales`: temperatura > 39 °C en un paciente internado (Enfermería).
 */
export class AlertasGuardiaStream {
  private readonly canal = new SseChannel<FiltroMonitor>((req) => {
    // Objeto escuchado: sin filtro = monitor general (roles asistenciales, validado en la ruta);
    // con `profesionalId` solo se puede escuchar el propio (o `me`). Nunca el de otro médico
    // (salvo el Administrador, que puede escuchar el de cualquiera).
    const pedido = req.query.profesionalId;
    if (typeof pedido === 'string' && pedido) {
      const profesionalId = profesionalIdObjetivo(req, pedido);
      if (!esAdministrador(req.user) && pedido !== 'me' && pedido !== String(profesionalId)) {
        throw new ForbiddenError('No podés escuchar las alertas de otro profesional');
      }
      return { profesionalId };
    }
    return {};
  });

  constructor(bus: IEventBus) {
    bus.subscribe(DomainEvents.ALERTA_RIESGO_VITAL, (e) =>
      this.canal.difundir(
        'riesgo_vital',
        e,
        (f) =>
          f.profesionalId === undefined ||
          e.medicosDestinatarios.includes(f.profesionalId),
      ),
    );

    // Enfermería → médico de guardia. El modelo no asigna médicos a sectores,
    // así que la alerta llega a todos los monitores de guardia con el sector
    // en el payload para que cada médico identifique si le corresponde.
    bus.subscribe(DomainEvents.SIGNOS_VITALES_ALERTA, (e) =>
      this.canal.difundir('signos_vitales', e),
    );
  }

  suscribir = (req: Request, res: Response, next: NextFunction) =>
    this.canal.suscribir(req, res, next);
}
