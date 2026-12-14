/*
 * Maqueta de Chaná I — Chaná 2033 esquina Arenal Grande, Cordón.
 * ---------------------------------------------------------------------------
 * La obra terminada, como una maqueta de presentación a 1:200: el edificio en
 * detalle (ladrillo en planta baja, tres niveles de hormigón con losas blancas
 * a la vista, balcones con barandas de vidrio, la losa de azotea que vuela
 * sobre Chaná), los linderos como volúmenes lisos de cartón, veredas, cordón,
 * cebra, columnas de alumbrado, árboles y figuras de escala.
 *
 * Los números salen del proyecto ejecutivo (láminas de albañilería PB, N1–N2,
 * N3 y azotea, 2026-11-23) por el modelo del showroom 3D, que está armado
 * sobre esas mismas plantas: ventanas, barandas, canto de las losas, azotea y
 * linderos. Están copiados acá —no se leen del showroom— porque el showroom es
 * código de terceros y puede cambiar de versión.
 *
 * Coordenadas: se escriben en las de la PLANTA (x a lo largo de Arenal Grande
 * hacia Chaná, y hacia abajo de la lámina, hacia Arenal Grande), en metros, y
 * `M()` las pasa al motor (X este, Y norte, Z arriba). Así cada número se puede
 * buscar en el plano tal cual. Para el motor, Arenal Grande es la fachada "sur"
 * y Chaná la "este": son las dos que ve la cámara.
 *
 * ⚠ El motor ordena por cajas y, si se pisan, por una recta que separe las
 * plantas CONVEXAS (ver `detrasPlanta` en motor.ts). Por eso los volúmenes de
 * cada nivel van partidos en piezas convexas que se tocan: una pieza cóncava
 * pintaría sus ventanas por encima de sus propias caras.
 */
import { dibujar, proyeccion, recortar } from './motor.ts';
import type { Dibujo, Estilo, Grupo, Item, Prim, Solido, V3, Vista, XY } from './motor.ts';
import { EST, L, PL, arbol, figura, mata, prisma } from './piezas.ts';

/** Giro 35°: Arenal Grande (la fachada larga, la de los balcones) manda y
 *  Chaná se lee entera de costado. */
export const VISTA_CHANA: Vista = { az: 35, el: 40, esc: 11 };
/** Sol alto desde atrás, como en la casa tipo: la sombra cae hacia la calle. */
const SOL: XY = [0.36, -0.78];

// ---- coordenadas de la planta → motor ---------------------------------------
/** El tablero de la maqueta, en coordenadas de la planta. */
const TABLERO_CALLE: [XY, XY] = [
  [-1.5, -1],
  [40, 29.2],
];
/** Aislada (la que gira): un tablero más ceñido, sin linderos en volumen. */
const TABLERO_AISLADA: [XY, XY] = [
  [1, 1.5],
  [40, 30],
];

/** Cómo se arma la maqueta: con los linderos en volumen y la cámara fija, o
 *  aislada sobre su tablero y girada `giro` grados sobre su centro. */
export interface OpcionesChana {
  aislada?: boolean;
  giro?: number;
}

// Estado del armado en curso. Lo fija `maquetaChana` antes de construir, y
// todas las piezas pasan sus coordenadas por `M`: así girar la maqueta es
// girar la planta, y la cámara, el sol y el motor no se enteran.
let TABLERO = TABLERO_CALLE;
let AISLADA = false;
let COS = 1;
let SIN = 0;
/** Centro de giro (el del tablero aislado) y su lugar en el motor. */
const CG: XY = [(TABLERO_AISLADA[0][0] + TABLERO_AISLADA[1][0]) / 2, (TABLERO_AISLADA[0][1] + TABLERO_AISLADA[1][1]) / 2];
const RADIO = Math.hypot(TABLERO_AISLADA[1][0] - CG[0], TABLERO_AISLADA[1][1] - CG[1]);
const CM: XY = [RADIO, RADIO];

/** Planta → motor. La planta tiene y hacia abajo: se da vuelta. */
const M = ([x, y]: XY): XY => {
  if (!AISLADA) return [x - TABLERO[0][0], TABLERO[1][1] - y];
  const u = x - CG[0];
  const v = CG[1] - y;
  return [CM[0] + u * COS - v * SIN, CM[1] + u * SIN + v * COS];
};
/** Una dirección de la planta → motor. */
const MV = ([x, y]: XY): XY => (AISLADA ? [x * COS + y * SIN, x * SIN - y * COS] : [x, -y]);
const Ms = (pts: readonly XY[]): XY[] => pts.map(M);
const esquinas = ([a, b]: [XY, XY]): XY[] => [a, [b[0], a[1]], b, [a[0], b[1]]];

// ---- niveles (m sobre la vereda) --------------------------------------------
const PB_PISO = 0.9; // piso terminado de planta baja (+0,90 en la lámina)
const LOSA = 0.2;
const N1 = 3.5;
const N2 = 6.1;
const N3 = 8.7;
const ALTO = 2.4; // de piso a fondo de losa
const AZOTEA = 11.55;
const TANQUE = 14.9;
const SUM_TECHO = 12.29;

// ---- líneas de fachada sobre Arenal Grande (en la planta) -------------------
/** Línea de propiedad: de (4.39, 24.22) a (33.27, 21.57). */
const LP = (x: number) => 24.22 - (x - 4.39) * (2.65 / 28.88);
/** Fachada de los niveles 1 a 3: vuela 0,75 m sobre la vereda. */
const F = (x: number) => 24.07 - 0.0906 * (x - 13.18);
/** Fondo de los balcones hundidos (1,76 m detrás de la fachada). */
const FR = (x: number) => F(x) - 1.76;
/** Nivel 3 entre la azotea y la escalera: retirado 0,75 m. */
const F3 = (x: number) => F(x) - 0.75;
/** Canto de losa y baranda. */
const R = (x: number) => F(x) + 0.13;
const en = (x: number, f: (x: number) => number): XY => [x, f(x)];

