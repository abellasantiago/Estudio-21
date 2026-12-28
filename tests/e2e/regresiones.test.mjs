/*
 * Regresiones de la auditoría del 2026-12-03. Cada prueba reproduce un fallo
 * que se confirmó en Chrome antes de corregirlo; si alguna vuelve a fallar,
 * el comentario dice qué se rompió.
 *
 * Necesita `npm run preview` (o E21_URL). Sin servidor, se saltea.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarChrome } from './cdp.mjs';

const BASE = (process.env.E21_URL ?? 'http://localhost:4321').replace(/\/$/, '');
const servidor = await fetch(BASE + '/').then((r) => r.ok, () => false);
const saltear = !servidor && 'sin servidor (npm run preview)';

/** Chrome con el preloader ya "visto" (no hace falta esperarlo en cada prueba). */
async function pagina(ancho = 1440, alto = 900, scriptInicial = '') {
  const pag = await lanzarChrome({ ancho, alto });
  await pag.enviar('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });
  await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
    source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}\n${scriptInicial}`,
  });
  return pag;
}

// ---------------------------------------------------------------------------
// Galería: lo que se toca mientras la miniatura viaja al visor (o vuelve) no
// se puede perder. Antes, `open()` y `close()` salían sin hacer nada si había
// una view transition corriendo (~600 ms): un Escape apenas abierto dejaba el
// visor abierto, y un click en otra miniatura apenas cerrado no abría nada.
// ---------------------------------------------------------------------------
test('galería: Escape durante la apertura cierra el visor', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/proyectos/villa-platero/', { esperaMs: 800 });
    const r = await pag.evaluar(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const lb = document.getElementById('galLbox');
      const items = [...document.querySelectorAll('.gal-item')];
      items[0].scrollIntoView({ block: 'center', behavior: 'instant' }); await w(300);
      items[1].click(); await w(400);
      const abiertoAntes = !lb.hidden;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await w(1800);
      return { abiertoAntes, cerradoDespues: lb.hidden, scrollBloqueado: document.documentElement.classList.contains('gal-open') };
    })()`);
    assert.equal(r.abiertoAntes, true, 'el visor tendría que estar abriéndose');
    assert.equal(r.cerradoDespues, true, 'el Escape se perdió: el visor sigue abierto');
    assert.equal(r.scrollBloqueado, false, 'quedó bloqueado el scroll de la página');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

