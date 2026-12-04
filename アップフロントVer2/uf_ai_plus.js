// uf_ai_plus.js — 強化版だけの AI（ユーザーの指示 2026-12-03）
//   段階は勝利条件で決める。前に出ないと勝てない。主力は勝利地点（シナリオAなら自分の距離チット4）まで前進する
//   グループごとに、相手の火力を見て「移動モード」と「射撃モード」を切り替える
//     移動モード: 相手が直前の手番で射撃した / 相手の火力がピン・移動中などで半分以下（ユーザーの指示） / 相手の火力が4以下
//     射撃モード: それ以外。前進せずに撃ってピンを取りにいく
//   移動モードでも、移動カードと止まるための守りの地形カードがそろってから前進する
//     （相手の火力が4以下なら地形カードはなくてよい）。戦術①は射撃モードでも前進できる（地形カードは必要）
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
  const Z = global.UF_PLUS = { enemyFired: false, stats: global.UF_PLUS_STATS ? {} : null };
  const R = () => global.INFANTRY_RULES;
  const st = () => global.state;
  const type = c => (c && c.terrain && String(c.terrain.type)) || '';
  const alive = g => g && !g.eliminated && g.cards.some(c => R().isAlive(c));
  const pinnedIn = g => g.cards.some(c => R().isAlive(c) && R().isPinned(c));
  const isCower = c => { const SH = global.SCENARIO_HELPERS; return !!(SH && SH.isCardDisabledAsTerrain && SH.isCardDisabledAsTerrain(st().scenario, c, st().aiRole === 'attacker')); };

  const P = Z.P = Object.assign({ weak: 4, half: 0.5, keepMove: 2, keepCover: 2, mgMinEff: 4 }, global.UF_PLUS_P || {}); // weak: 地形なしで動ける相手の火力 / half: 移動モードにする火力の割合
  function sideOn() {
    const s = global.UF_PLUS_SIDE !== undefined ? global.UF_PLUS_SIDE : global.UF_AI3_SIDE;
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

  // ---------- 車両（ユーザーの指示 2026-12-03）
  //   車両は相手の一番大きなグループを撃ってピンにし、その隙に主力が前に出る。
  //   狙うのは一番大きなグループだけ。前進は、そのグループとの相対距離4まで
  const isAfvG = g => !!(g && global.AFV && global.AFV.isAfvGroup && global.AFV.isAfvGroup(g));
  /** 車両がある攻め側の流れを使うか（AI 側に生きている車両がいる時） */
  const hasAfv = () => (st().groups.ai || []).some(g => alive(g) && isAfvG(g));
  /** 相手の一番大きなグループ（生きている兵が一番多い。同じならピンでない兵が多い方） */
  function biggestTarget() {
    let best = -1, bn = -1, bu = -1;
    (st().groups.player || []).forEach((g, i) => {
      if (!alive(g) || isAfvG(g)) return;
      const n = g.cards.filter(c => R().isAlive(c)).length;
      const u = g.cards.filter(c => R().isAlive(c) && !R().isPinned(c)).length;
      if (n > bn || (n === bn && u > bu)) { best = i; bn = n; bu = u; }
    });
    return best;
  }
  // ---------- 車両と敵の対戦車兵器（ユーザーの指示 2026-12-04）
  //   車両は、敵の対戦車兵器（バズーカ・パンツァーシュレック・PIAT・対戦車ライフル・パンツァーファウスト・歩兵砲・戦車の主砲）が
  //   撃てる相対距離には、基本入らない。ただし、その外側から主砲も機関銃もどの敵にも撃てない（効果がない）時は進む
  const AT_KINDS = ['afv', 'rocket', 'atr', 'piat', 'faust', 'ig'];
  function atRanges(ti) { // 敵グループ ti の対戦車兵器が車両を撃てる相対距離の一覧
    const t = st().groups.player[ti], out = new Set();
    if (!t || t.eliminated) return out;
    for (const card of t.cards) {
      if (!R().isAlive(card) || R().isPinned(card)) continue;
      let ws = [];
      try { ws = global.ordnanceWeapons(card, 'player'); } catch (e) { ws = []; }
      for (const w of ws) {
        if (AT_KINDS.indexOf(w.kind) < 0) continue;
        if (w.kind === 'afv' ? global.AFV.mainArmamentUnavailable(card, w) : (w.kind !== 'faust' && (card.malfunctioned || card.destroyed))) continue;
        if (w.kind !== 'atr' && !Number.isFinite(w.armor)) continue;
        const tbl = w.range || (w.def && w.def.range) || [];
        for (let d = 0; d < tbl.length; d++) if (tbl[d] != null && !String(tbl[d]).startsWith('NA') && global.ordnanceFrequency(tbl[d], false)) out.add(d);
      }
    }
    return out;
  }
  function afvHasEffect(g) { // 今の位置から、主砲か機関銃でどれかの敵を撃てるか
    const c = global.AFV.afvCard(g), d = c && global.AFV.defOf(c);
    if (!d) return false;
    const side = global.AFV.isButtoned(c) ? d.bu : d.ce;
    const guns = (global.AFV.gunProfiles(c) || []).filter(w => !global.AFV.mainArmamentUnavailable(c, w));
    return (st().groups.player || []).some(t => {
      if (!t || t.eliminated) return false;
      const rr = R().relativeRange(g.distance, t.distance);
      const armored = isAfvG(t);
      if (!armored && side && side.fp && (side.fp[rr] || 0) > 0) return true;
      return guns.some(w => {
        const eff = armored ? w.armor : w.infantry;
        return Number.isFinite(eff) && w.range && w.range[rr] != null && !String(w.range[rr]).startsWith('NA') && global.ordnanceFrequency(w.range[rr], false);
      });
    });
  }
  function afvAdvanceBlocked(g) { // 前に出ると敵の対戦車兵器の射程に入り、今の位置からでも撃てるなら、前に出ない
    try {
      const enters = (st().groups.player || []).some((t, ti) => {
        if (!t || t.eliminated) return false;
        const next = R().relativeRange((g.distance || 0) + 1, t.distance);
        return atRanges(ti).has(next);
      });
      return enters && afvHasEffect(g);
    } catch (e) { return false; }
  }
  function rangeToBiggest(g) {
    const b = biggestTarget();
    return b < 0 ? null : R().relativeRange(g.distance, st().groups.player[b].distance);
  }
  // 車両の射撃（主砲は aiUseOrdnance、機関銃は aiFireAt）は、一番大きなグループ（と相手の車両）だけにする
  function afvTargetSkip(si, ti) {
    try {
      if (!applies()) return false;
      const g = st().groups.ai[si];
      if (!isAfvG(g) || isAfvG(st().groups.player[ti])) return false;
      const b = biggestTarget();
      return b >= 0 && ti !== b;
    } catch (e) { return false; }
  }
  global.__aiFireSkip = afvTargetSkip; // 機関銃（uf_ai.js の aiFireAt が見る）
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
    if (Z.tacticGroup === i) return hasCover(g, i);
    if (Z.afvMove === i) return true; // 車両の前進は守りの地形を待たない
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
    if (isAfvG(g)) { const rr = rangeToBiggest(g); return rr != null && rr < 4 && !afvAdvanceBlocked(g); } // 車両は一番大きなグループとの相対距離4まで。対戦車兵器の射程には基本入らない
    if (g._support) return false; // 車両がある時の火力のグループは前に出ない（2026-12-04）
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
      cc: async () => await global.aiTryBanzai() || global.aiTryCC(), infiltrate: () => global.aiTryInfiltrate({ targetOk: infilOk }), ccRetreat: global.aiTryRetreatFromCC, uninfiltrate: global.aiTryUninfiltrate,
      flameFire: global.aiTryFlameFire, demoInfil: () => global.aiTryInfiltrate({ demoOnly: true }),
      fireAny: global.aiTryFireAny, flank: global.aiTryFlankEncircle, smoke: global.aiTryPlaceOwnSmoke, move: global.aiTryMove,
      // 車両がある攻め側の煙幕: 移動中か平地にいるグループにだけ（ユーザーの指示 2026-12-03）。車両がなければ今までどおり
      // 通常版の AI にあって強化版の流れになかった行動（ユーザーの指示 2026-12-03）
      afvOverrun: async () => global.AFV ? global.AFV.aiTryOverrun() : false, afvCC: async () => global.AFV ? global.AFV.aiTryCCAfv() : false,
      streamExit: global.aiTryStreamExit, trench: global.aiTryTrench,
      smokeV: () => (hasAfv() ? global.aiTryPlaceOwnSmoke({ movingOrPlain: true }) : global.aiTryPlaceOwnSmoke()),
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

    if (!global.aiVehicleGullyAvailable() || key === 'ger') acts: {
      await global.aiUseRadio();
      if (over()) return;
      // 車両の射撃: 主力が動く前に、相手の一番大きなグループ（と相手の車両）だけを狙って撃ち、ピンにする（ユーザーの指示 2026-12-03）
      await global.aiUseOrdnance(plan => !(isAfvG(s.groups.ai[plan.source]) && afvTargetSkip(plan.source, plan.targetIndex)));
      if (over()) return;
      // 車両の発煙弾。撃った手番は、ほかの行動をしない（通常版の AI と同じ）
      if (await global.aiTryAfvSmoke()) break acts;
      if (over()) return;
      await global.aiTrySniperCheck();
      if (over()) return;
      // 0. 移動中のグループは、侵入・白兵戦より先に守りの地形で止まる（ユーザーの指示 2026-12-03）
      {
        const gs0 = s.groups.ai || [];
        const order0 = mainIndexes().concat(gs0.map((g, i) => i).filter(i => !isMain(i)));
        for (const i of order0) {
          if (over()) return;
          const g = gs0[i];
          if (!free(i) || g._role === 'cycle' || !global.isMovingIgnoringOverlays(g)) continue;
          await act(() => global.aiTryPlaceOwnTerrain(i));
        }
      }
      if (over()) return;
      // 0b. 車両: 主砲で撃てなかった時は、主力が動く前に機関銃で一番大きなグループを撃つ（ユーザーの指示 2026-12-03）
      //     効果の見込みが低い射撃（攻撃の値3未満）は、今までどおり撃たない
      for (let vi = 0; vi < (s.groups.ai || []).length; vi++) {
        if (over()) return;
        const b = biggestTarget();
        if (b < 0 || !isAfvG(s.groups.ai[vi]) || !free(vi)) continue;
        await act(() => global.aiFireAt([b], { onlyGroup: vi }));
      }
      if (over()) return;
      // 撃たなかった車両は、オーバーラン・車両の白兵戦（相手の条件は通常版の AI と同じ）
      await run(['afvOverrun', 'afvCC']);
      if (over()) return;
      // 1. 前に出られない理由をつぶす（回復・鉄条網・川・地雷原など）
      await run(['weapon', 'receive', 'loner', 'ccRetreat', 'streamExit', 'uninfiltrate', 'flameFire', 'demoInfil', 'heroWound', 'cc', 'infiltrate', 'rally', 'cross', 'wire', 'mine']);
      if (over()) return;
      // 2. 前進: 主力が先。移動モードで、移動カードと守りの地形カードがそろったグループだけ
      const say = t => { if (global.UF_TACTICS && global.UF_TACTICS.logOn && global.ufReportLog) global.ufReportLog('tactic', t, 'ai'); };
      const gs = s.groups.ai || [];
      const order = mainIndexes().concat(gs.map((g, i) => i).filter(i => !isMain(i)));
      for (const i of order) {
        const g = gs[i];
        if (over() || !free(i) || g._role === 'cycle' || isAfvG(g)) continue; // 車両はこの後で
        const moving = global.isMovingIgnoringOverlays(g);
        if (atGoal(g) || g._support) {
          // 距離4（または前に出ない火力のグループ）: 前進しない。移動中なら地形で止まり、平地なら守りの地形に入るために横移動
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
        // 射撃モードでも、戦術①（相手の手札に射撃カードがない）なら前進
        const C = global.UF_TACTICS;
        if (C && C.on && C.advanceAllowed && C.advanceAllowed()) {
          Z.tacticGroup = i;
          try { if (await act(() => global.aiTryMove(only(i)))) C.noteAdvance(); } finally { Z.tacticGroup = null; }
        }
      }
      // 3. 車両: 撃たなかった車両は、一番大きなグループとの相対距離4まで前に出る（ユーザーの指示 2026-12-03）
      for (let vi = 0; vi < gs.length; vi++) {
        if (over()) return;
        const g = gs[vi];
        if (!isAfvG(g) || !free(vi) || !hasMove() || global.isMovingIgnoringOverlays(g)) continue;
        const rr = rangeToBiggest(g);
        if (rr == null || rr >= 4) continue;
        if (afvAdvanceBlocked(g)) { say('車両は敵の対戦車兵器の射程に入らない（GROUP ' + g.name + '）'); continue; }
        Z.afvMove = vi;
        try { if (await act(() => global.aiTryMove(only(vi)))) say('車両が前進（相対距離 ' + rr + '、GROUP ' + g.name + '）'); } finally { Z.afvMove = null; }
      }
      if (over()) return;
      // 4. 撃てるグループは撃つ。移動中のグループは地形で止める
      await run(['fireMoving', 'flank', 'mortar', 'fireAny']);
      await run(['ownTerrain']);
      // 5. 残りの行動（前進は2と同じ条件がそろったグループだけ）
      await run(['smokeV', 'shift', 'move', 'ownTerrain', 'cycleFire', 'cycle', 'guard', 'repair', 'crew', 'trench']);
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
      let bi = -1, bv = Infinity, br = Infinity;
      s.aiHand.forEach((c, i) => {
        if (reservedCover.has(c) || global.aiProtectRally(i, key) || !global.DISCARD_RULES.discardCardAllowed(c, 'ai')) return;
        const v = keepValue(c, ss2);
        if (v >= KEEP) return; // 移動・回復・英雄は捨てない
        // 相手に置く不利な地形は、ほかの捨ててよい札より後に捨てる（捨てる枚数は変えない）
        const r = v >= AI3.P.keepValue ? 2 : (harassCard(c) ? 1 : 0);
        if (r < br || (r === br && v < bv)) { br = r; bv = v; bi = i; }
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

  // ---------- 守り側（ひたすら守るシナリオ）: 山札を早く減らして時間切れを狙う（ユーザーの指示 2026-12-03）
  //   前に出ない。守りの地形に入っていなければ横移動で入る。そのあとは毎手番
  //   「射撃で減る枚数（射撃カード1枚＋狙ったグループの生きている兵の数）」と「何もしないで捨てられる枚数」を比べて多いほうを取る
  //   射撃は人数の多いグループから狙う（判定カードが多く引かれる）
  function holdApplies() {
    const s = st();
    if (!sideOn() || s.isNight || (s.scenario && s.scenario.id === 'E')) return false;
    return global.aiMovementPolicy() === 'hold' || (s.groups.ai || []).some(g => g && g._role === 'hold');
  }
  const inCover = g => {
    const t = (g.terrain || []).filter(c => c && c.terrain && ['MOVEMENT', 'SMOKE'].indexOf(c.terrain.type) < 0);
    try { return t.length > 0 && R().calcTerrainMod(t, false, { japanBuildings: global.jungleRulesActive() }) < 0; } catch (e) { return t.length > 0; }
  };
  const isFireCard = c => type(c).indexOf('FIRE') === 0;
  const fireNeed = c => { const m = ((c.terrain && c.terrain.sub) || '').match(/FP(.)/); return global.circledToNum((m && m[1]) || ''); };
  function maxFP() { try { return Math.max(0, ...AI3.stages().map(x => x.fp)); } catch (e) { return 0; } }
  const usableFire = c => isFireCard(c) && fireNeed(c) > 0 && fireNeed(c) <= maxFP();
  function holdKeep(c) {
    const s = st(), ty = type(c), gs = (s.groups.ai || []).filter(alive);
    const nth = pred => s.aiHand.filter(pred).indexOf(c);
    // 横移動中（よりよい地形へ移る途中を含む）のグループがあれば、地形と移動を残す
    const needCover = gs.some(g => !inCover(g) || global.isMovingIgnoringOverlays(g));
    if (ty === 'HERO') return 10;
    if (usableFire(c)) return 9;
    if (ty.indexOf('RALLY') === 0) return nth(k => type(k).indexOf('RALLY') === 0) < 1 ? (gs.some(pinnedIn) ? 9.5 : 8.5) : 1;
    if (ty === 'CONCEALED') return nth(k => type(k) === 'CONCEALED') < 1 ? 8.3 : 1;
    if (needCover && coverCardZ(c)) return nth(coverCardZ) < 1 ? 8.2 : (harassCard(c) ? 1.5 : 1);
    if (needCover && ty === 'MOVEMENT') return nth(k => type(k) === 'MOVEMENT') < 1 ? 8.1 : 1;
    if (isCower(c)) return 0;
    if (harassCard(c)) return 1.5; // 相手に置く不利な地形は、ほかの捨ててよい札より後に捨てる（ユーザーの指示 2026-12-03）
    return 1; // ほかは捨てて山札を回す
  }
  const coverCardZ = c => { try { return global.aiCanUseOwnTerrain(c) && R().calcTerrainMod([c], false, { japanBuildings: global.jungleRulesActive() }) < 0; } catch (e) { return false; } };
  Z.holding = () => { try { return holdApplies(); } catch (e) { return false; } };
  function hasMG(g) {
    const key = global.getFactionKey(st().ai);
    return g.cards.some(c => {
      if (!R().isAlive(c) || R().isPinned(c) || c.malfunctioned || c.destroyed) return false;
      const d = R().lookupSoldier(c, key);
      return !!(d && d.weaponCat && /^(軽機関銃|中機関銃|重機関銃)/.test(d.weaponCat));
    });
  }
  /** グループ gi が敵グループ ti を撃つ時の、火力＋相手の地形の修正（これまでの AI の「今撃てる火力」と同じ計算） */
  function fireCalc(g, gi, ti) {
    const e = st().groups.player[ti], key = global.getFactionKey(st().ai);
    const base = R().relativeRange(g.distance, e.distance);
    const rr = Math.abs(gi - ti) > 1 ? Math.max(0, base - 1) : base;
    const fp = R().calcGroupFirepower(g, key, rr, { moving: false, crewMap: global.buildCrewMapFromPairs(g) });
    const mod = R().calcTerrainMod(e.terrain || [], false, { isFlank: gi !== ti, otherStack: g.terrain, encircled: !!e.encircled, attackRange: rr });
    return { fp, mod };
  }
  function effAgainst(g, gi, ti) { const f = fireCalc(g, gi, ti); return f.fp + f.mod; }
  /** 侵入してよい相手か（ユーザーの指示 2026-12-03）:
   *  相手が守りの固い地形（地形の修正 -2 以上: 森・建物など）にいる時はする。
   *  平地など射撃が効く地形にいる時は、撃てるなら射撃を優先して侵入しない。撃てない時はする */
  function infilOk(gi, ti) {
    try {
      const g = st().groups.ai[gi];
      const f = fireCalc(g, gi, ti);
      if (f.mod <= -2) return true;
      const eff = f.fp + f.mod;
      return !st().aiHand.some(c => isFireCard(c) && fireNeed(c) > 0 && fireNeed(c) <= eff);
    } catch (e) { return true; }
  }
  // 相手に置く不利な地形（捨て札を選ぶ時に、ほかの捨ててよい札より後に回す。ユーザーの指示 2026-12-03）
  const HARASS = ['WIRE', 'STREAM', 'MARSH', 'MINEFIELD', 'GULLY', 'BRUSH', 'WALL'];
  const harassCard = c => HARASS.indexOf(type(c)) >= 0 && !isCower(c);
  const terrainModOf = g => {
    const t = (g.terrain || []).filter(c => c && c.terrain && ['MOVEMENT', 'SMOKE'].indexOf(c.terrain.type) < 0);
    try { return t.length ? R().calcTerrainMod(t, false, { japanBuildings: global.jungleRulesActive() }) : 0; } catch (e) { return 0; }
  };
  /** 地形を置く時に選ばれる札（今の地形の選び方と同じ順: 好み → 守りの修正） */
  function nextCover(g, gi) {
    let best = null;
    st().aiHand.forEach(c => {
      if (!coverCardZ(c)) return;
      let pref = 0;
      try { pref = global.aiOwnTerrainPreference ? global.aiOwnTerrainPreference(type(c), g, gi) : 0; } catch (e) { pref = 0; }
      if (pref < 0) return;
      const mod = R().calcTerrainMod([c], false, { japanBuildings: global.jungleRulesActive() });
      if (!best || pref > best.pref || (pref === best.pref && mod < best.mod)) best = { c, pref, mod };
    });
    return best;
  }
  Z.usableFire = usableFire;

  async function turnHold() {
    const s = st(), key = global.getFactionKey(s.ai);
    s.aiActedGroups = new Set(); s.aiFiredGroups = new Set();
    s.aiActedThisTurn = false; s.aiActionCount = 0; s.aiEntrenchments = 0; s.aiDiscardedThisTurn = 0; s.aiDumpedThisTurn = false;
    const over = () => s.phase !== 'play' || global.settleDeckTimeLimit();
    global.checkWoundEndurance();
    if (over()) return;
    global.noteScenarioTurnStart('ai');
    await global.runBanzaiAtTurnStart('ai');
    if (over()) return;
    await global.aiEnterReinforcements();
    if (over()) return;
    const say = t => { if (global.UF_TACTICS && global.UF_TACTICS.logOn && global.ufReportLog) global.ufReportLog('tactic', t, 'ai'); };
    const S = {
      ownTerrain: async () => (await global.aiTryPlaceOwnTerrain()) || (await global.aiTryPlaceOwnPlain()),
      rally: global.aiTryRally, wire: global.aiTryRemoveWire, cross: global.aiTryCrossStream, repair: global.aiTryRepair, crew: global.aiTryCrewSetup,
      mine: async () => (await global.aiTryMineRemove()) || (await global.aiTryMineLateral()),
      weapon: global.aiTryPickupWeapon, receive: global.aiTryReceiveTransfer, loner: global.aiTryTransferLoner,
      cc: async () => await global.aiTryBanzai() || global.aiTryCC(), ccRetreat: global.aiTryRetreatFromCC, uninfiltrate: global.aiTryUninfiltrate,
      flameFire: global.aiTryFlameFire, heroWound: global.aiTryHeroWound,
      // 通常版の AI にあって強化版の流れになかった行動（ユーザーの指示 2026-12-03）
      afvOverrun: async () => global.AFV ? global.AFV.aiTryOverrun() : false, afvCC: async () => global.AFV ? global.AFV.aiTryCCAfv() : false,
      streamExit: global.aiTryStreamExit, trench: global.aiTryTrench, guard: global.aiTryGuardChange,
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
          if (s.aiActionCount === prev) global.markAIAction();
          continue outer;
        }
        break;
      }
      return n;
    };
    const act = async fn => {
      if (over() || !global.partisanActionRoom('ai')) return false;
      const prev = s.aiActionCount;
      const r = await fn();
      if (r && s.aiActionCount === prev) global.markAIAction();
      return !!r;
    };
    await global.aiUseRadio();
    if (over()) return;
    await global.aiUseOrdnance();
    if (over()) return;
    // 車両の発煙弾。撃った手番は、ほかの行動をしない（通常版の AI と同じ）
    const firedSmoke = await global.aiTryAfvSmoke();
    if (over()) return;
    if (!firedSmoke) hold: {
    await global.aiTrySniperCheck();
    if (over()) return;
    // H1. まず地形: 移動中のグループは、白兵戦などより先に地形で止まる（ユーザーの指示 2026-12-03）
    //     守りの修正が一番よい地形を選ぶ（よりよい地形へ横移動した後に、その地形を置くため）
    {
      const prevChart = global.__inChart;
      global.__inChart = true;
      try { await run(['ownTerrain']); } finally { global.__inChart = prevChart; }
    }
    if (over()) return;
    // H2. 困っていることを片づける（回復・白兵戦・鉄条網など）
    await run(['weapon', 'receive', 'loner', 'ccRetreat', 'streamExit', 'uninfiltrate', 'flameFire', 'heroWound', 'cc', 'rally', 'cross', 'wire', 'mine']);
    if (over()) return;
    await run(['afvOverrun', 'afvCC']);
    if (over()) return;
    // H2b. 地形にいないグループは横移動で入る。地形にいても、手札に今より守りの修正がよい地形があれば横移動で移る
    const gs = s.groups.ai || [];
    for (let i = 0; i < gs.length; i++) {
      const g = gs[i];
      if (over() || !alive(g) || s.aiActedGroups.has(i) || s.aiFiredGroups.has(i) || global.isMovingIgnoringOverlays(g)) continue;
      if (!s.aiHand.some(c => type(c) === 'MOVEMENT') || !s.aiHand.some(coverCardZ)) continue;
      let why = '守りの地形に入るため';
      const mv = { only: new Set([i]), lateral: true };
      if (inCover(g)) {
        const nc = nextCover(g, i), cur = terrainModOf(g);
        if (!nc || !(nc.mod < cur)) continue;
        why = `よりよい地形（修正 ${cur} → ${nc.mod}）に移るため`;
        mv.cycle = true; // 平地でなくても横移動できる指定（地形札の有無は上で確かめ済み）
      }
      if (await act(() => global.aiTryMove(mv))) say(`守り: GROUP ${g.name} が${why}横移動`);
    }
    if (over()) return;
    // H3. 射撃で減る枚数と、何もしないで捨てる枚数を比べる
    const targets = (s.groups.player || []).map((e, ti) => ({ ti, n: alive(e) ? e.cards.filter(c => R().isAlive(c)).length : 0 })).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
    const canFire = global.aiHasFireOption();
    const fireGain = canFire && targets.length ? 1 + targets[0].n : 0;
    const dumpable = s.aiHand.filter(c => holdKeep(c) < KEEP).length;
    const limitIdle = global.DISCARD_RULES.turnLimit(key, 0);
    const discardGain = s.aiActedThisTurn ? 0 : Math.min(dumpable, limitIdle === Infinity ? dumpable : limitIdle);
    if (canFire && (fireGain >= discardGain || s.aiActedThisTurn)) {
      let shots = 0;
      for (const t of targets) {
        for (let gi = 0; gi < gs.length; gi++) {
          if (over() || !alive(gs[gi]) || s.aiFiredGroups.has(gi) || s.aiActedGroups.has(gi)) continue;
          // 機関銃のあるグループは、効果の薄い射撃をしない（故障すると面倒なため。ユーザーの指示 2026-12-03）
          if (hasMG(gs[gi]) && effAgainst(gs[gi], gi, t.ti) < P.mgMinEff) continue;
          if (await act(() => global.aiFireAt([t.ti], { onlyGroup: gi }))) shots++;
        }
      }
      if (shots) say(`守り: 射撃${shots}回（山札を減らす。射撃で${fireGain}枚・捨て札なら${discardGain}枚）`);
    } else if (discardGain) {
      say(`守り: 撃たずに捨て札${discardGain}枚（射撃なら${fireGain}枚）`);
    }
    if (over()) return;
    await run(['repair', 'crew', 'guard', 'trench']);
    if (over()) return;
    }
    // H4. 捨て札は上限まで。残すのは使える射撃・回復1・隠蔽1・英雄（地形にいないグループがあれば地形と移動を1枚ずつ）
    s.aiDiscardTurn = !s.aiActedThisTurn;
    const attackDiscards = global.planAiDiscardAttacks();
    const dumped = [];
    while (global.aiRemainingDiscard() - dumped.length > 0 && s.aiHand.length > 0) {
      const reserved = global.aiReservedCover();
      let bi = -1, bv = Infinity;
      s.aiHand.forEach((c, i) => {
        if (reserved.has(c) || global.aiProtectRally(i, key) || !global.DISCARD_RULES.discardCardAllowed(c, 'ai')) return;
        const v = holdKeep(c);
        if (v >= KEEP) return;
        if (v < bv) { bv = v; bi = i; }
      });
      if (bi < 0) break;
      dumped.push(s.aiHand.splice(bi, 1)[0]);
    }
    s.aiHandCount = s.aiHand.length;
    await global.resolveAiDiscardAttacks(attackDiscards);
    if (over()) return;
    dumped.forEach(card => { global.pushTerrainToDiscard(card); global.DISCARD_RULES.revealVolksDiscard('ai', card); });
    if (dumped.length) s.aiDumpedThisTurn = true;
    global.renderHands();
    if (dumped.length) await global.showAIDiscard('AI: 捨て札 ' + dumped.length + '枚', dumped);
    if (!s.aiActedThisTurn && !dumped.length && s.aiHand.length) {
      let bi = -1, bv = Infinity;
      s.aiHand.forEach((c, i) => { if (type(c) === 'HERO') return; const v = holdKeep(c); if (v < bv) { bv = v; bi = i; } });
      if (bi > 0) s.aiHand.unshift(s.aiHand.splice(bi, 1)[0]);
    }
    global.endAITurn();
  }

  global.aiTurn = async function () {
    const s = st();
    if (s.phase !== 'play' || s.currentTurn !== 'ai' || global.settleDeckTimeLimit()) return;
    if (R() && applies()) return turnZ();
    if (R() && holdApplies()) return turnHold();
    return ai3Turn();
  };
  Z.goalDistance = goalDistance; Z.mainIndexes = mainIndexes; Z.mode = mode; Z.fireAgainst = fireAgainst; Z.keepValue = keepValue;
})(typeof window !== 'undefined' ? window : this);