// ---- estilos -----------------------------------------------------------------
const HOR: Estilo = { sup: 'c-h1', e: 'c-h2', s: 'c-h3', sil: 'l-sil', ari: 'l-ari' };
const LAD: Estilo = { sup: 'c-l1', e: 'c-l2', s: 'c-l3', sil: 'l-sil', ari: 'l-ari' };
const VEC: Estilo = { sup: 'c-n1', e: 'c-n2', s: 'c-n3', sil: 'l-nsil', ari: 'l-nari' };
const OSC: Estilo = { sup: 'c-k1', e: 'c-k2', s: 'c-k3', sil: 'l-usil', ari: 'l-uari' };
const BASE: Estilo = { sup: 'c-calle', e: 'c-z2', s: 'c-z3', sil: 'l-sil', ari: 'l-ari' };
const BLANCO = EST.obra;
const BAR = EST.baranda;

// ---- ventanas del proyecto: [x0, y0, x1, y1, antepecho] · dintel a 2,20 ----
type Vano = readonly [number, number, number, number, number];
const VANOS_PB: Vano[] = [
  [24.27, 22.31, 26.86, 22.08, 1], [21.84, 21.53, 23.63, 21.37, 0], [16, 23.06, 18.59, 22.83, 1],
  [19.05, 21.78, 20.84, 21.62, 0], [5.08, 24.06, 6.87, 23.89, 1], [7.84, 22.8, 9.63, 22.64, 0],
  [13.11, 23.33, 15.7, 23.09, 1], [10.68, 22.54, 12.48, 22.38, 0], [17.86, 14.28, 18.03, 11.68, 0],
  [27.51, 22.02, 29.3, 21.86, 1], [32.18, 16.55, 32.18, 16.95, 1], [29.93, 19.27, 31.48, 19.27, 0],
  [10.89, 14.63, 11.07, 12.03, 0], [12.11, 11.42, 12.23, 9.63, 0], [13.47, 15.11, 15.96, 14.88, 1.6],
  [18.55, 4.8, 18.55, 7.4, 0], [17.2, 9.95, 17.32, 8.16, 0], [32.18, 18.05, 32.18, 18.45, 1],
  [33.07, 10.8, 33.07, 12.6, 0], [34.09, 10.21, 34.29, 7.71, 1],
];
const VANOS_TIPO: Vano[] = [
  [24.34, 23.06, 26.93, 22.82, 0.15], [21.84, 21.53, 23.63, 21.37, 0], [5.08, 24.06, 6.87, 23.89, 1],
  [7.84, 22.8, 9.63, 22.64, 0], [12.11, 11.42, 12.23, 9.63, 1], [10.89, 14.63, 11.07, 12.03, 0],
  [16.07, 23.81, 18.66, 23.58, 0.15], [19.05, 21.78, 20.84, 21.62, 0], [13.18, 24.07, 15.77, 23.84, 0.15],
  [10.68, 22.54, 12.48, 22.38, 0], [33.61, 5.15, 33.61, 6.95, 0], [33.61, 15.96, 33.61, 18.56, 0],
  [32.12, 22.35, 33.92, 22.19, 1], [27.18, 22.8, 29.61, 22.58, 0.15], [30.43, 22.51, 30.83, 22.47, 1],
  [34.82, 13.01, 35.03, 10.41, 0.15], [33.61, 13.5, 33.61, 15.3, 0], [13.47, 15.11, 15.96, 14.88, 1.6],
  [18.55, 4.8, 18.55, 7.4, 0], [17.2, 9.95, 17.32, 8.15, 1], [17.86, 14.28, 18.03, 11.68, 0],
  [35.05, 10.2, 35.26, 7.6, 0.15],
];
const VANOS_N3: Vano[] = [
  [9.74, 14.55, 9.92, 11.96, 1.8], [14.07, 23.24, 15.87, 23.08, 0], [19.05, 21.78, 20.84, 21.62, 0],
  [16.68, 23, 18.47, 22.84, 0], [13.11, 19.71, 13.35, 22.3, 0], [33.61, 5.15, 33.61, 6.95, 0],
  [34.82, 13.01, 35.03, 10.41, 0.15], [33.61, 13.5, 33.61, 15.3, 0], [24.34, 23.06, 26.93, 22.82, 0.15],
  [21.84, 21.53, 23.63, 21.37, 0], [33.61, 15.96, 33.61, 18.56, 0], [32.12, 22.35, 33.92, 22.19, 1],
  [27.18, 22.8, 29.61, 22.58, 0.15], [30.43, 22.51, 30.83, 22.47, 1], [13.47, 15.11, 15.96, 14.88, 1.6],
  [11.09, 11.73, 11.25, 9.23, 1], [10.89, 14.63, 11.07, 12.03, 1], [5.94, 16.66, 9.35, 16.89, 0],
  [10.81, 17.66, 10.85, 18.06, 1], [24.15, 5.23, 24.15, 7.03, 0], [18.15, 9.95, 18.27, 8.15, 0],
  [17.86, 14.28, 18.03, 11.68, 0], [35.05, 10.2, 35.26, 7.6, 0.15], [6.5, 11.55, 8.76, 11.7, 0],
];
const DINTEL = 2.2;

// ---- caras visibles y lo que se dibuja sobre ellas --------------------------
interface Cara {
  p: XY;
  u: XY; // dirección a lo largo de la cara
  n: XY; // normal hacia afuera
  largo: number;
  at: (s: number, z: number) => V3;
}

const areaFirmada = (pts: readonly XY[]) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};

