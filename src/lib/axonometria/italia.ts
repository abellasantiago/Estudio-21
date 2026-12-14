/*
 * Maqueta de Terrazas de Italia — Ignacio Núñez 2127, La Blanqueada.
 * ---------------------------------------------------------------------------
 * La obra terminada, aislada sobre su tablero y lista para GIRAR (ver
 * `laminaItaliaGiro`). Un lote largo y angosto (8,9 × 60 m) con TRES BLOQUES
 * de viviendas uno detrás del otro, separados por patios, que suben de nivel
 * hacia el fondo (el terreno sube): cada bloque es planta baja + nivel 1 y,
 * encima, los dormitorios de los dúplex con sus azoteas y parrilleros. Al
 * fondo, la unidad 007 (dos niveles). Al frente, el marco de ladrillo visto:
 * una torre maciza a un costado, un pilar al otro y la viga arriba, con los
 * balcones de vidrio adentro.
 *
 * Los números salen de las láminas de obra de albañilería (NNZ_ALBA-01 PB/N1,
 * -02 N2/techos y -03 cortes y fachada), leídos de los vectores del PDF a
 * 1:50 —no de la imagen— y redondeados al centímetro. Las alturas son las de
 * los cortes (vereda = 0).
 *
 * Coordenadas: las de la PLANTA, en metros: `x` a lo largo del lote, de la
 * línea de propiedad sobre Ignacio Núñez (0) al fondo (60,35); `y` de costado,
 * de la medianera norte (0, la del pasillo de distribución) a la sur (8,9, la
 * de los patios). Es la lámina tal cual, mirada con la calle a la derecha, así
 * que `M()` la pasa al motor con un giro de 180° (sin espejar).
 *
 * ⚠ Qué se modela y qué no (lo mismo que en Cajal). La maqueta se mira de
 * afuera y entera: cada bloque es un prisma macizo de planta baja + nivel 1 y
 * otro (o dos) para el nivel 2, con las ventanas dibujadas encima. Volumen
 * propio tiene lo que se lee desde arriba: el marco de ladrillo, las losas de
 * los balcones, los parrilleros, la torre de tanques y las divisorias de los
 * patios.
 *
 * ⚠ Las reglas del motor: piezas CONVEXAS que se tocan y no se cortan, y nada
 * largo y finito de una pieza (barandas en paños de ≤ 3 m). Verificado girando
 * de a 1°, de 0 a 359: cero avisos. Si se toca una pieza, se vuelve a
 * verificar.
 */
import { dibujar, proyeccion } from './motor.ts';
import type { Dibujo, Estilo, Item, Prim, Solido, V3, Vista, XY } from './motor.ts';
import { EST, L, PL, arbol, figura, mata, prisma } from './piezas.ts';
import { banda, carasVisibles, hiladas, recortaLinea, ventana } from './maqueta.ts';
import type { Hueco } from './maqueta.ts';

/** La misma cámara que Chaná I y Cajal. */
export const VISTA_ITALIA: Vista = { az: 35, el: 40, esc: 11 };
const SOL: XY = [0.36, -0.78];

// ---- planta → motor ---------------------------------------------------------
/** El tablero, en coordenadas de la planta: el lote, la vereda y un poco de
 *  calle al frente; un metro de los linderos a cada costado. */
const TABLERO: [XY, XY] = [
  [-5.2, -1.4],
  [61.4, 10.3],
];
const CG: XY = [(TABLERO[0][0] + TABLERO[1][0]) / 2, (TABLERO[0][1] + TABLERO[1][1]) / 2];
const RADIO = Math.hypot(TABLERO[1][0] - CG[0], TABLERO[1][1] - CG[1]);
const CM: XY = [RADIO, RADIO];
/** Giro de partida: el frente mira al "sur" del motor (a la cámara, abajo a
 *  la izquierda), igual que Cajal y que la fachada larga de Chaná I: todas
 *  las maquetas llegan con el frente hacia el mismo lado (pedido del estudio).
 *  El lote se aleja hacia atrás y se ve el costado de los patios. */
const A0 = -90;

