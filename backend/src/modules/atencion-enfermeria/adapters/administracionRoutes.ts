import { Router } from 'express';
import { AdministracionController } from './AdministracionController';
import { fijarActorEnBody } from '../../../shared/http/actor';
import type { GuardasEnfermeria } from './guardasEnfermeria';

export const createAdministracionRoutes = (
  controller: AdministracionController,
  guardas: GuardasEnfermeria
): Router => {
  const router = Router();

  // Sesión + rol asistencial + profesional vinculado
  router.use(...guardas.base);

  // Confirmar la administración de una dosis prescrita: solo Enfermero, y el enfermero
  // que figura en el registro es SIEMPRE el autenticado (el del body se pisa)
  router.post('/', guardas.soloEnfermero, fijarActorEnBody('enfermeroId'), controller.administrar);

  // Dosis administradas por internación
  router.get('/internacion/:internacionId', controller.buscarPorInternacion);

  return router;
};
