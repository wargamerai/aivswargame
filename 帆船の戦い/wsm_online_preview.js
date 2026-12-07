'use strict';

const onlineMovementPreview = new URLSearchParams(location.search).get('online') === '1';
let onlineRoom;
let onlineGuestJoined = false;
let onlinePreparing = false;
let onlinePrepared;
let onlineCommitted = false;
let onlineRevealed = false;
let onlinePolling = false;
let onlinePollTimer;
let onlineSeed = null;
let onlineMovementStarted = false;
let onlineMovementComplete = false;
let onlineFinishReported = false;

function onlinePhaseAction(snapshot, opponent) {
  if (state.gameEnded) return '対戦終了';
  if (!snapshot.joined) return '相手が部屋コードで参加すると、移動を記入できます。';
  if (snapshot.phase !== 'moveNote') {
    return snapshot.phaseComplete ? '次のフェイズへの進行を待っています。' : '両方の画面で判定・選択を共有しています。';
  }
  if (snapshot.finished.jp && snapshot.finished.us) {
    return onlineRoom.side === 'jp' ? '「次のフェイズ」で鉤縄判定へ進めます。' : '青側が「次のフェイズ」を押すと鉤縄判定へ進みます。';
  }
  if (snapshot.orders) {
    if (onlineMovementComplete) return '相手側の移動処理が終わるまでお待ちください。';
    return '両方の画面で移動を自動実行します。ボタン操作は不要です。';
  }
  if (snapshot.readyToReveal) return '両者提出済み。命令の照合が終わると、移動実行へ自動で進みます。';
  if (snapshot.submitted[onlineRoom.side]) return '相手が「移動命令を提出」を押すと進みます。';
  const instruction = '自分の艦のプロットを「確定」し、「移動命令を提出」を押してください。';
  return snapshot.submitted[opponent] ? '相手は提出済みです。' + instruction : '両者の提出が必要です。' + instruction;
}

function showOnlineProgress(snapshot) {
  if (!onlineRoom.side) {
    document.getElementById('onlineSubmissions').textContent = '観戦中';
    document.getElementById('onlineResolution').textContent = '';
    document.getElementById('onlinePhaseAction').textContent = `ターン ${snapshot.turn} · ${PHASE_NAMES_JP[snapshot.phase] || snapshot.phase}`;
    return;
  }
  const opponent = onlineRoom.side === 'jp' ? 'us' : 'jp';
  const submitted = side => snapshot.submitted[side] ? '提出済み' : '未提出';
  const ownMove = onlineMovementComplete ? '完了' : onlineMovementStarted ? '処理中' : '未実行';
  const enemyMove = snapshot.finished[opponent] ? '完了' : snapshot.orders ? '完了待ち' : '未実行';
  const lines = {
    onlineSubmissions: `移動命令　自分：${submitted(onlineRoom.side)} ／ 相手：${snapshot.joined ? submitted(opponent) : '参加待ち'}`,
    onlineResolution: `移動判定　自分：${ownMove} ／ 相手：${enemyMove}`,
    onlinePhaseAction: onlinePhaseAction(snapshot, opponent),
  };
  for (const [id, value] of Object.entries(lines)) {
    const element = document.getElementById(id);
    if (element.textContent !== value) element.textContent = value;
  }
}

function onlinePlotCanInput() {
  return Boolean(onlineRoom?.side && onlineGuestJoined && state.phase === 'moveNote' && !onlinePreparing &&
    !onlinePrepared && !onlineSnapshot?.submitted[onlineRoom.side]);
}

function setOnlineStatus(message) {
  const seat = onlineRoom ? `部屋 ${onlineRoom.code} · ${onlineRoom.side === null ? '観戦' : sailSeat(onlineRoom.side)} · ` : '';
  document.getElementById('onlineStatus').textContent = seat + message;
}

async function onlineRequest(path, method = 'GET', body) {
  const headers = {};
  if (onlineRoom?.token) headers.Authorization = 'Bearer ' + onlineRoom.token;
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, { method, headers, body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    const { error } = await response.json();
    throw Object.assign(new Error(error), { code: error, status: response.status });
  }
  return response.json();
}

