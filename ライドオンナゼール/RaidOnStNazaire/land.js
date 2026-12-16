// Raid on St Nazaire ルール処理（陸の部分）
(function () {
  'use strict';
  const R = window.ROSN, M = window.ROSN_MAP, U = window.ROSN_UNITS;
  const A = M.areas;
  const HEX = ['441', '443', '444'];
  const TUGS = ['243', '244', '345', '346'];
  const WATER = ['111', '256', '313', '331', '212', '321', '343', '211', '261'];
  const FLAK = { '434A': 'Y', '434B': 'G', '462': 'O', '464A': 'P', '464B': 'C' };
  const BOX = { R5A: '第705大隊', R5B: '第703大隊', R6A: '第2作業中隊', R6B: '第4作業中隊' };
  let UI = null;
  const S = () => R.state();
  const log = (t, c) => R.log(t, c);
  const d6 = () => R.dr();
  const hroll = (title, chain = false) => R.roll(title, 'dr', 'you', chain); // イギリス軍（あなた）の判定は、あなたが振る
  const gRoll = (title, kind = 'dr', chain = false) => R.roll(title, kind, 'ger', chain); // ドイツ軍の判定（アプリが振る。1回ずつ見せる）

  // ===== 地図の補助 =====
  const isWaterArea = id => A[id] && (A[id].shape === 'triangle' || WATER.includes(id) || id === '300');
  const gone = id => isWaterArea(id) && R.areaGone(id); // 消えるのは水上エリアだけ（2.28）
  const zoneOf = id => /^[1-4]/.test(id) ? id.charAt(0) : null;
  const defensive = id => A[id] && ['square', 'triangle', 'hex'].includes(A[id].shape);
  const isBox = id => id && id.startsWith('R');
  const nums = id => id.split('-').map(x => Number(x) % 100);
  const fireAdj = (a, b) => a === b || R.fireAdjacent(a, b);
  const moveEdges = id => (R.adj[id] || []).filter(e => e.type !== 'dashed' && !gone(e.to) && e.to !== '300');
  const edgeCost = t => ({ single: 1, double: 2, triple: 3 }[t]);

  // ===== 部隊 =====
  const cmds = () => Object.values(S().cmds).filter(c => c.landed && !c.removed);
  const gers = () => S().ger.filter(g => !g.removed);
  const funcGuns = () => Object.values(S().guns).filter(g => g.status !== 'destroyed' && g.area !== '300');
  const funcLights = () => Object.values(R.lightsAll());
  // 陸上戦闘に関わるドイツ軍の全ユニット（突撃隊・砲・探照灯）
  function enemyUnitsIn(id) {
    const list = gers().filter(g => g.area === id).map(g => ({ kind: 'ger', u: g, str: g.str, area: id }));
    for (const g of funcGuns()) if (g.area === id) list.push({ kind: 'gun', u: g, str: g.strength, area: id });
    for (const l of funcLights()) if (l.area === id && l.status !== 'destroyed') list.push({ kind: 'light', u: l, str: 2, area: id });
    return list;
  }
  const functioning = e => e.kind === 'ger' || e.u.status === 'ok';
  const hasEnemy = id => enemyUnitsIn(id).length > 0;
  const hasCmd = id => cmds().some(c => c.area === id);
  const unitName = e => e.kind === 'ger' ? gerName(e.u) : e.kind === 'gun' ? `砲${e.u.id}` : `探照灯${e.u.id}`;
  const gerName = g => g.ac ? `装甲車` : g.remnant ? `残存隊(${g.str})` : `突撃隊L${g.level}(${g.str})`;
  const cmdMF = c => (c.strength >= 4 ? 3 : 2) - (c.landedThisTurn === S().turn ? 1 : 0);

  // ===== 確率の表示（判断用。判定そのものは変えない） =====
  const pct = p => `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  const pLE = n => Math.max(0, Math.min(6, n)) / 6; // dr ≦ n の確率
  // コマンド部隊の通常射撃の修正（11.3）
  function fireDRM(c, e) {
    let drm = 0; const notes = [];
    if (c.kind === 'assault') { drm--; notes.push('強襲班−1'); }
    if (c.kind === 'demo') { drm++; notes.push('爆破班+1'); }
    if (e.area === c.area) { drm--; notes.push('同じエリア−1'); }
    if (defensive(e.area)) { drm++; notes.push('防御地形+1'); }
    return { drm, notes };
  }
  function fireOdds(c, e) {
    const hit = pLE(c.strength - fireDRM(c, e).drm);
    if (e.kind === 'ger') {
      const kill = pLE(7 - e.str); // 効果dr ≧ 戦力 で全滅
      return `［命中${pct(hit)}｜全滅${pct(hit * kill)}・命中時の損失 平均3.5］`;
    }
    const s = e.str, dis = s <= 6 ? 1 / 6 : 0, ooa = pLE(6 - s);
    return `［命中${pct(hit)}｜黙らせる${pct(hit * (dis + ooa))}（混乱${pct(hit * dis)}・機能停止${pct(hit * ooa)}）・破壊はできない］`;
  }
  // 爆薬の準備（12.2）と爆破（12.3）の修正
  function prepDRM(c, id) {
    const st = S(); let drm = 0; const notes = [];
    if (c.entered === st.turn) { drm += 2; notes.push('進入+2'); }
    if (c.firedUpon === st.turn) { drm++; notes.push('攻撃を受けた+1'); }
    if (c.firedTurn === st.turn) { drm++; notes.push('攻撃した+1'); }
    const en = enemyUnitsIn(id).filter(functioning).length; if (en) { drm += en; notes.push(`敵${en}ユニット+${en}`); }
    if (c.primary === id) { drm--; notes.push('主目標−1'); }
    return { drm, notes };
  }
  function blowDRM(c, id, a) {
    let drm = 0; const notes = [];
    if (a.damaged) { drm--; notes.push('損傷済み−1'); }
    if (['111', '256'].includes(id)) { drm++; notes.push('ケーソン+1'); }
    if (a.charges && a.charges.risk) { drm++; notes.push('爆薬危険+1'); }
    if (c.kind === 'assault') { drm++; notes.push('強襲班+1'); }
    return { drm, notes };
  }
  function blowOdds(c, id, a) {
    const { drm, notes } = blowDRM(c, id, a);
    const des = pLE(3 - drm), dam = pLE(4 - drm) - des;
    return `［破壊${pct(des)}・損傷${pct(dam)}・効果なし${pct(1 - des - dam)}${notes.length ? '（' + notes.join('、') + '）' : ''}］`;
  }

  function init() {
    const st = S();
    st.ger = []; st.gerSeq = 0; st.cup = []; st.nextLevel = 1; st.deadPile = []; st.acOnMap = 0;
    st.reserve = {};
    for (const [lv, set] of Object.entries(U.germans)) {
      st.reserve[lv] = [];
      for (const [front, n] of Object.entries(set)) for (let i = 0; i < n; i++) st.reserve[lv].push({ level: +lv, front: +front });
    }
    refillCup();
    st.hexDone = false; st.boarded = {}; st.powerOutTurn = null;
  }
  function refillCup() {
    const st = S();
    while (!st.cup.length) {
      if (st.nextLevel <= 5) { st.cup.push(...st.reserve[st.nextLevel]); st.reserve[st.nextLevel] = []; log(`警戒レベル${st.nextLevel}の突撃隊を容器に入れる`); st.nextLevel++; }
      else {
        const back = st.deadPile.filter(d => !d.remnant && !d.ac && d.level >= 3);
        if (!back.length) return false;
        st.deadPile = st.deadPile.filter(d => !back.includes(d));
        st.cup.push(...back.map(d => ({ level: d.level, front: d.front })));
        log(`除去されたレベル3〜5の突撃隊${back.length}個を容器に戻す`);
      }
    }
    return true;
  }
  function drawCup() {
    const st = S();
    if (!st.cup.length && !refillCup()) return null;
    const i = Math.floor(Math.random() * st.cup.length);
    return st.cup.splice(i, 1)[0];
  }
  function returnCup(c) { S().cup.push(c); }
  function placeGer(c, area, why) {
    const st = S();
    const g = { uid: ++st.gerSeq, level: c.level, front: c.front, str: c.front, area, ac: !!c.ac, remnant: !!c.remnant, born: st.turn };
    st.ger.push(g);
    if (UI && UI.centerArea && !isBox(area)) UI.centerArea(area); // 出現した場所を地図の真ん中に出す
    log(`${gerName(g)}が${isBox(area) ? BOX[area] + '欄' : 'エリア' + area}に出現${why ? '（' + why + '）' : ''}`, 'bad');
    // 9.4 故障中の砲・探照灯の自動復旧
    for (const u of [...funcGuns(), ...funcLights()]) {
      if (u.area === area && (u.status === 'ooa' || u.status === 'dis') && !g.ac) {
        u.status = 'ok'; if (u.beam) u.beam = null; g.str = Math.max(1, g.str - 1);
        log(`　${u.id}を復旧させ、この突撃隊は戦力が1減る（${g.str}）`);
      }
    }
    UI && UI.render();
    return g;
  }
  function eliminateGer(g, why, who) {
    if (who) R.feat('c:' + who, 'gerKill', { name: gerName({ ...g, str: g.front }) });
    S().gerKilled = (S().gerKilled || 0) + 1;
    g.removed = true; g.str = 0;
    if (g.ac) S().acOnMap--; else S().deadPile.push({ level: g.level, front: g.front, remnant: g.remnant });
    log(`　${gerName({ ...g, str: g.front })}を除去${why ? '（' + why + '）' : ''}`, 'good');
  }
  function gerLoss(g, n, who) {
    if (who && !g.ac) R.feat('c:' + who, 'gerLoss', { n: Math.min(n, g.str) });
    if (g.ac) { log('　装甲車は射撃では損失を受けない'); return; }
    S().gerLossTotal = (S().gerLossTotal || 0) + Math.min(n, g.str);
    g.str -= n; log(`　${gerName({ ...g, str: g.str + n })} 戦力−${n}`);
    if (g.str <= 0) eliminateGer(g, '', who);
    else if (g.str !== g.front && g.str !== g.front - 1) g.remnant = true;
  }

  // ===== 9 ドイツ軍の出現 =====
  function zoneActivationAreas(z) {
    return Object.keys(A).filter(id => zoneOf(id) === z && A[id].activation);
  }
  async function pickArea(z, sel) {
    const list = zoneActivationAreas(z);
    const exact = list.filter(id => nums(id).includes(sel));
    if (exact.length) return exact[0];
    const dist = id => Math.min(...nums(id).map(n => R.selDist(n, sel)));
    const best = Math.min(...list.map(dist));
    const tied = list.filter(id => dist(id) === best);
    if (tied.length === 1) return tied[0];
    return await UI.choose(`選択DR ${sel} に同じ近さのエリアがあります。どこに出しますか`, tied.map(id => ({ label: `エリア${id}`, value: id, unit: { area: id } })));
  }
  function reachableFromZone(id) {
    // 水上エリアの破壊で、このエリアからコマンド部隊に届かなくなっていないか
    const targets = new Set(cmds().map(c => c.area));
    if (!targets.size) return true;
    const seen = new Set([id]); const q = [id];
    while (q.length) { const a = q.shift(); if (targets.has(a)) return true; for (const e of moveEdges(a)) if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); } }
    return false;
  }
  async function activation() {
    const st = S();
    const d = await gRoll('ドイツ軍の出現DR', 'DR'); let drm = U.turns[st.turn].activationDRM + [0, -1, -1, -2, -2, -3][st.opts.bombLevel != null ? st.opts.bombLevel : st.opts.noBombing ? 1 : 0];
    const fin = d.sum + drm;
    const key = fin <= 1 ? '<=1' : fin >= 13 ? '>=13' : String(fin);
    const n = U.activationTable[key];
    log(`出現DR ${d.c}+${d.w}${drm >= 0 ? '+' : ''}${drm}＝${fin}：${n}ユニットが出現判定`);
    let acPending = fin >= 12;
    for (let i = 0; i < n; i++) {
      const c = drawCup(); if (!c) { log('容器に突撃隊が残っていない'); break; }
      const t = await gRoll(`出現${i + 1}：場所を決めるトライアド`, 'triad'); let area;
      if (t.r <= 4) area = await pickArea(String(t.r), t.sel);
      else if (t.r === 5) area = t.sel <= 36 ? 'R5A' : 'R5B';
      else area = t.sel <= 36 ? 'R6A' : 'R6B';
      log(`トライアド 赤${t.r}・選択${t.sel} → ${isBox(area) ? BOX[area] + '欄' : 'エリア' + area}`);
      if (!isBox(area) && (hasCmd(area) || gone(area) || !reachableFromZone(area))) {
        log(`　${hasCmd(area) ? 'コマンド部隊がいる' : gone(area) ? 'このエリアはもうない' : 'コマンド部隊に届かない'}ので、突撃隊は容器に戻す`); returnCup(c); continue;
      }
      if (acPending) {
        acPending = false; returnCup(c);
        if (st.acOnMap < U.armoredCars) { st.acOnMap++; placeGer({ level: 0, front: 5, ac: true }, area.startsWith('R5') ? area : 'R5A', '9.5 装甲車に置き換え'); continue; }
        log('　装甲車は3台とも盤上にいるので、突撃隊を出す'); const c2 = drawCup(); if (!c2) break; placeGer(c2, area); continue;
      }
      placeGer(c, area);
    }
  }

  // ===== 10 陸上移動 =====
  function gerMayEnter(g, from, to) {
    if (isBox(to)) return false;
    if (g.ac && from && !isBox(from)) { const e = (R.adj[from] || []).find(x => x.to === to); if (!e || e.type !== 'single') return false; }
    if (HEX.includes(from) && !HEX.includes(to)) return false;
    if (HEX.includes(to) && !HEX.includes(from)) {
      const cs = cmds().map(c => c.area);
      if (!cs.includes(to) && !cs.some(a => fireAdj(a, to) && a !== to)) return false;
    }
    return true;
  }
  function gerPaths(g) { // 費用と経路（コマンド部隊のいるエリアは通り抜けない）
    const dist = { [g.area]: 0 }, prev = {}, done = new Set();
    const cmdAreas = new Set(cmds().map(c => c.area));
    while (true) {
      let cur = null; for (const k in dist) if (!done.has(k) && (cur === null || dist[k] < dist[cur])) cur = k;
      if (cur === null) break; done.add(cur);
      if (cur !== g.area && cmdAreas.has(cur)) continue;
      for (const e of moveEdges(cur)) {
        if (!gerMayEnter(g, cur, e.to)) continue;
        if (g.ac && !isBox(cur) && e.type !== 'single') continue;
        const c = dist[cur] + edgeCost(e.type) + (cmdAreas.has(e.to) ? 1 : 0);
        if (dist[e.to] === undefined || c < dist[e.to]) { dist[e.to] = c; prev[e.to] = cur; }
      }
    }
    return { dist, prev };
  }
  const pathTo = (prev, from, to) => { const p = [to]; while (p[0] !== from) p.unshift(prev[p[0]]); return p; };
  function canFireNow(area) { return cmds().some(c => fireAdj(area, c.area)); }
  function gerMF(g, roll) { if (g.ac) return 4; const d = g.str - roll; return d < 0 ? 0 : d === 0 ? 1 : d === 1 ? 2 : 3; }
  async function moveGermans() {
    const st = S(); const roll = await gRoll('ドイツ軍の移動dr');
    log(`ドイツ軍移動dr ${roll}`); st.gerMove = roll;
    if (!cmds().length) { log('上陸したコマンド部隊がいないので、ドイツ軍は移動しない'); return; }
    const moves = []; // 矢印で見せるための移動の記録
    const where = a => isBox(a) ? BOX[a] + '欄' : 'エリア' + a;
    for (const g of gers()) {
      if (hasCmd(g.area) && !g.ac) continue;
      const mf = gerMF(g, roll); if (!mf) continue;
      if (A[g.area] && A[g.area].shape === 'triangle') {
        const stay = gers().some(o => o !== g && o.area === g.area && o.str >= g.str);
        if (!stay) continue;
      }
      if (hasCmd(g.area)) continue; // 装甲車も、コマンド部隊のいるエリアからは追わない
      const { dist, prev } = gerPaths(g);
      const groups = {};
      for (const c of cmds()) if (dist[c.area] !== undefined) (groups[c.area] ||= 0), groups[c.area] += c.strength;
      const targets = Object.keys(groups);
      if (!targets.length) continue;
      const best = Math.min(...targets.map(a => dist[a]));
      let cands = targets.filter(a => dist[a] === best);
      const top = Math.max(...cands.map(a => groups[a])); cands = cands.filter(a => groups[a] === top);
      const goal = cands[Math.floor(Math.random() * cands.length)];
      const path = pathTo(prev, g.area, goal);
      if (dist[goal] <= mf) { moves.push({ from: [{ area: g.area }], to: { area: goal }, label: `${gerName(g)}：${where(g.area)} → ${where(goal)}（コマンド部隊へ進入）` }); g.area = goal; log(`${gerName(g)}（MF${mf}）がエリア${goal}のコマンド部隊へ進入`, 'bad'); continue; }
      if (canFireNow(g.area)) continue; // 例外B
      let reach = null; for (const a of path) if (dist[a] <= mf) reach = a;
      const nearGoal = reach && cmds().some(c => fireAdj(reach, c.area));
      if (!nearGoal) { // 例外C
        const shoot = Object.keys(dist).filter(a => dist[a] <= mf && a !== g.area && !isBox(a) && canFireNow(a));
        if (shoot.length) { shoot.sort((x, y) => dist[x] - dist[y]); reach = shoot[0]; }
      }
      if (reach && reach !== g.area) { moves.push({ from: [{ area: g.area }], to: { area: reach }, label: `${gerName(g)}：${where(g.area)} → ${where(reach)}` }); log(`${gerName(g)}（MF${mf}）：${isBox(g.area) ? BOX[g.area] + '欄' : g.area} → ${reach}`); g.area = reach; }
    }
    UI && UI.render();
    if (moves.length && UI && UI.confirmResult) await UI.confirmResult({ kind: 'gmove', ger: true, list: moves, label: `ドイツ軍の移動（${moves.length}ユニット）` }, moves.map(m => m.label));
    else if (!moves.length) log('移動したドイツ軍はいない');
  }
  // コマンド部隊の移動先（費用つき）
  function cmdReach(c) {
    const mf = cmdMF(c) - (c.mfUsed || 0);
    const dist = { [c.area]: 0 }, done = new Set();
    while (true) {
      let cur = null; for (const k in dist) if (!done.has(k) && (cur === null || dist[k] < dist[cur])) cur = k;
      if (cur === null) break; done.add(cur);
      if (cur !== c.area && (hasEnemy(cur) || isBox(cur) || shipEntryStops(cur))) continue;
      for (const e of moveEdges(cur)) {
        const cost = dist[cur] + edgeCost(e.type) + (hasEnemy(e.to) && !isBox(e.to) ? 1 : 0) + (hasEnemy(cur) ? 1 : 0); /* 盤外の待機ゾーンの敵は移動に影響しない */
        if (cost > mf) continue;
        if (dist[e.to] === undefined || cost < dist[e.to]) dist[e.to] = cost;
      }
    }
    delete dist[c.area];
    return dist;
  }
  const shipEntryStops = id => A[id] && A[id].shape === 'triangle' && !TUGS.includes(id);
  function moveCommando(c, to, cost) {
    const st = S(); const from = c.area;
    c.area = to; c.mfUsed = (c.mfUsed || 0) + cost; c.entered = st.turn;
    log(`${c.name}班：${from} → ${isBox(to) ? BOX[to] + '欄' : to}`);
    if (st.area[from] && st.area[from].charges && st.area[from].charges.by === c.name) { st.area[from].charges.risk = true; log(`　${from}の爆薬は「爆薬危険」になる`); }
    if (isBox(to)) {
      c.removed = true; c.exited = true; const v = c.strength * 0.1; st.survivorVP += v;
      log(`${c.name}班は盤外へ撤退（${v.toFixed(1)}勝利点）`, 'good'); return;
    }
    if (shipEntryStops(to)) {
      c.mfUsed = 99;
      if (!cmds().some(o => o !== c && o.area === to)) {
        const d = drawCup(); if (d) placeGer(d, to, '13.21 艦上の突撃隊');
      }
    }
    if (!st.hexDone && HEX.some(h => fireAdj(to, h))) {
      st.hexDone = true; log('コマンド部隊がUボート掩体壕に近づいた。3つの六角形エリアに突撃隊を2個ずつ置く（14.2）', 'bad');
      for (const h of HEX) for (let i = 0; i < 2; i++) { const d = drawCup(); if (d) placeGer(d, h, '14.2'); }
    }
  }
  function startLandMove() { for (const c of cmds()) c.mfUsed = 0; }
  function endLandMove() {
    for (const c of cmds()) if (gone(c.area)) { c.removed = true; c.strength = 0; log(`${c.name}班は消えたエリア${c.area}から脱出できず除去`, 'bad'); }
  }

  // ===== 11 陸上戦闘 =====
  function zoneBeam(area) {
    const z = zoneOf(area);
    return Object.values(R.lightsAll()).find(l => l.beam && l.beam.effective && l.beam.zone === z && R.lightOK(l));
  }
  function trapBeam(c) { return Object.values(R.lightsAll()).find(l => l.beam && l.beam.trapped === 'cmd:' + c.name); }
  function startCombat() {
    const st = S(); st.fired = {}; st.firedFrom = {};
    for (const c of cmds()) { c.firedTurn = null; }
  }
  function britishFireOptions(c) {
    const st = S();
    if (c.firedTurn === st.turn || c.mortared === st.turn) return [];
    if ((st.firedFrom['B' + c.area] || 0) >= 2) return [];
    const opts = []; const here = enemyUnitsIn(c.area);
    const areas = here.length ? [c.area] : [...new Set((R.adj[c.area] || []).filter(e => e.type !== 'triple').map(e => e.to))];
    for (const a of areas) {
      if (a !== c.area && cmds().some(o => o.area === a && o.firedTurn !== st.turn && hasEnemy(a))) continue; // 同じエリアの戦闘が先
      for (const e of enemyUnitsIn(a)) {
        if (e.kind === 'ger' && e.u.ac) continue;
        opts.push({ type: 'fire', e, label: `${unitName(e)}（エリア${a}）を射撃 ${fireOdds(c, e)}` });
      }
    }
    if (c.kind === 'assault' && c.ammo > 0 && here.length) {
      const gs = here.filter(e => e.kind === 'ger');
      const hexNote = HEX.includes(c.area) ? '（六角形なので1ユニットだけ）' : '';
      if (gs.length) opts.push({ type: 'grenade', e: gs[0], label: `手榴弾攻撃：エリア${c.area}の突撃隊・装甲車すべて${hexNote}（弾薬${c.ammo}）［成功50%｜失敗でも弾薬1を使う］` });
      for (const e of here.filter(e => e.kind !== 'ger')) {
        const auto = e.u.status !== 'ok' && !here.some(x => x !== e && x.kind === 'ger');
        opts.push({ type: 'grenade', e, label: `手榴弾攻撃：${unitName(e)}（弾薬${c.ammo}）［破壊${auto ? '100%（故障中で単独）' : '50%'}］` });
      }
    }
    if (c.kind === 'assault' && !here.length && c.firedTurn !== st.turn) {
      for (const [id, col] of Object.entries(FLAK)) {
        const g = st.guns[id]; if (!g || g.status !== 'ok') continue;
        if (A[c.area].flak && A[c.area].flak.includes(col)) opts.push({ type: 'mortar', e: { kind: 'gun', u: g }, label: `2インチ迫撃砲で高射砲塔${id}を射撃［命中17%｜破壊3%・機能停止6%・混乱8%］` });
      }
    }
    return opts;
  }
  async function britishAttack(c, o) {
    const st = S(); c.firedTurn = st.turn; c.attackedGer = st.turn;
    st.firedFrom['B' + c.area] = (st.firedFrom['B' + c.area] || 0) + 1;
    const e = o.e;
    if (o.type === 'grenade') {
      const autoElim = e.kind !== 'ger' && e.u.status !== 'ok' && !enemyUnitsIn(c.area).some(x => x !== e && x.kind === 'ger');
      c.ammo--; const r = autoElim ? 0 : await hroll(`${c.name}班の手榴弾攻撃 → ${unitName(e)}（dr 3以下で成功）`);
      log(`${c.name}班の手榴弾攻撃${autoElim ? '（故障中で単独なので自動成功）' : `：dr ${r}`}（弾薬残り${c.ammo}）`);
      if (autoElim || r <= 3) {
        if (e.kind === 'gun') { e.u.status = 'destroyed'; log(`　砲${e.u.id}を除去`, 'good'); R.feat('c:' + c.name, 'unit', { text: `砲${e.u.id}を破壊` }); }
        else if (HEX.includes(c.area)) {
          // 14.2：六角形エリアでは1ユニットだけ
          if (e.kind === 'light') { e.u.status = 'destroyed'; e.u.beam = null; log(`　探照灯${e.u.id}を除去`, 'good'); R.feat('c:' + c.name, 'unit', { text: `探照灯${e.u.id}を破壊` }); }
          else {
            const gs = gers().filter(g => g.area === c.area);
            const v = await UI.choose('六角形エリアでは1ユニットだけ除去します。どれを除去しますか', gs.map(g => ({ label: gerName(g), value: g.uid })));
            eliminateGer(gs.find(g => g.uid === v), '手榴弾', c.name);
          }
        } else {
          // 11.6：そのエリアの敵ユニットをすべて除去する
          for (const x of enemyUnitsIn(c.area)) {
            if (x.kind === 'ger') eliminateGer(x.u, '手榴弾', c.name);
            else if (x.u.status !== 'destroyed') { x.u.status = 'destroyed'; if (x.u.beam) x.u.beam = null; log(`　${x.kind === 'gun' ? '砲' : '探照灯'}${x.u.id}を除去`, 'good'); R.feat('c:' + c.name, 'unit', { text: `${x.kind === 'gun' ? '砲' : '探照灯'}${x.u.id}を破壊` }); }
          }
        }
      } else log('　効果なし');
      return;
    }
    if (o.type === 'mortar') {
      c.mortared = st.turn; const r = await hroll(`${c.name}班の迫撃砲 → 高射砲塔${e.u.id}（dr 1で命中）`);
      log(`${c.name}班の迫撃砲 → 高射砲塔${e.u.id}：dr ${r}${r === 1 ? ' 命中' : ' 外れ'}`);
      if (r === 1) await applyCoverEffect(e.u, c);
      return;
    }
    const { drm, notes } = fireDRM(c, e);
    const r = await hroll(`${c.name}班（戦力${c.strength}）→ ${unitName(e)}：命中dr（修正${drm >= 0 ? '+' : ''}${drm}、戦力${c.strength}以下で命中）`), fin = r + drm, hit = fin <= c.strength;
    log(`${c.name}班（戦力${c.strength}）→ ${unitName(e)}：命中dr ${r}${notes.length ? '（' + notes.join('、') + '）' : ''}＝${fin} ${hit ? '命中' : '外れ'}`, hit ? 'good' : '');
    if (!hit) return;
    e.u.firedUpon = st.turn;
    const eff = await hroll(`${c.name}班の攻撃が命中：効果dr`, true);
    if (e.kind === 'ger') { log(`　効果dr ${eff}`); gerLoss(e.u, eff, c.name); }
    else {
      const s = e.str; log(`　効果dr ${eff}（戦力${s}）`);
      if (eff === s) { e.u.status = 'dis'; if (e.u.beam) e.u.beam = null; log(`　${e.u.id}は混乱`, 'good'); R.feat('c:' + c.name, 'unit', { text: `${unitName(e)}を混乱` }); }
      else if (eff > s) { e.u.status = 'ooa'; if (e.u.beam) e.u.beam = null; log(`　${e.u.id}は機能停止`, 'good'); R.feat('c:' + c.name, 'unit', { text: `${unitName(e)}を機能停止` }); }
      else log('　効果なし');
    }
  }
  async function applyCoverEffect(u, c) {
    const r = await hroll(`迫撃砲が命中：効果dr（1で破壊、2〜3で機能停止、4〜6で混乱）`, true);
    if (c) R.feat('c:' + c.name, 'unit', { text: `高射砲塔${u.id}を${r === 1 ? '破壊' : r <= 3 ? '機能停止' : '混乱'}` });
    if (r === 1) { u.status = 'destroyed'; log(`　効果dr 1：${u.id}を破壊`, 'good'); }
    else if (r <= 3) { u.status = 'ooa'; log(`　効果dr ${r}：${u.id}は機能停止`, 'good'); }
    else { u.status = 'dis'; log(`　効果dr ${r}：${u.id}は混乱`, 'good'); }
  }
  function pickGermanTarget(list) {
    const lit = c => zoneBeam(c.area) || trapBeam(c);
    const steps = [c => lit(c), c => A[c.area].shape === 'circle', c => c.kind === 'assault'];
    for (const f of steps) { const s = list.filter(f); if (s.length && s.length < list.length) list = s; }
    const mx = Math.max(...list.map(c => c.strength)); list = list.filter(c => c.strength === mx);
    return list[Math.floor(Math.random() * list.length)];
  }
  async function germanFire() {
    const st = S();
    const shooters = [];
    for (const g of gers()) if (!isBox(g.area)) shooters.push({ kind: 'ger', u: g, str: g.str, area: g.area });
    for (const g of funcGuns()) if (g.status === 'ok' && g.strength) shooters.push({ kind: 'gun', u: g, str: g.strength, area: g.area });
    for (const l of funcLights()) if (l.status === 'ok') shooters.push({ kind: 'light', u: l, str: 2, area: l.area });
    shooters.sort((a, b) => (parseInt(a.area) - parseInt(b.area)) || (b.str - a.str));
    const perArea = {};
    for (const s of shooters) {
      if (s.kind === 'ger' && (s.u.removed || s.u.str <= 0)) continue;
      const str = s.kind === 'ger' ? s.u.str : s.str;
      if ((perArea[s.area] || 0) >= 2) continue;
      const here = cmds().filter(c => c.area === s.area);
      const cand = here.length ? here : cmds().filter(c => R.fireAdjacent(s.area, c.area));
      if (!cand.length) continue;
      perArea[s.area] = (perArea[s.area] || 0) + 1; s.u.landFired = st.turn;
      const c = pickGermanTarget(cand);
      let drm = 0; const notes = [];
      if (c.area === s.area) { drm--; notes.push('同じエリア−1'); }
      if (defensive(c.area)) { drm++; notes.push('防御地形+1'); }
      if (HEX.includes(s.area)) { drm--; notes.push('六角形−1'); }
      const trap = trapBeam(c); if (trap) { drm--; notes.push(`光束${trap.id}捕捉−1`); }
      const r = await gRoll(`${unitName(s)}（地点${s.area}・戦力${str}） → ${c.name}班（地点${c.area}）：命中dr（修正${drm >= 0 ? '+' : ''}${drm}、戦力${str}以下で命中）`); let fin = r + drm; let hit = fin <= str;
      const zb = !HEX.includes(s.area) && !trap && zoneBeam(c.area);
      if (!hit && zb && fin - 1 <= str) { fin--; hit = true; notes.push(`光束${zb.id}−1`); zb.beam.trapped = 'cmd:' + c.name; zb.beam.effective = false; }
      const odds = pLE(str - drm + (zb ? 1 : 0)); // 照射中のゾーンなら外れを1つ命中に変えられる
      log(`${unitName(s)}（エリア${s.area}、戦力${str}）→ ${c.name}班（${c.area}）：命中dr ${r}${notes.length ? '（' + notes.join('、') + '）' : ''}＝${fin} ${hit ? '命中' : '外れ'}（命中率${pct(odds)}、命中時は戦力−1〜6）`, hit ? 'bad' : '');
      c.firedUpon = st.turn;
      const before = c.strength;
      if (hit) { const eff = await gRoll(`${c.name}班に命中：効果dr（目の数だけ戦力が減る）`, 'dr', true); log(`　効果dr ${eff}`); R.cmdLoss(c, eff); if (c.removed) cleanupCharges(c); }
      await UI.confirmResult({
        kind: 'fire', ger: true, from: [{ area: s.area }], to: { area: c.area },
        label: `${unitName(s)}（地点${s.area}） → ${c.name}班（地点${c.area}）　${hit ? `命中・戦力−${before - Math.max(0, c.strength)}${c.removed ? '・全滅' : ''}` : '外れ'}`,
      });
    }
    // 11.5 高射砲塔の長距離射撃
    for (const [id, col] of Object.entries(FLAK)) {
      const g = st.guns[id]; if (!g || g.status !== 'ok' || g.landFired === st.turn) continue;
      const cand = cmds().filter(c => A[c.area].flak && A[c.area].flak.includes(col) && !gers().some(x => x.area === c.area) && c.area !== g.area);
      if (!cand.length) continue;
      const c = pickGermanTarget(cand);
      const zb = zoneBeam(c.area) || trapBeam(c); const r = await gRoll(`高射砲塔${id}の長距離射撃 → ${c.name}班（地点${c.area}）：dr（2以下で命中）`); const fin = r - (zb ? 1 : 0);
      log(`高射砲塔${id}の長距離射撃 → ${c.name}班（${c.area}）：dr ${r}${zb ? '−1' : ''}＝${fin} ${fin <= 2 ? '命中' : '外れ'}`, fin <= 2 ? 'bad' : '');
      if (fin <= 2 && r > 2 && zb && zb.beam && !zb.beam.trapped) { zb.beam.trapped = 'cmd:' + c.name; zb.beam.effective = false; log(`　光束${zb.id}を使った（捕捉）`); }
      if (fin <= 2) { R.cmdLoss(c, 1); c.firedUpon = st.turn; if (c.removed) cleanupCharges(c); }
      await UI.confirmResult({
        kind: 'fire', ger: true, from: [{ area: g.area }], to: { area: c.area },
        label: `高射砲塔${id} → ${c.name}班（地点${c.area}）　${fin <= 2 ? '命中' : '外れ'}`,
      });
    }
    UI && UI.render();
  }
  function cleanupCharges(c) {
    const ch = S().area[c.area] && S().area[c.area].charges;
    if (ch && ch.by === c.name) { ch.risk = true; log(`　${c.area}の爆薬は「爆薬危険」になる`); }
  }

  // ===== 12 爆破 =====
  function vpTarget(id) { return A[id] && A[id].vp > 0 && !(S().area[id] || {}).destroyed && !gone(id); }
  function primaryOK(c, id) {
    if (c.kind !== 'demo' || !c.primary || c.primary === id) return true;
    return !!(S().area[c.primary] || {}).destroyed || gone(c.primary);
  }
  // 作戦の記入で決めた、爆破班がいま向かう目標（壊れた・消えた目標は飛ばす。弾薬がなく爆薬も残っていなければ終わり）
  function planTarget(c) {
    if (c.kind !== 'demo' || !c.targets || c.removed) return null;
    c.tIdx = c.tIdx || 0;
    while (c.tIdx < c.targets.length && c.targets[c.tIdx] !== 'retreat' && !vpTarget(c.targets[c.tIdx])) c.tIdx++;
    const id = c.targets[c.tIdx];
    if (!id) return null;
    if (id === 'retreat') return c.landedAt && !gone(c.landedAt) && boatCanPick(c) && c.area !== c.landedAt ? c.landedAt : null; // 撤退：上陸した地点へ戻る（迎えに来られる艇がなければ戻らない）
    const ch = (S().area[id] || {}).charges;
    return c.ammo > 0 || (ch && ch.by === c.name) ? id : null;
  }
  // 迎えに来られる艇があるか（沈没・除去・イギリスへ帰った艇、撤退中の艇、満員の艇は数えない）
  function boatCanPick(c) {
    return R.state().boats.some(b => !b.removed && !b.isCamp && !b.retreating && b.zone !== 'England' && 12 - R.cmdSections(b) - b.pax >= c.strength);
  }
  // 決めた目標がもうない爆破班（手で動かす）
  function needsHand(c) {
    if (c.kind !== 'demo' || !c.targets || c.removed || !c.landed || planTarget(c)) return false;
    const id = c.targets[c.tIdx];
    return !(id === 'retreat' && c.area === c.landedAt && !gone(c.landedAt) && boatCanPick(c));
  }
  function demoOptions(c) {
    const st = S(); const opts = []; const id = c.area; const a = st.area[id] || {};
    if (c.demoTurn === st.turn) return opts;
    if (c.kind === 'demo' && c.ammo > 0 && vpTarget(id) && !a.charges && primaryOK(c, id) && c.prepTurn !== st.turn)
      { const { drm, notes } = prepDRM(c, id);
        opts.push({ type: 'prep', label: `建物・施設${id}（${A[id].vp}勝利点）に爆薬を設置（準備dr、弾薬${c.ammo}）［成功${pct(pLE(c.strength - drm))}${notes.length ? '（' + notes.join('、') + '）' : ''}｜成功で弾薬1］` }); }
    if (a.charges && (a.charges.by === c.name || a.charges.risk || true) && vpTarget(id) && (c.kind === 'assault' || primaryOK(c, id)))
      opts.push({ type: 'blow', label: `建物・施設${id}（${A[id].vp}勝利点）の爆薬を起爆する${a.charges.risk ? '（爆薬危険）' : ''} ${blowOdds(c, id, a)}` });
    if (c.kind === 'demo' && c.ammo > 0) {
      const here = enemyUnitsIn(id);
      for (const e of here) if (e.kind !== 'ger' && e.u.status !== 'ok' && !here.some(x => x !== e && functioning(x)))
        opts.push({ type: 'kill', e, label: `${unitName(e)}だけを壊す（勝利点なし・弾薬1・故障中で単独なので自動成功）` });
        else if (e.kind !== 'ger' && e.u.status !== 'destroyed')
        opts.push({ type: 'gunblow', e, label: `${unitName(e)}を爆破攻撃（dr 3以下で破壊・破壊したら弾薬1）` });
    }
    return opts;
  }
  async function demoAction(c, o) {
    const st = S(); const id = c.area; const a = (st.area[id] ||= {});
    if (o.type === 'gunblow') {
      c.demoTurn = st.turn;
      const r = await hroll(`${c.name}班が${unitName(o.e)}を爆破攻撃（dr 3以下で破壊）`);
      if (r <= 3) { R.feat('c:' + c.name, 'unit', { text: `${unitName(o.e)}を破壊` }); c.ammo--; o.e.u.status = 'destroyed'; if (o.e.u.beam) o.e.u.beam = null; log(`${c.name}班が${unitName(o.e)}を爆破攻撃：dr ${r} 破壊（弾薬残り${c.ammo}）`, 'good'); }
      else log(`${c.name}班が${unitName(o.e)}を爆破攻撃：dr ${r} 効果なし`);
      return;
    }
    if (o.type === 'kill') {
      c.ammo--; c.demoTurn = st.turn; o.e.u.status = 'destroyed'; if (o.e.u.beam) o.e.u.beam = null; R.feat('c:' + c.name, 'unit', { text: `${unitName(o.e)}を破壊` });
      log(`${c.name}班が${unitName(o.e)}を爆破（弾薬残り${c.ammo}）`, 'good'); return;
    }
    if (o.type === 'prep') {
      c.prepTurn = st.turn;
      const { drm, notes } = prepDRM(c, id);
      const r = await hroll(`${c.name}班の爆薬の準備（dr${drm >= 0 ? '+' : ''}${drm}が戦力${c.strength}以下で設置）`), fin = r + drm, ok = fin <= c.strength;
      log(`${c.name}班の準備dr ${r}${notes.length ? '（' + notes.join('、') + '）' : ''}＝${fin}：${ok ? '爆薬を設置' : '設置できない'}（戦力${c.strength}以下で成功）`, ok ? 'good' : '');
      if (ok) { c.ammo--; a.charges = { by: c.name, risk: false }; log(`　弾薬残り${c.ammo}`); }
      return;
    }
    if (o.type === 'blow') {
      c.demoTurn = st.turn;
      const { drm, notes } = blowDRM(c, id, a);
      const r = await hroll(`${c.name}班が${id}を爆破（dr${drm >= 0 ? '+' : ''}${drm}が3以下で破壊、4で損傷）`), fin = r + drm;
      const res = fin <= 3 ? '破壊' : fin === 4 ? '損傷' : '効果なし';
      log(`${c.name}班が${id}を爆破：dr ${r}${notes.length ? '（' + notes.join('、') + '）' : ''}＝${fin} ${res}`, res === '効果なし' ? '' : 'good');
      if (res === '効果なし') { a.charges.risk = true; return; }
      a.charges = null;
      if (res === '破壊') R.feat('c:' + c.name, 'destroy', { area: id, vp: A[id].vp, how: '爆破' }); else R.feat('c:' + c.name, 'damage', { area: id, how: '爆破' });
      if (HEX.includes(id)) {
        if (res === '破壊') { st.vp += A[id].vp; a.damaged = false; log(`　Uボート掩体壕で${A[id].vp}勝利点`, 'good'); } else a.damaged = true;
        return;
      }
      if (res === '破壊') { R.destroyTarget(id); a.damaged = false; if (id === '315') powerOut(); }
      else { a.damaged = true; if (id === '315') powerOut(); }
    }
  }
  async function germanDiscovery() {
    const st = S();
    for (const [id, a] of Object.entries(st.area)) {
      if (!a.charges || !a.charges.risk || hasCmd(id)) continue;
      for (const g of gers().filter(g => g.area === id)) {
        const d = await gRoll(`${gerName(g)}が${id}の爆薬を探す：DR（${g.str}以下で発見）`, 'DR'); log(`${gerName(g)}が${id}の爆薬を探す：DR ${d.sum}${d.sum <= g.str ? ' 発見して撤去' : ' 見つからない'}`);
        if (d.sum <= g.str) { a.charges = null; break; }
      }
    }
  }
  function powerOut() {
    const st = S(); if (st.powerOutTurn !== null) return;
    st.powerOutTurn = st.turn;
    for (const l of Object.values(R.lightsAll())) { l.power = false; l.beam = null; }
    log('発電所315がやられた。すべての探照灯が消灯（6.4）', 'good');
  }
  async function auxPower() {
    const st = S(); if (st.powerOutTurn === null || st.turn < st.powerOutTurn + 2) return;
    for (const l of Object.values(R.lightsAll())) {
      if (l.power || l.status !== 'ok') continue;
      const d = await gRoll(`探照灯${l.id}の補助電源DR（7以下で復旧）`, 'DR'); if (d.sum <= 7) { l.power = true; log(`探照灯${l.id}：補助電源DR ${d.sum} 復旧`); } else log(`探照灯${l.id}：補助電源DR ${d.sum} 復旧せず`);
    }
  }

  // ===== 10.6 残存隊の統合 =====
  function consolidate() {
    const by = {};
    for (const g of gers()) if (!g.ac && !hasCmd(g.area)) (by[g.area] ||= []).push(g);
    for (const [area, list] of Object.entries(by)) {
      const small = list.filter(g => g.str < 6).sort((a, b) => b.str - a.str);
      if (small.length < 2) continue;
      const [x, y] = small; const sum = x.str + y.str;
      const big = Math.min(sum, 6), rest = sum - big;
      if (big === x.str && rest === y.str) continue;
      x.str = big; x.remnant = true; x.front = big;
      if (rest > 0) { y.str = rest; y.remnant = true; y.front = rest; } else { y.removed = true; }
      log(`エリア${isBox(area) ? BOX[area] : area}の突撃隊を統合：戦力${big}${rest ? '・' + rest : ''}`);
    }
  }

  // ===== 撤収（乗船） =====
  function embarkOptions() {
    const list = [];
    for (const c of cmds()) for (const b of R.state().boats) {
      if (b.removed || b.la !== c.area || (b.isCamp)) continue;
      const room = 12 - R.cmdSections(b) - b.pax;
      if (room >= c.strength) list.push({ c, b });
    }
    return list;
  }
  function embark(c, b) {
    b.pax += c.strength; c.removed = true; c.embarked = true; c.landed = false;
    log(`${c.name}班（${c.strength}）が${R.boatName(b)}に乗り込む（救助者${b.pax}）`, 'good');
  }

  // ===== 13.2 艦船の撤退 =====
  function onShipWithdraw(ids) {
    for (const id of ids) {
      for (const g of gers().filter(g => g.area === id)) { g.area = '443'; log(`${gerName(g)}は艦船とともに443へ`); }
      for (const c of cmds().filter(c => c.area === id)) {
        const land = (R.adj[id] || []).filter(e => e.type !== 'dashed' && !isWaterArea(e.to)).map(e => e.to)[0];
        if (land) { c.area = land; log(`${c.name}班は${land}へ移る`); }
        const ch = S().area[id] && S().area[id].charges; if (ch) { S().area[id].charges = null; log('　仕掛けた爆薬は失われる'); }
      }
      const d = drawCup(); if (d) placeGer(d, '443', '13.21 撤退した艦船');
    }
  }
  function onAreaGone(id) {
    if (!isWaterArea(id)) return;
    for (const g of gers().filter(g => g.area === id)) eliminateGer(g, '水上エリアの消滅');
    if (cmds().some(c => c.area === id)) log(`エリア${id}にいるコマンド部隊は、次の移動で脱出しないと除去される`, 'bad');
  }

  window.ROSN_LAND = {
    init, activation, moveGermans, cmdReach, moveCommando, startLandMove, endLandMove, startCombat, britishFireOptions, britishAttack,
    germanFire, demoOptions, demoAction, planTarget, needsHand, germanDiscovery, consolidate, embarkOptions, embark, onShipWithdraw, onAreaGone, auxPower,
    gerName, cmds, gers, cmdMF, BOX, isBox, hasEnemy, enemyUnitsIn, unitName,
    setUI: u => { UI = u; },
  };
})();
