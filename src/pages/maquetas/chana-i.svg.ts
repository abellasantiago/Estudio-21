/*
 * /maquetas/chana-i.svg — la maqueta de Chaná I para "Quiénes somos".
 * Archivo aparte, prerenderizado en el build, que Axonometria.astro pide sólo con dos columnas (≥901px).
 */
import type { APIRoute } from 'astro';
import { laminaChanaGiro } from '../../lib/axonometria/chana-i';
import { armarLamina } from '../../lib/axonometria/lamina';

export const GET: APIRoute = () =>
  new Response(armarLamina(laminaChanaGiro(0)), {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8' },
  });
