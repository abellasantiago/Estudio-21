/*
 * Motor de dibujo de la axonometría de "Quiénes somos".
 * ---------------------------------------------------------------------------
 * Una escena de verdad —sólidos en metros: X al este, Y al norte, Z arriba—
 * vista con una axonometría ORTOGONAL (rayos paralelos, sin fuga) desde el
 * sureste y desde arriba. Todo se resuelve en build: sale un SVG plano.
 *
 * Ocultamiento por algoritmo del pintor. Cada sólido se pinta con rellenos
 * opacos (tono de papel según hacia dónde mira la cara) y encima sus aristas;
 * lo que está más cerca se pinta después y tapa lo de atrás. El orden sale de
 * un orden topológico entre cajas que se pisan en pantalla: dos cajas que no se
 * cortan siempre tienen un eje que las separa, y ese eje dice cuál queda detrás
 * (la mirada avanza hacia −X, +Y y −Z).
 *
 * Jerarquía de línea de dibujo de arquitectura, automática:
 *   · silueta (arista con una sola cara visible) → trazo grueso;
 *   · arista entre dos caras visibles → trazo fino;
 *   · caras sobre un plano de corte → poché, con contorno más grueso todavía.
 */

export type XY = readonly [number, number];
export type V3 = readonly [number, number, number];

const EPS = 1e-6;

export interface Vista {
  az: number; // giro en planta (°), entre 0 y 90: se ve la cara sur y la este
  el: number; // elevación de la mirada (°)
  esc: number; // unidades de viewBox por metro
}

export interface Proy {
  p(x: number, y: number, z: number): XY;
  /** Distancia a lo largo de la mirada: mayor = más lejos. */
  prof(x: number, y: number, z: number): number;
  /** Vector unitario hacia la cámara. */
  T: V3;
  /** Unidades de viewBox por metro. */
  esc: number;
}

export function proyeccion({ az, el, esc }: Vista): Proy {
  const a = (az * Math.PI) / 180;
  const e = (el * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const ce = Math.cos(e);
  const se = Math.sin(e);
  return {
    p: (x, y, z) => [(x * ca + y * sa) * esc, -(z * ce + (y * ca - x * sa) * se) * esc],
    prof: (x, y, z) => (y * ca - x * sa) * ce - z * se,
    T: [ce * sa, -ce * ca, se],
    esc,
  };
}

export interface Caja {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
}

/** Región que quita un corte de esquina: x < X < x1 · y0 < Y < y · z0 < Z < z1. */
export interface Corte {
  x: number;
  y: number;
  z0: number;
  z1: number;
  /** Hasta dónde llega hacia el este (por defecto, sin límite). */
  x1?: number;
  /** Hasta dónde llega hacia el sur (por defecto, sin límite). */
  y0?: number;
}

/** Clases CSS de un sólido: un relleno por orientación de cara + dos trazos. */
export interface Estilo {
  sup: string; // cara superior
  e: string; // caras que miran al este (+X)
  s: string; // caras que miran al sur (−Y)
  sil: string; // silueta
  ari: string; // aristas entre dos caras visibles
  /** Relleno y contorno de sus caras cortadas (por defecto, poché macizo).
   *  El vidrio cortado no es un macizo: lleva su propio tono. */
  poche?: string;
  cor?: string;
}

/** Detalle suelto: en 3D (l/p) o ya en coordenadas de pantalla (L/P/O). */
export type Prim =
  | { k: 'l'; pts: V3[]; c: string }
  | { k: 'p'; pts: V3[]; c: string }
  | { k: 'L'; pts: XY[]; c: string }
  | { k: 'P'; pts: XY[]; c: string }
  | { k: 'O'; x: number; y: number; r: number; c: string; relleno: boolean }
  | { k: 'D'; d: string; c: string; trazo: boolean; bbox: readonly [XY, XY] }; // path ya armado, en pantalla

/** Prisma vertical: un polígono en planta extruido entre z0 y z1. */
export interface Solido {
  t: 's';
  planta: XY[];
  z0: number;
  z1: number;
  estilo: Estilo;
  fase: number;
  /** La cara superior es un plano de corte (un tabique cortado a media altura). */
  techoCortado?: boolean;
  /** Detalles pegados a sus caras: se pintan sobre los rellenos, bajo las aristas. */
  extras?: Prim[];
  sinSombra?: boolean;
  /** Va detrás de todo por construcción (un lindero, del lado opuesto a la
   *  cámara): se pinta antes que el resto, sin entrar en el orden del pintor. */
  fondo?: boolean;
}

/** Algo que no es un prisma (árbol, figura, baranda): caja para ordenar + dibujo. */
export interface Grupo {
  t: 'g';
  caja: Caja;
  fase: number;
  prims: (P: Proy) => Prim[];
  /** Polígonos que proyecta en el suelo (ya calculados). */
  sombra?: XY[][];
  /** 'contigua': sólo se juntan en un path partes SEGUIDAS de la misma clase —
   *  para grupos cuyas piezas se pisan entre sí y el orden interno importa. */
  fusion?: 'contigua';
  fondo?: boolean;
}

export type Item = Solido | Grupo;

export interface Escena {
  /** El zócalo de la maqueta: se pinta primero y sus extras son el suelo. */
  base: Solido;
  items: Item[];
  cortes: Corte[];
  /** Corrimiento de la sombra sobre el suelo por cada metro de altura. */
  sol: XY;
  /** Rectángulo del suelo donde pueden caer sombras (el borde del zócalo). */
  recorteSombra: readonly [XY, XY];
  /** Si el zócalo no es un rectángulo alineado a los ejes (una maqueta que
   *  gira): polígono CONVEXO del suelo, que reemplaza a `recorteSombra`. */
  sueloSombra?: readonly XY[];
  claseSombra: string;
}

export interface Elemento {
  d: string;
  c: string;
  trazo: boolean;
  fase: number;
  /** Posición en el orden del pintor (0 = lo primero que se pinta). */
  orden: number;
}

export interface Dibujo {
  elementos: Elemento[];
  limites: { x: number; y: number; w: number; h: number };
  /** Cajas que se interpenetran (su orden sale a ojo) y ciclos rotos. Tiene
   *  que quedar vacío: si no, algo se va a tapar mal. */
  avisos: string[];
}

// ---------------------------------------------------------------------------
// formato de path compacto (1 decimal, pares separados por espacio)
export const n1 = (v: number) => String(Math.round(v * 10) / 10);
const seq = (pts: readonly XY[]) => pts.map((q) => n1(q[0]) + ' ' + n1(q[1])).join(' ');
const poli = (pts: readonly XY[], cerrar: boolean) => 'M' + seq(pts) + (cerrar ? 'Z' : '');
const circulo = (x: number, y: number, r: number) =>
  `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0`;

const areaFirmada = (pts: readonly XY[]) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};