async function refreshOnlineRoom() {
  if (onlinePolling || !onlineRoom) return;
  onlinePolling = true;
  const path = '/online/rooms/' + onlineRoom.code;
  try {
    if (onlinePrepared && !onlineCommitted) {
      await onlineRequest(path + '/commit', 'POST', onlinePrepared.commitment);
      onlineCommitted = true;
    }
    if (onlineMovementComplete && !onlineFinishReported) {
      await onlineRequest(path + '/finish', 'POST', { turn:state.turn });
      onlineFinishReported = true;
    }
    const snapshot = await onlineRequest(path + (onlineRoom.side ? '' : '?watch=1'));
    acceptSailRoom(snapshot);
    updateSailLobbyRoom(snapshot);
    showOnlineProgress(snapshot);
    const guestJustJoined = snapshot.joined && !onlineGuestJoined;
    onlineGuestJoined = snapshot.joined;
    if (guestJustJoined && onlineRoom.side) {
      state.selectedShip = plotShips(onlineRoom.side)[0] || null;
      updatePlotVisibility();
      draw();
    }
    if (state.gameEnded) {
      const result = state.gameResult;
      const outcome = result?.winner ? sailSeat(result.winner) + ' 勝利' : '引き分け';
      const points = result ? `（${sailSeat('jp')} ${result.jpScore} 対 ${sailSeat('us')} ${result.usScore}）` : '';
      setOnlineStatus(result ? `ゲーム終了：${outcome}${points}` : 'ゲーム終了');
    } else if (onlineRoom.side === 'jp' && !onlineResolvingPhase && !snapshot.phaseComplete) {
      setOnlineStatus('このフェイズは処理途中です。再開用の保存は最後に確定したフェイズの盤面になります。');
    } else if (!onlineRoom.side || snapshot.phase !== 'moveNote') {
      setOnlineStatus(`ターン ${snapshot.turn} · ${PHASE_NAMES_JP[snapshot.phase] || snapshot.phase}`);
    } else if (snapshot.finished.jp && snapshot.finished.us && onlineMovementComplete) {
      setOnlineStatus(`第${snapshot.turn}ターンの移動完了。`);
    } else if (snapshot.orders && !onlineMovementStarted) {
      onlineMovementStarted = true;
      document.querySelector('.ph[data-ph="moveNote"]').classList.remove('active');
      document.getElementById('onlineMovePhase').classList.add('active');
      showOnlineProgress(snapshot);
      for (const [side, fleet] of [['jp', state.jpFleet], ['us', state.usFleet]]) {
        for (const order of snapshot.orders[side]) {
          const ship = fleet[order.shipIndex];
          Object.assign(ship, {
            plottedMoves: order.moves,
            plotDone: true,
            plannedAnchor: order.anchor,
            anchorMode: order.anchorMode,
            plannedGrapple: order.grapple,
            pendingSailMode: order.sail,
          });
        }
      }
      state.plotReady = { jp: true, us: true };
      onlineSeed = snapshot.seed;
      setOnlineStatus('両軍の移動命令を受信しました。移動を実行しています。');
      executeAllPlots(true);
    } else if (onlineMovementComplete) {
      setOnlineStatus('自分の画面で移動が完了しました。相手の完了を待っています。');
    } else if (snapshot.readyToReveal && onlinePrepared && !onlineRevealed) {
      await onlineRequest(path + '/reveal', 'POST', onlinePrepared.reveal);
      onlineRevealed = true;
      setOnlineStatus('両軍が提出しました。移動命令を照合しています。');
    } else if (onlineCommitted && !onlineRevealed) {
      setOnlineStatus('提出済み。相手の移動命令を待っています。');
    } else if (snapshot.submitted[onlineRoom.side] && !onlinePrepared) {
      setOnlineStatus('この画面から提出済みの移動命令を照合できません。提出した画面で続けてください。');
    } else if (!onlinePrepared && !onlinePreparing) {
      setOnlineStatus(snapshot.joined ? '自分の艦の移動を記入して提出してください。' : '相手に部屋コードを伝えてください。');
    }
  } catch (error) {
    if (error.status === 404 || error.status === 403 || error.status === 400) {
      clearInterval(onlinePollTimer);
      onlineGuestJoined = false;
      updatePlotVisibility();
      document.getElementById('onlineProgress').hidden = true;
      updateSailLobbyRoom(null);
      setOnlineStatus('部屋を続行できません。ページを開き直してください。');
    } else {
      setOnlineStatus('通信を再試行しています。');
    }
  } finally {
    onlinePolling = false;
  }
}

