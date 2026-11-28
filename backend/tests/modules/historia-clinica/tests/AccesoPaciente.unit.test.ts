import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  AccesoPacienteService,
  type RelacionesAsistenciales,
} from '../../../../src/modules/historia-clinica/application/AccesoPacienteService';
import { crearGuardasPaciente } from '../../../../src/modules/historia-clinica/adapters/guardasPaciente';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../../../src/shared/errors';

// ---------- Dobles ----------
function relaciones(r: Partial<{ turnos: [number, number][]; internados: number[]; guardia: number[] }>): RelacionesAsistenciales {
  return {
    tieneTurnoConPaciente: async (prof, pac) => (r.turnos ?? []).some(([a, b]) => a === prof && b === pac),
    tieneInternacionActiva: async (pac) => (r.internados ?? []).includes(pac),
    tieneIngresoGuardiaActivo: async (pac) => (r.guardia ?? []).includes(pac),
  };
}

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

// El servicio no importa otros módulos: las relaciones se inyectan al arrancar (definirRelaciones)
function conRelaciones(r: Parameters<typeof relaciones>[0]) {
  const servicio = new AccesoPacienteService();
  servicio.definirRelaciones(relaciones(r));
  return servicio;
}

const actor = { id: 7, usuarioId: 'uuid-ana', nombre: 'Ana', apellido: 'Paz', tipoProfesional: 'medico' };

// ---------- Tests ----------
test('acceso a un paciente: turno propio, internación activa o guardia activa', async () => {
  const acceso = conRelaciones({ turnos: [[7, 10]], internados: [20], guardia: [30] });

  assert.equal(await acceso.puedeAcceder(7, 10), true); // su paciente de consultorio
  assert.equal(await acceso.puedeAcceder(7, 20), true); // internado
  assert.equal(await acceso.puedeAcceder(7, 30), true); // en guardia
  assert.equal(await acceso.puedeAcceder(7, 99), false); // sin relación
  assert.equal(await acceso.puedeAcceder(8, 10), false); // el turno es de OTRO profesional
});

test('ids inválidos nunca habilitan el acceso', async () => {
  const acceso = conRelaciones({ turnos: [[7, 10]] });
  assert.equal(await acceso.puedeAcceder(0, 10), false);
  assert.equal(await acceso.puedeAcceder(7, -1), false);
  assert.equal(await acceso.puedeAcceder(7, Number.NaN), false);
  await assert.rejects(() => acceso.exigirAcceso(7, 99), ForbiddenError);
});

test('guarda por :pacienteId: deja pasar con relación y deniega 403 sin ella', async () => {
  const acceso = conRelaciones({ turnos: [[7, 10]] });
  const { porParam } = crearGuardasPaciente({ findByUsuarioId: async () => null }, acceso);

  assert.equal(await correr(porParam, { profesional: actor, params: { pacienteId: '10' } }), undefined);
  assert.ok((await correr(porParam, { profesional: actor, params: { pacienteId: '11' } })) instanceof ForbiddenError);
  // sin profesional resuelto: falla cerrado
  assert.ok((await correr(porParam, { params: { pacienteId: '10' } })) instanceof ForbiddenError);
  // id basura → 400, no se consulta nada
  assert.ok((await correr(porParam, { profesional: actor, params: { pacienteId: 'abc' } })) instanceof BadRequestError);
});

test('guarda por body: crear un registro para un paciente ajeno es 403', async () => {
  const acceso = conRelaciones({ turnos: [[7, 10]] });
  const { porBody } = crearGuardasPaciente({ findByUsuarioId: async () => null }, acceso);

  assert.equal(await correr(porBody, { profesional: actor, body: { pacienteId: 10 } }), undefined);
  assert.ok((await correr(porBody, { profesional: actor, body: { pacienteId: 11 } })) instanceof ForbiddenError);
  assert.ok((await correr(porBody, { profesional: actor, body: {} })) instanceof BadRequestError);
  assert.ok((await correr(porBody, { profesional: actor })) instanceof BadRequestError);
});

test('guarda por recurso: el paciente sale del registro guardado, no del cliente', async () => {
  const acceso = conRelaciones({ turnos: [[7, 10]] });
  const alergias = new Map([
    [1, { pacienteId: 10 }], // de un paciente de Ana
    [2, { pacienteId: 11 }], // de OTRO paciente
  ]);
  const { porRecurso } = crearGuardasPaciente({ findByUsuarioId: async () => null }, acceso, async (id) => {
    const a = alergias.get(id);
    if (!a) throw new NotFoundError('Alergia no encontrada');
    return a;
  });

  assert.equal(await correr(porRecurso, { profesional: actor, params: { id: '1' } }), undefined);

  // IDOR clásico: pedir /alergias/2 aunque el body diga que es del paciente 10
  const ajeno = await correr(porRecurso, { profesional: actor, params: { id: '2' }, body: { pacienteId: 10 } });
  assert.ok(ajeno instanceof ForbiddenError);

  assert.ok((await correr(porRecurso, { profesional: actor, params: { id: '99' } })) instanceof NotFoundError);
});

test('sin relaciones definidas (no se conectó la composición) nadie accede: falla cerrado', async () => {
  const acceso = new AccesoPacienteService();
  assert.equal(await acceso.puedeAcceder(7, 10), false);
  await assert.rejects(() => acceso.exigirAcceso(7, 10), ForbiddenError);
});