test('galería: un click en otra miniatura durante el cierre la abre', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/proyectos/villa-platero/', { esperaMs: 800 });
    const r = await pag.evaluar(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      const lb = document.getElementById('galLbox');
      const items = [...document.querySelectorAll('.gal-item')];
      items[0].scrollIntoView({ block: 'center', behavior: 'instant' }); await w(300);
      items[2].click(); await w(1500);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await w(150);
      items[3].click(); await w(1800);
      return { abierto: !lb.hidden, foto: lb.querySelector('[data-gal-i]').textContent };
    })()`);
    assert.deepEqual(r, { abierto: true, foto: '04' });
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Menú móvil abierto + visor de la galería (revisión final, 2026-12-03). El
// menú no tiene velo, así que con él abierto se puede tocar una miniatura y
// abrir el visor encima. El Escape del menú (escuchado en captura) se quedaba
// con la tecla: cerraba el menú que estaba DEBAJO del visor y mandaba el foco
// a la hamburguesa, fuera del diálogo; hacía falta un segundo Escape.
// ---------------------------------------------------------------------------
test('menú móvil abierto: Escape cierra primero el visor de la galería', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina(390, 844);
  const escape = async () => {
    for (const type of ['keyDown', 'keyUp'])
      await pag.enviar('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  };
  try {
    await pag.ir(BASE + '/proyectos/sushi-wok/', { esperaMs: 800 });
    await pag.evaluar(`(async () => {
      const w = (ms) => new Promise((r) => setTimeout(r, ms));
      document.getElementById('burger').click(); await w(500);
      const items = [...document.querySelectorAll('.gal-item')];
      items[0].scrollIntoView({ block: 'center', behavior: 'instant' }); await w(300);
      items[0].click(); await w(1500);
    })()`);
    await escape();
    await pag.esperar(1500);
    const r = await pag.evaluar(`({
      visorCerrado: document.getElementById('galLbox').hidden,
      menuAbierto: document.body.classList.contains('menu-open'),
    })`);
    assert.deepEqual(r, { visorCerrado: true, menuAbierto: true }, 'el primer Escape tiene que cerrar el visor, no el menú de abajo');
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Formulario de Contacto con servicio configurado (`formEndpoint`). Se simula
// poniéndole `data-endpoint` al <form> antes de que corra su script, y se
// interceptan los POST con el dominio Fetch de CDP.
// ---------------------------------------------------------------------------
const ENDPOINT = 'https://formularios.invalid/f/prueba';
const conEndpoint = `new MutationObserver((m, o) => { const f = document.getElementById('formContacto');
  if (f) { f.dataset.endpoint = '${ENDPOINT}'; o.disconnect(); } }).observe(document, { childList: true, subtree: true });`;

test('formulario: si el servicio no contesta, avisa y deja reintentar', { skip: saltear, timeout: 60000 }, async () => {
  // Antes: "Enviando…" y el botón deshabilitado para siempre. El tope del
  // componente es de 12 s; la prueba mira a los 15.
  const pag = await pagina(1440, 900, conEndpoint);
  try {
    await pag.enviar('Fetch.enable', { patterns: [{ urlPattern: ENDPOINT + '*' }] });
    pag.on('Fetch.requestPaused', () => {}); // nunca contesta
    await pag.ir(BASE + '/#contacto', { esperaMs: 800 });
    const r = await pag.evaluar(`(async () => {
      const f = document.getElementById('formContacto');
      f.querySelector('#cf-nombre').value = 'Ana Pérez';
      f.querySelector('#cf-mail').value = 'ana@example.com';
      f.querySelector('button[type=submit]').click();
      await new Promise((r) => setTimeout(r, 15000));
      return { estado: document.getElementById('cfEstado').textContent,
        deshabilitado: f.querySelector('button[type=submit]').disabled,
        error: document.getElementById('cfEstado').classList.contains('es-error') };
    })()`);
    assert.equal(r.deshabilitado, false, 'el botón quedó deshabilitado');
    assert.equal(r.error, true);
    assert.match(r.estado, /No pudimos enviarlo/);
  } finally {
    await pag.cerrarChrome();
  }
});

test('formulario: envío correcto y error del servicio', { skip: saltear, timeout: 60000 }, async () => {
  for (const [codigo, esperado, enviado] of [
    [200, /^Listo, Ana\./, true],
    [500, /No pudimos enviarlo/, false],
  ]) {
    const pag = await pagina(1440, 900, conEndpoint);
    try {
      await pag.enviar('Fetch.enable', { patterns: [{ urlPattern: ENDPOINT + '*' }] });
      pag.on('Fetch.requestPaused', (p) =>
        pag.enviar('Fetch.fulfillRequest', {
          requestId: p.requestId,
          responseCode: codigo,
          responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'application/json' }],
          body: Buffer.from('{"ok":true}').toString('base64'),
        }),
      );
      await pag.ir(BASE + '/#contacto', { esperaMs: 800 });
      const r = await pag.evaluar(`(async () => {
        const f = document.getElementById('formContacto');
        f.querySelector('#cf-nombre').value = 'Ana Pérez';
        f.querySelector('#cf-mail').value = 'ana@example.com';
        f.querySelector('button[type=submit]').click();
        await new Promise((r) => setTimeout(r, 1200));
        return { estado: document.getElementById('cfEstado').textContent, enviado: f.classList.contains('es-enviado'),
          deshabilitado: f.querySelector('button[type=submit]').disabled };
      })()`);
      assert.match(r.estado, esperado);
      assert.equal(r.enviado, enviado);
      assert.equal(r.deshabilitado, enviado, 'tras un error el botón tiene que volver a habilitarse');
    } finally {
      await pag.cerrarChrome();
    }
  }
});

test('formulario: el mail sale a nombre de quien escribe', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina(1440, 900, conEndpoint);
  try {
    await pag.enviar('Fetch.enable', { patterns: [{ urlPattern: ENDPOINT + '*' }] });
    let cuerpo = '';
    pag.on('Fetch.requestPaused', (p) => {
      cuerpo = p.request.postData ?? '';
      pag.enviar('Fetch.fulfillRequest', {
        requestId: p.requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }],
        body: Buffer.from('{"success":true}').toString('base64'),
      });
    });
    await pag.ir(BASE + '/#contacto', { esperaMs: 800 });
    await pag.evaluar(`(async () => {
      const f = document.getElementById('formContacto');
      f.querySelector('#cf-nombre').value = 'Ana Perez';
      f.querySelector('#cf-mail').value = 'ana@example.com';
      f.querySelector('#cf-i0').checked = true;
      f.querySelector('button[type=submit]').click();
      await new Promise((r) => setTimeout(r, 1200));
    })()`);
    // El cuerpo es multipart: cada campo es `name="x"`, línea vacía y valor.
    const campos = Object.fromEntries(
      [...cuerpo.matchAll(/name="([^"]+)"\r\n\r\n([^\r]*)/g)].map((m) => [m[1], m[2]]),
    );
    // Web3Forms decodifica mal los nombres de campo con tildes.
    assert.deepEqual(Object.keys(campos).filter((k) => /[^\x20-\x7e]/.test(k)), []);
    assert.equal(campos.from_name, 'Ana Perez');
    assert.equal(campos.subject, 'Consulta por invertir');
    assert.equal(campos.email, 'ana@example.com');
    assert.match(campos.access_key, /^[0-9a-f-]{36}$/);
    assert.ok(!('botcheck' in campos), 'la casilla trampa no tiene que viajar sin marcar');
  } finally {
    await pag.cerrarChrome();
  }
});

test('formulario: un nombre de puros espacios no pasa la validación', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await pagina();
  try {
    await pag.ir(BASE + '/#contacto', { esperaMs: 800 });
    const r = await pag.evaluar(`(() => {
      const f = document.getElementById('formContacto');
      f.querySelector('#cf-mail').value = 'ana@example.com';
      const n = f.querySelector('#cf-nombre');
      n.value = '    '; const blanco = f.checkValidity();
      n.value = '  Ana  '; const conEspacios = f.checkValidity();
      n.value = 'María José'; const compuesto = f.checkValidity();
      return { blanco, conEspacios, compuesto };
    })()`);
    assert.deepEqual(r, { blanco: false, conEspacios: true, compuesto: true });
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Preloader en una pestaña abierta en segundo plano: pasados 8 s el
// salvavidas lo oculta, y al traerla al frente el módulo igual "dibujaba" el
// plano invisible y recién ~3 s después avisaba que el hero estaba listo (el
// wireframe aparecía tarde, sin nada que mirar en el medio).
// ---------------------------------------------------------------------------
test('preloader: pestaña abierta en segundo plano → hero listo al traerla al frente', { skip: saltear, timeout: 60000 }, async () => {
  const pag = await lanzarChrome({ ancho: 1440, alto: 900 });
  try {
    await pag.enviar('Page.addScriptToEvaluateOnNewDocument', {
      source: `window.__oculta = true;
        Object.defineProperty(Document.prototype, 'hidden', { get() { return window.__oculta; }, configurable: true });
        Object.defineProperty(Document.prototype, 'visibilityState', { get() { return window.__oculta ? 'hidden' : 'visible'; }, configurable: true });
        document.addEventListener('e21:hero-ready', () => { window.__listo = performance.now(); });`,
    });
    await pag.ir(BASE + '/', { esperaMs: 9000 });
    const antes = await pag.evaluar(`({ lock: document.documentElement.classList.contains('pl-lock'), listo: window.__listo ?? null })`);
    assert.deepEqual(antes, { lock: false, listo: null });
    await pag.evaluar(`window.__oculta = false; window.__visible = performance.now(); document.dispatchEvent(new Event('visibilitychange'))`);
    await pag.esperar(2000);
    const ms = await pag.evaluar(`window.__listo ? Math.round(window.__listo - window.__visible) : null`);
    assert.ok(ms !== null && ms < 300, `el hero quedó listo ${ms} ms después de hacerse visible`);
    assert.deepEqual(pag.errores, []);
  } finally {
    await pag.cerrarChrome();
  }
});

// ---------------------------------------------------------------------------
// Ancho del documento en pantallas TÁCTILES (auditoría de diseño, 2026-12-03).
// El submenú de Proyectos sólo se volteaba hacia la izquierda con mouse; en una
// tablet quedaba posicionado fuera de pantalla, y aunque estuviera oculto un
// navegador táctil ensanchaba el viewport para incluirlo: en 768, 844 y 1024
// toda página medía ~140px de más (y el botón de WhatsApp quedaba afuera). En
// 320 la banda de cifras se pasaba 13px. Con mouse no se ve: por eso esta
// prueba emula touch + `mobile: true`.
// ---------------------------------------------------------------------------
test('touch: ninguna página es más ancha que la pantalla', { skip: saltear, timeout: 120000 }, async () => {
  const problemas = [];
  for (const [ancho, alto] of [[320, 568], [768, 1024], [844, 390], [1024, 768]]) {
    const pag = await lanzarChrome({ ancho, alto });
    try {
      await pag.enviar('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: true });
      await pag.enviar('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await pag.enviar('Page.addScriptToEvaluateOnNewDocument', { source: `try { sessionStorage.setItem('e21-preloaded', '1'); } catch (e) {}` });
      for (const ruta of ['/', '/proyectos/villa-platero/']) {
        await pag.ir(BASE + ruta, { esperaMs: 1200 });
        const sw = await pag.evaluar('document.documentElement.scrollWidth');
        if (sw > ancho) problemas.push(`${ancho}×${alto} ${ruta}: el documento mide ${sw}px`);
      }
    } finally {
      await pag.cerrarChrome();
    }
  }
  assert.deepEqual(problemas, []);
});
