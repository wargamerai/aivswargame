(() => {
  const lobby = document.querySelector('.uf-lobby');
  const tabs = [...lobby.querySelectorAll('[role="tab"]')];
  const startButton = document.getElementById('uf-lobby-start');
  const countryColumns = document.getElementById('uf-lobby-country-columns');
  const countryRows = document.getElementById('uf-lobby-country-rows');
  const scenarioPicker = document.getElementById('scenario-pick');
  const campaignFaction = document.getElementById('uf-lobby-campaign-faction');
  const scenarios = [...scenarioPicker.options];
  const countries = Object.entries(FACTIONS).filter(([, country]) => !country.editorOnly);
  let activeTab = tabs[0];
  let matchup;
  let scenarioId = scenarioPicker.value;

  function allowsMatchup(option, player, opponent) {
    const scenario = window.SCENARIOS[option.value];
    if (!scenario) return false;
    return !scenario.onlyFactions || scenario.onlyFactions.includes(player) && scenario.onlyFactions.includes(opponent);
  }

  function showScenarios() {
    for (const option of scenarios) {
      const available = matchup && allowsMatchup(option, matchup.player, matchup.opponent);
      option.hidden = option.disabled = !available;
    }
    if (!scenarios.some(option => !option.disabled && option.value === scenarioId)) {
      scenarioId = scenarios.find(option => !option.disabled)?.value ?? '';
    }
    scenarioPicker.value = scenarioId;
    scenarioPicker.disabled = !scenarioId;
    scenarioPicker.dispatchEvent(new Event('change'));
  }

  function selectTab(tab) {
    activeTab = tab;
    for (const entry of tabs) {
      const selected = entry === activeTab;
      entry.setAttribute('aria-selected', String(selected));
      entry.tabIndex = selected ? 0 : -1;
      document.getElementById(entry.getAttribute('aria-controls')).hidden = !selected;
    }
    if (tab === tabs[0]) showScenarios();
    startButton.disabled = tab === tabs[0] && !scenarioId;
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const index = tabs.indexOf(tab);
      const target = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[event.key];
      if (target == null) return;
      event.preventDefault();
      selectTab(tabs[target]);
      tabs[target].focus();
    });
  }
  scenarioPicker.addEventListener('change', () => {
    if (activeTab !== tabs[0]) return;
    scenarioId = scenarioPicker.value;
    startButton.disabled = !scenarioId;
  });

  function countryHeading(id, scope, name) {
    const heading = document.createElement('th');
    heading.id = id;
    heading.scope = scope;
    heading.textContent = name;
    return heading;
  }
  for (const [key, country] of countries) {
    countryColumns.append(countryHeading('uf-lobby-opponent-' + key, 'col', country.name));
    campaignFaction.append(new Option(country.name, key));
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
      const count = player === opponent ? 0 : scenarios.filter(option => allowsMatchup(option, player, opponent)).length;
      if (!count) {
        cell.textContent = '—';
        continue;
      }
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'radio';
      check.name = 'uf-lobby-matchup';
      check.value = player + '-' + opponent;
      check.setAttribute('aria-labelledby', rowHeading.id + ' uf-lobby-opponent-' + opponent);
      const number = document.createElement('span');
      number.textContent = count;
      label.append(check, number);
      cell.append(label);
      check.addEventListener('change', () => {
        if (!check.checked) return;
        matchup = { player, opponent };
        showScenarios();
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
        if (!matchup || !scenarioId) return;
        setupState.fromCampaign = false;
        setupState.aiFactionOverride = matchup.opponent;
        openSetupScreen(matchup.player);
    }
  });

  countryRows.querySelector('input[value="us-ger"]')?.click();
  selectTab(tabs[0]);
})();
