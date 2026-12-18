// 南太平洋海戦 - 言語の切り替え（日本語 / English）
// ゲームの処理には手を入れず、画面に出た日本語を英語に置き換える（ライドオンナゼールの lang.js と同じやり方）
//   - 言語: ?lang=en|ja → 保存した言語（localStorage 'ftscLang'）→ ブラウザが日本語なら日本語、ほかは英語
//   - 英語のとき、文字の変化を見張って置き換える。地図に描く文字、アラート、記録の窓も置き換える
//   - ゲームの中の記録（AI が読む文）は日本語のまま。画面に出すときだけ訳す
(function () {
'use strict';

// ===== 名前 =====
const NAMES = {};
const camel = (s) => s.replace(/([a-z])([A-Z])/g, '$1 $2');
try { for (const side of ['allies', 'japan']) for (const row of SCENARIO.ships[side]) NAMES[row[1]] = camel(row[0]); } catch (e) {}
const DD_EN = {
  'ポーター': 'Porter', 'マハン': 'Mahan', 'カッシング': 'Cushing', 'プレストン': 'Preston', 'スミス': 'Smith', 'モーリー': 'Maury', 'コニンガム': 'Conyngham', 'ショー': 'Shaw',
  'モリス': 'Morris', 'アンダーソン': 'Anderson', 'ヒューズ': 'Hughes', 'マスティン': 'Mustin', 'ラッセル': 'Russell', 'バートン': 'Barton',
  'アーロン・ウォード': 'Aaron Ward', 'ベンハム': 'Benham', 'フレッチャー': 'Fletcher', 'ラードナー': 'Lardner', 'ランズダウン': 'Lansdowne', 'マッカラ': 'McCalla',
  'ゼーン': 'Zane', 'トレヴァー': 'Trever',
  '嵐': 'Arashi', '舞風': 'Maikaze', '初風': 'Hatsukaze', '雪風': 'Yukikaze', '天津風': 'Amatsukaze', '時津風': 'Tokitsukaze',
  '照月': 'Teruzuki', '谷風': 'Tanikaze', '浦風': 'Urakaze', '磯風': 'Isokaze', '長波': 'Naganami', '巻波': 'Makinami', '高波': 'Takanami',
  '黒潮': 'Kuroshio', '早潮': 'Hayashio', '親潮': 'Oyashio', '陽炎': 'Kagero', '夕雲': 'Yugumo', '巻雲': 'Makigumo', '風雲': 'Kazagumo', '秋雲': 'Akigumo', '海風': 'Umikaze', '江風': 'Kawakaze',
  '秋月': 'Akizuki', '春雨': 'Harusame', '村雨': 'Murasame', '夕立': 'Yudachi', '五月雨': 'Samidare', '涼風': 'Suzukaze',
  '暁': 'Akatsuki', '雷': 'Ikazuchi', '白露': 'Shiratsuyu', '天霧': 'Amagiri', '望月': 'Mochizuki', '浦波': 'Uranami', '敷波': 'Shikinami', '綾波': 'Ayanami', '時雨': 'Shigure',
};
for (const [ja, en] of Object.entries(DD_EN)) NAMES['駆逐艦' + ja] = 'DD ' + en;
for (let i = 1; i <= 40; i++) { NAMES['駆逐艦' + i] = 'DD ' + i; NAMES['哨戒艇' + i] = 'PG ' + i; }
NAMES['哨戒艇YP-284'] = 'PG YP-284'; NAMES['哨戒艇セミノール'] = 'PG Seminole';
Object.assign(NAMES, {
  '第16任務部隊': 'TF 16', '第17任務部隊': 'TF 17', '第64任務部隊': 'TF 64', 'ヘンダーソン警備隊': 'Henderson Guard',
  '機動部隊本隊': 'Carrier Striking Force', '前衛部隊': 'Vanguard Force', '前進部隊 警戒隊': 'Advance Force Screen', '前進部隊': 'Advance Force',
  '由良隊': 'Yura Group', '鳥海隊': 'Chokai Group', '第61任務部隊': 'Task Force 61',
  // 基地
  'エスピリトゥサント': 'Espiritu Santo', 'ヘンダーソン': 'Henderson', 'ンデニ': 'Ndeni', 'ギリギリ': 'Gili Gili', 'ポートモレスビー': 'Port Moresby',
  'オーストラリア': 'Australia', 'ニューカレドニア': 'New Caledonia', 'ブカ': 'Buka', 'ブナ': 'Buna', 'ブイン': 'Buin', 'ガスマタ': 'Gasmata',
  'カビエン': 'Kavieng', 'ラエ': 'Lae', 'ラバウル': 'Rabaul', 'ショートランド': 'Shortland', 'トラック': 'Truk',
  // 地名
  'ンデニ島': 'Ndeni I.', 'ティナクラ島': 'Tinakula I.', 'ヴァニコロ島': 'Vanikoro I.', 'ウトゥパ島': 'Utupua I.', 'トレス諸島': 'Torres Is.',
  'スチュワート諸島': 'Stewart Is.', 'ガダルカナル島（ヘンダーソン）': 'Guadalcanal (Henderson)', 'ガダルカナル島': 'Guadalcanal', 'ガダルカナル': 'Guadalcanal',
  'フロリダ島（ツラギ）': 'Florida I. (Tulagi)', 'フロリダ島': 'Florida I.', 'マライタ島': 'Malaita', 'サンクリストバル島': 'San Cristobal',
  'レンネル島': 'Rennell I.', 'ベローナ島': 'Bellona I.', 'サンタイサベル島': 'Santa Isabel', 'ニュージョージア島': 'New Georgia', 'ブカ島': 'Buka I.',
  'オントンジャワ環礁': 'Ontong Java', 'ヌクマヌ諸島': 'Nukumanu Is.', 'チョイセル島': 'Choiseul', 'ラッセル諸島': 'Russell Is.',
});
// 飛行機
const PLANE_JA = [];
try { for (const [k, p] of Object.entries(PLANES)) { if (p.ja !== k) NAMES[p.ja] = k; PLANE_JA.push(p.ja); } } catch (e) {}
PLANE_JA.sort((a, b) => b.length - a.length);
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PLANE_ALT = PLANE_JA.map(escRe).join('|') || 'x^';

// 方角
const DIRS = { '北北東': 'NNE', '東北東': 'ENE', '東南東': 'ESE', '南南東': 'SSE', '南南西': 'SSW', '西南西': 'WSW', '西北西': 'WNW', '北北西': 'NNW',
  '北東': 'NE', '南東': 'SE', '南西': 'SW', '北西': 'NW', '北': 'N', '東': 'E', '南': 'S', '西': 'W' };
const DIR_ALT = Object.keys(DIRS).sort((a, b) => b.length - a.length).join('|');

// ===== 文全体が一致したときの訳 =====
const EXACT = {
  '南太平洋海戦 ― 空母部隊指揮官': 'Santa Cruz — Carrier Force Commander',
  '南太平洋海戦 ― 第61任務部隊': 'Battle of the Santa Cruz Islands — Task Force 61',
  '南太平洋海戦（サンタクルーズ）': 'Battle of the Santa Cruz Islands',
  '南太平洋海戦（サンタクルーズ）戦役': 'Santa Cruz Islands Campaign',
  '＋': '+', '－': '−', '全体': 'Fit', '味方へ': 'Own fleet', '前の印を全部消す': 'Erase all old marks',
  '航跡を消す': 'Hide tracks', '航跡を出す': 'Show tracks', '地図': 'Map',
  'セーブ': 'Save', 'ロード': 'Load', '記録': 'Log', '遊び方': 'How to play',
  '1942年10月25日 0100。あなたは米海軍の空母部隊の指揮官として、空母エンタープライズとホーネットを率いています。日本の機動部隊（翔鶴・瑞鶴・瑞鳳）が、ガダルカナルの北のどこかにいます。':
    '25 October 1942, 0100. You command the US Navy carrier force: the carriers Enterprise and Hornet. The Japanese carrier striking force (Shokaku, Zuikaku, Zuiho) is somewhere north of Guadalcanal.',
  '敵の姿は、索敵機や見張りの報告で分かったところだけが地図に出ます。索敵機を出し、敵の空母を見つけ、攻撃隊を送ってください。ほかの米軍（ヘンダーソン飛行場、エスピリトゥサントの陸上機、戦艦ワシントンの部隊）と日本軍は、コンピューターが動かします。':
    'The enemy appears on the map only where your search planes and lookouts have reported him. Send out search planes, find the enemy carriers and send in your strikes. The other US forces (Henderson Field, the land-based planes at Espiritu Santo, and the battleship Washington\'s task force) and the whole Japanese side are run by the computer.',
  'Flat Top のシナリオ 4.b「サンタクルーズ 戦役」（66ターン、1ターン1時間）。処理はルールどおりに行います。':
    'Flat Top scenario 4.b "Santa Cruz — The Campaign" (66 turns, 1 turn = 1 hour). Everything is resolved by the rules.',
  '戦場の霧：攻撃隊が狙う艦は攻撃隊まかせ。戦果の報告はぶれる（駆逐艦を戦艦と見まちがえる、命中の数がちがう、など）。勝利点はゲームの終わりまで分からない。':
    'Fog of war: your strikes pick their own target ships. Aircrew reports are unreliable (a destroyer taken for a battleship, the wrong number of hits, and so on). Victory points stay hidden until the end of the game.',
  '雲と嵐を地図に描かない。': 'Do not draw clouds and storms on the map.',
  '見るだけ：米空母部隊もコンピューターが動かし、あなたは見ているだけ。': 'Watch only: the computer also runs the US carrier forces; you just watch.',
  'はじめから': 'New game', '続きから（自動の控え）': 'Continue (autosave)', 'セーブを読む': 'Load a save',
  'はい': 'Yes', 'いいえ': 'No', 'わかった': 'OK',
  '判断': 'Decision', '攻撃目標': 'Attack target', '攻撃しない': 'Do not attack', '攻撃のしかた': 'How to attack',
  '護衛機に当てる（勝てば爆撃機も追う）': 'Engage the escorts (then go after the bombers if you win)', '半分ずつ': 'Half and half', '爆撃機だけを狙う': 'Go for the bombers only',
  '水上戦闘。艦の配置を決める。': 'Surface combat. Choose how to deploy your ships.',
  '空母は直衛、ほかは砲撃（駆逐艦は雷撃）': 'Carriers screened, the rest fire (destroyers launch torpedoes)',
  '全艦を直衛にして撃ち合わない': 'Screen all ships; do not exchange fire',
  '空母も含めて全艦で砲撃': 'All ships fire, carriers included',
  'ダイスの目を1つ選ぶ（相手のダイスと足したものが BHT になる）': 'Choose one die number (added to the enemy\'s die, it gives the BHT)',
  '戦場の霧（勝利点は戦いの後で分かる）': 'Fog of war (victory points are revealed after the battle)',
  '報告なし': 'No reports', '報告': 'Reports', '艦隊': 'Fleets', '飛行機': 'Aircraft', '味方の部隊': 'Friendly forces',
  '敵艦隊の一覧': 'Enemy fleets', '中身はまだ分からない': 'contents not yet known', 'まだ見つかっていない': 'none found yet',
  '地図で見る': 'Show on map', 'この敵の印を消す': 'Erase this enemy\'s marks', '敵の編隊': 'Enemy formations',
  '索敵の結果': 'Search results', '飛行中。まだ何も見つけていない': 'In flight; nothing found yet', '何も見つからなかった': 'Found nothing',
  '味方の空母': 'Our carriers', '動かない': 'no move', '針路：': 'Course: ', '第16任務部隊と一緒': 'with TF 16', 'このターン：': 'This turn: ',
  '地図で目的地': 'Destination on map', '止まる': 'Stop',
  '第17任務部隊を第16と同じ針路に': 'Give TF 17 the same course as TF 16',
  '針路は一度決めると、変えるまで毎ターンそのまま進む。': 'Once set, a course is kept every turn until you change it.',
  'なし': 'None', '着艦直後': 'Just landed', '準備中へ': '→ Readying', '準備中': 'Readying', '発進準備へ': '→ Ready', '発進準備': 'Ready',
  '索敵': 'Search', '方向': 'Direction', '本数': 'Lines', '地図で下見': 'Preview on map', '索敵を出す': 'Launch search',
  '方向：左（西）0°・上（北）90°・右（東）180°・下（南）270°。1本に B（なければ T）を1つ使う。':
    'Direction: left (west) 0°, up (north) 90°, right (east) 180°, down (south) 270°. Each line uses one B (or one T if there is no B).',
  '攻撃': 'Strike', '目標': 'Target', '（選ぶ）': '(choose)', '攻撃隊を出す': 'Launch strike',
  '上空直衛': 'CAP', '直衛を出す': 'Launch CAP', 'このターンに発艦する編隊': 'Formations launching this turn', '取り消す': 'Cancel',
  '多すぎて発艦できない': 'too many to launch',
  '準備は、1ターンに空母ごとに決まった数まで。爆弾・魚雷は「発進準備へ」動かすときに積む。':
    'Each carrier can ready only a set number per turn. Bombs and torpedoes are loaded when planes are moved "→ Ready".',
  'コンピューターに任せる': 'Leave it to the computer', 'その場で待て': 'Hold position', '逃げろ': 'Withdraw', '地図の場所へ行け': 'Go to a place on the map',
  'いまの命令：': 'Current order: ', '命令を選ぶ': 'Choose an order', '命令は、このターンの移動から効く。': 'Orders take effect from this turn\'s movement.',
  'このターンを進める': 'End turn',
  'そこへは船で行けない': 'Ships cannot get there', '攻撃の目標を選ぶ': 'Choose a strike target', '出す数を＋で決める': 'Set the numbers with +',
  '発進準備の B か T がない。先に「発進準備へ」動かす': 'No B or T is Ready. Move some "→ Ready" first',
  '準備を減らしたので、組んでいた編隊の一部を取り消した': 'Readying was reduced, so part of the formations already made up was cancelled',
  '艦隊は全部進める': 'fleet can move its full distance', '艦隊は半分しか進めない': 'fleet can move only half its distance', '艦隊は動けない': 'fleet cannot move',
  '止まっている': 'stopped', '嵐の中なので、このターンは動けない': 'In a storm: cannot move this turn', '損害で動けない': 'Cannot move: damage',
  '目的地に着いた': 'Reached the destination', '陸地があって、その針路へは進めない': 'Land in the way: cannot take that course',
  '離れているので、第16任務部隊と合流する': 'Too far apart: closing up on TF 16', '第16任務部隊と一緒に動く': 'Moving with TF 16',
  '離れているので、第17任務部隊と合流する': 'Too far apart: closing up on TF 17',
  '索敵（線）': 'Search (line)', '帰る': 'Return',
  '飛んでいる編隊への命令': 'Orders to airborne formations', '高高度': 'high altitude', '低高度': 'low altitude',
  '任務：': 'Mission: ', 'このまま': 'Keep', '地図の場所へ': 'To a place on the map', '高度：': 'Altitude: ', '索敵する': 'Search', '触接：': 'Shadow: ', 'しない': 'No',
  '飛ばす': 'Fly', '爆弾・魚雷を積んだ飛行機は、発艦したターンは高高度へ上がれない': 'Planes carrying bombs or torpedoes cannot climb to high altitude in the turn they launch',
  '地図で場所を選ぶ': 'Pick a place on the map',
  '見るだけのモード': 'Watch mode', '両軍ともコンピューターが動かしている。': 'The computer is running both sides.',
  '次のターン': 'Next turn', '自動を止める': 'Stop auto', '自動で進める': 'Auto play',
  '沈没': 'sunk', '航行不能': 'dead in the water', '速力低下': 'slowed', '損傷': 'damaged', '無傷': 'undamaged',
  '戦闘報告': 'Battle report', '受けた損害': 'Damage taken', '艦': 'Ships', '与えた損害': 'Damage inflicted', '攻撃隊の報告（確かではない）': 'Aircrew reports (unconfirmed)',
  '経過': 'Events', '閉じて命令へ': 'Close and give orders', '戦闘詳報': 'Detailed battle report', '失った飛行機': 'Aircraft lost',
  '与えた損害（戦いの後で分かった本当の結果）': 'Damage inflicted (the true result, revealed after the battle)', '落とした飛行機': 'Aircraft shot down',
  '航跡': 'Tracks', '経過（時系列）': 'Events (timeline)', '引き分け': 'Draw',
  'いまのターンをやめて、このセーブを読み込みますか': 'Stop the current turn and load this save?',
  '自動の控えがありません': 'There is no autosave',
  '・毎ターン（1時間）、右の欄で命令して「このターンを進める」を押す。': '• Each turn (1 hour), give your orders in the right-hand panel and press "End turn".',
  '・艦隊：方角か地図の目的地を一度決めると、変えるまでそのまま進む。': '• Fleets: once you set a direction or a destination on the map, the fleet keeps going until you change it.',
  '・飛行機：＋−で、着艦直後→準備中、準備中→発進準備（爆弾・魚雷を積む）へ動かす。': '• Aircraft: with + and −, move planes from Just landed → Readying, and from Readying → Ready (bombs and torpedoes are loaded then).',
  '・索敵：方向（左が0°、時計回り）と本数（3本まで）を決めて出す。調べた所は地図が赤くなる。': '• Search: set the direction (left = 0°, clockwise) and the number of lines (up to 3), then launch.',
  '・攻撃：見つけた敵の番号を選び、F・B・T の数を決めて出す。': '• Strike: choose the number of an enemy you have found, set the numbers of F, B and T, and launch.',
  '・見つけた敵は番号つきの赤い丸。前に見た所は色が変わって残る。消すのは自分で。': '• Enemies found are numbered red circles. Places where they were seen earlier stay in another colour; erase them yourself.',
  '・味方の部隊：第64任務部隊などに、近づけ・逃げろ・待て を命令できる。': '• Friendly forces: you can order TF 64 and the others to approach, withdraw or hold.',
  '・セーブ／ロードは下のボタン。毎ターンの終わりに自動の控えも残る。': '• Save / Load with the buttons at the bottom. An autosave is also kept at the end of every turn.',
  '艦が見える': 'ships seen', '飛行機が見える（高高度）': 'aircraft seen (high altitude)', '飛行機が見える': 'aircraft seen',
  '味方': 'friendly forces', '沿岸監視員': 'Coastwatcher', 'いま': 'now', '夜': 'night', '昼': 'day', '嵐': 'storm', '雲': 'cloud',
  '連合軍': 'Allies', '日本軍': 'Japan', '（基地）': '(base)', '命中なし': 'no hits',
  '撃沈': 'sunk', '大破、炎上': 'heavily damaged, burning', '撃沈確実': 'certainly sunk', '炎上を見た': 'seen burning', '命中を見た': 'hits seen',
  '空母の艦隊': 'the carrier fleet', '中身の分からない艦隊': 'the unidentified fleet',
  '最小': 'minimum', '標準': 'standard', '最大': 'maximum',
};
for (const [ja, en] of Object.entries(DIRS)) EXACT[ja] = en;

// ===== 文の型 =====
const A = [];
const a = (re, out) => A.push([re, out]);
const res = (s) => s === '命中なし' ? 'no hits' : s.replace(/^命中 (\d+)$/, (_, n) => `${n} hit${n === '1' ? '' : 's'}`);
const hits = (n) => `${n} hit${n === '1' ? '' : 's'}`;
const hexes = (n) => `${n} hex${n === '1' ? '' : 'es'}`;
const side = (s) => s === '連合軍' ? 'Allied' : 'Japanese';
const PL = `(${PLANE_ALT})`;
const AF = '(編隊\\d+（[^）]*）)';

// 位置
const PLACE_ALT = ['ンデニ島','ティナクラ島','ヴァニコロ島','ウトゥパ島','トレス諸島','エスピリトゥサント','スチュワート諸島','ガダルカナル島（ヘンダーソン）','フロリダ島（ツラギ）','ガダルカナル島','フロリダ島','マライタ島','サンクリストバル島','レンネル島','ベローナ島','サンタイサベル島','ニュージョージア島','ショートランド','ブイン','ブカ島','ラバウル','オントンジャワ環礁','ヌクマヌ諸島','チョイセル島','ラッセル諸島'].sort((x, y) => y.length - x.length).map(escRe).join('|');
a(new RegExp(`^(${PLACE_ALT})の(${DIR_ALT}) (\\d+)ヘクス$`), (g, m) => `${hexes(m[3])} ${DIRS[m[2]]} of ${g[1]}`);
// 名前
a(/^編隊(\d+)（([^（）]*)）$/, (g, m) => `Formation ${m[1]} (${m[2].split('・').map((x) => { const k = x.match(new RegExp(`^${PL}(\\d+)$`)); return k ? `${NAMES[k[1]] || k[1]} ${k[2]}` : tr(x); }).join(', ')})`);
a(/^敵艦隊(\d+)$/, 'Enemy Fleet $1'); a(/^敵編隊(\d+)$/, 'Enemy Formation $1');
// 時刻・題
a(/^(.+?)。(.+?) から (\d+) ターン。?$/, '$1. $3 turns from $2.');
a(/^── (.+)（(夜|昼)）──$/, '── $1 ($2) ──');
// 発見
a(/^(敵艦隊\d+|敵編隊\d+|【\d+】)? ?発見（状況(\d)）：(.+?) が (.+) に (艦隊|編隊)。(.*?)(?:（(\d+)つ）)?$/,
  (g, m) => `${m[1] ? g[1] + ' ' : ''}sighted (condition ${m[2]}): ${g[3]} reports ${m[5] === '艦隊' ? 'a fleet' : 'a formation'} ${/ of |^\d/.test(g[4]) ? '' : 'at '}${g[4]}. ${g[6]}${m[7] ? ` (×${m[7]})` : ''}`);
a(/^艦隊。(.+)がいる。合計およそ (\d+) 隻$/, (g, m) => `Fleet: ${m[1].split('・').map((k) => ({ '空母': 'carriers', '大型艦': 'large ships', '小型艦': 'small ships' }[k] || tr(k))).join(', ')}; about ${m[2]} ships in all`);
a(/^空母 (\d+)、大型艦 (\d+)、小型艦 (\d+)（(\d+) 隻）$/, 'carriers $1, large ships $2, small ships $3 ($4 ships)');
a(/^編隊。(爆撃機)?(と)?(迎撃機)?、合計およそ (\d+)$/, (g, m) => `Formation: ${[m[1] && 'bombers', m[3] && 'interceptors'].filter(Boolean).join(' and ')}; about ${m[4]} in all`);
a(/^爆撃機 (\d+)、迎撃機 (\d+)、(高高度|低高度)$/, 'bombers $1, interceptors $2, $3');
// 準備
a(new RegExp(`^${PL} (\\d+) を発進準備完了へ(?:（(.+)）)?$`), (g, m) => `${m[2]} ${g[1]} moved to Ready${m[3] ? ` (${g[3]})` : ''}`);
a(new RegExp(`^${PL} (\\d+) を準備中へ$`), '$2 $1 moved to Readying');
a(new RegExp(`^${PL} (\\d+) を準備中へ戻す$`), '$2 $1 moved back to Readying');
// 発着
a(/^(.+) が (.+) に着陸(?:（夜間着陸で (\d+) を失う）)?$/, (g, m) => `${g[1]} landed at ${g[2]}${m[3] ? ` (${m[3]} lost in the night landing)` : ''}`);
a(/^(.+) から (.+) が発進（(最小|標準|最大)の発着能力。このターン (\d+) ヘクスまで）$/, (g, m) => `${g[2]} launched from ${g[1]} (${g[3]} launch capacity; up to ${hexes(m[4])} this turn)`);
a(/^(.+) は発着能力が足りず発進できない$/, '$1 cannot launch: not enough launch capacity');
a(/^(.+) は山を越えるため高高度へ上がる$/, '$1 climbs to high altitude to cross the mountains');
a(/^(.+) は一度に降りきれないので、(\d+) だけ先に降ろす（残りは次のターン）$/, '$1 cannot all land at once: $2 land first (the rest next turn)');
a(new RegExp(`^(.+) の ${PL} (\\d+) は燃料が切れて失われた$`), '$3 $2 of $1 ran out of fuel and were lost');
a(/^(.+) が触接に成功（ダイス (\d+)）$/, '$1 is now shadowing (die $2)');
a(/^(.+) の触接は失敗（ダイス (\d+)）$/, '$1 failed to shadow (die $2)');
a(/^(.+) は燃料が少ないので帰る$/, '$1 is low on fuel and returns');
a(/^(.+) は、帰る先が嵐の中なので (.+) へ向かう$/, '$1 heads for $2: its home is in a storm');
a(/^(.+) が、(空母の艦隊|中身の分からない艦隊)をもう一度確かめに向かう$/, '$1 goes to check $2 again');
a(/^(.+) は命じられた場所に着いた$/, '$1 has reached the ordered position');
// 迎撃・空戦
a(/^(.+)（敵）が、上空の味方の戦闘機のいるヘクス（(.+)）に入ってきた。迎撃するか。$/, '$1 (enemy) has entered a hex with our fighters overhead ($2). Intercept?');
a(/^迎撃の試み（ダイス (\d+)、(\d+) 以上が要る）は失敗$/, 'Interception attempt failed (die $1, needed $2 or more)');
a(/^迎撃の試み（(.+)、ダイス (\d+)）は失敗$/, 'Interception attempt failed ($1, die $2)');
a(/^移動中の迎撃（ダイス (\d+)）が成功$/, 'Interception during movement succeeded (die $1)');
a(/^迎撃：敵は護衛機 (\d+)、爆撃機 (\d+)。味方の迎撃機 (\d+)。どう分けるか。$/, 'Interception: the enemy has $1 escorts and $2 bombers; we have $3 interceptors. How do we split them?');
a(new RegExp(`^(迎撃機→護衛機|護衛機→迎撃機|迎撃機→爆撃機|爆撃機の機銃→迎撃機)：${PL}(\\d+)（BHT (\\d+)、ダイス (\\d+)）→ ${PL} に命中 (\\d+)$`),
  (g, m) => `${{ '迎撃機→護衛機': 'Interceptors → escorts', '護衛機→迎撃機': 'Escorts → interceptors', '迎撃機→爆撃機': 'Interceptors → bombers', '爆撃機の機銃→迎撃機': 'Bomber guns → interceptors' }[m[1]]}: ${g[2]} ${m[3]} (BHT ${m[4]}, die ${m[5]}) → ${hits(m[7])} on ${g[6]}`);
a(/^空対空戦闘（(.+)、(夜|昼)(・雲)?）$/, (g, m) => `Air-to-air combat (${g[1]}, ${g[2]}${m[3] ? ', cloud' : ''})`);
a(new RegExp(`^対空砲火（対空値 (\\d+)、BHT (\\d+)、ダイス (\\d+)）→ ${PL} (\\d+) を撃墜$`), 'AA fire (AA $1, BHT $2, die $3) → $5 $4 shot down');
a(/^対空砲火で (\d+) を撃墜：(.+)$/, 'AA fire shot down $1: $2');
a(new RegExp(`^${PL} (\\d+)（対空値(\\d+)・ダイス(\\d+)）$`), '$1 $2 (AA $3, die $4)');
// 爆撃
a(new RegExp(`^${PL}(\\d+) の目標 (.+) はもう沈んでいた$`), "$3, the target of $1 $2, had already sunk");
a(/^(.+) は、目標の(.+)がもう沈んでいたので攻撃しなかった$/, '$1 did not attack: the target $2 had already sunk');
a(new RegExp(`^${PL}(\\d+) が (.+) を(.+?)（BHT (\\d+)、ダイス (\\d+)）→ 命中 (\\d+)(（甲板の飛行機で2倍）|（地上の飛行機で2倍）)?$`),
  (g, m) => `${g[1]} ${m[2]} attack ${g[3]}: ${g[4]} (BHT ${m[5]}, die ${m[6]}) → ${hits(m[7])}${m[8] ? (m[8].includes('甲板') ? ' (doubled: planes on deck)' : ' (doubled: planes on the ground)') : ''}`);
a(new RegExp(`^攻撃隊の報告：(${PLANE_ALT}|[FBT])(\\d+) が 敵の(.+)を(雷撃|急降下爆撃|爆撃)、(?:命中 (\\d+)（(.+)）|命中なし)$`),
  (g, m) => `Strike report: ${NAMES[m[1]] || m[1]} ${m[2]} ${{ '雷撃': 'torpedoed', '急降下爆撃': 'dive-bombed', '爆撃': 'bombed' }[m[4]]} an enemy ${g[3]}: ${m[5] ? `${hits(m[5])} (${g[6]})` : 'no hits'}`);
a(/^(.+) 沈没！$/, '$1 sunk!');
a(/^(.+) は航行不能になった$/, '$1 is dead in the water');
a(/^(.+) は速力が落ちた$/, '$1 has lost speed');
a(/^(.+) に命中 (\d+)（発着能力 (.+)）$/, (g, m) => `${g[1]} takes ${hits(m[2])} (launch capacity ${m[3]})`);
// 水上戦闘
a(/^水上戦闘（(.+)、(夜|昼)）$/, 'Surface combat ($1, $2)');
a(/^両軍のサイコロ（連合軍 (\d+)、日本軍 (\d+)）で、この戦いの当たりやすさは (\d+)（BHT）$/, 'Dice (Allies $1, Japan $2): the BHT for this battle is $3');
a(/^(連合軍|日本軍)の艦が (.+) を砲撃（砲撃力 (\d+)、ダイス (\d+)）→ (.+)$/, (g, m) => `${side(m[1])} ships fire on ${g[2]} (gunnery ${m[3]}, die ${m[4]}) → ${res(m[5])}`);
a(/^(連合軍|日本軍)の艦が (.+) に魚雷を発射（雷撃力 (\d+)、ダイス (\d+)）→ (.+)$/, (g, m) => `${side(m[1])} ships fire torpedoes at ${g[2]} (torpedo ${m[3]}, die ${m[4]}) → ${res(m[5])}`);
a(/^(連合軍|日本軍)の艦が (.+) に突入して攻撃（突入攻撃の力 (\d+)、ダイス (\d+)）→ (.+)$/, (g, m) => `${side(m[1])} ships close in on ${g[2]} (close attack ${m[3]}, die ${m[4]}) → ${res(m[5])}`);
a(/^護衛の艦が撃ち返して (.+) を砲撃（力 (\d+)、ダイス (\d+)）→ (.+)$/, (g, m) => `Screening ships return fire on ${g[1]} (strength ${m[2]}, die ${m[3]}) → ${res(m[4])}`);
a(/^(.+) の砲台が撃ち返して (.+) を砲撃（砲撃力 (\d+)、ダイス (\d+)）→ (.+)$/, (g, m) => `${g[1]} shore batteries return fire on ${g[2]} (gunnery ${m[3]}, die ${m[4]}) → ${res(m[5])}`);
a(/^(.+) が (.+) を艦砲射撃（砲撃力 (\d+)、ダイス (\d+)）→ (.+)$/, (g, m) => `${g[1]} bombards ${g[2]} (gunnery ${m[3]}, die ${m[4]}) → ${res(m[5])}`);
a(/^(.+) で敵の艦隊と同じヘクスにいる。水上戦闘をしかけるか。$/, 'In the same hex as an enemy fleet at $1. Start surface combat?');
// 攻撃目標
a(new RegExp(`^(.+) の ${PL}(\\d+)（(GP|AP|魚雷)）が敵の上空にいる。目標を選ぶ。$`), (g, m) => `${g[2]} ${m[3]} (${m[4] === '魚雷' ? 'torpedoes' : m[4]}) of ${g[1]} are over the enemy. Choose a target.`);
a(new RegExp(`^${PL} はこの高度と積みものでは、その目標を攻撃できない。$`), '$1 cannot attack that target at this altitude with this load.');
// 補充・勝敗
a(/^補充：(.+)$/, 'Replacements: $1');
a(/^自動勝利：(連合軍|日本軍)（(\d+) 対 (\d+)）$/, 'Automatic victory: $1 ($2 to $3)');
a(/^ゲーム終了：連合軍 (\d+)、日本軍 (\d+) → (.+)$/, (g, m) => `Game over: Allies ${m[1]}, Japan ${m[2]} → ${m[3] === '引き分け' ? 'draw' : (m[3].startsWith('連合軍') ? 'Allied victory' : 'Japanese victory')}`);
a(/^(連合軍|日本軍)の勝ち$/, (g, m) => m[1] === '連合軍' ? 'Allied victory' : 'Japanese victory');
a(/^(引き分け|連合軍の勝ち|日本軍の勝ち)（勝利点 連合軍 (\d+)・日本軍 (\d+)）$/, '$1 (VP: Allies $2, Japan $3)');
a(/^イニシアティブ：(連合軍|日本軍)（(\d+) 対 (\d+)）$/, 'Initiative: $1 ($2 to $3)');
a(/^イニシアティブ：(連合軍|日本軍)$/, 'Initiative: $1');
// 上の帯
a(/^勝利点 連合軍 (\d+)・日本軍 (\d+)$/, 'VP: Allies $1, Japan $2');
a(new RegExp(`^風：(${DIR_ALT})へ吹く（風上は(${DIR_ALT})）$`), (g, m) => `Wind: blowing ${DIRS[m[1]]} (upwind: ${DIRS[m[2]]})`);
a(/^地図をクリックして選ぶ：(.+)$/, 'Click the map to choose: $1');
// 敵の名札
a(/^(.+) へ近づけ$/, 'Approach $1');
a(/^攻撃：(.+)$/, 'Strike: $1');
a(/^(敵艦隊\d+|敵編隊\d+|【\d+】)(敵の艦隊|敵の編隊)?（(\d+時間前|いま|.+?)）(.*)$/, (g, m) => `${g[1]}${m[2] ? (m[2] === '敵の艦隊' ? ' enemy fleet' : ' enemy formation') : ''} (${g[3]})${m[4] ? ' ' + g[4] : ''}`);
a(/^(\d+)時間前$/, '$1 h ago');
a(/^（(.+) に確認）$/, '(confirmed $1)');
a(/^（(.+)が発見）$/, '(sighted by $1)');
a(/^前の印を消す（(\d+)）$/, 'Erase older marks ($1)');
// 索敵の結果
a(new RegExp(`^${AF}（(.+?)から、(.+?)）：(.+)$`), '$1 (from $2, $3): $4');
a(/^(.+) を見つけた$/, 'found $1');
// 艦隊
a(new RegExp(`^(${DIR_ALT})へ進み続ける$`), (g, m) => `keep heading ${DIRS[m[1]]}`);
a(/^発艦が多いので、1ヘクスは風上（(.+)）へ向ける$/, 'Large launch: 1 hex upwind ($1)');
a(/^(.+)：命中 (\d+)\/(\d+)(・航行不能)?$/, (g, m) => `${g[1]}: hits ${m[2]}/${m[3]}${m[4] ? ', dead in the water' : ''}`);
a(/^飛行機 (\d+)$/, 'aircraft $1');
a(/^準備 (\d+) \/ (\d+)$/, 'readied $1 / $2');
a(/^発艦 (\d+)（発着能力 (.+)）：(.+)$/, 'Launching $1 (launch capacity $2): $3');
a(/^(.+) の目的地を地図で選ぶ$/, 'Pick the destination of $1 on the map');
a(/^(.+) の行き先を地図で選ぶ$/, 'Pick where $1 should go on the map');
a(/^準備は1ターンに (\d+) まで$/, 'Readying is limited to $1 per turn');
a(/^(.+)：索敵を (\d+) 本出す（(\d+)°）$/, (g, m) => `${g[1]}: launching ${m[2]} search line${m[2] === '1' ? '' : 's'} (${m[3]}°)`);
a(/^発進準備の B と T が足りず、(\d+) 本だけ出す$/, (g, m) => `Not enough Ready B and T: only ${m[1]} line${m[1] === '1' ? '' : 's'} launched`);
a(/^(.+)：(.+)へ攻撃隊を出す$/, '$1: strike launched against $2');
a(/^(.+)：上空直衛に F (\d+)$/, '$1: F $2 on CAP');
a(/^索敵 → (.+)$/, 'Search → $1'); a(/^攻撃 → (.+)$/, 'Strike → $1');
a(/^上空直衛（(.*)）$/, (g, m) => m[1] ? `CAP (${g[1]})` : 'CAP');
a(/^燃料：あと (\d+) ターン$/, (g, m) => `fuel: ${m[1]} more turn${m[1] === '1' ? '' : 's'}`);
a(/^任務：(.+)$/, 'Mission: $1');
// 報告
a(/^(.+) から (.+) まで$/, '$1 to $2');
a(/^命中 (\d+)$/, (g, m) => hits(m[1]));
a(/^計 (\d+) \/ (\d+)$/, 'total $1 / $2');
a(/^命中 (\d+) \/ (\d+)$/, 'hits $1 / $2');
a(/^(.+)：(.+) から (.+) まで、(\d+) ヘクス（航跡は地図の線）$/, (g, m) => `${g[1]}: from ${g[2]} to ${g[3]}, ${hexes(m[4])} (the track is the line on the map)`);
// 命令の行き先（いちばん最後）
a(/^(.+) へ行け$/, 'Go to $1');
a(/^(.+) へ向かう$/, 'heading for $1');
a(/^(.+) へ$/, 'to $1');

// ===== 語句（文の型に当たらないとき） =====
const P = [
  [new RegExp(`(${PLANE_ALT})(\\d+)`, 'g'), ' $1 $2 '],
  [/命中 ?(\d+)/g, ' hits $1 '], [/対空値 ?(\d+)/g, 'AA $1'], [/ダイス ?(\d+)/g, 'die $1'], [/(\d+)時間前/g, '$1 h ago'],
  [/(\d+) ?ヘクス/g, ' $1 hexes '], [/(\d+) ?隻/g, ' $1 ships '], [/(\d+) ?ターン/g, ' $1 turns '], [/飛行機 (\d+)/g, 'aircraft $1'],
  [/1は約3機/g, '1 = about 3 planes'], [/敵艦隊(\d+)/g, ' Enemy Fleet $1 '], [/敵編隊(\d+)/g, ' Enemy Formation $1 '],
];
const TERMS = Object.assign({}, NAMES, {
  '高高度から水平爆撃': 'high-level bombing', '低高度から水平爆撃': 'low-level bombing', '急降下爆撃': 'dive bombing', '雷撃': 'torpedo attack',
  '魚雷': 'torpedoes', '空母': 'carrier', '軽空母': 'light carrier', '戦艦': 'battleship', '航空巡洋艦': 'aircraft cruiser', '重巡': 'heavy cruiser', '軽巡': 'light cruiser',
  '巡洋艦': 'cruiser', '駆逐艦': 'destroyer', '哨戒艇': 'patrol boat', '大型艦': 'large ships', '小型艦': 'small ships',
  '航行不能': 'dead in the water', '基地': 'base', '敵の艦隊': 'enemy fleet', '敵の編隊': 'enemy formation', '艦隊': 'fleet', '編隊': 'Formation',
  '高高度': 'high altitude', '低高度': 'low altitude', '連合軍': 'Allies', '日本軍': 'Japan', '夜': 'night', '昼': 'day', '嵐': 'storm', '雲': 'cloud',
  '命中なし': 'no hits', 'いま': 'now', '味方': 'friendly', '記録': 'Log',
});
const TERM_RE = new RegExp(Object.keys(TERMS).sort((x, y) => y.length - x.length).map(escRe).join('|'), 'g');
const PUNCT = { '（': ' (', '）': ') ', '：': ': ', '、': ', ', '・': ', ', '。': '. ', '「': ' "', '」': '" ', '！': '!', '？': '?', '／': ' / ', '　': ' ', '－': '−', '＋': '+', '｜': ' | ', '【': '[', '】': ']' };
const PUNCT_RE = /[（）：、・。「」！？／　－＋｜【】]/g;

const JP = /[぀-ヿ一-鿿！-｠　-〿]/;
const cache = new Map();
function splitTop(s, sep) {
  const out = []; let depth = 0, last = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ('（(［['.includes(ch)) depth++;
    else if ('）)］]'.includes(ch)) depth = Math.max(0, depth - 1);
    else if (depth === 0 && s.startsWith(sep, i)) { out.push(s.slice(last, i)); i += sep.length - 1; last = i + 1; }
  }
  out.push(s.slice(last));
  return out;
}
function fill(out, m) {
  const g = m.map((x, i) => i === 0 ? x : (x == null ? '' : tr(x)));
  if (typeof out === 'function') return out(g, m);
  return out.replace(/\$(\d)/g, (_, i) => g[+i] || '');
}
function tidy(s) {
  return s.replace(/ {2,}/g, ' ').replace(/ +([),.:;\]?!])/g, '$1').replace(/([(\[]) +/g, '$1').replace(/([A-Za-z0-9)])\(/g, '$1 (').replace(/: :/g, ':').replace(/\.\.(?!\.)/g, '.').trim();
}
function phraseOnly(core) {
  let s = core;
  for (const [re, out] of P) s = s.replace(re, out);
  s = s.replace(TERM_RE, (k) => ' ' + TERMS[k] + ' ');
  s = s.replace(PUNCT_RE, (c) => PUNCT[c]);
  return tidy(s);
}
const times = (s) => s.replace(/10月(\d+)日 (\d{2})(\d{2})/g, 'Oct $1 $2$3').replace(/(\d+)日(\d{2})(?!\d)/g, 'Oct $1 $200');
function tr(s) {
  if (s == null) return s;
  s = String(s);
  if (!JP.test(s)) return s;
  if (cache.has(s)) return cache.get(s);
  let out;
  if (s.includes('\n')) out = s.split('\n').map(tr).join('\n');
  else {
    const t = times(s);
    if (!JP.test(t)) out = t;
    else {
      const lead = t.match(/^[\s　]*/)[0], trail = t.match(/[\s　]*$/)[0];
      const core = t.slice(lead.length, t.length - trail.length);
      out = core ? trCore(core) : '';
      out = lead.replace(/　/g, ' ') + out + trail.replace(/　/g, ' ');
    }
  }
  cache.set(s, out);
  return out;
}
function trCore(core) {
  if (EXACT[core] !== undefined) return EXACT[core];
  if (NAMES[core] !== undefined) return NAMES[core];
  for (const [re, out] of A) { const m = core.match(re); if (m) return tidy(fill(out, m)); }
  if (core.endsWith('。')) return tr(core.slice(0, -1)) + '.';
  for (const sep of ['。', ' → ', '　', '：', '、']) {
    const parts = splitTop(core, sep);
    if (parts.length > 1 && parts.every((x) => x.trim())) {
      const join = { '。': '. ', ' → ': ' → ', '　': '   ', '：': ': ', '、': ', ' }[sep];
      return parts.map((x) => tr(x.trim())).join(join);
    }
  }
  return phraseOnly(core);
}
function langTranslate(s) {
  const out = tr(s);
  if (out === s) return s;
  return out.replace(/^(\s*)([a-z])/, (m, w, c) => w + c.toUpperCase());
}
window.ftTr = langTranslate;

// ===== 言語の切り替え =====
const LANGS = ['ja', 'en'];
let LANG = 'en';
try {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANGS.includes(q)) { LANG = q; localStorage.setItem('ftscLang', q); }
  else if (LANGS.includes(localStorage.getItem('ftscLang'))) LANG = localStorage.getItem('ftscLang');
  else LANG = /^ja/i.test(navigator.language || '') ? 'ja' : 'en';
} catch (e) {}
const needs = (s) => s != null && JP.test(s);