let COS = 1;
let SIN = 0;
/** Planta → motor: la lámina girada 180° (la calle queda al "este"). */
const M = ([x, y]: XY): XY => {
  const u = CG[0] - x;
  const v = CG[1] - y;
  return [CM[0] + u * COS - v * SIN, CM[1] + u * SIN + v * COS];
};
const Ms = (pts: readonly XY[]): XY[] => pts.map(M);
const esquinas = ([a, b]: [XY, XY]): XY[] => [a, [b[0], a[1]], b, [a[0], b[1]]];
const rectP = (x0: number, y0: number, x1: number, y1: number): XY[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

// ---- niveles (m sobre la vereda, de los cortes) --------------------------------
/** Piso terminado de cada planta, por bloque: el terreno sube hacia el fondo. */
const BLOQ = {
  A: { n1: 2.86, n2: 5.61, techo: 8.66 }, // unidades 001/002 y 101/102
  B: { n1: 3.1, n2: 5.85, techo: 8.9 }, // 003/004 y 103/104
  C: { n1: 3.55, n2: 6.3, techo: 9.35 }, // 005/006 y 105/106
};
const PB = { A: 0.26, B: 0.5, C: 0.95 };
/** El marco de ladrillo del frente: arriba de todo, a +8,86. */
const MARCO = 8.86;
const VIGA = 8.06;
/* ⚠ Tres alturas IGUALADAS a la del bloque vecino, a propósito: en los cortes
 * la 007 está a +6,15, el núcleo a +5,78 y el pasillo B–C a +5,81, o sea a
 * 4–15 cm de sus vecinos. Eso no se lee como un escalón en la maqueta sino
 * como una línea doble en el borde de la medianera, y con las costuras del
 * motor (ver `tramosVisibles` en motor.ts) igualadas desaparecen del todo. */
const U007 = BLOQ.C.n2;
const NUCLEO = BLOQ.B.n2; // escalera común y sala de bombas, entre A y B
const NUCLEO_TECHO = 8.38;
const ENTRE_BC = BLOQ.B.n2; // pasillo entre B y C, bajo los parrilleros
const TANQUES = 10.9;
const PIEL = 0.15; // el ladrillo de los núcleos, sobre la cara del patio

// ---- estilos -------------------------------------------------------------------
const HOR: Estilo = { sup: 'c-h1', e: 'c-h2', s: 'c-h3', sil: 'l-sil', ari: 'l-ari' };
const GRIS: Estilo = { sup: 'c-g1', e: 'c-g2', s: 'c-g3', sil: 'l-sil', ari: 'l-ari' };
const LAD: Estilo = { sup: 'c-l1', e: 'c-l2', s: 'c-l3', sil: 'l-sil', ari: 'l-ari' };
const BASE: Estilo = { sup: 'c-calle', e: 'c-z2', s: 'c-z3', sil: 'l-sil', ari: 'l-ari' };
const BLANCO = EST.obra;
const BAR = EST.baranda;

const quad = (pts: XY[], z0: number, z1: number, estilo: Estilo, fase: number, mas: Partial<Solido> = {}): Solido =>
  prisma(Ms(pts), z0, z1, estilo, fase, mas);
const caja = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, estilo: Estilo, fase: number, mas: Partial<Solido> = {}) =>
  quad(rectP(x0, y0, x1, y1), z0, z1, estilo, fase, mas);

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

/** Un vano sobre una cara: dos puntos de la planta y la altura [z0, z1]. */
type Vano = readonly [XY, XY, number, number];

/** Ventanas sobre la cara a→b de un prisma. Con `ladrillo`, las hiladas
 *  alrededor (de `z0` a `z1` de la cara). Devuelve las primitivas. */
function vanos(planta: XY[], T: V3, a: XY, b: XY, lista: Vano[], k0 = 0, ladrillo?: [number, number]): Prim[] {
  const f = cara(planta, T, a, b);
  if (!f) return [];
  const out: Prim[] = [];
  const huecos: Hueco[] = [];
  lista.forEach(([q0, q1, z0, z1], i) => {
    const [s0, s1] = [f.s(q0), f.s(q1)].sort((p, q) => p - q);
    out.push(...ventana(f.c, s0, s1, z0, z1, k0 + i));
    huecos.push([s0, s1, z0, z1]);
  });
  if (ladrillo) {
    const [s0, s1] = [f.s(a), f.s(b)].sort((p, q) => p - q);
    out.push(...hiladas(f.c, Math.max(0, s0), Math.min(f.c.largo, s1), ladrillo[0], ladrillo[1], huecos));
  }
  return out;
}

/** Un hueco oscuro (el pasillo abierto, un acceso) con su marco. */
function hueco(f: EnCara | null, q0: XY, q1: XY, z0: number, z1: number): Prim[] {
  if (!f) return [];
  const [a, b] = [f.s(q0), f.s(q1)].sort((p, q) => p - q);
  return [
    PL('c-hueco', f.c.at(a, z0), f.c.at(b, z0), f.c.at(b, z1), f.c.at(a, z1)),
    L('l-mar', f.c.at(a, z0), f.c.at(a, z1), f.c.at(b, z1), f.c.at(b, z0)),
  ];
}

// ---- vanos de los bloques (de las plantas de obra) -------------------------------
/** Sobre las caras que dan a un patio (x constante): el estar abre al patio
 *  con una puerta ventana de 1,80 × 2,40 y el dormitorio con una ventana de
 *  1,80 × 1,45. [y0, y1] de cada uno, por cara. */
