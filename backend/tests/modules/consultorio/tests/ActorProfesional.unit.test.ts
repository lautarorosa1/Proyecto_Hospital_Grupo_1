import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  profesionalAutenticado,
  resolverProfesionalActor,
  soloPropioProfesional,
  usuarioAutenticado,
} from '../../../../src/shared/http/actor';
import { ForbiddenError, UnauthorizedError } from '../../../../src/shared/errors';
import type { Profesional } from '../../../../src/modules/admision/profesionales/domain/Profesional';

// ---------- Dobles ----------
const profesional = (p: Partial<Profesional>): Profesional => ({
  id: 1,
  usuarioId: null,
  nombre: 'Ana',
  apellido: 'Paz',
  dni: '1',
  email: 'a@x.com',
  matricula: 'M1',
  tipoProfesional: 'medico',
  duracionTurnoMin: 30,
  estado: 'activo',
  ...p,
});

const repo = (lista: Profesional[]) => ({
  findByUsuarioId: async (usuarioId: string) => lista.find((p) => p.usuarioId === usuarioId) ?? null,
});

// Ejecuta un middleware y devuelve el error que pasó a next() (undefined si siguió normalmente)
async function correr(mw: (req: any, res: any, next: (e?: unknown) => void) => unknown, req: any) {
  let error: unknown;
  await new Promise<void>((resolve) => {
    const next = (e?: unknown) => {
      error = e;
      resolve();
    };
    Promise.resolve(mw(req, {}, next)).catch((e) => {
      error = e;
      resolve();
    });
  });
  return error;
}

// ---------- Tests ----------
test('el actor sale del usuario autenticado: se vincula Usuario ↔ Profesional', async () => {
  const req: any = { user: { userId: 'uuid-ana' }, params: {}, body: { profesionalId: 99 } };
  const mw = resolverProfesionalActor(repo([profesional({ id: 7, usuarioId: 'uuid-ana' })]));

  assert.equal(await correr(mw, req), undefined);
  // Ignora el profesionalId que mande el cliente
  assert.equal(profesionalAutenticado(req).id, 7);
  assert.equal(profesionalAutenticado(req).usuarioId, 'uuid-ana');
});

test('un usuario sin profesional vinculado, o con el profesional inactivo, recibe 403', async () => {
  const lista = [
    profesional({ id: 1, usuarioId: 'uuid-ana' }),
    profesional({ id: 2, usuarioId: 'uuid-luis', estado: 'licencia' }),
  ];
  const mw = resolverProfesionalActor(repo(lista));

  const sinVinculo = await correr(mw, { user: { userId: 'uuid-admin' }, params: {} });
  assert.ok(sinVinculo instanceof ForbiddenError);
  assert.match((sinVinculo as Error).message, /no está vinculado/);

  const inactivo = await correr(mw, { user: { userId: 'uuid-luis' }, params: {} });
  assert.ok(inactivo instanceof ForbiddenError);
  assert.match((inactivo as Error).message, /no está activo/);
});

test('sin sesión no hay actor: 401', async () => {
  const mw = resolverProfesionalActor(repo([]));
  assert.ok((await correr(mw, { params: {} })) instanceof UnauthorizedError);
  assert.throws(() => usuarioAutenticado({} as any), UnauthorizedError);
});

test('soloPropioProfesional: el :profesionalId solo puede ser el propio (o "me")', async () => {
  const mw = soloPropioProfesional();
  const actor = { id: 7, usuarioId: 'uuid-ana', nombre: 'Ana', apellido: 'Paz', tipoProfesional: 'medico' };

  assert.equal(await correr(mw, { profesional: actor, params: { profesionalId: '7' } }), undefined);
  assert.equal(await correr(mw, { profesional: actor, params: { profesionalId: 'me' } }), undefined);

  // Intento de leer/operar como otro profesional (BOLA)
  const ajeno = await correr(mw, { profesional: actor, params: { profesionalId: '8' } });
  assert.ok(ajeno instanceof ForbiddenError);
  // "07" o "7abc" no son el mismo id
  assert.ok((await correr(mw, { profesional: actor, params: { profesionalId: '07' } })) instanceof ForbiddenError);
  assert.ok((await correr(mw, { profesional: actor, params: { profesionalId: '7abc' } })) instanceof ForbiddenError);
});

test('soloPropioProfesional sin actor resuelto deniega (falla cerrado)', async () => {
  const error = await correr(soloPropioProfesional(), { params: { profesionalId: '7' } });
  assert.ok(error instanceof ForbiddenError);
});

// ---------- fijarActorEnBody / quitarDelBody / soloAutor ----------
import { fijarActorEnBody, quitarDelBody, soloAutor } from '../../../../src/shared/http/actor';
import { NotFoundError } from '../../../../src/shared/errors';

const actor7 = { id: 7, usuarioId: 'uuid-ana', nombre: 'Ana', apellido: 'Paz', tipoProfesional: 'enfermero' };

test('fijarActorEnBody pisa el profesionalId/enfermeroId que mande el cliente', async () => {
  const req: any = { profesional: actor7, body: { profesionalId: 99, enfermeroId: 98, dosis: '1g' } };
  assert.equal(await correr(fijarActorEnBody('profesionalId', 'enfermeroId'), req), undefined);
  assert.equal(req.body.profesionalId, 7);
  assert.equal(req.body.enfermeroId, 7);
  assert.equal(req.body.dosis, '1g'); // el resto del body no se toca

  // Sin body también deja al actor fijado
  const sinBody: any = { profesional: actor7 };
  await correr(fijarActorEnBody('profesionalId'), sinBody);
  assert.deepEqual(sinBody.body, { profesionalId: 7 });

  // Sin actor resuelto: falla cerrado
  assert.ok((await correr(fijarActorEnBody('profesionalId'), { body: {} })) instanceof ForbiddenError);
});

test('quitarDelBody descarta autor/paciente/internación en las actualizaciones', async () => {
  const req: any = { body: { profesionalId: 9, internacionId: 3, pacienteId: 4, id: 1, contenido: 'x' } };
  await correr(quitarDelBody('id', 'profesionalId', 'internacionId', 'pacienteId'), req);
  assert.deepEqual(req.body, { contenido: 'x' });
});

test('soloAutor: solo el autor modifica; otro profesional 403; inexistente 404', async () => {
  const autores = new Map([[1, 7], [2, 8]]);
  const mw = soloAutor(async (id) => autores.get(id) ?? null);

  assert.equal(await correr(mw, { profesional: actor7, params: { id: '1' } }), undefined);
  assert.ok((await correr(mw, { profesional: actor7, params: { id: '2' } })) instanceof ForbiddenError);
  assert.ok((await correr(mw, { profesional: actor7, params: { id: '99' } })) instanceof NotFoundError);
  assert.ok((await correr(mw, { profesional: actor7, params: { id: 'abc' } })) instanceof Error);
  assert.ok((await correr(mw, { params: { id: '1' } })) instanceof ForbiddenError); // sin actor
});
