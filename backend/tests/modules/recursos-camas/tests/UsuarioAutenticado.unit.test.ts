import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CamaService, USUARIO_SISTEMA_ID } from '../../../../src/modules/recursos-camas/application/CamaService';
import { UnauthorizedError } from '../../../../src/shared/errors';
import type { ICamaRepository } from '../../../../src/modules/recursos-camas/domain/ICamaRepository';
import type { IPublicadorEstadoCama } from '../../../../src/modules/recursos-camas/domain/IEventosRecursosCamas';
import type { IHabitacionRepository } from '../../../../src/modules/recursos-camas/domain/IHabitacionRepository';

// ---------- Dobles ----------
function armar() {
  const recibidos: { usuarioId: string }[] = [];
  const publicados: { usuario_id: string }[] = [];
  const fecha = new Date().toISOString();

  const cama = (estado: string) => ({ id: 1, habitacion_id: 1, estado });
  const historial = (usuarioId: string, nuevo: string) => ({
    id: 1, cama_id: 1, estado_anterior: 'Libre', estado_nuevo: nuevo, fecha_cambio: fecha, usuario_id: usuarioId,
  });

  const repo = {
    asignar: async (i: { usuarioId: string; pacienteId: number }) => {
      recibidos.push({ usuarioId: i.usuarioId });
      return {
        ok: true,
        cama: cama('Ocupada'),
        historial: historial(i.usuarioId, 'Ocupada'),
        asignacion: { id: 1, cama_id: 1, paciente_id: i.pacienteId, fecha_asignacion: fecha, fecha_liberacion: null },
      };
    },
    cambiarEstado: async (i: { usuarioId: string; estadoNuevo: string }) => {
      recibidos.push({ usuarioId: i.usuarioId });
      return { ok: true, cama: cama(i.estadoNuevo), historial: historial(i.usuarioId, i.estadoNuevo), asignacion: null };
    },
  } as unknown as ICamaRepository;

  const publicador = {
    publicarCambioEstado: async (e: { usuario_id: string }) => void publicados.push(e),
    publicarAsignacion: async () => {},
  } as unknown as IPublicadorEstadoCama;

  const service = new CamaService(repo, {} as IHabitacionRepository, publicador);
  return { service, recibidos, publicados };
}

// ---------- Tests ----------
test('asignar cama registra el usuario AUTENTICADO, no el que mande el cliente', async () => {
  const { service, recibidos, publicados } = armar();

  // El body intenta suplantar a otro usuario
  const r = await service.asignar(1, { paciente_id: 5, usuario_id: 'otro-usuario' } as never, 'uuid-real');

  assert.deepEqual(recibidos, [{ usuarioId: 'uuid-real' }]);
  assert.equal(r.historial.usuario_id, 'uuid-real');
  assert.equal(publicados[0].usuario_id, 'uuid-real');
});

test('cambiar estado y pasar a limpieza registran el usuario autenticado', async () => {
  const { service, recibidos } = armar();

  const libre = await service.cambiarEstado(1, { estado: 'Libre', usuario_id: 'otro' } as never, 'uuid-real');
  const limpieza = await service.pasarAEnLimpieza(1, 'uuid-admin');

  assert.equal(libre.historial.usuario_id, 'uuid-real');
  assert.equal(limpieza.historial.usuario_id, 'uuid-admin');
  assert.deepEqual(recibidos.map((r) => r.usuarioId), ['uuid-real', 'uuid-admin']);
});

test('sin usuario autenticado no se modifica la cama (401) y no se llama al repositorio', async () => {
  const { service, recibidos } = armar();

  await assert.rejects(() => service.asignar(1, { paciente_id: 5 }, ''), UnauthorizedError);
  await assert.rejects(() => service.asignar(1, { paciente_id: 5 }, undefined as never), UnauthorizedError);
  await assert.rejects(() => service.cambiarEstado(1, { estado: 'Libre' }, '  '), UnauthorizedError);
  await assert.rejects(() => service.pasarAEnLimpieza(1, undefined as never), UnauthorizedError);

  assert.equal(recibidos.length, 0);
});

test('el alta sin usuario queda a nombre del sistema (no de un id inventado)', async () => {
  const { service, recibidos } = armar();
  await service.liberarPorAlta(1);
  assert.deepEqual(recibidos, [{ usuarioId: USUARIO_SISTEMA_ID }]);
  assert.equal(USUARIO_SISTEMA_ID, 'sistema');
});
