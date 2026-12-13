/**
 * Cobertura: Smoke de seguridad (base para Puntos 01-03).
 * Comprueba: que una ruta protegida responde 401 sin token y 200 con token válido.
 * No comprueba: matriz de permisos completa, rutas de registro, endurecimiento JWT ni rate limiting.
 */
import assert from 'node:assert/strict';
import test, { before, beforeEach } from 'node:test';
import request from 'supertest';
import { crearUsuarioFake, resetSecurityStore } from '../helpers/securityStore';
import { installPersistenceDoubles, resetPersistenceDoublesConfig } from '../helpers/fakePersistence';
import { setSecurityTestEnv } from '../helpers/testEnv';
import { tokenValidoPara } from '../helpers/tokenFactory';

let app: import('express').Express;

before(async () => {
  setSecurityTestEnv();
  await installPersistenceDoubles();
  const appModule = await import('../../src/app');
  app = appModule.createApp();
});

beforeEach(() => {
  resetSecurityStore();
  resetPersistenceDoublesConfig();
});

test('smoke security: GET /api/v1/auth/me sin token devuelve 401', async () => {
  const res = await request(app).get('/api/v1/auth/me');
  assert.equal(res.status, 401);
});

test('smoke security: GET /api/v1/auth/me con usuario válido devuelve 200 y perfil', async () => {
  const usuario = crearUsuarioFake({ roles: ['Administrador'] });
  const token = tokenValidoPara(usuario);

  const res = await request(app)
    .get('/api/v1/auth/me')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.id, usuario.id);
  assert.equal(res.body.email, usuario.email);
});
