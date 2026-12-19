// Tiny static server for play-testing: node serve.ts, then open
// http://localhost:8080/ in desktop Chrome. The game itself needs no
// server features and makes no network requests of its own.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const types: Record<string, string> = {
'.html': 'text/html',
'.css': 'text/css',
'.js': 'text/javascript',
'.json': 'application/json',
'.png': 'image/png',
'.jpg': 'image/jpeg',
};

const server = createServer(async (req, res) => {
const url = new URL(req.url || '/', 'http://localhost');
const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
try {
const body = await readFile(join(root, rel === '/' ? 'index.html' : rel));
res.writeHead(200, { 'content-type': types[extname(rel)] || 'text/html' });
res.end(body);
} catch {
res.writeHead(404, { 'content-type': 'text/plain' });
res.end('not found');
}
});

server.listen(8080, () => {
console.log('Lantern Skies at http://localhost:8080/');
});
