/*
 * Arma el showroom 3D DEL SITIO a partir del showroom completo.
 *
 *   node scripts/traer-showroom.mjs [carpeta site/ del showroom]
 *
 * El showroom completo (repo Chana-I-Showroom, vecino de éste) tiene diez
 * secciones y se manda por link a un interesado. El del sitio tiene dos:
 * Edificio y Unidades —que es la sección "Plantas" del completo, con otro
 * nombre—, además del vuelo de entrada. Este script copia lo que hace falta a
 * public/showroom/<slug>/, saca las otras secciones y pega los tres bloques
 * `e21:` del sitio (scripts/showroom/): la cabeza, la barra de cristal y el pie
 * que lo conecta con el marco.
 *
 * Se corre A MANO cuando cambia el showroom completo, y el resultado se
 * commitea; el build no lo toca. La copia publicada NO se edita a mano: lo que
 * se cambie ahí se pierde la próxima vez.
 *
 * ⚠ Cada reemplazo exige encontrar su texto UNA sola vez. Si el showroom
 * completo cambió justo ahí, el script corta con un error y no escribe nada:
 * hay que mirar qué cambió y ajustar el reemplazo.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SLUG = 'chana-i';
const ORIGEN = resolve(process.argv[2] ?? join(RAIZ, '../Chana-I-Showroom/site'));
const DESTINO = join(RAIZ, 'public/showroom', SLUG);
const bloque = (n) => readFileSync(join(RAIZ, 'scripts/showroom', n), 'utf8');

if (!existsSync(join(ORIGEN, 'index.html'))) {
  console.error(`No encuentro el showroom completo en ${ORIGEN}`);
  process.exit(1);
}

let h = readFileSync(join(ORIGEN, 'index.html'), 'utf8').replaceAll('\r\n', '\n');

const corto = (t) => JSON.stringify(t.length > 90 ? t.slice(0, 90) + '…' : t);
function unico(t) {
  const i = h.indexOf(t);
  if (i < 0) throw new Error(`No está: ${corto(t)}`);
  if (h.indexOf(t, i + 1) >= 0) throw new Error(`Está más de una vez: ${corto(t)}`);
  return i;
}
/** Cambia un texto exacto por otro. */
const cambiar = (de, a) => {
  const i = unico(de);
  h = h.slice(0, i) + a + h.slice(i + de.length);
};
/** Saca desde un texto hasta otro, que queda. */
const sacarEntre = (desde, hasta, pone = '') => {
  const i = unico(desde);
  const j = h.indexOf(hasta, i);
  if (j < 0) throw new Error(`No está el final: ${corto(hasta)}`);
  h = h.slice(0, i) + pone + h.slice(j);
};
/** Saca el renglón que empieza así (sin contar la sangría). */
const sacarRenglon = (t) => {
  const i = unico(t);
  const a = h.lastIndexOf('\n', i) + 1;
  h = h.slice(0, a) + h.slice(h.indexOf('\n', i) + 1);
};

/* ---------- los tres bloques del sitio ---------- */
const TITULO = '<title>Chaná I — Showroom</title>\n';
cambiar(TITULO, TITULO + bloque('e21-cabeza.html'));
sacarRenglon('<link rel="artifact-thumbnail"'); // la portada de claude.ai
if (!h.endsWith('</script>\n</body>\n</html>\n')) throw new Error('El final de index.html cambió');
h = h.slice(0, -'</body>\n</html>\n'.length) + '\n' + bloque('e21-barra.html') + bloque('e21-pie.html');

/* ---------- el HTML de las secciones que no van ---------- */
sacarRenglon('<div id="ubiCard"');
sacarRenglon('<main id="page">');
sacarEntre('<section id="viewer"', '<div id="lb">');

/* ---------- favoritas y comparador ---------- */
// Las favoritas sólo servían para filtrar en la sección Unidades de antes: sin
// ella la estrella no haría nada.
sacarEntre('const store = { get(k, d)', 'function toast(t, ms)');
sacarEntre('function toggleFav(id)', 'const tintMeshes = [];');
sacarRenglon('const inCmp = cmp.includes(u.id);');
cambiar(
  '<button class="star" data-fav="${u.id}" aria-pressed="${favs.has(u.id)}" title="Favorita">★</button>\n    <span class="st">',
  '\n    <span class="st">'
);
sacarRenglon('<div class="rowb" style="margin-bottom:8px"><button class="btn ${inCmp');
sacarRenglon("rootEl.querySelectorAll('[data-fav]')");
sacarRenglon("rootEl.querySelectorAll('[data-cmp]')");
sacarRenglon("rootEl.querySelectorAll('[data-etapa]')");

