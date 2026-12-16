// Raid on St Nazaire 画面と進行
(function () {
  'use strict';
  const R = window.ROSN, L = window.ROSN_LAND, M = window.ROSN_MAP, AN = window.ROSN_ZONE_ANCHOR;
  const W = M.image.width, H = M.image.height, C = 38;
  // 海域の塗り分けは背景地図の境界に合わせる。座標は原寸の1/2。
  const BEAM_WATER = {
    Approach: [[3, 315], [70, 315], [70, 572], [3, 572]],
    Z: [[73, 220], [91, 217], [164, 165], [308, 149], [338, 162], [409, 188], [443, 208], [440, 270], [466, 287], [406, 353], [372, 375], [178, 328], [145, 307], [73, 306]],
    A: [[73, 306], [145, 307], [178, 328], [413, 393], [424, 402], [372, 572], [73, 572]],
    B: [[424, 402], [572, 437], [628, 409], [651, 423], [693, 445], [693, 572], [372, 572]],
    C: [[693, 445], [799, 445], [817, 454], [828, 376], [875, 375], [875, 447], [890, 465], [909, 470], [905, 490], [910, 508], [952, 540], [982, 547], [981, 572], [693, 572]],
    D: [[982, 547], [1097, 548], [1164, 545], [1188, 534], [1226, 508], [1284, 503], [1284, 572], [981, 572]],
  };
  let zoom = 0.6, S = null, selected = null, waiter = null, selCmd = null, cmdWaiter = null, reachMarks = {}, hideDest = false;
  let lastAction = null, previewAction = null;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  // ===== 画像 =====
  const boatImg = b => {
    const nm = b.commander === 'Stephens' ? 'stephens' : b.commander;
    if (b.isCamp) return `img/11-12_Campbeltown${b.scuttled ? '_scuttled' : ''}${b.speedLoss ? '-bk' : ''}.gif`;
    return `img/${b.sel}_${nm}${b.speedLoss ? '-bk' : ''}.gif`;
  };
  const cmdImg = c => `img/${c.name.toLowerCase()}${c.strength <= 3 ? '-b' : ''}.gif`;
  const gunImg = g => g.fired ? 'img/guns_back.gif' : `img/${g.id.toLowerCase()}.gif`;
  const lightImg = l => `img/${l.id}${l.power ? '' : '-bk'}.gif`;

  // ===== ログと選択 =====
  let recent = []; // 前回の確認のあとに出た記録（確認画面に細かい数字として出す）
  let fullLog = []; // 画面からは消えた分も含む全記録（「状況を書き出す」で使う）
  function log(t, cls) {
    recent.push(t); fullLog.push(t);
    const box = $('log'); const d = el('div', 'ln ' + (cls || ''), escape(t));
    box.appendChild(d); box.scrollTop = box.scrollHeight;
  }
  const escape = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  async function choose(title, options) {
    await flushPending(); // 前の判定の結果を見せて、盤面に反映してから次を聞く
    return new Promise(res => {
      const p = $('prompt'); p.innerHTML = ''; p.appendChild(el('div', 'ptitle', escape(title)));
      for (const o of options) {
        const b = el('button', 'opt' + (o.cls ? ' ' + o.cls : ''), escape(o.label));
        b.onclick = () => { p.innerHTML = ''; holdBoard = false; clearPreview(); recent = []; res(o.value); };
        if (o.action) bindPreview(b, o.action);
        else if (o.unit) { b.onmouseenter = () => hiUnit(o.unit); b.onmouseleave = clearHi; }
        p.appendChild(b);
      }
      render();
    });
  }
  const next = (label = '次へ') => choose('', [{ label, value: 1 }]);
  let hi = null;
  function hiUnit(u) { hi = u.area; render(); }
  function clearHi() { if (hi) { hi = null; render(); } }
  function clearPreview() { previewAction = null; hi = null; render(); }
  function bindPreview(button, action) {
    const show = () => { previewAction = action; render(); };
    const clear = () => { if (previewAction === action) clearPreview(); };
    button.onmouseenter = show;
    button.onfocus = show;
    button.onmouseleave = clear;
    button.onblur = clear;
  }
  // 記録の文から、いちばん大事な結果を拾って見出しにする（良い結果は緑、悪い結果は赤）
  const RESULT_WORDS = [
    ['設置できない', 'bad'], ['発見して撤去', 'bad'], ['遅動魚雷を発射', 'good'],
    ['沈没', 'bad'], ['爆発', 'bad'], ['破壊', 'good'], ['除去', 'good'], ['機能停止', 'good'], ['混乱', 'good'], ['効果なし', 'bad'], ['損傷', 'good'],
    ['爆薬を設置', 'good'], ['命中', 'good'], ['外れ', 'bad'],
  ];
  function headlineOf(label, lines) {
    // ドイツ軍がイギリスの艇・班を撃ったとき：当たれば赤（被弾）、外れれば緑（無事）
    const target = (label || '').split('→')[1] || '';
    if (/班（|ML |TML |MTB |MGB |Campbeltown/.test(target)) {
      if (/外れ/.test(label)) return { text: '外れ（無事）', tone: 'good' };
      const eff = (label.match(/命中・(.+)$/) || [])[1];
      if (eff === '効果なし' || /効果なし$/.test(label)) return { text: '命中したが効果なし', tone: 'good' };
      return { text: eff ? `被弾：${eff}` : '被弾', tone: 'bad' };
    }
    // イギリス軍の射撃がドイツ軍に当たったとき：減った戦力を出す（除去したらそれも）
    {
      const loss = lines.map(s => (s.match(/戦力−\d+/) || [])[0]).find(Boolean);
      if (loss) return { text: loss + (lines.some(s => s.includes('除去')) ? '・除去' : ''), tone: 'good' };
    }
    // イギリス軍の攻撃・魚雷・爆破：結果の文から拾う
    // 選んだ行動の文（label）には「設置」「損傷済み」などが入るので、結果の文があればそちらだけを見る
    const src = lines.length ? lines : [label || ''];
    const all = src.map(s => s.replace(/命中dr/g, 'dr').replace(/命中判定/g, '判定').replace(/命中率[0-9]+%/g, '').replace(/損傷済み/g, ''));
    for (const [w, tone] of RESULT_WORDS) {
      if (all.some(s => s.includes(w))) return { text: tone === 'bad' ? w : w + '！', tone };
    }
    return null;
  }
  // 結果の出し方：詳しく（今まで）／簡易（結果だけ：外れ・混乱など）。この端末に覚えておく
  let simpleResult = true;
  try { simpleResult = localStorage.getItem('rosn.resultSimple') !== '0'; } catch (e) {}
  // 結果の1行：かっこの中（指揮官名・ゾーン・目の内訳など）を省き、「だれ → だれ　結果」だけにする
  const plain = s => String(s || '').replace(/（[^（）]*）/g, '').replace(/（[^（）]*）/g, '').replace(/［[^［］]*］/g, '').replace(/[ 　]+/g, ' ').trim();
  function shortLine(action, head) {
    let t = plain(action.short || action.label).replace(/：(命中|効果|捕捉|復旧|照射先|補助電源|外洋遭遇|出現|移動)?(dr|DR)$/, '').replace(/：トライアド$/, '');
    t = t.replace(/ ?(自動)?命中・/, ' ').replace(/ → /g, ' → ');
    const word = head ? head.text.replace(/^被弾：/, '').replace(/！$/, '').replace(/（[^（）]*）/g, '') : '';
    if (word && !t.includes(word) && !(word.includes('効果なし') && t.includes('効果なし'))) t += '　' + word;
    return t;
  }
  // まだ結果を見せていない出来事（さいころを振らずに起きたこと：爆発など）を、次の判定の前に1つの結果として見せる
  async function showLoose() {
    const lines = recent.filter(s => !s.startsWith('──') && !s.startsWith('━━'));
    if (!lines.length) { recent = []; return; }
    await confirmResult({ kind: 'fire', label: lines[0].trim() }, lines.slice(1));
  }
  // 結果を画面中央に大きく出し、「確認」を押すまで待つ
  // 地図をスクロールして、その場所を見えている範囲の真ん中にする
  let lastBoatCenters = {};
  function centerOn(x, y) { const w = $('mapwrap'); w.scrollLeft = x * zoom - w.clientWidth / 2; w.scrollTop = y * zoom - w.clientHeight / 2; }
  function centerArea(id) { const a = M.areas[id]; if (a) centerOn(a.x, a.y); }
  function centerAction(action) {
    const pts = (action.list || [action]).map(p => p && p.to && actionPoint(p.to, lastBoatCenters)).filter(Boolean);
    if (pts.length) centerOn(pts.reduce((t, p) => t + p[0], 0) / pts.length, pts.reduce((t, p) => t + p[1], 0) / pts.length);
  }
  function confirmResult(action, details) {
    if (action.ger) centerAction(action); // ドイツ軍の射撃・移動は、その場所を地図の真ん中に出す
    pendingResult = null; pendingShort = null; // この画面で結果を見せる
    lastAction = action; previewAction = null; render();
    const held = holdBoard; // あなたが振った判定のあとは、結果を見せてから盤面を変える
    const lines = (details || recent).filter(s => !s.startsWith('──'));
    recent = [];
    const head = action.headline || (action.kind === 'move' || action.kind === 'gmove' ? null : headlineOf(action.label, lines));
    // 簡易判定：ドイツ軍の艇への攻撃は、1発ごとに出さずにためておき、フェイズの最後に1回で出す
    if (batch) {
      batch.push({ t: shortLine(action, head), tone: head && head.tone });
      // まとめて見せるときは、地図の矢印も全部まとめて描く（ドイツ軍の移動など）
      batch.acts = [...(batch.acts || []), ...(action.list || [action]).filter(x => x && x.to && x.from)];
      if (batch.acts.length) { lastAction = { kind: action.kind, label: action.label, list: batch.acts }; render(); }
      holdBoard = true; return Promise.resolve();
    }
    return new Promise(res => {
      const wrap = el('div', ''); wrap.id = 'confirm';
      const box = el('div', 'cbox');
      box.appendChild(el('div', 'cbig ' + (head && head.tone || ''), escape(shortLine(action, head))));
      {
        const more = document.createElement('details'); more.className = 'cmore'; more.open = !simpleResult;
        more.appendChild(el('summary', '', '詳しく'));
        more.appendChild(el('div', 'cdet', escape(action.label)));
        if (lines.length) { const d = el('div', 'cdet'); for (const s of lines) d.appendChild(el('div', '', escape(s))); more.appendChild(d); }
        if (action.note) more.appendChild(el('div', 'cnote', escape(action.note)));
        box.appendChild(more);
      }
      const ok = el('button', 'cok', '確認');
      ok.onclick = () => { wrap.remove(); if (held) { holdBoard = false; render(); } res(); };
      box.appendChild(ok); wrap.appendChild(box); document.body.appendChild(wrap); ok.focus();
    });
  }
  // 画面中央で選ばせる（大事な確認用）
  async function centerChoose(title, options) {
    await flushPending();
    return new Promise(res => {
      const wrap = el('div', ''); wrap.id = 'confirm';
      const box = el('div', 'cbox'); box.appendChild(el('div', 'cbig', escape(title)));
      let first = null;
      for (const o of options) {
        const b = el('button', 'cok', escape(o.label)); b.style.display = 'block'; b.style.margin = '12px auto 0';
        b.onclick = () => { wrap.remove(); res(o.value); }; box.appendChild(b); first ||= b;
      }
      wrap.appendChild(box); document.body.appendChild(wrap); first && first.focus();
    });
  }
  function showAction(action) {
    lastAction = action;
    previewAction = null;
    render();
  }
  function flash(b) { S.flash = b.sel; render(); setTimeout(() => { if (S && S.flash === b.sel) { S.flash = null; render(); } }, 900); }

  // ===== 地図の描画 =====
  function pos(x, y) { return { left: (x * zoom) + 'px', top: (y * zoom) + 'px' }; }
  // 虫めがね：駒にマウスを乗せると、3倍の絵と説明を出す
  function magnify(node, src, text) {
    node.addEventListener('mouseenter', e => {
      const m = $('magnify'); m.innerHTML = '';
      if (src) { const im = el('img', ''); im.src = src; m.appendChild(im); }
      if (text) m.appendChild(el('div', '', escape(text)));
      m.hidden = false; placeMag(e);
    });
    node.addEventListener('mousemove', placeMag);
    node.addEventListener('mouseleave', () => { $('magnify').hidden = true; });
  }
  function placeMag(e) {
    const m = $('magnify'); const r = m.getBoundingClientRect();
    let x = e.clientX + 18, y = e.clientY + 18;
    if (x + r.width > innerWidth) x = e.clientX - r.width - 18;
    if (y + r.height > innerHeight) y = e.clientY - r.height - 18;
    m.style.left = Math.max(4, x) + 'px'; m.style.top = Math.max(4, y) + 'px';
  }
  function piece(src, x, y, w, h, title, cls) {
    const i = el('img', 'pc ' + (cls || '')); i.src = src; if (title) magnify(i, src, title);
    Object.assign(i.style, pos(x, y), { width: w * zoom + 'px', height: h * zoom + 'px' });
    return i;
  }
  function badge(parent, txt, x, y, cls) {
    const b = el('div', 'badge ' + (cls || ''), txt); Object.assign(b.style, pos(x, y), { fontSize: Math.max(9, 14 * zoom) + 'px' });
    parent.appendChild(b);
  }
  function zoneSlots(zone) {
    const [x0, y0, cols] = AN[zone]; let i = 0;
    return w => { const col = i % cols, row = Math.floor(i / cols); i += w > C ? 2 : 1; return [x0 + col * (C + 3), y0 + row * (C + 3)]; };
  }
  // ===== スタックの中身：山にマウスを乗せると、中の駒を全部、大きな絵で並べて見せる。班・艇は押して選べる
  let stackTimer = null;
  function hideStack() { clearTimeout(stackTimer); const d = $('stackpop'); if (d) d.remove(); }
  function hideStackSoon() { clearTimeout(stackTimer); stackTimer = setTimeout(hideStack, 350); }
  function showStack(id, o, ev) {
    if (!o || o.fr.length + o.en.length < 2) return;
    clearTimeout(stackTimer);
    const old = $('stackpop'); if (old && old.dataset.area === id) return;
    hideStack(); $('magnify').hidden = true;
    const d = el('div', 'stackpop'); d.id = 'stackpop'; d.dataset.area = id;
    d.addEventListener('mouseenter', () => clearTimeout(stackTimer));
    d.addEventListener('mouseleave', () => hideStackSoon());
    d.appendChild(el('div', 'sp-h', `地点${id}のスタック（${o.fr.length + o.en.length}）`));
    const line = (side, title, list) => {
      if (!list.length) return;
      d.appendChild(el('div', 'sp-s ' + side, title));
      const box = el('div', 'sp-line'); d.appendChild(box);
      for (const { obj: u } of [...list].reverse()) { // 上の駒から
        let src, txt, fn = null;
        if (S.boats.includes(u)) { src = boatImg(u); txt = `${R.boatName(u)}${u.removed ? '\n' + (u.fate === 'sunk' ? '沈没' : '爆発') : ''}`; if (!u.removed) fn = () => selectBoat(u); }
        else if (S.cmds[u.name] === u) {
          const used = u.mfUsed || 0, left = Math.max(0, L.cmdMF(u) - used);
          const mv = S.phase === 'land' && !u.removed ? (used === 0 ? '\n未移動' : left > 0 ? `\n移動済（残り${left}MF）` : '\n移動済') : '';
          src = cmdImg(u); txt = u.removed ? `${u.name}班\n全滅` : `${u.name}班（${u.kind === 'demo' ? '爆破' : '強襲'}）\n戦力${u.strength} 弾薬${u.ammo}${mv}`;
          if (!u.removed) fn = () => { selCmd = u.name; hi = u.area; if (cmdWaiter) cmdWaiter(u); else render(); };
        }
        else if (S.guns[u.id] === u) { src = gunImg(u); txt = `砲${u.id}\n戦力${u.strength}${u.status === 'ooa' ? '\n機能停止' : u.status !== 'ok' ? '\n混乱' : ''}${u.fired ? '\n射撃済み' : ''}`; }
        else if (S.lights[u.id] === u) { src = lightImg(u); txt = `探照灯${u.id}${u.status === 'ooa' ? '\n機能停止' : u.status !== 'ok' ? '\n混乱' : ''}`; }
        else { src = u.remnant ? null : u.ac ? 'img/armored_car.gif' : `img/L${u.level}-${u.front}.gif`; txt = `${L.gerName(u)}\n戦力${u.str}`; }
        const card = el('div', 'sp-card ' + side + (fn ? ' sp-click' : '') + (S.cmds[u.name] === u && selCmd === u.name ? ' sp-sel' : ''));
        if (src) { const im = el('img', ''); im.src = src; card.appendChild(im); } else card.appendChild(el('div', 'sp-rem', String(u.str)));
        card.appendChild(el('div', 'sp-t', escape(txt).replace(/\n/g, '<br>')));
        if (fn) card.onclick = e => { e.stopPropagation(); hideStack(); fn(); };
        box.appendChild(card);
      }
    };
    line('fr', 'イギリス軍（上の駒から）', o.fr);
    line('en', 'ドイツ軍', o.en);
    document.body.appendChild(d);
    const r = d.getBoundingClientRect();
    let x = (ev ? ev.clientX : 100) + 16, y = (ev ? ev.clientY : 100) + 16;
    if (x + r.width > innerWidth) x = Math.max(4, (ev ? ev.clientX : 100) - r.width - 16);
    if (y + r.height > innerHeight) y = Math.max(4, innerHeight - r.height - 4);
    d.style.left = x + 'px'; d.style.top = y + 'px';
  }
  function boatTitle(b) {
    const cm = R.unlanded(b).map(n => `${n}(${S.cmds[n].strength})`).join('、');
    return `${b.sel} ${R.boatName(b)}\n砲${b.guns} 乗員${b.crew} 救助者${b.pax}${b.torp && !b.torpUsed ? ' 魚雷あり' : ''}\nMF ${R.mfLeft(b)}/${R.boatMF(b)}${cm ? '\nコマンド：' + cm : ''}`;
  }
  function beamMarker(map, kind, x, y, width, height) {
    const marker = el('div', kind);
    marker.setAttribute('aria-hidden', 'true');
    Object.assign(marker.style, pos(x, y), {
      width: Math.max(16, width * zoom) + 'px', height: Math.max(16, height * zoom) + 'px',
    });
    map.appendChild(marker);
    return marker;
  }
  function drawZoneBeam(map, zone) {
    const outline = BEAM_WATER[zone];
    if (outline) {
      const water = el('div', 'beam-water');
      const points = outline.map(([x, y]) => `${x * 200 / W}% ${y * 200 / H}%`);
      water.style.clipPath = `polygon(${points.join(', ')})`;
      water.setAttribute('aria-hidden', 'true');
      map.appendChild(water);
    } else {
      for (const [id, area] of Object.entries(M.areas)) {
        if (R.landZoneOf(id) === zone) beamMarker(map, 'beam-land', area.x, area.y, 32, 32);
      }
    }
  }
  function drawIllumination(map, beams, boatCenters, cmdCenters) {
    const panel = $('illumination');
    panel.hidden = !beams.length;
    panel.textContent = '';
    if (!beams.length) return;
    const statuses = el('div', 'beam-status');
    const zones = new Set();
    for (const { id, area, beam } of beams) {
      const item = el('span', 'beam-status-item');
      const zoneName = R.ZONE_NAME[beam.zone] || `陸上ゾーン${beam.zone}`;
      if (beam.trapped) {
        const cmd = beam.trapped.startsWith('cmd:') ? beam.trapped.slice(4) : '';
        const boat = cmd ? null : S.boats.find(b => b.sel === beam.trapped);
        const point = cmd ? cmdCenters[cmd] : boatCenters[beam.trapped];
        const targetName = cmd ? `${cmd}班` : boat ? boat.hull : beam.trapped;
        item.classList.add('trapped');
        item.textContent = `${id} → ${targetName} 捕捉`;
        if (point) {
          const marker = beamMarker(map, 'beam-captured', point[0], point[1], boat?.isCamp ? C * 2 + 12 : C + 12, C + 12);
          marker.appendChild(el('span', '', '光'));
        }
      } else {
        item.textContent = `${id} → ${zoneName} ${beam.effective ? '有効' : '効果なし'}`;
        if (beam.effective) {
          item.classList.add('effective');
          zones.add(beam.zone);
        }
      }
      if (beam.effective || beam.trapped) {
        const source = M.areas[area];
        beamMarker(map, 'beam-source', source.x, source.y, C + 12, C + 12);
      }
      statuses.appendChild(item);
    }
    for (const zone of zones) drawZoneBeam(map, zone);
    panel.appendChild(statuses);
  }
  function actionPoint(endpoint, boatCenters) {
    if (endpoint.area) {
      const area = M.areas[endpoint.area];
      return area && [area.x, area.y];
    }
    if (endpoint.center) return [M.image.width / 2, M.image.height / 2];
    if (endpoint.boat) return boatCenters[endpoint.boat.sel];
    const zone = AN[endpoint.zone];
    return zone && [zone[0] + (zone[2] * (C + 3)) / 2, zone[1] + C / 2];
  }
  function drawAction(map, boatCenters) {
    const action = previewAction || lastAction;
    const status = $('actionresult');
    status.hidden = false;
    status.style.visibility = action ? 'visible' : 'hidden';
    status.textContent = action ? action.label : '\u00a0';
    if (!action) return;
    for (const part of action.list || [action]) drawArrow(map, part, action.kind, boatCenters); // 複数の矢印（ドイツ軍の移動など）にも対応
  }
  function drawArrow(map, action, kind, boatCenters) {
    if (!action || !action.to || !action.from) return; // 矢印のない結果（自沈・ゲーム終了など）
    const to = actionPoint(action.to, boatCenters);
    if (!to) return;
    for (const origin of action.from) {
      const from = actionPoint(origin, boatCenters);
      if (!from) continue;
      const dx = (to[0] - from[0]) * zoom, dy = (to[1] - from[1]) * zoom;
      const distance = Math.hypot(dx, dy);
      if (distance < 10) continue;
      const arrow = el('div', 'map-arrow ' + kind);
      arrow.setAttribute('aria-hidden', 'true');
      Object.assign(arrow.style, pos(from[0], from[1]), {
        top: from[1] * zoom - 2 + 'px', width: Math.max(4, distance - 11) + 'px',
        transform: `rotate(${Math.atan2(dy, dx)}rad)`,
      });
      map.appendChild(arrow);
    }
    const point = el('div', 'map-action-point ' + kind);
    point.setAttribute('aria-hidden', 'true');
    Object.assign(point.style, pos(to[0], to[1]));
    map.appendChild(point);
  }
  // あなたの判定：「さいころを振る」を押す → 出た目を見せる → 「結果を見る」で先へ（盤面は結果を見たあとで変える）
  let holdBoard = false;
  let batch = null; // 簡易判定でためている結果の1行
  const quickGer = () => !!($('opt-quickger') && $('opt-quickger').checked);
  async function endBatch(title) {
    await flushPending();
    const list = batch; batch = null;
    if (!list || !list.length) { holdBoard = false; render(); return; }
    await new Promise(res => {
      const wrap = el('div', ''); wrap.id = 'confirm';
      const box = el('div', 'cbox');
      box.appendChild(el('div', 'cbig', escape(title)));
      const d = el('div', 'cbatch'); for (const x of list) d.appendChild(el('div', x.tone || '', escape(x.t))); box.appendChild(d);
      const ok = el('button', 'cok', '確認');
      ok.onclick = () => { wrap.remove(); holdBoard = false; render(); res(); };
      box.appendChild(ok); wrap.appendChild(box); document.body.appendChild(wrap); ok.focus();
    });
  }
  let pendingResult = null; // 振ったあと、まだ結果を見せていない判定
  let pendingShort = null; // 途中で結果を見せるときの1行（命中の効果など）
  const noteResult = (t) => { pendingShort = t; };
  // まだ見せていない判定の結果があれば、ここで見せて（確定）、「確認」で盤面に反映する
  async function flushPending() {
    if (!pendingResult) return;
    const label = pendingResult; pendingResult = null;
    const short = pendingShort; pendingShort = null;
    const last = recent.filter(s => !s.startsWith('──')).slice(-1)[0];
    const head = short ? null : headlineOf(label, recent.filter(s => !s.startsWith('──')));
    await confirmResult({ kind: 'fire', label, short: short || (head || !last ? null : last.trim()), headline: short ? { text: '', tone: 'bad' } : undefined });
  }
  const rnd6 = () => { let v = 0; for (let i = 0; i < 5; i++) { const a = new Uint32Array(1); crypto.getRandomValues(a); v = 1 + Math.floor(a[0] / 4294967296 * 6); } return v; }; // 5回振って5回目を出す
  // chain：前の判定の続き（命中の効果のあとの複数損失、照射先のあとの捕捉など）。前の結果は出さず、まとめて最後に1行で見せる
  async function humanRoll(title, kind = 'dr', who = 'you', chain = false) {
    if (!chain) {
      await flushPending(); // 前の判定の結果を見せ終えてから、次の判定に進む
      await showLoose(); // さいころを振らずに起きたこと（爆発など）があれば、別に見せる
    }
    render();
    if (who !== 'you') {
      const names = kind === 'triad' ? 3 : kind === 'DR' ? 2 : 1;
      const v = Array.from({ length: names }, rnd6);
      holdBoard = true; pendingResult = title;
      return kind === 'triad' ? { r: v[0], c: v[1], w: v[2], sum: v[1] + v[2], sel: v[1] * 10 + v[2] } : kind === 'DR' ? { c: v[0], w: v[1], sum: v[0] + v[1] } : v[0];
    }
    return new Promise(res => {
      const wrap = el('div', ''); wrap.id = 'confirm';
      const box = el('div', 'cbox');
      box.appendChild(el('div', 'chead' + (who === 'ger' ? ' bad' : ''), who === 'you' ? 'あなたの判定' : who === 'ger' ? 'ドイツ軍の判定' : '判定'));
      box.appendChild(el('div', 'cbig', escape(plain(title))));
      const btn = el('button', 'cok', 'さいころを振る');
      btn.onclick = () => {
        const names = kind === 'triad' ? ['赤', '色', '白'] : kind === 'DR' ? ['色', '白'] : [''];
        const v = names.map(rnd6);
        const shown = el('div', 'cdice');
        names.forEach((n, i) => shown.appendChild(el('span', 'die', `${n ? escape(n) : ''}<b>${v[i]}</b>`)));
        const sum = kind === 'triad' ? v[1] + v[2] : kind === 'DR' ? v[0] + v[1] : v[0];
        btn.replaceWith(shown);
        const go = el('button', 'cok', '結果を見る');
        go.onclick = () => {
          wrap.remove(); holdBoard = true; pendingResult = title;
          res(kind === 'triad' ? { r: v[0], c: v[1], w: v[2], sum, sel: v[1] * 10 + v[2] } : kind === 'DR' ? { c: v[0], w: v[1], sum } : v[0]);
        };
        box.appendChild(go); go.focus();
      };
      box.appendChild(btn); wrap.appendChild(box); document.body.appendChild(wrap); btn.focus();
      if (who !== 'you') btn.onclick(); // アプリが振る判定は、振った目をすぐ見せる
    });
  }
  function render() {
    if (holdBoard) return;
    if (!S) { drawPlan(); return; }
    const map = $('map');
    map.style.width = W * zoom + 'px'; map.style.height = H * zoom + 'px';
    map.style.clipPath = S && S.cropBox ? `inset(${S.cropBox.y0 * zoom}px ${(W - S.cropBox.x1) * zoom}px ${(H - S.cropBox.y1) * zoom}px ${S.cropBox.x0 * zoom}px)` : '';
    map.querySelectorAll('.pc,.badge,.hi,.lab,.dest,.rem,.map-arrow,.map-action-point,.beam-water,.beam-land,.beam-source,.beam-captured,.laring,.latag,.primring,.boatla,.tgtag,.torpring,.planmark,.plantag').forEach(n => n.remove());
    $('mapimg').style.width = W * zoom + 'px';
    if (hi && M.areas[hi]) { const a = M.areas[hi]; const h = el('div', 'hi'); Object.assign(h.style, pos(a.x - 30, a.y - 30), { width: 60 * zoom + 'px', height: 60 * zoom + 'px' }); map.appendChild(h); }
    // 区域の状態
    for (const [id, a] of Object.entries(S.area)) {
      const p = M.areas[id]; if (!p) continue;
      const src = a.destroyed ? 'img/destroy.gif' : a.sunk ? 'img/sunk.gif' : a.withdrawn ? 'img/withdrawn.gif' : a.damaged ? 'img/damaged.gif' : null;
      const word = a.destroyed ? '破壊' : a.sunk ? '沈没' : a.withdrawn ? '撤退' : '損傷';
      if (src) { map.appendChild(piece(src, p.x - 14, p.y - 30, 28, 28, `${id}：${word}${a.destroyed ? '（勝利点を得た）' : a.damaged ? '（勝利点は終了時に半分）' : ''}`)); badge(map, word, p.x - 14, p.y - 2, a.destroyed ? 'tag-good' : 'tag-mid'); }
    }
    // ===== スタック：同じエリアの駒は、丸のすぐ左に味方、すぐ右に敵の山を作って、きちんと積む
    // 下から：全滅・沈没 → 移動済 → 未移動（上）。1枚ごとに少し斜めにずらして、枚数が分かるようにする
    const occ = {}, slot = new Map(), stackEls = new Map();
    const occAdd = (area, side, obj, w, h) => { if (!area || !M.areas[area] || L.isBox(area)) return; ((occ[area] ||= { fr: [], en: [] })[side]).push({ obj, w, h }); };
    const CC0 = Math.round(C * 1.3);
    for (const b of S.boats) { const la = b.removed ? ((b.fate === 'sunk' || b.fate === 'exploded') ? b.lastLa : null) : b.la; if (la) occAdd(la, 'fr', b, b.isCamp ? C * 2 : C, C); }
    for (const c of Object.values(S.cmds)) if ((c.landed && !c.removed) || (c.landed && c.removed && !c.exited && !c.embarked && c.area && M.areas[c.area])) occAdd(c.area, 'fr', c, CC0, CC0);
    for (const g of Object.values(S.guns)) if (g.status !== 'destroyed') occAdd(g.area, 'en', g, C, C);
    for (const l of Object.values(S.lights)) occAdd(l.area, 'en', l, C, C);
    for (const g of (S.ger || []).filter(g => !g.removed)) occAdd(g.area, 'en', g, C, C);
    const rank = u => u.removed ? 0 : S.phase === 'land' && S.cmds[u.name] === u ? ((u.mfUsed || 0) > 0 ? 1 : 2) : 1;
    for (const [id, o] of Object.entries(occ)) {
      const a = M.areas[id], R0 = 22, STEP = 5;
      for (const side of ['fr', 'en']) {
        const list = side === 'fr' ? [...o.fr].sort((x, y) => rank(x.obj) - rank(y.obj)) : o.en;
        list.forEach((u, i) => {
          const x = side === 'fr' ? a.x - R0 - u.w - i * STEP : a.x + R0 + i * STEP;
          slot.set(u.obj, { x, y: a.y - u.h / 2 - i * STEP, i, top: i === list.length - 1, area: id, side, n: list.length });
        });
        o[side] = list;
      }
    }
    const xy = obj => { const s = slot.get(obj); return s ? [s.x, s.y] : null; };
    let markAt = 0;
    const mark = () => { markAt = map.children.length; };
    const grab = obj => {
      const s = slot.get(obj); if (!s) return;
      const els = [...map.children].slice(markAt);
      // 山の下の駒の札は隠す（中身はマウスを乗せると出る一覧で見る）
      if (!s.top) for (const e of els) if (e.classList.contains('badge')) e.remove();
      stackEls.set(obj, els.filter(e => e.isConnected));
      if (occ[s.area].fr.length + occ[s.area].en.length > 1) for (const e of els) if (e.classList.contains('pc')) { e.addEventListener('mouseenter', ev => showStack(s.area, occ[s.area], ev)); e.addEventListener('mouseleave', () => hideStackSoon()); }
    };
    // 砲と探照灯
    const off = { '222A': [-40, -14], '222B': [2, -14], '434A': [-40, -10], '434B': [2, -10], '464A': [-40, -10], '464B': [2, -10], '300A': [-40, -20], '300B': [2, -20] };
    for (const g of Object.values(S.guns)) {
      if (g.status === 'destroyed') continue;
      const a = M.areas[g.area]; let [dx, dy] = off[g.id] || [-19, -19];
      if (slot.has(g)) { const [sx, sy] = xy(g); dx = sx - a.x; dy = sy - a.y; }
      mark();
      map.appendChild(piece(gunImg(g), a.x + dx, a.y + dy, C, C, `砲${g.id} 戦力${g.strength} 指定ゾーン${g.zones.join('') || 'なし'}${g.fired ? '（射撃済み）' : ''}`));
      if (g.status !== 'ok') { map.appendChild(piece(g.status === 'ooa' ? 'img/out_of_action.gif' : 'img/disrupt.gif', a.x + dx + 14, a.y + dy + 14, 26, 26, `砲${g.id}：${g.status === 'ooa' ? '機能停止（このゲーム中は撃てない）' : '混乱（次の復旧まで撃てない）'}`)); badge(map, g.status === 'ooa' ? '停止' : '混乱', a.x + dx + 14, a.y + dy + 40, 'tag-good'); }
      grab(g);
    }
    for (const l of Object.values(S.lights)) {
      const a = M.areas[l.area]; const [lx, ly] = xy(l) || [a.x - 19, a.y - 19];
      mark();
      map.appendChild(piece(lightImg(l), lx, ly, C, C, `探照灯${l.id} 照射${l.zones.join('')}`));
      if (l.status !== 'ok') { map.appendChild(piece(l.status === 'ooa' ? 'img/out_of_action.gif' : 'img/disrupt.gif', lx + 14, ly + 14, 26, 26, `探照灯${l.id}：${l.status === 'ooa' ? '機能停止' : '混乱'}`)); badge(map, l.status === 'ooa' ? '停止' : '混乱', lx + 14, ly + 40, 'tag-good'); }
      grab(l);
    }
    // 艇
    const slots = {}; const laCount = {}; const boatCenters = {}; lastBoatCenters = boatCenters;
    const beams = Object.values(S.lights).filter(l => l.beam && R.lightOK(l));
    // 沈没・爆発した艇も、その場所に網掛けで残す（イギリスへ帰った艇は出さない）
    for (const b of [...S.boats.filter(b => !b.removed), ...S.boats.filter(b => b.removed && (b.fate === 'sunk' || b.fate === 'exploded'))]) {
      const lost = b.removed;
      const la = lost ? b.lastLa : b.la;
      const w = b.isCamp ? C * 2 : C; let x, y;
      if (la && slot.has(b)) [x, y] = xy(b);
      else if (la) { const a = M.areas[la]; const k = laCount[la] = (laCount[la] || 0) + 1; x = a.x + 16 + (k - 1) * 10; y = a.y - 30 + (k - 1) * 10; }
      else { if (!AN[b.zone]) continue; (slots[b.zone] ||= zoneSlots(b.zone)); [x, y] = slots[b.zone](w); }
      mark();
      boatCenters[b.sel] = [x + w / 2, y + C / 2];
      const cls = (selected === b.sel ? 'sel ' : '') + (S.flash === b.sel ? 'flash ' : '') + (R.mfLeft(b) > 0 && S.phase === 'move' && !b.moveDone ? 'canmove' : '');
      if (lost) {
        const i = piece(boatImg(b), x, y, w, C, `${R.boatName(b)}：${b.fate === 'sunk' ? '沈没' : '爆発'}`, 'cmd-dead'); map.appendChild(i);
        const h = el('div', 'pc dead-hatch'); Object.assign(h.style, pos(x, y), { width: w * zoom + 'px', height: C * zoom + 'px' }); h.title = i.title; map.appendChild(h);
        badge(map, b.fate === 'sunk' ? '沈没' : '爆発', x, y + C - 12, 'tag-dead');
        grab(b);
        continue;
      }
      const i = piece(boatImg(b), x, y, w, C, boatTitle(b), cls); i.onclick = () => selectBoat(b); map.appendChild(i);
      let bx = x;
      if (b.onFire) { badge(map, '炎', bx, y + C - 12, 'fire'); bx += 14; }
      if (b.dead) { badge(map, '停', bx, y + C - 12, 'dead'); bx += 14; }
      if (b.sinking) { badge(map, '沈', bx, y + C - 12, 'sink'); bx += 14; }
      if (b.mfLost) badge(map, b.mfLost >= 2 ? '変' : '避', bx, y + C - 12, 'ev');
      grab(b);
    }
    // ドイツ軍
    const gCount = {};
    for (const g of (S.ger || []).filter(g => !g.removed)) {
      const a = M.areas[g.area]; const k = gCount[g.area] = (gCount[g.area] || 0) + 1;
      const box = L.isBox(g.area);
      let x = box ? a.x - 60 + ((k - 1) % 5) * 26 : a.x + 4 + (k - 1) * 9, y = box ? a.y + 30 + Math.floor((k - 1) / 5) * 26 : a.y - 2 + (k - 1) * 9;
      if (!box && slot.has(g)) [x, y] = xy(g);
      mark();
      const isNew = g.born === S.turn; // このターンに出現したドイツ軍は赤枠で目立たせる
      if (g.remnant) { const d = el('div', 'pc rem' + (isNew ? ' newger' : ''), String(g.str)); Object.assign(d.style, pos(x, y), { width: C * zoom + 'px', height: C * zoom + 'px', fontSize: 20 * zoom + 'px', lineHeight: C * zoom + 'px' }); d.title = L.gerName(g); map.appendChild(d); }
      else { const pc = piece(g.ac ? 'img/armored_car.gif' : `img/L${g.level}-${g.front}.gif`, x, y, C, C, `${L.gerName(g)}（エリア${g.area}）`); if (isNew) pc.classList.add('newger'); map.appendChild(pc); if (g.str !== g.front) badge(map, String(g.str), x, y + C - 12, 'red'); }
      grab(g);
    }
    // 爆薬
    for (const [id, a] of Object.entries(S.area)) if (a.charges) {
      const p = M.areas[id];
      map.appendChild(piece(a.charges.risk ? 'img/prepared-b.gif' : 'img/prepared.gif', p.x + 10, p.y - 40, 26, 26,
        a.charges.risk ? `${id}：爆薬危険（爆発しなかった爆薬。ドイツ兵に見つかると撤去される。爆破フェイズでもう一度爆破できる）`
          : `${id}：爆薬設置済み（${a.charges.by || ''}班。次のターン以降の爆破フェイズで爆破できる）`));
      badge(map, a.charges.risk ? '爆薬危険' : '爆薬', p.x + 38, p.y - 36, 'tag-charge');
    }
    // コマンド部隊
    const cmdCount = {}, cmdCenters = {};
    // 全滅した班も、全滅した場所に網掛けで残す（急にいなくなると分かりにくいので）。生きている班を上に積む
    const isDead = c => c.landed && c.removed && !c.exited && !c.embarked && c.area && M.areas[c.area];
    const cmdList = Object.values(S.cmds).filter(c => c.landed && !c.removed).concat(Object.values(S.cmds).filter(isDead));
    for (const c of cmdList) {
      const dead = c.removed;
      const a = M.areas[c.area]; const k = cmdCount[c.area] = (cmdCount[c.area] || 0) + 1;
      const CC = Math.round(C * 1.3);
      let x = a.x - 52 - (k - 1) * 10, y = a.y - 14 + (k - 1) * 22;
      if (slot.has(c)) [x, y] = xy(c);
      mark();
      cmdCenters[c.name] = [x + CC / 2, y + CC / 2];
      const i = piece(cmdImg(c), x, y, CC, CC, `${c.name}班（${c.kind === 'demo' ? '爆破班 主目標' + c.primary : '強襲班'}）戦力${c.strength} 弾薬${c.ammo}`, (c.kind === 'demo' ? 'cmd-demo ' : 'cmd-assault ') + (selCmd === c.name ? 'sel' : (S.phase === 'land' && L.cmdMF(c) - (c.mfUsed || 0) > 0 ? 'canmove' : '')));
      i.onclick = () => { selCmd = c.name; if (cmdWaiter) cmdWaiter(c); render(); };
      if (dead) { i.onclick = null; i.classList.remove('sel', 'canmove'); i.classList.add('cmd-dead'); i.title = `${c.name}班：全滅（地点${c.area}）`; }
      map.appendChild(i);
      if (dead) { const h = el('div', 'pc dead-hatch'); Object.assign(h.style, pos(x, y), { width: CC * zoom + 'px', height: CC * zoom + 'px' }); h.title = i.title; map.appendChild(h); }
      badge(map, dead ? `${c.name} 全滅` : `${c.name} ${c.strength}`, x, y + CC - 2, dead ? 'tag-dead' : (c.kind === 'demo' ? 'tag-demo' : 'tag-assault') + (selCmd === c.name ? ' tag-sel' : ''));
      // 陸上移動のあいだは、まだ動かしていない班と、動かした班をはっきり分ける
      if (!dead && S.phase === 'land' && !L.isBox(c.area)) {
        const used = c.mfUsed || 0, left = Math.max(0, L.cmdMF(c) - used);
        const atGoal = c.kind === 'demo' && L.planTarget(c) === c.area;
        if (used === 0 && !atGoal && Object.keys(L.cmdReach(c)).length) { i.classList.add('unmoved'); badge(map, L.needsHand(c) ? '未移動（手で動かす）' : '未移動', x, y - 18, 'tag-unmoved'); }
        else if (used > 0) badge(map, left > 0 ? `移動済（残り${left}MF）` : '移動済', x, y - 18, 'tag-moved');
      }
      grab(c);
    }
    // 山の中の重なり順を揃える（下の駒から順に描き直す）。山の枚数を右上に出す。敵のいるエリアは赤い輪
    for (const [id, o] of Object.entries(occ)) {
      for (const side of ['fr', 'en']) {
        for (const u of o[side]) for (const e of stackEls.get(u.obj) || []) map.appendChild(e);
        if (o[side].length > 1) { const t = o[side][o[side].length - 1], s = slot.get(t.obj); badge(map, '×' + o[side].length, s.x + t.w - 14, s.y - 10, 'stackn ' + side); }
      }
      if (L.hasEnemy(id)) { const a = M.areas[id]; const ring = el('div', 'pc enring'); Object.assign(ring.style, pos(a.x - 22, a.y - 22), { width: 44 * zoom + 'px', height: 44 * zoom + 'px' }); map.appendChild(ring); }
    }
    // 移動先
    for (const [id, cost] of Object.entries(hideDest ? {} : reachMarks)) {
      // 中が透明な緑の輪（下のエリアが見える・クリックできる）と、右上に小さく移動力
      const a = M.areas[id]; const R2 = 24;
      const d = el('div', 'pc dest'); Object.assign(d.style, pos(a.x - R2, a.y - R2), { width: R2 * 2 * zoom + 'px', height: R2 * 2 * zoom + 'px' });
      const n = el('div', 'pc destmf', String(cost)); Object.assign(n.style, pos(a.x + R2 - 8, a.y - R2 - 8), { width: 20 * zoom + 'px', height: 20 * zoom + 'px', fontSize: 13 * zoom + 'px', lineHeight: 20 * zoom + 'px' });
      for (const e of [d, n]) { e.title = `${id}へ移動（${cost} MF）`; e.onclick = () => cmdWaiter && cmdWaiter({ dest: id }); map.appendChild(e); }
    }
    // 指定上陸エリア（艇が乗り降りさせる場所）をいつも青い輪と「上陸」の字で示す
    for (const id of ['336', '366']) { // 111 はキャンベルタウン専用で、ほかの艇は迎えに来られないので出さない
      const a = M.areas[id]; if (!a || R.areaGone(id)) continue; const R4 = 34;
      const ring = el('div', 'laring'); Object.assign(ring.style, pos(a.x - R4, a.y - R4), { width: R4 * 2 * zoom + 'px', height: R4 * 2 * zoom + 'px' });
      ring.title = `上陸エリア ${id}`; map.appendChild(ring);
      const tag = el('div', 'latag', `上陸${id}`); Object.assign(tag.style, pos(a.x - R4, a.y + R4 - 4), { fontSize: 13 * zoom + 'px' }); map.appendChild(tag);
    }
    // 選んだ爆破班の主目標を赤い輪で示し、班から点線の矢印でつなぐ
    const sc = selCmd && S.cmds[selCmd];
    if (sc && sc.landed && !sc.removed && sc.kind === 'demo' && sc.primary && M.areas[sc.primary] && !(S.area[sc.primary] || {}).destroyed && !R.areaGone(sc.primary)) {
      const a = M.areas[sc.primary], R3 = 30;
      const ring = el('div', 'primring'); Object.assign(ring.style, pos(a.x - R3, a.y - R3), { width: R3 * 2 * zoom + 'px', height: R3 * 2 * zoom + 'px' });
      ring.title = `${sc.name}班の主目標 ${sc.primary}`; map.appendChild(ring);
      if (sc.area !== sc.primary) drawArrow(map, { from: [{ area: sc.area }], to: { area: sc.primary } }, 'target', boatCenters);
    }
    drawBoatPlan(map, boatCenters);
    // 海上移動中は魚雷の推奨目標にオレンジの点線の輪、選んだ艇からは矢印
    if (S.phase === 'move') {
      const marked = new Set();
      for (const b of S.boats) {
        const t = R.torpPlan(b); if (!t || !M.areas[t.id]) continue;
        if (!marked.has(t.id)) {
          marked.add(t.id); const a = M.areas[t.id], r = 34;
          const ring = el('div', 'torpring'); Object.assign(ring.style, pos(a.x - r, a.y - r), { width: r * 2 * zoom + 'px', height: r * 2 * zoom + 'px' });
          ring.title = `魚雷の目標：${t.name}`; map.appendChild(ring);
        }
        if (selected === b.sel) drawArrow(map, { from: [{ boat: b }], to: { area: t.id } }, 'fire', boatCenters);
      }
    }
    // ゾーン名
    if (S.dockside) { const z = S.dockside.zone; if (AN[z]) badge(map, `埠頭砲${S.dockside.n}`, AN[z][0], AN[z][1] - 60, 'dock'); }
    drawIllumination(map, beams, boatCenters, cmdCenters);
    drawTrails(map);
    drawAction(map, boatCenters);
    renderSide();
  }
  // 選んだ艇の予定上陸エリア（青い輪）と、乗っている爆破班の主目標（赤い輪と班名）を示す
  function drawBoatPlan(map, boatCenters) {
    const info = $('boatinfo');
    const b = selected && S.boats.find(x => x.sel === selected);
    if (!b || b.removed) { info.hidden = true; return; }
    const la = R.plannedLA(b);
    const lines = [];
    if (la && M.areas[la]) {
      const a = M.areas[la], r = 40;
      const ring = el('div', 'boatla'); Object.assign(ring.style, pos(a.x - r, a.y - r), { width: r * 2 * zoom + 'px', height: r * 2 * zoom + 'px' });
      map.appendChild(ring);
      drawArrow(map, { from: [{ boat: b }], to: { area: la } }, 'move', boatCenters);
      const z = R.laZone(la), need = R.laCost(b), left = R.mfLeft(b);
      let where;
      if (b.la === la) where = 'すでに上陸エリアにいる（乗船・下船フェイズで上陸）';
      else if (need == null) where = '行けない';
      else where = `ゾーン${z}から入る。現在 ${boatLocation(b)}、上陸エリアまで ${need} MF（このターン残り ${left} MF）`;
      lines.push(`<b>${escape(R.boatName(b))}</b>　予定上陸 <b>${la}</b>：${escape(where)}`);
    } else if (!b.isCamp) lines.push(`<b>${escape(R.boatName(b))}</b>　乗せているコマンド部隊はいない`);
    for (const n of R.unlanded(b)) {
      const c = S.cmds[n];
      if (c.kind !== 'demo' || !c.primary || !M.areas[c.primary] || (S.area[c.primary] || {}).destroyed || R.areaGone(c.primary)) continue;
      const a = M.areas[c.primary], r = 30;
      const ring = el('div', 'primring'); Object.assign(ring.style, pos(a.x - r, a.y - r), { width: r * 2 * zoom + 'px', height: r * 2 * zoom + 'px' });
      map.appendChild(ring);
      const tag = el('div', 'tgtag', escape(`${n} ${c.primary}`)); Object.assign(tag.style, pos(a.x - r, a.y + r - 2), { fontSize: Math.max(10, 13 * zoom) + 'px' });
      map.appendChild(tag);
      if (la) drawArrow(map, { from: [{ area: la }], to: { area: c.primary } }, 'target', boatCenters);
      lines.push(`爆破目標：${escape(n)}班 → ${c.primary}（${M.areas[c.primary].vp}勝利点）`);
    }
    info.innerHTML = lines.join('<br>');
    info.hidden = !lines.length;
  }
  function renderSide() {
    $('turn').textContent = `ターン ${R.turnName(S.turn)}（${S.turn + 1}/30）`;
    $('phase').textContent = S.phaseName || '';
    $('vp').textContent = `勝利点 ${S.vp}${S.survivorVP ? ' ＋生存者 ' + S.survivorVP.toFixed(1) : ''}`;
    $('flot').textContent = `艦隊砲力 ${R.flotillaGuns()}（援護射撃DRM +${R.flotillaDRM()}）`;
    renderCmdList();
    const t = $('gamelog'); t.innerHTML = '';
    const head = el('tr', '', '<th>番号</th><th>艇</th><th>位置</th><th>MF</th><th>乗員</th><th>砲/魚</th><th>救助者</th><th>コマンド</th>');
    t.appendChild(head);
    for (const b of S.boats) {
      const where = b.removed ? ({ England: 'イギリス', sunk: '沈没', exploded: '爆発' }[b.fate] || b.fate) : (R.ZONE_NAME[b.zone] + (b.la ? ' / ' + b.la : ''));
      const cm = b.commandos.map(n => { const c = S.cmds[n]; return `${n}${c.landed ? '（上陸' + c.area + '）' : ''} ${c.removed ? '全滅' : c.strength + '/弾' + c.ammo}`; }).join('<br>');
      const tr = el('tr', (selected === b.sel ? 'sel ' : '') + (b.removed ? 'gone' : ''),
        `<td>${b.sel}</td><td>${b.hull}<br>${b.commander}</td><td>${where}</td><td>${b.removed ? '' : R.mfLeft(b) + '/' + R.boatMF(b)}</td><td>${b.crew}/${b.crewMax}</td><td>${b.guns}${b.torp && !b.torpUsed ? '+T' : ''}</td><td>${b.pax}</td><td class="cm">${cm}</td>`);
      tr.onclick = () => selectBoat(b);
      t.appendChild(tr);
    }
  }
  function renderCmdList() {
    const t = $('cmdlist'); t.innerHTML = '';
    t.appendChild(el('tr', '', '<th>班</th><th>種類</th><th>戦力</th><th>弾薬</th><th>いる所</th><th>目標</th><th>爆薬</th>'));
    const order = c => c.removed ? 3 : c.landed ? 0 : 1;
    for (const c of Object.values(S.cmds).sort((a, b) => order(a) - order(b))) {
      const boat = S.boats.find(b => b.commandos.includes(c.name));
      const where = c.exited ? '脱出' : c.embarked ? `撤収（${boat ? R.boatName(boat) : '艇'}）` : c.removed ? '全滅' : c.landed ? `地点${c.area}` : c.embarked ? `撤収（${boat ? R.boatName(boat) : '艇'}）` : boat ? (boat.removed ? '—' : `${R.boatName(boat)}に乗船`) : '—';
      const cur = c.targets ? L.planTarget(c) : null;
      let tgt = c.kind !== 'demo' ? '' : c.targets
        ? c.targets.map(id => id === 'retreat' ? '撤退' : `${id === cur ? '▶' : ''}${id}${(S.area[id] || {}).destroyed ? '（破壊済）' : ''}`).join(' ')
        : c.primary ? `${c.primary}${(S.area[c.primary] || {}).destroyed ? '（破壊済）' : ''}` : '';
      if (L.needsHand(c)) tgt = '未移動（手で動かす）';
      const ch = Object.entries(S.area).filter(([, a]) => a.charges && a.charges.by === c.name).map(([id, a]) => id + (a.charges.risk ? '（危険）' : '')).join('、');
      const tr = el('tr', (selCmd === c.name ? 'sel ' : '') + (c.removed ? 'gone' : ''),
        `<td><b>${escape(c.name)}</b></td><td>${c.kind === 'demo' ? '爆破' : c.kind === 'assault' ? '強襲' : escape(c.kind || '')}</td><td>${c.removed ? 0 : c.strength}</td><td>${c.ammo}</td><td>${escape(where)}</td><td>${escape(tgt)}</td><td>${escape(ch)}</td>`);
      tr.onclick = () => { if (c.landed && !c.removed) { selCmd = c.name; hi = c.area; if (cmdWaiter) { cmdWaiter(c); return; } } else if (boat && !boat.removed) { selected = boat.sel; } render(); };
      t.appendChild(tr);
    }
  }
  function selectBoat(b) { selected = b.sel; previewAction = null; if (S.phase === 'move' && waiter) waiter(b); render(); }

  // ===== 海上移動の操作 =====
  function boatLocation(b) { return b.la ? `上陸地点${b.la}` : (R.ZONE_NAME[b.zone] || b.zone); }
  function boatMoveArrow(b, action) {
    const [key, destination] = action.key.split(':');
    if (!['move', 'la', 'leave', 'forced', 'ram'].includes(key)) return null;
    const to = key === 'move' ? { zone: destination } :
      key === 'leave' ? { zone: b.zone } : { area: key === 'ram' ? '111' : destination };
    const departure = b.la ? { area: b.la } : { zone: b.zone };
    const name = to.area ? `地点${to.area}` : R.ZONE_NAME[to.zone];
    const details = key === 'forced' ? '・強行上陸を試みる' : key === 'ram' ? '・体当たり' : '';
    return { kind: 'move', from: [departure], to, label: `${boatLocation(b)} → ${name}（${action.cost} MF${details}）` };
  }
  async function moveBoat(b, action) {
    const arrow = boatMoveArrow(b, action);
    const label = arrow && `${R.boatName(b)}　${arrow.label}`;
    recent = [];
    const res = await R.doAction(b, action.key);
    if (action.key.startsWith('forced')) { await confirmResult({ ...(arrow || {}), kind: 'move', label: label || '強行上陸', headline: b.la ? { text: '強行上陸 成功！', tone: 'good' } : { text: '強行上陸 失敗', tone: 'bad' } }); return; }
    if (arrow) showAction({ ...arrow, label });
    else if (res && res.label) showAction(res);
    else clearPreview();
  }
  // 魚雷艇を目標ゾーンへ進め、届けばそのまま撃つ
  async function torpGo(b, t, fire, quiet) {
    if (b.la) await R.doAction(b, 'leave');
    if (b.zone !== t.zone) {
      const go = R.boatActions(b).filter(a => a.key.startsWith('move:'));
      const exact = go.find(a => a.key === 'move:' + t.zone);
      if (exact) await R.doAction(b, exact.key);
      else { // 届かないときは、目標に一番近づくゾーンまで
        let best = null; for (const a of go) { const z = a.key.slice(5); const p = R.torpPlan({ ...b, zone: z, la: null }); if (p && (!best || p.moveCost < best.d)) best = { a, d: p.moveCost }; }
        if (best) await R.doAction(b, best.a.key);
      }
    }
    render();
    const now = R.boatActions(b).find(a => a.key === 'torp:' + t.id);
    if (fire && now) { recent = []; await R.doAction(b, now.key); render(); }
    else if (!quiet) showAction({ kind: 'move', from: [{ boat: b }], to: { zone: b.zone }, label: `${R.boatName(b)}：${boatLocation(b)}へ（魚雷は次のターン）` });
  }
  async function movementPhase() {
    S.phase = 'move'; await R.startMovement(); render();
    // キャンベルタウンはできる限り早く南側ケーソンへ向かう（8.2）
    const camp = S.boats.find(b => b.isCamp);
    if (camp && !camp.removed) { let a; while ((a = R.boatActions(camp)).length) await moveBoat(camp, a[0]); }
    // 撤退を命じた艇は、外洋へ自動で進める
    {
      const parts = [];
      for (const b of S.boats) if (b.retreating || R.planFleeDue(b)) { const r = await R.retreat(b); if (r) parts.push(r); }
      if (parts.length) { render(); await confirmResult({ kind: 'move', list: parts, label: `撤退する艇を外洋へ進めた（${parts.length}隻。作戦の記入で「撤退」にした艇を含む）` }, parts.map(p => p.label)); }
    }
    // 救助できる生存者がいれば、役目を終えた艇（撤退中の艇は除く）で自動で助ける
    {
      const done = [];
      for (let k = 0; k < 20; k++) {
        let hit = null;
        for (const b of S.boats) {
          if (b.isCamp || b.removed || b.retreating || b.moveDone || R.mfLeft(b) <= 0 || R.unlanded(b).length || R.torpPlan(b)) continue;
          const a = R.boatActions(b).find(x => x.key.startsWith('rescue:') && x.label.includes('生存者を救助'));
          if (a) { hit = { b, a }; break; }
        }
        if (!hit) break;
        const who = S.boats.find(x => x.sel === hit.a.key.slice(7));
        await R.doAction(hit.b, hit.a.key);
        done.push(`${R.boatName(hit.b)}が${who ? R.boatName(who) : '艇'}の生存者を救助`);
      }
      if (done.length) { render(); await confirmResult({ kind: 'move', label: done.join('、') }, done); }
    }
    // 作戦で「〇に残る」にした艇は、役目を終えたら、そのゾーンへ自動で進める
    {
      const parts = [];
      for (const b of S.boats) if (R.planStayDue(b)) { const r = await R.stayMove(b); if (r) parts.push(r); }
      if (parts.length) { render(); await confirmResult({ kind: 'move', list: parts, label: `残る場所へ進めた艇（${parts.length}隻）` }, parts.map(p => p.label)); }
    }
    // コマンド部隊を乗せた艇は、予定上陸エリアへ自動で進める
    if (S.opts.autoLand) {
      const parts = [];
      for (const b of S.boats) { const r = await R.autoAdvance(b); if (r) parts.push(r); }
      if (parts.length) { render(); await confirmResult({ kind: 'move', list: parts, label: `上陸へ向けて自動で進めた艇（${parts.length}隻）` }, parts.map(p => p.label)); }
    }
    // 魚雷艇は、開始時に決めた目標へ自動で進み、届けば撃つ（撃った結果はそのつど大きく出る）
    {
      const moved = [];
      for (const b of S.boats) {
        if (b.retreating) continue;
        const t = R.torpPlan(b);
        if (!t || t.hold || b.moveDone || R.mfLeft(b) <= 0) continue;
        const can = t.moveCost + 1 <= R.mfLeft(b);
        const from = boatLocation(b);
        selected = b.sel; await torpGo(b, t, can, true);
        if (!b.torpUsed && from !== boatLocation(b)) moved.push(`${R.boatName(b)}：${from} → ${boatLocation(b)}（${t.name}へ。撃つのは次のターン）`);
      }
      if (moved.length) { render(); await confirmResult({ kind: 'move', label: `魚雷艇を目標へ進めた（${moved.length}隻）` }, moved); }
    }
    while (true) {
      const movable = S.boats.filter(b => R.boatActions(b).length);
      const p = $('prompt'); p.innerHTML = '';
      p.appendChild(el('div', 'ptitle', '海上移動フェイズ：地図か表で艇を選び、行動を選んでください'));
      // 救助できる生存者がいるときは、見逃さないよう先頭に警告を出す
      {
        const rescues = [];
        for (const b of S.boats) for (const a of R.boatActions(b)) if (a.key.startsWith('rescue:') && a.label.includes('生存者を救助')) rescues.push({ b, a });
        if (rescues.length) {
          const w = el('div', 'rescuewarn'); w.appendChild(el('div', 'rescuehead', '救助できる生存者がいます（押すと救助します）'));
          for (const { b, a } of rescues) {
            const btn = el('button', 'opt', escape(`${R.boatName(b)}で、${a.label.replace('の生存者を救助（1 MF）', '')}の生存者を救助する（1 MF）`));
            btn.onclick = async () => {
              selected = b.sel; recent = [];
              const who = S.boats.find(x => x.sel === a.key.slice(7));
              await R.doAction(b, a.key); render();
              await confirmResult({ kind: 'move', label: `${R.boatName(b)}が${who ? R.boatName(who) : '艇'}の生存者を救助` });
              waiter && waiter(null);
            };
            w.appendChild(btn);
          }
          p.appendChild(w);
        }
      }
      // 魚雷を撃てる艇と狙う目標（撃ち漏らしがないよう先頭に出す）
      const torps = S.boats.map(b => ({ b, t: R.torpPlan(b) })).filter(x => x.t);
      if (torps.length) {
        const tb = el('div', 'torpbox'); tb.appendChild(el('div', 'torphead', '魚雷'));
        for (const { b, t } of torps) {
          if (t.now) {
            const btn = el('button', 'opt torp', escape(`★ 今撃てる：${R.boatName(b)} → ${t.name}（1 MF）`));
            btn.onclick = async () => { selected = b.sel; await moveBoat(b, t.now); waiter && waiter(null); };
            tb.appendChild(btn);
          } else if (!t.hold && !b.moveDone && R.mfLeft(b) > 0) {
            const can = t.moveCost + 1 <= R.mfLeft(b);
            const btn = el('button', 'opt torp', escape(can
              ? `★ ${R.boatName(b)}をゾーン${t.zone}へ進めて ${t.name} を魚雷攻撃（${t.moveCost}+1 MF）`
              : `▶ ${R.boatName(b)}を ${t.name} の方へ進める（ゾーン${t.zone}まで${t.moveCost} MF。撃つのは次のターン）`));
            btn.onclick = async () => { selected = b.sel; await torpGo(b, t, can); waiter && waiter(null); };
            tb.appendChild(btn);
          }
        }
        if (tb.children.length > 1) p.appendChild(tb); // 撃つ・撃ちに行く艇がないときは、魚雷の欄ごと出さない
      }
      const cur = S.boats.find(b => b.sel === selected && R.boatActions(b).length);
      const box = el('div', 'acts');
      if (cur) {
        const landing = [...new Set(R.unlanded(cur).map(n => S.cmds[n].landing))].join('・');
        box.appendChild(el('div', 'bname', escape(`${R.boatName(cur)}　現在 ${boatLocation(cur)}　残り ${R.mfLeft(cur)} MF${landing ? '　予定上陸 ' + landing : ''}`)));
        for (const a of R.boatActions(cur)) {
          const arrow = boatMoveArrow(cur, a);
          const btn = el('button', 'opt' + (a.key.startsWith('torp:') ? ' torp' : a.key === 'flee' ? ' flee' : ''), escape(arrow ? arrow.label : a.label));
          if (arrow) bindPreview(btn, { ...arrow, from: [{ boat: cur }], label: `${R.boatName(cur)}　${arrow.label}` });
          btn.onclick = async () => { await moveBoat(cur, a); waiter && waiter(null); };
          box.appendChild(btn);
        }
      } else box.appendChild(el('div', 'hint', movable.length ? `動ける艇：${movable.map(b => b.sel).join('、')}` : '動ける艇はありません'));
      p.appendChild(box);
      const end = el('button', 'opt end', '海上移動フェイズを終える'); p.appendChild(end);
      render();
      const r = await new Promise(res => { waiter = res; end.onclick = () => res('end'); });
      waiter = null;
      if (r === 'end') {
        // 移動もれを防ぐ：役目（上陸・魚雷・体当たり）が残っているのに、このターンまだ動かしていない艇
        const idle = S.boats.filter(b => !b.removed && !b.moveDone && !b.retreating && (b.mfUsed || 0) === 0 && R.mfLeft(b) > 0 && R.boatActions(b).length
          && (b.isCamp ? !b.rammed : (!b.la && R.unlanded(b).length > 0) || !!R.torpPlan(b)));
        if (idle.length) {
          const w = await centerChoose(`まだ動かしていない艇が${idle.length}隻あります（${idle.map(b => R.boatName(b)).join('、')}）。役目が残っています`,
            [{ label: '戻って動かす', value: 'back' }, { label: '動かさずに先へ進む', value: 'go' }]);
          if (w === 'back') { selected = idle[0].sel; continue; }
          log(`動かさずに進んだ艇：${idle.map(b => R.boatName(b)).join('、')}`);
        }
        break;
      }
    }
    S.phase = ''; R.endMovement(); render();
  }
  async function loadingPhase() {
    // 予定どおりの上陸エリアに着いた班は自動で上陸させる
    if (S.opts.autoLand) {
      const auto = R.landingOptions().filter(o => o.b.isCamp || o.c.landing === o.b.la);
      for (const o of auto) R.landCommando(o.b, o.c);
      if (auto.length) { render(); await confirmResult({ kind: 'move', list: auto.map(o => ({ from: [{ boat: o.b }], to: { area: o.b.la } })), label: `${auto.length}班が上陸` }); }
      if (!R.landingOptions().length) return;
    }
    while (true) {
      const opts = R.landingOptions();
      if (!opts.length) { log('上陸させられるコマンド部隊はいない'); return; }
      const v = await choose('乗船・下船フェイズ：上陸させるコマンド部隊を選んでください',
        opts.map((o, i) => ({ label: `${o.c.name}班（${R.boatName(o.b)}）を${o.b.la}に上陸`, value: i, unit: { area: o.b.la } }))
          .concat([{ label: 'すべて上陸させる', value: 'all' }, { label: '上陸を終える', value: 'end' }]));
      if (v === 'end') {
        // 上陸し忘れを防ぐ：まだ上陸できる班が残っていたら、中央で確かめる
        const names = opts.map(o => `${o.c.name}班`).join('、');
        const w = await centerChoose(`まだ上陸していない班が${opts.length}班あります（${names}）。上陸させますか`,
          [{ label: 'すべて上陸させる', value: 'all' }, { label: '上陸させずに先へ進む', value: 'skip' }]);
        if (w === 'skip') { log(`上陸させずに進んだ班：${names}`); return; }
        for (const o of R.landingOptions()) R.landCommando(o.b, o.c); render(); return;
      }
      if (v === 'all') { for (const o of opts) R.landCommando(o.b, o.c); render(); return; }
      R.landCommando(opts[v].b, opts[v].c); render();
    }
  }

  // ===== 陸の操作 =====
  async function landMovePhase() {
    L.startLandMove(); S.phase = 'land';
    const snapshot = structuredClone(S); let moved = false; // やり直し用に、移動前の状態をとっておく
    const hist = []; // 1手前に戻す用：移動するたびに、その前の状態をとっておく
    const restore = (snap) => { const fresh = structuredClone(snap); for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh); };
    // 作戦の記入どおり、爆破班を目標へ自動で進める
    {
      const plans = demoAutoPlans();
      if (plans.length) {
        const arrows = [];
        hist.push({ s: structuredClone(S), sel: selCmd });
        for (const x of plans) { arrows.push(landMoveArrow(x.c, x.to, x.cost)); L.moveCommando(x.c, x.to, x.cost); }
        moved = true; render();
        await confirmResult({ kind: 'move', list: arrows, label: `爆破班${plans.length}班を目標へ進めた（作戦の記入どおり）` },
          plans.map(x => `${x.c.name}班：${x.from} → ${x.to}（${x.cost} MF）目標${x.goal}まで${x.left ? 'あと' + x.left + ' MF' : '到着'}`));
      }
    }
    while (true) {
      const p = $('prompt'); p.innerHTML = '';
      p.appendChild(el('div', 'ptitle', 'コマンド部隊の移動：地図でコマンド部隊を選び、移動先（緑の数字＝使うMF）を選んでください'));
      // 爆破班をまとめて主目標へ進めるボタン（選択肢が多くても見えるよう先頭に置く）
      const plans = demoAutoPlans();
      let autoBtn = null;
      if (plans.length) {
        autoBtn = el('button', 'opt end', `▶ 爆破班を目標へまっすぐ進める（${plans.map(x => x.c.name).join('・')}）`);
        bindPreview(autoBtn, { kind: 'move', list: plans.map(x => landMoveArrow(x.c, x.to, x.cost)), label: `爆破班${plans.length}班を目標へ` });
        p.appendChild(autoBtn);
      }
      const c = selCmd && S.cmds[selCmd]; reachMarks = {};
      if (c && c.landed && !c.removed) {
        reachMarks = L.cmdReach(c);
        const why = [c.landedThisTurn === S.turn ? `上陸したターンなので${L.cmdMF(c)}MF` : '', L.hasEnemy(c.area) ? `敵（${L.enemyUnitsIn(c.area).map(L.unitName).join('・')}）のいる地点${c.area}から出るには、さらに1MF` : ''].filter(Boolean).join('。');
        p.appendChild(el('div', 'bname', `${c.name}班 戦力${c.strength} 残りMF ${Math.max(0, L.cmdMF(c) - (c.mfUsed || 0))}${why ? '　（' + why + '）' : ''}`));
        for (const [id, cost] of Object.entries(reachMarks).sort((a, b) => a[1] - b[1])) {
          const action = landMoveArrow(c, id, cost);
          const b = el('button', 'opt', escape(action.label)); b.onclick = () => cmdWaiter({ dest: id });
          bindPreview(b, action); p.appendChild(b);
        }
        if (c.kind === 'demo' && c.targets && !L.needsHand(c)) { const b = el('button', 'opt', '目標を解除'); b.onclick = () => cmdWaiter({ release: c.name }); p.appendChild(b); }
      }
      let undo = null, back = null;
      if (hist.length) { back = el('button', 'opt', '1手前に戻す（直前の移動を取り消す）'); p.appendChild(back); }
      if (moved) { undo = el('button', 'opt', '移動を全部やり直す（このフェイズの最初に戻す）'); p.appendChild(undo); }
      const end = el('button', 'opt end', 'コマンド部隊の移動を終える'); p.appendChild(end);
      render();
      const r = await new Promise(res => { cmdWaiter = res; end.onclick = () => res('end'); if (undo) undo.onclick = () => res('undo'); if (back) back.onclick = () => res('back'); if (autoBtn) autoBtn.onclick = () => res('auto'); });
      cmdWaiter = null;
      if (r === 'end') {
        // 移動もれを防ぐ：このターンまだ動いておらず、まだ動ける班（目標に着いている爆破班は除く）
        const idle = L.cmds().filter(c => !L.isBox(c.area) && (c.mfUsed || 0) === 0 && Object.keys(L.cmdReach(c)).length && !(c.kind === 'demo' && L.planTarget(c) === c.area));
        if (idle.length) {
          const w = await centerChoose(`まだ動かしていない班が${idle.length}班あります（${idle.map(c => `${c.name}班（${c.kind === 'demo' ? '爆破' : '強襲'}・地点${c.area}）`).join('、')}）`,
            [{ label: '戻って動かす', value: 'back' }, { label: '動かさずに先へ進む', value: 'go' }]);
          if (w === 'back') { selCmd = idle[0].name; hi = idle[0].area; continue; }
          log(`動かさずに進んだ班：${idle.map(c => c.name + '班').join('、')}`);
        }
        break;
      }
      if (r === 'auto') {
        const arrows = [];
        hist.push({ s: structuredClone(S), sel: selCmd });
        for (const x of plans) { arrows.push(landMoveArrow(x.c, x.to, x.cost)); L.moveCommando(x.c, x.to, x.cost); }
        moved = true; render();
        await confirmResult({ kind: 'move', list: arrows, label: `爆破班${plans.length}班を目標へ進めた` },
          plans.map(x => `${x.c.name}班：${x.from} → ${x.to}（${x.cost} MF）目標${x.goal}まで${x.left ? 'あと' + x.left + ' MF' : '到着'}`));
        continue;
      }
      if (r === 'back') {
        const h = hist.pop(); restore(h.s);
        moved = hist.length > 0; selCmd = h.sel || null; lastAction = null; previewAction = null;
        log('陸上移動：1手前に戻した');
        continue;
      }
      if (r === 'undo') {
        restore(snapshot); hist.length = 0;
        moved = false; selCmd = null; lastAction = null; previewAction = null;
        log('陸上移動をやり直した（このフェイズの最初に戻した）');
        continue;
      }
      if (r && r.release) {
        const rc = S.cmds[r.release];
        hist.push({ s: structuredClone(S), sel: rc.name });
        rc.tIdx = rc.targets.length; moved = true;
        log(`${rc.name}班：目標を解除（あとは手で動かす）`);
        continue;
      }
      if (r && r.dest) {
        const action = landMoveArrow(c, r.dest, reachMarks[r.dest]);
        hist.push({ s: structuredClone(S), sel: c.name });
        L.moveCommando(c, r.dest, reachMarks[r.dest]); moved = true;
        showAction(action);
      }
    }
    reachMarks = {}; S.phase = ''; L.endLandMove(); render();
  }
  // 地図上の移動コスト（単線1・二重線2。点線・三重線・消えたエリアは通らない）で、goal までの距離表を作る
  function distTo(goal) {
    const d = { [goal]: 0 }, q = [goal];
    while (q.length) {
      const x = q.shift();
      for (const e of R.adj[x] || []) {
        if (e.type === 'dashed' || e.type === 'triple' || e.to === '300' || R.areaGone(e.to)) continue;
        const nd = d[x] + (e.type === 'double' ? 2 : 1);
        if (d[e.to] === undefined || nd < d[e.to]) { d[e.to] = nd; q.push(e.to); }
      }
    }
    return d;
  }
  // まだ主目標に着いていない爆破班ごとに、このターン届く中で主目標に一番近いエリアを選ぶ
  function demoAutoPlans() {
    const plans = [];
    for (const c of L.cmds()) {
      const goal = c.targets ? L.planTarget(c) : c.primary;
      if (c.kind !== 'demo' || !goal || c.area === goal || (S.area[goal] || {}).destroyed || R.areaGone(goal)) continue;
      const d = distTo(goal); if (d[c.area] === undefined) continue;
      let best = null;
      for (const [to, cost] of Object.entries(L.cmdReach(c))) {
        if (L.isBox(to) || d[to] === undefined) continue;
        if (!best || d[to] < best.left || (d[to] === best.left && cost < best.cost)) best = { to, cost, left: d[to] };
      }
      if (best && best.left < d[c.area]) plans.push({ c, from: c.area, goal, ...best });
    }
    return plans;
  }
  function landMoveArrow(c, to, cost) {
    const destination = L.isBox(to) ? `${L.BOX[to]}欄へ撤退` : `地点${to}`;
    return { kind: 'move', from: [{ area: c.area }], to: { area: to }, label: `${c.name}班　地点${c.area} → ${destination}（${cost} MF）` };
  }
  async function britishFirePhase() {
    L.startCombat();
    while (true) {
      const opts = [];
      for (const c of L.cmds()) for (const o of L.britishFireOptions(c)) opts.push({ c, o });
      if (!opts.length) { log('射撃できるコマンド部隊はいない'); return; }
      const choices = opts.map(({ c, o }, i) => {
        const label = `${c.name}班（地点${c.area}・戦力${c.strength}） → ${o.label}`;
        return { label, value: i, action: { kind: 'fire', from: [{ area: c.area }], to: { area: o.e.area || o.e.u.area }, label } };
      });
      const v = await choose('コマンド部隊の射撃：攻撃を選んでください（各班1回、1エリアから2班まで）',
        choices.concat([{ label: '射撃を終える', value: 'end' }]));
      if (v === 'end') return;
      recent = [];
      await L.britishAttack(opts[v].c, opts[v].o); render();
      await confirmResult(choices[v].action);
    }
  }
  async function demolitionPhase() {
    // 作戦の記入どおり：目標に着いた爆破班は、爆薬を仕掛け、仕掛けてあれば爆破する
    for (const c of L.cmds()) {
      const t = L.planTarget(c);
      if (!t || c.area !== t) continue;
      const o = L.demoOptions(c).find(x => x.type === 'blow') || L.demoOptions(c).find(x => x.type === 'prep');
      if (!o) continue;
      recent = [];
      const before = S.area[t] || {}, wasDamaged = !!before.damaged;
      await L.demoAction(c, o); render();
      const a = S.area[t] || {};
      const isPrimary = c.targets && c.targets[0] === t;
      let note = '';
      if (o.type === 'prep') note = a.charges ? `爆薬を${t}に仕掛けた。次のターンの爆破フェイズで自動で爆破する。` : '設置できなかった。次のターンにもう一度自動で試す。';
      else if (a.destroyed) note = `${t}を破壊した。勝利点 ${S.vp}。${L.planTarget(c) ? `${c.targets[c.tIdx] === 'retreat' ? `次は上陸した地点${L.planTarget(c)}へ撤退する。` : `次は目標${L.planTarget(c)}へ自動で向かう。`}` : '決めた目標はこれで終わり。この班はあとは手で動かす。'}`;
      else note = a.charges && a.charges.risk ? '爆発しなかった（爆薬危険。ドイツ兵に見つかると撤去される）。' : `${t}は損傷${wasDamaged ? 'のまま' : ''}（勝利点は終了時に半分）。`;
      await confirmResult({ kind: 'fire', from: [{ area: t }], to: { area: t }, label: `${c.name}班（地点${t}）：${o.type === 'prep' ? '爆薬を設置' : '爆薬を爆破'}（作戦の記入どおり）`,
        note: note + (o.type === 'blow' && !a.destroyed && isPrimary ? '主目標なので、壊すまでほかの目標へは進めない（ルール）。とどまって次のターンにもう一度。' : '') });
      // 目標2・3で壊れなかったときだけ、とどまるか次へ進むかを聞く
      if (o.type === 'blow' && !a.destroyed && !isPrimary) {
        const nextId = c.targets[c.tIdx + 1];
        const v = await centerChoose(`${c.name}班：目標${t}は${a.charges ? '爆発しなかった' : '損傷にとどまった'}。どうしますか`,
          [{ label: `とどまって、次のターンにもう一度${a.charges ? '爆破' : '仕掛けて爆破'}する`, value: 'stay' },
           { label: nextId === 'retreat' ? '撤退する（上陸した地点へ戻る）' : nextId ? `次の目標${nextId}へ進む` : '目標をやめて、あとは手で動かす', value: 'next' }]);
        if (v === 'next') { c.tIdx++; log(`${c.name}班：目標${t}をやめて${nextId === 'retreat' ? '撤退' : nextId ? '次の目標' + nextId + 'へ' : '手で動かす'}`); }
      }
    }
    while (true) {
      const opts = [];
      for (const c of L.cmds()) for (const o of L.demoOptions(c)) opts.push({ c, o });
      if (R.canScuttle()) opts.push({ scuttle: true });
      if (!opts.length) break;
      const v = await choose('爆破フェイズ：行動を選んでください（各班1ターンに1回まで。勝利点になるのは建物・施設の爆破だけ）', opts.map((x, i) => ({ label: x.scuttle ? 'キャンベルタウンを自沈させる（最後の爆発が有利になる）' : `${x.c.name}班（${x.c.area}）：${x.o.label}`, value: i, unit: x.c ? { area: x.c.area } : null })).concat([{ label: '爆破フェイズを終える', value: 'end' }]));
      if (v === 'end') break;
      recent = [];
      if (opts[v].scuttle) {
        R.scuttle(); render();
        await confirmResult({ kind: 'fire', label: 'キャンベルタウンを自沈させた', headline: { text: '自沈', tone: 'good' }, note: 'ゲーム終了時のキャンベルタウンの爆発が有利になる（−2）。' });
      } else {
        const x = opts[v], id = x.c.area, before = (S.area[id] || {}).destroyed;
        await L.demoAction(x.c, x.o); render();
        const a = S.area[id] || {};
        const note = x.o.type === 'prep' ? (a.charges ? `爆薬を${id}に仕掛けた（地図に爆薬の印）。次のターンの爆破フェイズで「爆薬を起爆する」を選ぶと爆発させられる。` : 'このターンはもう設置できない。次のターンにもう一度試せる。')
          : x.o.type === 'blow' ? (a.destroyed && !before ? `${id}を破壊した。勝利点 ${S.vp}。` : a.charges && a.charges.risk ? '爆発しなかった。爆薬は「爆薬危険」になり、ドイツ兵に見つかると撤去される。次のターンにもう一度爆破できる。' : a.damaged ? `${id}は損傷（勝利点は終了時に半分）。` : '') : '';
        await confirmResult({ kind: 'fire', from: [{ area: id }], to: { area: id }, label: `${x.c.name}班（地点${id}）：${x.o.label.replace(/［.*$/, '').replace(/ [0-9]+%.*$/, '')}`, note });
      }
    }
    recent = [];
    await L.germanDiscovery();
    if (recent.length) await confirmResult({ kind: 'fire', label: 'ドイツ兵が「爆薬危険」の爆薬を探した' });
  }
  // 作戦で「撤退」にして、上陸した地点に戻ってきた爆破班
  const retreated = c => { L.planTarget(c); return c.kind === 'demo' && c.targets && c.targets[c.tIdx] === 'retreat' && c.area === c.landedAt; };
  async function embarkPhase() {
    // 撤退にした班は、聞かずに乗せる
    for (let o; (o = L.embarkOptions().find(x => retreated(x.c)));) L.embark(o.c, o.b);
    render();
    while (true) {
      // 上陸したばかりの班は、乗せる候補に出さない
      const opts = L.embarkOptions().filter(o => o.c.landedThisTurn !== S.turn && !retreated(o.c) && (o.c.strength < o.c.strengthMax || o.c.ammo <= 0)); if (!opts.length) return;
      // 選択肢が多いと下の方が隠れるので、「収容しない」を先頭に置く
      const v = await choose('艇に乗せて撤収させる班があれば選んでください。なければ「次のフェイズへ」',
        [{ label: '▶ 次のフェイズへ', value: 'end', cls: 'end' }].concat(opts.map((o, i) => ({ label: `${o.c.name}班（${o.c.area}・戦力${o.c.strength}）を${R.boatName(o.b)}に乗せる`, value: i, unit: { area: o.c.area } }))));
      if (v === 'end') return;
      L.embark(opts[v].c, opts[v].b); render();
    }
  }


  // ===== 部隊の軌跡と顛末（ゲームの終わりに地図に描き、レポートに書き出す） =====
  // フェイズの始めごとに、艇とコマンド部隊の居場所を記録する（場所が変わったときだけ）
  const unitColor = (i, n) => `hsl(${Math.round(i * 360 / Math.max(1, n))} 80% 42%)`;
  function boatWhere(b) {
    if (b.removed && b.fate === 'England') return { w: 'イギリス' };
    const la = b.removed ? b.lastLa : b.la;
    if (la && M.areas[la]) return { w: `上陸${la}`, x: M.areas[la].x, y: M.areas[la].y };
    if (AN[b.zone]) return { w: R.ZONE_NAME[b.zone] || b.zone, x: AN[b.zone][0] + C, y: AN[b.zone][1] + C / 2 };
    return null;
  }
  function cmdWhere(c) {
    if (!c.area || !M.areas[c.area]) return null;
    return { w: L.isBox(c.area) ? '盤外' : `地点${c.area}`, x: M.areas[c.area].x, y: M.areas[c.area].y };
  }
  function recordTrail() {
    if (!S) return;
    const t = (S.trail ||= {});
    const put = (key, p) => {
      if (!p) return;
      const arr = (t[key] ||= []); const last = arr[arr.length - 1];
      if (!last || last.w !== p.w) arr.push({ ...p, turn: R.turnName(S.turn) });
    };
    for (const b of S.boats) if (!(b.removed && (t['b:' + b.sel] || []).ended)) { put('b:' + b.sel, boatWhere(b)); if (b.removed) (t['b:' + b.sel] ||= []).ended = true; }
    for (const c of Object.values(S.cmds)) if (c.landed || c.removed) put('c:' + c.name, cmdWhere(c));
  }
  function boatFate(b) {
    if (!b.removed) { const p = boatWhere(b); return `盤上に残った（${p ? p.w : '—'}）　乗員${b.crew}　救助者${b.pax}`; }
    return { England: `イギリスへ帰還　乗員${b.crew}　救助者${b.pax}`, sunk: '沈没', exploded: '爆発' }[b.fate] || b.fate;
  }
  function cmdFate(c) {
    if (c.exited) return '盤外へ脱出';
    if (c.embarked) return '艇に乗って撤収';
    if (c.removed) return c.landed || c.area ? `全滅（地点${c.area}）` : '上陸前に失われた';
    if (c.landed) return `地点${c.area}に残った（戦力${c.strength}）`;
    return '上陸しなかった';
  }
  function trailUnits() {
    const t = S.trail || {};
    const list = [
      ...S.boats.map(b => ({ key: 'b:' + b.sel, name: R.boatName(b), kind: '艇', fate: boatFate(b), lost: b.removed && b.fate !== 'England' })),
      ...Object.values(S.cmds).map(c => ({ key: 'c:' + c.name, name: `${c.name}班（${c.kind === 'demo' ? '爆破' : '強襲'}）`, kind: 'コマンド部隊', fate: cmdFate(c), lost: c.removed && !c.exited && !c.embarked })),
    ];
    return list.map((u, i) => ({ ...u, color: unitColor(i, list.length), path: t[u.key] || [], off: (i % 6) * 5 - 12 }));
  }
  // 地図に重ねる軌跡（SVG）。点は少しずつずらして、重なっても見分けられるようにする
  function trailSvg(units, scale) {
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * scale}" height="${H * scale}" style="position:absolute;left:0;top:0;pointer-events:none">`,
      '<defs><marker id="tr-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>'];
    for (const u of units) {
      const pts = u.path.filter(p => p.x != null).map(p => [p.x + u.off, p.y + u.off]);
      if (!pts.length) continue;
      if (pts.length > 1) parts.push(`<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${u.color}" stroke-width="5" stroke-opacity=".85" stroke-linejoin="round" marker-end="url(#tr-arrow)"/>`);
      const [sx, sy] = pts[0], [ex, ey] = pts[pts.length - 1];
      parts.push(`<circle cx="${sx}" cy="${sy}" r="7" fill="${u.color}" stroke="#fff" stroke-width="2"/>`);
      if (u.lost) parts.push(`<path d="M${ex - 9},${ey - 9} L${ex + 9},${ey + 9} M${ex + 9},${ey - 9} L${ex - 9},${ey + 9}" stroke="#000" stroke-width="6"/><path d="M${ex - 9},${ey - 9} L${ex + 9},${ey + 9} M${ex + 9},${ey - 9} L${ex - 9},${ey + 9}" stroke="${u.color}" stroke-width="3"/>`);
    }
    parts.push('</svg>');
    return parts.join('');
  }
  function drawTrails(map) {
    map.querySelectorAll('.trail-svg').forEach(e => e.remove());
    if (!S || !S.showTrails) return;
    const d = el('div', 'trail-svg', trailSvg(trailUnits().filter(u => u.kind === 'コマンド部隊'), zoom)); d.style.position = 'absolute'; d.style.left = '0'; d.style.top = '0'; d.style.pointerEvents = 'none'; d.style.zIndex = '8';
    map.appendChild(d);
  }
  // レポート：艇とコマンド部隊ごとの活躍（敵をどれだけ倒したか、爆破・魚雷で何点稼いだか、最後に無事に逃げたか）
  function exportReport(total) {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const feats = S.feats || [];
    const vpOf = id => (M.areas[id] && M.areas[id].vp) || 0;
    const nameOf = id => R.SHIP_AREAS.includes(id) || id === '300' ? `艦船${id}` : /^(111|112|313|212)$/.test(id) ? `${id}（閘門・ケーソン）` : `建物・施設${id}`;
    // 損傷の得点（半分）は、ゲームの終わりにまだ損傷のまま（壊れていない）の目標だけ、最後に損傷させた部隊に付ける
    const lastDamager = {};
    for (const f of feats) if (f.kind === 'damage') lastDamager[f.area] = f;
    const row = (who, name, fate, lost) => {
      const mine = feats.filter(f => f.who === who);
      let vp = 0; const blasts = [];
      for (const f of mine) {
        if (f.kind === 'destroy') { vp += f.vp; blasts.push(`${f.how}で${nameOf(f.area)}を破壊（${f.vp}点）`); }
        if (f.kind === 'damage') { const a = S.area[f.area] || {}; const h = a.damaged && !a.destroyed && lastDamager[f.area] === f ? Math.floor(vpOf(f.area) / 2) : 0; vp += h; blasts.push(`${f.how}で${nameOf(f.area)}を損傷${h ? `（${h}点）` : ''}`); }
      }
      const loss = mine.filter(f => f.kind === 'gerLoss').reduce((t, f) => t + f.n, 0);
      const kills = mine.filter(f => f.kind === 'gerKill').length;
      const units = mine.filter(f => f.kind === 'unit').map(f => f.text);
      const enemy = [loss ? `ドイツ兵の戦力を${loss}減らした` : '', kills ? `${kills}部隊を除去` : '', ...units].filter(Boolean);
      return { name, vp, blasts, enemy, fate, lost, active: vp || blasts.length || enemy.length };
    };
    const boats = S.boats.map(b => row('b:' + b.sel, R.boatName(b), boatFate(b), b.removed && b.fate !== 'England'));
    const cmds = Object.values(S.cmds).map(c => row('c:' + c.name, `${c.name}班（${c.kind === 'demo' ? '爆破' : '強襲'}）`, cmdFate(c), c.removed && !c.exited && !c.embarked));
    const fleet = feats.filter(f => f.who === 'fleet').map(f => f.text);
    const table = (title, list) => `<h2>${title}</h2><table><tr><th>部隊</th><th>稼いだ点</th><th>爆破・魚雷</th><th>敵に与えた損害</th><th>最後</th></tr>${list.map(u => `<tr${u.active ? ' class="act"' : ''}><td>${esc(u.name)}</td><td class="n">${u.vp || ''}</td><td>${u.blasts.map(esc).join('<br>')}</td><td>${u.enemy.map(esc).join('<br>')}</td><td class="${u.lost ? 'lost' : 'safe'}">${esc(u.fate)}</td></tr>`).join('')}</table>`;
    const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>サン・ナゼール強襲 活躍の記録</title>
<style>body{margin:0;padding:20px;font:15px/1.6 "Hiragino Sans",sans-serif;background:#f4f1e8;color:#222}h1{font-size:22px;margin:0 0 4px}h2{font-size:18px;margin:20px 0 6px}.vp{font-size:17px;font-weight:bold}
table{border-collapse:collapse;background:#fff;width:100%}td,th{border:1px solid #ccc;padding:4px 10px;text-align:left;vertical-align:top}th{background:#e8e2d2}td.n{text-align:right;font-weight:bold}tr.act td:first-child{font-weight:bold}.lost{color:#b3261e;font-weight:bold}.safe{color:#1f6f3d}</style></head><body>
<h1>サン・ナゼール強襲　活躍の記録</h1>
<div class="vp">勝利点 ${total.toFixed(1)}（70以上で勝利）</div>
${table('コマンド部隊', cmds)}
${table('艇', boats)}
<h2>艦隊の援護射撃</h2><p>${fleet.length ? fleet.map(esc).join('、') : 'なし'}</p>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `rosn-report-${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ゲーム終了の地図を、コマンド部隊が通ったエリアだけに切り取って、その範囲が画面に入る大きさにする
  function cropToCommandos() {
    const pts = Object.entries(S.trail || {}).filter(([k]) => k.startsWith('c:')).flatMap(([, a]) => a.filter(p => p.x != null));
    if (!pts.length) { render(); return; }
    const pad = 70, xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const box = { x0: Math.max(0, Math.min(...xs) - pad), y0: Math.max(0, Math.min(...ys) - pad), x1: Math.min(W, Math.max(...xs) + pad), y1: Math.min(H, Math.max(...ys) + pad) };
    S.cropBox = box;
    const wrap = $('mapwrap');
    zoom = Math.max(0.3, Math.min(1.5, wrap.clientWidth / (box.x1 - box.x0), wrap.clientHeight / (box.y1 - box.y0)));
    render();
    wrap.scrollLeft = box.x0 * zoom; wrap.scrollTop = box.y0 * zoom;
  }
  // ===== 進行 =====
  // 同じフェイズの中で、イギリス軍の番からドイツ軍の番に変わるところで止まる
  async function sideStop(name) {
    await flushPending();
    log(`── ${name} ──`, 'phase'); render();
    await choose(`次は${name}です`, [{ label: `${name}を始める`, value: 1 }]);
  }
  async function phase(name) {
    await flushPending(); // 前のフェイズの最後の判定の結果を見せ終えてから
    recordTrail(); // 部隊の居場所を記録（ゲームの終わりの軌跡用）
    S.phaseName = name; lastAction = null; previewAction = null;
    $('log').innerHTML = ''; // 右側のログは今のフェイズの分だけ出す（終わったフェイズは消す）
    log(`── ${name} ──`, 'phase'); render();
    await choose(`次は「${name}」フェイズです`, [{ label: `${name}を始める`, value: 1 }]); // フェイズごとに止まる
  }
  async function play() {
    while (!S.over) {
      log(`━━ ターン ${R.turnName(S.turn)} ━━`, 'turn');
      await phase('砲・探照灯の復旧と照射'); if (quickGer()) batch = []; await L.auxPower(); await R.restoration(); await R.illumination(); /* 6.4：補助電源はターン開始時の状態で判定するので、復旧より先 */ if (batch) await endBatch('砲・探照灯の復旧と照射'); render();
      await phase('港湾防御射撃'); if (quickGer()) batch = []; await R.harborDefense(); if (batch) await endBatch('港湾防御射撃'); render();
      await phase('援護射撃'); await R.coveringFire(); render();
      await phase('埠頭防御射撃'); if (quickGer()) batch = []; await R.docksideFire(); if (batch) await endBatch('埠頭防御射撃'); render();
      await phase('海上移動'); await movementPhase();
      await phase('乗船・下船'); await loadingPhase(); await embarkPhase(); render();
      await phase('ドイツ軍出現'); if (quickGer()) batch = []; await L.activation(); if (batch) await endBatch('ドイツ軍出現'); render();
      await phase('陸上移動'); await landMovePhase(); await sideStop('ドイツ軍の移動'); if (quickGer()) batch = []; await L.moveGermans(); if (batch) await endBatch('ドイツ軍の移動'); render();
      await phase('陸上戦闘'); await britishFirePhase(); await sideStop('ドイツ軍の射撃'); await L.germanFire(); render();
      await phase('爆破'); await demolitionPhase(); render();
      await phase('ターン終了'); L.consolidate(); render();
      S.turn++;
      if (S.turn >= 30 || !R.britishLeft()) {
        await phase('ゲーム終了'); recent = []; const total = await R.finalResolution(); recordTrail(); S.showTrails = true; cropToCommandos();
        await confirmResult({ kind: 'end', label: `ゲーム終了：勝利点 ${total.toFixed(1)}（70以上で勝利、史実は53）`,
          headline: total >= 70 ? { text: 'イギリス軍の勝利！', tone: 'good' } : { text: '勝利点が足りない', tone: 'bad' },
          note: '遅動魚雷とキャンベルタウンの爆発は、ゲーム終了時にここで判定した。' });
        exportReport(total); // レポート（爆破の得点と与えた損害）を書き出す
        while (await choose('ゲーム終了：地図に部隊の軌跡を描きました。レポートを書き出しました（ダウンロード）', [{ label: 'レポートをもう一度書き出す', value: 'report' }, { label: 'もう一度遊ぶ', value: 1 }]) === 'report') exportReport(total);
        start(); return;
      }
    }
  }
  function start() {
    $('log').innerHTML = ''; fullLog = []; selected = null; lastAction = null; previewAction = null;
    // landing / primary を渡すと上陸エリア・主目標を史実から変えられる（engine.js newGame）。今は史実のまま。
    const plan = readPlan();
    const bombLevel = +$('opt-bomblevel').value;
    S = R.newGame({ bombLevel, noBombing: bombLevel > 0, u593: $('opt-u593') && $('opt-u593').checked, autoLand: $('opt-autoland').checked, ...plan });
    R.setUI({ log, choose, flash, render, showAction, confirmResult, humanRoll, noteResult }); L.setUI({ log, choose, render, showAction, confirmResult, centerArea }); L.init();
    if (bombLevel === 1) log('シナリオ16.1「爆撃なし」で遊んでいます（ルールどおり）');
    else if (bombLevel >= 2) log(`独自の段階${bombLevel}（ルールにはない。シナリオ16.1よりさらにイギリス軍が有利）で遊んでいます`);
    render(); play();
  }
  // ===== 作戦の記入（開始前） =====
  // 開始前は S がないので、地図のつながりだけで距離を測る（単線1・二重線2、点線・三重線は通らない）
  function planDist(goal) {
    const d = { [goal]: 0 }, q = [goal];
    while (q.length) {
      const x = q.shift();
      for (const e of R.adj[x] || []) {
        if (e.type === 'dashed' || e.type === 'triple' || e.to === '300') continue;
        const nd = d[x] + (e.type === 'double' ? 2 : 1);
        if (d[e.to] === undefined || nd < d[e.to]) { d[e.to] = nd; q.push(e.to); }
      }
    }
    return d;
  }
  const VP_AREAS = Object.keys(M.areas).filter(id => M.areas[id].vp > 0).sort((a, b) => M.areas[b].vp - M.areas[a].vp || a.localeCompare(b, 'en', { numeric: true }));
  const vpLabel = id => `${id}（${M.areas[id].vp}点${R.SHIP_AREAS.includes(id) ? '・艦船' : ''}）`;
  function buildPlan() {
    const box = $('plan'); box.innerHTML = '';
    box.appendChild(el('div', 'planhead', '作戦の記入'));
    box.appendChild(el('p', 'plannote', '始める前に、艇と爆破班の動きを決めておきます。決めたとおりに自動で進み、決め直しが要るところだけプレイ中に聞きます。最初は史実どおりに入っています。'));
    box.appendChild(el('p', 'plantiny', '選んだ場所は左の盤面に色の丸で出ます。表の行を押すと、その艇・班の場所だけが太く光ります（もう一度押すと元に戻る）。「作戦を保存」を押すと、次に開いたときも保存した内容で始まります。'));
    box.appendChild(el('div', 'planlegend', '<i style="border-color:#1565ff"></i>上陸地点<i style="border-color:#8e24aa;border-style:dashed"></i>魚雷の目標<i style="border-color:#e00000"></i>目標1<i style="border-color:#ff8f00"></i>目標2<i style="border-color:#f2d600"></i>目標3'));
    const sb = el('button', '', '作戦を保存'); sb.type = 'button';
    const rb = el('button', '', '最初の状態（史実）に戻す'); rb.type = 'button';
    const sm = el('span', 'plansaved', '');
    sb.onclick = () => { savePlan(); sm.textContent = '保存しました'; };
    rb.onclick = () => { try { localStorage.removeItem(PLAN_KEY); } catch {} planFocus = null; buildPlan(); };
    const btns = box.appendChild(el('div', 'planbtns')); btns.appendChild(sb); btns.appendChild(rb); btns.appendChild(sm);
    if (!box.dataset.wired) {
      box.dataset.wired = '1';
      box.addEventListener('change', () => { checkPlan(); drawPlan(); const m = box.querySelector('.plansaved'); if (m) m.textContent = ''; });
      box.addEventListener('click', e => {
        if (e.target.closest('select,button')) return;
        const tr = e.target.closest('tr[data-row]'); if (!tr) return;
        planFocus = planFocus === tr.dataset.row ? null : tr.dataset.row; drawPlan(true);
      });
    }
    // 艇
    box.appendChild(el('div', 'plansub', '艇'));
    const bt = el('table', 'plantable');
    bt.appendChild(el('tr', '', '<th>艇</th><th>乗せる班</th><th>上陸地点</th><th>魚雷の目標</th><th>役目のあと</th>'));
    for (const u of window.ROSN_UNITS.boats) {
      const tr = el('tr', ''); tr.dataset.row = 'b:' + u.sel;
      const camp = u.commander === 'Campbeltown';
      tr.appendChild(el('td', '', escape(camp ? 'キャンベルタウン' : `${u.type} ${u.commander}`)));
      const cs = u.commandos.map(n => window.ROSN_UNITS.commandos.find(c => c.name === n));
      tr.appendChild(el('td', '', escape(camp ? `${cs.length}班` : cs.length ? cs.map(c => `${c.name}（${c.kind === 'demo' ? '爆破' : '強襲'}）`).join('、') : '—')));
      const land = el('td', '');
      if (camp) land.textContent = '111（体当たり）';
      else if (cs.length) {
        const sel = el('select', ''); sel.dataset.land = u.sel;
        for (const id of ['336', '366']) { const o = el('option', '', id); o.value = id; sel.appendChild(o); }
        sel.value = cs[0].landing; land.appendChild(sel);
      } else land.textContent = '—';
      tr.appendChild(land);
      const torp = el('td', '');
      if (u.torpedo > 0) {
        const mtb = u.type === 'MTB';
        const sel = el('select', ''); sel.dataset.torp = u.sel;
        for (const id of mtb ? R.LOCKS : ['300', '313', '212']) { const o = el('option', '', escape(`${id === '300' ? 'シュペルブレッヒャー137' : '閘門' + id}${mtb ? '（遅動）' : ''}`)); o.value = id; sel.appendChild(o); }
        sel.value = R.TORP_DEFAULT[u.commander] || sel.options[0].value; torp.appendChild(sel);
        if (cs.length) torp.appendChild(el('div', 'plantiny', '班を上陸させてから撃つ'));
      } else torp.textContent = '—';
      tr.appendChild(torp);
      const after = el('td', '');
      if (camp) after.textContent = '—';
      else {
        const sel = el('select', ''); sel.dataset.after = u.sel;
        for (const [v, t] of [['flee', '撤退'], ['stay:Z', '前港(Z)に残る'], ['stay:A', 'Aに残る'], ['stay:B', 'Bに残る'], ['stay:C', 'Cに残る'], ['stay:D', 'Dに残る']]) { const o = el('option', '', t); o.value = v; sel.appendChild(o); }
        // 最初は、班を降ろす上陸地点のゾーン（336→B、366→C）。班がいなければ魚雷の目標のゾーン
        const la = u.commandos.length ? (window.ROSN_UNITS.commandos.find(c => c.name === u.commandos[0]) || {}).landing : null;
        const tz = R.TORP_TARGETS[R.TORP_DEFAULT[u.commander]];
        sel.value = la === '336' ? 'stay:B' : la === '366' ? 'stay:C' : tz && ['Z', 'A', 'B', 'C', 'D'].includes(tz) ? 'stay:' + tz : 'stay:B';
        after.appendChild(sel);
      }
      tr.appendChild(after);
      bt.appendChild(tr);
    }
    box.appendChild(el('div', 'planwrap')).appendChild(bt);
    box.appendChild(el('p', 'plantiny', '役目＝班の上陸と魚雷。「撤退」にした艇は、役目を終えた次の移動から自動で外洋へ向かいます（班も魚雷もない艇は最初から）。「残る」にした艇は、役目のあと手で動かします。'));
    // 爆破班
    box.appendChild(el('div', 'plansub', '爆破班の目標'));
    const dt = el('table', 'plantable');
    const htr = dt.appendChild(el('tr', '', '<th>班</th><th>目標1（主目標）</th><th>目標2</th><th>目標3</th>'));
    for (const k of [1, 2]) {
      const b = el('button', '', '全部撤退'); b.type = 'button';
      b.onclick = () => { document.querySelectorAll(`#plan select[data-tgt][data-k="${k}"]`).forEach(s => { s.value = 'retreat'; }); dt.dispatchEvent(new Event('change', { bubbles: true })); };
      htr.children[k + 1].appendChild(el('br', '')); htr.children[k + 1].appendChild(b);
    }
    const demos = window.ROSN_UNITS.commandos.filter(c => c.kind === 'demo');
    const primaries = demos.map(c => c.primary);
    const usedDef = new Set(primaries);
    for (const c of demos) {
      const tr = el('tr', ''); tr.dataset.row = 'd:' + c.name; tr.appendChild(el('td', '', escape(`${c.name}${c.boat === 'Campbeltown' ? '（キャンベルタウン）' : ''}`)));
      const d = planDist(c.primary);
      // 最初の目標2・3：主目標から近くて点の大きい所。班どうしでなるべく重ねない
      // （111はキャンベルタウンの体当たり先、44xのUボート掩体壕は近づくと守備隊が多く出るので、最初の案からは外す）
      const ok = id => id !== '111' && !/^44/.test(id) && d[id] !== undefined;
      const rank = list => list.sort((a, b) => M.areas[b].vp / (1 + d[b]) - M.areas[a].vp / (1 + d[a]));
      const fresh = rank(VP_AREAS.filter(id => ok(id) && !usedDef.has(id)));
      const near = [...fresh, ...rank(VP_AREAS.filter(id => ok(id) && usedDef.has(id) && !primaries.includes(id)))];
      const defs = [c.primary, near[0], near[1]];
      usedDef.add(near[0]); usedDef.add(near[1]);
      for (let k = 0; k < 3; k++) {
        const td = el('td', ''); const sel = el('select', ''); sel.dataset.tgt = c.name; sel.dataset.k = k;
        for (const id of VP_AREAS) { if (k === 0 && R.SHIP_AREAS.includes(id)) continue; const o = el('option', '', escape(vpLabel(id))); o.value = id; sel.appendChild(o); }
        if (k > 0) { const o = el('option', '', '撤退（上陸した地点へ戻る）'); o.value = 'retreat'; sel.appendChild(o); }
        sel.value = defs[k] || VP_AREAS[0]; sel.onchange = checkPlan; td.appendChild(sel); tr.appendChild(td);
      }
      dt.appendChild(tr);
    }
    box.appendChild(el('div', 'planwrap')).appendChild(dt);
    box.appendChild(el('p', 'plantiny', '爆破班は目標へ自動で進み、爆薬を仕掛けて爆破します。主目標を壊すまでは、ほかの目標は爆破できません（ルール）。目標2・3で爆発しなかったときだけ、とどまるか次へ進むかを聞きます。強襲班は上陸地点だけ決め、あとは自由に動かします。'));
    box.appendChild(el('div', 'planerr')).id = 'planerr';
    loadPlan();
    checkPlan();
    drawPlan();
  }
  // ----- 記入内容の保存（このブラウザの中だけ）-----
  const PLAN_KEY = 'rosn.plan.v1';
  let planFocus = null;
  const selKey = s => Object.entries(s.dataset).map(([k, v]) => k + '=' + v).sort().join('&');
  function savePlan() {
    const sel = {};
    document.querySelectorAll('#plan select').forEach(s => { sel[selKey(s)] = s.value; });
    const opts = { bomblevel: $('opt-bomblevel').value, autoland: $('opt-autoland').checked };
    try { localStorage.setItem(PLAN_KEY, JSON.stringify({ sel, opts })); } catch {}
  }
  function loadPlan() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(PLAN_KEY) || 'null'); } catch {}
    if (!d) return;
    document.querySelectorAll('#plan select').forEach(s => {
      const v = d.sel && d.sel[selKey(s)];
      if (v != null && [...s.options].some(o => o.value === v)) s.value = v;
    });
    if (d.opts) { $('opt-bomblevel').value = d.opts.bomblevel != null ? String(d.opts.bomblevel) : d.opts.nobomb ? '1' : '0'; $('opt-autoland').checked = d.opts.autoland !== false; }
  }
  // ----- 記入した場所を盤面に色の丸で出す（ゲーム開始前だけ）-----
  function drawPlan(scroll) {
    if (S) return;
    const map = $('map');
    map.style.width = W * zoom + 'px'; map.style.height = H * zoom + 'px'; $('mapimg').style.width = W * zoom + 'px';
    map.querySelectorAll('.planmark,.plantag').forEach(n => n.remove());
    document.querySelectorAll('#plan tr[data-row]').forEach(tr => tr.classList.toggle('focus', tr.dataset.row === planFocus));
    const marks = []; // { area, cls, row, tag }
    document.querySelectorAll('#plan select[data-land]').forEach(s => {
      const u = window.ROSN_UNITS.boats.find(b => b.sel === s.dataset.land);
      marks.push({ area: s.value, cls: 'land', row: 'b:' + u.sel, tag: '上陸 ' + u.commander });
    });
    document.querySelectorAll('#plan select[data-torp]').forEach(s => {
      const u = window.ROSN_UNITS.boats.find(b => b.sel === s.dataset.torp);
      marks.push({ area: s.value, cls: 'torp', row: 'b:' + u.sel, tag: '魚雷 ' + u.commander });
    });
    document.querySelectorAll('#plan select[data-tgt]').forEach(s => {
      marks.push({ area: s.value, cls: 't' + s.dataset.k, row: 'd:' + s.dataset.tgt, tag: s.dataset.tgt + '①②③'[+s.dataset.k] });
    });
    const byArea = {};
    for (const m of marks) (byArea[m.area] ||= []).push(m);
    let first = null;
    const order = ['land', 'torp', 't0', 't1', 't2'];
    for (const [id, list] of Object.entries(byArea)) {
      const a = M.areas[id]; if (!a) continue;
      // 同じ場所に複数あるときは、種類ごとに輪を少しずつ大きくして重ねる
      const groups = [];
      for (const m of list) { let g = groups.find(x => x.cls === m.cls); if (!g) groups.push(g = { cls: m.cls, rows: [], tags: [] }); g.rows.push(m.row); g.tags.push(m.tag); }
      groups.sort((x, y) => order.indexOf(x.cls) - order.indexOf(y.cls));
      const anyFocus = planFocus && list.some(m => m.row === planFocus);
      groups.forEach((g, i) => {
        const r = 30 + i * 9;
        const ring = el('div', 'planmark ' + g.cls);
        const otherDemo = planFocus && planFocus.startsWith('d:') && /^t[012]$/.test(g.cls) && !g.rows.includes(planFocus);
        if (planFocus) ring.classList.add(g.rows.includes(planFocus) ? 'focus' : otherDemo ? 'other' : 'dim');
        Object.assign(ring.style, pos(a.x - r, a.y - r), { width: r * 2 * zoom + 'px', height: r * 2 * zoom + 'px' });
        map.appendChild(ring);
        if (planFocus && g.rows.includes(planFocus) && !first) first = ring;
      });
      const land = groups.find(g => g.cls === 'land');
      const parts = [];
      if (land) parts.push(planFocus && land.rows.includes(planFocus) ? '上陸 ' + land.rows.length + '隻（ここ）' : '上陸 ' + land.rows.length + '隻');
      for (const g of groups) if (g.cls !== 'land') parts.push(...g.tags);
      const tag = el('div', 'plantag', escape(parts.join('　')));
      const otherOnly = planFocus && planFocus.startsWith('d:') && !anyFocus && groups.some(g => /^t[012]$/.test(g.cls));
      if (otherOnly) tag.classList.add('other'); else if (planFocus && !anyFocus) tag.classList.add('dim');
      const r = 30 + (groups.length - 1) * 9;
      Object.assign(tag.style, pos(a.x, a.y + r + 2));
      map.appendChild(tag);
    }
    if (scroll && first) first.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  }
  function checkPlan() {
    const msgs = [];
    const prim = [...document.querySelectorAll('#plan select[data-k="0"]')];
    const seen = {};
    for (const s of prim) { s.classList.remove('bad'); (seen[s.value] ||= []).push(s); }
    for (const [id, list] of Object.entries(seen)) if (list.length > 1) { list.forEach(s => s.classList.add('bad')); msgs.push(`${id}を主目標にしている班が${list.length}つあります（1か所は1班だけ）`); }
    const rows = {};
    document.querySelectorAll('#plan select[data-tgt]').forEach(s => { (rows[s.dataset.tgt] ||= []).push(s); });
    for (const [n, list] of Object.entries(rows)) {
      // 目標2を「撤退」にしたら、目標3は使わないので出さない（重なりも調べない）
      const r2 = list.find(s => s.dataset.k === '1'), t3 = list.find(s => s.dataset.k === '2');
      const cut = r2 && r2.value === 'retreat';
      if (t3) t3.style.visibility = cut ? 'hidden' : '';
      if (t3 && cut) t3.classList.remove('dup');
      const use = cut ? list.filter(s => s !== t3) : list;
      const v = use.map(s => s.value);
      use.forEach(s => s.classList.toggle('dup', v.indexOf(s.value) !== v.lastIndexOf(s.value)));
      if (new Set(v).size < v.length) msgs.push(`${n}班の目標が重なっています`);
    }
    $('planerr').textContent = msgs.join('。');
    $('startbtn').disabled = msgs.length > 0;
  }
  function readPlan() {
    const torpTargets = {}, landing = {}, after = {}, targets = {};
    document.querySelectorAll('#plan select[data-torp]').forEach(s => { torpTargets[s.dataset.torp] = s.value; });
    document.querySelectorAll('#plan select[data-after]').forEach(s => { after[s.dataset.after] = s.value; });
    document.querySelectorAll('#plan select[data-land]').forEach(s => {
      const u = window.ROSN_UNITS.boats.find(b => b.sel === s.dataset.land);
      for (const n of u.commandos) landing[n] = s.value;
    });
    document.querySelectorAll('#plan select[data-tgt]').forEach(s => { (targets[s.dataset.tgt] ||= [])[+s.dataset.k] = s.value; });
    return { torpTargets, landing, after, targets };
  }

  // ===== 状況の書き出し（テキストファイルで保存） =====
  function stateText() {
    const out = [];
    const ZN = z => R.ZONE_NAME[z] || z;
    out.push(`サン・ナゼール強襲 状況 ${new Date().toLocaleString('ja-JP')}`);
    out.push(`ターン ${R.turnName(S.turn)}（${S.turn + 1}/30） フェイズ ${S.phaseName || ''}`);
    out.push(`勝利点 ${S.vp}（生存者 ${(S.survivorVP || 0).toFixed(1)}） 艦隊砲力 ${R.flotillaGuns()}（援護射撃DRM +${R.flotillaDRM()}）`);
    out.push('', '【艇】番号 艇 位置 MF 乗員 砲 魚雷 救助者 状態 搭乗コマンド');
    for (const b of S.boats) {
      const where = b.removed ? ({ England: 'イギリス', sunk: '沈没', exploded: '爆発' }[b.fate] || b.fate) : ZN(b.zone) + (b.la ? '/' + b.la : '');
      const st = [b.onFire && '炎上', b.dead && '航行不能', b.sinking && '沈没中', b.speedLoss && '減速', b.mfLost && `MF-${b.mfLost}`, b.rammed && '体当たり済', b.scuttled && '自沈'].filter(Boolean).join('・');
      const cm = R.unlanded(b).map(n => `${n}(${S.cmds[n].strength})`).join(' ');
      out.push(`${b.sel} ${R.boatName(b)} ${where} ${b.removed ? '-' : R.mfLeft(b) + '/' + R.boatMF(b)} 乗員${b.crew}/${b.crewMax} 砲${b.guns} ${b.torp && !b.torpUsed ? '魚雷あり' : '魚雷なし'} 救助者${b.pax}${st ? ' ' + st : ''}${cm ? ' 搭乗:' + cm : ''}`);
    }
    out.push('', '【コマンド部隊】班 種別 主目標 予定上陸 状態 位置 戦力 弾薬');
    for (const c of Object.values(S.cmds)) {
      const st = c.embarked ? '艇に収容' : c.removed ? '全滅/離脱' : c.landed ? '上陸' : '未上陸';
      out.push(`${c.name} ${c.kind === 'demo' ? '爆破班' : '強襲班'} ${c.primary || '-'} ${c.landing} ${st} ${c.landed ? (L.isBox(c.area) ? L.BOX[c.area] + '欄' : c.area) : '-'} 戦力${c.strength}/${c.strengthMax} 弾薬${c.ammo}`);
    }
    const stName = s => ({ ok: '作動', ooa: '機能停止', dis: '混乱', destroyed: '破壊' }[s] || s);
    out.push('', '【砲】');
    for (const g of Object.values(S.guns)) out.push(`${g.id} エリア${g.area} 戦力${g.strength ?? '-'} 指定${g.zones.join('') || 'なし'} ${stName(g.status)}${g.fired ? ' 射撃済み' : ''}`);
    out.push('', '【探照灯】');
    for (const l of Object.values(S.lights)) {
      const bm = l.beam ? ` 光束→${ZN(l.beam.zone)}${l.beam.effective ? '(有効)' : '(効果なし)'}${l.beam.trapped ? ' 捕捉:' + l.beam.trapped : ''}` : '';
      out.push(`${l.id} 照射${l.zones.join('')} ${stName(l.status)}${l.power ? '' : ' 消灯'}${bm}`);
    }
    out.push('', '【ドイツ軍】エリア: 部隊');
    const byArea = {};
    for (const g of (S.ger || []).filter(g => !g.removed)) (byArea[g.area] ||= []).push(`${L.gerName(g)}(戦力${g.str})`);
    for (const [a, list] of Object.entries(byArea).sort()) out.push(`${L.isBox(a) ? L.BOX[a] + '欄' : a}: ${list.join('、')}`);
    if (!Object.keys(byArea).length) out.push('なし');
    out.push('', '【エリアの状態】');
    let any = false;
    for (const [id, a] of Object.entries(S.area)) {
      const st = [a.destroyed && '破壊', a.damaged && '損傷', a.sunk && '沈没', a.withdrawn && '撤退', a.charges && (a.charges.risk ? '爆薬危険' : `爆薬設置済み(${a.charges.by || ''})`)].filter(Boolean).join('・');
      if (st) { out.push(`${id}: ${st}`); any = true; }
    }
    if (!any) out.push('なし');
    if (S.delayedTorp && S.delayedTorp.length) out.push(`遅動魚雷（終了時に解決）: ${S.delayedTorp.join('、')}`);
    out.push('', '【ログ】');
    for (const t of fullLog) out.push(t);
    return out.join('\n');
  }
  function exportState() {
    if (!S) { alert('ゲームを始めてから押してください'); return; }
    const blob = new Blob([stateText()], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rosn-status-${R.turnName(S.turn)}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  window.addEventListener('DOMContentLoaded', () => {
    $('exportstate').onclick = exportState;
    const rm = $('resultmode');
    const showMode = () => { rm.textContent = simpleResult ? '詳しく：閉じる' : '詳しく：開く'; rm.setAttribute('aria-pressed', String(!simpleResult)); };
    showMode();
    rm.onclick = () => { simpleResult = !simpleResult; try { localStorage.setItem('rosn.resultSimple', simpleResult ? '1' : '0'); } catch (e) {} showMode(); };
    $('mapimg').onclick = () => { if (selected || selCmd) { selected = null; selCmd = null; render(); } }; // 地図の空いた所で選択を外す
    const toggle = $('togglepieces');
    toggle.onclick = () => {
      const hidden = $('map').classList.toggle('pieces-hidden');
      toggle.setAttribute('aria-pressed', String(hidden));
      toggle.textContent = hidden ? '駒を表示' : '駒を隠す';
    };
    const destToggle = $('toggledest');
    destToggle.onclick = () => {
      hideDest = !hideDest;
      destToggle.setAttribute('aria-pressed', String(hideDest));
      destToggle.textContent = hideDest ? '移動先を表示' : '移動先を隠す';
      render();
    };
    $('zin').onclick = () => { zoom = Math.min(1.5, zoom + 0.1); render(); };
    $('zout').onclick = () => { zoom = Math.max(0.3, zoom - 0.1); render(); };
    // 作戦の記入（ゲーム記録用紙 5.1）：艇の上陸地点・魚雷の目標・役目のあと、爆破班の目標3か所を開始前に決める
    buildPlan();
    // 記入中は、左に盤面・右に記入欄（記入欄は右の欄の位置に置く）
    const title = $('title');
    $('main').appendChild(title); title.classList.add('planning'); document.body.classList.add('planning');
    $('startbtn').onclick = () => { title.style.display = 'none'; title.classList.remove('planning'); document.body.classList.remove('planning'); start(); };
  });
})();
