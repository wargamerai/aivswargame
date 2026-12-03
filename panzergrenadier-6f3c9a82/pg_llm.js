// pg_llm.js — 装甲擲弾兵 API版（ユーザーの指示 2026-12-03「あちらにガチで組み込んで」）
//   hub.html?llm=1 の時だけ読み込む。AI 側の判断を Claude の API に考えさせる
//   シナリオ「カーンの逆襲」（SCENARIO.id 2）に特化（ユーザーの指示 2026-12-03）。ほかのシナリオでは何もしない
//   強くなったかを見るため、対局の結果を「Claude の受け持ち」ごとに数える（AI 同士の対戦で Claude を片側に入れられる）
//   第1段: 移動（先攻の移動・射撃フェイズの移動、後攻の移動）
//     フェイズの初めに、AI 側の各スタックの行き先を Claude に聞き、これまでの AI の経路探索の代わりにその行き先へ向かう
//     行き先は、これまでの AI と同じ移動のきまり（移動力・地形・敵のいるヘクス・4ユニットまで）で確かめる
//     失敗した時・聞けなかったスタックは、これまでの AI のまま
//   API キーはこのブラウザにだけ保存する。判断の記録を残し、ファイルに保存できる
(function (global) {
  'use strict';
  const KEY = 'bulge-llm-api-key', MODEL = 'pg-llm-model', ON = 'pg-llm-on', LOG = 'pg-llm-log', SIDE = 'pg-llm-side', RESULTS = 'pg-llm-results';
  const SCEN = 2;
  const MODELS = [['claude-haiku-5-5', 'Haiku 5.5（安い）'], ['claude-sonnet-5-5', 'Sonnet 5.5（かしこい・高め）']];
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 保存できなくても続ける */ } };
  const scenarioOk = () => typeof SCENARIO !== 'undefined' && SCENARIO.id === SCEN;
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
    box.id = 'llm-panel'; box.open = true;
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:10000;background:#fffdf5;color:#222;border:1px solid #887;border-radius:6px;padding:6px 10px;max-width:380px;font-size:13px;box-shadow:0 2px 6px rgba(0,0,0,.25)';
    box.innerHTML = `
      <summary style="cursor:pointer;font-weight:bold">Claude（API）</summary>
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
    if (!scenarioOk()) say('API版は今「カーンの逆襲」だけに対応しています。このシナリオはこれまでの AI で動きます。');
    else say(get(KEY) ? '待機中' : 'API キーを入れてください（入れるまではこれまでの AI で動きます）');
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
    if (!scenarioOk()) return;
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
    L.push(GUIDE[side]);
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

  // ---------- 移動の計画（フェイズの初めに1回聞く）
  let plan = null; // unitId → 'stay' | hexId
  const movable = side => testUnits.filter(u => u.side === side && u.status !== 'eliminated' && u.status !== 'dd' &&
    !['dummy', 'leader', 'fortification', 'ip', 'AT'].includes(u.type) && pgOnMapSafe(u) && (u.move != null ? u.move : 1) > 0);
  async function planMoves(side, phaseText) {
    plan = null;
    if (!claudeMoves(side)) return;
    const groups = {};
    for (const u of movable(side)) (groups[u.hexId] = groups[u.hexId] || []).push(u);
    const L = header(side, phaseText);
    L.push('動かせるあなたのスタックと、行ける先の候補（行き先1つ。動かないなら "stay"）:');
    L.push('候補の印: 地形／撃てる敵の数と火力／道路／突破地点');
    const options = {};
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
      options[h] = new Set(keys.map(k => { const v = r.visited[k]; return toHexId(v.col, v.row); }));
      const rng = VIEW_RANGE;
      const cands = keys.map(k => r.visited[k]).map(v => {
        const id = toHexId(v.col, v.row), th = threatAt(side, v.col, v.row);
        const vw = side === 'allied' ? viewFrom(rng, v.col, v.row) : null;
        return { id, th, vw, text: `${id}(${terrainName(id)}・敵${th.n}/火力${th.fp}${onRoad(id) ? '・道路' : ''}${side === 'german' && isExit(v.col, v.row, id) ? '・突破地点' : ''}${vw ? `・見渡し${vw.n}/上下${vw.rows}行` : ''})` };
      }).sort((a, b) => (side === 'german' && /突破/.test(b.text)) - (side === 'german' && /突破/.test(a.text)) ||
        (a.vw && b.vw ? (b.vw.rows - a.vw.rows) || (b.vw.n - a.vw.n) : 0) || a.th.fp - b.th.fp).slice(0, 45);
      L.push(`- スタック ${h}(${terrainName(h)}・今ここを撃てる敵${here.n}/火力${here.fp}) 移動力${mp}: ${stack.map(unitText).join('、')}${us.length > 4 ? `（ほか${us.length - 4}ユニットも同じ行き先）` : ''}`);
      L.push(`    候補: ${cands.length ? cands.map(c => c.text).join(' ') : 'なし'}${ref ? `　参考・これまでの AI の行き先: ${ref}` : ''}`);
    }
    if (!Object.keys(options).length) return;
    const text = L.join('\n') + '\n\n各スタックの行き先を決めてください。形: {"moves":[{"from":"今のヘクス","to":"行き先のヘクスか stay"}],"reason":"..."}';
    say('Claude が移動を考えています…', '');
    const base = { at: new Date().toISOString(), turn: G.turn, phase: phaseText, what: '移動', side, model: get(MODEL) || MODELS[0][0], prompt: text };
    try {
      const ans = await call(text);
      const p = {};
      let used = 0, dropped = 0;
      for (const m of Array.isArray(ans.moves) ? ans.moves : []) {
        const from = String(m.from), to = String(m.to);
        if (!groups[from] || !(to === 'stay' || options[from].has(to))) { dropped++; continue; }
        for (const u of groups[from]) p[u.id] = to;
        used++;
      }
      plan = p;
      const note = `${used}スタック${dropped ? '・ルールに合わず捨てた手' + dropped : ''}`;
      record(Object.assign(base, { answer: ans, used: note }));
      say(`Claude の移動を使います（${note}）。${spent()}`, String(ans.reason || ''));
    } catch (err) {
      record(Object.assign(base, { error: err.message }));
      say(`Claude に聞けませんでした（移動はこれまでの AI です）: ${err.message}`, '');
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
