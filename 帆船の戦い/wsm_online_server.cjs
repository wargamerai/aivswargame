'use strict';

const { createServer } = require('node:http');
const { randomBytes } = require('node:crypto');
const { readFile, realpath } = require('node:fs/promises');
const path = require('node:path');
const OnlinePlots = require('./wsm_online_plots.js');

const lifetime = 2 * 60 * 60 * 1000;
const game = 'sail';
const scenario = 'standard';
const saveFormat = 'sail-online-save';
const sides = ['jp', 'us'];
const lobbySeats = { jp: 'allies', us: 'axis' };
const phaseOrder = ['moveNote', 'grapple', 'boardPrep', 'combat', 'melee', 'reload', 'fullSail', 'wind', 'unfoul'];
const tags = new Set(['div', 'span', 'b', 'strong', 'small', 'br', 'table', 'tbody', 'thead', 'tr', 'td', 'th', 'p', 'em', 'i']);
const screenClasses = new Set(['wb', 'wbl', 'wbt', 'wbg', 'wbf', 'wbn', 'v', 'hit', 'hrt', 'on', 'mr', 'show']);
const styleProperties = new Set([
  'background', 'background-color', 'border', 'border-bottom', 'border-left', 'border-radius',
  'color', 'display', 'flex', 'flex-wrap', 'font-size', 'font-weight', 'font-family',
  'gap', 'height', 'line-height', 'margin', 'margin-top', 'margin-left', 'margin-bottom',
  'min-width', 'min-height', 'max-width', 'opacity', 'padding', 'padding-bottom', 'text-align',
  'vertical-align', 'white-space', 'width', 'border-collapse',
]);
const privateKeys = new Set(['__proto__', 'constructor', 'prototype', 'authorization', 'token', 'nonce', 'digest']);
const privateBoardFields = new Set(['plottedMoves', 'plotDone', 'plannedAnchor', 'plannedGrapple', 'pendingSailMode']);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const deny = (status, code) => { throw new HttpError(status, code); };
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
const diceSeed = () => randomBytes(4).readUInt32LE() || 1;

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(JSON.stringify(body));
}

function verifyOrigin(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') deny(403, 'invalidOrigin');
  const origin = req.headers.origin;
  if (!origin) return;
  let source;
  try { source = new URL(origin); } catch { /* malformed or opaque origin */ }
  if (!source || !['http:', 'https:'].includes(source.protocol) || source.host !== req.headers.host) {
    deny(403, 'invalidOrigin');
  }
}

async function readJson(req, limit = 16_384) {
  if (Number(req.headers['content-length']) > limit) {
    req.resume();
    deny(413, 'requestTooLarge');
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes <= limit) chunks.push(chunk);
  }
  if (bytes > limit) deny(413, 'requestTooLarge');
  if (!bytes) return {};
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) deny(415, 'jsonRequired');
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { deny(400, 'invalidRequest'); }
  if (!isRecord(body)) deny(400, 'invalidRequest');
  return body;
}

function cleanBoardValue(value, budget, depth = 0) {
  if (depth > 20 || --budget.nodes < 0) deny(400, 'invalidBoard');
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.length <= 4096 &&
      !/[<>"'&`\\\u0000-\u001f\u007f]/.test(value)) return value;
  if (Array.isArray(value) && value.length <= 2200) return value.map(item => cleanBoardValue(item, budget, depth + 1));
  if (!isRecord(value)) deny(400, 'invalidBoard');
  const entries = [];
  for (const [key, entry] of Object.entries(value)) {
    if (privateKeys.has(key) || !/^[\p{L}\p{N}_ .:-]{1,100}$/u.test(key)) deny(400, 'invalidBoard');
    if (privateBoardFields.has(key)) continue;
    entries.push([key, cleanBoardValue(entry, budget, depth + 1)]);
  }
  return Object.fromEntries(entries);
}

function savedBoard(board, room) {
  if (!isRecord(board) || board.turn !== room.turn || board.phase !== room.phase ||
      !Array.isArray(board.jpFleet) || !Array.isArray(board.usFleet) ||
      board.jpFleet.length > 2 || board.usFleet.length > 2 ||
      !board.jpFleet.every(isRecord) || !board.usFleet.every(isRecord) ||
      !isRecord(board.wind) || !Array.isArray(board.log) || board.log.length > 500) deny(400, 'invalidBoard');
  const keys = ['turn', 'phase', 'jpFleet', 'usFleet', 'wind', 'log', 'damageSeqCounter',
    'plotExecTurn', 'gameEnded', 'gameResult'];
  return cleanBoardValue(Object.fromEntries(keys.filter(key => Object.hasOwn(board, key)).map(key => [key, board[key]])),
    { nodes: 45_000 });
}

function roomText(value, max, error, optional = false) {
  if (value === undefined && optional) return '';
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f\u2028\u2029]/.test(value)) deny(400, error);
  const normalized = value.trim().normalize('NFC');
  if (normalized.length > max || (!optional && !normalized)) deny(400, error);
  return normalized;
}

