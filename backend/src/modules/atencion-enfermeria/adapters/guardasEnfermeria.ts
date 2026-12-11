import type { RequestHandler } from 'express';
import { authenticateJWT, authorizeRoles } from '../../../shared/http/auth';
import {
  resolverProfesionalActor,
  soloAutor,
  type ProfesionalesDelActor,
} from '../../../shared/http/actor';

/** Quién es el autor (profesional) de un registro, o null si no existe. */
export type AutorDe = (id: number) => Promise<number | null | undefined>;

export interface GuardasEnfermeria {
  /** Sesión + rol asistencial + usuario vinculado a un profesional activo. Va en `router.use`. */
  base: RequestHandler[];
  /** Escritura de prescripciones y protocolos: solo Médico. */
  soloMedico: RequestHandler;
  /** Administrar una dosis: solo Enfermero. */
  soloEnfermero: RequestHandler;
  /** Modificar/borrar un registro: solo su autor. */
  autorNota: RequestHandler;
  autorSignosVitales: RequestHandler;
}

export function crearGuardasEnfermeria(
  profesionales: ProfesionalesDelActor,
  autores: { nota: AutorDe; signosVitales: AutorDe },
): GuardasEnfermeria {
  return {
    base: [
      authenticateJWT,
      authorizeRoles('Médico', 'Enfermero'),
      resolverProfesionalActor(profesionales),
    ],
    soloMedico: authorizeRoles('Médico'),
    soloEnfermero: authorizeRoles('Enfermero'),
    autorNota: soloAutor(autores.nota),
    autorSignosVitales: soloAutor(autores.signosVitales),
  };
}
