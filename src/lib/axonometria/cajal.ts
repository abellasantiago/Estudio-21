/*
 * Maqueta de Terrazas de Cajal — Ramón y Cajal 2462, La Blanqueada.
 * ---------------------------------------------------------------------------
 * La obra terminada, aislada sobre su tablero y lista para GIRAR (ver
 * `laminaCajalGiro`): planta baja con portones y el retiro jardinero al frente,
 * cinco niveles de vivienda —el frente con su marco blanco, balcones de reja
 * negra y la columna de madera de los parrilleros; el contrafrente angosto con
 * sus balcones corridos sobre los patios del nivel 1— y la azotea: SUM con su
 * terraza y alero, laundry, torre de tanques y chimeneas.
 *
 * Los números salen del modelo 3D del proyecto (el del showroom "Terrazas del
 * Cajal 360", armado sobre las láminas de albañilería PB, N1, N2–N5, N6 y N7 y
 * los cortes AA y BB). Están copiados acá, redondeados al centímetro.
 *
 * Coordenadas: las de ese modelo, en metros, en planta: `x` a lo largo del
 * lote, del fondo (−18,85) a la línea de edificación (13,8) y la vereda (22);
 * `z` de costado, de la medianera oblicua (z ≈ −5) a la recta (z = 6). `M()`
 * las pasa al motor y las gira. Las alturas son las del corte (vereda = 0).
 *
 * ⚠ Qué se modela y qué no. La maqueta se mira de afuera y entera, así que el
 * edificio son TRES prismas macizos de 2,9 a 16,3 m (el frente ancho, el
 * escalón y el contrafrente angosto) con las ventanas dibujadas encima, no
 * cinco niveles con sus tabiques: lo que no se ve no se dibuja. Lo que sí
 * lleva volumen es lo que asoma de las fachadas —losas de balcón, barandas,
 * el marco, la madera— y la azotea, que es lo que más se ve desde arriba.
 *
 * ⚠ Las mismas reglas del motor que en Chaná I: piezas CONVEXAS que se tocan y
 * no se cortan, y lo largo y finito (losas de balcón, pretiles, barandas,
 * medianeras) en tramos, si no, al girar, arma ciclos en el orden del pintor.
 * Acá los tramos son tan LARGOS como se pudo —barandas de ~4 m, la losa del
 * contrafrente entera, pretiles y medianera de ≤ 9 m—, porque cada pieza de
 * más es costo en cada cuadro del giro: con los tramos de 2 y 4 m de Chaná I
 * el armado tardaba un 25% más. Cada largo está verificado girando de a 1°,
 * de 0 a 359: cero avisos. Si se toca una pieza, se vuelve a verificar.
 */
import { dibujar, proyeccion } from './motor.ts';
import type { Dibujo, Estilo, Item, Prim, Solido, V3, Vista, XY } from './motor.ts';
import { EST, L, PL, arbol, figura, mata, prisma } from './piezas.ts';
import { banda, carasVisibles, recortaLinea, ventana } from './maqueta.ts';

/** La misma cámara que Chaná I: las dos maquetas se ven a la misma escala. */
export const VISTA_CAJAL: Vista = { az: 35, el: 40, esc: 11 };
const SOL: XY = [0.36, -0.78];

// ---- planta → motor ---------------------------------------------------------
/** El tablero, en coordenadas de la planta: el lote, la vereda y un poco de
 *  calle al frente; los linderos de costado. */
const TABLERO: [XY, XY] = [
  [-20.4, -8.2],
  [24.6, 8.4],
];
const CG: XY = [(TABLERO[0][0] + TABLERO[1][0]) / 2, (TABLERO[0][1] + TABLERO[1][1]) / 2];
const RADIO = Math.hypot(TABLERO[1][0] - CG[0], TABLERO[1][1] - CG[1]);
const CM: XY = [RADIO, RADIO];
/** Giro de partida: el frente mira al "sur" del motor (a la cámara) y la
 *  medianera oblicua, la que queda a la vista sobre el vecino, al "este". */
const A0 = -90;

let COS = 1;
let SIN = 0;
/** Planta → motor. (x, z) del modelo es un sistema que gira al revés que el
 *  del motor: z se da vuelta. */
const M = ([x, z]: XY): XY => {
  const u = x - CG[0];
  const v = CG[1] - z;
  return [CM[0] + u * COS - v * SIN, CM[1] + u * SIN + v * COS];
};
const Ms = (pts: readonly XY[]): XY[] => pts.map(M);
const esquinas = ([a, b]: [XY, XY]): XY[] => [a, [b[0], a[1]], b, [a[0], b[1]]];
const rectP = (x0: number, z0: number, x1: number, z1: number): XY[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];

