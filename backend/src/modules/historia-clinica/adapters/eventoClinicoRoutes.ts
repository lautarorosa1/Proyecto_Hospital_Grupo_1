import { Router } from 'express';
import { EventoClinicoController } from './EventoClinicoController';
import type { GuardasRutaPaciente } from './guardasPaciente';

export function createEventoClinicoRoutes(
  controller: EventoClinicoController,
  guardas: GuardasRutaPaciente
): Router {
  const router = Router();
  router.use(...guardas.base);
  router.get('/pacientes/:pacienteId/eventos', guardas.porParam, controller.getByPaciente);
  return router;
}
