import { Router } from 'express';
import { InternacionController } from './InternacionController';
import {
  authenticateJWT,
  authorizeRoles,
} from '../../../shared/http/auth';
import { resolverProfesionalActor, type ProfesionalesDelActor } from '../../../shared/http/actor';

export const createInternacionRoutes = (
  controller: InternacionController,
  profesionales: ProfesionalesDelActor
) => {
  const router = Router();

  // Datos clínicos: sesión + rol asistencial + usuario vinculado a un profesional activo.
  // El actor se deriva de req.user; ningún id de usuario/profesional se toma del cliente.
  router.use(authenticateJWT);
  router.use(authorizeRoles('Médico', 'Enfermero'));
  router.use(resolverProfesionalActor(profesionales));

  // Registrar una internación
  router.post('/', (req, res) => controller.crear(req, res));

  // Listar todas las internaciones
  router.get('/', (req, res) => controller.listar(req, res));

  // Obtener una internación
  router.get('/:id', (req, res) => controller.obtener(req, res));

  // Alta médica: finaliza la internación y libera la cama
  router.post('/:id/alta', (req, res) => controller.finalizar(req, res));

  return router;
};
