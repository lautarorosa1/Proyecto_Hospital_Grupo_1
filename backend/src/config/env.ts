/**
 * Configuración del servidor leída del entorno y VALIDADA al arrancar.
 *
 * No hay secretos por defecto: si falta una variable obligatoria o tiene un valor
 * débil/de ejemplo, el proceso no arranca y dice exactamente qué corregir.
 * Es una función pura (recibe el entorno) para poder probarla sin tocar process.env.
 */

export interface AppConfig {
  nodeEnv: string;
  production: boolean;
  port: number;
  /** Cantidad de proxys de confianza delante del servidor (para req.ip). 0 = ninguno. */
  trustProxy: number;
  db: {
    host: string;
    port: number;
    username: string;
    password: string;
    name: string;
    synchronize: boolean;
    logging: boolean;
  };
  jwt: { secret: string; expiresIn: string; issuer: string; audience: string };
  /** Orígenes del front autorizados por CORS (sin barra final). */
  corsOrigins: string[];
  /** Tamaño máximo del body JSON (formato de bytes de express: '100kb'). */
  jsonLimit: string;
  rateLimit: {
    windowMs: number;
    /** Pedidos por ventana y por IP, en toda la API. */
    max: number;
    /** Intentos de login por ventana y por IP. */
    authMax: number;
  };
}

/** Valores de ejemplo o históricos que nunca se aceptan como secreto. */
const SECRETOS_PROHIBIDOS = new Set([
  '12345',
  '123456',
  'password',
  'postgres',
  'admin',
  'changeme',
  'tu_contraseña',
  'tu_contrasena',
  'hospital_secret_dev_key',
  '7fac82d4c04f8909251e6137fa21036666669d9afeecb060e01634adbe8f6759602322c583fb378df5a88bd63649caed',
  'secret',
]);

const JWT_SECRET_MIN = 32;

function entero(
  valor: string | undefined,
  nombre: string,
  porDefecto: number,
  errores: string[],
  { min = 1, max = Number.MAX_SAFE_INTEGER } = {},
): number {
  if (valor === undefined || valor.trim() === '') return porDefecto;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < min || n > max) {
    errores.push(`${nombre} debe ser un entero entre ${min} y ${max}`);
    return porDefecto;
  }
  return n;
}

function booleano(
  valor: string | undefined,
  nombre: string,
  porDefecto: boolean,
  errores: string[],
): boolean {
  if (valor === undefined || valor.trim() === '') return porDefecto;
  const v = valor.trim().toLowerCase();
  if (v === 'true') return true;
  if (v === 'false') return false;
  errores.push(`${nombre} debe ser "true" o "false"`);
  return porDefecto;
}

/** Normaliza y valida la lista de orígenes. Nunca acepta "*". */
export function parsearOrigenes(valor: string | undefined, errores: string[]): string[] {
  const lista = (valor ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (lista.length === 0) {
    errores.push(
      'CORS_ORIGINS es obligatoria: lista de orígenes del front separados por coma (ej. http://localhost:5173)',
    );
    return [];
  }
  const origenes: string[] = [];
  for (const crudo of lista) {
    let origen: string;
    try {
      const url = new URL(crudo);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('protocolo');
      origen = url.origin;
    } catch {
      errores.push(`CORS_ORIGINS tiene un origen inválido: "${crudo}" (se espera https://dominio[:puerto])`);
      continue;
    }
    // new URL('http://x/ruta').origin descarta la ruta: se exige un origen "puro"
    if (crudo.replace(/\/+$/, '') !== origen) {
      errores.push(`CORS_ORIGINS: "${crudo}" debe ser solo origen (${origen}), sin ruta ni parámetros`);
      continue;
    }
    origenes.push(origen);
  }
  return origenes;
}

/** ¿Se acepta este `Origin` del navegador? Sin Origin (curl, server-to-server) no aplica CORS. */
export function origenPermitido(allowlist: readonly string[], origin: string | undefined): boolean {
  if (origin === undefined) return true;
  return allowlist.includes(origin);
}

export function cargarConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const errores: string[] = [];
  const nodeEnv = (env.NODE_ENV ?? 'development').trim();
  const production = nodeEnv === 'production';

  const requerida = (nombre: string): string => {
    const v = env[nombre];
    if (v === undefined || v.trim() === '') {
      errores.push(`${nombre} es obligatoria`);
      return '';
    }
    return v;
  };

  // ---- Base de datos ----
  const dbPassword = requerida('DB_PASSWORD');
  if (dbPassword && SECRETOS_PROHIBIDOS.has(dbPassword.trim().toLowerCase())) {
    errores.push('DB_PASSWORD es un valor de ejemplo o demasiado común: usá una contraseña propia');
  }
  const dbUsername = requerida('DB_USERNAME');
  const dbName = requerida('DB_NAME');

  const synchronize = booleano(env.DB_SYNCHRONIZE, 'DB_SYNCHRONIZE', false, errores);
  const logging = booleano(env.DB_LOGGING, 'DB_LOGGING', false, errores);
  if (production && synchronize) {
    errores.push('DB_SYNCHRONIZE=true no está permitido en producción: usá migraciones');
  }
  if (production && logging) {
    errores.push('DB_LOGGING=true no está permitido en producción: el log de SQL contiene datos clínicos');
  }

  // ---- JWT ----
  const jwtSecret = requerida('JWT_SECRET');
  if (jwtSecret) {
    if (SECRETOS_PROHIBIDOS.has(jwtSecret.trim().toLowerCase())) {
      errores.push('JWT_SECRET es un valor de ejemplo: generá uno propio');
    } else if (jwtSecret.length < JWT_SECRET_MIN) {
      errores.push(
        `JWT_SECRET debe tener al menos ${JWT_SECRET_MIN} caracteres (generá uno con: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")`,
      );
    }
  }

  const config: AppConfig = {
    nodeEnv,
    production,
    port: entero(env.PORT, 'PORT', 3000, errores, { max: 65535 }),
    trustProxy: entero(env.TRUST_PROXY, 'TRUST_PROXY', 0, errores, { min: 0, max: 10 }),
    db: {
      host: env.DB_HOST?.trim() || 'localhost',
      port: entero(env.DB_PORT, 'DB_PORT', 5432, errores, { max: 65535 }),
      username: dbUsername,
      password: dbPassword,
      name: dbName,
      synchronize,
      logging,
    },
    jwt: {
      secret: jwtSecret,
      expiresIn: env.JWT_EXPIRES_IN?.trim() || '1h',
      issuer: 'hospital-api',
      audience: 'hospital-web',
    },
    corsOrigins: parsearOrigenes(env.CORS_ORIGINS, errores),
    jsonLimit: env.JSON_LIMIT?.trim() || '100kb',
    rateLimit: {
      windowMs: entero(env.RATE_LIMIT_WINDOW_MS, 'RATE_LIMIT_WINDOW_MS', 15 * 60_000, errores),
      max: entero(env.RATE_LIMIT_MAX, 'RATE_LIMIT_MAX', 1000, errores),
      authMax: entero(env.RATE_LIMIT_AUTH_MAX, 'RATE_LIMIT_AUTH_MAX', 10, errores),
    },
  };

  if (errores.length > 0) {
    throw new Error(
      `Configuración inválida (revisá tu .env, ver .env.example):\n - ${errores.join('\n - ')}`,
    );
  }
  return config;
}

let cache: AppConfig | undefined;

/** Configuración del proceso: se valida una vez y se reutiliza. */
export function obtenerConfig(): AppConfig {
  cache ??= cargarConfig();
  return cache;
}
