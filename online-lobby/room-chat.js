(function () {
  'use strict';

  function create({ container, request, translate: tr, seatName, collapsibleLog = false, onIncoming = null }) {
    function element(tag, className, text) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    }

    const panel = element('section');
    panel.id = 'was-room-chat';
    panel.setAttribute('aria-labelledby', 'was-room-chat-title');
    const title = collapsibleLog
      ? element('summary', '', tr('チャットログ', 'Chat log'))
      : element('h3', '', tr('チャット', 'Chat'));
    title.id = 'was-room-chat-title';
    const timeline = element('div', 'was-room-chat-messages');
    timeline.setAttribute('role', 'log');
    timeline.setAttribute('aria-label', tr('メッセージ', 'Messages'));
    timeline.tabIndex = 0;
    const hint = element('p', 'was-room-chat-hint', tr('観戦中はメッセージを読めます。', 'Spectators can read the messages.'));
    const form = element('form');
    form.hidden = true;
    const input = element('input');
    input.name = 'message';
    input.placeholder = tr('メッセージ', 'Message');
    input.setAttribute('aria-label', input.placeholder);
    input.maxLength = 300;
    input.autocomplete = 'off';
    const send = element('button', 'locBtn', tr('送信', 'Send'));
    send.type = 'submit';
    form.append(input, send);
    const status = element('p', 'was-room-chat-status');
    status.setAttribute('role', 'status');
    if (collapsibleLog) {
      const history = element('details', 'was-room-chat-history');
      history.open = true;
      history.append(title, timeline);
      panel.append(history);
    } else {
      panel.append(title, timeline);
    }
    panel.append(hint, form, status);
    container.prepend(panel);

    const css = element('style');
    css.textContent = `
      #was-room-chat {flex-basis:100%;min-width:0;}
      #was-room-chat [hidden] {display:none;}
      #was-room-chat .was-room-chat-messages {height:clamp(3rem,14vh,7rem);overflow-y:auto;overscroll-behavior:contain;background:#0d2032;}
      #was-room-chat .was-room-chat-message {padding:3px 5px;border-bottom:1px solid #28425b;overflow-wrap:anywhere;}
      #was-room-chat .was-room-chat-author {color:#b8d8f4;font-size:12px;display:block;}
      #was-room-chat form {display:flex;gap:6px;margin-top:5px;}
      #was-room-chat input {flex:1;min-width:0;padding:5px 7px;background:#0d2032;border:1px solid #6a8da8;color:#fff;font:inherit;border-radius:4px;}
      #was-room-chat .was-room-chat-hint {font-size:12px;color:#bdd2e6;}
      #was-room-chat .was-room-chat-status {font-size:12px;color:#ffd394;}
      #was-room-chat .was-room-chat-status:empty {display:none;}
    `;
    document.head.append(css);

    let room = null;
    let cursor = 0;
    let polling = false;
    let sending = false;
    let pending = null;
    let loaded = false; // 最初の読み込みが済んだら、それ以降に来た発言で知らせる
    const published = new Set();

    function ingest(incoming) {
      const atBottom = timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight <= 24;
      for (const message of incoming) {
        if (!Number.isSafeInteger(message.seq) || published.has(message.seq)) continue;
        const row = element('div', 'was-room-chat-message');
        row.append(
          element('strong', 'was-room-chat-author', seatName(message.seat) + ' ' + message.name),
          element('span', '', message.text)
        );
        row.dataset.seq = String(message.seq);
        const following = Array.from(timeline.children).find(item => Number(item.dataset.seq) > message.seq);
        timeline.insertBefore(row, following || null);
        published.add(message.seq);
      }
      while (timeline.childElementCount > 100) {
        const first = timeline.firstElementChild;
        published.delete(Number(first.dataset.seq));
        first.remove();
      }
      if (atBottom) timeline.scrollTop = timeline.scrollHeight;
    }

    async function poll() {
      if (!room || polling) return;
      polling = true;
      try {
        const data = await request('/chat?after=' + cursor);
        const fresh = loaded ? data.messages.filter(m => Number.isSafeInteger(m.seq) && !published.has(m.seq)) : [];
        ingest(data.messages);
        if (fresh.length && onIncoming) onIncoming(fresh); // 開いた時の既読分では鳴らさない
        cursor = Math.max(cursor, data.cursor);
        loaded = true;
      } catch {
        // Resume the read from the last cursor after a connection interruption.
      } finally {
        polling = false;
      }
    }

    function updateRoom(next) {
      const first = !room;
      room = next;
      form.hidden = !room?.seat;
      hint.hidden = Boolean(room?.seat);
      if (first && room) void poll();
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (sending || !room?.seat) return;
      const text = input.value.trim();
      if (!text) return;
      if (pending?.text !== text) {
        const clientId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
          byte.toString(16).padStart(2, '0')).join('');
        pending = { text, clientId };
      }
      sending = true;
      send.disabled = true;
      status.textContent = '';
      try {
        const data = await request('/chat', 'POST', pending);
        ingest([data.message]);
        if (input.value.trim() === text) input.value = '';
        pending = null;
        void poll();
      } catch (error) {
        status.textContent = error.message || tr('送信できませんでした。', 'Could not send the message.');
      } finally {
        sending = false;
        send.disabled = false;
      }
    });

    setInterval(poll, 1400);
    return { updateRoom };
  }

  window.WAS_ROOM_CHAT = { create };
})();
