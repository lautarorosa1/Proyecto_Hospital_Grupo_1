import type { NextFunction, Request, RequestHandler, Response } from 'express';
import {
  authenticateJWT,
  authorizeRoles,
  esAdministrador,
} from '../../../shared/http/auth';
import { BadRequestError } from '../../../shared/errors';
import {
  profesionalAutenticado,
  resolverProfesionalActor,
  type ProfesionalesDelActor
} from '../../../shared/http/actor';
import type { AccesoPacienteService } from '../application/AccesoPacienteService';

/** Guardas de las rutas de Historia Clínica, ya armadas para un recurso concreto. */
export interface GuardasRutaPaciente {
  /** Sesión + rol asistencial + usuario vinculado a un profesional activo. Va en `router.use`. */
  base: RequestHandler[];
  /** Rutas `/paciente/:pacienteId`: valida la relación con ese paciente. */
  porParam: RequestHandler;
  /** `POST /`: valida la relación con el `pacienteId` del body. */
  porBody: RequestHandler;
  /** Rutas `/:id`: carga el registro, toma SU paciente y valida la relación. */
  porRecurso: RequestHandler;
}

export const ROLES_HISTORIA_CLINICA = ['Médico', 'Enfermero'] as const;

function pacienteIdValido(raw: unknown, campo: string): number {
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0) {
    throw new BadRequestError(`${campo} debe ser un entero positivo`);
  }
  return n;
}

export function crearGuardasPaciente(
  profesionales: ProfesionalesDelActor,
  acceso: Pick<AccesoPacienteService, 'exigirAcceso'>,
  /** Carga un registro por id y devuelve su paciente (lanza 404 si no existe). */
  obtenerPaciente?: (id: number) => Promise<{ pacienteId: number }>,
): GuardasRutaPaciente {
  const verificar =
    (leerPaciente: (req: Request) => Promise<number> | number): RequestHandler =>
    async (req: Request, _res: Response, next: NextFunction) => {
      try {
        // El Administrador accede a la historia clínica de cualquier paciente
        if (esAdministrador(req.user)) return next();
        const pacienteId = await leerPaciente(req);
        await acceso.exigirAcceso(profesionalAutenticado(req).id, pacienteId);
        next();
      } catch (err) {
        next(err);
      }
    };

  return {
    base: [
      authenticateJWT,
      authorizeRoles(...ROLES_HISTORIA_CLINICA),
      resolverProfesionalActor(profesionales),
    ],
    porParam: verificar((req) => pacienteIdValido(req.params.pacienteId, 'pacienteId')),
    porBody: verificar((req) =>
      pacienteIdValido((req.body as { pacienteId?: unknown } | undefined)?.pacienteId, 'pacienteId'),
    ),
    porRecurso: verificar(async (req) => {
      if (!obtenerPaciente) throw new Error('Ruta por recurso sin cargador de paciente');
      const id = pacienteIdValido(req.params.id, 'id');
      // El paciente sale del REGISTRO guardado, nunca de lo que mande el cliente.
      return (await obtenerPaciente(id)).pacienteId;
    }),
  };
}
