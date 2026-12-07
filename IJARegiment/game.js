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
function ask(title, lines = [], buttons = [{ label: '確認', value: true, main: true }]) {
  return new Promise(res => {
    $('mtitle').textContent = title;
    $('mbody').replaceChildren(...lines.map(l => { const d = document.createElement('div'); d.textContent = l; return d; }));
    $('mbtns').replaceChildren(...buttons.map(b => { const e = document.createElement('button'); e.textContent = b.label; if (b.main) e.className = 'main';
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
const inRange = (fr, fc, tr, tc) => (fr === tr && fc === tc) || (TERRAIN[card(fr, fc).t].range && Math.abs(fr - tr) <= 1 && Math.abs(fc - tc) <= 1);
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
function bnStrength(bn) { return S.cos.filter(c => c.bn === bn && !c.direct).reduce((t, c) => t + (c.flipped ? 2 : 3), 0); }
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
      const co = left.length === 1 ? left[0].co : await ask(`${BN_NAME[bn]}の損害が一周しました`, ['裏返す中隊を選んでください（戦闘力3→2）'],
        left.map(c => ({ label: `第${c.co}中隊${c.direct ? '（聯隊直轄）' : ''}`, value: c.co })));
      S.cos.find(c => c.co === co).flipped = true; log(`第${co}中隊を裏返した`);
    }
    addDiscontent(bn, 1, '損害記録が一周');
  }
}

// ===== 描画 =====
function render() {
  $('turn').textContent = S.turn ? `ターン ${S.turn}/10` : '';
  $('phase').textContent = S.phase || '';
  const map = $('map'); map.replaceChildren();
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const cd = card(r, c); const el = document.createElement('div'); el.className = 'cell'; el.dataset.r = r; el.dataset.c = c;
    el.style.backgroundImage = `url(img/card_${String(cd.img).padStart(2, '0')}.jpg)`;
    if (cd.patch) { const p = document.createElement('div'); p.className = 'patch'; p.textContent = A[cd.a]; el.append(p); }
    const l = document.createElement('div'); l.className = 'lbl'; l.textContent = cellName(r, c); el.append(l);
    const box = document.createElement('div'); box.className = 'units';
    for (const u of kmtAt(r, c)) box.append(kmtToken(u));
    for (const u of jpAt(r, c)) box.append(jpToken(u));
    el.append(box); map.append(el);
  }
  const camp = $('campUnits'); camp.replaceChildren(...S.jp.filter(u => u.r === 5).map(jpToken));
  renderRegiment();
}
function kmtToken(u) {
  const e = document.createElement('div'); e.className = 'u kmt' + (u.revealed && u.v === 'D' ? ' dummy' : '');
  e.textContent = u.revealed ? u.v : '?'; e.title = '中国軍' + (u.revealed ? ' 戦闘力' + u.v : '');
  if (u.dis) { const b = document.createElement('span'); b.className = 'dis'; b.textContent = u.dis; e.append(b); }
  return e;
}
function jpToken(u) {
  const e = document.createElement('div'); e.className = `u jp b${u.bn}` + (S.sel === u ? ' sel' : '') + (u.done ? ' done' : '');
  e.innerHTML = `<span>${esc(jpName(u))}</span><span class="str">${strength(u)}</span>`;
  if (u.dis) { const b = document.createElement('span'); b.className = 'dis'; b.textContent = u.dis; e.append(b); }
  e.onclick = ev => { ev.stopPropagation(); S.onUnit?.(u); };
  return e;
}
function renderRegiment() {
  const R = $('regiment');
  const rows = [1, 2, 3, 21].map(bn => {
    const c = S.cmd[bn];
    const cos = S.cos.filter(x => x.bn === bn).map(x => `<span class="co${x.flipped ? ' flip' : ''}${x.direct ? ' out' : ''}">${x.co}:${x.flipped ? 2 : 3}</span>`).join('');
    const off = bn !== S.bn;
    return `<tr${off ? ' class="off"' : ''}><td>${BN_NAME[bn]}${off ? '（不参加）' : ''}<br><small>${esc(c.name)} ${c.cc}${c.shift >= 0 ? '+' : ''}${c.shift}</small></td><td>${c.discontent}<br><small>DR≦${discontentDR(c.discontent)}</small></td><td>${c.damage}</td><td><div class="cos">${cos}</div></td></tr>`;
  }).join('');
  R.innerHTML = `<div>聯隊長 西　威厳 <b>${S.dignity}</b>（DR≦${dignityDR(S.dignity)}）　撃破 ${S.kills}/2</div>
    <table><tr><th>大隊（大隊長 能力）</th><th>不満</th><th>損害</th><th>中隊</th></tr>${rows}</table>
    <small>点線の中隊は聯隊直轄で地図に出ています。</small>`;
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
  render();
  await ask(res === 'NE' ? '効果なし' : `${jpName(target)}に損害`, lines);
  await applyLaps(target.bn, laps); render();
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
      if (['river', 'woods', 'hill'].includes(m.t) || kmtAt(mr, mc).length) continue;
      for (const [r, c] of neighbors(mr, mc)) {
        if (u.r !== 5 && r === u.r && c === u.c) continue;
        if (['river', 'woods'].includes(card(r, c).t)) continue;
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
  if (card(u.r, u.c).t === 'river') { u.dis++; log(`${jpName(u)}は河川に入って混乱+1`); }
  render();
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
    if (u.bn !== 21 && !S.gun) addDiscontent(u.bn, 1, '攻撃判定');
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
    if (mode === 'assault' && u.kind === 'bn') addDiscontent(u.bn, S.gun ? 3 : 4, '突撃'); render(); return;
  }
  const att = strength(u); const def = targets.reduce((t, k) => t + k.v, 0);
  let shift = ter.shift; const shifts = [];
  if (ter.shift) shifts.push(`${T[cd.t]} ${ter.shift}`);
  if (u.kind === 'bn') { shift += 1; shifts.push('大隊 +1'); const s = S.cmd[u.bn].shift; if (s) { shift += s; shifts.push(`大隊長 ${s > 0 ? '+' : ''}${s}`); } }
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
  if (mode === 'assault' && u.kind === 'bn') addDiscontent(u.bn, S.gun ? 3 : 4, '突撃');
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
      if (card(nr, nc).t === 'river') n++;
      out.push(`中国軍：${at}の戦闘力${k.v}はダイス${die}で${dirName(dx, dy)}の${cellName(nr, nc)}へ退却、混乱+${n}`);
      if (disruptKmt(k, n)) out.push('　→ 混乱レベル3で撃破');
    }
  }
  return out;
}

