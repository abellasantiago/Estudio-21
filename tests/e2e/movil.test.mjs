/*
 * El sitio con el dedo (revisión móvil del 2026-12-28). Toques de verdad
 * (`Input.synthesizeTapGesture`), no `.click()`: lo que se prueba es justamente
 * la secuencia que arma el navegador después de un toque, con los eventos de
 * mouse inventados antes del `click`.
 *
 * Necesita `npm run preview` (o E21_URL). Sin servidor, se saltea.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarChrome, esperar } from './cdp.mjs';

const BASE = (process.env.E21_URL ?? 'http://localhost:4321').replace(/\/$/, '');
const servidor = await fetch(BASE + '/').then((r) => r.ok, () => false);
const saltear = !servidor && 'sin servidor (npm run preview)';
const opciones = { skip: saltear, timeout: 60000 };

/** Cambia el tamaño del teléfono sin abrir otro Chrome. */
const medidas = (pag, w, h) =>
  pag.enviar('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });

async function telefono(w = 390, h = 664) {
  const pag = await lanzarChrome({ ancho: w, alto: h });
  await medidas(pag, w, h);
  await pag.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
    source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}`,
  });
  pag.tocar = async (sel, n = 0) => {
    const [x, y] = await pag.evaluar(`(() => {
      const r = document.querySelectorAll(${JSON.stringify(sel)})[${n}].getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    })()`);
    await pag.enviar('Input.synthesizeTapGesture', { x, y, gestureSourceType: 'touch' });
  };
  return pag;
}
const estado = (pag) =>
  pag.evaluar(`(() => {
    const items = [...document.querySelectorAll('.hx-item')];
    return {
      ruta: location.pathname,
      act: items.findIndex((i) => i.classList.contains('is-act')),
      foto: [...document.querySelectorAll('.hx-foto')].findIndex((f) => f.classList.contains('is-act')),
      pausa: document.querySelector('.hx')?.classList.contains('is-pausa'),
    };
  })()`);

// cada prueba abre su Chrome: de a tres, para no esperarlas en fila
describe('móvil', { concurrency: 3 }, () => {
test('hero: el primer toque cambia la foto y el segundo entra a la obra', opciones, async () => {
  const pag = await telefono();
  try {
    await pag.ir(BASE + '/', { esperaMs: 3500 });
    await pag.tocar('.hx-item', 2);
    await esperar(900);
    const uno = await estado(pag);
    assert.deepEqual(uno, { ruta: '/', act: 2, foto: 2, pausa: true }, 'el primer toque elige y no navega');
    await pag.tocar('.hx-item', 4);
    await esperar(900);
    assert.deepEqual(await estado(pag), { ruta: '/', act: 4, foto: 4, pausa: true }, 'tocar otra la elige, no entra');
    const destino = await pag.evaluar(`new URL(document.querySelectorAll('.hx-item')[4].href).pathname`);
    await pag.tocar('.hx-item', 4);
    await esperar(1800);
    assert.equal((await estado(pag)).ruta, destino, 'el segundo toque tiene que entrar');
    // Chrome sin ventana a veces descarta la transición entre páginas y lo anota
    // como error; no es del sitio (ver "Pruebas" en CLAUDE.md)
    const propios = pag.errores.filter((e) => !/Transition was aborted.*opt-in disabled/.test(e));
    assert.deepEqual(propios, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// La vista previa del showroom es para el mouse: sin cursor no se baja el video
// (1,1 MB), ni en un teléfono ni en una tablet ancha.
for (const [w, h] of [[390, 664], [1024, 768]]) {
  test(`hero: sin cursor no se baja la vista previa del showroom (${w}px)`, opciones, async () => {
    const pag = await telefono(w, h);
    try {
      await pag.ir(BASE + '/', { esperaMs: 4500 });
      assert.equal(pag.respuestas.filter((r) => /-previa.*\.mp4/.test(r.url)).length, 0, 'bajó el video');
      assert.equal(await pag.evaluar(`document.querySelector('.hx-sw-video').hasAttribute('src')`), false);
      assert.deepEqual(pag.errores, []);
    } finally {
      await pag.cerrarChrome();
    }
  });
}

test('hero: la obra que ya está en pantalla entra con un solo toque', opciones, async () => {
  const pag = await telefono();
  try {
    await pag.ir(BASE + '/', { esperaMs: 3500 });
    const { act } = await estado(pag);
    const destino = await pag.evaluar(`new URL(document.querySelectorAll('.hx-item')[${act}].href).pathname`);
    await pag.tocar('.hx-item', act);
    await esperar(1800);
    assert.equal((await estado(pag)).ruta, destino);
  } finally {
    await pag.cerrarChrome();
  }
});

test('hero: después de elegir, al salir y volver el índice retoma su avance', opciones, async () => {
  const pag = await telefono();
  try {
    await pag.ir(BASE + '/', { esperaMs: 3500 });
    await pag.tocar('.hx-item', 3);
    await esperar(500);
    await pag.evaluar(`window.scrollTo({ top: 2000, behavior: 'instant' })`);
    await esperar(500);
    await pag.evaluar(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await esperar(500);
    assert.equal((await estado(pag)).pausa, false, 'quedó en pausa para siempre');
    await esperar(7000);
    assert.notEqual((await estado(pag)).act, 3, 'el avance no arrancó de nuevo');
  } finally {
    await pag.cerrarChrome();
  }
});

test('hero: con mouse, pasar por encima cambia la foto y un click entra', opciones, async () => {
  const pag = await lanzarChrome({ ancho: 1440, alto: 900 });
  try {
    await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}`,
    });
    await pag.ir(BASE + '/', { esperaMs: 3500 });
    const c = await pag.evaluar(`(() => {
      const e = document.querySelectorAll('.hx-item')[3]; const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, destino: new URL(e.href).pathname };
    })()`);
    await pag.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c.x, y: c.y });
    await esperar(400);
    assert.equal((await estado(pag)).act, 3);
    const clic = { x: c.x, y: c.y, button: 'left', clickCount: 1 };
    await pag.enviar('Input.dispatchMouseEvent', { type: 'mousePressed', ...clic });
    await pag.enviar('Input.dispatchMouseEvent', { type: 'mouseReleased', ...clic });
    await esperar(1800);
    assert.equal((await estado(pag)).ruta, c.destino);
  } finally {
    await pag.cerrarChrome();
  }
});

