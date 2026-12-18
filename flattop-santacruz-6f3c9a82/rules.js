// Flat Top のルールの表（日本語訳の付録の表と、VASSAL モジュールの駒・チャートの値）
"use strict";

// 飛行機。mf 移動力, rf 航続値, role: I 迎撃 E 護衛 B 爆撃, iLow 迎撃は低高度だけ, ph: carrier 艦上機 / land 陸上機 / light 小型水上機 / heavy 大型水上機
const PLANES = {
  "Avenger": { side: "allies", ja: "アベンジャー", ab: "T", mf: 7, rf: 8, role: "IB", iLow: true, ph: ["carrier", "land"] },
  "Dauntless": { side: "allies", ja: "ドーントレス", ab: "B", mf: 9, rf: 6, role: "IB", iLow: true, ph: ["carrier", "land"] },
  "Wildcat": { side: "allies", ja: "ワイルドキャット", ab: "F", mf: 8, rf: 6, role: "IEB", ph: ["carrier", "land"] },
  "A-20": { side: "allies", ja: "A-20", mf: 9, rf: 6, role: "B", ph: ["land"] },
  "Beaufighter": { side: "allies", ja: "ボーファイター", mf: 9, rf: 6, role: "IEB", ph: ["land"] },
  "Beaufort": { side: "allies", ja: "ボーフォート", mf: 7, rf: 8, role: "B", ph: ["land"] },
  "B-17": { side: "allies", ja: "B-17", mf: 8, rf: 12, role: "B", ph: ["land"] },
  "B-25": { side: "allies", ja: "B-25", mf: 9, rf: 7, role: "B", ph: ["land"] },
  "B-26": { side: "allies", ja: "B-26", mf: 10, rf: 6, role: "B", ph: ["land"] },
  "Catalina": { side: "allies", ja: "カタリナ", mf: 6, rf: 20, role: "B", ph: ["heavy"] },
  "Hudson": { side: "allies", ja: "ハドソン", mf: 7, rf: 10, role: "B", ph: ["land"] },
  "P-38": { side: "allies", ja: "P-38", mf: 12, rf: 5, role: "IEB", ph: ["land"] },
  "P-39": { side: "allies", ja: "P-39", mf: 11, rf: 5, role: "IEB", ph: ["land"] },
  "P-40": { side: "allies", ja: "P-40", mf: 11, rf: 5, role: "IEB", ph: ["land"] },
  "Betty": { side: "japan", ja: "一式陸攻", mf: 9, rf: 10, role: "B", ph: ["land"] },
  "Emily": { side: "japan", ja: "二式大艇", mf: 9, rf: 24, role: "B", ph: ["heavy"] },
  "Jake": { side: "japan", ja: "零式水偵", mf: 5, rf: 9, role: "IE", ph: ["light"] },
  "Judy": { side: "japan", ja: "彗星", mf: 11, rf: 6, role: "IB", iLow: true, ph: ["carrier"] },
  "Kate": { side: "japan", ja: "九七艦攻", mf: 7, rf: 7, role: "B", ph: ["carrier", "land"] },
  "Mavis": { side: "japan", ja: "九七大艇", mf: 8, rf: 23, role: "B", ph: ["heavy"] },
  "Nell": { side: "japan", ja: "九六陸攻", mf: 8, rf: 8, role: "B", ph: ["land"] },
  "Pete": { side: "japan", ja: "零観", mf: 4, rf: 6, role: "IE", ph: ["light"] },
  "Rufe": { side: "japan", ja: "二式水戦", mf: 9, rf: 6, role: "IEB", ph: ["light"] },
  "Val": { side: "japan", ja: "九九艦爆", mf: 9, rf: 7, role: "IB", iLow: true, ph: ["carrier", "land"] },
  "Zero": { side: "japan", ja: "零戦", mf: 10, rf: 8, role: "IEB", ph: ["carrier", "land"] },
};
// 爆装すると空対空が −6（16.10.4）
const ARMED_FIGHTER = ["Wildcat", "P-38", "P-39", "P-40", "Beaufighter", "Zero", "Rufe"];