/** Caras de un prisma (planta en coordenadas del motor) que miran a la cámara. */
function carasVisibles(planta: XY[], T: V3): Cara[] {
  const pl = areaFirmada(planta) < 0 ? [...planta].reverse() : planta;
  const out: Cara[] = [];
  for (let i = 0; i < pl.length; i++) {
    const p = pl[i];
    const q = pl[(i + 1) % pl.length];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const largo = Math.hypot(dx, dy);
    if (largo < 1e-6) continue;
    const u: XY = [dx / largo, dy / largo];
    const n: XY = [u[1], -u[0]];
    if (n[0] * T[0] + n[1] * T[1] <= 1e-6) continue;
    out.push({ p, u, n, largo, at: (s, z) => [p[0] + u[0] * s, p[1] + u[1] * s, z] });
  }
  return out;
}

type Hueco = readonly [number, number, number, number]; // s0 s1 z0 z1

/** Vidrio + marco + montantes (+ reja, + reflejo) sobre una cara. */
function ventana(c: Cara, s0: number, s1: number, z0: number, z1: number, k: number, reja = false): Prim[] {
  const a = c.at;
  const out: Prim[] = [
    PL('c-vo', a(s0, z0), a(s1, z0), a(s1, z1), a(s0, z1)),
    L('l-mar', a(s0, z0), a(s1, z0), a(s1, z1), a(s0, z1), a(s0, z0)),
  ];
  const w = s1 - s0;
  const partes = w > 2.2 ? 3 : w > 1.1 ? 2 : 1;
  for (let i = 1; i < partes; i++) out.push(L('l-mar', a(s0 + (w * i) / partes, z0), a(s0 + (w * i) / partes, z1)));
  if (reja)
    for (let s = s0 + 0.22; s < s1 - 0.1; s += 0.22) out.push(L('l-reja', a(s, z0), a(s, z1)));
  else if (k % 2 === 0) {
    // reflejo: dos diagonales cortas, ventana por medio (convención de dibujo)
    for (const d of [0, 0.22]) out.push(L('l-ref', a(s0 + w * 0.2 + d, z0 + (z1 - z0) * 0.32), a(s0 + w * 0.36 + d, z0 + (z1 - z0) * 0.6)));
  }
  return out;
}

/** Hiladas de ladrillo: líneas horizontales cada `paso`, cortadas en los huecos. */
function hiladas(c: Cara, s0: number, s1: number, z0: number, z1: number, huecos: Hueco[], paso = 0.3): Prim[] {
  const out: Prim[] = [];
  for (let z = z0 + paso; z < z1 - 0.06; z += paso) {
    let tramos: [number, number][] = [[s0, s1]];
    for (const [h0, h1, hz0, hz1] of huecos) {
      if (z <= hz0 - 0.02 || z >= hz1 + 0.02) continue;
      tramos = tramos.flatMap(([a, b]) => {
        const r: [number, number][] = [];
        if (h0 > a) r.push([a, Math.min(b, h0 - 0.04)]);
        if (h1 < b) r.push([Math.max(a, h1 + 0.04), b]);
        return r.filter(([p, q]) => q - p > 0.08);
      });
    }
    for (const [a, b] of tramos) out.push(L('l-lad', c.at(a, z), c.at(b, z)));
  }
  return out;
}

/** Ubica cada vano del proyecto en la cara visible sobre la que cae (a menos
 *  de 40 cm de su plano) y lo dibuja; devuelve también los huecos por cara. */
function vanosSobre(planta: XY[], T: V3, vanos: Vano[], piso: number, reja: boolean, k0 = 0) {
  const caras = carasVisibles(planta, T);
  const extras: Prim[] = [];
  const porCara = new Map<Cara, Hueco[]>(caras.map((c) => [c, []]));
  let k = k0;
  for (const [x0, y0, x1, y1, ant] of vanos) {
    const a = M([x0, y0]);
    const b = M([x1, y1]);
    for (const c of caras) {
      const loc = (q: XY) => {
        const dx = q[0] - c.p[0];
        const dy = q[1] - c.p[1];
        return [dx * c.u[0] + dy * c.u[1], dx * c.n[0] + dy * c.n[1]];
      };
      const [sa, da] = loc(a);
      const [sb, db] = loc(b);
      if (Math.abs(da) > 0.4 || Math.abs(db) > 0.4) continue;
      const s0 = Math.max(0.05, Math.min(sa, sb));
      const s1 = Math.min(c.largo - 0.05, Math.max(sa, sb));
      if (s1 - s0 < 0.3) continue;
      const z0 = piso + ant;
      const z1 = piso + DINTEL;
      extras.push(...ventana(c, s0, s1, z0, z1, k++, reja));
      porCara.get(c)!.push([s0, s1, z0, z1]);
      break;
    }
  }
  return { caras, extras, porCara };
}

// ---- piezas ------------------------------------------------------------------
const quad = (pts: XY[], z0: number, z1: number, estilo: Estilo, fase: number, mas: Partial<Solido> = {}): Solido =>
  prisma(Ms(pts), z0, z1, estilo, fase, mas);

