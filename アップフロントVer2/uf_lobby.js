(() => {
  const lobby = document.querySelector('.uf-lobby');
  const tabs = [...lobby.querySelectorAll('[role="tab"]')];
  const startButton = document.getElementById('uf-lobby-start');
  const countryColumns = document.getElementById('uf-lobby-country-columns');
  const countryRows = document.getElementById('uf-lobby-country-rows');
  const scenarioTabList = document.getElementById('uf-lobby-scenarios');
  const matchupPanel = document.getElementById('uf-lobby-matchup-panel');
  const scenarioTitle = document.getElementById('uf-lobby-scenario-title');
  const scenarioGuide = document.getElementById('uf-lobby-scenario-guide');
  const scenarioPicker = document.getElementById('scenario-pick');
  const playerSide = document.getElementById('uf-lobby-player-side');
  const yearPicker = document.getElementById('uf-lobby-scenario-year');
  const yearStatus = document.getElementById('uf-lobby-scenario-year-status');
  const firstPlayer = document.getElementById('first-player-pick');
  const campaignFaction = document.getElementById('uf-lobby-campaign-faction');
  const onlineLobby = document.getElementById('uf-lobby-online-open');
  const directInvite = document.getElementById('uf-lobby-direct-invite');
  const countries = Object.entries(FACTIONS);
  const pairs = [];
  let activeTab = tabs[0];
  let matchup;
  let datedScenario;

  if (location.protocol === 'file:') {
    onlineLobby.href = 'http://127.0.0.1:8080/online-lobby/?game=up-front';
  }
  if (location.protocol === 'file:' || location.hostname === 'wargamerai.github.io') {
    directInvite.hidden = false;
    directInvite.querySelector('button').addEventListener('click', () => UF_ONLINE_LOBBY.open());
  }
  for (let year = 1936; year <= 1945; year++) yearPicker.add(new Option(String(year), String(year)));

  function scenarioForMatchup() {
    return window.UF_SHEET_MATCHUP?.(scenarioPicker.value, matchup.attacker, matchup.defender)
      || window.SCENARIOS[scenarioPicker.value];
  }

  function replacementSlot(card, faction) {
    if (card.afv) {
      const vehicle = AFV.defOf(makeCardWithMeta(faction, card.num));
      const weapon = vehicle?.ce?.flame ? 'flame' : vehicle?.ce?.hit ? 'gun' : 'mg';
      return ['vehicle', weapon, Boolean(vehicle?.ot), Boolean(vehicle?.fixedGun)].join('/');
    }
    const weapon = card.weaponCat.replace(/^\d+\s*(?:mm|cm)\s*|\s+\d.*$/gi, '');
    const family = /小銃|カービン|突撃銃/.test(weapon) ? 'rifle' : weapon;
    const rank = card.rank === '政治委員' ? 'commissar' : isLeaderSoldier(card) ? 'leader' : 'soldier';
    return [card.infantryGun ? 'gun' : 'infantry', family, rank, isCrewWeaponSoldier(card),
      secondaryWeaponEligible(card, faction)].join('/');
  }

  function datedOpponent(scenario, opponent, role, year) {
    const roster = window.SCENARIO_HELPERS.getSoldierNumbers(scenario, opponent, role);
    const reserves = scenario.reinforcements?.[opponent];
    const equipment = scenario.secondaryEquipment?.[opponent] || [];
    const country = FACTIONS[opponent].name;

    const numbers = roster.concat(reserves?.soldiers || []);
    const available = card => card && UF_CHALLENGE.availableInYear(card, year, opponent);
    const used = new Set(numbers.filter(num => available(getSoldierDef(opponent, num))));
    const changes = new Map();
    const candidates = UF_CHALLENGE.playableCards(opponent, year);
    for (const num of numbers) {
      const card = getSoldierDef(opponent, num);
      if (available(card) || changes.has(num)) continue;
      const slot = card && replacementSlot(card, opponent);
      const alternatives = candidates.filter(candidate => !used.has(candidate.num) &&
        replacementSlot(candidate, opponent) === slot);
      const pointDifference = candidate => Math.abs(Number(candidate.pt) - Number(card.pt));
      const moraleDifference = candidate => Math.abs(Number(candidate.morale) - Number(card.morale));
      alternatives.sort((a, b) => pointDifference(a) - pointDifference(b) ||
        moraleDifference(a) - moraleDifference(b) || a.num - b.num);
      const replacement = alternatives[0];
      if (!replacement) {
        const item = card?.name || `#${num}`;
        return { error: radioText(`${year}年に${country}の${item}と同じ役割のカードを用意できません。年代を変更してください。`,
          `No ${country} card can replace ${item} in ${year}. Choose a different year.`) };
      }
      used.add(replacement.num);
      changes.set(num, replacement.num);
    }

    const replace = numbers => numbers.map(num => changes.get(num) ?? num);
    const soldiers = replace(roster);
    if (planSetupEquipment(soldiers, opponent, equipment).size < equipment.length) {
      return { error: radioText(`${year}年の${country}にシナリオ指定の装備をすべて割り当てられません。年代を変更してください。`,
        `${country} cannot deploy all required scenario equipment in ${year}. Choose a different year.`) };
    }

    const result = { ...scenario, lobbyScenarioYear: year };
    if (changes.size) {
      const key = role === 'defender' && scenario.defenderFactions?.[opponent] ? 'defenderFactions' : 'factions';
      result[key] = { ...scenario[key], [opponent]: { ...scenario[key][opponent], soldierList: soldiers } };
      if (reserves) result.reinforcements = { ...scenario.reinforcements,
        [opponent]: { ...reserves, soldiers: replace(reserves.soldiers) } };
      if (scenario.demoHolders?.[opponent]) {
        result.demoHolders = { ...scenario.demoHolders, [opponent]: replace(scenario.demoHolders[opponent]) };
      }
    }
    return { scenario: result, changes: changes.size };
  }

  function allowsMatchup(scenario, attacker, defender) {
    if (scenario.matchupKeys) return scenario.matchupKeys.includes(attacker + '-' + defender);
    if (scenario.fixedAttackerFaction && attacker !== scenario.fixedAttackerFaction) return false;
    return [attacker, defender].every(faction =>
      (!scenario.onlyFactions || scenario.onlyFactions.includes(faction)) &&
      (!FACTIONS[faction].editorOnly || scenario.factions?.[faction]));
  }

  function updateStart() {
    startButton.hidden = activeTab.id === 'uf-lobby-tab-online';
    if (activeTab !== tabs[0]) {
      startButton.disabled = false;
      return;
    }
    const year = Number(yearPicker.value);
    const role = playerSide.value === 'attacker' ? 'defender' : 'attacker';
    datedScenario = matchup && year ? datedOpponent(scenarioForMatchup(), matchup[role], role, year) : null;
    startButton.disabled = !matchup || Boolean(datedScenario?.error);
    const changes = datedScenario?.changes;
    yearStatus.textContent = datedScenario?.error ||
      (changes ? radioText(`相手の編成を${year}年に合わせて${changes}枚変更します。`,
        `The opponent will use ${changes} substitute card(s) for ${year}.`) : '');
    yearStatus.hidden = !yearStatus.textContent;
  }

  yearPicker.addEventListener('change', updateStart);
  playerSide.addEventListener('change', updateStart);

  function updatePlayerCountries() {
    playerSide.disabled = !matchup;
    for (const option of playerSide.options) {
      option.textContent = matchup ? FACTIONS[matchup[option.value]].name : '';
    }
  }

  function markSelected(group, tab) {
    for (const entry of group) {
      const selected = entry === tab;
      entry.setAttribute('aria-selected', String(selected));
      entry.tabIndex = selected ? 0 : -1;
    }
  }

  function bindTabs(group, select) {
    for (const [index, tab] of group.entries()) {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        const target = {
          ArrowLeft: (index + group.length - 1) % group.length,
          ArrowRight: (index + 1) % group.length,
          Home: 0,
          End: group.length - 1,
        }[event.key];
        if (target == null) return;
        event.preventDefault();
        select(group[target]);
        group[target].focus();
      });
    }
  }

  const scenarioTitles = new Map();
  const scenarioTabs = [...scenarioPicker.options].map(option => {
    const code = option.value;
    const label = option.textContent.trim();
    const prefix = code + ':';
    const title = scenarioNameForDisplay(label.startsWith(prefix) ? label.slice(prefix.length).trim() : label,
      { includeMatchup: false });
    option.textContent = `${code}: ${title}`;
    scenarioTitles.set(code, title);
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'uf-lobby-scenario-' + code;
    tab.dataset.scenarioId = code;
    tab.textContent = code;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-label', `${code}: ${title}`);
    tab.setAttribute('aria-controls', matchupPanel.id);
    scenarioTabList.append(tab);
    return tab;
  });
  let activeScenarioTab = scenarioTabs[0];

  function selectScenario(tab) {
    activeScenarioTab = tab;
    markSelected(scenarioTabs, tab);
    matchupPanel.setAttribute('aria-labelledby', tab.id);
    scenarioPicker.value = tab.dataset.scenarioId;
    scenarioTitle.textContent = scenarioTitles.get(scenarioPicker.value);
    scenarioGuide.href = 'manual/scenario-' + scenarioPicker.value.toLowerCase() + '.html';
    const scenario = window.SCENARIOS[scenarioPicker.value];
    for (const pair of pairs) {
      const allowed = allowsMatchup(scenario, pair.attacker, pair.defender);
      pair.check.disabled = pair.label.hidden = !allowed;
      pair.empty.hidden = allowed;
    }
    if (matchup?.check.disabled) {
      matchup.check.checked = false;
      matchup = null;
    }
    updatePlayerCountries();
    updateStart();
  }

  function selectTab(tab) {
    activeTab = tab;
    markSelected(tabs, tab);
    for (const entry of tabs) {
      document.getElementById(entry.getAttribute('aria-controls')).hidden = entry !== tab;
    }
    if (tab === tabs[0]) selectScenario(activeScenarioTab);
    updateStart();
  }
  bindTabs(tabs, selectTab);
  bindTabs(scenarioTabs, selectScenario);

  function countryHeading(id, scope, name) {
    const heading = document.createElement('th');
    heading.id = id;
    heading.scope = scope;
    heading.textContent = name;
    return heading;
  }
  for (const [key, country] of countries) {
    countryColumns.append(countryHeading('uf-lobby-defender-' + key, 'col', country.name));
    campaignFaction.append(new Option(country.name, key));
  }
  campaignFaction.value = campState.faction;
  document.getElementById('camp-back').addEventListener('click', () => {
    campaignFaction.value = campState.faction;
  });

  for (const [attacker, country] of countries) {
    const row = countryRows.insertRow();
    const rowHeading = countryHeading('uf-lobby-attacker-' + attacker, 'row', country.name);
    row.append(rowHeading);
    for (const [defender] of countries) {
      const cell = row.insertCell();
      if (attacker === defender) {
        cell.textContent = '—';
        continue;
      }
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'radio';
      check.name = 'uf-lobby-matchup';
      check.value = attacker + '-' + defender;
      check.setAttribute('aria-labelledby', rowHeading.id + ' uf-lobby-defender-' + defender);
      const empty = document.createElement('span');
      empty.textContent = '0';
      label.append(check);
      cell.append(label, empty);
      const pair = { attacker, defender, check, label, empty };
      pairs.push(pair);
      check.addEventListener('change', () => {
        if (!check.checked) return;
        matchup = pair;
        updatePlayerCountries();
        updateStart();
      });
    }
  }
  startButton.addEventListener('click', () => {
    switch (activeTab.id) {
      case 'uf-lobby-tab-dyo':
        window.UF_OPEN_BID_DYO();
        break;
      case 'uf-lobby-tab-challenge':
        window.UF_SCENARIO_EDITOR.open('challenge');
        break;
      case 'uf-lobby-tab-online':
        return;
      case 'uf-lobby-tab-campaign':
        openCampaignScreen(campaignFaction.value);
        break;
      default:
        if (!matchup) return;
        scenarioPicker.value = activeScenarioTab.dataset.scenarioId;
        const attacking = playerSide.value === 'attacker';
        const player = attacking ? matchup.attacker : matchup.defender;
        const opponent = attacking ? matchup.defender : matchup.attacker;
        updateStart();
        if (datedScenario?.error) return;
        const prepared = datedScenario ? campaignOpponentTroops(datedScenario.scenario, opponent,
          datedScenario.scenario.lobbyScenarioYear, !attacking, Math.random, player) : scenarioForMatchup();
        firstPlayer.value = attacking ? 'player' : 'ai';
        setupState.fromCampaign = false;
        setupState.aiFactionOverride = opponent;
        openSetupScreen(player, prepared);
    }
  });

  selectTab(tabs[0]);
  UF_ONLINE.mount();
  countryRows.querySelector('input[value="us-ger"]')?.click();
})();
