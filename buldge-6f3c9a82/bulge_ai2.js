// ============================================================
//  bulge_ai2.js — バルジの戦い 新しい AI（先読み＋局面の評価。2026-12-05）
//  ユーザーの指示: 連合軍 AI を人間と遊べるくらい強くする。これまでの決まりごと（ドクトリン）は削ってよい
//
//  しくみ
//   - ゲームのルール（移動・ZOC・スタック・戦闘結果表・退却・前進）を速く計算できる形に写した「盤面」を持つ
//   - 手番では「1ユニットを動かして（隣接すれば）攻撃する」「増援を登場させる」「パス」の候補をすべて試し、
//     さいころの出方ごとの結果を確率で重み付けして、局面の評価がいちばんよくなる手を選ぶ
//   - 局面の評価は「勝利得点・戦力・ドイツ軍の都市や突破地点への近さ・各ユニットの危なさ」などの重み付きの和
//     重み（AI2_WEIGHTS）は AI 同士を何千局も戦わせて調整したもの
//  ブラウザ（bulge.html）と、画面なしで回す道具（node）の両方で使う
// ============================================================
'use strict';

// 局面の評価の重み（連合軍から見た点数。ドイツ軍はこれを小さくする手を選ぶ）
var AI2_WEIGHTS = {
  vp: 10,          // 今の勝利得点の差（連合 − ドイツ）
  mat: 0.8,        // 戦力の差（攻撃力＋防御力の合計）
  flipA: -0.6,     // 裏になっている連合軍ユニット
  flipG: 0.9,      // 裏になっているドイツ軍ユニット
  cityThreat: -8,  // ドイツ軍が届きそうな連合の都市（近いほど大きい）
  exitThreat: -6, 
  advG: -0.6,      // ドイツ軍の各ユニットの、都市や突破地点への近さ（攻撃力で重み付け）
  // ドイツ軍機械化部隊の北西突破地点への近さ
  dangerA: -4,     // 連合軍ユニットが次に攻撃されて失いそうな量
  dangerG: 3,      // ドイツ軍ユニットが次に攻撃されて失いそうな量
  readyA: 0,       // まだ動ける連合軍ユニット
  readyG: 0,       // まだ動けるドイツ軍ユニット
  pass: 0,         // パスそのものの点（相手に先に動かせる価値）
  british: 4,      // 英軍を投入するターン（このターン以降で投入）
};

// 勝利条件: cities に数を入れると「ドイツ軍が勝利得点の都市をその数だけ同時に持ったらドイツ軍の勝ち」（ユーザーの案 2026-12-05）
// null なら今のゲームどおり勝利得点を比べる
var AI2_VICTORY = { cities: 2 };

