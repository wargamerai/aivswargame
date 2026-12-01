// Online reactions use the owner's UI while the active engine remains the only writer.
(() => {
  'use strict';

  const names = {
    'fire-conceal': ['隠蔽', 'Concealment'],
    'hero-rally': ['ヒーローで回復', 'Rally with a Hero'],
    'hero-transfer': ['ヒーローで移送を続ける', 'Continue transfer with a Hero'],
    'hero-infiltration': ['ヒーローで潜入を続ける', 'Continue infiltration with a Hero'],
    'hero-vehicle': ['ヒーローで車両のピン・閉鎖を防ぐ', 'Prevent vehicle pinning or buttoning with a Hero'],
    'hero-wound': ['ヒーローで再負傷による戦死を防ぐ', 'Prevent death from a repeat wound with a Hero'],
    'terrain-refuse': ['地形の受け入れ・拒否', 'Accept or refuse terrain'],
    'overrun-hero': ['オーバーランでヒーローを使用', 'Use a Hero against the overrun'],
    'overrun-atmm': ['対戦車磁気地雷で反撃', 'Counterattack with an ATMM'],
    'cc-conceal': ['白兵戦の隠蔽', 'Close combat concealment'],
    'cc-prisoner': ['白兵戦で捕虜を取る', 'Take a prisoner in close combat'],
    'cc-weapon': ['白兵戦で兵器を捕獲', 'Capture a weapon in close combat'],
  };

  function localize(ja, en) {
    return typeof radioText === 'function' ? radioText(ja, en) : ja;
  }

  function takeRemoteHero() {
    const index = state.aiHand.findIndex(card => card?.terrain?.type === 'HERO');
    if (index < 0) return null;
    const [card] = state.aiHand.splice(index, 1);
    pushTerrainToDiscard(card);
    state.aiHandCount = state.aiHand.length;
    return card;
  }

  async function choose(kind, group, options, details = {}) {
    if (!window.UF_ONLINE?.active || !options.length) return null;
    const response = await window.UF_ONLINE.requestReaction(kind, { group: group?.name, options, ...details });
    return Number.isInteger(response) && options.some(option => option.value === response) ? response : null;
  }

  async function concealment(group, { forOrdnance = false, title, kind = 'fire-conceal' } = {}) {
    if (!canUseConcealment(group, forOrdnance)) return [];
    const choices = findConcealedIndices(state.aiHand, 'ai').map(index => {
      const card = state.aiHand[index];
      const face = handActionFace(card, 'CONCEALED', 'ai');
      return { value: index, terrainIndex: card.terrainIndex, label: face?.modifier || card.id };
    });
    const selected = await choose(kind, group, choices, { title });
    if (selected === null) return [];
    const card = state.aiHand[selected];
    if (!useHandActionFace(card, handActionFace(card, 'CONCEALED', 'ai'))) return [];
    state.aiHand.splice(selected, 1);
    pushTerrainToDiscard(card);
    state.aiHandCount = state.aiHand.length;
    renderHands();
    return [card];
  }

  function targetName(card) {
    const rules = window.INFANTRY_RULES;
    return rules.lookupSoldier(card, getFactionKey(state.ai))?.name || card.id || '';
  }

  async function heroRally(group, targets = group?.cards || [], title) {
    const rules = window.INFANTRY_RULES;
    if (!rules || !group || group.italianSurrender ||
        !state.aiHand.some(card => card?.terrain?.type === 'HERO')) return;
    const eligible = targets.filter(card => rules.isAlive(card) && rules.isPinned(card));
    const picked = await choose('hero-rally', group,
      eligible.map((card, index) => ({ value: index, label: targetName(card) })), { title });
    const soldier = picked === null ? null : eligible[picked];
    if (!soldier || !rules.isAlive(soldier) || !rules.isPinned(soldier)) return;
    const hero = takeRemoteHero();
    if (!hero) return;
    if (window.AFV?.isAfvCard(soldier)) window.afvRallyCredit(group, hero);
    else if (infantryGunProfile(soldier, 'ai')) rallyInfantryGun(soldier, 1);
    else {
      rules.unpinSoldier(soldier);
      soldier.heroRecovery = true;
    }
    renderField('ai');
    renderHands();
  }

  async function defendInfantry(soldier, result) {
    const group = state.groups.ai.find(candidate => candidate?.cards.includes(soldier));
    if (!group || !state.aiHand.some(card => card?.terrain?.type === 'HERO')) return false;
    let kind;
    if (result === 'WOUND' && window.INFANTRY_RULES.isWoundActive(soldier)) {
      kind = 'hero-wound';
    } else if (result === 'PIN' && (soldier.transfer || soldier.infiltrating) && !infantryGunProfile(soldier, 'ai')) {
      kind = soldier.transfer ? 'hero-transfer' : 'hero-infiltration';
    }
    if (!kind) return false;
    return await choose(kind, group, [
      { value: 1, label: localize('ヒーローを使う', 'Use a Hero') },
    ], { title: targetName(soldier) }) === 1;
  }

  async function defendVehicle(vehicle) {
    const group = state.groups.ai.find(candidate => candidate?.cards.includes(vehicle));
    if (!group || !state.aiHand.some(card => card?.terrain?.type === 'HERO')) return false;
    return await choose('hero-vehicle', group, [
      { value: 1, label: localize('ヒーローを使う', 'Use a Hero') },
    ], { title: window.AFV.defOf(vehicle)?.name || vehicle.id }) === 1;
  }

  async function refuseTerrain(group, card) {
    const choice = await choose('terrain-refuse', group, [
      { value: 1, label: localize('拒否', 'Refuse') },
    ], { terrain: card.terrain?.type, terrainIndex: card.terrainIndex });
    return choice === 1;
  }

  async function overrunHero(group, troops) {
    const rules = window.INFANTRY_RULES;
    if (!state.aiHand.some(card => card?.terrain?.type === 'HERO')) return null;
    const eligible = troops.filter(card => rules.isAlive(card) && !infantryGunProfile(card, 'ai'));
    const picked = await choose('overrun-hero', group,
      eligible.map((card, index) => ({ value: index, label: targetName(card) })));
    const soldier = picked === null ? null : eligible[picked];
    if (!soldier || !rules.isAlive(soldier) || !takeRemoteHero()) return null;
    renderHands();
    return soldier;
  }

  async function overrunAtmm(soldier, pinned) {
    if (pinned && !state.aiHand.some(card => card?.terrain?.type === 'HERO')) return false;
    const action = pinned ? localize('ヒーローで回復して反撃', 'Rally with a Hero and counterattack') :
      localize('反撃', 'Counterattack');
    const yes = await choose('overrun-atmm', null, [{ value: 1, label: action }], { title: targetName(soldier) });
    if (yes !== 1 || (pinned && !takeRemoteHero())) return false;
    if (pinned) renderHands();
    return true;
  }

  async function takePrisoner(group, name) {
    return await choose('cc-prisoner', group, [
      { value: 1, label: localize('捕虜にする（CCV −2）', 'Take prisoner (CCV −2)') },
    ], { title: name }) === 1;
  }

  async function captureWeapon(group, name, options) {
    const choice = await choose('cc-weapon', group,
      options.map((option, index) => ({ value: index, label: option.label })), { title: name });
    return choice === null ? null : options[choice];
  }

  let finishPending = null;

  function respond(kind, data) {
    if (!window.UF_ONLINE?.active || state.phase !== 'play' || state.currentTurn !== 'ai' || finishPending ||
        !Object.hasOwn(names, kind) || !data || !Array.isArray(data.options)) return Promise.resolve(null);
    const options = data.options.filter(option => option && Number.isSafeInteger(option.value) &&
      typeof option.label === 'string').slice(0, 40);
    if (!options.length) return Promise.resolve(null);

    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'uf-online-reaction';
      dialog.style.cssText = 'max-width:min(90vw,620px);max-height:88vh;background:#272822;color:#fff;border:1px solid #897252;border-radius:8px;padding:14px 18px;z-index:10000;';
      const heading = document.createElement('h2');
      heading.style.margin = '0 0 10px';
      heading.textContent = localize(...names[kind]);
      dialog.setAttribute('aria-label', heading.textContent);
      dialog.append(heading);
      const note = document.createElement('p');
      const publicDescription = [data.group ? 'GROUP ' + data.group : '', data.title, data.terrain]
        .filter(value => typeof value === 'string' && value).map(value => value.slice(0, 180)).join(' · ');
      if (publicDescription) {
        note.textContent = publicDescription;
        dialog.append(note);
      }

      const optionsRow = document.createElement('div');
      optionsRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;max-height:50vh;overflow:auto;padding:4px;';
      const chooseValue = value => {
        if (finishPending !== chooseValue) return;
        finishPending = null;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(value);
      };
      finishPending = chooseValue;
      const makeButton = (label, value) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label.slice(0, 120);
        button.style.cssText = 'color:#f5edd7;background:#414237;border:1px solid #82765f;padding:5px 8px;border-radius:4px;cursor:pointer;';
        button.addEventListener('click', () => chooseValue(value), { once: true });
        return button;
      };

      const addCardImage = (parent, index) => {
        if (!Number.isInteger(index) || !TERRAIN_CARDS[index]?.img) return;
        const image = document.createElement('img');
        image.alt = '';
        image.src = TERRAIN_CARDS[index].img;
        image.style.cssText = 'display:block;height:min(100px,20vh);width:auto;margin:5px auto;';
        parent.append(image);
      };

      if (kind === 'terrain-refuse') addCardImage(dialog, data.terrainIndex);
      for (const option of options) {
        const button = makeButton(option.label, option.value);
        addCardImage(button, option.terrainIndex);
        optionsRow.append(button);
      }
      const skip = kind === 'terrain-refuse' ? localize('受け入れる', 'Accept') : localize('使わない', 'Decline');
      optionsRow.append(makeButton(skip, null));
      dialog.append(optionsRow);
      dialog.addEventListener('cancel', event => {
        event.preventDefault();
        chooseValue(null);
      });
      dialog.addEventListener('close', () => chooseValue(null));
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  function cancelPending() {
    finishPending?.(null);
  }

  window.UF_ONLINE_REACTIONS = {
    concealment, heroRally, defendInfantry, defendVehicle, refuseTerrain, overrunHero, overrunAtmm, takePrisoner, captureWeapon,
    respond, cancelPending,
  };
})();
