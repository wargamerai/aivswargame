// グデーリアンズ・ベスト — ゲームのルール（画面とは分けてある。node でも動く）
// パットンズベスト（pattonsbest/pb_engine.js）を元に、ルールと表をグデーリアンズ・ベスト v3 に置き換えたもの
'use strict';
if (typeof L === 'undefined') { var L = (j, e) => j; }
if (typeof module !== 'undefined' && typeof GB === 'undefined') { global.GB = require('./gb_tables.js'); }
// 判定の記録: JUDGE なら、すべてのダイスの判定を記録する（画面には出さない）
var JUDGE = false;
function setJudge(v) { JUDGE = !!v; }
function J(t) { if (JUDGE) say(t, 'judge'); }
const rr6 = () => 1 + Math.floor(Math.random() * 6);
let DICE = null; // テスト用: 決めた目を順に使う
const roll6 = () => (DICE && DICE.length ? DICE.shift() : rr6());
const d6 = lab => { const n = roll6(); J(`${lab || L('判定', 'Roll')}: 1D6 = ${n}`); return n; };
// 2D6。{ n: 合計, a, b } を返す
const r2 = () => { const a = roll6(), b = roll6(); return { n: a + b, a, b }; };
const d2 = lab => { const r = r2(); J(`${lab || L('判定', 'Roll')}: 2D6 = ${r.n}${L(`（${r.a}・${r.b}）`, ` (${r.a}+${r.b})`)}`); return r.n; };
const sg = n => (n >= 0 ? '+' : '') + n;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = a => a[Math.floor(Math.random() * a.length)];
const pick1 = (map, n) => map[clamp(n, 2, 12)];
const rowOf = (rows, n) => { for (const r of rows) if (n <= r[0]) return r[1]; return rows[rows.length - 1][1]; };
const POS = ['C', 'G', 'L', 'D', 'A'];
const POS_NAME = { C: () => L('車長', 'Commander'), G: () => L('砲手', 'Gunner'), L: () => L('装填手', 'Loader'), D: () => L('操縦手', 'Driver'), A: () => L('無線手', 'Radio operator') };
const INF = c => c === 'LW' || c === 'MG' || c === 'ATG';
const VEH = c => c === 'TANK' || c === 'SPG';
const CLS_WORD = { TANK: L('戦車', 'tank'), SPG: L('自走砲', 'SPG'), ATG: L('対戦車砲', 'AT gun'), LW: L('歩兵', 'infantry'), MG: L('機関銃班', 'MG team'), TRUCK: L('トラック', 'truck'), RECON: L('偵察車', 'recon car') };
const ACT_WORD = a => ({ none: L('何もしない', 'do nothing'), F: L('前へ動く', 'move forward'), B: L('後ろへ動く', 'move back'), L: L('左へ動く', 'move left'), R: L('右へ動く', 'move right'), inf: L('味方の歩兵を撃つ', 'fire at infantry'), anyx: L('味方の戦車を撃つ', 'fire at a friendly tank'), you: L('自分の戦車を撃つ', 'fire at your tank'), coll: L('自分の戦車へ小火器', 'small arms at your tank') }[a] || a);
const WOUND_WORD = k => ({ near: L('かすり傷もなし', 'near miss'), uncon: L('気絶', 'unconscious'), light: L('軽傷', 'light wound'), out1: L('軽傷（1週間療養）', 'wounded (out 1 week)'), outD: L('重傷（数週間療養）', 'badly wounded (out for weeks)'), home: L('重傷、本国送還', 'sent home'), kia: L('戦死', 'killed') }[k] || k);
const EVENT_WORD = e => ({ time: L('時間の経過(15分)', 'time passes (15 min)'), fart: L('味方の砲撃', 'friendly artillery'), eart: L('敵の砲撃', 'enemy artillery'), mine: L('地雷原', 'minefield'), close: L('肉薄攻撃', 'close assault'), har: L('妨害射撃', 'harassing fire'), fadv: L('味方の前進', 'friendly advance'), rein: L('敵の増援', 'enemy reinforcements'), eadv: L('敵の前進', 'enemy advance'), flank: L('味方の側面射撃', 'friendly flanking fire'), adv10: L('味方の前進か敵の砲撃', 'friendly advance or enemy artillery') }[e] || e);
const WHY_WORD = w => ({ art: L('味方の砲撃', 'artillery'), air: L('味方の航空攻撃', 'air strike'), adv: L('前進射撃', 'advancing fire'), friend: L('味方部隊の射撃', 'friendly forces'), flank: L('味方の側面射撃', 'flanking fire') }[w] || w);
const DRIVE_WORD = a => ({ fwd: L('前進', 'forward'), rev: L('後退', 'reverse'), fwdHD: L('前進して車体隠蔽', 'forward to hull down'), revHD: L('後退して車体隠蔽', 'reverse to hull down') }[a] || a);
const WEAPON_WORD = k => ({ bow: L('車体機銃', 'bow MG'), coax: L('同軸機銃', 'coax MG'), aa: L('対空機銃', 'AA MG'), sub: 'MP40', main: L('主砲', 'main gun') }[k] || k);
const AMMO_WORD = a => ({ HE: L('榴弾', 'HE'), AP: L('徹甲弾', 'AP'), HVAP: L('高速徹甲弾', 'HVAP'), HEAT: L('成形炸薬弾', 'HEAT'), HCBI: L('発煙弾', 'HCBI smoke') }[a] || a);
const AMMO = ['HE', 'AP', 'HVAP', 'HEAT', 'HCBI'];
const sizeOf = s => s >= 2 ? L('特大', 'very large') : s === 1 ? L('大', 'large') : s < 0 ? L('小', 'small') : L('普通', 'average');

let G = null;
let LOG = () => {};
function setLogger(f) { LOG = f; }
let SAYN = 0;
function say(text, cls) { if (cls !== 'judge') SAYN++; LOG(text, cls || ''); }
const ack = () => pick([L('了解', 'Roger'), L('分かった', 'Got it'), L('よし', 'Right'), L('続けろ', 'Carry on')]);
function stepDone(n0) { if (SAYN !== n0 && SAYN !== LASTPAUSE && G.phase === 'battle') PAUSE(ack()); }
let PAUSE = () => {};
let LASTPAUSE = -1;
function setPause(f) { PAUSE = label => { LASTPAUSE = SAYN; f(label); }; }
function stop(text, label, cls) { if (text) say(text, cls); PAUSE(label || L('続けろ', 'Go on')); }
const crewN = p => (G.crew[p] && G.crew[p].name) || '';
const alive = p => G.crew[p] && G.crew[p].status === 'ok';
const sk = p => (alive(p) ? G.crew[p].rating : 0);
const pz = () => GB.PZ[G.pz];
const gun = () => GB.GUN[pz().gun];
const ym = () => G.y * 12 + G.m;
const yrIdx = () => (G.y <= 1943 ? 0 : G.y === 1944 ? 1 : 2);
// 敵のデータ: 種類の分からない間は、仮の型として扱う（17.43）
const stat = u => GB.UNIT[u.identified === false ? u.shown : u.type] || GB.UNIT[u.cls] || {};
const unitName = u => { const t = u.type || u.shown; return !t ? CLS_WORD[u.cls] : t === 'LW' ? L('歩兵', 'Infantry') : t === 'MG' ? L('機関銃班', 'MG team') : t === 'TRUCK' ? L('トラック', 'Truck') : t === 'Recon' ? L('偵察車', 'Recon car') : t.replace(/^ATG /, L('対戦車砲 ', 'AT gun ')); };
const unitLabel = u => u.identified === false ? L('種類の分からない', 'Unidentified ') + CLS_WORD[u.cls] : unitName(u);
const sectorIdx = s => GB.SECTORS.indexOf(s);
const goneRec = (u, how) => ({ id: u.id, s: u.sector, r: u.range, spot: u.spot, name: unitLabel(u), type: u.type, shown: u.shown, cls: u.cls, identified: u.identified, how, killed: how !== 'out' });
function markGone(u, how) { const b = G.bb; if (b) b.gone = (b.gone || []).concat([goneRec(u, how)]); }
const tagOf = u => (u && u.spot !== 'spotted' ? `(?${u.id})` : '');
const rangeName = r => [L('近距離', 'close'), L('中距離', 'medium'), L('遠距離', 'long')][r];
const sectorName = s => L('セクター', 'sector ') + GB.SECTOR_NAME[s];
const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateText = () => L(`${G.y}年${G.m}月 第${G.w}週`, `${MONTH_EN[G.m - 1]} ${G.y}, week ${G.w}`);
const clock = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// ===== 乗員 =====
function newName() {
  const used = G && G.crew ? Object.values(G.crew).map(m => m.name) : [];
  const free = GB.NAMES.filter(n => !used.includes(n));
  return pick(free.length ? free : GB.NAMES);
}
// 7.1 乗員技量表
function rollSkill(lab) { const r = d2(lab || L('乗員技量表', 'Crew rating table')); return GB.SKILL[r][yrIdx()]; }
function newMan(rating) { return { name: newName(), rating, status: 'ok', kills: 0, days: 0 }; }

// ===== キャンペーン =====
// opts: { name, tank, start: [年, 月, 週], end: [年, 月, 週] }
function newCampaign(opts) {
  G = { crew: {}, y: opts.start[0], m: opts.start[1], w: opts.start[2], end: opts.end, tankName: opts.tank || 'Panzer', totalVP: 0, promoVP: 0, rank: 0, promoMonth: null, medals: [], medalWeek: null,
    days: 0, battles: 0, weeks: 0, kills: {}, wounded: [], journal: [], phase: 'week', pending: 'event', weekBattles: 0, refitWeeks: 0, lastRefit: -99, cmdOut: 0, over: null, schurzen: { H: false, T: false }, aamg: false, pz: 'IIIE' };
  // 7.1 5人分を振ってから割り当てる（腕のよい順に 車長・砲手・操縦手・装填手・無線手）
  const rolls = POS.map(() => rollSkill()).sort((a, b) => b - a);
  ['C', 'G', 'D', 'L', 'A'].forEach((p, i) => { G.crew[p] = newMan(rolls[i]); });
  if (opts.name) G.crew.C.name = opts.name;
  G.pz = rollPanzer();
  rollFittings();
  return G;
}
// 戦車入手表
function rollPanzer() {
  const T = GB.AVAIL(G.y, G.m);
  let id = pick1(T, d2(L('戦車入手表', 'Tank availability')));
  if (GB.AVAIL_NOTE[id]) id = rowOf(GB.AVAIL_NOTE[id], d6(L('戦車入手表の注', 'Tank availability note')));
  return id;
}
// シュルツェン（III号・IV号）と対空機銃
function rollFittings() {
  G.schurzen = { H: false, T: false }; G.aamg = false; G.aamgAvail = false;
  const f = pz().fam;
  const S = GB.SCHURZEN(G.y, G.m);
  if (S && (f === 'III' || f === 'IV')) { const r = d2(L('シュルツェン', 'Schürzen')); if (r >= S[0]) G.schurzen = { H: true, T: true }; else if (r === S[1]) G.schurzen = { H: false, T: true }; }
  const A = GB.AAMG(G.y, G.m);
  if (A && d2(L('対空機銃', 'AA MG')) >= A) G.aamgAvail = true;
}
function crewSum() { return POS.reduce((t, p) => t + G.crew[p].rating, 0); }
function advanceWeek() {
  G.w++; G.weeks++;
  if (G.w > 4) { G.w = 1; G.m++; if (G.m > 12) { G.m = 1; G.y++; } }
  G.weekBattles = 0;
  for (const w of G.wounded) w.weeks--;
  if (G.y * 100 + G.m * 5 + G.w > G.end[0] * 100 + G.end[1] * 5 + G.end[2]) {
    G.over = { win: true, why: L('キャンペーンの期間を戦い抜いた。生き残ったあなたの勝ちだ。', 'You fought to the end of the campaign. You survived — you win.') }; G.phase = 'over';
    return true;
  }
  return false;
}
// 週を進める（20.1）。結果: { skipped } / { refit } / { combat } / { over }
function nextWeek() {
  G.day = null; G.bb = null;
  if (G.over) return { over: true };
  if (G.pending === 'extra') {
    G.pending = 'event';
    // 20.11 追加シナリオ（1週に7回まで）
    if (G.weekBattles < 7) {
      const r = d2(L('追加シナリオ表', 'Extra scenario table'));
      if (r >= 7) { say(L(`── ${dateText()} 同じ週のうちに、また出撃命令が来た。`, `── ${dateText()} Orders again, the same week.`), 'date'); return startDay(); }
      if (r === 2 && canRefit()) { if (advanceWeek()) return { over: true }; return startRefit(); }
    }
    if (advanceWeek()) return { over: true };
    return { skipped: true, weekEnd: true };
  }
  if (G.cmdOut > 0) {
    G.cmdOut--; say(L(`── ${dateText()} 車長は療養中。`, `── ${dateText()} The commander is recovering.`), 'date');
    if (advanceWeek()) return { over: true };
    return { skipped: true };
  }
  if (G.refitWeeks > 0) {
    G.refitWeeks--; say(L(`── ${dateText()} 後方で再編中（あと${G.refitWeeks}週）。`, `── ${dateText()} Refitting behind the lines (${G.refitWeeks} more week${G.refitWeeks === 1 ? '' : 's'}).`), 'date');
    trainCrew();
    if (advanceWeek()) return { over: true };
    return { skipped: true };
  }
  const r = d2(L('キャンペーン事象', 'Campaign event'));
  const T = GB.CAMPAIGN[G.m];
  if (r <= T[0] && canRefit()) return startRefit();
  if (r <= T[1] || r <= T[0]) {
    say(`── ${dateText()} ` + pick([L('今週は戦闘がなかった。整備と手紙で週が暮れた。', 'No combat this week. Maintenance and letters home.'), L('大隊は予備に回された。乗員は久しぶりに眠った。', 'The battalion is in reserve. The crew finally sleeps.'), L('前線は別の部隊の持ち場だ。', 'Another unit holds the line this week.')]), 'date');
    if (advanceWeek()) return { over: true };
    return { skipped: true };
  }
  say(L(`── ${dateText()} 出撃命令が来た。`, `── ${dateText()} Orders to move out.`), 'date');
  return startDay();
}
// 20.11 注: 今月か先月に再編があれば、再編の結果は無視する
function canRefit() { return ym() - G.lastRefit > 1; }
function startRefit() {
  const n = Math.max(1, d6(L('再編の週数', 'Refit weeks')) - 1);
  G.refitWeeks = n; G.lastRefit = ym();
  say(L(`── ${dateText()} 大隊は再編のため後方へ下がった（${n}週間）。`, `── ${dateText()} The battalion pulls back to refit (${n} week${n === 1 ? '' : 's'}).`), 'date');
  return { refit: n, canChange: true };
}
// 再編中の訓練はルールにないので行わない（乗員の腕は戦闘の後でだけ上がる）
function trainCrew() {}
// 20.3 再編で新しい戦車を申請する
function requestTank() { const id = rollPanzer(); G.offer = id; return id; }
function takeTank(id) { G.pz = id; G.offer = null; rollFittings(); say(L(`新しい戦車を受け取った: ${pz().name}（${gun().name}）`, `New tank received: ${pz().name} (${gun().name})`), 'good'); }

