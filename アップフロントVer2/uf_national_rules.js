'use strict';

const BASIC_TROOP_TYPES = {
  rus: [['conscripts', '徴集兵', 'Conscripts'], ['guards', '親衛兵', 'Guards']],
  us: [['green', '新兵', 'Green troops'], ['paratroops', '空挺兵', 'Paratroops']],
  ger: [['volksgrenadiers', '国民擲弾兵', 'Volksgrenadiers'], ['ss', 'SS', 'SS']],
  ita: [['blackshirts', '黒シャツ隊', 'Blackshirts'], ['bersaglieri', 'ベルサリエリ（精鋭）', 'Bersaglieri']],
  fra: [['reservists', '予備役兵', 'Reservists'], ['legionnaires', '外人部隊（精鋭）', 'Legionnaires']],
  // フィンランド軍ルール 6.2 新兵・精鋭（スキー部隊）はドイツ軍の第2線部隊・精鋭部隊と同じ扱い
  fin: [['volksgrenadiers', '新兵', 'Green troops'], ['ss', 'スキー部隊（精鋭）', 'Ski troops (elite)']],
  // §45.8 海軍特別陸戦隊は第2線部隊、サムライはエリート部隊
  jpn: [['snlf', '海軍特別陸戦隊', 'Special Naval Landing Force'], ['samurai', 'サムライ（精鋭）', 'Samurai (elite)']]
};

function troopTypeOf(faction, game = state) {
  const type = game.troopTypes?.[faction] ?? game.scenario?.troopTypes?.[faction];
  return BASIC_TROOP_TYPES[faction]?.some(([value]) => value === type) ? type : 'regular';
}

function isEditorEliteFaction(faction) {
  if (['guards', 'paratroops', 'ss', 'bersaglieri', 'legionnaires', 'samurai'].includes(troopTypeOf(faction))) return true;
  if (!state.scenario?.eliteAttackers) return false;
  const attacker = state.playerRole === 'defender' ? 'ai' : 'player';
  return getFactionKey(state[attacker]) === faction;
}

// §45.11 日本軍の移動はアクションに数えない。§45.8 海軍特別陸戦隊は数える
function japaneseFreeMovement(faction) {
  return faction === 'jpn' && troopTypeOf('jpn') !== 'snlf';
}

function britishUnitType(value) {
  return value === 'airborne' || value === 'home-guard' ? value : 'line';
}

function usesBritishFireBonus(faction, group) {
  return faction === 'uk' && !window.AFV?.isAfvGroup(group);
}

function infantryFireNeed(faction, group, printedNeed) {
  if (faction === 'ita') return printedNeed + 1;
  return usesBritishFireBonus(faction, group) ? Math.max(1, printedNeed - 1) : printedNeed;
}

function italianFacingSoviets() {
  const factions = [getFactionKey(state.player), getFactionKey(state.ai)];
  return factions.includes('ita') && factions.includes('rus');
}

function italianSurrenderAttacked(group) {
  if (!group?.italianSurrender) return;
  delete group.italianSurrender;
  state.italianSurrenderClosed = true;
}

function captureItalianSurrender(target, targetSide, captors, captorSide, infiltrator) {
  if (!target?.italianSurrender) return false;
  const R = window.INFANTRY_RULES;
  const prisoners = target.cards.filter(R.isAlive);
  const guard = choosePrisonerGuard(captors, captorSide, guardCandidates(captors, captorSide));
  if (!guard || !prisoners.length) return false;
  prisoners.forEach(card => capturePrisoner(card, targetSide, captors, captorSide, guard));
  delete target.italianSurrender;
  window.CC_ACTION.clearSoldierInfiltration(infiltrator);
  ufReportLog(captorSide, radioText(`${target.name}の降伏兵${prisoners.length}人を捕獲（§50.41）`,
    `Captured ${prisoners.length} surrendered soldiers from Group ${target.name} (§50.41).`), captorSide);
  cleanupEliminatedGroups();
  return true;
}

