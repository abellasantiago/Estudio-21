/**
 * Genera los iconos del sitio (favicon y apple-touch-icon) a partir del artwork
 * original, con la paleta del sitio.
 *
 *   node scripts/generar-marca.mjs            -> escribe en public/
 *   node scripts/generar-marca.mjs <carpeta>  -> escribe ahí (para previsualizar)
 *
 * La imagen para compartir en redes la hace scripts/generar-og.mjs.
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/*
 * `effort: 10` guarda el PNG con una paleta de 256 colores. En los iconos es
 * EXACTO (son dos tonos y su antialias) y los baja de 25,4 a 11,0 KB; en una
 * imagen con degradés no lo sería.
 */
const PNG_ICONO = { compressionLevel: 9, effort: 10 };

const OUT = process.argv[2] ?? 'public';
mkdirSync(OUT, { recursive: true });

// ---- paleta (espejo de los tokens de src/styles/global.css) ----
const INK = '#1A1916';
const PAPER = '#EAE8E2';

// Artwork del icono: el "21" tal como venía en el favicon histórico (blanco
// sobre negro, con su encuadre propio). Se conserva la composición exacta —
// acá sólo se remapean blanco y negro a papel y tinta.
const ICONO = 'src/assets/marca/icono-21.png';

const hexToRgb = (h) => ({
  r: parseInt(h.slice(1, 3), 16),
  g: parseInt(h.slice(3, 5), 16),
  b: parseInt(h.slice(5, 7), 16),
});

/* ============================================================
   ICONOS — el "21" de siempre, con la paleta del sitio
   ------------------------------------------------------------
   Misma composición que el favicon histórico: sólo se remapea la escala de
   grises (negro -> --ink, blanco -> --paper). Al interpolar por luminancia se
   conserva el antialias de los bordes del glifo.
   ============================================================ */
async function generarIcono(tamaño, archivo) {
  const { data, info } = await sharp(ICONO)
    .resize(tamaño, tamaño, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const oscuro = hexToRgb(INK);
  const claro = hexToRgb(PAPER);
  const out = Buffer.alloc(tamaño * tamaño * 4);
  for (let i = 0, o = 0; i < data.length; i += info.channels, o += 4) {
    const t = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
    out[o] = Math.round(oscuro.r + (claro.r - oscuro.r) * t);
    out[o + 1] = Math.round(oscuro.g + (claro.g - oscuro.g) * t);
    out[o + 2] = Math.round(oscuro.b + (claro.b - oscuro.b) * t);
    out[o + 3] = 255; // un icono siempre opaco (el original venía en alpha ~253)
  }

  await sharp(out, { raw: { width: tamaño, height: tamaño, channels: 4 } })
    .png(PNG_ICONO)
    .toFile(join(OUT, archivo));
  console.log('·', archivo, `(${tamaño}×${tamaño})`);
}

console.log('Generando los iconos en', OUT + '/');
await generarIcono(512, 'favicon.png');
// El de la pestaña: el navegador elige el tamaño declarado que mejor le queda
// (BaseHead declara los dos), y para pintar 16–32px no tiene sentido bajar los
// 26 KB del de 512. Sale del artwork directo, no de achicar el de 512.
await generarIcono(48, 'favicon-48.png');
await generarIcono(512, 'apple-touch-icon.png');
console.log('Listo.');
