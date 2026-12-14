/*
 * /axonometria.svg — la lámina de "Quiénes somos", servida como archivo.
 *
 * Son ~120 KB (~27 KB con gzip) que antes viajaban inline en el HTML de la home
 * y los bajaba TODO el mundo, teléfonos incluidos, donde la columna gráfica va
 * `display:none`. Acá se emite como un asset estático y Axonometria.astro lo
 * pide sólo cuando el dibujo se va a ver (≥900px).
 *
 * En `output: 'static'` Astro lo prerenderiza a dist/axonometria.svg en el build.
 */
import type { APIRoute } from 'astro';
import { axonometria, VISTA } from '../lib/axonometria/casa';
import { armarLamina } from '../lib/axonometria/lamina';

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

export const GET: APIRoute = () =>
  new Response(laminaSVG(), {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8' },
  });
