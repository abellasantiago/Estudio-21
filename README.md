# Estudio 21 — sitio estático (Astro)

Sitio de **Estudio 21**, desarrolladora boutique de Montevideo. Migrado de
WordPress a un sitio **estático** con [Astro](https://astro.build), TypeScript y
CSS propio. Sin frameworks de UI, con JavaScript mínimo.

- Diseño: hormigón cálido + tinta + acento petróleo · tipografías Space Grotesk /
  Inter / IBM Plex Mono.
- Tipografías servidas **localmente** (Fontsource, woff2, sin Google Fonts CDN).
- Imágenes optimizadas (AVIF + WebP + `srcset`) con el componente de Astro.
- SEO técnico: meta únicos por página, Open Graph/Twitter, JSON-LD, `sitemap.xml`
  y `robots.txt`.

---

## Requisitos

- **Node.js 22.18 o superior** (recomendado: la LTS actual, 24) y **npm**
  (vienen juntos). Si no lo tenés, bajalo de <https://nodejs.org> (versión LTS)
  y reiniciá la terminal. El build anda desde Node 20, pero las pruebas
  unitarias corren TypeScript directo y eso pide 22.18.
- **Google Chrome** instalado, sólo para las pruebas de navegador (`npm test`).

Para verificar que quedó instalado:

```bash
node -v   # debería imprimir v22.18 o superior
npm -v
```

## Correr el sitio en local

```bash
npm install        # instala dependencias (la primera vez)
npm run dev        # servidor de desarrollo en http://localhost:4321
```

Otros comandos:

```bash
npm run build      # genera el sitio estático en dist/
npm run preview    # sirve dist/ para revisar el build final
npm run check      # chequeo de tipos y del proyecto (astro check)
npm run test:rapido  # pruebas sin servidor (lógica + dist/: enlaces, imágenes, SEO), tras el build
npm test           # todas, incluidas las de navegador (con npm run preview corriendo)
```

---

## Estructura

```
src/
├─ assets/
│  ├─ proyectos/<slug>/portada.jpg, galeria-*.jpg   (ver LEEME.md)
│  └─ equipo/<slug>.jpg                              (ver LEEME.md)
├─ components/
│  ├─ BaseHead.astro     SEO: title/description, canonical, OG/Twitter, JSON-LD
│  ├─ Header.astro · Footer.astro · FloatingWhatsApp.astro · Preloader.astro
│  ├─ ProyectosHelicoidal.astro · TeamMember.astro · Galeria.astro
│  ├─ LivingBackground.astro · HeroWireframe.astro · ProgressRail.astro
│  ├─ Axonometria.astro  la lámina que se dibuja con el scroll en "Quiénes somos"
│  ├─ Mapa.astro         mapa de situación de cada ficha (se resuelve en el build)
│  ├─ Transiciones.astro transiciones entre páginas (va en el <head> de todas)
│  └─ sections/          Hero · Presentacion · Nosotros · Estudio · Contacto
├─ content/proyectos/    un .md por proyecto (datos + descripción)
├─ content.config.ts     colección "proyectos" + schema Zod
├─ data/
│  ├─ equipo.ts          los 6 integrantes
│  ├─ site.ts            datos del estudio (mail, dirección, formulario, etc.)
│  └─ mapa/montevideo.json  geometría del mapa (la baja scripts/bajar-mapa.mjs)
├─ layouts/
│  ├─ BaseLayout.astro   shell + fuentes + JS global (menú, scroll, reveal)
│  └─ ProjectLayout.astro  detalle de proyecto
├─ lib/
│  ├─ images.ts          descubre fotos por convención de carpetas
│  ├─ proyectos.ts       orden editorial (cilindro de la home y Anterior / Siguiente)
│  ├─ mapa/              encuadre y dibujo del mapa de situación
│  ├─ axonometria/       el modelo de la lámina (casa, niveles, piezas, motor)
│  └─ svg/ruta.ts        reescribe los paths generados en relativo (pesan menos)
├─ scripts/immersive.ts  motor de la home inmersiva
├─ pages/
│  ├─ index.astro            home
│  ├─ proyectos/[slug].astro detalle por proyecto (getStaticPaths)
│  ├─ axonometria.svg.ts     la lámina como archivo aparte (sólo la pide ≥901px)
│  └─ 404.astro
└─ styles/               global.css (tokens) + un .css por componente
public/                  robots.txt, favicon.png, favicon-48.png, apple-touch-icon.png, og-default.png
scripts/                 tareas a mano: optimizar-fotos, bajar-mapa, generar-marca
scripts/lib/             utilidades suyas, y minificar-inline.mjs, que SÍ corre en el build
tests/                   unit/ · build/ (lee dist/) · e2e/ (Chrome por CDP)
design/estudio21-home.html   diseño original (fuente de verdad visual)
```

---

## Agregar o editar un proyecto

1. **Datos.** Creá (o editá) un archivo en `src/content/proyectos/<slug>.md`.
   Usá uno existente como molde. El frontmatter lleva los datos y el cuerpo del
   `.md` es la descripción:

   ```markdown
   ---
   nombre: Terrazas de Italia
   slug: terrazas-de-italia
   estado: terminado         # en-proceso | terminado | proximamente
   ubicacion: Montevideo
   barrio: La Blanqueada     # opcional
   direccion: Ignacio Núñez 2127      # opcional (se lee bajo el mapa)
   coords: [-56.14388, -34.88662]     # [lon, lat]; sin esto no hay mapa
   anio: 2025
   unidades: 13              # opcional (o `sinUnidades: true` + `tipoObra`)
   metros: 973               # m² — opcional
   ---

   Acá va la descripción del proyecto, en uno o varios párrafos.
   ```

   - El **nombre del archivo** y el campo `slug` definen la URL: `/proyectos/<slug>/`.
   - Si un dato todavía no se sabe, dejalo comentado (`# unidades:`) o sacá la
     línea: en la ficha técnica aparece como “Pendiente”.

2. **Fotos.** Tirá las imágenes en `src/assets/proyectos/<slug>/`:

   ```
   src/assets/proyectos/<slug>/portada.jpg      -> portada (grande)
   src/assets/proyectos/<slug>/galeria-01.jpg   -> galería
   src/assets/proyectos/<slug>/galeria-02.jpg
   ```

   Aparecen solas (no hay que listarlas). Formatos: `jpg`, `png`, `webp`, `avif`.
   Astro genera AVIF/WebP, varios tamaños y agrega `width`/`height`.

   **La portada se muestra en 6/7** (vertical suave). Si el encuadre no te
   convence, ajustalo en el frontmatter del proyecto sin tocar el archivo:
   `portadaFoco: "50% 30%"` mueve qué parte de la foto se conserva y
   `portadaZoom: 1.15` acerca desde ese mismo punto. Para una foto muy
   apaisada, `portadaAspecto: "1/1"` cambia la proporción de la portada de la
   ficha (la card de la home sigue en 6/7).

   Después de tirar fotos nuevas, correr `node scripts/optimizar-fotos.mjs`
   (las pasa a AVIF; ver `src/assets/proyectos/LEEME.md`).

   **Las fotos de galería no hace falta recortarlas a ningún formato**: se
   muestran en una tira horizontal donde todas van al mismo alto y cada una con
   el ancho que le corresponde por su proporción. Al clickear una se abre grande,
   con flechas para pasar a la anterior o la siguiente.

El proyecto aparece automáticamente en la grilla de la home (respeta el filtro
Todos / En proceso / Próximamente / Terminados) y genera su página de detalle.

## Fotos del equipo

Una foto por persona, con el nombre igual al `slug` (definido en
`src/data/equipo.ts`):

```
src/assets/equipo/gustavo-abella.avif
src/assets/equipo/guillermo-tosi.avif
...
```

Hasta que cargues la foto, se muestra un placeholder con las iniciales.

## Axonometría de "Quiénes somos"

La columna gráfica de la presentación es una axonometría seccionada de una casa
que se dibuja con el scroll. No es una imagen: sale de una escena 3D que se
resuelve en el build (`src/lib/axonometria/`), así que se cambia editando el
modelo (`casa.ts`, `equipamiento.ts`) y no un archivo gráfico.

## Piezas de marca (favicon, icono de iOS, imagen para compartir)

No se editan a mano: se generan del logo original con la paleta del sitio.

```bash
node scripts/generar-marca.mjs
```

Lee el artwork de `src/assets/marca/` (`banner_negro.png`, el lockup, e
`icono-21.png`, el icono) y escribe en `public/`: `favicon.png` y
`apple-touch-icon.png` (512×512, el icono de siempre remapeado a tinta y papel)
y `og-default.png` (1200×630, el logo sobre papel con el "21" fantasma, las
marcas de registro y la bajada en mono). Usa las mismas tipografías del sitio,
convirtiendo los `.woff` de Fontsource a `.ttf` al vuelo
(`scripts/lib/woff-a-ttf.mjs`), porque Pango no lee `woff2`. Para probar sin
pisar nada: `node scripts/generar-marca.mjs <carpeta>`.

---

## Antes de publicar (PENDIENTE)

- [ ] **Dominio:** cambiar `site` en [`astro.config.mjs`](astro.config.mjs) y la
      línea `Sitemap:` en [`public/robots.txt`](public/robots.txt) por el dominio real.
- [ ] **Formulario de Contacto:** completar `formEndpoint` en `src/data/site.ts`
      (Formspree o Web3Forms). Mientras sea `null`, el formulario abre el
      cliente de mail del visitante en vez de mandarse solo.
- [ ] **m² de Cavas de Haedo:** hoy es una estimación, no un dato del estudio.
- [ ] **Instagram** en `src/data/site.ts` (si se completa, aparece solo en Contacto).
- [ ] La lista completa y su porqué están en "Pendientes antes de publicar", en
      [`CLAUDE.md`](CLAUDE.md).

---

## Deploy (hosting estático)

El sitio se compila a HTML/CSS/JS en `dist/`. **Hoy se publica en GitHub Pages**
con `.github/workflows/deploy.yml`: cada push a `main` buildea y publica en
`https://abellasantiago.github.io/Estudio-21/` (en ese build `base` es
`/Estudio-21`; ver "Deploy" en `CLAUDE.md`).

Para el dominio propio conviene un hosting que permita headers de caché
(Cloudflare Pages, Netlify o Vercel; los tres detectan Astro solos):

- Build command: `npm run build`
- Output directory: `dist`
- Node version: 22 o superior

> Acordate de configurar el dominio real (ver PENDIENTE) para que `canonical`,
> el `sitemap.xml` y los previews de Open Graph usen las URLs correctas.

---

## Notas técnicas

- **Tipografías:** cuatro pesos locales (Space Grotesk 500/700, Inter 400 e
  IBM Plex Mono 400), con preload y `font-display: block` en `BaseLayout`.
- **Estilos:** los tokens y helpers compartidos están en `src/styles/global.css`;
  cada componente importa su propio `.css`.
- **JS:** el menú móvil, el desplegable de "Proyectos" del navbar (los tres estados y,
  dentro de cada uno, sus proyectos y vistas previas; se reinicia al salir y los
  paneles cerrados no reciben el mouse; admite teclado, tap y Escape), la sombra
  del header al scrollear, el reveal-on-scroll, el
  filtro de proyectos y el carrusel **helicoidal 3D** (giro del cilindro atado al scroll,
  que arranca recién cuando el panel se fija; la 1ª card queda centrada hasta ahí). Al
  **recargar** la página se vuelve al inicio (hero) en vez de restaurar la posición previa.
  Todo respeta `prefers-reduced-motion` (sin motion, el helicoidal queda como grilla
  estática accesible).
- **Transiciones:** las páginas se funden completas mientras la foto viaja de la
  card a la portada y vuelve al regresar. El preloader inicial mantiene su telón.
- **Git:** se trabaja en `main`; todas las ramas anteriores están incorporadas y
  eliminadas. Cada push a `main` publica automáticamente en GitHub Pages.

## Solución de problemas

- Si el build se queja del import de un `.woff2`, revisá el nombre exacto del
  archivo en `node_modules/@fontsource/<familia>/files/` y corregilo en la tabla
  `fontFaces` de `src/layouts/BaseLayout.astro`, que es donde se importan las
  fuentes. La convención de Fontsource v5 es `space-grotesk-latin-500-normal.woff2`.
