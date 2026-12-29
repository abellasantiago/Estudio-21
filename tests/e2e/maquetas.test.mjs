/*
 * Las maquetas de "Quiénes somos" (2026-12-28). El fallo que las motivó: si el
 * SVG de una obra no llegaba, el rótulo decía "Chaná I" y el dibujo seguía
 * siendo el de Terrazas de Italia; y si fallaba la primera carga, la columna
 * quedaba vacía para siempre. Acá la red se corta, se cuelga y se atrasa a
 * propósito: el dibujo tiene que ser siempre el de la obra que dice el rótulo.
 *
 * Necesita `npm run preview` (o E21_URL). Sin servidor, se saltea.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarChrome, esperar } from './cdp.mjs';

const BASE = (process.env.E21_URL ?? 'http://localhost:4321').replace(/\/$/, '');
const servidor = await fetch(BASE + '/').then((r) => r.ok, () => false);
const opciones = { skip: !servidor && 'sin servidor (npm run preview)', timeout: 60000 };

/** En el orden de las flechas: el rótulo y el id del <title> de su dibujo. */
const OBRAS = [
  ['Chaná I', 'axo-chana'],
  ['Terrazas de Cajal', 'axo-cajal'],
  ['Terrazas de Italia', 'axo-italia'],
];
const es = (i) => ({ nombre: OBRAS[i][0], dibujos: [OBRAS[i][1]], opacidad: 1 });

/**
 * Abre la home. `red(archivo, vez)` decide qué le pasa a cada pedido de un SVG:
 * 'corte', 'colgado', 'html' (un 200 con otra cosa), un número (ms de demora) o
 * nada (sale normal).
 */
