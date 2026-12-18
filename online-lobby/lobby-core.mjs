const sideNames = ['allies', 'axis'];
const roomIdLength = 16;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
const base64UrlReplacements = { '+': '-', '/': '_', '=': '' };
const saveFormat = 'war-at-sea-online-save';
const upFrontSaveFormat = 'up-front-online-save';
const upFrontCheckpointLimit = 2 * 1024 * 1024;
const recentDiceLimit = 100;
const recentChatLimit = 100;
// チャット1件の上限。原文300文字に、送る側が付ける訳（最大2言語）を足しても収まる長さ
const chatTextLimit = 1000;
const combatTags = new Set(['div', 'span', 'img', 'b', 'strong', 'small', 'br']);
const combatClasses = new Set([
  'dice', 'hit', 'dis', 'miss', 'dmg', 'rolling', 'flash', 'firing', 'target', 'sunk',
  'disabled', 'protected', 'selectable', 'result-label',
]);
const combatStyleProperties = new Set([
  'background', 'background-color', 'border', 'border-color', 'border-radius', 'border-style',
  'border-width', 'box-shadow', 'color', 'display', 'font-size', 'font-weight', 'height',
  'letter-spacing', 'line-height', 'margin', 'margin-left', 'margin-right', 'max-height',
  'max-width', 'min-height', 'min-width', 'opacity', 'outline', 'padding', 'text-align',
  'text-shadow', 'vertical-align', 'white-space', 'width',
]);
const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);
const boardVariables = [
  'currentTurn', 'phaseIdx', 'humanSide', 'aiSide', 'italySurrendered',
  'optionRules', 'convoyOpenSides', 'alliedTargetMode', 'alliedFireStyle', 'alliedOpening',
  'poc', 'pocAtTurnStart', 'pocTurnDelta', 'lastTurnPocGain', 'medAxisStreak', 'italyHeldMed4',
  'convoyPocPending', 'convoyPocLog', 'seaControl', 'retreatedSeas', 'combatDone', 'lbaUsed',
  'axisLbaChecked', 'pendingAxisDisabledForUI', 'combatLog', 'alliedTargetModeLog',
  'alliedPostureLog', 'gameResigned', 'gameId', 'onlineSetup', 'hasEnded', 'combatInProgress',
  'alliedLbaSelection', 'alliedLbaReady', 'optionRulesLocked', 'eventLog',
];
const reportFields = ['turns', 'start', 'before', 'combat', 'lba', 'shots', 'sea'];

class RequestError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fromBase64Url(value) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), character => character.charCodeAt(0));
}

function toBase64Url(bytes) {
  let characters = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    characters += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(characters).replace(/[+/=]/g, character => base64UrlReplacements[character]);
}

function collectBytes(parts, length) {
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

function showJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(JSON.stringify(payload));
  return true;
}

function verifyOrigin(req) {
  const { origin, host } = req.headers;
  // JSON API writes and bearer requests originate from the page on this server.
  if (req.headers['sec-fetch-site'] === 'cross-site') {
    throw new RequestError(403, 'originForbidden', '別のサイトからは操作できません。');
  }
  if (!origin) return;
  let source;
  try { source = new URL(origin); } catch { /* invalid or opaque origin */ }
  if (!source || !['https:', 'http:'].includes(source.protocol) || source.host !== host) {
    throw new RequestError(403, 'originForbidden', '別のサイトからは操作できません。');
  }
}

async function readBody(req, limit = 16 * 1024) {
  const length = Number(req.headers['content-length']);
  if (length > limit) {
    req.resume();
    throw new RequestError(413, 'messageTooLarge', '送信データが大きすぎます。');
  }
  const parts = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes <= limit) parts.push(chunk);
  }
  if (bytes > limit) throw new RequestError(413, 'messageTooLarge', '送信データが大きすぎます。');
  if (bytes === 0) return {};
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
    throw new RequestError(415, 'jsonRequired', 'JSON形式で送ってください。');
  }
  try {
    const value = JSON.parse(textDecoder.decode(collectBytes(parts, bytes)));
    if (isRecord(value)) return value;
  } catch { /* report invalid JSON uniformly */ }
  throw new RequestError(400, 'invalidJson', '送信データを読み取れませんでした。');
}

function publicSnapshot(data) {
  if (!isRecord(data) || data.game !== 'war-at-sea' || data.version !== 1 ||
      !Array.isArray(data.ships) || !data.ships.length || data.ships.length > 250 ||
      !isRecord(data.vars)) {
    throw new RequestError(400, 'invalidSnapshot', 'War at Seaの盤面データが正しくありません。');
  }
  const { currentTurn, phaseIdx } = data.vars;
  if (!Number.isInteger(currentTurn) || currentTurn < 1 || currentTurn > 8 ||
      !Number.isInteger(phaseIdx) || phaseIdx < 1 || phaseIdx > 9) {
    throw new RequestError(400, 'invalidSnapshot', 'ターンまたはフェイズが正しくありません。');
  }
  const ids = new Set();
  for (const ship of data.ships) {
    const file = ship?.file;
    if (!isRecord(ship) || typeof ship.id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(ship.id) ||
        ids.has(ship.id) || (ship.side !== undefined && !sideNames.includes(ship.side)) ||
        (file !== undefined && (typeof file !== 'string' || !/^[\p{L}\p{M}\p{N}_ .()+/-]+\.(?:gif|png|jpe?g|webp)$/iu.test(file) ||
         file.split('/').some(segment => !segment || segment === '.' || segment === '..')))) {
      throw new RequestError(400, 'invalidSnapshot', '艦船データが正しくありません。');
    }
    ids.add(ship.id);
  }
  const select = (object, fields) => Object.fromEntries(fields.filter(key => Object.hasOwn(object, key)).map(key => [key, object[key]]));
  const snapshot = {
    ...select(data, ['game', 'version', 'savedAt', 'ships']),
    vars: select(data.vars, boardVariables),
  };
  if (isRecord(data.rep)) snapshot.rep = select(data.rep, reportFields);
  if (!isSafeBoardValue(snapshot)) {
    throw new RequestError(400, 'invalidSnapshot', '盤面に無効な文字または項目が含まれています。');
  }
  return snapshot;
}

function isSafeBoardValue(value, depth = 0) {
  if (depth > 16) return false;
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  // The existing game renders some fields into HTML and inline attribute values.
  if (typeof value === 'string') return value.length <= 4096 && !/[<>"'&`\\\u0000-\u001f\u007f]/.test(value);
  if (Array.isArray(value)) return value.length <= 2000 && value.every(item => isSafeBoardValue(item, depth + 1));
  if (!isRecord(value)) return false;
  return Object.entries(value).every(([key, item]) =>
    /^[\p{L}\p{N}_ -]{1,96}$/u.test(key) && !unsafeKeys.has(key) && isSafeBoardValue(item, depth + 1));
}

const supportedGames = new Map([
  ['war-at-sea', { scenarios: new Set(['standard']), snapshot: publicSnapshot }],
  ['up-front', { scenarios: new Set(['standard']) }],
]);

function validateText(value, limit, code, message, multiline = false) {
  if (typeof value !== 'string') throw new RequestError(400, code, message);
  const text = value.trim().normalize('NFC');
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/;
  if (!text || text.length > limit || controls.test(text)) {
    throw new RequestError(400, code, message);
  }
  return text;
}

function validateComment(value = '') {
  const invalid = () => new RequestError(400, 'invalidComment', 'コメントは160文字以内で入力してください。');
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) throw invalid();
  const text = value.trim().normalize('NFC');
  if (text.length > 160) throw invalid();
  return text;
}

