'use strict';

const copy = (english, japanese) => document.documentElement.lang === 'ja' ? japanese : english;
const games = {
  'war-at-sea': {
    title: 'War at Sea',
    scenario: 'standard',
    scenarioTitle: copy('Standard scenario', '標準シナリオ'),
    path: '../海の戦い/index-6f3c9a82.html',
    endpoint: '/api/rooms',
    sides: { allies: copy('Allies', '連合軍'), axis: copy('Axis', '枢軸軍') },
  },
  'up-front': {
    title: 'Up Front',
    scenario: 'standard',
    path: '../アップフロントVer2/play-6f3c9a82.html',
    endpoint: '/api/rooms',
    sides: { allies: copy('Attacker', '攻撃側'), axis: copy('Defender', '守備側') },
    // 陣営とシナリオは部屋に入ってから二人で決める（部屋の中で入れ替えられる）。作る時は仮に攻撃側
    hostSide: 'allies',
    sidesInRoom: true,
  },
  sail: {
    title: copy('Wooden Ships & Iron Men', '帆船の戦い'),
    scenario: 'standard',
    scenarioTitle: copy('Mars vs. Hercule', 'Mars 対 Hercule'),
    path: '../帆船の戦い/wsm_hub.html',
    endpoint: '/online/lobby-rooms',
    sides: { allies: copy('Mars (Blue)', 'Mars（青）'), axis: copy('Hercule (Red)', 'Hercule（赤）') },
    hostSide: 'allies',
  },
};
const endpoints = [...new Set(Object.values(games).map(game => game.endpoint))];
const form = document.getElementById('create-room');
const playerName = document.getElementById('player-name');
const roomComment = document.getElementById('room-comment');
const gameSelect = document.getElementById('game');
const actionMessage = document.getElementById('action-message');
const connection = document.getElementById('connection-status');
const opponentJoins = document.getElementById('opponent-joins');
const refreshButton = document.getElementById('refresh-rooms');
const restoreButton = document.getElementById('restore-room');
const saveFile = document.getElementById('room-save-file');
const storageNames = ['sessionStorage', 'localStorage'];
const credentialPrefix = window.WAS_ONLINE_SAVES.credentialPrefix;
const lists = {
  waiting: document.getElementById('waiting-rooms'),
  playing: document.getElementById('playing-rooms'),
};
const emptyLabels = {
  waiting: document.getElementById('waiting-empty'),
  playing: document.getElementById('playing-empty'),
};
let rooms;
let displayedRooms = '';
let requestPending = false;
let refreshPending = false;
let connected = new Set();
const joinNotices = new Map();

for (const [id, game] of Object.entries(games)) {
  gameSelect.add(new Option(game.title, id));
}
const preferredGame = new URLSearchParams(location.search).get('game');
if (Object.hasOwn(games, preferredGame)) gameSelect.value = preferredGame;

const sideNote = document.getElementById('side-note');
function updateSideChoices() {
  const game = games[gameSelect.value];
  form.querySelector('fieldset').hidden = Boolean(game.sidesInRoom);
  if (sideNote) sideNote.hidden = !game.sidesInRoom;
  for (const radio of form.querySelectorAll('input[name="side"]')) {
    const label = radio.closest('label');
    label.querySelector('span').textContent = game.sides[radio.value];
    radio.disabled = !!game.hostSide && radio.value !== game.hostSide;
    if (game.hostSide && radio.value === game.hostSide) radio.checked = true;
    label.hidden = radio.disabled;
  }
}

function notice(element, message, error = false) {
  if (element.textContent !== message) element.textContent = message;
  element.classList.toggle('error', error);
}

async function api(path, { method = 'GET', data, token, endpoint = '/api/rooms' } = {}) {
  const headers = { Accept: 'application/json' };
  if (data) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const reply = await (window.WAS_ROOM_FETCH || fetch)(endpoint + path, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(7000),
  });
  if (!reply.ok) {
    const error = new Error('Request failed');
    error.status = reply.status;
    throw error;
  }
  return reply.json();
}