function lobbyRoom(code, room) {
  return {
    id: code, game, scenario, name: room.name, comment: room.comment,
    status: room.board?.gameEnded ? 'finished' : room.guest ? 'playing' : 'waiting',
    seats: { allies: { name: room.hostName }, axis: room.guest ? { name: room.guestName } : null },
  };
}

function roomSeat(req, room) {
  const auth = req.headers.authorization;
  if (auth === 'Bearer ' + room.host) return 'jp';
  return room.guest && auth === 'Bearer ' + room.guest ? 'us' : null;
}

function getRoom(rooms, code) {
  const room = rooms.get(code);
  if (!room || room.expires <= Date.now()) deny(404, 'roomNotFound');
  return room;
}

function newRoom(rooms, { hostName, name = hostName, comment = '', listed = false, board = null }) {
  for (const [code, room] of rooms) if (room.expires <= Date.now()) rooms.delete(code);
  if (rooms.size >= 100) deny(503, 'roomsFull');
  let code;
  do { code = randomBytes(5).toString('hex'); } while (rooms.has(code));
  const turn = board?.turn ?? 1;
  const room = {
    host: randomBytes(24).toString('hex'), hostName, name, comment, listed,
    guest: null, guestName: null, expires: Date.now() + lifetime,
    turn, phase: board?.phase ?? 'moveNote', phaseComplete: true, phaseSeed: null,
    finished: new Set(), seed: diceSeed(), plots: new OnlinePlots(code, turn),
    board, boardRevision: board ? 1 : 0, screen: null, screenRevision: 0, answer: null,
    chat: { cursor: 0, entries: [] },
  };
  rooms.set(code, room);
  return { code, room };
}

function joinRoom(room, name) {
  if (room.guest || room.board?.gameEnded) deny(409, 'roomFull');
  room.guest = randomBytes(24).toString('hex');
  room.guestName = name;
  room.expires = Date.now() + lifetime;
}

function restoreBoard(save) {
  if (!isRecord(save) || save.format !== saveFormat || save.version !== 1 ||
      save.game !== game || save.scenario !== scenario || save.seat !== 'allies') deny(400, 'invalidSave');
  const board = save.snapshot;
  if (!isRecord(board) || !Number.isSafeInteger(board.turn) || board.turn < 1 || board.turn > 10000 ||
      !phaseOrder.includes(board.phase) || board.phase === 'moveNote' || board.gameEnded !== false ||
      board.gameResult !== null || !Number.isSafeInteger(board.damageSeqCounter) ||
      !(board.plotExecTurn === null || Number.isSafeInteger(board.plotExecTurn))) deny(400, 'invalidSave');
  const result = savedBoard(board, board);
  if (result.jpFleet.length !== 1 || result.usFleet.length !== 1 ||
      ![result.jpFleet[0], result.usFleet[0]].every((ship, index) =>
        ship.name === ['Mars', 'Hercule'][index] && ship.origSide === sides[index] && sides.includes(ship.side) &&
        [ship.col, ship.row, ship.dir].every(Number.isSafeInteger) &&
        [ship.hull, ship.broadsideGuns, ship.carronades, ship.crew, ship.rigging].every(isRecord) &&
        [ship.crew.abilities, ship.crew.abilitiesMax, ship.rigging.sections, ship.rigging.sectionsMax].every(Array.isArray)) ||
      ![result.wind.direction, result.wind.velocity, result.wind.windChangeNumber,
        result.wind.initialDirection, result.wind.turnCounter].every(Number.isSafeInteger) ||
      !result.log.every(line => typeof line === 'string')) deny(400, 'invalidSave');
  return result;
}

