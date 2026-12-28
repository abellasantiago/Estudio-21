/*
 * El marco del showroom 3D (src/components/ShowroomMarco.astro): el showroom
 * se abre DENTRO de la ficha, sin dejar el sitio.
 *
 * Cada prueba de acá reproduce un fallo que se confirmó en Chrome antes de
 * corregirlo; el comentario de arriba dice qué se rompió. Los tres primeros
 * son del tipo que no se ve leyendo el código y tampoco en una captura
 * quieta: el marco "andaba" igual, nada más que mal.
 *
 * Necesita `npm run preview` (o E21_URL). Sin servidor, se saltea.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarChrome } from './cdp.mjs';

const BASE = (process.env.E21_URL ?? 'http://localhost:4321').replace(/\/$/, '');
const FICHA = '/proyectos/chana-i/';
const servidor = await fetch(BASE + '/').then(
  (r) => r.ok,
  () => false
);
const saltear = !servidor && 'sin servidor (npm run preview)';

async function pagina({ ancho = 1440, alto = 900, movil = false, quieto = false } = {}) {
  const pag = await lanzarChrome({ ancho, alto });
  await pag.enviar('Emulation.setDeviceMetricsOverride', {
    width: ancho,
    height: alto,
    deviceScaleFactor: movil ? 3 : 1,
    mobile: movil,
  });
  if (movil) await pag.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (quieto) {
    await pag.enviar('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
  }
  await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
    source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}`,
  });
  return pag;
}

/* abre el marco y devuelve el resultado de `fn` (un cuerpo de función async).
   `listo()` hace que el showroom avise que terminó de cargar, desde ADENTRO
   del iframe (así `e.source` es el iframe, como en la realidad): en Chrome
   headless la escena 3D tarda o no arranca, y lo que se prueba acá es el
   marco, no el showroom. */
const abrirY = (cuerpo) => `(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const marco = document.querySelector('[data-sx]');
  const lamina = document.querySelector('[data-sre]');
  const listo = () => marco.querySelector('iframe').contentWindow.eval(
    "parent.postMessage({ e21: 'showroom', t: 'listo' }, location.origin)"
  );
  /* ⚠ forzado tan temprano, el aviso cae mientras el showroom todavía arma
     la escena y tiene el hilo tomado (segundos enteros): los relojes del
     marco se atrasan. Por eso se espera a un estado y no un tiempo fijo. */
  const hasta = async (fn, ms = 20000) => {
    const t = performance.now();
    while (!fn() && performance.now() - t < ms) await w(30);
  };
  const adentro = () => document.activeElement === marco.querySelector('[data-sx-x]');
  lamina.scrollIntoView({ block: 'center', behavior: 'instant' });
  await w(400);
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
  lamina.dispatchEvent(ev);
  ${cuerpo}
})()`;

