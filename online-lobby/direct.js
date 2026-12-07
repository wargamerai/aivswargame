import { createDirectMatch } from './direct-match.mjs';

const query = new URLSearchParams(location.search);
const lang = query.get('lang') === 'ja' ? 'ja' : 'en';
const text = (english, japanese) => lang === 'ja' ? japanese : english;
const invite = new URLSearchParams(location.hash.slice(1)).get('direct-offer');
const role = invite === null ? 'host' : 'guest';
const games = {
  'war-at-sea': {
    title: 'War at Sea',
    page: '../海の戦い/index-6f3c9a82.html',
    sides: { allies: text('Allies', '連合軍'), axis: text('Axis', '枢軸軍') },
  },
  sail: {
    title: text('Wooden Ships & Iron Men', '帆船の戦い'),
    page: '../帆船の戦い/wsm_hub.html',
    home: '../帆船の戦い/sandbox-6f3c9a82.html',
    sides: { allies: text('Mars (Blue)', 'Mars（青）') },
  },
};
const gameId = Object.hasOwn(games, query.get('game')) ? query.get('game') : 'war-at-sea';
const game = games[gameId];
const setupUrl = new URL(location.pathname, location.href);
setupUrl.search = new URLSearchParams({ game: gameId, lang }).toString();
const find = id => document.getElementById(id);
const prepareForm = find('prepare-match');
const prepareButton = find('prepare-direct');
const nameInput = find('direct-name');
const saveInput = find('direct-save');
const codeSection = find('show-code');
const outgoingCode = find('outgoing-code');
const replyForm = find('accept-reply');
const replyInput = find('reply-code');
const replyButton = replyForm.querySelector('button[type="submit"]');
const retryButton = find('retry-direct');
const matchPanel = find('direct-match');
const matchNotice = find('match-notice');
let active;

document.documentElement.lang = lang;
if (lang === 'ja') {
  for (const element of document.querySelectorAll('[data-ja]')) element.textContent = element.dataset.ja;
}
document.title = game.title + ' | ' + text('Direct online play', '直接対戦');
find('direct-title').textContent = document.title;
find('direct-intro').textContent = role === 'host'
  ? text('Create an invitation link and send it to your opponent. Keep this tab open while you wait and play.',
    '招待リンクを作って相手に送ります。待機中と対戦中はこのタブを開いたままにしてください。')
  : text('Create a reply code and send it back to the host. Keep this tab open while you wait and play.',
    '返答コードを作り、招待してくれた相手に送り返します。待機中と対戦中はこのタブを開いたままにしてください。');
const back = new URL(game.home || game.page, location.href);
back.searchParams.set('lang', lang);
find('back-to-game').href = back.href;
find('back-to-game').closest('nav').setAttribute('aria-label', text('Game', 'ゲーム'));
const sideInput = find('direct-side');
for (const [side, label] of Object.entries(game.sides)) sideInput.add(new Option(label, side));
find('side-details').hidden = role === 'guest';
find('direct-resume').hidden = role === 'guest';
prepareButton.textContent = role === 'host'
  ? text('Create invitation link', '招待リンクを作成')
  : text('Create reply code', '返答コードを作成');
find('outgoing-label').textContent = role === 'host' ? text('Invitation link', '招待リンク') : text('Reply code', '返答コード');
prepareButton.disabled = false;

function say(message, error = false) {
  const status = find('direct-status');
  status.textContent = message;
  status.classList.toggle('error', error);
}

function reset() {
  const previous = active;
  active = null;
  previous?.close();
  codeSection.hidden = replyForm.hidden = retryButton.hidden = true;
  outgoingCode.value = replyInput.value = '';
  prepareButton.disabled = replyButton.disabled = false;
  say('');
}

function exit() {
  if (window.confirm(text('Leave this direct match?', 'この直接対戦を終了しますか？'))) {
    reset();
    location.assign(setupUrl.href);
  }
}

function launch(session, credentials) {
  if (active !== session) return;
  window.WAS_DIRECT_MATCH = {
    credentials,
    fetch: (path, options) => session.fetch(path, options),
    exit,
  };
  const url = new URL(game.page, location.href);
  url.search = new URLSearchParams({ lang, direct: '1', room: credentials.id });
  if (gameId === 'sail') {
    url.searchParams.set('online', '1');
    url.searchParams.set('lobbySeat', credentials.seat);
  } else {
    url.searchParams.set('seat', credentials.seat);
  }
  const frame = document.createElement('iframe');
  frame.title = text(game.title + ' match', game.title + ' 対戦画面');
  frame.src = url.href;
  matchNotice.hidden = true;
  matchPanel.append(frame);
  matchPanel.hidden = false;
  find('direct-setup').hidden = true;
  window.scrollTo(0, 0);
}