function finishedSnapshot(snapshot) {
  return Boolean(snapshot.vars.hasEnded || snapshot.vars.gameResigned);
}

function restoredRoom(save) {
  const invalid = () => new RequestError(400, 'invalidSave', 'War at Seaのオンラインセーブを確認してください。');
  if (!isRecord(save) || save.format !== saveFormat || save.version !== 1 ||
      save.game !== 'war-at-sea' || !supportedGames.get(save.game).scenarios.has(save.scenario) ||
      !sideNames.includes(save.seat) || !sideNames.includes(save.activeSeat) ||
      typeof save.savedAt !== 'string' || save.savedAt.length !== 24 || !Number.isFinite(Date.parse(save.savedAt)) ||
      new Date(save.savedAt).toISOString() !== save.savedAt) throw invalid();
  const snapshot = supportedGames.get(save.game).snapshot(save.snapshot);
  const { combatInProgress, phaseIdx } = snapshot.vars;
  if (finishedSnapshot(snapshot) || (combatInProgress && phaseIdx !== 6)) throw invalid();
  return {
    game: save.game, scenario: save.scenario, seat: save.seat, activeSeat: save.activeSeat,
    name: validateText(save.name, 40, 'invalidName', '名前は1〜40文字で入力してください。'),
    comment: validateComment(save.comment), snapshot,
  };
}

// アップフロントで募集者が先に決めたシナリオと陣営は、コメントの頭に見えない印で付けてロビーの一覧に出す
// （Firebase の部屋一覧の欄を増やさずに済むようにするため。ロビーは印を読んで表示し、印そのものは見せない）
const presetMark = '\u2063';
const presetPattern = /^[A-Za-z0-9_]{1,12}\|[a-z]{2,8}>[a-z]{2,8}\|(day|night)$/;
function listedComment(room) {
  if (!room.preset) return room.comment;
  const head = presetMark + 'uf:' + room.preset + presetMark;
  return (head + room.comment).slice(0, 160);
}

function publicRoom(room) {
  return {
    id: room.id,
    game: room.game,
    scenario: room.scenario,
    name: room.name,
    comment: listedComment(room),
    status: room.status,
    seats: Object.fromEntries(sideNames.map(side => [
      side, room.seats[side] ? { name: room.seats[side].name } : null,
    ])),
  };
}

function roomDetail(room, seat) {
  const detail = {
    ...publicRoom(room),
    seat,
    hostSeat: room.hostSeat,
    activeSeat: room.activeSeat,
    revision: room.revision,
    snapshot: room.snapshot,
  };
  if (seat === room.hostSeat && room.upFront?.restored) detail.restored = true;
  if (room.upFront && seat) {
    // アップフロント：部屋の中で陣営とシナリオを決めるための情報（参加者だけに見せる）
    detail.prepared = Boolean(room.upFront.signal.offer);
    detail.started = Boolean(room.upFront.spectator.view);
    detail.phase = room.upFront.spectator.view?.phase || null;
    detail.preset = room.preset || null;
    detail.proposal = room.upFront.proposal || null;
  }
  // いま相手が何をしているか（修理を選んでいる、など）。相手の画面に出す
  if (room.activity?.text) detail.activity = { seat: room.activity.seat, text: room.activity.text };
  if (room.prompt && (seat === room.activeSeat || (seat === room.prompt.seat && !room.prompt.answered))) {
    const { id, question, options, answer } = room.prompt;
    detail.prompt = { id, seat: room.prompt.seat, question, options };
    if (room.prompt.form) detail.prompt.form = room.prompt.form;
    if (seat === room.activeSeat && room.prompt.answered) detail.prompt.answer = answer;
  }
  return detail;
}

function requestSeat(req, room) {
  const auth = req.headers.authorization;
  if (!auth) return null;
  const seat = sideNames.find(side => room.seats[side] && auth === 'Bearer ' + room.seats[side].token);
  if (!seat) throw new RequestError(401, 'invalidToken', 'この部屋の参加情報が無効です。');
  return seat;
}

function requireActive(room, seat, revision) {
  if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが操作できます。');
  if (seat !== room.activeSeat) throw new RequestError(403, 'notActiveSeat', 'いまは相手の手番です。');
  if (revision !== room.revision) throw new RequestError(409, 'staleRevision', '盤面が更新されました。最新の盤面を読み込み直してください。');
}

function needPlaying(room) {
  if (room.status !== 'playing') throw new RequestError(409, 'notPlaying', 'この部屋では対戦中の操作ができません。');
}

function promptOptions(given) {
  if (!Array.isArray(given) || !given.length || given.length > 120) {
    throw new RequestError(400, 'invalidPrompt', '選択肢の数が正しくありません。');
  }
  const values = new Set();
  return given.map(option => {
    const value = option?.value;
    const validValue = (typeof value === 'string' && value.length <= 512) ||
      (typeof value === 'number' && Number.isFinite(value)) || typeof value === 'boolean';
    if (!validValue || values.has(value)) {
      throw new RequestError(400, 'invalidPrompt', '選択肢が正しくありません。');
    }
    values.add(value);
    return {
        label: validateText(option.label, 250, 'invalidPrompt', '選択肢の表示を確認してください。', true),
      value,
    };
  });
}

function invalidPlan() {
  return new RequestError(400, 'invalidPlan', '一括選択の内容を確認してください。');
}

function planChoices(given) {
  if (!Array.isArray(given) || !given.length || given.length > 120) throw invalidPlan();
  const ids = new Set();
  return given.map(choice => {
    const id = choice?.id;
    if (!isRecord(choice) || typeof id !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(id) ||
        ids.has(id) || unsafeKeys.has(id)) throw invalidPlan();
    ids.add(id);
    return { id, label: validateText(choice.label, 250, 'invalidPlan', '一括選択の表示を確認してください。') };
  });
}

function planDefinition(given) {
  if (!isRecord(given) || !['targets', 'groups'].includes(given.kind) || typeof given.uniqueTargets !== 'boolean') {
    throw invalidPlan();
  }
  const title = validateText(given.title, 500, 'invalidPlan', '一括選択の表示を確認してください。');
  const targets = planChoices(given.targets);
  const targetIds = new Set(targets.map(target => target.id));
  function targetList(list) {
    if (!Array.isArray(list) || list.length > targets.length || new Set(list).size !== list.length ||
        !list.every(id => targetIds.has(id))) throw invalidPlan();
    return list;
  }
  const lockedTargets = targetList(given.lockedTargets);
  const unlockAfter = targetList(given.unlockAfter);
  if (unlockAfter.some(id => lockedTargets.includes(id))) throw invalidPlan();
  const shooters = planChoices(given.shooters).map((shooter, index) => {
    const choices = given.shooters[index].choices;
    if (choices === undefined) return shooter;
    const allowed = targetList(choices);
    if (!allowed.length) throw invalidPlan();
    return { ...shooter, choices: allowed };
  });
  return { title, kind: given.kind, shooters, targets, lockedTargets, unlockAfter, uniqueTargets: given.uniqueTargets };
}

