/**
 * Cobertura: Punto 02 - Sin registro público (authRoutes.ts, AuthService.ts).
 * Comprueba: ausencia de /register, control de /auth/usuarios (401/403) y creación por admin con roles vacíos.
 * No comprueba: límites de login/JWT, guardas por objeto ni flujos SSE.
 */
import assert from 'node:assert/strict';
import test, { before, beforeEach } from 'node:test';
import request from 'supertest';
import { installPersistenceDoubles, resetPersistenceDoublesConfig } from '../helpers/fakePersistence';
import { crearUsuarioFake, getSecurityStore, resetSecurityStore } from '../helpers/securityStore';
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

test('Punto 02: POST /api/v1/auth/register (y variantes) devuelve 404', async () => {
  const admin = crearUsuarioFake({ roles: ['Administrador'] });
  const token = tokenValidoPara(admin);

  const rutas = [
    '/api/v1/auth/register',
    '/api/v1/auth/register/',
    '/api/v1/register',
    '/api/v1/iam/register',
  ];

  for (const ruta of rutas) {
    const res = await request(app)
      .post(ruta)
      .set('Authorization', `Bearer ${token}`)
      .send({
        nombre: 'Registro',
        apellido: 'Publico',
        email: 'registro.publico@hospital.test',
        password: 'PasswordValida123',
      });

    assert.equal(res.status, 404, `Se esperaba 404 en ${ruta}`);
  }
});

test('Punto 02: POST /api/v1/auth/usuarios sin token devuelve 401', async () => {
  const res = await request(app).post('/api/v1/auth/usuarios').send({
    nombre: 'Sin',
    apellido: 'Token',
    email: 'sin.token@hospital.test',
    password: 'PasswordValida123',
  });

  assert.equal(res.status, 401);
});

test('Punto 02: POST /api/v1/auth/usuarios con rol no Administrador devuelve 403', async () => {
  const usuario = crearUsuarioFake({ roles: ['Recepcionista'] });
  const token = tokenValidoPara(usuario);

  const res = await request(app)
    .post('/api/v1/auth/usuarios')
    .set('Authorization', `Bearer ${token}`)
    .send({
      nombre: 'No',
      apellido: 'Admin',
      email: 'no.admin@hospital.test',
      password: 'PasswordValida123',
    });

  assert.equal(res.status, 403);
});

test('Punto 02: Administrador crea usuario con roles vacíos e ignora roles enviados en body', async () => {
  const admin = crearUsuarioFake({ roles: ['Administrador'] });
  const token = tokenValidoPara(admin);

  const res = await request(app)
    .post('/api/v1/auth/usuarios')
    .set('Authorization', `Bearer ${token}`)
    .send({
      nombre: 'Nuevo',
      apellido: 'Usuario',
      email: 'nuevo.usuario@hospital.test',
      password: 'PasswordValida123',
      roles: ['Administrador'],
    });

  assert.equal(res.status, 201);
  assert.equal(typeof res.body.id, 'string');
  assert.equal(res.body.email, 'nuevo.usuario@hospital.test');
  assert.deepEqual(res.body.roles, []);
  assert.deepEqual(res.body.rolesDetalle, []);

  const store = getSecurityStore();
  const usuarioPersistido = store.usuarios.get(res.body.id);
  assert.notEqual(usuarioPersistido, undefined);
  assert.deepEqual(usuarioPersistido?.roles.map((r) => r.nombre), []);

  const getRes = await request(app)
    .get(`/api/v1/auth/usuarios/${res.body.id}`)
    .set('Authorization', `Bearer ${token}`);

  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.id, res.body.id);
  assert.deepEqual(getRes.body.roles, []);
  assert.deepEqual(getRes.body.rolesDetalle, []);
});