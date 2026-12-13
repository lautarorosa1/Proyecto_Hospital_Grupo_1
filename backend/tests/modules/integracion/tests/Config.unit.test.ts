import { test } from 'node:test';
import assert from 'node:assert/strict';

import { cargarConfig, origenPermitido } from '../../../../src/config/env';

const valido: NodeJS.ProcessEnv = {
  DB_USERNAME: 'hospital_app',
  DB_PASSWORD: 'Xk29-pQ7vLm!-clave-larga',
  DB_NAME: 'hospital',
  JWT_SECRET: 'a'.repeat(48),
  CORS_ORIGINS: 'http://localhost:5173',
};

const con = (extra: NodeJS.ProcessEnv) => ({ ...valido, ...extra });
const falla = (env: NodeJS.ProcessEnv, texto: RegExp) =>
  assert.throws(() => cargarConfig(env), texto);

test('con las variables obligatorias arranca y los valores por defecto son seguros', () => {
  const c = cargarConfig(valido);
  assert.equal(c.db.synchronize, false);
  assert.equal(c.db.logging, false);
  assert.equal(c.db.host, 'localhost');
  assert.equal(c.jsonLimit, '100kb');
  assert.equal(c.trustProxy, 0);
  assert.deepEqual(c.corsOrigins, ['http://localhost:5173']);
});

test('no hay secretos por defecto: faltan variables → no arranca y las lista todas', () => {
  assert.throws(() => cargarConfig({}), (e: Error) => {
    for (const v of ['DB_PASSWORD', 'DB_USERNAME', 'DB_NAME', 'JWT_SECRET', 'CORS_ORIGINS']) {
      assert.match(e.message, new RegExp(v));
    }
    return true;
  });
});

test('rechaza contraseñas y secretos de ejemplo o débiles', () => {
  falla(con({ DB_PASSWORD: '12345' }), /DB_PASSWORD es un valor de ejemplo/);
  falla(con({ DB_PASSWORD: 'tu_contraseña' }), /DB_PASSWORD es un valor de ejemplo/);
  falla(con({ JWT_SECRET: 'hospital_secret_dev_key' }), /JWT_SECRET es un valor de ejemplo/);
  falla(con({ JWT_SECRET: 'corto' }), /al menos 32 caracteres/);
  falla(con({ JWT_SECRET: '   ' }), /JWT_SECRET es obligatoria/);
});

test('DB_SYNCHRONIZE y DB_LOGGING: apagados por defecto, estrictos y prohibidos en producción', () => {
  assert.equal(cargarConfig(con({ DB_SYNCHRONIZE: 'true' })).db.synchronize, true); // desarrollo
  falla(con({ DB_SYNCHRONIZE: 'si' }), /DB_SYNCHRONIZE debe ser/);
  falla(con({ NODE_ENV: 'production', DB_SYNCHRONIZE: 'true' }), /no está permitido en producción/);
  falla(con({ NODE_ENV: 'production', DB_LOGGING: 'true' }), /datos clínicos/);
  assert.equal(cargarConfig(con({ NODE_ENV: 'production' })).production, true);
});

test('CORS: allowlist estricta, nunca "*", sin rutas', () => {
  const c = cargarConfig(con({ CORS_ORIGINS: 'https://app.hospital.org/, http://localhost:5173' }));
  assert.deepEqual(c.corsOrigins, ['https://app.hospital.org', 'http://localhost:5173']);

  falla(con({ CORS_ORIGINS: '*' }), /origen inválido/);
  falla(con({ CORS_ORIGINS: 'https://a.org/ruta' }), /solo origen/);
  falla(con({ CORS_ORIGINS: 'ftp://a.org' }), /origen inválido/);
  falla(con({ CORS_ORIGINS: '' }), /CORS_ORIGINS es obligatoria/);
});

test('origenPermitido: solo los de la lista; sin Origin (no navegador) no aplica CORS', () => {
  const lista = ['https://app.hospital.org'];
  assert.equal(origenPermitido(lista, 'https://app.hospital.org'), true);
  assert.equal(origenPermitido(lista, 'https://evil.com'), false);
  assert.equal(origenPermitido(lista, 'https://app.hospital.org.evil.com'), false);
  assert.equal(origenPermitido(lista, 'null'), false);
  assert.equal(origenPermitido(lista, undefined), true);
});

test('límites numéricos inválidos se rechazan', () => {
  falla(con({ RATE_LIMIT_MAX: '0' }), /RATE_LIMIT_MAX/);
  falla(con({ PORT: '99999' }), /PORT/);
  falla(con({ TRUST_PROXY: 'abc' }), /TRUST_PROXY/);
  assert.equal(cargarConfig(con({ RATE_LIMIT_AUTH_MAX: '5' })).rateLimit.authMax, 5);
});
