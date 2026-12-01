const refreshCampaignEditorStatus = (() => {
  const settingsKey = 'upfront_campaign_editor_v1';
  const defaults = { nations: null, scenarios: null, year: null, day: 2, night: 1 };
  const firstYear = 1936;
  const lastYear = 1945;
  const nations = Object.keys(FACTIONS).filter(key => !FACTIONS[key].editorOnly);
  const noMatch = 'この設定で対戦できる組み合わせがありません。';
  const dialog = document.getElementById('camp-editor');
  const form = document.getElementById('camp-editor-form');
  const yearPicker = form.elements.year;
  const status = document.getElementById('camp-editor-status');
  const start = document.getElementById('camp-start-scenario');
  const error = document.getElementById('camp-editor-error');
  const ratios = document.getElementById('camp-editor-ratio');
  const nationOptions = document.getElementById('camp-editor-nations');
  const scenarioOptions = document.getElementById('camp-editor-scenarios');

  for (let year = firstYear; year <= lastYear; year++) {
    yearPicker.add(new Option(String(year), String(year)));
  }

  const validWeights = (day, night) => [day, night].every(
    weight => Number.isSafeInteger(weight) && weight >= 0) && (day + night > 0);

  let settings = defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey));
    if (saved && validWeights(saved.day, saved.night)) {
      const selection = values => Array.isArray(values) ? values.filter(value => typeof value === 'string') : null;
      const year = Number.isInteger(saved.year) && saved.year >= firstYear && saved.year <= lastYear
        ? saved.year : null;
      settings = { nations: selection(saved.nations), scenarios: selection(saved.scenarios),
        year, day: saved.day, night: saved.night };
    }
  } catch (err) {
    console.warn('Campaign settings could not be loaded.', err);
  }

  function campaignScenarios() {
    return Object.values(window.SCENARIOS).filter(scenario =>
      ['A', 'B', 'C', 'D'].includes(scenario.id) || scenario.matchupKeys || scenario.fixedAttackerFaction);
  }

  function rosterMatchesYear(scenario, faction, role) {
    const roster = window.SCENARIO_HELPERS.getSoldierNumbers(scenario, faction, role);
    const reserves = scenario.reinforcements?.[faction]?.soldiers ?? [];
    return roster.length > 0 && [...roster, ...reserves].every(num => {
      const card = getSoldierDef(faction, num);
      return card && UF_CHALLENGE.availableInYear(card, settings.year, faction);
    });
  }

  function eligibleScenarios(faction) {
    const opponents = (settings.nations ?? nations).filter(key => key !== faction && nations.includes(key));
    return campaignScenarios().filter(scenario => settings.scenarios?.includes(scenario.id) ?? true)
      .map(scenario => {
        const keys = scenario.matchupKeys ?? opponents.flatMap(opponent => {
          if (scenario.onlyFactions &&
              ![faction, opponent].every(key => scenario.onlyFactions.includes(key))) return [];
          if (scenario.fixedAttackerFaction) {
            if (scenario.fixedAttackerFaction === faction) return [faction + '-' + opponent];
            return opponent === scenario.fixedAttackerFaction ? [opponent + '-' + faction] : [];
          }
          return scenario.asymmetric ? [faction + '-' + opponent, opponent + '-' + faction]
            : [faction + '-' + opponent];
        });

        return keys.flatMap(key => {
          const [attacker, defender] = key.split('-');
          if (attacker !== faction && defender !== faction) return [];
          const opponent = attacker === faction ? defender : attacker;
          if (!opponents.includes(opponent)) return [];
          const matchup = scenario.matchupKeys ? window.UF_SHEET_MATCHUP(scenario.id, attacker, defender) : scenario;
          if (!matchup || (settings.year &&
              !(rosterMatchesYear(matchup, attacker, 'attacker') &&
                rosterMatchesYear(matchup, defender, 'defender')))) return [];
          return [{ scenario: matchup, opponent, playerAttacks: attacker === faction }];
        });
      }).filter(matches => matches.length);
  }

  function refreshStatus() {
    const blocked = !eligibleScenarios(campState.faction).length;
    start.disabled = blocked;
    status.hidden = !blocked;
    status.textContent = blocked ? noMatch : '';
  }

  function checkbox(value, text, selected) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = value;
    input.checked = selected?.includes(value) ?? true;
    label.append(input, document.createTextNode(text));
    return label;
  }

  function updateRatio() {
    const day = form.elements.day.valueAsNumber;
    const night = form.elements.night.valueAsNumber;
    const percent = (weight, other) => {
      const rounded = Number((100 * weight / (day + night)).toFixed(1));
      if (rounded === 0 && weight > 0) return '<0.1';
      if (rounded === 100 && other > 0) return '>99.9';
      return rounded;
    };
    ratios.value = validWeights(day, night) ? `昼 ${percent(day, night)}％ ／ 夜 ${percent(night, day)}％` : '';
  }

  function showError(text) {
    error.textContent = text;
    error.hidden = !text;
  }

  function fillForm(values) {
    nationOptions.replaceChildren(...nations.map(key => {
      const { flag, name } = FACTIONS[key];
      return checkbox(key, `${flag} ${name}`, values.nations);
    }));
    scenarioOptions.replaceChildren(...campaignScenarios().map(scenario => {
      const name = scenario.matchupKeys ? scenario.name.replace(/ US vs (GE|JAP)( JUNGLE RULES)?$/, '') : scenario.name;
      return checkbox(scenario.id, `${scenario.id} ${name}`, values.scenarios);
    }));
    yearPicker.value = values.year ?? '';
    form.elements.day.value = values.day;
    form.elements.night.value = values.night;
    showError('');
    updateRatio();
  }

  document.getElementById('camp-editor-open').addEventListener('click', () => {
    fillForm(settings);
    dialog.showModal();
  });
  document.getElementById('camp-editor-cancel').addEventListener('click', () => dialog.close());
  document.getElementById('camp-editor-defaults').addEventListener('click', () => fillForm(defaults));
  for (const button of form.querySelectorAll('[data-camp-scenarios]')) {
    button.addEventListener('click', () => {
      for (const input of scenarioOptions.querySelectorAll('input')) {
        input.checked = button.dataset.campScenarios === 'all';
      }
      showError('');
    });
  }
  form.addEventListener('input', () => {
    showError('');
    updateRatio();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const checkedValues = container => Array.from(container.querySelectorAll('input:checked'), input => input.value);
    const selectedNations = checkedValues(nationOptions);
    const selectedScenarios = checkedValues(scenarioOptions);
    const day = form.elements.day.valueAsNumber;
    const night = form.elements.night.valueAsNumber;
    if (!selectedNations.length) return showError('対戦相手の国を1つ以上選んでください。');
    if (!selectedScenarios.length) return showError('シナリオを1つ以上選んでください。');
    if (!validWeights(day, night)) return showError('昼と夜の割合は0以上の整数で入力し、少なくとも片方を1以上にしてください。');
    const updated = {
      nations: selectedNations.length === nations.length ? null : selectedNations,
      scenarios: selectedScenarios.length === campaignScenarios().length ? null : selectedScenarios,
      year: Number(yearPicker.value) || null,
      day, night,
    };
    try {
      localStorage.setItem(settingsKey, JSON.stringify(updated));
    } catch (err) {
      alert('ブラウザにキャンペーン設定を保存できませんでした。この画面を開いている間だけ適用します。');
    }
    settings = updated;
    refreshStatus();
    dialog.close();
  });

  start.addEventListener('click', () => {
    const faction = campState.faction;
    const choices = eligibleScenarios(faction);
    if (!choices.length) return refreshStatus();
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const { scenario, opponent, playerAttacks } = pick(pick(choices));
    if (scenario.asymmetric) document.getElementById('first-player-pick').value = playerAttacks ? 'player' : 'ai';
    const timeOfDay = Math.random() * (settings.day + settings.night) < settings.night ? 'night' : 'day';
    setupState.aiFactionOverride = opponent;
    setupState.fromCampaign = true;
    document.getElementById('campaign-screen').classList.remove('active');
    openSetupScreen(faction, { ...scenario, timeOfDay, campaignYear: settings.year });
  });

  return refreshStatus;
})();
