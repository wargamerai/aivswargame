(function () {
  'use strict';

  function create({ modal, after, currentSeat, translate: tr, submit }) {
    const panel = document.createElement('section');
    panel.id = 'online-combat-plan';
    panel.hidden = true;
    after.after(panel);
    const css = document.createElement('style');
    css.textContent = `
      #online-combat-plan {flex-shrink:0; margin:3px 0 9px; padding:8px 10px; border:1px solid #688cab; border-radius:5px; background:#203e55; color:#fff;}
      #online-combat-plan p {margin:4px 0;}
      #online-combat-plan [data-plan-draft] {display:flex; flex-wrap:wrap; gap:4px 12px; max-height:16vh; overflow:auto; padding:0; margin:5px 0; list-style:none;}
      #online-combat-plan [data-plan-draft] li {padding:1px 5px; border-radius:3px; background:#132c42;}
      #online-combat-plan .plan-controls {display:flex; flex-wrap:wrap; align-items:center; gap:6px;}
      #online-combat-plan button {padding:4px 9px; font:inherit; background:#446780; color:#fff; border:1px solid #86a9bd; border-radius:4px; cursor:pointer;}
      #online-combat-plan [data-plan-confirm] {background:#e2bd65; color:#171106; font-weight:700;}
      #online-combat-plan button:disabled {opacity:.55; cursor:default;}
      .cs-row[data-online-plan-attacker] {background:#1a3a5a; border-left-color:#88ccff;}
      .cs-row[data-online-plan-target] {cursor:pointer; outline:2px solid #ffcc44; background:#2a3a5a;}
      .cs-row[data-online-plan-target]:is(:hover, :focus-visible) {background:#3a5a8a; outline-color:#ffff66;}
    `;
    document.head.append(css);
    let state = null;
    let values = [];
    let sending = false;
    let error = '';
    let rows = [];
    let listeners = new AbortController();

    const getPlan = () => state?.ownPlan;
    const locked = () => sending || state?.ready?.[currentSeat()];
    const canChoose = target => {
      const plan = getPlan();
      const shooter = plan?.shooters[values.length];
      if (!shooter || locked()) return false;
      if (shooter.choices && !shooter.choices.includes(target)) return false;
      if (plan.uniqueTargets && values.includes(target)) return false;
      return !plan.lockedTargets?.includes(target) || plan.unlockAfter.every(id => values.includes(id));
    };
    const shipRow = id => {
      const row = document.getElementById('cs-' + id);
      return row && modal.contains(row) ? row : null;
    };
    const element = (tag, text) => {
      const item = document.createElement(tag);
      if (text) item.textContent = text;
      return item;
    };
    const button = (label, attr, action) => {
      const control = element('button', label);
      control.type = 'button';
      control.setAttribute(attr, '');
      control.onclick = action;
      return control;
    };

    function choose(id) {
      if (!canChoose(id)) return;
      values.push(id);
      error = '';
      render();
    }

    async function confirm() {
      const plan = getPlan();
      if (!plan || locked() || values.length !== plan.shooters.length) return;
      const id = state.id;
      sending = true;
      error = '';
      render();
      try {
        await submit(id, values.slice());
        if (state?.id === id) state = { ...state, ready: { ...state.ready, [currentSeat()]: true } };
      } catch (failure) {
        if (state?.id === id) error = failure.message;
      } finally {
        if (state?.id === id) {
          sending = false;
          render();
        }
      }
    }

    function repaintRows() {
      listeners.abort();
      listeners = new AbortController();
      for (const row of rows) {
        for (const attr of ['data-online-plan-attacker', 'data-online-plan-target', 'role', 'tabindex', 'aria-label']) {
          row.removeAttribute(attr);
        }
      }
      rows = [];
      const plan = getPlan();
      const active = plan && !locked() && plan.shooters[values.length];
      if (!active || !modal.classList.contains('show')) return;
      const attacker = shipRow(active.id);
      if (attacker) {
        attacker.setAttribute('data-online-plan-attacker', '');
        rows.push(attacker);
      }
      if (plan.kind === 'groups') return;
      for (const target of plan.targets) {
        const row = shipRow(target.id);
        if (!row || !canChoose(target.id)) continue;
        row.setAttribute('data-online-plan-target', '');
        row.setAttribute('role', 'button');
        row.tabIndex = 0;
        row.setAttribute('aria-label', target.label);
        const options = { signal: listeners.signal };
        row.addEventListener('click', () => choose(target.id), options);
        row.addEventListener('keydown', event => {
          if (event.key !== ' ' && event.key !== 'Enter') return;
          event.preventDefault();
          choose(target.id);
        }, options);
        rows.push(row);
      }
    }

    function render() {
      const plan = getPlan();
      panel.hidden = !state?.id || !plan;
      panel.replaceChildren();
      repaintRows();
      if (panel.hidden) return;
      panel.append(element('strong', plan.title));
      const ownSeat = currentSeat();
      const otherSeat = ownSeat === 'allies' ? 'axis' : 'allies';
      const readiness = element('p',
        (state.ready[ownSeat] ? tr('自軍は決定済み', 'Your choices are confirmed') : tr('自軍は選択中', 'Choose your assignments'))
        + ' · ' + (state.ready[otherSeat] ? tr('相手は準備完了', 'Opponent is ready') : tr('相手は選択中', 'Opponent is choosing')));
      readiness.setAttribute('role', 'status');
      readiness.setAttribute('data-plan-readiness', '');
      panel.append(readiness);
      const labels = new Map(plan.targets.map(target => [target.id, target.label]));
      const draft = element('ol');
      draft.setAttribute('data-plan-draft', '');
      for (const [index, target] of values.entries()) {
        draft.append(element('li', plan.shooters[index].label + ' → ' + labels.get(target)));
      }
      if (draft.childElementCount) {
        panel.append(draft);
        draft.scrollTop = draft.scrollHeight;
      } else {
        panel.append(draft);
      }
      const active = plan.shooters[values.length];
      if (!locked() && active) {
        const hint = plan.kind === 'groups'
          ? tr('の割り当てを選んでください。', ' — choose an assignment.')
          : tr('の目標にする艦の行をクリックしてください。', ' — click the ship to target.');
        panel.append(element('p', active.label + hint));
      } else if (!locked()) {
        panel.append(element('p', tr('選択を確認して「決定」を押してください。', 'Review your choices, then select Confirm.')));
      }
      const controls = element('div');
      controls.className = 'plan-controls';
      if (plan.kind === 'groups' && active && !locked()) {
        for (const target of plan.targets) {
          if (!canChoose(target.id)) continue;
          const option = button(target.label, 'data-plan-group', () => choose(target.id));
          option.setAttribute('data-plan-group', target.id);
          controls.append(option);
        }
      }
      const undo = button(plan.kind === 'groups' ? tr('割り当てを1つ戻す', 'Undo assignment') : tr('目標を1つ戻す', 'Undo target'),
        'data-plan-undo', () => {
          if (locked() || !values.length) return;
          values.pop();
          error = '';
          render();
        });
      undo.disabled = locked() || !values.length;
      const commit = button(tr('決定', 'Confirm'), 'data-plan-confirm', () => void confirm());
      commit.disabled = locked() || values.length !== plan.shooters.length;
      controls.append(undo, commit);
      panel.append(controls);
      if (error) panel.append(element('p', error));
    }

    function update(next) {
      if (next?.id !== state?.id) {
        values = [];
        sending = false;
        error = '';
      }
      if (JSON.stringify(state) === JSON.stringify(next)) return;
      state = next;
      render();
    }
    return { update, repaintRows };
  }

  window.WAS_COMBAT_PLANS = { create };
})();