async function abrir({ ancho = 1440, alto = 900, red, ruta = '/', guion = '', esperaMs = 1500 } = {}) {
  const pag = await lanzarChrome({ ancho, alto });
  const medir = (w, h) =>
    pag.enviar('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await medir(ancho, alto);
  await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
    source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}\n${guion}`,
  });
  if (red) {
    const veces = {};
    pag.on('Fetch.requestPaused', async ({ requestId, request }) => {
      const archivo = request.url.split('/').pop();
      veces[archivo] = (veces[archivo] ?? 0) + 1;
      const que = red(archivo, veces[archivo]);
      const seguir = (m, p = {}) => pag.enviar(m, { requestId, ...p }).catch(() => {});
      if (que === 'colgado') return;
      if (que === 'corte') return seguir('Fetch.failRequest', { errorReason: 'ConnectionReset' });
      if (que === 'html') {
        return seguir('Fetch.fulfillRequest', {
          responseCode: 200,
          responseHeaders: [{ name: 'content-type', value: 'text/html' }],
          body: Buffer.from('<h1>otra cosa</h1>').toString('base64'),
        });
      }
      if (que) await esperar(que);
      return seguir('Fetch.continueRequest');
    });
    await pag.enviar('Fetch.enable', { patterns: [{ urlPattern: '*/maquetas/*' }] });
  }
  await pag.ir(BASE + ruta, { esperaMs });
  return Object.assign(pag, {
    medir,
    bajar: () => pag.evaluar(`document.querySelector('#nosotros').scrollIntoView({ behavior: 'instant' })`),
    flecha: (paso) => pag.evaluar(`document.querySelector('[data-axo-paso="${paso}"]').click()`),
    ver: () =>
      pag.evaluar(`(() => {
        const l = document.querySelector('[data-axo]');
        return {
          nombre: document.querySelector('.axo-nombre').textContent,
          dibujos: [...l.querySelectorAll('svg')].map((s) => s.querySelector('title').id),
          opacidad: +getComputedStyle(l).opacity,
        };
      })()`),
    /** Espera a que se vea la obra `i`; si no llega, la comparación dice qué hay. */
    async llega(i, ms = 4000) {
      const fin = Date.now() + ms;
      let v;
      do {
        v = await pag.ver();
        if (JSON.stringify(v) === JSON.stringify(es(i))) return;
        await esperar(60);
      } while (Date.now() < fin);
      assert.deepEqual(v, es(i));
    },
    /** Errores de JS del sitio (los pedidos que cortamos nosotros no cuentan). */
    propios: () => pag.errores.filter((e) => !/^\[network\]/.test(e)),
    dibujo: () => pag.evaluar(`document.querySelector('[data-axo] svg')?.innerHTML ?? ''`),
    centro: () =>
      pag.evaluar(`(() => {
        const r = document.querySelector('[data-axo]').getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      })()`),
    mouse: (type, x, y, buttons = 0) =>
      pag.enviar('Input.dispatchMouseEvent', {
        type, x, y, buttons,
        button: type === 'mouseMoved' ? 'none' : 'left',
        clickCount: type === 'mouseMoved' ? 0 : 1,
      }),
  });
}

const conPagina = (nombre, conf, fn) =>
  test(nombre, opciones, async () => {
    const pag = await abrir(conf);
    try {
      await fn(pag);
      assert.deepEqual(pag.propios(), []);
    } finally {
      await pag.cerrarChrome();
    }
  });

/** Un navegador sin scroll-driven animations: `CSS.supports` dice que no y las
 *  reglas del `@supports` no están. */
const SIN_SCROLL_DRIVEN = `
  const supports = CSS.supports.bind(CSS);
  CSS.supports = (...a) => !String(a[0]).includes('animation-timeline') && supports(...a);
  document.addEventListener('DOMContentLoaded', () => {
    const podar = (en) => {
      for (let i = en.cssRules.length - 1; i >= 0; i--) {
        const r = en.cssRules[i];
        if (r instanceof CSSSupportsRule && r.conditionText.includes('animation-timeline')) en.deleteRule(i);
        else if (r instanceof CSSMediaRule) podar(r);
      }
    };
    for (const h of document.styleSheets) podar(h);
  });`;

// cada prueba abre su Chrome: de a tres, para no esperarlas en fila
describe('maquetas', { concurrency: 3 }, () => {
  conPagina('las flechas recorren las obras en ciclo, para los dos lados', {}, async (pag) => {
    await pag.bajar();
    await pag.llega(0);
    for (const i of [1, 2, 0, 1]) {
      await pag.flecha(1);
      await pag.llega(i);
    }
    for (const i of [0, 2, 1, 0, 2]) {
      await pag.flecha(-1);
      await pag.llega(i);
    }
  });

  for (const falla of ['corte', 'html']) {
    conPagina(
      `si la primera carga falla (${falla}), Chaná I aparece igual`,
      { red: (a, n) => a === 'chana-i.svg' && n <= 2 && falla },
      async (pag) => {
        await pag.bajar();
        await pag.llega(0, 6000);
      },
    );
  }

  conPagina(
    'un pedido colgado no deja la columna vacía',
    { red: (a, n) => a === 'chana-i.svg' && n === 1 && 'colgado' },
    async (pag) => {
      await pag.bajar();
      await pag.llega(0, 12000);
    },
  );

  conPagina(
    'mientras una obra no llega no queda la anterior debajo de su nombre',
    { red: (a, n) => a === 'terrazas-de-cajal.svg' && n <= 4 && 'corte' },
    async (pag) => {
      await pag.bajar();
      await pag.llega(0);
      await pag.flecha(-1);
      await pag.llega(2);
      await pag.flecha(-1);
      await esperar(300);
      const v = await pag.ver();
      assert.equal(v.nombre, 'Terrazas de Cajal');
      assert.ok(!v.dibujos.includes('axo-italia'), 'quedó Terrazas de Italia con el nombre de Cajal');
      await pag.llega(1, 9000);
    },
  );

  conPagina(
    'irse y volver antes de que llegue Chaná I no la dibuja dos veces',
    { esperaMs: 600, red: (a) => a === 'chana-i.svg' && 3500 },
    async (pag) => {
      await pag.bajar();
      await pag.flecha(-1);
      await pag.llega(2, 2500);
      await pag.flecha(1);
      await pag.llega(0, 6000);
      await esperar(1500);
      assert.deepEqual(await pag.ver(), es(0));
    },
  );

  // Ochenta clicks para cualquier lado, a cualquier ritmo, con uno de cada tres
  // pedidos cortado y el resto atrasado: gana siempre el último click.
  for (const semilla of [7, 21]) {
    let s = semilla;
    const azar = () => (s = (s * 48271) % 2147483647) / 2147483647;
    conPagina(
      `clicks al azar con la red mala (${semilla})`,
      { red: (_, n) => (n < 4 && azar() < 0.34 ? 'corte' : 1 + azar() * 500) },
      async (pag) => {
        await pag.bajar();
        let i = 0;
        for (let k = 1; k <= 80; k++) {
          const paso = azar() < 0.5 ? -1 : 1;
          i = (i + paso + 3) % 3;
          await pag.flecha(paso);
          if (k % 10 === 0) await pag.llega(i, 8000);
          else await esperar(azar() * 320);
        }
        await esperar(1200);
        assert.deepEqual(await pag.ver(), es(i));
      },
    );
  }

  conPagina('girar y cambiar de obra a la vez no las mezcla', {}, async (pag) => {
    await pag.bajar();
    await pag.llega(0);
    const [x, y] = await pag.centro();
    // un click corto, antes de que baje el módulo que gira: no queda agarrada
    await pag.mouse('mouseMoved', x, y);
    await pag.mouse('mousePressed', x, y, 1);
    await pag.mouse('mouseReleased', x, y);
    await esperar(600);
    const quieta = await pag.dibujo();
    for (let d = 10; d <= 120; d += 10) await pag.mouse('mouseMoved', x + d, y);
    await esperar(300);
    assert.equal(await pag.dibujo(), quieta, 'gira sin que nadie la agarre');
    // arrastrarla la gira
    await pag.mouse('mousePressed', x, y, 1);
    for (let d = 10; d <= 120; d += 10) await pag.mouse('mouseMoved', x + d, y, 1);
    await esperar(300);
    assert.notEqual(await pag.dibujo(), quieta, 'arrastrarla no la giró');
    // y con el arrastre a medias, se pasa de obra: la nueva llega de frente
    await pag.flecha(1);
    for (let d = 120; d >= 0; d -= 10) {
      await pag.mouse('mouseMoved', x + d, y, 1);
      await esperar(30);
    }
    await pag.mouse('mouseReleased', x, y);
    await pag.llega(1);
    await esperar(500);
    const cajal = await pag.dibujo();
    await pag.flecha(1);
    await pag.llega(2);
    await pag.flecha(-1);
    await pag.llega(1);
    assert.equal(await pag.dibujo(), cajal, 'la obra nueva heredó el giro de la anterior');
    // con el teclado, también gira la que corresponde
    await pag.evaluar(`document.querySelector('[data-axo]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))`);
    await esperar(700);
    assert.notEqual(await pag.dibujo(), cajal);
    assert.deepEqual(await pag.ver(), es(1));
  });

  conPagina('agrandar la ventana trae la maqueta', { ancho: 800 }, async (pag) => {
    assert.deepEqual((await pag.ver()).dibujos, [], 'en una columna no se pide');
    await pag.medir(1280, 800);
    await pag.bajar();
    await pag.llega(0);
  });

  // Sin scroll-driven animations (Firefox, Safari < 26) se dibuja por tiempo, y
  // girarla o cambiar de obra a mitad de camino no puede esconder los trazos.
  conPagina(
    'plan B: sin animaciones de scroll se ve completa',
    { guion: SIN_SCROLL_DRIVEN },
    async (pag) => {
      const ocultos = () =>
        pag.evaluar(`[...document.querySelectorAll('.axo .g')].filter((g) => +getComputedStyle(g).fillOpacity < 0.99).length`);
      await pag.bajar();
      await pag.llega(0);
      await esperar(700);
      assert.ok((await ocultos()) > 0, 'tendría que estar dibujándose');
      await pag.flecha(1);
      await pag.llega(1);
      assert.equal(await ocultos(), 0, 'la obra nueva entró a medio dibujar');
      await pag.flecha(-1);
      await pag.llega(0);
      assert.equal(await ocultos(), 0);
    },
  );

  // Con el final del dibujo en cover 61%, el que entraba por "Nosotros" veía la
  // maqueta sin los árboles, las figuras ni la escala.
  for (const [ancho, alto] of [[1024, 600], [1280, 680], [1440, 900]]) {
    conPagina(`llegando a #nosotros la maqueta está terminada (${ancho}×${alto})`, { ancho, alto, ruta: '/#nosotros' }, async (pag) => {
      await pag.llega(0);
      const r = await pag.evaluar(`(() => {
        const g = [...document.querySelectorAll('.axo .g')];
        return { hay: g.length > 40, faltan: g.filter((x) => +getComputedStyle(x).fillOpacity < 0.99).length };
      })()`);
      assert.deepEqual(r, { hay: true, faltan: 0 });
    });
  }
});