// Nada del hero se pisa: ni la marca con el índice, ni el índice o el link del
// pie con el botón de WhatsApp. Pasaba en 360 y 320 (el link quedaba tapado) y
// acostado (el índice se salía de la pantalla).
test('hero: entra entero y sin pisarse en todos los tamaños', opciones, async () => {
  const pag = await telefono();
  try {
    for (const [w, h] of [[320, 568], [360, 640], [390, 664], [412, 780], [768, 1024], [667, 320], [932, 380]]) {
      await medidas(pag, w, h);
      await pag.ir(BASE + '/', { esperaMs: 3000 });
      const r = await pag.evaluar(`(() => {
        const c = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height }; };
        const pisa = (a, b) => a.h > 0 && b.h > 0 && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
        const wa = c('.wa-float'), ind = c('.hx-indice'), sw = c('.hx-sw'), lema = c('.hx-lema');
        return {
          alto: Math.round(c('.hx').h - innerHeight), arriba: ind.t >= 57,
          indiceWa: pisa(ind, wa), todosWa: pisa(c('.hx-todos'), wa), swIndice: pisa(sw, ind), marcaIndice: pisa(lema, ind),
        };
      })()`);
      assert.deepEqual(
        r,
        { alto: 0, arriba: true, indiceWa: false, todosWa: false, swIndice: false, marcaIndice: false },
        `${w}×${h}`,
      );
    }
  } finally {
    await pag.cerrarChrome();
  }
});

