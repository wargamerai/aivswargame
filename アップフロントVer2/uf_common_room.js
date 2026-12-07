(() => {
  'use strict';

  const params = new URLSearchParams(location.search);
  const id = params.get('room');
  const spectating = params.get('spectate') === '1';
  const endpoint = '/api/rooms/' + encodeURIComponent(id || '');
  const sides = ['allies', 'axis'];
  const tr = (ja, en) => radioText(ja, en);
  const nameOf = seat => seat === 'allies' ? tr('攻撃側', 'Attacker') : tr('守備側', 'Defender');
  const other = seat => sides.find(side => side !== seat);
  let api;
  let room;
  let credentials;
  let offer;
  let answer;
  let postedOffer = false;
  let postedAnswer = false;
  let acceptedAnswer = false;
  let exchangedOffer;
  let connected = false;
  let lostPeer = false;
  let refreshing = false;
  let ui;
  let chat;
  let observer;
  let viewSequence = -1;
  let seenPublicView = false;
  let publishing = Promise.resolve();
  let transferringFile = false;
  let autoSetupShown = false; // 部屋を作ったら、最初に一度だけシナリオ選びを開く

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function status(message) {
    if (ui.status.textContent !== message) ui.status.textContent = message;
  }

  async function request(suffix, method = 'GET', data) {
    const headers = { Accept: 'application/json' };
    if (credentials) headers.Authorization = 'Bearer ' + credentials.token;
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    const response = await (window.WAS_ROOM_FETCH || fetch)(endpoint + suffix, {
      method, headers, cache: 'no-store', signal: AbortSignal.timeout(6000),
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw Object.assign(new Error(body.message || tr('通信に失敗しました。', 'Connection failed.')), { status: response.status });
    }
    return body;
  }

  function watchURL() {
    const url = new URL(location.href);
    url.hash = '';
    url.searchParams.delete('seat');
    url.searchParams.set('spectate', '1');
    return url;
  }

  let chimeContext = null;
  function ufChatChime() {
    try {
      chimeContext = chimeContext || new (window.AudioContext || window.webkitAudioContext)();
      const ctx = chimeContext;
      if (ctx.state === 'suspended') void ctx.resume();
      [880, 1320].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + i * 0.12;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    } catch (e) { /* 音が出せない環境では鳴らさない */ }
  }

  function mount() {
    document.body.dataset.ufCommon = spectating ? 'observer' : 'player';
    const header = element('header', '', 'uf-common-bar');
    const link = element('a', tr('共通ロビー', 'Game lobby'));
    link.href = '../online-lobby/index.html';
    window.WAS_FIREBASE_LOBBY?.lobbyLink(link, link.href, id);
    const players = element('strong');
    const message = element('span');
    message.setAttribute('role', 'status');
    const setup = element('button', tr('シナリオを選ぶ', 'Choose scenario'));
    setup.type = 'button';
    setup.hidden = true;
    setup.addEventListener('click', openSetup);
    const observe = element('a', tr('観戦画面へ', 'Watch the match'));
    observe.href = watchURL().href;
    observe.hidden = true;
    header.append(link, players, message, setup, observe);
    document.body.prepend(header);
    const aside = element('aside', '', 'uf-common-chat');
    document.body.append(aside);
    // チャットは右の枠ごと左右にたためるので、上下のたたみはやめる。相手の発言が来たら音を鳴らす（2026-12-08）
    chat = window.WAS_ROOM_CHAT.create({ container: aside, request, translate: tr, seatName: nameOf,
      onIncoming: messages => { if (messages.some(m => m.seat !== room?.seat)) { ufChatChime(); window.ufLogPaneNotify?.(); } } });
    if (spectating) {
      observer = window.UF_COMMON_VIEW.create();
    } else {
      const game = document.getElementById('game');
      const log = game.querySelector('.ap-action-log');
      new MutationObserver(() => {
        if (game.classList.contains('active')) {
          if (aside.parentElement !== log.parentElement) log.before(aside);
        } else if (aside.parentElement !== document.body) {
          document.body.append(aside);
        }
      }).observe(game, { attributes: true, attributeFilter: ['class'] });
    }
    const files = spectating ? null : mountFiles(aside);
    ui = { players, status: message, setup, observe, files };
    status(tr('対戦部屋を確認中…', 'Finding the room…'));
  }

  function mountFiles(aside) {
    const controls = element('div', '', 'uf-common-files');
    controls.hidden = true;
    const save = element('button', tr('保存', 'Save'));
    save.type = 'button';
    const load = element('button', tr('読み込み', 'Load'));
    load.type = 'button';
    const picker = element('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.hidden = true;
    const message = element('span');
    message.setAttribute('role', 'status');
    controls.append(save, load, picker, message);
    aside.append(controls);

    async function transfer(action) {
      if (transferringFile) return;
      transferringFile = true;
      updateFileButtons();
      message.textContent = '';
      try {
        await action();
      } catch (error) {
        message.textContent = error.message;
      } finally {
        transferringFile = false;
        updateFileButtons();
      }
    }

    save.addEventListener('click', () => void transfer(async () => {
      await publishing;
      const saved = await request('/up-front-checkpoint', 'POST', api.checkpoint());
      window.WAS_ONLINE_SAVES.download(saved);
      message.textContent = tr('対戦を保存しました。', 'Match saved.');
    }));
    load.addEventListener('click', () => picker.click());
    picker.addEventListener('change', () => {
      const file = picker.files[0];
      picker.value = '';
      if (!file) return;
      void transfer(async () => {
        const restored = await window.WAS_ONLINE_SAVES.restore(file, 'up-front');
        if (!window.WAS_ONLINE_SAVES.remember(restored)) {
          throw new Error(tr('参加情報を保存できませんでした。', 'Could not remember the restored seat.'));
        }
        const url = window.WAS_FIREBASE_LOBBY?.urlForFirebase(location.pathname) || new URL(location.pathname, location.href);
        url.searchParams.set('room', restored.id);
        url.searchParams.set('seat', restored.seat);
        location.assign(url);
      });
    });
    return { controls, save, load };
  }

  function updateFileButtons() {
    if (!ui.files) return;
    const { controls, save, load } = ui.files;
    controls.hidden = !room?.seat;
    const canSave = !window.WAS_FIREBASE_LOBBY || window.WAS_FIREBASE_LOBBY.ownsRoom(id);
    save.disabled = !canSave || transferringFile || !connected || room?.status === 'finished';
    if (!canSave) save.title = tr('Firebase 版では募集者が保存します。', 'In the Firebase lobby, the host saves the match.');
    load.disabled = transferringFile;
  }

  function handlePeerStatus(type) {
    if (!ui) return;
    if (type === 'connected') {
      connected = true;
      lostPeer = false;
      status(tr('対戦相手と接続しました。', 'Connected to the opponent.'));
    } else if (connected) {
      connected = false;
      lostPeer = true;
      status(tr('接続が切れました。現在の対戦を続けるには両者の接続が必要です。',
        'Connection lost. Both browsers must remain connected to continue this match.'));
    }
    updateFileButtons();
  }

  async function postOffer(config, checkpoint) {
    if (!offer) {
      const { invite } = await api.createRoom(config, checkpoint);
      const code = String(invite).match(/(?:^|#uf-online=)([A-Za-z0-9_-]+)$/)?.[1];
      if (!code) throw new Error(tr('招待情報を作成できませんでした。', 'Could not create the invitation.'));
      offer = code;
    }
    if (!postedOffer) {
      await request('/signal', 'POST', { type: 'offer', code: offer });
      postedOffer = true;
    }
    ui.setup.hidden = true;
    status(tr('対戦相手との接続を待っています…', 'Waiting to connect to the opponent…'));
  }

  function openSetup() {
    if (!room?.seat || room.seat !== room.hostSeat || offer || seenPublicView) return;
    api.openSetup({
      hostSide: room.seat === 'allies' ? 'attacker' : 'defender',
      async start(config) {
        await postOffer(config);
        // 決めたシナリオと陣営を、ロビーの募集一覧に出す（相手が来る前だけ）
        const preset = [config.scenarioId, config.attacker + '>' + config.defender, config.timeOfDay].join('|');
        if (room?.status === 'waiting') await request('/preset', 'POST', { preset }).catch(() => {});
        void refresh();
      },
    });
  }

  async function syncSignal() {
    if (connected || lostPeer || room.status === 'finished' || !room.seat) return;
    if (room.seat === room.hostSeat) {
      if (room.restored && !postedOffer) {
        const checkpoint = offer ? null : (await request('/up-front-checkpoint')).data;
        if (!offer && !checkpoint) throw new Error(tr('保存した対戦が見つかりません。', 'The saved match could not be found.'));
        await postOffer(null, checkpoint);
      }
      if (!postedOffer || acceptedAnswer || room.status !== 'playing') return;
      const { answer: response } = await request('/signal');
      if (response) {
        await api.acceptAnswer(response);
        acceptedAnswer = true;
      }
      return;
    }
    if (postedAnswer || room.status !== 'playing') return;
    const { offer: invitation } = await request('/signal');
    if (!invitation) return;
    if (!answer || exchangedOffer !== invitation) {
      ({ answer } = await api.joinRoom(invitation));
      exchangedOffer = invitation;
    }
    await request('/signal', 'POST', { type: 'answer', code: answer });
    postedAnswer = true;
  }

  function roomStatus() {
    if (spectating) {
      status(room.status === 'finished' ? tr('対戦終了', 'Match finished') :
        seenPublicView ? tr('観戦中', 'Spectating') : tr('対戦の開始を待っています。', 'Waiting for the match to start.'));
      return;
    }
    if (!room.seat) {
      status(tr('このブラウザーの参加情報が見つかりません。', 'No saved seat was found in this browser.'));
      return;
    }
    if (connected || lostPeer) return;
    if (seenPublicView) {
      status(tr('この対戦は開始済みです。接続したブラウザーで続けるか、観戦画面を開いてください。',
        'The match already started. Continue in the connected browser, or open the spectator view.'));
    } else if (room.restored && !postedOffer) {
      status(tr('保存した対戦を読み込んでいます…', 'Loading the saved match…'));
    } else if (room.seat === room.hostSeat && !postedOffer) {
      status(tr('シナリオと対戦条件を選んでください。', 'Choose the scenario and match settings.'));
    } else if (room.seat !== room.hostSeat && !postedAnswer) {
      status(tr('募集者の対戦設定を待っています…', 'Waiting for the host’s match settings…'));
    } else {
      status(tr('対戦相手との接続を待っています…', 'Waiting to connect to the opponent…'));
    }
  }

  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      room = await request('');
      if (room.game !== 'up-front') throw Object.assign(new Error(tr('Up Frontの対戦部屋ではありません。', 'This is not an Up Front room.')), { status: 404 });
      const roster = sides.map(side => `${nameOf(side)} ${room.seats?.[side]?.name || tr('募集中', 'Waiting')}`).join(' ／ ');
      if (ui.players.textContent !== roster) ui.players.textContent = roster;
      chat.updateRoom(room);
      if (spectating || (viewSequence < 0 && room.seat)) {
        const data = await request('/up-front-view?after=' + Math.max(0, viewSequence));
        if (data.seq !== viewSequence) {
          viewSequence = data.seq;
          seenPublicView = Boolean(data.view);
          observer?.render(data.view);
        }
      }
      ui.observe.hidden = spectating || (Boolean(room.seat) && (!seenPublicView || connected));
      ui.setup.hidden = !room.seat || room.seat !== room.hostSeat || room.restored || postedOffer || seenPublicView;
      if (!ui.setup.hidden && !autoSetupShown && room.status === 'waiting' && api?.openSetup) {
        autoSetupShown = true;
        openSetup();
      }
      updateFileButtons();
      roomStatus();
      if (!spectating && !seenPublicView) await syncSignal();
    } catch (error) {
      status(error.status ? error.message : tr('接続を確認しています…', 'Reconnecting…'));
    } finally {
      refreshing = false;
    }
  }

  function enqueueView(owner, revision, combat) {
    if (!room?.seat) return;
    const activeSeat = owner === 'host' ? room.hostSeat : owner === 'guest' ? other(room.hostSeat) : null;
    const view = window.UF_COMMON_VIEW.project(room.seat, combat ? room.seat : activeSeat, combat);
    if (!view) return;
    publishing = publishing.catch(() => {}).then(() => request('/up-front-view', 'POST', { view, revision }))
      .catch(error => console.debug('Up Front spectator view:', error.message));
  }

  function attach(handlers) {
    api = handlers;
    if (!spectating) {
      const selected = params.get('seat');
      credentials = window.WAS_ONLINE_SAVES.readSeat(id, sides.includes(selected) ? selected : null);
    }
    mount();
    void refresh();
    setInterval(refresh, 1200);
  }

  window.UF_COMMON_ROOM = {
    enabled: Boolean(id),
    attach,
    peerStatus: handlePeerStatus,
    publishBoard(owner, revision) { enqueueView(owner, revision, null); },
    publishResult(result, revision) { enqueueView(null, revision, result); },
  };
})();
