// ゲリラ AI対戦の画面 / Guerilla vs AI — browser UI
'use strict';
(function () {
  const E = GU, AI = GUAI, CARDS = GU.CARDS, M = GUDATA.MARKERS;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SAVE_KEY = 'guerilla-ai-game-v1', LANG_KEY = 'guerilla-ai-lang', FZ_KEY = 'guerilla-ai-fz', SPEED_KEY = 'guerilla-ai-speed';
  const SAVE_APP = 'guerilla-ai';
  const QS = new URLSearchParams(location.search), TEST = QS.get('autotest');
  // ?lang=en / ?lang=ja で始めの言葉を決められる（英語トップのリンク用）
  let LANG = (['ja', 'en'].includes(new URLSearchParams(location.search).get('lang')) && new URLSearchParams(location.search).get('lang')) || localStorage.getItem(LANG_KEY) || 'ja';
  const T = (ja, en) => (LANG === 'ja' ? ja : en);
  const B = o => (o ? o[LANG] : '');
  let UNDO = []; // 自分の手番の中の、行動の前の状態（1つ前に戻る用）/ states before each own action, for undo
  let G = null, SNAP = null, busy = false, lastErr = null, humanResolve = null, pending = null, plan = null, roundModal = null;
  let trd = null, edOpen = false, pick = null, moreOpen = false; const estOpen = new Set(); // trd：トレードの申し出 / edOpen：自分の席の設定の小窓 / pick：行動を先に選んだときの選びかけ / moreOpen：サポートの「もっと見る」/ estOpen：見積もりの内訳を開いた席
  const LOGOFF_KEY = 'guerilla-ai-logoff', AUTOPASS_KEY = 'guerilla-ai-autopass';
  const sel = { hand: new Set(), mine: new Set(), tgt: null, tunit: null, un: false };
  const FJ = f => B(E.FN[f]);
  const facCls = f => (f === 'G' ? 'gov' : 'reb');
  const me = () => (G ? G.human : null);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const speed = () => (TEST ? 0 : +$('optSpeed').value);

  // ---------- 文字の大きさ・言語 / font size and language ----------
  let FZ = +localStorage.getItem(FZ_KEY) || 1;
  function setFZ(v) { FZ = Math.round(Math.min(1.6, Math.max(0.8, v)) * 10) / 10; document.documentElement.style.setProperty('--fz', String(FZ)); localStorage.setItem(FZ_KEY, String(FZ)); }
  setFZ(FZ);
  $('fzDown').onclick = () => setFZ(FZ - 0.1); $('fzUp').onclick = () => setFZ(FZ + 0.1);
  if (localStorage.getItem(SPEED_KEY)) $('optSpeed').value = localStorage.getItem(SPEED_KEY);
  $('optSpeed').onchange = () => localStorage.setItem(SPEED_KEY, $('optSpeed').value);
  function applyLang() {
    document.documentElement.lang = LANG;
    $('title').textContent = T('ゲリラ AI対戦', 'Guerilla vs AI');
    document.querySelector('.ver').textContent = T('版 12/16-2', 'version 12/16-2');
    $('btnLang').textContent = LANG === 'ja' ? 'English' : '日本語';
    $('btnSave').textContent = T('セーブ', 'Save'); $('btnLoad').textContent = T('ロード', 'Load'); $('btnNew').textContent = T('新しいゲーム', 'New game');
    $('btnUndo').textContent = T('1つ前に戻る', 'Undo'); $('btnUndo').title = T('自分の手番の中で、1つ前の行動の前に戻します', 'Go back to before your last action in this turn');
    $('fzDown').textContent = T('文字−', 'Text −'); $('fzUp').textContent = T('文字＋', 'Text +');
    $('lblSpeed').firstChild.textContent = T('AIの速さ ', 'AI speed ');
    $('lblStep').lastChild.textContent = T(' AIの手を1つずつ止める', ' Pause after each AI move');
    $('assistSum').textContent = T('サポート（おすすめ・見込み）', 'Support (suggestions, odds)') + ($('assist').open ? ' ▼' : ' ▶');
    $('btnLogSave').textContent = T('記録を保存', 'Save log');
    $('logTab').textContent = $('app').classList.contains('logoff') ? T('◀ 行動の記録', '◀ Action log') : '▶';
    $('logTab').title = $('app').classList.contains('logoff') ? T('行動の記録を開く', 'Open the action log') : T('行動の記録をたたむ', 'Fold the action log');
    if (zoomAt) showZoom(zoomAt);
    const o = $('optSpeed').options; o[0].text = T('ゆっくり', 'slow'); o[1].text = T('ふつう', 'normal'); o[2].text = T('速い', 'fast'); o[3].text = T('すぐ', 'instant');
  }
  $('btnLang').onclick = () => { LANG = LANG === 'ja' ? 'en' : 'ja'; localStorage.setItem(LANG_KEY, LANG); applyLang(); if (G) { renderLogAll(); render(); } else showSetup(); };

  // ---------- カードの絵 / card element ----------
  function tip(cid, fac) {
    const c = CARDS[cid];
    return E.cname(cid, LANG, fac && (c.k === 'unit' || c.k === 'leader') ? fac : null) + '\n' + c.fx[LANG];
  }
  function cardH(cid, o) {
    o = o || {};
    const c = CARDS[cid], cls = ['card', o.size || 't'];
    if (o.fac === 'R' && (c.k === 'unit' || c.k === 'leader')) cls.push('r');
    if (o.side) cls.push('side');
    if (o.sel) cls.push('sel'); if (o.selT) cls.push('selT'); if (o.used) cls.push('used'); if (o.nw) cls.push('nw'); if (o.cp) cls.push('cp');
    let extra = '';
    if (o.badge) extra += `<span class="badge">${esc(o.badge)}</span>`;
    if (o.mk) extra += `<img class="mk" src="images/${o.mk}" alt="">`;
    if (o.mk2) extra += `<img class="mk2" src="images/${o.mk2}" alt="">`;
    if (o.rc) extra += `<img class="rc" src="images/${M.rebelCtl}" alt="">`;
    return `<span class="${cls.join(' ')}" data-cid="${cid}" data-zone="${o.zone || ''}"${o.gid != null ? ` data-gid="${o.gid}"` : ''} title="${esc(tip(cid, o.fac))}"><img src="images/${c.img}" alt="${esc(c.n[LANG])}">${extra}</span>`;
  }

  // ---------- 準備の画面 / setup screen ----------
  function showSetup() {
    $('app').classList.add('hidden'); $('setup').classList.remove('hidden');
    const saved = localStorage.getItem(SAVE_KEY);
    let resume = '';
    if (saved) {
      try { const g = JSON.parse(saved); if (!g.over) resume = `<div class="hint">${T(`続きがあります（${g.n}人・第${g.round}ラウンド・第${g.turnNo + (g.stage === 'turn' ? 1 : 0)}手番の始め）。`, `A saved game exists (${g.n} players, round ${g.round}, start of turn ${g.turnNo + (g.stage === 'turn' ? 1 : 0)}).`)} <button class="main" id="resume">${T('続きから', 'Resume')}</button></div>`; } catch (e) { /* 壊れた保存は無視 */ }
    }
    $('setup').innerHTML = `
      <h2>${T('ゲリラ（アバロンヒル）AI対戦', 'Guerilla (Avalon Hill) vs AI')}</h2>
      <p>${T('あなた1人と AI で遊びます。ルールは再編集版 1.3a に従います。', 'You play against AI players. Rules follow the re-edited version 1.3a.')}</p>
      ${resume}
      <div class="pick"><div>${T('プレイヤーの人数', 'Number of players')}</div><div id="pkN">${[3, 4, 5, 6].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('')}</div></div>
      <div class="pick"><div>${T('あなたの席の番号（手番の順。1番が最初の手番）', 'Your seat number (turn order; seat 1 plays first)')}</div><div id="pkSeat">${[1, 2, 3, 4, 5, 6].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('')}</div></div>
      <div class="pick"><div>${T('ラウンドの数', 'Number of rounds')}</div><div id="pkRounds">${[1, 2, 3].map(v => `<button type="button" data-v="${v}">${v}</button>`).join('')}</div></div>
      <input type="hidden" id="inN" value=""><input type="hidden" id="inSeat" value=""><input type="hidden" id="inRounds" value="1">
      <label><input type="checkbox" id="inMerc"> ${T('選択ルール：4人・6人で傭兵マーカーを2つ使う', 'Optional: two Mercenary markers with 4 or 6 players')}</label>
      <label><input type="checkbox" id="inAmb"> ${T('選択ルール：待伏せマーカーの最大を4にする', 'Optional: ambush marker maximum 4')}</label>
      <label><input type="checkbox" id="inOneDeck"> ${T('選択ルール：人数に関係なく山札1回で終わる（5人・6人でも2回目の山札を作らない）', 'Optional: one deck only, whatever the number of players (no second deck with 5 or 6 players)')}</label>
      <label><input type="checkbox" id="inCheat"> ${T('AIにずるをさせる', 'Let the AI cheat')} <span class="small">${T('（AI がトレードや攻撃の判断で、ほかの人の手札と本当の忠誠を見ます）', '(the AIs look at other hands and true loyalties when deciding trades and attacks)')}</span></label>
      <div id="setupErr"></div>
      <button class="main" id="start" disabled>${T('始める', 'Start')}</button>
      <p class="small">${T('AI の手札と忠誠は、ラウンドの終わりまで見せません。カードの上にマウスを置くと効果が出ます。', 'AI hands and loyalties stay hidden until the end of the round. Hover over a card to see its effect.')}</p>`;
    const val = () => {
      const n = +$('inN').value, s = +$('inSeat').value;
      const okN = Number.isInteger(n) && n >= 3 && n <= 6, okS = Number.isInteger(s) && s >= 1 && okN && s <= n;
      $('start').disabled = !(okN && okS);
      $('setupErr').innerHTML = $('inN').value && !okN ? `<div class="warn">${T('人数は3〜6です。', 'Players must be 3–6.')}</div>` : $('inSeat').value && okN && !okS ? `<div class="warn">${T(`席の番号は1〜${n}です。`, `Seat must be 1–${n}.`)}</div>` : '';
    };
    // 数字のボタン：押すと一度で決まる / number buttons: one press decides
    const paint = () => {
      const n = +$('inN').value;
      for (const [box, inp] of [['pkN', 'inN'], ['pkSeat', 'inSeat'], ['pkRounds', 'inRounds']])
        for (const b of $(box).querySelectorAll('button')) {
          b.classList.toggle('on', b.dataset.v === $(inp).value);
          if (box === 'pkSeat') b.disabled = !n || +b.dataset.v > n;
        }
    };
    for (const [box, inp] of [['pkN', 'inN'], ['pkSeat', 'inSeat'], ['pkRounds', 'inRounds']])
      $(box).onclick = ev => {
        const b = ev.target.closest('button'); if (!b || b.disabled) return;
        $(inp).value = b.dataset.v;
        if (inp === 'inN' && +$('inSeat').value > +b.dataset.v) $('inSeat').value = '';
        paint(); val();
      };
    paint();
    $('start').onclick = () => {
      const n = +$('inN').value, s = +$('inSeat').value;
      const g = E.newGame({ n, human: s, dealer: 1, seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0,
        opts: { rounds: +$('inRounds').value, mercs2: $('inMerc').checked, ambush4: $('inAmb').checked, oneDeck: $('inOneDeck').checked, cheat: $('inCheat').checked, autoTalk: localStorage.getItem(AUTOH_KEY) === '1' } });
      startGame(g);
    };
    if ($('resume')) $('resume').onclick = () => startGame(JSON.parse(saved));
  }

  // ---------- 対局を動かす / run the game ----------
  // おまかせ：人の席の欲しい・頼みを AI と同じやり方で書く（表明はさわらない）/ Auto: fill the human's wants & requests with the AI's own logic (declaration untouched)
  const AUTOH_KEY = 'guerilla-ai-autotalk';
  function autoOn() { return !!(G && G.opts && G.opts.autoTalk); }
  function setAuto(on) { G.opts.autoTalk = on; localStorage.setItem(AUTOH_KEY, on ? '1' : '0'); SNAP = JSON.stringify(G); }
  function autoFill() {
    if (!autoOn() || G.human == null || G.over) return;
    AI.refresh(G, G.human, Object.assign({}, E, { setDecl: undefined }), io);
  }
  let autoTradeKey = null, autoPrevStage = null, autoTurnKey = null;
  const io = {
    ai: Object.assign({}, AI, { refresh(g, s, api, io2) {
      AI.refresh(g, s, api, io2);
      // トレードの後：AI が自分のを書き直すときに、相手が人なら人のも / after a trade with the human, refresh the human's too
      const t = g.turn && g.turn.trade, h = g.human;
      if (autoOn() && h != null && t && t.result === 'done' && (t.with === h || (g.turn.seat === h && t.with === s)) && autoTradeKey !== g.turnNo) { autoTradeKey = g.turnNo; autoFill(); }
    } }),
    log(e) { appendLog(e); banPush(e); },
    async step() { render(); if (banQ.length) await drain(); else await sleep(speed()); },
    async turnStart(g) {
      // 最初の配備の後・人の手番の終わりに書き直す（AI と同じとき）/ same times as the AI: after initial deployment, at the end of the human's turn
      if (G.stage === 'turn' && (autoPrevStage === 'initdeploy' || (G.lastTurnSeat === G.human && G.turnNo !== autoTurnKey))) { autoTurnKey = G.turnNo; autoFill(); }
      autoPrevStage = G.stage;
      await drain();
      if (G.stage === 'turn' && G.human != null && enabled()) {
        turnEndCard(); // 前の AI の手番のまとめ / summary of the AI turn that just ended
        if (initDep) { // 最初の配備を1人ずつ。2人目からは［次へ］のボタンで止める / initial deployment one player at a time; stop before each next player
          let firstInit = true;
          for (const x of G.order) if (x !== G.human && initDep[x]) { if (!firstInit) { await drain(); await waitNextBtn(x, 'init'); } firstInit = false; qPush({ k: 'ban', seat: x, reveal: x, hl: E.groupsOf(G, x).map(q => q.id), txt: { ja: `${E.pn(G, x, 'ja')}：最初の配備`, en: `${E.pn(G, x, 'en')}: initial deployment` }, lines2: initDep[x] }); }
          initDep = null; initHide = null;
        }
        await drain();
      }
      if (G.stage === 'turn' && G.human != null && G.order[G.cur] === G.human) { NEWC.clear(); AMBT.clear(); /* 人の手番が始まったら目印を消す / marks are cleared when the human's own turn starts */ }
      resetSnaps();
      if (G.stage === 'initdeploy') { initDep = {}; initHide = enabled() && G.human != null ? new Set(G.order.filter(x => x !== G.human)) : null; }
      if (G.stage === 'turn' && initHide && !initDep) initHide = null;
      if (G.stage === 'turn' && G.human != null && enabled()) {
        const x = G.order[G.cur];
        curTurn = { seat: x, logIdx: G.log.length, pts: { G: G.fs.G, R: G.fs.R, P: Object.fromEntries(G.seats.map(y => [y, G.P[y].score])) } };
        // AI の手番の前で、ゲームそのものを止める（人の手番の直後は除く）/ the game itself stops before an AI turn (except right after the human's turn)
        if (x !== G.human && G.lastTurnSeat !== G.human) await waitNextBtn(x, 'turn');
        if (x !== G.human) { qPush({ k: 'turn', seat: x, txt: { ja: `${E.pn(G, x, 'ja')}の手番`, en: `${E.pn(G, x, 'en')}'s turn` } }); await drain(); }
      }
      SNAP = JSON.stringify(g); try { localStorage.setItem(SAVE_KEY, SNAP); } catch (e) { /* 容量不足は無視 */ } render(); await sleep(0);
    },
    async decide(seat, kind, ctx) {
      if (kind === 'tradeAnswer' && ctx.to != null && ctx.to !== seat && localStorage.getItem(AUTOPASS_KEY) === '1') return null;
      await drain();
      return new Promise(res => {
        pending = { seat, kind, ctx, res };
        if (kind === 'initialDeploy') { plan = []; sel.hand.clear(); }
        render();
      });
    },
    async humanTurn() { await drain(); UNDO = []; return new Promise(res => { humanResolve = () => { humanResolve = null; UNDO = []; res(); }; clearSel(); pick = null; viewPh = null; render(); }); },
    async roundEnd(g) { await drain(); if (G.human != null && enabled()) { turnEndCard(); await drain(); } if (TEST === 'ai') return; return new Promise(res => { roundModal = { res, r: g.lastRound }; render(); }); },
  };
  // ---------- 画面の真ん中の知らせ（AI の手・戦闘・トレード・捨札・待伏せ）/ centre overlay: AI moves, battles, trades, discards, ambush ----------
  // 記録を見なくても分かるように、できごとを1つずつ真ん中に出し、［次へ］（Enter・スペース）まで待つ
  // every event is shown one at a time in the middle and waits for [Next] (Enter / Space): no need to read the log
  const STEP_KEY = 'guerilla-ai-step';
  let resBuf = []; // 行動の結果の行（サイ・成功・失敗）。次のまとめの知らせに出す（ユーザーの指示 2026-12-17：画面に結果が出ない）
  let BAN = null, banSnap = null, cSnap = null, ambSnap = null, curBat = null, batSinceSum = 0, ARW = null, pendDice = []; const banQ = [];
  let curTurn = null, initDep = null, nextWait = null, initHide = null; // initHide：最初の配備でまだ見せていない AI の席 / AI seats whose initial deployment is not shown yet
  // 「次：プレイヤーNの手番へ」を押すまで待つ / wait for the "Next: Player N's turn" button
  function waitNextBtn(seat, kind) { if (!G || G.human == null) return Promise.resolve(); return new Promise(res => { nextWait = { seat, kind, res }; render(); }); }
  // AI の手番の終わりのまとめ（①②…・できごと・点の変化）/ end-of-turn summary for an AI turn
  function turnEndCard() {
    const t = curTurn; curTurn = null;
    if (!t || t.seat === G.human) return;
    const es = G.log.slice(t.logIdx).filter(e => visible(e) && !E.hasCls(e, 'decl') && !E.hasCls(e, 'req') && (E.hasCls(e, 'sum') || E.hasCls(e, 'x')));
    const lines = es.map(e => e[LANG]);
    const pl = [];
    for (const f of ['G', 'R']) if (G.fs[f] !== t.pts[f]) pl.push(`${FJ(f)} ${G.fs[f] - t.pts[f] > 0 ? '+' : ''}${G.fs[f] - t.pts[f]}`);
    for (const y of G.seats) { const d = G.P[y].score - t.pts.P[y]; if (d) pl.push(T(`プレイヤー${y} ${d > 0 ? '+' : ''}${d}点`, `Player ${y} ${d > 0 ? '+' : ''}${d} pts`)); }
    qPush({ k: 'tsum', seat: t.seat, lines, pl, txt: { ja: `${E.pn(G, t.seat, 'ja')}の手番のまとめ`, en: `${E.pn(G, t.seat, 'en')}: turn summary` } });
  }
  const qPush = b => { if (pendDice.length && (b.k === 'ban')) { b.dice = pendDice; pendDice = []; } banQ.push(b); };
  const NEWC = new Map(), AMBT = new Map(); // 新しく置かれたカード（青）・占拠で移ったコンプレックス（橙）・待伏せの増減 / new cards, captured Complexes, ambush ↑↓
  const BAN_WL = /^Bad Weather|^Bad Weather: die|^The first deck|isolation modifier is now|joins a Government group|is deployed alone|^Sudden death|^The deck is empty|^Recon Patrol: |^The Recon Patrol fails|^Player \d+: repairs/;
  const gSnap = () => { const m = {}; for (const g of G.groups) m[g.id] = JSON.stringify([E.cardsOf(g), g.seat, g.fac, g.dmg, g.iso ? g.iso.lvl : 0, g.cut]); return m; };
  const cardSnap = () => { const m = {}; for (const g of G.groups) for (const c of E.cardsOf(g)) m[c] = [g.id, g.seat]; return m; };
  const ambNow = () => Object.fromEntries(G.seats.map(x => [x, G.P[x].amb]));
  const enabled = () => !(TEST && !QS.get('banner'));
  function resetSnaps() { banSnap = gSnap(); cSnap = cardSnap(); ambSnap = ambNow(); }
  const strip = t => t.replace(/^\S+ /, '');
  // AI の戦闘の結果の行：取り除かれたものを過去形で / AI battle result line, past tense with what was removed
  function batRes(e, cb) {
    const en = e.en, mm = e.ja.match(/^(攻撃側|防御側)の勝ち（差(\d+)）。除去：(.*)$/), me2 = en.match(/^(Attacker|Defender) wins \(by (\d+)\)\. Removed: (.*)$/);
    if (/^Tie: no losses/.test(en)) return { ja: '引き分け：取り除かれたものはありません。', en: 'A tie: nothing was removed.' };
    if (!mm || !me2) return { ja: e.ja, en: e.en };
    const ps = [...((cb.title && cb.title.ja) || '').matchAll(/プレイヤー(\d+)/g)].map(x => +x[1]);
    const lose = mm[1] === '攻撃側' ? ps[1] : ps[0];
    const wj = lose == null ? '' : lose === me() ? 'あなたの ' : `プレイヤー${lose} の `, we = lose == null ? '' : lose === me() ? 'your ' : `Player ${lose}'s `;
    const none = mm[3] === 'なし';
    return { ja: `${mm[1]}の勝ち（差${mm[2]}）。` + (none ? '取り除かれたものはありません。' : `${wj}${mm[3]} が取り除かれました。`), en: `${me2[1]} wins (by ${me2[2]}). ` + (none ? 'Nothing was removed.' : `${we}${me2[3]} ${me2[3].includes(',') ? 'were' : 'was'} removed.`) };
  }
  function banPush(e) {
    if (!G || !enabled()) return;
    const h = me(), seat = G.turn ? G.turn.seat : null, mineTurn = h != null && seat === h;
    // 待伏せマーカーの増減（だれでも）/ ambush marker changes (anyone)
    if (ambSnap) for (const x of G.seats) if (G.P[x].amb !== ambSnap[x]) {
      const o = ambSnap[x], n = G.P[x].amb; ambSnap[x] = n; AMBT.set(x, n > o ? 'up' : 'down');
      banQ.push({ k: 'amb', seat: x, o, n, txt: { ja: `${E.pn(G, x, 'ja')}：待伏せマーカー ${o} → ${n}`, en: `${E.pn(G, x, 'en')}: ambush marker ${o} → ${n}` } });
    }
    if (!visible(e)) return;
    const en = e.en;
    if (initDep && G.stage === 'initdeploy') { const m = en.match(/^Player (\d+): deploys a/); if (m) { (initDep[+m[1]] = initDep[+m[1]] || []).push(e[LANG].replace(/^[^：:]+[：:]\s*/, '')); return; } }
    // 1つのサイの目（空爆・修復・裏切り・悪天候・サドンデスなど）を次の知らせに出す / single dice for the next overlay
    if (!curBat && !E.hasCls(e, 'dice')) { for (const m of en.matchAll(/\b[Dd]ie (\d+)|\bDice ([\d, ]+)/g)) (m[1] ? [m[1]] : m[2].split(',')).forEach(x => { if (x.trim()) pendDice.push(+x); }); }
    // AI どうしの戦闘：記録の行からサイと合計を拾う / AI-vs-AI battle: dice and totals from the log lines
    if (E.hasCls(e, 'fight') && /^\[Battle\]/.test(en)) { curBat = { title: { ja: e.ja.replace('【戦闘】', ''), en: en.replace('[Battle] ', '') } }; return; }
    if (curBat && E.hasCls(e, 'dice')) {
      if (BT && BT.kind === 'battle') { curBat = null; return; } // 人の戦闘は大きな窓で / the human's battles use the full window
      const m = [...en.matchAll(/die (\d+) = (-?\d+)/g)];
      if (m.length >= 2) Object.assign(curBat, { ra: +m[0][1], av: +m[0][2], rd: +m[1][1], dv: +m[1][2] });
      return;
    }
    if (curBat && curBat.av != null && (E.hasCls(e, 'loss') || /^Tie: no losses|^The U\.N\. Intervention card is removed/.test(en))) {
      banQ.push(Object.assign({ k: 'bat', res: batRes(e, curBat), rolling: true }, curBat)); curBat = null; batSinceSum++; return;
    }
    // 行動の結果の行をためる（戦闘の窓に出るものと、ほかで知らせるものは除く）/ keep result lines for the next summary overlay
    if (!E.hasCls(e, 'sum') && !E.hasCls(e, 'x') && !E.hasCls(e, 'decl') && !E.hasCls(e, 'req') && !E.hasCls(e, 'dice') && !curBat && !(BT && BT.kind === 'battle') && !BAN_WL.test(en)
      && (E.hasCls(e, 'fight') || E.hasCls(e, 'pts') || E.hasCls(e, 'loss') || /失敗|サイ|効果なし|成功|死亡|破損|破壊|除去/.test(e.ja))) resBuf.push(e);
    // トレード / trades
    if (E.hasCls(e, 'trade') && G.trade) {
      const Tr = G.trade;
      if (/^Trade done/.test(en)) { const b = +(en.match(/→ Player (\d+)/) || [0, 0])[1], q = Tr.answers.find(x => x.seat === b); banQ.push({ k: 'trd', from: Tr.from, to: b, up: Tr.cards.slice(), down: q ? q.cards.slice() : [], done: true }); return; }
      if (/refuses all answers|^No trade/.test(en)) { banQ.push({ k: 'trd', from: Tr.from, to: Tr.to, up: Tr.cards.slice(), down: [], done: false, none: /^No trade/.test(en) }); return; }
      return;
    }
    // 引く・兵舎・港湾 / draws, Barracks, Port
    const mr = en.match(/^Player (\d+) drew (\d+) card\(s\), then the red card "(.+)"/);
    if (mr) {
      const x = +mr[1], n = +mr[2], red = +Object.keys(CARDS).find(c => CARDS[c].red && E.cname(+c, 'en') === mr[3]);
      banQ.push({ k: 'draw', seat: x, n, red, cards: x === h ? G.P[x].hand.slice(G.P[x].hand.length - n) : null }); return;
    }
    const md = E.hasCls(e, 'sum') && en.match(/^\S+ draw \((\d+) card/);
    if (md) { const n = +md[1]; if (n && !/red card/.test(en)) banQ.push({ k: 'draw', seat, n, cards: seat === h ? G.P[seat].hand.slice(-n) : null, minor: true }); return; }
    const mb = en.match(/^Player (\d+): (Barracks|Port) takes a card/);
    if (mb) { const x = +mb[1]; banQ.push({ k: 'take', seat: x, cid: G.P[x].hand[G.P[x].hand.length - 1], txt: { ja: `${E.pn(G, x, 'ja')}：${mb[2] === 'Port' ? '港湾' : '兵舎'}で捨札から1枚取った`, en: `${E.pn(G, x, 'en')}: ${mb[2]} takes a card from the discard pile` } }); return; }
    // 捨札 / discards
    let dn = null, dseat = seat;
    if (E.hasCls(e, 'sum') && /^\S+ discard (\d+)/.test(en)) dn = +en.match(/discard (\d+)/)[1];
    else if (/^Hand over capacity/.test(en)) dn = +(en.match(/: (\d+) random/) || [0, 0])[1];
    else if (/makes Player (\d+) discard/.test(en)) { dn = 1; dseat = +en.match(/makes Player (\d+) discard/)[1]; }
    if (dn) {
      const cs = G.discard.slice(-dn), own = dseat === h, pub = /makes Player/.test(en);
      banQ.push({ k: 'dis', seat: dseat, cards: cs.map((c, i) => (own || pub || i === cs.length - 1 ? c : null)), txt: { ja: `${E.pn(G, dseat, 'ja')}：${dn}枚を捨てる`, en: `${E.pn(G, dseat, 'en')}: discards ${dn}` } });
      if (E.hasCls(e, 'sum')) batSinceSum = 0;
      return;
    }
    let want = false;
    if (E.hasCls(e, 'sum')) want = !mineTurn && !/red card|ambush marker/.test(en) && !/^(draw \(|Barracks|Port)/.test(strip(en));
    else if (E.hasCls(e, 'decl')) want = false; // 表明は席の文字だけ / declarations show only on the seat
    else if (E.hasCls(e, 'req')) want = false; // 頼みは吹き出しの印とサポートの表だけ / requests only via the speech mark and the support table
    else want = E.hasCls(e, 'x') || BAN_WL.test(en);
    if (!E.hasCls(e, 'sum')) { if (want) { const extra = /^Bad Weather is placed/.test(en) && G.weather ? [G.weather.card] : null; qPush({ k: 'ban', txt: { ja: e.ja, en: e.en }, cards: extra, minor: (E.hasCls(e, 'decl') || E.hasCls(e, 'req')) }); } return; }
    // 行動のまとめの1行：動いたグループ・狙われたグループ / one action line: actor and target groups
    const verb = strip(en).split(' → ')[0], ids = (verb.match(/G\d+/g) || []).map(x => +x.slice(1));
    let a = null, t = null, kind = 'act', src = null;
    if (/attacks/.test(verb)) { a = ids[0] != null ? ids[0] : null; t = ids[1] != null ? ids[1] : null; kind = 'fight'; }
    else if (/cuts the supply of/.test(verb)) { a = ids[0]; t = ids[1]; kind = 'cut'; }
    else if (/^places a leader in|^Palace places/.test(verb)) { a = ids[0]; kind = 'dp'; }
    else if (/air strike on|targets the leader of|demolition of/.test(verb)) {
      t = ids[0] != null ? ids[0] : null; kind = 'spec';
      const key = /air strike/.test(verb) ? 'airfield' : /^Policia/.test(verb) ? 'policia' : null, fg = key ? E.ownsFn(G, seat, key) : null;
      src = fg ? ['g', fg.id] : ['h', seat];
    }
    else if (/TV propaganda/.test(verb)) { kind = 'spec'; const fg = E.ownsFn(G, seat, 'tv'); src = fg ? ['g', fg.id] : null; }
    else if (/^Recon Patrol on Player (\d+)/.test(verb)) { kind = 'recon'; src = ['h', +verb.match(/Player (\d+)/)[1]]; }
    else if (/^U\.N\. Intervention/.test(verb)) kind = 'un';
    else if (/^withdraw/.test(verb)) { a = ids[0]; kind = 'wd'; }
    else if (/^deploy|^reinforce/.test(verb)) { a = ids.length ? ids[0] : null; kind = 'dp'; }
    else if (ids.length) a = ids[0];
    // 直前の戦闘の知らせに矢印をつける / give the preceding battle overlays their arrow
    const tSeat = t != null ? gidSeat[t] : null;
    for (let i = banQ.length - 1; i >= 0 && banQ[i].k === 'bat' && banQ[i].a == null; i--) { banQ[i].a = a; banQ[i].t = t; banQ[i].seat = seat; banQ[i].ts = tSeat; }
    const hadBat = batSinceSum > 0; batSinceSum = 0;
    const rb = resBuf.map(x => x[LANG]); resBuf = [];
    // 自分の行動でも、サイを振った結果（警察署・暗殺・空爆・プロパガンダ・解体など）は、真ん中に出して［次へ］まで待つ
    // own actions too: the result of a die roll is shown in the middle until [Next]
    if (!want && mineTurn && rb.length) { qPush({ k: 'ban', txt: { ja: `あなた：${strip(e.ja)}`, en: `You: ${strip(en)}` }, a, t, ts: tSeat, seat, kind, src, sum: true, minor: false, lines2: rb }); return; }
    if (!want) { pendDice = []; return; }
    if (kind === 'fight' && hadBat) return;
    if (kind === 'recon') { a = ids[0] != null ? ids[0] : (E.groupsOf(G, seat)[0] || {}).id; }
    qPush({ k: 'ban', txt: { ja: `プレイヤー${seat}：${strip(e.ja)}`, en: `Player ${seat}: ${strip(en)}` }, a, t, ts: tSeat, seat, kind, src, sum: true, minor: false, cards: kind === 'un' && G.un ? [G.un.card] : null, lines2: rb });
  }
  // 前の知らせからの変化：変わったグループ・新しいカード・占拠 / changes since the previous overlay
  function noteChanges(b) {
    const now = gSnap(), old = banSnap || now, cn = cardSnap(), co = cSnap || cn;
    const changed = Object.keys(now).filter(id => old[id] !== now[id]).map(Number);
    for (const id of changed) CHG.add(id);
    for (const c of Object.keys(cn)) {
      const [gid, st] = cn[c], o = co[c];
      if (!o || o[0] !== gid) NEWC.set(+c, 'new');
      else if (o[1] !== st && CARDS[c].k === 'complex') NEWC.set(+c, 'cap');
    }
    const gone = b.sum && b.kind === 'wd' && old[b.a] ? JSON.parse(old[b.a])[0].filter(c => !cn[c]) : [];
    if (b.sum && b.kind === 'dp') { const ng = changed.find(id => old[id] == null); if (ng != null && (b.a == null || !now[b.a])) b.a = ng; b.cards = b.a != null && E.grp(G, b.a) ? E.cardsOf(E.grp(G, b.a)).filter(c => !co[c]) : []; }
    if (b.sum && b.kind === 'wd') b.cards = gone;
    if (b.sum && b.t == null && b.kind !== 'wd' && b.kind !== 'dp') { const tg = changed.find(id => id !== b.a && E.grp(G, id) && E.grp(G, id).seat !== b.seat); if (tg != null) b.t = tg; }
    // グループの数値の変化を短い行で / short lines for group changes
    const lines = [];
    for (const id of changed) {
      if (old[id] == null || now[id] == null) continue;
      const [, s1, f1, d1, i1] = JSON.parse(old[id]), [, s2, f2, d2, i2] = JSON.parse(now[id]), g = E.grp(G, id), nm = g && g.cx != null ? `G${id} ${E.cname(g.cx, LANG)}` : `G${id}`;
      if (d1 !== d2) lines.push(T(`${nm} の破損 ${d1} → ${d2}`, `${nm} damage ${d1} → ${d2}`));
      if (i1 !== i2) lines.push(i2 ? T(`${nm} 孤立 −${i1} → −${i2}`, `${nm} isolation −${i1} → −${i2}`) : T(`${nm} の孤立が終わった`, `${nm} no longer isolated`));
      if (s1 !== s2) lines.push(T(`${nm} はプレイヤー${s2}のものになった`, `${nm} now belongs to Player ${s2}`));
      else if (f1 !== f2) lines.push(T(`${nm} が${FJ(f2)}に`, `${nm} turns ${FJ(f2)}`));
    }
    if (lines.length && (b.k === 'ban' || b.k === 'bat')) b.lines = lines;
    banSnap = now; cSnap = cn;
  }
  // 矢印の決め方：攻撃＝赤（グループ→グループ）、撤退＝灰青（グループ→手札）、配備・強化＝青（手札→グループ）
  // arrows: attack = red (group → group), withdraw = slate (group → hand), deploy/reinforce = blue (hand → group)
  function arrowsOf(b) {
    // AI の行動の報告にも矢印を出す（ユーザーの指示 2026-12-17 で復活）/ arrows restored for AI reports too
    if (b.reveal != null) return E.groupsOf(G, b.reveal).map(g => ({ f: ['h', b.reveal], to: ['g', g.id], c: '#2f6fd0' }));
    if (b.k === 'ban' && b.kind === 'cut' && b.a != null && b.t != null) return [{ f: ['g', b.a], to: ['g', b.t], c: '#7b3fb0', dash: true }];
    if (b.k === 'ban' && b.kind === 'spec' && b.src && b.t != null) return [{ f: b.src, to: ['g', b.t], c: '#e8a317' }]; // 攻撃以外（プロパガンダ・空爆・暗殺・解体）は黄色（ユーザーの指示 2026-12-17）
    if (b.k === 'ban' && b.kind === 'recon' && b.a != null && b.src) return [{ f: ['g', b.a], to: b.src, c: '#5a6f8a' }];
    if (b.k === 'bat' || (b.k === 'ban' && b.kind === 'fight')) return b.a != null && b.t != null ? [{ f: ['g', b.a], to: ['g', b.t, b.ts], c: '#d0302a' }] : [];
    if (b.k === 'ban' && b.kind === 'wd' && b.a != null) return [{ f: ['g', b.a], to: ['h', b.seat], c: '#5a6f8a' }];
    if (b.k === 'ban' && b.kind === 'dp' && b.a != null) return [{ f: ['h', b.seat], to: ['g', b.a], c: '#2f6fd0' }];
    if (b.k === 'draw') return [{ f: ['deck'], to: ['h', b.seat], c: '#2f6fd0' }];
    if (b.k === 'take') return [{ f: ['disc'], to: ['h', b.seat], c: '#2f6fd0' }];
    return [];
  }
  // グループが消えたときは、その持ち主の席に向ける / a group that is gone points at its owner's seat
  const gidSeat = {};
  const handEl = v => (v === me() ? $('hand') : document.querySelector(`[data-hand="${v}"]`));
  const elOf = ([k, v, seat0]) => {
    if (k === 'deck') return $('deckEl'); if (k === 'disc') return $('discEl');
    if (k === 'g') { const now = G && G.groups.find(g => g.id === v);
      // 攻撃で取られて持ち主が変わったときは、もとの持ち主の席を指す（ユーザーの指示 2026-12-17）/ captured: point at the original owner's seat
      if (now && seat0 != null && now.seat !== seat0) return document.querySelector(`[data-hand="${seat0}"]`) || (seat0 === me() ? $('hand') : null);
      if (G) for (const g of G.groups) gidSeat[g.id] = g.seat; const e = document.querySelector(`[data-grp="${v}"]`); if (e) return e; const st = gidSeat[v]; return st != null ? (document.querySelector(`[data-hand="${st}"]`) || (st === me() ? $('hand') : null)) : null; }
    return handEl(v);
  };
  let banDone = null;
  const stepOn = () => $('optStep').checked;
  function banWait(b) {
    return new Promise(res => {
      let tm = null;
      banDone = () => { banDone = null; if (tm) clearTimeout(tm); res(); };
      if (TEST && !window.__banHold) tm = setTimeout(() => banDone && banDone(), 20);
      else if (!stepOn() && b.minor) tm = setTimeout(() => banDone && banDone(), ({ 1400: 3000, 600: 1800, 150: 900, 0: 500 })[+$('optSpeed').value] || 1800);
    });
  }
  let draining = false;
  async function drain() {
    if (draining) { while (draining) await sleep(30); return; }
    draining = true;
    try {
      while (banQ.length && G) {
        const b = banQ.shift();
        noteChanges(b);
        if (b.reveal != null && initHide) initHide.delete(b.reveal); // このカードが出てから、その人のグループを見せる / that player's groups appear with this card
        BAN = b; ARW = arrowsOf(b); render();
        for (const sp of [].concat(...ARW.map(x => [x.f, x.to])).concat((b.hl || []).slice(0, 1).map(id => ['g', id])).concat(b.k === 'turn' || b.k === 'tsum' ? [['g', (E.groupsOf(G, b.seat)[0] || {}).id]] : []).concat(b.t != null ? [['g', b.t]] : []).concat(b.a != null ? [['g', b.a]] : [])) { const el = elOf(sp); if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
        { const nws = [...document.querySelectorAll('.grp:has(.card.nw)')]; if (nws.length) nws[nws.length - 1].scrollIntoView({ block: 'nearest' }); if (nws.length) nws[0].scrollIntoView({ block: 'nearest' }); } // 新しいグループを見える所へ / bring new groups into view
        if ($('banner').classList.contains('show')) placeBanner($('banner'));
        drawArrow();
        if (b.k === 'bat') { await sleep(TEST ? 0 : 650); b.rolling = false; render(); }
        await banWait(b);
        BAN = null; render();
      }
    } finally { draining = false; }
  }
  // 簡単な人の形（SVG）/ a simple person figure
  const personSvg = c => `<svg width="56" height="72" viewBox="0 0 56 72"><circle cx="28" cy="16" r="12" fill="${c}"/><path d="M6 70 Q6 34 28 34 Q50 34 50 70 Z" fill="${c}"/></svg>`;
  const backImg = (w) => `<img src="images/${M.back}" style="width:${w}px;border-radius:5px" alt="">`;
  const bigCard = (cid, w) => cid == null ? backImg(w) : `<img src="images/${CARDS[cid].img}" style="width:${w}px;border-radius:6px" title="${esc(tip(cid))}" alt="">`;
  function renderBanner() {
    const box = $('banner');
    if (!BAN) { box.classList.remove('show'); box.innerHTML = ''; drawArrow(); return; }
    const b = BAN; let h = '';
    if (b.k === 'bat') {
      const dv = (r, roll) => `<span class="die big${roll ? ' roll' : ''}">${roll ? '?' : r}</span>`;
      h = `<div class="bt">${esc(b.title[LANG])}</div><div class="bdice"><div>${T('攻撃側', 'Attacker')}<br>${dv(b.ra, b.rolling)}</div><div class="btot">${b.rolling ? '…' : `${b.av} ${T('対', 'vs')} ${b.dv}`}</div><div>${T('防御側', 'Defender')}<br>${dv(b.rd, b.rolling)}</div></div>${b.rolling ? '' : `<div class="bres2">${esc(b.res[LANG])}</div>`}`;
    } else if (b.k === 'trd') {
      const vis = (x, giver, recv) => (x.up || me() === giver || (b.done && me() === recv)) ? x.cid : null;
      const right = b.to != null ? E.pn(G, b.to, LANG) : T('ほかのプレイヤー', 'the others');
      h = `<div class="trv"><div class="fig">${personSvg('#3a4a30')}<div>${esc(E.pn(G, b.from, LANG))}</div></div><div class="mid">
        <div class="row">${b.up.map(x => bigCard(vis(x, b.from, b.to), 70)).join('')}<span class="arr">→</span></div>
        <div class="row">${b.down.length ? `<span class="arr">←</span>${b.down.map(x => bigCard(vis(x, b.to, b.from), 70)).join('')}` : ''}</div></div>
        <div class="fig">${personSvg('#6b5a3a')}<div>${esc(right)}</div></div></div><div class="bres2">${b.done ? T('トレード成立', 'Trade done') : b.none ? T('見返りなし', 'No answers') : T('断りました', 'Refused')}</div>`;
    } else if (b.k === 'dis') {
      h = `<div class="bt">${esc(b.txt[LANG])}</div><div class="discs">${b.cards.map((c, i) => `<span class="dc" style="animation-delay:${i * 0.4}s">${bigCard(c, 110)}</span>`).join('')}</div>`;
    } else if (b.k === 'turn') {
      h = `<div class="bt big2">${esc(b.txt[LANG])}</div>`;
    } else if (b.k === 'tsum') {
      h = `<div class="bt">${esc(b.txt[LANG])}</div><div class="blines left">${b.lines.length ? b.lines.map(x => `<div>${esc(x)}</div>`).join('') : `<div>${T('行動なし', 'No actions')}</div>`}</div>${b.pl.length ? `<div class="bres2">${esc(b.pl.join(T('、', ', ')))}</div>` : ''}`;
    } else if (b.k === 'draw') {
      const who = E.pn(G, b.seat, LANG), cs = b.cards || Array(b.n).fill(null);
      h = `<div class="bt">${esc(b.n ? T(`${who}：${b.n}枚引いた`, `${who}: drew ${b.n}`) : T(`${who}：カードを引く`, `${who}: draws`))}</div>${b.n ? `<div class="discs">${cs.map((c, i) => `<span class="dcs">${bigCard(c, b.cards ? 100 : 70)}</span>`).join('')}</div>` : ''}`;
      if (b.red != null) h += `<div class="discs"><span class="dcs">${bigCard(b.red, 130)}</span></div><div class="bres2">${esc(T(`赤いカード：${E.cname(b.red, 'ja')} → すぐ使う。手番終わり`, `Red card: ${E.cname(b.red, 'en')} → played at once. Turn over`))}</div>`;
    } else if (b.k === 'take') {
      h = `<div class="bt">${esc(b.txt[LANG])}</div><div class="discs">${bigCard(b.cid, 110)}</div>`;
    } else if (b.k === 'amb') {
      h = `<div class="bt"><img src="images/${M.amb(Math.max(1, Math.min(4, b.n || b.o)))}" style="width:48px;vertical-align:middle"> ${esc(b.txt[LANG])} ${b.n > b.o ? '↑' : '↓'}</div>`;
    } else {
      h = `<div class="bt">${esc(b.txt[LANG])}</div>${b.dice && b.dice.length ? `<div class="bdice">${b.dice.map(r => `<span class="die big">${r}</span>`).join('')}</div>` : ''}${b.cards && b.cards.length ? `<div class="discs">${b.cards.map(c => bigCard(c, 80)).join('')}</div>` : ''}`;
    }
    if (b.lines2 && b.lines2.length) h += `<div class="blines left">${b.lines2.map(x => `<div>${esc(x)}</div>`).join('')}</div>`;
    if (b.lines && b.lines.length && b.k !== 'tsum') h += `<div class="blines">${b.lines.map(x => `<div>${esc(x)}</div>`).join('')}</div>`;
    // ［次へ］は窓の中ではなく、右の列のいちばん上の決まった場所 / [Next] lives in one fixed place at the top of the right column
    box.innerHTML = h; box.classList.add('show');
    placeBanner(box);
    drawArrow();
  }
  // どの窓も、目立たせたグループ・新しいグループ・矢印とその両端をふさがない所に置く。空きがなければ窓を小さくする
  // every overlay avoids highlighted/new groups, arrows and their endpoints; if nothing is clear, the overlay is made smaller
  const HLSEL = '.grp.actA, .grp.actT, .grp.chg, .grp:has(.card.nw), .grp:has(.card.cp)';
  // 判定の窓はいつも右の列の上に重ねて出す（ユーザーの指示 12/17）/ result windows always cover the right column
  function placeOverRight(box) {
    const r = $('right') && $('right').getBoundingClientRect();
    if (!r || !r.width) return;
    const top = Math.max(8, r.top);
    box.style.left = r.left + 'px'; box.style.top = top + 'px'; box.style.transform = 'none';
    box.style.width = r.width + 'px'; box.style.maxWidth = r.width + 'px'; box.style.maxHeight = (innerHeight - top - 8) + 'px';
    // 右の列の下（あなたの手札など）まで全部覆って隠す（ユーザーの指示 2026-12-17）
    box.style.minHeight = (innerHeight - top - 8) + 'px'; box.style.boxSizing = 'border-box';
    box.classList.add('overright'); // 文字を少し小さく（ユーザーの指示 2026-12-17）
  }
  function placeBanner(box) {
    box.classList.remove('compact', 'compact2');
    placeOverRight(box); return;
    box.style.left = box.style.top = box.style.transform = '';
    const list = (ARW || []).slice();
    if (BT && BT.kind === 'battle' && BT.dg != null && BT.ids.length) list.push({ f: ['g', BT.ids[0]], to: ['g', BT.dg] });
    const lines = list.map(x => [elOf(x.f), elOf(x.to)]).filter(x => x[0] && x[1]).map(([a, b]) => [a.getBoundingClientRect(), b.getBoundingClientRect()]);
    const rs = [...document.querySelectorAll(HLSEL)].map(e => e.getBoundingClientRect()).concat(lines.flat()).concat($('nextSlot') ? [$('nextSlot').getBoundingClientRect()] : []).filter(r => r.width && r.bottom > 0 && r.top < innerHeight);
    const pts = [];
    for (const [a, b] of lines) { const x1 = a.left + a.width / 2, y1 = a.top + a.height / 2, x2 = b.left + b.width / 2, y2 = b.top + b.height / 2; for (let k = 0; k <= 24; k++) pts.push([x1 + (x2 - x1) * k / 24, y1 + (y2 - y1) * k / 24]); }
    if (!rs.length && !pts.length) return;
    const W = innerWidth, H = innerHeight, m = 8;
    const cost = (x, y, bw, bh) => rs.reduce((t, r) => t + Math.max(0, Math.min(x + bw, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + bh, r.bottom) - Math.max(y, r.top)), 0)
      + pts.filter(([px, py]) => px >= x && px <= x + bw && py >= y && py <= y + bh).length * 400;
    let best = null;
    for (const cls of ['', 'compact', 'compact2']) {
      box.classList.remove('compact', 'compact2'); if (cls) box.classList.add(cls);
      const bw = box.offsetWidth, bh = box.offsetHeight;
      const cands = [[(W - bw) / 2, (H - bh) / 2], [(W - bw) / 2, m], [(W - bw) / 2, H - bh - m], [W - bw - m, (H - bh) / 2], [m, (H - bh) / 2], [W - bw - m, m], [W - bw - m, H - bh - m], [m, m], [m, H - bh - m]];
      for (const [x, y] of cands) { const c = cost(Math.max(0, x), Math.max(0, y), bw, bh); if (!best || c < best.c) best = { c, x: Math.max(0, x), y: Math.max(0, y), cls }; }
      if (best.c === 0) break;
    }
    box.classList.remove('compact', 'compact2'); if (best.cls) box.classList.add(best.cls);
    box.style.left = best.x + 'px'; box.style.top = best.y + 'px'; box.style.transform = 'none';
  }
  // ［次へ］待ちのあいだは、ページのどこをクリックしても次へ（見出しのボタン・行動ログ・サポートの開け閉め・Shift＋クリックは除く）
  // 行動ログの中をクリックしても、何も進めない・目立たせを消さない（ユーザーの指示 2026-12-17）
  // while waiting for Next, a left click anywhere advances (except header buttons, the log tab, the support toggle and Shift+click)
  document.addEventListener('click', ev => {
    if (ev.button !== 0 || ev.shiftKey || zoomAt) return;
    const t = ev.target;
    if (!t.closest || t.closest('header') || t.closest('#logSide') || t.closest('#assistSum') || t.closest('#nextSlot')) return;
    if (G && BAN && banDone && !(!stepOn() && BAN.minor)) { ev.preventDefault(); ev.stopImmediatePropagation(); banDone(); return; }
    if (G && nextWait) { ev.preventDefault(); ev.stopImmediatePropagation(); const w = nextWait; nextWait = null; w.res(); render(); }
  }, true);
  // 矢印（ページの座標）/ arrows in page coordinates
  // ボタンの字が少しだけはみ出すときは、少しだけ字を小さくして1行にする。大きくはみ出すときは普通に折り返す（ユーザーの指示 2026-12-17）
  // ボタンの最後のカッコの前で改行する（ユーザーの指示 2026-12-17）/ break before the closing bracket part of a button
  const brParen = t => t.replace(/\s?([（(][^（）()]*[）)])$/, '<br>$1');
  function fitBtns() {
    // 縦に並ぶボタンは、上の枠と左右の枠線をそろえる。字の大きさは変えない（ユーザーの指示 2026-12-17）
    const groups = new Map();
    document.querySelectorAll('#right button').forEach(b => { if (b.dataset.fit) return; b.dataset.fit = '1'; const k = b.parentElement; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); });
    groups.forEach(bs => { if (bs.length > 1) bs.forEach(b => { b.style.width = '100%'; b.style.boxSizing = 'border-box'; b.style.textAlign = 'left'; b.style.marginLeft = '0'; b.style.marginRight = '0'; }); });
  }
  function drawArrow() {
    // 攻撃のとき、グループとグループをつなぐ矢印を出す（ユーザーの指示 2026-12-17 で復活）/ arrows restored
    let svg = $('arrowSvg');
    if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'arrowSvg'; document.body.appendChild(svg); }
    let list = (ARW || []).slice();
    if (BT && BT.kind === 'battle' && BT.dg != null && BT.ids.length) list.push({ f: ['g', BT.ids[0]], to: ['g', BT.dg], c: '#d0302a' });
    // 「戦闘でカードを使いますか」のときも、攻撃するグループから守るグループへ矢印（ユーザーの指示 2026-12-17）
    else if (pending && (pending.kind === 'combat' || pending.kind === 'post') && pending.ctx && pending.ctx.A && pending.ctx.Dd && pending.ctx.Dd.gid != null)
      for (const gid of pending.ctx.A.gids || []) list.push({ f: ['g', gid], to: ['g', pending.ctx.Dd.gid, pending.ctx.Dd.seat], c: '#d0302a' });
    const segs = list.map(x => [elOf(x.f), elOf(x.to), x.c]).filter(x => x[0] && x[1]);
    if (!segs.length) { svg.innerHTML = ''; svg.style.display = 'none'; return; }
    const W = document.documentElement.scrollWidth, H = document.documentElement.scrollHeight;
    svg.style.display = 'block'; svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const c = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2 + scrollX, r.top + r.height / 2 + scrollY]; };
    const dashes = list.filter(x => elOf(x.f) && elOf(x.to)).map(x => !!x.dash);
    svg.innerHTML = segs.map(([a, b, col], i) => { const [x1, y1] = c(a), [x2, y2] = c(b); return `<defs><marker id="ah${i}" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 z" fill="${col}"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-opacity=".9"${dashes[i] ? ' stroke-dasharray="14 10"' : ''} marker-end="url(#ah${i})"/>`; }).join('');
  }
  window.addEventListener('resize', () => drawArrow());
  // Enter・スペースで次へ / Enter or Space = Next
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (/INPUT|SELECT|TEXTAREA/.test((ev.target && ev.target.tagName) || '')) return;
    if (BAN && banDone) { ev.preventDefault(); banDone(); return; }
    if (BT && BT.wait) { ev.preventDefault(); const w = BT.wait; BT.wait = null; w.res(); }
  });
  $('optStep').checked = localStorage.getItem(STEP_KEY) !== '0'; // 最初は止める / on by default
  $('optStep').onchange = () => { localStorage.setItem(STEP_KEY, $('optStep').checked ? '1' : '0'); if (BAN) render(); };
  // ---------- 戦闘の窓・サイ・変化の窓 / battle window, dice, before/after window ----------
  // ボタンは待つだけ。サイの目はいつもエンジンの乱数 / buttons only wait; die values always come from the engine
  let BT = null; const CHG = new Set();
  const snapG = id => { const g = E.grp(G, id); return g ? { id, seat: g.seat, fac: g.fac, cards: E.cardsOf(g), cx: g.cx, dmg: g.dmg, iso: g.iso ? g.iso.lvl : 0 } : null; };
  const strOf = sg => sg ? sg.cards.filter(c => ['unit', 'armor'].includes(CARDS[c].k)).reduce((a, c) => a + E.str(c, sg.fac), 0) : 0;
  const owner = s => (s === me() ? T('あなた', 'you') : T(`プレイヤー${s}`, `Player ${s}`));
  const ownerP = s => (s === me() ? T('あなたの', 'your') : T(`プレイヤー${s}の`, `Player ${s}'s`));
  const animMs = () => (TEST ? 0 : Math.max(350, Math.min(900, speed() || 350)));
  function waitBtn(key) { return new Promise(res => { BT.wait = { key, res }; render(); }); }
  const io2 = {
    async battle(ev, d) {
      if (ev === 'start') {
        await drain();
        const ids = d.A.gids.slice(), dg = d.Dd.un ? null : d.Dd.gid;
        BT = { kind: 'battle', A: d.A, Dd: d.Dd, armor: d.armor, title: d.title, ids, dg, before: ids.concat(dg != null ? [dg] : []).map(snapG).filter(Boolean), dice: [], calc: null, result: null, end: null, stage: 0 };
        render(); await sleep(0); return;
      }
      if (!BT || BT.kind !== 'battle') return;
      // 戦闘でカードが使われたら、絵を出して止める（ユーザーの指示 2026-12-17）/ a card played in battle: show it and wait
      if (ev === 'card') { if (!BT) return; BT.cardPlay = d; render(); if (!TEST) await waitBtn('next'); BT.cardPlay = null; render(); return; }
      if (ev === 'calc') { BT.calc = d; render(); return; }
      if (ev === 'result') { BT.result = d; render(); return; }
      if (ev === 'end') {
        BT.end = d; BT.stage = 1; render();            // まず除去したカードに×印 / first strike out the removed cards
        await sleep(TEST ? 0 : 900);
        BT.after = {}; for (const sg of BT.before) BT.after[sg.id] = snapG(sg.id);
        BT.stage = 2;
        await waitBtn('next');
        for (const sg of BT.before) if (JSON.stringify(sg) !== JSON.stringify(BT.after[sg.id])) CHG.add(sg.id);
        BT = null; render();
      }
    },
    async dice(phase, who, label, r) {
      const inB = BT && BT.kind === 'battle';
      if (phase === 'pre') {
        if (!inB) await drain();
        // AI のサイも窓を出して、人が押してから振る（ユーザーの指示 2026-12-17：速すぎて見えない）/ AI dice are shown too
        if (!inB) { if (who !== me() && TEST) return; BT = { kind: 'dice', dice: [] }; }
        const d = { label, who, r: null, rolling: false };
        BT.dice.push(d);
        // ［サイを振る］は1回の戦闘で1回だけ。相手のサイは押さずに一緒に振る（ユーザーの指示 2026-12-17）/ one Roll press per battle
        const first = !inB || !BT.dice.some(x => x !== d);
        if (first && (who === me() || !TEST)) await waitBtn('roll');
        d.rolling = true; render(); await sleep(animMs()); d.rolling = false;
        return;
      }
      if (!inB && !BT) BT = { kind: 'dice', dice: [{ label, who, r: null }] };
      const d = BT.dice[BT.dice.length - 1]; d.r = r; render();
      if (!inB) { await waitBtn('next'); BT = null; render(); }
    },
    // 行動の前の知らせ：何をどこへするかを矢印で見せ、［次へ］まで待つ（ユーザーの指示 2026-12-17）/ announce an action with its arrow before it runs
    async preAct(g, seat, a, vb) {
      if (!enabled()) return;
      await drain();
      const num = x => (typeof x === 'number' ? x : null);
      let kind = 'act', ga = null, t = null, src = null, k = 'ban';
      const fnSrc = key => { const fg = E.ownsFn(g, seat, key); return fg ? ['g', fg.id] : ['h', seat]; };
      switch (a.type) {
        case 'attack': case 'armor': kind = 'fight'; ga = a.gid; t = num(a.tgt); break;
        case 'aa': kind = 'fight'; ga = a.gid != null ? a.gid : (a.gids || [])[0]; t = num(a.tgt); if (ga == null || t == null) kind = 'act'; break;
        case 'cut': kind = 'cut'; ga = a.gid; t = num(a.tgt); break;
        case 'air': kind = 'spec'; t = a.tgt; src = fnSrc('airfield'); break;
        case 'police': kind = 'spec'; t = a.tgt; src = fnSrc('policia'); break;
        case 'demolish': case 'assassin': kind = 'spec'; t = a.tgt; src = ['h', seat]; break;
        case 'tv': { kind = 'spec'; const tg = a.cid != null ? E.groupOf(g, a.cid) : null; t = tg ? tg.id : null; src = fnSrc('tv'); break; }
        case 'withdraw': kind = 'wd'; ga = a.gid; break;
        case 'recon': kind = 'recon'; ga = (E.groupsOf(g, seat)[0] || {}).id; src = ['h', a.target]; break;
        case 'draw': k = 'draw'; break;
        case 'barracks': case 'port': k = 'take'; break;
        default: if (a.gid != null) { kind = 'dp'; ga = a.gid; } else if (a.type === 'deploy') kind = 'dp';
      }
      let tx = { ja: vb.ja, en: vb.en };
      if (a.type === 'draw') tx = { ja: 'カードを引く', en: 'draw cards' };
      const who = seat === me() ? { ja: 'あなた', en: 'You' } : { ja: `プレイヤー${seat}`, en: `Player ${seat}` };
      const b = { k, kind, a: ga, t, ts: t != null ? gidSeat[t] : null, seat, src, sum: true, minor: false, pre: true,
        txt: { ja: `${who.ja}：${tx.ja}（これから行います）`, en: `${who.en}: ${tx.en} (about to do this)` } };
      banQ.push(b); await drain();
    },
    async change(d) {
      await drain();
      BT = { kind: 'change', line: d.line, before: d.before, after: d.after, handOut: d.handOut, handIn: d.handIn, stage: 1 };
      render(); await sleep(TEST ? 0 : 900); BT.stage = 2;
      await waitBtn('next');
      for (const id of d.changed) CHG.add(id);
      BT = null; render();
    },
  };
  Object.assign(io, io2);
  if (TEST) window.__dbg = { get G() { return G; }, get BAN() { return BAN; }, get pick() { return pick; }, io, E }; // 試験のときだけ / tests only
  const dieH = d => `<span class="dieb"><span class="die${d.rolling ? ' roll' : ''}">${d.r != null ? d.r : '?'}</span><small>${esc(B(d.label))}${d.who != null ? T('：', ': ') + esc(owner(d.who)) : ''}</small></span>`;
  // グループのカードを並べる（除去したものに×）/ a group's cards, removed ones struck out
  function rowG(sg, removed) {
    if (!sg) return `<div class="small">${T('（グループはなくなりました）', '(the group is gone)')}</div>`;
    return `<div class="bg"><div class="small"><b>G${sg.id}</b> ${esc(owner(sg.seat))}${T('・', ', ')}${FJ(sg.fac)}</div>${sg.cards.map(c => `<span class="bcd${removed && removed.includes(c) ? ' gone' : ''}">${cardH(c, { zone: 'x', fac: ['unit', 'leader'].includes(CARDS[c].k) ? sg.fac : null })}${removed && removed.includes(c) ? `<b class="x">✕</b><i>${T('除去', 'Removed')}</i>` : ''}</span>`).join('')}</div>`;
  }
  function diffLine(a, b) {
    if (!a) return '';
    if (!b) return T(`G${a.id}：${a.cards.length}枚 → なくなった`, `G${a.id}: ${a.cards.length} cards → gone`);
    const parts = [];
    if (a.cards.length !== b.cards.length || strOf(a) !== strOf(b)) parts.push(T(`${a.cards.length}枚 → ${b.cards.length}枚、戦力合計 ${strOf(a)} → ${strOf(b)}`, `${a.cards.length} cards → ${b.cards.length}, total strength ${strOf(a)} → ${strOf(b)}`));
    const ldA = a.cards.find(c => CARDS[c].k === 'leader'), ldB = b.cards.find(c => CARDS[c].k === 'leader');
    if (ldA != null && ldB == null) parts.push(T('リーダーを失った', 'lost its leader'));
    if (a.seat !== b.seat) parts.push(a.cx != null ? T(`コンプレックスが${owner(b.seat)}に移った`, `the Complex passed to ${owner(b.seat)}`) : T(`持ち主が${owner(b.seat)}に`, `now owned by ${owner(b.seat)}`));
    if (a.fac !== b.fac) parts.push(T(`${FJ(a.fac)} → ${FJ(b.fac)}`, `${FJ(a.fac)} → ${FJ(b.fac)}`));
    if (a.dmg !== b.dmg) parts.push(T(`破損 ${a.dmg} → ${b.dmg}`, `damage ${a.dmg} → ${b.dmg}`));
    if (a.iso !== b.iso) parts.push(T(`孤立 ${a.iso} → ${b.iso}`, `isolation ${a.iso} → ${b.iso}`));
    return parts.length ? `G${a.id}${T('：', ': ')}` + parts.join(T('、', '; ')) : T(`G${a.id}：変化なし`, `G${a.id}: no change`);
  }
  // 1行：強さを並べて、サイの前の合計 / one line: strengths, then the total before the die
  function calcSide(side) {
    const c = BT.calc; if (!c) return '';
    const sg = n => (n >= 0 ? '+' + n : '−' + (-n));
    let parts, extra = [], tot;
    if (side === 'att') {
      parts = c.A.units.map(u => u.s * (c.dblA.includes(u.cid) ? 2 : 1));
      if (c.A.mod) extra.push(sg(c.A.mod)); if (c.A.iso) extra.push('−' + c.A.iso);
      tot = c.aS + c.A.mod - c.A.iso;
    } else {
      parts = c.Dd.un ? [10] : c.dUnits.map(u => u.s * (c.dblD.includes(u.cid) ? 2 : 1));
      if (!c.Dd.un) { if (c.Dd.mod) extra.push(sg(c.Dd.mod)); if (c.Dd.df) extra.push('+DF' + c.Dd.df); if (c.Dd.iso) extra.push('−' + c.Dd.iso); }
      tot = c.Dd.un ? c.dS : c.dS + c.Dd.mod + c.Dd.df - c.Dd.iso;
    }
    return `<b>${parts.join('・')}${extra.length ? ' ' + extra.join(' ') : ''} ＝${tot}</b>`;
  }

  function renderBattle() {
    const box = $('battle');
    if ($('ask').parentNode !== document.body) document.body.appendChild($('ask'));
    if (!BT) { box.classList.remove('show'); box.innerHTML = ''; if ($('ask').parentNode !== document.body) document.body.appendChild($('ask')); return; }
    let h = '';
    if (BT.kind === 'battle') {
      const A = BT.A, Dd = BT.Dd, ag = A.gids.map(id => 'G' + id).join('・');
      const tgt = Dd.un ? T('国連の介入', 'the U.N. Intervention') : `${ownerP(Dd.seat)} G${Dd.gid}`;
      h += `<h2>${A.seat === me() ? T(`あなたの ${ag} が ${tgt} を攻撃${BT.end ? 'しました' : 'します'}`, `Your ${ag} attacks ${tgt}`) : T(`プレイヤー${A.seat} の ${BT.armor ? '機甲部隊 ' : ''}${ag} が ${tgt} を攻撃してきました`, `Player ${A.seat}'s ${BT.armor ? 'Armor Column ' : ''}${ag} attacks ${tgt}`)}</h2>`;
      const rm = BT.stage >= 1 && BT.end ? BT.end.removed || [] : null;
      h += `<div class="small">${T('戦闘の前', 'BEFORE')}</div><div class="brow"><div class="bcol">${BT.before.filter(x => BT.ids.includes(x.id)).map(x => rowG(x, rm)).join('')}<div class="calc">${calcSide('att')}</div></div>
        <div class="bcol">${BT.before.filter(x => x.id === BT.dg).map(x => rowG(x, rm)).join('')}<div class="calc">${calcSide('def')}</div></div></div>`;
      const dieB = d => { const en = d.label && d.label.en; const lab = en === 'Attacker die' ? T('攻撃', 'Attack') : en === 'Defender die' ? T('防御', 'Defence') : B(d.label); return `<span class="dieb"><small>${esc(lab)}</small><span class="die${d.rolling ? ' roll' : ''}">${d.r != null ? d.r : '?'}</span></span>`; };
      if (BT.dice.length) h += `<div class="drow">${BT.dice.map(dieB).join('')}</div>`;
      const R = BT.result;
      if (R) {
        h += `<p class="btot">${R.av} ${T('対', 'vs')} ${R.dv}</p>`;
        const need = Math.abs(R.diff);
        // 損失が決まったら、取り除かれたものを過去形ではっきり / once losses are decided, say plainly what was removed
        let t = R.diff === 0 ? T('引き分け：取り除かれたものはありません。', 'A tie: nothing was removed.') : (R.diff > 0 ? T(`攻撃側の勝ち（差${need}）。`, `The attacker wins (by ${need}). `) : T(`防御側の勝ち（差${need}）。`, `The defender wins (by ${need}). `));
        if (R.diff !== 0) {
          const lf = R.diff > 0 ? Dd.fac : A.fac, who = R.loserSeat === me() ? T('あなたの', 'your') : T(`プレイヤー${R.loserSeat} の`, `Player ${R.loserSeat}'s`);
          if (Dd.un && R.diff > 0) t += BT.end ? T('国連の介入カードが取り除かれました。', 'The U.N. Intervention card was removed.') : '';
          else if (BT.end) { const rm = BT.end.removed || []; t += rm.length ? T(`${who} ${rm.map(c => E.cname(c, 'ja', lf)).join('・')} が取り除かれました。`, `${who} ${rm.map(c => E.cname(c, 'en', lf)).join(', ')} ${rm.length > 1 ? 'were' : 'was'} removed.`) : T('取り除かれたものはありません。', 'Nothing was removed.'); }
          else if (R.loserSeat === me()) t += T(`あなたが取り除くユニットを選んでください（合計${need}以上）`, `Choose the units you remove (total ${need} or more)`);
        }
        h += `<p class="bres">${esc(t)}</p>`;
      }
      // 戦闘の前に退却したときは、そう書く（サイは振らない）（ユーザーの指示 2026-12-17）/ retreat before the battle: say so
      if (!R && BT.end && BT.end.retreat) h += `<p class="bres">${T(`${BT.dg != null ? `G${BT.dg}` : '防御側'} は密告者のカードで、戦闘の前に退却しました。カードは手札に戻りました。戦闘はなく、サイも振りません。`, `G${BT.dg} retreated before the battle (Informer). Its cards went back to the hand. No battle, no dice.`)}</p>`;
      if (BT.cardPlay) { const cp = BT.cardPlay; h += `<div class="cardplay"><p class="bres">${esc(cp.seat === me() ? T('あなたが', 'You played') : T(`プレイヤー${cp.seat}が`, `Player ${cp.seat} played`))}「${esc(E.cname(cp.card, LANG))}」${T('を使いました', '')}</p><div class="cpimg">${cardH(cp.card, { zone: 'x' })}</div><p>${esc(B(cp.label))}</p></div>`; }
      h += `<div id="btAsk"></div>`;
      // 「戦闘の後」は出さない（上と同じものが重なるため。ユーザーの指示 2026-12-17）/ no AFTER rows
    } else if (BT.kind === 'dice') {
      h += `<h2>${T('サイ', 'Die roll')}</h2><div class="drow">${BT.dice.map(dieH).join('')}</div>`;
    } else if (BT.kind === 'change') {
      const gone = [].concat(...BT.before.map(x => x.cards.filter(c => !(BT.after[x.id] && BT.after[x.id].cards.includes(c)))));
      h += `<h2>${T('あなたのカード・グループが変わりました', 'Your cards or groups changed')}</h2>${BT.line ? `<p>${esc(BT.line[LANG])}</p>` : ''}`;
      if (BT.before.length) h += `<div class="small">${T('前', 'BEFORE')}</div><div class="brow"><div class="bcol">${BT.before.map(x => rowG(x, gone)).join('')}</div>${BT.stage === 2 ? `<div class="bcol"><div class="small">${T('後', 'AFTER')}</div>${BT.before.map(x => rowG(BT.after[x.id], null)).join('')}</div>` : ''}</div>`;
      if (BT.handOut.length) h += `<p>${T('手札から出ていったカード：', 'Cards that left your hand: ')}${BT.handOut.map(c => cardH(c, { zone: 'x' })).join('')}</p>`;
      if (BT.handIn.length) h += `<p>${T('手札に入ったカード：', 'Cards that entered your hand: ')}${BT.handIn.map(c => cardH(c, { zone: 'x' })).join('')}</p>`;
      if (BT.stage === 2) h += `<div class="bdiff">${BT.before.map(x => `<div>${esc(diffLine(x, BT.after[x.id]))}</div>`).join('')}</div>`;
    }
    if (BT.wait) h += `<p>${BT.wait.key === 'roll' ? `<button class="main" id="btRoll">${T('サイを振る', 'Roll')}</button>` : `<button class="main" id="btNext">${T('次へ', 'Next')}</button>`}</p>`;
    box.innerHTML = h; box.classList.add('show');
    // 判断（カード・損失など）はこの窓の中で / decisions are asked inside this window
    if (BT.kind === 'battle' && $('btAsk')) { $('btAsk').appendChild($('ask')); }
    else if ($('ask').parentNode !== document.body) document.body.appendChild($('ask'));
    const go = () => { const w = BT && BT.wait; if (w) { BT.wait = null; w.res(); } };
    if ($('btRoll')) $('btRoll').onclick = go;
    if ($('btNext')) $('btNext').onclick = go;
  }
  // 次にクリックするまで、変わったグループを目立たせる / keep changed groups highlighted until the next click
  document.addEventListener('mouseover', ev => {
    const m = ev.target.closest && ev.target.closest('[data-talk]'); if (!m || !G) return;
    const x = +m.dataset.talk; talkSeen[x] = talkSig(x); m.classList.remove('fresh');
  });
  document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#logSide')) return; if ((CHG.size || (ARW && ARW.length)) && !BAN && !ev.target.closest('#battle') && !ev.target.closest('#banner')) { CHG.clear(); ARW = null; setTimeout(render, 0); } });
  async function startGame(g) {
    G = g; SNAP = JSON.stringify(G); for (const k in talkSeen) delete talkSeen[k]; initHide = null;
    $('setup').classList.add('hidden'); $('app').classList.remove('hidden');
    renderLogAll(); render();
    try {
      await E.run(G, io);
      localStorage.removeItem(SAVE_KEY);
      render();
      if (TEST) finishTest();
    } catch (e) {
      console.error(e);
      window.__err = (window.__err || '') + (e && e.stack || e) + '\n';
      $('panel').innerHTML = `<div class="warn">${T('エラーが起きました：', 'An error occurred: ')}${esc(e && e.message || e)}</div>`;
      if (TEST) finishTest();
    }
  }
  function finish(v) { window.__asks = (window.__asks || 0) + 1; const p = pending; pending = null; plan = null; clearSel(); if (p) p.res(v); render(); }

  // ---------- 記録 / log ----------
  // 手番ごとのまとまり：見出し・①②の短い行・「くわしく」の中にすべての行 / one block per turn: header, ①② lines, details
  const visible = e => e.priv == null || e.priv === me();
  let LB = null; const openDet = new Set();
  function blockHtml(B) {
    const head = B.head ? (B.head.h ? B.head.h[LANG] : B.head[LANG]) : T('準備', 'Setup');
    return `<div class="bh">${esc(head)}</div>${B.sums.map(e => `<div class="bs">${esc(e[LANG])}</div>`).join('')}` +
      // くわしい行もたたまずに全部出す（ユーザーの指示 2026-12-17）/ details are always shown, never folded
      (B.det.length ? `<div class="det">${B.det.map(e => `<div>${esc(e[LANG])}</div>`).join('')}</div>` : '');
  }
  function renderLogAll() {
    const el = $('log');
    LB = { list: E.logBlocks(G, me()) }; LB.map = new Map(LB.list.map(B => [B.key, B]));
    el.innerHTML = LB.list.map(B => `<div class="blk" data-k="${B.key}">${blockHtml(B)}</div>`).join('');
    el.scrollTop = el.scrollHeight;
  }
  function appendLog(e) {
    if (!visible(e) || !LB) return;
    const el = $('log'), atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
    const k = e.b != null ? 'b' + e.b : 't' + e.t;
    let B = LB.map.get(k), div;
    if (!B) { B = { key: k, head: null, sums: [], det: [] }; LB.map.set(k, B); LB.list.push(B); el.insertAdjacentHTML('beforeend', `<div class="blk" data-k="${k}"></div>`); }
    if (E.hasCls(e, 'hd') && !B.head) B.head = e; else if (E.hasCls(e, 'sum') || E.hasCls(e, 'x')) B.sums.push(e); else B.det.push(e);
    div = el.querySelector(`.blk[data-k="${k}"]`);
    if (div) div.innerHTML = blockHtml(B);
    if (atEnd) el.scrollTop = el.scrollHeight;
  }
  $('log').addEventListener('toggle', ev => { const d = ev.target; if (d.dataset && d.dataset.dk) { if (d.open) openDet.add(d.dataset.dk); else openDet.delete(d.dataset.dk); } }, true);
  // 記録を隠す・出す / collapse the log
  function setLogOff(off) { $('app').classList.toggle('logoff', off); localStorage.setItem(LOGOFF_KEY, off ? '1' : '0'); applyLang(); }
  $('logTab').onclick = () => { setLogOff(!$('app').classList.contains('logoff')); if (G) render(); };
  if (localStorage.getItem(LOGOFF_KEY) !== '0') $('app').classList.add('logoff'); // 記録は最初たたんでおく / the log starts folded
  // 記録を保存（見てよい行だけ）/ save the log (only lines you may see)
  function logTextNow() { return E.logText(G, me(), LANG); }
  window.__logText = () => (G ? logTextNow() : '');
  $('btnLogSave').onclick = () => {
    if (!G) { alert(T('まだ記録がありません。', 'No log yet.')); return; }
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([logTextNow()], { type: 'text/plain;charset=utf-8' }));
    a.download = LANG === 'ja' ? `ゲリラ_記録_${stamp}.txt` : `guerilla_log_${stamp}.txt`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  // ---------- 表示 / render ----------
  function render() {
    requestAnimationFrame(fitBtns);
    if (G) for (const g of G.groups) gidSeat[g.id] = g.seat; // 矢印用：グループの持ち主を覚えておく / remember owners for arrows
    if (!G) return;
    renderStatus(); renderCommon(); renderTable(); renderHand(); renderNext(); renderPanel(); renderAsk(); renderAssist(); renderBattle(); renderBanner();
    $('btnUndo').disabled = !(UNDO.length && humanResolve && !busy && !pending);
    for (const id of ['battle', 'ask']) { const b = $(id); if (b && b.classList.contains('show') && b.parentElement === document.body) placeOverRight(b); }
  }
  // ---------- サポートの板（見えている情報だけ）/ Support panel (public information only) ----------
  const ASSIST_KEY = 'guerilla-ai-assist';
  let assistKey = null;
  $('assist').open = localStorage.getItem(ASSIST_KEY) === '1';
  $('assist').addEventListener('toggle', () => { localStorage.setItem(ASSIST_KEY, $('assist').open ? '1' : '0'); assistKey = null; applyLang(); renderAssist(); });
  // おすすめの手のボタン：押すとその手を実行する（ユーザーの指示 2026-12-17）/ suggestion buttons run the move
  $('assistBody').addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-sug]'); if (!b || !G) return;
    const a = JSON.parse(b.dataset.sug);
    if (G.stage === 'initdeploy' && plan) { plan.push({ fac: a.fac, cards: a.cards }); plan.__err = null; sel.hand.clear(); render(); return; }
    if (busy || !humanResolve) return;
    clearSel(); pick = null;
    if (a.type === 'trade') { openTrade(null); return; } // 交渉は交渉の窓を開く / trade opens the trade window
    doAct(a);
  });
  $('assistBody').addEventListener('toggle', ev => { if (ev.target.id === 'assistMore') moreOpen = ev.target.open; }, true);
  function renderAssist() {
    const s = me(), box = $('assist');
    box.classList.toggle('hidden', !G || s == null);
    if (!G || s == null || !box.open) return;
    try {
      const key = LANG + JSON.stringify(GUASSIST.publicView(G, s)) + JSON.stringify([G.bub || {}, G.req || {}]);
      if (key === assistKey) return;
      assistKey = key;
      const P = GUASSIST.htmlParts(G, s, LANG);
      $('assistBody').innerHTML = typeof P === 'string' ? P : P.main + loyBoxH() + wantBoxH();
    } catch (e) {
      console.error(e);
      window.__assistErr = (window.__assistErr || '') + (e && e.stack || e) + '\n';
      $('assistBody').innerHTML = `<div class="warn">${T('サポートの計算でエラー：', 'Support panel error: ')}${esc(e && e.message || e)}</div>`;
    }
  }
  // 点が変わったら少しの間「+3」を出す / briefly show "+3" when points change
  let lastPts = null; const PFX = new Map();
  function notePts() {
    const now = { G: G.fs.G, R: G.fs.R }; for (const x of G.seats) now['s' + x] = G.P[x].score;
    if (lastPts) for (const k of Object.keys(now)) if (now[k] !== lastPts[k]) { PFX.set(k, { d: now[k] - lastPts[k], until: Date.now() + 5000 }); setTimeout(() => G && render(), 5100); }
    lastPts = now;
    for (const [k, v] of PFX) if (v.until < Date.now()) PFX.delete(k);
  }
  // 動き（落ちてくる）は最初の1回だけ。描き直しのたびに動き直さない / animate only on the first draw
  const pfx = k => { const v = PFX.get(k); if (!v) return ''; const cls = v.shown ? 'pfx still' : 'pfx'; v.shown = true; return `<span class="${cls}">${v.d > 0 ? '+' : ''}${v.d}</span>`; };
  function renderStatus() {
    notePts();
    const s = me(), T0 = G.turn;
    let ph = '';
    if (T0) ph = `${T('残りアクション', 'Actions left')} <b>${E.actionsLeft(G)}</b>`;
    const cur = T0 ? (T0.seat === s ? T('あなたの手番', 'Your turn') : T(`プレイヤー${T0.seat}の手番`, `Player ${T0.seat}'s turn`)) : G.stage === 'initdeploy' ? T('最初の配備', 'Initial deployment') : G.over ? T('終了', 'Game over') : '';
    // あなたの忠誠は右の列、手札のすぐ上 / your loyalty sits in the right column, just above the hand
    $('myLoy').innerHTML = s != null && G.P[s] ? `<span>${T('あなたの忠誠', 'Your loyalty')}：<b class="${G.P[s].loy === 'M' ? 'merc' : facCls(G.P[s].loy)}">${FJ(G.P[s].loy)}</b></span>` : '';
    $('myLoy').classList.toggle('hidden', !(s != null && G.P[s]));
    $('status').innerHTML = `
      <span class="big">${T(`第${G.round}ラウンド`, `Round ${G.round}`)} · ${T(`第${G.turnNo}手番`, `Turn ${G.turnNo}`)}</span>
      <span id="deckEl">${T('山札', 'Deck')} ${G.deck.length}${G.n >= 5 && !G.opts.oneDeck ? T(`（${G.deckPass}回目）`, ` (pass ${G.deckPass})`) : ''}</span>
      <span id="discEl">${T('捨札', 'Discard')} ${G.discard.length}${G.discard.length ? (c => T(`（いちばん上：<a class="dtop" data-cid="${c}" data-dzoom="${c}">${esc(E.cname(c, 'ja'))}</a>）`, ` (top: <a class="dtop" data-cid="${c}" data-dzoom="${c}">${esc(E.cname(c, 'en'))}</a>)`))(G.discard[G.discard.length - 1]) : ''}</span>
      ${commonTxt()}
      <span class="gov">${T('政府軍', 'Government')} <b>${G.fs.G}</b>${pfx('G')}</span> <span class="reb">${T('反政府軍', 'Rebels')} <b>${G.fs.R}</b>${pfx('R')}</span>`;
  }
  // 場のもの（脇に置いた・悪天候・国連・残虐行為・サドンデス）は上の行に短い文字で / table items as short text in the status line
  function commonTxt() {
    const h = [];
    if (G.aside.length) h.push(`<span>${T('脇に置いた', 'Set aside')} ${G.aside.length}</span>`);
    if (G.weather) h.push(`<span><a class="dtop" data-cid="${G.weather.card}" data-dzoom="${G.weather.card}">${T('悪天候', 'Bad Weather')}</a>${T(`（プレイヤー${G.weather.seat}）`, ` (Player ${G.weather.seat})`)}</span>`);
    if (G.un) h.push(`<span class="untxt${sel.un ? ' on' : ''}" data-un="1" data-cid="${G.un.card}" style="cursor:pointer" title="${esc(T('クリックで選ぶ・Shift＋クリックで拡大', 'Click to select, Shift+click to enlarge'))}">${T(`国連：プレイヤー${G.un.seat}を保護`, `U.N.: protects Player ${G.un.seat}`)}</span>`);
    if (G.atrocity) h.push(`<span>${T('残虐行為あり', 'Atrocity committed')}</span>`);
    if (G.sudden) h.push(`<span>${T(`サドンデス：${E.SD[G.sudden.idx]}以上で終了`, `Sudden death: ends on ${E.SD[G.sudden.idx]}+`)}</span>`);
    return h.join(' ');
  }
  function renderCommon() {}

  // グループは重ねて表示（一番上はコンプレックスかリーダー）。上に1行で数値 / groups as a stack, one-line summary above
  const OFS = 16; // 下のカードが見える幅（クリックできる）/ visible, clickable sliver of each lower card
  // グループの1行は合計だけ。内訳（指揮・修正・戦力・DF・得点・横向き）はマウスを置いたときに出す
  // group line shows only the total; the breakdown is in the hover title
  function gParts(g) {
    const sg = n => (n >= 0 ? '+' + n : String(n)), sep = T('・', '·');
    const vis = [`G${g.id}`, T(FJ(g.fac), { G: 'Gov', R: 'Rebel' }[g.fac] || FJ(g.fac))], hid = [];
    let total = 0;
    if (g.cx != null) {
      const c = CARDS[g.cx];
      if (c.df) hid.push(`DF${c.df}`);
      if (c.vp) hid.push(T(`得点${c.vp}`, `VP${c.vp}`));
    }
    if (g.armor) { total = 8; hid.push(T('機甲部隊 8', 'Armor 8')); }
    else {
      if (g.ld != null) hid.push(T(`指揮${E.cmdOf(g)} ${sg(E.modOf(g))}`, `cmd${E.cmdOf(g)} ${sg(E.modOf(g))}`));
      const sw = E.sideways(g), ss = g.u.filter(u => !sw.includes(u)).map(u => E.str(u, g.fac));
      const tot = ss.reduce((x, y) => x + y, 0), df = g.cx != null ? CARDS[g.cx].df : 0, md = g.ld != null && ss.length ? E.modOf(g) : 0;
      total = tot + md + df;
      if (ss.length) hid.push(T(`戦力${ss.join(sep)}`, `str ${ss.join(sep)}`));
      if (sw.length) hid.push(T(`横向き ${sw.map(u => E.str(u, g.fac)).join(sep)}`, `sideways ${sw.map(u => E.str(u, g.fac)).join(sep)}`));
    }
    vis.push(String(total));
    if (g.dmg) vis.push(T(`破損${g.dmg}`, `dmg${g.dmg}`));
    if (g.iso) vis.push(T(`孤立${g.iso.letter} −${g.iso.lvl}`, `isolated ${g.iso.letter} −${g.iso.lvl}`));
    if (g.att) vis.push(T('攻撃済み', 'attacked'));
    if (g.cut != null) vis.push(T(`遮断→G${g.cut}`, `cutting → G${g.cut}`));
    return { line: vis.join(' '), tip: hid.join(' ') };
  }
  const gLine = g => gParts(g).line;
  function groupH(g) {
    const mine = g.seat === me();
    const sw = E.sideways(g);
    const selM = c => mine && sel.mine.has(c), selT = sel.tgt === g.id;
    const nw = c => NEWC.get(c) === 'new', cp = c => NEWC.get(c) === 'cap';
    const anyN = E.cardsOf(g).some(nw), anyC = E.cardsOf(g).some(cp);
    // 下から上へ：ユニット（指揮下）→リーダー→コンプレックス / bottom to top: units → leader → Complex
    const stack = [];
    for (const u of g.u.filter(x => !sw.includes(x)).slice().reverse()) stack.push(cardH(u, { zone: 'grp', gid: g.id, fac: g.fac, nw: nw(u), sel: selM(u), selT: selT && sel.tunit === u, badge: CARDS[u].k === 'unit' ? String(E.str(u, g.fac)) : '8' }));
    if (g.ld != null) stack.push(cardH(g.ld, { zone: 'grp', gid: g.id, fac: g.fac, nw: nw(g.ld), sel: selM(g.ld) }));
    if (g.cx != null) stack.push(cardH(g.cx, { zone: 'grp', gid: g.id, nw: nw(g.cx), cp: cp(g.cx), sel: selM(g.cx), rc: g.fac === 'R', mk: g.dmg ? M.dmg(Math.min(7, g.dmg)) : null, mk2: g.iso && g.iso.lvl ? M.iso(Math.min(7, g.iso.lvl)) : null }));
    const W = 62 + OFS * Math.max(0, stack.length - 1);
    const st = `<span class="stack" style="width:${W}px;height:97px">${stack.map((h, i) => h.replace('<span class="card', `<span style="left:${i * OFS}px;z-index:${i + 1}" class="card`)).join('')}</span>`;
    const side = sw.map(u => cardH(u, { zone: 'grp', gid: g.id, fac: g.fac, side: true, nw: nw(u), sel: selM(u), selT: selT && sel.tunit === u, badge: String(E.str(u, g.fac)) })).join('');
    const hl = (BAN && (BAN.a === g.id || (BAN.hl && BAN.hl.includes(g.id))) ? ' actA' : '') + (BAN && BAN.t === g.id ? ' actT' : '') + (CHG.has(g.id) ? ' chg' : '') + (BT && BT.kind === 'battle' && (BT.ids.includes(g.id) || BT.dg === g.id) ? ' inb' : '');
    return `<div data-grp="${g.id}" class="grp ${g.fac}${selT ? ' selT' : ''}${mine && cardsSelIn(g) ? ' selM' : ''}${hl}">${anyN ? `<span class="chgtag nw">${T('新', 'New')}</span>` : anyC || CHG.has(g.id) ? `<span class="chgtag">${T('変化', 'Changed')}</span>` : ''}<div class="ghead gline" data-ghead="${g.id}" title="${esc(gParts(g).tip)}">${esc(gLine(g))}</div><div class="gcards">${st}${side}</div></div>`;
  }
  // 席の小さな1行：表明｜見積もりの円｜欲しい｜頼み / one small seat line: declaration | estimate pie | wants | requests
  const DTIP = () => T('表明（独自ルール。ルールブックにはありません）：うそでもよく、いつでもアクションなしで変えられます。変えると全員に知らされます。', 'Declaration (house rule, not in the rulebook): may be a lie, can be changed any time at no action cost; every change is announced to all.');
  const dName = v => (v === 'G' || v === 'R' || v === 'M') ? FJ(v) : T('なし', 'none');
  const pctTxt = p => T(`政府 ${p.G}％・反政府 ${p.R}％・傭兵 ${p.M}％`, `Gov ${p.G}% · Rebel ${p.R}% · Merc ${p.M}%`);
  // 忠誠の見積もり（公開の情報だけ。ずるでも本当の忠誠は使わない）を小さな円で / loyalty estimate (public info only) as a small pie
  // 見積もりの色の段（明るい色、段の間に細い暗い線）/ estimate colour stops: bright colours with a thin dark line between segments
  function estStops(a, b, w) {
    const seg = [['var(--estG)', 0, a], ['var(--estR)', a, b], ['var(--estM)', b, 100]].filter(x => x[2] > x[1]);
    return seg.map(([c, f, t], i) => `${i ? `#222 ${f}% calc(${f}% + ${w}), ${c} calc(${f}% + ${w})` : `${c} ${f}%`} ${t}%`).join(', ');
  }
  function pieH(s, s0) {
    if (!window.GUAI || !GUAI.pct) return '';
    const p = GUAI.pct(G, s), a = p.G, b = p.G + p.R;
    const tt = (s === s0 ? T('他の人から見たあなた（予想）：', 'How others likely see you (estimate): ') : T('忠誠の予想：', 'Loyalty estimate: ')) + pctTxt(p) + T('（クリックで内訳）', ' (click for the breakdown)');
    return `<span class="pie" data-est="${s}" title="${esc(tt)}" style="background:linear-gradient(to right, ${estStops(a, b, '1px')})"></span>`;
  }
  // サポートの板の円グラフ（前の席の円と同じ描き方）/ pie charts in the Support panel (same drawing as the former seat pie)
  function pieRound(s, s0) {
    const p = GUAI.pct(G, s), a = p.G, b = p.G + p.R;
    const tt = (s === s0 ? T('他の人から見たあなた（予想）：', 'How others likely see you (estimate): ') : T('忠誠の予想：', 'Loyalty estimate: ')) + pctTxt(p) + T('（クリックで内訳）', ' (click for the breakdown)');
    return `<span class="piec" data-est="${s}" title="${esc(tt)}" style="background:conic-gradient(${estStops(a, b, '1%')})"></span>`;
  }
  // みんなの要望（欲しい・頼み）の表 / everyone's wants & requests table
  function wantBoxH() {
    const s0 = me(), dash = '—';
    const rows = G.order.map(x => {
      const bw = G.opts.trade !== false ? ((G.bub || {})[x] || []) : [], rs = (G.req || {})[x] || [];
      return `<tr><th>${esc(x === s0 ? T(`${x}（あなた）`, `${x} (you)`) : String(x))}</th><td>${bw.length ? bw.map(k => `<span class="nw">${esc(E.wname(k, LANG))}</span>`).join(T('・', ', ')) : dash}</td><td>${rs.length ? rs.map(r => esc(E.reqText(G, r, LANG))).join('<br>') : dash}</td></tr>`;
    }).join('');
    return `<div class="acard wantbox"><h4>${T('みんなの要望', "Everyone's wants & requests")}</h4><table class="wanttbl"><thead><tr><th>${T('プレイヤー', 'Player')}</th><th>${T('欲しい', 'Wants')}</th><th>${T('頼み', 'Requests')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function loyBoxH() {
    if (!window.GUAI || !GUAI.pct) return '';
    const s0 = me(), xs = G.order.filter(x => x !== s0);
    return `<div class="acard loybox"><h4>${T('忠誠の予想', 'Loyalty estimate')}</h4><div class="piebox" style="grid-template-columns:repeat(${xs.length}, minmax(0, 1fr))">${xs.map(x => { const p = GUAI.pct(G, x), a = p.G, b = p.G + p.R;
      return `<div class="piei"><b>${x}</b><span class="piebar" data-est="${x}" title="${esc(T('忠誠の予想：', 'Loyalty estimate: ') + pctTxt(p))}" style="background:linear-gradient(to right, ${estStops(a, b, '1px')})"></span></div>`; }).join('')}</div></div>`;
  }

  function estDetH(s, s0) {
    const d = GUAI.tallyDetail(G, s), p = GUAI.pct(G, s);
    const sum = { G: 0, R: 0 }; d.forEach(x => sum[x.f] += x.p);
    return `<div class="pop estd small"><button class="px" data-est="${s}">×</button><b>${s === s0 ? T('他の人から見たあなた', 'How others likely see you') : T('忠誠の予想', 'Loyalty estimate')}</b><br>${pctTxt(p)}<br>` +
      (d.length ? `${T(`手がかり：政府 ${sum.G}・反政府 ${sum.R}`, `Clues: Gov ${sum.G} · Rebel ${sum.R}`)}<br>${d.map(x => `${x.t != null ? T(`第${x.t}手番 `, `turn ${x.t} `) : ''}${esc(x.what[LANG])} → ${FJ(x.f)} +${x.p}`).join('<br>')}` : T('まだ手がかりがありません。', 'No clues yet.')) + '</div>';
  }
  function seatInfo(s, s0) {
    const segs = [];
    const v = (G.decl || {})[s];
    if (v) segs.push(`<span title="${esc(DTIP())}">${T('表明：', 'Declared: ')}${esc(dName(v))}</span>`);
    return segs.join('<span class="bar">｜</span>');
  }
  // 欲しい・頼みは吹き出しの印に入れる。変わったら橙で跳ねる（一度ホバーするまで）/ wants & requests live in a speech-bubble mark; it bounces orange after a change until hovered once
  const talkSeen = {};
  function talkSig(s) { return JSON.stringify([(G.bub || {})[s] || [], (G.req || {})[s] || []]); }
  function talkH(s, s0) {
    if (!(s in talkSeen)) talkSeen[s] = talkSig(s); // 始め・ロードのときは橙にしない / not orange at start or load
    const segs = [];
    if (G.opts.trade !== false) {
      const bw = (G.bub || {})[s] || [];
      if (bw.length) segs.push(s === s0 ? `<div>${T('欲しい：', 'Want: ')}${esc(bw.map(k => E.wname(k, LANG)).join(T('・', ', ')))}</div>`
        : `<div class="bub" data-bub="${s}" title="${esc(T('クリックで、このプレイヤーに向けたトレードの申し出を作る', 'Click to make a trade offer aimed at this player'))}">${T('欲しい：', 'Want: ')}${esc(bw.map(k => E.wname(k, LANG)).join(T('・', ', ')))}</div>`);
    }
    const rs = (G.req || {})[s] || [];
    if (rs.length) segs.push(`<div title="${esc(T('頼みは公開で無料。守らなくてもかまいません。', 'Requests are public and free; nobody has to keep them.'))}">${T('頼み：', 'Asks: ')}${rs.map(r => esc(E.reqText(G, r, LANG))).join(T('／', ' / '))}</div>`);
    if (!segs.length) return '';
    const sig = talkSig(s), fresh = talkSeen[s] !== sig;
    return `<span class="talk${fresh ? ' fresh' : ''}" data-talk="${s}"><svg viewBox="0 0 20 18" width="18" height="16"><path d="M3 1h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-4 4v-4H3a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2z"/></svg><span class="talkbox">${segs.join('')}</span></span>`;
  }
  // 自分の席の［設定…］の小窓：欲しいもの・表明・頼み / the "Edit…" popup on your seat: wants, declaration, requests
  function edPopH(s) {
    const cur = (G.bub || {})[s] || [], v = (G.decl || {})[s], rs = (G.req || {})[s] || [];
    const mine = E.groupsOf(G, s), others = G.groups.filter(g => g.seat !== s);
    const opt = (k, n) => `<option value="${k}">${esc(n)}</option>`;
    const kinds = [opt('deployG', T('政府軍のグループを配置して', 'Deploy a Government group')), opt('deployR', T('反政府軍のグループを配置して', 'Deploy a Rebel group'))]
      .concat(mine.filter(g => g.cx == null).map(g => opt('reinforce:' + g.id, T(`G${g.id} を強くして`, `Reinforce G${g.id}`))))
      .concat(mine.filter(g => g.cx != null).map(g => opt('protect:' + g.id, T(`G${g.id}（${E.cname(g.cx, LANG)}）を守って`, `Protect G${g.id} (${E.cname(g.cx, LANG)})`))))
      .concat(others.map(g => opt('attack:' + g.id, T(`P${g.seat}の G${g.id} を攻撃して`, `Attack P${g.seat}'s G${g.id}`))));
    let h = `<div class="pop" id="edPop"><button class="px" id="edClose">×</button>`;
    h += `<div title="${esc(DTIP())}">${T('表明', 'Declare')} <select id="myDecl">${[['', T('なし', 'none')], ['G', FJ('G')], ['R', FJ('R')], ['M', FJ('M')]].map(([k, n]) => `<option value="${k}"${(v || '') === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
    if (G.opts.trade !== false) h += `<div>${T('欲しい（2つまで）', 'Want (up to 2)')}：${E.WANTS.map(w => `<label><input type="checkbox" data-bw="${w.k}"${cur.includes(w.k) ? ' checked' : ''}> ${esc(w[LANG])}</label>`).join('')}</div>`;
    h += `<div title="${esc(T('頼みは公開・無料・アクションなし。守らなくてもかまいません。', 'Requests are public, free, no action; not binding.'))}">${T('頼み（2つまで）', 'Requests (up to 2)')}：${rs.map((r, i) => `${esc(E.reqText(G, r, LANG))} <button data-reqdel="${i}" class="tiny">×</button>`).join(' ')}<br><select id="reqSel">${kinds.join('')}</select> <button id="reqAdd" class="tiny">${T('頼む', 'Post')}</button></div>`;
    return h + '</div>';
  }
  const cardsSelIn = g => E.cardsOf(g).some(c => sel.mine.has(c));
  function renderTable() {
    const s0 = me();
    $('table').innerHTML = G.order.map(s => {
      const p = G.P[s], cur = G.turn && G.turn.seat === s;
      const ht = [];
      if (s !== s0) ht.push(`<span data-hand="${s}">${T(`手札${p.hand.length}`, `Hand ${p.hand.length}`)}</span>`);
      ht.push(`<span class="${PFX.has('s' + s) ? 'sc hl' : 'sc'}">${T(`${p.score}点`, `${p.score} pts`)}${pfx('s' + s)}${G.opts.rounds > 1 ? T(`（計${p.total}）`, ` (total ${p.total})`) : ''}</span>`);
      const at = AMBT.get(s);
      const pie = pieH(s, s0); if (pie) ht.push(pie);
      if (p.amb || at) ht.push(`<span class="ambm${at ? ' hl' : ''}" title="${esc(T(`待伏せマーカー ${p.amb}`, `Ambush marker ${p.amb}`))}">${p.amb ? `<img src="images/${M.amb(Math.min(4, p.amb))}" alt="">` : ''}<b>${p.amb}</b>${at ? `<i>${at === 'up' ? '↑' : '↓'}</i>` : ''}</span>`);
      const nmT = G.dealer === s ? T('親', 'Dealer') : '';
      const gs = E.groupsOf(G, s).sort((a, b) => a.slot - b.slot);
      const info = seatInfo(s, s0);
      return `<div class="pl${cur ? ' cur' : ''}${s === s0 ? ' me' : ''}"><div class="sh"><b${nmT ? ` title="${esc(nmT)}"` : ''}>${esc(s === s0 ? T(`${s}（あなた）`, `${s} (you)`) : String(s))}</b> ${ht.join(' ')} ${talkH(s, s0)}${info ? ` <span class="si small">${info}</span>` : ''}${s === s0 ? ` <button id="seatEdit" class="tiny">${T('設定…', 'Edit…')}</button> <button id="autoTalk" class="tiny${autoOn() ? ' on' : ''}" aria-pressed="${autoOn()}" title="${esc(autoOn() ? T('おまかせ中：欲しい・頼みを AI と同じやり方で自動で書きます。押すと解除', 'Auto on: wants and requests are filled in the same way the AI does. Click to turn off') : T('押すと、欲しい・頼みを AI と同じやり方で自動で書きます', 'Click to fill wants and requests automatically, the same way the AI does'))}">${autoOn() ? T('おまかせ中', 'Auto: ON') : T('おまかせ', 'Auto')}</button>` : ''}</div>
        ${estOpen.has(s) ? estDetH(s, s0) : ''}${s === s0 && edOpen ? edPopH(s) : ''}
        <div class="groups">${initHide && initHide.has(s) ? `<span class="small">${T('（まだ配備していません）', '(Not deployed yet)')}</span>` : gs.length ? gs.map(groupH).join('') : `<span class="small">${T('グループなし', 'No groups')}</span>`}</div></div>`;
    }).join('');
  }
  function renderHand() {
    const s = me();
    if (s == null) { $('hand').innerHTML = `<b>${T('観戦中（AI だけの対局）', 'Watching (AI-only game)')}</b>`; return; }
    const used = new Set(plan ? plan.flatMap(x => x.cards) : []);
    const h = G.P[s].hand;
    $('hand').innerHTML = `<b>${T('あなたの手札', 'Your hand')} ${h.length}/${E.cap(G, s)}</b> <span class="small" id="zoomHint">${T('Shift＋クリックで拡大', 'Shift+click to enlarge')}</span> <button id="clrSel" class="tiny">${T('選択を解除', 'Clear selection')}</button>
      <div class="cards">${h.map(c => cardH(c, { zone: 'hand', size: 'h', sel: sel.hand.has(c), used: used.has(c), badge: G.forced[c] ? T(`兵舎：${FJ(G.forced[c])}`, `Barracks: ${G.forced[c]}`) : '' })).join('')}</div>`;
    if ($('clrSel')) $('clrSel').onclick = () => { clearSel(); render(); };
  }

  // ---------- カードの拡大（Shift＋クリック）/ enlarged card view (Shift+click) ----------
  // 見えているカード（data-cid を持つ要素）だけが対象。裏向きのカード・山札・AI の手札には data-cid がない。
  // Only visible cards (elements with data-cid). Face-down cards, the deck and AI hands carry no data-cid.
  let zoomAt = null;
  function zoomInfo(cid, fac, gid) {
    const c = CARDS[cid], j = LANG === 'ja', sg = n => (n >= 0 ? '+' + n : String(n));
    const rows = [];
    if (c.k === 'unit') {
      rows.push([T('政府軍の戦力（上半分）', 'Government strength (top half)'), c.s.G]);
      rows.push([T('反政府軍の戦力（下半分）', 'Rebel strength (bottom half)'), c.s.R]);
    } else if (c.k === 'leader') {
      rows.push([T('政府軍：指揮値／指揮修正', 'Government: command / modifier'), `${c.l.G.c} / ${sg(c.l.G.m)}`]);
      rows.push([T('反政府軍：指揮値／指揮修正', 'Rebel: command / modifier'), `${c.l.R.c} / ${sg(c.l.R.m)}`]);
    } else if (c.k === 'armor') rows.push([T('戦力（政府軍のみ）', 'Strength (Government only)'), 8]);
    else if (c.k === 'complex') { rows.push([T('勝利得点（VP）', 'Victory points (VP)'), c.vp]); rows.push([T('防御値（DF）', 'Defence factor (DF)'), c.df]); }
    let where = '';
    const g = gid != null ? E.grp(G, gid) : null;
    if (g && G) {
      where = T(`場：G${g.id}・プレイヤー${g.seat}・${FJ(g.fac)}`, `On the table: G${g.id}, Player ${g.seat}, ${FJ(g.fac)}`);
      if (c.k === 'unit') where += T(`（戦力 ${E.str(cid, g.fac)}）`, ` (strength ${E.str(cid, g.fac)})`);
      if (c.k === 'leader') where += T(`（指揮値 ${E.lcmd(cid, g.fac)}・修正 ${sg(E.lmod(cid, g.fac))}）`, ` (command ${E.lcmd(cid, g.fac)}, modifier ${sg(E.lmod(cid, g.fac))})`);
      if (c.k === 'complex' && g.dmg) where += T(`（破損 ${g.dmg}）`, ` (damage ${g.dmg})`);
    }
    const note = c.k === 'leader' ? `<p class="zs">${T('指揮値は、カードの上では緑の四角（政府軍）／茶の丸（反政府軍）の数で示されています。', 'On the card, the command value is shown as the number of green squares (Government) / brown circles (Rebel).')}</p>` : '';
    void j; void fac;
    return `<h2>${esc(c.n[LANG])}</h2>${where ? `<p class="zs">${esc(where)}</p>` : ''}${rows.length ? `<table>${rows.map(r => `<tr><th>${esc(r[0])}</th><td><b>${esc(r[1])}</b></td></tr>`).join('')}</table>` : ''}${note}<p>${esc(c.fx[LANG])}</p><p class="zs">${T('クリック・Esc・Shift＋クリックで閉じる', 'Click, Esc or Shift+click to close')}</p>`;
  }
  function showZoom(z) {
    zoomAt = z;
    const c = CARDS[z.cid], box = $('zoom');
    box.innerHTML = `<img src="images/${c.img}" alt="${esc(c.n[LANG])}" class="${z.rot ? 'r' : ''}"><div class="zt">${zoomInfo(z.cid, z.fac, z.gid)}</div>`;
    box.classList.add('show');
  }
  function hideZoom() { zoomAt = null; $('zoom').classList.remove('show'); $('zoom').innerHTML = ''; }
  document.addEventListener('click', ev => {
    if (zoomAt) { ev.preventDefault(); ev.stopImmediatePropagation(); hideZoom(); return; }
    const dz = ev.target.closest && ev.target.closest('[data-dzoom]');
    if (dz) { ev.preventDefault(); ev.stopImmediatePropagation(); showZoom({ cid: +dz.dataset.dzoom, gid: null, rot: false }); return; } // 捨札の名前：クリックでも拡大 / discard name: plain click zooms too
    if (!ev.shiftKey) return;
    const cd = ev.target.closest && ev.target.closest('[data-cid]');
    if (!cd) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    const sl = window.getSelection && window.getSelection(); if (sl) sl.removeAllRanges();
    const gid = cd.dataset.gid != null ? +cd.dataset.gid : null;
    showZoom({ cid: +cd.dataset.cid, gid, rot: cd.classList.contains('r') });
  }, true);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && zoomAt) hideZoom(); });

  // ---------- 選ぶ / selection ----------
  function clearSel() { sel.hand.clear(); sel.mine.clear(); sel.tgt = null; sel.tunit = null; sel.un = false; lastErr = null; }
  document.addEventListener('change', ev => {
    if (G && ev.target.id === 'myDecl') { E.setDecl(G, io, me(), ev.target.value || null); render(); }
  });
  document.addEventListener('click', ev => {
    if (!G) return;
    const t = ev.target;
    const gh = t.closest('[data-ghead]'), cd = t.closest('[data-cid]'), un = t.closest('[data-un]');
    if (t.closest('#ask') || t.closest('#panel')) return;
    if (t.id === 'autoTalk') { setAuto(!autoOn()); render(); return; }
    if (t.id === 'seatEdit' || t.id === 'edClose') { edOpen = t.id === 'seatEdit' ? !edOpen : false; render(); return; }
    if (t.id === 'myDecl' || t.id === 'reqSel') return;
    if (t.id === 'reqAdd') {
      const v = $('reqSel').value, cur = ((G.req || {})[me()] || []).slice();
      const r = v.startsWith('deploy') ? { k: 'deploy', f: v.slice(6) } : { k: v.split(':')[0], gid: +v.split(':')[1] };
      E.setReq(G, io, me(), cur.concat([r]).slice(-2)); render(); return;
    }
    const rd = t.closest('[data-reqdel]');
    if (rd) { const cur = ((G.req || {})[me()] || []).slice(); cur.splice(+rd.dataset.reqdel, 1); E.setReq(G, io, me(), cur); render(); return; }
    const es = t.closest('[data-est]');
    if (es) { const x = +es.dataset.est; estOpen.has(x) ? estOpen.delete(x) : estOpen.add(x); render(); return; }
    const bw = t.closest('[data-bw]');
    if (bw) {
      const cur = ((G.bub || {})[me()] || []).slice(), k = bw.dataset.bw;
      const nx = bw.checked ? cur.concat([k]) : cur.filter(x => x !== k);
      if (nx.length > 2) { bw.checked = false; return; }
      E.setBubble(G, me(), nx); render(); return;
    }
    const bb = t.closest('[data-bub]');
    if (bb) { openTrade(+bb.dataset.bub); return; }
    if (un) { sel.un = !sel.un; render(); return; }
    if (gh) {
      const g = E.grp(G, +gh.dataset.ghead); if (!g) return;
      if (g.seat === me()) { const cs = E.cardsOf(g); const all = cs.every(c => sel.mine.has(c)); cs.forEach(c => all ? sel.mine.delete(c) : sel.mine.add(c)); }
      else { sel.tgt = sel.tgt === g.id ? null : g.id; sel.tunit = null; }
      render(); return;
    }
    if (cd) {
      const cid = +cd.dataset.cid, zone = cd.dataset.zone;
      if (zone === 'hand') { if (plan && plan.some(x => x.cards.includes(cid))) return; sel.hand.has(cid) ? sel.hand.delete(cid) : sel.hand.add(cid); }
      else if (zone === 'grp') {
        const g = E.grp(G, +cd.dataset.gid); if (!g) return;
        if (g.seat === me()) sel.mine.has(cid) ? sel.mine.delete(cid) : sel.mine.add(cid);
        else { if (sel.tgt === g.id && sel.tunit === cid) sel.tunit = null; else { sel.tgt = g.id; sel.tunit = g.u.includes(cid) ? cid : null; } }
      } else return;
      render();
    }
  });

  // ---------- 行動の候補 / action candidates ----------
  function modeLabel(tg, m) {
    if (m === 'side') return T('横向きのユニットだけを狙う', 'sideways units only');
    if (m === 'all') return T('すべてのユニットを狙う', 'all units');
    if (typeof m === 'number') return T(`${E.cname(m, 'ja', tg.fac)}を狙う`, `target ${E.cname(m, 'en', tg.fac)}`);
    if (tg.cx != null) return T('守備隊とコンプレックス', 'garrison and Complex');
    if (E.sideways(tg).length) return T('指揮下のユニットを狙う', 'units in command');
    return '';
  }
  function candidates() {
    const s = me(), out = [];
    let hand = [...sel.hand].filter(c => G.P[s].hand.includes(c));
    const mineG = [...new Set([...sel.mine].map(c => E.groupOf(G, c)).filter(g => g && g.seat === s))];
    const tg = sel.tgt != null ? E.grp(G, sel.tgt) : null;
    // 暗殺・武器庫・補給遮断・偵察哨戒のカードは自動で使う。グループを選んでいるときは、手札でそれを選んでいても選んでいないのと同じにする
    // （ユーザーの指示 2026-12-17：手札の暗殺を選ぶと［決定］が押せなかった）
    if (hand.length && (tg || mineG.length) && hand.every(c => ['assbody', 'arms', 'cut', 'recon'].includes(E.K(c)))) hand = [];
    const H = k => G.P[s].hand.find(c => E.K(c) === k);
    const add = (a, ja, en, extra) => out.push(Object.assign({ a, label: { ja, en } }, extra || {}));
    const gn = g => `G${g.id}`;
    if (mineG.length === 1 && !hand.length && !tg && !sel.un) {
      const g = mineG[0], cards = [...sel.mine].filter(c => c !== g.cx && E.cardsOf(g).includes(c));
      if (cards.length) add({ type: 'withdraw', gid: g.id, cards }, `A 撤退：選んだ${cards.length}枚を手札に戻す`, `A Withdraw ${cards.length} card(s) to hand`);
      if (g.cx != null && g.fac === 'R') add({ type: 'destroy', gid: g.id, arms: g.att ? H('arms') : undefined }, `B ${gn(g)}の反政府軍コンプレックスを破壊（得点）`, `B Destroy ${gn(g)}'s Rebel Complex (points)`);
      if (g.iso && g.fac === 'R' && H('arms') != null) add({ type: 'relief', card: H('arms'), gid: g.id }, `C 武器庫で${gn(g)}の孤立を救援`, `C Arms Cache: relieve ${gn(g)}`);
      if (g.cx != null && g.dmg) add({ type: 'repair', gid: g.id }, `E ${gn(g)}のコンプレックスを修復`, `E Repair ${gn(g)}'s Complex`);
      if (H('recon') != null) for (const t of G.seats) if (t !== s) add({ type: 'recon', card: H('recon'), gid: g.id, target: t }, `B 偵察哨戒：プレイヤー${t}の手札を調べる`, `B Recon Patrol: inspect Player ${t}'s hand`);
    }
    if (mineG.length === 1 && sel.un && G.un) add({ type: 'attack', gid: mineG[0].id, tgt: 'UN', mode: 'cmd' }, `B ${gn(mineG[0])}で国連の介入を攻撃`, `B Attack the U.N. with ${gn(mineG[0])}`);
    if (mineG.length === 1 && tg && !hand.length) {
      const g = mineG[0];
      if (g.armor) add({ type: 'armor', gid: g.id, tgt: tg.id }, `B 機甲部隊で${gn(tg)}を攻撃`, `B Armor Column attacks ${gn(tg)}`);
      else {
        const all = [g.ld, ...g.u].filter(x => x != null), chosen = [...sel.mine].filter(c => all.includes(c));
        const sortie0 = chosen.length && chosen.length < all.length ? chosen : null;
        const modes = sel.tunit != null && E.defModes(tg).includes(sel.tunit) ? [sel.tunit] : E.defModes(tg);
        // 1枚だけ選んだときも、グループ全部での攻撃を先に出す（ユーザーの指示 2026-12-17）/ full-group attack is always offered first
        for (const sortie of sortie0 ? [null, sortie0] : [null]) for (const m of modes) {
          const a = { type: 'attack', gid: g.id, tgt: tg.id, mode: m, sortie };
          if (g.att && g.fac === 'R' && H('arms') != null) a.arms = H('arms');
          const ml = modeLabel(tg, m);
          let est = '';
          if (!E.check(G, s, a)) {
            const ag = sortie ? Object.assign({}, g, E.sim(null, sortie), { fac: g.fac, iso: null }) : g;
            const A = E.attackerOf(G, [ag]), Dd = E.defenderOf(G, tg, m);
            est = T(`（基本値 ${E.attBase(A)} 対 ${E.defBase(Dd)}）`, ` (base ${E.attBase(A)} vs ${E.defBase(Dd)})`);
          }
          add(a, `B ${sortie ? '出撃して' : ''}${gn(g)}で${gn(tg)}を攻撃${ml ? '：' + ml : ''}${a.arms != null ? '（武器庫で2回目）' : ''}${est}`, `B ${sortie ? 'Sortie: ' : ''}${gn(g)} attacks ${gn(tg)}${ml ? ': ' + ml : ''}${a.arms != null ? ' (Arms Cache 2nd attack)' : ''}${est}`);
        }
        if (H('cut') != null) add({ type: 'cut', card: H('cut'), gid: g.id, tgt: tg.id }, `B 補給遮断：${gn(g)}が${gn(tg)}の補給を断つ`, `B Supply Cut: ${gn(g)} cuts ${gn(tg)}`);
      }
    }
    if (mineG.length === 2 && tg && H('aa') != null && !hand.length)
      for (const m of E.defModes(tg)) add({ type: 'aa', card: H('aa'), mode: 'combine', gids: mineG.map(g => g.id), tgt: tg.id, tmode: m }, `B エアアサルト：${gn(mineG[0])}と${gn(mineG[1])}の合同攻撃 → ${gn(tg)} ${modeLabel(tg, m)}`, `B Air Assault: combined attack by ${gn(mineG[0])} + ${gn(mineG[1])} → ${gn(tg)} ${modeLabel(tg, m)}`);
    if (tg && !mineG.length && !hand.length) {
      if (sel.tunit != null) {
        add({ type: 'air', tgt: tg.id, cid: sel.tunit }, `B 飛行場から空爆：${E.cname(sel.tunit, 'ja', tg.fac)}`, `B Air strike: ${E.cname(sel.tunit, 'en', tg.fac)}`);
        add({ type: 'tv', cid: sel.tunit }, `B テレビ局のプロパガンダ：${E.cname(sel.tunit, 'ja', tg.fac)}`, `B TV propaganda: ${E.cname(sel.tunit, 'en', tg.fac)}`);
      }
      if (tg.cx != null) {
        add({ type: 'air', tgt: tg.id, cid: null }, `B 飛行場から空爆：${E.cname(tg.cx, 'ja')}`, `B Air strike: ${E.cname(tg.cx, 'en')}`);
        if (H('arms') != null) add({ type: 'demolish', card: H('arms'), tgt: tg.id }, `B 武器庫で解体攻撃：${E.cname(tg.cx, 'ja')}`, `B Arms Cache demolition: ${E.cname(tg.cx, 'en')}`);
      }
      if (tg.ld != null) {
        add({ type: 'police', tgt: tg.id }, `B 警察署で${E.cname(tg.ld, 'ja', tg.fac)}を暗殺`, `B Policia: kill ${E.cname(tg.ld, 'en', tg.fac)}`);
        if (H('assbody') != null) add({ type: 'assassin', card: H('assbody'), tgt: tg.id }, `B 暗殺：${E.cname(tg.ld, 'ja', tg.fac)}`, `B Assassin: ${E.cname(tg.ld, 'en', tg.fac)}`);
      }
    }
    if (hand.length) {
      const aa = hand.find(c => E.K(c) === 'aa') ?? H('aa');
      const body = hand.filter(c => c !== aa || E.K(c) !== 'aa');
      if (!tg && !mineG.length) {
        add({ type: 'deploy', fac: 'G', cards: hand }, `C 選んだ${hand.length}枚で政府軍のグループを配備`, `C Deploy the ${hand.length} card(s) as a Government group`);
        add({ type: 'deploy', fac: 'R', cards: hand }, `C 選んだ${hand.length}枚で反政府軍のグループを配備`, `C Deploy the ${hand.length} card(s) as a Rebel group`);
        add({ type: 'discard', cards: hand }, `E 選んだ${hand.length}枚を捨てる`, `E Discard the ${hand.length} selected card(s)`);
      }
      const into = tg || (mineG.length === 1 ? mineG[0] : null);
      if (into) {
        add({ type: 'reinforce', gid: into.id, cards: hand }, `C ${gn(into)}を強化（${hand.length}枚）`, `C Reinforce ${gn(into)} (${hand.length} card(s))`);
        if (hand.length === 1 && E.K(hand[0]) === 'leader' && tg) add({ type: 'palace', ld: hand[0], gid: tg.id }, `C 大統領官邸：${gn(tg)}にリーダーを入れる`, `C Palace: place the leader in ${gn(tg)}`);
        if (into.seat === s && into.iso && aa != null && body.length) add({ type: 'aa', card: aa, mode: 'reinforce', gid: into.id, cards: body }, `B エアアサルト：孤立した${gn(into)}を強化して遮断側を攻撃`, `B Air Assault: reinforce isolated ${gn(into)} and attack the cutter`);
      }
      if (tg && aa != null && body.length) for (const m of E.defModes(tg)) add({ type: 'aa', card: aa, mode: 'deploy', cards: body, tgt: tg.id, tmode: m }, `B エアアサルト：選んだカードを配備してすぐ${gn(tg)}を攻撃 ${modeLabel(tg, m)}`, `B Air Assault: deploy the selected cards and attack ${gn(tg)} ${modeLabel(tg, m)}`);
    }
    const un = H('un');
    if (un != null) for (const t of G.seats) add({ type: 'un', card: un, prot: t }, `C 国連の介入：プレイヤー${t}を守る`, `C U.N. Intervention: protect Player ${t}`, { always: true });
    add({ type: 'barracks' }, 'F 兵舎：捨札から取る', 'F Barracks: take from discard', { always: true, quiet: true });
    add({ type: 'port' }, 'F 港湾：捨札から取る（1アクション）', 'F Port: take from discard (1 action)', { always: true, quiet: true });
    add({ type: 'draw' }, 'F 手札の上限までカードを引く（1アクション）', 'F Draw up to hand capacity (1 action)', { always: true });
    add({ type: 'ambush' }, '待伏せ', 'Ambush', { always: true, quiet: true }); // 短く（ユーザーの指示 2026-12-17）
    return out;
  }

  // ---------- 操作の板 / control panel ----------
  // 行動の一覧（いつも全部）：[種類, フェイズ, 短い名前, コスト, 選ぶものの説明（なければすぐ実行）]
  // full action list, always shown: [type, phase, short name, cost, what to pick (none = runs at once)]
  const ACTS = [
    ['withdraw', 'A', ['撤退', 'Withdraw'], '1', ['戻すカードを自分のグループから選んで［決定］', 'Pick the cards to return from your group, then [OK]']],
    ['attack', 'B', ['攻撃', 'Attack'], '1', ['攻撃するグループ→狙うグループを選んで［決定］', 'Pick your attacking group → the target group, then [OK]']],
    ['armor', 'B', ['機甲部隊', 'Armor'], '1', ['機甲部隊→狙うグループを選んで［決定］', 'Pick the Armor Column → the target group, then [OK]']],
    ['cut', 'B', ['補給遮断', 'Supply Cut'], '1', ['遮断するグループ→狙うグループを選んで［決定］', 'Pick your cutting group → the target group, then [OK]']],
    ['air', 'B', ['空爆', 'Air strike'], '1', ['狙うユニットかコンプレックスを選んで［決定］', 'Pick the target unit or Complex, then [OK]']],
    ['tv', 'B', ['プロパガンダ', 'Propaganda'], '0', ['狙うユニットを選んで［決定］', 'Pick the target unit, then [OK]']],
    ['police', 'B', ['警察署', 'Policia'], '1', ['狙うリーダーのグループを選んで［決定］', "Pick the target leader's group, then [OK]"]],
    ['assassin', 'B', ['暗殺', 'Assassin'], '1', ['狙うリーダーのグループを選んで［決定］', "Pick the target leader's group, then [OK]"]],
    ['demolish', 'B', ['解体攻撃', 'Demolition'], '1', ['狙うコンプレックスを選んで［決定］', 'Pick the target Complex, then [OK]']],
    ['destroy', 'B', ['破壊', 'Destroy'], '1', ['自分の反政府軍コンプレックスを選んで［決定］', 'Pick your Rebel Complex, then [OK]']],
    ['aa', 'B', ['エアアサルト', 'Air Assault'], '1', ['カード・グループ・狙いを選んで［決定］', 'Pick cards / groups / the target, then [OK]']],
    ['recon', 'B', ['偵察哨戒', 'Recon'], '0', ['偵察するグループを選んで［決定］', 'Pick your recon group, then [OK]']],
    ['deploy', 'C', ['配備', 'Deploy'], '1', ['配備するカードを手札から選んで［決定］', 'Pick the cards to deploy from your hand, then [OK]']],
    ['reinforce', 'C', ['強化', 'Reinforce'], '1', ['手札のカード→強化するグループを選んで［決定］', 'Pick hand cards → the group, then [OK]']],
    ['un', 'C', ['国連の介入', 'U.N.'], '1', ['守るプレイヤーを選んで', 'Choose the player to protect']],
    ['palace', 'C', ['大統領官邸', 'Palace'], '1', ['手札のリーダー→入れるグループを選んで［決定］', 'Pick a hand leader → the group, then [OK]']],
    ['relief', 'C', ['救援', 'Relief'], '1', ['孤立した自分の反政府軍グループを選んで［決定］', 'Pick your isolated Rebel group, then [OK]']],
    ['trade', 'D', ['トレード…', 'Trade…'], '1', null],
    ['discard', 'E', ['捨てる', 'Discard'], '1', ['捨てるカードを手札から選んで［決定］', 'Pick the cards to discard from your hand, then [OK]']],
    ['repair', 'E', ['修復', 'Repair'], '1', ['破損したコンプレックスのグループを選んで［決定］', 'Pick your damaged Complex group, then [OK]']],
    ['barracks', 'F', ['兵舎', 'Barracks'], '0', null],
    ['port', 'F', ['港湾', 'Port'], '1', null],
    ['draw', 'F', ['引く', 'Draw'], '1', null],
    ['ambush', '*', ['待伏せマーカー', 'Ambush marker'], '1', null],
  ];
  const PHN = () => ({ A: T('A 撤退', 'A Withdraw'), B: T('B 攻撃', 'B Attack'), C: T('C 配備', 'C Deploy'), D: T('D 交渉', 'D Trade'), E: T('E 捨札', 'E Discard'), F: T('F 引く', 'F Draw'), '*': T('待伏せ', 'Ambush') }); // 「いつでも」は「待伏せ」に（ユーザーの指示 2026-12-17）
  const stripPh = t => t.replace(/^[A-F] /, '');
  function actRows(myTurn) {
    const s = me();
    let rs = null;
    if (myTurn) { try { rs = GUASSIST.turnActions(G, s).rows; } catch (e) { rs = null; } }
    const by = new Map((rs || []).map(r => [r.type, r]));
    return ACTS.map(([type, ph, nm, cost, how]) => {
      const r = by.get(type);
      let ok = !!(r && r.ok), why = !myTurn ? T('あなたの手番ではありません', 'Not your turn') : r && !r.ok ? B(r.why) : '';
      if (type === 'trade' && myTurn) { const e = E.tradeOpen(G, s) || (G.P[s].hand.length ? null : E.bi('手札がありません', 'Your hand is empty')); ok = !e; why = e ? B(e) : ''; }
      if (myTurn && !r && type !== 'trade') { const e = E.check(G, s, { type }); ok = !e; why = e ? B(e) : ''; }
      return { type, ph, nm: nm[LANG === 'ja' ? 0 : 1], cost, how: how ? how[LANG === 'ja' ? 0 : 1] : null, ok, why: (why || '').replace(/。$/, ''), desc: r ? B(r.desc) : '' };
    });
  }
  // 7つの大きなフェイズのボタン：押すとそのフェイズへ進み（前へだけ）、その下にそのフェイズの行動を出す
  // seven large phase buttons: pressing one moves forward to that phase and shows its actions underneath
  let viewPh = null;
  const PHS = ['A', 'B', 'C', 'D', 'E', 'F', '*'];
  const phId = p => 'ph' + (p === '*' ? 'X' : p);
  function curView() {
    const cp = G.turn ? G.turn.phase : null;
    return viewPh && (viewPh === '*' || !cp || E.PH.indexOf(viewPh) >= E.PH.indexOf(cp)) ? viewPh : cp;
  }
  function phBar(live) {
    const ph = PHN(), T0 = G.turn, cp = T0 ? T0.phase : null, vp = curView();
    return `<div class="phbar">${PHS.map(p => {
      const past = cp && p !== '*' && E.PH.indexOf(p) < E.PH.indexOf(cp);
      const dis = !live || past || (T0 && T0.ended && p !== '*');
      return `<button class="phb${p === cp ? ' cur' : ''}${live && p === vp ? ' view' : ''}${past ? ' past' : ''}" id="${phId(p)}" data-ph="${p}"${dis ? ' disabled' : ''}>${esc(ph[p])}</button>`;
    }).join('')}</div>`;
  }
  function actListH(rows, dis) {
    const vp = curView() || 'A', rr = rows.filter(r => r.ph === vp);
    return `<div class="alist"><div class="arow">${rr.map(r => `<button class="ab${pick && pick.type === r.type ? ' on' : ''}" data-act="${r.type}"${r.type === 'trade' ? ' id="openTrade"' : ''}${!r.ok || dis ? ' disabled' : ''} title="${esc(r.ok ? r.desc : r.why)}">${esc(r.nm)}<small>${r.cost}</small></button>`).join('')}</div></div>`;
  }
  // ［次へ］の決まった場所：いつも同じ高さ・幅、1行。押すものがないときは空けておく / the fixed Next slot: same height & width, one line; empty placeholder when nothing to press
  function renderNext() {
    const slot = $('nextSlot'); if (!slot) return;
    const lr = $('left') && $('left').getBoundingClientRect(); // 遊ぶ場所（左の列）の真ん中の下 / bottom centre of the play area (left column)
    if (lr && lr.width) slot.style.left = Math.round(lr.left + lr.width / 2) + 'px';
    let lab = null, kind = null;
    if (G && BAN && !(!stepOn() && BAN.minor)) { lab = T('次へ', 'Next'); kind = 'ban'; }
    else if (G && nextWait) { const w = nextWait; lab = w.kind === 'init' ? T(`次へ：プレイヤー${w.seat}の配備`, `Next: Player ${w.seat} deploys`) : T(`次へ：プレイヤー${w.seat}の手番`, `Next: Player ${w.seat}'s turn`); kind = 'turn'; }
    slot.classList.toggle('on', !!lab);
    if (!lab) { if (slot.innerHTML) slot.innerHTML = ''; return; }
    const id = kind === 'ban' ? 'banNext' : 'nextTurnBtn';
    slot.innerHTML = `<button class="main" id="${id}">${esc(lab)}</button>`;
    const b = $(id);
    for (let f = 18; f > 10 && b.scrollWidth > b.clientWidth; f--) b.style.fontSize = `calc(${f}px * var(--fz))`;
    if (kind === 'ban') b.onclick = ev => { ev.stopPropagation(); if (banDone) banDone(); };
    else { const w = nextWait; b.onclick = () => { if (nextWait !== w) return; nextWait = null; w.res(); render(); }; }
  }
  function renderPanel() {
    const s = me();
    if (G.over) {
      const r = G.result;
      $('panel').innerHTML = `<h3>${T('ゲーム終了', 'Game over')}</h3><p>${T(`勝者：プレイヤー${r.winner}`, `Winner: Player ${r.winner}`)}${r.winner === s ? T('（あなた）', ' (you)') : ''}</p>
        <table class="t"><tr><th></th><th>${T('正体（忠誠）', 'Loyalty')}</th><th>${T('得点', 'Score')}</th></tr>${G.seats.map(x => `<tr><td>${esc(E.pn(G, x, LANG))}</td><td><b class="${G.P[x].loy === 'M' ? 'merc' : facCls(G.P[x].loy)}">${FJ(G.P[x].loy)}</b></td><td>${r.totals[x]} ${T('点', 'pts')}</td></tr>`).join('')}</table><button class="main" id="again">${T('新しいゲーム', 'New game')}</button>`;
      $('again').onclick = newGame;
      return;
    }
    if (pending && pending.kind === 'initialDeploy') { renderInitial(); return; }
    const myTurn = !!(humanResolve && G.turn && G.turn.seat === s && !pending);
    if (myTurn && trd) { renderTrade(); return; }
    if (!myTurn) pick = null;
    const T0 = G.turn;
    let h;
    if (pending) h = `<h3>${T('あなたの判断を待っています', 'Waiting for your decision')}</h3>` + phBar(false);
    else if (!myTurn) h = `<h3>${T0 ? T(`プレイヤー${T0.seat}の手番`, `Player ${T0.seat} is playing`) : T('進行中…', 'In progress…')}</h3>` + phBar(false);
    else {
      h = phBar(!busy) + `<div class="ph1"><b>${T('あなたの手番', 'Your turn')}</b>・${T('残りアクション', 'actions left')} <b>${E.actionsLeft(G)}</b>${T0.bank ? `<span class="small" title="${esc(T('うち銀行1', 'incl. 1 bank'))}">＋${T('銀行', 'bank')}</span>` : ''} <button class="main" id="endTurn">${T('手番を終える', 'End turn')}</button></div>`;
      if (T0.ended) h += `<div class="warn">${T('赤いカードを引いたので手番は終わりです。', 'Red card drawn: your turn is over.')}</div>`;
      if (lastErr) h += `<div class="warn">${esc(B(lastErr))}</div>`;
    }
    const list = myTurn ? candidates() : [];
    let ok = [];
    if (myTurn && pick) {
      const A0 = ACTS.find(x => x[0] === pick.type);
      const mt = list.filter(c => c.a.type === pick.type), good = mt.filter(c => !E.check(G, s, c.a));
      pick.ok = good;
      const err = !good.length && mt.length ? E.check(G, s, mt[0].a) : null;
      h += `<div class="pickl"><b>${esc(A0[2][LANG === 'ja' ? 0 : 1])}：</b>${esc(A0[4][LANG === 'ja' ? 0 : 1])}<br>`;
      if (good.length > 1) h += good.map((c, i) => `<button class="main" data-pk="${i}">${esc(stripPh(B(c.label)))}</button>`).join('');
      else h += `<button class="main" id="pickOk"${good.length ? '' : ' disabled'} title="${esc(good.length ? stripPh(B(good[0].label)) : err ? B(err) : T('まだ選んでいません', 'Nothing picked yet'))}">${T('決定', 'OK')}</button>`;
      h += `<button id="pickNo">${T('やめる', 'Cancel')}</button>${err ? `<div class="why">${esc(B(err))}</div>` : ''}</div>`;
    } else if (myTurn && (sel.hand.size || sel.mine.size || sel.tgt != null || sel.un)) {
      // 先に選んだときの道（説明は出さない）/ select-first path (no long hint)
      // 手札で選んだ国連の介入のカードも、ここに出す / a selected U.N. card shows here too
      ok = list.filter(c => (!c.always || (c.a.card != null && sel.hand.has(c.a.card))) && !E.check(G, s, c.a));
      if (ok.length) h += `<div class="acts">${ok.map((c, i) => `<button data-ok="${i}">${brParen(esc(B(c.label)))}</button>`).join('')}</div>`;
      else {
        // できる行動がないときは、なぜかを出す（ユーザーの指示 2026-12-17：選んでも何も出なかった）
        const mt = list.filter(c => !c.always || (c.a.card != null && sel.hand.has(c.a.card)));
        // 過ぎたフェイズの理由は後回し。今のフェイズでできない本当の理由を先に出す（ユーザーの指示 2026-12-17）
        const past = c => /もう過ぎました|already over/.test(((E.check(G, s, c.a) || {}).en || '') + ((E.check(G, s, c.a) || {}).ja || ''));
        const mtNow = mt.filter(c => !past(c));
        const mt0 = mtNow.find(c => c.a.type === 'attack') || mtNow[0] || mt.find(c => c.a.type === 'attack') || mt[0]; // 攻撃の理由を先に / the attack reason first
        const why = mt.length ? B(E.check(G, s, mt0.a)) : sel.tgt != null && !sel.mine.size && !sel.hand.size
          ? T('攻撃するなら、自分のグループのカードも選んでください。', 'To attack, also pick a card in your own group.')
          : sel.mine.size && sel.tgt == null && !sel.hand.size
            ? T('攻撃するなら、狙う相手のグループのカードも選んでください。', 'To attack, also pick a card in the target group.')
            : T('この選び方でできる行動はありません。', 'No action for this selection.');
        h += `<div class="warn">${esc(why)}</div>`;
      }
    } else if (myTurn && !pick) {
      // 何も選んでいないとき：カードを選ばずにできる兵舎・港湾だけ、できるときに出す / with nothing selected: Barracks / Port, only when possible
      ok = list.filter(c => ['barracks', 'port'].includes(c.a.type) && !E.check(G, s, c.a));
      if (ok.length) h += `<div class="acts">${ok.map((c, i) => `<button data-ok="${i}">${brParen(esc(B(c.label)))}</button>`).join('')}</div>`;
    }
    // 小さい行動ボタンの一覧はなくした。カード・グループを選ぶと、できる行動が出る（ユーザーの指示 2026-12-17）
    $('panel').innerHTML = h;
    const P0 = $('panel');
    P0.querySelectorAll('[data-ok]').forEach(b => { b.onclick = () => doAct(ok[+b.dataset.ok].a); });
    P0.querySelectorAll('[data-act]').forEach(b => { b.onclick = () => {
      const ty = b.dataset.act, A0 = ACTS.find(x => x[0] === ty);
      if (ty === 'trade') { pick = null; openTrade(null); return; }
      if (!A0[4]) { pick = null; doAct({ type: ty }); return; }
      pick = pick && pick.type === ty ? null : { type: ty }; lastErr = null; render();
    }; });
    P0.querySelectorAll('[data-pk]').forEach(b => { b.onclick = () => doAct(pick.ok[+b.dataset.pk].a); });
    if ($('pickOk')) $('pickOk').onclick = () => { if (pick && pick.ok && pick.ok.length) doAct(pick.ok[0].a); };
    if ($('pickNo')) $('pickNo').onclick = () => { pick = null; clearSel(); render(); };
    P0.querySelectorAll('[data-ph]').forEach(b => { b.onclick = () => {
      const p = b.dataset.ph, cp = G.turn && G.turn.phase;
      viewPh = p; pick = null;
      // 「F 引く」はそのままカードを引く（ユーザーの指示 12/17）/ the F button draws at once
      // ただし港湾・兵舎が使えるときは、先にフェイズFに入るだけにして、港湾・兵舎のボタンを出す。もう一度「F」を押すと引く（ユーザーの指示 2026-12-17）
      // but with a usable Port / Barracks, first only enter phase F and show their buttons; press F again to draw
      const pb = ['port', 'barracks'].some(t => !E.check(G, s, { type: t }));
      if (p === 'F' && pb && cp !== 'F') { Promise.resolve(doAct({ type: 'phase', to: 'F' })).then(() => { lastErr = E.bi('フェイズFです。港湾・兵舎で捨札から取るなら、下のボタンを押してください。山札から引くときは、もう一度「F」を押します。', 'Phase F. To take from the discard pile, press the Port / Barracks button below. To draw from the deck, press F again.'); render(); }); return; }
      if (p === 'F' && !E.check(G, s, { type: 'draw' })) { doAct({ type: 'draw' }); return; }
      if (p === 'F') { // 引けないときは、わけを出す（ユーザーの指示 2026-12-17）/ show why the draw is not possible
        const e = E.check(G, s, { type: 'draw' });
        if (cp && E.PH.indexOf(p) > E.PH.indexOf(cp)) Promise.resolve(doAct({ type: 'phase', to: p })).then(() => { lastErr = e; render(); });
        else { lastErr = e; render(); }
        return;
      }
      // 「D 交渉」はトレードを開く。「いつでも」は待伏せマーカーを買う（小さいボタンをなくしたため）
      if (p === 'D') { const e = E.tradeOpen(G, s) || (G.P[s].hand.length ? null : E.bi('手札がありません', 'Your hand is empty')); if (!e) { openTrade(null); return; } lastErr = e; render(); return; }
      if (p === '*') { const e = E.check(G, s, { type: 'ambush' }); if (!e && confirm(T('待伏せマーカーを1つ買いますか（1アクション）。', 'Buy 1 ambush marker point (1 action)?'))) { doAct({ type: 'ambush' }); return; } if (e) lastErr = e; render(); return; }
      if (p !== '*' && cp && E.PH.indexOf(p) > E.PH.indexOf(cp)) doAct({ type: 'phase', to: p }); else render();
    }; });
    if ($('endTurn')) $('endTurn').onclick = () => {
      if (busy) return;
      const can = !E.check(G, s, { type: 'draw' });
      if (can && !TEST && !confirm(T('まだカードを引けます。手番を終えますか。', 'You can still draw. End your turn anyway?'))) return;
      pick = null;
      if (humanResolve) humanResolve();
    };
    if (busy) P0.querySelectorAll('button').forEach(b => { b.disabled = true; });
  }
  async function doAct(a) {
    if (busy) return;
    busy = true; lastErr = null; render();
    const before = humanResolve ? JSON.stringify(G) : null;
    try {
      const e = await E.act(G, me(), a, io);
      if (before && !e) UNDO.push(before); // 行動できたときだけ覚える / remember only actions that happened
      if (G && enabled()) { banSnap = gSnap(); cSnap = cardSnap(); } // 自分の行動は知らせの変化に数えない / own moves are not "changes"
      await drain();
      clearSel();
      if (e) lastErr = e; else if (a.type !== 'phase') pick = null;
    } finally { busy = false; render(); }
  }

  // ---------- トレード / trading ----------
  // 申し出を作る（自分の手番のフェイズDまで）。to：AI の吹き出しから開いたときの相手 / compose an offer
  function openTrade(to) {
    const s = me();
    if (s == null || !G.turn || G.turn.seat !== s || !humanResolve) { lastErr = E.bi('トレードの申し出は自分の手番（フェイズDまで）にできます。', 'You can offer a trade during your own turn (up to phase D).'); render(); return; }
    const e = E.tradeOpen(G, s); if (e) { lastErr = e; render(); return; }
    trd = { to: to == null ? null : to, sel: new Map(), want: new Set(((G.bub || {})[s] || []).slice(0, 3)), err: null };
    // 相手の吹き出しに合う手札を1枚選んでおく / preselect one hand card that fits that player's bubble
    if (to != null) { const bw = (G.bub || {})[to] || []; const c = G.P[s].hand.find(x => bw.some(w => E.wantMatch(x, w))); if (c != null) trd.sel.set(c, true); }
    render();
  }
  function handPick(prefix, selMap) {
    const s = me();
    return `<div>${G.P[s].hand.map(c => `<span class="tc">${cardH(c, { zone: 'x' })}<label><input type="checkbox" data-${prefix}s="${c}"${selMap.has(c) ? ' checked' : ''}> ${T('出す', 'give')}</label><label><input type="checkbox" data-${prefix}d="${c}"${selMap.has(c) && !selMap.get(c) ? ' checked' : ''}> ${T('裏向き', 'face down')}</label></span>`).join('')}</div>`;
  }
  function readPick(root, prefix) {
    const out = [];
    root.querySelectorAll(`[data-${prefix}s]`).forEach(b => { if (b.checked) { const c = +b.getAttribute(`data-${prefix}s`); const d = root.querySelector(`[data-${prefix}d="${c}"]`); out.push({ cid: c, up: !(d && d.checked) }); } });
    return out;
  }
  function renderTrade() {
    const s = me();
    let h = `<h3>${T('トレードの申し出', 'Trade offer')} <small>${T('1アクション', '1 action')}</small></h3>
      <div class="small" title="${esc(T('ほかのプレイヤーが順に見返りを出し、あなたは1つを受けるか全部断ります。申し出は変えられません。約束は守らなくてもかまいません。', 'The others answer in turn; you accept one answer or refuse all. The offer cannot change. Promises are not binding.'))}">${T('出すカード（裏向きも可）と欲しいものを選んで［申し出る］', 'Pick cards to give (face down allowed) and what you want, then [Offer]')}</div>`;
    h += `<div class="trd"><p>${T('向ける相手', 'Aimed at')}：<select id="trTo"><option value="">${T('なし', 'nobody in particular')}</option>${G.seats.filter(x => x !== s).map(x => `<option value="${x}"${trd.to === x ? ' selected' : ''}>${esc(E.pn(G, x, LANG))}</option>`).join('')}</select></p>`;
    h += handPick('t', trd.sel);
    h += `<p>${T('見返りに欲しいもの（3つまで）', 'Wanted in return (up to 3)')}：<br>${E.WANTS.map(w => `<label><input type="checkbox" data-tw="${w.k}"${trd.want.has(w.k) ? ' checked' : ''}> ${esc(w[LANG])}</label>`).join('')}</p></div>`;
    if (trd.err) h += `<div class="warn">${esc(B(trd.err))}</div>`;
    h += `<button class="main" id="trOk">${T('申し出る', 'Offer')}</button><button id="trCancel">${T('やめる', 'Cancel')}</button>`;
    $('panel').innerHTML = h;
    const P0 = $('panel');
    P0.querySelectorAll('[data-tw]').forEach(b => { b.onchange = () => { if (b.checked && trd.want.size >= 3) { b.checked = false; return; } b.checked ? trd.want.add(b.dataset.tw) : trd.want.delete(b.dataset.tw); }; });
    P0.querySelectorAll('[data-ts],[data-td]').forEach(b => { b.onchange = () => { trd.sel = new Map(readPick(P0, 't').map(x => [x.cid, x.up])); }; });
    $('trTo').onchange = () => { trd.to = $('trTo').value ? +$('trTo').value : null; };
    $('trCancel').onclick = () => { trd = null; render(); };
    $('trOk').onclick = () => {
      const a = { type: 'trade', cards: readPick(P0, 't'), want: [...trd.want], to: trd.to };
      const e = E.check(G, s, a);
      if (e) { trd.err = e; render(); return; }
      trd = null; window.__tradeOffers = (window.__tradeOffers || 0) + 1;
      doAct(a);
    };
    if (busy) P0.querySelectorAll('button').forEach(b => { b.disabled = true; });
  }
  const offerH = cs => cs.map(x => (x.up && x.cid != null ? cardH(x.cid, { zone: 'x' }) : `<img src="images/${M.back}" style="width:40px;vertical-align:bottom" title="${esc(T('裏向き', 'face down'))}">`)).join(' ');
  const wantT = w => (w.length ? w.map(k => E.wname(k, LANG)).join(T('・', ', ')) : T('（言っていない）', '(not stated)'));
  function tradeAnswerH(ctx) {
    const s = me();
    let h = `<h2>${T(`プレイヤー${ctx.from}のトレードの申し出`, `Trade offer from Player ${ctx.from}`)}${ctx.to != null ? T(`（プレイヤー${ctx.to}に向けて）`, ` (aimed at Player ${ctx.to})`) : ''}</h2>`;
    h += `<p>${T('出すカード', 'Cards offered')}：<br>${offerH(ctx.offer)}</p><p>${T('見返りに欲しいもの', 'Wants in return')}：<b>${esc(wantT(ctx.want))}</b></p>`;
    if (ctx.answers.length) h += `<p>${T('これまでの見返り', 'Answers so far')}：${ctx.answers.map(q => `${esc(E.pn(G, q.seat, LANG))} ${offerH(q.cards)}`).join('　')}</p>`;
    const fit = G.P[s].hand.filter(c => ctx.want.some(w => E.wantMatch(c, w)));
    if (fit.length) h += `<p>${fit.map(c => `<button class="opt" data-tq="${c}">${esc(T('これを表向きで出す：', 'Answer with this, face up: ') + E.cname(c, LANG))}</button>`).join('')}</p>`;
    h += `<details><summary>${T('ほかのカードで見返りを作る（表・裏を選べます）', 'Build another answer (face up or down)')}</summary>${handPick('a', new Map())}<button id="taOk">${T('この見返りを出す', 'Give this answer')}</button></details><div id="taErr"></div>`;
    h += `<button class="opt main" data-v="-1" data-auto="1">${T('見返りを出さない（パス）', 'No answer (pass)')}</button>`;
    h += `<label class="small"><input type="checkbox" id="autoPass"${localStorage.getItem(AUTOPASS_KEY) === '1' ? ' checked' : ''}> ${T('ほかの人に向けた申し出は、これからは聞かずにパスする', 'From now on, pass automatically on offers aimed at someone else')}</label>`;
    return h;
  }
  function tradeChooseH(ctx) {
    let h = `<h2>${T('見返りが出ました：1つを受け入れるか、すべて断ります', 'Answers to your offer: accept one or refuse all')}</h2><p>${T('あなたが出すカード', 'Your cards')}：${offerH(ctx.offer)}</p>`;
    h += ctx.answers.map((q, i) => `<div style="margin:6px 0">${esc(E.pn(G, q.seat, LANG))}：${offerH(q.cards)} <button class="opt" data-tc="${i}" style="display:inline-block;width:auto">${T('これを受け入れる', 'Accept this')}</button></div>`).join('');
    h += `<button class="opt main" data-v="-1" data-auto="1">${T('すべて断る', 'Refuse all')}</button>`;
    return h;
  }
  function tradeReturnH(ctx) {
    return `<h2>${T(`手札の上限：受け取ったカードから${ctx.n}枚を返してください`, `Hand capacity: return ${ctx.n} of the cards you received`)}</h2><p>${T(`プレイヤー${ctx.from}に返します。`, `They go back to Player ${ctx.from}.`)}</p>` +
      ctx.cards.map(c => `<label style="display:inline-block;margin:4px">${cardH(c, { zone: 'x' })}<br><input type="checkbox" data-rt="${c}"> ${T('返す', 'return')}</label>`).join('') +
      `<div id="rtErr"></div><button class="main" id="rtOk">${T('決定', 'OK')}</button><button id="rtAuto" data-auto="1">${T('おまかせ', 'Automatic')}</button>`;
  }
  function tradeAskWire(kind, ctx, box) {
    if (kind === 'tradeAnswer') {
      $('autoPass').onchange = () => localStorage.setItem(AUTOPASS_KEY, $('autoPass').checked ? '1' : '0');
      box.querySelectorAll('[data-tq]').forEach(b => { b.onclick = () => { window.__tradeAnswers = (window.__tradeAnswers || 0) + 1; finish({ cards: [{ cid: +b.dataset.tq, up: true }] }); }; });
      $('taOk').onclick = () => {
        const cs = readPick(box, 'a');
        if (!cs.length) { $('taErr').innerHTML = `<div class="warn">${T('カードを選んでください。', 'Choose cards.')}</div>`; return; }
        window.__tradeAnswers = (window.__tradeAnswers || 0) + 1;
        finish({ cards: cs });
      };
    }
    if (kind === 'tradeChoose') box.querySelectorAll('[data-tc]').forEach(b => { b.onclick = () => { window.__tradeAccepts = (window.__tradeAccepts || 0) + 1; finish(+b.dataset.tc); }; });
    if (kind === 'tradeReturn') {
      $('rtAuto').onclick = () => finish(ctx.cards.slice(0, ctx.n));
      $('rtOk').onclick = () => {
        const cs = [...box.querySelectorAll('[data-rt]')].filter(x => x.checked).map(x => +x.dataset.rt);
        if (cs.length !== ctx.n) { $('rtErr').innerHTML = `<div class="warn">${T(`${ctx.n}枚を選んでください。`, `Choose exactly ${ctx.n}.`)}</div>`; return; }
        finish(cs);
      };
    }
  }

  // 最初の配備 / initial deployment
  function renderInitial() {
    const s = me(), hand = G.P[s].hand;
    const cx = hand.filter(c => E.K(c) === 'complex' && !plan.some(p => p.cards.includes(c)));
    const err = plan.__err;
    let h = phBar(false) + `<h3>${T('最初の配備', 'Initial deployment')}</h3>
      <div class="small" title="${esc(T('手札からカードを選んで「グループにする」を押します。手札のコンプレックスはすべて置きます（政府軍の支配）。コンプレックスのグループは守備隊にユニット1枚・リーダー1枚まで。ユニットとリーダーは好きなだけ置けます（置かなくてもよい）。アクションは要りません。', 'Select cards in your hand and press "make group". All Complexes in hand must be deployed (Government control); a Complex takes at most 1 unit and 1 leader as garrison. Units and leaders are optional. No actions are needed.'))}">${T('手札から選んで［グループにする］。コンプレックスは全部置きます。', 'Pick hand cards and [Make group]. All Complexes must be placed.')}</div>`;
    if (cx.length) h += `<p class="warn">${T(`まだ置いていないコンプレックス：${cx.map(c => E.cname(c, 'ja')).join('・')}`, `Complexes still to deploy: ${cx.map(c => E.cname(c, 'en')).join(', ')}`)}</p>`;
    if (err) h += `<div class="warn">${esc(B(err))}</div>`;
    h += `<div><button id="mkG">${T('選んだカードで政府軍グループにする', 'Make a Government group')}</button><button id="mkR">${T('選んだカードで反政府軍グループにする', 'Make a Rebel group')}</button></div>`;
    h += `<ol>${plan.map((p, i) => `<li><span class="${facCls(p.fac)}">${FJ(p.fac)}</span>：${esc(p.cards.map(c => E.cname(c, LANG, p.fac)).join(T('・', ', ')))} <button data-rm="${i}">${T('やめる', 'remove')}</button></li>`).join('')}</ol>`;
    // グループを作ったら、続けて作れることを知らせる（ユーザーの指示 2026-12-17）
    if (plan.length) h += `<p class="warn">${T(`グループを${plan.length}つ作りました。続けて別のグループも作れます。全部作ったら［これで確定］を押してください。`, `${plan.length} group(s) made. You can make more groups. When you are done, press [Confirm].`)}</p>`;
    h += `<button class="main" id="okInit" data-auto="1">${T('これで確定', 'Confirm')}</button>`;
    $('panel').innerHTML = h;
    const mk = fac => {
      const cards = [...sel.hand];
      if (!cards.length) return;
      const e = E.checkInitial(G, s, [{ fac, cards }]);
      // 1グループ分だけの検査（コンプレックス全部の検査は確定の時）/ only group-level errors here
      if (e && !/All Complexes|すべて配備/.test(e.en + e.ja)) { plan.__err = e; render(); return; }
      plan.push({ fac, cards }); plan.__err = null; sel.hand.clear(); render();
    };
    $('mkG').onclick = () => mk('G'); $('mkR').onclick = () => mk('R');
    $('panel').querySelectorAll('[data-rm]').forEach(b => { b.onclick = () => { plan.splice(+b.dataset.rm, 1); render(); }; });
    $('okInit').onclick = () => {
      const e = E.checkInitial(G, s, plan.map(p => ({ fac: p.fac, cards: p.cards })));
      if (e) { plan.__err = e; render(); return; }
      finish(plan.map(p => ({ fac: p.fac, cards: p.cards })));
    };
  }

  // ---------- 判断の窓 / decision dialog ----------
  function renderAsk() {
    const box = $('ask');
    if (roundModal) {
      const r = roundModal.r, many = (r.of || G.opts.rounds || 1) > 1, last = r.round >= (r.of || G.opts.rounds || 1);
      const gap = r.gap != null ? r.gap : Math.abs(r.fs.G - r.fs.R);
      // 並びは、ラウンドを重ねるときは合計、1ラウンドならこのラウンドの得点の多い順 / order by total (or by this round)
      const key = x => (many ? x.total : x.got);
      const rows = r.rows.slice().sort((a, b) => key(b) - key(a));
      const top = rows.length ? key(rows[0]) : 0, tops = rows.filter(x => key(x) === top);
      // なぜそのまま／半分になったか / why full or half
      const why = x => {
        const full = x.full != null ? x.full : x.got === x.score;
        if (x.loy === 'M') return full ? T(`傭兵：差が${gap}点（25点未満）なのでそのまま`, `Mercenary: gap ${gap} (< 25), full`) : T(`傭兵：差が${gap}点（25点以上）なので半分`, `Mercenary: gap ${gap} (25+), half`);
        return full ? T(`${FJ(x.loy)}が勝ったのでそのまま`, `${FJ(x.loy)} won: full`) : T(`${FJ(x.loy)}が負けたので半分（切り捨て）`, `${FJ(x.loy)} lost: half (rounded down)`);
      };
      const inner = x => x.cx ? T(`<span class="small">（戦闘など ${x.score - x.cx}・コンプレックス ${x.cx}）</span>`, `<span class="small"> (battles etc. ${x.score - x.cx}, complexes ${x.cx})</span>`) : '';
      const rank = x => rows.filter(y => key(y) > key(x)).length + 1;
      const head = last
        ? (tops.length === 1 ? T(`ゲームの勝者：<b>${esc(E.pn(G, tops[0].seat, LANG))}</b>（${top}点）`, `Winner: <b>${esc(E.pn(G, tops[0].seat, LANG))}</b> (${top} pts)`)
          : T(`${tops.map(x => esc(E.pn(G, x.seat, LANG))).join('・')} が ${top}点で同点（最後に手番が来た人が勝ち）`, `${tops.map(x => esc(E.pn(G, x.seat, LANG))).join(', ')} tie on ${top} (the one whose turn came last wins)`))
        : T(`今の1位：<b>${tops.map(x => esc(E.pn(G, x.seat, LANG))).join('・')}</b>（${top}点）`, `Leading: <b>${tops.map(x => esc(E.pn(G, x.seat, LANG))).join(', ')}</b> (${top} pts)`);
      box.innerHTML = `<h2>${many ? T(`第${r.round}ラウンドの結果（全${r.of || G.opts.rounds}ラウンド）`, `Round ${r.round} of ${r.of || G.opts.rounds}: results`) : T('ラウンドの結果', 'Round results')}</h2>
        <p>① ${T('陣営の勝ち負け', 'Faction result')}：<span class="gov">${T('政府軍', 'Government')} ${r.fs.G}点</span> ${T('対', 'vs')} <span class="reb">${T('反政府軍', 'Rebels')} ${r.fs.R}点</span> → <b>${FJ(r.win)}${T('の勝ち', ' win')}</b>（${T(`差 ${gap}点`, `gap ${gap}`)}）</p>
        <p>② ${T('各プレイヤーの得点', "Each player's points")}：${T('個人点を、自分の忠誠の陣営が勝ったか負けたかで、そのまま／半分にします。', 'Personal points are kept in full or halved, depending on whether your loyalty\'s faction won.')}</p>
        <table class="t"><tr><th>${T('順位', 'Rank')}</th><th>${T('プレイヤー', 'Player')}</th><th>${T('本当の忠誠', 'True loyalty')}</th><th>${T('個人点', 'Personal')}</th><th>${T('そのまま／半分', 'Full / half')}</th><th>${T('このラウンドの得点', 'This round')}</th>${many ? `<th>${T('合計', 'Total')}</th>` : ''}</tr>
        ${rows.map(x => `<tr${x.seat === me() ? ' class="mine"' : ''}><td>${rank(x)}</td><td>${esc(E.pn(G, x.seat, LANG))}${x.seat === me() ? T('（あなた）', ' (you)') : ''}</td><td>${FJ(x.loy)}</td><td>${x.score}${inner(x)}</td><td>${why(x)}</td><td><b>${x.got}</b></td>${many ? `<td><b>${x.total}</b></td>` : ''}</tr>`).join('')}</table>
        <p>${head}</p>
        <button class="main" id="rOk" data-auto="1">${T('次へ', 'Next')}</button>`;
      box.classList.add('show', 'big');
      $('rOk').onclick = () => { const m = roundModal; roundModal = null; box.classList.remove('show'); m.res(); render(); };
      return;
    }
    box.classList.remove('big');
    if (!pending || pending.kind === 'initialDeploy') { box.classList.remove('show'); box.innerHTML = ''; return; }
    const { kind, ctx } = pending;
    const gtx = id => { const g = E.grp(G, id); return g ? esc(E.gtext(G, g, LANG)) : ''; };
    const yesno = (q) => `<p>${q}</p><button class="main opt" data-v="1">${T('はい', 'Yes')}</button><button class="opt" data-v="0" data-auto="1">${T('いいえ', 'No')}</button>`;
    let h = '';
    switch (kind) {
      case 'combat': case 'post': {
        h = `<h2>${kind === 'combat' ? T('戦闘でカードを使いますか', 'Play a card in this battle?') : T('戦闘の直後：カードを使いますか', 'Right after the battle: play a card?')}</h2>`;
        const inBW = !!(BT && BT.kind === 'battle'); // 戦闘の窓の中では説明の文を出さない / no explanatory lines inside the battle window
        if (ctx.title && !inBW) h += `<p>${esc(B(ctx.title))}</p>`;
        if (kind === 'combat' && !inBW) h += `<p class="small">${T(`基本値（サイを除く）：攻撃 ${E.attBase(ctx.A)} 対 防御 ${E.defBase(ctx.Dd)}`, `Base values (without dice): attack ${E.attBase(ctx.A)} vs defense ${E.defBase(ctx.Dd)}`)}</p>`;
        else if (kind === 'post') h += `<p>${T(`この戦闘の得点：${ctx.pts}（プレイヤー${ctx.winSeat}が得る）`, `Points of this battle: ${ctx.pts} (to Player ${ctx.winSeat})`)}</p>`;
        if (kind === 'combat' && window.GUASSIST && GUASSIST.battle) {
          // 選ぶものごとに、合計と見込み（サポートの正確な計算）/ totals and exact odds for every choice
          const me0 = me(), side = me0 === ctx.A.seat ? 'att' : (!ctx.Dd.un && me0 === ctx.Dd.seat) ? 'def' : 'x';
          const odds = eff => {
            const on = eff.filter(e => !e.off), dA = new Set(on.filter(e => e.side === 'att' && e.kind === 'double').map(e => e.cid)), dD = new Set(on.filter(e => e.side === 'def' && e.kind === 'double').map(e => e.cid));
            const sl = on.filter(e => e.kind === 'select').pop();
            const A2 = Object.assign({}, ctx.A, { units: ctx.A.units.map(u => Object.assign({}, u, { s: u.s * (dA.has(u.cid) ? 2 : 1) })) });
            let du = ctx.Dd.units; if (sl && du.some(u => u.cid === sl.cid)) du = du.filter(u => u.cid === sl.cid);
            const D2 = Object.assign({}, ctx.Dd, { units: du.map(u => Object.assign({}, u, { s: u.s * (dD.has(u.cid) ? 2 : 1) })) });
            const r = GUASSIST.summarize(GUASSIST.battle(A2, D2, 0, null, []), D2);
            const a = A2.units.reduce((t, u) => t + u.s, 0) + A2.mod - A2.iso, d = D2.un ? 10 : D2.units.reduce((t, u) => t + u.s, 0) + D2.mod + D2.df - D2.iso;
            const p = side === 'def' ? 1 - r.win : r.win;
            return { a, d, p, txt: T(`攻撃 ${a} 対 防御 ${d}（＋各サイ）→ ${side === 'def' ? '守れる' : side === 'att' ? '勝てる' : '攻撃側が勝つ'} ${Math.round(p * 100)}%`, `attack ${a} vs defense ${d} (+ each die) → ${side === 'def' ? 'hold' : side === 'att' ? 'win' : 'attacker wins'} ${Math.round(p * 100)}%`) };
          };
          const base = odds(ctx.eff || []);
          h += ctx.opts.map((o, i) => {
            let t;
            if (o.t === 'infRetreat') t = T('戦闘の前に退却（戦闘なし）', 'retreat before the battle (no battle)');
            else {
              const e2 = (ctx.eff || []).map(e => Object.assign({}, e));
              if (o.t === 'ambDouble' || o.t === 'armsDouble') e2.push({ side: o.side, kind: 'double', cid: o.cid });
              else if (o.t === 'ambSelect') e2.push({ side: o.side, kind: 'select', cid: o.cid });
              else if (o.t === 'infCancel' && e2[o.idx]) e2[o.idx].off = true;
              const r = odds(e2);
              t = r.txt + (Math.round(r.p * 1000) === Math.round(base.p * 1000) ? T('（使っても結果は変わらない）', ' (no change in the result)') : '');
            }
            return `<button class="opt" data-v="${i}">${esc(B(o.label))} → ${esc(t)}</button>`;
          }).join('');
          h += `<button class="opt main" data-v="-1" data-auto="1">${T('使わない', 'No card')}：${esc(base.txt)}</button>`;
        } else {
        h += ctx.opts.map((o, i) => `<button class="opt" data-v="${i}">${esc(B(o.label))}</button>`).join('');
        h += `<button class="opt main" data-v="-1" data-auto="1">${T('使わない', 'No card')}</button>`;
        }
        break;
      }
      case 'acceptRetreat': h = `<h2>${T('退却', 'Retreat')}</h2>` + yesno(T(`プレイヤー${ctx.by}が密告者を使いました。あなたのグループ ${gtx(ctx.gid)} を退却させますか（手札に戻ります）。`, `Player ${ctx.by} played Informant. Retreat your group ${gtx(ctx.gid)} (cards return to hand)?`)); break;
      case 'losses': {
        const v = c => `${E.cname(c.cid, LANG, ctx.fac)}（${T('損失', 'loss')} ${c.v}${T('・相手の得点 ', ', gives ')}${c.p}${LANG === 'en' ? ' pts' : '点'}）`;
        h = `<h2>${T(`損失 ${ctx.need} を選んでください`, `Choose losses totalling ${ctx.need}`)}</h2><p class="small">${T('合計が損失以上で、余計なカードを含まない組を選びます。リーダーは損失1として数えます。', 'Pick cards whose total is at least the loss without any extra card. A leader counts as 1.')}</p>`;
        h += ctx.cands.map(c => `<label style="display:block"><input type="checkbox" data-loss="${c.cid}"> ${esc(v(c))}</label>`).join('');
        h += `<div id="lossErr"></div><button class="main" id="lossOk">${T('決定', 'OK')}</button><button id="lossAuto" data-auto="1">${T('おまかせ（相手の得点が一番少ない組）', 'Automatic (fewest points to the opponent)')}</button>`;
        break;
      }
      case 'garrison': {
        h = `<h2>${T('占拠したコンプレックスに守備隊を入れますか', 'Garrison the captured Complex?')}</h2><p>${gtx(ctx.cgid)}</p>`;
        for (const id of ctx.from) { const g = E.grp(G, id); if (!g) continue;
          for (const u of g.u) h += `<button class="opt" data-gu="${u}">${esc(T('ユニットを入れる：', 'Garrison unit: ') + E.cname(u, LANG, g.fac))}</button>`;
          if (g.ld != null) h += `<button class="opt" data-gl="${g.ld}">${esc(T('リーダーを入れる：', 'Garrison leader: ') + E.cname(g.ld, LANG, g.fac))}</button>`; }
        h += `<button class="opt main" data-v="-1" data-auto="1">${T('入れない', 'No garrison')}</button>`;
        break;
      }
      case 'armorPick': h = `<h2>${T('機甲部隊が攻撃してきます。受けるユニットを選んでください', 'The Armor Column attacks. Choose the unit that is attacked')}</h2>` + ctx.units.map((u, i) => `<button class="opt"${i === 0 ? ' data-auto="1"' : ''} data-u="${u}">${esc(E.cname(u, LANG, 'R'))}</button>`).join(''); break;
      case 'armorContinue': h = `<h2>${T('機甲部隊', 'Armor Column')}</h2>` + yesno(T('同じグループへの攻撃を続けますか。', 'Continue attacking the same group?')); break;
      case 'complexPlace': h = `<h2>${T('引いたコンプレックスをどこに置きますか', 'Where does the drawn Complex go?')}</h2>` + ctx.opts.map(id => `<button class="opt" data-g="${id}">${gtx(id)}</button>`).join('') + `<button class="opt main" data-v="-1" data-auto="1">${T('単独で配備（政府軍の支配）', 'Deploy alone (Government control)')}</button>`; break;
      case 'revolution': {
        const opt = ctx.elig.map(x => `<option value="${x}">${esc(E.pn(G, x, LANG))}</option>`).join('');
        h = `<h2>${T('革命', 'Revolution')}</h2><p>${T('2人の忠誠マーカーを交換できます（しなくてもよい）。', 'You may swap the loyalty markers of two players (optional).')}</p>
          <p><select id="sw1"><option value="">${T('交換しない', 'no swap')}</option>${opt}</select> ⇄ <select id="sw2"><option value="">—</option>${opt}</select></p>`;
        if (ctx.gopts.length) h += `<p>${T('反政府軍に変える政府軍グループ（必ず1つ）：', 'Government group that turns Rebel (required):')}</p><select id="rvg">${ctx.gopts.map(id => `<option value="${id}">${gtx(id)}</option>`).join('')}</select>`;
        h += `<p><button class="main" id="rvOk" data-auto="1">${T('決定', 'OK')}</button></p>`;
        break;
      }
      case 'traitor': h = `<h2>${T('裏切り：対象を選んでください', 'Traitors: choose the target')}</h2>` + ctx.opts.map((id, i) => `<button class="opt"${i === 0 ? ' data-auto="1"' : ''} data-g="${id}">${gtx(id)}</button>`).join(''); break;
      case 'bodyguard': h = `<h2>${T('ボディーガード', 'Bodyguard')}</h2>` + yesno(T(`プレイヤー${ctx.by}があなたのリーダー（${gtx(ctx.gid)}）を狙っています。ボディーガードを使いますか。`, `Player ${ctx.by} targets your leader (${gtx(ctx.gid)}). Play Bodyguard?`)); break;
      case 'reconCounter': {
        h = `<h2>${T('偵察哨戒への待ち伏せ', 'Ambush vs. Recon Patrol')}</h2><p>${T('待ち伏せを使い、手札から反政府軍のユニット1枚（リーダーも可）を配備して、戦力2倍で偵察のグループを攻撃できます。', 'You may play Ambush: deploy one Rebel unit (leader optional) from hand and attack the recon group at double strength.')}</p>
          <p><select id="rcU">${ctx.units.map(u => `<option value="${u}">${esc(E.cname(u, LANG, 'R'))}</option>`).join('')}</select>
          <select id="rcL"><option value="">${T('リーダーなし', 'no leader')}</option>${ctx.leaders.map(u => `<option value="${u}">${esc(E.cname(u, LANG, 'R'))}</option>`).join('')}</select></p>
          <button class="main" id="rcOk">${T('反撃する', 'Counter')}</button><button class="opt" data-v="-1" data-auto="1">${T('反撃しない', 'No counter')}</button>`;
        break;
      }
      case 'reconTake': {
        h = `<h2>${T(`偵察哨戒：プレイヤー${ctx.target}の手札`, `Recon Patrol: Player ${ctx.target}'s hand`)}</h2><p>${T('取れるカード（武器庫・待ち伏せ・暗殺）だけを見せます。', 'Only the eligible cards (Arms Cache, Ambush, Assassin) are shown.')}</p>`;
        h += ctx.cards.map((c, i) => `<div>${cardH(c, { zone: 'x' })} <button class="opt"${i === 0 ? ' data-auto="1"' : ''} data-take="${c}">${T('もらう', 'Take')}</button><button class="opt" data-drop="${c}">${T('捨てさせる', 'Discard')}</button></div>`).join('');
        h += `<button class="opt" data-v="-1">${T('何もしない', 'Nothing')}</button>`;
        break;
      }
      case 'tradeAnswer': h = tradeAnswerH(ctx); break;
      case 'tradeChoose': h = tradeChooseH(ctx); break;
      case 'tradeReturn': h = tradeReturnH(ctx); break;
      default: h = `<h2>${esc(kind)}</h2><button class="opt" data-v="-1" data-auto="1">OK</button>`;
    }
    box.innerHTML = h; box.classList.add('show');
    const map = { 'combat': v => (v < 0 ? null : v), 'post': v => (v < 0 ? null : v), 'acceptRetreat': v => v === 1, 'armorContinue': v => v === 1, 'bodyguard': v => v === 1 };
    box.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { const v = +b.dataset.v; finish(map[kind] ? map[kind](v) : null); }; });
    box.querySelectorAll('[data-u]').forEach(b => { b.onclick = () => finish(+b.dataset.u); });
    box.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => finish(+b.dataset.g); });
    box.querySelectorAll('[data-gu]').forEach(b => { b.onclick = () => finish({ u: +b.dataset.gu, ld: null }); });
    box.querySelectorAll('[data-gl]').forEach(b => { b.onclick = () => finish({ u: null, ld: +b.dataset.gl }); });
    box.querySelectorAll('[data-take]').forEach(b => { b.onclick = () => finish({ cid: +b.dataset.take, take: true }); });
    box.querySelectorAll('[data-drop]').forEach(b => { b.onclick = () => finish({ cid: +b.dataset.drop, take: false }); });
    if (kind === 'losses') {
      $('lossAuto').onclick = () => finish(E.autoLoss(ctx.cands, ctx.need));
      $('lossOk').onclick = () => {
        const chosen = [...box.querySelectorAll('[data-loss]')].filter(x => x.checked).map(x => +x.dataset.loss);
        const okf = E.minimalLoss(ctx.cands, ctx.need);
        if (!okf(ctx.cands.filter(c => chosen.includes(c.cid)))) { $('lossErr').innerHTML = `<div class="warn">${T('その組では足りないか、余計なカードが入っています。', 'That set is too small or includes an extra card.')}</div>`; return; }
        finish(chosen);
      };
    }
    if (kind === 'revolution') $('rvOk').onclick = () => {
      const a = $('sw1').value, b = $('sw2').value;
      finish({ swap: a && b && a !== b ? [+a, +b] : null, gid: $('rvg') ? +$('rvg').value : null });
    };
    if (kind === 'tradeAnswer' || kind === 'tradeChoose' || kind === 'tradeReturn') tradeAskWire(kind, ctx, box);
    if (kind === 'reconCounter') $('rcOk').onclick = () => finish({ u: +$('rcU').value, ld: $('rcL').value ? +$('rcL').value : null });
  }

  // ---------- セーブとロード / save and load ----------
  $('btnSave').onclick = () => {
    if (!G || !SNAP) { alert(T('まだセーブするものがありません。', 'Nothing to save yet.')); return; }
    const g = JSON.parse(SNAP), d = new Date(), p = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
    const name = (LANG === 'ja' ? `ゲリラ_${g.n}人_第${g.round}ラウンド_第${g.turnNo + 1}手番_${stamp}.json` : `guerilla_${g.n}p_round${g.round}_turn${g.turnNo + 1}_${stamp}.json`);
    const text = JSON.stringify({ app: SAVE_APP, v: 1, savedAt: d.toISOString(), game: g });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    alert(T('セーブしました（今の手番の始めの状態です）。', 'Saved (the state at the start of the current turn).'));
  };
  $('btnLoad').onclick = () => $('fileLoad').click();
  $('fileLoad').onchange = () => {
    const f = $('fileLoad').files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      let o = null;
      try { o = JSON.parse(rd.result); } catch (e) { o = null; }
      $('fileLoad').value = '';
      if (!o || o.app !== SAVE_APP || !o.game || !o.game.P) { alert(T('ゲリラ AI対戦のセーブではありません。', 'This is not a Guerilla vs AI save file.')); return; }
      if (G && !G.over && !confirm(T('今の対局をやめて、このセーブを読み込みますか。', 'Abandon the current game and load this save?'))) return;
      localStorage.setItem(SAVE_KEY, JSON.stringify(o.game));
      sessionStorage.setItem('guerilla-ai-autoresume', '1');
      location.reload();
    };
    rd.readAsText(f);
  };
  function newGame() {
    if (G && !G.over && !confirm(T('今の対局をやめて、新しいゲームを始めますか。', 'Abandon the current game and start a new one?'))) return;
    localStorage.removeItem(SAVE_KEY);
    location.href = location.pathname;
  }
  $('btnNew').onclick = newGame;
  // 1つ前に戻る：自分の手番の中で、最後の行動の前の状態に戻す（サイと山札の順も戻るので、同じ行動なら同じ結果）
  // undo: restore the state before the last own action in this turn (the dice/deck sequence is restored too)
  $('btnUndo').onclick = () => {
    if (!UNDO.length || !humanResolve || busy || pending) return;
    const g = JSON.parse(UNDO.pop());
    for (const k of Object.keys(G)) delete G[k];
    Object.assign(G, g);
    SNAP = JSON.stringify(G); try { localStorage.setItem(SAVE_KEY, SNAP); } catch (e) { /* 容量不足は無視 */ }
    CHG.clear(); ARW = null; lastErr = null; pick = null; clearSel(); resetSnaps();
    renderLogAll(); render();
  };

  // ---------- 試験用（?autotest=ai | human）/ test hooks ----------
  function finishTest() {
    const hs = G && G.human, hl = G ? G.log.filter(e => hs != null && e.cls !== 'ai' && (e.en.startsWith(`Player ${hs}: `) || e.en.startsWith(`Player ${hs} `))) : [];
    const kinds = {}; for (const e of hl) { const k = (e.en.replace(/^Player \d+:? /, '').match(/^[A-Za-z.]+( [a-z]+)?/) || ['?'])[0]; kinds[k] = (kinds[k] || 0) + 1; }
    const battles = G ? G.log.filter(e => hs != null && e.en.startsWith(`[Battle] [G`) && e.en.slice(0, 40).includes(` P${hs} `)).length : 0;
    // 書き出した記録に、ほかの席だけの秘密の行が入っていないか / exported log must hold no other seat's private lines
    const txt = G ? E.logText(G, hs, LANG) : '';
    const leak = G ? G.log.filter(e => e.priv != null && e.priv !== hs && !G.log.some(p => (p.priv == null || p.priv === hs) && p[LANG] === e[LANG]) && txt.includes(e[LANG])).length : 0;
    const mine = G && hs != null ? G.log.filter(e => e.priv === hs).every(e => txt.includes(e[LANG])) : true;
    const trades = G ? { offers: G.log.filter(e => / offers a trade/.test(e.en)).length, done: G.log.filter(e => /^Trade done/.test(e.en)).length, humanOffers: window.__tradeOffers || 0, humanAnswers: window.__tradeAnswers || 0, humanAccepts: window.__tradeAccepts || 0 } : null;
    const res = { lang: LANG, declChanges: G.log.filter(e => /^decl/.test(e.cls) && e.ja.startsWith(`プレイヤー${me()} `)).length, reqPosted: G.log.filter(e => /^req/.test(e.cls) && e.ja.startsWith(`プレイヤー${me()} の頼み`)).length, reqAnsweredByAll: G.log.filter(e => /^req/.test(e.cls) && /応えました/.test(e.ja)).length, estBreakdownOpened: !!window.__estDet, pickDiscards: window.__pickDiscards || 0, banners: window.__banners || 0, battleWindows: window.__battles || 0, changeWindows: window.__changes || 0, rollPresses: window.__rolls || 0, trades, logLeak: leak, logMineKept: mine, logBlocks: document.querySelectorAll('#log .blk').length, logChars: txt.length, resumedFrom: window.__resumedFrom, uiAttackClicks: window.__uiAttacks || 0, humanBattles: battles, humanActs: hl.length, humanKinds: kinds, asks: window.__asks || 0, over: !!(G && G.over), turns: G && G.turnNo, result: G && G.result, err: window.__err || '', assistErr: window.__assistErr || '', audit: G ? E.audit(G) : ['no game'], logLines: $('log').childNodes.length };
    document.title = 'TESTDONE ' + JSON.stringify(res);
    const pre = document.createElement('pre'); pre.id = 'testResult'; pre.textContent = JSON.stringify(res); document.body.appendChild(pre);
  }
  window.addEventListener('error', e => { window.__err = (window.__err || '') + e.message + ' @' + e.lineno + '\n'; });
  window.addEventListener('unhandledrejection', e => { window.__err = (window.__err || '') + 'rej: ' + (e.reason && e.reason.stack || e.reason) + '\n'; });
  function testDriver() {
    // 人の席をスクリプトで動かす：画面のボタンを押すだけ / drive the human seat only by clicking UI elements
    let rnd = (+QS.get('seed') || 7) >>> 0;
    const r = n => { rnd = (rnd * 1103515245 + 12345) >>> 0; return rnd % n; };
    let acts = 0, lastTurn = -1;
    const click = el => el && el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    setInterval(() => {
      if (!G) return;
      if (QS.get('pause') && G.turnNo >= +QS.get('pause') && humanResolve) return; // 画面写真用に止める / stop for screenshots
      const ask = $('ask');
      if (window.__hold && $('ask').closest('#battle') && $('ask').classList.contains('show') && !window.__askShot) return; // 画面写真のため / held for a screenshot
      if (nextWait && !window.__holdNext) { window.__nextPress = (window.__nextPress || 0) + 1; click($('nextTurnBtn')); return; }
      if (BAN && window.__hold) return;
      if (BAN && banDone) { window.__banners = (window.__banners || 0) + 1; if ($('banNext')) click($('banNext')); else banDone(); return; }
      if (BT && BT.wait && window.__hold) return; // 画面写真のため外から押す / held for screenshots
      if (BT && BT.wait) { window.__btClicks = (window.__btClicks || 0) + 1; if (BT.kind === 'battle') window.__battles = (window.__battles || 0) + (BT.wait.key === 'next' ? 1 : 0); if (BT.kind === 'change' && BT.wait.key === 'next') window.__changes = (window.__changes || 0) + 1; if (BT.wait.key === 'roll') window.__rolls = (window.__rolls || 0) + 1; click($('btRoll') || $('btNext')); return; }
      if (G.over && !ask.classList.contains('show')) return;
      if (ask.classList.contains('show')) {
        // トレードの見返り：半分は求められたカードを出す / trade answer: half the time give a wanted card
        const tq = [...ask.querySelectorAll('[data-tq]')];
        if (tq.length && r(2) === 0) { click(tq[r(tq.length)]); return; }
        const tc = [...ask.querySelectorAll('[data-tc]')];
        if (tc.length && r(2) === 0) { click(tc[r(tc.length)]); return; }
        if ($('taOk') && r(6) === 0) { const ss = [...ask.querySelectorAll('[data-as]')]; if (ss.length) { ss[r(ss.length)].checked = true; const dd = ask.querySelectorAll('[data-ad]'); if (dd.length && r(2) === 0) dd[r(dd.length)].checked = true; click($('taOk')); return; } }
        const opts = [...ask.querySelectorAll('button')].filter(b => !b.disabled && b.id !== 'taOk');
        const auto = ask.querySelector('[data-auto]');
        click(r(3) === 0 && opts.length ? opts[r(opts.length)] : auto || opts[0]);
        return;
      }
      if (pending && pending.kind === 'initialDeploy' && QS.get('holdinit') && !window.__initShot) return; // 画面写真用 / held for a screenshot
      if (pending && pending.kind === 'initialDeploy') {
        const s = me(), hand = G.P[s].hand.filter(c => !plan.some(p => p.cards.includes(c)));
        const cx = hand.find(c => E.K(c) === 'complex');
        if (cx != null) { sel.hand.clear(); sel.hand.add(cx); click($('mkG')); return; }
        const ld = hand.find(c => E.K(c) === 'leader'), u = hand.find(c => E.K(c) === 'unit');
        if (ld != null && u != null && !plan.some(p => p.fac === 'R')) { sel.hand.clear(); sel.hand.add(ld); sel.hand.add(u); click($('mkR')); return; }
        click($('okInit')); return;
      }
      if (humanResolve && !busy) {
        // トレードの申し出を作る / fill in and send a trade offer
        if (trd) {
          const ts = [...$('panel').querySelectorAll('[data-ts]')], tw = [...$('panel').querySelectorAll('[data-tw]')];
          if (!ts.some(b => b.checked) && ts.length) { const b = ts[r(ts.length)]; b.checked = true; b.dispatchEvent(new Event('change')); }
          const td = [...$('panel').querySelectorAll('[data-td]')]; if (td.length && r(3) === 0) { const b = td[r(td.length)]; b.checked = true; b.dispatchEvent(new Event('change')); }
          if (tw.length && r(2) === 0) { const b = tw[r(tw.length)]; if (!b.checked) { b.checked = true; b.dispatchEvent(new Event('change')); } }
          click(r(10) === 0 ? $('trCancel') : $('trOk')); return;
        }
        // 自分の吹き出しを決める（最初の1回）/ set my bubble once
        // 表明を変える・頼みを出す・見積もりの内訳を開く / change the declaration, post a request, open an estimate breakdown
        // 設定の小窓から：表明を変える・頼みを出す・欲しいものを決める / via the Edit… popup: declaration, requests, wants
        const openEd = () => { if (!$('edPop')) click($('seatEdit')); };
        if ((window.__declN || 0) < 2 && $('seatEdit') && G.turnNo > 2 + 20 * (window.__declN || 0)) { window.__declN = (window.__declN || 0) + 1; openEd(); const d = $('myDecl'); d.value = ['G', 'R', 'M'][r(3)]; d.dispatchEvent(new Event('change', { bubbles: true })); click($('edClose')); return; }
        if ((window.__reqN || 0) < 3 && $('seatEdit') && G.turnNo > 4 + 15 * (window.__reqN || 0)) { window.__reqN = (window.__reqN || 0) + 1; openEd(); const sl = $('reqSel'); sl.selectedIndex = r(sl.options.length); click($('reqAdd')); click($('edClose')); return; }
        if (!window.__estOpened && document.querySelector('.pie[data-est]') && G.turnNo > 10) { window.__estOpened = 1; const pe = document.querySelectorAll('.pie[data-est]'); click(pe[1] || pe[0]); window.__estDet = !!document.querySelector('.estd'); click(document.querySelector('.estd .px')); return; }
        if (!window.__bubSet && $('seatEdit')) { window.__bubSet = 1; openEd(); const bx = [...document.querySelectorAll('[data-bw]')].filter(b => ['arms', 'armor', 'leader'].includes(b.dataset.bw)); bx.slice(0, 2).forEach(b => { b.checked = true; click(b); }); click($('edClose')); return; }
        // 行動を先に選ぶ道：捨てる→カード→決定 / action-first path: Discard → card → OK
        if (pick && pick.type === 'discard') {
          const hc = [...document.querySelectorAll('#hand [data-cid]')];
          if (!sel.hand.size && hc.length) { click(hc[r(hc.length)]); return; }
          if ($('pickOk') && !$('pickOk').disabled) { window.__pickDiscards = (window.__pickDiscards || 0) + 1; click($('pickOk')); return; }
          click($('pickNo')); return;
        }
        if (pick) { click($('pickNo')); return; }
        // 行動はフェイズのボタンの下にある：ときどき先のフェイズへ / actions live under the phase buttons: sometimes move on
        if (r(6) === 0) { const pb = [...$('panel').querySelectorAll('.phb:not([disabled])')]; if (pb.length) { click(pb[r(pb.length)]); return; } }
        const dBtn = $('panel').querySelector('[data-act="discard"]:not([disabled])');
        if (dBtn && G.P[me()].hand.length >= E.cap(G, me()) && r(3) === 0) { click($('clrSel')); click(dBtn); return; }
        if (!dBtn && $('phE') && !$('phE').disabled && G.P[me()].hand.length >= E.cap(G, me()) && r(4) === 0) { click($('phE')); return; }
        if (G.turnNo !== lastTurn) {
          lastTurn = G.turnNo; acts = 0;
          // 手番の始めに、攻撃できる組を探して攻撃する / first try an attack
          const nMy = document.querySelectorAll('.pl.me [data-ghead]').length, nOt = document.querySelectorAll('.pl:not(.me) .grp [data-cid]').length;
          for (let i = 0; i < nMy; i++) for (let j = 0; j < nOt; j++) {
            click($('clrSel'));
            click(document.querySelectorAll('.pl.me [data-ghead]')[i]);
            click(document.querySelectorAll('.pl:not(.me) .grp [data-cid]')[j]);
            const atk = [...$('panel').querySelectorAll('[data-ok]')].find(b => /^B /.test(b.textContent) && /攻撃|attacks/.test(b.textContent));
            if (atk) { window.__uiAttacks = (window.__uiAttacks || 0) + 1; click(atk); return; }
          }
          click($('clrSel'));
          return;
        }
        const s = me();
        if (acts++ > 14 || G.turn.ended) { click($('endTurn')); return; }
        // 攻撃を試したあとで、ときどきトレードを申し出る / after the attack attempt, sometimes offer a trade
        if ($('openTrade') && !$('openTrade').disabled && window.__trTurn !== G.turnNo && r(4) === 0) {
          window.__trTurn = G.turnNo;
          const bubs = [...document.querySelectorAll('[data-bub]')];
          click(bubs.length && r(2) === 0 ? bubs[r(bubs.length)] : $('openTrade')); return;
        }
        const cardsEl = [...document.querySelectorAll('#hand [data-cid]')];
        const myG = [...document.querySelectorAll('.pl.me [data-ghead]')];
        const other = [...document.querySelectorAll('.pl:not(.me) .grp [data-cid]')];
        let k = r(7);
        if (k === 6) { // 自分のグループと相手のグループを選ぶ / pick own group + target
          if (myG.length && other.length) {
            const mi = r(myG.length), oi = r(other.length);
            click($('clrSel'));
            click(document.querySelectorAll('.pl.me [data-ghead]')[mi]);
            click(document.querySelectorAll('.pl:not(.me) .grp [data-cid]')[oi]);
            k = 4;
          } else k = 0;
        }
        if (k === 0 && cardsEl.length) click(cardsEl[r(cardsEl.length)]);
        else if (k === 1 && myG.length) click(myG[r(myG.length)]);
        else if (k === 2 && other.length) click(other[r(other.length)]);
        else if (k === 3) click($('clrSel'));
        else {
          const btns = [...$('panel').querySelectorAll('[data-ok]')].concat([...$('panel').querySelectorAll('[data-act="ambush"]:not([disabled]),[data-act="barracks"]:not([disabled]),[data-act="port"]:not([disabled])')].filter(() => r(4) === 0));
          const pref = btns.filter(b => /^[BC] /.test(b.textContent));
          const draw = $('panel').querySelector('[data-act="draw"]:not([disabled])') || (r(3) === 0 && $('phF') && !$('phF').disabled ? $('phF') : null);
          if (pref.length && r(3) !== 0) click(pref[r(pref.length)]);
          else if (draw && r(2) === 0) click(draw);
          else if (btns.length) click(btns[r(btns.length)]);
          else click($('endTurn'));
        }
        void s;
      }
    }, 5);
  }

  // ---------- 始め / boot ----------
  applyLang();
  if (TEST === 'ai' || TEST === 'human') {
    const n = +QS.get('n') || 4, seat = TEST === 'human' ? (+QS.get('seat') || 2) : null;
    if (QS.get('lang')) LANG = QS.get('lang');
    applyLang();
    const g = E.newGame({ n, human: seat, dealer: 1, seed: +QS.get('seed') || 1, opts: { rounds: +QS.get('rounds') || 1, cheat: QS.get('cheat') === '1' } });
    if (QS.get('banner')) { window.__hold = true; window.__banHold = true; window.__askShot = true; } // 知らせの試験：外から［次へ］を押す / overlay test: Next pressed from outside
    if (TEST === 'human') testDriver();
    startGame(g);
  } else if (TEST === 'resume') {
    showSetup();
    const saved = localStorage.getItem(SAVE_KEY);
    window.__resumedFrom = saved ? JSON.parse(saved).turnNo : -1;
    testDriver();
    if ($('resume')) $('resume').dispatchEvent(new MouseEvent('click', { bubbles: true })); else finishTest();
  } else if (sessionStorage.getItem('guerilla-ai-autoresume') && localStorage.getItem(SAVE_KEY)) {
    sessionStorage.removeItem('guerilla-ai-autoresume');
    startGame(JSON.parse(localStorage.getItem(SAVE_KEY)));
  } else showSetup();
})();