// ---------------------------------------------------------------------------
// caras visibles de un prisma
interface Cara {
  pts: V3[];
  c: string;
  cortada: boolean;
  /** Normal hacia afuera. */
  n: V3;
}

function enCorte(nx: number, ny: number, p: XY, q: XY, s: Solido, cortes: Corte[]) {
  for (const c of cortes) {
    if (s.z1 <= c.z0 + EPS || s.z0 >= c.z1 - EPS) continue;
    const y0 = c.y0 ?? -Infinity;
    const x1 = c.x1 ?? Infinity;
    if (nx > 0.999 && Math.abs(p[0] - c.x) < EPS && Math.max(p[1], q[1]) <= c.y + EPS && Math.min(p[1], q[1]) >= y0 - EPS)
      return true;
    if (ny < -0.999 && Math.abs(p[1] - c.y) < EPS && Math.min(p[0], q[0]) >= c.x - EPS && Math.max(p[0], q[0]) <= x1 + EPS)
      return true;
  }
  return false;
}

function carasVisibles(s: Solido, P: Proy, cortes: Corte[]): Cara[] {
  const planta = areaFirmada(s.planta) < 0 ? [...s.planta].reverse() : s.planta;
  const lados: (Cara & { prof: number })[] = [];
  for (let i = 0; i < planta.length; i++) {
    const p = planta[i];
    const q = planta[(i + 1) % planta.length];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy);
    if (len < EPS) continue;
    const nx = dy / len;
    const ny = -dx / len;
    if (nx * P.T[0] + ny * P.T[1] <= EPS) continue; // mira para el otro lado
    const cortada = enCorte(nx, ny, p, q, s, cortes);
    lados.push({
      pts: [
        [p[0], p[1], s.z0],
        [q[0], q[1], s.z0],
        [q[0], q[1], s.z1],
        [p[0], p[1], s.z1],
      ],
      c: cortada ? (s.estilo.poche ?? 'poche') : Math.abs(ny) >= Math.abs(nx) ? s.estilo.s : s.estilo.e,
      cortada,
      n: [nx, ny, 0],
      prof: P.prof((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (s.z0 + s.z1) / 2),
    });
  }
  lados.sort((a, b) => b.prof - a.prof);
  const techo: Cara = {
    pts: planta.map(([x, y]) => [x, y, s.z1] as V3),
    c: s.techoCortado ? (s.estilo.poche ?? 'poche') : s.estilo.sup,
    cortada: !!s.techoCortado,
    n: [0, 0, 1],
  };
  return [...lados, techo];
}