function playerCredentials(room) {
  return Object.keys(games[room.game].sides).flatMap(side => {
    if (!room.seats?.[side]) return [];
    const saved = window.WAS_ONLINE_SAVES.readSeat(room.id, side);
    return saved?.token ? [saved] : [];
  });
}

function storedRoomSeats() {
  const saved = [];
  for (const storageName of storageNames) {
    try {
      const storage = window[storageName];
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key?.startsWith(credentialPrefix)) continue;
        const pattern = storageName === 'sessionStorage'
          ? /^wasOnlineRoom:([a-f0-9]{10}|[a-f0-9]{16})$/
          : /^wasOnlineSeat:([a-f0-9]{10}|[a-f0-9]{16}):(?:allies|axis)$/;
        const id = pattern.exec(key.slice(credentialPrefix.length))?.[1];
        if (id) saved.push({ storage, id, key, value: storage.getItem(key) });
      }
    } catch {
      // A successful refresh is still usable with storage turned off.
    }
  }
  return saved;
}

function forgetRemovedRooms(saved, roomIds) {
  // Only remove records already present when the list request began. A new
  // room can be created in a different tab while this request is in flight.
  for (const { storage, id, key, value } of saved) {
    if (roomIds.has(id)) continue;
    try {
      if (storage.getItem(key) === value) storage.removeItem(key);
    } catch {
      // A browser can disable storage while the lobby is open.
    }
  }
}

function readName() {
  if (!playerName.value.trim()) {
    const msg = copy('Enter your name first. Type it in the Name box on the left, then try again.', '先に名前を入れてください。左の「名前」欄に入れてから、もう一度押してください。');
    notice(actionMessage, msg, true);
    alert(msg);
    playerName.focus();
    return '';
  }
  return playerName.value.trim();
}

function canStoreSeat() {
  const key = 'online-lobby-storage-check';
  for (const storageName of storageNames) {
    try {
      const storage = window[storageName];
      storage.setItem(key, '1');
      storage.removeItem(key);
      return true;
    } catch {
      // Try the other storage area before reporting an error.
    }
  }
  notice(actionMessage, copy('Allow browser storage for this site to join a match.', '対戦に参加するには、このサイトのブラウザー保存を有効にしてください。'), true);
  return false;
}

function gameURL(gameId, roomId, { seat, spectate } = {}) {
  const game = games[gameId];
  const url = new URL(game.path, location.href);
  url.searchParams.set('lang', document.documentElement.lang);
  url.searchParams.set('room', roomId);
  if (gameId === 'sail') url.searchParams.set('online', '1');
  if (seat) url.searchParams.set(gameId === 'sail' ? 'lobbySeat' : 'seat', seat);
  if (spectate) url.searchParams.set('spectate', '1');
  return window.WAS_FIREBASE_LOBBY?.urlForFirebase(url) || url;
}

function joinGame(gameId, credentials) {
  if (!window.WAS_ONLINE_SAVES.remember(credentials)) {
    throw Object.assign(new Error(copy('Could not save your seat in this browser.', 'このブラウザーに参加情報を保存できませんでした。')), { code: 'storageUnavailable' });
  }
  location.assign(gameURL(gameId, credentials.id, { seat: credentials.seat }));
}

function errorMessage(error) {
  if (error.code === 'storageUnavailable') return error.message;
  if (error.status === 404 || error.status === 410) return copy('This room is no longer available.', 'この部屋の募集は終了しました。');
  if (error.status === 409) return copy('The room changed or another player took the seat. Check the room list and try again.', '別の人が先に参加したか、部屋の状態が変わりました。');
  if (error.status === 401 || error.status === 403) return copy('Could not verify your seat in this browser.', 'このブラウザーの参加情報を確認できませんでした。');
  if (error.status === 400 || error.status === 422) return copy('Check your name, comment, and side.', '名前、コメント、陣営を確認してください。');
  if (error.status === 429 || error.status === 503) return copy('The lobby is temporarily unavailable. Try again in a moment.', 'サーバーが混み合っています。少し待ってからお試しください。');
  return copy('Connection failed. Check your connection and try again.', '通信できませんでした。接続を確認してからお試しください。');
}

