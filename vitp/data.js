// 太平洋の覇者（Victory in the Pacific 第2版）のデータ
// 地図: VIP_4_2_2/images/VIP_map_orig2.gif から写した（海域の名前の下の「Ships to (if friendly) ...」と境界線）
// 駒: VIP_4_2_2/images の駒の絵と、登場表 VIP_J_OOA.jpg / VIP_A_OOA.jpg から写した
'use strict';
(function (G) {
  // 海域: J/A = その陣営が支配した時の得点（POC）, adj = 隣の海域
  const SEAS = {
    ALE: { name: 'Aleutian Islands', ja: 'アリューシャン列島', J: 0, A: 1, adj: ['JAP', 'CPO', 'NPO'] },
    NPO: { name: 'North Pacific Ocean', ja: '北太平洋', J: 1, A: 1, adj: ['ALE', 'CPO', 'HAW'] },
    JAP: { name: 'Japanese Islands', ja: '日本列島', J: 3, A: 3, adj: ['ALE', 'CPO', 'MAR', 'IND'] },
    CPO: { name: 'Central Pacific Ocean', ja: '中部太平洋', J: 1, A: 0, adj: ['JAP', 'ALE', 'NPO', 'HAW', 'MSH', 'MAR'] },
    MAR: { name: 'Marianas Islands', ja: 'マリアナ諸島', J: 2, A: 1, adj: ['JAP', 'CPO', 'MSH', 'SPO', 'IND'] },
    MSH: { name: 'Marshall Islands', ja: 'マーシャル諸島', J: 1, A: 1, adj: ['MAR', 'CPO', 'HAW', 'USM', 'SPO'] },
    HAW: { name: 'Hawaiian Islands', ja: 'ハワイ諸島', J: 2, A: 3, adj: ['NPO', 'CPO', 'MSH', 'USM'] },
    IND: { name: 'Indonesia', ja: 'インドネシア', J: 3, A: 1, adj: ['JAP', 'MAR', 'SPO', 'IOC', 'BOB'] },
    SPO: { name: 'South Pacific Ocean', ja: '南太平洋', J: 2, A: 1, adj: ['MAR', 'MSH', 'USM', 'CRL', 'IND'] },
    USM: { name: 'U.S. Mandate', ja: '米国委任統治領', J: 2, A: 2, adj: ['HAW', 'MSH', 'SPO', 'CRL'] },
    CRL: { name: 'Coral Sea', ja: '珊瑚海', J: 2, A: 2, adj: ['SPO', 'USM', 'IOC'] },
    IOC: { name: 'Indian Ocean', ja: 'インド洋', J: 2, A: 0, adj: ['CRL', 'IND', 'BOB'] },
    BOB: { name: 'Bay of Bengal', ja: 'ベンガル湾', J: 2, A: 1, adj: ['IND', 'IOC'] },
  };

  // 港（major: 赤い大きな港）と島の基地。seas = 面している海域
  // noUS / noBR = 地図に書いてある「(No U.S. allowed)」「(No British allowed)」
  const PORTS = {
    YOK: { name: 'Yokosuka Navy Yard', ja: '横須賀', major: true, seas: ['JAP'] },
    TRK: { name: 'Truk', ja: 'トラック', major: true, seas: ['MAR', 'MSH', 'SPO'], noBR: true },
    SAI: { name: 'Saigon', ja: 'サイゴン', major: true, seas: ['IND'] },
    SIN: { name: 'Singapore', ja: 'シンガポール', major: true, seas: ['IND'] },
    CEY: { name: 'Ceylon', ja: 'セイロン', major: true, seas: ['BOB'], noUS: true },
    AUS: { name: 'Australia', ja: 'オーストラリア', major: true, seas: ['IOC', 'CRL'], noBR: true },
    PEA: { name: 'Pearl Harbor', ja: '真珠湾', major: true, seas: ['HAW'], noBR: true, brOK: ['Victorious'] },
    SAM: { name: 'Samoa', ja: 'サモア', major: true, seas: ['USM'], noBR: true },
    ATT: { name: 'Attu', ja: 'アッツ', seas: ['ALE'] },
    DUT: { name: 'Dutch Harbor', ja: 'ダッチハーバー', seas: ['ALE', 'NPO'] },
    OKI: { name: 'Okinawa', ja: '沖縄', seas: ['JAP'] },
    MID: { name: 'Midway', ja: 'ミッドウェー', seas: ['CPO'] },
    SAP: { name: 'Saipan', ja: 'サイパン', seas: ['MAR'] },
    PHI: { name: 'Philippines', ja: 'フィリピン', seas: ['IND', 'MAR'] },
    KWA: { name: 'Kwajalein', ja: 'クェゼリン', seas: ['MSH'] },
    MAL: { name: 'Maloelap', ja: 'マロエラップ', seas: ['MSH'] },
    JOH: { name: 'Johnston Island', ja: 'ジョンストン島', seas: ['HAW'] },
    LAE: { name: 'Lae', ja: 'ラエ', seas: ['IND', 'SPO'] },
    POM: { name: 'Port Moresby', ja: 'ポートモレスビー', seas: ['IOC', 'CRL'] },
    GUA: { name: 'Guadalcanal', ja: 'ガダルカナル', seas: ['SPO', 'CRL'] },
    NHB: { name: 'New Hebrides', ja: 'ニューヘブリディーズ', seas: ['CRL', 'USM'] },
    AND: { name: 'Andaman Islands', ja: 'アンダマン諸島', seas: ['BOB'] },
  };

  // 開始時の支配（登場表の STARTING CONTROL）。ALE と NPO はどちらも支配しない（15.2）
  const START_CTRL = {
    J: { seas: ['JAP', 'MAR', 'MSH'], ports: ['YOK', 'TRK', 'SAI', 'OKI', 'SAP', 'MAL', 'KWA'] },
    A: {
      seas: ['HAW', 'USM', 'CRL', 'SPO', 'CPO', 'IOC', 'BOB', 'IND'],
      ports: ['PEA', 'SAM', 'AUS', 'CEY', 'SIN', 'JOH', 'DUT', 'ATT', 'NHB', 'GUA', 'POM', 'LAE', 'MID', 'AND', 'PHI'],
    },
  };

  // 艦: [名前, 砲撃, 砲撃ボーナス, 航空, 航空ボーナス, 装甲, 速力, 登場, 国, 開始位置]
  // 国: J 日本 / US 米 / BR 英 / AD 豪・蘭（「AD」の水色の駒）
  // 開始位置（連合軍1ターン）: P:港, S:海域, LU:位置不確定グループ
  const SHIPS = [
    // 日本（1ターン 横須賀）
    ['Shokaku', 1, 0, 4, 1, 3, 8, 1, 'J'], ['Zuikaku', 1, 0, 4, 1, 3, 8, 1, 'J'],
    ['Akagi', 1, 0, 4, 1, 4, 6, 1, 'J'], ['Kaga', 1, 0, 4, 1, 4, 5, 1, 'J'],
    ['Soryu', 1, 0, 3, 1, 2, 8, 1, 'J'], ['Hiryu', 1, 0, 3, 1, 1, 8, 1, 'J'],
    ['Ryujo', 0, 0, 2, 1, 1, 5, 1, 'J'], ['Hosho', 0, 0, 1, 1, 1, 4, 1, 'J'],
    ['Zuiho', 0, 0, 2, 1, 0, 5, 1, 'J'],
    ['Mutsu', 5, 0, 0, 0, 5, 4, 1, 'J'], ['Nagato', 5, 0, 0, 0, 5, 4, 1, 'J'],
    ['Fuso', 4, 0, 0, 0, 4, 4, 1, 'J'], ['Hyuga', 4, 0, 0, 0, 4, 4, 1, 'J'],
    ['Ise', 4, 0, 0, 0, 4, 4, 1, 'J'], ['Yamashiro', 4, 0, 0, 0, 4, 4, 1, 'J'],
    ['Haruna', 4, 0, 0, 0, 3, 6, 1, 'J'], ['Hiei', 4, 0, 0, 0, 3, 6, 1, 'J'],
    ['Kirishima', 4, 0, 0, 0, 3, 6, 1, 'J'], ['Kongo', 4, 0, 0, 0, 3, 6, 1, 'J'],
    ['Ashigara', 1, 1, 0, 0, 2, 7, 1, 'J'], ['Atago', 1, 1, 0, 0, 2, 7, 1, 'J'],
    ['Chokai', 1, 1, 0, 0, 2, 7, 1, 'J'], ['Haguro', 1, 1, 0, 0, 2, 7, 1, 'J'],
    ['Maya', 1, 1, 0, 0, 2, 7, 1, 'J'], ['Myoko', 1, 1, 0, 0, 2, 7, 1, 'J'],
    ['Nachi', 1, 1, 0, 0, 2, 7, 1, 'J'], ['Takao', 1, 1, 0, 0, 2, 7, 1, 'J'],
    ['Chikuma', 1, 1, 0, 0, 1, 8, 1, 'J'], ['Kumano', 1, 1, 0, 0, 1, 8, 1, 'J'],
    ['Mikuma', 1, 1, 0, 0, 1, 8, 1, 'J'], ['Mogami', 1, 1, 0, 0, 1, 8, 1, 'J'],
    ['Suzuya', 1, 1, 0, 0, 1, 8, 1, 'J'], ['Tone', 1, 1, 0, 0, 1, 8, 1, 'J'],
    ['Aoba', 1, 1, 0, 0, 1, 7, 1, 'J'], ['Furutaka', 1, 1, 0, 0, 1, 7, 1, 'J'],
    ['Kako', 1, 1, 0, 0, 1, 7, 1, 'J'], ['Kinugasa', 1, 1, 0, 0, 1, 7, 1, 'J'],
    ['Kitakami', 1, 1, 0, 0, 0, 7, 1, 'J'], ['Oi', 1, 1, 0, 0, 0, 7, 1, 'J'],
    // 日本 増援
    ['Shoho', 0, 0, 2, 1, 0, 5, 2, 'J'], ['Junyo', 1, 0, 3, 1, 2, 4, 2, 'J'],
    ['Hiyo', 1, 0, 3, 1, 2, 4, 3, 'J'], ['Yamato', 6, 0, 0, 0, 9, 5, 3, 'J'],
    ['Musashi', 6, 0, 0, 0, 9, 5, 5, 'J'],
    ['Chiyoda', 0, 0, 1, 0, 1, 6, 7, 'J'], ['Chitose', 0, 0, 1, 0, 1, 6, 7, 'J'],
    ['Ryuho', 0, 0, 1, 0, 0, 4, 7, 'J'], ['Taiho', 0, 0, 3, 0, 3, 7, 7, 'J'],
    ['Unryu', 1, 0, 3, 0, 2, 7, 8, 'J'], ['Amagi', 1, 0, 3, 0, 2, 7, 8, 'J'],
    ['Katsuragi', 1, 0, 3, 0, 2, 7, 9, 'J'], ['Shinano', 1, 0, 3, 0, 9, 5, 9, 'J'],

    // 連合軍 1ターン 真珠湾（戦艦の列）
    ['Nevada', 4, 0, 0, 0, 4, 3, 1, 'US', 'P:PEA'], ['Arizona', 4, 0, 0, 0, 4, 3, 1, 'US', 'P:PEA'],
    ['West Virginia', 5, 0, 0, 0, 5, 3, 1, 'US', 'P:PEA'], ['Tennessee', 4, 0, 0, 0, 5, 3, 1, 'US', 'P:PEA'],
    ['Oklahoma', 4, 0, 0, 0, 4, 3, 1, 'US', 'P:PEA'], ['Maryland', 5, 0, 0, 0, 5, 3, 1, 'US', 'P:PEA'],
    ['California', 4, 0, 0, 0, 5, 3, 1, 'US', 'P:PEA'], ['Pennsylvania', 4, 0, 0, 0, 4, 3, 1, 'US', 'P:PEA'],
    ['New Orleans', 1, 0, 0, 0, 1, 7, 1, 'US', 'P:PEA'], ['San Francisco', 1, 0, 0, 0, 1, 7, 1, 'US', 'P:PEA'],
    // 海上（動けない）
    ['Hermes', 1, 0, 1, 0, 2, 4, 1, 'BR', 'S:BOB'], ['Revenge', 4, 0, 0, 0, 4, 3, 1, 'BR', 'S:BOB'],
    ['Prince of Wales', 4, 0, 0, 0, 5, 6, 1, 'BR', 'S:IND'], ['Repulse', 3, 0, 0, 0, 3, 6, 1, 'BR', 'S:IND'],
    ['Louisville', 1, 0, 0, 0, 1, 7, 1, 'US', 'S:CRL'], ['Pensacola', 1, 0, 0, 0, 1, 7, 1, 'US', 'S:USM'],
    ['Indianapolis', 1, 0, 0, 0, 1, 7, 1, 'US', 'S:HAW'], ['Minneapolis', 1, 0, 0, 0, 1, 7, 1, 'US', 'S:HAW'],
    // 港（動ける）
    ['Houston', 1, 0, 0, 0, 1, 7, 1, 'US', 'P:PHI'],
    ['Exeter', 1, 0, 0, 0, 1, 7, 1, 'BR', 'P:SIN'], ['De Ruyter', 1, 0, 0, 0, 1, 7, 1, 'AD', 'P:SIN'],
    ['Australia', 1, 0, 0, 0, 1, 7, 1, 'AD', 'P:AUS'], ['Canberra', 1, 0, 0, 0, 1, 7, 1, 'AD', 'P:AUS'],
    // 位置不確定
    ['Enterprise', 0, 0, 4, 1, 2, 7, 1, 'US', 'LU:W'], ['Salt Lake City', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:W'],
    ['Northampton', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:W'], ['Chester', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:W'],
    ['Lexington', 1, 0, 4, 1, 3, 7, 1, 'US', 'LU:X'], ['Chicago', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:X'],
    ['Portland', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:X'], ['Astoria', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:X'],
    ['Saratoga', 1, 0, 4, 1, 3, 7, 1, 'US', 'LU:Y'],
    ['Hornet', 0, 0, 4, 1, 2, 7, 1, 'US', 'LU:Z'], ['Yorktown', 0, 0, 4, 1, 2, 7, 1, 'US', 'LU:Z'],
    ['Vincennes', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:Z'], ['Quincy', 1, 0, 0, 0, 1, 7, 1, 'US', 'LU:Z'],
    // 2ターン
    ['Royal Sovereign', 4, 0, 0, 0, 4, 3, 2, 'BR'], ['Ramillies', 4, 0, 0, 0, 4, 3, 2, 'BR'],
    ['Resolution', 4, 0, 0, 0, 4, 3, 2, 'BR'], ['Warspite', 4, 0, 0, 0, 4, 4, 2, 'BR'],
    ['Indomitable', 0, 0, 2, 0, 2, 7, 2, 'BR'], ['Formidable', 0, 0, 2, 0, 2, 7, 2, 'BR'],
    ['Cornwall', 1, 0, 0, 0, 1, 7, 2, 'BR'], ['Dorsetshire', 1, 0, 0, 0, 1, 7, 2, 'BR'],
    ['New Mexico', 4, 0, 0, 0, 5, 3, 2, 'US'], ['Idaho', 4, 0, 0, 0, 5, 3, 2, 'US'],
    // 3ターン
    ['North Carolina', 5, 0, 0, 0, 6, 5, 3, 'US'], ['Mississippi', 4, 0, 0, 0, 5, 3, 3, 'US'],
    ['Colorado', 5, 0, 0, 0, 5, 3, 3, 'US'],
    ['Valiant', 4, 0, 0, 0, 4, 4, 3, 'BR'], ['Illustrious', 0, 0, 2, 0, 2, 7, 3, 'BR'],
    // 4ターン
    ['South Dakota', 5, 1, 0, 0, 6, 5, 4, 'US'], ['Indiana', 5, 1, 0, 0, 6, 5, 4, 'US'],
    ['Washington', 5, 0, 0, 0, 6, 5, 4, 'US'], ['Wasp', 0, 0, 4, 1, 2, 6, 4, 'US'],
    ['Devonshire', 1, 0, 0, 0, 1, 7, 4, 'BR'], ['Shropshire', 1, 0, 0, 0, 1, 7, 4, 'BR'],
    // 5ターン
    ['Massachusetts', 5, 1, 0, 0, 6, 5, 5, 'US'], ['Wichita', 1, 0, 0, 0, 1, 7, 5, 'US'],
    ['Victorious', 0, 0, 2, 0, 2, 7, 5, 'BR'],
    // 6ターン
    ['Alabama', 5, 1, 0, 0, 6, 5, 6, 'US'], ['Essex', 1, 0, 4, 1, 3, 7, 6, 'US'],
    ['CV 10', 1, 0, 4, 1, 3, 7, 6, 'US'], ['CV 16', 1, 0, 4, 1, 3, 7, 6, 'US'],
    ['Independence', 0, 0, 2, 1, 2, 7, 6, 'US'], ['Princeton', 0, 0, 2, 1, 2, 7, 6, 'US'],
    ['Belleau Wood', 0, 0, 2, 1, 2, 7, 6, 'US'], ['Cowpens', 0, 0, 2, 1, 2, 7, 6, 'US'],
    ['Monterey', 0, 0, 2, 1, 2, 7, 6, 'US'], ['Baltimore', 1, 0, 0, 0, 2, 7, 6, 'US'],
    ['Boston', 1, 0, 0, 0, 2, 7, 6, 'US'],
    // 7ターン
    ['Iowa', 5, 1, 0, 0, 9, 7, 7, 'US'], ['New Jersey', 5, 1, 0, 0, 9, 7, 7, 'US'],
    ['Intrepid', 1, 0, 4, 1, 3, 7, 7, 'US'], ['CV 12', 1, 0, 4, 1, 3, 7, 7, 'US'],
    ['Bunker Hill', 1, 0, 4, 1, 3, 7, 7, 'US'], ['CV 18', 1, 0, 4, 1, 3, 7, 7, 'US'],
    ['Bataan', 0, 0, 2, 1, 2, 7, 7, 'US'], ['Cabot', 0, 0, 2, 1, 2, 7, 7, 'US'],
    ['Langley II', 0, 0, 2, 1, 2, 7, 7, 'US'], ['Canberra II', 1, 0, 0, 0, 2, 7, 7, 'US'],
    ['Quincy II', 1, 0, 0, 0, 2, 7, 7, 'US'],
    // 8ターン
    ['Wisconsin', 5, 1, 0, 0, 9, 7, 8, 'US'], ['Missouri', 5, 1, 0, 0, 9, 7, 8, 'US'],
    ['Ticonderoga', 1, 0, 4, 1, 3, 7, 8, 'US'], ['San Jacinto', 0, 0, 2, 1, 2, 7, 8, 'US'],
    // 9ターン（選択ルール19）
    ['New York', 4, 0, 0, 0, 4, 3, 9, 'US'], ['Texas', 4, 0, 0, 0, 4, 3, 9, 'US'],
    ['Alaska', 3, 0, 0, 0, 4, 7, 9, 'US'], ['Franklin', 1, 0, 4, 1, 3, 7, 9, 'US'],
    ['Shangri-La', 1, 0, 4, 1, 3, 7, 9, 'US'],
  ];

  // 基地航空隊: [名前, 航空, 防御, 登場, 陣営, 国, 開始位置]
  const AIRS = [
    ['21 AirFlot', 3, 4, 1, 'J', 'J'], ['22 AirFlot', 3, 4, 1, 'J', 'J'], ['23 AirFlot', 3, 4, 1, 'J', 'J'],
    ['24 AirFlot', 3, 4, 1, 'J', 'J'], ['25 AirFlot', 3, 4, 1, 'J', 'J'], ['26 AirFlot', 3, 4, 1, 'J', 'J'],
    ['7th A.F.', 2, 4, 1, 'A', 'US', 'P:PEA'], ['5th A.F.', 2, 4, 1, 'A', 'US', 'S:IND'],
    ['10th A.F.', 2, 4, 2, 'A', 'US'], ['11th A.F.', 2, 4, 2, 'A', 'US'],
    ['RAAF', 2, 4, 3, 'A', 'AD'], ['RNZAF', 2, 4, 3, 'A', 'AD'],
    ['Marine', 2, 4, 4, 'A', 'US'], ['13th A.F.', 2, 4, 4, 'A', 'US'],
    ['14th A.F.', 2, 4, 5, 'A', 'US'], ['Naval', 2, 4, 5, 'A', 'US'],
  ];

  // 上陸部隊: [名前, 装甲, 速力, 登場, 陣営, 国]
  const AMPHS = [
    ['Yokosuka SNLF', 3, 3, 1, 'J', 'J'], ['Sasebo SNLF', 3, 3, 2, 'J', 'J'], ['Kure SNLF', 3, 3, 3, 'J', 'J'],
    ['1 Marines', 4, 3, 3, 'A', 'US'], ['2 Marines', 4, 3, 3, 'A', 'US'], ['3 Marines', 4, 3, 5, 'A', 'US'],
    ['4 Marines', 4, 3, 6, 'A', 'US'], ['5 Marines', 4, 3, 8, 'A', 'US'],
  ];

  // 潜水艦: 砲撃1（ボーナスあり）, 装甲0。I-Boat は 7ターンに除く、F-Boat は 7ターンに来る
  const SUBS = [
    ['I-Boat', 'J', 'J', 1, 7, 'YOK'],
    ['F-Boat', 'A', 'US', 7, 99, 'PEA'],
  ];

  // 連合軍の除く艦（4.42）。name があればその艦、cls は同じ種類で代える時の種類
  // cls: 'BB' = 戦艦（4-4-3, 4-4-4, 4-5-6, 3-3-6）, 'CV027' = 0-2-7 空母（Hermes は別）
  const REMOVALS = {
    4: [{ cls: 'CV027' }, { cls: 'CV027' }],
    5: [{ name: 'Resolution', cls: 'BB' }, { name: 'Revenge', cls: 'BB' }, { name: 'Valiant', cls: 'BB' }, { name: 'Warspite', cls: 'BB' }],
    6: [{ name: 'Victorious', cls: 'CV027' }],
    7: [{ cls: 'CV027' }, { cls: 'BB443' }],
  };

  // 修理（11章と登場表）
  const PEARL_REPAIR = [0, 3, 6, 9, 12, 15, 15, 15, 15]; // 1〜9ターン
  const JAPAN_REPAIR = 6; // 横須賀

  const DATA = { SEAS, PORTS, START_CTRL, SHIPS, AIRS, AMPHS, SUBS, REMOVALS, PEARL_REPAIR, JAPAN_REPAIR };
  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  else G.VITP_DATA = DATA;
})(typeof globalThis !== 'undefined' ? globalThis : this);