// ===== 4.2 朝 =====
function rollWeather() {
  const m = G.m, col = GB.WEATHER_COL(m), r = d2(L('天候', 'Weather'));
  const row = GB.WEATHER[col].find(x => r >= x[1] && r <= x[2]);
  let w = row ? row[0] : 'clear';
  const out = { base: w, overcast: w === 'overcast' || w === 'mudover', mud: w === 'mud' || w === 'mudover', fog: w === 'fog', fall: false, ground: false, deep: false, rain: false, rainH: 0, snowDay: false };
  if (w === 'snow') {
    // 注: 3月と10月だけ雪。ほかの月は曇り
    if (col !== 2 && m !== 3 && m !== 10) { out.overcast = true; out.base = 'overcast'; return out; }
    const s = d2(L('降雪表', 'Snow table')) + (m === 12 || m <= 2 ? 1 : 0) - (m === 3 || m === 10 ? 1 : 0);
    const kind = s >= 11 ? 'fall' : s >= 9 ? 'ground' : s >= 7 ? 'groundfall' : s >= 5 ? 'deep' : 'deepfall';
    out.fall = kind.includes('fall'); out.snowDay = out.fall; out.ground = kind.startsWith('ground'); out.deep = kind.startsWith('deep');
  }
  return out;
}
const weatherText = w => { const a = []; if (w.fog) a.push(L('霧', 'fog')); if (w.fall) a.push(L('降雪', 'falling snow')); if (w.deep) a.push(L('深雪', 'deep snow')); else if (w.ground) a.push(L('積雪', 'snow on the ground')); if (w.mud) a.push(L('泥濘', 'mud')); if (w.rain) a.push(L('雨', 'rain')); if (w.overcast) a.push(L('曇り', 'overcast')); return a.join(L('・', ', ')) || L('晴れ', 'clear'); };
const capacity = () => pz().rounds - (G.aamg ? 2 : 0);
// 16.21 特殊弾の今日の数
function specialAmmo() {
  const g = pz().gun, y = G.y;
  if (g === '75S') return { HEAT: Math.max(0, d6('HEAT') - 2), HCBI: d2('HCBI'), HVAP: 0 };
  // HVAP はカードに欄のある砲（75S 以外）で使える（2026-12-06 決定）
  const n = y <= 1941 ? d2('HVAP') - 2 : y === 1942 ? d6('HVAP') : y === 1943 ? d6('HVAP') - 1 : y === 1944 ? d6('HVAP') - 2 : d6('HVAP') - 3;
  return { HEAT: 0, HCBI: 0, HVAP: Math.max(0, n) };
}
function defaultRack(ammo) {
  const r = { HE: 0, AP: 0, HVAP: 0, HEAT: 0, HCBI: 0 };
  let left = 8;
  const put = (k, n) => { const x = Math.min(n, left, ammo[k] || 0); r[k] += x; left -= x; };
  put('HVAP', 1); put('HEAT', 1); put('AP', 4); put('HE', 8); put('AP', 8);
  return r;
}
// 朝の弾薬の積み方: o = { ap, rack }
function setLoad(o) {
  const d = G.day, cap = capacity();
  const sp = d.special;
  const spN = Math.min(cap, sp.HVAP + sp.HEAT + sp.HCBI);
  const ap = clamp(o.ap || 0, 0, cap - spN);
  d.ammo = { HE: Math.max(0, cap - spN - ap - d.heSpent), AP: ap, HVAP: sp.HVAP, HEAT: sp.HEAT, HCBI: sp.HCBI };
  if (o.rack) { const r = {}; let left = 8; for (const k of AMMO) { r[k] = clamp(o.rack[k] || 0, 0, Math.min(left, d.ammo[k])); left -= r[k]; } d.rack = r; G.rackLoad = Object.assign({}, o.rack); }
  else d.rack = defaultRack(d.ammo);
  d.loaded = true;
}
function startDay() {
  G.days++; G.weekBattles++;
  const c = G;
  // 補充: 戻ってきた負傷者
  for (const p of POS) {
    const back = G.wounded.find(w => w.pos === p && w.weeks <= 0);
    if (back && (G.crew[p].temp || G.crew[p].status !== 'ok')) { G.crew[p] = back.man; G.crew[p].status = 'ok'; say(L(`${back.man.name} が病院から戻ってきた。`, `${back.man.name} is back from hospital.`), 'good'); }
    if (back) G.wounded = G.wounded.filter(x => x !== back);
  }
  for (const p of POS) if (G.crew[p].status !== 'ok' && G.crew[p].status !== 'uncon') { G.crew[p] = newMan(rollSkill(L(`${POS_NAME[p]()}の補充兵`, `${POS_NAME[p]()} replacement`))); say(L(`補充兵 ${G.crew[p].name} が${POS_NAME[p]()}として乗り込む（技量${G.crew[p].rating}）。`, `Replacement ${G.crew[p].name} climbs in as ${POS_NAME[p]().toLowerCase()} (rating ${G.crew[p].rating}).`)); }
  POS.forEach(p => { G.crew[p].status = 'ok'; G.crew[p].periscope = true; });
  // シナリオの種類と予想される抵抗
  const S = GB.SCEN(G.y, G.m), rs = d2(L('シナリオの種類', 'Scenario type'));
  const sc = rs <= S[0] ? 'C' : rs <= S[1] ? 'B' : 'A';
  const E = GB.EXPECT(G.y, G.m), re = d2(L('予想される抵抗', 'Expected resistance'));
  const res = re <= E[0] ? 'L' : re <= E[1] ? 'M' : 'H';
  const w = rollWeather();
  const [rise, set] = GB.SUN[G.m];
  const el = d6(L('経過時間', 'Time elapsed'));
  const special = specialAmmo();
  const cap = capacity();
  G.day = {
    sc, res, w, set, rise, start: rise + el * 60, time: rise + el * 60, freeCheck: true, special, heSpent: el * 2, ammo: null, rack: null,
    mg: Math.max(0, 30 - el), mp40: 6, grenades: 4, periscopes: 4, sd: pz().sd ? 6 : 0, nvtw: pz().nvtw ? 4 : 0,
    areas: 0, exits: 0, lostN: 0, lostEx: 0, fko: {}, fortT: 0, fortF: 0, vpTank: 0, vpFriend: 0, vpArea: 0, vpLost: 0, tanksLost: 0, squadsLost: 0, ko: {},
    broken: { main: false, coax: false, bow: false, aa: false, sight: false }, jam: { main: false, coax: false, bow: false, aa: false },
    woundsToday: false, cmdExposedColl: false, lead: false, wasLead: false, status: 'ok', map: null, medalBonus: 0, board: null, disabled: false,
  };
  // 既定の積み方: AP 半分
  const spN = Math.min(cap, special.HVAP + special.HEAT + special.HCBI);
  const ap = Math.floor((cap - spN) / 2);
  setLoad({ ap, rack: G.rackLoad });
  G.day.loaded = false;
  say(L(`${{ A: '進撃', B: '会戦', C: '反撃阻止' }[sc]}シナリオ。予想される抵抗: ${{ L: '軽', M: '中', H: '重' }[res]}。天候: ${weatherText(w)}。`, `${{ A: 'Advance', B: 'Battle', C: 'Counterattack' }[sc]} scenario. Expected resistance: ${{ L: 'light', M: 'medium', H: 'heavy' }[res]}. Weather: ${weatherText(w)}.`), 'head');
  say(pick([L(`${G.crew.D.name}「エンジン快調です」`, `${G.crew.D.name}: "Engine sounds good."`), L(`${G.crew.L.name}が砲弾を数えながら口笛を吹く。`, `${G.crew.L.name} whistles while counting rounds.`), L(`${G.crew.G.name}は照準器のレンズを丁寧に拭いた。`, `${G.crew.G.name} carefully wipes the gunsight lens.`), L('地平線の向こうで砲声が始まった。', 'Guns open up beyond the horizon.')]));
  say(L(`日の出から${el}時間が経過（榴弾${el * 2}発、機銃弾${el}箱を使用済み）。出撃 ${clock(G.day.time)}、日没 ${clock(set)}。`, `${el} hour${el === 1 ? '' : 's'} since sunrise (${el * 2} HE and ${el} MG box${el === 1 ? '' : 'es'} used). Roll out ${clock(G.day.time)}, sunset ${clock(set)}.`));
  G.phase = sc === 'C' ? 'ca' : 'move';
  newBoard();
  G.bb = freshBoard();
  return { combat: true };
}
// 移動盤の表
function newBoard() {
  const T = GB.BOARD_T(G.y), r = d2(L('移動盤', 'Movement board'));
  const b = r <= T[0] ? 'D' : r <= T[1] ? 'B' : r <= T[2] ? 'A' : 'C';
  G.day.board = b;
  G.day.map = makeMap(b);
  say(L(`移動盤 ${b}（${{ A: '村と農地', B: '開けた農地', C: '町', D: '森' }[b]}）。`, `Movement board ${b} (${{ A: 'villages and farmland', B: 'open farmland', C: 'town', D: 'forest' }[b]}).`));
  placeStart();
}
function makeMap(b) {
  const B = GB.BOARDS[b];
  const areas = B.areas.map((a, id) => ({ id, x: a[0], y: a[1], t: a[2], edge: a[3], res: null, us: false, art: 0, air: 0, left: [] }));
  const adj = areas.map(() => []), roads = {};
  for (const [a, c, r] of B.adj) { adj[a].push(c); adj[c].push(a); if (r) roads[roadKey(a, c)] = 1; }
  return { board: b, areas, adj, roads, ring: B.ring, start: null, exit: null, cur: null, prev: null };
}
const roadKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
function neighbors(a) { const m = G.day.map; return m.adj[a.id].map(i => m.areas[i]); }
function placeStart() {
  const m = G.day.map;
  const r = d2(L('開始区域', 'Start area'));
  const e = r <= 3 ? 2 : r >= 11 ? 11 : r;
  const st = m.areas.find(a => a.edge === e);
  m.start = st.id; m.cur = st.id; m.prev = null; st.us = true;
  // 4.52 出口表
  const k = GB.EXIT[d6(L('出口区域', 'Exit area'))], i = m.ring.indexOf(st.id), n = m.ring.length;
  m.exit = m.ring[((i + k) % n + n) % n];
  if (G.day.sc === 'C') say(L(`任務: 盤の${edgeName(st)}の陣地で敵の反撃を待ち受けろ。`, `Mission: hold the position at ${edgeName(st)} on the board and wait for the enemy counterattack.`));
  else say(L(`任務: 盤の${edgeName(st)}から${edgeName(m.areas[m.exit])}まで進め。`, `Mission: advance across the board from ${edgeName(st)} to ${edgeName(m.areas[m.exit])}.`));
  m.exitWord = edgeName(m.areas[m.exit]);
}
const edgeName = a => a.edge ? L(`${a.edge === 2 ? '2,3' : a.edge === 11 ? '11,12' : a.edge}番`, `edge ${a.edge === 2 ? '2,3' : a.edge === 11 ? '11,12' : a.edge}`) : L('縁の区域', 'an edge area');
const areaName = a => ({ V: L('村', 'village'), R: L('農地', 'farmland'), U: L('町', 'town'), F: L('森', 'woods') }[a.t]);
// 抵抗表
function rollResistance(a) {
  const r = d2(L(`区域の抵抗（予想${G.day.res}）`, `Area resistance (expected ${G.day.res})`));
  return rowOf(GB.RESIST[G.day.res], r);
}
const spend = m => { const d = G.day, h0 = Math.floor(d.time / 60); d.time += m; for (let h = h0 + 1; h <= Math.floor(d.time / 60); h++) weatherHour(); };
// 天候の効果: 曇りは毎時、雨は2時間で泥濘。降雪は毎時に止む・また降る
function weatherHour() {
  const w = G.day.w;
  if (w.overcast) {
    const r = d6(L('雨の判定', 'Rain check'));
    if (w.rain) { w.rainH++; if (r === 6) { w.rain = false; say(L('雨が止んだ。', 'The rain stops.')); } }
    else if (r === 6) { w.rain = true; say(L('雨が降り出した。', 'It starts to rain.')); }
    if (w.rainH >= 2 && !w.mud) { w.mud = true; say(L('雨で地面がぬかるんできた。', 'The rain is turning the ground to mud.'), 'warn'); }
  }
  if (w.snowDay) {
    const r = d6(L('雪の判定', 'Snow check'));
    if (w.fall && r === 6) { w.fall = false; say(L('雪が止んだ。', 'The snow stops.')); }
    else if (!w.fall && r === 6) { w.fall = true; say(L('また雪が降り出した。', 'It starts snowing again.')); }
  }
}
const dayDone = () => G.day.time >= G.day.set;
function dayEndCheck() { if (dayDone()) { say(L('日が暮れた。', 'Night falls.')); return debrief(); } return null; }
// 時間表
function opCheck(id) {
  const d = G.day, a = d.map.areas[id];
  if (!a || a.us || a.res) return null;
  if (d.freeCheck) d.freeCheck = false; else spend(15);
  a.res = rollResistance(a);
  say(L(`斥候の報告: 前方の区域の抵抗は${{ L: '軽', M: '中', H: '重' }[a.res]}。`, `Scout report: resistance in the area ahead is ${{ L: 'light', M: 'medium', H: 'heavy' }[a.res]}.`));
  return dayEndCheck();
}
function opArt(id) {
  spend(15); const a = G.day.map.areas[id], w = crewN('A');
  if (d6(L('砲兵(3-6で来る)', 'Artillery (comes on 3-6)')) >= 3) { a.art++; stop(L(`${w}「隊長、砲兵が了解しました。その区域に入ったら撃ってくれます！」`, `${w}: "Sir, artillery confirms. They'll fire when we enter that area!"`), L('よし', 'Good'), 'good'); }
  else stop(L(`${w}「隊長、砲兵は他の任務で手が回らないそうです」`, `${w}: "Sir, artillery is tied up with other missions."`), L('仕方ない', 'Oh well'));
  return dayEndCheck();
}
function opAir(id) {
  const w0 = G.day.w, w = crewN('A');
  if (w0.overcast || w0.fog || w0.fall) { stop(L(`${w}「隊長、この天気では飛行機は飛べないそうです」`, `${w}: "Sir, planes can't fly in this weather."`), L('そうか', 'I see')); return null; }
  spend(30); const a = G.day.map.areas[id];
  const need = G.y <= 1942 ? 3 : G.y === 1943 ? 4 : G.y === 1944 ? 5 : 6;
  if (d6(L(`航空攻撃(${need}-6で来る)`, `Air strike (comes on ${need}-6)`)) >= need) { a.air++; stop(L(`${w}「隊長、シュトゥーカが来てくれます！」`, `${w}: "Sir, the Stukas are coming!"`), L('よし', 'Good'), 'good'); }
  else stop(L(`${w}「だめです、隊長。飛行機は他へ回されています」`, `${w}: "No luck, sir. The planes are needed elsewhere."`), L('仕方ない', 'Oh well'));
  return dayEndCheck();
}
function opResupply() {
  spend(60);
  const need = G.y <= 1941 ? 3 : G.y <= 1943 ? 4 : 5;
  if (d6(L(`補給(${need}-6で届く)`, `Resupply (arrives on ${need}-6)`)) >= need) {
    const d = G.day, cap = capacity();
    const sum = AMMO.reduce((t, k) => t + d.ammo[k], 0), n = Math.max(0, cap - sum);
    const he = Math.ceil(n / 2); d.ammo.HE += he; d.ammo.AP += n - he; d.ammo.HCBI = Math.max(d.ammo.HCBI, d.special.HCBI);
    d.mg = 30; if (pz().sd) d.sd = 6;
    restockRack();
    say(L(`補給が届いた。主砲弾${n}発と機銃弾を積み込む。`, `Resupply arrives. ${n} main gun rounds and MG ammo loaded.`), 'good');
  } else say(L('補給車は来なかった。', 'The supply truck never came.'));
  return dayEndCheck();
}
function enterTime(a, b) {
  const d = G.day, road = d.map.roads[roadKey(a.id, b.id)], w = d.w;
  let t;
  if (road) t = (d.board === 'A' && G.y >= 1945) || (d.board === 'C' && G.y >= 1944) ? 15 : 30;
  else t = b.t === 'F' ? 60 : 45;
  return t + (w.mud || w.fog || w.rain || w.ground || w.deep ? 15 : 0);
}
// 21.0 故障（1944・45年、反撃では振らない）
function breakdown() {
  if (G.y < 1944 || G.day.sc === 'C') return false;
  const r = d2(L('故障の判定', 'Breakdown check'));
  return r <= pz().brk;
}
function opEnter(id, adv, zones, noTime) {
  const d = G.day, m = d.map, cur = m.areas[m.cur], a = m.areas[id];
  if (!noTime && breakdown()) {
    say(L(`${crewN('D')}「隊長、変速機がいかれました！ 動きません！」 戦車は故障した。今日の作戦はここで終わる。`, `${crewN('D')}: "Sir, the transmission's gone! We can't move!" The tank has broken down. Today's action ends here.`), 'bad');
    d.status = 'breakdown';
    return debrief();
  }
  stop(pick([L(`「${crewN('D')}、前進。あの${areaName(a)}へ入るぞ」`, `"${crewN('D')}, advance. Into that ${areaName(a)}."`), L(`大隊が${areaName(a)}へ動き出す。全員が息をひそめた。`, `The battalion moves toward the ${areaName(a)}. Everyone holds their breath.`), L('「目を離すな。あそこに何かいる気がする」', '"Keep your eyes open. Something\'s out there."')]), L('進め', 'Advance'));
  if (!noTime) spend(enterTime(cur, a));
  if (noTime && d.advFrom != null) m.cur = d.advFrom;
  d.advChoice = null; d.advFrom = null;
  m.prev = m.cur; m.cur = id;
  d.freeCheck = true;
  if (adv) {
    const he = Math.max(0, d6(L('前進射撃の榴弾', 'Advancing fire HE')) - 1), mg = Math.max(0, d6(L('前進射撃の機銃弾', 'Advancing fire MG')) - 1);
    d.ammo.HE = Math.max(0, d.ammo.HE - he); d.mg = Math.max(0, d.mg - mg);
    if (G.bb) G.bb.load = d.ammo.HE > 0 ? 'HE' : G.bb.load;
    say(L(`前進射撃。榴弾${he}発と機銃弾${mg}箱を撃ち込みながら進む。`, `Advancing fire: moving in while firing ${he} HE and ${mg} MG box${mg === 1 ? '' : 'es'}.`));
  }
  if (a.us) { say(L('味方の支配区域を通過。', 'Passing through a friendly area.')); return dayEndCheck(); }
  if (!a.res) a.res = rollResistance(a);
  const mod = a.t === 'U' ? 1 : a.t === 'R' ? -1 : 0, need = GB.COMBAT_NEED[a.res];
  const raw = d2(L(`戦闘の判定（抵抗${a.res}は${need}以上、${sg(mod)}）`, `Combat check (resistance ${a.res}: ${need}+, ${sg(mod)})`));
  if (raw + mod >= need || a.left.length) { spend(15); return startBattle(a, adv ? (zones || autoZones()) : null); }
  say(pick([L('敵は引き上げた後だった。', 'The enemy has already pulled out.'), L('抵抗なし。空の塹壕だけが残っていた。', 'No resistance. Only empty trenches.'), L('村人が遠巻きにこちらを見ている。敵の姿はない。', 'Villagers watch from a distance. No sign of the enemy.')]));
  return capture(a);
}
// 前進射撃のマーカーの数: 味方の戦車の損失3両ごとに1個減る（切り上げ）
function advMarkers() { return Math.max(0, 6 - Math.ceil((G.day.tanksLost || 0) / 3)); }
function autoZones() { const z = {}, n = advMarkers(), k = ['45:0', '68:0', '910:0', '45:1', '68:1', '910:1']; for (let i = 0; i < n; i++) z[k[i]] = (z[k[i]] || 0) + 1; return z; }
function capture(a) {
  const d = G.day, m = d.map;
  a.us = true;
  if (a.id === m.exit) {
    d.vpArea += 10; d.exits++;
    say(L('出口の区域を確保した！ 勝利点+10。新たな任務が来た。', 'Exit area taken! +10 VP. New orders arrive.'), 'good');
    const r = dayEndCheck(); if (r) return r;
    newBoard();
    return null;
  }
  d.vpArea += 1; d.areas++; say(L('この区域を確保。勝利点+1。', 'Area taken. +1 VP.'));
  return dayEndCheck();
}

