// uf_ai_zuru.js — ずる版だけの AI（ユーザーの指示 2026-12-03）
//   段階は勝利条件で決める。前に出ないと勝てない。主力は勝利地点（シナリオAなら自分の距離チット4）まで前進する
//   グループごとに、相手の火力を見て「移動モード」と「射撃モード」を切り替える
//     移動モード: 相手が直前の手番で射撃した / 相手の火力がピン・移動中などで半分以下（ユーザーの指示） / 相手の火力が4以下
//     射撃モード: それ以外。前進せずに撃ってピンを取りにいく
//   移動モードでも、移動カードと止まるための守りの地形カードがそろってから前進する
//     （相手の火力が4以下なら地形カードはなくてよい）。ずる①は射撃モードでも前進できる（地形カードは必要）
//   線はAI同士の対戦（相手はこれまでの AI、32局ずつ）で決めた: 半分・2 は41%、4分の3・4 は47%
//   距離4に届いたグループは前進しない。守りの地形にいなければ横移動だけする
//   移動カード2枚・回復カード1枚（主力にピンがあれば2枚）・守りの地形カード2枚までは自分から捨てない
//   （それより多い分は、手札が埋まって撃てなくなるので捨ててよい）
//   守備・退却のシナリオ、夜間、シナリオE はこれまでの AI のまま
(function (global) {
  'use strict';
  const AI3 = global.AI3;
  if (!AI3) return;
  const ai3Turn = global.aiTurn, ai3Wants = global.aiGroupWantsAdvance, oldCover = global.aiHasCoverToMove;
  const Z = global.UF_ZURU = { enemyFired: false, stats: global.UF_ZURU_STATS ? {} : null };
  const R = () => global.INFANTRY_RULES;
  const st = () => global.state;
  const type = c => (c && c.terrain && String(c.terrain.type)) || '';
  const alive = g => g && !g.eliminated && g.cards.some(c => R().isAlive(c));
  const pinnedIn = g => g.cards.some(c => R().isAlive(c) && R().isPinned(c));
  const isCower = c => { const SH = global.SCENARIO_HELPERS; return !!(SH && SH.isCardDisabledAsTerrain && SH.isCardDisabledAsTerrain(st().scenario, c, st().aiRole === 'attacker')); };

  const P = Z.P = Object.assign({ weak: 4, half: 0.5, keepMove: 2, keepCover: 2 }, global.UF_ZURU_P || {}); // weak: 地形なしで動ける相手の火力 / half: 移動モードにする火力の割合
  function sideOn() {
    const s = global.UF_ZURU_SIDE !== undefined ? global.UF_ZURU_SIDE : global.UF_AI3_SIDE;
    if (s === undefined) return true;
    const sw = !!(global.__sim && global.__sim.swapped);
    return s === 'both' || (s === 'p1' && sw) || (s === 'p2' && !sw);
  }
  function applies() {
    const s = st();
    if (!sideOn() || s.isNight || global.aiMovementPolicy()) return false;
    if (s.scenario && s.scenario.id === 'E') return false;
    return !(s.groups.ai || []).some(g => g && g._role === 'hold');
  }

  // ---------- 勝利条件
  /** 勝利に必要な距離。決まった距離がないシナリオは null（前に出られる限り出る） */
  function goalDistance() {
    const sc = st().scenario;
    if (sc && sc.dyo && sc.dyo.goal === 6) return 4;
    if (global.ufUsesVictory(sc, 'A')) return 4;
    return null;
  }
  function atGoal(g) {
    const d = goalDistance();
    return d != null && (g.distance || 0) >= d;
  }
  /** 主力: 勝ちを取りに行くグループ。役割がなければ、ピンでない兵が一番多いグループ */
  function mainIndexes() {
    const gs = st().groups.ai || [];
    const roles = ['main', 'maneuver', 'assault', 'flank'];
    const list = gs.map((g, i) => (alive(g) && roles.indexOf(g._role) >= 0 ? i : -1)).filter(i => i >= 0);
    if (list.length) return list;
    let best = -1, bn = -1;
    gs.forEach((g, i) => {
      if (!alive(g) || (global.AFV && global.AFV.isAfvGroup && global.AFV.isAfvGroup(g))) return;
      const n = g.cards.filter(c => R().isAlive(c) && !R().isPinned(c)).length;
      if (n > bn) { bn = n; best = i; }
    });
    return best >= 0 ? [best] : [];
  }
  const isMain = i => mainIndexes().indexOf(i) >= 0;
  const mainPinned = () => mainIndexes().some(i => pinnedIn(st().groups.ai[i]));

  // ---------- 移動モードと射撃モード
  /** グループ i を撃てる相手全体の、今の火力と全員が健在な時の火力 */
  function fireAgainst(i) {
    const g = st().groups.ai[i], key = global.getFactionKey(st().player);
    let cur = 0, full = 0;
    (st().groups.player || []).forEach((e, ei) => {
      if (!alive(e)) return;
      try { if (global.pillboxRelation && global.pillboxRelation('player', ei, i) === 'blocked') return; } catch (err) { /* 判定できなければ数える */ }
      const base = R().relativeRange(e.distance, g.distance);
      const dist = Math.abs(ei - i) <= 1 ? base : Math.max(0, base - 1);
      const crewMap = global.buildCrewMapFromPairs(e);
      cur += R().calcGroupFirepower(e, key, dist, { moving: global.isMovingIgnoringOverlays(e), crewMap });
      const fresh = Object.assign({}, e, { cards: e.cards.map(c => (R().isAlive(c) ? Object.assign({}, c, { pinned: false }) : c)) });
      full += R().calcGroupFirepower(fresh, key, dist, { moving: false, crewMap });
    });
    return { cur, full };
  }
  function mode(i) {
    const f = fireAgainst(i);
    if (f.cur <= P.weak) return { move: true, weak: true, why: '相手の火力がほとんどない（' + f.cur + '）' };
    if (Z.enemyFired) return { move: true, why: '相手が射撃した直後' };
    if (f.cur <= f.full * P.half) return { move: true, why: '相手の火力が落ちている（' + f.cur + '/' + f.full + '）' };
    return { move: false, why: '射撃モード（相手の火力 ' + f.cur + '）' };
  }
  const coverCard = c => { try { return global.aiCanUseOwnTerrain(c) && R().calcTerrainMod([c], false, { japanBuildings: global.jungleRulesActive() }) < 0; } catch (e) { return false; } };
  /** 止まるための守りの地形カードが手札にあるか（前進した先で置けるもの） */
  function hasCover(g, i) {
    const projected = Object.assign({}, g, { distance: (g.distance || 0) + 1 });
    const reserved = global.aiReservedCover();
    return st().aiHand.some(c => (!reserved.has(c) || reserved.get(c) === g) && global.aiCoverFits(c, projected, i));
  }
  /** 前進してよいか */
  function mayAdvance(g, i) {
    if (Z.cheatGroup === i) return hasCover(g, i);
    const m = mode(i);
    return m.move && (m.weak || hasCover(g, i));
  }
  // 相手が射撃したかは、相手の手番の終わりに覚えておく（手番の終わりで射撃の記録が消えるため）
  const oldEndPlayer = global.endPlayerTurn;
  if (typeof oldEndPlayer === 'function') {
    global.endPlayerTurn = function () {
      try { Z.enemyFired = (st().groups.player || []).some(g => g && (g.firedFPThisTurn || 0) > 0); } catch (e) { Z.enemyFired = false; }
      return oldEndPlayer.apply(this, arguments);
    };
  }
  // AI 同士の検証（sim）では相手も endAITurn で手番を終えるので、こちらでも覚える
  const oldEndAI = global.endAITurn;
  if (typeof oldEndAI === 'function') {
    global.endAITurn = function () {
      try { if (!sideOn()) Z.enemyFired = (st().groups.ai || []).some(g => g && (g.firedFPThisTurn || 0) > 0); } catch (e) { /* 記録だけ */ }
      return oldEndAI.apply(this, arguments);
    };
  }

  // ---------- 前進の判断
  global.aiGroupWantsAdvance = function (g, i) {
    if (!applies() || g._role === 'cycle') return ai3Wants(g, i);
    if (g._role === 'hold') return false;
    if (global.aiStrikeNeedsPillbox(g, i) || global.aiGroupHasUsableFlame(g) || global.aiGroupHasDemo(g)) return true;
    return !atGoal(g);
  };
  // 前進は移動モードで、移動カードと守りの地形カードがそろってから（横移動は今までどおり）
  global.aiHasCoverToMove = function (g, i, advance) {
    if (!applies() || !advance) return oldCover(g, i, advance);
    return mayAdvance(g, i);
  };

  // ---------- 手札の残し方
  function keepValue(c, ss) {
    const ty = type(c);
    if (ty === 'HERO') return 10;
    // 同じ種類の何枚目か（手札が移動・回復だけで埋まって撃てなくならないように、残す枚数に上限を置く）
    const nth = pred => st().aiHand.filter(pred).indexOf(c);
    if (ty === 'MOVEMENT') return nth(k => type(k) === 'MOVEMENT') < P.keepMove ? 9 : 2;
    if (ty.indexOf('RALLY') === 0) return nth(k => type(k).indexOf('RALLY') === 0) < (mainPinned() ? 2 : 1) ? (mainPinned() ? 9.5 : 8.5) : 2;
    // 前進に使う守りの地形カード: 勝利地点に届いていないグループがあれば残す
    if (coverCard(c) && (st().groups.ai || []).some(g => alive(g) && !atGoal(g)) && nth(coverCard) < P.keepCover) return 7;
    return AI3.value(c, ss);
  }
  const KEEP = 8; // これ以上の札（移動・回復・英雄）は自分からは捨てない

  async function turnZ() {
    const s = st(), key = global.getFactionKey(s.ai);
    s.aiActedGroups = new Set(); s.aiFiredGroups = new Set();
    s.aiActedThisTurn = false; s.aiActionCount = 0; s.aiEntrenchments = 0; s.aiDiscardedThisTurn = 0; s.aiDumpedThisTurn = false;
    const over = () => s.phase !== 'play' || global.settleDeckTimeLimit();
    global.checkWoundEndurance();
    if (over()) return;
    global.noteScenarioTurnStart('ai');
    await global.runBanzaiAtTurnStart('ai');
    if (over()) return;
    await global.aiRunBanzaiMoves();
    if (over()) return;
    await global.aiEnterReinforcements();
    if (over()) return;
    const S = {
      ownTerrain: async () => (await global.aiTryPlaceOwnTerrain()) || (await global.aiTryPlaceOwnPlain()),
      rally: global.aiTryRally, fireMoving: global.aiTryFireMovingEnemy, mortar: global.aiTryMortar,
      mine: async () => (await global.aiTryMineRemove()) || (await global.aiTryMineLateral()),
      cross: global.aiTryCrossStream, wire: global.aiTryRemoveWire, repair: global.aiTryRepair, crew: global.aiTryCrewSetup,
      weapon: global.aiTryPickupWeapon, receive: global.aiTryReceiveTransfer, loner: global.aiTryTransferLoner,
      cc: async () => await global.aiTryBanzai() || global.aiTryCC(), infiltrate: global.aiTryInfiltrate, ccRetreat: global.aiTryRetreatFromCC, uninfiltrate: global.aiTryUninfiltrate,
      flameFire: global.aiTryFlameFire, demoInfil: () => global.aiTryInfiltrate({ demoOnly: true }),
      fireAny: global.aiTryFireAny, flank: global.aiTryFlankEncircle, smoke: global.aiTryPlaceOwnSmoke, move: global.aiTryMove,
      cycleFire: global.aiTryCycleFire, cycle: global.aiTryCycleMove,
      guard: global.aiTryGuardChange, heroWound: global.aiTryHeroWound, shift: global.aiTryGroupShift,
    };
    const act = async fn => {
      if (over() || !global.partisanActionRoom('ai')) return false;
      const prev = s.aiActionCount;
      const r = await fn();
      if (r && s.aiActionCount === prev) global.markAIAction();
      return !!r;
    };
    const run = async keys => {
      let n = 0, safety = 30;
      outer: while (!over() && safety-- > 0 && global.partisanActionRoom('ai')) {
        for (const k of keys) {
          if (over()) return n;
          const prev = s.aiActionCount;
          const r = await S[k]();
          if (!r) continue;
          n++;
          if ((k === 'rally' || k === 'heroWound') && r === 'hero') continue outer;
          if (k === 'move' && global.japaneseFreeMovement(key)) continue outer;
          if (s.aiActionCount === prev) global.markAIAction();
          continue outer;
        }
        break;
      }
      return n;
    };
    const hasMove = () => s.aiHand.some(c => type(c) === 'MOVEMENT');
    const free = i => !s.aiActedGroups.has(i) && !s.aiFiredGroups.has(i) && alive(s.groups.ai[i]);
    const only = i => ({ only: new Set([i]) });

    if (!global.aiVehicleGullyAvailable() || key === 'ger') {
      await global.aiUseRadio();
      if (over()) return;
      await global.aiUseOrdnance();
      if (over()) return;
      await global.aiTrySniperCheck();
      if (over()) return;
      // 1. 前に出られない理由をつぶす（回復・鉄条網・川・地雷原など）
      await run(['weapon', 'receive', 'loner', 'ccRetreat', 'uninfiltrate', 'flameFire', 'demoInfil', 'heroWound', 'cc', 'infiltrate', 'rally', 'cross', 'wire', 'mine']);
      if (over()) return;
      // 2. 前進: 主力が先。移動モードで、移動カードと守りの地形カードがそろったグループだけ
      const say = t => { if (global.UF_CHEAT && global.UF_CHEAT.logOn && global.ufReportLog) global.ufReportLog('cheat', t, 'ai'); };
      const gs = s.groups.ai || [];
      const order = mainIndexes().concat(gs.map((g, i) => i).filter(i => !isMain(i)));
      for (const i of order) {
        const g = gs[i];
        if (over() || !free(i) || g._role === 'cycle') continue;
        const moving = global.isMovingIgnoringOverlays(g);
        if (atGoal(g)) {
          // 距離4: 前進しない。移動中なら地形で止まり、平地なら守りの地形に入るために横移動
          if (moving) await act(() => global.aiTryPlaceOwnTerrain(i));
          else if (isMain(i) && R().currentTerrainType(g) === 'PLAIN' && hasMove()) {
            if (await act(() => global.aiTryMove({ only: new Set([i]), lateral: true }))) say('距離4なので横移動で守りの地形へ（GROUP ' + g.name + '）');
          }
          continue;
        }
        // 移動中のグループは、守りの地形で止まる
        if (moving && await act(() => global.aiTryPlaceOwnTerrain(i))) continue;
        if (Z.stats && isMain(i)) { const m0 = mode(i), k = [hasMove() ? 'M' : 'm', m0.move ? 'V' : 'f', hasCover(g, i) ? 'C' : 'c'].join(''); Z.stats[k] = (Z.stats[k] || 0) + 1; }
        if (!hasMove()) continue;
        const m = mode(i);
        if (m.move) {
          if (await act(() => global.aiTryMove(only(i)))) say('移動モード: ' + m.why + '（GROUP ' + g.name + '）');
          continue;
        }
        // 射撃モードでも、ずる①（相手の手札に射撃カードがない）なら前進
        const C = global.UF_CHEAT;
        if (C && C.on && C.advanceAllowed && C.advanceAllowed()) {
          Z.cheatGroup = i;
          try { if (await act(() => global.aiTryMove(only(i)))) C.noteAdvance(); } finally { Z.cheatGroup = null; }
        }
      }
      if (over()) return;
      // 4. 撃てるグループは撃つ。移動中のグループは地形で止める
      await run(['fireMoving', 'flank', 'mortar', 'fireAny']);
      await run(['ownTerrain']);
      // 5. 残りの行動（前進は2と同じ条件がそろったグループだけ）
      await run(['smoke', 'shift', 'move', 'ownTerrain', 'cycleFire', 'cycle', 'guard', 'repair', 'crew']);
    }
    if (over()) return;
    s.aiDiscardTurn = !s.aiActedThisTurn;
    const attackDiscards = global.planAiDiscardAttacks();
    const cowerCards = [];
    if (key === 'jpn') {
      for (let i = s.aiHand.length - 1; i >= 0; i--) {
        if (isCower(s.aiHand[i]) && !global.aiProtectRally(i, key)) cowerCards.push(s.aiHand.splice(i, 1)[0]);
      }
    }
    const ss2 = AI3.stages(), dumped = [];
    while (global.aiRemainingDiscard() - dumped.length > 0 && s.aiHand.length > 0) {
      const reservedCover = global.aiReservedCover();
      let bi = -1, bv = Infinity;
      s.aiHand.forEach((c, i) => {
        if (reservedCover.has(c) || global.aiProtectRally(i, key) || !global.DISCARD_RULES.discardCardAllowed(c, 'ai')) return;
        const v = keepValue(c, ss2);
        if (v >= KEEP) return; // 移動・回復・英雄は捨てない
        if (v < bv) { bv = v; bi = i; }
      });
      if (bi < 0) break;
      if (bv >= AI3.P.keepValue && dumped.length >= AI3.P.minDiscard) break;
      dumped.push(s.aiHand.splice(bi, 1)[0]);
    }
    const discards = cowerCards.length + dumped.length;
    s.aiHandCount = s.aiHand.length;
    await global.resolveAiDiscardAttacks(attackDiscards);
    if (over()) return;
    [...cowerCards, ...dumped].forEach(card => {
      global.pushTerrainToDiscard(card);
      global.DISCARD_RULES.revealVolksDiscard('ai', card);
    });
    if (discards) s.aiDumpedThisTurn = true;
    global.renderHands();
    if (dumped.length) await global.showAIDiscard('AI: 捨て札 ' + dumped.length + '枚', dumped);
    // §4.6 で1枚捨てることになった時に、手札の先頭（英雄以外）の札が捨てられる。一番いらない札を先頭に置く
    if (!s.aiActedThisTurn && !discards && s.aiHand.length) {
      let bi = -1, bv = Infinity;
      s.aiHand.forEach((c, i) => { if (type(c) === 'HERO') return; const v = keepValue(c, ss2); if (v < bv) { bv = v; bi = i; } });
      if (bi > 0) s.aiHand.unshift(s.aiHand.splice(bi, 1)[0]);
    }
    global.endAITurn();
  }

  global.aiTurn = async function () {
    const s = st();
    if (s.phase !== 'play' || s.currentTurn !== 'ai' || global.settleDeckTimeLimit()) return;
    if (!R() || !applies()) return ai3Turn();
    return turnZ();
  };
  Z.goalDistance = goalDistance; Z.mainIndexes = mainIndexes; Z.mode = mode; Z.fireAgainst = fireAgainst; Z.keepValue = keepValue;
})(typeof window !== 'undefined' ? window : this);