// aristas de las caras visibles, clasificadas por cuántas caras las comparten
function aristas(caras: Cara[]) {
  const m = new Map<string, { a: V3; b: V3; n: number; cor: boolean; caras: Cara[] }>();
  const key = (v: V3) => `${v[0].toFixed(3)},${v[1].toFixed(3)},${v[2].toFixed(3)}`;
  for (const f of caras) {
    for (let i = 0; i < f.pts.length; i++) {
      const a = f.pts[i];
      const b = f.pts[(i + 1) % f.pts.length];
      const ka = key(a);
      const kb = key(b);
      if (ka === kb) continue;
      const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const e = m.get(k);
      if (e) {
        e.n++;
        e.cor ||= f.cortada;
        e.caras.push(f);
      } else m.set(k, { a, b, n: 1, cor: f.cortada, caras: [f] });
    }
  }
  return [...m.values()];
}

// ---------------------------------------------------------------------------
// sombras arrojadas sobre el suelo (z = 0)
// ---------------------------------------------------------------------------
// costuras: dos piezas que se tocan y siguen el mismo plano son el MISMO muro
// (o la misma losa). El motor sólo ordena bien prismas convexos, así que un
// muro largo o una planta en L se arma con varias piezas pegadas, y cada una
// dibujaba su contorno en la unión: una línea donde en la obra no hay nada.
// Una arista se calla en el tramo en que, del otro lado, su cara sigue en otra
// cara del mismo plano, la misma orientación y el MISMO relleno (un cambio de
// material sí es una línea). Lo que sigue a la vista se dibuja igual.

/** Una cara en su plano: base (u, v), distancia al origen y su caja en 3D. */
interface Plano {
  cara: Cara;
  d: number;
  u: V3;
  v: V3;
  /** Centro de la cara en (u, v). */
  c2: XY;
  min: V3;
  max: V3;
  /** Distancia en cm, redondeada: la clave del índice. */
  cm: number;
}
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function plano(f: Cara): Plano {
  const [a, b] = f.pts;
  const e: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(e[0], e[1], e[2]);
  const u: V3 = [e[0] / l, e[1] / l, e[2] / l];
  const n = f.n;
  const v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  let cu = 0;
  let cv = 0;
  for (const p of f.pts) {
    for (let k = 0; k < 3; k++) {
      if (p[k] < min[k]) min[k] = p[k];
      if (p[k] > max[k]) max[k] = p[k];
    }
    cu += dot3(p, u);
    cv += dot3(p, v);
  }
  const d = dot3(n, a);
  return { cara: f, d, u, v, c2: [cu / f.pts.length, cv / f.pts.length], min, max, cm: Math.round(d * 100) };
}
/** El índice va en dos niveles: orientación (texto, se arma una vez por cara)
 *  y distancia en cm (número). Al buscar se miran también las dos distancias
 *  vecinas, por si el redondeo partió un plano. */
const claveNormal = (n: V3) => `${n[0].toFixed(3)},${n[1].toFixed(3)},${n[2].toFixed(3)}`;

/** Tramo [t0, t1] del segmento p→q (en 2D) que cae dentro del polígono convexo. */
function tramoDentro(p: XY, q: XY, poly: XY[]): [number, number] | null {
  let t0 = 0;
  let t1 = 1;
  const sg = areaFirmada(poly) < 0 ? -1 : 1;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    // normal hacia adentro del lado a→b
    const nx = -(b[1] - a[1]) * sg;
    const ny = (b[0] - a[0]) * sg;
    const num = (p[0] - a[0]) * nx + (p[1] - a[1]) * ny; // ≥ 0 adentro
    const den = dx * nx + dy * ny;
    if (Math.abs(den) < 1e-12) {
      if (num < 0) return null;
      continue;
    }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}

/** Índice de todas las caras visibles, por plano; y el plano de cada cara. */
interface Costuras {
  /** De cada cara: su plano y los demás planos de su misma orientación, por cm. */
  de: Map<Cara, { pl: Plano; mismos: Map<number, Plano[]> }>;
}
function indiceCosturas(caras: Cara[][]): Costuras {
  const porNormal = new Map<string, Map<number, Plano[]>>();
  const de: Costuras['de'] = new Map();
  for (const cs of caras)
    for (const f of cs) {
      if (!f.c || f.cortada) continue;
      const pl = plano(f);
      const kn = claveNormal(f.n);
      let mismos = porNormal.get(kn);
      if (!mismos) porNormal.set(kn, (mismos = new Map()));
      const l = mismos.get(pl.cm);
      if (l) l.push(pl);
      else mismos.set(pl.cm, [pl]);
      de.set(f, { pl, mismos });
    }
  return { de };
}

/** Lo que queda de la arista a→b: los tramos a la vista ([t0, t1] de 0 a 1)
 *  y, por cada tramo callado, una TIRA del relleno de su cara que cruza la
 *  costura. Sin la tira, los dos bordes suavizados (antialias) de los rellenos
 *  vecinos dejan pasar el fondo y se ve un hilo claro donde no hay línea. */
