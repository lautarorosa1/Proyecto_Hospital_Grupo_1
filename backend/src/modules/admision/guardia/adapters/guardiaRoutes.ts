import { Router } from 'express';
import { GuardiaController } from './GuardiaController';
import { AlertasGuardiaStream } from './AlertasGuardiaStream';
import {
  authenticateJWT,
  authorizeRoles,
} from '../../../../shared/http/auth';
import {
  fijarActorEnBody,
  resolverProfesionalActor,
  type ProfesionalesDelActor,
} from '../../../../shared/http/actor';

export function createGuardiaRoutes(
  guardiaController: GuardiaController,
  alertasStream: AlertasGuardiaStream,
  profesionales: ProfesionalesDelActor,
): Router {
  const router = Router();

  // Alertas clínicas en tiempo real (Código Rojo, fiebre alta): sesión + rol asistencial +
  // profesional activo. El monitor "de un médico" solo puede ser el propio (ver AlertasGuardiaStream).
  router.get(
    '/alertas/stream',
    authenticateJWT,
    authorizeRoles('Médico', 'Enfermero'),
    resolverProfesionalActor(profesionales),
    alertasStream.suscribir,
  );

  // La cola y el detalle de ingresos incluyen datos clínicos del triaje
  const asistencial = [authenticateJWT, authorizeRoles('Médico', 'Enfermero', 'Recepcionista')];

  router.get('/cola', ...asistencial, guardiaController.getCola);
  // El triaje lo hace un enfermero: el `enfermeroId` es SIEMPRE el profesional autenticado
  router.post(
    '/ingresos',
    authenticateJWT,
    authorizeRoles('Enfermero'),
    resolverProfesionalActor(profesionales),
    fijarActorEnBody('enfermeroId'),
    guardiaController.registrarIngreso,
  );
  router.get('/ingresos/:id', ...asistencial, guardiaController.getIngreso);

  return router;
}
