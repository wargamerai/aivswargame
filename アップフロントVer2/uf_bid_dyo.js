// Bid DYO (§43.3). The bid is settled before the normal game setup begins.
const UF_BID_DYO = (() => {
  'use strict';

  const matchups = [['rus', 'ger'], ['ger', 'rus'], ['us', 'ger'], ['ger', 'us']];
  const periods = [[1945, 1], [1944, 2], [1944, 1], [1943, 2], [1943, 1],
    [1942, 2], [1942, 1], [1941, 2], [1941, 1]];
  const goals = [
    { ja: '攻撃側は守備側の2倍以上のVP。陣地点は建物のみ。', en: 'The attacker needs twice the defender’s VP. Only Buildings score territorial VP.', buildings: true, double: true, removed: { WOODS: 4 }, cower: ['MARSH', 'STREAM'] },
    { ja: '攻撃側は守備側の2倍以上のVP。陣地点は通常どおり。', en: 'The attacker needs twice the defender’s VP. Territorial VP are scored normally.', double: true, removed: { BUILDINGS: 4 } },
    { ja: '時間切れでVPの多い側が勝利。', en: 'The side with more VP at the time limit wins.', scored: true, removed: { BUILDINGS: 4 } },
    { ja: '時間切れでVPの多い側が勝利。陣地点は建物のみ。', en: 'The side with more VP at the time limit wins. Only Buildings score territorial VP.', buildings: true, scored: true, removed: { WOODS: 4 } },
    { ja: '攻撃側はトーチカ守備隊を全滅させるか、トーチカを空にすれば勝利。', en: 'The attacker wins by eliminating the pillbox garrison or leaving the pillbox vacant.', removed: { STREAM: 1, BUILDINGS: 4 } },
    { ja: '距離チット4の防御地形に、敵の侵入を受けていないグループで未ピンのカードを合計4枚そろえた側が勝利。', en: 'The first side with four unpinned cards in uninfiltrated groups in protective terrain at range chit 4 wins.', removed: { BUILDINGS: 4 } },
    { ja: '攻撃側は守備隊から相対距離5の防御地形に、自軍の半数以上を未ピンでそろえれば勝利。', en: 'The attacker wins with at least half its force unpinned in protective terrain at relative range 5 from defending groups.', removed: { BUILDINGS: 3 } },
    { ja: '攻撃側は自軍が崩壊する前に守備隊の半数を超えるカードを除去すれば勝利。', en: 'The attacker wins by removing more than half of the defending force before its own force breaks.', removed: { BUILDINGS: 5 } },
  ];
  const radioPrices = { ger: 42, us: 50, rus: 22 };
  const reserveDiscounts = [80, 50, 20];
  const troopMultipliers = { regular: 100, second: 85, elite: 115, partisans: 95 };
  const vehicleYears = {
    ger: { 32: [1941, 1942], 33: [1942, 1945], 34: [1944], 35: [1944], 36: [1942],
      37: [1941, 1943], 38: [1942], 39: [1940, 1943], 40: [1942], 41: [1943, 1945],
      42: [1943, 1945], 43: [1941, 1942], 44: [1942, 1945], 45: [1944] },
    rus: { 31: [1943, 1945], 32: [1941, 1942], 33: [1941, 1942], 34: [1941], 35: [1944],
      36: [1941, 1942], 37: [1941], 38: [1943], 39: [1944], 40: [1941, 1943], 41: [1941] },
    us: { 32: [1943, 1945], 33: [1942], 34: [1943], 35: [1943], 36: [1944], 37: [1945],
      38: [1944], 39: [1943, 1945], 40: [1944, 1945], 41: [1942] },
  };
  const tr = (ja, en) => radioText(ja, en);
  const title = () => tr('入札型DYO', 'Bid DYO');
  const label = goal => tr(goals[goal - 1].ja, goals[goal - 1].en);

  function drawConditions() {
    const deck = shuffleTerrainIndices(TERRAIN_CARDS.map((_, index) => index));
    const draw = (column, size) => {
      while (deck.length) {
        const result = Number(TERRAIN_CARDS[deck.pop()].dice[column]);
        if (result >= 1 && result <= size) return result;
      }
      throw new Error('The scenario draw ran out of cards.');
    };
    const [attacker, defender] = matchups[draw('4c', 4) - 1];
    const [year, half] = periods[draw(attacker === 'us' || defender === 'us' ? '6' : '9', 9) - 1];
    const goal = draw('8', 8);
    const time = TERRAIN_CARDS[deck.pop()];
    const deckCycles = time.rncColor === '赤' && Number(time.range) >= 1 && Number(time.range) <= 6 ? 4 : 3;
    return { attacker, defender, year, half, goal, deckCycles };
  }

  function availableCard(card, faction, conditions) {
    if (card.afvButtoned || (card.weaponCat === 'AFV' && !card.afv) ||
        (/^対戦車砲/.test(card.weaponCat) && !card.infantryGun) || !(Number(card.pt) > 0)) return false;

    const date = '(?:(\\d{1,2})\\s*/\\s*)?(\\d{4})(?:年(?:(\\d{1,2})月)?)?';
    const text = card.noteBack || '';
    const match = new RegExp('(?:登場|利用可能|AVAILABLE)\\s*[：:]?\\s*' + date +
      '(?:\\s*[-–—〜～]\\s*' + date + ')?', 'i').exec(text);
    const vehicle = card.afv && vehicleYears[faction][card.cardNumber ?? card.num];
    const startYear = Number(match?.[2] || vehicle?.[0] || 0);
    const endYear = Number(match?.[5] || vehicle?.[1] || 9999);
    const startMonth = Number(match?.[1] || match?.[3] || 1);
    const endMonth = Number(match?.[4] || match?.[6] || 12);
    const first = conditions.year * 12 + (conditions.half === 1 ? 1 : 7);
    return startYear * 12 + startMonth <= first + 5 && endYear * 12 + endMonth >= first;
  }

  function pickableCards(faction, conditions) {
    return SOLDIER_CARDS[faction].filter(card => availableCard(card, faction, conditions));
  }

  function weaponPrices(faction, { year, half }) {
    return {
      demo: 50,
      ...(faction === 'ger' && (year > 1943 || (year === 1943 && half === 2)) ? { panzerfaustHolders: 25 } : {}),
      ...(faction !== 'us' && year >= 1944 ? { antiTankMines: 7 } : {}),
      radioHolders: radioPrices[faction],
    };
  }

  function emptyForce() {
    return { initial: [], reserves: [[], [], []], equipment: [], radio: 5, troop: 'regular', snipers: 0 };
  }

  function points(faction, force, conditions) {
    const sum = numbers => numbers.reduce((cost, num) => cost + Number(getSoldierDef(faction, num).pt), 0);
    const prices = weaponPrices(faction, conditions);
    const total = sum(force.initial) + force.reserves.reduce((cost, wave, index) =>
      cost + Math.ceil(sum(wave) * reserveDiscounts[index] / 100), 0) +
      force.equipment.reduce((cost, kind) => cost + prices[kind] * (kind === 'radioHolders' ? force.radio - 4 : 1), 0) +
      ([0, 35, 50][force.snipers] || 0);
    return total * troopMultipliers[force.troop] / 100;
  }

  function validateForce(faction, force, conditions, role) {
    const { initial, reserves, equipment, troop } = force;
    const all = initial.concat(...reserves);
    const defs = initial.map(num => getSoldierDef(faction, num));
    const armor = defs.filter(card => card.afv).length;
    const ground = defs.filter(card => !card.afv);
    const minimum = armor + Math.ceil(ground.length / 10);
    const maximum = armor + Math.floor(ground.length / 2) +
      Number(ground.length % 2 === 1 && ground.some(card => card.infantryGun));
    if (minimum > 4 || maximum < 2) {
      return tr('初期部隊を2〜4グループに編成できるカードを選んでください。', 'Choose a starting force that can form two to four groups.');
    }
    if (ground.length === 1 && !ground[0].infantryGun) {
      return tr('歩兵1枚だけのグループは作れません。', 'A single infantry card cannot form a group.');
    }
    if (role === 'defender' && conditions.goal === 5 && !pillboxRoster(faction, initial, equipment.length)) {
      return tr('トーチカに入れるカードを2〜3枚と、別のグループを編成できるカードを選んでください。',
        'Choose two or three eligible pillbox cards and enough cards to form another group.');
    }
    if (reserves.some(wave => {
      const infantry = wave.map(num => getSoldierDef(faction, num)).filter(card => !card.afv);
      return infantry.length === 1 && !infantry[0].infantryGun;
    })) {
      return tr('増援の歩兵は同じ巡に2枚以上そろえてください。', 'Assign at least two infantry cards to a reserve wave.');
    }
    if (reserves.flat().length > Math.floor(initial.length / 2)) {
      return tr('増援は初期部隊の半数までです。', 'Reinforcements may number at most half the starting force.');
    }
    const antiTank = equipment.filter(kind => ['antiTankMines', 'panzerfaustHolders'].includes(kind)).length;
    const available = defs.filter(card => secondaryWeaponEligible({ num: card.num }, faction)).length;
    if (equipment.length > available || antiTank > { ger: 2, us: 1, rus: 3 }[faction]) {
      return tr('副次兵器の個数と、所持できる兵を確認してください。', 'Check the secondary weapon limits and eligible carriers.');
    }
    if (troop === 'partisans') return partisanFormationError({ partisans: faction }, faction, all);
    return null;
  }

  function pillboxRoster(faction, numbers, equipmentCount) {
    const ground = numbers.map(num => getSoldierDef(faction, num)).filter(card => !card.afv);
    const vehicles = numbers.length - ground.length;
    const carriers = new Set(ground.filter(card => secondaryWeaponEligible({ num: card.num }, faction)));
    const eligible = ground.filter(card => !card.infantryGun && !pillboxForbiddenWeapon(card.weaponCat))
      .sort((a, b) => Number(carriers.has(a)) - Number(carriers.has(b)) ||
        Number(b.needsCrew) - Number(a.needsCrew) || Number(b.morale) - Number(a.morale));
    for (const count of [3, 2]) {
      if (eligible.length < count) continue;
      const chosen = eligible.slice(0, count);
      const field = ground.filter(card => !chosen.includes(card));
      const otherGroups = Math.ceil(field.length / 10) + vehicles;
      if (otherGroups < 1 || otherGroups > 3 || (field.length === 1 && !field[0].infantryGun)) continue;
      if (field.filter(card => carriers.has(card)).length >= equipmentCount) return chosen.map(card => card.num);
    }
    return null;
  }

  function recommend(faction, conditions, role, defense) {
    const force = emptyForce();
    const infantry = pickableCards(faction, conditions).filter(card => !canFormSoloGroup(card) &&
      !/非武装/.test(card.weaponCat));
    const scale = { 1: 1.17, 2: 1.1, 3: 0.97, 4: 1, 5: 1.03, 6: 1.08, 7: 1, 8: 1.07 }[conditions.goal];
    const count = role === 'defender' ? (conditions.goal === 5 ? 7 : 8) :
      Math.min(18, Math.max(4, Math.round(defense.initial.length * scale + (conditions.deckCycles === 3 ? 0.5 : 0))));
    const available = [...infantry];
    const take = (accepts, score) => {
      const chosen = available.filter(accepts).sort((a, b) => score(b) - score(a))[0];
      if (!chosen) return false;
      available.splice(available.indexOf(chosen), 1);
      force.initial.push(chosen.num);
      return true;
    };
    const morale = card => Number(card.morale) || 0;
    const fp = (card, index) => Number(card.rangeData[index]?.main) || 0;
    take(card => card.leader === '分隊長', card => morale(card) - Number(card.pt) / 85);
    take(card => card.leader === '副分隊長', card => morale(card) - Number(card.pt) / 85);
    if (role === 'attacker' && conditions.goal === 5) {
      if (!take(card => /火炎放射器/.test(card.weaponCat), morale)) force.equipment.push('demo');
    }
    const armor = role === 'attacker' && defense.initial.some(num => getSoldierDef(conditions.defender, num).afv);
    if (armor && !take(card => /バズーカ|パンツァーシュレック|対戦車ライフル/.test(card.weaponCat),
      card => morale(card) - Number(card.pt) / 80)) {
      const prices = weaponPrices(faction, conditions);
      if (prices.panzerfaustHolders) force.equipment.push('panzerfaustHolders');
      else if (prices.antiTankMines) force.equipment.push('antiTankMines');
      else {
        const ordnance = pickableCards(faction, conditions).filter(card => card.infantryGun?.armor > 0 ||
          (card.afv && AFV.gunProfile(makeCardWithMeta(faction, card.num))?.armor > 0))
          .sort((a, b) => Number(a.pt) - Number(b.pt))[0];
        if (ordnance) force.initial.push(ordnance.num);
      }
    }
    const objectiveMorale = conditions.goal === 6 || conditions.goal === 7 ? 1.6 : 1;
    const value = new Map(available.map(card => [card, objectiveMorale * morale(card) +
      (fp(card, 2) + fp(card, 4) + fp(card, 5)) * 0.7 +
      (role === 'defender' && /機関銃/.test(card.weaponCat) ? 3 : 0) -
      Number(card.pt) / 11 + Math.random() * 0.65]));
    while (force.initial.length < count && take(card => !isLeaderSoldier(card) &&
      !/火炎放射器|バズーカ|パンツァーシュレック/.test(card.weaponCat), card => value.get(card))) { /* Fill the squad. */ }
    force.initial.sort((a, b) => a - b);
    return force;
  }

  function settleBid(humanCost, aiCost) {
    if (humanCost !== aiCost) return { humanAttacks: humanCost < aiCost };
    const deck = shuffleTerrainIndices(TERRAIN_CARDS.map((_, index) => index));
    while (deck.length >= 2) {
      const draws = [TERRAIN_CARDS[deck.pop()], TERRAIN_CARDS[deck.pop()]];
      const [human, ai] = draws.map(card => Number(card.range));
      if (human !== ai) return { humanAttacks: human > ai, draws };
    }
    return settleBid(humanCost, aiCost);
  }

  function makeScenario(conditions, defense, attack, auction) {
    const { attacker, defender, goal, deckCycles, year } = conditions;
    const condition = goals[goal - 1];
    const sides = [[attacker, attack], [defender, defense]];
    const troopTypes = Object.fromEntries(sides.map(([faction, force]) => [
      faction, BASIC_TROOP_TYPES[faction][{ second: 0, elite: 1 }[force.troop]]?.[0] || 'regular',
    ]));
    const reinforcements = Object.fromEntries(sides.flatMap(([faction, force]) => {
      const waves = force.reserves.flatMap((numbers, index) => {
        const infantry = numbers.filter(num => !getSoldierDef(faction, num).afv);
        return [infantry, ...numbers.filter(num => getSoldierDef(faction, num).afv).map(num => [num])]
          .filter(group => group.length).map(soldiers => ({ soldiers, afterCycles: index + 1 }));
      });
      return waves.length ? [[faction, { waves }]] : [];
    }));
    return {
      id: 'dyo', name: title(), dyo: { goal, ...auction },
      onlyFactions: [attacker, defender], fixedAttackerFaction: attacker, asymmetric: true,
      deckCycles, timeOfDay: 'day', formationYear: year, troopTypes,
      factions: Object.fromEntries(sides.map(([faction, force]) => [faction, { soldierList: force.initial }])),
      secondaryEquipment: Object.fromEntries(sides.map(([faction, force]) => [faction, force.equipment])),
      radioStrength: Object.fromEntries(sides.map(([faction, force]) => [faction, force.radio])),
      partisans: sides.filter(([, force]) => force.troop === 'partisans').map(([faction]) => faction),
      reinforcements, defenderPillbox: goal === 5,
      dyoPillboxRoster: goal === 5 ? pillboxRoster(defender, defense.initial, defense.equipment.length) : undefined,
      initialTerrain: goal === 5 ? { defender: [{ groupName: 'B', type: 'PILLBOX' }] } : undefined,
      treatAsPlain: ['MINEFIELD', ...(condition.cower || []), ...(goal === 5 ? [] : ['PILLBOX'])],
      treatAsPlainAttacker: ['PILLBOX', ...(attack.snipers ? [] : ['SNIPER'])],
      treatAsPlainDefender: goal === 5 ? ['PILLBOX'] : [],
      deckRemovals: Object.entries(condition.removed).map(([type, count]) => ({ type, count })),
      victory: { requireBuildingsForTerritorial: Boolean(condition.buildings) },
      victoryLabels: [label(goal), ...(goal >= 5 ? [tr('時間切れは守備側の勝利。', 'The defender wins at the time limit.')] : [])],
      extraSnipers: { [attacker]: Math.max(0, attack.snipers - 1), [defender]: 0 },
    };
  }

  function active(group) {
    return group && !group.eliminated && !group.forming && group.cards.some(INFANTRY_RULES.isAlive);
  }

  function ready(card) {
    return INFANTRY_RULES.isAlive(card) && !INFANTRY_RULES.isPinned(card) && !card.transfer && !card.infiltrating;
  }

  function relative(group, index, opponent, opponentIndex) {
    return INFANTRY_RULES.relativeRangeBetweenGroups(group, opponent, {
      sameOpposing: index === opponentIndex, adjacent: Math.abs(index - opponentIndex) === 1,
    });
  }

  function objectiveRange(goal, side, group, index) {
    if (goal === 6) return group.distance === 4;
    return state.groups[_enemySide(side)].some((opponent, opponentIndex) =>
      active(opponent) && relative(group, index, opponent, opponentIndex) === 5);
  }

  function covered(side, group, index, blockInfiltrated = true) {
    if (!active(group) || isMovingIgnoringOverlays(group)) return false;
    const terrain = group.terrain.filter(card => !['SMOKE', 'MOVEMENT'].includes(card.terrain?.type));
    if (INFANTRY_RULES.calcTerrainMod(terrain, false, {}) >= 0) return false;
    const enemies = state.groups[_enemySide(side)];
    if (INFANTRY_RULES.currentTerrainType(group) === 'GULLY' && enemies.some((other, otherIndex) =>
      active(other) && other.cards.some(ready) &&
      INFANTRY_RULES.gullyFireAllowed(other, group, relative(other, otherIndex, group, index)))) return false;
    return !blockInfiltrated || !enemies.some(other => active(other) &&
      other.cards.some(card => INFANTRY_RULES.isAlive(card) && card.infiltrating &&
        card.infiltratedGroupSide === side && card.infiltratedGroupIdx === index));
  }

  function checkVictory(atTimeLimit) {
    const sc = state.scenario;
    const { goal } = sc.dyo;
    const attacker = state.playerRole === 'attacker' ? 'player' : 'ai';
    const defender = _enemySide(attacker);
    const finish = side => {
      state.phase = 'gameover';
      state.terrainDeck.gameOver = true;
      const winner = side ? tr(`${state[side].name}の勝利`, `${langTranslate(state[side].name)} wins`) :
        tr('引き分け', 'Draw');
      state._ufEndText = [title(), winner, atTimeLimit ? tr('時間切れ', 'Time limit') : label(goal)].join(' — ');
      alert(state._ufEndText);
      endCampaignScenario(side);
      return true;
    };
    const condition = goals[goal - 1];
    if (goal === 5 && !state.groups[defender].some(group => active(group) && hasPillbox(group))) {
      return finish(attacker);
    }
    if (goal === 6 || goal === 7) {
      const sides = goal === 6 ? [state.currentTurn, _enemySide(state.currentTurn)] : [attacker];
      for (const side of sides) {
        const count = state.groups[side].reduce((total, group, index) =>
          covered(side, group, index, goal === 6) && objectiveRange(goal, side, group, index) ?
            total + group.cards.filter(ready).length : total, 0);
        const target = goal === 6 ? 4 : Math.ceil(state.initialSoldierCount[side] / 2);
        if (target > 0 && count >= target) return finish(side);
      }
    }
    if (!atTimeLimit) return false;
    if (condition.double || condition.scored) {
      const a = calcVictoryPoints(attacker);
      const b = calcVictoryPoints(defender);
      if (condition.double) return finish(a > 0 && a >= 2 * b ? attacker : defender);
      return finish(a === b ? null : a > b ? attacker : defender);
    }
    return finish(defender);
  }

  function aiPolicy(goal) {
    if (goal <= 4) {
      if ((state.terrainDeck?.cycle || 0) < Math.ceil(getScenarioDeckCycles() / 2)) return 'advance';
      const ours = calcVictoryPoints('ai');
      const theirs = calcVictoryPoints('player');
      if (goals[goal - 1].double) return (state.aiRole === 'attacker'
        ? ours > 0 && ours >= 2 * theirs : theirs < 2 * ours) ? 'hold' : 'advance';
      return ours > theirs ? 'hold' : 'advance';
    }
    return state.aiRole === 'attacker' || goal === 6 ? 'advance' : 'hold';
  }

  function aiStopAtObjective(group, index) {
    const goal = state.scenario?.dyo?.goal;
    if (goal === 6) return group.distance >= 4;
    return goal === 7 && state.aiRole === 'attacker' && objectiveRange(goal, 'ai', group, index);
  }

  function aiTargetPriority(candidate) {
    const goal = state.scenario?.dyo?.goal;
    const enemy = state.groups.player[candidate.ti];
    if (goal === 5 && state.aiRole === 'attacker') return Number(candidate._pill);
    if (goal === 6 || (goal === 7 && state.aiRole === 'defender')) {
      const distance = goal === 6 ? enemy.distance : aiTerrainRange(enemy, candidate.ti, 'ai');
      return Math.max(0, distance - 2) * enemy.cards.filter(ready).length;
    }
    if ((goal === 1 || goal === 4) && INFANTRY_RULES.currentTerrainType(enemy) === 'BUILDINGS') {
      return enemy.cards.filter(ready).length * Math.max(0, enemy.distance);
    }
    if (goal === 8) return enemy.cards.filter(card => INFANTRY_RULES.isAlive(card) && INFANTRY_RULES.isPinned(card)).length;
    return 0;
  }

  return { aiPolicy, aiStopAtObjective, aiTargetPriority, checkVictory, drawConditions, emptyForce,
    label, makeScenario, pickableCards, points, recommend, settleBid, title, validateForce, weaponPrices };
})();
