/**
 * Cobertura: Punto 03 - JWT endurecido (auth.ts, env.ts, AuthService.ts).
 * Comprueba: rechazo de tokens inválidos, sesión inválida por estado/tokenVersion, reglas de password y 429 en login.
 * No comprueba: autorización por objeto, SSE protegidos ni validaciones de env en proceso separado.
 */
import assert from 'node:assert/strict';
import test, { before, beforeEach } from 'node:test';
import request from 'supertest';
import { installPersistenceDoubles, resetPersistenceDoublesConfig } from '../helpers/fakePersistence';
import { crearUsuarioFake, getSecurityStore, resetSecurityStore } from '../helpers/securityStore';
import { generarTokenInvalido, tokenValidoPara } from '../helpers/tokenFactory';
import { setSecurityTestEnv } from '../helpers/testEnv';

let createAppFn: (() => import('express').Express) | undefined;
let app: import('express').Express;

before(async () => {
  setSecurityTestEnv();
  await installPersistenceDoubles();
  const appModule = await import('../../src/app');
  createAppFn = appModule.createApp;
});

beforeEach(() => {
  resetSecurityStore();
  resetPersistenceDoublesConfig();
  if (!createAppFn) {
    throw new Error('createApp no inicializado');
  }
  app = createAppFn();
});

test('Punto 03: tokens inválidos (firma/alg/exp/issuer/audience/sub) devuelven 401', async () => {
  const usuario = crearUsuarioFake({ roles: ['Administrador'] });

  const tipos = [
    'otro_secreto',
    'alg_none',
    'expirado',
    'issuer_incorrecto',
    'audience_incorrecto',
    'sin_subject',
  ] as const;

  for (const tipo of tipos) {
    const token = generarTokenInvalido(tipo, usuario);
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 401, `Se esperaba 401 para token inválido tipo ${tipo}`);
  }
});

test('Punto 03: usuario desactivado con token válido recibe 401', async () => {
  const usuario = crearUsuarioFake({ roles: ['Administrador'], activo: false });
  const token = tokenValidoPara(usuario);

  const res = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 401);
});

test('Punto 03: token con tokenVersion vieja recibe 401', async () => {
  const usuario = crearUsuarioFake({ roles: ['Administrador'], tokenVersion: 1 });
  const tokenViejo = tokenValidoPara({ ...usuario, tokenVersion: 0 });

  const res = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${tokenViejo}`);

  assert.equal(res.status, 401);
});

test('Punto 03: si se quita un rol, el siguiente request ya no tiene ese permiso (403)', async () => {
  const usuario = crearUsuarioFake({ roles: ['Recepcionista'] });
  const token = tokenValidoPara(usuario);

  const store = getSecurityStore();
  const guardado = store.usuarios.get(usuario.id);
  assert.notEqual(guardado, undefined);
  if (!guardado) {
    throw new Error('Usuario fake no encontrado');
  }
  guardado.roles = [];
  store.usuarios.set(guardado.id, guardado);

  const res = await request(app)
    .get('/api/v1/pacientes/_security_probe_')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 403);
});

test('Punto 03: contraseñas inválidas se rechazan al crear usuario (400)', async () => {
  const admin = crearUsuarioFake({ roles: ['Administrador'] });
  const token = tokenValidoPara(admin);

  const casos = [
    { password: 'Abc123x', motivo: 'menos de 10 caracteres' },
    { password: 'A'.repeat(73) + 'a1', motivo: 'más de 72 caracteres' },
    { password: 'passwordvalida123', motivo: 'sin mayúscula' },
    { password: 'PASSWORDVALIDA123', motivo: 'sin minúscula' },
    { password: 'PasswordValida', motivo: 'sin número' },
  ];

  for (const [index, caso] of casos.entries()) {
    const res = await request(app)
      .post('/api/v1/auth/usuarios')
      .set('Authorization', `Bearer ${token}`)
      .send({
        nombre: 'Password',
        apellido: 'Invalido',
        email: `password.invalido.${index}@hospital.test`,
        password: caso.password,
      });

    assert.equal(res.status, 400, `Se esperaba 400 para contraseña inválida (${caso.motivo})`);
  }
});

test('Punto 03: muchos logins fallidos seguidos devuelven 429', async () => {
  for (let i = 0; i < 10; i += 1) {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: `invalido${i}@hospital.test`, password: 'PasswordValida123' });

    assert.equal(res.status, 401, `Intento fallido ${i + 1} debe devolver 401`);
  }

  const res429 = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'invalido-final@hospital.test', password: 'PasswordValida123' });

  assert.equal(res429.status, 429);
});