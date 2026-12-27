// bulge_valor.js — MIT版 AI（VALOR エンジンの ai_ssbulge.py を、このゲームのルールの処理の上で動くように移したもの）
// 数字は訓練の結果（VALOR版/games/cmj46-ssbulge/playbook/champion.json, train_run4 第11世代）。
// ルールの判定（移動できる所・戦闘・退却・登場hex）は、すべてこのゲーム（bulge.html）の関数を使う。
const VALOR_THETA = {
  city: 6.0, pull: 0.6, exit: 4.0, exit_pull: 0.25, exit_turn: 4.0, depot: 2.0,
  kill: 1.0, loss: 1.0, flip: 0.3, risk: 0.5, pass_line: 0.05, advance: 0.0,
  al_city: 5.0, al_screen: 0.5, al_kill: 1.0, al_loss: 1.0, al_risk: 0.6, al_pass_line: 0.05,
  al_nw: 0.4, al_british: 3.0
};
const VALOR_LOSS = { DE: 1.0, EX: 0.5, DD: 0.4, DR: 0.15, NE: 0.0, AR: 0.0 };
const VALOR_FOREST = { DE: 'EX', EX: 'DD', DD: 'DR', DR: 'NE', NE: 'AR', AR: 'AR' };
const VALOR_DEPOT = '1304';

function vth(key, side) {
  if (side === 'allied' && VALOR_THETA['al_' + key] !== undefined) return VALOR_THETA['al_' + key];
  return VALOR_THETA[key];
}
// G.valor：true なら両軍、'german' / 'allied' ならその軍だけ MIT版
function valorOn(side) { return typeof lookupCRT === 'function' && (G.valor === true || G.valor === side); }
function valorBritTurn() { return VALOR_THETA.al_british < 3.5 ? 3 : 4; }
function vOnMap(u) { return !u.eliminated && !u.exited && u.hexId && u.hexId !== 'exited'; }
function vSv(us) { return us.reduce((s, u) => s + u.atk + u.def, 0); }
function vCities() { return Object.keys(FACILITY_MAP || {}).filter(h => FACILITY_MAP[h] === 'c'); }
function vCrt(diff, die, forest) { let r = lookupCRT(diff, die); if (forest) r = VALOR_FOREST[r] || r; return r; }

// 一つの決定のための下ごしらえ（占有・都市・相手の打撃力）
function valorCtx(side) {
  const en = side === 'german' ? 'allied' : 'german';
  const cities = vCities();
  const gerAt = h => getUnitsAt(h).some(u => u.side === 'german');
  const cx = { side, en, turn: G.turn, cities,
    free: cities.filter(c => !gerAt(c)), nw: getNWExitHexes(), threat: {} };
  const ens = G.units.filter(u => u.side === en && vOnMap(u) && !u.flipped);
  cx.threatAt = h => {
    if (cx.threat[h] !== undefined) return cx.threat[h];
    let b = 0; for (const u of ens) if (hexDist(u.hexId, h) <= 4) b = Math.max(b, u.atk);
    return (cx.threat[h] = b);
  };
  return cx;
}

// 動く部隊を仮に置いて、fn を調べる（終われば元へ戻す）
function vWith(units, h, fn) {
  const keep = units.map(u => ({ u, h: u.hexId, inG: G.units.includes(u) }));
  for (const u of units) { u.hexId = h; if (!G.units.includes(u)) G.units.push(u); }
  try { return fn(); } finally {
    for (const k of keep) { k.u.hexId = k.h; if (!k.inG) G.units = G.units.filter(x => x !== k.u); }
  }
}

function vPLoss(diff, sup, forest) {
  let s = 0; for (let d = 1; d <= 6; d++) s += VALOR_LOSS[vCrt(diff, d + sup, forest)]; return s / 6;
}