// ---- el lote y los niveles ----------------------------------------------------
/** Medianera oblicua: de (−18,85; −1,99) a (18,3; −5,66). */
const ZS = (x: number) => -1.99 - 0.098788 * (x + 18.85);
const ob = (x: number, d = 0): XY => [x, ZS(x) + d];
const PB_TECHO = 2.9;
/** Piso de los niveles 1 a 5; la losa va de −0,2 a 0. */
const PISOS = [3.1, 5.7, 8.3, 10.9, 13.5];
const AZOTEA = 16.3;
const SUM_TECHO = 19.3;

// ---- estilos -------------------------------------------------------------------
const PARED: Estilo = { sup: 'c-h1', e: 'c-h2', s: 'c-h3', sil: 'l-sil', ari: 'l-ari' };
const GRIS: Estilo = { sup: 'c-g1', e: 'c-g2', s: 'c-g3', sil: 'l-sil', ari: 'l-ari' };
const MADERA: Estilo = { sup: 'c-w1', e: 'c-w2', s: 'c-w3', sil: 'l-msil', ari: 'l-mari' };
const OSC: Estilo = { sup: 'c-k1', e: 'c-k2', s: 'c-k3', sil: 'l-usil', ari: 'l-uari' };
const BASE: Estilo = { sup: 'c-calle', e: 'c-z2', s: 'c-z3', sil: 'l-sil', ari: 'l-ari' };
const BLANCO = EST.obra;

const quad = (pts: XY[], z0: number, z1: number, estilo: Estilo, fase: number, mas: Partial<Solido> = {}): Solido =>
  prisma(Ms(pts), z0, z1, estilo, fase, mas);
const caja = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, estilo: Estilo, fase: number, mas: Partial<Solido> = {}) =>
  quad(rectP(x0, z0, x1, z1), y0, y1, estilo, fase, mas);

/** Una pieza larga y finita, en tramos de ≤ `max` metros (ver la nota de
 *  arriba). `pts` es un cuadrilátero p0 p1 p2 p3 con p0→p1 y p3→p2 paralelos. */
function tramos(pts: XY[], max = 4): XY[][] {
  const [p0, p1, p2, p3] = pts;
  const n = Math.max(1, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / max));
  const lerp = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return Array.from({ length: n }, (_, i) => [lerp(p0, p1, i / n), lerp(p0, p1, (i + 1) / n), lerp(p3, p2, (i + 1) / n), lerp(p3, p2, i / n)]);
}

// ---- lo que se dibuja sobre una cara ---------------------------------------------
/** La cara visible que cae sobre el lado a→b de la planta (o nada si no se ve). */
function cara(planta: XY[], T: V3, a: XY, b: XY) {
  const A = M(a);
  const B = M(b);
  for (const c of carasVisibles(planta, T)) {
    const d = (q: XY) => (q[0] - c.p[0]) * c.n[0] + (q[1] - c.p[1]) * c.n[1];
    if (Math.abs(d(A)) > 0.03 || Math.abs(d(B)) > 0.03) continue;
    const s = (q: XY) => {
      const Q = M(q);
      return (Q[0] - c.p[0]) * c.u[0] + (Q[1] - c.p[1]) * c.u[1];
    };
    if (Math.max(s(a), s(b)) < 0.01 || Math.min(s(a), s(b)) > c.largo - 0.01) continue;
    return { c, s };
  }
  return null;
}
type EnCara = NonNullable<ReturnType<typeof cara>>;

/** Ventana entre dos puntos de la planta, de `z0` a `z1`. */
function vano(f: EnCara, q0: XY, q1: XY, z0: number, z1: number, k: number): Prim[] {
  const a = f.s(q0);
  const b = f.s(q1);
  return ventana(f.c, Math.min(a, b), Math.max(a, b), z0, z1, k);
}

/** Paño pintado sobre una cara, con el tono que le toca según hacia dónde mira
 *  (el mismo criterio que el motor para las caras de un prisma). */
function pano(f: EnCara, q0: XY, q1: XY, z0: number, z1: number, e: Estilo): Prim {
  const [a, b] = [f.s(q0), f.s(q1)];
  const c = Math.abs(f.c.n[1]) >= Math.abs(f.c.n[0]) ? e.s : e.e;
  return PL(c, f.c.at(a, z0), f.c.at(b, z0), f.c.at(b, z1), f.c.at(a, z1));
}

/** Líneas horizontales sobre una cara ciega: el canto de cada losa, que en la
 *  obra se lee como una buña. */
function bunas(f: EnCara | null, q0: XY, q1: XY): Prim[] {
  if (!f) return [];
  const [a, b] = [f.s(q0), f.s(q1)];
  return PISOS.slice(1).map((y) => L('l-jun', f.c.at(a, y - 0.1), f.c.at(b, y - 0.1)));
}

// ---- planta baja ------------------------------------------------------------------
/** Todo el lote de la medianera del fondo a la línea de edificación, a 2,9 m:
 *  garaje, hall y, atrás, el techo liviano. Arriba van los patios del nivel 1. */
