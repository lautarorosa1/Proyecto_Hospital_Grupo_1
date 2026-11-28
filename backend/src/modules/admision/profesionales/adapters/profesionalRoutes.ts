import { Router } from 'express';
import { ProfesionalController } from './ProfesionalController';
import { authenticateJWT, authorizeRoles } from '../../../../shared/http/auth';

export function createProfesionalRoutes(
  profesionalController: ProfesionalController,
): Router {
  const router = Router();

  // Sesión obligatoria. Consultar: personal asistencial y administrativo; gestionar: Administrativo.
  router.use(authenticateJWT);
  const lectura = authorizeRoles('Médico', 'Enfermero', 'Recepcionista', 'Administrativo');
  const gestion = authorizeRoles('Administrativo');

  router.get('/', lectura, profesionalController.getAll);
  router.get('/:id', lectura, profesionalController.getById);
  router.post('/', gestion, profesionalController.create);
  router.put('/:id', gestion, profesionalController.update);
  router.delete('/:id', gestion, profesionalController.remove);

  return router;
}
