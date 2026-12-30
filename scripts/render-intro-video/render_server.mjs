#!/usr/bin/env node
/**
 * Localhost static asset & binary frame receiver used solely to pre-render
 * PRATIBHA's 1920x1080 30fps intro MP4 offline via ffmpeg.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const FRAME_DIR = '/tmp/pratibha_frames';
const PREVIEW_DIR = '/tmp/pratibha_previews';

fs.mkdirSync(FRAME_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');

  if (req.method === 'POST' && url.pathname.startsWith('/frame/')) {
    const idx = Number(url.pathname.split('/')[2]);
    if (!Number.isInteger(idx) || idx < 0 || idx > 5000) {
      res.writeHead(400);
      res.end('Bad frame index');
      return;
    }
    const outPath = path.join(FRAME_DIR, `frame_${String(idx).padStart(4, '0')}.jpg`);
    const ws = fs.createWriteStream(outPath);
    req.pipe(ws);
    ws.on('finish', () => {
      res.writeHead(200);
      res.end('ok');
    });
    ws.on('error', (err) => {
      res.writeHead(500);
      res.end(String(err));
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/preview') {
    const t = (url.searchParams.get('t') || '0').replace(/[^0-9.]/g, '');
    const outPath = path.join(PREVIEW_DIR, `preview_${t}.png`);
    const ws = fs.createWriteStream(outPath);
    req.pipe(ws);
    ws.on('finish', () => {
      res.writeHead(200);
      res.end('ok');
    });
    return;
  }

  if (url.pathname === '/' || url.pathname === '/scene.html') {
    sendFile(res, path.join(__dirname, 'scene.html'));
    return;
  }

  if (url.pathname.startsWith('/three/')) {
    const safeName = path.basename(url.pathname);
    sendFile(res, path.join(ROOT, 'node_modules/three/build', safeName));
    return;
  }

  if (url.pathname.startsWith('/earth/')) {
    const safeName = path.basename(url.pathname);
    sendFile(res, path.join(ROOT, 'src/assets/earth', safeName));
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

const PORT = 4199;
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Offline intro renderer listening on http://127.0.0.1:${PORT}`);
});