const AL_PATIO: Record<string, [[number, number], [number, number]]> = {
  A: [[3.9, 5.6], [6.0, 7.8]],
  B: [[3.72, 5.52], [6.0, 7.8]],
  C: [[3.79, 5.59], [6.0, 7.8]],
};
function vanosPatio(x: number, y: [[number, number], [number, number]], pb: number, n1: number): Vano[] {
  const [[e0, e1], [d0, d1]] = y;
  return [
    [[x, e0], [x, e1], pb, pb + 2.4],
    [[x, d0], [x, d1], pb + 0.95, pb + 2.4],
    [[x, e0 + 0.03], [x, e1 - 0.03], n1, n1 + 2.4],
    [[x, d0], [x, d1], n1 + 0.95, n1 + 2.4],
  ];
}
/** En el nivel 2, los dormitorios de los dúplex abren a su azotea (1,80 ×
 *  1,45 entre y = 1,95 y 3,75) y la escalera tiene una ventana apaisada. */
const vanoN2 = (x: number, n2: number): Vano => [[x, 1.95], [x, 3.75], n2 + 0.95, n2 + 2.4];
const vanosN2Bajo = (x: number, n2: number): Vano[] => [
  [[x, 4.65], [x, 5.45], n2 + 1.6, n2 + 2.4],
  [[x, 6.02], [x, 7.82], n2 + 0.95, n2 + 2.4],
];

// ---- un bloque: planta baja + nivel 1, y el nivel 2 en dos piezas ------------------
interface Bloque {
  x0: number; // frente (hacia la calle)
  x1: number; // fondo
  k: keyof typeof BLOQ;
  /** Dormitorios del nivel 2 sobre el pasillo (y de 0 a 4,45). */
  dorm: [number, number];
  /** Baños y escaleras del nivel 2 (y de 4,45 a 8,9). */
  bajo: [number, number];
}
const BLOQUES: Record<'A' | 'B' | 'C', Bloque> = {
  A: { x0: 6.15, x1: 18.56, k: 'A', dorm: [10.1, 15.1], bajo: [8.49, 16.1] },
  B: { x0: 24.6, x1: 37.0, k: 'B', dorm: [27.86, 33.66], bajo: [27.06, 34.46] },
  C: { x0: 41.1, x1: 53.56, k: 'C', dorm: [44.41, 50.21], bajo: [43.61, 53.56] },
};
const Y_DORM = 4.45;
const Y_SUR = 8.9;
const Y_TORRE = 5.67; // la torre de ladrillo del frente arranca acá

