import { createLobbyHandler } from './lobby-core.mjs?v=push-20261218';
import { createBrowserUpFrontSaveKey } from './lobby-browser-runtime.mjs';
import { createSailHandler, exportSailRoom, importSailRoom } from '../帆船の戦い/wsm_online_core.mjs';

const hostKey = (prefix, id) => prefix + 'firebaseLobbyHost:v1:' + id;
const mainRoomsPath = '/api/rooms';
const sailRoomsPath = '/online/lobby-rooms';
const mainRoomPath = /^\/api\/rooms\/([a-f0-9]{16})(?:\/[^/]+)?$/;
const sailRoomPath = /^\/online\/(?:lobby-rooms|rooms)\/([a-f0-9]{10})(?:\/[^/]+)?$/;
const listingWait = 4000;
const jsonHeaders = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

function roomId(path) {
  return (mainRoomPath.exec(path) || sailRoomPath.exec(path))?.[1];
}

function isSailRoom(id) {
  return id.length === 10;
}

function json(status, value) {
  return { status, body: JSON.stringify(value) };
}

function successful(result) {
  return result.status >= 200 && result.status < 300;
}

function asResponse(result) {
  return new Response(result.body, { status: result.status, headers: jsonHeaders });
}

async function runHandler(handler, input, host) {
  const payload = input.body ? new TextEncoder().encode(input.body) : null;
  const request = {
    url: input.url,
    method: input.method,
    headers: {
      host,
      ...(payload ? { 'content-type': 'application/json' } : {}),
      ...(input.token ? { authorization: 'Bearer ' + input.token } : {}),
    },
    resume() {},
    async *[Symbol.asyncIterator]() {
      if (payload) yield payload;
    },
  };
  let response;
  const handled = await handler(request, {
    writeHead(status) { response = { status, body: '' }; },
    end(body = '') { response.body = String(body); },
  });
  return handled && response ? response : json(404, { error: 'notFound' });
}

export function ownsFirebaseRoom(storage, id, prefix = '') {
  try {
    return /^[a-f0-9]{10}(?:[a-f0-9]{6})?$/.test(id || '') && Boolean(storage.getItem(hostKey(prefix, id)));
  } catch {
    return false;
  }
}