function planDrafts(given) {
  if (!isRecord(given) || !Object.keys(given).length || Object.keys(given).some(side => !sideNames.includes(side))) {
    throw invalidPlan();
  }
  return Object.fromEntries(sideNames.filter(side => Object.hasOwn(given, side)).map(side => [side, planDefinition(given[side])]));
}

function planReady(session, side) {
  return !Object.hasOwn(session.plans, side) || Object.hasOwn(session.answers, side);
}

function allPlansReady(session) {
  return sideNames.every(side => planReady(session, side));
}

function planDetail(room, seat) {
  const session = room.planSession;
  if (!session) return { id: null, ownPlan: null, ready: { allies: false, axis: false } };
  const ready = Object.fromEntries(sideNames.map(side => [side, planReady(session, side)]));
  const detail = { id: session.id, ownPlan: session.plans[seat] ?? null, ready };
  if (seat === room.activeSeat && allPlansReady(session)) {
    detail.answers = Object.fromEntries(sideNames.map(side => [side, session.answers[side] ?? []]));
  }
  return detail;
}

function validPlanAnswer(plan, values) {
  if (!Array.isArray(values) || values.length !== plan.shooters.length) return false;
  const targets = new Set(plan.targets.map(target => target.id));
  const lockedTargets = new Set(plan.lockedTargets);
  const selected = new Set();
  return values.every((id, index) => {
    const { choices } = plan.shooters[index];
    if (!targets.has(id) || (choices && !choices.includes(id)) || (plan.uniqueTargets && selected.has(id)) ||
        (lockedTargets.has(id) && !plan.unlockAfter.every(required => selected.has(required)))) return false;
    selected.add(id);
    return true;
  });
}

function diceText(value, limit, allowEmpty = false) {
  if (typeof value !== 'string' || /[<>\u0000-\u001f\u007f]/.test(value)) {
    throw new RequestError(400, 'invalidDice', '判定の表示内容を確認してください。');
  }
  const text = value.trim().normalize('NFC');
  if ((!text && !allowEmpty) || text.length > limit) {
    throw new RequestError(400, 'invalidDice', '判定の表示内容を確認してください。');
  }
  return text;
}

function diceValues(body) {
  if (!Array.isArray(body.rolls) || !body.rolls.length || body.rolls.length > 300) {
    throw new RequestError(400, 'invalidDice', 'ダイスの数が正しくありません。');
  }
  const rolls = body.rolls.map(roll => {
    if (!isRecord(roll) || !Number.isInteger(roll.value) || roll.value < 1 || roll.value > 6 ||
        !['hit', 'damage', 'check'].includes(roll.kind)) {
      throw new RequestError(400, 'invalidDice', 'ダイスの出目または種類が正しくありません。');
    }
    return { value: roll.value, kind: roll.kind };
  });
  return {
    actor: diceText(body.actor, 120),
    target: diceText(body.target, 120, true),
    phase: diceText(body.phase, 100),
    rolls,
    result: diceText(body.result, 500, true),
  };
}

function readCursor(searchParams, code = 'invalidDiceCursor', message = '判定の読取位置が正しくありません。') {
  const input = searchParams.get('after') ?? '0';
  const after = Number(input);
  if (!/^\d+$/.test(input) || !Number.isSafeInteger(after)) {
    throw new RequestError(400, code, message);
  }
  return after;
}

function readDice(room, after) {
  return {
    cursor: room.dice.cursor,
    resetCursor: room.dice.resetCursor,
    events: room.dice.events.filter(event => event.seq > after),
  };
}

function resetProvisionalDice(dice) {
  if (dice.events.some(event => event.seq > dice.committedCursor)) {
    dice.events = dice.events.filter(event => event.seq <= dice.committedCursor);
    dice.resetCursor = ++dice.cursor;
  }
  return { cursor: dice.cursor, resetCursor: dice.resetCursor };
}

function frameError() {
  return new RequestError(400, 'invalidCombatView', '戦闘画面のデータが正しくありません。');
}

function frameText(value, max, optional = false) {
  if (value === undefined && optional) return '';
  if (typeof value !== 'string' || value.length > max ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) throw frameError();
  return value;
}

