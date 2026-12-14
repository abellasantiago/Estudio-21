/*
 * Piezas comunes de las MAQUETAS DE OBRA (Chaná I, Terrazas de Cajal): lo que
 * se dibuja sobre las caras de un prisma (ventanas, hiladas), las bandas
 * delgadas (barandas, pretiles) y el recorte de líneas del suelo contra el
 * tablero. Todo en coordenadas del motor: cada escena pasa sus puntos de la
 * planta del proyecto al motor (y los gira) antes de llamar acá.
 */
import { L, PL } from './piezas.ts';
import type { Prim, V3, XY } from './motor.ts';

export const areaFirmada = (pts: readonly XY[]) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};

/** Una cara vertical de un prisma, con su sistema local: `s` a lo largo de
 *  la cara (desde `p`) y `z` la altura. */
export interface Cara {
  p: XY;
  u: XY; // dirección a lo largo de la cara
  n: XY; // normal hacia afuera
  largo: number;
  at: (s: number, z: number) => V3;
}

/** Caras de un prisma (planta en coordenadas del motor) que miran a la cámara. */
export function carasVisibles(planta: XY[], T: V3): Cara[] {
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

export type Hueco = readonly [number, number, number, number]; // s0 s1 z0 z1

/** Vidrio + marco + montantes (+ reja, + reflejo) sobre una cara. */
export function ventana(c: Cara, s0: number, s1: number, z0: number, z1: number, k: number, reja = false): Prim[] {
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
export function hiladas(c: Cara, s0: number, s1: number, z0: number, z1: number, huecos: Hueco[], paso = 0.3): Prim[] {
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

/** Banda delgada a lo largo de p→q (baranda, pretil), del lado de `adentro`. */
export function banda(p: XY, q: XY, ancho: number, adentro: XY): XY[] {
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

/** Recorta una polilínea contra un rectángulo alineado a los ejes. */
export function recortaLinea(pts: XY[], [a, b]: [XY, XY]): XY[][] {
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
