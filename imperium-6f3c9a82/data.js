// インペリウム（GDW 1977）観戦アプリのデータ：星系・航路・艦の性能・表
// 座標は map.jpg（1796×1392、元の星図の半分）のピクセル
(function (root) {
  // 星系：id → { name, x, y（恒星の位置）, cls（1:居住可能な惑星あり 2:惑星あり 3:惑星なし）, planets:[{id,name,x,y,cls}] }
  const P = (id, name, x, y, cls) => ({ id, name, x: x / 2, y: y / 2, cls });
  const S = (id, name, x, y, planets) => ({ id, name, x: x / 2, y: y / 2, planets, cls: planets.length === 0 ? 3 : planets.some(p => p.cls === 1) ? 1 : 2 });
  const SYSTEMS = [
    S('sol', 'Sol', 2039, 1449, [P('sol', 'Sol', 2040, 1336, 1)]),
    S('acen', 'Alpha Centauri', 1941, 1731, [P('acenA', 'Alpha Centauri A', 1845, 1673, 1), P('acenB', 'Alpha Centauri B', 1942, 1617, 1)]),
    S('dingir', 'Dingir', 968, 267, [P('dingir', 'Dingir', 870, 323, 1)]),
    S('shulgi', 'Shulgi', 1261, 327, [P('shulgi', 'Shulgi', 1261, 211, 2)]),
    S('kinunir', 'Kinunir', 1453, 216, [P('kinunir', 'Kinunir', 1553, 154, 2)]),
    S('allamu', 'Shulgilli/Allamu', 1650, 438, [P('shulgilli', 'Shulgilli', 1553, 492, 2), P('allamu', 'Allamu', 1650, 323, 2)]),
    S('karkhar', 'Karkhar', 1356, 606, [P('karkhar', 'Karkhar', 1455, 660, 2)]),
    S('zaggisi', 'Zaggisi', 1261, 774, [P('zaggisi', 'Zaggisi', 1358, 830, 2)]),
    S('altair', 'Altair', 869, 774, []),
    S('apishal', 'Apishal', 1163, 1056, [P('apishal', 'Apishal', 1065, 1111, 2)]),
    S('eindi', 'Epsilon Indi', 1746, 828, [P('eindi', 'Epsilon Indi', 1845, 885, 2)]),
    S('enki', 'Enki Kalamma', 1942, 492, [P('enki', 'Enki Kalamma', 2039, 435, 2)]),
    S('gashidda', 'Gashidda', 2039, 99, [P('gashidda', 'Gashidda', 1943, 154, 1)]),
    S('shuruppak', 'Shuruppak', 2138, 718, [P('shuruppak', 'Shuruppak', 2137, 604, 2)]),
    S('markhashi', 'Markhashi', 2331, 1055, [P('markhashi', 'Markhashi', 2235, 1110, 2)]),
    S('ishkur', 'Ishkur', 2430, 97, [P('ishkur', 'Ishkur', 2527, 154, 1)]),
    S('tauceti', 'Tau Ceti', 2431, 774, [P('tauceti', 'Tau Ceti', 2429, 659, 1)]),
    S('eeri', 'Epsilon Eridani', 2527, 941, [P('eeri', 'Epsilon Eridani', 2624, 886, 1)]),
    S('luuru', 'Luuru', 3306, 269, [P('luuru', 'Luuru', 3306, 379, 2)]),
    S('nusku', 'Nusku/Dushaam', 1065, 1448, [P('nusku', 'Nusku', 968, 1505, 1), P('dushaam', 'Dushaam', 1163, 1504, 2)]),
    S('agidda', 'Agidda', 1359, 1506, [P('agidda', 'Agidda', 1357, 1616, 2)]),
    S('ishim', 'Ishimshulgi', 969, 1843, [P('ishim', 'Ishimshulgi', 1066, 1786, 2)]),
    S('lagash', 'Lagash/Amarku', 869, 1899, [P('lagash', 'Lagash', 773, 1842, 1), P('amarku', 'Amarku', 870, 2011, 1)]),
    S('ninkhur', 'Ninkhur Sagga', 1062, 2233, [P('ninkhur', 'Ninkhur Sagga', 968, 2293, 2)]),
    S('mukhaldim', 'Mukhaldim', 1260, 2461, [P('mukhaldim', 'Mukhaldim', 1163, 2518, 2)]),
    S('kagu', 'Kagukhasaggan', 1553, 2293, [P('kagu', 'Kagukhasaggan', 1650, 2349, 2)]),
    S('barnard', "Barnard's Star", 1651, 1450, [P('barnard', "Barnard's Star", 1650, 1334, 2)]),
    S('proxima', 'Proxima Centauri', 2040, 1785, [P('proxima', 'Proxima Centauri', 2040, 1898, 2)]),
    S('ember', 'Ember', 2040, 2235, [P('ember', 'Ember', 1942, 2292, 2)]),
    S('peraspera', 'Peraspera', 2234, 1902, [P('peraspera', 'Peraspera', 2234, 1787, 2)]),
    S('loki', 'Loki', 2234, 2122, [P('loki', 'Loki', 2235, 2236, 2)]),
    S('junction', 'Junction', 2431, 1673, [P('junction', 'Junction', 2429, 1561, 2)]),
    S('midway', 'Midway', 2431, 1787, [P('midway', 'Midway', 2429, 1897, 2)]),
    S('dismal', 'Dismal', 2624, 2349, [P('dismal', 'Dismal', 2721, 2404, 2)]),
    S('sirius', 'Sirius', 2621, 1224, []),
    S('procyon', 'Procyon', 2820, 1450, [P('procyon', 'Procyon', 2917, 1505, 2)]),
    S('hades', 'Hades', 2816, 1898, [P('hades', 'Hades', 2721, 1841, 2)]),
    S('inferno', 'Inferno', 2818, 2012, [P('inferno', 'Inferno', 2821, 2124, 2)]),
    S('mirabilis', 'Mirabilis', 2915, 605, [P('mirabilis', 'Mirabilis', 2916, 492, 1)]),
    S('hephaistos', 'Hephaistos', 2915, 1733, [P('hephaistos', 'Hephaistos', 2819, 1673, 2)]),
    S('calgary', 'Calgary', 3014, 1786, [P('calgary', 'Calgary', 3112, 1729, 2)]),
    S('ys', 'Ys', 3114, 1166, [P('ys', 'Ys', 3014, 1111, 2)]),
    S('forlorn', 'Forlorn', 3114, 2067, [P('forlorn', 'Forlorn', 3209, 2124, 2)]),
    S('smade', "Smade's Star", 3306, 2514, [P('smade', "Smade's Star", 3209, 2573, 2)]),
    S('remulak', 'Remulak', 3402, 1447, [P('remulak', 'Remulak', 3306, 1504, 2)]),
    S('sarpedon', 'Sarpedon', 3305, 826, [P('sarpedon', 'Sarpedon', 3306, 717, 2)]),
  ];
  // 星系名の日本語
  const JA = {
    sol: '太陽系', acen: 'アルファ・ケンタウリ', dingir: 'ディンギル', shulgi: 'シュルギ', kinunir: 'キヌニル', allamu: 'シュルギリ／アラム',
    karkhar: 'カルカル', zaggisi: 'ザギシ', altair: 'アルタイル', apishal: 'アピシャル', eindi: 'イプシロン・インディ', enki: 'エンキ・カラマ',
    gashidda: 'ガシダ', shuruppak: 'シュルッパク', markhashi: 'マルカシ', ishkur: 'イシュクル', tauceti: 'タウ・ケチ', eeri: 'イプシロン・エリダニ',
    luuru: 'ルール', nusku: 'ヌスク／ドゥシャーム', agidda: 'アギッダ', ishim: 'イシムシュルギ', lagash: 'ラガシュ／アマルク', ninkhur: 'ニンフル・サッガ',
    mukhaldim: 'ムハルディム', kagu: 'カグハサッガン', barnard: 'バーナード星', proxima: 'プロキシマ・ケンタウリ', ember: 'エンバー', peraspera: 'ペラスペラ',
    loki: 'ロキ', junction: 'ジャンクション', midway: 'ミッドウェイ', dismal: 'ディズマル', sirius: 'シリウス', procyon: 'プロキオン', hades: 'ハデス',
    inferno: 'インフェルノ', mirabilis: 'ミラビリス', hephaistos: 'ヘファイストス', calgary: 'カルガリー', ys: 'イス', forlorn: 'フォーローン',
    smade: 'スメイド星', remulak: 'リミュラック', sarpedon: 'サルペドン',
  };
  // 惑星名の日本語（星系と違うものだけ）
  const JA_PLANET = { acenA: 'アルファ・ケンタウリA', acenB: 'アルファ・ケンタウリB', shulgilli: 'シュルギリ', allamu: 'アラム', nusku: 'ヌスク', dushaam: 'ドゥシャーム', lagash: 'ラガシュ', amarku: 'アマルク' };
  // 航路（跳躍の道）
  const ROUTES = [
    ['dingir', 'shulgi'], ['shulgi', 'kinunir'], ['shulgi', 'allamu'], ['shulgi', 'karkhar'], ['shulgi', 'zaggisi'],
    ['kinunir', 'allamu'], ['kinunir', 'karkhar'], ['karkhar', 'allamu'], ['karkhar', 'zaggisi'], ['karkhar', 'eindi'],
    ['allamu', 'enki'], ['allamu', 'eindi'], ['eindi', 'enki'], ['eindi', 'shuruppak'],
    ['zaggisi', 'altair'], ['zaggisi', 'apishal'], ['altair', 'apishal'], ['apishal', 'nusku'],
    ['enki', 'gashidda'], ['enki', 'shuruppak'], ['gashidda', 'ishkur'],
    ['shuruppak', 'tauceti'], ['shuruppak', 'markhashi'], ['shuruppak', 'eeri'],
    ['tauceti', 'markhashi'], ['tauceti', 'eeri'], ['eeri', 'markhashi'], ['markhashi', 'sirius'], ['sirius', 'procyon'],
    ['mirabilis', 'sarpedon'], ['sarpedon', 'ys'], ['ys', 'procyon'], ['ys', 'remulak'],
    ['nusku', 'agidda'], ['agidda', 'barnard'], ['nusku', 'ishim'], ['ishim', 'lagash'], ['ishim', 'ninkhur'], ['lagash', 'ninkhur'],
    ['ninkhur', 'mukhaldim'], ['mukhaldim', 'kagu'],
    ['barnard', 'sol'], ['barnard', 'acen'], ['sol', 'acen'], ['sol', 'proxima'], ['sol', 'junction'], ['acen', 'proxima'],
    ['proxima', 'junction'], ['proxima', 'midway'], ['proxima', 'loki'], ['proxima', 'ember'],
    ['junction', 'midway'], ['junction', 'peraspera'], ['junction', 'procyon'], ['junction', 'hades'],
    ['midway', 'peraspera'], ['midway', 'loki'], ['midway', 'hades'], ['midway', 'inferno'],
    ['peraspera', 'loki'], ['peraspera', 'ember'], ['loki', 'ember'], ['loki', 'dismal'],
    ['procyon', 'hephaistos'], ['procyon', 'hades'], ['procyon', 'calgary'], ['procyon', 'forlorn'],
    ['hephaistos', 'hades'], ['hephaistos', 'calgary'], ['hephaistos', 'forlorn'],
    ['calgary', 'hades'], ['calgary', 'inferno'], ['calgary', 'forlorn'],
    ['hades', 'inferno'], ['hades', 'forlorn'], ['inferno', 'forlorn'], ['inferno', 'dismal'],
  ];
  // 帝国の増援が盤外から入る星系
  const ENTRY = ['ishkur', 'gashidda', 'kinunir', 'dingir'];
  // 行星改造ができない星（恒星がM型）
  const M_STAR = new Set(['shulgi', 'kinunir', 'allamu', 'karkhar', 'zaggisi', 'apishal', 'enki', 'shuruppak', 'markhashi', 'luuru', 'agidda',
    'ninkhur', 'mukhaldim', 'kagu', 'barnard', 'proxima', 'ember', 'peraspera', 'loki', 'junction', 'midway', 'dismal', 'hades', 'inferno',
    'hephaistos', 'calgary', 'ys', 'forlorn', 'smade', 'remulak']);

  // 艦：B（光線）M（ミサイル）S（防御幕）N（整備）。cost、build（完成までのターン）
  const SHIPS = {
    I: {
      SC: [1, 1, 1, 1], DD: [2, 2, 2, 2], CL: [2, 4, 3, 3], CR: [5, 5, 5, 4], CS: [2, 7, 4, 4], CA: [7, 5, 5, 4],
      B1: [4, 9, 8, 6], B2: [6, 10, 8, 5], BB: [7, 12, 9, 5], M: [0, 10, 7, 3], MS: [0, 0, 1, 1], F: [1, 2, 2, 1], TR: [0, 0, 1, 1], AO: [0, 0, 1, 1],
    },
    T: {
      SC: [2, 0, 1, 1], DD: [3, 1, 2, 2], CL: [5, 1, 4, 3], CR: [6, 6, 6, 4], CS: [0, 8, 5, 4], B: [10, 9, 7, 6], BB: [12, 9, 9, 5],
      M: [9, 0, 8, 3], MB: [0, 6, 1, 1], MS: [0, 0, 2, 1], F: [2, 1, 2, 1], TR: [0, 0, 1, 1], AO: [0, 0, 1, 1],
    },
  };
  const COST = { OP: 4, PD: 10, REG: 2, JT: 3, SC: 1, DD: 3, CL: 6, CS: 10, CR: 12, CA: 14, B: 16, B1: 16, B2: 18, BB: 20, M: 6, MB: 4, MS: 7, F: 1, TR: 1, AO: 2 };
  const BUILD_TIME = { B: 2, B1: 2, B2: 2, BB: 2 };
  const CAPITAL = new Set(['B', 'B1', 'B2', 'BB']);       // 主力艦（歩兵を1つ運べる）
  const NONCOMBAT = new Set(['TR', 'AO', 'MS']);           // 戦闘力のない艦
  const NOJUMP = new Set(['M', 'F']);                      // 跳躍できない
  const SHIP_NAME = {
    en: { SC: 'scout', DD: 'destroyer', CL: 'light cruiser', CR: 'heavy cruiser', CS: 'strike cruiser', CA: 'attack cruiser', B: 'dreadnought', B1: 'dreadnought', B2: 'improved dreadnought', BB: 'battleship', M: 'monitor', MB: 'missile boat', MS: 'mothership', F: 'fighter wing', TR: 'transport', AO: 'tanker' },
    ja: { SC: '偵察艦', DD: '駆逐艦', CL: '軽巡洋艦', CR: '重巡洋艦', CS: '打撃巡洋艦', CA: '攻撃巡洋艦', B: '弩級戦艦', B1: '弩級戦艦', B2: '改弩級戦艦', BB: '戦艦', M: 'モニター艦', MB: 'ミサイル艇', MS: '母艦', F: '戦闘機隊', TR: '輸送艦', AO: '給油艦' },
  };

  // 光線戦闘結果表：行＝光線値1〜12、列＝防御幕1〜9。この目以上で撃破
  const BEAM = [
    [4, 4, 5, 6, 6, 7, 7, 8, 9], [3, 4, 5, 5, 6, 7, 7, 8, 8], [3, 4, 4, 5, 6, 6, 7, 8, 8], [2, 3, 4, 5, 5, 6, 7, 7, 8],
    [2, 3, 4, 4, 5, 6, 6, 7, 8], [2, 3, 3, 4, 5, 5, 6, 7, 7], [1, 2, 3, 4, 4, 5, 6, 6, 7], [1, 2, 3, 3, 4, 5, 5, 6, 7],
    [1, 2, 2, 3, 4, 4, 5, 6, 6], [1, 1, 2, 2, 3, 4, 5, 5, 6], [1, 1, 1, 2, 3, 3, 4, 5, 5], [1, 1, 1, 2, 2, 3, 3, 4, 4],
  ];
  const MISSILE = [
    [5, 6, 6, 7, 7, 7, 7, 8, 8], [5, 5, 6, 6, 7, 7, 7, 7, 8], [5, 5, 5, 6, 6, 7, 7, 7, 7], [4, 5, 5, 5, 6, 6, 7, 7, 7],
    [4, 4, 5, 5, 5, 6, 6, 6, 7], [4, 4, 4, 5, 5, 5, 6, 6, 6], [3, 4, 4, 4, 5, 5, 5, 6, 6], [3, 3, 4, 4, 4, 5, 5, 5, 6],
    [3, 3, 3, 4, 4, 4, 5, 5, 5], [2, 3, 3, 3, 4, 4, 4, 5, 5], [2, 2, 3, 3, 3, 4, 4, 4, 5], [2, 2, 2, 3, 3, 3, 4, 4, 4],
  ];
  // 惑星砲撃表：列＝ミサイル合計 0-6,7-13,14-20,21-27,28-34,35-41,42+。行＝目1〜6。'N' 無力化 'D' 撃破
  const BOMB = [
    ['', 'N', 'N', 'D', 'D', 'D', 'D'], ['', '', 'N', 'N', 'D', 'D', 'D'], ['', '', '', 'N', 'N', 'D', 'D'],
    ['', '', '', '', 'N', 'N', 'D'], ['', '', '', '', '', 'N', 'N'], ['', '', '', '', '', '', 'N'],
  ];
  // 対空射撃：この目以下で撃破（防御幕7以上は目に+1）
  const AA = { world: 3, outpost: 2, PD: 2 };
  // 和平の長さ
  const PEACE = [1, 2, 3, 4, 5, 6]; // 3 と 5 は振り足し
  const ATTRITION = { 1: null, 2: 6, 3: 5, 4: 4 }; // 5以上は 3
  const ATTR_MOD = { 1: 4, 2: 3, 3: 2, 4: 1 };
  const OFFENSIVE = [['B2', 'B2', 'CA', 'CA'], ['B1', 'B1', 'CA', 'CA'], ['B1', 'B1', 'CA', 'CA'], ['B2', 'B2', 'B2', 'CA', 'CA'], ['BB', 'CA'], ['BB', 'BB', 'CA']];

  const D = { SYSTEMS, JA, JA_PLANET, ROUTES, ENTRY, M_STAR, SHIPS, COST, BUILD_TIME, CAPITAL, NONCOMBAT, NOJUMP, SHIP_NAME, BEAM, MISSILE, BOMB, AA, PEACE, ATTRITION, ATTR_MOD, OFFENSIVE };
  if (typeof module !== 'undefined') module.exports = D; else root.IMP_DATA = D;
})(this);