function frameStyle(value) {
  if (typeof value !== 'string' || value.length > 700) throw frameError();
  // Generated styles are presentation only. Exclude URL-bearing and layout overlay rules.
  const declarations = [];
  for (const item of value.split(';')) {
    const split = item.indexOf(':');
    if (split < 0) continue;
    const property = item.slice(0, split).trim().toLowerCase();
    const cssValue = item.slice(split + 1).trim();
    if (combatStyleProperties.has(property) && /^[a-z0-9#.,%() +/\-]{1,120}$/i.test(cssValue) &&
        !/\b(?:url|image|image-set|paint|var|attr|expression)\s*\(/i.test(cssValue)) {
      declarations.push(property + ':' + cssValue);
    }
  }
  return declarations.join(';');
}

function frameImage(value) {
  if (typeof value !== 'string' || value.length > 240 ||
      !/^images\/[\p{L}\p{M}\p{N}_ .()+/-]+\.(?:gif|png|jpe?g|webp)$/iu.test(value) ||
      value.split('/').some(segment => !segment || segment === '.' || segment === '..')) {
    throw frameError();
  }
  return value;
}

function frameNode(value, budget, depth = 0) {
  if (!isRecord(value) || depth > 12 || --budget.nodes < 0) throw frameError();
  if (value.tag === 'text') return { tag: 'text', text: frameText(value.text, 1024) };
  if (!combatTags.has(value.tag)) throw frameError();
  const node = { tag: value.tag };
  if (value.id !== undefined) {
    if (typeof value.id !== 'string' || !/^cs-[a-z0-9_-]{1,96}$/i.test(value.id)) throw frameError();
    node.id = value.id;
  }
  if (value.className !== undefined) {
    if (typeof value.className !== 'string' || value.className.length > 200) throw frameError();
    const allowed = value.className.split(/\s+/).filter(name =>
      combatClasses.has(name) || /^cs-[a-z0-9_-]{1,60}$/i.test(name));
    if (allowed.length) node.className = allowed.join(' ');
  }
  if (value.style !== undefined) {
    const style = frameStyle(value.style);
    if (style) node.style = style;
  }
  if (value.title !== undefined) node.title = frameText(value.title, 240);
  if (value.tag === 'img') node.src = frameImage(value.src);
  else if (value.src !== undefined) throw frameError();
  if (value.text !== undefined) node.text = frameText(value.text, 1024);
  if (value.children !== undefined) {
    if (!Array.isArray(value.children) || value.children.length > 375 || value.tag === 'img' || value.tag === 'br') throw frameError();
    node.children = value.children.map(child => frameNode(child, budget, depth + 1));
  }
  return node;
}

function frameDecision(value) {
  if (!isRecord(value) || !sideNames.includes(value.seat) || !Array.isArray(value.labels) ||
      value.labels.length > 120) throw frameError();
  const decision = {
    seat: value.seat,
    question: frameText(value.question, 500),
    labels: value.labels.map(label => frameText(label, 250)),
  };
  if (value.key !== undefined) {
    if (typeof value.key !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(value.key)) throw frameError();
    decision.key = value.key;
  }
  return decision;
}

function visibleCombatFrame(value) {
  if (!isRecord(value) || value.visible !== true || !Array.isArray(value.allies) ||
      !Array.isArray(value.axis) || value.allies.length > 120 || value.axis.length > 120 ||
      !Array.isArray(value.controls) || value.controls.length > 20) throw frameError();
  const budget = { nodes: 2500 };
  const frame = {
    visible: true,
    title: frameText(value.title, 200),
    phase: frameText(value.phase, 600),
    notice: frameText(value.notice, 600),
    allies: value.allies.map(node => frameNode(node, budget)),
    axis: value.axis.map(node => frameNode(node, budget)),
    controls: value.controls.map(control => {
      if (!isRecord(control) || typeof control.id !== 'string' ||
          !/^[a-z][a-z0-9_-]{0,79}$/i.test(control.id)) throw frameError();
      return { id: control.id, label: frameText(control.label, 240) };
    }),
  };
  if (value.flash !== undefined) frame.flash = frameText(value.flash, 160);
  if (value.decision != null) frame.decision = frameDecision(value.decision);
  return frame;
}

const upFrontActions = new Set(['signal', 'up-front-view', 'up-front-checkpoint', 'swap', 'proposal']);
const warAtSeaActions = new Set(['state', 'save', 'prompt', 'answer', 'plans', 'plan-answer', 'dice', 'combat-view', 'activity']);

// 修理・帰還など、一人用と同じ表の画面で答える質問の中身（盤面と同じ決まりで、安全な値だけ）
function promptForm(value) {
  if (value === undefined) return undefined;
  if (!isRecord(value) || typeof value.kind !== 'string' || !/^[a-z-]{1,20}$/.test(value.kind) ||
      !isSafeBoardValue(value) || textEncoder.encode(JSON.stringify(value)).byteLength > 32 * 1024) {
    throw new RequestError(400, 'invalidPrompt', '質問の内容を確認してください。');
  }
  return value;
}
const upFrontFactions = new Set(['ger', 'rus', 'us', 'jpn', 'uk', 'ita', 'fra', 'fin']);
const upFrontOutcomes = new Set([
  'NONE', 'PIN', 'PANIC_KIA', 'PANIC_ROUT', 'KIA', 'WOUND', 'BERSERK',
  'ATK_KIA', 'DEF_KIA', 'BOTH_KIA', 'CAPTURED', 'OTHER',
]);

function upFrontSignalCode(type, code) {
  const invalid = () => new RequestError(400, 'invalidSignal', 'アップフロントの接続情報が正しくありません。');
  if (typeof code !== 'string' || code.length > 64 * 1024 || !/^[a-z0-9_-]+$/i.test(code)) throw invalid();
  try {
    const bytes = fromBase64Url(code);
    const signal = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (toBase64Url(bytes) !== code || signal?.v !== 1 || typeof signal.token !== 'string' ||
        !/^[a-f0-9]{24}$/.test(signal.token) || signal.description?.type !== type ||
        typeof signal.description.sdp !== 'string' || !signal.description.sdp.length) throw invalid();
    return { code, token: signal.token };
  } catch {
    throw invalid();
  }
}

function invalidUpFrontView() {
  return new RequestError(400, 'invalidUpFrontView', 'アップフロントの観戦データが正しくありません。');
}

function viewInteger(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw invalidUpFrontView();
  return value;
}

function viewBoolean(value) {
  if (typeof value !== 'boolean') throw invalidUpFrontView();
  return value;
}

function viewList(value, limit, project) {
  if (!Array.isArray(value) || value.length > limit) throw invalidUpFrontView();
  return value.map(project);
}

function upFrontUnit(value) {
  if (!isRecord(value) || !['ok', 'pin', 'kia', 'rout', 'pris'].includes(value.status)) throw invalidUpFrontView();
  return {
    num: viewInteger(value.num, 0, 999), status: value.status,
    wounded: viewBoolean(value.wounded), infiltrating: viewBoolean(value.infiltrating),
  };
}

function upFrontGroup(value) {
  if (!isRecord(value)) throw invalidUpFrontView();
  return {
    index: viewInteger(value.index, 0, 63), range: viewInteger(value.range, 0, 99),
    moving: viewBoolean(value.moving), eliminated: viewBoolean(value.eliminated),
    terrain: viewList(value.terrain, 64, number => viewInteger(number, 0, 999)),
    units: viewList(value.units, 64, upFrontUnit),
  };
}

function upFrontSide(value) {
  if (!isRecord(value) || !upFrontFactions.has(value.faction)) throw invalidUpFrontView();
  return {
    faction: value.faction, handCount: viewInteger(value.handCount, 0, 128),
    groups: viewList(value.groups, 26, upFrontGroup),
  };
}

function upFrontCombat(value) {
  if (value === null) return null;
  if (!isRecord(value) || !['fire', 'close-combat'].includes(value.type)) throw invalidUpFrontView();
  const numbers = [
    'unitNum', 'opponentNum', 'rnc', 'firepower', 'total', 'morale', 'attackerCCV',
    'defenderCCV', 'attackerRoll', 'defenderRoll', 'attackerTotal', 'defenderTotal',
  ];
  return {
    type: value.type,
    cards: viewList(value.cards, 64, number => viewInteger(number, 0, 999)),
    rows: viewList(value.rows, 64, row => {
      if (!isRecord(row)) throw invalidUpFrontView();
      const safe = {};
      for (const key of numbers) {
        if (Object.hasOwn(row, key)) safe[key] = viewInteger(row[key], -4096, 4096);
      }
      for (const key of ['unitSeat', 'opponentSeat']) {
        if (!Object.hasOwn(row, key)) continue;
        if (!sideNames.includes(row[key])) throw invalidUpFrontView();
        safe[key] = row[key];
      }
      if (Object.hasOwn(row, 'outcome')) {
        if (!upFrontOutcomes.has(row.outcome)) throw invalidUpFrontView();
        safe.outcome = row.outcome;
      }
      return safe;
    }),
  };
}

function upFrontView(value) {
  if (!isRecord(value) || !['terrainPlacement', 'play', 'gameover'].includes(value.phase) ||
      !(value.activeSeat === null || sideNames.includes(value.activeSeat)) || !isRecord(value.sides)) {
    throw invalidUpFrontView();
  }
  return {
    phase: value.phase, turn: viewInteger(value.turn, 0, 999), activeSeat: value.activeSeat,
    sides: { allies: upFrontSide(value.sides.allies), axis: upFrontSide(value.sides.axis) },
    combat: upFrontCombat(value.combat),
  };
}

function invalidUpFrontCheckpoint() {
  return new RequestError(400, 'invalidCheckpoint', 'アップフロントのセーブデータが正しくありません。');
}

function validateUpFrontCheckpoint(data) {
  const game = data?.$obj;
  const state = game?.state?.$obj;
  if (!isRecord(game) || !isRecord(state) || state.phase !== 'play' || state.currentTurn !== 'player' ||
      !Array.isArray(state.playerHand?.$arr) || !Array.isArray(state.aiHand?.$arr) ||
      !Array.isArray(state.groups?.$obj?.player?.$arr) || !Array.isArray(state.groups?.$obj?.ai?.$arr) ||
      !Array.isArray(state.terrainDeck?.$obj?.draw?.$arr) || !Array.isArray(state.terrainDeck?.$obj?.discard?.$arr) ||
      !Object.hasOwn(game, 'report') || !Object.hasOwn(game, 'discard')) throw invalidUpFrontCheckpoint();

  const ids = new Set();
  function visit(value, depth) {
    if (depth > 128) throw invalidUpFrontCheckpoint();
    if (value === null || typeof value === 'boolean' || typeof value === 'number') return;
    if (typeof value === 'string' && !value.includes('<')) return;
    if (!isRecord(value)) throw invalidUpFrontCheckpoint();
    const tags = Object.keys(value);
    if (tags.length === 1) {
      if (ids.has(value.$ref) || ['NaN', 'Infinity', '-Infinity'].includes(value.$num)) return;
      if (typeof value.$ext === 'string' && /^(?:F:(?:ger|rus|us|jpn|uk|ita|fra|fin)|T:[0-9]{1,4}|P:(?:ger|rus|us|jpn|uk|ita|fra|fin):[0-9]{1,4}|S:[\p{L}\p{N}_ .-]{1,100})$/u.test(value.$ext) &&
          !unsafeKeys.has(value.$ext.slice(2))) return;
    }
    if (tags.length !== 2 || !Number.isSafeInteger(value.$id) || value.$id < 0 || value.$id > 200_000 ||
        ids.has(value.$id)) throw invalidUpFrontCheckpoint();
    ids.add(value.$id);
    if (isRecord(value.$obj)) {
      for (const [key, child] of Object.entries(value.$obj)) {
        if (unsafeKeys.has(key)) throw invalidUpFrontCheckpoint();
        visit(child, depth + 1);
      }
      return;
    }
    const items = value.$arr ?? value.$set ?? value.$map;
    if (!Array.isArray(items)) throw invalidUpFrontCheckpoint();
    if (Object.hasOwn(value, '$map')) {
      for (const pair of items) {
        if (!Array.isArray(pair) || pair.length !== 2) throw invalidUpFrontCheckpoint();
        visit(pair[0], depth + 1);
        visit(pair[1], depth + 1);
      }
    } else {
      for (const child of items) visit(child, depth + 1);
    }
  }
  visit(data, 0);
}

function upFrontSaveMetadata(seat) {
  return { format: upFrontSaveFormat, version: 1, game: 'up-front', seat };
}

async function sealUpFrontSave(crypto, key, payload) {
  const body = textEncoder.encode(JSON.stringify(payload));
  if (body.length > upFrontCheckpointLimit) {
    throw new RequestError(413, 'messageTooLarge', '送信データが大きすぎます。');
  }
  const meta = upFrontSaveMetadata(payload.seat);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const encryptionKey = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({
    name: 'AES-GCM', iv: nonce, additionalData: textEncoder.encode(JSON.stringify(meta)), tagLength: 128,
  }, encryptionKey, body));
  return {
    ...meta,
    nonce: toBase64Url(nonce),
    tag: toBase64Url(sealed.subarray(-16)),
    ciphertext: toBase64Url(sealed.subarray(0, -16)),
  };
}

function invalidUpFrontSave() {
  return new RequestError(400, 'invalidSave', 'このサーバーで作成したアップフロントのオンラインセーブを確認してください。');
}

function upFrontSaveEnvelope(save) {
  if (!isRecord(save) || save.format !== upFrontSaveFormat || save.version !== 1 ||
      save.game !== 'up-front' || !sideNames.includes(save.seat)) throw invalidUpFrontSave();
  function decode(value, max) {
    if (typeof value !== 'string' || value.length > Math.ceil(max * 4 / 3) || !/^[a-z0-9_-]+$/i.test(value)) {
      throw invalidUpFrontSave();
    }
    let bytes;
    try {
      bytes = fromBase64Url(value);
    } catch {
      throw invalidUpFrontSave();
    }
    if (bytes.length > max || toBase64Url(bytes) !== value) throw invalidUpFrontSave();
    return bytes;
  }
  const nonce = decode(save.nonce, 12);
  const tag = decode(save.tag, 16);
  if (nonce.length !== 12 || tag.length !== 16) throw invalidUpFrontSave();
  return { seat: save.seat, nonce, tag, ciphertext: decode(save.ciphertext, upFrontCheckpointLimit) };
}

async function openUpFrontSave(crypto, key, { seat, nonce, tag, ciphertext }) {
  let payload;
  try {
    const decryptionKey = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
    const clear = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: nonce, additionalData: textEncoder.encode(JSON.stringify(upFrontSaveMetadata(seat))), tagLength: 128,
    }, decryptionKey, collectBytes([ciphertext, tag], ciphertext.length + tag.length));
    payload = JSON.parse(textDecoder.decode(clear));
  } catch {
    throw invalidUpFrontSave();
  }
  if (!isRecord(payload) || payload.seat !== seat) throw invalidUpFrontSave();
  validateUpFrontCheckpoint(payload.data);
  return {
    game: 'up-front', scenario: 'standard', seat,
    name: validateText(payload.name, 40, 'invalidName', '名前は1〜40文字で入力してください。'),
    comment: validateComment(payload.comment), restored: payload.data,
  };
}

