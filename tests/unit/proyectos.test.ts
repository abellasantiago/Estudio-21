/*
 * Orden editorial y vecinos (src/lib/proyectos.ts).
 *
 * Es el contrato entre la home y la ficha: el cilindro recorre los proyectos en
 * `ordenEditorial` y las flechas Anterior / Siguiente de la ficha usan
 * `vecinos`. Si se desincronizan, "Siguiente" lleva a otro proyecto que el que
 * viene después en la home.
 *
 * Corre con `node --test` (Node ≥ 22.6 entiende TypeScript sin compilar).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordenEditorial, vecinos } from '../../src/lib/proyectos.ts';

type Estado = 'en-proceso' | 'proximamente' | 'terminado';
const p = (slug: string, estado: Estado, anio: number) =>
  ({ id: slug, data: { slug, nombre: slug.toUpperCase(), estado, anio } }) as never;

const lista = [
  p('viejo', 'terminado', 2019),
  p('futuro', 'proximamente', 2028),
  p('obra-a', 'en-proceso', 2025),
  p('reciente', 'terminado', 2026),
  p('obra-b', 'en-proceso', 2027),
];

test('ordena por estado (en proceso → próximamente → terminado) y por año descendente', () => {
  const orden = ordenEditorial(lista).map((x: { data: { slug: string } }) => x.data.slug);
  assert.deepEqual(orden, ['obra-b', 'obra-a', 'futuro', 'reciente', 'viejo']);
});

test('no muta la lista que recibe', () => {
  const copia = [...lista];
  ordenEditorial(lista);
  assert.deepEqual(lista, copia);
});

test('vecinos recorre el mismo anillo que el cilindro, en ciclo', () => {
  assert.equal(vecinos(lista, 'obra-b').anterior?.slug, 'viejo');
  assert.equal(vecinos(lista, 'obra-b').siguiente?.slug, 'obra-a');
  assert.equal(vecinos(lista, 'viejo').siguiente?.slug, 'obra-b');
  assert.equal(vecinos(lista, 'futuro').anterior?.slug, 'obra-a');
});

test('slug inexistente o un solo proyecto → sin flechas (no rompe)', () => {
  assert.deepEqual(vecinos(lista, 'no-existe'), { anterior: null, siguiente: null });
  assert.deepEqual(vecinos([lista[0]], 'viejo'), { anterior: null, siguiente: null });
  assert.deepEqual(vecinos([], 'x'), { anterior: null, siguiente: null });
});
