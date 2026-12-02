import { Router } from 'express';
import {
  authenticateJWT,
  authorizeRoles,
} from '../../../shared/http/auth';
import { CamaController } from './CamaController';
import { CamasStream } from './CamasStream';

/** Roles que operan o consultan el mapa de camas (los mismos que la pantalla del front). */
const ROLES_MAPA_CAMAS = [
  'Administrador',
  'Médico',
  'Enfermero',
  'Recepcionista',
  'Administrativo',
  'Maestranza',
] as const;

export function createCamaRoutes(
  camaController: CamaController,
  camasStream?: CamasStream,
): Router {
  const router = Router();

  // El usuario que figura en el historial de cambios es el autenticado: todo exige sesión.
  router.use(authenticateJWT);

  // Monitores en tiempo real: antes de "/:id"
  // (ya autenticado por router.use) + rol que ve el mapa de camas
  if (camasStream) {
    router.get('/eventos/stream', authorizeRoles(...ROLES_MAPA_CAMAS), camasStream.suscribir);
  }

  router.get('/', camaController.mapa);
  router.post('/', authorizeRoles('Administrativo'), camaController.crear);
  router.get('/:id', camaController.obtener);
  router.put('/:id/ubicacion', authorizeRoles('Enfermero', 'Administrativo'), camaController.mover);
  router.post('/:id/asignaciones', authorizeRoles('Médico', 'Enfermero'), camaController.asignar);
  // Ocupada → En limpieza manual: solo Administrador (el alta médica usa liberarPorAlta)
  router.post(
    '/:id/limpieza',
    authorizeRoles('Administrador'),
    camaController.pasarAEnLimpieza,
  );
  router.put(
    '/:id/estado',
    authorizeRoles('Enfermero', 'Administrativo', 'Maestranza'),
    camaController.cambiarEstado,
  );

  return router;
}