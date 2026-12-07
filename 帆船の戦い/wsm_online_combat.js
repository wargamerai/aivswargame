'use strict';

let onlineSnapshot = null;
let onlineBoardRevision = 0;
let onlineResolvingPhase = false;
let onlineCombatHostTurn = null;
let onlineCombatScreen = null;
let onlineCombatRevision = 0;
let onlineCombatWaiting = false;
let onlineScreenQueue = Promise.resolve();
let onlineNoticeUntil = 0;

const sailScreenTags = new Set('div span b strong small br table tbody thead tr td th p em i'.split(' '));
const sailScreenClasses = new Set('wb wbl wbt wbg wbf wbn v hit hrt on mr show'.split(' '));
const sailScreenStyles = new Set('background background-color border border-bottom border-left border-radius color display flex flex-wrap font-size font-weight font-family gap height line-height margin margin-top margin-left margin-bottom min-width min-height max-width opacity padding padding-bottom text-align vertical-align white-space width border-collapse'.split(' '));
const sailWait = ms => new Promise(resolve => setTimeout(resolve, ms));
const sailSeat = side => side === 'jp' ? 'Mars（青）' : 'Hercule（赤）';

function sailScreenBody(html) {
  const template = document.createElement('template');
  template.innerHTML = html || '';
  for (const bar of template.content.querySelectorAll('.wb')) {
    const after = Number(bar.dataset.a), before = Number(bar.dataset.b), max = Number(bar.dataset.m) || 1;
    bar.querySelector('.wbf').style.width = Math.max(0, Math.min(100, after / max * 100)) + '%';
    const value = bar.querySelector('.v');
    value.textContent = after === before ? String(after) : after + '（' + (after - before) + '）';
    if (after < before) value.classList.add('hit');
  }
  function pack(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent.trim() ? { tag: 'span', text: node.textContent } : null;
    if (!sailScreenTags.has(node.localName)) return null;
    const item = { tag: node.localName };
    const classes = Array.from(node.classList).filter(key => sailScreenClasses.has(key));
    if (classes.includes('mr') && !classes.includes('show')) classes.push('show');
    if (classes.length) item.className = classes.join(' ');
    const styles = Array.from(node.style).filter(key => sailScreenStyles.has(key)).map(key => key + ':' + node.style.getPropertyValue(key));
    if (styles.length) item.style = styles.join(';');
    if (node.childElementCount) item.children = Array.from(node.childNodes, pack).filter(Boolean);
    else item.text = node.textContent;
    return item;
  }
  return Array.from(template.content.childNodes, pack).filter(Boolean);
}

