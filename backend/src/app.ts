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
    '/api/v1/auth/login',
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

  // Fuera del prefijo para no romper los chequeos del balanceador
  app.get('/health', (_req: Request, res: Response) =>
    res.json({ status: 'ok' })
  );

  // Todas las rutas de negocio viven bajo un único prefijo versionado: /api/v1
  const api = express.Router();

  // Único endpoint público: el login (debe ir antes de exigir sesión)
  api.post('/auth/login', container.iamModule.controller.login);

  // Desde acá, toda la API exige sesión válida
  api.use(authenticateJWT, container.iamModule.verificarSesion);

  // IAM: un solo montaje (antes: /auth, /api/v1/iam y /)
  api.use('/auth', container.iamModule.routes);

  // Autorización por matriz de permisos para las rutas de negocio
  api.use(container.iamModule.autorizarPorMatriz);

  api.use('/pacientes', container.pacienteModule.routes);
  api.use('/profesionales', container.profesionalModule.routes);
  api.use('/profesionales', container.horarioModule.routes);
  api.use('/turnos', container.turnoModule.routes);
  api.use('/guardia', container.guardiaModule.routes);

  // Historia clínica (/alergias estaba duplicado: queda una sola vez)
  api.use('/alergias', container.historiaClinicaModule.routes);
  api.use('/antecedentes-familiares', container.historiaClinicaModule.antecedenteFamiliarRoutes);
  api.use('/evoluciones-medicas', container.historiaClinicaModule.evolucionMedicaRoutes);
  api.use('/estudios-medicos', container.historiaClinicaModule.estudioMedicoRoutes);
  api.use('/historia-clinica', container.historiaClinicaModule.eventosRoutes);

  // Admisión confirma el traslado a internación (publica PACIENTE_INGRESADO)
  api.use('/ingresos-internacion', container.ingresoInternacionModule.routes);

  api.use('/habitaciones', container.recursosCamasModule.habitacionRoutes);
  api.use('/insumos', container.recursosCamasModule.insumoRoutes);
  api.use('/camas', container.recursosCamasModule.camaRoutes);

  api.use('/atencion-enfermeria/protocolos', container.atencionEnfermeriaModule.routes);
  api.use('/atencion-enfermeria/notas', container.atencionEnfermeriaModule.notasRoutes);
  api.use('/atencion-enfermeria/indicaciones', container.atencionEnfermeriaModule.indicacionesRoutes);
  api.use('/atencion-enfermeria/internaciones', container.atencionEnfermeriaModule.internacionesRoutes);
  api.use('/atencion-enfermeria/medicaciones', container.atencionEnfermeriaModule.medicacionesRoutes);
  api.use('/atencion-enfermeria/signos-vitales', container.atencionEnfermeriaModule.signosVitalesRoutes);
  api.use('/atencion-enfermeria/administraciones', container.atencionEnfermeriaModule.administracionesRoutes);

  // Consultorio: agenda, sala de espera y notificaciones del profesional + ocupación de salas
  api.use('/consultorio', container.consultorioModule.routes);

  // Facturación y Administración (Back-Office). Antes: /api/facturacion
  api.use('/facturacion', container.facturacionModule.routes);

  app.use('/api/v1', api);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}