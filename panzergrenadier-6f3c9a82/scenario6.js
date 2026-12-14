// シナリオ6: アヴランシュへの道 (1944年8月7日)
// パットンの第3軍はコブラ作戦で前線を突破し、アヴランシュの隘路から南へ。
// ドイツ軍は第2装甲師団を主力に「リュティヒ」作戦を発動、アヴランシュでの連絡線の切断をねらう。
// マップ: 地図4（北）＋地図2（南）の縦連結（mapdata6.js）。シナリオカード sc/Save0028.JPG から作成（2026-12-07）
// 道路ヘクス: 地図4の道路ヘクス1=0205、地図2の道路ヘクス1=0214・2=0619・3=1619、東端の道路ヘクス=3106（地図4）・3115（地図2）

const SCENARIO_6 = {
  id: 6,
  name: 'アヴランシュへの道',
  date: '1944年8月7日',
  description: 'コブラ作戦で突破したアメリカ第3軍の連絡線を断つため、ドイツ第2装甲師団がアヴランシュをめざす。アメリカ第4歩兵師団が迎え撃ち、戦闘コマンドが急行する。',
  map: 6,
  mapImages: ['map/m4.jpg', 'map/m2.jpg'],  // 上から順に縦連結（回転なし）
  mapImageRotate: 0,
  mapImageOffsets: [{ x:0, y:0 }, { x:-10, y:-2 }],
  maxTurn: 12,
  initiative: { start: 9, side: 'german', shift: 1 },
  visionRange: 12,
  ammoCheck: true,
  ammoDepletionRoll: { allied: 1, german: 3 },  // アメリカ軍0-1、ドイツ軍0-3
  ammoRecoveryHexes: { allied: ['0214','0619','1619'], german: ['3106','3115'] },
  airSupport: false,
  heavyBombers: [],
  fighterBombers: [],
  // ドイツ軍の盤外砲兵: 火力 d+3、毎ターン1回
  offBoardArtillery: [
    { name: '盤外砲兵', side: 'german', fpRandom: { dieCount:1, table:[3,4,5,6,7,8,9,10,11,12] }, uses: 12 },
  ],
  // アメリカ軍の航空支援: 第6～12ターンに毎ターン2回
  diceAirSupport: { side: 'allied', startTurn: 6, table: [ { min: 0, max: 9, count: 2 } ] },
  specialRules: [
    'ドイツ軍: 各ターンのイニシアチブ決定後にダイスを1個振り、8か9でSTGIII 1ユニットが地図東端から登場',
    'アメリカ軍: 地図東端から4ヘクス以内には配置できない',
  ],
  victory: {
    german: 'ドイツ軍: 戦車（突撃砲を含む）を3ユニット以上、地図2の道路ヘクス1(0214)・2(0619)か地図4の道路ヘクス1(0205)から突破させる。突破した道路ヘクスと東端の道路ヘクスを結ぶ道路上の町は、全てドイツ軍が占領していること。D・DD・弾薬不足のユニットは突破できない',
    allied: 'アメリカ軍: ドイツ軍の勝利条件を阻む',
    draw: '',
    breakthroughTarget: 3,
    exitSide: 'german',
    exitTypes: ['T'],
    exitHexes: ['0214','0619','0205'],
    exitTownRoadFrom: ['3106','3115'],
    townControl: true,
  },
  initialUnits: [
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'2307', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'2407', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'2315', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1616', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1717', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1104', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'0806', count:2 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'0907', count:2 },
    { nation:'アメリカ軍', unitName:'57ATG', side:'allied', type:'AT', range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'2307', count:1 },
    { nation:'アメリカ軍', unitName:'57ATG', side:'allied', type:'AT', range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'2407', count:1 },
    { nation:'アメリカ軍', unitName:'57ATG', side:'allied', type:'AT', range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'2315', count:1 },
    { nation:'アメリカ軍', unitName:'57ATG', side:'allied', type:'AT', range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'1616', count:1 },
    { nation:'アメリカ軍', unitName:'76ATG', side:'allied', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'2315', count:1 },
    { nation:'アメリカ軍', unitName:'76ATG', side:'allied', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'1717', count:1 },
    { nation:'アメリカ軍', unitName:'76ATG', side:'allied', type:'AT', range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'0907', count:1 },
    { nation:'アメリカ軍', unitName:'90AAG', side:'allied', type:'AT', range:7, fpAT:7, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, hexId:'1104', count:1 },
    { nation:'アメリカ軍', unitName:'81 Mortar', side:'allied', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, hexId:'1212', count:3 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1212', count:1 },
    { nation:'アメリカ軍', unitName:'81 Mortar', side:'allied', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, hexId:'1407', count:3 },
    { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, hexId:'1407', count:1 },
    { nation:'アメリカ軍', unitName:'Leader B', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, hexId:'2307', count:1 },
    { nation:'アメリカ軍', unitName:'Leader B', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, hexId:'2315', count:1 },
    { nation:'アメリカ軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, hexId:'1616', count:1 },
    { nation:'アメリカ軍', unitName:'Leader C', side:'allied', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, hexId:'1104', count:1 },
    { nation:'アメリカ軍', unitName:'陣地Lv1', side:'allied', type:'fortification', def:1, move:0, hexId:'2307', count:1 },
    { nation:'アメリカ軍', unitName:'陣地Lv1', side:'allied', type:'fortification', def:1, move:0, hexId:'2315', count:1 },
    { nation:'アメリカ軍', unitName:'陣地Lv2', side:'allied', type:'fortification', def:2, move:0, hexId:'1616', count:1 },
    { nation:'アメリカ軍', unitName:'Dummy', side:'allied', type:'D', hexId:'2402', count:3 },
    { nation:'アメリカ軍', unitName:'Dummy', side:'allied', type:'D', hexId:'2411', count:3 },
    { nation:'アメリカ軍', unitName:'Dummy', side:'allied', type:'D', hexId:'2305', count:3 },
    { nation:'アメリカ軍', unitName:'Dummy', side:'allied', type:'D', hexId:'2314', count:3 },
    { nation:'アメリカ軍', unitName:'Dummy', side:'allied', type:'D', hexId:'2318', count:3 },
  ],

  reinforcements: [
    { turn:3, side:'allied', entryHexes:['0214', '0619', '1619'],
      units: [
        { nation:'アメリカ軍', unitName:'Sh.Jumbo', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:7, closeAtk:4, closeDef:5, move:7, morale:5, count:4 },
        { nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:4 },
      ] },
    { turn:4, side:'allied', entryHexes:['0214', '0619', '1619'],
      units: [
        { nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:8 },
      ] },
    { turn:5, side:'allied', entryHexes:['0214', '0619', '1619'],
      units: [
        { nation:'アメリカ軍', unitName:'90AAG', side:'allied', type:'AT', range:7, fpAT:7, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5, count:2 },
        { nation:'アメリカ軍', unitName:'Infantry', side:'allied', type:'I', range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5, count:2 },
      ] },
    { turn:8, side:'allied', entryHexes:['0214', '0619', '1619'],
      units: [
        { nation:'アメリカ軍', unitName:'M4', side:'allied', type:'T', range:4, fpAT:4, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:5, count:4 },
        { nation:'アメリカ軍', unitName:'Sh.76', side:'allied', type:'T', range:5, fpAT:6, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5, count:4 },
      ] },
    { turn:1, side:'german', entryHexes:['3106', '3115', '3102', '3103', '3104', '3105', '3107', '3108', '3109', '3110', '3111', '3112', '3113', '3114', '3116', '3117', '3118', '3119'],
      units: [
        { nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T', range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'Pz VA', side:'german', type:'T', range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6, count:6 },
        { nation:'ドイツ軍', unitName:'STG III', side:'german', type:'T', range:5, fpAT:6, fpSoft:3, def:6, closeAtk:4, closeDef:3, move:10, morale:6, count:2 },
        { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I', range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6, count:12 },
        { nation:'ドイツ軍', unitName:'Sd Kfz-1', side:'german', type:'AC', range:4, fpAT:2, fpSoft:2, def:3, closeAtk:4, closeDef:3, move:12, morale:6, count:4 },
        { nation:'ドイツ軍', unitName:'81 Mortar', side:'german', type:'A', range:8, fpAT:0, fpSoft:0, def:1, closeAtk:0, closeDef:1, move:2, morale:5, spSoft:2, count:3 },
        { nation:'ドイツ軍', unitName:'Leader A', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
        { nation:'ドイツ軍', unitName:'Leader B', side:'german', type:'leader', range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0, count:1 },
      ] },
  ],

  diceReinforcements: {
    german: {
      startTurn: 1,
      firstPlayerBonus: 0,
      table: [
        { min:0, max:7, units:[], label:'なし' },
        { min:8, max:9, units:[ { nation:'ドイツ軍', unitName:'STG III', side:'german', type:'T', range:5, fpAT:6, fpSoft:3, def:6, closeAtk:4, closeDef:3, move:10, morale:6, count:1 } ], entryHexes:['3106', '3115', '3102', '3103', '3104', '3105', '3107', '3108', '3109', '3110', '3111', '3112', '3113', '3114', '3116', '3117', '3118', '3119'], label:'STGIII×1（東端）' },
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

  // ===== 得点表 =====
  points: {"アメリカ軍/M4": 4.5, "アメリカ軍/Sh.76": 5, "アメリカ軍/Sh.Jumbo": 5, "アメリカ軍/57ATG": 2, "アメリカ軍/76ATG": 3, "アメリカ軍/90AAG": 5, "アメリカ軍/81 Mortar": 1, "アメリカ軍/Infantry": 1, "ドイツ軍/Pz IVH": 7, "ドイツ軍/Pz VA": 15, "ドイツ軍/STG III": 7, "ドイツ軍/Sd Kfz-1": 2, "ドイツ軍/81 Mortar": 1, "ドイツ軍/Infantry": 2, "Leader A": 5, "Leader B": 3, "Leader C": 1},

  imageMap: {
    'アメリカ軍/57ATG': 'us表02cut49000023.jpg',
    'アメリカ軍/76ATG': 'us表02cut54000026.jpg',
    'アメリカ軍/81 Mortar': 'us表02cut76000036.jpg',
    'アメリカ軍/90AAG': 'us表02cut55000027.jpg',
    'アメリカ軍/Infantry': 'us表01cut14000002.jpg',
    'アメリカ軍/Leader B': 'us表03cut17000005.jpg',
    'アメリカ軍/Leader C': 'us表03cut22000008.jpg',
    'アメリカ軍/M4': 'us表cut15000003.jpg',
    'アメリカ軍/Sh.76': 'us表cut29000015.jpg',
    'アメリカ軍/Sh.Jumbo': 'us表cut54000026.jpg',
    'ドイツ軍/81 Mortar': 'ドイツ表02cut73000033.jpg',
    'ドイツ軍/Infantry': 'ドイツ表01cut22000008.jpg',
    'ドイツ軍/Leader A': 'ドイツcut13000001.jpg',
    'ドイツ軍/Leader B': 'ドイツcut16000004.jpg',
    'ドイツ軍/Pz IVH': 'ドイツ表cut19000007.jpg',
    'ドイツ軍/Pz VA': 'ドイツ表cut43000017.jpg',
    'ドイツ軍/STG III': 'ドイツ表02cut17000005.jpg',
    'ドイツ軍/Sd Kfz-1': 'ドイツ表02cut24000010.jpg',
    'アメリカ軍/Dummy': 'us表03cut28000014.jpg',
    'イギリス軍/Dummy': 'ge表1cut46000020.jpg',
    'ドイツ軍/Dummy': 'ドイツcut47000021.jpg',
    'アメリカ軍/陣地Lv1': 'zinch1.jpg',
    'アメリカ軍/陣地Lv2': 'zinch2.jpg',
  },

  getUnitImage(nation, unitName) {
    const key = nation + '/' + unitName;
    return this.imageMap[key] ? 'images/' + this.imageMap[key] : '';
  },
};

// AI の目標（ai_blackboard.js が見る）
var S3_BREAKTHROUGH_HEXES = ['0214','0619','0205'];
var S3_BREAKTHROUGH_COL = 1, S3_BREAKTHROUGH_ROW = 9;
