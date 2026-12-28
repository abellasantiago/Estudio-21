/**
 * Hero "Índice" de la home (Hero.astro + hero.css).
 *
 * Tres piezas:
 *   1. EL ÍNDICE. Pasar por un nombre (o enfocarlo) activa esa obra; quieto,
 *      avanza solo. El reloj del avance es la animación CSS de la barra del
 *      número activo (`hx-avance`): en su `animationend` se pasa a la
 *      siguiente. Así pausar es pausar una animación (`.is-pausa`) y no hay un
 *      temporizador que se desincronice de lo que se ve.
 *      Con el DEDO no hay "pasar por encima": el primer toque sobre una obra
 *      la elige (cambia la foto) y el segundo entra a su ficha.
 *   2. EL LIENZO. Un WebGL de un solo triángulo que pinta la foto activa con
 *      `cover` (y el foco de `portadaFoco`, el mismo que usan las cards), y
 *      hace el pase entre dos fotos con un borde de ruido que entra desde la
 *      derecha, un leve corrimiento de color en el borde, el acercamiento
 *      lento y un lente líquido que sigue al cursor y crece con su velocidad.
 *      Las texturas son los mismos <img> de las <picture>: no se baja nada dos
 *      veces. Sin WebGL, o con menos movimiento, las <picture> se funden con
 *      CSS y no falta nada.
 *   3. EL CURSOR sobre el hero: la luz que lo sigue, el "21" que se inclina
 *      hacia él con el brillo corriéndose por la cara y su eco separándose, y
 *      el paralaje de salida al bajar.
 *
 * Presupuesto: un solo rAF, que corre sólo con el hero a la vista y la
 * pestaña visible; las escrituras al DOM pasan por `put` (sólo si cambió) y
 * van a hojas o a elementos con pocos hijos — ningún custom property heredado
 * en un contenedor (ver "Presupuesto de trabajo por frame" en CLAUDE.md).
 */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const pad = (n: number) => String(n).padStart(2, '0');
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;