function updateItalianSurrenders() {
  if (state.phase !== 'play' || italianFacingSoviets()) return;
  const side = ['player', 'ai'].find(key => getFactionKey(state[key]) === 'ita');
  if (!side || troopTypeOf('ita') === 'bersaglieri' || isEditorEliteFaction('ita')) return;
  const R = window.INFANTRY_RULES;
  const enemy = _enemySide(side);
  for (const [index, group] of state.groups[side].entries()) {
    if (!_groupAlive(group) || group.forming || groupHasInfantryGun(group, side) || window.AFV.isAfvGroup(group)) continue;
    if (!group.cards.filter(R.isAlive).every(R.isPinned)) continue;
    if (!group.italianSurrender) {
      if (state.italianSurrenderClosed) continue;
      group.italianSurrender = true;
      ufReportLog(side, radioText(`グループ${group.name}が降伏（§50.41）`, `Group ${group.name} surrendered (§50.41).`), side);
    }
    for (const captors of state.groups[enemy]) {
      const infiltrator = captors?.cards.find(card => R.isAlive(card) && card.infiltrating &&
        card.infiltratedGroupSide === side && card.infiltratedGroupIdx === index);
      if (!infiltrator || !captureItalianSurrender(group, side, captors, enemy, infiltrator)) continue;
      if (state.phase !== 'play') return;
      break;
    }
  }
}

function markAIAction(count = 1) {
  state.aiActedThisTurn = true;
  state.aiActionCount = (state.aiActionCount || 0) + count;
}

// ===== §45.4 バンザイ突撃 =====
// グループに group.banzai = { side, idx, name, movedTurn, engaged, mines } を持たせる。
// 目標は敵グループの位置と名前で覚える（保存できるよう、グループそのものは持たない）。
const BANZAI_MOVE_ACTS = ['move', 'flank', 'encircle', 'wire-remove', 'mine-remove', 'transfer', 'groupshift', 'banzai'];

function banzaiTarget(group) {
  const banzai = group?.banzai;
  if (!banzai) return null;
  const R = window.INFANTRY_RULES;
  const groups = state.groups[banzai.side] || [];
  const atIndex = groups[banzai.idx];
  const target = atIndex?.name === banzai.name ? atIndex : groups.find(g => g?.name === banzai.name && !g.eliminated);
  return target && !target.eliminated && target.cards.some(R.isAlive) ? target : null;
}

function banzaiRange(group) {
  const target = banzaiTarget(group);
  return target ? window.INFANTRY_RULES.relativeRange(group.distance, target.distance) : null;
}

function banzaiLog(side, ja, en) {
  const text = radioText(ja, en);
  ufReportLog(side, text, side);
  return text;
}

function endBanzai(group, side, ja, en) {
  if (!group?.banzai) return;
  delete group.banzai;
  banzaiLog(side, `グループ${group.name}のバンザイ突撃が終わった（${ja}）`, `Group ${group.name}'s Banzai Charge ended (${en}).`);
}

// §45.42 突撃グループが移動カードを使っていないか白兵戦に入っていなければ、他のグループは移動カードを使えない
function banzaiMovementLocked(side, group = null) {
  const turn = state.turnCount || 0;
  return (state.groups[side] || []).some(g => g && g !== group && g.banzai && !g.eliminated &&
    g.banzai.movedTurn !== turn && !g.banzai.engaged);
}

// プレイヤーの行動がバンザイ突撃のルールに反していれば、理由の文を返す
function banzaiActionBlock(side, act, source, target) {
  if (getFactionKey(state[side]) !== 'jpn') return null;
  const own = source?.side === side ? state.groups[side][source.idx] : null;
  const ownTarget = target?.side === side ? state.groups[side][target.idx] : null;
  if (act === 'terrain' && (ownTarget?.banzai || (!target && own?.banzai))) {
    return radioText('バンザイ突撃中のグループには自軍の地形カードを使えません（§45.421）。',
      'You cannot play your own terrain cards on a Banzai Charge group (§45.421).');
  }
  if (own?.banzai && !['move', 'groupshift', 'banzai', 'discard', 'snipe', 'terrain'].includes(act)) {
    return radioText('バンザイ突撃中のグループは、前進か横移動の移動カードしか使えません。白兵戦は自動で行います（§45.42）。',
      'A Banzai Charge group may only play Movement cards to advance or move sideways; its close combat is automatic (§45.42).');
  }
  if (BANZAI_MOVE_ACTS.includes(act) && !own?.banzai && banzaiMovementLocked(side, own)) {
    return radioText('バンザイ突撃中のグループが移動カードを使うか白兵戦に入るまで、他のグループは移動カードを使えません（§45.42）。',
      'Other groups cannot use Movement cards until the Banzai Charge group has used one or is in close combat (§45.42).');
  }
  return null;
}