function plantaBaja(T: V3): Item[] {
  const pts: XY[] = [ob(-18.85), ob(13.8), [13.8, 6], [-18.85, 6]];
  const planta = Ms(pts);
  const ex: Prim[] = [];
  const fr = cara(planta, T, ob(13.8), [13.8, 6]);
  if (fr) {
    const z = (zz: number): XY => [13.8, zz];
    ex.push(pano(fr, ob(13.8), z(6), 0, PB_TECHO, GRIS));
    // portones de reja (garaje y cocheras), la puerta del hall y la madera
    for (const [z0, z1, h] of [[-4.95, -3, 2], [-2.6, 0.41, 2.4], [3.05, 5.61, 2.4]] as const) {
      const [a, b] = [fr.s(z(z0)), fr.s(z(z1))].sort((p, q) => p - q);
      ex.push(PL('c-hueco', fr.c.at(a, 0), fr.c.at(b, 0), fr.c.at(b, h), fr.c.at(a, h)));
      ex.push(L('l-mar', fr.c.at(a, 0), fr.c.at(a, h), fr.c.at(b, h), fr.c.at(b, 0)));
      for (let s = a + 0.12; s < b - 0.05; s += 0.12) ex.push(L('l-reja', fr.c.at(s, 0), fr.c.at(s, h)));
    }
    ex.push(...vano(fr, z(0.7), z(1.9), 0.05, 2.35, 0));
    const [w0, w1] = [fr.s(z(2)), fr.s(z(2.95))].sort((p, q) => p - q);
    ex.push(PL('c-w2', fr.c.at(w0, 0), fr.c.at(w1, 0), fr.c.at(w1, 2.8), fr.c.at(w0, 2.8)));
    for (let s = w0 + 0.1; s < w1 - 0.02; s += 0.1) ex.push(L('l-cel', fr.c.at(s, 0), fr.c.at(s, 2.8)));
  }
  // arriba: el techo liviano del fondo (chapa) y el deck de los patios
  const sup = (q: XY, y = PB_TECHO): V3 => {
    const m = M(q);
    return [m[0], m[1], y];
  };
  for (let z = -1.5; z < 5.7; z += 0.33) ex.push(L('l-chapa', sup([-18.65, z]), sup([-14.94, z])));
  for (let x = -7.5; x < -1.5; x += 0.6) ex.push(L('l-tab', sup(ob(x, 0.2)), sup([x, x > -2.35 ? -0.87 : 1.1])));
  return [prisma(planta, 0, PB_TECHO, PARED, 2, { extras: ex })];
}

/** El retiro al frente: muros bajos de los costados, canteros y el tótem. */
function retiro(): Item[] {
  const it: Item[] = [];
  it.push(quad([[13.8, 5.8], [18.3, 5.8], [18.3, 6], [13.8, 6]], 0, 0.6, BLANCO, 2));
  it.push(quad([ob(13.8), ob(18.3), ob(18.3, 0.2), ob(13.8, 0.2)], 0, 0.6, BLANCO, 2));
  it.push(caja(14.6, 2.6, 17.95, 3.05, 0, 0.5, BLANCO, 2), caja(14.6, 0.45, 17.95, 1, 0, 0.5, BLANCO, 2));
  it.push(quad([[14.1, ZS(14.1) + 0.24], [18, ZS(18) + 0.24], [18, -3], [14.1, -3]], 0, 0.45, BLANCO, 2));
  it.push(caja(17.7, 1.4, 18, 1.9, 0, 1.3, BLANCO, 2)); // el número de puerta
  const verdes: [number, number, number, number][] = [
    // separadas ≥ 1,45·diámetro: al girar, la caja de cada mata crece en diagonal
    [15.05, 2.83, 0.5, 0.34], [16.15, 2.83, 0.5, 0.32], [17.3, 2.83, 0.5, 0.35],
    [15.2, 0.72, 0.5, 0.34], [16.4, 0.72, 0.5, 0.33], [17.55, 0.72, 0.5, 0.31],
    [14.75, -3.9, 0.45, 0.42], [16.05, -4.1, 0.45, 0.4], [17.35, -3.8, 0.45, 0.38],
  ];
  verdes.forEach(([x, z, y, r], i) => {
    const q = M([x, z]);
    it.push(mata(q[0], q[1], y, r, 6, null, 40 + i));
  });
  return it;
}

/** Medianera del patio (1,30 m sobre la planta baja) y los muretes que
 *  separan los patios del nivel 1, con sus dos árboles. */
function patios(): Item[] {
  const it: Item[] = [];
  // (con el canto corrido en z, no en perpendicular: así los muretes y el
  // cuerpo, que arrancan en ob(x, 0,2) y en x = −1,37, la tocan sin cortarla)
  for (const t of tramos([ob(-18.85), ob(-1.37), ob(-1.37, 0.2), ob(-18.85, 0.2)], 9)) it.push(quad(t, PB_TECHO, 4.2, PARED, 3));
  for (const t of tramos([[-18.85, ZS(-18.85) + 0.2], [-18.85, 6], [-18.65, 6], [-18.65, ZS(-18.65) + 0.2]], 4))
    it.push(quad(t, PB_TECHO, 4.2, PARED, 3));
  for (const x of [-8.17, -4.82]) it.push(quad([ob(x, 0.2), ob(x + 0.14, 0.2), [x + 0.14, 1.1], [x, 1.1]], PB_TECHO, 4.8, BLANCO, 3));
  for (const [x, z, s] of [[-6.5, -1.3, 1], [-3.5, -2.0, 2]] as const) {
    const q = M([x, z]);
    it.push(mata(q[0], q[1], PB_TECHO + 0.45, 0.66, 6, null, 50 + s));
  }
  return it;
}

