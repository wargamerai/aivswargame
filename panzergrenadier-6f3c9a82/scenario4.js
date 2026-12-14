// シナリオ4: ヴェリエール＝ランジェヴル (1944年6月11日)
// ノルマンディに大兵力を揚陸したイギリス軍は、バイユーからカーン・サン・ロー街道の
// 要衝ヴィレル・ボカージュに向かい、途中のティリー付近で装甲教導師団と激突。
// 第901装甲擲弾兵連隊の守るヴェリエール＝ランジェヴル地区も、イギリス第7機甲師団の
// 突入するところとなり、ヴェリエールは落ちた。
// 急を聞いて駆けつける第130装甲連隊の予備戦車たちは、果たして間に合うだろうか？
//
// マップ: 地図5（北側）＋地図4（南側）の縦連結
// 町A, 町C = 地図4内の町ヘクス（要マップデータ確定）

const SCENARIO_4 = {
  id: 4,
  name: 'ヴェリエール＝ランジェヴル',
  date: '1944年6月11日',
  description: 'ノルマンディに上陸したイギリス軍の最初の攻勢。バイユーからヴィレル・ボカージュへ向かう途中、装甲教導師団と激突。第130装甲連隊の予備戦車は間に合うか？',
  map: 4,  // mapdata4.js（地図4+5の連結マップ）
  mapImages: ['map/m5.jpg', 'map/m4.jpg'],  // 上から順に縦連結（両方180度回転）
  mapImageRotate: 180,
  mapImageOffsets: [{ x:0, y:0 }, { x:-5, y:10 }],  // 2枚目の位置調整
  maxTurn: 11,
  initiative: { start: 2, side: 'allied', shift: 1 },
  // 特殊: 第3ターン終了時にイニシアチブマーカーを右（ドイツ軍方向）に3欄移動
  initiativeShiftEvents: [
    { afterTurn: 3, shiftAmount: 3 }
  ],
  visionRange: 12,
  ammoCheck: true,
  // 弾切れ個別判定閾値: d10でこの範囲なら弾切れ
  ammoDepletionRoll: { allied: 1, german: 2 },  // allied:0-1, german:0-2
  // 弾切れ回復ヘクス（自軍の増援ヘクス）
  ammoRecoveryHexes: { allied: ['0601','1601','2601'], german: ['0619','1619','2619'] },
  airSupport: false,
  heavyBombers: [],
  fighterBombers: [],
  offBoardArtillery: [
    { name: '盤外砲兵', side: 'allied', fp: 8, uses: 5 },
  ],
  // 第5ターン以降、連合軍航空支援判定（各ターン開始時にダイス1個）
  // ダイス 0～7: なし、8～9: 空軍支援1回
  diceAirSupport: {
    side: 'allied',
    startTurn: 5,
    table: [
      { min: 0, max: 7, count: 0 },
      { min: 8, max: 9, count: 1 },
    ]
  },
  specialRules: [],

  // 勝利条件
  victory: {
    allied: 'イギリス軍: ゲーム終了時に町A(2314/2414)または町C(0813/0914)のどちらか一方を2ヘクスとも占領していれば勝利',
    german: 'ドイツ軍: イギリス軍の勝利を阻止',
    draw: '',
    type: 'occupation',
    // 勝利条件の町ヘクス（TAG_MAPのfuelマーカーで表示）
    townA: ['2314','2414'],
    townC: ['0813','0914'],
  },

  // ===== ドイツ軍初期配置 =====
  // 歩兵は地図5内に、他は任意の場所に配置
  initialUnits: [
    // --- Infantry ×7（4ヘクスに1ずつ、残り3は別配置）---
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'0806', count:1 },
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'1306', count:1 },
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'1908', count:1 },
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'2608', count:1 },
    // --- 81 Mortar ×3 ---
    { nation:'ドイツ軍', unitName:'81 Mortar', side:'german', type:'A',
      range:8, fpAT:0, fpSoft:0, spSoft:2, def:1, closeAtk:0, closeDef:1, move:2, morale:5,
      hexId:'0817', count:3 },

    // --- Infantry ×3 + PAK75 ×1 ---
    { nation:'ドイツ軍', unitName:'Infantry', side:'german', type:'I',
      range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
      hexId:'0813', count:3 },
    { nation:'ドイツ軍', unitName:'PAK75', side:'german', type:'AT',
      range:5, fpAT:6, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
      hexId:'0813', count:1 },

    // --- Dummy ×16（4ヘクスに4ずつ）---
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'0806', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'1306', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'1908', count:4 },
    { nation:'ドイツ軍', unitName:'Dummy', side:'german', type:'D',
      hexId:'2608', count:4 },
  ],

  // ===== 援軍 =====
  reinforcements: [
    // --- イギリス軍 第1ターン: 地図盤北端から登場 ---
    { turn:1, side:'allied', entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'],
      units: [
        // A27 (Cromwell) ×6
        { nation:'イギリス軍', unitName:'A27', type:'T',
          range:4, fpAT:4, fpSoft:4, def:5, closeAtk:4, closeDef:4, move:8, morale:5,
          count:6 },
        // A27C/S (Cromwell CS 95mm榴弾砲) ×2
        { nation:'イギリス軍', unitName:'A27C/S', type:'T',
          range:2, fpAT:1, fpSoft:7, def:5, closeAtk:4, closeDef:4, move:8, morale:5,
          count:2 },
        // M4 (Sherman) ×3
        { nation:'イギリス軍', unitName:'M4', type:'T',
          range:4, fpAT:4, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5,
          count:3 },
        // Infantry ×14
        { nation:'イギリス軍', unitName:'Infantry', type:'I',
          range:1, fpAT:1, fpSoft:2, def:4, closeAtk:2, closeDef:5, move:4, morale:5,
          count:14 },
        // Leader B ×2
        { nation:'イギリス軍', unitName:'Leader B', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:2 },
        // Leader C ×1
        { nation:'イギリス軍', unitName:'Leader C', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:1 },
      ]
    },

    // --- ドイツ軍 第3ターン: 地図盤南端から登場 ---
    { turn:3, side:'german', entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'],
      units: [
        // PzIIIM (III号戦車M型) ×1
        { nation:'ドイツ軍', unitName:'PzIIIM', type:'T',
          range:5, fpAT:4, fpSoft:3, def:5, closeAtk:4, closeDef:3, move:10, morale:6,
          count:1 },
        // Infantry ×6
        { nation:'ドイツ軍', unitName:'Infantry', type:'I',
          range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
          count:6 },
        // Leader A ×1
        { nation:'ドイツ軍', unitName:'Leader A', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:1 },
      ]
    },

    // --- ドイツ軍 第4ターン: 地図盤南端から登場 ---
    { turn:4, side:'german', entryHexes:['0220','0420','0620','0820','1020','1220','1420','1620','1820','2020','2220','2420','2620','2820','3020'],
      units: [
        // PzVA (V号戦車パンター A型) ×2
        { nation:'ドイツ軍', unitName:'PzVA', type:'T',
          range:6, fpAT:8, fpSoft:5, def:8, closeAtk:9, closeDef:9, move:12, morale:6,
          count:2 },
        // PzVIE (VI号戦車ティーガー E型) ×1
        { nation:'ドイツ軍', unitName:'PzVIE', type:'T',
          range:5, fpAT:8, fpSoft:6, def:10, closeAtk:9, closeDef:9, move:7, morale:6,
          count:1 },
        // Infantry ×5
        { nation:'ドイツ軍', unitName:'Infantry', type:'I',
          range:1, fpAT:1, fpSoft:2, def:5, closeAtk:3, closeDef:6, move:5, morale:6,
          count:5 },
        // PAK88 (88mm対戦車砲) ×1
        { nation:'ドイツ軍', unitName:'PAK88', type:'AT',
          range:8, fpAT:10, fpSoft:4, def:1, closeAtk:0, closeDef:1, move:0, morale:5,
          count:1 },
        // Leader A ×1
        { nation:'ドイツ軍', unitName:'Leader A', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:1 },
        // Leader B ×1
        { nation:'ドイツ軍', unitName:'Leader B', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:1 },
      ]
    },

    // --- イギリス軍 第7ターン: 地図盤北端から登場 ---
    { turn:7, side:'allied', entryHexes:['0201','0401','0601','0801','1001','1201','1401','1601','1801','2001','2201','2401','2601','2801','3001'],
      units: [
        // A27 (Cromwell) ×3
        { nation:'イギリス軍', unitName:'A27', type:'T',
          range:4, fpAT:4, fpSoft:4, def:5, closeAtk:4, closeDef:4, move:8, morale:5,
          count:3 },
        // M4 (Sherman) ×3
        { nation:'イギリス軍', unitName:'M4', type:'T',
          range:4, fpAT:4, fpSoft:4, def:5, closeAtk:5, closeDef:3, move:10, morale:5,
          count:3 },
        // Infantry ×4
        { nation:'イギリス軍', unitName:'Infantry', type:'I',
          range:1, fpAT:1, fpSoft:2, def:4, closeAtk:2, closeDef:5, move:4, morale:5,
          count:4 },
        // Engineer ×2
        { nation:'イギリス軍', unitName:'Engineer', type:'I',
          range:1, fpAT:1, fpSoft:1, def:4, closeAtk:2, closeDef:4, move:4, morale:5,
          count:2 },
        // Leader B ×1
        { nation:'イギリス軍', unitName:'Leader B', type:'leader',
          range:0, fpAT:0, fpSoft:0, def:0, closeAtk:0, closeDef:0, move:15, morale:0,
          count:1 },
      ]
    },
  ],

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
        { abilities:['A','R'], back:'uk裏cut34000026.jpg' },
        { abilities:['F','R'], back:'uk裏cut35000027.jpg' },
        { abilities:['M','R'], back:'uk裏cut36000028.jpg' },
      ],
      C: [
        { abilities:['A'], back:'uk裏cut32000024.jpg' },
        { abilities:['F'], back:'uk裏cut58000040.jpg' },
        { abilities:['M'], back:'uk裏cut59000041.jpg' },
        { abilities:['R'], back:'uk裏cut33000025.jpg' },
      ],
    },
  },

  // ===== 画像マッピング =====
  imageMap: {
    // イギリス軍
    'イギリス軍/A27':      'ge表cut28000014.jpg',
    'イギリス軍/A27C/S':   'ge表cut52000024.jpg',
    'イギリス軍/M4':       'ge表cut12000000.jpg',
    'イギリス軍/Infantry': 'ge表11cut54000026.jpg',
    'イギリス軍/Engineer': 'ge表11cut78000038.jpg',
    'イギリス軍/Leader B': 'ge表1cut25000011.jpg',
    'イギリス軍/Leader C': 'ge表1cut42000016.jpg',
    'イギリス軍/Dummy':    'ge表1cut46000020.jpg',
    // ドイツ軍
    'ドイツ軍/Infantry':   'ドイツ表01cut22000008.jpg',
    'ドイツ軍/81 Mortar':  'ドイツ表02cut73000033.jpg',
    'ドイツ軍/PAK75':      'ドイツ表02cut43000017.jpg',
    'ドイツ軍/PAK88':      'ドイツ表02cut47000021.jpg',
    'ドイツ軍/PzIIIM':     'ドイツ表cut13000001.jpg',
    'ドイツ軍/PzVA':       'ドイツ表cut43000017.jpg',
    'ドイツ軍/PzVIE':      'ドイツ表cut49000023.jpg',
    'ドイツ軍/Leader A':   'ドイツcut13000001.jpg',
    'ドイツ軍/Leader B':   'ドイツcut16000004.jpg',
    'ドイツ軍/Dummy':      'ドイツcut47000021.jpg',
  },

  getUnitImage(nation, unitName) {
    const key = nation + '/' + unitName;
    return this.imageMap[key] ? 'images/' + this.imageMap[key] : '';
  },
};
