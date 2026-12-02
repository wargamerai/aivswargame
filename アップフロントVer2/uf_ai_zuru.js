// uf_ai_zuru.js — ずる版だけの AI（ユーザーの指示 2026-12-03「根本みなおせ」）
//   段階は火力ではなく勝利条件で決める。前に出ないと勝てない
//   ・主力は勝利地点（シナリオAなら距離4）に届くまで、撃てる時でも前進する。届いたら防御地形で止まって守る
//   ・ほかのグループは、前進の機会（正面の敵にピン・敵が移動中・敵が直前に射撃・ずる①）なら射撃より前進を先にする
//     撃てなければ前進する（時間切れの点数は 距離×ピンでない兵）
//   ・止まる地形カードが手札になくても、前進の機会なら前進する（機会がない時は地形カードがある時だけ）。
//     AI同士の対戦で、いつでも前進は31%、機会の時だけは46%（相手はこれまでの AI、48局ずつ）
//   ・移動カードと回復カードはぎりぎりまで手札に残す（自分からは捨てない）
//   守備・退却のシナリオ、夜間、シナリオE はこれまでの AI のまま
(function (global) {
  'use strict';
  const AI3 = global.AI3;
  if (!AI3) return;
  const ai3Turn = global.aiTurn, ai3Wants = global.aiGroupWantsAdvance, oldCover = global.aiHasCoverToMove;
  const Z = global.UF_ZURU = { enemyFired: false };
  const R = () => global.INFANTRY_RULES;
  const st = () => global.state;
  const type = c => (c && c.terrain && String(c.terrain.type)) || '';
  const alive = g => g && !g.eliminated && g.cards.some(c => R().isAlive(c));
  const pinnedIn = g => g.cards.some(c => R().isAlive(c) && R().isPinned(c));
  const isCower = c => { const SH = global.SCENARIO_HELPERS; return !!(SH && SH.isCardDisabledAsTerrain && SH.isCardDisabledAsTerrain(st().scenario, c, st().aiRole === 'attacker')); };

  const P = Z.P = Object.assign({ cover: 'opp' }, global.UF_ZURU_P || {}); // cover: always=地形なしでも前進 / opp=前進の機会の時だけ / never=地形がある時だけ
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

  // ---------- 前進の機会（盤面から分かること）
  function threatOf(i) {
    const enemies = (st().groups.player || []).map((e, ei) => ({ e, ei })).filter(x => alive(x.e));
    if (!enemies.length) return null;
    const opp = enemies.find(x => x.ei === i);
    if (opp) return opp.e;
    const g = st().groups.ai[i];
    enemies.sort((a, b) => R().relativeRange(g.distance, a.e.distance) - R().relativeRange(g.distance, b.e.distance));
    return enemies[0].e;
  }
  function opportunity(i) {
    if (Z.enemyFired) return '相手が射撃した直後';
    const t = threatOf(i);
    if (!t) return '正面に敵がいない';
    if (global.isMovingIgnoringOverlays(t)) return '正面の敵が移動中';
    if (pinnedIn(t)) return '正面の敵にピン';
    return null;
  }
  // 相手が射撃したかは、相手の手番の終わりに覚えておく（手番の終わりで射撃の記録が消えるため）
  const oldEndPlayer = global.endPlayerTurn;
  if (typeof oldEndPlayer === 'function') {
    global.endPlayerTurn = function () {
      try { Z.enemyFired = (st().groups.player || []).some(g => g && (g.firedFPThisTurn || 0) > 0); } catch (e) { Z.enemyFired = false; }
      return oldEndPlayer.apply(this, arguments);
    };
  }

  // ---------- 前進の判断
  global.aiGroupWantsAdvance = function (g, i) {
    if (!applies() || g._role === 'cycle') return ai3Wants(g, i);
    if (g._role === 'hold') return false;
    if (global.aiStrikeNeedsPillbox(g, i) || global.aiGroupHasUsableFlame(g) || global.aiGroupHasDemo(g)) return true;
    return !atGoal(g);
  };
  // 止まるための地形カードが今なくても前進する（止まる地形は補充で引く）
  global.aiHasCoverToMove = function (g, i, advance) {
    if (!applies() || oldCover(g, i, advance)) return oldCover(g, i, advance) || false;
    return P.cover === 'always' || (P.cover === 'opp' && !!opportunity(i));
  };

  // ---------- 手札の残し方
  function keepValue(c, ss) {
    const ty = type(c);
    if (ty === 'HERO') return 10;
    if (ty === 'MOVEMENT') return 9;
    if (ty.indexOf('RALLY') === 0) return mainPinned() ? 9.5 : 8.5;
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
      // 2. 主力: 勝利地点まで前進。届いたら防御地形で止まる
      for (const i of mainIndexes()) {
        if (over() || !free(i)) continue;
        const g = s.groups.ai[i];
        const moving = global.isMovingIgnoringOverlays(g);
        if (atGoal(g)) {
          if (moving) await act(() => global.aiTryPlaceOwnTerrain(i));
          else if (R().currentTerrainType(g) === 'PLAIN' && hasMove()) await act(() => global.aiTryMove({ only: new Set([i]), lateral: true }));
          continue;
        }
        if (hasMove()) { if (await act(() => global.aiTryMove(only(i)))) continue; }
        if (moving && free(i)) await act(() => global.aiTryPlaceOwnTerrain(i));
      }
      if (over()) return;
      // 3. ほかのグループ: 前進の機会なら射撃より先に前進
      const gs = s.groups.ai || [];
      for (let i = 0; i < gs.length; i++) {
        if (over() || isMain(i) || !free(i) || !hasMove() || gs[i]._role === 'cycle' || atGoal(gs[i])) continue;
        const why = opportunity(i);
        const cheat = !why && global.UF_CHEAT && global.UF_CHEAT.on && global.UF_CHEAT.advanceAllowed && global.UF_CHEAT.advanceAllowed();
        if (!why && !cheat) continue;
        if (await act(() => global.aiTryMove(only(i)))) {
          if (cheat) global.UF_CHEAT.noteAdvance();
          else if (global.UF_CHEAT && global.UF_CHEAT.logOn && global.ufReportLog) global.ufReportLog('cheat', '前進の機会: ' + why + '（GROUP ' + gs[i].name + '）', 'ai');
        }
      }
      if (over()) return;
      // 4. 撃てるグループは撃つ。移動中のグループは地形で止める
      await run(['fireMoving', 'flank', 'mortar', 'fireAny']);
      await run(['ownTerrain']);
      // 5. 撃てなかったグループは前に出る（時間切れの点数のため）。残りの行動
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
  Z.goalDistance = goalDistance; Z.mainIndexes = mainIndexes; Z.opportunity = opportunity; Z.keepValue = keepValue;
})(typeof window !== 'undefined' ? window : this);
