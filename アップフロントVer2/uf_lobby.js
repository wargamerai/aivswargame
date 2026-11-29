(() => {
  const lobby = document.querySelector('.uf-lobby');
  const tabs = [...lobby.querySelectorAll('[role="tab"]')];
  const startButton = document.getElementById('uf-lobby-start');
  const countryColumns = document.getElementById('uf-lobby-country-columns');
  const countryRows = document.getElementById('uf-lobby-country-rows');
  const scenarioTabList = document.getElementById('uf-lobby-scenarios');
  const matchupPanel = document.getElementById('uf-lobby-matchup-panel');
  const scenarioPicker = document.getElementById('scenario-pick');
  const campaignFaction = document.getElementById('uf-lobby-campaign-faction');
  const countries = Object.entries(FACTIONS);
  const pairs = [];
  let activeTab = tabs[0];
  let matchup;

  function allowsMatchup(scenario, player, opponent) {
    return [player, opponent].every(faction =>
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

  const scenarioTabs = [...scenarioPicker.options].map(option => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = 'uf-lobby-scenario-' + option.value;
    tab.dataset.scenarioId = option.value;
    tab.textContent = option.textContent.trim();
    tab.setAttribute('role', 'tab');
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
    scenarioPicker.dispatchEvent(new Event('change'));
    const scenario = window.SCENARIOS[scenarioPicker.value];
    for (const pair of pairs) {
      const allowed = allowsMatchup(scenario, pair.player, pair.opponent);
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
    countryColumns.append(countryHeading('uf-lobby-opponent-' + key, 'col', country.name));
    if (!country.editorOnly) campaignFaction.append(new Option(country.name, key));
  }
  campaignFaction.value = campState.faction;
  document.getElementById('camp-back').addEventListener('click', () => {
    campaignFaction.value = campState.faction;
  });

  for (const [player, country] of countries) {
    const row = countryRows.insertRow();
    const rowHeading = countryHeading('uf-lobby-player-' + player, 'row', country.name);
    row.append(rowHeading);
    for (const [opponent] of countries) {
      const cell = row.insertCell();
      if (player === opponent) {
        cell.textContent = '—';
        continue;
      }
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'radio';
      check.name = 'uf-lobby-matchup';
      check.value = player + '-' + opponent;
      check.setAttribute('aria-labelledby', rowHeading.id + ' uf-lobby-opponent-' + opponent);
      const empty = document.createElement('span');
      empty.textContent = '0';
      label.append(check);
      cell.append(label, empty);
      const pair = { player, opponent, check, label, empty };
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
      case 'uf-lobby-tab-editor':
        window.UF_SCENARIO_EDITOR.open();
        break;
      case 'uf-lobby-tab-challenge':
        window.UF_SCENARIO_EDITOR.open('challenge');
        break;
      case 'uf-lobby-tab-campaign':
        openCampaignScreen(campaignFaction.value);
        break;
      default:
        if (!matchup) return;
        scenarioPicker.value = activeScenarioTab.dataset.scenarioId;
        setupState.fromCampaign = false;
        setupState.aiFactionOverride = matchup.opponent;
        openSetupScreen(matchup.player);
    }
  });

  selectTab(tabs[0]);
  countryRows.querySelector('input[value="us-ger"]')?.click();
})();