function sailScreenElement(node) {
  const element = document.createElement(sailScreenTags.has(node.tag) ? node.tag : 'span');
  if (node.className) element.className = node.className.split(' ').filter(value => sailScreenClasses.has(value)).join(' ');
  for (const declaration of (node.style || '').split(';')) {
    const colon = declaration.indexOf(':');
    const key = declaration.slice(0, colon);
    const value = declaration.slice(colon + 1).trim();
    if (colon > 0 && sailScreenStyles.has(key) && /^[#(),.%+\-\w ]+$/u.test(value)) element.style.setProperty(key, value);
  }
  if (node.children) element.append(...node.children.map(sailScreenElement));
  else if (node.text) element.textContent = node.text;
  return element;
}

function onlineRoomPath() { return '/online/rooms/' + onlineRoom.code; }
function onlinePhaseMayAdvance() {
  return onlineRoom?.side === 'jp' && !!onlineSnapshot?.joined && !onlineResolvingPhase &&
    !state.gameEnded && onlineSnapshot.phase === state.phase && onlineSnapshot.turn === state.turn && onlineSnapshot.phaseComplete &&
    (state.phase !== 'moveNote' || onlineMovementComplete && onlineSnapshot.finished.jp && onlineSnapshot.finished.us);
}

function sailBoardSnapshot() {
  const strip = value => typeof value === 'string' ? value.replace(/<[^>]+>/g, '').replace(/[<>&"'\x00-\x1f\x7f\\]/g, '') : value;
  return JSON.parse(JSON.stringify({
    turn: state.turn, phase: state.phase, jpFleet: state.jpFleet, usFleet: state.usFleet, wind: state.wind,
    damageSeqCounter: state.damageSeqCounter, plotExecTurn: state._plotExecTurn ?? null,
    gameEnded: Boolean(state.gameEnded), gameResult: state.gameResult ?? null,
    log: state.log.slice(-160),
  }, (key, value) => strip(value)));
}

function applySailBoard(board) {
  Object.assign(state, {
    turn: board.turn, phase: board.phase, jpFleet: board.jpFleet, usFleet: board.usFleet,
    wind: board.wind, log: board.log, damageSeqCounter: board.damageSeqCounter,
    _plotExecTurn: board.plotExecTurn, gameEnded: board.gameEnded, gameResult: board.gameResult,
    plotSide: onlineRoom.side, selectedShip: null, gunneryArrows: [],
  });
  const log = document.getElementById('actionLog');
  log.replaceChildren(...state.log.map(text => {
    const line = document.createElement('div');
    line.className = 'log-line';
    line.textContent = sailLogDisplayText(text);
    return line;
  }));
  log.scrollTop = log.scrollHeight;
  draw();
}

function acceptSailRoom(snapshot) {
  const previous = onlineSnapshot;
  onlineSnapshot = snapshot;
  if (previous && snapshot.turn !== previous.turn) resetOnlineMovement();
  if (snapshot.board && snapshot.boardRevision > onlineBoardRevision) {
    onlineBoardRevision = snapshot.boardRevision;
    if (onlineRoom.side !== 'jp' || !previous) applySailBoard(structuredClone(snapshot.board));
  }
  if ((onlineRoom.side !== 'jp' || !previous && snapshot.phase === 'moveNote') &&
      (snapshot.phase !== state.phase || snapshot.turn !== state.turn)) {
    state.turn = snapshot.turn;
    state.phase = snapshot.phase;
    draw();
  }
  if (snapshot.screenRevision > onlineCombatRevision) {
    onlineCombatRevision = snapshot.screenRevision;
    paintSailCombat(snapshot.screen);
  }
  updatePhaseButtons();
}

function paintSailCombat(screen) {
  onlineCombatScreen?.remove();
  onlineCombatScreen = null;
  onlineCombatWaiting = false;
  if (!screen) return;
  if (screen.private && screen.seat !== onlineRoom.side) {
    screen = { ...screen, title:'選択待ち', body:[], options:[] };
  }
  if (screen.kind === 'dice') {
    if (onlineRoom.side !== 'jp') void showDiceRollAnimation(screen.dice[0], true);
    return;
  }
  _wbStyle();
  const overlay = document.createElement('div');
  const panel = document.createElement('div');
  overlay.className = 'online-combat-screen';
  overlay.dataset.screen = String(screen.id);
  overlay.style.cssText = screen.kind === 'notice'
    ? 'position:fixed;inset:70px 0 auto;z-index:1990;display:flex;justify-content:center;pointer-events:none;'
    : 'position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:2000;display:flex;align-items:center;justify-content:center;';
  panel.style.cssText = 'background:#1a2a3a;color:#fff;padding:20px;border:2px solid #ffcc44;border-radius:8px;width:min(640px,92vw);max-height:82vh;overflow:auto;';
  const title = document.createElement('h3');
  title.textContent = screen.title;
  title.style.cssText = 'color:#ffcc44;margin:0 0 12px;border-bottom:1px solid #456;padding-bottom:6px;';
  panel.append(title, ...(screen.body || []).map(sailScreenElement));
  if (screen.seat) {
    const line = document.createElement('p');
    line.textContent = sailSeat(screen.seat) + 'が選択します';
    line.style.color = '#aaccff';
    const choiceRow = document.createElement('div');
    choiceRow.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    for (const [index, label] of (screen.options || []).entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.style.cssText = 'padding:8px 12px;background:#446e91;color:#fff;border:1px solid #78a5c2;border-radius:4px;';
      button.disabled = onlineRoom.side !== screen.seat;
      button.onclick = async () => {
        if (onlineCombatWaiting) return;
        onlineCombatWaiting = true;
        for (const option of choiceRow.children) option.disabled = true;
        try {
          await onlineRequest(onlineRoomPath() + '/answer', 'POST', { id: screen.id, index });
          line.textContent = '選択済み。処理を待っています。';
          if (onlineRoom.side === 'jp') void refreshOnlineRoom();
        } catch (error) {
          if (error.status === 409) return;
          onlineCombatWaiting = false;
          for (const option of choiceRow.children) option.disabled = false;
          line.textContent = '送信できませんでした。もう一度選択してください。';
        }
      };
      choiceRow.append(button);
    }
    panel.append(line, choiceRow);
  }
  overlay.append(panel);
  document.body.append(overlay);
  onlineCombatScreen = overlay;
}

function publishSailScreen(screen) {
  const operation = onlineScreenQueue.then(async () => {
    const response = await onlineRequest(onlineRoomPath() + '/screen', 'POST', { ...onlineCombatHostTurn, screen });
    if (response.screenRevision > onlineCombatRevision) {
      onlineCombatRevision = response.screenRevision;
      paintSailCombat(screen ? { ...screen, id: response.screenRevision } : null);
    }
    return response.screenRevision;
  });
  onlineScreenQueue = operation.catch(() => {});
  return operation;
}

async function askSailCombat(seat, title, html, labels, options = {}) {
  const id = await publishSailScreen({ kind:'prompt', seat, title, body:sailScreenBody(html), options:labels, private:!!options.private });
  while (onlineResolvingPhase) {
    const current = onlineSnapshot?.screen;
    if (current?.id === id && Number.isInteger(current.answer)) return current.answer;
    if (onlineSnapshot && !onlineSnapshot.joined) throw new Error('対戦相手との接続が切れました。');
    await sailWait(120);
  }
  throw new Error('戦闘の進行が中断されました。');
}

function sailCombatNotice(title, detail, dice, duration) {
  if (!onlineResolvingPhase || !onlineCombatHostTurn || onlineCombatHostTurn.phase === 'moveNote') return false;
  const ms = Math.min(2600, duration || 1500);
  onlineNoticeUntil = Date.now() + ms;
  void publishSailScreen({ kind:'notice', title, body:sailScreenBody((detail || '').replace(/\n/g, '<br>') + (dice ? '<div>' + dice + '</div>' : '')), duration:ms })
    .catch(() => setOnlineStatus('戦闘表示の通信を確認しています。'));
  return true;
}

async function sailCombatDice(die) {
  await publishSailScreen({ kind:'dice', title:'ダイスロール', body:[], dice:[die] });
  return showDiceRollAnimation(die, true);
}

async function advanceSailOnlinePhase() {
  if (!onlinePhaseMayAdvance()) return;
  const phases = PHASE_ORDER;
  const next = phases[(phases.indexOf(state.phase) + 1) % phases.length];
  onlineResolvingPhase = true;
  onlineNoticeUntil = 0;
  updatePhaseButtons();
  try {
    const phase = await onlineRequest(onlineRoomPath() + '/phase', 'POST', { turn:state.turn, phase:next });
    onlineCombatHostTurn = { turn:phase.turn, phase:phase.phase };
    if (state.turn !== phase.turn) resetOnlineMovement();
    onlineSeed = phase.seed ?? null;
    await advancePhase(true);
    if (state.phase !== phase.phase || state.turn !== phase.turn) throw new Error('フェイズが一致しません。');
    if (state.phase !== 'moveNote') {
      await onlineScreenQueue;
      await sailWait(Math.max(0, onlineNoticeUntil - Date.now()));
      const done = await onlineRequest(onlineRoomPath() + '/checkpoint', 'POST', { ...onlineCombatHostTurn, board:sailBoardSnapshot() });
      onlineBoardRevision = done.boardRevision;
    }
  } catch (error) {
    setOnlineStatus('処理が中断されました。' + (error.code || error.message));
  } finally {
    onlineSeed = null;
    onlineResolvingPhase = false;
    onlineCombatHostTurn = null;
    void refreshOnlineRoom();
    updatePhaseButtons();
  }
}

async function sailBoardingChoices(ships) {
  const choices = [];
  for (const ship of ships) {
    const total = (ship.crew?.abilities || []).reduce((sum, value) => sum + (value || 0), 0);
    const pick = (name, available) => askSailCombat(ship.side, ship.name + '：' + name,
      '<p>残り ' + available + ' セクション。全乗員を割り当てると砲撃できません。</p>',
      Array.from({ length: available + 1 }, (_, n) => n + ' セクション'), { private:true });
    const obp = await pick('接舷攻撃隊', total);
    const dbp = await pick('防御隊', total - obp);
    const tbp = await pick('上甲板隊', total - obp - dbp);
    const enemies = getChainEnemies(ship);
    const targetIndex = obp && enemies.length > 1
      ? await askSailCombat(ship.side, ship.name + '：接舷攻撃の目標', '', enemies.map(enemy => enemy.name), { private:true })
      : 0;
    choices.push({ ship, obp, dbp, tbp, target:enemies[targetIndex]?.name || null });
  }
  return choices;
}

async function sailReloadChoices(ships) {
  const choices = [];
  for (const ship of ships) {
    const sides = ['L', 'R'];
    const sideNames = { L:'左舷', R:'右舷' };
    const availableAmmo = shotOptionsFor(ship);
    const canReload = !ship._reloadedThisTurn && !ship._springTurned && !ship.raisingAnchorTurns;
    const emptySides = sides.filter(side => ship[side === 'L' ? 'firedLeftDirty' : 'firedRightDirty']);
    const empty = canReload ? emptySides : [];
    const reload = { L:false, R:false };
    const ammo = { L:ship.loadedShot.L, R:ship.loadedShot.R };
    const plannedAmmo = { ...ship.plannedShot };
    const reloadOrder = empty.length ? await askSailCombat(ship.side, ship.name + '：装填',
      '<p>空の舷側を1つ選びます。二重弾の装填には2ターンかかります。</p>',
      ['装填しない', ...empty.map(side => sideNames[side] + 'に装填')], { private:true }) : 0;
    if (reloadOrder) reload[empty[reloadOrder - 1]] = true;
    for (const side of sides) {
      const current = plannedAmmo[side];
      const pick = await askSailCombat(ship.side, ship.name + ' ' + sideNames[side] + '：' + (reload[side] ? '装填弾種' : '次回装填弾種'),
        '<p>現在の指定：' + (SHOT_TYPE_JP[current] || current) + '</p>',
        ['指定を維持', ...availableAmmo.map(type => SHOT_TYPE_JP[type])], { private:true });
      if (pick) plannedAmmo[side] = availableAmmo[pick - 1];
      if (reload[side]) ammo[side] = plannedAmmo[side];
    }
    choices.push({ ship, reload, ammo, plannedAmmo });
  }
  return choices;
}

async function sailSailChoices(ships) {
  const choices = [];
  for (const ship of ships) {
    const modes = ['battle', 'full'];
    const choice = await askSailCombat(ship.side, ship.name + '：帆状態',
      '<p>現在：' + (SAIL_STATE_JP[ship.sailState] || ship.sailState) + '。全帆では被弾時の索具ダメージが2倍です。</p>',
      modes.map(mode => SAIL_STATE_JP[mode]), { private:true });
    choices.push({ ship, sailState:modes[choice] });
  }
  return choices;
}
