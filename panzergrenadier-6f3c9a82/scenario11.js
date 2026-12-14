// シナリオ11: セルの死闘 (1944年12月25日)
// 「バルジの戦い」最後の激戦。ドイツ第2装甲師団を主力とする攻撃と、アメリカ第2機甲師団・イギリス第27機甲旅団の反撃。
// シナリオカード sc/Save0043.JPG から作成（2026-12-07）
// マップ: カードでは地図A・X・Gを左から並べ（北が上）、両プレイヤーが地図を選ぶ。
//   このゲームの六角形の並びに合わせ、カードの図を90度回した向きで、上から 地図A=マップ3（連合軍側）・地図X=マップ7・地図G=マップ6（ドイツ軍側）と縦に並べた（mapdata11.js）。
//   画面の上が地図西端（連合軍の登場側）、下が地図東端（ドイツ軍の登場側）。地図の選択はまだできない（決まった3枚）
// 部隊が登場する道路ヘクス: ドイツ第2装甲師団=1628、装甲教導師団ほか=2628、アメリカ第2機甲師団=0502、イギリス第27機甲旅団=1702

const SCENARIO_11 = {
  id: 11,
  name: 'セルの死闘',
  date: '1944年12月25日',
  description: 'バルジの戦い最後の激戦、ディナン東の小さな町セル。ドイツ第2装甲師団と装甲教導師団の一部が最後の攻撃に出る。迎え撃つのはアメリカ第2機甲師団とイギリス第27機甲旅団。',
  map: 11,
  mapImages: ['map/m3.jpg', 'map/m7.jpg', 'map/m6.jpg'],  // 上から順に縦連結（回転なし）
  mapImageRotate: 0,
  mapImageOffsets: [{ x:0, y:0 }, { x:2, y:7 }, { x:-11, y:9 }],
  maxTurn: 14,
  // イニシアチブ: スタート＝5（ダイスを振り合って大きな目を出した側）／変化1
  initiative: { start: 5, side: Math.random() < 0.5 ? 'german' : 'allied', shift: 1 },
  visionRange: 12,
  ammoCheck: true,
  ammoDepletionRoll: { allied: 1, german: 3 },  // 連合軍0-1、ドイツ軍0-3
  ammoRecoveryHexes: { allied: ['0502','1702'], german: ['1628','2628'] },
  airSupport: false,
  heavyBombers: [],
  fighterBombers: [],
  offBoardArtillery: [],
  noUSUKStack: true,  // アメリカ軍とイギリス軍はスタックしたり共同で攻撃することができない
  // 第1～第2ターンは夜間。この間は両軍とも地図Xに進入できない
  noEntryZone: { untilTurn: 2, reason: '夜間は地図Xに進入できない（第1～2ターン）', hexes: ['0211', '0212', '0213', '0214', '0215', '0216', '0217', '0218', '0311', '0312', '0313', '0314', '0315', '0316', '0317', '0318', '0319', '0411', '0412', '0413', '0414', '0415', '0416', '0417', '0418', '0511', '0512', '0513', '0514', '0515', '0516', '0517', '0518', '0519', '0611', '0612', '0613', '0614', '0615', '0616', '0617', '0618', '0711', '0712', '0713', '0714', '0715', '0716', '0717', '0718', '0719', '0811', '0812', '0813', '0814', '0815', '0816', '0817', '0818', '0911', '0912', '0913', '0914', '0915', '0916', '0917', '0918', '0919', '1011', '1012', '1013', '1014', '1015', '1016', '1017', '1018', '1111', '1112', '1113', '1114', '1115', '1116', '1117', '1118', '1119', '1211', '1212', '1213', '1214', '1215', '1216', '1217', '1218', '1311', '1312', '1313', '1314', '1315', '1316', '1317', '1318', '1319', '1411', '1412', '1413', '1414', '1415', '1416', '1417', '1418', '1511', '1512', '1513', '1514', '1515', '1516', '1517', '1518', '1519', '1611', '1612', '1613', '1614', '1615', '1616', '1617', '1618', '1711', '1712', '1713', '1714', '1715', '1716', '1717', '1718', '1719', '1811', '1812', '1813', '1814', '1815', '1816', '1817', '1818', '1911', '1912', '1913', '1914', '1915', '1916', '1917', '1918', '1919', '2011', '2012', '2013', '2014', '2015', '2016', '2017', '2018', '2111', '2112', '2113', '2114', '2115', '2116', '2117', '2118', '2119', '2211', '2212', '2213', '2214', '2215', '2216', '2217', '2218', '2311', '2312', '2313', '2314', '2315', '2316', '2317', '2318', '2319', '2411', '2412', '2413', '2414', '2415', '2416', '2417', '2418', '2511', '2512', '2513', '2514', '2515', '2516', '2517', '2518', '2519', '2611', '2612', '2613', '2614', '2615', '2616', '2617', '2618', '2711', '2712', '2713', '2714', '2715', '2716', '2717', '2718', '2719', '2811', '2812', '2813', '2814', '2815', '2816', '2817', '2818', '2911', '2912', '2913', '2914', '2915', '2916', '2917', '2918', '2919', '3011', '3012', '3013', '3014', '3015', '3016', '3017', '3018', '3111', '3112', '3113', '3114', '3115', '3116', '3117', '3118', '3119'] },
  specialRules: [
    '第1～第2ターンは夜間であり、この間は両軍とも地図Xに進入できない',
    '援軍: 各部隊につき毎ターン2回ダイスを振って登場するユニットを決める（イニシアチブにより使用する表が異なる）',
    '指揮官が登場する時はもう一度ダイスを振ってランクを決める（ドイツ軍 0～5=C・6～8=B・9=A、連合軍 0～7=C・8～9=B）',
    'アメリカ軍とイギリス軍はスタックしたり共同で攻撃することができない',
    '航空支援・盤外砲撃の火力はダイスで決める',
  ],
  victory: {
    german: 'ドイツ軍: 壊滅させた敵ユニットの合計得点が連合軍より多い',
    allied: '連合軍: 壊滅させた敵ユニットの合計得点がドイツ軍より多い',
    draw: 'その差が10得点以下の時は引き分け',
    type: 'points',
    pointsMode: 'compare',
    drawWithin: 10,
  },
  initialUnits: [],
  reinforcements: [],

  diceReinforcements: {
    leaderRanks: {
      german: [ { min:0, max:5, rank:'C' }, { min:6, max:8, rank:'B' }, { min:9, max:9, rank:'A' } ],
      allied: [ { min:0, max:7, rank:'C' }, { min:8, max:9, rank:'B' } ],
    },
    german: {
      startTurn: 1,
      groups: [
        { name:'第2装甲師団', nation:'ドイツ軍', rolls:2, entryHexes:['1628'],
          tableOwnInitiative: [
            { min:0, max:0, units:[], entryHexes:['1628'], label:'なし' },
            { min:1, max:1, airSupport:1, units:[], label:'盤外砲撃×1' },
            { min:2, max:2, units:[{ nation:'ドイツ軍', unitName:'Sd Kfz-1', side:'german', type:'AC', range:4, fpAT:2, fpSoft:2, def:3, closeAtk:4, closeDef:3, move:12, morale:6, count:1 }], entryHexes:['1628'], label:'Sdkfz-1×1' },
            { min:3, max:3, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:2 }, { nation:'ドイツ軍', unitName:'81 Mortar', side:'german', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, count:2 }], entryHexes:['1628'], label:'Infantry×2 81Mort×2' },
            { min:4, max:4, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:3 }], entryHexes:['1628'], label:'Infantry×3' },
            { min:5, max:5, units:[{ nation:'ドイツ軍', unitName:'STG III', side:'german', type:'T', range:5, fpAT:6, fpSoft:3, def:6, closeAtk:4, closeDef:3, move:10, morale:6, count:2 }], entryHexes:['1628'], label:'STGIII×2' },
            { min:6, max:6, units:[{ nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:2 }], entryHexes:['1628'], label:'PzIVH×2' },
            { min:7, max:7, units:[{ nation:'ドイツ軍', unitName:'Jgd Pz IVL', side:'german', type:'T', range:6, fpAT:8, fpSoft:3, def:8, closeAtk:5, closeDef:4, move:9, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:1 }], entryHexes:['1628'], label:'JgdPzIV×1 PzIVH×1' },
            { min:8, max:8, units:[{ nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:2 }], entryHexes:['1628'], label:'PzVA×2' },
            { min:9, max:9, units:[{ nation:'ドイツ軍', unitName:'Jgd Pz V', side:'german', type:'T', range:7, fpAT:10, fpSoft:4, def:9, closeAtk:6, closeDef:9, move:11, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:2 }, { nation:'ドイツ軍', unitName:'Leader C', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['1628'], label:'JgdPzV×1 PzVA×2 Leader×1' },
          ],
          tableEnemyInitiative: [
            { min:0, max:2, units:[], entryHexes:['1628'], label:'なし' },
            { min:3, max:3, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:2 }], entryHexes:['1628'], label:'Infantry×2' },
            { min:4, max:4, units:[{ nation:'ドイツ軍', unitName:'Sd Kfz-1', side:'german', type:'AC', range:4, fpAT:2, fpSoft:2, def:3, closeAtk:4, closeDef:3, move:12, morale:6, count:1 }], entryHexes:['1628'], label:'Sdkfz-1×1' },
            { min:5, max:5, units:[{ nation:'ドイツ軍', unitName:'Sd Kfz-2', side:'german', type:'AC', range:5, fpAT:4, fpSoft:3, def:3, closeAtk:4, closeDef:3, move:11, morale:6, count:1 }], entryHexes:['1628'], label:'Sdkfz-2×1' },
            { min:6, max:6, units:[{ nation:'ドイツ軍', unitName:'PAK 75', side:'german', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:2 }], entryHexes:['1628'], label:'PAK75×2' },
            { min:7, max:7, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:4 }], entryHexes:['1628'], label:'Infantry×4' },
            { min:8, max:8, units:[{ nation:'ドイツ軍', unitName:'FLAK 88', side:'german', type:'AT', range:6, fpAT:7, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:2 }], entryHexes:['1628'], label:'FLAK88×2' },
            { min:9, max:9, units:[{ nation:'ドイツ軍', unitName:'PAK 88', side:'german', type:'AT', range:8, fpAT:10, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:2 }, { nation:'ドイツ軍', unitName:'Hetzer', side:'german', type:'T', range:5, fpAT:7, fpSoft:3, def:8, closeAtk:5, closeDef:4, move:7, morale:6, count:2 }, { nation:'ドイツ軍', unitName:'Leader C', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['1628'], label:'PAK88×2 Hetzer×2 Leader×1' },
          ] },
        { name:'装甲教導師団ほか', nation:'ドイツ軍', rolls:2, entryHexes:['2628'],
          tableOwnInitiative: [
            { min:0, max:4, units:[], entryHexes:['2628'], label:'なし' },
            { min:5, max:5, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:2 }], entryHexes:['2628'], label:'Infantry×2' },
            { min:6, max:6, airSupport:1, units:[], label:'航空支援×1' },
            { min:7, max:7, airSupport:2, units:[], label:'盤外砲撃×2' },
            { min:8, max:8, units:[{ nation:'ドイツ軍', unitName:'STG III', side:'german', type:'T', range:5, fpAT:6, fpSoft:3, def:6, closeAtk:4, closeDef:3, move:10, morale:6, count:2 }], entryHexes:['2628'], label:'STGIII×2' },
            { min:9, max:9, units:[{ nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Leader C', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['2628'], label:'PzIVH×1 PzVA×1 Leader×1' },
          ],
          tableEnemyInitiative: [
            { min:0, max:4, units:[], entryHexes:['2628'], label:'なし' },
            { min:5, max:5, units:[{ nation:'ドイツ軍', unitName:'Sd Kfz-1', side:'german', type:'AC', range:4, fpAT:2, fpSoft:2, def:3, closeAtk:4, closeDef:3, move:12, morale:6, count:1 }], entryHexes:['2628'], label:'Sdkfz-1×1' },
            { min:6, max:6, units:[{ nation:'ドイツ軍', unitName:'PAK 75', side:'german', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }], entryHexes:['2628'], label:'PAK75×1' },
            { min:7, max:7, units:[{ nation:'ドイツ軍', unitName:'Nebelwerfer', side:'german', type:'A', range:10, fpAT:1, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:0, morale:5, spSoft:5, count:1 }], entryHexes:['2628'], label:'Nebel.×1' },
            { min:8, max:8, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:2 }], entryHexes:['2628'], label:'Infantry×2' },
            { min:9, max:9, units:[{ nation:'ドイツ軍', unitName:'Pz VIE', side:'german', type:'T', range:5, fpAT:8, fpSoft:6, def:10, closeAtk:9, closeDef:9, move:7, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Pz VIB', side:'german', type:'T', range:7, fpAT:11, fpSoft:6, def:12, closeAtk:10, closeDef:12, move:5, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Leader C', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['2628'], label:'PzVIE×1 PzVIB×1 Leader×1' },
          ] },
      ],
    },
    allied: {
      startTurn: 1,
      groups: [
        { name:'アメリカ第2機甲師団', nation:'アメリカ軍', rolls:2, entryHexes:['0502'],
          tableOwnInitiative: [
            { min:0, max:1, units:[], entryHexes:['0502'], label:'なし' },
            { min:2, max:2, airSupport:2, units:[], label:'航空支援×2' },
            { min:3, max:3, units:[{ nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:3 }], entryHexes:['0502'], label:'Infantry×3' },
            { min:4, max:4, units:[{ nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:2 }], entryHexes:['0502'], label:'M4×2' },
            { min:5, max:5, units:[{ nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:3 }], entryHexes:['0502'], label:'Sh.76×3' },
            { min:6, max:6, airSupport:2, units:[], label:'盤外砲撃×2' },
            { min:7, max:7, units:[{ nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:3 }, { nation:'アメリカ軍', unitName:'M5', side:'allied', type:'T', range:5, fpAT:3, fpSoft:3, def:4, closeAtk:3, closeDef:2, move:13, morale:5, count:1 }], entryHexes:['0502'], label:'M4×3 M5×1' },
            { min:8, max:8, units:[{ nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:3 }, { nation:'アメリカ軍', unitName:'Sh.Jumbo', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:7, closeAtk:4, closeDef:5, move:7, morale:5, count:1 }], entryHexes:['0502'], label:'Sh.76×3 Sh.Jumb.×1' },
            { min:9, max:9, units:[{ nation:'アメリカ軍', unitName:'M36', side:'allied', type:'T', range:6, fpAT:7, fpSoft:5, def:5, closeAtk:6, closeDef:3, move:9, morale:5, count:3 }, { nation:'アメリカ軍', unitName:'M18', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:3, closeAtk:5, closeDef:2, move:14, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['0502'], label:'M36×3 M18×2 Leader×1' },
          ],
          tableEnemyInitiative: [
            { min:0, max:4, units:[], entryHexes:['0502'], label:'なし' },
            { min:5, max:5, units:[{ nation:'アメリカ軍', unitName:'M8', side:'allied', type:'AC', range:5, fpAT:3, fpSoft:3, def:2, closeAtk:2, closeDef:2, move:12, morale:5, count:2 }], entryHexes:['0502'], label:'M8×2' },
            { min:6, max:6, units:[{ nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:1 }, { nation:'アメリカ軍', unitName:'81 Mortar', side:'allied', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, count:2 }], entryHexes:['0502'], label:'Infantry×1 81Mort×2' },
            { min:7, max:7, units:[{ nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:3 }], entryHexes:['0502'], label:'Infantry×3' },
            { min:8, max:8, units:[{ nation:'アメリカ軍', unitName:'76ATG', side:'allied', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }, { nation:'アメリカ軍', unitName:'57ATG', side:'allied', type:'AT', range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }], entryHexes:['0502'], label:'76ATG×1 57ATG×1' },
            { min:9, max:9, units:[{ nation:'アメリカ軍', unitName:'M5', side:'allied', type:'T', range:5, fpAT:3, fpSoft:3, def:4, closeAtk:3, closeDef:2, move:13, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'Sh.Jumbo', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:7, closeAtk:4, closeDef:5, move:7, morale:5, count:1 }, { nation:'アメリカ軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['0502'], label:'M5×2 Sh.Jumb.×1 Leader×1' },
          ] },
        { name:'イギリス第27機甲旅団', nation:'イギリス軍', rolls:2, entryHexes:['1702'],
          tableOwnInitiative: [
            { min:0, max:1, units:[], entryHexes:['1702'], label:'なし' },
            { min:2, max:2, units:[{ nation:'イギリス軍', unitName:'Daimler', side:'allied', type:'AC', range:5, fpAT:3, fpSoft:1, def:1, closeAtk:2, closeDef:2, move:14, morale:5, count:1 }], entryHexes:['1702'], label:'Daimler×1' },
            { min:3, max:3, airSupport:2, units:[], label:'航空支援×2' },
            { min:4, max:4, units:[{ nation:'イギリス軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:1 }, { nation:'イギリス軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:2, closeDef:5, move:4, morale:5, count:2 }], entryHexes:['1702'], label:'M4×1 Infantry×2' },
            { min:5, max:5, units:[{ nation:'イギリス軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:2, closeDef:5, move:4, morale:5, count:4 }], entryHexes:['1702'], label:'Infantry×4' },
            { min:6, max:6, units:[{ nation:'イギリス軍', unitName:'A27', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:5, closeAtk:4, closeDef:4, move:8, morale:5, count:3 }], entryHexes:['1702'], label:'A27×3' },
            { min:7, max:7, airSupport:2, units:[], label:'盤外砲撃×2' },
            { min:8, max:8, units:[{ nation:'イギリス軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:3 }], entryHexes:['1702'], label:'M4×3' },
            { min:9, max:9, units:[{ nation:'イギリス軍', unitName:'Firefly', side:'allied', type:'T', range:6, fpAT:8, fpSoft:4, def:7, closeAtk:5, closeDef:5, move:7, morale:5, count:1 }, { nation:'イギリス軍', unitName:'Achilles', side:'allied', type:'T', range:6, fpAT:8, fpSoft:4, def:4, closeAtk:5, closeDef:2, move:10, morale:5, count:2 }, { nation:'イギリス軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['1702'], label:'Firefly×1 Achilles×2 Leader×1' },
          ],
          tableEnemyInitiative: [
            { min:0, max:4, units:[], entryHexes:['1702'], label:'なし' },
            { min:5, max:5, units:[{ nation:'イギリス軍', unitName:'76Mortar', side:'allied', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, count:2 }], entryHexes:['1702'], label:'76Mort×2' },
            { min:6, max:6, units:[{ nation:'イギリス軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:2, closeDef:5, move:4, morale:5, count:1 }, { nation:'イギリス軍', unitName:'A27 C/S', side:'allied', type:'T', range:2, fpAT:1, fpSoft:7, def:5, closeAtk:4, closeDef:4, move:8, morale:5, count:1 }], entryHexes:['1702'], label:'Infantry×1 A27C/S×1' },
            { min:7, max:7, units:[{ nation:'イギリス軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:2, closeDef:5, move:4, morale:5, count:2 }, { nation:'イギリス軍', unitName:'76Mortar', side:'allied', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, count:1 }], entryHexes:['1702'], label:'Infantry×2 76Mort×1' },
            { min:8, max:8, units:[{ nation:'イギリス軍', unitName:'17lb ATG', side:'allied', type:'AT', range:6, fpAT:8, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }, { nation:'イギリス軍', unitName:'6lb ATG', side:'allied', type:'AT', range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }], entryHexes:['1702'], label:'17lbATG×1 6lbATG×1' },
            { min:9, max:9, units:[{ nation:'イギリス軍', unitName:'A22', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:10, closeAtk:5, closeDef:8, move:4, morale:5, count:2 }, { nation:'イギリス軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['1702'], label:'A22×2 Leader×1' },
          ] },
      ],
    },
  },

  // ===== 指揮官ランダム裏面プール（シナリオ5と同じ） =====
  leaderPool: {
    german: {
      A: [
        { abilities:['F','A','R'], back:'ドイツ裏2cut18000006.jpg' },
        { abilities:['F','M','R'], back:'ドイツ裏2cut17000005.jpg' },
        { abilities:['M','A','R'], back:'ドイツ裏2cut19000007.jpg' },
      ],
      B: [
        { abilities:['A','R'], back:'ドイツ裏2cut15000003.jpg' },
        { abilities:['F','R'], back:'ドイツ裏2cut16000004.jpg' },
        { abilities:['M','R'], back:'ドイツ裏2cut14000002.jpg' },
      ],
      C: [
        { abilities:['A'], back:'ドイツ裏2cut12000000.jpg' },
        { abilities:['F'], back:'ドイツ裏2cut13000001.jpg' },
        { abilities:['M'], back:'ドイツ裏2cut29000015.jpg' },
        { abilities:['R'], back:'ドイツ裏2cut28000014.jpg' },
      ],
    },
    allied: {
      B: [
        { abilities:['A','R'], back:'us裏02cut13000001.jpg' },
        { abilities:['F','R'], back:'us裏02cut14000002.jpg' },
        { abilities:['M','R'], back:'us裏02cut12000000.jpg' },
      ],
      C: [
        { abilities:['A'], back:'us裏02cut28000014.jpg' },
        { abilities:['F'], back:'us裏02cut29000015.jpg' },
        { abilities:['M'], back:'us裏02cut27000013.jpg' },
        { abilities:['R'], back:'us裏02cut25000011.jpg' },
      ],
    },
  },

  // ===== 得点表（カード「得点表」から） =====
  points: {"アメリカ軍/M4": 4.5, "アメリカ軍/Sh.76": 5, "アメリカ軍/Sh.Jumbo": 5, "アメリカ軍/M5": 3, "アメリカ軍/M8": 2, "アメリカ軍/M18": 5, "アメリカ軍/M36": 9, "アメリカ軍/57ATG": 2, "アメリカ軍/76ATG": 3, "アメリカ軍/81 Mortar": 1, "アメリカ軍/Infantry": 1, "イギリス軍/M4": 4, "イギリス軍/A22": 8, "イギリス軍/A27": 4, "イギリス軍/A27 C/S": 4, "イギリス軍/Firefly": 12, "イギリス軍/Achilles": 8, "イギリス軍/Daimler": 1, "イギリス軍/6lb ATG": 2, "イギリス軍/17lb ATG": 5, "イギリス軍/76Mortar": 1, "イギリス軍/Infantry": 1, "ドイツ軍/Pz IVH": 7, "ドイツ軍/Pz VA": 15, "ドイツ軍/Pz VIE": 15, "ドイツ軍/Pz VIB": 25, "ドイツ軍/Jgd Pz IVL": 14, "ドイツ軍/Jgd Pz V": 25, "ドイツ軍/STG III": 7, "ドイツ軍/Hetzer": 10, "ドイツ軍/Sd Kfz-1": 2, "ドイツ軍/Sd Kfz-2": 4, "ドイツ軍/PAK 75": 3, "ドイツ軍/PAK 88": 6, "ドイツ軍/FLAK 88": 4, "ドイツ軍/Nebelwerfer": 3, "ドイツ軍/81 Mortar": 1, "ドイツ軍/Infantry": 2, "Leader A": 5, "Leader B": 3, "Leader C": 1},

  imageMap: {
    'アメリカ軍/57ATG': 'us表02cut49000023.jpg',
    'アメリカ軍/76ATG': 'us表02cut54000026.jpg',
    'アメリカ軍/81 Mortar': 'us表02cut76000036.jpg',
    'アメリカ軍/Infantry': 'us表01cut14000002.jpg',
    'アメリカ軍/Leader B': 'us表03cut17000005.jpg',
    'アメリカ軍/Leader C': 'us表03cut22000008.jpg',
    'アメリカ軍/M18': 'us表02cut27000013.jpg',
    'アメリカ軍/M36': 'us表02cut28000014.jpg',
    'アメリカ軍/M4': 'us表cut15000003.jpg',
    'アメリカ軍/M5': 'us表02cut12000000.jpg',
    'アメリカ軍/M8': 'us表02cut22000008.jpg',
    'アメリカ軍/Sh.76': 'us表cut29000015.jpg',
    'アメリカ軍/Sh.Jumbo': 'us表cut54000026.jpg',
    'イギリス軍/17lb ATG': 'ge表11cut24000010.jpg',
    'イギリス軍/6lb ATG': 'ge表11cut22000008.jpg',
    'イギリス軍/76Mortar': 'ge表11cut29000015.jpg',
    'イギリス軍/A22': 'ge表cut25000011.jpg',
    'イギリス軍/A27': 'ge表cut42000016.jpg',
    'イギリス軍/A27 C/S': 'ge表cut52000024.jpg',
    'イギリス軍/Achilles': 'ge表cut57000029.jpg',
    'イギリス軍/Daimler': 'uk_daimler.jpg',
    'イギリス軍/Firefly': 'ge表cut54000026.jpg',
    'イギリス軍/Infantry': 'ge表11cut77000037.jpg',
    'イギリス軍/Leader B': 'uk_leader_b.jpg',
    'イギリス軍/Leader C': 'uk_leader_c.jpg',
    'イギリス軍/M4': 'ge表cut22000008.jpg',
    'ドイツ軍/81 Mortar': 'ドイツ表02cut73000033.jpg',
    'ドイツ軍/FLAK 88': 'ドイツ表02cut49000023.jpg',
    'ドイツ軍/Hetzer': 'ドイツ表02cut19000007.jpg',
    'ドイツ軍/Infantry': 'ドイツ表01cut22000008.jpg',
    'ドイツ軍/Jgd Pz IVL': 'ドイツ表cut56000028.jpg',
    'ドイツ軍/Jgd Pz V': 'ドイツ表cut59000031.jpg',
    'ドイツ軍/Leader A': 'ドイツcut13000001.jpg',
    'ドイツ軍/Leader B': 'ドイツcut16000004.jpg',
    'ドイツ軍/Leader C': 'ドイツcut24000010.jpg',
    'ドイツ軍/Nebelwerfer': 'ドイツ表02cut54000026.jpg',
    'ドイツ軍/PAK 75': 'ドイツ表02cut43000017.jpg',
    'ドイツ軍/PAK 88': 'ドイツ表02cut47000021.jpg',
    'ドイツ軍/Pz IVH': 'ドイツ表cut19000007.jpg',
    'ドイツ軍/Pz VA': 'ドイツ表cut43000017.jpg',
    'ドイツ軍/Pz VIB': 'ドイツ表cut53000025.jpg',
    'ドイツ軍/Pz VIE': 'ドイツ表cut49000023.jpg',
    'ドイツ軍/STG III': 'ドイツ表02cut17000005.jpg',
    'ドイツ軍/Sd Kfz-1': 'ドイツ表02cut24000010.jpg',
    'ドイツ軍/Sd Kfz-2': 'ドイツ表02cut29000015.jpg',
    'アメリカ軍/Dummy': 'us表03cut28000014.jpg',
    'イギリス軍/Dummy': 'ge表1cut46000020.jpg',
    'ドイツ軍/Dummy': 'ドイツcut47000021.jpg',
  },

  getUnitImage(nation, unitName) {
    const key = nation + '/' + unitName;
    return this.imageMap[key] ? 'images/' + this.imageMap[key] : '';
  },
};

// AI の目標（ai_blackboard.js が見る）: ドイツ軍は画面の上（連合軍側）へ
var S3_BREAKTHROUGH_COL = 15, S3_BREAKTHROUGH_ROW = 1;
function s3_advanceScore(col, row) { return 30 - row; }
