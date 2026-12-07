const refreshCampaignEditorStatus = (() => {
  const settingsKey = 'upfront_campaign_profiles_v1';
  const fileFormat = 'up-front-campaign-settings';
  const years = Array.from({ length: 10 }, (_, index) => 1936 + index);
  const nations = Object.keys(FACTIONS);
  const dialog = document.getElementById('camp-editor');
  const form = document.getElementById('camp-editor-form');
  const { faction, yearFrom, yearTo, battles, day, night, attack, defend } = form.elements;
  const status = document.getElementById('camp-editor-status');
  const start = document.getElementById('camp-start-scenario');
  const error = document.getElementById('camp-editor-error');
  const yearOptions = document.getElementById('camp-editor-years');
  const ratios = document.getElementById('camp-editor-ratio');
  const nationOptions = document.getElementById('camp-editor-nations');
  const scenarioOptions = document.getElementById('camp-editor-scenarios');
  const settingsFile = document.getElementById('camp-editor-settings-file');
  let drafts;
  let draft;
  let editingYear;
  let importRequest = 0;

  for (const key of nations) faction.add(new Option(FACTIONS[key].name, key));
  for (const picker of [yearFrom, yearTo]) {
    for (const year of years) picker.add(new Option(String(year), String(year)));
  }

  const profiles = Object.create(null);
  let legacySettings = null;
  try {
    const stored = JSON.parse(localStorage.getItem(settingsKey));
    for (const [key, plan] of Object.entries(stored || {})) {
      const profile = decodeProfile(plan);
      if (profile?.faction === key) profiles[key] = profile;
    }
    const saved = JSON.parse(localStorage.getItem('upfront_campaign_editor_v1'));
    if (validWeights(saved?.day, saved?.night)) legacySettings = {
      ...saved,
      nations: Array.isArray(saved.nations) ? saved.nations.filter(key => nations.includes(key)) : null,
      scenarios: Array.isArray(saved.scenarios) ? saved.scenarios : null,
    };
  } catch (err) {
    console.warn('Campaign settings could not be loaded.', err);
  }

  function validCount(count) {
    return Number.isSafeInteger(count) && count >= 0;
  }

  function validWeights(first, second) {
    return validCount(first) && validCount(second) && first + second > 0;
  }

  function campaignScenarios() {
    return Object.values(window.SCENARIOS).filter(scenario =>
      ['A', 'B', 'C', 'D', 'E', 'S3'].includes(scenario.id) || scenario.matchupKeys || scenario.fixedAttackerFaction)
      .sort((first, second) => first.id.localeCompare(second.id, 'en', { numeric: true }));
  }

  function yearsIn(plan) {
    return years.filter(year => year >= plan.from && year <= plan.to);
  }

  function rosterMatchesYear(scenario, country, role, year) {
    const roster = window.SCENARIO_HELPERS.getSoldierNumbers(scenario, country, role);
    const reserves = scenario.reinforcements?.[country]?.soldiers ?? [];
    return roster.length > 0 && [...roster, ...reserves].every(num => {
      const card = getSoldierDef(country, num);
      return card && UF_CHALLENGE.availableInYear(card, year, country);
    });
  }

  function eligibleScenarios(country, config, candidateYears) {
    const opponents = (config.nations ?? nations).filter(key => key !== country && nations.includes(key));
    return campaignScenarios().filter(scenario => config.scenarios?.includes(scenario.id) ?? true)
      .map(scenario => {
        const keys = scenario.matchupKeys ?? opponents.flatMap(opponent => {
          if (scenario.onlyFactions &&
              ![country, opponent].every(key => scenario.onlyFactions.includes(key))) return [];
          if (scenario.fixedAttackerFaction) {
            if (scenario.fixedAttackerFaction === country) return [country + '-' + opponent];
            return opponent === scenario.fixedAttackerFaction ? [opponent + '-' + country] : [];
          }
          return scenario.asymmetric ? [country + '-' + opponent, opponent + '-' + country]
            : [country + '-' + opponent];
        });

        return keys.flatMap(key => {
          const [attacker, defender] = key.split('-');
          if (attacker !== country && defender !== country) return [];
          const opponent = attacker === country ? defender : attacker;
          if (!opponents.includes(opponent)) return [];
          const matchup = scenario.matchupKeys ? window.UF_SHEET_MATCHUP(scenario.id, attacker, defender) : scenario;
          if (!matchup) return [];
          const playerAttacks = matchup.asymmetric || matchup.fixedAttackerFaction ? attacker === country : null;
          if ((playerAttacks === true && config.attack === 0) || (playerAttacks === false && config.defend === 0)) return [];
          const eligibleYears = candidateYears.filter(year => year === null ||
            (rosterMatchesYear(matchup, attacker, 'attacker', year) &&
              rosterMatchesYear(matchup, defender, 'defender', year)));
          if (!eligibleYears.length) return [];
          return [{ scenario: matchup, opponent, playerAttacks, eligibleYears }];
        });
      }).filter(matches => matches.length);
  }

  function nextBattle(country) {
    const plan = profiles[country];
    if (plan) {
      const year = yearsIn(plan).find(year => campaignYearBattles(country, year) < plan.yearPlan[year].battles);
      if (!year) return { done: true };
      const config = plan.yearPlan[year];
      const number = campaignYearBattles(country, year) + 1;
      return { plan, config, year, number, choices: eligibleScenarios(country, config, [year]) };
    }
    if (!legacySettings) return { needsPlan: true };
    const range = legacySettings.yearRange ?? [legacySettings.year, legacySettings.year];
    const inRange = years.filter(year => year >= range[0] && year <= range[1]);
    return { config: legacySettings,
      choices: eligibleScenarios(country, legacySettings, inRange.length ? inRange : [null]) };
  }

  function refreshStatus() {
    const next = nextBattle(campState.faction);
    start.disabled = !next.choices?.length;
    if (next.done) {
      status.textContent = '設定した全戦を終了しました。';
    } else if (next.needsPlan) {
      status.textContent = 'キャンペーンエディタで期間と各年の対戦を設定してください。';
    } else {
      const progress = next.year ?
        next.plan.from + '〜' + next.plan.to + '年 ／ ' + next.year + '年 第' + next.number + '戦／全' + next.config.battles + '戦' : '';
      const noMatch = next.choices.length ? '' : 'この年の設定で対戦できる組み合わせがありません。';
      status.textContent = [progress, noMatch].filter(Boolean).join('　');
    }
    status.hidden = !status.textContent;
  }

  function initialYearConfig(country) {
    return {
      battles: 1, attack: 1, defend: 1,
      nations: legacySettings?.nations?.filter(key => key !== country) ?? null,
      scenarios: legacySettings?.scenarios ?? null,
      day: legacySettings?.day ?? 2, night: legacySettings?.night ?? 1,
    };
  }

  function newDraft(country) {
    const plan = profiles[country];
    return plan ? { ...plan, yearPlan: { ...plan.yearPlan } } :
      { faction: country, from: 1941, to: 1945, yearPlan: {} };
  }

  function fillRange() {
    faction.value = draft.faction;
    yearFrom.value = draft.from;
    yearTo.value = draft.to;
  }

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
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
    const dayWeight = day.valueAsNumber;
    const nightWeight = night.valueAsNumber;
    const percent = weight => {
      const value = 100 * weight / (dayWeight + nightWeight);
      const rounded = Number(value.toFixed(1));
      if (rounded === 0 && value > 0) return '<0.1';
      if (rounded === 100 && value < 100) return '>99.9';
      return rounded;
    };
    ratios.value = validWeights(dayWeight, nightWeight) ?
      '昼 ' + percent(dayWeight) + '％ ／ 夜 ' + percent(nightWeight) + '％' : '';
  }

  function renderYears() {
    yearOptions.replaceChildren(...yearsIn(draft).map(year => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.year = String(year);
      button.setAttribute('aria-pressed', String(year === editingYear));
      const count = year === editingYear ? battles.valueAsNumber : draft.yearPlan[year]?.battles ?? 1;
      button.textContent = year + '年' + (validCount(count) ? '・' + count + '戦' : '');
      button.addEventListener('click', () => {
        storeYear();
        showYear(year);
        yearOptions.querySelector('[aria-pressed="true"]').focus();
      });
      return button;
    }));
  }

  function showYear(year) {
    editingYear = year;
    const values = draft.yearPlan[year] ?? initialYearConfig(draft.faction);
    nationOptions.replaceChildren(...nations.filter(key => key !== draft.faction).map(key => {
      const { flag, name } = FACTIONS[key];
      return checkbox(key, flag + ' ' + name, values.nations);
    }));
    scenarioOptions.replaceChildren(...campaignScenarios().map(scenario => checkbox(scenario.id,
      scenario.id + ' ' + scenarioNameForDisplay(scenario.name, { includeMatchup: false }), values.scenarios)));
    for (const input of [battles, day, night, attack, defend]) input.value = values[input.name];
    renderYears();
    updateRatio();
    showError('');
  }

  function storeYear() {
    const checkedValues = container => {
      const selected = Array.from(container.querySelectorAll('input:checked'), input => input.value);
      return selected.length === container.children.length ? null : selected;
    };
    draft.yearPlan[editingYear] = {
      nations: checkedValues(nationOptions),
      scenarios: checkedValues(scenarioOptions),
      battles: battles.valueAsNumber,
      day: day.valueAsNumber,
      night: night.valueAsNumber,
      attack: attack.valueAsNumber,
      defend: defend.valueAsNumber,
    };
  }

  function editProfile(plan) {
    drafts[plan.faction] = draft = plan;
    fillRange();
    const active = yearsIn(plan).find(year =>
      campaignYearBattles(plan.faction, year) < (plan.yearPlan[year]?.battles ?? 1));
    showYear(active ?? plan.from);
  }

  function configError(config) {
    if (!validCount(config.battles)) return '戦数は0以上の整数で入力してください。';
    if (!config.battles) return '';
    if (config.nations?.length === 0) return '対戦相手の国を1つ以上選んでください。';
    if (config.scenarios?.length === 0) return 'シナリオを1つ以上選んでください。';
    if (!validWeights(config.day, config.night)) return '昼夜の割合は0以上の整数で、片方を1以上にしてください。';
    if (!validWeights(config.attack, config.defend)) return '攻守の割合は0以上の整数で、片方を1以上にしてください。';
    return '';
  }

  function validatedDraft() {
    storeYear();
    const yearPlan = {};
    for (const year of yearsIn(draft)) {
      const config = draft.yearPlan[year] ?? initialYearConfig(draft.faction);
      const problem = configError(config);
      if (problem) {
        showYear(year);
        showError(year + '年 ' + problem);
        return null;
      }
      yearPlan[year] = config.battles ? config : { ...initialYearConfig(draft.faction), battles: 0 };
    }
    if (!Object.values(yearPlan).some(config => config.battles > 0)) {
      showError('1戦以上プレイする年を設定してください。');
      return null;
    }
    return { faction: draft.faction, from: draft.from, to: draft.to, yearPlan };
  }

  function decodeProfile(plan) {
    if (!plan || !nations.includes(plan.faction) || !years.includes(plan.from) ||
        !years.includes(plan.to) || plan.from > plan.to) return null;
    const allowedNations = nations.filter(key => key !== plan.faction);
    const allowedScenarios = campaignScenarios().map(scenario => scenario.id);
    const validSelection = (values, allowed) => values === null ||
      Array.isArray(values) && values.every(value => allowed.includes(value));
    const yearPlan = {};
    for (const year of yearsIn(plan)) {
      const config = plan.yearPlan?.[year];
      if (!config || !validSelection(config.nations, allowedNations) ||
          !validSelection(config.scenarios, allowedScenarios) || configError(config)) return null;
      const { battles, day, night, attack, defend, nations, scenarios } = config;
      yearPlan[year] = { battles, day, night, attack, defend, nations, scenarios };
    }
    if (!Object.values(yearPlan).some(config => config.battles > 0)) return null;
    return { faction: plan.faction, from: plan.from, to: plan.to, yearPlan };
  }

  document.getElementById('camp-editor-open').addEventListener('click', () => {
    drafts = Object.create(null);
    editProfile(newDraft(campState.faction));
    dialog.showModal();
  });
  document.getElementById('camp-editor-cancel').addEventListener('click', () => dialog.close());
  document.getElementById('camp-editor-defaults').addEventListener('click', () => {
    editProfile({ ...draft, yearPlan: {} });
  });
  faction.addEventListener('change', () => {
    storeYear();
    editProfile(drafts[faction.value] ?? newDraft(faction.value));
  });
  for (const picker of [yearFrom, yearTo]) {
    picker.addEventListener('change', () => {
      storeYear();
      draft.from = Number(yearFrom.value);
      draft.to = Number(yearTo.value);
      if (draft.from > draft.to) {
        if (picker === yearFrom) draft.to = draft.from;
        else draft.from = draft.to;
      }
      fillRange();
      showYear(yearsIn(draft).includes(editingYear) ? editingYear : draft.from);
    });
  }
  for (const button of form.querySelectorAll('[data-camp-scenarios]')) {
    button.addEventListener('click', () => {
      for (const input of scenarioOptions.querySelectorAll('input')) {
        input.checked = button.dataset.campScenarios === 'all';
      }
      showError('');
    });
  }
  form.addEventListener('input', () => showError(''));
  battles.addEventListener('input', renderYears);
  day.addEventListener('input', updateRatio);
  night.addEventListener('input', updateRatio);

  form.addEventListener('submit', event => {
    event.preventDefault();
    const profile = validatedDraft();
    if (!profile) return;
    profiles[profile.faction] = profile;
    try {
      localStorage.setItem(settingsKey, JSON.stringify(profiles));
    } catch (err) {
      alert('ブラウザにキャンペーン設定を保存できませんでした。この画面を開いている間だけ適用します。');
    }
    dialog.close();
    openCampaignScreen(profile.faction);
  });

  document.getElementById('camp-editor-export').addEventListener('click', () => {
    const profile = validatedDraft();
    if (!profile) return;
    const file = { format: fileFormat, version: 1, campaign: profile };
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'upfront-campaign-' + profile.faction + '-' + profile.from + '-' + profile.to + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.getElementById('camp-editor-import').addEventListener('click', () => settingsFile.click());
  dialog.addEventListener('close', () => { importRequest++; });
  settingsFile.addEventListener('change', async () => {
    const file = settingsFile.files?.[0];
    settingsFile.value = '';
    if (!file) return;
    const request = ++importRequest;
    let profile;
    try {
      const data = JSON.parse(await file.text());
      if (data?.format === fileFormat && data.version === 1) profile = decodeProfile(data.campaign);
    } catch (err) {
      console.warn('Campaign settings could not be imported.', err);
    }
    if (!dialog.open || request !== importRequest) return;
    if (!profile) return showError('キャンペーン設定ファイルを読み込めませんでした。');
    editProfile(profile);
    showError('設定を読み込みました。適用するには「保存」を押してください。');
  });

  function drawRole(choices, config) {
    const roles = new Set(choices.flatMap(matches => matches.map(match => match.playerAttacks)));
    if (!roles.has(true)) return roles.has(false) ? false : null;
    if (!roles.has(false)) return true;
    return Math.random() * (config.attack + config.defend) < config.attack;
  }

  start.addEventListener('click', () => {
    const country = campState.faction;
    const next = nextBattle(country);
    if (!next.choices?.length) return refreshStatus();
    const { choices, config, number } = next;
    const timeOfDay = Math.random() * (config.day + config.night) < config.night ? 'night' : 'day';
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const role = next.year ? drawRole(choices, config) : null;
    const eligible = choices.map(matches => matches.filter(match => role === null ||
      match.playerAttacks === null || match.playerAttacks === role)).filter(matches => matches.length);
    const { scenario, opponent, playerAttacks, eligibleYears } = pick(pick(eligible));
    if (scenario.asymmetric) document.getElementById('first-player-pick').value = playerAttacks ? 'player' : 'ai';
    const campaignYear = eligibleYears.length === 1 ? eligibleYears[0] : pick(eligibleYears);
    const match = campaignOpponentTroops(scenario, opponent, campaignYear, playerAttacks === false, Math.random, country);
    setupState.aiFactionOverride = opponent;
    setupState.fromCampaign = true;
    document.getElementById('campaign-screen').classList.remove('active');
    openSetupScreen(country, { ...match, timeOfDay, campaignYear, campaignBattleNumber: number });
  });

  return refreshStatus;
})();
