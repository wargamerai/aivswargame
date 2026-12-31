// 太平洋の覇者（Victory in the Pacific 第2版）ルールの処理
// ルールブック Victory_In_The_Pacific_2ED_Rules.pdf の通りに書く。番号はルールブックの番号。
// 使い方:
//   const g = VITP.newGame({ seed, r19, r20, r21, r22 });
//   VITP.pending(g)  → { side:'J'|'A', type, data }（今の決めること）
//   VITP.apply(g, cmd) → { ok, err }
//   VITP.save(g) / VITP.load(obj)（種と命令の列を残す。読み込みは最初からやり直す）
// 乱数は種から作るので、同じ種と同じ命令なら同じ結果になる。
'use strict';
(function (G) {
  const D = (typeof module !== 'undefined' && module.exports && typeof require !== 'undefined')
    ? require('./data.js') : G.VITP_DATA;
  const { SEAS, PORTS } = D;
  const SEA_IDS = Object.keys(SEAS);
  const PORT_IDS = Object.keys(PORTS);
  const enemy = s => (s === 'J' ? 'A' : 'J');

  function mulberry(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 駒 ----------
  function makeUnits() {
    const U = {};
    for (const r of D.SHIPS) {
      const [name, gun, gunB, air, airB, armor, speed, arrive, nat, start] = r;
      U[name] = { id: name, side: nat === 'J' ? 'J' : 'A', nat, type: 'ship', gun, gunB: !!gunB, air, airB: !!airB,
        armor, speed, arrive, start: start || null };
    }
    for (const r of D.AIRS) {
      const [name, air, def, arrive, side, nat, start] = r;
      U[name] = { id: name, side, nat, type: 'air', gun: 0, air, armor: def, speed: 0, arrive, start: start || null };
    }
    for (const r of D.AMPHS) {
      const [name, armor, speed, arrive, side, nat] = r;
      U[name] = { id: name, side, nat, type: 'amph', gun: 0, air: 0, armor, speed, arrive, start: null };
    }
    for (const r of D.SUBS) {
      const [name, side, nat, arrive, leave, home] = r;
      U[name] = { id: name, side, nat, type: 'sub', gun: 1, gunB: true, air: 0, armor: 0, speed: 0, arrive, leave, home };
    }
    for (const id in U) Object.assign(U[id], { loc: 'pool', mode: null, dmg: 0, dis: false, flags: {} });
    return U;
  }

  // ---------- 基本の調べ ----------
  const seaOf = u => (u.loc && u.loc.startsWith('S:') ? u.loc.slice(2) : null);
  const portOf = u => (u.loc && u.loc.startsWith('P:') ? u.loc.slice(2) : null);
  const isCarrier = u => u.type === 'ship' && u.air > 0;
  const atSea = (S, sea, side) => Object.values(S.U).filter(u => u.loc === 'S:' + sea && (!side || u.side === side) && u.type !== 'sub');
  const inPort = (S, p, side) => Object.values(S.U).filter(u => u.loc === 'P:' + p && (!side || u.side === side) && u.type !== 'sub');
  function speedOf(u) { return Math.max(1, u.speed - u.dmg); } // 7.71
  function effGun(u) { // 7.72
    if (u.type === 'sub') return u.gun;
    if (u.type !== 'ship') return 0;
    if (u.dmg > 0 && u.dmg >= u.armor) return Math.min(u.gun, 1);
    return u.gun;
  }
  function effAir(u) { // 7.73
    if (u.type === 'air') return u.air;
    if (u.type !== 'ship') return 0;
    if (u.dmg > 0 && u.dmg >= u.armor) return 0;
    return u.air;
  }
  function gunBonus(S, u) { // 7.53, 7.72, 21
    if (u.type === 'sub') return true;
    if (u.type !== 'ship' || u.dmg > 0) return false;
    if (u.gunB) return true;
    return !!(S.opts.r21 && S.turn >= 7 && u.nat === 'US' && u.gun >= 3);
  }
  const resting = u => u.type === 'ship' && portOf(u) && u.dmg > u.armor; // 9.23 港の底に沈んでいる
  function own(S, p) { return S.own[p]; }
  // 修理できる港（11章）。その陣営のもともとの港で、今も持っている所
  function repairPorts(S, side) {
    if (side === 'J') return own(S, 'YOK') === 'J' ? ['YOK'] : [];
    const r = [];
    if (own(S, 'PEA') === 'A') r.push('PEA'); else if (own(S, 'SAM') === 'A') r.push('SAM'); // 11.51
    if (own(S, 'AUS') === 'A') r.push('AUS');
    if (own(S, 'CEY') === 'A') r.push('CEY');
    return r;
  }
  function repairPoints(S, side) {
    const pts = {};
    for (const p of repairPorts(S, side)) {
      if (side === 'J') pts[p] = D.JAPAN_REPAIR;
      else if (p === 'PEA' || p === 'SAM') pts[p] = D.PEARL_REPAIR[S.turn - 1];
      else pts[p] = S.turn >= 2 ? 1 : 0; // 登場表: 2ターンから毎ターン1
    }
    return pts;
  }
  // 帰る港（10.1, 17.12, 17.22, 17.31, 地図の注意書き）
  function canUsePort(u, p) {
    const P = PORTS[p];
    if (u.nat === 'BR') {
      if (u.id === 'Victorious' && p === 'PEA') return true;
      return ['CEY', 'SIN', 'SAI', 'YOK'].includes(p);
    }
    if (u.nat === 'US' && P.noUS) return false;
    return true;
  }
  function returnOptions(S, u, seas) {
    const out = [];
    for (const p of PORT_IDS) {
      if (own(S, p) !== u.side) continue;
      const P = PORTS[p];
      if (!P.major && !P.seas.some(s => seas.includes(s))) continue;
      if (!canUsePort(u, p)) continue;
      out.push(p);
    }
    return out;
  }
  // 海域の中で、自分の港・基地が面しているか（12.13, 12.24）
  const friendlyBaseTouching = (S, sea, side) => PORT_IDS.some(p => own(S, p) === side && PORTS[p].seas.includes(sea));

  function log(S, s) { S.log.push('T' + S.turn + ' ' + s); }
  function die(S) { return 1 + Math.floor(S.rnd() * 6); }

  // ---------- 決めごと ----------
  // 生成器の中で yield ask(...) すると、その決めごとで止まる
  function ask(side, type, data, check) { return { side, type, data: data || {}, check: check || (() => null) }; }

  // 港へ帰す（10章）。list = [{id, seas}]。J が先、次に A
  function* doReturns(S, list) {
    if (S.hold) { // 戦闘の段の帰還は、全部の戦闘が終わってからまとめて（ユーザーの指示 12/30）
      for (const x of list) {
        const u = S.U[x.id]; if (!seaOf(u)) continue;
        u.loc = 'W:' + seaOf(u); u.flags.waitSeas = x.seas.slice();
        if (u.type === 'ship') u.mode = null;
        if (!S.hold.includes(u.id)) S.hold.push(u.id);
      }
      return;
    }
    for (const side of ['J', 'A']) {
      const mine = list.filter(x => S.U[x.id].side === side && seaOf(S.U[x.id]));
      if (!mine.length) continue;
      const opts = {};
      for (const x of mine) opts[x.id] = returnOptions(S, S.U[x.id], x.seas);
      const choose = mine.filter(x => opts[x.id].length > 1).map(x => x.id);
      let cmd = { dest: {} };
      if (choose.length) {
        const o = {}; for (const id of choose) o[id] = opts[id];
        cmd = yield ask(side, 'return', { options: o }, c => {
          if (!c || typeof c.dest !== 'object') return 'dest がない';
          for (const id of choose) if (!o[id].includes(c.dest[id])) return id + ' の帰る港が正しくない';
          return null;
        });
      }
      for (const x of mine) {
        const u = S.U[x.id];
        const p = opts[x.id].length === 1 ? opts[x.id][0] : cmd.dest[x.id];
        if (!p) { eliminate(S, u, '帰る港がない'); continue; } // 10.4
        u.loc = 'P:' + p;
        if (u.type === 'ship') u.mode = null;
      }
    }
    checkResting(S);
  }

  function eliminate(S, u, why) {
    if (u.type === 'air' || u.type === 'amph') { // 4.5, 12.3, 13.5 二ターン後に戻る
      u.loc = 'R'; u.retTurn = S.turn + 2; u.dmg = 0; u.dis = false; u.mode = null;
    } else { u.loc = 'sunk'; }
    log(S, u.id + ' 失う（' + why + '）');
  }
  // 9.232 修理できない港で底に沈んでいる艦は沈没
  function checkResting(S) {
    for (const u of Object.values(S.U)) {
      if (!resting(u)) continue;
      const p = portOf(u);
      if (!repairPorts(S, u.side).includes(p)) eliminate(S, u, '修理できない港で着底');
    }
  }

  // ---------- 1ターンの初め（4章, 5.1） ----------
  function* startTurn(S) {
    const t = S.turn;
    const back = [];
    for (const u of Object.values(S.U)) {
      if (u.type === 'sub') {
        if (u.arrive === t) u.loc = 'P:' + u.home;
        if (u.leave === t) u.loc = 'gone';
        continue;
      }
      if (u.loc === 'pool' && u.arrive === t && t > 1) {
        let p = u.side === 'J' ? 'YOK' : (u.nat === 'BR' && u.id !== 'Victorious' ? 'CEY' : 'PEA');
        if (own(S, p) !== u.side) {
          if (p === 'PEA' && own(S, 'SAM') === 'A') p = 'SAM'; // 4.41, 17.11
          else { u.loc = 'gone'; log(S, u.id + ' 登場する港が敵のもの'); continue; } // 4.41
        }
        u.loc = 'P:' + p;
      }
      if (u.loc === 'R' && u.retTurn === t) back.push(u); // 4.5 戻る部隊
    }
    // 戻る基地航空隊・上陸部隊: 味方の大きな港のどこか
    for (const side of ['J', 'A']) {
      const mine = back.filter(u => u.side === side);
      if (!mine.length) continue;
      const o = {};
      for (const u of mine) o[u.id] = PORT_IDS.filter(p => PORTS[p].major && own(S, p) === side && canUsePort(u, p));
      const choose = mine.filter(u => o[u.id].length > 1).map(u => u.id);
      let cmd = { dest: {} };
      if (choose.length) {
        const oo = {}; for (const id of choose) oo[id] = o[id];
        cmd = yield ask(side, 'returning', { options: oo }, c => {
          if (!c || !c.dest) return 'dest がない';
          for (const id of choose) if (!oo[id].includes(c.dest[id])) return id + ' の港が正しくない';
          return null;
        });
      }
      for (const u of mine) {
        const p = o[u.id].length === 1 ? o[u.id][0] : cmd.dest[u.id];
        if (!p) { u.loc = 'gone'; continue; }
        u.loc = 'P:' + p;
      }
    }
    // 除く艦（4.42）
    const rem = D.REMOVALS[t] || [];
    for (const r of rem) {
      const alive = u => u.side === 'A' && u.nat === 'BR' && u.type === 'ship' && u.loc !== 'sunk' && u.loc !== 'gone' && u.loc !== 'pool';
      const isBB = u => [[4, 4, 3], [4, 4, 4], [4, 5, 6], [3, 3, 6]].some(k => u.gun === k[0] && u.armor === k[1] && u.speed === k[2]) && u.air === 0;
      const is027 = u => u.air > 0 && u.gun === 0 && u.armor === 2 && u.speed === 7;
      const is443 = u => u.gun === 4 && u.armor === 4 && u.speed === 3 && u.air === 0;
      let cands = [];
      if (r.name && alive(S.U[r.name])) cands = [r.name];
      if (!cands.length && r.cls === 'BB443') cands = Object.values(S.U).filter(u => alive(u) && is443(u)).map(u => u.id);
      if (!cands.length) cands = Object.values(S.U).filter(u => alive(u) && (r.cls === 'CV027' ? is027(u) : isBB(u))).map(u => u.id);
      if (!cands.length) cands = Object.values(S.U).filter(alive).map(u => u.id);
      if (!cands.length) continue;
      let id = cands[0];
      if (cands.length > 1) {
        const c = yield ask('A', 'removal', { options: cands, rule: r }, c => (c && cands.includes(c.id) ? null : '除く艦が正しくない'));
        id = c.id;
      }
      S.U[id].loc = 'gone';
      log(S, id + ' を除く');
    }
  }

  // ---------- 移動（5.2, 6章, 12章, 13.1） ----------
  function pathError(S, u, path, max) {
    if (!Array.isArray(path) || !path.length) return '道がない';
    if (path.length > max) return '遠すぎる';
    const from = portOf(u);
    if (!from) return '港にいない';
    if (!PORTS[from].seas.includes(path[0])) return '最初の海域が港に面していない'; // 6.21
    for (let i = 0; i < path.length; i++) {
      if (!SEAS[path[i]]) return '海域の名前が正しくない';
      if (i > 0 && !SEAS[path[i - 1]].adj.includes(path[i])) return '隣の海域ではない'; // 6.22
      if (i < path.length - 1 && S.ctrl[path[i]] === enemy(u.side)) return '敵の支配する海域で止まらないといけない'; // 6.3
    }
    return null;
  }
  function maxMove(u, step) {
    if (u.type === 'amph') return 2; // 13.1
    if (step === 'patrol') return 2; // 6.22
    return (u.nat === 'J' || u.nat === 'US') ? 3 : 2; // 6.23, 17.23, 17.32
  }
  function needRoll(u, step, len) {
    if (u.type === 'amph') return false; // 6.224
    if (step === 'patrol') return len >= 2; // 6.221
    if (u.nat === 'J' || u.nat === 'US') return len >= 3; // 6.222, 6.23
    return len >= 2; // 6.223
  }
  const passRoll = (S, u) => { const d = die(S); return { d, ok: speedOf(u) > d }; }; // 6.4

  function movable(S, side, step) {
    return Object.values(S.U).filter(u => {
      if (u.side !== side || !portOf(u) || u.flags.frozen || u.flags.repair) return false;
      if (step === 'amph') return u.type === 'amph';
      if (u.type !== 'ship') return false;
      if (u.dmg > u.armor) return false; // 18.23 の考え: 着底した艦は海に出られない（9.23）
      if (step === 'raid') return !u.flags.noRaid;
      return true;
    });
  }

  function* moveStep(S, side, step) {
    const units = movable(S, side, step);
    let rp = {};
    if (step === 'patrol') {
      rp = repairPoints(S, side);
      for (const p in rp) if (!rp[p]) delete rp[p];
    }
    const repairable = step === 'patrol'
      ? Object.values(S.U).filter(u => u.side === side && u.type === 'ship' && u.dmg > 0 && portOf(u) && rp[portOf(u)] && u.flags.startPort === portOf(u)).map(u => u.id)
      : [];
    if (!units.length && !repairable.length) return;
    const ids = units.map(u => u.id);
    const cmd = yield ask(side, step, { units: ids, repairable, repairPoints: rp }, c => {
      if (!c || typeof c.moves !== 'object') return 'moves がない';
      for (const id in c.moves) {
        if (!ids.includes(id)) return id + ' は動けない';
        const e = pathError(S, S.U[id], c.moves[id], maxMove(S.U[id], step));
        if (e) return id + ': ' + e;
      }
      if (c.repair) {
        const used = {};
        for (const id in c.repair) {
          if (!repairable.includes(id)) return id + ' は修理できない';
          if (c.moves[id]) return id + ' は修理するので動けない'; // 11.4
          const n = c.repair[id] | 0;
          if (n < 1 || n > S.U[id].dmg) return id + ' の修理の点が正しくない';
          const p = portOf(S.U[id]); used[p] = (used[p] || 0) + n;
          if (used[p] > rp[p]) return p + ' の修理の点が足りない'; // 11.3
        }
      }
      return null;
    });
    if (cmd.repair) for (const id in cmd.repair) { S.U[id].dmg -= cmd.repair[id] | 0; S.U[id].flags.repair = true; }
    const rolls = [];
    for (const id in cmd.moves) {
      const u = S.U[id], path = cmd.moves[id];
      u.loc = 'S:' + path[path.length - 1];
      u.flags.moved = true;
      if (u.type === 'ship') u.mode = step === 'patrol' ? 'patrol' : 'raid';
      if (needRoll(u, step, path.length)) rolls.push(u);
    }
    // 6.43 速力の判定は全部動かした後
    const back = [];
    for (const u of rolls) {
      const r = passRoll(S, u);
      if (r.ok) { log(S, u.id + ' 速力の判定に成功（' + r.d + '）'); continue; }
      if (step === 'patrol') { u.mode = 'raid'; log(S, u.id + ' 速力の判定に失敗（' + r.d + '）、襲撃に'); } // 6.41
      else { back.push({ id: u.id, seas: [seaOf(u)] }); log(S, u.id + ' 速力の判定に失敗（' + r.d + '）、港へ'); } // 6.42, 10.2
    }
    if (back.length) yield* doReturns(S, back);
  }

  function* airStep(S) { // 5.22, 12.1
    const done = { J: false, A: false };
    let side = 'J';
    for (;;) {
      const can = s => !done[s] && Object.values(S.U).some(u => u.side === s && u.type === 'air' && portOf(u) && !u.flags.frozen)
        && SEA_IDS.some(x => friendlyBaseTouching(S, x, s));
      if (!can('J') && !can('A')) break;
      if (!can(side)) { side = enemy(side); continue; }
      const units = Object.values(S.U).filter(u => u.side === side && u.type === 'air' && portOf(u) && !u.flags.frozen).map(u => u.id);
      const seas = SEA_IDS.filter(x => friendlyBaseTouching(S, x, side)); // 12.13
      const s0 = side;
      const c = yield ask(side, 'air', { units, seas }, c => {
        if (!c) return '命令がない';
        if (c.pass) return null;
        if (!units.includes(c.id)) return c.id + ' は置けない';
        if (!seas.includes(c.sea)) return c.sea + ' には置けない';
        return null;
      });
      if (c.pass) done[s0] = true;
      else { S.U[c.id].loc = 'S:' + c.sea; S.U[c.id].flags.moved = true; }
      side = enemy(side);
    }
  }

  function* subStep(S) { // 5.25, 6.6
    const sub = Object.values(S.U).find(u => u.type === 'sub' && portOf(u));
    if (!sub) return;
    const c = yield ask(sub.side, 'sub', { id: sub.id, seas: SEA_IDS }, c => (c && (c.none || SEA_IDS.includes(c.sea)) ? null : '海域が正しくない'));
    if (!c.none) { sub.loc = 'S:' + c.sea; sub.flags.attacked = false; }
  }

  function* movement(S) {
    for (const u of Object.values(S.U)) if (portOf(u)) u.flags.startPort = portOf(u);
    for (const side of ['J', 'A']) yield* moveStep(S, side, 'patrol'); // 5.21
    yield* airStep(S); // 5.22
    for (const side of ['J', 'A']) yield* moveStep(S, side, 'amph'); // 5.23
    for (const side of ['J', 'A']) yield* moveStep(S, side, 'raid'); // 5.24
    yield* subStep(S); // 5.25
  }

  // ---------- 戦闘（7章） ----------
  // 昼か夜か（7.3）
  function* dayNight(S, sea, ctx, sets) {
    if (ctx.forceDay) return 'day';
    const want = {};
    for (const side of ['J', 'A']) {
      const c = yield ask(side, 'daynight', { sea, J: sets.J.slice(), A: sets.A.slice() }, c => (c && (c.choice === 'day' || c.choice === 'night') ? null : 'day か night'));
      want[side] = c.choice;
    }
    if (want.J === want.A) return want.J;
    const v = {};
    for (const side of ['J', 'A']) v[side] = die(S) + (want[side] === 'day' ? 1 : 0) + (S.ctrl[sea] === side ? 1 : 0); // 7.31
    log(S, sea + ' 昼夜の判定 日本' + v.J + ' 連合' + v.A);
    if (v.J === v.A) return 'both'; // 7.32
    return v.J > v.A ? want.J : want.A;
  }

  // 撃つ・撃たれる（7.4〜7.6）。kind = 'day'|'night'。Jset/Aset = 加わる駒の id
  function attackersOf(S, set, kind) {
    return set.map(id => S.U[id]).filter(u => {
      if (kind === 'day') return effAir(u) > 0 && (u.type === 'air' || isCarrier(u)); // 7.41, 7.51
      return u.type === 'ship' && effGun(u) > 0; // 7.42（空母は撃つか選ぶ）
    }).map(u => u.id);
  }

  // 夜の撃てる相手の決まり（7.421〜7.424）を確かめる
  function nightTargetsOK(S, targets, defSet, defFiring) {
    const ships = defSet.filter(id => S.U[id].type === 'ship');
    const tset = new Set(targets);
    for (const id of targets) {
      const u = S.U[id];
      if (u.type === 'air') return '夜は基地航空隊を撃てない'; // 7.424
      if (u.type === 'ship' && isCarrier(u) && !defFiring.includes(id)) {
        if (!defFiring.every(f => tset.has(f))) return '撃たない空母を撃つには、撃っている艦を全部撃つ'; // 7.422
      }
      if (u.type === 'amph' && !ships.every(f => tset.has(f))) return '上陸部隊を撃つには、艦を全部撃つ'; // 7.423
    }
    return null;
  }

  // 一回の撃ち合い。結果はまとめて最後に入る（7.34〜7.36）
  function* action(S, kind, sea, sets, ctx) {
    const eff = {};
    const firingCarriers = { J: [], A: [] };
    const kamikaze = [];
    if (kind === 'night') { // 7.421 連合軍は撃つ空母を先に言う
      const cv = sets.A.filter(id => isCarrier(S.U[id]) && effGun(S.U[id]) > 0);
      if (cv.length) {
        const c = yield ask('A', 'nightCarriers', { carriers: cv, sea }, c => (c && Array.isArray(c.fire) && c.fire.every(x => cv.includes(x)) ? null : 'fire が正しくない'));
        firingCarriers.A = c.fire.slice();
      }
    }
    if (kind === 'day' && S.opts.r19 && S.turn === 9 && !ctx.raid) { // 19.22 特攻する空母を言う
      const cv = sets.J.filter(id => isCarrier(S.U[id]) && effAir(S.U[id]) > 0);
      if (cv.length) {
        const c = yield ask('J', 'kamikaze', { carriers: cv }, c => (c && Array.isArray(c.ids) && c.ids.every(x => cv.includes(x)) ? null : 'ids が正しくない'));
        kamikaze.push(...c.ids);
      }
    }
    const jFired = [];
    for (const side of ['J', 'A']) {
      const def = enemy(side);
      let atk = (ctx.attackers && ctx.attackers[side]) || attackersOf(S, sets[side], kind);
      atk = atk.filter(id => S.U[id] && S.U[id].loc !== 'sunk');
      if (!atk.length) continue;
      let tg = (ctx.targets && ctx.targets[def]) || sets[def].slice();
      if (kind === 'night') tg = tg.filter(id => S.U[id].type !== 'air');
      if (!tg.length) continue;
      const mustNight = kind === 'night' ? atk.filter(id => !isCarrier(S.U[id])) : [];
      let defFiring = [];
      if (kind === 'night') {
        if (def === 'A') defFiring = sets.A.filter(id => S.U[id].type === 'ship' && ((!isCarrier(S.U[id]) && effGun(S.U[id]) > 0) || firingCarriers.A.includes(id)));
        else defFiring = jFired.slice();
      }
      let cmd;
      if (ctx.preset && ctx.preset[side]) cmd = { assign: ctx.preset[side] };
      else {
        cmd = yield ask(side, 'attack', { kind, sea, attackers: atk, targets: tg, must: mustNight, defFiring, raid: !!ctx.raid }, c => {
          if (!c || typeof c.assign !== 'object') return 'assign がない';
          for (const a in c.assign) {
            if (!atk.includes(a)) return a + ' は撃てない';
            if (!tg.includes(c.assign[a])) return c.assign[a] + ' は撃てない相手';
          }
          for (const a of mustNight) if (!c.assign[a]) return a + ' は撃たないといけない'; // 7.42
          if (kind === 'night') return nightTargetsOK(S, Object.values(c.assign), sets[def], defFiring);
          return null;
        });
      }
      for (const a in cmd.assign) {
        const t = cmd.assign[a];
        if (!S.U[t] || !tg.includes(t)) continue; // 20.51 来なかった相手には撃たない
        if (side === 'J') jFired.push(a);
        resolveShots(S, S.U[a], S.U[t], kind, ctx, eff, kamikaze.includes(a));
      }
    }
    applyEffects(S, eff, ctx);
    for (const id of kamikaze) { S.U[id].loc = 'gone'; log(S, id + ' 特攻で除く'); }
    if (S.opts.r19 && S.turn === 9 && kind === 'day') // 19.21 基地航空隊の特攻
      for (const id of sets.J) if (S.U[id].type === 'air' && S.U[id].flags.shot) { eliminate(S, S.U[id], '特攻'); }
    for (const id of [...sets.J, ...sets.A]) if (S.U[id]) delete S.U[id].flags.shot;
    yield* flushDisabled(S, sea, ctx);
  }

  function resolveShots(S, a, t, kind, ctx, eff, kami) {
    const n = kind === 'day' ? effAir(a) : (a.type === 'sub' ? 1 : effGun(a));
    let bonus = false;
    if (t.type !== 'air') { // 7.53, 12.22
      if (kind === 'day') bonus = a.type === 'ship' && a.airB; // 12.21 基地航空隊はボーナスなし
      else bonus = gunBonus(S, a);
    }
    if (kami || (S.opts.r19 && S.turn === 9 && a.type === 'air' && a.side === 'J')) bonus = t.type !== 'air'; // 19.21, 19.22, 12.22
    const raidShot = !!ctx.raid && a.side === ctx.raid; // 9.21, 9.22 は空襲する側の撃ち方だけ
    const add = (bonus ? 1 : 0) + (ctx.plus || 0);
    a.flags.shot = true;
    const e = eff[t.id] || (eff[t.id] = { dmg: 0, dis: false });
    const rolls = [];
    for (let i = 0; i < n; i++) {
      const r = die(S) + add;
      let rs = String(r); // 記録用（6以上は「目(損害)」と書く）
      if (r >= 6) { // 7.55
        let d;
        if (raidShot && t.type === 'amph') d = 1; // 9.22
        else {
          d = die(S);
          if (S.opts.r22 && damageControl(S, t)) d = Math.max(0, d - 1); // 22
        }
        e.dmg += d;
        rs += '(' + d + ')';
      } else if (r === 5 && t.type !== 'air' && !raidShot) e.dis = true; // 7.54, 9.21, 12.23
      rolls.push(rs);
    }
    log(S, a.id + '→' + t.id + ' [' + rolls.join(',') + ']');
  }
  function damageControl(S, t) { // 22
    if (t.type !== 'ship') return false;
    if (t.id === 'Taiho' || t.id === 'Shinano') return true;
    if (t.nat === 'BR' && t.air > 0 && t.gun === 0 && t.armor === 2 && t.speed === 7) return true;
    if (S.turn >= 4 && t.nat === 'US' && t.air === 4) return true;
    return false;
  }

  function applyEffects(S, eff, ctx) { // 7.6
    for (const id in eff) {
      const u = S.U[id], e = eff[id];
      u.dmg += e.dmg;
      const inP = !!portOf(u);
      let sunk;
      if (u.type === 'air') sunk = u.dmg >= u.armor; // 7.552, 12.25
      else if (inP && u.type === 'ship') sunk = u.dmg > 2 * u.armor; // 9.23
      else sunk = u.dmg > u.armor; // 7.551
      if (sunk) { eliminate(S, u, '撃沈'); continue; }
      if (e.dis && !inP && u.type !== 'air') { u.dis = true; u.flags.disNow = true; } // 7.62
      if (e.dmg || e.dis) log(S, u.id + ' 損害' + u.dmg + (e.dis ? ' 行動不能' : ''));
    }
    checkResting(S);
  }

  function* flushDisabled(S, sea, ctx) { // 7.62 行動不能は港へ
    const list = Object.values(S.U).filter(u => u.flags.disNow).map(u => { delete u.flags.disNow; return { id: u.id, seas: [seaOf(u) || sea] }; });
    if (list.length) yield* doReturns(S, list);
  }

  // 一ラウンド（5.32〜5.37）
  function* combatRound(S, sea, sets, ctx) {
    const dn = yield* dayNight(S, sea, ctx, sets);
    const kinds = dn === 'both' ? ['day', 'night'] : [dn];
    for (const k of kinds) {
      const live = {
        J: sets.J.filter(id => S.U[id].loc === 'S:' + sea),
        A: sets.A.filter(id => S.U[id].loc === 'S:' + sea),
      };
      if (!live.J.length || !live.A.length) break;
      yield* action(S, k, sea, live, ctx);
      ctx = Object.assign({}, ctx, { preset: null, plus: 0, targets: null, forceDay: false }); // 20.5 は最初の一回だけ
    }
    S.rounds = (S.rounds || 0) + 1;
  }

  // 潜水艦の攻撃（16章）
  function* subAttack(S, sea) {
    const sub = Object.values(S.U).find(u => u.type === 'sub' && u.loc === 'S:' + sea && !u.flags.attacked);
    if (!sub) return;
    const tg = atSea(S, sea, enemy(sub.side)).filter(u => u.type === 'ship' || u.type === 'amph').map(u => u.id);
    if (!tg.length) return;
    const c = yield ask(sub.side, 'subAttack', { id: sub.id, sea, targets: tg }, c => (c && (c.none || tg.includes(c.target)) ? null : '相手が正しくない'));
    if (c.none) return;
    const eff = {};
    resolveShots(S, sub, S.U[c.target], 'night', {}, eff); // 16.2 一発、ボーナスあり、すぐ効く
    applyEffects(S, eff, {});
    sub.flags.attacked = true; sub.loc = 'P:' + sub.home; // 16.3
    yield* flushDisabled(S, sea, {});
  }

  // 上陸（13.3, 13.4）
  function* landings(S, sea, forced) {
    for (const side of ['J', 'A']) {
      const amph = atSea(S, sea, side).filter(u => u.type === 'amph' && !u.flags.retreated && !u.dis);
      if (!amph.length) continue;
      const ids = amph.map(u => u.id);
      const opts = PORT_IDS.filter(p => PORTS[p].seas.includes(sea) && (own(S, p) === side || !PORTS[p].major)); // 13.3
      if (!opts.length) continue;
      const c = yield ask(side, 'land', { units: ids, sea, ports: opts, mustLeave: !!forced }, c => {
        if (!c || typeof c.land !== 'object') return 'land がない';
        for (const id in c.land) { if (!ids.includes(id)) return id + ' は上陸できない'; if (!opts.includes(c.land[id])) return c.land[id] + ' に上陸できない'; }
        return null;
      });
      for (const id in c.land) yield* landOne(S, S.U[id], c.land[id]);
    }
  }
  function* landOne(S, u, p) {
    const side = u.side;
    if (own(S, p) === side) { u.loc = 'P:' + p; log(S, u.id + ' ' + p + ' に上陸'); return; }
    // 13.41 敵の基地へ上陸（侵攻）
    const defAmph = inPort(S, p, enemy(side)).filter(x => x.type === 'amph');
    if (defAmph.length) {
      eliminate(S, defAmph[0], p + ' で侵攻を受けた');
      eliminate(S, u, p + ' へ侵攻');
      return;
    }
    eliminate(S, u, p + ' へ侵攻し占領');
    S.own[p] = side;
    S.invaded[p] = side;
    log(S, p + ' を ' + side + ' が占領');
    yield* afterCapture(S, p, enemy(side));
  }
  // 港・基地が取られた時（14.3, 9.231, 12.24）
  function* afterCapture(S, p, loser) {
    const list = [];
    for (const u of inPort(S, p, loser)) {
      if (resting(u)) { eliminate(S, u, '港を取られて着底艦を失う'); continue; } // 9.231
      list.push({ id: u.id, seas: PORTS[p].seas.slice() }); // 10.3
      u.loc = 'S:' + PORTS[p].seas[0];
    }
    if (list.length) yield* doReturns(S, list);
    yield* airCheck(S, loser);
  }
  function* airCheck(S, side) { // 12.24 基地のない海の基地航空隊は帰る
    const list = Object.values(S.U).filter(u => u.side === side && u.type === 'air' && seaOf(u) && !friendlyBaseTouching(S, seaOf(u), side))
      .map(u => ({ id: u.id, seas: [seaOf(u)] }));
    if (list.length) yield* doReturns(S, list);
  }

  // 退却と追撃（8章）
  function* retreatStep(S, sea, ctx) {
    const sides = ['J', 'A'].filter(s => atSea(S, sea, s).length);
    if (sides.length < 2) return;
    const ret = {};
    for (const side of ['J', 'A']) {
      if (ctx.noRetreat && ctx.noRetreat[side]) { ret[side] = null; continue; }
      const mine = atSea(S, sea, side).filter(u => u.type === 'ship' || u.type === 'amph').map(u => u.id);
      const forced = ctx.forceRetreat && ctx.forceRetreat[side];
      const c = forced ? { retreat: true, groups: [mine] } : yield ask(side, 'retreat', { sea, units: mine, other: ret.J ? 'retreating' : null }, c => {
        if (!c) return '命令がない';
        if (!c.retreat) return null;
        if (!Array.isArray(c.groups)) return 'groups がない';
        const all = [].concat(...c.groups);
        if (all.length !== mine.length || !mine.every(id => all.includes(id))) return '退く駒を全部、組に分ける'; // 8.32
        if (c.groups.some(g => !g.length)) return '空の組がある';
        return null;
      });
      ret[side] = c.retreat ? c.groups.map(g => g.slice()) : null;
    }
    for (const side of ['J', 'A']) {
      if (!ret[side]) continue;
      log(S, sea + ' ' + (side === 'J' ? '日本' : '連合') + ' が退く');
      const air = atSea(S, sea, side).filter(u => u.type === 'air').map(u => ({ id: u.id, seas: [sea] })); // 8.2
      for (const g of ret[side]) for (const id of g) { const u = S.U[id]; u.flags.retreated = true; if (u.type === 'ship') u.mode = 'raid'; }
      if (air.length) yield* doReturns(S, air);
    }
    if (ret.J && ret.A) { // 両方退く: 追撃なし
      yield* doReturns(S, [].concat(...ret.J, ...ret.A).map(id => ({ id, seas: [sea] })));
      return;
    }
    const rs = ret.J ? 'J' : ret.A ? 'A' : null;
    if (!rs) return;
    const ps = enemy(rs);
    const groups = ret[rs];
    const speedG = g => Math.min(...g.map(id => speedOf(S.U[id])));
    const pursuers = (ctx.noPursue && ctx.noPursue[ps]) ? [] : atSea(S, sea, ps).filter(u => u.type === 'ship' && !u.flags.noPursue && !u.flags.retreated).map(u => u.id);
    let assign = {};
    if (pursuers.length) {
      const c = yield ask(ps, 'pursue', { sea, pursuers, groups, groupSpeed: groups.map(speedG) }, c => {
        if (!c || typeof c.assign !== 'object') return 'assign がない';
        for (const id in c.assign) {
          if (!pursuers.includes(id)) return id + ' は追えない';
          const gi = c.assign[id];
          if (!groups[gi]) return '組の番号が正しくない';
          if (speedOf(S.U[id]) < speedG(groups[gi])) return id + ' は遅くて追えない'; // 8.33
        }
        return null;
      });
      assign = c.assign;
    }
    for (const id of pursuers) { if (assign[id] === undefined) S.U[id].flags.noPursue = true; else S.U[id].flags.pursued = true; } // 8.34, 9.12
    const queue = groups.map((g, i) => ({ g: g.slice(), p: Object.keys(assign).filter(id => assign[id] === i) }));
    while (queue.length) {
      const b = queue.shift();
      yield* pursuitBattle(S, sea, rs, b, queue, ctx);
    }
  }

  function* pursuitBattle(S, sea, rs, b, queue, ctx) {
    const ps = enemy(rs);
    const here = id => S.U[id].loc === 'S:' + sea;
    for (;;) {
      b.g = b.g.filter(here); b.p = b.p.filter(here);
      if (!b.g.length) return; // 8.45
      if (!b.p.length || (ctx.ph && S.phRounds >= 2 && ps === 'J')) { // 8.44, 18.33
        yield* doReturns(S, b.g.map(id => ({ id, seas: [sea] })));
        return;
      }
      const sets = rs === 'J' ? { J: b.g, A: b.p } : { J: b.p, A: b.g };
      yield* combatRound(S, sea, sets, { pursuit: true });
      if (ctx.ph) S.phRounds++;
      yield* subAttack(S, sea);
      b.g = b.g.filter(here); b.p = b.p.filter(here);
      if (!b.g.length) return;
      if (!b.p.length) continue;
      // 8.42 組を分ける
      const c1 = yield ask(rs, 'split', { sea, group: b.g }, c => {
        if (!c) return '命令がない';
        if (!c.groups) return null;
        const all = [].concat(...c.groups);
        if (all.length !== b.g.length || !b.g.every(id => all.includes(id)) || c.groups.some(g => !g.length)) return '組の分け方が正しくない';
        return null;
      });
      const subs = c1.groups ? c1.groups.map(g => g.slice()) : [b.g];
      const speedG = g => Math.min(...g.map(id => speedOf(S.U[id])));
      // 8.43 追うのをやめるか、どの組を追うか
      const c2 = yield ask(ps, 'pursueNext', { sea, pursuers: b.p, groups: subs, groupSpeed: subs.map(speedG) }, c => {
        if (!c || typeof c.assign !== 'object') return 'assign がない';
        for (const id in c.assign) {
          if (!b.p.includes(id)) return id + ' は追っていない';
          const gi = c.assign[id];
          if (!subs[gi]) return '組の番号が正しくない';
          if (speedOf(S.U[id]) < speedG(subs[gi])) return id + ' は遅くて追えない';
        }
        return null;
      });
      const nexts = subs.map((g, i) => ({ g, p: b.p.filter(id => c2.assign[id] === i) }));
      for (const id of b.p) if (c2.assign[id] === undefined) S.U[id].flags.noPursue = true;
      b.g = nexts[0].g; b.p = nexts[0].p;
      for (let i = 1; i < nexts.length; i++) queue.push(nexts[i]);
    }
  }

  // 空襲（9章）。side の空母が sea から港・基地を撃つ
  function* airRaids(S, sea, side, ctx) {
    const cv = atSea(S, sea, side).filter(u => isCarrier(u) && effAir(u) > 0 && !u.flags.pursued && !u.dis).map(u => u.id); // 9.11, 9.12
    if (!cv.length) return;
    const tgt = p => inPort(S, p, enemy(side)).filter(u => !foughtNow(S, u.id)); // このターンにどこかで戦って港へ入った駒は撃てない
    const ports = PORTS_TOUCHING(sea).filter(p => own(S, p) === enemy(side) && !S.raided[p + '|' + sea] && tgt(p).length); // 9.4
    if (!ports.length) return;
    const c = yield ask(side, 'airRaid', { sea, carriers: cv, ports }, c => {
      if (!c || typeof c.assign !== 'object') return 'assign がない';
      for (const id in c.assign) { if (!cv.includes(id)) return id + ' は空襲できない'; if (!ports.includes(c.assign[id])) return c.assign[id] + ' は空襲できない'; }
      return null;
    });
    const by = {};
    for (const id in c.assign) (by[c.assign[id]] = by[c.assign[id]] || []).push(id);
    for (const p in by) {
      S.raided[p + '|' + sea] = true;
      log(S, sea + ' から ' + p + ' を空襲');
      yield* raidRounds(S, sea, side, by[p], () => tgt(p).map(u => u.id), ctx.raidRounds || 2, {});
    }
  }
  const PORTS_TOUCHING = sea => PORT_IDS.filter(p => PORTS[p].seas.includes(sea));
  // 攻撃を受けるのは一度＋追撃（ユーザーの指示 12/30）: そのターンに戦った駒の印
  function markFought(S, id) { if (!S.fought || S.fought.t !== S.turn) S.fought = { t: S.turn, ids: {} }; S.fought.ids[id] = true; }
  function foughtNow(S, id) { return !!(S.fought && S.fought.t === S.turn && S.fought.ids[id]); }

  // 空襲の回（9.2）。targetsFn は毎回の相手
  function* raidRounds(S, sea, side, carriers, targetsFn, n, extra) {
    for (let r = 1; r <= n; r++) {
      const tg = targetsFn();
      if (!tg.length) return;
      const atk = carriers.filter(id => S.U[id].loc !== 'sunk' && S.U[id].loc !== 'R' && effAir(S.U[id]) > 0);
      if (!atk.length) return;
      const sets = side === 'J' ? { J: atk, A: tg } : { J: tg, A: atk };
      const ctx = { raid: side, attackers: { [side]: atk, [enemy(side)]: [] }, targets: { [enemy(side)]: tg, [side]: [] } };
      if (extra.plusFirst && r === 1) ctx.plus = 1; // 20.3
      if (extra.counter && r >= 2) { // 20.4 第7空軍の反撃
        const a = extra.counter().filter(id => S.U[id].loc !== 'R');
        if (a.length) { ctx.attackers[enemy(side)] = a; ctx.targets[side] = extra.counterTargets(); sets[enemy(side)] = sets[enemy(side)].concat(a); }
      }
      yield* action(S, 'day', sea, sets, ctx);
    }
  }

  // 一つの海域の戦い（7.1, 5.3〜5.5）
  function* fightArea(S, sea, ctx) {
    ctx = ctx || {};
    S.rounds = 0;
    const fought = new Set(); // この海域の戦いで撃ち合った駒（追撃も含む）。攻撃を受けるのは一度＋追撃だけ（ユーザーの指示 12/30）
    for (;;) {
      const J = atSea(S, sea, 'J').map(u => u.id), A = atSea(S, sea, 'A').map(u => u.id);
      if (!J.length || !A.length) break;
      for (const id of J.concat(A)) { fought.add(id); markFought(S, id); }
      yield* combatRound(S, sea, { J, A }, ctx);
      ctx = Object.assign({}, ctx, { forceDay: false, preset: null });
      yield* subAttack(S, sea); // 7.81
      yield* retreatStep(S, sea, {}); // 7.82
      yield* landings(S, sea); // 7.83
    }
    // 7.9 勝った側の空襲、その後の上陸（13.32）
    for (const side of ['J', 'A']) if (atSea(S, sea, side).length) yield* airRaids(S, sea, side, { exclude: fought });
    yield* landings(S, sea);
  }

  // ---------- 1ターンの奇襲（18章, 20章） ----------
  function* surprise(S) {
    const sea = 'HAW';
    const r20 = !!S.opts.r20;
    // 18.2 真珠湾への空襲（2回）
    const jcv = () => atSea(S, sea, 'J').filter(u => isCarrier(u)).map(u => u.id);
    if (jcv().length) {
      log(S, '真珠湾への奇襲');
      yield* raidRounds(S, sea, 'J', jcv(), () => inPort(S, 'PEA', 'A').map(u => u.id), 2, {
        plusFirst: r20,
        counter: r20 ? () => inPort(S, 'PEA', 'A').filter(u => u.id === '7th A.F.').map(u => u.id) : null, // 20.4
        counterTargets: () => atSea(S, sea, 'J').map(u => u.id),
      });
    }
    // 18.21 残るか退くか
    let stay = false;
    if (atSea(S, sea, 'J').length) {
      const c = yield ask('J', 'phStay', {}, c => (c && typeof c.stay === 'boolean' ? null : 'stay がない'));
      stay = c.stay;
      if (!stay) yield* doReturns(S, atSea(S, sea, 'J').map(u => ({ id: u.id, seas: [sea] })));
    }
    // 20.51 位置不確定の組を振る前に、空母の相手を決める
    let preset = null;
    if (stay && r20) {
      const cv = jcv();
      const cand = [...atSea(S, sea, 'A'), ...inPort(S, 'PEA', 'A'), ...Object.values(S.U).filter(u => String(u.loc).startsWith('LU:'))]
        .filter(u => u.type !== 'sub').map(u => u.id);
      const c = yield ask('J', 'phTargets', { carriers: cv, targets: cand }, c => {
        if (!c || typeof c.assign !== 'object') return 'assign がない';
        for (const a in c.assign) { if (!cv.includes(a)) return a + ' は空母でない'; if (!cand.includes(c.assign[a])) return c.assign[a] + ' は相手にできない'; }
        return null;
      });
      preset = c.assign;
    }
    // 18.22 位置不確定の組
    for (const g of ['W', 'X', 'Y', 'Z']) {
      const d = die(S);
      const us = Object.values(S.U).filter(u => u.loc === 'LU:' + g);
      for (const u of us) {
        if (d === 1) { u.loc = 'S:CPO'; u.mode = 'patrol'; u.flags.frozen = true; }
        else if (d <= 3) { u.loc = 'S:HAW'; u.mode = 'patrol'; u.flags.frozen = true; }
        else { u.loc = 'pool'; u.arrive = 2; }
      }
      log(S, '位置不確定 ' + g + ' の目 ' + d + ' → ' + (d === 1 ? '中部太平洋' : d <= 3 ? 'ハワイ諸島' : '2ターンに真珠湾'));
    }
    // 18.23 真珠湾の生き残りはハワイ諸島へ
    for (const u of inPort(S, 'PEA', 'A')) {
      if (u.type === 'ship' && u.dmg > u.armor) continue;
      if (u.type === 'ship' || u.type === 'air') { u.loc = 'S:HAW'; if (u.type === 'ship') u.mode = 'patrol'; u.flags.frozen = true; }
    }
    // 9.3 空襲の後に港へ帰った艦は、そのターンの空襲では撃てない（12/30）
    const wasOut = new Set(Object.values(S.U).filter(u => u.side === 'A' && u.loc === 'S:' + sea).map(u => u.id));
    for (const id of wasOut) markFought(S, id);
    const phT = () => inPort(S, 'PEA', 'A').filter(u => !wasOut.has(u.id));
    yield* subAttack(S, sea); // 18.24
    // 18.25 連合軍は退ける（追撃されない）
    if (atSea(S, sea, 'A').length && atSea(S, sea, 'J').length) {
      const c = yield ask('A', 'phRetreat', {}, c => (c && typeof c.retreat === 'boolean' ? null : 'retreat がない'));
      if (c.retreat) {
        for (const u of atSea(S, sea, 'A')) u.flags.retreated = true;
        yield* doReturns(S, atSea(S, sea, 'A').map(u => ({ id: u.id, seas: [sea] })));
      }
    }
    // 18.3 残ったら、あと2回
    S.phRounds = 0;
    if (stay) {
      for (let k = 1; k <= 2; k++) {
        if (!atSea(S, sea, 'J').length) break;
        if (atSea(S, sea, 'A').length) { // 18.31 普通の戦闘
          const J = atSea(S, sea, 'J').map(u => u.id), A = atSea(S, sea, 'A').map(u => u.id);
          const ctx = { ph: true };
          if (k === 1 && r20) { // 20.5 最初は昼、決めておいた相手。20.52 真珠湾の中も撃てる
            ctx.forceDay = true;
            const valid = {};
            const okT = [...A, ...phT().map(u => u.id)];
            for (const a in preset) if (okT.includes(preset[a])) valid[a] = preset[a];
            ctx.preset = { J: valid };
            ctx.targets = { A: okT, J: J };
          }
          yield* combatRound(S, sea, { J, A }, ctx);
          S.phRounds++;
          yield* subAttack(S, sea);
          const before = atSea(S, sea, 'J').length;
          yield* retreatStep(S, sea, { ph: true, forceRetreat: k === 2 ? { J: true } : null }); // 18.33
          // 18.32 連合軍が退いたら、追わなかった空母は1回空襲できる
          if (atSea(S, sea, 'J').length && !atSea(S, sea, 'A').length && before) {
            const cv = jcv().filter(id => !S.U[id].flags.pursued);
            if (cv.length && phT().length)
              yield* raidRounds(S, sea, 'J', cv, () => phT().map(u => u.id), 1, {});
          }
        } else { // 18.31 連合軍がいなければ空襲の回
          const cv = jcv().filter(id => !S.U[id].flags.pursued); // 9.12
          if (cv.length && phT().length) {
            const ctx = {};
            if (k === 1 && r20 && preset) { // 20.51 決めておいた相手で
              const okT = phT().map(u => u.id);
              const valid = {}; for (const a in preset) if (okT.includes(preset[a])) valid[a] = preset[a];
              yield* action(S, 'day', sea, { J: cv, A: okT }, { raid: 'J', attackers: { J: cv, A: [] }, targets: { A: okT, J: [] }, preset: { J: valid } });
            } else yield* raidRounds(S, sea, 'J', cv, () => phT().map(u => u.id), 1, {});
          }
          S.phRounds++;
        }
      }
      // 18.33 2回の後、日本は退く。連合軍は追える
      if (atSea(S, sea, 'J').length) {
        if (atSea(S, sea, 'A').length) yield* retreatStep(S, sea, { forceRetreat: { J: true } });
        else yield* doReturns(S, atSea(S, sea, 'J').map(u => ({ id: u.id, seas: [sea] })));
      }
    }
    // 残った連合軍がいれば、そのまま（戦いは終わり）。空襲の後の上陸はなし
  }

  function* indonesia(S) { // 18.4, 18.5
    const sea = 'IND';
    const atk = atSea(S, sea, 'J').filter(u => (isCarrier(u) && effAir(u) > 0) || u.type === 'air').map(u => u.id); // 18.41
    if (atk.length && atSea(S, sea, 'A').length) {
      log(S, 'インドネシアへの奇襲');
      for (let r = 1; r <= 2; r++) {
        const tg = atSea(S, sea, 'A').map(u => u.id); // 18.42
        const a = atk.filter(id => S.U[id].loc === 'S:' + sea);
        if (!tg.length || !a.length) break;
        yield* action(S, 'day', sea, { J: a, A: tg }, { raid: 'J', attackers: { J: a, A: [] }, targets: { A: tg, J: [] } }); // 18.43
      }
    }
    yield* fightArea(S, sea, {}); // 18.5
  }

  // 戦いの段（5.3〜5.6）
  function needsCombat(S, sea) {
    const J = atSea(S, sea, 'J'), A = atSea(S, sea, 'A');
    if (J.length && A.length) return true;
    const side = J.length ? 'J' : A.length ? 'A' : null;
    if (!side) return false;
    const mine = side === 'J' ? J : A;
    if (mine.some(u => u.type === 'amph')) return true; // 7.11
    if (mine.some(u => isCarrier(u) && effAir(u) > 0) &&
      PORTS_TOUCHING(sea).some(p => own(S, p) === enemy(side) && !S.raided[p + '|' + sea] && inPort(S, p, enemy(side)).length)) return true;
    return false;
  }
  function* combatPhase(S) {
    S.raided = {};
    S.hold = [];
    const done = new Set();
    if (S.turn === 1) { // 18.13, 18.14
      yield* surprise(S); done.add('HAW');
      yield* indonesia(S); done.add('IND');
    }
    for (;;) {
      const cand = SEA_IDS.filter(s => !done.has(s) && needsCombat(S, s));
      if (!cand.length) break;
      let sea = cand[0];
      if (cand.length > 1) {
        const c = yield ask('J', 'area', { seas: cand }, c => (c && cand.includes(c.sea) ? null : '海域が正しくない')); // 5.31, 7.1
        sea = c.sea;
      }
      done.add(sea);
      yield* fightArea(S, sea, {});
    }
    // 5.6 まだ海にいる潜水艦は攻撃してから帰る
    for (const u of Object.values(S.U)) if (u.type === 'sub' && seaOf(u)) {
      yield* subAttack(S, seaOf(u));
      if (seaOf(u)) u.loc = 'P:' + u.home;
    }
    // 帰還待ちの駒を、まとめて港へ
    const held = S.hold; S.hold = null;
    const back = [];
    for (const id of held) { const u = S.U[id]; if (!String(u.loc).startsWith('W:')) continue; const seas = u.flags.waitSeas || [u.loc.slice(2)]; u.loc = 'S:' + u.loc.slice(2); delete u.flags.waitSeas; back.push({ id, seas }); }
    if (back.length) yield* doReturns(S, back);
  }

  // ---------- ターンの終わり（5.7, 14章, 15章） ----------
  function captureCheck(S, before, after) { // 5.72, 14.1, 14.2
    const changed = [];
    for (const p of PORT_IDS) {
      const seas = PORTS[p].seas;
      for (const side of ['J', 'A']) {
        if (own(S, p) === side) continue;
        if (seas.every(s => before[s] === side && after[s] === side)) { changed.push([p, side]); }
      }
    }
    return changed;
  }
  function* endTurn(S) {
    const before = Object.assign({}, S.ctrl);
    const after = {};
    for (const s of SEA_IDS) { // 15.3
      after[s] = null;
      for (const side of ['J', 'A'])
        if (atSea(S, s, side).some(u => (u.type === 'ship' && u.mode === 'patrol') || u.type === 'air')) after[s] = side;
    }
    let pj = 0, pa = 0;
    for (const s of SEA_IDS) { if (after[s] === 'J') pj += SEAS[s].J; if (after[s] === 'A') pa += SEAS[s].A; } // 15.4
    if (S.opts.r19) { if (after.JAP === 'J') pj++; if (after.IND === 'J') pj++; } // 19.3
    S.poc = Math.max(-29, Math.min(29, S.poc + pj - pa)); // 2.5
    S.pocHist.push({ turn: S.turn, J: pj, A: pa, total: S.poc });
    log(S, '得点 日本' + pj + ' 連合' + pa + ' 合計' + S.poc);
    S.ctrl = after; // 5.71
    for (const [p, side] of captureCheck(S, before, after)) { // 5.72
      if (own(S, p) === side) continue;
      const loser = own(S, p);
      S.own[p] = side; log(S, p + ' が囲まれて ' + side + ' のものに');
      yield* afterCapture(S, p, loser);
    }
    // 5.73 海に残った上陸部隊
    for (const s of SEA_IDS) if (atSea(S, s).some(u => u.type === 'amph')) yield* landings(S, s, true);
    for (const [p, side] of captureCheck(S, before, after)) { // 14.2
      if (own(S, p) === side) continue;
      const loser = own(S, p);
      S.own[p] = side; log(S, p + ' を取り返す');
      yield* afterCapture(S, p, loser);
    }
    // 5.74 海にいる駒は全部港へ（日本が先）
    const list = Object.values(S.U).filter(u => seaOf(u) && u.type !== 'sub').map(u => ({ id: u.id, seas: [seaOf(u)] }));
    yield* doReturns(S, list);
    for (const u of Object.values(S.U)) { u.dis = false; u.flags = {}; if (u.type === 'ship') u.mode = null; }
    S.invaded = {};
  }

  // ---------- 最初の配置（4.2, 4.3） ----------
  function* setup(S) {
    for (const u of Object.values(S.U)) {
      if (u.side === 'J' && u.arrive === 1 && u.type !== 'sub') u.loc = 'P:YOK';
      if (u.side === 'A' && u.arrive === 1 && u.start) {
        u.loc = u.start;
        if (u.start.startsWith('S:')) { if (u.type === 'ship') u.mode = 'patrol'; }
      }
    }
    for (const s of D.START_CTRL.J.seas) S.ctrl[s] = 'J';
    for (const s of D.START_CTRL.A.seas) S.ctrl[s] = 'A';
    for (const p of D.START_CTRL.J.ports) S.own[p] = 'J';
    for (const p of D.START_CTRL.A.ports) S.own[p] = 'A';
    // 4.2 真珠湾攻撃部隊（速力5以上。選択ルール20なら10隻まで）
    const elig = Object.values(S.U).filter(u => u.side === 'J' && u.type === 'ship' && u.loc === 'P:YOK' && u.speed >= 5).map(u => u.id);
    const max = S.opts.r20 ? 10 : 99;
    const c = yield ask('J', 'phRaid', { eligible: elig, max }, c => {
      if (!c || !Array.isArray(c.ids)) return 'ids がない';
      if (c.ids.length > max) return max + '隻まで'; // 20.2
      if (!c.ids.every(id => elig.includes(id))) return '速力5以上の横須賀の艦だけ';
      if (new Set(c.ids).size !== c.ids.length) return '同じ艦が二回';
      return null;
    });
    for (const id of c.ids) { const u = S.U[id]; u.loc = 'S:HAW'; u.mode = 'raid'; u.flags.frozen = true; } // 18.11
  }
  function freezeTurn1(S) { // 18.11, 18.12
    const free = ['Houston', 'Exeter', 'De Ruyter', 'Australia', 'Canberra'];
    for (const u of Object.values(S.U)) if (u.side === 'A' && !free.includes(u.id)) u.flags.frozen = true;
  }

  function* main(S) {
    yield* setup(S);
    for (S.turn = 1; S.turn <= S.lastTurn; S.turn++) {
      yield* startTurn(S);
      if (S.turn === 1) {
        const ph = Object.values(S.U).filter(u => u.flags.frozen).map(u => u.id);
        freezeTurn1(S);
        for (const id of ph) S.U[id].flags.frozen = true;
      }
      yield* movement(S);
      yield* combatPhase(S);
      yield* endTurn(S);
    }
    S.over = true;
    S.winner = S.poc > 0 ? 'J' : S.poc < 0 ? 'A' : 'draw';
    log(S, '終わり 得点' + S.poc + ' 勝ち ' + S.winner);
  }

  // ---------- 外から使う ----------
  function newGame(opts) {
    opts = Object.assign({ seed: 1, r19: false, r20: false, r21: false, r22: false }, opts || {});
    const S = {
      opts, U: makeUnits(), ctrl: {}, own: {}, turn: 0, poc: 0, pocHist: [], log: [], raided: {}, invaded: {},
      lastTurn: opts.r19 ? 9 : 8, over: false, winner: null,
    };
    S.rnd = mulberry(opts.seed >>> 0);
    for (const s of SEA_IDS) S.ctrl[s] = null;
    const g = { opts, cmds: [], S, gen: main(S), req: null };
    const r = g.gen.next();
    g.req = r.done ? null : r.value;
    return g;
  }
  function pending(g) { return g.req ? { side: g.req.side, type: g.req.type, data: g.req.data } : null; }
  function apply(g, cmd) {
    if (!g.req) return { ok: false, err: '終わっている' };
    const err = g.req.check(cmd);
    if (err) return { ok: false, err };
    g.cmds.push(JSON.parse(JSON.stringify(cmd)));
    const r = g.gen.next(cmd);
    g.req = r.done ? null : r.value;
    return { ok: true };
  }
  function save(g) { return { opts: g.opts, cmds: g.cmds }; }
  function load(o) {
    const g = newGame(o.opts);
    for (const c of o.cmds) { const r = apply(g, c); if (!r.ok) throw new Error('読み込みで合わない: ' + r.err); }
    return g;
  }

  const VITP = {
    newGame, pending, apply, save, load,
    // AI 用
    SEAS, PORTS, SEA_IDS, PORT_IDS, enemy, seaOf, portOf, isCarrier, atSea, inPort,
    speedOf, effGun, effAir, gunBonus, resting, repairPorts, returnOptions, friendlyBaseTouching, PORTS_TOUCHING,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = VITP;
  else G.VITP = VITP;
})(typeof globalThis !== 'undefined' ? globalThis : this);