export function createLobbyHandler({
  now = Date.now,
  waitingLifetime = 5 * 60_000,
  matchLifetime = 24 * 60 * 60_000,
  capacity = 100,
  rooms = new Map(),
  crypto = globalThis.crypto,
  upFrontSaveKey,
  hostOnlyUpFrontSave = false,
} = {}) {
  const randomHex = size => Array.from(crypto.getRandomValues(new Uint8Array(size)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const newToken = () => randomHex(24);
  const activity = room => { room.lastActivity = now(); };
  const expired = room => now() - room.lastActivity >= (room.status === 'waiting' ? waitingLifetime : matchLifetime);

  function createRoom({ game, scenario, name, comment, seat, activeSeat = seat, snapshot = null, restored = null }) {
    if (rooms.size >= capacity) throw new RequestError(503, 'roomsFull', 'いまは満室です。しばらくしてからお試しください。');
    let id;
    do { id = randomHex(roomIdLength / 2); } while (rooms.has(id));
    const token = newToken();
    const room = {
      id, game, scenario, name, comment, status: 'waiting', hostSeat: seat, activeSeat,
      seats: { allies: null, axis: null, [seat]: { name, token } },
      revision: 0, snapshot, prompt: null, planSession: null, lastActivity: now(),
      dice: { cursor: 0, resetCursor: 0, committedCursor: 0, events: [] },
      combatView: { seq: 0, frame: null, author: null },
      chat: { cursor: 0, entries: [] },
    };
    if (game === 'up-front') {
      room.upFront = { signal: {}, spectator: { seq: 0, view: null }, lastView: null, revision: 0, restored };
    }
    rooms.set(id, room);
    return { ...roomDetail(room, seat), token };
  }

  async function checkpointKey(create) {
    try {
      const key = await upFrontSaveKey(create);
      if (key instanceof Uint8Array && key.byteLength === 32) return key;
    } catch {
      // Do not expose the server's private key location.
    }
    throw new RequestError(503, 'upFrontSaveKeyUnavailable', 'アップフロントのセーブに必要な暗号鍵がこのサーバーで使えません。');
  }

  function requireCheckpointAuthor(room, seat, revision) {
    if (rooms.get(room.id) !== room) throw new RequestError(404, 'roomNotFound', 'この部屋は終了したか、見つかりません。');
    needPlaying(room);
    if (seat !== room.activeSeat) throw new RequestError(403, 'checkpointOwnerRequired', '手番の対戦者だけが保存できます。');
    if (room.upFront.spectator.view?.phase !== 'play') {
      throw new RequestError(409, 'checkpointUnavailable', '対戦開始後の自分の手番で保存してください。');
    }
    if (revision !== room.upFront.revision) throw new RequestError(409, 'staleUpFrontRevision', '盤面が更新されました。同期してから保存してください。');
  }

  return async function handleLobby(req, res) {
    const { pathname, searchParams } = new URL(req.url, 'http://local');
    if (pathname !== '/api' && !pathname.startsWith('/api/')) return false;
    try {
      verifyOrigin(req);
      const method = req.method;
      const match = /^\/api\/rooms\/([a-f0-9]{16})(?:\/(join|leave|state|save|prompt|answer|plans|plan-answer|dice|combat-view|chat|signal|preset|swap|proposal|activity|up-front-view|up-front-checkpoint))?$/.exec(pathname);
      const list = pathname === '/api/rooms';
      const restore = pathname === '/api/rooms/restore';
      if (!list && !match && !restore) throw new RequestError(404, 'notFound', '該当するページがありません。');
      const apiAction = match?.[2];
      const size = restore ? 2740 : ({ state: 768, 'combat-view': 384, chat: 8, signal: 66, 'up-front-checkpoint': 2050 }[apiAction] || 64);
      const body = ['POST', 'DELETE'].includes(method) ? await readBody(req, size * 1024) : {};
      // Join and state writes have no await between reading and mutating room state.
      for (const [id, room] of rooms) {
        if (expired(room)) rooms.delete(id);
      }
      if (list && method === 'GET') {
        return showJson(res, 200, { rooms: Array.from(rooms.values()).filter(room => room.status !== 'finished').map(publicRoom) });
      }
      if (list && method === 'POST') {
        const { game, scenario, side } = body;
        if (!supportedGames.get(game)?.scenarios.has(scenario) || !sideNames.includes(side)) {
          throw new RequestError(400, 'invalidRoom', 'ゲーム、シナリオ、陣営を確認してください。');
        }
        const name = validateText(body.name, 40, 'invalidName', '名前は1〜40文字で入力してください。');
        const comment = validateComment(body.comment);
        return showJson(res, 201, createRoom({ game, scenario, name, comment, seat: side }));
      }
      if (restore && method === 'POST') {
        if (body.save?.format === upFrontSaveFormat) {
          const envelope = upFrontSaveEnvelope(body.save);
          const key = await checkpointKey(false);
          return showJson(res, 201, createRoom(await openUpFrontSave(crypto, key, envelope)));
        }
        if (textEncoder.encode(JSON.stringify(body)).byteLength > 770 * 1024) {
          throw new RequestError(413, 'messageTooLarge', '送信データが大きすぎます。');
        }
        return showJson(res, 201, createRoom(restoredRoom(body.save)));
      }
      if (list || restore) throw new RequestError(405, 'invalidMethod', '利用できない操作です。');

      const [, id, action] = match;
      const room = rooms.get(id);
      if (!room) throw new RequestError(404, 'roomNotFound', 'この部屋は終了したか、見つかりません。');
      if ((room.game !== 'up-front' && upFrontActions.has(action)) ||
          (room.game !== 'war-at-sea' && warAtSeaActions.has(action))) {
        throw new RequestError(404, 'gameActionNotFound', 'このゲームでは利用できない操作です。');
      }
      if (method === 'POST' && action === 'join') {
        if (room.status !== 'waiting') throw new RequestError(409, 'roomFull', 'すでに対戦相手が決まっています。');
        const name = validateText(body.name, 40, 'invalidName', '名前は1〜40文字で入力してください。');
        const seat = room.hostSeat === 'allies' ? 'axis' : 'allies';
        const token = newToken();
        room.seats[seat] = { name, token };
        room.status = 'playing';
        activity(room);
        return showJson(res, 200, { ...roomDetail(room, seat), token });
      }
      const seat = requestSeat(req, room);
      if (action === 'up-front-checkpoint') {
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが保存データを利用できます。');
        if (method === 'GET') {
          if (seat !== room.hostSeat) throw new RequestError(403, 'hostRequired', '再開部屋を作った人だけが開けます。');
          if (!room.upFront.restored) throw new RequestError(409, 'checkpointUnavailable', 'この部屋には再開データがありません。');
          activity(room);
          return showJson(res, 200, { data: room.upFront.restored });
        }
        if (method === 'POST') {
          if (hostOnlyUpFrontSave && seat !== room.hostSeat) {
            throw new RequestError(403, 'hostRequired', 'この対戦では募集した人のブラウザで保存してください。');
          }
          requireCheckpointAuthor(room, seat, body.revision);
          validateUpFrontCheckpoint(body.data);
          const key = await checkpointKey(true);
          requireCheckpointAuthor(room, seat, body.revision);
          const save = await sealUpFrontSave(crypto, key,
            { seat, name: room.seats[seat].name, comment: room.comment, data: body.data });
          requireCheckpointAuthor(room, seat, body.revision);
          activity(room);
          return showJson(res, 201, save);
        }
      }
      if (action === 'signal') {
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが接続できます。');
        const signal = room.upFront.signal;
        const host = seat === room.hostSeat;
        if (method === 'GET') {
          const key = host ? 'answer' : 'offer';
          if (room.status !== 'finished') activity(room);
          return showJson(res, 200, signal[key] ? { [key]: signal[key].code } : {});
        }
        if (method === 'POST') {
          const type = host ? 'offer' : 'answer';
          if (body.type !== type) throw new RequestError(403, 'wrongSignalSeat', 'この陣営の接続情報ではありません。');
          if (!host || room.status !== 'waiting') needPlaying(room);
          const description = upFrontSignalCode(type, body.code);
          if (!host && signal.offer?.token !== description.token) {
            throw new RequestError(409, 'signalOfferMismatch', '現在の招待に対応する応答ではありません。');
          }
          if (signal[type]?.code === description.code) return showJson(res, 200, { ok: true });
          // 募集者は対戦が始まる前なら招待を作り直せる（シナリオの変更や、募集者の画面の再読み込み）。
          // 古い招待への応答は捨てるので、参加者は新しい招待に応答し直す。
          if (signal[type] && room.status !== 'waiting' && !(host && !room.upFront.spectator.view)) {
            throw new RequestError(409, 'signalAlreadySet', 'この部屋の接続情報は設定済みです。');
          }
          if (host && signal.offer && signal.offer.code !== description.code) delete signal.answer;
          signal[type] = description;
          activity(room);
          return showJson(res, 201, { ok: true });
        }
      }
      if (action === 'up-front-view') {
        const upFront = room.upFront;
        if (method === 'GET') return showJson(res, 200, upFront.spectator);
        if (method === 'POST') {
          if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが盤面を共有できます。');
          const revision = body.revision === undefined ? upFront.revision : viewInteger(body.revision, 0, 1_000_000);
          if (revision < upFront.revision) return showJson(res, 200, upFront.spectator);
          const view = upFrontView(body.view);
          if (!view.combat && upFront.spectator.view?.combat) view.combat = upFront.spectator.view.combat;
          const signature = JSON.stringify(view);
          if (signature === upFront.lastView) {
            upFront.revision = revision;
            return showJson(res, 200, upFront.spectator);
          }
          needPlaying(room);
          upFront.revision = revision;
          upFront.lastView = signature;
          upFront.spectator = { seq: upFront.spectator.seq + 1, view };
          room.activeSeat = view.activeSeat;
          if (view.phase === 'gameover') room.status = 'finished';
          activity(room);
          return showJson(res, 200, upFront.spectator);
        }
      }
      if (method === 'GET' && !action) {
        if (seat && room.status !== 'finished') activity(room);
        return showJson(res, 200, roomDetail(room, seat));
      }
      if (method === 'POST' && action === 'preset') {
        if (room.game !== 'up-front' || !seat || seat !== room.hostSeat) {
          throw new RequestError(403, 'hostRequired', '募集した人だけが設定できます。');
        }
        if (room.status === 'finished' || room.upFront.spectator.view) {
          throw new RequestError(409, 'roomStarted', '対戦はもう始まっています。');
        }
        const preset = body.preset;
        if (preset !== null && (typeof preset !== 'string' || !presetPattern.test(preset))) {
          throw new RequestError(400, 'invalidPreset', '対戦設定が正しくありません。');
        }
        room.preset = preset;
        activity(room);
        return showJson(res, 200, { ok: true });
      }
      if (method === 'POST' && action === 'proposal') {
        // 参加者が「このシナリオでやりたい」と募集者に提案する（決めるのは募集者のボタン一つ）
        if (!seat || seat === room.hostSeat) throw new RequestError(403, 'guestRequired', '参加した人だけが提案できます。');
        if (room.status !== 'playing' || room.upFront.signal.offer || room.upFront.spectator.view) {
          throw new RequestError(409, 'roomPrepared', '対戦の設定はもう決まっています。');
        }
        const preset = body.preset;
        if (preset !== null && (typeof preset !== 'string' || !presetPattern.test(preset))) {
          throw new RequestError(400, 'invalidPreset', '対戦設定が正しくありません。');
        }
        if (preset !== null && !['attacker', 'defender'].includes(body.side)) {
          throw new RequestError(400, 'invalidPreset', '対戦設定が正しくありません。');
        }
        room.upFront.proposal = preset === null ? null : { preset, side: body.side };
        activity(room);
        return showJson(res, 200, roomDetail(room, seat));
      }
      if (method === 'POST' && action === 'swap') {
        // 対戦が始まる前なら、部屋の中で攻撃側と守備側を入れ替えられる。
        // 参加情報（トークン）は人に付いたまま、陣営の欄だけを入れ替える。
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが操作できます。');
        const upFront = room.upFront;
        if (room.status === 'finished' || upFront.restored || upFront.spectator.view ||
            (room.status !== 'waiting' && upFront.signal.offer)) {
          throw new RequestError(409, 'roomPrepared', '対戦の設定はもう決まっています。');
        }
        room.seats = { allies: room.seats.axis, axis: room.seats.allies };
        room.hostSeat = room.hostSeat === 'allies' ? 'axis' : 'allies';
        room.activeSeat = room.hostSeat;
        upFront.signal = {};
        room.preset = null;
        activity(room);
        return showJson(res, 200, roomDetail(room, seat === 'allies' ? 'axis' : 'allies'));
      }
      if (method === 'GET' && action === 'chat') {
        const after = readCursor(searchParams, 'invalidChatCursor', 'チャットの読取位置が正しくありません。');
        if (seat && room.status !== 'finished') activity(room);
        const { cursor, entries } = room.chat;
        const messages = entries.map(entry => entry.message).filter(message => message.seq > after);
        return showJson(res, 200, { messages, cursor });
      }
      if (method === 'POST' && action === 'chat') {
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが送信できます。');
        const { clientId } = body;
        if (typeof clientId !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(clientId)) {
          throw new RequestError(400, 'invalidChatId', 'メッセージの送信 ID が正しくありません。');
        }
        const text = validateText(body.text, chatTextLimit, 'invalidChatText', 'メッセージは1〜300文字で入力してください。');
        if (/[\u2028\u2029]/.test(text)) throw new RequestError(400, 'invalidChatText', 'メッセージは1行で入力してください。');
        const chat = room.chat;
        const previous = chat.entries.find(entry => entry.clientId === clientId && entry.message.seat === seat)?.message;
        if (previous) {
          if (previous.text !== text) throw new RequestError(409, 'chatIdConflict', '同じ送信 ID ですでに別のメッセージが送られています。');
          return showJson(res, 200, { message: previous, cursor: chat.cursor });
        }
        const message = { seq: ++chat.cursor, seat, name: room.seats[seat].name, text, sentAt: new Date(now()).toISOString() };
        chat.entries.push({ clientId, message });
        if (chat.entries.length > recentChatLimit) chat.entries.shift();
        activity(room);
        return showJson(res, 201, { message, cursor: chat.cursor });
      }
      if (method === 'GET' && action === 'save') {
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが操作できます。');
        if (!room.snapshot) throw new RequestError(409, 'saveUnavailable', 'まだ保存できる盤面がありません。');
        if (room.status === 'finished' || finishedSnapshot(room.snapshot)) {
          throw new RequestError(409, 'saveFinished', '終了した対戦は再開用に保存できません。');
        }
        activity(room);
        return showJson(res, 200, {
          format: saveFormat, version: 1, game: room.game, scenario: room.scenario, savedAt: new Date(now()).toISOString(),
          seat, activeSeat: room.activeSeat, name: room.seats[seat].name, comment: room.comment, snapshot: room.snapshot,
        });
      }
      if (method === 'GET' && action === 'dice') {
        const after = readCursor(searchParams);
        if (seat && room.status !== 'finished') activity(room);
        return showJson(res, 200, readDice(room, after));
      }
      if (method === 'GET' && action === 'combat-view') {
        const after = readCursor(searchParams);
        const { seq, frame } = room.combatView;
        if (seat && room.status !== 'finished') activity(room);
        return showJson(res, 200, searchParams.has('after') && after === seq ? { seq } : { seq, frame });
      }
      if (method === 'POST' && action === 'combat-view') {
        const view = room.combatView;
        if (body.frame?.visible === false && seat && seat === view.author) {
          if (body.revision !== room.revision) throw new RequestError(409, 'staleRevision', '盤面が更新されました。最新の盤面を読み込み直してください。');
          if (view.frame) {
            view.seq++;
            view.frame = null;
          }
        } else {
          requireActive(room, seat, body.revision);
          needPlaying(room);
          if (room.snapshot?.vars.phaseIdx !== 6 || room.snapshot.vars.combatInProgress !== true) {
            throw new RequestError(409, 'combatViewNotAvailable', '戦闘中だけ戦闘画面を共有できます。');
          }
          view.frame = body.frame?.visible === false ? null : visibleCombatFrame(body.frame);
          view.author = seat;
          view.seq++;
        }
        if (room.status !== 'finished') activity(room);
        return showJson(res, 200, { seq: view.seq, frame: view.frame });
      }
      if (action === 'dice' && ['POST', 'DELETE'].includes(method)) {
        requireActive(room, seat, body.revision);
        needPlaying(room);
        if (room.snapshot?.vars.phaseIdx !== 6 || room.snapshot.vars.combatInProgress !== true) {
          throw new RequestError(409, 'diceNotAvailable', '戦闘の判定中だけダイスを共有できます。');
        }
        if (method === 'DELETE') {
          activity(room);
          return showJson(res, 200, resetProvisionalDice(room.dice));
        }
        if (room.planSession && !allPlansReady(room.planSession)) {
          throw new RequestError(409, 'plansPending', '両軍の選択が確定するまでお待ちください。');
        }
        const values = diceValues(body);
        const event = { seq: ++room.dice.cursor, ...values };
        room.dice.events.push(event);
        if (room.dice.events.length > recentDiceLimit) room.dice.events.shift();
        activity(room);
        return showJson(res, 201, { event, cursor: room.dice.cursor, resetCursor: room.dice.resetCursor });
      }
      if (method === 'POST' && action === 'leave') {
        if (seat !== room.hostSeat) throw new RequestError(403, 'hostRequired', '募集を作った人だけが取り消せます。');
        if (room.status !== 'waiting') throw new RequestError(409, 'notWaiting', '対戦が始まった部屋は取り消せません。');
        rooms.delete(id);
        return showJson(res, 200, { id, closed: true });
      }
      if (method === 'POST' && action === 'state') {
        requireActive(room, seat, body.revision);
        if (!sideNames.includes(body.activeSeat) || !room.seats[body.activeSeat]) {
          throw new RequestError(400, 'invalidActiveSeat', '次の手番の陣営が正しくありません。');
        }
        if (room.status === 'waiting') {
          if (room.snapshot || body.activeSeat !== room.hostSeat || ![undefined, 'waiting'].includes(body.status)) {
            throw new RequestError(409, 'notPlaying', '対戦相手が参加するまでお待ちください。');
          }
        } else {
          needPlaying(room);
          if (![undefined, 'playing', 'finished'].includes(body.status)) {
            throw new RequestError(400, 'invalidStatus', '対戦の状態が正しくありません。');
          }
        }
        if (room.prompt && !room.prompt.answered) {
          throw new RequestError(409, 'answerPending', '相手の回答を待っています。');
        }
        if (room.planSession && !allPlansReady(room.planSession)) {
          throw new RequestError(409, 'plansPending', '両軍の選択が確定するまでお待ちください。');
        }
        room.snapshot = supportedGames.get(room.game).snapshot(body.snapshot);
        room.dice.committedCursor = room.dice.cursor;
        room.activeSeat = body.activeSeat;
        room.revision++;
        room.prompt = null;
        room.planSession = null;
        room.activity = null;
        if (body.status === 'finished') room.status = 'finished';
        activity(room);
        return showJson(res, 200, roomDetail(room, seat));
      }
      if (method === 'GET' && action === 'plans') {
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが操作できます。');
        if (room.status !== 'finished') activity(room);
        return showJson(res, 200, planDetail(room, seat));
      }
      if (action === 'plans' && ['POST', 'DELETE'].includes(method)) {
        requireActive(room, seat, body.revision);
        needPlaying(room);
        if (method === 'DELETE') {
          room.planSession = null;
          activity(room);
          return showJson(res, 200, { cleared: true });
        }
        const plans = planDrafts(body.plans);
        const previous = room.planSession;
        if (previous && JSON.stringify(previous.plans) === JSON.stringify(plans)) {
          return showJson(res, 200, planDetail(room, seat));
        }
        if (previous && !allPlansReady(previous)) {
          throw new RequestError(409, 'plansPending', '両軍の選択が確定するまでお待ちください。');
        }
        room.planSession = { id: randomHex(8), plans, answers: {} };
        activity(room);
        return showJson(res, 201, planDetail(room, seat));
      }
      if (method === 'POST' && action === 'plan-answer') {
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが操作できます。');
        needPlaying(room);
        const session = room.planSession;
        if (!session || body.planId !== session.id) {
          throw new RequestError(409, 'stalePlan', 'この一括選択はすでに終了しています。');
        }
        const plan = session.plans[seat];
        if (!plan) throw new RequestError(403, 'planRecipientRequired', 'この陣営には回答できません。');
        const values = body.values;
        const previous = session.answers[seat];
        if (!validPlanAnswer(plan, values) || (previous && !values.every((value, index) => value === previous[index]))) {
          throw new RequestError(400, 'invalidPlanAnswer', '選択内容を確認してください。');
        }
        session.answers[seat] = values;
        activity(room);
        return showJson(res, 200, { answered: true });
      }
      if (action === 'prompt' && ['POST', 'DELETE'].includes(method)) {
        requireActive(room, seat, body.revision);
        needPlaying(room);
        if (method === 'DELETE') {
          room.prompt = null;
          activity(room);
          return showJson(res, 200, { cleared: true });
        }
        const { seat: target } = body;
        if (!sideNames.includes(target) || target === seat || !room.seats[target]) {
          throw new RequestError(400, 'invalidPrompt', '回答する陣営が正しくありません。');
        }
        const question = validateText(body.question, 500, 'invalidPrompt', '質問の表示を確認してください。', true);
        const options = promptOptions(body.options);
        const form = promptForm(body.form);
        if (room.prompt && !room.prompt.answered) {
          if (room.prompt.seat === target && room.prompt.question === question &&
              JSON.stringify(room.prompt.options) === JSON.stringify(options)) {
            return showJson(res, 200, { promptId: room.prompt.id });
          }
          throw new RequestError(409, 'answerPending', '相手の回答を待っています。');
        }
        const promptId = randomHex(8);
        room.prompt = { id: promptId, seat: target, question, options, answered: false, ...(form ? { form } : {}) };
        activity(room);
        return showJson(res, 201, { promptId });
      }
      if (method === 'POST' && action === 'activity') {
        // 手番の人が「いま何をしているか」を知らせる（空の文で消す）
        if (!seat) throw new RequestError(401, 'playerRequired', '参加者だけが操作できます。');
        needPlaying(room);
        const text = typeof body.text === 'string' && body.text.trim()
          ? validateText(body.text, 400, 'invalidActivity', '表示する文を確認してください。') : '';
        room.activity = text ? { seat, text } : null;
        return showJson(res, 200, { ok: true });
      }
      if (method === 'POST' && action === 'answer') {
        needPlaying(room);
        if (!room.prompt || body.promptId !== room.prompt.id) {
          throw new RequestError(409, 'stalePrompt', 'この選択はすでに終了しています。');
        }
        if (!seat || seat !== room.prompt.seat) throw new RequestError(403, 'promptRecipientRequired', 'この陣営には回答できません。');
        const formAnswer = room.prompt.form && typeof body.value === 'string' && body.value.length <= 8000;
        if ((!formAnswer && !room.prompt.options.some(option => option.value === body.value)) ||
            (room.prompt.answered && room.prompt.answer !== body.value)) {
          throw new RequestError(400, 'invalidAnswer', '選択肢から回答を選んでください。');
        }
        room.prompt.answered = true;
        room.prompt.answer = body.value;
        activity(room);
        return showJson(res, 200, { answered: true });
      }
      throw new RequestError(405, 'invalidMethod', '利用できない操作です。');
    } catch (error) {
      if (error instanceof RequestError) return showJson(res, error.status, { error: error.code, message: error.message });
      return showJson(res, 500, { error: 'serverError', message: '処理中にエラーが発生しました。' });
    }
  };
}
