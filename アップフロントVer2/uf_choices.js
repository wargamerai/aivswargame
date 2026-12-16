// Numbered game choices are displayed as buttons or, for multiple picks, checkboxes.
window.UF_CHOICES = (() => {
  let pending = null;

  function button(label) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = label;
    return node;
  }

  function content(node, option) {
    node.append(document.createTextNode(typeof option === 'string' ? option : option.label));
    if (typeof option !== 'string' && option.image) {
      const image = document.createElement('img');
      image.src = option.image;
      image.alt = '';
      node.append(image);
    }
  }

  function show(title, build, cancelLabel) {
    if (pending) return Promise.resolve(null);
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'uf-choice-dialog';
      const heading = document.createElement('h2');
      heading.textContent = title;
      dialog.setAttribute('aria-label', title);
      const options = document.createElement('div');
      options.className = 'uf-choice-options';
      const footer = document.createElement('div');
      footer.className = 'uf-choice-footer';
      const finish = value => {
        if (pending !== finish) return;
        pending = null;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(value);
      };
      pending = finish;
      const cancel = button(cancelLabel);
      footer.append(cancel);
      cancel.addEventListener('click', () => finish(null));
      dialog.addEventListener('cancel', event => {
        event.preventDefault();
        finish(null);
      });
      dialog.addEventListener('close', () => finish(null));
      build(options, footer, finish);
      dialog.append(heading, options, footer);
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  function one(title, items, cancelLabel = radioText('キャンセル', 'Cancel')) {
    return show(title, (options, footer, finish) => {
      for (const [index, item] of items.entries()) {
        const choice = button('');
        content(choice, item);
        choice.addEventListener('click', () => finish(index));
        options.append(choice);
      }
    }, cancelLabel);
  }

  function many(title, items, {
    min = 1, max = items.length, ordered = false, cancelLabel = radioText('キャンセル', 'Cancel'),
  } = {}) {
    return show(title, (options, footer, finish) => {
      const selected = new Set();
      const boxes = items.map(item => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        const caption = document.createElement('span');
        content(caption, item);
        const order = document.createElement('span');
        order.className = 'uf-choice-order';
        label.append(input, caption, order);
        options.append(label);
        return { input, order };
      });
      const confirm = button(radioText('確定', 'Confirm'));
      const refresh = () => {
        const picks = [...selected];
        confirm.disabled = picks.length < min || picks.length > max;
        boxes.forEach(({ input, order }, index) => {
          input.disabled = !input.checked && picks.length >= max;
          if (ordered) {
            const position = picks.indexOf(index);
            order.textContent = position < 0 ? '' : String(position + 1);
          }
        });
      };
      boxes.forEach(({ input }, index) => input.addEventListener('change', () => {
        if (input.checked) selected.add(index);
        else selected.delete(index);
        refresh();
      }));
      confirm.addEventListener('click', () => {
        if (!confirm.disabled) finish([...selected]);
      });
      footer.append(confirm);
      refresh();
    }, cancelLabel);
  }

  /** 1つ選ぶ。下に、選んだものに応じて変わる文（合計など）を出し、決定で確定する */
  function oneWithTotal(title, items, totalText, cancelLabel = radioText('キャンセル', 'Cancel')) {
    return show(title, (options, footer, finish) => {
      let picked = null;
      const total = document.createElement('div');
      total.className = 'uf-choice-total';
      const confirm = button(radioText('決定', 'Confirm'));
      const buttons = items.map((item, index) => {
        const choice = button('');
        content(choice, item);
        choice.addEventListener('click', () => { picked = index; refresh(); });
        options.append(choice);
        return choice;
      });
      const refresh = () => {
        buttons.forEach((b, i) => b.classList.toggle('uf-choice-picked', i === picked));
        total.textContent = totalText(picked);
        confirm.disabled = picked == null;
      };
      confirm.addEventListener('click', () => finish(picked));
      footer.prepend(confirm);
      footer.prepend(total);
      refresh();
    }, cancelLabel);
  }

  return { one, many, oneWithTotal, get active() { return pending !== null; }, cancel: () => pending?.(null) };
})();
