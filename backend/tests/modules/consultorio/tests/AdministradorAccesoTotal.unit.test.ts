import { test } from 'node:test';
import assert from 'node:assert/strict';

import { authorizeRoles, authorizePermission, esAdministrador } from '../../../../src/shared/http/auth';
import {
  fijarActorEnBody,
  profesionalIdObjetivo,
  resolverProfesionalActor,
  soloAutor,
  soloPropioProfesional,
} from '../../../../src/shared/http/actor';
import { BadRequestError, ForbiddenError } from '../../../../src/shared/errors';

// ---------- Dobles ----------
const admin = { userId: 'uuid-admin', email: 'a@x.com', roles: ['Administrador'], permisos: [] };
const medico = { userId: 'uuid-med', email: 'm@x.com', roles: ['Médico'], permisos: [] };

const sinProfesionales = { findByUsuarioId: async () => null };
const conProfesional = (estado = 'activo') => ({
  findByUsuarioId: async () => ({ id: 7, nombre: 'Ana', apellido: 'Paz', tipoProfesional: 'medico', estado }),
});

// Ejecuta un middleware y devuelve { error, status, siguio }
async function correr(mw: (req: any, res: any, next: (e?: unknown) => void) => unknown, req: any) {
  const out: { error?: unknown; status?: number; siguio: boolean } = { siguio: false };
  await new Promise<void>((resolve) => {
    const res: any = {
      status(code: number) {
        out.status = code;
        return res;
      },
      json() {
        resolve();
        return res;
      },
    };
    const next = (e?: unknown) => {
      out.error = e;
      out.siguio = true;
      resolve();
    };
    Promise.resolve(mw(req, res, next)).catch((e) => {
      out.error = e;
      resolve();
    });
  });
  return out;
}

// ---------- Tests ----------
test('esAdministrador: solo el rol Administrador, y tolera un usuario sin roles', () => {
  assert.equal(esAdministrador(admin), true);
  assert.equal(esAdministrador(medico), false);
  assert.equal(esAdministrador({} as any), false);
  assert.equal(esAdministrador(undefined), false);
});

test('authorizeRoles: el Administrador pasa aunque su rol no esté en la lista; el resto sigue igual', async () => {
  const soloEnfermero = authorizeRoles('Enfermero');

  const comoAdmin = await correr(soloEnfermero, { user: admin });
  assert.equal(comoAdmin.siguio, true);
  assert.equal(comoAdmin.status, undefined);

  const comoMedico = await correr(soloEnfermero, { user: medico });
  assert.equal(comoMedico.siguio, false);
  assert.equal(comoMedico.status, 403);

  const anonimo = await correr(soloEnfermero, {});
  assert.equal(anonimo.status, 401);
});

test('authorizePermission: el Administrador pasa sin el permiso; el resto no', async () => {
  const mw = authorizePermission('facturas:borrar');
  assert.equal((await correr(mw, { user: admin })).siguio, true);
  assert.equal((await correr(mw, { user: medico })).status, 403);
});

test('resolverProfesionalActor: el Administrador sin profesional vinculado NO recibe 403 y queda sin actor', async () => {
  const req: any = { user: admin };
  const r = await correr(resolverProfesionalActor(sinProfesionales), req);
  assert.equal(r.siguio, true);
  assert.equal(r.error, undefined);
  assert.equal(req.profesional, undefined);
});

test('resolverProfesionalActor: el Administrador vinculado a un profesional activo actúa como tal', async () => {
  const req: any = { user: admin };
  await correr(resolverProfesionalActor(conProfesional()), req);
  assert.equal(req.profesional?.id, 7);
});

test('resolverProfesionalActor: un no-administrador sin vínculo o con profesional inactivo sigue recibiendo 403', async () => {
  const sinVinculo = await correr(resolverProfesionalActor(sinProfesionales), { user: medico });
  assert.ok(sinVinculo.error instanceof ForbiddenError);

  const inactivo = await correr(resolverProfesionalActor(conProfesional('baja')), { user: medico });
  assert.ok(inactivo.error instanceof ForbiddenError);
});

test('soloPropioProfesional: el Administrador puede operar sobre otro profesional; el médico no', async () => {
  const mw = soloPropioProfesional('profesionalId');

  const comoAdmin = await correr(mw, { user: admin, params: { profesionalId: '99' } });
  assert.equal(comoAdmin.error, undefined);
  assert.equal(comoAdmin.siguio, true);

  const comoMedico = await correr(mw, {
    user: medico,
    profesional: { id: 7 },
    params: { profesionalId: '99' },
  });
  assert.ok(comoMedico.error instanceof ForbiddenError);
});

test('soloAutor: el Administrador modifica registros ajenos (pero un id inexistente sigue dando 404)', async () => {
  const autorDe = async (id: number) => (id === 1 ? 5 : null);
  const mw = soloAutor(autorDe);

  const ajeno = await correr(mw, { user: admin, params: { id: '1' } });
  assert.equal(ajeno.error, undefined);

  const inexistente = await correr(mw, { user: admin, params: { id: '2' } });
  assert.ok(inexistente.error instanceof Error);
  assert.equal((inexistente.error as any).statusCode ?? (inexistente.error as any).status ?? 404, 404);

  const medicoAjeno = await correr(mw, { user: medico, profesional: { id: 7 }, params: { id: '1' } });
  assert.ok(medicoAjeno.error instanceof ForbiddenError);
});

test('fijarActorEnBody: el administrador sin profesional deja el body como vino; con profesional lo pisa; el resto sigue exigiendo vínculo', async () => {
  const mw = fijarActorEnBody('profesionalId');

  const reqAdmin: any = { user: admin, body: { profesionalId: 42 } };
  assert.equal((await correr(mw, reqAdmin)).error, undefined);
  assert.equal(reqAdmin.body.profesionalId, 42);

  const reqAdminVinculado: any = { user: admin, profesional: { id: 7 }, body: { profesionalId: 42 } };
  await correr(mw, reqAdminVinculado);
  assert.equal(reqAdminVinculado.body.profesionalId, 7);

  const reqMedicoSinVinculo: any = { user: medico, body: { profesionalId: 42 } };
  assert.ok((await correr(mw, reqMedicoSinVinculo)).error instanceof ForbiddenError);
});

test('profesionalIdObjetivo: el administrador elige el profesional; el resto siempre es el propio', () => {
  assert.equal(profesionalIdObjetivo({ user: admin } as any, '15'), 15);
  assert.throws(() => profesionalIdObjetivo({ user: admin } as any, 'abc'), BadRequestError);
  // `me` o sin valor → el propio (403 si el administrador no tiene profesional)
  assert.throws(() => profesionalIdObjetivo({ user: admin } as any, 'me'), ForbiddenError);
  assert.equal(profesionalIdObjetivo({ user: admin, profesional: { id: 7 } } as any, 'me'), 7);
  // un médico no puede apuntar a otro: el pedido se ignora
  assert.equal(profesionalIdObjetivo({ user: medico, profesional: { id: 7 } } as any, '15'), 7);
});
