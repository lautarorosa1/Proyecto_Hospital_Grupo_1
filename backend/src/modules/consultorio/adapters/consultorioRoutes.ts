import { Router, type Request, type Response, type NextFunction } from 'express';
import { ConsultorioController } from './ConsultorioController';
import { authenticateJWT } from '../../../shared/http/auth';
import {
  resolverProfesionalActor,
  soloPropioProfesional,
  type ProfesionalesDelActor
} from '../../../shared/http/actor';

type Suscribir = (req: Request, res: Response, next: NextFunction) => void;

export function createConsultorioRoutes(
  controller: ConsultorioController,
  streams: { profesional: Suscribir; estado: Suscribir },
  profesionales: ProfesionalesDelActor,
): Router {
  const router = Router();

  // Todo el módulo exige sesión. El actor (profesional) sale del token, no del cliente.
  router.use(authenticateJWT);
  const comoProfesional = resolverProfesionalActor(profesionales);

  // Consultorios (habitaciones de tipo CONSULTORIO) y su ocupación: lectura para cualquier usuario autenticado
  router.get('/habitaciones', controller.consultorios);
  router.get('/habitaciones/stream', streams.estado); // tiempo real: quién ocupa cada sala

  // Quién soy yo como profesional (vínculo Usuario ↔ Profesional)
  router.get('/me', comoProfesional, controller.yo);

  // Abre el consultorio A NOMBRE DEL ACTOR: el profesionalId del body se ignora
  router.post('/ocupaciones', comoProfesional, controller.abrir);

  // Todo lo del profesional: solo el propio. `:profesionalId` debe ser el del actor (o `me`).
  const p = '/profesionales/:profesionalId';
  const propio = [comoProfesional, soloPropioProfesional('profesionalId')];

  router.get(`${p}/ocupacion`, ...propio, controller.ocupacionActual);
  router.post(`${p}/ocupacion/cerrar`, ...propio, controller.cerrar);

  router.get(`${p}/agenda`, ...propio, controller.getAgenda);
  router.get(`${p}/sala-espera`, ...propio, controller.getSalaEspera);
  router.post(`${p}/turnos/:turnoId/atender`, ...propio, controller.atender);

  router.get(`${p}/notificaciones`, ...propio, controller.getNotificaciones);
  router.post(`${p}/notificaciones/leer-todas`, ...propio, controller.leerTodas);
  router.post(`${p}/notificaciones/:notificacionId/leer`, ...propio, controller.leerNotificacion);

  // Tiempo real del profesional: `notificacion` y `ocupacion`
  router.get(`${p}/stream`, ...propio, streams.profesional);

  return router;
}