function readChat(room, rawCursor) {
  if (rawCursor !== null && !/^\d{1,15}$/.test(rawCursor)) deny(400, 'invalidChatCursor');
  return {
    messages: room.chat.entries.map(entry => entry.message).filter(message => message.seq > Number(rawCursor)),
    cursor: room.chat.cursor,
  };
}

function sendChat(room, side, body) {
  const { clientId } = body;
  if (typeof clientId !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(clientId)) deny(400, 'invalidChatId');
  const text = roomText(body.text, 300, 'invalidChatText');
  const seat = lobbySeats[side];
  const chat = room.chat;
  const previous = chat.entries.find(entry => entry.clientId === clientId && entry.message.seat === seat)?.message;
  if (previous) {
    if (previous.text !== text) deny(409, 'chatIdConflict');
    return { message: previous, cursor: chat.cursor };
  }
  const message = { seq: ++chat.cursor, seat, name: side === 'jp' ? room.hostName : room.guestName, text,
    sentAt: new Date().toISOString() };
  chat.entries.push({ clientId, message });
  if (chat.entries.length > 100) chat.entries.shift();
  return { message, cursor: chat.cursor };
}

function screenText(value, limit) {
  if (typeof value !== 'string' || value.length > limit ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) deny(400, 'invalidScreen');
  return value;
}

