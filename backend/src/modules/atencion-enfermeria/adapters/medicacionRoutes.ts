
import { Router } from 'express';
import { MedicacionController } from './MedicacionController';
import { fijarActorEnBody, quitarDelBody } from '../../../shared/http/actor';
import type { GuardasEnfermeria } from './guardasEnfermeria';

export const createMedicacionRoutes = (
  controller: MedicacionController,
  guardas: GuardasEnfermeria
): Router => {
  const router = Router();

  router.use(...guardas.base);

  // Registrar una medicación (prescripción): solo Médico; el profesional es el autenticado
  router.post('/', guardas.soloMedico, fijarActorEnBody('profesionalId'), controller.registrar);

  // Consultar todas las medicaciones
  router.get('/', controller.listar);

  // Consultar medicaciones por internación
  router.get('/internacion/:internacionId', controller.buscarPorInternacion);

  // Actualizar una medicación: solo Médico; no se reasigna autor ni internación
  router.put(
    '/:id',
    guardas.soloMedico,
    quitarDelBody('id', 'profesionalId', 'internacionId'),
    controller.actualizar
  );

  return router;
};