// ===== 回復 =====
async function recovery() {
  const lines = [];
  for (const u of S.jp.filter(x => x.dis && x.r < 5)) {
    const n = u.dis;
    for (let i = 0; i < n; i++) {
      const dr = u.kind === 'bn' ? S.cmd[u.bn].cc : dignityDR(S.dignity); const ro = roll2(); const ok = ro.sum <= dr;
      if (ok) u.dis--; lines.push(`${jpName(u)}：${ro.text}（DR≦${dr}）${ok ? '回復' : '失敗'}`);
    }
  }
  lines.forEach(l => log(l)); render();
  if (lines.length) await ask('回復フェイズの結果', lines);
}

// ===== 中国軍行動フェイズ =====
async function kmtPhase() {
  const cd = S.deck.shift();
  log(`中国軍の行動カード：${T[cd.t]}「${A[cd.a]}」`, 'h');
  await ask(`中国軍の行動：${A[cd.a]}`, [`引いたカード：${T[cd.t]}（${A[cd.a]}）`]);
  const lines = [];
  if (cd.a === 'refit') { S.kmt.forEach(k => k.dis = 0); lines.push('全ての中国軍ユニットの混乱を取り除いた'); }
  if (cd.a === 'withdraw' || cd.a === 'advance') {
    const dy = cd.a === 'withdraw' ? -1 : 1;
    for (const k of [...S.kmt]) {
      if (k.dis || jpAt(k.r, k.c).some(j => j.r < 5)) continue;
      const die = d6(); const { dx, dy: my } = moveDir(k.c, die, dy); const nr = k.r + my, nc = k.c + dx; const from = cellName(k.r, k.c);
      if (nr < 0) { S.kmt = S.kmt.filter(x => x !== k); lines.push(`${from}：ダイス${die} 中国軍陣地へ脱出`); continue; }
      if (nr > 4) { S.kmt = S.kmt.filter(x => x !== k); lines.push(`${from}：ダイス${die} 日本軍陣地へ突破`); addDignity(-1, '中国軍の突破'); continue; }
      k.r = nr; k.c = nc; let t = `${from}：ダイス${die} ${dirName(dx, my)}の${cellName(nr, nc)}へ`;
      if (card(nr, nc).t === 'river') { t += '（河川で混乱+1）'; if (disruptKmt(k, 1, '河川')) t += ' → 撃破'; }
      lines.push(t);
    }
    if (!lines.length) lines.push('動ける中国軍ユニットはいなかった');
  }
  lines.forEach(l => log(l)); render();
  if (lines.length) await ask(`中国軍の${A[cd.a]}`, lines);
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
  S.phase = '日本軍移動フェイズ'; S.jp.forEach(u => { u.moved = false; u.done = false; });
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
  S.phase = '日本軍攻撃フェイズ'; S.jp.forEach(u => { u.attacked = false; });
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

async function play() {
  try {
    for (S.turn = 1; S.turn <= 10; S.turn++) {
      log(`━━ ターン${S.turn} ━━`, 'h');
      await movePhase();
      S.phase = '日本軍回復フェイズ'; render(); await recovery();
      await attackPhase();
      S.phase = '中国軍行動フェイズ'; render(); await kmtPhase();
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
    await finish();
  } catch (e) {
    if (!(e instanceof GameOver)) { console.error(e); throw e; }
    render(); await ask('ゲーム・オーバー', ['聯隊長の威厳が0になりました。', '「部下を掌握できていない」として、聯隊長を更迭されました。'], [{ label: 'もう一度', value: 1, main: true }]);
    start();
  }
}
async function finish() {
  S.phase = 'シナリオ終了'; render();
  const lines = [`撃破した中国軍ユニット：${S.kills}個`];
  if (S.kills >= 2) { addDignity(4, '任務達成'); lines.push('任務達成：威厳+4'); }
  else { addDignity(-1, '任務未達成'); addDiscontent(S.bn, 2, '任務未達成'); lines.push('任務未達成：威厳−1、参加大隊の不満+2'); }
  lines.push(`聯隊長の威厳：${S.dignity}`, ...[1, 2, 3, 21].map(b => `${S.cmd[b].name}（${BN_NAME[b]}長）の不満：${S.cmd[b].discontent}`));
  render();
  await ask('シナリオ1「討伐Ⅰ」終了', lines, [{ label: 'もう一度遊ぶ', value: 1, main: true }]);
  start();
}

// ===== 準備 =====
async function start() {
  $('log').replaceChildren();
  const deck = [];
  for (const [t, a, m, img, n] of CARD_LIST) for (let i = 0; i < n; i++) deck.push({ t, a, mark: !!m, img, patch: t === 'hill' && a === 'advance' });
  shuffle(deck);
  const names = { 1: '玉田', 2: '細見', 3: '福田', 21: '平井' };
  S = { turn: 0, phase: '準備', deck, map: [], kmt: [], jp: [], kills: 0, cmd: {}, cos: [], gun: false, sel: null };
  for (let r = 0; r < 5; r++) S.map.push(deck.splice(0, 5));
  const lines = [];
  const dd = d6(); S.dignity = DIGNITY_TABLE[dd - 1]; lines.push(`聯隊長（西）の威厳：ダイス${dd} → ${S.dignity}`);
  const rolls = [];
  for (const bn of [1, 2, 3, 21]) {
    let d = d6();
    if (bn === 21) while (rolls.every(x => x === ABILITY_TABLE[d - 1].join())) d = d6();
    const [cc, shift] = ABILITY_TABLE[d - 1]; rolls.push([cc, shift].join());
    S.cmd[bn] = { name: names[bn], cc, shift, discontent: 0, damage: 0 };
    lines.push(`${BN_NAME[bn]}長（${names[bn]}）：ダイス${d} → 指揮統制${cc}・戦闘修整${shift >= 0 ? '+' : ''}${shift}`);
    for (const co of BN_COS[bn]) S.cos.push({ bn, co, flipped: false, direct: false });
  }
  const pool = shuffle(KMT_VALUES.map(v => ({ v, revealed: false, dis: 0 })));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) if (S.map[r][c].mark) { const u = pool.shift(); u.r = r; u.c = c; S.kmt.push(u); }
  lines.push(`中国軍ユニット：配兵マークのあるカードに${S.kmt.length}個（5段目には置かない）`);
  const pd = d6(); const bn = pd <= 2 ? 1 : pd <= 4 ? 2 : 3; const direct = BN_COS[bn][0];
  S.bn = bn; S.cos.find(c => c.co === direct).direct = true;
  S.jp.push({ kind: 'bn', bn, r: 5, c: 0, dis: 0 }, { kind: 'co', bn, co: direct, r: 5, c: 0, dis: 0 });
  lines.push(`参加部隊決定：ダイス${pd} → ${BN_NAME[bn]}（第${BN_COS[bn].slice(1).join('・')}中隊）と第${direct}中隊（聯隊直轄）`);
  lines.push('任務：中国軍ユニットを2個撃破せよ（達成で威厳+4／未達成で威厳−1・参加大隊の不満+2）');
  lines.forEach(l => log(l)); render();
  await ask('シナリオ1「討伐Ⅰ」の準備', lines, [{ label: '始める', value: 1, main: true }]);
  play();
}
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
start();
}