// ---- el cuerpo de viviendas -----------------------------------------------------------
/** Frente ancho, escalón y contrafrente angosto: tres piezas convexas. */
const CUERPO = {
  frente: [ob(-1.37), ob(13.4), [13.4, 6], [-1.37, 6]] as XY[],
  escalon: rectP(-2.35, -0.87, -1.37, 6),
  fondo: rectP(-14.94, 2, -2.35, 6),
};

/** Ventanas por nivel: [z0, z1, antepecho, dintel] sobre el frente (x = 13,4). */
const VANOS_FRENTE: [number, number, number, number][] = [
  [3.45, 5.15, 0.75, 2.25], [1.65, 3.35, 0, 2.2], [-2.25, -0.55, 0, 2.2], [-4.3, -2.6, 0.75, 2.25],
];
/** Sobre el contrafrente (z = 2): [x0, x1, antepecho, dintel]. */
const VANOS_FONDO: [number, number, number, number][] = [
  [-14.2, -12.4, 0.8, 2.3], [-11.6, -9.8, 1.1, 2.3], [-9.2, -8.8, 1.7, 2.3], [-7.6, -5.6, 0, 2.2], [-4.5, -2.9, 0.8, 2.3],
];

function cuerpo(T: V3): Item[] {
  const it: Item[] = [];
  // el frente: paño gris entre el marco blanco, ventanas por nivel, y la
  // medianera oblicua ciega
  {
    const planta = Ms(CUERPO.frente);
    const ex: Prim[] = [];
    const fr = cara(planta, T, ob(13.4), [13.4, 6]);
    if (fr) {
      ex.push(pano(fr, [13.4, -4.4], [13.4, 5.55], PB_TECHO, 16.0, GRIS));
      let k = 0;
      for (const y of PISOS)
        for (const [z0, z1, a, d] of VANOS_FRENTE) ex.push(...vano(fr, [13.4, z0], [13.4, z1], y + a, y + d, k++));
    }
    ex.push(...bunas(cara(planta, T, ob(-1.37), ob(13.4)), ob(-1.37), ob(13.4)));
    ex.push(...bunas(cara(planta, T, [13.4, 6], [-1.37, 6]), [13.4, 6], [-1.37, 6]));
    const atras = cara(planta, T, [-1.37, -0.87], ob(-1.37));
    if (atras) PISOS.forEach((y, i) => ex.push(...vano(atras, [-1.37, -3], [-1.37, -1.2], y + 0.75, y + 2.25, i)));
    // la terraza del SUM, sobre la azotea: el deck
    for (const x of [6.4, 7, 7.6, 8.2, 8.8]) {
      const [a, b] = [M(ob(x, 0.15)), M([x, 1.05])];
      ex.push(L('l-tab', [a[0], a[1], AZOTEA], [b[0], b[1], AZOTEA]));
    }
    it.push(prisma(planta, PB_TECHO, AZOTEA, PARED, 3, { extras: ex }));
  }
  {
    const planta = Ms(CUERPO.escalon);
    const ex: Prim[] = [];
    const atras = cara(planta, T, [-2.35, 2], [-2.35, -0.87]);
    if (atras) PISOS.forEach((y, i) => ex.push(...vano(atras, [-2.35, -0.65], [-2.35, 0.9], y + 1, y + 2.25, i + 1)));
    ex.push(...bunas(cara(planta, T, [-1.37, 6], [-2.35, 6]), [-1.37, 6], [-2.35, 6]));
    it.push(prisma(planta, PB_TECHO, AZOTEA, PARED, 3, { extras: ex }));
  }
  {
    const planta = Ms(CUERPO.fondo);
    const ex: Prim[] = [];
    const lado = cara(planta, T, [-14.94, 2], [-2.35, 2]);
    if (lado) {
      let k = 0;
      for (const y of PISOS) for (const [x0, x1, a, d] of VANOS_FONDO) ex.push(...vano(lado, [x0, 2], [x1, 2], y + a, y + d, k++));
    }
    ex.push(...bunas(cara(planta, T, [-2.35, 6], [-14.94, 6]), [-2.35, 6], [-14.94, 6]));
    ex.push(...bunas(cara(planta, T, [-14.94, 6], [-14.94, 2]), [-14.94, 6], [-14.94, 2]));
    it.push(prisma(planta, PB_TECHO, AZOTEA, PARED, 3, { extras: ex }));
  }

  // ---- el frente: marco blanco, losas de balcón, la madera y las rejas ----
  it.push(quad([[13.4, 5.55], [15.25, 5.55], [15.25, 6], [13.4, 6]], PB_TECHO, 16.0, BLANCO, 3));
  it.push(quad([ob(13.4), [15.25, ZS(13.4) - 0.19], [15.25, -4.4], [13.4, -4.4]], PB_TECHO, 16.0, BLANCO, 3));
  it.push(quad([ob(13.4), [15.25, ZS(13.4) - 0.19], [15.25, 6], [13.4, 6]], 16.0, 16.9, BLANCO, 4));
  for (const y of PISOS) {
    it.push(caja(13.4, -4.4, 15.1, -0.25, y - 0.2, y, BLANCO, 3), caja(13.4, -0.25, 15.1, 1.25, y - 0.2, y, BLANCO, 3));
    it.push(caja(13.4, 1.25, 15.1, 5.55, y - 0.2, y, BLANCO, 3));
    // la columna de madera de los parrilleros, nivel por nivel
    const tope = Math.min(y + 2.4, 16.0);
    const ex: Prim[] = [];
    const listones = (q0: XY, q1: XY) => {
      const [a, b] = [M(q0), M(q1)];
      for (let t = 0.07; t < 1; t += 0.067) {
        const p: XY = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        ex.push(L('l-cel', [p[0], p[1], y], [p[0], p[1], tope]));
      }
    };
    listones([15.02, -0.25], [15.02, 1.25]);
    it.push(caja(13.4, -0.25, 15.02, 1.25, y, tope, MADERA, 3, { extras: ex }));
    for (const [z0, z1] of [[-4.4, -0.25], [1.25, 5.55]] as const) it.push(reja([15.06, z0], [15.06, z1], y, 1, [13, 0]));
  }

  // ---- el contrafrente: balcones corridos sobre el patio, con los equipos ----
  for (const y of PISOS) {
    for (const t of tramos([[-14.94, 1.1], [-2.35, 1.1], [-2.35, 2], [-14.94, 2]], 13)) it.push(quad(t, y - 0.2, y, BLANCO, 3));
    if (y > PISOS[0]) it.push(quad([[-2.35, -3.62], [-1.37, ZS(-1.37) + 0.1], [-1.37, -0.87], [-2.35, -0.87]], y - 0.2, y, BLANCO, 3));
    const postes = [-14.9, -10.74, -6.57, -2.4];
    for (let i = 0; i + 1 < postes.length; i++) it.push(reja([postes[i], 1.12], [postes[i + 1], 1.12], y, 1, [0, 3]));
    for (const x of [-14.5, -8.6, -4.6]) it.push(caja(x, 1.4, x + 0.8, 1.7, y, y + 0.6, BLANCO, 5));
  }
  return it;
}

