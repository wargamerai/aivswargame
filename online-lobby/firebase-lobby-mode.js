(() => {
  'use strict';

  const query = new URLSearchParams(location.search);
  const script = new URL(document.currentScript.src);
  const publicLobby = location.hostname === 'wargamerai.github.io' && document.currentScript.hasAttribute('data-public-lobby');
  if (query.get('firebase') !== '1' && !publicLobby) return;
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const requestedClient = query.get('firebaseTestClient');
  const testClient = loopback && /^[a-z0-9-]{1,24}$/i.test(requestedClient || '') ? requestedClient : null;
  const credentialPrefix = 'firebaseLobby:' + (loopback ? 'local:' + (testClient || 'default') : 'public') + ':';
  const ownerKey = id => credentialPrefix + 'firebaseLobbyHost:v1:' + id;
  const importLocal = name => import(new URL(name, script));
  const ready = Promise.all([
    importLocal('firebase-deployment.mjs?v=spark-public-v1'),
    importLocal('firebase-lobby-bridge.mjs?v=push-20261218'),
    importLocal('firebase-transport.mjs?v=push-20261218'),
  ]).then(async ([deployment, bridge, firebase]) => {
    const settings = loopback ? {
      config: {
        apiKey: 'demo-common-lobby-key',
        appId: '1:123456789:web:demo-common-lobby',
        projectId: 'demo-common-lobby',
        databaseURL: 'https://demo-common-lobby-default-rtdb.firebaseio.com',
      },
      options: {
        emulator: { authUrl: 'http://127.0.0.1:9108', databaseHost: '127.0.0.1', databasePort: 9018 },
        ...(testClient ? { appName: 'lobby-test-' + testClient } : {}),
      },
    } : deployment.firebaseDeployment;
    if (!settings?.config) throw new Error('Firebase lobby is not configured.');

    const transport = await firebase.connectFirebaseLobby(settings.config, settings.options);
    const lobby = bridge.createFirebaseLobbyBridge({ transport, storage: sessionStorage, origin: location.origin, credentialPrefix });
    const room = query.get('room');
    if (bridge.ownsFirebaseRoom(sessionStorage, room, credentialPrefix)) await lobby.startHost(room);
    // 部屋が変わった知らせと、ロビー共通のチャット
    lobby.watch = (id, listener) => transport.watchRoom(id, listener);
    lobby.talk = { send: entry => transport.sendTalk(entry), watch: listener => transport.watchTalk(listener) };
    return lobby;
  });
  // Game pages and the lobby show a connection message of their own.
  ready.catch(() => {});

  function urlForFirebase(value) {
    const url = new URL(value, location.href);
    if (url.origin === location.origin) {
      url.searchParams.set('firebase', '1');
      if (testClient) url.searchParams.set('firebaseTestClient', testClient);
    }
    return url;
  }

  function ownsRoom(id) {
    try {
      return /^[a-f0-9]{10}(?:[a-f0-9]{6})?$/.test(id || '') && Boolean(sessionStorage.getItem(ownerKey(id)));
    } catch {
      return false;
    }
  }

  function lobbyLink(anchor, url, room) {
    anchor.href = urlForFirebase(url).href;
    if (ownsRoom(room)) {
      anchor.target = '_blank';
      anchor.rel = 'noopener';
    }
  }

  window.WAS_FIREBASE_LOBBY = { ready, urlForFirebase, ownsRoom, lobbyLink, credentialPrefix };
  window.WAS_ROOM_FETCH = (url, options) => ready.then(lobby => lobby.fetch(url, options));
  // 部屋が変わったらすぐ呼ぶ（呼べないときは、各画面がこれまでどおり定期的に見に行く）
  window.WAS_ROOM_WATCH = (id, listener) => ready.then(lobby => lobby.watch(id, listener));
  window.WAS_LOBBY_TALK = ready.then(lobby => lobby.talk);
})();
