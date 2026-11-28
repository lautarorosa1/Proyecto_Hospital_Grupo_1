import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';

import { SseChannel } from '../../../../src/shared/infrastructure/sse/SseChannel';
import { ForbiddenError, TooManyRequestsError, UnauthorizedError } from '../../../../src/shared/errors';

// ---------- Dobles ----------
class ResFalso extends EventEmitter {
  escrito: string[] = [];
  cabeceras: Record<string, string> = {};
  abierta = false;
  writableEnded = false;
  writableLength = 0;
  setHeader(k: string, v: string) { this.cabeceras[k] = v; }
  writeHead() { this.abierta = true; }
  write(t: string) { this.escrito.push(t); return true; }
  end() { this.writableEnded = true; this.emit('close'); }
}

const pedido = (user: unknown, ip = '10.0.0.1') => {
  const req: any = new EventEmitter();
  req.user = user;
  req.ip = ip;
  req.query = {};
  return req;
};

function conectar(canal: SseChannel<any>, req: any) {
  const res = new ResFalso();
  let error: unknown;
  canal.suscribir(req, res as any, (e?: unknown) => { error = e; });
  return { res, error: () => error };
}

const usuario = (id: string, exp?: number) => ({ userId: id, roles: [], permisos: [], exp });

// ---------- Tests ----------
test('sin sesión no se abre la conexión: 401', () => {
  const canal = new SseChannel();
  const { res, error } = conectar(canal, pedido(undefined));
  assert.ok(error() instanceof UnauthorizedError);
  assert.equal(res.abierta, false);
  assert.equal(canal.cantidadClientes, 0);
});

test('el objeto escuchado se valida antes de abrir (403 del filtro)', () => {
  const canal = new SseChannel(() => { throw new ForbiddenError('otro profesional'); });
  const { res, error } = conectar(canal, pedido(usuario('u1')));
  assert.ok(error() instanceof ForbiddenError);
  assert.equal(res.abierta, false);
});

test('máximo de conexiones por usuario: la siguiente recibe 429 y al cerrar se libera el cupo', () => {
  const canal = new SseChannel(undefined, { maxPorUsuario: 2 });
  const a = conectar(canal, pedido(usuario('u1')));
  conectar(canal, pedido(usuario('u1')));
  const c = conectar(canal, pedido(usuario('u1')));
  assert.ok(c.error() instanceof TooManyRequestsError);
  assert.equal(c.res.abierta, false);
  assert.equal(c.res.cabeceras['Retry-After'], '30');

  // otro usuario no se ve afectado
  assert.equal(conectar(canal, pedido(usuario('u2'))).error(), undefined);

  a.res.end(); // se cae una conexión de u1
  assert.equal(conectar(canal, pedido(usuario('u1'))).error(), undefined);
});

test('máximo por IP y total del canal', () => {
  const porIp = new SseChannel(undefined, { maxPorIp: 1 });
  conectar(porIp, pedido(usuario('u1'), '1.1.1.1'));
  assert.ok(conectar(porIp, pedido(usuario('u2'), '1.1.1.1')).error() instanceof TooManyRequestsError);
  assert.equal(conectar(porIp, pedido(usuario('u2'), '2.2.2.2')).error(), undefined);

  const total = new SseChannel(undefined, { maxTotal: 2 });
  conectar(total, pedido(usuario('u1'), '1.1.1.1'));
  conectar(total, pedido(usuario('u2'), '2.2.2.2'));
  assert.ok(conectar(total, pedido(usuario('u3'), '3.3.3.3')).error() instanceof TooManyRequestsError);
});

test('timeout total: avisa, cierra y libera el cupo', async () => {
  const canal = new SseChannel(undefined, { timeoutMs: 30 });
  const { res } = conectar(canal, pedido(usuario('u1')));
  assert.equal(canal.cantidadClientes, 1);

  await new Promise((r) => setTimeout(r, 80));

  assert.equal(res.writableEnded, true);
  assert.ok(res.escrito.some((t) => t.includes('event: cierre')));
  assert.equal(canal.cantidadClientes, 0);
});

test('la conexión no vive más que el token', async () => {
  const canal = new SseChannel(undefined, { timeoutMs: 60_000 });
  const vence = Math.floor(Date.now() / 1000) + 1; // vence en ~1 s
  const { res } = conectar(canal, pedido(usuario('u1', vence)));
  await new Promise((r) => setTimeout(r, 1300));
  assert.equal(res.writableEnded, true);

  // token ya vencido: ni se abre
  const vencido = conectar(canal, pedido(usuario('u1', Math.floor(Date.now() / 1000) - 5)));
  assert.ok(vencido.error() instanceof UnauthorizedError);
});

test('difundir respeta el filtro y corta a quien no lee (buffer lleno)', () => {
  const canal = new SseChannel<{ id: number }>((req) => ({ id: req.query.id }));
  const r1: any = pedido(usuario('u1')); r1.query = { id: 1 };
  const r2: any = pedido(usuario('u2')); r2.query = { id: 2 };
  const a = conectar(canal, r1);
  const b = conectar(canal, r2);

  canal.difundir('aviso', { x: 1 }, (f) => f.id === 1);
  assert.ok(a.res.escrito.some((t) => t.includes('event: aviso')));
  assert.ok(!b.res.escrito.some((t) => t.includes('event: aviso')));

  b.res.writableLength = 5_000_000;
  canal.difundir('aviso', { x: 2 });
  assert.equal(b.res.writableEnded, true);
  assert.equal(canal.cantidadClientes, 1);
});
