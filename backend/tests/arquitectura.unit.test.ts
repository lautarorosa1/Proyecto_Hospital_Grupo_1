import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative, sep } from 'node:path';

/**
 * Reglas de dependencia entre módulos (ver INTERACCIONES.md). Un archivo de un módulo solo
 * puede importar de OTRO módulo en dos casos:
 *   1. Composición: un `*.module.ts` importando el `*.module.ts` de otro módulo (usa su fachada `api`).
 *   2. Relaciones de base de datos: una `*Entity.ts` importando otra `*Entity.ts` (FK de TypeORM).
 * Todo lo demás (repositorios, servicios, DTOs, dominio de otro módulo) está prohibido: se
 * habla por eventos, por puertos propios o por la fachada que arma el `*.module.ts`.
 */
const SRC = join(__dirname, '..', 'src');
const MODULES = join(SRC, 'modules');

const archivos = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : p.endsWith('.ts') ? [p] : [];
  });

// "admision" agrupa submódulos: pacientes, turnos, guardia...
function moduloDe(ruta: string): string {
  const [a, b] = relative(MODULES, ruta).split(sep);
  return a === 'admision' ? `admision/${b}` : a;
}

const esModule = (p: string) => p.endsWith('.module.ts');
const esEntity = (p: string) => /Entity\.ts$/.test(p);

function importsRelativos(archivo: string): string[] {
  const texto = readFileSync(archivo, 'utf8');
  const rutas: string[] = [];
  for (const m of texto.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) rutas.push(m[1]);
  return rutas;
}

function resolver(desde: string, spec: string): string {
  const base = normalize(join(dirname(desde), spec));
  for (const ext of ['.ts', '/index.ts']) {
    try {
      if (statSync(base + ext).isFile()) return base + ext;
    } catch {
      /* siguiente */
    }
  }
  return base + '.ts';
}

test('los módulos no se importan entre sí salvo composición (*.module.ts) y relaciones de entidades', () => {
  const violaciones: string[] = [];

  for (const archivo of archivos(MODULES)) {
    const origen = moduloDe(archivo);
    for (const spec of importsRelativos(archivo)) {
      const destino = resolver(archivo, spec);
      if (!destino.startsWith(MODULES + sep)) continue; // shared, config, data-source: kernel
      if (moduloDe(destino) === origen) continue;

      const composicion = esModule(archivo) && esModule(destino);
      const relacionDb = esEntity(archivo) && esEntity(destino);
      if (composicion || relacionDb) continue;

      violaciones.push(`${relative(SRC, archivo)} → ${relative(SRC, destino)}`);
    }
  }

  assert.deepEqual(violaciones, [], `Imports prohibidos entre módulos:\n${violaciones.join('\n')}`);
});

test('el kernel compartido (shared) no depende de ningún módulo', () => {
  const violaciones: string[] = [];
  for (const archivo of archivos(join(SRC, 'shared'))) {
    for (const spec of importsRelativos(archivo)) {
      if (resolver(archivo, spec).startsWith(MODULES + sep)) {
        violaciones.push(`${relative(SRC, archivo)} → ${spec}`);
      }
    }
  }
  // La raíz de composición es la única excepción: conecta los módulos entre sí.
  const permitidos = violaciones.filter((v) => !v.startsWith(join('shared', 'events', 'initSubscribers.ts')));
  assert.deepEqual(permitidos, [], `shared importa módulos:\n${permitidos.join('\n')}`);
});
