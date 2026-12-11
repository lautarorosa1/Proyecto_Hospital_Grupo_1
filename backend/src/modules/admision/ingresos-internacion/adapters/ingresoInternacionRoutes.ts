import { Router } from 'express';
import { IngresoInternacionController } from './IngresoInternacionController';
import { authenticateJWT, authorizeRoles } from '../../../../shared/http/auth';

export function createIngresoInternacionRoutes(
  controller: IngresoInternacionController,
): Router {
  const router = Router();
  // El usuario que confirma el ingreso queda en la trazabilidad: exige sesión.
  router.use(authenticateJWT);
  router.use(authorizeRoles('Médico', 'Enfermero', 'Recepcionista', 'Administrativo'));
  router.post('/', controller.confirmar);
  return router;
}
