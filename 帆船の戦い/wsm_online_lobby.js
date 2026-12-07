'use strict';

const sailLobbySeats = { jp: 'allies', us: 'axis' };
const sailLobbySide = { allies: 'jp', axis: 'us' };
const sailUiText = (ja, en) => document.documentElement.lang === 'ja' ? ja : en;
let sailChat;
let sailFilesBusy = false;

function connectSailLobbyRoom() {
  const params = new URLSearchParams(location.search);
  const code = params.get('room');
  const link = document.getElementById('onlineLobbyLink');
  if (params.get('direct') === '1') {
    const english = params.get('lang') === 'en';
    link.hidden = true;
    if (!window.WAS_DIRECT_PLAY) {
      setOnlineStatus(english ? 'Open the match from the invitation page.' : '招待リンクのページから対戦を開いてください。');
      return;
    }
    const title = document.getElementById('sailOnlineTitle');
    title.textContent = english ? 'Online match by invitation · Mars vs. Hercule' : '招待リンク対戦 · Mars 対 Hercule';
    const exit = document.getElementById('sailDirectExit');
    exit.textContent = english ? 'Leave match' : '対戦から退出';
    exit.hidden = false;
    exit.onclick = () => window.WAS_DIRECT_PLAY.exit();
  } else {
    window.WAS_FIREBASE_LOBBY?.lobbyLink(link, link.href, code);
  }
  if (!code) return;
  if (!/^[a-f0-9]{10}$/.test(code)) {
    setOnlineStatus('部屋が見つかりません。共通ロビーから開き直してください。');
    return;
  }
  if (params.get('spectate') === '1') {
    onlineRoom = { code, side: null };
  } else {
    const seat = params.get('lobbySeat');
    const saved = seat && Object.hasOwn(sailLobbySide, seat) && window.WAS_ONLINE_SAVES?.readSeat(code, seat);
    if (!saved) {
      setOnlineStatus('参加情報が見つかりません。共通ロビーから開き直してください。');
      return;
    }
    onlineRoom = { code, side: sailLobbySide[seat], token: saved.token };
  }
  enterSailOnlineRoom();
}

function updateSailLobbyRoom(room) {
  const tools = document.getElementById('sailOnlineTools');
  const files = document.getElementById('sailOnlineFiles');
  const names = document.getElementById('sailOnlinePlayers');
  const seat = sailLobbySeats[onlineRoom?.side];
  tools.hidden = !room;
  files.hidden = !room || !seat;
  names.hidden = !room;
  sailChat?.updateRoom(room ? { seat } : null);
  if (!room) return;

  const playerNames = [sailSeat('jp') + ' ' + (room.seats.allies?.name || '参加待ち'),
    sailSeat('us') + ' ' + (room.seats.axis?.name || '参加待ち')].join(' ／ ');
  if (names.textContent !== playerNames) names.textContent = playerNames;
  if (!sailChat && window.WAS_ROOM_CHAT) {
    sailChat = window.WAS_ROOM_CHAT.create({
      container: tools,
      request: (suffix, method, body) => {
        const path = new URL(onlineRoomPath() + suffix, location.origin);
        if (!onlineRoom.side) path.searchParams.set('watch', '1');
        return onlineRequest(path, method, body);
      },
      translate: sailUiText,
      seatName: side => sailSeat(sailLobbySide[side]),
    });
    sailChat.updateRoom({ seat });
  }

  const save = files.querySelector('.was-online-save');
  const load = files.querySelector('.was-online-load');
  save.disabled = sailFilesBusy || !room.board || Boolean(room.board.gameEnded);
  save.onclick = saveSailOnlineGame;
  const direct = Boolean(window.WAS_DIRECT_PLAY);
  load.hidden = direct;
  load.disabled = direct || sailFilesBusy;
  if (direct) return;
  const file = files.querySelector('input');
  load.onclick = () => file.click();
  file.onchange = () => {
    const selected = file.files[0];
    file.value = '';
    if (selected) void loadSailOnlineGame(selected);
  };
}

async function saveSailOnlineGame() {
  if (!onlineRoom?.side || sailFilesBusy) return;
  const status = document.getElementById('sailOnlineFileStatus');
  sailFilesBusy = true;
  updateSailLobbyRoom(onlineSnapshot);
  status.textContent = '';
  try {
    const save = await onlineRequest(onlineRoomPath() + '/save');
    const file = new Blob([JSON.stringify(save)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Sail-Sc10-T' + save.snapshot.turn + '-' + save.snapshot.phase + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const phase = PHASE_NAMES_JP[save.snapshot.phase];
    status.textContent = 'ターン ' + save.snapshot.turn + '・' + phase + 'の確定盤面を保存しました。';
  } catch {
    status.textContent = '確定盤面を保存できませんでした。';
  } finally {
    sailFilesBusy = false;
    updateSailLobbyRoom(onlineSnapshot);
  }
}

async function loadSailOnlineGame(file) {
  if (window.WAS_DIRECT_PLAY || !onlineRoom?.side || sailFilesBusy) return;
  const status = document.getElementById('sailOnlineFileStatus');
  sailFilesBusy = true;
  updateSailLobbyRoom(onlineSnapshot);
  status.textContent = '';
  try {
    if (!file.size || file.size > 800 * 1024) throw new Error('invalidSave');
    const save = JSON.parse(await file.text());
    if (save?.format !== 'sail-online-save' || save.version !== 1 || save.game !== 'sail') {
      throw new Error('invalidSave');
    }
    const room = await onlineRequest('/online/lobby-rooms/restore', 'POST', { save });
    if (!window.WAS_ONLINE_SAVES?.remember(room)) {
      status.textContent = 'ブラウザに参加情報を保存できませんでした。';
      return;
    }
    const url = window.WAS_FIREBASE_LOBBY?.urlForFirebase(location.pathname) || new URL(location.pathname, location.origin);
    url.searchParams.set('online', '1');
    url.searchParams.set('room', room.id);
    url.searchParams.set('lobbySeat', room.seat);
    location.assign(url);
  } catch {
    status.textContent = '帆船の戦いで保存したJSONファイルを読み込めませんでした。';
  } finally {
    sailFilesBusy = false;
    updateSailLobbyRoom(onlineSnapshot);
  }
}
