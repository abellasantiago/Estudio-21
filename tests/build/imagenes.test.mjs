/*
 * Imágenes del build: lo que el `srcset` de cada card de la home le ofrece al
 * navegador. Sin servidor ni navegador: lee `dist/` y las fuentes de
 * `src/assets/`.
 *
 * Requiere `npm run build` antes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));
const FOTOS = fileURLToPath(new URL('../../src/assets/proyectos/', import.meta.url));

/** El escalón más grande que piden las cards (ver ProyectosHelicoidal.astro). */
const TOPE_CARD = 1400;

/** slug → ancho del archivo de su portada. */
async function anchosOriginales() {
  const out = {};
  for (const d of readdirSync(FOTOS, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const portada = readdirSync(FOTOS + d.name).find((f) => f.startsWith('portada.'));
    if (portada) out[d.name] = (await sharp(FOTOS + d.name + '/' + portada).metadata()).width;
  }
  return out;
}

/** slug → anchos (descriptores `w`) del <source> avif de su card. */
function anchosDeLasCards() {
  const html = readFileSync(DIST + 'index.html', 'utf8');
  const out = {};
  const cards = [...html.matchAll(/<li[^>]*class="pr-card[^"]*"[^>]*data-slug="([^"]+)"/g)];
  cards.forEach((m, k) => {
    const fin = cards[k + 1]?.index ?? html.length;
    const tramo = html.slice(m.index, fin);
    const srcset = tramo.match(/<source[^>]*type="image\/avif"[^>]*srcset="([^"]+)"/)?.[1]
      ?? tramo.match(/<source[^>]*srcset="([^"]+)"[^>]*type="image\/avif"/)?.[1];
    if (srcset) out[m[1]] = srcset.split(',').map((c) => Number(c.trim().split(/\s+/)[1].replace('w', '')));
  });
  return out;
}

// Una foto más chica que el escalón más grande tiene que ofrecerse ENTERA: el
// servicio de imágenes de Astro ya descarta los anchos que no alcanza y suma
// el del archivo. Si el componente filtra la lista antes, ese último escalón
// se pierde — pasó con Cavas de Haedo (946px), que quedó en 820.
test('cada card ofrece su portada hasta el ancho del archivo (o el tope)', async () => {
  const originales = await anchosOriginales();
  const cards = anchosDeLasCards();
  assert.ok(Object.keys(cards).length >= 10, 'no se encontraron las cards en dist/index.html');
  const faltan = [];
  for (const [slug, anchos] of Object.entries(cards)) {
    const esperado = Math.min(TOPE_CARD, originales[slug]);
    const mayor = Math.max(...anchos);
    if (mayor < esperado) faltan.push(`${slug}: el mayor es ${mayor}w y el archivo da ${originales[slug]}`);
  }
  assert.deepEqual(faltan, []);
});
