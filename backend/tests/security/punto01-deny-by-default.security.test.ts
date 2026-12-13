/**
 * Cobertura: Punto 01 - Deny by default (app.ts, authMiddleware.ts, matrizPermisos.ts).
 * Comprueba: acceso público mínimo, 401 sin token, 403 por rol sin permiso y casos permitidos con status exacto.
 * No comprueba: autorización por objeto, SSE, validación de configuración de entorno ni comportamiento transaccional.
 */
import assert from 'node:assert/strict';
import test, { before, beforeEach } from 'node:test';
import request from 'supertest';
import { autorizarPorMatriz } from '../../src/modules/iam/adapters/middlewares/matrizPermisos';
import {
  configureGenericRepoBehavior,
  installPersistenceDoubles,
  resetPersistenceDoublesConfig,
} from '../helpers/fakePersistence';
import { crearUsuarioFake, resetSecurityStore } from '../helpers/securityStore';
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

test('Punto 01: /health responde 200 sin token', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('Punto 01: POST /api/v1/auth/login responde sin token (credenciales inválidas => 401)', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'noexiste@hospital.test', password: 'PasswordValida123' });

  assert.equal(res.status, 401);
});

test('Punto 01: muestra de rutas protegidas devuelve 401 sin token', async () => {
  const rutasProtegidas = [
    '/api/v1/auth/me',
    '/api/v1/auth/roles',
    '/api/v1/pacientes',
    '/api/v1/profesionales',
    '/api/v1/turnos',
    '/api/v1/guardia',
    '/api/v1/alergias',
    '/api/v1/antecedentes-familiares',
    '/api/v1/evoluciones-medicas',
    '/api/v1/estudios-medicos',
    '/api/v1/historia-clinica',
    '/api/v1/ingresos-internacion',
    '/api/v1/habitaciones',
    '/api/v1/insumos',
    '/api/v1/camas',
    '/api/v1/atencion-enfermeria/protocolos',
    '/api/v1/consultorio',
    '/api/v1/facturacion/facturas',
  ];

  for (const ruta of rutasProtegidas) {
    const res = await request(app).get(ruta);
    assert.equal(res.status, 401, `Se esperaba 401 para ${ruta} sin token`);
  }
});

test('Punto 01: rol sin permiso recibe 403 en /pacientes', async () => {
  const usuario = crearUsuarioFake({ roles: ['Maestranza'] });
  const token = tokenValidoPara(usuario);

  const res = await request(app)
    .get('/api/v1/pacientes/_security_probe_')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 403);
});

test('Punto 01: rol con permiso en /pacientes pasa autorización (payload inválido en ruta dinámica => 400)', async () => {
  const usuario = crearUsuarioFake({ roles: ['Recepcionista'] });
  const token = tokenValidoPara(usuario);

  const res = await request(app)
    .get('/api/v1/pacientes/_security_probe_')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 400);
});

test('Punto 01: caso permitido devuelve 200 exacto con datos (GET /api/v1/auth/roles)', async () => {
  crearUsuarioFake({ roles: ['Administrador'] });
  const admin = crearUsuarioFake({ roles: ['Administrador'] });
  const token = tokenValidoPara(admin);

  const res = await request(app)
    .get('/api/v1/auth/roles')
    .set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 200);
  assert.equal(Array.isArray(res.body), true);
  assert.equal(res.body.some((rol: { nombre?: string }) => rol.nombre === 'Administrador'), true);
});

test('Punto 01: rol Administrativo puede acceder a /api/v1/facturacion con operación real de listado', async () => {
    configureGenericRepoBehavior('Factura', {
      find: async () => [
        {
          id: 101,
          numeroComprobante: 'FAC-P-000101',
          pacienteId: 55,
          tipoLiquidacion: 'PACIENTE',
          destinatario: 'Paciente QA',
          montoTotal: 12500,
          estado: 'EMITIDA',
          fechaEmision: new Date('2026-01-01T10:00:00.000Z'),
        },
      ],
    });

    const usuario = crearUsuarioFake({ roles: ['Administrativo'] });
    const token = tokenValidoPara(usuario);

    const res = await request(app)
      .get('/api/v1/facturacion/facturas')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.equal(Array.isArray(res.body), true);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].id, 101);
});

function crearReqRes(method: string, path: string, roles: string[]) {
  const req = {
    method,
    path,
    user: {
      userId: 'user-lectura',
      email: 'lectura@hospital.test',
      roles,
      permisos: [],
    },
  };

  const res = {
    statusCode: 200,
    payload: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.payload = body;
      return this;
    },
  };

  return { req, res };
}

test('Punto 01 (unit): rol de solo lectura no puede crear/modificar/eliminar/liquidar', () => {
  const metodosBloqueados = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;

  for (const method of metodosBloqueados) {
    const { req, res } = crearReqRes(method, '/consultorio', ['Maestranza']);
    let nextCalled = false;

    autorizarPorMatriz(req as any, res as any, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false, `${method} no debe pasar para rol de solo lectura`);
    assert.equal(res.statusCode, 403, `${method} debe devolver 403`);
  }

  const { req, res } = crearReqRes('POST', '/consultorio/pacientes/1/liquidar', ['Maestranza']);
  let nextCalled = false;

  autorizarPorMatriz(req as any, res as any, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false, 'POST liquidar no debe pasar para rol de solo lectura');
  assert.equal(res.statusCode, 403, 'POST liquidar debe devolver 403');
});