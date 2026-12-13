import { Router } from 'express';
import { HorarioController } from './HorarioController';

// Se monta bajo el mismo prefijo que profesionales:
//   app.use('/profesionales', horarioModule.routes)
// y queda como GET/PUT /profesionales/:profesionalId/horarios
import { authenticateJWT, authorizeRoles } from '../../../../shared/http/auth';

export function createHorarioRoutes(horarioController: HorarioController): Router {
  const router = Router();

  // Sesión obligatoria. Consultar: personal; modificar la agenda de un profesional: Administrativo.
  router.use(authenticateJWT);
  router.get(
    '/:profesionalId/horarios',
    authorizeRoles('Médico', 'Enfermero', 'Recepcionista', 'Administrativo'),
    horarioController.getByProfesional,
  );
  router.put('/:profesionalId/horarios', authorizeRoles('Administrativo'), horarioController.guardar);
  return router;
}