// その hex に立った時の値打ち（戦闘なし）
function valorPos(cx, units, h) {
  const side = cx.side; let v = 0;
  if (side === 'german') {
    if (cx.cities.includes(h)) v += vth('city', side);
    if (cx.free.length) v -= vth('pull', side) * Math.min(...cx.free.map(c => hexDist(h, c)));
    if (units.every(isMechanized) && cx.turn >= vth('exit_turn', side) && cx.nw.length)
      v -= vth('exit_pull', side) * Math.min(...cx.nw.map(n => hexDist(h, n)));
    if (h === VALOR_DEPOT) v += vth('depot', side);
  } else {
    const ger = G.units.filter(u => u.side === 'german' && vOnMap(u));
    if (cx.cities.includes(h)) {
      const thr = ger.length ? Math.min(...ger.map(u => hexDist(h, u.hexId))) : 40;
      const others = getUnitsAt(h).filter(x => x.side === 'allied' && !units.includes(x));
      if (!others.length) v += vth('city', side) * (thr <= 6 ? 1.0 : 0.4);
    }
    if (ger.length) v -= vth('screen', side) * Math.min(...ger.map(u => hexDist(h, u.hexId))) * 0.5;
    if (cx.nw.length) v -= vth('nw', side) * Math.min(...cx.nw.map(n => hexDist(h, n))) * 0.5;
  }
  // 次に相手に打たれる見込み（行動のあと裏になるので、守りは def）
  const dp = units.reduce((s, u) => s + u.def, 0), att = cx.threatAt(h);
  if (att > 0) v -= vth('risk', side) * vPLoss(att - dp, 1, TERRAIN_MAP[h] === 'f') * vSv(units);
  return v;
}

// 攻撃の見込み（このゲームの戦闘の計算：攻撃力・防御力・戦闘支援・森）
function valorAttack(cx, units, end, tgt) {
  const side = cx.side;
  return vWith(units, end, () => {
    const defs = getUnitsAt(tgt).filter(u => u.side !== side);
    const atkP = units.reduce((s, u) => s + (u.flipped ? u.def : u.atk), 0);
    const defP = defs.reduce((s, u) => s + (u.flipped ? u.def : u.atk), 0);
    const diff = atkP - defP;
    let sup = 0;
    if (!(FACILITY_MAP && FACILITY_MAP[tgt] === 'c'))
      for (const n of getNeighborIds(tgt)) sup += getUnitsAt(n).filter(u => u.side === side && !units.includes(u)).length;
    const forest = TERRAIN_MAP[tgt] === 'f';
    const dv = vSv(defs), av = vSv(units);
    const trapped = defs.every(d => getRetreatHexes(d).length === 0);
    const trappedAtt = units.every(u => getRetreatHexes(u).length === 0);
    const kill = vth('kill', side), loss = vth('loss', side);
    const cityGain = side === 'german' && FACILITY_MAP && FACILITY_MAP[tgt] === 'c' ? vth('city', side) : 0;
    let ev = 0;
    for (let d = 1; d <= 6; d++) {
      const r = vCrt(diff, d + sup, forest);
      if (r === 'DE') ev += kill * dv + cityGain;
      else if (r === 'EX') {
        const lost = units.length === 2 ? Math.min(...units.map(u => vSv([u]))) : av;
        ev += kill * dv - loss * lost + (units.length === 2 ? cityGain : 0);
      } else if (r === 'DR' || r === 'DD') {
        ev += (trapped ? kill * dv : (r === 'DD' ? vth('flip', side) * defs.length : 0) + 0.15 * dv) + cityGain * 0.8;
      } else if (r === 'AR') ev -= loss * av * (trappedAtt ? 1.0 : 0.15);
    }
    return ev / 6;
  });
}