// Lo mismo en la compu: entre 901 y ~1700px el botón de WhatsApp tapaba la
// flecha de "Todos los proyectos" (2026-12-28).
test('hero: en la compu, el pie no queda debajo del WhatsApp', opciones, async () => {
  const pag = await lanzarChrome({ ancho: 1440, alto: 900 });
  try {
    await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}`,
    });
    await pag.ir(BASE + '/', { esperaMs: 3000 });
    for (const [w, h] of [[901, 700], [1024, 768], [1280, 720], [1440, 640], [1440, 900], [1680, 1050], [1920, 1080], [2560, 1440]]) {
      await pag.enviar('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await esperar(300);
      const r = await pag.evaluar(`(() => {
        const c = (s) => document.querySelector(s).getBoundingClientRect();
        const wa = c('.wa-float'), pie = c('.hx-pie-der'), todos = c('.hx-todos');
        return { aire: wa.left - todos.right, indice: pie.top - c('.hx-indice').bottom, bajar: pie.left - c('.hx-bajar').right };
      })()`);
      assert.ok(r.aire >= 16 && r.indice > 0 && r.bajar > 0, `${w}×${h}: ${JSON.stringify(r)}`);
    }
  } finally {
    await pag.cerrarChrome();
  }
});

// Dos separaciones que se habían perdido en la compu (2026-12-28): el nombre
// activo del hero se corría encima de su dato (4px), y el botón del showroom
// quedaba pegado al índice de arriba (0px: un <span> inline ignora su margen).
test('compu: aire entre el dato y el nombre del hero, y sobre el botón del showroom', opciones, async () => {
  const pag = await lanzarChrome({ ancho: 1440, alto: 900 });
  try {
    await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}`,
    });
    await pag.ir(BASE + '/', { esperaMs: 3000 });
    await pag.evaluar(`document.querySelectorAll('.hx-item')[6].focus()`);
    for (const [w, h] of [[901, 700], [1100, 800], [1440, 900], [1920, 1080]]) {
      await pag.enviar('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await esperar(1300);
      const r = await pag.evaluar(`(() => {
        const c = (s) => document.querySelector(s).getBoundingClientRect();
        const dato = c('.hx-item.is-act .hx-meta > span');
        return { nombre: c('.hx-item.is-act .hx-nombre').left - dato.right, marca: dato.left - c('.hx-21').right };
      })()`);
      assert.ok(r.nombre >= 14 && r.marca > 0, `${w}×${h}: ${JSON.stringify(r)}`);
    }
    await pag.ir(BASE + '/proyectos/chana-i/', { esperaMs: 600 });
    const aire = await pag.evaluar(`document.querySelector('.sre-lamina .btn').getBoundingClientRect().top
      - document.querySelector('.sre-indice').getBoundingClientRect().bottom`);
    assert.ok(aire >= 22, `botón del showroom a ${aire}px del índice`);
  } finally {
    await pag.cerrarChrome();
  }
});

// Ficha: el texto de la entrada al showroom perdía el margen lateral (era un
// <span> inline fuera del flex) y el título quedaba contra el borde.
test('ficha: la entrada al showroom tiene margen a los costados', opciones, async () => {
  const pag = await telefono();
  try {
    await pag.ir(BASE + '/proyectos/chana-i/', { esperaMs: 600 });
    const r = await pag.evaluar(`(() => {
      const c = (s) => document.querySelector(s).getBoundingClientRect();
      const l = c('.sre-lamina'), t = c('.sre-titulo'), b = c('.sre-lamina .btn');
      return { titulo: t.left - l.left, abajo: l.bottom - b.bottom, ancho: document.documentElement.scrollWidth };
    })()`);
    assert.ok(r.titulo >= 16 && r.abajo >= 16, JSON.stringify(r));
    assert.equal(r.ancho, 390);
  } finally {
    await pag.cerrarChrome();
  }
});
});