/* ---------- las páginas, los renders y la ubicación ---------- */
sacarEntre(
  '/* =====================================================================\n   6. PÁGINAS: Unidades',
  'function refreshUI() {'
);
sacarEntre(
  'function refreshUI() {',
  '/* =====================================================================\n   7. EDIFICIO',
  `function refreshUI() {
  if (route === 'unidad' && focusUnit) { const y = $('ficha').scrollTop; renderFicha(unitById[focusUnit]); $('ficha').scrollTop = y; }
  if (route === 'plantas') renderPlUnits();
}
const pad2 = (n) => String(n).padStart(2, '0');

`
);
cambiar('placeTags(); placeLabels();', 'placeTags();');
// El barrio lejano (cityfar.json y orto_out.webp, 0,5 MB) sólo se veía en Ubicación.
sacarRenglon('setTimeout(() => loadCityFar().catch(() => { }), 2500);');
sacarRenglon("if (route === 'renders') { if (e.key === 'ArrowRight')");
sacarRenglon("// celular, Ubicación: el edificio y su marcador");
sacarRenglon("else if (route === 'ubicacion' && isNarrow())");
sacarEntre("  if (r === 'ubicacion') {\n    if (cityFar.state", "}\naddEventListener('hashchange', applyRoute);");

/* ---------- el menú y las rutas ---------- */
// "Unidades" es la sección Plantas del completo. Por dentro la ruta se sigue
// llamando `plantas-…`: es la que usan las fichas, el selector y las flechas.
sacarEntre(
  "const NAV = [['edificio', 'Edificio']",
  'const VIEW3D =',
  `const NAV = [['edificio', 'Edificio'], ['plantas-n1', 'Unidades']];
$('nav').innerHTML = NAV.map(([h, t]) => \`<a href="#\${h}" data-r="\${h.split('-')[0]}">\${t}</a>\`).join('');
$('menuLinks').innerHTML = [['recorrido', 'Recorrido aéreo'], ...NAV].map(([h, t]) => \`<a href="#\${h}" data-r="\${h.split('-')[0]}"><span>\${t}</span><span style="color:#b9bcc2">›</span></a>\`).join('');
`
);
cambiar('unidad: 1, ubicacion: 1 };', 'unidad: 1 };');
sacarRenglon('let anchor = null;');
sacarRenglon("if (h === 'cocheras') { h = 'unidades'");
cambiar(
  "const legacy = { fachada: 'edificio', obra: 'edificio', galeria: 'renders', departamentos: 'plantas-n1' };",
  "const legacy = { departamentos: 'plantas-n1', unidades: 'plantas-n1', cocheras: 'plantas-ss' };   // las demás secciones del showroom completo caen en Edificio"
);
cambiar("if (!unitById[arg]) { location.replace('#unidades'); return; }", "if (!unitById[arg]) { location.replace('#plantas-n1'); return; }");
cambiar("else if (!VIEW3D[h] && !PAGE_ROUTES.includes(h) && h !== 'renders') {", 'else if (!VIEW3D[h]) {');
cambiar(" show('ubiCard', r === 'ubicacion');", '');
sacarRenglon('const isPage = PAGE_ROUTES.includes(r);');
sacarRenglon("$('page').classList.toggle('on', isPage);");
sacarRenglon('if (isPage) { renderPage();');
sacarRenglon('if (isPage && anchor) requestAnimationFrame');
sacarRenglon("if (r === 'renders') showRender(rIdx);");
cambiar(
  "plantas: 'Plantas', unidad: 'Unidad ' + arg, ubicacion: 'Ubicación', renders: 'Renders', unidades: 'Unidades', comparador: 'Comparador', amenities: 'Amenities', proyecto: 'Proyecto', contacto: 'Contacto' }",
  "plantas: 'Unidades', unidad: 'Unidad ' + arg }"
);
cambiar("maxD = r === 'ubicacion' ? 520 : 160;", 'maxD = 160;');

