(() => {
  'use strict';

  const DYO = UF_BID_DYO;
  const text = (ja, en) => radioText(ja, en);
  const dialog = document.createElement('dialog');
  dialog.id = 'uf-dyo';
  dialog.className = 'uf-dyo';
  dialog.setAttribute('aria-labelledby', 'uf-dyo-title');
  document.body.append(dialog);

  let draft;
  let stage;

  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (className) node.className = className;
    return node;
  }

  function button(label, action, className) {
    const control = element('button', label, className);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function select(label, values, selected, change) {
    const control = document.createElement('select');
    for (const [value, name] of values) control.add(new Option(name, value));
    control.value = selected;
    control.addEventListener('change', () => change(control.value));
    const wrapper = element('label', label);
    wrapper.append(control);
    return wrapper;
  }

  function nation(faction) {
    return FACTIONS[faction].flag + ' ' + langTranslate(FACTIONS[faction].name);
  }

  function cost(faction, force) {
    return DYO.points(faction, force, draft.conditions);
  }

  function displayPoints(amount) {
    return new Intl.NumberFormat(LANG === 'ja' ? 'ja' : 'en', { maximumFractionDigits: 2 }).format(amount) + ' pt';
  }

  function troopOptions(faction) {
    const [second, elite] = BASIC_TROOP_TYPES[faction];
    return [
      ['regular', text('戦列部隊', 'Line troops')],
      ['second', text(second[1], second[2]) + ' (−15%)'],
      ['elite', text(elite[1], elite[2]) + ' (+15%)'],
      ...(faction === 'rus' ? [['partisans', text('パルチザン', 'Partisans') + ' (−5%)']] : []),
    ];
  }

  function summary() {
    const { attacker, defender, year, half, deckCycles, goal } = draft.conditions;
    const header = element('div', '', 'uf-dyo-summary');
    header.append(element('p', text(
      `攻撃 ${nation(attacker)}　／　守備 ${nation(defender)}`,
      `Attack ${nation(attacker)}  /  Defense ${nation(defender)}`
    )));
    header.append(element('p', text(
      `${year}年${half === 1 ? '前半' : '後半'}　／　山札${deckCycles}巡`,
      `${half === 1 ? 'Jan–Jun' : 'Jul–Dec'} ${year}  /  ${deckCycles} decks`
    )));
    header.append(element('p', DYO.label(goal)));
    return header;
  }

  function formatCard(card) {
    return [`#${card.num}`, card.name, langTranslate(card.weaponName || card.weaponCat)]
      .filter(Boolean).join(' ');
  }

  function forceSummary(title, faction, force, amount) {
    const article = element('section', '', 'uf-dyo-bid');
    article.append(element('h3', title), element('strong', displayPoints(amount)), element('p',
      troopOptions(faction).find(([type]) => type === force.troop)[1]));
    const list = element('ul', '', 'uf-dyo-bid-roster');
    const add = (numbers, suffix = '') => numbers.forEach(num => list.append(element('li',
      formatCard(getSoldierDef(faction, num)) + suffix)));
    add(force.initial);
    force.reserves.forEach((wave, index) => add(wave,
      text(`（山札${index + 1}巡後の増援）`, ` (reserve after deck ${index + 1})`)));
    force.equipment.forEach(kind => list.append(element('li', secondaryWeaponLabel(kind, false) +
      (kind === 'radioHolders' ? ' ' + force.radio : ''))));
    if (force.snipers) list.append(element('li', text('狙撃兵', 'Snipers') + ' × ' + force.snipers));
    article.append(list);
    return article;
  }

  function renderForce(body, faction, force, role, onConfirm, extraAction) {
    const conditions = draft.conditions;
    const isDefense = role === 'defender';
    const reserveWaves = force.reserves.slice(0, conditions.deckCycles - 1);
    const slots = [force.initial, ...reserveWaves];
    const slotLabels = [text('初期', 'Start'), ...reserveWaves.map((_, i) => text(
      `増援${i + 1}`, `Res ${i + 1}`
    ))];
    const rosterUI = element('div', '', 'uf-dyo-roster');
    const summary = element('output', '', 'uf-dyo-points');
    const failure = element('p', '', 'uf-dyo-error');
    failure.setAttribute('role', 'status');
    const confirmForce = button('', onConfirm, 'uf-dyo-primary');

    function update(edited = false) {
      if (isDefense && edited) draft.defenseEdited = true;
      const reserves = force.reserves.flat().length;
      summary.textContent = text(
        `初期部隊 ${force.initial.length}枚　増援 ${reserves}枚　合計 ${displayPoints(cost(faction, force))}`,
        `Starting force ${force.initial.length}  ·  Reserves ${reserves}  ·  Total ${displayPoints(cost(faction, force))}`
      );
      failure.textContent = DYO.validateForce(faction, force, conditions, role) || '';
      confirmForce.disabled = Boolean(failure.textContent);
      confirmForce.textContent = isDefense
        ? draft.defenseEdited ? text('この守備隊を確定', 'Confirm this defense')
          : text('AI案で守備隊を確定', 'Confirm AI defense')
        : text('入札を確定して公開', 'Submit and reveal bids');
    }

    for (const card of DYO.pickableCards(faction, conditions)) {
      const row = element('div', '', 'uf-dyo-card');
      const image = element('img');
      image.alt = '';
      image.src = soldierFrontImage(faction, card.num, card);
      image.loading = 'lazy';

      const cardName = formatCard(card);
      const enlarge = button('', event => {
        if (event.shiftKey || event.detail === 0) window.UF_SCENARIO_EDITOR.openCardZoom(image.src, cardName);
      }, 'uf-dyo-card-zoom');
      enlarge.title = text('Shift＋クリックで拡大', 'Shift-click to enlarge');
      enlarge.setAttribute('aria-label', text(cardName + 'を拡大', 'Enlarge ' + cardName));
      enlarge.append(image);
      const choices = element('div', '', 'uf-dyo-slots');
      choices.setAttribute('role', 'group');
      choices.setAttribute('aria-label', cardName);
      const checks = slots.map((numbers, index) => {
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = numbers.includes(card.num);
        check.dataset.dyoCard = String(card.num);
        check.dataset.dyoSlot = String(index);
        check.setAttribute('aria-label', cardName + ' ' + slotLabels[index]);
        const choice = element('label');
        choice.append(check, slotLabels[index]);
        choices.append(choice);
        return check;
      });
      checks.forEach((check, index) => check.addEventListener('change', () => {
        for (const numbers of slots) {
          const assigned = numbers.indexOf(card.num);
          if (assigned !== -1) numbers.splice(assigned, 1);
        }
        if (check.checked) {
          slots[index].push(card.num);
          checks.forEach(other => { if (other !== check) other.checked = false; });
        }
        update(true);
      }));

      const info = element('div', '', 'uf-dyo-card-info');
      info.append(element('div', `${cardName} · ${card.pt} pt`, 'uf-dyo-card-name'), choices);
      row.append(enlarge, info);
      rosterUI.append(row);
    }

    const extras = element('div', '', 'uf-dyo-extras');
    extras.append(select(text('兵種', 'Troop quality'), troopOptions(faction), force.troop, value => {
      force.troop = value;
      update(true);
    }));
    const prices = DYO.weaponPrices(faction, conditions);
    for (const [kind, price] of Object.entries(prices)) {
      const name = secondaryWeaponLabel(kind, false);
      if (kind === 'radioHolders') {
        const levels = [['', text('なし', 'None')], ...[5, 6, 7].map(level =>
          [String(level), `${level} · ${price * (level - 4)} pt`])];
        extras.append(select(name, levels, force.equipment.includes(kind) ? String(force.radio) : '', value => {
          force.equipment = force.equipment.filter(item => item !== kind);
          if (value) force.equipment.push(kind);
          force.radio = Number(value) || 5;
          update(true);
        }));
      } else {
        const cap = kind === 'demo' ? 1 : faction === 'ger' ? 2 : 3;
        const options = Array.from({ length: cap + 1 }, (_, count) =>
          [String(count), `${count} · ${price * count} pt`]);
        extras.append(select(name, options, String(force.equipment.filter(item => item === kind).length), value => {
          force.equipment = force.equipment.filter(item => item !== kind).concat(Array(Number(value)).fill(kind));
          update(true);
        }));
      }
    }
    if (role === 'attacker') {
      extras.append(select(text('狙撃兵', 'Snipers'), [['0', '0 pt'], ['1', '1 · 35 pt'], ['2', '2 · 50 pt']],
        String(force.snipers), value => { force.snipers = Number(value); update(true); }));
    } else {
      extras.append(element('p', text('守備側には狙撃兵1人が付きます。', 'The defending force includes one sniper.')));
    }

    const actions = element('div', '', 'uf-dyo-actions');
    if (extraAction) actions.append(extraAction);
    actions.append(confirmForce);
    body.append(summary, actions, failure, rosterUI, extras);
    update();
  }

  function acceptDefender() {
    draft.aiBid = DYO.recommend(draft.conditions.attacker, draft.conditions, 'attacker', draft.defense);
    stage = 'attack';
    render();
  }

  function revealBid() {
    const faction = draft.conditions.attacker;
    const humanCost = cost(faction, draft.humanBid);
    const aiCost = cost(faction, draft.aiBid);
    draft.result = { ...DYO.settleBid(humanCost, aiCost), humanCost, aiCost };
    stage = 'result';
    render();
  }

  function startMatch() {
    const { conditions, result, defense, humanBid, aiBid } = draft;
    const { humanAttacks, humanCost, aiCost } = result;
    const scenario = DYO.makeScenario(conditions, defense, humanAttacks ? humanBid : aiBid,
      { humanCost, aiCost });
    setupState.fromCampaign = false;
    setupState.aiFactionOverride = humanAttacks ? conditions.defender : conditions.attacker;
    document.getElementById('first-player-pick').value = humanAttacks ? 'player' : 'ai';
    dialog.close();
    openSetupScreen(humanAttacks ? conditions.attacker : conditions.defender, scenario);
  }

  function render() {
    const heading = element('h2', DYO.title());
    heading.id = 'uf-dyo-title';
    const close = button(text('閉じる', 'Close'), () => dialog.close());
    const header = element('header');
    header.append(heading, close);
    const body = element('main');
    body.append(summary());
    const { attacker, defender, goal } = draft.conditions;

    if (stage === 'defense') {
      body.append(element('h3', text('守備隊を決める', 'Agree on the defending force')),
        element('p', text('AIが組んだ守備隊です。カードはチェックで変更できます。',
          'The AI built this defense. Use the checkboxes to make changes.')));
      const conditions = element('div', '', 'uf-dyo-actions');
      conditions.append(
        select(text('勝利条件', 'Victory condition'),
          Array.from({ length: 8 }, (_, index) => [String(index + 1), `${index + 1}. ${DYO.label(index + 1)}`]),
          String(goal), value => {
            draft.conditions.goal = Number(value);
            if (!draft.defenseEdited) draft.defense = DYO.recommend(defender, draft.conditions, 'defender');
            render();
          }),
        button(text('条件を引き直す', 'Redraw conditions'), reset),
        button(text('AIに守備を編成させる', 'Auto-build defense'), () => {
          draft.defense = DYO.recommend(defender, draft.conditions, 'defender');
          draft.defenseEdited = false;
          render();
        })
      );
      body.append(conditions);
      renderForce(body, defender, draft.defense, 'defender', acceptDefender);
    } else if (stage === 'attack') {
      body.append(element('h3', text('攻撃隊を組んで入札', 'Build an attack force and bid')),
        element('p', text('相手AIは攻撃隊を自動で編成し、入札済みです。ここでは自分の攻撃隊を選びます。',
          'The opposing AI has already built its attack force and sealed its bid. Choose your own attack force.')));
      const review = element('details');
      review.append(element('summary', text('確定した守備隊を確認', 'Review agreed defense')),
        forceSummary(nation(defender), defender, draft.defense, cost(defender, draft.defense)));
      body.append(review);
      renderForce(body, attacker, draft.humanBid, 'attacker', revealBid,
        button(text('自分の攻撃隊を自動編成', 'Auto-build my attack force'), () => {
          draft.humanBid = DYO.recommend(attacker, draft.conditions, 'attacker', draft.defense);
          render();
        }));
    } else {
      const { result } = draft;
      body.append(element('h3', result.humanAttacks
        ? text('あなたが攻撃側・先攻', 'You attack and play first')
        : text('AIが攻撃側・先攻', 'The AI attacks and plays first')));
      if (result.draws) {
        const [human, ai] = result.draws;
        const show = card => text(card.rncColor, card.rncColor === '赤' ? 'red ' : 'black ') + card.range;
        body.append(element('p', text(`同額のためRNCで決定。あなた ${show(human)} ／ AI ${show(ai)}`,
          `Tie resolved by RNC. You ${show(human)}  /  AI ${show(ai)}`)));
      }
      const bids = element('div', '', 'uf-dyo-bids');
      bids.append(forceSummary(text('あなたの入札', 'Your bid'), attacker, draft.humanBid, result.humanCost),
        forceSummary(text('AIの入札', 'AI bid'), attacker, draft.aiBid, result.aiCost));
      body.append(bids);
      const actions = element('div', '', 'uf-dyo-actions');
      actions.append(button(text('対局の編成へ', 'Set up the game'), startMatch, 'uf-dyo-primary'));
      body.append(actions);
    }
    dialog.replaceChildren(header, body);
    dialog.scrollTop = 0;
  }

  function reset() {
    const conditions = DYO.drawConditions();
    draft = {
      conditions,
      defense: DYO.recommend(conditions.defender, conditions, 'defender'),
      defenseEdited: false,
      humanBid: DYO.emptyForce(),
    };
    stage = 'defense';
    render();
  }

  function open() {
    if (dialog.open) return;
    if (!TERRAIN_CARDS.length) {
      alert(text('カードデータを読み込んでいます。少し待ってもう一度開いてください。',
        'Card data is still loading. Try again in a moment.'));
      return;
    }
    reset();
    dialog.showModal();
  }

  window.UF_OPEN_BID_DYO = open;
  window.UF_RESUME_BID_DYO = () => {
    if (!draft?.result) return false;
    if (!dialog.open) dialog.showModal();
    return true;
  };
})();