const recText = new WeakMap(), recAttr = new WeakMap();
const ATTRS = ['title', 'alt'];
let applying = false;
function applyText(node) {
  const v = node.nodeValue;
  const rec = recText.get(node);
  if (rec && ((rec.lang === LANG && v === rec.en) || (v === rec.ja && LANG === 'ja'))) return;
  if (!needs(v)) { if (rec) recText.delete(node); return; }
  const r = { ja: v, en: langTranslate(v), lang: LANG };
  recText.set(node, r);
  if (LANG !== 'ja' && r.en !== v) node.nodeValue = r.en;
}
function applyAttr(el) {
  let recs = recAttr.get(el); if (!recs) recAttr.set(el, recs = {});
  for (const at of ATTRS) {
    const v = el.getAttribute(at); if (v == null) continue;
    const rec = recs[at];
    if (rec && ((rec.lang === LANG && v === rec.en) || (v === rec.ja && LANG === 'ja'))) continue;
    if (!needs(v)) { delete recs[at]; continue; }
    const r = { ja: v, en: langTranslate(v), lang: LANG };
    recs[at] = r;
    if (LANG !== 'ja' && r.en !== v) el.setAttribute(at, r.en);
  }
}
function walk(root, fn) {
  if (root.nodeType === 3) { fn.text(root); return; }
  if (root.nodeType !== 1) return;
  if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
  if (root.classList && root.classList.contains('no-lang')) return;
  if (root.hasAttribute('title') || root.hasAttribute('alt')) fn.attr(root);
  for (const c of root.childNodes) walk(c, fn);
}
function applyAll() { applying = true; walk(document.body, { text: applyText, attr: applyAttr }); applying = false; }
function restoreAll() {
  walk(document.body, {
    text: (n) => { const r = recText.get(n); if (r && n.nodeValue === r.en) n.nodeValue = r.ja; },
    attr: (el) => { const recs = recAttr.get(el) || {}; for (const at of ATTRS) { const r = recs[at]; if (r && el.getAttribute(at) === r.en) el.setAttribute(at, r.ja); } },
  });
}
const observer = new MutationObserver((muts) => {
  if (LANG === 'ja' || applying) return;
  applying = true;
  for (const m of muts) {
    if (m.type === 'characterData') applyText(m.target);
    else if (m.type === 'attributes') applyAttr(m.target);
    else m.addedNodes.forEach((n) => walk(n, { text: applyText, attr: applyAttr }));
  }
  applying = false;
});
let docTitleJa = null;
function redrawMap() { try { if (window.FT_UI && window.FT_UI.setZoom) window.FT_UI.setZoom(window.FT_UI.getZoom()); } catch (e) {} }
function setLang(lang) {
  if (!LANGS.includes(lang)) lang = 'ja';
  if (docTitleJa == null) docTitleJa = document.title;
  if (LANG !== 'ja') restoreAll();
  LANG = lang;
  try { localStorage.setItem('ftscLang', lang); } catch (e) {}
  document.documentElement.lang = lang;
  document.title = lang === 'ja' ? docTitleJa : 'Santa Cruz — Carrier Force Commander';
  document.querySelectorAll('.langsw button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  if (lang !== 'ja') {
    applyAll();
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  } else {
    observer.disconnect();
    restoreAll();
  }
  redrawMap();
}
window.ftSetLang = setLang;
window.ftLang = () => LANG;