/** Banda delgada a lo largo de p→q (baranda, pretil), del lado de `adentro`. */
function banda(p: XY, q: XY, ancho: number, adentro: XY): XY[] {
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  const l = Math.hypot(dx, dy);
  let nx = -dy / l;
  let ny = dx / l;
  if ((adentro[0] - p[0]) * nx + (adentro[1] - p[1]) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return [p, q, [q[0] + nx * ancho, q[1] + ny * ancho], [p[0] + nx * ancho, p[1] + ny * ancho]];
}
const CENTRO: XY = [22, 14]; // un punto adentro del edificio, para orientar bandas

/** Volumen de un nivel con sus ventanas. */
function volumen(pts: XY[], piso: number, vanos: Vano[], fase: number, T: V3, estilo = HOR, k0 = 0): Solido {
  const planta = Ms(pts);
  const { extras } = vanosSobre(planta, T, vanos, piso, false, k0);
  return prisma(planta, piso, piso + ALTO, estilo, fase, { extras });
}

/** Losa de los niveles 1 a 3 (canto blanco a la vista, con los balcones). */
const PLACA: XY[] = [
  [7.55, 8.78], [12.25, 9.07], [12.25, 15.2], [16.8, 14.77], [17.01, 11.52], [17.32, 7.4], [17.5, 4.55],
  [34.66, 4.55], [34.56, 5.1], [35.56, 5.1], [35.17, 10.3], [34.72, 15.81], [34.49, 18.6],
  en(34.21, R), en(7.59, R), [7.55, 23.95],
];

/** Piezas convexas de los niveles 1 y 2 (iguales). */
const PIEZAS_TIPO: XY[][] = [
  [[7.55, 8.78], [12.25, 9.07], en(12.25, FR), en(7.55, FR)], // ala oeste + balcón hundido
  [[12.25, 15.2], [18.65, 14.6], en(18.65, F), en(12.25, F)], // frente sobre Arenal
  [[17.35, 7.4], [18.65, 7.4], [18.65, 14.6], [16.95, 14.75]], // núcleo, lado del patio
  [[18.65, 4.62], [24, 4.62], en(24, FR), en(18.65, FR)], // detrás del balcón hundido
  [[24, 4.62], [33.6, 4.62], en(33.6, F), en(24, F)], // cuerpo hacia la esquina
  [[33.6, 7.45], [35.27, 7.45], [34.82, 13.05], [33.6, 13.05]], // bow sobre Chaná
  [[33.6, 18.6], [34.45, 18.6], en(34.2, F), en(33.6, F)], // esquina
];

/** Piezas convexas del nivel 3: al oeste está la azotea transitable. */
const PIEZAS_N3: XY[][] = [
  [[10.85, 15.33], [13.4, 15.1], [13.4, 17.3], [10.85, 17.3]], // paso a la azotea
  [[13.4, 15.1], [18.65, 14.6], en(18.65, F3), en(13.4, F3)],
  [[18.25, 7.6], [18.65, 7.6], [18.65, 14.6], [18.0, 14.66]],
  [[18.65, 7.6], [24, 7.6], en(24, FR), en(18.65, FR)],
  [[24, 4.62], [33.6, 4.62], en(33.6, F), en(24, F)],
  [[33.6, 7.45], [35.27, 7.45], [34.82, 13.05], [33.6, 13.05]],
  [[33.6, 18.6], [34.45, 18.6], en(34.2, F), en(33.6, F)],
];

/** Barandas de vidrio, en paños de no más de 3 m: una banda de 20 m de largo
 *  y 5 cm de ancho, vista desde un giro cualquiera, arma ciclos en el orden
 *  del pintor con las piezas que tiene detrás. */
function barandas(piso: number, oeste: number, fase: number): Solido[] {
  const z1 = piso + 1;
  const o: Solido[] = [];
  const panos = (p: XY, q: XY, adentro: XY) => {
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3));
    for (let i = 0; i < n; i++) {
      const a: XY = [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
      const b: XY = [p[0] + ((q[0] - p[0]) * (i + 1)) / n, p[1] + ((q[1] - p[1]) * (i + 1)) / n];
      o.push(quad(banda(a, b, 0.05, adentro), piso, z1, BAR, fase, { sinSombra: true }));
    }
  };
  panos(en(oeste, R), en(29.66, R), CENTRO);
  panos([35.56, 5.1], [34.49, 18.6], CENTRO);
  panos([34.56, 5.1], [35.5, 5.1], [35, 8]);
  return o;
}