function restoreErrorMessage(error) {
  if (error.code === 'storageUnavailable') return error.message;
  if (error.code === 'invalidSave' || error.status === 400) {
    return copy(
      'Choose an online save for this lobby. For Up Front, use the browser that saved the match.',
      '共通ロビーのオンライン対戦セーブを選んでください。Up Front は保存したときと同じブラウザーで開きます。',
    );
  }
  return copy('Could not load the saved match. Check your connection and try again.', '保存した対戦を読み込めませんでした。接続を確認してからお試しください。');
}

function syncButtons() {
  for (const button of form.querySelectorAll('button')) button.disabled = requestPending || !connected.has(games[gameSelect.value].endpoint);
  restoreButton.disabled = requestPending || !connected.size;
  for (const button of document.querySelectorAll('.room-actions button')) {
    button.disabled = requestPending || (!connected.has(games[button.dataset.game]?.endpoint) && button.dataset.requiresServer === 'true');
  }
  for (const link of document.querySelectorAll('.resume-link')) link.setAttribute('aria-disabled', String(requestPending));
  refreshButton.disabled = refreshPending;
}

async function runAction(message, action, formatError = errorMessage) {
  if (requestPending) return;
  requestPending = true;
  notice(actionMessage, message);
  syncButtons();
  try {
    await action();
  } catch (error) {
    notice(actionMessage, formatError(error), true);
    if (error.status === 409 || error.status === 404 || error.status === 410) await refreshRooms();
  } finally {
    requestPending = false;
    syncButtons();
  }
}

function actionButton(label, apply, options = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-label', label + copy(' — ', '。') + options.description);
  if (options.className) button.className = options.className;
  button.dataset.action = options.action;
  button.dataset.requiresServer = String(options.requiresServer ?? false);
  button.dataset.game = options.game ?? '';
  button.addEventListener('click', apply);
  return button;
}

function resumeLink(room, credentials, multiple, description) {
  const { seat } = credentials;
  const sideNames = games[room.game].sides;
  const link = document.createElement('a');
  link.href = gameURL(room.game, room.id, { seat }).href;
  link.className = 'resume-link';
  link.dataset.action = 'resume-' + seat;
  const sideLabel = copy(`Open match as ${sideNames[seat]}`, `${sideNames[seat]}の対戦画面へ`);
  link.textContent = multiple ? sideLabel : copy('Open match', '対戦画面へ');
  link.setAttribute('aria-label', sideLabel + copy(' — ', '。') + description);
  const remember = event => {
    if (requestPending) {
      event.preventDefault();
      return;
    }
    window.WAS_ONLINE_SAVES.remember(credentials);
  };
  link.addEventListener('click', remember);
  link.addEventListener('auxclick', event => {
    if (event.button === 1) remember(event);
  });
  return link;
}

function updateJoinNotices(previous, current) {
  const playing = current.filter(room => room.status === 'playing');
  const playingIds = new Set(playing.map(room => room.id));
  for (const [id, notice] of joinNotices) {
    if (!playingIds.has(id) || !window.WAS_ONLINE_SAVES.readSeat(id, notice.seat)) {
      notice.element.remove();
      joinNotices.delete(id);
    }
  }
  const waiting = new Map((previous ?? []).filter(room => room.status === 'waiting').map(room => [room.id, room]));
  for (const room of playing) {
    const prior = waiting.get(room.id);
    if (!prior || joinNotices.has(room.id)) continue;
    const [self] = playerCredentials(prior);
    if (!self) continue;
    const opponentSide = Object.keys(games[room.game].sides).find(side => !prior.seats?.[side]);
    const name = room.seats?.[opponentSide]?.name;
    if (!name) continue;
    const element = document.createElement('div');
    element.className = 'join-notice';
    const message = document.createElement('p');
    message.textContent = copy(`${name} joined “${room.name}”.`, `${name}さんが「${room.name}」に参加しました。`);
    element.append(message, resumeLink(room, self, false, games[room.game].title + copy(' · ', '・') + room.name));
    opponentJoins.append(element);
    joinNotices.set(room.id, { element, seat: self.seat });
  }
}

