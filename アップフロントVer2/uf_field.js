// アップフロント: 場の描画・修理の表・手札
// （index.html から切り出したもの。読み込む順番が大事: index.html の <script src> の順で読み込む）
// ===== 場の描画 =====
/** 枠の上の情報欄: シナリオの勝利条件・今の勝利点・損害と崩壊の限度（§16.4/§16.5） */
function updateInfoPanel() {
  const el = document.getElementById('ap-info');
  if (!el || !state || !state.groups || !state.player || !state.ai) return;
  const R = window.INFANTRY_RULES;
  if (!R) return;
  const sc = state.scenario;
  const role = state.playerRole === 'attacker' ? '（自軍は攻撃側）' : state.playerRole === 'defender' ? '（自軍は防御側）' : '';
  let title = '勝利条件', cond = '';
  const v = sc && sc.victory;
  if (sc) title = (sc.victoryPreset || sc.dyo) ? sc.name + role : `シナリオ${sc.id}「${sc.name}」${role}`;
  if (!v) cond = '敵の兵の過半数に損害を与えれば勝ち（§16.5）';
  else if (v.type === 'reachAndHold') cond = `相対射程${v.maxRelativeRange}以内で、侵入されておらず、ピン状態でない兵${v.minSoldiers}人以上が守りになる地形にいるグループを作れば勝ち`;
  else if (v.type === 'vpCount') cond = `デッキ${getScenarioDeckCycles()}巡の時間切れで、勝利点の多い側が勝ち${v.requireBuildingsForTerritorial ? '（距離の点は建物にいる兵だけ）' : ''}`;
  else if (v.type === 'pillboxClear') cond = v.description || '攻撃側はトーチカの兵を全滅か放棄させれば勝ち';
  else if (v.type === 'reducedDefender') cond = `攻撃側: ピン状態でない兵${v.attackerMinSoldiers}人以上が相対射程${v.attackerRange}${v.requireProtectiveTerrain ? 'で、守りになる地形' : ''}にいれば勝ち`;
  else cond = v.description || '';
  if (sc?.victoryLabels) {
    cond = sc.victoryLabels.join('<br>');
  }
  const loss = side => {
    const initial = breakForceSize(side);
    let alive = 0;
    (state.groups[side] || []).forEach(g => g && g.cards.forEach(c => { if (R.isAlive(c)) alive++; }));
    const lost = Math.max(0, initial - alive);
    const limit = breakLossLimit(side);
    return { lost, limit };
  };
  const pL = loss('player'), aL = loss('ai');
  const lossCell = l => l.limit ? `<span class="${l.limit - l.lost <= 1 ? 'warn' : ''}">${l.lost} / ${l.limit}</span>` : '-';
  el.innerHTML =
    `<div class="ap-info-sec"><div class="ap-info-h">${title}</div><div>${cond}</div><div style="color:#aaa;">損害が敗北ラインに達した側は負け（§16.5）</div></div>`
    + (() => { if (true) return ''; /* 敵の作戦はゲームの間は見せない（興ざめするため） */ const st = ((state.groups.ai || []).find(g => g && g._strategy) || {})._strategy; const nm = st && window.SCENARIO_HELPERS && window.SCENARIO_HELPERS.AI_STRATEGY_NAMES ? window.SCENARIO_HELPERS.AI_STRATEGY_NAMES[st] : null; return nm ? `<div class="ap-info-sec"><div class="ap-info-h">敵の作戦</div><div>${nm}</div></div>` : ''; })()
    + `<div class="ap-info-sec"><div class="ap-info-h">勝利点・損害</div><table>`
    + `<tr><td></td><td class="num">勝利点</td><td class="num">損害/負け</td></tr>`
    + `<tr><td>${state.player.flag || ''} 自軍</td><td class="num">${calcVictoryPoints('player')}</td><td class="num">${lossCell(pL)}</td></tr>`
    + `<tr><td>${state.ai.flag || ''} 敵</td><td class="num">${calcVictoryPoints('ai')}</td><td class="num">${lossCell(aL)}</td></tr>`
    + `</table><div style="color:#aaa;font-size:11px;">損害/負け: 失った兵 / この数で負け</div></div>`;
}

function renderField(side) {
  if (!window.UF_ONLINE || UF_ONLINE.renderCanMutate()) {
  // §17.44/§17.62 終わった側面射撃・解けた包囲、§17.84 移送中のピン、§17.7 側方移送の成立を片付けてから描く
  if (typeof processDroppedWeapons === 'function') processDroppedWeapons(); // §18.1
  if (typeof updateTransfers === 'function') updateTransfers();
  if (typeof updateGroupShifts === 'function') updateGroupShifts();
  if (typeof updateFlankAndEncircle === 'function') updateFlankAndEncircle();
  if (typeof updatePillboxBehind === 'function') updatePillboxBehind(); // §23.7
  if (typeof updateAcquisitions === 'function') updateAcquisitions(); // §27.2 捕捉を失う
  if (typeof updatePrisoners === 'function') updatePrisoners(); // §32.2/§32.22 監視役の引き継ぎ・捕虜の解放
  if (!deckAttackInProgress()) {
    checkBuildingParityVictory();
    checkEditorVictory();
  }
  }
  window.UF_ONLINE?.syncSoon();
  try { updateInfoPanel(); } catch (e) { console.warn('updateInfoPanel', e); } // 枠の上の勝利条件・勝利点・損害
  try { if (state.phase === 'play' && !UF_REPORT.snaps.length) { ufSnapshot('開始時', ''); UF_REPORT.snaps[0].t = -1; } } catch (e) {}
  queueGameOverDisplay();
  const container = document.getElementById(side === 'player' ? 'player-field' : 'ai-field');
  container.innerHTML = '';
  // メイングループ A, B, C, D
  state.groups[side].forEach((group, idx) => {
    container.appendChild(makeMainGroup(side, group, idx));
  });
}

function buildDroppedWeaponChits(weapons) {
  const row = document.createElement('span');
  row.className = 'dropped-weapon-chits';
  for (const weapon of weapons) {
    const name = weapon.weaponName || weapon.weaponCat || '';
    const secondary = weapon.secondary?.kind || (weapon.isDemo ? 'demo' : null);
    const src = secondary ? setupEquipmentImage(secondary, weapon.fac) : weaponChitImage(weapon, false);
    const placeholder = () => {
      const marker = document.createElement('span');
      marker.title = name;
      marker.textContent = '🔫';
      return marker;
    };
    if (!src) {
      row.appendChild(placeholder());
      continue;
    }
    const img = document.createElement('img');
    img.src = src;
    img.alt = name;
    img.title = `${name}（Shift＋クリックで拡大）`;
    img.addEventListener('error', () => img.replaceWith(placeholder()), { once: true });
    img.addEventListener('click', event => {
      if (!event.shiftKey) return;
      event.stopPropagation();
      showOverlay(img.src, true);
    });
    row.appendChild(img);
  }
  return row;
}

