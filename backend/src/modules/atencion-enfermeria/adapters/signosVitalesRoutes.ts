
import { Router } from 'express';
import { SignosVitalesController } from './SignosVitalesController';
import { fijarActorEnBody, quitarDelBody } from '../../../shared/http/actor';
import type { GuardasEnfermeria } from './guardasEnfermeria';

export function createSignosVitalesRoutes(
  controller: SignosVitalesController,
  guardas: GuardasEnfermeria
): Router {
  const router = Router();

  router.use(...guardas.base);

  // Registrar signos vitales: quien los toma es SIEMPRE el profesional autenticado
  router.post('/', fijarActorEnBody('profesionalId'), controller.registrar);

  // Buscar signos vitales por internación
  router.get('/internacion/:internacionId', controller.buscarPorInternacion);

  // Solo el autor modifica o elimina su registro; no se reasigna autor ni internación
  router.put(
    '/:id',
    guardas.autorSignosVitales,
    quitarDelBody('id', 'profesionalId', 'internacionId'),
    controller.actualizar
  );
  router.delete('/:id', guardas.autorSignosVitales, controller.eliminar);

  // Buscar signos vitales por ID
  router.get('/:id', controller.buscarPorId);

  return router;
}