async function submitOnlinePlots() {
  if (!onlinePlotCanInput() || !canInputPlot()) return;
  const ships = plotShips(onlineRoom.side);
  if (ships.some(ship => !ship.plotDone)) {
    setInfo('自分の艦の移動を入力し、「確定」を押してから提出してください。');
    return;
  }
  const fleet = onlineRoom.side === 'jp' ? state.jpFleet : state.usFleet;
  onlinePreparing = true;
  updatePlotVisibility();
  try {
    const plots = new WSMOnlinePlots(onlineRoom.code, state.turn);
    onlinePrepared = await plots.prepare(onlineRoom.side, ships.map(ship => ({
      shipIndex: fleet.indexOf(ship),
      moves: ship.plottedMoves,
      anchor: ship.plannedAnchor ?? null,
      anchorMode: ship.anchorMode ?? null,
      grapple: ship.plannedGrapple ?? null,
      sail: ship.pendingSailMode ?? null,
    })));
    setOnlineStatus('移動命令を送信しています。');
  } catch {
    setInfo('移動命令を準備できませんでした。入力を確認してください。');
  } finally {
    onlinePreparing = false;
    updatePlotVisibility();
  }
  if (onlinePrepared) void refreshOnlineRoom();
}

async function connectOnlineRoom(mode) {
  const code = document.getElementById('onlineCode').value.trim().toLowerCase();
  if (mode !== 'create' && !/^[a-f0-9]{10}$/.test(code)) {
    setOnlineStatus('部屋コードを10文字で入力してください。');
    return;
  }
  const controls = document.getElementById('onlineRoomControls');
  controls.inert = true;
  try {
    if (mode === 'watch') {
      await onlineRequest('/online/rooms/' + code + '?watch=1');
      onlineRoom = {code, side:null};
    } else {
      onlineRoom = await onlineRequest('/online/rooms' + (mode === 'join' ? '/' + code + '/join' : ''), 'POST');
    }
    enterSailOnlineRoom();
  } catch (error) {
    const messages = { roomNotFound: '部屋が見つかりません。', roomFull: 'その部屋には既に相手が参加しています。' };
    setOnlineStatus(messages[error.code] || '接続できませんでした。再試行してください。');
  } finally {
    controls.inert = false;
  }
}

function enterSailOnlineRoom() {
  state.plotSide = onlineRoom.side;
  renderFleetLists();
  document.getElementById('onlineRoomControls').hidden = true;
  document.getElementById('onlineProgress').hidden = false;
  onlinePollTimer = setInterval(refreshOnlineRoom, 380);
  void refreshOnlineRoom();
}

function startOnlinePlotPreview() {
  state.gameMode = 'human-vs-human';
  loadScenario(10);
  autoPlaceFleets();
  state.phase = 'moveNote';
  state.plotReady = { jp: false, us: false };
  document.getElementById('onlinePlotRoom').hidden = false;
  document.getElementById('onlineMovePhase').hidden = false;
  document.querySelector('.ph[data-ph="moveNote"]').classList.add('active');
  document.getElementById('phaseHint').hidden = true;
  for (const button of document.querySelectorAll('button.back, button[onclick^="saveGameToFile"], button[onclick^="downloadBattleLog"]')) {
    button.hidden = true;
  }
  document.querySelector('#plotPanel button[onclick="executeAllPlots()"]').textContent = '移動命令を提出';
  document.getElementById('onlineCreate').onclick = () => connectOnlineRoom('create');
  document.getElementById('onlineJoin').onclick = () => connectOnlineRoom('join');
  document.getElementById('onlineWatch').onclick = () => connectOnlineRoom('watch');
  if (!globalThis.crypto?.subtle) {
    document.getElementById('onlineRoomControls').inert = true;
    setOnlineStatus('localhost または HTTPS で開いてください。');
  } else {
    connectSailLobbyRoom();
  }
  updatePlotVisibility();
  updatePhaseButtons();
  return true;
}

function rollOnlineMovement() {
  if (onlineSeed === null) return null;
  onlineSeed ^= onlineSeed << 13;
  onlineSeed ^= onlineSeed >>> 17;
  onlineSeed ^= onlineSeed << 5;
  return 1 + ((onlineSeed >>> 0) % 6);
}

function finishOnlineMovement() {
  onlineSeed = null;
  onlineMovementComplete = true;
  setOnlineStatus('自分の画面で移動が完了しました。相手の完了を確認しています。');
  void refreshOnlineRoom();
}

function resetOnlineMovement() {
  onlinePreparing = false;
  onlinePrepared = null;
  onlineCommitted = false;
  onlineRevealed = false;
  onlineMovementStarted = false;
  onlineMovementComplete = false;
  onlineFinishReported = false;
  state.plotReady = { jp:false, us:false };
  state.plotSide = onlineRoom.side;
}