export function createFirebaseLobbyBridge({
  transport, storage, origin, credentialPrefix = '', upFrontSaveKey = createBrowserUpFrontSaveKey(),
}) {
  const regularRooms = new Map();
  const sailingRooms = new Map();
  const regular = createLobbyHandler({ rooms: regularRooms, upFrontSaveKey, hostOnlyUpFrontSave: true });
  const sail = createSailHandler({ rooms: sailingRooms });
  const authorities = new Map();
  const listedRooms = new Map();
  const host = new URL(origin).host;
  const sessionKey = id => hostKey(credentialPrefix, id);

  function retainHost(id) {
    const snapshot = isSailRoom(id)
      ? exportSailRoom(sailingRooms, id)
      : JSON.stringify(regularRooms.get(id));
    if (!snapshot) {
      storage.removeItem(sessionKey(id));
      return;
    }
    storage.setItem(sessionKey(id), snapshot);
  }

  function restoreHost(id) {
    const snapshot = storage.getItem(sessionKey(id));
    if (!snapshot) return false;
    if (isSailRoom(id)) {
      importSailRoom(sailingRooms, id, snapshot);
    } else {
      const room = JSON.parse(snapshot);
      if (room?.id !== id) throw new Error('Invalid local room');
      regularRooms.set(id, room);
    }
    return true;
  }

  async function directoryRow(id) {
    const sailRoom = isSailRoom(id);
    const result = await runHandler(sailRoom ? sail : regular, {
      method: 'GET', url: sailRoom ? sailRoomsPath : mainRoomsPath,
    }, host);
    return JSON.parse(result.body).rooms?.find(room => room.id === id);
  }

  async function updateRoom(id, local) {
    try {
      retainHost(id);
    } catch {
      // Keep the active game running if browser storage fills up.
      try { storage.removeItem(sessionKey(id)); } catch { /* Storage is unavailable. */ }
    }
    if (!(isSailRoom(id) ? sailingRooms : regularRooms).has(id)) {
      listedRooms.delete(id);
      if (local) await transport.removeRoom(id);
      return true;
    }
    const previous = listedRooms.get(id);
    const row = await directoryRow(id) || (previous && { ...previous, status: 'finished' });
    if (row && JSON.stringify(row) !== JSON.stringify(previous)) {
      await transport.publishRoom(id, row);
      listedRooms.set(id, row);
    }
    if (local) await transport.invalidateRoom(id);
    return false;
  }

  function startHost(id) {
    if (authorities.has(id)) return authorities.get(id);
    if (!ownsFirebaseRoom(storage, id, credentialPrefix)) return Promise.resolve(null);
    const active = (async () => {
      if (!(isSailRoom(id) ? sailingRooms : regularRooms).has(id) && !restoreHost(id)) return null;
      listedRooms.set(id, await directoryRow(id));
      const handler = isSailRoom(id) ? sail : regular;
      let operations = Promise.resolve();
      const dispatch = (input, local = false) => {
        const url = new URL(input.url, origin);
        if (url.origin !== origin || roomId(url.pathname) !== id) {
          return Promise.resolve(json(404, { error: 'notFound' }));
        }
        const action = operations.then(async () => {
          const result = await runHandler(handler, { ...input, url: url.pathname + url.search }, host);
          if (input.method !== 'GET' && successful(result)) {
            // The game operation has succeeded even if an auxiliary listing write fails.
            // A listing write can wait for a long time while the network is down; it must
            // not hold back the reply and every later request (the chat stopped this way).
            const removed = !(isSailRoom(id) ? sailingRooms : regularRooms).has(id);
            const update = updateRoom(id, local).catch(() => false);
            const closed = removed ? await update
              : await Promise.race([update, new Promise(resolve => setTimeout(resolve, listingWait, false))]);
            if (closed) return { ...result, closed: true };
          }
          return result;
        });
        operations = action.catch(() => {});
        return action;
      };
      return { dispatch, stop: await transport.hostRoom(id, dispatch) };
    })();
    authorities.set(id, active);
    active.catch(() => authorities.delete(id));
    return active;
  }

  async function createRoom(input, useSail) {
    const result = await runHandler(useSail ? sail : regular, input, host);
    if (!successful(result)) return result;
    const { id } = JSON.parse(result.body);
    try {
      retainHost(id);
      const row = await directoryRow(id);
      if (!row) throw new Error('Room is missing from the directory');
      await transport.reserveRoom(id, row);
      listedRooms.set(id, row);
    } catch {
      (useSail ? sailingRooms : regularRooms).delete(id);
      try { storage.removeItem(sessionKey(id)); } catch { /* Storage is unavailable. */ }
      return json(503, { error: 'roomUnavailable', message: '部屋を作れませんでした。接続とブラウザーの保存設定を確認してください。' });
    }
    return result;
  }

  async function fetchRoom(path, options = {}) {
    const url = new URL(path, origin);
    const { pathname } = url;
    if (url.origin !== origin) return asResponse(json(404, { error: 'notFound' }));
    const method = (options.method || 'GET').toUpperCase();
    const bearer = new Headers(options.headers).get('authorization');
    const input = { method, url: pathname + url.search, token: bearer?.match(/^Bearer ([a-f0-9]{48})$/i)?.[1] || '', body: options.body || '' };
    options.signal?.throwIfAborted();
    try {
      const listing = pathname === mainRoomsPath || pathname === sailRoomsPath;
      if (method === 'GET' && listing) {
        const rows = await transport.listRooms();
        return asResponse(json(200, { rooms: rows.filter(room => (room.game === 'sail') === (pathname === sailRoomsPath)) }));
      }
      if (method === 'POST' && (listing || pathname === mainRoomsPath + '/restore' || pathname === sailRoomsPath + '/restore')) {
        return asResponse(await createRoom(input, pathname.startsWith('/online/')));
      }
      const id = roomId(pathname);
      if (id) {
        const owner = await startHost(id);
        options.signal?.throwIfAborted();
        return asResponse(owner
          ? await owner.dispatch(input, true)
          : await transport.request(id, input, { signal: options.signal }));
      }
      return asResponse(json(404, { error: 'notFound' }));
    } catch (error) {
      if (options.signal?.aborted) throw error;
      return asResponse(json(error.status === 404 || error.status === 410 ? error.status : 503, {
        error: error.code || 'firebaseUnavailable', message: '共通ロビーに接続できませんでした。',
      }));
    }
  }

  return { fetch: fetchRoom, startHost };
}