function newMatch() {
  let session;
  session = createDirectMatch({
    game: gameId, role, origin: location.origin,
    createTransport: settings => UF_ONLINE_TRANSPORT.create(settings),
    onStatus(state) {
      if (active !== session) return;
      if (state === 'disconnected' || state === 'closed' || state === 'failed') {
        const lost = state === 'disconnected';
        const message = lost
          ? text('Connection interrupted. Waiting to reconnect…', '接続が途切れました。再接続を待っています…')
          : text('The direct connection ended. Start a new invitation to continue.', '直接接続が切れました。続けるには新しい招待を作ってください。');
        if (matchPanel.hidden) {
          retryButton.hidden = false;
          say(message, !lost);
        } else {
          find('match-status').textContent = message;
          matchNotice.hidden = false;
        }
      } else if (state === 'connected') {
        matchNotice.hidden = true;
      }
    },
  });
  active = session;
  session.ready.then(credentials => launch(session, credentials), () => {
    if (active !== session || !matchPanel.hidden) return;
    say(text('Could not start the match. Start over and exchange new codes.', '対戦を開始できませんでした。やり直して新しいコードを交換してください。'), true);
    retryButton.hidden = false;
  });
  return session;
}

async function savedMatch() {
  const file = saveInput.files[0];
  if (!file) return undefined;
  if (file.size > 800 * 1024) throw new Error('invalid save');
  const save = JSON.parse(await file.text());
  if (save?.game !== gameId || save.version !== 1 ||
      save.format !== (gameId === 'sail' ? 'sail-online-save' : 'war-at-sea-online-save')) {
    throw new Error('invalid save');
  }
  return save;
}

saveInput.addEventListener('change', () => {
  find('side-details').hidden = !!saveInput.files[0];
});
prepareForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (active || prepareButton.disabled) return;
  const name = nameInput.value.trim();
  if (!name) {
    say(text('Enter your name.', '名前を入力してください。'), true);
    nameInput.focus();
    return;
  }
  prepareButton.disabled = true;
  say(text('Preparing the connection…', '接続を準備しています…'));
  let session;
  try {
    const save = await savedMatch();
    session = newMatch();
    if (role === 'host') {
      const code = await session.offer({ name, side: sideInput.value, save });
      if (active !== session) return;
      const url = new URL(setupUrl.href);
      url.hash = new URLSearchParams({ 'direct-offer': code }).toString();
      outgoingCode.value = url.href;
      replyForm.hidden = false;
      say(text('Send the invitation link, then paste the reply code here.', '招待リンクを送り、相手から届いた返答コードを入力してください。'));
    } else {
      const code = await session.answer({ code: invite, name });
      if (active !== session) return;
      outgoingCode.value = code;
      say(text('Send the reply code to the host and wait for the game to open.', '返答コードを招待した相手に送り、対戦画面が開くまで待ってください。'));
    }
    codeSection.hidden = retryButton.hidden = false;
  } catch {
    if (session && active !== session) return;
    reset();
    say(saveInput.files[0]
      ? text('Could not open this online save. Check the file and try again.', 'オンライン対戦の保存ファイルを確認して、やり直してください。')
      : text('Could not prepare the connection. Check the invitation or try again.', '接続を準備できませんでした。招待リンクを確認して、やり直してください。'), true);
  }
});

replyForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!active || replyButton.disabled) return;
  const session = active;
  replyButton.disabled = true;
  say(text('Connecting to your opponent…', '相手に接続しています…'));
  try {
    await session.acceptAnswer(replyInput.value.trim());
  } catch {
    if (active !== session) return;
    say(text('Check that the reply code matches the current invitation.', '現在の招待に対する返答コードか確認してください。'), true);
    replyButton.disabled = false;
  }
});
find('copy-direct').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(outgoingCode.value);
  } catch {
    outgoingCode.focus();
    outgoingCode.select();
  }
});
retryButton.addEventListener('click', reset);
find('exit-direct').addEventListener('click', exit);
window.addEventListener('pagehide', () => active?.close());