function bloque(b: Bloque, T: V3): Item[] {
  const it: Item[] = [];
  const nv = BLOQ[b.k];
  const pb = PB[b.k];
  const n2 = nv.n2;
  // ---- planta baja + nivel 1 ----
  // El bloque A no llega a la torre del frente: de 6,15 a 8,49 por el sur
  // queda la planta baja de la 001 (bajo la torre) y la torre misma.
  const piezas: XY[][] =
    b.k === 'A'
      ? [rectP(b.x0, 0, b.x1, Y_TORRE), rectP(8.49, Y_TORRE, b.x1, Y_SUR)]
      : [rectP(b.x0, 0, b.x1, Y_SUR)];
  piezas.forEach((pts, i) => {
    const planta = Ms(pts);
    const ex: Prim[] = [];
    const [px0, py0, px1, py1] = [pts[0][0], pts[0][1], pts[2][0], pts[2][1]];
    // las caras que dan a un patio: frente (salvo el A, que da a la calle) y fondo
    const yv = AL_PATIO[b.k];
    if (b.k !== 'A') ex.push(...vanos(planta, T, [px0, py1], [px0, py0], vanosPatio(px0, yv, pb, nv.n1), i));
    if (b.k !== 'C') ex.push(...vanos(planta, T, [px1, py0], [px1, py1], vanosPatio(px1, yv, pb, nv.n1).filter(([q]) => q[1] >= py0 && q[1] < py1), i + 1));
    // el frente del bloque A, detrás de los balcones: el pasillo abierto, la
    // puerta ventana del estar en planta baja y en el nivel 1
    if (b.k === 'A' && i === 0) {
      const f = cara(planta, T, [px0, Y_TORRE], [px0, 0]);
      ex.push(...hueco(f, [px0, 0.3], [px0, 1.7], 0, 2.66));
      ex.push(
        ...vanos(planta, T, [px0, Y_TORRE], [px0, 0], [
          [[px0, 2.85], [px0, 5.25], pb, pb + 2.3],
          [[px0, 3.08], [px0, 4.88], nv.n1, nv.n1 + 2.4],
          [[px0, 0.45], [px0, 1.5], nv.n1, nv.n1 + 2.2],
        ]),
      );
    }
    // las medianeras van ciegas y lisas: una buña por losa sólo sumaba trazos
    it.push(prisma(planta, 0, n2, HOR, 2, { extras: ex }));
  });
  // ---- nivel 2: dormitorios sobre el pasillo, baños y escaleras detrás ----
  {
    const pts = rectP(b.dorm[0], 0, b.dorm[1], Y_DORM);
    const planta = Ms(pts);
    const ex: Prim[] = [
      ...vanos(planta, T, [b.dorm[0], Y_DORM], [b.dorm[0], 0], [vanoN2(b.dorm[0], n2)], 0),
      ...vanos(planta, T, [b.dorm[1], 0], [b.dorm[1], Y_DORM], [vanoN2(b.dorm[1], n2)], 1),
    ];
    it.push(prisma(planta, n2, nv.techo, HOR, 3, { extras: ex }));
  }
  // ⚠ En el A va en dos piezas, cortadas a la altura de la torre del frente:
  // entera, asomaba por delante de la torre y armaba un ciclo del pintor con
  // ella y con la planta baja (cada una tapaba a la siguiente).
  const [x0, x1] = b.bajo;
  const cortes = b.k === 'A' ? [Y_DORM, Y_TORRE, Y_SUR] : [Y_DORM, Y_SUR];
  for (let i = 0; i + 1 < cortes.length; i++) {
    const [ya, yb] = [cortes[i], cortes[i + 1]];
    const planta = Ms(rectP(x0, ya, x1, yb));
    const dentro = (v: Vano) => v[0][1] >= ya && v[1][1] <= yb;
    const ex: Prim[] = [];
    // el frente del A queda contra la torre, salvo la escalera de arriba
    if (b.k !== 'A' || i === 0) ex.push(...vanos(planta, T, [x0, yb], [x0, ya], vanosN2Bajo(x0, n2).filter(dentro), 0));
    if (b.k !== 'C') ex.push(...vanos(planta, T, [x1, ya], [x1, yb], vanosN2Bajo(x1, n2).filter(dentro), 1));
    it.push(prisma(planta, n2, nv.techo, HOR, 3, { extras: ex }));
  }
  return it;
}

/** Los pretiles de 1 m de las azoteas, sobre la medianera norte, y los
 *  parrilleros (con su chimenea) de cada dúplex. */
function azoteas(): Item[] {
  const it: Item[] = [];
  const pretil = (x0: number, x1: number, z: number) => it.push(caja(x0, 0, x1, 0.3, z, z + 1, HOR, 4));
  const parrillero = (x0: number, y0: number, x1: number, y1: number, z: number, alto = 2.2, chim = 0.9) => {
    it.push(caja(x0, y0, x1, y1, z, z + alto, BLANCO, 4));
    const cx = (x0 + x1) / 2;
    it.push(caja(cx - 0.3, y0 + 0.12, cx + 0.3, y0 + 0.62, z + alto, z + alto + chim, BLANCO, 5));
  };
  const { A, B, C } = BLOQ;
  // A: azoteas de la 101 (al frente) y la 102
  pretil(6.15, 10.1, A.n2);
  pretil(15.1, 18.56, A.n2);
  parrillero(7.58, 0.3, 8.97, 1.0, A.n2);
  parrillero(16.15, 0.3, 17.55, 1.0, A.n2);
  // B: la salida a los tanques y el parrillero de la 103; azotea de la 104
  it.push(caja(24.6, 0, 27.86, 1.0, B.n2, B.techo, BLANCO, 4));
  parrillero(25.61, 1.0, 27.01, 1.85, B.n2, 2.0);
  pretil(33.66, 37.0, B.n2);
  // entre B y C: los dos parrilleros sobre el pasillo
  pretil(37.0, 41.1, ENTRE_BC);
  parrillero(38.26, 0.3, 39.81, 2.9, ENTRE_BC);
  // C: azoteas de la 105 y la 106 (que sigue sobre la 007)
  pretil(41.1, 44.41, C.n2);
  pretil(50.21, 53.56, C.n2);
  parrillero(55.24, 0.3, 56.09, 3.7, U007, 2.0);
  return it;
}

/** La torre de tanques sobre el bloque B: cuatro de 2.000 l y el de
 *  incendio, de 5.000 l, en el medio. */
