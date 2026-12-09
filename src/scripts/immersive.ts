/**
 * Capa inmersiva de la home.
 *
 * Desde el hero nuevo (2026-12-09) este motor es chico: el hero tiene su
 * propio script (Hero.astro, con su lienzo WebGL) y acá queda
 *   · el paralaje de mouse/scroll de las capas `[data-depth]` (las marcas del
 *     fondo vivo, la retícula de Cómo operamos, el "21" de Contacto…);
 *   · el riel de progreso de la derecha.
 *
 * Las reglas de presupuesto de siempre (ver "Presupuesto de trabajo por frame"
 * en CLAUDE.md) siguen valiendo:
 *   · ZONAS: el fondo vivo es `position:fixed` y se deja de animar cuando la
 *     primera sección opaca (Equipo, `#estudio`) llega al tope;
 *   · ESCRIBIR SÓLO SI CAMBIÓ (`put`): tocar el DOM recalcula estilo aunque
 *     el valor sea el mismo;
 *   · GEOMETRÍA CACHEADA (`measure`): se mide al cargar, en resize y cuando
 *     cambia el alto del documento, nunca dentro del frame;
 *   · el loop se apaga solo cuando no queda nada que mover, y `kick()` lo
 *     despierta con el scroll o el mouse.
 */

type Parallax = {
  el: HTMLElement;
  depth: number;
  scroll: number;
  drift: number;
  phase: number;
  fixed: boolean;
  top: number;
  bottom: number;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function initImmersive(): void {
  const root = document.documentElement;
  if (!root.hasAttribute('data-immersive-page')) return;

  const opaque = document.getElementById('estudio');
  const bgEl = document.querySelector<HTMLElement>('.living-bg');
  const railFill = document.querySelector<HTMLElement>('[data-rail-fill]');

  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMq = window.matchMedia('(pointer: fine)');
  const wideMq = window.matchMedia('(min-width: 900px)');
  const capable = () => !reduceMq.matches && fineMq.matches && wideMq.matches;

  const MOUSE_RANGE = 26;
  const DRIFT_SPEED = 0.00016;
  const RAMP_MS = 1100;
  const MARGIN = 220;
  const IDLE_FRAMES = 8;

  let parallax: Parallax[] = [];
  let raf = 0;
  let running = false;
  let enabled = false;
  let mx = 0;
  let my = 0;
  let tmx = 0;
  let tmy = 0;
  let t0 = -1;

  const memo = new WeakMap<Element, Record<string, string>>();
  function put(el: HTMLElement | null, prop: string, val: string): boolean {
    if (!el) return false;
    let m = memo.get(el);
    if (!m) memo.set(el, (m = {}));
    if (m[prop] === val) return false;
    m[prop] = val;
    if (prop === 'transform') el.style.transform = val;
    else el.style.setProperty(prop, val);
    return true;
  }

  let opaqueTop = Number.POSITIVE_INFINITY;
  let maxScroll = 1;
  let geomDirty = true;

  function measure(): void {
    const y = window.scrollY;
    opaqueTop = opaque ? opaque.getBoundingClientRect().top + y : Number.POSITIVE_INFINITY;
    maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
    for (const p of parallax) {
      if (p.fixed) continue;
      const r = p.el.getBoundingClientRect();
      p.top = r.top + y;
      p.bottom = p.top + r.height;
    }
    geomDirty = false;
  }

  function paintRail(): void {
    if (!railFill) return;
    if (geomDirty) measure();
    put(railFill, 'transform', `scaleY(${clamp(window.scrollY / maxScroll, 0, 1).toFixed(4)})`);
  }

  function collect(): void {
    parallax = Array.from(document.querySelectorAll<HTMLElement>('[data-depth]')).map((el) => ({
      el,
      depth: parseFloat(el.dataset.depth || '0'),
      scroll: parseFloat(el.dataset.scroll || '0'),
      drift: parseFloat(el.dataset.drift || '0'),
      phase: Math.random() * Math.PI * 2,
      fixed: !!bgEl?.contains(el),
      top: 0,
      bottom: 0,
    }));
    geomDirty = true;
  }

  function onMouse(e: MouseEvent): void {
    tmx = (e.clientX / window.innerWidth) * 2 - 1;
    tmy = (e.clientY / window.innerHeight) * 2 - 1;
    kick();
  }

  function kick(): void {
    if (!enabled || running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }

  let idle = 0;


  function frame(now: number): void {
    if (!running) return;
    if (!document.hidden) {
      if (geomDirty) measure();
      if (t0 < 0) t0 = now;
      const r = clamp((now - t0) / RAMP_MS, 0, 1);
      const ramp = r * r * (3 - 2 * r);
      const scrollY = window.scrollY;
      const vh = window.innerHeight;

      const chasing = Math.abs(mx - tmx) > 0.0005 || Math.abs(my - tmy) > 0.0005;
      if (chasing) {
        mx = lerp(mx, tmx, 0.06);
        my = lerp(my, tmy, 0.06);
      } else {
        mx = tmx;
        my = tmy;
      }

      const bgLive = scrollY < opaqueTop;
      let wrote = false;
      let drifting = false;

      for (const p of parallax) {
        const live = p.fixed
          ? bgLive
          : p.bottom > scrollY - MARGIN && p.top < scrollY + vh + MARGIN;
        if (!live) continue;
        if (p.drift) drifting = true;
        const drift = p.drift ? Math.sin(now * DRIFT_SPEED + p.phase) * p.drift * ramp : 0;
        const tx = mx * p.depth * MOUSE_RANGE + drift * 0.6;
        const ty = my * p.depth * MOUSE_RANGE + scrollY * p.scroll + drift;
        wrote =
          put(p.el, 'transform', `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`) || wrote;
      }


      if (drifting || chasing || wrote) idle = 0;
      else if (++idle > IDLE_FRAMES) {
        running = false;
        return;
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function enable(): void {
    if (enabled) return;
    enabled = true;
    root.classList.add('is-immersive');
    collect();
    t0 = -1;
    idle = 0;

    window.addEventListener('mousemove', onMouse, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    running = true;
    raf = requestAnimationFrame(frame);
    paintRail();
  }

  function disable(): void {
    if (!enabled) return;
    enabled = false;
    running = false;
    cancelAnimationFrame(raf);
    window.removeEventListener('mousemove', onMouse);
    window.removeEventListener('scroll', onScroll);
    root.classList.remove('is-immersive');
    for (const p of parallax) {
      p.el.style.transform = '';
      memo.delete(p.el);
    }
    if (railFill) {
      railFill.style.transform = '';
      memo.delete(railFill);
    }
    mx = my = tmx = tmy = 0;
  }

  function onScroll(): void {
    paintRail();
    kick();
  }

  function evaluate(): void {
    if (capable()) enable();
    else disable();
  }

  evaluate();
  [reduceMq, fineMq, wideMq].forEach((mq) => mq.addEventListener?.('change', evaluate));
  window.addEventListener(
    'resize',
    () => {
      evaluate();
      if (enabled) {
        collect();
        kick();
      }
    },
    { passive: true },
  );
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      geomDirty = true;
      kick();
    }).observe(document.body);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) kick();
  });
}