/** Baranda de reja negra de `a` a `b`: pasamanos, tres planchuelas y los
 *  parantes de las puntas. Es una banda de 4 cm sin relleno (sólo sus aristas
 *  y las planchuelas): como prisma convexo, el motor la ordena bien en
 *  cualquier giro, cosa que con la caja de un grupo no pasa — al girar, la
 *  caja de una reja en diagonal envuelve medio balcón. */
const REJA: Estilo = { sup: '', e: '', s: '', sil: 'l-bar', ari: 'l-bar' };
function reja(a: XY, b: XY, y: number, alto: number, adentro: XY, fase = 5): Solido {
  const pts = banda(a, b, 0.04, adentro);
  const [A, B] = [M(a), M(b)];
  const at = (t: number, h: number): V3 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, y + h];
  const extras = [0.25, 0.5, 0.75].map((h) => L('l-reja', at(0, h * alto), at(1, h * alto)));
  return quad(pts, y, y + alto, REJA, fase, { sinSombra: true, extras });
}

// ---- azotea y nivel 6 --------------------------------------------------------------
/** Pretil perimetral (0,15 × 0,60), en trapecios a inglete que no se pisan, y
 *  sólo donde no lo reemplaza un muro del nivel 6. */
const PRETIL_AFUERA: XY[] = [[-14.94, 6], [13.4, 6], ob(13.4), ob(-1.37), [-1.37, -0.87], [-2.35, -0.87], [-2.35, 2], [-14.94, 2]];
const PRETIL_ADENTRO: XY[] = [[-14.79, 5.85], [13.25, 5.85], ob(13.25, 0.15), ob(-1.22, 0.15), [-1.22, -0.72], [-2.2, -0.72], [-2.2, 2.15], [-14.79, 2.15]];
/** Por lado, los tramos (en fracción del lado) donde va pretil. */
const PRETIL_TRAMOS: [number, number][][] = [
  [[0, (-0.9 + 14.94) / 28.34], [(7.3 + 14.94) / 28.34, 1]], // a lo largo de z = 6: lo corta el laundry
  [[0, 1]],
  [[0, (13.4 - 5.8) / 14.77]], // la medianera: del SUM para atrás va el muro del SUM
  [[0, 1]],
  [[0, 1]],
  [[0, 1]],
  [[0, 1]],
  [[0, 1]],
];

