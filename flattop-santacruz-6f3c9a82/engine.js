// Flat Top のルールの処理。ゲームの状態 S と、ターンの手順。
// プレイヤーへの質問は io を通す（io.orders, io.choose, io.report）。AI は ai.js。
"use strict";
const ENGINE = (() => {
  const G = typeof GEO !== "undefined" ? GEO : require("./geo.js");
  let S = null;

  // ---------- 乱数（保存できるように種を持つ） ----------
  function rnd() {
    let t = (S.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const die = () => 1 + Math.floor(rnd() * 6);

  // ---------- 時刻 ----------
  const hourOf = (t) => (t % 24) + 1; // 1〜24
  const dayOf = (t) => SCENARIO.startDay + Math.floor(t / 24);
  const isNight = (t = S.turn) => { const h = hourOf(t); return h <= 5 || h >= 19; };
  const timeText = (t = S.turn) => `10月${dayOf(t)}日 ${String(hourOf(t)).padStart(2, "0")}00`;
  const other = (side) => (side === "allies" ? "japan" : "allies");
  const SIDE_JA = { allies: "連合軍", japan: "日本軍" };

  // ---------- 記録 ----------
  function log(text, side = null, kind = "info", extra) { S.log.push(Object.assign({ t: S.turn, text, side, kind }, fogHide ? { hidden: true } : {}, curAt && (kind === "combat" || kind === "sink") ? { at: curAt } : {}, extra || {})); }
  let curAt = null; // いま戦っている場所（小説の場面で地図をそこへ寄せるため）
  // 戦場の霧（オプション）。プレイヤーの攻撃隊は目標を自分で選び、戦果の報告はぶれる。本当の結果は記録に隠して残す
  let fogHide = false;
  const fogOn = () => !!(S.options && S.options.fog);
  function fr() { let t = (S.fogSeed = (S.fogSeed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const pickW = (list) => { const x = fr(); let acc = 0; for (const [v, w] of list) { acc += w; if (x < acc) return v; } return list[list.length - 1][0]; };
  // 搭乗員が見たと思った艦の種類（ぶれる）
  function claimedType(s) {
    S.fogType = S.fogType || {};
    const k = s.id + "|" + S.turn;
    if (S.fogType[k]) return S.fogType[k];
    const t = s.type;
    const v = t === "DD" || t === "PG" ? pickW([["駆逐艦", 0.6], ["巡洋艦", 0.25], ["戦艦", 0.15]])
      : t === "CL" ? pickW([["巡洋艦", 0.5], ["戦艦", 0.3], ["駆逐艦", 0.2]])
      : t === "CA" || t === "CAV" ? pickW([["巡洋艦", 0.6], ["戦艦", 0.4]])
      : t === "BB" ? pickW([["戦艦", 0.8], ["空母", 0.2]])
      : t === "CVL" ? pickW([["空母", 0.6], ["巡洋艦", 0.4]])
      : pickW([["空母", 0.9], ["戦艦", 0.1]]);
    return (S.fogType[k] = v);
  }
  // 攻撃隊の報告（命中の数も、沈んだかどうかもぶれる）
  function claimedResult(h, sunk) {
    const c = h > 0 ? Math.max(1, Math.round(h * (0.5 + fr() * 1.5))) : fr() < 0.3 ? 1 : 0;
    let how;
    if (sunk) how = fr() < 0.7 ? "撃沈" : "大破、炎上";
    else if (c >= 3 && fr() < 0.3) how = "撃沈確実";
    else if (c > 0) how = fr() < 0.5 ? "炎上を見た" : "命中を見た";
    else how = "命中なし";
    return { c, how };
  }

  // ---------- 新しいゲーム ----------
  function newGame(seed = Date.now() % 2147483647, options) {
    S = { seed, turn: 0, wind: {}, clouds: [], ships: {}, tfs: {}, bases: {}, afs: {}, nextAf: { allies: 1, japan: 1 },
      seen: { allies: {}, japan: {} }, memory: { allies: {}, japan: {} }, vp: { allies: 0, japan: 0 },
      lostToday: { allies: {}, japan: {}, sunkCarrier: { allies: {}, japan: {} } }, log: [], over: false, result: null,
      initiative: null, prevInitiative: null, a2aPairs: {}, surfaceDone: {}, baseAttacked: {}, reports: [], options: Object.assign({}, options || {}), fogSeed: (seed * 7 + 13) | 0 };
    for (const side of ["allies", "japan"]) {
      for (const [id, name, type, gun, aaf, mf, df, ammo, torp] of SCENARIO.ships[side]) {
        S.ships[id] = mkShip(id, name, type, side, gun, aaf, mf, df, ammo, torp);
      }
    }
    let ddn = { allies: 0, japan: 0 }, pgn = { allies: 0, japan: 0 };
    for (const t of SCENARIO.tfs) {
      const tf = { id: t.id, side: t.side, name: t.name, player: !!t.player, c: t.at[0], r: t.at[1], ships: [], plan: [], moved: 0 };
      for (const s of t.ships) {
        const m = s.match(/^(DD|PG)×(\d+)$/);
        if (m) {
          for (let i = 0; i < +m[2]; i++) {
            const kind = m[1];
            const n = kind === "DD" ? ++ddn[t.side] : ++pgn[t.side];
            const id = `${t.side}-${kind}${n}`;
            const v = kind === "DD" ? SCENARIO.dd : SCENARIO.pg;
            const nm = ((kind === "DD" ? SCENARIO.ddNames : SCENARIO.pgNames) || {})[t.side] || [];
            S.ships[id] = mkShip(id, `${kind === "DD" ? "駆逐艦" : "哨戒艇"}${nm[n - 1] || n}`, kind, t.side, v.gun, v.aaf, v.mf, v.df, 0, v.torp || 0);
            tf.ships.push(id);
          }
        } else tf.ships.push(s);
      }
      for (const id of tf.ships) S.ships[id].tf = tf.id;
      S.tfs[tf.id] = tf;
    }
    for (const [id, a] of Object.entries(SCENARIO.shipAir)) {
      const sh = S.ships[id];
      sh.air = { mc: a.mc, lf0: a.lf.slice(), lf: a.lf.slice(), rdy: a.rdy, ph: a.ph, jl: {}, rd: {}, ready: [], used: newLfUse(), rdyUsed: 0 };
      for (const [type, n] of Object.entries(SCENARIO.shipPlanes[id] || {})) sh.air.rd[type] = n;
    }
    for (const b of SCENARIO.bases) {
      S.bases[b.id] = { id: b.id, side: b.side, name: b.name, c: b.at[0], r: b.at[1], off: !!b.off, mc: b.mc, lf0: b.lf.slice(), rdy: b.rdy, ph: b.ph,
        aaf0: b.aaf, sf0: b.sf, radar: !!b.radar, key: !!b.key, repair: b.repair || 1, hits: 0,
        air: { jl: {}, rd: Object.assign({}, b.planes), ready: [], used: newLfUse(), rdyUsed: 0, rdy: b.rdy } };
    }
    S.track = {}; S.marks = []; S.searched = []; S.supportOrders = {};
    for (const tf of Object.values(S.tfs)) if (tf.side === "allies") S.track[tf.id] = [[tf.c, tf.r, 0]];
    setupWeather();
    log(`${SCENARIO.title}。${timeText()} から ${SCENARIO.turns} ターン。`, null, "phase");
    return S;
  }
  function mkShip(id, name, type, side, gun, aaf, mf, df, ammo, torp) {
    return { id, name, type, side, gun0: gun, aaf0: aaf, mf0: mf, df, hits: 0, ammo, torp, torpUsed: false, ddFired: false, sunk: false, tf: null, vpGiven: 0 };
  }
  const newLfUse = () => ({ min: 0, std: 0, max: 0 });

  // ---------- 艦・基地の値（損害を入れる） ----------
  const shipGun = (s) => Math.max(0, s.gun0 - s.hits);
  const shipAaf = (s) => Math.max(0, s.aaf0 - s.hits);
  const crippled = (s) => s.df >= 3 && s.hits >= s.df - 1;
  function shipMf(s) {
    if (crippled(s)) return 0;
    if (s.hits * 2 >= s.df) {
      if (s.mf0 >= 2) return Math.floor(s.mf0 / 2);
      return S.turn % 2 === (s.slowParity || 0) ? 1 : 0;
    }
    return s.mf0;
  }
  function shipLf(s) {
    if (!s.air) return [0, 0];
    const per = s.type === "CV" ? [3, 1] : s.type === "CVL" ? [2, 1] : [1, 1];
    return [Math.max(0, s.air.lf0[0] - per[0] * s.hits), Math.max(0, s.air.lf0[1] - per[1] * s.hits)];
  }
  function baseLf(b) {
    const per = b.ph === "SP" ? [1, 1] : [2, 1];
    return [b.lf0[0] - per[0] * b.hits, b.lf0[1] - per[1] * b.hits];
  }
  const baseAaf = (b) => b.aaf0 - b.hits;
  const baseSf = (b) => (b.sf0 ? b.sf0 - b.hits : 0);
  const liveShips = (tf) => tf.ships.map((id) => S.ships[id]).filter((s) => !s.sunk);
  function tfMf(tf) {
    const ships = liveShips(tf);
    if (!ships.length) return 0;
    if (inStorm(tf.c, tf.r)) return 0; // 6.6
    return Math.min(...ships.map(shipMf));
  }
  const tfAlive = (tf) => liveShips(tf).length > 0;
  const carriersOf = (tf) => liveShips(tf).filter((s) => s.air);
  // 飛行機を積む艦・基地（ユニット）
  function unit(id) { return S.ships[id] || S.bases[id]; }
  function unitHex(u) { if (u.air && S.ships[u.id]) { const tf = S.tfs[u.tf]; return [tf.c, tf.r]; } return [u.c, u.r]; }
  function unitName(u) { return u.name; }
  function unitLf(u) { return S.ships[u.id] ? shipLf(u) : baseLf(u); }
  function unitCanHandle(u, type) {
    const ph = PLANES[type].ph;
    if (S.ships[u.id]) {
      if (u.air.ph === "CV") return ph.includes("carrier");
      return ph.includes("light");
    }
    const tags = u.ph.split(",");
    if (tags.includes("LP") && (ph.includes("carrier") || ph.includes("land"))) return true;
    if (tags.includes("SP") && (ph.includes("light") || ph.includes("heavy"))) return true;
    return false;
  }
  function unitPlanes(u) {
    let n = 0;
    for (const v of Object.values(u.air.jl)) n += v;
    for (const v of Object.values(u.air.rd)) n += v;
    for (const g of u.air.ready) n += g.n;
    return n;
  }
  function unitMc(u) { return u.air.mc !== undefined ? u.air.mc : u.mc; }

  // ---------- 天候（6章） ----------
  function setupWeather() {
    for (let s = 1; s <= 8; s++) S.wind[s] = 3; // 地図の矢印は南東（方向3）へ吹く
    S.clouds = [];
    for (let s = 1; s <= 8; s++) for (let i = 0; i < 4; i++) S.clouds.push(scatterCloud(s));
  }
  function scatterCloud(sector) {
    let [c, r] = G.SECTOR_HEX[sector];
    const d = die();
    for (let i = 0; i < d; i++) [c, r] = G.step(c, r, d);
    return [c, r];
  }
  let cloudCache = null, cloudKey = "";
  function cloudCount(c, r) {
    const ck = S.clouds.map((x) => x[0] + "," + x[1]).join(";");
    if (ck !== cloudKey) { cloudKey = ck; cloudCache = new Map(); for (const cl of S.clouds) for (let dc = -3; dc <= 3; dc++) for (let dr = -3; dr <= 3; dr++) { const h = [cl[0] + dc, cl[1] + dr]; if (G.dist(cl, h) <= 2) { const k = h[0] + "," + h[1]; cloudCache.set(k, (cloudCache.get(k) || 0) + 1); } } }
    return cloudCache.get(c + "," + r) || 0;
  }
  const inCloud = (c, r) => cloudCount(c, r) >= 1;
  const inStorm = (c, r) => cloudCount(c, r) >= 2;
  function weatherPhase() {
    if (S.turn === 0) return;
    const h = hourOf(S.turn);
    if (h % 6 === 0) {
      for (let s = 1; s <= 8; s++) {
        const d = die();
        if (d === 5) S.wind[s] = ((S.wind[s] + 4) % 6) + 1;
        if (d === 6) S.wind[s] = (S.wind[s] % 6) + 1;
      }
    }
    if (S.turn % 2 === 1) { // 偶数ターン（第1ターンを1と数える）に雲が動く
      S.clouds = S.clouds.map(([c, r]) => {
        const sec = G.sector(c, r);
        const [c2, r2] = G.step(c, r, S.wind[sec]);
        if (!G.onMap(c2, r2) || G.straddle(c2, r2)) {
          const d = die();
          let to = sec;
          if (d >= 2 && d <= 5) { const sec2 = G.onMap(c2, r2) ? G.sector(...G.step(c2, r2, S.wind[sec])) : sec; to = G.onMap(c2, r2) ? sec2 : sec; }
          if (d === 6) to = 1;
          return scatterCloud(to);
        }
        return [c2, r2];
      });
    }
    // 嵐の中の AF は外へ出る（6.6）
    for (const af of Object.values(S.afs)) {
      if (af.onMap && inStorm(af.c, af.r)) {
        for (let dir = 1; dir <= 6; dir++) { const n = G.step(af.c, af.r, dir); if (G.terrain(...n) && !inStorm(...n)) { af.c = n[0]; af.r = n[1]; break; } }
      }
    }
  }

  // ---------- 発見（7章） ----------
  const CAT = (s) => (s.type === "CV" || s.type === "CVL" ? "空母" : s.type === "DD" || s.type === "PG" ? "小型艦" : "大型艦");
  function elsArmed(af) { return af.els.filter((e) => e.load && e.n > 0); }
  function afFactors(af) { return af.els.reduce((t, e) => t + e.n, 0); }
  function afAlive(af) { return afFactors(af) > 0; }
  // 見る側（observer）が対象（target）を発見できる状況番号
  function obsCond(obs, tgt) {
    const night = isNight();
    const tab = OBS[night ? "night" : "day"];
    const th = [tgt.c, tgt.r];
    if (inStorm(...th)) return 0;
    const d = G.dist([obs.c, obs.r], th);
    if (d > 3) return 0;
    const wx = inCloud(...th) ? 1 : 0;
    let cond = 0;
    const tgtIsAf = tgt.kind === "AF";
    if (obs.kind === "TF" || obs.kind === "BASE") {
      if (obs.stormStart) return 0;
      cond = tab[tgtIsAf ? "TF>AF" : "TF>TF"][wx][d] || 0;
      if (tgtIsAf && obs.radar && tgt.alt === "high") cond = Math.max(cond, tab["RADAR>HAF"][wx][d] || 0);
    } else if (obs.kind === "AF") {
      if (!obs.canSearch) return 0;
      if (tgtIsAf) cond = tab["AF>AF"][wx][d] || 0;
      else cond = tab[obs.alt === "high" ? "HAF>TF" : "LAF>TF"][wx][d] || 0;
    }
    return cond;
  }
  // 発見できる駒（observer）と、発見される駒（target）の一覧
  function observers(side) {
    const out = [];
    for (const tf of Object.values(S.tfs)) if (tf.side === side && tfAlive(tf)) out.push({ kind: "TF", id: tf.id, c: tf.c, r: tf.r, radar: side === "allies", stormStart: tf.stormStart, name: tf.name });
    for (const b of Object.values(S.bases)) if (b.side === side && !b.off) out.push({ kind: "BASE", id: b.id, c: b.c, r: b.r, radar: b.radar, name: b.name });
    for (const af of Object.values(S.afs)) if (af.side === side && af.onMap && afAlive(af)) out.push({ kind: "AF", id: af.id, c: af.c, r: af.r, alt: af.alt, canSearch: af.canSearch, name: afName(af) });
    return out;
  }
  function targets(side) {
    const out = [];
    for (const tf of Object.values(S.tfs)) if (tf.side === side && tfAlive(tf) && G.onMap(tf.c, tf.r)) out.push({ kind: "TF", id: tf.id, c: tf.c, r: tf.r });
    for (const af of Object.values(S.afs)) if (af.side === side && af.onMap && afAlive(af) && G.onMap(af.c, af.r)) out.push({ kind: "AF", id: af.id, c: af.c, r: af.r, alt: af.alt });
    return out;
  }
  // 沿岸監視員（7.9.1, 7.9.2）。昼だけ
  function cwCond(cw, tgt) {
    if (isNight()) return 0;
    const isl = MAPDATA.isl[cw[0]] || [];
    if (!isl.length) return 0;
    const k = G.key(tgt.c, tgt.r);
    const ter = G.terrain(tgt.c, tgt.r);
    const sameIsland = (hk) => (MAPDATA.isl[hk] || []).some((i) => isl.includes(i));
    const cloud = inCloud(tgt.c, tgt.r);
    if (inStorm(tgt.c, tgt.r)) return 0;
    const nearCoast = () => { for (let d = 1; d <= 6; d++) { const n = G.step(tgt.c, tgt.r, d); if (G.terrain(...n) === "P" && sameIsland(G.key(...n))) return true; } return false; };
    if (tgt.kind === "AF") {
      const enemyBase = Object.values(S.bases).find((b) => b.c === tgt.c && b.r === tgt.r && b.side !== cw[1]);
      if (enemyBase) return 0;
      if (ter === "L" && sameIsland(k)) return cloud ? 1 : 3;
      if (ter === "P" && sameIsland(k)) return cloud ? 1 : 2;
      if (ter === "S" && !cloud && nearCoast()) return 1;
      return 0;
    }
    if (ter === "P" && sameIsland(k)) return 2;
    if (ter === "S" && nearCoast()) return 1;
    return 0;
  }
  // すべての発見を計算し直す（駒が動くたびに呼ぶ）
  function scan(reason) {
    for (const side of ["allies", "japan"]) {
      const enemy = other(side);
      const obs = observers(side);
      const cws = MAPDATA.cw.filter((cw) => cw[1] === side);
      for (const tgt of targets(enemy)) {
        let best = 0, by = null;
        for (const o of obs) { const c = obsCond(o, tgt); if (c > best) { best = c; by = o; } }
        for (const cw of cws) {
          const [cc, cr] = G.parse(cw[0]);
          if (G.dist([cc, cr], [tgt.c, tgt.r]) > 8) continue;
          const c = cwCond(cw, tgt);
          if (c > best) { best = c; by = { kind: "CW", name: "沿岸監視員", c: cc, r: cr }; }
        }
        // 触接している AF はいつも見ている
        if (tgt.kind === "TF") for (const af of Object.values(S.afs)) if (af.side === side && af.shadowing === tgt.id && af.c === tgt.c && af.r === tgt.r && afAlive(af)) { const c = obsCond({ kind: "AF", c: af.c, r: af.r, alt: af.alt, canSearch: true }, tgt); if (c > best) { best = c; by = { kind: "AF", name: afName(af) }; } }
        const prev = S.seen[side][tgt.id];
        if (best > 0) {
          const k = G.key(tgt.c, tgt.r);
          if (!prev || prev.cond < best || prev.hex !== k) {
            S.seen[side][tgt.id] = { cond: Math.max(best, prev && prev.hex === k ? prev.cond : 0), hex: k, turn: S.turn, by: by && by.name, kind: tgt.kind };
            remember(side, tgt, S.seen[side][tgt.id], by);
          }
        }
      }
    }
  }
  // 見たことの記録（プレイヤーの画面と AI が使う）。状況番号で分かることだけを残す
  // 見つけた敵に番号をつける（同じ敵はずっと同じ番号）
  // 見つけた敵の呼び名（敵艦隊1、敵編隊1 …）。前のセーブの数字はそのまま使う
  function refNo(side, id, kind) {
    S.refNo = S.refNo || { allies: {}, japan: {} };
    S.refKindCount = S.refKindCount || { allies: { TF: 0, AF: 0 }, japan: { TF: 0, AF: 0 } };
    if (!S.refNo[side][id]) { const k = kind === "TF" ? "TF" : "AF"; S.refNo[side][id] = (k === "TF" ? "敵艦隊" : "敵編隊") + ++S.refKindCount[side][k]; }
    return S.refNo[side][id];
  }
  // 艦や基地が敵の編隊を見つけたとき、印を出す場所。ルールにはないが、編隊がこのターンに通った道から、
  // 見つけた側から2ヘクスの所を逆に求め、そこで見えたことにする（艦隊の真上に重ならないように）
  function sightPoint(tgt, by) {
    if (tgt.kind !== "AF" || !by || by.kind === "AF" || by.c === undefined) return [tgt.c, tgt.r];
    const af = S.afs[tgt.id];
    const path = (af && af.path) || [];
    const o = [by.c, by.r];
    const at2 = path.find((p) => G.dist(p, o) === 2);
    if (at2) return at2;
    // 道に2ヘクスの所がないときは、来た方（道の始め、なければ母艦・基地）へ向けて、見つけた側から2ヘクス離す
    const from = path.find((p) => G.dist(p, o) > 0) || (af && unit(af.home) ? unitHex(unit(af.home)) : null) || [o[0], o[1] - 2];
    let best = null, bd = 1e9;
    for (let d1 = 1; d1 <= 6; d1++) for (let d2 = 1; d2 <= 6; d2++) {
      const p = G.step(...G.step(o[0], o[1], d1), d2);
      if (G.dist(p, o) !== 2) continue;
      const dd = G.dist(p, from);
      if (dd < bd) { bd = dd; best = p; }
    }
    return best || [tgt.c, tgt.r];
  }
  function remember(side, tgt, seen, by) {
    const info = describeUnit(side, tgt.kind === "TF" ? S.tfs[tgt.id] : S.afs[tgt.id], tgt.kind, seen.cond);
    const m = S.memory[side];
    const prev = m[tgt.id];
    m[tgt.id] = { id: tgt.id, kind: tgt.kind, c: tgt.c, r: tgt.r, cond: seen.cond, turn: S.turn, by: seen.by, info };
    const no = refNo(side, tgt.id, tgt.kind);
    const noLabel = typeof no === "number" ? `【${no}】` : no;
    const [pc, pr] = sightPoint(tgt, by);
    if (side === "allies") {
      // いちばん詳しく分かった中身は残す（あとの「艦が見える」だけの報告で消さない）
      if (tgt.kind === "TF") {
        S.best = S.best || {};
        const b = S.best[tgt.id];
        if (!b || seen.cond > b.cond || (seen.cond === b.cond && seen.cond >= 2)) S.best[tgt.id] = { cond: seen.cond, text: info.text, turn: S.turn };
      }
      // 索敵機が見つけたもの
      if (by && by.els && S.searchMeta && S.searchMeta[by.id]) { const f = S.searchMeta[by.id].finds; if (!f.includes(noLabel)) f.push(noLabel); }
      S.marks = S.marks || [];
      const last = S.marks.filter((k) => k.id === tgt.id).pop();
      if (last && last.turn === S.turn) Object.assign(last, tgt.kind === "AF" ? { cond: Math.max(last.cond, seen.cond), text: info.text, bombers: !!(last.bombers || info.bombers) } : { c: tgt.c, r: tgt.r, cond: Math.max(last.cond, seen.cond), text: info.text, carriers: !!info.carriers });
      else S.marks.push({ no, id: tgt.id, kind: tgt.kind, c: pc, r: pr, turn: S.turn, cond: seen.cond, text: info.text, carriers: !!info.carriers, bombers: !!info.bombers, erased: false });
    }
    if (!prev || prev.turn !== S.turn || prev.cond < seen.cond) {
      if (tgt.kind === "TF" || !prev || prev.turn < S.turn - 1) log(`${noLabel} 発見（状況${seen.cond}）：${seen.by || "味方"} が ${G.where(pc, pr)} に ${tgt.kind === "TF" ? "艦隊" : "編隊"}。${info.text}`, side, "sight", { ref: tgt.id, refLabel: noLabel });
    }
  }
  // 状況番号ごとに知らされること（7.12）。相手の AI は状況2で数を ±50% 偽る
  function describeUnit(viewer, u, kind, cond) {
    if (kind === "TF") {
      const ships = liveShips(u);
      if (cond === 1) return { text: "艦が見える", n: null };
      const cats = { 空母: 0, 大型艦: 0, 小型艦: 0 };
      for (const s of ships) cats[CAT(s)]++;
      if (cond === 2) {
        const fake = (n) => Math.max(1, Math.round(n * (0.5 + rnd())));
        const kinds = Object.entries(cats).filter(([, n]) => n > 0).map(([k]) => k).join("・");
        const n = fake(ships.length);
        return { text: `艦隊。${kinds}がいる。合計およそ ${n} 隻`, n, carriers: cats.空母 > 0 };
      }
      return { text: `空母 ${cats.空母}、大型艦 ${cats.大型艦}、小型艦 ${cats.小型艦}（${ships.length} 隻）`, n: ships.length, carriers: cats.空母, cats };
    }
    const n = afFactors(u);
    if (cond === 1) return { text: u.alt === "high" ? "飛行機が見える（高高度）" : "飛行機が見える", n: null };
    const armed = u.els.filter((e) => e.load && !e.spent).reduce((t, e) => t + e.n, 0);
    if (cond === 2) {
      const fake = (k) => Math.max(1, Math.round(k * (0.5 + rnd())));
      return { text: `編隊。${armed ? "爆撃機" : ""}${armed && n - armed ? "と" : ""}${n - armed ? "迎撃機" : ""}、合計およそ ${fake(n)}`, n, bombers: armed > 0 };
    }
    return { text: `爆撃機 ${armed}、迎撃機 ${n - armed}、${u.alt === "high" ? "高高度" : "低高度"}`, n, bombers: armed > 0 };
  }
  // 発見の記録を新しいターン用に消す（7.7）
  function clearSeen() { S.seen = { allies: {}, japan: {} }; }
  const isSeenBy = (side, id) => !!S.seen[side][id];

  // ---------- 航空作戦フェイズ（8章） ----------
  // 準備（8.6, 8.10）。moves: {rdToReady:[{type,n,load}], jlToRd:{type:n}, readyToRd:[{idx,n}]}
  function doReadying(u, moves) {
    const a = u.air;
    let left = a.rdy - a.rdyUsed;
    const msgs = [];
    for (const m of moves.rdToReady || []) {
      const n = Math.min(m.n, a.rd[m.type] || 0, left);
      if (n <= 0) continue;
      if (m.load && !canLoad(m.type, m.load)) continue;
      a.rd[m.type] -= n; left -= n;
      addReady(a, m.type, n, m.load || null);
      msgs.push(`${PLANES[m.type].ja} ${n} を発進準備完了へ${m.load ? `（${LOAD_JA[m.load]}）` : ""}`);
    }
    // AF を組むのはこのあと（formAf）
    for (const [type, n0] of Object.entries(moves.jlToRd || {})) {
      const n = Math.min(n0, a.jl[type] || 0, left);
      if (n <= 0) continue;
      a.jl[type] -= n; a.rd[type] = (a.rd[type] || 0) + n; left -= n;
      msgs.push(`${PLANES[type].ja} ${n} を準備中へ`);
    }
    for (const m of moves.readyToRd || []) {
      const g = a.ready.find((x) => x.type === m.type && (x.load || null) === (m.load || null));
      if (!g) continue;
      const n = Math.min(m.n, g.n, left);
      if (n <= 0) continue;
      g.n -= n; a.rd[m.type] = (a.rd[m.type] || 0) + n; left -= n;
      msgs.push(`${PLANES[m.type].ja} ${n} を準備中へ戻す`);
    }
    a.ready = a.ready.filter((g) => g.n > 0);
    a.rdyUsed = a.rdy - left;
    for (const k of Object.keys(a.jl)) if (!a.jl[k]) delete a.jl[k];
    for (const k of Object.keys(a.rd)) if (!a.rd[k]) delete a.rd[k];
    return msgs;
  }
  function addReady(a, type, n, load) {
    const g = a.ready.find((x) => x.type === type && (x.load || null) === load);
    if (g) g.n += n; else a.ready.push({ type, n, load });
  }
  // AF を組む（8.10.2）。els: [{type, n, load}]。mission: {kind, target}
  function formAf(side, homeId, els, mission, alt) {
    const u = unit(homeId);
    const take = [];
    for (const e of els) {
      const g = u.air.ready.find((x) => x.type === e.type && (x.load || null) === (e.load || null));
      const n = Math.min(e.n, g ? g.n : 0);
      if (n <= 0) continue;
      g.n -= n;
      take.push({ type: e.type, n, load: e.load || null, spent: false });
    }
    u.air.ready = u.air.ready.filter((g) => g.n > 0);
    if (!take.length) return null;
    const id = `${side === "allies" ? "A" : "J"}${S.nextAf[side]++}`;
    const [c, r] = unitHex(u);
    const af = { id, side, home: homeId, c, r, alt: alt || "low", els: take, mission: mission || { kind: "cap" }, formed: true, onMap: false, launched: null, canSearch: false, moved: false, shadowing: null };
    S.afs[id] = af;
    return af;
  }
  // AF を解く（まだ発進していないもの）
  function unformAf(id) {
    const af = S.afs[id];
    if (!af || !af.formed) return;
    const u = unit(af.home);
    for (const e of af.els) addReady(u.air, e.type, e.n, e.load);
    delete S.afs[id];
  }
  function afName(af) {
    const types = af.els.filter((e) => e.n > 0).map((e) => `${PLANES[e.type].ab || PLANES[e.type].ja}${e.n}`).join("・");
    return `${af.side === "allies" ? "" : ""}編隊${af.id}（${types}）`;
  }
  // LF の段（14.8）。返り値 "min" | "std" | "max" | null（発着できない）
  function lfTier(u, n) {
    const [std, min] = unitLf(u);
    const used = u.air.used;
    const total = used.min + used.std + used.max;
    if (std <= 0 && min <= 0) return null;
    if (std === Infinity) return "min";
    if (used.min + n <= min) return "min";
    if (used.min + used.std + n <= std && used.std + n <= std) return "std";
    if (total + n <= 2 * std) return "max";
    return null;
  }
  const tierMove = (mf, tier) => (tier === "min" ? mf : tier === "std" ? Math.ceil(mf / 2) : 0);

  // ---------- AF の移動（14章） ----------
  function afMf(af) { return Math.min(...af.els.filter((e) => e.n > 0).map((e) => PLANES[e.type].mf)); }
  function afLandBy(af) { return Math.min(...af.els.filter((e) => e.n > 0).map((e) => e.landBy)); }
  const airStep = (alt) => (c, r, d) => {
    const n = G.step(c, r, d);
    if (inStorm(...n)) return false; // 6.6
    return G.airCanEnter(c, r, d, alt, () => true);
  };
  // AF を1ヘクス動かす。移動中の迎撃（14.13.2）もここで調べる
  async function afStep(af, dir, io) {
    const [c2, r2] = G.step(af.c, af.r, dir);
    af.c = c2; af.r = r2;
    af.path = af.path || [];
    af.path.push([c2, r2]);
    if (af.side === "allies") { af.trail = af.trail || [af.path[0]]; af.trail.push([c2, r2]); }
    scan();
    if (af.side === "allies" && af.canSearch) {
      S.searched = S.searched || []; S.searched.push([c2, r2, S.turn, af.id]);
      S.searchMeta = S.searchMeta || {};
      if (!S.searchMeta[af.id] && af.mission && (af.mission.kind === "search" || af.mission.kind === "route")) { const hu = unit(af.home); S.searchMeta[af.id] = { name: afName(af), from: hu ? hu.name : "", t: S.turn, finds: [] }; }
    }
    await movementIntercept(af, io);
  }
  // 着陸できる艦・基地（そのヘクスで、機種を扱え、LF が残り、搭載数に空きがある）
  function landingSpots(af, c, r) {
    const out = [];
    const n = afFactors(af);
    for (const tf of Object.values(S.tfs)) if (tf.side === af.side && tf.c === c && tf.r === r) for (const s of carriersOf(tf)) out.push(s);
    for (const b of Object.values(S.bases)) if (b.side === af.side && b.c === c && b.r === r) out.push(b);
    return out.filter((u) => af.els.every((e) => e.n === 0 || unitCanHandle(u, e.type)) && unitPlanes(u) + n <= unitMc(u) && lfTier(u, n));
  }
  function land(af, u, tier, keep = false) {
    const n = afFactors(af);
    u.air.used[tier] += n;
    const night = isNight();
    const storm = inStorm(af.c, af.r);
    let lostN = 0;
    for (const e of af.els) {
      if (e.n <= 0) continue;
      let ok = e.n;
      if (night || storm) {
        ok = 0;
        for (let i = 0; i < e.n; i++) {
          let d = die();
          if (night && storm) d -= 1;
          if (e.load && !e.spent) d -= 1;
          const need = S.ships[u.id] ? 5 : 4;
          if (d >= need) ok++;
        }
        if (!night && storm) { /* 嵐での着陸も夜間着陸表 */ }
      }
      lostN += e.n - ok;
      if (e.n - ok > 0) planeLoss(af.side, e.type, e.n - ok, `${afName(af)} の着陸で失われた`);
      u.air.jl[e.type] = (u.air.jl[e.type] || 0) + ok;
    }
    log(`${afName(af)} が ${u.name} に着陸${lostN ? `（夜間着陸で ${lostN} を失う）` : ""}`, af.side, "air");
    if (!keep) delete S.afs[af.id];
  }
  function planeLoss(side, type, n, why, wasted = false) {
    if (n <= 0) return;
    S.lostToday[side][type] = (S.lostToday[side][type] || 0) + n;
    S.vp[other(side)] += n * (wasted ? VP.wasted : VP.plane);
  }
  // 発進（14.2.4）
  function launch(af) {
    const u = unit(af.home);
    const n = afFactors(af);
    const tier = lfTier(u, n);
    if (!tier) return false;
    u.air.used[tier] += n;
    af.formed = false; af.onMap = true; af.launched = S.turn; af.tier = tier;
    const [c, r] = unitHex(u);
    af.c = c; af.r = r;
    for (const e of af.els) e.landBy = S.turn + PLANES[e.type].rf - 1;
    if (af.els.some((e) => e.load) && af.alt === "high") af.alt = "low"; // 14.15.4
    af.moveLeft = tierMove(afMf(af), tier);
    af.path = [[c, r]];
    log(`${u.name} から ${afName(af)} が発進（${{ min: "最小", std: "標準", max: "最大" }[tier]}の発着能力。このターン ${af.moveLeft} ヘクスまで）`, af.side, "air");
    return true;
  }

  // ---------- 戦闘の準備: 移動中の迎撃（14.13.2） ----------
  async function movementIntercept(af, io) {
    const enemy = other(af.side);
    const here = Object.values(S.afs).filter((x) => x.side === enemy && x.onMap && x.c === af.c && x.r === af.r && afAlive(x) && x.alt === af.alt);
    const interceptors = here.filter((x) => x.els.some((e) => e.n > 0 && canIntercept(e.type) && !e.load) && !x.els.some((e) => e.load));
    if (!interceptors.length) return;
    if (!isSeenBy(enemy, af.id)) return;
    const pairKey = `${af.id}|${S.turn}`;
    if (S.a2aPairs[pairKey]) return;
    S.a2aPairs[pairKey] = true;
    const want = enemy === playerSide() ? await askYes(io, `${afName(af)}（敵）が、上空の味方の戦闘機のいるヘクス（${G.where(af.c, af.r)}）に入ってきた。迎撃するか。`) : true;
    if (!want) return;
    const iN = interceptors.reduce((t, x) => t + afFactors(x), 0), eN = afFactors(af);
    let need = iN <= 5 ? (eN <= 5 ? 5 : 4) : eN <= 5 ? 4 : 3;
    const d = die() + (S.a2aLast && S.a2aLast[`${af.id}`] ? 1 : 0);
    if (d < need) { log(`迎撃の試み（ダイス ${d}、${need} 以上が要る）は失敗`, enemy, "combat"); return; }
    log(`移動中の迎撃（ダイス ${d}）が成功`, enemy, "combat");
    await airToAir(enemy, interceptors, [af], af.c, af.r, io);
  }
  async function askYes(io, text) {
    if (!io || !io.choose) return true;
    return await io.choose({ text, options: [{ label: "はい", value: true }, { label: "いいえ", value: false }] });
  }
  const playerSide = () => "allies";

  // ---------- 空対空戦闘（16章） ----------
  // atkSide の迎撃機（interceptors の AF）が、敵の AF（targets）を攻撃する
  async function airToAir(atkSide, interAfs, tgtAfs, c, r, io) {
    const night = isNight(), cloud = inCloud(c, r);
    const mods = (night ? -2 : 0) + (cloud ? -1 : 0);
    // 迎撃機の一覧
    const I = [];
    for (const af of interAfs) for (const e of af.els) if (e.n > 0 && canIntercept(e.type) && !(PLANES[e.type].iLow && af.alt === "high")) I.push({ af, e });
    if (!I.length) return;
    const escorts = [], bombers = [];
    for (const af of tgtAfs) {
      const hasB = af.els.some((e) => e.n > 0 && e.load);
      for (const e of af.els) {
        if (e.n <= 0) continue;
        if (e.load) bombers.push({ af, e });
        else if (canEscort(e.type) || canIntercept(e.type)) (hasB ? escorts : escorts).push({ af, e });
        else bombers.push({ af, e }); // 迎撃も護衛もできない機種は爆撃機と同じ扱い
      }
    }
    const sum = (list) => list.reduce((t, x) => t + x.e.n, 0);
    const spendRf = (list) => { for (const x of list) if (!x.e.rfTurn || x.e.rfTurn !== S.turn) { x.e.landBy -= 1; x.e.rfTurn = S.turn; } };
    const fire = (attackers, defenders, label) => {
      // 機種ごとにダイスを1個。目標は数の多い機種から
      const hits = new Map();
      for (const a of attackers) {
        if (a.e.n <= 0) continue;
        const tgt = defenders.filter((d) => d.e.n > 0).sort((x, y) => (y.e.load ? 0 : 1) - (x.e.load ? 0 : 1) || y.e.n - x.e.n)[0];
        if (!tgt) continue;
        let bht = HIT[a.e.type][0] + mods + (a.e.load && ARMED_FIGHTER.includes(a.e.type) ? -6 : 0);
        const d = die();
        const h = crtHits(bht, a.e.n, d);
        hits.set(tgt, (hits.get(tgt) || 0) + h);
        log(`${label}：${PLANES[a.e.type].ja}${a.e.n}（BHT ${Math.max(1, bht)}、ダイス ${d}）→ ${PLANES[tgt.e.type].ja} に命中 ${h}`, null, "combat");
      }
      return hits;
    };
    const apply = (hits) => {
      for (const [t, h] of hits) {
        const k = Math.min(h, t.e.n);
        t.e.n -= k;
        planeLoss(t.af.side, t.e.type, k, "空対空戦闘");
      }
    };
    // 迎撃機を、護衛機を攻撃する組と爆撃機を攻撃する組に分ける（16.4）
    let vsEscort = I, vsBomber = [];
    if (escorts.length && bombers.length) {
      let split = "half";
      if (atkSide === playerSide() && io && io.choose) {
        split = await io.choose({ text: `迎撃：敵は護衛機 ${sum(escorts)}、爆撃機 ${sum(bombers)}。味方の迎撃機 ${sum(I)}。どう分けるか。`, options: [
          { label: "護衛機に当てる（勝てば爆撃機も追う）", value: "escort" }, { label: "半分ずつ", value: "half" }, { label: "爆撃機だけを狙う", value: "bomber" }] });
      } else split = sum(I) >= 2 * sum(escorts) ? "escort" : "half";
      if (split === "bomber") { vsEscort = []; vsBomber = I; }
      else if (split === "half") { vsEscort = []; vsBomber = []; I.forEach((x, i) => (i % 2 ? vsBomber : vsEscort).push(x)); if (!vsEscort.length) { vsEscort = vsBomber; vsBomber = []; } }
    } else if (!escorts.length) { vsEscort = []; vsBomber = I; }
    spendRf(I); spendRf(escorts);
    log(`空対空戦闘（${G.where(c, r)}、${night ? "夜" : "昼"}${cloud ? "・雲" : ""}）`, null, "combat");
    if (vsEscort.length && escorts.length) {
      const h1 = fire(vsEscort, escorts, "迎撃機→護衛機");
      const h2 = fire(escorts, vsEscort, "護衛機→迎撃機");
      apply(h1); apply(h2);
      const iLeft = sum(vsEscort), eLeft = sum(escorts);
      if (eLeft === 0 || iLeft >= 2 * eLeft) vsBomber = vsBomber.concat(vsEscort); // 16.6.2
      else if (eLeft >= 2 * iLeft) vsBomber = []; // 16.6.3
    }
    if (vsBomber.length && bombers.length) {
      const h1 = fire(vsBomber, bombers, "迎撃機→爆撃機");
      const h2 = fire(bombers.filter((b) => HIT[b.e.type][0] > 0), vsBomber, "爆撃機の機銃→迎撃機");
      apply(h1); apply(h2);
    } else if (!escorts.length && !bombers.length) {
      // 迎撃機どうし（16.7）
    }
    S.a2aLast = S.a2aLast || {};
    for (const af of tgtAfs) S.a2aLast[af.id] = S.turn;
    cleanupAfs();
  }
  function cleanupAfs() {
    for (const af of Object.values(S.afs)) { af.els = af.els.filter((e) => e.n > 0); if (!af.els.length && !af.formed) delete S.afs[af.id]; }
  }

  // ---------- 対空戦闘（17章）と航空攻撃（18章） ----------
  // attacks: [{af, e, n, targetKind: 'ship'|'base', targetId, atk(ATTACKS の要素)}]
  async function airStrike(side, attacks, c, r) {
    curAt = [c, r];
    const night = isNight(), cloud = inCloud(c, r);
    const enemy = other(side);
    // 7.15: 艦の名前が明かされる
    // 対空射撃：AF ごと、目標の TF・基地ごと
    const byAf = new Map();
    for (const a of attacks) { if (!byAf.has(a.af)) byAf.set(a.af, []); byAf.get(a.af).push(a); }
    for (const [af, list] of byAf) {
      // 目標の TF・基地ごとに、その AF に1回
      const groupsByDefender = new Map();
      for (const a of list) {
        const defKey = a.targetKind === "ship" ? S.ships[a.targetId].tf : a.targetId;
        if (!groupsByDefender.has(defKey)) groupsByDefender.set(defKey, []);
        groupsByDefender.get(defKey).push(a);
      }
      for (const [defKey, groups] of groupsByDefender) {
        let aaf = 0;
        if (S.tfs[defKey]) aaf = liveShips(S.tfs[defKey]).reduce((t, s) => t + shipAaf(s), 0);
        else aaf = Math.max(0, baseAaf(S.bases[defKey]));
        // 基地と同じヘクスの TF の対空（17.3.3）は投錨のときだけ。投錨はこのゲームでは使わない
        // 対空値を、機種の組に数の比で分ける（1つの組に2回は撃たない）
        const total = groups.reduce((t, g) => t + g.e.n, 0);
        let left = aaf;
        groups.forEach((g, i) => {
          const share = i === groups.length - 1 ? left : Math.round((aaf * g.e.n) / Math.max(1, total));
          left -= share;
          if (share <= 0 || g.e.n <= 0) return;
          const high = af.alt === "high" && !g.atk.dive; // 急降下は対空のときは低高度（18.3.1）
          const bht = 4 + (high ? -2 : 0) + (night ? -2 : 0) + (cloud ? -1 : 0);
          const d = die();
          const h = Math.min(g.e.n, crtHits(bht, share, d));
          g.e.n -= h;
          planeLoss(side, g.e.type, h, "対空砲火");
          log(`対空砲火（対空値 ${share}、BHT ${Math.max(1, bht)}、ダイス ${d}）→ ${PLANES[g.e.type].ja} ${h} を撃墜`, null, "combat");
        });
      }
    }
    // 攻撃（18章）
    for (const a of attacks) {
      const n = a.e.n;
      a.e.spent = true;
      if (n <= 0) continue;
      if (a.atk.rf) if (a.e.rfTurn2 !== S.turn) { a.e.landBy -= 1; a.e.rfTurn2 = S.turn; }
      const d = die();
      if (a.targetKind === "ship") {
        const s = S.ships[a.targetId];
        const fogged = side === "allies" && fogOn();
        if (s.sunk) { fogHide = fogged; log(`${PLANES[a.e.type].ja}${n} の目標 ${s.name} はもう沈んでいた`, null, "combat"); fogHide = false; continue; }
        let bht = HIT[a.e.type][a.atk.col] + (crippled(s) ? 2 : 0) + (night ? -4 : 0) + (cloud ? -2 : 0);
        let h = crtHits(bht, n, d);
        let dbl = false;
        if (h > 0 && s.air) {
          const deck = a.atk.torp ? Object.values(s.air.rd).some((v) => v > 0) : s.air.ready.some((g) => g.n > 0) || Object.values(s.air.jl).some((v) => v > 0);
          if (deck) { h *= 2; dbl = true; }
        }
        fogHide = fogged;
        log(`${PLANES[a.e.type].ja}${n} が ${s.name} を${a.atk.ja}（BHT ${Math.max(1, Math.min(15, bht))}、ダイス ${d}）→ 命中 ${h}${dbl ? "（甲板の飛行機で2倍）" : ""}`, side, "combat");
        if (h > 0) damageShip(s, h, side, a.atk.torp || af_isHigh(a) ? "defender" : "attacker");
        fogHide = false;
        if (fogged) { const res = claimedResult(h, s.sunk); log(`攻撃隊の報告：${PLANES[a.e.type].ab || PLANES[a.e.type].ja}${n} が 敵の${claimedType(s)}を${a.atk.torp ? "雷撃" : a.atk.dive ? "急降下爆撃" : "爆撃"}、${res.c ? `命中 ${res.c}（${res.how}）` : "命中なし"}`, side, "combat", { claim: true }); }
      } else {
        const b = S.bases[a.targetId];
        let bht = HIT[a.e.type][a.atk.col - 6] + (night ? -4 : 0) + (cloud ? -2 : 0);
        let h = crtHits(bht, n, d);
        let dbl = false;
        if (h > 0 && (b.air.ready.some((g) => g.n > 0) || Object.values(b.air.jl).some((v) => v > 0))) { h *= 2; dbl = true; }
        log(`${PLANES[a.e.type].ja}${n} が ${b.name} を${a.atk.ja}（BHT ${Math.max(1, Math.min(15, bht))}、ダイス ${d}）→ 命中 ${h}${dbl ? "（地上の飛行機で2倍）" : ""}`, side, "combat");
        if (h > 0) damageBase(b, h, side);
        S.baseAttacked[b.id] = S.turn;
      }
    }
    cleanupAfs();
  }
  const af_isHigh = (a) => a.af.alt === "high" && !a.atk.dive;
  // 損害（21章）
  function damageShip(s, h, bySide, chooser) {
    const before = s.hits;
    s.hits = Math.min(s.df, s.hits + h);
    const got = s.hits - before;
    const [sinkVp, perHit] = shipVP(s);
    if (s.air) {
      // 21.2.4 飛行機を積む艦への命中1つごとに航空ファクター1つ
      removeUnitPlanes(s, got, s.side);
    }
    if (s.hits >= s.df) {
      s.sunk = true;
      S.vp[bySide] += sinkVp - s.vpGiven;
      s.vpGiven = sinkVp;
      if (s.air) { removeUnitPlanes(s, 999, s.side, true); }
      // 飛んでいる飛行機の帰る先がなくなる
      log(`${s.name} 沈没！`, s.side, "sink");
    } else {
      const add = perHit * got;
      S.vp[bySide] += add; s.vpGiven += add;
      if (crippled(s)) log(`${s.name} は航行不能になった`, s.side, "combat");
      else if (s.hits * 2 >= s.df) { s.slowParity = (S.turn + 1) % 2; log(`${s.name} は速力が落ちた`, s.side, "combat"); }
    }
  }
  function removeUnitPlanes(u, k, side, all = false) {
    const a = u.air;
    let left = k;
    const take = (box) => {
      for (const t of Object.keys(box)) { const n = Math.min(box[t], left); box[t] -= n; left -= n; if (n) planeLoss(side, t, n, "艦上・地上で失われた"); if (!left) break; }
    };
    for (const g of a.ready) { const n = Math.min(g.n, left); g.n -= n; left -= n; if (n) planeLoss(side, g.type, n, "艦上・地上で失われた"); if (!left) break; }
    a.ready = a.ready.filter((g) => g.n > 0);
    if (left) take(a.jl);
    if (left) take(a.rd);
    if (all) {
      // 沈んだ艦の飛行機は補充に使えない（22.4）
    }
  }
  function damageBase(b, h, bySide) {
    b.hits += h;
    S.vp[bySide] += h * VP.baseHit;
    removeUnitPlanes(b, h, b.side);
    log(`${b.name} に命中 ${h}（発着能力 ${baseLf(b).map((x) => (x === Infinity ? "∞" : x)).join("/")}）`, b.side, "combat");
  }

  // ---------- 水上戦闘（19章） ----------
  async function surfaceBattle(c, r, io, initiator) {
    curAt = [c, r];
    const k = G.key(c, r);
    if (S.surfaceDone[k] === S.turn) return;
    S.surfaceDone[k] = S.turn;
    const night = isNight();
    const sides = {};
    for (const side of ["allies", "japan"]) {
      sides[side] = Object.values(S.tfs).filter((t) => t.side === side && t.c === c && t.r === r && tfAlive(t)).flatMap(liveShips);
    }
    log(`水上戦闘（${G.where(c, r)}、${night ? "夜" : "昼"}）`, null, "combat");
    const pos = {}, dice = {};
    for (const side of ["allies", "japan"]) {
      const ships = sides[side];
      let mode = "default";
      if (side === playerSide() && ships.some((s) => S.tfs[s.tf].player) && io && io.choose) {
        mode = await io.choose({ text: "水上戦闘。艦の配置を決める。", options: [
          { label: "空母は直衛、ほかは砲撃（駆逐艦は雷撃）", value: "default" },
          { label: "全艦を直衛にして撃ち合わない", value: "screen" },
          { label: "空母も含めて全艦で砲撃", value: "all" }] });
        dice[side] = await io.choose({ text: "ダイスの目を1つ選ぶ（相手のダイスと足したものが BHT になる）", options: [1, 2, 3, 4, 5, 6].map((v) => ({ label: String(v), value: v })) });
      } else dice[side] = night ? 6 : 1 + Math.floor(rnd() * 6);
      for (const s of ships) {
        let p = "gun";
        if (crippled(s)) p = "screen";
        else if (mode === "screen") p = "screen";
        else if (s.air && mode !== "all") p = "screen";
        else if ((s.type === "DD") && s.torp && !s.torpUsed) p = "torp";
        else if (side === "japan" && s.torp && !s.torpUsed && night && s.type === "CL") p = "torp";
        if (p === "gun" && s.type !== "DD" && s.ammo <= 0) p = "screen";
        if (p === "gun" && s.type === "DD" && s.ddFired) p = "screen";
        pos[s.id] = p;
      }
    }
    const bht = dice.allies + dice.japan;
    log(`両軍のサイコロ（連合軍 ${dice.allies}、日本軍 ${dice.japan}）で、この戦いの当たりやすさは ${bht}（BHT）`, null, "combat");
    const targetable = (side) => sides[side].filter((s) => !s.sunk && pos[s.id] !== "screen");
    const shots = [];
    // 砲撃戦（19.5）
    for (const side of ["allies", "japan"]) {
      const gunners = sides[side].filter((s) => pos[s.id] === "gun" && shipGun(s) > 0);
      let bigF = 0, smallF = 0;
      for (const s of gunners) {
        let f = shipGun(s);
        if (s.type === "DD") { s.ddFired = true; }
        else if (s.ammo < bht) { f = Math.ceil(f / 2); s.ammo = 0; } else s.ammo -= bht;
        if (["BB", "CA", "CAV"].includes(s.type)) bigF += f; else smallF += f;
      }
      const tgts = targetable(other(side)).sort((a, b) => (b.type === "CV" || b.type === "CVL" ? 1 : 0) - (a.type === "CV" || a.type === "CVL" ? 1 : 0) || (b.df - b.hits) - (a.df - a.hits));
      if (!tgts.length) continue;
      // 大きい目標へ集中。BB へは BB・CA・CAV の砲撃だけ（19.5.1）
      const main = tgts[0];
      if (main.type === "BB") { shots.push([side, main, bigF]); const sm = tgts.find((t) => t.type !== "BB"); if (sm && smallF) shots.push([side, sm, smallF]); }
      else shots.push([side, main, bigF + smallF]);
    }
    const res = [];
    for (const [side, t, f] of shots) { if (f <= 0) continue; const d = die(); const h = crtHits(bht + (crippled(t) ? 1 : 0), f, d); res.push([side, t, h]); log(`${SIDE_JA[side]}の艦が ${t.name} を砲撃（砲撃力 ${f}、ダイス ${d}）→ ${h ? `命中 ${h}` : "命中なし"}`, null, "combat"); }
    for (const [side, t, h] of res) if (h) damageShip(t, h, side, "defender");
    // 雷撃（19.6）
    if (bht >= (night ? 7 : 10)) {
      const tres = [];
      for (const side of ["allies", "japan"]) {
        const ts = sides[side].filter((s) => !s.sunk && pos[s.id] === "torp" && s.torp && !s.torpUsed);
        const f = ts.reduce((t, s) => t + s.torp, 0);
        ts.forEach((s) => (s.torpUsed = true));
        const tg = targetable(other(side)).sort((a, b) => b.df - b.hits - (a.df - a.hits))[0];
        if (!f || !tg) continue;
        const d = die();
        const h = crtHits(side === "japan" ? 15 : 10, f, d);
        tres.push([side, tg, h]);
        log(`${SIDE_JA[side]}の艦が ${tg.name} に魚雷を発射（雷撃力 ${f}、ダイス ${d}）→ ${h ? `命中 ${h}` : "命中なし"}`, null, "combat");
      }
      for (const [side, t, h] of tres) if (h) damageShip(t, h, side, "defender");
    } else {
      for (const side of ["allies", "japan"]) sides[side].filter((s) => pos[s.id] === "torp").forEach((s) => (s.torpUsed = true));
    }
    // 突入攻撃（19.7）
    const gunLeft = (side) => sides[side].filter((s) => !s.sunk && pos[s.id] !== "screen").reduce((t, s) => t + shipGun(s), 0);
    const ga = gunLeft("allies"), gj = gunLeft("japan");
    for (const [side, f, g2] of [["allies", ga, gj], ["japan", gj, ga]]) {
      if (f > 0 && f >= 3 * Math.max(1, g2)) {
        const screen = sides[other(side)].filter((s) => !s.sunk && pos[s.id] === "screen");
        if (!screen.length) continue;
        const t = screen.sort((a, b) => (b.air ? 1 : 0) - (a.air ? 1 : 0))[0];
        const d = die();
        const h = crtHits(bht + (crippled(t) ? 1 : 0), f, d);
        const back = screen.reduce((x, s) => x + shipGun(s), 0);
        const d2 = die();
        const h2 = crtHits(bht, back, d2);
        log(`${SIDE_JA[side]}の艦が ${t.name} に突入して攻撃（突入攻撃の力 ${f}、ダイス ${d}）→ ${h ? `命中 ${h}` : "命中なし"}`, null, "combat");
        if (h) damageShip(t, h, side, "defender");
        const tgt2 = sides[side].filter((s) => !s.sunk && pos[s.id] !== "screen")[0];
        if (h2 && tgt2) { log(`護衛の艦が撃ち返して ${tgt2.name} を砲撃（力 ${back}、ダイス ${d2}）→ ${h2 ? `命中 ${h2}` : "命中なし"}`, null, "combat"); damageShip(tgt2, h2, other(side), "defender"); }
      }
    }
  }
  // 艦砲射撃（19.9）
  function bombard(tf, b) {
    curAt = [b.c, b.r];
    if (S.surfaceDone["bomb" + b.id] === S.turn) return;
    S.surfaceDone["bomb" + b.id] = S.turn;
    const ships = liveShips(tf).filter((s) => ["BB", "CAV", "CA", "CL"].includes(s.type) && s.ammo >= 1 && shipGun(s) > 0);
    if (!ships.length) return;
    const f = ships.reduce((t, s) => t + shipGun(s), 0);
    ships.forEach((s) => (s.ammo = Math.max(0, s.ammo - 8)));
    const d = die();
    const h = crtHits(8, f, d);
    log(`${tf.name} が ${b.name} を艦砲射撃（砲撃力 ${f}、ダイス ${d}）→ ${h ? `命中 ${h}` : "命中なし"}`, tf.side, "combat");
    if (h) damageBase(b, h, tf.side);
    S.baseAttacked[b.id] = S.turn;
    const sf = baseSf(b);
    if (sf > 0) {
      const d2 = die(); const h2 = crtHits(8, sf, d2);
      const t = ships[0];
      log(`${b.name} の砲台が撃ち返して ${t.name} を砲撃（砲撃力 ${sf}、ダイス ${d2}）→ ${h2 ? `命中 ${h2}` : "命中なし"}`, b.side, "combat");
      if (h2) damageShip(t, h2, b.side, "defender");
    }
  }

  // ---------- 戦闘フェイズ（15章） ----------
  async function combatPhase(io) {
    const hexes = new Set();
    for (const af of Object.values(S.afs)) if (af.onMap) hexes.add(G.key(af.c, af.r));
    for (const tf of Object.values(S.tfs)) if (tfAlive(tf)) hexes.add(G.key(tf.c, tf.r));
    for (const k of hexes) {
      const [c, r] = G.parse(k);
      if (inStorm(c, r)) continue; // 6.9
      await battleAt(c, r, io);
    }
  }
  const hasCarrierOrBaseNear = (side, c, r, d) =>
    Object.values(S.tfs).some((t) => t.side === side && tfAlive(t) && carriersOf(t).some((s) => s.type === "CV" || s.type === "CVL") && G.dist([t.c, t.r], [c, r]) <= d) ||
    Object.values(S.bases).some((b) => b.side === side && !b.off && G.dist([b.c, b.r], [c, r]) <= d);
  async function battleAt(c, r, io) {
    curAt = [c, r];
    const afsAt = (side) => Object.values(S.afs).filter((a) => a.side === side && a.onMap && a.c === c && a.r === r && afAlive(a));
    const tfsAt = (side) => Object.values(S.tfs).filter((t) => t.side === side && t.c === c && t.r === r && tfAlive(t));
    const baseAt = (side) => Object.values(S.bases).find((b) => b.side === side && !b.off && b.c === c && b.r === r);
    const shipHex = tfsAt("allies").length || tfsAt("japan").length || baseAt("allies") || baseAt("japan");
    // 1. 空対空（16章）
    for (const atk of ["allies", "japan"]) {
      const def = other(atk);
      const mine = afsAt(atk).filter((a) => !a.els.some((e) => e.load) && a.els.some((e) => canIntercept(e.type)));
      const theirs = afsAt(def).filter((a) => isSeenBy(atk, a.id));
      if (!mine.length || !theirs.length) continue;
      // 両方が迎撃機だけのときは、先に始めた側だけ
      for (const alt of ["high", "low"]) {
        const m = mine.filter((a) => a.alt === alt), t = theirs.filter((a) => a.alt === alt && afAlive(a));
        if (!m.length || !t.length) continue;
        if (!mine.every((a) => mine.some(() => true))) continue;
        const pk = `${atk}|${G.key(c, r)}|${alt}|${S.turn}`;
        if (S.a2aPairs[pk]) continue;
        // 相手の側が迎撃機だけで、すでに戦ったなら飛ばす
        S.a2aPairs[pk] = true;
        if (!shipHex) {
          if (!hasCarrierOrBaseNear(atk, c, r, 2) && !hasCarrierOrBaseNear(def, c, r, 2)) continue;
          const iN = m.reduce((x, a) => x + afFactors(a), 0), eN = t.reduce((x, a) => x + afFactors(a), 0);
          const need = iN <= 5 ? (eN <= 5 ? 5 : 4) : eN <= 5 ? 4 : 3;
          const d = die();
          if (d < need) { log(`迎撃の試み（${G.where(c, r)}、ダイス ${d}）は失敗`, atk, "combat"); continue; }
        }
        // 相手が迎撃機だけなら、すでに相手が始めた戦いで済んでいる
        const tOnlyFighters = t.every((a) => !a.els.some((e) => e.load));
        if (tOnlyFighters && S.a2aPairs[`${def}|${G.key(c, r)}|${alt}|${S.turn}`] === "done") continue;
        await airToAir(atk, m, t, c, r, io);
        if (tOnlyFighters) S.a2aPairs[pk] = "done";
      }
    }
    // 2・3. 対空と航空攻撃（17, 18章）
    for (const side of ["allies", "japan"]) {
      const strikers = afsAt(side).filter((a) => a.els.some((e) => e.load && !e.spent && e.n > 0) && a.mission && a.mission.kind === "strike");
      if (!strikers.length) continue;
      const enemyTfs = tfsAt(other(side)).filter((t) => isSeenBy(side, t.id));
      const enemyBase = baseAt(other(side));
      if (!enemyTfs.length && !enemyBase) continue;
      const mineP = strikers.filter((a) => side === playerSide() && !a.aiControlled);
      const aiS = strikers.filter((a) => !(side === playerSide() && !a.aiControlled));
      let attacks = [];
      if (mineP.length && fogOn()) attacks = attacks.concat((typeof AI !== "undefined" ? AI : require("./ai.js")).attackPlan(S, ENGINE, side, mineP, enemyTfs, enemyBase, true));
      else if (mineP.length) attacks = attacks.concat(await playerAttackPlan(mineP, enemyTfs, enemyBase, io));
      if (aiS.length) attacks = attacks.concat((typeof AI !== "undefined" ? AI : require("./ai.js")).attackPlan(S, ENGINE, side, aiS.map((a) => Object.assign(a, { aiControlled: true })), enemyTfs, enemyBase));
      if (attacks.length) {
        // 艦の名前が明かされる（7.15）。戦場の霧のときは、プレイヤーには明かさない
        if (!(side === "allies" && fogOn())) for (const t of enemyTfs) for (const s of liveShips(t)) { S.memory[side]["ship:" + s.id] = { name: s.name, type: s.type, tf: t.id, turn: S.turn }; }
        await airStrike(side, attacks, c, r);
      }
    }
    // 4. 水上戦闘（19章）
    const A = tfsAt("allies"), J = tfsAt("japan");
    if (A.length && J.length && A.some((t) => isSeenBy("japan", t.id)) && J.some((t) => isSeenBy("allies", t.id))) {
      let start = false;
      const playerInvolved = A.some((t) => t.player);
      const aiWants = (typeof AI !== "undefined" ? AI : require("./ai.js")).wantsSurface(S, ENGINE, "japan", J, A);
      const allyAiWants = !playerInvolved && (typeof AI !== "undefined" ? AI : require("./ai.js")).wantsSurface(S, ENGINE, "allies", A, J);
      if (aiWants || allyAiWants) start = true;
      else if (playerInvolved && io && io.choose) start = await askYes(io, `${G.where(c, r)} で敵の艦隊と同じヘクスにいる。水上戦闘をしかけるか。`);
      if (start) await surfaceBattle(c, r, io);
    }
    // 艦砲射撃（19.9）
    for (const side of ["allies", "japan"]) {
      const b = baseAt(other(side));
      if (!b) continue;
      for (const t of tfsAt(side)) {
        const wants = side === playerSide() && t.player ? false : (typeof AI !== "undefined" ? AI : require("./ai.js")).wantsBombard(S, ENGINE, t, b);
        if (wants) bombard(t, b);
      }
    }
  }
  // プレイヤーの攻撃の計画：目標を選ぶ
  async function playerAttackPlan(strikers, enemyTfs, enemyBase, io) {
    const attacks = [];
    const targetsList = [];
    for (const t of enemyTfs) for (const s of liveShips(t)) targetsList.push({ kind: "ship", id: s.id, label: `${s.name}（${SHIP_CLASS[s.type].ja}${s.hits ? `、命中${s.hits}` : ""}${crippled(s) ? "、航行不能" : ""}）` });
    if (enemyBase) targetsList.push({ kind: "base", id: enemyBase.id, label: `${enemyBase.name}（基地）` });
    for (const af of strikers) {
      for (const e of af.els) {
        if (!e.load || e.spent || e.n <= 0) continue;
        const atks = ATTACKS.filter((a) => a.load === e.load && (a.dive ? af.alt === "high" : a.alt === af.alt));
        if (!atks.length) continue;
        const tgt = await io.choose({ title: "攻撃目標", text: `${afName(af)} の ${PLANES[e.type].ja}${e.n}（${LOAD_JA[e.load]}）が敵の上空にいる。目標を選ぶ。`, options: targetsList.map((t) => ({ label: t.label, value: t })).concat([{ label: "攻撃しない", value: null }]) });
        if (!tgt) continue;
        const usable = atks.filter((a) => (tgt.kind === "ship" ? HIT[e.type][a.col] > 0 : a.col - 6 >= 1 && HIT[e.type][a.col - 6] > 0));
        if (!usable.length) { await io.choose({ text: `${PLANES[e.type].ja} はこの高度と積みものでは、その目標を攻撃できない。`, options: [{ label: "わかった", value: 1 }] }); continue; }
        const atk = usable.length === 1 ? usable[0] : await io.choose({ text: "攻撃のしかた", options: usable.map((a) => ({ label: `${a.ja}（BHT ${tgt.kind === "ship" ? HIT[e.type][a.col] : HIT[e.type][a.col - 6]}）`, value: a })) });
        attacks.push({ af, e, targetKind: tgt.kind, targetId: tgt.id, atk });
      }
    }
    return attacks;
  }

  // ---------- 修理（23章）、補充（22章）、勝利（25章） ----------
  function repairPhase() {
    for (const b of Object.values(S.bases)) {
      if (b.hits <= 0) continue;
      if (S.baseAttacked[b.id] === S.turn) continue;
      const n = b.key && b.id === "HE" && !isNight() ? b.repair : 1;
      b.hits = Math.max(0, b.hits - n);
    }
    // LF が0以下の基地の勝利点
    for (const b of Object.values(S.bases)) {
      if (b.off) continue;
      const [std] = baseLf(b);
      if (std <= 0) S.vp[other(b.side)] += b.key ? VP.baseOutKey : VP.baseOut;
    }
  }
  function replacements() {
    for (const side of ["allies", "japan"]) {
      const lost = S.lostToday[side];
      const got = [];
      for (const [type, n] of Object.entries(lost)) {
        const k = Math.floor(n / 3);
        if (k <= 0) continue;
        // 補充は、その機種を扱える最初の空母か基地へ（22.1）
        const homes = [...Object.values(S.ships).filter((s) => s.side === side && s.air && !s.sunk), ...Object.values(S.bases).filter((b) => b.side === side)];
        const h = homes.find((u) => unitCanHandle(u, type) && unitPlanes(u) + k <= unitMc(u));
        if (!h) continue;
        h.air.jl[type] = (h.air.jl[type] || 0) + k;
        got.push(`${PLANES[type].ja} ${k}（${h.name}）`);
      }
      if (got.length) log(`補充：${got.join("、")}`, side, "info");
      S.lostToday[side] = {};
    }
  }
  function victoryCheck(final) {
    const a = S.vp.allies, j = S.vp.japan;
    if (!final && hourOf(S.turn) === 24 && Math.abs(a - j) >= SCENARIO.autoVictory) {
      S.over = true; S.result = a > j ? "allies" : "japan";
      log(`自動勝利：${SIDE_JA[S.result]}（${a} 対 ${j}）`, null, "phase");
      return;
    }
    if (final) {
      S.over = true;
      const win = a > j ? "allies" : j > a ? "japan" : null;
      if (win && S.vp[win] >= SCENARIO.minWin) S.result = win; else S.result = "draw";
      log(`ゲーム終了：連合軍 ${a}、日本軍 ${j} → ${S.result === "draw" ? "引き分け" : SIDE_JA[S.result] + "の勝ち"}`, null, "phase");
    }
  }

  // ---------- TF の移動（10, 12章） ----------
  function tfCanStep(tf) { return (c, r, d) => G.shipCanEnter(c, r, d); }
  function validPlan(tf, dirs) {
    const mf = tfMf(tf);
    if (dirs.length > mf) return false;
    let c = tf.c, r = tf.r;
    for (const d of dirs) { if (!G.shipCanEnter(c, r, d)) return false; [c, r] = G.step(c, r, d); }
    return true;
  }
  // 6.10 空母が多くの飛行機を発着させるターンは、風上へ1ヘクス
  function upwindDir(tf) { return ((S.wind[G.sector(tf.c, tf.r)] + 2) % 6) + 1; }
  // 第17任務部隊は第16任務部隊と一緒に動く（第61任務部隊）。
  // 隣にいれば第16と同じ動き。離れていれば、2つとも相手へ向かって寄り、合流する
  function followPlan() {
    const lead = S.tfs.TF16, f = S.tfs.TF17;
    if (!lead || !f || !tfAlive(lead) || !tfAlive(f)) return null;
    const cap = S.options && S.options.watch ? 1 : 2; // コンピューターが動かす空母の艦隊は、いつも1ターンに1ヘクスまで
    const mfL = Math.min(cap, tfMf(lead)), mfF = Math.min(cap, tfMf(f));
    if (G.dist([f.c, f.r], [lead.c, lead.r]) <= 1) {
      const pl = (lead.plan || []).slice(0, Math.min(mfF, mfL));
      return { f: validPlan(f, pl) ? pl : [] };
    }
    const toward = (from, to) => { let best = null, bd = G.dist(from, to); for (let d = 1; d <= 6; d++) { if (!G.shipCanEnter(from[0], from[1], d)) continue; const n = G.step(from[0], from[1], d); const dd = G.dist(n, to); if (dd < bd) { bd = dd; best = d; } } return best; };
    let L = [lead.c, lead.r], F = [f.c, f.r];
    const pl = [], pf = [];
    for (let i = 0; i < Math.max(mfL, mfF); i++) {
      if (i < mfL && G.dist(L, F) > 1) { const d = toward(L, F); if (d) { pl.push(d); L = G.step(L[0], L[1], d); } }
      if (i < mfF && G.dist(L, F) > 1) { const d = toward(F, L); if (d) { pf.push(d); F = G.step(F[0], F[1], d); } }
    }
    return { lead: pl, f: pf };
  }
  async function moveTfs(io) {
    { const fp = followPlan(); if (fp) { S.tfs.TF17.plan = fp.f; if (fp.lead) S.tfs.TF16.plan = fp.lead; } }
    for (const tf of Object.values(S.tfs)) { tf.stormStart = inStorm(tf.c, tf.r); tf.startHex = [tf.c, tf.r]; }
    const maxSteps = 2;
    for (let i = 0; i < maxSteps; i++) {
      for (const tf of Object.values(S.tfs)) {
        if (!tfAlive(tf)) continue;
        const d = tf.plan[i];
        if (!d) continue;
        if (i >= tfMf(tf)) continue;
        if (!G.shipCanEnter(tf.c, tf.r, d)) continue;
        if (tf.stoppedByStorm) continue;
        [tf.c, tf.r] = G.step(tf.c, tf.r, d);
        if (tf.side === "allies") { S.track = S.track || {}; (S.track[tf.id] = S.track[tf.id] || []).push([tf.c, tf.r, S.turn]); }
        if (inStorm(tf.c, tf.r)) tf.stoppedByStorm = true; // 6.6
        // CAP の AF は TF といっしょに動く（14.19）
        for (const af of Object.values(S.afs)) if (af.onMap && af.attachTf === tf.id) { af.c = tf.c; af.r = tf.r; af.tfMoved = (af.tfMoved || 0) + 1; }
      }
      scan();
    }
    for (const tf of Object.values(S.tfs)) { tf.plan = []; tf.stoppedByStorm = false; }
  }

  // ---------- 触接（11章） ----------
  function shadowPhase() {
    if (isNight()) { for (const af of Object.values(S.afs)) af.shadowing = null; return; }
    for (const af of Object.values(S.afs)) {
      if (!af.wantShadow) { af.shadowing = null; continue; }
      const tf = S.tfs[af.wantShadow];
      af.wantShadow = null;
      const seen = S.seen[af.side][tf.id];
      if (!tf || !seen || seen.cond < 2 || !af.onMap) { af.shadowing = null; continue; }
      let d = die();
      if (inCloud(tf.c, tf.r)) d += 1;
      if (d <= 5) { af.shadowing = tf.id; log(`${afName(af)} が触接に成功（ダイス ${d}）`, af.side, "air"); }
      else { af.shadowing = null; af.shadowFailed = S.turn; log(`${afName(af)} の触接は失敗（ダイス ${d}）`, af.side, "air"); }
    }
  }
  function shadowFollow() {
    for (const af of Object.values(S.afs)) {
      if (!af.shadowing) continue;
      const tf = S.tfs[af.shadowing];
      if (!tf || !tfAlive(tf) || inStorm(tf.c, tf.r)) { af.shadowing = null; continue; }
      af.c = tf.c; af.r = tf.r; af.moved = true;
    }
    scan();
  }

  // ---------- 航空移動フェイズ（14章） ----------
  async function airMovement(side, io) {
    const AIm = typeof AI !== "undefined" ? AI : require("./ai.js");
    // 発進していない AF を発進させる（14.2.4）
    for (const af of Object.values(S.afs)) if (af.side === side && af.formed) { if (!launch(af)) { log(`${afName(af)} は発着能力が足りず発進できない`, side, "air"); unformAf(af.id); } }
    const list = Object.values(S.afs).filter((a) => a.side === side && a.onMap);
    for (const af of list) {
      if (!S.afs[af.id] || !afAlive(af)) continue;
      if (af.moved) continue; // 触接で動いた
      // 索敵（7.3）
      af.canSearch = false;
      if (af.onMapStart && af.wantSearch !== false && !inStorm(af.c, af.r)) {
        let d = die() + (isNight() ? 1 : 0) + (af.cloudStart ? 1 : 0);
        af.canSearch = d <= 4;
      }
      scan();
      const mf = af.moveLeft !== undefined ? af.moveLeft : afMf(af) - (af.tfMoved || 0);
      af.moveLeft = undefined;
      // どこへ動くか（プレイヤーの AF は命令、AI の AF は AI が決める）
      const dest = AIm.afDestination(S, ENGINE, af);
      await flyToward(af, dest, Math.max(0, mf), io);
      if (!S.afs[af.id]) continue;
      // 着陸
      tryLand(af);
    }
  }
  async function flyToward(af, dest, mf, io) {
    if (!dest) return;
    let steps = 0, tries = 0;
    while (steps < mf && S.afs[af.id] && afAlive(af) && tries++ < 100) {
      if (af.c === dest[0] && af.r === dest[1]) break;
      const p = G.path([af.c, af.r], dest, airStep(af.alt), 60);
      if (!p || !p.length) {
        // 低高度で山を越えられないときは高高度へ上がる（爆装していて発進したターンは上がれない）
        if (af.alt === "low" && !(af.launched === S.turn && af.els.some((e) => e.load))) { af.alt = "high"; log(`${afName(af)} は山を越えるため高高度へ上がる`, af.side, "air"); continue; }
        break;
      }
      await afStep(af, p[0], io);
      steps++;
    }
  }
  function tryLand(af) {
    if (!af.wantLand) return;
    const spots = landingSpots(af, af.c, af.r);
    const home = spots.find((u) => u.id === af.home) || spots[0];
    if (!home) return;
    if (af.alt !== "low") af.alt = "low"; // 14.15.3（着陸の前に降りる）
    const tier = lfTier(home, afFactors(af));
    const moved = af.path ? af.path.length - 1 : 0;
    const mf = afMf(af);
    const ok = (t) => !!t && !(t === "max" && moved > 0) && !(t === "std" && moved > Math.ceil(mf / 2));
    if (ok(tier)) { land(af, home, tier); return; }
    // 一度に降ろせないときは、空母・基地の上で編隊を分けて（8.11）、降ろせる数だけ先に降ろす。燃料の少ない機から
    let k = afFactors(af) - 1, t2 = null;
    for (; k > 0; k--) { t2 = lfTier(home, k); if (ok(t2)) break; }
    if (k <= 0) return;
    const part = []; let left = k;
    for (const e of af.els.filter((x) => x.n > 0).sort((a, b) => a.landBy - b.landBy)) {
      if (!left) break;
      const n = Math.min(e.n, left);
      part.push(Object.assign({}, e, { n })); e.n -= n; left -= n;
    }
    log(`${afName(af)} は一度に降りきれないので、${k} だけ先に降ろす（残りは次のターン）`, af.side, "air");
    land(Object.assign({}, af, { els: part }), home, t2, true);
    if (afFactors(af) <= 0) delete S.afs[af.id];
  }
  // 航続（RF）の切れた AF を除く（25.4）
  function fuelCheck() {
    for (const af of Object.values(S.afs)) {
      if (!af.onMap) continue;
      for (const e of af.els) {
        if (e.n > 0 && e.landBy <= S.turn) {
          log(`${afName(af)} の ${PLANES[e.type].ja} ${e.n} は燃料が切れて失われた`, af.side, "loss");
          // 無駄な損失（25.4）は、誤りか自分の選択で降りられなかったときだけ。帰る先が嵐で降りられなかったのは当たらない
          const hu = unit(af.home);
          const stormHome = hu && inStorm(...unitHex(hu));
          planeLoss(af.side, e.type, e.n, "燃料切れ", !af.homeLost && !stormHome);
          e.n = 0;
        }
      }
    }
    cleanupAfs();
  }

  // ---------- 1ターン ----------
  async function runTurn(io) {
    if (S.over) return;
    const AIm = typeof AI !== "undefined" ? AI : require("./ai.js");
    S.reports = [];
    const logStart = S.log.length;
    log(`── ${timeText()}（${isNight() ? "夜" : "昼"}）──`, null, "phase");
    // 1. 天候
    weatherPhase();
    clearSeen();
    for (const u of [...Object.values(S.ships).filter((s) => s.air), ...Object.values(S.bases)]) { u.air.used = newLfUse(); u.air.rdyUsed = 0; }
    for (const af of Object.values(S.afs)) { af.onMapStart = af.onMap; af.cloudStart = inCloud(af.c, af.r); af.moved = false; af.path = [[af.c, af.r]]; af.tfMoved = 0; }
    for (const tf of Object.values(S.tfs)) tf.stormStart = inStorm(tf.c, tf.r);
    // 補充（毎日 0100）
    if (hourOf(S.turn) === 1 && S.turn > 0) replacements();
    scan();
    // 2・3. 航空作戦と TF の移動計画（プレイヤーと AI）
    AIm.planTurn(S, ENGINE, "japan");
    AIm.planTurn(S, ENGINE, "allies-support");
    if (S.options && S.options.watch) AIm.planTurn(S, ENGINE, "allies-carriers");
    if (io && io.orders) await io.orders("ops");
    { const AIx = typeof AI !== "undefined" ? AI : require("./ai.js"); if (AIx.applyOrders) AIx.applyOrders(S, ENGINE); }
    // 4. 触接
    shadowPhase();
    // 5. TF の移動
    await moveTfs(io);
    shadowFollow();
    // 6. イニシアティブ
    const da = die(), dj = die();
    S.initiative = da > dj ? "allies" : dj > da ? "japan" : S.prevInitiative === "allies" ? "japan" : "allies";
    S.prevInitiative = S.initiative;
    log(`イニシアティブ：${SIDE_JA[S.initiative]}（${da} 対 ${dj}）`, null, "info");
    // 7. 航空移動（プレイヤーはここで編隊への命令を見直せる）
    if (io && io.orders) await io.orders("air");
    AIm.airOrders(S, ENGINE, "japan");
    AIm.airOrders(S, ENGINE, "allies-support");
    for (const side of [S.initiative, other(S.initiative)]) await airMovement(side, io);
    scan();
    // 8. 戦闘
    await combatPhase(io);
    fuelCheck();
    // 9. 修理
    repairPhase();
    // 10. 時刻
    victoryCheck(false);
    S.turn++;
    if (!S.over && S.turn >= SCENARIO.turns) { S.turn--; victoryCheck(true); }
    S.reports = S.log.slice(logStart);
  }

  return {
    get S() { return S; }, set S(v) { S = v; },
    followPlan, newGame, runTurn, rnd, die, hourOf, dayOf, isNight, timeText, other, SIDE_JA,
    shipGun, shipAaf, shipMf, shipLf, baseLf, baseAaf, tfMf, liveShips, tfAlive, carriersOf, unit, unitHex, unitCanHandle, unitPlanes, unitMc, unitLf,
    inCloud, inStorm, cloudCount, scan, isSeenBy, describeUnit, afName, afFactors, afMf, afLandBy, afAlive, lfTier, tierMove,
    doReadying, formAf, unformAf, validPlan, upwindDir, crippled, landingSpots, CAT, log, refNo,
  };
})();
if (typeof module !== "undefined") module.exports = ENGINE;