// アップフロント：募集者が先に決めたシナリオと陣営（コメントの頭の見えない印）を読む
const presetMark = '\u2063';
const upFrontScenarios = {
  A: ['A: パトロール（遭遇戦）', 'A: Patrol (meeting engagement)'], B: ['B: 市街戦', 'B: Street Fighting'],
  C: ['C: 要塞強襲（非対称）', 'C: Fortress Assault (asymmetric)'], D: ['D: 後衛戦（非対称）', 'D: Rear Guard (asymmetric)'],
  E: ['E: 機甲偵察（AFV、非対称）', 'E: Armored Recon Patrol (AFV, asymmetric)'],
  F: "F: INFANTRY'S IRON FIST", G: 'G: BLOCK CLEARING', H: 'H: ARMORED ADVANCE', I: 'I: PARTISANS',
  K: 'K: ELITE TROOP ON THE ATTACK', L: 'L: OUTPOST LINE', M: 'M: PATROL US vs GE',
  N: 'N: JUNGLE MEETING ENGAGEMENT US vs JAP', O: 'O: ASSAULTING A PILBOX US vs JAP JUNGLE RULES',
  P: 'P: EVACUATION US vs GE', Q: 'Q: DELAYING ACTION US vs GE', R: 'R: PARACHUTE DROP RUS vs GE',
  S: 'S: JUNGLE ASSAULT US vs JAP JUNGLE RULES', T: 'T: ARMOR PATROL US vs GE', U: 'U: ARMOR US vs GE',
  V: 'V: AMBUSH US vs GE', W: 'W: SURPRISE ATTACK US vs GE',
  OL4: 'OL4: THE BEAST', OL4b: ['OL4: THE BEAST（OL4.6 閉鎖開始）', 'OL4: THE BEAST (OL4.6 buttoned start)'],
  OL5: 'OL5: THE PRISONER', OL6: 'OL6: IRON FIST IN THE CITY',
};
const upFrontNations = {
  ger: ['🇩🇪 ドイツ', '🇩🇪 Germany'], rus: ['🇷🇺 ソ連', '🇷🇺 Soviet Union'], us: ['🇺🇸 アメリカ', '🇺🇸 USA'],
  jpn: ['🇯🇵 日本', '🇯🇵 Japan'], uk: ['🇬🇧 イギリス', '🇬🇧 Britain'], ita: ['🇮🇹 イタリア', '🇮🇹 Italy'],
  fra: ['🇫🇷 フランス', '🇫🇷 France'], fin: ['🇫🇮 フィンランド', '🇫🇮 Finland'],
};
function splitPreset(room) {
  const comment = typeof room.comment === 'string' ? room.comment : '';
  if (room.game !== 'up-front' || !comment.startsWith(presetMark + 'uf:')) return { preset: null, comment };
  const end = comment.indexOf(presetMark, 1);
  if (end < 0) return { preset: null, comment };
  const [scenario, matchup, time] = comment.slice(4, end).split('|');
  const [attacker, defender] = (matchup || '').split('>');
  return { preset: { scenario, attacker, defender, time }, comment: comment.slice(end + 1) };
}
const pick = value => Array.isArray(value) ? copy(value[1], value[0]) : value;
const nationName = key => pick(upFrontNations[key]) || String(key || '').toUpperCase();