const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D t0,t1;
uniform vec2 res,s0,s1,f0,f1,m;
uniform float p,z0,z1,time,vel,sc,la,has1;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 q){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n(q);q*=2.03;a*=.5;}return r;}
vec2 cover(vec2 uv,vec2 img,vec2 foco,float z,out float m){
  float rs=res.x/res.y,ri=img.x/img.y;
  vec2 k=rs<ri?vec2(rs/ri,1.):vec2(1.,ri/rs);
  k/=z;
  vec2 o=(1.-k)*foco;
  if(k.x>1.)o.x=1.-k.x;
  if(k.y>1.)o.y=(1.-k.y)*.5;
  vec2 t=uv*k+o;
  m=1.;
  if(k.x>1.)m*=smoothstep(0.,.17,t.x);
  if(k.y>1.)m*=smoothstep(0.,.05,t.y)*smoothstep(1.,.95,t.y);
  return t;
}
void main(){
  vec2 uv=v;
  vec2 asp=vec2(res.x/res.y,1.);
  vec2 par=(m-.5)*.016*la;
  vec2 d=(uv-m)*asp;float r=length(d);
  float lens=smoothstep(.36,0.,r)*la;
  vec2 dir=d/(r+1e-4);
  float onda=sin(r*30.-time*2.6)*.5+.5;
  vec2 desp=-dir/asp*lens*lens*(.010+vel*.09)+dir/asp*lens*onda*vel*.018;
  vec2 q=uv+desp-par;
  float nz=fbm(uv*vec2(2.2,3.)+vec2(time*.035,0.));
  float f=.6*(1.-uv.x)+.4*nz;
  float e=p*1.32-.16;
  float mk=smoothstep(f-.16,f+.16,e)*has1;
  float borde=mk*(1.-mk)*4.;
  float m0,m1;
  vec2 a=cover(q+vec2((.07*borde+.05*mk)*(nz-.25),0.),s0,f0,z0,m0);
  vec2 b=cover(q-vec2(.09*(1.-mk)*nz,0.),s1,f1,z1,m1);
  float ca=borde*.010+lens*vel*.025;
  vec3 fondo=vec3(.055,.051,.047);
  vec3 c0=vec3(texture2D(t0,a+vec2(ca,0.)).r,texture2D(t0,a).g,texture2D(t0,a-vec2(ca,0.)).b);
  c0=mix(fondo,c0,m0);
  vec3 c=c0;
  if(has1>.5){
    vec3 c1=vec3(texture2D(t1,b+vec2(ca,0.)).r,texture2D(t1,b).g,texture2D(t1,b-vec2(ca,0.)).b);
    c=mix(c0,mix(fondo,c1,m1),mk);
  }
  c+=vec3(.55,.82,.77)*borde*.06;
  c*=1.-sc*.6;
  c+=lens*.022;
  gl_FragColor=vec4(c,1.);
}`;

type Lienzo = {
  ir: (i: number) => void;
  pintar: (now: number, mouse: { x: number; y: number }, vel: number, la: number, sc: number) => void;
  medir: () => void;
  vivo: () => boolean;
};

/** El lienzo WebGL. Devuelve null si no hay WebGL o si el programa no compila. */
function crearLienzo(
  canvas: HTMLCanvasElement,
  imgs: HTMLImageElement[],
  alPrimerCuadro: () => void,
): Lienzo | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    }) as WebGLRenderingContext | null;
  } catch (e) {
    gl = null;
  }
  if (!gl) return null;
  const g = gl;

  const sh = (tipo: number, src: string) => {
    const s = g.createShader(tipo)!;
    g.shaderSource(s, src);
    g.compileShader(s);
    return g.getShaderParameter(s, g.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(g.VERTEX_SHADER, VERT);
  const fs = sh(g.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = g.createProgram()!;
  g.attachShader(prog, vs);
  g.attachShader(prog, fs);
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) return null;
  g.useProgram(prog);

  // un solo triángulo que cubre la pantalla
  const buf = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, buf);
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const loc = g.getAttribLocation(prog, 'p');
  g.enableVertexAttribArray(loc);
  g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);

  const U: Record<string, WebGLUniformLocation | null> = {};
  for (const n of ['t0', 't1', 'res', 's0', 's1', 'f0', 'f1', 'm', 'p', 'z0', 'z1', 'time', 'vel', 'sc', 'la', 'has1'])
    U[n] = g.getUniformLocation(prog, n);
  g.uniform1i(U.t0, 0);
  g.uniform1i(U.t1, 1);

  // el foco de cada foto, igual que su `object-position` (y en GL la y crece
  // hacia arriba: se da vuelta)
  const focos = imgs.map((img) => {
    const [x = '50%', y = '50%'] = (img.dataset.foco || '50% 50%').split(/\s+/);
    return [parseFloat(x) / 100, 1 - parseFloat(y) / 100] as [number, number];
  });
  // cuánto se aleja cada foto (`data-alejar`, ver DESTACADOS en Hero.astro):
  // multiplica el acercamiento de siempre. Sólo puede bajar de "cover" cuando
  // la caja es más ancha que la foto (una vertical en el escritorio): ahí lo
  // que sobra queda a la izquierda, fundido contra el fondo y bajo el velo.
  // Si la caja es más angosta (el teléfono, o una apaisada), el piso es 1:
  // alejar ahí dejaría franjas arriba y abajo.
  const alejar = imgs.map((img) => parseFloat(img.dataset.alejar || '1') || 1);

  const tex: (WebGLTexture | null)[] = imgs.map(() => null);
  const tam: [number, number][] = imgs.map(() => [1, 1]);
  const desde: number[] = imgs.map(() => 0);

  let cur = 0;
  let sig = -1;
  let p = 0;
  let t0anim = 0;
  let pendiente = -1;
  let primero = false;
  let perdido = false;
  const DUR = 1500;

  // Antes de subir una foto a la GPU se DECODIFICA aparte (`decode()`, fuera
  // del hilo principal): `texImage2D` con una imagen sin decodificar la
  // decodifica ahí mismo, de una y en el hilo principal — con un AVIF de
  // 2000px eso eran cientos de milisegundos de teléfono trabado.
  const decodificando: boolean[] = imgs.map(() => false);
  function subir(i: number): void {
    const img = imgs[i];
    if (!img || !img.complete || !img.naturalWidth || perdido || decodificando[i]) return;
    decodificando[i] = true;
    const listo = () => {
      decodificando[i] = false;
      subirYa(i);
    };
    if (img.decode) img.decode().then(listo, listo);
    else listo();
  }
  function subirYa(i: number): void {
    const img = imgs[i];
    if (!img || !img.complete || !img.naturalWidth || perdido) return;
    if (!tex[i]) tex[i] = g.createTexture();
    g.activeTexture(g.TEXTURE2);
    g.bindTexture(g.TEXTURE_2D, tex[i]);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    try {
      g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, img);
    } catch (e) {
      tex[i] = null;
      return;
    }
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    tam[i] = [img.naturalWidth, img.naturalHeight];
    if (pendiente === i) {
      pendiente = -1;
      ir(i);
    }
  }
  imgs.forEach((img, i) => {
    img.addEventListener('load', () => subir(i));
    subir(i);
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    perdido = true;
  });

  function medir(): void {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    g.viewport(0, 0, w, h);
  }
  medir();

  function ir(i: number): void {
    if (i === (sig >= 0 ? sig : cur)) return;
    if (!tex[i]) {
      pendiente = i;
      return;
    }
    // en medio de un pase: se sigue desde la foto que más se ve
    if (sig >= 0) {
      if (p > 0.5) cur = sig;
    }
    sig = i;
    p = 0;
    t0anim = performance.now();
    desde[i] = t0anim;
  }

  const zoom = (i: number, now: number) => {
    const z = (1.05 + 0.07 * (1 - Math.exp(-(now - desde[i]!) / 14000))) * alejar[i]!;
    const cabe = canvas.width / canvas.height > tam[i]![0] / tam[i]![1];
    return cabe ? z : Math.max(1, z);
  };

  function pintar(now: number, mouse: { x: number; y: number }, vel: number, la: number, sc: number): void {
    if (perdido || !tex[cur]) return;
    if (sig >= 0) {
      p = clamp((now - t0anim) / DUR, 0, 1);
      if (p >= 1) {
        cur = sig;
        sig = -1;
        p = 0;
      }
    }
    const pe = easeInOut(p);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, tex[cur]);
    g.uniform2f(U.s0, tam[cur]![0], tam[cur]![1]);
    g.uniform2f(U.f0, focos[cur]![0], focos[cur]![1]);
    g.uniform1f(U.z0, zoom(cur, now));
    if (sig >= 0 && tex[sig]) {
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_2D, tex[sig]);
      g.uniform2f(U.s1, tam[sig]![0], tam[sig]![1]);
      g.uniform2f(U.f1, focos[sig]![0], focos[sig]![1]);
      // la que entra llega desde más cerca y se asienta
      g.uniform1f(U.z1, zoom(sig, now) + 0.12 * (1 - pe));
      g.uniform1f(U.has1, 1);
    } else {
      g.uniform1f(U.has1, 0);
    }
    g.uniform2f(U.res, canvas.width, canvas.height);
    g.uniform2f(U.m, mouse.x, mouse.y);
    g.uniform1f(U.p, pe);
    g.uniform1f(U.time, now / 1000);
    g.uniform1f(U.vel, vel);
    g.uniform1f(U.la, la);
    g.uniform1f(U.sc, sc);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (!primero) {
      primero = true;
      alPrimerCuadro();
    }
  }

  return { ir, pintar, medir, vivo: () => !perdido };
}

export function initHero(): void {
  const hx = document.querySelector<HTMLElement>('[data-hx]');
  if (!hx) return;
  const items = Array.from(hx.querySelectorAll<HTMLAnchorElement>('.hx-item'));
  const fotos = Array.from(hx.querySelectorAll<HTMLElement>('.hx-foto'));
  const imgs = fotos.map((f) => f.querySelector('img')).filter((x): x is HTMLImageElement => !!x);
  const ver = hx.querySelector<HTMLAnchorElement>('[data-hx-ver]');
  const cuenta = hx.querySelector<HTMLElement>('[data-hx-cuenta]');
  const indice = hx.querySelector<HTMLElement>('[data-hx-indice]');
  const canvas = hx.querySelector<HTMLCanvasElement>('[data-hx-gl]');
  const luz = hx.querySelector<HTMLElement>('[data-hx-luz]');
  const d21 = hx.querySelector<HTMLElement>('[data-hx-21]');
  const eco = hx.querySelector<HTMLElement>('[data-hx-eco]');
  const cara = hx.querySelector<HTMLElement>('[data-hx-cara]');
  const idEl = hx.querySelector<HTMLElement>('[data-hx-id]');
  const N = items.length;
  if (!N) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fino = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let act = 0;

  /* ---------- las fotos, de a una ----------
     Al cargar baja sólo la primera (Hero.astro); la que sigue se pide al
     entrar y, cada vez que cambia la obra, la siguiente a ésa: siempre hay
     una esperando, y en un teléfono nunca bajan las siete. Con mouse se
     puede saltar a cualquier obra pasando por el índice, así que ahí el resto
     baja también, pero DE A UNA y con el navegador libre: cada foto espera a
     que termine la anterior. */
  const pedidas = fotos.map((f) => f.classList.contains('is-pedida'));
  function pedir(i: number): void {
    i = ((i % N) + N) % N;
    if (pedidas[i]) return;
    pedidas[i] = true;
    fotos[i]!.classList.add('is-pedida');
    const img = imgs[i];
    if (img) img.loading = 'eager';
  }
  const ocioso = (fn: () => void) =>
    'requestIdleCallback' in window ? window.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 300);
  function precargarResto(): void {
    const i = pedidas.indexOf(false);
    if (i < 0) return;
    // espera a que la última pedida haya llegado (o fallado) antes de seguir
    const enCurso = imgs.find((img, k) => pedidas[k] && !img.complete);
    if (enCurso) {
      const seguir = () => precargarResto();
      enCurso.addEventListener('load', seguir, { once: true });
      enCurso.addEventListener('error', seguir, { once: true });
      return;
    }
    ocioso(() => {
      pedir(i);
      precargarResto();
    });
  }

  /* ---------- la entrada ---------- */
  let entro = false;
  function entrar(): void {
    if (entro) return;
    entro = true;
    hx!.classList.add('hx--in');
    window.setTimeout(() => hx!.classList.add('hx--listo'), 2800);
    // recién ahora baja la segunda foto: no compite con la carga
    pedir(1);
    if (fino) precargarResto();
    if (!reduce) hx!.classList.add('is-auto');
  }
  const w = window as unknown as { __e21HeroReady?: boolean };
  if (w.__e21HeroReady) entrar();
  else document.addEventListener('e21:hero-ready', entrar, { once: true });
  window.setTimeout(entrar, 4500); // por si el aviso no llega nunca

  /* ---------- el índice ---------- */
  function rodarCuenta(i: number): void {
    if (!cuenta) return;
    const viejo = cuenta.lastElementChild as HTMLElement | null;
    const nuevo = document.createElement('span');
    nuevo.textContent = pad(i + 1);
    cuenta.replaceChildren(...(viejo ? [viejo] : []), nuevo);
    if (reduce || !viejo || !nuevo.animate) {
      viejo?.remove();
      return;
    }
    const k = [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }];
    const o = { duration: 700, easing: 'cubic-bezier(.7,0,.2,1)' };
    viejo.animate(k, o);
    nuevo.animate(k, o).finished.then(() => viejo.remove(), () => viejo.remove());
  }

  let desde = 0; // cuándo pasó a estar activa la obra de ahora
  function activar(i: number): void {
    i = ((i % N) + N) % N;
    if (i === act) return;
    act = i;
    desde = performance.now();
    pedir(i); // por si se saltó a una que todavía no estaba
    pedir(i + 1);
    items.forEach((it, k) => it.classList.toggle('is-act', k === i));
    fotos.forEach((f, k) => f.classList.toggle('is-act', k === i));
    if (ver) ver.href = items[i]!.href;
    rodarCuenta(i);
    lienzo?.ir(i);
  }

  /* EL TOQUE. El navegador, después de un toque, inventa los eventos del mouse
     (`mouseenter`, `focus`) justo antes del `click`: por eso "ya estaba activa"
     se decide al APOYAR el dedo, y el hover se escucha con eventos de puntero,
     que dicen si fue un mouse de verdad.
       · la obra no estaba en pantalla → el toque la elige y no navega;
       · ya estaba (la eligió un toque anterior, o el avance solo) → entra.
     El margen de RECIEN es por el avance solo: si la obra cambió justo debajo
     del dedo, ese toque era para mirarla y no para entrar.
     Un click sin dedo (mouse, teclado, lector de pantalla) navega siempre. */
  const RECIEN = 700;
  let toque: { k: number; entra: boolean } | null = null;
  items.forEach((it, k) => {
    it.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') activar(k);
    });
    it.addEventListener('focus', () => {
      if (it.matches(':focus-visible')) activar(k);
    });
    it.addEventListener('pointerdown', (e) => {
      const elegida = hx.classList.contains('is-elegida');
      toque =
        e.pointerType === 'mouse'
          ? null
          : { k, entra: k === act && (elegida || performance.now() - desde > RECIEN) };
    });
    it.addEventListener('pointercancel', () => (toque = null));
    it.addEventListener('click', (e) => {
      const t = toque;
      toque = null;
      if (!t || t.k !== k || t.entra) return;
      e.preventDefault();
      activar(k);
      // elegida a mano: se queda ahí (sin avance solo) hasta salir del hero
      hx.classList.add('is-elegida');
      pausa('toque', true);
    });
  });
  hx.addEventListener('animationend', (e) => {
    if ((e as AnimationEvent).animationName === 'hx-avance') activar(act + 1);
  });

  // pausas: el mouse sobre el índice o sobre la foto, el foco adentro, o el
  // hero fuera de cuadro
  const pausas = new Set<string>();
  const pausa = (motivo: string, si: boolean) => {
    if (si) pausas.add(motivo);
    else pausas.delete(motivo);
    hx.classList.toggle('is-pausa', pausas.size > 0);
  };
  // sólo con mouse: el `mouseenter` que inventa un toque dejaba el avance en
  // pausa hasta que se tocara otra cosa. Y el foco, sólo el del teclado.
  const conMouse = (el: HTMLElement | null, motivo: string) => {
    el?.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') pausa(motivo, true);
    });
    el?.addEventListener('pointerleave', () => pausa(motivo, false));
  };
  conMouse(indice, 'indice');
  conMouse(ver, 'foto');
  conMouse(hx.querySelector<HTMLElement>('[data-hx-sw]'), 'showroom'); // mirando la vista previa
  hx.addEventListener('focusin', (e) => {
    if ((e.target as Element).matches(':focus-visible')) pausa('foco', true);
  });
  hx.addEventListener('focusout', (e) => {
    if (!hx.contains((e as FocusEvent).relatedTarget as Node)) pausa('foco', false);
  });

  /* ---------- el lienzo ---------- */
  let lienzo: Lienzo | null = null;
  if (canvas && !reduce) {
    lienzo = crearLienzo(canvas, imgs, () => hx.classList.add('gl-on'));
  }

  /* ---------- el cursor y el scroll ---------- */
  const memo = new WeakMap<HTMLElement, Record<string, string>>();
  const put = (el: HTMLElement | null, prop: string, val: string) => {
    if (!el) return;
    let m = memo.get(el);
    if (!m) memo.set(el, (m = {}));
    if (m[prop] === val) return;
    m[prop] = val;
    if (prop.startsWith('--')) el.style.setProperty(prop, val);
    else (el.style as unknown as Record<string, string>)[prop] = val;
  };

  let rect = hx.getBoundingClientRect();
  let glRect = canvas?.getBoundingClientRect() ?? rect;
  let r21 = d21?.getBoundingClientRect() ?? rect;
  const medir = () => {
    const y = window.scrollY;
    const fix = (r: DOMRect) => new DOMRect(r.left, r.top + y, r.width, r.height);
    rect = fix(hx.getBoundingClientRect());
    if (canvas) glRect = fix(canvas.getBoundingClientRect());
    if (d21) r21 = fix(d21.getBoundingClientRect());
    lienzo?.medir();
  };
  medir();
  window.addEventListener('resize', medir, { passive: true });
  document.fonts?.ready.then(medir);

  // posición del mouse en coordenadas de página (así no hay que re-medir al
  // scrollear) y su versión suavizada
  let px = rect.width * 0.55;
  let py = rect.height * 0.5;
  let sx = px;
  let sy = py;
  let vel = 0;
  let lensAmt = 0;
  let inc = document.documentElement.classList.contains('pl-relevo') ? 0 : 1;
  let adentro = false;
  if (fino) {
    hx.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX;
      py = e.clientY + window.scrollY;
      if (!adentro) {
        adentro = true;
        hx.classList.add('is-mouse');
      }
      despertar();
    });
    hx.addEventListener('pointerleave', () => {
      adentro = false;
      hx.classList.remove('is-mouse');
    });
  }

  let visible = true;
  let raf = 0;
  let corriendo = false;
  let ultimo = performance.now();

  function cuadro(now: number): void {
    corriendo = false;
    if (!visible || document.hidden) return;
    const dt = Math.min(64, now - ultimo);
    ultimo = now;
    const k = 1 - Math.pow(0.0025, dt / 1000); // suavizado independiente del fps
    const ox = sx;
    const oy = sy;
    sx = lerp(sx, px, k);
    sy = lerp(sy, py, k);
    const v = Math.hypot(sx - ox, sy - oy) / Math.max(1, dt);
    vel = lerp(vel, clamp(v * 0.9, 0, 1), 0.12);
    lensAmt = lerp(lensAmt, adentro ? 1 : 0, 0.06);
    // mientras el 21 del preloader viaja hasta acá (`html.pl-relevo`), éste
    // no se inclina: tiene que estar derecho donde el otro aterriza. Después
    // la inclinación entra de a poco.
    const relevo = document.documentElement.classList.contains('pl-relevo');
    inc = relevo ? 0 : lerp(inc, 1, 1 - Math.pow(0.12, dt / 1000));
    if (!relevo && inc < 0.999) despertar();

    const y = window.scrollY;
    const vh = window.innerHeight;
    const sc = clamp(y / vh, 0, 1);

    if (fino && !reduce) {
      const vx = sx;
      const vy = sy - y; // a coordenadas de pantalla
      put(luz, 'transform', `translate3d(${vx.toFixed(1)}px, ${(vy - rect.top + y).toFixed(1)}px, 0)`);
      // el "21": se inclina hacia el cursor, la luz corre por la cara y el eco
      // se separa en sentido contrario
      const cx = r21.left + r21.width / 2;
      const cy = r21.top - y + r21.height / 2;
      const nx = clamp((vx - cx) / (rect.width * 0.5), -1, 1);
      const ny = clamp((vy - cy) / (rect.height * 0.5), -1, 1);
      put(d21, 'transform', `rotateY(${(nx * 9 * inc).toFixed(2)}deg) rotateX(${(-ny * 7 * inc).toFixed(2)}deg)`);
      put(eco, 'transform', `translate3d(calc(0.035em + ${(-nx * 16 * inc).toFixed(1)}px), calc(0.03em + ${(-ny * 12 * inc).toFixed(1)}px), -40px)`);
      put(cara, '--sx', `${clamp(((vx - r21.left) / r21.width) * 100, -40, 140).toFixed(1)}%`);
      put(cara, '--sy', `${clamp(((vy - (r21.top - y)) / r21.height) * 100, -40, 140).toFixed(1)}%`);
    }

    // la salida: la marca y el índice se quedan un poco atrás y se apagan
    if (!reduce) {
      put(idEl, 'translate', `0 ${(y * 0.34).toFixed(1)}px`);
      put(idEl, 'opacity', clamp(1 - y / (vh * 0.75), 0, 1).toFixed(3));
      put(indice, 'translate', `0 ${(y * 0.2).toFixed(1)}px`);
      put(indice, 'opacity', clamp(1 - y / (vh * 0.85), 0, 1).toFixed(3));
    }

    if (lienzo?.vivo()) {
      const mx = (sx - glRect.left) / glRect.width;
      const my = 1 - (sy - glRect.top) / glRect.height;
      lienzo.pintar(now, { x: mx, y: my }, vel, lensAmt, sc);
      despertar(); // el lienzo siempre se mueve (el acercamiento lento)
    } else if (Math.abs(sx - px) > 0.3 || Math.abs(sy - py) > 0.3) {
      despertar();
    }
  }
  function despertar(): void {
    if (corriendo || !visible) return;
    corriendo = true;
    raf = requestAnimationFrame(cuadro);
  }
  void raf;

  window.addEventListener('scroll', despertar, { passive: true });
  document.addEventListener('visibilitychange', () => {
    pausa('oculta', document.hidden);
    if (!document.hidden) {
      ultimo = performance.now();
      despertar();
    }
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      ([e]) => {
        visible = !!e?.isIntersecting;
        pausa('fuera', !visible);
        if (!visible) {
          // al volver, el índice retoma su avance
          hx.classList.remove('is-elegida');
          pausa('toque', false);
        }
        if (visible) {
          ultimo = performance.now();
          despertar();
        }
      },
      { threshold: 0 },
    ).observe(hx);
  }
  despertar();
}

/**
 * La tarjeta del showroom que se expande con el mouse (o con el teclado
 * parado en ella) y muestra la vista previa. El dibujo es de hero.css ("la
 * tarjeta expandida"); acá va cuándo se abre y cuándo se baja el video.
 */
export function tarjetaShowroom(): void {
  const sw = document.querySelector<HTMLElement>('[data-hx-sw]');
  if (!sw) return;
  const cabe = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const video = sw.querySelector<HTMLVideoElement>('[data-hx-sw-video]');
  const enMarco = () => document.documentElement.classList.contains('sx-abierto');
  let reloj = 0;
  let lista = false;

  /**
   * Deja la vista previa lista ANTES de que llegue el mouse: el video bajado y
   * con su primer cuadro decodificado, y la foto al tamaño grande (es lo que
   * clona el marco al hacer click, y lo que se ve si el video no llegó). Sólo
   * donde la tarjeta se expande: un teléfono no baja nada de esto.
   */
  function preparar(): void {
    if (lista || !cabe.matches) return;
    lista = true;
    for (const el of sw!.querySelectorAll('source, img')) el.setAttribute('sizes', 'min(37vw, 620px)');
    // con menos movimiento o ahorro de datos queda la foto
    const ahorro = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!video || quieto.matches || ahorro) return;
    video.preload = 'auto';
    video.src = video.dataset.src!;
  }
  // cuando la página ya cargó y el navegador está libre: no compite con las
  // fuentes ni con la primera foto del hero
  const enCalma = () =>
    'requestIdleCallback' in window ? requestIdleCallback(preparar, { timeout: 1500 }) : setTimeout(preparar, 300);
  if (document.readyState === 'complete') enCalma();
  else addEventListener('load', enCalma, { once: true });
  cabe.addEventListener('change', preparar);

  // siempre arranca por el edificio entero. Se rebobina al cerrar, así al
  // volver el primer cuadro ya está listo
  const alPrincipio = () => {
    if (video?.src && video.currentTime > 0) video.currentTime = 0;
  };
  const mostrar = () => sw.classList.contains('is-abierta') && video!.classList.add('is-on');
  video?.addEventListener('loadeddata', mostrar);

  // mientras cambia de tamaño el texto se apaga (ver .is-moviendo en hero.css)
  let mudanza = 0;
  const mover = (ms: number) => {
    clearTimeout(mudanza);
    sw.classList.toggle('is-moviendo', !quieto.matches);
    mudanza = window.setTimeout(() => sw.classList.remove('is-moviendo'), ms);
  };

  function abrir(): void {
    if (!cabe.matches || sw!.classList.contains('is-abierta')) return;
    preparar(); // por si el mouse llegó antes
    sw!.classList.add('is-abierta');
    mover(480);
    if (!video?.src || quieto.matches) return;
    alPrincipio();
    // con un cuadro alcanza: no espera a que arranque
    if (video.readyState >= 2) mostrar();
    video.play().catch(() => {});
  }
  function cerrar(): void {
    clearTimeout(reloj);
    // con el showroom cargando o abierto se queda como está: el marco nace de
    // la vista previa y vuelve a ella
    if (sw!.classList.contains('is-fija') || enMarco()) return;
    if (sw!.classList.contains('is-abierta')) mover(320);
    sw!.classList.remove('is-abierta');
    video?.classList.remove('is-on');
    video?.pause();
    // cuando terminó de desvanecerse
    setTimeout(() => !sw!.classList.contains('is-abierta') && alPrincipio(), 400);
  }
  const luego = (fn: () => void, ms: number) => {
    clearTimeout(reloj);
    reloj = window.setTimeout(fn, ms);
  };
  const conTeclado = () => sw.matches(':focus-visible');

  sw.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(reloj);
    abrir();
  });
  sw.addEventListener('pointerleave', () => luego(() => !conTeclado() && cerrar(), 90));
  sw.addEventListener('focus', () => conTeclado() && luego(abrir, 0));
  sw.addEventListener('blur', () => luego(() => !sw.matches(':hover') && cerrar(), 0));
  addEventListener('keydown', (e) => e.key === 'Escape' && !enMarco() && cerrar());

  // en captura: antes de que el marco mida de dónde nace
  sw.addEventListener(
    'click',
    (e) => {
      if (!sw.classList.contains('is-abierta') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      clearTimeout(reloj);
      sw.classList.add('is-fija');
      sw.classList.remove('is-moviendo');
      // si al final no se abrió ningún marco, se suelta
      setTimeout(() => !enMarco() && soltar(), 2500);
    },
    { capture: true },
  );
  function soltar(): void {
    sw!.classList.remove('is-fija');
    if (!sw!.matches(':hover') && !conTeclado()) cerrar();
    else if (video?.src && sw!.classList.contains('is-abierta') && !quieto.matches) {
      alPrincipio();
      video.play().catch(() => {});
    }
  }
  addEventListener('e21:showroom-cerrado', soltar);
  // tapado por el marco no tiene sentido que siga corriendo
  new MutationObserver(() => enMarco() && video?.pause()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
}
