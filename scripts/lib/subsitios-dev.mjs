/*
 * e21:subsitios-dev — que un sitio servido desde `public/` ande también en
 * `npm run dev`.
 *
 * El showroom 3D vive en `public/showroom/<slug>/index.html` y se publica tal
 * cual (ver CLAUDE.md → "Showroom 3D"). En el build eso funciona porque
 * cualquier servidor estático —`astro preview`, GitHub Pages, el hosting del
 * dominio— resuelve `/showroom/chana-i/` a su `index.html`.
 *
 * ⚠ El servidor de desarrollo NO: sirve los archivos de `public/` por ruta
 * exacta, así que `/showroom/chana-i/` da **404** y sólo anda escribiendo
 * `/showroom/chana-i/index.html`. Y como el marco del showroom carga esa URL
 * en un <iframe>, en dev se metía la página 404 de Astro adentro del marco:
 * nadie mandaba el progreso y la barra se quedaba en 0% para siempre, sin un
 * solo error en la consola. Un fallo que sólo se ve en dev es de los peores,
 * porque es justo donde se mira.
 *
 * Esto agrega el único paso que falta: una ruta de carpeta que caiga adentro
 * de `public/` se reescribe a su `index.html`. Es middleware de DESARROLLO —
 * no toca el build ni lo que se publica.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @returns {import('astro').AstroIntegration} */
export default function subsitiosDev() {
  /* la carpeta public/ resuelta, que la da Astro como URL */
  let publicDir = '';

  return {
    name: 'e21:subsitios-dev',
    hooks: {
      'astro:config:done': ({ config }) => {
        publicDir = fileURLToPath(config.publicDir).replace(/\/$/, '');
      },
      'astro:server:setup': ({ server }) => {
        if (!publicDir) return;

        server.middlewares.use((req, _res, next) => {
          const url = req.url ?? '';
          if (!url.endsWith('/') && !url.includes('/?')) return next();

          const corte = url.indexOf('?');
          const ruta = corte === -1 ? url : url.slice(0, corte);
          const query = corte === -1 ? '' : url.slice(corte);
          if (!ruta.endsWith('/')) return next();

          /* `decodeURI` por las carpetas con acentos o espacios; si la ruta
             viene mal formada se deja pasar y que conteste Astro */
          let relativa;
          try {
            relativa = decodeURI(ruta).replace(/^\/+/, '');
          } catch {
            return next();
          }
          /* nada de salir de public/ */
          if (relativa.includes('..')) return next();

          const archivo = publicDir + '/' + relativa + 'index.html';
          if (existsSync(archivo)) req.url = ruta + 'index.html' + query;
          next();
        });
      },
    },
  };
}
