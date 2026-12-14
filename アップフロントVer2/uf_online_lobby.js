/* Two-player lobby and the ordinary group setup payload. */
const UF_ONLINE_LOBBY = (() => {
  'use strict';

  const tr = (ja, en) => radioText(ja, en);
  // 共通ロビーの部屋で使う新しい案内は、イタリア語の画面ではイタリア語で出す
  const tri = (ja, en, it) => (typeof LANG !== 'undefined' && LANG === 'it' ? it : tr(ja, en));
  const element = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  const seats = ['host', 'guest'];
  const sides = ['attacker', 'defender'];
  const times = ['day', 'night'];
  const letters = ['A', 'B', 'C', 'D'];
  const panzerfaust = 'panzerfaustHolders';
  let api;
  let modal;
  let controls;
  let generation = 0;
  let pending = false;
  let sharedRoom;

  function bind(handlers) {
    api = handlers;
    mount();
    if (new URLSearchParams(location.hash.slice(1)).has('uf-online')) {
      open();
      controls.invite.focus();
    }
  }

  function allowsMatchup(base, attacker, defender) {
    if (!base || attacker === defender || !Object.hasOwn(FACTIONS, attacker) ||
        !Object.hasOwn(FACTIONS, defender)) return false;
    if (base.matchupKeys) return base.matchupKeys.includes(attacker + '-' + defender);
    if (base.fixedAttackerFaction && attacker !== base.fixedAttackerFaction) return false;
    return [attacker, defender].every(faction =>
      (!base.onlyFactions || base.onlyFactions.includes(faction)) &&
      (!FACTIONS[faction].editorOnly || base.factions?.[faction]));
  }

  function supportedScenario(id, attacker, defender) {
    if (!Object.hasOwn(window.SCENARIOS, id)) return null;
    const base = window.SCENARIOS[id];
    if (!allowsMatchup(base, attacker, defender)) return null;
    const scenario = window.UF_SHEET_MATCHUP?.(id, attacker, defender) || base;
    // These modes need an additional remote setup or reinforcement-choice exchange.
    if (scenario.twoSegments || scenario.randomDefenderReinforcements) return null;
    if (!window.SCENARIO_HELPERS.getSoldierNumbers(scenario, attacker, 'attacker').length ||
        !window.SCENARIO_HELPERS.getSoldierNumbers(scenario, defender, 'defender').length) return null;
    return scenario;
  }

  function resolve(config, seat) {
    if (!config || !seats.includes(seat) || typeof config.scenarioId !== 'string' ||
        !sides.includes(config.hostSide) || !times.includes(config.timeOfDay)) {
      throw new Error(tr('対戦設定を読み込めません。', 'Invalid match settings.'));
    }
    const { attacker, defender } = config;
    const base = supportedScenario(config.scenarioId, attacker, defender);
    if (!base) throw new Error(tr('この組み合わせはオンライン対戦で使えません。',
      'This matchup is unavailable for online play.'));
    const hostAttacks = config.hostSide === 'attacker';
    const attacks = seat === 'host' ? hostAttacks : !hostAttacks;
    const faction = attacks ? attacker : defender;
    const opponent = attacks ? defender : attacker;
    const role = base.fixedAttackerFaction || base.asymmetric || base.attackerRole
      ? (attacks ? 'attacker' : 'defender') : null;
    // OL4 は守備側が先に配置し、先に動く
    const firstFaction = base.defenderFirst ? defender : base.asymmetric || base.fixedAttackerFaction ||
      ![attacker, defender].includes(base.firstPlayer) ? attacker : base.firstPlayer;
    const firstSide = firstFaction === faction ? 'player' : 'ai';
    const scenario = { ...base, timeOfDay: base.timeOfDay || config.timeOfDay };
    return { scenario, faction, opponent, role, firstSide, firstFaction };
  }

  function withEquipmentOptions(scenario, formation) {
    if (formation.faction !== 'ger' || !scenario.allowSecondPanzerfaust || formation.panzerfaustCount !== 2) {
      return scenario;
    }
    const germanEquipment = scenario.secondaryEquipment?.ger || [];
    if (germanEquipment.filter(kind => kind === panzerfaust).length !== 1) return scenario;
    return {
      ...scenario,
      secondaryEquipment: { ...scenario.secondaryEquipment, ger: [...germanEquipment, panzerfaust] },
    };
  }

  function validateFormation(config, seat, formation) {
    const match = resolve(config, seat);
    const { faction, role } = match;
    const invalid = () => new Error(tr('この部隊編成は対戦条件に合いません。',
      'This formation does not match the scenario rules.'));
    if (!formation || formation.faction !== faction || !Array.isArray(formation.groups) ||
        formation.groups.length !== 4 || !Array.isArray(formation.crewPairs) ||
        !Array.isArray(formation.demoHolders) || !Array.isArray(formation.equipment) ||
        !['line', 'airborne', 'home-guard'].includes(formation.britishUnitType) ||
        (faction !== 'uk' && formation.britishUnitType !== 'line') ||
        !['regular', ...(BASIC_TROOP_TYPES[faction] || []).map(([type]) => type)].includes(formation.troopType) ||
        ![1, 2].includes(formation.panzerfaustCount)) throw invalid();

    const { groups, crewPairs, demoHolders, equipment } = formation;
    if (formation.panzerfaustCount === 2 && (faction !== 'ger' || !match.scenario.allowSecondPanzerfaust)) throw invalid();
    if (faction === 'uk' && match.scenario.britishUnitType &&
        formation.britishUnitType !== match.scenario.britishUnitType) throw invalid();
    const forcedType = match.scenario.troopTypes?.[faction] ||
      (match.scenario.eliteAttackers && role !== 'defender' ? BASIC_TROOP_TYPES[faction]?.[1]?.[0] : null);
    if (forcedType && formation.troopType !== forcedType) throw invalid();
    const scenario = withEquipmentOptions(match.scenario, formation);
    const allowed = new Set(window.SCENARIO_HELPERS.getSoldierNumbers(scenario, faction, role));
    const groupLocation = new Map();
    const definition = number => getSoldierDef(faction, number);
    for (const [index, group] of groups.entries()) {
      if (!Array.isArray(group) || group.length > 10 ||
          (group.length === 1 && !canFormSoloGroup(definition(group[0]))) ||
          (group.length > 1 && group.some(num => definition(num)?.afv))) throw invalid();
      for (const number of group) {
        if (!Number.isInteger(number) || !allowed.has(number) || !definition(number) ||
            groupLocation.has(number)) throw invalid();
        groupLocation.set(number, index);
      }
    }
    const groupCount = groups.filter(group => group.length > 0).length;
    if (!groupCount || (!scenario.victoryPresets &&
        (groupCount < 2 || groups.slice(0, groupCount).some(group => !group.length)))) throw invalid();
    if (scenario.victoryPresets && groupLocation.size !== allowed.size) {
      throw new Error(tr('部隊表のカードをすべて配置してください。', 'Deploy every card in the scenario roster.'));
    }
    const pillbox = role === 'defender' && (scenario.id === 'C' || scenario.defenderPillbox ||
      scenario.initialTerrain?.defender?.some(item => item.groupName === 'B' && item.type === 'PILLBOX') ||
      scenario.victoryPresets?.some(id => id === 'C' || id === 'O'));
    if (pillbox && (groups[1].length < 2 || groups[1].length > 3 || !groups[0].length ||
        groups[1].some(num => definition(num).afv || definition(num).infantryGun ||
          pillboxForbiddenWeapon(definition(num).weaponCat)))) {
      throw new Error(tr('トーチカを守る兵士2〜3枚をBグループに配置してください。',
        'Place two to three pillbox defenders in Group B.'));
    }
    if (scenario.defenderInitialBuildings && role === 'defender' &&
        groupCount !== scenario.defenderInitialBuildings) throw invalid();
    if (scenario.parachuteDrop && role === 'attacker' &&
        (groupCount !== 4 || groups.some(group => group.length > 4))) throw invalid();
    const partisanError = partisanStartingForcesError(scenario, faction, [...groupLocation.keys()]);
    if (partisanError) throw new Error(partisanError);

    if (crewPairs.length > groupLocation.size) throw invalid();
    const crew = new Set();
    for (const pair of crewPairs) {
      if (!Array.isArray(pair) || pair.length !== 3) throw invalid();
      const [index, owner, assistant] = pair;
      if (owner === assistant || !Number.isInteger(index) || groupLocation.get(owner) !== index ||
          groupLocation.get(assistant) !== index || !isCrewWeaponSoldier(definition(owner)) ||
          isCrewWeaponSoldier(definition(assistant)) || canFormSoloGroup(definition(assistant)) ||
          Math.abs(groups[index].indexOf(owner) - groups[index].indexOf(assistant)) !== 1 ||
          crew.has(owner) || crew.has(assistant)) {
        throw new Error(tr('クルーは同じグループの隣り合う兵士に指定してください。',
          'Assign crew members to adjacent cards within the same group.'));
      }
      crew.add(owner);
      crew.add(assistant);
    }

    const equipmentKinds = scenario.secondaryEquipment?.[faction] || [];
    if (equipment.length !== equipmentKinds.length || demoHolders.length > 1) throw invalid();
    const slots = new Set();
    const carriers = new Set();
    for (const pair of equipment) {
      if (!Array.isArray(pair) || pair.length !== 2) throw invalid();
      const [slot, number] = pair;
      if (!Number.isInteger(slot) || slot < 0 || slot >= equipmentKinds.length ||
          !groupLocation.has(number) || (pillbox && groupLocation.get(number) === 1) ||
          !secondaryWeaponEligible({ num: number }, faction) || slots.has(slot) || carriers.has(number)) throw invalid();
      slots.add(slot);
      carriers.add(number);
    }
    for (const pair of demoHolders) {
      if (!Array.isArray(pair) || pair.length !== 2) throw invalid();
      const [index, number] = pair;
      if (!window.SCENARIO_HELPERS.hasDemo(scenario, faction, role) || !Number.isInteger(index) ||
          groupLocation.get(number) !== index || (pillbox && index === 1) || carriers.has(number) ||
          reservedSecondaryWeapon(scenario, faction, number) ||
          !secondaryWeaponEligible({ num: number }, faction)) throw invalid();
    }
    return formation;
  }

  function collectFormation(config, seat) {
    const { faction, groups, crewPairs, demoHolders, equipmentAssignments } = setupState;
    const reason = setupGroupCountError() || setupEquipmentError();
    if (reason) throw new Error(reason);
    const formation = {
      faction,
      groups: groups.map(group => [...group]),
      crewPairs: Object.entries(crewPairs).map(([owner, assistant]) => {
        const [index, number] = owner.split(':').map(Number);
        return [index, number, Number(assistant.split(':')[1])];
      }),
      demoHolders: [...demoHolders].map(entry => entry.split(':').map(Number)),
      equipment: [...equipmentAssignments],
      troopType: document.getElementById('troop-type-pick').value || 'regular',
      britishUnitType: faction === 'uk' ? britishUnitType(document.getElementById('british-unit-type').value) : 'line',
      panzerfaustCount: faction === 'ger' && setupState.scenario.allowSecondPanzerfaust &&
        document.getElementById('setup-panzerfaust-count').value === '2' ? 2 : 1,
    };
    return validateFormation(config, seat, formation);
  }

  function prepareFormation(config, seat) {
    const match = resolve(config, seat);
    const { scenario, opponent, firstSide } = match;
    setupState.fromCampaign = false;
    setupState.aiFactionOverride = opponent;
    document.getElementById('scenario-pick').value = config.scenarioId;
    document.getElementById('first-player-pick').value = firstSide;
    document.getElementById('time-of-day-pick').value = scenario.timeOfDay;
    return match;
  }

  function openFormation(config, seat) {
    const match = prepareFormation(config, seat);
    generation++;
    pending = false;
    if (modal?.open) modal.close();
    openSetupScreen(match.faction, match.scenario);
    if (match.faction !== 'ger') document.getElementById('setup-panzerfaust').hidden = true;
    document.getElementById('setup-start').textContent = tr('編成を確定', 'Confirm formation');
    if (!document.getElementById('uf-online-setup-status')) {
      const status = element('p');
      status.id = 'uf-online-setup-status';
      status.className = 'uf-online-status';
      status.setAttribute('role', 'status');
      status.hidden = true;
      document.getElementById('setup-title').after(status);
    }
    return match;
  }

  function restoreFormation(config, seat, formation) {
    validateFormation(config, seat, formation);
    const match = prepareFormation(config, seat);
    const { faction } = match;
    const scenario = withEquipmentOptions(match.scenario, formation);
    setupState.faction = faction;
    setupState.role = match.role;
    setupState.scenario = scenario;
    setupState.secondSegment = false;
    setupState.returnToEditor = false;
    setupState.groups = formation.groups.map(group => [...group]);
    const assigned = new Set(formation.groups.flat());
    setupState.pool = window.SCENARIO_HELPERS.getSoldierNumbers(scenario, faction, match.role)
      .filter(num => !assigned.has(num));
    setupState.crewPairs = Object.fromEntries(formation.crewPairs.map(([i, gun, assistant]) =>
      [i + ':' + gun, i + ':' + assistant]));
    setupState.demoHolders = new Set(formation.demoHolders.map(pair => pair.join(':')));
    setupState.equipmentAssignments = new Map(formation.equipment);
    document.getElementById('troop-type-pick').value = formation.troopType;
    document.getElementById('british-unit-type').value = formation.britishUnitType;
    document.getElementById('setup-panzerfaust-count').value = String(formation.panzerfaustCount);
    return { ...match, scenario };
  }

  function buildGroups(formation) {
    const { faction, groups, crewPairs, demoHolders } = formation;
    const demo = new Set(demoHolders.map(pair => pair.join(':')));
    return groups.flatMap((group, i) => group.length ? [{
      name: letters[i],
      cards: group.map(num => {
        const card = makeCardWithMeta(faction, num);
        if (demo.has(i + ':' + num)) card.demoCharge = true;
        return card;
      }),
      crewPairs: Object.fromEntries(crewPairs.filter(([index]) => index === i)
        .map(([, gun, assistant]) => [gun, assistant])),
      distance: 0,
      terrain: [],
      actions: [],
      _faction: faction,
    }] : []).map((group, i) => ({ ...group, name: letters[i] }));
  }

  function setupLabel(text, control) {
    const label = element('label');
    label.append(element('span', text), control);
    return label;
  }

  function choice(entries, value) {
    const select = element('select');
    for (const [key, label] of entries) select.add(new Option(label, key));
    if (value !== undefined) select.value = value;
    return select;
  }

  function button(text, fn) {
    const node = element('button', text);
    node.type = 'button';
    node.addEventListener('click', fn);
    return node;
  }

  function codeArea(label, output = false) {
    const area = element('textarea');
    area.setAttribute('aria-label', label);
    area.rows = 3;
    area.spellcheck = false;
    area.autocapitalize = 'off';
    area.readOnly = output;
    return area;
  }

  function country(faction) {
    return FACTIONS[faction].flag + ' ' + langTranslate(FACTIONS[faction].name);
  }

  function copyButton(area) {
    return button(tr('コピー', 'Copy'), async () => {
      area.select();
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(area.value);
          setStatus(tr('コピーしました。', 'Copied.'));
          return;
        } catch (_) { /* Keep the text selected for keyboard copy. */ }
      }
      setStatus(tr('選択された文字をコピーしてください。', 'Copy the selected text.'));
    });
  }

  function setStatus(text) {
    if (controls) controls.status.textContent = text || '';
    const notice = document.getElementById('uf-online-setup-status');
    if (notice) {
      notice.textContent = text || '';
      notice.hidden = !text;
    }
  }

  function cancel() {
    generation++;
    pending = false;
    api?.leaveRoom?.();
    if (modal.open) modal.close();
  }

  async function submit(fn, buttons, complete) {
    if (pending) return;
    pending = true;
    const run = ++generation;
    buttons.forEach(node => { node.disabled = true; });
    setStatus(tr('接続情報を準備しています…', 'Preparing the connection…'));
    try {
      if (!api) throw new Error(tr('対戦機能を読み込めませんでした。', 'Online play could not be loaded.'));
      const result = await fn();
      if (run === generation) complete(result);
    } catch (error) {
      if (run === generation) setStatus(error?.message ||
        tr('対戦相手に接続できませんでした。', 'Could not connect to the other player.'));
    } finally {
      buttons.forEach(node => { node.disabled = false; });
      if (run === generation) pending = false;
    }
  }

  function mount() {
    if (modal) return;
    modal = element('dialog');
    modal.id = 'uf-online-lobby';
    modal.className = 'uf-online-lobby';
    modal.setAttribute('aria-labelledby', 'uf-online-title');
    modal.addEventListener('cancel', event => {
      event.preventDefault();
      if (sharedRoom) modal.close();
      else cancel();
    });
    document.body.append(modal);
    renderLobby();
  }

  function renderLobby() {
    const heading = element('h2', tr('オンライン対戦', 'Online play'));
    heading.id = 'uf-online-title';
    const header = element('header');
    header.append(heading, button(tr('閉じる', 'Close'), () => {
      if (sharedRoom) modal.close();
      else cancel();
    }));
    const help = element('a', tr('オンライン対戦の説明', 'Online play guide'));
    help.className = 'uf-manual-link';
    help.href = 'manual/online.html';
    help.target = '_blank';
    help.rel = 'noopener';
    const local = location.protocol === 'file:';
    const inviteLabel = local ? tr('招待コード', 'Invitation code') : tr('招待リンク', 'Invitation link');
    const receivedInviteLabel = local ? tr('受け取った招待コード', 'Invitation code you received') :
      tr('受け取った招待リンク', 'Invitation link you received');
    const localJoin = local ? element('p', tr(
      '双方で同じ版を開き、招待を受けた人は「受け取った招待コード」欄にコードを貼り付けます。',
      'Both players open the same version. The invited player pastes the invitation code below.'
    )) : null;
    const status = element('p');
    status.className = 'uf-online-status';
    status.setAttribute('role', 'status');
    const gamePicker = document.getElementById('scenario-pick');
    const scenarioOptions = Array.from(gamePicker.options).flatMap(option => {
      const base = window.SCENARIOS[option.value];
      return base && !base.twoSegments && !base.randomDefenderReinforcements
        ? [[option.value, option.textContent]] : [];
    });
    const scenario = choice(scenarioOptions, gamePicker.value);
    if (!scenario.value && scenario.options.length) scenario.selectedIndex = 0;
    const matchup = element('select');
    const hostSide = choice([['attacker', tr('攻撃側', 'Attacker')], ['defender', tr('守備側', 'Defender')]],
      document.getElementById('uf-lobby-player-side').value);
    const timeOfDay = choice([['day', tr('昼', 'Day')], ['night', tr('夜', 'Night')]],
      document.getElementById('time-of-day-pick').value);

    const updateMatchups = () => {
      const selected = matchup.value || document.querySelector('input[name="uf-lobby-matchup"]:checked')?.value;
      const entries = [];
      for (const attacker of Object.keys(FACTIONS)) {
        for (const defender of Object.keys(FACTIONS)) {
          if (!supportedScenario(scenario.value, attacker, defender)) continue;
          entries.push(new Option(country(attacker) + ' → ' + country(defender), attacker + '-' + defender));
        }
      }
      matchup.replaceChildren(...entries);
      if (entries.some(entry => entry.value === selected)) matchup.value = selected;
      const [attack, defend] = matchup.value.split('-');
      const rules = supportedScenario(scenario.value, attack, defend);
      timeOfDay.disabled = Boolean(rules?.timeOfDay);
      if (rules?.timeOfDay) timeOfDay.value = rules.timeOfDay;
    };
    scenario.addEventListener('change', updateMatchups);
    matchup.addEventListener('change', updateMatchups);

    const host = element('section');
    host.append(element('h3', tr('対戦を作る', 'Host a match')));
    const hostOptions = element('div');
    hostOptions.className = 'uf-online-options';
    hostOptions.append(
      setupLabel(tr('シナリオ', 'Scenario'), scenario),
      setupLabel(tr('攻撃 → 守備', 'Attack → Defense'), matchup),
      setupLabel(tr('自軍', 'Your side'), hostSide),
      setupLabel(tr('時間帯', 'Time of day'), timeOfDay),
    );
    if (sharedRoom) {
      // 共通ロビーの部屋：募集者は決める、参加者は提案する。どちらも「自軍」を選べる
      const suggest = sharedRoom.mode === 'suggest';
      heading.textContent = suggest
        ? tri('シナリオを提案', 'Suggest a scenario', 'Suggerisci uno scenario')
        : tri('シナリオと陣営を決める', 'Choose the scenario and sides', 'Scegli lo scenario e i lati');
      host.querySelector('h3').textContent = suggest
        ? tri('募集者に提案する内容', 'Your suggestion to the host', 'Il tuo suggerimento a chi ha creato la stanza')
        : tri('対戦の設定', 'Match settings', 'Impostazioni della partita');
      hostSide.value = sharedRoom.hostSide;
      hostSide.disabled = sharedRoom.canChangeSide === false;
      const initial = sharedRoom.initial;
      if (initial && Array.from(scenario.options).some(option => option.value === initial.scenarioId)) {
        scenario.value = initial.scenarioId;
      }
      const start = button(suggest
        ? tri('この内容を提案する', 'Send this suggestion', 'Invia questo suggerimento')
        : tri('この設定で対戦を準備', 'Prepare match with these settings', 'Prepara la partita con queste impostazioni'), () => {
        const [attacker, defender] = matchup.value.split('-');
        // config.hostSide はいつも募集者から見た陣営。参加者の画面の「自軍」はその反対
        const mine = hostSide.value;
        const config = { scenarioId: scenario.value, attacker, defender, timeOfDay: timeOfDay.value,
          hostSide: suggest ? (mine === 'attacker' ? 'defender' : 'attacker') : mine };
        submit(() => {
          resolve(config, 'host');
          return sharedRoom.start(config);
        }, [start], () => {
          if (modal.open) modal.close();
        });
      });
      // 先に決めずに募集し、相手が来てから決めることもできる（部屋の「シナリオを選ぶ」でいつでも開き直せる）
      const later = button(sharedRoom.waiting && !suggest
        ? tri('相手が来てから決める', 'Decide after an opponent joins', 'Decidi quando arriva un avversario')
        : tri('やめる', 'Cancel', 'Annulla'), () => {
        if (modal.open) modal.close();
      });
      const note = element('p', suggest
        ? tri('決めるのは募集者です。提案は募集者の画面に出て、募集者がボタン一つで採用できます。',
          'The host decides. Your suggestion appears on the host’s screen, and the host can accept it with one button.',
          'Decide chi ha creato la stanza. Il tuo suggerimento appare sul suo schermo e può accettarlo con un pulsante.')
        : sharedRoom.waiting
          ? tri('ここで決めると、ロビーの募集一覧にシナリオと陣営が出ます。', 'If you decide now, the lobby list shows the scenario and sides.',
            'Se decidi ora, l’elenco della lobby mostra lo scenario e i lati.')
          : tri('「自軍」を変えると、相手と陣営が入れ替わります。', 'Changing “Your side” swaps sides with your opponent.',
            'Se cambi il tuo lato, scambi i lati con l’avversario.'));
      note.className = 'uf-online-status';
      host.append(hostOptions, note, start, later);
      modal.replaceChildren(header, help, host, status);
      controls = { status };
      updateMatchups();
      if (initial) {
        const wanted = initial.attacker + '-' + initial.defender;
        if (Array.from(matchup.options).some(option => option.value === wanted)) {
          matchup.value = wanted;
          updateMatchups();
        }
        if (!timeOfDay.disabled && times.includes(initial.timeOfDay)) timeOfDay.value = initial.timeOfDay;
      }
      return;
    }
    const inviteResult = element('div');
    inviteResult.hidden = true;
    const inviteLink = codeArea(inviteLabel, true);
    const reply = codeArea(tr('相手から受け取った返答コード', 'Answer code received from the other player'));
    const makeInvite = button(tr(inviteLabel + 'を作成', 'Create invitation'), () => {
      const [attacker, defender] = matchup.value.split('-');
      const config = { scenarioId: scenario.value, attacker, defender,
        hostSide: hostSide.value, timeOfDay: timeOfDay.value };
      submit(() => {
        resolve(config, 'host');
        return api.createRoom(config);
      }, [makeInvite, join], data => {
        inviteLink.value = data.invite;
        inviteResult.hidden = false;
        reply.value = '';
        setStatus(tr(inviteLabel + 'を相手に送り、返答コードを受け取ってください。',
          'Send the invitation to the other player and ask for their answer code.'));
      });
    });
    const connect = button(tr('相手の返答で接続', 'Connect with answer'), () => {
      if (!reply.value.trim()) {
        setStatus(tr('相手の返答コードを貼り付けてください。', 'Paste the other player’s answer code.'));
        return;
      }
      submit(() => api.acceptAnswer(reply.value.trim()), [connect, makeInvite, join], () =>
        setStatus(tr('対戦相手の接続を待っています…', 'Waiting for the other player…')));
    });
    inviteResult.append(
      setupLabel(inviteLabel, inviteLink), copyButton(inviteLink),
      setupLabel(tr('相手から受け取った返答コード', 'Answer code from the other player'), reply), connect);
    host.append(hostOptions, makeInvite, inviteResult);

    const guest = element('section');
    guest.append(element('h3', tr('対戦に参加する', 'Join a match')));
    const invite = codeArea(receivedInviteLabel);
    const guestResult = element('div');
    guestResult.hidden = true;
    const answer = codeArea(tr('相手へ送る返答コード', 'Answer code to send back'), true);
    const join = button(tr('返答コードを作成', 'Create answer code'), () => {
      if (!invite.value.trim()) {
        setStatus(tr(inviteLabel + 'を貼り付けてください。', 'Paste the invitation.'));
        return;
      }
      submit(() => api.joinRoom(invite.value.trim()), [join, makeInvite], data => {
        answer.value = data.answer;
        guestResult.hidden = false;
        setStatus(tr('返答コードを招待した相手に送ってください。',
          'Send this answer code back to the player who invited you.'));
      });
    });
    guestResult.append(setupLabel(tr('相手へ送る返答コード', 'Answer code to send back'), answer), copyButton(answer));
    guest.append(setupLabel(receivedInviteLabel, invite), join, guestResult);
    modal.replaceChildren(header, help, ...(localJoin ? [localJoin] : []), host, guest, status);
    controls = { status, invite };
    updateMatchups();
  }

  function open() {
    mount();
    if (modal.open) return;
    renderLobby();
    if (new URLSearchParams(location.hash.slice(1)).has('uf-online')) controls.invite.value = location.href;
    modal.showModal();
  }

  function openShared(options) {
    sharedRoom = options;
    open();
  }

  return { bind, mount, open, openShared, setStatus, resolve, openFormation, collectFormation, validateFormation,
    restoreFormation, withEquipmentOptions, buildGroups };
})();
