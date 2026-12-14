(() => {
  'use strict';

  const params = new URLSearchParams(location.search);
  const id = params.get('room');
  const spectating = params.get('spectate') === '1';
  const endpoint = '/api/rooms/' + encodeURIComponent(id || '');
  const sides = ['allies', 'axis'];
  const tr = (ja, en) => radioText(ja, en);
  // 部屋の中で陣営とシナリオを決める案内は、イタリア語の画面ではイタリア語で出す
  const tri = (ja, en, it) => (typeof LANG !== 'undefined' && LANG === 'it' ? it : tr(ja, en));
  const nameOf = seat => seat === 'allies' ? tr('攻撃側', 'Attacker') : tr('守備側', 'Defender');
  const sideOfSeat = seat => seat === 'allies' ? 'attacker' : 'defender';
  const seatOfSide = side => side === 'attacker' ? 'allies' : 'axis';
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
  let acting = false; // 陣営の入れ替えや提案を送っている間
  let swapEpoch = 0; // 入れ替えの前に頼んだ部屋の情報は使わない
  let lastActiveSeat = null;
  let lastTurnChime = 0;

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

  // 自分の手番になった時の音。チャットの音（高い2音・上がる）と聞き分けられるよう、低めでやわらかい2音
  function ufTurnChime() {
    try {
      chimeContext = chimeContext || new (window.AudioContext || window.webkitAudioContext)();
      const ctx = chimeContext;
      if (ctx.state === 'suspended') void ctx.resume();
      [587.33, 440].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + i * 0.18;
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch (e) { /* 音が出せない環境では鳴らさない */ }
  }

  // uf_online.js から直接呼べる入口（手番が来た瞬間に鳴る）。呼ばれない時は部屋の情報の手番の変化で鳴らす。
  function turnStarted() {
    if (spectating || Date.now() - lastTurnChime < 3000) return;
    lastTurnChime = Date.now();
    ufTurnChime();
  }

  function watchTurn() {
    if (spectating || !room?.seat || room.status !== 'playing') return;
    const previous = lastActiveSeat;
    lastActiveSeat = room.activeSeat || null;
    if (room.phase === 'play' && previous && previous !== room.seat && room.activeSeat === room.seat &&
        Date.now() - lastTurnChime > 4000) {
      lastTurnChime = Date.now();
      ufTurnChime();
    }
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
    const observe = element('a', tr('観戦画面へ', 'Watch the match'));
    observe.href = watchURL().href;
    observe.hidden = true;
    header.append(link, players, message, observe);
    document.body.prepend(header);
    const setup = spectating ? null : mountSetup(header);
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

  // 「対戦の前に」：二人とも、だれがどちらの陣営か・シナリオ・だれが決めるのかを大きく見られる。
  // 陣営はどちらからでも入れ替えられる。シナリオは募集者が決め、参加者は提案できる（募集者がボタン一つで採用）。
  function mountSetup(header) {
    const panel = element('section', '', 'uf-common-setup');
    panel.hidden = true;
    panel.setAttribute('aria-labelledby', 'uf-common-setup-title');
    const title = element('h2', tri('対戦の前に', 'Before the match', 'Prima della partita'));
    title.id = 'uf-common-setup-title';
    const who = element('p', '', 'uf-common-setup-who');
    who.setAttribute('role', 'status');
    const sides = element('p', '', 'uf-common-setup-sides');
    const scenario = element('p', '', 'uf-common-setup-scenario');
    const proposal = element('p', '', 'uf-common-setup-proposal');
    const buttons = element('div', '', 'uf-common-setup-buttons');
    const make = (text, action, primary) => {
      const node = element('button', text, primary ? 'primary' : '');
      node.type = 'button';
      node.addEventListener('click', action);
      buttons.append(node);
      return node;
    };
    const choose = make('', () => openSetup(), true);
    const useProposal = make(tri('この提案で始める', 'Use this suggestion', 'Usa questo suggerimento'), acceptProposal, true);
    const swap = make(tri('陣営を入れ替える', 'Swap sides', 'Scambia i lati'), () => void swapSides());
    const message = element('p', '', 'uf-common-setup-message');
    message.setAttribute('role', 'status');
    panel.append(title, who, sides, scenario, proposal, buttons, message);
    header.after(panel);
    return { panel, who, sides, scenario, proposal, choose, useProposal, swap, message };
  }

  function scenarioName(id) {
    const option = Array.from(document.getElementById('scenario-pick')?.options || []).find(item => item.value === id);
    return option ? option.textContent.trim() : tr('シナリオ ', 'Scenario ') + id;
  }

  function nationName(key) {
    const faction = typeof FACTIONS !== 'undefined' ? FACTIONS[key] : null;
    if (!faction) return String(key || '').toUpperCase();
    return faction.flag + ' ' + (typeof langTranslate === 'function' ? langTranslate(faction.name) : faction.name);
  }

  function parsePreset(preset) {
    const match = /^([A-Za-z0-9_]{1,12})\|([a-z]{2,8})>([a-z]{2,8})\|(day|night)$/.exec(preset || '');
    return match ? { scenarioId: match[1], attacker: match[2], defender: match[3], timeOfDay: match[4] } : null;
  }

  function presetText(preset) {
    const value = parsePreset(preset);
    if (!value) return '';
    return scenarioName(value.scenarioId) + tr('（', ' (') + nationName(value.attacker) + ' → ' + nationName(value.defender) +
      tr('・', ', ') + (value.timeOfDay === 'night' ? tri('夜', 'night', 'notte') : tri('昼', 'day', 'giorno')) + tr('）', ')');
  }

  function presetOf(config) {
    return [config.scenarioId, config.attacker + '>' + config.defender, config.timeOfDay].join('|');
  }

  function setupMessage(text) {
    if (ui?.setup) ui.setup.message.textContent = text || '';
  }

  // 陣営を入れ替えたら、このブラウザーの参加情報も新しい陣営で覚え直す
  function adoptSeat() {
    if (!credentials || !room?.seat || credentials.seat === room.seat) return;
    const previous = credentials.seat;
    credentials = { ...credentials, seat: room.seat };
    // 入れ替えでサーバーの招待は消えるので、こちらで作った招待も使わない
    offer = null;
    postedOffer = false;
    acceptedAnswer = false;
    window.WAS_ONLINE_SAVES.remember(credentials);
    window.WAS_ONLINE_SAVES.forget?.(id, previous, credentials.token);
    if (params.get('seat')) {
      params.set('seat', room.seat);
      const url = new URL(location.href);
      url.searchParams.set('seat', room.seat);
      history.replaceState(history.state, '', url);
    }
  }

  async function doSwap() {
    swapEpoch++;
    try {
      room = await request('/swap', 'POST', {});
    } catch (error) {
      if (error.status === 404 && room?.status === 'playing') {
        throw new Error(tri('募集者の画面が古い版です。ページを再読み込みしてもらってください。',
          'The host’s page is an older version. Ask the host to reload the page.',
          'La pagina di chi ha creato la stanza è una versione vecchia. Chiedi di ricaricarla.'));
      }
      throw error;
    }
    adoptSeat();
    // 募集者の招待（決めたシナリオ）は入れ替えで取り消されるので、作り直す
    offer = null;
    postedOffer = false;
    acceptedAnswer = false;
  }

  async function swapSides() {
    if (acting || !room?.seat) return;
    acting = true;
    setupMessage('');
    renderSetup();
    try {
      await doSwap();
    } catch (error) {
      setupMessage(error.message);
    } finally {
      acting = false;
      void refresh();
    }
  }

  async function hostStart(config) {
    // 募集者が選んだ自軍が今の陣営と違えば、先に入れ替える
    if (seatOfSide(config.hostSide) !== room.seat) await doSwap();
    if (offer && (!postedOffer || room.status === 'waiting')) {
      offer = null;
      postedOffer = false;
      acceptedAnswer = false;
    }
    await postOffer(config);
    // 決めたシナリオと陣営を、ロビーの一覧と相手の画面に出す
    await request('/preset', 'POST', { preset: presetOf(config) }).catch(() => {});
    void refresh();
  }

  async function acceptProposal() {
    const value = parsePreset(room?.proposal?.preset);
    if (acting || !value || room.seat !== room.hostSeat) return;
    acting = true;
    setupMessage(tr('接続情報を準備しています…', 'Preparing the connection…'));
    renderSetup();
    try {
      const config = { ...value, hostSide: room.proposal.side === 'attacker' ? 'defender' : 'attacker' };
      await hostStart(config);
      setupMessage('');
    } catch (error) {
      setupMessage(error.message);
    } finally {
      acting = false;
      renderSetup();
    }
  }

  function renderSetup() {
    const setup = ui?.setup;
    if (!setup || !room) return;
    const visible = Boolean(room.seat) && !connected && !lostPeer && !seenPublicView && !room.started &&
      !room.restored && room.status !== 'finished';
    setup.panel.hidden = !visible;
    if (!visible) return;
    const host = room.seat === room.hostSeat;
    const hostName = room.seats?.[room.hostSeat]?.name || '';
    const guestName = room.seats?.[other(room.hostSeat)]?.name || '';
    const opponent = host ? guestName : hostName;
    const waiting = room.status === 'waiting';
    const prepared = Boolean(room.prepared || postedOffer);
    const you = tri('（あなた）', ' (you)', ' (tu)');
    const person = seat => room.seats?.[seat]?.name
      ? room.seats[seat].name + (seat === room.seat ? you : '')
      : tri('参加待ち', 'waiting for a player', 'in attesa di un giocatore');
    setup.sides.textContent = tri('攻撃側', 'Attacker', 'Attaccante') + ': ' + person('allies') + tr(' ／ ', ' / ') +
      tri('守備側', 'Defender', 'Difensore') + ': ' + person('axis');
    setup.scenario.textContent = room.preset
      ? tri('シナリオ: ', 'Scenario: ', 'Scenario: ') + presetText(room.preset)
      : tri('シナリオ: まだ決まっていません', 'Scenario: not chosen yet', 'Scenario: non ancora scelto');
    let who;
    if (host && waiting && !prepared) {
      who = tri('シナリオと陣営は、あなた（募集者）が決めます。いま決めても、相手が来てからチャットで相談して決めてもかまいません。',
        'You (the host) choose the scenario and sides. Choose now, or wait for your opponent and decide together in the chat.',
        'Tu (chi ha creato la stanza) scegli lo scenario e i lati. Scegli ora, oppure aspetta l’avversario e decidete insieme in chat.');
    } else if (host && waiting) {
      who = tri('シナリオを決めました。ロビーの一覧にも出ています。相手が来るまでは変えられます。',
        'Scenario chosen. It is shown in the lobby list. You can change it until an opponent joins.',
        'Scenario scelto. È visibile nell’elenco della lobby. Puoi cambiarlo finché non arriva un avversario.');
    } else if (host && !prepared) {
      who = tri(`シナリオと陣営は、あなた（募集者）が決めます。${opponent}さんとチャットで相談してから「シナリオを選ぶ」を押してください。${opponent}さんも提案できます。`,
        `You (the host) choose the scenario and sides. Talk with ${opponent} in the chat, then press “Choose scenario”. ${opponent} can also suggest one.`,
        `Tu (chi ha creato la stanza) scegli lo scenario e i lati. Parlane con ${opponent} in chat, poi premi “Scegli lo scenario”. Anche ${opponent} può suggerirne uno.`);
    } else if (host) {
      who = tri(`${opponent}さんと接続しています…`, `Connecting to ${opponent}…`, `Connessione con ${opponent}…`);
    } else if (!prepared) {
      who = tri(`シナリオと陣営は、募集者（${hostName}さん）が決めます。希望があればチャットで伝えるか、「シナリオを提案」を押してください。陣営はどちらからでも入れ替えられます。`,
        `The host (${hostName}) chooses the scenario and sides. Tell them in the chat, or press “Suggest a scenario”. Either player can swap sides.`,
        `Lo scenario e i lati li sceglie chi ha creato la stanza (${hostName}). Diglielo in chat, oppure premi “Suggerisci uno scenario”. Ognuno dei due può scambiare i lati.`);
    } else {
      who = tri(`${hostName}さんがシナリオを決めました。接続しています…`, `${hostName} chose the scenario. Connecting…`,
        `${hostName} ha scelto lo scenario. Connessione…`);
    }
    if (setup.who.textContent !== who) setup.who.textContent = who;
    const suggestion = room.proposal && !prepared ? room.proposal : null;
    setup.proposal.hidden = !suggestion;
    if (suggestion) {
      const proposer = host ? guestName : guestName + you;
      const side = suggestion.side === 'attacker' ? tri('攻撃側', 'Attacker', 'Attaccante') : tri('守備側', 'Defender', 'Difensore');
      setup.proposal.textContent = host
        ? tri(`${proposer}さんの提案: ${presetText(suggestion.preset)}、${proposer}さんが${side}`,
          `${proposer} suggests: ${presetText(suggestion.preset)}, ${proposer} plays ${side}`,
          `${proposer} suggerisce: ${presetText(suggestion.preset)}, ${proposer} gioca come ${side}`)
        : tri(`提案を送りました: ${presetText(suggestion.preset)}、あなたが${side}。${hostName}さんが決めるのを待っています。`,
          `Suggestion sent: ${presetText(suggestion.preset)}, you play ${side}. Waiting for ${hostName} to decide.`,
          `Suggerimento inviato: ${presetText(suggestion.preset)}, tu giochi come ${side}. In attesa che ${hostName} decida.`);
    }
    const canChoose = host ? (!prepared || waiting) : !prepared && room.status === 'playing';
    setup.choose.hidden = !canChoose || !api?.openSetup;
    setup.choose.textContent = host
      ? (prepared ? tri('シナリオを変える', 'Change scenario', 'Cambia scenario') : tri('シナリオを選ぶ', 'Choose scenario', 'Scegli lo scenario'))
      : tri('シナリオを提案', 'Suggest a scenario', 'Suggerisci uno scenario');
    setup.useProposal.hidden = !host || !suggestion;
    setup.swap.hidden = prepared;
    for (const node of [setup.choose, setup.useProposal, setup.swap]) node.disabled = acting;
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
      renderSetup();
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
    status(tr('対戦相手との接続を待っています…', 'Waiting to connect to the opponent…'));
    renderSetup();
  }

  function openSetup() {
    if (!room?.seat || !api?.openSetup || connected || lostPeer || seenPublicView || room.restored) return;
    const host = room.seat === room.hostSeat;
    if (host) {
      if (postedOffer && room.status !== 'waiting') return;
      const proposed = parsePreset(room.proposal?.preset);
      api.openSetup({
        mode: 'host',
        hostSide: sideOfSeat(room.seat),
        canChangeSide: true,
        waiting: room.status === 'waiting',
        initial: parsePreset(room.preset) || proposed,
        start: hostStart,
      });
      return;
    }
    if (room.prepared || room.status !== 'playing') return;
    api.openSetup({
      mode: 'suggest',
      hostSide: room.proposal?.side || sideOfSeat(room.seat),
      canChangeSide: true,
      initial: parsePreset(room.proposal?.preset),
      async start(config) {
        // 参加者の画面では、自軍は「募集者の反対側」
        const side = config.hostSide === 'attacker' ? 'defender' : 'attacker';
        room = await request('/proposal', 'POST', { preset: presetOf(config), side });
        renderSetup();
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
    if (room.status !== 'playing') return;
    const { offer: invitation } = await request('/signal');
    if (!invitation) return;
    // 募集者が招待を作り直した（シナリオの変更や再読み込み）時は、新しい招待に応答し直す
    if (postedAnswer && exchangedOffer === invitation) return;
    postedAnswer = false;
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
      status(tri('下の「対戦の前に」でシナリオと陣営を決めます。', 'Decide the scenario and sides in “Before the match” below.',
        'Decidi lo scenario e i lati in “Prima della partita” qui sotto.'));
    } else if (room.seat !== room.hostSeat && !postedAnswer) {
      status(tri('募集者がシナリオを決めるのを待っています…', 'Waiting for the host to choose the scenario…',
        'In attesa che chi ha creato la stanza scelga lo scenario…'));
    } else {
      status(tr('対戦相手との接続を待っています…', 'Waiting to connect to the opponent…'));
    }
  }

  async function refresh() {
    if (refreshing) return;
    refreshing = true;
    try {
      const epoch = swapEpoch;
      const next = await request('');
      if (epoch !== swapEpoch) return;
      room = next;
      adoptSeat();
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
      renderSetup();
      watchTurn();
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
    turnStarted,
    publishBoard(owner, revision) { enqueueView(owner, revision, null); },
    publishResult(result, revision) { enqueueView(null, revision, result); },
  };
})();
