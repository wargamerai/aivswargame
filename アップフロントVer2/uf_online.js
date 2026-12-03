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
    return !isApplying && !startingTurn && !room.reaction && room.connected && room.owner === room.seat &&
      ((state.phase === 'terrainPlacement' && state.terrainTurn === 'player') ||
       (state.phase === 'play' && state.currentTurn === 'player'));
  }

  function renderCanMutate() {
    return !room?.started || startedLocally || (!isApplying && room.owner === room.seat);
  }

  function send(kind, fields = {}) {
    return room?.connected && room.transport.send({ protocol, kind, ...fields });
  }

  function resetSelection() {
    selectionKeys.forEach(key => { if (key in state) state[key] = null; });
    state.selectedHand = new Set();
    document.querySelectorAll('.action-btn.active').forEach(element => element.classList.remove('active'));
  }

  function makeSnapshot(nextOwner) {
    const board = { ...state };
    for (const key of selectionKeys) delete board[key];
    if (nextOwner === room.seat || !nextOwner) {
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
    const data = ufSaveEncode({ state: board, report: UF_REPORT, discard: window.DISCARD_RULES.getState() });
    return orient(data, room.seat === 'guest');
  }

  function canonicalOwner(board, seat) {
    const actor = board.phase === 'terrainPlacement' ? board.terrainTurn : board.currentTurn;
    if (!sideSeats[actor]) return null;
    return actor === 'player' ? seat : otherSeat(seat);
  }

  function writeSnapshot(force = false) {
    if (!room?.started || !room.connected || isApplying || room.reaction ||
        (!startedLocally && room.owner !== room.seat)) return;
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
    state.actionDone = false;
    state.actedGroups = new Set();
    window.DISCARD_RULES.resetTurn();
    try {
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
        updateTurnBanner();
        syncSoon();
      }
    }
  }

  function receiveSnapshot(message) {
    const { data, revision, owner } = message;
    if (revision !== room.revision + 1 || (!room.started && room.seat !== 'guest') ||
        (room.started && room.owner !== otherSeat(room.seat)) ||
        (owner !== null && owner !== 'host' && owner !== 'guest')) return;
    const all = ufSaveDecode(orient(data, room.seat === 'guest', true));
    if (!all?.state || !['terrainPlacement', 'play', 'gameover'].includes(all.state.phase) ||
        !getFactionKey(all.state.player) || !getFactionKey(all.state.ai) ||
        !Array.isArray(all.state.playerHand) || !Array.isArray(all.state.aiHand) ||
        !Array.isArray(all.state.groups?.player) || !Array.isArray(all.state.groups?.ai) ||
        [...all.state.groups.player, ...all.state.groups.ai].some(group => group && !/^[A-Z]$/.test(group.name)) ||
        (all.state.phase === 'gameover' ? owner !== null : canonicalOwner(all.state, room.seat) !== owner)) return;
    const previousOwner = room.owner;
    const newTurn = owner === room.seat && (previousOwner !== owner || state.phase === 'terrainPlacement');
    room.started = true;
    room.revision = revision;
    room.owner = owner;
    room.lastResponse = null;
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
    status();
    if (state.phase === 'gameover') ufShowGameOver();
    if (newTurn && state.phase === 'play') void beginLocalTurn();
  }

  function retryReaction() {
    const reaction = room?.reaction;
    if (reaction?.resolve) {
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

  function showFormation() {
    UF_ONLINE_LOBBY.openFormation(room.config, room.seat);
    updateStatus(translate('自軍を編成してください。', 'Set up your force.'));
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
            room.formations.guest = message.formation;
            startAsHost();
          }
          break;
        case 'snapshot': receiveSnapshot(message); break;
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

  function newRoom(seat, config) {
    if (room?.started) throw new Error('An online match is already open.');
    if (room) leaveRoom();
    const match = {
      seat, config, formations: {}, connected: false, started: false,
      revision: 0, owner: null, lastReaction: 0, reaction: null, lastSent: null,
    };
    room = match;
    match.transport = UF_ONLINE_TRANSPORT.create({
      onOpen() {
        if (room !== match) return;
        room.connected = true;
        if (seat === 'host') {
          send('room', { config });
          showFormation();
        }
      },
      onMessage(message) { if (room === match) receive(message); },
      onClose() {
        if (room !== match) return;
        room.connected = false;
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

  async function createRoom(config) {
    UF_ONLINE_LOBBY.resolve(config, 'host');
    const room = newRoom('host', config);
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
    if (!room.connected || room.formations[room.seat]) return true;
    try {
      const formation = UF_ONLINE_LOBBY.collectFormation(room.config, room.seat);
      room.formations[room.seat] = formation;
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
    document.getElementById('setup-start').textContent = translate('対局開始', 'Start game');
  }

  function inputBlocked(event) {
    if (!room?.started || (canAct() && !busyCount)) return;
    const node = event.target;
    if (!node.closest) return;
    if (node.closest('#ufGameOver') || node.closest('#uf-online-game-status') || node.closest('dialog') ||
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
