const sdkBase = 'https://www.gstatic.com/firebasejs/13.4.0/';
const namespace = 'commonLobbyV1';
const roomPattern = /^(?:[a-f0-9]{10}|[a-f0-9]{16})$/;
const apiRoute = /^\/(?:api\/rooms|online\/(?:lobby-)?rooms)\/([a-f0-9]+)(?:\/[a-z0-9-]+)?(?:\?[^#]*)?$/;
const hour = 60 * 60 * 1000;
const leaseDuration = 60_000;
const renewEvery = 15_000;
const payloadLimit = 4 * 1024 * 1024;
const replySize = new TextEncoder();

async function loadSdk() {
  const parts = await Promise.all(['app', 'auth', 'database'].map(name => import(sdkBase + 'firebase-' + name + '.js')));
  return Object.assign({}, ...parts);
}

function roomId(value) {
  if (typeof value !== 'string' || !roomPattern.test(value)) throw new TypeError('Invalid lobby room ID');
  return value;
}

function metadata(value) {
  const seats = {};
  for (const side of ['allies', 'axis']) {
    const seat = value.seats?.[side];
    if (seat) seats[side] = { name: seat.name };
  }
  return { game: value.game, scenario: value.scenario, status: value.status, name: value.name, comment: value.comment ?? '', seats };
}

function roomPreview(id, value) {
  const data = metadata(value);
  return { id, ...data, seats: { allies: data.seats.allies ?? null, axis: data.seats.axis ?? null } };
}

function smallReply(status, code, message) {
  return { status, body: JSON.stringify({ error: code, message }) };
}

function requestBody(id, value) {
  const { method = 'GET', url, token = '', body = '' } = value;
  if (!['GET', 'POST', 'DELETE'].includes(method) || typeof url !== 'string' || url.length > 512 ||
      apiRoute.exec(url)?.[1] !== id || typeof token !== 'string' || token.length > 128 ||
      typeof body !== 'string' || replySize.encode(body).length > payloadLimit ||
      (method === 'GET' && body)) {
    throw new TypeError('Invalid lobby request');
  }
  return { method, url, token, body };
}

function safeReply(value) {
  if (!Number.isInteger(value?.status) || value.status < 200 || value.status > 599 ||
      typeof value.body !== 'string' || replySize.encode(value.body).length > payloadLimit) {
    return smallReply(413, 'replyTooLarge', '共通ロビーで送れるデータの上限を超えました。');
  }
  return { status: value.status, body: value.body };
}

function base64(bytes) {
  let binary = '';
  for (let at = 0; at < bytes.length; at += 8192) {
    binary += String.fromCharCode(...bytes.subarray(at, at + 8192));
  }
  return btoa(binary);
}

async function packReply(reply, allowGzip) {
  if (allowGzip && reply.body.length >= 1024 && typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([reply.body]).stream().pipeThrough(new CompressionStream('gzip'));
      const packed = base64(new Uint8Array(await new Response(stream).arrayBuffer()));
      if (packed.length < reply.body.length) return { ...reply, body: packed, gzip: true };
    } catch {
      // The requesting browser can always read an uncompressed reply.
    }
  }
  return { ...reply, gzip: false };
}

async function unpackReply(value) {
  if (!value.gzip) return safeReply(value);
  const bytes = Uint8Array.from(atob(value.body), character => character.charCodeAt(0));
  const output = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let body = '';
  try {
    for (;;) {
      const chunk = await output.read();
      if (chunk.done) break;
      total += chunk.value.length;
      if (total > payloadLimit) throw new Error('Compressed room reply is too large');
      body += decoder.decode(chunk.value, { stream: true });
    }
    return safeReply({ status: value.status, body: body + decoder.decode() });
  } finally {
    await output.cancel().catch(() => {});
  }
}

function untilAbort(promise, signal) {
  if (signal.aborted) {
    void promise.catch(() => {});
    return Promise.reject(signal.reason);
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

async function openHostLock(name, signal) {
  const locks = globalThis.navigator?.locks;
  if (!locks) return () => {};
  let finish;
  const hold = new Promise(resolve => { finish = resolve; });
  await new Promise((resolve, reject) => {
    locks.request(name, { ifAvailable: true }, async lock => {
      if (!lock) {
        reject(new Error('同じブラウザーでこの部屋をすでに開いています。'));
        return;
      }
      resolve();
      await hold;
    }).catch(reject);
  });
  if (signal?.aborted) {
    finish();
    throw signal.reason;
  }
  return finish;
}

// The same owner browser keeps its anonymous UID across lobby and game navigation.
export async function connectFirebaseLobby(config, options = {}) {
  if (!config?.databaseURL || !config?.projectId || (!config.apiKey && !options.emulator)) {
    throw new TypeError('Firebase 共通ロビーの設定が見つかりません。');
  }
  const sdk = options.sdk || await loadSdk();
  const app = sdk.initializeApp(config, options.appName || 'common-game-lobby');
  const auth = sdk.getAuth(app);
  const database = sdk.getDatabase(app);
  if (options.emulator) {
    const { authUrl = 'http://127.0.0.1:9099', databaseHost = '127.0.0.1', databasePort = 9000 } = options.emulator;
    sdk.connectAuthEmulator(auth, authUrl, { disableWarnings: true });
    sdk.connectDatabaseEmulator(database, databaseHost, databasePort);
  }
  await auth.authStateReady();
  const user = auth.currentUser || (await sdk.signInAnonymously(auth)).user;
  if (!user.isAnonymous) throw new Error('Firebase 共通ロビーには匿名ログインが必要です。');
  return createFirebaseTransport(sdk, database, user.uid, options);
}

export function createFirebaseTransport(sdk, database, uid, options = {}) {
  const root = sdk.ref(database, namespace);
  const at = (path, id, client) => sdk.child(root, [path, id, client].filter(Boolean).join('/'));
  const idFor = options.makeId || (() => crypto.randomUUID());
  const hosts = new Map();
  const localQueues = new Map();
  const updateSignals = new Map();
  const responseCache = new Map();
  let offset = 0;
  let pruneAfter = 0;
  const now = () => (options.now || Date.now)() + offset;
  const transactionOptions = { applyLocally: false };
  const watchOffset = sdk.onValue(sdk.ref(database, '.info/serverTimeOffset'), entry => {
    const value = entry.val();
    if (typeof value === 'number') offset = value;
  });
  const get = async ref => (await sdk.get(ref)).val();
  function observe(ref) {
    let stop;
    const ready = new Promise((resolve, reject) => {
      // Keep a live listener so transaction callbacks start with the synced data.
      stop = sdk.onValue(ref, snapshot => resolve(snapshot.val()), reject);
    });
    return { ready, stop };
  }
  const catalog = id => at('catalog', id);
  // 履歴：部屋が立った・対局が始まった・終わった時刻を、部屋の一覧とは別に30日残す（ロビー見張り番が読む）
  const history = id => at('history', id);
  const historyDays = 30 * 24 * hour;
  function historyFields(value) {
    const data = metadata(value);
    const fields = { name: data.name, comment: data.comment };
    if (Object.keys(data.seats).length) fields.seats = data.seats;
    return { data, fields };
  }
  async function recordHistory(id, value, created) {
    const ref = history(id);
    const { data, fields } = historyFields(value);
    if (created) {
      await sdk.set(ref, { game: data.game, owner: uid, createdAt: now(), ...fields,
        ...(data.status === 'playing' ? { startedAt: now() } : {}) });
      return;
    }
    const saved = await get(ref);
    if (saved?.owner !== uid) return;
    if (data.status === 'playing' && !saved.startedAt) fields.startedAt = now();
    if (data.status === 'finished' && !saved.finishedAt) fields.finishedAt = now();
    await sdk.update(ref, fields);
  }
  const cleanupPaths = id => Object.fromEntries(['catalog', 'inbox', 'outbox', 'changes'].map(path => [path + '/' + id, null]));

  async function pruneExpired() {
    const expired = sdk.query(catalog(), sdk.orderByChild('activeUntil'), sdk.endAt(now() - hour - 1000), sdk.limitToFirst(20));
    const rows = await get(expired);
    await Promise.all(Object.keys(rows || {}).filter(id => roomPattern.test(id)).map(id => sdk.update(root, cleanupPaths(id))));
    const old = sdk.query(history(), sdk.orderByChild('createdAt'), sdk.endAt(now() - historyDays - 1000), sdk.limitToFirst(20));
    const records = await get(old).catch(() => null);
    await Promise.all(Object.keys(records || {}).filter(id => roomPattern.test(id)).map(id => sdk.set(history(id), null).catch(() => {})));
  }

  async function listRooms() {
    if (now() >= pruneAfter) {
      pruneAfter = now() + 5 * 60_000;
      void pruneExpired().catch(() => {});
    }
    const active = sdk.query(catalog(), sdk.orderByChild('activeUntil'), sdk.startAt(now()), sdk.limitToFirst(100));
    const rows = await get(active);
    return Object.entries(rows || {}).filter(([id, row]) =>
      roomPattern.test(id) && row.host && row.activeUntil > now() && row.status !== 'finished')
      .map(([id, row]) => roomPreview(id, row));
  }

  async function reserveRoom(id, value) {
    const ref = catalog(roomId(id));
    const result = await sdk.runTransaction(ref, previous => {
      if (previous !== null) return undefined;
      return { ...metadata(value), owner: uid, activeUntil: now() + leaseDuration };
    }, transactionOptions);
    if (!result.committed) throw new Error('この部屋番号はすでに使用されています。');
    void recordHistory(roomId(id), value, true).catch(() => {});
  }

  async function publishRoom(id, value) {
    const next = metadata(value);
    const ref = catalog(roomId(id));
    const saved = await get(ref);
    if (saved?.owner !== uid) return;
    if (JSON.stringify(metadata(saved)) === JSON.stringify(next)) return;
    await sdk.update(ref, next);
    void recordHistory(roomId(id), value, false).catch(() => {});
  }

  function invalidateRoom(id) {
    const host = hosts.get(roomId(id));
    if (!host) return Promise.resolve();
    responseCache.delete(id);
    return sdk.set(at('changes', id), { epoch: host.epoch, stamp: idFor() });
  }

  async function removeRoom(id) {
    await sdk.update(root, cleanupPaths(roomId(id)));
    responseCache.delete(id);
  }

  function ownerTabId(id) {
    if (!globalThis.navigator?.locks) return idFor();
    try {
      const key = namespace + '-owner-tab-' + id;
      const value = sessionStorage.getItem(key) || idFor();
      sessionStorage.setItem(key, value);
      return value;
    } catch {
      return idFor();
    }
  }

  async function hostRoom(id, dispatch, { signal } = {}) {
    roomId(id);
    if (hosts.has(id)) throw new Error('この部屋はすでに開かれています。');
    const releaseLock = await openHostLock(namespace + '-host-' + id, signal);
    const holder = ownerTabId(id);
    const epoch = idFor();
    const ref = catalog(id);
    const directory = observe(ref);
    let stopped = false;
    let closing = false;
    let cancelAdded = () => {};
    let cancelChanged = () => {};
    let timer;
    let processing = Promise.resolve();
    const handled = new Map();
    async function stop() {
      if (stopped) return;
      stopped = true;
      cancelAdded();
      cancelChanged();
      clearInterval(timer);
      signal?.removeEventListener('abort', stop);
      if (hosts.get(id)?.epoch === epoch) hosts.delete(id);
      releaseLock();
      await sdk.runTransaction(ref, row => {
        if (row?.host?.epoch !== epoch) return undefined;
        return { ...row, host: null, activeUntil: now() + leaseDuration };
      }, transactionOptions).catch(() => {});
      directory.stop();
    }

    try {
      const previous = await (signal ? untilAbort(directory.ready, signal) : directory.ready);
      if (previous?.owner !== uid || previous.activeUntil < now() - hour) throw new Error('この部屋を再開できません。');
      const lease = await sdk.runTransaction(ref, row => {
        if (row?.owner !== uid || (row.host && row.activeUntil > now() && row.host.holder !== holder)) return undefined;
        return { ...row, host: { holder, epoch }, activeUntil: now() + leaseDuration };
      }, transactionOptions);
      if (!lease.committed) throw new Error('この部屋は別の画面で開かれています。');
      hosts.set(id, { epoch, stop });
      if (signal?.aborted) throw signal.reason;
      signal?.addEventListener('abort', stop, { once: true });
      await invalidateRoom(id);

      // Renew the lease on a timer, and also while serving requests: a background tab may run
      // its timers only once a minute, which let the lease lapse and the room (and chat) stop.
      let renewedAt = now();
      let renewing = false;
      async function renew() {
        if (stopped || closing || renewing) return;
        renewing = true;
        try {
          const renewal = await sdk.runTransaction(ref, row => {
            if (row?.host?.epoch !== epoch) return undefined;
            return { ...row, activeUntil: now() + leaseDuration };
          }, transactionOptions);
          if (!renewal.committed) void stop();
          else renewedAt = now();
        } catch {
          // A disconnected browser may recover before its previous lease expires.
        } finally {
          renewing = false;
        }
      }

      async function serve(snapshot) {
        if (now() - renewedAt >= renewEvery) void renew();
        const sender = snapshot.key;
        const message = snapshot.val();
        if (stopped || closing || !message || message.expiresAt <= now() || handled.get(sender) === message.id) return;
        handled.set(sender, message.id);
        const current = await get(at('inbox', id, sender));
        if (stopped || current?.id !== message.id || current.expiresAt <= now()) return;
        let response;
        let closed = false;
        try {
          const result = await dispatch(requestBody(id, message));
          response = safeReply(result);
          closed = result.closed === true && response.status >= 200 && response.status < 300;
        } catch {
          response = smallReply(500, 'roomFailed', '部屋の処理に失敗しました。');
        }
        if (stopped) return;
        const packed = await packReply(response, message.gzip === true);
        if (stopped) return;
        const updates = { ['outbox/' + id + '/' + sender]: {
          id: message.id, epoch, ...packed,
        } };
        if (closed) {
          closing = true;
          clearInterval(timer);
          // Keep the acknowledgement readable while taking the room off the directory.
          updates['catalog/' + id + '/activeUntil'] = now();
          await sdk.update(root, updates).catch(() => {});
          setTimeout(async () => {
            const row = await get(ref).catch(() => null);
            if (row?.host?.epoch === epoch && row.activeUntil <= now()) {
              await removeRoom(id).catch(() => {});
            }
            void stop();
          }, 25_000);
          return;
        }
        if (message.method !== 'GET' && response.status >= 200 && response.status < 300) {
          updates['changes/' + id] = { epoch, stamp: idFor() };
          responseCache.delete(id);
        }
        await sdk.update(root, updates).catch(() => {});
      }

      function queue(snapshot) {
        processing = processing.then(() => serve(snapshot)).catch(() => {});
      }

      cancelAdded = sdk.onChildAdded(at('inbox', id), queue, () => { void stop(); });
      cancelChanged = sdk.onChildChanged(at('inbox', id), queue, () => { void stop(); });
      timer = setInterval(renew, renewEvery);
      return stop;
    } catch (error) {
      void stop();
      throw error;
    }
  }

  function changeSignal(id) {
    if (updateSignals.has(id)) return updateSignals.get(id);
    const signal = { value: null, stop: null, listeners: new Set() };
    signal.stop = sdk.onValue(at('changes', id), snapshot => {
      const value = snapshot.val()?.stamp ?? null;
      if (value !== signal.value) {
        signal.value = value;
        responseCache.delete(id);
        // 部屋が変わったら、見ている画面にすぐ知らせる（定期的に見に行くのを待たない）
        for (const listener of signal.listeners) {
          try { listener(value); } catch { /* 画面の処理の失敗で知らせを止めない */ }
        }
      }
    }, () => {
      signal.value = null;
      responseCache.delete(id);
    });
    updateSignals.set(id, signal);
    return signal;
  }

  async function exchange(id, data, signal) {
    const state = await untilAbort(get(catalog(id)), signal);
    if (!state?.host || state.activeUntil <= now()) {
      return smallReply(404, 'roomNotFound', '部屋が見つかりません。ロビーから開き直してください。');
    }
    const pendingRef = at('inbox', id, uid);
    const replyRef = at('outbox', id, uid);
    const pending = observe(pendingRef);
    const message = {
      id: idFor(), ...data, gzip: typeof DecompressionStream === 'function', expiresAt: now() + 22_000,
    };
    let unsubscribe = () => {};
    let resolveReply;
    let rejectReply;
    const reply = new Promise((resolve, reject) => { resolveReply = resolve; rejectReply = reject; });
    // Handle subscription errors even while the request write is pending.
    reply.catch(() => {});
    let reading = false;
    try {
      unsubscribe = sdk.onValue(replyRef, entry => {
        const value = entry.val();
        if (value?.id === message.id && !reading) {
          reading = true;
          void unpackReply(value).then(resolveReply, rejectReply);
        }
      }, rejectReply);
      await untilAbort(pending.ready, signal);
      const operation = sdk.runTransaction(pendingRef, previous => {
        if (previous && previous.expiresAt > now()) return undefined;
        return message;
      }, transactionOptions);
      const claimed = await untilAbort(operation, signal);
      if (!claimed.committed) return smallReply(409, 'roomBusy', '同じ部屋の通信を処理中です。');
      return await untilAbort(reply, signal);
    } finally {
      // Don't remove a newer request or reply if this browser timed out.
      const cleanup = Promise.all([pendingRef, replyRef].map(ref => sdk.runTransaction(ref,
        row => row?.id === message.id ? null : undefined, transactionOptions).catch(() => {})));
      await untilAbort(cleanup, AbortSignal.timeout(1500)).catch(() => {});
      pending.stop();
      unsubscribe();
    }
  }

  function request(id, value, { signal: suppliedSignal, timeoutMs = 18_000 } = {}) {
    roomId(id);
    const data = requestBody(id, value);
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = suppliedSignal ? AbortSignal.any([suppliedSignal, timeout]) : timeout;
    const cacheable = data.method === 'GET' && !/\/save(?:\?|$)/.test(data.url);
    async function perform() {
      if (signal.aborted) throw signal.reason;
      const changes = changeSignal(id);
      const previous = changes.value;
      const key = JSON.stringify([data.url, data.token]);
      const cached = responseCache.get(id)?.get(key);
      if (cacheable && cached?.stamp === previous && previous && cached.expiresAt > now()) return cached.value;
      const value = await exchange(id, data, signal);
      if (cacheable && value.status === 200 && previous && previous === changes.value) {
        let entries = responseCache.get(id);
        if (!entries || entries.size >= 100) responseCache.set(id, entries = new Map());
        entries.set(key, { value, stamp: previous, expiresAt: now() + 10_000 });
      }
      return value;
    }
    const task = (localQueues.get(id) || Promise.resolve()).then(perform);
    const finished = task.catch(() => {});
    localQueues.set(id, finished);
    void finished.then(() => { if (localQueues.get(id) === finished) localQueues.delete(id); });
    return untilAbort(task, signal);
  }

  // 部屋が変わった知らせを受け取る（相手の操作・チャット・戦闘の画面など）
  function watchRoom(id, listener) {
    roomId(id);
    const signal = changeSignal(id);
    signal.listeners.add(listener);
    return () => signal.listeners.delete(listener);
  }

  // ロビー共通のチャット：部屋の外でも中でも、同じ発言の流れを見る。部屋を開いた人のブラウザを通さず、直接読み書きする
  const talkRoot = () => sdk.child(root, 'talk');
  const talkDays = 3 * 24 * hour;
  async function sendTalk({ name, text, game = '', seat = '', room = '' }) {
    const ref = sdk.push(talkRoot());
    const entry = {
      name: String(name || '').slice(0, 40), text: String(text || '').slice(0, 1000), uid, at: sdk.serverTimestamp(),
      game: String(game || '').slice(0, 20), seat: String(seat || '').slice(0, 10), room: String(room || '').slice(0, 16),
    };
    await sdk.set(ref, entry);
    return { id: ref.key, ...entry, at: now() };
  }
  function watchTalk(listener) {
    const recent = sdk.query(talkRoot(), sdk.orderByChild('at'), sdk.limitToLast(100));
    const stop = sdk.onChildAdded(recent, snapshot => {
      const value = snapshot.val();
      if (!value || typeof value.text !== 'string') return;
      try { listener({ id: snapshot.key, ...value, mine: value.uid === uid }); } catch { /* 表示の失敗で止めない */ }
    }, () => {});
    // 古い発言（3日より前）は、見た人が片付ける
    void (async () => {
      const old = sdk.query(talkRoot(), sdk.orderByChild('at'), sdk.endAt(now() - talkDays), sdk.limitToFirst(50));
      const rows = await get(old).catch(() => null);
      await Promise.all(Object.keys(rows || {}).map(key => sdk.set(sdk.child(talkRoot(), key), null).catch(() => {})));
    })();
    return stop;
  }

  async function close() {
    watchOffset();
    for (const signal of updateSignals.values()) signal.stop();
    updateSignals.clear();
    responseCache.clear();
    await Promise.all([...hosts.values()].map(host => host.stop()));
  }

  return { uid, listRooms, reserveRoom, publishRoom, removeRoom, hostRoom, request, invalidateRoom, watchRoom, sendTalk, watchTalk, close };
}
