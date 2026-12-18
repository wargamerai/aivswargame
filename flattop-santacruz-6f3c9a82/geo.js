// ヘクスと地図。VASSAL の地図（西と東の2枚を並べたもの）のヘクス。列 c、行 r。奇数の列は半ヘクス下がる。
"use strict";
const GEO = (() => {
  const X0 = 128, Y0 = 252, DX = 48, DY = 56;
  const key = (c, r) => c + "," + r;
  const parse = (k) => k.split(",").map(Number);
  const center = (c, r) => [X0 + c * DX, Y0 + r * DY + (c % 2 !== 0 ? DY / 2 : 0)];
  // 方向 1 北, 2 北東, 3 南東, 4 南, 5 南西, 6 北西（地図の方向ヘクスの番号）
  const D_EVEN = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 0], [-1, -1]];
  const D_ODD = [[0, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  const step = (c, r, dir) => {
    const [dc, dr] = (Math.abs(c) % 2 === 1 ? D_ODD : D_EVEN)[dir - 1];
    return [c + dc, r + dr];
  };
  const toCube = (c, r) => {
    const x = c, z = r - (c - (Math.abs(c) % 2)) / 2;
    return [x, -x - z, z];
  };
  const dist = (a, b) => {
    const [x1, y1, z1] = toCube(a[0], a[1]), [x2, y2, z2] = toCube(b[0], b[1]);
    return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2));
  };
  const terrain = (c, r) => MAPDATA.hex[key(c, r)] || null; // S 海, P 一部が陸地, L 全部が陸地, T 地図の外の飛行路, B 地図の外の基地
  const onMap = (c, r) => { const t = terrain(c, r); return t === "S" || t === "P" || t === "L"; };
  const edgeFlag = (c, r, dir) => {
    const e = MAPDATA.edge[key(c, r) + "," + (dir - 1)];
    if (e) return e;
    const [c2, r2] = step(c, r, dir);
    return MAPDATA.edge[key(c2, r2) + "," + ((dir + 2) % 6)] || "";
  };
  // 艦が入れるか（12.5）
  const shipCanEnter = (c, r, dir) => {
    const [c2, r2] = step(c, r, dir);
    const t = terrain(c2, r2);
    if (t !== "S" && t !== "P") return false;
    return !edgeFlag(c, r, dir).includes("r");
  };
  // 飛行機が入れるか。低高度は山の辺を越えられない（14.15.5）
  const airCanEnter = (c, r, dir, alt, extra) => {
    const [c2, r2] = step(c, r, dir);
    const t = terrain(c2, r2);
    if (!t) return false;
    if (t === "T" || t === "B") { if (!extra || !extra(c2, r2)) return false; }
    if (alt === "low" && edgeFlag(c, r, dir).includes("m")) return false;
    return true;
  };
  // セクター（I〜VIII）。折り目は x=1042, 2000, 3012 と y=1458
  const FOLD_X = [1042, 2000, 3012], FOLD_Y = 1458;
  const sector = (c, r) => {
    const [x, y] = center(c, r);
    const col = x < FOLD_X[0] ? 0 : x < FOLD_X[1] ? 1 : x < FOLD_X[2] ? 2 : 3;
    return (y < FOLD_Y ? 0 : 4) + col + 1; // 1..8
  };
  const straddle = (c, r) => {
    const [x, y] = center(c, r);
    return FOLD_X.some((f) => Math.abs(x - f) < 24) || Math.abs(y - FOLD_Y) < 28;
  };
  const SECTOR_HEX = { 1: [9, 11], 2: [29, 11], 3: [49, 11], 4: [69, 11], 5: [9, 32], 6: [29, 32], 7: [49, 32], 8: [69, 32] };
  const SECTOR_NAME = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
  // 最短の道（BFS）。canStep(c, r, dir) が true の辺だけを通る
  function path(from, to, canStep, limit = 200) {
    const k0 = key(from[0], from[1]), kt = key(to[0], to[1]);
    if (k0 === kt) return [];
    const prev = new Map([[k0, null]]);
    let frontier = [from], depth = 0;
    while (frontier.length && depth < limit) {
      const next = [];
      for (const [c, r] of frontier) {
        // 目的地に近い方向から調べると、まっすぐな道になる
        const dirs = [1, 2, 3, 4, 5, 6].sort((a, b) => dist(step(c, r, a), to) - dist(step(c, r, b), to));
        for (const d of dirs) {
          if (!canStep(c, r, d)) continue;
          const n = step(c, r, d), kn = key(n[0], n[1]);
          if (prev.has(kn)) continue;
          prev.set(kn, [c, r, d]);
          if (kn === kt) {
            const out = [];
            let cur = kn;
            while (prev.get(cur)) { const [pc, pr, pd] = prev.get(cur); out.unshift(pd); cur = key(pc, pr); }
            return out;
          }
          next.push(n);
        }
      }
      frontier = next; depth++;
    }
    return null;
  }
  const colName = (c) => {
    if (c < 0) return "-" + (-c);
    let n = c, s = "";
    if (n < 26) return String.fromCharCode(65 + n);
    return String.fromCharCode(65 + (n % 26)).repeat(Math.floor(n / 26) + 1);
  };
  const label = (c, r) => colName(c) + (r + 1);
  const DIR_JA = ["", "北", "北東", "南東", "南", "南西", "北西"];
  // おおよその方角（8方位）と距離
  function bearing(from, to) {
    const [x1, y1] = center(...from), [x2, y2] = center(...to);
    const ang = (Math.atan2(x2 - x1, -(y2 - y1)) * 180) / Math.PI;
    const names = ["北", "北北東", "北東", "東北東", "東", "東南東", "南東", "南南東", "南", "南南西", "南西", "西南西", "西", "西北西", "北西", "北北西"];
    return names[Math.round(((ang + 360) % 360) / 22.5) % 16];
  }
  // 地名（位置の説明に使う）
  const PLACES = [
    ["ンデニ島", 73, 26], ["ティナクラ島", 70, 24], ["ヴァニコロ島", 77, 30], ["ウトゥパ島", 75, 28], ["トレス諸島", 76, 37],
    ["エスピリトゥサント", 78, 42], ["スチュワート諸島", 62, 18], ["ガダルカナル島（ヘンダーソン）", 52, 22], ["フロリダ島（ツラギ）", 53, 21],
    ["マライタ島", 56, 20], ["サンクリストバル島", 57, 25], ["レンネル島", 51, 29], ["ベローナ島", 49, 28], ["サンタイサベル島", 48, 17],
    ["ニュージョージア島", 43, 18], ["ショートランド", 37, 13], ["ブイン", 36, 13], ["ブカ島", 32, 7], ["ラバウル", 23, 3],
    ["オントンジャワ環礁", 52, 7], ["ヌクマヌ諸島", 51, 3], ["チョイセル島", 41, 14], ["ラッセル諸島", 49, 21],
  ];
  function where(c, r) {
    let best = null, bd = 1e9;
    for (const [n, pc, pr] of PLACES) { const d = dist([c, r], [pc, pr]); if (d < bd) { bd = d; best = [n, pc, pr]; } }
    if (bd === 0) return best[0];
    return `${best[0]}の${bearing([best[1], best[2]], [c, r])} ${bd}ヘクス`;
  }
  // 地図の点（もとの大きさの座標）にいちばん近いヘクス
  const fromXY = (x, y) => {
    const c0 = Math.round((x - X0) / DX);
    let best = null, bd = 1e12;
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      const r0 = Math.round((y - Y0 - (c % 2 ? DY / 2 : 0)) / DY);
      for (let r = r0 - 1; r <= r0 + 1; r++) { const [hx, hy] = center(c, r); const d = (hx - x) ** 2 + (hy - y) ** 2; if (d < bd) { bd = d; best = [c, r]; } }
    }
    return best;
  };
  return { fromXY, X0, Y0, DX, DY, key, parse, center, step, dist, terrain, onMap, edgeFlag, shipCanEnter, airCanEnter, sector, straddle, SECTOR_HEX, SECTOR_NAME, path, label, DIR_JA, bearing, where, PLACES };
})();
if (typeof module !== "undefined") module.exports = GEO;
