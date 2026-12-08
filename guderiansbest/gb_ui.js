// グデーリアンズ・ベスト — 画面（パットンズベストの画面を元にしたもの）
'use strict';
const VERSION = 'v1.3';
const $ = id => document.getElementById(id);
const E = ENGINE;
var VIEW = 'map';
var SEL = null;
var ADV = false;
var ORD = null;
function flash(c) { const el = document.body; el.classList.remove('hit'); void el.offsetWidth; el.classList.add(c); }
var ALLLOG = [], DAYSTART = 0;
var JUDGELOG = (() => { try { return JSON.parse(localStorage.getItem('gb_judge') || '[]'); } catch (e) { return []; } })();
function keepJudge() { try { if (JUDGELOG.length > 60000) JUDGELOG = JUDGELOG.slice(-60000); localStorage.setItem('gb_judge', JSON.stringify(JUDGELOG)); } catch (e) {} }
function showLine(t, c) { if (c === 'judge') { JUDGELOG.push(t); return; } if (c === 'date' || c === 'head' || c === 'evening') JUDGELOG.push(t); if (c === 'bad') flash('hit'); ALLLOG.push({ t, c }); if (c === 'date') DAYSTART = ALLLOG.length - 1; const d = document.createElement('div'); d.textContent = t; if (c) d.className = c; const el = $('log'); el.insertBefore(d, $('lb') || $('lbplay') || null); while (el.childNodes.length > 5000) el.removeChild(el.firstChild); el.scrollTop = el.scrollHeight; }
function inlineBox(html) { const old = $('lb'); if (old) old.remove(); const d = document.createElement('div'); d.id = 'lb'; d.className = 'logbox'; d.innerHTML = html; const el = $('log'); el.insertBefore(d, $('lbplay') || null); el.scrollTop = el.scrollHeight; }
function renderPlayBtn() { const old = $('lbplay'); if (old) old.remove(); if (!PLAY) return; const d = document.createElement('div'); d.id = 'lbplay'; d.className = 'logbox'; d.innerHTML = `<button class="go" onclick="stepPlay()">${esc(PLAY.label || L('続ける', 'Go on'))}</button>`; const el = $('log'); el.appendChild(d); el.scrollTop = el.scrollHeight; }
var BUF = null, PLAY = null, AUTO = false;
E.setLogger((t, c) => { if (BUF) BUF.push({ t, c }); else showLine(t, c); });
E.setPause(label => { if (BUF) BUF.push({ pause: label, snap: JSON.stringify(E.G) }); });
function play(fn, then) {
  BUF = [];
  const r = fn();
  const events = BUF, real = E.G;
  BUF = null;
  PLAY = { events, i: 0, real, r, then };
  stepPlay();
}
function markRead() { document.querySelectorAll('#log > div:not(.read):not(.logbox)').forEach(d => d.classList.add('read')); }
function stepPlay() {
  const P = PLAY; if (!P) return;
  markRead();
  while (P.i < P.events.length) {
    const e = P.events[P.i++];
    if (e.pause) {
      E.G = JSON.parse(e.snap); P.label = e.pause;
      if (E.G.phase === 'battle' && E.G.bb) VIEW = 'battle';
      render();
      if (AUTO) setTimeout(stepPlay, 500);
      return;
    }
    showLine(e.t, e.c);
  }
  E.G = P.real; PLAY = null;
  P.then(P.r);
}
document.addEventListener('keydown', ev => { if ((ev.key === ' ' || ev.key === 'Enter') && PLAY && !$('lb') && $('over').style.display === 'none') { ev.preventDefault(); stepPlay(); } });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ===== 文字の大きさ =====
var FS = (() => { try { return +localStorage.getItem('gb_fs') || 17; } catch (e) { return 17; } })();
function applyFs() { document.documentElement.style.setProperty('--fs', FS + 'px'); }
function zoom(k) { FS = Math.max(12, Math.min(28, FS + k * 2)); try { localStorage.setItem('gb_fs', FS); } catch (e) {} applyFs(); }
applyFs();
E.setJudge(true);
function judgeBox() {
  keepJudge();
  $('over').style.display = 'flex';
  $('over').innerHTML = `<div class="box"><h2>${L('判定の記録', 'Dice record')}</h2><p class="small">${L(`全${JUDGELOG.length}行。新しいものが下です。`, `${JUDGELOG.length} lines, newest at the bottom.`)}</p><div id="jlist" style="max-height:60vh;overflow:auto;font-family:ui-monospace,Menlo,monospace;font-size:.82em;white-space:pre-wrap">${JUDGELOG.slice(-3000).map(esc).join('\n')}</div><p><button class="go" onclick="closeOver()">${L('閉じる', 'Close')}</button> <button onclick="saveJudge()">${L('ファイルに保存', 'Save to file')}</button> <button onclick="if(confirm('${L('記録を消しますか？', 'Clear the record?')}')){JUDGELOG=[];keepJudge();closeOver()}">${L('記録を消す', 'Clear')}</button></p></div>`;
  const j = $('jlist'); j.scrollTop = j.scrollHeight;
}
function saveJudge() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([typeof GameReportLimit !== 'undefined' ? GameReportLimit.text(JUDGELOG.join('\n')) : JUDGELOG.join('\n')], { type: 'text/plain;charset=utf-8' })); a.download = 'guderians_best_dice.txt'; a.click(); }
function renderLogHead() {
  const saveFile = !E.G.day && !PLAY ? `<button onclick="exportGameFile()">${L('セーブファイルを保存', 'Save game file')}</button>` : '';
  $('logh').innerHTML = `<b>${L('戦闘ログ', 'Battle log')}</b> ${saveFile} <button onclick="judgeBox()">${L('判定の記録', 'Dice record')}</button> <button onclick="saveAllReports()">${L('レポート一式', 'All reports')}</button> <label class="small"><input type="checkbox" ${AUTO ? 'checked' : ''} onchange="AUTO=this.checked;if(AUTO)stepPlay()"> ${L('自動で進める', 'Auto')}</label>`;
}
// ===== 開始の画面 =====
function startScreen() {
  $('over').style.display = 'flex';
  const yrs = [1941, 1942, 1943, 1944, 1945];
  $('over').innerHTML = `<div class="box">
  <h2>Guderian's Best <span class="small">${VERSION}</span></h2>
  <p>${L('言語', 'Language')}: <button onclick="setLang('ja')" ${LANG === 'ja' ? 'class="go"' : ''}>日本語</button> <button onclick="setLang('en')" ${LANG === 'en' ? 'class="go"' : ''}>English</button></p>
  <p>${L('1941年6月、東部戦線。あなたはドイツ装甲師団の戦車の車長です。III号戦車から始まり、IV号、パンター、ティーガーへ。ソ連軍の BT や T-34、KV、そして JS 重戦車を相手に、生き残ってください。',
    'June 1941, the Eastern Front. You command a tank in a German panzer division. Start in a Panzer III, then move on to the Panzer IV, the Panther and the Tiger. Face Soviet BTs and T-34s, KVs and the JS heavy tanks — and survive.')}</p>
  <p>${L('一人用のキャンペーンです。出撃のたびに乗員は腕を上げ、戦車は新しい型に代わっていきます。乗員も車長も、死ねば戻ってきません。',
    'A solo campaign. Your crew grows with each day of combat, and newer tanks arrive as the war goes on. But the dead do not come back — crew or commander.')}</p>
  <p style="color:var(--mute);font-size:.9em">${L('原作: Guderian\'s Best（Nigel Hodge 作。Patton\'s Best〈Avalon Hill〉を東部戦線のドイツ軍用に書き直したもの）のルールをもとに作りました。', 'Based on the rules of Guderian\'s Best by Nigel Hodge, a rewrite of Patton\'s Best (Avalon Hill) for German tanks on the Eastern Front.')}</p>
  <p>${L('あなたの名前', 'Your name')}: <input id="fName" value="Hartmann" size="12"> ${L('戦車の名前', 'Tank name')}: <input id="fTank" value="Greta" size="12"></p>
  <p>${L('キャンペーンの長さ', 'Campaign length')}: <select id="fLen" onchange="lenChange()"><option value="all">${L('全期間（1941年6月第4週〜1945年5月第2週）', 'Full war (June 1941 week 4 – May 1945 week 2)')}</option><option value="year">${L('1年', '1 year')}</option><option value="q">${L('3か月', '3 months')}</option></select>
  <span id="fYearBox" style="display:none">${L('年', 'Year')}: <select id="fYear">${yrs.map(y => `<option>${y}</option>`).join('')}</select></span>
  <span id="fMonBox" style="display:none">${L('始める月', 'Start month')}: <select id="fMon">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => `<option value="${m}">${L(m, MONTH_EN[m - 1])}</option>`).join('')}</select></span></p>
  <p><button class="go" onclick="newGame()">${L('出撃する', 'Roll out')}</button> <button onclick="chooseSaveFile()">${L('セーブファイルを読み込む', 'Open game file')}</button></p>
  <p><button onclick="loadGame()">${L('ブラウザの自動保存から再開', 'Resume browser autosave')}</button> <button onclick="exportGameFile(true)">${L('自動保存をファイルに保存', 'Export browser autosave')}</button></p>
  <p id="save-file-message" role="alert"></p></div>`;
}
function lenChange() { const v = $('fLen').value; $('fYearBox').style.display = v === 'all' ? 'none' : ''; $('fMonBox').style.display = v === 'q' ? '' : 'none'; }
// 20.12 キャンペーンの期間
function period() {
  const v = $('fLen').value;
  const clampStart = (y, m, w) => { if (y < 1941 || (y === 1941 && (m < 6 || (m === 6 && w < 4)))) return [1941, 6, 4]; return [y, m, w]; };
  const clampEnd = (y, m, w) => { if (y > 1945 || (y === 1945 && (m > 5 || (m === 5 && w > 2)))) return [1945, 5, 2]; return [y, m, w]; };
  if (v === 'all') return { start: [1941, 6, 4], end: [1945, 5, 2] };
  const y = +$('fYear').value;
  if (v === 'year') return { start: clampStart(y, 1, 1), end: clampEnd(y, 12, 4) };
  let m = +$('fMon').value; const s = clampStart(y, m, 1);
  let em = s[1] + 2, ey = s[0]; if (em > 12) { em -= 12; ey++; }
  return { start: s, end: clampEnd(ey, em, 4) };
}
function newGame() {
  const p = period();
  if (p.start[0] * 100 + p.start[1] > p.end[0] * 100 + p.end[1]) { alert(L('その期間には戦闘がありません。', 'There is no fighting in that period.')); return; }
  E.newCampaign({ name: $('fName').value || 'Hartmann', tank: $('fTank').value || 'Greta', start: p.start, end: p.end });
  $('over').style.display = 'none';
  const g = E.G;
  showLine(L(`${g.y}年${g.m}月、東部戦線。${E.pz().name}「${g.tankName}」の車長 ${GB.RANKS[0]} ${g.crew.C.name}、着任。`, `${MONTH_EN[g.m - 1]} ${g.y}, the Eastern Front. ${GB.RANKS[0]} ${g.crew.C.name} takes command of the ${E.pz().name} "${g.tankName}".`), 'head');
  showLine(L(`砲手${g.crew.G.name}（技量${g.crew.G.rating}）、装填手${g.crew.L.name}（${g.crew.L.rating}）、操縦手${g.crew.D.name}（${g.crew.D.rating}）、無線手${g.crew.A.name}（${g.crew.A.rating}）。`, `Gunner ${g.crew.G.name} (rating ${g.crew.G.rating}), loader ${g.crew.L.name} (${g.crew.L.rating}), driver ${g.crew.D.name} (${g.crew.D.rating}), radio operator ${g.crew.A.name} (${g.crew.A.rating}).`));
  if (g.schurzen.T) showLine(L(`この戦車にはシュルツェンが付いている（${g.schurzen.H ? '車体と砲塔' : '砲塔'}）。`, `This tank has Schürzen (${g.schurzen.H ? 'hull and turret' : 'turret'}).`));
  render();
  if (g.aamgAvail) aamgBox();
}
function aamgBox() { inlineBox(`<h2>${L('対空機銃', 'AA machine gun')}</h2><p>${L('対空機銃（MG34）を付けられます。付けると主砲弾が2発減ります。', 'You can mount an AA machine gun (MG34). It costs 2 main gun rounds.')}</p><p><button class="go" onclick="E.G.aamg=true;closeOver()">${L('付ける', 'Mount it')}</button> <button onclick="E.G.aamg=false;closeOver()">${L('付けない', 'No thanks')}</button></p>`); }
function save() {
  const g = E.G;
  if (!g || g.day) return false;
  try { localStorage.setItem('gb_save', JSON.stringify(g)); return true; } catch (e) { return false; }
}
const CAMPAIGN_FILE_FORMAT = 'guderians-best-campaign-v1';
function validCampaign(g) {
  return g && !g.day && typeof g.pz === 'string' && Object.hasOwn(GB.PZ, g.pz) && typeof g.tankName === 'string' && Number.isInteger(g.rank) &&
    Number.isInteger(g.y) && Number.isInteger(g.m) && Number.isInteger(g.w) && ['C', 'G', 'L', 'D', 'A'].every(pos => typeof g.crew?.[pos]?.name === 'string' && Number.isFinite(g.crew[pos].rating)) &&
    Array.isArray(g.medals) && Array.isArray(g.wounded) && Array.isArray(g.journal);
}
function saveFileMessage(message) { const status = $('save-file-message'); if (status) status.textContent = message; else alert(message); }
function readAutosave() { const game = JSON.parse(localStorage.getItem('gb_save')); if (!game) throw new Error(L('このブラウザには自動保存がありません。', 'There is no autosave in this browser.')); return game; }
function resumeCampaign(g) {
  if (!validCampaign(g)) throw new Error(L('セーブデータを読み込めませんでした。', 'Could not load the saved game.'));
  E.G = g; g.phase = g.over ? 'over' : 'week'; g.day = null; g.bb = null;
  $('over').style.display = 'none';
  if (g.over) showOver();
  render();
}
function loadGame() { try { resumeCampaign(readAutosave()); } catch (error) { saveFileMessage(error.message); } }
function downloadGameFile(game) {
  const blob = new Blob([JSON.stringify({ format: CAMPAIGN_FILE_FORMAT, game })], { type: 'application/json' });
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = `guderians_best_save_${game.y}_${game.m}_${game.w}.json`;
  try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
function exportGameFile(fromBrowser = false) {
  try { const g = fromBrowser ? readAutosave() : E.G; if (!validCampaign(g) || PLAY) throw new Error(L('セーブファイルを作成できませんでした。', 'Could not create a game file.')); downloadGameFile(g); } catch (error) { saveFileMessage(error.message); }
}
function chooseSaveFile() { const input = $('save-file-input'); input.value = ''; input.click(); }
$('save-file-input').addEventListener('change', async event => {
  const file = event.currentTarget.files[0]; if (!file) return;
  try { const saved = JSON.parse((await file.text()).replace(/^﻿/, '')); if (saved?.format !== CAMPAIGN_FILE_FORMAT) throw new Error(); resumeCampaign(saved.game); }
  catch { saveFileMessage(L('グデーリアンズ・ベストのセーブファイル（.json）を選んでください。', 'Please choose a Guderian\'s Best game file (.json).')); }
});

// ===== 上の帯 =====
const weatherStr = w => E.weatherText(w);
const clockStr = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function renderBar() {
  const g = E.G, d = g.day, t = E.pz();
  $('bar').innerHTML = `<b>Guderian's Best</b><span class="s">${VERSION}</span><span>${L(`${g.y}年${g.m}月 第${g.w}週`, `${MONTH_EN[g.m - 1].slice(0, 3)} ${g.y}, week ${g.w}`)}</span>${d ? `<span>${clockStr(d.time)} / ${L('日没', 'sunset')} ${clockStr(d.set)}</span><span>${weatherStr(d.w)}</span><span class="s">${L(`${{ A: '進撃', B: '会戦', C: '反撃阻止' }[d.sc]}・抵抗 ${{ L: '軽', M: '中', H: '重' }[d.res]}・盤${d.board}`, `${{ A: 'Advance', B: 'Battle', C: 'Counterattack' }[d.sc]} · resistance ${{ L: 'light', M: 'medium', H: 'heavy' }[d.res]} · board ${d.board}`)}</span>` : ''}
    <span class="s">${esc(g.tankName)}${L(`（${t.name}）`, ` (${t.name})`)}</span><span>${GB.RANKS[g.rank]} ${esc(g.crew.C.name)}</span><span class="s">${L('戦車の累計', 'Tank total')} ${g.totalVP}${L('点', ' VP')}</span>${g.medals.length ? `<span class="s">🎖${g.medals.length}</span>` : ''}
    <span style="margin-left:auto"><button onclick="zoom(-1)" title="${L('文字を小さく', 'Smaller text')}">A−</button> <button onclick="zoom(1)" title="${L('文字を大きく', 'Larger text')}">A＋</button> <button onclick="helpBox()">${L('遊び方', 'How to play')}</button></span>`;
}
function renderTabs() {
  const g = E.G;
  $('tabs').innerHTML = `<button class="${VIEW === 'map' ? 'on' : ''}" onclick="VIEW='map';render()">${L('移動盤', 'Movement board')}</button>
  <button class="${VIEW === 'battle' ? 'on' : ''}" onclick="VIEW='battle';render()">${L('戦闘盤', 'Battle board')}</button>
  <span style="color:var(--mute);font-size:.9em;margin-left:8px">${VIEW === 'map' ? L('進む区域を選びます', 'Choose an area to move into') : (g.bb && g.phase === 'battle' ? L(`第${g.bb.round}ラウンド。敵を押すと主砲の目標になります`, `Round ${g.bb.round}. Click an enemy to make it the main gun target`) : '')}</span>`;
}
// ===== 移動盤 =====
const MW = 913, MH = 1227;
// 地図の季節: 11月〜2月と、雪の日は冬の地図
function season() { const g = E.G, d = g.day, w = d && d.w; return (g.m >= 11 || g.m <= 2) || (w && (w.ground || w.deep || w.fall || w.snowDay)) ? 'w' : 's'; }
function renderMap() {
  const g = E.G, d = g.day;
  if (!d || !d.map || d.map.cur == null) { $('board').innerHTML = `<svg viewBox="0 0 ${MW} ${MH}"><image href="img/boardA_${season()}.jpg" width="${MW}" height="${MH}"/></svg>`; return; }
  const m = d.map, cur = m.areas[d.advFrom != null ? d.advFrom : m.cur], near = g.phase === 'move' ? (d.advChoice || E.neighbors(cur).map(a => a.id)) : [];
  let h = `<image href="img/board${m.board}_${season()}.jpg" width="${MW}" height="${MH}"/>`;
  for (const i of near) { const a = m.areas[i]; h += `<line x1="${cur.x}" y1="${cur.y}" x2="${a.x}" y2="${a.y}" stroke="#ffe27a" stroke-width="3" stroke-dasharray="10 8" opacity=".85"/>`; }
  for (const a of m.areas) {
    const isN = near.includes(a.id), isS = SEL === a.id, isX = a.id === m.exit;
    const txt = a.res ? (LANG === 'en' ? a.res : { L: '軽', M: '中', H: '重' }[a.res]) : '';
    const rc = a.res ? { L: '#fff4a8', M: '#ffb25a', H: '#ff6a4a' }[a.res] : null, scout = rc && !a.us;
    const R = isN ? 30 : 24;
    h += `<g ${isN ? `style="cursor:pointer" onclick="SEL=${a.id};render()"` : ''}>
      ${scout ? `<circle cx="${a.x}" cy="${a.y}" r="${R + 7}" fill="none" stroke="${rc}" stroke-width="8"/>` : ''}
      ${isX ? `<circle cx="${a.x}" cy="${a.y}" r="${R + (scout ? 17 : 8)}" fill="none" stroke="#ff2a1a" stroke-width="9"/>` : ''}
      <circle cx="${a.x}" cy="${a.y}" r="${R}" fill="${a.us ? 'rgba(70,70,70,.6)' : isN ? 'rgba(255,226,122,.3)' : scout ? 'rgba(0,0,0,.45)' : 'rgba(0,0,0,.01)'}" stroke="${isS ? '#fff' : isX ? '#ff4a3a' : isN ? '#ffe27a' : 'none'}" stroke-width="${isS ? 7 : 4}" ${isX ? 'stroke-dasharray="12 7"' : ''}/>
      ${scout ? `<text x="${a.x}" y="${a.y + 13}" text-anchor="middle" fill="${rc}" stroke="#000" stroke-width="1.5" font-size="38" font-weight="bold">${txt}</text>` : ''}
      ${a.us ? `<image href="img/u/cross.png" x="${a.x - 18}" y="${a.y - 18}" width="36" height="36" opacity=".9"/>` : ''}
      ${a.art ? `<text x="${a.x - 36}" y="${a.y + 34}" font-size="24">💥</text>` : ''}${a.air ? `<text x="${a.x + 12}" y="${a.y + 34}" font-size="24">✈️</text>` : ''}
      ${a.left && a.left.length ? `<text x="${a.x - 10}" y="${a.y - 20}" font-size="26" fill="#ff5a4a" font-weight="bold">!</text>` : ''}</g>`;
  }
  h += `<g transform="translate(${cur.x},${cur.y})"><circle r="22" fill="#3a3a3a" stroke="#fff" stroke-width="3"/><image href="img/u/cross.png" x="-15" y="-15" width="30" height="30"/></g>`;
  $('board').innerHTML = `<svg viewBox="0 0 ${MW} ${MH}" preserveAspectRatio="xMidYMid meet">${h}</svg>`;
}
// ===== 戦闘盤（battle.jpg の上）=====
const BW = 1535, BH = 1423, BCX = 766, BCY = 812;
const SEC_ANG = i => -90 + 60 * i;
const SEC_R = [190, 393, 562];
function bbPos(i, r, off) { const a = (SEC_ANG(i) + off) * Math.PI / 180, k = SEC_R[r]; return [BCX + k * Math.cos(a), BCY + k * Math.sin(a)]; }
const CNT = { TANK: 'TANK', SPG: 'SPG', ATG: 'ATG', LW: 'LW', MG: 'MG', TRUCK: 'TRUCK', RECON: 'RECON' };
const cntImg = u => `img/u/${CNT[u.cls]}${u.identified === false ? '_B' : ''}.png`;
const picOf = t => t ? `img/s/${t.replace('/', '_').replace(/ /g, '_')}.jpg` : null;
const TERR_WORD = { hull: L('車体隠蔽', 'hull down'), woods: L('森', 'woods'), building: L('建物', 'building'), fort: L('陣地', 'fortified'), open: '' };
function unitTip(u) {
  if (u.spot !== 'spotted') return u.spot === 'hidden' ? L('隠れている（どちらかが動くまで探せない）', 'Concealed (cannot be spotted until someone moves)') : L('未発見', 'Not spotted');
  const s = E.stat(u), parts = [E.unitLabel(u)];
  if (u.identified === false) parts.push(L(`（${(u.shown || '').replace(/^ATG /, '')}として扱う）`, `(treated as ${(u.shown || '').replace(/^ATG /, '')})`));
  if (s.hull) parts.push(L(`装甲 車体${s.hull.join('-')} 砲塔${s.tur.join('-')}`, `Armor hull ${s.hull.join('-')} turret ${s.tur.join('-')}`));
  if (s.gun) parts.push(L(`砲 ${s.gun}`, `Gun ${s.gun}`));
  if (s.size) parts.push(L(`大きさ ${s.size > 0 ? '大' : '小'}`, `Size: ${s.size > 0 ? 'large' : 'small'}`));
  if (u.disabled) parts.push(L('動けない', 'Immobilized'));
  return parts.join(' ／ ');
}
function renderBattle() {
  const g = E.G, b = g.bb;
  let h = `<image href="img/battle.jpg" width="${BW}" height="${BH}"/>`;
  if (!b) { $('board').innerHTML = `<svg viewBox="0 0 ${BW} ${BH}">${h}</svg>`; return; }
  GB.SECTORS.forEach((s, i) => {
    const [lx, ly] = bbPos(i, 2, 22); h += `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="40" font-weight="bold" fill="#3a3624" opacity=".7" style="pointer-events:none">${GB.SECTOR_NAME[s]}</text>`;
    if (b.us[s]) { const [x, y] = bbPos(i, 0, 22); h += `<image href="img/u/cross.png" x="${x - 34}" y="${y - 34}" width="68" height="68" data-uimg="img/u/cross.png" data-uname="${L('ドイツ軍が支配しているセクター', 'Sector held by German forces')}"><title>${L('ドイツ軍が支配しているセクター', 'Sector held by German forces')}</title></image>`; }
    for (let r = 0; r < 3; r++) { const v = b.smoke[`${s}:${r}`] || 0, n = Math.min(4, v); if (n) { const [x, y] = bbPos(i, r, -20); h += `<image href="img/u/smoke${n}.png" x="${x - 55}" y="${y - 55}" width="110" height="110" opacity=".92"><title>${L('煙', 'Smoke')} ${v}</title></image>`; } }
    if (b.advFire) for (let r = 0; r < 3; r++) if (b.advFire[`${s}:${r}`]) { const [x, y] = bbPos(i, r, 25); h += `<text x="${x}" y="${y}" font-size="40" text-anchor="middle" style="pointer-events:none">💥</text>`; }
  });
  if (b.smokeOnTank) { const n = Math.min(4, b.smokeOnTank); h += `<image href="img/u/smoke${n}.png" x="${BCX + 40}" y="${BCY - 150}" width="100" height="100" opacity=".92"><title>${L('自分の戦車に煙', 'Smoke on your tank')}</title></image>`; }
  h += `<g transform="translate(${BCX},${BCY}) rotate(${60 * b.facing})"><rect x="-26" y="-40" width="52" height="76" rx="6" fill="${b.hull ? '#4b4b4b' : '#6b6b5b'}" stroke="#111" stroke-width="3"/><polygon points="0,-58 -13,-40 13,-40" fill="#111"/></g>`;
  h += `<g transform="translate(${BCX},${BCY}) rotate(${60 * b.turret})"><circle r="19" fill="#4a4a3a" stroke="#111" stroke-width="3"/><rect x="-4" y="-64" width="8" height="52" fill="#111"/></g>`;
  h += `<defs><marker id="arw" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#fff" stroke="#000" stroke-width="1.2"/></marker></defs>`;
  const P = (s0, r0) => bbPos(GB.SECTORS.indexOf(s0), r0, 0);
  const line = (x1, y1, x2, y2, op, short) => { const dx = x2 - x1, dy = y2 - y1, k = Math.hypot(dx, dy) || 1, cut = short === false ? 0 : Math.min(80, k * .45); x2 -= dx / k * cut; y2 -= dy / k * cut; return `<g opacity="${op}" style="pointer-events:none"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="16" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="9" stroke-linecap="round" marker-end="url(#arw)"/></g>`; };
  const ghost = (g0, x, y, op) => `<g opacity="${op}" style="pointer-events:none"><rect x="${x - 50}" y="${y - 40}" width="100" height="80" rx="6" fill="#000"/><image href="${cntImg(g0)}" x="${x - 46}" y="${y - 36}" width="92" height="72" preserveAspectRatio="xMidYMid meet"/></g>`;
  const goneMark = (gg, op) => {
    const [x, y] = P(gg.s, gg.r); let t = ghost(gg, x, y, op * .55);
    if (gg.how === 'out') { const dx = x - BCX, dy = y - BCY, k = Math.hypot(dx, dy) || 1; const x2 = x + dx / k * 230, y2 = y + dy / k * 230; t += line(x, y, x2, y2, op, false) + `<text x="${x2}" y="${y2 + 50}" text-anchor="middle" font-size="30" font-weight="bold" fill="#fff" stroke="#000" stroke-width="2" opacity="${op}" style="pointer-events:none">${L('盤の外へ', 'Off board')}</text>`; }
    else t += `<text x="${x}" y="${y + 34}" text-anchor="middle" font-size="110" font-weight="bold" fill="#fff" stroke="#000" stroke-width="4" opacity="${op}" style="pointer-events:none">×</text>`;
    return t;
  };
  (b.prevTrails || []).forEach(t => { const [x1, y1] = P(t.s1, t.r1), [x2, y2] = P(t.s2, t.r2); h += ghost(t.u || {}, x1, y1, .18) + line(x1, y1, x2, y2, .35); });
  (b.prevGone || []).forEach(gg => { h += goneMark(gg, .4); });
  b.units.forEach(u => { const f = u._from; if (!f || (f.s === u.sector && f.r === u.range)) return; const [x1, y1] = P(f.s, f.r), [x2, y2] = P(u.sector, u.range); h += ghost(u, x1, y1, .4) + line(x1, y1, x2, y2, .95); });
  (b.gone || []).forEach(gg => { h += goneMark(gg, .95); });
  if (b.close) { const [x, y] = P(b.close, 0); h += `<image href="img/u/close.png" x="${x - 45}" y="${y - 45}" width="90" height="90"/>`; }
  const groups = {};
  b.units.forEach(u => { (groups[`${u.sector}:${u.range}`] = groups[`${u.sector}:${u.range}`] || []).push(u); });
  const sel = ORD && ORD.G && ORD.G.target;
  for (const k of Object.keys(groups)) {
    const [s, r] = k.split(':'), i = GB.SECTORS.indexOf(s), rr = +r;
    groups[k].forEach((u, j) => {
      const n = groups[k].length, off = (j - (n - 1) / 2) * (rr === 0 ? 36 : rr === 1 ? 22 : 15);
      const [x, y] = bbPos(i, rr, off);
      const seen = u.spot === 'spotted', hid = u.spot === 'hidden';
      const face = INFU(u) ? '' : [L('正面', 'front'), L('側面', 'side'), L('背面', 'rear')][u.facing];
      const ter = TERR_WORD[u.terr] || '';
      const bd = sel === u.id ? '#ffd84a' : (b.acq && b.acq.id === u.id ? '#e8312a' : seen ? '#2ecc40' : hid ? '#9a9a9a' : '#000');
      const pic = seen && u.identified !== false ? picOf(u.type) : null;
      const terr = ['woods', 'building', 'fort', 'hull'].includes(u.terr) ? u.terr : null;
      if (terr) h += `<image href="img/u/${terr}.png" x="${x - 84}" y="${y - 20}" width="70" height="70" style="pointer-events:none"/>`;
      const label = seen ? `${E.unitLabel(u)}${face ? ' ' + face : ''}${ter ? ' ' + ter : ''}${u.moving ? L(' 移動', ' moving') : ''}` : (hid ? L(`隠蔽 ${u.id}`, `Concealed ${u.id}`) : L(`未確認 ${u.id}`, `Unknown ${u.id}`));
      h += `<g style="cursor:pointer" onclick="pickTarget(${u.id})" data-uimg="${pic || cntImg(u)}" data-uname="${esc(unitTip(u))}"><rect x="${x - 62}" y="${y - 50}" width="124" height="96" rx="6" fill="#000" stroke="${bd}" stroke-width="${sel === u.id ? 12 : 9}" ${hid && sel !== u.id ? 'stroke-dasharray="16 10"' : ''}/><image href="${cntImg(u)}" x="${x - 58}" y="${y - 46}" width="116" height="88" preserveAspectRatio="xMidYMid meet" opacity="${hid ? .6 : 1}"/>`
        + `<text x="${x}" y="${y + 74}" text-anchor="middle" font-size="26" font-weight="bold" fill="#fff" stroke="#000" stroke-width="5" paint-order="stroke" style="pointer-events:none">${esc(label)}</text>`
        + `${b.enemyAcq && b.enemyAcq[u.id] ? `<rect x="${x - 100}" y="${y - 88}" width="70" height="36" rx="4" fill="#d80000"/><text x="${x - 65}" y="${y - 61}" text-anchor="middle" fill="#fff" font-size="28" font-weight="bold">${L('照準', 'AIM')}</text>` : ''}</g>`;
    });
  }
  $('board').innerHTML = `<svg viewBox="0 0 ${BW} ${BH}" preserveAspectRatio="xMidYMid meet">${h}</svg>`;
}
const INFU = u => u.cls === 'LW' || u.cls === 'MG' || u.cls === 'ATG';
function pickTarget(id) {
  const g = E.G, b = g.bb; if (PLAY || !b || g.phase !== 'battle') return;
  const u = b.units.find(x => x.id === id); if (!u || u.spot !== 'spotted') return;
  ensureOrders();
  const inTurret = GB.SECTORS[b.turret] === u.sector;
  ORD.G = { act: inTurret ? 'fire' : 'rotfire', target: id }; POP = 'G';
  const want = INFU(u) || u.cls === 'TRUCK' ? 'HE' : (g.day.ammo.AP > 0 ? 'AP' : 'HE');
  if (b.load !== want && g.day.ammo[want] > 0) { ORD.L = { act: 'change', ammo: want }; }
  ORD.reload = want;
  render();
}
function ensureOrders() {
  const b = E.G.bb;
  if (!ORD || ORD.round !== b.round) ORD = { round: b.round, C: { act: b.hatch.C ? 'dirfire' : 'none' }, G: { act: 'none' }, L: { act: 'load' }, D: { act: 'stop' }, A: { act: 'none' }, hatch: Object.assign({}, b.hatch), reload: b.reload, useRack: false };
  return ORD;
}
// ===== 戦車（乗員の命令）=====
const POSN = { C: L('車長', 'Commander'), G: L('砲手', 'Gunner'), L: L('装填手', 'Loader'), D: L('操縦手', 'Driver'), A: L('無線手', 'Radio op.') };
function crewOptions(p) {
  const t = E.pz(), g = E.G, d = g.day, m = g.crew[p];
  const O = {
    C: [['none', L('索敵', 'Spot')], ['dirmove', L('操縦を指示', 'Direct movement')], ['dirfire', L('射撃を指揮', 'Direct fire')], ['sub', 'MP40'], ['grenade', L('発煙手榴弾', 'Smoke grenade')]],
    G: [['none', L('待機・索敵', 'Wait / spot')], ['fire', L('主砲を撃つ', 'Fire main gun')], ['rotfire', L('砲塔を回して撃つ', 'Rotate and fire')], ['rotate', L('砲塔を回す', 'Rotate turret')], ['repair', L('主砲の修理を手伝う', 'Help repair main gun')]],
    L: [['load', L('装填', 'Load')], ['change', L('弾を替える', 'Change ammo')], ['restock', L('弾架に補充', 'Restock ready rack')], ['repairmain', L('主砲の修理', 'Repair main gun')]],
    D: [['stop', L('停止', 'Stop')], ['fwd', L('前進', 'Forward')], ['fwdHD', L('前進して車体隠蔽', 'Forward to hull down')], ['rev', L('後退', 'Reverse')], ['revHD', L('後退して車体隠蔽', 'Reverse to hull down')], ['pivot', L('車体の向きを変える', 'Pivot')]],
    A: [['none', L('索敵', 'Spot')], ['bow', L('車体機銃', 'Bow MG')], ['pass', L('弾を手渡す', 'Pass ammo')], ['repairbow', L('車体機銃の修理', 'Repair bow MG')]],
  }[p].slice();
  if (p === 'C' && g.aamg) O.push(['aa', L('対空機銃', 'AA MG')], ['repairaa', L('対空機銃の修理', 'Repair AA MG')]);
  if ((p === 'C' || p === 'L') && t.sd) O.push(['sd', L(`発煙弾発射機（残り${d ? d.sd : 0}）`, `Smoke dischargers (${d ? d.sd : 0} left)`)]);
  if (p === 'G' && t.coax) O.splice(4, 0, ['coax', L('同軸機銃', 'Coax MG')]);
  if (p === 'L' && t.coax) O.push(['repaircoax', L('同軸機銃の修理', 'Repair coax MG')]);
  if (p === 'L' && g.aamg) O.push(['repairaa', L('対空機銃の修理', 'Repair AA MG')]);
  if ((p === 'G' || p === 'L') && E.hasHatch(p)) O.push(['sub', 'MP40'], ['grenade', L('発煙手榴弾', 'Smoke grenade')]);
  if (p === 'A' && ['C', 'G', 'L', 'D'].some(q => g.crew[q].status !== 'ok')) O.push(['swap', L('負傷者の席へ移る', 'Take a wounded man\'s seat')]);
  if (m.periscope === false && d && d.periscopes > 0) O.push(['periscope', L('ペリスコープ交換', 'Replace periscope')]);
  return O;
}
function ordBlocked(k, p) {
  const d = E.G.day; if (!d) return '';
  const j = d.jam, br = d.broken, b = E.G.bb;
  if (k === 'fire' || k === 'rotfire') return br.main ? L('主砲破損', 'main gun broken') : j.main ? L('主砲故障', 'main gun jammed') : '';
  if (['coax', 'bow', 'aa'].includes(k)) return br[k] ? L('破損', 'broken') : j[k] ? L('故障中', 'jammed') : d.mg <= 0 ? L('弾切れ', 'no ammo') : '';
  if (k === 'sub') return d.mp40 <= 0 ? L('弾切れ', 'no ammo') : (ORD && !ORD.hatch[p]) ? L('ハッチ閉', 'hatch closed') : '';
  if (k === 'grenade') return d.grenades <= 0 ? L('残りなし', 'none left') : (ORD && !ORD.hatch[p]) ? L('ハッチ閉', 'hatch closed') : '';
  if (k === 'sd') return d.sd <= 0 ? L('残りなし', 'none left') : '';
  if (k === 'aa') return (ORD && !ORD.hatch.C) ? L('ハッチ閉', 'hatch closed') : '';
  void b;
  return '';
}
const FIX_OF = { repairaa: 'aa', repairmain: 'main', repair: 'main', repaircoax: 'coax', repairbow: 'bow' };
const needFix = k => { const d = E.G.day; return !!(d && FIX_OF[k] && d.jam[FIX_OF[k]]); };
function cmdTip(p, k) {
  const g = E.G, R = q => g.crew[q].rating, d = g.day;
  const T = {
    C: { none: [L('敵を探す。車長は展望塔から全方向を見られる（ハッチ閉は +1 で見つけにくい）', 'Look for the enemy. From the cupola the commander sees all around (+1, harder, with the hatch closed)')], dirmove: [L('操縦手の移動の判定に車長の技量を足す（ハッチ閉は半分）', 'Add the commander\'s rating to the driver\'s movement roll (half with the hatch closed)'), L('敵を探すこともできる', 'Can also spot')], dirfire: [L(`主砲の命中に車長の技量${R('C')}を足す（砲手と合わせて8ごとに +1）`, `Add the commander's rating ${R('C')} to the main gun to-hit (+1 per 8 together with the gunner)`), L('ハッチ開なら、新しい目標への最初の一発の −1 がなくなる', 'With the hatch open, no −1 for the first shot at a new target'), L('敵を探すこともできる', 'Can also spot')], aa: [L('ハッチ開が必要。全セクターへ撃てる', 'Needs an open hatch. Can fire at any sector'), L('機銃弾を1箱使う', 'Uses 1 MG ammo box')], sub: [L('ハッチ開が必要。近距離だけ（11以上で撃破）', 'Needs an open hatch. Close range only (kills on 11+)')], grenade: [L('自分の戦車に煙を2つ出す（ハッチ開が必要）', 'Put 2 smoke on your tank (needs an open hatch)')], sd: [L('自分の戦車に煙を2つ出す', 'Put 2 smoke on your tank')], repairaa: [L('2D6 + 技量8ごとに+1。10以上で修理、2-3で破損', '2D6 + 1 per 8 rating. Repaired on 10+, broken on 2-3')] },
    G: { none: [L('撃たずに、砲塔の正面（ハッチ開なら左側も）を見る', 'Do not fire; watch the turret front (and the left side with the hatch open)')], fire: [L('砲塔の正面のセクターの目標だけ', 'Only targets in the sector the turret faces'), L(`砲手の技量${R('G')}（車長が射撃を指揮すれば足す）8ごとに +1`, `+1 per 8 of gunner rating ${R('G')} (plus the commander's if he directs fire)`), L('新しい目標への最初の一発は −1（車長がハッチ開で指揮なら無し）', 'First shot at a new target −1 (not if the commander directs with the hatch open)'), L('同じ目標の2発目から照準 +1〜+4', 'Later shots at the same target: acquisition +1 to +4'), L('自分が動いた・旋回したら −4（歩兵へは −2）', 'If you moved or pivoted: −4 (−2 against infantry)'), L('煙1つごとに −1', '−1 per smoke'), L('撃つ間は索敵しない。修正前の2で主砲故障', 'No spotting while firing. An unmodified 2 jams the main gun')], rotfire: [L('砲塔を目標へ回してから撃つ', 'Rotate the turret to the target, then fire'), L('回すセクター1つごとに −1', '−1 per sector rotated'), L('パンター・ティーガーは1セクターしか回らない', 'Panthers and Tigers turn only one sector')], rotate: [L('砲塔を回す（撃たない）', 'Rotate the turret (no fire)'), L('回したあと、その向きを見られる', 'Can watch the new direction afterwards')], coax: [L('砲塔の正面のセクターだけ。機銃弾1箱', 'Turret front sector only. 1 MG ammo box')], repair: [L(`装填手の主砲の修理に、砲手の技量${R('G')}を足す`, `Add gunner rating ${R('G')} to the loader's main gun repair`)], sub: [L('ハッチ開が必要。近距離だけ', 'Needs an open hatch. Close range only')], grenade: [L('自分の戦車に煙を2つ（ハッチ開が必要）', '2 smoke on your tank (needs an open hatch)')] },
    L: { load: [L('装填に専念する。主砲を撃たなかったラウンドは敵を探せる', 'Focus on loading. Can spot in rounds the main gun does not fire')], change: [L('込めてある弾を、選んだ弾に替える', 'Swap the loaded round for the chosen type')], restock: [L('即応弾架を残っている弾で埋める', 'Fill the ready rack from the remaining ammo'), L('即応弾架から取ると、続けて撃つ判定に +1', 'Taking from the ready rack gives +1 to fire again')], repairmain: [L('2D6 + 技量8ごとに+1（砲手が手伝えば足す）。10以上で修理、2-3で破損', '2D6 + 1 per 8 rating (plus the gunner\'s if he helps). Repaired on 10+, broken on 2-3')], repaircoax: [L('2D6 + 技量8ごとに+1。10以上で修理', '2D6 + 1 per 8 rating. Repaired on 10+')], repairaa: [L('2D6 + 技量8ごとに+1。10以上で修理', '2D6 + 1 per 8 rating. Repaired on 10+')], sd: [L('自分の戦車に煙を2つ出す', 'Put 2 smoke on your tank')], sub: [L('ハッチ開が必要。近距離だけ', 'Needs an open hatch. Close range only')], grenade: [L('自分の戦車に煙を2つ（ハッチ開が必要）', '2 smoke on your tank (needs an open hatch)')] },
    D: { stop: [L('動かない。敵を探せる', 'Do not move. Can spot')], fwd: [L('敵との距離や位置が変わることがある', 'Enemy range and position may change'), L('走行中: 敵弾の命中 −3、自分の主砲 −4', 'While moving: enemy to-hit −3, your main gun −4'), L(`事故: 操縦手の技量${R('D')}が8ごとに +1、ハッチ閉 −1、積雪 −1、深雪・泥濘 −2`, `Mishaps: +1 per 8 of driver rating ${R('D')}, hatch closed −1, snow −1, deep snow or mud −2`)], fwdHD: [L('前進と同じ。さらに10以上なら車体隠蔽', 'As forward; on 10+ you are also hull down'), L('車体隠蔽: 車体や履帯への命中は外れになる。車体機銃は撃てない', 'Hull down: hits on the hull or tracks miss. The bow MG cannot fire')], rev: [L('後退。敵との距離や位置が変わることがある', 'Reverse. Enemy range and position may change')], revHD: [L('後退と同じ。さらに10以上なら車体隠蔽', 'As reverse; on 10+ you are also hull down')], pivot: [L('車体を選んだセクターへ向ける', 'Turn the hull to face the chosen sector'), L('車体隠蔽と照準が外れる。このラウンドの主砲 −4', 'Lose hull down and acquisition. Main gun −4 this round')] },
    A: { none: [L('敵を探す。ハッチ閉なら車体の正面だけ、開なら真後ろ以外', 'Look for the enemy. Hatch closed: hull front only; open: all but directly behind')], bow: [L('車体の正面のセクターの近距離だけ。車体隠蔽中は撃てない。機銃弾1箱', 'Hull front sector, close range only. Not while hull down. 1 MG ammo box')], pass: [L(`続けて撃つ判定に、無線手の技量${R('A')}を足す（即応弾架を使わない時）`, `Add radio operator rating ${R('A')} to the fire-again roll (when not using the ready rack)`)], repairbow: [L('2D6 + 技量8ごとに+1。10以上で修理', '2D6 + 1 per 8 rating. Repaired on 10+')], swap: [L('負傷者の席へ移る。操縦手の席以外は技量が半分', 'Move to a wounded man\'s seat. Rating is halved except in the driver\'s seat')] },
  };
  let lines = (T[p] && T[p][k]) || null;
  if (k === 'periscope') lines = [L(`予備のペリスコープと交換する（残り${d ? d.periscopes : 0}）`, `Fit a spare periscope (${d ? d.periscopes : 0} left)`), L('割れたままだと、ハッチ閉では索敵も射撃もできない', 'With it cracked, no spotting or firing with the hatch closed')];
  if (!lines) return '';
  const name = (crewOptions(p).find(o => o[0] === k) || [])[1] || '';
  const blk = ordBlocked(k, p);
  return `<b>${name}</b>${blk ? ` <span class="r">(${blk}${L(': 使えない', ': unavailable')})</span>` : ''}<br>` + lines.map(s => L('・', '• ') + s).join('<br>');
}
function placeCtip(ev) { const tp = $('ctip'), r = tp.getBoundingClientRect(); let x = ev.clientX + 14, y = ev.clientY + 14; if (x + r.width > window.innerWidth - 8) x = ev.clientX - r.width - 14; if (y + r.height > window.innerHeight - 8) y = ev.clientY - r.height - 14; tp.style.left = Math.max(8, x) + 'px'; tp.style.top = Math.max(8, y) + 'px'; }
document.addEventListener('mouseover', ev => { const tp = $('ctip'); if (!tp) return; const el = ev.target.closest && ev.target.closest('[data-tip]'); const s = el ? cmdTip(...el.dataset.tip.split(':')) : ''; if (!s) { tp.style.display = 'none'; return; } tp.innerHTML = s; tp.style.display = 'block'; placeCtip(ev); });
document.addEventListener('mousemove', ev => { const tp = $('ctip'); if (tp && tp.style.display === 'block') placeCtip(ev); });
document.addEventListener('click', () => { const tp = $('ctip'); if (tp) tp.style.display = 'none'; });
document.addEventListener('mouseover', ev => { const tp = $('utip'); if (!tp) return; const el = ev.target.closest && ev.target.closest('[data-uimg]'); if (!el) { tp.style.display = 'none'; return; } tp.innerHTML = `<img src="${el.dataset.uimg}" alt="">${esc(el.dataset.uname || '')}`; tp.style.display = 'block'; placeUtip(ev); });
document.addEventListener('mousemove', ev => { const tp = $('utip'); if (tp && tp.style.display === 'block') placeUtip(ev); });
function placeUtip(ev) { const tp = $('utip'), w = tp.offsetWidth, hh = tp.offsetHeight; let x = ev.clientX + 18, y = ev.clientY + 18; if (x + w > innerWidth - 8) x = ev.clientX - w - 18; if (y + hh > innerHeight - 8) y = innerHeight - hh - 8; tp.style.left = Math.max(8, x) + 'px'; tp.style.top = Math.max(8, y) + 'px'; }
function miniMap(title, mode, isOn, onClick, canUse) {
  const b = E.G.bb;
  let h = `<image href="img/battle.jpg" width="${BW}" height="${BH}"/>`;
  { const cnt = {}; b.units.forEach(u => { const k = u.sector + ':' + u.range, j = cnt[k] = (cnt[k] || 0) + 1; const [x, y] = bbPos(GB.SECTORS.indexOf(u.sector), u.range, (j - 1) * 14 - 7); h += `<circle cx="${x}" cy="${y}" r="26" fill="#e8705a" stroke="#000" stroke-width="3"/><text x="${x}" y="${y + 11}" text-anchor="middle" font-size="30" font-weight="bold" fill="#000" style="pointer-events:none">${u.spot === 'spotted' ? '!' : u.id}</text>`; }); }
  if (mode === 'zone') GB.SECTORS.forEach((s, i) => [0, 1, 2].forEach(r => { const [x, y] = bbPos(i, r, 0), on = isOn(s, r), ok = canUse(s, r); h += `<circle cx="${x}" cy="${y}" r="44" fill="${on ? 'rgba(255,255,255,.4)' : ok ? 'rgba(255,226,122,.22)' : 'rgba(0,0,0,.55)'}" stroke="${on ? '#fff' : ok ? '#ffe27a' : '#555'}" stroke-width="${on ? 12 : 5}" ${ok ? `style="cursor:pointer" onclick="${onClick(s, r)}"` : ''}/>`; }));
  if (mode === 'zone') GB.SECTORS.forEach((s, i) => { const [x, y] = bbPos(i, 1, 0); h += `<text x="${x}" y="${y + 16}" text-anchor="middle" font-size="46" font-weight="bold" fill="#fff" stroke="#000" stroke-width="2" style="pointer-events:none">${GB.SECTOR_NAME[s]}</text>`; });
  else GB.SECTORS.forEach((s, i) => { const [x, y] = bbPos(i, 1, 0), on = isOn(i); h += `<g style="cursor:pointer" onclick="${onClick(i)}"><circle cx="${x}" cy="${y}" r="78" fill="${on ? 'rgba(255,255,255,.4)' : 'rgba(255,226,122,.22)'}" stroke="${on ? '#fff' : '#ffe27a'}" stroke-width="${on ? 12 : 5}"/><text x="${x}" y="${y + 18}" text-anchor="middle" font-size="50" font-weight="bold" fill="#fff" stroke="#000" stroke-width="2">${GB.SECTOR_NAME[s]}</text></g>`; });
  h += `<g transform="translate(${BCX},${BCY}) rotate(${60 * b.facing})"><rect x="-26" y="-40" width="52" height="76" rx="6" fill="#6b6b5b" stroke="#111" stroke-width="3"/></g><g transform="translate(${BCX},${BCY}) rotate(${60 * b.turret})"><circle r="19" fill="#4a4a3a" stroke="#111" stroke-width="3"/><rect x="-4" y="-64" width="8" height="52" fill="#111"/></g>`;
  return `<div class="mini">${title}<svg viewBox="0 0 ${BW} ${BH}">${h}</svg></div>`;
}
function zoneOk(kind, s, r) {
  const b = E.G.bb, w = E.G.day.w;
  if ((w.fog || w.fall) && r > 0) return false;
  const T = kind === 'coax' && E.pz().coax === 2 ? GB.MG.coax2 : GB.MG[kind];
  if (T[r] < 0) return false;
  if (kind === 'coax') return s === GB.SECTORS[b.turret];
  if (kind === 'bow') return !b.hull && GB.SECTORS.indexOf(s) === b.facing;
  return true;
}
const unTag = u => (u.spot === 'hidden' ? L('隠蔽', 'Concealed ') : L('未確認', 'Unknown ')) + u.id;
const uName = u => E.unitLabel(u);
const zoneWho = (s, r) => E.G.bb.units.filter(u => u.sector === s && u.range === r).map(u => u.spot === 'spotted' ? uName(u) : unTag(u)).join(L('・', ', '));
const sectorOpts = cur => GB.SECTORS.map((s, i) => `<option value="${i}" ${cur === i ? 'selected' : ''}>${L('セクター', 'Sector ')}${GB.SECTOR_NAME[s]}</option>`).join('');
function targetSelect(p) {
  const b = E.G.bb, act = ORD[p].act, mgAct = ['coax', 'bow', 'aa', 'sub'].includes(act);
  const tg = b.units.filter(u => u.spot === 'spotted' && (!mgAct || (['LW', 'MG', 'ATG', 'TRUCK'].includes(u.cls) && zoneOk(act, u.sector, u.range))));
  let o = `<option value="">${L('目標を選ぶ', 'Choose a target')}</option>` + tg.map(u => `<option value="${u.id}" ${ORD[p].target === u.id ? 'selected' : ''}>${esc(uName(u))} ${GB.SECTOR_NAME[u.sector]}/${[L('近', 'close'), L('中', 'med'), L('遠', 'long')][u.range]}</option>`).join('');
  if (mgAct) {
    o += `<optgroup label="${L('前進射撃（ゾーンへ撃つ）', 'Area fire (fire into a zone)')}">`;
    GB.SECTORS.forEach(s => [0, 1, 2].forEach(r => { if (!zoneOk(act, s, r)) return; const v = `z:${s}:${r}`, who = zoneWho(s, r); o += `<option value="${v}" ${ORD[p].target === v ? 'selected' : ''}>${GB.SECTOR_NAME[s]}/${[L('近', 'close'), L('中', 'med'), L('遠', 'long')][r]}${who ? ' — ' + esc(who) : ''}</option>`; }));
    o += `</optgroup>`;
  }
  return `<select onchange="setTarget('${p}',this.value)">${o}</select>`;
}
var POP = null;
const ACT_NAME = p => { const o = crewOptions(p).find(x => x[0] === ORD[p].act); return o ? o[1] : ''; };
function renderTank() {
  const g = E.G, d = g.day, b = g.bb, t = E.pz(), gn = E.gun();
  const battle = g.phase === 'battle' && b && !PLAY;
  const prep = (g.phase === 'move' || g.phase === 'ca') && b && !PLAY;
  if (battle) ensureOrders(); else POP = null;
  const sz = g.schurzen && (g.schurzen.H || g.schurzen.T) ? L(` シュルツェン(${g.schurzen.H ? '車体・' : ''}砲塔)`, ` Schürzen (${g.schurzen.H ? 'hull, ' : ''}turret)`) : '';
  let h = `<div class="thead"><b>${esc(g.tankName)}</b> ${t.name} ${gn.name} ${L(`装甲 車体${t.hull.join('/')} 砲塔${t.tur.join('/')}`, `armor hull ${t.hull.join('/')} turret ${t.tur.join('/')}`)}${sz}${g.aamg ? L(' 対空機銃', ' AA MG') : ''}${t.sd ? L(' 発煙弾発射機', ' smoke dischargers') : ''}${t.nvtw ? L(' 近接防御兵器', ' close defense weapon') : ''}${t.slow ? L(' 砲塔旋回が遅い', ' slow turret') : ''}</div>`;
  h += `<div class="crewgrid">`;
  for (const p of ['C', 'G', 'L', 'D', 'A']) {
    const m = g.crew[p];
    const st = { ok: '', uncon: L('気絶', 'Unconscious'), kia: L('戦死', 'Killed'), out: L('負傷', 'Wounded'), home: L('本国送還', 'Sent home') }[m.status] || '';
    const hasH = E.hasHatch(p);
    const on = hasH && b ? (battle ? ORD.hatch[p] : b.hatch[p]) : false;
    const can = battle && !st;
    h += `<div class="cc ${st ? 'hurt' : ''} ${POP === p ? 'sel' : ''} ${can ? 'click' : ''}" ${can ? `onclick="POP=POP==='${p}'?null:'${p}';render()"` : ''}><div class="cct"><b>${POSN[p]}</b> <span class="rt">${m.rating}</span> ${esc(m.name)}${m.temp ? L('（仮）', ' (temp)') : ''}${can && crewOptions(p).some(o => needFix(o[0])) ? `<span class="fixb" title="${L('修理できる', 'Can repair')}">!</span>` : ''}</div>`;
    h += `<div class="ccact ${st ? 'bad' : ''}">${st || (battle ? esc(ACT_NAME(p)) : '')}${m.periscope === false ? ` <span class="bad">${L('鏡破損', 'periscope cracked')}</span>` : ''}</div>`;
    if (hasH && b && (battle || prep)) h += `<button class="hbtn ${on ? 'open' : ''}" onclick="event.stopPropagation();toggleHatch('${p}')">${L('ハッチ', 'Hatch')} ${on ? L('開', 'open') : L('閉', 'closed')}</button>`;
    else if (!hasH && b && (battle || prep)) h += `<div class="small">${L('ハッチなし', 'No hatch')}</div>`;
    h += `</div>`;
  }
  h += `</div>`;
  if (d && d.ammo) {
    const ammo = d.ammo, rack = d.rack || {};
    const rackTxt = E.AMMO.filter(a => rack[a] > 0).map(a => `${AW[a]}${LANG === 'en' ? ' ' : ''}${rack[a]}`).join(' ') || L('空', 'empty');
    h += `<div class="chips tammo"><span class="chip ${b && b.load ? 'good' : 'bad'}">${L('装填', 'Loaded')}: ${b && b.load ? AW[b.load] : L('なし', 'none')}</span>`;
    if (battle) h += `<button class="${POP === 'AM' ? 'on' : ''}" onclick="POP=POP==='AM'?null:'AM';render()">${L('次弾', 'Next')} ${AW[ORD.reload] || ''}${ORD.useRack ? L(' 弾架', ' rack') : ''}</button>`;
    if (prep) h += `<button class="${POP === 'PR' ? 'on' : ''}" onclick="POP=POP==='PR'?null:'PR';render()">${L('戦闘前の準備', 'Prepare for battle')}</button>`;
    h += `<span class="chip">${L('弾架', 'Rack')} ${rackTxt}</span>` + E.AMMO.filter(a => ammo[a] > 0 || a === 'HE' || a === 'AP').map(a => `<span class="chip">${AW[a]} ${ammo[a]}</span>`).join('');
    h += `<span class="chip">${L(`機銃弾 ${d.mg}箱`, `MG ${d.mg} boxes`)}</span><span class="chip">MP40 ${d.mp40}</span><span class="chip">${L('手榴弾', 'Grenades')} ${d.grenades}</span><span class="chip">${L('鏡', 'Periscopes')} ${d.periscopes}</span>${t.sd ? `<span class="chip">${L('発煙弾', 'Smoke dischargers')} ${d.sd}</span>` : ''}${t.nvtw ? `<span class="chip">${L('近接防御', 'Close defense')} ${d.nvtw}</span>` : ''}`;
    const flags = [];
    if (b) { if (b.moving) flags.push([L('走行中', 'Moving')]); if (b.hull) flags.push([L('車体隠蔽', 'Hull down'), 'good']); if (b.thrown) flags.push([L('履帯切断', 'Track thrown'), 'bad']); if (b.bogged) flags.push([L('スタック', 'Bogged'), 'bad']); if (b.smokeOnTank) flags.push([L(`自車に煙${b.smokeOnTank}`, `Smoke on tank ${b.smokeOnTank}`)]); }
    if (d.jam.main) flags.push([L('主砲故障', 'Main gun jammed'), 'bad']); if (d.broken.main) flags.push([L('主砲破損', 'Main gun broken'), 'bad']); if (d.broken.sight) flags.push([L('照準器破損', 'Gunsight broken'), 'bad']); if (d.jam.coax) flags.push([L('同軸故障', 'Coax jammed'), 'bad']); if (d.jam.bow) flags.push([L('車体機銃故障', 'Bow MG jammed'), 'bad']); if (d.jam.aa) flags.push([L('対空機銃故障', 'AA MG jammed'), 'bad']); if (d.broken.aa) flags.push([L('対空機銃破損', 'AA MG broken'), 'bad']);
    if (d.lead) flags.push([L('先頭車', 'Lead tank'), 'bad']);
    h += flags.map(f => `<span class="chip ${f[1] || ''}">${f[0]}</span>`).join('');
    h += `<span class="chip">${L('勝利点', 'VP')} ${d.vpTank}/${d.vpFriend}/${d.vpArea}${d.vpLost ? ` -${d.vpLost}` : ''}</span><span class="chip bad">${L('僚車', 'Tanks')}-${d.tanksLost} ${L('分隊', 'Squads')}-${d.squadsLost}</span></div>`;
  }
  $('tank').innerHTML = h;
  renderPop(battle, prep, t, b, d && d.ammo);
}
const AW = { HE: L('榴弾', 'HE'), AP: L('徹甲', 'AP'), HVAP: L('高速徹甲', 'HVAP'), HEAT: L('成形炸薬', 'HEAT'), HCBI: L('発煙', 'Smoke') };
function renderPop(battle, prep, t, b, ammo) {
  const el = $('pop'), g = E.G;
  if (!POP || !(battle || prep)) { el.style.display = 'none'; el.innerHTML = ''; return; }
  const close = `<button class="popx" onclick="POP=null;render()">×</button>`;
  const avail = E.AMMO.filter(a => ammo[a] > 0);
  let h = '';
  if (POP === 'AM' && battle) {
    h = `${close}<h3>${L('次に込める弾', 'Next round to load')}</h3><div class="opts big">${avail.map(a => `<button class="${ORD.reload === a ? 'on' : ''}" onclick="ORD.reload='${a}';render()">${AW[a]} ${ammo[a]}</button>`).join('')}</div><div class="opts big"><button class="${ORD.useRack ? 'on' : ''}" onclick="ORD.useRack=!ORD.useRack;render()">${L('即応弾架から取る（続けて撃つ判定 +1）', 'Take from the ready rack (+1 to fire again)')}</button></div>`;
  } else if (POP === 'PR' && prep) {
    h = `${close}<h3>${L('戦闘前の準備', 'Prepare for battle')}</h3><div>${L('込める弾', 'Round to load')}</div><div class="opts big">${avail.map(a => `<button class="${b.load === a ? 'on' : ''}" onclick="setPrepLoad('${a}')">${AW[a]}</button>`).join('')}</div><label>${L('車体の向き', 'Hull facing')} <select onchange="E.G.bb.facing=+this.value;render()">${sectorOpts(b.facing)}</select></label> <label>${L('砲塔の向き', 'Turret facing')} <select onchange="E.G.bb.turret=+this.value;render()">${sectorOpts(b.turret)}</select></label><div class="minis">${miniMap(L('車体の向き', 'Hull facing'), 'sec', i => i === b.facing, i => `E.G.bb.facing=${i};render()`)}${miniMap(L('砲塔の向き', 'Turret facing'), 'sec', i => i === b.turret, i => `E.G.bb.turret=${i};render()`)}</div>`;
  } else if (battle && g.crew[POP]) {
    const p = POP, m = g.crew[p], act = ORD[p].act;
    h = `${close}<h3>${POSN[p]} ${esc(m.name)}${L(`（技量${m.rating}）`, ` (rating ${m.rating})`)}</h3>` + (p === 'G' || p === 'L' ? `<div class="chips" style="margin:0 0 6px"><span class="chip ${b.load ? 'good' : 'bad'}">${L('装填中の弾', 'Loaded round')}: ${b.load ? AW[b.load] : L('なし', 'none')}</span></div>` : '') + `<div class="opts big">`;
    const all = crewOptions(p);
    for (const o of all.filter(o => needFix(o[0])).concat(all.filter(o => !needFix(o[0])))) {
      const blk = ordBlocked(o[0], p), fx = needFix(o[0]);
      h += `<button class="${act === o[0] ? 'on' : ''} ${fx ? 'fix' : ''}" ${blk ? 'disabled' : ''} data-tip="${p}:${o[0]}" onclick="pickOrd('${p}','${o[0]}')">${fx ? L('⚠ 故障中→', '⚠ Jammed → ') : ''}${o[1]}${blk ? `(${blk})` : ''}</button>`;
    }
    h += `</div>`;
    if ((act === 'rotate' && p === 'G') || (p === 'D' && act === 'pivot')) { const cur = p === 'G' ? (ORD.G.to != null ? ORD.G.to : b.turret) : (ORD.D.to != null ? ORD.D.to : b.facing); h += `<div class="popx2" style="display:flex;align-items:center;gap:10px"><button onclick="setTo('${p}',${(cur + 5) % 6})">${L('◀ 左へ', '◀ Left')}</button><b style="min-width:3.5em;text-align:center;font-size:1.2em">${GB.SECTOR_NAME[GB.SECTORS[cur]]}</b><button onclick="setTo('${p}',${(cur + 1) % 6})">${L('右へ ▶', 'Right ▶')}</button></div>`; }
    if (['fire', 'rotfire', 'coax', 'bow', 'aa', 'sub'].includes(act)) {
      h += `<div class="popx2">${L('目標', 'Target')} ${targetSelect(p)}</div>`;
      if (['coax', 'bow', 'aa', 'sub'].includes(act)) h += `<div class="minis">${miniMap(L('前進射撃: 撃つゾーンを押す（灰色は撃てない）', 'Area fire: click a zone to fire into (gray cannot be fired at)'), 'zone', (s, r) => ORD[p].target === `z:${s}:${r}`, (s, r) => `setTarget('${p}','z:${s}:${r}')`, (s, r) => zoneOk(act, s, r))}</div>`;
      if (p === 'G' && typeof ORD.G.target === 'number') {
        const u = b.units.find(x => x.id === ORD.G.target);
        if (u && !INFU(u) && u.cls !== 'TRUCK') h += `<label><input type="checkbox" ${ORD.G.track ? 'checked' : ''} onchange="ORD.G.track=this.checked;render()"> ${L('履帯を狙う（当たれば動けなくなる）', 'Aim at the tracks (a hit immobilizes)')}</label>`;
        const ld = (ORD.L && ORD.L.act === 'change' && ORD.L.ammo) || b.load;
        if (u && ld) { const hh = E.hitChance(u, ld, { cmdDirect: ORD.C.act === 'dirfire', track: !!ORD.G.track, rotated: ORD.G.act === 'rotfire' ? rotCount(b, u) : 0, moving: ['fwd', 'fwdHD', 'rev', 'revHD'].includes(ORD.D.act), pivoted: ORD.D.act === 'pivot' }); h += ` <span class="acc">${hh.inf ? L('撃破の見込み', 'Kill chance') : L('命中の見込み', 'Hit chance')} ${hh.note ? L('撃てない', 'cannot fire') : hh.chance + '%'}</span>`; }
      }
    }
    if (p === 'L' && act === 'change') { if (!ORD.L.ammo) ORD.L.ammo = avail[0]; h += `<div class="opts big">${avail.map(a => `<button class="${ORD.L.ammo === a ? 'on' : ''}" onclick="ORD.L.ammo='${a}';render()">${AW[a]}</button>`).join('')}</div>`; }
    if (p === 'A' && act === 'swap') { const list = ['C', 'G', 'L', 'D'].filter(q => g.crew[q].status !== 'ok'); if (!ORD.A.to) ORD.A.to = list[0]; h += `<div class="opts big">${list.map(q => `<button class="${ORD.A.to === q ? 'on' : ''}" onclick="ORD.A.to='${q}';render()">${POSN[q]}</button>`).join('')}</div>`; }
    if (p === 'L' && (t.fam === 'V' || (t.fam === 'VI' && !ORD.hatch.L))) { const cur = GB.SECTORS.indexOf(b.loaderLook || GB.SECTORS[b.turret]); h += `<div class="popx2">${L('見る方向', 'Look toward')} <select onchange="E.G.bb.loaderLook=GB.SECTORS[+this.value];render()">${sectorOpts(cur)}</select></div>`; }
  } else { POP = null; el.style.display = 'none'; return; }
  h += `<div style="text-align:right;margin-top:8px"><button class="go" style="min-width:8em" onclick="POP=null;render()">${L('決定', 'OK')}</button></div>`;
  el.innerHTML = h; el.style.display = 'block';
}
function pickOrd(p, v) { setOrd(p, v); const more = ['fire', 'rotfire', 'coax', 'bow', 'aa', 'sub', 'rotate', 'pivot', 'change', 'swap'].includes(v); if (!more) { POP = null; render(); } }
function setPrepLoad(a) { E.G.bb.load = a; E.G.bb.reload = a; render(); }
const rotCount = (b, u) => { const dd = Math.abs(GB.SECTORS.indexOf(u.sector) - b.turret); return Math.min(dd, 6 - dd); };
function setOrd(p, v) { ensureOrders(); ORD[p] = Object.assign({}, ORD[p], { act: v }); if (p === 'G' && v === 'fire') { const b = E.G.bb; const pick0 = b.units.find(u => u.spot === 'spotted' && GB.SECTORS[b.turret] === u.sector); if (pick0 && !ORD.G.target) ORD.G.target = pick0.id; } render(); }
function setTo(p, v) { ORD[p].to = +v; render(); }
function setTarget(p, v) { ORD[p].target = v && v.startsWith('z:') ? v : (+v || null); render(); }
function toggleHatch(p) { const g = E.G; if (g.phase === 'battle') { ensureOrders(); ORD.hatch[p] = !ORD.hatch[p]; } else g.bb.hatch[p] = !g.bb.hatch[p]; render(); }
// ===== 下の操作 =====
function renderOps() {
  const g = E.G; let h = '';
  if (PLAY) { $('ops').innerHTML = `<span class="small wide">${L('ログの中のボタンで進めます', 'Use the button in the log to go on')}</span>`; renderPlayBtn(); return; }
  renderPlayBtn();
  if (g.phase === 'week' || g.phase === 'debrief') {
    h = g.pending === 'extra' ? `<button class="go wide" onclick="doNext()">${L('続ける（この週にまだ戦闘があるか）', 'Go on (more fighting this week?)')}</button>` : `<button class="go" onclick="doNext()">${L('次の週へ', 'Next week')}</button><button onclick="doNextCombat()">${L('出撃まで進む', 'Skip to next action')}</button>`;
  } else if (g.phase === 'move') {
    const d = g.day, m = d.map, cur = m.areas[m.cur];
    const nearOk = SEL != null && (d.advChoice ? d.advChoice.includes(SEL) : E.neighbors(cur).some(a => a.id === SEL));
    const area = nearOk ? m.areas[SEL] : null;
    const canScout = area && !area.res && !area.us;
    const scoutLabel = area?.res && !area.us ? L('偵察済み', 'Scouted') : d.freeCheck ? L('偵察 無料', 'Scout (free)') : L('偵察 15分', 'Scout 15 min');
    const left = d.set - d.time;
    h = `<span class="small wide">${L(`日没まで${left}分。出口は${m.exitWord}（赤い円）${nearOk ? '' : '。隣の区域を押してください'}`, `${left} min to sunset. Exit: ${m.exitWord} (red circle)${nearOk ? '' : '. Click an adjacent area'}`)}</span>
    <label><input type="checkbox" ${ADV ? 'checked' : ''} onchange="ADV=this.checked"> ${L('前進射撃', 'Advancing fire')}</label>
    <button class="go" ${nearOk ? '' : 'disabled'} onclick="doEnter()">${L('進入', 'Enter')}${nearOk ? L(`（${d.advChoice ? 0 : E.enterTime(cur, m.areas[SEL])}分）`, ` (${d.advChoice ? 0 : E.enterTime(cur, m.areas[SEL])} min)`) : ''}</button>
    <button ${canScout ? '' : 'disabled'} onclick="doOp('check')">${scoutLabel}</button>
    <button ${nearOk ? '' : 'disabled'} onclick="doOp('art')">${L('砲兵 15分', 'Artillery 15 min')}</button>
    <button ${nearOk ? '' : 'disabled'} onclick="doOp('air')">${L('航空 30分', 'Air 30 min')}</button>
    <button onclick="doOp('res')">${L('補給 60分', 'Resupply 60 min')}</button>
    <button onclick="doEndDay()">${L('今日はここまで', 'End the day')}</button>`;
  } else if (g.phase === 'ca') {
    h = `<span class="small wide">${L('陣地で敵を待つ（車体隠蔽）', 'Wait for the enemy in position (hull down)')}</span><button class="go" onclick="doCa()">${L('15分待つ', 'Wait 15 min')}</button> <button onclick="doOp('res')">${L('補給 60分', 'Resupply 60 min')}</button> <button onclick="doEndDay()">${L('今日はここまで', 'End the day')}</button>`;
  } else if (g.phase === 'battle') {
    h = `<span class="small wide">${L('敵を押すと主砲の目標と弾が自動で入ります', 'Click an enemy to set the main gun target and ammo')}</span><button class="go wide" onclick="doRound()">${L('「かかれ！」（命令を実行）', '"Go!" (carry out orders)')}</button>`;
  }
  $('ops').innerHTML = h;
}
function afterAct(r) {
  SEL = null; ADV = false; ORD = null;
  const g = E.G;
  if (g.phase === 'battle') VIEW = 'battle'; else if (g.phase === 'move') VIEW = 'map';
  let saved;
  if (r && r.debrief) {
    g.day = null; g.bb = null; g.phase = g.over ? 'over' : 'week';
    saved = save();
    showDebrief(r.debrief, saved);
  }
  if (g.phase === 'over' || g.over) showOver(saved);
  render();
}
function weekResult(r) {
  if (r && r.combat) VIEW = 'map';
  if (r && r.refit) refitBox(r.refit);
  if (E.G.over) showOver(save());
  afterAct(r);
  if (r && r.combat) loadBox();
  if (r && !r.combat) save();
}
function doNext() { play(() => E.nextWeek(), weekResult); }
function doNextCombat() { play(() => { let r, k = 0; do { r = E.nextWeek(); if ((r && r.refit) || E.G.over) break; } while (r && r.skipped && ++k < 300); return r; }, weekResult); }
function doEnter() {
  const s = SEL, a = ADV, noTime = !!E.G.day.advChoice;
  if (a) return advBox(s, noTime);
  play(() => E.opEnter(s, false, null, noTime), afterAct);
}
var ADVZ = null, ADVLOG = [], ADVN = 0, ADVARG = null;
const ADV_OK = ['45:0', '45:1', '45:2', '68:0', '68:1', '910:0', '910:1', '910:2'];
function advBox(s, noTime) {
  ADVN = E.advMarkers(); ADVARG = [s, noTime]; ADVLOG = []; ADVZ = {};
  ['45:0', '68:0', '910:0'].forEach(k => { const left = ADVN - advSum(); if (left > 0) ADVZ[k] = Math.min(2, left); });
  advDraw();
}
function advSum() { return Object.values(ADVZ || {}).reduce((t, v) => t + v, 0); }
function advAdd(k, d) { if (d > 0 && advSum() >= ADVN) return; if (d < 0 && !(ADVZ[k] > 0)) return; ADVZ[k] = (ADVZ[k] || 0) + d; if (!ADVZ[k]) delete ADVZ[k]; if (d > 0) ADVLOG.push(k); advDraw(); }
function advUndo() { const k = ADVLOG.pop(); if (k && ADVZ[k]) { ADVZ[k]--; if (!ADVZ[k]) delete ADVZ[k]; } advDraw(); }
function advClear() { ADVZ = {}; ADVLOG = []; advDraw(); }
function advDraw() {
  let h = `<image href="img/battle.jpg" width="${BW}" height="${BH}"/>`;
  GB.SECTORS.forEach((sec, i) => [0, 1, 2].forEach(r => {
    const k = sec + ':' + r, ok = ADV_OK.includes(k), n = ADVZ[k] || 0, [x, y] = bbPos(i, r, 0);
    h += `<g ${ok ? `style="cursor:pointer" onclick="advAdd('${k}',1)" oncontextmenu="event.preventDefault();advAdd('${k}',-1)"` : ''}><circle cx="${x}" cy="${y}" r="44" fill="${n ? 'rgba(255,255,255,.45)' : ok ? 'rgba(255,226,122,.22)' : 'rgba(0,0,0,.55)'}" stroke="${n ? '#fff' : ok ? '#ffe27a' : '#555'}" stroke-width="${n ? 12 : 5}"/>` + (n ? `<text x="${x}" y="${y + 20}" text-anchor="middle" font-size="58" font-weight="bold" fill="#c00" stroke="#fff" stroke-width="3" style="pointer-events:none">${n}</text>` : '') + '</g>';
  }));
  GB.SECTORS.forEach((sec, i) => { const [x, y] = bbPos(i, 2, 0); h += `<text x="${x}" y="${y - 52}" text-anchor="middle" font-size="44" font-weight="bold" fill="#fff" stroke="#000" stroke-width="2" style="pointer-events:none">${GB.SECTOR_NAME[sec]}</text>`; });
  h += `<g transform="translate(${BCX},${BCY})"><rect x="-26" y="-40" width="52" height="76" rx="6" fill="#6b6b5b" stroke="#111" stroke-width="3"/><circle r="19" fill="#4a4a3a" stroke="#111" stroke-width="3"/></g>`;
  const left = ADVN - advSum();
  inlineBox(`<h2>${L('前進射撃のマーカー', 'Advancing fire markers')}</h2>
  <p>${L('盤の丸を押すと、そこにマーカーを1個置きます（同じ丸に重ねて置けます）。右クリックで1個減らします。灰色の丸には置けません。内側から近・中・遠です。', 'Click a circle to place one marker there (you can stack them). Right-click to remove one. Gray circles cannot take markers. From the inside out: close, medium, long.')}</p>
  <p>${L(`<b>残り ${left} 個</b>（全部で ${ADVN} 個）。前進射撃は榴弾を1D6−1発、機銃弾を1D6−1箱使います。`, `<b>${left} left</b> (${ADVN} in all). Advancing fire uses 1D6−1 HE rounds and 1D6−1 MG boxes.`)}</p>
  <div class="mini"><svg viewBox="0 0 ${BW} ${BH}" style="width:min(480px,90vw)">${h}</svg></div>
  <p><button onclick="advUndo()">${L('1個戻す', 'Undo one')}</button> <button onclick="advClear()">${L('全部やり直す', 'Start over')}</button></p>
  <p><button class="go" onclick="advGo()">${L('進入する', 'Enter')}</button> <button onclick="closeOver()">${L('戻る', 'Back')}</button></p>`);
}
function advGo() { const [s, noTime] = ADVARG; const z = Object.assign({}, ADVZ); closeOver(); play(() => E.opEnter(s, true, z, noTime), afterAct); }
// 4.25 朝の弾薬の積み方
function loadBox() {
  const g = E.G, d = g.day, cap = E.capacity(), sp = d.special;
  const spN = Math.min(cap, sp.HVAP + sp.HEAT + sp.HCBI);
  const specials = E.AMMO.filter(k => k !== 'HE' && k !== 'AP' && sp[k] > 0);
  inlineBox(`<h2>${L('弾薬を積む', 'Load ammunition')}</h2>
  <p>${L(`主砲弾は ${cap}発${g.aamg ? '（対空機銃の分 2発少ない）' : ''}。今日手に入った特殊弾: ${specials.length ? specials.map(k => `${AW[k]} ${sp[k]}発`).join('、') : 'なし'}。残りを徹甲弾と榴弾に分けます。`, `${cap} main gun rounds${g.aamg ? ' (2 fewer for the AA MG)' : ''}. Special ammo today: ${specials.length ? specials.map(k => `${AW[k]} ${sp[k]}`).join(', ') : 'none'}. Split the rest between AP and HE.`)}</p>
  <div class="grid"><label>${L('徹甲弾', 'AP')} <input id="lA" type="number" min="0" max="${cap - spN}" value="${d.ammo.AP}" oninput="loadCalc()" style="width:4em"></label><span id="lH"></span></div>
  <h3>${L('即応弾架（最大8発）', 'Ready rack (up to 8)')}</h3><div class="grid">${E.AMMO.filter(k => k === 'HE' || k === 'AP' || sp[k] > 0).map(k => `<label>${AW[k]} <input class="lR" data-k="${k}" type="number" min="0" max="8" value="${d.rack[k] || 0}" style="width:3.5em"></label>`).join('')}</div>
  <p><button class="go" onclick="loadGo()">${L('これで出撃', 'Roll out')}</button></p>`);
  loadCalc();
}
function loadCalc() { const d = E.G.day, cap = E.capacity(), sp = d.special; const spN = Math.min(cap, sp.HVAP + sp.HEAT + sp.HCBI); const ap = Math.min(cap - spN, +$('lA').value || 0); $('lH').textContent = L(`榴弾 ${cap - spN - ap}発（出撃前に ${d.heSpent}発使用済み）`, `HE ${cap - spN - ap} (${d.heSpent} used before rolling out)`); }
function loadGo() {
  const rack = {}; document.querySelectorAll('.lR').forEach(i => { rack[i.dataset.k] = +i.value || 0; });
  E.setLoad({ ap: +$('lA').value || 0, rack });
  closeOver();
}
function doOp(k) {
  const s = SEL;
  play(() => { if (k === 'check') return E.opCheck(s); if (k === 'art') return E.opArt(s); if (k === 'air') return E.opAir(s); return E.opResupply(); }, r => {
    afterAct(r);
    const g = E.G;
    if (k === 'res' || s == null || g.phase !== 'move' || !g.day || !g.day.map) return;
    const d = g.day, cur = d.map.areas[d.map.cur];
    if (d.advChoice ? d.advChoice.includes(s) : E.neighbors(cur).some(a => a.id === s)) { SEL = s; render(); }
  });
}
function doEndDay() { if (!confirm(L('今日の作戦を切り上げますか？', 'End today\'s action now?'))) return; play(() => E.debrief(), afterAct); }
function doCa() { play(() => E.caTick(), afterAct); }
function doRound() { POP = null; const o = ORD || {}; play(() => E.resolveRound(o), afterAct); }
// 20.31 乗員の技量の合計が35以上なら型を選べる
function tankChoice() {
  const g = E.G; if (E.crewSum() < 35) return '';
  const T = GB.AVAIL(g.y, g.m), ids = [...new Set(Object.values(T).flatMap(v => GB.AVAIL_NOTE[v] ? GB.AVAIL_NOTE[v].map(x => x[1]) : [v]))];
  return `<p>${L(`乗員の技量の合計が${E.crewSum()}（35以上）なので、型を選べます`, `Your crew ratings total ${E.crewSum()} (35 or more), so you may choose the model`)}: <select onchange="if(this.value){E.takeTank(this.value);refitAfter()}"><option value="">${L('型を選ぶ', 'Choose a model')}</option>${ids.map(i => `<option value="${i}">${GB.PZ[i].name}</option>`).join('')}</select></p>`;
}
function refitBox(weeks) {
  inlineBox(`<h2>${L(`再編 — ${weeks}週間`, `Refit — ${weeks} week${weeks === 1 ? '' : 's'}`)}</h2><p>${L(`大隊は後方で補充と再編に入りました。今の戦車: ${E.pz().name}。新しい戦車を申請できます（受け取るかどうかは来てから決められます）。`, `The battalion is refitting behind the lines. Current tank: ${E.pz().name}. You may request a new tank (you can decide whether to take it when it arrives).`)}</p>${tankChoice()}<p><button onclick="refitRequest()">${L('新しい戦車を申請', 'Request a new tank')}</button> <button class="go" onclick="refitKeep()">${L('今の戦車のまま', 'Keep current tank')}</button></p>`);
}
function refitRequest() {
  const id = E.requestTank();
  inlineBox(`<h2>${L('再編', 'Refit')}</h2><p>${L('回ってきた戦車', 'Tank offered')}: <b>${GB.PZ[id].name}</b>${L(`（${GB.GUN[GB.PZ[id].gun].name}）。今の戦車: ${E.pz().name}。`, ` (${GB.GUN[GB.PZ[id].gun].name}). Current tank: ${E.pz().name}.`)}</p><p><button class="go" onclick="E.takeTank('${id}');refitAfter()">${L('受け取る', 'Take it')}</button> <button onclick="refitKeep()">${L('今の戦車のまま', 'Keep current tank')}</button></p>`);
}
// 20.3 今の戦車のままでも、シュルツェンと対空機銃は振り直せる
function refitKeep() { E.rollFittings(); refitAfter(); }
function refitAfter() {
  const g = E.G;
  const msg = [];
  if (g.schurzen.T) msg.push(L(`シュルツェン（${g.schurzen.H ? '車体と砲塔' : '砲塔'}）が付いた。`, `Schürzen fitted (${g.schurzen.H ? 'hull and turret' : 'turret'}). `));
  if (g.aamgAvail) { inlineBox(`<h2>${L('再編', 'Refit')}</h2><p>${msg.join('')}${L('対空機銃（MG34）を付けられます。付けると主砲弾が2発減ります。', 'You can mount an AA machine gun (MG34). It costs 2 main gun rounds.')}</p><p><button class="go" onclick="E.G.aamg=true;closeOver();save()">${L('付ける', 'Mount it')}</button> <button onclick="E.G.aamg=false;closeOver();save()">${L('付けない', 'No thanks')}</button></p>`); return; }
  if (msg.length) showLine(msg.join(''));
  closeOver(); save();
}
function closeOver() { const lb = $('lb'); if (lb) lb.remove(); $('over').style.display = 'none'; render(); }
// ===== レポート（戦闘報告用紙の形）=====
var REPORTS = [];
const REPORT_SKIP = /物陰に隠れ|戦場から退いた|押し出された|かすめた|slipped out of sight|left the battlefield|pushed out of|grazes a friendly|whistles overhead/;
function reportHtml(R) {
  const count = (o, keys) => keys.reduce((n, k) => n + (o[k] || 0), 0);
  const all = Object.keys(GB.UNIT);
  const g = vp => all.filter(k => GB.UNIT[k].vp === vp && !['LW', 'MG', 'TRUCK', 'Recon'].includes(k) && !k.startsWith('ATG'));
  const rows = [[L('歩兵、機関銃、肉薄攻撃、トラック', 'Infantry, MG, close assault, truck'), 1, ['LW', 'MG', 'TRUCK', 'CLOSE']], [L('偵察車', 'Recon car'), 2, ['Recon']], [L('対戦車砲', 'AT gun'), 4, all.filter(k => k.startsWith('ATG'))], [L('JS戦車', 'JS tanks'), 13, g(13)], [L('KV-85、JSU、SU-100', 'KV-85, JSU, SU-100'), 11, g(11)], [L('KV、シャーマン76、ウルヴァリン、SU-122、SU-152', 'KV, Sherman 76, Wolverine, SU-122, SU-152'), 9, g(9)], [L('T-34/85、シャーマン75、チャーチル、SU-85', 'T-34/85, Sherman 75, Churchill, SU-85'), 7, g(7)], [L('マチルダ、T-34、リー、SU-76、バレンタイン', 'Matilda, T-34, Lee, SU-76, Valentine'), 6, g(6)], [L('そのほかの戦車・自走砲', 'Other tanks and SPGs'), 4, g(4)]];
  let cells = '';
  for (let h = 5; h < 20; h++) { cells += `<tr><th>${String(h).padStart(2, '0')}00</th>`; for (let q = 0; q < 4; q++) { const m = h * 60 + q * 15; const off = m < R.rise || m >= R.set; const pre = !off && m < R.start; const used = !off && m >= R.start && m < R.end; cells += `<td class="${off ? 'off' : pre ? 'pre' : used ? 'used' : ''}"></td>`; } cells += `</tr>`; }
  const log = R.log.filter(x => !REPORT_SKIP.test(x.t)).map(x => `<div class="${x.c || ''}">${esc(x.t)}</div>`).join('');
  return `<section class="aar"><h1>After Action Report</h1>
  <table class="top"><tr><td><b>${L('日付', 'Date')}</b> ${esc(R.date)}<br><b>${L('戦車の名前', 'Tank name')}</b> ${esc(R.tankName)}<br><b>${L('戦車の型', 'Tank model')}</b> ${esc(R.model)}<br><b>${L('シナリオ', 'Scenario')}</b> ${L({ A: '進撃', B: '会戦', C: '反撃' }[R.sc], { A: 'Advance', B: 'Battle', C: 'Counterattack' }[R.sc])} / ${L('予想される抵抗', 'Expected resistance')} ${R.res}<br><b>${L('移動盤', 'Movement board')}</b> ${R.board}<br><b>${L('天候', 'Weather')}</b> ${esc(R.weather)}<br><b>${L('対空機銃', 'AA MG')}</b> ${R.aamg ? L('あり', 'yes') : L('なし', 'no')} <b>${L('シュルツェン', 'Schürzen')}</b> ${L('砲塔', 'turret ')}${R.schurzen.T ? L('あり', 'yes') : L('なし', 'no')}${L('・車体', ', hull ')}${R.schurzen.H ? L('あり', 'yes') : L('なし', 'no')}</td>
  <td><table class="grid"><tr><th>${L('乗員', 'Crew')}</th><th>${L('名前', 'Name')}</th><th>${L('技量', 'Rating')}</th><th></th></tr>${R.crew.map(m => `<tr><td>${POSN[m.pos]}${m.pos === 'C' ? L('（' + GB.RANKS[R.rank] + '）', ' (' + GB.RANKS[R.rank] + ')') : ''}</td><td>${esc(m.name)}</td><td>${m.rating}</td><td>${m.status === 'ok' ? '' : { kia: L('戦死', 'killed'), out: L('負傷', 'wounded'), home: L('送還', 'sent home'), uncon: L('気絶', 'unconscious') }[m.status] || ''}</td></tr>`).join('')}</table></td></tr></table>
  <div class="cols"><div><h2>${L('時間', 'Time')}</h2><table class="time">${cells}</table><p class="small">${L('灰=日の出前・日没後、斜線=開始前、黒=使った時間', 'Gray = before sunrise / after sunset, hatched = before start, black = time used')}<br>${L('開始', 'Start')} ${clockStr(R.start)} / ${L('終了', 'End')} ${clockStr(R.end)}</p></div>
  <div><h2>${L('弾薬（残り）', 'Ammo (left)')}</h2><table class="grid"><tr><td>${L('機銃弾', 'MG ammo')} (30)</td><td>${R.mg}</td></tr><tr><td>MP40 (6)</td><td>${R.mp40}</td></tr><tr><td>${L('発煙手榴弾', 'Smoke grenades')} (4)</td><td>${R.grenades}</td></tr><tr><td>${L('ペリスコープ', 'Periscopes')} (4)</td><td>${R.periscopes}</td></tr>${E.AMMO.map(k => `<tr><td>${AW[k]}</td><td>${R.ammo[k] || 0}</td></tr>`).join('')}</table></div>
  <div><h2>${L('勝利点', 'Victory points')}</h2><table class="grid"><tr><th></th><th>${L('自分の戦車', 'Your tank')}</th><th>${L('味方', 'Friendly')}</th></tr>${rows.map(r => `<tr><td>${r[0]} (${r[1]})</td><td>${count(R.ko, r[2]) || ''}</td><td>${count(R.fko, r[2]) || ''}</td></tr>`).join('')}<tr><td>${L('陣地', 'Fortified')} (+2)</td><td>${R.fortT || ''}</td><td>${R.fortF || ''}</td></tr>
  <tr><td>${L('確保した区域', 'Areas taken')} (1)</td><td colspan="2">${R.areas || ''}</td></tr><tr><td>${L('確保した出口', 'Exits taken')} (10)</td><td colspan="2">${R.exits || ''}</td></tr><tr><td>${L('失った区域', 'Areas lost')} (1)</td><td colspan="2">${R.lostN || ''}</td></tr><tr><td>${L('失った出口', 'Exits lost')} (10)</td><td colspan="2">${R.lostEx || ''}</td></tr><tr><td>${L('味方戦車の損失', 'Friendly tanks lost')} (-5)</td><td colspan="2">${R.tanksLost || ''}</td></tr><tr><td>${L('歩兵分隊の損失', 'Infantry squads lost')} (-3)</td><td colspan="2">${R.squadsLost || ''}</td></tr></table>
  <h2>${L('合計', 'Total')} (×${R.mult.join(' / ×')})</h2><table class="grid"><tr><td>${L('自分の戦車', 'Your tank')}</td><td>${R.your}</td></tr><tr><td>${L('味方', 'Friendly')}</td><td>${R.fr}</td></tr><tr><td>${L('地域', 'Territory')}</td><td>${R.terr}</td></tr><tr><th>${L('合計', 'Total')}</th><th>${R.total} — ${R.win ? L('勝ち', 'win') : L('負け', 'loss')}</th></tr></table></div></div>
  <p><b>${L('一日の終わり', 'End of day')}</b>: ${clockStr(R.end)}${R.breakdown ? L(' 故障', ' breakdown') : ''}${R.koed ? L(' 撃破された', ' knocked out') : ''}${R.lead ? L(' / 先頭車', ' / lead tank') : ''} &nbsp; <b>${L('勲章', 'Decoration')}</b>: ${R.medal ? esc(GB.medalName(R.medal)) : '-'} &nbsp; ${R.promoted ? `<b>${L('昇進', 'Promoted')}</b> &nbsp; ` : ''}<b>${L('戦車の累計', 'Tank total')}</b>: ${R.totalVP}${L('点', ' VP')}</p>
  <h2>${L('戦闘ログ', 'Battle log')}</h2><div class="dlog">${log}</div></section>`;
}
const REPORT_CSS = `body{font:14px/1.5 'Helvetica Neue',Arial,'Hiragino Sans',sans-serif;color:#111;background:#fff;max-width:980px;margin:0 auto;padding:16px}h1{font-size:30px;text-align:center;margin:4px 0}h2{font-size:15px;margin:10px 0 3px;border-bottom:2px solid #111}table{border-collapse:collapse}.grid td,.grid th{border:1px solid #111;padding:2px 7px;text-align:left}.top{width:100%}.top>tbody>tr>td{vertical-align:top;padding-right:16px}.cols{display:grid;grid-template-columns:auto auto 1fr;gap:18px}.time td,.time th{border:1px solid #111;width:18px;height:15px;font-size:11px;font-weight:normal;padding:0 3px}.time .off{background:#aaa}.time .pre{background:repeating-linear-gradient(45deg,#fff,#fff 3px,#888 3px,#888 5px)}.time .used{background:#222}.small{font-size:12px;color:#444}.dlog div{margin:1px 0}.dlog .bad{color:#b00;font-weight:bold}.dlog .good{color:#070}.dlog .head{font-weight:bold;margin-top:8px;border-top:1px solid #999;padding-top:3px}.dlog .date,.dlog .evening{font-weight:bold;background:#eee;padding:2px 4px}section{page-break-after:always;margin-bottom:30px}@media(max-width:700px){.cols{grid-template-columns:1fr}}`;
function reportDocument(body) { return `<!doctype html><html lang="${LANG}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Guderian's Best Report</title><style>${REPORT_CSS}</style></head><body>${body}</body></html>`; }
function downloadHtml(name, body) { const doc = reportDocument(body); const html = typeof GameReportLimit !== 'undefined' ? GameReportLimit.html(doc, { discard: ['.dlog', '.cols'], history: ['.aar'], summary: '.aar:last-child .top' }) : doc; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); a.download = name; a.click(); }
function saveReport(i, pngButton) {
  const report = REPORTS[i]; if (!report) return;
  const name = 'guderians_best_report_' + report.date.replace(/[年月]/g, '-').replace(/ 第/, 'w').replace(/週/, '').replace(/[^\w-]+/g, '-');
  const body = reportHtml(report);
  if (pngButton && typeof ReportImage !== 'undefined') return ReportImage.download(reportDocument(body), name, pngButton);
  downloadHtml(name + '.html', body);
}
function saveLastReport(pngButton) { return saveReport(REPORTS.length - 1, pngButton); }
function saveAllReports() { if (!REPORTS.length) return alert(L('まだレポートがありません', 'No reports yet')); downloadHtml('guderians_best_campaign.html', REPORTS.map(reportHtml).join('')); }
function showReportPreview(report) {
  const overlay = $('over');
  overlay.innerHTML = `<div class="box report-preview"><p><button class="go" data-close-report>${L('閉じる', 'Close')}</button> <button data-save-game>${L('セーブファイルを保存', 'Save game file')}</button></p><iframe sandbox title="${L('戦闘報告', 'After action report')}"></iframe></div>`;
  overlay.querySelector('iframe').srcdoc = reportDocument(reportHtml(report));
  overlay.querySelector('[data-close-report]').onclick = () => { overlay.style.display = 'none'; };
  overlay.querySelector('[data-save-game]').onclick = () => exportGameFile();
  overlay.style.display = 'flex';
}
function autosaveMessage(saved) { if (saved === undefined) return ''; return `<p role="status">${saved ? L('自動保存しました。同じブラウザの開始画面で「ブラウザの自動保存から再開」を選べます。', 'Autosaved. On the start screen in this browser, choose "Resume browser autosave".') : L('自動保存できませんでした。', 'Could not autosave.')}</p>`; }
function showDebrief(r, saved) {
  keepJudge();
  const report = r.report && { ...r.report, log: ALLLOG.slice(DAYSTART) };
  if (report) REPORTS.push(report);
  const g = E.G;
  inlineBox(`<h2>${r.ko ? L('戦車を失った', 'Tank lost') : L('夕方の報告', 'Evening report')}</h2>
  <p>${L('戦車の戦果', 'Your tank')}: ${r.your} / ${L('味方', 'Friendly')}: ${r.fr} / ${L('地域', 'Territory')}: ${r.terr}</p><p><b>${L(`合計 ${r.total}点 — ${r.win ? '今日は勝った' : '今日は負けた'}`, `Total ${r.total} VP — ${r.win ? 'a win today' : 'a loss today'}`)}</b></p>
  ${r.ko ? `<p>${L('新しい戦車', 'New tank')}: ${E.pz().name}</p>` : ''}${r.promoted ? `<p style="color:var(--good)">${L('昇進した！', 'Promoted!')} ${GB.RANKS[g.rank]}</p>` : ''}${r.medal ? `<p style="color:var(--good)">🎖 ${esc(GB.medalName(r.medal))}</p>` : ''}
  ${g.medals.length ? `<p style="color:var(--mute);font-size:.9em">${L('勲章', 'Decorations')}: ${esc(g.medals.map(GB.medalName).join(L('、', ', ')))}</p>` : ''}
  ${autosaveMessage(saved)}
  <p><button class="go" onclick="closeOver()">${L('続ける', 'Go on')}</button> <button onclick="saveLastReport()">${L('レポート HTML', 'Report HTML')}</button> <button onclick="saveLastReport(this)">${L('レポート JPEG', 'Report JPEG')}</button></p>`);
  if (report) showReportPreview(report);
}
function showOver(saved) {
  const g = E.G, o = g.over; if (!o) return;
  const kills = Object.keys(g.kills).map(k => `${k === 'CLOSE' ? L('肉薄攻撃', 'Close assault') : E.unitName({ type: k })} ×${g.kills[k]}`).join(L('、', ', ')) || L('なし', 'none');
  const reports = REPORTS.length ? `<button onclick="saveLastReport()">${L('最後のレポート HTML', 'Last report HTML')}</button> <button onclick="saveAllReports()">${L('レポート一式', 'All reports')}</button> ` : '';
  inlineBox(`<h2>${L('戦いの終わり', 'The end of the war')}</h2><p>${esc(o.why)}</p><p>${L(`出撃 ${g.days}日、戦闘 ${g.battles}回、累計 ${g.totalVP}点`, `${g.days} days in action, ${g.battles} battles, ${g.totalVP} VP in total`)}</p><p>${L('撃破', 'Kills')}: ${esc(kills)}</p>${g.medals.length ? `<p>${L('勲章', 'Decorations')}: ${esc(g.medals.map(GB.medalName).join(L('、', ', ')))}</p>` : ''}
  ${autosaveMessage(saved)}
  <p>${o.canContinue ? `<button class="go" onclick="E.continueAsReplacement();closeOver();save()">${L('次の車長として続ける', 'Go on as the next commander')}</button> ` : ''}${reports}<button onclick="try{localStorage.removeItem('gb_save')}catch(e){};location.reload()">${L('最初から', 'Start over')}</button></p>`);
}
function helpBox() {
  $('over').style.display = 'flex';
  $('over').innerHTML = LANG === 'en' ? `<div class="box"><h2>How to play</h2>
  <p><b>Weeks</b>: Press "Next week" to find out whether there is fighting that week. After a battle, "Go on" decides whether there is more fighting the same week.</p>
  <p><b>Movement board</b>: Click an adjacent area, then choose Enter, Scout, Artillery or Air. The area in the red circle is today's exit. Gray is town, green is woods, areas with black squares are villages, the rest is farmland.</p>
  <p><b>Battle board</b>: Your tank is in the middle. Enemies sit in 6 sectors at 3 ranges. Click a spotted enemy and the gunner's target and ammo are set for you: AP for tanks and SPGs, HE for infantry, AT guns and trucks.</p>
  <p><b>Tank</b>: Below the board are order buttons for your 5 crewmen. Open and close hatches here too.</p>
  <p><b>Tips</b>: An unidentified enemy is treated as a strong model. Spot and identify it early and it often turns out to be weaker. Enemy tanks are tough in front and softer on the sides and rear.</p>
  <p><button class="go" onclick="closeOver()">Close</button></p></div>` : `<div class="box"><h2>遊び方</h2>
  <p><b>週</b>: 「次の週へ」を押すと、その週に戦闘があるかを決めます。戦闘のあとは「続ける」で、同じ週にまた戦闘があるかを決めます。</p>
  <p><b>移動盤</b>: 隣の区域を押して、進入・偵察・砲兵・航空支援を選びます。赤い円の区域が今日の出口です。灰色は町、緑は森、黒い四角のある所は村、ない所は農地です。</p>
  <p><b>戦闘盤</b>: 真ん中が自分の戦車です。敵は6つのセクターと3つの距離にいます。見つけた敵を押すと、砲手の目標と弾の種類が自動で入ります。戦車・自走砲には徹甲弾、歩兵・対戦車砲・トラックには榴弾です。</p>
  <p><b>戦車</b>: 盤の下に乗員5人の命令のボタンがあります。ハッチの開閉もここです。</p>
  <p><b>コツ</b>: 種類の分からない敵は強い型として扱われます。早く見つけて識別すると、弱い型だと分かることが多いです。敵戦車の正面は硬く、側面や背面は柔らかいです。</p>
  <p><button class="go" onclick="closeOver()">閉じる</button></p></div>`;
}
function render() {
  const g = E.G; if (!g) return;
  renderBar(); renderTabs(); renderLogHead();
  if (VIEW === 'battle') renderBattle(); else renderMap();
  renderTank(); renderOps();
}
startScreen();
