// シナリオ5: コブラ作戦 (1944年7月25日)
// 教導装甲師団前面のアメリカ軍が突然退却。だがこれは絨毯爆撃の前触れだった。
// 2000機以上の四発爆撃機がドイツ軍の頭上に1万トン以上の爆弾を落とし、前線は崩壊寸前。
// 正午過ぎにアメリカ軍は攻勢を開始。第5降下猟兵連隊が支援に駆けつけた。
//
// マップ: 地図4+5（シナリオ4と同じ連結マップ）

const SCENARIO_5 = {
  id: 5,
  name: 'コブラ作戦',
  date: '1944年7月25日',
  description: '教導装甲師団前面で絨毯爆撃の後、アメリカ軍がノルマンディ橋頭堡からの突破を開始。第5降下猟兵連隊が支援に駆けつける。',
  map: 5,  // mapdata5.js（20列×31行）
  mapImages: ['map/m5.jpg', 'map/m4.jpg'],  // 左から右へ横連結（両方90度回転）
  mapImageRotate: 90,
  maxTurn: 11,
  initiative: { start: 2, side: 'allied', shift: 1 },
  visionRange: 12,
  ammoCheck: true,
  ammoDepletionRoll: { allied: 1, german: 3 },  // allied:0-1, german:0-3
  ammoRecoveryHexes: { allied: ['0601','1601','2601'], german: ['0619','1619','2619'] },
  airSupport: false,
  heavyBombers: [],
  fighterBombers: [],
  offBoardArtillery: [],
  // 重爆特別ルール: ゲーム開始前に6ヘクス指定、直撃FP16/隣接FP8
  heavyBomberStrike: {
    hexCount: 6,
    directFP: 16,
    adjacentFP: 8,
  },
  specialRules: [
    'アメリカ軍の重爆: ゲーム開始前に6ヘクス指定、直撃FP16/隣接FP8',
  ],

  // 勝利条件
  victory: {
    allied: 'アメリカ軍: ゲーム終了時に地図北端から南端まで、ドイツ軍ユニットもその射程内にもない連続した道路を確保',
    german: 'ドイツ軍: アメリカ軍の勝利を阻止',
    draw: '',
    type: 'road_control',
  },

  // ===== ドイツ軍初期配置 =====
  // 北半分（地図4の道路ヘクス7と地図5の道路ヘクス7を結ぶ線より北）に配置
  initialUnits: [
    // --- 北半分 ---
    // PzIVH ×2
    { nation:'ドイツ軍', unitName:'Pz IVH', side:'german', type:'T',
      range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:4, move:9, morale:6,
      hexId:'1005', count:2 },
    // Jgd Pz V ×2
    { nation:'ドイツ軍', unitName:'Jgd Pz V', side:'german', type:'T',
      range:7, fpAT:10, fpSoft:4, def:9, closeAtk:9, closeDef:6, move:11, morale:6,
      hexId:'1805', count:2 },
    // Infantry ×6
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'0806', count:2 },
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'1406', count:2 },
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'2006', count:2 },
    // 81 Mortar ×2
    { nation:'ドイツ軍', unitName:'81 Mortar', side:'german', type:'A',
      range:8, fpAT:0, fpSoft:0, spSoft:2, def:1, closeAtk:0, closeDef:1, move:2, morale:5,
      hexId:'1205', count:2 },
    // PAK88 ×1
    { nation:'ドイツ軍', unitName:'PAK88', side:'german', type:'AT',
      range:8, fpAT:10, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
      hexId:'1606', count:1 },
    // Sd Kfz-1 ×1
    { nation:'ドイツ軍', unitName:'Sd Kfz-1', side:'german', type:'AC',
      range:4, fpAT:2, fpSoft:2, def:3, closeAtk:4, closeDef:3, move:12, morale:6,
      hexId:'2205', count:1 },
    // Leader A ×1
    { nation:'ドイツ軍', unitName:'Leader A', side:'german', type:'leader',
      range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
      hexId:'1206', count:1 },
    // Leader B ×1
    { nation:'ドイツ軍', unitName:'Leader B', side:'german', type:'leader',
      range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
      hexId:'1606', count:1 },
    // Leader C ×1
    { nation:'ドイツ軍', unitName:'Leader C', side:'german', type:'leader',
      range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
      hexId:'2006', count:1 },

    // --- 南半分（道路ヘクス7の線より南）---
    // FJ ×9
    { nation:'ドイツ軍', unitName:'FJ', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:6, closeAtk:4, closeDef:6, move:5, morale:6,
      hexId:'0812', count:3 },
    { nation:'ドイツ軍', unitName:'FJ', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:6, closeAtk:4, closeDef:6, move:5, morale:6,
      hexId:'1412', count:3 },
    { nation:'ドイツ軍', unitName:'FJ', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:6, closeAtk:4, closeDef:6, move:5, morale:6,
      hexId:'2012', count:3 },
    // 81 Mortar ×1
    { nation:'ドイツ軍', unitName:'81 Mortar', side:'german', type:'A',
      range:8, fpAT:0, fpSoft:0, spSoft:2, def:1, closeAtk:0, closeDef:1, move:2, morale:5,
      hexId:'1211', count:1 },
    // PAK88 ×1
    { nation:'ドイツ軍', unitName:'PAK88', side:'german', type:'AT',
      range:8, fpAT:10, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
      hexId:'1612', count:1 },
    // PAK75 ×1
    { nation:'ドイツ軍', unitName:'PAK75', side:'german', type:'AT',
      range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
      hexId:'2012', count:1 },
    // Leader B ×2
    { nation:'ドイツ軍', unitName:'Leader B', side:'german', type:'leader',
      range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
      hexId:'0812', count:1 },
    { nation:'ドイツ軍', unitName:'Leader B', side:'german', type:'leader',
      range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
      hexId:'1412', count:1 },
    // Leader C ×1
    { nation:'ドイツ軍', unitName:'Leader C', side:'german', type:'leader',
      range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
      hexId:'2012', count:1 },
    // Dummy ×20
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'0806', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'1406', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'0812', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'1412', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'2012', count:4 },
  ],

  // ===== 援軍 =====
  reinforcements: [
    // --- アメリカ軍 第1ターン: 地図盤北端から登場 ---
    { turn:1, side:'allied', entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'],
      units: [
        // Infantry ×18
        { nation:'アメリカ軍', unitName:'Infantry', type:'I',
          range:1, fpAT:1, fpSoft:2, def:4, closeAtk:3, closeDef:4, move:5, morale:5,
          count:18 },
        // 81 Mortar ×3
        { nation:'アメリカ軍', unitName:'81 Mortar', type:'A',
          range:8, fpAT:0, fpSoft:0, spSoft:2, def:1, closeAtk:0, closeDef:1, move:2, morale:5,
          count:3 },
        // 57ATG ×1
        { nation:'アメリカ軍', unitName:'57ATG', type:'AT',
          range:5, fpAT:5, fpSoft:3, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
          count:1 },
        // 76ATG ×1
        { nation:'アメリカ軍', unitName:'76ATG', type:'AT',
          range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
          count:1 },
        // M5 ×5
        { nation:'アメリカ軍', unitName:'M5', type:'T',
          range:5, fpAT:3, fpSoft:3, def:3, closeAtk:4, closeDef:3, move:13, morale:5,
          count:5 },
        // M4 ×9
        { nation:'アメリカ軍', unitName:'M4', type:'T',
          range:4, fpAT:4, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5,
          count:9 },
        // Sh.76 ×3
        { nation:'アメリカ軍', unitName:'Sh.76', type:'T',
          range:5, fpAT:6, fpSoft:4, def:6, closeAtk:5, closeDef:3, move:10, morale:5,
          count:3 },
        // Engineer ×3
        { nation:'アメリカ軍', unitName:'Engineer', type:'I',
          range:1, fpAT:1, fpSoft:1, def:4, closeAtk:2, closeDef:4, move:4, morale:5,
          count:3 },
        // Leader B ×3
        { nation:'アメリカ軍', unitName:'Leader B', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:3 },
        // Leader C ×2
        { nation:'アメリカ軍', unitName:'Leader C', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:2 },
      ]
    },
  ],

  // ===== ダイス援軍テーブル =====
  // 第2～10ターン、イニシアチブ決定後にダイス判定。先攻側は+1。
  diceReinforcements: {
    german: {
      startTurn: 2,
      endTurn: 10,
      firstPlayerBonus: 1,
      table: [
        { min:0, max:2, units:[], label:'なし' },
        { min:3, max:3, units:[
          { unitName:'Infantry', type:'I', range:1, fpAT:1, fpSoft:2, def:5,
            closeAtk:3, closeDef:6, move:5, morale:6, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'Infantry×1' },
        { min:4, max:4, units:[
          { unitName:'Sd Kfz-1', type:'AC', range:4, fpAT:2, fpSoft:2, def:3,
            closeAtk:4, closeDef:3, move:12, morale:6, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'Sd Kfz-1×1' },
        { min:5, max:5, units:[
          { unitName:'FJ', type:'I', range:1, fpAT:1, fpSoft:2, def:6,
            closeAtk:4, closeDef:6, move:5, morale:6, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'FJ×1' },
        { min:6, max:6, units:[
          { unitName:'PAK75', type:'AT', range:5, fpAT:6, fpSoft:4, def:1,
            closeAtk:0, closeDef:1, move:0, morale:5, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'PAK75×1' },
        { min:7, max:7, units:[
          { unitName:'STG III', type:'T', range:5, fpAT:6, fpSoft:3, def:6,
            closeAtk:4, closeDef:3, move:10, morale:6, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'STG III×1' },
        { min:8, max:8, units:[
          { unitName:'Pz IVH', type:'T', range:5, fpAT:6, fpSoft:4, def:6,
            closeAtk:5, closeDef:4, move:9, morale:6, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'Pz IVH×1' },
        { min:9, max:9, units:[
          { unitName:'PAK88', type:'AT', range:8, fpAT:10, fpSoft:4, def:1,
            closeAtk:0, closeDef:1, move:0, morale:5, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'PAK88×1' },
        { min:10, max:10, units:[
          { unitName:'PzVA', type:'T', range:6, fpAT:8, fpSoft:5, def:8,
            closeAtk:9, closeDef:9, move:12, morale:6, count:1 }
        ], entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'], label:'PzVA×1' },
      ],
    },
    allied: {
      startTurn: 2,
      endTurn: 10,
      firstPlayerBonus: 1,
      table: [
        { min:0, max:4, units:[], label:'なし' },
        { min:5, max:5, units:[
          { unitName:'Infantry', type:'I', range:1, fpAT:1, fpSoft:2, def:4,
            closeAtk:3, closeDef:4, move:5, morale:5, count:2 }
        ], entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'], label:'Infantry×2' },
        { min:6, max:6, units:[
          { unitName:'Sh.76', type:'T', range:5, fpAT:6, fpSoft:4, def:6,
            closeAtk:5, closeDef:3, move:10, morale:5, count:2 }
        ], entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'], label:'Sh.76×2' },
        { min:7, max:7, units:[
          { unitName:'Infantry', type:'I', range:1, fpAT:1, fpSoft:2, def:4,
            closeAtk:3, closeDef:4, move:5, morale:5, count:3 }
        ], entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'], label:'Infantry×3' },
        { min:8, max:8, units:[
          { unitName:'M4', type:'T', range:4, fpAT:4, fpSoft:4, def:5,
            closeAtk:5, closeDef:3, move:10, morale:5, count:3 }
        ], entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'], label:'M4×3' },
        { min:9, max:9, units:[
          { unitName:'Sh.76', type:'T', range:5, fpAT:6, fpSoft:4, def:6,
            closeAtk:5, closeDef:3, move:10, morale:5, count:3 }
        ], entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'], label:'Sh.76×3' },
        { min:10, max:10, airSupport:3, units:[], label:'航空支援×3' },
      ],
    },
  },

  // ===== 指揮官ランダム裏面プール =====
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

  // ===== 画像マッピング =====
  imageMap: {
    // アメリカ軍
    'アメリカ軍/M4':       'us表cut13000001.jpg',
    'アメリカ軍/Sh.76':    'us表cut29000015.jpg',
    'アメリカ軍/M5':       'us表02cut12000000.jpg',
    'アメリカ軍/Infantry': 'us表01cut14000002.jpg',
    'アメリカ軍/Engineer': 'us表01cut28000014.jpg',
    'アメリカ軍/81 Mortar':'us表02cut72000032.jpg',
    'アメリカ軍/57ATG':    'us表02cut49000023.jpg',
    'アメリカ軍/76ATG':    'us表02cut52000024.jpg',
    'アメリカ軍/Leader B': 'us表03cut17000005.jpg',
    'アメリカ軍/Leader C': 'us表03cut22000008.jpg',
    'アメリカ軍/Dummy':    'us表03cut28000014.jpg',
    // ドイツ軍
    'ドイツ軍/Pz IVH':    'ドイツ表cut19000007.jpg',
    'ドイツ軍/Jgd Pz V':  'ドイツ表cut59000031.jpg',
    'ドイツ軍/PzVA':       'ドイツ表cut43000017.jpg',
    'ドイツ軍/STG III':    'ドイツ表02cut17000005.jpg',
    'ドイツ軍/Sd Kfz-1':  'ドイツ表02cut24000010.jpg',
    'ドイツ軍/Infantry':   'ドイツ表01cut22000008.jpg',
    'ドイツ軍/FJ':         'ドイツ表01cut28000014.jpg',
    'ドイツ軍/81 Mortar':  'ドイツ表02cut73000033.jpg',
    'ドイツ軍/PAK88':      'ドイツ表02cut47000021.jpg',
    'ドイツ軍/PAK75':      'ドイツ表02cut43000017.jpg',
    'ドイツ軍/Leader A':   'ドイツcut13000001.jpg',
    'ドイツ軍/Leader B':   'ドイツcut16000004.jpg',
    'ドイツ軍/Leader C':   'ドイツcut18000006.jpg',
    'ドイツ軍/Dummy':      'ドイツcut47000021.jpg',
  },

  getUnitImage(nation, unitName) {
    const key = nation + '/' + unitName;
    return this.imageMap[key] ? 'images/' + this.imageMap[key] : '';
  },
};
