import { Router } from 'express';
import { PacienteController } from './PacienteController';
import { authenticateJWT, authorizeRoles } from '../../../../shared/http/auth';

export function createPacienteRoutes(pacienteController: PacienteController): Router {
  const router = Router();

  // Datos personales y de salud: sesión obligatoria. Roles según las pantallas del front.
  router.use(authenticateJWT);
  const lectura = authorizeRoles('Médico', 'Enfermero', 'Recepcionista', 'Administrativo');
  const escritura = authorizeRoles('Recepcionista', 'Administrativo');

  router.get('/', lectura, pacienteController.getAll);
  router.get('/:id', lectura, pacienteController.getById);
  router.post('/', escritura, pacienteController.create);
  router.put('/:id', escritura, pacienteController.update);
  router.delete('/:id', escritura, pacienteController.remove);

  return router;
}