function tanques(): Item[] {
  const it: Item[] = [];
  const z0 = BLOQ.B.techo;
  const oct = (cx: number, cy: number, r: number): XY[] =>
    Array.from({ length: 8 }, (_, i) => [cx + r * Math.cos(((i + 0.5) * Math.PI) / 4), cy + r * Math.sin(((i + 0.5) * Math.PI) / 4)]);
  const T: [number, number, number, number][] = [
    [28.75, 1.6, 0.78, TANQUES],
    [28.75, 3.44, 0.78, TANQUES],
    [32.69, 1.6, 0.78, TANQUES],
    [32.69, 3.44, 0.78, TANQUES],
    [30.71, 2.52, 1.05, TANQUES - 0.3],
  ];
  for (const [cx, cy, r, z1] of T) {
    it.push(quad(oct(cx, cy, r), z0 + 0.25, z1, BLANCO, 4));
    it.push(quad(oct(cx, cy, r * 0.45), z1, z1 + 0.3, BLANCO, 5)); // la tapa
    it.push(quad(oct(cx, cy, r * 0.75), z0, z0 + 0.25, GRIS, 4)); // la base
  }
  return it;
}

// ---- el frente: marco de ladrillo, balcones, planta baja ------------------------------
function frente(T: V3): Item[] {
  const it: Item[] = [];
  const A = BLOQ.A;
  // la torre de ladrillo (dormitorios de la 101), de la losa del nivel 1 al marco
  {
    const pts = rectP(4.0, Y_TORRE, 8.49, Y_SUR);
    const planta = Ms(pts);
    const ex: Prim[] = [
      ...vanos(
        planta,
        T,
        [4.0, Y_SUR],
        [4.0, Y_TORRE],
        [
          [[4.0, 6.35], [4.0, 8.15], A.n1 + 0.95, A.n1 + 2.4],
          [[4.0, 6.35], [4.0, 8.15], A.n2 + 0.95, A.n2 + 2.4],
        ],
        0,
        [A.n1 - 0.2, MARCO],
      ),
      ...vanos(planta, T, [4.0, Y_TORRE], [8.49, Y_TORRE], [], 0, [A.n1 - 0.2, MARCO]),
      ...vanos(planta, T, [8.49, Y_SUR], [4.0, Y_SUR], [], 0, [A.n1 - 0.2, MARCO]),
    ];
    it.push(prisma(planta, A.n1 - 0.2, MARCO, LAD, 3, { extras: ex }));
  }
  // bajo la torre: la planta baja del dormitorio de la 001
  {
    const planta = Ms(rectP(6.15, Y_TORRE, 8.49, Y_SUR));
    const ex = vanos(planta, T, [6.15, Y_SUR], [6.15, Y_TORRE], [[[6.15, 6.35], [6.15, 8.15], PB.A + 0.95, PB.A + 2.4]], 1);
    it.push(prisma(planta, 0, A.n1 - 0.2, HOR, 2, { extras: ex }));
  }
  // el pilar del otro costado, sobre la medianera norte, y la viga
  {
    const planta = Ms(rectP(4.0, 0, 6.15, 0.3));
    const ex = [
      ...vanos(planta, T, [4.0, 0.3], [4.0, 0], [], 0, [0, VIGA]),
      ...vanos(planta, T, [4.0, 0.3], [6.15, 0.3], [], 0, [0, VIGA]),
    ];
    it.push(prisma(planta, 0, VIGA, LAD, 2, { extras: ex }));
  }
  {
    const planta = Ms(rectP(4.0, 0, 4.95, Y_TORRE));
    const ex = [
      ...vanos(planta, T, [4.0, Y_TORRE], [4.0, 0], [], 0, [VIGA, MARCO]),
      ...vanos(planta, T, [4.0, 0.3], [4.95, 0.3], [], 0, [VIGA, MARCO]),
      ...vanos(planta, T, [4.95, 0], [4.95, Y_TORRE], [], 0, [VIGA, MARCO]),
    ];
    it.push(prisma(planta, VIGA, MARCO, LAD, 4, { extras: ex }));
  }
  // las dos losas de los balcones (nivel 1 y la azotea de la 101) con su
  // baranda de vidrio de marco negro, en paños de ≤ 3 m
  for (const z of [A.n1 - 0.05, A.n2]) {
    it.push(caja(4.1, 0.3, 6.15, Y_TORRE, z - 0.22, z, GRIS, 3));
    const n = 2;
    for (let i = 0; i < n; i++) {
      const y0 = 0.3 + ((Y_TORRE - 0.3) * i) / n;
      const y1 = 0.3 + ((Y_TORRE - 0.3) * (i + 1)) / n;
      const pts = banda([4.1, y0], [4.1, y1], 0.05, [5, 2]);
      const [a, b] = [M([4.1, y0]), M([4.1, y1])];
      const ex = [L('l-bar', [a[0], a[1], z + 1], [b[0], b[1], z + 1]), L('l-bar', [a[0], a[1], z], [a[0], a[1], z + 1])];
      it.push(quad(pts, z, z + 1, BAR, 5, { sinSombra: true, extras: ex }));
    }
  }
  // la chimenea gris del parrillero del nivel 1, que asoma por el marco.
  // ⚠ Entera sobre el bloque (de 6,15 para atrás; en la planta arranca en
  // 5,72): a caballo del plano que separa el pilar del bloque, el pintor no
  // la puede ordenar contra los dos.
  it.push(caja(6.15, 1.74, 6.78, 2.6, A.n2, 8.3, GRIS, 4));
  it.push(caja(6.15, 1.68, 6.84, 2.66, 8.3, 8.42, GRIS, 4));
  // el parrillero de la planta baja, bajo el balcón
  it.push(caja(4.8, 1.85, 6.15, 2.85, 0, 2.2, BLANCO, 2));
  return it;
}

