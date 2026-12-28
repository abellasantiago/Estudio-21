/*
 * Graba la vista previa del showroom que muestra la tarjeta del hero al pasar
 * el mouse (src/assets/showroom/<slug>-previa.mp4). A mano y en una Mac, sólo
 * cuando cambia el showroom:
 *
 *   node scripts/showroom/grabar-vista-previa.mjs [carpeta site/ del showroom]
 *
 * Usa el modo de grabación del showroom completo (`?demo&rec=1`), que avanza
 * cuadro por cuadro, con un guion propio (`GUION`) que se le agrega al vuelo: el
 * edificio entero en la ciudad, de día; el Nivel 3 con el cursor pasando por tres
 * unidades, que se iluminan, y el click en la última, que abre su ficha; y el
 * paso del día a la noche. La ficha va sin el precio: el video no se entera
 * cuando cambia la lista. El repo del showroom no se toca. Tarda menos de un
 * minuto.
 */
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { lanzarChrome, esperar } from '../../tests/e2e/cdp.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../..');
const SITIO = resolve(process.argv[2] ?? join(RAIZ, '../Chana-I-Showroom/site'));
const SALIDA = join(RAIZ, 'src/assets/showroom/chana-i-previa.mp4');
const PASO = 24; // cuadros por segundo: el recorrido va a velocidad real
/* Mismo formato que las tomas de show_demo.js (explicado ahí): `keys` de la
   cámara [ángulo, elevación, distancia, fov, altura]; `cursor` [segundo, unidad].
   Entran de una (`xd`) y salen de una (`fin`): el fundido lo hace este script. */
const TOMAS = [
  // la cámara va a la altura de la azotea para que mande la fachada; más abajo
  // o más cerca se le meten delante los edificios de enfrente
  { id: 'previa-edificio' },
  // ventana más chica = ficha más grande; se corta antes de que la ficha se vaya
  { id: 'previa-unidades', escala: 1.2, sale: 14 },
  { id: 'previa-noche' },
];
const GUION = `
    { id: 'previa-edificio', dur: 3.2, x: 'negro', xd: .04, fin: .04, state: 'edificio', modes: [[0, 'dia']],
      cam: 'orbit', world: true, at: () => V3(LCw[0], LCw[1], 0), ease: (t) => t,
      keys: [[247, 11, 63, 32, 6], [231, 10.5, 59, 32, 6]] },
    { id: 'previa-unidades', dur: 5.7, x: 'negro', xd: .04, fin: .04, state: 'plantas', level: 'N3', cam: 'seg',
      keys: [[0, 206, 57, 49, 30, 22, 14.5, () => ZC3()], [2.5, 213, 55, 47, 30, 22, 14.5, () => ZC3(), 's'],
        [3.7, 216, 53, 33, 30, 29.5, 17.5, 9.3, 's'], [5.7, 220, 52, 32, 30, 29.5, 17.5, 9.3]],
      ui: { cursor: [[.1, 'in'], [.85, '301'], [1.55, '302'], [2.25, '303'], [3.9, 'ficha'], [9, 'out']], click: [[2.6, '303']] } },
    { id: 'previa-noche', dur: 4.4, x: 'negro', xd: .04, fin: .04, state: 'edificio', modes: [[.06, 'dia'], [.42, 'tarde'], [.78, 'noche']],
      cam: 'orbit', world: true, at: () => V3(LCw[0], LCw[1], 0), ease: (t) => t,
      keys: [[204, 13, 76, 40, 7], [222, 11, 69, 40, 8]] },`;
