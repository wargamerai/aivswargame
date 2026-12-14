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

  // 撃たれる側が隠蔽を決める前に見る、攻撃の強さ（数字と短い名前だけを送り、文は受け取った側の言語で作る）
  function attackSummary(attack) {
    if (!attack || typeof attack !== 'object') return undefined;
    const num = value => Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0;
    const name = value => typeof value === 'string' ? value.slice(0, 80) : '';
    if (attack.kind === 'hit') {
      return { kind: 'hit', from: name(attack.from), to: name(attack.to), weapon: name(attack.weapon),
        low: num(attack.low), high: num(attack.high), blackOnly: attack.blackOnly === true };
    }
    const mods = {};
    for (const key of ['halved', 'moving', 'night', 'pillbox', 'atk', 'def', 'jungle', 'armor', 'commander']) {
      if (num(attack[key])) mods[key] = num(attack[key]);
    }
    return { kind: 'fire', from: name(attack.from), to: name(attack.to), weapon: name(attack.weapon),
      raw: num(attack.raw), total: num(attack.total), flank: attack.flank === true, ...mods };
  }

  function format(ja, en, ...values) {
    return localize(ja, en).replace(/\{(\d)\}/g, (_, i) => values[i]);
  }
  const signed = n => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');

  /** 隠蔽の確認に出す攻撃の内容（受け取った側の言語） */
  function attackLines(attack) {
    if (!attack || typeof attack !== 'object') return null;
    const text = value => typeof value === 'string' ? value.slice(0, 80) : '';
    const num = value => Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0;
    const lines = [];
    const from = text(attack.from), to = text(attack.to);
    if (from && to) lines.push(format('敵の GROUP {0} が あなたの GROUP {1} を攻撃します', 'Enemy GROUP {0} is attacking your GROUP {1}', from, to));
    if (text(attack.weapon)) lines.push(text(attack.weapon));
    let total, note;
    if (attack.kind === 'hit') {
      const low = num(attack.low), high = Math.min(6, num(attack.high));
      const range = low > high ? '—' : low === high ? String(low) : `${low}–${high}`;
      total = format('命中 {0}（隠蔽前）', 'To Hit {0} (before Concealment)', range) +
        (attack.blackOnly === true ? ' ' + localize('黒のみ', 'black only') : '');
      note = localize('隠蔽カードを使うと、その数字だけ命中しにくくなります', 'A Concealment card narrows the To Hit number by its value');
    } else {
      lines.push(format('射撃カードの射撃力 {0}', 'Fire card strength {0}', num(attack.raw)));
      const labels = {
        halved: ['移動・夜間・トーチカによる半減', 'Halved (moving, night or pillbox)'],
        moving: ['移動射撃の半減', 'Moving fire halved'], night: ['夜間の半減', 'Night halved'],
        pillbox: ['トーチカとの射撃の半減', 'Pillbox fire halved'], atk: ['攻撃側の地形', 'Attacker terrain'],
        def: ['あなたの地形', 'Your terrain'], jungle: ['ジャングル', 'Jungle'],
        armor: ['隣の戦車の援護', 'Adjacent armor support'], commander: ['車長の損失', 'Commander lost'],
      };
      for (const key of Object.keys(labels)) {
        const value = num(attack[key]);
        if (value) lines.push(localize(...labels[key]) + ' ' + signed(value));
      }
      if (attack.flank === true) lines.push(localize('側面射撃（火力は兵士側で2倍済み）', 'Flank fire (soldier firepower already doubled)'));
      total = format('隠蔽前の火力 {0}', 'Strength before Concealment {0}', num(attack.total));
      note = localize('隠蔽カードを使うと、その数字だけ火力が下がります', 'A Concealment card lowers the attack strength by its number');
    }
    return { lines, total, note };
  }

  async function concealment(group, { forOrdnance = false, title, kind = 'fire-conceal', attack } = {}) {
    if (!canUseConcealment(group, forOrdnance)) return [];
    const choices = findConcealedIndices(state.aiHand, 'ai').map(index => {
      const card = state.aiHand[index];
      const face = handActionFace(card, 'CONCEALED', 'ai');
      return { value: index, terrainIndex: card.terrainIndex, label: face?.modifier || card.id };
    });
    const selected = await choose(kind, group, choices, { title, attack: attackSummary(attack) });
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
      const attack = (kind === 'fire-conceal' || kind === 'cc-conceal') ? attackLines(data.attack) : null;
      if (attack) {
        const box = document.createElement('div');
        box.className = 'uf-online-reaction-attack';
        box.style.cssText = 'margin:0 0 10px;padding:8px 12px;background:#211e18;color:#fff5db;border:1px solid #80664a;border-radius:5px;';
        for (const line of attack.lines) {
          const row = document.createElement('div');
          row.textContent = line;
          box.append(row);
        }
        const total = document.createElement('strong');
        total.style.cssText = 'display:block;color:#ffe08e;font-size:20px;margin-top:5px;padding-top:4px;border-top:1px solid #80664a;';
        total.textContent = attack.total;
        box.append(total);
        if (attack.note) {
          const small = document.createElement('small');
          small.textContent = attack.note;
          box.append(small);
        }
        dialog.append(box);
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
    concealment, attackLines, heroRally, defendInfantry, defendVehicle, refuseTerrain, overrunHero, overrunAtmm, takePrisoner, captureWeapon,
    respond, cancelPending,
  };
})();
