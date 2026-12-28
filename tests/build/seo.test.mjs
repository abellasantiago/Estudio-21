/*
 * SEO técnico del build: Open Graph y JSON-LD de cada página de `dist/`.
 * Sin servidor ni navegador: lee los HTML.
 *
 * Anda con cualquier `base`: la deduce del canonical de la home o, si no hay
 * (la vista previa va toda con noindex y sin canonical), de `E21_BASE`. Para
 * probarlo contra el build de la vista previa de GitHub Pages:
 *   E21_BASE=/Estudio-21 E21_VISTA_PREVIA=1 npx astro build --outDir <carpeta>
 *   E21_BASE=/Estudio-21 E21_DIST=<carpeta>/ node --test tests/build/seo.test.mjs
 *
 * Requiere `npm run build` antes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIST = process.env.E21_DIST
  ? fileURLToPath(pathToFileURL(process.env.E21_DIST.replace(/\/?$/, '/')))
  : fileURLToPath(new URL('../../dist/', import.meta.url));

/*
 * ⚠ Las carpetas de `SIN_TOCAR` quedan afuera: son sitios de terceros
 * copiados tal cual en `public/` (hoy el showroom 3D, ver CLAUDE.md →
 * "Showroom 3D"), no páginas que genere este sitio. Sus plantillas se
 * resuelven en el navegador, así que el HTML publicado lleva literales
 * `${...}` en href y src que un lector por regex toma por URLs rotas. Es la
 * misma exclusión que hace `scripts/lib/minificar-inline.mjs`.
 */
const SIN_TOCAR = ['showroom'];

function htmls(dir, raiz = dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) {
      if (dir === raiz && SIN_TOCAR.includes(n)) continue;
      out.push(...htmls(p, raiz));
    } else if (n.endsWith('.html')) out.push(p);
  }
  return out;
}
const paginas = htmls(DIST).map((archivo) => ({
  ruta: '/' + relative(DIST, archivo).split(sep).join('/'),
  html: readFileSync(archivo, 'utf8'),
}));

const meta = (html, prop) =>
  html.match(new RegExp(`<meta[^>]*(?:property|name)="${prop}"[^>]*content="([^"]*)"`))?.[1] ?? null;

/** La base del sitio ('/' o '/Estudio-21/'), según el canonical de la home. */
const home = paginas.find((p) => p.ruta === '/index.html');
const canonicalHome = home?.html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1];
const BASE = canonicalHome
  ? new URL(canonicalHome).pathname
  : (process.env.E21_BASE || '/').replace(/\/?$/, '/');

/** ¿Esta URL absoluta del sitio apunta a un archivo que existe en dist? */
function existeEnDist(abs) {
  const { pathname } = new URL(abs);
  if (!pathname.startsWith(BASE)) return false;
  return existsSync(join(DIST, decodeURIComponent(pathname.slice(BASE.length))));
}

// og:image y la `image`/`logo` del JSON-LD son URLs absolutas que arma el
// build. La de marca (`ogImage` en site.ts) se armaba sin el `base`: en el build de
// GitHub Pages apuntaba a la raíz del dominio, fuera del sitio publicado,
// mientras el logo y las portadas sí lo llevaban.
test('og:image y las imágenes del JSON-LD apuntan a archivos del sitio', () => {
  const malas = [];
  for (const { ruta, html } of paginas) {
    const urls = [meta(html, 'og:image'), meta(html, 'twitter:image')];
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const nodo = JSON.parse(m[1]);
      for (const k of ['image', 'logo', 'primaryImageOfPage']) if (typeof nodo[k] === 'string') urls.push(nodo[k]);
    }
    for (const u of urls.filter(Boolean)) if (!existeEnDist(u)) malas.push(`${ruta}: ${u}`);
  }
  assert.deepEqual(malas, []);
});

// Los nodos del JSON-LD se nombran entre sí por `@id` (el estudio, el sitio,
// la obra): BaseHead define los del estudio y el sitio, y ProjectLayout los
// referencia escribiendo el mismo id a mano. Si uno de los dos cambia, el
// grafo queda roto sin que el build se entere.
test('cada referencia @id del JSON-LD apunta a un nodo de la misma página', () => {
  const rotas = [];
  for (const { ruta, html } of paginas) {
    const nodos = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]),
    );
    const ids = new Set(nodos.map((n) => n['@id']).filter(Boolean));
    const refs = [];
    const buscar = (v) => {
      if (Array.isArray(v)) v.forEach(buscar);
      else if (v && typeof v === 'object') {
        const claves = Object.keys(v);
        if (claves.length === 1 && claves[0] === '@id') refs.push(v['@id']);
        else claves.forEach((k) => buscar(v[k]));
      }
    };
    nodos.forEach(buscar);
    for (const r of refs) if (!ids.has(r)) rotas.push(`${ruta}: ${r}`);
  }
  assert.deepEqual(rotas, []);
});

// La vista previa de WhatsApp: cada ficha lleva su lámina de 1200×630 (la hace
// scripts/generar-og.mjs, a mano). Al sumar una obra es fácil olvidarse de
// correrlo: la ficha cae a la portada, que en un chat sale recortada.
test('la home y cada ficha tienen su imagen para compartir, de 1200×630 y menos de 300 KB', () => {
  const malas = [];
  const fichas = paginas.filter((p) => /^\/proyectos\/[^/]+\/index\.html$/.test(p.ruta) && meta(p.html, 'og:image'));
  assert.ok(fichas.length > 0, 'no se encontró ninguna ficha en dist/');
  for (const { ruta, html } of [home, ...fichas]) {
    const abs = meta(html, 'og:image');
    const medidas = `${meta(html, 'og:image:width')}×${meta(html, 'og:image:height')}`;
    if (medidas !== '1200×630') malas.push(`${ruta}: ${medidas} (¿falta correr scripts/generar-og.mjs?)`);
    else {
      const kb = statSync(join(DIST, decodeURIComponent(new URL(abs).pathname.slice(BASE.length)))).size / 1024;
      if (kb > 300) malas.push(`${ruta}: ${Math.round(kb)} KB`);
    }
  }
  assert.deepEqual(malas, []);
});