function renderRoom(room) {
  const game = games[room.game];
  const sideNames = game.sides;
  const credentials = playerCredentials(room);
  const description = game.title + copy(' · ', '・') + room.name;
  const row = document.createElement('li');
  row.className = 'room';
  row.dataset.room = room.id;
  const info = document.createElement('div');
  info.className = 'room-info';
  const title = document.createElement('strong');
  title.className = 'room-title';
  const { preset, comment: shownComment } = splitPreset(room);
  const scenarioTitle = preset
    ? (pick(upFrontScenarios[preset.scenario]) || copy('Scenario ', 'シナリオ ') + preset.scenario) +
      copy(preset.time === 'night' ? ', night' : ', day', preset.time === 'night' ? '・夜' : '・昼')
    : game.scenarioTitle;
  title.textContent = scenarioTitle
    ? description + copy(` (${scenarioTitle})`, `（${scenarioTitle}）`)
    : description;
  const seats = document.createElement('p');
  seats.className = 'room-seats';
  const nations = preset ? { allies: nationName(preset.attacker), axis: nationName(preset.defender) } : {};
  seats.textContent = Object.entries(sideNames)
    .map(([side, label]) => `${label}${nations[side] ? ' ' + nations[side] : ''} ${room.seats?.[side]?.name || copy('Open', '募集中')}`)
    .join(copy(' / ', ' ／ '));
  info.append(title, seats);
  if (room.game === 'up-front' && room.status === 'waiting' && !preset) {
    const undecided = document.createElement('p');
    undecided.className = 'room-comment';
    undecided.textContent = copy('Scenario and sides: decided together in the room', 'シナリオと陣営：部屋に入ってから二人で決めます');
    info.append(undecided);
  }
  if (shownComment.trim()) {
    const comment = document.createElement('p');
    comment.className = 'room-comment';
    comment.textContent = shownComment;
    info.append(comment);
  }
  const actions = document.createElement('div');
  actions.className = 'room-actions';

  for (const seat of credentials) actions.append(resumeLink(room, seat, credentials.length > 1, description));
  if (room.status === 'waiting') {
    const vacancy = Object.keys(sideNames).find(side => !room.seats?.[side]);
    const host = credentials.find(seat => seat.seat !== vacancy);
    if (host) {
      actions.append(actionButton(copy('Cancel room', '募集を取り消す'), () => {
        runAction(copy('Canceling the room…', '募集を取り消しています…'), async () => {
          await api('/' + encodeURIComponent(room.id) + '/leave', { method: 'POST', token: host.token, endpoint: game.endpoint });
          notice(actionMessage, copy('Room canceled.', '募集を取り消しました。'));
          await refreshRooms();
        });
      }, { description, game: room.game, action: 'leave', className: 'danger', requiresServer: true }));
    }
    if (vacancy) {
      const joinLabel = game.sidesInRoom ? copy('Join', '参加する') : copy(`Join as ${sideNames[vacancy]}`, `${sideNames[vacancy]}で参加`);
      actions.append(actionButton(joinLabel, () => {
        const name = readName();
        if (!name || !canStoreSeat()) return;
        runAction(copy('Joining the room…', '部屋に参加しています…'), async () => {
          const credentials = await api('/' + encodeURIComponent(room.id) + '/join', { method: 'POST', data: { name }, endpoint: game.endpoint });
          joinGame(room.game, credentials);
        });
      }, { description, game: room.game, action: 'join', className: 'primary', requiresServer: true }));
    }
  }
  if (room.status === 'playing') {
    actions.append(actionButton(copy('Watch', '観戦'), () => location.assign(gameURL(room.game, room.id, { spectate: true })), {
      description, action: 'spectate',
    }));
  }

  row.append(info, actions);
  return row;
}

function renderRooms() {
  const signature = JSON.stringify(rooms.map(room => [room, playerCredentials(room).map(seat => seat.seat)]));
  if (signature === displayedRooms) return;
  displayedRooms = signature;
  const previouslyFocused = document.activeElement;
  const focusedRoom = previouslyFocused?.closest('[data-room]')?.dataset.room;
  const focusedAction = previouslyFocused?.dataset.action;
  for (const [status, list] of Object.entries(lists)) {
    const current = rooms.filter(room => room.status === status);
    list.replaceChildren(...current.map(renderRoom));
    const blank = emptyLabels[status];
    blank.hidden = current.length > 0;
    blank.textContent = status === 'waiting'
      ? copy('No rooms are looking for an opponent.', '現在、募集中の部屋はありません。')
      : copy('There are no matches to watch right now.', '現在、観戦できる対戦はありません。');
  }
  if (focusedRoom) {
    const row = [...document.querySelectorAll('[data-room]')].find(value => value.dataset.room === focusedRoom);
    const control = row && [...row.querySelectorAll('[data-action]')].find(value => value.dataset.action === focusedAction);
    (control || refreshButton).focus({ preventScroll: true });
  }
}

