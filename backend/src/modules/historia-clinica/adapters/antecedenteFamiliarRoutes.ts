import { Router } from 'express';
import { AntecedenteFamiliarController } from './AntecedenteFamiliarController';
import type { GuardasRutaPaciente } from './guardasPaciente';

export function createAntecedenteFamiliarRoutes(
  controller: AntecedenteFamiliarController,
  guardas: GuardasRutaPaciente
): Router {
  const router = Router();

  // Sesión + rol + profesional vinculado; después, relación asistencial con el paciente
  router.use(...guardas.base);

  router.get('/paciente/:pacienteId', guardas.porParam, controller.getByPaciente);
  router.get('/:id', guardas.porRecurso, controller.getById);
  router.post('/', guardas.porBody, controller.create);
  router.put('/:id', guardas.porRecurso, controller.update);
  router.delete('/:id', guardas.porRecurso, controller.delete);

  return router;
}