const COSTURA_PASO = 0.03; // cuánto se asoma del otro lado de la arista, en m
const COSTURA_TIRA = 0.04; // media tira, en m
function tramosVisibles(a: V3, b: V3, caras: Cara[], indice: Costuras): { libres: [number, number][]; tiras: { c: string; pts: V3[] }[] } {
  const tapados: [number, number][] = [];
  const tiras: { c: string; pts: V3[] }[] = [];
  const lo: V3 = [Math.min(a[0], b[0]) - COSTURA_PASO, Math.min(a[1], b[1]) - COSTURA_PASO, Math.min(a[2], b[2]) - COSTURA_PASO];
  const hi: V3 = [Math.max(a[0], b[0]) + COSTURA_PASO, Math.max(a[1], b[1]) + COSTURA_PASO, Math.max(a[2], b[2]) + COSTURA_PASO];
  for (const f of caras) {
    const ix = indice.de.get(f);
    if (!ix) continue;
    const pl = ix.pl;
    // primero los candidatos: mismo plano y caja que toque la arista
    const cands: Plano[] = [];
    for (let k = pl.cm - 1; k <= pl.cm + 1; k++)
      for (const otro of ix.mismos.get(k) ?? []) {
        if (otro.cara === f || otro.cara.c !== f.c) continue;
        if (Math.abs(otro.d - pl.d) > 1e-4 || dot3(otro.cara.n, f.n) < 1 - 1e-6) continue;
        if (otro.max[0] < lo[0] || otro.min[0] > hi[0] || otro.max[1] < lo[1] || otro.min[1] > hi[1] || otro.max[2] < lo[2] || otro.min[2] > hi[2])
          continue;
        cands.push(otro);
      }
    if (!cands.length) continue;
    const a2: XY = [dot3(a, pl.u), dot3(a, pl.v)];
    const b2: XY = [dot3(b, pl.u), dot3(b, pl.v)];
    // hacia afuera de la cara, en su plano: lejos de su centro
    const c2 = pl.c2;
    let ox = -(b2[1] - a2[1]);
    let oy = b2[0] - a2[0];
    const ol = Math.hypot(ox, oy);
    if (ol < 1e-9) continue;
    ox /= ol;
    oy /= ol;
    if ((c2[0] - a2[0]) * ox + (c2[1] - a2[1]) * oy > 0) {
      ox = -ox;
      oy = -oy;
    }
    const p: XY = [a2[0] + ox * COSTURA_PASO, a2[1] + oy * COSTURA_PASO];
    const q: XY = [b2[0] + ox * COSTURA_PASO, b2[1] + oy * COSTURA_PASO];
    for (const otro of cands) {
      const poly = otro.cara.pts.map((v): XY => [dot3(v, pl.u), dot3(v, pl.v)]);
      const t = tramoDentro(p, q, poly);
      if (!t || t[1] - t[0] <= 1e-4) continue;
      tapados.push(t);
      const fuera: V3 = [
        (ox * pl.u[0] + oy * pl.v[0]) * COSTURA_TIRA,
        (ox * pl.u[1] + oy * pl.v[1]) * COSTURA_TIRA,
        (ox * pl.u[2] + oy * pl.v[2]) * COSTURA_TIRA,
      ];
      const en = (k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      const [m0, m1] = [en(t[0]), en(t[1])];
      const mas = (v: V3, sg: number): V3 => [v[0] + fuera[0] * sg, v[1] + fuera[1] * sg, v[2] + fuera[2] * sg];
      tiras.push({ c: f.c, pts: [mas(m0, -1), mas(m1, -1), mas(m1, 1), mas(m0, 1)] });
    }
  }
  if (!tapados.length) return { libres: [[0, 1]], tiras };
  tapados.sort((x, y) => x[0] - y[0]);
  const libres: [number, number][] = [];
  let t = 0;
  for (const [t0, t1] of tapados) {
    if (t0 > t + 1e-3) libres.push([t, t0]);
    t = Math.max(t, t1);
  }
  if (t < 1 - 1e-3) libres.push([t, 1]);
  return { libres, tiras };
}

const interX = (p: XY, q: XY, x: number): XY => [x, p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])];
const interY = (p: XY, q: XY, y: number): XY => [p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]), y];

