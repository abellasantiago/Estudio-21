/*
 * Re-codificación de rutas SVG a relativo (src/lib/svg/ruta.ts).
 *
 * `compacta` es la que baja el peso del mapa de la ficha, de la axonometría y
 * del wireframe del hero, y lo hace reescribiendo la geometría de los tres
 * dibujos: si se equivoca, el plano sale torcido y no hay forma de verlo en una
 * prueba de humo. Las de acá son las trampas conocidas:
 *
 *  · tras una `M` absoluta el comando implícito es `L`, también absoluto, así
 *    que el primer lineto relativo de un subtrazo hay que escribirlo;
 *  · el delta va contra la posición ya emitida, no contra el número real, o el
 *    redondeo se acumula a lo largo de una costa de 400 vértices;
 *  · un path con comandos que no sabe (curvas, arcos) tiene que volver intacto.
 *
 * Corre con `node --test` (Node ≥ 22.6 entiende TypeScript sin compilar).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compacta } from '../../src/lib/svg/ruta.ts';

/** Expande un `d` a puntos absolutos, como lo haría el navegador. */
function puntos(d: string): [number, number][] {
  const t = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  const salida: [number, number][] = [];
  let x = 0;
  let y = 0;
  let ix = 0;
  let iy = 0;
  let cmd = '';
  let i = 0;
  while (i < t.length) {
    const tk = t[i]!;
    if (/[A-Za-z]/.test(tk)) {
      i++;
      if (/[Zz]/.test(tk)) {
        x = ix;
        y = iy;
        salida.push([x, y]);
        cmd = '';
      } else cmd = tk;
      continue;
    }
    if (/[HhVv]/.test(cmd)) {
      const v = +t[i++]!;
      if (cmd === 'H') x = v;
      else if (cmd === 'h') x += v;
      else if (cmd === 'V') y = v;
      else y += v;
    } else {
      const a = +t[i++]!;
      const b = +t[i++]!;
      if (cmd === cmd.toUpperCase()) {
        x = a;
        y = b;
      } else {
        x += a;
        y += b;
      }
    }
    if (/[Mm]/.test(cmd)) {
      ix = x;
      iy = y;
    }
    salida.push([x, y]);
    if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
  }
  return salida;
}

const mismos = (d: string) => {
  const a = puntos(d);
  const b = puntos(compacta(d));
  assert.equal(b.length, a.length, `${d} → ${compacta(d)}: distinta cantidad de puntos`);
  for (let i = 0; i < a.length; i++) {
    assert.ok(
      Math.abs(a[i]![0] - b[i]![0]) < 0.051 && Math.abs(a[i]![1] - b[i]![1]) < 0.051,
      `${d} → ${compacta(d)}: el punto ${i} se corrió (${a[i]} vs ${b[i]})`,
    );
  }
};

test('una polilínea absoluta queda en el mismo lugar y más corta', () => {
  const d = 'M199.9 104.5L250.3 104.5L250.3 154.9L199.9 154.9';
  mismos(d);
  assert.ok(compacta(d).length < d.length, 'no acortó nada');
});

test('el primer lineto del subtrazo se escribe (tras M el implícito es absoluto)', () => {
  // Si se omitiera la `l`, el navegador leería el primer par como un `L`
  // absoluto y el trazo se iría al origen: es el bug clásico de estos
  // codificadores, y no se ve hasta que el dibujo sale torcido.
  const d = 'M1000 1000L1010 1010L1020 1020M1200 1200L1210 1210';
  mismos(d);
  assert.match(compacta(d), /^M1000 1000l10 10 10 10m/, 'el primer lineto no quedó relativo explícito');
});

test('entre dos segmentos lejanos, donde el relativo no ahorra, deja el original', () => {
  // `compacta` nunca devuelve algo más largo: con saltos grandes los deltas
  // ocupan lo mismo que los absolutos y no hay nada que ganar.
  const d = 'M362.1 180.3L555.9 -5L555.9 -15.6M0 10.6L362.1 180.3';
  mismos(d);
  assert.equal(compacta(d), d);
});

test('horizontales y verticales van como h y v', () => {
  const d = 'M10 10L60 10L60 40';
  mismos(d);
  assert.equal(compacta(d), 'M10 10h50v30');
});

test('un polígono cerrado conserva la z y vuelve al arranque', () => {
  const d = 'M100 100L140 100L140 140L100 140Z';
  mismos(d);
  assert.ok(compacta(d).endsWith('z'), 'perdió la z');
});

test('varios subtrazos en un solo path', () => {
  const d = 'M0 0L10 0L10 10ZM50 50L60 50L60 60Z';
  mismos(d);
  assert.equal(compacta(d).match(/z/g)?.length, 2, 'perdió una z');
});

test('el redondeo no se acumula a lo largo de un trazo largo', () => {
  // 400 vértices con parte fraccionaria: el delta tiene que salir de la
  // posición ya redondeada, no del número real.
  let d = 'M0 0';
  for (let i = 1; i <= 400; i++) d += `L${(i * 0.37).toFixed(1)} ${(i * 1.63).toFixed(1)}`;
  mismos(d);
});

test('acepta un path que ya venga relativo', () => {
  mismos('m10 10l20 0 0 20z');
});

test('un path con curvas o arcos vuelve intacto', () => {
  for (const d of [
    'M10 10C20 20 30 30 40 40',
    'M10 10A5 5 0 1 0 20 20',
    'M0 0Q5 5 10 0',
  ])
    assert.equal(compacta(d), d, `tocó un path que no sabe leer: ${d}`);
});

test('no devuelve algo más largo que el original', () => {
  for (const d of ['M1 1', 'M0 0L1 1', 'm.5.5l.1.1', 'M-1-1L-2-2Z'])
    assert.ok(compacta(d).length <= d.length, `${d} → ${compacta(d)} quedó más largo`);
});