async function refreshRooms() {
  if (refreshPending) return;
  refreshPending = true;
  syncButtons();
  try {
    const saved = storedRoomSeats();
    const results = await Promise.allSettled(endpoints.map(async endpoint => {
      const payload = await api('', { endpoint });
      if (!Array.isArray(payload.rooms)) throw new Error('Invalid room list');
      return payload.rooms.filter(room => games[room.game]?.endpoint === endpoint);
    }));
    connected = new Set(endpoints.filter((_, index) => results[index].status === 'fulfilled'));
    if (!connected.size) throw new Error('No room listings are available');
    const incoming = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
    const retained = (rooms ?? []).filter(room => !connected.has(games[room.game].endpoint));
    const checked = saved.filter(({ id }) => connected.has(id.length === 10 ? games.sail.endpoint : '/api/rooms'));
    forgetRemovedRooms(checked, new Set(incoming.map(room => room.id)));
    const nextRooms = [...incoming, ...retained].filter(room => games[room.game]?.scenario === room.scenario &&
      ['waiting', 'playing'].includes(room.status) && typeof room.id === 'string');
    updateJoinNotices(rooms, nextRooms);
    rooms = nextRooms;
    renderRooms();
    notice(connection, connected.size === endpoints.length ? copy('Connected', '接続済み') : copy('Some rooms could not be refreshed.', '一部のゲームの一覧を更新できません。'));
  } catch {
    connected.clear();
    const message = rooms
      ? copy('Could not refresh. Showing the last room list.', '更新できません。前回の一覧を表示中。')
      : copy('Could not connect. Select Refresh list to try again.', 'ロビーに接続できません。「一覧を更新」を押して再試行してください。');
    notice(connection, message, true);
    if (!rooms) for (const blank of Object.values(emptyLabels)) blank.textContent = copy('Rooms will appear when the lobby connects.', '接続後に部屋が表示されます。');
  } finally {
    refreshPending = false;
    syncButtons();
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = readName();
  if (!name || !canStoreSeat()) return;
  const game = gameSelect.value;
  const side = games[game].sidesInRoom ? games[game].hostSide : new FormData(form).get('side');
  const comment = roomComment.value.trim();
  runAction(copy('Creating the room…', '部屋を作っています…'), async () => {
    const credentials = await api('', {
      method: 'POST', data: { name, comment, side, game, scenario: games[game].scenario }, endpoint: games[game].endpoint,
    });
    joinGame(game, credentials);
  });
});
restoreButton.addEventListener('click', () => {
  if (canStoreSeat()) saveFile.click();
});
saveFile.addEventListener('change', () => {
  const file = saveFile.files[0];
  saveFile.value = '';
  if (!file) return;
  runAction(copy('Loading the saved match…', '保存した対戦を読み込んでいます…'), async () => {
    const credentials = await window.WAS_ONLINE_SAVES.restore(file);
    joinGame(credentials.game, credentials);
  }, restoreErrorMessage);
});
for (const field of [playerName, roomComment]) {
  field.addEventListener('input', () => {
    if (!requestPending && actionMessage.classList.contains('error')) notice(actionMessage, '');
  });
}
refreshButton.addEventListener('click', refreshRooms);
window.addEventListener('storage', event => {
  if (rooms && (event.key === null || event.key.startsWith(credentialPrefix + 'wasOnlineSeat:'))) {
    renderRooms();
    syncButtons();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshRooms();
});
gameSelect.addEventListener('change', () => {
  updateSideChoices();
  syncButtons();
});
updateSideChoices();
refreshRooms();
setInterval(() => {
  if (!document.hidden) refreshRooms();
}, 5000);
