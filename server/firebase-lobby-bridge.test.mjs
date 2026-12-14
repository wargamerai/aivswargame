import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFirebaseLobbyBridge } from '../online-lobby/firebase-lobby-bridge.mjs';

const origin = 'http://localhost:8844';
const createOptions = body => ({ method: 'POST', body: JSON.stringify(body) });
const withSeat = (seat, options = {}) => ({
  ...options, headers: { Authorization: 'Bearer ' + seat.token },
});

function browserStorage() {
  const settings = new Map();
  return {
    getItem: key => settings.get(key) ?? null,
    setItem: (key, value) => settings.set(key, value),
    removeItem: key => settings.delete(key),
  };
}

function testDatabase() {
  const directory = new Map();
  const hosts = new Map();
  function removeRoom(id) {
    directory.delete(id);
    hosts.delete(id);
  }
  return {
    listRooms: async () => [...directory.values()],
    reserveRoom: async (id, row) => directory.set(id, row),
    publishRoom: async (id, row) => directory.set(id, row),
    invalidateRoom: async () => {},
    removeRoom,
    hostRoom: async (id, dispatch) => {
      assert.ok(directory.has(id));
      assert.ok(!hosts.has(id));
      hosts.set(id, dispatch);
      return () => hosts.delete(id);
    },
    request: async (id, input) => {
      assert.ok(hosts.has(id));
      const result = await hosts.get(id)(input);
      if (result.closed) removeRoom(id);
      return result;
    },
  };
}

async function request(bridge, path, status, options) {
  const response = await bridge.fetch(path, options);
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result));
  return result;
}

for (const game of ['war-at-sea', 'up-front', 'sail']) {
  test(game + ' transfers host through navigation and shares only authorized state', async () => {
    const transport = testDatabase();
    const storage = browserStorage();
    const ownerLobby = createFirebaseLobbyBridge({ transport, storage, origin });
    const owner = createFirebaseLobbyBridge({ transport, storage, origin });
    const opponent = createFirebaseLobbyBridge({ transport, storage: browserStorage(), origin });
    const viewer = createFirebaseLobbyBridge({ transport, storage: browserStorage(), origin });
    const base = game === 'sail' ? '/online/lobby-rooms' : '/api/rooms';
    const host = await request(ownerLobby, base, 201, createOptions({
      game, name: '募集者', comment: '対戦の確認', side: 'allies', scenario: 'standard',
    }));
    const list = await request(viewer, base, 200);
    assert.equal(list.rooms[0].name, '募集者');
    assert.ok(!JSON.stringify(list).includes(host.token));
    const session = await owner.startHost(host.id);
    const guest = await request(opponent, base + '/' + host.id + '/join', 200, createOptions({ name: '参加者' }));
    assert.equal(guest.seat, 'axis');
    const room = (game === 'sail' ? '/online/rooms' : base) + '/' + host.id;
    const view = await request(viewer, room + (game === 'sail' ? '?watch=1' : ''), 200);
    assert.ok(!JSON.stringify(view).includes(guest.token));
    const message = { clientId: 'match-test', text: 'こんばんは' };
    await request(opponent, room + '/chat', 201, withSeat(guest, createOptions(message)));
    const visibleChat = await request(viewer, room + '/chat' + (game === 'sail' ? '?watch=1' : ''), 200);
    assert.equal(visibleChat.messages[0].text, message.text);
    const forbidden = await viewer.fetch(room + '/chat', createOptions(message));
    assert.equal(forbidden.ok, false);
    await session.stop();
    const restarted = createFirebaseLobbyBridge({ transport, storage, origin });
    const restored = await restarted.startHost(host.id);
    const afterRestart = await request(viewer, room + '/chat' + (game === 'sail' ? '?watch=1' : ''), 200);
    assert.equal(afterRestart.messages[0].text, message.text);
    await restored.stop();
  });
}

test('another page can cancel a waiting room without losing the reply', async () => {
  const transport = testDatabase();
  const owner = createFirebaseLobbyBridge({ transport, storage: browserStorage(), origin });
  const listingPage = createFirebaseLobbyBridge({ transport, storage: browserStorage(), origin });
  const host = await request(owner, '/api/rooms', 201, createOptions({
    game: 'war-at-sea', name: '募集者', side: 'allies', scenario: 'standard',
  }));
  const session = await owner.startHost(host.id);
  await request(listingPage, '/api/rooms/' + host.id + '/leave', 200, withSeat(host, createOptions({})));
  assert.deepEqual((await request(listingPage, '/api/rooms', 200)).rooms, []);
  await session.stop();
});

test('different Firebase identities can share a local test tab without sharing host state', async () => {
  const transport = testDatabase();
  const storage = browserStorage();
  const owner = createFirebaseLobbyBridge({ transport, storage, origin, credentialPrefix: 'tester1:' });
  const guest = createFirebaseLobbyBridge({ transport, storage, origin, credentialPrefix: 'tester2:' });
  const host = await request(owner, '/api/rooms', 201, createOptions({
    game: 'up-front', name: '募集者', side: 'axis', scenario: 'standard',
  }));
  const opened = await owner.startHost(host.id);
  assert.equal(await guest.startHost(host.id), null);
  const seat = await request(guest, '/api/rooms/' + host.id + '/join', 200, createOptions({ name: '参加者' }));
  assert.equal(seat.seat, 'allies');
  await opened.stop();
});