const [ANCHO, ALTO] = [1200, 750]; // la ventana que se graba
const [W, H, FPS, BITS] = [880, 550, 24, 750_000]; // el video
// Los cuadros de las puntas (los que salen de negro) se tiran y las tomas se
// encadenan con un fundido, la última con la primera también (va en bucle). El
// video empieza siempre con el edificio entero.
const [ENTRA, SALE, FUNDE] = [2, 2, 9];
const TAPAR = '#ficha .price, #ficha .mp, #ficha .star, #ficha [data-cmp] { display: none !important }';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp' };
const srv = createServer((q, r) => {
  try {
    const f = join(SITIO, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(SITIO)) throw 0;
    let cuerpo = readFileSync(f);
    if (f.endsWith('index.html')) {
      const ancla = 'const PRESENTACION = [';
      const html = cuerpo.toString('utf8');
      if (html.split(ancla).length !== 2) throw new Error('El modo de grabación del showroom cambió');
      cuerpo = html.replace(ancla, () => ancla + GUION);
    }
    r.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream' }).end(cuerpo);
  } catch {
    r.writeHead(404).end();
  }
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));

const tmp = process.env.E21_CUADROS ?? mkdtempSync(join(tmpdir(), 'e21-previa-'));
async function grabar({ id: toma, escala = 1 }, k) {
  const dir = join(tmp, String(k));
  mkdirSync(dir, { recursive: true });
  const pag = await lanzarChrome({ ancho: ANCHO, alto: ALTO, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
  try {
    await pag.enviar('Emulation.setDeviceMetricsOverride', { width: ANCHO / escala, height: ALTO / escala, deviceScaleFactor: escala, mobile: false });
    await pag.ir(`http://127.0.0.1:${srv.address().port}/index.html?demo=${toma}&rec=1&textos=0`);
    for (let i = 0; !(await pag.evaluar('!!(window.__demo && window.__demo.ready())')); i++) {
      const roto = pag.errores.find((e) => /(Reference|Syntax|Type)Error/.test(e));
      if (roto || i > 200) throw new Error(`${toma}: el showroom no cargó ${roto ?? ''}`);
      await esperar(200);
    }
    // la tarjeta muestra el video a menos de la mitad: el cursor, más grande
    await pag.evaluar(`document.head.insertAdjacentHTML('beforeend', '<style>${TAPAR} #dCur{width:54px!important;height:54px!important;margin:-3px 0 0 -4px}</style>'), 1`);
    const total = await pag.evaluar('window.__demo.total');
    await pag.evaluar(`(window.__demo.start({ fps: ${PASO} }), 1)`);
    const n = Math.round(total * PASO);
    for (let i = 0; i < n; i++) {
      await pag.evaluar('Promise.resolve(window.__demo.step(1)).then(() => 1)');
      const { data } = await pag.enviar('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(data, 'base64'));
    }
    console.log(`${toma}: ${n} cuadros`);
  } finally {
    await pag.cerrarChrome();
  }
}
await Promise.all(TOMAS.map(grabar));
srv.close();

const todos = join(tmp, 'todos');
mkdirSync(todos, { recursive: true });
const tomas = TOMAS.map(({ sale = SALE }, k) => {
  const dir = join(tmp, String(k));
  return readdirSync(dir).sort().slice(ENTRA, -sale).map((f) => join(dir, f));
});
let n = 0;
for (const [k, t] of tomas.entries()) {
  const sigue = tomas[(k + 1) % tomas.length];
  for (let i = FUNDE; i < t.length; i++) {
    const f = join(todos, `f${String(n++).padStart(4, '0')}.png`);
    const j = i - (t.length - FUNDE); // dentro del fundido con la que sigue
    if (j < 0) copyFileSync(t[i], f);
    else {
      const encima = await sharp(sigue[j]).ensureAlpha((j + 1) / (FUNDE + 1)).png().toBuffer();
      await sharp(t[i]).composite([{ input: encima }]).png({ compressionLevel: 1 }).toFile(f);
    }
  }
}
execFileSync('swift', ['-suppress-warnings', join(AQUI, 'video.swift'), todos, join(tmp, 'previa.mp4'), W, H, FPS, BITS].map(String), { stdio: 'inherit' });
copyFileSync(join(tmp, 'previa.mp4'), SALIDA);
if (!process.env.E21_CUADROS) rmSync(tmp, { recursive: true, force: true });
console.log(`${SALIDA} · ${Math.round(statSync(SALIDA).size / 1024)} KB`);
