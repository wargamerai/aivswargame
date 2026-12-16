// Raid on St Nazaire ルール処理（海の部分）
(function () {
  'use strict';
  const M = window.ROSN_MAP, U = window.ROSN_UNITS;
  const SEA = ['Z', 'A', 'B', 'C', 'D'];
  const HD_ZONES = ['Approach', 'NearApproach', 'A', 'B', 'C', 'D']; // 港湾防御射撃が届くゾーン（前港・外洋を除く）
  const ZONE_NAME = { Z: '前港(Z)', A: 'A', B: 'B', C: 'C', D: 'D', Approach: '進入', NearApproach: '進入(近)', OpenSea: '外洋', England: 'イギリス' };
  const DESIGNATED_LA = ['336', '366'];
  const TORP_TARGETS = { '313': 'Z', '212': 'C', '300': 'A' }; // 閘門2つとシュペルブレッヒャー137
  const LOCKS = ['313', '212'];
  const SHIP_GROUPS = U.shipWithdrawal;
  const SHIP_AREAS = ['300', ...Object.values(SHIP_GROUPS).flat()]; // 艦船（主目標にはできない）
  const CAMP_SQUADS = ['Roy', 'Chant', 'Roderick', 'Smalley', 'Brett', 'Purdon'];

  // ===== さいころ =====
  const rnd = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };
  const d6 = () => { let v = 0; for (let i = 0; i < 5; i++) v = 1 + Math.floor(rnd() * 6); return v; }; // 5回振って5回目を使う（ユーザーの指示：気持ちの問題）
  const dr = () => d6();
  const DR = () => { const c = d6(), w = d6(); return { c, w, sum: c + w }; };
  const triad = () => { const r = d6(), c = d6(), w = d6(); return { r, c, w, sum: c + w, sel: c * 10 + w }; };
  // イギリス軍（あなた）の判定：あなたが「さいころを振る」を押して振る。ドイツ軍の分は今までどおり自動で振る
  // ドイツ軍などアプリが振る判定も、1回ずつ「振った目 → 結果 → 盤面に反映」の順に見せる（who：you＝あなた、ger＝ドイツ軍、auto＝そのほか）
  const roll = async (title, kind = 'dr', who = 'you', chain = false) => UI?.humanRoll ? UI.humanRoll(title, kind, who, chain) : kind === 'DR' ? DR() : kind === 'triad' ? triad() : dr();

  // 活躍の記録（レポート用）。who：'b:艇' / 'c:班' / 'fleet'。kind：destroy（破壊・得点）、damage（損傷）、gerLoss（ドイツ兵の戦力を減らした）、gerKill（除去）、unit（砲・探照灯）
  function feat(who, kind, data = {}) { if (S && who) (S.feats ||= []).push({ who, kind, turn: S.turn, ...data }); }
  const vpOf = id => (M.areas[id] && M.areas[id].vp) || 0;
  // ===== 地図の補助 =====
  const adj = {};
  for (const l of M.links) {
    (adj[l.a] ||= []).push({ to: l.b, type: l.type });
    (adj[l.b] ||= []).push({ to: l.a, type: l.type });
  }
  const fireAdjacent = (a, b) => (adj[a] || []).some(e => e.to === b && e.type !== 'triple');
  const coastalCircles = z => (M.seaZones.coastal[z] || []).filter(id => M.areas[id] && M.areas[id].shape === 'circle');
  const seaAdj = {};
  for (const [a, b] of M.seaZones.adjacent) { (seaAdj[a] ||= []).push(b); (seaAdj[b] ||= []).push(a); }
  seaAdj.Approach.push('NearApproach'); seaAdj.NearApproach = ['Approach', 'OpenSea']; seaAdj.OpenSea.push('NearApproach');
  const landZoneOf = id => String(id).charAt(0);
  const selIndex = n => (Math.floor(n / 10) - 1) * 6 + (n % 10 - 1);
  const selDist = (a, b) => { const d = Math.abs(selIndex(a) - selIndex(b)); return Math.min(d, 36 - d); };

  // ===== 状態 =====
  let S = null, UI = null;
  const log = (t, cls) => { S.log.push({ t, cls, turn: S.turn }); UI && UI.log(t, cls); };
  // 射撃の結果は画面中央に大きく出し、確認してから先へ進む
  const showFire = (from, to, label, ger) => UI?.confirmResult ? UI.confirmResult({ from, to, label, kind: 'fire', ger }) : UI?.showAction?.({ from, to, label, kind: 'fire' });
  const turnName = i => U.turns[i] ? U.turns[i].turn : '----';

  function newGame(opts = {}) {
    S = {
      turn: 0, phase: '', opts, over: false,
      boats: U.boats.map(b => ({
        sel: b.sel, nums: b.sel.split('-').map(Number), commander: b.commander, hull: b.hull, type: b.type,
        gunsMax: b.guns, guns: b.guns, torp: b.torpedo, mfFull: b.mf, mfRed: b.mfReduced, speedLoss: 0,
        crewMax: b.crew, crew: b.crew, pax: 0, commandos: b.commandos.slice(), zone: 'Approach', la: null,
        onFire: false, dead: false, sinking: false, removed: false, fate: null, mfLost: 0, mfUsed: 0, moveDone: false,
        isCamp: b.commander === 'Campbeltown', rammed: false, rammedMF: null, scuttled: false, abandoned: false, leftStart: false,
      })),
      cmds: Object.fromEntries(U.commandos.map(c => [c.name, { ...c, strengthMax: c.strength, landed: false, area: null, removed: false, boat: c.boat }])),
      guns: Object.fromEntries(U.guns.map(g => [g.id, { ...g, status: 'ok', fired: false }])),
      lights: Object.fromEntries(U.searchlights.map(l => [l.id, { ...l, status: 'ok', beam: null, power: true }])),
      area: {}, vp: 0, damagedVP: [], survivorVP: 0,
      coverShots: 0, landedTurn: null, delayedTorp: [], log: [],
    };
    // ゲーム記録用紙（5.1）での変更：opts.landing = { 班名: '336' | '366' }、opts.primary = { 爆破班名: エリア番号 }。
    // 画面からはまだ選べない（史実のまま）。将来の開始画面からここへ渡す。
    for (const [n, id] of Object.entries(opts.landing || {})) {
      const c = S.cmds[n];
      if (c && c.landing !== '111' && DESIGNATED_LA.includes(id)) c.landing = id; // キャンベルタウンの班は111に固定
    }
    const usedPrimary = new Set();
    for (const [n, id] of Object.entries(opts.primary || {})) {
      const c = S.cmds[n];
      if (c && c.kind === 'demo' && M.areas[id] && M.areas[id].vp && !SHIP_AREAS.includes(id) && !usedPrimary.has(id)) { c.primary = id; usedPrimary.add(id); } // 1エリアを複数の班の主目標にはできない。艦船は主目標にできない（13.3）
    }
    // 作戦の記入：爆破班の目標3か所（1つ目＝主目標）。opts.targets = { 班名: [エリア, エリア, エリア] }
    for (const [n, list] of Object.entries(opts.targets || {})) {
      const c = S.cmds[n];
      if (!c || c.kind !== 'demo') continue;
      const raw = list || []; const cut = raw.indexOf('retreat');
      const ids = [...new Set((cut >= 0 ? raw.slice(0, cut) : raw).filter(id => M.areas[id] && M.areas[id].vp))];
      if (!ids.length) continue;
      if (!SHIP_AREAS.includes(ids[0]) && !usedPrimary.has(ids[0])) { c.primary = ids[0]; usedPrimary.add(ids[0]); }
      c.targets = [c.primary, ...ids.filter(id => id !== c.primary)].slice(0, 3);
      if (cut > 0) c.targets.push('retreat'); // 前の目標を壊したら、上陸した地点へ戻る
      c.tIdx = 0;
    }
    // 作戦の記入：艇の役目（上陸・魚雷）を終えたあと、撤退するか残るか。opts.after = { 艇: 'flee' | 'stay' }
    for (const b of S.boats) {
      const v = (opts.after || {})[b.sel] || '';
      b.after = v === 'flee' && !b.isCamp ? 'flee' : 'stay';
      b.stayZone = !b.isCamp && v.startsWith('stay:') ? v.slice(5) : null; // 役目のあと、このゾーンへ行って残る
    }
    return S;
  }
  const state = () => S;
  const boatName = b => `${b.hull}（${b.commander}）`;
  const onMap = b => !b.removed && !['England'].includes(b.zone);
  const unlanded = b => b.commandos.filter(n => !S.cmds[n].landed && !S.cmds[n].removed && !S.cmds[n].embarked);
  const cmdSections = b => unlanded(b).reduce((s, n) => s + S.cmds[n].strength, 0);
  const boatMF = b => {
    if (b.dead || b.sinking || b.rammed || b.removed) return 0;
    let mf = b.speedLoss > 0 ? b.mfRed : b.mfFull;
    if (b.isCamp && mf < 1) mf = 1;
    if (S.turn < 2) mf = Math.min(mf, 2);
    return Math.max(0, mf - b.mfLost);
  };
  const mfLeft = b => Math.max(0, boatMF(b) - b.mfUsed);
  const flotillaGuns = () => S.boats.reduce((s, b) => {
    if (b.removed || b.sinking || b.scuttled || ['OpenSea', 'England'].includes(b.zone)) return s;
    if (b.leftStart && ['Approach', 'NearApproach'].includes(b.zone)) return s;
    return s + b.guns;
  }, 0);
  const flotillaDRM = () => { const g = flotillaGuns(); const r = U.flotillaGunDRM.find(([lo, hi]) => g >= lo && g <= hi); return r ? r[2] : 5; };
  const areaGone = id => { const a = S.area[id] || {}; return a.destroyed || a.sunk || a.withdrawn; };
  const boatsInZone = z => S.boats.filter(b => !b.removed && b.zone === z && !(b.isCamp && (b.abandoned || b.crew <= 0) && b.rammed));
  const hdTargetable = b => !b.removed && HD_ZONES.includes(b.zone) && !(b.isCamp && b.rammed && (b.abandoned || b.crew <= 0));
  const landedCmds = () => Object.values(S.cmds).filter(c => c.landed && !c.removed);

  // ===== 損失の処理 =====
  function ammoCheck(c) {
    if (!c || c.removed || c.ammo <= 0) return;
    const r = dr();
    if (r > c.strength) { c.ammo--; log(`　弾薬dr ${r}＞戦力${c.strength}：${c.name}班の弾薬が1減る（残り${c.ammo}）`); }
  }
  function cmdLoss(c, n) {
    if (!c || c.removed || n <= 0) return 0;
    const k = Math.min(n, c.strength); c.strength -= k;
    log(`　${c.name}班 −${k}（戦力${c.strength}）`);
    if (c.strength <= 0) { c.removed = true; log(`　${c.name}班は全滅`, 'bad'); } else ammoCheck(c);
    return k;
  }
  function crewLoss(b, n) {
    if (n <= 0) return;
    const k = Math.min(n, b.crew); b.crew -= k;
    log(`　乗員 −${k}（残り${b.crew}）`);
    if (b.isCamp && k > 0) { const g = Math.min(k, b.guns); b.guns -= g; if (g) log(`　キャンベルタウンは乗員の損失で砲力 −${g}（${b.guns}）`); }
    if (b.crew <= 0) {
      if (b.isCamp && b.rammed) { b.abandoned = true; log(`　キャンベルタウンの乗員はいなくなった`); }
      else startSinking(b, true);
    }
  }
  function paxLoss(b, n) { if (n > 0 && b.pax > 0) { const k = Math.min(n, b.pax); b.pax -= k; log(`　救助者 −${k}（残り${b.pax}）`); } }
  function speedLoss(b) {
    if (b.isCamp) { if (b.speedLoss < 1) { b.speedLoss = 1; log(`　減速（1 MF面）`); } return; }
    b.speedLoss++;
    if (b.speedLoss >= 2) { if (!b.dead) { b.dead = true; log(`　2度目の減速：航行不能`, 'bad'); } }
    else log(`　減速（裏面 ${b.mfRed} MF）`);
  }
  function startSinking(b, fromCrew) {
    if (b.sinking) return;
    b.sinking = true;
    const half = x => Math.floor(x / 2);
    if (!fromCrew) { const k = half(b.crew); b.crew -= k; if (k) log(`　沈没：乗員 −${k}`); }
    for (const n of unlanded(b)) { const c = S.cmds[n]; const k = half(c.strength); if (k) { log(`　沈没：`); cmdLoss(c, k); } }
    const p = half(b.pax); if (p) { b.pax -= p; log(`　沈没：救助者 −${p}`); }
    log(`${boatName(b)}は沈みつつある。海上移動フェイズの終わりまでに救助されない者は失われる`, 'bad');
  }
  function explode(b) {
    log(`${boatName(b)}は2度目の炎上で爆発。生存者なし`, 'bad');
    for (const n of unlanded(b)) { S.cmds[n].strength = 0; S.cmds[n].removed = true; }
    b.crew = 0; b.pax = 0; removeBoat(b, 'exploded');
  }
  function removeBoat(b, fate) { b.removed = true; b.fate = fate; b.lastLa = b.la; b.la = null; } // 沈んだ場所に網掛けで残すため、いた上陸エリアを覚えておく

  async function multipleCasualties(b) {
    if (b.isCamp) {
      const t = await roll(`${boatName(b)}の複数損失（MC）：トライアド`, 'triad', 'ger', true);
      log(`　MC トライアド 赤${t.r}・色${t.c}・白${t.w}`);
      const crewN = t.w - Math.floor(t.w / 2), cmdN = Math.floor(t.w / 2);
      crewLoss(b, crewN);
      const name = CAMP_SQUADS[t.r - 1];
      const c = name && S.cmds[name];
      if (cmdN && c && !c.landed && !c.removed) cmdLoss(c, cmdN);
      else if (cmdN) log(`　赤${t.r}の班（${name || 'なし'}）は乗っていないので、コマンド部隊の損失はなし`);
      paxLoss(b, cmdN);
      if (t.c === 6) speedLoss(b);
      return;
    }
    const d = await roll(`${boatName(b)}の複数損失（MC）：DR（白の目が損失）`, 'DR', 'ger', true);
    log(`　MC DR 色${d.c}・白${d.w}：損失${d.w}`);
    const cmdN = Math.floor(d.w / 2), crewN = d.w - cmdN;
    crewLoss(b, crewN);
    const ul = unlanded(b);
    if (ul.length) { let left = cmdN; for (const n of ul) left -= cmdLoss(S.cmds[n], left); }
    paxLoss(b, cmdN);
    if (!ul.length && !b.pax && cmdN) log(`　コマンド部隊も救助者もいないので、その分の損失はなし`);
    if (d.c === 6 && !b.removed) speedLoss(b);
  }
  async function casualty(b) {
    const ul = unlanded(b);
    if (!ul.length) { crewLoss(b, 1); return; }
    const opts = [{ label: `艇の乗員を減らす（${b.crew} → ${Math.max(0, b.crew - 1)}）`, value: 'crew' }].concat(ul.map(n => ({ label: `搭乗中の${n}班を減らす（戦力${S.cmds[n].strength} → ${S.cmds[n].strength - 1}）`, value: n })));
    const v = await UI.choose(`${boatName(b)}に人的損失1。艇の乗員か、搭乗中のコマンド部隊を選んでください`, opts);
    if (v === 'crew') crewLoss(b, 1); else { cmdLoss(S.cmds[v], 1); paxLoss(b, 1); }
  }
  function knockOut(b) {
    if (b.guns > 0) { b.guns--; log(`　砲 −1（砲力${b.guns}）`); crewLoss(b, 1); }
    else if (b.torp > 0 && !b.torpUsed) { b.torp = 0; log(`　砲がないので魚雷を失う`); crewLoss(b, 1); }
    else crewLoss(b, 1);
  }
  function addMFLoss(b, n, label) {
    if (b.isCamp) return;
    const cap = Math.max(0, boatMF({ ...b, mfLost: 0 }) - b.mfLost);
    const k = Math.min(n, cap);
    b.mfLost += k; b.lossMarker = b.mfLost >= 2 ? 'turn' : (b.mfLost === 1 ? 'evade' : b.lossMarker);
    log(`　${label}：次の移動で ${k} MF を失う`);
  }
  async function hdEffect(b, extraDRM = 0, showResult) {
    const d = await roll(`${boatName(b)}に命中：効果DR${extraDRM ? '（+' + extraDRM + '）' : ''}`, 'DR', 'ger', true); const total = d.sum + extraDRM;
    const res = { 2: 'SINK', 3: 'FIRE MC', 4: 'FIRE KO', 5: 'TA MC', 6: 'TA KO', 7: 'EV MC', 8: 'EV C', 9: 'EV', 10: 'MC', 11: 'KO', 12: 'C' }[Math.max(2, Math.min(12, total))];
    let parts = res.split(' ');
    if (b.isCamp) { if (parts[0] === 'SINK') parts = ['FIRE', 'MC']; parts = parts.filter(p => p !== 'TA' && p !== 'EV'); }
    const jp = { SINK: '沈没', FIRE: '炎上', MC: '複数損失(MC)', KO: '砲破壊(KO)', C: '損失(C)', TA: '進路変更', EV: '回避' };
    const effect = parts.map(p => jp[p]).join('・') || '効果なし';
    log(`　効果DR ${d.c}+${d.w}${extraDRM ? `+${extraDRM}` : ''}＝${total}：${effect}`);
    UI?.noteResult?.(`${boatName(b)}に命中　${effect}`);
    for (const p of parts) {
      if (b.removed) break;
      if (p === 'SINK') startSinking(b);
      else if (p === 'FIRE') {
        if (b.onFire && !b.isCamp) { explode(b); break; }
        if (!b.onFire) { b.onFire = true; log(`　炎上`); }
        if (!b.isCamp && b.speedLoss < 1) { b.speedLoss = 1; log(`　減速（裏面 ${b.mfRed} MF）`); }
      }
      else if (p === 'MC') await multipleCasualties(b);
      else if (p === 'KO') knockOut(b);
      else if (p === 'C') await casualty(b);
      else if (p === 'TA') addMFLoss(b, 2, '進路変更');
      else if (p === 'EV') addMFLoss(b, 1, '回避');
    }
    await showResult?.(effect);
  }

  // ===== 探照灯 =====
  const lightOK = l => l.status === 'ok' && l.power;
  function beamFor(b) { // この艇に使える光束
    const lights = Object.values(S.lights).filter(l => l.beam);
    const trapped = lights.find(l => l.beam.trapped === b.sel && l.zones.includes(b.zone));
    if (trapped) return { light: trapped, trapped: true };
    const eff = lights.find(l => l.beam.effective && l.beam.zone === b.zone && !l.beam.trapped);
    return eff ? { light: eff, trapped: false } : null;
  }
  function seaZoneHasBoats(z) { return S.boats.some(b => !b.removed && b.zone === z); }
  function anySeaBoats() { return S.boats.some(b => !b.removed && !['OpenSea', 'England'].includes(b.zone)); }
  function zoneValid(z) {
    if (/^[1-4]$/.test(z)) return S.landedTurn !== null && S.turn > S.landedTurn;
    return anySeaBoats();
  }
  function zoneCount(z) {
    if (/^[1-4]$/.test(z)) return landedCmds().filter(c => landZoneOf(c.area) === z).length;
    return boatsInZone(z).length + (z === 'Approach' ? boatsInZone('NearApproach').length : 0);
  }
  async function placeBeam(l, z, auto) {
    const n = zoneCount(z); const r = auto ? 0 : await roll(`探照灯${l.id}が${ZONE_NAME[z] || `陸上ゾーン${z}`}を照らす：捕捉dr（${n}以下で捕捉）`, 'dr', 'ger', true);
    const effective = auto || r <= n;
    l.beam = { zone: z, effective, trapped: null };
    log(`探照灯${l.id}：${ZONE_NAME[z] || `陸上ゾーン${z}`}を照射${auto ? '' : `（効果dr ${r}／対象${n}）`}${effective ? '' : '：捕捉できず効果なし'}`);
  }
  async function restoration() {
    for (const u of [...Object.values(S.guns), ...Object.values(S.lights)]) {
      if (u.status === 'ooa' || u.status === 'dis') {
        const d = await roll(`${u.id}の復旧DR（${u.status === 'ooa' ? '機能停止：3以下で作動、7以下で混乱' : '混乱：7以下で作動'}）`, 'DR', 'ger'), was = u.status;
        if (was === 'ooa') { if (d.sum <= 3) u.status = 'ok'; else if (d.sum <= 7) u.status = 'dis'; }
        else if (d.sum <= 7) u.status = 'ok';
        log(`復旧DR ${u.id}：${d.sum} → ${{ ok: '作動', dis: '混乱', ooa: '機能停止' }[u.status]}`);
      }
    }
  }
  async function illumination() {
    for (const l of Object.values(S.lights)) l.beam = null;
    for (const l of Object.values(S.lights)) {
      if (!lightOK(l)) continue;
      if (S.turn === 0 && l.id === '412') { await placeBeam(l, 'Approach', true); continue; }
      if (S.turn === 0 && l.id === '342') continue; // 342は港湾防御射撃の後に置く
      const r = await roll(`探照灯${l.id}の照射先dr（1〜3：${ZONE_NAME[l.zones[0]] || l.zones[0]}、4〜5：${ZONE_NAME[l.zones[1]] || l.zones[1]}、6：${ZONE_NAME[l.zones[2]] || l.zones[2]}）`, 'dr', 'ger'); const idx = r <= 3 ? 0 : r <= 5 ? 1 : 2;
      let z = l.zones[idx];
      if (!zoneValid(z)) z = l.zones.find(zoneValid) || landZoneOf(l.area);
      log(`探照灯${l.id} 照射dr ${r}`);
      await placeBeam(l, z, false);
    }
  }

  // ===== 目標選択 =====
  async function selectBoat(candidates, sel) {
    if (!candidates.length) return null;
    const exact = candidates.find(b => b.nums.includes(sel));
    if (exact) return exact;
    const dist = b => Math.min(...b.nums.map(n => selDist(n, sel)));
    const best = Math.min(...candidates.map(dist));
    const tied = candidates.filter(b => dist(b) === best);
    if (tied.length === 1) return tied[0];
    const v = await UI.choose(`選択DR ${sel} に同じ近さの艇が複数あります。どれに命中させますか`, tied.map(b => ({ label: `${b.sel} ${boatName(b)}`, value: b.sel })));
    return tied.find(b => b.sel === v);
  }

  // 1射の解決。threshold：これ以下で命中
  async function resolveShot(b, rRoll, threshold, extraEffect, label, actor = `独軍${label}`, from = []) {
    let mod = 0; const notes = [];
    if (b.onFire) { mod--; notes.push('炎上−1'); }
    if (b.dead || (b.isCamp && b.rammed)) { mod--; notes.push('航行不能−1'); }
    let final = rRoll + mod, hit = final <= threshold;
    const beam = beamFor(b);
    if (!hit && beam && final - 1 <= threshold) {
      final -= 1; hit = true; notes.push(`光束${beam.light.id}−1`);
      if (!beam.trapped) { beam.light.beam.trapped = b.sel; beam.light.beam.effective = false; notes.captured = beam.light.id; }
    } else if (beam && beam.trapped) { final -= 1; notes.push(`捕捉中−1`); hit = final <= threshold; }
    log(`${label} → ${boatName(b)}：命中dr ${rRoll}${notes.length ? `（${notes.join('、')}）` : ''}＝${final} ${hit ? '命中' : '外れ'}（${threshold}以下で命中）`, hit ? 'hit' : '');
    if (notes.captured) log(`　光束${notes.captured}がこの艇を捕捉（このターンの間、この艇への射撃は−1）`);
    const direction = `${actor} → ${boatName(b)}（${ZONE_NAME[b.zone]}）`;
    if (hit) {
      UI.flash(b);
      await hdEffect(b, extraEffect, effect => showFire(from, { boat: b }, `${direction}　命中・${effect}`, true));
    } else await showFire(from, { boat: b }, `${direction}　外れ`, true);
    return { hit, origMiss: rRoll > threshold };
  }

  // ===== 外洋 =====
  async function openSea() {
    const boats = S.boats.filter(b => !b.removed && b.zone === 'OpenSea');
    for (const b of boats) {
      if (b.removed || b.zone !== 'OpenSea') continue;
      const d = await roll(`${boatName(b)}の外洋遭遇DR（5以上で安全に撤退）`, 'DR', 'auto'); b.mfLost = 0;
      if (d.sum >= 5) { log(`外洋遭遇DR ${d.sum}：${boatName(b)}は安全に撤退`); toEngland(b); continue; }
      const kind = d.sum === 2 ? '駆逐艦' : d.sum === 3 ? '哨戒艇' : '航空機';
      log(`外洋遭遇DR ${d.sum}：${boatName(b)}は${kind}に攻撃される`, 'bad');
      if (d.sum === 2) {
        let target = b;
        while (target) {
          const r = await roll(`駆逐艦 → ${boatName(target)}：命中dr`, 'dr', 'ger'); const res = await resolveShot(target, r, 5, 0, '駆逐艦');
          if (!res.hit) break;
          if (target.removed || target.sinking) { const rest = S.boats.filter(x => !x.removed && !x.sinking && x.zone === 'OpenSea'); target = rest.length ? rest[Math.floor(rnd() * rest.length)] : null; }
        }
      } else if (d.sum === 3) {
        const r = await roll(`哨戒艇 → ${boatName(b)}：命中dr（＋砲${b.guns}）`, 'dr', 'ger'); const g = b.guns; log(`　哨戒艇：目標の砲${g}区画につき命中dr +1`);
        await resolveShot(b, r + g, 5, 0, '哨戒艇');
      } else {
        for (let i = 0; i < 3 && !b.removed; i++) { const r = await roll(`航空機 → ${boatName(b)}（${i + 1}回目）：命中dr`, 'dr', 'ger'); const res = await resolveShot(b, r, 5, 0, `航空機（${i + 1}回目）`); if (!res.hit) break; }
      }
    }
    for (const b of S.boats.filter(b => !b.removed && b.zone === 'OpenSea')) {
      if (b.sinking) { log(`${boatName(b)}は外洋で沈んだ`, 'bad'); removeBoat(b, 'sunk'); continue; }
      if (boatMF(b) > 0) toEngland(b); else log(`${boatName(b)}はMFがなく、外洋にもう1ターン留まる`);
    }
  }
  function toEngland(b) {
    b.zone = 'England'; b.la = null; b.removed = true; b.fate = 'England';
    const v = (b.crew + b.pax) * 0.2; S.survivorVP += v;
    log(`${boatName(b)}はイギリスへ撤退（乗員${b.crew}・救助者${b.pax}：${v.toFixed(1)}勝利点）`, 'good');
  }

  // ===== 港湾防御射撃 =====
  async function harborDefense() {
    await openSea();
    // 爆撃なしの段階：0＝ふつう、1＝シナリオ16.1（ルールどおり）、2〜5＝独自（ルールにはない）
    const lv = S.opts.bombLevel != null ? S.opts.bombLevel : S.opts.noBombing ? 1 : 0;
    const maxShots = [12, 10, 8, 8, 6, 6][lv];
    const extra = lv === 1 ? (S.turn < 3 ? 1 : 0) : lv === 2 ? (S.turn < 4 ? 1 : 0) : lv >= 5 ? 2 : lv >= 3 ? 1 : 0;
    const threshold = S.turn >= 3 ? 4 : 5;
    const camp = S.boats.find(b => b.isCamp);
    const designated = [];
    if (camp && hdTargetable(camp) && camp.crew > 0) designated.push(camp);
    for (const b of S.boats) if (b.onFire && hdTargetable(b)) designated.push(b);
    const center = [{ center: true }]; // 港湾防御は特定の砲ではないので、地図の中央から矢印を出す
    for (const b of designated) {
      if (b.removed) continue;
      log(`指定射撃 → ${boatName(b)}（自動命中）`, 'hit'); UI.flash(b);
      await hdEffect(b, extra, effect => showFire(center, { boat: b }, `独軍港湾防御 → ${boatName(b)}（${ZONE_NAME[b.zone]}）　自動命中・${effect}`, true));
    }
    for (let shot = 1; shot <= maxShots; shot++) {
      const cands = S.boats.filter(hdTargetable);
      if (!cands.length) break;
      const t = await roll(`港湾防御射撃${shot}：トライアド（赤＝命中の判定、色・白＝狙う艇）`, 'triad', 'ger');
      const b = await selectBoat(cands, t.sel);
      S.shotsTaken = shot; UI.render();
      const res = await resolveShot(b, t.r, threshold, extra, `港湾防御射撃${shot}（赤${t.r}・選択${t.sel}）`, '独軍港湾防御', center);
      if (!res.hit) break;
    }
    S.shotsTaken = 0;
    if (S.turn === 0) { const l = S.lights['342']; if (lightOK(l)) await placeBeam(l, 'Approach', true); }
  }

  // ===== 援護射撃 =====
  const armedBoats = () => S.boats.filter(b => !b.removed && !b.sinking && b.guns > 0 && !b.scuttled && !['OpenSea', 'England', 'NearApproach'].includes(b.zone));
  function coverTargets() {
    const armedZones = new Set(armedBoats().map(b => b.zone));
    const list = [];
    for (const g of Object.values(S.guns)) {
      if (g.status !== 'ok') continue;
      const fromZones = new Set(g.zones.filter(z => armedZones.has(z)));
      if (S.turn === 0 && armedZones.has('Approach') && (g.zones[0] === 'A' || g.zones[1] === 'A')) fromZones.add('Approach');
      if (fromZones.size) list.push({ kind: 'gun', id: g.id, u: g, fromZones: [...fromZones] });
    }
    for (const l of Object.values(S.lights)) {
      if (!lightOK(l) || !l.beam) continue;
      const fromZones = new Set();
      if (armedZones.has(l.beam.zone)) fromZones.add(l.beam.zone);
      if (S.turn === 0 && armedZones.has('Approach') && ['342', '412'].includes(l.id)) fromZones.add('Approach');
      if (fromZones.size) list.push({ kind: 'light', id: l.id, u: l, fromZones: [...fromZones] });
    }
    return list;
  }
  // 援護射撃の確率（2D6 ≦ 7 − 修正で命中、赤drで効果）
  function coverOdds(kind, mod) {
    let n = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b + mod <= 7) n++;
    const hit = n / 36, p = x => `${Math.round(x * 100)}%`;
    return kind === 'gun'
      ? `［命中${p(hit)}｜破壊${p(hit / 6)}・機能停止${p(hit / 3)}・混乱${p(hit / 2)}｜外れたら援護射撃終了］`
      : `［命中${p(hit)}｜機能停止${p(hit / 2)}・混乱${p(hit / 2)}｜外れたら援護射撃終了］`;
  }
  function coverAction(t) {
    const from = t.fromZones.map(zone => ({ zone }));
    const zones = t.fromZones.map(zone => ZONE_NAME[zone]).join('・');
    const target = `${t.kind === 'gun' ? '砲' : '探照灯'}${t.id}（エリア${t.u.area}）`;
    return { from, to: { area: t.u.area }, label: `英軍艦隊（${zones}） → 独軍${target}`, kind: 'fire' };
  }
  async function coveringFire() {
    S.coverShots = 0;
    while (true) {
      const targets = coverTargets();
      if (!targets.length) { log('援護射撃できる目標がない'); break; }
      const drm = flotillaDRM();
      const v = await UI.choose(`英軍艦隊の援護射撃。撃つ砲か探照灯を選んでください（艦隊砲力${flotillaGuns()}、命中修正 ＋${drm + S.coverShots}）`,
        targets.map((t, i) => { const action = coverAction(t); return { label: `${action.label} ${coverOdds(t.kind, drm + S.coverShots)}`, value: i, unit: t.u, action }; }).concat([{ label: '援護射撃を終えて埠頭防御射撃へ', value: 'stop' }]));
      if (v === 'stop') break;
      const target = targets[v]; const { kind, id, u } = target;
      const { from, to, label } = coverAction(target);
      const t = await roll(`${label}　トライアド（DR＋修正${drm + S.coverShots}が7以下で命中。命中なら赤の目で効果）`, 'triad'); const total = t.sum + drm + S.coverShots;
      const hit = total <= 7;
      log(`${label}　トライアド 赤${t.r}・色${t.c}・白${t.w}、DR ${t.sum}+${drm}+${S.coverShots}＝${total} ${hit ? '命中' : '外れ（援護射撃終了）'}`, hit ? 'good' : '');
      S.coverShots++;
      if (!hit) { await showFire(from, to, `${label}　外れ・援護射撃終了`); return 'miss'; }
      if (t.r === 1 && kind === 'gun') { u.status = 'destroyed'; log(`　砲${id}を破壊`, 'good'); }
      else if (t.r <= 3) { u.status = 'ooa'; if (u.beam) u.beam = null; log(`　${id}は機能停止`, 'good'); }
      else { u.status = 'dis'; if (u.beam) u.beam = null; log(`　${id}は混乱`, 'good'); }
      const result = { destroyed: '破壊', ooa: '機能停止', dis: '混乱' }[u.status];
      feat('fleet', 'unit', { text: `${kind === 'gun' ? '砲' : '探照灯'}${id}を${result}` });
      UI.render();
      await showFire(from, to, `${label}　命中・${result}`);
    }
  }

  // ===== 埠頭防御射撃 =====
  function gunBlockedByCommandos(g) {
    return landedCmds().some(c => c.area === g.area || fireAdjacent(c.area, g.area));
  }
  async function docksideFire() {
    const zoneGuns = {};
    for (const g of Object.values(S.guns)) {
      if (g.status !== 'ok' || g.fired || !g.zones.length) continue;
      if (g.area === '300' && areaGone('300')) continue;
      if (gunBlockedByCommandos(g)) continue;
      let z = null;
      if (S.turn === 0) { if (g.zones.includes('A') && seaZoneHasBoats('Approach')) z = 'Approach'; }
      else z = g.zones.find(zz => boatsInZone(zz).length);
      if (!z) continue;
      (zoneGuns[z] ||= []);
      if (zoneGuns[z].length < 5) zoneGuns[z].push(g);
    }
    const order = ['Approach', 'A', 'B', 'C', 'D', 'Z'];
    if (!Object.keys(zoneGuns).length) { log('埠頭防御射撃をする砲はない'); return; }
    for (const z of order) {
      const guns = zoneGuns[z]; if (!guns) continue;
      for (const g of guns) g.fired = true;
      const n = guns.length;
      const gunIds = guns.map(g => g.id).join('・');
      const from = [...new Set(guns.map(g => g.area))].map(area => ({ area }));
      log(`独軍埠頭砲（${gunIds}） → ${ZONE_NAME[z]}　${n}門、命中値${n}`);
      S.dockside = { zone: z, n }; UI.render();
      for (let shot = 1; shot <= 12; shot++) {
        const cands = S.boats.filter(b => !b.removed && b.zone === z && !(b.isCamp && b.rammed && (b.abandoned || b.crew <= 0)));
        if (!cands.length) break;
        const t = await roll(`埠頭射撃${shot}：トライアド（赤＝命中の判定、色・白＝狙う艇）`, 'triad', 'ger');
        const b = await selectBoat(cands, t.sel);
        const res = await resolveShot(b, t.r, n, 0, `埠頭射撃${shot}（赤${t.r}・選択${t.sel}）`, `独軍埠頭砲（${gunIds}）`, from);
        if (!res.hit) break;
      }
    }
    S.dockside = null;
  }

  // ===== 海上移動 =====
  function boatActions(b) {
    const acts = []; const left = mfLeft(b);
    if (b.removed || b.moveDone || left <= 0 || b.zone === 'OpenSea') return acts;
    if (b.isCamp) return campActions(b, left);
    if (b.la) {
      acts.push({ key: 'leave', label: `上陸エリア${b.la}を離れる（1 MF）`, cost: 1 });
    } else {
      const reach = seaReach(b.zone, left);
      for (const z of Object.keys(reach)) {
        const cost = reach[z].cost;
        acts.push({ key: 'move:' + z, label: `${ZONE_NAME[z]}へ移動（${cost} MF）`, cost });
      }
      if (SEA.includes(b.zone)) {
        const own = unlanded(b).map(n => S.cmds[n].landing);
        for (const id of coastalCircles(b.zone)) {
          if (areaGone(id)) continue;
          if (DESIGNATED_LA.includes(id)) {
            const mine = !own.length || own.includes(id);
            if (mine || S.turn >= 4) acts.push({ key: 'la:' + id, label: `上陸エリア${id}に入る（1 MF）`, cost: 1 });
          } else if (S.turn >= 4 && id !== '111') {
            acts.push({ key: 'forced:' + id, label: `${id}に強行上陸を試みる（残りMFすべて、dr1〜2で成功）`, cost: left });
          }
        }
      }
      for (const [id, z] of Object.entries(TORP_TARGETS)) {
        if (z !== b.zone || areaGone(id) || b.torp <= 0 || b.torpUsed) continue;
        if (b.type === 'MTB') { if (LOCKS.includes(id)) acts.push({ key: 'torp:' + id, label: `遅動魚雷で閘門${id}を攻撃（1 MF、ゲーム終了時に解決）`, cost: 1 }); }
        else if (b.type === 'TML') acts.push({ key: 'torp:' + id, label: `${id === '300' ? 'シュペルブレッヒャー137' : '閘門' + id}を魚雷攻撃（1 MF）`, cost: 1 });
      }
    }
    for (const o of S.boats) {
      if (o === b || o.removed || o.zone !== b.zone) continue;
      const people = o.crew + o.pax + (o.isCamp && !o.rammed ? 0 : cmdSections(o));
      if (!people) continue;
      if (o.isCamp && !o.rammed) continue; // 体当たり前のキャンベルタウンからは移さない
      if (o.isCamp && o.rammed && S.turn <= o.rammedTurn) continue; // 8.2：キャンベルタウンの乗員を救助できるのは、体当たりした次のターンから
      if (rescueRoom(b) <= 0) continue;
      const hurt = o.sinking || o.dead || (o.isCamp && o.rammed);
      acts.push({ key: 'rescue:' + o.sel, label: hurt ? `${boatName(o)}の生存者を救助（1 MF）` : `${boatName(o)}から乗員・コマンド部隊を移乗（1 MF）`, cost: 1 });
    }
    if (['Approach', 'NearApproach', ...SEA].includes(b.zone))
      acts.push({ key: 'flee', label: `外洋へ撤退する（行けるところまで自動で進み、次のターン以降も自動で外洋へ向かう）`, cost: left });
    acts.push({ key: 'done', label: 'この艇の移動を終える', cost: 0 });
    return acts;
  }
  // 移動力で届くゾーンと、そこまでの最短経路を求める（外洋に入ったら先へは進めない）
  function seaReach(from, left) {
    const best = { [from]: { cost: 0, path: [] } }; const q = [from];
    while (q.length) {
      const z = q.shift();
      if (z === 'OpenSea' && z !== from) continue;
      for (const n of seaAdj[z] || []) {
        const c = best[z].cost + ((z === 'Approach' && n === 'OpenSea') ? 2 : 1);
        if (c > left) continue;
        if (best[n] && best[n].cost <= c) continue;
        best[n] = { cost: c, path: [...best[z].path, n] }; q.push(n);
      }
    }
    delete best[from];
    return best;
  }
  const rescueRoom = b => Math.max(0, 12 - cmdSections(b) - b.pax);
  function campPath(b) { return { Approach: 'A', A: 'B', B: 'C' }[b.zone]; }
  function campActions(b, left) {
    if (b.rammed) return [];
    const acts = [];
    if (b.zone === 'C') acts.push({ key: 'ram', label: '南側ケーソン111に体当たり（1 MF）', cost: 1 });
    else {
      let z = b.zone, cost = 0;
      while (campPath({ zone: z }) && cost < left) {
        z = campPath({ zone: z }); cost++;
        acts.push({ key: 'move:' + z, label: `${ZONE_NAME[z]}へ移動（${cost} MF）`, cost });
      }
    }
    return acts;
  }
  async function doAction(b, key) {
    const [k, arg] = key.split(':');
    if (k === 'done') { b.moveDone = true; return; }
    if (k === 'flee') return retreat(b);
    if (k === 'move') {
      let path;
      if (b.isCamp) { path = []; let z = b.zone; while (z !== arg && campPath({ zone: z })) { z = campPath({ zone: z }); path.push(z); } }
      else path = seaReach(b.zone, mfLeft(b))[arg].path;
      const cost = b.isCamp ? path.length : seaReach(b.zone, mfLeft(b))[arg].cost;
      b.mfUsed += cost; log(`${boatName(b)}：${[b.zone, ...path].map(z => ZONE_NAME[z]).join(' → ')}`);
      if (path.some(z => SEA.includes(z))) b.leftStart = true;
      b.zone = arg; if (arg === 'OpenSea') b.moveDone = true;
      return;
    }
    if (k === 'leave') { b.mfUsed += 1; log(`${boatName(b)}：上陸エリア${b.la}を離れる`); b.la = null; return; }
    if (k === 'la') { b.mfUsed += 1; b.la = arg; log(`${boatName(b)}：上陸エリア${arg}に入る`); return; }
    if (k === 'forced') {
      b.mfUsed = boatMF(b); const r = await roll(`${boatName(b)}：${arg}への強行上陸（dr 2以下で成功）`);
      if (r <= 2) { b.la = arg; log(`${boatName(b)}：${arg}への強行上陸 dr ${r} 成功`, 'good'); }
      else log(`${boatName(b)}：${arg}への強行上陸 dr ${r} 失敗`);
      b.moveDone = true; return;
    }
    if (k === 'ram') {
      b.mfUsed += 1; b.rammed = true; b.rammedTurn = S.turn; b.la = '111'; b.rammedMF = b.speedLoss > 0 ? 1 : 2; b.moveDone = true;
      log(`キャンベルタウンが南側ケーソン111に体当たり（体当たり時の速度 ${b.rammedMF}）`, 'good');
      return;
    }
    if (k === 'torp') {
      b.mfUsed += 1; b.torpUsed = true; b.torp = 0; b.moveDone = true;
      const target = arg === '300' ? 'シュペルブレッヒャー137' : `閘門${arg}`;
      const direction = `${boatName(b)}（${ZONE_NAME[b.zone]}） → ${target}`;
      if (b.type === 'MTB') {
        S.delayedTorp.push(arg); (S.delayedTorpBy ||= []).push(b.sel); log(`${direction}　遅動魚雷を発射（ゲーム終了時に解決）`);
        await showFire([{ boat: b }], { area: arg }, `${direction}　遅動魚雷を発射`);
        return;
      }
      const a = (S.area[arg] ||= {}); const r = await roll(`${direction}　魚雷攻撃（dr${a.damaged ? '−1' : ''}が2以下で破壊、4以下で損傷）`); const f = r - (a.damaged ? 1 : 0);
      const res = f <= 2 ? '破壊' : f <= 4 ? '損傷' : '効果なし';
      log(`${direction}　魚雷攻撃 dr ${r}${a.damaged ? '−1' : ''}＝${f} ${res}`, res === '効果なし' ? '' : 'good');
      if (res === '破壊') destroyTarget(arg); else if (res === '損傷') a.damaged = true;
      if (res === '破壊') feat('b:' + b.sel, 'destroy', { area: arg, vp: vpOf(arg), how: '魚雷' }); else if (res === '損傷') feat('b:' + b.sel, 'damage', { area: arg, how: '魚雷' });
      await showFire([{ boat: b }], { area: arg }, `${direction}　魚雷攻撃・${res}`);
      return;
    }
    if (k === 'rescue') {
      const o = S.boats.find(x => x.sel === arg); b.mfUsed += 1;
      let room = rescueRoom(b), moved = 0;
      const take = n => { const t = Math.min(n, room); room -= t; moved += t; return t; };
      const hurt = o.sinking || o.dead || (o.isCamp && o.rammed);
      let t = hurt ? take(o.crew) : 0; o.crew -= t; if (o.isCamp && o.rammed && o.crew <= 0) o.abandoned = true;
      t = take(o.pax); o.pax -= t;
      if (!(o.isCamp && !o.rammed)) for (const n of unlanded(o)) { const c = S.cmds[n]; const tt = take(c.strength); if (tt) { c.strength -= tt; if (c.strength <= 0) c.removed = true; } }
      b.pax += moved;
      log(`${boatName(b)}が${boatName(o)}から${moved}区画を救助（救助者${b.pax}）`, 'good');
      return;
    }
  }
  // ===== 上陸までの自動進行 =====
  // 上陸エリアに接する海上ゾーン（336→B、366→C、111→C）
  const laZone = id => SEA.find(z => coastalCircles(z).includes(id)) || null;
  // 艇に乗っている班の予定上陸エリア（全班同じ前提。違えば最初の班）
  const plannedLA = b => { const n = unlanded(b)[0]; return n ? (b.isCamp ? '111' : S.cmds[n].landing) : null; };
  // コマンド部隊を乗せた艇を、予定上陸エリアのゾーンへ進め、MFが残れば上陸エリアに入れる。
  // 戻り値は地図に描く矢印と、確認画面の文。動かなければ null。
  // ===== 魚雷の推奨（8.4） =====
  // 撃てる艇：魚雷が残っている TML と MTB 74。推奨：コマンド部隊を乗せていない TML は300（Aの船、壊すと砲300A・300Bも消える）、
  // コマンド部隊を乗せている TML は上陸先366の隣の閘門212、MTB 74（閘門のみ）は313。目標が消えていれば残りから近いもの。
  // 開始画面の初期値：Irwin→シュペルブレッヒャー137、Boyd→閘門313、MTB 74→閘門313（遅動）、班を乗せたTML2隻→閘門212
  const TORP_DEFAULT = { Irwin: '300', Boyd: '313', Wynn: '313', Fenton: '212', Rodier: '212' };
  const TORP_NAME = id => id === '300' ? 'シュペルブレッヒャー137（Aの船）' : `閘門${id}（ドックの門）`;
  function torpPlan(b) {
    if (b.removed || !b.torp || b.torpUsed || !['TML', 'MTB'].includes(b.type)) return null;
    const ok = id => !areaGone(id) && !(S.area[id] || {}).destroyed && (b.type !== 'MTB' || LOCKS.includes(id));
    const base = b.type === 'MTB' ? ['313', '212'] : b.commandos.length ? ['212', '300', '313'] : ['300', '212', '313'];
    const mine = S.opts.torpTargets && S.opts.torpTargets[b.sel];
    const pref = mine ? [mine, ...base.filter(x => x !== mine)] : base; // 開始時に決めた目標が最優先
    const cand = pref.filter(ok);
    if (!cand.length) return null;
    const dist = id => { const z = TORP_TARGETS[id]; if (b.zone === z) return 0; const r = seaReach(b.zone, 99)[z]; return r ? r.cost : 99; };
    const id = cand.find(x => dist(x) < 99) || cand[0];
    const z = TORP_TARGETS[id], d = dist(id) + (b.la ? 1 : 0); // 上陸エリアにいれば離れるのに1 MF
    const now = boatActions(b).find(a => a.key === 'torp:' + id) || null;
    const hold = !now && b.type === 'TML' && unlanded(b).length > 0; // まだ班を乗せている：先に上陸させる
    return { id, zone: z, name: TORP_NAME(id), now, moveCost: d, hold, damaged: !!(S.area[id] || {}).damaged };
  }
  // 予定上陸エリアに入るまでに要るMF（上陸エリアにいれば0、行けなければ null）
  const laCost = b => {
    const la = plannedLA(b), z = la && laZone(la); if (!z) return null;
    if (b.la) return 0;
    const r = b.zone === z ? { cost: 0 } : seaReach(b.zone, 99)[z];
    return r ? r.cost + 1 : null;
  };
  async function autoAdvance(b) {
    if (b.isCamp || b.removed || b.la || b.moveDone || b.retreating || mfLeft(b) <= 0) return null;
    const la = plannedLA(b); const goal = la && laZone(la);
    if (!goal || !['Approach', 'NearApproach', ...SEA].includes(b.zone)) return null;
    const startZone = b.zone, steps = [];
    if (b.zone !== goal) {
      const route = seaReach(b.zone, 99)[goal]; if (!route) return null;
      let dest = null;
      for (const z of route.path) { const r = seaReach(b.zone, mfLeft(b))[z]; if (r) dest = z; else break; }
      if (!dest) return null;
      await doAction(b, 'move:' + dest); steps.push(ZONE_NAME[dest]);
    }
    if (b.zone === goal && boatActions(b).some(a => a.key === 'la:' + la)) { await doAction(b, 'la:' + la); steps.push(`上陸${la}`); }
    if (!steps.length) return null;
    return {
      from: [{ zone: startZone }], to: b.la ? { area: b.la } : { zone: b.zone },
      label: `${boatName(b)}：${ZONE_NAME[startZone]} → ${steps.join(' → ')}${b.la ? '' : `（MF切れ。上陸${la}はゾーン${goal}から）`}`,
    };
  }

  // 作戦の記入で「撤退」にした艇が、役目（班の上陸・魚雷）を終えたか
  const planFleeDue = b => b.after === 'flee' && !b.isCamp && !b.removed && !b.retreating && unlanded(b).length === 0 && !torpPlan(b);
  // 作戦で「〇に残る」にした艇が、役目を終えて、まだそのゾーンにいないか（同じゾーンの上陸エリアにいるなら、そのまま）
  const planStayDue = b => b.after === 'stay' && b.stayZone && !b.isCamp && !b.removed && !b.retreating && !b.moveDone && mfLeft(b) > 0
    && unlanded(b).length === 0 && !torpPlan(b) && b.zone !== b.stayZone;
  // 残るゾーンへ、行けるところまで進む（着いたらそこで止まる。あとは手で動かせる）
  async function stayMove(b) {
    const start = b.la ? { area: b.la } : { zone: b.zone }, startName = b.la ? `上陸地点${b.la}` : ZONE_NAME[b.zone], steps = [];
    if (b.la) { await doAction(b, 'leave'); steps.push(ZONE_NAME[b.zone]); }
    const route = b.zone === b.stayZone ? null : seaReach(b.zone, 99)[b.stayZone];
    if (route && mfLeft(b) > 0) {
      let dest = null;
      for (const z of route.path) { if (seaReach(b.zone, mfLeft(b))[z]) dest = z; else break; }
      if (dest) { await doAction(b, 'move:' + dest); steps.push(ZONE_NAME[dest]); }
    }
    if (!steps.length) return null;
    return { kind: 'move', from: [start], to: { zone: b.zone },
      label: `${boatName(b)}：${startName} → ${steps.join(' → ')}${b.zone === b.stayZone ? `（${ZONE_NAME[b.stayZone]}に残る）` : `（${ZONE_NAME[b.stayZone]}へ向かう途中）`}` };
  }
  // 外洋へ撤退：上陸エリアにいれば離れ、外洋へ向けて行けるところまで進む。以後のターンも自動で続ける
  async function retreat(b) {
    if (b.isCamp || b.removed || b.moveDone || mfLeft(b) <= 0 || ['OpenSea', 'England'].includes(b.zone)) return null;
    b.retreating = true;
    const start = b.la ? { area: b.la } : { zone: b.zone }, startName = b.la ? `上陸地点${b.la}` : ZONE_NAME[b.zone], steps = [];
    if (b.la) { await doAction(b, 'leave'); steps.push(ZONE_NAME[b.zone]); }
    const route = seaReach(b.zone, 99).OpenSea;
    if (route && mfLeft(b) > 0) {
      let dest = null;
      for (const z of route.path) { if (seaReach(b.zone, mfLeft(b))[z]) dest = z; else break; }
      if (dest) { await doAction(b, 'move:' + dest); steps.push(ZONE_NAME[dest]); }
    }
    b.moveDone = true;
    if (!steps.length) return null;
    return { kind: 'move', from: [start], to: { zone: b.zone },
      label: `${boatName(b)}：撤退 ${startName} → ${steps.join(' → ')}${b.zone === 'OpenSea' ? '（次のターンに外洋遭遇判定、無事ならイギリスへ）' : '（MF切れ。次のターンも自動で外洋へ）'}` };
  }

  async function shipWithdrawal() {
    if (S.turn < 9) return;
    const r = await roll('艦船の撤退dr', 'dr', 'ger'); const group = SHIP_GROUPS[String(r)];
    if (!group) return;
    if (group.some(id => { const a = S.area[id] || {}; return a.withdrawn || a.sunk || a.damaged || a.destroyed; })) { log(`艦船撤退dr ${r}：該当の艦船はすでに撤退・沈没・損傷しているので撤退なし`); return; }
    for (const id of group) (S.area[id] ||= {}).withdrawn = true;
    log(`艦船撤退dr ${r}：${group.join('・')}がUボート掩体壕へ撤退`);
    if (window.ROSN_LAND) window.ROSN_LAND.onShipWithdraw(group);
  }
  async function startMovement() {
    for (const g of Object.values(S.guns)) g.fired = false;
    for (const b of S.boats) { b.mfUsed = 0; b.moveDone = false; }
    await shipWithdrawal();
  }
  function endMovement() {
    for (const b of S.boats) {
      if (b.removed) continue;
      if (b.sinking) {
        const lost = b.crew + b.pax + cmdSections(b);
        for (const n of unlanded(b)) { S.cmds[n].strength = 0; S.cmds[n].removed = true; }
        log(`${boatName(b)}が沈没${lost ? `（救助されなかった${lost}区画を失う）` : ''}`, 'bad');
        b.crew = 0; b.pax = 0; removeBoat(b, 'sunk');
      }
      b.mfLost = 0; b.lossMarker = null;
    }
    for (const l of Object.values(S.lights)) if (l.beam && l.beam.trapped) { const b = S.boats.find(x => x.sel === l.beam.trapped); if (b && !l.zones.includes(b.zone)) l.beam.trapped = null; }
  }
  function destroyTarget(id) {
    const a = (S.area[id] ||= {}); if (a.destroyed) return;
    a.destroyed = true; const vp = (M.areas[id] && M.areas[id].vp) || 0; S.vp += vp;
    if (id === '300') for (const g of ['300A', '300B']) S.guns[g].status = 'destroyed';
    log(`${id === '300' ? 'シュペルブレッヒャー137' : 'エリア' + id}を破壊：${vp}勝利点`, 'good');
    if (window.ROSN_LAND) window.ROSN_LAND.onAreaGone(id);
  }

  // ===== 乗船・下船 =====
  function landingOptions() {
    const list = [];
    for (const b of S.boats) {
      if (b.removed || !b.la) continue;
      for (const n of unlanded(b)) {
        const c = S.cmds[n];
        if (b.isCamp ? b.la === '111' : (c.landing === b.la || S.turn >= 4)) list.push({ b, c });
      }
    }
    return list;
  }
  function landCommando(b, c) {
    c.landed = true; c.area = b.la; c.landedThisTurn = S.turn; if (!c.landedAt) c.landedAt = b.la; /* 撤退の戻り先 */ if (S.landedTurn === null) S.landedTurn = S.turn;
    log(`${c.name}班が${b.la}に上陸（戦力${c.strength}）`, 'good');
  }

  // ===== 自沈・終了 =====
  function canScuttle() { const c = S.boats.find(b => b.isCamp); return c && c.rammed && !c.scuttled && c.crew > 0 && S.turn > c.rammedTurn; }
  function scuttle() { const c = S.boats.find(b => b.isCamp); c.scuttled = true; c.guns = 0; log('キャンベルタウンを自沈させた', 'good'); }
  function britishLeft() {
    return S.boats.some(b => !b.removed && !(b.isCamp && b.rammed)) || landedCmds().length > 0 ||
      Object.values(S.cmds).some(c => !c.landed && !c.removed && !c.embarked && S.boats.some(b => !b.removed && b.commandos.includes(c.name)));
  }
  async function finalResolution() {
    for (const [k, id] of S.delayedTorp.entries()) {
      const by = 'b:' + ((S.delayedTorpBy || [])[k] || '');
      const a = (S.area[id] ||= {}); const r = await roll(`遅動魚雷 → 閘門${id}（dr${a.damaged ? '−1' : ''}が2以下で破壊、4以下で損傷）`); const f = r - (a.damaged ? 1 : 0);
      const res = f <= 2 ? '破壊' : f <= 4 ? '損傷' : '効果なし';
      log(`遅動魚雷 → 閘門${id}：dr ${r}＝${f} ${res}`, res === '効果なし' ? '' : 'good');
      if (res === '破壊') destroyTarget(id); else if (res === '損傷') a.damaged = true;
      if (res === '破壊') feat(by, 'destroy', { area: id, vp: vpOf(id), how: '遅動魚雷' }); else if (res === '損傷') feat(by, 'damage', { area: id, how: '遅動魚雷' });
    }
    const c = S.boats.find(b => b.isCamp);
    if (c && c.rammed && !(S.area['111'] || {}).destroyed) {
      let drm = c.scuttled ? -2 : -1; if (c.rammedMF === 1) drm += 1;
      const a = (S.area['111'] ||= {}); if (a.damaged) drm -= 1;
      const r = await roll(`キャンベルタウンの爆発 → 南側ケーソン111（dr${drm >= 0 ? '+' : ''}${drm}が3以下で破壊、4で損傷）`); const f = r + drm; const res = f <= 3 ? '破壊' : f === 4 ? '損傷' : '効果なし';
      log(`キャンベルタウンの爆発 → 南側ケーソン111：dr ${r}${drm >= 0 ? '+' : ''}${drm}＝${f} ${res}`, res === '効果なし' ? 'bad' : 'good');
      if (res === '破壊') destroyTarget('111'); else if (res === '損傷') a.damaged = true;
      if (res === '破壊') feat('b:' + c.sel, 'destroy', { area: '111', vp: vpOf('111'), how: '爆発' }); else if (res === '損傷') feat('b:' + c.sel, 'damage', { area: '111', how: '爆発' });
    }
    let dmg = 0;
    for (const [id, a] of Object.entries(S.area)) if (a.damaged && !a.destroyed) dmg += Math.floor(((M.areas[id] && M.areas[id].vp) || 0) / 2);
    const total = S.vp + dmg + S.survivorVP;
    log(`勝利点：破壊${S.vp}＋損傷${dmg}＋生存者${S.survivorVP.toFixed(1)}＝${total.toFixed(1)}（70以上で勝利、史実は53）`, total >= 70 ? 'good' : 'bad');
    S.over = true; S.finalVP = total;
    return total;
  }

  window.ROSN = {
    newGame, state, dr, DR, triad, roll, log, feat, ZONE_NAME, boatName, boatMF, mfLeft, flotillaGuns, flotillaDRM, turnName, unlanded, cmdSections,
    restoration, illumination, harborDefense, coveringFire, docksideFire, startMovement, endMovement, boatActions, doAction,
    landingOptions, landCommando, autoAdvance, planFleeDue, planStayDue, stayMove, SHIP_AREAS, TORP_DEFAULT, TORP_TARGETS, LOCKS, retreat, laZone, plannedLA, laCost, torpPlan, TORP_NAME, destroyTarget, cmdLoss, adj, fireAdjacent, selDist, landZoneOf, beamFor, lightsAll: () => S.lights, canScuttle, scuttle, britishLeft, finalResolution, lightOK, areaGone,
    setUI: u => { UI = u; },
  };
})();
