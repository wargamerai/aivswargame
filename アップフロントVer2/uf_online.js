// Two-human play over a private, ordered peer channel.
// A snapshot is always written in host/guest order. Each browser restores it
// with its own seat as "player", so both seats use the normal human controls.
const UF_ONLINE = (() => {
  'use strict';

  const protocol = 1;
  const sideSeats = { player: 'host', ai: 'guest' };
  const otherSeat = seat => seat === 'host' ? 'guest' : 'host';
  const selectionKeys = [
    'selectedAction', 'selectedHand', 'fireSource', 'fireTarget', 'sniperTarget', 'terrainSelected',
    'playerAfvGroup', 'playerFirePlan', 'radioResolving', 'resolvingPlayerDiscards',
  ];
  const blockedKeys = new Set(['__proto__', 'constructor', 'prototype']);
  const maxCombatResults = 64;
  let room = null;
  let isApplying = false;
  let startedLocally = false;
  let startingTurn = false;
  let busyCount = 0;
  let syncTimer;
  let statusNote;
  let reactionSerial = 0;

  function translate(ja, en) {
    return radioText(ja, en);
  }

  // 相手の行動を画面の真ん中に短く出す（自動で消える・押すと閉じる・順番に出す。操作は止めない）
  const noticeQueue = [];
  let noticeShowing = false;

  function opponentNotice(lines, cards = []) {
    const text = (Array.isArray(lines) ? lines : [lines]).map(line => String(line ?? '').trim()).filter(Boolean);
    if (!text.length && !cards.length) return;
    noticeQueue.push({ lines: text.slice(0, 8), cards: cards.filter(card => card?.img).slice(0, 4) });
    if (noticeQueue.length > 12) noticeQueue.splice(0, noticeQueue.length - 12);
    if (!noticeShowing) showNextNotice();
  }

  function showNextNotice() {
    const next = noticeQueue.shift();
    if (!next) {
      noticeShowing = false;
      return;
    }
    noticeShowing = true;
    let box = document.getElementById('uf-online-notice');
    if (!box) {
      box = document.createElement('div');
      box.id = 'uf-online-notice';
      box.setAttribute('role', 'status');
      // 画面の真ん中より少し上（手番の表示と重ならないように）
      box.style.cssText = 'position:fixed;top:32%;left:50%;transform:translate(-50%,-50%);z-index:3400;' +
        'background:rgba(180,30,30,0.92);border:2px solid #f66;border-radius:8px;padding:12px 26px;color:#fff;' +
        'max-width:min(90vw,640px);box-sizing:border-box;text-align:center;cursor:pointer;transition:opacity 0.4s;' +
        'box-shadow:0 4px 16px rgba(0,0,0,0.5);';
      document.body.appendChild(box);
    }
    box.replaceChildren();
    const opponent = state?.ai?.name ? translate(state.ai.name, langTranslate(state.ai.name)) : translate('相手', 'Opponent');
    const head = document.createElement('div');
    head.style.cssText = 'font-size:14px;opacity:0.85;margin-bottom:4px;';
    head.textContent = '▶ ' + opponent;
    box.appendChild(head);
    for (const line of next.lines) {
      const row = document.createElement('div');
      row.style.cssText = 'font-size:20px;font-weight:bold;line-height:1.35;text-shadow:0 2px 4px rgba(0,0,0,0.7);';
      row.textContent = line;
      box.appendChild(row);
    }
    if (next.cards.length) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;justify-content:center;margin-top:8px;';
      for (const card of next.cards) {
        const image = document.createElement('img');
        image.src = card.img;
        image.alt = '';
        image.style.cssText = 'height:min(130px,18vh);border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,0.5);';
        row.appendChild(image);
      }
      box.appendChild(row);
    }
    const hint = document.createElement('div');
    hint.style.cssText = 'font-size:11px;opacity:0.7;margin-top:6px;';
    hint.textContent = translate('押すと閉じます', 'Tap to close');
    box.appendChild(hint);
    box.style.display = 'block';
    box.style.opacity = '1';
    box.style.pointerEvents = 'auto';
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      box.onclick = null;
      box.style.opacity = '0';
      box.style.pointerEvents = 'none';
      setTimeout(() => {
        box.style.display = 'none';
        showNextNotice();
      }, 400);
    };
    const timer = setTimeout(close, 3000 + 700 * next.lines.length);
    box.onclick = close;
  }

  /** 新しく届いた相手の記録（行動・結果のメッセージ）を、真ん中の知らせにする */
  function noticeNewEvents(previous, previousLength) {
    const events = UF_REPORT.events || [];
    if (!Array.isArray(previous) || events.length <= previousLength) return;
    // 同じ記録の続きか（同じ位置の行が同じ手番・同じ種類）を確かめる
    const last = previousLength - 1;
    if (last >= 0 && (!events[last] || events[last].turn !== previous[last]?.turn || events[last].kind !== previous[last]?.kind)) return;
    const shownByResult = room.noticedSinceSnapshot;
    const lines = events.slice(previousLength)
      .filter(entry => entry && entry.side === 'ai' && (entry.kind === 'ai' || entry.kind === 'msg'))
      .map(entry => String(entry.text || ''))
      .filter(text => text && !(shownByResult && /^行動: /.test(text)));
    if (lines.length) opponentNotice(lines.slice(-6));
  }

  function sideKey(key) {
    if (key === 'player' || key === 'ai' || /^(player|ai)[A-Z]/.test(key)) {
      return key.startsWith('player') ? 'ai' + key.slice(6) : 'player' + key.slice(2);
    }
    return key.replace(/^(player|ai)(?=:[0-9]+$)/, part => part === 'player' ? 'ai' : 'player');
  }

  function orient(encoded, invert, received = false) {
    function visit(value, depth) {
      if (depth > 128) throw new Error('Invalid online state');
      if (typeof value === 'string') {
        if (received && value.includes('<')) throw new Error('Invalid markup in online state');
        return invert ? (value === 'player' ? 'ai' : value === 'ai' ? 'player' :
          value.replace(/^(player|ai)(?=:[0-9]+$)/, side => side === 'player' ? 'ai' : 'player')) : value;
      }
      if (!value || typeof value !== 'object') return value;
      if (Array.isArray(value)) return value.map(entry => visit(entry, depth + 1));
      const output = {};
      for (const [key, entry] of Object.entries(value)) {
        if (blockedKeys.has(key)) throw new Error('Invalid online state field');
        if (key === '$obj') {
          const fields = {};
          const reportSnapshot = Array.isArray(entry?.p?.$arr) && Array.isArray(entry?.a?.$arr);
          for (const [name, field] of Object.entries(entry)) {
            if (blockedKeys.has(name)) throw new Error('Invalid online state field');
            const mapped = !invert ? name : reportSnapshot && name === 'p' ? 'a'
              : reportSnapshot && name === 'a' ? 'p' : sideKey(name);
            fields[mapped] = visit(field, depth + 1);
          }
          output[key] = fields;
        } else {
          output[key] = visit(entry, depth + 1);
        }
      }
      return output;
    }
    return visit(encoded, 0);
  }

  function updateStatus(message) {
    statusNote = message;
    const element = document.getElementById('uf-online-game-status');
    if (element && room?.started) {
      element.hidden = false;
      element.textContent = message;
    }
    UF_ONLINE_LOBBY?.setStatus(message);
    if (room?.started) {
      const enabled = canAct() && !busyCount;
      document.getElementById('game').classList.toggle('uf-online-waiting', !enabled);
      const actionsLocked = !enabled || state.phase !== 'play';
      document.querySelector('#action-pane .ap-cols').toggleAttribute('inert', actionsLocked);
      document.getElementById('end-turn-refill').disabled = actionsLocked;
      document.getElementById('uf-resign').disabled = actionsLocked;
      if (!enabled) hideContextMenu();
      const phaseSkip = document.getElementById('phase-skip');
      phaseSkip.disabled = state.phase !== 'terrainPlacement' || !enabled;
    }
  }

  function status() {
    if (!room?.started) return;
    if (!room.connected) {
      updateStatus(translate('オンライン対戦・接続を待っています。', 'Online match · Waiting for the connection.'));
    } else if (room.combatPending) {
      updateStatus(translate('画面の内容を確認してください。', 'Review the result on screen.'));
    } else if (state.phase === 'gameover') {
      updateStatus(translate('オンライン対戦・対局終了', 'Online match · Game over'));
    } else if (room.reaction) {
      updateStatus(room.reaction.resolve
        ? translate('相手の応答を待っています。', 'Waiting for the opponent’s reaction.')
        : translate('応答を選んでください。', 'Choose your reaction.'));
    } else if (busyCount && room.owner === room.seat && state.currentTurn === 'player') {
      updateStatus(translate('行動を処理しています。', 'Resolving the action.'));
    } else if (canAct()) {
      updateStatus(translate('オンライン対戦・あなたの手番', 'Online match · Your turn'));
    } else {
      updateStatus(translate('オンライン対戦・相手の手番', 'Online match · Opponent’s turn'));
    }
  }

  function canAct() {
    if (!room?.started) return !room;
    return !isApplying && !startingTurn && !room.reaction && !room.combatPending && room.connected && room.owner === room.seat &&
      ((state.phase === 'terrainPlacement' && state.terrainTurn === 'player') ||
       (state.phase === 'play' && state.currentTurn === 'player'));
  }

  function renderCanMutate() {
    return !room?.started || startedLocally || (!isApplying && room.owner === room.seat);
  }

  function send(kind, fields = {}) {
    return room?.connected && room.transport.send({ protocol, kind, ...fields });
  }

  function text(value, limit) {
    return typeof value === 'string' ? value.slice(0, limit) : '';
  }

  function resultNumbers(row, keys) {
    const fields = {};
    for (const key of keys) {
      if (Number.isFinite(row[key]) && Math.abs(row[key]) <= 1000) fields[key] = row[key];
    }
    return fields;
  }

  function cleanColor(value) {
    return value === '赤' || value === '黒' || value === '自動' ? value : '黒';
  }

  function publicCombatResult(data) {
    if (!data || !['fire', 'close-combat', 'action'].includes(data.type) ||
        !Array.isArray(data.rows) || data.rows.length > maxCombatResults) return null;
    const title = text(data.title, 1400);
    const result = { type: data.type, title, rows: [] };
    if (data.type === 'action') {
      if (!title || data.rows.length || !Array.isArray(data.cards) || data.cards.length > 32 ||
          !data.cards.every(card => Number.isSafeInteger(card?.num) && card.num >= 0 && card.num <= 999)) return null;
      result.cards = data.cards.map(({ num }) => ({ num }));
      return result;
    }
    for (const row of data.rows) {
      if (!row || typeof row !== 'object') return null;
      if (data.type === 'fire') {
        result.rows.push({
          name: text(row.name, 120), result: text(row.result, 64),
          rncColor: cleanColor(row.rncColor), wasPinned: row.wasPinned === true,
          kia: typeof row.kia === 'number' && Number.isFinite(row.kia) ? row.kia : text(row.kia, 12),
          ...resultNumbers(row, ['rnc', 'finalFP', 'sum', 'morale']),
        });
      } else {
        if (!['ATK_KIA', 'DEF_KIA', 'BOTH_KIA'].includes(row.result)) return null;
        result.rows.push({
          atkName: text(row.atkName, 120), defName: text(row.defName, 120),
          result: row.result, captured: row.captured === true,
          atkRncColor: cleanColor(row.atkRncColor), defRncColor: cleanColor(row.defRncColor),
          ...resultNumbers(row, ['atkCCV', 'defCCV', 'atkRnc', 'defRnc', 'atkTotal', 'defTotal', 'atkBonus', 'defBonus', 'concealMod']),
        });
      }
    }
    if (data.type === 'fire') {
      if (!Array.isArray(data.cards) || data.cards.length > maxCombatResults) return null;
      result.labeledCards = data.labeledCards === true;
      result.cards = data.cards.filter(card => card && Number.isSafeInteger(card.num) && card.num > 0)
        .map(card => ({ num: card.num, label: text(card.label, 160) }));
    }
    return result;
  }

  function flushCombatResults() {
    while (room?.outgoingCombat.length) {
      if (!send('combat-result', room.outgoingCombat[0])) return false;
      room.outgoingCombat.shift();
    }
    return true;
  }

  function publishCombatResult(type, title, rows, shownCards, cardLabels) {
    if (!room?.started || room.owner !== room.seat || isApplying || room.outgoingCombat.length >= maxCombatResults) return;
    const cards = (Array.isArray(shownCards) ? shownCards : shownCards ? [shownCards] : [])
      .flatMap((card, index) => {
        // A revealed face is identified by its registered card number. No hand,
        // deck position, or markup/URL is sent with the result.
        if (type === 'action' && (card === null || card?._faceDown)) return [{ num: 0 }];
        if (card?._faceDown) return [];
        const num = card?.terrain?.num;
        const face = Number.isSafeInteger(num) && typeof TERRAIN_CARDS !== 'undefined'
          && TERRAIN_CARDS.find(printed => printed.num === num && printed.img === card.img);
        return face ? [{ num, label: cardLabels?.[index] }] : [];
      });
    const result = publicCombatResult({
      type, title: String(title).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''),
      rows, cards, labeledCards: Boolean(cardLabels),
    });
    if (!result) return;
    room.outgoingCombat.push({ revision: room.revision, id: ++room.combatSerial, result });
    flushCombatResults();
    if (type !== 'action') window.UF_COMMON_ROOM?.publishResult(result, room.revision);
  }

  function publishAction(title, cards) {
    publishCombatResult('action', title, [], cards);
  }

  function receiveCombatResult(message) {
    if (!room.started || room.owner !== otherSeat(room.seat) || message.revision !== room.revision ||
        !Number.isSafeInteger(message.id) || message.id <= room.lastCombatId ||
        room.combatPending >= maxCombatResults) return;
    const result = publicCombatResult(message.result);
    if (!result) return;
    const match = room;
    match.lastCombatId = message.id;
    match.noticedSinceSnapshot = true;
    match.combatPending++;
    status();
    match.combatPresentation = match.combatPresentation.then(async () => {
      if (room !== match) return;
      // A card enlarged while waiting should not cover the opponent's result.
      if (document.getElementById('card-overlay')?.classList.contains('active')) {
        closeCardOverlay();
        if (document.getElementById('card-overlay')?.classList.contains('active')) closeCardOverlay();
      }
      const opponent = translate(state.ai.name, langTranslate(state.ai.name));
      if (result.type === 'action') {
        const cards = result.cards.map(({ num }) => num === 0
          ? { img: encPath('upfrontimages/地形カード/AD Back.gif') }
          : TERRAIN_CARDS.find(card => card.num === num));
        // 相手の行動は真ん中に短く出す（自動で消え、操作を止めない）
        opponentNotice(result.title.split('\n'), cards);
        return;
      }
      if (result.type === 'close-combat') {
        await presentAIAction(`${opponent}: ${result.title.split('\n')[0]}`);
        await window.CC_ACTION?.presentCCResultOverlay?.(result.title, result.rows);
        return;
      }
      const faces = typeof TERRAIN_CARDS === 'undefined' ? [] : result.cards.flatMap(({ num, label }) => {
        const printed = TERRAIN_CARDS.find(card => card.num === num);
        return printed?.img ? [{ image: { img: printed.img }, label }] : [];
      });
      const cards = faces.map(face => face.image);
      await presentAIAction(`${opponent}: ${result.title.split('\n')[0]}`, cards);
      await presentFireResultOverlay(result.title, result.rows, cards,
        result.labeledCards ? faces.map(face => face.label) : undefined, true);
    }).catch(error => {
      console.error('Up Front online combat display:', error);
    }).finally(() => {
      match.combatPending--;
      if (room === match) status();
    });
  }

  function resetSelection() {
    selectionKeys.forEach(key => { if (key in state) state[key] = null; });
    state.selectedHand = new Set();
    document.querySelectorAll('.action-btn.active').forEach(element => element.classList.remove('active'));
  }

  function encodeBoard(full) {
    const board = { ...state };
    for (const key of selectionKeys) delete board[key];
    if (!full) {
      // The observing browser needs its own hand, hand counts and public board.
      // Only a transfer of turn authority sends the full state to its new owner.
      board.playerHand = Array(state.playerHand.length).fill(null);
      board.terrainDeck = {
        ...state.terrainDeck,
        draw: Array(state.terrainDeck.draw.length).fill(null),
        discard: Array(state.terrainDeck.discard.length).fill(null),
      };
    }
    // The report preserves the same public action log when control passes.
    return ufSaveEncode({ state: board, report: UF_REPORT, discard: window.DISCARD_RULES.getState() });
  }

  function makeSnapshot(nextOwner) {
    return orient(encodeBoard(Boolean(nextOwner) && nextOwner !== room.seat), room.seat === 'guest');
  }

  function checkpoint() {
    if (!room?.started || !canAct() || state.phase !== 'play' || state.currentTurn !== 'player') {
      throw new Error(translate('自分の手番で操作できるときに保存してください。', 'Save during your own turn.'));
    }
    if (busyCount || startingTurn || room.reaction || room.combatPending || room.outgoingCombat.length ||
        ufActionInProgress() || deckAttackInProgress() || state.selectedHand?.size ||
        state.radioResolving || state.resolvingPlayerDiscards) {
      throw new Error(translate('行動や判定を終えてから保存してください。', 'Finish the current action or result before saving.'));
    }
    if (JSON.stringify(makeSnapshot(room.owner)) !== room.lastSent) {
      throw new Error(translate('盤面を同期しています。少し待ってから保存してください。', 'Wait for the board to sync before saving.'));
    }
    return { data: encodeBoard(true), revision: room.revision };
  }

  function canonicalOwner(board, seat) {
    const actor = board.phase === 'terrainPlacement' ? board.terrainTurn : board.currentTurn;
    if (!sideSeats[actor]) return null;
    return actor === 'player' ? seat : otherSeat(seat);
  }

  function writeSnapshot(force = false) {
    if (!room?.started || !room.connected || isApplying ||
        (!startedLocally && room.owner !== room.seat)) return;
    if (!flushCombatResults()) {
      syncSoon();
      return;
    }
    if (room.reaction) {
      retryReaction();
      return;
    }
    if (busyCount || startingTurn || deckAttackInProgress() || state.radioResolving || state.resolvingPlayerDiscards) {
      syncSoon();
      return;
    }
    const owner = state.phase === 'gameover' ? null : canonicalOwner(state, room.seat);
    const data = makeSnapshot(owner);
    const serialized = JSON.stringify(data);
    if (!force && serialized === room.lastSent) return;
    const revision = room.revision + 1;
    if (!send('snapshot', { revision, owner, data })) {
      updateStatus(translate('同期できません。接続の回復を待っています。', 'Sync paused. Waiting for the connection.'));
      syncSoon();
      return;
    }
    room.revision = revision;
    room.owner = owner;
    window.UF_COMMON_ROOM?.publishBoard(owner, revision);
    if (owner !== room.seat) {
      state.aiHand.fill(null);
      state.terrainDeck.draw.fill(null);
      state.terrainDeck.discard.fill(null);
    }
    room.lastSent = serialized;
    startedLocally = false;
    status();
  }

  function syncSoon(force = false) {
    if (!room?.started || isApplying || (!startedLocally && room.owner !== room.seat)) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => writeSnapshot(force), force ? 0 : 90);
  }

  function redraw() {
    document.getElementById('faction-select').style.display = 'none';
    document.getElementById('setup-screen').classList.remove('active');
    document.getElementById('game').classList.add('active');
    const reveal = document.getElementById('show-ai-discard-front');
    reveal.checked = false;
    reveal.closest('label').hidden = true;
    document.getElementById('uf-save-controls').hidden = true;
    if (state.phase === 'play') {
      document.querySelectorAll('#action-pane .action-btn').forEach(button => { button.disabled = false; });
    }
    document.getElementById('phase-banner').classList.toggle('active', state.phase === 'terrainPlacement');
    document.getElementById('player-name').textContent = state.player.flag + ' ' + state.player.name;
    document.getElementById('ai-name').textContent = state.ai.flag + ' ' + state.ai.name;
    for (const side of ['player', 'ai']) {
      document.getElementById(side + '-hand-max').textContent = state[side].handMax;
      document.getElementById(side + '-hand-draw').textContent = state[side].handDraw;
      updateCommissarMarker(side);
      renderField(side);
    }
    state.aiHandCount = state.aiHand.length;
    renderHands();
    updatePhaseBanner();
    updateDeckCounts();
    updateConfirmBtn();
    updateDecideBtn();
    status();
    renderUFActionLog();
  }

  async function beginLocalTurn() {
    if (!room?.started || room.owner !== room.seat || state.phase !== 'play') return;
    const match = room;
    if (startingTurn) return;
    startingTurn = true;
    try {
      if (match.combatPending) await match.combatPresentation;
      if (room !== match || room.owner !== room.seat || state.phase !== 'play') return;
      updateTurnBanner();
      state.actionDone = false;
      state.actedGroups = new Set();
      window.DISCARD_RULES.resetTurn();
      checkWoundEndurance();
      if (state.phase === 'play' && !settleDeckTimeLimit()) {
        await runBerserkAtTurnStart('player');
        if (state.phase === 'play' && !settleDeckTimeLimit()) {
          noteScenarioTurnStart('player');
          await runBanzaiAtTurnStart('player');
        }
      }
    } finally {
      startingTurn = false;
      if (room === match) {
        redraw();
        syncSoon();
      }
    }
  }

  function decodeSnapshot(data, seat, owner) {
    const all = ufSaveDecode(orient(data, seat === 'guest', true));
    if (!all?.state || !all.report || !all.discard || !['terrainPlacement', 'play', 'gameover'].includes(all.state.phase) ||
        !getFactionKey(all.state.player) || !getFactionKey(all.state.ai) ||
        !Array.isArray(all.state.playerHand) || !Array.isArray(all.state.aiHand) ||
        !Array.isArray(all.state.groups?.player) || !Array.isArray(all.state.groups?.ai) ||
        [...all.state.groups.player, ...all.state.groups.ai].some(group => group && !/^[A-Z]$/.test(group.name)) ||
        (all.state.phase === 'gameover' ? owner !== null : canonicalOwner(all.state, seat) !== owner)) return null;
    return all;
  }

  function applyDecoded(all) {
    isApplying = true;
    try {
      Object.keys(state).forEach(key => { delete state[key]; });
      Object.assign(state, all.state);
      Object.assign(UF_REPORT, all.report);
      resetSelection();
      window.DISCARD_RULES.setState(all.discard);
      redraw();
    } finally {
      isApplying = false;
    }
  }

  function receiveSnapshot(message) {
    const { data, revision, owner } = message;
    if (revision !== room.revision + 1 || (!room.started && room.seat !== 'guest') ||
        (room.started && room.owner !== otherSeat(room.seat)) ||
        (owner !== null && owner !== 'host' && owner !== 'guest')) return;
    const all = decodeSnapshot(data, room.seat, owner);
    if (!all) return;
    const previousOwner = room.owner;
    const enteredPlay = state.phase !== 'play' && all.state.phase === 'play';
    const newTurn = owner === room.seat && (previousOwner !== owner || state.phase === 'terrainPlacement');
    room.started = true;
    room.revision = revision;
    room.owner = owner;
    room.lastResponse = null;
    const previousEvents = UF_REPORT.events;
    const previousLength = Array.isArray(previousEvents) ? previousEvents.length : 0;
    const watching = previousOwner === otherSeat(room.seat) && ['play', 'gameover'].includes(state.phase);
    applyDecoded(all);
    if (watching) {
      try { noticeNewEvents(previousEvents, previousLength); } catch (error) { console.error('Up Front online notice:', error); }
    }
    room.noticedSinceSnapshot = false;
    status();
    if (state.phase === 'gameover') {
      const match = room;
      if (!match.combatPending) ufShowGameOver();
      else void match.combatPresentation.then(() => {
        if (room === match && state.phase === 'gameover') ufShowGameOver();
      });
    }
    if (newTurn && state.phase === 'play') { window.UF_COMMON_ROOM?.turnStarted?.(); void beginLocalTurn(); }
    else if (enteredPlay) updateTurnBanner();
  }

  function retryReaction() {
    const reaction = room?.reaction;
    if (reaction?.resolve) {
      if (!flushCombatResults()) {
        syncSoon();
        return;
      }
      const { id, revision, purpose, data } = reaction;
      send('reaction', { id, revision, purpose, data });
    } else if (room?.lastResponse) {
      send('response', room.lastResponse);
    }
  }

  function requestReaction(kind, data) {
    if (!room?.started || room.owner !== room.seat || room.reaction) return Promise.resolve(null);
    const id = ++reactionSerial;
    return new Promise(resolve => {
      room.reaction = { id, revision: room.revision, purpose: kind, data, resolve };
      retryReaction();
      status();
    });
  }

  async function receiveReaction(message) {
    if (!room.started || room.owner !== otherSeat(room.seat) ||
        message.revision !== room.revision || !Number.isSafeInteger(message.id) ||
        !window.UF_ONLINE_REACTIONS) return;
    if (room.lastResponse?.id === message.id) {
      retryReaction();
      return;
    }
    if (room.reaction || message.id <= room.lastReaction) return;
    const match = room;
    room.lastReaction = message.id;
    room.reaction = { id: message.id };
    status();
    let result = null;
    try {
      if (match.combatPending) await match.combatPresentation;
      if (room !== match || room.reaction?.id !== message.id) return;
      result = await window.UF_ONLINE_REACTIONS.respond(message.purpose, message.data);
    } finally {
      if (room === match) {
        room.reaction = null;
        room.lastResponse = { id: message.id, revision: message.revision, result };
        retryReaction();
        status();
      }
    }
  }

  function receiveResponse(message) {
    if (room.owner !== room.seat || message.revision !== room.revision ||
        room.reaction?.id !== message.id || !room.reaction.resolve ||
        (message.result !== null && !Number.isInteger(message.result))) return;
    const { resolve } = room.reaction;
    room.reaction = null;
    status();
    resolve(message.result);
    syncSoon();
  }

  // シナリオ表の「〜 sets up and moves 1st」のとおり、先に編成する側（ユーザーの指示 2026-12-17）
  //   A・B・M は RNC で決め、R は特別ルールなので、ここでは同時に編成する
  const setsUpFirst = {
    C: 'attacker', D: 'attacker', E: 'attacker', F: 'attacker', H: 'attacker', K: 'attacker', L: 'attacker',
    O: 'attacker', Q: 'attacker', S: 'attacker', T: 'attacker', U: 'attacker', V: 'attacker', W: 'attacker',
    G: 'defender', P: 'defender', X: 'defender', I: 'ger', N: 'axis',
  };
  const axisFactions = ['ger', 'ita', 'jpn', 'fin'];
  function firstSeat() {
    const who = room?.config && setsUpFirst[room.config.scenarioId];
    if (!who) return null;
    const attackerSeatName = room.config.hostSide === 'attacker' ? 'host' : 'guest';
    const defenderSeatName = attackerSeatName === 'host' ? 'guest' : 'host';
    if (who === 'attacker') return attackerSeatName;
    if (who === 'defender') return defenderSeatName;
    const isFirst = faction => who === 'ger' ? faction === 'ger' : axisFactions.includes(faction);
    if (isFirst(room.config.attacker) && !isFirst(room.config.defender)) return attackerSeatName;
    if (isFirst(room.config.defender) && !isFirst(room.config.attacker)) return defenderSeatName;
    return null;
  }
  function attackerSeat() { return firstSeat(); }
  function waitingForAttacker() {
    const first = firstSeat();
    return Boolean(first && room.seat !== first && !room.formations[first]);
  }

  function showAttackerFormation(formation) {
    document.getElementById('uf-online-attacker-formation')?.remove();
    if (!formation) return;
    const box = document.createElement('div');
    box.id = 'uf-online-attacker-formation';
    const title = document.createElement('div');
    title.className = 'uf-online-attacker-title';
    title.textContent = translate('相手の編成', 'Opponent’s setup');
    box.append(title);
    const groups = document.createElement('div');
    groups.className = 'uf-online-attacker-groups';
    formation.groups.forEach((group, i) => {
      if (!group.length) return;
      const grp = document.createElement('div');
      grp.className = 'uf-online-attacker-group';
      const head = document.createElement('div');
      head.textContent = 'GROUP ' + 'ABCD'[i];
      grp.append(head);
      const cards = document.createElement('div');
      cards.className = 'uf-online-attacker-cards';
      for (const num of group) {
        const def = getSoldierDef(formation.faction, num);
        const card = document.createElement('div');
        card.className = 'uf-online-attacker-card';
        const img = document.createElement('img');
        img.src = soldierFrontImage(formation.faction, num, def);
        img.alt = def?.name || '#' + num;
        img.title = def?.name || '#' + num;
        card.append(img);
        cards.append(card);
      }
      grp.append(cards);
      groups.append(grp);
    });
    box.append(groups);
    (document.getElementById('uf-online-setup-status') || document.getElementById('setup-title')).after(box);
  }

  function lockFormation(locked) {
    document.getElementById('setup-screen').classList.toggle('uf-online-formation-locked', locked);
    if (locked) document.getElementById('setup-start').disabled = true;
    else renderSetup();
  }

  function showFormation() {
    UF_ONLINE_LOBBY.openFormation(room.config, room.seat);
    showAttackerFormation(null);
    if (waitingForAttacker()) {
      lockFormation(true);
      updateStatus(translate('相手が先に編成します。相手の編成を待っています。',
        'Your opponent sets up first. Waiting for their setup.'));
      return;
    }
    updateStatus(translate('自軍を編成してください。', 'Set up your force.'));
  }

  function attackerFormationArrived(formation) {
    room.formations[attackerSeat()] = formation;
    showAttackerFormation(formation);
    lockFormation(false);
    updateStatus(translate('相手の編成を見て、自軍を編成してください。',
      'Look at your opponent’s setup and set up your force.'));
  }

  function startAsHost() {
    if (room.seat !== 'host' || room.started || !room.formations.host || !room.formations.guest) return;
    UF_ONLINE_LOBBY.restoreFormation(room.config, 'host', room.formations.host);
    room.started = true;
    room.owner = 'host';
    startedLocally = true;
    try {
      if (startGameWithSetup(room.formations.guest) === false) throw new Error('Online game setup could not start.');
      redraw();
      writeSnapshot(true);
    } catch (error) {
      room.started = false;
      startedLocally = false;
      throw error;
    }
  }

  function receive(message) {
    if (!room || !message || message.protocol !== protocol) return;
    try {
      switch (message.kind) {
        case 'room':
          if (room.seat === 'guest' && !room.config) {
            UF_ONLINE_LOBBY.resolve(message.config, 'guest');
            room.config = message.config;
            showFormation();
          }
          break;
        case 'formation':
          if (room.seat === 'host' && room.config && !room.started && !room.formations.guest) {
            UF_ONLINE_LOBBY.validateFormation(room.config, 'guest', message.formation);
            if (waitingForAttacker()) attackerFormationArrived(message.formation);
            else room.formations.guest = message.formation;
            startAsHost();
          } else if (room.seat === 'guest' && room.config && !room.started && waitingForAttacker()) {
            UF_ONLINE_LOBBY.validateFormation(room.config, 'host', message.formation);
            attackerFormationArrived(message.formation);
          }
          break;
        case 'snapshot': receiveSnapshot(message); break;
        case 'combat-result': receiveCombatResult(message); break;
        case 'reaction': void receiveReaction(message).catch(fail); break;
        case 'response': receiveResponse(message); break;
      }
    } catch (error) {
      fail(error);
    }
  }

  function fail(error) {
    console.error('Up Front online:', error);
    if (room) room.connected = false;
    updateStatus(translate('同期を停止しました。ページを開き直し、新しい部屋で対戦してください。',
      'Sync stopped. Reload the page to start a new room.'));
  }

  function newRoom(seat, config, restored = null) {
    if (room?.started) throw new Error('An online match is already open.');
    if (room) leaveRoom();
    const match = {
      seat, config, formations: {}, connected: false, started: false,
      revision: 0, owner: null, lastReaction: 0, reaction: null, lastSent: null,
      combatSerial: 0, lastCombatId: 0, combatPending: 0, combatPresentation: Promise.resolve(), outgoingCombat: [],
    };
    room = match;
    match.transport = UF_ONLINE_TRANSPORT.create({
      onOpen() {
        if (room !== match) return;
        room.connected = true;
        window.UF_COMMON_ROOM?.peerStatus('connected');
        if (seat === 'host') {
          if (restored) {
            match.started = true;
            match.owner = 'host';
            applyDecoded(restored);
            updateTurnBanner();
            startedLocally = true;
            writeSnapshot(true);
          } else {
            send('room', { config });
            showFormation();
          }
        }
      },
      onMessage(message) { if (room === match) receive(message); },
      onClose() {
        if (room !== match) return;
        room.connected = false;
        window.UF_COMMON_ROOM?.peerStatus('disconnected');
        window.UF_CHOICES?.cancel();
        window.UF_ONLINE_REACTIONS?.cancelPending();
        if (room.started) {
          updateStatus(translate('接続が切れました。ページを開き直して招待を作り直してください。',
            'Connection lost. Reload and create a fresh invitation.'));
        } else {
          updateStatus(translate('接続が切れました。招待を作り直してください。',
            'Connection lost. Create a fresh invitation.'));
        }
      },
      onStatus(type) {
        if (room !== match || !room.started) return;
        if (type === 'disconnected' || type === 'failed') room.connected = false;
        else if (type === 'connected') {
          room.connected = true;
          retryReaction();
          syncSoon(true);
        }
        status();
      },
    });
    return match;
  }

  async function createRoom(config, checkpointData) {
    let restored;
    if (checkpointData) {
      restored = decodeSnapshot(checkpointData, 'host', 'host');
      if (restored?.state.phase !== 'play' || !Array.isArray(restored.state.terrainDeck?.draw)) {
        throw new Error(translate('保存した対戦データを読み込めません。', 'The saved match could not be read.'));
      }
    } else {
      UF_ONLINE_LOBBY.resolve(config, 'host');
    }
    const room = newRoom('host', config, restored);
    const offer = await room.transport.offer();
    if (location.protocol === 'file:') return { invite: offer };
    const invite = new URL(location.href);
    invite.hash = 'uf-online=' + offer;
    return { invite: invite.href };
  }

  async function joinRoom(invite) {
    const value = String(invite).trim();
    const match = /(?:^|#)uf-online=([A-Za-z0-9_-]+)$/.exec(value);
    const offer = match ? match[1] : value;
    if (!/^[A-Za-z0-9_-]+$/.test(offer)) throw new Error('Invalid invitation.');
    const room = newRoom('guest', null);
    const answer = await room.transport.answer(offer);
    return { answer };
  }

  async function acceptAnswer(answer) {
    if (!room || room.seat !== 'host') throw new Error('Create an invitation first.');
    await room.transport.acceptAnswer(String(answer).trim());
  }

  function leaveRoom() {
    if (!room || room.started) return;
    const previous = room;
    room = null;
    previous.transport.close();
    updateStatus('');
  }

  function submitFormation() {
    if (!room || !room.config || room.started) return false;
    if (!room.connected || room.formations[room.seat] || waitingForAttacker()) return true;
    try {
      const formation = UF_ONLINE_LOBBY.collectFormation(room.config, room.seat);
      room.formations[room.seat] = formation;
      if (room.seat === 'host' && attackerSeat() === 'host' &&
          !send('formation', { formation })) throw new Error('Could not submit formation.');
      if (room.seat === 'host') startAsHost();
      else if (!send('formation', { formation })) throw new Error('Could not submit formation.');
      if (!room.started) {
        document.getElementById('setup-start').disabled = true;
        document.getElementById('setup-screen').classList.add('uf-online-formation-locked');
        updateStatus(translate('相手の編成待ち', 'Waiting for the other player’s setup'));
      }
    } catch (error) {
      delete room.formations[room.seat];
      alert(error.message);
    }
    return true;
  }

  function phaseAdvanced(enteringPlay = false) {
    if (!room?.started) return;
    status();
    if (enteringPlay && state.currentTurn === 'player' && room.owner === room.seat) void beginLocalTurn();
    syncSoon(true);
  }

  function cancelSetup() {
    leaveRoom();
    const setup = document.getElementById('setup-screen');
    setup.classList.remove('uf-online-formation-locked');
    showAttackerFormation(null);
    document.getElementById('setup-start').textContent = translate('対局開始', 'Start game');
  }

  function inputBlocked(event) {
    if (!room?.started || (canAct() && !busyCount)) return;
    const node = event.target;
    if (!node.closest) return;
    if (node.closest('#ufGameOver') || node.closest('#uf-online-game-status, .uf-common-chat, .ap-action-log') || node.closest('dialog') ||
        node.closest('#card-overlay') || node.closest('.lang-btn, .zoom-ctl')) return;
    if (node.closest('#game, #phase-skip, #ctx-menu, #wound-choices') &&
        !((event.shiftKey || event.altKey) && node.closest('.hand-card, img'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  document.addEventListener('click', inputBlocked, true);
  document.addEventListener('contextmenu', inputBlocked, true);
  document.addEventListener('change', inputBlocked, true);
  window.addEventListener('pagehide', () => room?.transport?.close());

  function mount() {
    UF_ONLINE_LOBBY.bind({ createRoom, joinRoom, acceptAnswer, leaveRoom });
    if (window.UF_COMMON_ROOM?.enabled) {
      window.UF_COMMON_ROOM.attach({ createRoom, joinRoom, acceptAnswer, checkpoint, openSetup: UF_ONLINE_LOBBY.openShared });
      return;
    }
    if (new URLSearchParams(location.hash.slice(1)).has('uf-online')) UF_ONLINE_LOBBY.open();
  }

  function actionStart() {
    busyCount++;
    status();
  }

  function actionEnd() {
    busyCount = Math.max(0, busyCount - 1);
    status();
    syncSoon();
  }

  return {
    mount, submitFormation, canAct, renderCanMutate, syncSoon, phaseAdvanced, requestReaction, cancelSetup,
    publishCombatResult, publishAction, opponentNotice,
    get active() { return Boolean(room?.started); },
    get pendingSetup() { return Boolean(room?.config && !room.started); },
    get isApplying() { return isApplying; },
    get busy() { return busyCount > 0; },
    get statusText() { return statusNote; },
    orient,
    actionStart, actionEnd,
    async runAction(action) {
      if (!canAct() || busyCount) return;
      actionStart();
      try {
        return await action();
      } finally {
        actionEnd();
      }
    },
  };
})();

window.UF_ONLINE = UF_ONLINE;