// 航空命中表（BHT）。0 はできない。
// [空対空, 基地: 高GP,高AP,低GP,低AP,急GP,急AP, 艦: 高GP,高AP,低GP,低AP,急GP,急AP,雷撃]
const HIT = {
  "A-20": [3, 5, 2, 8, 3, 0, 0, 0, 1, 2, 5, 0, 0, 0],
  "Avenger": [3, 4, 2, 6, 2, 0, 0, 0, 1, 2, 5, 0, 0, 6],
  "Beaufighter": [6, 0, 0, 5, 0, 0, 0, 0, 0, 1, 3, 0, 0, 0],
  "Beaufort": [3, 4, 2, 6, 2, 0, 0, 0, 1, 2, 6, 0, 0, 7],
  "B-17": [8, 13, 5, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0],
  "B-25": [4, 8, 3, 11, 5, 0, 0, 0, 1, 3, 7, 0, 0, 0],
  "B-26": [4, 6, 2, 10, 4, 0, 0, 0, 1, 2, 5, 0, 0, 5],
  "Catalina": [4, 6, 2, 9, 3, 0, 0, 0, 1, 2, 7, 0, 0, 10],
  "Dauntless": [3, 3, 1, 5, 1, 6, 2, 0, 0, 2, 5, 2, 7, 0],
  "Hudson": [3, 3, 1, 6, 2, 0, 0, 0, 1, 1, 4, 0, 0, 0],
  "P-38": [7, 0, 0, 5, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  "P-39": [7, 0, 0, 5, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  "P-40": [7, 0, 0, 4, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  "Wildcat": [9, 0, 0, 4, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  "Betty": [3, 4, 2, 6, 2, 0, 0, 0, 1, 2, 5, 0, 0, 9],
  "Emily": [6, 8, 3, 9, 4, 0, 0, 0, 1, 3, 7, 0, 0, 15],
  "Jake": [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  "Judy": [3, 2, 1, 3, 1, 4, 2, 0, 0, 1, 5, 2, 7, 0],
  "Kate": [2, 4, 2, 6, 2, 0, 0, 0, 1, 2, 6, 0, 0, 10],
  "Mavis": [5, 6, 2, 7, 3, 0, 0, 0, 1, 2, 6, 0, 0, 15],
  "Nell": [3, 4, 2, 6, 2, 0, 0, 0, 1, 2, 4, 0, 0, 9],
  "Pete": [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  "Rufe": [6, 0, 0, 3, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  "Val": [2, 2, 1, 3, 1, 4, 2, 0, 0, 1, 5, 2, 7, 0],
  "Zero": [9, 0, 0, 3, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
};
// 攻撃の種類。col は HIT の列（基地は -6）
const ATTACKS = [
  { key: "hiGP", ja: "高高度から水平爆撃（GP）", alt: "high", load: "GP", col: 7, rf: 0 },
  { key: "hiAP", ja: "高高度から水平爆撃（AP）", alt: "high", load: "AP", col: 8, rf: 0 },
  { key: "loGP", ja: "低高度から水平爆撃（GP）", alt: "low", load: "GP", col: 9, rf: 1 },
  { key: "loAP", ja: "低高度から水平爆撃（AP）", alt: "low", load: "AP", col: 10, rf: 1 },
  { key: "dvGP", ja: "急降下爆撃（GP）", alt: "high", load: "GP", col: 11, rf: 1, dive: true },
  { key: "dvAP", ja: "急降下爆撃（AP）", alt: "high", load: "AP", col: 12, rf: 1, dive: true },
  { key: "torp", ja: "雷撃", alt: "low", load: "T", col: 13, rf: 1, torp: true },
];
const LOAD_JA = { GP: "GP", AP: "AP", T: "魚雷" };
// その機種が積めるもの（8.7）
function canLoad(type, load) {
  const h = HIT[type];
  if (!h) return false;
  if (load === "T") return h[13] > 0;
  if (load === "GP") return h[1] > 0 || h[3] > 0 || h[5] > 0 || h[7] > 0 || h[9] > 0 || h[11] > 0;
  if (load === "AP") return h[2] > 0 || h[4] > 0 || h[6] > 0 || h[8] > 0 || h[10] > 0 || h[12] > 0;
  return false;
}
const canBomb = (type) => PLANES[type].role.includes("B");
const canIntercept = (type) => PLANES[type].role.includes("I");
const canEscort = (type) => PLANES[type].role.includes("E");

// 戦闘結果表。行 BHT 1〜15、列 1-2,3-4,5-6,7-8,9-10,11-12,13-15,16-20,21-25,26-30,31-35,36-40,41-45,46+
const CRT_COLS = [2, 4, 6, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45, Infinity];
const CRT = [
  ["*", "*", "*", 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 2],
  ["*", "*", 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3],
  ["*", 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5],
  ["*", 1, 1, 1, 1, 2, 2, 2, 3, 4, 4, 5, 6, 6],
  ["*", 1, 1, 1, 2, 2, 3, 3, 4, 5, 6, 6, 7, 8],
  [0, 1, 1, 2, 2, 2, 3, 4, 5, 6, 7, 8, 8, 9],
  [0, 1, 1, 2, 2, 3, 3, 4, 5, 7, 8, 9, 10, 11],
  [0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13],
  [0, 1, 2, 2, 3, 3, 4, 5, 7, 8, 10, 11, 13, 14],
  [0, 1, 2, 2, 3, 4, 5, 6, 7, 9, 11, 12, 14, 16],
  [0, 1, 2, 3, 3, 4, 5, 6, 8, 10, 12, 13, 16, 17],
  [0, 1, 2, 3, 4, 4, 6, 7, 9, 11, 13, 15, 17, 19],
  [0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 16, 18, 21],
  [0, 1, 2, 3, 4, 5, 7, 8, 10, 12, 14, 17, 20, 22],
  [1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 17, 19, 21, 23],
];
// 20.3: ダイス 1 → −2, 2 → −1, 3・4 → ±0, 5 → +1, 6 → +2。「＊」は 6 で命中1
function crtHits(bht, factors, die) {
  if (factors <= 0) return 0;
  const b = Math.max(1, Math.min(15, bht));
  const col = CRT_COLS.findIndex((c) => factors <= c);
  const r = CRT[b - 1][col];
  if (r === "*") return die === 6 ? 1 : 0;
  return Math.max(0, r + [-2, -1, 0, 0, 1, 2][die - 1]);
}

// 艦。gun 砲撃値, aaf 対空値, mf 移動力, df 耐久値, ammo 弾薬値, torp 魚雷値（弾薬記録表）
// 駒の値「砲撃-対空-移動（耐久）」はモジュールの駒の名前から
const SHIP_CLASS = {
  CV: { ja: "空母", kind: "carrier" }, CVL: { ja: "軽空母", kind: "carrier" }, BB: { ja: "戦艦", kind: "large" },
  CAV: { ja: "航空巡洋艦", kind: "large" }, CA: { ja: "重巡", kind: "large" }, CL: { ja: "軽巡", kind: "large" },
  DD: { ja: "駆逐艦", kind: "small" }, PG: { ja: "哨戒艇", kind: "small" },
};
// 勝利点（沈没, 損害1つごと）
function shipVP(s) {
  if (s.type === "CV" && s.side === "allies") return [150, 20];
  if (s.type === "CV") return [140, 20];
  if (s.type === "CVL") return [100, 20];
  if (s.type === "BB") return s.side === "allies" ? [75, 5] : [60, 5];
  if (s.type === "CAV") return [50, 4];
  if (s.type === "CA") return [40, 4];
  if (s.type === "CL") return [30, 3];
  if (s.type === "DD") return [8, 0];
  if (s.type === "PG") return [4, 0];
  return [0, 0];
}
// 空母・航空巡洋艦・戦艦の航空作戦（作戦チャート A）。mc 最大搭載, lf [標準, 最小], rdy 準備能力, ph CV 艦上機 / FP 小型水上機
const SHIP_AIR = {
  "Enterprise": { mc: 33, lf: [11, 3], rdy: 9, ph: "CV" },
  "Hornet": { mc: 33, lf: [11, 3], rdy: 9, ph: "CV" },
  "翔鶴": { mc: 28, lf: [10, 3], rdy: 8, ph: "CV" },
  "瑞鶴": { mc: 28, lf: [10, 3], rdy: 8, ph: "CV" },
  "瑞鳳": { mc: 10, lf: [4, 2], rdy: 4, ph: "CV" },
  "利根": { mc: 2, lf: [1, 1], rdy: 1, ph: "FP" },
  "筑摩": { mc: 2, lf: [1, 1], rdy: 1, ph: "FP" },
  "_BB": { mc: 1, lf: [1, 1], rdy: 1, ph: "FP" },
};

// 発見表（7.11）。値は状況番号、0 は発見できない。距離 0〜3
// 昼: [晴れ, 雲], 夜: [晴れ, 雲]
const OBS = {
  day: {
    "TF>AF": [[3, 2, 1, 0], [2, 1, 0, 0]],
    "TF>TF": [[3, 2, 1, 0], [3, 2, 1, 0]],
    "AF>AF": [[3, 2, 1, 0], [2, 1, 0, 0]],
    "HAF>TF": [[3, 2, 1, 0], [2, 1, 0, 0]],
    "LAF>TF": [[3, 1, 0, 0], [3, 1, 0, 0]],
    "RADAR>HAF": [[2, 2, 1, 1], [2, 2, 1, 1]],
  },
  night: {
    "TF>AF": [[1, 0, 0, 0], [0, 0, 0, 0]],
    "TF>TF": [[1, 0, 0, 0], [1, 0, 0, 0]],
    "AF>AF": [[2, 0, 0, 0], [1, 0, 0, 0]],
    "HAF>TF": [[1, 0, 0, 0], [0, 0, 0, 0]],
    "LAF>TF": [[2, 0, 0, 0], [1, 0, 0, 0]],
    "RADAR>HAF": [[2, 2, 1, 1], [2, 2, 1, 1]],
  },
};
// 勝利点
const VP = { plane: 2, wasted: 10, baseHit: 1, baseOutKey: 10, baseOut: 5 };