/** Sutherland–Hodgman contra un rectángulo alineado a los ejes. */
export function recortar(poly: readonly XY[], [a, b]: readonly [XY, XY]): XY[] {
  let out: XY[] = [...poly];
  const lados: [(p: XY) => boolean, (p: XY, q: XY) => XY][] = [
    [(p) => p[0] >= a[0], (p, q) => interX(p, q, a[0])],
    [(p) => p[0] <= b[0], (p, q) => interX(p, q, b[0])],
    [(p) => p[1] >= a[1], (p, q) => interY(p, q, a[1])],
    [(p) => p[1] <= b[1], (p, q) => interY(p, q, b[1])],
  ];
  for (const [dentro, cruce] of lados) {
    const ent = out;
    out = [];
    for (let i = 0; i < ent.length; i++) {
      const cur = ent[i];
      const prev = ent[(i + ent.length - 1) % ent.length];
      if (dentro(cur)) {
        if (!dentro(prev)) out.push(cruce(prev, cur));
        out.push(cur);
      } else if (dentro(prev)) out.push(cruce(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
}

/** Sutherland–Hodgman contra un polígono convexo (en cualquier sentido). */
export function recortarConvexo(poly: readonly XY[], clip: readonly XY[]): XY[] {
  let a = 0;
  for (let i = 0; i < clip.length; i++) {
    const p = clip[i];
    const q = clip[(i + 1) % clip.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  const s = a >= 0 ? 1 : -1;
  let out: XY[] = [...poly];
  for (let i = 0; i < clip.length && out.length; i++) {
    const p = clip[i];
    const q = clip[(i + 1) % clip.length];
    const lado = (r: XY) => s * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const cruce = (m: XY, n: XY): XY => {
      const t = lado(m) / (lado(m) - lado(n));
      return [m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t];
    };
    const ent = out;
    out = [];
    for (let k = 0; k < ent.length; k++) {
      const cur = ent[k];
      const prev = ent[(k + ent.length - 1) % ent.length];
      if (lado(cur) >= 0) {
        if (lado(prev) < 0) out.push(cruce(prev, cur));
        out.push(cur);
      } else if (lado(prev) >= 0) out.push(cruce(prev, cur));
    }
  }
  return out;
}

/** Sombra de un prisma: techo y base corridos + las caras laterales barridas. */
export function sombraPrisma(planta: readonly XY[], z0: number, z1: number, sol: XY): XY[][] {
  const zb = Math.max(0, z0);
  const sh = (x: number, y: number, z: number): XY => [x + z * sol[0], y + z * sol[1]];
  const polys: XY[][] = [planta.map(([x, y]) => sh(x, y, z1))];
  if (zb > EPS) polys.push(planta.map(([x, y]) => sh(x, y, zb)));
  for (let i = 0; i < planta.length; i++) {
    const p = planta[i];
    const q = planta[(i + 1) % planta.length];
    polys.push([sh(p[0], p[1], zb), sh(q[0], q[1], zb), sh(q[0], q[1], z1), sh(p[0], p[1], z1)]);
  }
  // Una planta convexa barrida por una traslación sigue siendo convexa: la
  // sombra entera es la envolvente de sus puntos → un polígono en vez de seis
  // (la sombra era el path más pesado del dibujo).
  return esConvexo(planta) ? [envolvente(polys.flat())] : polys;
}

function esConvexo(pl: readonly XY[]): boolean {
  let signo = 0;
  for (let i = 0; i < pl.length; i++) {
    const a = pl[i];
    const b = pl[(i + 1) % pl.length];
    const c = pl[(i + 2) % pl.length];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cr) < 1e-9) continue;
    if (!signo) signo = Math.sign(cr);
    else if (Math.sign(cr) !== signo) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// orden del pintor
function cajaDe(it: Item): Caja {
  if (it.t === 'g') return it.caja;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of it.planta) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x0, y0, z0: it.z0, x1, y1, z1: it.z1 };
}

const fmtCaja = (c: Caja) => `[${c.x0} ${c.y0} ${c.z0} → ${c.x1} ${c.y1} ${c.z1}]`;

/** Contorno de una caja en pantalla (un hexágono): envolvente de sus 8 vértices. */
function contornoPantalla(c: Caja, P: Proy): XY[] {
  const pts: XY[] = [];
  for (const x of [c.x0, c.x1]) for (const y of [c.y0, c.y1]) for (const z of [c.z0, c.z1]) pts.push(P.p(x, y, z));
  return envolvente(pts);
}

/** Envolvente convexa de un conjunto de puntos (cadena monótona). */
function envolvente(entrada: readonly XY[]): XY[] {
  const pts = [...entrada].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const giro = (o: XY, a: XY, b: XY) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const abajo: XY[] = [];
  const arriba: XY[] = [];
  for (const p of pts) {
    while (abajo.length >= 2 && giro(abajo[abajo.length - 2], abajo[abajo.length - 1], p) <= 0) abajo.pop();
    abajo.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (arriba.length >= 2 && giro(arriba[arriba.length - 2], arriba[arriba.length - 1], p) <= 0) arriba.pop();
    arriba.push(p);
  }
  return [...abajo.slice(0, -1), ...arriba.slice(0, -1)];
}

/** ¿Se pisan de verdad dos contornos convexos? (ejes separadores; tocarse no cuenta).
 *  Comparar sólo rectángulos envolventes no alcanza: una losa larga en diagonal
 *  "pisa" medio dibujo y genera dependencias falsas que terminan en ciclos. */
function sePisan(A: XY[], B: XY[]): boolean {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const nx = q[1] - p[1];
      const ny = p[0] - q[0];
      const len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      let aMin = Infinity;
      let aMax = -Infinity;
      let bMin = Infinity;
      let bMax = -Infinity;
      for (const v of A) {
        const d = (v[0] * nx + v[1] * ny) / len;
        aMin = Math.min(aMin, d);
        aMax = Math.max(aMax, d);
      }
      for (const v of B) {
        const d = (v[0] * nx + v[1] * ny) / len;
        bMin = Math.min(bMin, d);
        bMax = Math.max(bMax, d);
      }
      if (aMax <= bMin + 0.05 || bMax <= aMin + 0.05) return false;
    }
  }
  return true;
}

/** −1: A va antes (detrás) · 1: B va antes · 0: las cajas se cortan. */
function detras(A: Caja, B: Caja): number {
  if (A.x1 <= B.x0 + EPS) return -1; // A al oeste: más lejos
  if (B.x1 <= A.x0 + EPS) return 1;
  if (A.y0 >= B.y1 - EPS) return -1; // A al norte: más lejos
  if (B.y0 >= A.y1 - EPS) return 1;
  if (A.z1 <= B.z0 + EPS) return -1; // A abajo: más lejos
  if (B.z1 <= A.z0 + EPS) return 1;
  return 0;
}

/** Planta convexa de un ítem: la envolvente de su planta (prisma) o el
 *  rectángulo de su caja (grupo). */
function plantaConvexa(it: Item): XY[] {
  if (it.t === 's') return envolvente(it.planta);
  const c = it.caja;
  return [
    [c.x0, c.y0],
    [c.x1, c.y0],
    [c.x1, c.y1],
    [c.x0, c.y1],
  ];
}

/**
 * Cuando las cajas envolventes se pisan (`detras` da 0) todavía puede haber un
 * plano VERTICAL que separe a los dos ítems: pasa siempre con fachadas que no
 * siguen los ejes (una obra real sobre una esquina que no es a escuadra), donde
 * la caja de un muro oblicuo envuelve medio edificio. Si las plantas convexas
 * tienen una recta que las separa, el que queda del lado de la cámara no puede
 * quedar tapado por el otro: el rayo hacia la cámara se aleja de la recta.
 * Si la recta que los separa corre a lo largo de la mirada, ninguno tapa al
 * otro: no hay orden que respetar (2).
 * −1: A va antes · 1: B va antes · 2: da igual · 0: no se pudo decidir.
 */
function detrasPlanta(A: XY[], B: XY[], t: XY): number {
  for (const poly of [A, B]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      let nx = q[1] - p[1];
      let ny = p[0] - q[0];
      const len = Math.hypot(nx, ny);
      if (len < 1e-9) continue;
      nx /= len;
      ny /= len;
      const hacia = nx * t[0] + ny * t[1];
      let aMin = Infinity;
      let aMax = -Infinity;
      let bMin = Infinity;
      let bMax = -Infinity;
      for (const v of A) {
        const d = v[0] * nx + v[1] * ny;
        aMin = Math.min(aMin, d);
        aMax = Math.max(aMax, d);
      }
      for (const v of B) {
        const d = v[0] * nx + v[1] * ny;
        bMin = Math.min(bMin, d);
        bMax = Math.max(bMax, d);
      }
      const separa = aMax <= bMin + 1e-4 || bMax <= aMin + 1e-4;
      if (!separa) continue;
      if (Math.abs(hacia) < 1e-6) return 2;
      if (aMax <= bMin + 1e-4) return hacia > 0 ? -1 : 1; // B más hacia la cámara
      return hacia > 0 ? 1 : -1;
    }
  }
  return 0;
}

function ordenPintor(items: Item[], P: Proy): { orden: number[]; avisos: string[] } {
  const n = items.length;
  const cajas = items.map(cajaDe);
  const plantas: (XY[] | undefined)[] = new Array(n);
  const plantaDe = (i: number) => (plantas[i] ??= plantaConvexa(items[i]));
  const tPlanta: XY = [P.T[0], P.T[1]];
  const pant = cajas.map((c) => {
    let a = Infinity;
    let b = Infinity;
    let cc = -Infinity;
    let d = -Infinity;
    for (const x of [c.x0, c.x1])
      for (const y of [c.y0, c.y1])
        for (const z of [c.z0, c.z1]) {
          const [u, v] = P.p(x, y, z);
          a = Math.min(a, u);
          b = Math.min(b, v);
          cc = Math.max(cc, u);
          d = Math.max(d, v);
        }
    return [a, b, cc, d];
  });
  const prof = cajas.map((c) => P.prof((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2));
  // el contorno en pantalla: el de la caja para un grupo, el del prisma real
  // para un sólido (con un muro oblicuo, la caja envuelve de más y suma
  // dependencias falsas que arman ciclos)
  const contornos = items.map((it, i) =>
    it.t === 's'
      ? envolvente(plantaDe(i).flatMap(([x, y]) => [P.p(x, y, it.z0), P.p(x, y, it.z1)]))
      : contornoPantalla(cajas[i], P),
  );
  const avisos: string[] = [];
  const sig: number[][] = Array.from({ length: n }, () => []);
  const grado = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = pant[i];
      const b = pant[j];
      if (a[2] <= b[0] + 0.01 || b[2] <= a[0] + 0.01 || a[3] <= b[1] + 0.01 || b[3] <= a[1] + 0.01) continue;
      if (!sePisan(contornos[i], contornos[j])) continue;
      let o = detras(cajas[i], cajas[j]);
      if (o === 0) o = detrasPlanta(plantaDe(i), plantaDe(j), tPlanta);
      if (o === 2) continue;
      if (o === 0) {
        o = prof[i] >= prof[j] ? -1 : 1;
        avisos.push(`se cortan: ${fmtCaja(cajas[i])} × ${fmtCaja(cajas[j])}`);
      }
      const [de, hacia] = o < 0 ? [i, j] : [j, i];
      sig[de].push(hacia);
      grado[hacia]++;
    }
  }
  // Kahn: entre los disponibles, primero el más lejano. Con cajas que no se
  // cortan no hay ciclos; si aparece uno, se rompe por el nodo con menos
  // predecesores pendientes (el que menos restricciones viola) y queda avisado.
  const hecho = new Array<boolean>(n).fill(false);
  const orden: number[] = [];
  while (orden.length < n) {
    let mejor = -1;
    for (let i = 0; i < n; i++)
      if (!hecho[i] && grado[i] <= 0 && (mejor < 0 || prof[i] > prof[mejor])) mejor = i;
    if (mejor < 0) {
      for (let i = 0; i < n; i++)
        if (!hecho[i] && (mejor < 0 || grado[i] < grado[mejor] || (grado[i] === grado[mejor] && prof[i] > prof[mejor])))
          mejor = i;
      avisos.push(`ciclo roto en ${fmtCaja(cajas[mejor])}`);
    }
    hecho[mejor] = true;
    orden.push(mejor);
    for (const k of sig[mejor]) grado[k]--;
  }
  return { orden, avisos };
}

