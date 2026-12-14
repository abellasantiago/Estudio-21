/*
 * Piezas para armar las maquetas: estilos (clases CSS de axonometria.css),
 * prismas, líneas y los grupos que no son un prisma (árboles, matas, figuras
 * de escala). En metros.
 */
import { n1 } from './motor.ts';
import type { Estilo, Grupo, Prim, Solido, V3, XY } from './motor.ts';

// ---- estilos: un relleno por orientación de cara + silueta / arista ----
export const EST = {
  obra: { sup: 'c-o1', e: 'c-o2', s: 'c-o3', sil: 'l-sil', ari: 'l-ari' },
  // barandas y mamparas: vidrio más leve, que no compita con los cerramientos
  baranda: { sup: 'c-vb', e: 'c-vb', s: 'c-vb', sil: 'l-vari', ari: 'l-vari', poche: 'c-vb', cor: 'l-vari' },
} as const satisfies Record<string, Estilo>;

// ---- geometría básica ----
export const prisma = (planta: XY[], z0: number, z1: number, estilo: Estilo, fase: number, mas: Partial<Solido> = {}): Solido => ({
  t: 's',
  planta,
  z0,
  z1,
  estilo,
  fase,
  ...mas,
});

export const L = (c: string, ...pts: V3[]): Prim => ({ k: 'l', pts, c });
export const PL = (c: string, ...pts: V3[]): Prim => ({ k: 'p', pts, c });

/** Pseudoaleatorio determinístico (el dibujo sale igual en cada build). */
const rnd = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// ---- ambientación: árboles, matas, figuras ----
const circuloSuelo = (cx: number, cy: number, r: number, n = 18): XY[] =>
  Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)] as XY);

/** Copa (en ortogonal una esfera es un círculo): contorno festoneado, como una
 *  copa dibujada a mano, y unos pocos lóbulos interiores del lado en sombra. */