function makeMainGroup(side, group, idx) {
  const slot = document.createElement('div');
  slot.className = 'main-group';
  if (state._incoming) { // 撃たれる時の予告（撃つ敵・撃たれる自分のグループを光らせる）
    if (side === 'ai' && idx === state._incoming.si) slot.classList.add('incoming-src');
    if (side === 'player' && idx === state._incoming.ti) slot.classList.add('incoming-tgt');
  }
  let nightTag = '';
  if (state.isNight && !group.eliminated) {
    const oppSide = side === 'player' ? 'ai' : 'player';
    const observers = (state.groups[oppSide] || []).filter(g =>
      g && !g.eliminated && (g.recognizedTargets || []).includes(idx)
    );
    const badgeStyle = 'flex-basis:100%;font-size:12px;font-weight:bold;padding:2px 4px;border-radius:3px;';
    const flareUntil = groupFlaredUntil(group);
    if (flareUntil != null) {
      const turnsLeft = Math.ceil((flareUntil - (state.turnCount || 0) + 1) / 2);
      nightTag = `<span style="${badgeStyle}color:#281900;background:#ffcc69;" title="照明弾で照らされている ・ 夜間半減なし"><span aria-hidden="true">✦</span> 照明弾 <span>残り${turnsLeft}ターン</span></span>`;
    } else if (observers.length) {
      const names = observers.map(g => g.name).join(' / ');
      const text = side === 'player' ? `敵 ${names} に発見された` : `味方 ${names} が発見`;
      nightTag = `<span style="${badgeStyle}color:#e4f4ff;background:#205172;" title="${text} ・ 夜間半減あり"><span aria-hidden="true">👁︎</span> <span>${text}</span></span>`;
    } else {
      slot.style.opacity = '0.4';
    }
  }
  // 選択中のソース/ターゲットをハイライト
  if (state.fireSource && state.fireSource.side === side && state.fireSource.idx === idx) {
    slot.classList.add('target-source');
  }
  if (state.fireTarget && state.fireTarget.side === side && state.fireTarget.idx === idx) {
    slot.classList.add('target-enemy');
  }
  slot.addEventListener('click', e => {
    if (state.phase === 'terrainPlacement') {
      if (state.terrainTurn !== 'player') return;
      if (state.terrainSelected == null) return;
      onGroupClickTerrainPhase(side, idx);
      return;
    }
    // アクションが選ばれていない間にグループ枠を押したら、拡大表示を開く（兵士カードを押さなくても出る、ユーザーの指示 2026-12-09）
    if (!state.selectedAction) {
      if (!group.eliminated && group.cards.length) showGroupOverlay(side, group);
      return;
    }
    onGroupClickActionPhase(side, idx);
  });

  // ヘッダー (グループ名 + 距離)
  const header = document.createElement('div');
  header.className = 'group-header';
  // 手動設定された側面/包囲フラグを使用
  const enemySide = side === 'player' ? 'ai' : 'player';
  const enemyGroups = state.groups[enemySide] || [];
  const R_enc = window.INFANTRY_RULES;
  const top = group.terrain && group.terrain.length > 0 ? group.terrain[group.terrain.length - 1] : null;
  const isFlanking = !group.eliminated && group.flankingTarget != null;
  const isSurrounded = !group.eliminated && !!group.encircled;
  const flankTag = isFlanking ? '<span style="color:#fa0;margin-left:8px;font-weight:bold;font-size:12px;">▶側面</span>' : '';
  const encTag = isSurrounded ? '<span style="color:#f33;margin-left:8px;font-weight:bold;font-size:12px;">⚠包囲</span>' : '';
  const ppTag = (!group.eliminated && group.pinpointed) ? '<span style="color:#ff6;margin-left:8px;font-weight:bold;font-size:12px;background:#660;padding:1px 6px;border-radius:3px;border:1px solid #ff6;">◎補足</span>' : '';
  // 敵の各グループとの距離に応じたグループ火力を、名前の下の行に並べて表示（斜め射撃用）
  let fpRow = '';
  const facKey = getFactionKey(state[side]);
  if (!group.eliminated && R_enc && R_enc.calcGroupFirepower) {
    const moving = !!(top && top.terrain && top.terrain.type === 'MOVEMENT');
    const crewMap = group.crewPairs ? buildCrewMapFromPairs(group) : {};
    const parts = [];
    enemyGroups.forEach((eg, ei) => {
      if (!eg || eg.eliminated) return;
      const dist = R_enc.relativeRangeBetweenGroups(group, eg, {
        sameOpposing: idx === ei,
        adjacent: Math.abs(idx - ei) === 1,
      });
      const fp = R_enc.calcGroupFirepower(group, facKey, dist, { moving, crewMap });
      parts.push(`${eg.name}/${fp}`);
    });
    if (parts.length) fpRow = `<div style="flex-basis:100%;order:10;color:#8cf;font-size:12px;white-space:nowrap;">${parts.join(' ')}</div>`;
  }
  header.style.flexWrap = 'wrap';
  // §18.1 グループに残っている兵器チット／§17.8 移送中／§17.9 設立中／§17.7 側方移送の途中
  const _gpIdx = idx;
  const _outT = group.cards.filter(c => c.transfer).length;
  const _inT = (typeof incomingTransit === 'function') ? incomingTransit(side, _gpIdx).length : 0;
  const trTag = (_outT || _inT) ? `<span style="color:#9cf;margin-left:8px;font-size:12px;">移送${_outT ? ' 送出' + _outT : ''}${_inT ? ' 受入待' + _inT : ''}</span>` : '';
  const fmTag = group.forming ? '<span style="color:#9f9;margin-left:8px;font-size:12px;">設立中</span>' : '';
  const shTag = group.pendingShift ? `<span style="color:#f9c;margin-left:8px;font-size:12px;">→${groupSlotName(group.pendingShift.toIdx)}へ側方移送中</span>` : '';
  // §45.4 バンザイ・チット（目標グループ名）
  const bzTag = group.banzai ? `<span style="color:#f66;margin-left:8px;font-size:12px;font-weight:bold;">${radioText('バンザイ', 'Banzai')}→${group.banzai.name}</span>` : '';
  header.innerHTML = `<span class="gname">GROUP ${group.name}</span>${bzTag}${flankTag}${encTag}${ppTag}${trTag}${fmTag}${shTag}${nightTag}${fpRow}`;
  // AFV の状態（移動不能・スタン・BOG）は、カードに載らないので、目立つバッジで出す（ユーザーの指示 2026-12-09）
  const afvBadges = [
    group._immob && { text: radioText('移動不能', 'Immobilized'), bg: '#c33' },
    group._stun && { text: radioText(`スタン×${group._stun}`, `Stun×${group._stun}`), bg: '#e70' },
    group._bog && { text: radioText('BOG', 'Bogged'), bg: '#964' },
  ].filter(Boolean);
  for (const badge of afvBadges) {
    const chip = document.createElement('span');
    chip.textContent = badge.text;
    chip.style.cssText = `margin-left:8px;padding:2px 6px;background:${badge.bg};color:#fff;font-size:12px;font-weight:bold;border-radius:3px;border:1px solid #fff;`;
    header.append(chip);
  }
  if (group.italianSurrender) {
    const marker = document.createElement('img');
    marker.src = encPath('images/共通マーカー/Surrender Front.gif');
    marker.alt = marker.title = radioText('降伏（§50.41）', 'Surrendered (§50.41)');
    marker.width = 36;
    header.append(marker);
  }
  if (group.weaponPool?.length) header.querySelector('.gname').after(buildDroppedWeaponChits(group.weaponPool));

  const dctrl = document.createElement('div');
  dctrl.className = 'distance-ctrl';
  const minus = document.createElement('button'); minus.textContent = '−';
  const plus  = document.createElement('button'); plus.textContent  = '+';
  const dist  = document.createElement('span'); dist.className = 'dist';
  dist.textContent = group.distance;
  if (group.distance >= 5) dist.classList.add('win');
  minus.addEventListener('click', e => { e.stopPropagation(); if(group.distance>0){group.distance--; renderField(side);} });
  plus.addEventListener('click',  e => { e.stopPropagation(); group.distance++; renderField(side); });
  if (window.UF_ONLINE?.active) dctrl.appendChild(dist);
  else dctrl.append(minus, dist, plus);
  header.appendChild(dctrl);
  slot.appendChild(header);

  // 兵士カードスタック
  const cards = document.createElement('div');
  cards.className = 'cards-area';
  const crewPairs = group.crewPairs || {};
  const assistantNums = new Set(Object.values(crewPairs));
  const ownerNums = new Set(Object.keys(crewPairs).map(Number));
  const visibleCards = [];
  group.cards.forEach((card, origIdx) => { if (!card.killed && !card.routed) visibleCards.push({ card, origIdx }); });
  visibleCards.forEach(({ card, origIdx }, vi) => {
    const ci = origIdx;
    const c = document.createElement('div');
    c.className = 'card';
    c.style.top = (vi * 28) + 'px';
    const img = document.createElement('img');
    img.src = card.pinned ? card.imgBack : card.img;
    img.alt = card.id;
    img.onerror = () => { c.style.background = '#666'; img.style.display = 'none'; c.textContent = card.id; };
    c.appendChild(img);
    // カードの目印。日本語画面は従来どおりの位置、ほかの言語は右上に並べて重ならないようにする。
    const badgeBase = 'font-weight:bold;border-radius:3px;border:1px solid #fff;z-index:5;';
    const ja = LANG === 'ja';
    let badgeRow = null;
    const badge = (jaText, enText, bg, fg, jaPos, tipJa, tipEn, left) => {
      const m = document.createElement('div');
      m.textContent = radioText(jaText, enText);
      m.title = radioText(tipJa, tipEn);
      if (ja) {
        m.style.cssText = 'position:absolute;' + jaPos + 'background:' + bg + ';color:' + fg + ';font-size:10px;padding:1px 4px;' + badgeBase;
        c.appendChild(m);
        return;
      }
      m.style.cssText = 'background:' + bg + ';color:' + fg + ';font-size:8px;line-height:10px;padding:1px 2px;white-space:nowrap;' + badgeBase;
      if (left) { m.style.position = 'absolute'; m.style.top = '2px'; m.style.left = '2px'; c.appendChild(m); return; }
      if (!badgeRow) {
        badgeRow = document.createElement('div');
        badgeRow.style.cssText = 'position:absolute;top:2px;right:2px;max-width:72px;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:1px;z-index:5;pointer-events:none;';
        c.appendChild(badgeRow);
      }
      m.style.pointerEvents = 'auto';
      badgeRow.appendChild(m);
    };
    // クルー主マーカー
    if (card.num != null && ownerNums.has(card.num)) {
      badge('主', 'CREW', '#fa6', '#000', 'top:2px;left:2px;', 'クルー主', 'Crew (weapon owner)', true);
    }
    if (card.num != null && assistantNums.has(card.num)) {
      badge('副', 'ASST', '#6af', '#000', 'top:2px;left:2px;', 'アシスタントクルー (火力使用不可)', 'Assistant crew (cannot use firepower)', true);
    }
    // 故障マーカー (§19) / 破壊マーカー
    if (card.malfunctioned) {
      badge('故', 'MALF', '#888', '#fff', 'top:2px;right:2px;', '武器故障', 'Weapon malfunctioned');
    }
    if (card.destroyed) {
      badge('破', 'DEST', '#c33', '#fff', 'top:2px;right:2px;', '武器破壊', 'Weapon destroyed');
    }
    // 侵入マーカー (§20)
    if (card.infiltrating) {
      badge('侵', 'INFIL', '#f44', '#fff', 'top:2px;right:30px;', '侵入中', 'Infiltrating');
    }
    // 監視役マーカー (§32.2)
    if (card.prisoners && card.prisoners.length) {
      const n = card.prisoners.length;
      badge('捕' + n, langX('POW') + ' ' + n, '#795548', '#fff', 'top:2px;right:52px;',
        `監視役（捕虜 ${n} 人）火力・CCV 半分`, langX('Guarding {0} prisoner(s): firepower and CCV halved').replace('{0}', n));
    }
    // 負傷マーカー (§33)
    if (card.wounded && !card.killed && !card.routed) {
      const sus = window.INFANTRY_RULES && !window.INFANTRY_RULES.isWoundActive(card);
      const m = document.createElement('div');
      m.textContent = sus ? radioText('負(止)', 'WND (off)') : radioText('負', 'WND');
      m.style.cssText = 'position:absolute;bottom:2px;left:2px;background:#e65100;color:#fff;font-size:10px;font-weight:bold;padding:1px 4px;border-radius:3px;border:1px solid #fff;z-index:5;';
      m.title = sus ? radioText('負傷（ヒーローでこのターンは効果なし）', 'Wounded (no effect this turn thanks to a Hero)')
        : radioText('負傷: 火力½・移動射撃不可・CCV低下・潜入不可', 'Wounded: firepower ½, no moving fire, lower CCV, cannot infiltrate');
      c.appendChild(m);
    }
    // 狂暴兵マーカー (§20.9) — 大きく強調表示
    if (card.berserk) {
      // カード本体に紫の発光枠
      c.style.boxShadow = '0 0 0 3px #f0f, 0 0 12px 4px rgba(255,0,255,0.6)';
      const m = document.createElement('div');
      m.textContent = radioText('狂暴', 'BERSERK');
      m.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:#f0f;color:#fff;font-weight:bold;border-radius:5px;border:2px solid #fff;z-index:10;text-shadow:0 1px 2px #000;white-space:nowrap;'
        + (ja ? 'font-size:18px;padding:4px 10px;letter-spacing:2px;' : 'font-size:14px;padding:3px 6px;letter-spacing:1px;');
      m.title = radioText('狂暴兵', 'Berserk');
      c.appendChild(m);
    }
    const secondary = secondaryWeaponOn(card, facKey);
    const support = secondary?.kind === 'radioHolders'
      ? (card._radioBroken ? radioText('無線故障', 'Radio out') : radioText('無線', 'Radio'))
      : secondary?.kind === 'antiTankMines' ? radioText('磁気地雷', 'ATMM')
      : secondary?.kind === 'panzerfaustHolders' ? radioText('パンツァーファウスト', 'Panzerfaust') : '';
    if (support) {
      const chip = document.createElement('span');
      chip.textContent = support;
      chip.style.cssText = 'position:absolute;left:2px;top:16px;padding:1px 3px;border-radius:2px;background:#394d33;color:#fff;font-size:10px;z-index:5;';
      c.appendChild(chip);
    }
    // §18/§19.4/§17.8 拾った・捕獲した兵器／非武装／移送中のチット
    appendSoldierChits(c, card, 1);
    // 爆薬保持マーカー (シナリオB)
    if (card.demoCharge) {
      const demo = document.createElement('img');
      const facKey = side === 'player' ? getFactionKey(state.player) : getFactionKey(state.ai);
      demo.src = encPath(getDemoImagePath(facKey));
      demo.style.cssText = 'position:absolute;top:50%;left:2px;transform:translateY(-50%);width:22px;height:22px;border:1px solid #f66;border-radius:2px;background:#000;z-index:6;';
      demo.title = radioText('爆薬保持', 'Demolition charge');
      demo.onerror = () => { demo.style.display = 'none'; };
      c.appendChild(demo);
    }
    c.addEventListener('click', e => {
      if (e.shiftKey) {
        e.stopPropagation();
        showOverlay(img.src, true);
        return;
      }
      if (state.selectedAction === 'snipe' && side === 'ai') {
        // §14.2 選ぶのはグループ。撃たれる兵士は RPC で決まる
        state.sniperTarget = { side, grpIdx: idx };
        state.fireTarget = { side, idx };
        renderField('player'); renderField('ai');
        updateConfirmBtn();
        return;
      }
      showGroupOverlay(side, group);
    });
    if (side === 'player') {
      c.addEventListener('contextmenu', e => {
        e.preventDefault();
        showCardContextMenu(e.clientX, e.clientY, group, ci);
      });
    }
    cards.appendChild(c);
  });
  slot.appendChild(cards);

  // ワークロウ: Terrain + 小カウンター3 + Action
  const work = document.createElement('div');
  work.className = 'work-row';

  const terrain = buildTerrainStack(group);

  const fpSum = group.actions.reduce((s, c) => s + (c.fp || 0), 0);
  const action = buildCardBox('action-box', group.actions, 'Action in Play', () => {
    if (group.actions.length > 0) showCardGridOverlay(`GROUP ${group.name} — アクション/射撃 (FP合計 ${fpSum})`, group.actions);
  });
  if (fpSum > 0) {
    const fpBadge = document.createElement('div');
    fpBadge.textContent = `FP ${fpSum}`;
    fpBadge.style.cssText = 'position:absolute;bottom:2px;left:3px;background:#fa0;color:#000;font-size:11px;padding:1px 5px;border-radius:3px;font-weight:bold;';
    action.appendChild(fpBadge);
  }

  work.appendChild(terrain);
  work.appendChild(action);
  // §32 捕虜: 監視役のいるグループに、捕虜のカードを小さく置く（解放された捕虜は出さない）
  {
    const Rp = window.INFANTRY_RULES;
    const myFac = getFactionKey(side === 'player' ? state.player : state.ai);
    const enFac = getFactionKey(side === 'player' ? state.ai : state.player);
    const items = [];
    group.cards.forEach(guard => (guard.prisoners || []).forEach(p => { if (p && !p.released) items.push({ p, guard }); }));
    if (items.length) {
      const box = document.createElement('div');
      box.className = 'prison-in-group';
      box.innerHTML = `<div class="pg-title">${radioText('捕虜', 'Prisoners')} ${items.length}</div>`;
      const row = document.createElement('div'); row.className = 'pg-cards';
      items.forEach(({ p, guard }) => {
        const pd = Rp && Rp.lookupSoldier ? Rp.lookupSoldier(p, enFac) : null;
        const gd = Rp && Rp.lookupSoldier ? Rp.lookupSoldier(guard, myFac) : null;
        const im = document.createElement('img');
        im.src = p.img; im.alt = pd ? pd.name : p.id;
        im.title = radioText(`捕虜: ${pd ? pd.name : p.id}（監視役: ${gd ? gd.name : guard.id}）`, `Prisoner: ${pd ? pd.name : p.id} (guard: ${gd ? gd.name : guard.id})`);
        row.appendChild(im);
      });
      box.appendChild(row);
      work.appendChild(box);
    }
  }
  slot.appendChild(work);

  // 照明弾効果: 各カードに光る縁（照明弾1のチット=赤、裏返した照明弾2=オレンジ）
  if (state.isNight) {
    const flareUntil = groupFlaredUntil(group);
    if (flareUntil != null) {
      const flareRemaining = flareUntil - (state.turnCount || 0);
      const tint = flareRemaining >= 2 ? '#f44' : '#fa6';
      slot.querySelectorAll('.card').forEach(c => {
        c.style.boxShadow = `0 0 8px 4px ${tint}`;
      });
    }
  }

  return slot;
}

