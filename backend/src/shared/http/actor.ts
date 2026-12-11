import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from '../errors';
import { esAdministrador } from './auth';

/**
 * Profesional que está actuando, derivado SIEMPRE del usuario autenticado
 * (req.user, que sale del JWT firmado). Nunca se lee del body, query ni params.
 */
export interface ProfesionalActor {
  id: number;
  usuarioId: string;
  nombre: string;
  apellido: string;
  tipoProfesional: string;
}

/**
 * Puerto que necesita el middleware: buscar el profesional vinculado a un usuario.
 * Lo implementa la fachada de Profesionales (profesionalModule.api) por tipado estructural.
 */
export interface ProfesionalesDelActor {
  findByUsuarioId(usuarioId: string): Promise<{
    id: number;
    nombre: string;
    apellido: string;
    tipoProfesional: string;
    estado: string;
  } | null>;
}

declare global {
  namespace Express {
    interface Request {
      profesional?: ProfesionalActor;
    }
  }
}

/** Id del usuario autenticado (uuid de IAM). Falla con 401 si no hay sesión. */
export function usuarioAutenticado(req: Request): string {
  if (!req.user?.userId) throw new UnauthorizedError();
  return req.user.userId;
}

/** Profesional vinculado al usuario autenticado. Falla con 403 si el middleware no lo resolvió. */
export function profesionalAutenticado(req: Request): ProfesionalActor {
  if (!req.profesional) {
    throw new ForbiddenError('El usuario no está vinculado a un profesional');
  }
  return req.profesional;
}

/**
 * Profesional sobre el que se opera en una ruta con `:profesionalId` (o query equivalente).
 *
 *  - Usuario común: SIEMPRE el profesional autenticado; `pedido` se ignora (la ruta ya validó
 *    que sea el propio con `soloPropioProfesional`).
 *  - Administrador: el `pedido` si viene (puede operar sobre cualquier profesional); si no viene
 *    o es `me`, su propio profesional vinculado (403 si no tiene).
 */
export function profesionalIdObjetivo(req: Request, pedido?: unknown): number {
  if (esAdministrador(req.user) && pedido !== undefined && pedido !== null && pedido !== '' && pedido !== 'me') {
    const n = Number(pedido);
    if (!Number.isSafeInteger(n) || n <= 0) throw new BadRequestError('profesionalId inválido');
    return n;
  }
  return profesionalAutenticado(req).id;
}

/**
 * Vincula Usuario ↔ Profesional: busca el profesional cuyo `usuarioId` es el del
 * token y lo deja en `req.profesional`. Debe ir DESPUÉS de `authenticateJWT`.
 *
 *  - Sin profesional vinculado → 403.
 *  - Profesional que no está activo (baja / licencia) → 403.
 *  - Administrador: nunca se rechaza. Si está vinculado a un profesional activo actúa como tal;
 *    si no, sigue sin `req.profesional` (ver `profesionalIdObjetivo` y `fijarActorEnBody`).
 */
export function resolverProfesionalActor(
  profesionales: ProfesionalesDelActor,
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const usuarioId = usuarioAutenticado(req);
      const profesional = await profesionales.findByUsuarioId(usuarioId);
      if (esAdministrador(req.user)) {
        if (profesional && profesional.estado === 'activo') {
          req.profesional = {
            id: profesional.id,
            usuarioId,
            nombre: profesional.nombre,
            apellido: profesional.apellido,
            tipoProfesional: profesional.tipoProfesional,
          };
        }
        return next();
      }
      if (!profesional) {
        throw new ForbiddenError('El usuario no está vinculado a un profesional');
      }
      if (profesional.estado !== 'activo') {
        throw new ForbiddenError('El profesional no está activo');
      }
      req.profesional = {
        id: profesional.id,
        usuarioId,
        nombre: profesional.nombre,
        apellido: profesional.apellido,
        tipoProfesional: profesional.tipoProfesional,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Valida la pertenencia del recurso: el `:profesionalId` de la URL solo puede ser
 * el del propio actor (o el alias `me`). Cualquier otro valor → 403.
 * Los controladores igual usan `profesionalAutenticado(req).id` y nunca el param.
 */
export function soloPropioProfesional(param = 'profesionalId'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      // El Administrador puede operar sobre cualquier profesional
      if (esAdministrador(req.user)) return next();
      const actor = profesionalAutenticado(req);
      const pedido = String(req.params[param] ?? '');
      if (pedido !== 'me' && pedido !== String(actor.id)) {
        throw new ForbiddenError('No podés operar en nombre de otro profesional');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Fija en el body los campos que identifican al actor (p. ej. `profesionalId`, `enfermeroId`) con
 * el del profesional AUTENTICADO. Lo que mande el cliente en esos campos se pisa: nadie puede
 * registrar algo a nombre de otro.
 *
 * Excepción: el Administrador sin profesional vinculado no tiene id propio, así que el campo
 * queda como lo mandó (indica a nombre de quién se registra). Si está vinculado, se pisa igual.
 */
export function fijarActorEnBody(...campos: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.profesional && esAdministrador(req.user)) return next();
      const { id } = profesionalAutenticado(req);
      const body =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      for (const campo of campos) body[campo] = id;
      req.body = body;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Descarta del body los campos que un cliente no puede modificar en una actualización
 * (autor del registro, paciente o internación a la que pertenece): un registro no se
 * "reasigna" a otro profesional ni se mueve a otro paciente.
 */
export function quitarDelBody(...campos: string[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      for (const campo of campos) delete (req.body as Record<string, unknown>)[campo];
    }
    next();
  };
}

/**
 * Pertenencia de un registro: solo su autor puede modificarlo o borrarlo.
 * `autorDe` devuelve el profesional autor del `:id` (o null si no existe → 404).
 */
export function soloAutor(
  autorDe: (id: number) => Promise<number | null | undefined>,
  param = 'id',
): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      // El Administrador puede modificar cualquier registro (sigue validando que exista)
      const admin = esAdministrador(req.user);
      const id = Number(req.params[param]);
      if (!Number.isSafeInteger(id) || id <= 0) throw new BadRequestError(`${param} inválido`);
      const autor = await autorDe(id);
      if (autor === null || autor === undefined) throw new NotFoundError('Registro no encontrado');
      if (!admin && autor !== profesionalAutenticado(req).id) {
        throw new ForbiddenError('Solo el autor del registro puede modificarlo');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