function pretiles(): Item[] {
  const it: Item[] = [];
  const n = PRETIL_AFUERA.length;
  const lerp = (a: XY, b: XY, t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < n; i++) {
    const [o0, o1] = [PRETIL_AFUERA[i], PRETIL_AFUERA[(i + 1) % n]];
    const [i0, i1] = [PRETIL_ADENTRO[i], PRETIL_ADENTRO[(i + 1) % n]];
    // el lado de adentro, proyectado en perpendicular sobre el de afuera
    const dx = o1[0] - o0[0];
    const dz = o1[1] - o0[1];
    const l2 = dx * dx + dz * dz;
    const proyA = (p: XY) => ((p[0] - o0[0]) * dx + (p[1] - o0[1]) * dz) / l2;
    const [ta, tb] = [proyA(i0), proyA(i1)];
    for (const [t0, t1] of PRETIL_TRAMOS[i]) {
      const adentro = (t: number, extremo: XY | null) => extremo ?? lerp(i0, i1, (t - ta) / (tb - ta));
      const pts: XY[] = [lerp(o0, o1, t0), lerp(o0, o1, t1), adentro(t1, t1 === 1 ? i1 : null), adentro(t0, t0 === 0 ? i0 : null)];
      for (const t of tramos(pts, 9)) it.push(quad(t, AZOTEA, AZOTEA + 0.6, BLANCO, 4));
    }
  }
  return it;
}

/** SUM, laundry, alero, terraza, tanques y chimeneas. */
function nivel6(T: V3): Item[] {
  const it: Item[] = [];
  // el SUM: caja gris con el vidriado a la terraza y, encima, la chapa
  {
    const pts: XY[] = [ob(-1.2), ob(5.8), [5.8, 3.6], [-1.2, 3.6]];
    const planta = Ms(pts);
    const ex: Prim[] = [];
    const ter = cara(planta, T, ob(5.8), [5.8, 3.6]);
    if (ter) ex.push(...vano(ter, [5.8, -3.75], [5.8, 1.15], AZOTEA + 0.05, AZOTEA + 2.25, 0));
    const fondo = cara(planta, T, [-1.2, 3.6], ob(-1.2));
    if (fondo) ex.push(...vano(fondo, [-1.2, -2.1], [-1.2, 1.1], AZOTEA + 0.6, AZOTEA + 2.2, 1));
    for (let z = -3.34; z < 3.4; z += 0.33) {
      const [a, b] = [M([-1.1, z]), M([5.7, z])];
      ex.push(L('l-chapa', [a[0], a[1], SUM_TECHO], [b[0], b[1], SUM_TECHO]));
    }
    it.push(prisma(planta, AZOTEA, SUM_TECHO, GRIS, 4, { extras: ex }));
  }
  it.push(caja(-0.9, 3.6, 7.3, 6, AZOTEA, SUM_TECHO, BLANCO, 4)); // laundry y cowork
  {
    const planta = Ms(rectP(5.8, 1.4, 7.9, 3.6));
    const f = cara(planta, T, [7.9, 1.4], [7.9, 3.6]);
    it.push(prisma(planta, AZOTEA, SUM_TECHO, BLANCO, 4, { extras: f ? vano(f, [7.9, 2.4], [7.9, 3.1], AZOTEA + 1.1, AZOTEA + 2.2, 0) : [] }));
  }
  // el alero sobre la terraza y su parante
  it.push(quad([ob(5.8), ob(7.3), [7.3, 1.4], [5.8, 1.4]], 19.0, 19.6, GRIS, 4));
  it.push(caja(7.15, 1.25, 7.3, 1.4, AZOTEA + 0.5, 19.0, OSC, 4)); // sobre el murete
  // la terraza: murete al frente y al costado, la reja, los canteros, el estar
  it.push(quad([[9.05, ZS(9.05) + 0.17], [9.5, ZS(9.5) + 0.17], [9.5, 1.4], [9.05, 1.4]], AZOTEA, AZOTEA + 0.5, BLANCO, 4));
  it.push(caja(5.9, 1.05, 9.05, 1.4, AZOTEA, AZOTEA + 0.5, BLANCO, 4));
  for (const [x0, x1] of [[5.8, 7.15], [7.3, 9.5]] as const) it.push(reja([x0, 1.36], [x1, 1.36], AZOTEA + 0.5, 0.6, [7, 0]));
  for (let i = 0; i < 5; i++) {
    const q = M([9.27, -3.3 + i * 0.95]);
    it.push(mata(q[0], q[1], AZOTEA + 0.5, 0.32, 6, null, 60 + i));
  }
  it.push(caja(6.5, -2.4, 7.3, -0.2, AZOTEA, AZOTEA + 0.42, BLANCO, 5));
  it.push(caja(6.5, -2.4, 6.72, -0.2, AZOTEA + 0.42, AZOTEA + 0.8, BLANCO, 5));
  it.push(caja(7.7, -1.8, 8.4, -0.8, AZOTEA, AZOTEA + 0.42, MADERA, 5));
  it.push(caja(7.5, -3.6, 8.1, -3.0, AZOTEA, AZOTEA + 0.42, BLANCO, 5));
  {
    const q = M([8.1, -0.4]);
    it.push(figura(q[0], q[1], AZOTEA, 6, null));
  }
  // la torre de tanques, con su escalera de gato y la plataforma
  {
    const planta = Ms(rectP(-0.8, 3.4, 5.8, 6));
    const f = cara(planta, T, [-0.8, 3.4], [5.8, 3.4]);
    const ex: Prim[] = [];
    if (f) {
      const [a, b] = [f.s([-0.15, 3.4]), f.s([0.15, 3.4])];
      ex.push(L('l-bar', f.c.at(a, SUM_TECHO), f.c.at(a, 21.1)), L('l-bar', f.c.at(b, SUM_TECHO), f.c.at(b, 21.1)));
      for (let y = 19.8; y < 21.1; y += 0.3) ex.push(L('l-reja', f.c.at(a, y), f.c.at(b, y)));
    }
    it.push(prisma(planta, SUM_TECHO, 23.53, GRIS, 4, { extras: ex }));
  }
  it.push(caja(-0.9, 3.3, 5.9, 6, 23.53, 23.65, BLANCO, 4));
  it.push(caja(0.3, 2.8, 4.2, 3.4, 21.09, 21.29, BLANCO, 4));
  it.push(reja([0.3, 2.82], [4.2, 2.82], 21.29, 1, [2, 4]), reja([4.2, 2.86], [4.2, 3.4], 21.29, 1, [0, 3]));
  // chimeneas: tres tirajes blancos, una caja de ventilación y, al frente,
  // los dos caños negros de los parrilleros
  it.push(caja(-3.3, 5.3, -2.5, 5.85, AZOTEA, 20.1, BLANCO, 4));
  it.push(caja(8.9, 5.35, 9.8, 5.85, AZOTEA, 20.1, BLANCO, 4));
  it.push(caja(7.3, 3.64, 7.9, 4.34, AZOTEA, 20.1, BLANCO, 4));
  it.push(caja(-11.5, 5.1, -10.3, 5.65, AZOTEA, 17.0, BLANCO, 4));
  it.push(caja(13.5, -0.15, 14.9, 1.15, 16.9, 17.4, BLANCO, 4));
  for (const zc of [0.2, 0.8]) {
    const caño: XY[] = Array.from({ length: 8 }, (_, i) => [14 + 0.16 * Math.cos((i * Math.PI) / 4), zc + 0.16 * Math.sin((i * Math.PI) / 4)]);
    it.push(quad(caño, 17.4, 19.9, OSC, 4));
  }
  return it;
}

