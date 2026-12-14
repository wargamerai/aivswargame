// uf_ai_tactics.js — AI の戦術（ユーザーの指示 2026-12-03。様子見のためローカルだけで試す）
//   戦術①: 相手の手札に射撃札がなければ、AI は射撃より前進を先にする。
//          山札1巡につき2回まで・2手番続けては使わない・戦術で判断が変わった時だけ数える
//   戦術②: AI に移動中のグループがある時の補充で、引く札に地形札がなければ山札の続き3枚以内の地形札と入れ替える（地形の種類は固定しない）
//   戦術③: AI にピンの兵がいる時の補充で、引く札に回復札（英雄も可）がなければ山札の続き3枚以内の回復札と入れ替える
//   入れ替えた札は山札の同じ位置に戻す。自軍の射撃の判定札は読まない
//   止める時は UF_TACTICS.on = false。行動ログには出さない（2026-12-04。確かめる時だけ logOn = true）
(function (global) {
  'use strict';
  const C = global.UF_TACTICS = Object.assign({
    on: true, logOn: false,
    advanceMax: 2,   // 戦術①: 山札1巡あたりの回数
    peek: 3,         // 戦術②③: 引く範囲の先を見る枚数
    advanceUsed: {}, // 山札の巡 → 使った回数
    lastAdvanceTurn: null,
    count: { advance: 0, terrain: 0, rally: 0 },
  }, global.UF_TACTICS || {});
  // 行動ログに出すのは、確かめる時に logOn = true にした日本語の画面だけ
  {
    let logOn = C.logOn;
    Object.defineProperty(C, 'logOn', {
      get: () => logOn && (typeof LANG === 'undefined' || LANG === 'ja'),
      set: v => { logOn = v; }, enumerable: true, configurable: true,
    });
  }
  const COVER =['WOODS', 'BUILDINGS', 'BRUSH', 'HILL', 'WALL', 'GULLY'];
  const R = () => global.INFANTRY_RULES;
  const st = () => global.state;
  const type = c => (c && c.terrain && String(c.terrain.type)) || '';
  const note = text => { if (C.logOn && typeof global.ufReportLog === 'function') global.ufReportLog('tactic', text, 'ai'); };
  const alive = g => g && !g.eliminated && g.cards.some(c => R().isAlive(c));
  const cycle = () => (st().terrainDeck && st().terrainDeck.cycle) || 0;

  // ---------- 戦術①
  function enemyHasNoFire() {
    const hand = st().playerHand || [];
    return !hand.some(c => type(c).indexOf('FIRE') === 0);
  }
  function advanceAllowed() {
    if (!C.on || !enemyHasNoFire()) return false;
    if ((C.advanceUsed[cycle()] || 0) >= C.advanceMax) return false;
    const t = st().turnCount || 0;
    // turnCount は両軍の手番ごとに1つ進む。AI の前の手番（2つ前）で使っていれば今回は使わない
    return !(C.lastAdvanceTurn != null && t - C.lastAdvanceTurn <= 2);
  }
  C.advanceAllowed = advanceAllowed;
  /** 戦術で判断が変わって前進した時に数える */
  C.noteAdvance = function () {
    const c = cycle();
    C.advanceUsed[c] = (C.advanceUsed[c] || 0) + 1;
    C.lastAdvanceTurn = st().turnCount || 0;
    C.count.advance++;
    note('戦術①: 相手に射撃札がないので前進（この巡 ' + C.advanceUsed[c] + '/' + C.advanceMax + '）');
  };
  /** uf_ai3.js の手番から呼ぶ。rd = いつもの判断、runMove = 前進を実行する関数 */
  C.tryAdvance = async function (rd, runMove) {
    if (!advanceAllowed()) return false;
    // いつもの判断でも前進が最初に来る（射撃できず動ける）なら、戦術は使わない＝数えない
    const normalMovesFirst = rd.move && !global.aiHasFireOption();
    if (normalMovesFirst) return false;
    const before = st().aiActionCount;
    const n = await runMove();
    if (!n && st().aiActionCount === before) return false;
    C.noteAdvance();
    return true;
  };

  // ---------- 戦術②③
  function cardAt(index) {
    try { return global.makeTerrainHandCard(index, 'ai'); } catch (e) { return null; }
  }
  const isCower = c => { const SH = global.SCENARIO_HELPERS; return !!(SH && SH.isCardDisabledAsTerrain && SH.isCardDisabledAsTerrain(st().scenario, c, st().aiRole === 'attacker')); };
  const isCover = c => COVER.indexOf(type(c)) >= 0 && !isCower(c);
  const isRally = c => type(c).indexOf('RALLY') === 0 || type(c) === 'HERO';
  function keepValue(c) {
    try { return global.AI3 ? global.AI3.value(c, global.AI3.stages()) : 1; } catch (e) { return 1; }
  }
  /** 引く範囲（先頭 k 枚）に want の札がなければ、続き peek 枚から1枚を入れ替える。protect の位置は動かさない */
  function stack(k, want, protect) {
    const draw = st().terrainDeck.draw;
    const cards = draw.slice(0, Math.min(draw.length, k + C.peek)).map(cardAt);
    const n = Math.min(k, draw.length);
    for (let i = 0; i < n; i++) if (cards[i] && want(cards[i])) { protect.add(i); return false; }
    let from = -1;
    for (let i = n; i < cards.length; i++) if (cards[i] && want(cards[i])) { from = i; break; }
    if (from < 0) return false;
    let to = -1, tv = Infinity;
    for (let i = 0; i < n; i++) {
      if (protect.has(i)) continue;
      const v = keepValue(cards[i]);
      if (v < tv) { tv = v; to = i; }
    }
    if (to < 0) return false;
    const tmp = draw[to]; draw[to] = draw[from]; draw[from] = tmp;
    protect.add(to);
    return true;
  }
  function prepareAiRefill() {
    const s = st();
    if (!C.on || !s.terrainDeck || !Array.isArray(s.terrainDeck.draw) || s.phase !== 'play') return;
    const k = global.getEffectiveHandMax('ai') - s.aiHand.length;
    if (k <= 0) return;
    const groups = (s.groups.ai || []).filter(alive);
    const protect = new Set();
    if (groups.some(g => global.aiIsGroupMoving(g)) && stack(k, isCover, protect)) {
      C.count.terrain++; note('戦術②: 移動中のグループがあるので地形札を引いた');
    }
    if (groups.some(g => g.cards.some(c => R().isAlive(c) && R().isPinned(c))) && stack(k, isRally, protect)) {
      C.count.rally++; note('戦術③: ピンの兵がいるので回復札を引いた');
    }
    // 戦術④: 守り側（ひたすら守るシナリオ）は、引く範囲に使える射撃札がなければ山札の続きから1枚入れ替える（射撃で山札を減らすため）
    const Z = global.UF_PLUS;
    if (Z && Z.holding && Z.holding() && Z.usableFire && stack(k, Z.usableFire, protect)) {
      C.count.fire = (C.count.fire || 0) + 1; note('戦術④: 守り側なので使える射撃札を引いた');
    }
  }
  const oldRefill = global.refillTurnHand;
  if (typeof oldRefill === 'function') {
    global.refillTurnHand = function (side, draw) {
      if (side === 'ai' && draw === undefined) { try { prepareAiRefill(); } catch (e) { /* 戦術が失敗しても補充は普通に行う */ } }
      return oldRefill.apply(this, arguments);
    };
  }
  // 新しい対戦が始まったら数え直す（山札を作り直した時）
  const oldInit = global.initTerrainDeck;
  if (typeof oldInit === 'function') {
    global.initTerrainDeck = function () {
      C.advanceUsed = {}; C.lastAdvanceTurn = null; C.count = { advance: 0, terrain: 0, rally: 0 };
      return oldInit.apply(this, arguments);
    };
  }
})(typeof window !== 'undefined' ? window : this);
