/**
 * Genera las imágenes que aparecen al compartir un link del sitio (WhatsApp,
 * Open Graph), a 1200×630: la de la home (la marca del hero y Chaná I de noche)
 * y una por obra (su nombre, su barrio y su portada).
 *
 *   node scripts/generar-og.mjs            -> public/og-estudio21.jpg y
 *                                             src/assets/compartir/<slug>.jpg
 *   node scripts/generar-og.mjs <carpeta>  -> todas ahí (para previsualizar)
 *
 * Se corre A MANO, no en el build: al sumar una obra, o si cambia su portada, su
 * nombre o su barrio. Las dibuja el Chrome instalado (el mismo cliente CDP de
 * las pruebas) y no sharp/Pango: así la marca es la del hero de verdad —las
 * mismas fuentes, el mismo metal, el mismo eco— y no depende de fontconfig.
 *
 * Tres cosas a respetar si se toca:
 *   · En un chat se ve a ~300px de ancho, un cuarto de su tamaño: nada de letra
 *     chica.
 *   · Va en JPEG y por debajo de 300 KB (el script corta si se pasa): con más
 *     peso WhatsApp puede no mostrarla. En PNG una foto pesa más de 1 MB.
 *   · Las redes guardan la imagen por URL. Las de las obras llevan hash en el
 *     nombre y se renuevan solas; si cambia la de la home, hay que cambiarle el
 *     nombre al archivo (y a `ogImage` en src/data/site.ts).
 */
import sharp from 'sharp';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lanzarChrome } from '../tests/e2e/cdp.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PREVIA = process.argv[2];
const OUT_HOME = PREVIA ?? join(RAIZ, 'public');
const OUT_OBRAS = PREVIA ?? join(RAIZ, 'src/assets/compartir');
const PROYECTOS = join(RAIZ, 'src/content/proyectos');
const W = 1200;
const H = 630;
const PESO_MAX = 300 * 1024;
for (const d of [OUT_HOME, OUT_OBRAS]) mkdirSync(d, { recursive: true });

// Chaná I al atardecer: el render de la portada del showroom, la obra que abre
// el hero. Es apaisado y ya es de noche, así que se funde solo con el fondo.
const FOTO = join(RAIZ, 'src/assets/showroom/chana-i.webp');

const dataUri = (mime, buf) => `data:${mime};base64,${buf.toString('base64')}`;
const fuente = (peso) =>
  dataUri(
    'font/woff2',
    readFileSync(join(RAIZ, `node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-${peso}-normal.woff2`)),
  );
const fotoUri = async (archivo) =>
  dataUri('image/jpeg', await sharp(archivo).jpeg({ quality: 96, chromaSubsampling: '4:4:4' }).toBuffer());
const letras = (t) => [...t].map((c) => `<span>${c}</span>`).join('');

const METAL = 'radial-gradient(circle at 28% 18%,#fff 0%,#f4f2ec 18%,#d6d1c6 44%,#9c968a 72%,#7d7d76 88%,#62736f 100%)';

