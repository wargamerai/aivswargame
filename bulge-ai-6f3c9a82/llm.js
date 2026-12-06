'use strict';

// 激突！バルジ突破作戦 API版（ユーザーの指示 2026-12-03「一度ためしてみたい」「連合軍の範囲のすべてを」）
//   これまでの AI が受け持っていた連合軍の判断を Claude の API に考えさせる:
//   移動・攻撃・支援チットの配属（初期配置も）・砲兵支援の出目・イベントの対象・補給ポイントの選択・増援と再登場の配置・混乱からの回復
//   返ってきた案はルールのプログラムで確かめ、合わない手は捨てる。失敗した時はこれまでの AI の案を使う
//   API キーはこのブラウザにだけ保存する（localStorage）。ページには書き込まない
//   判断の記録（盤面・Claude の手・理由・これまでの AI の手）をこのブラウザに残し、ファイルに保存できる
const BulgeLLM = (() => {
  const R = BulgeRules, D = BulgeData;
  const KEY = 'bulge-llm-api-key', MODEL = 'bulge-llm-model', ON = 'bulge-llm-on';
  const MODELS = [['claude-haiku-5-5', 'Haiku 5.5（安い）'], ['claude-sonnet-5-5', 'Sonnet 5.5（かしこい・高め）']];
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 保存できなくても続ける */ } };
  let statusEl = null, reasonEl = null;
  const total = { calls: 0, input: 0, output: 0 };
  const active = () => !!get(KEY) && get(ON) !== 'off';
  // ---------- 判断の記録
  const LOG = 'bulge-llm-log';
  const readLog = () => { try { return JSON.parse(localStorage.getItem(LOG) || '[]'); } catch (e) { return []; } };
  let logCountEl = null;
  function record(entry) {
    const log = readLog();
    log.push(entry);
    try { localStorage.setItem(LOG, JSON.stringify(log)); }
    catch (e) { say('記録がいっぱいです。「記録を保存」してから「記録を消す」を押してください。'); }
    showLogCount();
  }
  function showLogCount() { if (logCountEl) logCountEl.textContent = `記録 ${readLog().length}件`; }
  function saveLog() {
    const blob = new Blob([JSON.stringify({ format: 'bulge-llm-log', version: 1, saved: new Date().toISOString(), entries: readLog() }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bulge-claude-kiroku-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---------- 画面（左下の小さな枠）
  function buildPanel() {
    const box = document.createElement('details');
    box.id = 'llm-panel';
    box.open = true;
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;background:#fffdf5;border:1px solid #887;border-radius:6px;padding:6px 10px;max-width:380px;font-size:13px;box-shadow:0 2px 6px rgba(0,0,0,.25)';
    box.innerHTML = `
      <summary style="cursor:pointer;font-weight:bold">Claude（API）</summary>
      <label style="display:block;margin-top:6px"><input type="checkbox" id="llm-on"> 連合軍の判断を Claude に考えさせる</label>
      <label style="display:block;margin-top:6px">モデル <select id="llm-model"></select></label>
      <label style="display:block;margin-top:6px">API キー <input id="llm-key" type="password" autocomplete="off" style="width:200px" placeholder="sk-ant-..."></label>
      <button id="llm-save" type="button" style="margin-top:6px">保存</button>
      <span style="font-size:11px;color:#666"> キーはこのブラウザにだけ保存されます</span>
      <div style="margin-top:6px"><span id="llm-log-count"></span>
        <button id="llm-log-save" type="button">記録を保存</button>
        <button id="llm-log-clear" type="button">記録を消す</button></div>
      <p id="llm-status" style="margin:6px 0 0"></p>
      <p id="llm-reason" style="margin:4px 0 0;color:#444;white-space:pre-wrap;max-height:8em;overflow:auto"></p>`;
    document.body.appendChild(box);
    const sel = box.querySelector('#llm-model');
    for (const [id, text] of MODELS) {
      const o = document.createElement('option'); o.value = id; o.textContent = text; sel.appendChild(o);
    }
    sel.value = get(MODEL) || MODELS[0][0];
    box.querySelector('#llm-on').checked = get(ON) !== 'off';
    box.querySelector('#llm-key').value = get(KEY);
    box.querySelector('#llm-save').addEventListener('click', () => {
      put(KEY, box.querySelector('#llm-key').value.trim());
      put(MODEL, sel.value);
      put(ON, box.querySelector('#llm-on').checked ? 'on' : 'off');
      say(get(KEY) ? '保存しました。次の連合軍の判断から使います。' : 'キーが空です。これまでの AI で動きます。');
    });
    box.querySelector('#llm-on').addEventListener('change', e => put(ON, e.target.checked ? 'on' : 'off'));
    sel.addEventListener('change', () => put(MODEL, sel.value));
    logCountEl = box.querySelector('#llm-log-count');
    showLogCount();
    box.querySelector('#llm-log-save').addEventListener('click', saveLog);
    box.querySelector('#llm-log-clear').addEventListener('click', () => {
      if (!readLog().length || window.confirm('記録を消します。先に「記録を保存」しましたか？')) {
        try { localStorage.removeItem(LOG); } catch (e) { /* 消せなくても続ける */ }
        showLogCount();
      }
    });
    statusEl = box.querySelector('#llm-status');
    reasonEl = box.querySelector('#llm-reason');
    say(get(KEY) ? '待機中' : 'API キーを入れてください（入れるまではこれまでの AI で動きます）');
  }
  function say(text, reason) {
    if (statusEl) statusEl.textContent = text;
    if (reasonEl && reason !== undefined) reasonEl.textContent = reason;
  }
  function spent() {
    const sonnet = (get(MODEL) || '').indexOf('sonnet') >= 0;
    const [i, o] = sonnet ? [2, 10] : [0.10, 0.50];
    const yen = (total.input * i + total.output * o) / 1e6 * 150;
    return `ここまで${total.calls}回・約${Math.round(yen * 10) / 10}円`;
  }

  // ---------- 盤面を文章にする
  const label = hex => [hex, R.terrainName(hex), D.cities[hex]].filter(Boolean).join(' ');
  const germansOf = state => R.onMap(state, 'german').filter(u => !u.marker);
  const nearFn = state => { const gs = germansOf(state); return hex => Math.min(30, ...gs.map(g => R.distance(hex, g.hex))); };
  function board(state) {
    const near = nearFn(state);
    const L = [];
    L.push(`手番: 第${state.turn}ターン（全10ターン） ${R.sideName(R.actor(state))}の${R.phaseNames[state.phase] || state.phase}フェイズ`);
    L.push('勝利条件:');
    L.push(`- ドイツ軍は ${D.victoryCities.map(h => h + ' ' + D.cities[h]).join('、')} のどれか1つでも占領すると即座に勝つ。`);
    L.push(`- 第10ターンの終わりに、ドイツ軍が ${R.finalVictoryCities.map(h => h + ' ' + D.cities[h]).join(' か ')} を支配しているか、連絡線の通じる都市を20か所以上支配していればドイツ軍の勝ち。そうでなければ連合軍の勝ち。`);
    L.push('- 連合軍はドイツ軍の補給源を6か所以上支配しても勝つ。');
    const counts = R.germanCityCounts(state);
    L.push(`今のドイツ軍の都市: 支配${counts.controlled}・連絡線あり${counts.connected}`);
    L.push('');
    L.push('ドイツ軍の部隊（敵）:');
    for (const g of germansOf(state)) L.push(`- ${g.id} ${g.name} ${label(g.hex)} 攻撃力${g.attack}${g.disrupted ? ' 混乱中' : ''}`);
    L.push('');
    L.push('連合軍の部隊（あなた）:');
    for (const u of R.onMap(state, 'allied').filter(u => !u.marker))
      L.push(`- ${u.id} ${u.name} ${label(u.hex)} 攻撃力${u.attack} 支援チット${u.support.length}枚 敵まで${near(u.hex)}${u.disrupted ? ' 混乱中' : ''}`);
    L.push('');
    return L;
  }

  const SYSTEM = 'あなたはボードウォーゲーム「激突！バルジ突破作戦」で連合軍を指揮する熟練プレイヤーです。' +
    '1944年12月のアルデンヌで、ドイツ軍の突破を食い止め、勝利条件の都市を守ります。' +
    '部隊を孤立させない、道路と都市を押さえる、ドイツ軍の移動やリアクションで包囲されそうな部隊は都市にいるのでなければ囲まれる前に後退する、守りやすい地形（森・尾根・市街地・要塞・川の後ろ）に入る、敵の進路をふさぐ、有利な時だけ攻撃する、ことを考えてください。' +
    '答えは指示された形の JSON だけで返してください。reason は日本語で3行以内です。候補にないものは指定できません。';

  async function call(text) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': get(KEY),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({ model: get(MODEL) || MODELS[0][0], max_tokens: 2000, system: SYSTEM, messages: [{ role: 'user', content: text }] }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body.error && body.error.message) || ('HTTP ' + res.status));
    total.calls++;
    total.input += (body.usage && body.usage.input_tokens) || 0;
    total.output += (body.usage && body.usage.output_tokens) || 0;
    const out = (body.content || []).map(c => c.text || '').join('');
    return JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
  }
  /** 聞いて、答えを使う。失敗したら fallback()。baseline はこれまでの AI の手（記録用） */
  function consult(what, text, use, fallback, state, baseline) {
    say(`Claude が${what}を考えています…`, '');
    const base = { at: new Date().toISOString(), turn: state && state.turn, phase: state && state.phase, what,
      model: get(MODEL) || MODELS[0][0], prompt: text, baseline: baseline === undefined ? null : baseline };
    call(text).then(ans => {
      let note;
      try { note = use(ans); } finally { record(Object.assign(base, { answer: ans, used: note || '' })); }
      say(`Claude の${what}を使いました${note ? '（' + note + '）' : ''}。${spent()}`, String(ans.reason || ''));
    }).catch(err => {
      record(Object.assign(base, { error: err.message }));
      say(`Claude に聞けませんでした（${what}はこれまでの AI の案です）: ${err.message}`, '');
      fallback();
    });
  }
  const safe = f => { try { return f(); } catch (e) { return null; } };
  /** 支援チットについて、これまでの AI が配る先（記録用） */
  function baselineSupport(state) {
    const out = [];
    let b = state;
    for (let n = 0; n < 30; n++) {
      const a = (b.phase === 'support' ? BulgeAI.administration(b) : null) || R.automaticSupport(b);
      if (!a || a.type !== 'assign') break;
      out.push({ chit: a.chit, unit: a.unit });
      const r = R.apply(b, a);
      if (!r.ok) break;
      b = r.state;
    }
    return out;
  }

  // ---------- 包囲の危険（ユーザーの指示 2026-12-06: ドイツの移動・リアクションで包囲される可能性があれば、都市でなければ後退する）
  //   周りの6ヘクスがすべて、ドイツ軍の支配地域か、ドイツ軍が動いて入れるヘクスなら「包囲の恐れ」（ai.js の encirclementRisk と同じ考え方）
  function germanThreat(state) {
    const board = { ...state, phase: 'move', turnSide: 'german' };
    const gs = germansOf(state);
    const coverage = R.unitCoverage(gs), reach = new Set();
    for (const g of gs) {
      if (g.disrupted || !g.movement) continue;
      for (const support of [null, ...R.moveChits(g)])
        for (const mode of g.mechanized ? ['normal', 'mechanized'] : ['normal']) {
          let routes; try { routes = R.movementOptions(board, g.id, { mode, support }); } catch (e) { routes = new Map(); }
          for (const hex of routes.keys()) reach.add(hex);
        }
    }
    const atRisk = hex => { const n = R.neighbors(hex); return R.isEncircled(hex, coverage) || (n.length === 6 && n.every(h => coverage.has(h) || reach.has(h))); };
    return { coverage, reach, atRisk };
  }
  /** 包囲の恐れがあり、都市にいない部隊 */
  function mustRetreat(state, threat) {
    return R.onMap(state, 'allied').filter(u => !u.marker && !u.disrupted && !R.city(u.hex) && threat.atRisk(u.hex));
  }
  /** 後退先: 包囲の恐れのないヘクス。連絡線の通じる所、都市・森・尾根、敵から離れた所を先に */
  function retreatList(state, u, cands, threat) {
    const near = nearFn(state), here = near(u.hex), line = R.lines(state, 'allied');
    const score = h => (line.has(h) ? 6 : 0) + (R.city(h) ? 4 : 0) + (R.forest(h) || R.ridge(h) ? 2 : 0) + (near(h) > here ? 3 : 0) - Math.abs(near(h) - (here + 2));
    return [...cands.keys()].filter(h => !threat.atRisk(h)).sort((a, b) => score(b) - score(a));
  }
  // ---------- 移動
  function moveOptions(state) {
    const near = nearFn(state), gHex = new Set(germansOf(state).map(u => u.hex));
    const threat = germanThreat(state), risky = new Set(mustRetreat(state, threat).map(u => u.id));
    const L = ['動ける部隊と、動ける先の候補（今の場所に留まるなら指示しない。「包囲の恐れ」の部隊は後退先へ動かすこと）:'];
    const options = {}, retreats = {};
    for (const u of R.onMap(state, 'allied').filter(u => !u.marker)) {
      const cands = new Map();
      for (const mode of ['normal', 'mechanized']) {
        let routes;
        try { routes = R.movementOptions(state, u.id, { mode }); } catch (e) { routes = new Map(); }
        for (const hex of routes.keys()) if (hex !== u.hex && !cands.has(hex)) cands.set(hex, mode);
      }
      if (!cands.size) continue;
      options[u.id] = cands;
      // 敵に近い順だけだと、後ろへ下がる先が候補から落ちる。後退先（包囲の恐れのない、敵から離れた所）も必ず入れる
      const back = retreatList(state, u, cands, threat);
      if (risky.has(u.id)) retreats[u.id] = back;
      const list = [...new Set([...back.slice(0, 15), ...[...cands.keys()].sort((a, b) => near(a) - near(b)).slice(0, 30)])];
      const tag = h => `${h}(${R.terrainName(h)}${D.cities[h] ? '・' + D.cities[h] : ''}${R.neighbors(h).some(n => gHex.has(n)) ? '・敵に隣接' : ''}${threat.atRisk(h) ? '・包囲の恐れ' : ''})`;
      L.push(`- ${u.id} ${u.name}（今 ${u.hex}${risky.has(u.id) ? '・包囲の恐れ' : ''}）候補: ` + list.map(tag).join(' ') +
        (risky.has(u.id) ? `\n  後退先: ${back.slice(0, 15).map(tag).join(' ') || 'なし'}` : ''));
    }
    return { text: L.join('\n'), options, retreats, risky };
  }
  function moves(state, done) {
    if (!active()) return;
    const { text, options, retreats, risky } = moveOptions(state);
    if (!Object.keys(options).length) return;
    consult('移動', board(state).join('\n') + text +
      '\n\n決まり: 「包囲の恐れ」の部隊は、都市にいるのでなければ、囲まれる前に後退先へ動かすこと。' +
      '\n連合軍の移動を決めてください。形: {"orders":[{"unit":"部隊ID","to":"ヘクス番号"}],"reason":"..."}', ans => {
      const plan = [];
      let dropped = 0, forced = 0;
      const threat = germanThreat(state);
      for (const o of Array.isArray(ans.orders) ? ans.orders : []) {
        const to = String(o.to), mode = options[o.unit] && options[o.unit].get(to);
        // 包囲の恐れの部隊を、また包囲の恐れのある所へ動かす手は使わない（下でプログラムが後退させる）
        if (risky.has(o.unit) && threat.atRisk(to) && !R.city(to)) { dropped++; continue; }
        const order = { unit: o.unit, to, mode, support: null };
        if (!mode || R.previewMoves(state, [...plan, order]).rejected.length) { dropped++; continue; }
        plan.push(order);
      }
      // Claude が後退させなかった「包囲の恐れ」の部隊は、プログラムが後退先へ動かす
      for (const id of risky) {
        if (plan.some(o => o.unit === id)) continue;
        for (const to of retreats[id] || []) {
          const order = { unit: id, to, mode: options[id].get(to), support: null };
          if (R.previewMoves(state, [...plan, order]).rejected.length) continue;
          plan.push(order); forced++; break;
        }
      }
      done(plan);
      return `移動${plan.length}部隊${forced ? '・包囲を避けて後退させた部隊' + forced : ''}${dropped ? '・ルールに合わず捨てた手' + dropped : ''}`;
    }, () => {}, state, safe(() => BulgeAI.moves(state)));
  }

  // ---------- 攻撃（答えが来るまで攻撃は決めない。失敗したらこれまでの AI の攻撃）
  function attacks(state, fallbackPlan, done) {
    if (!active()) return false;
    const targets = [...new Set(germansOf(state).map(g => g.hex))]
      .map(hex => ({ hex, legal: R.battleCandidates(state, hex) })).filter(t => t.legal.length);
    if (!targets.length) return false;
    const L = ['攻撃できる目標と、攻撃に加われる連合軍の部隊（1部隊は1つの目標だけ。攻撃しない目標は書かない）:'];
    for (const t of targets) {
      const defenders = R.at(state, t.hex).filter(u => u.side === 'german' && !u.marker).map(u => `${u.name}(攻撃力${u.attack}${u.disrupted ? '・混乱中' : ''})`).join('、');
      L.push(`- 目標 ${label(t.hex)}：守り ${defenders}／加われる部隊 ${t.legal.map(u => `${u.id} ${u.name}(攻撃力${u.attack})`).join('、')}`);
    }
    consult('攻撃', board(state).join('\n') + L.join('\n') +
      '\n\n連合軍の攻撃を決めてください。有利でなければ攻撃しなくてかまいません。形: {"attacks":[{"target":"ヘクス番号","attackers":["部隊ID"]}],"reason":"..."}', ans => {
      const plan = [];
      let dropped = 0;
      for (const a of Array.isArray(ans.attacks) ? ans.attacks : []) {
        const entry = { target: String(a.target), attackers: (Array.isArray(a.attackers) ? a.attackers : []).map(String) };
        if (R.validateAttacks(state, [...plan, entry])) plan.push(entry); else dropped++;
      }
      done(plan);
      return `攻撃${plan.length}か所${dropped ? '・ルールに合わず捨てた攻撃' + dropped : ''}`;
    }, () => done(fallbackPlan), state, fallbackPlan);
    return true;
  }

  // ---------- 支援チットの配属（Claude が決めた分を先に配り、残りはこれまでの AI）
  function support(state, done) {
    if (!active()) return false;
    const chits = state.hand.filter(id => R.chit(id).kind !== 'dummy');
    const recipients = state.phase === 'setup' ? R.onMap(state, 'allied').filter(u => !u.marker) : R.supportTargets(state);
    if (!chits.length || !recipients.length) return false;
    const L = ['手元の支援チット:'];
    for (const id of chits) L.push(`- ${id} ${R.chit(id).label}（${R.chit(id).kind}）`);
    L.push('配属できる部隊:');
    for (const u of recipients) L.push(`- ${u.id} ${u.name} ${label(u.hex)} 今の支援チット${u.support.length}枚${u.disrupted ? ' 混乱中' : ''}`);
    consult('支援チットの配属', board(state).join('\n') + L.join('\n') +
      '\n\n支援チットの配属先を決めてください。形: {"assign":[{"chit":"チットID","unit":"部隊ID"}],"reason":"..."}', ans => {
      const list = (Array.isArray(ans.assign) ? ans.assign : []).filter(a => chits.includes(String(a.chit)) && recipients.some(u => u.id === String(a.unit)))
        .map(a => ({ chit: String(a.chit), unit: String(a.unit) }));
      done(list);
      return `${list.length}枚`;
    }, () => done([]), state, safe(() => baselineSupport(state)));
    return true;
  }

  /** 連合軍の部隊が、あと何枚の支援チットを持てるか（輸送力 − 今持っている枚数） */
  function supportRoom(state) {
    return R.onMap(state, 'allied').filter(u => !u.marker)
      .reduce((s, u) => s + Math.max(0, (u.transport || 0) - R.transportableSupport(u).length), 0);
  }
  // ---------- 補給ポイント・増援と再登場の配置・混乱からの回復（答えの行動を done(actions) で返す）
  function admin(state, done) {
    if (!active()) return false;
    const side = 'allied', phase = state.phase;
    if (phase === 'supply') {
      const opts = state.stock.allied.map(i => ({ i, p: D.supply.allied[i][0], k: D.supply.allied[i][1] }));
      if (!opts.length) return false;
      const kinds = { normal: '増援あり', special: '特別増援（移動後に登場）' };
      consult('補給ポイントの選択', board(state).join('\n') + '選べる補給:\n' + opts.map(o => `- 番号${o.i}: ${o.p}ポイント${o.k ? '・' + kinds[o.k] : ''}`).join('\n') +
        `\n（増援は今まで${state.groups && state.groups.allied != null ? state.groups.allied : '?'}グループ登場。補給ポイントは混乱からの回復などに使う）` +
        // ユーザーの指示（2026-12-05）: 置き場所のない支援チットは捨てることになる。増援で置き場所を確保してから大きな補給を取る
        `\n今、支援チットを持たせられる空き: ${supportRoom(state)}枚（部隊の輸送力の合計から、今持っている枚数を引いたもの）。混乱中の部隊: ${R.onMap(state, 'allied').filter(u => !u.marker && u.disrupted).length}（回復は1部隊3ポイント）` +
        '\n大事な考え方: 補給ポイントはその後の支援フェイズで同じ数の支援チットになるが、置き場所（輸送力の空き）のない分はすべて捨てることになる。' +
        '置き場所が少ない序盤に大きなポイントを取るのは無駄。まず増援付きの補給を取って部隊を出し、支援チットの置き場所を確保してから、大きなポイントを取ること。' +
        '各番号の補給は一度取ると使えないので、大きなポイントは置き場所があるターンまで取っておく。' +
        '\n\nどれを取るか決めてください。形: {"index":番号,"reason":"..."}', ans => {
        const i = Number(ans.index);
        if (!state.stock.allied.includes(i)) return 'ルールに合わないので、ご自分で選んでください';
        done([{ type: 'supply', index: i, side }]);
        return opts.find(o => o.i === i).p + 'ポイント';
      }, () => {}, state, safe(() => BulgeAI.administration(state)));
      return true;
    }
    if (phase === 'reinforce' || phase === 'reentry') {
      if (state.events.length) return false;
      const units = R.eligiblePlacements(state);
      if (!units.length) return false;
      const L = [`${phase === 'reinforce' ? '増援' : '再登場'}で配置する部隊と、置けるヘクス:`];
      for (const u of units) L.push(`- ${u.id} ${u.name}(攻撃力${u.attack}) 置ける場所: ${R.placements(state, u.id).slice(0, 40).map(label).join('、')}`);
      consult(phase === 'reinforce' ? '増援の配置' : '再登場の配置', board(state).join('\n') + L.join('\n') +
        '\n\n配置を決めてください（1ヘクスに置ける数に注意）。形: {"place":[{"unit":"部隊ID","hex":"ヘクス番号"}],"reason":"..."}', ans => {
        const list = (Array.isArray(ans.place) ? ans.place : []).map(a => ({ type: 'place', unit: String(a.unit), hex: String(a.hex), side }));
        done(list);
        return list.length + '部隊';
      }, () => {}, state, safe(() => phase === 'reinforce' ? BulgeAI.reinforcements(state) : BulgeAI.administration(state)));
      return true;
    }
    if (phase === 'recovery') {
      const units = R.onMap(state, side).filter(u => u.disrupted && !u.marker);
      if (!units.length || state.supplyPoints < 3) return false;
      consult('混乱からの回復', board(state).join('\n') + `補給ポイント ${state.supplyPoints}（1部隊の回復に3ポイント）\n混乱中の部隊:\n` +
        units.map(u => `- ${u.id} ${u.name} ${label(u.hex)}`).join('\n') +
        '\n\n回復させる部隊を決めてください。形: {"recover":["部隊ID"],"reason":"..."}', ans => {
        const ids = [...new Set((Array.isArray(ans.recover) ? ans.recover : []).map(String))]
          .filter(id => units.some(u => u.id === id)).slice(0, Math.floor(state.supplyPoints / 3));
        done(ids.length ? [{ type: 'recover-batch', units: ids, side }] : []);
        return ids.length + '部隊';
      }, () => {}, state, safe(() => BulgeAI.administration(state)));
      return true;
    }
    return false;
  }

  // ---------- イベントの対象
  function event(state, chitId, options, done) {
    if (!active() || options.length < 2) return false;
    const L = [`イベント「${R.chit(chitId).label}」を置くヘクスの候補: ` + options.slice(0, 60).map(label).join('、')];
    consult('イベントの対象', board(state).join('\n') + L.join('\n') +
      '\n\n置くヘクスを1つ選んでください。形: {"hex":"ヘクス番号","reason":"..."}', ans => {
      const hex = String(ans.hex || '');
      if (!options.includes(hex)) return 'ルールに合わないので、これまでの AI の対象のまま';
      done(hex);
      return label(hex);
    }, () => {}, state, safe(() => { const gs = germansOf(state); return options.slice().sort((a, b) => Math.min(...gs.map(g => R.distance(g.hex, a))) - Math.min(...gs.map(g => R.distance(g.hex, b))))[0]; }));
    return true;
  }

  // ---------- 砲兵支援の出目（AI.battleDie を差し替える。答えが来るまではこれまでの AI の出目）
  const dieCache = new Map(), dieAsked = new Set();
  const origDie = BulgeAI.battleDie;
  BulgeAI.battleDie = function (state, profile) {
    const d0 = origDie(state, profile);
    if (!active() || !profile || profile.artillerySide !== 'allied') return d0;
    const q = state.combat && state.combat.queue && state.combat.queue[0];
    const key = state.revision + ':' + JSON.stringify(q && q.target);
    if (dieCache.has(key)) return dieCache.get(key);
    if (!dieAsked.has(key)) {
      dieAsked.add(key);
      const L = [`戦闘の砲兵支援で、連合軍が出目を選べます。連合軍は${state.combat && state.combat.side === 'allied' ? '攻撃側' : '防御側'}です。`];
      for (let face = 1; face <= 6; face++) {
        const adjusted = Math.min(6, face + (profile.dieAdd || 0));
        const dmg = R.combatDamage(profile, D.crt[adjusted - 1][profile.col]);
        L.push(`- 出目${face}: 攻撃側の損害 ${dmg.attackDamage}ずつ／防御側の損害 ${dmg.defendDamage}`);
      }
      consult('出目', board(state).join('\n') + L.join('\n') + '\n\n連合軍に一番よい出目を選んでください。形: {"die":数字,"reason":"..."}', ans => {
        const d = Number(ans.die);
        if (!(d >= 1 && d <= 6)) return 'ルールに合わないので、これまでの AI の出目のまま';
        dieCache.set(key, d);
        if (typeof window.__bulgeRender === 'function') window.__bulgeRender();
        return '出目' + d;
      }, () => {}, state, d0);
    }
    return d0;
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildPanel);
  else buildPanel();
  return { active, moves, attacks, support, event, admin, moveOptions, board };
})();