/** La línea de propiedad: los dos pilares grises, la puerta de reja del acceso
 *  común y el portón corredizo del retiro de la 001. */
function cerco(): Item[] {
  const it: Item[] = [];
  it.push(caja(0, 0, 1.15, 0.3, 0, 2.5, GRIS, 2));
  it.push(caja(0, 2.55, 1.15, 2.85, 0, 2.5, GRIS, 2));
  it.push(reja([0.95, 0.3], [0.95, 2.55], 0, 2.3, [2, 1]));
  for (const [y0, y1] of [[2.85, 5.75], [5.75, 8.6]] as const) it.push(reja([0.1, y0], [0.1, y1], 0, 2.1, [2, 5]));
  // el retiro: canteros contra la medianera sur y frente a la terraza
  it.push(caja(1.2, 8.1, 4.0, 8.6, 0, 0.45, BLANCO, 2));
  [
    [1.8, 8.3, 0.42],
    [3.1, 8.32, 0.4],
  ].forEach(([x, y, r], i) => {
    const q = M([x, y]);
    it.push(mata(q[0], q[1], 0.45, r, 6, null, 30 + i));
  });
  return it;
}

/** Reja negra de `a` a `b` (portón, puerta): una banda de 4 cm sin relleno con
 *  sus barrotes. Como prisma convexo, el motor la ordena bien en cualquier
 *  giro (ver la nota de `reja` en cajal.ts). */
const REJA: Estilo = { sup: '', e: '', s: '', sil: 'l-bar', ari: 'l-bar' };
function reja(a: XY, b: XY, z: number, alto: number, adentro: XY, fase = 5): Solido {
  const pts = banda(a, b, 0.04, adentro);
  const [A, B] = [M(a), M(b)];
  const largo = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const at = (t: number, h: number): V3 => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, z + h];
  const extras: Prim[] = [L('l-reja', at(0, alto * 0.55), at(1, alto * 0.55))];
  for (let s = 0.12; s < largo - 0.05; s += 0.12) extras.push(L('l-reja', at(s / largo, 0), at(s / largo, alto)));
  return quad(pts, z, z + alto, REJA, fase, { sinSombra: true, extras });
}