function banzaiHasLeader(group) {
  const R = window.INFANTRY_RULES;
  return group.cards.some(card => R.isAlive(card) &&
    ['分隊長', '副分隊長'].includes(R.lookupSoldier(card, 'jpn')?.leader));
}

// §45.4 宣言できるか（隣接か真向いの敵グループ。距離は問わない。ピン状態の兵がいても宣言できる）
function banzaiCanDeclare(side, sourceIndex, targetIndex) {
  if (state.phase !== 'play' || state.currentTurn !== side || getFactionKey(state[side]) !== 'jpn') return false;
  const enemySide = _enemySide(side);
  const source = state.groups[side][sourceIndex];
  const target = state.groups[enemySide][targetIndex];
  const R = window.INFANTRY_RULES;
  const acted = side === 'player' ? state.actedGroups : state.aiActedGroups;
  if (!source || !target || source.eliminated || target.eliminated || source.banzai || source.forming ||
      acted?.has(sourceIndex) || source.firedFPThisTurn > 0 || Math.abs(sourceIndex - targetIndex) > 1 ||
      window.AFV.isAfvGroup(source) || hasPillbox(target) || !target.cards.some(R.isAlive) ||
      banzaiMovementLocked(side, source) || !banzaiHasLeader(source)) return false;
  if (side === 'player' && !window.DISCARD_RULES.canStillAct()) return false;
  if (side === 'ai' && (state.aiFiredGroups?.has(sourceIndex) || state.aiDiscardedThisTurn > 0)) return false;
  if (state.isNight && !(side === 'player'
    ? isTargetVisibleForPlayer(source, targetIndex, enemySide) : aiCanTargetRecognized(sourceIndex, targetIndex))) return false;
  return true;
}

// 移動カード1枚の使用はアクション。日本軍の移動は捨て札の制限には数えない（§45.11）
function banzaiGroupActed(side, index, countsAsAction) {
  if (side === 'player') {
    if (countsAsAction) window.DISCARD_RULES.markActed();
    (state.actedGroups ||= new Set()).add(index);
  } else {
    if (countsAsAction) markAIAction();
    (state.aiActedGroups ||= new Set()).add(index);
    state.aiHandCount = state.aiHand.length;
  }
}

async function declareBanzai(side, sourceIndex, targetIndex, move) {
  const hand = state[side + 'Hand'];
  if (state.radioResolving || !banzaiCanDeclare(side, sourceIndex, targetIndex) ||
      !handActionFace(move, 'MOVEMENT', side) || !hand.includes(move)) return false;
  const R = window.INFANTRY_RULES;
  const enemySide = _enemySide(side);
  const source = state.groups[side][sourceIndex];
  const target = state.groups[enemySide][targetIndex];
  // §45.4 横移動モードで使った移動カードは、他の目的には働かない
  hand.splice(hand.indexOf(move), 1);
  pushTerrainToDiscard(move);
  banzaiGroupActed(side, sourceIndex, !japaneseFreeMovement('jpn'));
  // §45.41 ピン状態の兵士は宣言と同時に全員回復
  source.cards.filter(card => R.isAlive(card) && R.isPinned(card) && !window.AFV.isAfvCard(card))
    .forEach(card => R.unpinSoldier(card));
  source.banzai = { side: enemySide, idx: targetIndex, name: target.name,
    movedTurn: state.turnCount || 0, engaged: false, mines: [] };
  const title = banzaiLog(side, `バンザイ突撃を宣言 — グループ${source.name} → ${target.name}（§45.4）`,
    `Banzai Charge declared — Group ${source.name} → ${target.name} (§45.4)`);
  if (side === 'ai') await showAIAction(title, move, sourceIndex);
  renderField('player'); renderField('ai'); renderHands(); updateDeckCounts();
  return true;
}

// §45.43 取り消せるのは、目標が隣接・真向いでなくなった時か、他の敵グループが接近を阻んだ時だけ
function banzaiCancelAllowed(side, group) {
  const target = banzaiTarget(group);
  if (!target) return true;
  const index = state.groups[side].indexOf(group);
  const targetIndex = state.groups[group.banzai.side].indexOf(target);
  if (Math.abs(index - targetIndex) > 1) return true;
  const opposite = state.groups[group.banzai.side][index];
  return opposite !== target && window.INFANTRY_RULES.isBlocked(group, opposite);
}

