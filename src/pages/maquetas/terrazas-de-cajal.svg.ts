/*
 * /maquetas/terrazas-de-cajal.svg — la maqueta de Terrazas de Cajal para
 * "Quiénes somos", en su giro de partida. Mismo trato que chana-i.svg: archivo
 * aparte, prerenderizado en el build, que Axonometria.astro pide recién al
 * elegir esta maqueta (o al apoyar el mouse en su botón).
 */
import type { APIRoute } from 'astro';
import { laminaCajalGiro } from '../../lib/axonometria/cajal';
import { armarLamina } from '../../lib/axonometria/lamina';

export const GET: APIRoute = () =>
  new Response(armarLamina(laminaCajalGiro(0)), {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8' },
  });
