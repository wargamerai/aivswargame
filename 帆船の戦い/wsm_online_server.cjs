'use strict';

const { createServer } = require('node:http');
const { readFile, realpath } = require('node:fs/promises');
const path = require('node:path');

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

function createOnlineServer() {
  const core = import('./wsm_online_core.mjs').then(({ createSailHandler, SailHttpError, sailJson }) =>
    ({ handleSail: createSailHandler(), SailHttpError, sailJson }));
  return createServer({ requestTimeout: 15_000 }, async (req, res) => {
    const { handleSail, SailHttpError, sailJson } = await core;
    try {
      if (await handleSail(req, res)) return;
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const method = req.method;
      if (method !== 'GET' && method !== 'HEAD') throw new SailHttpError(405, 'methodNotAllowed');
      if (pathname === '/') {
        res.writeHead(302, { Location: '/wsm_hub.html?online=1' });
        return res.end();
      }
      if (pathname.split('/').some(segment => segment.startsWith('.')) || /[\\\u0000-\u001f]/.test(pathname)) throw new SailHttpError(404, 'notFound');
      const type = types[path.extname(pathname).toLowerCase()];
      const shared = ['/report-image.js', '/report-limit.js', '/game-analytics.js', '/board-zoom.js'].includes(pathname) ||
        pathname.startsWith('/vendor/html2canvas/') || pathname.startsWith('/online-lobby/');
      const root = shared ? path.dirname(__dirname) : __dirname;
      const asset = path.resolve(root, '.' + pathname);
      if (!type || !asset.startsWith(root + path.sep)) throw new SailHttpError(404, 'notFound');
      const resolved = await realpath(asset);
      if (!resolved.startsWith(root + path.sep)) throw new SailHttpError(404, 'notFound');
      const content = await readFile(resolved);
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(method === 'HEAD' ? undefined : content);
    } catch (error) {
      if (!res.headersSent) {
        const status = error instanceof SailHttpError ? error.status : error.code === 'ENOENT' ? 404 : 400;
        sailJson(res, status, { error: error instanceof SailHttpError ? error.code : status === 404 ? 'notFound' : 'invalidRequest' });
      }
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.WSM_ONLINE_PORT || 8770);
  const host = process.env.WSM_ONLINE_HOST || '127.0.0.1';
  createOnlineServer().listen(port, host, () => console.log(`WSM online preview: http://${host}:${port}/`));
}
module.exports = createOnlineServer;