// 動かせるもの：盤上の部隊（機械化師団は2部隊いっしょ）と、待機中の増援（登場hexごと）
function valorGroups(cx) {
  const side = cx.side, out = [], seen = new Set();
  for (const u of G.units) {
    if (u.side !== side || seen.has(u.id) || !vOnMap(u) || u.acted || u.flipped) continue;
    const pair = isStacked(u) ? G.units.find(p => p.id === u.mechPair && !p.acted && !p.flipped && p.hexId === u.hexId) : null;
    out.push({ units: pair ? [u, pair] : [u], start: u.hexId, entry: false });
    seen.add(u.id); if (pair) seen.add(pair.id);
  }
  const res = (G.reserves[side] || []).filter(u => !seen.has(u.id));
  let uk = [];
  for (const u of res) {
    if (seen.has(u.id)) continue;
    const pair = u.mechPair ? res.find(p => p.id === u.mechPair) : null;
    seen.add(u.id); if (pair) seen.add(pair.id);
    for (const eh of getValidEntryHexes(u)) {
      const g = { units: pair ? [u, pair] : [u], start: eh, entry: true };
      out.push(g); if (u.nation === 'uk') uk.push(g);
    }
  }
  // 英軍は、出られるうちはそれを先に（7.2）
  if (side === 'allied' && uk.length) return uk;
  return out;
}

function valorBest(side) {
  const cx = valorCtx(side);
  let best = null, bestV = null;
  for (const g of valorGroups(cx)) {
    const lead = g.units[0];
    const here = g.entry ? -1.0 : valorPos(cx, g.units, g.start);
    const reach = vWith(g.units, g.start, () => {
      const r = calcReachable(lead); r.set(g.start, { cost: 0, path: [] }); return r;
    });
    for (const [end, info] of reach) {
      const adj = vWith(g.units, end, () => getNeighborIds(end).filter(n => getUnitsAt(n).some(x => x.side !== side)));
      if (adj.length) {
        for (const tgt of adj) {
          const v = valorAttack(cx, g.units, end, tgt) + vWith(g.units, end, () => valorPos(cx, g.units, end)) * 0.5 - here;
          if (bestV === null || v > bestV) { bestV = v; best = { g, end, path: info.path, attack: tgt }; }
        }
      } else {
        const v = vWith(g.units, end, () => valorPos(cx, g.units, end)) - here;
        if (v > (bestV !== null ? bestV : -1e9)) { bestV = v; best = { g, end, path: info.path, attack: null }; }
      }
    }
    // NW突破（機械化・NW hex にいる・exit_turn 以降）
    if (side === 'german' && !g.entry && g.units.every(isMechanized) && cx.nw.includes(g.start) && G.turn >= vth('exit_turn', side)) {
      const v = vth('exit', side) * g.units.length - here;
      if (bestV === null || v > bestV) { bestV = v; best = { g, exit: true }; }
    }
  }
  return { best, v: bestV };
}

// 作戦フェーズの1手（aiDoMovement の代わり）
function valorMove() {
  const side = G.activeSide;
  const { best, v } = valorBest(side);
  const forced = best && best.g && best.g.entry && best.g.units[0].nation === 'uk';
  if (!best || v === null || (v <= vth('pass_line', side) && !forced)) { addLog('move', `[MIT版] パス`); passPhase(); return; }
  const units = best.g.units;
  if (best.exit) {
    for (const u of units) { addLog('turn', `[MIT版] ${u.name} NW突破`); exitUnitNW(u.id); }
    switchSide(); return;
  }
  if (best.g.entry) {
    for (const u of units) {
      u.hexId = best.g.start;
      G.reserves[side] = G.reserves[side].filter(r => r.id !== u.id);
      if (!G.units.includes(u)) G.units.push(u);
      addLog('turn', `[MIT版] 増援登場: ${u.name} → ${dispHex(best.g.start)}`);
    }
  }
  const from = units[0].hexId;
  for (const u of units) {
    u.movePath = [from, ...best.path];
    u.hexId = best.end; u.acted = true;
  }
  addLog('move', `[MIT版] ${units.map(u => u.name).join('+')}: ${best.path.length ? [from, ...best.path].map(h => dispHex(h)).join('→') : dispHex(best.end) + '（その場）'}`);
  panToHex(best.end);
  if (best.attack) {
    for (const u of units) u.mustAttack = true;
    G._valorAtk = { defHex: best.attack, attackers: units.map(u => u.id) };
    G.opPhase = 'attack'; resetCombat();
    addLog('turn', `━ [MIT版] ${units[0].name} 攻撃 ━`);
    updateRightPanel(); draw(); scheduleAI(600);
  } else {
    for (const u of units) { u.flipped = true; expireMovePath(u); }
    switchSide();
  }
}