/* ---------- los botones y enlaces que nombraban o llevaban a otra sección ---------- */
cambiar('href="#plantas-n1">Ver plantas →</a>', 'href="#plantas-n1">Ver unidades →</a>');
cambiar(
  "all ? 'Ver plantas →' : `<div>Ver planta <span>",
  "all ? 'Ver unidades →' : `<div>${edFloor === 'SS' ? 'Ver planta' : 'Ver unidades'} <span>"
);
// Subsuelo: los dos renglones llevaban a Amenities y a la tabla de cocheras.
// La tabla pasa a estar ahí mismo, con la forma de la lista de unidades.
sacarEntre(
  '`<div class="eb" style="padding:4px 8px 6px">Subsuelo</div><a href="#amenities">',
  "\n  $('plUnits').querySelectorAll('a[data-u]')",
  '`<div class="eb" style="padding:4px 8px 6px">Cocheras <span>precio en pozo</span></div>` + GARAGES.map(g => `<div class="gr"><i class="dotT" style="background:#8e8a84"></i><b>${g.id}</b><span>${g.precio ? (g.med ? g.med + \' m\' : g.tipo.split(\' (\')[0]) : \'Accesible\'}</span><em>${g.precio ? fmtUSD(g.precio.pozo) : \'uso común\'}</em></div>`).join(\'\');'
);
cambiar(
  '  #plUnits a:hover,#plUnits a.on{',
  '  #plUnits .gr{display:flex;align-items:center;gap:9px;padding:8px;font-size:12.5px}#plUnits .gr b{font-weight:600;min-width:44px;white-space:nowrap}#plUnits .gr span{color:var(--ink2);flex:1}#plUnits .gr em{font-style:normal;font-variant-numeric:tabular-nums;white-space:nowrap}\n  #plUnits a:hover,#plUnits a.on{'
);

/* ---------- el modo de grabación (?demo) ---------- */
sacarEntre(
  '/* =====================================================================\n   MODO DEMO (?demo)',
  '</script>\n\n<!-- ═',
  'let DEMO = null;   // el modo de grabación es sólo del showroom completo\n'
);

/* ---------- que no haya quedado nada colgado ---------- */
for (const resto of [
  /#(amenities|comparador|renders|proyecto|ubicacion|contacto|cocheras|unidades)\b(?=["'`])/,
  /\b(PAGES|PAGE_ROUTES|RENDERS|showRender|toggleCmp|toggleFav|placeLabels|sitePin|renderPage|favs|etapaSeg)\b/,
]) {
  const m = resto.exec(h);
  if (m) throw new Error(`Quedó una referencia a algo que se sacó: ${corto(h.slice(m.index - 40, m.index + 50))}`);
}

/* ---------- los archivos ---------- */
const unidades = JSON.parse(readFileSync(join(ORIGEN, 'units.json'), 'utf8')).units;
const archivos = new Set([
  ...['city.json', 'citybin.json', 'chana.json', 'units.json', 'plants.json', 'orto_far.webp', 'orto_near.webp'],
  ...['a/env.json', 'a/n8ao.js', 'a/three'],
  ...readdirSync(join(ORIGEN, 'a/t')).map((f) => 'a/t/' + f),
  ...unidades.filter((u) => u.img).map((u) => `img/u/${u.img}.webp`),
  // las que el HTML nombra enteras (la portada, las de referencia de la ficha)
  ...[...h.matchAll(/img\/[\w./-]+\.(?:webp|jpg|png)/g)].map((m) => m[0]),
]);
// las plantas ilustradas se nombran a medias en PLAN_IMG: ['PB', 'pb2', 'Planta baja']
const plantas = /const PLAN_IMG = (\[\[.*?\]\]);/.exec(h);
if (!plantas) throw new Error('No encuentro PLAN_IMG');
for (const m of plantas[1].matchAll(/\['\w+', '(\w+)'/g)) archivos.add(`img/p/${m[1]}.webp`);

for (const f of archivos) if (!existsSync(join(ORIGEN, f))) throw new Error(`Falta en el showroom completo: ${f}`);

rmSync(DESTINO, { recursive: true, force: true });
for (const f of archivos) {
  mkdirSync(dirname(join(DESTINO, f)), { recursive: true });
  cpSync(join(ORIGEN, f), join(DESTINO, f), { recursive: true });
}
writeFileSync(join(DESTINO, 'index.html'), h);
console.log(`${SLUG}: ${archivos.size + 1} entradas, index.html de ${Math.round(h.length / 1024)} KB`);
