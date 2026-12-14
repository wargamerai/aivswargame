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
      #was-room-chat .was-room-chat-original {display:block;font-size:11px;color:#8fa9c0;}
    `;
    document.head.append(css);
    const popCss = `
      body {margin:0;background:#10283d;color:#fff;font:15px/1.45 sans-serif;}
      #was-room-chat {box-sizing:border-box;height:100vh;display:flex;flex-direction:column;padding:8px;}
      #was-room-chat .was-room-chat-messages {flex:1;height:auto;}
      #was-room-chat .was-room-chat-original {font-size:12px;}
    `;

    let room = null;
    let cursor = 0;
    let polling = false;
    let sending = false;
    let pending = null;
    let loaded = false; // 最初の読み込みが済んだら、それ以降に来た発言で知らせる
    const published = new Set();

    // チャットを別窓に出す（閉じるか「ゲーム画面に戻す」で元の場所に戻る）
    const popButton = element('button', 'locBtn was-room-chat-pop', tr('チャットを別窓で開く', 'Open chat in a window'));
    popButton.type = 'button';
    panel.prepend(popButton);
    let popup = null;
    let home = null;
    function popOut() {
      if (popup && !popup.closed) { popup.focus(); return; }
      // 翻訳の準備はクリックしたこの画面でしかできないので、ここで全部の組み合わせを用意しておく
      for (const from of SUPPORTED) for (const to of SUPPORTED) if (from !== to) void translatorFor(from, to);
      void detectorReady();
      const w = window.open('', 'was-room-chat-window', 'popup,width=460,height=680');
      if (!w) { status.textContent = tr('別窓を開けませんでした。ポップアップを許可してください。', 'Could not open a window. Please allow pop-ups.'); return; }
      popup = w;
      w.document.title = tr('チャット', 'Chat');
      w.document.documentElement.lang = myLang;
      const style = w.document.createElement('style');
      style.textContent = css.textContent + popCss;
      w.document.head.append(style);
      home = { parent: panel.parentNode, next: panel.nextSibling };
      w.document.body.append(w.document.adoptNode(panel));
      popButton.textContent = tr('ゲーム画面に戻す', 'Back to the game');
      w.document.addEventListener('pointerdown', retryWaiting, true);
      w.addEventListener('pagehide', popIn);
      timeline.scrollTop = timeline.scrollHeight;
      input.focus();
    }
    function popIn() {
      if (!home) return;
      const { parent, next } = home;
      home = null;
      parent.insertBefore(document.adoptNode(panel), next && next.parentNode === parent ? next : null);
      popButton.textContent = tr('チャットを別窓で開く', 'Open chat in a window');
      const w = popup;
      popup = null;
      if (w && !w.closed) w.close();
      timeline.scrollTop = timeline.scrollHeight;
    }
    popButton.addEventListener('click', () => (home ? popIn() : popOut()));
    setInterval(() => { if (home && (!popup || popup.closed)) popIn(); }, 1000);
    window.addEventListener('pagehide', () => { if (popup && !popup.closed) popup.close(); });

    // 自動翻訳（日本語⇔英語）。Chrome の端末内翻訳を使う。
    // 送る時に訳して「原文 + 区切り + 訳文」で送るので、受け取る側は Chrome でなくても読める。
    // 送る側が訳せなかった発言は、受け取る側の Chrome で訳す。どちらも使えない時は原文のまま。
    const SEP = '\u2063';
    const SUPPORTED = ['ja', 'en', 'it'];
    // \u8a00\u8a9e\u5207\u66ff\u30dc\u30bf\u30f3\u3067\u9014\u4e2d\u304b\u3089\u5909\u3048\u3066\u3082\u3001\u3053\u3061\u3089\u3082\u8ffd\u5f93\u3059\u308b\uff08\u6bce\u56de\u8aad\u307f\u76f4\u3059\uff09
    function getMyLang() {
      try {
        const g = typeof LANG !== 'undefined' ? LANG : null;
        if (SUPPORTED.includes(g)) return g;
      } catch (e) {}
      const d = (document.documentElement.lang || '').slice(0, 2).toLowerCase();
      return SUPPORTED.includes(d) ? d : 'ja';
    }
    let myLang = getMyLang();
    const translators = {};
    let detectorPromise = null;
    function detectorReady() {
      if (!('LanguageDetector' in self)) return Promise.resolve(null);
      if (!detectorPromise) {
        detectorPromise = self.LanguageDetector.create()
          .catch(() => { detectorPromise = null; return null; });
      }
      return detectorPromise;
    }
    function langGuess(text) {
      if (/[\u3040-\u30ff\u3400-\u9fff]/.test(text)) return 'ja';
      return null;
    }
    async function langOf(text) {
      const g = langGuess(text);
      if (g) return g;
      const d = await detectorReady();
      if (!d) return 'en';
      try {
        const results = await d.detect(text);
        for (const r of results || []) {
          if (SUPPORTED.includes(r.detectedLanguage)) return r.detectedLanguage;
        }
      } catch (e) {}
      return 'en';
    }
    function translatorFor(from, to) {
      if (!('Translator' in self)) return Promise.resolve(null);
      const key = from + '>' + to;
      if (!translators[key]) {
        translators[key] = self.Translator.create({ sourceLanguage: from, targetLanguage: to })
          .catch(() => { delete translators[key]; return null; });
      }
      return translators[key];
    }
    async function translateFromTo(text, from, to) {
      if (from === to) return null;
      try {
        const t = await translatorFor(from, to);
        if (!t) return null;
        const out = (await t.translate(text)).trim();
        return out && out !== text ? out : null;
      } catch (e) {
        return null;
      }
    }
    async function translateText(text, to) {
      const from = await langOf(text);
      return translateFromTo(text, from, to);
    }
    function showPair(row, main, sub, label) {
      row.querySelector('.was-room-chat-text').textContent = main;
      row.querySelector('.was-room-chat-original')?.remove();
      if (sub) row.append(element('span', 'was-room-chat-original', label + sub));
    }
    const ORIGINAL_LABEL = { ja: '原文: ', en: 'Original: ', it: 'Originale: ' };
    const TRANSLATION_LABEL = { ja: '訳: ', en: 'Translation: ', it: 'Traduzione: ' };
    const originalLabel = () => ORIGINAL_LABEL[myLang] || ORIGINAL_LABEL.en;
    const translationLabel = () => TRANSLATION_LABEL[myLang] || TRANSLATION_LABEL.en;
    async function translateRow(row, text) {
      const out = await translateText(text, myLang);
      if (out) { showPair(row, out, text, originalLabel()); waitingRows.delete(row); }
      else {
        const from = await langOf(text);
        if (from !== myLang) waitingRows.add(row);
      }
    }
    // 受け取ったメッセージを分解：原文と、言語コード付きの訳文
    function parseMessage(text) {
      const parts = String(text).split(SEP);
      const original = (parts.shift() || '').trim();
      const translations = {};
      let legacy = '';
      for (const part of parts) {
        const trimmed = part.trim();
        const match = /^([a-z]{2}):([\s\S]*)$/.exec(trimmed);
        if (match && SUPPORTED.includes(match[1])) translations[match[1]] = match[2].trim();
        else if (!legacy) legacy = trimmed;
      }
      return { original, translations, legacy };
    }
    // 翻訳の準備（初回のダウンロード）にはクリックなどの操作が要るので、操作があったら訳し直す
    const waitingRows = new Set();
    let warmedUp = false;
    function retryWaiting() {
      if (!warmedUp) {
        warmedUp = true;
        void detectorReady();
        for (const from of SUPPORTED) for (const to of SUPPORTED) if (from !== to) void translatorFor(from, to);
      }
      for (const row of Array.from(waitingRows)) {
        waitingRows.delete(row);
        void translateRow(row, row.dataset.text);
      }
    }
    document.addEventListener('pointerdown', retryWaiting, true);
    if (!('Translator' in self)) status.textContent = tr('このブラウザでは自動翻訳を使えません（Chrome なら使えます）。', 'Automatic translation is not available in this browser (it works in Chrome).');

    async function showIncomingMessage(row, parsed, mine) {
      const { original, translations, legacy } = parsed;
      if (mine) { showPair(row, original, null); return; }
      const mineTranslation = translations[myLang];
      if (mineTranslation) { showPair(row, mineTranslation, original, originalLabel()); return; }
      // 言語コード無しの訳が付いていた場合（旧形式の送信）：相手の言語なら訳扱い
      if (legacy) {
        const srcGuess = langGuess(original);
        if (srcGuess && srcGuess === myLang) { showPair(row, original, legacy, translationLabel()); return; }
        // 相手の言語を推定し、相手言語で書かれていたら legacy はこちらの言語の可能性が高い
        const from = await langOf(original);
        if (from !== myLang) { showPair(row, legacy, original, originalLabel()); return; }
      }
      // 訳が無ければ、受け取り側で訳を試みる
      const from = await langOf(original);
      if (from === myLang) { showPair(row, original, null); return; }
      await translateRow(row, original);
    }
    // 言語切替で表示し直せるよう、各行の解析結果と所有情報を取っておく
    const rowInfo = new WeakMap();
    function ingest(incoming) {
      const atBottom = timeline.scrollHeight - timeline.scrollTop - timeline.clientHeight <= 24;
      for (const message of incoming) {
        if (!Number.isSafeInteger(message.seq) || published.has(message.seq)) continue;
        const row = element('div', 'was-room-chat-message');
        const parsed = parseMessage(message.text);
        row.append(
          element('strong', 'was-room-chat-author', seatName(message.seat) + ' ' + message.name),
          element('span', 'was-room-chat-text', parsed.original)
        );
        row.dataset.seq = String(message.seq);
        row.dataset.text = parsed.original;
        const mine = Boolean(room?.seat) && message.seat === room.seat;
        rowInfo.set(row, { parsed, mine });
        void showIncomingMessage(row, parsed, mine);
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
    // 言語切替（🌐ボタン等）を見張って、myLang と表示を更新する
    new MutationObserver(() => {
      const next = getMyLang();
      if (next === myLang) return;
      myLang = next;
      for (const row of Array.from(timeline.children)) {
        const info = rowInfo.get(row);
        if (info) void showIncomingMessage(row, info.parsed, info.mine);
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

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
      sending = true;
      send.disabled = true;
      status.textContent = '';
      try {
        if (pending?.raw !== text) {
          const clientId = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
            byte.toString(16).padStart(2, '0')).join('');
          // 対応言語（ja・en・it）のうち、自分以外の言語へ訳し、原文と一緒に送る。
          // 長くなり過ぎたら、まず自分の言語でない訳から順に落とす。
          const from = await langOf(text);
          const targets = SUPPORTED.filter(code => code !== from);
          const parts = [];
          for (const to of targets) {
            const out = await translateFromTo(text, from, to);
            if (out) parts.push(to + ':' + out);
          }
          let body = parts.length ? text + SEP + parts.join(SEP) : text;
          while (body.length > 600 && parts.length) {
            parts.pop();
            body = parts.length ? text + SEP + parts.join(SEP) : text;
          }
          pending = { raw: text, text: body, clientId };
        }
        const data = await request('/chat', 'POST', { text: pending.text, clientId: pending.clientId });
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
