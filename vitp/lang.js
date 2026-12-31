// 太平洋の覇者 - 言語の切り替え（日本語 / English）（2026-12-30）
// ゲームの処理には手を入れず、画面に出た日本語を英語に置き換える（サン・ナゼール・海の戦いの lang.js と同じやり方）
//   - 言語: ?lang=en|ja → 保存した言語（localStorage 'vitpLang'）→ 日本語
//   - 英語のとき、画面の文字の変化を見張って置き換える。アラート・確認も置き換える
//   - 名前（艦の名前など）を挟んだ文は、名前の場所を印にして、文ごとに訳す（語順を英語にするため）
//   - 日本語に戻すときは、元の文字に戻す（ゲームは続けたまま）
(function () {
'use strict';

const TOK = n => '' + n + '';
const TOKRE = /(\d+)/g;
const JP = /[぀-ヿ一-鿿！-｠　-〿]/;

// ===== 地名（data.js の ja → name） =====
const AREA = {};
if (window.VITP_DATA) {
  const D = window.VITP_DATA;
  for (const k in D.SEAS) AREA[D.SEAS[k].ja] = D.SEAS[k].name;
  for (const k in D.PORTS) AREA[D.PORTS[k].ja] = D.PORTS[k].name;
}
const AREAID = {};
if (window.VITP_DATA) { const D = window.VITP_DATA; for (const k in D.SEAS) AREAID[k] = D.SEAS[k].name; for (const k in D.PORTS) AREAID[k] = D.PORTS[k].name; }
const area = s => (AREA[s] != null ? AREA[s] : AREAID[s] != null ? AREAID[s] : tr(s));
const side = s => ({ '日本': 'Japan', '連合軍': 'Allies', '連合': 'Allies', 'あなた': 'you' }[s] || s);

// ===== 文全体が一致したときの訳 =====
const EXACT = {
  '太平洋の覇者': 'Victory in the Pacific',
  '哨': 'P', '襲': 'R', '予': 'M',
  '太平洋の覇者 — あなたは連合軍': 'Victory in the Pacific — You are the Allies',
  '速さ': 'Speed', 'ゆっくり': 'Slow', 'ふつう': 'Normal', 'はやい': 'Fast', 'すぐ': 'Instant',
  'ズーム': 'Zoom', 'ぴったり': 'Fit', '駒を隠す': 'Hide pieces', '駒を出す': 'Show pieces',
  '観戦': 'Watch AI vs AI', '観戦をやめる': 'Stop watching', '行動ログ': 'Action log', '沈んだ艦': 'Losses',
  '保存': 'Save', '読み込み': 'Load', '新しく始める': 'New game',
  '連合軍': 'Allies', '日本': 'Japan', 'あなた': 'you', '駒の一覧を出す・しまう': 'Show / hide the unit list',
  '港・海域': 'Ports & sea areas', '艦船一覧': 'Units', '移動先': 'Destination', '決めた動き': 'Planned moves',
  '帰還': 'Return to port', '修理': 'Repair', '戦闘': 'Battle', '連合軍（あなた）': 'Allies (you)',
  '写す': 'Copy', '写した': 'Copied', '閉じる': 'Close',
  '沈んだ艦・失った駒（ターンごと・場所ごと）': 'Ships sunk and units lost (by turn and place)',
  // 決めごとの名前
  '哨戒の移動': 'Patrol movement', '基地航空隊を置く': 'Place land-based air', '上陸部隊の移動': 'Amphibious movement',
  '襲撃の移動': 'Raid movement', '潜水艦を出す': 'Deploy submarines', '港へ帰す': 'Return to port',
  '戻ってくる部隊の港': 'Port for returning units', '除く艦を選ぶ': 'Choose a ship to remove', '昼か夜か': 'Day or night',
  '夜に撃つ空母': 'Carriers firing at night', '撃つ相手': 'Targets', '退くかどうか': 'Retreat or stay', '追撃': 'Pursuit',
  '追撃を続けるか': 'Continue the pursuit?', '組を分けるか': 'Split the groups?', '港への空襲': 'Air raids on ports', '上陸': 'Landing',
  '真珠湾：退くかどうか': 'Pearl Harbor: retreat or stay', '潜水艦の攻撃': 'Submarine attack', '戦う海域の順': 'Order of battles',
  '真珠湾攻撃部隊': 'Pearl Harbor strike force', '真珠湾に残るか': 'Stay at Pearl Harbor?', '真珠湾の相手': 'Pearl Harbor targets', '特攻': 'Kamikaze',
  // 上の帯・右の欄
  '終わり': 'Game over', 'ゲーム終わり': 'Game over',
  '日本が考えています…': 'Japan is thinking…', '連合軍（AI）が考えています…': 'The Allied AI is thinking…',
  '港・海域のボタンか、地図の駒を押すと、そこの駒が出ます。': 'Click a port or sea-area button, or a piece on the map, to see the units there.',
  '実行': 'Go', '取り消し': 'Cancel', '解除': 'Clear', '全艦選択': 'Select all',
  '帰還待ち（戦闘のあとで港へ）': 'Waiting to return (to port after combat)',
  '沈没': 'Sunk', '除いた': 'Removed', '失った': 'Lost', '撃沈': 'Sunk', '行動不能': 'Disabled', '外れ': 'Miss',
  '撃たない': 'Holds fire', '哨戒': 'Patrol', '襲撃': 'Raid', '潜水艦': 'Submarine', '―': '―',
  '先に艦を選びます。': 'Select ships first.', '地図の光っている海域を押して選びます。': 'Click a highlighted sea area on the map.',
  '艦と移動先を選んでから「実行」': 'Select ships and a destination, then press "Go"',
  'まだありません。動かさない艦は港に残ります。': 'None yet. Ships you do not move stay in port.', 'やめる': 'Undo',
  'この港の艦は、全部動かすと決めました。ほかの港を選ぶか、一番下のボタンで終えます。': 'Every ship in this port is planned to move. Choose another port, or finish with the button at the bottom.',
  '動かせる艦がいる港を選びます。': 'Choose a port with ships that can move.',
  '修理する（動かない）': 'Repair (does not move)',
  '哨戒は2海域まで。2海域動くと速力の判定があり、失敗すると襲撃になります。哨戒の艦がいる海域は、ターンの終わりに支配できます。':
    'Patrollers move up to 2 areas. Moving 2 areas needs a speed roll; if it fails, the ship becomes a raider. A sea area with patrolling ships can be controlled at the end of the turn.',
  '米国の艦は3海域まで（3海域で速力の判定）、英国・豪蘭は2海域まで（2海域で判定）。失敗すると港へ戻ります。襲撃の艦は海域の支配になりません。':
    'US ships move up to 3 areas (speed roll at 3 areas); British, Australian and Dutch ships up to 2 (roll at 2). A failed roll sends the ship back to port. Raiders do not control sea areas.',
  '上陸部隊は2海域まで。戦いの後、敵の基地へ上陸すると、その基地を取ります。': 'Amphibious units move up to 2 areas. After combat, landing at an enemy base captures it.',
  '画面の真ん中の窓で、修理する艦を決めます。': 'Choose the ships to repair in the window in the middle of the screen.',
  '損害を受けた艦を、港の修理の点で直せます（11章）。点は港ごとの1ターンの合計で、何隻かに分けて使えます。':
    "Damaged ships can be repaired with the port's repair points (section 11). The points are each port's total per turn and can be split among several ships.",
  '修理する艦は、このターンは動けません（11.4）。決めたら「次へ」で哨戒の移動に進みます。':
    'Ships being repaired cannot move this turn (11.4). When you are done, press "Next" to go on to patrol movement.',
  '次へ（哨戒の移動）': 'Next (patrol movement)', '次へ': 'Next',
  '置ける駒（一つ選ぶ）': 'Units you can place (choose one)', '置く海域': 'Area to place in',
  '駒と海域を選んでから「実行」': 'Select a unit and an area, then press "Go"',
  '基地航空隊を一つ選び、置く海域を選んで「実行」。置けるのは味方の港・基地が面している海域だけです（12.13）。日本と一つずつ交代で置きます。':
    'Choose one land-based air unit and the area to place it in, then press "Go". It can only go in a sea area next to a friendly port or base (12.13). You and Japan place them one at a time, in turn.',
  'もう置かない': 'Place no more', '出さない': 'Do not deploy', 'これで決める': 'Confirm',
  '帰れる所：近くの味方の基地と、どこからでも行ける味方の大きな港': 'Can return to: nearby friendly bases, and friendly major ports (reachable from anywhere)',
  'やり直し': 'Redo', '近くの基地': 'Nearby bases', '大きな港': 'Major ports',
  '画面の真ん中の窓で、帰る港を選びます。': 'Choose the ports to return to in the window in the middle of the screen.',
  '除く': 'Remove', '登場表のとおり、イギリスの艦を除きます。一つ選びます。': 'As the arrival schedule says, a British ship is withdrawn. Choose one.',
  'しない': 'No', '上陸しない': 'Do not land',
  '昼に撃てる駒がないので、自動で夜を選びます。': 'No units can fire by day, so night is chosen automatically.',
  '昼は航空で、夜は砲撃で撃ちます。両軍が選び、違えばサイコロで決めます（7.3）。': 'By day units fire with aircraft, by night with guns. Both sides choose; if they differ, a die roll decides (7.3).',
  '昼（航空）: あなた': 'Day (air): you', '夜（砲撃）: あなた': 'Night (guns): you', '／ 日本': '/ Japan', '昼': 'Day', '夜': 'Night',
  '夜の戦いで砲撃を使う空母を、先に言います（7.421）。使う空母の行を押します（黄色の枠が選べる空母、白い枠が使う空母）。':
    "First declare which carriers will use their guns in the night action (7.421). Click a carrier's row (yellow frame = can be chosen, white frame = will fire).",
  '撃つ艦を選ぶ': 'Choose a firing ship', '攻撃ボタンを押してください': 'Press "Attack"', '攻撃': 'Attack',
  '空襲': 'Air raid', '昼（航空で撃つ）': 'Day (air strikes)', '夜（砲撃で撃つ）': 'Night (gunfire)',
  '白い枠の駒が、今撃つ駒です（自動で順に選ばれます）。相手の駒を押すと決まって、次の駒に移ります。決めた相手を変える時は、その駒を押してから相手を押します。全部決めると「攻撃」が押せます。':
    'The unit with the white frame is the one firing now (chosen in order automatically). Click an enemy unit to set its target and move on to the next. To change a target, click the unit, then the new target. When all are set, "Attack" can be pressed.',
  '夜は、撃たない空母や上陸部隊を撃つ前に、撃っている艦を全部撃つ決まりがあります（7.42）。':
    'At night, every firing ship must be targeted before carriers that are not firing or amphibious units can be (7.42).',
  '戻す': 'Back', '撃たせない駒を外す': 'Exclude a unit from firing',
  'この海域にとどまるか、退くかを決めます（8章）。退く時は組ごとに追われます。組を変えるには、艦の行を押します。':
    "Decide whether to stay in this area or retreat (section 8). Retreating ships are pursued group by group. Click a ship's row to change its group.",
  '退く': 'Retreat', 'とどまる': 'Stay', 'この組で分ける': 'Split into these groups', '分けない': 'Do not split',
  '退いている組を分けられます（8.42）。組を変えるには、艦の行を押します。': "The retreating group can be split (8.42). Click a ship's row to change its group.",
  '退く日本の組を追うかを決めます。組より速さが同じか速い艦だけ追えます（8.33）。追う艦の行を押すと「追わない → 組1 → 組2…」と変わります（初めは連合軍の AI の考え）。':
    'Decide whether to pursue the retreating Japanese groups. Only ships as fast as the group or faster can pursue (8.33). Clicking a pursuer\'s row cycles "No pursuit → Group 1 → Group 2…" (it starts with the Allied AI\'s choice).',
  'ハワイ諸島の連合軍は、追撃されずに退けます（18.25）。': 'Allied units in the Hawaiian Islands can retreat without being pursued (18.25).',
  '残る': 'Stay', '追わない': 'No pursuit',
  'ターン': 'Turn', '場所': 'Place', 'まだありません。': 'None yet.', '合計': 'Total', '戦った海域': 'Areas fought',
  '地図に戻る': 'Back to map', 'レポートを保存': 'Save report', '動きを見るターン': 'Turn to show moves', '全部': 'All',
  'ターンごとの得点と戦った海域': 'POC by turn and areas fought',
  'この決めごとは画面がまだないので、連合軍の AI の考えで進めます。': 'There is no screen for this decision yet, so the Allied AI decides it.',
  '進める': 'Continue',
  // 戦闘
  '━ まだ始まっていません ━': '━ Not started yet ━', 'この海域の戦闘を始める': 'Start the battle in this area',
  '━ この海域の戦闘は終わり ━': '━ The battle in this area is over ━', '━ 損害適用 ━': '━ Applying damage ━',
  '戦闘確認ボタンを押してください': 'Press "Confirm combat"', '戦闘確認': 'Confirm combat', '撃沈確定のため省略': 'Skipped (already certain to sink)',
  'この海域の戦闘は、まだ始まっていません。今この海域にいる両軍の駒です。': "The battle in this area has not started yet. These are both sides' units now in the area.",
  'この海域の戦いの記録': 'Record of the battle in this area', '昼と夜の両方': 'both day and night',
  // ターンの窓
  'ゲームの始まりです。': 'The game begins.', 'このあと、修理から始めます。': 'Next comes repair.', 'なし': 'none',
  '取り除く駒': 'Units removed', '得点': 'POC', '支配が変わった海域': 'Sea areas that changed control', '今の支配': 'Current control',
  '（ここまで読み込みました）': '(Loaded up to here)',
  '新しく始めますか？（今のゲームは保存していなければ消えます）': 'Start a new game? (The current game is lost unless you saved it.)',
  // ルールの記録
  '真珠湾への奇襲': 'Surprise attack on Pearl Harbor', 'インドネシアへの奇襲': 'Surprise attack on Indonesia',
};

// ===== 失った訳（rules.js の「失う（…）」） =====
const WHY = {
  '撃沈': 'sunk', '特攻': 'kamikaze', '帰る港がない': 'no port to return to', '修理できない港で着底': 'resting in a port that cannot repair it',
  '港を取られて着底艦を失う': 'port captured while resting there',
};
function why(s) {
  if (WHY[s]) return WHY[s];
  let m;
  if ((m = s.match(/^(.+) で侵攻を受けた$/))) return 'invaded at ' + area(m[1]);
  if ((m = s.match(/^(.+) へ侵攻し占領$/))) return 'invaded and captured ' + area(m[1]);
  if ((m = s.match(/^(.+) へ侵攻$/))) return 'invading ' + area(m[1]);
  return tr(s);
}
const N = '(\\d+)'; // 名前の印
const trT = x => x.split(/(\uE000\d+\uE001)/).map(y => (/^\uE000\d+\uE001$/.test(y) ? y : tr(y))).join(''); // 印のあいだをひとつずつ
const LIST = s => s.replace(/、/g, ', ').replace(/・/g, ', ').replace(/／/g, ' / ').replace(/組(\d+)/g, 'group $1').replace(/→/g, ' → ').replace(/ +/g, ' ');
const POCJ = s => s.replace(/^日本 (\d+)$/, 'Japan $1').replace(/^連合軍 (\d+)$/, 'Allies $1');
const dice = s => s.replace(/当たり（損害(\d+)）/g, 'hit (damage $1)').replace(/行動不能/g, 'disabled').replace(/、/g, ', ');

// ===== 文の型 =====
const P = [];
const p = (src, fn) => P.push([new RegExp('^' + src.replace(/@/g, N) + '$', 'u'), fn]);
// 上の帯
p('(\\d+) / (\\d+) ターン', (_, a, b) => 'Turn ' + a + ' / ' + b);
p('(あなたの番|日本|連合軍)：(.+)', (_, w, s) => ({ 'あなたの番': 'Your turn', '日本': 'Japan', '連合軍': 'Allies' }[w]) + ': ' + tr(s));
// 駒の書き方
p('砲(\\d+)(\\+?) 空(\\d+)(\\+?) 装(\\d+) 速(\\d+)', (_, g, gb, a, ab, ar, sp) => 'Gun ' + g + gb + ' · Air ' + a + ab + ' · Armor ' + ar + ' · Speed ' + sp);
p('基地航空隊 空(\\d+) 防(\\d+)', (_, a, d) => 'Land-based air · Air ' + a + ' · Defense ' + d);
p('上陸部隊 装(\\d+) 速(\\d+)', (_, a, s) => 'Amphibious · Armor ' + a + ' · Speed ' + s);
p('砲(\\d+)(\\+?) 空(\\d+)(\\+?) 装(\\d+) 速(\\d+) ([\\s\\S]+)', (_, g, gb, a, ab, ar, sp, rest) => 'Gun ' + g + gb + ' · Air ' + a + ab + ' · Armor ' + ar + ' · Speed ' + sp + ' ' + trT(rest));
p('基地航空隊 空(\\d+) 防(\\d+) ([\\s\\S]+)', (_, a, d, rest) => 'Land-based air · Air ' + a + ' · Defense ' + d + ' ' + trT(rest));
p('上陸部隊 装(\\d+) 速(\\d+) ([\\s\\S]+)', (_, a, sp, rest) => 'Amphibious · Armor ' + a + ' · Speed ' + sp + ' ' + trT(rest));
p('損害(\\d+)', (_, d) => 'Damage ' + d);
p('損害(\\d+)/(\\d+)', (_, d, a) => 'Damage ' + d + '/' + a);
p('\\[損害(\\d+)/(\\d+)\\]', (_, d, a) => '[Damage ' + d + '/' + a + ']');
p('\\[行動不能\\]', () => '[Disabled]');
p('命中・損害(\\d+)', (_, d) => 'Hit · damage ' + d);
p('★(.+)', (_, s) => '★' + (s === '撃沈' ? 'Sunk' : why(s)));
p('（(.+ (?:へ侵攻し占領|へ侵攻|で侵攻を受けた)|撃沈|特攻|帰る港がない|修理できない港で着底|港を取られて着底艦を失う)）', (_, w) => '(' + why(w) + ')'); // 沈んだ艦の一覧
p('(\\d+)ターンに来る', (_, t) => 'Arrives turn ' + t);
p('(\\d+)ターンに戻る', (_, t) => 'Returns turn ' + t);
p('位置不確定 ?([A-Z]*)', (_, x) => 'Location uncertain ' + x);
p('(.+)（(哨戒|襲撃|港)）', (_, a, k) => area(a) + ' (' + ({ '哨戒': 'patrol', '襲撃': 'raid', '港': 'port' }[k]) + ')');
// 地図の山・右の欄
p('(日本|連合軍)　(.+?)(（(?:哨戒|襲撃|港|動かすと決めた。まだ動いていない)）)?　(\\d+)駒', (_, s, a, k, n) =>
  side(s) + ' · ' + area(a) + (k ? ' (' + ({ '（哨戒）': 'patrol', '（襲撃）': 'raid', '（港）': 'port', '（動かすと決めた。まだ動いていない）': 'planned to move, not moved yet' }[k]) + ')' : '') + ' · ' + n + (n === '1' ? ' unit' : ' units'));
p('(.+) の駒', (_, a) => 'Units at ' + area(a));
p('(.+) の艦船（複数選べます）', (_, a) => 'Ships at ' + area(a) + ' (you can select several)');
p('移動先（(\\d+)隻）', (_, n) => 'Destination (' + n + (n === '1' ? ' ship)' : ' ships)'));
p('決めた動き（(\\d+)隻）', (_, n) => 'Planned moves (' + n + ')');
p('([▼▶]) (.+?)（(\\d+)隻(?:、選んだ (\\d+))?）', (_, ar, k, n, s) => ar + ' ' + tr(k) + ' (' + n + (s ? ', selected ' + s : '') + ')');
p('([▼▶]) (.+?)（(\\d+)隻、決めた (\\d+)）', (_, ar, k, n, s) => ar + ' ' + tr(k) + ' (' + n + ', decided ' + s + ')');
p('(.+)を終える（(\\d+)隻を動かす）', (_, s, n) => 'Finish ' + tr(s).toLowerCase() + ' (move ' + n + (n === '1' ? ' ship)' : ' ships)'));
p('(.+) へ行けない艦: (.+)', (_, a, l) => 'Ships that cannot reach ' + area(a) + ': ' + LIST(l));
p('① 港を選ぶ → ② 艦を選ぶ → ③ 移動先 → ④ 実行。全部決めたら一番下の「(.+)を終える」。', (_, s) =>
  '① choose a port → ② choose ships → ③ destination → ④ Go. When everything is decided, press "Finish ' + tr(s).toLowerCase() + '" at the bottom.');
p('残りの点：(.+)', (_, l) => 'Points left: ' + l.split('、').map(x => { const m = x.match(/^(.+) (\d+)点$/); return m ? area(m[1]) + ' ' + m[2] : tr(x); }).join(', '));
p('(.+?)　損害 (\\d+)　修理 @ 点 @@', (_, a, d, b, m1, m2) => area(a) + ' · damage ' + d + ' · repair ' + b + ' pts ' + m1 + m2);
p('(.+) を出す海域を選んで「実行」。どの海域にも出せます（6.6）。', (_, id) => id + ': choose the area to deploy to, then press "Go". It can go to any sea area (6.6).');
p('(.+) から、日本の港・基地を空襲できます（9章）。初めは全部「しない」です。', (_, a) => 'From ' + area(a) + ' you can air-raid Japanese ports and bases (section 9). All start as "No".');
p('(.+)：上陸する所を選びます。敵の基地に上陸すると、その基地を取ります（13章）。', (_, a) => area(a) + ': choose where to land. Landing at an enemy base captures it (section 13).');
p('(.+) が撃つ相手の行を押します（16章）。', (_, id) => "Click the row of the unit " + id + ' attacks (section 16).');
p('帰還（あと (\\d+) 隻）', (_, n) => 'Return to port (' + n + ' left)');
p('攻撃（あと (\\d+) 隻を決める）', (_, n) => 'Attack (' + n + ' still to set)');
p('(.+)\\((\\d+)発\\): 目標を選ぶ', (_, id, n) => id + ' (' + n + (n === '1' ? ' shot' : ' shots') + '): choose a target');
p('組(\\d+)（速さ(\\d+)）', (_, n, s) => 'Group ' + n + ' (speed ' + s + ')');
p('組(\\d+)を追う', (_, n) => 'Pursue group ' + n);
p('昼 あなた (\\d+)／日本 (\\d+)　夜 あなた (\\d+)／日本 (\\d+)', (_, a, b, c, d) => 'Day: you ' + a + ' / Japan ' + b + ' · Night: you ' + c + ' / Japan ' + d);
// 戦闘の画面
p('戦闘 — (.+)（(\\d+)ターン）', (_, a, t) => 'Battle — ' + area(a) + ' (turn ' + t + ')');
p('これから戦う海域 — (.+)（(\\d+)ターン）　※見るだけ。今の戦闘は ▶ のタグ', (_, a, t) => 'Upcoming battle — ' + area(a) + ' (turn ' + t + ') · view only; the current battle is the ▶ tab');
p('終わった戦闘 — (.+)（(\\d+)ターン）　※見るだけ。今の戦闘は ▶ のタグ', (_, a, t) => 'Finished battle — ' + area(a) + ' (turn ' + t + ') · view only; the current battle is the ▶ tab');
p('✓ (.+)（終わり）', (_, a) => '✓ ' + area(a) + ' (done)');
p('(.+?)　(空襲|昼の戦い（航空）|夜の戦い（砲撃）)　(日本|連合軍)が撃つ', (_, a, k, s) =>
  area(a) + ' — ' + ({ '空襲': 'air raid', '昼の戦い（航空）': 'day action (air)', '夜の戦い（砲撃）': 'night action (guns)' }[k]) + ' — ' + side(s) + ' fires');
p('サイコロ　日本 (\\d+)　(あなた|連合軍) (\\d+)', (_, a, w, b) => 'Dice: Japan ' + a + ', ' + side(w) + ' ' + b);
p('／　(あなた|連合軍)', (_, w) => '/ ' + side(w));
p('昼か夜か: 日本 (昼|夜)／あなた (昼|夜)(?:　サイコロ 日本 (\\d+)・あなた (\\d+))? → (.+)', (_, j, a, dj, da, r) =>
  'Day or night: Japan ' + tr(j).toLowerCase() + ' / you ' + tr(a).toLowerCase() + (dj ? ' · dice Japan ' + dj + ', you ' + da : '') + ' → ' + tr(r).toLowerCase());
p('(.+) → (.+): 撃沈確定のため省略', (_, a, b) => a + ' → ' + b + ': skipped (already certain to sink)');
// ターンの窓
p('━ (\\d+)ターン　始まり ━', (_, t) => '━ Turn ' + t + ' begins ━');
p('━ (\\d+)ターン　終わり ━', (_, t) => '━ Turn ' + t + ' ends ━');
p('━━ (\\d+)ターン　始まり ━━', (_, t) => '━━ Turn ' + t + ' begins ━━');
p('━━ (\\d+)ターン　終わり（得点 (.+)） ━━', (_, t, s) => '━━ Turn ' + t + ' ends (POC ' + POCJ(s) + ') ━━');
p('(日本|連合軍)の登場（(\\d+)）', (_, s, n) => side(s) + ' arrivals (' + n + ')');
p('次へ（(\\d+)ターンへ）', (_, t) => 'Next (to turn ' + t + ')');
p('(.+)：(日本|連合軍|なし) → (日本|連合軍|なし)', (_, a, x, y) => area(a) + ': ' + tr(x) + ' → ' + tr(y));
p('(日本|連合軍) (\\d+) →', (_, s, n) => side(s) + ' ' + n + ' →');
p('0 →', () => '0 →');
// 行動ログ：ターンの見出し
p('(\\d+)ターン　修理（(日本|連合軍)）', (_, t, s) => 'Turn ' + t + ' — repair (' + side(s) + ')');
p('(\\d+)ターン　(.+?)(?:（(日本|連合軍)）)?', (_, t, st, s) => 'Turn ' + t + ' — ' + tr(st).toLowerCase() + (s ? ' (' + side(s) + ')' : ''));
p('@ を (\\d+) 点修理', (_, id, n) => id + ' repaired ' + n + (n === '1' ? ' point' : ' points'));
p('戦闘　(.+)', (_, a) => 'Battle — ' + area(a));
p('AI の命令がルールに合わない: (.*)', (_, e) => 'The AI order does not fit the rules: ' + e);
// 行動ログ：rules.js の記録（fmtRule のあと）
p('@ が @ を撃つ　目: (.*)', (_, a, b, r) => a + ' fires at ' + b + ' — dice: ' + dice(r));
p('@ 失う（(.*)）', (_, id, w) => id + ' lost (' + why(w) + ')');
p('@ 損害(\\d+)( 行動不能)?', (_, id, d, dis) => id + ' damage ' + d + (dis ? ', disabled' : ''));
p('@ 速力の判定に成功（(\\d+)）', (_, id, d) => id + ' passes the speed roll (' + d + ')');
p('@ 速力の判定に失敗（(\\d+)）、襲撃に', (_, id, d) => id + ' fails the speed roll (' + d + ') and becomes a raider');
p('@ 速力の判定に失敗（(\\d+)）、港へ', (_, id, d) => id + ' fails the speed roll (' + d + ') and returns to port');
p('@ を除く', (_, id) => id + ' is removed');
p('@ 特攻で除く', (_, id) => id + ' is removed (kamikaze)');
p('(.+) 登場する港が敵のもの', (_, id) => id + ': its arrival port is in enemy hands');
p('(\\S+) (.+) に上陸', (_, id, a) => id + ' lands at ' + area(a));
p('(.+) を (日本|連合軍) が占領', (_, a, s) => side(s) + ' captures ' + area(a));
p('(.+) (日本|連合軍|連合) が退く', (_, a, s) => side(s) + ' retreats from ' + area(a));
p('(.+) から (.+) を空襲', (_, a, b) => 'Air raid from ' + area(a) + ' on ' + area(b));
p('位置不確定 (\\S+) の目 (\\d+) → (.+)', (_, g, d, r) => 'Location uncertain ' + g + ': roll ' + d + ' → ' + (r === '2ターンに真珠湾' ? 'Pearl Harbor on turn 2' : area(r)));
p('このターンの得点　日本 (\\d+)、連合軍 (\\d+)　（合計 (.+)）', (_, j, a, t) => 'POC this turn: Japan ' + j + ', Allies ' + a + ' (total ' + POCJ(t) + ')');
p('(.+) 昼か夜かのサイコロ　日本 (\\d+)、連合軍 (\\d+)', (_, a, j, b) => area(a) + ': day/night roll — Japan ' + j + ', Allies ' + b);
p('(.+) が囲まれて (日本|連合軍) のものに', (_, a, s) => area(a) + ' is cut off and passes to ' + side(s));
p('(.+) を取り返す', (_, a) => area(a) + ' is recaptured');
p('終わり 得点(-?\\d+) (.+)', (_, n, w) => 'Game over, POC ' + n + ' — ' + tr(w));
p('(日本|連合軍)の勝ち', (_, s) => side(s) + ' wins');
p('引き分け', () => 'Draw');
// 行動ログ：決めたこと（describe）
p('@ は (昼|夜) を選ぶ(（自動。昼に撃てる駒がない）)?（(.+)）', (_, w, c, auto, a) => w + ' chooses ' + (c === '昼' ? 'day' : 'night') + (auto ? ' (automatic: no units can fire by day)' : '') + ' (' + area(a) + ')');
p('@ 夜に砲撃を使う空母: (.*)', (_, w, l) => w + ' carriers using guns at night: ' + (l === 'なし' ? 'none' : LIST(l)));
p('@ は 退く（(.*)）（(.+)）', (_, w, l, a) => w + ' retreats (' + LIST(l) + ') (' + area(a) + ')');
p('@ は とどまる（(.+)）', (_, w, a) => w + ' stays (' + area(a) + ')');
p('@ の追撃: (.*)', (_, w, l) => w + ' pursuit: ' + (l === '追わない' ? 'none' : LIST(l)));
p('@ 組を分ける: (.*)', (_, w, l) => w + ' splits into ' + LIST(l));
p('@ 組を分けない', (_, w) => w + ' does not split');
p('@ の空襲: (.*)', (_, w, l) => w + ' air raids: ' + (l === 'しない' ? 'none' : LIST(l).replace(/→ ([^,]+)/g, (m, a) => '→ ' + area(a.trim()))));
p('@ の上陸: (.*)', (_, w, l) => w + ' landings: ' + LIST(l).replace(/→ ([^,]+)/g, (m, a) => '→ ' + area(a.trim())));
p('@ は真珠湾に残って戦う', (_, w) => w + ' stays at Pearl Harbor and fights');
p('@ は真珠湾に残らず帰る', (_, w) => w + ' does not stay at Pearl Harbor');
p('@ はハワイ諸島から退く', (_, w) => w + ' retreats from the Hawaiian Islands');
p('@ はハワイ諸島から退かない', (_, w) => w + ' does not retreat from the Hawaiian Islands');
p('@ の真珠湾攻撃部隊: (.*)', (_, w, l) => w + ' Pearl Harbor strike force: ' + LIST(l));
p('@ 空母の相手: (.*)', (_, w, l) => w + ' carrier targets: ' + LIST(l));
p('@ 次に戦う海域: (.+)', (_, w, a) => w + ' next battle area: ' + area(a));
p('@ は @ を除く', (_, w, id) => w + ' removes ' + id);
p('@ @ は撃たない', (_, w, id) => w + ' ' + id + ' holds fire');
p('@ @ が @ を狙う', (_, w, id, t) => w + ' ' + id + ' targets ' + t);
p('@ は基地航空隊をもう置かない', (_, w) => w + ' places no more land-based air');
p('@ は潜水艦を出さない', (_, w) => w + ' deploys no submarines');
// 行動ログ：動き（moveText）
p('@: (.+) → (.+)（(哨戒|襲撃|上陸部隊)）', (_, id, f, path, k) => id + ': ' + where(f) + ' → ' + path.split(' → ').map(area).join(' → ') + ' (' + ({ '哨戒': 'patrol', '襲撃': 'raid', '上陸部隊': 'amphibious' }[k]) + ')');
p('@ 沈没（(.+)）', (_, id, f) => id + ' sunk (' + where(f) + ')');
p('@ を失う（(.+)、(\\d+)ターンに戻る）', (_, id, f, t) => id + ' lost (' + where(f) + '; returns turn ' + t + ')');
p('@ を除く（(.+)）', (_, id, f) => id + ' removed (' + where(f) + ')');
p('@ が (.+) に来る', (_, id, a) => id + ' arrives at ' + where(a));
p('@ は (.+) から (.+) へ帰る', (_, id, a, b) => id + ' returns from ' + where(a) + ' to ' + where(b));
p('@ は2ターンに真珠湾へ（(.+)）', (_, id, f) => id + ' goes to Pearl Harbor on turn 2 (' + where(f) + ')');
p('@: (.+) → (.+)', (_, id, a, b) => id + ': ' + where(a) + ' → ' + where(b));
// 終わりの報告
p('終わり：(.+)（得点 (.+)）', (_, w, s) => 'Game over: ' + ({ 'あなた（連合軍）の勝ち': 'you (Allies) win', '日本の勝ち': 'Japan wins', '引き分け': 'draw' }[w] || tr(w)) + ' (POC ' + POCJ(s) + ')');
// アラート・確認
p('動いていない艦が (\\d+) 隻あります。\\n([\\s\\S]*)\\n\\nこのまま(.+)を終えますか？', (_, n, l, s) =>
  n + (n === '1' ? ' ship has' : ' ships have') + ' not moved.\n' + l.split('、').map(x => x.replace(/（(.+)）$/, (m, a) => ' (' + area(a) + ')')).join(', ') + '\n\nFinish ' + tr(s).toLowerCase() + ' anyway?');
p('読み込みで合わない所がありました: (.*)', (_, e) => 'Part of the file did not fit while loading: ' + e);

// どれにも合わないときの一般の型（最後に試す）
const GEN = P.length; // ここから先は一般の型（名前を挟んだ文には使わない）
p('（(.+)）', (_, s) => '(' + tr(s) + ')');
p('(日本|連合軍)　(.+)', (_, s, x) => side(s) + ' · ' + tr(x));
p('→ (.+)', (_, a) => '→ ' + (AREA[a] != null ? AREA[a] : tr(a)));
p('組(\\d+)', (_, n) => 'Group ' + n);
p('(.+?)　(.+)', (_, a, b) => tr(a) + ' — ' + tr(b));
p('：(.+)', (_, l) => ': ' + l.split('、').map(x => (AREA[x] != null ? AREA[x] : tr(x))).join(', '));
p('日本 (\\d+)', (_, n) => 'Japan ' + n);
p('連合軍 (\\d+)', (_, n) => 'Allies ' + n);
p('(\\d+)ターン', (_, t) => 'Turn ' + t);
p('([✓▶]) (.+)', (_, m, a) => m + ' ' + area(a));

function where(l) {
  if (AREA[l] != null) return AREA[l];
  if (l === '盤の外') return 'off-map';
  const m = l.match(/^位置不確定(.*)$/); if (m) return 'location uncertain ' + m[1];
  return tr(l);
}

// ===== 語句（どの型にも合わないときの置き換え） =====
const TERMS = Object.assign({}, AREA, {
  '連合軍（あなた）': 'Allies (you)', 'あなた（連合軍）': 'you (Allies)', '連合軍': 'Allies', '日本': 'Japan', 'あなた': 'you',
  '哨戒の移動': 'patrol movement', '襲撃の移動': 'raid movement', '上陸部隊の移動': 'amphibious movement',
  '撃つ相手': 'Targets', '空襲': 'air raid', '昼（航空で撃つ）': 'day (air strikes)', '夜（砲撃で撃つ）': 'night (gunfire)',
  '空母': 'Carriers', '戦艦': 'Battleships', '巡洋艦': 'Cruisers', '上陸部隊': 'Amphibious', 'その他': 'Others',
  '基地航空隊': 'land-based air', '潜水艦': 'submarine', '哨戒': 'patrol', '襲撃': 'raid', '行動不能': 'disabled',
  '沈没': 'sunk', '撃沈': 'sunk', '損害': 'damage', '得点': 'POC', 'なし': 'none', '昼': 'day', '夜': 'night',
  '終わり': 'done', '港': 'port', '修理': 'repair', '帰還': 'return',
});
const TERM_RE = new RegExp(Object.keys(TERMS).sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
const PUNCT = { '（': ' (', '）': ') ', '：': ': ', '、': ', ', '・': ', ', '。': '. ', '「': ' "', '」': '" ', '！': '!', '？': '?', '／': ' / ', '　': ' ', '－': '−', '＋': '+' };
const PUNCT_RE = /[（）：、・。「」！？／　－＋]/g;
function terms(s) {
  let r = s.replace(/(\d+)隻/g, '$1 ships').replace(/(\d+)駒/g, '$1 units').replace(/(\d+)点/g, '$1 pts').replace(/(\d+)ターン/g, 'turn $1').replace(/組(\d+)/g, 'group $1');
  r = r.replace(TERM_RE, m => ' ' + TERMS[m] + ' ').replace(PUNCT_RE, m => PUNCT[m]);
  return r.replace(/ {2,}/g, ' ').replace(/ ([,.:;)!?])/g, '$1').replace(/\( /g, '(').replace(/^ | $/g, '');
}

const cache = new Map();
function trMatch(c, strict) { // 文全体の訳か、文の型に合ったときだけ（strict: 一般の型は使わない）
  let r = EXACT[c];
  if (r == null) for (let i = 0; i < (strict ? GEN : P.length); i++) { const [re, fn] = P[i]; const m = c.match(re); if (m) { r = fn(...m); break; } }
  return r;
}
function trCore(c) {
  if (!JP.test(c)) return c;
  if (cache.has(c)) return cache.get(c);
  let r = trMatch(c);
  if (r == null && /。./.test(c)) { // 文ごと
    const parts = c.split(/(?<=。)/).map(x => x.trim()).filter(Boolean), outp = [];
    let i = 0;
    while (i < parts.length) {
      let j = parts.length, got = null;
      for (; j > i; j--) { got = trMatch(parts.slice(i, j).join('')); if (got != null) break; }
      if (got == null) break;
      outp.push(got); i = j;
    }
    if (i === parts.length) r = outp.join(' ');
  }
  if (r == null) r = terms(c);
  cache.set(c, r);
  return r;
}
function tr(s) {
  if (s == null || !JP.test(s)) return s;
  const m = String(s).match(/^(\s*)([\s\S]*?)(\s*)$/);
  return (m[1] + trCore(m[2]) + m[3]).replace(/\u3000/g, ' ');
}

// ===== 画面への当てはめ =====
let LANG = 'ja';
try { const q = new URLSearchParams(location.search).get('lang'); LANG = q || localStorage.getItem('vitpLang') || 'ja'; } catch (e) {}
if (LANG !== 'en') LANG = 'ja';
const SKIP = el => el.closest && el.closest('script,style,.no-lang');
const recText = new Map(), recLine = new Map(), recAttr = new Map();
let busyApply = false;

function lineEl(el) { // 名前などの要素を挟んだ文を、まとめて訳す
  const kids = [...el.childNodes];
  if (!kids.some(k => k.nodeType === 1) || !kids.some(k => k.nodeType === 3 && JP.test(k.nodeValue))) return;
  if (kids.some(k => k.nodeType === 1 && /^(DIV|TABLE|TR|TD|UL|LI|H[1-6]|SELECT|BUTTON|INPUT|TEXTAREA|IMG|SVG|svg)$/.test(k.tagName) && k.tagName !== 'BR' && !k.classList.contains('dice'))) {
    if (kids.some(k => k.nodeType === 1 && /^(DIV|TABLE|TR|UL|H[1-6])$/.test(k.tagName))) return; // かたまりの要素は、中を別に訳す
  }
  const tmpl = kids.map((k, i) => (k.nodeType === 3 ? k.nodeValue : k.nodeType === 1 ? TOK(i) : '')).join('');
  const mt = tmpl.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const hasBr = kids.some(k => k.nodeType === 1 && k.tagName === 'BR');
  const whole = (/\u3000／\u3000/.test(tmpl) || hasBr) ? null : trMatch(mt[2], true); // 区切りがあれば、先に分ける
  // 文の型に合えば文ごと、合わなければ印のあいだの文をひとつずつ
  const brs = new Set(kids.map((k, i) => (k.nodeType === 1 && k.tagName === 'BR' ? TOK(i) : null)).filter(Boolean));
  const chunk = x => x.split(/(\uE000\d+\uE001)/).map(y => (/^\uE000\d+\uE001$/.test(y) ? y : tr(y))).join('');
  const seg = x => { const mm2 = x.match(/^(\s*)([\s\S]*?)(\s*)$/); const w = mm2[2] ? trMatch(mm2[2], true) : null; return w != null ? mm2[1] + w + mm2[3] : chunk(x); };
  const out = whole != null ? mt[1] + whole + mt[3]
    : tmpl.split(/(\u3000／\u3000|\uE000\d+\uE001)/).reduce((acc, x) => { // 区切りごとに分ける
        if (x === '\u3000／\u3000' || brs.has(x)) acc.push(x, ''); else acc[acc.length - 1] += x; return acc; }, [''])
      .map(x => (x === '\u3000／\u3000' ? ' / ' : brs.has(x) ? x : seg(x))).join('').replace(/\u3000/g, ' ');
  if (out === tmpl) return;
  const used = new Set(); let mm; TOKRE.lastIndex = 0;
  while ((mm = TOKRE.exec(out))) used.add(+mm[1]);
  if (kids.some((k, i) => k.nodeType === 1 && !used.has(i))) return; // 名前が消える訳は使わない
  if (!recLine.has(el)) recLine.set(el, kids.map(k => (k.nodeType === 3 ? { t: k.nodeValue } : { n: k })));
  const frag = document.createDocumentFragment();
  let last = 0; TOKRE.lastIndex = 0;
  while ((mm = TOKRE.exec(out))) {
    if (mm.index > last) { const t = document.createTextNode(out.slice(last, mm.index)); recText.set(t, null); frag.appendChild(t); }
    frag.appendChild(kids[+mm[1]]); last = TOKRE.lastIndex;
  }
  if (last < out.length) { const t = document.createTextNode(out.slice(last)); recText.set(t, null); frag.appendChild(t); }
  while (el.firstChild) el.removeChild(el.firstChild);
  el.appendChild(frag);
}
function applyTo(root) {
  if (!root || (root.nodeType === 1 && SKIP(root))) return;
  if (root.nodeType === 3) { applyText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9) return;
  const els = root.nodeType === 1 ? [root, ...root.querySelectorAll('*')] : [...root.querySelectorAll('*')];
  for (const el of els) {
    if (SKIP(el)) continue;
    lineEl(el);
    for (const a of ['title', 'placeholder', 'aria-label']) {
      const v = el.getAttribute(a);
      if (v && JP.test(v)) { if (!recAttr.has(el)) recAttr.set(el, {}); recAttr.get(el)[a] = v; el.setAttribute(a, tr(v)); }
    }
  }
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  for (const n of nodes) applyText(n);
}
function applyText(n) {
  if (!JP.test(n.nodeValue) || (n.parentElement && SKIP(n.parentElement))) return;
  if (!recText.has(n) || recText.get(n) == null) recText.set(n, n.nodeValue);
  n.nodeValue = tr(n.nodeValue);
}
function applyAll() { busyApply = true; applyTo(document.body); document.title = tr(document.title); observer.takeRecords(); busyApply = false; }
function restoreAll() {
  busyApply = true;
  for (const [el, arr] of recLine) { if (!el.isConnected) continue; while (el.firstChild) el.removeChild(el.firstChild); for (const x of arr) el.appendChild(x.n || document.createTextNode(x.t)); }
  for (const [n, v] of recText) if (v != null && n.isConnected) n.nodeValue = v;
  for (const [el, o] of recAttr) for (const a in o) el.setAttribute(a, o[a]);
  recLine.clear(); recText.clear(); recAttr.clear();
  observer.takeRecords(); busyApply = false;
}
const observer = new MutationObserver(recs => {
  if (busyApply || LANG === 'ja') return;
  busyApply = true;
  const set = new Set();
  for (const r of recs) {
    if (r.type === 'characterData') { if (r.target.parentElement) set.add(r.target.parentElement); }
    else if (r.type === 'attributes') set.add(r.target);
    else { set.add(r.target); r.addedNodes.forEach(n => set.add(n)); }
  }
  for (const n of set) if (n.isConnected !== false) applyTo(n);
  observer.takeRecords();
  busyApply = false;
});

let docTitleJa = null;
function setLang(lang) {
  if (lang !== 'en') lang = 'ja';
  if (docTitleJa == null) docTitleJa = document.title;
  LANG = lang;
  try { localStorage.setItem('vitpLang', lang); } catch (e) {}
  document.documentElement.lang = lang;
  document.body.classList.toggle('lang-en', lang === 'en');
  document.querySelectorAll('.langsw button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  if (lang === 'en') {
    applyAll();
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
  } else {
    observer.disconnect();
    restoreAll();
    document.title = docTitleJa;
  }
}
window.vitpSetLang = setLang;
window.vitpLang = () => LANG;
window.vitpTr = tr; // 確かめ用

// アラート・確認
{
  const al = window.alert.bind(window), cf = window.confirm.bind(window);
  window.alert = m => al(LANG === 'en' ? tr(String(m)) : m);
  window.confirm = m => cf(LANG === 'en' ? tr(String(m)) : m);
}
// 英語のときの見出しの「たたむ・出す」
{
  const st = document.createElement('style');
  st.textContent = "body.lang-en #planSec h3::after { content: '  ▲ hide'; } body.lang-en #planSec.fold h3::after { content: '  ▼ show'; }" +
    " body.lang-en #stepTitle::after { content: '  ▲ hide'; } body.lang-en #stepBox.fold #stepTitle::after { content: '  ▼ show help'; }" +
    " .langsw { display: inline-flex; gap: 2px; margin-left: 4px; } .langsw button { background: #234; color: #fff; border: 1px solid #456; padding: 3px 7px; border-radius: 3px; cursor: pointer; font-size: .85em; }" +
    " .langsw button[aria-pressed='true'] { background: #2266cc; border-color: #88ccff; }";
  document.head.appendChild(st);
}
// 言語の切り替えボタン（上の帯の右端）
{
  const bar = document.getElementById('topbar');
  if (bar) {
    const sw = document.createElement('span');
    sw.className = 'langsw no-lang';
    sw.innerHTML = '<button data-lang="ja">日本語</button><button data-lang="en">English</button>';
    bar.appendChild(sw);
    sw.querySelectorAll('button').forEach(b => { b.onclick = () => setLang(b.dataset.lang); });
  }
}
setLang(LANG);
})();
