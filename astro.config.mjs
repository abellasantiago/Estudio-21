// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import minificarInline from './scripts/lib/minificar-inline.mjs';
import subsitiosDev from './scripts/lib/subsitios-dev.mjs';

// Dominio oficial del sitio. Se usa para canonical, sitemap.xml y las URLs
// absolutas de Open Graph y del JSON-LD. Es el definitivo aunque hoy ahí siga
// el WordPress viejo: ver CLAUDE.md → "Deploy" → "El día de la mudanza".
const SITE = 'https://estudio21arq.com';

// La VISTA PREVIA de GitHub Pages (https://<usuario>.github.io/Estudio-21/) se
// arma con dos variables que pone `.github/workflows/deploy.yml`, y no
// mirando si el build corre en GitHub: el sitio definitivo también podría
// publicarse desde ahí, y entonces no debería heredar nada de esto.
//   E21_BASE=/Estudio-21  → el sitio vive en una subcarpeta del dominio.
//   E21_VISTA_PREVIA=1    → todas las páginas van con `robots: noindex`, para
//                           que Google no tome la vista previa por una copia
//                           del sitio oficial.
// Sin las variables (build local, o el sitio definitivo) `base` es '/' y las
// páginas se indexan.
const BASE = process.env.E21_BASE || '/';
const VISTA_PREVIA = process.env.E21_VISTA_PREVIA === '1';

export default defineConfig({
  site: SITE,
  base: BASE,
  // minificarInline: los <script is:inline> y los JSON-LD van comentados y
  // sangrados en el fuente, y minificados en lo que se publica (ver el script).
  // subsitiosDev: que /showroom/<slug>/ ande en `npm run dev`, donde public/
  // se sirve por ruta exacta y una carpeta da 404 (ver el script).
  integrations: [sitemap(), minificarInline(), subsitiosDev()],
  vite: {
    // BaseHead lo lee para poner el noindex en todas las páginas.
    define: { 'import.meta.env.E21_VISTA_PREVIA': JSON.stringify(VISTA_PREVIA) },
  },
  // Las imágenes se optimizan con sharp (AVIF + WebP) vía <Image>/<Picture>.
});