/** El marco común: fondo del hero, foto, velo y marcas de registro. */
const lamina = (css, foto, contenido) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:SG;font-weight:300;src:url(${fuente(300)})}
@font-face{font-family:SG;font-weight:700;src:url(${fuente(700)})}
*{box-sizing:border-box;margin:0}
body{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:#0e0d0c;color:#f2f1ec;font-family:SG}
.foto{position:absolute}
.velo{position:absolute;inset:0}
.marcas i{position:absolute;width:20px;height:20px;border:0 solid rgba(242,241,236,.42)}
.marcas i:nth-child(1){top:34px;left:34px;border-width:2px 0 0 2px}
.marcas i:nth-child(2){top:34px;right:34px;border-width:2px 2px 0 0}
.marcas i:nth-child(3){bottom:34px;left:34px;border-width:0 0 2px 2px}
.marcas i:nth-child(4){bottom:34px;right:34px;border-width:0 2px 2px 0}
${css}
</style>
<img class="foto" src="${foto}"><div class="velo"></div>
<div class="marcas"><i></i><i></i><i></i><i></i></div>
${contenido}`;

// ---- la home ----
// Las proporciones de la marca (--tinta, --sangria, tracking, cuerpo de
// "ESTUDIO") y los degradés son los de src/styles/hero.css.
const home = async () =>
  lamina(
    `.foto{top:0;left:206px;width:1122px;filter:saturate(1.06) contrast(1.05);
  -webkit-mask-image:linear-gradient(90deg,transparent 2%,rgba(0,0,0,.35) 20%,#000 40%)}
.velo{background:
  linear-gradient(180deg,rgba(14,13,12,.5),rgba(14,13,12,0) 30%,rgba(14,13,12,0) 66%,rgba(14,13,12,.72)),
  linear-gradient(90deg,#0e0d0c 18%,rgba(14,13,12,.72) 36%,rgba(14,13,12,.12) 56%,rgba(14,13,12,0) 78%,rgba(14,13,12,.4))}
.id{--n:392px;--col:calc(var(--n)*.883);position:absolute;left:72px;top:50%;transform:translateY(-50%)}
.id::before{content:'';position:absolute;left:calc(var(--col)*.5);top:42%;width:calc(var(--n)*2.6);height:calc(var(--n)*2.6);
  transform:translate(-50%,-50%);background:radial-gradient(closest-side,rgba(140,203,193,.1),rgba(255,244,226,.03) 55%,transparent)}
.l1,.n,.lema{position:relative}
.l1,.lema{width:var(--col);margin-left:calc(var(--n)*.042)}
.l1{display:flex;justify-content:space-between;font-weight:300;font-size:calc(var(--n)*.128);line-height:1;margin-bottom:22px}
.n{font-weight:700;font-size:var(--n);line-height:.8;letter-spacing:-.055em;width:max-content}
.cara{position:relative;display:block;color:transparent;-webkit-background-clip:text;background-clip:text;
  background-image:${METAL}}
.eco{position:absolute;inset:0;color:transparent;-webkit-text-stroke:2px rgba(140,203,193,.6);transform:translate(.03em,.026em)}
.lema{margin-top:30px;font-weight:300;font-size:31px;line-height:1.32}
.lema b{display:block;height:2px;margin-bottom:18px;background:linear-gradient(90deg,#8ccbc1,rgba(140,203,193,.3) 60%,rgba(242,241,236,.14))}
.lema p{display:flex;justify-content:space-between;white-space:pre}`,
    await fotoUri(FOTO),
    `<div class="id">
  <div class="l1">${letras('ESTUDIO')}</div>
  <div class="n"><span class="eco">21</span><span class="cara">21</span></div>
  <div class="lema"><b></b><p>${letras('ARQUITECTURA')}</p><p>${letras('Y DESARROLLO')}</p></div>
</div>`,
  );

// ---- las obras ----
// Encuadre de cada portada, elegido a mano: ancho al que se dibuja y posición
// de su esquina. Las portadas van de 0,67 a 1,5 y ninguna regla sola las deja
// bien. Una obra sin entrada acá usa ENCUADRE_BASE.
const ENCUADRE_BASE = { ancho: 780, x: 430, y: -90 };
const ENCUADRES = {
  'cavas-de-haedo': { ancho: 780, x: 430, y: -80 },
  'chana-i': { ancho: 790, x: 420, y: -115 },
  'patios-del-regimiento': { ancho: 945, x: 400, y: 0 },
  'patios-del-vitraux': { ancho: 780, x: 430, y: -135 },
  'patios-maldonado': { ancho: 1000, x: 300, y: -345 },
  'sushi-wok': { ancho: 730, x: 474, y: -165 },
  'terrazas-de-cajal': { ancho: 640, x: 560, y: -50 },
  'terrazas-de-italia': { ancho: 660, x: 540, y: -170 },
  'vila-rodona': { ancho: 680, x: 520, y: -165 },
  'villa-platero': { ancho: 1050, x: 340, y: -50 },
};

/** Datos de una obra, del frontmatter de su .md (campos simples, una línea). */
const leerObra = (archivo) => {
  const md = readFileSync(join(PROYECTOS, archivo), 'utf8');
  const campo = (k) => md.match(new RegExp(`^${k}:\\s*(.+?)\\s*(?:#.*)?$`, 'm'))?.[1].replace(/^["']|["']$/g, '');
  return { nombre: campo('nombre'), slug: campo('slug'), barrio: campo('barrio'), ciudad: campo('ubicacion') };
};

/** Nombres que el corte parejo parte mal (acá separaba "Sushi" de "WOK"). */
const CORTES = { 'sushi-wok': ['Sushi WOK', 'Perú'] };

/** Parte el nombre en dos renglones parejos ("Patios del / Regimiento"). */
const renglones = (nombre, slug) => {
  if (CORTES[slug]) return CORTES[slug];
  const p = nombre.split(' ');
  if (nombre.length <= 8) return [nombre];
  const cortes = p.slice(1).map((_, i) => [p.slice(0, i + 1).join(' '), p.slice(i + 1).join(' ')]);
  const largo = (c) => Math.max(c[0].length, c[1].length);
  return cortes.reduce((a, b) => (largo(b) < largo(a) ? b : a));
};

const obra = async ({ nombre, slug, barrio, ciudad }) => {
  const carpeta = join(RAIZ, 'src/assets/proyectos', slug);
  const portada = readdirSync(carpeta).find((f) => /^portada\./.test(f));
  if (!portada) return null;
  const e = ENCUADRES[slug] ?? ENCUADRE_BASE;
  return lamina(
    `.foto{left:${e.x}px;top:${e.y}px;width:${e.ancho}px;filter:brightness(.9) contrast(1.04);
  -webkit-mask-image:linear-gradient(90deg,transparent,rgba(0,0,0,.4) 14%,#000 36%)}
.velo{background:
  linear-gradient(180deg,rgba(14,13,12,.42),rgba(14,13,12,0) 28%,rgba(14,13,12,0) 66%,rgba(14,13,12,.66)),
  linear-gradient(90deg,#0e0d0c 28%,rgba(14,13,12,.66) 44%,rgba(14,13,12,.1) 62%,rgba(14,13,12,0) 80%,rgba(14,13,12,.32))}
.marca,.txt{position:absolute;left:84px}
.marca{top:76px;font-size:36px;line-height:1;font-weight:300;letter-spacing:.2em;display:flex;align-items:baseline}
.marca b{font-weight:700;font-size:50px;letter-spacing:-.055em;margin-left:.1em}
.txt{bottom:80px}
h1{width:max-content;font-weight:700;font-size:100px;line-height:1.04;letter-spacing:-.035em;padding:0 .05em .12em 0;white-space:pre;
  color:transparent;background:radial-gradient(circle at 20% 0%,#fff 0%,#f4f2ec 30%,#d6d1c6 68%,#aaa498 100%);-webkit-background-clip:text;background-clip:text}
.txt i{display:block;width:430px;height:2px;margin:18px 0 22px;background:linear-gradient(90deg,#8ccbc1,rgba(140,203,193,.3) 60%,rgba(242,241,236,.1))}
.txt p{font-weight:300;font-size:33px;line-height:1.3}`,
    await fotoUri(join(carpeta, portada)),
    `<div class="marca">ESTUDIO<b>21</b></div>
<div class="txt"><h1 data-ajustar="450">${renglones(nombre, slug).join('\n')}</h1><i></i><p>${[barrio, ciudad].filter(Boolean).join(', ')}</p></div>`,
  );
};

const tmp = mkdtempSync(join(tmpdir(), 'e21-og-'));
const pagina = await lanzarChrome({ ancho: W, alto: H });

async function dibujar(html, destino) {
  writeFileSync(join(tmp, 'og.html'), html);
  await pagina.ir(pathToFileURL(join(tmp, 'og.html')).href, { esperaMs: 50 });
  const listas = await pagina.evaluar(
    `Promise.all([document.fonts.load('300 50px SG'), document.fonts.load('700 400px SG'), document.querySelector('.foto').decode()]).then(([a, b]) => {
      // el nombre de la obra, al cuerpo que entre en su columna (tope: 130px)
      const h = document.querySelector('[data-ajustar]');
      if (h) h.style.fontSize = Math.min(130, (100 * Number(h.dataset.ajustar)) / h.offsetWidth) + 'px';
      return a.length + b.length;
    })`,
  );
  if (listas !== 2) throw new Error('No cargaron las dos fuentes de la marca');
  const png = Buffer.from((await pagina.enviar('Page.captureScreenshot', { format: 'png' })).data, 'base64');
  const jpg = await sharp(png).resize(W, H).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  if (jpg.length > PESO_MAX) throw new Error(`${destino} pesa ${Math.round(jpg.length / 1024)} KB: el tope es 300`);
  writeFileSync(destino, jpg);
  console.log(`· ${destino} (${Math.round(jpg.length / 1024)} KB)`);
}

try {
  // Se dibuja al doble y se reduce: los bordes de la letra salen más limpios.
  await pagina.enviar('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
  await dibujar(await home(), join(OUT_HOME, 'og-estudio21.jpg'));
  for (const archivo of readdirSync(PROYECTOS).filter((f) => f.endsWith('.md'))) {
    const datos = leerObra(archivo);
    const html = await obra(datos);
    if (html) await dibujar(html, join(OUT_OBRAS, `${datos.slug}.jpg`));
    else console.log(`· ${datos.slug}: sin portada, se saltea`);
  }
} finally {
  await pagina.cerrarChrome();
  rmSync(tmp, { recursive: true, force: true });
}
