import { Router } from 'express';
import { IndicacionController } from './IndicacionController';
import { fijarActorEnBody, quitarDelBody } from '../../../shared/http/actor';
import type { GuardasEnfermeria } from './guardasEnfermeria';

export const createIndicacionRoutes = (
  controller: IndicacionController,
  guardas: GuardasEnfermeria
) => {
  const router = Router();

  router.use(...guardas.base);

  // Registrar una indicación: solo Médico; el profesional es el autenticado
  router.post('/', guardas.soloMedico, fijarActorEnBody('profesionalId'), (req, res) =>
    controller.crear(req, res)
  );

  // Listar todas las indicaciones
  router.get('/', (req, res) => controller.listar(req, res));

  // Buscar indicaciones por internación
  router.get('/internacion/:internacionId', (req, res) =>
    controller.listarPorInternacion(req, res)
  );

  // Actualizar una indicación: solo Médico; no se reasigna autor ni internación
  router.put(
    '/:id',
    guardas.soloMedico,
    quitarDelBody('id', 'profesionalId', 'internacionId'),
    (req, res) => controller.actualizar(req, res)
  );

  return router;
};