function cancelBanzai(side, index) {
  const group = state.groups[side][index];
  if (state.currentTurn !== side || !group?.banzai || !banzaiCancelAllowed(side, group)) return false;
  endBanzai(group, side, '取り消し', 'cancelled');
  renderField('player'); renderField('ai');
  return true;
}

// §45.423 地雷原にいる突撃グループは、最初の白兵戦の前に1人ずつRNCを引き、赤なら除去
function banzaiMinefieldCheck(side, group) {
  const R = window.INFANTRY_RULES;
  const mine = group.terrain.find(card => card?.terrain?.type === 'MINEFIELD');
  if (!mine) return;
  const key = mine.terrainIndex ?? mine.id;
  if (group.banzai.mines.includes(key)) return;
  group.banzai.mines.push(key);
  for (const card of group.cards.filter(c => R.isAlive(c) && !window.AFV.isAfvCard(c))) {
    const draw = ccDrawCard(side);
    if (draw?.terrain?.rncColor !== '赤') continue;
    R.killSoldier(card);
    const name = R.lookupSoldier(card, 'jpn')?.name || card.id;
    banzaiLog(side, `${name} は地雷原で除去された（§45.423）`, `${name} was eliminated in the Minefield (§45.423).`);
  }
}

// §45.422 相対距離5になった次の日本軍ターンから、目標の敵がいなくなるまで毎ターン自動で白兵戦
async function banzaiCloseCombat(side, index, group, target) {
  const R = window.INFANTRY_RULES;
  const enemySide = group.banzai.side;
  const targetIndex = state.groups[enemySide].indexOf(target);
  banzaiGroupActed(side, index, true);
  group.banzai.engaged = true;
  banzaiMinefieldCheck(side, group);
  const participants = group.cards.filter(card => R.isAlive(card) && !window.AFV.isAfvCard(card) &&
    !infantryGunProfile(card, side) && !card.transfer);
  const title = radioText(`バンザイ突撃の白兵戦 — ${group.name} → ${target.name}`,
    `Banzai Charge close combat — ${group.name} → ${target.name}`);
  ufReportLog(side, title, side);
  if (side === 'ai') await showAIAction(title, null, index);
  if (participants.length) {
    if (window.AFV.isAfvGroup(target)) {
      // §45.46 侵入なしでAFVへ白兵戦。狂暴兵と同じ−3
      await window.AFV.resolveVehicleCloseCombat(group, target, side, null, participants);
    } else {
      // §45.423 河川・湿地・鉄条網からの白兵戦は、各兵のCCVに−1
      const penalty = Number(R.isInStream(group) || R.isInMarsh(group) || R.hasTerrainType(group, 'WIRE'));
      await window.CC_ACTION.executeBanzaiCombat(group, side, target, enemySide, targetIndex,
        participants, ccDrawCard, title, penalty);
    }
  }
  cleanupEliminatedGroups();
  if (group.banzai && (!group.cards.some(R.isAlive) || !banzaiTarget(group))) {
    endBanzai(group, side, '目標の敵がいなくなった', 'no enemy left in the target');
  }
  renderField('player'); renderField('ai'); renderHands(); updateDeckCounts();
}

// ターンの初めに、突撃の終了と自動の白兵戦を処理する
async function runBanzaiAtTurnStart(side) {
  if (getFactionKey(state[side]) !== 'jpn') return;
  const R = window.INFANTRY_RULES;
  for (const [index, group] of state.groups[side].entries()) {
    if (!group?.banzai) continue;
    if (state.phase !== 'play' || settleDeckTimeLimit()) return;
    if (group.eliminated || !group.cards.some(R.isAlive)) { delete group.banzai; continue; }
    const target = banzaiTarget(group);
    if (!target) {
      endBanzai(group, side, '目標の敵がいなくなった', 'no enemy left in the target');
      continue;
    }
    const range = R.relativeRange(group.distance, target.distance);
    group.banzai.engaged = group.banzai.engaged && range === 5;
    if (range === 5) await banzaiCloseCombat(side, index, group, target);
  }
}

