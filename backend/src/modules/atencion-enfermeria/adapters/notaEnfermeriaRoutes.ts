
import { Router } from 'express';
import { NotaEnfermeriaController } from './NotaEnfermeriaController';
import { fijarActorEnBody, quitarDelBody } from '../../../shared/http/actor';
import type { GuardasEnfermeria } from './guardasEnfermeria';

export function createNotaEnfermeriaRoutes(
  controller: NotaEnfermeriaController,
  guardas: GuardasEnfermeria
): Router {
  const router = Router();

  router.use(...guardas.base);

  router.get('/', controller.getAll);
  router.get('/:id', controller.getById);
  // El autor de la nota es SIEMPRE el profesional autenticado
  router.post('/', fijarActorEnBody('profesionalId'), controller.create);
  // Solo el autor modifica o borra su nota; no se reasigna autor ni paciente
  router.put(
    '/:id',
    guardas.autorNota,
    quitarDelBody('id', 'profesionalId', 'pacienteId'),
    controller.update
  );
  router.delete('/:id', guardas.autorNota, controller.remove);

  return router;
}
