import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createLobbyHandler } from './lobby.mjs';
import createSailServer from '../帆船の戦い/wsm_online_server.cjs';

const publicDirectories = new Set(['online-lobby', 'アップフロントVer2', '帆船の戦い', '海の戦い', 'vendor']);
const publicRootFiles = new Set(['board-zoom.js', 'game-analytics.js', 'nobrowserback.js', 'report-image.js', 'report-limit.js']);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function plain(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
  res.end(message);
}

function isPublicFile(root, file) {
  const parts = relative(root, file).normalize('NFC').split(sep);
  if (parts.some(part => part.startsWith('.')) || !Object.hasOwn(types, extname(file).toLowerCase())) return false;
  return parts.length === 1 ? publicRootFiles.has(parts[0]) : publicDirectories.has(parts[0]);
}

function makeStatic(root) {
  return async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      plain(res, 405, '利用できない操作です。');
      return;
    }
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    } catch {
      plain(res, 400, 'ページを開けませんでした。');
      return;
    }
    if (pathname === '/') {
      res.writeHead(302, { 'Location': '/online-lobby/', 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    if (pathname.split('/').some(segment => segment.startsWith('.')) || /[\\\u0000-\u001f]/.test(pathname)) {
      plain(res, 404, 'ページが見つかりません。');
      return;
    }
    const target = resolve(root, '.' + pathname, ...(pathname.endsWith('/') ? ['index.html'] : []));
    const type = types[extname(target).toLowerCase()];
    if (!isPublicFile(root, target)) {
      plain(res, 404, 'ページが見つかりません。');
      return;
    }
    let file;
    let info;
    try {
      file = await realpath(target);
      if (isPublicFile(root, file)) info = await stat(file);
    } catch { /* handled as missing */ }
    if (!info?.isFile()) {
      plain(res, 404, 'ページが見つかりません。');
      return;
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  };
}

export async function createOnlineServer({
  webRoot = fileURLToPath(new URL('../', import.meta.url)),
  lobby,
} = {}) {
  const handleLobby = createLobbyHandler(lobby);
  const handleSail = createSailServer().listeners('request')[0];
  const serveStatic = makeStatic(await realpath(webRoot));
  return createServer({ requestTimeout: 15_000 }, async (req, res) => {
    try {
      if (new URL(req.url, 'http://local').pathname.startsWith('/online/')) {
        await handleSail(req, res);
        return;
      }
      if (!await handleLobby(req, res)) await serveStatic(req, res);
    } catch {
      if (res.headersSent) res.destroy();
      else plain(res, 500, '処理中にエラーが発生しました。');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || '8080');
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT must be between 0 and 65535.');
  const server = await createOnlineServer();
  server.listen(port, host, () => console.log(`Online game lobby listening on ${host}:${server.address().port}`));
}
