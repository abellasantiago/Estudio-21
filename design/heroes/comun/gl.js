// Utilidades WebGL2 mínimas, compartidas por las maquetas. Sin librerías:
// lo que hace cada efecto está entero en su shader.

export function crearGL(canvas, { alpha = false, antialias = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha, antialias, premultipliedAlpha: true, powerPreference: 'high-performance' });
  return gl || null;
}

function compilar(gl, tipo, src) {
  const s = gl.createShader(tipo);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    console.error(log, '\n', src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n'));
    throw new Error('shader: ' + log);
  }
  return s;
}

export function programa(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compilar(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compilar(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = new Proxy({}, {
    get: (cache, k) => (k in cache ? cache[k] : (cache[k] = gl.getUniformLocation(p, k))),
  });
  return { p, u };
}

// Triángulo que cubre la pantalla: un solo VAO para todos los efectos de
// pantalla completa. El vertex shader saca el uv de la posición.
export const VS_PANTALLA = `#version 300 es
in vec2 aPos; out vec2 vUv;
void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

export function trianguloPantalla(gl, prog) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog.p, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };
}

// Plano subdividido (para los efectos que doblan la geometría).
export function plano(gl, prog, seg = 24) {
  const pos = [];
  for (let y = 0; y < seg; y++) for (let x = 0; x < seg; x++) {
    const a = [x / seg, y / seg], b = [(x + 1) / seg, y / seg], c = [x / seg, (y + 1) / seg], d = [(x + 1) / seg, (y + 1) / seg];
    pos.push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog.p, 'aUv');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const n = pos.length / 2;
  return () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, n); };
}

const cacheImg = new Map();
export function cargarImagen(url) {
  if (!cacheImg.has(url)) {
    cacheImg.set(url, new Promise((ok, mal) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => ok(im));
      im.onerror = mal;
      im.src = url;
    }));
  }
  return cacheImg.get(url);
}

export async function textura(gl, url) {
  const im = await cargarImagen(url);
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const ext = gl.getExtension('EXT_texture_filter_anisotropic');
  if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return { t, w: im.naturalWidth, h: im.naturalHeight };
}

export function ajustar(canvas, gl, dprMax = 2) {
  const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
  const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  return { w, h, dpr };
}

// GLSL común: recorte tipo object-fit:cover con foco, ruido y grano.
export const GLSL_COMUN = `
vec2 cubrir(vec2 uv, vec2 caja, vec2 img, vec2 foco, float zoom){
  float rc = caja.x / caja.y, ri = img.x / img.y;
  vec2 s = rc > ri ? vec2(1., ri / rc) : vec2(rc / ri, 1.);
  s /= zoom;
  vec2 f = vec2(foco.x, 1. - foco.y);
  return (1. - s) * f + uv * s;
}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * ruido(p); p *= 2.03; a *= .5; } return v; }
`;

export const reducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const suave = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
