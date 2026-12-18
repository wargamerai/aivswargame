// AI。日本軍と、プレイヤーが受け持たない連合軍（陸上機・第64任務部隊・ヘンダーソン警備隊）を動かす。
// 仮の動き（ユーザーがまだ打ち方を決めていないため、ルールに沿った簡単な動きだけ）。
"use strict";
const AI = (() => {
  const G = typeof GEO !== "undefined" ? GEO : require("./geo.js");

  // ---------- 編隊の目的地（プレイヤーの編隊にも使う） ----------
  function homeOf(S, E, af) {
    let u = E.unit(af.home);
    if (u && !u.sunk) return u;
    // 母艦が沈んだら、近くの着陸できる艦・基地
    af.homeLost = true;
    const cands = [...Object.values(S.ships).filter((s) => s.side === af.side && s.air && !s.sunk), ...Object.values(S.bases).filter((b) => b.side === af.side)]
      .filter((x) => af.els.every((e) => e.n === 0 || E.unitCanHandle(x, e.type)));
    cands.sort((a, b) => G.dist(E.unitHex(a), [af.c, af.r]) - G.dist(E.unitHex(b), [af.c, af.r]));
    if (cands[0]) { af.home = cands[0].id; return cands[0]; }
    return null;
  }
  // 燃料。このターン外へ飛んでも帰れるか
  function mustReturn(S, E, af, home) {
    const mf = E.afMf(af);
    const L = E.afLandBy(af) - S.turn; // 0 ならこのターンに着陸しなければならない
    // 嵐をよける遠回りの分、帰り道は25％長く見る
    const d = Math.ceil(G.dist([af.c, af.r], E.unitHex(home)) * 1.25);
    const cover = (k) => (k <= 0 ? -1 : mf * (k - 1) + Math.ceil(mf / 2));
    // このターンに MF だけ離れても、残りのターンで帰れるか
    // 1ターン分の余裕を残して帰る
    return d + mf > cover(L - 1) || d >= cover(L) - 1;
  }
  // 残りの燃料で飛べる距離
  function reach(S, E, af) {
    const mf = E.afMf(af), L = E.afLandBy(af) - S.turn;
    return L <= 0 ? Math.ceil(mf / 2) : mf * L + Math.ceil(mf / 2);
  }
  function targetHex(S, E, af, id) {
    const seen = S.seen[af.side][id];
    if (seen) return G.parse(seen.hex);
    const m = S.memory[af.side][id];
    if (m && S.turn - m.turn <= 3) return [m.c, m.r];
    return null;
  }
  function afDestination(S, E, af) {
    af.wantLand = false;
    const m = af.mission || { kind: "return" };
    const home = homeOf(S, E, af);
    if (!home) return null;
    const hh = E.unitHex(home);
    // 爆弾を落とした爆撃機は帰る（8.12.4）
    if (m.kind === "strike" && af.els.every((e) => !e.load || e.spent)) af.mission = { kind: "return" };
    if (af.mission.kind !== "return" && mustReturn(S, E, af, home)) {
      if (af.mission.kind !== "return") E.log(`${E.afName(af)} は燃料が少ないので帰る`, af.side, "air");
      af.mission = { kind: "return" };
    }
    const k = af.mission.kind;
    if (k === "return") {
      af.wantLand = true; af.attachTf = null;
      // 帰る先が嵐の中で降りられないときは、嵐の外の、いちばん近いほかの基地・空母へ（6.6）
      if (E.inStorm(hh[0], hh[1])) {
        const alt = [...Object.values(S.ships).filter((x) => x.side === af.side && x.air && !x.sunk), ...Object.values(S.bases).filter((x) => x.side === af.side && !x.off)]
          .filter((x) => x.id !== home.id && af.els.every((e) => e.n === 0 || E.unitCanHandle(x, e.type)))
          .map((x) => [x, E.unitHex(x)]).filter(([, h]) => !E.inStorm(h[0], h[1]) && G.dist(h, [af.c, af.r]) <= reach(S, E, af))
          .sort((a, b) => G.dist(a[1], [af.c, af.r]) - G.dist(b[1], [af.c, af.r]))[0];
        if (alt) { af.home = alt[0].id; E.log(`${E.afName(af)} は、帰る先が嵐の中なので ${alt[0].name} へ向かう`, af.side, "air"); return alt[1]; }
      }
      return hh;
    }
    if (k === "cap") {
      const tf = af.mission.tf && S.tfs[af.mission.tf];
      if (tf) { af.attachTf = tf.id; return [tf.c, tf.r]; }
      return hh;
    }
    if (k === "search") {
      const t = af.mission.target;
      if (af.c === t[0] && af.r === t[1]) { af.mission = { kind: "return" }; af.wantLand = true; return hh; }
      return t;
    }
    if (k === "strike") {
      const t = targetHex(S, E, af, af.mission.targetId) || af.mission.hex;
      if (!t) { af.mission = { kind: "return" }; af.wantLand = true; return hh; }
      af.mission.hex = t;
      return t;
    }
    if (k === "route") {
      // 決めた点を順にまわり、終わったら帰る（索敵の線）
      const pts = af.mission.pts;
      while (af.mission.i < pts.length && af.c === pts[af.mission.i][0] && af.r === pts[af.mission.i][1]) af.mission.i++;
      if (af.mission.i >= pts.length) { af.mission = { kind: "return" }; af.wantLand = true; return hh; }
      return pts[af.mission.i];
    }
    if (k === "goto") {
      const t = af.mission.hex;
      if (af.mission.thenReturn && af.c === t[0] && af.r === t[1]) { af.mission = { kind: "return" }; af.wantLand = true; return hh; }
      return t;
    }
    return hh;
  }

  // ---------- 攻撃の目標（AI） ----------
  function attackPlan(S, E, side, strikers, enemyTfs, enemyBase, force) {
    const ships = enemyTfs.flatMap((t) => E.liveShips(t));
    const rank = (s) => (s.type === "CV" ? 100 : s.type === "CVL" ? 90 : s.type === "BB" ? 50 : s.type === "CA" || s.type === "CAV" ? 30 : s.type === "CL" ? 20 : 5) + (E.crippled(s) ? 3 : 0);
    ships.sort((a, b) => rank(b) - rank(a) || b.hits - a.hits);
    const out = [];
    for (const af of strikers) {
      if (!af.aiControlled && side === "allies" && !force) continue;
      for (const e of af.els) {
        if (!e.load || e.spent || e.n <= 0) continue;
        const atks = ATTACKS.filter((a) => a.load === e.load && (a.dive ? af.alt === "high" : a.alt === af.alt));
        let best = null;
        for (const s of ships) {
          for (const a of atks) { const b = HIT[e.type][a.col]; if (b > 0 && (!best || rank(s) * 100 + b > best.score)) best = { score: rank(s) * 100 + b, s, a }; }
          if (best) break;
        }
        if (best) { out.push({ af, e, targetKind: "ship", targetId: best.s.id, atk: best.a }); continue; }
        if (enemyBase) {
          const a = atks.filter((a) => a.col - 6 >= 1 && HIT[e.type][a.col - 6] > 0).sort((x, y) => HIT[e.type][y.col - 6] - HIT[e.type][x.col - 6])[0];
          if (a) out.push({ af, e, targetKind: "base", targetId: enemyBase.id, atk: a });
        }
      }
    }
    return out;
  }
  function wantsSurface(S, E, side, mine, theirs) {
    const g = (tfs) => tfs.flatMap((t) => E.liveShips(t)).reduce((t, s) => t + E.shipGun(s), 0);
    const gm = g(mine), gt = g(theirs);
    if (side === "japan") return E.isNight() ? gm >= gt * 0.6 : gm >= gt * 1.2;
    return gm >= gt * 1.2;
  }
  function wantsBombard(S, E, tf, b) {
    return tf.side === "japan" && E.isNight() && E.liveShips(tf).some((s) => s.type === "BB" || s.type === "CA" || s.type === "CL");
  }

  // ---------- TF の動き ----------
  function planTf(S, E, tf, goal) {
    if (!goal) { tf.plan = []; return; }
    const p = G.path([tf.c, tf.r], goal, (c, r, d) => G.shipCanEnter(c, r, d), 80) || [];
    tf.plan = p.slice(0, E.tfMf(tf));
  }
  function retreatGoal(tf, from, n) {
    // from から離れる方向へ n ヘクス
    let best = null, bd = -1;
    for (let d = 1; d <= 6; d++) { let c = tf.c, r = tf.r; for (let i = 0; i < n; i++) { const s = G.step(c, r, d); if (!G.shipCanEnter(c, r, d)) break; [c, r] = s; } const dd = G.dist([c, r], from); if (dd > bd) { bd = dd; best = [c, r]; } }
    return best;
  }
  // 敵の空母の記憶（新しいもの）
  function knownCarriers(S, side, maxAge = 3) {
    return Object.values(S.memory[side]).filter((m) => m.kind === "TF" && S.turn - m.turn <= maxAge && (m.cond >= 2 ? m.info.carriers : false));
  }
  function knownTfs(S, side, maxAge = 3) {
    return Object.values(S.memory[side]).filter((m) => m.kind === "TF" && S.turn - m.turn <= maxAge && m.c !== undefined)
      .map((m) => { if (side === "allies" && S.best && S.best[m.id]) m.bestText = S.best[m.id].text; return m; });
  }
  // 見つけた敵の空母の艦隊は、忘れない（その艦隊の空母がみな沈むまで覚えておく）
  function knownCvForever(S, E) {
    return knownTfs(S, "allies", Infinity).filter(hasCarrier).filter((m) => { const t = S.tfs[m.id]; return !t || E.carriersOf(t).length > 0; });
  }
  // 空母がいると分かった艦隊か（これまでにいちばん詳しく分かった中身で見る）
  function hasCarrier(m) {
    const i = m.info || {};
    if (i.carriers || (i.cats && i.cats.空母 > 0)) return true;
    return /空母 *[1-9]|空母・|空母がいる/.test(`${i.text || ""} ${m.bestText || ""}`);
  }

  // ---------- 飛行機の準備（8章） ----------
  function readyAll(S, E, u, loadFor) {
    // 準備中 → 発進準備完了（爆装）を先に、残りで着艦直後 → 準備中
    const moves = { rdToReady: [], jlToRd: {} };
    let left = u.air.rdy - u.air.rdyUsed;
    for (const [type, n] of Object.entries(u.air.rd)) {
      const k = Math.min(n, left);
      if (k <= 0) break;
      moves.rdToReady.push({ type, n: k, load: loadFor(type) });
      left -= k;
    }
    for (const [type, n] of Object.entries(u.air.jl)) { const k = Math.min(n, left); if (k <= 0) break; moves.jlToRd[type] = k; left -= k; }
    E.doReadying(u, moves);
  }
  const jpLoad = (type) => (type === "Kate" || type === "Betty" || type === "Nell" ? "T" : type === "Val" || type === "Judy" ? "AP" : null);
  const usLoad = (type) => (type === "Avenger" ? "T" : type === "Dauntless" ? "AP" : type === "B-17" ? "AP" : type === "B-26" || type === "B-25" ? "GP" : null);
  function readyCount(u, type, load) { return u.air.ready.filter((g) => g.type === type && (load === undefined || (g.load || null) === load)).reduce((t, g) => t + g.n, 0); }
  // 行動半径（行って帰れる距離）。発進のターンと着陸のターンは半分しか飛べない。
  // 攻撃は航続を1つ使う（18章）。さらに1ターン分の余裕を残す
  function radius(type, search) {
    const p = PLANES[type];
    // 燃料で飛べる全部の距離（発進と着陸のターンは半分）のうち、行き3割5分・帰り3割5分・戦闘1割・予備2割
    const total = p.mf * Math.max(0, p.rf - 2) + 2 * Math.ceil(p.mf / 2);
    return Math.max(0, Math.floor(total * 0.35));
  }
  // 索敵の行き先が半径の外なら、同じ向きで半径の内へ寄せる
  // 帯の索敵：日本の艦隊が来る北から北西の海を、5ヘクスおきの南北の帯に分ける（高高度で左右2ヘクス見えるので、幅5ヘクス）。
  // 1機に1本。帯の南の端から北へ飛び、行って帰れる距離（行き＋帰りで radius の2倍）に収まるところまで受け持つ
  const STRIP_COLS = [48, 53, 58, 63, 68, 73];
  // 帯（c の列、rs 行から re 行まで）の中で、行って帰れる範囲でいちばん長くなぞれる区間を選ぶ（長さが同じなら北寄り）
  function stripRoute(home, R, c, rs, re) {
    let best = null;
    for (let a = rs; a >= re + 3; a--) {
      const s0 = [c, a];
      if (G.dist(home, s0) > R) continue;
      for (let b = re; b <= a - 3; b++) {
        if (G.dist(home, s0) + (a - b) + G.dist([c, b], home) <= 2 * R) {
          if (!best || a - b > best[0][1] - best[1][1] || (a - b === best[0][1] - best[1][1] && b < best[1][1])) best = [s0, [c, b]];
          break;
        }
      }
    }
    return best;
  }
  function stripSearch(S, E, launchers, rs, re, taken, cols = STRIP_COLS) {
    // launchers: [unit, type, load] の並び。帯ごとに、いちばん北まで受け持てる機を1機ずつ出す
    let made = 0;
    for (const c of cols) {
      if (taken.has(c)) continue;
      let best = null;
      for (const [u, type, load] of launchers) {
        if (readyCount(u, type, load) <= 0) continue;
        const rt = stripRoute(E.unitHex(u), radius(type, true), c, rs, re);
        if (rt && (!best || rt[0][1] - rt[1][1] > best[3][0][1] - best[3][1][1])) best = [u, type, load, rt];
      }
      if (!best) continue;
      const [u, type, load, rt] = best;
      const af = E.formAf("allies", u.id, [{ type, n: 1, load }], { kind: "route", pts: rt, i: 0 }, "high");
      if (af) { af.aiControlled = true; taken.add(c); made++; }
    }
    return made;
  }
  function within(from, tgt, R) {
    const d = G.dist(from, tgt);
    if (d <= R) return tgt;
    const [fx, fy] = G.center(from[0], from[1]), [tx, ty] = G.center(tgt[0], tgt[1]);
    for (let t = R / d; t > 0; t -= 0.02) { const h = G.fromXY(fx + (tx - fx) * t, fy + (ty - fy) * t); if (G.dist(from, h) <= R && G.onMap(h[0], h[1])) return h; }
    return from;
  }

  // ---------- 日本軍のターンの計画 ----------
  function planJapan(S, E) {
    const h = E.hourOf(S.turn), night = E.isNight();
    const kb = S.tfs.KB, vg = S.tfs.VG;
    const usCarriers = knownCarriers(S, "japan", 2);
    const usTfs = knownTfs(S, "japan", 2);
    // 空母の準備
    for (const s of Object.values(S.ships)) if (s.side === "japan" && s.air && !s.sunk) readyAll(S, E, s, (t) => (t === "Zero" && readyCount(s, "Zero", null) < 6 ? null : jpLoad(t)));
    for (const b of Object.values(S.bases)) if (b.side === "japan") readyAll(S, E, b, jpLoad);
    // 索敵（0400・0500 に発進し、0500・0600 から探す）
    if (h === 4 || h === 5 || (h >= 6 && h <= 14 && !usCarriers.length && h % 3 === 0)) {
      const fan = [[0, 20], [1, 18], [-1, 18], [2, 14], [-2, 14]];
      let i = 0;
      for (const id of ["Tone", "Chikuma", "Kongo", "Haruna"]) {
        const s = S.ships[id];
        if (!s || s.sunk || !s.air) continue;
        for (const type of ["Jake", "Pete"]) {
          if (readyCount(s, type) <= 0) continue;
          const tf = S.tfs[s.tf];
          const [dx, dy] = fan[i++ % fan.length];
          const tgt = within([tf.c, tf.r], clampOnMap([tf.c + dx * 6, tf.r + dy]), radius(type, true));
          const af = E.formAf("japan", s.id, [{ type, n: 1 }], { kind: "search", target: tgt }, "high");
          if (af) af.aiControlled = true;
        }
      }
      const sl = S.bases.SL;
      if (h === 4) for (const [tgt, type] of [[[62, 26], "Mavis"], [[70, 22], "Mavis"], [[56, 30], "Emily"], [[66, 32], "Mavis"]]) {
        if (readyCount(sl, type) <= 0) continue;
        const af = E.formAf("japan", "SL", [{ type, n: 1 }], { kind: "search", target: tgt }, "high");
        if (af) af.aiControlled = true;
      }
    }
    // 空母の攻撃隊（昼）：米空母が見つかっていれば米空母。見つかっていなければ、64（見つけていれば）かヘンダーソンを空襲する
    if (!night && h <= 16) {
      const he = S.bases.HE;
      const t64 = knownTfs(S, "japan", 1).find((m) => m.id === "TF64");
      const tgt = usCarriers.length ? usCarriers.sort((a, b) => b.turn - a.turn)[0] : t64 ? t64 : he && !he.off ? { id: "HE", c: he.c, r: he.r } : null;
      if (tgt) for (const s of [S.ships.Shokaku, S.ships.Zuikaku, S.ships.Zuiho]) {
        if (!s || s.sunk) continue;
        const tf = S.tfs[s.tf];
        const d = G.dist([tf.c, tf.r], [tgt.c, tgt.r]);
        launchStrike(S, E, "japan", s, tgt, d, ["Val", "Judy", "Kate"]);
      }
    }
    // 陸の攻撃隊（昼、敵の空母が分かっていて届くとき。今までどおり）
    if (!night && h <= 16 && usCarriers.length) {
      const tgt = usCarriers.sort((a, b) => b.turn - a.turn)[0];
      for (const b of [S.bases.BN, S.bases.RA]) {
        const d = G.dist([b.c, b.r], [tgt.c, tgt.r]);
        launchStrike(S, E, "japan", b, tgt, d, ["Val", "Betty", "Nell", "Kate"]);
      }
    }
    // 上空直衛（昼）
    if (!night || h === 5) for (const s of [S.ships.Shokaku, S.ships.Zuikaku, S.ships.Zuiho]) {
      if (!s || s.sunk) continue;
      const capUp = Object.values(S.afs).filter((a) => a.side === "japan" && a.mission && a.mission.kind === "cap" && a.home === s.id).reduce((t, a) => t + E.afFactors(a), 0);
      const z = readyCount(s, "Zero", null);
      if (capUp < 4 && z > 0) { const af = E.formAf("japan", s.id, [{ type: "Zero", n: Math.min(z, 4 - capUp) }], { kind: "cap", tf: s.tf }, "high"); if (af) af.aiControlled = true; }
    }
    // TF の動き
    if (kb && E.tfAlive(kb)) {
      let goal;
      if (usCarriers.length) {
        const t = usCarriers[0];
        const d = G.dist([kb.c, kb.r], [t.c, t.r]);
        goal = d > 16 ? [t.c, t.r] : d < 10 ? retreatGoal(kb, [t.c, t.r], 2) : null;
      } else {
        // 米空母が見つかるまでは、ヘンダーソンを目指し、攻撃が届く所（Kate の行動半径）まで来たら止まる
        const he = S.bases.HE;
        goal = G.dist([kb.c, kb.r], [he.c, he.r]) > radius("Kate") ? [he.c, he.r] : null;
      }
      planTf(S, E, kb, goal);
      if (vg && E.tfAlive(vg)) planTf(S, E, vg, usCarriers.length ? [usCarriers[0].c, usCarriers[0].r] : [kb.c + 2, kb.r + 4]);
    }
    // 水上部隊：効果のあるものは狙いに行き、損害の程度で帰る。効果のないものは帰る
    const HOME = [37, 13]; // ショートランド
    const HENDERSON = [S.bases.HE.c, S.bases.HE.r];
    // 損害：戦艦か巡洋艦が、耐久の半分以上の命中を受けたら、その艦隊は帰る
    const damaged = (tf) => E.liveShips(tf).some((x) => ["BB", "CA", "CAV", "CL"].includes(x.type) && x.hits * 2 >= x.df);
    // 夕方から夜はヘンダーソンへ入って艦砲射撃、夜明け前から昼は北へ下がる
    const raid = night ? h >= 19 || h <= 1 : h >= 16;
    for (const [id, away] of [["AV", [52, 10]], ["CK", [48, 12]]]) {
      const tf = S.tfs[id]; if (!tf || !E.tfAlive(tf)) continue;
      planTf(S, E, tf, damaged(tf) ? HOME : raid ? HENDERSON : away);
    }
    // 警戒隊（駆逐艦だけ）：艦砲射撃はできないので、前進部隊について行く
    const avs = S.tfs.AVS, av = S.tfs.AV;
    if (avs && E.tfAlive(avs)) planTf(S, E, avs, av && E.tfAlive(av) ? [av.c, av.r] : HOME);
    // 由良隊：砲撃力が小さく艦砲射撃の効果がないので、ショートランドへ帰る
    const yu = S.tfs.YU;
    if (yu && E.tfAlive(yu)) planTf(S, E, yu, HOME);
    // 前衛部隊も、損害を受けたら帰る
    if (vg && E.tfAlive(vg) && damaged(vg)) planTf(S, E, vg, HOME);
  }
  function launchStrike(S, E, side, u, tgt, d, bomberTypes) {
    const els = [];
    let maxR = Infinity;
    for (const type of bomberTypes) {
      const load = side === "japan" ? jpLoad(type) : usLoad(type);
      const n = readyCount(u, type, load);
      if (n > 0 && radius(type) >= d) { els.push({ type, n, load }); maxR = Math.min(maxR, radius(type)); }
    }
    if (!els.length) return;
    const fighter = side === "japan" ? "Zero" : "Wildcat";
    const fz = readyCount(u, fighter, null);
    const esc = fighter && radius(fighter) >= d ? Math.floor(fz / 2) : 0;
    // 急降下爆撃機と雷撃機は別の AF（高度がちがう）
    const dive = els.filter((e) => e.load !== "T"), torp = els.filter((e) => e.load === "T");
    const mission = { kind: "strike", targetId: tgt.id, hex: [tgt.c, tgt.r], isStrike: true };
    if (dive.length) { const af = E.formAf(side, u.id, dive.concat(esc ? [{ type: fighter, n: Math.ceil(esc / 2) }] : []), Object.assign({}, mission), "low"); if (af) { af.aiControlled = true; af.strikeGroup = true; af.climbLater = true; } }
    if (torp.length) { const af = E.formAf(side, u.id, torp.concat(esc ? [{ type: fighter, n: Math.floor(esc / 2) }] : []), Object.assign({}, mission), "low"); if (af) { af.aiControlled = true; af.strikeGroup = true; } }
  }
  function clampOnMap([c, r]) {
    c = Math.max(1, Math.min(77, c)); r = Math.max(1, Math.min(42, r));
    return [c, r];
  }

  // ---------- 米軍の方針（優先の順） ----------
  // 1. ヘンダーソン飛行場の守りが第一
  // 2. 目標は、近づいてくる戦艦（大型艦）と、それを邪魔する敵の空母。この2つは同じ重さ
  //    同じ重さの中では、ヘンダーソンに近いものから
  // 3. 敵は北西か北から来る。そちらを索敵して見張り、見つけたら叩く
  const HE_POS = (S) => [S.bases.HE.c, S.bases.HE.r];
  function isThreat(m) {
    const i = m.info || {};
    if (hasCarrier(m)) return true;
    if (/大型艦 *[1-9]|戦艦/.test(m.bestText || "")) return true;
    if (i.carriers) return true;
    if (i.cats && (i.cats.大型艦 > 0 || i.cats.空母 > 0)) return true;
    return /大型艦|空母/.test(i.text || "");
  }
  // 攻撃の目標：届くものの中から、脅威（戦艦・空母）を先に、ヘンダーソンに近い順
  function daylightStrike(S, E, d, types) {
    const mf = Math.min(...types.map((t) => PLANES[t].mf));
    const go = Math.ceil(d / mf), back = Math.ceil((2 * d) / mf) + 1;
    return !E.isNight(S.turn) && !E.isNight(S.turn + go) && !E.isNight(S.turn + back);
  }
  // 空母の確かめの索敵：空母がいると分かった艦隊を、このターン見ていなければ、最後に見た所へ索敵機を出す。何度でも
  function recheckCarriers(S, E, launchers) {
    if (E.isNight()) return;
    // 空母のいる艦隊と、中身がまだ分からない艦隊を、もう一度確かめに行く
    const unknown = (m) => !/空母 *\d|大型艦 *\d|小型艦 *\d|空母・|大型艦・|小型艦・|空母がいる|大型艦がいる/.test(`${(m.info && m.info.text) || ""} ${m.bestText || ""}`);
    const alive = (m) => !(S.tfs[m.id] && !E.tfAlive(S.tfs[m.id]));
    const cvs = knownCvForever(S, E).concat(knownTfs(S, "allies", Infinity).filter((m) => unknown(m) && alive(m) && !hasCarrier(m))).filter((m) => m.turn < S.turn);
    for (const m of cvs) {
      const at = [m.c, m.r];
      const going = Object.values(S.afs).some((a) => a.side === "allies" && a.onMap && a.mission && a.mission.kind === "search" && a.mission.target && G.dist(a.mission.target, at) <= 2 && G.dist([a.c, a.r], at) <= E.afMf(a));  // 次のターンに着く機だけ
      if (going) continue;
      const opts = [];
      for (const [u, type, load] of launchers) {
        if (!u || u.sunk || readyCount(u, type, load) <= 0) continue;
        const h = E.unitHex(u);
        const d = G.dist(h, at);
        if (d <= radius(type, true)) opts.push([d, u, type, load, h]);
      }
      opts.sort((a, b) => a[0] - b[0]);
      if (!opts.length) continue;
      const [, u, type, load] = opts[0];
      const af = E.formAf("allies", u.id, [{ type, n: 1, load }], { kind: "search", target: at }, load ? "low" : "high");
      if (af) { af.aiControlled = true; if (load) af.climbLater = true; E.log(`${E.afName(af)} が、${hasCarrier(m) ? "空母の艦隊" : "中身の分からない艦隊"}をもう一度確かめに向かう`, "allies", "air"); }
    }
  }
  function usTarget(S, from, maxAge, reach, E, onlyCv = false) {
    const he = HE_POS(S);
    // 敵の空母が見つかるまでは、攻撃しない。見つかったら、空母を先に狙う（届く空母がいなければ、大型艦のいる艦隊）
    if (!knownCvForever(S, E).length) return null;
    const inReach = knownTfs(S, "allies", maxAge).filter((m) => G.dist(from, [m.c, m.r]) <= reach);
    const cv = inReach.filter(hasCarrier);
    const pool = cv.length || onlyCv ? cv : inReach.filter(isThreat);
    pool.sort((a, b) => G.dist(he, [a.c, a.r]) - G.dist(he, [b.c, b.r]) || b.turn - a.turn);
    return pool[0] || null;
  }

  // ---------- 連合軍（プレイヤー以外）のターンの計画 ----------
  function planAlliesSupport(S, E) {
    const h = E.hourOf(S.turn), night = E.isNight();
    for (const b of Object.values(S.bases)) if (b.side === "allies") readyAll(S, E, b, (t) => (t === "Wildcat" || t === "P-39" || t === "P-40" ? null : usLoad(t)));
    // 敵の空母が見つかるまでは全力で索敵：カタリナは使えるものを何時でも、B-17 も昼は帯をなぞる
    const noCvYet = !knownCvForever(S, E).length;
    if (noCvYet && !night && S.bases.ES && !S.bases.ES.off) stripSearch(S, E, [[S.bases.ES, "B-17", null]], 22, 0, new Set());
    // カタリナの索敵：0300 に1回目、0700 に同じ帯を時間をずらしてもう一度なぞる（空母が見つかるまでは何時でも）
    if (h === 3 || h === 7 || noCvYet) {
      // カタリナは遠くの帯（北の半分、12行から0行）を、5ヘクスおきにすき間なく受け持つ
      const b = S.bases.ES;
      // エスピリトゥサントから、北から北西へ斜めにまっすぐ飛ぶ（道の全部が新しく探す所になる）。
      // 行き先は届くいちばん遠い所で、行き先どうしを5ヘクス以上あける（日本の艦隊が来るあたりに近いものから）
      if (b && !b.off) {
        const home = [b.c, b.r], R = radius("Catalina", true);
        const arc = [];
        for (let c = 1; c <= 76; c++) for (let r = 1; r <= 24; r++) if (G.dist(home, [c, r]) === R) arc.push([c, r]);
        arc.sort((x, y) => G.dist(x, [55, 10]) - G.dist(y, [55, 10]));
        const used = Object.values(S.afs).filter((a) => a.side === "allies" && a.home === "ES" && a.mission && a.mission.kind === "search").map((a) => a.mission.target);
        for (const tgt of arc) {
          if (readyCount(b, "Catalina", null) <= 0) break;
          if (used.some((u) => G.dist(u, tgt) < 5)) continue;
          const af = E.formAf("allies", "ES", [{ type: "Catalina", n: 1 }], { kind: "search", target: tgt }, "high");
          if (!af) break;
          af.aiControlled = true; used.push(tgt);
        }
      }
    }
    // ヘンダーソンのドーントレス：西の帯（48・53。サンタイサベル島の北）を、朝5時から昼の間2時間ごとになぞる
    if (!night && h >= 5 && h <= 16 && (h % 2 === 1 || noCvYet)) {
      const he = S.bases.HE;
      // 見張りの線：ヘンダーソンの北11ヘクスに東西の線を引き、2つに分けて1機ずつ行ったり来たりなぞる（北から下りてくる艦隊は必ず横切る）
      if (he && !he.off) {
        const rr = he.r - 11, R = radius("Dauntless", true);
        for (const seg of [[[he.c - 7, rr], [he.c, rr]], [[he.c, rr], [he.c + 7, rr]]]) {
          if (readyCount(he, "Dauntless", null) <= 0) break;
          let [a, z] = seg;
          // 燃料に収まるまで、線の端を縮める
          while (G.dist([he.c, he.r], a) + G.dist(a, z) + G.dist(z, [he.c, he.r]) > 2 * R && G.dist(a, z) > 2) a = [a[0] + Math.sign(z[0] - a[0]), a[1]];
          const af = E.formAf("allies", "HE", [{ type: "Dauntless", n: 1, load: null }], { kind: "route", pts: [a, z], i: 0 }, "high");
          if (af) af.aiControlled = true;
        }
      }
    }
    // 空母を見つけたら、確かめの索敵を何度も出す（カタリナ）
    recheckCarriers(S, E, [[S.bases.ES, "Catalina", null], [S.bases.NC, "Catalina", null]]);
    // B-17 とヘンダーソンの攻撃（昼。着くときも帰るときも明るい時間だけ）
    const jp = knownTfs(S, "allies", 1);
    if (!night && jp.length) {
      for (const bid of ["ES", "HE"]) {
        const b = S.bases[bid];
        const types = bid === "ES" ? ["B-17"] : ["Dauntless"];
        const tgt = usTarget(S, [b.c, b.r], 1, Math.max(...types.map(radius)), E);
        if (!tgt) continue;
        const d = G.dist([b.c, b.r], [tgt.c, tgt.r]);
        if (!daylightStrike(S, E, d, types)) continue;
        launchStrike(S, E, "allies", b, tgt, d, types);
      }
    }
    // ヘンダーソンの上空直衛（昼）
    if (!night) {
      const he = S.bases.HE;
      const up = Object.values(S.afs).filter((a) => a.side === "allies" && a.home === "HE" && a.mission && a.mission.kind === "goto").reduce((t, a) => t + E.afFactors(a), 0);
      const w = readyCount(he, "Wildcat", null);
      if (up < 4 && w > 0) { const af = E.formAf("allies", "HE", [{ type: "Wildcat", n: Math.min(w, 4) }], { kind: "goto", hex: [he.c, he.r] }, "high"); if (af) af.aiControlled = true; }
    }
    // 第64任務部隊：空母のいない、大型艦（戦艦・巡洋艦）のいる敵の艦隊を見つけたら、そこへ向かう。
    // 駆逐艦だけの小さい艦隊には向かわない。いくつもあれば近いほう。見失っても最後に見た場所へ
    const t64 = S.tfs.TF64;
    if (t64 && E.tfAlive(t64) && !followOrder(S, E, t64)) {
      // 第64任務部隊：昼はヘンダーソンから遠く（サンクリストバル島の南南西）で待ち、夜はヘンダーソンと同じヘクスで待ち伏せする
      // （敵はヘンダーソンのヘクスへ入って艦砲射撃をするので、そこにいれば水上戦闘になる）。日が暮れるまでに着くよう、早めに戻り始める
      const he = S.bases.HE, STATION = [he.c, he.r], AWAY = [56, 28];
      const h64 = E.hourOf(S.turn);
      const back = G.path([t64.c, t64.r], STATION, (cc, rr, dd) => G.shipCanEnter(cc, rr, dd), 80);
      const turnsBack = Math.ceil((back ? back.length : 0) / Math.max(1, Math.min(2, E.tfMf(t64)))) + 1;
      const goHome = E.isNight() || (h64 >= 6 && 19 - h64 <= turnsBack);
      const goal64 = goHome ? STATION : AWAY;
      planTf(S, E, t64, t64.c === goal64[0] && t64.r === goal64[1] ? null : goal64);
      // 昼は、ヘンダーソンの戦闘機を64の上に上げて守る（4機まで）
      if (!E.isNight() && he && !he.off) {
        const up = Object.values(S.afs).filter((a) => a.side === "allies" && a.mission && a.mission.kind === "cap" && a.mission.tf === "TF64").reduce((x, a) => x + E.afFactors(a), 0);
        for (const type of ["Wildcat", "P-39"]) {
          const n = Math.min(readyCount(he, type, null), 4 - up);
          if (n <= 0 || G.dist([he.c, he.r], [t64.c, t64.r]) > radius(type)) continue;
          const af = E.formAf("allies", "HE", [{ type, n }], { kind: "cap", tf: "TF64" }, "high");
          if (af) { af.aiControlled = true; break; }
        }
      }
    }
    const th = S.tfs.TFH;
    if (th && E.tfAlive(th) && !followOrder(S, E, th)) th.plan = [];
  }

  // プレイヤーが味方の部隊に出した命令（近づけ・逃げろ・待て・行け）。命令がなければ false
  function followOrder(S, E, tf) {
    const o = S.supportOrders && S.supportOrders[tf.id];
    if (!o) return false;
    if (o.kind === "hold") { tf.plan = []; return true; }
    if (o.kind === "goto") { if (tf.c === o.hex[0] && tf.r === o.hex[1]) { delete S.supportOrders[tf.id]; E.log(`${tf.name} は命じられた場所に着いた`, "allies", "info"); tf.plan = []; return true; } planTf(S, E, tf, o.hex); return true; }
    if (o.kind === "approach") {
      const m = S.memory.allies[o.id];
      if (!m) { tf.plan = []; return true; }
      planTf(S, E, tf, [m.c, m.r]); return true;
    }
    if (o.kind === "withdraw") {
      const enemies = Object.values(S.memory.allies).filter((m) => m.kind === "TF" && S.turn - m.turn <= 6);
      enemies.sort((a, b) => G.dist([tf.c, tf.r], [a.c, a.r]) - G.dist([tf.c, tf.r], [b.c, b.r]));
      if (enemies[0]) planTf(S, E, tf, retreatGoal(tf, [enemies[0].c, enemies[0].r], 2));
      else planTf(S, E, tf, [70, 38]);
      return true;
    }
    return false;
  }

  // ---------- 見るだけのモードの米空母部隊（仮の動き） ----------
  // 日本軍と同じ考え方：朝に北へ索敵、日本の空母が分かって届けば攻撃隊、昼は上空直衛、空母とは10〜16ヘクスの間合い
  // 米空母の動き：1ヘクスずつ選ぶ。決まり（先のものほど強い）
  //  1. 飛ばした飛行機（この部隊の空母から出て飛んでいるもの）から離れない
  //  2. 味方の航空の届く範囲（ヘンダーソン・エスピリトゥサントの陸の飛行機が行って帰れる範囲）から出ない
  //  3. その中で、行き先へいちばん近づく向きへ進む。止まらない
  function airCover(S, E, hex) {
    for (const bid of ["HE", "ES"]) {
      const b = S.bases[bid];
      if (!b || b.off) continue;
      const types = [...new Set([...(b.air.ready || []).map((g) => g.type), ...Object.keys(b.air.rd || {}), ...Object.keys(b.air.jl || {})])].filter((t) => PLANES[t] && !["Catalina"].includes(t));
      const R = Math.max(0, ...types.map((t) => radius(t)), bid === "HE" ? radius("Dauntless") : radius("B-17"));
      if (G.dist([b.c, b.r], hex) <= R) return true;
    }
    return false;
  }
  function planCarrierTf(S, E, tf, goal) {
    const mf = Math.min(E.tfMf(tf), E.carriersOf(tf).length ? 1 : 2); // 空母の艦隊は、いつも1ターンに1ヘクスまで
    tf.plan = [];
    if (mf <= 0 || !goal) return;
    const mine = new Set(E.carriersOf(tf).map((x) => x.id));
    const flying = Object.values(S.afs).filter((a) => a.side === "allies" && a.onMap && mine.has(a.home) && !(a.mission && a.mission.kind === "cap"));
    let [c, r] = [tf.c, tf.r];
    for (let i = 0; i < mf; i++) {
      const opts = [];
      for (let d = 1; d <= 6; d++) {
        if (!G.shipCanEnter(c, r, d)) continue;
        const n = G.step(c, r, d);
        // 飛ばした飛行機が帰れなくなるほどは離れない（残りの燃料で届く距離より、1ターン分の余裕を残す）
        const away = flying.reduce((t, a) => t + (G.dist(n, [a.c, a.r]) > reach(S, E, a) - E.afMf(a) ? 1 : 0), 0);
        const p = G.path(n, goal, (cc, rr, dd) => G.shipCanEnter(cc, rr, dd), 80);
        opts.push([away, p ? p.length : 99, d, n]);
      }
      if (!opts.length) break;
      opts.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      tf.plan.push(opts[0][2]);
      [c, r] = opts[0][3];
    }
  }
  function planAlliesCarriers(S, E) {
    const h = E.hourOf(S.turn), night = E.isNight();
    const carriers = Object.values(S.ships).filter((s) => s.side === "allies" && s.air && !s.sunk && S.tfs[s.tf] && S.tfs[s.tf].player);
    for (const s of carriers) readyAll(S, E, s, (t) => (t === "Wildcat" ? null : usLoad(t)));
    const threats = knownTfs(S, "allies", 2).filter(isThreat);
    // 索敵：敵の空母を前に見つけていたら、最後に見つけた場所を中心に探す。見つけていなければ北と北西を見張る
    // （0500、昼に脅威が分からなければ2時間ごと）
    const lastCv = knownCvForever(S, E).sort((a, b) => b.turn - a.turn)[0];
    if (h === 5 || (!night && (!lastCv || (h % 2 === 1 && !threats.length)))) {
      // 敵の空母を見つけていなければ、近くの帯（南の半分、22行から10行）を、5ヘクスおきにすき間なく受け持つ
      // 2時間ごとに同じ帯をなぞり直す。西の帯（48・53）はヘンダーソンが受け持つ
      if (!lastCv) stripSearch(S, E, carriers.flatMap((s) => [[s, "Dauntless", null], [s, "Dauntless", "AP"]]), 22, 0, new Set(), [58, 63, 68, 73]);
      // 敵の空母を前に見つけていたら、その場所のまわりを探す
      const fan = lastCv ? [[0, 0], [-4, -2], [4, -2], [-4, 3], [4, 3], [0, -5]] : [];
      let i = 0;
      for (const s of carriers) {
        const tf = S.tfs[s.tf];
        for (let k = 0; k < 3 && i < fan.length; k++) {
          const n = readyCount(s, "Dauntless", "AP") > 0 ? ["Dauntless", "AP"] : readyCount(s, "Dauntless", null) > 0 ? ["Dauntless", null] : null;
          if (!n) break;
          const [dx, dy] = fan[i++];
          const base = lastCv ? [lastCv.c, lastCv.r] : [tf.c, tf.r];
          const af = E.formAf("allies", s.id, [{ type: n[0], n: 1, load: n[1] }], { kind: "search", target: within([tf.c, tf.r], clampOnMap([base[0] + dx, base[1] + dy]), radius(n[0], true)) }, n[1] ? "low" : "high");
          if (af) { af.aiControlled = true; if (n[1]) af.climbLater = true; }
        }
      }
    }
    // 空母を見つけたら、確かめの索敵を何度も出す（ドーントレス）
    recheckCarriers(S, E, carriers.flatMap((s) => [[s, "Dauntless", "AP"], [s, "Dauntless", null]]));
    // 攻撃隊（昼。着くときも帰るときも明るい時間だけ）
    if (!night) {
      for (const s of carriers) {
        const tf = S.tfs[s.tf];
        // 空母の攻撃隊は、空母のいる艦隊だけを攻撃する。ほかはしない
        const tgt = usTarget(S, [tf.c, tf.r], 1, Math.max(radius("Dauntless"), radius("Avenger")), E, true);
        if (!tgt) continue;
        const d = G.dist([tf.c, tf.r], [tgt.c, tgt.r]);
        if (!daylightStrike(S, E, d, ["Dauntless", "Avenger"])) continue;
        launchStrike(S, E, "allies", s, tgt, d, ["Dauntless", "Avenger"]);
      }
    }
    // 上空直衛（昼、空母ごとに F 4 まで）
    if (!night || h === 5) for (const s of carriers) {
      const up = Object.values(S.afs).filter((a) => a.side === "allies" && a.mission && a.mission.kind === "cap" && a.home === s.id).reduce((t, a) => t + E.afFactors(a), 0);
      const w = readyCount(s, "Wildcat", null);
      if (up < 4 && w > 0) { const af = E.formAf("allies", s.id, [{ type: "Wildcat", n: Math.min(w, 4 - up) }], { kind: "cap", tf: s.tf }, "high"); if (af) af.aiControlled = true; }
    }
    // 艦隊の動き
    for (const tf of Object.values(S.tfs)) {
      if (!tf.player || !E.tfAlive(tf)) continue;
      // 空母は止まらない（止まれば潜水艦に狙われる）。行ったり来たりもしない。
      // 史実どおり、まずサンタクルーズ諸島の北へ出て、そこから日本艦隊が来る北西へ進み続ける。
      // 空母か戦艦のいる敵の艦隊が分かれば、そちらへ向かい、攻撃の届く距離（10〜13ヘクス）を保って動き続ける
      // まずサンタクルーズ諸島の北、そこから北西へ。範囲の端に来たら、端に沿って回る（同じ所へは戻らない）
      // 敵の空母が見つかるまでは、サンタクルーズ諸島の北へ出て、そこを中心に半径3ヘクスの輪を回り続ける（止まらない、行ったり来たりしない、ひとりで突き進まない）
      const CENTER = [70, 20], RAD = 3;
      const ring = [];
      { let h = CENTER; for (let i = 0; i < RAD; i++) h = G.step(h[0], h[1], 5);
        for (let d = 1; d <= 6; d++) for (let i = 0; i < RAD; i++) { h = G.step(h[0], h[1], d); ring.push(h); } }
      const advance = () => {
        if (!tf.onRing && G.dist([tf.c, tf.r], CENTER) > RAD) return CENTER;
        tf.onRing = true;
        let bi = 0; ring.forEach((h, i) => { if (G.dist([tf.c, tf.r], h) < G.dist([tf.c, tf.r], ring[bi])) bi = i; });
        return ring[(bi + 3) % ring.length];
      };
      let goal;
      // 敵の空母は、見つけてから6ターンの間は覚えておく（その間は北の輪へ戻らない）
      const t = knownCvForever(S, E).sort((a, b) => b.turn - a.turn)[0] || null;
      const mine = new Set(E.carriersOf(tf).map((x) => x.id));
      // 発艦が空母の最小の発着能力を超えるターンは、風上へ1ヘクス動く（6.10）
      const launched = E.carriersOf(tf).some((cv) => {
        const n = Object.values(S.afs).filter((a) => a.side === "allies" && a.formed && a.home === cv.id).reduce((x, a) => x + a.els.reduce((y, e) => y + e.n, 0), 0);
        return n > E.unitLf(cv)[1];
      });
      const up = E.upwindDir(tf);
      const launchMove = launched && E.tfMf(tf) > 0 && G.shipCanEnter(tf.c, tf.r, up) ? [up] : [];
      // 敵の空母が見つかるまでは動かない（発艦のときだけ動く）
      if (!t) { tf.plan = launchMove; continue; }
      // 攻撃隊が戻るまでは動かない
      const strikeOut = Object.values(S.afs).some((a) => a.side === "allies" && mine.has(a.home) && (a.strikeGroup || (a.mission && a.mission.isStrike)));
      if (strikeOut) { tf.plan = []; continue; }
      if (launchMove.length) { tf.plan = launchMove; continue; }
      // 敵の空母を見つけたら近づく。ただし近づきすぎない（13ヘクスより遠ければ近づき、10ヘクスより近ければ離れ、その間なら止まる）
      const d = G.dist([tf.c, tf.r], [t.c, t.r]);
      goal = d > 13 ? [t.c, t.r] : d < 10 ? retreatGoal(tf, [t.c, t.r], 2) : null;
      // 夜は、最後に敵に見つかった（接触を受けた）場所から離れる
      if (night) {
        const seenAt = S.memory.japan && S.memory.japan[tf.id];
        if (seenAt && seenAt.c !== undefined) { const g = retreatGoal(tf, [seenAt.c, seenAt.r], 3); if (g) goal = g; }
      }
      planCarrierTf(S, E, tf, goal);
    }
  }

  // ---------- 航空移動の前の命令の見直し ----------
  function airOrdersJapan(S, E) {
    for (const af of Object.values(S.afs)) {
      if (af.side !== "japan" || !af.aiControlled) continue;
      // 攻撃隊は、発進の次のターンから高高度へ（急降下）
      if (af.climbLater && af.launched !== null && af.launched < S.turn) { af.alt = "high"; af.climbLater = false; }
      // 索敵機は空母を見つけたら触接する
      if (af.mission && af.mission.kind === "search" && !E.isNight()) {
        const seen = Object.entries(S.seen.japan).find(([id, v]) => v.kind === "TF" && v.cond >= 2 && G.dist(G.parse(v.hex), [af.c, af.r]) <= 2);
        if (seen) { af.mission = { kind: "goto", hex: G.parse(seen[1].hex) }; af.wantShadow = seen[0]; }
      }
    }
  }
  function airOrdersAllies(S, E) {
    for (const af of Object.values(S.afs)) {
      if (af.side !== "allies") continue;
      if (af.climbLater && af.launched !== null && af.launched < S.turn) { af.alt = "high"; af.climbLater = false; }
    }
  }

  return {
    applyOrders(S, E) { for (const id of ["TF64", "TFH"]) { const tf = S.tfs[id]; if (tf && E.tfAlive(tf)) followOrder(S, E, tf); } },
    afDestination, attackPlan, wantsSurface, wantsBombard, knownCarriers, knownTfs, radius, readyCount,
    planTurn(S, E, who) { if (who === "japan") planJapan(S, E); else if (who === "allies-carriers") planAlliesCarriers(S, E); else planAlliesSupport(S, E); },
    airOrders(S, E, who) { if (who === "japan") airOrdersJapan(S, E); else airOrdersAllies(S, E); },
  };
})();
if (typeof module !== "undefined") module.exports = AI;