function buildTerrainStack(group) {
  const box = document.createElement('div');
  box.className = 'terrain-box';
  box.style.position = 'relative';
  box.style.overflow = 'hidden';
  if (!group.terrain || group.terrain.length === 0) {
    box.style.height = '100px';
    box.innerHTML = '<span style="font-size:9px;color:#888;">Terrain</span>';
    return box;
  }
  const offset = 24;
  box.style.height = (100 + (group.terrain.length - 1) * offset) + 'px';
  group.terrain.forEach((card, i) => {
    // 裏向き(平地扱い): カード裏面画像を表示
    if (card._faceDown) {
      const img = document.createElement('img');
      img.src = encPath('upfrontimages/地形カード/AD Back.gif');
      img.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);width:80px;border-radius:3px;box-shadow:0 1px 3px rgba(0,0,0,0.5);top:' + (i * offset) + 'px;z-index:' + i + ';';
      img.onerror = () => { img.style.display = 'none'; };
      img.title = radioText('裏向き地形カード（平地扱い）', 'Face-down terrain card (Open Ground)');
      box.appendChild(img);
      return;
    }
    // 塹壕カード
    if (card._isTrench) {
      const ph = document.createElement('div');
      ph.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);width:80px;height:50px;border-radius:3px;box-shadow:0 1px 3px rgba(0,0,0,0.5);top:' + (i * offset) + 'px;z-index:' + i + ';background:#6b4a2b;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:bold;font-size:14px;border:1px solid #4a3018;';
      ph.textContent = radioText('塹壕 -1', 'Trench -1');
      ph.title = radioText('塹壕（防御 -1）', 'Trench (defense -1)');
      box.appendChild(ph);
      return;
    }
    const img = document.createElement('img');
    img.src = card.img;
    // 湿地・河川からの最初の移動は、向きの記録がない旧セーブでも横向きに表示する。
    const prevCard = i > 0 ? group.terrain[i - 1] : null;
    const isFirstMoveFromSpecial = card.terrain && card.terrain.type === 'MOVEMENT' &&
      prevCard && prevCard.terrain && (prevCard.terrain.type === 'MARSH' || prevCard.terrain.type === 'STREAM');
    const lateral = card._moveMode === 'lateral' || isFirstMoveFromSpecial;
    const angle = lateral ? 90 : (card._moveMode === 'retreat' ? 180 : 0);
    const transform = `translateX(-50%) rotate(${angle}deg)`;
    img.style.cssText = 'position:absolute;left:50%;transform:' + transform + ';width:80px;border-radius:3px;box-shadow:0 1px 3px rgba(0,0,0,0.5);top:' + (i * offset) + 'px;z-index:' + i + ';';
    img.onerror = () => { img.style.display = 'none'; };
    box.appendChild(img);
  });
  box.style.cursor = 'pointer';
  box.addEventListener('click', e => {
    e.stopPropagation();
    if (e.shiftKey && e.target instanceof HTMLImageElement) showOverlay(e.target.src, true);
    else showCardGridOverlay(`GROUP ${group.name} — 地形`, group.terrain);
  });
  return box;
}