// ---- planta baja: ladrillo, esquina hueca, portón ---------------------------
function plantaBaja(T: V3): Item[] {
  const it: Item[] = [];
  const pts: XY[] = [
    [7.55, 8.78], [13.99, 9.17], [14.45, 4.55], [34.66, 4.55], [33.97, 13.05], [32.2, 13.05],
    [32.2, 19.35], [29.75, 19.35], en(29.75, LP), en(7.55, LP),
  ];
  const planta = Ms(pts);
  const { caras, extras, porCara } = vanosSobre(planta, T, VANOS_PB, PB_PISO, true);
  const cara = (a: XY, b: XY) =>
    caras.find((c) => {
      const pa = M(a);
      const pb = M(b);
      return Math.hypot(c.p[0] - pa[0], c.p[1] - pa[1]) < 0.01 || Math.hypot(c.p[0] - pb[0], c.p[1] - pb[1]) < 0.01;
    });
  const sobre = (c: Cara | undefined, xy: XY) => {
    if (!c) return 0;
    const q = M(xy);
    return (q[0] - c.p[0]) * c.u[0] + (q[1] - c.p[1]) * c.u[1];
  };
  // Arenal Grande: los patios de las unidades del frente asoman por encima del
  // muro de 1 m (huecos oscuros)
  const arenal = cara(en(7.55, LP), en(29.75, LP));
  if (arenal) {
    for (const [xa, xb] of [[7.62, 12.87], [18.8, 24.02]] as const) {
      const s0 = Math.min(sobre(arenal, en(xa, LP)), sobre(arenal, en(xb, LP)));
      const s1 = Math.max(sobre(arenal, en(xa, LP)), sobre(arenal, en(xb, LP)));
      extras.push(PL('c-hueco', arenal.at(s0, 1.9), arenal.at(s1, 1.9), arenal.at(s1, 3.3), arenal.at(s0, 3.3)));
      extras.push(L('l-mar', arenal.at(s0, 3.3), arenal.at(s0, 1.9), arenal.at(s1, 1.9), arenal.at(s1, 3.3)));
      porCara.get(arenal)!.push([s0, s1, 1.9, 3.3]);
    }
  }
  // Chaná: portón del garaje y el vidrio del hall
  const chana = cara([34.66, 4.55], [33.97, 13.05]);
  if (chana) {
    const s = (y: number) => sobre(chana, [34.66 - (y - 4.55) * (0.69 / 8.5), y]);
    const [g0, g1] = [Math.min(s(4.8), s(7.55)), Math.max(s(4.8), s(7.55))];
    extras.push(PL('c-hueco', chana.at(g0, 0), chana.at(g1, 0), chana.at(g1, 2.7), chana.at(g0, 2.7)));
    extras.push(L('l-mar', chana.at(g0, 0), chana.at(g0, 2.7), chana.at(g1, 2.7), chana.at(g1, 0)));
    for (let a = g0 + 0.14; a < g1 - 0.05; a += 0.14) extras.push(L('l-reja', chana.at(a, 0), chana.at(a, 2.7)));
    porCara.get(chana)!.push([g0, g1, 0, 2.7]);
    const [h0, h1] = [Math.min(s(10.6), s(12.8)), Math.max(s(10.6), s(12.8))];
    extras.push(...ventana(chana, h0, h1, PB_PISO + 1, PB_PISO + DINTEL, 1, true));
    porCara.get(chana)!.push([h0, h1, PB_PISO + 1, PB_PISO + DINTEL]);
  }
  // la puerta del hall, en el fondo de la esquina hueca
  const hall = cara([32.2, 13.05], [32.2, 19.35]);
  if (hall) {
    const [h0, h1] = [Math.min(sobre(hall, [32.2, 13.4]), sobre(hall, [32.2, 15.5])), Math.max(sobre(hall, [32.2, 13.4]), sobre(hall, [32.2, 15.5]))];
    extras.push(...ventana(hall, h0, h1, 0.5, 3.0, 0));
  }
  // ladrillo: hiladas sobre las dos fachadas a la calle
  for (const c of [arenal, chana]) if (c) extras.push(...hiladas(c, 0, c.largo, 0, 3.3, porCara.get(c)!));
  it.push(prisma(planta, 0, N1 - LOSA, LAD, 2, { extras }));

  // muro de la ochava (1,90 m) delante del patio de la unidad de la esquina
  const ochava = banda(en(29.75, LP), [32.2, 19.35], 0.18, [33.5, 21]);
  const pOch = Ms(ochava);
  const cOch = carasVisibles(pOch, T).sort((a, b) => b.largo - a.largo)[0];
  it.push(prisma(pOch, 0, 1.9, LAD, 2, { extras: cOch ? hiladas(cOch, 0, cOch.largo, 0, 1.9, []) : [] }));
  // columnas de la esquina, bajo el cuerpo que vuela
  for (const [x, y] of [[33.85, 21.9], [33.72, 18.8]] as XY[])
    it.push(quad([[x - 0.09, y - 0.09], [x + 0.09, y - 0.09], [x + 0.09, y + 0.09], [x - 0.09, y + 0.09]], 0, N1 - LOSA, OSC, 2));
  return it;
}