// ---- los núcleos entre bloques, los patios y la 007 ---------------------------------
function entreBloques(T: V3): Item[] {
  const it: Item[] = [];
  /** La piel de ladrillo de un núcleo sobre su patio, de y a y + PIEL. */
  function piel(x0: number, x1: number, y: number, alto: number, ventanas: [number, number, number, number][]): Solido {
    const yp = y + PIEL;
    const planta = Ms(rectP(x0, y, x1, yp));
    const ex = vanos(planta, T, [x0, yp], [x1, yp], ventanas.map(([a, b, z0, z1]): Vano => [[a, yp], [b, yp], z0, z1]), 0, [0, alto]);
    return prisma(planta, 0, alto, LAD, 2, { extras: ex });
  }
  // entre A y B: la escalera común (al norte, hasta la sala de bombas) y los
  // patios de las 002 y 003 al sur
  // ⚠ Los dos núcleos son de revoque y el ladrillo es una PIEL de 15 cm sobre
  // la cara del patio: con el estilo de ladrillo en el prisma entero, la
  // medianera norte —la que se ve al llegar— salía naranja.
  it.push(caja(18.56, 0, 24.6, 3.88, 0, NUCLEO, HOR, 2));
  it.push(piel(18.56, 24.6, 3.88, NUCLEO, []));
  {
    const pts = rectP(18.56, 0, 24.6, 2.98);
    const planta = Ms(pts);
    const ex = vanos(planta, T, [18.56, 2.98], [24.6, 2.98], [[[20.2, 2.98], [20.8, 2.98], NUCLEO + 1.4, NUCLEO + 2.0]], 0);
    it.push(prisma(planta, NUCLEO, NUCLEO_TECHO, HOR, 3, { extras: ex }));
  }
  it.push(caja(18.56, 2.98, 24.6, 3.88, NUCLEO, NUCLEO + 0.55, BLANCO, 4)); // el cantero
  // (matas chicas y contra el borde de afuera: más grandes, su caja pisa la
  // sala de bombas en cuanto la maqueta gira)
  for (let i = 0; i < 4; i++) {
    const q = M([19.4 + i * 1.45, 3.47]);
    it.push(mata(q[0], q[1], NUCLEO + 0.55, 0.3, 6, null, 20 + i));
  }
  // entre B y C: el pasillo (al norte) y los patios de las 004 y 005
  it.push(caja(37.0, 0, 41.1, 3.0, 0, ENTRE_BC, HOR, 2));
  it.push(piel(37.0, 41.1, 3.0, ENTRE_BC, [[38.3, 39.8, BLOQ.B.n1 + 0.4, BLOQ.B.n1 + 1.9]]));
  // la 007, al fondo: dos niveles en L, abrazando su patio
  {
    const pts = rectP(53.56, 0, 60.35, 3.75);
    const planta = Ms(pts);
    const ex = [
      ...vanos(planta, T, [53.56, 3.75], [57.7, 3.75], [
        [[54.4, 3.75], [56.2, 3.75], PB.C, PB.C + 2.4],
        [[54.9, 3.75], [56.4, 3.75], 3.55 + 0.95, 3.55 + 2.4],
      ], 0),
    ];
    it.push(prisma(planta, 0, U007, HOR, 2, { extras: ex }));
  }
  {
    const pts = rectP(57.7, 3.75, 60.35, Y_SUR);
    const planta = Ms(pts);
    const ex = [
      ...vanos(planta, T, [57.7, Y_SUR], [57.7, 3.75], [
        [[57.7, 5.75], [57.7, 7.55], PB.C + 0.95, PB.C + 2.4],
        [[57.7, 5.75], [57.7, 7.55], 3.55 + 0.95, 3.55 + 2.4],
      ], 1),
    ];
    it.push(prisma(planta, 0, U007, HOR, 2, { extras: ex }));
  }
  // pretil de la azotea no transitable de la 007
  it.push(caja(56.09, 0, 60.35, 0.3, U007, U007 + 0.4, HOR, 4));
  it.push(caja(60.05, 0.3, 60.35, 3.75, U007, U007 + 0.4, HOR, 4));

  // los patios: la medianera sur (2,4 m), la divisoria liviana de 2 m entre
  // las dos unidades y un árbol chico en algunos
  const patios: [number, number, number, number][] = [
    // x0, x1, y0 (donde arranca el patio), x de la divisoria
    [18.56, 24.6, 3.88 + PIEL, 21.58],
    [37.0, 41.1, 3.0 + PIEL, 39.03],
    [53.56, 57.7, 3.75, 55.6],
  ];
  patios.forEach(([x0, x1, y0, xd], i) => {
    it.push(caja(x0, 8.6, x1, Y_SUR, 0, 2.4, HOR, 2));
    it.push(caja(xd - 0.05, y0, xd + 0.05, 8.6, 0, 2.0, BLANCO, 2));
    const q = M([(x0 + xd) / 2, (y0 + 8.6) / 2 + 0.6]);
    it.push(mata(q[0], q[1], 0, 0.55, 6, null, 10 + i));
    if (i !== 1) {
      const r = M([(xd + x1) / 2, (y0 + 8.6) / 2 - 0.4]);
      it.push(mata(r[0], r[1], 0, 0.48, 6, null, 14 + i));
    }
  });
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
  // vereda y cordón (Ignacio Núñez: vereda de 3 m, calle de 8)
  suelo(rectP(-3.0, TABLERO[0][1], 0, TABLERO[1][1]), 'c-acera');
  linea([[-3.0, TABLERO[0][1]], [-3.0, TABLERO[1][1]]], 'l-cordon');
  linea([[-3.25, TABLERO[0][1]], [-3.25, TABLERO[1][1]]], 'l-fin');
  for (let y = -1.0; y < 10.3; y += 1.6) linea([[-3.0, y], [0, y]], 'l-tab2');
  // el retiro y el pasillo de acceso
  suelo(rectP(0, 0.3, 4.0, 8.6), 'c-acera');
  for (const x of [0.8, 1.6, 2.4, 3.2]) linea([[x, 2.85], [x, 8.1]], 'l-tab2');
  linea([[0, 1.75], [6.15, 1.75]], 'l-tab');
  // los patios: el piso, con sus juntas
  for (const [x0, x1, y0] of [[18.56, 24.6, 3.88], [37.0, 41.1, 3.0], [53.56, 57.7, 3.75]] as const) {
    suelo(rectP(x0, y0, x1, 8.6), 'c-acera');
    for (let x = x0 + 0.6; x < x1 - 0.1; x += 0.6) linea([[x, y0], [x, 8.6]], 'l-tab2');
  }
  // linderos: el lote y la prolongación de sus lados sobre los vecinos
  linea([[0, TABLERO[0][1]], [0, TABLERO[1][1]]], 'l-nari');
  linea([[60.35, TABLERO[0][1]], [60.35, TABLERO[1][1]]], 'l-nari');
  linea([[TABLERO[0][0], 0], [TABLERO[1][0], 0]], 'l-nari');
  linea([[TABLERO[0][0], Y_SUR], [TABLERO[1][0], Y_SUR]], 'l-nari');
  return prisma(Ms(esquinas(TABLERO)), -1.1, 0, BASE, 1, { extras: ex });
}

