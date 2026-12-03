/*
 * Prueba de humo en un navegador real: cada página del sitio, en escritorio y
 * en celular, sin errores de JavaScript, sin console.error y sin pedidos
 * fallidos o con estado ≥ 400 (salvo la propia 404, que lo es a propósito).
 *
 * Necesita el sitio servido: `npm run build && npm run preview` en otra
 * terminal (o E21_URL apuntando a donde esté). Si no hay servidor, se saltea.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarChrome } from './cdp.mjs';

const BASE = (process.env.E21_URL ?? 'http://localhost:4321').replace(/\/$/, '');

async function hayServidor() {
  try {
    return (await fetch(BASE + '/')).ok;
  } catch {
    return false;
  }
}
const servidor = await hayServidor();
const saltear = !servidor && `no hay servidor en ${BASE} (npm run preview)`;

const PROYECTOS = [
  'cavas-de-haedo', 'chana-i', 'patios-del-regimiento', 'patios-del-vitraux', 'patios-maldonado',
  'sushi-wok', 'terrazas-de-cajal', 'terrazas-de-italia', 'vila-rodona', 'villa-platero',
];
const PAGINAS = ['/', ...PROYECTOS.map((s) => `/proyectos/${s}/`)];

for (const [etiqueta, ancho, alto, movil, menosMovimiento] of [
  ['escritorio', 1440, 900, false, false],
  ['celular', 390, 844, true, false],
  // los caminos de "menos movimiento" son otro código (sin motor, sin
  // preloader, grilla fija): también tienen que andar sin errores
  ['escritorio con menos movimiento', 1440, 900, false, true],
]) {
  test(`páginas sin errores — ${etiqueta}`, { skip: saltear, timeout: 180000 }, async () => {
    const pag = await lanzarChrome({ ancho, alto });
    try {
      await pag.enviar('Emulation.setDeviceMetricsOverride', {
        width: ancho, height: alto, deviceScaleFactor: movil ? 3 : 1, mobile: movil,
      });
      if (menosMovimiento) {
        await pag.enviar('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
        });
      }
      if (movil) await pag.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      const problemas = [];
      for (const ruta of PAGINAS) {
        pag.errores.length = 0;
        pag.fallas.length = 0;
        pag.respuestas.length = 0;
        await pag.ir(BASE + ruta, { esperaMs: 600 });
        // recorrer la página entera: dispara lazy-load, observers y el fetch
        // de la axonometría
        await pag.evaluar(`(async () => {
          const h = document.documentElement.scrollHeight;
          for (let y = 0; y <= h; y += innerHeight * 0.8) {
            scrollTo({ top: y, behavior: 'instant' });
            await new Promise((r) => setTimeout(r, 120));
          }
        })()`);
        await pag.esperar(500);
        for (const e of pag.errores) problemas.push(`${ruta}: error — ${e}`);
        for (const f of pag.fallas) problemas.push(`${ruta}: red — ${f}`);
        for (const r of pag.respuestas) {
          if (r.status >= 400 && r.url.startsWith(BASE)) problemas.push(`${ruta}: ${r.status} ${r.url}`);
        }
      }
      assert.deepEqual(problemas, []);
    } finally {
      await pag.cerrarChrome();
    }
  });
}

test('una URL inexistente responde la 404 del sitio', { skip: saltear }, async () => {
  const r = await fetch(BASE + '/no-existe-esta-pagina/');
  assert.equal(r.status, 404);
  assert.match(await r.text(), /Esta página no existe/);
});