// 地図に描く文字（地名・印の番号と時刻）
{
  const P2 = CanvasRenderingContext2D.prototype;
  const of = P2.fillText, os = P2.strokeText;
  P2.fillText = function (t, ...r) { return of.call(this, LANG !== 'ja' && needs(t) ? tr(String(t)) : t, ...r); };
  P2.strokeText = function (t, ...r) { return os.call(this, LANG !== 'ja' && needs(t) ? tr(String(t)) : t, ...r); };
}
// アラート・確認
{
  const al = window.alert.bind(window), cf = window.confirm.bind(window);
  window.alert = (msg) => al(LANG !== 'ja' ? langTranslate(String(msg)) : msg);
  window.confirm = (msg) => cf(LANG !== 'ja' ? langTranslate(String(msg)) : msg);
}
// 記録の窓
{
  const trHtml = (html) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tw = doc.createTreeWalker(doc.documentElement, NodeFilter.SHOW_TEXT);
    const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    for (const n of nodes) if (needs(n.nodeValue)) n.nodeValue = langTranslate(n.nodeValue);
    return '<!DOCTYPE html>' + doc.documentElement.outerHTML;
  };
  const oo = window.open.bind(window);
  window.open = (...args) => {
    const w = oo(...args);
    if (w && LANG !== 'ja') { try { const d = w.document, ow = d.write.bind(d); d.write = (html) => ow(trHtml(String(html))); } catch (e) {} }
    return w;
  };
}

// 言語のボタン（下の帯と、はじめの画面）
document.addEventListener('DOMContentLoaded', () => {
  const sw = () => { const s = document.createElement('span'); s.className = 'langsw no-lang'; s.style.cssText = 'display:inline-flex;gap:4px;margin-left:auto'; s.innerHTML = '<button data-lang="ja">日本語</button><button data-lang="en">English</button>'; return s; };
  const foot = document.getElementById('foot'); if (foot) foot.appendChild(sw());
  const card = document.querySelector('#title .card'); if (card) { const s = sw(); s.style.cssText = 'display:flex;gap:4px;justify-content:flex-end;margin-bottom:8px'; card.insertBefore(s, card.firstChild); }
  const st = document.createElement('style'); st.textContent = '.langsw button[aria-pressed="true"]{background:#3a5a80;border-color:#6a8ab0}'; document.head.appendChild(st);
  document.querySelectorAll('.langsw button').forEach((b) => { b.onclick = () => setLang(b.dataset.lang); });
  setLang(LANG);
});
})();