// ---------------------------------------------------------------------------
// dibujo completo
type Parte = { c: string; trazo: boolean; d: string; fase?: number };

export function dibujar(esc: Escena, vista: Vista): Dibujo {
  const P = proyeccion(vista);
  if (!(P.T[0] > 0 && P.T[1] < 0)) throw new Error('axonometría: `az` tiene que estar entre 0° y 90°');

  const elementos: Elemento[] = [];
  let u0 = Infinity;
  let v0 = Infinity;
  let u1 = -Infinity;
  let v1 = -Infinity;
  const ext = (q: XY) => {
    if (q[0] < u0) u0 = q[0];
    if (q[0] > u1) u1 = q[0];
    if (q[1] < v0) v0 = q[1];
    if (q[1] > v1) v1 = q[1];
    return q;
  };
  const proj = (v: V3) => ext(P.p(v[0], v[1], v[2]));

  const primD = (x: Prim): Parte => {
    switch (x.k) {
      case 'l':
        return { c: x.c, trazo: true, d: poli(x.pts.map(proj), false) };
      case 'p':
        return { c: x.c, trazo: false, d: poli(x.pts.map(proj), true) };
      case 'L':
        return { c: x.c, trazo: true, d: poli(x.pts.map(ext), false) };
      case 'P':
        return { c: x.c, trazo: false, d: poli(x.pts.map(ext), true) };
      case 'O':
        ext([x.x - x.r, x.y - x.r]);
        ext([x.x + x.r, x.y + x.r]);
        return { c: x.c, trazo: !x.relleno, d: circulo(x.x, x.y, x.r) };
      case 'D':
        ext(x.bbox[0]);
        ext(x.bbox[1]);
        return { c: x.c, trazo: x.trazo, d: x.d };
    }
  };

  let orden = 0;
  // dentro de un mismo ítem, lo que comparte clase, tipo y fase va en un solo
  // path (menos nodos en el DOM); el orden de primera aparición se respeta
  const emitir = (partes: Parte[], fase: number, contigua = false) => {
    const idx = new Map<string, number>();
    const juntos: Elemento[] = [];
    for (const p of partes) {
      if (!p.d) continue;
      const f = p.fase ?? fase;
      const k = `${p.trazo ? 't' : 'r'}:${p.c}:${f}`;
      if (contigua) {
        if (juntos.length && idx.get(k) === juntos.length - 1) juntos[juntos.length - 1].d += p.d;
        else {
          idx.clear();
          idx.set(k, juntos.length);
          juntos.push({ d: p.d, c: p.c, trazo: p.trazo, fase: f, orden });
        }
        continue;
      }
      const i = idx.get(k);
      if (i === undefined) {
        idx.set(k, juntos.length);
        juntos.push({ d: p.d, c: p.c, trazo: p.trazo, fase: f, orden });
      } else juntos[i].d += p.d;
    }
    elementos.push(...juntos);
    orden++;
  };

  // las caras visibles de cada sólido, una vez: las usan el dibujo y las costuras
  const carasDe = new Map<Solido, Cara[]>();
  const carasDel = (s: Solido) => {
    let c = carasDe.get(s);
    if (!c) carasDe.set(s, (c = carasVisibles(s, P, esc.cortes)));
    return c;
  };
  const solidos = esc.items.filter((it): it is Solido => it.t === 's');
  const indice = indiceCosturas(solidos.map(carasDel));

  const solido = (s: Solido, entreMedio: Parte[] = []) => {
    const caras = carasDel(s);
    // una cara sin clase no se rellena (la reja de Cajal: sólo sus aristas)
    const partes: Parte[] = caras.filter((f) => f.c).map((f) => ({ c: f.c, trazo: false, d: poli(f.pts.map(proj), true) }));
    let nRellenos = partes.length;
    for (const x of s.extras ?? []) partes.push(primD(x));
    partes.push(...entreMedio);
    const sil: string[] = [];
    const ari: string[] = [];
    const cor: string[] = [];
    for (const e of aristas(caras)) {
      const lista = e.cor ? cor : e.n > 1 ? ari : sil;
      let tramos: [number, number][] = [[0, 1]];
      if (!e.cor && s !== esc.base) {
        const r = tramosVisibles(e.a, e.b, e.caras, indice);
        tramos = r.libres;
        // la tira va con los rellenos (antes de los extras y las aristas)
        for (const t of r.tiras) partes.splice(nRellenos++, 0, { c: t.c, trazo: false, d: poli(t.pts.map(proj), true) });
      }
      for (const [t0, t1] of tramos) {
        const en = (t: number): V3 => [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t, e.a[2] + (e.b[2] - e.a[2]) * t];
        lista.push('M' + seq([proj(t0 === 0 ? e.a : en(t0)), proj(t1 === 1 ? e.b : en(t1))]));
      }
    }
    partes.push({ c: s.estilo.sil, trazo: true, d: sil.join('') });
    partes.push({ c: s.estilo.ari, trazo: true, d: ari.join('') });
    partes.push({ c: s.estilo.cor ?? 'cor', trazo: true, d: cor.join('') });
    emitir(partes, s.fase);
  };

  // sombras de todo lo que está parado sobre el zócalo, en un único path: con
  // fill-rule nonzero y todos los polígonos girando igual, las superposiciones
  // no se oscurecen de más (el relleno de un path se pinta una sola vez)
  let sombras = '';
  for (const it of esc.items) {
    const polys =
      it.t === 'g' ? (it.sombra ?? []) : it.sinSombra || it.z1 < 0.05 ? [] : sombraPrisma(it.planta, it.z0, it.z1, esc.sol);
    for (const poly of polys) {
      const rec = esc.sueloSombra ? recortarConvexo(poly, esc.sueloSombra) : recortar(poly, esc.recorteSombra);
      if (rec.length < 3) continue;
      let pts = rec.map(([x, y]) => P.p(x, y, 0));
      if (Math.abs(areaFirmada(pts)) < 0.05) continue;
      if (areaFirmada(pts) < 0) pts = pts.reverse();
      sombras += poli(pts, true);
    }
  }

  solido(esc.base, [{ c: esc.claseSombra, trazo: false, d: sombras, fase: 6 }]);
  const pintar = (it: Item) => {
    if (it.t === 's') solido(it);
    else emitir(it.prims(P).map(primD), it.fase, it.fusion === 'contigua');
  };
  const fondo = esc.items.filter((it) => it.fondo);
  const avisosFondo = ordenPintor(fondo, P);
  for (const i of avisosFondo.orden) pintar(fondo[i]);
  const resto = esc.items.filter((it) => !it.fondo);
  const { orden: secuencia, avisos } = ordenPintor(resto, P);
  for (const i of secuencia) pintar(resto[i]);

  return { elementos, limites: { x: u0, y: v0, w: u1 - u0, h: v1 - v0 }, avisos: [...avisosFondo.avisos, ...avisos] };
}