// ---- el tablero: vereda, retiro, linderos dibujados en el suelo -----------------------
function tablero(T: V3): Solido {
  const ex: Prim[] = [];
  const suelo = (pts: XY[], c: string) => ex.push(PL(c, ...Ms(pts).map(([x, y]) => [x, y, 0] as V3)));
  const linea = (pts: XY[], c: string) => {
    for (const t of recortaLinea(pts, TABLERO)) ex.push(L(c, ...Ms(t).map(([x, y]) => [x, y, 0] as V3)));
  };
  for (const c of carasVisibles(Ms(esquinas(TABLERO)), T)) ex.push(L('l-fin', c.at(0, -0.16), c.at(c.largo, -0.16)));
  // vereda y cordón
  suelo(rectP(18.3, TABLERO[0][1], 21.85, TABLERO[1][1]), 'c-acera');
  linea([[21.85, TABLERO[0][1]], [21.85, TABLERO[1][1]]], 'l-cordon');
  linea([[22.1, TABLERO[0][1]], [22.1, TABLERO[1][1]]], 'l-fin');
  for (let z = -7.8; z < 8.2; z += 1.6) linea([[18.3, z], [21.85, z]], 'l-tab2');
  // el retiro: pavimento, la senda al hall, las juntas de las rampas
  suelo([ob(13.8), ob(18.3), [18.3, 6], [13.8, 6]], 'c-acera');
  for (const x of [14.6, 15.4, 16.2, 17, 17.8]) {
    linea([ob(x, 0.25), [x, 0.45]], 'l-tab2');
    linea([[x, 3.05], [x, 5.8]], 'l-tab2');
  }
  linea([[13.8, 0.45], [18.3, 0.45]], 'l-tab');
  linea([[13.8, 3.05], [18.3, 3.05]], 'l-tab');
  // linderos: el lote y la prolongación de sus lados sobre los vecinos
  linea([[18.3, TABLERO[0][1]], [18.3, TABLERO[1][1]]], 'l-nari');
  linea([[-18.85, TABLERO[0][1]], [-18.85, TABLERO[1][1]]], 'l-nari');
  linea([[TABLERO[0][0], ZS(TABLERO[0][0])], [18.3, ZS(18.3)]], 'l-nari');
  linea([[TABLERO[0][0], 6], [18.3, 6]], 'l-nari');
  return prisma(Ms(esquinas(TABLERO)), -1.1, 0, BASE, 1, { extras: ex });
}