// AI: 突撃グループは移動カードで目標へ近づく。取り消せる時は取り消す
async function aiRunBanzaiMoves() {
  if (getFactionKey(state.ai) !== 'jpn') return;
  const R = window.INFANTRY_RULES;
  const acted = state.aiActedGroups ||= new Set();
  for (const [index, group] of state.groups.ai.entries()) {
    if (!group?.banzai || group.eliminated) continue;
    if (state.phase !== 'play' || settleDeckTimeLimit()) return;
    if (banzaiCancelAllowed('ai', group)) {
      endBanzai(group, 'ai', '取り消し', 'cancelled');
      continue;
    }
    if (acted.has(index)) continue;
    const target = banzaiTarget(group);
    if (R.relativeRange(group.distance, target.distance) >= 5 ||
        R.hasTerrainType(group, 'WIRE') || R.hasTerrainType(group, 'MINEFIELD')) {
      acted.add(index);
      continue;
    }
    state._banzaiMoving = true;
    const moveIdx = aiActionCardIndex('MOVEMENT');
    state._banzaiMoving = false;
    if (moveIdx < 0) { acted.add(index); continue; }
    const card = state.aiHand.splice(moveIdx, 1)[0];
    let label = radioText('AI: バンザイ突撃 前進', 'AI: Banzai Charge advance');
    if (R.isInStream(group) && !R.hasCrossedStream(group)) {
      attemptStreamMovement(group, 'ai', card);
      label = radioText('AI: バンザイ突撃 渡河', 'AI: Banzai Charge stream crossing');
    } else {
      const opposite = state.groups.player[index];
      const lateral = (R.isInMarsh(group) && R.marshMoveCount(group) === 0) || group.pendingShift ||
        transferLocksRange('ai', index) || requiresLateralMovement(group, 'ai') || R.isBlocked(group, opposite);
      card._moveMode = lateral ? 'lateral' : 'advance';
      if (!lateral) group.distance += 1;
      if (lateral) label = radioText('AI: バンザイ突撃 横移動', 'AI: Banzai Charge sideways move');
      pushTerrainWithFaction(group, card);
    }
    group.banzai.movedTurn = state.turnCount || 0;
    banzaiGroupActed('ai', index, !japaneseFreeMovement('jpn'));
    renderField('ai'); renderHands();
    await showAIAction(label, card, index);
  }
  // 突撃グループは他のアクションをしない
  state.groups.ai.forEach((group, index) => { if (group?.banzai) acted.add(index); });
}

function banzaiCCV(group, faction) {
  const R = window.INFANTRY_RULES;
  return group.cards.filter(card => R.isAlive(card) && !R.isPinned(card) && !window.AFV.isAfvCard(card))
    .reduce((sum, card) => sum + window.CC_ACTION.getCCV(card, R.lookupSoldier(card, faction) || {}, { group }), 0);
}

// AI: 白兵戦で勝てそうな、隣接か真向いの敵グループへバンザイ突撃を宣言する
async function aiTryBanzai() {
  if (getFactionKey(state.ai) !== 'jpn') return aiTryBanzaiCounter();
  const R = window.INFANTRY_RULES;
  const opponent = getFactionKey(state.player);
  for (const [sourceIndex, group] of state.groups.ai.entries()) {
    if (!group || group.banzai || group.eliminated) continue;
    for (let targetIndex = sourceIndex - 1; targetIndex <= sourceIndex + 1; targetIndex++) {
      const target = state.groups.player[targetIndex];
      if (!target || window.AFV.isAfvGroup(target) || !banzaiCanDeclare('ai', sourceIndex, targetIndex)) continue;
      if (R.relativeRange(group.distance, target.distance) < 3) continue;
      if (banzaiCCV(group, 'jpn') < 1.5 * banzaiCCV(target, opponent)) continue;
      const moveIdx = aiActionCardIndex('MOVEMENT');
      if (moveIdx < 0) return false;
      return declareBanzai('ai', sourceIndex, targetIndex, state.aiHand[moveIdx]);
    }
  }
  return false;
}

// §45.47 防御側のターンに突撃グループが射撃を受けていなければ、目標グループのピン状態でない兵は侵入なしで白兵戦できる
function banzaiCounterOptions(side, index) {
  const group = state.groups[side][index];
  const enemySide = _enemySide(side);
  const R = window.INFANTRY_RULES;
  if (!group || group.eliminated || state.currentTurn !== side || getFactionKey(state[enemySide]) !== 'jpn' ||
      !group.cards.some(card => R.isAlive(card) && !R.isPinned(card) && !window.AFV.isAfvCard(card))) return [];
  return state.groups[enemySide].filter(attacker => attacker?.banzai?.engaged && !attacker.eliminated &&
    banzaiTarget(attacker) === group && banzaiRange(attacker) === 5 &&
    attacker._firedUponTurn !== (state.turnCount || 0));
}