function ambiente(): Item[] {
  const it: Item[] = [];
  // el plátano de la vereda (el de las fotos) y uno más chico hacia el norte.
  // ⚠ Lejos de todo: la caja de un grupo gira con la maqueta y llega hasta
  // r·√2 del centro; más cerca, pisa el portón y arma ciclos.
  for (const [x, y, h, r, s] of [[-2.65, 7.2, 6.8, 1.7, 3], [-2.65, 1.2, 5.2, 1.3, 7]] as const) {
    const q = M([x, y]);
    it.push(arbol(q[0], q[1], h, r, 6, SOL, s));
  }
  for (const [x, y, paso] of [[-1.4, 3.9, 0.06], [-2.3, 4.3, -0.05], [2.6, 1.0, 0]] as const) {
    const q = M([x, y]);
    it.push(figura(q[0], q[1], 0, 6, SOL, paso));
  }
  return it;
}

export function maquetaItalia(vista: Vista = VISTA_ITALIA, giro = 0): Dibujo {
  COS = Math.cos(((A0 + giro) * Math.PI) / 180);
  SIN = Math.sin(((A0 + giro) * Math.PI) / 180);
  const T = proyeccion(vista).T;
  const items: Item[] = [
    ...bloque(BLOQUES.A, T),
    ...bloque(BLOQUES.B, T),
    ...bloque(BLOQUES.C, T),
    ...frente(T),
    ...cerco(),
    ...entreBloques(T),
    ...azoteas(),
    ...tanques(),
    ...ambiente(),
  ];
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
/** El norte real, de la flecha de la lámina de obra: 27,5° a la derecha del
 *  "arriba" de la planta (la calle a la derecha). En el sistema de `M` antes
 *  de girar, "arriba" de la lámina es +y del motor y "derecha" es +x. */
const NORTE: XY = [Math.sin((27.5 * Math.PI) / 180), Math.cos((27.5 * Math.PI) / 180)];

/** Lo más alto de la maqueta a cada distancia del centro de giro: con esto el
 *  encuadre sale fijo para cualquier giro (ver Cajal). [radio, altura] */
const SILUETA: [number, number][] = [
  [RADIO, -1.1],
  [RADIO, 0],
  [32.5, 6.8], // copa del plátano de la vereda
  [32.6, 6.55], // la 007, al fondo
  [25.9, 9.35], // bloque C
  [24.7, 8.86], // el marco del frente
  [5.6, 11.2], // tanques
];

export const TITULO_ITALIA =
  'Maqueta de Terrazas de Italia, viviendas en tres bloques escalonados en Ignacio Núñez: ' +
  'marco de ladrillo visto al frente, patios entre los bloques y azoteas con parrilleros.';

/** Todo lo que necesita `armarLamina` para la maqueta en un giro. */
export function laminaItaliaGiro(giro: number, vista: Vista = VISTA_ITALIA) {
  const dibujo = maquetaItalia(vista, giro);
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
  const [nu, nv] = NORTE;
  return {
    dibujo,
    vista,
    titulo: TITULO_ITALIA,
    idTitulo: 'axo-italia',
    marco: { x, y, w: Math.max(...us) + 4 - x, h: Math.max(...vs) + 4 - y },
    // ⚠ No en la esquina de Cajal: con un radio tan grande ahí el "0" queda
    // fuera del encuadre. Va delante del círculo que barre el tablero (así la
    // maqueta no le pasa por encima al girar), buscado con el encuadre a mano.
    escala: { x0: CM[0] - RADIO * 0.15, y: CM[1] - RADIO * 1.04, z: -1.1, largo: 10 },
    norte: {
      c: [CM[0] - RADIO * 0.98, CM[1] + RADIO * 0.62] as XY,
      r: 1.3,
      dir: [nu * Math.cos(ang) - nv * Math.sin(ang), nu * Math.sin(ang) + nv * Math.cos(ang)] as XY,
    },
  };
}
