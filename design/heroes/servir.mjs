// Servidor estático mínimo para ver las maquetas del hero.
//
//   node design/heroes/servir.mjs        → http://localhost:4400
//
// Sirve la RAÍZ del repo (las maquetas usan las fuentes de node_modules y el
// logo de src/assets) y redirige "/" a la carpeta de maquetas. Hace falta un
// servidor y no alcanza con abrir el .html con doble click: WebGL no acepta
// fotos cargadas desde file:// (las trata como de otro origen) y los módulos
// ES tampoco cargan desde ahí.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const PUERTO = Number(process.env.PORT) || 4400;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff',
};

http.createServer(async (req, res) => {
  try {
    let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (ruta === '/') { res.writeHead(302, { Location: '/design/heroes/' }); return res.end(); }
    let archivo = normalize(join(RAIZ, ruta));
    if (!archivo.startsWith(RAIZ + sep)) { res.writeHead(403); return res.end(); }
    if ((await stat(archivo)).isDirectory()) archivo = join(archivo, 'index.html');
    const cuerpo = await readFile(archivo);
    res.writeHead(200, {
      'Content-Type': TIPOS[extname(archivo).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(cuerpo);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('No encontrado');
  }
}).listen(PUERTO, () => console.log(`Maquetas del hero → http://localhost:${PUERTO}/design/heroes/`));
