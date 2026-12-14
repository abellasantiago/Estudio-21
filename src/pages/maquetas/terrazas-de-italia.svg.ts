/*
 * /maquetas/terrazas-de-italia.svg — la maqueta de Terrazas de Italia para
 * "Quiénes somos", en su giro de partida. Mismo trato que chana-i.svg: archivo
 * aparte, prerenderizado en el build, que Axonometria.astro pide recién al
 * llegar a esta maqueta con las flechas (o al apoyar el mouse en ellas).
 */
import type { APIRoute } from 'astro';
import { laminaItaliaGiro } from '../../lib/axonometria/italia';
import { armarLamina } from '../../lib/axonometria/lamina';

export const GET: APIRoute = () =>
  new Response(armarLamina(laminaItaliaGiro(0)), {
    headers: { 'content-type': 'image/svg+xml; charset=utf-8' },
  });
