/*
 * Lámina de la axonometría — arma el SVG completo como string.
 *
 * Vive acá y no en Axonometria.astro porque el dibujo NO viaja en el HTML: se
 * sirve como archivo aparte (src/pages/axonometria.svg.ts → /axonometria.svg) y
 * la página lo pide sólo cuando hay dos columnas, o sea ≥900px. Son ~120 KB
 * (~27 KB con gzip) que antes bajaban TODOS los teléfonos para no verlos nunca:
 * la columna gráfica va `display:none` por debajo de 900px.
 *
 * `armarLamina` es la misma para cualquier escena (la casa tipo, las maquetas
 * de obra): reparte la animación por etapas de obra y agrega el grafismo de
 * lámina —escala gráfica y norte—, que cada escena ubica donde le queda bien.
 */
import { compactaRutas } from '../svg/ruta.ts';
import { axonometria, VISTA } from './casa.ts';
import { laminaChanaGiro } from './chana-i.ts';
import { proyeccion } from './motor.ts';
import type { Dibujo, Vista, XY } from './motor.ts';

/** Sólo hace falta para el <title>: el resto son números y clases nuestras. */
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export interface Lamina {
  dibujo: Dibujo;
  vista: Vista;
  /** Texto del <title> (lo que lee un lector de pantalla). */
  titulo: string;
  /** id del <title>: tiene que ser único en la página. */
  idTitulo?: string;
  /** Escala gráfica paralela al eje X, sobre el canto de la maqueta: arranca
   *  en (x0, y, z) y mide `largo` metros (con rótulos en 0, mitad y final). */
  escala: { x0: number; y: number; z: number; largo: number };
  /** Norte: círculo apoyado en el suelo, de radio r, con la flecha hacia
   *  `dir` (vector unitario en planta; la casa usa +Y). */
  norte: { c: XY; r: number; dir?: XY };
  /** viewBox fijo (una maqueta que gira no puede cambiar de encuadre en
   *  cada ángulo: el dibujo saltaría). Si falta, se ajusta al dibujo. */
  marco?: { x: number; y: number; w: number; h: number };
  /** false: rutas absolutas, sin recodificar. Para redibujar en el navegador
   *  mientras se gira: el SVG no viaja por la red, y recodificar cuesta más
   *  que todo el resto del armado. */
  compacta?: boolean;
}

