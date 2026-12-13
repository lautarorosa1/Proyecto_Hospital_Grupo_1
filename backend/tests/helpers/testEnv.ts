const DEFAULT_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '3001',
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_USERNAME: 'security_test_user',
  DB_PASSWORD: 'SecurityTestDbPassword_12345',
  DB_NAME: 'security_test_db',
  DB_SYNCHRONIZE: 'false',
  DB_LOGGING: 'false',
  JWT_SECRET: 'SecurityTestJwtSecret_abcdefghijklmnopqrstuvwxyz123456',
  JWT_EXPIRES_IN: '1h',
  CORS_ORIGINS: 'http://localhost:5173',
  JSON_LIMIT: '100kb',
  RATE_LIMIT_WINDOW_MS: '900000',
  RATE_LIMIT_MAX: '1000',
  RATE_LIMIT_AUTH_MAX: '10',
  TRUST_PROXY: '0',
  SSE_MAX_TOTAL: '500',
  SSE_MAX_POR_USUARIO: '5',
  SSE_MAX_POR_IP: '30',
  SSE_TIMEOUT_MS: '1800000',
};

export function setSecurityTestEnv(overrides: Record<string, string> = {}): void {
  const merged = { ...DEFAULT_ENV, ...overrides };
  for (const [key, value] of Object.entries(merged)) {
    process.env[key] = value;
  }
}

export function getSecurityJwtConfig() {
  return {
    secret: process.env.JWT_SECRET ?? DEFAULT_ENV.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN ?? DEFAULT_ENV.JWT_EXPIRES_IN,
    issuer: 'hospital-api',
    audience: 'hospital-web',
  };
}