async function banzaiCounterattack(side, index, attacker) {
  const R = window.INFANTRY_RULES;
  const group = state.groups[side][index];
  const enemySide = _enemySide(side);
  if (!banzaiCounterOptions(side, index).includes(attacker)) return false;
  const participants = group.cards.filter(card => R.isAlive(card) && !R.isPinned(card) &&
    !window.AFV.isAfvCard(card) && !infantryGunProfile(card, side) && !card.transfer);
  const title = radioText(`バンザイ突撃への反撃 — ${group.name} → ${attacker.name}（§45.47）`,
    `Counterattack on the Banzai Charge — ${group.name} → ${attacker.name} (§45.47)`);
  ufReportLog(side, title, side);
  if (side === 'ai') await showAIAction(title, null, index);
  if (side === 'player') window.DISCARD_RULES.markActed();
  else markAIAction();
  (side === 'player' ? (state.actedGroups ||= new Set()) : (state.aiActedGroups ||= new Set())).add(index);
  await window.CC_ACTION.executeBanzaiCombat(group, side, attacker, enemySide,
    state.groups[enemySide].indexOf(attacker), participants, ccDrawCard, title, 0, getFactionKey(state[side]));
  cleanupEliminatedGroups();
  renderField('player'); renderField('ai'); renderHands(); updateDeckCounts();
  return true;
}

async function aiTryBanzaiCounter() {
  const opponent = 'jpn';
  for (const [index, group] of state.groups.ai.entries()) {
    if (state.aiActedGroups?.has(index) || state.aiFiredGroups?.has(index)) continue;
    for (const attacker of banzaiCounterOptions('ai', index)) {
      if (banzaiCCV(group, getFactionKey(state.ai)) >= banzaiCCV(attacker, opponent)) {
        return banzaiCounterattack('ai', index, attacker);
      }
    }
  }
  return false;
}

// ===== シナリオR「パラシュート部隊降下」の特別ルール =====
function scenarioAttackerSide() {
  return state.playerRole === 'defender' ? 'ai' : 'player';
}

// R5 攻撃側がパラシュート部隊。§45.5 の日本軍の空挺兵（拳銃）に使う
function japaneseParatroopers() {
  return Boolean(state.scenario?.paratroopers) && getFactionKey(state[scenarioAttackerSide()]) === 'jpn';
}

// R2 攻撃側は4人以下の4グループで配置する（プレイヤーの配置画面の確認）
function parachuteGroupError(groups, role) {
  if (!state.scenario?.parachuteDrop && !setupState.scenario?.parachuteDrop) return null;
  if (role !== 'attacker') return null;
  if (groups.length < 4 || groups.slice(0, 4).some(group => !group.length || group.length > 4) ||
      groups.slice(4).some(group => group.length)) {
    return radioText('パラシュート部隊は、A〜Dの4グループに4人以下ずつ配置します（R2）。',
      'Paratroopers set up in four groups A–D of no more than four soldiers each (R2).');
  }
  return null;
}

