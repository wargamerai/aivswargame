// シナリオ10: サン・ヴィット街道 (1944年12月17日)
// 「バルジの戦い」の2日目。ドイツ第116装甲師団の先鋒と、アメリカ第7機甲師団の一部がサン・ヴィット南方で出会った。
// マップ: 地図5（北）＋地図2＋地図4（南）の縦連結（mapdata10.js）。シナリオカード sc/Save0032.JPG から作成（2026-12-07）
// 突破できるのは地図北端の 1733～3333（地図5の印刷番号）= このデータの 1002～2602

const SCENARIO_10 = {
  id: 10,
  name: 'サン・ヴィット街道',
  date: '1944年12月17日',
  description: 'バルジの戦いの2日目。サン・ヴィットへ北上するドイツ第116装甲師団の先鋒と、急行したアメリカ第7機甲師団がサン・ヴィット南方で出会う。両軍とも逐次投入の戦い。',
  map: 10,
  mapImages: ['map/m5.jpg', 'map/m2.jpg', 'map/m4.jpg'],  // 上から順に縦連結（全て180度回転）
  mapImageRotate: 180,
  mapImageOffsets: [{ x:0, y:0 }, { x:5, y:7 }, { x:-5, y:-2 }],
  maxTurn: 10,
  initiative: { start: 9, side: 'german', shift: 1 },
  visionRange: 12,
  ammoCheck: true,
  ammoDepletionRoll: { allied: 1, german: 1 },  // 両軍0-1（JgdPzV・PzVIBは0-3: 特別ルール2）
  ammoRecoveryHexes: { allied: ['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], german: ['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'] },
  airSupport: false,
  heavyBombers: [],
  fighterBombers: [],
  // 盤外砲兵: 火力 d-1/d。アメリカ軍は第3～7ターンに1回・第8～10ターンに2回、ドイツ軍は第1～3ターンに1回・第4～9ターンに2回・第10ターンに1回
  offBoardArtillery: [
    { name: '盤外砲兵', side: 'allied', fpRandom: { dieCount:1, table:[0,0,1,2,3,4,5,6,7,8] }, uses: 11 },
    { name: '盤外砲兵', side: 'german', fpRandom: { dieCount:1, table:[0,0,1,2,3,4,5,6,7,8] }, uses: 16 },
  ],
  specialRules: [
    '各ユニットの得点は「得点表」参照',
    'ドイツ軍JgdPzVとPzVIBは0～3で弾薬不足になる',
    '突破は1733～3333間の地図北端のみ可能。D、DD状態、弾薬不足では突破できない',
    'アメリカ軍は地図4の道路・森林以外に配置。同一・隣接ヘクスに配置できない',
  ],
  victory: {
    german: 'ドイツ軍: 壊滅させたアメリカ軍ユニットの得点＋突破した自軍ユニットの得点−壊滅した自軍ユニットの得点が55以上で勝利',
    allied: 'アメリカ軍: ドイツ軍の得点が40以下で勝利',
    draw: 'それ以外は引き分け',
    type: 'points',
    pointsMode: 'balance',
    germanWinAt: 55,
    alliedWinAt: 40,
    exitSide: 'german',
    exitHexes: ['1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602'],
  },
  initialUnits: [
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1624', count:1 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1821', count:1 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1327', count:1 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1223', count:1 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'2121', count:1 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1020', count:1 },
  ],

  reinforcements: [
    { turn:1, side:'allied', entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'],
      units: [
        { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:4 },
        { nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'M18', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:3, closeAtk:5, closeDef:2, move:14, morale:5, count:1 },
        { nation:'アメリカ軍', unitName:'M8', side:'allied', type:'AC', range:5, fpAT:3, fpSoft:3, def:2, closeAtk:2, closeDef:2, move:12, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'76ATG', side:'allied', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:2 },
      ] },
    { turn:2, side:'allied', entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'],
      units: [
        { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'M36', side:'allied', type:'T', range:6, fpAT:7, fpSoft:5, def:5, closeAtk:6, closeDef:3, move:9, morale:5, count:3 },
        { nation:'アメリカ軍', unitName:'M5', side:'allied', type:'T', range:5, fpAT:3, fpSoft:3, def:4, closeAtk:3, closeDef:2, move:13, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'90AAG', side:'allied', type:'AT', range:7, fpAT:7, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 },
        { nation:'アメリカ軍', unitName:'Leader B', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
      ] },
    { turn:3, side:'allied', entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'],
      units: [
        { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:4 },
        { nation:'アメリカ軍', unitName:'Engineer', side:'allied', type:'I', range:1, fpAT:1, fpSoft:1, def:4, closeAtk:2, closeDef:4, move:4, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:4 },
        { nation:'アメリカ軍', unitName:'Sh.Jumbo', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:7, closeAtk:4, closeDef:5, move:7, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'81 Mortar', side:'allied', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, count:3 },
        { nation:'アメリカ軍', unitName:'Leader B', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
      ] },
    { turn:1, side:'german', entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'],
      units: [
        { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'Sd Kfz-1', side:'german', type:'AC', range:4, fpAT:2, fpSoft:2, def:3, closeAtk:4, closeDef:3, move:12, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'Leader A', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
        { nation:'ドイツ軍', unitName:'Leader B', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
      ] },
    { turn:2, side:'german', entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'],
      units: [
        { nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'STG III', side:'german', type:'T', range:5, fpAT:6, fpSoft:3, def:6, closeAtk:4, closeDef:3, move:10, morale:6, count:2 },
        { nation:'ドイツ軍', unitName:'Leader B', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
      ] },
    { turn:3, side:'german', entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'],
      units: [
        { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'Pz VIB', side:'german', type:'T', range:7, fpAT:11, fpSoft:6, def:12, closeAtk:10, closeDef:12, move:5, morale:6, count:1 },
      ] },
  ],

  // 第4ターン以後はダイスを振って援軍を決める。先攻時は＋1修正
  diceReinforcements: {
    allied: {
      startTurn: 4,
      firstPlayerBonus: 1,
      table: [
        { min:0, max:0, units:[{ nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'M18', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:3, closeAtk:5, closeDef:2, move:14, morale:5, count:1 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'Sh.76×2 M18×1' },
        { min:5, max:5, units:[{ nation:'アメリカ軍', unitName:'90AAG', side:'allied', type:'AT', range:7, fpAT:7, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }, { nation:'アメリカ軍', unitName:'M5', side:'allied', type:'T', range:5, fpAT:3, fpSoft:3, def:4, closeAtk:3, closeDef:2, move:13, morale:5, count:1 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'90AAG×1 M5×1' },
        { min:6, max:6, units:[{ nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'Infantry×2 Leader C×1' },
        { min:7, max:7, units:[{ nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'76ATG', side:'allied', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:1 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'Sh.76×2 76ATG×1' },
        { min:8, max:8, units:[{ nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:1 }, { nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:1 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'Infantry×2 M4×1 Sh.76×1' },
        { min:9, max:9, units:[{ nation:'アメリカ軍', unitName:'M5', side:'allied', type:'T', range:5, fpAT:3, fpSoft:3, def:4, closeAtk:3, closeDef:2, move:13, morale:5, count:2 }, { nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:2 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'M5×2 M4×2' },
        { min:10, max:10, units:[{ nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:3 }, { nation:'アメリカ軍', unitName:'M36', side:'allied', type:'T', range:6, fpAT:7, fpSoft:5, def:5, closeAtk:6, closeDef:3, move:9, morale:5, count:3 }], entryHexes:['0102', '0202', '0302', '0402', '0502', '0602', '0702', '0802', '0902', '1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602', '2702', '2802', '2902', '3002'], label:'Sh.76×3 M36×3' },
      ],
    },
    german: {
      startTurn: 4,
      firstPlayerBonus: 1,
      table: [
        { min:0, max:0, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:4 }], entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'], label:'歩兵×4' },
        { min:6, max:6, units:[{ nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:1 }], entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'], label:'PzIVH×1' },
        { min:7, max:7, units:[{ nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:3 }], entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'], label:'Infantry×3' },
        { min:8, max:8, units:[{ nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:2 }, { nation:'ドイツ軍', unitName:'Hetzer', side:'german', type:'T', range:5, fpAT:7, fpSoft:3, def:8, closeAtk:5, closeDef:4, move:7, morale:6, count:1 }], entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'], label:'PzIVH×2 Hetzer×1' },
        { min:9, max:9, units:[{ nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:1 }, { nation:'ドイツ軍', unitName:'Jgd Pz V', side:'german', type:'T', range:7, fpAT:10, fpSoft:4, def:9, closeAtk:6, closeDef:9, move:11, morale:6, count:1 }], entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'], label:'PzVA×1 JgdPzV×1' },
        { min:10, max:10, units:[{ nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:2 }, { nation:'ドイツ軍', unitName:'Pz VIB', side:'german', type:'T', range:7, fpAT:11, fpSoft:6, def:12, closeAtk:10, closeDef:12, move:5, morale:6, count:1 }], entryHexes:['0128', '0228', '0328', '0428', '0528', '0628', '0728', '0828', '0928', '1028', '1128', '1228', '1328', '1428', '1528', '1628', '1728', '1828', '1928', '2028', '2128', '2228', '2328', '2428', '2528', '2628', '2728', '2828', '2928', '3028'], label:'PzVA×2 PzVIB×1' },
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
  points: {"アメリカ軍/M4": 4.5, "アメリカ軍/Sh.76": 5, "アメリカ軍/Sh.Jumbo": 5, "アメリカ軍/M5": 3, "アメリカ軍/M8": 2, "アメリカ軍/M18": 5, "アメリカ軍/M36": 9, "アメリカ軍/76ATG": 3, "アメリカ軍/90AAG": 5, "アメリカ軍/81 Mortar": 1, "アメリカ軍/Infantry": 1, "アメリカ軍/Engineer": 1.5, "ドイツ軍/Pz IVH": 7, "ドイツ軍/Pz VA": 15, "ドイツ軍/Pz VIB": 25, "ドイツ軍/Jgd Pz V": 25, "ドイツ軍/STG III": 7, "ドイツ軍/Hetzer": 10, "ドイツ軍/Sd Kfz-1": 2, "ドイツ軍/Infantry": 2, "Leader A": 5, "Leader B": 3, "Leader C": 1},

  imageMap: {
    'アメリカ軍/76ATG': 'us表02cut54000026.jpg',
    'アメリカ軍/81 Mortar': 'us表02cut76000036.jpg',
    'アメリカ軍/90AAG': 'us表02cut55000027.jpg',
    'アメリカ軍/Engineer': 'us表01cut28000014.jpg',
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
    'ドイツ軍/Hetzer': 'ドイツ表02cut19000007.jpg',
    'ドイツ軍/Infantry': 'ドイツ表01cut22000008.jpg',
    'ドイツ軍/Jgd Pz V': 'ドイツ表cut59000031.jpg',
    'ドイツ軍/Leader A': 'ドイツcut13000001.jpg',
    'ドイツ軍/Leader B': 'ドイツcut16000004.jpg',
    'ドイツ軍/Pz IVH': 'ドイツ表cut19000007.jpg',
    'ドイツ軍/Pz VA': 'ドイツ表cut43000017.jpg',
    'ドイツ軍/Pz VIB': 'ドイツ表cut53000025.jpg',
    'ドイツ軍/STG III': 'ドイツ表02cut17000005.jpg',
    'ドイツ軍/Sd Kfz-1': 'ドイツ表02cut24000010.jpg',
    'アメリカ軍/Dummy': 'us表03cut28000014.jpg',
    'イギリス軍/Dummy': 'ge表1cut46000020.jpg',
    'ドイツ軍/Dummy': 'ドイツcut47000021.jpg',
  },

  getUnitImage(nation, unitName) {
    const key = nation + '/' + unitName;
    return this.imageMap[key] ? 'images/' + this.imageMap[key] : '';
  },
};

// AI の目標（ai_blackboard.js が見る）: ドイツ軍は北端へ
var S3_BREAKTHROUGH_HEXES = ['1002', '1102', '1202', '1302', '1402', '1502', '1602', '1702', '1802', '1902', '2002', '2102', '2202', '2302', '2402', '2502', '2602'];
var S3_BREAKTHROUGH_COL = 17, S3_BREAKTHROUGH_ROW = 1;
function s3_advanceScore(col, row) { return 30 - row; }
