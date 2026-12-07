'use strict';

// Unit Type Table (UP FRONT) and §45.9 (BANZAI). Each entry lists the number
// of RPN results for second-line and elite troops; the rest are regular.
// Within a year, rows are in date order, with absent half-years omitted.
const CAMPAIGN_TROOP_TABLE = {
  ger: {
    1941: [[0, 1], [0, 2]],
    1942: [[0, 3], [0, 3]],
    1943: [[1, 3], [2, 3]],
    1944: [[3, 2], [4, 2]],
    1945: [[5, 1]],
  },
  rus: {
    1941: [[3, 0], [4, 0]],
    1942: [[4, 1], [3, 2]],
    1943: [[3, 3], [2, 3]],
    1944: [[1, 3], [0, 4]],
    1945: [[0, 5]],
  },
  us: {
    1941: [[8, 0]],
    1942: [[7, 0], [6, 0]],
    1943: [[5, 1], [4, 1]],
    1944: [[3, 2], [2, 2]],
    1945: [[1, 3]],
  },
  uk: {
    1941: [[2, 1]],
    1942: [[2, 2], [1, 2]],
    1943: [[1, 2], [1, 3]],
    1944: [[1, 3], [1, 3]],
    1945: [[0, 3]],
  },
  jpn: {
    1941: [[0, 3]],
    1942: [[0, 2], [0, 2]],
    1943: [[1, 2], [1, 2]],
    1944: [[1, 1], [1, 1]],
    1945: [[2, 1]],
  },
};

function campaignOpponentTroops(scenario, opponent, year, opponentAttacks, random = Math.random,
  playerFaction = scenario.onlyFactions?.find(faction => faction !== opponent)) {
  const preset = scenario.troopTypes?.[opponent];
  if (partisanFaction(opponent, scenario) || (scenario.eliteAttackers && opponentAttacks) ||
      (preset && preset !== 'regular') || (opponent === 'uk' && scenario.britishUnitType)) {
    return scenario;
  }
  // BANZAI §46.1 and errata: U.S. Marines facing Japan do not use the unit type table.
  if (opponent === 'us' && playerFaction === 'jpn') return scenario;
  if (!Number.isInteger(year)) return scenario;

  const tableFaction = ['ita', 'fra', 'fin'].includes(opponent) ? 'ger' : opponent;
  const rows = CAMPAIGN_TROOP_TABLE[tableFaction]?.[year];
  if (!rows) return scenario;

  const [secondLine, elite] = rows.length === 1 ? rows[0] : rows[Math.floor(random() * rows.length)];
  const rpn = Math.floor(random() * 10);
  const tier = rpn < secondLine ? 'second' : rpn >= 10 - elite ? 'elite' : 'regular';
  if (opponent === 'uk') {
    const britishTypes = { second: 'home-guard', regular: 'line', elite: 'airborne' };
    return { ...scenario, britishUnitType: britishTypes[tier] };
  }
  const types = BASIC_TROOP_TYPES[opponent];
  const troopType = tier === 'regular' ? 'regular' : types[tier === 'second' ? 0 : 1][0];
  return { ...scenario, troopTypes: { ...scenario.troopTypes, [opponent]: troopType } };
}

function campaignOpponentTroopName(scenario, opponent, opponentAttacks) {
  if (partisanFaction(opponent, scenario)) return radioText('パルチザン', 'Partisans');
  const forcedElite = scenario.eliteAttackers && opponentAttacks;
  if (opponent === 'uk') {
    if (forcedElite || scenario.britishUnitType === 'airborne') return radioText('空挺部隊', 'Airborne');
    if (scenario.britishUnitType === 'home-guard') return radioText('本土防衛部隊', 'Home Guard');
    return scenario.britishUnitType === 'line' ? radioText('戦列部隊', 'Line infantry') : '';
  }
  const types = BASIC_TROOP_TYPES[opponent];
  const troopType = scenario.troopTypes?.[opponent];
  const definition = forcedElite ? types?.[1] : types?.find(([id]) => id === troopType);
  if (definition) return radioText(definition[1], definition[2]);
  return troopType === 'regular' ? radioText('通常兵', 'Regular troops') : '';
}