export function armarLamina({ dibujo, vista, titulo, idTitulo = 'axo-titulo', escala: E, norte, marco, compacta = true }: Lamina): string {
  const { elementos, limites, avisos } = dibujo;
  if (avisos.length) {
    console.warn(`[axonometría] ${avisos.length} avisos de orden:\n${avisos.join('\n')}`);
  }

  // ---- reparto de la animación: cada path cae en uno de PASOS tramos --------
  // Las fases son las etapas de obra que marca el modelo; dentro de cada una se
  // respeta el orden del pintor → cada etapa se dibuja de atrás hacia adelante.
  const PASOS = 48;
  const FASES: Record<number, [number, number]> = {
    1: [0, 0.14], // terreno, deck, piscina
    2: [0.12, 0.34], // planta baja
    3: [0.32, 0.54], // losa y planta alta
    4: [0.52, 0.68], // cubierta, pérgola
    5: [0.66, 0.84], // equipamiento
    6: [0.82, 1], // sombras, vegetación, figuras
  };
  // Los que se funden por OPACIDAD en vez de dibujarse con dash: llevan trazo
  // propio (la copa de los árboles y su sombreado), así que el dash los
  // dibujaría mal o se adelantarían a su árbol. Son la excepción y conservan su
  // animación individual (clase `rf`).
  const OPACIDAD = new Set(['l-copa2', 'c-copa']);

  const porFase = new Map<number, number>();
  for (const e of elementos) porFase.set(e.fase, (porFase.get(e.fase) ?? 0) + 1);
  const vistos = new Map<number, number>();
  const paths = elementos.map((e) => {
    const i = vistos.get(e.fase) ?? 0;
    vistos.set(e.fase, i + 1);
    const [f0, f1] = FASES[e.fase] ?? [0, 1];
    const t = f0 + (i / (porFase.get(e.fase) ?? 1)) * (f1 - f0);
    const k = Math.min(PASOS - 1, Math.floor(t * PASOS));
    const op = OPACIDAD.has(e.c);
    return { d: e.d, c: e.c + (op ? ' rf' : ''), k, dibuja: e.trazo && !op };
  });
  // Las reglas de los tramos viajan DENTRO del SVG: así tampoco llegan a los
  // teléfonos, y un <style> inline se aplica igual al inyectarse en el
  // documento.
  const reglasPasos = Array.from({ length: PASOS }, (_, k) => `.axo .k${k}{--k:${k}}`).join('');

  // ---- la animación va por GRUPO, no por path -------------------------------
  // `stroke-dasharray`, `stroke-dashoffset` y `fill-opacity` son propiedades
  // SVG que se HEREDAN: puestas en un <g> valen para todos sus paths, y como
  // cada path lleva `pathLength="1"`, el mismo dashoffset los dibuja a todos
  // por igual. Así el dibujo pasa de 811 animaciones atadas al scroll a una
  // por tramo (dos, en rigor: trazo y relleno llevan tramos distintos), que es
  // lo que costaba el tirón al salir del hero: enganchar 811 animaciones de
  // una obligaba a recalcular el estilo del documento entero (medido: 285 ms
  // de tarea en un solo frame) y después el compositor las recorría todas en
  // cada frame. El dibujo sale idéntico: los grupos no pintan nada propio
  // (no llevan opacity ni filtro, que serían una capa aparte) y el ORDEN del
  // documento no cambia — se agrupan corridas consecutivas, así que el
  // algoritmo del pintor queda igual.
  type Grupo = { k: number; items: typeof paths };
  const grupos: Grupo[] = [];
  for (const p of paths) {
    const ult = grupos[grupos.length - 1];
    if (ult && ult.k === p.k) ult.items.push(p);
    else grupos.push({ k: p.k, items: [p] });
  }
  const unPath = (p: (typeof paths)[number]) =>
    `<path class="${p.c}" d="${p.d}"${p.dibuja ? ' pathLength="1"' : ''}/>`;
  const grupo = (k: number, dentro: string) => `<g class="g k${k}">${dentro}</g>`;

  // ---- grafismo de lámina, en el plano del terreno --------------------------
  const P = proyeccion(vista);
  const n1 = (v: number) => Math.round(v * 10) / 10;
  const pt = (x: number, y: number, z: number) => P.p(x, y, z).map(n1).join(' ');

  // escala gráfica paralela al canto sur de la maqueta: 0 · mitad · largo
  const { x0: xE, y: yE, z: ZB, largo } = E;
  const escala =
    `M${pt(xE, yE, ZB)} ${pt(xE + largo, yE, ZB)}` +
    [0, 0.25, 0.5, 0.75, 1]
      .map((f, i) => `M${pt(xE + f * largo, yE, ZB)} ${pt(xE + f * largo, yE - (i % 2 ? 0.28 : 0.55), ZB)}`)
      .join('');
  const rotulos = [0, 0.5, 1].map((f) => {
    const [u, v] = P.p(xE + f * largo, yE - 1.95, ZB);
    const m = f * largo;
    return { u: n1(u), v: n1(v), t: f === 1 ? `${m} m` : String(m) };
  });

  // norte: un círculo apoyado en el suelo (en axonometría, una elipse) con la
  // flecha hacia el norte — fuera del zócalo, en un hueco del dibujo
  const { c: cN, r: RN, dir = [0, 1] } = norte;
  const perp: XY = [dir[1], -dir[0]];
  // a lo largo de la flecha (a) y de costado (b), en metros desde el centro
  const ab = (a: number, b: number) => pt(cN[0] + a * dir[0] + b * perp[0], cN[1] + a * dir[1] + b * perp[1], 0);
  const circuloN =
    'M' +
    Array.from({ length: 33 }, (_, i) => {
      const a = (i / 32) * 2 * Math.PI;
      return pt(cN[0] + RN * Math.cos(a), cN[1] + RN * Math.sin(a), 0);
    }).join(' ');
  const flechaN =
    `M${ab(-RN * 0.75, 0)} ${ab(RN * 1.3, 0)}` + `M${ab(RN * 0.72, -0.38)} ${ab(RN * 1.3, 0)} ${ab(RN * 0.72, 0.38)}`;
  const [uN, vN] = P.p(cN[0] + RN * 2.35 * dir[0], cN[1] + RN * 2.35 * dir[1], 0);

  // viewBox: el dibujo + el grafismo, con aire alrededor
  const xs = [limites.x, limites.x + limites.w, P.p(cN[0] - RN, cN[1], 0)[0], P.p(xE, yE - 2, ZB)[0] - 4];
  const ys = [limites.y, limites.y + limites.h, vN - 11, P.p(xE + largo, yE - 2, ZB)[1] + 6];
  const x0 = Math.min(...xs) - 6;
  const x1 = Math.max(...xs) + 6;
  const y0 = Math.min(...ys) - 6;
  const y1 = Math.max(...ys) + 6;
  const viewBox = marco
    ? `${n1(marco.x)} ${n1(marco.y)} ${n1(marco.w)} ${n1(marco.h)}`
    : `${n1(x0)} ${n1(y0)} ${n1(x1 - x0)} ${n1(y1 - y0)}`;

  const svg =
    `<svg class="axo" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet"` +
    ` xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${idTitulo}">` +
    `<title id="${idTitulo}">${esc(titulo)}</title>` +
    `<style>${reglasPasos}</style>` +
    grupos.map((g) => grupo(g.k, g.items.map(unPath).join(''))).join('') +
    grupo(
      45,
      `<path class="l-graf rf" d="${circuloN}"/>` +
        `<path class="l-graf" pathLength="1" d="${flechaN}"/>`,
    ) +
    grupo(46, `<text class="axo-txt" x="${n1(uN)}" y="${n1(vN)}" text-anchor="middle">N</text>`) +
    grupo(44, `<path class="l-graf" pathLength="1" d="${escala}"/>`) +
    grupo(
      46,
      rotulos
        .map((r) => `<text class="axo-txt" x="${r.u}" y="${r.v}" text-anchor="middle">${r.t}</text>`)
        .join(''),
    ) +
    `</svg>`;
  return compacta ? compactaRutas(svg) : svg;
}

/** La lámina de la casa tipo (la de siempre). */
export function laminaSVG(): string {
  return armarLamina({
    dibujo: axonometria(),
    vista: VISTA,
    titulo:
      'Axonometría seccionada de una casa de dos plantas: planta baja vidriada, ' +
      'dormitorio y baño en la planta alta, terraza, pérgola y piscina.',
    escala: { x0: 0, y: -2.1, z: -1.1, largo: 10 },
    norte: { c: [-3.4, 24.2], r: 1.3 },
  });
}

/** La maqueta de Chaná I, aislada sobre su tablero, en su giro de partida.
 *  Es la que se sirve como archivo; al girarla, el navegador la vuelve a armar
 *  con `laminaChanaGiro` (ver Axonometria.astro). */
export function laminaChanaSVG(): string {
  return armarLamina(laminaChanaGiro(0));
}