// ---- ala oeste: ladrillo de arriba abajo, SUM y azotea transitable ----------
function alaOeste(T: V3): Item[] {
  const it: Item[] = [];
  // el cuerpo de ladrillo sobre la medianera oeste (PB a N2)
  const torre = Ms([[5.42, 8.65], [7.55, 8.78], en(7.55, LP), en(4.39, LP)]);
  {
    const vanos: Prim[] = [];
    const caras = carasVisibles(torre, T);
    const sur = caras.sort((a, b) => b.largo - a.largo)[0];
    const huecos: Hueco[] = [];
    for (const piso of [PB_PISO, N1, N2]) {
      const r = vanosSobre(torre, T, [[5.08, 24.06, 6.87, 23.89, 1]], piso, false, piso === N1 ? 1 : 0);
      vanos.push(...r.extras);
      for (const h of r.porCara.values()) huecos.push(...h);
    }
    if (sur) vanos.push(...hiladas(sur, 0, sur.largo, 0, N3, huecos));
    it.push(prisma(torre, 0, N3, LAD, 2, { extras: vanos }));
  }
  // pretiles de ladrillo de la azotea transitable (1 m)
  it.push(quad([en(4.39, LP), en(7.55, LP), [7.55, LP(7.55) - 0.2], [4.402, LP(4.402) - 0.2]], N3, N3 + 1, LAD, 4));
  it.push(quad([[4.848, 17.3], [5.048, 17.3], [4.62, 23.95], [4.405, 23.97]], N3, N3 + 1, LAD, 4));
  // SUM y sala de cowork (N3), de ladrillo, con su gran vidriado a la azotea
  const sum: XY[] = [[5.57, 8.804], [5.026, 16.903], [10.615, 17.279], [10.789, 14.67], [11.157, 9.179]];
  {
    const planta = Ms(sum);
    const { caras, extras, porCara } = vanosSobre(planta, T, VANOS_N3, N3, false);
    for (const c of caras) extras.push(...hiladas(c, 0, c.largo, N3, SUM_TECHO, porCara.get(c)!));
    // cubierta liviana: chapa, nervada de norte a sur
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const a: XY = [5.57 + (11.157 - 5.57) * t, 8.804 + (9.179 - 8.804) * t];
      const b: XY = [5.026 + (10.615 - 5.026) * t, 16.903 + (17.279 - 16.903) * t];
      const [pa, pb] = [M(a), M(b)];
      extras.push(L('l-chapa', [pa[0], pa[1], SUM_TECHO], [pb[0], pb[1], SUM_TECHO]));
    }
    it.push(prisma(planta, N3, SUM_TECHO, LAD, 4, { extras }));
  }
  // muro cortafuego (50 cm) que corona el SUM por tres lados
  it.push(quad([[5.291, 8.485], [4.74, 16.684], [5.04, 16.704], [5.57, 8.804]], SUM_TECHO, SUM_TECHO + 0.5, LAD, 4));
  it.push(quad([[5.291, 8.485], [11.379, 8.847], [11.157, 9.179], [5.57, 8.804]], SUM_TECHO, SUM_TECHO + 0.5, LAD, 4));
  it.push(quad([[11.157, 9.179], [11.379, 8.847], [11.038, 15.229], [10.882, 17.297], [10.615, 17.279], [10.789, 14.67]], SUM_TECHO, SUM_TECHO + 0.5, LAD, 4));
  // cantero a lo largo del pretil oeste, con sus plantas
  it.push(quad([[5.0, 18.8], [5.8, 18.85], [5.45, 23.8], [4.64, 23.85]], N3, N3 + 0.45, BLANCO, 5));
  const plantas: [number, number, number][] = [
    [5.46, 19.4, 0.38], [5.4, 20.5, 0.36], [5.34, 21.6, 0.38], [5.28, 22.7, 0.34],
  ];
  plantas.forEach(([x, y, r], i) => {
    const q = M([x, y]);
    it.push(mata(q[0], q[1], N3 + 0.45, r, 6, null, 11 + i));
  });
  for (const [x, y, r] of [[6.9, 22.6, 0.5], [7.4, 19.6, 0.45]] as const) {
    const q = M([x, y]);
    it.push(mata(q[0], q[1], N3, r, 6, null, 21 + x));
  }
  // pérgola de perfiles entre el SUM y la azotea
  const vigas: [number, number, number, number][] = [
    [5.4, 18.304, 5.497, 16.939], [5.979, 18.343, 6.0705, 16.9735], [6.5523, 18.3813, 6.6438, 17.0118],
    [7.1256, 18.4196, 7.2171, 17.0501], [7.6989, 18.4579, 7.7904, 17.0884], [8.2722, 18.4962, 8.3637, 17.1267],
    [8.8455, 18.5345, 8.937, 17.165], [9.4188, 18.5728, 9.5103, 17.2033], [9.9921, 18.6111, 10.0836, 17.2416],
  ];
  for (const [xa, ya, xb, yb] of vigas) {
    const k = 0.035 / Math.hypot(xb - xa, yb - ya);
    const b: XY = [xb - (xb - xa) * k * 1.5, yb - (yb - ya) * k * 1.5]; // despegada del muro
    it.push(quad(banda([xa, ya], b, 0.07, [xa + 1, ya]), 10.85, 11.0, OSC, 5, { sinSombra: true }));
  }
  it.push(quad(banda([4.98, 18.33], [9.84, 18.66], 0.1, [7, 17]), 10.72, 10.85, OSC, 5));
  for (const [x, y] of [[5.2, 18.42], [9.75, 18.72]] as XY[])
    it.push(quad([[x - 0.06, y - 0.06], [x + 0.06, y - 0.06], [x + 0.06, y + 0.06], [x - 0.06, y + 0.06]], N3, 10.72, OSC, 5));
  return it;
}

// ---- azotea: losa que vuela, alero sobre la terraza, tanques ----------------
function azotea(): Item[] {
  const it: Item[] = [];
  // en tres piezas que no se envuelven entre sí (ver la nota del principio):
  // el alero sobre la terraza oeste, el paso al SUM y el resto de la azotea
  const alero: XY[] = [[7.569, 24.733], [13.421, 24.202], [13.295, 22.808], [7.443, 23.339]];
  const paso: XY[] = [[11.038, 15.229], [13.1, 15.04], [12.95, 17.32], [10.882, 17.297]];
  const losa: XY[] = [
    [24.047, 4.403], [24.047, 7.554], [18.448, 7.554], [18.448, 14.556], [13.1, 15.04],
    [12.95, 17.32], [13.295, 22.808], [13.421, 24.202], [34.212, 22.315], [35.614, 5.053], [34.611, 5.053],
    [34.663, 4.403],
  ];
  // borde interior del pretil, dibujado sobre la azotea
  const pretil: XY[] = [
    [34.437, 4.704], [34.393, 5.253], [35.397, 5.253], [34.026, 22.13], [13.603, 23.985], [13.086, 18.306],
    [10.994, 18.496], [10.9, 17.297], [11.033, 15.43], [18.638, 14.739], [18.638, 7.754], [24.247, 7.754], [24.247, 4.704],
  ];
  const pr = Ms(pretil).map(([x, y]) => [x, y, AZOTEA] as V3);
  it.push(prisma(Ms(losa), N3 + ALTO, AZOTEA, BLANCO, 4, { extras: [L('l-fin', ...pr, pr[0])] }));
  it.push(quad(alero, N3 + ALTO, AZOTEA, BLANCO, 4), quad(paso, N3 + ALTO, AZOTEA, BLANCO, 4));
  // las dos columnas del alero
  for (const [x, y] of [[8.849, 23.738], [11.096, 23.535]] as XY[])
    it.push(quad([[x - 0.09, y - 0.09], [x + 0.09, y - 0.09], [x + 0.09, y + 0.09], [x - 0.09, y + 0.09]], N3, N3 + ALTO, OSC, 4));
  // tanques de agua
  const tapas: Prim[] = [];
  for (const t of [
    [[26.348, 7.854], [26.198, 7.703], [24.398, 7.703], [24.247, 7.854], [24.247, 10.565], [24.398, 10.715], [26.198, 10.715], [26.348, 10.565]],
    [[26.198, 13.875], [26.348, 13.726], [26.348, 11.015], [26.198, 10.864], [24.398, 10.864], [24.247, 11.015], [24.247, 13.726], [24.398, 13.875]],
  ] as XY[][]) {
    const q = Ms(t).map(([x, y]) => [x, y, TANQUE] as V3);
    tapas.push(L('l-fin', ...q, q[0]));
  }
  it.push(quad([[26.497, 7.554], [24.098, 7.554], [24.098, 14.026], [26.497, 14.026]], AZOTEA, TANQUE, BLANCO, 4, { extras: tapas }));
  return it;
}