function copa(cx: number, cy: number, R: number, semilla: number): Prim[] {
  // festón: un arco por lóbulo entre puntos del perímetro (flecha 0,11 R hacia
  // afuera). Con comandos de arco el path pesa ~5 veces menos que muestreado,
  // y relleno + contorno van en un solo elemento (c-copa lleva los dos).
  // Las matas chicas (R de pocas unidades) con el festón de un árbol se leían
  // como círculos lisos: llevan menos lóbulos y más marcados, y sin sombreado
  // interior (a ese tamaño los arcos parecían una boca dentro de un globo).
  const chica = R < 12;
  const n = chica ? 6 : Math.max(7, Math.round(R / 2.6));
  const pts: XY[] = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI + rnd(semilla + 31) * 0.8;
    const r0 = R * (0.86 + rnd(semilla * 7 + i) * 0.06);
    return [cx + r0 * Math.cos(a), cy + r0 * Math.sin(a)] as XY;
  });
  const flecha = R * (chica ? 0.2 : 0.11);
  let d = `M${n1(pts[0][0])} ${n1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % n];
    const cuerda = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const rho = n1((cuerda * cuerda) / (8 * flecha) + flecha / 2);
    d += `A${rho} ${rho} 0 0 1 ${n1(q[0])} ${n1(q[1])}`;
  }
  // volumen: trazos cortos concéntricos del lado en sombra (abajo a la
  // derecha: el sol viene de atrás), como el sombreado a lápiz de una copa
  let s = '';
  for (let k = 0; k < (chica ? 0 : 3); k++) {
    const a0 = ((10 + k * 27 + rnd(semilla + 3 + k) * 10) * Math.PI) / 180;
    const a1 = a0 + ((28 + rnd(semilla + 5 + k) * 14) * Math.PI) / 180;
    const rr = R * (0.8 - k * 0.1 - rnd(semilla + 9 + k) * 0.05);
    s += `M${n1(cx + rr * Math.cos(a0))} ${n1(cy + rr * Math.sin(a0))}A${n1(rr)} ${n1(rr)} 0 0 1 ${n1(cx + rr * Math.cos(a1))} ${n1(cy + rr * Math.sin(a1))}`;
  }
  const bbox: [XY, XY] = [
    [cx - R * 1.05, cy - R * 1.05],
    [cx + R * 1.05, cy + R * 1.05],
  ];
  return [
    { k: 'D', d: d + 'Z', c: 'c-copa', trazo: false, bbox },
    { k: 'D', d: s, c: 'l-copa2', trazo: true, bbox },
  ];
}

export function arbol(x: number, y: number, alto: number, r: number, fase: number, sol: XY, semilla = 1): Grupo {
  const hc = alto - r;
  return {
    t: 'g',
    fase,
    caja: { x0: x - r, y0: y - r, z0: 0, x1: x + r, y1: y + r, z1: alto },
    sombra: [
      circuloSuelo(x + hc * sol[0], y + hc * sol[1], r * 0.9),
      [[x - 0.12, y], [x + 0.12, y], [x + 0.12 + hc * 0.6 * sol[0], y + hc * 0.6 * sol[1]], [x - 0.12 + hc * 0.6 * sol[0], y + hc * 0.6 * sol[1]]],
    ],
    prims: (P) => {
      const b = P.p(x, y, 0);
      const c = P.p(x, y, hc);
      const R = r * P.esc;
      const pie = c[1] + R * 0.88; // donde el tronco entra en la copa
      return [
        { k: 'L', pts: [b, [b[0], pie - R * 0.25]], c: 'l-tronco' },
        { k: 'L', pts: [[b[0], pie + (b[1] - pie) * 0.18], [b[0] - R * 0.24, pie - R * 0.2]], c: 'l-tronco' },
        ...copa(c[0], c[1], R, semilla),
      ];
    },
  };
}

/** Mata o arbusto (una copa baja apoyada en z). */
export function mata(x: number, y: number, z: number, r: number, fase: number, sol: XY | null, semilla = 3): Grupo {
  return {
    t: 'g',
    fase,
    caja: { x0: x - r, y0: y - r, z0: z, x1: x + r, y1: y + r, z1: z + 2 * r },
    sombra: sol && z < 0.05 ? [circuloSuelo(x + r * sol[0], y + r * sol[1], r * 0.9, 12)] : undefined,
    prims: (P) => {
      const c = P.p(x, y, z + r * 0.85);
      return copa(c[0], c[1], r * P.esc, semilla);
    },
  };
}

/** Figura humana de escala, de pie. `paso` abre las piernas (caminando). */
export function figura(x: number, y: number, z: number, fase: number, sol: XY | null, paso = 0): Grupo {
  return {
    t: 'g',
    fase,
    caja: { x0: x - 0.25, y0: y - 0.2, z0: z, x1: x + 0.25, y1: y + 0.2, z1: z + 1.75 },
    sombra: sol && z < 0.05 ? [[[x - 0.16, y], [x + 0.16, y], [x + 0.16 + 1.6 * sol[0], y + 1.6 * sol[1]], [x - 0.16 + 1.6 * sol[0], y + 1.6 * sol[1]]]] : undefined,
    prims: (P) => {
      const e = P.esc;
      const at = (dx: number, h: number): XY => {
        const q = P.p(x, y, z + h);
        return [q[0] + dx * e, q[1]];
      };
      // silueta llena, como las figuras de escala de una lámina: hombros,
      // brazos sueltos al costado del cuerpo y piernas
      const cuerpo: XY[] = [
        at(-0.08, 1.49),
        at(-0.22, 1.43),
        at(-0.26, 0.86),
        at(-0.2, 0.84),
        at(-0.165, 1.2),
        at(-0.15, 0.88),
        at(-0.13 - paso, 0),
        at(-0.035 - paso * 0.4, 0),
        at(0, 0.76),
        at(0.035 + paso * 0.4, 0),
        at(0.13 + paso, 0),
        at(0.15, 0.88),
        at(0.165, 1.2),
        at(0.2, 0.84),
        at(0.26, 0.86),
        at(0.22, 1.43),
        at(0.08, 1.49),
      ];
      const cab = at(0, 1.62);
      return [
        { k: 'P', pts: cuerpo, c: 'c-fig' },
        { k: 'O', x: cab[0], y: cab[1], r: 0.115 * e, c: 'c-fig', relleno: true },
      ];
    },
  };
}
