import { createLobbyHandler } from './lobby-core.mjs';
import { createSailHandler } from '../帆船の戦い/wsm_online_core.mjs';

const protocol = 'was-direct-v1';
const maxRequestBytes = 800 * 1024;
const maxResponseChars = 1200 * 1024;
const maxPendingRequests = 24;
const requestTimeout = 10_000;
const encoder = new TextEncoder();
const seats = new Set(['allies', 'axis']);
const responseHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

const games = {
  'war-at-sea': {
    tag: 'WAS',
    lobby: '/api/rooms',
    room: '/api/rooms',
    id: /^[a-f0-9]{16}$/,
    saveFormat: 'war-at-sea-online-save',
    createHandler: createLobbyHandler,
    actions: {
      '': ['GET'], chat: ['GET', 'POST'], save: ['GET'], state: ['POST'], prompt: ['POST', 'DELETE'],
      answer: ['POST'], plans: ['GET', 'POST', 'DELETE'], 'plan-answer': ['POST'],
      dice: ['GET', 'POST', 'DELETE'], 'combat-view': ['GET', 'POST'],
    },
  },
  sail: {
    tag: 'SAIL',
    lobby: '/online/lobby-rooms',
    room: '/online/rooms',
    id: /^[a-f0-9]{10}$/,
    saveFormat: 'sail-online-save',
    createHandler: createSailHandler,
    actions: {
      '': ['GET'], chat: ['GET', 'POST'], save: ['GET'],
      commit: ['POST'], reveal: ['POST'], finish: ['POST'], phase: ['POST'],
      checkpoint: ['POST'], screen: ['POST'], answer: ['POST'],
    },
  },
};

function jsonError(status, error, message) {
  return { status, body: JSON.stringify({ error, message }) };
}

function response(result) {
  return new Response(result.body, { status: result.status, headers: responseHeaders });
}

function nameOf(value) {
  if (typeof value !== 'string') throw new Error('Enter a name for the match.');
  const name = value.trim().normalize('NFC');
  if (!name || name.length > 40 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new Error('Enter a name of 1 to 40 characters.');
  }
  return name;
}

function matchingCode(code, tag, kind) {
  const prefix = `DIRECT1-${tag}-${kind}-`;
  const value = typeof code === 'string' ? code.trim() : '';
  const signal = value.slice(prefix.length);
  if (!value.startsWith(prefix) || !/^[a-zA-Z0-9_-]{1,65536}$/.test(signal)) {
    throw new Error('The connection code does not match this game or this step.');
  }
  return signal;
}

function seatCredentials(game, config, value, matchId) {
  if (value?.game !== game || !config.id.test(value.id) || (matchId && value.id !== matchId) ||
      !/^[a-f0-9]{48}$/.test(value.token) || !seats.has(value.seat)) {
    throw new Error('The room did not return valid player credentials.');
  }
  return Object.freeze({ id: value.id, token: value.token, seat: value.seat, game });
}

function abortReason(signal) {
  return signal.reason ?? new DOMException('The request was aborted.', 'AbortError');
}

async function runHandler(handler, host, path, method, body, token) {
  const payload = body ? encoder.encode(body) : null;
  if (payload && payload.length > maxRequestBytes) {
    return jsonError(413, 'messageTooLarge', 'The request is too large.');
  }

  const request = {
    url: path,
    method,
    headers: {
      host,
      ...(payload ? { 'content-type': 'application/json', 'content-length': String(payload.length) } : {}),
      ...(token ? { authorization: 'Bearer ' + token } : {}),
    },
    resume() {},
    async *[Symbol.asyncIterator]() {
      if (payload) yield payload;
    },
  };
  let result;
  const handled = await handler(request, {
    writeHead(status) { result = { status, body: '' }; },
    end(value = '') { result.body = String(value); },
  });
  return handled && result ? result : jsonError(404, 'notFound', 'This endpoint is not in the direct match.');
}

