(function () {
  'use strict';

  const tags = new Set(['div', 'span', 'img', 'b', 'strong', 'small', 'br']);
  const styles = new Set(['background', 'background-color', 'border', 'border-color', 'border-radius',
    'color', 'display', 'flex', 'flex-wrap', 'font-size', 'font-weight', 'gap', 'height',
    'margin', 'margin-left', 'margin-right', 'margin-top', 'min-width', 'opacity', 'outline',
    'padding', 'text-align', 'white-space', 'width']);
  const footerIds = ['combatFlowBtn', 'airAttackBtn', 'combatConfirmBtn', 'roundEndBtn', 'combatCloseBtn'];
  function serialize(node) {
    if (node.nodeType === Node.TEXT_NODE) return { tag: 'text', text: node.textContent };
    const tag = node.localName;
    if (!tags.has(tag) || node.hasAttribute('data-combat-private') || node.style.display === 'none') return null;
    const view = { tag };
    if (/^cs-[a-z0-9_-]+$/i.test(node.id)) view.id = node.id;
    if (typeof node.className === 'string' && node.className) view.className = node.className;
    if (node.title) view.title = node.title;
    if (tag === 'img') {
      view.src = node.getAttribute('src');
      return view;
    }
    view.style = Array.from(node.style).filter(key => styles.has(key))
      .map(key => key + ':' + node.style.getPropertyValue(key)).join(';');
    if (node.childElementCount) view.children = Array.from(node.childNodes, serialize).filter(Boolean);
    else view.text = node.textContent;
    return view;
  }
  function createNode(item) {
    if (item.tag === 'text') return document.createTextNode(item.text);
    const tag = tags.has(item.tag) ? item.tag : 'span';
    const el = document.createElement(tag);
    if (item.id && /^cs-[a-z0-9_-]+$/i.test(item.id)) el.id = item.id;
    if (item.className) el.className = item.className;
    if (item.title) el.title = item.title;
    if (tag === 'img') {
      const src = item.src;
      if (typeof src === 'string' && /^images\/[\p{L}\p{M}\p{N} ._()+/-]+\.(gif|png|jpg|jpeg|webp)$/iu.test(src)
          && !src.split('/').includes('..')) el.src = src;
      el.alt = item.title || '';
    }
    if (item.style) {
      for (const declaration of item.style.split(';')) {
        const [key, value] = declaration.split(':', 2);
        if (styles.has(key) && /^[#(),.%+\-\w ]+$/u.test(value || '') && !/url|expression|var\(/i.test(value)) {
          el.style.setProperty(key, value);
        }
      }
    }
    if (item.children) el.append(...item.children.map(createNode));
    else if (item.text) el.textContent = item.text;
    return el;
  }

  function create({ request, currentRoom, translate, seatName, reportError, pushed = () => false }) {
    const get = id => document.getElementById(id);
    const modal = get('combatModal');
    const columns = { allies: get('alliesShipList'), axis: get('axisShipList') };
    const flash = get('combatOverlayFlash');
    const decisionBox = document.createElement('section');
    decisionBox.className = 'shared-combat-choice';
    decisionBox.hidden = true;
    decisionBox.setAttribute('aria-live', 'polite');
    get('aiDecisionLabel').after(decisionBox);
    // 見ている側に、相手が振ったダイスと結果を出す（2026-12-18：見ている側はダイスも結果も分からなかった）
    const diceBox = document.createElement('section');
    diceBox.className = 'shared-combat-dice';
    diceBox.hidden = true;
    diceBox.setAttribute('aria-live', 'polite');
    decisionBox.after(diceBox);
    let diceCursor = 0;
    let diceReset = 0;
    let diceRows = [];
    function renderDice() {
      const room = currentRoom();
      const show = !isActive(room) && diceRows.length > 0 && modal.classList.contains('show');
      diceBox.hidden = !show;
      if (!show) return;
      const head = document.createElement('strong');
      head.textContent = translate('ダイスと結果', 'Dice and results');
      const list = document.createElement('div');
      list.className = 'shared-combat-dice-list';
      for (const event of diceRows.slice(-8)) {
        const row = document.createElement('div');
        const who = event.target ? event.actor + ' → ' + event.target : event.actor;
        const dice = event.rolls.map(roll => (roll.kind === 'damage' ? translate('損害', 'dmg ') : '') + '⚂' + roll.value).join(' ');
        row.textContent = (event.phase ? event.phase + '：' : '') + who + '　' + dice + (event.result ? '　→ ' + event.result : '');
        list.appendChild(row);
      }
      diceBox.replaceChildren(head, list);
      list.scrollTop = list.scrollHeight;
    }
    async function readDice() {
      const data = await request('/dice?after=' + diceCursor);
      if (Number.isSafeInteger(data.resetCursor) && data.resetCursor > diceReset) {
        // 戦闘がやり直しになったときは、取り消された目を消す
        diceReset = data.resetCursor;
        diceRows = diceRows.filter(event => event.seq < diceReset);
      }
      for (const event of data.events || []) {
        if (event.seq > diceCursor && !diceRows.some(row => row.seq === event.seq)) diceRows.push(event);
      }
      diceRows = diceRows.slice(-40);
      if (Number.isSafeInteger(data.cursor)) diceCursor = Math.max(diceCursor, data.cursor);
      renderDice();
    }
    const planEditor = window.WAS_COMBAT_PLANS.create({
      modal, after: decisionBox, currentSeat: () => currentRoom()?.seat,
      translate, submit: (planId, values) => request('/plan-answer', 'POST', { planId, values }),
    });
    const css = document.createElement('style');
    css.textContent = `
      .shared-combat-choice {margin:5px 0 9px; padding:8px 10px; border:1px solid #688cab; border-radius:5px; background:#203e55; color:#fff;}
      .shared-combat-selection {margin-top:6px; display:flex; flex-wrap:wrap; gap:5px; max-height:25vh; overflow:auto;}
      .shared-combat-selection button {padding:5px 9px; font:inherit; background:#446780; border:1px solid #86a9bd; border-radius:4px; color:#fff; cursor:pointer;}
      .shared-combat-selection button:disabled {opacity:.63; cursor:default;}
      .shared-combat-dice {margin:5px 0 9px; padding:6px 10px; border:1px solid #c9a23a; border-radius:5px; background:#2b2a18; color:#ffe9a8;}
      .shared-combat-dice-list {max-height:9.5em; overflow:auto; font-size:14px; line-height:1.45;}
      .shared-combat-dice-list > div:last-child {color:#fff; font-weight:bold;}
    `;
    document.head.appendChild(css);
    let seq = 0;
    let localId = 0;
    let publicDecision = null;
    let localChoice = null;
    let inboundPrompt = null;
    let frame = null;
    let renderedChoices = '';
    let blockedKey = null;
    let mirrorOn = false;
    let sentFrame = '';
    let publishedVisible = false;
    let publishPending = false;
    let publishTimer = null;
    let publishing = Promise.resolve();
    let reading = false;
    const renderedColumns = {};
    const targetRows = new Set();
    let targetListeners = new AbortController();

    const isActive = room => !!room?.seat && room.seat === room.activeSeat;
    const inBattle = room => room?.snapshot?.vars?.phaseIdx === 6 && room.snapshot.vars.combatInProgress === true;
    const canPublish = () => {
      const room = currentRoom();
      return isActive(room) && room.status === 'playing' && inBattle(room);
    };
    function snapshot() {
      const visible = modal.classList.contains('show');
      if (!visible) return { visible: false };
      return {
        visible, title: get('combatTitle').textContent, phase: get('phaseLabel').textContent,
        notice: get('aiDecisionLabel').textContent,
        flash: flash.classList.contains('show') ? flash.textContent : '',
        allies: Array.from(columns.allies.childNodes, serialize).filter(Boolean),
        axis: Array.from(columns.axis.childNodes, serialize).filter(Boolean),
        controls: footerIds.flatMap(id => {
          const button = get(id);
          return button.style.display === 'none' ? [] : [{ id, label: button.textContent }];
        }),
        ...(publicDecision ? { decision: publicDecision } : {}),
      };
    }
    function schedulePublish() {
      if (!canPublish() && !publishedVisible) return;
      publishPending = true;
      if (publishTimer === null) {
        publishTimer = setTimeout(() => {
          publishTimer = null;
          void flush();
        }, 80);
      }
    }
    function flush() {
      if (publishTimer !== null) clearTimeout(publishTimer);
      publishTimer = null;
      if (!publishPending && !canPublish() && !publishedVisible) return publishing;
      publishPending = false;
      publishing = publishing.catch(() => {}).then(async () => {
        const room = currentRoom();
        if (!isActive(room) || (!canPublish() && !publishedVisible)) return;
        const view = canPublish() ? snapshot() : { visible: false };
        if (!view.visible && !publishedVisible) return;
        const serialized = JSON.stringify(view);
        if (serialized === sentFrame) return;
        try {
          const response = await request('/combat-view', 'POST', { revision: room.revision, frame: view });
          sentFrame = serialized;
          publishedVisible = view.visible;
          seq = Math.max(seq, response.seq);
        } catch (error) {
          // A checkpoint can advance while this frame is in flight. Send the latest one again.
          if (error.status !== 409) reportError(error);
          else if (currentRoom()?.revision !== room.revision) schedulePublish();
        }
      });
      return publishing;
    }

    function clearTargetRows() {
      targetListeners.abort();
      targetListeners = new AbortController();
      for (const row of targetRows) {
        for (const name of ['data-online-target', 'role', 'tabindex', 'aria-label']) row.removeAttribute(name);
      }
      targetRows.clear();
    }

    function renderChoices(rowsChanged = false) {
      const room = currentRoom();
      const decision = isActive(room) ? publicDecision : frame?.decision;
      const ownLocal = decision?.key === localChoice?.key ? localChoice : null;
      const ownRemote = decision?.key === inboundPrompt?.id ? inboundPrompt : null;
      const choices = ownLocal?.options || ownRemote?.options;
      const question = ownLocal?.question || ownRemote?.question || decision?.question;
      const labels = choices ? choices.map(choice => choice.label) : (decision?.labels || []);
      const enabled = Boolean(choices && decision?.key !== blockedKey && room?.seat === decision?.seat);
      const signature = JSON.stringify([decision?.key, question, choices || labels, enabled]);
      if (signature === renderedChoices && !rowsChanged) return;
      renderedChoices = signature;
      clearTargetRows();
      decisionBox.hidden = !decision;
      decisionBox.replaceChildren();
      if (!decision) return;
      const title = document.createElement('strong');
      title.textContent = translate(seatName(decision.seat) + 'が選択', seatName(decision.seat) + ' chooses');
      const line = document.createElement('div');
      line.textContent = question;
      decisionBox.append(title, line);
      if (!labels.length) return;
      async function answer(index) {
        if (!enabled || blockedKey === decision.key) return;
        blockedKey = decision.key;
        renderChoices();
        try {
          if (ownLocal) ownLocal.choose(choices[index].value);
          else await request('/answer', 'POST', { promptId: ownRemote.id, value: choices[index].value });
        } catch (error) {
          blockedKey = null;
          renderChoices();
          reportError(error);
        }
      }
      const buttons = document.createElement('div');
      buttons.className = 'shared-combat-selection';
      labels.forEach((label, index) => {
        const value = choices?.[index]?.value;
        const target = typeof value === 'string' && /^ship:[a-z0-9_-]+$/i.test(value)
          ? get('cs-' + value.slice(5)) : null;
        if (target && modal.contains(target)) {
          if (!enabled) return;
          target.setAttribute('data-online-target', '');
          target.setAttribute('role', 'button');
          target.tabIndex = 0;
          target.setAttribute('aria-label', label);
          const listenerOptions = { signal: targetListeners.signal };
          target.addEventListener('click', () => void answer(index), listenerOptions);
          target.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            void answer(index);
          }, listenerOptions);
          targetRows.add(target);
          return;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.disabled = !enabled;
        button.onclick = () => void answer(index);
        buttons.appendChild(button);
      });
      if (buttons.childElementCount) decisionBox.appendChild(buttons);
    }
    function setDecision(side, question, options, { choose, key = 'local-' + ++localId, private: privateChoice } = {}) {
      localChoice = choose ? { key, question, options, choose } : null;
      publicDecision = { key, seat: side,
        question: privateChoice ? translate('選択を待っています', 'Waiting for a decision') : question,
        labels: privateChoice ? [] : options.map(option => option.label),
      };
      renderChoices();
      schedulePublish();
    }
    function clearDecision() {
      publicDecision = null;
      localChoice = null;
      renderChoices();
      schedulePublish();
    }
    function paint() {
      if (isActive(currentRoom())) return;
      if (!frame?.visible) {
        // 相手の戦闘が終わっても、最後の画面は残して、見る人が「閉じる」を押すまで消さない（2026-12-17：すぐ消えて読めない）
        // keep the last battle screen until the viewer closes it
        if (mirrorOn) {
          flash.classList.remove('show');
          showHoldClose();
        }
        mirrorOn = false;
        renderChoices();
        return;
      }
      hideHoldClose();
      const opening = !modal.classList.contains('show');
      mirrorOn = true;
      modal.classList.add('show');
      modal.setAttribute('data-shared-view', String(seq));
      get('combatTitle').textContent = frame.title;
      get('phaseLabel').textContent = frame.phase;
      get('aiDecisionLabel').textContent = frame.notice;
      flash.classList.toggle('show', Boolean(frame.flash));
      flash.textContent = frame.flash || '';
      let rowsChanged = false;
      for (const side of Object.keys(columns)) {
        const data = JSON.stringify(frame[side]);
        if (data === renderedColumns[side]) continue;
        renderedColumns[side] = data;
        const scrollTop = columns[side].scrollTop;
        columns[side].replaceChildren(...frame[side].map(createNode));
        columns[side].scrollTop = scrollTop;
        rowsChanged = true;
      }
      for (const id of footerIds) {
        const item = frame.controls.find(control => control.id === id);
        const button = get(id);
        button.style.display = item ? 'inline-block' : 'none';
        if (item) button.textContent = item.label;
        button.disabled = true;
      }
      renderChoices(rowsChanged);
      renderDice();
      if (rowsChanged || opening) planEditor.repaintRows();
    }
    let holdBtn = null;
    function showHoldClose() {
      if (!modal.classList.contains('show')) return;
      if (!holdBtn) {
        holdBtn = document.createElement('button');
        holdBtn.type = 'button';
        holdBtn.className = 'was-hold-close';
        holdBtn.style.cssText = 'display:block;margin:10px auto;padding:6px 18px;font:inherit;font-weight:bold;background:#e8a317;color:#102b42;border:none;border-radius:4px;cursor:pointer;';
        holdBtn.addEventListener('click', () => { hideHoldClose(); modal.classList.remove('show'); modal.removeAttribute('data-shared-view'); });
      }
      holdBtn.textContent = translate('戦闘は終わりました。閉じる', 'The battle is over. Close');
      const box = modal.querySelector('.modal-box, .combat-box') || modal.firstElementChild || modal;
      box.appendChild(holdBtn);
    }
    function hideHoldClose() { if (holdBtn && holdBtn.parentNode) holdBtn.remove(); }
    let lastPoll = 0;
    async function poll(force = false) {
      if (reading || isActive(currentRoom()) || !currentRoom() || currentRoom().status === 'waiting') return;
      if (!inBattle(currentRoom()) && !mirrorOn) return;
      // 知らせが届く時は、知らせのたびに読む。届かない時だけ、短い間隔で見に行く
      if (!force && pushed() && Date.now() - lastPoll < 2500) return;
      lastPoll = Date.now();
      reading = true;
      try {
        const next = await request('/combat-view?after=' + seq);
        if (!isActive(currentRoom()) && Object.hasOwn(next, 'frame') && next.seq >= seq) {
          seq = next.seq;
          frame = next.frame;
          paint();
        }
        await readDice().catch(() => {});
      } catch {
        // The next poll retries without discarding the last frame.
      } finally {
        reading = false;
      }
    }
    function updateRoom(prompt) {
      inboundPrompt = prompt;
      if (!inBattle(currentRoom()) && mirrorOn) {
        frame = null;
        paint();
      }
      if (isActive(currentRoom()) && mirrorOn) {
        mirrorOn = false;
        if (!modal.getAttribute('data-shared-view')) return;
        modal.removeAttribute('data-shared-view');
        modal.classList.remove('show');
        flash.classList.remove('show');
        for (const id of footerIds) get(id).disabled = false;
      }
      if (isActive(currentRoom())) renderChoices();
      else paint();
      if (canPublish()) schedulePublish();
    }
    const watch = new MutationObserver(schedulePublish);
    const options = { attributes: true, attributeFilter: ['class', 'style', 'disabled', 'src', 'title'],
      childList: true, characterData: true, subtree: true };
    watch.observe(modal, options);
    watch.observe(flash, options);
    setInterval(poll, 160);
    return { updateRoom, setDecision, clearDecision, flush, poll: () => poll(true), updatePlan: planEditor.update, isCombat: () => inBattle(currentRoom()) };
  }

  window.WAS_COMBAT_VIEW = { create };
})();
