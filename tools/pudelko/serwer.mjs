// Serwer dla renderera: podaje stronę i zapisuje surowe piksele (tylko 127.0.0.1).
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.argv[2] ?? join(here, 'wynik');
await mkdir(out, { recursive: true });
const types = { 'index.html': 'text/html; charset=utf-8', 'render.js': 'text/javascript', 'scena.glsl': 'text/plain; charset=utf-8', 'geometria.js': 'text/javascript' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  try {
    if (req.method === 'POST' && /^[a-z0-9-]+$/.test(name)) {
      const parts = [];
      for await (const c of req) parts.push(c);
      await writeFile(join(out, `${name}-${Number(url.searchParams.get('w'))}x${Number(url.searchParams.get('h'))}.rgba`), Buffer.concat(parts));
      return res.end('ok');
    }
    if (!types[name]) throw new Error('brak');
    res.setHeader('Content-Type', types[name]);
    if (name === 'geometria.js') { // ta sama geometria co w aplikacji
      res.setHeader('Cache-Control', 'no-store');
      return res.end(stripTypeScriptTypes(await readFile(join(here, '../../src/lib/box.ts'), 'utf8')));
    }
    res.setHeader('Cache-Control', 'no-store');
    res.end(await readFile(join(here, name)));
  } catch { res.statusCode = 404; res.end(); }
}).listen(5199, '127.0.0.1', () => console.log(`http://localhost:5199, wyniki: ${out}`));