function screenStyle(value) {
  if (typeof value !== 'string' || value.length > 900) deny(400, 'invalidScreen');
  const declarations = [];
  for (const item of value.split(';')) {
    const colon = item.indexOf(':');
    if (colon < 0) continue;
    const name = item.slice(0, colon).trim().toLowerCase();
    const cssValue = item.slice(colon + 1).trim();
    if (styleProperties.has(name) && /^[\p{L}\p{N}#.,%() +/\-]{1,150}$/u.test(cssValue) &&
        !/\b(?:url|image|image-set|paint|attr|var|expression)\s*\(/i.test(cssValue)) {
      declarations.push(name + ':' + cssValue);
    }
  }
  return declarations.join(';');
}

function screenNode(node, budget, depth = 0) {
  if (!isRecord(node) || !tags.has(node.tag) || depth > 14 || --budget.nodes < 0) deny(400, 'invalidScreen');
  const view = { tag: node.tag };
  if (node.text !== undefined) view.text = screenText(node.text, 2500);
  if (node.className !== undefined) {
    if (typeof node.className !== 'string' || node.className.length > 180) deny(400, 'invalidScreen');
    const allowed = node.className.split(/\s+/).filter(name => screenClasses.has(name));
    if (allowed.length) view.className = allowed.join(' ');
  }
  if (node.style !== undefined) view.style = screenStyle(node.style);
  if (node.children !== undefined) {
    if (node.tag === 'br' || !Array.isArray(node.children) || node.children.length > 300) deny(400, 'invalidScreen');
    view.children = node.children.map(child => screenNode(child, budget, depth + 1));
  }
  return view;
}

function publicScreen(screen) {
  if (!isRecord(screen) || !['stage', 'prompt', 'dice', 'notice'].includes(screen.kind) ||
      !Array.isArray(screen.body) || screen.body.length > 300) deny(400, 'invalidScreen');
  const budget = { nodes: 2000 };
  const view = {
    kind: screen.kind,
    title: screenText(screen.title, 400),
    body: screen.body.map(node => screenNode(node, budget)),
  };
  if (screen.duration !== undefined) {
    if (!Number.isSafeInteger(screen.duration) || screen.duration < 0 || screen.duration > 30_000) deny(400, 'invalidScreen');
    view.duration = screen.duration;
  }
  if (screen.dice !== undefined) {
    if (!Array.isArray(screen.dice) || screen.dice.length > 300 ||
        !screen.dice.every(value => Number.isInteger(value) && value >= 1 && value <= 6)) deny(400, 'invalidScreen');
    view.dice = screen.dice.slice();
  }
  if (screen.kind === 'prompt') {
    if (!sides.includes(screen.seat) || !Array.isArray(screen.options) || !screen.options.length ||
        screen.options.length > 120) deny(400, 'invalidScreen');
    view.seat = screen.seat;
    view.options = screen.options.map(label => screenText(label, 400));
    view.private = screen.private === true;
  }
  return view;
}

function clearScreen(room) {
  if (room.screen) {
    room.screen = null;
    room.answer = null;
    room.screenRevision++;
  }
}

function siteRoom(room, side, code) {
  const orders = side && room.plots.orders();
  const submitted = Object.fromEntries(sides.map(seat => [seat, room.plots.commitments.has(seat)]));
  const finished = Object.fromEntries(sides.map(seat => [seat, room.finished.has(seat)]));
  let screen = null;
  if (room.screen) {
    if (room.screen.private && side !== 'jp' && side !== room.screen.seat) {
      screen = { kind: 'prompt', id: room.screenRevision, title: '選択待ち', body: [],
        seat: room.screen.seat, private: true };
    } else {
      screen = { ...room.screen, id: room.screenRevision };
      if (side === 'jp' && room.answer !== null) screen.answer = room.answer;
    }
  }
  return {
    ...lobbyRoom(code, room),
    joined: !!room.guest, readyToReveal: room.plots.readyToReveal, submitted, finished,
    turn: room.turn, phase: room.phase, phaseComplete: room.phaseComplete,
    board: room.board, boardRevision: room.boardRevision, screen, screenRevision: room.screenRevision,
    ...(orders ? { orders, seed: room.seed } : {}),
  };
}

function requirePhase(room, body) {
  if (body.turn !== room.turn || body.phase !== room.phase || room.phase === 'moveNote') deny(409, 'stalePhase');
}

function nextPhase(room, body, code) {
  const repeat = body.phase === room.phase && (body.turn === room.turn ||
    (room.phase === 'wind' && body.turn === room.turn - 1));
  if (repeat) return { turn: room.turn, phase: room.phase, seed: room.phaseSeed };
  const next = phaseOrder[(phaseOrder.indexOf(room.phase) + 1) % phaseOrder.length];
  if (body.turn !== room.turn || body.phase !== next || room.board?.gameEnded) deny(409, 'stalePhase');
  if (room.phase === 'moveNote' ? room.finished.size < sides.length : !room.phaseComplete) deny(409, 'phaseNotComplete');
  clearScreen(room);
  room.phase = next;
  room.phaseSeed = diceSeed();
  room.phaseComplete = next === 'moveNote';
  if (next === 'wind') {
    room.turn++;
    room.plots = new OnlinePlots(code, room.turn);
    room.seed = diceSeed();
    room.finished.clear();
  }
  return { turn: room.turn, phase: room.phase, seed: room.phaseSeed };
}

function createOnlineServer() {
  const rooms = new Map();
  return createServer({ requestTimeout: 15_000 }, async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method;
      if (pathname.startsWith('/online/')) verifyOrigin(req);
      if (pathname === '/online/lobby-rooms' && method === 'GET') {
        const listed = [...rooms.entries()].filter(([, room]) => room.listed &&
          room.expires > Date.now() && !room.board?.gameEnded);
        return json(res, 200, { rooms: listed.map(([code, room]) => lobbyRoom(code, room)) });
      }
      if (pathname === '/online/lobby-rooms' && method === 'POST') {
        const body = await readJson(req);
        if ((body.game !== undefined && body.game !== game) ||
            (body.scenario !== undefined && body.scenario !== scenario) ||
            (body.side ?? body.seat ?? 'allies') !== 'allies') deny(400, 'invalidRoom');
        const hostName = roomText(body.hostName ?? body.name, 40, 'invalidName');
        const comment = roomText(body.comment, 160, 'invalidComment', true);
        const { code, room } = newRoom(rooms, { hostName, comment, listed: true });
        return json(res, 201, { ...lobbyRoom(code, room), seat: 'allies', token: room.host });
      }
      if (pathname === '/online/lobby-rooms/restore' && method === 'POST') {
        const { save } = await readJson(req, 790 * 1024);
        const board = restoreBoard(save);
        const hostName = roomText(save.hostName ?? save.name, 40, 'invalidName');
        const name = roomText(save.name, 40, 'invalidName');
        const comment = roomText(save.comment, 160, 'invalidComment', true);
        const { code, room } = newRoom(rooms, { hostName, name, comment, listed: true, board });
        return json(res, 201, { ...lobbyRoom(code, room), seat: 'allies', token: room.host });
      }
      const lobbyMatch = /^\/online\/lobby-rooms\/([a-f0-9]{10})\/(join|leave)$/.exec(pathname);
      if (lobbyMatch && method === 'POST') {
        const [, code, action] = lobbyMatch;
        const body = await readJson(req);
        const room = getRoom(rooms, code);
        if (action === 'join') {
          joinRoom(room, roomText(body.playerName ?? body.name, 40, 'invalidName'));
          return json(res, 200, { ...lobbyRoom(code, room), seat: 'axis', token: room.guest });
        }
        if (roomSeat(req, room) !== 'jp') deny(403, 'hostRequired');
        if (room.guest) deny(409, 'notWaiting');
        rooms.delete(code);
        return json(res, 200, { id: code, closed: true });
      }
      if (pathname === '/online/rooms' && method === 'POST') {
        const { code, room } = newRoom(rooms, { hostName: 'Mars' });
        return json(res, 201, { code, token: room.host, side: 'jp' });
      }
      const match = /^\/online\/rooms\/([a-f0-9]{10})(?:\/(join|commit|reveal|finish|phase|checkpoint|screen|answer|chat|save))?$/.exec(pathname);
      if (match) {
        const [, code, action] = match;
        const limits = { checkpoint: 768 * 1024, screen: 240 * 1024, chat: 4096 };
        const body = method === 'POST' && action !== 'join' ? await readJson(req, limits[action]) : {};
        const room = getRoom(rooms, code);
        if (action === 'join' && method === 'POST') {
          if (room.listed) deny(409, 'joinFromLobby');
          joinRoom(room, 'Hercule');
          return json(res, 200, { code, token: room.guest, side: 'us' });
        }
        const side = roomSeat(req, room);
        if (method === 'GET' && url.searchParams.get('watch') === '1') {
          if (!action) return json(res, 200, siteRoom(room, null, code));
          if (action === 'chat') return json(res, 200, readChat(room, url.searchParams.get('after')));
        }
        if (!side) deny(403, 'invalidSeat');
        room.expires = Date.now() + lifetime;
        if (!action && method === 'GET') return json(res, 200, siteRoom(room, side, code));
        if (action === 'chat') {
          if (method === 'GET') return json(res, 200, readChat(room, url.searchParams.get('after')));
          if (method === 'POST') return json(res, 201, sendChat(room, side, body));
        }
        if (action === 'save' && method === 'GET') {
          if (!room.board) deny(409, 'saveUnavailable');
          if (room.board.gameEnded) deny(409, 'saveFinished');
          return json(res, 200, { format: saveFormat, version: 1, game, scenario, seat: 'allies',
            savedAt: new Date().toISOString(), hostName: room.hostName, name: room.name,
            comment: room.comment, snapshot: room.board });
        }
        if (method !== 'POST') deny(405, 'methodNotAllowed');
        if (!room.guest) deny(409, 'waitingForGuest');
        if (['phase', 'checkpoint', 'screen'].includes(action) && side !== 'jp') deny(403, 'hostRequired');
        if (action === 'phase') return json(res, 200, nextPhase(room, body, code));
        if (action === 'checkpoint') {
          requirePhase(room, body);
          if (room.phaseComplete) {
            return json(res, 200, { ok: true, boardRevision: room.boardRevision, screenRevision: room.screenRevision });
          }
          if (room.screen?.kind === 'prompt' && room.answer === null) deny(409, 'answerPending');
          room.board = savedBoard(body.board, room);
          room.boardRevision++;
          room.phaseComplete = true;
          clearScreen(room);
          return json(res, 200, { ok: true, boardRevision: room.boardRevision, screenRevision: room.screenRevision });
        }
        if (action === 'screen') {
          requirePhase(room, body);
          if (room.phaseComplete) deny(409, 'stalePhase');
          if (body.screen === null) {
            clearScreen(room);
          } else {
            const screen = publicScreen(body.screen);
            if (room.screen?.kind === 'prompt' && room.answer === null) {
              if (JSON.stringify(screen) !== JSON.stringify(room.screen)) deny(409, 'answerPending');
            } else {
              room.screen = screen;
              room.answer = null;
              room.screenRevision++;
            }
          }
          return json(res, 200, { screenRevision: room.screenRevision });
        }
        if (action === 'answer') {
          if (!room.screen || room.screen.kind !== 'prompt' || body.id !== room.screenRevision) deny(409, 'stalePrompt');
          if (side !== room.screen.seat) deny(403, 'invalidSeat');
          if (!Number.isSafeInteger(body.index) || body.index < 0 || body.index >= room.screen.options.length) deny(400, 'invalidAnswer');
          if (room.answer !== null && room.answer !== body.index) deny(409, 'alreadyAnswered');
          room.answer = body.index;
          return json(res, 200, { ok: true });
        }
        if (room.phase !== 'moveNote') deny(409, 'stalePhase');
        if (action === 'finish') {
          if (!room.plots.orders()) deny(409, 'movementNotReady');
          if (body.turn !== undefined && room.turn !== body.turn) deny(409, 'stalePhase');
          room.finished.add(side);
          return json(res, 200, { ok: true });
        }
        if (action === 'commit' || action === 'reveal') {
          const plots = room.plots;
          if (!plots.matches(body, side)) deny(409, 'stalePhase');
          if (action === 'commit') plots.acceptCommitment(body, side);
          else {
            // Scenario 10 begins with one ship on each side. Later turns can have no surviving ship.
            if (!Array.isArray(body.plots) || body.plots.length > 1 ||
                body.plots.some(plot => !plot || plot.shipIndex !== 0)) {
              deny(400, 'invalidFleet');
            }
            await plots.acceptReveal(body, side);
          }
          return json(res, 200, { ok: true });
        }
        deny(405, 'methodNotAllowed');
      }
      if (method !== 'GET' && method !== 'HEAD') deny(405, 'methodNotAllowed');
      if (pathname === '/') {
        res.writeHead(302, { Location: '/wsm_hub.html?online=1' });
        return res.end();
      }
      if (pathname.split('/').some(segment => segment.startsWith('.')) || /[\\\u0000-\u001f]/.test(pathname)) deny(404, 'notFound');
      const type = types[path.extname(pathname).toLowerCase()];
      const shared = ['/report-image.js', '/report-limit.js', '/game-analytics.js', '/board-zoom.js'].includes(pathname) ||
        pathname.startsWith('/vendor/html2canvas/') || pathname.startsWith('/online-lobby/');
      const root = shared ? path.dirname(__dirname) : __dirname;
      const asset = path.resolve(root, '.' + pathname);
      if (!type || !asset.startsWith(root + path.sep)) deny(404, 'notFound');
      const resolved = await realpath(asset);
      if (!resolved.startsWith(root + path.sep)) deny(404, 'notFound');
      const content = await readFile(resolved);
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(method === 'HEAD' ? undefined : content);
    } catch (error) {
      if (!res.headersSent) {
        const status = error instanceof HttpError ? error.status : error.code === 'ENOENT' ? 404 : 400;
        json(res, status, { error: error instanceof HttpError ? error.code : status === 404 ? 'notFound' : 'invalidRequest' });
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
