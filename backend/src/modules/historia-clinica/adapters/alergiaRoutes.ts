import { Router } from 'express';
import { AlergiaController } from './AlergiaController';
import type { GuardasRutaPaciente } from './guardasPaciente';

export function createAlergiaRoutes(
  alergiaController: AlergiaController,
  guardas: GuardasRutaPaciente
): Router {
  const router = Router();

  // Sesión + rol + profesional vinculado; después, relación asistencial con el paciente
  router.use(...guardas.base);

  router.get('/paciente/:pacienteId', guardas.porParam, alergiaController.getByPaciente);

  router.get('/:id', guardas.porRecurso, alergiaController.getById);

  router.post('/', guardas.porBody, alergiaController.create);

  router.put('/:id', guardas.porRecurso, alergiaController.update);

  router.delete('/:id', guardas.porRecurso, alergiaController.delete);

  return router;
}
