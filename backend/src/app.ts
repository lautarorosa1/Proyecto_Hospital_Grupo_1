import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { obtenerConfig, origenPermitido } from './config/env';
import { container } from './container';
import { errorHandler } from './shared/errorHandler';
import { authenticateJWT } from './shared/http/auth';

export function createApp() {
  const config = obtenerConfig();
  const app = express();

  // Detrás de un proxy/balanceador, para que req.ip (límites por IP) sea la del cliente real
  if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);

  // Cabeceras de seguridad (y quita X-Powered-By)
  app.use(helmet());

  // CORS: solo los orígenes de la allowlist. Autenticamos con Bearer (sin cookies):
  // no se habilitan credenciales. Un origen no listado no recibe cabeceras CORS.
  app.use(
    cors({
      origin: (origin, callback) => callback(null, origenPermitido(config.corsOrigins, origin)),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );

  // Rate limiting. Los streams SSE tienen sus propios límites de conexiones.
  const limiteError = (mensaje: string) => (_req: Request, res: Response) =>
    res.status(429).json({ error: mensaje });
  app.use(
    rateLimit({
      windowMs: config.rateLimit.windowMs,
      limit: config.rateLimit.max,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: (req) => req.path === '/health' || req.path.endsWith('/stream'),
      handler: limiteError('Demasiados pedidos, intentá de nuevo en unos minutos'),
    }),
  );
  // Fuerza bruta de credenciales en el login
  app.post(
    '/auth/login',
    rateLimit({
      windowMs: config.rateLimit.windowMs,
      limit: config.rateLimit.authMax,
      skipSuccessfulRequests: true, // solo cuentan los intentos fallidos
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      handler: limiteError('Demasiados intentos, intentá de nuevo en unos minutos'),
    }),
  );

  // Límite de tamaño del body JSON (413 si se excede)
  app.use(express.json({ limit: config.jsonLimit }));
  // Express 5 deja req.body en undefined si no llega un JSON: se normaliza
  app.use((req: Request, _res: Response, next: NextFunction) => {
    req.body ??= {};
    next();
  });

  app.get('/health', (_req: Request, res: Response) =>
    res.json({ status: 'ok' })
  );
  app.post('/auth/login', container.iamModule.controller.login);

  app.use(authenticateJWT, container.iamModule.verificarSesion);

  app.use('/auth', container.iamModule.routes);
  app.use('/api/v1/iam', container.iamModule.routes);
  app.use('/', container.iamModule.routes);

  app.use(container.iamModule.autorizarPorMatriz);

  app.use('/pacientes', container.pacienteModule.routes);
  app.use('/profesionales', container.profesionalModule.routes);

  app.use('/profesionales', container.horarioModule.routes);
  app.use('/turnos', container.turnoModule.routes);
  app.use('/guardia', container.guardiaModule.routes);
  app.use('/alergias', container.historiaClinicaModule.routes);
  app.use(
  '/antecedentes-familiares',
  container.historiaClinicaModule.antecedenteFamiliarRoutes
);
app.use(
  '/evoluciones-medicas',
  container.historiaClinicaModule.evolucionMedicaRoutes
);
app.use(
  '/estudios-medicos',
  container.historiaClinicaModule.estudioMedicoRoutes
);

  // Admisión confirma el traslado a internación (publica PACIENTE_INGRESADO)
  app.use('/ingresos-internacion', container.ingresoInternacionModule.routes);

  app.use('/habitaciones', container.recursosCamasModule.habitacionRoutes);
  app.use('/insumos', container.recursosCamasModule.insumoRoutes);
  app.use('/camas', container.recursosCamasModule.camaRoutes);

  app.use(
    '/atencion-enfermeria/protocolos',
    container.atencionEnfermeriaModule.routes
  );

  app.use(
    '/atencion-enfermeria/notas',
    container.atencionEnfermeriaModule.notasRoutes
  );

  app.use(
    '/atencion-enfermeria/indicaciones',
    container.atencionEnfermeriaModule.indicacionesRoutes
  );

  app.use(
    '/atencion-enfermeria/internaciones',
    container.atencionEnfermeriaModule.internacionesRoutes
  );

  app.use(
    '/atencion-enfermeria/medicaciones',
    container.atencionEnfermeriaModule.medicacionesRoutes
  );

  app.use(
    '/atencion-enfermeria/signos-vitales',
    container.atencionEnfermeriaModule.signosVitalesRoutes
  );

  app.use(
    '/atencion-enfermeria/administraciones',
    container.atencionEnfermeriaModule.administracionesRoutes
  );

  // Historia clínica: alergias y línea de tiempo del paciente
  app.use('/alergias', container.historiaClinicaModule.routes);
  app.use('/historia-clinica', container.historiaClinicaModule.eventosRoutes);

  // Consultorio: agenda, sala de espera y notificaciones del profesional + ocupación de salas
  app.use('/consultorio', container.consultorioModule.routes);

  // Facturación y Administración (Back-Office)
  app.use('/api/facturacion', container.facturacionModule.routes);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}