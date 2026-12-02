// uf_ai_flow.js — 作り直し版フローチャート（ユーザーの指示 2026-12-02）
//   手札の型（局面ごとに残す枚数）・死に札・捨てる順、国別の「行動か捨て札か」、士気崩壊での切り替えを AI に入れる。
//   ずる: 手札に引く札（山札の上）は読む。敵の射撃に隠蔽を出すかは判定札を読んで決める。
//         自分の射撃の判定札は読まない（射撃のずるはしない。ユーザーの指示 2026-12-02）
//   uf_ai3.js の後に読み込む。
(function (global) {
  'use strict';
  const GOOD = ['WOODS', 'BUILDINGS', 'BRUSH', 'HILL', 'WALL', 'GULLY'];
  const HARASS = ['WIRE', 'STREAM', 'MARSH', 'MINEFIELD'];
  // 手札の型（手札5枚の場合）。6枚は射撃+1、4枚は隠蔽0
  const CAPS = {
    advance: { move: 2, cover: 1, fire: 1, rally: 0, conceal: 1, harass: 0, smoke: 1 },
    arrive:  { move: 1, cover: 2, fire: 1, rally: 1, conceal: 1, harass: 0, smoke: 1 },
    fight:   { move: 1, cover: 1, fire: 3, rally: 1, conceal: 1, harass: 1, smoke: 0 },
    defense: { move: 1, cover: 1, fire: 2, rally: 1, conceal: 1, harass: 1, smoke: 0 },
  };
  // 局面ごとの役割の大事さ（捨てる順を決める。小さいほど先に捨てる）
  const WEIGHT = {
    advance: { move: 6, cover: 5, fire: 3, conceal: 2, smoke: 2, rally: 1, harass: 1 },
    arrive:  { cover: 6, move: 5, rally: 4, fire: 3, conceal: 2, smoke: 2, harass: 1 },
    fight:   { fire: 6, rally: 4, conceal: 3, cover: 2, harass: 2, move: 1, smoke: 1 },
    defense: { fire: 6, conceal: 4, rally: 4, harass: 3, cover: 2, move: 1, smoke: 1 },
  };
  const ESSENTIAL = { advance: 'move', arrive: 'cover', fight: 'fire', defense: 'fire' };
  // 調整用の値（sim で UF_FLOW_P を渡して比べる）。skip: 行動を止めて捨てる判断を使うか / deadMax: 死に札と数える点の上限
  const P = global.UF_FLOW_P = Object.assign({ skip: false, deadMax: 9, slot: false }, global.UF_FLOW_P || {});

  const st = () => global.state;
  const R = () => global.INFANTRY_RULES;
  const type = c => (c && c.terrain && String(c.terrain.type)) || '';
  const key = () => global.getFactionKey(st().ai);

  /** この AI を使う側か。対戦の検証の時だけ sim が UF_FLOW_SIDE で側を指定する（p1 / p2 / both / none） */
  function sideOn() {
    const s = global.UF_FLOW_SIDE;
    if (s === undefined) return !st().isNight; // 通常の対戦は昼だけこの AI。夜はこれまでの AI のまま
    if (st().isNight) return false;
    const sw = !!(global.__sim && global.__sim.swapped);
    return s === 'both' || (s === 'p1' && sw) || (s === 'p2' && !sw);
  }
  /** 撃たれている側（今の手番でない側）がこの AI か（sim の隠蔽の判断用） */
  function defenderOn() {
    const s = global.UF_FLOW_SIDE;
    if (s === undefined || st().isNight) return false; // 人間との対戦では、撃たれる AI は aiUseConcealment で判断する
    const sw = !!(global.__sim && global.__sim.swapped);
    return s === 'both' || (s === 'p1' && !sw) || (s === 'p2' && sw);
  }

  const alive = g => g && !g.eliminated && g.cards.some(c => R().isAlive(c));
  const unpinned = g => g.cards.filter(c => R().isAlive(c) && !R().isPinned(c) && !(global.AFV && global.AFV.isAfvCard(c))).length;
  const isSniper = c => { const m = (c && c.terrain && c.terrain.modifier) || ''; return m.indexOf('KIA') >= 0 || m.indexOf('PIN') >= 0; };

  // ===== 士気崩壊 =====
  /** あと何人失うとその側が崩壊するか */
  function leftToBreak(side) {
    const lim = global.breakLossLimit(side), init = global.breakForceSize(side);
    if (!init) return 99;
    const aliveNow = (st().groups[side] || []).reduce((t, g) => t + (g ? g.cards.filter(c => R().isAlive(c)).length : 0), 0);
    return lim - (init - aliveNow);
  }

  // ===== 勝利条件の距離 =====
  const uses = ids => ids.some(id => global.ufUsesVictory(st().scenario, id));
  /** その側の勝利に要る距離チットと人数（勝利条件に距離がなければ null） */
  function goalOf(role) {
    if (uses(['A', 'E', 'F', 'K', 'M', 'T', 'U'])) return { dist: 4, need: 4 };
    if (role === 'attacker' && uses(['D', 'H', 'Q'])) return { dist: 5, need: 5 };
    if (role === 'attacker' && uses(['L', 'S', 'P'])) return { dist: 5, need: 4 };
    if (role === 'attacker' && uses(['I'])) return { dist: 5, need: 4 };
    if (role === 'attacker' && uses(['R'])) return { dist: 3, need: 5 }; // R: 距離チット3〜5の1グループに指揮官を含む5人
    return null;
  }
  function mainGroup() {
    let best = null;
    (st().groups.ai || []).forEach((g, i) => {
      if (!alive(g) || (global.AFV && global.AFV.isAfvGroup(g))) return;
      const n = unpinned(g);
      if (!best || n > best.n || (n === best.n && (g.distance || 0) > (best.g.distance || 0))) best = { g, i, n };
    });
    return best;
  }
  /** 敵が次の手番に距離の勝利へ届きそうか */
  function enemyNearWin() {
    const role = st().aiRole === 'attacker' ? 'defender' : st().aiRole === 'defender' ? 'attacker' : null;
    const goal = goalOf(role);
    if (!goal) return false;
    return (st().groups.player || []).some(e => alive(e) && (e.distance || 0) >= goal.dist - 1 && unpinned(e) >= goal.need);
  }

  /** 局面: advance=前進期 / arrive=到達期 / fight=撃ち合い期 / defense=防御期 */
  function phase() {
    if (st().aiRole === 'defender') return 'defense';
    if (leftToBreak('player') <= 2 || leftToBreak('ai') <= 2) return 'fight';
    const goal = goalOf(st().aiRole === 'attacker' ? 'attacker' : null);
    const m = mainGroup();
    if (!goal || !m) return 'fight';
    const gap = goal.dist - (m.g.distance || 0);
    if (gap <= 0) return 'fight';
    const opp = (st().groups.player || [])[m.i];
    if (opp && R().isBlocked && R().isBlocked(m.g, opp)) return 'fight';
    return gap >= 2 ? 'advance' : 'arrive';
  }
  function capsOf(ph) {
    const c = Object.assign({}, CAPS[ph]);
    const hm = (st().ai && st().ai.handMax) || 5;
    if (hm >= 6) c.fire += 1;
    if (hm <= 4) c.conceal = 0;
    return c;
  }

  // ===== 札の役割と死に札 =====
  function roleOf(c) {
    const t = type(c);
    if (global.handCardIsCower(c, 'ai') || t === 'COWER' || t === 'PLAIN') return 'dead';
    if (t === 'HERO') return 'hero';
    if (t.indexOf('FIRE') === 0) return 'fire';
    if (t === 'MOVEMENT') return 'move';
    if (t.indexOf('RALLY') === 0) return 'rally';
    if (t === 'CONCEALED') return 'conceal';
    if (GOOD.indexOf(t) >= 0) return 'cover';
    if (HARASS.indexOf(t) >= 0 || isSniper(c)) return 'harass';
    if (t === 'SMOKE') return 'smoke';
    return 'dead';
  }
  const needOf = c => { const m = (c.terrain.sub || '').match(/FP(.)/); return global.circledToNum((m && m[1]) || ''); };
  const numIn = s => Math.abs(parseInt(String(s || '').replace(/[^\-0-9]/g, ''), 10) || 0);
  /** 盤面の状況（死に札の判定に使う） */
  function context() {
    const r = R(), k = key(), hand = st().aiHand;
    const hasHero = hand.some(c => type(c) === 'HERO');
    let maxFP = 0;
    (st().groups.ai || []).forEach(src => {
      if (!alive(src)) return;
      (st().groups.player || []).forEach(tgt => {
        if (!alive(tgt)) return;
        const dist = r.relativeRange(src.distance, tgt.distance);
        let fp = r.calcGroupFirepower(src, k, dist, { moving: false, crewMap: global.buildCrewMapFromPairs(src) });
        if (hasHero) fp += global.aiCalcGroupMaxFP(src, k, dist);
        maxFP = Math.max(maxFP, fp);
      });
    });
    const ph = phase();
    return {
      ph, caps: capsOf(ph), maxFP,
      pinned: (st().groups.ai || []).some(g => alive(g) && g.cards.some(c => r.isAlive(c) && r.isPinned(c))),
      ownMoving: (st().groups.ai || []).some(g => alive(g) && global.aiIsGroupMoving(g)),
      enemyMoving: (st().groups.player || []).some(g => alive(g) && global.aiIsGroupMoving(g)),
      // 得点・勝利に使う地形札は捨てない: B・G・W・Pは建物、Nは森林（ジャングルでは建物も森林になる）
      keepType: uses(['N']) ? 'WOODS' : uses(['B', 'G', 'W', 'P']) ? 'BUILDINGS' : null,
      reserved: global.aiReservedCover(),
    };
  }
  /** 札の中での良さ（同じ役割の中で残す順） */
  function quality(c, role) {
    if (role === 'fire') return parseInt(type(c).replace('FIRE ', ''), 10) || 0;
    if (role === 'cover' || role === 'conceal') return numIn(c.terrain.modifier);
    if (role === 'rally') return global.aiRallyValue(c);
    return 0;
  }
  /**
   * 手札の各札の「残す点」。小さいほど先に捨てる。100=捨てない
   *   0 非機能 / 1 撃てない射撃 / 2 型の上限を超えた / 3 ピン兵のいない回復 / 4 使い道のない地形 / 5 使い道のない敵用地形 / 10以上 型の中
   */
  function rank(hand, ctx) {
    const k = key();
    const byRole = {};
    const out = hand.map((c, i) => {
      const role = roleOf(c);
      let s;
      if (role === 'hero' || ctx.reserved.has(c) || (st().aiHand === hand && global.aiProtectRally(i, k)) ||
          (ctx.keepType && type(c) === ctx.keepType)) s = 100;
      else if (role === 'dead') s = 0;
      else if (role === 'fire' && needOf(c) > ctx.maxFP) s = 1;
      else s = null;
      const x = { c, i, role, s, q: quality(c, role) };
      if (s === null) (byRole[role] = byRole[role] || []).push(x);
      return x;
    });
    Object.keys(byRole).forEach(role => {
      const list = byRole[role].sort((a, b) => b.q - a.q);
      const cap = ctx.caps[role] || 0;
      list.forEach((x, n) => {
        if (n >= cap) { x.s = 2; return; }
        if (role === 'rally' && !ctx.pinned && n >= 1) { x.s = 3; return; }
        if (role === 'cover' && !ctx.ownMoving && (ctx.ph === 'fight' || ctx.ph === 'defense')) { x.s = 4; return; }
        if (role === 'harass' && !ctx.enemyMoving && type(x.c) !== 'WIRE' && !isSniper(x.c)) { x.s = 5; return; }
        x.s = 10 + (WEIGHT[ctx.ph][role] || 0) + x.q / 100;
      });
    });
    return out;
  }
  /** 手札の点（型にはまっている札の数と大事さ） */
  function handScore(hand, ctx) {
    return rank(hand, ctx).reduce((t, x) => t + (x.s >= 100 ? 1.5 : x.s >= 10 ? 1 + (x.s - 10) / 10 : 0), 0);
  }
  const deadCount = (ctx) => rank(st().aiHand, ctx).filter(x => x.s <= P.deadMax).length;

  // ===== 捨て札（枚数は山札の上を読んで決める） =====
  /** 捨てる札を選ぶ。maxN=捨てられる上限、acted=行動したか */
  function chooseDiscards(maxN, acted) {
    const s = st(), hand = s.aiHand, k = key();
    const ctx = context();
    const ranked = rank(hand, ctx)
      .filter(x => x.s < 100 && global.DISCARD_RULES.discardCardAllowed(x.c, 'ai'))
      .sort((a, b) => a.s - b.s);
    const top = Math.min(maxN === Infinity ? ranked.length : maxN, ranked.length);
    if (top <= 0) return [];
    const handMax = (s.ai && s.ai.handMax) || hand.length;
    const deck = (s.terrainDeck && s.terrainDeck.draw) || [];
    const cache = new Map();
    const card = i => { if (!cache.has(i)) cache.set(i, global.makeTerrainHandCard(i, 'ai')); return cache.get(i); };
    // 行動しなかった手番は最低1枚入れ替える（§4.6）。独・フィンは死に札があれば1枠を必ず使う
    const lim1 = global.DISCARD_RULES.turnLimit(k, 1);
    let minN = 0;
    if (!acted) minN = 1;
    if (lim1 >= 1 && ranked[0].s < 10) minN = 1;
    minN = Math.min(minN, top);
    // 時間が味方の側（時間切れで勝つ守備側）は、行動しなかった手番に枠を使い切って山札を進める
    const timeAlly = s.aiRole === 'defender' && !uses(['B', 'N']);
    let best = minN, bestV = -Infinity;
    for (let n = minN; n <= top; n++) {
      const gone = new Set(ranked.slice(0, n).map(x => x.c));
      const keep = hand.filter(c => !gone.has(c));
      const need = Math.max(0, handMax - keep.length);
      const drawn = deck.slice(0, need).map(card).filter(Boolean);
      const v = handScore(keep.concat(drawn), ctx) + (need - drawn.length) * 0.5;
      if (v > bestV + 1e-9 || (timeAlly && !acted && v >= bestV - 1e-9)) { bestV = v; best = n; }
    }
    const S = global.__flowStat || (global.__flowStat = { discTurns: 0, cards: 0, skips: 0, conceal: 0, concealSaved: 0 });
    S.discTurns++; S.cards += best;
    return ranked.slice(0, best).map(x => x.c);
  }

  // ===== 行動か捨て札か =====
  /** この手番は行動せずに捨て札で手札を回すか（米・英・伊・日・仏・ソの型） */
  function preferDiscard() {
    const k = key(), DR = global.DISCARD_RULES;
    const lim0 = DR.turnLimit(k, 0), lim1 = DR.turnLimit(k, 1);
    if (!P.skip || lim1 >= 1 || lim0 < 1) return false; // 独・フィンは行動しても捨てられる
    if (enemyNearWin() || leftToBreak('player') <= 2) return false; // 勝敗が先
    const ctx = context();
    const dead = deadCount(ctx);
    if (lim0 === Infinity) return dead >= 3; // ソ連
    let rd = { fire: true, move: false };
    try { rd = global.AI3.ready(global.AI3.stages()); } catch (e) { /* AI3 がなければ行動する */ }
    let go = dead >= 2 && !rd.fire && !((ctx.ph === 'advance' || ctx.ph === 'arrive') && rd.move);
    // 型の必須札が手札になく、山札の上2枚にあるなら入れ替える
    if (!go && dead >= 1 && lim0 >= 2) {
      const ess = ESSENTIAL[ctx.ph];
      const has = st().aiHand.some(c => roleOf(c) === ess);
      const deck = (st().terrainDeck && st().terrainDeck.draw) || [];
      const soon = deck.slice(0, 2).map(i => global.makeTerrainHandCard(i, 'ai')).some(c => c && roleOf(c) === ess);
      go = !has && soon;
    }
    if (go) { const S = global.__flowStat || (global.__flowStat = { discTurns: 0, cards: 0, skips: 0, conceal: 0, concealSaved: 0 }); S.skips++; }
    return go;
  }

  // ===== 隠蔽（判定札を読む。ユーザーの許可 2026-12-02） =====
  function severity(res, wasPinned) {
    const r = res && res.result;
    if (r === 'KIA' || r === 'PANIC_KIA') return 4;
    if (r === 'PANIC_ROUT') return 3;
    if (r === 'WOUND') return 2;
    if (r === 'PIN' && !wasPinned) return 1;
    return 0;
  }
  /**
   * 撃たれる側（side）が隠蔽を出すかを判定札で決め、出す札を手札から外して返す。
   * fp=隠蔽なしの火力。山札が足りず読めない時は null（呼んだ側がこれまでの判断をする）
   */
  function chooseConceal(side, group, fp, flank) {
    const s = st(), r = R();
    const handKey = side === 'ai' ? 'aiHand' : 'playerHand';
    const hand = s[handKey];
    const idxs = global.findConcealedIndices(hand, side);
    if (!idxs.length) return [];
    const faction = global.getFactionKey(s[side]);
    const targets = global.attackTargetsOf(group);
    const deck = (s.terrainDeck && s.terrainDeck.draw) || [];
    let n = 0;
    const plan = [];
    for (const c of targets) {
      if (!r.isAlive(c)) continue;
      const idx = deck[n++];
      if (idx == null) return null;
      plan.push({ c, judge: { terrain: TERRAIN_CARDS[idx] } });
    }
    const total = mod => plan.reduce((t, p) => {
      if (global.AFV && global.AFV.isAfvCard(p.c)) return t;
      const j = p.judge.terrain, abs = parseInt(j.range || '0', 10) || 0;
      const rnc = j.rncColor === '赤' ? -abs : abs;
      const rpc = parseInt((j.dice && j.dice['0r']) || '0', 10) || 0;
      const def = r.lookupSoldier(p.c, faction), pinned = r.isPinned(p.c);
      const mm = -r.weaponMoralePenalty(p.c, def);
      return t + severity(r.resolveFireOnSoldier(fp + mod, rnc, def, pinned, rpc, mm, mm, 0, r.rpc7wOf(p.judge), !!flank), pinned);
    }, 0);
    const base = total(0);
    let best = null, bestV = base;
    idxs.forEach(i => {
      const face = global.handActionFace(hand[i], 'CONCEALED', side);
      const v = total(global.getConcealMod([{ terrain: face }], side));
      if (v < bestV) { bestV = v; best = { i, face }; }
    });
    const S = global.__flowStat || (global.__flowStat = { discTurns: 0, cards: 0, skips: 0, conceal: 0, concealSaved: 0 });
    if (!best) { S.concealSaved++; return []; }
    S.conceal++;
    const card = hand.splice(best.i, 1)[0];
    global.pushTerrainToDiscard(card);
    if (side === 'ai') s.aiHandCount = hand.length;
    global.renderHands();
    return [Object.assign({}, card, { terrain: best.face })];
  }

  // ===== 士気崩壊での切り替え =====
  const oldWants = global.aiGroupWantsAdvance;
  global.aiGroupWantsAdvance = function (g, i) {
    // 自軍が崩壊まであと2人以内で、敵より先に崩れそうなら前進を止める（移動中は撃たれやすい）
    if (sideOn() && leftToBreak('ai') <= 2 && leftToBreak('ai') < leftToBreak('player')) return false;
    return oldWants(g, i);
  };
  /** 敵があと2人以内で崩壊する時は、射撃を先にする */
  const fireFirst = () => sideOn() && leftToBreak('player') <= 2;

  // ドイツ・フィンランド: 1枠を狙撃・敵への地形と取り合う。死に札が2枚以上なら捨て札を優先
  const oldPlan = global.planAiDiscardAttacks;
  global.planAiDiscardAttacks = function () {
    if (sideOn() && P.slot) {
      const k = key(), DR = global.DISCARD_RULES;
      if (DR.turnLimit(k, 1) === 1 && global.aiRemainingDiscard() === 1 && !enemyNearWin() &&
          deadCount(context()) >= 2) return [];
    }
    return oldPlan();
  };

  global.AI_FLOW = { sideOn, defenderOn, phase, context, rank, handScore, chooseDiscards, preferDiscard,
    chooseConceal, leftToBreak, enemyNearWin, fireFirst, roleOf };
})(typeof window !== 'undefined' ? window : this);
