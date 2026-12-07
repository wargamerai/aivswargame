import assert from 'node:assert/strict';
import test from 'node:test';
import { createDirectMatch } from '../online-lobby/direct-match.mjs';

const origin = 'https://games.invalid';
function pairedTransport() {
  const callbacks = {};
  const packets = [];
  let mute = false;
  function create(role) {
    return events => {
      callbacks[role] = events;
      return {
        async offer() { return 'mock-offer-code'; },
        async answer(code) {
          assert.equal(code, 'mock-offer-code');
          return 'mock-answer-code';
        },
        async acceptAnswer(code) {
          assert.equal(code, 'mock-answer-code');
          for (const player of ['host', 'guest']) {
            callbacks[player].onStatus('connected');
            callbacks[player].onOpen();
          }
        },
        send(message) {
          const copy = structuredClone(message);
          packets.push({ role, message: copy });
          const opposite = role === 'host' ? 'guest' : 'host';
          if (!mute) queueMicrotask(() => callbacks[opposite].onMessage(copy));
          return true;
        },
        close() {
          callbacks[role].onClose();
          callbacks[role === 'host' ? 'guest' : 'host'].onClose();
        },
      };
    };
  }
  return {
    create,
    packets,
    silence() { mute = true; },
    toHost(message) { callbacks.host.onMessage(message); },
  };
}

async function connect(game, opts) {
  const wire = pairedTransport();
  const host = createDirectMatch({ game, role: 'host', origin, createTransport: wire.create('host') });
  const guest = createDirectMatch({ game, role: 'guest', origin, createTransport: wire.create('guest') });
  const offer = await host.offer({ name: '募集者', side: 'allies', ...opts });
  assert.match(offer, /^DIRECT1-(WAS|SAIL)-O-/);
  const answer = await guest.answer({ code: offer, name: '参加者' });
  assert.match(answer, /^DIRECT1-(WAS|SAIL)-A-/);
  await host.acceptAnswer(answer);
  const [h, g] = await Promise.all([host.ready, guest.ready]);
  assert.equal(h.id, g.id);
  assert.equal(h.game, game);
  assert.equal(g.game, game);
  assert.notEqual(h.seat, g.seat);
  assert.notEqual(h.token, g.token);
  return { host, guest, h, g, wire };
}

function post(data, headers = {}) {
  return { method: 'POST', headers, body: JSON.stringify(data) };
}

function snapshot() {
  return {
    game: 'war-at-sea', version: 1,
    ships: [{ id: 'allied-test', side: 'allies', location: 'atlantic' }],
    vars: { currentTurn: 1, phaseIdx: 1, onlineSetup: true },
  };
}

test('War at Sea direct match binds each peer to one room and seat', async () => {
  const { host, guest, h, g, wire } = await connect('war-at-sea', { side: 'axis' });
  assert.equal(h.seat, 'axis');
  assert.equal(g.seat, 'allies');
  const path = '/api/rooms/' + h.id;
  assert.equal((await host.fetch(path + '/state', post({ activeSeat: 'axis', revision: 0, snapshot: snapshot() }))).status, 200);
  assert.equal((await guest.fetch(path)).status, 200);
  const room = await (await guest.fetch(path)).json();
  assert.equal(room.seat, 'allies');
  assert.equal(room.snapshot.vars.currentTurn, 1);
  assert.equal((await guest.fetch(path + '/state', post({
    activeSeat: 'axis', revision: 1, snapshot: snapshot(), seat: 'axis',
  }, { Authorization: 'Bearer ' + h.token }))).status, 403);
  for (const denied of ['https://other.invalid' + path, '/api/rooms', path + '/join', path + '?token=' + h.token]) {
    assert.equal((await guest.fetch(denied)).status, 404);
  }
  wire.toHost({ protocol: 'was-direct-v1', kind: 'request', request: 10,
    method: 'POST', path: path + '/state', token: h.token, body: JSON.stringify({
      activeSeat: 'axis', revision: 1, snapshot: snapshot(),
    }) });
  await new Promise(resolve => setImmediate(resolve));
  const spoof = wire.packets.find(item => item.message.request === 10 && item.message.kind === 'response');
  assert.equal(spoof?.message.status, 403);
  assert.equal((await (await host.fetch(path)).json()).revision, 1);
  const save = await (await host.fetch(path + '/save')).json();
  assert.equal(save.format, 'war-at-sea-online-save');
  host.close();
  const restored = await connect('war-at-sea', { save });
  assert.equal(restored.h.seat, 'axis');
  const loaded = await (await restored.guest.fetch('/api/rooms/' + restored.h.id)).json();
  assert.deepEqual(loaded.snapshot, snapshot());
  restored.host.close();
});

test('Sail direct match retains the browser game handlers, chat, and abort semantics', async () => {
  const { host, guest, h, wire } = await connect('sail');
  const path = '/online/rooms/' + h.id;
  const room = await (await guest.fetch(path)).json();
  assert.equal(room.joined, true);
  assert.equal(room.seats.allies.name, '募集者');
  assert.equal((await guest.fetch(path + '/screen', post({}))).status, 403);
  assert.equal((await guest.fetch(path + '?watch=1')).status, 404);
  assert.equal((await guest.fetch(path + '/chat', post({ clientId: 'message-1', text: '帆を上げます' }))).status, 201);
  const chat = await (await host.fetch(path + '/chat?after=0')).json();
  assert.equal(chat.messages[0].text, '帆を上げます');
  assert.equal(chat.messages[0].seat, 'axis');
  const cancelled = new AbortController();
  cancelled.abort();
  const before = wire.packets.length;
  await assert.rejects(() => guest.fetch(path, { signal: cancelled.signal }), { name: 'AbortError' });
  assert.equal(wire.packets.length, before);
  const pending = new AbortController();
  wire.silence();
  const read = guest.fetch(path, { signal: pending.signal });
  pending.abort();
  await assert.rejects(read, { name: 'AbortError' });
  guest.close();
  assert.equal((await host.fetch(path)).status, 503);
});

test('invitations for a different game are rejected before peer connection', async () => {
  const wire = pairedTransport();
  const guest = createDirectMatch({ game: 'sail', role: 'guest', origin, createTransport: wire.create('guest') });
  await assert.rejects(() => guest.answer({ code: 'DIRECT1-WAS-O-mock-offer-code', name: 'Player' }), /does not match/);
  assert.equal(wire.packets.length, 0);
});
