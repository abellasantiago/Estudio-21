/*
 * Las direcciones del WordPress viejo llevan a una página que existe, y no
 * figuran en el sitemap. Requiere `npm run build` antes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { redirecciones } from '../../src/data/redirecciones.mjs';

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const skip = !existsSync(join(DIST, 'index.html')) && 'falta npm run build';

test('cada dirección vieja redirige a una página y un ancla que existen', { skip }, () => {
  for (const [viejo, destino] of Object.entries(redirecciones)) {
    const html = readFileSync(join(DIST, viejo, 'index.html'), 'utf8');
    assert.ok(html.includes(`content="0;url=${destino}"`), `${viejo} no redirige a ${destino}`);
    const [ruta, ancla] = destino.split('#');
    const nueva = readFileSync(join(DIST, ruta, 'index.html'), 'utf8');
    if (ancla) assert.match(nueva, new RegExp(`\\sid="${ancla}"`), `${viejo} → #${ancla}`);
  }
});

test('el sitemap no lista las direcciones viejas', { skip }, () => {
  const xml = readdirSync(DIST)
    .filter((n) => /^sitemap-\d+\.xml$/.test(n))
    .map((n) => readFileSync(join(DIST, n), 'utf8'))
    .join('');
  const rutas = [...xml.matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname);
  assert.ok(rutas.includes('/'));
  assert.deepEqual(rutas.filter((r) => r.replace(/^\/|\/$/g, '') in redirecciones), []);
});
