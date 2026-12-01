(() => {
  const lobby = document.querySelector('.uf-lobby');
  const tabs = [...lobby.querySelectorAll('[role="tab"]')];
  const startButton = document.getElementById('uf-lobby-start');
  const countryColumns = document.getElementById('uf-lobby-country-columns');
  const countryRows = document.getElementById('uf-lobby-country-rows');
  const scenarioTabList = document.getElementById('uf-lobby-scenarios');
  const matchupPanel = document.getElementById('uf-lobby-matchup-panel');
  const scenarioTitle = document.getElementById('uf-lobby-scenario-title');
  const scenarioPicker = document.getElementById('scenario-pick');
  const playerSide = document.getElementById('uf-lobby-player-side');
  const firstPlayer = document.getElementById('first-player-pick');
  const campaignFaction = document.getElementById('uf-lobby-campaign-faction');
  const countries = Object.entries(FACTIONS);
  const pairs = [];
  let activeTab = tabs[0];
  let matchup;

  function allowsMatchup(scenario, attacker, defender) {
    if (scenario.matchupKeys) return scenario.matchupKeys.includes(attacker + '-' + defender);
    if (scenario.fixedAttackerFaction && attacker !== scenario.fixedAttackerFaction) return false;
    return [attacker, defender].every(faction =>
      (!scenario.onlyFactions || scenario.onlyFactions.includes(faction)) &&
      (!FACTIONS[faction].editorOnly || scenario.factions?.[faction]));
  }

  function updateStart() {
    startButton.disabled = activeTab === tabs[0] && !matchup;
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
    const title = scenarioNameForDisplay(label.startsWith(prefix) ? label.slice(prefix.length).trim() : label);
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
        UF_ONLINE_LOBBY.open();
        break;
      case 'uf-lobby-tab-campaign':
        openCampaignScreen(campaignFaction.value);
        break;
      default:
        if (!matchup) return;
        scenarioPicker.value = activeScenarioTab.dataset.scenarioId;
        const attacking = playerSide.value === 'attacker';
        firstPlayer.value = attacking ? 'player' : 'ai';
        setupState.fromCampaign = false;
        setupState.aiFactionOverride = attacking ? matchup.defender : matchup.attacker;
        openSetupScreen(attacking ? matchup.attacker : matchup.defender,
          window.UF_SHEET_MATCHUP?.(scenarioPicker.value, matchup.attacker, matchup.defender) || null);
    }
  });

  selectTab(tabs[0]);
  UF_ONLINE.mount();
  countryRows.querySelector('input[value="us-ger"]')?.click();
})();
