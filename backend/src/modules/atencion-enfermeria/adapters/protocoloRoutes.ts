import { Router } from 'express';
import { ProtocoloController } from './ProtocoloController';
import type { GuardasEnfermeria } from './guardasEnfermeria';

export function createProtocoloRoutes(
  protocoloController: ProtocoloController,
  guardas: GuardasEnfermeria
): Router {
  const router = Router();

  router.use(...guardas.base);

  router.get('/', protocoloController.getAll);
  // Protocolos generados al ingresar a una internación (antes de "/:id")
  router.get('/internacion/:internacionId', protocoloController.getByInternacion);
  router.get('/:id', protocoloController.getById);

  // Alta, cambio y baja de protocolos: solo Médico
  router.post('/', guardas.soloMedico, protocoloController.create);
  router.put('/:id', guardas.soloMedico, protocoloController.update);
  router.delete('/:id', guardas.soloMedico, protocoloController.remove);

  return router;
}