// ---------------------------------------------------------------------------
// Dos tiempos: el showroom CARGA en el rectángulo de la lámina —el marco
// mide lo mismo que ella— y recién cuando avisa `listo` crece hasta la
// ventana, con recorrido intermedio (no de golpe).
// ---------------------------------------------------------------------------
test('carga en la lámina y recién al estar listo crece', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(
      abrirY(`
      await w(700);
      const L = lamina.getBoundingClientRect();
      const M = marco.getBoundingClientRect();
      const cargando = {
        dif: Math.max(Math.abs(L.left - M.left), Math.abs(L.top - M.top), Math.abs(L.width - M.width), Math.abs(L.height - M.height)),
        creciendo: marco.classList.contains('is-creciendo'),
      };
      listo();
      const altos = [];
      await hasta(() => {
        altos.push(marco.getBoundingClientRect().height);
        return adentro();
      });
      await w(300);
      return { cargando, L: L.height, altos, final: marco.getBoundingClientRect().height, alto: innerHeight };
    `)
    );
    assert.ok(r.cargando.dif < 2, `mientras carga el marco no mide lo que la lámina (difiere ${r.cargando.dif}px)`);
    assert.equal(r.cargando.creciendo, false, 'creció antes de que el showroom estuviera listo');
    assert.ok(
      r.altos.some((v) => v > r.L + 20 && v < r.alto - 20),
      `no hay recorrido intermedio: ${JSON.stringify(r.altos.map(Math.round))}`
    );
    assert.ok(Math.abs(r.final - r.alto) < 1, `el marco no terminó de abrirse (${r.final} de ${r.alto})`);
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Mientras carga, la ficha sigue a la vista alrededor de la lámina, así que
// bloquear el scroll no puede mover nada. Con `overflow:hidden` en <html> y
// `hidden` en el <body>, el body se volvía contenedor de scroll: el navbar
// (sticky) se iba arriba de todo y el paralaje de la lámina se corría 15px —
// el edificio pegaba un salto al abrir. Lo arregla `overflow-x: clip`.
// ---------------------------------------------------------------------------
test('abrir no mueve la ficha: ni el navbar ni la foto de la lámina', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const lamina = document.querySelector('[data-sre]');
      lamina.scrollIntoView({ block: 'center', behavior: 'instant' });
      await w(500);
      const foto = () => lamina.querySelector('.sre-foto img').getBoundingClientRect().top;
      const nav = () => document.querySelector('#header').getBoundingClientRect().top;
      const antes = { foto: foto(), nav: nav() };
      lamina.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
      await w(600);
      return { antes, despues: { foto: foto(), nav: nav() } };
    })()`);
    assert.ok(Math.abs(r.antes.foto - r.despues.foto) < 1, `la foto de la lámina se corrió: ${JSON.stringify(r)}`);
    assert.equal(r.despues.nav, r.antes.nav, 'el navbar se movió al bloquear el scroll');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Los controles del marco tienen que recibir el mouse y el teclado. Al abrir
// se duerme (`inert`) todo hijo del <body> que no sea el marco; naciendo
// dentro del <article>, el que se dormía era el <main> que lo CONTIENE, así
// que el marco entero quedaba inerte: no se podía clickear ni enfocar nada,
// y los lectores de pantalla tampoco lo veían. Lo arregla mudarlo al <body>.
// ---------------------------------------------------------------------------
test('los controles del marco reciben el puntero y el foco', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(
      abrirY(`
      await w(300);
      listo();
      await hasta(adentro);
      await w(300);
      const toca = (sel) => {
        const b = marco.querySelector(sel).getBoundingClientRect();
        const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return !!(e && e.closest(sel));
      };
      return {
        padre: marco.parentElement.tagName,
        cerrar: toca('[data-sx-x]'),
        pantalla: toca('[data-sx-fs]'),
        foco: document.activeElement === marco.querySelector('[data-sx-x]'),
        inerte: marco.closest('[inert]') !== null,
      };
    `)
    );
    assert.equal(r.padre, 'BODY', 'el marco tiene que colgar del <body>: ver el comentario');
    assert.equal(r.inerte, false, 'el marco quedó adentro de un subárbol inerte');
    assert.equal(r.cerrar, true, 'el botón de cerrar no recibe el puntero');
    assert.equal(r.pantalla, true, 'el botón de pantalla completa no recibe el puntero');
    assert.equal(r.foco, true, 'el foco no entró al marco');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Cerrar tiene que devolver la ficha tal cual estaba: el iframe destruido (es
// lo que libera el contexto WebGL y los 18 MB de modelo), el scroll donde
// estaba, nada inerte, el scroll de la página liberado, el foco en la lámina
// y el historial desandado — el showroom enruta por hash y sus entradas se
// acumulan en el historial de la página de afuera.
// ---------------------------------------------------------------------------
test('cerrar devuelve la ficha como estaba', { skip: saltear, timeout: 90000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(
      abrirY(`
      await w(300);
      listo();
      await hasta(adentro);
      await w(300);
      const scrollAntes = scrollY;
      const estadoAbierto = JSON.stringify(history.state);
      /* navegar adentro del showroom deja entradas en el historial de afuera */
      const ifr = marco.querySelector('iframe');
      await new Promise((r) => (ifr.contentDocument.readyState === 'complete' ? r() : ifr.addEventListener('load', r, { once: true })));
      for (const h of ['#amenities', '#renders']) {
        const a = ifr.contentDocument.querySelector('a[href="' + h + '"]');
        if (a) { a.click(); await w(400); }
      }
      marco.querySelector('[data-sx-x]').click();
      await w(2500);
      return {
        estadoAbierto,
        oculto: marco.hidden,
        clases: marco.className,
        iframe: !!marco.querySelector('iframe'),
        scroll: scrollY === scrollAntes,
        inertes: [...document.body.children].filter((c) => c.hasAttribute('inert')).length,
        bloqueo: document.documentElement.classList.contains('sx-abierto'),
        estado: history.state,
        foco: document.activeElement === lamina,
      };
    `)
    );
    assert.equal(r.estadoAbierto, '{"sx":1}', 'abrir tiene que marcar su entrada de historial');
    assert.equal(r.oculto, true, 'el marco quedó destapado');
    assert.equal(r.clases, 'sx', `quedaron clases puestas: "${r.clases}"`);
    assert.equal(r.iframe, false, 'el iframe sigue vivo: el showroom sigue dibujando detrás de la ficha');
    assert.equal(r.scroll, true, 'la ficha se movió de lugar');
    assert.equal(r.inertes, 0, 'quedó parte de la página dormida');
    assert.equal(r.bloqueo, false, 'quedó bloqueado el scroll de la página');
    assert.equal(r.estado, null, 'no se desandó el historial del showroom');
    assert.equal(r.foco, true, 'el foco no volvió a la lámina');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Escape con el foco DENTRO del iframe: la tecla no llega a la página de
// afuera, así que la reenvía el bloque embebido por postMessage. Es la única
// salida por teclado una vez que el visitante tocó la escena.
// ---------------------------------------------------------------------------
test('Escape desde adentro del iframe cierra el marco', { skip: saltear, timeout: 90000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(
      abrirY(`
      await w(1200);
      const ifr = marco.querySelector('iframe');
      await new Promise((r) => (ifr.contentDocument.readyState === 'complete' ? r() : ifr.addEventListener('load', r, { once: true })));
      await w(400);
      ifr.contentDocument.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await w(2000);
      return { oculto: marco.hidden, iframe: !!marco.querySelector('iframe') };
    `)
    );
    assert.equal(r.oculto, true, 'el Escape de adentro no llegó: el marco sigue abierto');
    assert.equal(r.iframe, false, 'quedó el iframe vivo');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Con el estudio de sol abierto, Escape lo cierra a ÉL: el marco se queda. El
// bloque embebido lo reconoce por la clase `solon` del <body>, que la pone el
// showroom: si una versión nueva la renombra, esta prueba avisa.
// ---------------------------------------------------------------------------
test('Escape con el estudio de sol abierto no cierra el marco', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/showroom/chana-i/?embed=1', { esperaMs: 700 });
    const r = await pag.evaluar(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      let cierres = 0;
      addEventListener('message', (e) => { if (e.data && e.data.t === 'cerrar') cierres++; });
      const escape = async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await w(150);
        return cierres;
      };
      document.body.classList.add('solon');
      const abierto = await escape();
      document.body.classList.remove('solon');
      const cerrado = await escape();
      const html = await (await fetch(location.pathname)).text();
      return { abierto, cerrado, clase: html.includes("classList.toggle('solon'") };
    })()`);
    assert.equal(r.abierto, 0, 'Escape cerró el marco con el estudio de sol abierto');
    assert.equal(r.cerrado, 1, 'Escape no cerró el marco con el estudio de sol cerrado');
    assert.equal(r.clase, true, 'el showroom ya no marca el estudio de sol con la clase `solon`');
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Con menos movimiento no hay crecimiento ni telón: carga en la lámina y, al
// estar listo, pasa a la ventana de una. Lo que no puede pasar es que no abra.
// ---------------------------------------------------------------------------
test('con menos movimiento el marco abre igual, sin animación', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina({ quieto: true });
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(
      abrirY(`
      await w(300);
      listo();
      await hasta(adentro);
      const deInmediato = marco.classList.contains('is-listo') && Math.abs(marco.getBoundingClientRect().height - innerHeight) < 1;
      const anims = marco.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length;
      const trans = getComputedStyle(marco.querySelector('.sx-capa')).transitionDuration;
      marco.querySelector('[data-sx-x]').click();
      await w(100);
      return { deInmediato, anims, trans, cerrado: marco.hidden };
    `)
    );
    assert.equal(r.deInmediato, true, 'el marco no abrió de una con `prefers-reduced-motion`');
    assert.equal(r.anims, 0, 'con menos movimiento quedó una animación corriendo');
    assert.equal(r.trans, '0s', `quedó una transición puesta: ${r.trans}`);
    assert.equal(r.cerrado, true, 'con menos movimiento el cierre también tiene que ser inmediato');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// En un teléfono el marco no entra (el showroom trae su propia barra y acá se
// le suma la del sitio): ahí se NAVEGA, con el telón. Y del otro lado tiene
// que haber puerta de vuelta, que es el motivo de todo esto.
// ---------------------------------------------------------------------------
test('en un teléfono la lámina navega al showroom', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina({ ancho: 390, alto: 844, movil: true });
  try {
    await pag.ir(BASE + FICHA, { esperaMs: 700 });
    const r = await pag.evaluar(
      abrirY(`
      await w(150);
      return {
        prevenido: ev.defaultPrevented,
        marcoOculto: marco.hidden,
        telon: document.documentElement.classList.contains('sre-entrando'),
        destino: marco.dataset.sxHref,
      };
    `)
    );
    assert.equal(r.prevenido, true, 'el click tendría que esperar al telón');
    assert.equal(r.marcoOculto, true, 'en un teléfono el marco no se abre');
    assert.equal(r.telon, true, 'no se puso el telón');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// El showroom suelto (sin ?embed) tiene que tener su propia puerta de vuelta,
// y NO puede ser un botón flotante arriba a la izquierda: ahí tapa el menú
// hamburguesa en el teléfono y el rótulo de la barra en el escritorio. Va en
// el rótulo mismo, y en el pie de la portada, que es lo que se ve antes de
// que exista la barra.
// ---------------------------------------------------------------------------
for (const [etiqueta, medidas] of [
  ['escritorio', { ancho: 1440, alto: 900 }],
  ['teléfono', { ancho: 390, alto: 844, movil: true }],
]) {
  test(`el showroom suelto tiene vuelta al sitio — ${etiqueta}`, { skip: saltear, timeout: 60000 }, async () => {
    const pag = await pagina(medidas);
    try {
      await pag.ir(BASE + '/showroom/chana-i/', { esperaMs: 1200 });
      const r = await pag.evaluar(`(() => {
        const wm = document.querySelector('#topbar .wm');
        const pie = document.querySelector('#landing .foot a.e21-sitio');
        const burger = document.querySelector('#burger');
        const choca = (a, b) => {
          if (!a || !b) return false;
          const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
          if (!q.width || !q.height) return false;
          return p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
        };
        return {
          wm: wm && { txt: wm.textContent.trim(), href: wm.getAttribute('href') },
          pie: pie && { txt: pie.textContent.trim(), href: pie.getAttribute('href') },
          flotante: !!document.querySelector('.e21-volver'),
          tapaBurger: choca(wm, burger),
          ancho: document.documentElement.scrollWidth <= innerWidth,
        };
      })()`);
      assert.equal(r.flotante, false, 'volvió el botón flotante: tapa la hamburguesa y el rótulo');
      assert.equal(r.wm?.txt, '← ESTUDIO 21', 'el rótulo de la barra no lleva al sitio');
      assert.equal(r.wm?.href, '../../', 'el link de vuelta tiene que ser relativo (anda en Pages y en el dominio)');
      assert.equal(r.pie?.href, '../../', 'la portada se quedó sin puerta de vuelta');
      assert.equal(r.tapaBurger, false, 'el rótulo de vuelta pisa el menú del showroom');
      assert.equal(r.ancho, true, 'la página suelta se puede arrastrar de costado');
    } finally {
      await pag.cerrarChrome();
    }
  });
}

// ---------------------------------------------------------------------------
// El showroom tiene que andar también en `npm run dev`. El servidor de
// desarrollo sirve `public/` por ruta EXACTA, así que `/showroom/<slug>/` daba
// 404 y sólo andaba `/showroom/<slug>/index.html`: el marco se comía la página
// de error adentro del iframe, nadie mandaba el progreso y la barra se quedaba
// en 0% para siempre, sin un solo error en la consola. Lo arregla la
// integración `e21:subsitios-dev`.
//
// Esta prueba levanta su propio servidor de desarrollo: no necesita preview.
// ---------------------------------------------------------------------------
test('en `npm run dev` la carpeta del showroom se sirve igual', { timeout: 120000 }, async () => {
  const { spawn } = await import('node:child_process');
  const puerto = 4300 + Math.floor(Math.random() * 90);
  const dev = spawn('npx', ['astro', 'dev', '--port', String(puerto)], {
    cwd: new URL('../..', import.meta.url),
    stdio: 'ignore',
  });
  try {
    let vivo = false;
    for (let i = 0; i < 60 && !vivo; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      vivo = await fetch(`http://localhost:${puerto}/`).then(
        (r) => r.ok,
        () => false
      );
    }
    assert.ok(vivo, 'no arrancó el servidor de desarrollo');

    const carpeta = await fetch(`http://localhost:${puerto}/showroom/chana-i/?embed=1`);
    assert.equal(carpeta.status, 200, '/showroom/chana-i/ no se sirve en dev: el marco carga una 404');
    const html = await carpeta.text();
    assert.ok(html.includes('e21: MODO EMBEBIDO'), 'lo que se sirvió no es el showroom');

    /* y una carpeta que no existe sigue siendo 404 */
    const inventada = await fetch(`http://localhost:${puerto}/noexiste/`);
    assert.equal(inventada.status, 404, 'el middleware se está comiendo rutas que no son suyas');
  } finally {
    dev.kill('SIGTERM');
  }
});

// ---------------------------------------------------------------------------
// La tarjeta del hero: con el mouse encima crece hacia la derecha, hacia arriba
// y hacia abajo, sin mover la columna de la marca, y al instante: el video ya
// está bajado de antes (en un teléfono, nunca: ver movil.test.mjs). Al hacer click el marco nace de la vista previa ya expandida.
// ---------------------------------------------------------------------------
test('la tarjeta del hero se expande con el mouse y el marco nace de ahí', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/', { esperaMs: 3200 });
    const caja = (sel) =>
      pag.evaluar(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom }; })()`);
    const pedidos = () => pag.respuestas.filter((r) => /-previa.*\.mp4/.test(r.url)).length;
    const mover = (x, y) => pag.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    const antes = { a: await caja('.hx-sw'), panel: await caja('.hx-sw-panel'), marca: await caja('.hx-marca') };
    assert.equal(
      await pag.evaluar(`document.querySelector('.hx-sw-video').readyState`), 4, 'el video no está listo antes del mouse');
    const bajados = pedidos();

    const x = (antes.a.l + antes.a.r) / 2;
    const y = (antes.a.t + antes.a.b) / 2;
    await mover(x - 4, y);
    await mover(x, y);
    await pag.esperar(150);
    assert.ok(await pag.evaluar(`document.querySelector('.hx-sw-video').matches('.is-on')`), 'el video no arranca enseguida');
    await pag.esperar(900);
    const ab = await caja('.hx-sw-panel');
    assert.ok(Math.abs(ab.l - antes.panel.l) < 1, 'se movió el borde izquierdo');
    assert.ok(ab.r > antes.panel.r + 80, `no creció hacia la derecha (${ab.r} de ${antes.panel.r})`);
    assert.ok(ab.t < antes.panel.t - 100, `no creció hacia arriba (${ab.t} de ${antes.panel.t})`);
    const baja = ab.b - antes.panel.b;
    assert.ok(baja > 40, `tiene que bajar también: ${baja}px`);
    assert.ok(ab.b < 900 - 24, `se pasa del hero: ${ab.b}`);
    assert.deepEqual(await caja('.hx-marca'), antes.marca, 'la marca se corrió');
    assert.equal(pedidos(), bajados, 'pasar el mouse volvió a pedir el video');
    assert.equal(await pag.evaluar(`document.querySelector('.hx-sw-video').paused`), false, 'el video no arrancó');

    // desde la vista previa, bien arriba de donde estaba la tarjeta
    await mover(x + 40, ab.t + 60);
    await pag.esperar(400);
    const vista = await caja('.hx-sw-vista');
    for (const type of ['mousePressed', 'mouseReleased']) {
      await pag.enviar('Input.dispatchMouseEvent', { type, x: x + 40, y: ab.t + 60, button: 'left', clickCount: 1 });
    }
    await pag.esperar(500);
    const marco = await caja('[data-sx]');
    for (const k of ['l', 't', 'r', 'b']) {
      assert.ok(Math.abs(marco[k] - vista[k]) < 2, `el marco no nace de la vista previa: ${JSON.stringify({ marco, vista })}`);
    }

    // cancelar y salir: vuelve a su tamaño
    await pag.evaluar(`dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
    await mover(antes.a.r + 700, 200);
    for (let i = 0; i < 100 && (await pag.evaluar(`document.querySelector('.hx-sw').matches('.is-abierta, .is-fija')`)); i++) {
      await pag.esperar(100);
    }
    await pag.esperar(700);
    assert.deepEqual(await caja('.hx-sw-panel'), antes.panel, 'la tarjeta no volvió a su tamaño');
    assert.equal(await pag.evaluar(`document.querySelector('.hx-sw-video').currentTime`), 0, 'el video no volvió al principio');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// El showroom del sitio tiene dos secciones (scripts/traer-showroom.mjs saca
// las otras del completo), y un link viejo a una que no está cae en otra que sí.
// ---------------------------------------------------------------------------
test('el showroom del sitio: Edificio y Unidades, y los links viejos caen parados', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/showroom/chana-i/', { esperaMs: 500 });
    for (let i = 0; i < 300 && !(await pag.evaluar(`!!(window.__show && document.querySelector('#nav a'))`)); i++) {
      await pag.esperar(100);
    }
    const r = await pag.evaluar(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const menu = (id) => [...document.querySelectorAll('#' + id + ' a')].map((a) => a.firstChild.textContent + ' ' + a.getAttribute('href'));
      // antes de entrar por la portada el showroom no mira la dirección
      for (let i = 0; location.hash !== '#recorrido' && i < 80; i++) {
        document.getElementById('enter').click();
        await w(250);
      }
      const cae = {};
      for (const h of ['unidades', 'cocheras', 'comparador', 'amenities', 'renders', 'proyecto', 'ubicacion', 'contacto']) {
        location.hash = h;
        await w(250);
        cae[h] = location.hash;
      }
      return { nav: menu('nav'), menu: menu('menuLinks'), cae };
    })()`);
    assert.deepEqual(r.nav, ['Edificio #edificio', 'Unidades #plantas-n1']);
    assert.deepEqual(r.menu, ['Recorrido aéreo #recorrido', 'Edificio #edificio', 'Unidades #plantas-n1']);
    assert.equal(r.cae.unidades, '#plantas-n1');
    assert.equal(r.cae.cocheras, '#plantas-ss');
    for (const h of ['comparador', 'amenities', 'renders', 'proyecto', 'ubicacion', 'contacto']) {
      assert.equal(r.cae[h], '#edificio', `#${h} no cae en Edificio`);
    }
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// La barra de cristal (scripts/showroom/e21-barra.html): la gota marca la
// sección activa y sólo se mueve al hacer click, no al pasar el mouse; y la
// franja, ahora invisible, no se queda con el puntero de la escena de atrás.
// ---------------------------------------------------------------------------
test('la barra del showroom: la gota se mueve con el click, no con el mouse', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/showroom/chana-i/', { esperaMs: 500 });
    for (let i = 0; i < 300 && !(await pag.evaluar(`!!(window.__show && document.querySelector('.e21-gota .e21-lente'))`)); i++) {
      await pag.esperar(100);
    }
    await pag.evaluar(`(async () => {
      for (let i = 0; location.hash !== '#recorrido' && i < 80; i++) {
        document.getElementById('enter').click();
        await new Promise((r) => setTimeout(r, 250));
      }
      location.hash = 'edificio';
    })()`);
    // debajo de qué link está la gota, una vez quieta
    const gota = () =>
      pag.evaluar(`(async () => {
        const l = document.querySelector('.e21-lente');
        await new Promise((r) => setTimeout(r, 250));
        await Promise.all(l.getAnimations().map((a) => a.finished.catch(() => {})));
        const x = l.getBoundingClientRect();
        const a = [...document.querySelectorAll('#nav a')].find((e) => {
          const r = e.getBoundingClientRect();
          return Math.abs(r.left - x.left) < 1 && Math.abs(r.width - x.width) < 1;
        });
        return a ? a.textContent : null;
      })()`);
    const mover = (x, y) => pag.enviar('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    // la portada termina de irse y la barra baja: recién ahí el mouse la toca
    for (let i = 0; i < 100 && !(await pag.evaluar(`!!document.elementFromPoint(720, 28)?.closest('#nav')`)); i++) {
      await pag.esperar(100);
    }
    assert.equal(await gota(), 'Edificio');
    const [x, y] = await pag.evaluar(`(() => {
      const r = document.querySelectorAll('#nav a')[1].getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    })()`);
    await mover(x, y);
    assert.equal(await gota(), 'Edificio', 'la gota se fue con el mouse sin que hubiera click');
    for (const type of ['mousePressed', 'mouseReleased']) {
      await pag.enviar('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
    for (let i = 0; i < 50 && (await pag.evaluar(`location.hash`)) !== '#plantas-n1'; i++) await pag.esperar(100);
    assert.equal(await gota(), 'Unidades', 'la gota no fue a la sección del click');
    const r = await pag.evaluar(`({
      actual: document.querySelector('#nav [aria-current]')?.textContent,
      vacio: !document.elementFromPoint(300, 28)?.closest('#topbar'),
      luz: innerWidth - document.querySelector('#lightSeg').getBoundingClientRect().right,
    })`);
    assert.equal(r.actual, 'Unidades');
    assert.equal(r.vacio, true, 'la barra, que ya no se ve, tapa la escena');
    assert.ok(r.luz < 30, `el botón de día y noche se fue de la esquina (${r.luz}px)`);
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});
