'use strict';

// 激突！バルジ突破作戦 API版（ユーザーの指示 2026-12-03「一度ためしてみたい」）
//   連合軍の移動の案だけを Claude の API に考えさせる。攻撃・支援チット・増援はこれまでの AI のまま
//   返ってきた案はルールのプログラムで確かめ、合わない手は捨てる。失敗した時はこれまでの AI の案を使う
//   API キーはこのブラウザにだけ保存する（localStorage）。ページには書き込まない
const BulgeLLM = (() => {
  const R = BulgeRules, D = BulgeData;
  const KEY = 'bulge-llm-api-key', MODEL = 'bulge-llm-model', ON = 'bulge-llm-on';
  const MODELS = [['claude-haiku-5-5', 'Haiku 5.5（安い）'], ['claude-sonnet-5-5', 'Sonnet 5.5（かしこい・高め）']];
  const get = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 保存できなくても続ける */ } };
  let statusEl = null, reasonEl = null, busy = 0;
  const total = { calls: 0, input: 0, output: 0 };

  // ---------- 画面（右下の小さな枠）
  function buildPanel() {
    const box = document.createElement('details');
    box.id = 'llm-panel';
    box.open = !get(KEY);
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;background:#fffdf5;border:1px solid #887;border-radius:6px;padding:6px 10px;max-width:360px;font-size:13px;box-shadow:0 2px 6px rgba(0,0,0,.25)';
    box.innerHTML = `
      <summary style="cursor:pointer;font-weight:bold">Claude（API）</summary>
      <label style="display:block;margin-top:6px"><input type="checkbox" id="llm-on"> 連合軍の移動を Claude に考えさせる</label>
      <label style="display:block;margin-top:6px">モデル <select id="llm-model"></select></label>
      <label style="display:block;margin-top:6px">API キー <input id="llm-key" type="password" autocomplete="off" style="width:200px" placeholder="sk-ant-..."></label>
      <button id="llm-save" type="button" style="margin-top:6px">保存</button>
      <span style="font-size:11px;color:#666"> キーはこのブラウザにだけ保存されます</span>
      <p id="llm-status" style="margin:6px 0 0"></p>
      <p id="llm-reason" style="margin:4px 0 0;color:#444;white-space:pre-wrap"></p>`;
    document.body.appendChild(box);
    const sel = box.querySelector('#llm-model');
    for (const [id, label] of MODELS) {
      const o = document.createElement('option'); o.value = id; o.textContent = label; sel.appendChild(o);
    }
    sel.value = get(MODEL) || MODELS[0][0];
    box.querySelector('#llm-on').checked = get(ON) !== 'off';
    box.querySelector('#llm-key').value = get(KEY);
    box.querySelector('#llm-save').addEventListener('click', () => {
      put(KEY, box.querySelector('#llm-key').value.trim());
      put(MODEL, sel.value);
      put(ON, box.querySelector('#llm-on').checked ? 'on' : 'off');
      say(get(KEY) ? '保存しました。次の連合軍の移動から使います。' : 'キーが空です。これまでの AI で動きます。');
    });
    box.querySelector('#llm-on').addEventListener('change', e => put(ON, e.target.checked ? 'on' : 'off'));
    sel.addEventListener('change', () => put(MODEL, sel.value));
    statusEl = box.querySelector('#llm-status');
    reasonEl = box.querySelector('#llm-reason');
    say(get(KEY) ? '待機中' : 'API キーを入れてください（入れるまではこれまでの AI で動きます）');
  }
  function say(text, reason) {
    if (statusEl) statusEl.textContent = text;
    if (reasonEl && reason !== undefined) reasonEl.textContent = reason;
  }

  // ---------- 盤面を文章にする
  const label = hex => {
    const parts = [hex, R.terrainName(hex)];
    if (D.cities[hex]) parts.push(D.cities[hex]);
    return parts.join(' ');
  };
  function describe(state) {
    const allies = R.onMap(state, 'allied').filter(u => !u.marker);
    const germans = R.onMap(state, 'german').filter(u => !u.marker);
    const gHex = new Set(germans.map(u => u.hex));
    const near = hex => Math.min(30, ...germans.map(g => R.distance(hex, g.hex)));
    const lines = [];
    lines.push(`手番: 第${state.turn}ターン（全10ターン） ${R.sideName(R.actor(state))}の${R.phaseNames[state.phase] || state.phase}フェイズ`);
    lines.push('勝利条件:');
    lines.push(`- ドイツ軍は ${D.victoryCities.map(h => h + ' ' + D.cities[h]).join('、')} のどれか1つでも占領すると即座に勝つ。`);
    lines.push(`- 第10ターンの終わりに、ドイツ軍が ${R.finalVictoryCities.map(h => h + ' ' + D.cities[h]).join(' か ')} を支配しているか、連絡線の通じる都市を20か所以上支配していればドイツ軍の勝ち。そうでなければ連合軍の勝ち。`);
    lines.push('- 連合軍はドイツ軍の補給源を6か所以上支配しても勝つ。');
    const counts = R.germanCityCounts(state);
    lines.push(`今のドイツ軍の都市: 支配${counts.controlled}・連絡線あり${counts.connected}`);
    lines.push('');
    lines.push('ドイツ軍の部隊（敵）:');
    for (const g of germans) lines.push(`- ${g.name} ${label(g.hex)} 攻撃力${g.attack}${g.disrupted ? ' 混乱中' : ''}`);
    lines.push('');
    lines.push('連合軍の部隊（あなた）と、動ける先の候補（今の場所に留まるなら指示しない）:');
    const options = {};
    for (const u of allies) {
      const head = `- ${u.id} ${u.name} 今 ${label(u.hex)} 攻撃力${u.attack} 敵まで${near(u.hex)}${u.disrupted ? ' 混乱中' : ''}`;
      const cands = new Map();
      for (const mode of ['normal', 'mechanized']) {
        let routes;
        try { routes = R.movementOptions(state, u.id, { mode }); } catch (e) { routes = new Map(); }
        for (const hex of routes.keys()) if (hex !== u.hex && !cands.has(hex)) cands.set(hex, mode);
      }
      if (!cands.size) { lines.push(head + '（動けない）'); continue; }
      options[u.id] = cands;
      // 候補が多い時は、敵に近い・都市・守りやすい地形を優先して40か所まで
      const list = [...cands.keys()].sort((a, b) => near(a) - near(b)).slice(0, 40);
      lines.push(head);
      lines.push('    候補: ' + list.map(h => `${h}(${R.terrainName(h)}${D.cities[h] ? '・' + D.cities[h] : ''}${R.neighbors(h).some(n => gHex.has(n)) ? '・敵に隣接' : ''})`).join(' '));
    }
    return { text: lines.join('\n'), options };
  }

  const SYSTEM = 'あなたはボードウォーゲーム「激突！バルジ突破作戦」で連合軍を指揮する熟練プレイヤーです。' +
    '1944年12月のアルデンヌで、ドイツ軍の突破を食い止め、勝利条件の都市を守ります。' +
    '部隊を孤立させない、道路と都市を押さえる、守りやすい地形（森・尾根・市街地・要塞・川の後ろ）に入る、敵の進路をふさぐ、ことを考えてください。' +
    '答えは必ず次の JSON だけで返してください: {"orders":[{"unit":"部隊ID","to":"ヘクス番号"}],"reason":"日本語で3行以内の方針"}。' +
    '動かさない部隊は orders に入れません。候補にないヘクスは指定できません。';

  async function ask(state) {
    const { text, options } = describe(state);
    if (!Object.keys(options).length) return { orders: [], reason: '動ける部隊がありません', options };
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': get(KEY),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: get(MODEL) || MODELS[0][0],
        max_tokens: 2000,
        system: SYSTEM,
        messages: [{ role: 'user', content: text + '\n\n連合軍の移動を決めてください。' }],
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((body.error && body.error.message) || ('HTTP ' + res.status));
    total.calls++;
    total.input += (body.usage && body.usage.input_tokens) || 0;
    total.output += (body.usage && body.usage.output_tokens) || 0;
    const out = (body.content || []).map(c => c.text || '').join('');
    const json = out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1);
    const parsed = JSON.parse(json);
    return { orders: Array.isArray(parsed.orders) ? parsed.orders : [], reason: String(parsed.reason || ''), options };
  }

  /** app から呼ばれる。done(plan) で移動の案を差し替える。キーがなければ何もしない */
  function request(state, done) {
    if (!get(KEY) || get(ON) === 'off') return;
    const my = ++busy;
    say('Claude が考えています…（その間はこれまでの AI の案を表示しています）', '');
    ask(state).then(({ orders, reason, options }) => {
      if (my !== busy) return;
      const plan = [];
      let dropped = 0;
      for (const o of orders) {
        const mode = options[o.unit] && options[o.unit].get(String(o.to));
        if (!mode) { dropped++; continue; }
        const trial = R.previewMoves(state, [...plan, { unit: o.unit, to: String(o.to), mode, support: null }]);
        if (trial.rejected.length) { dropped++; continue; }
        plan.push({ unit: o.unit, to: String(o.to), mode, support: null });
      }
      const yen = Math.round(cost() * 150 * 10) / 10;
      say(`Claude の案に差し替えました（移動${plan.length}部隊${dropped ? '・ルールに合わず捨てた手' + dropped : ''}）。ここまで${total.calls}回・約${yen}円`, reason);
      done(plan);
    }).catch(err => {
      if (my !== busy) return;
      say('Claude に聞けませんでした（これまでの AI の案のままです）: ' + err.message, '');
    });
  }
  function cost() {
    const sonnet = (get(MODEL) || '').indexOf('sonnet') >= 0;
    const [i, o] = sonnet ? [2, 10] : [0.10, 0.50];
    return (total.input * i + total.output * o) / 1e6;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildPanel);
  else buildPanel();
  return { request, describe };
})();
