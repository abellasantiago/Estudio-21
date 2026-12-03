// Navbar del sitio + selector de maquetas. Cada página llama a montarMaqueta()
// con su número; el selector no es parte del diseño propuesto.

export const OPCIONES = [
  { n: 1, archivo: '1-celosia.html', nombre: 'Celosía' },
  { n: 2, archivo: '2-revelado.html', nombre: 'Del trazo a la obra' },
  { n: 3, archivo: '3-indice.html', nombre: 'Índice' },
  { n: 4, archivo: '4-mesa.html', nombre: 'Mesa de trabajo' },
  { n: 5, archivo: '5-umbral.html', nombre: 'Umbral' },
];

const LOGO = new URL('../../../src/assets/marca/banner_negro.png', import.meta.url).href;

export function montarMaqueta(n, { oscuro = false } = {}) {
  const i = OPCIONES.findIndex((o) => o.n === n);
  const ant = OPCIONES[(i - 1 + OPCIONES.length) % OPCIONES.length];
  const sig = OPCIONES[(i + 1) % OPCIONES.length];

  const nav = document.createElement('header');
  nav.className = 'mk-nav' + (oscuro ? ' on-dark' : '');
  nav.innerHTML = `
    <a href="#inicio" aria-label="Estudio 21 — inicio"><img class="mk-logo" src="${LOGO}" alt="Estudio 21 Arquitectos" width="111" height="32"></a>
    <ul class="mk-links">
      <li><a href="#inicio">Inicio</a></li>
      <li><a href="#nosotros">Nosotros</a></li>
      <li><a href="#inicio">Proyectos</a></li>
      <li><a href="#nosotros">Equipo</a></li>
      <li><a class="mk-contacto" href="#nosotros">Contacto</a></li>
    </ul>
    <button class="mk-burger" aria-label="Abrir menú"></button>`;
  document.body.prepend(nav);

  const sw = document.createElement('nav');
  sw.className = 'mk-switch';
  sw.setAttribute('aria-label', 'Maquetas del hero');
  sw.innerHTML = `
    <a class="mk-sw-flecha" href="${ant.archivo}" aria-label="Opción anterior: ${ant.nombre}">‹</a>
    <a class="mk-sw-actual" href="./" title="Ver todas las opciones"><b>Opción ${n}</b>${OPCIONES[i].nombre}</a>
    <a class="mk-sw-flecha" href="${sig.archivo}" aria-label="Opción siguiente: ${sig.nombre}">›</a>`;
  document.body.append(sw);

  return nav;
}

// "Quiénes somos" real, para ver cómo sale cada hero hacia la página.
export const SIGUIENTE = `
<section class="mk-next" id="nosotros">
  <div class="mk-next-in">
    <div class="mk-next-ph">AXONOMETRÍA (sin cambios)</div>
    <div>
      <span class="mk-eyebrow">Quiénes somos</span>
      <h2>Estudio 21</h2>
      <p>Estudio 21 es una desarrolladora inmobiliaria de Montevideo formada por arquitectos. Proyectamos, dirigimos y entregamos cada obra con equipo propio.</p>
      <p>Identificamos el terreno, definimos el proyecto, estructuramos el negocio y convocamos a los inversores que lo financian. También desarrollamos para terceros que cuentan con el inmueble y necesitan un equipo que lo lleve adelante. En ambos casos respondemos por el proyecto y por la obra.</p>
    </div>
  </div>
</section>`;
