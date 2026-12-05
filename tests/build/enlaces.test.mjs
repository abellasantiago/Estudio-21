/*
 * Enlaces y recursos del build: todo lo que una página de `dist/` referencia
 * (href, src, srcset, url() del CSS inline, preloads) tiene que existir en
 * `dist/`. Sin servidor ni navegador: lee los archivos.
 *
 * También vigila dos cosas que un build "exitoso" no detecta:
 *   · anclas internas (`/#seccion`) que apuntan a un id que no existe;
 *   · enlaces internos sin la barra final a una ficha — sin la barra el
 *     servidor responde un redirect y Chrome descarta la view transition
 *     (ver "Notas técnicas" en CLAUDE.md).
 *
 * Requiere `npm run build` antes (con `base` = '/', o sea fuera de Actions).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = fileURLToPath(new URL('../../dist/', import.meta.url));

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

/** La ruta pública de un HTML de dist (dist/proyectos/x/index.html → /proyectos/x/). */
const rutaDe = (archivo) =>
  '/' + relative(DIST, archivo).split(sep).join('/').replace(/index\.html$/, '');

/** ¿Existe en dist el recurso de esta URL interna? */
function existe(pathname) {
  const limpio = decodeURIComponent(pathname.split('?')[0].split('#')[0]);
  const p = join(DIST, limpio);
  if (limpio.endsWith('/')) return existsSync(join(p, 'index.html'));
  return existsSync(p) || existsSync(join(p, 'index.html')) || existsSync(p + '.html');
}

const atributos = (html, nombre) =>
  [...html.matchAll(new RegExp(`\\s${nombre}=(?:"([^"]*)"|'([^']*)')`, 'g'))].map((m) => m[1] ?? m[2]);

const haybuild = existsSync(join(DIST, 'index.html'));

test('todo lo que referencian las páginas existe en dist', { skip: !haybuild && 'falta npm run build' }, () => {
  const rotos = [];
  for (const archivo of htmls(DIST)) {
    const html = readFileSync(archivo, 'utf8');
    const urls = [
      ...atributos(html, 'href'),
      ...atributos(html, 'src'),
      ...atributos(html, 'data-avif'),
      ...atributos(html, 'data-axo-src'),
      ...atributos(html, 'srcset').flatMap((s) => s.split(',').map((x) => x.trim().split(/\s+/)[0])),
      ...[...html.matchAll(/url\(["']?([^)"']+)["']?\)/g)].map((m) => m[1]),
    ];
    for (const u of urls) {
      if (!u || u.startsWith('data:') || u.startsWith('#') || u.startsWith('mailto:')) continue;
      let url;
      try {
        url = new URL(u, 'http://local' + rutaDe(archivo));
      } catch {
        rotos.push(`${rutaDe(archivo)} → URL inválida: ${u}`);
        continue;
      }
      if (url.host !== 'local') continue; // externos: se revisan aparte
      if (!existe(url.pathname)) rotos.push(`${rutaDe(archivo)} → ${url.pathname}`);
    }
  }
  assert.deepEqual([...new Set(rotos)], []);
});

test('las anclas internas apuntan a un id que existe', { skip: !haybuild && 'falta npm run build' }, () => {
  const ids = new Map();
  for (const archivo of htmls(DIST)) {
    const html = readFileSync(archivo, 'utf8');
    ids.set(rutaDe(archivo), new Set(atributos(html, 'id')));
  }
  const rotos = [];
  for (const archivo of htmls(DIST)) {
    const html = readFileSync(archivo, 'utf8');
    for (const h of atributos(html, 'href')) {
      if (!h.includes('#') || h.startsWith('http') || h.startsWith('mailto:')) continue;
      const url = new URL(h, 'http://local' + rutaDe(archivo));
      const frag = decodeURIComponent(url.hash.slice(1));
      if (!frag) continue;
      const destino = ids.get(url.pathname);
      if (destino && !destino.has(frag)) rotos.push(`${rutaDe(archivo)} → ${h}`);
    }
  }
  assert.deepEqual([...new Set(rotos)], []);
});

test('los enlaces a una ficha llevan la barra final', { skip: !haybuild && 'falta npm run build' }, () => {
  const sinBarra = [];
  for (const archivo of htmls(DIST)) {
    for (const h of atributos(readFileSync(archivo, 'utf8'), 'href')) {
      if (/\/proyectos\/[^/#?]+$/.test(h)) sinBarra.push(`${rutaDe(archivo)} → ${h}`);
    }
  }
  assert.deepEqual(sinBarra, []);
});

test('los enlaces que abren otra pestaña llevan rel="noopener"', { skip: !haybuild && 'falta npm run build' }, () => {
  const sinRel = [];
  for (const archivo of htmls(DIST)) {
    const html = readFileSync(archivo, 'utf8');
    for (const m of html.matchAll(/<a\b[^>]*>/g)) {
      const tag = m[0];
      if (/target="_blank"/.test(tag) && !/rel="[^"]*noopener/.test(tag)) sinRel.push(`${rutaDe(archivo)} → ${tag}`);
    }
  }
  assert.deepEqual(sinRel, []);
});