// 攻撃（aiDoAttack の代わり）：選んだ目標を、動いた部隊で攻める
function valorDoAttack() {
  const side = G.activeSide, a = G._valorAtk; G._valorAtk = null;
  const defenders = a ? getUnitsAt(a.defHex).filter(u => u.side !== side) : [];
  const attackers = a ? a.attackers.filter(id => { const u = G.units.find(x => x.id === id); return u && !u.eliminated && !u.exited; }) : [];
  if (!a || !defenders.length || !attackers.length) {
    G.units.filter(u => u.side === side).forEach(u => { delete u.mustAttack; });
    G.units.filter(u => u.side === side && u.acted && !u.flipped).forEach(u => { u.flipped = true; expireMovePath(u); });
    switchSide(); return;
  }
  for (const id of attackers) { const u = G.units.find(x => x.id === id); if (u) u._aiAttacked = true; }
  resetCombat();
  G.combat.defHex = a.defHex; G.combat.defenders = defenders; G.combat.attackers = attackers;
  G.attackTargets = new Set([a.defHex]);
  addLog('combat', `[MIT版] ${attackers.map(id => G.units.find(x => x.id === id).name).join(', ')} → ${defenders.map(u => u.name).join(', ')} (${dispHex(a.defHex)}) を攻撃`);
  panToHex(a.defHex); updateRightPanel();
  setTimeout(() => { executeCombat(); }, 2000);
}

// 退却：退けるhexのうち、値打ちのいちばん高い所
function valorRetreat() {
  const ru = G.combat.retreatingUnits[0];
  const unit = ru ? G.units.find(u => u.id === ru) : null;
  if (!unit) { if (ru) G.combat.retreatingUnits.shift(); else checkAdvance(); scheduleAI(300); return; }
  const hs = getRetreatHexes(unit);
  if (hs.length) {
    const cx = valorCtx(unit.side);
    let bh = hs[0], bv = -Infinity;
    for (const h of hs) { const v = vWith([unit], h, () => valorPos(cx, [unit], h)); if (v > bv) { bv = v; bh = h; } }
    unit.hexId = bh; addLog('combat', `[MIT版] ${unit.name} → ${dispHex(bh)} に退却`);
  } else { eliminateUnit(unit); addLog('combat', `[MIT版] ${unit.name}: 退却先なし → 除去`); }
  G.combat.retreatingUnits.shift();
  if (G.combat.retreatingUnits.length === 0) checkAdvance();
  updateRightPanel(); draw(); scheduleAI(1500);
}

// 戦闘後前進：前進した方が値打ちが上なら前進（advance 以上）
function valorAdvance() {
  if (G.combat.advanceEligible.length === 0) { finishCombat(); scheduleAI(500); return; }
  const defHex = G.combat.defHex;
  let cands = G.combat.advanceEligible.map(id => G.units.find(u => u.id === id)).filter(Boolean);
  if (TERRAIN_MAP[defHex] === 'f') cands = cands.filter(u => !isMechanized(u) || hasRoadBetween(u.hexId, defHex));
  let go = false;
  if (cands.length && defHex) {
    const cx = valorCtx(G.activeSide);
    const cur = cands[0].hexId;
    const gain = vWith(cands, defHex, () => valorPos(cx, cands, defHex)) - valorPos(cx, cands, cur);
    go = gain >= vth('advance', G.activeSide);
  }
  if (go) for (const u of cands) { u.hexId = defHex; addLog('combat', `[MIT版] ${u.name} → ${dispHex(defHex)} に前進`); }
  else addLog('combat', `[MIT版] 前進しない`);
  G.combat.advanceEligible = [];
  finishCombat(); updateRightPanel(); draw(); scheduleAI(500);
}