// ---- el entorno: tablero, veredas, linderos, alumbrado, árboles, gente -------
function recortaLinea(pts: XY[], [a, b]: [XY, XY]): XY[][] {
  // Liang–Barsky tramo por tramo; junta los tramos seguidos
  const out: XY[][] = [];
  let cur: XY[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [p, q] = [pts[i], pts[i + 1]];
    const d: XY = [q[0] - p[0], q[1] - p[1]];
    let t0 = 0;
    let t1 = 1;
    const lados: [number, number][] = [
      [-d[0], p[0] - a[0]], [d[0], b[0] - p[0]], [-d[1], p[1] - a[1]], [d[1], b[1] - p[1]],
    ];
    let fuera = false;
    for (const [pp, qq] of lados) {
      if (Math.abs(pp) < 1e-12) {
        if (qq < 0) fuera = true;
        continue;
      }
      const r = qq / pp;
      if (pp < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
    }
    if (fuera || t0 > t1) {
      if (cur.length > 1) out.push(cur);
      cur = [];
      continue;
    }
    const A: XY = [p[0] + d[0] * t0, p[1] + d[1] * t0];
    const B: XY = [p[0] + d[0] * t1, p[1] + d[1] * t1];
    if (!cur.length) cur.push(A);
    cur.push(B);
    if (t1 < 1) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

function tablero(T: V3): Solido {
  const ex: Prim[] = [];
  const suelo = (pts: XY[], c: string) => {
    const r = recortar(pts, TABLERO);
    if (r.length > 2) ex.push(PL(c, ...Ms(r).map(([x, y]) => [x, y, 0] as V3)));
  };
  const linea = (pts: XY[], c: string) => {
    for (const tramo of recortaLinea(pts, TABLERO)) ex.push(L(c, ...Ms(tramo).map(([x, y]) => [x, y, 0] as V3)));
  };
  // canto del tablero: la capa de calle sobre el zócalo, en los lados que se ven
  for (const c of carasVisibles(Ms(esquinas(TABLERO)), T)) ex.push(L('l-fin', c.at(0, -0.16), c.at(c.largo, -0.16)));
  // aislada: los linderos quedan dibujados en el suelo, sin volumen
  if (AISLADA) for (const [p] of LINDEROS) linea([...p, p[0]], 'l-nari');
  // veredas de Arenal Grande y de Chaná (con la esquina redondeada)
  const curva: XY[] = [
    [32.97, 24.75], [33.35, 24.7], [33.72, 24.61], [34.09, 24.48], [34.43, 24.31], [34.76, 24.12], [35.07, 23.89],
    [35.35, 23.63], [35.61, 23.34], [35.83, 23.03], [36.03, 22.7], [36.19, 22.36], [36.31, 21.99], [36.4, 21.62], [36.45, 21.24],
  ];
  suelo([[33.26, 21.56], [-3, 24.9], [-3, 28.05], ...curva, [38.59, -5], [35.44, -5]], 'c-acera');
  // el suelo de la esquina hueca, bajo el cuerpo que vuela
  suelo([[32.2, 13.05], [33.97, 13.05], [33.27, 21.57], en(29.75, LP), [32.2, 19.35]], 'c-acera');
  linea([[-3, 28.05], ...curva, [38.59, -5]], 'l-cordon');
  linea([[-3, 28.21], [32.99, 24.91], [33.77, 24.76], [34.51, 24.46], [35.17, 24.01], [35.73, 23.44], [36.17, 22.78], [36.47, 22.04], [36.61, 21.25], [38.75, -5]], 'l-fin');
  // cebra sobre Arenal Grande y línea de detención
  for (let i = 0; i < 8; i++) {
    const y0 = 25.83 + i * 1.045;
    const y1 = y0 + 0.5;
    suelo([[27.95 + i * 0.1, y0], [27.99 + i * 0.1, y1], [30.98 + i * 0.1, y1 - 0.27], [30.93 + i * 0.1, y0 - 0.28]], 'c-cebra');
  }
  suelo([[26.65, 25.89], [27.04, 30.13], [27.43, 30.09], [27.05, 25.86]], 'c-cebra');
  return prisma(Ms(esquinas(TABLERO)), -1.1, 0, BASE, 1, { extras: ex });
}

const LINDEROS: [XY[], number][] = [
  [[[5.42, 8.65], [4.39, 24.22], [-7.5, 25.3], [-6, 8.2]], 7.6],
  [[[5.42, 8.65], [13.99, 9.17], [14.45, 4.55], [14.6, -7], [5.2, -7], [5, 8.62]], 6.8],
  [[[14.45, 4.55], [34.66, 4.55], [35.5, -6.5], [14.6, -6.5]], 9.2],
];
function linderos(): Item[] {
  if (AISLADA) return [];
  return LINDEROS.map(([p, h]) => prisma(Ms(recortar(p, TABLERO)), 0, h, VEC, 1, { fondo: true }));
}

function farol(x: number, y: number, n: XY): Grupo {
  const [X, Y] = M([x, y]);
  const nn = MV(n);
  const H = 6.2;
  const brazo = 1.5;
  const xb = X + nn[0] * brazo;
  const yb = Y + nn[1] * brazo;
  return {
    t: 'g',
    fase: 6,
    caja: { x0: Math.min(X, xb) - 0.1, y0: Math.min(Y, yb) - 0.1, z0: 0, x1: Math.max(X, xb) + 0.1, y1: Math.max(Y, yb) + 0.1, z1: H + 0.1 },
    sombra: [[[X - 0.06, Y], [X + 0.06, Y], [X + 0.06 + H * SOL[0], Y + H * SOL[1]], [X - 0.06 + H * SOL[0], Y + H * SOL[1]]]],
    prims: () => [
      L('l-farol', [X, Y, 0], [X, Y, H], [xb, yb, H - 0.15]),
      L('l-farol2', [xb - nn[0] * 0.25, yb - nn[1] * 0.25, H - 0.12], [xb + nn[0] * 0.1, yb + nn[1] * 0.1, H - 0.18]),
    ],
  };
}

function ambiente(): Item[] {
  const it: Item[] = [];
  const a1 = M(AISLADA ? [2.0, 27.2] : [0.4, 26.7]);
  const a2 = M(AISLADA ? [38.4, 2.5] : [37.5, 0.9]);
  it.push(arbol(a1[0], a1[1], 7.2, 2.4, 6, SOL, 3));
  it.push(arbol(a2[0], a2[1], 7.8, 2.7, 6, SOL, 7));
  it.push(farol(16.1, 26.01, [0.09, 1]), farol(31.34, 24.61, [0.09, 1]), farol(37.9, 7.2, [1, 0.08]));
  const gente: [number, number, number][] = [
    [10.9, 26.3, 0.06], [11.7, 26.0, -0.05], [22.6, 25.3, 0.08], [36.9, 12.5, 0], [35.6, 19.6, 0.05], [6.2, 26.2, 0],
  ];
  for (const [x, y, paso] of gente) {
    const q = M([x, y]);
    it.push(figura(q[0], q[1], 0, 6, SOL, paso));
  }
  return it;
}

export function maquetaChana(vista: Vista = VISTA_CHANA, { aislada = false, giro = 0 }: OpcionesChana = {}): Dibujo {
  AISLADA = aislada;
  TABLERO = aislada ? TABLERO_AISLADA : TABLERO_CALLE;
  COS = Math.cos((giro * Math.PI) / 180);
  SIN = Math.sin((giro * Math.PI) / 180);
  const T = proyeccion(vista).T;
  const ancho = TABLERO[1][0] - TABLERO[0][0];
  const fondo = TABLERO[1][1] - TABLERO[0][1];
  const items: Item[] = [...linderos(), ...plantaBaja(T), ...alaOeste(T)];
  // niveles 1 a 3: losa + piezas + barandas
  const niveles: [number, XY[][], Vano[], number][] = [
    [N1, PIEZAS_TIPO, VANOS_TIPO, 3],
    [N2, PIEZAS_TIPO, VANOS_TIPO, 3],
    [N3, PIEZAS_N3, VANOS_N3, 4],
  ];
  niveles.forEach(([piso, piezas, vanos, fase], i) => {
    items.push(quad(PLACA, piso - LOSA, piso, BLANCO, fase));
    piezas.forEach((p, j) => items.push(volumen(p, piso, vanos, fase, T, HOR, i + j)));
    items.push(...barandas(piso, piso === N3 ? 7.715 : 7.59, 5));
  });
  items.push(...azotea(), ...ambiente());
  return dibujar(
    {
      base: tablero(T),
      items,
      cortes: [],
      sol: SOL,
      recorteSombra: [
        [0, 0],
        [ancho, fondo],
      ],
      sueloSombra: aislada ? Ms(esquinas(TABLERO)) : undefined,
      claseSombra: 'c-sombra',
    },
    vista,
  );
}

/** Lo que la lámina necesita además del dibujo. */
const NORTE: XY = [-0.983, 0.182]; // el norte, en el motor con giro 0
export const LAMINA_CHANA = {
  titulo:
    'Maqueta de Chaná I, edificio de viviendas en la esquina de Chaná y Arenal Grande: ' +
    'planta baja de ladrillo, tres niveles de hormigón con balcones de vidrio y azotea.',
  escala: { x0: 2, y: -2.1, z: -1.1, largo: 10 },
  // el norte real: Chaná corre de este a oeste y la obra está en la esquina
  // noreste; en las coordenadas del motor el norte cae casi sobre −X
  norte: { c: [-3.6, 22] as XY, r: 1.3, dir: NORTE },
};

/** Todo lo que necesita `armarLamina` para la maqueta aislada en un giro.
 *  El encuadre es FIJO para cualquier giro: el del tablero barriendo su
 *  círculo, más la altura del edificio, así el dibujo no salta al girar. */
export function laminaChanaGiro(giro: number, vista: Vista = VISTA_CHANA) {
  const dibujo = maquetaChana(vista, { aislada: true, giro });
  const P = proyeccion(vista);
  const us: number[] = [];
  const vs: number[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    for (const [r, z] of [
      [RADIO, -1.1],
      [RADIO, 0],
      [RADIO * 0.72, 15.5],
    ] as const) {
      const [u, v] = P.p(CM[0] + r * Math.cos(a), CM[1] + r * Math.sin(a), z);
      us.push(u);
      vs.push(v);
    }
  }
  const x = Math.min(...us) - 4;
  const y = Math.min(...vs) - 4;
  const c = Math.cos((giro * Math.PI) / 180);
  const s = Math.sin((giro * Math.PI) / 180);
  return {
    dibujo,
    vista,
    titulo: LAMINA_CHANA.titulo,
    idTitulo: 'axo-chana',
    marco: { x, y, w: Math.max(...us) + 4 - x, h: Math.max(...vs) + 4 - y },
    // la escala y el norte quedan quietos, fuera del círculo que barre el
    // tablero; la flecha del norte sí gira con la maqueta
    escala: { x0: CM[0] - RADIO * 0.55, y: CM[1] - RADIO * 0.98, z: -1.1, largo: 10 },
    norte: {
      c: [CM[0] - RADIO * 0.98, CM[1] + RADIO * 0.62] as XY,
      r: 1.3,
      dir: [NORTE[0] * c - NORTE[1] * s, NORTE[0] * s + NORTE[1] * c] as XY,
    },
  };
}