// R2 グループ名をくじで決め、距離チットを守備側が置き、攻撃側のRNCで面を決める。R4 軽機関銃のクルーを外す
function applyParachuteDrop() {
  const sc = state.scenario;
  if ((!sc?.parachuteDrop && !sc?.parachuteRestrictions) || state._parachuteDropped) return;
  state._parachuteDropped = true;
  const attacker = scenarioAttackerSide();
  const defender = _enemySide(attacker);
  const R = window.INFANTRY_RULES;
  const faction = getFactionKey(state[attacker]);
  if (sc.parachuteRestrictions) {
    for (const group of state.groups[attacker]) {
      for (const owner of Object.keys(group?.crewPairs || {})) {
        const card = group.cards.find(c => c.num === Number(owner));
        if (/^軽機関銃/.test(R.lookupSoldier(card, faction)?.weaponCat || '')) delete group.crewPairs[owner];
      }
    }
  }
  if (!sc.parachuteDrop) return;
  const groups = state.groups[attacker].slice(0, 4);
  for (let i = groups.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [groups[i], groups[j]] = [groups[j], groups[i]];
  }
  groups.forEach((group, index) => { group.name = 'ABCD'[index]; state.groups[attacker][index] = group; });
  const chits = [[-1, 0], [-1, 0], [0, 1], [0, 1], [2, 3], [2, 3], [4, 5], [4, 5]];
  for (let i = chits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chits[i], chits[j]] = [chits[j], chits[i]];
  }
  const remaining = groups.slice();
  const strength = group => group.cards.filter(R.isAlive).length * 2 +
    Number(group.cards.some(card => ['分隊長', '副分隊長'].includes(R.lookupSoldier(card, faction)?.leader)));
  const lines = [];
  while (remaining.length) {
    const chit = chits.pop();
    let group;
    if (defender === 'player') {
      const answer = prompt(radioText(`距離チット ${chit[0]}/${chit[1]} を置く攻撃側グループを番号で選んでください（R2）。`,
        `Choose the attacking group for range chit ${chit[0]}/${chit[1]} (R2).`) + '\n' +
        remaining.map((g, i) => `${i + 1}: GROUP ${g.name}（${g.cards.length}）`).join('\n'), '1');
      group = remaining[Number(answer) - 1] || remaining[0];
    } else {
      // AI: 近い面のチットは弱いグループに、遠い面のチットは強いグループに置く
      const sorted = remaining.slice().sort((a, b) => strength(a) - strength(b));
      group = chit[1] >= 4 ? sorted[0] : sorted[sorted.length - 1];
    }
    remaining.splice(remaining.indexOf(group), 1);
    const draw = ccDrawCard(attacker);
    const black = draw?.terrain?.rncColor !== '赤';
    group.distance = black ? chit[1] : chit[0];
    lines.push(`GROUP ${group.name}: ${chit[0]}/${chit[1]} → ${group.distance}（${black ? radioText('黒', 'black') : radioText('赤', 'red')}）`);
  }
  const text = radioText('R2 パラシュート降下', 'R2 Parachute drop') + '\n' + lines.join('\n');
  ufReportLog(attacker, text, attacker);
  alert(text);
  renderField('player'); renderField('ai');
}

// R3 森林に配置した攻撃側グループは、開始前に全員モラルチェック。失敗した兵はピンではなく負傷
function applyParachuteWoods() {
  const sc = state.scenario;
  if (!sc?.parachuteWoods || state._parachuteWoodsDone) return;
  state._parachuteWoodsDone = true;
  const attacker = scenarioAttackerSide();
  const R = window.INFANTRY_RULES;
  const faction = getFactionKey(state[attacker]);
  const lines = [];
  for (const group of state.groups[attacker]) {
    if (!group || group.eliminated || R.currentTerrainType(group) !== 'WOODS') continue;
    for (const card of group.cards.filter(c => R.isAlive(c) && !window.AFV.isAfvCard(c))) {
      const def = R.lookupSoldier(card, faction);
      const draw = ccDrawCard(attacker);
      if (!def || !draw) continue;
      const rnc = Number(draw.terrain.range) || 0;
      const morale = (Number(def.morale) || 0) + commissarModOf(group, card) - R.weaponMoralePenalty(card, def);
      if (rnc < morale) continue;
      applyWound(card);
      lines.push(`${def.name}（GROUP ${group.name}）`);
    }
  }
  if (!lines.length) return;
  const text = radioText('R3 森林への降下で負傷: ', 'R3 Wounded landing in Woods: ') + lines.join('、');
  ufReportLog(attacker, text, attacker);
  alert(text);
  renderField('player'); renderField('ai');
}

// ターンの初めに記録する。R4 最初の守備側ターンを覚える
function noteScenarioTurnStart(side) {
  const sc = state.scenario;
  if (sc?.parachuteRestrictions && side !== scenarioAttackerSide() && state._parachuteFirstDefenderTurn == null) {
    state._parachuteFirstDefenderTurn = state.turnCount || 0;
  }
}

// R4 最初の守備側ターンには、パラシュート部隊は隠ぺいカードを使えない
function parachuteConcealmentBlocked(group) {
  const sc = state.scenario;
  if (!sc?.parachuteRestrictions) return false;
  const attacker = scenarioAttackerSide();
  return _groupSideIdx(group)?.side === attacker && state.currentTurn !== attacker &&
    (state._parachuteFirstDefenderTurn == null || state._parachuteFirstDefenderTurn === (state.turnCount || 0));
}