function ambiente(): Item[] {
  const it: Item[] = [];
  const arboles: [number, number, number, number, number][] = [
    [21.3, 5.9, 6.6, 1.9, 3], [20.9, -6.5, 5.8, 1.7, 7], [5.4, -6.6, 6.2, 1.5, 11], [-6.2, -5.4, 4.8, 1.3, 13], [-16.4, -4.6, 5.4, 1.4, 17],
  ];
  for (const [x, z, h, r, s] of arboles) {
    const q = M([x, z]);
    it.push(arbol(q[0], q[1], h, r, 6, SOL, s));
  }
  for (const [x, z, paso] of [[19.5, 1.5, 0.06], [19.1, -0.25, -0.05], [16.2, 1.9, 0], [20.4, -3.2, 0.07]] as const) {
    const q = M([x, z]);
    it.push(figura(q[0], q[1], 0, 6, SOL, paso));
  }
  return it;
}

export function maquetaCajal(vista: Vista = VISTA_CAJAL, giro = 0): Dibujo {
  COS = Math.cos(((A0 + giro) * Math.PI) / 180);
  SIN = Math.sin(((A0 + giro) * Math.PI) / 180);
  const T = proyeccion(vista).T;
  const items: Item[] = [...plantaBaja(T), ...retiro(), ...patios(), ...cuerpo(T), ...pretiles(), ...nivel6(T), ...ambiente()];
  const suelo = Ms(esquinas(TABLERO));
  return dibujar(
    {
      base: tablero(T),
      items,
      cortes: [],
      sol: SOL,
      recorteSombra: [
        [0, 0],
        [2 * RADIO, 2 * RADIO],
      ],
      sueloSombra: suelo,
      claseSombra: 'c-sombra',
    },
    vista,
  );
}

// ---- la lámina ----------------------------------------------------------------------
/** El norte real: el frente mira a Ramón y Cajal, al noreste (rumbo ≈ 36°,
 *  medido sobre el callejero del mapa de la ficha). En la planta del modelo,
 *  con z dado vuelta, eso deja el norte a 35,7° del eje x. */
const NORTE_PLANTA: XY = [Math.cos((35.7 * Math.PI) / 180), Math.sin((35.7 * Math.PI) / 180)];

/** Lo más alto de la maqueta a cada distancia del centro de giro: con esto el
 *  encuadre sale fijo para cualquier giro (el del círculo que barre cada
 *  altura), así el dibujo no salta al girar. [radio, altura] */
const SILUETA: [number, number][] = [
  [RADIO, -1.1],
  [RADIO, 0],
  [19.5, 7.2], // copas de los árboles de la vereda
  [17.9, 16.9], // pretil del fondo
  [14.4, 16.9], // marco del frente
  [12.3, 19.9], // caños de los parrilleros
  [10.1, 20.1], // chimenea
  [6.9, 23.65], // torre de tanques
];

export const TITULO_CAJAL =
  'Maqueta de Terrazas de Cajal, edificio de viviendas de cinco niveles en Ramón y Cajal: ' +
  'frente con marco blanco, balcones de reja y una columna de madera; terraza y SUM en la azotea.';

/** Todo lo que necesita `armarLamina` para la maqueta en un giro. */
export function laminaCajalGiro(giro: number, vista: Vista = VISTA_CAJAL) {
  const dibujo = maquetaCajal(vista, giro);
  const P = proyeccion(vista);
  const us: number[] = [];
  const vs: number[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    for (const [r, z] of SILUETA) {
      const [u, v] = P.p(CM[0] + r * Math.cos(a), CM[1] + r * Math.sin(a), z);
      us.push(u);
      vs.push(v);
    }
  }
  const x = Math.min(...us) - 4;
  const y = Math.min(...vs) - 4;
  const ang = ((A0 + giro) * Math.PI) / 180;
  const [nu, nv] = [NORTE_PLANTA[0], NORTE_PLANTA[1]];
  return {
    dibujo,
    vista,
    titulo: TITULO_CAJAL,
    idTitulo: 'axo-cajal',
    marco: { x, y, w: Math.max(...us) + 4 - x, h: Math.max(...vs) + 4 - y },
    escala: { x0: CM[0] - RADIO * 0.55, y: CM[1] - RADIO * 0.98, z: -1.1, largo: 10 },
    norte: {
      c: [CM[0] - RADIO * 0.98, CM[1] + RADIO * 0.62] as XY,
      r: 1.3,
      dir: [nu * Math.cos(ang) - nv * Math.sin(ang), nu * Math.sin(ang) + nv * Math.cos(ang)] as XY,
    },
  };
}
