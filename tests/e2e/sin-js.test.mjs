/*
 * Mejora progresiva: sin JavaScript el sitio tiene que leerse entero.
 *
 * Es lo que promete CLAUDE.md ("sin JS queda estático y legible", "el
 * formulario sin JS se manda igual") y lo que cubre a quien navega con JS
 * bloqueado o a quien le falla la descarga del bundle. Se carga la home y una
 * ficha con la ejecución de scripts apagada y se busca texto visible que haya
 * quedado invisible (opacidad 0 heredada) — p. ej. un `.reveal` que espera a
 * un IntersectionObserver que nunca corre.
 *
 * Necesita `npm run preview` (o E21_URL). Sin servidor, se saltea.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lanzarChrome } from './cdp.mjs';

const BASE = (process.env.E21_URL ?? 'http://localhost:4321').replace(/\/$/, '');
const servidor = await fetch(BASE + '/').then((r) => r.ok, () => false);

const INVISIBLES = `(() => {
  const ocultos = [];
  const opacidad = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  for (const el of document.querySelectorAll('h1,h2,h3,p,label,legend,button,a,dt,dd,li,form')) {
    if (el.closest('[aria-hidden="true"],[hidden],noscript,.sr-only,.cf-trampa')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !el.textContent.trim()) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    if (opacidad(el) < 0.05) ocultos.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + ' «' + el.textContent.trim().slice(0, 40) + '»');
  }
  return ocultos;
})()`;

for (const ruta of ['/', '/proyectos/villa-platero/', '/404.html']) {
  test(`sin JS no queda texto invisible — ${ruta}`, { skip: !servidor && 'sin servidor (npm run preview)' }, async () => {
    const pag = await lanzarChrome({ ancho: 1440, alto: 900 });
    try {
      await pag.enviar('Emulation.setScriptExecutionDisabled', { value: true });
      await pag.ir(BASE + ruta, { esperaMs: 800 });
      assert.deepEqual(await pag.evaluar(INVISIBLES), []);
    } finally {
      await pag.cerrarChrome();
    }
  });
}

test('sin JS el formulario de Contacto se puede usar', { skip: !servidor && 'sin servidor (npm run preview)' }, async () => {
  const pag = await lanzarChrome({ ancho: 1440, alto: 900 });
  try {
    await pag.enviar('Emulation.setScriptExecutionDisabled', { value: true });
    await pag.ir(BASE + '/#contacto', { esperaMs: 800 });
    const f = await pag.evaluar(`(() => { const f = document.getElementById('formContacto');
      let o = 1; for (let e = f; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
      return { opacidad: o, action: f.getAttribute('action'), metodo: f.method }; })()`);
    assert.ok(f.opacidad > 0.95, `el formulario se ve con opacidad ${f.opacidad}`);
    assert.match(f.action, /^(mailto:|https:)/);
    // los filtros de proyectos los maneja el script: sin JS no se ofrecen
    const filtros = await pag.evaluar(`document.getElementById('prFilters').getBoundingClientRect().height`);
    assert.equal(filtros, 0, 'sin JS se muestran filtros que no hacen nada');
  } finally {
    await pag.cerrarChrome();
  }
});
