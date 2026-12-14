// pg_llm.js — 装甲擲弾兵 API版（ユーザーの指示 2026-12-03「あちらにガチで組み込んで」）
//   hub.html?llm=1 の時だけ読み込む。AI 側の判断を Claude の API に考えさせる
//   全シナリオで働く（2026-12-07 から。作戦の手引きがあるのは「カーンの逆襲」（SCENARIO.id 2）と「サン・メール・エグリーズ」（3）。ほかは手引きなし）
//   強くなったかを見るため、対局の結果を「Claude の受け持ち」ごとに数える（AI 同士の対戦で Claude を片側に入れられる）
//   第1段: 移動（先攻の移動・射撃フェイズの移動、後攻の移動）
//     フェイズの初めに、AI 側の各スタックの行き先を Claude に聞き、これまでの AI の経路探索の代わりにその行き先へ向かう
//     行き先は、これまでの AI と同じ移動のきまり（移動力・地形・敵のいるヘクス・4ユニットまで）で確かめる
//     失敗した時・聞けなかったスタックは、これまでの AI のまま
//   API キーはこのブラウザにだけ保存する。判断の記録を残し、ファイルに保存できる
(function (global) {
  'use strict';
  const KEY = 'bulge-llm-api-key', MODEL = 'pg-llm-model', ON = 'pg-llm-on', LOG = 'pg-llm-log', SIDE = 'pg-llm-side', RESULTS = 'pg-llm-results';
  const PANEL_POS = 'pg-llm-panel-pos', PANEL_OPEN = 'pg-llm-panel-open';
  const SCEN = 2;
  const MODELS = [['claude-haiku-5-5', 'Haiku 5.5（安い）'], ['claude-sonnet-5-5', 'Sonnet 5.5（かしこい・高め）']];
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 保存できなくても続ける */ } };
  // 全シナリオで使う（ユーザーの指示 2026-12-07「そのすべてで API と接続して」）
  const scenarioOk = () => typeof SCENARIO !== 'undefined';
  const active = () => scenarioOk() && !!get(KEY) && get(ON) !== 'off';
  /** Claude が受け持つ側。人間対 AI なら AI 側、AI 同士なら設定した側 */
  function claudeSide() {
    if (typeof G === 'undefined') return null;
    if (G.gameMode === 'pvai') return G.playerSide === 'german' ? 'allied' : 'german';
    if (G.gameMode === 'aivai') return get(SIDE) || 'german';
    return null;
  }
  const claudeMoves = side => active() && claudeSide() === side;
  const total = { calls: 0, input: 0, output: 0 };
  let statusEl = null, reasonEl = null, logCountEl = null;

  // ---------- 記録
  const readLog = () => { try { return JSON.parse(localStorage.getItem(LOG) || '[]'); } catch (e) { return []; } };
  function record(entry) {
    const log = readLog(); log.push(entry);
    try { localStorage.setItem(LOG, JSON.stringify(log)); } catch (e) { say('記録がいっぱいです。「記録を保存」してから「記録を消す」を押してください。'); }
    showLogCount();
  }
  function showLogCount() { if (logCountEl) logCountEl.textContent = `記録 ${readLog().length}件`; }
  function saveLog() {
    const blob = new Blob([JSON.stringify({ format: 'pg-llm-log', version: 1, scenario: global.SCENARIO && SCENARIO.id, saved: new Date().toISOString(), entries: readLog() }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'pg-claude-kiroku-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- 画面（左下の小さな枠）
  function buildPanel() {
    const box = document.createElement('details');
    // 盤面のじゃまにならないよう、たたんでおける・見出しをつかんで好きな所へ動かせる（ユーザーの指示 2026-12-05）
    box.id = 'llm-panel'; box.open = get(PANEL_OPEN) === 'open';
    box.style.cssText = 'position:fixed;left:8px;bottom:44px;z-index:550;background:#fffdf5;color:#222;border:1px solid #887;border-radius:6px;padding:6px 10px;max-width:380px;font-size:13px;box-shadow:0 2px 6px rgba(0,0,0,.25)';
    box.innerHTML = `
      <summary style="cursor:pointer;font-weight:bold;white-space:nowrap"><span id="llm-grip" title="ここをつかんで動かせます" style="cursor:move;padding:0 6px 0 2px;user-select:none">⠿</span>Claude（API） <span id="llm-mini" style="font-weight:normal;font-size:12px;color:#555"></span></summary>
      <label style="display:block;margin-top:6px"><input type="checkbox" id="llm-on"> AI 側の判断を Claude に考えさせる</label>
      <label style="display:block;margin-top:6px">モデル <select id="llm-model"></select></label>
      <label style="display:block;margin-top:6px">AI 同士の時に Claude が受け持つ側 <select id="llm-side"><option value="german">ドイツ軍</option><option value="allied">イギリス軍</option></select></label>
      <label style="display:block;margin-top:6px">API キー <input id="llm-key" type="password" autocomplete="off" style="width:200px" placeholder="sk-ant-..."></label>
      <button id="llm-save" type="button" style="margin-top:6px">保存</button>
      <span style="font-size:11px;color:#666"> キーはこのブラウザにだけ保存されます</span>
      <div style="margin-top:6px"><span id="llm-log-count"></span>
        <button id="llm-log-save" type="button">記録を保存</button>
        <button id="llm-log-clear" type="button">記録を消す</button></div>
      <p id="llm-results" style="margin:6px 0 0;font-size:12px"></p>
      <button id="llm-results-clear" type="button" style="font-size:11px">戦績を消す</button>
      <p id="llm-status" style="margin:6px 0 0"></p>
      <p id="llm-reason" style="margin:4px 0 0;color:#444;white-space:pre-wrap;max-height:8em;overflow:auto"></p>`;
    document.body.appendChild(box);
    placePanel(box);
    box.addEventListener('toggle', () => { put(PANEL_OPEN, box.open ? 'open' : 'closed'); keepInside(box); });
    dragPanel(box, box.querySelector('#llm-grip'));
    const sel = box.querySelector('#llm-model');
    for (const [id, text] of MODELS) { const o = document.createElement('option'); o.value = id; o.textContent = text; sel.appendChild(o); }
    sel.value = get(MODEL) || MODELS[0][0];
    box.querySelector('#llm-on').checked = get(ON) !== 'off';
    box.querySelector('#llm-key').value = get(KEY);
    box.querySelector('#llm-save').addEventListener('click', () => {
      put(KEY, box.querySelector('#llm-key').value.trim()); put(MODEL, sel.value);
      put(ON, box.querySelector('#llm-on').checked ? 'on' : 'off');
      say(get(KEY) ? '保存しました。次の AI の手番から使います。' : 'キーが空です。これまでの AI で動きます。');
    });
    box.querySelector('#llm-on').addEventListener('change', e => put(ON, e.target.checked ? 'on' : 'off'));
    sel.addEventListener('change', () => put(MODEL, sel.value));
    const sideSel = box.querySelector('#llm-side');
    sideSel.value = get(SIDE) || 'german';
    sideSel.addEventListener('change', () => put(SIDE, sideSel.value));
    resultsEl = box.querySelector('#llm-results'); showResults();
    box.querySelector('#llm-results-clear').addEventListener('click', () => {
      if (global.confirm('カーンの逆襲の戦績を消します。')) { try { localStorage.removeItem(RESULTS); } catch (e) { /* 続ける */ } showResults(); }
    });
    logCountEl = box.querySelector('#llm-log-count'); showLogCount();
    box.querySelector('#llm-log-save').addEventListener('click', saveLog);
    box.querySelector('#llm-log-clear').addEventListener('click', () => {
      if (!readLog().length || global.confirm('記録を消します。先に「記録を保存」しましたか？')) {
        try { localStorage.removeItem(LOG); } catch (e) { /* 消せなくても続ける */ }
        showLogCount();
      }
    });
    statusEl = box.querySelector('#llm-status'); reasonEl = box.querySelector('#llm-reason');
    if (!scenarioOk()) say('API版は今「カーンの逆襲」と「サン・メール・エグリーズ」だけに対応しています。このシナリオはこれまでの AI で動きます。');
    else say(get(KEY) ? '待機中' : 'API キーを入れてください（入れるまではこれまでの AI で動きます）');
  }
  /** 前に置いた場所に戻す（なければ左下） */
  function placePanel(box) {
    let pos = null;
    try { pos = JSON.parse(get(PANEL_POS) || 'null'); } catch (e) { pos = null; }
    if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') {
      box.style.left = pos.left + 'px'; box.style.top = pos.top + 'px'; box.style.bottom = 'auto';
    }
    keepInside(box);
  }
  /** 画面の外に出ないようにする */
  function keepInside(box) {
    const r = box.getBoundingClientRect();
    if (box.style.top === '' || box.style.top === 'auto') return;
    const left = Math.min(Math.max(0, r.left), Math.max(0, window.innerWidth - r.width));
    const top = Math.min(Math.max(0, r.top), Math.max(0, window.innerHeight - Math.min(r.height, 40)));
    box.style.left = left + 'px'; box.style.top = top + 'px';
  }
  /** 見出しの印（⠿）をつかんで動かす。動かした所を覚える */
  function dragPanel(box, grip) {
    let start = null;
    grip.addEventListener('pointerdown', e => {
      const r = box.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
      grip.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    grip.addEventListener('pointermove', e => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      start.moved = true;
      box.style.bottom = 'auto';
      box.style.left = (start.left + dx) + 'px'; box.style.top = (start.top + dy) + 'px';
      keepInside(box);
    });
    const end = e => {
      if (!start) return;
      if (start.moved) put(PANEL_POS, JSON.stringify({ left: parseFloat(box.style.left), top: parseFloat(box.style.top) }));
      start = null;
    };
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    // 印をつかんだ時は、たたむ・開くをしない
    grip.addEventListener('click', e => e.preventDefault());
    window.addEventListener('resize', () => keepInside(box));
  }

  // ---------- 戦績（Claude の受け持ちごと。Claude を使わない対局も比べるために数える）
  let resultsEl = null;
  const readResults = () => { try { return JSON.parse(localStorage.getItem(RESULTS) || '[]'); } catch (e) { return []; } };
  function showResults() {
    if (!resultsEl) return;
    const rs = readResults();
    if (!rs.length) { resultsEl.textContent = 'カーンの逆襲の戦績: まだありません'; return; }
    const groups = {};
    for (const r of rs) {
      const k = r.claude ? `Claude が${r.claude === 'german' ? 'ドイツ軍' : 'イギリス軍'}` : `Claude なし（${r.mode === 'aivai' ? 'AI 同士' : '人間対 AI'}）`;
      const g = groups[k] = groups[k] || { n: 0, german: 0, allied: 0, draw: 0, bt: 0 };
      g.n++; g[r.winner || 'draw']++; g.bt += r.breakthrough || 0;
    }
    resultsEl.textContent = 'カーンの逆襲の戦績\n' + Object.entries(groups).map(([k, g]) =>
      `${k}: ${g.n}局 ドイツ勝ち${g.german}・イギリス勝ち${g.allied}・引き分け${g.draw}・平均突破${(g.bt / g.n).toFixed(1)}`).join('\n');
    resultsEl.style.whiteSpace = 'pre-wrap';
  }
  function recordResult() {
    if (typeof SCENARIO === 'undefined' || SCENARIO.id !== SCEN) return; // 戦績はカーンの逆襲だけ
    let res = null;
    try { res = pgVictoryResult(); } catch (e) { return; }
    const rs = readResults();
    rs.push({ at: new Date().toISOString(), mode: G.gameMode, claude: active() ? claudeSide() : null, model: get(MODEL) || MODELS[0][0],
      winner: res.winner, breakthrough: G.breakthroughCount || 0, player: G.playerSide });
    try { localStorage.setItem(RESULTS, JSON.stringify(rs)); } catch (e) { /* 続ける */ }
    showResults();
  }
  function say(text, reason) {
    if (statusEl) statusEl.textContent = text;
    // たたんでいる時も、今の様子が見出しの横でわかるようにする
    const mini = document.getElementById('llm-mini');
    if (mini) mini.textContent = text.length > 14 ? text.slice(0, 14) + '…' : text;
    if (reasonEl && reason !== undefined) reasonEl.textContent = reason;
  }
  function spent() {
    const sonnet = (get(MODEL) || '').indexOf('sonnet') >= 0;
    const [i, o] = sonnet ? [2, 10] : [0.10, 0.50];
    return `ここまで${total.calls}回・約${Math.round((total.input * i + total.output * o) / 1e6 * 150 * 10) / 10}円`;
  }

  // ---------- Claude に聞く
  const SYSTEM = 'あなたは戦術級ウォーゲーム「装甲擲弾兵」の熟練プレイヤーです。ヘクスは「列2桁＋行2桁」の番号です。' +
    'シナリオの勝利条件を最優先に考え、遮蔽地形（森林・林・町）を使い、敵の射程と視線に無防備にさらされる移動を避け、' +
    'スタックどうしで支え合い、敵の弱い所を突いてください。混乱（D/DD）したユニットは敵から離れて遮蔽地形で立て直します。' +
    '答えは指示された形の JSON だけで返してください。reason は日本語で3行以内です。候補にないものは指定できません。';
  // カーンの逆襲の作戦の手引き（シナリオ2のデータから）
  const GUIDE = {
    german: 'カーンの逆襲でのあなた（ドイツ軍）の作戦: 戦車と装甲車13ユニットが北端（画面の右端）の道路ヘクス5(3106)から入り、' +
      '6ターンのうちに7ユニット以上を地図の南端（画面の左端。突破地点の印のヘクス）から出せば勝ち。突破したユニットは盤から消えて数えられる。' +
      '時間が足りないので、止まって撃ち合うより道路を使って速く進むことが大事。イギリス軍の6ポンド対戦車砲（射程5）と、' +
      '第1ターンに来るイギリス戦車（M4・A27、射程4）の射線を避け、林・森林の陰を通って回り込む。' +
      'スタックをばらばらにせず、まとまって押し通す。進路をふさぐ敵だけを撃つ。',
    // イギリス軍の作戦はユーザーの考え方（2026-12-03）
    allied: 'カーンの逆襲でのあなた（イギリス軍）の作戦: ドイツ軍の戦車・装甲車13ユニットが北端（画面の右端）の道路ヘクス5(3106)から入り、' +
      '南端（画面の左端）へ抜けようとする。抜けるのを5ユニット以下に抑えれば勝ち（6なら引き分け）。\n' +
      '・一番の目的は、ドイツ軍の東西（画面の上下）の行き来を邪魔すること。いち早く地図の中央に出て、画面の上下の幅を射程に収め、ドイツ軍の横移動を射撃で邪魔する。\n' +
      '・移動は、ドイツ軍の行き先に先回りし、ドイツ軍と南端（画面の左端）の間に割り込むこと。\n' +
      '・できる限り見渡しのよい地形に入る。撃てる回数が増え、隣接されるまでの時間が稼げる。なるべく距離を取って撃てる位置を取る。' +
      '近距離で撃たれてオーバーランされるのが一番の愚策。混乱した部隊の逃げ場がなくなるのも問題になる。\n' +
      '・早く遮蔽地形に入れば、ダミーを置けてサプライズアタックができる。これを一番の動機にする。ドイツ軍と南端の間に割り込み、ダミーを早く積む。\n' +
      '・火力で劣るイギリス軍は集中運用が基本。分散するのは愚の骨頂。\n' +
      '・悠長に増援を待つ時間はイギリス軍にはない。\n' +
      '・丘の上は見渡しがよいが、ドイツ軍はたいていそちらへ行かないので、陣取っても無駄に近い。\n' +
      '・混乱した部隊はいち早く後方に下げて回復させ、早く戦線に戻す。\n' +
      // ユーザーの指示（2026-12-05）
      '・対戦車砲と同じヘクスにいる歩兵は動かさない（対戦車砲は突撃にとても弱く、歩兵は戦車にほぼ無力なので、スタックしたままのほうがお互いによい）。そのスタックは候補に出しません。\n' +
      // ユーザーの指示（2026-12-04）
      '・移動の基本は、ドイツ軍と画面の水平ライン（同じ行）を合わせ、ドイツ軍の行き先の先（画面の左、南端の方向）にある待ち伏せ地点へ、' +
      'ドイツ軍より先に着いてダミーを積むこと。2回の移動で着いてもよい。とにかく早くよい位置に着いてダミーを載せる。' +
      '「ライン上の待ち伏せ地点」が示されたスタックは、その中から target を1つ選ぶ（そこへ向かい、着いたら動かない）。\n' +
      '候補の「見渡し」は、そのヘクスから5ヘクス以内（イギリス軍の一番長い射程）で視線が通るヘクスの数、「上下」はそのうち画面の上下方向に何行分（全10行）を見渡せるかです。',
  };
  async function call(text) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': get(KEY), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: get(MODEL) || MODELS[0][0], max_tokens: 2500, system: SYSTEM, messages: [{ role: 'user', content: text }] }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body.error && body.error.message) || ('HTTP ' + res.status));
    total.calls++;
    total.input += (body.usage && body.usage.input_tokens) || 0;
    total.output += (body.usage && body.usage.output_tokens) || 0;
    const out = (body.content || []).map(c => c.text || '').join('');
    return JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
  }

  // ---------- 盤面を文章にする
  const sideName = s => s === 'german' ? 'ドイツ軍' : '連合軍';
  const enemyOf = s => s === 'german' ? 'allied' : 'german';
  const EXTRA_TERRAIN = { t: '町', c: '市街地', p: '平地', w: '林', r: '荒地', f: '森林' };
  const terrainName = hexId => { const t = getHexTerrain(hexId); return (typeof TERRAIN_NAMES !== 'undefined' && TERRAIN_NAMES[t]) || EXTRA_TERRAIN[t] || t || '?'; };
  const onRoad = hexId => !!(global.ROAD_MAP && ROAD_MAP[hexId]);
  const statusName = s => s === 'ok' ? '' : s === 'd' ? '・混乱(D)' : s === 'dd' ? '・混乱(DD)' : '・' + s;
  const unitText = u => `${u.name}(${u.type} 対人${u.fpSoft || 0}/対戦車${u.fpAT || 0} 射程${u.range || 0} 防御${u.def || 0} 移動${u.move != null ? u.move : 1} 士気${u.morale || 0}${statusName(u.status)}${u.marchMode ? '・移動隊形' : ''})`;
  const real = u => u.status !== 'eliminated' && u.type !== 'dummy' && pgOnMapSafe(u);
  function pgOnMapSafe(u) { return u.col >= 0 && u.col < MAP_CONFIG.cols && u.row >= 0 && u.row < MAP_CONFIG.rows; }
  function isExit(col, row, hexId) {
    try { if (global.SIDE_PARAMS && SIDE_PARAMS.german && SIDE_PARAMS.german.breakthroughCheck) return !!SIDE_PARAMS.german.breakthroughCheck(col, row); } catch (e) { /* 下で判定 */ }
    if (SCENARIO.id === 3) return hexId === '1610';
    if (SCENARIO.id === 2) return col <= 1 && row >= 1 && row <= 9;
    return false;
  }
  /** そのヘクスを撃てる敵（射程内で視線が通る） */
  function threatAt(side, col, row) {
    let n = 0, fp = 0;
    for (const e of testUnits) {
      if (e.side !== enemyOf(side) || !real(e) || e.status !== 'ok' || e.type === 'A' || e.marchMode || e.outOfAmmo) continue;
      if (hexDistance(e.col, e.row, col, row) > (e.range || 0)) continue;
      let los = false; try { los = hasLOS(e.col, e.row, col, row); } catch (err) { los = true; }
      if (!los) continue;
      n++; fp += (e.fpSoft || 0) + (e.fpAT || 0);
    }
    return { n, fp };
  }
  /** そのヘクスから range 以内で視線が通るヘクスの数と、見渡せる行（画面の上下）の数（イギリス軍の見渡し。2026-12-03）
   *  地形の見渡しを比べるため、ユニットの射程ではなくイギリス軍の一番長い射程（6ポンド対戦車砲の5）で数える */
  const VIEW_RANGE = 5;
  function viewFrom(range, col, row) {
    let n = 0;
    const rows = new Set();
    if (range <= 0) return { n, rows: 0 };
    for (let c = Math.max(0, col - range); c <= Math.min(MAP_CONFIG.cols - 1, col + range); c++) {
      for (let r = 0; r < MAP_CONFIG.rows; r++) {
        if ((c === col && r === row) || hexDistance(col, row, c, r) > range) continue;
        let los = false; try { los = hasLOS(col, row, c, r); } catch (err) { los = true; }
        if (!los) continue;
        n++; rows.add(r);
      }
    }
    return { n, rows: rows.size };
  }
  function header(side, phaseText) {
    const L = [];
    L.push(`シナリオ: ${SCENARIO.name}（${SCENARIO.date || ''}）${SCENARIO.description || ''}`);
    L.push(`勝利条件: ${SCENARIO.victory.german || ''} ／ ${SCENARIO.victory.allied || ''}${SCENARIO.victory.draw ? ' ／ ' + SCENARIO.victory.draw : ''}`);
    if (SCENARIO.victory && SCENARIO.victory.breakthroughTarget) L.push(`ドイツ軍の突破: 今${G.breakthroughCount || 0} / 目標${SCENARIO.victory.breakthroughTarget}`);
    if (SCENARIO.specialRules && SCENARIO.specialRules.length) L.push('特別ルール: ' + SCENARIO.specialRules.join('／'));
    try {
      const towns = Object.keys(TERRAIN_MAP).filter(h => ['t', 'c'].includes(getHexTerrain(h))).sort();
      if (towns.length) L.push('町・市街地のヘクス: ' + towns.join(' '));
    } catch (e) { /* 地図の一覧がなければ省く */ }
    L.push(`第${G.turn}ターン（全${SCENARIO.maxTurn}ターン）。あなたは${sideName(side)}。${phaseText}`);
    L.push(guideFor(side));
    L.push('');
    L.push(`敵（${sideName(enemyOf(side))}）のユニット:`);
    const byHex = {};
    for (const u of testUnits.filter(u => u.side === enemyOf(side) && real(u) && !STACK_EXEMPT_TYPES.includes(u.type))) (byHex[u.hexId] = byHex[u.hexId] || []).push(u);
    for (const [h, us] of Object.entries(byHex)) L.push(`- ${h}(${terrainName(h)}): ${us.map(unitText).join('、')}`);
    L.push('');
    return L;
  }

  // ---------- 移動: 行ける先（これまでの AI の経路探索と同じきまり）
  function reachable(side, stack, mp) {
    const start = { col: stack[0].col, row: stack[0].row }, startKey = start.col + ',' + start.row;
    const visited = { [startKey]: { cost: 0, prev: null, col: start.col, row: start.row } };
    const queue = [{ col: start.col, row: start.row, cost: 0 }];
    const moving = stack.filter(u => u.status !== 'eliminated' && !STACK_EXEMPT_TYPES.includes(u.type)).length;
    while (queue.length) {
      queue.sort((a, b) => a.cost - b.cost);
      const cur = queue.shift();
      for (const n of getHexNeighbors(cur.col, cur.row)) {
        if (n.col < 0 || n.col >= MAP_CONFIG.cols || n.row < 0 || n.row >= MAP_CONFIG.rows) continue;
        const id = toHexId(n.col, n.row), t = getHexTerrain(id);
        if (t === 'x' || t === 'lake') continue;
        if (testUnits.some(u => u.hexId === id && u.side === enemyOf(side) && u.status !== 'eliminated' && u.type !== 'dummy')) continue;
        const mc = getMoveCost(stack[0], cur.col, cur.row, n.col, n.row, 'combat');
        if (mc.cost === Infinity) continue;
        const cost = cur.cost + mc.cost;
        if (cost > mp) continue;
        const here = testUnits.filter(u => u.hexId === id && u.status !== 'eliminated' && !STACK_EXEMPT_TYPES.includes(u.type) && !stack.includes(u)).length;
        if (here + moving > 4) continue;
        const key = n.col + ',' + n.row;
        if (visited[key] && visited[key].cost <= cost) continue;
        visited[key] = { cost, prev: cur.col + ',' + cur.row, col: n.col, row: n.row };
        queue.push({ col: n.col, row: n.row, cost });
      }
    }
    return { visited, startKey };
  }
  function pathTo(r, key) {
    const path = [];
    let k = key;
    while (k && k !== r.startKey) { const v = r.visited[k]; path.unshift({ col: v.col, row: v.row }); k = v.prev; }
    return path;
  }

  // ---------- カーンの逆襲: これまでに調べたイギリス軍の待ち伏せ地点（ai_scenario2.js・ai_placement.js のデータ。2026-12-04）
  const ambushOn = side => side === 'allied' && SCENARIO.id === 2 && typeof AMBUSH_POINTS_S2 !== 'undefined';
  const ambushPoint = hexId => (typeof AMBUSH_POINTS_S2 !== 'undefined' ? AMBUSH_POINTS_S2 : []).find(p => p.hexId === hexId);
  /** ふつうの版の AI がゲームの初めにスタックへ割り当てた待ち伏せ地点（hub.html と同じ名前の決まり） */
  function assignedAmbush(stack) {
    if (typeof _aiAssignedTargets === 'undefined') return null;
    for (const u of stack) {
      const n = u.name || '';
      let k = null;
      if (/^M4-R\d+-[0-3]$/.test(n)) k = 'M4_0';
      else if (/^M4-R\d+-[4-7]$/.test(n)) k = 'M4_1';
      else if (n.startsWith('A27-R')) k = 'A27_0';
      else if (n.startsWith('A22-R') || n.startsWith('Infantry-R4-0') || n.startsWith('Infantry-R4-1')) k = 'R4_0';
      else if (n.startsWith('Infantry-R4-2') || n.startsWith('Infantry-R4-3')) k = 'R4_1';
      if (k && _aiAssignedTargets[k]) return _aiAssignedTargets[k];
    }
    return null;
  }
  /** ドイツ軍のスタックと、これまでの AI の経路で予想した行き先（盤上にいなければ入口）。2026-12-04 */
  function germanLanes() {
    const groups = {};
    for (const u of testUnits.filter(u => u.side === 'german' && real(u) && !STACK_EXEMPT_TYPES.includes(u.type))) (groups[u.hexId] = groups[u.hexId] || []).push(u);
    const lanes = [];
    for (const [h, us] of Object.entries(groups)) {
      const stack = us.slice(0, 4), at = fromHexId(h);
      let dest = at;
      try {
        const mp = Math.min(...stack.map(u => u.move != null ? u.move : 1));
        const p = orig.geAI_findBestPath ? orig.geAI_findBestPath(stack, mp) : null;
        if (p && p.length) dest = { col: p[p.length - 1].col, row: p[p.length - 1].row };
      } catch (e) { /* 予想できなければ今の位置 */ }
      lanes.push({ from: h, col: at.col, row: at.row, dest, destId: toHexId(dest.col, dest.row) });
    }
    if (!lanes.length) {
      const next = (SCENARIO.reinforcements || []).filter(r => r.side === 'german' && r.turn >= G.turn).sort((a, b) => a.turn - b.turn)[0];
      for (const e of (next && next.entryHexes) || []) { const at = fromHexId(e); lanes.push({ from: e, col: at.col, row: at.row, dest: at, destId: e, entry: true }); }
    }
    return lanes;
  }
  /** ドイツ軍の行き先と同じ行（±1）で、行き先より画面の左（南端の方向）にあるか。いちばん近いものを返す */
  function laneMark(lanes, col, row) {
    let best = null;
    for (const l of lanes) {
      if (Math.abs(row - l.dest.row) > 1 || col >= l.dest.col) continue;
      const ahead = l.dest.col - col;
      if (!best || ahead < best.ahead) best = { ahead, lane: l };
    }
    return best;
  }
  /** スタックが向かえる「ライン上の待ち伏せ地点」: ドイツ軍の行き先と同じ行（±1）で行き先より画面の左、
   *  2回の移動までで着けて、ドイツ軍より先に着けるもの（ユーザーの指示 2026-12-04）
   *  移動の順はイニシアチブで変わる。今イギリス軍が先攻なら、2回目の移動までにドイツ軍は1回（次のターンも先攻）か2回動く。
   *  後攻なら0回（次のターンに先攻を取って2回続けて動ける）か1回。次のターンの先攻が取れれば間に合うものまで候補にする */
  function laneTargets(side, stack, mp, lanes, loose) {
    if (!ambushOn(side) || !lanes.length) return [];
    // 混乱した部隊がいるスタックは、まず後ろへ下げて回復させる（作戦の手引きどおり）。ここでは決めない
    if (stack.some(u => u.status === 'd' || u.status === 'dd')) return [];
    const hasTank = stack.some(u => u.type === 'T' || u.type === 'AC');
    const r2 = reachable(side, stack, mp * (loose ? 4 : 2));
    const here = toHexId(stack[0].col, stack[0].row);
    const gerUnits = testUnits.filter(u => u.side === 'german' && real(u) && !STACK_EXEMPT_TYPES.includes(u.type));
    const out = [];
    // 前のターンに決めた行き先（途中で変えない）
    const goal = stack.map(u => laneGoal[u.id]).find(Boolean);
    for (const p of AMBUSH_POINTS_S2) {
      if (p.infantryOnly && hasTank) continue;
      // 平地・荒地（丘）は見られるとダミーを取られるので、ダミーを積む地点にしない
      if (['p', 'r'].includes(getHexTerrain(p.hexId))) continue;
      const at = fromHexId(p.hexId);
      if (p.hexId !== goal && !laneMark(lanes, at.col, at.row)) continue;
      let cost;
      if (p.hexId === here) cost = 0;
      else { const v = r2.visited[at.col + ',' + at.row]; if (!v) continue; cost = v.cost; }
      const turns = cost === 0 ? 0 : cost <= mp ? 1 : Math.ceil(cost / mp);
      const first = G.initiative === side;
      // 着くまでにドイツ軍が動く回数（よい場合／悪い場合）
      const gBest = turns < 2 ? 0 : first ? 1 : 0, gWorst = turns < 2 ? 0 : first ? 2 : 1;
      // ドイツ軍が着くまでのターン数（いちばん近いドイツ軍。盤外なら入口から）
      let gTurns = Infinity;
      // 盤外のドイツ軍は入口ヘクスへ入るのにも移動を使う
      const srcs = gerUnits.length ? gerUnits.map(u => ({ col: u.col, row: u.row, mp: u.move || 9 })) : lanes.filter(l => l.entry).map(l => ({ col: l.col, row: l.row, mp: 9, late: 1 }));
      for (const g of srcs) gTurns = Math.min(gTurns, Math.max(1, Math.ceil((hexDistance(g.col, g.row, at.col, at.row) + (g.late ? 1 : 0)) / Math.max(1, g.mp))));
      if (!loose && gTurns <= gBest) continue; // 次のターンに先攻を取っても間に合わない
      out.push({ hexId: p.hexId, weight: p.weight || 1, cost, turns, gTurns, sure: gTurns > gWorst });
    }
    out.sort((a, b) => b.sure - a.sure || a.turns - b.turns || b.weight - a.weight || a.cost - b.cost);
    // 待ち伏せ地点に着いていれば動かない（ダミーを積む）。向かっている途中なら、その行き先を続ける
    const stayHere = out.find(t => t.turns === 0);
    if (stayHere) return [stayHere];
    const keep = out.find(t => t.hexId === goal);
    if (keep) return [keep];
    // まずは移動する（ユーザーの指示 2026-12-04）: 間に合う地点がなくても、ライン上でいちばん近い待ち伏せ地点へ向かう
    if (!out.length && !loose) return laneTargets(side, stack, mp, lanes, true).sort((a, b) => a.cost - b.cost).slice(0, 3).map(t => Object.assign(t, { late: true }));
    return out;
  }
  const laneGoal = {}; // ユニット → 向かっている待ち伏せ地点（着くまで変えない）
  /** 選んだ待ち伏せ地点を覚え、ふつうの版の割り当て（_aiAssignedTargets）にも書いておく */
  function rememberTarget(stack, hexId) {
    for (const u of stack) laneGoal[u.id] = hexId;
    if (typeof _aiAssignedTargets === 'undefined') return;
    for (const u of stack) {
      const n = u.name || '';
      let k = null;
      if (/^M4-R\d+-[0-3]$/.test(n)) k = 'M4_0';
      else if (/^M4-R\d+-[4-7]$/.test(n)) k = 'M4_1';
      else if (n.startsWith('A27-R')) k = 'A27_0';
      else if (n.startsWith('A22-R') || n.startsWith('Infantry-R4-0') || n.startsWith('Infantry-R4-1')) k = 'R4_0';
      else if (n.startsWith('Infantry-R4-2') || n.startsWith('Infantry-R4-3')) k = 'R4_1';
      if (k) { _aiAssignedTargets[k] = hexId; return; }
    }
  }
  function ambushLines() {
    const L = [];
    const pts = AMBUSH_POINTS_S2.map(p => `${p.hexId}(${terrainName(p.hexId)}・重み${p.weight || 1}${p.infantryOnly ? '・歩兵だけ' : ''})`);
    L.push('これまでに調べた待ち伏せ地点（ドイツ軍を待ち伏せしやすい地点。重みが大きいほどよい。「歩兵だけ」は戦車を入れない）: ' + pts.join(' '));
    if (typeof AI_PLACEMENT_CACHE !== 'undefined' && AI_PLACEMENT_CACHE.best) {
      L.push('100万回のシミュレーションでイギリス軍の勝率が高かった位置（上位10）: ' +
        AI_PLACEMENT_CACHE.best.slice(0, 10).map(b => `${b.hexId}(${terrainName(b.hexId)}・勝率${Math.round(b.winRate * 1000) / 10}%)`).join(' '));
    }
    return L;
  }

  // ---------- 移動の計画（フェイズの初めに1回聞く）
  let plan = null; // unitId → 'stay' | hexId
  const movable = side => testUnits.filter(u => u.side === side && u.status !== 'eliminated' && u.status !== 'dd' &&
    !['dummy', 'leader', 'fortification', 'ip', 'AT'].includes(u.type) && pgOnMapSafe(u) && (u.move != null ? u.move : 1) > 0 &&
    !guardsATGun(u) && !(typeof pgArtilleryHolds === 'function' && pgArtilleryHolds(u)));
  /** 対戦車砲と同じヘクスの歩兵は動かさない。対戦車砲は突撃にとても弱く、歩兵は戦車にほぼ無力なので、
   *  スタックしたままのほうがお互いによい（ユーザーの指示 2026-12-05） */
  const guardsATGun = u => u.type === 'I' && testUnits.some(g => g.type === 'AT' && g.side === u.side && g.hexId === u.hexId &&
    g.status !== 'eliminated' && pgOnMapSafe(g) && !(g.move > 0));
  // サン・メール・エグリーズ（シナリオ3）のアメリカ軍の作戦（ユーザーの指示「守れよ」2026-12-07）
  const GUIDE3 = {
    allied: 'サン・メール・エグリーズでのあなた（アメリカ軍）の作戦: ドイツ軍は道路ヘクス3(1610)から5ユニット以上を突破させるか、' +
      '全ての町・市街地からアメリカ軍を追い出せば勝つ。あなたの仕事は守ること。\n' +
      '・町・市街地・林・森林にいるスタックは、敵が近づいても動かずに守る。敵が近づいてくるのは撃つ好機であり、逃げる理由ではない。\n' +
      '・敵から遠ざかる移動はしない（このシナリオでは、敵から離れる行き先は候補から外してあります）。\n' +
      '・迫撃砲は単独にせず、歩兵と同じヘクスか隣にいて守ってもらう。\n' +
      '・動かすのは、突破路の道路ヘクス3(1610)への道をふさぐ時と、守りの薄い町・市街地を埋める時だけ。\n' +
      '・増援（入口ヘクスから入ってきたスタック）は待機しない。戦場の町・市街地か 1610 の守りへ急いで向かう。',
  };
  function guideFor(side) {
    if (SCENARIO.id === 3) return GUIDE3[side] || '';
    if (SCENARIO.id === SCEN) return GUIDE[side];
    return ''; // ほかのシナリオの作戦の手引きは、あとで決める（2026-12-07）
  }
  /** シナリオ3のアメリカ軍は、近づかれても下がらない（D は除く）。敵との距離が今より開く行き先は捨てる */
  function holdGround(side) { return SCENARIO.id === 3 && side === 'allied'; }
  function nearestEnemyDist(side, col, row) {
    let best = Infinity;
    for (const u of testUnits) {
      if (u.side === side || !real(u) || STACK_EXEMPT_TYPES.includes(u.type)) continue;
      best = Math.min(best, hexDistance(col, row, u.col, u.row));
    }
    return best;
  }
  function retreats(side, stack, to) {
    if (!holdGround(side) || to === 'stay' || stack.some(u => u.status !== 'ok')) return false;
    const g = fromHexId(to);
    return nearestEnemyDist(side, g.col, g.row) > nearestEnemyDist(side, stack[0].col, stack[0].row);
  }
  /** シナリオ3のアメリカ軍の増援の行き先: 敵がいない町・市街地か 1610 のうち、敵に一番近く、まだ入れるところ */
  function reinforceTarget(side, stack) {
    let towns = [];
    try { towns = Object.keys(TERRAIN_MAP).filter(h => ['t', 'c'].includes(getHexTerrain(h))); } catch (e) { /* なし */ }
    const ids = new Set(stack.map(u => u.id));
    let best = null, bs = Infinity;
    for (const h of [...towns, '1610']) {
      const at = fromHexId(h);
      if (testUnits.some(u => u.hexId === h && u.side !== side && real(u) && u.type !== 'dummy')) continue;
      const here = testUnits.filter(u => u.hexId === h && u.side === side && real(u) && !STACK_EXEMPT_TYPES.includes(u.type) && !ids.has(u.id)).length;
      if (here + stack.length > 4) continue;
      const score = nearestEnemyDist(side, at.col, at.row) * 10 + hexDistance(stack[0].col, stack[0].row, at.col, at.row);
      if (score < bs) { bs = score; best = h; }
    }
    return best;
  }
  /** シナリオ3: 敵から離れた所で止まっている増援は、行き先へ向かわせる（「増援が動いていない」への対応 2026-12-07） */
  function sendReinforcements(side, groups, p) {
    if (!holdGround(side)) return;
    for (const us of Object.values(groups)) {
      if (!us.some(u => u.reinforcement)) continue;
      if (us.some(u => p[u.id] !== undefined && p[u.id] !== 'stay')) continue;
      if (nearestEnemyDist(side, us[0].col, us[0].row) <= 4) continue;
      const t = reinforceTarget(side, us.slice(0, 4));
      if (!t || t === us[0].hexId) continue;
      for (const u of us) p[u.id] = t;
    }
  }
  async function planMoves(side, phaseText) {
    plan = null;
    if (!claudeMoves(side)) return;
    const groups = {};
    for (const u of movable(side)) (groups[u.hexId] = groups[u.hexId] || []).push(u);
    const L = header(side, phaseText);
    // ドイツ軍の行き先に先回りする考え方はカーンの逆襲用。シナリオ3では使わない（2026-12-07）
    const lanes = side === 'allied' && SCENARIO.id === SCEN ? germanLanes() : [];
    if (lanes.length) {
      L.push('ドイツ軍の行き先の予想（これまでの AI の経路）: ' + lanes.map(l => l.entry ? `入口${l.from}から入る` : `${l.from}→${l.destId}`).join('、'));
    }
    if (ambushOn(side)) L.push(...ambushLines());
    if (lanes.length || ambushOn(side)) L.push('');
    L.push('動かせるあなたのスタックと、行ける先の候補（行き先1つ。動かないなら "stay"）:');
    L.push('候補の印: 地形／撃てる敵の数と火力／道路／突破地点');
    const options = {}, targets = {};
    for (const [h, us] of Object.entries(groups)) {
      const stack = us.slice(0, 4);
      const mp = Math.min(...stack.map(u => u.move != null ? u.move : 1));
      const r = reachable(side, stack, mp);
      const keys = Object.keys(r.visited).filter(k => k !== r.startKey);
      const here = threatAt(side, stack[0].col, stack[0].row);
      let ref = null;
      try {
        const p = side === 'german' && orig.geAI_findBestPath ? orig.geAI_findBestPath(stack, mp) : null;
        if (p && p.length) ref = toHexId(p[p.length - 1].col, p[p.length - 1].row);
      } catch (e) { /* 参考なし */ }
      options[h] = new Set(keys.map(k => { const v = r.visited[k]; return toHexId(v.col, v.row); })
        .filter(id => !retreats(side, stack, id)));
      const rng = VIEW_RANGE;
      const cands = keys.map(k => r.visited[k]).filter(v => options[h].has(toHexId(v.col, v.row))).map(v => {
        const id = toHexId(v.col, v.row), th = threatAt(side, v.col, v.row);
        const vw = side === 'allied' ? viewFrom(rng, v.col, v.row) : null;
        const ap = ambushOn(side) ? ambushPoint(id) : null;
        return { id, th, vw, ap, text: `${id}(${terrainName(id)}・敵${th.n}/火力${th.fp}${onRoad(id) ? '・道路' : ''}${side === 'german' && isExit(v.col, v.row, id) ? '・突破地点' : ''}${vw ? `・見渡し${vw.n}/上下${vw.rows}行` : ''}${ap ? `・待ち伏せ地点(重み${ap.weight || 1}${ap.infantryOnly ? '・歩兵だけ' : ''})` : ''})` };
      }).sort((a, b) => (side === 'german' && /突破/.test(b.text)) - (side === 'german' && /突破/.test(a.text)) ||
        (!!b.ap - !!a.ap) ||  // イギリス軍: 待ち伏せ地点を先に
        (a.vw && b.vw ? (b.vw.rows - a.vw.rows) || (b.vw.n - a.vw.n) : 0) || a.th.fp - b.th.fp)
        .filter((c, i) => i < 45 || c.ap); // 待ち伏せ地点は45個の外でも見せる
      if (ambushOn(side)) {
        const as = assignedAmbush(stack);
        if (as) ref = as;
      }
      L.push(`- スタック ${h}(${terrainName(h)}・今ここを撃てる敵${here.n}/火力${here.fp}) 移動力${mp}: ${stack.map(unitText).join('、')}${us.length > 4 ? `（ほか${us.length - 4}ユニットも同じ行き先）` : ''}`);
      L.push(`    候補: ${cands.length ? cands.map(c => c.text).join(' ') : 'なし'}${ref ? `　参考・これまでの AI の行き先${ambushOn(side) ? '（割り当てられた待ち伏せ地点）' : ''}: ${ref}` : ''}`);
      const lt = laneTargets(side, stack, mp, lanes);
      if (lt.length) {
        targets[h] = lt;
        L.push(`    ライン上の待ち伏せ地点（target をこの中から1つ）: ` + lt.map(t => `${t.hexId}(${terrainName(t.hexId)}・重み${t.weight}・${t.turns === 0 ? '今ここ' : t.turns === 1 ? '次の移動で着く' : `${t.turns}回目の移動で着く`}・ドイツ軍はあと${t.gTurns}回の移動で来る${t.late ? '・ドイツ軍より遅れるが、まずは向かう' : t.sure ? '' : '・次のターンに先攻を取れれば先に着く'})`).join(' '));
      }
    }
    if (!Object.keys(options).length) return;
    const text = L.join('\n') + '\n\n各スタックの行き先を決めてください。「ライン上の待ち伏せ地点」があるスタックは to の代わりに target を書いてください。' +
      '形: {"moves":[{"from":"今のヘクス","to":"行き先のヘクスか stay","target":"ライン上の待ち伏せ地点（あるスタックだけ）"}],"reason":"..."}';
    say('Claude が移動を考えています…', '');
    const base = { at: new Date().toISOString(), turn: G.turn, phase: phaseText, what: '移動', side, model: get(MODEL) || MODELS[0][0], prompt: text };
    try {
      const ans = await call(text);
      const p = {};
      let used = 0, dropped = 0;
      const done = new Set(), taken = new Set();
      // 同じ待ち伏せ地点に2つのスタックを向かわせない（4ユニットまで）。重なれば次の地点
      const pick = (lt, want) => {
        const free = lt.filter(x => x.turns === 0 || !taken.has(x.hexId));
        const t = free.find(x => x.hexId === want) || free[0] || lt[0];
        taken.add(t.hexId);
        return t;
      };
      const setTarget = (from, t) => {
        for (const u of groups[from]) p[u.id] = t.turns === 0 ? 'stay' : t.hexId;
        rememberTarget(groups[from], t.hexId);
      };
      for (const m of Array.isArray(ans.moves) ? ans.moves : []) {
        const from = String(m.from), to = String(m.to);
        if (targets[from]) {
          // ライン上の待ち伏せ地点へ向かう。選んだものが一覧になければ一番上（早く着けて重みの大きいもの）
          if (done.has(from)) continue;
          setTarget(from, pick(targets[from], String(m.target)));
          done.add(from); used++;
          continue;
        }
        if (!groups[from] || !(to === 'stay' || options[from].has(to))) { dropped++; continue; }
        for (const u of groups[from]) p[u.id] = to;
        done.add(from); used++;
      }
      // シナリオ3のアメリカ軍: 答えに入っていないスタックは、これまでの AI に任せず動かない（逃げさせない）
      if (holdGround(side)) {
        for (const from of Object.keys(groups)) {
          if (done.has(from) || !options[from]) continue;
          for (const u of groups[from]) p[u.id] = 'stay';
        }
      }
      // 答えに入っていなくても、ライン上の待ち伏せ地点があるスタックはそこへ向かう
      for (const [from, lt] of Object.entries(targets)) {
        if (done.has(from)) continue;
        setTarget(from, pick(lt, null));
        used++;
      }
      sendReinforcements(side, groups, p);
      plan = p;
      const note = `${used}スタック${dropped ? '・ルールに合わず捨てた手' + dropped : ''}`;
      record(Object.assign(base, { answer: ans, used: note }));
      say(`Claude の移動を使います（${note}）。${spent()}`, String(ans.reason || ''));
    } catch (err) {
      record(Object.assign(base, { error: err.message }));
      // ライン上の待ち伏せ地点があるスタックは、Claude に聞けなくてもそこへ向かう（まずは移動する。2026-12-04）
      const p = {}, taken = new Set();
      for (const [from, lt] of Object.entries(targets)) {
        const t = lt.find(x => x.turns === 0 || !taken.has(x.hexId)) || lt[0];
        taken.add(t.hexId);
        for (const u of groups[from]) p[u.id] = t.turns === 0 ? 'stay' : t.hexId;
        rememberTarget(groups[from], t.hexId);
      }
      if (holdGround(side)) for (const [from, us] of Object.entries(groups)) {
        if (options[from] && !us.some(u => p[u.id] !== undefined)) for (const u of us) p[u.id] = 'stay';
      }
      sendReinforcements(side, groups, p);
      if (Object.keys(p).length) plan = p;
      say(`Claude に聞けませんでした（ライン上の待ち伏せ地点へ向かうスタックのほかは、これまでの AI です）: ${err.message}`, '');
    }
  }
  /** 計画にあるスタックの経路。計画になければ undefined（これまでの AI に任せる） */
  function plannedPath(side, stack, mp) {
    if (!plan || !claudeMoves(side)) return undefined;
    const u = stack.find(x => plan[x.id] !== undefined);
    if (!u) return undefined;
    const to = plan[u.id];
    if (to === 'stay') return null;
    const r = reachable(side, stack, mp);
    const goal = fromHexId(to);
    const key = goal.col + ',' + goal.row;
    if (r.visited[key]) return key === r.startKey ? null : pathTo(r, key);
    // 何回かの移動で着く行き先（ライン上の待ち伏せ地点）は、その経路に沿って今の移動力で行けるところまで
    const r2 = reachable(side, stack, mp * 4);
    if (r2.visited[key]) {
      const full = pathTo(r2, key);
      for (let i = full.length - 1; i >= 0; i--) {
        const k = full[i].col + ',' + full[i].row;
        if (r.visited[k] && r2.visited[k].cost <= mp) return pathTo(r, k);
      }
    }
    // 今の移動力で届かなければ、行き先に一番近づけるヘクスまで
    let best = null, bd = hexDistance(stack[0].col, stack[0].row, goal.col, goal.row);
    for (const [k, v] of Object.entries(r.visited)) {
      const d = hexDistance(v.col, v.row, goal.col, goal.row);
      if (d < bd) { bd = d; best = k; }
    }
    return best ? pathTo(r, best) : null;
  }

  // ---------- これまでの AI の関数を差し替える
  const orig = {};
  function install() {
    for (const name of ['geAI_findBestPath', '_findBestPathBFS', 'ukAI_getBestNeighbor', '_getBestNeighborGreedy', 'aiAutoMove', 'aiAutoDefMove', '_aiAutoDefMoveContinue', 'advanceTurn']) orig[name] = global[name];
    // イギリス軍の後攻の移動は、これまでの AI が独自の動き方をしているので、Claude の計画がある時はこちらで動かす
    if (orig._aiAutoDefMoveContinue) global._aiAutoDefMoveContinue = async function () {
      if (!plan || !claudeMoves('allied')) return orig._aiAutoDefMoveContinue.apply(this, arguments);
      return moveByPlan('allied');
    };
    if (orig.advanceTurn) global.advanceTurn = function () {
      const r = orig.advanceTurn.apply(this, arguments);
      try { if (G.turn > G.maxTurn && !G._llmRecorded) { G._llmRecorded = true; recordResult(); } } catch (e) { /* 記録だけ */ }
      return r;
    };
    if (orig.geAI_findBestPath) global.geAI_findBestPath = function (stack, mp) {
      const p = plannedPath('german', stack, mp);
      return p === undefined ? orig.geAI_findBestPath.apply(this, arguments) : p;
    };
    if (orig._findBestPathBFS) global._findBestPathBFS = function (side, stack, mp) {
      const p = plannedPath(side, stack, mp);
      return p === undefined ? orig._findBestPathBFS.apply(this, arguments) : p;
    };
    if (orig.ukAI_getBestNeighbor) global.ukAI_getBestNeighbor = function (stack, mp) {
      const p = plannedPath('allied', stack, mp);
      return p === undefined ? orig.ukAI_getBestNeighbor.apply(this, arguments) : (p && p[0]) || null;
    };
    if (orig._getBestNeighborGreedy) global._getBestNeighborGreedy = function (side, stack, mp) {
      const p = plannedPath(side, stack, mp);
      return p === undefined ? orig._getBestNeighborGreedy.apply(this, arguments) : (p && p[0]) || null;
    };
    if (orig.aiAutoMove) global.aiAutoMove = async function () {
      await planMoves(G.initiative, '先攻の移動・射撃フェイズ');
      try { return await orig.aiAutoMove.apply(this, arguments); } finally { plan = null; }
    };
    if (orig.aiAutoDefMove) global.aiAutoDefMove = async function () {
      await planMoves(G.initiative === 'german' ? 'allied' : 'german', '後攻の移動フェイズ');
      try { return await orig.aiAutoDefMove.apply(this, arguments); } finally { plan = null; }
    };
  }

  /** 計画どおりにスタックを動かす（これまでの AI の後攻の移動と同じ手順。相手の停止射撃の確認も行う） */
  async function moveByPlan(side) {
    const delay = ms => new Promise(r => setTimeout(r, ms || 1500));
    const groups = {};
    for (const u of movable(side)) (groups[u.hexId] = groups[u.hexId] || []).push(u);
    for (const us of Object.values(groups)) {
      for (let i = 0; i < us.length; i += 4) {
        const alive = us.slice(i, i + 4).filter(u => u.status !== 'eliminated');
        if (!alive.length) continue;
        let mp = Math.min(...alive.map(u => u.move != null ? u.move : 1));
        const path = plannedPath(side, alive, mp);
        if (!path || !path.length) continue;
        const interactive = typeof pgReviewAIReactions === 'function' && pgReviewAIReactions(side);
        let moved = false;
        for (let best of path) {
          const review = interactive ? await pgReviewAIMoveStep(alive, best, mp, 'combat') : null;
          if (review) { if (!review.destination) break; best = review.destination; }
          const mc = getMoveCost(alive[0], alive[0].col, alive[0].row, best.col, best.row, 'combat');
          if (mc.cost === Infinity || mc.cost > mp) break;
          mp -= mc.cost;
          if (!moved) { onUnitAction(alive[0], alive); moved = true; }
          const prev = alive[0].hexId, hexId = toHexId(best.col, best.row);
          alive.forEach(u => {
            if (u.status === 'eliminated') return;
            u.col = best.col; u.row = best.row;
            const c = getHexCenter(u.col, u.row); u.x = c.x; u.y = c.y; u.hexId = hexId;
          });
          if (prev !== hexId && typeof cleanupOrphanDummies === 'function') cleanupOrphanDummies(prev, side);
          alive.forEach(u => { if (u.status !== 'eliminated') checkDummyVisibility(u); });
          if (alive.every(u => u.status === 'eliminated')) break;
          if (review) { const fired = await pgResolveAIStopFire(alive, review.fire); if (fired || review.changed) break; }
        }
        if (moved) { drawMap(); await delay(); }
      }
    }
  }

  install();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildPanel); else buildPanel();
  global.PG_LLM = { active, planMoves, plannedPath, reachable };
})(typeof window !== 'undefined' ? window : this);
