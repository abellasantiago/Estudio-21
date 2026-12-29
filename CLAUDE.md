# CLAUDE.md — Contexto del Proyecto

> **Este archivo es un resumen vivo del estado actual del sitio, no un changelog.**
> Mantenerlo siempre al día: cuando algo cambia, se actualiza la sección
> correspondiente para que describa *cómo es el sitio hoy* (no "qué se modificó").
> El detalle cronológico de cambios queda en el historial de git.

## Descripción

Sitio web de **Estudio 21**, desarrolladora inmobiliaria boutique de Montevideo,
Uruguay. Migrado de WordPress a un **sitio estático con Astro**. El objetivo es
transmitir la imagen de un estudio de arquitectura moderno y atraer inversores.

La **fuente de verdad visual** es `design/estudio21-home.html`: hay que preservar
esa estética (paleta hormigón cálido + tinta + acento petróleo; tipografías Space
Grotesk / Inter / IBM Plex Mono; marcas de registro; el "21" como marca), no
rediseñar. Todo el copy va en **español rioplatense**.

**El hero es el "Índice"** (decisión del estudio, 2026-12-09): a la izquierda
la marca y a la derecha el índice de obras en tipografía grande, con la foto de
la obra activa detrás. Salió de una quinta tanda de maquetas
(cinco opciones, ésta es la 4; la carpeta con las cinco se borró el
2026-12-14, una vez implementada la elegida) que el
estudio pidió con un brief concreto —la marca a un lado, los proyectos al otro,
Chaná I primero y Terrazas de Cajal— después de rechazar las 25 anteriores. El
hero viejo (el "21" extruido en 3D con su péndulo, los "21" fantasma del fondo,
el wireframe y el corredor de marcos) **se eliminó entero**: vive en el historial
de git (último commit con él: `656cea7`). Ver "Hero" en "Home — secciones".

**El sitio arranca en modo oscuro** y un botón del navbar lo pasa al claro de
siempre (2026-12-09, pedido del estudio). Ver "Temas — oscuro y claro".

## Stack

- **Astro** (estático) + **TypeScript**, sin frameworks de UI, JS mínimo.
- **CSS propio** (sin Tailwind): `src/styles/global.css` con tokens + un `.css` por componente.
  Los **helpers compartidos** viven en `global.css` (`.wrap`, `.eyebrow`, `.section-title`,
  `.lead`, `.marks`, `.ghost21`, `.status`, `.reveal`, `.btn`, y los tonos de sección
  `section.mesa` / `section.alt`) y NO tienen componente `.astro`: se usan como clase.
  Ver "Botón" más abajo antes de maquetar cualquier acción.
- **La capa mono tiene una escala y una regla de color** (tokens en `global.css`).
  El mono es la letra chica del sitio —eyebrows, chips, datos de las cards,
  etiquetas de la ficha, pie— y es la que más fácil se calibra para la pantalla
  del que diseña en vez de la del que lee. Dos tamaños, que son un PISO:
  **`--mono-dato` (12px)** para todo lo que lleva información y
  **`--mono-fino` (11,2px)** para lo secundario donde el lugar manda de verdad.
  Y el color: **`--ink-soft`** (9,4:1) para el mono que lleva información,
  **`--concrete`** (4,8:1) para lo secundario —pasa AA justo, no bajar de ahí— y
  **`--concrete-soft`** (2,8:1) **sólo para decoración**: no pasa AA sobre papel
  y nunca puede llevar un dato. ⚠ Sobre el fondo tinta (footer, Contacto) la
  tabla se invierte: ahí `--concrete-soft` sí pasa (5,0:1) y `--concrete` no.
  Y sobre la **mesa de Proyectos** (`section.mesa`, un punto más honda que el
  papel) `--concrete` se redefine a `#605E57` para conservar el mismo contraste —
  ver "los tres papeles" en "Home — secciones".
  Todo esto está medido, no estimado: hay un auditor que recorre cada bloque de
  texto de una página y reporta contraste y tamaño — ver "Verificar legibilidad".
- **Fuentes locales** (archivos woff2 de Fontsource, subset latin, sin Google Fonts CDN),
  pero con las `@font-face` declaradas a mano en `BaseLayout.astro` (NO importar los
  `.css` de `@fontsource/*`): cada woff2 se importa con `?url` y se usa la MISMA URL en
  un `<link rel="preload">` (con `crossorigin`, obligatorio en fuentes) y en su
  `@font-face` con **`font-display: block`**. Motivo: con los `.css` del paquete
  (`swap` + fetch perezoso post-layout) el primer paint de un refresh podía salir con la
  fuente fallback → "pantallazo" de un 21 distinto. Así las fuentes arrancan a bajar
  a ~0 ms y nunca se pinta un glifo de otra fuente.
  **Sólo se cargan los 5 pesos que el sitio realmente pinta** (Space Grotesk 300, 500 y 700,
  Inter 400, IBM Plex Mono 400). Los otros tres que había (Space Grotesk 400, Inter 500,
  Mono 500) no los usaba nada: eran 52 KB de descarga **bloqueante** en cada página,
  porque un `preload` baja sí o sí, se use o no. Si se agrega un peso nuevo en algún CSS
  hay que **sumarlo a la tabla `fontFaces` de `BaseLayout`**: si no está declarado, el
  navegador lo sintetiza (falso bold) o cae al más cercano — que es lo que pasaba con el
  `font-weight:600` de `.pr-name`, que en realidad se veía 700 (hoy declarado 700).
  ⚠ **Recortar las fuentes por glifo ya se evaluó y no paga.** Los cinco
  archivos son ~76 KB bloqueantes (63 los cuatro medidos acá, antes de sumar
  el 300 de la marca del hero) en cada página, o sea el costo fijo más grande
  del sitio, y el texto publicado usa nada más que **91 caracteres distintos**:
  parece el recorte obvio. Pero el peso no está donde uno cree. Medido tabla por
  tabla, **en Inter el `glyf` son 24,5 KB de 66 y `GPOS`+`GSUB` son 32,6** —
  kerning y features—, y esas dos no se pueden tocar sin romper el espaciado
  (ni dejar afuera `tnum`, que el sitio usa en tres lugares con
  `font-variant-numeric`). Con un juego de caracteres seguro —ASCII, Latin-1 y
  la puntuación tipográfica, 186 glifos de los 515— el techo del ahorro es
  **18% (63 → 51,7 KB)**, y para cobrarlo habría que escribir a mano un
  codificador woff2 y la clausura de GSUB (si se vacía el glifo de la ligadura
  "fi", "fiscales" sale con un agujero). No vale el riesgo por 11 KB.
- `@astrojs/sitemap`, `sharp`, y **dos integraciones propias**:
  `scripts/lib/minificar-inline.mjs`, que minifica los `<script is:inline>` y los
  JSON del HTML al publicar — ver "Peso de lo que se publica"; y
  `scripts/lib/subsitios-dev.mjs`, que en `npm run dev` resuelve a su
  `index.html` una carpeta de `public/` (sin eso `/showroom/chana-i/` da 404 en
  dev y el showroom no carga — ver "Showroom 3D"). La primera saltea
  `public/showroom/`, que es código de terceros.
- Imágenes con `<Picture>` de Astro (AVIF + WebP + srcset). **Las fuentes de
  `src/assets/` son AVIF**, generadas a mano con `scripts/optimizar-fotos.mjs` —
  ver "Fotos — formato, peso y entrega", que explica por qué AVIF y no WebP, y
  qué hay que respetar al agregar una foto o un `<Picture>` nuevo.
- Comandos: `npm install`, `npm run dev` (→ `http://localhost:4321`), `npm run build`
  (→ `dist/`), `npm run preview`, `npm run check` (astro check), `npm test` y
  `npm run test:rapido` — ver "Pruebas".

## Deploy

**Trabajo de código:** se trabaja directamente en `main`. Las ramas anteriores
ya están incorporadas y eliminadas tanto localmente como en el remoto; no hay
trabajo pendiente de mergear. Un push a `main` también publica el sitio.

**GitHub Pages** vía Actions (`.github/workflows/deploy.yml`): cada push a `main`
buildea y publica el **sitio definitivo, `https://estudio21arq.com/`**: con
`base` en `'/'` e indexable. El dominio se carga en `Settings → Pages → Custom
domain` del repo (publicando con Actions no hace falta un archivo `CNAME`), y
`abellasantiago.github.io/Estudio-21/` redirige solo hacia él.

**Una copia de trabajo en otra dirección** se arma con dos variables de entorno
del build:
- **`E21_BASE=/carpeta`** → `base` (el sitio vive en una subcarpeta del dominio).
- **`E21_VISTA_PREVIA=1`** → **todas las páginas con `robots: noindex` y sin
  canonical** (`BaseHead.astro`, vía `vite.define` en `astro.config.mjs`), para
  que Google no tome la copia por el sitio oficial.
Por eso **todo link o asset
interno escrito a mano debe ir prefijado con `` `${import.meta.env.BASE_URL...}` ``**
(patrón: `const base = import.meta.env.BASE_URL.replace(/\/$/, '')` en el frontmatter,
`href={`${base}/algo`}`) en vez de `href="/algo"` — un absoluto hardcodeado se rompe
en una copia que no viva en la raíz del dominio. Las imágenes que pasan por
`<Image>/<Picture>` de Astro ya resuelven el base solas.

### Dominio y mudanza desde el WordPress
- **`estudio21arq.com` está registrado en Porkbun** (cuenta "estudio21arq",
  transferido desde DonWeb el 2026-12-27, vence en enero de 2028) y desde el
  2026-12-28 usa los nameservers de Porkbun: los DNS se editan ahí.
- **El hosting de DonWeb sigue siendo el del correo** `@estudio21arq.com`
  (registros `mail`, `mx1`, los dos `MX`, SPF, DKIM y DMARC). ⚠ No se tocan al
  mudar la web, y dar de baja ese hosting corta esas casillas.
- **La web se muda cambiando sólo los registros del dominio pelado y `www`**:
  los cuatro `A` (`185.199.108.153` a `.111.153`) y los cuatro `AAAA`
  (`2606:50c0:8000::153` a `8003::153`) de GitHub Pages en lugar de los de
  DonWeb, y `www` como `CNAME` a `abellasantiago.github.io`. ⚠ El `AAAA` viejo
  hay que borrarlo: si queda, parte de los visitantes sigue viendo el WordPress.
- **Orden:** primero el dominio en GitHub, después el push, y al final los DNS.
  El certificado HTTPS lo emite GitHub cuando los DNS ya apuntan ahí (hasta
  24 h); recién entonces se puede tildar "Enforce HTTPS" (hoy está tildado). Si
  pasan horas y no sale, sacar el dominio en esa pantalla ("Remove") y volver a
  guardarlo destraba el pedido.
- **Redirecciones desde las URLs del WordPress**: `src/data/redirecciones.mjs`
  (salió de su sitemap) y `src/pages/[...viejo].astro`, que arma una página
  mínima por dirección con `meta refresh` de 0 segundos y canonical a la nueva
  —GitHub Pages no tiene redirecciones de servidor—. No se usan los `redirects`
  de Astro porque su plantilla suma un `noindex`. Quedan fuera del sitemap, y lo
  que no tiene equivalente (las notas del blog) da 404 a propósito. Lo cuida
  `tests/build/redirecciones.test.mjs`.
- **Verificar después de publicar**: que `/sitemap-index.xml`, el canonical
  y la `og:image` de la home y de una ficha respondan 200; y probar la vista
  previa de un link en WhatsApp.
- **Google Search Console**: `estudio21arq.com` es una propiedad de tipo
  Dominio (cubre `www` y http/https) en la cuenta de Google del estudio, con
  `sitemap-index.xml` enviado (2026-12-28). ⚠ Se verifica con un registro `TXT`
  `google-site-verification=…` en los DNS de Porkbun: si se borra, se pierde el
  acceso a la propiedad.

## Contenido y datos

- **Proyectos:** content collection `proyectos` (`src/content.config.ts`, schema Zod),
  un `.md` por proyecto en `src/content/proyectos/` (frontmatter con datos + cuerpo =
  descripción). Páginas de detalle `/proyectos/[slug]` con `getStaticPaths` — ver
  "Página de proyecto" más abajo.
  Estados posibles: `en-proceso` · `proximamente` · `terminado` (cada uno con su chip).
  **No hay campo `codigo`** (los viejos `E21·NN`): no se mostraban en ninguna parte
  del sitio y cuatro eran placeholders sin confirmar, así que se sacaron del schema
  y de los `.md`.
  El **orden editorial** (primero en proceso, después próximamente, al final
  terminados; por año descendente dentro de cada grupo) vive en
  `src/lib/proyectos.ts` y lo comparten la lista de la home y las flechas
  Anterior / Siguiente de la ficha — tienen que recorrer el mismo anillo.
  **`showroom: true`** enciende la lámina de entrada al showroom 3D al pie de la
  ficha (hoy sólo Chaná I) — pide además la carpeta y la portada, ver
  "Showroom 3D".
  Cada proyecto lleva además **`direccion`** (calle y número) y **`coords`**
  (`[lon, lat]`), que son lo que ubica la cruz del mapa de situación de la ficha
  — ver "Mapa de situación". Las diez coordenadas se geocodificaron una vez a
  mano; **no se geocodifica en el build**.
- **Equipo:** los integrantes en `src/data/equipo.ts` (sólo `slug`, `nombre`, `rol`).
  **Sin ubicación**: mostrar que dos arquitectos están en España abría la pregunta
  "¿quién supervisa mi obra en Montevideo?" — más ruido que beneficio para un
  inversor. Datos del estudio (mail, dirección, redes) en `src/data/site.ts` — lo que
  se completa aparece solo en Contacto.
- **Fotos por convención** (`src/lib/images.ts`): tirar imágenes en
  `src/assets/proyectos/<slug>/` (`portada.*`, `galeria-*.*`), `src/assets/equipo/<slug>.*`
  y `src/assets/showroom/<slug>.*` (la portada de la lámina de entrada al
  showroom 3D) y aparecen solas, sin listarlas. Hasta que existan, se muestra un placeholder.
  La columna gráfica de "Quiénes somos" **no** es una foto: son las maquetas de Chaná I,
  Terrazas de Cajal y Terrazas de Italia, que se generan en el build (ver "Axonometría de Quiénes somos").
- **Sushi WOK Perú** está terminado (octubre de 2026). Su carpeta de imágenes
  conserva una portada para card, ficha y vista previa del menú, y ocho fotos
  retocadas (`galeria-01` a `galeria-08`) — **las ocho siguen en WebP** y no en
  AVIF, porque salían del retoque tan bien comprimidas que convertirlas no
  ahorraba nada (ver "Fotos — formato, peso y entrega"). Orden: fachada diurna,
  salón principal, salón con hormigón visto, salón con parquet, detalle de escalera,
  barra, cocina y fachada nocturna. La galería conserva las proporciones de cada
  toma y carga las versiones grandes al abrir el visor.
