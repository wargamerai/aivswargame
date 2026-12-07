(() => {
  'use strict';

  const seats = ['allies', 'axis'];
  const tr = (ja, en) => radioText(ja, en);
  const seatName = seat => seat === 'allies' ? tr('攻撃側', 'Attacker') : tr('守備側', 'Defender');
  const outcomes = ['NONE', 'PIN', 'PANIC_KIA', 'PANIC_ROUT', 'KIA', 'WOUND', 'BERSERK',
    'ATK_KIA', 'DEF_KIA', 'BOTH_KIA', 'CAPTURED', 'OTHER'];
  const statuses = { ok: ['健在', 'Ready'], pin: ['ピン', 'Pinned'], kia: ['戦死', 'Killed'],
    rout: ['潰走', 'Routed'], pris: ['捕虜', 'Captured'] };

  const validCard = number => Number.isInteger(number) && number > 0 && number <= 999;
  const terrainId = card => card?._faceDown ? 0 : validCard(card?.terrain?.num) ? card.terrain.num : null;
  const lookupTerrain = number => TERRAIN_CARDS.find(card => card.num === number);

  function publicSide(side) {
    const faction = getFactionKey(state[side]);
    if (!Object.hasOwn(FACTIONS, faction)) return null;
    const rules = window.INFANTRY_RULES;
    const hand = side === 'player' ? state.playerHand : state.aiHand;
    return {
      faction,
      handCount: Array.isArray(hand) ? hand.length : 0,
      groups: state.groups[side].flatMap((group, index) => {
        if (!group) return [];
        const terrain = group.terrain || [];
        const top = terrain.at(-1);
        return [{
          index,
          range: Math.max(0, Math.min(99, Math.trunc(group.distance || 0))),
          moving: !top?._faceDown && top?.terrain?.type === 'MOVEMENT',
          eliminated: Boolean(group.eliminated),
          terrain: terrain.map(terrainId).filter(value => value !== null),
          units: group.cards.flatMap(card => {
            const num = printedSoldierNumber(card.num);
            if (!validCard(num) || !getSoldierDef(faction, num)) return [];
            return [{
              num,
              status: card.captured ? 'pris' : card.killed ? 'kia' : card.routed ? 'rout' : rules.isPinned(card) ? 'pin' : 'ok',
              wounded: Boolean(card.wounded),
              infiltrating: Boolean(card.infiltrating),
            }];
          }),
        }];
      }),
    };
  }

  function identify(text, board) {
    if (!text) return {};
    const candidates = new Map();
    for (const seat of seats) {
      const { faction, groups } = board[seat];
      const flag = FACTIONS[faction].flag;
      const units = groups.flatMap(group => group.units);
      const prefix = flag + ' ';
      const numbered = text.startsWith(prefix) && /^#(\d+)\s/.exec(text.slice(prefix.length));
      if (numbered) {
        const num = printedSoldierNumber(Number(numbered[1]));
        if (units.some(unit => unit.num === num)) return { seat, num };
      }
      for (const unit of units) {
        const def = getSoldierDef(faction, unit.num);
        if (def?.name) {
          const unitId = { seat, num: unit.num };
          if (text.endsWith(flag + ' ' + def.name)) return unitId;
          if (text === def.name) candidates.set(seat + ':' + unit.num, unitId);
        }
      }
    }
    return candidates.size === 1 ? candidates.values().next().value : {};
  }

  function numeric(source, fields) {
    return Object.fromEntries(Object.entries(fields).flatMap(([to, from]) => {
      const value = source[from];
      return Number.isInteger(value) && Math.abs(value) <= 4096 ? [[to, value]] : [];
    }));
  }

  function combatView(result, board) {
    if (!result || !['fire', 'close-combat'].includes(result.type)) return null;
    const close = result.type === 'close-combat';
    return {
      type: result.type,
      cards: (result.cards || []).filter(card => validCard(card.num) && lookupTerrain(card.num)).map(card => card.num),
      rows: result.rows.map(row => {
        const unit = identify(close ? row.atkName : row.name, board);
        const target = identify(close ? row.defName : null, board);
        const outcome = row.captured ? 'CAPTURED' : outcomes.includes(row.result) ? row.result : 'OTHER';
        return {
          outcome,
          ...(unit.seat ? { unitNum: unit.num, unitSeat: unit.seat } : {}),
          ...(target.seat ? { opponentNum: target.num, opponentSeat: target.seat } : {}),
          ...numeric(row, close
            ? { attackerCCV: 'atkCCV', defenderCCV: 'defCCV', attackerRoll: 'atkRnc', defenderRoll: 'defRnc',
              attackerTotal: 'atkTotal', defenderTotal: 'defTotal' }
            : { rnc: 'rnc', firepower: 'finalFP', total: 'sum', morale: 'morale' }),
        };
      }),
    };
  }

  function project(localSeat, activeSeat, result) {
    if (!seats.includes(localSeat) || !['terrainPlacement', 'play', 'gameover'].includes(state.phase)) return null;
    const board = {};
    for (const seat of seats) {
      board[seat] = publicSide(seat === localSeat ? 'player' : 'ai');
      if (!board[seat]) return null;
    }
    return {
      phase: state.phase,
      turn: Math.max(0, Math.min(999, Math.trunc(state.turnCount || 0))),
      activeSeat,
      sides: board,
      combat: combatView(result, board),
    };
  }

  function element(tag, content, name) {
    const node = document.createElement(tag);
    if (content) node.textContent = content;
    if (name) node.className = name;
    return node;
  }

  function image(src, alt) {
    const img = element('img');
    img.src = src;
    img.alt = alt;
    img.loading = 'lazy';
    img.addEventListener('error', () => { img.hidden = true; });
    return img;
  }

  function terrainCard(number) {
    const face = lookupTerrain(number);
    const label = number === 0 ? tr('裏向き地形', 'Face-down terrain') : face?.type || String(number);
    const item = element('li', '', 'uf-observer-card');
    item.append(element('span', label));
    if (face?.img) item.append(image(face.img, label));
    return item;
  }

  function printUnit(faction, number) {
    return faction && getSoldierDef(faction, number)?.name;
  }

  function soldier(faction, unit) {
    const name = printUnit(faction, unit.num) || String(unit.num);
    const card = element('li', '', 'uf-observer-card');
    const mark = statuses[unit.status] || statuses.ok;
    const detail = tr(...mark) + (unit.wounded ? tr('・負傷', ' · Wounded') : '') +
      (unit.infiltrating ? tr('・侵入中', ' · Infiltrating') : '');
    const photo = soldierFrontImage(faction, unit.num);
    card.append(element('strong', name));
    if (photo) card.append(image(photo, name));
    card.append(element('span', detail));
    return card;
  }

  function renderSide(seat, side) {
    const section = element('section', '', 'uf-observer-side');
    const faction = FACTIONS[side.faction];
    section.append(element('h2', seatName(seat) + ' ' + (faction ? faction.flag + ' ' + langTranslate(faction.name) : '')),
      element('p', tr('手札 ', 'Hand ') + side.handCount + tr('枚', ' cards')));
    for (const group of side.groups) {
      const set = element('article', '', 'uf-observer-group');
      let heading = (ALL_GROUP_LETTERS[group.index] || String(group.index)) + ' · ' + tr('距離 ', 'Range ') + group.range;
      if (group.moving) heading += tr(' · 移動中', ' · Moving');
      if (group.eliminated) heading += tr(' · 壊滅', ' · Eliminated');
      set.append(element('h3', heading));
      const cards = element('ul', '', 'uf-observer-cards');
      if (faction) cards.append(...group.units.map(unit => soldier(side.faction, unit)));
      cards.append(...group.terrain.map(terrainCard));
      set.append(cards);
      section.append(set);
    }
    return section;
  }

  function renderCombat(target, result, sidesBySeat) {
    const close = result.type === 'close-combat';
    const label = close ? tr('白兵戦の判定', 'Close combat result') : tr('射撃の判定', 'Fire result');
    const rows = element('ul', '', 'uf-observer-result-rows');
    const closeOutcomes = {
      ATK_KIA: tr('攻撃兵が戦死', 'Attacker killed'), DEF_KIA: tr('防御兵が戦死', 'Defender killed'),
      BOTH_KIA: tr('双方戦死', 'Both killed'), CAPTURED: tr('捕虜', 'Captured'),
    };
    const print = (seat, n) => printUnit(sidesBySeat[seat]?.faction, n) || (n ? String(n) : '');
    for (const row of result.rows) {
      const participants = [print(row.unitSeat, row.unitNum), print(row.opponentSeat, row.opponentNum)].filter(Boolean);
      const rolls = close
        ? [[tr('攻撃の合計', 'Attack total'), row.attackerTotal], [tr('防御の合計', 'Defense total'), row.defenderTotal]]
        : [[tr('火力', 'Firepower'), row.firepower], ['RNC', row.rnc], [tr('合計', 'Total'), row.total]];
      const values = rolls.filter(([, value]) => Number.isFinite(value)).map(([key, value]) => key + ' ' + value).join(' / ');
      const outcome = closeOutcomes[row.outcome] || (row.outcome === 'OTHER' ? '' : resultLabel(row.outcome));
      rows.append(element('li', [participants.join(' → '), values, outcome].filter(Boolean).join(' · ')));
    }
    const cards = element('ul', '', 'uf-observer-cards');
    cards.append(...result.cards.map(terrainCard));
    target.replaceChildren(element('h2', label), rows, cards);
    target.hidden = false;
  }

  function create() {
    const observer = element('main', '', 'uf-observer');
    const heading = element('h1', tr('Up Front 観戦', 'Watch Up Front'));
    const status = element('p', tr('対戦を待っています。', 'Waiting for the match.'));
    status.setAttribute('role', 'status');
    const combat = element('section', '', 'uf-observer-combat');
    combat.hidden = true;
    const board = element('div', '', 'uf-observer-board');
    observer.append(heading, status, combat, board);
    document.querySelector('.uf-common-bar').after(observer);
    let lastCombat;
    return {
      render(view) {
        if (!view) return;
        const active = view.activeSeat ? seatName(view.activeSeat) : '';
        const phase = view.phase === 'terrainPlacement' ? tr('初期地形配置', 'Terrain setup') :
          view.phase === 'gameover' ? tr('対戦終了', 'Match finished') : tr('手番 ', 'Turn ') + (view.turn + 1);
        status.textContent = [phase, active].filter(Boolean).join(' · ');
        board.replaceChildren(...seats.map(seat => renderSide(seat, view.sides[seat])));
        if (view.combat && JSON.stringify(view.combat) !== lastCombat) {
          lastCombat = JSON.stringify(view.combat);
          renderCombat(combat, view.combat, view.sides);
        }
      },
    };
  }

  window.UF_COMMON_VIEW = { project, create };
})();
