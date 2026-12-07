// 日本歩兵聯隊長（IJA Infantry Regimental Commander）ブラウザ版 シナリオ1「討伐Ⅰ」
// ルールはボンサイ・ゲームズ版ルールブック、プレイヤー・エイド、プレイシートに従う
'use strict';
{
const $ = id => document.getElementById(id);
const d6 = () => 1 + Math.floor(Math.random() * 6);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ===== カード（60枚）：[地形, 中国軍の行動, 配兵マーク, 画像番号, 枚数] =====
const T = { open: '平地', woods: '林', river: '河川', hamlet: '村', town: '町', hill: '高地' };
const A = { withdraw: '後退', refit: '回復', advance: '前進', attack: '攻撃' };
const CARD_LIST = [
  ['open', 'withdraw', 0, 1, 10], ['open', 'refit', 0, 6, 3], ['open', 'advance', 0, 4, 3], ['open', 'attack', 0, 2, 6],
  ['open', 'withdraw', 1, 8, 2], ['open', 'refit', 1, 7, 2], ['open', 'advance', 1, 5, 2], ['open', 'attack', 1, 3, 2],
  ['woods', 'withdraw', 0, 17, 2], ['woods', 'refit', 0, 16, 1], ['woods', 'attack', 0, 15, 1],
  ['woods', 'withdraw', 1, 19, 2], ['woods', 'refit', 1, 20, 1], ['woods', 'attack', 1, 18, 1],
  ['river', 'withdraw', 0, 21, 3], ['river', 'advance', 0, 24, 1], ['river', 'attack', 0, 22, 2],
  ['hamlet', 'withdraw', 0, 23, 1], ['hamlet', 'withdraw', 1, 27, 1], ['hamlet', 'refit', 1, 26, 1], ['hamlet', 'attack', 1, 25, 1],
  ['town', 'withdraw', 0, 28, 1], ['town', 'withdraw', 1, 29, 2], ['town', 'refit', 1, 30, 1], ['town', 'attack', 1, 31, 1],
  ['hill', 'withdraw', 0, 10, 1], ['hill', 'refit', 0, 32, 1], ['hill', 'attack', 0, 9, 1],
  ['hill', 'withdraw', 1, 14, 1], ['hill', 'refit', 1, 12, 1], ['hill', 'advance', 1, 11, 2], ['hill', 'attack', 1, 11, 1],
];
// 地形の影響（カード左右のアイコン）
const TERRAIN = {
  open: { dice: 0, shift: 0 }, woods: { dice: -1, shift: 0, noMarch: true }, river: { dice: 0, shift: 0, noMarch: true, disrupt: true },
  hamlet: { dice: -1, shift: 0 }, town: { dice: -2, shift: -1, noAssault: true }, hill: { dice: -2, shift: -1, noMarch: true, range: true },
};
// 中国軍ユニット 21個（D=ダミー）
const KMT_VALUES = [3, 4, 4, 4, 4, 4, 5, 5, 6, 'D', 1, 1, 2, 2, 2, 3, 3, 3, 'D', 'D', 'D'];

// ===== 表（プレイヤー・エイド） =====
const KMT_CRT = [ // [ダイス目1〜6][戦闘力1〜6]
  ['NE', 'NE', '1', '1', '2', '2'], ['NE', '1', '2', '2', '3', '2'], ['D', 'D', 'D', 'D', '1D', '2D'],
  ['D', 'D', '1D', '1D', '1D', '2D'], ['D', '1D', '1D', '2D', '2D', '3D'], ['1D', '2D', '2D', '2D', '3D', '3D']];
const NORMAL_COLS = ['1:2以下', '1:1', '2:1', '3:1', '4:1', '5:1', '6:1', '7:1以上'];
const NORMAL_CRT = { // ダイス目 -1〜6
  '-1': ['6D/NE', '7D/D', '6/D', '5D/D', '5/NE', '4D/D', '4D/D', '4/D'],
  '0': ['8D/D', '6/D', '5D/D', '5D/NE', '6D/D', '5/D', '4/D', '3/D'],
  '1': ['6D/D', '7D/D', '5D/NE', '4D/D', '5D/D', '4/DD', '3D/D', '3D/DD'],
  '2': ['4D/NE', '5D/NE', '5D/D', '5D/D', '5/D', '3D/D', '5/DD', '3D/DD'],
  '3': ['7/D', '5D/D', '5/D', '5D/D', '4/D', '3/D', '4/D', '4/DD'],
  '4': ['5D/D', '5/D', '5D/D', '4/D', '6/DD', '4/D', '5/DD', '2D/R'],
  '5': ['6/D', '5D/D', '5/D', '6/DD', '5/D', '3D/D', '2D/R', '3/DD'],
  '6': ['5D/D', '5/D', '6/DD', '5/D', '6/DD', '5/DD', '4/DD', '2D/E'] };
const ASSAULT_COLS = ['-4以下', '-3', '-2', '-1', '0', '+1,+2', '+3,+4', '+5,+6', '+7以上'];
const ASSAULT_CRT = {
  '-1': ['18/R', '17/R', '16/R', '15/R', '14/R', '14/DD', '13/DD', '13/R', '12/R'],
  '0': ['16/NE', '16/NE', '16/R', '15/NE', '14/R', '13/DD', '13/R', '12/DD', '11/DD'],
  '1': ['17/NE', '17/R', '15/NE', '15/DD', '14/NE', '14/E', '12/NE', '13/E', '12/NE'],
  '2': ['17/R', '16/DD', '15/DD', '14/R', '14/DD', '13/NE', '13/DD', '12/NE', '10/R'],
  '3': ['16/E', '16/E', '15/E', '14/NE', '14/E', '13/R', '13/E', '11/DD', '11/E'],
  '4': ['16/DD', '16/R', '15/NE', '11/E', '13/R', '13/E', '12/R', '12/E', '11/DD'],
  '5': ['16/NE', '16/NE', '15/E', '11/R', '14/E', '12/DD', '12/E', '11/R', '10/E'],
  '6': ['16/R', '15/E', '14/R', '14/E', '13/R', '12/E', '11/R', '11/E', '9/E'] };
const DIGNITY_TABLE = [10, 11, 12, 13, 14, 15];
const ABILITY_TABLE = [[8, -2], [9, -1], [9, 0], [9, 1], [9, 1], [10, 2]];
// 威厳記録トラック・不満記録トラックの判定成功値（DR ≦ 値）
const dignityDR = v => v <= 0 ? 0 : v <= 2 ? 4 : v <= 5 ? 5 : v <= 9 ? 6 : v <= 14 ? 7 : v <= 20 ? 8 : v <= 27 ? 9 : v <= 35 ? 10 : 11;
const discontentDR = v => v <= 4 ? 11 : v <= 9 ? 10 : v <= 13 ? 9 : v <= 17 ? 8 : v <= 21 ? 7 : v <= 25 ? 6 : v <= 29 ? 5 : 4;

const BN_NAME = { 1: '第一大隊', 2: '第二大隊', 3: '第三大隊', 21: '第二一大隊' };
const BN_COS = { 1: [1, 2, 3, 4], 2: [5, 6, 7, 8], 3: [9, 10, 11, 12], 21: [21, 22, 23, 24] };
const COL = 'ABCDE';
const cellName = (r, c) => COL[c] + '-' + (r + 1);

// ===== 状態 =====
let S = null;
function log(t, cls) { const d = document.createElement('div'); d.textContent = t; if (cls) d.className = cls; $('log').append(d); $('log').scrollTop = 1e9; }

// ===== 中央の確認・選択 =====
function ask(title, lines = [], buttons = [{ label: '確認', value: true, main: true }], opt = {}) {
  if (!Array.isArray(buttons)) { opt = buttons; buttons = [{ label: '確認', value: true, main: true }]; }
  return new Promise(res => {
    if (opt.big) $('prompt').replaceChildren();
    $('modal').classList.toggle('peek', !!opt.peek); $('modal').classList.toggle('big', !!opt.big);
    $('mtitle').textContent = title;
    $('mimg').hidden = !opt.img; if (opt.img) $('mimg').src = opt.img;
    $('mbody').replaceChildren(...lines.map(l => { const d = document.createElement('div'); d.textContent = l; return d; }));
    $('mbtns').replaceChildren(...buttons.map(b => { const e = document.createElement('button'); e.textContent = b.label; if (b.main) e.className = 'main';
      if (b.hover) { e.onmouseenter = b.hover; e.onfocus = b.hover; }
      e.onclick = () => { $('modal').hidden = true; res(b.value); }; return e; }));
    $('modal').hidden = false; $('mbtns').querySelector('button')?.focus();
  });
}
// 右の欄に選択肢を出して待つ
let waiting = null;
function prompt(title, buttons) {
  return new Promise(res => {
    const p = $('prompt'); p.replaceChildren();
    const t = document.createElement('div'); t.className = 't'; t.textContent = title; p.append(t);
    for (const b of buttons) { const e = document.createElement('button'); e.textContent = b.label; if (b.main) e.className = 'main'; e.onclick = () => { waiting = null; res(b.value); }; p.append(e); }
    waiting = res;
  });
}
const roll2 = () => { const a = d6(), b = d6(); return { a, b, sum: a + b, text: `${a}+${b}=${a + b}` }; };

// ===== 不満・威厳 =====
function addDiscontent(bn, n, why) {
  if (!n) return;
  const cmd = S.cmd[bn]; const add = n > 0 && bn === 21 ? n * 2 : n;
  const before = cmd.discontent; cmd.discontent = Math.max(0, Math.min(33, cmd.discontent + add));
  log(`${cmd.name}（${BN_NAME[bn]}長）の不満 ${before}→${cmd.discontent}（${why}）`);
}
function addDignity(n, why) {
  const before = S.dignity; S.dignity = Math.max(0, Math.min(44, S.dignity + n));
  log(`聯隊長の威厳 ${before}→${S.dignity}（${why}）`, n < 0 ? '' : 'h');
  if (S.dignity <= 0) throw new GameOver();
}
class GameOver extends Error {}

// ===== 地図 =====
const card = (r, c) => S.map[r][c];
const kmtAt = (r, c) => S.kmt.filter(u => u.r === r && u.c === c);
const jpAt = (r, c) => S.jp.filter(u => u.r === r && u.c === c);
const inRange = (fr, fc, tr, tc) => (fr === tr && fc === tc) || (!card(fr, fc).down && TERRAIN[card(fr, fc).t].range && Math.abs(fr - tr) <= 1 && Math.abs(fc - tc) <= 1);
function moveDir(c, die, dy) {
  let dx;
  if (c === 0) dx = die <= 3 ? 0 : 1; else if (c === 4) dx = die === 1 ? -1 : die <= 3 ? -1 : 0;
  else dx = die === 1 ? -1 : die === 2 ? -1 : die <= 4 ? 0 : 1;
  const side = (c === 0 && die === 6) || (c === 4 && die === 1) || (c > 0 && c < 4 && (die === 1 || die === 6));
  return { dx, dy: side ? 0 : dy };
}
const dirName = (dx, dy) => ({ '-1,-1': '左上', '0,-1': '上', '1,-1': '右上', '-1,0': '左', '1,0': '右', '-1,1': '左下', '0,1': '下', '1,1': '右下' }[dx + ',' + dy]);

// ===== 日本軍ユニット =====
const jpName = u => u.kind === 'bn' ? BN_NAME[u.bn] : `第${u.co}中隊`;
function bnStrength(bn) { return S.cos.filter(c => c.bn === bn && c.role === 'box').reduce((t, c) => t + (c.flipped ? 2 : 3), 0); }
const strength = u => u.kind === 'bn' ? bnStrength(u.bn) : (S.cos.find(c => c.co === u.co).flipped ? 2 : 3);
function addDamage(u, n) {
  const bn = u.bn; const cmd = S.cmd[bn];
  let pos = cmd.damage + n; const laps = Math.floor(pos / 14); cmd.damage = pos % 14;
  log(`${BN_NAME[bn]}の損害 +${n}（損害記録 ${cmd.damage}）`);
  return laps;
}
async function applyLaps(bn, laps) {
  for (let i = 0; i < laps; i++) {
    const left = S.cos.filter(c => c.bn === bn && !c.flipped);
    if (left.length) {
      const pieceOf = c => S.jp.find(j => c.role === 'box' ? (j.kind === 'bn' && j.bn === bn) : (j.kind === 'co' && j.co === c.co));
      const effect = c => { const p = pieceOf(c); if (!p) return '（地図に出ていない中隊）';
        const now = strength(p); return c.role === 'box' ? `→ ${BN_NAME[bn]}の駒（第${S.cos.filter(x => x.bn === bn && x.role === 'box').map(x => x.co).join('・')}中隊）が戦闘力 ${now}→${now - 1}` : `→ 単独の第${c.co}中隊の駒が戦闘力 ${now}→${now - 1}`; };
      const co = left.length === 1 ? left[0].co : await ask(`${BN_NAME[bn]}の損害が一周しました`, ['裏返す中隊を選んでください。裏返った中隊は戦闘力が3から2になります。', 'ボタンにマウスを乗せると、弱くなる駒が盤上で光ります。'],
        left.map(c => ({ label: `第${c.co}中隊　${effect(c)}`, value: c.co, hover: () => { const p = pieceOf(c); marks([], p ? [p] : []); } })), { peek: true });
      marks();
      S.cos.find(c => c.co === co).flipped = true; log(`第${co}中隊を裏返した`);
    }
    addDiscontent(bn, 1, '損害記録が一周');
  }
}

// ===== 描画 =====
// 盤上の矢印（中国軍の移動・攻撃）と光る駒
function marks(arrows = [], flash = []) { S.arrows = arrows; S.flash = flash; render(); }
function drawArrows() {
  const map = $('map'); const list = S.arrows || []; if (!list.length) return;
  const W = map.clientWidth, H = map.clientHeight;
  const pt = (r, c) => {
    if (r < 0) return [W * (c + .5) / 5, -26];
    if (r > 4) return [W * (c + .5) / 5, H + 26];
    const el = map.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`); return [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2];
  };
  const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('class', 'arrows');
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  svg.innerHTML = '<defs><marker id="ah-r" markerWidth="5" markerHeight="5" refX="3.5" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5z" fill="#ff3b30"/></marker><marker id="ah-b" markerWidth="5" markerHeight="5" refX="3.5" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5z" fill="#4fc3ff"/></marker></defs>';
  for (const a of list) {
    const [x1, y1] = pt(a.fr, a.fc), [x2, y2] = pt(a.tr, a.tc); const col = a.atk ? 'r' : 'b';
    const d = Math.hypot(x2 - x1, y2 - y1) || 1; const k = Math.min(30, d * .3);
    const l = document.createElementNS(ns, 'line');
    Object.entries({ x1: x1 + (x2 - x1) / d * k, y1: y1 + (y2 - y1) / d * k, x2: x2 - (x2 - x1) / d * k, y2: y2 - (y2 - y1) / d * k,
      stroke: a.atk ? '#ff3b30' : '#4fc3ff', 'stroke-width': 7, 'marker-end': `url(#ah-${col})`, 'stroke-linecap': 'round' }).forEach(([n, v]) => l.setAttribute(n, v));
    svg.append(l);
  }
  map.append(svg);
}
function render() {
  $('turn').textContent = S.turn ? `ターン ${S.turn}/10` : '';
  $('phase').textContent = S.phase || '';
  const map = $('map'); map.replaceChildren();
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const cd = card(r, c); const el = document.createElement('div'); el.className = 'cell'; el.dataset.r = r; el.dataset.c = c;
    el.style.backgroundImage = `url(img/card_${cd.down ? 'back' : String(cd.img).padStart(2, '0')}.jpg)`;
    if (cd.patch && !cd.down) { const p = document.createElement('div'); p.className = 'patch'; p.textContent = A[cd.a]; el.append(p); }
    const l = document.createElement('div'); l.className = 'lbl'; l.textContent = cellName(r, c); el.append(l);
    const box = document.createElement('div'); box.className = 'units';
    for (const u of kmtAt(r, c)) box.append(kmtToken(u));
    for (const u of jpAt(r, c)) box.append(jpToken(u));
    el.append(box); map.append(el);
  }
  const camp = $('campUnits'); camp.replaceChildren(...S.jp.filter(u => u.r === 5).map(jpToken));
  drawArrows();
  renderRegiment();
}
function kmtToken(u) {
  const e = document.createElement('div'); e.className = 'u kmt' + (u.revealed && u.v === 'D' ? ' dummy' : '') + (S.flash?.includes(u) ? ' flash' : '');
  e.textContent = u.revealed ? u.v : '?'; e.title = '中国軍' + (u.revealed ? ' 戦闘力' + u.v : '');
  if (u.dis) { const b = document.createElement('span'); b.className = 'dis'; b.textContent = u.dis; e.append(b); }
  return e;
}
// 駒の中身：大隊は入っている中隊、中隊はどの大隊から出ているか
function unitSub(u) {
  if (u.kind === 'bn') { const cs = S.cos.filter(c => c.bn === u.bn && c.role === 'box'); return cs.length ? '第' + cs.map(c => c.co + (c.flipped ? '(裏)' : '')).join('・') + '中隊' : '中隊なし'; }
  const c = S.cos.find(x => x.co === u.co); return BN_NAME[u.bn] + 'から単独' + (c.flipped ? '(裏)' : '');
}
function jpToken(u) {
  const e = document.createElement('div'); e.className = `u jp b${u.bn}` + (S.sel === u ? ' sel' : '') + (u.done ? ' done' : '') + (S.flash?.includes(u) ? ' flash' : '');
  e.innerHTML = `<span>${esc(jpName(u))}</span><span class="sub">${esc(unitSub(u))}</span><span class="str">戦闘力${strength(u)}</span>`;
  if (u.dis) { const b = document.createElement('span'); b.className = 'dis'; b.textContent = u.dis; e.append(b); }
  e.onclick = ev => { ev.stopPropagation(); S.onUnit?.(u); };
  return e;
}
function renderRegiment() {
  const R = $('regiment');
  const rows = [1, 2, 3, 21].map(bn => {
    const c = S.cmd[bn];
    const cos = S.cos.filter(x => x.bn === bn).map(x => `<span class="co${x.flipped ? ' flip' : ''}${x.role === 'direct' ? ' out' : ''}${x.role === 'off' ? ' rest' : ''}">第${x.co}中隊 ${x.flipped ? 2 : 3}${x.flipped ? '(裏)' : ''}<br><small>${x.role === 'box' ? '大隊の駒に入る' : x.role === 'direct' ? '単独の駒' : '出ていない'}</small></span>`).join('');
    const st = S.bnStatus?.[bn] || '';
    const off = st === '不参加';
    return `<tr${off ? ' class="off"' : ''}><td>${BN_NAME[bn]}${st ? '（' + st + '）' : ''}${S.gun === bn ? '<br><small>聯隊砲配属</small>' : ''}<br><small>大隊長 ${esc(c.name)}<br>指揮${c.cc}・攻撃${c.shift >= 0 ? '+' : ''}${c.shift}</small></td><td>${c.discontent}<br><small>DR≦${discontentDR(c.discontent)}</small></td><td>${c.damage}</td><td><div class="cos">${cos}</div></td></tr>`;
  }).join('');
  R.innerHTML = `<div>聯隊長 西　威厳 <b>${S.dignity}</b>（DR≦${dignityDR(S.dignity)}）　撃破 ${S.kills}/2</div>
    <table><tr><th>大隊</th><th>不満</th><th>損害</th><th>中隊</th></tr>${rows}</table>
    <small>数字は中隊の戦闘力（表3・裏2）。点線の中隊は大隊から抜き出して単独の駒で地図に出ています。</small>`;
}
function highlight(list, cls) { for (const { r, c } of list) document.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`)?.classList.add(cls); }
function waitCell(cands) {
  return new Promise(res => {
    const prev = S.onCell; S.onCell = (r, c) => { const hit = cands.find(x => x.r === r && x.c === c); if (hit) { S.onCell = prev; res(hit); } };
  });
}
$('map').addEventListener('click', e => { const cell = e.target.closest('.cell'); if (cell && S?.onCell) S.onCell(+cell.dataset.r, +cell.dataset.c); });

// ===== 中国軍ユニットを表にする =====
function reveal(list) {
  const out = [];
  for (const u of list) {
    if (!u.revealed) { u.revealed = true; out.push(`${cellName(u.r, u.c)}の中国軍ユニットを表にした：${u.v === 'D' ? 'ダミー（取り除く）' : '戦闘力' + u.v}`); }
  }
  S.kmt = S.kmt.filter(u => !(u.revealed && u.v === 'D'));
  out.forEach(t => log(t));
  return out;
}
function destroy(u, why) { S.kmt = S.kmt.filter(x => x !== u); S.kills++; log(`${cellName(u.r, u.c)}の中国軍ユニット（戦闘力${u.v}）を撃破（${why}）`, 'h');
  if (S.extended) addDignity(1, '延長ボーナス'); }
function disruptKmt(u, n, why) { u.dis += n; if (u.dis >= 3) { destroy(u, '混乱レベル3' + (why ? '・' + why : '')); return true; } return false; }

// ===== 中国軍の攻撃（反応攻撃・攻撃フェイズ共通） =====
async function kmtAttack(k, target, kind) {
  const die = d6(); const res = KMT_CRT[die - 1][k.v - 1];
  const dmg = parseInt(res) || 0; const dis = res.includes('D') ? 1 : 0;
  const lines = [`${kind}：${cellName(k.r, k.c)}の中国軍（戦闘力${k.v}） → ${jpName(target)}`, `ダイス ${die}　結果 ${res}`];
  log(`${kind} 中国軍${k.v}→${jpName(target)} ダイス${die} ${res}`);
  let laps = 0;
  if (dmg) { laps = addDamage(target, dmg); lines.push(`${BN_NAME[target.bn]}の損害 +${dmg}`); }
  if (dis) { target.dis += dis; lines.push(`${jpName(target)}は混乱（混乱レベル${target.dis}）`); }
  marks([{ fr: k.r, fc: k.c, tr: target.r, tc: target.c, atk: true }], [k, target]);
  await ask(res === 'NE' ? `${kind}：効果なし` : `${kind}：${jpName(target)}に損害`, lines, { peek: true });
  marks();
  await applyLaps(target.bn, laps); render();
}
// 5.6 裏面のカード：日本軍ユニットが移動を終えたら、1つ上の段の全カードを表にして配兵する
async function revealAbove(u) {
  const r = u.r - 1; if (r < 0 || u.r > 4) return;
  const row = [0, 1, 2, 3, 4].filter(c => card(r, c).down); if (!row.length) return;
  const lines = [];
  for (const c of row) {
    const cd = card(r, c); cd.down = false;
    let t = `${cellName(r, c)}：${T[cd.t]}`;
    if (cd.mark) { const k = S.pool.shift(); if (k) { k.r = r; k.c = c; S.kmt.push(k); t += '（配兵マーク：中国軍ユニットを配置）'; } }
    for (const k of kmtAt(r, c)) if (cd.t === 'river' && !k.revealedRiver) { k.revealedRiver = true; if (!disruptKmt(k, 1, '河川')) t += '（河川にいた中国軍は混乱+1）'; }
    lines.push(t);
  }
  lines.forEach(l => log(l)); render();
  await ask(`${r + 1}段目のカードを表にしました`, lines);
}
async function reactionAttack(u) {
  if (u.r === 5) return;
  const attackers = S.kmt.filter(k => !k.dis && inRange(k.r, k.c, u.r, u.c));
  if (!attackers.length) return;
  const msgs = reveal(attackers); render();
  if (msgs.length) await ask('中国軍ユニットを表にしました', msgs);
  for (const k of attackers) if (S.kmt.includes(k)) await kmtAttack(k, u, '反応攻撃');
}

// ===== 日本軍の移動 =====
function neighbors(r, c) { const o = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const nr = r + dr, nc = c + dc; if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) o.push([nr, nc]); } return o; }
function moveTargets(u) {
  const step = u.r === 5 ? [0, 1, 2, 3, 4].map(c => [4, c]) : neighbors(u.r, u.c);
  const normal = step.map(([r, c]) => ({ r, c, march: false }));
  if (u.r === 0) normal.push({ r: -1, c: u.c, march: false, out: true });
  const march = [];
  const canStart = u.r === 5 || !(TERRAIN[card(u.r, u.c).t].noMarch && card(u.r, u.c).t !== 'hill') && !kmtAt(u.r, u.c).length;
  if (canStart) {
    for (const [mr, mc] of step) {
      const m = card(mr, mc);
      if (m.down || ['river', 'woods', 'hill'].includes(m.t) || kmtAt(mr, mc).length) continue;
      for (const [r, c] of neighbors(mr, mc)) {
        if (u.r !== 5 && r === u.r && c === u.c) continue;
        if (card(r, c).down || ['river', 'woods'].includes(card(r, c).t)) continue;
        if (normal.some(x => x.r === r && x.c === c) || march.some(x => x.r === r && x.c === c)) continue;
        march.push({ r, c, march: true });
      }
    }
  }
  return [...normal, ...march];
}
async function jpMove(u) {
  if (u.kind === 'bn') {
    const dr = dignityDR(S.dignity); const ro = roll2(); const ok = ro.sum <= dr;
    log(`${jpName(u)}の移動判定 ${ro.text}（DR≦${dr}）${ok ? '成功' : '失敗'}`);
    if (!ok) {
      const v = await ask(`${jpName(u)}の移動判定は失敗`, [`ダイス ${ro.text}（威厳${S.dignity}：DR≦${dr}）`, '移動命令を出すと、大隊長の不満+1、聯隊長の威厳−1で移動できます。'],
        [{ label: '移動命令を出す', value: true, main: true }, { label: '移動させない', value: false }]);
      if (!v) { u.moved = true; u.done = true; return; }
      addDiscontent(u.bn, 1, '移動命令'); addDignity(-1, '移動命令');
    } else await ask(`${jpName(u)}の移動判定は成功`, [`ダイス ${ro.text}（DR≦${dr}）`]);
  }
  const t = moveTargets(u); render();
  highlight(t.filter(x => !x.march && !x.out), 'move'); highlight(t.filter(x => x.march), 'march');
  const outBtn = t.some(x => x.out);
  const pick = await Promise.race([waitCell(t.filter(x => !x.out)),
    prompt(`${jpName(u)}の移動先を地図で選んでください（緑＝1枚、青＝強行軍2枚）`,
      [...(outBtn ? [{ label: '中国軍陣地へ突破する', value: 'out' }] : []), ...(u.kind === 'co' ? [{ label: '移動をやめる', value: 'cancel' }] : [])])]);
  S.onCell = null;
  if (pick === 'cancel') return;
  u.moved = true; u.done = true;
  if (pick === 'out') { S.jp = S.jp.filter(x => x !== u); log(`${jpName(u)}は中国軍陣地へ突破した（このシナリオには戻らない）`, 'h'); render(); return; }
  const from = u.r === 5 ? '日本軍陣地' : cellName(u.r, u.c);
  u.r = pick.r; u.c = pick.c;
  log(`${jpName(u)}：${from} → ${cellName(u.r, u.c)}${pick.march ? '（強行軍）' : ''}`);
  if (pick.march) { u.dis++; log(`${jpName(u)}は強行軍で混乱+1`); if (u.kind === 'bn') addDiscontent(u.bn, 1, '強行軍'); }
  if (card(u.r, u.c).t === 'river' && !card(u.r, u.c).down) { u.dis++; log(`${jpName(u)}は河川に入って混乱+1`); }
  render();
  await revealAbove(u);
  await reactionAttack(u);
}

// ===== 日本軍の攻撃 =====
function attackTargets(u) {
  const out = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) if (kmtAt(r, c).length && inRange(u.r, u.c, r, c)) out.push({ r, c });
  return out;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function splitResult(s) { const [l, r] = s.split('/').map(x => x.trim()); return { dmg: parseInt(l) || 0, jdis: l.includes('D') ? 1 : 0, kres: r }; }
async function jpAttack(u) {
  const tg = attackTargets(u); render(); highlight(tg, 'target');
  const pick = await Promise.race([waitCell(tg), prompt(`${jpName(u)}の攻撃目標（赤い枠）を選んでください`, [{ label: '攻撃しない', value: 'cancel' }])]);
  S.onCell = null; if (pick === 'cancel') return;
  if (u.kind === 'bn') {
    const cmd = S.cmd[u.bn]; const dr = discontentDR(cmd.discontent); const ro = roll2(); const ok = ro.sum <= dr;
    log(`${jpName(u)}の攻撃判定 ${ro.text}（不満${cmd.discontent}：DR≦${dr}）${ok ? '成功' : '失敗'}`);
    if (u.bn !== 21 && S.gun !== u.bn) addDiscontent(u.bn, 1, '攻撃判定');
    if (!ok) {
      const v = await ask(`${jpName(u)}の攻撃判定は失敗`, [`ダイス ${ro.text}（DR≦${dr}）`, '攻撃命令を出すと、大隊長の不満+1、聯隊長の威厳−1で攻撃できます。'],
        [{ label: '攻撃命令を出す', value: true, main: true }, { label: '攻撃しない', value: false }]);
      u.attacked = true; u.done = true;
      if (!v) { render(); return; }
      addDiscontent(u.bn, 1, '攻撃命令'); addDignity(-1, '攻撃命令');
    } else await ask(`${jpName(u)}の攻撃判定は成功`, [`ダイス ${ro.text}（DR≦${dr}）`]);
  }
  u.attacked = true; u.done = true;
  const cd = card(pick.r, pick.c); const ter = TERRAIN[cd.t];
  const mode = ter.noAssault ? 'normal' : await ask('攻撃の方法', [`目標：${cellName(pick.r, pick.c)}（${T[cd.t]}）`, '突撃は戦闘力の差で解決し、終わったあと大隊長の不満が4上がります（聯隊直轄中隊は上がりません）。'],
    [{ label: '通常攻撃', value: 'normal', main: true }, { label: '突撃', value: 'assault' }]);
  const defenders = kmtAt(pick.r, pick.c); const msgs = reveal(defenders); render();
  if (msgs.length) await ask('中国軍ユニットを表にしました', msgs);
  const targets = kmtAt(pick.r, pick.c);
  if (!targets.length) {
    await ask('ダミーでした', ['目標の中国軍ユニットはダミーだけでした。攻撃は行われたものとして扱います。']);
    if (mode === 'assault' && u.kind === 'bn') addDiscontent(u.bn, S.gun === u.bn ? 3 : 4, '突撃'); render(); return;
  }
  const att = strength(u); const def = targets.reduce((t, k) => t + k.v, 0);
  let shift = ter.shift; const shifts = [];
  if (ter.shift) shifts.push(`${T[cd.t]} ${ter.shift}`);
  if (u.kind === 'bn') { shift += 1; shifts.push('大隊 +1'); if (S.gun === u.bn) { shift += 1; shifts.push('聯隊砲 +1'); } const s = S.cmd[u.bn].shift; if (s) { shift += s; shifts.push(`大隊長 ${s > 0 ? '+' : ''}${s}`); } }
  const die = d6(); const fdie = clamp(die + ter.dice, -1, 6);
  let col, colName, res;
  if (mode === 'normal') {
    const base = att < def ? 0 : Math.min(7, Math.floor(att / def));
    col = clamp(base + shift, 0, 7); colName = NORMAL_COLS[col]; res = NORMAL_CRT[fdie][col];
  } else {
    const diff = att - def; const base = diff <= -4 ? 0 : diff >= 7 ? 8 : diff <= 0 ? diff + 4 : diff <= 2 ? 5 : diff <= 4 ? 6 : 7;
    col = clamp(base + shift, 0, 8); colName = ASSAULT_COLS[col]; res = ASSAULT_CRT[fdie][col];
  }
  const { dmg, jdis, kres } = splitResult(res);
  const lines = [`${jpName(u)}（戦闘力${att}）→ ${cellName(pick.r, pick.c)}の中国軍（戦闘力合計${def}）`,
    mode === 'normal' ? `戦闘比 ${att}:${def}` : `戦闘力差 ${att - def >= 0 ? '+' : ''}${att - def}`,
    `コラム・シフト ${shift >= 0 ? '+' : ''}${shift}${shifts.length ? '（' + shifts.join('、') + '）' : ''} → ${colName}`,
    `ダイス ${die}${ter.dice ? `（${T[cd.t]} ${ter.dice}）→ ${fdie}` : ''}　結果 ${res}`];
  log(`${mode === 'normal' ? '通常攻撃' : '突撃'} ${jpName(u)}→${cellName(pick.r, pick.c)} ${colName} ダイス${die}→${fdie} ${res}`);
  let laps = 0;
  if (dmg) { laps = addDamage(u, dmg); lines.push(`日本軍：${BN_NAME[u.bn]}の損害 +${dmg}`); }
  if (jdis) { u.dis++; lines.push(`日本軍：${jpName(u)}は混乱`); }
  const kmtLines = await applyKmtResult(kres, targets);
  lines.push(...kmtLines);
  render();
  await ask(`${mode === 'normal' ? '通常攻撃' : '突撃'}の結果`, lines);
  await applyLaps(u.bn, laps);
  if (mode === 'assault' && u.kind === 'bn') addDiscontent(u.bn, S.gun === u.bn ? 3 : 4, '突撃');
  render();
}
async function applyKmtResult(kres, targets) {
  const out = [];
  if (kres === 'NE') { out.push('中国軍：効果なし'); return out; }
  for (const k of targets) {
    const at = cellName(k.r, k.c);
    if (kres === 'E') { destroy(k, '戦闘結果E'); out.push(`中国軍：${at}の戦闘力${k.v}を撃破`); continue; }
    if (kres === 'D' || kres === 'DD') { const n = kres === 'D' ? 1 : 2; out.push(`中国軍：${at}の戦闘力${k.v}は混乱+${n}`); if (disruptKmt(k, n)) out.push('　→ 混乱レベル3で撃破'); continue; }
    if (kres === 'R') {
      const die = d6(); const { dx, dy } = moveDir(k.c, die, -1); const nr = k.r + dy, nc = k.c + dx;
      if (nr < 0) { out.push(`中国軍：${at}の戦闘力${k.v}は退却（ダイス${die}）で地図外へ → 撃破`); destroy(k, '地図外へ退却'); continue; }
      k.r = nr; k.c = nc; let n = 1; if (S.jp.some(j => j.r < 5 && inRange(j.r, j.c, nr, nc))) n++;
      if (card(nr, nc).t === 'river' && !card(nr, nc).down) n++;
      out.push(`中国軍：${at}の戦闘力${k.v}はダイス${die}で${dirName(dx, dy)}の${cellName(nr, nc)}へ退却、混乱+${n}`);
      if (disruptKmt(k, n)) out.push('　→ 混乱レベル3で撃破');
    }
  }
  return out;
}

// ===== 回復 =====
async function recovery() {
  S.phase = '日本軍回復フェイズ'; S.jp.forEach(u => u.done = false);
  const lines = []; const ok1 = [];
  const tg = S.jp.filter(x => x.dis && x.r < 5);
  if (!tg.length) { render(); await ask('日本軍回復フェイズ', ['混乱している日本軍ユニットはいません。回復するものはありません。'], { big: true }); return; }
  for (const u of tg) {
    const n = u.dis;
    for (let i = 0; i < n; i++) {
      const dr = u.kind === 'bn' ? S.cmd[u.bn].cc : dignityDR(S.dignity); const ro = roll2(); const ok = ro.sum <= dr;
      if (ok) { u.dis--; if (!ok1.includes(u)) ok1.push(u); }
      lines.push(`${jpName(u)}：2ダイス ${ro.text}（${dr}以下で回復）→ ${ok ? '混乱が1つ取れた' : '失敗'}`);
    }
  }
  lines.forEach(l => log(l));
  lines.unshift('混乱している日本軍ユニットが、混乱を取れるか判定しました。');
  marks([], tg);
  await ask('日本軍回復フェイズ', lines, { big: true, peek: true });
  marks();
}

// ===== 中国軍行動フェイズ =====
async function kmtPhase() {
  const cd = S.deck.shift();
  log(`中国軍の行動カード：${T[cd.t]}「${A[cd.a]}」`, 'h');
  const EXPL = { refit: '混乱している中国軍ユニットは、すべて混乱が取れます。', withdraw: '混乱していない中国軍ユニットが、ダイスで決まった方向へ1マス下がります（日本軍と同じマスにいるものは動きません）。',
    advance: '混乱していない中国軍ユニットが、ダイスで決まった方向へ1マス進みます（日本軍と同じマスにいるものは動きません）。日本軍陣地まで抜けると威厳−1。', attack: '日本軍ユニットを射程に入れている中国軍ユニットが攻撃します。' };
  S.phase = '中国軍行動フェイズ'; S.jp.forEach(u => u.done = false); render();
  await ask(`中国軍行動フェイズ：${A[cd.a]}`, ['山札から中国軍の行動カードを1枚引きました。', `「${A[cd.a]}」　${EXPL[cd.a]}`], { big: true, img: `img/card_${String(cd.img).padStart(2, '0')}.jpg` });
  const lines = []; const arrows = []; const flash = [];
  if (cd.a === 'refit') { const d = S.kmt.filter(k => k.dis); d.forEach(k => k.dis = 0); flash.push(...d);
    lines.push(d.length ? `光っている中国軍ユニット${d.length}個の混乱が取れました。` : '混乱している中国軍ユニットはいませんでした。'); }
  if (cd.a === 'withdraw' || cd.a === 'advance') {
    const dy = cd.a === 'withdraw' ? -1 : 1;
    for (const k of [...S.kmt]) {
      if (k.dis || jpAt(k.r, k.c).some(j => j.r < 5)) continue;
      const die = d6(); const { dx, dy: my } = moveDir(k.c, die, dy); const nr = k.r + my, nc = k.c + dx; const from = cellName(k.r, k.c);
      arrows.push({ fr: k.r, fc: k.c, tr: nr, tc: nc });
      if (nr < 0) { S.kmt = S.kmt.filter(x => x !== k); lines.push(`${from}：ダイス${die} 中国軍陣地へ脱出（盤から消えた）`); continue; }
      if (nr > 4) { S.kmt = S.kmt.filter(x => x !== k); lines.push(`${from}：ダイス${die} 日本軍陣地へ突破（盤から消えた・威厳−1）`); addDignity(-1, '中国軍の突破'); continue; }
      k.r = nr; k.c = nc; flash.push(k); let t = `${from}：ダイス${die} ${dirName(dx, my)}の${cellName(nr, nc)}へ`;
      if (card(nr, nc).t === 'river' && !card(nr, nc).down) { t += '（河川で混乱+1）'; if (disruptKmt(k, 1, '河川')) t += ' → 撃破'; }
      lines.push(t);
    }
    if (!lines.length) lines.push('動ける中国軍ユニットはいなかった');
  }
  lines.forEach(l => log(l));
  if (lines.length) { marks(arrows, flash); await ask(`中国軍の${A[cd.a]}：結果`, lines, { peek: true }); marks(); }
  if (cd.a === 'attack') {
    const attackers = S.kmt.filter(k => !k.dis && S.jp.some(j => j.r < 5 && inRange(k.r, k.c, j.r, j.c)));
    if (!attackers.length) { await ask('中国軍の攻撃', ['攻撃できる中国軍ユニットはいなかった']); return; }
    const msgs = reveal(attackers); render(); if (msgs.length) await ask('中国軍ユニットを表にしました', msgs);
    for (const k of attackers) {
      if (!S.kmt.includes(k)) continue;
      const tg = S.jp.filter(j => j.r < 5 && inRange(k.r, k.c, j.r, j.c)); if (!tg.length) continue;
      const target = tg.length === 1 ? tg[0] : tg[await ask(`${cellName(k.r, k.c)}の中国軍（戦闘力${k.v}）の攻撃目標`, ['どの日本軍ユニットを攻撃させるか選んでください'], tg.map((j, i) => ({ label: jpName(j), value: i })))];
      await kmtAttack(k, target, '中国軍の攻撃');
    }
  }
}

// ===== フェイズ =====
async function movePhase() {
  S.phase = '日本軍移動フェイズ'; S.jp.forEach(u => { u.moved = false; u.done = false; }); render();
  await ask(`ターン${S.turn}　日本軍移動フェイズ`, ['日本軍ユニットを動かします。明るい駒を選んでください。'], { big: true });
  while (true) {
    const can = S.jp.filter(u => !u.moved && !u.dis && !(u.r < 5 && kmtAt(u.r, u.c).length));
    S.jp.forEach(u => u.done = !can.includes(u)); S.sel = null; render();
    if (!can.length) return;
    const u = await new Promise(res => { S.onUnit = x => { if (can.includes(x)) res(x); }; prompt('動かすユニットを選んでください（明るい駒）', [{ label: '移動フェイズを終える', value: null, main: true }]).then(res); });
    S.onUnit = null; if (!u) return;
    S.sel = u; render(); await jpMove(u); S.sel = null; checkMission();
  }
}
async function attackPhase() {
  S.phase = '日本軍攻撃フェイズ'; S.jp.forEach(u => { u.attacked = false; u.done = false; }); render();
  const any = S.jp.some(u => !u.dis && u.r < 5 && attackTargets(u).length);
  await ask('日本軍攻撃フェイズ', [any ? '攻撃できる日本軍ユニットが明るく表示されます。' : '攻撃できる日本軍ユニットはいません。'], { big: true });
  while (true) {
    const can = S.jp.filter(u => !u.attacked && !u.dis && u.r < 5 && attackTargets(u).length);
    S.jp.forEach(u => u.done = !can.includes(u)); S.sel = null; render();
    if (!can.length) return;
    const u = await new Promise(res => { S.onUnit = x => { if (can.includes(x)) res(x); }; prompt('攻撃するユニットを選んでください（明るい駒）', [{ label: '攻撃フェイズを終える', value: null, main: true }]).then(res); });
    S.onUnit = null; if (!u) return;
    S.sel = u; render(); await jpAttack(u); S.sel = null; checkMission();
  }
}
function checkMission() { if (S.kills >= 2 && !S.missionDone) { S.missionDone = true; log('任務達成：中国軍ユニットを2個撃破した', 'h'); } }

// ===== シナリオ（書いていない所は前のシナリオのものを引き継ぐ） =====
// 参加部隊：bns=大隊ユニット（box を付けたものはその中隊だけが大隊にいる）、direct=聯隊直轄中隊
const PART_1 = { 1: { bns: [[1, [2, 3, 4]]], direct: [1] }, 2: { bns: [[1, [2, 3, 4]]], direct: [1] },
  3: { bns: [[2, [6, 7, 8]]], direct: [5] }, 4: { bns: [[2, [6, 7, 8]]], direct: [5] },
  5: { bns: [[3, [10, 11, 12]]], direct: [9] }, 6: { bns: [[3, [10, 11, 12]]], direct: [9] } };
const PART_3 = { 1: { bns: [[1], [2], [21]], direct: [] }, 2: { bns: [[2], [3]], direct: [3, 4] }, 3: { bns: [[1]], direct: [9, 10, 11, 12] },
  4: { bns: [[1], [2], [3], [21]], direct: [] }, 5: { bns: [[1], [3]], direct: [5, 6] }, 6: { bns: [[3], [21]], direct: [] } };
const PART_5 = { 1: { bns: [[1], [3, [10, 11, 12]], [21]], direct: [9] }, 2: { bns: [[1], [3], [21]], direct: [5, 6, 7, 8] },
  3: { bns: [[1], [21]], direct: [11, 12] }, 4: { bns: [[2], [3]], direct: [1, 2, 3, 4] },
  5: { bns: [[2], [3, [10, 11, 12]], [21]], direct: [9] }, 6: { bns: [[1], [2], [3, [10, 11, 12]]], direct: [9] } };
const PART_8 = { 1: { bns: [[2], [3, [10, 11, 12]], [21]], direct: [9] }, 2: { bns: [[2], [3], [21]], direct: [1, 2, 3, 4] },
  3: { bns: [[2], [21]], direct: [11, 12] }, 4: { bns: [[1], [3]], direct: [5, 6, 7, 8] },
  5: { bns: [[1], [3, [10, 11, 12]], [21]], direct: [9] }, 6: { bns: [[1], [2], [3, [10, 11, 12]]], direct: [9] } };
const SCENARIOS = [
  { n: 1, name: '討伐Ⅰ', map: 'open', part: PART_1, gun: false },
  { n: 2, name: '討伐Ⅱ', map: 'open', part: PART_1, gun: false, after: { event: 1 } },
  { n: 3, name: 'ピストン作戦', map: 'open', part: PART_3, gun: true },
  { n: 4, name: '反転', map: 'open', part: PART_3, gun: true, after: { event: 2, supply: 3 } },
  { n: 5, name: '侵攻作戦Ⅰ', map: 'river', part: PART_5, gun: true },
  { n: 6, name: '救出作戦', map: 'river', part: PART_5, gun: true, after: { supply: 3 } },
  { n: 7, name: '侵攻作戦Ⅱ', map: 'river', part: PART_5, gun: true, after: { event: 3, supply: 3 } },
  { n: 8, name: '本製十万Ⅰ', map: 'hidden', part: PART_8, gun: true },
  { n: 9, name: '本製十万Ⅱ', map: 'hidden', part: PART_8, gun: true },
  { n: 10, name: '本製十万Ⅲ', map: 'final', part: PART_8, gun: true },
];
// 幕間悲喜劇（ダイス2個。書いてあるのは「2」の目だけで、ほかの目は何も起きない）
const EVENTS = {
  1: { text: '部下が猪を献上してくれたが、第一大隊長が食べてしまったのでぶん殴った。', run: () => { addDignity(-1, '幕間悲喜劇'); addDiscontent(1, 3, '幕間悲喜劇'); } },
  2: { text: '作戦中「肉が食べたい、魚を食べたい」と我儘を言って皆を困らせた。', run: () => addDignity(-2, '幕間悲喜劇') },
  3: { text: '作戦終了後、将兵をねぎらう為慰労会を開いた。', run: () => { addDignity(1, '幕間悲喜劇'); [1, 2, 3].forEach(b => addDiscontent(b, -3, '幕間悲喜劇')); } },
};

// ===== 保存（シナリオの合間ごと） =====
const SAVE_KEY = 'ijaRegimentCampaign';
function save(next) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ next, dignity: S.dignity, cmd: S.cmd, flips: S.cos.filter(c => c.flipped).map(c => c.co) })); } catch {}
}
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; } }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} }

// ===== 1本のシナリオ =====
function buildMap(sc) {
  const deck = [];
  for (const [t, a, m, img, n] of CARD_LIST) for (let i = 0; i < n; i++) deck.push({ t, a, mark: !!m, img, patch: t === 'hill' && a === 'advance', down: false });
  shuffle(deck);
  const take = pred => deck.splice(deck.findIndex(pred), 1)[0];
  const fixed = {};
  if (sc.map === 'river' || sc.map === 'final') for (let c = 0; c < 5; c++) fixed['2,' + c] = take(x => x.t === 'river');
  if (sc.map === 'final') fixed['1,2'] = take(x => x.t === 'town');
  const map = [];
  for (let r = 0; r < 5; r++) {
    const row = [];
    for (let c = 0; c < 5; c++) {
      const cd = fixed[r + ',' + c] || deck.shift();
      if ((sc.map === 'hidden' || sc.map === 'final') && r < 4 && !fixed[r + ',' + c]) cd.down = true;
      row.push(cd);
    }
    map.push(row);
  }
  return { deck, map };
}
async function runScenario(sc) {
  const { deck, map } = buildMap(sc);
  Object.assign(S, { sc, turn: 0, phase: '準備', deck, map, kmt: [], jp: [], kills: 0, gun: null, sel: null, missionDone: false, extended: false, bnStatus: {} });
  S.cos.forEach(c => c.role = 'off');
  $('scn').textContent = `シナリオ${sc.n}「${sc.name}」`;
  log(`━━━━ シナリオ${sc.n}「${sc.name}」 ━━━━`, 'h');
  S.pool = shuffle(KMT_VALUES.map(v => ({ v, revealed: false, dis: 0 })));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if (S.map[r][c].mark && !S.map[r][c].down) { const u = S.pool.shift(); u.r = r; u.c = c; S.kmt.push(u); }
  const lines = [];
  lines.push(sc.map === 'open' ? 'マップ：5段5列すべて表' : sc.map === 'river' ? 'マップ：3段目の全列に河川、ほかは表' :
    sc.map === 'hidden' ? 'マップ：4段目までは裏、5段目だけ表' : 'マップ：C-2に町、3段目の全列に河川、ほかの4段目までは裏、5段目だけ表');
  lines.push(`中国軍ユニット：表のカードの配兵マークに${S.kmt.length}個${sc.map === 'hidden' || sc.map === 'final' ? '（裏のカードは表にした時に配置）' : ''}`);
  const pd = d6(); const part = sc.part[pd];
  const involved = new Set();
  for (const [bn, box] of part.bns) {
    for (const co of BN_COS[bn]) S.cos.find(c => c.co === co).role = !box || box.includes(co) ? 'box' : 'off';
    S.jp.push({ kind: 'bn', bn, r: 5, c: 0, dis: 0 }); involved.add(bn); S.bnStatus[bn] = '参加';
  }
  for (const co of part.direct) { const c = S.cos.find(x => x.co === co); c.role = 'direct'; S.jp.push({ kind: 'co', bn: c.bn, co, r: 5, c: 0, dis: 0 }); involved.add(c.bn); S.bnStatus[c.bn] ||= '中隊を直轄に'; }
  for (const bn of [1, 2, 3, 21]) S.bnStatus[bn] ||= '不参加';
  const desc = [...part.bns.map(([bn, box]) => BN_NAME[bn] + (box ? `（第${box.join('・')}中隊）` : '')), ...(part.direct.length ? [`第${part.direct.join('・')}中隊（聯隊直轄）`] : [])];
  lines.push(`参加部隊決定：ダイス${pd} → ${desc.join('、')}`);
  lines.push('任務：中国軍ユニットを2個撃破せよ（達成で威厳+4／未達成で威厳−1・関わった大隊の不満+2）');
  lines.forEach(l => log(l)); render();
  await ask(`シナリオ${sc.n}「${sc.name}」の準備`, lines, [{ label: '次へ', value: 1, main: true }]);
  // 10.1 聯隊総予備
  const full = part.bns.filter(([bn, box]) => !box && BN_COS[bn].every(co => S.cos.find(c => c.co === co).role === 'box')).map(([bn]) => bn);
  if (part.bns.length > 1 && full.length) {
    const v = await ask('聯隊総予備', ['4個中隊そろった大隊を1つ、聯隊総予備にできます。総予備の大隊はこのシナリオに出ませんが、大隊長の不満が3下がります。'],
      [...full.map(bn => ({ label: `${BN_NAME[bn]}を総予備にする（${S.cmd[bn].name} 不満${S.cmd[bn].discontent}）`, value: bn })), { label: '総予備は置かない', value: 0, main: true }]);
    if (v) { S.jp = S.jp.filter(u => !(u.kind === 'bn' && u.bn === v)); BN_COS[v].forEach(co => S.cos.find(c => c.co === co).role = 'off');
      S.bnStatus[v] = '聯隊総予備'; addDiscontent(v, -3, '聯隊総予備'); }
  }
  // 8.8 聯隊砲の配属
  if (sc.gun) {
    const bns = S.jp.filter(u => u.kind === 'bn').map(u => u.bn);
    if (bns.length) {
      const g = bns.length === 1 ? bns[0] : await ask('聯隊砲の配属', ['聯隊砲を配属する大隊を選んでください。攻撃判定で不満が上がらず、突撃の不満は4でなく3、攻撃のコラム・シフト+1になります。'],
        bns.map(bn => ({ label: BN_NAME[bn], value: bn })));
      S.gun = g; log(`聯隊砲を${BN_NAME[g]}に配属`);
    }
  }
  S.involved = involved; render();
  for (S.turn = 1; S.turn <= 10; S.turn++) {
    log(`━━ ターン${S.turn} ━━`, 'h');
    await movePhase();
    await recovery();
    await attackPhase();
    await kmtPhase();
    checkMission(); render();
    if (S.missionDone && S.turn < 10 && !S.extended) {
      const v = await ask('任務を達成しました', ['ここでシナリオを終えるか、続けるかを選んでください。', '続けると、以後中国軍ユニットを1個撃破するごとに威厳が1上がります（延長ボーナス）。'],
        [{ label: 'シナリオを終える', value: 'end', main: true }, { label: '続ける', value: 'go' }]);
      if (v === 'end') break; S.extended = true;
    } else if (S.extended && S.turn < 10) {
      const v = await ask(`ターン${S.turn}終了`, ['延長中です。ここで終えますか。'], [{ label: '続ける', value: 'go', main: true }, { label: 'シナリオを終える', value: 'end' }]);
      if (v === 'end') break;
    }
  }
  S.phase = 'シナリオ終了'; render();
  const res = [`撃破した中国軍ユニット：${S.kills}個`];
  if (S.kills >= 2) { addDignity(4, '任務達成'); res.push('任務達成：威厳+4'); }
  else { addDignity(-1, '任務未達成'); for (const bn of [1, 2, 3, 21]) if (S.bnStatus[bn] !== '不参加') addDiscontent(bn, 2, '任務未達成'); res.push('任務未達成：威厳−1、関わった大隊の不満+2'); }
  res.push(`聯隊長の威厳：${S.dignity}`, ...[1, 2, 3, 21].map(b => `${S.cmd[b].name}（${BN_NAME[b]}長）の不満：${S.cmd[b].discontent}`));
  S.jp = []; S.kmt = []; render();
  await ask(`シナリオ${sc.n}「${sc.name}」終了`, res, [{ label: '次へ', value: 1, main: true }]);
}

// ===== 幕間悲喜劇と補給 =====
async function interlude(after) {
  if (after.event) {
    const ro = roll2(); const ev = EVENTS[after.event];
    S.phase = `幕間悲喜劇${after.event}`; render();
    if (ro.sum === 2) { ev.run(); render(); await ask(`幕間悲喜劇${after.event}`, [`ダイス ${ro.text}`, ev.text]); }
    else { log(`幕間悲喜劇${after.event}：ダイス${ro.text} 何も起きなかった`); await ask(`幕間悲喜劇${after.event}`, [`ダイス ${ro.text}`, '何も起きなかった。']); }
  }
  if (after.supply) {
    let pts = after.supply; S.phase = '補給'; render();
    while (pts > 0) {
      const opts = [1, 2, 3, 21].filter(b => S.cmd[b].discontent > 0).map(b => ({ label: `${S.cmd[b].name}（${BN_NAME[b]}長）の不満を1下げる（今${S.cmd[b].discontent}）`, value: 'd' + b }));
      if (pts >= 3) for (const c of S.cos.filter(x => x.flipped)) opts.push({ label: `第${c.co}中隊を表に戻す（3ポイント）`, value: 'c' + c.co });
      if (!opts.length) break;
      opts.push({ label: '補給を終える（残りは失われる）', value: 'end', main: true });
      const v = await ask(`補給：残り${pts}ポイント`, ['1ポイントで大隊長1人の不満を1下げる、3ポイントで裏返った中隊1個を表に戻す、のどちらかに使います。'], opts);
      if (v === 'end') break;
      if (v[0] === 'd') { addDiscontent(+v.slice(1), -1, '補給'); pts -= 1; }
      else { S.cos.find(c => c.co === +v.slice(1)).flipped = false; log(`補給：第${v.slice(1)}中隊を表に戻した`); pts -= 3; }
      render();
    }
  }
}

// ===== あなたのその後、戦後 =====
const FATE_ROWS = (() => {
  const L = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'];
  // 一番上の行（不満が最も少ない）の左端は F、右端は SSS。3行ごとに1つずつ悪くなり、最後の行（73以上）は O〜G
  const rows = [];
  for (let i = 0; i < 25; i++) {
    const shift = i === 24 ? 9 : Math.floor(i / 3);
    rows.push(Array.from({ length: 9 }, (_, j) => L[Math.min(L.length - 1, 8 - j + shift)]));
  }
  return rows;
})();
const FATE_TEXT = {
  SSS: ['伝説の聯隊長', '昭和18年、第11軍作戦参謀に転属。昭和20年、内地の独立混成第113旅団長（少将）に着任。そのまま終戦を迎える。戦後は生活が困窮するも、それを聞いたかつての部下が助けようと大勢駆け付ける。その縁で中規模商社へ部長待遇で入社。昭和34年、退職後の暇つぶしに書いた聯隊長時代の手記を戦記雑誌に投稿したところ大反響を呼び、単行本化され大ヒット。折しも戦記ブームであり、戦闘指揮と戦果から「伝説の聯隊長」との評価が定着。昭和40年から昭和55年までの15年間、防衛大学校で臨時講師として「指揮官としての心構え」を説く。昭和42年と昭和44年には米国陸軍士官学校（ウェストポイント）での講演も行っている。昭和60年、老衰のため死去。その訃報に接したほとんどの部下たちが葬儀に訪れ、盛大な事実上の聯隊葬となった。'],
  SS: ['偉大な聯隊長', '昭和18年、参謀本部第一部作戦課に着任。終戦時は陸軍大佐。戦後はGHQの戦史調査に協力。その縁もあって昭和27年、警察予備隊に一等警察正として入隊。昭和33年陸将補（少将。第6師団長）で退官。退官後は防衛大学校講師。その戦歴とGHQ時代の縁から米陸軍の依頼があり、昭和40年から昭和50年までの10年間、米国陸軍士官学校（ウェストポイント）で「戦闘指揮について」の講義を行う。この講義に感銘を受けた士官学校生徒から「偉大な聯隊長（Great Regimental Commander）」と呼ばれるようになり、昭和50年の最終講義後はその貢献により「米国陸軍名誉大佐」の名誉称号を送られる。昭和55年病没。旧軍・自衛隊の元部下が参じた盛大な葬儀で送られた。'],
  S: ['立派な聯隊長', '昭和18年、留守第5師団司令部附、広島文理科大学の配属将校に着任。昭和20年、補独立混成第113旅団長。終戦時は陸軍少将。戦後は郷里に戻り、文房具の会社を設立。昭和28年、仕事の片手間に書いた陸軍時代の手記を戦記雑誌に投稿。この中で聯隊長時代の手記が評判を呼ぶ。昭和40年には社長職を息子に譲り、改めて聯隊長時代の手記を数年にわたって寄稿。詳細な戦況図と指揮官でしか知りえない心理描写が高い評価を受け、後年単行本化（通称「聯隊長シリーズ」）。皆から「立派な聯隊長」と呼ばれるようになる。昭和58年老衰のため逝去。郷里では郷土の英雄として今でも尊敬の対象となっており、市役所前にはあなたの銅像が建っている。'],
  A: ['凄い聯隊長', '昭和18年、参謀本部第一部作戦課に着任。終戦時は陸軍大佐。戦後はGHQの戦史調査に協力。その縁もあって昭和27年、警察予備隊に一等警察正として入隊。昭和33年陸将補（少将）で退官。退官後は防衛研修所（現、防衛研究所）勤務。戦史研究に励む。中支戦線が専門。昭和40年には研究結果の集大成として「中支戦線の実相（全5巻）」を発表。聯隊長ならではの視点で描かれたその内容は、一級の研究資料とされ、その視点の鋭さから「凄い聯隊長」と呼ばれるようになる。昭和61年病没。旧軍・自衛隊の元部下が参じた盛大な葬儀で送られた。'],
  B: ['頑張った聯隊長', '昭和18年、留守第5師団司令部附、広島文理科大学の配属将校に着任。そのまま陸軍大佐として終戦を迎える。戦後はかつての部下のつてをたどって銀行の守衛として勤務。昭和38年定年退職。引退後に聯隊長時代の手記を戦記雑誌に投稿。聯隊長としての苦労っぷりが評判を呼び、後年単行本化。異色の戦記としてヒット。上からの無理難題と部下からの突き上げに悩む異色の戦記として高く評価され「頑張った聯隊長」と呼ばれるようになる。昭和58年老衰のため死去。かつての部下はそこそこ集まった。'],
  C: ['普通の聯隊長', '昭和18年、留守第5師団司令部附、広島文理科大学の配属将校に着任。そのまま陸軍大佐として終戦。戦後は郷里に戻り農業に従事。旧軍との関わりは毎年行われる聯隊の戦友会に参加する程度。戦友会ではかつての部下から「今だから言いますけどねぇ～」と苦言を言われて「あの時はスマンかった」と謝り倒すのが常だった。昭和55年老衰のため死去。かつての部下は少し集まった。'],
  D: ['あまり良くない聯隊長', '昭和18年、留守第5師団司令部附、広島文理科大学の配属将校に着任。そのまま陸軍大佐として終戦。戦後は郷里に戻るも職がなく、かつての部下が営業部長として勤務する地方デパートに職を求めるも、復讐とばかりに「平社員でなら」との条件で就職。以後、昭和38年までかつての部下にコキ使われることになる。昭和40年、心労により逝去。かつての部下はあまり集まらなかった。'],
  E: ['良くない聯隊長', '昭和18年、歩兵235聯隊長に転任。終戦時は陸軍大佐。中国大陸で武装解除、2年間抑留生活を送る。帰国後かつての部下が勤務する銀行に職を求め、守衛として採用される。毎朝元部下と顔を合わせたが、その元部下は一度も挨拶をしなかった。昭和38年定年退職。聯隊の戦友会には一度も呼ばれることなく、寂しい晩年を送った。昭和45年逝去。葬儀にかつての部下は一人も参加しなかった。'],
  F: ['残念な聯隊長', '昭和18年、留守第5師団司令部附、広島文理科大学の配属将校に着任。そのまま陸軍大佐として終戦を迎える。戦後はかつての部下を頼って仕事を探すも、誰もが会うことを拒んだ。昭和22年、上野の闇市でチンピラに刺されて死亡。'],
  G: ['期待外れな聯隊長', '昭和18年、部下を掌握できていないとして更迭。第40師団司令部付。同年、満州の独立守備隊長に着任。終戦時は陸軍大佐。ソヴィエト軍の捕虜となりシベリア抑留。昭和25年に帰国するも体を壊しており、昭和26年ひっそりと逝去。'],
  H: ['とても期待外れな聯隊長', '昭和18年、部下を掌握できていないとして更迭。第40師団司令部付。同年、満州の独立守備隊長に着任。終戦時は陸軍大佐。ソヴィエト軍の捕虜となりシベリア抑留。昭和25年、シベリアで病没。'],
  I: ['駄目な聯隊長', '昭和18年、部下を掌握できていないとして更迭。第40師団司令部付。同年、満州の独立守備隊長に着任。終戦時は陸軍大佐。ソヴィエト軍の捕虜となりシベリア抑留。昭和22年、収容所を牛耳る旧軍下士官兵グループからリンチにあい死亡。'],
  J: ['悪い聯隊長', '昭和18年、部下を掌握できていないとして更迭。予備役編入。昭和20年、根こそぎ動員により現役復帰。新編の独立大隊の大隊長に着任するも、ここでも問題を起こし昭和20年6月再び予備役編入。そのまま終戦を迎える。郷里に戻り雑貨屋を始めるが、昭和23年、元部下の闇討ちにより死亡。'],
  K: ['最低な聯隊長', '昭和20年、中国軍の猛攻により、配下大隊と旗護小隊が聯隊本部を見捨てて逃亡。その後聯隊本部将兵もあなたを見捨てて逃亡し、あなたはなんとか逃げましたが、前代未聞の不祥事として師団に知られてしまい「戦死扱いにはしてやるから」と自決を強要され死亡。'],
  L: ['とても最低な聯隊長', '昭和19年、中国軍の猛攻により、配下大隊と旗護小隊が聯隊本部を見捨てて逃亡。その後聯隊本部将兵もあなたを見捨てて逃亡し、あなたは戦死しました。'],
  M: ['ものすごく最低な聯隊長', '昭和20年、たまりかねた部下から狙撃され死亡。中国軍の攻撃による戦死として処理。'],
  N: ['最悪な聯隊長', '昭和19年、就寝中部下に惨殺され埋められる。師団には「前線視察中に戦死」として報告、処理される。'],
  O: ['史上最悪な聯隊長', '昭和18年、就寝中部下に惨殺され埋められる。師団には「前線視察中に中国軍の捕虜となる」と報告。そのため、現在でも戦死認定されず行方不明扱い。'],
};
async function aftermath() {
  const total = [1, 2, 3, 21].reduce((t, b) => t + S.cmd[b].discontent, 0);
  const d = S.dignity; const col = d <= 12 ? 0 : d >= 41 ? 8 : 1 + Math.floor((d - 13) / 4);
  const row = total <= 3 ? 0 : total >= 73 ? 24 : Math.min(23, Math.ceil((total - 3) / 3));
  const code = FATE_ROWS[row][col]; const [title, text] = FATE_TEXT[code];
  clearSave();
  await ask(`あなたの戦後「${title}」（${code}）`, [`威厳 ${d}、大隊長の不満の合計 ${total}`, text], [{ label: '最初から遊ぶ', value: 1, main: true }]);
}

// ===== キャンペーン =====
async function campaign(from) {
  try {
    for (let i = from; i < SCENARIOS.length; i++) {
      const sc = SCENARIOS[i];
      save(i);
      await runScenario(sc);
      if (sc.after) await interlude(sc.after);
      save(i + 1);
    }
    S.phase = '戦後'; render();
    await aftermath();
  } catch (e) {
    if (!(e instanceof GameOver)) { console.error(e); throw e; }
    clearSave(); render();
    await ask('ゲーム・オーバー', ['聯隊長の威厳が0になりました。', '「部下を掌握できていない」として、聯隊長を更迭されました。'], [{ label: '最初から遊ぶ', value: 1, main: true }]);
  }
  start();
}
async function start() {
  $('log').replaceChildren();
  S = { turn: 0, phase: '準備', map: blankMap(), kmt: [], jp: [], kills: 0, cmd: {}, cos: [], gun: null, sel: null, bnStatus: {} };
  const names = { 1: '玉田', 2: '細見', 3: '福田', 21: '平井' };
  for (const bn of [1, 2, 3, 21]) for (const co of BN_COS[bn]) S.cos.push({ bn, co, flipped: false, role: 'off' });
  const saved = loadSave();
  if (saved && saved.next > 0 && saved.next < SCENARIOS.length) {
    S.dignity = saved.dignity; S.cmd = saved.cmd; saved.flips.forEach(co => S.cos.find(c => c.co === co).flipped = true); render();
    const v = await ask('続きから遊びますか', [`保存されているのは、シナリオ${saved.next + 1}「${SCENARIOS[saved.next].name}」の前の状態です。`, `威厳 ${saved.dignity}`],
      [{ label: '続きから', value: 'go', main: true }, { label: '最初から', value: 'new' }]);
    if (v === 'go') { log('保存した続きから始めます', 'h'); return campaign(saved.next); }
    clearSave(); S.cos.forEach(c => c.flipped = false);
  }
  const lines = [];
  const dd = d6(); S.dignity = DIGNITY_TABLE[dd - 1]; lines.push(`聯隊長（西）の威厳：ダイス${dd} → ${S.dignity}`);
  const rolls = [];
  for (const bn of [1, 2, 3, 21]) {
    let d = d6();
    if (bn === 21) while (rolls.every(x => x === ABILITY_TABLE[d - 1].join())) d = d6();
    const [cc, shift] = ABILITY_TABLE[d - 1]; rolls.push([cc, shift].join());
    S.cmd[bn] = { name: names[bn], cc, shift, discontent: 0, damage: 0 };
    lines.push(`${BN_NAME[bn]}長（${names[bn]}）：ダイス${d} → 指揮統制${cc}・戦闘修整${shift >= 0 ? '+' : ''}${shift}`);
  }
  lines.forEach(l => log(l)); render();
  await ask('聯隊の準備', [...lines, 'シナリオ1から10までを続けて遊びます。シナリオの合間ごとに自動で保存します。'], [{ label: '始める', value: 1, main: true }]);
  campaign(0);
}
function blankMap() { return Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => ({ t: 'open', a: 'withdraw', img: 'back', down: true }))); }

// ===== ズーム（地図の大きさ） =====
let zoom = 100;
try { zoom = Number(localStorage.getItem('ijaZoom')) || 100; } catch {}
function setZoom(z) {
  zoom = Math.max(50, Math.min(200, z)); $('board').style.zoom = zoom / 100; $('zlabel').textContent = zoom + '%';
  try { localStorage.setItem('ijaZoom', String(zoom)); } catch {}
}
$('zin').onclick = () => setZoom(zoom + 10);
$('zout').onclick = () => setZoom(zoom - 10);
setZoom(zoom);
// 地図の大きさ（文字は変えずに地図だけ小さくする）
let msize = 100;
try { msize = Number(localStorage.getItem('ijaMapSize')) || 100; } catch {}
function setMapSize(v) {
  msize = Math.max(30, Math.min(100, v)); $('board').style.maxWidth = msize + '%'; $('mlabel').textContent = msize + '%';
  try { localStorage.setItem('ijaMapSize', String(msize)); } catch {}
  if (S) render();
}
$('min').onclick = () => setMapSize(msize + 10);
$('mout').onclick = () => setMapSize(msize - 10);
setMapSize(msize);
start();
}