- **Las portadas de Patios del Regimiento, Patios del Vitraux y Patios
  Maldonado son imágenes retocadas por el estudio (2026-12-09) y van en WebP**,
  no en AVIF: medido, a AVIF q80 Maldonado salía MÁS pesada (+32%) y las
  otras dos ahorraban menos del 8% (Vitraux 493 → 455 KB, Regimiento 382 →
  353), por debajo de lo que paga una generación de pérdida. La de
  Regimiento es una segunda versión, ya con aspecto de foto de la obra
  terminada, 1536×1024 (3:2). Las de Vitraux y Maldonado son 1254×1254
  (antes 2000): alcanzan para la card y la ficha en pantallas 2×
  (Maldonado, con su `portadaZoom` 1.15, queda apenas por debajo: pide
  ~1290). Del hero sólo entra Regimiento.
  ⚠ **Regimiento sigue en caja `1/1` en la ficha, no en una más apaisada**:
  una 4/3 la mostraría casi entera, pero a 1101px la caja mediría ~314px de
  alto y las tres viñetas no entrarían (ver "La lista no puede pasar el alto
  de la portada"). Por eso el foco va a la izquierda, **`portadaFoco: "8% 50%"`**
  (2026-12-09, pedido del estudio): con el foco al centro, la card (6/7) y la
  ficha (1/1) dejaban afuera el cartel "Patios del Regimiento" y la entrada
  del 1761; así entran los dos, en la ficha y el hero. **La card de la home
  tiene su propio foco, `tarjetaFoco: "17% 50%"`** (2026-12-10, pedido del
  estudio: la quería más centrada); más de ~18% empieza a cortar el cartel.
  En la vista previa del menú va apaisada (ver "Home — secciones"), también
  con foco propio: **`menuFoco: "28% 50%"`**.
- **La portada de Cavas de Haedo es un render retocado, no una foto de la
  obra** (el portón, las rejas y los faroles no son los construidos). Desde el
  2026-12-29 va en una versión más natural, pedido del estudio: cielo más claro,
  verdes menos saturados y sombras más suaves (AVIF q80, 1254×1254). La única
  foto real de la fachada completa es nocturna y **cierra la galería**
  (`galeria-08`): abriéndola chocaba con la portada. Lo que falta es una foto de
  frente, de día.
- **Terrazas de Italia** está terminado y desde el 2026-12-06 **se muestra
  construido**: el estudio mandó tres fotos reales de la fachada y con eso se
  rehízo la ficha entera. La **portada es la foto frontal** —antes era un render
  del mismo encuadre, que ya no se usa en ninguna parte (queda en el historial
  de git): al lado de la obra real el render no suma—. La galería abre con las
  otras dos fotos (`galeria-01` el escorzo con el acceso y el número, `-02` el
  encuadre cerrado), sigue con los dos renders de interior y azotea, y recién al
  final tres de obra. Antes era al revés —seis de obra y dos renders—, o sea que
  de un proyecto TERMINADO lo primero que se veía era un esqueleto de hormigón;
  en la misma tanda se descartaron tres de obra que no le dicen nada a un
  inversor (dos personas de espaldas, un interior en bruto lleno de encofrado y
  un sótano con caños eléctricos y escombros).
  ⚠ **Y por eso el proyecto ya NO lleva `portadaAspecto`**: ese `"1/1"` estaba
  para el render, que era apaisado (1.33). La foto es vertical (0.667) y va en
  el 6/7 de siempre: pierde un 31%, pero lo que pierde es cielo y pavimento —
  el edificio entra entero y la reja queda completa (verificado recortando).
- **Geometría del mapa** (`scripts/bajar-mapa.mjs` + `scripts/lib/shapefile.mjs`):
  baja la costa, los barrios de la Intendencia y las avenidas, y escribe
  `src/data/mapa/montevideo.json`. Se corre **a mano**, no en el build. Ver
  "Mapa de situación".
- **Piezas de marca derivadas**: `public/favicon.png`, `favicon-48.png` y
  `apple-touch-icon.png` (`scripts/generar-marca.mjs`) y las imágenes para
  compartir, `public/og-estudio21.jpg` y `src/assets/compartir/<slug>.jpg`
  (`scripts/generar-og.mjs`), **no se editan a mano**. Ver "Marca" más abajo.

## Fotos — formato, peso y entrega

Dos cosas distintas que conviene no mezclar: **la fuente** que vive en el repo y
**lo que baja un visitante**, que Astro reencodea en el build. Todo lo de acá
está medido con SSIM contra el original, en la ruta de entrega más exigente del
sitio (el visor de la galería, que sirve a `min(ancho,1800)`); los números viven
en la cabecera de `scripts/optimizar-fotos.mjs` y en los comentarios de cada
componente.

**Las fuentes son AVIF q80**, y las produce `node scripts/optimizar-fotos.mjs`
**a mano** (no en el build), igual que el mapa y las piezas de marca. Se corre
después de tirar fotos nuevas y se puede correr siempre: saltea lo ya convertido.
Cuatro decisiones que ya se tomaron y no conviene rehacer a ojo:
- ⚠ **WebP se probó y se descartó para las fuentes.** A la calidad que hace falta
  los archivos salían **más grandes que el JPEG original** (+15% a +20%) y además
  más blandos (SSIM −1,3% a −1,7%): su encoder alisa el detalle fino, que en
  fotos de fachada es justo lo que se mira. En los retratos recortados es peor
  (SSIM 0,79–0,90 contra 0,99 de AVIF: le arruina el borde del alfa).
- **No se reescala.** El ancho máximo que el sitio pide es 1800 y las fuentes son
  de 2000, así que recortarlas parecía gratis: no lo es. La fuente a 1800 obliga
  al navegador a un segundo remuestreo para llegar al ancho de pantalla, y eso
  costó hasta −3% de SSIM en las fotos con detalle fino.
- **El alfa se conserva sólo en `equipo/`**, que son recortes sobre transparencia
  (ese canal ES el fondo de la foto). En `proyectos/` cualquier alfa es basura de
  un guardado mal hecho y se aplana contra `--paper`. Tres archivos venían
  guardados como PNG con extensión `.jpg` —uno de ellos con alfa, 916 KB para
  0,5 MP— y eran el peor desperdicio del repo.
- **Nunca se reencodea por menos de un 8% de ahorro** (`MIN_AHORRO`): la
  conversión cuesta una generación de pérdida y tiene que comprar algo. Por eso
  **quedan `.jpg` y `.webp` sueltos entre los `.avif` a propósito** (varias de
  Villa Platero y casi toda la galería de Sushi WOK ya venían bien comprimidas);
  `src/lib/images.ts` los descubre igual por convención de carpetas.

Del lado de **la entrega**, siete cosas que son fáciles de romper:
- **Ninguna card de la home va `eager`.** Las tres primeras lo fueron desde que
  Proyectos venía pegado al hero; con el orden actual quedan a 2+ pantallas del
  pliegue y en un teléfono bajaban **537 KB** durante la carga inicial (el 77% de
  la home), compitiendo con fuentes y CSS. Lighthouse móvil las metía en la cadena
  del LCP: 4,4–4,7 s. Con las diez en `lazy` la home móvil transfiere 346 KB en
  vez de 684 y ninguna foto entra en la cadena del LCP (1,55 s; ver "Rendimiento
  — mediciones"). El lazy nativo las pide igual con más de una pantalla de
  anticipación.
- **Todo `sizes` copia la geometría real del CSS, tramo por tramo**, porque el
  navegador elige el escalón ANTES de maquetar. Tres que tienen números copiados
  de una hoja de estilos —si la hoja cambia, cambian ellos—:
  · la card de la home en el carrusel (≤600px) mide `min(82%, 340px)` de una tira
    a sangre: `(max-width: 430px) 80vw, (max-width: 600px) 340px`. Decía `92vw` y
    un teléfono de 412px pedía 820px para un hueco de 321. Y como la foto va con
    `object-fit: cover` en una caja 6/7, **cada card multiplica su `sizes` por
    `max(1, proporción de la foto ÷ 6/7) × portadaZoom`**: una foto más ancha que
    la caja se agranda hasta llenar el alto. Sin ese factor Villa Platero (1,50)
    se veía a 0,71 px de archivo por px de pantalla en una laptop a 1× y a 0,31
    en una tablet (medido) — blanda justo en la card. Lleva además el escalón de
    1400 para pantallas 2×. ⚠ **Los escalones se pasan ENTEROS, sin filtrarlos
    por el ancho de la foto**: Astro ya descarta los que el archivo no alcanza y
    agrega el ancho del archivo como último escalón. Filtrarlos en el componente
    le sacaba ese último (pasó con la portada vieja de Cavas de Haedo, de
    946px, que quedaba topada en 820; hoy esa foto es de 1254px, pero la
    regla vale igual para cualquier portada más chica que el tope);
    lo vigila `tests/build/imagenes.test.mjs`;
  · la portada de la ficha (ver "Página de proyecto": ≤480 / ≤1100 / ≤1263 / tope),
    que tenía un `sizes` fijo con el ancho del escritorio y en un teléfono bajaba
    el escalón de 1680 (237 KB) para una caja de 392px;
  · la tira de la galería (el `calc(... * 22vh)` de abajo).
  Y los **escalones de `widths` tienen que caer cerca de lo que piden los DPR
  comunes** (1, 1,75, 2, 3): con saltos grandes el navegador baja el de arriba.
  La galería suma 400 y 600 de alto a sus escalones y la portada 640/960/1280.
- **Las cards de proyecto van con `<Picture>`, no con `<Image>`.** `<Image>` emite
  UN solo formato y el default de Astro es webp (`DEFAULT_OUTPUT_FORMAT`), así que
  las diez cards —lo más visible de la home— eran las únicas fotos del sitio que
  no recibían AVIF. Van en `quality={70}` y no en el default de Astro: a avif q50
  pesan la mitad pero el SSIM cae un 1,5%. ⚠ Al envolver una foto en `<Picture>` hay que
  agregarle la regla `picture{display:block;width:100%;height:100%}` a su CSS: el
  `<picture>` es inline y sin eso el `height:100%` del `<img>` se mide contra un
  contenedor del alto del contenido. Lo llevan `.pr-thumb`, `.proj-cover`,
  `.gal-item` y `.person .portrait`.
- **El `sizes` de las miniaturas de la galería lleva un `calc(... * 22vh)`**, no
  un número de píxeles, porque `--gal-h` es `clamp(150px, 22vh, 240px)` y el
  hueco real cambia con el alto de la ventana. Los dos tramos planos del clamp
  van como condiciones de media delante. Había un `sizes="252px"` fijo —de un
  clamp anterior— que declaraba de más casi siempre; declarar el máximo (240) es
  todavía peor, porque en la ventana de 900px de alto, que es la más común, el
  hueco mide 198. ⚠ Si cambia el clamp en `galeria.css`, cambian los números de
  `Galeria.astro`.
- **El visor de la galería sirve AVIF y cae a WebP**, y la elección la hace el
  script (`url()`), no un `<picture>`: el visor precarga las dos fotos vecinas con
  `new Image()` y hay que precargar el mismo archivo que después se muestra. El
  `href` del `<a>` se queda en webp, que es lo que abre un navegador sin JS.
  ⚠ El soporte se detecta con una sonda: un AVIF de 1px en base64. **Tiene que ser
  un AVIF válido de verdad** (generado con sharp): hubo una mal armada y el
  navegador tiraba `onerror`, así que `avifOk` quedaba en false para siempre y el
  visor servía webp a todo el mundo, en silencio y sin romperse. Si se toca, hay
  que verificar en un navegador que el visor baje `.avif`.
- **El logo del navbar va con `densities`, no con `widths`/`sizes`.** Se muestra a
  111px de ancho (`.mark-img` lo topa en `height:2rem`) y se pedía a `width={864}`
  —el ancho del PNG—: 35 KB para pintar 111, en cada página. Con `widths` el `src`
  de respaldo sigue saliendo al ancho del original y el build emite igual ese
  archivo; con `densities` el respaldo es el de 111px y el de 864 no existe.
  Y va con **`<Picture>`**, no con `<Image>`: era la última imagen del sitio que
  no recibía AVIF. A la MISMA calidad 90, el avif pesa **16,6 KB en 3× contra
  19,4** del webp y **11,0 en 2× contra 12,0**, con el mismo dibujo (SSIM 0,99584
  contra 0,99577 a 333px, medido sobre el papel). En 1× el avif es medio KB más
  grande que el webp: se acepta, porque la mayoría de las pantallas de hoy son
  2× o 3×. ⚠ El `<picture>` es inline y `.brand` es flex: lleva
  `.brand picture{display:flex}` o queda el hueco de la línea de base debajo
  del logo.
  ⚠ **No se puede abaratar más achicándolo ni limpiándolo.** El artwork está
  limpio (tinta plana bien antialiasada, sin ruido de escaneo, verificado a
  escala) y lo que cuesta son los bordes: dos renglones de palo seco en bold
  tienen muchísimo borde. Se probó aplanar el RGB a un solo tono dejando sólo el
  alfa —sale 9,8 KB— y **no sirve**: la tinta no es uniforme y el SSIM se cae a
  0,953.

⚠ **Dos ajustes del encoder que ya se midieron y NO dan nada.** Los dos parecen
dinero gratis y no lo son:
- **Subir `effort` del AVIF no achica nada.** libaom trabaja por calidad
  objetivo, así que más búsqueda compra algo de calidad, no bytes: de effort 4 a
  8, la portada más pesada pasó de 377,9 a 378,8 KB (SSIM 0,98543 → 0,98627) y
  el encode de 5,9 a 16,8 s. Con lo que tarda el build en frío, es un mal
  negocio.
- **`chromaSubsampling: '4:2:0'` no es gratis.** Ahorra un 12% con la MISMA
  luma, pero el croma se paga: en la portada de Terrazas de Cajal el peor canal
  cae de 0,978 a 0,966, y para volver a 0,978 con 4:2:0 hay que subir de q80 —
  más pesado que el 4:4:4 de hoy. Las fotos del sitio quedan en **4:4:4**.

⚠ **El build en frío pasó de 3m58s a 9m18s**: AVIF decodifica bastante más lento
que JPEG y cada variante vuelve a decodificar la fuente. Localmente no se nota
(el caché de `node_modules/.astro/assets` deja los builds en ~6s), pero en CI cada
push arrancaba de cero, así que `deploy.yml` **cachea esa carpeta** (unos 108 MB)
con `restore-keys`, para que al cambiar una foto se reusen igual las variantes de
todas las demás.

## Peso de lo que se publica

Dos recortes de build que **no cambian un píxel** y que conviene no deshacer a
ojo. Los dos se midieron con el documento comprimido con gzip, que es lo que
viaja, y se verificaron comparando el dibujo resultante.

- **Las rutas de los SVG generados se escriben RELATIVAS**
  (`src/lib/svg/ruta.ts`, `compacta()` / `compactaRutas()`). Los dibujos
  generados del sitio —el mapa de la ficha y la axonometría— se
  serializaban con los puntos absolutos tal cual salen de la proyección, que es
  lo más claro de leer en el código y lo más caro en bytes: cada punto arrastra
  su parte entera de 3-4 dígitos aunque esté a media unidad del anterior, y
  gzip no lo puede recuperar, porque los absolutos son todos distintos entre sí
  mientras los deltas repiten los mismos valores chicos. Un `L358.0 177.7` son
  12 caracteres para decir lo que `l11.8-20.2` dice en 10. Resultado: el `d`
  baja **un 28% en la axonometría y un 37% en el mapa**, y con gzip el mapa de
  una ficha pasa de 18,3 a 11,4 KB. Se aplica como post-proceso sobre el SVG ya
  armado (una línea por generador), así que agregar un dibujo nuevo es envolver
  su `return` en `compactaRutas`.
  Tres cosas que lo hacen seguro, y que son las que rompería una reescritura:
  · **se trabaja en DÉCIMAS de unidad, con enteros**, y el delta se calcula
    contra la posición ya emitida, no contra el número real — con floats y un
    `toFixed(1)` al final, una costa de 400 vértices termina corrida;
  · **tras una `M` absoluta el comando implícito es `L`, también absoluto**, así
    que el primer lineto de cada subtrazo se escribe sí o sí (`l`). Es el bug
    clásico de estos codificadores y no se ve hasta que el dibujo sale torcido;
  · **cada path se verifica** (se vuelve a parsear lo emitido y se comparan los
    puntos), y un path con comandos que no sabe —curvas, arcos— vuelve intacto.
  Lo cubre `tests/unit/ruta.test.ts`; y una vez, a mano, se compararon los 1.206
  paths del build viejo contra el nuevo: idénticos a 0,0001 unidades.
- **Los `<script is:inline>` y los JSON del HTML se minifican al publicar**
  (`scripts/lib/minificar-inline.mjs`, integración `e21:minificar-inline` en
  `astro.config.mjs`). Astro minifica lo que bundlea y comprime el HTML, pero un
  script inline lo emite tal cual: con sus comentarios, su sangría y sus nombres
  de variable completos. Este sitio tiene 12 por página —el boot del preloader,
  el menú, el formulario, las transiciones— y están comentados a conciencia
  porque son la parte más delicada del código: esos comentarios tienen que
  quedar **en el fuente** y no en lo que descarga un visitante (medido: 1,6 KB
  gzip de sólo comentarios en la home, 2,9 con los nombres cortos de esbuild).
  Cada clase se trata distinto, y la diferencia importa:
  · `type="module"` se minifica como ESM, así esbuild puede acortar también los
    nombres de nivel superior (el ámbito de un módulo es privado);
  · un script **clásico** (el boot inline) se minifica sin formato, para que
    esbuild **no** toque los nombres de arriba, que ahí son globales;
  · `application/ld+json` y `speculationrules` se reescriben con
    `JSON.stringify`, que les saca la sangría sin tocar un dato.
  ⚠ Si algún día un script inline necesita que un nombre suyo sobreviva —p. ej.
  declarar algo que lea otro script—, tiene que ser **clásico**, no un módulo.

Qué quedó, en gzip del documento (contra el build anterior):

| | antes | ahora |
|---|---|---|
| home | 26,1 KB | **22,9 KB** |
| ficha (Villa Platero) | 34,5 KB | **25,5 KB** |
| 404 | 9,7 KB | **8,0 KB** |

Y lo que transfiere un visitante con caché fría (`astro preview`, gzip): la home
en escritorio **145 → 134 KB** (ahí entra la axonometría) y la ficha **301 →
292 KB**. En móvil el total casi no se mueve —350 → 347 KB en la home— porque lo
dominan las fotos (237 KB) y las fuentes (64 KB), que no se tocaron: lo que baja
es el documento.

## Home — secciones

Orden: **Hero · Quiénes somos · Proyectos · Cómo operamos · Equipo · Contacto**
(`src/pages/index.astro`, desde el 2026-11-12). **El orden responde las preguntas
de quien llega, en el orden en que se las hace**: qué es esto, qué hicieron, cómo
se trabaja con ellos, quiénes son, cómo los contacto. Hasta esa fecha "Cómo
operamos" iba ANTES que Proyectos, o sea que se explicaba el proceso antes de
mostrar la prueba: leídas sin haber visto un edificio, las cuatro fases son una
promesa que puede escribir cualquiera; leídas después de diez obras, explican cómo
se hicieron. Y la primera foto de arquitectura aparecía en la pantalla 4,8 de 10
(medido a 1440×900): ahora aparece en la 3,9, y en el celular en la 2,3. El
navbar ya decía "Inicio · Nosotros · Proyectos · Equipo · Contacto"; la página es
la que ahora lo cumple. Proyectos **no** va pegado al hero: el hero no dice qué hace
el estudio, y unas cards sin contexto no se sabe si son obras propias, encargos o
fotos de referencia — Quiénes somos lo aclara en una pantalla.
Ojo con los anclajes: **`#nosotros` es la sección de presentación**
(`Presentacion.astro`) — el link "Nosotros" del navbar entra por ahí, que es donde
se dice quiénes son; la sección del modelo de trabajo (`Nosotros.astro`, la de las
cuatro fases) tiene `id="como-operamos"`.

**Las secciones se separan por el tono del papel, no por filetes: "los tres
papeles"** (2026-11-13, bloque con ese nombre en `global.css`). Tres valores a la
misma distancia —unos 8 niveles entre uno y otro— y, al pie, la tinta:

| Clase | Tono | Secciones |
|---|---|---|
| `section.mesa` | un punto más hondo, ≈ `#E1DFD8` | Proyectos |
| (sin clase) | el papel abierto, `--paper` `#EAE8E2` | Hero, Quiénes somos, Cómo operamos |
| `section.alt` | un punto más claro, `--paper-2` `#F2F1EC` | Equipo |
| `.contact` | `--ink` | Contacto |

Así **ninguna sección queda pegada a otra del mismo tono**, salvo el hero y Quiénes
somos, que son a propósito un mismo espacio. Con el cambio de orden del 2026-11-12
Quiénes somos, Proyectos y Cómo operamos habían quedado las tres sobre el mismo
papel, separadas sólo por dos `hr.section-rule`, y se leían como un bloque
continuo; las reglas se sacaron (y el helper con ellas) porque ahora el tono es la
división. Las cards de proyecto son de papel claro: sobre la mesa se despegan
solas, como láminas apoyadas en la mesa de trabajo.
- ⚠ **La mesa es un TINTE translúcido** (`rgba(110,98,78,.07)`), no un color
  plano: deja ver el fondo vivo (grano y marcas), así que sigue
  siendo el mismo espacio con la luz un punto más baja. Un plano opaco lo cortaría
  en seco y además el motor lo seguiría animando sin que se vea: `immersive.ts` lo
  apaga recién en la primera sección OPACA, que sigue siendo Equipo. El tinte es
  marrón y no gris porque un gris enfriaba el papel.
- ⚠ **Sobre la mesa se redefine `--concrete`** (a `#605E57`, en el mismo
  `section.mesa`): el de siempre da ahí 4,37:1 y no pasa AA; el nuevo da 4,86,
  casi lo mismo que el `--concrete` tiene sobre el papel (4,77). Al ser el token,
  el eyebrow, los filtros y el indicador del carrusel lo
  toman solos. Medido en el sitio.

**Las tres primeras secciones no pintan fondo opaco** —Quiénes somos, Proyectos y
Cómo operamos—, ni marcas de registro propias: todo eso lo pone
el fondo vivo (`LivingBackground`), con el motor y sin él. Antes había parches en
`immersive.css` que las volvían transparentes sólo en la home inmersiva; fuera de
ella (celular, tablet) Proyectos tenía un `--paper` opaco y se armaba un sándwich
de papeles. Se sacó de raíz en cada componente, así todas las pantallas ven lo
mismo. **Equipo es la primera sección que tapa el fondo** (`section.alt`) y es la
que usa el motor para apagarlo (ver "Zonas" en el presupuesto del motor).

El aire vertical de las secciones es **asimétrico a propósito** (tokens
`--sec-pad-top` / `--sec-pad-bottom` en `global.css`, usados por `section.block` y por
`.contact`): el techo mide ~78% del piso. Así cada sección "sube" y su título queda
más cerca del borde donde empieza —el cambio de tono— que del contenido de la
sección de arriba. Si se vuelven a igualar, el título se despega de su sección.

Navbar fina (58px) con el logo `banner_negro.png` ("ESTUDIO 21 ARQUITECTOS"); links
**Inicio · Nosotros · Proyectos · Equipo · Contacto**. **"Contacto" va en petróleo**
(`.nav-contacto`, 2026-11-11) y el resto en `--ink-soft`: es la acción del sitio y
hasta ahora se veía igual que "Inicio". **No lleva recuadro** —un botón relleno en una
barra de 58px rompe la línea de mono y pelea con el logo—; el color alcanza, y es el
mismo petróleo que ya significa "acción" en el botón primario y en el de WhatsApp.
Medido: 7,7:1 sobre el papel. El subrayado del hover lo acompaña en petróleo (si no,
al pasar el mouse volvía al negro de los demás) y **el color no cambia en hover**: el
petróleo ya es el estado marcado. **"Proyectos" abre un desplegable anidado** (`Header.astro` +
`header.css`): panel con los tres estados —En proceso · Próximamente · Terminados— y,
dentro de cada uno, un **submenú con sus proyectos** (nombre + año) que linkea directo
a la ficha. Los datos salen de la content collection, con el
mismo orden editorial que la sección de proyectos. Detalles a respetar:
- Sin JS abre con **`:hover` y `:focus-within`**. Con JS (`.js-nav`), cada nivel
  abre sólo con **`.is-open`**, sincronizado con mouse, foco y `aria-expanded`.
  Al salir se cierra el árbol completo, se limpian `.is-prev` / `.tiene-prev`,
  timers y rastro del puntero. Los paneles ocultos llevan `pointer-events:none`:
  pasar por donde estuvieron no los vuelve a abrir. En mobile / `hover:none`
  abre con tap; Escape y click afuera también cierran. Escape devuelve el foco
  al disparador **antes** de cerrar, para que `focusin` no lo reabra.
- `.nav-links` lleva **`align-self:stretch`** para tomar los 58px del navbar: si no,
  mide sólo el alto del texto (~30px) y el panel, que cuelga de `top:100%`, arrancaba
  montado sobre el navbar.
- El submenú va **pegado al panel** (el margen compensa el `padding` del panel, porque
  `left:100%` se mide desde la fila y no desde el borde): con aire en el medio, el
  mouse "se sale" al pasar de un nivel al otro y se cierra a mitad de camino.
  Dos puentes transparentes cubren el píxel del borde del header y el padding
  entre el estado y su lista; sólo reciben el mouse mientras el menú está abierto.
- Sale **hacia la izquierda** cuando no entra a la derecha (`.flyout-left`, lo mide el
  script al abrir y en cada resize). Como el navbar está alineado a la derecha, en la
  práctica casi siempre cae de ese lado. ⚠ **La medición se saltea sólo en el
  acordeón (≤760px), NO en el modo tap.** Una tablet (`hover:none`, ≥761px) tiene el
  mismo navbar horizontal y el mismo submenú flotante que un escritorio; hasta el
  2026-12-03 `placeFlyout()` volvía antes en todo dispositivo sin hover, y en un iPad
  el submenú se abría a la derecha **fuera de la pantalla** — y, aun cerrado, su caja
  oculta ensanchaba el documento ~140px, así que en touch toda página del sitio se
  podía arrastrar de costado.
- En **mobile** (≤760px) no hay hover: el desplegable pasa a **acordeón** dentro del
  menú hamburguesa (los paneles entran en el flujo, indentados) y `.nav-links` scrollea
  solo (`max-height` + `overflow-y`) por si la lista abierta pasa el alto de pantalla.
  **Cerrado, el panel va con `visibility:hidden`** (con un retardo igual a la animación
  de cierre): corrido fuera de pantalla sus links seguían en el orden de tabulación y
  en el árbol de accesibilidad, y con teclado —o con 200% de zoom en un escritorio,
  que también cae en ≤760px— el foco se iba a links invisibles. **Escape lo cierra** y
  devuelve el foco a la hamburguesa (escuchado en captura, para que si el acordeón
  de Proyectos está abierto ese Escape cierre sólo el acordeón). ⚠ **Si el visor de
  la galería está abierto, ese Escape es del visor** (`html.gal-open`): el menú no
  tiene velo y se puede abrir el visor encima; tomándolo el menú, cerraba lo que
  estaba debajo y mandaba el foco fuera del diálogo.
- Cada proyecto del submenú muestra su **vista previa** del lado de afuera: portada
  chica + chip de estado + barrio, que se funde de un proyecto a otro (`.nav-prev`).
  Sólo con mouse y navbar horizontal. Tres cosas que parecen detalle y no lo son:
  el **marco es uno solo por submenú** (`::before`) y las fotos se funden adentro —si
  cada una llevara su marco, a mitad del fundido habría dos papeles al 50% encimados
  y la sombra parpadearía—; el proyecto activo lo marca el script (`.is-prev`, el
  último que tocó el mouse) y **no `:hover`**, con una "puntería" que espera un
  instante mientras el puntero va en diagonal hacia la foto (si no, la vista previa
  cambiaba justo mientras uno iba a mirarla); y `placeFlyout()` busca un lado donde
  entren **submenú + vista previa juntos**, y si no entra en ninguno deja el submenú
  donde quepa y esconde la previa (`.sin-preview`).
- **Las fotos bien apaisadas van en una vista previa apaisada, 8/7** (`.apaisada`,
  cuando la portada mide ≥ 1,3; hoy Patios del Regimiento y Villa Platero, las dos
  de 1,50 — 2026-12-09, pedido del estudio). En el 6/7 de siempre perdían el 43% de
  la foto; en 8/7 pierden ~24% (fue 4/3 hasta el 2026-12-10: el estudio las
  quiso un poco más altas). Como el marco es uno solo por
  submenú, **es el marco el que cambia de alto** (`:has(.nav-proj.is-prev.apaisada)`,
  con transición) cuando le toca una. Los anchos que se piden se multiplican por
  la proporción de la foto contra su caja, como en las cards.
- Las fotos de la previa recién se piden al abrir el menú por primera vez
  (`.prev-lista`; hasta entonces van con `display:none` y el lazy-load no las baja):
  son unos KB que no tiene sentido cargar en cada página.
- El **subrayado de los links entra por la izquierda y sale por la derecha** — una
  línea a ancho completo escalada en X, donde lo que cambia de lado es el
  `transform-origin`, con `0s` de duración y el retardo del propio trazo para que el
  salto de origen caiga cuando la línea ya no se ve. Con el desplegable abierto,
  "Proyectos" queda subrayado aunque el mouse esté recorriendo el panel.

El `.nav` **no** usa `.wrap` (el contenedor centrado a `--maxw`
del resto del sitio): con esa centrado el margen crece mucho más rápido que el ancho
de pantalla y en monitores anchos (1920+) el logo quedaba lejos del borde. En su
lugar `padding-inline: 9vw 8vw`, para que el logo y los links queden a una
distancia del borde que crece con la pantalla pero sin despegarse. En ≤760px va
al `--gutter`, alineado con el contenido.
En la home el header **flota sobre el hero en todos los anchos**
(`html[data-immersive-page] #header`, en `header.css`): `position:fixed`, sin
panel ni logo (el hero ya dice "Estudio 21"), con los links, el botón de tema y
la hamburguesa visibles. Como el hero es de noche en los dos temas, mientras
flota sobre él el header **redeclara la paleta oscura** (links y botones en
papel). Al **pasar el hero** (`#header.past-hero`, ~0,7·vh) vuelve la barra del
tema: panel `--paper` + blur + borde, logo visible. Fuera de la home es la navbar
sticky de siempre. El logo es tinta sobre transparente: en el oscuro va con
`filter: invert(.93)`.

**Acciones del navbar** (`.nav-acciones`): el **botón de tema** (ver "Temas") y la
hamburguesa. Los links y las acciones van juntos a la derecha (`.nav-links`
lleva `margin-left:auto`).

### Preloader (sólo home) — "El 21 se enciende"
`src/components/Preloader.astro` + `src/styles/preloader.css`, montado en `BaseLayout`
sólo cuando `immersive` (la home), como primer hijo del `<body>` (2026-12-09: salió de
la maqueta B de `design/preloaders/`; reemplazó a la planta que se dibujaba trazo
por trazo, que era del sitio de papel y no pegaba con el hero de noche).
**Se muestra UNA vez por sesión del navegador** (flag `e21-preloaded` en
`sessionStorage`): los reloads y el link "Inicio" dentro de esa sesión lo saltean y
van **directo al hero**. El **inline boot** SÓLO lee el flag (si ya está, oculta el
overlay antes del paint); el flag lo **escribe el módulo** al arrancar (si lo
escribiera el boot, el módulo lo leería como "ya visto" y no correría nunca).
- **Qué se ve**: negro (el mismo `#0E0D0C` del hero) y en el centro un "21" apagado,
  en filete tenue. El metal de la cara del hero lo va **llenando de abajo hacia
  arriba** (un `clip-path` que escribe el script), con un **filo petróleo** que marca
  hasta dónde llegó —un nivel láser— y abajo "Cargando 064" en mono. Lleno, un
  destello y el brillo corre por la cara. Y **ese mismo 21 viaja a su lugar en el
  hero**, donde se funde con el del hero: el preloader es el primer cuadro del hero,
  no un telón que se levanta.
- **El avance es REAL**, no una barra que corre sola: sigue a las fuentes
  (`document.fonts.ready`) y a la primera foto del hero (Chaná I). Mientras no
  están, se acerca a un 90% sin llegar. Tiene un **piso de 1,15 s** (`MIN`, para que
  se lea) y un **techo de 6,5 s** (`MAX`, por si la foto no llega). El acercamiento
  lleva una **velocidad mínima**: una curva puramente exponencial se arrastraba en
  el último tramo y el contador quedaba clavado en 97, 98, 99 casi un segundo.
- **El viaje es un FLIP con un `transform`** (WAAPI, 1,05 s): se miden el 21 del
  preloader y la cara del hero (`[data-hx-cara]`) y se anima traslado + escala, así
  corre en el compositor. Medido en la carga real: se llena en ~1,1 s y el hero
  queda armado a los ~3,4 s (antes, ~2,9 s hasta ver un hero todavía sin armar).
- **El contrato con el hero**, que es lo fácil de romper:
  · `html.pl-relevo` (lo pone el boot, antes del primer paint): el 21 del hero
    espera **invisible y ya en su lugar final** —sin el recorte que lo hace subir—,
    así el viaje aterriza exacto (reglas al pie de `preloader.css`). Y hero.ts deja
    la **inclinación hacia el cursor en cero** mientras dure (`inc`), porque el
    otro 21 llega derecho; después la inclinación entra de a poco.
  · `e21:hero-ready` sale cuando el 21 **arranca** el viaje: la foto y el índice
    se arman alrededor mientras llega. "Estudio" sube recién al final del viaje
    (bajo `pl-relevo` su retardo es +0,62 s): si no, el 21 lo cruzaba.
  · `html.pl-relevado`: aterrizó; el 21 del hero aparece encima en 0,3 s y el del
    preloader se va. El brillo del preloader termina donde está el del hero
    (lee su `--sx/--sy`), así al fundirse no salta la luz.
- Robustez: si la pestaña carga oculta espera a ser visible; si estuvo oculta
  **más de 8 s**, el salvavidas del boot ya escondió todo (y sacó `pl-relevo`) y el
  módulo avisa `e21:hero-ready` en el acto. Si el hero no está a la vista (se entró
  con un `#ancla`) el 21 se apaga en su lugar en vez de viajar. Cualquier
  interacción lo **apura** (completa el llenado y viaja ya). `<noscript>` lo oculta y
  con `prefers-reduced-motion` no se muestra. Bloquea el scroll (`html.pl-lock`)
  hasta que aterriza.
- ≤900px el 21 del preloader es más chico (`min(46vw, 34vh)`) y viaja hacia arriba,
  donde el hero pone la marca en el teléfono; las coordenadas no se muestran.

### Hero — "Índice"
`src/components/sections/Hero.astro` + `src/styles/hero.css` + `src/scripts/hero.ts`
(2026-12-09). Ocupa la pantalla entera (`100svh`, piso 620px) y es **de noche en
los dos temas**: lleva `.noche`, que dentro del oscuro le devuelve la paleta
clara (ver "Temas"), y su propio fondo `#0E0D0C`.

- **Izquierda, la marca**: **una sola columna del ancho de la tinta del "21"**
  (2026-12-10, elegida por el estudio): "ESTUDIO" fino y espaciado (Space
  Grotesk 300), el "21", un filete petróleo y "ARQUITECTURA Y DESARROLLO"
  (reemplazó al lema "Arquitectura que trasciende"), y debajo la **entrada al
  showroom 3D**, una tarjeta de vidrio del mismo ancho, en el escritorio
  corrida un poco hacia abajo con `top`. Detrás, una luz de fondo quieta.
  - Todo cuelga de `--n` (el cuerpo del 21) en `.hx-id`; `--tinta` (0.883) y
    `--sangria` (0.042) son el ancho y el arranque de la tinta del "21" en em,
    **medidos**: si cambia la fuente o el tracking, se miden de nuevo.
  - "ESTUDIO" y la bajada van **letra por letra** con `space-between`; la
    bajada son dos bloques que, si no entran en un renglón, parten y se
    justifican cada uno.
  - El "21" es **metal mate con un brillo que sigue al cursor**: un degradé
    radial con `background-clip:text` cuyo centro (`--sx/--sy`) escribe el
    script **en la cara misma**, que no tiene hijos — nada más se invalida.
  - Detrás de la cara va su **eco**: el mismo "21" en filete petróleo, un plano
    atrás, que el cursor separa en sentido contrario. Y el bloque entero se
    **inclina** hacia el mouse (`rotateY/X`, ±9°/±7°).
  - Son **tres cajas** porque son tres movimientos que no se pueden pisar: la
    entrada (`.hx-21-sube`, un `clip-path` que sube), la inclinación
    (`.hx-21`, la escribe el script) y la cara con su eco.
  - ⚠ **El `<h1>` es sólo texto (`.sr-only`)** y el lockup visible es un `<div
    aria-hidden>`. Es la lección del hero viejo: `aria-hidden` saca las letras
    del árbol de accesibilidad pero NO del texto que lee un buscador, y el
    lockup va partido en letras y con el "21" dos veces.
- **Derecha, el índice**: las siete obras destacadas (`DESTACADOS` en el
  componente: Chaná I y Terrazas de Cajal primero, pedido del estudio; no es
  el orden editorial a propósito — acá se elige la vidriera). Cada nombre es un
  link a su ficha.
  - **Pasar por un nombre (o enfocarlo) activa esa obra**: cambia la foto, el
    número y aparece a la izquierda el dato (`estado · barrio · año`).
  - **El rodillo**: cada letra del nombre tiene dos copias apiladas; al
    activarse suben escalonadas (16 ms por letra) y queda a la vista la clara.
    El aire de lo que baja del renglón (la "g", la "j") va como `padding` en
    cada copia, no en la ventana que recorta: si no, salen cortadas.
  - El dato va en una **caja de ancho cero en `rtl`** para que se derrame hacia
    la izquierda sin correr el nombre; ⚠ el texto va adentro en `ltr`, si no
    "Próximamente · Cordón · 2028" se lee al revés. El nombre activo se corre a
    la izquierda y el dato se corre lo mismo (`--hx-corrida`), así no se tocan.
  - **Quieto, avanza solo** cada 6,5 s. ⚠ **El reloj es la animación CSS** de la
    barrita del número activo (`hx-avance`): en su `animationend` se pasa a la
    siguiente. Pausar (mouse sobre el índice o la foto, foco adentro, pestaña
    oculta, hero fuera de cuadro) es pausar esa animación (`.is-pausa`), así
    que no hay temporizador que se desincronice de lo que se ve.
- **La foto, en un lienzo WebGL** (`crearLienzo` en `hero.ts`): un solo
  triángulo que pinta la foto con `cover` y el foco de `portadaFoco` (el mismo
  de las cards). El pase entre obras es un **borde de ruido que entra desde la
  derecha** (1,5 s), con la foto nueva llegando desde más cerca, un corrimiento
  de color en el borde y un brillo frío. Encima, un **lente líquido que sigue al
  cursor** y crece con su velocidad, un paralaje leve y el acercamiento lento de
  la foto quieta. Al bajar, la foto se apaga.
  - **Las texturas son los mismos `<img>` de las `<Picture>`** apiladas: no se
    baja nada dos veces. Esas `<Picture>` son además el respaldo: sin WebGL,
    con menos movimiento o sin JS se funden con CSS y no falta nada. Se
    esconden (`.gl-on`) recién cuando el lienzo pintó su primer cuadro.
  - **Algunas fotos se ALEJAN** (`ALEJAR` en `Hero.astro` → `data-alejar`;
    2026-12-09, pedido del estudio: Terrazas de Cajal, Vila Rodona y Terrazas de
    Italia, verticales, se veían cortadas arriba y abajo). Multiplica el
    acercamiento lento (1,05 → 1,12). Una foto vertical en la caja del
    escritorio (casi cuadrada) puede quedar **por debajo de `cover`**: el shader
    la apoya a la derecha y lo que sobra queda a la izquierda, **fundido contra el
    fondo** bajo el velo, que ahí ya es casi negro. ⚠ Donde la caja es más
    angosta que la foto (el teléfono, o una apaisada como Regimiento) el piso es
    `cover`: alejar ahí dejaría franjas arriba y abajo. Regimiento sólo pierde el
    acercamiento (0,9) y gana el foco a la izquierda. Sin lienzo, las verticales
    se achican igual con `scale` (`--al`, sólo en el escritorio).
  - **La primera foto (Chaná I) va `eager` + `fetchpriority=high`** — es la
    imagen grande de la carga. **Las otras seis bajan DE A UNA** (2026-12-17,
    `pedir` en `hero.ts`): al entrar se pide la segunda y, cada vez que cambia
    la obra, la siguiente a ésa, así siempre hay una esperando. En un teléfono
    nunca se piden más; con mouse (donde se puede saltar a cualquier obra por
    el índice) el resto baja también, pero una detrás de otra y con el
    navegador libre (`requestIdleCallback`).
    ⚠ **El `loading="lazy"` solo no alcanza**: las siete están apiladas DENTRO
    de la pantalla (transparentes) y el lazy mira la posición, no la opacidad,
    así que bajaban las siete de entrada. Por eso una foto no pedida va con
    `display:none` (`.hx-foto:not(.is-pedida) picture`) y el script le pone
    `.is-pedida`.
    ⚠ Y **cada foto se decodifica con `img.decode()` antes de subirla al
    lienzo**: `texImage2D` con una imagen sin decodificar la decodificaba en el
    hilo principal, de una.
    Medido (Chrome por CDP, CPU ×4, caché fría, A/B intercalado, mediana de 3):
    en un teléfono 412×915 a 2,6×, los primeros 5 s pasaron de **3.435 a
    1.414 KB**, el bloqueo del hilo principal de 1.826 a 822 ms y el peor
    tirón de **1.218 a 170 ms**; en una compu 1440×900 a 2×, el peor tirón de
    1.099 a 401 ms (lo que queda es el armado inicial de la página, el
    arranque del lienzo —~165 ms, la compilación del shader— y el del
    layout, no las fotos).
  - El `sizes` multiplica por la proporción de cada foto contra su caja (~1 en
    escritorio, ~0,46 en el teléfono), igual que las cards, **y divide por la
    densidad de pantalla por encima de 1,5** (tramos `min-resolution` de 2, 2,625
    y 3): el lienzo dibuja a 1,5× como máximo, así que pedir para 2,6× era bajar
    casi el doble de píxeles de los que llegan a la pantalla. Lo que se nota es
    el respaldo sin lienzo (menos movimiento o sin WebGL), que en un teléfono de
    3× queda a 1,5×, debajo del velo.
  - El lienzo se dibuja a `devicePixelRatio` **topado en 1,5** y sólo con el hero
    a la vista y la pestaña visible.
- **La luz que sigue al cursor** es un disco de 1100px que se MUEVE con
  `transform`, no un degradé cuyo centro cambia: así no se repinta media
  pantalla por cuadro. Y **la salida**: al bajar, la marca y el índice se
  quedan atrás (escrito como `translate`, que no pisa el `transform` que los
  centra) y se apagan.
- **La entrada** arranca con `e21:hero-ready` (el 21 del preloader arrancando su viaje; con un
  salvavidas de 4,5 s): letras de "Estudio" escalonadas, el "21" que sube
  recortado, el índice entrando obra por obra, la foto asentándose. Todo bajo
  `html.js .hx:not(.hx--in)`: sin JS se ve todo, quieto.
- **La entrada al showroom 3D** (`.hx-sw`, heredera de la "ventana" del hero
  viejo que pidió el estudio el 2026-12-06): miniatura del render + "Showroom 3D
  · Recorrer Chaná I". Es un `a[data-sre][data-sre-chico]` con el contrato de
  siempre de `ShowroomMarco` (`[data-sre-rect]` la miniatura, desde donde
  crece el marco; `[data-sre-foto]`, `[data-sre-velo]`, `[data-sre-cuerpo]`).
  Toma el primer proyecto con `showroom: true` y portada de showroom.
  - **Al pasar el mouse se expande y muestra una vista previa** (2026-12-28,
    pedido del estudio): crece hacia la derecha, hacia arriba y hacia abajo
    (`--ab-baja`, 9,5% del alto: hasta donde el hero está libre), y la miniatura
    se vuelve un video de 11 s del showroom con tres tomas (elegidas por el
    estudio): el edificio entero en la ciudad, de día y con la cámara a la altura
    de la azotea (más aérea se veía el techo y al estudio no le gustó); el Nivel 3
    con el cursor pasando por tres unidades y el click en la última, que abre su
    ficha (sin el precio); y el paso del día a la noche.
    **Arranca siempre por el edificio entero** (se rebobina al cerrar), y no va
    la toma de los niveles que se desarman. Sólo con mouse y ≥901px, o con el teclado parado en ella; en touch sigue igual.
  - Crecen `.hx-sw-panel` (el vidrio) y `.hx-sw-vista`, los dos `absolute`: el
    `<a>` conserva su tamaño, así la columna de la marca no se mueve. Mientras
    está abierta la marca se apaga y el índice deja de avanzar solo.
  - **La apertura se ve** (pedido del estudio: a 0,2 s no se llegaba a ver): 0,75 s
    con una curva que arranca suave, pero **empieza apenas llega el mouse** y el
    video ya está andando adentro mientras crece. El texto no viaja: se apaga,
    cambia de lugar y vuelve (`.is-moviendo`); si viajara, la imagen le pasaría por
    encima. Para que no haya espera `tarjetaShowroom()` en `hero.ts` **baja el video antes** (1,1 MB,
    `data-src`), cuando la página ya cargó y el navegador está libre, y agranda
    el `sizes` de la foto. ⚠ Sólo donde la tarjeta se expande: un teléfono o una
    tablet no bajan nada (lo cuida `movil.test.mjs`). Con menos movimiento o
    ahorro de datos queda la foto.
  - ⚠ Al hacer click queda fija (`.is-fija`, sin transición) hasta que se cierra
    el showroom (`e21:showroom-cerrado`): el marco mide la vista previa en ese
    instante y vuelve a ella. Por eso no lleva `data-magnet`.
  - El video es `src/assets/showroom/<slug>-previa.mp4` y lo graba
    `node scripts/showroom/grabar-vista-previa.mjs` (a mano, en una Mac) con el
    modo de grabación del showroom completo y un guion propio (`GUION`, en ese
    archivo: cámaras, tiempos y por qué unidades pasa el cursor).
- **Con el dedo: el primer toque ELIGE la obra (cambia la foto) y el segundo
  entra a su ficha** (2026-12-28, pedido del estudio). La obra que ya está en
  pantalla —elegida o porque llegó el avance solo— entra con un toque; si llegó
  hace menos de 0,7 s, ese toque sólo la elige.
  - ⚠ **"Ya estaba activa" se decide en `pointerdown`, no en `click`**: después
    de un toque el navegador inventa `mouseenter` y `focus` antes del `click`,
    y para entonces la obra tocada ya figura como activa. Por lo mismo el hover
    y las pausas se escuchan con eventos de puntero (`pointerType === 'mouse'`)
    y el foco sólo si es `:focus-visible`.
  - La señal es **la flecha en su aro**, que en touch reemplaza al número de la
    obra activa (`.hx-aro`); el aro se completa con el tiempo que le queda.
    Elegida a mano (`.is-elegida`) el aro queda lleno y el avance en pausa
    hasta que el hero sale de la pantalla.
  - Un click sin dedo (mouse, teclado, lector de pantalla) navega siempre.
- **Pie**: "Desplazá" con su gota, el contador `01 / 07` (rueda al
  cambiar) y "Todos los proyectos →".
  En dos columnas (≥901px) el lado derecho se corre a la izquierda del botón de
  WhatsApp (`--hx-wa-x`) y mide su mismo alto, así quedan en una línea: sin eso
  el botón le tapaba la flecha hasta ~1700px de ancho.
- **901–1150px**: la tarjeta del showroom se compacta (miniatura más chica,
  sin la flecha).
- **≤900px**: la foto va a sangre detrás de todo, la marca arriba y el índice
  abajo, sin el dato de cada obra; el pie va a la izquierda
  (abajo a la derecha está el WhatsApp, y el índice termina por encima de él:
  `--hx-wa`). Los renglones del índice miden de 31 a 46px según el alto (iban al
  alto de la letra, 23px en un teléfono chico) y los nombres apagados van al 56%
  de papel, no al 34%: sin hover no hay con qué encenderlos.
  - ⚠ **Las medidas verticales van en `svh` (`--alto`), no en `vh`**: en un
    iPhone `vh` cuenta la pantalla sin las barras de Safari.
  - La entrada al showroom se compacta en ≤720px de alto y se esconde recién
    en <640: un iPhone común con las barras de Safari mide ~660 y con el corte
    viejo (720) no la veía nunca.
- **Teléfono acostado** (`landscape` y ≤500px de alto, cualquier ancho): marca e
  índice lado a lado, sin la tarjeta del showroom, y el hero entra entero.

### Quiénes somos — presentación (`#nosotros`)
`src/components/sections/Presentacion.astro` + `src/styles/presentacion.css`.
Es la primera sección después del hero: responde **qué es** Estudio 21 antes de que
"Cómo operamos" explique el modelo de negocio. Esa división es la que evita que las
dos secciones se pisen — **identidad acá, modelo allá**.
- **Columna gráfica a la izquierda / texto a la derecha** (`.pres-grid`, 0.92fr 1fr).
  El grid va con el `align-items: stretch` por defecto **a propósito**: así el hueco
  gráfico toma exactamente el alto que marca el texto y el bloque queda parejo sin
  fijar una proporción a mano (medido: 448px y 448px). No poner `align-items: start`.
- **La columna gráfica es una maqueta de obra** (Chaná I, Terrazas de Cajal o
  Terrazas de Italia, con flechas al pie para pasar de una a otra), que se dibuja con el scroll y se gira arrastrándola (`Axonometria.astro`, ver la sección siguiente). Va **suelta
  sobre el papel de la página**: `.pres-visual` no lleva fondo, filete ni marcas de
  registro; abajo lleva sólo la leyenda de la obra. Al
  principio fue una lámina `--paper-2` con filete y un pie ("Axonometría seccionada ·
  Vivienda tipo"), pero ese recuadro claro contrastaba de más con el fondo y se sacó
  (decisión del 2026-09-15). Tampoco lleva `.reveal`: la animación del dibujo ya hace
  la entrada.
- **La axonometría sólo se ve con las dos columnas.** En ≤900px, donde el grid pasa a
  una columna, quedaría arriba del texto y bajando del hero se pasaría primero por el
  dibujo: ahí `.pres-visual` va con `display:none` y del hero se entra directo al
  texto (decisión del 2026-09-15). El SVG igual viaja en el HTML.
- **Título: "Estudio 21"** (sin "Arquitectos" — así no repite el lockup del logo del
  navbar), con eyebrow "Quiénes somos".
- **Los tres párrafos bajan de intensidad** (el primero en `--ink-soft`, los otros dos
  en `--concrete`). El copy **se reescribió entero** (2026-11-11): era el texto del
  WordPress viejo tal cual, que presentaba a Estudio 21 como un estudio de
  arquitectura que trabaja "en colaboración con nuestros clientes" —o sea, un
  estudio de servicios—, declaraba obra "residencial, comercial e industrial"
  (de industrial no hay ninguna) y no traía un solo dato verificable.
  - ⚠ **EL ESTUDIO TRABAJA DE DOS MANERAS, Y LAS DOS VAN EN EL COPY.** (a) Origina
    sus propios desarrollos: consigue el terreno o la propiedad a reciclar, dibuja
    el proyecto, lo arma como negocio y después sale a buscar a los inversores que
    lo financian — **es la modalidad más frecuente**. (b) Toma encargos de terceros
    que ya tienen el inmueble y contratan al estudio para proyectar y dirigir la
    obra (Patios del Regimiento y Sushi WOK, confirmados por el estudio). Ningún
    texto del sitio puede negar la segunda ni presentarla como el modelo central.
    El lead de "Cómo operamos" **afirmaba** *"Estudio 21 no trabaja a honorarios
    para terceros"*, que además de ser falso le cerraba la puerta a quien llega con
    su propio terreno; hoy abre con la originación y cierra con *"Cuando el inmueble
    es de un tercero, asumimos el mismo recorrido para él"*, que deja válidas las
    cuatro fases de abajo (describen la modalidad (a)).
  - **La división de trabajo entre las dos secciones se mantiene**: acá va la
    identidad —qué es el estudio y cómo llega a cada obra—, y en "Cómo operamos"
    el modelo paso a paso. El segundo párrafo nombra las dos modalidades sin
    explicar el mecanismo, que es trabajo de la otra sección.
  - **El texto dice lo que las cifras no pueden.** Abajo ya están +10 años, +15
    proyectos y 06 profesionales: repetir esos números gasta renglones.
  - **Sin atenuantes.** Se descartaron "la mayoría de las veces" y "la mayoría de
    nuestros proyectos" (decisión del estudio): la jerarquía entre las dos
    modalidades la da **el orden de las frases** —primero la propia, después
    "También…"—, no un adverbio que suena a que el estudio se está midiendo. Por la
    misma razón el segundo párrafo arranca directo con los verbos, sin frase que lo
    presente: se probaron cinco arranques ("Originamos nuestros desarrollos",
    "Desarrollamos por cuenta propia", "Tomamos la iniciativa"…) y ganó no poner
    ninguno. Y el remate es **"respondemos por el proyecto y por la obra"**, no
    "son nuestras": al inversor le importa quién se hace cargo, no de quién es.
  - **El lead de "Nuestro equipo" (`Estudio.astro`) se corrigió en la misma
    tanda** (2026-11-11): era la última frase del sitio que presentaba al
    estudio como proveedor de servicios ("foco en las necesidades de nuestros
    clientes"). Conserva el molde de siempre —"Nuestro equipo está formado
    por… que comparten un mismo objetivo: …"— porque el registro cálido de esa
    sección es deliberado; lo que cambió es el final, que ahora habla de la
    obra: "que cada obra llegue a término con la calidad con la que fue
    pensada". ⚠ **No cerrarlo con "espacios que mejoren la vida de quienes los
    habitan"**, por tentador que suene: es casi textual el remate del tercer
    párrafo de "Quiénes somos" y quedarían dos secciones de la misma página
    terminando igual.
- **Cierra con las cifras de trayectoria** (`.pres-cifras`, +10 / +15 / 06) como banda
  horizontal de 3 columnas bajo una línea `--ink`, igual que la grilla de fases. La
  primera celda va sin `padding-left` para que el número alinee con el borde del
  contenido. Marcado `<dl>` con `<dt>` (etiqueta) antes de `<dd>` (cifra) para que el
  lector de pantalla lea "Años de trayectoria: +10", y `column-reverse` para que en
  pantalla mande la cifra. **Ojo con `justify-content: flex-end`**: en `column-reverse`
  el eje va de abajo hacia arriba, así que eso apila contra el borde superior — sin
  eso, una etiqueta que parte en dos líneas (pasa en mobile) empuja su cifra hacia
  abajo y los tres números quedan a distinta altura. Las columnas son
  **`minmax(min-content, 1fr)`** y la última va sin `padding-right` (simétrica a la
  primera): "PROFESIONALES" no se puede partir y en 320px se salía de su celda y
  ensanchaba el documento 13px. En ≤400px el tracking de las etiquetas baja a .04em
  y el aire entre celdas a .45rem; el cuerpo no baja del escalón fino.
- **Las cifras cuentan desde cero como un contador mecánico** la primera vez que la
  banda entra en pantalla (`IntersectionObserver` al 50%, script de
  `Presentacion.astro`). Cada dígito es una **rueda**: una tira 0…9 más un 0 final
  (para pasar de 9 a 0 sin salto) detrás de una ventana de `--alto`. La de las
  unidades gira y la de las decenas avanza **recién mientras las unidades pasan de 9
  a 0**, como un cuentakilómetros (`posicion()`). 1,9 s con salida cuártica y 140 ms
  de desfase entre cifras.
  - La CSS deja cada tira en su dígito final (`--p`): **sin JS o con reduced-motion se
    ven los valores directo**. El valor real va en `.sr-only` para los lectores de
    pantalla; las ruedas son `aria-hidden` y `user-select:none`.
  - `--alto` es **0,9em = el line-height que tenía la cifra**, así la banda mide lo
    mismo que con texto plano. Medido: a los dígitos les sobran ~2,8px arriba y abajo
    de la ventana, no se cortan.
  - Se respeta la cantidad de dígitos del valor ("06" conserva el cero, "+10" cuenta
    +00…+10). Los números de Space Grotesk son tabulares (22,85px todos, medido):
    ninguna cifra cambia de ancho mientras rueda.
  - ⚠ El script escribe el `transform` **inline en cada tira**, no `--p`: un custom
    property se hereda a las 11 celdas de la tira y las invalidaría en cada cuadro.
  - La banda queda muy por debajo del hero, así que el salto del valor final a cero
    al armarse (al cargar) no se ve.

### Axonometría de "Quiénes somos" — las maquetas que giran (Chaná I, Terrazas de Cajal y Terrazas de Italia)
`src/components/Axonometria.astro` + `src/styles/axonometria.css`; las escenas viven
en `src/lib/axonometria/`.

**Hoy la columna muestra la MAQUETA de Chaná I** (2026-12-11, decisión del
estudio), no la "vivienda tipo": el estudio quería que la sección mostrara obra
propia y no un dibujo genérico. La escena es `chana-i.ts`, armada con las plantas
del proyecto (PB, tipo, N3, azotea) y la lista de vanos del JSON del showroom.

**Desde el 2026-12-14 hay TRES maquetas y se pasa de una a otra con flechas**
(en este orden: Chaná I, Terrazas de Cajal, Terrazas de Italia):
al pie, el nombre de la obra entre una flecha "←" y una "→" (`.btn--ghost
.btn--sm` cuadrados, `.axo-paso`, sin el filete en reposo: lo recuperan en
hover y con el foco). Recorren las obras **en ciclo**: después de
la última viene la primera y antes de la primera, la última. Chaná I es la que
se ve al llegar. ⚠ **No vuelve un selector con un botón por obra** ni la línea
`estado · barrio · año` en la leyenda: el estudio los pidió fuera (2026-12-14,
quería los textos mínimos, sólo el nombre para identificar la obra).
⚠ **Todas llegan con el frente hacia el MISMO lado** (2026-12-14, pedido del
estudio): en el giro 0 la fachada principal mira abajo a la izquierda, al
"sur" del motor (`A0` de cada escena es el ángulo que la pone ahí). Así, al
pasar de una a otra con las flechas, la obra cambia pero el punto de vista
no. En Chaná I, que está en esquina, la que va hacia ese lado es la fachada
larga. Una obra nueva tiene que llegar igual.
⚠ **El nombre es un RÓTULO de lámina, no un título**: mono chica
(`--mono-fino`), mayúsculas espaciadas y `--concrete`, como la escala y el
norte del dibujo. La sección es "Quiénes somos": la maqueta acompaña al texto,
no presenta una obra. Tampoco va "Arrastrá para girar" (pedido del estudio):
la mano del cursor (`girar`) ya lo dice.
- **Terrazas de Cajal** es `cajal.ts`, con los números del modelo 3D del
  showroom "Terrazas del Cajal 360" (que salió de las láminas PB, N1, N2–N5,
  N6, N7 y los cortes AA/BB). El frente mira al noreste; en el giro de
  partida se ven el frente y la medianera oblicua ciega, como en la aérea del
  render.
- ⚠ **Lo que no se ve no se modela**: el edificio son TRES prismas macizos
  (frente, escalón, contrafrente) con las ventanas dibujadas encima, no cinco
  niveles con tabiques. Volumen propio tiene sólo lo que asoma de las
  fachadas (losas de balcón, barandas, el marco blanco, la columna de madera,
  los equipos de aire) y la azotea (SUM, laundry, alero, terraza, torre de
  tanques, chimeneas).
- ⚠ **Cada pieza cuesta en cada cuadro del giro**, así que los tramos son tan
  largos como el motor aguanta sin avisos (barandas de ~4 m, la losa del
  contrafrente entera, pretiles de ≤ 9 m): con los tramos cortos de Chaná I
  el armado tardaba un 25% más. Verificado de a 1°, de 0 a 359: cero avisos.
  Medido en el navegador: armar ~10 ms (Chaná I 8,5) y meterlo al DOM un 27%
  más que Chaná I (774 nodos contra 558). El SVG del giro 0 son 16,5 KB gzip.
- **Terrazas de Italia** es `italia.ts`, con los números de las láminas de
  obra de albañilería (`NNZ_ALBA-01` PB/N1, `-02` N2/techos, `-03` cortes y
  fachada, en la carpeta "05 - Ignacio Nuñez 2127 / 07 - Obra" del Drive del
  estudio), leídos de los VECTORES del PDF a 1:50 —el poché gris de los muros—
  y no de la imagen; las cotas del PDF son trazos, no texto. Un lote de
  8,9 × 60 m con tres bloques uno detrás del otro, separados por patios, que
  suben de nivel hacia el fondo (PB a +0,26, +0,50 y +0,95), la unidad 007 al
  fondo y, al frente, el marco de ladrillo de las fotos: torre maciza al sur,
  pilar al norte, viga arriba y los dos balcones de vidrio adentro. Las
  coordenadas de la escena son las de la planta (`x` desde la línea de
  propiedad hacia el fondo, `y` de la medianera norte a la sur) y `M()` las
  gira 180°. En el giro de partida se ven el frente con el marco y la
  medianera norte, y el lote se aleja hacia atrás; los patios quedan del otro
  lado y aparecen al girarla. Por eso los dos núcleos entre bloques son de
  revoque con una PIEL de ladrillo de 15 cm sobre la cara del patio: con el
  ladrillo en el prisma entero, la medianera que se ve al llegar salía
  naranja.
  Tres cosas que costaron avisos y no hay que deshacer: los árboles y matas
  van lejos de todo (la caja de un grupo gira con la maqueta y crece hasta
  r·√2); el nivel 2 del bloque A va partido a la altura de la torre (entero
  armaba un ciclo con la torre y la planta baja); y la chimenea gris va
  entera de un lado del plano que separa el pilar del bloque. Cero avisos de
  a 1°, armado ~6,5 ms, el SVG del giro 0 son 13,8 KB gzip.
  Para que el dibujo quede limpio (ver "Costuras" más abajo), las medianeras
  van lisas, sin buñas, y tres alturas de los cortes están IGUALADAS a la del
  bloque vecino: la 007 (+6,15 → la del C), el núcleo (+5,78) y el pasillo
  B–C (+5,81) → la del B. A 4–15 cm no se leían como escalón sino como una
  línea doble en el borde de la medianera.
  ⚠ Como el lote es largo, el círculo que barre el giro es grande y la maqueta
  se ve más chica en la columna que las otras dos: es el precio de que entre
  en cualquier giro. Por lo mismo la escala gráfica no va en la esquina de las
  otras dos (ahí el "0" quedaba fuera del encuadre): va delante del círculo
  que barre el tablero, así la maqueta no le pasa por encima al girar.
- Las barandas de reja son un prisma de 4 cm **sin relleno** (estilo con las
  clases de cara vacías: el motor no dibuja una cara sin clase) más tres
  planchuelas; como prisma, el pintor las ordena bien en cualquier giro.
- **Cambiar de obra** corre la lámina 18px hacia el lado al que se va mientras
  se apaga (`axo-sale`, 0,22 s), saca el dibujo y la nueva entra desde el otro
  lado (`axo-entra`; `--axo-dir` dice el sentido). Entra completa
  (`axo-libre`), en el giro 0, y el nombre, su link y el `aria-label` cambian
  con el click. Las otras obras se piden apenas la lámina asoma en pantalla
  (~15 KB cada una), así las flechas no esperan a la red.
- ⚠ **El dibujo es SIEMPRE el de la obra que dice el rótulo, o ninguno**
  (2026-12-28). Antes, si el SVG de Chaná I no llegaba, quedaba el nombre
  "Chaná I" con Terrazas de Italia dibujada; si fallaba la primera carga la
  columna quedaba vacía para siempre; y yendo y volviendo antes de que llegara
  se dibujaba dos veces. Lo sostienen tres cosas de `Axonometria.astro`:
  · **un solo camino para pedir un SVG** (`traer`), que nunca se rinde:
    reintenta si falla, si se cuelga (tope de 8 s, que crece) o si lo que llegó
    no es una lámina, y un click o la vuelta de la red lo despiertan;
  · **un solo `turno`**, que sube con cada click: lo que llega con un turno
    viejo (un SVG lento, el montaje por tandas) se tira;
  · **el dibujo anterior se saca ANTES de esperar al nuevo**, y mientras tanto
    no se puede girar (`giro.soltar()` / `giro.tomar(slug)`).
  Lo cuida `tests/e2e/maquetas.test.mjs`.
- Los helpers que comparten las escenas (caras visibles, ventanas,
  hiladas, `banda`, `recortaLinea`) viven en `maqueta.ts`.
- ⚠ **`lamina.ts` no importa ninguna escena**: el navegador lo baja para
  rearmar en cada giro, y cada escena es un chunk propio (`ESCENAS` en el
  script del componente). Lo que arma un SVG en el build vive en su página de
  `src/pages/` (`maquetas/<slug>.svg.ts`, el giro 0 de cada maqueta). Cuando
  `lamina.ts` importaba escenas, el chunk del navegador las traía todas
  (5,6 KB gzip, hoy 2,2) y elegir Cajal bajaba también la escena de Chaná.
- Sumar una obra: su escena en `src/lib/axonometria/`, su página en
  `src/pages/maquetas/`, su slug en `SLUGS` (el orden de las flechas) y su
  entrada en `ESCENAS`
  (`Axonometria.astro`), y verificar cero avisos en todos los ángulos.
  **Y que salga limpia, sin líneas de más** (pedido del estudio, 2026-12-14):
  · el frente hacia el mismo lado que las demás (ver arriba);
  · partir un muro en varias piezas no deja línea (las costuras las calla el
    motor), siempre que las piezas sigan el MISMO plano y lleven el MISMO
    estilo: un muro de revoque partido en tres con `HOR` es un muro; si una de
    las tres va con otro estilo, ahí sí hay línea (es un cambio de material);
  · igualar las alturas que en los cortes difieren en pocos centímetros
    (menos de ~25 cm entre piezas vecinas): un escalón así no se lee, sólo
    deja una línea doble;
  · nada de buñas ni líneas dibujadas a mano sobre una medianera ciega;
  · un material que está sólo en una cara (el ladrillo hacia un patio) va
    como una PIEL de 15 cm con su estilo, no como el estilo del prisma entero:
    el estilo pinta TODAS las caras.
- **Aislada sobre su tablero y se GIRA 360° arrastrándola** (o con las flechas,
  de a 15°, con el foco en ella). La calle, la vereda, la cebra y el contorno de
  los linderos van dibujados **en el suelo**, sin volumen: con los vecinos en 3D
  se tapaba la mitad del edificio al darlo vuelta, y los proyectos que no están
  en esquina (Cajal, Italia) no tendrían cómo mostrarse. Se gira la GEOMETRÍA
  alrededor del centro del tablero (el mapeo `M` de `chana-i.ts`); cámara, sol
  y motor quedan quietos, como un plato giratorio bajo una lámpara fija. El
  norte gira con la maqueta; la escala gráfica no. El viewBox es fijo
  (`marco`, del círculo que barre el tablero) para que no salte al girar.
- **El SVG que viaja es el del giro 0** (`/maquetas/chana-i.svg`, ~15 KB gzip).
  El motor, `lamina.ts` y la escena (~14 KB gzip entre los cuatro chunks) se
  piden recién al apoyar el mouse encima, y
  cada ángulo se vuelve a armar en el navegador con `armarLamina({...,
  compacta:false})` — **sin recodificar las rutas** (`compactaRutas` costaba
  25 ms por cuadro; sin él el armado entero son ~14 ms). Medido: 60 fps
  arrastrando. Al tocarla queda `axo-libre`, que apaga las animaciones atadas
  al scroll (un dibujo rearmado saldría a medio trazar).
- ⚠ **Girar exige que no haya un solo aviso en NINGÚN ángulo**, no sólo en el de
  partida. Se verificó cada 5° de 0 a 355: cero. Para llegar ahí el motor ganó
  tres cosas (la vivienda tipo de entonces salía igual píxel a píxel): un separador sobre la planta de
  los prismas cuando las cajas no alcanzan (`detrasPlanta`), que devuelve "da
  igual" si el eje separador es paralelo a la mirada; contornos de pantalla del
  prisma real y no de su caja; y `sueloSombra`, que recorta las sombras contra
  el tablero (convexo, `recortarConvexo`). Las barandas largas se parten en
  paños de ≤3 m: enteras armaban ciclos del pintor al girar.
- **Debajo, sólo el rótulo con el nombre de la obra** (`.axo-pie`), que es el
  link a su ficha y sale de la ficha, no se escribe a mano; a los costados,
  las flechas.
- **El cursor tiene un estado propio, `girar`**: dos flechitas de costado, sin aro. Un disco con rótulo
  como el de las fotos tapaba lo que se gira.

**El motor** (lo que sigue vale para las tres maquetas, y para las que vengan).
Hasta el 2026-12-14 hubo además una "vivienda tipo" genérica (`casa.ts`, con
`equipamiento.ts` y `niveles.ts`, servida en `/axonometria.svg`): fue el dibujo
con el que se armó el motor y la columna la mostró hasta que llegaron las
maquetas de obra. Ninguna página la usaba y se sacó del repo junto con las
piezas y los estilos que sólo ella usaba; vive en el historial de git.

Cada maqueta **no es un archivo gráfico**: es una escena 3D (metros; en el
motor X este, Y norte, Z arriba) que se proyecta y se resuelve a un SVG plano —
en el build el giro 0, en el navegador cada giro—. Para cambiar el dibujo se
edita el modelo, no un SVG.
- **Archivos:** `motor.ts` (proyección ortogonal, ocultamiento, jerarquía de línea,
  costuras, cortes, sombras), `piezas.ts` (estilos → clases CSS, prismas, líneas,
  y los grupos que no son un prisma: árboles, matas y figuras), `maqueta.ts` (lo
  que comparten las escenas: caras visibles, ventanas, hiladas…), una escena por
  obra (`chana-i.ts`, `cajal.ts`, `italia.ts`) y `lamina.ts` (serializa todo a un
  string SVG: el reparto de la animación por etapas y el grafismo de lámina viven
  ahí, no en el `.astro`, porque el dibujo se emite como archivo aparte).
- **Ocultamiento = algoritmo del pintor.** Caras con relleno opaco (tono de papel
  según hacia dónde miran: cubierta clara, sur media, este oscura) y las aristas
  encima; lo más cercano se pinta después. El orden es topológico entre cajas cuyos
  contornos **proyectados** se pisan, y el eje que las separa dice cuál está detrás
  (la mirada avanza hacia −X, +Y y −Z: por eso `az` tiene que estar entre 0° y 90°).
  - ⚠ **Las cajas no pueden interpenetrarse**: si dos se cortan, el orden sale a ojo y
    algo se tapa mal: lo que apoya sobre otra pieza arranca justo en su cara, no
    adentro. `dibujar()`
    devuelve `avisos` (cajas que se cortan y ciclos rotos) y el componente los imprime
    en el build: **tienen que quedar en cero**.
  - ⚠ **Comparar rectángulos envolventes no alcanza.** Una losa larga en diagonal
    "pisa" medio dibujo en su rectángulo y generaba dependencias falsas → ciclos →
    piezas tapadas por la cubierta. La prueba de solapamiento es
    sobre el hexágono proyectado de cada caja (ejes separadores).
- **Jerarquía de línea automática:** arista con una sola cara visible → silueta
  (gruesa); entre dos caras visibles → arista fina; cara sobre un plano de corte →
  poché con contorno más grueso. Los grosores van en unidades del viewBox (`esc` 13 ≈
  px a tamaño desktop).
- **Costuras: dos piezas pegadas en el mismo plano son el mismo muro**
  (`tramosVisibles` en `motor.ts`, 2026-12-14). Como el pintor sólo ordena
  prismas convexos, un muro largo o una planta en L se arma con varias piezas,
  y cada una dibujaba su contorno en la unión: una línea donde en la obra no
  hay nada (en Italia, cinco verticales sobre la medianera; en los techos, la
  unión entre volúmenes de la misma altura). Ahora el motor calla el tramo de
  una arista en el que, del otro lado, su cara SIGUE en otra cara del mismo
  plano, la misma orientación y el MISMO relleno; lo que queda a la vista se
  dibuja igual. Vale para todas las escenas sin tocarlas (Cajal y Chaná I
  también se limpiaron solas).
  · Un cambio de relleno NO es costura: ladrillo contra revoque sigue llevando
    su línea. El zócalo (`base`) y las caras cortadas no entran.
  · ⚠ Sobre cada tramo callado va una **tira** de 8 cm del relleno de su cara:
    sin ella, los dos bordes suavizados de los rellenos vecinos dejan pasar el
    fondo y queda un hilo claro donde ya no hay línea. Con la tira queda una
    diferencia de 2–3 niveles de 255 en un píxel: no se ve.
  · Mientras se dibuja con el scroll, una costura entre piezas de etapas
    distintas (el nivel 2 sobre la planta baja) deja el hueco de la arista
    hasta que llega la pieza de arriba: es un instante y se acepta.
  · El índice va por orientación y distancia al plano (en cm, mirando también
    los dos vecinos), y descarta por caja antes de recortar: rearmar cuesta
    1–2 ms más por giro (Chaná I 7,2 → 9,1; Cajal 7,6 → 9,2; Italia 5,5 →
    6,4). La primera versión, con la clave de texto armada en cada consulta,
    costaba +5 ms: demasiado para un giro que se rearma en cada cuadro.
  · Medido con el giro 0 de las tres: el SVG crudo baja (menos aristas) pero
    el gzip sube ~0,8 KB por las tiras y las aristas partidas.
- **Cortes:** el motor sabe seccionar (`cortes` de la escena: regiones
  `x < X < x1 · y0 < Y < y · z0 < Z < z1`, cuyas caras salen en poché solas, con
  `poche`/`cor` por estilo). Ninguna maqueta los usa hoy (pasan `cortes: []`);
  quedó porque está tejido en la clasificación de caras y aristas. ⚠ Si se usa,
  una cara no puede quedar a medias sobre un plano de corte: se parte el lado de
  la planta con vértices colineales.
- **Sombras:** sólo al suelo (z = 0) y todas en **un único path** con `nonzero`, así
  las superposiciones no se oscurecen de más. La de un prisma convexo es la envolvente
  de sus puntos (un polígono en vez de seis: la sombra llegó a ser el path más pesado).
  Lo que no tiene que proyectar sombra lleva `sinSombra`.
- **Árboles:** copa festoneada con arcos SVG, relleno y contorno en un mismo path
  (`c-copa`) y tres trazos cortos de sombreado. Las matas chicas llevan menos lóbulos,
  más marcados y sin sombreado: a ese tamaño se leían como globos con cara.
- **Grafismo:** norte (un círculo apoyado en el suelo, o sea una elipse) y escala
  gráfica paralela al canto de la maqueta, en petróleo. Nada más: sin recuadro,
  marcas de registro ni pie (ver "Quiénes somos"). El SVG ocupa todo el hueco de la
  columna y se centra con `meet`.
- **Animación — se dibuja por etapas de obra:** tablero, linderos y calle → planta
  baja → niveles → azotea → lo que asoma (barandas, equipos) → sombras, vegetación y
  figuras. Cada path
  cae en uno de 48 tramos (`kN`, respetando el orden del pintor dentro de cada etapa):
  los trazos (`t`, con `pathLength=1`) se dibujan con `stroke-dashoffset` y los
  rellenos (`r`) entran con fundido.
  - Con scroll-driven animations (`view-timeline` en `.axo-lamina`), el tramo va de
    `cover 17%` a ~51% (`--r0`/`--rp`/`--rd`): arranca con ~3/4 de la lámina a la
    vista y termina con la lámina centrada. ⚠ No puede terminar más tarde: el
    que entra por "Nosotros" queda parado en cover ≈ 52–60%, y cuando terminaba
    en 61% veía la maqueta sin árboles, figuras ni escala. **Al subir, se
    desarma.**
  - Los números de esta animación se midieron con la vivienda tipo (814 nodos);
    las maquetas andan en el mismo orden (558 Chaná I, 774 Cajal).
  - ⚠ **La lámina se INSERTA tarde Y DE A TANDAS**, y las dos cosas son por lo
    mismo: meterla son 814 nodos, y medido con la CPU frenada 4× eso era **un
    frame de ~110 ms** que caía a los ~900 ms de cargar la home —justo cuando se
    levanta el telón del preloader y uno hace el primer scroll— y se sentía como
    un tirón. Hoy ese frame mide **~54 ms** (medido A/B intercalado, dos rondas:
    56/51 contra 117/108). Tres decisiones, que es fácil deshacer sin querer:
    · **el pedido arranca en `requestIdleCallback`**, así no compite con las
      fuentes, las fotos y el arranque del motor;
    · **el parseo lo hace el propio pedido**: la lámina se trae con
      `XMLHttpRequest` y `responseType = 'document'`, NO con `fetch`, para que
      el navegador arme el árbol a medida que llegan los bytes en vez de parsear
      los 89 KB de una cuando ya está todo (32 ms contra 50 de
      `fetch().text()` + `DOMParser`). El árbol sale fuera de la página, así que
      todavía no hay estilo ni layout que calcular;
    · **el montaje va de a 12 hijos por frame**, cuando la lámina está a dos
      pantallas. El trabajo total es el mismo, pero el navegador recalcula
      estilo una vez por frame: lo que duele no es cuánto hay sino cuánto cae
      junto. El `<style>` del SVG es el primer hijo y entra en la primera tanda
      (si entrara al final, lo anterior se pintaría sin reglas), y si la lámina
      llega a asomar antes de terminar se vuelca lo que queda de una — más vale
      un frame largo que medio dibujo a la vista.
    Además, puestos desde el principio, esos 814 nodos le suman ~1 ms de trabajo
    a cada frame del hero.
  - ⚠ **La animación va por GRUPO, no por path, y esto era lo que trancaba el
    scroll de TODA la home** — hasta el hero, a tres pantallas de distancia.
    `lamina.ts` agrupa las corridas consecutivas de un mismo tramo en 98
    `<g class="g kN">` (807 paths) y la animación vive en el `<g>`:
    `stroke-dasharray`, `stroke-dashoffset`, `fill-opacity` y `stroke-opacity`
    son propiedades SVG que **se heredan**, y como cada trazo lleva
    `pathLength="1"`, el mismo `dashoffset` los dibuja a todos por igual. Son
    **98 grupos × 2 animaciones (trazo y relleno, con tramos distintos) + 27
    individuales**, en vez de las ~800 de antes.
    - ⚠ **Ningún fundido va por `opacity`**, y no es cuestión de gusto:
      `opacity` la sabe animar el compositor, así que Chrome le arma un nodo de
      efecto propio a cada elemento animado y los recorre en cada frame de la
      página. `fill-opacity` / `stroke-opacity` no arman ninguno y pintan lo
      mismo. Los 27 que llevan relleno **y** trazo (la copa de los árboles, su
      sombreado, el círculo del norte) se funden enteros con `axo-fundido`
      —clase `rf`, animación individual— porque un dash los dibujaría mal.
    - ⚠ **Por eso ningún relleno puede declarar `fill-opacity` propia**: le
      ganaría a lo heredado del grupo y aparecería de golpe. El alfa de los
      translúcidos (vidrio, sombra, copa) va **en el color**.
    - ⚠ **Y por eso las animaciones NO se enganchan y desenganchan con una
      clase** según la lámina esté cerca o lejos, como se hacía antes
      (`.axo-cerca` + `IntersectionObserver`): enganchar 811 animaciones de una
      obliga a recalcular el estilo del documento ENTERO en un frame —medido:
      **285 ms de tarea con la CPU frenada 4×**, justo al salir del hero, que
      era exactamente el tirón que se sentía— y ese recálculo no se puede
      abaratar, porque es el cambio de estado en sí. Con los grupos y sin un
      solo `opacity` animado, tenerlas siempre puestas cuesta **0,4 ms** de
      frame en el hero: sale mucho más barato que el tirón.
    Medido con trazas de Chrome, barrido completo de la home a 1680×1050 ×2 con
    la CPU frenada 4× (A/B intercalado, dos rondas): **el frame mediano pasó de
    32,6 ms a 16,7** —o sea de ~30 a 60 fps—, el peor frame de ~410 ms a 67, y
    las tareas largas (>50 ms) de 4-5 por barrido a ninguna. Ver "Rendimiento —
    mediciones". El dibujo sale idéntico: verificado con diferencia de píxeles
    (el estado quieto, 0,000%) y comparando los 807 paths uno por uno.
    ⚠ Arrancándolo antes, casi toda la obra se dibujaba con la lámina todavía
    cortada contra el borde de abajo de la pantalla (medido en 1024×768).
  - Sin soporte: se dibuja por tiempo la primera vez que entra en pantalla (script con
    `IntersectionObserver`, clases `.axo-pendiente` / `.axo-dibujando`). Sin JS o con
    `prefers-reduced-motion`: completa desde el principio.
  - Medido: 60 fps mientras se dibuja (mediana de 16,7 ms por frame).
- **Peso y entrega:** la lámina del giro 0 son 14–17 KB de SVG con gzip, según la
  maqueta, y **no viaja en el HTML**. Se sirve como archivo propio
  —`src/pages/maquetas/<slug>.svg.ts` → `/maquetas/<slug>.svg`, que Astro
  prerenderiza en el build— y `Axonometria.astro` la trae **sólo si
  `(min-width: 901px)`**, que es donde se ve; se queda escuchando la media query por si se
  agranda la ventana. Antes iba inline y la bajaba todo el mundo: era el **55% del HTML de
  la home** y en mobile, donde la columna va `display:none`, no se veía nunca. Con el
  cambio la home pasó de **218,7 KB / 51,8 KB gzip a 98,5 KB / 23,8 KB gzip**, y lo que
  descarga un teléfono (HTML+CSS+JS) de 64,5 a 36,4 KB gzip.
  Las reglas `.kN` de los tramos viajan **dentro** del SVG, así tampoco llegan al teléfono.
  **Sin JS no hay lámina** (no hay quién la pida): ahí `html:not(.js)` en `presentacion.css`
  no reserva la columna y la sección se lee a una columna, igual que en mobile. La clase
  `js` la pone el boot inline de `BaseLayout` antes del primer paint.
  Antes de sumar detalle, medir: las texturas de líneas (hiladas, juntas) pesan poco en
  gzip pero suman nodos al DOM, y cada pieza cuesta en cada cuadro del giro.
- **Iterar el dibujo fuera de Astro:** los `.ts` importan con extensión `.ts`
  (`allowImportingTsExtensions`), así que Node 24 los corre directo. Un script que
  importe una escena (`laminaItaliaGiro(giro)` y compañía) y `armarLamina`, arme un
  HTML con el SVG + `axonometria.css` y lo capture con Chrome headless alcanza para
  iterar sin levantar el sitio; el mismo script, recorriendo los giros de a 1°,
  cuenta los `avisos`.

### Proyectos — grilla (carrusel en celular)
`src/components/sections/Proyectos.astro` + `src/styles/proyectos.css`.

**Hay UNA sola vista y es la grilla** (2026-12-08). Hasta esa fecha la sección
tenía además un **carrusel helicoidal 3D** —las cards en un cilindro que rotaba
y descendía atado al scroll— con un toggle "Recorrer en 3D ⇄ Ver todos" y, al
lado, un botón deshabilitado ("Vista nueva") que marcaba dónde iría una tercera
vista. **Se eliminó todo**: el componente, su CSS, el toggle, los dos botones y
su prueba de regresión. El motivo es doble: el recorrido se llevaba **6.084 px
de scroll — 6,8 pantallas, el 49% del alto del sitio** (medido a 1440×900), y el
estudio decidió no usarlo. Vive entero en el historial de git; **no rehacerlo
sin una decisión nueva del estudio**.

- **Grilla de 3 / 2 / 1 columnas** (`.pr-lista`), con todos los proyectos a la
  vista, en el orden editorial de `src/lib/proyectos.ts` — el mismo anillo que
  recorren las flechas Anterior / Siguiente de la ficha.
- **Filtros** (Todos / En proceso / Próximamente / Terminados): esconden las
  cards que no entran y devuelven la tira del celular a su primera card. El
  filtro queda en `data-filtro` de la sección, que es lo que anota
  `Transiciones.astro` al salir por una card. **Sin JS se ocultan** (un
  `<noscript>` al pie del componente): los maneja el script y sin él eran
  botones que no hacían nada.
- **En ≤600px la grilla es un CARRUSEL** (2026-11-12, junto con el cambio de
  orden: con Proyectos entre Quiénes somos y Cómo operamos, siete pantallas de
  cards enterraban el modelo de negocio). La lista se desliza de costado con
  `scroll-snap`; la sección pasó de 5.925 a ~910 px. Es la MISMA lista —mismos
  links, orden y filtro—: sólo cambia la disposición.
  - **La tira sangra hasta el borde** (margen negativo = `--gutter`): la primera
    card arranca alineada con el título y la siguiente **asoma ~50px** por la
    derecha, que es la señal de que hay más. Por eso la card mide 82% y no 100%,
    con techo de 340px (en un teléfono grande o acostado llegaba a 470 y se veía
    una sola, enorme). ⚠ Lo que sangra lo recorta `.pr-marco`
    (`overflow-x: clip`, no `hidden`: `hidden` crearía un contenedor de scroll),
    así no le suma ancho al documento.
  - **El dato de la card no parte en los teléfonos comunes**: la línea más larga
    ("BRAZO ORIENTAL · 2028 · 10 UNIDADES") entra entera desde 375px, con el
    tracking apenas cerrado y el relleno lateral en 1rem. En 320–360 parte, pero
    **nunca separa el número de "unidades"** (`.pr-nw`, `nowrap`): partía en
    "… · 20" / "UNIDADES".
  - **El indicador** (`.pr-desliza`) reemplaza la barra de scroll del sistema,
    que va oculta: un filete de 1px con una barra de 2px que mide lo que se ve de
    la tira y avanza con el deslizamiento, y la card actual sobre el total. Lo
    escribe `pintarDesliza()` con `--frac`/`--pos`, derivado del scroll de la
    tira sin estado propio. La card actual es la alineada al borde izquierdo, y
    al tope de la tira la última (con el snap, la última nunca llega a alinearse).
  - **Los filtros van en dos filas de dos**, de 42px: sueltos, "Terminados" caía
    solo en un segundo renglón.
  - **Filtrar devuelve la tira al principio**; y **volver de una ficha trae la
    card a la vista DENTRO de la tira** antes de centrarla en la pantalla — si
    no, quedaba fuera a la derecha y la foto que vuelve de la ficha no tenía dónde
    aterrizar. Verificado volviendo a la card 9 sin bfcache: aterriza, indicador
    en 09/10.
  - El aire del final de la tira va en un `::after` y no en `padding-inline-end`:
    en Safari viejo el relleno final de un flex con scroll no se cuenta.
- **Card en formato retrato:** la portada va en **`aspect-ratio: 6/7`** —el
  mismo que la caja de la ficha—. Motivo: las portadas reales van de 0,75 a 1,50
  y el 4/3 apaisado que había antes les recortaba entre un 25% y un 44% de la
  foto. El 6/7 es un vertical suave: las verticales entran casi enteras y las
  cuadradas pierden poco a los lados.
  ⚠ El `portadaAspecto` del frontmatter **no cambia la card**, sólo la caja de la
  ficha: la card es una celda de la retícula y tiene que medir lo mismo en las
  diez. La ficha (`.pr-meta`) crece con la card y empuja ubicación + chip de
  estado al pie (`margin-top:auto`) → los estados quedan **alineados entre
  cards** aunque el nombre ocupe dos líneas (clamp 2), y el chip abraza su texto.
  Más aire entre filas que entre columnas.
- **El renglón de datos de la card es `barrio · año · N unidades`, y una obra que
  no se cuenta en unidades pone ahí QUÉ ES** (`tipoObra` en el frontmatter;
  2026-11-11). Hoy sólo Sushi WOK, que dice "Restaurant" — sin eso su card se
  quedaba en "Carrasco · 2026" y se leía más pobre que las otras nueve. El campo
  **sólo se usa cuando no hay `unidades`**: el número manda. En la ficha técnica
  no cambia nada: ahí la celda se llama "Unidades" y la respuesta correcta sigue
  siendo "No aplica" (ver "Página de proyecto").
- **Cards limpias:** sin cartelito `E21·NN`, sin nombre gigante de fondo, sin
  grilla blueprint, y **sin marcas de registro propias**: esas
  capas las pone el fondo vivo de la home (`LivingBackground`), vistas a través
  del tinte de la **mesa** (`section.mesa`, ver "Home — secciones") — las cards
  de papel claro se despegan del fondo un punto más hondo.
- **Fallback:** el markup base es una lista semántica accesible (links
  navegables por teclado) que sirve igual sin JS. El hover de la card —se
  despega 5px y la foto hace zoom 1,04— va detrás de `@media(hover:hover)`: en
  touch el `:hover` queda pegado después del tap y la card se quedaba levantada.
  Con `prefers-reduced-motion` la card va sin transiciones.

### Cómo operamos / Equipo / Contacto
- **Cómo operamos** (`Nosotros.astro` / `nosotros.css`, ancla `/#como-operamos`):
  va **después de Proyectos** —el proceso, una vez vista la obra— y desemboca en
  Equipo: así trabajamos → éstos somos → escribinos. Sin fondo propio: va sobre el
  papel abierto, entre la mesa de Proyectos y el papel claro de Equipo, así se
  despega de las dos (ver "los tres papeles" en "Home — secciones"). Cabecera simple (eyebrow + título + lead) y los bloques de las
  cuatro fases.
  Las cifras de trayectoria **no** van acá: viven al pie de la sección de
  presentación. La etiqueta de cada bloque es **el número de la fase y su
  nombre** (`1 · Originación`, `2 · Estructura`…): el número lo pone el
  `.map` del componente, así que no se puede desfasar del orden en que están
  escritas. El prefijo `F01`–`F04` que hubo antes **no vuelve**: era un código
  interno que no le decía nada a quien lo lee; un 1, 2, 3, 4 sí, porque son
  pasos en orden.
  El numerito (`.pf-n`) va en la **display**, no en la mono petróleo del resto
  de la etiqueta —es la única cifra de la banda y tiene que leerse como cifra—,
  pero **acompaña a su etiqueta en vez de competir con ella**: `--ink-soft`
  (no `--ink`, que al lado del petróleo se leía como un número en negrita) y
  0,95rem, apenas por encima de los 12px del mono. Lleva **`line-height: 1`**:
  sin eso el renglón crece y empuja hacia abajo el título de las cuatro fases.
  Va inline, no flex, para que la línea de base caiga sola sobre la del mono.
  La línea que corona las fases va en **`--concrete`**, no en `--ink` como la de las
  cifras y la del equipo: es la única de las tres que tiene cuatro columnas colgando,
  y en tinta plena pesaba de más. **No lleva los puntitos** que tenía sobre cada
  fase (`.dot`, sacados).
- **Equipo** ("Nuestro equipo"): fotos optimizadas, `alt` con nombre + rol. Cada
  ficha muestra nombre y rol, sin ubicación. El **retrato NO va a ancho de celda**:
  se topa en **`--team-portrait`** (16,5rem ≈ 264px, token en `global.css`), así que
  mide 264×330 en vez de los ~330×410 que daba el ancho completo. A ancho de celda
  las fichas dominaban la página; topado, la celda sigue siendo la misma unidad de la
  retícula pero la ficha baja de alto (464 contra 559px) y la foto se lee como
  retrato de fichero, no como póster. El tope también ordena mobile, donde en una
  columna el retrato se iba a ~500px. **En ≤600px el equipo sigue de a DOS**
  (2026-12-06), con el retrato a ancho de celda (~155px): en una columna eran
  seis retratos grandes uno abajo del otro y unas cuatro pantallas de scroll;
  de a dos la sección mide ~870px. Las celdas pierden la sangría del lado de
  afuera, así los retratos arrancan y terminan en el borde del título. Por eso
  el `sizes` tiene dos tramos: `(max-width: 600px) calc(50vw - 33px), 264px`
  (la mitad de la página menos gutter y sangría — si cambia el padding de
  `.person` en estudio.css, cambia ese número).

  ### Equipo · encuadre de los retratos
  Las seis fotos son **recortes sobre transparencia** (PNG con alfa, 800×1000),
  de sesiones distintas. Venían con la cabeza a distinto tamaño —de 220px
  (Federico) a 324px (Lucía) de coronilla a mentón, un **47% de diferencia**— y
  la línea de los ojos repartida en 77px. Puestas en el cuadro se leían como
  seis fotos sueltas, no como un equipo.
  - Se corrige **sin tocar los archivos**, con tres números por persona en
    `equipo.ts` (`zoom`, `x`, `y`) que el componente baja como `--rz/--rx/--ry`
    y la CSS aplica como `scale() translate()` sobre el `<img>`. Es el mismo
    patrón que `portadaZoom`/`portadaFoco` en las portadas de proyecto.
  - **El `zoom` iguala el alto de la cabeza** (al mayor de los seis: con un
    objetivo menor alguno tendría que achicarse y, al ser un recorte, el torso
    se despegaría del borde de abajo dejando un busto flotando) y **`x`/`y`
    centran la cara y ponen los ojos al 38% del alto**, igual en los seis.
  - ⚠ **Los números no se ajustan a ojo.** Salen de medir coronilla, ojos y
    mentón de cada foto con el detector de rostros de macOS (Vision). Si se
    cambia una foto hay que volver a medirla: un script Swift de 60 líneas con
    `VNDetectFaceLandmarksRequest` da los tres puntos, y de ahí
    `zoom = cabezaObjetivo / cabeza`, `x = -(caraX − 0,5)`,
    `y = (0,38 − 0,5)/zoom − (ojosY − 0,5)`.
  - ⚠ **El `zoom` es un `transform`, y un transform agranda lo ya rasterizado.**
    Por eso `TeamMember` pide los anchos **multiplicados por el zoom** (topados
    en los 800px del archivo); si se piden los 264/396/528 pelados, las fotos
    más zoomeadas salen blandas. Mismo problema y misma solución que
    `coverRender` en la ficha de proyecto.
  - El **fondo del retrato es `--paper-2`**, no `--paper-deep`. Como las fotos
    son recortes, ese color ES el fondo de la foto: el deep es el gris del sitio
    para huecos y placeholders, y detrás de una persona leía frío y sucio contra
    el papel cálido de la página.
  **Hover**: el retrato se despega del papel (−6px + sombra + borde a `--ink`) y la
  foto hace zoom 1.05; el nombre y el rol acompañan la mitad (−3px). Se anima el
  **retrato**, no `.person`: la ficha es una celda del cuadro y **sus bordes son las
  líneas de la retícula** — moverla entera correría esas líneas y se rompería la
  grilla. ⚠ El hover pide **`(hover:hover) and (pointer:fine)`**, no sólo
  `hover:hover`: hay teléfonos que declaran hover (los que traen lápiz, varios
  Android), y ahí un tap dejaba el retrato agrandado y al tocar en otro lado se
  achicaba — un "zoom out" a cada toque. En touch, además, los retratos van sin
  transiciones: quietos e iguales siempre.
- **Contacto: un formulario y, al lado, los canales directos** (2026-11-11).
  Hasta ahora la sección eran tres filas y nada más: las tres sacaban al
  visitante del sitio, y no había **un solo `<form>`** en todo el código. El
  que miraba de noche desde el teléfono tenía que abrir el mail y redactar de
  cero; ahí se perdía (era el B1 de la lista de mejoras, el único crítico).
  - **Dos columnas** (`.contact-grid`, áreas `"texto form" "canales form"`): a
    la izquierda lo que la sección dice y abajo los canales; a la derecha el
    formulario, que ocupa la columna entera. **En ≤900px el orden pasa a texto
    → formulario → canales**, no al revés: en el teléfono la acción va primero
    y los canales son la alternativa para el que NO quiere llenar nada.
  - **Cuatro campos y ninguno de más**: nombre, email, qué te interesa y un
    mensaje opcional. Cada campo que se agrega es gente que abandona, y el
    mensaje va opcional justamente para que el que no quiere escribir igual
    deje el dato.
  - **Las opciones de "qué te interesa" son `radio` de verdad**, estilados como
    los chips del sitio (`.cf-chip input:checked+label`). Con botones y un
    campo oculto habría que sostener el estado con JS; así el grupo anda sin
    JavaScript, se recorre con las flechas y lo anuncia solo el lector de
    pantalla.
  - **La lámina es oscura, no de papel**: la misma tinta de la sección un
    escalón más clara y más cálida (`--panel: #26231D`, local a
    `.contact-form`). Lo que la separa del fondo son **tres cosas chicas
    sumadas** —el escalón de valor, el filete de un píxel y la sombra— más el
    grano del papel del sitio en `overlay`; con una sola de las tres habría que
    exagerarla y la caja dejaría de ser sutil. Se probó también en papel y en
    petróleo profundo; la elección fue ésta (decisión del estudio).
  - **El botón va relleno en papel, no en petróleo**: sobre la tinta el
    petróleo da 1,5:1 y desaparece (ver "Botón"). Medido con el auditor: el
    mono de la lámina pasa AA cómodo (chips 8,6:1, la nota 5,3:1).
  - **Los focos de la lámina van en `--petrol-tint`, no en petróleo
    brillante** (2026-12-03): la línea del campo enfocado, los renglones del
    mensaje y el anillo de los chips. El petróleo brillante daba 2,5:1 contra
    la lámina (WCAG 1.4.11 pide 3:1) y casi la misma luminancia que el filete
    en reposo, así que enfocar un campo no se notaba; el tinte da 12:1 y la
    línea del `input` enfocado suma un segundo píxel con `box-shadow` (no
    borde, para no correr el texto). Lo mismo para el anillo de foco de toda
    la sección y del pie (`.contact :focus-visible`, en `global.css`): el
    petróleo de siempre daba 1,9:1 contra la tinta.
  - **La lámina tiene UNA regla vertical y está medida**: en reposo, lo que
    se ve de cada campo es su línea, y las cuatro caen a la misma distancia de
    su etiqueta — 47px el filete de nombre y email, 49 el pie de los chips,
    47 el primer renglón del mensaje. Entre un campo y el siguiente, 29px.
    Dos cosas la sostienen y es fácil romperlas:
    · **el `<legend>` no recibe el `gap`** del fieldset (el navegador lo
      dibuja en el borde, fuera del flex), así que la separación de los chips
      va como `margin-top` en `.cf-chips`. Sin eso quedaban pegados al título;
    · **el mensaje lleva los renglones dibujados** —un degradé que se repite
      al alto del interlineado, con el filete en el último píxel— para que la
      primera línea no flote sobre una caja vacía. El interlineado es de
      **32px exactos**: con un valor fraccionario el degradé cae entre píxeles
      y unas líneas salen más gruesas, y a 28 las letras con descendente (la
      "p" o la "g" de "pagos") tocaban la línea. Va sin `padding` arriba —el
      degradé arranca en el borde de la caja y el texto bajaría sin las
      líneas— y con `background-attachment: local`, para que si se escribe
      más de tres renglones las líneas se desplacen con el texto.
  - **El encabezado de la lámina es sólo "Dejanos tus datos"**: tuvo a la
    derecha un rótulo mono "24 h hábiles" y se sacó (2026-11-12, decisión del
    estudio).
  - **A dónde se manda: a Web3Forms** (`formEndpoint` y `formAccessKey` en
    `src/data/site.ts`, desde el 2026-12-28). El sitio es estático (GitHub
    Pages): no hay servidor propio que reciba un POST, así que lo recibe ese
    servicio y lo reenvía a la casilla de la cuenta dueña de la clave, que es
    pública. **Los arquitectos quieren que el mail se lea como el de una
    persona**, no como el aviso de un servicio (por eso se dejó Formspree, donde
    cambiar el remitente es pago): el script pone de remitente el nombre de quien
    escribe y de asunto "Consulta por invertir", "Consulta por un proyecto" o
    "Consulta desde la web", y "Responder" le llega a su `email`. Los `name` de
    los campos (`Nombre`, `Asunto`, `Mensaje`) son los títulos que se leen en el
    mail, y ⚠ **van sin tildes**: Web3Forms los decodifica mal ("Interés" llegaba
    como "InterÃ©s"). Con `formEndpoint` en `null` el formulario no se rompe: arma el correo
    y lo abre en el cliente de mail del visitante.
  - **Sin JS se manda igual**: con servicio, el `action` es el POST de siempre
    y se ve la página de gracias del servicio; sin servicio, el `action` es un
    `mailto:` con `enctype="text/plain"`. **Con JS no se sale nunca de la
    página**: se manda por `fetch` y la respuesta se escribe en la misma
    lámina, que se reemplaza por "Listo, <nombre>. Te respondemos a <mail>…".
    Si falla, el aviso da el mail y el botón vuelve a habilitarse con los
    campos intactos. **El envío tiene un tope de 12 s** (`ESPERA_MAX_MS`,
    con `AbortController`): un servicio que no contesta dejaba "Enviando…" y
    el botón deshabilitado para siempre; pasado el tope cae en el mismo aviso
    de error.
  - **El nombre lleva `pattern`** (`.*\S.*`, escrito como
    `{String.raw`…`}` porque Astro se come la barra invertida de un atributo
    literal): con `required` solo, un nombre de puros espacios pasaba la
    validación y llegaba una consulta sin nombre.
  - **Contra el spam, un campo trampa** (`botcheck`, una casilla fuera de
    pantalla, sin tabulación ni lectura), **no un CAPTCHA**: resolver un cuadriculado de
    semáforos para mandar cuatro campos es exactamente lo que un sitio premium
    no hace, y además Web3Forms ya lo soporta. Va con `position`
    fuera de pantalla y NO con `display:none`, que algunos robots detectan.
  - El aviso de resultado se oculta con **`:empty`** y no con una clase: así la
    región viva (`role="status"`) existe desde el principio y el lector de
    pantalla anuncia el cambio apenas se le escribe el texto.
  - **El sitio no promete un plazo de respuesta**: el aviso de éxito dice "Te
    respondemos a <mail> a la brevedad" (2026-12-28, decisión del estudio; antes
    decía "dentro de las 24 horas hábiles"). No volver a poner un número.
- **Los canales directos**, debajo del texto: tres filas, en este orden — **Escribinos** (el mail real
  `estudiodearquitectos21@gmail.com`), **WhatsApp** (`099 421 576`) y **Dónde
  estamos** (la dirección del estudio). El mail va primero porque la lista es
  el ÚNICO lugar del sitio donde existe, mientras que WhatsApp además tiene su
  botón flotante en todas las páginas: el primer renglón es para lo que no
  tiene otra puerta de entrada. Las etiquetas son dos invitaciones y un nombre
  de canal; "Estudio" a secas, que es lo que decía la tercera, nombraba el
  continente y no el dato.
  El link de WhatsApp con el saludo ya escrito (`whatsappHref`, en
  `data/site.ts`) lo usan la fila y el botón flotante: con el texto en un solo
  lugar no pueden quedar con saludos distintos. Y el número vive en `site.ts`
  en **tres formas** —internacional para el JSON-LD, como se escribe acá para
  mostrarlo, y los dígitos pelados de wa.me—: si cambia, cambian las tres.
  El mail lleva un **`<wbr>` después de la arroba**: entre 900 y ~1150px, con el
  formulario al lado, la columna no le alcanza y el `overflow-wrap:anywhere`
  dejaba una "m" sola en el segundo renglón. Ahora, si parte, parte en
  "estudiodearquitectos21@ / gmail.com".

## Página de proyecto (`/proyectos/<slug>`)

`ProjectLayout.astro` + `project-page.css`, con la galería en su propio
componente (`Galeria.astro` + `galeria.css`).

Orden de la página: **título · (portada | descripción) · ficha técnica · galería**,
y al pie, sólo en los proyectos que lo tienen, la **entrada al showroom 3D**
(ver "Showroom 3D").

- **Título arriba de todo** (`.proj-head`), con el chip de estado a la derecha.
- **Portada a la izquierda, descripción al costado** (`.proj-top`). Lo que manda
  es el **ancho**, topado en 480px (`--cover-w` en `.proj-cover`,
  `grid-template-columns:max-content ...` en `.proj-top`) e **igual en las diez
  fichas**; el alto lo deriva el `aspect-ratio` de la caja. Así las diez
  comparten las dos líneas que se leen de un vistazo —dónde termina la foto y
  dónde empieza el texto— y el hueco entre columnas es siempre el mismo: medido,
  portada en x 156 de 480px de ancho, hueco de 56 y texto en x 692 de 592, en
  las diez. Una portada apaisada (`portadaAspecto`, hoy dos fichas en `1/1`)
  conserva su encuadre pero queda más **baja** (480 en vez de 560) en lugar de
  ensanchar su columna y correrle el texto. Lo que sobra va al texto, topado en
  62ch.
  ⚠ **Fue al revés hasta el 2026-12-03** (alto fijo en 560, ancho derivado): la
  banda vertical quedaba igual en las diez, pero las dos fichas cuadradas
  arrancaban el texto 80px más a la derecha y con 80px menos de columna, y al
  lado de las otras ocho se leían como otra página. Entre compartir el alto de
  la foto y compartir la línea del texto, **gana el texto**: es lo que el ojo
  sigue al bajar por la página.
  ⚠ **El ancho va ESCRITO en `.proj-cover` (`--cover-w`) y la foto va
  `position:absolute`** — las dos cosas por el mismo motivo. La columna es un
  track `max-content` y el `max-content` de una caja sin ancho propio no se mide
  igual en todos los navegadores: Chrome usa el ancho que transfiere el
  `aspect-ratio`, pero otros le suman el tamaño intrínseco del `<img>`, que en
  una imagen responsive **no es el del archivo sino el del candidato dividido
  por su densidad** — o sea el último tramo del `sizes`, que es `coverRender`.
  Ahí el track medía 840px en Villa Platero, la foto seguía midiendo 480 y
  quedaban **360px de hueco** entre la foto y el texto, con el texto aplastado
  contra el borde derecho. Pasaba en las **7 fichas cuya foto es más ancha que
  su caja** y no en las 3 verticales (Vila Rodona, Terrazas de Cajal, Sushi
  WOK) — ése era el síntoma de "algunas fichas quedan bien y otras no".
  En **≤1100px se apila** con el mismo modelo (portada centrada en
  `min(100%, 440px)`). ⚠ Ese corte es **1100 y no 900** como el resto de la
  página: ver "El cuerpo de cada proyecto" acá abajo. Apilado, **el texto se
  centra bajo la portada en una columna de 66ch**: iba a ancho completo y en una
  tablet eran ~110 caracteres por renglón, el doble de lo cómodo. En un teléfono
  66ch es más que la pantalla y no cambia nada.
- **El cuerpo de cada proyecto es un párrafo y después las características en
  viñetas** (2026-11-10). Antes eran dos párrafos de prosa: el primero decía
  dónde está la obra y el segundo enumeraba unidades, amenities, estructura y
  régimen **escritos como una oración con comas**, que es justo lo que un
  inversor no lee. Hoy el segundo párrafo es una lista (`.proj-desc ul`), con
  la etiqueta de cada línea en tinta y el dato en el gris del cuerpo.
  - **No lleva título.** Un "Características" entre el párrafo y la lista
    agregaba un escalón de lectura sin decir nada que no se viera.
  - **Sin esquema fijo, pero con lógica común**: cada proyecto usa sólo las
    etiquetas que le corresponden —Villa Platero cinco, Patios Maldonado dos—
    pero cuando dos proyectos tienen el mismo dato se llama igual y va en el
    mismo orden: Tipologías · Niveles · Espacio exterior · Cocheras · Amenities ·
    Servicios · Estructura · Régimen · Beneficios fiscales · Preexistencia.
    Sushi WOK, que es un local, usa las suyas (Programa · Estructura). Así dos
    fichas se comparan leyendo en paralelo.
  - **"Unidades" NO es una etiqueta de la lista**: el número ya está en la ficha
    técnica. La línea se llama "Tipologías" y lleva el desglose, no el total.
  - **Cada viñeta tiene que ser un dato, no una promesa** (2026-11-10). Se
    sacaron las cuatro que decían **"Gastos comunes: bajos"** (Patios del
    Regimiento, Terrazas de Cajal, Terrazas de Italia y Vila Rodona) y el
    "Terminaciones: pensadas para el uso comercial" de Sushi WOK: un inversor
    lee "bajos" y no sabe cuánto es, y la memoria del estudio tampoco da la
    cifra ni el motivo. Si alguna vez llega el número —o la razón concreta, por
    ejemplo que no hay ascensor ni portería—, la viñeta vuelve con el dato; sin
    eso, no va. Misma vara para cualquier viñeta nueva.
  - **Puntuación: la viñeta que termina en palabras cierra con punto; la que es
    sólo una cifra, no.** "Cocheras: 26, en subsuelo." lleva punto porque es una
    frase; "Cocheras: 10" no, porque es una celda de dato, como las de la ficha
    técnica. Hoy la única sin punto es la de Terrazas de Cajal.
  - **Números: palabras hasta nueve, cifras de 10 para arriba, y una sola
    familia por enumeración.** Por eso Chaná I, Villa Platero y Terrazas de
    Cajal llevan la línea de tipologías en cifras (tienen un 25, un 12, un 15) y
    Cavas de Haedo, Patios del Vitraux y Patios Maldonado en palabras (ninguna
    pasa de seis). Mezclar "cinco monoambientes" con "25 unidades" en el mismo
    renglón es lo que hay que evitar.
  - **"Dormitorios" se escribe en el primer miembro de la enumeración y en el
    último; los del medio lo eliden.** "8 unidades de un dormitorio, 12 de dos y
    4 dúplex de tres dormitorios." Terminar en "y cinco de dos" deja la frase
    colgada y se lee informal, que es como estaba hasta el 2026-11-10.
  - **El régimen se nombra siempre igual: "Ley de Vivienda Promovida N.º
    18.795"**, y los beneficios van en su propia viñeta ("exoneración de ITP, de
    IRPF/IRAE sobre los alquileres y del Impuesto al Patrimonio"), no colgados
    del régimen. Antes convivían tres redacciones distintas ("Ley de Vivienda
    Promovida", "Vivienda Promovida (ANV)" y la larga con los beneficios
    adentro) y dos fichas del mismo régimen no se podían comparar de un vistazo.
    **La viñeta de beneficios hoy la lleva sólo Vila Rodona.** A Patios del
    Vitraux (2021) se le sacó el 2026-12-29: el ITP se exonera sólo en la primera
    venta, y alquileres y Patrimonio, el año en que termina la obra y los nueve
    siguientes (Decreto 355/011), así que en una obra ya terminada promete de más.
  - ⚠ **Hay un dato que el estudio todavía no precisó**: en Patios Maldonado la
    memoria dice que "varias" unidades de planta alta son dúplex, sin decir
    cuántas, y la viñeta "Niveles" arrastra ese "parte de". Si el estudio da el
    número, se escribe.
  - ⚠ **La lista no puede pasar el alto de la portada** (560px con la caja en
    6/7; 480 en las dos cuadradas, que por eso llevan pocas viñetas). Si a un proyecto hay
    que sumarle un dato y ya no entra, se saca el de menos peso para un
    inversor antes que dejar crecer la columna; el orden de importancia es el
    de la lista de arriba, de más a menos. Medido en la ficha más larga (Villa
    Platero, 5 viñetas): a 1440 la foto mide 560 y el texto 451 —sobran 109—; a
    1101, 488 contra 418 —sobran 70, el margen más chico de las diez—. **Por eso el bloque se apila en 1100px y no en 900**:
    entre 900 y 1080 la foto baja con el ancho de la ventana (38vw de ancho)
    pero el texto, con menos columna, parte en más renglones, y a 1040 el texto
    ya mide 472 contra 461 de foto. Subir la curva de `--cover-w` no lo arregla: una
    foto más alta es también más ancha, le roba ancho al texto y el texto
    vuelve a crecer.
- **La portada va en 6/7 por defecto** (vertical suave, más ancha que un 4/5),
  igual en la mayoría de los proyectos. Las fotos reales van de 0.75 a 1.50, así
  que cada una se encuadra a mano desde el frontmatter: **`portadaFoco`** (`--pf`,
  qué parte se conserva) y **`portadaZoom`** (`--pz`, acerca desde ese mismo
  punto). Son los mismos campos que usa la card de la home → un solo ajuste
  sirve para las dos vistas. Además, **la caja entera** (no sólo el encuadre)
  hace un zoom parejo de **1.06×** sobre `--pz` (en el CSS, no en el frontmatter):
  las portadas se sentían "de catálogo", sin recortar nada, y ese acercamiento
  leve les da más presencia sin ser una decisión de encuadre por proyecto.
  Cuánto se recorta con el 6/7 (antes del 1.06× parejo): las verticales entre 7%
  y 13% (con el 4/5 anterior casi no perdían nada — el trade-off de ensanchar la
  caja), las cuadradas ~14% (ahí entra Cavas de Haedo, que desde que el estudio
  mandó la portada nueva es exactamente cuadrada).
  - **La proporción de la caja también se puede overridear por proyecto**, con
    `portadaAspecto` (ej. `"1/1"`) en el frontmatter — para cuando el 6/7 le
    recorta demasiado a una foto muy apaisada. **Hoy lo usa uno solo**: Patios
    del Regimiento (1.50 — en 6/7 perdería ~43%, cuadrada ~33%), con la caja en
    480×480: la foto se lee apaisada igual, pero la ficha entera es 80px más
    baja que una de 6/7, y como lleva tres viñetas el texto entra cómodo en ese
    alto (330px medidos contra los 480 de la foto). Lo usaba también Terrazas de
    Italia mientras su portada fue el render apaisado; desde que es una foto
    vertical volvió al 6/7. Villa Platero (1.50, ~43% en 6/7) se queda en el 6/7
    default: el edificio está centrado y el foco al centro lo toma bien.
  - ⚠ **El `widths`/`sizes` de la portada NO es el ancho de la caja.** Con
    `object-fit:cover`, el navegador escala la foto hasta que su lado más
    exigente llena la caja: como el ANCHO es fijo (`COVER_W = 480`, igual en
    todos los proyectos), una foto más ancha que su caja llena el alto y se pasa
    de ancho en la proporción `coverAr / coverBoxAr`, así que el ancho a
    rasterizar es `COVER_W × max(1, coverAr / coverBoxAr) × portadaZoom`
    (= `factorAncho`; `coverBoxAr` = el valor de `portadaAspecto` si existe, si
    no `COVER_AR_DEFAULT = 6/7`; `coverAr` = la proporción real de la foto).
    Villa Platero (1.50, caja 6/7) necesita **840px**; Patios del Regimiento
    (1.50, caja 1/1 por `portadaAspecto`) **720px** — pedir de menos deja la
    foto ligeramente blanda. Lo calcula `coverRender` en el layout.
    ⚠ `COVER_W` tiene que coincidir con el tope de `--cover-w` de `.proj-cover`
    en project-page.css, y `COVER_AR_DEFAULT` con su fallback de
    `aspect-ratio`. El zoom parejo de 1.06× es sólo CSS (`transform`), no entra
    en esta cuenta — el margen de las fuentes 2× ya lo absorbe sin que se note
    blando.
    Ese `coverRender` es sólo el ÚLTIMO tramo del `sizes` (`coverSizes`, desde
    2026-12-03): apilada (≤1100px) la caja mide `min(100%, 440px)` de ancho y la
    foto se rasteriza a ese ancho × `factorAncho`; con el gutter de 20px de los
    teléfonos, la caja es `100vw − 40px` hasta 480px; entre 1101 y 1263 manda
    `38vw` de ancho. Hasta ese día el `sizes` era `coverRender` fijo
    para toda pantalla y un teléfono bajaba el escalón de 1680. ⚠ Esos cortes
    copian los de project-page.css y global.css (gutter).
- **Ficha técnica**: banda horizontal de 5 columnas al pie del bloque, con
  `border-top` en `--ink` (marcado `<dl>` con `<dt>`/`<dd>`). La **primera celda
  va sin `padding-left`** para que su valor caiga sobre la misma línea que el
  título, la portada y el filete —lo mismo que hace `.pres-cifra:first-child` en
  la home—; en dos columnas (≤900px, teléfono incluido, con los m² solos en la
  última fila) son las celdas impares. Las **etiquetas van
  en `--ink-soft`**, no en el gris de los eyebrows: son las que dejan leer los
  valores.
  El valor tiene tres tratamientos: el dato, **"Pendiente"** (gris claro: se lee
  como el hueco que es) y **"No aplica"** (más chico y en `--concrete`, porque es
  una respuesta y no un hueco). "No aplica" se activa con **`sinUnidades: true`**
  en el frontmatter, para obras que no se cuentan en unidades — hoy sólo Sushi
  WOK, que es un local gastronómico.
- **Galería = tira de contactos + visor.** Todas las miniaturas al **mismo alto**
  (`--gal-h`) y con el **ancho que les da su proporción real** → tira horizontal
  scrolleable, sin recortar ninguna (los ratios de la galería van de 0.56 a 1.95:
  cualquier caja fija recortaría fuerte a la mitad del material).
  `--gal-h` es `clamp(150px,22vh,240px)` → ~190px en un teléfono, ~210px en un
  portátil. Antes era `clamp(112px,15vh,168px)` y daba **127px medidos contra una
  portada de 510px**: los renders, que son lo mejor que tiene la página, se leían
  como un pie de página. Si se vuelve a tocar, el techo es que siga siendo una
  tira que se recorre, no una grilla. El script
  agrega arrastrar con el mouse (umbral de 5px para no comerse el click), las
  **flechitas sobre las miniaturas de los extremos** (`.gal-arrow`, desplazan 3/4
  de lo que se ve) y los degradés de borde. Flechas y degradés sólo aparecen del
  lado donde queda algo por ver (`has-overflow` / `at-start` / `at-end`); las
  flechas usan `visibility` y no `display` para salir también del tabulado.
- **Visor**: velo de **papel translúcido + blur**, no negro — el sitio se sigue
  viendo detrás. Anterior/siguiente en un cajetín bajo la foto, **en ciclo**
  (de la última vuelve a la primera), flechas del teclado, Escape, click en el
  velo, foco atrapado mientras está abierto y precarga de las dos vecinas.
  La miniatura de la foto abierta queda marcada y se trae a la vista.
  **En touch se pasa de foto deslizando** sobre la imagen (izquierda =
  siguiente; umbral de 50px y sólo si el gesto es claramente horizontal). La
  foto lleva `touch-action: pan-y pinch-zoom`: sin eso el navegador se queda
  con el gesto y manda `pointercancel` en vez de `pointerup`.
  **Lo que se pide durante la animación miniatura ⇄ visor no se pierde**: no
  se puede arrancar una view transition encima de otra, así que el último
  pedido (Escape apenas abierto, click en otra miniatura apenas cerrado) queda
  en cola (`pendiente`) y corre apenas termina la que está en curso. Antes se
  descartaba en silencio y había que repetir la tecla o el click.
- **Sin JS sigue sirviendo**: cada miniatura es un `<a>` a la foto grande (la
  versión de 1800px que genera `getImage` en build), que es también la que
  levanta el visor. El `<img>` del visor arranca sin `src` → no se descarga
  ninguna foto grande hasta que se abre.

### Mapa de situación
`src/components/Mapa.astro` + `src/styles/mapa.css`; el dibujo lo arma
`src/lib/mapa/` (`encuadre.ts` + `lamina.ts`) y la geometría vive en
`src/data/mapa/montevideo.json`.

Va **entre la ficha técnica y la galería**, en dos columnas: el plano a la
izquierda y, centrada contra él, una cartela de tres líneas — eyebrow
"Ubicación", la dirección en display y `barrio · Montevideo`. **Nada más.**
Tuvo al pie la coordenada en grados y el crédito de las fuentes y **se
sacaron** (2026-11-06): eran dos cartelitos de letra chica que ensuciaban la
ficha. El crédito, que la licencia de OSM sí exige, pasó a una segunda línea
del **footer del sitio** (`Footer.astro`, `.foot-datos`) — si algún día se saca
el mapa, esa línea se va con él.
**No lleva título de sección**: cuelga de la ficha, cuya celda "Ubicación" dice
el barrio, y el plano es ese dato desplegado. Y va **suelto sobre el papel**,
sin recuadro ni filete, igual que la axonometría de "Quiénes somos".

- **No es una imagen ni una captura de un servicio de mapas.** Es geometría
  real proyectada y resuelta en el build: la costa es el borde sur del
  contorno del departamento (OSM), la malla son los límites de los 62 barrios
  de la Intendencia, las avenidas son las radiales, los dos bulevares y la
  rambla, y alrededor de la obra va el callejero fino (todo OSM). Un mapa de
  Google o Mapbox traería sus colores, su tipografía y sus pines, y al lado de
  la axonometría se leería como una captura pegada.
- **El barrio del proyecto NO se pinta.** Hubo una mancha en petróleo sobre el
  polígono del barrio y se sacó (2026-11-06): el límite administrativo no es
  exacto, no es lo que importa y le competía a la cruz, que es lo único que
  hay que mirar. En su lugar, alrededor de la obra se dibuja el **callejero
  fino**, que se funde con la distancia (`m-detalle` + la máscara `m-halo`):
  el único punto del plano con ese nivel de detalle es el proyecto, así que
  funciona de foco sin pintar nada.
  - ⚠ **Sólo las calles terciarias.** Con las residenciales también, a 11 km de
    ancho la trama cae tan junta que el halo se pinta como una mancha negra: a
    esa escala una calle de barrio no es una línea, es ruido. Las residenciales
    igual se guardan en el JSON (`detalle.res`) por si el encuadre se cierra
    algún día.
- **La geometría se baja A MANO** con `node scripts/bajar-mapa.mjs` y el JSON
  se commitea. El build **no toca la red**: mientras se armaba esto, Overpass
  devolvió 502 "at capacity" varias veces y dos mirrors no contestaron; un
  build en Actions no puede depender de eso. Lo bajado queda en `.cache/mapa/`
  (gitignoreada) y no se vuelve a pedir. El JSON de datos **no viaja al
  navegador**: se consume en el build y lo único que se publica es el SVG.
- **Cada proyecto tiene SU encuadre, armado alrededor de la obra**
  (`encuadre.ts`): 11 km de ancho, la misma escala en los diez — cambia el
  centro, no el zoom. Primero fue un encuadre fijo de toda la ciudad, igual en
  las diez fichas, para poder comparar proyectos; se cambió (2026-11-06)
  porque en la ficha no se compara nada: se mira una obra. Con el plano de la
  ciudad entera, un proyecto del norte —Villa Platero, en Millán— quedaba como
  una cruz chiquita arriba a la izquierda y lo que se leía era Montevideo, no
  el proyecto.
  - La obra va a un **43% del alto** (`Y_BASE`) y no en el medio: el encuadre
    toma así algo más de ciudad del lado del sur, que es donde está la costa.
    Sin eso los de La Blanqueada se quedaban a unos cientos de metros de
    mostrar la rambla.
  - **Y los de los extremos se corren todavía más, en contra de la ciudad.**
    Centrar a rajatabla funciona en Pocitos o el Cordón, rodeados de ciudad por
    los cuatro lados; en Carrasco la mitad este del plano era agua y chacras, y
    en el Prado la mitad norte era Casavalle y Las Acacias — medio dibujo
    gastado en lo que no se quiere mostrar. Moviendo la obra hacia AFUERA del
    cuadro (a la derecha si está al este, arriba si está al norte) el encuadre
    se come ese vacío y entra más ciudad. El corrimiento crece con la distancia
    a `NUCLEO` —que es Parque Batlle / Pocitos, el corazón de la zona que le
    interesa a un inversor, no el centro geométrico del departamento— hasta
    `DIST_PLENA_KM` y ahí se planta. Medido: la cruz queda siempre entre el 40%
    y el 65% del ancho y entre el 33% y el 46% del alto; ninguna en una
    esquina.
  - ⚠ **La contra es real**: a 11 km los proyectos tierra adentro ya no
    muestran la costa oceánica —están a 6 km de ella y meterla pedía el doble
    de ancho, justo lo que se sacó—. Se leen por la trama de barrios y de
    avenidas. Lo que los salva es la **bahía**, que sube bastante al norte:
    verificado que los diez encuadres tocan agua. `lamina.ts` igual tiene la
    guarda por si alguna vez entra un proyecto más al norte (sin costa no
    dibuja ni agua ni relleno de tierra, y no se rompe).
- **La cruz sale de `coords`** en el frontmatter: las diez direcciones se
  geocodificaron una vez con Nominatim (todas a nivel de número de puerta) y se
  verificaron contra los polígonos de barrio. Sin `coords` la ficha no muestra
  mapa.
- ⚠ **El barrio que se PINTA no siempre es el que dice `barrio`.** Se pinta el
  que contiene a la dirección; el rótulo de la cruz es el nombre que usa el
  estudio. Tres proyectos caen sobre un límite y la capa oficial los pone en
  otro barrio del que usa el mercado: **Terrazas de Cajal** (Tres Cruces según
  la IM), **Terrazas de Italia** (Unión) y **Villa Platero** (Paso de las
  Duranas). La mancha es geografía y el nombre es del estudio; por eso el
  barrio pintado **no se rotula** —diría una cosa y la cruz, otra— y tampoco se
  rotula un barrio vecino que se llame igual que la cruz (si no, Villa Platero
  escribía "PRADO" dos veces).
- **Peso: ~14 KB gzip de SVG inline** (de 9 en Sushi WOK a 17 en Villa Platero,
  según cuántos barrios entren) sobre una ficha que sin el mapa pesa 12,6 KB
  gzip. Va **inline y no como archivo aparte** —al revés que la
  axonometría— porque los números son otros: la axonometría son 27 KB gzip en
  la página que recibe a todo el mundo y en mobile ni se ve; el mapa es la
  mitad, va en una ficha que se abre de a una y en un teléfono se ve igual.
  Inline además lo pinta junto con la página, usa la tipografía y los tokens
  del sitio y anda sin JS. Para llegar ahí hay **tres recortes que no se pueden
  perder** (con el encuadre de la ciudad entera, que es el caso más pesado,
  eran 23,4 KB y quedaron en 14,8):
  - **La malla no se dibuja polígono por polígono.** Dos barrios vecinos
    comparten su límite: trazar los 62 polígonos dibujaba cada línea interior
    dos veces. `lindes` (en el JSON) ya viene deduplicada por segmento y cosida
    en cadenas largas.
  - **Las avenidas se cosen antes de simplificar.** OSM parte cada avenida en
    decenas de ways; llegaban como ~600 pedazos de dos puntos, y cada pedazo
    cuesta un `M x y L x y` entero. Cosidas: 1.108 tramos → 161, y
    Douglas–Peucker por fin puede trabajar (26 KB → 7,4 KB).
  - **La costa se escribe UNA vez** (`<path id="m-costa-d">` + tres `<use>`):
    recorta el rayado del agua, pinta la tierra y traza la línea. Escribirla
    dos veces costaba 10 KB. ⚠ Lleva `vector-effect` **por atributo**: dentro
    de un `<use>` los selectores CSS del documento no alcanzan al path.
  - Encima va una segunda simplificación en unidades del viewBox, con
    tolerancia por capa (`TOL` en `lamina.ts`): la costa es la línea más
    marcada del plano y la malla una trama de fondo de 0,7 px.
- **Los barrios que se rotulan salen de una lista CURADA** (`BARRIOS` en
  `lamina.ts`), y es una decisión editorial, no técnica: la ficha la mira un
  inversor, así que se nombran los barrios conocidos y los de la zona donde
  querría comprar. Montevideo tiene 62 y nombrarlos a todos apretaba el dibujo
  hasta volverlo ilegible y lo llenaba de nombres que no le dicen nada a nadie
  o que directamente no suman (Aires Puros, Castro Castellanos, Casavalle…).
  Sumar uno es agregar una línea a ese objeto. Hay además un tope de
  **`MAX_ROTULOS` (11) por plano**: con más, el dibujo deja de respirar.
  De los que quedan se dibujan los más cercanos a la obra primero, con
  **anti-colisión** (`colocar`); el que pisa a uno ya puesto se cae, y por eso
  el orden por cercanía importa: gana el que ubica.
  Tres detalles que parecen de más y no lo son:
  - **El rótulo se corre hacia adentro** si el centroide cae en la franja que
    la máscara de bordes funde, pero sólo hasta `CORRIDA_MAX` (24 px): más que
    eso el nombre ya no cae sobre su barrio. En Carrasco, que está en el borde
    de la ciudad, es la diferencia entre nombrar dos vecinos y ninguno.
  - **Si choca, se prueba apenas más arriba o más abajo** antes de descartarlo.
  - **La escala y el norte reservan su lugar de antemano** aunque se dibujen al
    final: un rótulo caía justo encima de la barra de escala.
  El ancho del texto se calcula a mano (IBM Plex Mono avanza 0,6 em por glifo)
  porque en el build no hay layout. ⚠ **`FS_REF` en `lamina.ts` y
  `.mapa .m-ref` en `mapa.css` tienen que valer lo mismo**: con ese número se
  mide el ancho de cada rótulo y se resuelve el anti-colisión en el build, así
  que si uno sube sin el otro los nombres se pisan (o se descartan de más).
  Están en 9,5px desde la tanda de legibilidad: el plano se dibuja a 560 de
  viewBox y se muestra a ~660px, así que los 8px de antes llegaban a la
  pantalla como 9,4 — verificado que con 9,5 no se cae ningún rótulo de
  ninguno de los diez planos. La **escala gráfica se adapta**: toma el
  número redondo más grande que no pase del 30% del ancho del plano, así sigue
  al encuadre si cambia.
- En **≤620px** los rótulos de referencia se ocultan y el de la cruz se agranda
  (`mapa.css`): el mapa mide ~350 px y a esa escala 8 px de viewBox caen a 5.
  Como el tamaño va en unidades del viewBox, subirlo desde la CSS lo agranda en
  pantalla sin tocar el SVG; y al no quedar rótulos chicos no hay con qué
  chocar (el anti-colisión se resolvió en el build, a 8 px).

**La ficha no lleva ninguna acción de venta** (decisión del 2026-11-04,
reafirmada el 2026-11-10): ni CTA de consulta, ni línea de contexto, ni una
frase de remate por proyecto. Se probó **dos veces** y se descartó las dos:
primero un bloque de cierre al pie con una línea propia de cada obra y botones
de WhatsApp/mail; después un botón "Quiero información sobre este proyecto" en
la cartela del mapa, que abría WhatsApp con el nombre de la obra ya escrito.
Las dos quedaron andando y las dos se sacaron: la ficha muestra la obra y nada
más. El canal de contacto en esta página sigue siendo el botón flotante de
WhatsApp, que ya está en todo el sitio. Lo único que se sumó después del
contenido es **navegación**, no venta: las flechas Anterior / Siguiente
(2026-11-06, ver abajo). ⚠ Si alguna vez se vuelve a intentar, dos cosas ya
aprendidas: el texto del botón mide ~33 caracteres y `.btn` es
`white-space: nowrap`, así que en un teléfono se sale de pantalla y estira la
columna de la cartela; y la regla que lo arregla necesita el padre delante
(`.ubic-datos .ubic-cta`), porque sola empata en especificidad con `.btn` y el
orden en que Astro junta las hojas no está garantizado.

### Anterior / Siguiente
`src/styles/proyecto-nav.css` + el `<nav class="proj-nav">` al pie de
`ProjectLayout`. Deja pasar de una obra a la otra sin volver a la home.

- **El recorrido es el de la home**, y sale de un solo lugar
  (`src/lib/proyectos.ts`: `ordenEditorial` / `vecinos`), que es de donde lo
  toma también la sección `Proyectos` de la home. Si cada uno lo calculara por
  su lado, "Siguiente" podría llevar a un proyecto distinto del que viene
  después en la home. Va **en ciclo**: después del último está el primero — el
  recorrido es un anillo. Así ninguna ficha queda con una sola flecha.
- **Dos presentaciones del mismo markup**, según el lugar que haya:
  - **Pastilla** (≥1000px de ancho, con mouse de verdad): un cuadrado de
    58×58 a media altura con la flecha sola, **apenas separado** del borde
    de la ventana (`--pn-sep`, de 10 a 16px): despegada se lee como una
    pieza apoyada sobre la página —con sus cuatro lados y su sombra— y no
    como algo que se salió por el costado.
    Al acercar el mouse **se abre hacia adentro** y aparece el nombre del
    proyecto. Es un control FLOTANTE, como el botón de WhatsApp: no vive en
    la retícula, así que puede apoyarse sobre la página y no necesita que el
    margen de `.wrap` le dé lugar. Por eso su piso no es geométrico como los
    demás del sitio: pide `hover: hover` y `pointer: fine` —sin mouse no hay
    forma de leer el nombre antes de hacer click— y 1000px para que el panel
    abierto (~280px) no se coma media pantalla.
  - **Banda al pie** en todo lo demás (touch, ventanas angostas), con el
    tratamiento de la ficha técnica: filete `--ink` arriba, hairline entre
    las dos celdas, la primera sin sangría. En ≤600px la flecha pasa arriba
    del nombre.
- **Cómo se abre la pastilla, que es casi todo el efecto** (`proyecto-nav.css`):
  - El ancho se anima con **`grid-template-columns: 0fr → 1fr`**, no con un
    `max-width`. Así crece hasta el ancho REAL del nombre: con un número fijo,
    un proyecto de nombre corto terminaba de abrir a mitad de la animación y
    el resto del tiempo era tramo muerto, que es exactamente lo que hace que
    un movimiento se sienta barato.
  - ⚠ El aire del panel va en los **renglones**, no en `.pn-texto`.
    `min-width: 0` deja que el ítem del grid baje de su contenido, pero el
    padding del ítem no entra en esa cuenta: con el padding en `.pn-texto` la
    pastilla cerrada medía 83px en vez de 60 y asomaba una franja vacía.
  - **Cerrar es más rápido que abrir** (las duraciones largas van en el estado
    `:hover`): con la misma curva lenta, el panel se siente pegajoso y parece
    perseguir al mouse.
  - El texto entra **escalonado y desde atrás del mango** (la etiqueta a los
    120 ms, el nombre a los 190), y la **cola de la flecha se estira** de 0,4
    a 1 — el mismo gesto que el panel, en chico. `transform-box: fill-box`
    para que el origen sea el extremo del trazo; escalar en X no engorda una
    línea horizontal, así que el grosor no cambia.
  - La **sombra se abre hacia adentro y casi no cae**: el panel se desplaza en
    horizontal, y una sombra con mucho desplazamiento vertical lo deja
    flotando como un globo en vez de deslizándose.
  - Abre también con **`:focus-visible`**, así que se recorre con el teclado.
- Con el visor de la galería abierto las pastillas se apagan solas
  (`body:has(.lbox:not([hidden]))`). Donde no haya `:has()` quedan detrás del
  velo, que ya las tapa: no se rompe nada.

## Showroom 3D

El **showroom interactivo de Chaná I** —el edificio modelado en 3D sobre la
manzana real, con recorrido aéreo, los pisos que se abren, las unidades y el
ciclo día/noche— vive **dentro del sitio**, en `/showroom/chana-i/`. No es un link
que se va a otro lado: es una pieza más del dominio.

Y en una pantalla que le dé lugar **no se navega**: el showroom carga en un
`<iframe>` dentro del mismo rectángulo de la lámina del pie de la ficha, y
cuando está listo la lámina crece hasta llenar la ventana, con una barra del sitio arriba que siempre tiene la salida
(`ShowroomMarco.astro`, ver "El marco" más abajo). La decisión de fondo es
esa barra: **vive FUERA del iframe**, así que pase lo que pase del otro lado
—un error de JS, una sección que no vuelve— el visitante nunca queda
encerrado. Donde el marco no entra (un teléfono) se navega como siempre, y
ahí la vuelta la pone el propio showroom.

- **Se publica desde `public/showroom/<slug>/`**, que Astro copia a `dist/` tal
  cual, sin tocar un byte. Son **13 MB**. Funciona ahí porque **todas sus rutas
  internas son relativas**, así que le da igual colgar de `/` o de
  `/Estudio-21/` — no hay que prefijarle el `base` a nada, al revés que
  cualquier link escrito a mano del sitio.
- **Es código de terceros y se trata como tal.** No se refactoriza, no se le
  pasa el formateador y no se le corren las herramientas del sitio encima; los
  únicos cambios los hace `scripts/traer-showroom.mjs`: los recortes de abajo y
  **cuatro bloques** marcados con un comentario `<!-- e21: … -->`:
  · el favicon y el apple-touch-icon apuntan a los del sitio
    (`../../favicon-48.png`, etc.), así la pestaña no cambia de icono al entrar;
  · el bloque **`e21: LA BARRA DE CRISTAL`** (`scripts/showroom/e21-barra.html`),
    que viste la barra de arriba. Ver "La barra de cristal";
  · el bloque **`e21: MODO EMBEBIDO`**, al final del `<body>`: el único punto
    de contacto con el sitio que lo embebe. Ver "El bloque embebido";
  · y, en el `<head>`, **tres líneas** de ese mismo bloque que no podían
    quedarse al final: la que pone la clase `e21-embed` y las dos reglas que
    esconden la portada y el wordmark. ⚠ La portada trae su render de noche en
    un `style="background-image:…"`, y un fondo sólo se baja si el elemento se
    dibuja: con la clase puesta recién al final, la portada se dibujaba un
    instante y el navegador se traía **288 KB que dentro del marco no se ven
    nunca** (medido: la carga pasó de 4.770 a 4.482 KB).
- **El showroom del sitio NO es el completo** (2026-12-28, pedido del estudio).
  El completo —el del artifact, que se manda por link a un interesado— tiene
  diez secciones; el del sitio tiene **Edificio** y **Unidades**, más el vuelo de
  entrada. "Unidades" es la sección "Plantas" del completo con otro nombre (por
  dentro la ruta sigue siendo `#plantas-n1`), con la lista de precios y la ficha
  de cada unidad. Se sacaron la vieja Unidades, Comparador, Amenities, Renders,
  Proyecto, Ubicación y Contacto, y con ellas las favoritas, el comparador de la
  ficha y el barrio lejano (`cityfar.json` y `orto_out.webp`, 0,5 MB que sólo se
  veían en Ubicación). Los precios de las cocheras, que estaban en una de esas
  páginas, se ven en Unidades → Subsuelo. Un link viejo a una sección que no está
  (`#amenities`, `#contacto`) cae en Edificio; `#unidades`, en Unidades.
  La ciudad de alrededor se conserva: es la que se ve detrás del edificio.
- **La copia la arma `node scripts/traer-showroom.mjs`** (a mano, no en el
  build) desde el repo `Chana-I-Showroom`, carpeta `site/`, vecino de éste en el
  disco (hoy, el `main` del 2026-12-28, commit `91f9615`). Copia sólo lo que se
  usa, saca las secciones y pega los bloques `e21:`, que viven en
  `scripts/showroom/`. Para traer una versión nueva: correrlo, copiar el render
  del atardecer que use (`img/r/hero-dia*.webp`) a
  `src/assets/showroom/chana-i.webp`, regrabar la vista previa del hero (ver
  "Hero"), buildear y correr `tests/e2e/showroom.test.mjs`.
  ⚠ **La copia de `public/showroom/` no se edita a mano**: se pisa entera.
  ⚠ Cada recorte exige encontrar su texto UNA vez; si el completo cambió justo
  ahí, el script corta sin escribir nada y hay que ajustar ese recorte.
  ⚠ **No sacarlo del artifact publicado**: viene envuelto en un `<html>` de más
  de la plataforma, y el import map puede quedar fuera de lugar.
- ⚠ **Las herramientas del build saltean esa carpeta, por nombre.** Hay dos
  listas `SIN_TOCAR = ['showroom']`, con el mismo motivo y por separado:
  · `scripts/lib/minificar-inline.mjs` — la integración `e21:minificar-inline`
    reescribe los `<script is:inline>` de cada HTML de `dist/`, y sobre el
    showroom fallaba: su import map es JSON (no JS) y sus módulos usan
    `await` de nivel superior, que no entra en el target `es2020`;
  · `tests/build/enlaces.test.mjs` y `tests/build/seo.test.mjs` — recorren las
    páginas de `dist/` con un lector por regex, y el showroom resuelve sus
    plantillas en el navegador: el HTML publicado lleva `href="#u-${u.id}"` y
    `src="img/u/${u.img}.webp"`, que un lector por regex toma por enlaces rotos.
  Y `tsconfig.json` lo excluye (`"exclude": ["dist", "public/showroom"]`): sin
  eso `astro check` type-chequea el three.js vendorizado — 76 archivos y 42
  avisos que no son del sitio.

### La entrada — `ShowroomEntrada.astro`
Una **lámina de tinta al pie de la ficha, después de la galería**: el visitante
ya vio las fotos y recién ahí se le ofrece entrar a caminarlo. Toda la lámina es
el link (una puerta, no un botón con una foto al lado); el `.btn` de adentro es
un `<span>` —afordancia, no control— así que hay un solo destino y una sola
parada de tabulación.

⚠ **El click no lo atiende este componente, sino `ShowroomMarco.astro`**, que
es el dueño único de lo que pasa al tocarla —abrir el marco, o navegar con el
telón—. La lámina es y sigue siendo un `<a href>` de verdad: sin JS navega
como cualquier link y el showroom es una página entera. Si el click estuviera
repartido en dos scripts, los dos tendrían que ponerse de acuerdo sobre cuál
manda.

- ⚠ **No es un CTA de venta**, y por eso no contradice la decisión de que la
  ficha no lleva ninguno (2026-11-04, reafirmada el 2026-11-10). Es
  **navegación**, como las flechas Anterior / Siguiente: lleva a otra pieza del
  sitio. No dice "consultá" ni "quiero información" — dice qué hay del otro lado.
  El índice (`Recorrido aéreo · Edificio · Unidades`) son las secciones
  REALES del showroom: eso es lo que convierte un botón en una puerta. Si
  cambian allá, cambian acá.
- **Se activa por proyecto con `showroom: true` en el frontmatter**, y hacen
  falta **las dos cosas**: la carpeta `public/showroom/<slug>/` y una portada en
  `src/assets/showroom/<slug>.*` (misma convención de carpetas que el resto,
  `getPortadaShowroom` en `lib/images.ts`). Sin la foto el componente no se
  monta. Hoy sólo la tiene Chaná I.
- **La portada es el render del atardecer del propio showroom**
  (`img/r/hero-dia2.webp`, copiado a `src/assets/showroom/chana-i.webp`): la
  imagen de la lámina es literalmente lo que se ve del otro lado. Queda en WebP
  —`optimizar-fotos.mjs` la saltea— porque el AVIF salía más pesado (ver la
  regla `MIN_AHORRO` en "Fotos").
- ⚠ **Cuando se NAVEGA al showroom no hay transición entre páginas, y eso
  está escrito.**
  Una transición entre documentos necesita el opt-in de `@view-transition` en
  LAS DOS páginas, y el showroom no es una página de Astro: no lo tiene. Sin
  decirlo, Chrome la arranca igual, del otro lado descubre que nadie la
  acompaña y la aborta — con un `InvalidStateError: … Page already revealed` en
  la consola, **en cada entrada**. Por eso `tipoDe` en `Transiciones.astro`
  reconoce `/showroom/` como `tipo: 'subsitio'` y `pageswap` le hace
  `skipTransition()`. Verificado A/B sobre el build: sin el salteo hay error,
  con él la consola queda limpia. Cualquier otro sitio que se sirva desde
  `public/` entra por la misma puerta.
- **El telón** (sólo en el camino que NAVEGA — un teléfono, o sin JS del lado
  del marco): al hacer click la página se funde a tinta antes de navegar, y
  del otro lado la portada del showroom también es de noche, así que el salto no
  se percibe como un corte sino como entrar. Es progressive enhancement puro
  —sin JS, o con `prefers-reduced-motion`, el link navega como cualquier otro—
  y lleva un salvavidas de 700 ms por si el `transitionend` no llega: nunca
  puede dejar a nadie encerrado. El `pageshow` lo saca al volver con "atrás"
  (el bfcache devuelve la página con el telón puesto).
- **El paralaje y el "suben las luces" van con scroll-driven animations**
  (`animation-timeline: view()`), la misma técnica de la axonometría: sin JS y
  sin costo de frame en el hilo principal. Donde no hay soporte —Safari y
  Firefox hoy— la lámina queda quieta y no falta nada.

Cuatro cosas que parecen detalle y no lo son:
- **`overflow: clip`, NO `hidden`.** Un elemento con `overflow:hidden` ES un
  contenedor de scroll, y entonces el `view()` del paralaje se resolvería contra
  la lámina en vez de contra la página: el efecto no corre. Mismo motivo por el
  que `.pr-marco` usa `clip`.
- **El paralaje va en `.sre-foto` y el zoom del hover en el `<img>` de adentro**,
  en dos elementos a propósito: una animación le gana a una declaración normal,
  así que en el mismo nodo el hover no se vería nunca.
- **En ≤900px la lámina se DESARMA**: banda 16/9 arriba y el texto debajo, sobre
  tinta plana. ⚠ Ahí deja de ser flex, así que `.sre-cuerpo` (un `<span>`)
  lleva `display:block`: inline, el margen lateral se aplicaba sólo al primer
  renglón y el título quedaba contra el borde. `.sre-accion` lo lleva en todos
  los anchos: sin eso su margen no corre y el botón se pega al índice. No es sólo estética — con la foto de fondo a pantalla angosta la
  caja queda vertical, y con `object-fit:cover` una foto 16/9 adentro de una
  caja 4/5 se rasteriza a ~2,5× el ancho de la caja: un teléfono bajaba el
  escalón de 2400px para pintar 350. Apilada, el ancho de archivo es el de la
  caja.
- ⚠ **Sobre la foto la tabla invertida de la tinta NO vale.** En Contacto el
  mono va en `--concrete-soft` porque sobre tinta PLANA da 4,9:1; acá debajo hay
  una foto que aporta luz y sube el fondo, y ahí el mismo color da **3,41:1**
  (medido en el punto más claro bajo el eyebrow) — no pasa AA. Por eso el mono
  de la lámina va en papel translúcido, que sube con el fondo en vez de competir
  con él.

**Medido** con un auditor de píxeles (se captura la lámina con el bloque de
texto oculto, se toma el p95 de luminancia bajo cada caja —el peor caso
realista— y se compone encima el color rgba declarado; el método de "Verificar
legibilidad" no sirve acá, porque el fondo no es un color declarado):

| | escritorio (sobre la foto) | teléfono (tinta plana) |
|---|---|---|
| eyebrow | 5,94 | 7,72 |
| título | 9,51 | 15,54 |
| lead | 9,63 | 11,21 |
| índice | 7,58 | 7,72 |

El botón es el mismo primario invertido a papel de Contacto (15,5:1); la regla
vive en `global.css`, al lado de la de `.contact`.

### El marco — `ShowroomMarco.astro`
`src/components/ShowroomMarco.astro` + `src/styles/showroom-marco.css`. Es el
dueño de lo que pasa al tocar la lámina: abrir el showroom ahí mismo, o —donde
no entra— navegar con el telón.

- **Dónde entra: `(min-width: 760px) and (min-height: 560px)`.** El corte es
  geométrico, como los demás del sitio: el showroom trae su propia barra de
  56px y acá se le suma la del sitio, así que en una pantalla corta entre las
  dos se comen la escena; y por debajo de 760px su navegación ya colapsa en
  hamburguesa. Abajo de eso el showroom se lleva la pantalla entera, que es lo
  que necesita.
- **Dos tiempos: primero CARGA EN LA LÁMINA, después crece** (2026-12-06,
  pedido del estudio). Al tocar la lámina el marco aparece fundiéndose
  exactamente sobre ella —misma foto, mismo velo, mismo eyebrow y mismo
  título, en los mismos píxeles— y lo único que cambia es lo de abajo: la
  bajada, el índice y el botón se vuelven la barra de progreso. Recién cuando
  el showroom avisa `listo` el rectángulo crece hasta la ventana (0,9 s) y la
  foto se desvanece sobre el recorrido aéreo ya andando. Antes crecía al
  instante del click y cargaba ya a pantalla completa.
  · Si la lámina está cortada contra un borde, primero se la **trae a la
    vista** (`asomar`, scroll suave): la carga se ve ahí adentro y tiene que
    verse entera.
  · Mientras carga, el scroll de la página está bloqueado: el rectángulo no se
    puede despegar de la lámina. Escape o "atrás" cancelan, y el marco se
    funde de vuelta sobre la lámina.
- ⚠ **Por qué crece DESPUÉS de cargar, y por qué con transforms.** El
  showroom es del mismo origen, así que su iframe **comparte el hilo
  principal con la ficha**: mientras arma la escena lo bloquea en tramos de
  hasta **2,4 s** (medido con rAF desde la ficha). Cualquier animación que
  dependa del hilo principal —`clip-path`, `inset`, alto/ancho, que es lo que
  había— se trancaba ahí. Por eso:
  · se crece al estar listo, y antes de arrancar se espera a que el hilo se
    calme (`calma()`: tres frames seguidos de menos de 28 ms, o 600 ms);
  · **todo lo que se mueve es `transform` y `opacity` con la Web Animations
    API**, que corre en el compositor aunque el hilo esté tomado. El recorte
    son dos transforms que se anulan: `.sx` (`overflow: hidden`) se escala
    hasta el rectángulo visible y `.sx-lienzo` lleva la escala inversa, así
    el contenido queda siempre a tamaño real y **el iframe se maqueta una
    sola vez**, a pantalla completa. Como la inversa de una interpolación
    lineal no es lineal, la curva se muestrea en el script (`viajar`, 48
    cuadros) y entre muestra y muestra va lineal: el error queda bajo el
    medio píxel. Medido en el sitio: frames de 7 ms durante el crecimiento
    (pantalla de 144 Hz), el peor de 28.
  · Sin radio de esquina: con escala no uniforme se deformaría y obligaría a
    una máscara. Eran 2px.
- **La foto se calza con un transform, no animando su caja.** Se maqueta UNA
  vez como quedaría en pantalla completa con `cover` y una escala uniforme +
  traslado la lleva a coincidir con la de la lámina — dos `cover` de la misma
  imagen difieren justamente en eso. Tres cosas que costaron:
  · ⚠ **la caja de la foto es la imagen ENTERA**, no la ventana: un `cover`
    recorta contra la caja del `<img>`, y al achicarla hasta la lámina el
    recorte se achicaba con ella — quedaba una franja de tinta donde la lámina
    sí tenía foto;
  · se mide el **`<img>`** de la lámina y no `.sre-foto`: su rect ya trae el
    paralaje y el zoom del hover (en el instante del click la lámina está en
    hover; sin contarlo el edificio saltaba un 4,5%). Por lo mismo **no se
    vuelve a medir al crecer**: con la página inerte el puntero ya no está
    sobre la lámina y su foto pierde el zoom;
  · el `object-position` se copia del `<img>` computado, así sigue al de la
    lámina en cualquier ancho.
  El velo y el apagón también se clonan, con la opacidad que tienen en ese
  instante y sin sus animaciones de scroll. Abierto, el velo cubre la ventana
  entera (barra incluida) y no sólo la caja: así su borde viaja pegado al del
  rectángulo y no deja costura mientras se desvanece.
- ⚠ **Bloquear el scroll no puede mover la ficha**, que mientras carga queda a
  la vista alrededor de la lámina. Con `overflow: hidden` en `<html>`, el
  `overflow-x: hidden` del `<body>` deja de subir a la ventana y vuelve al
  body un contenedor de scroll propio: el navbar (sticky) se iba arriba de
  todo y el paralaje de la lámina (`view()`) se medía contra otro contenedor y
  la foto se corría 15px. Por eso `html.sx-abierto body` pasa a
  `overflow-x: clip`, que recorta igual sin crear el contenedor. Lo cubre una
  prueba.
- **La barra entra como banda de tinta.** El borde de arriba del rectángulo
  llega al de la ventana antes que la foto a la caja (que empieza 48px más
  abajo), así que la barra se ve ensancharse hasta su alto; su contenido
  aparece al final. Mientras carga, la barra no existe (`visibility: hidden`).
- ⚠ **El marco y el telón se mudan al `<body>` al arrancar**, y hacen falta las
  dos razones: son `position: fixed`, así que un `transform` o un `filter` en
  cualquier ancestro los volvería fijos respecto de ESE ancestro; y al abrir se
  duerme (`inert`) todo hijo del `<body>` que no sea el marco — naciendo dentro
  del `<article>`, el que se dormía era el `<main>` que lo CONTIENE, o sea el
  marco mismo. **No se podía clickear ni enfocar nada adentro** y los lectores
  de pantalla tampoco lo veían. Verificado con `elementFromPoint`, que sobre el
  botón de cerrar devolvía el `<body>`.
- ⚠ **El iframe NO arranca en `opacity: 0`.** Un iframe transparente puede
  quedar afuera del rasterizado, y entonces el `decode()` de las texturas del
  showroom no resuelve nunca: se queda clavado en "Cargando el barrio" al 6% y
  no entra jamás (reproducido con la ventana tapada; el salvavidas de los 30 s
  saltaba y se veía su portada). Va **opaco desde el primer frame y TAPADO por
  la capa** (`.sx-capa`: tinta + foto + velo), que es la que se desvanece al
  entrar: se ve exactamente igual y el showroom carga como si estuviera solo.
- **La barra del sitio vive FUERA del iframe**, y es la razón de fondo para
  embeber: pase lo que pase adentro, la salida está. Lleva el nombre del
  estudio, el del proyecto y dos controles —pantalla completa y cerrar—, en la
  densidad de `.btn--sm` (36px). Medido sobre la tinta plana: "Estudio 21"
  **15,5:1**, el nombre de la obra y los botones **4,9:1**, los tres a 12px
  (`--mono-dato`, el piso). El anillo de foco va en `--petrol-tint`, la misma
  excepción que hacen Contacto y el pie (el petróleo sobre tinta da 1,9:1).
- **El progreso es el REAL del showroom**, que llega por `postMessage`: no es
  una barra decorativa que corre sola — si la descarga se traba, se traba la
  barra. Va donde estaba el texto de la lámina, sobre el mismo velo (la
  posición y el relleno se copian de `.sre-cuerpo`), con el mono en papel al
  72% — el índice de la lámina, al 68% sobre ese mismo pozo, da 7,58:1. El
  eyebrow y el título son clones de los de la lámina (`aria-hidden`), por eso
  quedan quietos en su lugar. Desde que va en la lámina no se volvió a pasar
  el auditor de píxeles.
- **Cerrar destruye el iframe**, y no lo esconde: es lo que libera el contexto
  WebGL y los 13 MB de modelo — escondido, el showroom seguiría dibujando
  detrás mientras se lee la ficha. Cerrar desde adentro es el camino inverso:
  la foto vuelve a tapar la escena, **se destruye el iframe antes de encoger**
  (así el encogimiento no comparte el hilo con el motor 3D), el rectángulo
  vuelve a la lámina y se funde sobre ella. Se cierra con el botón, con Escape
  (el de adentro del iframe lo reenvía el bloque embebido) y con el "atrás"
  del navegador. Verificado que la vuelta deja la ficha igual: scroll exacto,
  nada inerte, scroll de la página liberado, foco de vuelta en la lámina.
- ⚠ **El historial hay que DESANDARLO, y son varios pasos.** El showroom
  enruta por hash y **la navegación de un iframe agrega entradas al historial
  de la página de afuera**: después de un rato adentro quedan tantas como
  secciones se visitaron. Mientras el marco está abierto eso está bien —"atrás"
  recorre sus secciones, que es su navegación—, y la última entrada, la que
  puso `abrir()`, es la que cierra el marco. Pero al cerrar a mano hay que
  deshacerlas, si no el visitante se come una tanda de pasos que no cambian
  nada en pantalla antes de salir de la ficha. Tres cosas verificadas en Chrome
  que hacen que esto sea así y no más simple:
  · atravesar una entrada que creó un iframe **no dispara `popstate`** en la
    página de afuera, así que los pasos los marca un reloj (90 ms) y no un
    evento — esperándolo, el primer paso se cuelga;
  · esas entradas **no se van al destruir el iframe**, aunque la spec diga que
    sí;
  · se frena por el **estado** (`{sx:1}`, que puso `abrir`) y no por una cuenta
    de pasos: si el visitante ya volvió unas cuantas veces por su cuenta
    mientras estaba adentro, una cuenta fija se pasaría de largo y lo sacaría
    de la ficha. El tope de 15 es la red, no el mecanismo.
  Y al arrancar se hace `history.replaceState(null, '')` si el estado viene
  marcado: una recarga con el marco abierto devuelve la marca puesta y el marco
  cerrado, y esa entrada no es nuestra.
- **Pantalla completa**, con dos salidas de emergencia: si `requestFullscreen`
  no existe (iOS no deja poner en pantalla completa nada que no sea un
  `<video>`) o si el navegador la rechaza (un webview embebido contesta
  `Permissions check failed`), el botón abre el showroom como página entera, que
  es pantalla completa de verdad. El `fullscreenchange` actualiza
  `aria-pressed`, el `aria-label` y el texto visible.
- **Tres salvavidas encadenados** para que nadie se quede mirando una barra que
  no avanza:
  · una **red corta**, para el caso que de verdad pasó: que lo que carga adentro
    NO sea el showroom. El bloque embebido avisa `hola` apenas arranca; si el
    iframe terminó de cargar y a los **4 s** nadie dijo nada, se entra a lo
    que haya — el problema a la vista es mejor que una barra clavada en 0%;
  · el bloque embebido se devuelve su propia portada a los **30 s** y avisa
    `demora`;
  · y si ni ese mensaje llega, se entra igual a los **45 s**.
- **Sin JS, o con el marco fuera de lugar, no se pierde nada**: la lámina es un
  link y el showroom es una página. Con `prefers-reduced-motion` carga igual en
  la lámina, pero al estar listo pasa a la ventana de una, y cierra de una:
  sin fundidos, crecimiento ni telón.

### La barra de cristal
`scripts/showroom/e21-barra.html` (2026-12-28, elegida por el estudio entre
tres). La franja blanca del showroom completo no existe en el del sitio: cada
control —Edificio/Unidades al centro, día/noche a la derecha y, en el celular,
la hamburguesa y el rótulo— va en su propia **cápsula de vidrio** sobre la escena.
- Entre Edificio y Unidades hay una **gota** que marca la sección en la que uno
  está y se estira hasta la otra **sólo al cambiar de sección** (pedido del
  estudio: pasar el mouse no la mueve). El hover deja un reflejo que acompaña al
  puntero y un tinte leve. Con menos movimiento salta sin estirarse.
- **Es sólo una capa**: links, rutas y la clase `on` los sigue manejando el
  showroom; el bloque los observa (`MutationObserver`) porque el módulo que los
  escribe corre después.
- ⚠ **De noche el vidrio se oscurece sólo en Edificio** (`body.night.r-edificio`):
  en Unidades la planta va siempre de día aunque `night` siga puesta.
- ⚠ `#topbar` va con `pointer-events:none` y cada cápsula lo recupera: si no, la
  franja invisible le roba el mouse a la escena. Y como la cápsula del centro va
  `absolute`, `#topR` lleva `margin-left:auto` en el escritorio.
- Contraste medido sobre la escena: 5,4:1 en el peor píxel de día, 9,5 de noche.

### El bloque embebido — el contrato
Al final del `<body>` del showroom (marcador `e21: MODO EMBEBIDO`). Dos modos,
uno solo activo por vez:

- **SUELTO** (sin `?embed`): el showroom se ve como página propia. Lo único que
  agrega es la puerta de vuelta — el rótulo de la esquina de la barra pasa a
  decir **"← ESTUDIO 21"** y lleva a `../../`, y en la portada, que no tiene
  barra, el "Estudio 21 Arquitectos" del pie pasa a ser un link.
  ⚠ **NO va un botón flotante arriba a la izquierda**, que fue el primer
  intento: ahí tapa el menú hamburguesa del showroom en el teléfono (medido: el
  botón ocupa de 10 a 140px y la hamburguesa vive de 18 a 58) y su propio
  rótulo en el escritorio. Reusando el rótulo —que ya es un `<a>` y ya es un
  recuadro de la barra— la esquina queda con una sola marca, y es la que lleva
  a casa; lo que pierde, su "volver al inicio", lo cubre "Edificio", que es el
  primer ítem del menú y va al mismo lado.
- **EMBEBIDO** (`?embed=1`): se saltea su portada (el visitante YA hizo click
  afuera, pedirle un segundo click es absurdo), se esconde su wordmark (el
  marco ya dice "Chaná I — Showroom": si no, el nombre queda dos veces), se le
  pasa al marco el progreso real de carga y se le avisa cuando Escape no lo usó
  nadie de ese lado (su visor de fotos, su estudio de sol y su ficha de
  unidad se lo quedan primero, y eso está bien).

⚠ **El marco no lee el DOM del showroom**: todo lo que necesita saber viaja por
`postMessage`, y el contrato son **cinco mensajes** — `hola` (señal de vida, lo
primero que sale), `progreso` (`f` de 0 a 1 y el texto), `listo`, `demora` y
`cerrar`. Mientras se respeten, adentro puede cambiar cualquier cosa. Del lado
del marco, cada mensaje se valida por `e.source` (que sea SU iframe) y por
`e.origin`.

### Cuánto tarda en abrir, y lo que ya se probó para acelerarlo
Medido con Chrome por CDP contra un servidor que imita a GitHub Pages (gzip y
`max-age=600`), 1440×900, abriendo el marco desde la ficha:

| | tiempo hasta "Listo" | red |
|---|---|---|
| primera vez (caché fría) | **5,7 s** | 53 pedidos, **4,48 MB** |
| segunda vez (todo en caché) | **4,3 s** | 0 KB |

(Medido con el showroom completo; el del sitio carga lo mismo para entrar y
ahorra los 0,5 MB del barrio lejano, que se pedían después.)

⚠ **Lo que tarda NO es la descarga: es el CPU del propio showroom.** Con la red
en cero sigue tardando 4,3 s, armando la escena a partir de 1 MB de JSON y
3,3 MB de texturas WebP. Son sus assets y su motor —código de terceros, no se
toca— así que ahí no hay nada que apretar desde el sitio. Lo que sí era nuestro
ya se sacó: los 288 KB de la portada que no se ve (ver los parches `e21:`).

Dos cosas que parecen la optimización obvia y están **medidas y descartadas**:
- **Adelantar el documento del showroom con `<link rel="prefetch">` al pasar el
  mouse por la lámina** —el mismo trato que el sitio les da a las fichas— **no
  sirve acá**: Chrome no reusa la caché de prefetch para la navegación de un
  *iframe*. Verificado contra el servidor con `max-age=600`: el iframe vuelve a
  bajar los 194 KB del documento igual (`transferSize` 194.728 las dos veces).
  O sea que no acelera nada y duplica la descarga.
- **Montar el iframe antes del click** (al acercarse la lámina al viewport)
  sería más rápido de verdad, y por eso mismo no va: pondría a andar un motor
  3D y 4,5 MB de descarga detrás de la ficha a todo el que baje hasta el pie,
  haya querido entrar o no.

⚠ **El showroom no carga en `npm run dev` si falta `e21:subsitios-dev`.** El
servidor de desarrollo sirve `public/` por ruta EXACTA: `/showroom/chana-i/`
daba **404** y sólo andaba escribiendo `…/index.html`. En el build no pasa
—cualquier servidor estático resuelve la carpeta— así que es un fallo que sólo
se ve donde más se mira. Y se veía feo: el marco cargaba la página de error
adentro del iframe, nadie mandaba el progreso y **la barra se quedaba en 0%
para siempre, sin un solo error en la consola**. Lo arregla la integración
(`scripts/lib/subsitios-dev.mjs`, middleware de desarrollo, no toca el build) y
lo cuida una prueba que levanta su propio `astro dev`.

**Desde el sitio se entra por la ficha de Chaná I y por la entrada del hero
de la home** (`.hx-sw` en `Hero.astro`; la pidió el estudio el 2026-12-06 — ver
"Hero"). El marco es el mismo: `ShowroomMarco` lee del disparador sólo
atributos (`[data-sre-rect]` el rectángulo desde el que crece, `[data-sre-foto]`
la foto que clona, `[data-sre-velo]`, `[data-sre-cuerpo]` dónde va el progreso,
`data-sre-chico` progreso compacto mientras la foto sea chica), así que cualquier `a[data-sre]` nuevo
entra sin tocarlo. Uno solo por página. Queda pendiente, del 2026-12-05:
- **la lámina queda demasiado al final de la ficha.** Hoy va después de la
  galería a propósito —el visitante ve los renders y recién ahí se le ofrece
  entrar—, pero el estudio la quiere más arriba. Si se sube, hay que rever qué
  pasa con la galería: las dos piezas muestran lo mismo y la que quede segunda
  pierde fuerza.

El proyecto se escribe **"Chaná I"**, con tilde (confirmado 2026-12-06), igual
que en el showroom y en su dirección (`Chaná 2033`). El slug sigue siendo
`chana-i`.

## Transiciones entre páginas

`Transiciones.astro` (en el `<head>` de todas las páginas) + `transiciones.css`.
Usa **View Transitions nativas de navegación** (`@view-transition`), no una librería:
el navegador saca una foto de la página que se va, arma la nueva y anima entre las
dos. Donde no hay soporte (Firefox hoy) o con `prefers-reduced-motion`, se navega
como siempre y no se pierde nada.

- **Fundido completo**: las páginas entrante y saliente cambian su opacidad a la
  vez durante **0,65 s**, sin `clip-path`, barridos ni desplazamientos. Ida y vuelta
  usan el mismo gesto, activado con `data-vt` en `<html>` al llegar (`pagereveal`).
  La foto viaja por separado y se asienta en **0,85 s**. El preloader
  de la primera carga de la home (el 21 que viaja al hero) va por su cuenta.
- **De una ficha a su vecina (las flechas Anterior / Siguiente) se DESLIZA la
  pantalla entera**, no hay fundido: la ficha que se va sale por un costado y
  la que llega entra desde el otro, pegadas, en **0,75 s**. "Siguiente" se va
  hacia la izquierda y trae la nueva desde la derecha; "Anterior", al revés.
  El navbar y el botón de WhatsApp tienen nombre propio, así que **no viajan**:
  la página corre por debajo y ellos quedan quietos, que es lo que lo hace
  leer como un cambio de pantalla y no como una recarga.
  Cuatro cosas de la CSS que parecen detalle y no lo son:
  - **`mix-blend-mode: normal`**, pisando el `plus-lighter` del fundido parejo.
    Ése existe para que dos capas que se funden sumen 1; acá las capas no se
    funden, se tapan — con plus-lighter el borde donde se tocan se prendía
    fuego.
  - **Las dos se mueven el 100% exacto y nada se escala.** Van pegadas como dos
    baldosas: cualquier escala, por chica que sea, abre una ranura de papel en
    la junta (a 1440px, once píxeles de costura a la vista). La profundidad
    sale de apagar apenas la que se va y de la sombra, no de un zoom.
  - **La sombra va en el borde de ataque de la que llega**: es lo que la hace
    leer como una hoja que entra POR ENCIMA.
  - Las reglas direccionales tienen **la misma especificidad** que las del
    fundido parejo, así que tienen que ir DESPUÉS en el archivo.
  La dirección la anota el link (`data-pn="ant"|"sig"`), la guarda `pageswap`
  junto con la foto y la lee `pagereveal`, que en vez de `data-vt="ida"` pone
  `data-vt="sig"` / `"ant"`. Sin ese dato —"atrás", o cualquier otro link—
  queda el fundido parejo de siempre. Entre dos fichas **no viaja ninguna
  foto**: son portadas distintas y fundir una con otra queda mal
  (`vt-sin-portada`).
- **La foto que viaja** (`proj-foto`): de la card de la home —o de la vista
  previa del menú— a la portada de la ficha, y de vuelta a su card. El CSS no puede
  saber CUÁL foto viaja: la de origen la nombra la página que se va (`pageswap`) y
  la de destino la que llega (`pagereveal`), pasándose el dato por `sessionStorage`.
  La card entera viaja aparte (`proj-card`) para que, al despegarse la foto, el
  resto de la card se desvanezca en vez de quedar como un marco vacío.
- **Volver a la card**: si la home quedó en el bfcache el navegador la devuelve
  intacta y no hace falta nada. Si se recarga, al salir se anotó la posición —y, si
  se salió por una card, CUÁL y con qué filtro— y la sección de proyectos se
  rearma con esa card a la vista, que es donde la foto tiene que aterrizar. La
  anotación va en `sessionStorage` con una clave por entrada del historial
  (`navigation.currentEntry.key`, o un id propio en `history.state` donde no hay
  Navigation API).
- **"Volver a proyectos"** en la ficha hace `history.back()` cuando la entrada
  anterior ES la home (así se aprovecha el bfcache y la foto vuelve volando); si se
  llegó de otro lado, es el link normal a `/#proyectos`.
- Dentro de la ficha, la **galería** usa la misma técnica pero en la misma página
  (`startViewTransition`): la miniatura crece hasta el visor y vuelve a su lugar al
  cerrar. Mientras dura, `<html>` lleva `vt-galeria` y el navbar/WhatsApp/portada
  sueltan su `view-transition-name` (con nombre se pintarían por encima del velo).
- Las fichas se **precargan** al apoyar el mouse en un link de proyecto
  (`speculationrules`, `prefetch` + `eagerness: moderate`). `prefetch` y NO
  `prerender`: pre-renderizar es mucho más caro y, medido en Chrome, choca con
  cualquier cambio reciente del historial y la transición se descarta.

## Interacciones globales y SEO

- **JS global** (`BaseLayout.astro`): menú móvil, sombra del header al scrollear
  (`.scrolled` / `.past-hero`), reveal-on-scroll (`IntersectionObserver`), y la capa
  inmersiva. ⚠ `.reveal` arranca en **opacidad 0** y sólo el script le pone `.in`:
  por eso `BaseLayout` lleva en el `<head>` un `<noscript><style>` que lo deja
  visible. Sin eso, navegando sin JS la home entera —títulos, textos, el
  formulario de Contacto— quedaba invisible. **Al recargar se vuelve al hero:** `history.scrollRestoration='manual'` +
  `scrollTo(0,0)` si no hay ancla (respeta `/#seccion`). **"Atrás" es la excepción**:
  ahí se vuelve a donde uno estaba (ver "Transiciones entre páginas").
- **SEO/accesibilidad:** `BaseHead` (meta únicos, canonical, OG/Twitter, JSON-LD),
  sitemap, robots.txt; skip-link, focus-visible, `alt`, y todo respeta
  `prefers-reduced-motion`. OG: la home usa `og-estudio21.jpg` (con el `base`
  delante, como cualquier archivo de `public/`; sin él, en Pages apuntaba fuera
  del sitio); cada proyecto usa
  la suya, con su nombre (ver "Marca"), y las dos declaran
  `og:image:width/height/alt` (así WhatsApp/Facebook arman la vista previa sin
  bajar la imagen para medirla).
- **Títulos y descripciones de las fichas** (2026-12-03): el título lleva el
  barrio ("Villa Platero — Prado, Montevideo · Estudio 21"), que es lo que
  alguien busca; la descripción es el **primer párrafo real del `.md`**, cortado
  en la última oración que entre en ~158 caracteres (o en una palabra, con "…";
  "Av." no cuenta como fin de oración). Antes las diez tenían la misma frase
  armada ("X: proyecto terminado de Estudio 21 en Y (año).") que no decía qué
  es cada obra. ⚠ Por eso el primer párrafo de cada proyecto es también su
  snippet en Google: conviene que diga qué es y dónde está, como hoy.
- **JSON-LD, en dos niveles y enlazado por `@id`**:
  · en todas las páginas, el estudio (`Organization` + `LocalBusiness`,
    `#estudio`: dirección, mail, teléfono, `hasMap`, `logo` = el lockup real en
    PNG) y el sitio (`WebSite`, `#sitio`). La `image` del estudio es siempre la
    de marca: antes era la og:image de la página y en cada ficha "era" la portada
    de una obra;
  · en cada ficha, la página (`WebPage`, publicada por `#estudio`) y la obra:
    `ApartmentComplex` con `numberOfAccommodationUnits` si tiene unidades, si no
    `Place` (Sushi WOK). Dirección y `geo` salen del frontmatter, las mismas del
    mapa. Antes las diez eran `Residence`, el restaurante incluido.
  · **Nada inventado**: sin código postal, coordenadas ni horarios del estudio,
    y sin m². Si un dato no está en
    `site.ts` o en el frontmatter, no va.
- **La 404 lleva `robots: noindex` y no lleva canonical** (prop `noindex` de
  `BaseLayout`), y su título es un `<h1>`. Tenía canonical a `/404/`, una URL que
  no existe.
- **En el template de un `.astro`, los comentarios van como `{/* */}`, no como
  `<!-- -->`.** Astro emite los comentarios HTML tal cual en la página
  publicada: eran 38 en la home, 2 KB gzip que bajaba cada visitante (el 7,5% del
  HTML). Adentro de `<script>` o `<style>` siguen siendo comentarios de JS/CSS.

## Marca — piezas derivadas del logo

El logo del estudio es `src/assets/marca/banner_negro.png` ("ESTUDIO 21
ARQUITECTOS", tipografía condensada, con el "21" **calado** dentro de un recuadro
sólido — no pintado de blanco, por eso funciona sobre cualquier fondo). Es la marca
institucional y **se usa tal cual en el navbar**: cambiarla es una decisión de
identidad del estudio, no algo a resolver de rebote desde el sitio.

Lo que sí está unificado a la paleta del sitio son las **piezas derivadas**, que se
generan con `node scripts/generar-marca.mjs` (pasarle una carpeta como argumento
para previsualizar sin pisar `public/`):

- **`favicon.png` / `apple-touch-icon.png`** (512×512): salen de
  `src/assets/marca/icono-21.png`, que es **el favicon histórico tal cual** (el "21"
  blanco sobre negro, con su encuadre propio). El script sólo **remapea la escala de
  grises** — negro a `--ink`, blanco a `--paper`, interpolando por luminancia para no
  perder el antialias. La composición no se toca: es el mismo icono de siempre, con
  los colores del sitio.
- **`favicon-48.png`** (48×48, 1,4 KB): el mismo icono, generado desde el artwork
  y no achicando el de 512. Es el que usa la pestaña: `BaseHead` declara los dos
  tamaños y el navegador elige el que le queda. Antes cada primera visita bajaba
  los 26 KB del de 512 para pintar 16×16.

Los iconos se guardan con `effort: 10`, que en sharp suma **una paleta de 256
colores en silencio**: ahí es exacto (dos tonos y su antialias) y los baja de 25,4
a 11,0 KB. En una imagen con degradés no lo sería.

**Las imágenes para compartir** (las que muestra WhatsApp al pegar un link) son
once, de 1200×630 (2026-12-28, pedido del estudio), y las genera
`node scripts/generar-og.mjs`, a mano (con una carpeta como argumento, para
previsualizar):
- **La de la home, `public/og-estudio21.jpg`**, es el hero: "ESTUDIO", el "21" de
  metal con su eco petróleo y "ARQUITECTURA Y DESARROLLO" en una sola columna, y a
  la derecha Chaná I al atardecer (`src/assets/showroom/chana-i.webp`).
- **Una por obra, `src/assets/compartir/<slug>.jpg`**: la marca chica arriba, el
  nombre grande en metal, el filete petróleo y "barrio, Montevideo", con la portada
  a la derecha fundida contra el negro. **Sin estado ni año**, que cambian y
  dejarían la imagen vieja. El encuadre de cada portada está elegido a mano
  (`ENCUADRES`). La ficha la toma sola (`getCompartir` en `lib/images.ts`); sin
  ella cae a la portada. El JSON-LD lleva siempre la portada, sin texto.
- ⚠ **Hay que correrlo al sumar una obra** o si cambia su portada, su nombre o su
  barrio. `tests/build/seo.test.mjs` avisa si a una ficha le falta la suya.
- **Las dibuja el Chrome instalado**, no sharp: usan las fuentes y las
  proporciones de `hero.css`, copiadas en el script. ⚠ Si cambia la marca del
  hero, cambia ahí.
- **En un chat se ven a ~300px de ancho**: nada de letra chica.
- ⚠ **Van en JPEG y por debajo de 300 KB** (el script corta si se pasa): más
  pesadas, WhatsApp puede no mostrarlas.
- ⚠ **Las redes guardan la imagen por URL.** Las de las obras llevan hash y se
  renuevan solas; si cambia la de la home, hay que cambiarle el nombre (y a
  `ogImage` en `src/data/site.ts`).
- Donde una app las recorta a un cuadrado, el texto queda cortado a la izquierda.

Las **fuentes** son `src/assets/marca/banner_negro.png` (el lockup) e
`icono-21.png` (el icono): son artwork, no se generan — si hay que rehacer una
pieza se toca el script, no el archivo de salida.

## Temas — oscuro y claro

**El sitio arranca en oscuro** y el botón del navbar (`.tema-btn`, un sol que se
vuelve luna) lo pasa al claro de siempre (2026-12-09, pedido del estudio). La
elección se guarda en `localStorage['e21-tema']`.

- **El tema vive en `data-tema` del `<html>`.** El servidor escribe `oscuro` y un
  script inline, el primero del `<head>` (`temaBoot` en `BaseLayout`), lo pisa
  con lo guardado **antes del primer paint**: no hay destello del tema
  equivocado. El `meta[name=theme-color]` lo acompaña (`#121110` / `#EAE8E2`).
- **Los tokens conservan su significado en los dos temas**: `--paper` es siempre
  el fondo de la página y `--ink` el texto. El oscuro sólo los redefine
  (`:root[data-tema="oscuro"]` en `global.css`), así que ningún componente tiene
  que saber en qué tema está. ⚠ **Por eso un color nuevo va como token, no
  escrito a mano**: un `#EAE8E2` suelto queda claro en el oscuro.
- **Las piezas que ya eran de noche siguen de noche** —el hero, Contacto, el
  pie, la lámina del showroom, su telón y su marco—: en el oscuro esas piezas
  **re-declaran la paleta clara** (`:is(.noche,.contact,footer,.sre-lamina,…)`
  en `global.css`), porque su CSS está escrito como "tinta de fondo, papel de
  letra". Contacto y el pie, además, se hunden un escalón por debajo de la
  página (`--ink: #0B0A09`) para seguir leyéndose como el pozo del final.
- **La mesa de Proyectos en el oscuro es una sombra** (`rgba(0,0,0,.26)`) en
  vez del tinte marrón, y devuelve `--concrete` a su valor del tema.
- **La axonometría tiene su paleta de noche** (al final de `axonometria.css`),
  **generada de la clara con una regla fija**, no a ojo: los rellenos bajan a
  papel oscuro conservando el orden de luces (la cubierta sigue siendo la cara
  más clara) y las líneas se dan vuelta (la más negra pasa a ser la más clara),
  así la jerarquía de línea del motor se lee igual. ⚠ Si se toca un color de la
  paleta clara, hay que regenerar la de noche.
- **El logo es tinta sobre transparente**: en el oscuro va con
  `filter: invert(.93)`. El grano del fondo vivo es un ruido blanco al 5%.
- **El cambio de tema es un círculo que se abre desde el botón**: una view
  transition de la misma página (`html.vt-tema`, `transiciones.css`) que recorta
  la página nueva con un `clip-path: circle()` centrado en el botón. Mientras
  dura, ningún elemento lleva `view-transition-name` (si no, el navbar y el
  WhatsApp saltarían por encima del círculo). Sin View Transitions o con menos
  movimiento, los colores se funden 650 ms (`html.tema-cambiando`).

## Cursor

`src/components/Cursor.astro` + `src/styles/cursor.css`, montado en todas las
páginas. **Sólo con mouse de verdad** (`(hover:hover) and (pointer:fine)`) y sin
`prefers-reduced-motion`; ahí pone `html.cur-on` y esconde el cursor del sistema.
En touch no existe.

- Un **punto** pegado al puntero, **sin aro en reposo y sin inercia**
  (2026-12-15, pedido del estudio: el aro con retraso no les gustaba). Sobre un
  link o botón el punto crece; sobre una foto u obra
  (`[data-cursor="ver"]`) se vuelve un **disco de papel con un rótulo**
  (`data-cursor-label`: "Ver obra" en las cards y la foto del hero, "Ampliar"
  en la galería). Sobre la maqueta que gira (`[data-cursor="girar"]`) queda
  dos flechitas de costado de costado: un disco taparía la maqueta.
  Sobre campos de texto, iframes y `[data-cursor="no"]` se
  esconde y vuelve el cursor del sistema — escribir con un círculo encima del
  caret es peor que no tener cursor propio.
- Sobre las piezas de noche (`.noche`, Contacto, el pie, la lámina del showroom,
  el visor) pasa a papel para no perderse.
- **Los `[data-magnet]` se dejan atraer** un poco hacia el puntero (el botón de
  tema, "Todos los proyectos"). Se escribe en la
  propiedad `translate`, no en `transform`, para no pisar el `transform` propio
  del elemento.
- Con el marco del showroom abierto (`html.sx-abierto`) se apaga: adentro del
  iframe el showroom tiene su propio puntero.
- ⚠ En el índice del hero los nombres llevan `data-cursor="link"` y no `ver`: el
  disco tapaba el nombre que uno estaba mirando.

## Botón

Primitivo único en `global.css` (`.btn`). Antes había cuatro botones escritos por
separado —la 404, los filtros de proyectos, los toggles de vista— con tres
tamaños distintos por accidente (.72 / .74 / .78rem); hoy son todos éste. **Toda
acción nueva usa `.btn`**: no escribir otro botón.

- **`.btn--primary`** (relleno petróleo) pide el click. **Una por pantalla.**
- **`.btn--ghost`** (filete) es la acción secundaria.
- **`.btn--select`** es una opción dentro de un grupo y marca la elegida con
  `[aria-pressed="true"]` (relleno tinta). La usan los filtros de proyectos.
- **`.btn--sm`** es el mismo botón en densidad de barra de herramientas (36px de
  alto en vez de 44).
- **`.btn-arrow`** es la flechita opcional que se corre en hover —el mismo gesto
  que `.crow .arrow` de Contacto—; con `--back` se corre hacia el otro lado.

Cuatro cosas que parecen detalle y no lo son:
- **El primario va en PETRÓLEO, no en tinta.** El relleno de tinta ya significaba
  "seleccionado" en los filtros, y el petróleo ya era el color de acción del sitio
  (el botón de WhatsApp). Con el CTA también en tinta, el mismo tratamiento diría
  dos cosas distintas en la misma página.
- **El estado seleccionado va en `.btn--select`, NO en `.btn[aria-pressed]`.** El
  botón de pantalla completa del marco del showroom también usa `aria-pressed`
  y se rellenaría de tinta al alternar: `aria-pressed` no significa lo mismo en
  los dos lados.
- **Sobre `.contact` el primario se invierte a papel.** El petróleo contra `--ink`
  da 1,5:1 y prácticamente desaparece; el papel da 15,5:1.
- **`.btn` es flex**, así que a ancho completo lo que alinea el texto es
  `justify-content`, no `text-align`.

## Responsive y compatibilidad

Lo que hay que respetar para que el sitio siga entrando en cualquier pantalla y
cualquier navegador. Todo esto está verificado midiendo el layout de 320px a 2560px
de ancho (y en alturas de 390 a 1440), en la home y en la ficha de proyecto.

**Los tres cortes que mandan** (no son estéticos, cada uno tiene su geometría):
- **900px** → capa inmersiva (`immersive.ts`: además pide `pointer: fine` y no
  `prefers-reduced-motion`; debajo, el `<html>` no lleva `is-immersive`). Es
  también donde el hero pasa de dos columnas a la foto a sangre con la marca
  arriba y el índice abajo, donde "Quiénes somos" pasa a una columna y donde **la
  axonometría ni siquiera se descarga** (se pide a partir de 901px,
  ver su sección).
- **760px** → navbar horizontal ⇄ menú hamburguesa (`header.css`): sale del
  ancho del wordmark + los 5 links.
- **600px** → la grilla de proyectos pasa a CARRUSEL (`proyectos.css`); es
  también donde el equipo queda de a dos. (Ojo: hay un **620px de ANCHO** en
  `mapa.css` —ahí el mapa de la ficha oculta los rótulos de referencia y
  agranda el de la cruz— y otro **620px, pero de ALTO**, en `proyecto-nav.css`.
  Comparten número por casualidad.)
- **1100px** → la ficha de proyecto apila portada y texto (`project-page.css`).
  Es geométrico y está explicado en "Página de proyecto": por debajo de eso la
  lista de características pasa el alto de la foto y las dos columnas quedan
  disparejas.
- **760px de ancho + 560px de ALTO** → piso del marco del showroom 3D
  (`ShowroomMarco.astro`). También geométrico: el showroom trae su barra de
  56px y el marco le suma la suya, y por debajo de 760px la navegación del
  showroom colapsa en hamburguesa. Debajo de eso la lámina NAVEGA, con el
  telón.
- **1000px + `hover: hover` + `pointer: fine`** → las flechas Anterior /
  Siguiente pasan de banda al pie a pastilla flotante en los bordes
  (`proyecto-nav.css`). Es el único corte del sitio que **no** es geométrico:
  la pastilla flota sobre la página (como el WhatsApp), así que no necesita
  entrar en ningún margen. Lo que pide es mouse —sin hover no hay manera de
  leer el nombre antes de hacer click— y pantalla suficiente para que el
  panel abierto no tape media ficha.

**Cosas que ya se rompieron una vez y no hay que volver a romper:**
- **Ningún elemento oculto puede quedar posicionado fuera de pantalla.** Un
  navegador táctil ensancha el viewport de layout para incluirlo aunque el `body`
  lleve `overflow-x: hidden` (el escritorio no: por eso no se ve con el mouse). Fue
  lo que pasó con el submenú de Proyectos en tablets (ver "Home — secciones"). Para
  verificarlo hay que emular **touch + `mobile: true`** y comparar
  `documentElement.scrollWidth` con el ancho: en escritorio da bien aunque esté mal.
- **La tira de proyectos del celular va envuelta en `.pr-marco`, con
  `overflow-x: clip`.** La tira sangra a propósito hasta el borde de la pantalla
  (margen negativo = el gutter) y sin ese recorte le sumaba ancho al documento.
  `clip` y no `hidden`: `hidden` convertiría el marco en contenedor de scroll.
- **Los hovers que mueven o elevan algo van detrás de `@media(hover:hover)`** (card
  de proyecto, miniatura de galería, flecha de contacto, botón de
  WhatsApp; el equipo ya lo hacía). En touch el `:hover` queda pegado después del tap
  y la card se quedaba levantada.
- **El burger mide 44×44** aunque el dibujo siga siendo de 30×24 (barras centradas +
  margen negativo que compensa). Antes el área tocable eran 24px de alto.
- **`will-change` en `.living-bg > *` sólo bajo `is-immersive`.** Sin motor promovía
  una docena de capas que no se mueven nunca — memoria de GPU regalada justo en el
  equipo que menos tiene. La regla lleva **`:not(.lbg-grain)`**: el grano es una capa
  estática y declara `will-change:auto` a propósito, pero esta regla (más específica)
  le ganaba y lo promovía igual — justo lo que ese `auto` quería evitar.

**Compatibilidad (Safari/iOS es el que marca el piso):**
- `-webkit-backdrop-filter` **siempre** al lado de `backdrop-filter` (Safari <18 lo
  necesita): header, panel y submenú del nav, visor de galería.
- Cada `color-mix()` lleva **una declaración plana antes** como fallback. Si el
  navegador no lo soporta, la declaración entera se descarta y el panel queda
  transparente encima del contenido — justo donde importa la legibilidad.
- `-webkit-user-select` al lado de `user-select`; `-webkit-text-size-adjust: 100%` en
  `html` (iOS infla el texto al girar a horizontal) y `-webkit-tap-highlight-color:
  transparent` (el flash gris del tap choca con la paleta).
- `svh`/`dvh` van siempre con una línea en `vh` antes, de fallback.
- El arrastre de la tira de galería está limitado a `pointerType === 'mouse'`: en
  touch manda el scroll nativo.

**Sin scroll horizontal en ningún ancho.** `body` lleva `overflow-x: hidden`;
verificado que no se pueda scrollear en x de
320 a 2560 — y, desde el 2026-12-03, también con emulación táctil en 320, 375, 390,
768, 844×390 y 1024 (ver arriba por qué el escritorio no alcanza).

## Notas técnicas / convenciones

- **Un link interno sin la barra final NO transiciona.** Todos los links a una
  ficha se escriben `` `${base}/proyectos/${slug}/` ``, con barra. Sin ella el
  servidor (y GitHub Pages) responde un **redirect** a la versión con barra, y
  Chrome **descarta la view transition en una navegación redirigida**: el
  fundido no corre y la página aparece de golpe. El síntoma engaña, porque la
  página que se va SÍ arranca su transición (`pageswap` tiene `viewTransition`)
  y la que llega no (`pagereveal` lo recibe en `null`).
- **`window.scrollTo` instantáneo:** el `<html>` tiene `scroll-behavior: smooth`, y
  `behavior:'auto'` **respeta** ese valor (anima). Para saltos secos (p.ej. traer
  una card a la vista al volver de su ficha) usar **`behavior:'instant'`**, no
  `'auto'`.
- **`offsetTop` de un elemento `position:sticky` devuelve su posición YA PEGADA**, o
  sea que crece con el scroll. Si alguna vez hay que medir cuánto scrollea una
  sección con un panel pegado, hay que hacerlo contra un elemento que esté en
  flujo normal; medido sobre el sticky, el número crece con el scroll y el
  cálculo queda envenenado.
- **`focus` NO es "el usuario llegó con el teclado".** Al hacer click con el mouse
  el link también recibe el foco, así que un handler de `focus` que mueva el
  scroll se dispara con cada click: la card se corre bajo el cursor y, con las
  transiciones, la foto que viaja sale de donde la card quedó y no de donde se
  hizo click. Para "sólo con el teclado" hay que chequear **`:focus-visible`**,
  no `focus`.
- **La card anotada no se decide mirando si el scroll se movió.** Entre el click y el
  `pagehide` la página puede seguir moviéndose sola (inercia del trackpad, un scroll
  suave frenando). Lo que decide es si nos estamos yendo POR ese click — por eso se
  anota cuándo fue el último click que marcó una card, y no se compara `scrollY`.
- **`fallbackFormat` en `<Picture>`**: el `<img>` de adentro del `<picture>` (el que
  se usa si ninguna `<source>` sirve) por defecto sale en el formato ORIGINAL, y eso
  obliga a generar cada ancho TAMBIÉN en jpg/png. Eran ~40 MB de un build de 155 MB
  que ningún navegador llegaba a pedir. Con `fallbackFormat="webp"` el build dejó de
  generarlos, sin que cambie un solo byte de lo que descarga un visitante.
- **El build emite igual el original de cada foto**: `images.ts` las importa
  con `import.meta.glob(..., { eager: true })` para que aparezcan solas por
  convención de carpetas, y Vite emite todo lo importado. No lo descarga nadie —es
  peso del artefacto de deploy, no del visitante— y es el precio de esa comodidad.
- **`dist/` pesa ~213 MB y eso NO es lo que baja un visitante.** Son todas las
  variantes de todas las fotos (cada ancho en avif y en webp) más los originales
  emitidos, y 13 MB del showroom 3D; cada visitante baja una sola variante de
  cada foto que mira, y el showroom sólo si entra. El número a vigilar es el de
  "Fotos — formato, peso y entrega", no el de `du -sh dist`.

## Verificar legibilidad

El contraste y el tamaño **se miden, no se estiman**. El procedimiento que se
usó para la tanda D (y que conviene repetir al tocar colores o tamaños):
un script con Chrome por CDP que recorre **todos los bloques de texto** de una
página, resuelve el color de fondo real (incluyendo capas translúcidas y la
opacidad heredada) y reporta ratio y píxeles,
marcando lo que no llega a AA (4,5:1 para texto normal) y lo que mide menos de
12px. Tres cosas que hacen que la medición sea honesta y que es fácil olvidar:
- **`getComputedStyle().color` no sirve en SVG**: ahí el color del texto es
  `fill`. Sin eso, los rótulos del mapa dan cualquier número.
- **`color-mix()` computa a `color(srgb 0.91 0.9 0.88 / 0.84)`**, con los
  canales de 0 a 1 y no de 0 a 255. Un parser que no lo contemple lee el header
  del sitio como casi negro y reporta fallas que no existen.
- **La opacidad del ancestro cuenta**: un bloque que todavía no entró por el
  `.reveal`, o uno a medio desvanecer, va a dar "no pasa" siempre sin que haya
  nada que arreglar — ver el aviso de medir con la página asentada.

⚠ **Hay que medir con la página ASENTADA.** El panel del navbar entra con una
transición de 0,45 s y los `.reveal` con otra de 0,7 s: midiendo antes, el
auditor lee el texto del header contra la sección que todavía se ve a través
del panel a medio pintar y reporta fallas que no existen (pasó con el link de
Contacto en petróleo: 1,66:1 a mitad de transición, 7,7:1 cuando terminó). El
scroll previo tiene que ser `behavior:'instant'` y hay que esperar un par de
segundos antes de leer.

Medido así, hoy **no queda ningún texto por debajo de AA** en la home, en la
ficha de proyecto ni en la 404, a 1440 y a 390px de ancho. El único que había
era el botón deshabilitado "Vista nueva" (2,03:1, a propósito en `opacity:.5`),
que se eliminó junto con el carrusel helicoidal.

## Verificar menú y navegación

⚠ **Las transiciones entre páginas NO se pueden probar en `npm run dev`**: en
dev, Astro inyecta la CSS de los componentes con JS después de parsear, así que
el `@view-transition` todavía no está cuando el navegador decide si corre la
transición. Hay que mirarlas siempre sobre `npm run build` + `npm run preview`.
(Y el navegador embebido de algunos editores las saltea aun así — para verlas
de verdad, un Chrome común.)

Al tocar `Header` o las transiciones, probar también en `npm run build` +
`npm run preview`: abrir estado → proyecto → vista previa, salir y volver a pasar
por el lugar donde estaban los paneles. Deben quedar cero `.is-open`, `.is-prev`
y `.tiene-prev`, y los paneles ocultos no deben recibir el puntero. Reabrir desde
la barra debe mostrar sólo los tres estados. Revisar Tab/Escape y el acordeón en
390px; el tap en "Proyectos" no debe cerrar la hamburguesa ni navegar.
Abrir una card y volver con Atrás debe conservar el fundido completo y aterrizar
en la card correcta, sin telón entre páginas.

## Pruebas

Sin dependencias nuevas: corren con el runner de Node (`node --test`; los `.ts`
piden Node ≥ 22.18) y, las de navegador, con el **Chrome instalado**, al que se le
habla por CDP (`tests/e2e/cdp.mjs`, un cliente de ~150 líneas; `CHROME=/ruta`
para otro ejecutable). Nada de Playwright ni Puppeteer.

- `npm run test:rapido` — sin servidor: `tests/unit/` (orden editorial y vecinos
  de `lib/proyectos.ts`; y la re-codificación de rutas SVG de `lib/svg/ruta.ts`,
  que reescribe la geometría de los tres dibujos generados: si se equivoca, el
  plano sale torcido y ninguna prueba de humo lo ve) y `tests/build/` (todo lo que referencian las páginas de
  `dist/` existe, las anclas apuntan a ids reales, los links a fichas llevan la
  barra final, `target=_blank` lleva `noopener`; cada card ofrece su portada
  hasta el ancho del archivo; `og:image` y las imágenes del JSON-LD apuntan a
  archivos del sitio, y toda referencia `@id` del JSON-LD resuelve en la misma
  página). Necesita un `npm run build` local (con `base` = `/`). Los dos que
  recorren `dist/` saltean `showroom/`, que es un sitio de terceros con
  plantillas que se resuelven en el navegador — ver "Showroom 3D".
  `tests/build/seo.test.mjs` deduce el `base` del canonical (o, si no hay,
  de `E21_BASE`), así que también se puede correr contra el build de la vista
  previa: `E21_BASE=/Estudio-21 E21_VISTA_PREVIA=1 npx astro build --outDir
  <carpeta>` y después `E21_BASE=/Estudio-21 E21_DIST=<carpeta>/ node --test
  tests/build/seo.test.mjs`. ⚠ En Git Bash hace falta `MSYS_NO_PATHCONV=1`
  delante: si no, convierte `/Estudio-21` en una ruta de Windows.
- `npm test` — todo, incluido `tests/e2e/`, que pide `npm run build && npm run
  preview` en otra terminal (o `E21_URL`); sin servidor esas pruebas se saltean
  y lo dicen. Cubren: humo de las 11 páginas en escritorio, celular y con menos
  movimiento (cero errores de JS y cero pedidos fallidos); el sitio sin JS (nada
  invisible, formulario usable); y las regresiones de la auditoría del
  2026-12-03 (cola de la galería, Escape con el menú móvil y el visor abiertos a
  la vez, tope y validación del formulario —con el
  servicio simulado e interceptado—, preloader en segundo plano,
  y el ancho del documento con emulación TÁCTIL en 320, 768, 844×390 y 1024, que
  es donde un elemento oculto fuera de pantalla ensancha la página y el
  escritorio no lo muestra).
  `tests/e2e/maquetas.test.mjs`, las maquetas de "Quiénes somos" con la red
  cortada, colgada o lenta a propósito: que las flechas vayan siempre a la
  siguiente o a la anterior, que el dibujo sea el del rótulo (también con 80
  clicks al azar), que girar y cambiar de obra no se mezclen, y que al llegar a
  `#nosotros` la maqueta esté terminada.
  `tests/e2e/movil.test.mjs`, el sitio con el dedo: el primer y el segundo toque
  del hero (con toques de verdad, `Input.synthesizeTapGesture`: `.click()` no
  arma la secuencia que hay que probar), que con mouse siga entrando en un click,
  que sin cursor no se baje el video de la tarjeta del showroom,
  y que en siete tamaños —teléfonos, tablet y acostado— el hero entre entero y
  sin pisarse con el WhatsApp.
  Y `tests/e2e/showroom.test.mjs`, el marco del showroom 3D: catorce pruebas,
  cada una reproduciendo un fallo que se confirmó en Chrome antes de
  corregirlo — que el showroom cargue en el rectángulo de la lámina y recién
  al avisar `listo` crezca (con recorrido intermedio, no de golpe), que abrir
  no mueva la ficha (el navbar y el paralaje de la lámina), que sus controles reciban el puntero y el foco (el `inert` que se
  comía el marco entero), que cerrar devuelva la ficha igual (scroll, inert,
  foco, historial), el Escape reenviado desde adentro del iframe (y que no cierre
  el marco si lo usó el estudio de sol), el camino con
  menos movimiento, el camino que navega en un teléfono, y que el showroom
  suelto tenga vuelta al sitio sin taparse el menú, que la tarjeta del hero se
  expanda sin mover la marca y el marco nazca de ella, que el showroom del sitio
  tenga sus dos secciones y los links viejos caigan en una que existe, que la gota
  de su barra se mueva con el click y no con el mouse, y que `/showroom/<slug>/`
  se sirva en `npm run dev` (esa última levanta su propio servidor de
  desarrollo, así que corre aunque no haya preview; ⚠ en Windows falla con
  `spawn npx ENOENT`, porque `npx` es un `.cmd` y sólo arranca con shell —
  y con shell, matar el proceso no mata al servidor, que queda huérfano —).
  Las del marco fuerzan el `listo` desde adentro del iframe: en headless la
  escena 3D tarda o no arranca, y forzado temprano cae mientras el showroom
  tiene el hilo tomado, así que esperan a un estado y no un tiempo fijo.
  Son del tipo que no se ve
  leyendo el código ni en una captura quieta: el marco "andaba" igual, nada
  más que mal.
- Las transiciones entre páginas **no** tienen prueba automática: Chromium
  headless a veces descarta una (en la consola aparece `InvalidStateError:
  Transition was aborted… ViewTransition opt-in disabled`, que emite el navegador
  y no el código del sitio) y daría falsos rojos. Se revisan a mano, ver
  "Verificar menú y navegación".

**Dependencias**: `npm audit` deja 5 avisos, todos de herramientas de build y
del servidor de desarrollo —nada de eso llega al visitante, que recibe HTML,
CSS y JS estáticos—, y los cinco piden saltos de versión mayor (Astro 7,
sharp 0.35). El aviso crítico de Astro es de `define:vars` con valores que
traen `</script>`: el único `define:vars` del sitio (`Transiciones.astro`) pasa
el `base` de la config, una constante. Conviene migrar cuando se pueda probar
el build entero con calma.

**CI**: `deploy.yml` sólo buildea y publica —no corre `npm run check` ni las
pruebas— y usa **Node 20**, que salió de soporte en abril de 2026 (local se
trabaja con 24). El build anda igual (Astro 5 acepta `^20.3`), pero conviene
subirlo a 22 o 24 y sumar `check` + `test:rapido` antes del deploy; queda
pendiente porque sólo se puede verificar con un push.

**`AGENTS.md`** es sólo un puntero a este archivo: era una copia y se había
quedado congelada en octubre, contradiciendo el sitio. El contexto se escribe
acá y en ningún otro lado.

## Rendimiento — mediciones

Línea de base y estado actual (auditoría del 2026-12-03). **Todo es de
laboratorio** (Lighthouse 12 y Chrome por CDP en una sola máquina): el sitio no
tiene todavía tráfico real, así que no hay datos de campo (CrUX / p75) y el INP
de verdad no se puede medir — lo de abajo es un proxy.

**Cómo se mide** (para repetirlo bajo las mismas condiciones):
- Sobre `npm run build`, NO sobre `npm run dev`. Servido con un servidor que
  imita a GitHub Pages: **HTTP/2 + TLS, gzip y `max-age=600`**. Con HTTP/1.1
  (`astro preview`) la portada de la ficha espera detrás de las 6 conexiones
  que ocupan fuentes y CSS, y el LCP móvil sale ~1 s peor de lo que da en Pages.
- Lighthouse **3 corridas por página y perfil, mediana**; móvil = perfil por
  defecto (4G lenta simulada + CPU ×4), escritorio = `desktop-config`.
- La 404 se mide en `/404.html` (Lighthouse se niega a auditar una respuesta 404).

| Página (HTTP/2) | Perf. móvil | LCP móvil | KB móvil | Perf. escr. | LCP escr. |
|---|---|---|---|---|---|
| Home | 84 → **100** | 4,43 → **1,55 s** | 684 → 346 | 98 → 99 | 0,64 → 0,38 s |
| Villa Platero | 96 → **98** | 2,78 → **2,25 s** | 721 → 537 | 100 | 0,42 → 0,40 s |
| Sushi WOK | 99 → 99 | 2,03 → 1,83 s | 358 → 304 | 100 | 0,36 s |
| 404 | 100 | 1,35 → 1,28 s | 119 → 94 | 100 | 0,32 → 0,28 s |

⚠ Esa tabla es del 2026-12-03 y **no se volvió a correr** después de los
recortes de peso del 2026-12-04 (Lighthouse no está instalado; sumarlo son ~50
MB de dependencia de desarrollo). Lo que cambió desde entonces es el documento,
y sólo hacia abajo: ver la tabla de "Peso de lo que se publica". Las columnas de
KB de arriba siguen sirviendo de orden de magnitud porque las dominan las fotos.

CLS 0 en todas; TBT ≤ 114 ms (móvil, Sushi WOK, igual que antes). Accesibilidad
100 y SEO 100 en todas, salvo **SEO 66 en la 404, a propósito** (`noindex`).
**Buenas prácticas 78–79 en la home sobre HTTPS** por el formulario de Contacto:
cuando se midió, `formEndpoint` era `null`, su `action` era `mailto:` y Chrome lo
marca como envío inseguro. Con un servicio configurado ya no debería aparecer (sin volver a medir).

**Costo de frame al scrollear.** Trazas de Chrome (`Tracing` por CDP) con GPU
real —no headless, que rasteriza por software y tapa las diferencias—, a
**1680×1050 con densidad 2× y la CPU frenada 4×**, que es lo que se parece a una
Mac vieja con pantalla retina. ⚠ Medir a 1440×900 sin retina y sin freno, como
se hizo la primera vez, **no sirve**: a 1× la GPU dibuja la cuarta parte de los
píxeles y el cuello de botella no aparece.
Lo que hay que mirar: `ProxyMain::BeginMainFrame` (el frame del hilo principal)
y, dentro, `Document::recalcStyle`, `RunPaintLifecyclePhase`,
`PaintArtifactCompositor::Update` (layerización) y
`PageAnimator::serviceScriptedAnimations` (el rAF y las animaciones); del lado
de la GPU, `CALayerTreeCoordinator::ApplyBackpressure`, que es el compositor
esperando a la placa.

⚠ **Y hay que medir A/B INTERCALADO**, una ronda de cada versión y repetir: el
costo de frame de esta máquina deriva bastante entre corridas separadas por
media hora (se midió el hero entre 7,9 y 11,0 ms sin cambiar una línea), así que
dos números tomados en momentos distintos no se pueden comparar. Intercalando,
un `git stash` + `npm run build` entre medición y medición, la diferencia que
queda es la del código.

**Barrido completo de la home** (7.000 px de scroll, A/B intercalado del
2026-12-04, dos rondas, las dos con el mismo resultado):

| | antes | ahora |
|---|---|---|
| frame mediano | 32,9 / 32,4 ms | **16,7 ms** |
| frames pintados | 182 / 183 | **217 / 212** |
| p99 | ~100 ms | 51 / 66 ms |
| peor frame | 401 / 417 ms | **67 ms** |
| tareas largas (>50 ms) | 4 y 5 por barrido | **ninguna y una** |
| frames de más de 22 ms | 56% / 52% | **20% / 19%** |
| frame del hilo principal | 18,96 / 18,75 ms | **12,01 ms** |
| rAF y animaciones | 6,24 / 6,11 ms | **3,56 ms** |

O sea: la home pasó de ir a ~30 fps con tirones de 0,4 s a ir a 60 fps sin una
sola tarea larga. Lo que lo explica está en "Axonometría de Quiénes somos" (las
animaciones por grupo, y sacar el enganche por clase) y en "Peso de lo que se
publica" (menos HTML que parsear en la carga, que es lo que se comía el primer
frame).

**La zona del hero**, que era la que se trancaba (el "21" girando):

| | antes | ahora |
|---|---|---|
| peor frame | 433 / 452 ms | **34 ms** |
| tareas largas | [100, 220] / [53, 74, 231] | **ninguna / [69]** |
| frames de más de 22 ms | 6% / 5% | **2% / 3%** |

Y **sin frenar la CPU** (lo que se parece a la máquina de uno): hero con frame
mediano 16,7 ms, p99 **17,6**, peor 33 ms y **1%** de frames por encima de 22;
barrido completo, mediano 16,7 y p90 17,6.

**La ficha de proyecto** está holgada: frame del hilo principal **2,44 ms** con
la CPU frenada 4× (la galería, 2,84), 1% de frames sobre 22 ms y peor frame de
33. No hay nada que optimizar ahí. ⚠ Al medirla, ojo con el medidor: hay que
apuntarlo a la URL de la ficha, porque por defecto carga la home y una "zona
ficha" mide en realidad el primer tramo de la home.

⚠ Al medir: el hero no se puede comparar entre dos cargas distintas (la deriva
del fondo vivo arranca con fase aleatoria) y el fps no sirve de medida en una
ventana fuera de pantalla, donde queda capado.

**Frames largos al CARGAR la home** (Long Animation Frames API, CPU ×4, ventana
de 12 s desde la navegación). Es la medida que corresponde al "se tranca un poco
en el primer scroll": el scroll en sí está holgado —mediana 16,6 ms, p99 22,7,
peor 31, 1% de frames sobre 22— y **ningún** frame largo cae durante el
recorrido; los que hay son todos de la carga, y el primer scroll llega pisándoles
la cola. Atribuidos bloqueando pieza por pieza: la **axonometría** costaba ~280
ms de frames largos y el **preloader** ~160, sobre un piso de ~475 ms de trabajo
de carga. Con el montaje por tandas (ver "Axonometría de Quiénes somos") el frame
de la lámina bajó de **~110 a ~54 ms**.
⚠ Los totales de esta medida derivan mucho entre corridas (se vieron 535 y 1107
ms sin cambiar una línea): lo que sirve comparar es el frame de la pieza que se
está tocando, A/B intercalado, no el total.

⚠ **Todo lo de "la zona del hero" y "el tirón del hero" es del hero VIEJO** (el
"21" en 3D, el corredor de marcos, los fantasmas), que se eliminó el 2026-12-09.
El hero "Índice" **no se volvió a medir con trazas**; queda como método y como
lección: el corredor era una capa 3D a pantalla completa con máscara y opacidad
de grupo, y eso se rasteriza entero en cada frame. El hero nuevo evita a
propósito esa combinación (la foto va en un solo `<canvas>`).

**El tirón del hero al bajar la primera vez** (2026-12-05). Hay que medirlo con
**Chrome CON GPU, no headless** —headless rasteriza por software y el problema
no aparece— a 1680×1050 con densidad 2×, y con un **gesto de scroll sintetizado**
(`Input.synthesizeScrollGesture`), no con un chorro de `mouseWheel` por CDP, que
mete ruido propio. Así medido, bajando los 1.400 px del hero: mediana 16,7 ms
(o sea 60 fps), pero **p99 de 100-120 ms y picos sueltos de 300 a 780 ms**.
- **No es trabajo del hilo principal.** Los frames largos tienen, según la
  Long Animation Frames API, `blockingDuration` 0, render 1-3 ms, estilo+layout
  1 ms y **ningún script**: el hilo principal no hace nada. Es el compositor.
  Por eso ninguna optimización de JS lo mueve.
- **Es el corredor de marcos.** Apagando una pieza del hero por vez, la única
  que cambia el resultado es `.depth-corridor`: con él, 4 a 10 picos por bajada;
  sin él, **0 a 3** y el p99 cae de ~113 a ~34 ms. Repetido, y es el único
  resultado que se repite. Apagar la sombra del 21, el 21 entero, el wireframe,
  el grano, la luz o los fantasmas no cambia nada.
- **Por qué.** El corredor es un elemento a pantalla completa con
  `transform-style: preserve-3d` (7 marcos a distinto Z), **máscara radial** y
  **opacidad de grupo**, y el motor le escribe `translateZ` y `opacity` en cada
  frame. Máscara + opacidad de grupo obligan a renderizar todo el subárbol 3D a
  una textura aparte, a pantalla completa y a 2×, **en cada frame**. (Ojo: por
  spec una máscara debería aplanar el `transform-style`, pero Chrome lo computa
  igual en `preserve-3d` — verificado —, así que el grupo 3D se arma de verdad.)
- **Lo que se probó y NO alcanza:** sacarle el `backdrop-filter` al header
  (la primera sospecha, porque el tirón coincide con la aparición de la navbar),
  no animar ese filtro, `will-change: transform, opacity` en el corredor, sacarle
  la máscara, y sacarle el `will-change` a los marcos. Ninguna mueve la aguja más
  que el ruido. Lo del header está medido aparte: **el blur del navbar no es el
  problema** (con y sin él, p99 y peor frame iguales dentro del ruido), y
  además casi no se ve —el panel está al 94% de papel, así que quitarlo cambia
  como mucho 12/255 en un borde—; se deja porque en un navegador viejo el
  fallback plano ya lo cubre.
- **Para arreglarlo de verdad hay que tocar el corredor**, y eso es una decisión
  visual: la máscara es lo que lo vuelve discreto y es lo que lo hace caro.

**Latencia de interacción (proxy de INP)**, Event Timing con CPU ×4: abrir el
visor de la galería ~170–185 ms (el peor caso, igual antes y después), filtros
y menú 24–56 ms en móvil.

**Nitidez**: un script recorre cada foto cargada y compara los píxeles del
archivo elegido (el descriptor `w` del candidato que bajó — `naturalWidth` NO
sirve, viene corregido por densidad) con los píxeles físicos de su caja con
`object-fit: cover`, en teléfono 1,75× y 3×, tablet 2×, laptop 1× y Mac 2×.
Ninguna foto quedó por debajo de lo que tenía; las que siguen abajo de 1 lo
están por el tamaño del archivo original (retratos a 3×; la portada de 946px
que figuraba acá era la vieja de Cavas de Haedo, hoy reemplazada por una de
1254px).
Donde ahora se baja un escalón más chico porque antes se pedía de más (portada
de la ficha en el teléfono: 1280 en vez de 1680), el SSIM contra el original al
tamaño físico baja de 0,9706 a 0,9647 con −31% de peso: la misma regla del
escritorio, que siempre recibió el archivo justo.

## Pendientes antes de publicar

- **Revisar en Google Search Console que las 11 páginas queden indexadas** (se
  pidió la indexación de todas el 2026-12-28).
- **Caché de largo plazo para `/_astro/`** — no se puede desde el repo. GitHub
  Pages manda `Cache-Control: max-age=600` a TODO, incluidos los archivos de
  `/_astro/`, que llevan hash en el nombre y nunca cambian: a los 10 minutos el
  navegador vuelve a preguntar por cada foto y cada fuente. Con el dominio
  propio conviene servirlo detrás de algo que permita headers (Cloudflare,
  Netlify, Cloudflare Pages: `/_astro/*` con `public, max-age=31536000,
  immutable`; el HTML sin caché largo). Es lo único que Lighthouse sigue
  marcando en rendimiento ("uses-long-cache-ttl").
- **m² de Cavas de Haedo**: 509, dato real confirmado por el estudio
  (2026-12-17); ya no queda ningún m² estimado.
- **Instagram** en `src/data/site.ts` (hoy `null`): si se completa, aparece solo como una fila más de Contacto.
- **Confirmar con el estudio que las direcciones exactas se publican**: la ficha
  muestra calle y número bajo el mapa (`direccion` en el frontmatter). Si para
  algún proyecto no corresponde, se borra ese campo y la cartela queda con el
  barrio solo — el mapa sigue andando, porque la cruz sale de `coords`.
- **Tres proyectos declaran un barrio distinto del oficial** (Terrazas de Cajal,
  Terrazas de Italia y Villa Platero: ver "Mapa de situación"). Está resuelto en
  el dibujo, pero si el estudio prefiere usar el nombre oficial en la ficha, se
  cambia `barrio` en esos tres `.md` y el mapa se acomoda solo.
- Sección de **cómo invertir**: por ahora **no se hace** (decisión del 2026-08-18). La apuesta es que el impacto visual lleve al inversor a escribir; se puede retomar más adelante.
