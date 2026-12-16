/* ============================================================
 * Up Front 歩兵ルールエンジン
 *
 * 対応範囲: 歩兵戦闘に関わるすべてのルール
 *   §3 プレイ準備 / §4 アクション / §5 移動と距離
 *   §6 射撃攻撃 / §7 地形修正 / §8 地形効果(歩兵分のみ)
 *   §9 隠ぺい / §10 ピン状態と回復 / §11 クルー操作兵器
 *   §12 移動射撃 / §13 人工地形 / §14 狙撃兵
 *   §15 コマンドコントロール / §16 デッキ・勝利点
 *   §17 側面射撃・包囲・側方移送・個人移送
 *   §18 兵器の所有(歩兵分のみ)
 *
 * 非対応(別プログラムにて管理):
 *   AFV / IG(歩兵砲) / 迫撃砲 / 砲兵類
 *   それらに固有のルール(オーバーラン, ボグ, ハッチ閉鎖, 命中効果表 等)
 *
 * 設計方針:
 *   - 状態を内部で持たず, 外部の game state を引数で受け取る純粋関数群
 *   - グローバル INFANTRY_RULES に公開
 *   - SOLDIER_CARDS / TERRAIN_CARDS など index.html 側のデータを参照
 * ============================================================ */
(function (global) {
  'use strict';

  // ===== 定数 =====================================================

  // §3.5 国籍別の手札枚数
  const HAND_LIMITS = {
    ger: 5,
    us:  6,
    rus: 4,
    ita: 4,
    fra: 6,
    fin: 5,
  };

  // §4.3 国籍別 1ターンに捨てられる未使用手札の上限
  // ドイツ: 1枚 (アクション有無に関わらず)
  // 米   : アクション無しのターンに 2 枚まで
  // ソ連 : アクション無しのターンに 何枚でも
  const DISCARD_LIMITS = {
    ger: { withAction: 1, withoutAction: 1 },
    us:  { withAction: 0, withoutAction: 2 },
    rus: { withAction: 0, withoutAction: Infinity },
    ita: { withAction: 0, withoutAction: 2 },
    fra: { withAction: 0, withoutAction: 1 },
    fin: { withAction: 1, withoutAction: 1 },
  };

  // §3.2 グループ編成の上下限 (歩兵)
  const GROUP_MIN = 2;
  const GROUP_MAX = 10;
  const MAX_GROUPS_INITIAL = 4;

  // §17.82 個人移送によりグループ人数の上限
  const TRANSFER_MAX = 11;

  // AFV/IG など歩兵ルールでは扱わない武器カテゴリ (前方一致)
  // 迫撃砲 は搭載のため NON_INFANTRY から除外（砲兵類だが歩兵ルール内で処理）
  const NON_INFANTRY_WEAPON_PREFIXES = ['バズーカ', 'パンツァーシュレック', 'PIAT', '歩兵砲'];

  // クルー操作兵器のカテゴリ (歩兵範囲)
  // 中機関銃 / 軽機関銃 / バズーカ / パンツァーシュレック / 迫撃砲（火炎放射器はクルー不要）
  const CREW_WEAPON_PREFIXES = [
    '中機関銃', '軽機関銃',
    // 'バズーカ', 'パンツァーシュレック',  // 搭載しないため処理からはずす
    '迫撃砲', '60mm迫撃砲', '50mm迫撃砲', '擲弾筒',
  ];

  // 砲兵類 (§19.12 赤5/6で自動故障)
  const ARTILLERY_PREFIXES = [
    '迫撃砲', '60mm迫撃砲', '50mm迫撃砲', '擲弾筒',
  ];

  // ボルトアクションライフル (移動射撃で半減 §12.11)
  const BOLT_ACTION_PREFIXES = ['ボルトアクション'];

  // §8.41 「湿地」内から射撃不可となる武器
  const NO_FIRE_FROM_MARSH = ['中機関銃', '迫撃砲', '60mm迫撃砲', '50mm迫撃砲'];
  // §8.52 「河川」内から射撃不可となる武器
  const NO_FIRE_FROM_STREAM = ['中機関銃', '迫撃砲', '60mm迫撃砲', '50mm迫撃砲'];

  // §10.12 ピン状態の兵士がいるグループは「移動」カードを置けない
  // §10.11 ピン兵士の火力は加算しない

  // ===== ヘルパ ====================================================

  function startsWithAny(s, prefixes) {
    if (!s) return false;
    return prefixes.some(p => s.indexOf(p) === 0);
  }

  function isInfantryWeapon(weaponCat) {
    return !startsWithAny(weaponCat, NON_INFANTRY_WEAPON_PREFIXES);
  }

  function isCrewWeapon(weaponCat) {
    return startsWithAny(weaponCat, CREW_WEAPON_PREFIXES);
  }

  function isArtillery(weaponCat) {
    return startsWithAny(weaponCat, ARTILLERY_PREFIXES);
  }

  function isBoltAction(weaponCat) {
    return startsWithAny(weaponCat, BOLT_ACTION_PREFIXES);
  }

  // ユニットカード(state.groups[].cards[i]) → 兵士定義(SOLDIER_CARDS から)
  function lookupSoldier(card, factionKey) {
    if (!card || !factionKey) return null;
    const list = (global.SOLDIER_CARDS && global.SOLDIER_CARDS[factionKey]) || [];
    if (!list.length) return null;
    // card.id 形式: "Ger_1" / "US_3" / "russian_5" / "Rus_31"
    // または "Ger 1" など (区切り問わず最後の数値を拾う)
    const m = String(card.id).match(/(\d+)\s*$/);
    if (!m) return null;
    const number = parseInt(m[1], 10);
    const printed = global.printedSoldierNumber?.(card.num);
    const base = Number.isInteger(printed) && printed !== card.num
      ? global.getSoldierDef(factionKey, card.num) : list.find(s => s.num === number) || null;
    const partisan = base && typeof global.partisanFaction === 'function' && global.partisanFaction(factionKey);
    const ig = base && global.state?.scenario?.infantryGuns?.[factionKey]?.[number];
    const eliteMorale = base && !base.afv && !base.infantryGun &&
      global.isEditorEliteFaction?.(factionKey) && Number(base.morale) === 1;
    const italianPanic = factionKey === 'ita' && base && !base.afv && !base.infantryGun &&
      global.italianFacingSoviets?.();
    // §18.2 拾った兵器を持っていれば、カードに印刷された兵器の代わりにそれを使う
    // §42 キャンペーンで変わった能力値（モラル・パニック・KIA・CCV）
    if (base && (eliteMorale || italianPanic || partisan || ig || card._statOverride || card.acquiredWeapon || card.destroyed || card.flameDiscarded)) {
      const d = { ...base, ...card._statOverride, ...card.acquiredWeapon, printedMorale: base.morale };
      // §22.4 印刷されていない火炎放射器を持つ間は KIA 値 -1、印刷されている火炎放射器を失ったら KIA 値 +1
      if (card.acquiredWeapon || card.destroyed || card.flameDiscarded) {
        const isFT = w => !!(w && w.indexOf('火炎放射器') === 0);
        const legacyDrop = card.flameDiscarded && isFT(d.weaponCat);
        const hasFT = !card.destroyed && !legacyDrop && isFT(d.weaponCat);
        const delta = (hasFT && !isFT(base.weaponCat)) ? -1 : (!hasFT && isFT(base.weaponCat)) ? 1 : 0;
        if (delta) {
          if (d.kiaFront !== '' && d.kiaFront != null) d.kiaFront = String((parseInt(d.kiaFront, 10) || 0) + delta);
          if (d.kiaBack !== '' && d.kiaBack != null) d.kiaBack = String((parseInt(d.kiaBack, 10) || 0) + delta);
        }
        if (legacyDrop) {
          d.weaponCat = d.weaponName = '非武装';
          d.range = Array(6).fill('0');
          d.rangeData = Array.from({ length: 6 }, () => ({ main: 0 }));
          d.xVal = '';
        }
      }
      if (eliteMorale) d.morale = '2';
      if (factionKey === 'ita' && card._statOverride?.panic != null) {
        d.panic = String(Math.max(num(d.panic), num(d.morale) - 1));
      }
      if (partisan) d.panic = String(Math.max(0, (parseInt(d.panic, 10) || 0) - 1));
      if (italianPanic) d.panic = String(num(d.panic) + 1);
      if (ig) {
        d.weaponCat = '歩兵砲';
        d.weaponName = ig.name || '歩兵砲';
        d.rangeData = Array.from({length:6}, () => ({main:0}));
        for (const field of ['morale', 'panic', 'kiaFront', 'kiaBack']) {
          if (ig[field] != null) d[field] = ig[field];
        }
        d.isInfantryGun = true;
        d.gunshieldDefense = ig.boxedDefense;
      }
      return d;
    }
    return base;
  }

  // ユニットの ピン状態フラグ (UI が card.pinned を持つ前提)
  function isPinned(card)   { return !!(card && card.pinned && !card.killed && !card.routed); }
  function isWounded(card)  { return !!(card && card.wounded); }
  /** §33.9 負傷の効果が働いているか（ヒーローカードでそのプレイヤーターンの間は止まる） */
  function isWoundActive(card) {
    if (!card || !card.wounded) return false;
    const st = (typeof window !== 'undefined' && window.state) || null;
    return !(st && card.woundSuspendedTurn != null && card.woundSuspendedTurn === (st.turnCount || 0));
  }
  /** §33.1 判定カードの「7w」列のランダム位置番号 */
  function rpc7wOf(judge) {
    const v = judge && judge.terrain && judge.terrain.dice && judge.terrain.dice['7w'];
    const n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }
  function isKilled(card)   { return !!(card && card.killed); }
  function isPanicked(card) { return !!(card && card.panicked); }
  function isAlive(card)    { return card && !card.killed && !card.routed && !card.panicked; }

  // 範囲インデックス: 距離(0-5, 6以上は5扱い)
  function rangeIndex(distance) {
    const d = Math.max(0, Math.min(5, Math.floor(distance)));
    return d;
  }

  // 数値文字列 → int (空/不正は0)
  function num(v) {
    const n = parseInt(v, 10);
    return isNaN(n) ? 0 : n;
  }

  // ===== §5 移動と距離 =============================================

  /**
   * §5.6 相対距離: 双方の距離チットの合計から算出。
   * 5を超えたら 10 - 合計 とする (5 のチット + 追加チットの仕組み)。
   * 0 未満は 0 として扱う(§5.51 撤退ルール)。
   */
  function relativeRange(distA, distB) {
    let sum = (distA | 0) + (distB | 0);
    // 5+追加 表現: ここでは合計のまま 5 を超えたら 10-sum
    if (sum > 5) sum = 10 - sum;
    if (sum < 0) sum = 0;
    return sum;
  }

  /**
   * §5.61 側方距離: 真正面でなく隣接もしていない場合 -1
   */
  function relativeRangeBetweenGroups(grp1, grp2, opts) {
    const base = relativeRange(grp1.distance, grp2.distance);
    if (!opts) return base;
    const sideways = opts.sameOpposing === false && opts.adjacent === false;
    return sideways ? Math.max(0, base - 1) : base;
  }

  /**
   * §5.51 後退可能か: 既に最近敵との相対距離が 0 で, それ以上下がれない場合 false
   * 後退モードを試みる時は呼び出し側で更新前に判定する。
   */
  function canRetreat(group, closestEnemyGroup, useRedRNCCard) {
    const newDist = group.distance - 1;
    const tmp = { distance: newDist };
    const newRR = relativeRange(tmp.distance, closestEnemyGroup.distance);
    if (newRR > 0) return true;
    // RR が 0 以下: 距離チットが 0 以下になっても 赤RNCの移動カードなら可
    if (newDist >= 0) return true; // 通常後退の範囲
    return !!useRedRNCCard;
  }

  /**
   * §5.7 ブロック位置: 真正面の敵グループとの相対距離 5 で前進不可
   */
  function isBlocked(group, opposingGroup) {
    if (!opposingGroup || opposingGroup.eliminated ||
        (opposingGroup.cards && !opposingGroup.cards.some(isAlive))) return false;
    return relativeRange(group.distance, opposingGroup.distance) >= 5 &&
      !group._overrunTargets?.includes(opposingGroup);
  }

  // ===== §6/§7 射撃力計算 ==========================================

  /**
   * §6.2 グループの利用可能火力
   * 引数:
   *   group       : { cards: [unit] }
   *   factionKey  : 'us'|'ger'|'rus'
   *   distance    : 相対距離 0-5
   *   crewMap     : { soldierIndex: assistantSoldierIndex } (任意)
   *   moving      : 移動中フラグ (§12)
   * 戻り値: 集計火力 (整数)
   */
  function calcGroupFirepower(group, factionKey, distance, ctx) {
    const opts = ctx || {};
    const idx = rangeIndex(distance);
    const inMarsh = isInMarsh(group);
    const inStream = isInStream(group);
    const needsFullCrew = inMarsh || inStream || hasTerrainType(group, 'WIRE');
    if (group._stun) return 0;
    // §11 クルーアシスタント（副兵）は射撃しない（主兵のクルー扱い）
    const assistantSet = new Set(Object.values(opts.crewMap || {}));
    let total = 0;
    group.cards.forEach((card, i) => {
      // §17.8 FAQ: 射撃に加えた移送兵だけを数え、その兵士は移動中として扱う。
      if (isPinned(card) || !isAlive(card) || (card.transfer && !group.transferFire?.has(card))) return;
      const moving = opts.moving || Boolean(card.transfer);
      // クルーアシスタントは火力に加算しない
      if (assistantSet.has(i)) return;
      // §20.531 射撃に参加しないことにした侵入兵
      if (card._noFire) return;
      const def = lookupSoldier(card, factionKey);
      const unarmed = !def?.weaponCat || def.weaponCat === '非武装' || card.destroyed || card.malfunctioned;
      // §45.5 日本軍の空挺兵（精鋭）と下士官（分隊長・副分隊長）は拳銃を持つ。非武装でも、黒のRNCの射撃カードなら相対距離5で1火力
      const japanesePistol = factionKey === 'jpn' && unarmed && opts.japanPistol &&
        (global.japaneseParatroopers?.() || ['分隊長', '副分隊長'].includes(def?.leader));
      const elitePistol = idx === 5 && (japanesePistol ||
        (factionKey === 'us' && opts.eliteBlackFire && global.isEditorEliteFaction?.(factionKey)));
      if ((card.malfunctioned || card.destroyed) && !elitePistol) return;
      if (!def) return;

      // 砲兵類/迫撃砲などは歩兵ルール対象外
      if (!isInfantryWeapon(def.weaponCat) && !elitePistol) return;
      if (elitePistol && (def.afv || def.infantryGun)) return;

      const rd = def.rangeData?.[idx];
      const assistant = group.cards[opts.crewMap?.[i]];
      const hasAssistant = isAlive(assistant) && !isPinned(assistant) && !assistant.transfer;
      const needsCrew = !!def.needsCrew;
      if ((inMarsh || inStream) && (isArtillery(def.weaponCat) || /中機関銃/.test(def.weaponCat))) return;
      if (needsFullCrew && needsCrew && (!hasAssistant || moving)) return;

      let fp;
      if (rd && rd.na) {
        fp = 0;
      } else if (rd && rd.noCrew != null && needsCrew && !hasAssistant) {
        // §11.1 クルー無し → 括弧内の値を使用
        fp = rd.noCrew;
      } else if (rd) {
        fp = rd.main;
      } else {
        fp = num(def.range[idx]);
      }
      // §26.3 迫撃砲の兵士は、迫撃砲の射程（命中数値の欄）では小火器の火力を持たない。
      //   最小射程未満（カードの「NA/nFP」）でだけ、主要操作者が n の小火器の火力を持つ
      if (isArtillery(def.weaponCat)) {
        const mfp = String((def.range && def.range[idx]) || '').match(/NA\s*\/\s*(\d+)\s*FP/);
        fp = mfp ? parseInt(mfp[1], 10) : 0;
      }

      // §8.41・§8.52・§13.32 は、クルーが揃っていても括弧内の値を使う。
      if (needsFullCrew && needsCrew) fp = rd?.noCrew ?? 0;

      // §12.1 移動射撃: 兵士火力は半減しない（基礎射撃力で半減）
      if (moving) {
        if (def.weaponCat.indexOf('中機関銃') === 0) fp = 0;
        // §12.12 対戦車ライフルは移動中に射撃できない。
        if (def.weaponCat.startsWith('対戦車ライフル')) fp = 0;
        // 軽機関銃は移動中、クルー無しは 0、クルーがいても () 内火力を使用
        if (def.weaponCat.indexOf('軽機関銃') === 0) {
          fp = hasAssistant && !rd?.na ? (rd?.noCrew ?? 0) : 0;
        }
        // §12.12 迫撃砲は移動中射撃不可
        if (isArtillery(def.weaponCat)) fp = 0;
        // §12.11 ボルトアクション・ライフルは移動中 ½（端数切り捨て）
        if (isBoltAction(def.weaponCat)) fp = Math.floor(fp / 2);
      }
      if (elitePistol) fp = Math.max(unarmed ? 0 : fp, 1);
      // §10.45 ヒーロー: その兵士1名の火力をそのターン2倍（2枚目なら3倍）。
      //   機関銃はクルーが完備していても () 内の火力を倍にする。迫撃砲は対象外
      if (card._heroEnhanced && fp > 0 && def.weaponCat.indexOf('迫撃砲') < 0) {
        let hfp = fp;
        if (def.weaponCat.indexOf('機関銃') >= 0 && rd && !rd.na && rd.noCrew != null) hfp = rd.noCrew;
        fp = hfp * (card._heroEnhanced >= 2 ? 3 : 2);
      }
      // §32.21 監視役（捕虜を監視している兵）は火力が半分（端数切り捨て）
      if (card.prisoners && card.prisoners.length) fp = Math.floor(fp / 2);
      // §33.2 負傷兵: 移動射撃はできない。火力は半分（端数切り捨て）。主武器が火砲（迫撃砲）なら火力ではなく命中頻度 -1（mortar.js）
      if (isWoundActive(card)) {
        if (moving) fp = 0;
        else if (!(def.weaponCat && def.weaponCat.indexOf('迫撃砲') >= 0)) fp = Math.floor(fp / 2);
      }
      total += fp;
    });
    // §8.41/8.52 湿地・河川の -1 は射撃解決時に calcTerrainMod が射撃力に適用する。
    return total;
  }

  /**
   * §6.41/§6.42/§7 地形修正:
   * カードリストから, 防御側に対する射撃修正値を求める。
   * §7.2: 最後に置かれた地形/移動カードの修正を採用。
   *        ただし最後が「移動」なら, 直前の地形カードの修正値も加算する。
   *        「煙幕/鉄条網」は更に積まれていれば加算する。
   * 引数:
   *   terrainStack: 場のグループに置かれた地形/移動カードのスタック (古→新)
   *                 各要素は { terrain: { type, modifier, sub } } を想定
   *   asAttacker  : true なら攻撃側として「○付き修正(+/-)」のみを返す
   *                 false なら防御側として「○無し修正」のみを返す
   * 戻り値: 修正値 (整数)
   */
  function _parseTerrainMod(rawMod) {
    if (!rawMod) return { atk: 0, def: 0 };
    const s = String(rawMod);
    const clean = s.replace(/[*⊙]/g, '');
    if (clean.indexOf('/') >= 0) {
      const parts = clean.split('/');
      return {
        atk: num(parts[0].replace(/[^\-+0-9]/g, '')),
        def: num(parts[1].replace(/[^\-+0-9]/g, '')),
      };
    }
    const v = num(clean.replace(/[^\-+0-9]/g, ''));
    if (s.indexOf('⊙') >= 0) return { atk: v, def: 0 };
    return { atk: 0, def: v };
  }

  function calcTerrainMod(terrainStack, asAttacker, opts) {
    return _terrainModItems(terrainStack, asAttacker, opts).reduce((s, x) => s + x.mod, 0);
  }

  /** スタックの「今いる地形」（移動・煙幕・鉄条網を飛ばした最上の地形）が type か */
  function _stackIsIn(stack, type) {
    return currentTerrainType({ terrain: stack }) === type;
  }

  /** 地形修正の項目リスト [{type, mod}]（calcTerrainMod / getTerrainModBreakdown 共通）
   *  opts.otherStack: 相手グループの地形スタック（§8.31/8.32 丘の例外判定）
   *  opts.attackRange / opts.isMortar: 涸れ谷内にも届く射撃の判定（§8.22）
   *  opts.encircled : 防御グループが包囲下（§8.9 障壁の修正なし） */
  function _terrainModItems(terrainStack, asAttacker, opts) {
    const result = [];
    if (!terrainStack || terrainStack.length === 0) return result;
    const o = opts || {};
    // §7.2 最新2枚まで。最新が地形ならその1枚、移動なら直前の地形または移動も有効。
    const movements = [];
    let terrainIndex = -1;
    let moveLimit = 2;
    for (let i = terrainStack.length - 1; i >= 0; i--) {
      const type = terrainStack[i]?.terrain?.type;
      if (!type || ['SMOKE', 'WIRE', 'TRENCH'].includes(type)) continue;
      if (type === 'MOVEMENT') {
        movements.push(i);
        continue;
      }
      if (movements.length < 2) terrainIndex = i;
      // §8.22 谷の中にも届く攻撃だけ、谷を出るまでの2枚の移動修正を使う。
      if (type === 'GULLY' && movements.length === 2 &&
          !canFireAtGully({ terrain: o.otherStack }, o.attackRange, o)) moveLimit = 1;
      break;
    }
    const earliestMove = movements[Math.min(moveLimit, movements.length) - 1] ?? Infinity;
    terrainStack.forEach((card, idx) => {
      const t = card && card.terrain;
      if (!t) return;
      if (t.type === 'MOVEMENT') {
        if (o.ignoreMovement || idx < earliestMove) return;
      } else if (idx !== terrainIndex && !['SMOKE', 'WIRE', 'TRENCH'].includes(t.type)) return;
      // 裏向き(平地扱い)は modifier 無視
      if (card._faceDown) return;
      // 地雷原は射撃修正に影響しない（平地扱い）
      if (t.type === 'MINEFIELD') return;
      if (t.type === 'TRENCH' && terrainStack.some(entry => entry?.terrain?.type === 'WIRE')) return;
      // §13.26 夜間シナリオでは煙幕は非機能カード（修正なし）
      if (t.type === 'SMOKE' && typeof window !== 'undefined' && window.state && window.state.isNight) return;
      // WALL: 被攻撃側のとき 正面(同位置敵) -2、隣のグループからの攻撃 -1。§8.9 包囲下は修正なし
      // 攻撃側には WALL の効果なし (modifier "-2*/-1" を一般処理させない)
      if (t.type === 'WALL') {
        if (!asAttacker && !o.encircled) result.push({ type: t.type, mod: o.isFlank ? -1 : -2 });
        return;
      }
      let m;
      if (o.japanBuildings && t.type === 'BUILDINGS') {
        m = { atk: 0, def: -3 };
      } else {
        m = _parseTerrainMod(t.modifier);
      }
      let v = asAttacker ? m.atk : m.def;
      // §8.31 丘からの射撃 +1 は、目標が丘・トーチカにいれば無し
      // §8.32 丘の防御 -1 は、攻撃側も丘にいれば無し
      if (t.type === 'HILL' && o.otherStack) {
        if (asAttacker && (_stackIsIn(o.otherStack, 'HILL') || _stackIsIn(o.otherStack, 'PILLBOX'))) v = 0;
        if (!asAttacker && _stackIsIn(o.otherStack, 'HILL')) v = 0;
      }
      if (v !== 0) result.push({ type: t.type, mod: v });
    });
    return result;
  }

  /**
   * calcTerrainMod の内訳を返す: terrain スタックの各カードごとに [{type, mod}, ...]
   */
  function getTerrainModBreakdown(terrainStack, asAttacker, opts) {
    return _terrainModItems(terrainStack, asAttacker, opts);
  }

  // ===== §6.5/§6.6 射撃結果解決 ====================================

  /**
   * §6.5 1名の兵士に対する射撃結果を出す。
   * 引数:
   *   finalFP : 修正後最終射撃力
   *   rnc     : 引いたカードの RNC 数値 (黒は正/赤は負)
   *   soldier : 兵士定義
   *   wasPinned: 既にピン状態か
   *   rncRPC  : 同カードの RPC (パニック→潰走判定用, 0..9)
   * 戻り値: { result: 'NONE'|'PIN'|'PANIC_KIA'|'PANIC_ROUT'|'KIA' }
   */
  function resolveFireOnSoldier(finalFP, rnc, soldier, wasPinned, rncRPC, moraleMod, panicMod, kiaMod, woundRPN, boxedDefense = false) {
    soldier = fireDefenseProfile(soldier, boxedDefense);
    const res = _resolveFireOnSoldierCore(finalFP, rnc, soldier, wasPinned, rncRPC, moraleMod, panicMod, kiaMod);
    // §45.45 バンザイ突撃の負傷判定に使う（その RNC の「7W」の列の数字）
    if (woundRPN != null) res.woundRPN = woundRPN;
    // §33.1 負傷: 敗走、または最終攻撃値が KIA の最低値と等しいとき。パニックによる戦死は除く。
    //   その RNC の「7w」列のランダム位置番号が兵士の印刷された士気値と等しければ、代わりに負傷
    if (soldier && !soldier.afv && !soldier.isInfantryGun && woundRPN != null) {
      const sum = (finalFP | 0) + (rnc | 0);
      const kMod = kiaMod || 0;
      let eligible = false;
      if (res.result === 'PANIC_ROUT') eligible = true;
      else if (res.result === 'KIA') eligible = sum === (wasPinned ? num(soldier.kiaBack) : num(soldier.kiaFront)) + kMod;
      if (eligible && woundRPN === num(soldier.printedMorale ?? soldier.morale)) return { result: 'WOUND', replaced: res.result };
    }
    return res;
  }

  function fireDefenseProfile(soldier, boxedDefense) {
    return boxedDefense && soldier?.gunshieldDefense ? { ...soldier, ...soldier.gunshieldDefense } : soldier;
  }

  function fireDefenseValues(soldier, wasPinned, modifier, kiaMod, boxedDefense = false) {
    const profile = fireDefenseProfile(soldier, boxedDefense);
    return {
      morale: parseInt(wasPinned ? profile?.panic : profile?.morale, 10) + (modifier || 0),
      kia: num(wasPinned ? profile?.kiaBack : profile?.kiaFront) + (kiaMod || 0),
    };
  }

  function weaponMoralePenalty(card, soldier) {
    return card?.malfunctioned || card?.destroyed || soldier?.weaponCat === '非武装' ? 1 : 0;
  }

  // §6.531 0rはカード裏面の潰走条件で判定する。攻撃時のパニック修正とは別。
  function routThreshold(soldier) {
    if (soldier?.rncRoute === 'unless KIA') return -1;
    const printed = />\s*(\d+)/.exec(soldier?.rncRoute || '');
    return printed ? Number(printed[1]) : num(soldier?.panic);
  }

  function _resolveFireOnSoldierCore(finalFP, rnc, soldier, wasPinned, rncRPC, moraleMod, panicMod, kiaMod) {
    const sum = (finalFP | 0) + (rnc | 0);
    if (!soldier) return { result: 'NONE' };
    const { morale, kia } = fireDefenseValues(soldier, wasPinned, wasPinned ? panicMod : moraleMod, kiaMod);
    if (kia > 0 && sum >= kia) return { result: 'KIA' };
    if (sum >= morale) {
      if (!wasPinned) return { result: 'PIN' };
      const rpc = (rncRPC == null) ? 0 : (rncRPC | 0);
      if (rpc > routThreshold(soldier)) return { result: 'PANIC_ROUT' };
      return { result: 'PANIC_KIA' };
    }
    return { result: 'NONE' };
  }

  /**
   * §6.6 グループ内全兵士へ順次解決
   * draws: [{rnc, rpc}, ...] (兵士数と同数, 各兵士1枚)
   * 戻り値: 各兵士の結果配列
   */
  function resolveFireOnGroup(group, factionKey, finalFP, draws) {
    return group.cards.map((card, i) => {
      if (!isAlive(card)) return { result: 'NONE' };
      const def = lookupSoldier(card, factionKey);
      const draw = draws[i] || {};
      const modifier = -weaponMoralePenalty(card, def);
      return resolveFireOnSoldier(finalFP, draw.rnc, def, isPinned(card), draw.rpc, modifier, modifier);
    });
  }

  /** §13.1 煙幕と鉄条網を飛ばし、現在の地形とその上の移動カードを調べる。 */
  function movementAboveTerrain(group) {
    const stack = group?.terrain || [];
    let moveCount = 0;
    let lastMove = null;
    for (let i = stack.length - 1; i >= 0; i--) {
      const card = stack[i];
      const type = card?.terrain?.type;
      if (!type || type === 'SMOKE' || type === 'WIRE') continue;
      if (type !== 'MOVEMENT') return { baseType: type, moveCount, lastMove };
      if (!lastMove) lastMove = card;
      moveCount++;
    }
    return { baseType: null, moveCount, lastMove };
  }

  // ===== §8.2 涸れ谷 (GULLY) ========================================

  /**
   * グループが GULLY 内にいるか判定する。
   * §8.22: GULLY の上に移動1枚だけならまだ GULLY 内。
   *        移動2枚以上 or 別の地形カードで脱出。
   */
  function isInGully(group) {
    const { baseType, moveCount } = movementAboveTerrain(group);
    return baseType === 'GULLY' && moveCount < 2;
  }

  /** §8.2 GULLY内グループへの射撃が可能か (例外判定) */
  function canFireAtGully(srcGroup, distance, opts) {
    // 例外: 狙撃、迫撃砲、丘上、CC、相対距離5
    if (opts && opts.isSniper) return true;
    if (opts && opts.isMortar) return true;
    if (opts && opts.isCC) return true;
    if (distance === 5) return true;
    return currentTerrainType(srcGroup) === 'HILL';
  }

  /** §8.2 丘と涸れ谷の間は双方向に射撃できる。 */
  function gullyFireAllowed(source, target, distance) {
    return (!isInGully(source) || canFireAtGully(target, distance)) &&
      (!isInGully(target) || canFireAtGully(source, distance));
  }

  // ===== §8.4 湿地 (MARSH) ==========================================

  /**
   * §8.42・§13.4 湿地は移動2枚で抜ける。
   */
  function isInMarsh(group) {
    const { baseType, moveCount } = movementAboveTerrain(group);
    return baseType === 'MARSH' && moveCount < 2;
  }

  /**
   * §8.42 湿地上の移動カード枚数を返す
   */
  function marshMoveCount(group) {
    return movementAboveTerrain(group).moveCount;
  }

  /**
   * §8.42 湿地上に地形カードを置けるか（移動2枚必要）
   */
  function canPlaceTerrainOnMarsh(group) {
    const { baseType, moveCount, lastMove } = movementAboveTerrain(group);
    if (baseType !== 'MARSH' || moveCount >= 2) return true;
    const side = typeof _groupSideIdx === 'function' ? _groupSideIdx(group)?.side : null;
    return lastMove?._moveMode === 'lateral' && Boolean(side && global.partisanSide?.(side));
  }

  /**
   * §8.22 涸れ谷上の移動カード枚数を返す
   */
  function gullyMoveCount(group) {
    return movementAboveTerrain(group).moveCount;
  }

  /**
   * §8.22 涸れ谷上に地形カードを置けるか（向きにかかわらず、移動カード1枚の上に置ける）
   */
  function canPlaceTerrainOnGully(group) {
    const { baseType, moveCount } = movementAboveTerrain(group);
    return baseType !== 'GULLY' || moveCount >= 1;
  }

  // ===== §8.5 河川 (STREAM) ==========================================

  /** §5.2・§8.53 渡河の移動カードを含めて2枚置けば河川を出る。 */
  function isInStream(group) {
    const { baseType, moveCount } = movementAboveTerrain(group);
    return baseType === 'STREAM' && moveCount < 2;
  }

  /** §8.53 渡河に成功していれば移動カードが残る。歩兵砲は2枚目で渡河判定。 */
  function hasCrossedStream(group) {
    const { baseType, moveCount } = movementAboveTerrain(group);
    if (baseType !== 'STREAM' || moveCount === 0) return false;
    const side = global._groupSideIdx?.(group)?.side;
    return moveCount >= (side && global.groupHasInfantryGun?.(group, side) ? 2 : 1);
  }

  /** 移動カードが渡河カード(sub=渡河)か */
  function isFordCard(card) {
    return !!(card && card.terrain && card.terrain.sub && card.terrain.sub.indexOf('渡河') >= 0);
  }

  /**
   * §8.5 河川上の移動カード枚数を返す（渡河成功した移動カードも含む）
   */
  function streamMoveCount(group) {
    const { baseType, moveCount } = movementAboveTerrain(group);
    return baseType === 'STREAM' ? moveCount : 0;
  }

  /**
   * §8.53 河川上に地形カードを置けるか: 渡河に成功していればよい（渡河カードの次は、移動カードでも地形カードでもよい）
   *   （ユーザーの指示 2026-11-07。前は渡河成功＋移動1枚＝合計2枚を求めていた）
   */
  function canPlaceTerrainOnStream(group) {
    if (!isInStream(group)) return true;
    return hasCrossedStream(group);
  }

  // ===== §8.6-8.8 建物・森林・繁み ===================================

  /** グループが指定typeの地形内にいるか（移動1枚ではまだ影響下 §7.4） */
  function isInTerrainType(group, type) {
    return currentTerrainType(group) === type;
  }

  /** §5.2 グループが今いる地形の種類。地形カードの上に移動カードが2枚あれば平地。
   *  煙幕・鉄条網は地形カードではないので飛ばす。地形が無ければ 'PLAIN' */
  function currentTerrainType(group) {
    const st = (group && group.terrain) || [];
    let moves = 0;
    for (let i = st.length - 1; i >= 0; i--) {
      const c = st[i];
      const t = c && c.terrain;
      if (!t) continue;
      if (['SMOKE','WIRE','TRENCH'].includes(t.type)) continue;
      if (t.type === 'MOVEMENT') { moves++; continue; }
      if (c._faceDown || c._isPlain || t.type === 'PLAIN') return 'PLAIN';
      return moves >= 2 ? 'PLAIN' : t.type;
    }
    return 'PLAIN';
  }

  function isInBuildings(group) { return isInTerrainType(group, 'BUILDINGS'); }
  function isInWoods(group) { return isInTerrainType(group, 'WOODS'); }
  function isInBrush(group) { return isInTerrainType(group, 'BRUSH'); }

  // ===== §9 隠ぺい =================================================

  /**
   * §9.1 隠ぺいカードによる射撃力減算
   *   concealmentValue: 1..3 (カード値)
   * 戻り値: 修正後最終射撃力
   */
  function applyConcealment(finalFP, concealmentValue) {
    return Math.max(0, (finalFP | 0) - (concealmentValue | 0));
  }

  // ===== §10 ピン状態と回復 =========================================

  function pinSoldier(card)   { card.pinned = true; }
  function unpinSoldier(card) { card.pinned = false; }

  /** §18.1 侵入状態が解除される前に、落とした兵器の行き先を記録する。 */
  function recordInfiltratorWeaponDrop(card) {
    if (!card._dropSide && card.infiltrating && card.infiltratedGroupSide && card.infiltratedGroupIdx != null) {
      card._dropSide = card.infiltratedGroupSide;
      card._dropIdx = card.infiltratedGroupIdx;
    }
  }

  function killSoldier(card) {
    recordInfiltratorWeaponDrop(card);
    card.killed = true;
    global.recordTerrainClaimAfterLoss?.(card);
  }

  function routSoldier(card)  {
    // §32.12 相対射程5に敵の歩兵グループがいれば、敗走の代わりに降伏して捕虜になることがある（index.html の onSoldierRout）
    if (card && !card.captured && typeof global.onSoldierRout === 'function' && global.onSoldierRout(card)) return;
    recordInfiltratorWeaponDrop(card);
    card.routed = true;
    global.recordTerrainClaimAfterLoss?.(card);
  }

  /**
   * §10.2 回復: rallyValue 名までピン解除
   * - rallyValue がピン人数以上 → 全員強制解除 (§10.21)
   * - rallyValue がピン人数未満 → targets[] (任意指定) を解除
   */
  function applyRally(group, rallyValue, targets) {
    const pinIdx = group.cards
      .map((c, i) => (isPinned(c) && isAlive(c)) ? i : -1)
      .filter(i => i >= 0);
    if (pinIdx.length === 0) return [];
    if (rallyValue >= pinIdx.length) {
      pinIdx.forEach(i => unpinSoldier(group.cards[i]));
      return pinIdx;
    }
    const sel = (targets && targets.length === rallyValue)
      ? targets.filter(i => pinIdx.indexOf(i) >= 0)
      : pinIdx.slice(0, rallyValue);
    sel.forEach(i => unpinSoldier(group.cards[i]));
    return sel;
  }

  /**
   * §10.23 全回復: 1グループ内の全ピン解除 (アクション1消費)
   * リーダー条件は呼び出し側で確認。
   */
  function applyFullRally(group) {
    const cleared = [];
    group.cards.forEach((c, i) => {
      if (isPinned(c) && isAlive(c)) { unpinSoldier(c); cleared.push(i); }
    });
    return cleared;
  }

  /**
   * §10.3 自発的パニック: ピンの兵士をアクション消費なしで除去。
   * RNC を引いて 6.53 のパニック/潰走判定を再現。
   */
  function selfPanicSoldier(group, soldierIdx, rnc, rpc) {
    const card = group.cards[soldierIdx];
    if (!card || !isPinned(card) || !isAlive(card)) return { result: 'NONE' };
    const def = lookupSoldier(card, currentFactionOf(group));
    const panic = num(def && def.panic);
    if (rpc > panic) {
      routSoldier(card);
      return { result: 'PANIC_ROUT' };
    }
    killSoldier(card);
    return { result: 'PANIC_KIA' };
  }
  // 補助: グループにメタとして陣営キーを持たせる前提 (group._faction)
  function currentFactionOf(group) { return group && group._faction; }

  // ===== §11 クルー操作兵器 ========================================

  /**
   * §11.1 クルー設定: アシスタントを兵士 i に割り当てる
   * crewMap[i] = j (i: クルー兵器持ち, j: アシスタント)
   */
  function assignCrew(crewMap, weaponBearerIdx, assistantIdx) {
    crewMap[weaponBearerIdx] = assistantIdx;
  }

  function releaseCrew(crewMap, weaponBearerIdx) {
    delete crewMap[weaponBearerIdx];
  }

  // ===== §13 人工地形 (煙幕/鉄条網) ================================

  /**
   * §13.243 風による煙幕一掃: 引いたカードの sub に 'BREEZE' を含む場合に
   *         全グループの 煙幕カードを除去対象として返す。
   * 戻り値: 除去対象 [{groupRef, cardIdx}, ...]
   */
  function breezeRemovesSmoke(allGroups) {
    const out = [];
    allGroups.forEach(g => {
      (g.terrain || []).forEach((tc, i) => {
        if (tc.terrain && tc.terrain.type === 'SMOKE') {
          out.push({ groupRef: g, cardIdx: i });
        }
      });
    });
    return out;
  }

  /**
   * §13.31/13.32 鉄条網を含む射撃修正
   * 防御側 (鉄条網上) は攻撃側射撃力 +1
   * 攻撃側 (鉄条網上) は射撃力 -1
   */
  function wireFireMod(attackerStack, defenderStack) {
    let mod = 0;
    const has = (stack, t) => (stack || []).some(c => c.terrain && c.terrain.type === t);
    if (has(defenderStack, 'WIRE')) mod += 1;
    if (has(attackerStack, 'WIRE')) mod -= 1;
    return mod;
  }

  // ===== §14 狙撃兵 =================================================

  /**
   * §14.3 狙撃解決:
   *   sniperKIArange: [low, high] (例 [5,6])
   *   sniperPINrange: [low, high] (例 [3,4])
   *   rnc: 引いた数字 (色は無関係, 絶対値で判定)
   */
  function resolveSniper(sniperKIArange, sniperPINrange, rnc) {
    const v = Math.abs(rnc | 0);
    const inRange = (rng, x) => rng && x >= rng[0] && x <= rng[1];
    if (inRange(sniperKIArange, v)) return { result: 'KIA' };
    if (inRange(sniperPINrange, v)) return { result: 'PIN' };
    return { result: 'MISS' };
  }

  /**
   * §14.4 狙撃兵チェック: 防御側のアクション
   *   rnc: 黒数字
   *   sniperRnc: 狙撃が攻撃に使った RNC (色無関係, 絶対値)
   * 黒で sniperRnc より大きければ狙撃カードは「非機能」化。
   */
  function sniperCheck(rnc, sniperRnc, isBlack) {
    if (!isBlack) return false;
    return Math.abs(rnc | 0) > Math.abs(sniperRnc | 0);
  }

  // ===== §15 コマンドコントロール ==================================

  /**
   * §15.2/15.3/15.4 SL/ASL の状態から手札枚数を算出。
   * 引数:
   *   factionKey: 'ger'|'us'|'rus'
   *   slState : 'ok'|'pinned'|'killed'
   *   aslState: 'ok'|'pinned'|'killed'
   *   commissar: コミッサールがいる場合 'ok'|'pinned'|'killed' (ソ連用)
   * 戻り値: 手札制限枚数
   */
  function calcHandLimit(factionKey, slState, aslState, commissar) {
    const base = HAND_LIMITS[factionKey] || 5;
    const sl = slState  || 'ok';
    const asl = aslState || 'ok';

    // §15.51 ソ連でコミッサールがいれば SL/ASL のどちらかとして機能
    // §15.4 SL と ASL 両方除去 → 以後ずっと -1
    if (sl === 'killed' && asl === 'killed') {
      if (commissar && commissar !== 'killed') return base; // 代替が生きている
      return base - 1;
    }
    // §15.2 自ターン終了時に SL がピン or 当ターンに除去 → -1
    if (sl === 'pinned' || sl === 'killed') return base - 1;
    return base;
  }

  /**
   * §15.6 アンバランス: 相手が 1 グループのみ → 自分は手札を 1 枚追加で引ける
   */
  function ambalanceBonus(opponentGroups) {
    const alive = opponentGroups.filter(g => g.cards.some(isAlive));
    return alive.length <= 1 ? 1 : 0;
  }

  /**
   * §15.52 コミッサール特典: 同一グループ内の兵士のモラル/パニック値 +1
   */
  function commissarBonus(group, factionKey) {
    const hasUnpinnedCommissar = group.cards.some(c => {
      if (!isAlive(c) || isPinned(c)) return false;
      const def = lookupSoldier(c, factionKey);
      return def && /コミッサール/.test(def.rank || '');
    });
    return hasUnpinnedCommissar ? 1 : 0;
  }

  // ===== §16 アクションデッキ・勝利点 ==============================

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * デッキ管理: 山札が尽きたら捨て札をシャッフルして新たな山札に。
   * 1サイクル = 1デッキ経過。
   */
  function recycleDeck(deck) {
    deck.draw = shuffle(deck.discard);
    deck.discard = [];
    deck.cycle = (deck.cycle | 0) + 1;
    return deck;
  }

  function drawFrom(deck) {
    if (!deck.draw || deck.draw.length === 0) {
      if (!deck.discard || deck.discard.length === 0) return null;
      recycleDeck(deck);
    }
    return deck.draw.shift();
  }

  function discardTo(deck, card) {
    deck.discard = deck.discard || [];
    deck.discard.push(card);
  }

  /**
   * §16.4 勝利点計算 (歩兵分のみ, AFV/IG は別管理)
   * 引数:
   *   ownGroups: 自軍グループ
   *   killedEnemy: KIA で除去した敵兵士数
   *   killedLeaders: 戦死させた指揮官/クルー数 (歩兵)
   *   captives: 捕虜数 (§32)
   *   woundedEnemy: 負傷状態 / 潰走で除去した敵兵士数
   * 戻り値: 勝利点 (整数)
   */
  function calcVictoryPoints(ownGroups, killedEnemy, killedLeaders, captives, woundedEnemy) {
    let vp = 0;
    // 自軍グループ: ピン状態でない / 移動中でない 兵士数 × 距離チット
    ownGroups.forEach(g => {
      const cnt = g.cards.filter(c => isAlive(c) && !isPinned(c) && !c.moving).length;
      vp += cnt * (g.distance | 0);
    });
    vp += (killedEnemy | 0) * 2;       // §16.4 KIA で除去した敵兵士 1 人 = 2 点
    vp += (killedLeaders | 0) * 2;     // §16.4 戦死指揮官/クルー 1 人 = 2 点
    vp += (captives | 0) * 5;          // §32 捕虜 1 人 = 5 点
    vp += (woundedEnemy | 0) * 1;      // 負傷状態 / 潰走除去 = 1 点
    return vp;
  }

  /**
   * §16.5 崩壊した分隊: 自ユニットカードの半分を超える損害で負け
   */
  function isSquadCollapsed(allOwnSoldiers, lostCount) {
    return (lostCount | 0) > Math.floor((allOwnSoldiers | 0) / 2);
  }

  // ===== §17 側面射撃 / 包囲 / 移送 =================================

  /**
   * §17.1/§17.4 側面射撃中の射撃力 2 倍 (火炎放射器を除く)
   */
  function flankFireMultiplier(weaponCat) {
    if (!weaponCat) return 2;
    if (weaponCat.indexOf('火炎放射器') === 0) return 1;
    return 2;
  }

  /**
   * §17.2 隣接条件: アルファベット名称が直前/直後のグループに対してのみ
   *        側面にまわり込める。
   */
  function isAdjacentByName(name1, name2) {
    if (!name1 || !name2) return false;
    const a = name1.charCodeAt(0), b = name2.charCodeAt(0);
    return Math.abs(a - b) === 1;
  }

  /**
   * §17.6 包囲条件: 同一敵グループに対し、相手を挟む 2 自軍グループが
   *        各々相対距離 4 以下にある(初回は4以下, その後5まで維持可)
   */
  function canEncircle(myGroup1, myGroup2, enemyGroup) {
    const r1 = relativeRange(myGroup1.distance, enemyGroup.distance);
    const r2 = relativeRange(myGroup2.distance, enemyGroup.distance);
    return r1 <= 4 && r2 <= 4;
  }

  /**
   * §17.8 個人移送条件:
   *   - 自軍隣接グループ
   *   - 同じ距離チット
   *   - 包囲下でない / 地雷原・鉄条網にいない
   *   - どちらかにピン状態でないリーダー
   *   - 兵士は非ピン
   * 戻り値: { ok: bool, reason: string }
   */
  function isDesignatedCrew(group, card) {
    const num = Number(card.num);
    return Number.isInteger(num) && Object.entries(group.crewPairs || {})
      .some(([operator, assistant]) => Number(operator) === num || Number(assistant) === num);
  }

  function canIndividualTransfer(fromGroup, toGroup, soldierIdx, factionKey) {
    if (!fromGroup || !toGroup) return { ok: false, reason: 'group missing' };
    if (fromGroup === toGroup) return { ok: false, reason: 'same group' };
    if (fromGroup.distance !== toGroup.distance) return { ok: false, reason: 'distance mismatch' };
    if (fromGroup.encircled || toGroup.encircled) return { ok: false, reason: 'encircled' };
    if (hasTerrainType(fromGroup, 'WIRE') || hasTerrainType(fromGroup, 'MINEFIELD'))
      return { ok: false, reason: 'wire/mine' };
    const soldier = fromGroup.cards[soldierIdx];
    if (!soldier || !isAlive(soldier) || isPinned(soldier) || soldier.transfer || soldier.infiltrating || isDesignatedCrew(fromGroup, soldier))
      return { ok: false, reason: 'soldier invalid' };
    if (!isAdjacentByName(fromGroup.name, toGroup.name))
      return { ok: false, reason: 'not adjacent' };
    // §17.82 移送先 11 名以上にできない
    if (toGroup.cards.length >= TRANSFER_MAX)
      return { ok: false, reason: 'target full' };
    // どちらかに非ピンのリーダー必要
    const hasLeader = (g) => g.cards.some(c => {
      if (!isAlive(c) || isPinned(c)) return false;
      const d = lookupSoldier(c, factionKey);
      return d && d.leader;
    });
    if (!hasLeader(fromGroup) && !hasLeader(toGroup))
      return { ok: false, reason: 'no leader' };
    return { ok: true };
  }

  function hasTerrainType(group, type) {
    return (group.terrain || []).some(c => c.terrain && c.terrain.type === type);
  }

  /**
   * §17.9 グループ設立条件:
   *   - 個人移送で 2 名以上を新ポジションへ送り出す
   *   - 新ポジションに自軍グループがない
   */
  function canEstablishNewGroup(allOwnGroups, newName, transferSoldiers) {
    if (!newName) return false;
    if (allOwnGroups.some(g => g.name === newName)) return false;
    return transferSoldiers && transferSoldiers.length >= 2;
  }

  // ===== §18 兵器の所有 ============================================

  /**
   * §18.1 KIA で除去された兵士の兵器処理:
   *   湿地/河川にいる/移動中なら 兵器も失われる
   *   それ以外は グループにチットとして残る
   */
  function disposeWeaponOnKIA(group, soldierCard, factionKey) {
    const def = lookupSoldier(soldierCard, factionKey);
    if (!def) return { lost: true };
    const inLost = hasTerrainType(group, 'STREAM') || hasTerrainType(group, 'MARSH') || soldierCard.moving;
    if (inLost) return { lost: true };
    group.weaponPool = group.weaponPool || [];
    group.weaponPool.push({
      weaponCat: def.weaponCat,
      weaponName: def.weaponName,
      range: def.range.slice(),
    });
    return { lost: false };
  }

  /**
   * §18.2 兵器の所有試行:
   *   兵士 (非ピン) が グループの兵器プールから 1 つを所有する。
   *   黒RNC で成功, 赤RNC なら失敗してアクション消費のみ。
   */
  function tryAcquireWeapon(group, soldierIdx, weaponPoolIdx, rnc, isBlack) {
    if (!isBlack) return { ok: false };
    const card = group.cards[soldierIdx];
    if (!card || !isAlive(card) || isPinned(card)) return { ok: false };
    const w = (group.weaponPool || [])[weaponPoolIdx];
    if (!w) return { ok: false };
    card.acquiredWeapon = w;
    group.weaponPool.splice(weaponPoolIdx, 1);
    return { ok: true, weapon: w };
  }

  // ===== 公開 ======================================================

  const API = {
    // constants
    HAND_LIMITS, DISCARD_LIMITS,
    GROUP_MIN, GROUP_MAX, MAX_GROUPS_INITIAL, TRANSFER_MAX,

    // helpers
    lookupSoldier, isInfantryWeapon, isCrewWeapon, isArtillery, isBoltAction,
    isPinned, isWounded, isWoundActive, rpc7wOf, isKilled, isPanicked, isAlive,
    rangeIndex,

    // distance/movement
    relativeRange, relativeRangeBetweenGroups, canRetreat, isBlocked,

    // firepower
    calcGroupFirepower, calcTerrainMod, getTerrainModBreakdown, rangeIndex,

    // gully
    isInGully, canFireAtGully, gullyFireAllowed, gullyMoveCount, canPlaceTerrainOnGully,

    // marsh
    isInMarsh, marshMoveCount, canPlaceTerrainOnMarsh,

    // stream
    isInStream, hasCrossedStream, isFordCard, streamMoveCount, canPlaceTerrainOnStream,

    // terrain type checks
    isInTerrainType, currentTerrainType, isInBuildings, isInWoods, isInBrush,

    // fire resolution
    resolveFireOnSoldier, resolveFireOnGroup, fireDefenseValues, weaponMoralePenalty, routThreshold,
    applyConcealment,

    // pin/recovery
    pinSoldier, unpinSoldier, killSoldier, routSoldier,
    applyRally, applyFullRally, selfPanicSoldier,

    // crew
    assignCrew, releaseCrew,

    // smoke/wire
    breezeRemovesSmoke, wireFireMod,

    // sniper
    resolveSniper, sniperCheck,

    // command control
    calcHandLimit, ambalanceBonus, commissarBonus,

    // deck
    shuffle, recycleDeck, drawFrom, discardTo,

    // VP
    calcVictoryPoints, isSquadCollapsed,

    // flank/encirclement/transfer
    flankFireMultiplier, isAdjacentByName, canEncircle,
    isDesignatedCrew, canIndividualTransfer, canEstablishNewGroup, hasTerrainType,

    // weapon ownership
    disposeWeaponOnKIA, tryAcquireWeapon,
  };

  global.INFANTRY_RULES = API;

})(typeof window !== 'undefined' ? window : this);
