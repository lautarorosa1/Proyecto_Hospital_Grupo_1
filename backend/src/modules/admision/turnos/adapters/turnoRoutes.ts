import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { TurnoController } from './TurnoController';
import type { SseChannel } from '../../../../shared/infrastructure/sse/SseChannel';
import { authenticateJWT, authorizeRoles } from '../../../../shared/http/auth';
import {
  profesionalAutenticado,
  resolverProfesionalActor,
  type ProfesionalesDelActor,
} from '../../../../shared/http/actor';
import { ForbiddenError } from '../../../../shared/errors';

/** Roles que gestionan turnos de cualquier profesional. El médico solo ve y atiende los suyos. */
const GESTION = ['Administrador', 'Recepcionista', 'Administrativo'] as const;
const LECTURA = ['Médico', ...GESTION] as const;

export function createTurnoRoutes(
  turnoController: TurnoController,
  recepcionStream: SseChannel | undefined,
  profesionales: ProfesionalesDelActor,
  turnos: { getById(id: number): Promise<{ profesionalId: number }> },
): Router {
  const router = Router();

  // Toda la agenda es información de pacientes: sesión obligatoria
  router.use(authenticateJWT);

  const gestion = authorizeRoles(...GESTION);
  const lectura = authorizeRoles(...LECTURA);
  const soloMedico = authorizeRoles('Médico');

  // ¿Quien consulta es un médico "puro" (sin rol de recepción/administración)?
  const esSoloMedico = (req: Request) => !req.user?.roles.some((r) => (GESTION as readonly string[]).includes(r));
  const comoMedico: RequestHandler = (req, res, next) =>
    esSoloMedico(req) ? resolverProfesionalActor(profesionales)(req, res, next) : next();

  // Listado: el médico solo recibe sus turnos (se pisa el profesionalId del pedido)
  const limitarListado: RequestHandler = (req, res, next) => {
    if (esSoloMedico(req)) res.locals.profesionalIdForzado = profesionalAutenticado(req).id;
    next();
  };

  // Un turno concreto: el médico solo puede ver o atender uno suyo
  const soloSuTurno: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (esSoloMedico(req)) {
        const turno = await turnos.getById(Number(req.params.id));
        if (turno.profesionalId !== profesionalAutenticado(req).id) {
          throw new ForbiddenError('El turno pertenece a otro profesional');
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  // Las rutas fijas van antes que "/:id"
  router.get('/disponibles', lectura, turnoController.getDisponibles);
  router.post('/entreturno', gestion, turnoController.crearEntreturno);

  // Lista de espera (standby) y alertas a recepción: antes de "/:id"
  router.get('/espera', gestion, turnoController.getEspera);
  router.post('/espera', gestion, turnoController.agregarEspera);
  if (recepcionStream) {
    // Avisos a recepción con datos de pacientes (sesión ya exigida por router.use)
    router.get('/espera/alertas/stream', gestion, recepcionStream.suscribir);
  }

  router.get('/', lectura, comoMedico, limitarListado, turnoController.getAll);
  router.post('/', gestion, turnoController.crear);
  router.get('/:id', lectura, comoMedico, soloSuTurno, turnoController.getById);
  router.post('/:id/reservar', gestion, turnoController.reservar);
  router.post('/:id/confirmar', gestion, turnoController.confirmar);
  router.post('/:id/llegada', gestion, turnoController.registrarLlegada);
  router.post('/:id/atender', soloMedico, comoMedico, soloSuTurno, turnoController.atender);
  router.post('/:id/cancelar', gestion, turnoController.cancelar);

  return router;
}
