/*
 * Integración de Astro: minifica los <script> y los JSON que viajan DENTRO del
 * HTML publicado.
 *
 * Astro minifica lo que bundlea (`/_astro/*.js`) y comprime el HTML, pero un
 * `<script is:inline>` lo emite tal cual: con sus comentarios, su sangría y sus
 * nombres de variable completos. Y este sitio tiene 12 scripts inline por
 * página —el boot del preloader, el menú, el formulario, las transiciones— que
 * están comentados a conciencia porque son la parte más delicada del código.
 * Esos comentarios tienen que quedar EN EL FUENTE y no en lo que descarga un
 * visitante: medido en la home son 1,6 KB con gzip sólo de comentarios, y con
 * los nombres cortos de esbuild, 2,9 KB — el 11% de la página.
 *
 * Qué hace con cada clase de script:
 *  · `type="module"`: minifica como ESM, así esbuild puede acortar también los
 *    nombres de arriba (el ámbito de un módulo es privado: nadie los ve);
 *  · script clásico (el boot inline): minifica SIN formato, para que esbuild
 *    NO toque los nombres de nivel superior, que ahí son globales y los puede
 *    estar leyendo otro script;
 *  · `application/ld+json` y `speculationrules`: se re-escriben con
 *    `JSON.stringify`, que les saca la sangría sin tocar un dato.
 * Un `<script src>` no se toca (ya pasó por el bundler).
 *
 * ⚠ Si algún día un script inline necesita que un nombre suyo sobreviva —p. ej.
 * declarar algo que otro script lea—, tiene que ser un script CLÁSICO, no un
 * módulo: ahí los nombres quedan intactos. En un módulo se renombran.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const JSON_TIPOS = ['application/ld+json', 'speculationrules'];
const RE = /<script(\b[^>]*)>([\s\S]*?)<\/script>/g;

/*
 * Carpetas de `public/` que se copian TAL CUAL y que esto no debe tocar.
 * `showroom/` es el showroom 3D: código de terceros (three.js y un módulo de
 * 4.600 líneas), con un importmap que no es JS —esbuild se atragantaba— y con
 * `await` de nivel superior que el target es2020 no acepta. Minificarlo no
 * ahorra nada útil (ya viene apretado y se baja una sola vez, al entrar) y
 * cualquier reescritura silenciosa ahí rompe el 3D sin que se note en el
 * build. Ver CLAUDE.md → "Showroom 3D".
 */
const SIN_TOCAR = ['showroom'];

async function htmls(dir, raiz = dir) {
  const salida = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (dir === raiz && SIN_TOCAR.includes(e.name)) continue;
      salida.push(...(await htmls(p, raiz)));
    } else if (e.name.endsWith('.html')) salida.push(p);
  }
  return salida;
}

export default function minificarInline() {
  return {
    name: 'e21:minificar-inline',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const { transform } = await import('esbuild');
        const raiz = typeof dir === 'string' ? dir : fileURLToPath(dir);
        let antes = 0;
        let despues = 0;
        for (const archivo of await htmls(raiz)) {
          const html = await readFile(archivo, 'utf8');
          const trozos = [];
          let i = 0;
          for (const m of html.matchAll(RE)) {
            const [todo, attrs, cuerpo] = m;
            if (/\bsrc=/.test(attrs) || !cuerpo.trim()) continue;
            const tipo = (attrs.match(/type="([^"]*)"/) || [])[1] || '';
            let min = cuerpo;
            try {
              if (JSON_TIPOS.includes(tipo)) min = JSON.stringify(JSON.parse(cuerpo));
              else {
                const esm = tipo === 'module';
                const r = await transform(cuerpo, {
                  loader: 'js',
                  minify: true,
                  target: 'es2020',
                  ...(esm ? { format: 'esm' } : {}),
                });
                min = r.code.trim();
              }
            } catch (e) {
              logger.warn(`no se pudo minificar un script de ${archivo}: ${e.message}`);
              continue;
            }
            if (min.length >= cuerpo.length) continue;
            trozos.push(html.slice(i, m.index), `<script${attrs}>`, min, '</script>');
            i = m.index + todo.length;
          }
          if (!trozos.length) continue;
          trozos.push(html.slice(i));
          const nuevo = trozos.join('');
          antes += html.length;
          despues += nuevo.length;
          await writeFile(archivo, nuevo);
        }
        if (antes) {
          const pct = (100 - (100 * despues) / antes).toFixed(1);
          logger.info(`scripts y JSON inline minificados: ${antes} → ${despues} B (-${pct}%)`);
        }
      },
    },
  };
}