function buildCardBox(cls, cardList, placeholder, onClick) {
  const box = document.createElement('div');
  box.className = cls;
  if (cardList && cardList.length > 0) {
    // スタックの先頭カードを表示 + 枚数バッジ
    const top = cardList[cardList.length - 1];
    const img = document.createElement('img');
    img.src = top.img;
    img.onerror = () => { img.style.display = 'none'; box.textContent = top.id; };
    box.appendChild(img);
    if (cardList.length > 1) {
      const badge = document.createElement('div');
      badge.textContent = cardList.length;
      badge.style.cssText = 'position:absolute;top:2px;right:3px;background:#c33;color:#fff;font-size:10px;padding:1px 5px;border-radius:8px;font-weight:bold;';
      box.style.position = 'relative';
      box.appendChild(badge);
    }
    box.style.cursor = 'pointer';
    box.addEventListener('click', e => {
      e.stopPropagation();
      if (e.shiftKey) showOverlay(img.src, true);
      else onClick();
    });
  } else {
    box.textContent = placeholder;
  }
  return box;
}

// ===== 修理テーブル =====
const REPAIR_TABLE = {
  // 兵器チットの裏（images/各国マーカー/Wpn Back ...）の REPAIR（修理できる目）・BROKEN（壊れる目、赤）・MOR/PAN -1 のとおり
  // チットの略号: BAR=ボルトアクション小銃 SAR=半自動小銃 CAR=カービン AR=突撃銃 MP=短機関銃 LMG=軽機関銃 MMG=中機関銃
  //   MOR=迫撃砲 GL=擲弾筒 ATR=対戦車ライフル BAZ=バズーカ PSK=パンツァーシュレック FTR=火炎放射器 RAD=無線機
  //   米の LMG チットは Browning BAR（BAR自動小銃）。名前は兵士のデータの武器の種類と前方一致で引く
  us: {
    'ボルトアクション小銃': { repair: '黒0-6,赤0', destroy: '赤6',   moralePenalty: -1 }, // BAR SAR MMG
    '半自動小銃':        { repair: '黒0-6,赤0', destroy: '赤6',   moralePenalty: -1 }, // BAR SAR MMG（M1ガーランド）
    '中機関銃':          { repair: '黒0-6,赤0', destroy: '赤6',   moralePenalty: -1 }, // BAR SAR MMG
    'BAR自動小銃':       { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // LMG（Browning BAR）
    '軽機関銃':          { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // LMG
    'カービン':          { repair: '黒0-6',     destroy: '赤6',   moralePenalty: -1 }, // CAR
    '短機関銃':          { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP MOR
    '迫撃砲':            { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP MOR
    '60mm迫撃砲':        { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP MOR
    'バズーカ':          { repair: '黒5-6',     destroy: '赤0-6', moralePenalty: -1 }, // BAZ
    '火炎放射器':        { repair: '黒6',       destroy: '赤0-6', moralePenalty: -1 }, // FTR
    '無線機':            { repair: '黒4-6',     destroy: '赤4-6', moralePenalty: -1 }, // RAD
    // AFV の主砲: Ordnance 故障マーカー（Repair 0-6 黒字 / Remove 6 赤字）。黒0-6として扱う（ユーザーの指示 2026-11-06）
    'AFV':               { repair: '黒0-6',     destroy: '赤6',   moralePenalty: 0 },
  },
  rus: {
    'ボルトアクション小銃': { repair: '黒0-6',     destroy: '赤6',   moralePenalty: -1 }, // BAR
    '半自動小銃':        { repair: '黒1-6',     destroy: '赤5-6', moralePenalty: -1 }, // SAR MMG
    '中機関銃':          { repair: '黒1-6',     destroy: '赤5-6', moralePenalty: -1 }, // SAR MMG
    '軽機関銃':          { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // LMG ATR
    '対戦車ライフル':    { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // LMG ATR
    '短機関銃':          { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // MP
    '迫撃砲':            { repair: '黒2-6',     destroy: '赤3-6', moralePenalty: -1 }, // MOR
    '50mm迫撃砲':        { repair: '黒2-6',     destroy: '赤3-6', moralePenalty: -1 }, // MOR
    '火炎放射器':        { repair: '黒6',       destroy: '赤0-6', moralePenalty: -1 }, // FTR
    '無線機':            { repair: '黒4-6',     destroy: '赤3-6', moralePenalty: -1 }, // RAD
    // AFV の主砲: Ordnance 故障マーカー（Repair 0-6 黒字 / Remove 6 赤字）。黒0-6として扱う（ユーザーの指示 2026-11-06）
    'AFV':               { repair: '黒0-6',     destroy: '赤6',   moralePenalty: 0 },
  },
  ger: {
    'ボルトアクション小銃': { repair: '黒0-6,赤0', destroy: '赤6',   moralePenalty: -1 }, // BAR
    '突撃銃':            { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // AR MMG
    '自動小銃':          { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // AR MMG
    '中機関銃':          { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // AR MMG
    '短機関銃':          { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP LMG ATR
    '軽機関銃':          { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP LMG ATR
    '対戦車ライフル':    { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP LMG ATR
    '迫撃砲':            { repair: '黒2-6',     destroy: '赤3-6', moralePenalty: -1 }, // MOR
    '50mm迫撃砲':        { repair: '黒2-6',     destroy: '赤3-6', moralePenalty: -1 }, // MOR
    'パンツァーシュレック': { repair: '黒5-6',     destroy: '赤1-6', moralePenalty: -1 }, // PSK
    '火炎放射器':        { repair: '黒6',       destroy: '赤0-6', moralePenalty: -1 }, // FTR
    '無線機':            { repair: '黒4-6',     destroy: '赤4-6', moralePenalty: -1 }, // RAD
    // AFV の主砲: Ordnance 故障マーカー（Repair 0-6 黒字 / Remove 6 赤字）。黒0-6として扱う（ユーザーの指示 2026-11-06）
    'AFV':               { repair: '黒0-6',     destroy: '赤6',   moralePenalty: 0 },
  },
  jpn: {
    'ボルトアクション小銃': { repair: '黒0-6',     destroy: '赤6',   moralePenalty: -1 }, // BAR
    '軽機関銃':          { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // LMG ATR GL
    '対戦車ライフル':    { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // LMG ATR GL
    '擲弾筒':            { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // LMG ATR GL
    '中機関銃':          { repair: '黒1-6',     destroy: '赤5-6', moralePenalty: -1 }, // MMG
    '短機関銃':          { repair: '黒2-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP
    '火炎放射器':        { repair: '黒6',       destroy: '赤0-6', moralePenalty: -1 }, // FTR
    '無線機':            { repair: '黒4-6',     destroy: '赤3-6', moralePenalty: -1 }, // RAD
  },
  uk: {
    'ボルトアクション小銃': { repair: '黒0-6,赤0', destroy: '赤6',   moralePenalty: -1 }, // BAR
    '軽機関銃':          { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // LMG MMG
    '中機関銃':          { repair: '黒0-6',     destroy: '赤5-6', moralePenalty: -1 }, // LMG MMG
    '短機関銃':          { repair: '黒0-6',     destroy: '赤4-6', moralePenalty: -1 }, // MP
    '迫撃砲':            { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MOR
    '50mm迫撃砲':        { repair: '黒1-6',     destroy: '赤4-6', moralePenalty: -1 }, // MOR
    '対戦車ライフル':    { repair: '黒1-6',     destroy: '赤5-6', moralePenalty: -1 }, // ATR
    'PIAT':              { repair: '黒3-6',     destroy: '赤1-6', moralePenalty: -1 }, // PIAT
    '火炎放射器':        { repair: '黒6',       destroy: '赤0-6', moralePenalty: -1 }, // FTR
    '無線機':            { repair: '黒4-6',     destroy: '赤4-6', moralePenalty: -1 }, // RAD
  },
  ita: {
    'ボルトアクション小銃': { repair: '黒0-6', destroy: '赤6', moralePenalty: -1 },
    '短機関銃': { repair: '黒0-6', destroy: '赤4-6', moralePenalty: -1 },
    '中機関銃': { repair: '黒2-6', destroy: '赤4-6', moralePenalty: -1 },
    '軽機関銃': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 },
    '対戦車ライフル': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 },
    '45mm迫撃砲': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 },
    '火炎放射器': { repair: '黒6', destroy: '赤0-6', moralePenalty: -1 },
    '無線機': { repair: '黒4-6', destroy: '赤3-6', moralePenalty: -1 },
  },
  // フィンランド軍の兵器チットの裏面
  fin: {
    'ボルトアクション小銃': { repair: '黒0-6,赤0', destroy: '赤6', moralePenalty: -1 },
    '短機関銃': { repair: '黒0-6', destroy: '赤5-6', moralePenalty: -1 },
    '軽機関銃': { repair: '黒0-6', destroy: '赤5-6', moralePenalty: -1 },
    '中機関銃': { repair: '黒1-6', destroy: '赤5-6', moralePenalty: -1 },
    '対戦車ライフル(効果0・重)': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 }, // 20番 LS/39（HATR のチット）
    '対戦車ライフル': { repair: '黒1-6', destroy: '赤5-6', moralePenalty: -1 },
    '50mm迫撃砲': { repair: '黒2-6', destroy: '赤3-6', moralePenalty: -1 },
    'パンツァーシュレック': { repair: '黒5-6', destroy: '赤1-6', moralePenalty: -1 },
    '火炎放射器': { repair: '黒6', destroy: '赤0-6', moralePenalty: -1 },
    '無線機': { repair: '黒4-6', destroy: '赤3-6', moralePenalty: -1 },
  },
  fra: {
    'ボルトアクション小銃': { repair: '黒0-6,赤0', destroy: '赤6', moralePenalty: -1 },
    '中機関銃': { repair: '黒0-6', destroy: '赤5-6', moralePenalty: -1 },
    '軽機関銃': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 },
    '50mm迫撃砲': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 },
    '60mm迫撃砲': { repair: '黒1-6', destroy: '赤4-6', moralePenalty: -1 },
    '火炎放射器': { repair: '黒6', destroy: '赤0-6', moralePenalty: -1 },
    '無線機': { repair: '黒4-6', destroy: '赤3-6', moralePenalty: -1 },
  },
};


function parseRepairRange(str) {
  if (!str) return [];
  return str.split(',').map(s => {
    const m = s.trim().match(/(黒|赤)(\d)(?:[−\-](\d))?/);
    if (!m) return null;
    return { color: m[1], from: parseInt(m[2],10), to: m[3] != null ? parseInt(m[3],10) : parseInt(m[2],10) };
  }).filter(x => x);
}

function matchesRange(ranges, rncColor, rncVal) {
  if (!ranges || ranges.length === 0) return false;
  return ranges.some(r => r.color === rncColor && rncVal >= r.from && rncVal <= r.to);
}

function getRepairEntry(factionKey, weaponCat) {
  const table = REPAIR_TABLE[factionKey];
  if (!table) return null;
  // 前方一致で検索
  for (const key of Object.keys(table)) {
    if (weaponCat.indexOf(key) === 0) return table[key];
  }
  return null;
}

function repairOptions(group, side) {
  const R = window.INFANTRY_RULES;
  const faction = getFactionKey(state[side]);
  return group.cards.filter(card => R.isAlive(card) && !R.isPinned(card) && !card.transfer).flatMap(card => {
    const def = R.lookupSoldier(card, faction);
    if (!def) return [];
    const repairs = [];
    for (const gun of def.afv ? window.AFV.gunProfiles(card) : []) {
      const malfunction = gun.hullGun ? '_hullGunMalfunctioned' : '_mainGunMalfunctioned';
      const destroyed = gun.hullGun ? '_hullGunGone' : '_gunGone';
      if (!card[malfunction] || card[destroyed]) continue;
      const rule = gun.kind === 'afvFlame' ? getRepairEntry(faction, '火炎放射器') :
        { repair:'黒0-6', destroy:'赤6' };
      if (rule) repairs.push({ card, def, name: gun.name, rule, main: true, malfunction, destroyed });
    }
    if (card.malfunctioned && !card.destroyed) {
      let rule = getRepairEntry(faction, def.weaponCat);
      if (def.isInfantryGun) rule = { repair:'黒0-6', destroy:'赤6' };
      else if (def.afv) rule = { repair:'黒0-6', destroy:'赤5-6' };
      if (rule) repairs.push({ card, def, rule, name: def.name + (def.afv ? ' 機関銃' : ''), main: false });
    }
    return repairs;
  });
}

function applyWeaponRepair(repair, judge) {
  const { card, main, rule } = repair;
  const color = judge.terrain.rncColor === '赤' ? '赤' : '黒';
  const number = Number(judge.terrain.range) || 0;
  const destroyed = matchesRange(parseRepairRange(rule.destroy), color, number);
  const restored = !destroyed && matchesRange(parseRepairRange(rule.repair), color, number);
  if (destroyed || restored) {
    if (main) {
      card[repair.malfunction] = false;
      if (destroyed) card[repair.destroyed] = true;
    } else {
      card.malfunctioned = false;
      if (destroyed) card.destroyed = true;
    }
  }
  return `${destroyed ? '武器使用不能' : restored ? '修理成功' : '修理失敗'}: ${repair.name} — ${color}${number}`;
}

// ===== 手札 =====
state.selectedAction = null;
state.selectedHand = new Set();

/** 自分の手札: マウスを乗せている間だけ、そのカードの真上に大きく表示する（クリック・ダブルクリックは今まで通り） */
function _handPreviewEl() {
  let el = document.getElementById('hand-hover-preview');
  if (!el) {
    el = document.createElement('img');
    el.id = 'hand-hover-preview';
    el.alt = '';
    el.style.cssText = 'position:fixed;display:none;height:300px;width:auto;z-index:2500;pointer-events:none;'
      + 'border:2px solid #ffeb3b;border-radius:6px;box-shadow:0 4px 18px rgba(0,0,0,0.8);background:#222;';
    document.body.appendChild(el);
  }
  return el;
}
function hideHandPreview() { const el = document.getElementById('hand-hover-preview'); if (el) el.style.display = 'none'; }
function showHandPreview(cardEl, src) {
  const el = _handPreviewEl();
  el.src = src;
  el.style.display = 'block';
  const H = 300, W = 200; // 表示の高さ（幅はカードの縦横比でおよそ 200）
  // offsetLeft/offsetTop はズームの中の座標なので、fixed の位置にそのまま使える（手札の欄の横スクロール分を引く）
  const bar = cardEl.closest('.hand-bar');
  let left = cardEl.offsetLeft - (bar ? bar.scrollLeft : 0) + cardEl.offsetWidth / 2 - W / 2;
  const maxLeft = (document.body.clientWidth || window.innerWidth) - W - 8;
  left = Math.max(4, Math.min(left, maxLeft));
  const top = Math.max(4, cardEl.offsetTop - H - 12);
  el.style.left = left + 'px';
  el.style.top = top + 'px';
}

// 228 × 360 のカード画像で、斜線が通る位置（画像上の y=60 と y=250）。
const ACTION_CARD_DIVIDERS = {
  12: [52,166], 14: [52,166], 37: [51,163], 41: [51,163],
  51: [46,158], 52: [46,158], 53: [46,158], 57: [48,164], 60: [48,164], 65: [48,164],
  128: [47,165], 130: [47,165], 132: [47,165], 134: [47,165], 158: [47,165],
  159: [57,171], 161: [54,168], 162: [54,168],
};

const NATIONAL_MOVEMENT_ACTIONS = new Set([
  'move','flank','encircle','wire-remove','mine-remove','transfer','infiltrate','groupshift','banzai',
]);

function preferredNationalHandFace(card) {
  const faces = handActionFaces(card, 'player');
  const action = state.selectedAction;
  if (NATIONAL_MOVEMENT_ACTIONS.has(action)) return faces.find(face => face.type === 'MOVEMENT');
  if (action === 'afv-smoke') return faces.find(face => face.type === 'SMOKE');
  if (action === 'recover') return faces.find(face => face.type.startsWith('RALLY '));
  if (action === 'fire' && partisanSide('player')) return faces.find(face => face.type === 'CONCEALED');
  if (action === 'radio') return faces.find(face => isRadioCard({ ...card, terrain: face }, 'player'));
  if (action === 'terrain') {
    const side = (state.fireSource || state.fireTarget)?.side;
    if (side === 'ai') return null;
    return faces.find(face => face.type === 'SMOKE') || faces.find(face =>
      ['COWER','MOVEMENT','CONCEALED'].includes(face.type) || face.type.startsWith('RALLY '));
  }
}

function drawNationalHandFace(wrapper, img, card) {
  const divider = card.nationalFaces ? ACTION_CARD_DIVIDERS[card.terrain.num] : null;
  if (!divider) {
    wrapper.appendChild(img);
    return;
  }
  const cower = handCardIsCower(card, 'player');
  const art = document.createElement('div');
  art.className = 'national-card-face';
  art.appendChild(img);
  const usable = handActionFaces(card, 'player');
  const labels = usable.map(face => ({
    MOVEMENT: radioText('移動','Movement'), SMOKE: radioText('煙幕','Smoke'),
    CONCEALED: radioText('隠蔽','Concealment'), COWER: radioText('平地として使用','Use as Open Ground'),
  }[face.type] || face.type.replace('RALLY ', radioText('回復 ','Rally '))));
  wrapper.title = card.id + ' · ' + (cower
    ? radioText('非機能・平地として使用', 'Cower · Use as Open Ground') : labels.join(' / '));
  img.alt = wrapper.title;
  const target = state.fireSource || state.fireTarget;
  const plainReady = state.selectedAction === 'terrain' && target?.side !== 'ai';
  wrapper.classList.toggle('national-action-ready', state.phase === 'play' && state.currentTurn === 'player' &&
    (cower ? plainReady : Boolean(preferredNationalHandFace(card))));
  const percentX = y => ((divider[0] + (divider[1] - divider[0]) * (y - 60) / 190) / 228 * 100).toFixed(2) + '%';
  // 片面の網掛けは上の判定数字と下のRPCを残す。
  const upper = percentX(48) + ' 13.333%';
  const lower = percentX(274) + ' 76.111%';
  const leftFace = card.terrain.num === 158 ? 0 : 1;
  const maskedFaces = cower ? ['cower'] : [0, 1].filter(face =>
    !usable.some(action => action.nationalFace === face));
  for (const face of maskedFaces) {
    const mask = document.createElement('span');
    mask.className = 'national-card-mask';
    mask.dataset.face = String(face);
    if (!cower) {
      mask.style.clipPath = face === leftFace
        ? `polygon(0 13.333%, ${upper}, ${lower}, 0 76.111%)`
        : `polygon(${upper}, 100% 13.333%, 100% 76.111%, ${lower})`;
    }
    mask.setAttribute('aria-hidden', 'true');
    art.appendChild(mask);
  }
  wrapper.appendChild(art);
}

// 使えない手札の網掛け: 黒 = ずっと使えない（非機能・シナリオで使えない・狙撃兵チェック後の狙撃）、
// 青 = 条件を満たせば使える（奇襲シナリオの狙撃・回復など）。国別の両面カードは drawNationalHandFace が網掛けする。
function handCardBlockKind(card, side) {
  if (!card?.terrain || card.nationalFaces) return null;
  if (handCardIsCower(card, side)) return 'off';
  if (card.terrain.type === 'SNIPER' && !surpriseCanSnipe(side)) return 'later';
  if (isRallyActionCard(card) && !surpriseCanRally(side, card)) return 'later';
  return null;
}

function drawHandBlockMask(wrapper, card) {
  const kind = handCardBlockKind(card, 'player');
  if (!kind) return;
  const mask = document.createElement('span');
  mask.className = 'hand-block-mask hand-block-' + kind;
  mask.setAttribute('aria-hidden', 'true');
  wrapper.appendChild(mask);
  wrapper.title = card.id + ' · ' + (kind === 'off'
    ? radioText('使えないカード', 'Unusable card')
    : radioText('今は使えない（条件を満たせば使える）', 'Not usable yet'));
}

function renderHands() {
  window.UF_ONLINE?.syncSoon();
  updateHandRefillOptions();
  updateReinforcementButton();
  updateRadioControls();
  updateOrdnanceControls();
  const banzai = document.getElementById('btn-banzai');
  banzai.hidden = getFactionKey(state.player) !== 'jpn';
  banzai.textContent = radioText('バンザイ突撃', 'Banzai Charge');
  const ph = document.getElementById('player-hand');
  const ah = document.getElementById('ai-hand');
  hideHandPreview();
  ph.innerHTML = ''; ah.innerHTML = '';
  state.playerHand.forEach((card, idx) => {
    const c = document.createElement('div'); c.className = 'hand-card';
    if (state.selectedHand.has(idx)) c.classList.add('selected');
    if (state.phase === 'terrainPlacement' && state.terrainTurn === 'player') {
      if (isInitialTerrainCard(card)) {
        c.classList.add('terrain-pickable');
        if (state.terrainSelected === idx) c.classList.add('selected');
      } else {
        c.classList.add('terrain-disabled');
      }
    }
    const img = document.createElement('img');
    img.src = card.img; img.alt = card.id;
    img.style.width = '100%'; img.style.height = '100%'; img.style.objectFit = 'contain'; img.style.borderRadius = '4px';
    img.onerror = () => { c.textContent = card.id; img.remove(); };
    drawNationalHandFace(c, img, card);
    drawHandBlockMask(c, card);
    c.addEventListener('click', e => {
      if (e.shiftKey) {
        hideHandPreview();
        showOverlay(img.src, true);
        return;
      }
      if (window.UF_ONLINE?.active && !UF_ONLINE.canAct()) return;
      if (state.phase === 'terrainPlacement') {
        if (state.terrainTurn === 'player') onPlayerHandClickTerrainPhase(idx);
        return;
      }
      if (state.selectedHand.has(idx)) state.selectedHand.delete(idx);
      else {
        if (card.nationalFaces) useHandActionFace(card, preferredNationalHandFace(card));
        state.selectedHand.add(idx);
      }
      renderHands();
      updateConfirmBtn();
      updateDecideBtn();
    });
    c.addEventListener('dblclick', () => { hideHandPreview(); showOverlay(card.img); });
    c.addEventListener('mouseenter', () => showHandPreview(c, card.img));
    c.addEventListener('mouseleave', hideHandPreview);
    ph.appendChild(c);
  });
  const backSrc = encPath('upfrontimages/地形カード/AD Back.gif');
  // 配置フェーズ中はAI手札を「配置可能な地形カード」と「その他」で色分け
  const aiInPlace = !window.UF_ONLINE?.active && state.phase === 'terrainPlacement';
  const aiCards = state.aiHand || [];
  for (let i = 0; i < state.aiHandCount; i++) {
    const c = document.createElement('div'); c.className = 'hand-card';
    if (aiInPlace && isInitialTerrainCard(aiCards[i], 'ai')) {
      c.classList.add('terrain-pickable');
    }
    const img = document.createElement('img');
    img.src = backSrc;
    img.style.width = '100%'; img.style.height = '100%'; img.style.objectFit = 'contain'; img.style.borderRadius = '4px';
    img.onerror = () => { c.textContent = '裏'; img.remove(); };
    c.appendChild(img);
    ah.appendChild(c);
  }
  // 残数バッジ
  const aiName = document.getElementById('ai-name');
  if (aiName && state.ai) {
    aiName.textContent = `${state.ai.flag} ${state.ai.name}  [手札 ${state.aiHandCount}]`;
  }
}

