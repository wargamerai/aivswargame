(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  const roomId = params.get('room');
  const enabled = Boolean(roomId);
  const spectating = params.get('spectate') === '1';
  const demoSeat = params.get('demoSeat');
  const directPlay = window.WAS_DIRECT_PLAY;
  const english = () => (params.get('lang') || document.documentElement.lang).startsWith('en');
  const tr = (ja, en) => english() ? en : ja;
  const seatName = seat => seat === 'allies' ? tr('連合軍', 'Allies') : tr('枢軸軍', 'Axis');
  const lobby = '../online-lobby/index.html' + (params.get('lang') ? '?lang=' + encodeURIComponent(params.get('lang')) : '');
  const endpoint = '/api/rooms/' + encodeURIComponent(roomId || '');
  const sides = new Set(['allies', 'axis']);
  const requestedSeat = sides.has(params.get('seat')) ? params.get('seat') : null;
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

  let credentials = null;
  let room = null;
  let appliedRevision = -1;
  let busy = false;
  let online = false;
  let polling = false;
  let errorText = '';
  let decisionText = '';
  let dialog = null;
  let status = null;
  const playerNames = {};
  let saveButton = null;
  let loadButton = null;
  let fileStatus = null;
  let transferring = false;
  let spectatorViewButton = null;
  let joinNotice = null;
  let joinNoticeText = null;
  let titleBeforeJoin = null;
  let titleWithNotice = null;
  let activePrompt = null;
  let clearAfterReconnect = false;
  let combatView = null;
  let chat = null;
  let pollingPlans = false;
  // 部屋が変わったら知らせが届く（相手の操作をすぐ映す）。届かない環境では、これまでどおり定期的に見に行く
  let pushed = false;
  let changeWaiters = [];
  let lastActivity = '';
  function waitChange(ms) {
    return new Promise(resolve => {
      const entry = { resolve, timer: setTimeout(() => { changeWaiters = changeWaiters.filter(item => item !== entry); resolve(); }, ms) };
      changeWaiters.push(entry);
    });
  }
  function wakeWaiters() {
    const waiting = changeWaiters;
    changeWaiters = [];
    for (const entry of waiting) { clearTimeout(entry.timer); entry.resolve(); }
  }
  function onRoomChange() {
    wakeWaiters();
    void refresh();
    void refreshPlan();
    void combatView?.poll?.();
    void chat?.poll?.();
  }
  // 自分がいま何をしているかを、相手の画面に出す（修理を選んでいる、など）
  function announce(ja, en = ja) {
    if (!enabled || !room?.seat || room.status !== 'playing') return;
    const clean = value => String(value || '').replace(/[\s\u2063]+/g, ' ').trim().slice(0, 190);
    const value = clean(ja) ? clean(ja) + '\u2063' + clean(en) : '';
    if (value === lastActivity) return;
    lastActivity = value;
    void request('/activity', 'POST', { text: value }).catch(() => {});
  }

  function readCredentials() {
    if (spectating) return null;
    if (!sides.has(demoSeat)) return window.WAS_ONLINE_SAVES.readSeat(roomId, requestedSeat);
    try {
      const key = 'wasOnlineRoom:' + roomId + ':demo:' + demoSeat;
      const data = JSON.parse(sessionStorage.getItem(key));
      return data && data.id === roomId && data.seat === demoSeat
        && typeof data.token === 'string' ? data : null;
    } catch {
      return null;
    }
  }
  function hasControl() {
    if (!online || !room?.seat || room.seat !== room.activeSeat) return false;
    return room.status === 'playing' || (room.status === 'waiting' && !room.snapshot);
  }
  function canAct() { return !enabled || (hasControl() && !busy); }
  function make(tag, className, label) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (label) el.textContent = label;
    return el;
  }
  function gameContext() {
    window.WAS_GAME?.setOnlineContext(room?.seat || null, hasControl(), !room?.snapshot);
  }
  function setSpectatorMap(viewingMap) {
    document.body.classList.toggle('was-spectator-map', viewingMap);
    spectatorViewButton.textContent = viewingMap ? tr('戦闘画面へ', 'Return to battle') : tr('盤面を見る', 'View map');
    spectatorViewButton.setAttribute('aria-pressed', String(viewingMap));
    if (!viewingMap) document.getElementById('modal')?.classList.remove('show');
  }
  function dismissJoinNotice() {
    joinNotice.hidden = true;
    if (document.title === titleWithNotice) document.title = titleBeforeJoin;
    titleWithNotice = null;
  }
  function showOpponentJoin(previous, next) {
    if (!joinNotice || !next.seat || previous?.seat !== next.seat || previous.status !== 'waiting' || next.status !== 'playing') return;
    const side = next.seat === 'axis' ? 'allies' : 'axis';
    const name = next.seats?.[side]?.name;
    if (!name || previous.seats?.[side]) return;
    joinNoticeText.textContent = tr(`${name}さんが参加しました`, `${name} joined the match`);
    joinNotice.hidden = false;
    titleBeforeJoin = document.title;
    titleWithNotice = tr('対戦相手が参加', 'Opponent joined') + ' ｜ ' + titleBeforeJoin;
    document.title = titleWithNotice;
  }
  function updateStatus() {
    if (!status) return;
    let message = tr('オンラインの部屋に接続中', 'Connecting to the room');
    if (room) {
      const identity = room.seat ? seatName(room.seat) : tr('観戦', 'Spectator');
      let progress = tr('対戦相手を待っています', 'Waiting for an opponent');
      if (room.status === 'playing') {
        if (!room.snapshot) progress = room.seat
          ? tr('相手参加済み · 開始操作を待っています', 'Opponent joined · Waiting for setup')
          : tr('ホストの開始操作を待っています', 'Waiting for the host to start');
        else if (busy) progress = tr('処理中', 'Action in progress');
        else if (room.seat && room.seat === room.activeSeat) progress = tr('★あなたの手番です。操作してください', '★Your turn. Make your moves');
        else if (room.seat) progress = tr('相手の手番です（' + seatName(room.activeSeat) + 'の操作待ち）。終わるまでお待ちください', "Opponent's turn (" + seatName(room.activeSeat) + ' to act). Please wait');
        else progress = tr(seatName(room.activeSeat) + 'の操作待ち', seatName(room.activeSeat) + ' to act');
        // 相手がいま何をしているか（修理を選んでいる、など）
        if (room.activity?.text && room.activity.seat !== room.seat) {
          const [ja, en] = String(room.activity.text).split('\u2063');
          progress = tr(seatName(room.activity.seat) + '：' + ja, seatName(room.activity.seat) + ': ' + (en || ja));
        }
      }
      if (room.status === 'finished') progress = tr('対戦終了', 'Match finished');
      message = identity + ' · ' + progress;
    }
    status.textContent = errorText || decisionText || message;
    status.classList.toggle('connection-warning', Boolean(errorText));
    for (const side of sides) {
      const name = room?.seats?.[side]?.name ?? tr('参加待ち', 'Waiting');
      if (playerNames[side].textContent !== name) playerNames[side].textContent = name;
    }
    if (saveButton) {
      saveButton.disabled = transferring || !room?.seat || !room.snapshot || room.status === 'finished';
    }
    if (loadButton) loadButton.disabled = transferring;
    if (spectatorViewButton) {
      const inCombat = room?.snapshot?.vars?.phaseIdx === 6 && room.snapshot.vars.combatInProgress;
      spectatorViewButton.hidden = !inCombat;
      if (!inCombat && document.body.classList.contains('was-spectator-map')) setSpectatorMap(false);
    }
  }
  async function request(suffix, method = 'GET', payload) {
    const headers = { Accept: 'application/json' };
    if (credentials) headers.Authorization = 'Bearer ' + credentials.token;
    if (payload !== undefined) headers['Content-Type'] = 'application/json';
    const response = await (window.WAS_ROOM_FETCH || fetch)(endpoint + suffix, {
      method, headers, cache: 'no-store',
      body: payload === undefined ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    const data = await response.json();
    if (!response.ok) throw Object.assign(new Error(data.message || ('HTTP ' + response.status)), { status: response.status });
    return data;
  }
  function apply(data, restore = true) {
    const previous = room;
    if (!room || data.revision >= room.revision) room = data;
    const authoritative = room;
    if (restore && !busy && authoritative.snapshot && authoritative.revision !== appliedRevision) {
      window.WAS_GAME?.restore(authoritative.snapshot, authoritative.seat || null);
      appliedRevision = authoritative.revision;
    }
    online = true;
    gameContext();
    updateStatus();
    showOpponentJoin(previous, authoritative);
    combatView?.updateRoom(authoritative.prompt);
    chat?.updateRoom(authoritative);
    if (!busy) showIncomingPrompt(authoritative.prompt);
  }
  async function refresh() {
    if (polling) return;
    polling = true;
    try {
      const data = await request('');
      if (clearAfterReconnect && data.status === 'playing' && data.seat && data.seat === data.activeSeat) {
        if (data.prompt) {
          await request('/prompt', 'DELETE', { revision: data.revision });
          data.prompt = null;
        }
        if (data.snapshot?.vars?.combatInProgress) {
          await request('/plans', 'DELETE', { revision: data.revision });
          await request('/dice', 'DELETE', { revision: data.revision });
          await request('/combat-view', 'POST', { revision: data.revision, frame: { visible: false } });
        }
      }
      clearAfterReconnect = false;
      errorText = '';
      apply(data);
    } catch (error) {
      online = false;
      if (error.status === 404) errorText = directPlay
        ? tr('対戦が見つかりません。直接対戦の設定へ戻ってください。', 'Match not found. Return to direct play setup.')
        : tr('部屋が見つかりません。ロビーに戻ってください。', 'Room not found. Return to the lobby.');
      else if (error.status === 401 || error.status === 403) errorText = directPlay
        ? tr('参加情報を確認できません。直接対戦の設定へ戻ってください。', 'Could not verify your seat. Return to direct play setup.')
        : tr('参加情報を確認できません。ロビーに戻ってください。', 'Could not verify your seat. Return to the lobby.');
      else errorText = tr('接続を確認しています。', 'Reconnecting…');
      gameContext();
      updateStatus();
    } finally {
      polling = false;
    }
  }
  async function commit(nextSeat, statusName) {
    if (!enabled) return;
    const snapshot = window.WAS_GAME.snapshot();
    const data = await request('/state', 'POST', {
      revision: room.revision, snapshot, activeSeat: nextSeat || room.activeSeat, status: statusName,
    });
    appliedRevision = data.revision;
    apply(data, false);
  }
  async function publishDice(check) {
    if (!enabled) return;
    return request('/dice', 'POST', {
      revision: room.revision, actor: check.actor, target: check.target,
      phase: check.phase, rolls: check.rolls, result: check.result,
    });
  }
  async function refreshPlan() {
    if (pollingPlans || !room?.seat || room.seat === room.activeSeat) return;
    if (!combatView?.isCombat()) {
      combatView?.updatePlan(null);
      return;
    }
    pollingPlans = true;
    try {
      const plan = await request('/plans');
      if (combatView.isCombat()) combatView.updatePlan(plan.id ? plan : null);
    } catch {
      // Keep the draft while the connection recovers.
    } finally {
      pollingPlans = false;
    }
  }

  async function askPlans(plans) {
    if (!plans.allies && !plans.axis) return { allies: [], axis: [] };
    const revision = room.revision;
    const started = await request('/plans', 'POST', { revision, plans });
    combatView.updatePlan(started);
    try {
      for (const until = Date.now() + 10 * 60 * 1000; Date.now() < until;) {
        await (pushed ? waitChange(3000) : delay(450));
        let plan;
        try {
          plan = await request('/plans');
        } catch (error) {
          if (!error.status || error.status >= 500) continue;
          throw error;
        }
        if (plan.id !== started.id) throw new Error(tr('選択はすでに終了しました。', 'Planning has ended.'));
        combatView.updatePlan(plan);
        if (plan.answers) return plan.answers;
      }
      throw new Error(tr('相手の決定を待つ時間を超えました。', 'Timed out waiting for confirmation.'));
    } finally {
      combatView.updatePlan(null);
      await request('/plans', 'DELETE', { revision }).catch(() => {});
    }
  }
  async function runAction(action) {
    if (!canAct()) return;
    busy = true;
    updateStatus();
    try {
      return await action();
    } catch (error) {
      // A failed or uncertain write must not leave an unsynchronized board playable.
      clearAfterReconnect = true;
      online = false;
      if (room?.snapshot) {
        window.WAS_GAME.restore(room.snapshot, room.seat);
        appliedRevision = room.revision;
      }
      errorText = error.message || tr('操作を共有できませんでした。', 'Could not share the action.');
      updateStatus();
      console.error('War at Sea online:', error);
    } finally {
      busy = false;
      gameContext();
      updateStatus();
      if (!online || !polling) void refresh();
    }
  }
  function showQuestion(question, options, choose) {
    const title = dialog.querySelector('h2');
    const choices = dialog.querySelector('.was-online-choices');
    title.textContent = question;
    choices.replaceChildren();
    for (const option of options) {
      const button = make('button', '', String(option.label));
      button.type = 'button';
      button.addEventListener('click', async () => {
        const all = [...choices.querySelectorAll('button')];
        all.forEach(item => { item.disabled = true; });
        try {
          await choose(option.value);
        } catch (error) {
          errorText = error.message;
          updateStatus();
          dialog.querySelector('.was-online-question-error').textContent = error.message;
          all.forEach(item => { item.disabled = false; });
        }
      });
      choices.appendChild(button);
    }
    dialog.querySelector('.was-online-question-error').textContent = '';
    if (!dialog.open) dialog.showModal();
  }
  function closeQuestion() {
    if (dialog.open) dialog.close();
  }
  let incomingForm = null;
  function dropIncomingForm() {
    if (incomingForm === null) return;
    incomingForm = null;
    window.WAS_GAME?.cancelForm?.();
  }
  function showIncomingPrompt(prompt) {
    if (combatView?.isCombat()) {
      if (activePrompt !== null) closeQuestion();
      activePrompt = null;
      dropIncomingForm();
      return;
    }
    if (!room?.seat || !prompt || prompt.seat !== room.seat || Object.hasOwn(prompt, 'answer')) {
      if (activePrompt !== null) closeQuestion();
      activePrompt = null;
      dropIncomingForm();
      return;
    }
    if (activePrompt === prompt.id) return;
    activePrompt = prompt.id;
    if (prompt.form && window.WAS_GAME?.answerForm) {
      // 修理・帰還などは、一人用と同じ表の画面で答える
      closeQuestion();
      const id = prompt.id;
      incomingForm = id;
      void (async () => {
        for (;;) {
          const value = await window.WAS_GAME.answerForm(prompt.form, prompt.question);
          if (incomingForm !== id) return;
          try {
            await request('/answer', 'POST', { promptId: id, value });
            incomingForm = null;
            return;
          } catch (error) {
            if (error.status === 409) return;
            errorText = error.message;
            updateStatus();
          }
        }
      })();
      return;
    }
    showQuestion(prompt.question, prompt.options, async value => {
      await request('/answer', 'POST', { promptId: prompt.id, value });
      closeQuestion();
    });
  }
  async function ask(side, question, options, settings = {}) {
    if (!options.length) throw new Error('No legal choice for ' + side);
    const shared = combatView?.isCombat();
    if (room.seat === side) {
      // 自分で選ぶ間は、相手の画面に「〜を選んでいます」と出す
      announce(question.split('\n')[0] + ' を選んでいます', 'choosing: ' + question.split('\n')[0]);
      if (shared) {
        return new Promise(resolve => combatView.setDecision(side, question, options, {
          ...settings, choose: value => { combatView.clearDecision(); resolve(value); },
        }));
      }
      return new Promise(resolve => showQuestion(question, options, value => {
        closeQuestion();
        resolve(value);
      }));
    }
    const { promptId } = await request('/prompt', 'POST', {
      revision: room.revision, seat: side, question, options, ...(settings.form ? { form: settings.form } : {}),
    });
    if (shared) {
      combatView.setDecision(side, question, options, { ...settings, key: promptId });
      await combatView.flush();
    }
    const until = Date.now() + 10 * 60 * 1000;
    decisionText = tr(seatName(side) + 'に選択を依頼しました。', 'Waiting for a decision by ' + seatName(side));
    updateStatus();
    document.querySelector('.was-online-defer')?.remove();
    const cancel = make('button', 'was-online-defer', tr('この操作を取り消す', 'Cancel this action'));
    let canceled = false;
    cancel.onclick = () => { canceled = true; cancel.disabled = true; };
    status.after(cancel);
    try {
      while (Date.now() < until && !canceled) {
        await (pushed ? waitChange(3000) : delay(700));
        const data = await request('');
        if (data.prompt?.id !== promptId) throw new Error(tr('選択の依頼が終了しました。', 'The decision request was closed.'));
        if (Object.hasOwn(data.prompt, 'answer')) return data.prompt.answer;
      }
      throw new Error(tr('選択を取り消しました。最後に共有した盤面に戻ります。', 'Decision canceled. Restoring the last shared board.'));
    } finally {
      cancel.remove();
      if (shared) combatView.clearDecision();
      decisionText = '';
      updateStatus();
    }
  }
  // 表の質問（修理・帰還など）。自分の番なら自分の画面で、相手の番なら相手の画面で、一人用と同じ表を出す
  async function askForm(side, question, form, english = question) {
    if (room.seat === side) {
      announce(question + ' を選んでいます', 'choosing: ' + english);
      try {
        return await window.WAS_GAME.answerForm(form, question);
      } finally {
        announce('');
      }
    }
    return ask(side, question, [{ label: question, value: 'form' }], { form });
  }
  async function saveMatch() {
    if (saveButton.disabled) return;
    transferring = true;
    fileStatus.textContent = tr('保存中', 'Saving…');
    updateStatus();
    try {
      const save = await request('/save');
      window.WAS_ONLINE_SAVES.download(save);
      const vars = save.snapshot.vars;
      fileStatus.textContent = vars.combatInProgress
        ? tr(`第${vars.currentTurn}ターンの戦闘で、直前に確定した盤面を保存しました。`, 'Saved the latest confirmed battle position.')
        : tr(`第${vars.currentTurn}ターンの確定盤面を保存しました。`, `Saved the confirmed Turn ${vars.currentTurn} position.`);
    } catch (error) {
      fileStatus.textContent = error.message;
    } finally {
      transferring = false;
      updateStatus();
    }
  }
  async function loadMatch(file) {
    if (directPlay || !file || transferring) return;
    transferring = true;
    fileStatus.textContent = tr('読み込み中', 'Loading…');
    updateStatus();
    try {
      const restored = await window.WAS_ONLINE_SAVES.restore(file);
      if (!window.WAS_ONLINE_SAVES.remember(restored)) {
        throw new Error(tr('参加情報を保存できませんでした。', 'Could not save your seat in this browser.'));
      }
      const next = new URL(location.href);
      next.searchParams.set('room', restored.id);
      next.searchParams.set('seat', restored.seat);
      next.searchParams.delete('demoSeat');
      next.searchParams.delete('spectate');
      let target = window;
      if (sides.has(demoSeat)) {
        try {
          if (window.top.location.origin === location.origin &&
             window.top.location.pathname.endsWith('/battle-demo.html')) target = window.top;
        } catch {
          // An embedded game may not have access to its parent page.
        }
      }
      target.location.assign(next);
    } catch (error) {
      fileStatus.textContent = error.message;
      transferring = false;
      updateStatus();
    }
  }
  function install() {
    const top = document.getElementById('topbar') || document.getElementById('topBar');
    const bar = make('div', 'was-online-bar');
    const tools = make('div', 'was-online-tools');
    const hasDirectShell = typeof directPlay?.exit === 'function';
    const returnControl = directPlay
      ? make('button', 'locBtn was-direct-exit no-lang', hasDirectShell
        ? tr('直接対戦を退出', 'Leave direct match')
        : tr('直接対戦の設定へ', 'Direct play setup'))
      : make('a', 'was-online-lobby-link', tr('オンラインロビー', 'Online lobby'));
    if (directPlay) {
      returnControl.type = 'button';
      returnControl.onclick = hasDirectShell
        ? () => directPlay.exit()
        : () => location.assign('../online-lobby/direct.html?game=war-at-sea&lang=' + tr('ja', 'en'));
    } else {
      returnControl.href = lobby;
      window.WAS_FIREBASE_LOBBY?.lobbyLink(returnControl, lobby, roomId);
    }
    if (enabled) {
      for (const id of ['toggleUnits', 'toggleForce', 'onlineLogBtn']) {
        const control = document.getElementById(id);
        if (control) tools.appendChild(control);
      }
      tools.appendChild(returnControl);
      status = make('span', 'was-online-status');
      status.setAttribute('aria-live', 'polite');
      bar.appendChild(status);
      const names = make('div', 'was-online-player-names');
      for (const side of sides) {
        const player = make('span', 'was-online-player');
        playerNames[side] = make('strong');
        player.append(seatName(side) + ' ', playerNames[side]);
        names.appendChild(player);
      }
      bar.appendChild(names);
      if (!spectating) {
        joinNotice = make('span', 'was-online-join-notice');
        joinNotice.hidden = true;
        joinNoticeText = make('span');
        joinNoticeText.setAttribute('role', 'status');
        const dismiss = make('button', 'locBtn', '×');
        dismiss.type = 'button';
        dismiss.setAttribute('aria-label', tr('参加通知を閉じる', 'Dismiss join notice'));
        dismiss.onclick = dismissJoinNotice;
        joinNotice.append(joinNoticeText, dismiss);
        bar.appendChild(joinNotice);
      }
      if (spectating) {
        spectatorViewButton = make('button', 'locBtn was-spectator-view');
        spectatorViewButton.type = 'button';
        spectatorViewButton.hidden = true;
        spectatorViewButton.setAttribute('aria-controls', 'combatModal');
        spectatorViewButton.onclick = () => setSpectatorMap(!document.body.classList.contains('was-spectator-map'));
        setSpectatorMap(false);
        tools.appendChild(spectatorViewButton);
      } else {
        saveButton = make('button', 'locBtn was-online-save', tr('保存', 'Save'));
        saveButton.type = 'button';
        saveButton.title = tr('対戦の確定済み盤面を保存します', 'Save the most recent confirmed game position');
        saveButton.onclick = () => void saveMatch();
        tools.appendChild(saveButton);
        if (!directPlay) {
          loadButton = make('button', 'locBtn was-online-load', tr('読み込み', 'Load'));
          loadButton.type = 'button';
          const file = make('input');
          file.type = 'file';
          file.accept = 'application/json,.json';
          file.hidden = true;
          loadButton.onclick = () => file.click();
          file.onchange = () => {
            const chosen = file.files[0];
            file.value = '';
            void loadMatch(chosen);
          };
          tools.append(loadButton, file);
        }
        fileStatus = make('span', 'was-online-file-status');
        fileStatus.setAttribute('role', 'status');
        tools.appendChild(fileStatus);
      }
      document.body.classList.add('was-online-sidebar');
      document.getElementById('onlineResignBtn').parentElement.hidden = true;
      document.getElementById('rightPane').appendChild(tools);
      new ResizeObserver(() => {
        document.body.style.setProperty('--was-online-tools-clearance', (tools.offsetHeight + 16) + 'px');
      }).observe(tools);
    } else {
      document.getElementById('wasDirectEntry')?.removeAttribute('hidden');
      bar.appendChild(returnControl);
    }
    if (top) top.appendChild(bar);
    else document.body.prepend(bar);
    const css = make('style');
    css.textContent = `
      .was-online-bar {display:flex; flex-wrap:wrap; align-items:center; gap:5px 12px; padding:5px 10px; background:#102b42; color:#e1f0f7; font-size:13px; position:relative; z-index:1101;}
      .was-online-lobby-link {color:#b7e4ff; text-decoration:underline;}
      body.was-online-sidebar #rightPane {display:flex;flex-direction:column;}
      body.was-online-sidebar #rightPane > * {flex-shrink:0;}
      .was-online-tools {position:sticky;bottom:0;z-index:1101;margin-top:auto;display:flex;align-items:center;flex-wrap:wrap;gap:5px 8px;
        padding:6px 8px;border-top:1px solid #234;background:#13243a;font-size:13px;}
      .was-online-tools button, .was-online-tools a {white-space:nowrap;}
      .was-online-tools .was-online-file-status {flex-basis:100%;}
      body.was-online-sidebar #combatModal {padding-bottom:var(--was-online-tools-clearance,48px);}
      body.was-online-sidebar #combatModal .combat-box {max-height:min(88vh,calc(100% - 12px));}
      .was-online-player-names {display:flex; flex-wrap:wrap; gap:3px 10px; min-width:0;}
      .was-online-player {overflow-wrap:anywhere;}
      .was-online-join-notice {display:inline-flex;align-items:center;gap:5px;padding:3px 6px;border-radius:3px;background:#e7bf5b;color:#19202a;font-weight:bold;}
      .was-online-join-notice[hidden] {display:none;}
      .was-online-file-status:empty {display:none;}
      .was-online-status.connection-warning {color:#ffd394;}
      body.was-spectator-map #combatModal, body.was-spectator-map #combatOverlayFlash {display:none;}
      .was-online-question {width:min(560px,calc(100% - 28px)); max-height:calc(100% - 28px); margin:auto; padding:20px; border:1px solid #5b819b; border-radius:8px; background:#102b42; color:#fff;}
      .was-online-question::backdrop {background:#07151edb;}
      .was-online-question h2 {font-size:18px; margin-bottom:10px; white-space:pre-line;}
      .was-online-choices {display:grid; gap:6px;}
      .was-online-choices button, .was-online-defer {padding:7px 10px; font:inherit; text-align:left; cursor:pointer;}
      .was-online-question-error {color:#ffd394; margin-top:8px;}
    `;
    document.head.appendChild(css);
    if (!enabled) return;
    credentials = readCredentials();
    dialog = make('dialog', 'was-online-question');
    const heading = make('h2');
    heading.id = 'was-online-question-heading';
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.addEventListener('cancel', event => event.preventDefault());
    dialog.append(heading, make('div', 'was-online-choices'), make('p', 'was-online-question-error'));
    document.body.appendChild(dialog);
    combatView = window.WAS_COMBAT_VIEW.create({
      request, currentRoom: () => room, translate: tr, seatName, pushed: () => pushed,
      reportError: error => { errorText = error.message; updateStatus(); console.error(error); },
    });
    // チャットは右下の道具の中でなく、独立した窓にする（ユーザーの指示 2026-12-17）。「チャットを別窓で開く」も使える
    const chatBox = make('div', 'was-chat-float');
    document.body.appendChild(chatBox);
    // 折りたたみ：たたむと小さな帯だけ。たたんでいる間に来た発言の数を出す（ユーザーの指示 2026-12-17）/ collapsible, with an unread count
    let chatUnread = 0;
    const foldBtn = make('button', 'was-chat-fold');
    foldBtn.type = 'button';
    const foldLabel = () => { const c = chatBox.classList.contains('folded'); foldBtn.textContent = c ? tr(`チャット ▲${chatUnread ? `（新しい発言 ${chatUnread}）` : ''}`, `Chat ▲${chatUnread ? ` (${chatUnread} new)` : ''}`) : tr('たたむ ▼', 'Collapse ▼'); foldBtn.classList.toggle('unread', c && chatUnread > 0); };
    foldBtn.addEventListener('click', () => {
      const c = !chatBox.classList.contains('folded');
      chatBox.classList.toggle('folded', c);
      if (c) { chatBox.dataset.h = chatBox.style.height || ''; chatBox.style.height = 'auto'; } else { chatBox.style.height = chatBox.dataset.h || ''; chatUnread = 0; }
      foldLabel();
    });
    chatBox.appendChild(foldBtn);
    foldLabel();
    // 相手の発言が来たら音を鳴らす（Up Front と同じ音。ユーザーの指示 2026-12-17）/ chime on an incoming message
    let chimeCtx = null;
    const chime = () => {
      try {
        chimeCtx = chimeCtx || new (window.AudioContext || window.webkitAudioContext)();
        const ctx = chimeCtx; if (ctx.state === 'suspended') void ctx.resume();
        [880, 1320].forEach((freq, i) => {
          const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * 0.12;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02); gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
          osc.connect(gain).connect(ctx.destination); osc.start(t); osc.stop(t + 0.3);
        });
      } catch (e) { /* 音が出せないときは鳴らさない */ }
    };
    // ブラウザは、一度画面に触れるまで音を出させないので、最初の操作で音の準備をする / unlock audio on the first gesture
    addEventListener('pointerdown', () => { try { chimeCtx = chimeCtx || new (window.AudioContext || window.webkitAudioContext)(); if (chimeCtx.state === 'suspended') void chimeCtx.resume(); } catch (e) {} }, { once: true, capture: true });
    chat = window.WAS_ROOM_CHAT.create({ container: chatBox, request, translate: tr, seatName,
      // ロビー共通のチャット：部屋を出てロビーに戻っても、同じ流れで話せる（ユーザーの指示 2026-12-18）
      talk: directPlay ? null : (window.WAS_LOBBY_TALK || null),
      identity: () => ({ name: (room?.seat && room.seats?.[room.seat]?.name) || tr('ゲスト', 'Guest'), seat: room?.seat || '', game: 'war-at-sea', room: roomId || '' }),
      onIncoming: messages => {
        const theirs = messages.filter(m => typeof m.mine === 'boolean' ? !m.mine : m.seat !== room?.seat);
        if (!theirs.length) return;
        chime();
        if (chatBox.classList.contains('folded')) { chatUnread += theirs.length; foldLabel(); }
      } });
    {
      const css2 = document.createElement('style');
      css2.textContent = `
        .was-chat-float {position:fixed; left:12px; bottom:12px; z-index:900; width:320px; min-width:220px; min-height:180px; max-width:90vw; max-height:85vh;
          resize:both; overflow:auto; padding:8px 10px; background:#102b42; color:#fff; border:1px solid #5b819b; border-radius:8px; box-shadow:0 4px 16px #0008;}
        .was-chat-float #was-room-chat {display:flex; flex-direction:column; height:100%;}
        .was-chat-fold {display:block; margin:0 0 4px auto; padding:2px 8px; font:inherit; font-size:12px; cursor:pointer;}
        .was-chat-fold.unread {background:#ffd394; color:#102b42; font-weight:bold;}
        .was-chat-float.folded {min-height:0; min-width:0; width:auto !important; resize:none; overflow:hidden; padding:4px;}
        .was-chat-float.folded #was-room-chat {display:none;}
        .was-chat-float.folded .was-chat-fold {margin:0;}
        .was-chat-float {cursor:move;} .was-chat-float input, .was-chat-float button, .was-chat-float .was-room-chat-messages {cursor:auto;} .was-chat-float #was-room-chat-title {cursor:move; user-select:none; margin:0 0 6px; font-size:15px;}
        .was-chat-float #was-room-chat .was-room-chat-messages {flex:1; height:auto; min-height:6rem;}
      `;
      document.head.appendChild(css2);
      // チャットを別窓に出したら、空になった枠は隠す。戻したらまた出す / hide the empty box while the chat is popped out
      const sync = () => { chatBox.style.display = chatBox.querySelector('#was-room-chat') ? '' : 'none'; };
      new MutationObserver(sync).observe(chatBox, { childList: true });
      sync();
      // 最初は地図の右の空き（右の欄のすぐ左）に置く（相手の声 2026-12-17）/ start in the free space right of the map
      const placeRight = () => {
        const rp = document.getElementById('rightPane'); if (!rp || chatBox.dataset.moved || chatBox.classList.contains('folded')) return;
        const r = rp.getBoundingClientRect(), img = document.getElementById('mapImg');
        // 地図の右端と右の欄の間の空きに合わせて幅を決める（地図の倍率が変わっても合わせ直す）/ fit the gap between the map and the right pane
        // 地図の欄のスクロールバーにかからないよう、右端はスクロールバーの左まで（相手の声 2026-12-17）/ stay left of the map area's scrollbar
        const ma = document.getElementById('mapArea'), mar = ma ? ma.getBoundingClientRect() : null;
        const edge = Math.min(r.left, mar ? mar.left + ma.clientLeft + ma.clientWidth : r.left) - 8;
        const mr = img && mar ? Math.min(mar.left + ma.clientLeft + img.offsetWidth, mar.right) : (img ? img.getBoundingClientRect().right : 0), gap = Math.floor(edge - Math.max(mr, 0) - 8);
        if (gap >= 220) { const w = Math.min(380, gap); chatBox.style.width = w + 'px'; chatBox.style.left = Math.round(edge - w) + 'px'; chatBox.style.top = '60px'; chatBox.style.bottom = 'auto'; }
        else if (edge > 332) { chatBox.style.width = '320px'; chatBox.style.left = Math.round(edge - 320) + 'px'; chatBox.style.top = 'auto'; chatBox.style.bottom = '12px'; }
      };
      placeRight(); addEventListener('resize', placeRight);
      { const img = document.getElementById('mapImg'); if (img && 'ResizeObserver' in window) new ResizeObserver(placeRight).observe(img); }
      // スクロールでは動かさない。合わせ直すのは、窓の大きさか地図の倍率が変わったときだけ（相手の声 2026-12-17）/ no re-fit on scroll
      // 右下の角で大きさを変えたら、それからは自動で合わせない / after a manual resize, stop auto-fitting
      chatBox.addEventListener('pointerdown', ev => { const r = chatBox.getBoundingClientRect(); if (ev.clientX > r.right - 22 && ev.clientY > r.bottom - 22) chatBox.dataset.moved = '1'; });
      // 枠のどこをつかんでも動かせる（入力欄・ボタン・発言の欄・右下の角はのぞく）（相手の声 2026-12-17）/ drag from anywhere on the box
      chatBox.addEventListener('pointerdown', ev => {
        const r = chatBox.getBoundingClientRect();
        if (ev.clientX > r.right - 22 && ev.clientY > r.bottom - 22) return; // 大きさを変える角 / resize corner
        if (ev.target.closest('input, button, textarea, a, select, .was-room-chat-messages')) return;
        chatBox.dataset.moved = '1';
        const dx = ev.clientX - r.left, dy = ev.clientY - r.top;
        const mv = e => { chatBox.style.left = Math.max(0, Math.min(innerWidth - 60, e.clientX - dx)) + 'px'; chatBox.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - dy)) + 'px'; chatBox.style.bottom = 'auto'; };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); ev.preventDefault();
      });
    }
    clearAfterReconnect = Boolean(credentials);
    gameContext();
    updateStatus();
    void refresh();
    if (!directPlay && window.WAS_ROOM_WATCH) {
      window.WAS_ROOM_WATCH(roomId, onRoomChange).then(() => { pushed = true; }).catch(() => {});
    }
    // 知らせが届くときは、念のための読み直しだけ（5秒ごと）。届かないときは、これまでどおり
    let tick = 0;
    setInterval(() => { tick++; if (!pushed || tick % 5 === 0) void refresh(); }, 1100);
    setInterval(() => { if (!pushed) void refreshPlan(); }, 420);
    setInterval(() => { if (pushed) void refreshPlan(); }, 3000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) onRoomChange(); });
  }

  window.WAS_ONLINE = { enabled, get seat() { return room?.seat || credentials?.seat || null; }, canAct, runAction, commit, ask, askForm, askPlans, publishDice, announce, flushCombatView: () => combatView?.flush() };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, { once: true });
  else install();
})();
