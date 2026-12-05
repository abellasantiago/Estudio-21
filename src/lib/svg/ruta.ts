/*
 * Re-codifica el atributo `d` de un path a coordenadas RELATIVAS.
 *
 * Los tres dibujos generados del sitio (el mapa de la ficha, la axonometría de
 * "Quiénes somos" y el wireframe del hero) se serializan a mano, con los puntos
 * absolutos tal cual salen de la proyección. Eso es lo más legible de leer en el
 * código, pero es la forma más cara en bytes: cada punto arrastra sus 3-4 dígitos
 * de parte entera aunque esté a media unidad del anterior. Un `L358.0 177.7`
 * ocupa 12 caracteres para decir lo que `l11.8-20.2` dice en 10, y en una línea
 * de costa con 400 vértices la diferencia es de miles de bytes — que además
 * gzip no puede recuperar, porque los absolutos son todos distintos entre sí
 * mientras los deltas repiten los mismos valores chicos.
 *
 * Medido sobre el build: el `d` baja un 28-37% en crudo y, con gzip, el mapa de
 * una ficha pasa de 18,3 a 11,4 KB (la ficha entera, de 34,5 a 27,1 KB) y la
 * axonometría de 27,6 a 19,4 KB.
 *
 * Tres cosas que hacen que esto sea seguro y que es fácil romper:
 *
 *  · **Se trabaja en DÉCIMAS de unidad, con enteros.** El delta se calcula
 *    contra la posición ya redondeada que se emitió, no contra el número real,
 *    así el error de redondeo no se acumula a lo largo del trazo. Con floats y
 *    un `.toFixed(1)` al final, una costa de 400 puntos termina corrida.
 *  · **Tras una `M` absoluta el comando implícito es `L`, también absoluto.**
 *    O sea que el primer lineto de cada subtrazo se escribe sí o sí (`l`); sólo
 *    del segundo en adelante se puede omitir la letra. Es el bug clásico de
 *    estos codificadores y no se ve hasta que el dibujo sale torcido.
 *  · **Cada path se verifica**: se vuelve a parsear lo emitido y se comparan los
 *    puntos uno por uno. Si algo no coincide —o si el path usa comandos que esto
 *    no sabe (curvas, arcos)— se devuelve el original sin tocar. Por eso se
 *    puede aplicar a ciegas sobre un SVG entero.
 */

type Paso = { z?: true; m?: boolean; x: number; y: number };

const SOPORTADOS = /^[MmLlHhVvZz]$/;

/** `d` → pasos en décimas de unidad, o null si usa comandos que no sabe. */
function parsear(d: string): Paso[] | null {
  const t = d.match(/[A-Za-z]|-?\d*\.?\d+(?:[eE]-?\d+)?/g);
  if (!t) return null;
  const pasos: Paso[] = [];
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
      if (!SOPORTADOS.test(tk)) return null;
      if (/[Zz]/.test(tk)) {
        if (!pasos.length) return null;
        pasos.push({ z: true, x: ix, y: iy });
        x = ix;
        y = iy;
        cmd = '';
      } else {
        cmd = tk;
        if (!/[Mm]/.test(tk) && !pasos.length) return null;
      }
      continue;
    }
    if (!cmd) return null;
    const mover = /[Mm]/.test(cmd);
    if (/[HhVv]/.test(cmd)) {
      const v = Math.round(+t[i++]! * 10);
      if (cmd === 'H') x = v;
      else if (cmd === 'h') x += v;
      else if (cmd === 'V') y = v;
      else y += v;
    } else {
      const a = Math.round(+t[i++]! * 10);
      const b = Math.round(+t[i++]! * 10);
      if (cmd === cmd.toUpperCase()) {
        x = a;
        y = b;
      } else {
        x += a;
        y += b;
      }
    }
    if (mover) {
      ix = x;
      iy = y;
    }
    pasos.push({ m: mover, x, y });
    if (cmd === 'M') cmd = 'L';
    else if (cmd === 'm') cmd = 'l';
  }
  return pasos.length ? pasos : null;
}

/** Décimas → el texto más corto que las representa (`.5`, `-3`, `12.4`). */
const n = (v: number): string => {
  let s = (v / 10).toFixed(1);
  if (s.endsWith('.0')) s = s.slice(0, -2);
  return s.replace(/^(-?)0\./, '$1.');
};

function escribir(pasos: Paso[]): string {
  let out = '';
  let px = 0;
  let py = 0;
  let ix = 0;
  let iy = 0;
  let cmd = '';
  let primero = true;
  for (const p of pasos) {
    if (p.z) {
      out += 'z';
      cmd = '';
      px = ix;
      py = iy;
      continue;
    }
    let c: string;
    let args: string[];
    if (primero) {
      c = 'M';
      args = [n(p.x), n(p.y)];
    } else {
      const dx = p.x - px;
      const dy = p.y - py;
      if (p.m) {
        c = 'm';
        args = [n(dx), n(dy)];
      } else if (dy === 0 && dx !== 0) {
        c = 'h';
        args = [n(dx)];
      } else if (dx === 0 && dy !== 0) {
        c = 'v';
        args = [n(dy)];
      } else {
        c = 'l';
        args = [n(dx), n(dy)];
      }
    }
    // El implícito tras `M` es `L` (absoluto) y tras `m` es `l`: por eso, al
    // abrir subtrazo, `cmd` queda en '' o en 'l' y no en la letra escrita.
    if (c !== cmd) {
      out += c;
      cmd = c === 'M' ? '' : c === 'm' ? 'l' : c;
    } else if (!args[0]!.startsWith('-')) out += ' ';
    out += args[0];
    if (args[1] !== undefined) out += (args[1].startsWith('-') ? '' : ' ') + args[1];
    if (p.m) {
      ix = p.x;
      iy = p.y;
    }
    px = p.x;
    py = p.y;
    primero = false;
  }
  return out;
}

/** Un `d` compacto y verificado. Si no se puede, devuelve el original. */
export function compacta(d: string): string {
  const pasos = parsear(d);
  if (!pasos) return d;
  const nuevo = escribir(pasos);
  const ida = parsear(nuevo);
  if (!ida || ida.length !== pasos.length) return d;
  for (let i = 0; i < pasos.length; i++) {
    const a = pasos[i]!;
    const b = ida[i]!;
    if (!!a.z !== !!b.z) return d;
    if (!a.z && (a.x !== b.x || a.y !== b.y || !!a.m !== !!b.m)) return d;
  }
  return nuevo.length < d.length ? nuevo : d;
}

/** Lo mismo, sobre un SVG entero ya serializado: reescribe cada `d="…"`. */
export function compactaRutas(svg: string): string {
  return svg.replace(/ d="([^"]*)"/g, (_, d: string) => ` d="${compacta(d)}"`);
}