var AI2 = (function () {
  // ---------- 地図（ゲームのデータから一度だけ作る）
  let M = null;
  function buildMap() {
    if (M) return M;
    const ids = Object.keys(TERRAIN_MAP).filter(h => TERRAIN_MAP[h] && TERRAIN_MAP[h] !== 'x').sort();
    const idx = {};
    ids.forEach((h, i) => { idx[h] = i; });
    const n = ids.length;
    const nb = ids.map(h => getNeighborIds(h).filter(x => idx[x] !== undefined).map(x => idx[x]));
    const forest = ids.map(h => TERRAIN_MAP[h] === 'f');
    const city = ids.map(h => FACILITY_MAP && FACILITY_MAP[h] === 'c');
    const tag = ids.map(h => (typeof TAG_MAP !== 'undefined' && TAG_MAP[h]) || '');
    // 移動コスト: クラス 0=独歩兵 1=独機械化 2=連歩兵 3=連機械化。Infinity は入れない
    const savedDbg = window.dbg; window.dbg = function () {};
    const cost = [0, 1, 2, 3].map(cls => {
      const unit = { side: cls < 2 ? 'german' : 'allied', type: cls % 2 ? 'panzer' : 'infantry', name: '' };
      return ids.map((h, i) => nb[i].map(j => {
        if (cls % 2 && (forest[i] || forest[j]) && !hasRoadBetween(h, ids[j])) return Infinity;
        return getMoveCost(h, ids[j], unit);
      }));
    });
    window.dbg = savedDbg;
    const cities = city.map((c, i) => c ? i : -1).filter(i => i >= 0);
    const nwExit = tag.map((t, i) => t === 'reinforce_nw' ? i : -1).filter(i => i >= 0);
    const col = ids.map(h => parseInt(h.substring(0, 2), 10));
    // 地図上の歩数（ユニットを無視した移動コスト）。ドイツ軍の機械化部隊と歩兵について、都市・突破地点からの距離
    function dijkstraFrom(targets, cls) {
      const d = new Float64Array(n).fill(Infinity);
      const q = [];
      for (const t of targets) { d[t] = 0; q.push(t); }
      // 逆向き（j→i のコストで i へ）
      while (q.length) {
        let bi = 0;
        for (let k = 1; k < q.length; k++) if (d[q[k]] < d[q[bi]]) bi = k;
        const i = q[bi]; q[bi] = q[q.length - 1]; q.pop();
        nb[i].forEach((j, k2) => {
          const back = nb[j].indexOf(i);
          const c = back >= 0 ? cost[cls][j][back] : Infinity;
          if (d[i] + c < d[j]) { d[j] = d[i] + c; q.push(j); }
        });
      }
      return d;
    }
    M = { ids, idx, n, nb, forest, city, tag, cost, cities, nwExit, col, dijkstraFrom };
    // 都市ごと・突破地点への、ユニットを無視した距離（評価の目安）
    M.cityDistG = cities.map(c => [dijkstraFrom([c], 0), dijkstraFrom([c], 1)]);
    M.exitDistMech = dijkstraFrom(nwExit, 1);
    return M;
  }

  // ---------- 戦闘結果表の確率（差・森林・支援ごと）
  const SHIFT = { DE: 'EX', EX: 'DD', DD: 'DR', DR: 'NE', NE: 'AR', AR: 'AR' };
  function crtResult(diff, die, forest) {
    const r = lookupCRT(diff, die);
    return forest ? (SHIFT[r] || r) : r;
  }

  /** 距離の小さい順に取り出す箱（同じヘクスが何度入ってもよい） */
  function Heap(d) { this.d = d; this.a = []; this.size = 0; }
  Heap.prototype.push = function (h) {
    const a = this.a, d = this.d; let i = this.size++; a[i] = h;
    while (i > 0) { const p = (i - 1) >> 1; if (d[a[p]] <= d[h]) break; a[i] = a[p]; i = p; }
    a[i] = h;
  };
  Heap.prototype.pop = function () {
    const a = this.a, d = this.d, top = a[0], last = a[--this.size];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1; if (c >= this.size) break;
      if (c + 1 < this.size && d[a[c + 1]] < d[a[c]]) c++;
      if (d[a[c]] >= d[last]) break;
      a[i] = a[c]; i = c;
    }
    a[i] = last;
    return top;
  };

  // ---------- 盤面（ゲームの G から写す）
  // ユニット: { id, side(0=独 1=連), mech, atk, def, h(ヘクス番号 −1 は盤外), fl, ac, el, pair(番号 −1), ref(元のユニット) }
  function fromGame() {
    const m = buildMap();
    const all = G.units.slice();
    const res = { 0: (G.reserves && G.reserves.german) || [], 1: (G.reserves && G.reserves.allied) || [] };
    const list = [];
    const byId = {};
    function add(u, onMap) {
      const x = {
        id: u.id, side: u.side === 'german' ? 0 : 1, mech: (u.type === 'panzer' || u.type === 'panzergrenadier') ? 1 : 0,
        atk: u.atk, def: u.def, h: onMap && m.idx[u.hexId] !== undefined ? m.idx[u.hexId] : -1,
        fl: !!u.flipped, ac: !!u.acted, el: !!(u.eliminated || u.exited), pair: -1, mp: u.mechPair || null, ref: u,
        reserve: !onMap, entryTag: u.entryTag || null, exitedNW: !!u._exitedNW, us: !!u._unstacked,
      };
      byId[u.id] = list.length;
      list.push(x);
    }
    for (const u of all) add(u, true);
    for (const s of [0, 1]) for (const u of res[s]) if (byId[u.id] === undefined) add(u, false);
    for (const x of list) if (x.mp && byId[x.mp] !== undefined) x.pair = byId[x.mp];
    const S = { u: list, occ: [], turn: G.turn, maxTurn: G.maxTurn, side: G.activeSide === 'german' ? 0 : 1,
      britishTurn: G.britishDeployedTurn || 0, m };
    rebuildOcc(S);
    return S;
  }
  function rebuildOcc(S) {
    S.occ = Array.from({ length: S.m.n }, () => []);
    S.u.forEach((x, i) => { if (!x.el && x.h >= 0 && !x.reserve) S.occ[x.h].push(i); });
  }
  function moveUnit(S, i, h) {
    const x = S.u[i];
    if (x.h >= 0 && !x.reserve) { const a = S.occ[x.h]; a.splice(a.indexOf(i), 1); }
    x.h = h; x.reserve = false;
    if (h >= 0) S.occ[h].push(i);
  }
  function killUnit(S, i) {
    const x = S.u[i];
    if (x.h >= 0 && !x.reserve) { const a = S.occ[x.h]; a.splice(a.indexOf(i), 1); }
    x.el = true; x.h = -1;
  }
  function enemyAt(S, h, side) { for (const i of S.occ[h]) if (S.u[i].side !== side) return true; return false; }
  function friendsAt(S, h, side, except) { const r = []; for (const i of S.occ[h]) if (S.u[i].side === side && i !== except) r.push(i); return r; }
  function power(x) { return x.fl ? x.def : x.atk; }
  function cls(x) { return x.side * 2 + x.mech; }
  function stacked(S, i) { const x = S.u[i]; return x.pair >= 0 && !x.us && !S.u[x.pair].el && S.u[x.pair].h === x.h && x.h >= 0; }

  /** ゲームの calcReachable と同じきまり（ZOC は味方が隣接していれば無効、敵のいるヘクスには入れない、6移動力） */
  function reachable(S, i, from) {
    const m = S.m, x = S.u[i], start = from === undefined ? x.h : from;
    const c = cls(x);
    const dist = new Map([[start, 0]]);
    const pq = [[0, start]];
    while (pq.length) {
      let bi = 0;
      for (let k = 1; k < pq.length; k++) if (pq[k][0] < pq[bi][0]) bi = k;
      const [d, h] = pq[bi]; pq[bi] = pq[pq.length - 1]; pq.pop();
      if (d > dist.get(h)) continue;
      if (h !== start && zocStops(S, h, x.side, i)) continue;
      const nbs = m.nb[h];
      for (let k = 0; k < nbs.length; k++) {
        const j = nbs[k];
        if (enemyAt(S, j, x.side)) continue;
        const nd = d + m.cost[c][h][k];
        if (nd <= 6 && (!dist.has(j) || nd < dist.get(j))) { dist.set(j, nd); pq.push([nd, j]); }
      }
    }
    dist.delete(start);
    const out = [];
    for (const [h] of dist) {
      const fr = friendsAt(S, h, x.side, i);
      if (fr.length) {
        if (x.pair < 0 || fr.length >= 2 || fr[0] !== x.pair) continue;
      }
      out.push(h);
    }
    return out;
  }
  function zocStops(S, h, side, mover) {
    const m = S.m;
    for (const a of m.nb[h]) {
      if (!enemyAt(S, a, side)) continue;
      let covered = false;
      for (const f of m.nb[a]) { for (const k of S.occ[f]) { if (S.u[k].side === side && k !== mover) { covered = true; break; } } if (covered) break; }
      if (!covered) return true;
    }
    return false;
  }
  function adjEnemyHexes(S, h, side) { return S.m.nb[h].filter(a => enemyAt(S, a, side)); }

  /** ゲームの getRetreatHexes と同じ（味方のいるヘクスは通り抜け、敵と敵の隣は不可） */
  function retreatHexes(S, i) {
    const m = S.m, x = S.u[i];
    const out = [], seen = new Set([x.h]), q = [x.h];
    while (q.length) {
      const cur = q.shift();
      for (const j of m.nb[cur]) {
        if (seen.has(j)) continue;
        seen.add(j);
        if (enemyAt(S, j, x.side)) continue;
        if (m.nb[j].some(a => enemyAt(S, a, x.side))) continue;
        const fr = friendsAt(S, j, x.side, i);
        if (fr.length === 0 || (x.pair >= 0 && fr.length < 2 && fr[0] === x.pair)) out.push(j);
        else q.push(j);
      }
    }
    return out;
  }

  // ---------- 評価
  function evaluate(S, W) {
    const m = S.m;
    let vpA = 0, vpG = 0;
    for (const c of m.cities) { let g = false; for (const k of S.occ[c]) if (S.u[k].side === 0) { g = true; break; } if (g) vpG++; else vpA++; }
    let matA = 0, matG = 0, flA = 0, flG = 0, rdA = 0, rdG = 0, exits = 0;
    for (const x of S.u) {
      if (x.el) { if (x.exitedNW) exits++; continue; }
      if (x.side) { matA += x.atk + x.def; if (x.fl) flA++; else if (!x.ac && !x.reserve) rdA++; }
      else { matG += x.atk + x.def; if (x.fl) flG++; else if (!x.ac && !x.reserve) rdG++; }
    }
    vpG += exits;
    if (S.britishTurn > 0) vpG += ({ 3: 4, 4: 2, 5: 1, 6: 0 })[S.britishTurn] || 0;
    const turnsLeft = Math.max(0, S.maxTurn - S.turn) + 1;
    // ドイツ軍の圧力: 連合軍のユニットと ZOC で止められる、ドイツ軍の多ターンの到達距離（移動力6で何回の移動か）
    // 機械化部隊の到達（都市と突破地点の両方に使う。速さのため1回だけ計算）
    const reach = germanReach(S, true);
    let cityT = 0;
    for (const c of m.cities) {
      let g = false; for (const k of S.occ[c]) if (S.u[k].side === 0) g = true;
      if (g) continue;
      // 残りのターンで着けそうなほど大きい（1回の移動で着けば1、着けない距離なら0）
      cityT += near(reach[c], turnsLeft);
    }
    let exitT = 0;
    if (S.turn <= S.maxTurn) for (const e of m.nwExit) exitT = Math.max(exitT, near(reach[e], turnsLeft));
    // ドイツ軍の各ユニットの前進の度合い: 連合の都市（機械化部隊は突破地点も）への、地図上の近さ（ユニットを無視）
    let advG = 0;
    const freeCities = m.cities.map((c, ci) => S.occ[c].some(k => S.u[k].side === 0) ? -1 : ci).filter(ci => ci >= 0);
    for (const x of S.u) {
      if (x.el || x.side || x.h < 0 || x.reserve) continue;
      let best = Infinity;
      for (const ci of freeCities) { const d = m.cityDistG[ci][x.mech][x.h]; if (d < best) best = d; }
      if (x.mech && m.exitDistMech[x.h] < best) best = m.exitDistMech[x.h];
      advG += x.atk * near(best / 6, turnsLeft);
    }
    // 危なさ: 次の相手の手番で攻撃されたら失いそうな量
    const danger = S._danger || dangerMaps(S);
    let dA = 0, dG = 0;
    for (const x of S.u) {
      if (x.el || x.h < 0 || x.reserve) continue;
      const att = danger[x.side ? 0 : 1][x.h];
      if (att <= 0) continue;
      const diff = att - defensePower(S, x);
      // 囲まれて退却できなければ、退却の結果でも失う（ドイツ軍の包囲の狙い）
      const trapped = diff >= -1 && retreatHexes(S, S.u.indexOf(x)).length === 0;
      const p = lossProb(diff, m.forest[x.h], trapped);
      if (x.side) dA += p * (x.atk + x.def); else dG += p * (x.atk + x.def);
    }
    // ドイツ軍は第1・2ターンは全部回復するので、裏になる損は小さい
    const flipGw = S.turn <= 1 ? 0.2 : 1;
    let vpTerm = W.vp * (vpA - vpG);
    if (AI2_VICTORY && AI2_VICTORY.cities) {
      // 都市を決まった数だけ取ればドイツ軍の勝ち。取った都市の数がすべて
      const held = germanCities(S);
      vpTerm = held >= AI2_VICTORY.cities ? -1000 : -W.vp * held * 2;
    }
    return vpTerm + W.mat * (matA - matG) + W.flipA * flA + W.flipG * flipGw * flG +
      W.cityThreat * cityT + W.exitThreat * exitT + W.advG * advG + W.dangerA * dA + W.dangerG * dG + W.readyA * rdA + W.readyG * rdG;
  }
  function germanCities(S) {
    let g = 0;
    for (const c of S.m.cities) for (const k of S.occ[c]) if (S.u[k].side === 0) { g++; break; }
    return g;
  }
  function near(t, turnsLeft) {
    if (!(t < Infinity)) return 0;
    const moves = Math.max(1, Math.ceil(t - 1e-9));
    return moves > turnsLeft ? 0 : (turnsLeft - moves + 1) / turnsLeft;
  }
  function defensePower(S, x) { let p = 0; for (const k of S.occ[x.h]) if (S.u[k].side === x.side) p += power(S.u[k]); return p; }
  // 差ごとの「失う見込み」（DE=1, EX=0.5, DD=0.4, DR=0.15）をさいころ1-6で平均
  const LOSS = { DE: 1, EX: 0.5, DD: 0.4, DR: 0.15, NE: 0, AR: 0 };
  const LOSS_TRAPPED = { DE: 1, EX: 0.5, DD: 1, DR: 1, NE: 0, AR: 0 };
  const lossCache = {};
  function lossProb(diff, forest, trapped) {
    if (diff < -1) return 0;
    const key = diff + (forest ? 'f' : '') + (trapped ? 't' : '');
    if (lossCache[key] !== undefined) return lossCache[key];
    const L = trapped ? LOSS_TRAPPED : LOSS;
    let s = 0;
    for (let d = 1; d <= 6; d++) s += L[crtResult(diff, d, forest)] || 0;
    return (lossCache[key] = s / 6);
  }
  /** side の動けるユニットが、次の手番に隣へ来て攻撃できる力（ヘクスごと）。[0]=ドイツ軍の力 [1]=連合軍の力 */
  function dangerMaps(S) {
    const m = S.m;
    const out = [new Float64Array(m.n), new Float64Array(m.n)];
    for (let i = 0; i < S.u.length; i++) {
      const x = S.u[i];
      if (x.el || x.h < 0 || x.reserve || x.fl) continue;
      const seen = new Uint8Array(m.n);
      const r = reachable(S, i);
      r.push(x.h);
      for (const h of r) for (const a of m.nb[h]) if (!seen[a]) { seen[a] = 1; out[x.side][a] += x.atk; }
    }
    return out;
  }
  /** ドイツ軍の何回の移動で着くか（連合軍のユニットは通れず、連合軍の ZOC に入ると止まる） */
  function germanReach(S, mechOnly) {
    const m = S.m, n = m.n;
    const d = new Float64Array(n).fill(Infinity);
    const q = [];
    for (const x of S.u) {
      if (x.el || x.side !== 0 || x.h < 0 || x.reserve) continue;
      if (mechOnly && !x.mech) continue;
      if (d[x.h] > 0) { d[x.h] = 0; q.push(x.h); }
    }
    const allied = new Uint8Array(n);
    for (let h = 0; h < n; h++) if (enemyAt(S, h, 0)) allied[h] = 1;
    const zoc = new Uint8Array(n);
    for (let h = 0; h < n; h++) for (const a of m.nb[h]) if (allied[a]) { zoc[h] = 1; break; }
    const c = 1; // 機械化の道路の速さで見積もる
    const heap = new Heap(d);
    for (const h of q) heap.push(h);
    while (heap.size) {
      const h = heap.pop();
      const nbs = m.nb[h];
      for (let k = 0; k < nbs.length; k++) {
        const j = nbs[k];
        if (allied[j]) continue;
        let step = m.cost[c][h][k];
        if (step === Infinity) step = m.cost[0][h][k];
        // ZOC に入ると、その回の移動はそこで終わる（残りの移動力を使い切る）
        let nd = d[h] + step;
        if (zoc[j]) nd = Math.ceil(nd / 6 - 1e-9) * 6;
        if (nd < d[j]) { d[j] = nd; heap.push(j); }
      }
    }
    for (let h = 0; h < n; h++) d[h] = d[h] / 6;
    return d;
  }
  // ---------- 手の候補と、その手のあとの評価（さいころの出方で平均）
  /** 手番 side の候補: {kind:'pass'} / {kind:'move', i, to, atk(攻撃するヘクス or -1)} / {kind:'reserve', i, entry, to, atk} / {kind:'exit', i} */
  function actions(S, side) {
    const m = S.m;
    const acts = [{ kind: 'pass' }];
    const done = new Set();
    for (let i = 0; i < S.u.length; i++) {
      const x = S.u[i];
      if (x.side !== side || x.el || x.fl || x.ac) continue;
      if (x.reserve) {
        if (done.has(i)) continue;
        done.add(i); if (x.pair >= 0) done.add(x.pair);
        for (const e of entryHexes(S, i)) {
          const reach = withTemp(S, i, e, () => reachable(S, i, e));
          for (const to of [e].concat(reach)) addMoveActs(S, acts, 'reserve', i, to, side, e);
        }
        continue;
      }
      if (x.h < 0 || done.has(i)) continue;
      const st = stacked(S, i);
      done.add(i); if (st) done.add(x.pair);
      if (!side && x.mech && m.nwExit.includes(x.h)) acts.push({ kind: 'exit', i });
      for (const to of [x.h].concat(reachable(S, i))) addMoveActs(S, acts, 'move', i, to, side);
      // ドイツ軍の戦車は組を崩して、片方ずつ動ける。残った方が隣にいれば、相手の ZOC は消える（ユーザーの説明 2026-12-05）
      if (st && !side) {
        for (const k of [i, x.pair]) {
          if (S.u[k].fl || S.u[k].ac) continue;
          S.u[i].us = S.u[x.pair].us = true;
          const r = reachable(S, k);
          S.u[i].us = S.u[x.pair].us = false;
          for (const to of r) addMoveActs(S, acts, 'move', k, to, side, undefined, true);
        }
      }
    }
    return acts;
  }
  function addMoveActs(S, acts, kind, i, to, side, entry, split) {
    const adj = adjEnemyHexes(S, to, side);
    if (adj.length) for (const a of adj) acts.push({ kind, i, to, atk: a, entry, split });
    else acts.push({ kind, i, to, atk: -1, entry, split });
  }
  function entryHexes(S, i) {
    const x = S.u[i], m = S.m;
    const out = [];
    m.tag.forEach((t, h) => {
      if (t !== x.entryTag) return;
      if (enemyAt(S, h, x.side)) return;
      const fr = friendsAt(S, h, x.side, i).length;
      if (fr === 0 || (x.pair >= 0 && fr < 2)) out.push(h);
    });
    return out;
  }
  function withTemp(S, i, h, fn) {
    const snap = snapshot(S);
    placeGroup(S, i, h);
    try { return fn(); } finally { restore(S, snap); }
  }
  /** 盤面の写し（位置・裏表・行動済み・除去）と戻し */
  function snapshot(S) { return { u: S.u.map(x => [x.h, x.fl, x.ac, x.el, x.reserve, x.exitedNW, x.us]), b: S.britishTurn }; }
  function restore(S, snap) {
    snap.u.forEach((v, k) => { const x = S.u[k]; x.h = v[0]; x.fl = v[1]; x.ac = v[2]; x.el = v[3]; x.reserve = v[4]; x.exitedNW = v[5]; x.us = v[6]; });
    S.britishTurn = snap.b;
    rebuildOcc(S);
  }
  /** ユニット（と組の相方）をそのヘクスへ（増援の登場にも使う） */
  function placeGroup(S, i, h, split) {
    const x = S.u[i];
    if (split && x.pair >= 0) { x.us = true; S.u[x.pair].us = true; moveUnit(S, i, h); return [i]; }
    const pairToo = x.pair >= 0 && (x.reserve ? S.u[x.pair].reserve && !S.u[x.pair].el : stacked(S, i));
    moveUnit(S, i, h);
    if (pairToo) moveUnit(S, x.pair, h);
    return pairToo ? [i, x.pair] : [i];
  }

  /** 手を盤面に当てはめた結果の評価の期待値（W で評価）。dice を渡すとその目だけ */
  function valueOf(S, a, side, W) {
    const snap = snapshot(S);
    try {
      if (a.kind === 'pass') return evaluate(S, W) + (side ? W.pass : -W.pass);
      if (a.kind === 'exit') { const x = S.u[a.i]; killUnit(S, a.i); x.exitedNW = true; return evaluate(S, W); }
      const group = placeGroup(S, a.i, a.to, a.split);
      for (const k of group) S.u[k].ac = true;
      if (a.atk < 0) { for (const k of group) S.u[k].fl = true; return evaluate(S, W); }
      // 攻撃: さいころ1-6の結果ごとに評価して平均
      const mid = snapshot(S);
      // 同じ結果になる目はまとめて1回だけ評価する
      const counts = {};
      const p = combatInputs(S, group, a.atk);
      for (let die = 1; die <= 6; die++) { const r = crtResult(p.diff, die + p.support, p.forest); counts[r] = (counts[r] || 0) + 1; }
      let sum = 0;
      for (const r of Object.keys(counts)) {
        resolveCombat(S, group, a.atk, 0, W, r);
        for (const k of group) if (!S.u[k].el) S.u[k].fl = true;
        sum += counts[r] * evaluate(S, W);
        restore(S, mid);
      }
      return sum / 6;
    } finally { restore(S, snap); }
  }

  /** 戦闘を1回解決する（ゲームの executeCombat・applyCombatResult と同じ計算）。退却先と前進は AI が選ぶ */
  function combatInputs(S, attackers, defHex) {
    const m = S.m;
    const side = S.u[attackers[0]].side;
    const defenders = S.occ[defHex].filter(k => S.u[k].side !== side);
    const atkP = attackers.reduce((s, k) => s + power(S.u[k]), 0);
    const defP = defenders.reduce((s, k) => s + power(S.u[k]), 0);
    let support = 0;
    if (!m.city[defHex]) for (const a of m.nb[defHex]) for (const k of S.occ[a]) if (S.u[k].side === side && !attackers.includes(k)) support++;
    return { side, defenders, diff: atkP - defP, support, forest: m.forest[defHex] };
  }
  function resolveCombat(S, attackers, defHex, die, W, forced) {
    const m = S.m;
    const p = combatInputs(S, attackers, defHex);
    const side = p.side, defenders = p.defenders;
    const result = forced || crtResult(p.diff, die + p.support, p.forest);
    switch (result) {
      case 'AR': for (const k of attackers) retreat(S, k, W); return result;
      case 'NE': return result;
      case 'DR': for (const k of defenders) retreat(S, k, W); break;
      case 'DD': for (const k of defenders) { S.u[k].fl = true; } for (const k of defenders) retreat(S, k, W); break;
      case 'EX': killUnit(S, attackers[0]); killUnit(S, defenders[0]); break;
      case 'DE': for (const k of defenders) killUnit(S, k); break;
    }
    // 戦闘後前進: 防御ヘクスが空なら、攻撃したユニットを入れるかを評価で決める
    if (S.occ[defHex].length === 0) {
      const alive = attackers.filter(k => !S.u[k].el);
      if (alive.length && W) {
        const before = snapshot(S);
        const stay = evaluate(S, W);
        for (const k of alive) {
          const x = S.u[k];
          if (x.mech && m.forest[defHex] && !roadBetween(m, x.h, defHex)) continue;
          moveUnit(S, k, defHex);
        }
        const go = evaluate(S, W);
        if ((side ? go : -go) < (side ? stay : -stay)) restore(S, before);
      }
    }
    return result;
  }
  function roadBetween(m, a, b) { return hasRoadBetween(m.ids[a], m.ids[b]); }
  /** 退却: 行ける先のうち、相手に近づかず安全な所。行けなければ除去 */
  function retreat(S, k, W) {
    const x = S.u[k];
    if (x.el) return;
    const opts = retreatHexes(S, k);
    if (!opts.length) { killUnit(S, k); return; }
    let best = opts[0], bs = -Infinity;
    for (const h of opts) {
      // 敵に近くない・森林や都市・自軍の後ろ（連合軍は西＝列の小さい方、ドイツ軍は東）
      let s = 0;
      for (const a of S.m.nb[h]) for (const b of S.m.nb[a]) if (enemyAt(S, b, x.side)) s -= 1;
      if (S.m.forest[h]) s += 1;
      if (S.m.city[h]) s += 1.5;
      s += x.side ? -S.m.col[h] * 0.2 : S.m.col[h] * 0.2;
      if (s > bs) { bs = s; best = h; }
    }
    moveUnit(S, k, best);
  }

  /** いちばんよい手を選ぶ */
  function choose(S, side, W) {
    W = W || AI2_WEIGHTS;
    const acts = actions(S, side);
    S._danger = dangerMaps(S);
    let best = acts[0], bv = -Infinity;
    for (const a of acts) {
      let v = valueOf(S, a, side, W);
      if (!side) v = -v;
      if (v > bv) { bv = v; best = a; }
    }
    S._danger = null;
    return best;
  }

  // ---------- ゲームにつなぐ（受け持つ側の AI の判断を、この AI に差し替える）
  /** sides: 'allied' / 'german' の配列。ゲームの aiDoMovement などを差し替える */
  function install(sides, weights) {
    const mine = side => sides.includes(side);
    const Wof = side => (weights && weights[side]) || AI2_WEIGHTS;
    const orig = { move: window.aiDoMovement, attack: window.aiDoAttack, retreat: window.aiDoRetreat, advance: window.aiDoAdvance };
    window.aiDoMovement = function () {
      if (!mine(G.activeSide)) return orig.move.apply(this, arguments);
      const side = G.activeSide === 'german' ? 0 : 1;
      const S = fromGame();
      const a = choose(S, side, Wof(G.activeSide));
      G._ai2Attack = null;
      if (a.kind === 'pass') { passPhase(); return; }
      const x = S.u[a.i], unit = x.ref;
      if (a.kind === 'exit') { addLog('turn', `[AI] ${unit.name} NW突破`); exitUnitNW(unit.id); switchSide(); return; }
      const to = S.m.ids[a.to];
      if (a.atk >= 0) G._ai2Attack = { hex: S.m.ids[a.atk], units: [unit.id].concat(!a.split && x.pair >= 0 && (x.reserve || stacked(S, a.i)) ? [S.u[x.pair].id] : []) };
      if (a.kind === 'reserve') {
        // 増援を登場させてから、そこから動く（ゲームの placeReserveUnit と同じ流れ）
        const pair = x.pair >= 0 ? S.u[x.pair].ref : null;
        G._reserveUnit = unit;
        G._reservePair = pair && G.reserves[G.activeSide].includes(pair) ? pair : null;
        G.reinforceValidHexes = getValidEntryHexes(unit);
        G.opPhase = 'reserve_place';
        addLog('turn', `[AI] 増援登場: ${unit.name} → ${dispHex(S.m.ids[a.entry])}`);
        placeReserveUnit(S.m.ids[a.entry]);
      } else {
        if (a.split) { addLog('move', `[AI] ${unit.name} スタック解除`); unstackUnit(unit.id); }
        G.selectedUnit = unit;
        G.reachable = calcReachable(unit);
        G.opPhase = 'move';
      }
      if (to === unit.hexId) { addLog('move', `[AI] ${unit.name}: その場で`); stayInPlace(); }
      else { addLog('move', `[AI] ${unit.name} → ${dispHex(to)}`); onMoveClick(to); }
      if (G.opPhase === 'attack') scheduleAI(600);
    };
    window.aiDoAttack = function () {
      if (!mine(G.activeSide)) return orig.attack.apply(this, arguments);
      const side = G.activeSide;
      const enemy = side === 'german' ? 'allied' : 'german';
      let plan = G._ai2Attack;
      G._ai2Attack = null;
      const movers = G.units.filter(u => u.side === side && u.acted && !u.flipped && !u.eliminated && !u.exited);
      if (!plan || !getUnitsAt(plan.hex).some(u => u.side === enemy)) {
        // 計画がなければ、隣の敵ヘクスのうち評価のよいものを攻める
        const S = fromGame();
        const ids = movers.map(u => u.id);
        const group = S.u.map((x, k) => ids.includes(x.id) ? k : -1).filter(k => k >= 0);
        if (!group.length) { switchSide(); return; }
        const sd = side === 'german' ? 0 : 1;
        let best = null, bv = -Infinity;
        for (const h of adjEnemyHexes(S, S.u[group[0]].h, sd)) {
          const v = (sd ? 1 : -1) * attackValue(S, group, h, Wof(side));
          if (v > bv) { bv = v; best = h; }
        }
        if (best === null) { G.units.filter(u => u.side === side).forEach(u => { delete u.mustAttack; }); finishCombat(); return; }
        plan = { hex: S.m.ids[best], units: ids };
      }
      resetCombat();
      G.combat.defHex = plan.hex;
      G.combat.defenders = getUnitsAt(plan.hex).filter(u => u.side === enemy);
      G.combat.attackers = plan.units.filter(id => G.units.some(u => u.id === id && !u.eliminated));
      G.attackTargets = new Set([plan.hex]);
      addLog('combat', `[AI] ${G.combat.attackers.map(id => G.units.find(u => u.id === id).name).join(', ')} → ${dispHex(plan.hex)} を攻撃`);
      panToHex(plan.hex);
      updateRightPanel();
      setTimeout(() => executeCombat(), 1500);
    };
    window.aiDoRetreat = function () {
      const ru = G.combat.retreatingUnits[0];
      const unit = ru ? G.units.find(u => u.id === ru) : null;
      if (!unit || !mine(unit.side)) return orig.retreat.apply(this, arguments);
      const S = fromGame();
      const k = S.u.findIndex(x => x.id === unit.id);
      const opts = retreatHexes(S, k);
      if (!opts.length) {
        eliminateUnit(unit);
        addLog('combat', `[AI] ${unit.name}: 退却先なし → 除去`);
      } else {
        retreat(S, k, Wof(unit.side));
        unit.hexId = S.m.ids[S.u[k].h];
        addLog('combat', `[AI] ${unit.name} → ${dispHex(unit.hexId)} に退却`);
      }
      G.combat.retreatingUnits.shift();
      if (G.combat.retreatingUnits.length === 0) checkAdvance();
      updateRightPanel(); draw(); scheduleAI(1500);
    };
    window.aiDoAdvance = function () {
      if (!mine(G.activeSide)) return orig.advance.apply(this, arguments);
      const defHex = G.combat.defHex;
      const ids = G.combat.advanceEligible.slice();
      G.combat.advanceEligible = [];
      const S = fromGame();
      const h = S.m.idx[defHex];
      const sd = G.activeSide === 'german' ? 0 : 1;
      const stay = (sd ? 1 : -1) * evaluate(S, Wof(G.activeSide));
      const snap = snapshot(S);
      const moved = [];
      for (const id of ids) {
        const k = S.u.findIndex(x => x.id === id);
        if (k < 0 || S.u[k].el) continue;
        if (S.u[k].mech && S.m.forest[h] && !hasRoadBetween(S.m.ids[S.u[k].h], defHex)) continue;
        moveUnit(S, k, h); moved.push(id);
      }
      const go = (sd ? 1 : -1) * evaluate(S, Wof(G.activeSide));
      restore(S, snap);
      if (moved.length && go >= stay) {
        for (const id of moved) { const u = G.units.find(x => x.id === id); u.hexId = defHex; addLog('combat', `[AI] ${u.name} → ${dispHex(defHex)} に前進`); }
      } else if (moved.length) addLog('combat', '[AI] 前進しない');
      finishCombat();
      updateRightPanel(); draw(); scheduleAI(500);
    };
  }
  /** 攻撃の評価（さいころで平均） */
  function attackValue(S, group, h, W) {
    const snap = snapshot(S);
    const p = combatInputs(S, group, h);
    const counts = {};
    for (let die = 1; die <= 6; die++) { const r = crtResult(p.diff, die + p.support, p.forest); counts[r] = (counts[r] || 0) + 1; }
    let sum = 0;
    for (const r of Object.keys(counts)) {
      resolveCombat(S, group, h, 0, W, r);
      for (const k of group) if (!S.u[k].el) S.u[k].fl = true;
      sum += counts[r] * evaluate(S, W);
      restore(S, snap);
    }
    return sum / 6;
  }

  return { germanCities, install, buildMap, fromGame, reachable, retreatHexes, evaluate, actions, valueOf, choose, resolveCombat, snapshot, restore,
    placeGroup, killUnit, moveUnit, rebuildOcc, entryHexes, crtResult, stacked };
})();
