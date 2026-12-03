/*
 * Cliente mínimo de Chrome DevTools Protocol, sin dependencias.
 *
 * Node 24 trae `fetch` y `WebSocket` globales, así que alcanza con lanzar un
 * Chrome headless con `--remote-debugging-port` y hablarle por el socket. Así
 * las pruebas de navegador no suman ninguna dependencia al proyecto (ni
 * Playwright ni Puppeteer): usan el Chrome que ya está instalado.
 *
 * Variable de entorno CHROME para apuntar a otro ejecutable.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATOS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export function buscarChrome() {
  return CANDIDATOS.find((c) => existsSync(c)) ?? null;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function lanzarChrome({ ancho = 1440, alto = 900, args = [] } = {}) {
  const exe = buscarChrome();
  if (!exe) throw new Error('No se encontró Chrome (definí CHROME=/ruta/al/ejecutable)');
  const perfil = mkdtempSync(join(tmpdir(), 'e21-chrome-'));
  const puerto = 9300 + Math.floor(Math.random() * 500);
  const proc = spawn(
    exe,
    [
      '--headless=new',
      `--remote-debugging-port=${puerto}`,
      `--user-data-dir=${perfil}`,
      `--window-size=${ancho},${alto}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--hide-scrollbars',
      ...args,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  let ws = null;
  for (let i = 0; i < 80 && !ws; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${puerto}/json/list`);
      const lista = await r.json();
      const pag = lista.find((t) => t.type === 'page');
      if (pag) ws = pag.webSocketDebuggerUrl;
    } catch {
      /* todavía arrancando */
    }
    if (!ws) await esperar(100);
  }
  if (!ws) {
    proc.kill();
    throw new Error('Chrome no abrió el puerto de depuración');
  }
  const pagina = await conectar(ws);
  pagina.cerrarChrome = async () => {
    try {
      pagina.socket.close();
    } catch {}
    proc.kill();
    await esperar(300);
    try {
      rmSync(perfil, { recursive: true, force: true });
    } catch {}
  };
  return pagina;
}

async function conectar(url) {
  const socket = new WebSocket(url);
  await new Promise((ok, mal) => {
    socket.addEventListener('open', ok, { once: true });
    socket.addEventListener('error', mal, { once: true });
  });
  let id = 0;
  const pendientes = new Map();
  const oyentes = new Map();
  socket.addEventListener('message', (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pendientes.has(m.id)) {
      const { ok, mal } = pendientes.get(m.id);
      pendientes.delete(m.id);
      if (m.error) mal(new Error(`${m.error.message} (${m.error.code})`));
      else ok(m.result);
    } else if (m.method) {
      for (const fn of oyentes.get(m.method) ?? []) fn(m.params);
    }
  });
  const enviar = (method, params = {}) =>
    new Promise((ok, mal) => {
      const n = ++id;
      pendientes.set(n, { ok, mal });
      socket.send(JSON.stringify({ id: n, method, params }));
    });
  const on = (evento, fn) => {
    if (!oyentes.has(evento)) oyentes.set(evento, []);
    oyentes.get(evento).push(fn);
  };

  // Registro de lo que hay que vigilar en toda prueba: errores de JS,
  // console.error y pedidos de red que fallan.
  const errores = [];
  const fallas = [];
  const respuestas = [];
  on('Runtime.exceptionThrown', (p) => {
    const d = p.exceptionDetails ?? {};
    const donde = d.url ? ` @ ${d.url}:${d.lineNumber}` : '';
    errores.push(`${d.exception?.description ?? d.text}${donde}`);
  });
  on('Runtime.consoleAPICalled', (p) => {
    if (p.type === 'error') errores.push(p.args.map((a) => a.value ?? a.description).join(' '));
  });
  on('Log.entryAdded', (p) => {
    if (p.entry.level === 'error') errores.push(`[${p.entry.source}] ${p.entry.text} ${p.entry.url ?? ''}`);
  });
  on('Network.loadingFailed', (p) => {
    if (!p.canceled) fallas.push(`${p.errorText} ${p.requestId}`);
  });
  on('Network.responseReceived', (p) => respuestas.push({ url: p.response.url, status: p.response.status }));

  await enviar('Page.enable');
  await enviar('Runtime.enable');
  await enviar('Log.enable');
  await enviar('Network.enable');

  /** Evalúa una expresión en la página y devuelve su valor (await incluido). */
  const evaluar = async (expr) => {
    const r = await enviar('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    }
    return r.result.value;
  };

  /** Navega y espera el `load`. */
  const ir = async (destino, { esperaMs = 300 } = {}) => {
    const cargo = new Promise((ok) => on('Page.loadEventFired', ok));
    await enviar('Page.navigate', { url: destino });
    await Promise.race([cargo, esperar(20000)]);
    await esperar(esperaMs);
  };

  return { socket, enviar, on, evaluar, ir, errores, fallas, respuestas, esperar };
}

export { esperar };
