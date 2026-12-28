// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import minificarInline from './scripts/lib/minificar-inline.mjs';
import subsitiosDev from './scripts/lib/subsitios-dev.mjs';
import { redirecciones } from './src/data/redirecciones.mjs';

// Dominio oficial del sitio. Se usa para canonical, sitemap.xml y las URLs
// absolutas de Open Graph y del JSON-LD.
const SITE = 'https://estudio21arq.com';

// Lo que publica `.github/workflows/deploy.yml` es el sitio DEFINITIVO: `base`
// '/' y páginas indexables. Para armar una copia de trabajo en otra dirección
// hay dos variables:
//   E21_BASE=/carpeta     → el sitio vive en una subcarpeta del dominio.
//   E21_VISTA_PREVIA=1    → todas las páginas van con `robots: noindex`, para
//                           que Google no tome la copia por el sitio oficial.
const BASE = process.env.E21_BASE || '/';
const VISTA_PREVIA = process.env.E21_VISTA_PREVIA === '1';

// Las direcciones del WordPress viejo son redirecciones, no páginas: fuera del
// sitemap.
const esRedireccion = (/** @type {string} */ url) =>
  new URL(url).pathname.slice(BASE.replace(/\/?$/, '/').length).replace(/\/$/, '') in redirecciones;

export default defineConfig({
  site: SITE,
  base: BASE,
  // minificarInline: los <script is:inline> y los JSON-LD van comentados y
  // sangrados en el fuente, y minificados en lo que se publica (ver el script).
  // subsitiosDev: que /showroom/<slug>/ ande en `npm run dev`, donde public/
  // se sirve por ruta exacta y una carpeta da 404 (ver el script).
  integrations: [sitemap({ filter: (url) => !esRedireccion(url) }), minificarInline(), subsitiosDev()],
  vite: {
    // BaseHead lo lee para poner el noindex en todas las páginas.
    define: { 'import.meta.env.E21_VISTA_PREVIA': JSON.stringify(VISTA_PREVIA) },
  },
  // Las imágenes se optimizan con sharp (AVIF + WebP) vía <Image>/<Picture>.
});