// ===== 戦闘盤 =====
function freshBoard() {
  const d = G.day;
  const b = { units: [], smoke: {}, us: { 212: true, 3: true, 11: true }, facing: 0, turret: 0, moving: false, hull: false, thrown: false, bogged: false, assist: false, acq: null, advFire: {}, advMG: {}, round: 0, smokeOnTank: 0, enemyAcq: {}, firstShotAt: null, seq: 0, same: {} };
  b.load = d.ammo && d.ammo.HE > 0 ? 'HE' : 'AP'; b.reload = b.load; b.useRack = false;
  b.hatch = { C: true, G: false, L: false, D: true, A: true };
  return b;
}
// 4.41 配置表
function deploy(b) {
  const d = G.day;
  if (d.sc === 'C') { b.hull = true; b.moving = false; return; }
  const raw = d2(L('配置表', 'Deployment table')), r = raw + (d.sc === 'A' ? -2 : 0) + (G.y >= 1945 ? 2 : 0);
  b.hull = r >= 10; b.moving = r <= 6;
  d.lead = false;
  if (!b.hull && d2(L('先頭車の判定(9)', 'Lead tank check (9)')) === 9) { d.lead = true; d.wasLead = true; }
  J(L(`配置: ${b.hull ? '車体隠蔽' : b.moving ? '移動中' : '停止'}${d.lead ? '、先頭車' : ''}`, `Deployment: ${b.hull ? 'hull down' : b.moving ? 'moving' : 'stopped'}${d.lead ? ', lead tank' : ''}`));
}
function activate() {
  const sc = G.day.sc, T = GB.ACT[GB.actKey(G.y)][sc];
  const k = pick1(T, d2(L('出現表', 'Activation table')));
  J(L(`現れる敵: ${CLS_WORD[k]}`, `Enemy appears: ${CLS_WORD[k]}`));
  return k;
}
// 識別表
function identifyType(u) {
  const b = G.bb;
  if (!['TANK', 'SPG', 'ATG'].includes(u.cls)) return u.cls === 'RECON' ? 'Recon' : u.cls;
  // 同じ戦闘の戦車・自走砲・対戦車砲は、それぞれ同じ型（ルール変更 v2b-2）
  if (b.same[u.cls]) return b.same[u.cls];
  const t0 = G.y * 100 + G.m;
  const tb = GB.IDENT.find(t => t0 >= t.from[0] * 100 + t.from[1] && t0 <= t.to[0] * 100 + t.to[1]) || GB.IDENT[GB.IDENT.length - 1];
  const col = { TANK: 0, SPG: 1, ATG: 2 }[u.cls];
  let t = tb.rows[d2(L('識別表', 'Identification table'))][col];
  if (col === 2) t = 'ATG ' + t;
  else if (t.startsWith('#')) {
    const k = t.slice(1);
    if (k === 'JS3') t = G.m <= 3 ? 'JS-2' : rowOf(GB.NOTE_LATE.JS3, d6(L('識別表の注', 'Identification note')));
    else if (k === 'AMER45') t = rowOf(G.m <= 3 ? GB.NOTE_LATE.AMER45a : GB.NOTE_LATE.AMER45b, d6(L('識別表の注', 'Identification note')));
    else if (GB.NOTE_MONTH[k]) t = GB.NOTE_MONTH[k](G.m);
    else t = rowOf(GB.NOTE[k], d6(L('識別表の注', 'Identification note')));
  }
  b.same[u.cls] = t;
  return t;
}
function placeUnit(k, areaT) {
  const b = G.bb;
  let s = GB.sectorOf(d2(L('敵のセクター', 'Enemy sector')));
  if (b.us[s]) { const p = GB.PAIR[s]; if (b.us[p]) return null; s = p; }
  const RT = GB.RANGE_T[k === 'LW' || k === 'MG' ? k : 'other'];
  const range = rowOf(RT, d2(L('敵の距離', 'Enemy range')));
  const U = GB.UNIDENT(G.y, G.m);
  const u = { id: ++b.seq, cls: k, type: null, shown: null, identified: true, sector: s, range, facing: 0, terr: 'open', moving: false, spot: 'none', firedLast: false, disabled: false };
  if (['TANK', 'SPG', 'ATG'].includes(k)) { u.identified = false; u.shown = U[k]; }
  else u.type = k === 'RECON' ? 'Recon' : k;
  setFacingTerrain(u, areaT);
  b.units.push(u);
  return u;
}
function setFacingTerrain(u, areaT) {
  const k = u.cls, t = areaT || G.bb.area || 'R', ca = G.day.sc === 'C' ? 2 : 0;
  u.moving = false;
  if (!INF(k)) { u.facing = rowOf(GB.FACING_T[k === 'SPG' ? 'SPG' : 'TANK'], d2(L('敵の向き', 'Enemy facing'))); }
  const r = clamp(d2(L('敵の地形', 'Enemy terrain')) + ca, 2, 12);
  if (INF(k)) { let x = rowOf(GB.TERR_INF[t], r); if (x === 'moving') { if (k === 'LW') { x = 'open'; u.moving = true; } else x = 'open'; } u.terr = x; }
  else { const x = rowOf(GB.TERR_VEH[t], r); if (x === 'moving') { u.terr = 'open'; u.moving = true; } else u.terr = x; }
}
function startBattle(area, advZones) {
  const d = G.day, prev = G.bb;
  const b = G.bb = freshBoard();
  if (prev) { b.load = prev.load; b.reload = prev.reload; b.hatch = prev.hatch; b.facing = prev.facing; b.turret = prev.turret; }
  deploy(b);
  b.area = area.t; b.areaId = area.id; b.ended = false;
  G.phase = 'battle'; G.battles++;
  const n = GB.ENEMY_N[area.res || 'M'];
  say(d.sc === 'C' ? L(`敵の反撃だ！ ${areaName(area)}で戦闘開始。`, `Enemy counterattack! Battle in the ${areaName(area)}.`) : L(`敵だ！ ${areaName(area)}で戦闘開始。`, `Enemy! Battle in the ${areaName(area)}.`), 'head');
  for (let i = 0; i < n; i++) placeUnit(activate(), area.t);
  area.left.forEach(u => { u.spot = 'none'; u.id = ++b.seq; b.units.push(u); }); area.left = [];
  if (b.units.length) {
    const cn = G.crew.C.name;
    const lines = [[L(`${crewN('A')}「敵です、${cn}隊長！」`, `${crewN('A')}: "Enemy, Commander ${cn}!"`), L('確認した', 'Confirmed')], [L(`${crewN('D')}「前方に敵、隊長！」`, `${crewN('D')}: "Enemy ahead, sir!"`), L('見えている', 'I see them')], [L(`${crewN('G')}「${cn}隊長、敵がいます！」`, `${crewN('G')}: "Commander ${cn}, enemy contact!"`), L('落ち着いていけ', 'Stay calm')]];
    const [t, btn] = pick(lines); stop(t, btn);
  }
  for (let i = 0; i < area.art; i++) friendlyAll(0, 'art', L('支援砲撃が着弾した。', 'Supporting artillery lands.'));
  for (let i = 0; i < area.air; i++) friendlyAll(0, 'air', L('シュトゥーカが急降下に入った。', 'Stukas begin their dive.'));
  area.art = 0; area.air = 0;
  if (advZones && d.sc !== 'C') advancingFire(advZones);
  // 4.65 待ち伏せ: 2-8（降雪・雨・霧は -1）
  const w = d.w, amb = d2(L('待ち伏せ(2-8)', 'Ambush (2-8)')) - (w.rain || w.fall || w.fog ? 1 : 0);
  b.units.forEach(u => { u._from = { s: u.sector, r: u.range }; });
  if (amb <= 8 && b.units.length) {
    if (d.sc === 'C') { say(L('敵はこちらに気づいていない。待ち伏せだ！ 先に撃てるぞ。', 'The enemy has not seen us. Ambush! We fire first.'), 'good'); b.freeRound = true; }
    else {
      stop(pick([L('閃光！ 敵に先に撃たれた！ 待ち伏せだ！', 'A flash! They fired first! Ambush!'), L(`${crewN('A')}「待ち伏せだ！」`, `${crewN('A')}: "Ambush!"`)]), L('伏せろ！', 'Get down!'), 'bad');
      enemyPhase(true);
      if (!G.bb.ended && G.phase === 'battle') randomEvent();
    }
  }
  if (G.phase !== 'battle') return afterBattle();
  return checkBattleEnd() || beginRound();
}
// 前進射撃: マーカー1個ごとに、そのゾーンの敵へ味方の行動表で撃つ（前進射撃の修正つき）
function advancingFire(zones) {
  const b = G.bb; let k = 0;
  for (const key of Object.keys(zones)) {
    const n = zones[key]; if (!n) continue;
    b.advFire[key] = true;
    const [sec, r] = key.split(':');
    for (let i = 0; i < n; i++) for (const u of b.units.filter(x => x.sector === sec && x.range === +r)) {
      if (friendlyRoll(u, 0, 'adv')) { killByFriend(u); k++; }
    }
  }
  if (k) say(L(`前進射撃で敵${k}隊を倒した。`, `Advancing fire knocked out ${k} enem${k === 1 ? 'y' : 'ies'}.`), 'good');
}
function killByFriend(u) {
  const b = G.bb, d = G.day;
  markGone(u, 'ko');
  const t = u.type || u.shown; d.vpFriend += vpOf(u); d.fko[t] = (d.fko[t] || 0) + 1; if (u.terr === 'fort') d.fortF++;
  b.units = b.units.filter(x => x !== u);
  if (b.acq && b.acq.id === u.id) b.acq = null;
}
// ===== 味方の行動 =====
function friendlyRoll(u, mod, why) {
  const d = G.day, b = G.bb, s = stat(u);
  const g = GB.FRIENDLY_GROUP[s.fa || u.cls] || GB.FRIENDLY_GROUP.G7;
  const R = r2(), raw = R.n;
  if (g[0] && raw >= g[0] && raw <= g[1]) addSmoke(u.sector, u.range, 2);
  const veh = VEH(u.cls);
  const need = g[2] + (veh && G.y <= 1942 ? 1 : 0);
  let m = mod;
  const nUs = Object.keys(b.us).filter(k => b.us[k]).length;
  if (nUs >= 4) m += 2; else if (nUs >= 2) m += 1;
  if (why === 'flank') m += 2;
  if (why === 'air' && (veh || u.cls === 'RECON')) m += 1;
  if (why === 'art' && INF(u.cls) && u.terr === 'woods') m += 1;
  if (u.cls === 'LW' || u.cls === 'MG') m -= Math.floor(d.squadsLost / 6);
  if (veh || u.cls === 'RECON') m -= Math.floor(d.tanksLost / 3);
  const sm = smokeBetween(u); if (sm) m -= 1 + sm;
  if (d.w.fog || d.w.fall) m -= 2;
  if ((why === 'adv' || why === 'art') && (veh || u.cls === 'RECON')) m -= 2;
  const ok = (R.a === 6 && R.b === 6) || raw + m >= need;
  J(L(`${WHY_WORD(why)}が${unitLabel(u)}を倒せるか: 2D6 = ${raw} ${sg(m)} = ${raw + m}、${need}以上 → ${ok ? '撃破' : 'なし'}`, `${WHY_WORD(why)} vs ${unitLabel(u)}: 2D6 = ${raw} ${sg(m)} = ${raw + m}, need ${need}+ → ${ok ? 'destroyed' : 'no effect'}`));
  return ok;
}
function friendlyAll(mod, why, msg) {
  const b = G.bb; if (msg && b.units.length) say(msg);
  const had = b.units.length; let kills = 0;
  const sup = why === 'art' || why === 'air', supName = why === 'art' ? L('砲撃', 'the artillery') : L('航空攻撃', 'the air strike');
  const cn = G.crew.C.name, who = pick(['A', 'G', 'L', 'D'].filter(q => alive(q))) || 'A';
  if (sup && !had) stop(L(`${crewN(who)}「${cn}隊長、${supName}が来ましたが、敵の姿はありません」`, `${crewN(who)}: "Commander ${cn}, ${supName} came in, but there's no sign of the enemy."`), L('そうか', 'I see'));
  for (const u of b.units.slice()) if (friendlyRoll(u, mod, why)) {
    kills++;
    if (!sup) say(L(`味方が${unitLabel(u)}${tagOf(u)}を撃破（${sectorName(u.sector)}・${rangeName(u.range)}）。`, `Friendly units destroy ${unitLabel(u)}${tagOf(u)} (${sectorName(u.sector)}, ${rangeName(u.range)} range).`));
    killByFriend(u);
  }
  if (sup && had) {
    const left = b.units.length;
    if (kills) stop(L(`${crewN(who)}「${cn}隊長、${supName}で敵${kills}隊が吹き飛びました！」` + (left ? `（残り${left}隊）` : ''), `${crewN(who)}: "Commander ${cn}, ${supName} took out ${kills} enem${kills === 1 ? 'y' : 'ies'}!"` + (left ? ` (${left} left)` : '')), L('よし', 'Good'), 'good');
    else stop(L(`${crewN(who)}「だめです、隊長。土煙だけです」`, `${crewN(who)}: "Nothing, sir. Just dust."`), L('仕方ない', 'Oh well'));
  }
  if ((why === 'friend' || why === 'flank') && kills) stop(L(`${crewN(who)}「隊長、味方が敵を${kills}隊仕留めました！」`, `${crewN(who)}: "Sir, our side got ${kills} of them!"`), L('よし', 'Good'), 'good');
}
// 勝利点（戦闘報告用紙）
const vpOf = u => { const s = stat(u); const t = u.type || u.shown; const base = GB.UNIT[t] ? GB.UNIT[t].vp : (s.vp || 1); return base + (u.terr === 'fort' ? 2 : 0); };
// ===== 煙（18.0）: ゾーンごとのマーカーの数 =====
const zoneKey = (s, r) => `${s}:${r}`;
function addSmoke(s, r, n) { const k = zoneKey(s, r), z = G.bb.smoke; z[k] = (z[k] || 0) + n; }
function smokeAt(s, r) { return G.bb.smoke[zoneKey(s, r)] || 0; }
function smokeBetween(u) { let n = G.bb.smokeOnTank || 0; for (let r = 0; r <= u.range; r++) n += smokeAt(u.sector, r); return n; }
function depleteSmoke() {
  const b = G.bb, rate = G.day.w.rain ? 2 : 1;
  for (const k of Object.keys(b.smoke)) { b.smoke[k] -= rate; if (b.smoke[k] <= 0) delete b.smoke[k]; }
  if (b.smokeOnTank) b.smokeOnTank = Math.max(0, b.smokeOnTank - rate);
}
// ===== 17.0 索敵 =====
// 索敵できる行動（マーカーに赤い印のある行動）
const SPOT_OK = { C: ['none', 'dirfire', 'dirmove', 'aa', 'sub', 'grenade'], G: ['none', 'rotate', 'coax', 'sub', 'grenade'], L: ['load', 'sub', 'grenade'], D: ['stop', 'fwd', 'rev', 'fwdHD', 'revHD', 'pivot'], A: ['none', 'bow'] };
function canSpot(p, u, orders) {
  const m = G.crew[p], b = G.bb, t = pz();
  if (!m || m.status !== 'ok') return false;
  const o = (orders && orders[p]) || {};
  const act = o.act || { C: 'none', G: 'none', L: 'load', D: 'stop', A: 'none' }[p];
  if (!SPOT_OK[p].includes(act)) return false;
  const open = !!b.hatch[p];
  if (!open && m.periscope === false) return false;
  const off = (sectorIdx(u.sector) - b.facing + 6) % 6, toff = (sectorIdx(u.sector) - b.turret + 6) % 6;
  if (p === 'C') return true;
  if (p === 'D' || p === 'A') return open ? off !== 3 : off === 0;
  if (p === 'G') {
    if (G.day.broken.sight && !open) return false;
    // 開いたハッチ: 砲塔の正面と左側（2026-12-06 決定）
    return open ? (toff === 0 || toff === 5 || toff === 4) : toff === 0;
  }
  if (p === 'L') {
    if (b.firedMain) return false;
    if (t.fam === 'III' || t.fam === 'IV') return open ? (toff === 1 || toff === 2) : false;
    if (t.fam === 'VI' && open) return true;
    return u.sector === (b.loaderLook || GB.SECTORS[b.turret]);
  }
  return false;
}
function spottingPhase() {
  const b = G.bb, w = G.day.w;
  if (b.units.some(u => u.spot !== 'hidden')) stop(pick([L('「全員、目を凝らせ。何か見えるか」', '"Everyone, eyes open. See anything?"'), L(`${crewN('C')}はキューポラから双眼鏡を上げた。`, `${crewN('C')} raises binoculars in the cupola.`), L('砲声の合間に、車内を静けさが覆う。', 'Between the gunfire, silence fills the tank.')]), L('探せ', 'Search'));
  for (const u of b.units) {
    if (u.spot === 'hidden') continue;
    if ((w.fog || w.fall) && u.range > 0) { if (u.spot !== 'spotted') u.spot = 'none'; continue; }
    const was = u.spot; let done = false;
    for (const p of POS) {
      if (done) break;
      if (!canSpot(p, u, b.lastOrders)) continue;
      const m = G.crew[p], R = r2(), raw = R.n;
      if (raw >= 11) { J(L(`索敵: ${POS_NAME[p]()}が${unitLabel(u)}を探す: 2D6 = ${raw} → 隠れて見えない`, `Spotting: ${POS_NAME[p]()} looks for ${unitLabel(u)}: 2D6 = ${raw} → concealed`)); if (was === 'none' && u.spot === 'none') { u.spot = 'hidden'; done = true; } continue; }
      let mod = 0; const open = !!b.hatch[p];
      if (!open) mod += p === 'C' ? 1 : 2;
      if (['woods', 'building', 'fort', 'hull'].includes(u.terr)) mod += 1;
      if (b.moving || b.pivoted) mod += 1;
      if (u.moving) mod -= 3;
      if (u.range === 0) mod -= 2; else if (u.range === 1) mod -= 1;
      if (w.fall || w.fog) mod += 1;
      mod += smokeBetween(u);
      if (u.firedLast) mod -= 2;
      if (was === 'spotted') mod -= 3;
      const r = raw + mod, auto = raw <= 3;
      const seen = auto || r <= m.rating, ident = auto || r <= Math.ceil(m.rating / 2);
      J(L(`索敵: ${POS_NAME[p]()}(技量${m.rating})が${unitLabel(u)}を探す: 2D6 = ${raw} ${sg(mod)} = ${r}、${m.rating}以下で発見・${Math.ceil(m.rating / 2)}以下で識別 → ${ident ? '発見・識別' : seen ? '発見' : '見つからない'}`, `Spotting: ${POS_NAME[p]()} (rating ${m.rating}) looks for ${unitLabel(u)}: 2D6 = ${raw} ${sg(mod)} = ${r}, spot on ${m.rating} or less, identify on ${Math.ceil(m.rating / 2)} or less → ${ident ? 'spotted and identified' : seen ? 'spotted' : 'not found'}`));
      if (seen) {
        if (u.spot !== 'spotted') { u.spot = 'spotted'; if (was !== 'spotted') say(spotText(p, m, u)); }
        if (ident && u.identified === false) { identify(u, p, m); PAUSE(L('了解', 'Roger')); }
      }
    }
    if (u.spot === 'hidden') say(L(`${sectorName(u.sector)}の敵は物陰に隠れて見えなくなった。`, `The enemy in ${sectorName(u.sector)} has slipped out of sight.`));
  }
}
function gunCall(u, amm) {
  const dir = sectorClock(u.sector), n = unitLabel(u), r = rangeName(u.range);
  return pick([L(`「砲手、${AMMO_WORD(amm)}！ ${dir}、${r}、${n}！」 ${crewN('G')}の手がハンドルを回す。`, `"Gunner, ${AMMO_WORD(amm)}! ${dir}, ${r} range, ${n}!" ${crewN('G')} spins the traverse wheel.`), L(`${crewN('G')}「目標確認、${n}！ 照準よし！」`, `${crewN('G')}: "Target, ${n}! On target!"`), L(`${crewN('L')}「${AMMO_WORD(amm)}、装填よし！」 ${crewN('G')}「いつでも！」`, `${crewN('L')}: "${AMMO_WORD(amm)}, loaded!" ${crewN('G')}: "Ready!"`)]);
}
function spotText(p, m, u) {
  const dir = sectorClock(u.sector);
  if (u.identified === false) { u.guess = u.shown; return pick([L(`${m.name}「${dir}方向、${rangeName(u.range)}に${CLS_WORD[u.cls]}……${u.shown.replace(/^ATG /, '')}か？」`, `${m.name}: "${dir}, ${rangeName(u.range)} range, a ${CLS_WORD[u.cls]}... ${u.shown.replace(/^ATG /, '')}?"`), L(`「いたぞ！ ${dir}、${CLS_WORD[u.cls]}だ」`, `"There! ${dir}, a ${CLS_WORD[u.cls]}!"`)]); }
  return pick([L(`${m.name}「${dir}方向、${rangeName(u.range)}に${unitLabel(u)}！」`, `${m.name}: "${dir}, ${rangeName(u.range)} range, ${unitLabel(u)}!"`), L(`${POS_NAME[p]()}が${dir}の${unitLabel(u)}を発見。`, `The ${POS_NAME[p]().toLowerCase()} spots ${unitLabel(u)}, ${dir}.`)]);
}
function sectorClock(s) { const off = (sectorIdx(s) - G.bb.facing + 6) % 6; return [L('正面', 'Dead ahead'), L('右前', 'Front right'), L('右後', 'Rear right'), L('真後ろ', 'Directly behind'), L('左後', 'Rear left'), L('左前', 'Front left')][off]; }
function identify(u, p, m) {
  const guess = u.guess || u.shown;
  u.type = identifyType(u); u.identified = true;
  const n = unitName(u), heavy = GB.UNIT[u.type] && GB.UNIT[u.type].fa === 'G11';
  if (guess && guess !== u.type) say(L(`${m.name}「確認した、いや、${n}だ！」`, `${m.name}: "Confirmed — no, wait, it's a ${n}!"`), heavy ? 'bad' : '');
  else say(L(`${m.name}「確認した、${n}だ！」`, `${m.name}: "Confirmed, it's a ${n}!"`), heavy ? 'bad' : '');
  u.shown = u.type;
}
function beginRound() {
  const b = G.bb;
  b.round++;
  depleteSmoke();
  spottingPhase();
  b.firedMain = false;
  b.units.forEach(u => { u.firedLast = false; });
  return { round: b.round };
}
// ===== 9.0 主砲 =====
const TARGET_INF = u => INF(u.cls);
const accMod = (n, r) => n === 1 ? [1, 1, 2][r] : n >= 2 ? [2, 3, 4][r] : 0;
// 命中に必要な目と修正（車両）、または撃破に必要な目と修正（歩兵）
function hitChance(u, amm, opts) {
  const b = G.bb, w = G.day.w, gn = gun(), o = opts || {};
  if ((w.fog || w.fall) && u.range > 0) return { need: 99, mod: 0, note: 'P', chance: 0 };
  if (G.day.broken.sight && u.range > 0) return { need: 99, mod: 0, note: 'S', chance: 0 };
  const inf = TARGET_INF(u), s = stat(u);
  let need = inf ? gn.inf[u.range] : gn.hit[u.range], mod = 0;
  const acq = b.acq && b.acq.id === u.id ? b.acq.n : 0;
  const crew = Math.floor((sk('G') + (o.cmdDirect ? (b.hatch.C ? sk('C') : Math.floor(sk('C') / 2)) : 0)) / 8);
  mod += crew;
  if (b.firstShotAt !== u.id && !(o.cmdDirect && b.hatch.C)) mod -= 1;
  mod -= (o.rotated || 0);
  const sm = smokeBetween(u); mod -= sm;
  if (w.fog || w.fall) mod -= 1;
  if (G.day.broken.sight) mod -= 4;
  const moving = (o.moving != null ? o.moving : b.moving) || o.pivoted;
  if (inf) {
    mod += acq === 1 ? 1 : acq >= 2 ? 2 : 0;
    if (u.cls === 'LW' && u.moving && u.terr === 'open') mod += 1;
    if (u.terr === 'woods') mod -= 1; if (u.terr === 'building') mod -= 2; if (u.terr === 'fort') mod -= 3;
    if (u.cls === 'ATG' && !['ATG 85L', 'ATG 122', 'ATG 152s'].includes(u.identified === false ? u.shown : u.type)) mod -= 1;
    if (moving) mod -= 2;
    mod += (o.extra || 0);
  } else {
    mod += accMod(acq, u.range);
    if (u.moving) mod -= [3, 4, 5][u.range];
    if (o.track) mod -= [7, 5, 3][u.range];
    if (u.terr === 'woods') mod -= [1, 1, 2][u.range];
    const z = s.size || 0;
    if (z >= 2) mod += [1, 2, 3][u.range]; else if (z === 1) mod += [1, 1, 2][u.range]; else if (z < 0) mod -= 1;
    if (moving) mod -= 4;
  }
  // 2D6 で need - mod 以上（12 は必ず、2 は故障）
  const t = need - mod; let c = 0;
  for (let a = 1; a <= 6; a++) for (let bb = 1; bb <= 6; bb++) { const n = a + bb; if (n === 12 || (n > 2 && n >= t)) c++; }
  return { need, mod, chance: Math.round(c / 36 * 100), inf };
}
function rofMod(o) {
  const b = G.bb, d = G.day;
  let m = 0;
  if (b.useRack && d.rack[b.reload] > 0) m += 1;
  else if (o && o.passAmmo && alive('A')) m += 0; // 無線手の技量は下で足す
  const pass = o && o.passAmmo && alive('A') && !(b.useRack && d.rack[b.reload] > 0) ? sk('A') : 0;
  m += Math.floor((sk('G') + sk('L') + pass) / 8);
  return m;
}
function takeRound() {
  const b = G.bb, d = G.day, a = b.load;
  d.ammo[a]--;
  if (d.rack[a] > 0 && b.useRack) d.rack[a]--;
}
function nextLoad() {
  const b = G.bb, d = G.day;
  if (!alive('L')) return null;
  return d.ammo[b.reload] > 0 ? b.reload : (AMMO.find(x => d.ammo[x] > 0) || null);
}
function fireMainGun(u, opts) {
  const b = G.bb, d = G.day, gn = gun(), o = opts || {};
  const inf = TARGET_INF(u);
  let amm = b.load;
  if (!amm || d.ammo[amm] <= 0) { say(L('主砲に弾が入っていない！', 'The main gun is not loaded!'), 'bad'); return 0; }
  if (inf && amm !== 'HE' && amm !== 'HCBI') { say(L('徹甲弾では歩兵や砲は倒せない。榴弾を込めろ。', 'AP won\'t take out infantry or guns. Load HE.'), 'warn'); }
  // 18.13 発煙弾: 目標のゾーンに煙
  if (amm === 'HCBI') {
    stop(L(`「発煙弾、${sectorClock(u.sector)}へ！」`, `"Smoke round, ${sectorClock(u.sector)}!"`), L('撃て！', 'Fire!'));
    takeRound(); b.firedMain = true;
    const r = d2(L('発煙弾', 'Smoke round'));
    if (r === 2) { d.jam.main = true; say(L('主砲が故障した！', 'The main gun has jammed!'), 'bad'); b.load = null; return 0; }
    if (r >= 5) { addSmoke(u.sector, u.range, 2); say(L('煙が目標を包んだ。', 'Smoke covers the target.'), 'good'); } else say(L('発煙弾は外れた。', 'The smoke round missed.'));
    b.load = nextLoad(); return 0;
  }
  const hits = []; let shots = 0, extra = 0;
  while (true) {
    amm = b.load;
    if (!amm || d.ammo[amm] <= 0) break;
    const h = hitChance(u, amm, Object.assign({}, o, { extra: inf ? extra : 0 }));
    if (h.note === 'P') { say(L('霧や雪で遠くは撃てない。', 'Fog or snow: cannot fire beyond close range.')); break; }
    if (h.note === 'S') { say(L('照準器が割れていて、近距離しか撃てない。', 'The gunsight is cracked: close range only.')); break; }
    if (shots === 0) stop(gunCall(u, amm), L('撃て！', 'Fire!'));
    takeRound(); shots++;
    b.firedMain = true; b.fired = true;
    if (inf) {
      // 歩兵へは、撃った数だけ +1 して最後に1回で決める（主砲対歩兵の表）
      hits.push({ amm });
    } else {
      const R = r2(), raw = R.n;
      if (raw === 2) { d.jam.main = true; say(L(`主砲が故障した！ ${crewN('L')}「閉鎖器が動かない！」`, `The main gun has jammed! ${crewN('L')}: "The breech won't open!"`), 'bad'); b.load = null; break; }
      const hit = raw === 12 || raw + h.mod >= h.need;
      J(L(`主砲の命中(${AMMO_WORD(amm)}、${unitLabel(u)}へ): 2D6 = ${raw} ${sg(h.mod)} = ${raw + h.mod}、${h.need}以上 → ${hit ? '命中' : '外れ'}`, `Main gun to hit (${AMMO_WORD(amm)} at ${unitLabel(u)}): 2D6 = ${raw} ${sg(h.mod)} = ${raw + h.mod}, need ${h.need}+ → ${hit ? 'hit' : 'miss'}`));
      b.firstShotAt = u.id;
      if (!b.acq || b.acq.id !== u.id) b.acq = { id: u.id, n: 1 }; else b.acq.n = Math.min(2, b.acq.n + 1);
      if (hit) { hits.push({ amm, track: !!o.track }); say(pick([L(`${crewN('G')}「命中！」 ${unitLabel(u)}に火花が散った。`, `${crewN('G')}: "Hit!" Sparks fly from the ${unitLabel(u)}.`), L(`「当たった！」 曳光弾が${unitLabel(u)}に吸い込まれる。`, `"Got it!" The tracer slams into the ${unitLabel(u)}.`)]), 'good'); }
      else say(pick([L('遠い！ 土煙が上がっただけだ。', 'Over! Just a cloud of dust.'), L(`砲弾は${unitLabel(u)}の頭上を越えていった。`, `The round sails over the ${unitLabel(u)}.`), L(`${crewN('C')}「手前だ！ 修正しろ！」`, `${crewN('C')}: "Short! Adjust!"`)]));
    }
    b.load = nextLoad();
    if (!b.load) break;
    // 9.4 発射速度
    if (gn.oneExtra && shots >= 2) break;
    const rr = d2(L('発射速度', 'Rate of fire')), rm = rofMod(o);
    J(L(`続けて撃てるか: 2D6 = ${rr} ${sg(rm)} = ${rr + rm}、${gn.rof}以上 → ${rr + rm >= gn.rof ? 'もう一発' : '終わり'}`, `Fire again?: 2D6 = ${rr} ${sg(rm)} = ${rr + rm}, need ${gn.rof}+ → ${rr + rm >= gn.rof ? 'one more shot' : 'done'}`));
    if (rr + rm >= gn.rof && shots < 8) { extra++; say(pick([L(`${crewN('L')}「装填よし！」 もう一発いける。`, `${crewN('L')}: "Loaded!" One more shot.`), L(`薬莢が床で跳ねた瞬間、${crewN('L')}の声。「次弾よし！」`, `The casing bounces off the floor and ${crewN('L')} shouts: "Next round up!"`)]), 'good'); continue; }
    break;
  }
  if (inf && hits.length) {
    if (!hits.some(h => h.amm === 'HE')) { say(L('榴弾でないので効果がない。', 'No effect: not HE.')); return 0; }
    const h = hitChance(u, 'HE', Object.assign({}, o, { extra: hits.length - 1 }));
    PAUSE(L('どうだ！？', 'Well!?'));
    const R = r2(), raw = R.n;
    if (raw === 2) { d.jam.main = true; say(L('主砲が故障した！', 'The main gun has jammed!'), 'bad'); b.load = null; return 0; }
    const ko = raw === 12 || raw + h.mod >= h.need;
    J(L(`主砲で歩兵目標を倒せるか(${unitLabel(u)}、${hits.length}発): 2D6 = ${raw} ${sg(h.mod)} = ${raw + h.mod}、${h.need}以上 → ${ko ? '撃破' : 'なし'}`, `Main gun vs soft target (${unitLabel(u)}, ${hits.length} hit${hits.length === 1 ? '' : 's'}): 2D6 = ${raw} ${sg(h.mod)} = ${raw + h.mod}, need ${h.need}+ → ${ko ? 'destroyed' : 'no effect'}`));
    b.firstShotAt = u.id;
    if (!b.acq || b.acq.id !== u.id) b.acq = { id: u.id, n: 1 }; else b.acq.n = Math.min(2, b.acq.n + 1);
    if (ko) { knockOut(u, 'you'); return 1; }
    say(pick([L(`${unitLabel(u)}はまだ撃ってくる。`, `The ${unitLabel(u)} is still firing.`), L('榴弾は外れた。', 'The HE missed.')]));
    return 0;
  }
  if (hits.length) {
    if (shots > 1) say(L(`撃ち終わった。${shots}発のうち${hits.length}発が命中している。`, `Cease fire. ${hits.length} of ${shots} rounds hit.`));
    for (const h of hits) { if (!b.units.includes(u)) break; PAUSE(L('どうだ！？', 'Well!?')); if (resolveHit(u, h)) break; }
  }
  return hits.length;
}
// 9.5 敵の車両を撃破する
function penOf(amm, r) {
  const gn = gun();
  if (amm === 'HE') return gn.he;
  if (amm === 'HEAT') return GB.heatPen(G.y, G.m);
  if (amm === 'HVAP') return gn.pen[r] + (r < 2 ? 2 : 1);
  return gn.pen[r];
}
function resolveHit(u, h) {
  const b = G.bb, s = stat(u);
  if (h.track) { u.disabled = true; u.moving = false; say(L('履帯に命中！ 敵は動けない。', 'Track hit! The enemy cannot move.'), 'good'); return false; }
  if (u.cls === 'TRUCK') {
    const T = gun().truck, he = h.amm === 'HE', need = he ? T[1] : T[0];
    const r = d2(L('トラックの撃破', 'Truck kill'));
    const ko = need === 0 || r >= need;
    J(L(`トラックを倒せるか: 2D6 = ${r}、${need || '自動'}以上 → ${ko ? '撃破' : 'なし'}`, `Truck kill: 2D6 = ${r}, need ${need ? need + '+' : 'automatic'} → ${ko ? 'destroyed' : 'no effect'}`));
    if (ko) { knockOut(u, 'you'); return true; }
    say(L('トラックはまだ走っている。', 'The truck is still running.')); return false;
  }
  // 命中箇所
  let loc;
  const lr = d2(L('命中箇所', 'Hit location'));
  if (u.terr === 'hull') loc = lr >= 8 ? 'T' : null;
  else loc = lr >= 9 ? 'T' : lr >= 4 ? 'H' : 'X';
  if (loc === null) { say(L('砲弾は手前の地形に当たった。', 'The round hits the terrain in front.')); return false; }
  if (loc === 'X') { u.disabled = true; u.moving = false; say(L(`${unitLabel(u)}の履帯を吹き飛ばした！ もう動けない。`, `Blew a track off the ${unitLabel(u)}! It can't move.`), 'good'); return false; }
  const face = loc === 'T' && b.enemyAcq[u.id] ? 0 : u.facing;
  const arm = (loc === 'T' ? s.tur : s.hull) || [1, 1, 1];
  const need = arm[face];
  const pen = penOf(h.amm, u.range);
  const R = r2(); let v = R.n + pen;
  let crit = '';
  if (R.n === 12) { const c = d6(L('決定的命中', 'Critical hit')); const add = [c + 4, c + 2, c][u.range]; v += add; crit = L(`、決定的命中 +${add}`, `, critical hit +${add}`); }
  const ko = v >= need;
  J(L(`敵車両を倒せるか(${unitLabel(u)}、${AMMO_WORD(h.amm)}、${loc === 'T' ? '砲塔' : '車体'}${['正面', '側面', '背面'][face]}、装甲${need}): 2D6 = ${R.n} ${sg(pen)}${crit} = ${v} → ${ko ? '撃破' : 'なし'}`, `Kill enemy vehicle (${unitLabel(u)}, ${AMMO_WORD(h.amm)}, ${loc === 'T' ? 'turret' : 'hull'} ${['front', 'side', 'rear'][face]}, armor ${need}): 2D6 = ${R.n} ${sg(pen)}${crit} = ${v} → ${ko ? 'destroyed' : 'no effect'}`));
  if (ko) { knockOut(u, 'you'); return true; }
  say(pick([L(`砲弾は${unitLabel(u)}の装甲に弾かれた！`, `The round bounces off the ${unitLabel(u)}'s armor!`), L('火花を散らして跳ね返った。抜けない。', 'It ricochets in a shower of sparks. No penetration.')]));
  return false;
}
function knockOut(u, by) {
  const b = G.bb, d = G.day;
  const t = u.type || u.shown, vp = vpOf(u);
  if (by === 'you') {
    d.vpTank += vp; G.totalVP += vp; d.ko[t] = (d.ko[t] || 0) + 1; if (u.terr === 'fort') d.fortT++; G.kills[t] = (G.kills[t] || 0) + 1;
    say(pick([L(`${unitLabel(u)}を撃破！ 勝利点+${vp}。`, `${unitLabel(u)} destroyed! +${vp} VP.`), L(`やった！ ${unitLabel(u)}が炎を上げた。勝利点+${vp}。`, `Yes! The ${unitLabel(u)} goes up in flames. +${vp} VP.`), L(`${crewN('G')}「命中、撃破！」 勝利点+${vp}。`, `${crewN('G')}: "Hit — it's dead!" +${vp} VP.`)]), 'good');
  }
  markGone(u, 'ko');
  b.units = b.units.filter(x => x !== u);
  if (b.acq && b.acq.id === u.id) b.acq = null;
}
// ===== 10.0 機関銃 =====
const mgTable = kind => kind === 'coax' && pz().coax === 2 ? GB.MG.coax2 : GB.MG[kind];
function mgOrder(kind, o, p, can) {
  const b = G.bb, d = G.day, tg = o.target;
  if (kind === 'sub' ? d.mp40 <= 0 : d.mg <= 0) { say(kind === 'sub' ? L('MP40の弾がない。', 'No MP40 ammo left.') : L('機銃弾がない。', 'No MG ammo left.'), 'warn'); return; }
  if (typeof tg === 'string' && tg.startsWith('z:')) {
    const [, s, r] = tg.split(':');
    if (!can([s, +r])) return;
    if (kind === 'sub') d.mp40--; else if (d6(L('前進射撃の機銃弾(1-2で1箱)', 'Advancing fire MG (1-2 uses a box)')) <= 2) d.mg--;
    b.advFire[zoneKey(s, +r)] = true; b.advMG[zoneKey(s, +r)] = { kind, p };
    say(L(`${sectorName(s)}の${rangeName(+r)}へ機銃を撃ち込む。`, `Machine-gunning ${sectorName(s)}, ${rangeName(+r)} range.`));
    for (const u of b.units.filter(x => x.sector === s && x.range === +r).slice()) fireMG(kind, u, p, { adv: true, free: true });
    return;
  }
  const u = b.units.find(x => x.id === tg); if (u && can([u.sector, u.range])) fireMG(kind, u, p, {});
}
function checkAdvMG(u) {
  const b = G.bb, m = b.advMG && b.advMG[zoneKey(u.sector, u.range)];
  if (m && ['LW', 'MG', 'ATG', 'TRUCK'].includes(u.cls) && alive(m.p)) fireMG(m.kind, u, m.p, { adv: true, free: true });
}
function fireMG(kind, u, p, opts) {
  const d = G.day, w = d.w, b = G.bb, o = opts || {};
  if (!['LW', 'MG', 'TRUCK', 'ATG'].includes(u.cls)) return false;
  const T = mgTable(kind); let need = T[u.range];
  if (need < 0) return false;
  if ((w.fog || w.fall) && u.range > 0) return false;
  if (!o.free) { if (kind === 'sub') d.mp40--; else d.mg--; }
  stop(pick([L(`「${unitLabel(u)}をなぎ払え！」`, `"Hose down that ${unitLabel(u)}!"`), L(`機銃の銃口が${unitLabel(u)}へ向いた。`, `The MG swings toward the ${unitLabel(u)}.`)]), L('撃て', 'Fire'));
  const R = r2(), raw = R.n;
  if (raw === 2) { d.jam[kind === 'sub' ? 'main' : kind] = kind === 'sub' ? d.jam.main : true; if (kind !== 'sub') stop(L(`${crewN(p)}「隊長、${WEAPON_WORD(kind)}が故障しました！」`, `${crewN(p)}: "Sir, the ${WEAPON_WORD(kind)} has jammed!"`), L('直せ', 'Fix it'), 'bad'); return false; }
  let m = 0;
  if (sk(p) >= 8) m += 1;
  if (b.moving || b.pivoted) m -= 1;
  if (u.terr === 'woods') m -= 1;
  if (u.cls === 'ATG' && !['ATG 85L', 'ATG 122', 'ATG 152s'].includes(u.identified === false ? u.shown : u.type)) m -= 1;
  if (u.terr === 'building') m -= 2; if (u.terr === 'fort') m -= 3;
  if (u.cls === 'LW' && u.moving && u.terr === 'open') m += 1;
  if (o.adv) m -= 1;
  m -= (b.smokeOnTank || 0);
  if (w.fog || w.fall) m -= 1;
  const ok = raw === 12 || raw + m >= need;
  J(L(`${WEAPON_WORD(kind)}で${unitLabel(u)}を倒せるか: 2D6 = ${raw} ${sg(m)} = ${raw + m}、${need}以上 → ${ok ? '撃破' : 'なし'}`, `${WEAPON_WORD(kind)} vs ${unitLabel(u)}: 2D6 = ${raw} ${sg(m)} = ${raw + m}, need ${need}+ → ${ok ? 'destroyed' : 'no effect'}`));
  if (ok) { stop(pick([L(`${crewN(p)}「やりました！ ${unitLabel(u)}を片付けました！」`, `${crewN(p)}: "Got 'em! The ${unitLabel(u)} is finished!"`), L(`${crewN(p)}「${unitLabel(u)}、沈黙！」`, `${crewN(p)}: "${unitLabel(u)} silenced!"`)]), pick([L('よくやった', 'Well done'), L('いいぞ', 'Nice')]), 'good'); knockOut(u, 'you'); return true; }
  stop(pick([L(`${crewN(p)}「だめです、${unitLabel(u)}には効きません！」`, `${crewN(p)}: "No good, it's not hurting the ${unitLabel(u)}!"`), L(`${crewN(p)}「外れました！」`, `${crewN(p)}: "Missed!"`)]), pick([L('撃ち続けろ', 'Keep firing'), L('次は当てろ', 'Hit it next time')]));
  return false;
}
// ===== 11.0 戦車の移動 =====
function shiftUnits(dirSign) {
  const b = G.bb, leavers = [];
  for (const u of b.units.slice()) {
    const o = (sectorIdx(u.sector) - b.facing + 6) % 6;
    const toward = dirSign > 0 ? o === 0 : o === 3;
    const away = dirSign > 0 ? o === 3 : o === 0;
    const passFront = dirSign > 0 ? (o === 1 || o === 5) : (o === 2 || o === 4);
    const passRear = dirSign > 0 ? (o === 2 || o === 4) : (o === 1 || o === 5);
    if (toward) { if (u.range > 0) u.range--; else u.sector = GB.SECTORS[(sectorIdx(u.sector) + 3) % 6]; }
    else if (away || passRear) { if (u.range < 2) u.range++; else { leavers.push(u); continue; } }
    else if (passFront) { if (u.range > 0) u.range--; else { const k = sectorIdx(u.sector) + ((o === 1 || o === 2) ? 1 : -1); u.sector = GB.SECTORS[(k + 6) % 6]; } }
    recheckFacing(u); if (u.spot === 'hidden') u.spot = 'none';
  }
  if (leavers.length) { b.gone = (b.gone || []).concat(leavers.map(u => goneRec(u, 'out'))); b.units = b.units.filter(u => !leavers.includes(u)); b.offBoard = (b.offBoard || []).concat(leavers); }
}
function shiftSmoke(dirSign) {
  const b = G.bb, out = {};
  for (const k of Object.keys(b.smoke)) {
    const [sec, rr] = k.split(':'); let r = +rr, s2 = sec;
    const o = (sectorIdx(sec) - b.facing + 6) % 6;
    const toward = dirSign > 0 ? o === 0 : o === 3, away = dirSign > 0 ? o === 3 : o === 0;
    const passFront = dirSign > 0 ? (o === 1 || o === 5) : (o === 2 || o === 4), passRear = dirSign > 0 ? (o === 2 || o === 4) : (o === 1 || o === 5);
    if (toward) { if (r > 0) r--; else s2 = GB.SECTORS[(sectorIdx(sec) + 3) % 6]; }
    else if (away || passRear) { if (r < 2) r++; else continue; }
    else if (passFront) { if (r > 0) r--; else s2 = GB.SECTORS[(sectorIdx(sec) + ((o === 1 || o === 2) ? 1 : -1) + 6) % 6]; }
    const nk = zoneKey(s2, r); out[nk] = (out[nk] || 0) + b.smoke[k];
  }
  b.smoke = out;
  if (b.smokeOnTank) { const rear = zoneKey(GB.SECTORS[(b.facing + 3) % 6], 0); b.smoke[rear] = (b.smoke[rear] || 0) + b.smokeOnTank; b.smokeOnTank = 0; }
}
function recheckFacing(u) { if (!INF(u.cls)) u.facing = rowOf(GB.FACING_T[u.cls === 'SPG' ? 'SPG' : 'TANK'], d2(L('敵の向きの再判定', 'Enemy facing re-roll'))); }
function driveMod(cmdDirect) {
  const b = G.bb, w = G.day.w;
  const c = cmdDirect && alive('C') ? (b.hatch.C ? sk('C') : Math.floor(sk('C') / 2)) : 0;
  return Math.floor((sk('D') + c) / 8);
}
function doDriver(act, cmdDirect) {
  const b = G.bb, d = G.day, w = d.w;
  if (!alive('D')) { if (['fwd', 'rev', 'fwdHD', 'revHD', 'pivot'].includes(act)) say(L('操縦手がいない。戦車は動けない。', 'No driver. The tank cannot move.'), 'bad'); return; }
  if (act === 'stop' || !act) { b.moving = false; return; }
  if (G.crew.D.periscope === false && !b.hatch.D) { say(L('操縦手のペリスコープが割れている。ハッチを開けないと動かせない。', 'The driver\'s periscope is cracked. Open the hatch to drive.'), 'warn'); b.moving = false; return; }
  if (b.thrown) { say(L('履帯が切れている。動けない。', 'A track is thrown. Cannot move.')); return; }
  if (b.assist) { say(L('はまったままだ。戦闘が終わるまで動けない。', 'Still stuck. Cannot move until the battle ends.')); return; }
  if (b.bogged) {
    if (act !== 'rev') { say(L('スタックしている。後退で抜け出すしかない。', 'Bogged down. Only reverse can get us out.')); return; }
    const raw = d2(L('スタックの脱出', 'Unbog')), m = driveMod(cmdDirect) + (b.hatch.D ? 0 : 1);
    const r = raw === 2 ? 2 : raw + m;
    J(L(`スタックから抜けられるか: 2D6 = ${raw} ${sg(m)} = ${r}（11-12 脱出、4 履帯切断、2-3 救援が必要）`, `Unbog: 2D6 = ${raw} ${sg(m)} = ${r} (11-12 free, 4 track thrown, 2-3 needs assistance)`));
    if (r >= 11) { b.bogged = false; say(L('スタックから抜け出した！', 'Free of the mud!'), 'good'); }
    else if (r >= 5) say(L('空転するばかりだ。', 'The tracks just spin.'));
    else if (r === 4) { b.thrown = true; b.bogged = false; say(L('無理をして履帯が切れた。', 'Pushed too hard — a track snapped.'), 'bad'); }
    else { b.assist = true; say(L('もう自力では無理だ。戦闘が終わるまで動けない。', 'We can\'t get out alone. Stuck until the battle ends.'), 'bad'); }
    return;
  }
  if (act === 'pivot') {
    b.facing = b.pivotTo != null ? b.pivotTo : b.facing;
    b.hull = false; b.moving = false; b.pivoted = true; b.acq = null;
    b.units.forEach(u => { if (u.spot === 'hidden') u.spot = 'none'; });
    say(L('超信地旋回で車体の向きを変えた。', 'Pivoted the hull in place.'));
    return;
  }
  stop(pick([L(`「${crewN('D')}、${act.startsWith('fwd') ? '前へ出ろ' : '下がれ'}！」 エンジンが吠える。`, `"${crewN('D')}, ${act.startsWith('fwd') ? 'move up' : 'back up'}!" The engine roars.`), L('履帯が地面を噛んだ。', 'The tracks bite into the ground.')]), L('動け', 'Move'));
  // 移動表 その1（後退は前進の列、後退して車体隠蔽は前進して車体隠蔽の列）
  const raw = d2(L('移動表その1', 'Movement table 1'));
  let m = driveMod(cmdDirect) - (b.hatch.D ? 0 : 1) - (w.ground ? 1 : 0) - (w.deep || w.mud ? 2 : 0);
  const r = raw === 2 ? 1 : raw + m, hd = act === 'fwdHD' || act === 'revHD';
  J(L(`戦車の移動(${DRIVE_WORD(act)}): 2D6 = ${raw} ${sg(m)} = ${r}（2 履帯切断、1以下 スタック${hd ? '、10以上 車体隠蔽' : ''}）`, `Tank movement (${DRIVE_WORD(act)}): 2D6 = ${raw} ${sg(m)} = ${r} (2 track thrown, 1 or less bogged${hd ? ', 10+ hull down' : ''})`));
  b.hull = false; b.moving = true; b.acq = null;
  b.units.forEach(u => { if (u.spot === 'hidden') u.spot = 'none'; });
  if (r <= 1) { b.bogged = true; b.moving = false; say(L('泥にはまった！ スタックした。', 'Stuck in the mud! Bogged down.'), 'bad'); }
  else if (r === 2) { b.thrown = true; b.moving = false; say(L('履帯が切れた！ 動けない！', 'Track thrown! We can\'t move!'), 'bad'); }
  else if (hd && r >= 10) { b.hull = true; say(L('稜線の陰に入った。車体隠蔽。', 'Behind the crest. Hull down.'), 'good'); }
  // 移動表 その2（敵への効果）
  const r2n = d2(L('移動表その2', 'Movement table 2'));
  const col = { fwd: [7, 7], rev: [10, 8], fwdHD: [10, 9], revHD: [11, 10] }[act]; // [A/B の下限, CF の下限]
  const eff = r2n >= col[0] ? 'move' : r2n >= col[1] ? 'face' : '';
  const sign = act.startsWith('fwd') ? 1 : -1;
  // 前進の列: 8-12 A、7 CF。後退: 10-12 B、8-9 CF。前進して車体隠蔽: 10-12 A、9 CF。後退して車体隠蔽: 11-12 B、10 CF
  const effFix = act === 'fwd' ? (r2n >= 8 ? 'move' : r2n === 7 ? 'face' : '') : eff;
  if (effFix === 'move') { shiftUnits(sign); shiftSmoke(sign); say(L('戦車が動き、敵との位置が変わった。', 'The tank moves; enemy positions shift.')); }
  else if (effFix === 'face') b.units.forEach(recheckFacing);
  if (!G.bb.units.length && (G.bb.offBoard || []).length) leaveBoard(sign);
}
function leaveBoard(sign) {
  const b = G.bb, d = G.day, m = d.map;
  const fwdSide = [0, 1, 5].includes(b.facing);
  const advance = sign > 0 ? fwdSide : !fwdSide;
  b.left = true;
  const a = m.areas[b.areaId];
  a && (a.left = (b.offBoard || []).slice());
  if (d.sc === 'C' && !advance) { // 20.45 反撃中の撤退
    spend(15); loseArea(a);
    const ex = m.areas[m.exit]; const n0 = neighbors(a);
    const to0 = n0.slice().sort((p, q) => Math.hypot(p.x - ex.x, p.y - ex.y) - Math.hypot(q.x - ex.x, q.y - ex.y))[0];
    if (to0) m.cur = to0.id;
    say(L('区域を失った。陣地を下げる。', 'Area lost. Falling back.'), 'bad');
    b.departed = { adv: false }; G.phase = 'ca'; replaceCrew(); return;
  }
  if (advance) {
    const n = neighbors(a).filter(o => o.id !== m.prev);
    const list = n.length ? n : neighbors(a);
    const to = pick(list); d.advChoice = list.map(x => x.id); d.advFrom = a.id;
    m.cur = to.id;
    say(L('敵を振り切って前進した。', 'Broke contact and moved forward.'), 'good');
    b.departed = { adv: true, to: to.id };
  } else { m.cur = m.prev != null ? m.prev : m.cur; say(L('後退して戦闘を離脱した。', 'Pulled back out of the battle.')); b.departed = { adv: false }; }
  G.phase = d.sc === 'C' ? 'ca' : 'move';
  d.freeCheck = true;
  replaceCrew();
}
// ===== 4.7 戦闘ラウンド =====
function resolveRound(o) {
  const b = G.bb, d = G.day;
  if (G.phase !== 'battle') return;
  b.lastOrders = o;
  b.prevTrails = b.units.filter(u => u._from && (u._from.s !== u.sector || u._from.r !== u.range)).map(u => ({ s1: u._from.s, r1: u._from.r, s2: u.sector, r2: u.range, u: { id: u.id, spot: u.spot, type: u.type, shown: u.shown, cls: u.cls, identified: u.identified } })); b.prevGone = b.gone || [];
  b.units.forEach(u => { u._from = { s: u.sector, r: u.range }; }); b.gone = [];
  const cmdDirMove = o.C && o.C.act === 'dirmove' && alive('C');
  const cmdDirFire = o.C && o.C.act === 'dirfire' && alive('C');
  b.pivoted = false; b.fired = false;
  b.advFire = {}; b.advMG = {};
  if (o.hatch) Object.keys(o.hatch).forEach(p => { if (hasHatch(p)) b.hatch[p] = o.hatch[p]; });
  if (o.reload) b.reload = o.reload;
  b.useRack = !!o.useRack;
  if (o.D && o.D.act === 'pivot') b.pivotTo = o.D.to;
  let n0 = SAYN;
  doDriver(o.D ? o.D.act : 'stop', cmdDirMove);
  if (G.phase !== 'battle') return afterBattle();
  stepDone(n0); n0 = SAYN;
  // 主砲
  const g = o.G || {};
  const mainOk = !d.jam.main && !d.broken.main && b.load;
  const target = id => b.units.find(u => u.id === id);
  const gScope = alive('G') && (G.crew.G.periscope !== false || b.hatch.G);
  if (alive('G') && (g.act === 'fire' || g.act === 'rotfire')) {
    const u = target(g.target);
    if (!u) say(L('目標が見えない。', 'No target in sight.'));
    else if (!mainOk) say(L('主砲は撃てない。', 'The main gun cannot fire.'), 'bad');
    else if (!gScope) say(L('砲手のペリスコープが割れていて撃てない。', 'The gunner\'s periscope is cracked; cannot fire.'), 'bad');
    else {
      let rot = 0; const want = sectorIdx(u.sector);
      if (b.turret !== want) {
        if (g.act === 'rotfire') { const dd = Math.abs(want - b.turret); rot = Math.min(dd, 6 - dd); if (pz().slow && rot > 1) { say(L('砲塔の旋回が遅く、目標まで回しきれない。', 'The turret traverses too slowly to reach the target.')); b.turret = (b.turret + (((want - b.turret + 6) % 6) <= 3 ? 1 : 5)) % 6; rot = -1; b.acq = null; } else { b.turret = want; b.acq = null; } }
        else { say(L('砲塔の正面に目標がいない。', 'The target is not in front of the turret.')); rot = -1; }
      }
      if (rot >= 0) fireMainGun(u, { cmdDirect: cmdDirFire, rotated: rot, pivoted: b.pivoted, track: !!g.track, passAmmo: o.A && o.A.act === 'pass' });
    }
  } else if (alive('G') && g.act === 'rotate') {
    if (g.to != null && g.to !== b.turret) {
      let to = g.to;
      if (pz().slow) { const dd = (g.to - b.turret + 6) % 6; if (dd !== 1 && dd !== 5) { to = (b.turret + (dd <= 3 ? 1 : 5)) % 6; say(L('砲塔の旋回が遅い。1セクターしか回らない。', 'Slow turret: it turns only one sector.')); } }
      b.turret = to; b.acq = null; say(L('砲塔を旋回させた。', 'Turret rotated.'));
    }
  } else if (alive('G') && g.act === 'coax' && pz().coax) {
    if (!d.jam.coax && !d.broken.coax && gScope) mgOrder('coax', g, 'G', z => z[0] === GB.SECTORS[b.turret]);
  }
  stepDone(n0); n0 = SAYN;
  // 機関銃
  const a = o.A || {};
  if (alive('A') && a.act === 'bow' && !d.jam.bow && !d.broken.bow && !b.hull && (G.crew.A.periscope !== false || b.hatch.A)) mgOrder('bow', a, 'A', z => sectorIdx(z[0]) === b.facing);
  stepDone(n0); n0 = SAYN;
  const c = o.C || {};
  if (alive('C') && c.act === 'aa' && G.aamg && b.hatch.C && !d.jam.aa && !d.broken.aa) mgOrder('aa', c, 'C', () => true);
  for (const p of ['C', 'G', 'L']) { const op = o[p] || {}; if (alive(p) && op.act === 'sub' && b.hatch[p]) mgOrder('sub', op, p, z => z[1] === 0); }
  stepDone(n0); n0 = SAYN;
  // その他の行動
  const l = o.L || {};
  if (alive('L')) {
    if (l.act === 'repairaa') tryRepair('aa', 'L');
    if (l.act === 'repairmain') tryRepair('main', 'L', g.act === 'repair' && alive('G') ? 'G' : null);
    if (l.act === 'repaircoax') tryRepair('coax', 'L');
    if (l.act === 'change' && l.ammo && d.ammo[l.ammo] > 0) { b.load = l.ammo; say(L(`弾を${AMMO_WORD(l.ammo)}に替えた。`, `Switched to ${AMMO_WORD(l.ammo)}.`)); }
    if (l.act === 'restock') { restockRack(true); }
    if (!b.load && !d.jam.main && !d.broken.main) b.load = nextLoad();
    stepDone(n0); n0 = SAYN;
  }
  if (a.act === 'repairbow' && alive('A')) tryRepair('bow', 'A');
  if (c.act === 'repairaa' && alive('C')) tryRepair('aa', 'C');
  // 発煙弾発射機（車長か装填手）
  if (((c.act === 'sd' && alive('C')) || (l.act === 'sd' && alive('L'))) && d.sd > 0) { d.sd--; b.smokeOnTank += 2; say(L('発煙弾発射機を撃った。車体が煙に包まれる。', 'Smoke dischargers fired. The tank is wrapped in smoke.')); }
  for (const p of POS) { const oo = o[p]; if (oo && oo.act === 'periscope' && alive(p) && G.crew[p].periscope === false && d.periscopes > 0) { d.periscopes--; G.crew[p].periscope = true; say(L(`${POS_NAME[p]()}がペリスコープを交換した。`, `The ${POS_NAME[p]().toLowerCase()} replaced a periscope.`)); } }
  if (a.act === 'swap' && alive('A') && a.to && G.crew[a.to].status !== 'ok' && a.to !== 'A') swapAssistant(a.to);
  stepDone(n0); n0 = SAYN;
  for (const p of ['C', 'G', 'L']) { const op = o[p] || {}; if (alive(p) && op.act === 'grenade' && b.hatch[p] && d.grenades > 0) { d.grenades--; b.smokeOnTank += 2; say(L('発煙手榴弾を投げた。', 'Smoke grenade thrown.')); break; } }
  stepDone(n0); n0 = SAYN;
  // 気絶の回復（1D6 4-6）
  POS.forEach(p => { if (G.crew[p].status === 'uncon' && d6(L(`${G.crew[p].name}の意識(4-6で回復)`, `${G.crew[p].name} wakes (4-6)`)) >= 4) { G.crew[p].status = 'ok'; say(L(`${G.crew[p].name}が意識を取り戻した。`, `${G.crew[p].name} comes to.`), 'good'); } });
  stepDone(n0);
  let result = checkBattleEnd();
  if (result) return result;
  if (b.freeRound) b.freeRound = false; else enemyPhase(false);
  if (G.phase !== 'battle') return afterBattle();
  result = checkBattleEnd(); if (result) return result;
  friendlyAll(0, 'friend', null);
  result = checkBattleEnd(); if (result) return result;
  randomEvent();
  if (G.phase !== 'battle') return afterBattle();
  return checkBattleEnd() || beginRound();
}
const hasHatch = p => p === 'C' || p === 'D' || p === 'A' || (p === 'G' && pz().gh) || (p === 'L' && pz().lh);
function afterBattle() { if (G.phase === 'postko') return debrief(); return { ended: true }; }
function restockRack(say1) {
  const d = G.day;
  const want = G.rackLoad || defaultRack(d.ammo);
  const r = {}; let left = 8;
  for (const k of AMMO) { r[k] = clamp(want[k] || 0, 0, Math.min(left, d.ammo[k])); left -= r[k]; }
  for (const k of ['HE', 'AP']) { const n = Math.min(left, d.ammo[k] - r[k]); r[k] += n; left -= n; }
  d.rack = r;
  if (say1) say(L('即応弾架に補充した。', 'Ready rack restocked.'));
}
// 故障の修理表: 2D6 + 技量8ごとに+1。10以上で修理、2-3 は破損
function tryRepair(what, p, helper) {
  const d = G.day;
  if (!d.jam[what]) return;
  const raw = d2(L(`${WEAPON_WORD(what)}の修理`, `Repair ${WEAPON_WORD(what)}`)), m = Math.floor((sk(p) + (helper ? sk(helper) : 0)) / 8), r = raw + m;
  J(L(`${WEAPON_WORD(what)}の修理: 2D6 = ${raw} ${sg(m)} = ${r}（10以上で修理、2-3 は破損）`, `Repair ${WEAPON_WORD(what)}: 2D6 = ${raw} ${sg(m)} = ${r} (10+ repaired, 2-3 broken)`));
  if (raw === 2 || r <= 3) { d.broken[what] = true; d.jam[what] = false; say(L(`修理できない。${WEAPON_WORD(what)}は今日はもう使えない。`, `Can't fix it. The ${WEAPON_WORD(what)} is out for the day.`), 'bad'); return; }
  if (r >= 10) { d.jam[what] = false; say(L('修理完了！ 撃てる。', 'Repaired! Ready to fire.'), 'good'); if (what === 'main' && !G.bb.load) G.bb.load = nextLoad(); }
  else say(L('修理は進まない。', 'The repair is not going well.'));
}
// ===== 13.0 敵の行動 =====
function enemyPhase(ambush) {
  const b = G.bb, d = G.day;
  if (b.units.length) { const w0 = pick(['A', 'G', 'L', 'D'].filter(q => alive(q))) || 'A'; stop(pick([L(`${crewN(w0)}「隊長、敵が動きます！」`, `${crewN(w0)}: "Sir, the enemy is moving!"`), L(`${crewN(w0)}「敵に動きあり！」`, `${crewN(w0)}: "Enemy movement!"`)]), pick([L('目を離すな', 'Keep watching'), L('よく見ておけ', 'Eyes on them')])); }
  for (const u of b.units.slice()) {
    if (G.phase !== 'battle' || !b.units.includes(u)) continue;
    const key = VEH(u.cls) ? 'veh' : u.cls === 'ATG' ? 'ATG' : INF(u.cls) ? 'inf' : 'lt';
    const T = GB.ENEMY[d.sc][key] || (key === 'lt' ? GB.ENEMY.A.lt : GB.ENEMY.B[key]);
    const raw = d2(L(`${unitLabel(u)}の行動`, `${unitLabel(u)} action`));
    let act = T[raw];
    const lightU = ['LW', 'MG', 'RECON'].includes(u.cls);
    if (act.endsWith('*')) act = ambush && raw !== 2 ? (lightU ? 'you' : 'lead') : 'none';
    if (act === 'you4') act = u.cls === 'TRUCK' ? 'none' : 'you';
    if (act === 'inf4') act = u.cls === 'TRUCK' ? 'none' : 'inf';
    const firingAt = b.acq && b.acq.id === u.id;
    if (act === 'any1') act = firingAt ? (u.facing === 0 ? 'you' : 'B') : 'anyx';
    if (act === 'any2') act = firingAt ? 'you' : 'anyx';
    if (act === 'lead') act = d.lead ? 'you' : 'anyx';
    if (act === 'LR') act = d6(L('左右(1-3 左、4-6 右)', 'Left/right (1-3 left, 4-6 right)')) <= 3 ? 'L' : 'R';
    if (u.cls === 'TRUCK' && act !== 'F' && act !== 'B' && act !== 'L' && act !== 'R') act = 'none';
    if (u.cls === 'ATG' && 'FLR'.includes(act)) act = 'none';
    if (u.disabled && 'FLRB'.includes(act)) act = 'none';
    if (act === 'you' && u.spot === 'hidden') act = 'none'; // 17.3 隠れた敵は自分の戦車を撃てない
    if (lightU && act === 'anyx') act = 'none';
    J(L(`${unitLabel(u)}の行動: 2D6 = ${raw}${ambush ? '（待ち伏せ）' : ''} → ${ACT_WORD(act)}`, `${unitLabel(u)} action: 2D6 = ${raw}${ambush ? ' (ambush)' : ''} → ${ACT_WORD(act)}`));
    if (act === 'none') { u.moving = false; continue; }
    if ('FLRB'.includes(act)) { enemyMove(u, act); if (b.units.includes(u)) { say(L(`${unitLabel(u)}${tagOf(u)}が${sectorName(u.sector)}・${rangeName(u.range)}へ動いた。`, `${unitLabel(u)}${tagOf(u)} moved to ${sectorName(u.sector)}, ${rangeName(u.range)} range.`)); checkAdvMG(u); } PAUSE(ack()); continue; }
    u.moving = false; u.firedLast = true;
    if (act === 'inf') enemyFireInf(u);
    else if (act === 'anyx') enemyFireTank(u);
    else if (act === 'you') { if (lightU) { say(L(`${unitLabel(u)}の銃弾が車体をたたく。`, `Bullets from the ${unitLabel(u)} rattle off the hull.`)); collateral(); } else fireAtYou(u); }
    PAUSE(ack());
  }
}
function loseArea(a) { const d = G.day; if (!a) return; if (a.id === d.map.exit) { d.vpLost += 10; d.lostEx++; } else { d.vpLost += 1; d.lostN++; } }
function enemyMove(u, dir) {
  const b = G.bb, i = sectorIdx(u.sector);
  if (dir === 'F') { if (u.range > 0) u.range--; else u.sector = GB.SECTORS[(i + 3) % 6]; }
  if (dir === 'B') {
    if (u.range < 2) u.range++;
    else {
      // 13.12 後ろ側（11、2+12、3）から出た敵は、来た区域へ戻る。その区域の支配を失う
      if (['11', '212', '3'].includes(u.sector)) { const a = G.day.map.areas[G.day.map.prev]; if (a) { a.left.push(u); if (a.us) loseArea(a); a.us = false; } }
      say(L(`${unitLabel(u)}${tagOf(u)}は戦場から退いた。`, `${unitLabel(u)}${tagOf(u)} has left the battlefield.`));
      markGone(u, 'out');
      b.units = b.units.filter(x => x !== u); if (b.acq && b.acq.id === u.id) b.acq = null; return;
    }
  }
  if (dir === 'L') u.sector = GB.SECTORS[(i + 5) % 6];
  if (dir === 'R') u.sector = GB.SECTORS[(i + 1) % 6];
  if (b.us[u.sector]) { delete b.us[u.sector]; say(L(`味方は${sectorName(u.sector)}から押し出された。`, `Friendly forces were pushed out of ${sectorName(u.sector)}.`), 'bad'); }
  if (u.spot !== 'none') u.spot = 'none';
  setFacingTerrain(u); u.moving = true;
  if (b.acq && b.acq.id === u.id) b.acq = null;
  delete b.enemyAcq[u.id];
}
function smokeMod2(u) { const n = smokeBetween(u); return n ? 1 + n : 0; } // 最初のマーカー -2、ほかは1つごとに -1
function enemyFireInf(u) {
  const d = G.day, s = stat(u);
  const T = s.inf; if (!T) return;
  if ((d.w.fog || d.w.fall) && u.range > 0) return;
  const R = r2(); let m = -smokeMod2(u);
  if (d.w.fog || d.w.fall) m -= 2;
  const ok = R.n === 12 || R.n + m >= T[u.range];
  J(L(`${unitLabel(u)}の射撃が味方の歩兵に当たるか: 2D6 = ${R.n} ${sg(m)} = ${R.n + m}、${T[u.range]}以上 → ${ok ? '1個分隊撃破' : 'なし'}`, `${unitLabel(u)} fires at friendly infantry: 2D6 = ${R.n} ${sg(m)} = ${R.n + m}, need ${T[u.range]}+ → ${ok ? 'one squad lost' : 'no effect'}`));
  if (ok) { d.squadsLost++; say(pick([L(`${unitLabel(u)}の射撃で味方の歩兵1個分隊がやられた。`, `Fire from the ${unitLabel(u)} wipes out a friendly infantry squad.`), L('「衛生兵！」 無線に叫び声が入る。歩兵分隊がやられた。', '"Medic!" Screams over the radio. An infantry squad is down.')]), 'bad'); }
}
const yearFireMod = () => G.y <= 1941 ? 2 : G.y === 1942 ? 1 : G.y === 1944 ? -1 : G.y >= 1945 ? -2 : 0;
function enemyFireTank(u) {
  const d = G.day, s = stat(u);
  if (!s.kill) return;
  if ((d.w.fog || d.w.fall) && u.range > 0) return;
  const need = s.kill[u.range]; if (need >= 99) return;
  const R = r2(); let m = yearFireMod();
  const sm = smokeBetween(u); if (sm > 1) m -= sm - 1;
  if (d.w.fog || d.w.fall) m -= 2;
  const ok = R.n >= 7 && R.n + m >= need;
  J(L(`${unitLabel(u)}の射撃が味方の戦車を倒すか: 2D6 = ${R.n} ${sg(m)} = ${R.n + m}、${need}以上（2-6 は外れ） → ${ok ? '撃破' : 'なし'}`, `${unitLabel(u)} fires at a friendly tank: 2D6 = ${R.n} ${sg(m)} = ${R.n + m}, need ${need}+ (2-6 miss) → ${ok ? 'destroyed' : 'no effect'}`));
  if (ok) { d.tanksLost++; say(pick([L(`僚車が${unitLabel(u)}に撃たれて炎上した！`, `A friendly tank is hit by the ${unitLabel(u)} and bursts into flames!`), L('無線が途切れた。隣の戦車から黒煙が上がっている。', 'The radio goes silent. Black smoke rises from the tank next to us.')]), 'bad'); }
  else say(L(`${unitLabel(u)}の砲弾が僚車をかすめた。`, `A round from the ${unitLabel(u)} grazes a friendly tank.`));
}
// 敵の砲（リー・T-35 は条件で砲が変わる）
function enemyGun(u) {
  const s = stat(u), b = G.bb;
  if (s.name === 'Lee') { const o = (sectorIdx(u.sector) - b.facing + 6) % 6; void o; if (!(u.facing === 0 && u.terr !== 'hull')) return Object.assign({}, s, s.alt); }
  if (s.name === 'T-35' && u.terr === 'hull') return Object.assign({}, s, s.alt);
  return s;
}
function fireAtYou(u) {
  const b = G.bb, d = G.day, t = pz(), w = d.w;
  const s = enemyGun(u);
  if (!s.hit) { collateral(); return; }
  if ((w.fog || w.fall) && u.range > 0) return;
  const base = s.hit[u.range]; if (base >= 99) return;
  const shots = s.twice ? 2 : 1;
  const dir = sectorClock(u.sector);
  stop(pick([L(`${dir}で閃光！ ${unitLabel(u)}がこっちを撃った！`, `Flash, ${dir}! The ${unitLabel(u)} fired at us!`), L(`${crewN('D')}「${dir}、${unitLabel(u)}の砲口がこっちを向いてる！」`, `${crewN('D')}: "${dir}, the ${unitLabel(u)}'s gun is pointing at us!"`), L(`${dir}から風を切る音が近づく。`, `A shriek closes in from ${dir}.`)]), L('来るぞ！', 'Incoming!'), 'warn');
  for (let k = 0; k < shots && G.phase === 'battle'; k++) {
    const acq = b.enemyAcq[u.id] || 0;
    let m = 0;
    if (t.fam === 'V' || t.fam === 'VI') m += 1;
    if (acq === 0 && VEH(u.cls)) m -= 2;
    m += accMod(acq, u.range);
    if (b.moving) m -= 3;
    const sm = smokeBetween(u); if (sm) m -= 1 + sm;
    if (w.fog || w.fall) m -= 2;
    b.enemyAcq[u.id] = Math.min(2, acq + 1);
    const R = r2(), r = R.n + m;
    const hit = R.n === 12 || (R.n > 2 && r >= base);
    J(L(`${unitLabel(u)}の弾が自分の戦車に当たるか: 2D6 = ${R.n} ${sg(m)} = ${r}、${base}以上 → ${hit ? '命中' : '外れ'}`, `${unitLabel(u)} to hit your tank: 2D6 = ${R.n} ${sg(m)} = ${r}, need ${base}+ → ${hit ? 'hit' : 'miss'}`));
    if (!hit) { say(pick([L('砲弾は頭上をかすめた。', 'The round whistles overhead.'), L('横の地面がえぐれた。外れだ。', 'The ground beside us erupts. A miss.'), L(`${crewN('A')}「今のは近かった……」`, `${crewN('A')}: "That was close..."`)]), 'warn'); continue; }
    stop(L('衝撃！ 車内が揺れた！', 'Impact! The tank shudders!'), L('どこだ！？', 'Where!?'), 'bad');
    const lr = d2(L('命中箇所', 'Hit location'));
    if (b.hull && lr <= 7) { say(L('砲弾は稜線に当たった！ 車体隠蔽に救われた。', 'The round hits the crest! Hull down saved us.'), 'good'); continue; }
    const loc = b.hull ? 'T' : lr >= 9 ? 'T' : lr >= 4 ? 'H' : 'X';
    if (loc === 'X') { b.thrown = true; b.moving = false; say(L('履帯に被弾！ 動けない！', 'Track hit! We can\'t move!'), 'bad'); continue; }
    const ref = loc === 'T' ? b.turret : b.facing;
    const o = (sectorIdx(u.sector) - ref + 6) % 6;
    const col = o === 0 ? 0 : o === 3 ? 2 : 1;
    let arm = (loc === 'T' ? t.tur : t.hull)[col];
    if (col > 0 && ((loc === 'T' && G.schurzen.T) || (loc === 'H' && G.schurzen.H))) arm += 1;
    stop(L(`${loc === 'T' ? '砲塔' : '車体'}${['正面', '側面', '背面'][col]}に当たった！ 抜かれたか！？`, `Hit on the ${loc === 'T' ? 'turret' : 'hull'} ${['front', 'side', 'rear'][col]}! Did it go through!?`), L('確認しろ', 'Check it'), 'bad');
    const P = r2(), pen = s.pen[u.range];
    let through = P.n + pen >= arm, note = '';
    if (P.a === 1 && P.b === 1) { through = false; note = L('（1のゾロ目は効果なし）', ' (double 1: no effect)'); }
    else if (P.a === 6 && P.b === 6) { const c = d6(L('決定的命中', 'Critical hit')); if (c >= [4, 5, 6][u.range]) { through = true; note = L('（決定的命中）', ' (critical hit)'); } }
    J(L(`装甲を貫通するか(${s.gun}砲、装甲${arm}): 2D6 = ${P.n} ${sg(pen)} = ${P.n + pen}${note} → ${through ? '貫通' : '弾いた'}`, `Penetration (${s.gun} gun, armor ${arm}): 2D6 = ${P.n} ${sg(pen)} = ${P.n + pen}${note} → ${through ? 'penetrated' : 'bounced'}`));
    if (through) {
      const part = loc === 'T' ? ['TF', 'TR', 'TR', 'TB', 'TL', 'TL'][o] : ['HF', 'HFR', 'HBR', 'HB', 'HBL', 'HFL'][o];
      say(L(`${dir}から${unitLabel(u)}の砲弾が${loc === 'T' ? '砲塔' : '車体'}を貫通した！`, `A round from the ${unitLabel(u)} (${dir}) has penetrated the ${loc === 'T' ? 'turret' : 'hull'}!`), 'bad');
      tankKO(part, s.gun, false);
      return;
    }
    say(pick([L(`ガン！ ${loc === 'T' ? '砲塔' : '車体'}に当たったが貫通せず。頭がしびれる。`, `CLANG! It hit the ${loc === 'T' ? 'turret' : 'hull'} but didn't go through. Heads ringing.`), L(`弾かれた！ ${crewN('A')}「神様！」`, `It bounced! ${crewN('A')}: "Thank God!"`)]), 'warn');
  }
}
// ===== 19.0 乗員の負傷 =====
// 負傷表: 8以上 かすり傷、7 気絶、6 軽傷、5 1週間療養、4 重傷(2D6-1週)、3 本国送還、2以下 戦死
//   注4「修正前の12は必ず戦死」は 2 の誤りと見て、修正前の 2 を必ず戦死にする（2026-12-06 決定）
function woundRoll(p, mod) {
  const m = G.crew[p], R = r2(), v = R.n === 2 ? 2 : R.n + mod;
  const k = v >= 8 ? 'near' : v === 7 ? 'uncon' : v === 6 ? 'light' : v === 5 ? 'out1' : v === 4 ? 'outD' : v === 3 ? 'home' : 'kia';
  J(L(`${POS_NAME[p]()} ${m.name}の負傷: 2D6 = ${R.n} ${sg(mod)} = ${v} → ${WOUND_WORD(k)}`, `${POS_NAME[p]()} ${m.name} wound: 2D6 = ${R.n} ${sg(mod)} = ${v} → ${WOUND_WORD(k)}`));
  return { k };
}
// gun: 戦車・自走砲・肉薄攻撃・地雷なら気絶がある
function applyWound(p, k, gunHit) {
  const m = G.crew[p], d = G.day;
  if (k === 'near' || k === 'light') return;
  if (k === 'uncon') { if (gunHit) { m.status = 'uncon'; say(L(`${POS_NAME[p]()} ${m.name}が気を失った。`, `${POS_NAME[p]()} ${m.name} is knocked unconscious.`), 'bad'); } return; }
  if (k === 'out1' || k === 'outD') {
    const wk = k === 'out1' ? 1 : Math.max(1, d2(L('療養の週数', 'Weeks to recover')) - 1);
    m.status = 'out'; say(L(`${POS_NAME[p]()} ${m.name}が負傷した（${wk}週間の療養）。`, `${POS_NAME[p]()} ${m.name} is wounded (out ${wk} week${wk === 1 ? '' : 's'}).`), 'bad');
    if (p === 'C') { d.woundsToday = true; G.cmdOutWeeks = wk; }
    else G.wounded.push({ pos: p, man: Object.assign({}, m, { status: 'ok' }), weeks: wk });
    return;
  }
  if (k === 'home') { m.status = 'home'; say(L(`${POS_NAME[p]()} ${m.name}が重傷を負い、本国へ送られる。`, `${POS_NAME[p]()} ${m.name} is badly wounded and sent home.`), 'bad'); if (p === 'C') d.woundsToday = true; return; }
  if (k === 'kia') { m.status = 'kia'; say(L(`${POS_NAME[p]()} ${m.name}が戦死した。`, `${POS_NAME[p]()} ${m.name} is killed.`), 'bad'); }
}
function tankKO(part, gunName, closeA) {
  const b = G.bb, d = G.day, t = pz();
  stop(pick([L('白い閃光と熱風。車内が煙で満ちる。「脱出！ 脱出だ！」', 'A white flash and a blast of heat. Smoke fills the tank. "Bail out! Bail out!"'), L(`金属の悲鳴。${crewN('A')}が叫ぶ。「やられた！ 出ろ！」`, `Screaming metal. ${crewN('A')} yells: "We're hit! Get out!"`)]), L('脱出！', 'Bail out!'), 'bad');
  const big = GB.BIG[gunName] || 0;
  // 戦車の爆発表: 2D6 + 修正 が 2 以下で爆発
  const em = (part[0] === 'H' ? -2 : 0) - ({ '85L': 1, '100L': 2, '122': 3, '122L': 3, '152s': 4, '152': 4 }[gunName] || 0);
  const er = d2(L('戦車の爆発', 'Tank explosion'));
  J(L(`戦車が爆発するか: 2D6 = ${er} ${sg(em)} = ${er + em}（2以下で爆発）`, `Tank explodes?: 2D6 = ${er} ${sg(em)} = ${er + em} (explodes on 2 or less)`));
  if (er + em <= 2) {
    say(L('弾薬に引火した。戦車は一瞬で吹き飛んだ。', 'The ammunition cooks off. The tank is blown apart in an instant.'), 'bad');
    POS.forEach(p => { G.crew[p].status = 'kia'; });
  } else {
    const mods = GB.HITMOD[part] || {};
    const gm = { '100L': 1, '122': 2, '122L': 2, '152s': 3, '152': 3 }[gunName] || 0;
    for (const p of POS) {
      if (G.crew[p].status !== 'ok' && G.crew[p].status !== 'uncon') continue;
      const mod = (mods[p] != null ? mods[p] : (mods._ || 0)) + gm + (closeA ? 1 : 0);
      const r = woundRoll(p, mod); G.crew[p].fate = r.k; applyWound(p, r.k, true);
    }
    const out = [], inside = [];
    for (const p of POS) {
      const m = G.crew[p];
      if (m.status === 'kia') continue;
      if (m.status === 'uncon' || m.fate === 'home') { inside.push(p); continue; }
      let bm = m.fate === 'outD' ? -3 : 0;
      if (t.fam === 'V') { if (p === 'L') bm -= 1; if (p === 'G') bm -= 2; }
      if (t.fam === 'VI' && p === 'L') bm -= 1;
      if ((t.fam === 'III' || t.fam === 'IV') && G.schurzen.T && (p === 'G' || p === 'L')) bm -= 1;
      const r = d2(L(`${m.name}の脱出`, `${m.name} bails out`));
      J(L(`${m.name}の脱出: 2D6 = ${r} ${sg(bm)} = ${r + bm}（3以上で脱出）`, `${m.name} bails out: 2D6 = ${r} ${sg(bm)} = ${r + bm} (escapes on 3+)`));
      if (r + bm >= 3) { out.push(p); const w = woundRoll(p, b.smokeOnTank ? -2 : 0); applyWound(p, w.k, false); } else inside.push(p);
    }
    PAUSE(L('誰が出られた！？', 'Who got out!?'));
    if (out.length) say(L(`脱出！ ${out.map(p => G.crew[p].name).join('、')}が車外へ飛び出した。`, `Bail out! ${out.map(p => G.crew[p].name).join(', ')} jump${out.length === 1 ? 's' : ''} clear.`));
    const rescued = [];
    for (const p of inside.slice()) {
      const res = out.find(x => G.crew[x].status === 'ok' && !G.crew[x].rescued); if (!res) break;
      G.crew[res].rescued = true;
      const rs = sk(res), w = woundRoll(res, rs >= 12 ? 2 : rs >= 6 ? 1 : 0); applyWound(res, w.k, false);
      if (G.crew[res].status === 'ok' || w.k === 'out1') { inside.splice(inside.indexOf(p), 1); rescued.push([res, p]); say(L(`${G.crew[res].name}が${G.crew[p].name}を引きずり出した。`, `${G.crew[res].name} drags ${G.crew[p].name} out.`), 'good'); }
    }
    PAUSE(L('燃えるか……', 'Will she burn...'));
    const br = d2(L('炎上表', 'Brew-up table'));
    J(L(`炎上するか: 2D6 = ${br}（${GB.BREW[t.fam]}以下で炎上）`, `Brew up?: 2D6 = ${br} (burns on ${GB.BREW[t.fam]} or less)`));
    if (br <= GB.BREW[t.fam]) {
      say(L('戦車が炎上した。', 'The tank brews up.'), 'bad');
      if (rescued.some(([x, y]) => x === 'C' || y === 'C')) d.medalBonus += 25;
      inside.forEach(p => { if (G.crew[p].status !== 'kia') { G.crew[p].status = 'kia'; say(L(`${G.crew[p].name}は戦車の中に残された。`, `${G.crew[p].name} is left inside the tank.`), 'bad'); } });
    } else if (inside.length) say(L('戦車は燃えなかった。中に残った乗員も助け出された。', 'The tank did not burn. The crew left inside were pulled out.'), 'good');
    POS.forEach(p => { delete G.crew[p].rescued; delete G.crew[p].fate; });
  }
  d.status = 'ko'; G.phase = 'postko'; G.lostTank = true; b.ended = true;
}
// 付随損害表
function collateral(harass) {
  const d = G.day, b = G.bb, r = d2(L('付随損害', 'Collateral damage'));
  if (b.hatch.C) d.cmdExposedColl = true;
  if (r <= 7) return;
  if (r === 11) { if (G.aamg && !d.broken.aa) { d.broken.aa = true; say(L('対空機銃がやられた。', 'The AA MG is knocked out.'), 'warn'); } return; }
  if (r === 9) {
    const k = d6(L('割れたペリスコープ', 'Cracked periscope'));
    if (k === 6) { d.broken.sight = true; say(L('照準器が割れた！ 主砲は近距離しか撃てない。', 'The gunsight is cracked! Main gun: close range only.'), 'bad'); return; }
    const p = ['D', 'A', 'G', 'L', 'C'][k - 1]; G.crew[p].periscope = false; say(L(`${POS_NAME[p]()}のペリスコープが割れた。`, `The ${POS_NAME[p]().toLowerCase()}'s periscope is cracked.`), 'warn'); return;
  }
  const k = d6(L('けがをするかもしれない乗員', 'Crewman who may be hurt'));
  const p = ['D', 'A', 'G', 'L', 'C', 'C'][k - 1];
  if (b.hatch[p] && alive(p)) {
    const lo = b.lastOrders && b.lastOrders[p];
    const wm = (lo && (lo.act === 'aa' || lo.act === 'sub') ? 1 : 0) + (harass ? -1 : 0);
    const w = woundRoll(p, wm);
    if (w.k === 'near') say(L(`${G.crew[p].name}のすぐ横を銃弾が抜けた。`, `A bullet passes right by ${G.crew[p].name}.`), 'warn');
    else if (w.k === 'light' || w.k === 'uncon') { say(L(`${G.crew[p].name}が軽傷を負った。`, `${G.crew[p].name} is lightly wounded.`), 'warn'); if (p === 'C') d.woundsToday = true; }
    else applyWound(p, w.k, false);
  }
}
// ===== 15.0 ランダムイベント =====
function randomEvent() {
  const b = G.bb, d = G.day;
  let e = GB.EVENTS[d.sc][d2(L('ランダムイベント', 'Random event'))];
  const mv0 = b.moving;
  if (e === 'adv10') e = d6(L('味方の前進か敵の砲撃', 'Friendly advance or enemy artillery')) <= 3 ? 'fadv' : 'eart';
  J(L(`ランダムイベント → ${EVENT_WORD(e)}`, `Random event → ${EVENT_WORD(e)}`));
  if (e === 'time') spend(15);
  else if (e === 'fart') friendlyAll(0, 'art', L('味方の砲兵が敵陣を耕している。', 'Friendly artillery pounds the enemy positions.'));
  else if (e === 'eart') { const r = d2(L('敵の砲撃の損害', 'Enemy artillery losses')); const n = r <= 7 ? 1 : r <= 10 ? 2 : 3; d.squadsLost += n; say(L(`敵の砲撃！ 歩兵${n}個分隊がやられた。`, `Enemy artillery! ${n} infantry squad${n === 1 ? '' : 's'} lost.`), 'bad'); collateral(); }
  else if (e === 'mine') {
    if (b.moving) {
      const r = d2(L('地雷原', 'Minefield'));
      if (r <= 4) { d.tanksLost++; say(L('僚車が地雷を踏んだ。', 'A friendly tank hits a mine.'), 'bad'); }
      else if (r === 5) {
        b.thrown = true; b.moving = false; d.disabled = true; say(L('地雷だ！ 履帯をやられた！ この戦闘が終わったら今日は戦えない。', 'Mine! The track is wrecked! We\'re out for the day once this battle ends.'), 'bad');
        const c = d2(L('地雷の乗員への影響', 'Mine effect on crew'));
        if (c <= 3) applyWound('D', woundRoll('D', -3).k, true); else if (c === 4) applyWound('A', woundRoll('A', -3).k, true);
      }
    }
  }
  else if (e === 'close') closeAssault();
  else if (e === 'har') {
    say(L('どこからか小銃弾が飛んでくる。', 'Rifle fire comes in from somewhere.'));
    const allAdv = !GB.SECTORS.some(s => !b.us[s] && ![0, 1, 2].every(r => b.advFire[zoneKey(s, r)]));
    const noNear = !b.units.some(u => ['LW', 'MG', 'RECON'].includes(u.cls) && u.range < 2);
    collateral(allAdv || noNear);
  }
  else if (e === 'fadv') {
    const nb = s => [GB.SECTORS[(sectorIdx(s) + 1) % 6], GB.SECTORS[(sectorIdx(s) + 5) % 6]];
    const q = GB.SECTORS.find(s => !b.us[s] && !b.units.some(u => u.sector === s) && nb(s).some(x => b.us[x]));
    if (q) { b.us[q] = true; say(L(`味方が${sectorName(q)}へ進出した。`, `Friendly forces advance into ${sectorName(q)}.`), 'good'); }
    else { const u = b.units.find(x => nb(x.sector).some(s => b.us[s])); if (u && friendlyRoll(u, 0, 'friend')) { say(L(`味方が${unitLabel(u)}を撃破した。`, `Friendly forces destroy the ${unitLabel(u)}.`), 'good'); killByFriend(u); } }
  }
  else if (e === 'rein') { const n = d.sc === 'A' ? 1 : 2; let k = 0; for (let i = 0; i < n; i++) { const nu = placeUnit(activate(), b.area); if (nu) { k++; checkAdvMG(nu); } } if (k) say(L(`敵の増援が${k}隊現れた。`, `${k} enemy reinforcement${k === 1 ? '' : 's'} appear${k === 1 ? 's' : ''}.`), 'bad'); }
  else if (e === 'eadv') {
    const nb = s => [GB.SECTORS[(sectorIdx(s) + 1) % 6], GB.SECTORS[(sectorIdx(s) + 5) % 6]];
    const cand = GB.SECTORS.filter(s => b.us[s] && b.units.some(u => nb(s).includes(u.sector) || u.sector === s));
    if (cand.length) { const s = cand.length > 1 ? cand[d6(L('左右', 'Left/right')) <= 3 ? 0 : 1] : cand[0]; delete b.us[s]; say(L(`味方が${sectorName(s)}から後退した。`, `Friendly forces fall back from ${sectorName(s)}.`), 'bad'); }
  }
  else if (e === 'flank') friendlyAll(0, 'flank', L('味方が側面へ回り込んだ。', 'Friendly units swing around the flank.'));
  if (['eart', 'close', 'har', 'fadv', 'rein', 'eadv'].includes(e) || (e === 'mine' && mv0)) PAUSE(ack());
}
// 15.1 肉薄攻撃
function closeAssault() {
  const b = G.bb, d = G.day, t = pz();
  const s = GB.sectorOf(d2(L('肉薄攻撃のセクター', 'Close assault sector')));
  if (b.us[s]) return;
  b.close = s;
  stop(pick([L(`${sectorClock(s)}の茂みで人影が動いた。火炎瓶だ！`, `A figure moves in the bushes, ${sectorClock(s)}. Molotov cocktail!`), L(`${crewN('D')}「${sectorClock(s)}、すぐそばに歩兵が！ 地雷を抱えています！」`, `${crewN('D')}: "${sectorClock(s)}, infantry right on top of us! They've got a mine!"`)]), L('撃て！', 'Fire!'), 'bad');
  let used = false, killed = false;
  // 機関銃（そのゾーンへ向いているもの）
  const guns = [];
  if (pz().coax && !d.jam.coax && !d.broken.coax && alive('G') && GB.SECTORS[b.turret] === s) guns.push(['coax', 'G']);
  if (!d.jam.bow && !d.broken.bow && alive('A') && !b.hull && GB.SECTORS[b.facing] === s) guns.push(['bow', 'A']);
  if (G.aamg && !d.jam.aa && !d.broken.aa && alive('C') && b.hatch.C) guns.push(['aa', 'C']);
  if (guns.length && d.mg > 0) {
    const [kind, p] = guns.sort((x, y) => sk(y[1]) - sk(x[1]))[0];
    d.mg--; used = true;
    const need = sk(p) >= 12 ? 8 : sk(p) >= 6 ? 9 : 10;
    const r = d2(L(`${WEAPON_WORD(kind)}で肉薄攻撃を撃つ`, `${WEAPON_WORD(kind)} vs close assault`));
    J(L(`${WEAPON_WORD(kind)}で肉薄攻撃を撃つ: 2D6 = ${r}、${need}以上`, `${WEAPON_WORD(kind)} vs close assault: 2D6 = ${r}, need ${need}+`));
    if (r >= need) killed = true;
  }
  if (!killed && t.nvtw && d.nvtw > 0 && (alive('C') || alive('L'))) {
    d.nvtw--; used = true;
    const r = d2(L('近接防御兵器', 'Close defense weapon'));
    J(L(`近接防御兵器: 2D6 = ${r}、11以上`, `Close defense weapon: 2D6 = ${r}, need 11+`));
    if (r >= 11) killed = true;
  }
  if (killed) { d.vpTank += 1; G.totalVP += 1; d.ko.CLOSE = (d.ko.CLOSE || 0) + 1; b.close = null; say(L('肉薄してきた歩兵を倒した！ 勝利点+1。', 'The assaulting infantry is cut down! +1 VP.'), 'good'); return; }
  const R = r2();
  const o = (sectorIdx(s) - b.facing + 6) % 6;
  let m = (G.y <= 1941 ? -2 : G.y === 1942 ? -1 : G.y >= 1945 ? 1 : 0) + (d.lead ? 1 : 0) + (b.advFire[zoneKey(s, 0)] ? -4 : 0) + ([2, 3, 4].includes(o) ? 1 : 0) + (used ? -1 : 0) + (t.caMod || 0);
  const hit = R.n === 12 || R.n + m >= GB.CLOSE_TOHIT[d.sc];
  J(L(`肉薄攻撃が当たるか: 2D6 = ${R.n} ${sg(m)} = ${R.n + m}、${GB.CLOSE_TOHIT[d.sc]}以上 → ${hit ? '命中' : '外れ'}`, `Close assault to hit: 2D6 = ${R.n} ${sg(m)} = ${R.n + m}, need ${GB.CLOSE_TOHIT[d.sc]}+ → ${hit ? 'hit' : 'miss'}`));
  b.close = null;
  if (!hit) { say(L('爆発は車体の脇で起きた。助かった！', 'The blast goes off beside the hull. Saved!'), 'warn'); return; }
  const e = d2(L('肉薄攻撃の効果', 'Close assault effect')) + (G.y <= 1941 ? -3 : G.y === 1942 ? -2 : G.y === 1943 ? -1 : 0);
  if (e >= 8) { say(L('爆薬が車体に食い込んだ！', 'The charge tears into the hull!'), 'bad'); tankKO(['HF', 'HFR', 'HBR', 'HB', 'HBL', 'HFL'][o], 'CA', true); }
  else { b.thrown = true; b.moving = false; d.disabled = true; say(L('爆発で走行装置をやられた！ 動けない。この戦闘が終わったら今日は戦えない。', 'The blast wrecks the running gear! We can\'t move. Out for the day once this battle ends.'), 'bad'); }
}
// 19.3 戦闘のあとすぐ補充する（30分）。車長は別
function replaceCrew() {
  let any = false;
  for (const p of POS) { const m = G.crew[p]; if (m.subFor) { m.rating = m.origRating; delete m.origRating; delete m.subFor; const w = G.crew.A; G.crew.A = m; G.crew[p] = w; } }
  for (const p of POS) if (p !== 'C' && ['kia', 'out', 'home'].includes(G.crew[p].status)) {
    const tmp = G.crew[p].status === 'out';
    G.crew[p] = newMan(tmp ? Math.max(0, d6(L('仮の補充兵', 'Temporary replacement')) - (G.y >= 1945 ? 1 : 0)) : rollSkill(L(`${POS_NAME[p]()}の補充兵`, `${POS_NAME[p]()} replacement`)));
    if (tmp) G.crew[p].temp = true;
    G.crew[p].periscope = true; any = true;
    say(L(`補充兵 ${G.crew[p].name} が${POS_NAME[p]()}として乗り込む（技量${G.crew[p].rating}）。`, `Replacement ${G.crew[p].name} climbs in as ${POS_NAME[p]().toLowerCase()} (rating ${G.crew[p].rating}).`));
  }
  if (any) spend(30);
}
// 19.22 無線手が負傷者の席へ移る（操縦手の席以外は技量が半分）
function swapAssistant(p) {
  const a = G.crew.A, w = G.crew[p];
  a.origRating = a.rating; a.subFor = p;
  if (p !== 'D') a.rating = Math.floor(a.rating / 2);
  G.crew[p] = a; G.crew.A = w;
  say(L(`${a.name}が${POS_NAME[p]()}の席に移った。`, `${a.name} moves to the ${POS_NAME[p]().toLowerCase()}'s seat.`), 'warn');
}
function checkBattleEnd() {
  const b = G.bb, d = G.day;
  if (G.phase === 'postko') return debrief();
  if (G.phase !== 'battle') return null;
  if (b.left) return { left: true };
  if (b.units.length) return null;
  if ((b.offBoard || []).length && !b.replaced) {
    b.replaced = true; const back = b.offBoard; b.offBoard = [];
    let k = 0;
    for (const u of back) {
      const nu = placeUnit(u.cls, b.area); if (!nu) continue;
      nu.type = u.type; nu.shown = u.shown; nu.identified = u.identified; nu.disabled = !!u.disabled; if (nu.disabled) nu.moving = false; k++;
    }
    if (k) { say(L('押し出した敵が戻ってきた。', 'The enemy we pushed out is back.'), 'warn'); return null; }
  }
  say(L('敵影なし。この区域の戦闘は終わった。', 'No enemy in sight. The battle for this area is over.'), 'head');
  // 故障の修理表の注: 戦闘のあとは、壊れなければ直る（2-3 で破損）
  for (const k of ['main', 'coax', 'bow', 'aa']) if (d.jam[k]) { if (d2(L(`戦闘後の修理(${WEAPON_WORD(k)})`, `After-battle repair (${WEAPON_WORD(k)})`)) <= 3) { d.broken[k] = true; say(L(`${WEAPON_WORD(k)}は直らなかった。今日はもう使えない。`, `The ${WEAPON_WORD(k)} could not be fixed. Out for the day.`), 'bad'); } d.jam[k] = false; }
  G.phase = d.sc === 'C' ? 'ca' : 'move';
  const m = d.map, a = m.areas[b.areaId];
  d.freeCheck = true;
  restockRack();
  replaceCrew();
  if (b.assist) { spend(30); b.assist = false; b.bogged = false; say(L('味方の手を借りて、スタックから抜け出した（30分）。', 'With help from friendly units, we got unstuck (30 min).')); }
  if (['kia', 'out', 'home'].includes(G.crew.C.status)) { say(L('車長を失い、戦車は後方へ下がった。', 'With the commander lost, the tank pulls back.'), 'bad'); return debrief(); }
  // 11.11 履帯が切れた戦車は、その日はもう戦えない。乗員は戦車を捨てる（負傷表を振る）
  if (b.thrown || d.disabled) {
    if (b.thrown && !d.disabled) {
      say(L('履帯が切れた戦車を捨てて、乗員は後方へ下がる。', 'The crew abandons the tank with its thrown track and falls back.'), 'bad');
      for (const p of POS) if (alive(p)) { const w = woundRoll(p, 0); applyWound(p, w.k, false); }
    } else say(L('この戦車は今日はもう戦えない。', 'This tank is out of action for the day.'), 'bad');
    d.status = d.status === 'ok' ? 'disabled' : d.status;
    b.ended = true;
    return debrief();
  }
  b.ended = true;
  if (d.sc === 'C') { const h = d6(L('次の戦闘までの時間', 'Time until next battle')); spend(h * 60); say(L(`${h}時間、敵は来なかった。`, `No enemy for ${h} hour${h === 1 ? '' : 's'}.`)); return dayEndCheck() || { cleared: true }; }
  return capture(a) || { cleared: true };
}
// 20.4 反撃: 15分ごとに戦闘の判定
function caTick() {
  const d = G.day;
  spend(15);
  const ar = d.map.areas[d.map.cur];
  const res = rollResistance(ar), need = GB.COMBAT_NEED[res];
  const mod = ar.t === 'U' ? 1 : ar.t === 'R' ? -1 : 0;
  const r = d2(L('反撃の判定', 'Counterattack check'));
  if (r + mod >= need) { ar.res = res; return startBattle(ar, null); }
  say(L(`${clock(d.time)}　15分待機。敵の反撃なし。`, `${clock(d.time)}  Waited 15 minutes. No counterattack.`));
  return dayEndCheck();
}
// ===== 4.9 夕方 =====
function debrief() {
  const d = G.day, t = pz();
  G.phase = 'debrief';
  const mult = GB.MULT[d.sc];
  const your = d.vpTank * mult[0], fr = d.vpFriend * mult[0] - 5 * d.tanksLost - 3 * d.squadsLost;
  const terr = d.vpArea * mult[1] - d.vpLost * mult[2];
  const total = your + fr + terr;
  const cLost = ['kia', 'home'].includes(G.crew.C.status);
  const cOut = G.crew.C.status === 'out';
  const ko = d.status === 'ko';
  const win = total > 0 && !ko && !cLost && !cOut;
  const res = { your, fr, terr, total, win, promoted: false, medal: null, ko, improved: [] };
  say(L(`── 夕方の報告。戦車の戦果${your}、味方${fr}、地域${terr}、合計${total}点。今日は${win ? '勝ち' : '負け'}。`, `── Evening report. Your tank ${your}, friendly units ${fr}, territory ${terr}, total ${total} VP. Today was a ${win ? 'win' : 'loss'}.`), 'evening');
  const idAt = G.pz;
  const crewSnap = POS.map(p => { const m = G.crew[p]; return { pos: p, name: m.name, rating: m.rating, status: m.status }; });
  // 昇進（選択ルール1）: 戦車の撃破の点。勝てば +5、負ければ -5。1か月に1回
  G.promoVP += d.vpTank + (win ? 5 : -5);
  const tag = G.y * 12 + G.m;
  if (!cLost && G.rank < 5 && G.promoVP >= (G.rank + 1) * 100 && G.promoMonth !== tag) { G.rank++; G.promoMonth = tag; res.promoted = true; say(L(`昇進！ 今日からあなたは${GB.RANKS[G.rank]}だ。`, `Promoted! From today you are a ${GB.RANKS[G.rank]}.`), 'good'); }
  // 勲章（選択ルール2）: 1週に1回
  const wk = G.y * 100 + G.m * 5 + G.w;
  if (!cLost && G.medalWeek !== wk) {
    const m = 2 * d.vpTank + d.vpFriend + d.vpArea + d.medalBonus + (G.rank >= 2 ? 5 : 0) + (d.cmdExposedColl ? 5 : 0) + (d.woundsToday ? 10 : 0) + (d.wasLead ? 5 : 0);
    const r0 = d2(L('勲章', 'Decoration')), v = r0 * 10 + m;
    J(L(`勲章: 2D6×10 = ${r0 * 10} ${sg(m)} = ${v}（200以上）`, `Decoration: 2D6×10 = ${r0 * 10} ${sg(m)} = ${v} (200+)`));
    const ok = GB.MEDALS.slice().reverse().filter(([n]) => v >= n);
    const pickM = ok.find(([, nm]) => !G.medals.includes(nm));
    if (pickM) { G.medals.push(pickM[1]); res.medal = pickM[1]; G.medalWeek = wk; say(L(`${pickM[1]}が授与された。`, `Awarded the ${GB.medalName(pickM[1])}.`), 'good'); }
  }
  // 7.2 技量の向上
  for (const p of POS) {
    const man = G.crew[p];
    if (man.status === 'ok' || man.status === 'uncon') { man.status = 'ok'; man.days++; if (man.rating < 12 && d2(L(`${man.name}の技量の向上（${man.rating}より上）`, `${man.name} improves (over ${man.rating})`)) > man.rating) { man.rating++; res.improved.push(p); say(L(`${POS_NAME[p]()} ${man.name}の技量が上がった（${man.rating}）。`, `${POS_NAME[p]()} ${man.name} improves (rating ${man.rating}).`), 'good'); } }
  }
  G.journal.push({ date: dateText(), sc: d.sc, total, win, ko, kills: Object.values(d.ko).reduce((a, b) => a + b, 0) });
  if (ko) { G.pz = rollPanzer(); rollFittings(); say(L(`新しい戦車が届く: ${pz().name}。`, `A new tank arrives: ${pz().name}.`)); }
  if (cOut) { G.cmdOut = G.cmdOutWeeks || 1; G.crew.C.status = 'ok'; say(L(`車長は負傷して${G.cmdOut}週間療養する。`, `The commander is wounded and out for ${G.cmdOut} week${G.cmdOut === 1 ? '' : 's'}.`), 'warn'); }
  if (cLost) {
    if (G.crew.C.status === 'kia') G.over = { win: false, why: L('車長は戦死した。', 'The commander has been killed.'), canContinue: true };
    else G.over = { win: true, why: L('車長は重傷で本国へ送られた。あなたの戦争はここで終わった。生きて帰れたのだから、勝ちだ。', 'The commander was badly wounded and sent home. Your war ends here. You made it home alive — that is a win.'), canContinue: true };
    G.phase = 'over';
  }
  G.pending = 'extra';
  res.report = {
    date: dateText(), tankName: G.tankName, model: GB.PZ[idAt].name, sc: d.sc, res: d.res, board: d.board, weather: weatherText(d.w), crew: crewSnap, rank: G.rank, promoted: res.promoted, medal: res.medal, totalVP: G.totalVP,
    rise: d.rise, set: d.set, start: d.start, end: d.time, ammo: Object.assign({}, d.ammo), mg: d.mg, mp40: d.mp40, grenades: d.grenades, periscopes: d.periscopes, sd: d.sd, nvtw: d.nvtw,
    ko: d.ko, fko: d.fko, fortT: d.fortT, fortF: d.fortF, areas: d.areas, exits: d.exits, lostN: d.lostN, lostEx: d.lostEx, tanksLost: d.tanksLost, squadsLost: d.squadsLost,
    your, fr, terr, total, mult, koed: ko, win, breakdown: d.status === 'breakdown', lead: !!d.wasLead, schurzen: Object.assign({}, G.schurzen), aamg: G.aamg,
  };
  return { debrief: res };
}
function continueAsReplacement() {
  G.crew.C = newMan(rollSkill(L('新しい車長', 'New commander'))); G.over = null; G.phase = 'week'; G.totalVP = 0; G.promoVP = 0; G.rank = 0;
  say(L(`新しい車長 ${G.crew.C.name} が着任した。戦争はまだ続く。`, `New commander ${G.crew.C.name} takes over. The war goes on.`));
}
function setDice(a) { DICE = a ? a.slice() : null; }
const ENGINE = { unitName, unitLabel, CLS_WORD, setJudge, setLoad, advMarkers, setPause, newCampaign, nextWeek, opCheck, opArt, opAir, opResupply, opEnter, resolveRound, beginRound, caTick, debrief, continueAsReplacement, requestTank, takeTank, rollFittings, setLogger, pz, gun, neighbors, enterTime, get G() { return G; }, set G(v) { G = v; }, checkBattleEnd, hitChance, smokeBetween, sectorClock, capacity, crewSum, hasHatch, stat, setDice, weatherText, AMMO };
if (typeof module !== 'undefined') module.exports = ENGINE;