function authorizedPath(origin, config, roomId, path, method) {
  if (typeof path !== 'string' || path.length > 180) return null;
  let url;
  try {
    url = new URL(path, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || url.username || url.password || url.hash) return null;
  const root = config.room + '/' + roomId;
  let action;
  if (url.pathname === root) action = '';
  else if (url.pathname.startsWith(root + '/')) action = url.pathname.slice(root.length + 1);
  if (!Object.hasOwn(config.actions, action) || !config.actions[action].includes(method)) return null;
  const filterable = method === 'GET' && ['chat', 'dice', 'combat-view'].includes(action);
  const query = [...url.searchParams];
  if (query.length && (!filterable || query.length !== 1 || query[0][0] !== 'after' || !/^\d{1,16}$/.test(query[0][1]))) {
    return null;
  }
  return url.pathname + url.search;
}

export function createDirectMatch({ game, role, origin, createTransport, onStatus } = {}) {
  if (!Object.hasOwn(games, game) || !['host', 'guest'].includes(role) || typeof createTransport !== 'function') {
    throw new TypeError('Choose a game, a valid role, and a direct transport.');
  }
  const site = new URL(origin);
  if (!['http:', 'https:'].includes(site.protocol)) throw new TypeError('The direct match requires a web origin.');
  const config = games[game];
  const handler = role === 'host' ? config.createHandler() : null;
  let hostCredentials;
  let guestCredentials;
  let ownCredentials;
  let guestName;
  let negotiating = false;
  let joined = false;
  let joining = false;
  let connected = false;
  let closed = false;
  let lastRequestNumber = 0;
  let lastRemoteRequestNumber = 0;
  let remoteRequests = 0;
  let operations = Promise.resolve();
  let resolveReady;
  let rejectReady;
  const pending = new Map();
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  ready.catch(() => {});

  function send(kind, fields) {
    return transport.send({ protocol, kind, ...fields });
  }

  function finishReady(credentials) {
    ownCredentials = credentials;
    joined = true;
    resolveReady(credentials);
  }

  function disconnect(error) {
    if (closed) return;
    closed = true;
    connected = false;
    rejectReady(error);
    for (const request of pending.values()) request.reject(error);
  }

  async function joinGuest(message) {
    if (joining || !hostCredentials) return;
    joining = true;
    try {
      if (message.game !== game) throw new Error('The invitation is for a different game.');
      const result = await runHandler(handler, site.host, config.lobby + '/' + hostCredentials.id + '/join',
        'POST', JSON.stringify({ name: nameOf(message.name) }));
      const detail = JSON.parse(result.body);
      if (result.status !== 200) throw new Error(detail.message || 'The game room could not be joined.');
      guestCredentials = seatCredentials(game, config, detail, hostCredentials.id);
      if (guestCredentials.seat === hostCredentials.seat) throw new Error('The room returned the same side for both players.');
      if (!send('joined', { credentials: guestCredentials })) throw new Error('Could not send the room information.');
      finishReady(hostCredentials);
    } catch (error) {
      send('join-error', { message: error.message });
      disconnect(error);
    }
  }

  function runOperation(path, method, body, credentials, signal) {
    const result = operations.then(() => {
      if (closed) throw new Error('The direct connection was closed.');
      if (signal?.aborted) throw abortReason(signal);
      return runHandler(handler, site.host, path, method, body, credentials.token);
    });
    operations = result.catch(() => {});
    return result;
  }

  async function answerRequest(message) {
    if (!joined || !guestCredentials || !Number.isSafeInteger(message.request) || message.request <= lastRemoteRequestNumber) return;
    lastRemoteRequestNumber = message.request;
    const reply = result => {
      if (result.body.length <= maxResponseChars &&
          send('response', { request: message.request, status: result.status, data: JSON.parse(result.body) })) return;
      send('response', {
        request: message.request, status: 503,
        data: { error: 'directUnavailable', message: 'The other browser could not send the game response.' },
      });
    };
    const { method, body = '' } = message;
    const path = authorizedPath(site.origin, config, guestCredentials.id, message.path, method);
    if (!path) {
      reply(jsonError(404, 'notFound', 'This endpoint is not in the direct match.'));
      return;
    }
    if (typeof body !== 'string' || body.length > maxRequestBytes) {
      reply(jsonError(413, 'messageTooLarge', 'The request is too large.'));
      return;
    }
    if (remoteRequests >= maxPendingRequests) {
      reply(jsonError(429, 'requestLimit', 'Too many requests are in progress.'));
      return;
    }
    remoteRequests++;
    try {
      // The remote side's credential is bound to this channel. Ignore any credentials in the packet.
      reply(await runOperation(path, method, body, guestCredentials));
    } catch {
      reply(jsonError(503, 'directUnavailable', 'The direct game connection is unavailable.'));
    } finally {
      remoteRequests--;
    }
  }

  function receive(message) {
    if (closed || message?.protocol !== protocol) return;
    if (role === 'host') {
      if (message.kind === 'join') void joinGuest(message);
      else if (message.kind === 'request') void answerRequest(message);
      return;
    }
    if (message.kind === 'joined' && !joined) {
      try {
        finishReady(seatCredentials(game, config, message.credentials));
      } catch (error) {
        disconnect(error);
      }
      return;
    }
    if (message.kind === 'join-error' && !joined) {
      disconnect(new Error('The other player could not add you to the room.'));
      return;
    }
    if (message.kind !== 'response') return;
    const request = pending.get(message.request);
    if (!request) return;
    const { status, data } = message;
    if (!Number.isInteger(status) || (status !== 200 && status !== 201 && (status < 400 || status > 599)) ||
        !data || typeof data !== 'object' || Array.isArray(data)) {
      request.reject(new Error('The other browser returned an invalid response.'));
      return;
    }
    request.resolve({ status, body: JSON.stringify(data) });
  }

  const transport = createTransport({
    onOpen() {
      if (closed) return;
      connected = true;
      if (role === 'guest' && !send('join', { game, name: guestName })) {
        disconnect(new Error('Could not send the join request.'));
      }
    },
    onMessage: receive,
    onStatus(status, message) {
      connected = status === 'connected';
      onStatus?.(status, message);
    },
    onClose(message) {
      disconnect(new Error(message || 'The direct connection was closed.'));
    },
  });

  function remoteFetch(path, method, body, signal) {
    if (pending.size >= maxPendingRequests) {
      return Promise.resolve(jsonError(429, 'requestLimit', 'Too many requests are in progress.'));
    }
    const requestNumber = ++lastRequestNumber;
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        pending.delete(requestNumber);
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
      };
      function abort() {
        cleanup();
        reject(abortReason(signal));
      }
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('The other browser did not respond.'));
      }, requestTimeout);
      pending.set(requestNumber, {
        resolve(value) { cleanup(); resolve(value); },
        reject(error) { cleanup(); reject(error); },
      });
      signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) {
        abort();
      } else if (!send('request', { request: requestNumber, path, method, body })) {
        pending.get(requestNumber)?.reject(new Error('Could not send the request to the other browser.'));
      }
    });
  }

  async function fetchMatch(path, options = {}) {
    const { signal } = options;
    if (signal?.aborted) throw abortReason(signal);
    if (!ownCredentials || !connected || closed) {
      return response(jsonError(503, 'directUnavailable', 'The direct game connection is unavailable.'));
    }
    const method = typeof options.method === 'string' ? options.method.toUpperCase() : 'GET';
    const body = options.body ?? '';
    const relativePath = authorizedPath(site.origin, config, ownCredentials.id, String(path), method);
    if (!relativePath) {
      return response(jsonError(404, 'notFound', 'This endpoint is not in the direct match.'));
    }
    if (typeof body !== 'string' || body.length > maxRequestBytes) {
      return response(jsonError(413, 'messageTooLarge', 'The request is too large.'));
    }
    const result = role === 'host'
      ? await runOperation(relativePath, method, body, ownCredentials, signal)
      : await remoteFetch(relativePath, method, body, signal);
    if (signal?.aborted) throw abortReason(signal);
    return response(result);
  }

  function begin(expectedRole) {
    if (role !== expectedRole || negotiating || closed) throw new Error('This direct connection is already in use.');
    negotiating = true;
  }

  return {
    async offer({ name, side, save } = {}) {
      begin('host');
      try {
        const restore = save !== undefined && save !== null;
        if (restore && (save.format !== config.saveFormat || save.game !== game)) {
          throw new Error('The save file is not for this game.');
        }
        const player = nameOf(name);
        const requestedSide = game === 'sail' ? 'allies' : side;
        if (!restore && !seats.has(requestedSide)) throw new Error('Choose a side.');
        const body = restore
          ? { save: { ...save, name: player, ...(game === 'sail' ? { hostName: player } : {}) } }
          : { game, scenario: 'standard', side: requestedSide, name: player, comment: '' };
        const result = await runHandler(handler, site.host, config.lobby + (restore ? '/restore' : ''),
          'POST', JSON.stringify(body));
        const detail = JSON.parse(result.body);
        if (result.status !== 201) throw new Error(detail.message || 'The direct game room could not be created.');
        hostCredentials = seatCredentials(game, config, detail);
        return `DIRECT1-${config.tag}-O-${await transport.offer()}`;
      } catch (error) {
        negotiating = Boolean(hostCredentials);
        if (hostCredentials) disconnect(error);
        throw error;
      }
    },
    async answer({ code, name } = {}) {
      const signal = matchingCode(code, config.tag, 'O');
      const player = nameOf(name);
      begin('guest');
      guestName = player;
      try {
        return `DIRECT1-${config.tag}-A-${await transport.answer(signal)}`;
      } catch (error) {
        negotiating = closed;
        throw error;
      }
    },
    acceptAnswer(code) {
      if (role !== 'host' || !hostCredentials || closed || joined) throw new Error('Create an invitation first.');
      return transport.acceptAnswer(matchingCode(code, config.tag, 'A'));
    },
    ready,
    fetch: fetchMatch,
    close() {
      disconnect(new Error('The direct connection was closed.'));
      transport.close();
    },
  };
}
