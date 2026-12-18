// 画面。海図に味方の位置と航跡、見つけた敵の印（番号つき）を出し、右の欄で命令する。
"use strict";
(() => {
  const E = ENGINE, G = GEO;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const PS = "allies";
  const HEX = 28; // 画面の地図での1ヘクスの長さ（点）
  const AB = { F: "Wildcat", B: "Dauntless", T: "Avenger" };
  const ABS = ["F", "B", "T"];
  const ld = (l) => (l ? LOAD_JA[l] : "");
  let zoom = 0.7;
  let pick = null; // 地図で選ぶときの関数 (c, r) => void
  let hover = null;
  let reportFrom = 0;
  let busy = false;
  let flashId = null; // 地図で光らせる敵
  let panel = null; // いまの命令の欄（地図から切り替えに使う）
  let preview = null; // 索敵の線の下見
  const searchRange = () => AI.radius("Dauntless", true);

  // ---------- 地図 ----------
  const cv = $("overlay"), ctx = cv.getContext("2d");
  const off = document.createElement("canvas"); off.width = 2000; off.height = 1457;
  const octx = off.getContext("2d");
  let showTrack = true;
  const px = (c, r) => { const [x, y] = G.center(c, r); return [x / 2, y / 2]; };
  // 地図の範囲（これより外は見せない）
  const MAP_X0 = 48, MAP_Y0 = 112, MAP_X1 = 1952, MAP_Y1 = 1330;
  function setZoom(z) {
    zoom = Math.max(0.35, Math.min(2.5, z));
    for (const el of [$("mapimg"), cv]) { el.style.width = 2000 * zoom + "px"; el.style.height = 1457 * zoom + "px"; }
  }
  function evXY(ev) {
    const rect = cv.getBoundingClientRect();
    return [((ev.clientX - rect.left) / rect.width) * 2000, ((ev.clientY - rect.top) / rect.height) * 1457];
  }
  const hexAt = (ev) => { const [x, y] = evXY(ev); return G.fromXY(x * 2, y * 2); };
  const timeShort = (t) => { const tt = E.timeText(t); const m = tt.match(/(\d+)日 (\d+)/); return m ? `${m[1]}日${m[2]}` : tt; };
  // 艦隊は前の印も残す。編隊はすぐ動くので、いちばん新しい印だけ（1時間前まで）
  const marks = () => {
    const all = (E.S.marks || []).filter((m) => !m.erased);
    const lastAf = {};
    for (const m of all) if (m.kind === "AF" && (!lastAf[m.id] || lastAf[m.id].turn <= m.turn)) lastAf[m.id] = m;
    // 艦隊は、いちばん新しい接触から2時間たったら消す。夜は、そのターンと前のターンに接触したものだけ残す
    const lastTf = {};
    for (const m of all) if (m.kind === "TF" && (!lastTf[m.id] || lastTf[m.id].turn <= m.turn)) lastTf[m.id] = m;
    const keep = E.isNight && E.isNight() ? 1 : 2;
    return all.filter((m) => (m.kind === "TF" && E.S.turn - lastTf[m.id].turn <= keep) || (m.kind === "AF" && lastAf[m.id] === m && E.S.turn - m.turn <= 1));
  };
  function latestMarks() {
    const by = {};
    for (const m of marks()) if (!by[m.id] || by[m.id].turn <= m.turn) by[m.id] = m;
    return by;
  }
  // 雲を描く部品（位置から決まる乱れ。ターンごとにちらつかない）
  const hash = (a, b, i) => { let h = (a * 73856093) ^ (b * 19349663) ^ (i * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function puff(x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function hexPath(c, r) { const [x, y] = px(c, r); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i; ctx.lineTo(x + 16 * Math.cos(a), y + 16 * Math.sin(a)); } ctx.closePath(); }
  const playerTfsAll = () => Object.values(E.S.tfs).filter((t) => t.player && E.tfAlive(t));
  function draw() {
    const S = E.S;
    ctx.clearRect(0, 0, 2000, 1457);
    if (!S) return;
    ctx.save(); ctx.beginPath(); ctx.rect(MAP_X0, MAP_Y0, MAP_X1 - MAP_X0, MAP_Y1 - MAP_Y0); ctx.clip();
    // 地名
    ctx.font = "12px sans-serif"; ctx.textAlign = "center"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(241,232,212,0.9)"; ctx.fillStyle = "#5a4628";
    if (/chart\.webp/.test($("mapimg").getAttribute("src") || "")) for (const [n, c, r] of G.PLACES) { const [x, y] = px(c, r); const t = n.replace(/（.*）/, ""); ctx.strokeText(t, x, y + 22); ctx.fillText(t, x, y + 22); }
    ctx.textAlign = "left";
    // 雲と嵐：地図全体に、ヘクスどおりに描く
    if (!(S.options && S.options.noWx)) {
      for (let c = 0; c <= 80; c++) for (let r = 0; r <= 45; r++) {
        if (!G.onMap(c, r)) continue;
        const storm = E.inStorm(c, r), cloud = E.inCloud(c, r);
        if (!storm && !cloud) continue;
        hexPath(c, r); ctx.fillStyle = storm ? "rgba(25,28,42,0.45)" : "rgba(110,120,140,0.28)"; ctx.fill();
      }
    }
    // 空母の索敵範囲（燃料の半分）
    for (const tf of Object.values(S.tfs)) {
      if (!tf.player || !E.tfAlive(tf) || !E.carriersOf(tf).length) continue;
      const [x, y] = px(tf.c, tf.r);
      ctx.strokeStyle = "rgba(40,90,170,0.4)"; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(x, y, searchRange() * HEX, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    // 索敵の線の下見
    if (preview) {
      ctx.strokeStyle = "rgba(255,80,80,0.95)"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]);
      for (const pts of preview.lines) { ctx.beginPath(); const [x0, y0] = px(...preview.from); ctx.moveTo(x0, y0); for (const p of pts) { const [x, y] = px(...p); ctx.lineTo(x, y); } ctx.stroke(); }
      ctx.setLineDash([]);
    }
    // 基地
    for (const b of Object.values(S.bases)) {
      if (b.off) continue;
      const [x, y] = px(b.c, b.r);
      ctx.fillStyle = b.side === PS ? "#2a5db0" : "#b03030";
      ctx.fillRect(x - 4, y - 4, 8, 8);
    }
    // 味方の航跡（「航跡を消す」で隠せる）
    if (showTrack) for (const [id, pts] of Object.entries(S.track || {})) {
      const tf = S.tfs[id]; if (!tf) continue;
      const all = pts.map((p) => px(p[0], p[1])).concat(E.tfAlive(tf) ? [px(tf.c, tf.r)] : []);
      ctx.strokeStyle = tf.player ? "rgba(25,80,180,0.85)" : "rgba(80,110,150,0.6)"; ctx.lineWidth = tf.player ? 2.5 : 1.5;
      ctx.beginPath(); all.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    // 味方の編隊（飛んできた経路を点線で）
    for (const af of Object.values(S.afs)) {
      if (af.side !== PS || !af.onMap || !af.trail || af.trail.length < 2) continue;
      ctx.strokeStyle = af.aiControlled ? "rgba(111,143,176,0.8)" : "rgba(31,95,191,0.85)"; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); af.trail.forEach(([c, r], i) => { const [x, y] = px(c, r); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
    }
    const ownAfAt = [];
    for (const af of Object.values(S.afs)) {
      if (af.side !== PS || !af.onMap) continue;
      let [x, y] = px(af.c, af.r);
      { // 同じ場所に味方の編隊や基地があれば、少しずらして、細い線で本当の場所とつなぐ
        const [x0, y0] = [x, y];
        const used = ownAfAt.concat(Object.values(S.bases).filter((b) => !b.off).map((b) => px(b.c, b.r)));
        const near = (a, b) => used.some(([tx, ty]) => (tx - a) ** 2 + (ty - b) ** 2 < 16 * 16);
        for (let k = 0; k < 12 && near(x, y); k++) { const ang = Math.PI / 4 + (k % 6) * (Math.PI / 3), d = 16 + 8 * Math.floor(k / 6); x = x0 + d * Math.cos(ang); y = y0 + d * Math.sin(ang); }
        if (x !== x0 || y !== y0) { ctx.strokeStyle = "rgba(31,95,191,0.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); }
        ownAfAt.push([x, y]);
      }
      // 索敵機は青い縁取りの白、攻撃隊などは青一色
      const isSearch = af.mission && (af.mission.kind === "search" || af.mission.kind === "route");
      const blue = af.aiControlled ? "#6f8fb0" : "#1f5fbf";
      ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath();
      if (isSearch) { ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.strokeStyle = blue; ctx.lineWidth = 2; ctx.stroke(); }
      else { ctx.fillStyle = blue; ctx.fill(); }
      ctx.fillStyle = blue;
      ctx.font = "10px sans-serif"; ctx.fillText(af.id, x + 8, y - 4);
    }
    // 見つけた敵の印（同じ敵は線でつなぐ。新しいものは赤い丸、前のものは色を変える）
    const groups = {};
    for (const m of marks()) (groups[m.id] = groups[m.id] || []).push(m);
    // 重なる印（基地・ほかの敵の丸や三角）があれば、いちばん新しい印を少しずらして描き、細い線で本当の場所とつなぐ
    const etaken = Object.values(S.bases).filter((b) => !b.off).map((b) => px(b.c, b.r)).concat(ownAfAt);
    const shiftAt = {};
    for (const list of Object.values(groups)) {
      const m = list.reduce((a, b) => (b.turn >= a.turn ? b : a));
      let [x, y] = px(m.c, m.r); const [x0, y0] = [x, y];
      const near = (a, b) => etaken.some(([tx, ty]) => (tx - a) ** 2 + (ty - b) ** 2 < 22 * 22);
      for (let k = 0; k < 12 && near(x, y); k++) { const ang = Math.PI * 3 / 4 + (k % 6) * (Math.PI / 3), d = 22 + 10 * Math.floor(k / 6); x = x0 + d * Math.cos(ang); y = y0 + d * Math.sin(ang); }
      etaken.push([x, y]);
      if (x !== x0 || y !== y0) shiftAt[m.id] = [x0, y0, x, y];
    }
    for (const list of Object.values(groups)) {
      list.sort((a, b) => a.turn - b.turn);
      if (list.length > 1) {
        ctx.strokeStyle = "rgba(190,40,40,0.6)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        ctx.beginPath(); list.forEach((m, i) => { const [x, y] = px(m.c, m.r); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
      }
      list.forEach((m, i) => {
        let [x, y] = px(m.c, m.r);
        const last = i === list.length - 1;
        if (last && shiftAt[m.id]) { const [x0, y0, x1, y1] = shiftAt[m.id]; ctx.strokeStyle = "rgba(190,40,40,0.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); x = x1; y = y1; }
        const rad = m.kind === "TF" ? (last ? 11 : 8) : (last ? 8 : 6);
        // 艦隊は丸、編隊（飛行機）は三角
        const shape = () => { ctx.beginPath(); if (m.kind === "TF") ctx.arc(x, y, rad, 0, Math.PI * 2); else { const k = rad * 1.35; ctx.moveTo(x, y - k); ctx.lineTo(x + k, y + k * 0.75); ctx.lineTo(x - k, y + k * 0.75); ctx.closePath(); } };
        // 敵の編隊：爆弾・魚雷を積んだ機が見えたら塗りつぶし（攻撃隊）、そうでなければ縁取りだけ（索敵機など）
        const hollow = m.kind === "AF" && !m.bombers;
        if (last && hollow) { ctx.fillStyle = "#ffffff"; shape(); ctx.fill(); ctx.strokeStyle = "#e07020"; ctx.lineWidth = 2; ctx.stroke(); }
        else if (last) { ctx.fillStyle = m.kind === "TF" ? "#d42020" : "#e07020"; shape(); ctx.fill(); }
        else { ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.strokeStyle = m.kind === "TF" ? "#d08a2a" : "#c8a060"; ctx.lineWidth = 2; shape(); ctx.fill(); ctx.stroke(); }
        ctx.fillStyle = last && !hollow ? "#fff" : "#8a5a10"; ctx.font = `bold ${last ? 11 : 9}px sans-serif`; ctx.textAlign = "center";
        ctx.fillText(String(m.no).replace(/\D/g, ""), x, y + 4); ctx.textAlign = "left";
        ctx.fillStyle = last ? "#9a1010" : "#8a6a30"; ctx.font = last ? "bold 11px sans-serif" : "10px sans-serif";
        ctx.fillText(last ? `${L(m.no)} ${timeShort(m.turn)}` : timeShort(m.turn), x + rad + 2, y - 4);
        if (flashId === m.id && last) { ctx.strokeStyle = "#f2b000"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, rad + 7, 0, Math.PI * 2); ctx.stroke(); }
      });
    }
    if (hover && pick) { const [x, y] = px(...hover); ctx.strokeStyle = "#d08000"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke(); }
    // 味方の艦隊（いまの位置）：敵の印に隠れないよう、いちばん上に描く
    // 基地（H などの印）・敵の印・ほかの味方の艦隊と重なるときは、少しずらして描く
    const taken = Object.values(S.bases).filter((b) => !b.off).map((b) => px(b.c, b.r))
      .concat(marks().map((m) => px(m.c, m.r))).concat(Object.values(shiftAt).map((v) => [v[2], v[3]]));
    for (const tf of Object.values(S.tfs)) {
      if (tf.side !== PS || !E.tfAlive(tf)) continue;
      let [x, y] = px(tf.c, tf.r);
      const [x0, y0] = [x, y];
      const near = (a, b) => taken.some(([tx, ty]) => (tx - a) ** 2 + (ty - b) ** 2 < 20 * 20);
      for (let k = 0; k < 12 && near(x, y); k++) { const ang = -Math.PI / 4 + (k % 6) * (Math.PI / 3), d = 20 + 10 * Math.floor(k / 6); x = x0 + d * Math.cos(ang); y = y0 + d * Math.sin(ang); }
      if (x !== x0 || y !== y0) { ctx.strokeStyle = "#5b7699"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke(); }
      taken.push([x, y]);
      ctx.fillStyle = tf.player ? "#1f5fbf" : "#5b7699"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(tf.id.replace("TF", ""), x, y + 3.5); ctx.textAlign = "left";
    }
    ctx.restore();
  }
  function markNear(ev) {
    const [x, y] = evXY(ev);
    let best = null, bd = 15 * 15;
    for (const m of Object.values(latestMarks())) { const [mx, my] = px(m.c, m.r); const d = (mx - x) ** 2 + (my - y) ** 2; if (d < bd) { bd = d; best = m; } }
    return best;
  }
  cv.addEventListener("mousemove", (ev) => {
    const h = hexAt(ev);
    if (!h) return;
    hover = h;
    const S = E.S;
    let t = G.where(...h);
    if (S) {
      const tfs = Object.values(S.tfs).filter((x) => x.side === PS && x.c === h[0] && x.r === h[1] && E.tfAlive(x));
      if (tfs.length) t += "　｜ " + tfs.map((x) => x.name).join("、");
      const m = markNear(ev);
      if (m) t += `　｜ ${L(m.no)}${kindWord(m.no, m.kind)}（${timeShort(m.turn)}）${m.text}`;
      if (E.inStorm(...h)) t += "　｜ 嵐"; else if (E.inCloud(...h)) t += "　｜ 雲";
    }
    $("hint").textContent = pick ? "地図をクリックして選ぶ：" + t : t;
    if (pick) draw();
  });
  cv.addEventListener("click", (ev) => {
    const h = hexAt(ev);
    if (pick && h) { const f = pick; pick = null; f(h[0], h[1]); draw(); return; }
    const m = markNear(ev);
    if (m) { flashId = m.id; draw(); if (panel) panel.showEnemy(m.id); }
  });
  $("zin").onclick = () => setZoom(zoom * 1.25);
  $("zout").onclick = () => setZoom(zoom / 1.25);
  $("zfit").onclick = () => setZoom($("mapwrap").clientWidth / 2000);
  $("zme").onclick = () => centerOn(E.S.tfs.TF16);
  if ($("trackBtn")) $("trackBtn").onclick = () => { showTrack = !showTrack; $("trackBtn").textContent = showTrack ? "航跡を消す" : "航跡を出す"; draw(); };
  $("eraseOld").onclick = () => {
    const last = latestMarks();
    for (const m of E.S.marks || []) if (last[m.id] !== m) m.erased = true;
    draw(); if (panel) panel.refresh();
  };
  // 戦いの場所へ地図を寄せて大きく映す
  function focusOn(c, r, z) {
    if (z) setZoom(z);
    centerOn({ c, r });
  }
  function centerOn(u) {
    if (!u) return;
    const [x, y] = px(u.c, u.r);
    const w = $("mapwrap");
    w.scrollLeft = x * zoom - w.clientWidth / 2; w.scrollTop = y * zoom - w.clientHeight / 2;
  }

  // ---------- 右の欄の部品 ----------
  function fixedList() {
    const el = document.getElementById("elist");
    if (!el || !E.S) return;
    if (E.S.over) { el.innerHTML = ""; return; }
    el.innerHTML = enemyListShort();
    el.querySelectorAll("[data-mk]").forEach((d) => (d.onclick = () => { const m = latestMarks()[d.dataset.mk]; if (m) { centerOn(m); flashId = m.id; draw(); } }));
  }
  function header() {
    fixedList();
    const S = E.S;
    $("clock").textContent = `${E.timeText()}（${E.isNight() ? "夜" : "昼"}）　${S.turn + 1} / ${SCENARIO.turns}`;
    const tf = S.tfs.TF16 && E.tfAlive(S.tfs.TF16) ? S.tfs.TF16 : S.tfs.TF17;
    const sec = G.sector(tf.c, tf.r);
    $("status").textContent = `${S.options && S.options.fog && !S.over ? "戦場の霧（勝利点は戦いの後で分かる）" : `勝利点 連合軍 ${S.vp.allies}・日本軍 ${S.vp.japan}`}　｜　風：${G.DIR_JA[S.wind[sec]]}へ吹く（風上は${G.DIR_JA[E.upwindDir(tf)]}）`;
  }
  const visible = (l) => !l.hidden && (l.side !== "japan" || l.kind === "combat" || l.kind === "sink");
  function lineHtml(l) {
    let t = esc(l.text);
    if (l.ref && l.refLabel) t = t.replace(esc(l.refLabel), `<a class="ref" data-ref="${esc(l.ref)}">${esc(l.refLabel)}</a>`);
    else if (l.ref) t = t.replace(/【(\d+)】/, `<a class="ref" data-ref="${esc(l.ref)}">【$1】</a>`);
    return `<div class="msg ${l.kind}">${t}</div>`;
  }
  // 報告をまとめる（中身は変えず、同じことを何度も書かない）
  //  ・同じ敵の発見は、そのターンのいちばん新しい1行だけ
  //  ・同じ場所・同じ内容の発見は、番号を並べて1行に
  //  ・続く対空砲火は1行に、沈んでいた目標の行も1行に
  function tidy(list) {
    const lastOf = {};
    list.forEach((l, i) => { if (l.kind === "sight" && l.ref) lastOf[l.t + "|" + l.ref] = i; });
    const out = [];
    list.forEach((l, i) => {
      if (l.kind === "sight" && l.ref && lastOf[l.t + "|" + l.ref] !== i) return;
      if (l.kind === "sight" && l.ref) {
        const lab = l.refLabel || (l.text.match(/^【\d+】/) || [""])[0];
        const body = l.text.slice(lab.length);
        const same = out.find((o) => o.kind === "sight" && o.t === l.t && o.body === body);
        if (same) { same.refs.push([l.ref, lab]); return; }
        out.push({ kind: "sight", t: l.t, body, refs: [[l.ref, lab]] });
        return;
      }
      const aa = l.text.match(/^対空砲火（対空値 (\d+)、BHT (\d+)、ダイス (\d+)）→ (.+) (\d+) を撃墜$/);
      const prev = out[out.length - 1];
      if (aa) {
        const part = `${aa[4]} ${aa[5]}（対空値${aa[1]}・ダイス${aa[3]}）`;
        if (prev && prev.aa) { prev.parts.push(part); prev.total += +aa[5]; return; }
        out.push({ kind: "combat", t: l.t, aa: true, parts: [part], total: +aa[5] });
        return;
      }
      const sunk = l.text.match(/^(.+) の目標 (.+) はもう沈んでいた$/);
      if (sunk) {
        if (prev && prev.sunkTarget === sunk[2]) { prev.who.push(sunk[1]); return; }
        out.push({ kind: "combat", t: l.t, sunkTarget: sunk[2], who: [sunk[1]] });
        return;
      }
      out.push(l);
    });
    return out.map((o) => {
      if (o.refs) return `<div class="msg sight">${o.refs.map(([id, n]) => `<a class="ref" data-ref="${esc(id)}">${esc(n)}</a>`).join("・")}${esc(o.body)}${o.refs.length > 1 ? `（${o.refs.length}つ）` : ""}</div>`;
      if (o.aa) return `<div class="msg combat">対空砲火で ${o.total} を撃墜：${esc(o.parts.join("、"))}</div>`;
      if (o.sunkTarget) return `<div class="msg combat">${esc(o.who.join("・"))} は、目標の${esc(o.sunkTarget)}がもう沈んでいたので攻撃しなかった</div>`;
      return lineHtml(o);
    }).join("");
  }
  function reportHtml(from, to) {
    return tidy(E.S.log.slice(from, to).filter(visible)) || `<div class="dim">報告なし</div>`;
  }
  function body(html) { $("body").innerHTML = html; }
  // 進めるボタン（.gobar）は、右の欄のいちばん下のいつも同じ場所へ移す
  (() => {
    const b = $("body"), foot = $("gofoot");
    if (!b || !foot) return;
    new MutationObserver((ms) => {
      if (ms.some((m) => m.target === b && m.addedNodes.length)) foot.innerHTML = "";
      const bars = b.querySelectorAll(".gobar");
      if (bars.length) { foot.innerHTML = ""; bars.forEach((x) => foot.appendChild(x)); }
    }).observe(b, { childList: true, subtree: true });
  })();
  function bindRefs() {
    $("body").querySelectorAll("a.ref").forEach((a) => (a.onclick = () => { flashId = a.dataset.ref; const m = latestMarks()[flashId]; if (m) centerOn(m); draw(); }));
  }
  const L = (no) => (typeof no === "number" ? `【${no}】` : String(no));
  const kindWord = (no, kind) => (typeof no === "number" ? (kind === "TF" ? "敵の艦隊" : "敵の編隊") : "");
  const noOf = (id) => (E.S.refNo && E.S.refNo[PS][id]) || "?";
  const ageText = (t) => { const a = E.S.turn - t; return a ? `${a}時間前` : "いま"; };
  function enemyLabel(id) {
    const m = E.S.memory[PS][id];
    if (!m) return L(noOf(id));
    return `${L(noOf(id))}${kindWord(noOf(id), m.kind)}（${ageText(m.turn)}）${m.info.text}`;
  }

  // ---------- 質問 ----------
  function choose(q) {
    return new Promise((resolve) => {
      draw(); header();
      const opts = q.options.map((o, i) => `<button class="choice" data-i="${i}">${esc(o.label)}</button>`).join("");
      body(`<h2>${esc(q.title || "判断")}</h2><div class="msg">${esc(q.text)}</div>${opts}`);
      bindRefs();
      $("body").querySelectorAll("button.choice").forEach((b) => (b.onclick = () => resolve(q.options[+b.dataset.i].value)));
    });
  }

  // ---------- 命令の欄 ----------
  const playerTfs = () => Object.values(E.S.tfs).filter((t) => t.player && E.tfAlive(t));
  const playerCarriers = () => playerTfs().flatMap((t) => E.carriersOf(t));
  const myAfs = () => Object.values(E.S.afs).filter((a) => a.side === PS && !a.aiControlled);
  const plannedLaunch = (u) => Object.values(E.S.afs).filter((a) => a.formed && a.home === u.id).reduce((t, a) => t + E.afFactors(a), 0);
  const readyOf = (s, type) => s.air.ready.filter((g) => g.type === type).reduce((t, g) => t + g.n, 0);
  const TIER_JA = { min: "艦隊は全部進める", std: "艦隊は半分しか進めない", max: "艦隊は動けない" };

  // このターンの状態（準備は、ターンの始めの状態に「動かす数」を足して毎回作り直す）
  let T = null;
  function turnState() {
    const S = E.S;
    if (T && T.turn === S.turn && T.seed === S.seed) return T;
    const prevSearch = T ? T.search : {};
    T = { turn: S.turn, seed: S.seed, snap: {}, moves: {}, strike: {}, cap: {}, search: {}, notice: "" };
    for (const s of playerCarriers()) {
      T.snap[s.id] = JSON.parse(JSON.stringify(s.air));
      T.moves[s.id] = { jr: {}, rr: {}, load: { B: "AP", T: "T", F: "" } };
      T.strike[s.id] = { F: 0, B: 0, T: 0, target: "" };
      T.cap[s.id] = 0;
      T.search[s.id] = prevSearch[s.id] || { angle: 90, n: 2 };
    }
    return T;
  }
  function rebuildAir(s) {
    const st = turnState(), mv = st.moves[s.id];
    const specs = Object.values(E.S.afs).filter((a) => a.formed && a.home === s.id && !a.aiControlled)
      .map((a) => ({ id: a.id, els: a.els.map((e) => ({ type: e.type, n: e.n, load: e.load })), mission: a.mission, alt: a.alt, climbLater: a.climbLater }));
    for (const sp of specs) delete E.S.afs[sp.id];
    s.air = JSON.parse(JSON.stringify(st.snap[s.id]));
    const rr = [];
    for (const ab of ABS) if (mv.rr[ab] > 0) rr.push({ type: AB[ab], n: mv.rr[ab], load: mv.load[ab] || null });
    const jr = {};
    for (const ab of ABS) if (mv.jr[ab] > 0) jr[AB[ab]] = mv.jr[ab];
    E.doReadying(s, { rdToReady: rr, jlToRd: jr });
    let lost = 0;
    for (const sp of specs) { const af = E.formAf(PS, s.id, sp.els, sp.mission, sp.alt); if (af) af.climbLater = sp.climbLater; else lost++; }
    if (lost) st.notice = "準備を減らしたので、組んでいた編隊の一部を取り消した";
  }
  const usedReady = (s) => { const mv = turnState().moves[s.id]; return ABS.reduce((t, ab) => t + (mv.rr[ab] || 0) + (mv.jr[ab] || 0), 0); };

  // 索敵の線（方向は左が0度、時計回り。線どうしは5ヘクスあける。燃料の半分まで行って帰る）
  function searchLines(s, angle, n) {
    const tf = E.S.tfs[s.tf];
    const [ox, oy] = G.center(tf.c, tf.r);
    const R = searchRange(), H = 56;
    const th = (angle * Math.PI) / 180;
    const dx = -Math.cos(th), dy = -Math.sin(th);
    const qx = -dy, qy = dx;
    const valid = (x, y) => { for (let t = 1; t >= 0; t -= 0.03) { const h = G.fromXY(ox + (x - ox) * t, oy + (y - oy) * t); if (G.onMap(h[0], h[1])) return h; } return null; };
    const lines = [];
    for (let i = 0; i < n; i++) {
      const k = (i - (n - 1) / 2) * 5;
      const L = R - Math.abs(k);
      const sx = ox + qx * k * H, sy = oy + qy * k * H;
      const pts = [];
      if (Math.abs(k) > 0.01) pts.push(valid(sx, sy));
      pts.push(valid(sx + dx * L * H, sy + dy * L * H));
      lines.push(pts.filter(Boolean));
    }
    return lines;
  }
  // 発進準備の飛行機から、決めた順に取る
  function takeEls(s, type, n, loadsOrder) {
    const out = [];
    for (const l of loadsOrder) {
      if (n <= 0) break;
      const g = s.air.ready.find((x) => x.type === type && (x.load || null) === l);
      if (!g) continue;
      const k = Math.min(n, g.n);
      if (k > 0) { out.push({ type, n: k, load: l }); n -= k; }
    }
    return out;
  }

  function courseText(tf) {
    const c = tf.course;
    if (!c) return "止まっている";
    if (c.kind === "dir") return `${G.DIR_JA[c.d]}へ進み続ける`;
    return `${G.where(...c.hex)} へ向かう`;
  }
  // 決めた針路から、このターンの動き（2ヘクスまで）を作る。発艦が多いときは1つを風上へ（6.10）
  function planFromCourse(tf) {
    const mf = E.tfMf(tf);
    const c = tf.course;
    if (!c) return { plan: [], why: "" };
    if (mf <= 0) return { plan: [], why: E.inStorm(tf.c, tf.r) ? "嵐の中なので、このターンは動けない" : "損害で動けない" };
    if (c.kind === "dest" && tf.c === c.hex[0] && tf.r === c.hex[1]) { tf.course = null; return { plan: [], why: "目的地に着いた" }; }
    const toward = (cc, rr, n) => {
      if (c.kind === "dir") { const out = []; for (let i = 0; i < n; i++) { if (!G.shipCanEnter(cc, rr, c.d)) break; out.push(c.d); [cc, rr] = G.step(cc, rr, c.d); } return out; }
      const p = G.path([cc, rr], c.hex, (a, b, d) => G.shipCanEnter(a, b, d), 160);
      return p ? p.slice(0, n) : [];
    };
    let plan = toward(tf.c, tf.r, mf);
    let why = plan.length ? "" : "陸地があって、その針路へは進めない";
    const need = E.carriersOf(tf).some((s) => plannedLaunch(s) > E.shipLf(s)[1]);
    const up = E.upwindDir(tf);
    if (need && plan.length >= 2 && !plan.includes(up) && G.shipCanEnter(tf.c, tf.r, up)) {
      const [c1, r1] = G.step(tf.c, tf.r, up);
      plan = [up].concat(toward(c1, r1, mf - 1));
      why = `発艦が多いので、1ヘクスは風上（${G.DIR_JA[up]}）へ向ける`;
    }
    if (!E.validPlan(tf, plan)) plan = [];
    return { plan, why };
  }
  function refreshPlans() {
    const out = {};
    for (const tf of playerTfs()) { const r = planFromCourse(tf); tf.plan = r.plan; out[tf.id] = r; }
    // 第17任務部隊は第16任務部隊と一緒に動く
    const fp = E.followPlan();
    if (fp && out.TF17) {
      E.S.tfs.TF17.plan = fp.f; out.TF17 = { plan: fp.f, why: fp.lead ? "離れているので、第16任務部隊と合流する" : "第16任務部隊と一緒に動く", follow: true };
      if (fp.lead && out.TF16) { E.S.tfs.TF16.plan = fp.lead; out.TF16 = { plan: fp.lead, why: "離れているので、第17任務部隊と合流する" }; }
    }
    return out;
  }

  // 新しく見つけた敵（このターンと前のターン）の印へ地図を寄せる。艦隊を先に
  function centerOnNewEnemy() {
    const S = E.S;
    const fresh = Object.values(latestMarks()).filter((m) => S.turn - m.turn <= 1);
    if (!fresh.length) return false;
    fresh.sort((a, b) => (a.kind === "TF" ? 0 : 1) - (b.kind === "TF" ? 0 : 1) || b.turn - a.turn);
    centerOn(fresh[0]); flashId = fresh[0].id; return true;
  }
  // 呼び名（敵艦隊1 など）の印へ寄せる
  function centerOnLabel(text) {
    const S = E.S;
    for (const m of Object.values(latestMarks())) if (typeof m.no === "string" && text.includes(m.no)) { centerOn(m); flashId = m.id; draw(); return true; }
    return false;
  }
  // 敵艦隊の一覧（どの画面にも出す短い形）
  function enemyListShort() {
    const S = E.S, last = latestMarks();
    const num = (id) => +String(noOf(id)).replace(/\D/g, "") || 0;
    const ids = Object.keys(last).filter((id) => last[id].kind === "TF").sort((a, b) => num(a) - num(b));
    return `<h2>敵艦隊の一覧</h2>` + (ids.length ? ids.map((id) => {
      const m = last[id], bst = (S.best || {})[id];
      const what = bst && bst.cond >= 2 ? `${esc(bst.text)}<span class="dim">（${timeShort(bst.turn)} に確認）</span>` : `<span class="dim">中身はまだ分からない</span>`;
      return `<div class="msg" data-mk="${esc(id)}"><b>${esc(L(m.no))}</b>　${timeShort(m.turn)}（${ageText(m.turn)}）　${esc(G.where(m.c, m.r))}<div>${what}</div></div>`;
    }).join("") : `<div class="dim">まだ見つかっていない</div>`);
  }
  function opsPanel() {
    return new Promise((resolve) => {
      const S = E.S;
      centerOnNewEnemy();
      let tab = "report";
      let openEnemy = null;
      turnState();
      const plusMinus = (key, n) => `<span class="pm"><button class="mini" data-pm="${key}" data-v="-1">−</button><b>${n}</b><button class="mini" data-pm="${key}" data-v="1">＋</button></span>`;
      const showPreview = (s) => { const ss = turnState().search[s.id]; const tf = S.tfs[s.tf]; preview = { from: [tf.c, tf.r], lines: searchLines(s, ss.angle, ss.n) }; };
      const render = () => {
        header();
        const plans = refreshPlans();
        draw();
        const st = turnState();
        const tabs = [["report", "報告"], ["fleet", "艦隊"], ["air", "飛行機"], ["support", "味方の部隊"]].map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}">${n}</button>`).join("");
        let h = `<div class="tabs">${tabs}</div>`;
        if (st.notice) h += `<div class="notice">${esc(st.notice)}</div>`;
        if (tab === "report") {
          // 発見の行は下の一覧にまとめるので、ここには出さない
          const rep2 = tidy(E.S.log.slice(reportFrom).filter((l) => visible(l) && !(l.kind === "sight" && l.ref)));
          h += `<h2>報告</h2>${rep2 || `<div class="dim">報告なし</div>`}`;
          const last = latestMarks();
          const numOf = (x) => +String(noOf(x)).replace(/\D/g, "") || 0;
          const ids = Object.keys(last).sort((a, b) => numOf(a) - numOf(b));
          const card = (id, inner) => {
            const n = (S.marks || []).filter((k) => k.id === id && !k.erased).length;
            return `<div class="enemy ${openEnemy === id ? "open" : ""}" data-enemy="${esc(id)}">${inner}
              <div class="row"><button class="mini" data-see="${esc(id)}">地図で見る</button>${n > 1 ? `<button class="mini" data-erase="${esc(id)}">前の印を消す（${n - 1}）</button>` : ""}<button class="mini" data-eraseall="${esc(id)}">この敵の印を消す</button></div></div>`;
          };
          const afIds = ids.filter((id) => last[id].kind === "AF");
          if (afIds.length) h += `<h2>敵の編隊</h2>` + afIds.map((id) => { const m = last[id], mem = S.memory.allies[id]; const who = mem && mem.turn === m.turn && mem.by ? `<span class="dim">（${esc(mem.by)}が発見）</span>` : ""; return card(id, `<b>${esc(L(m.no))}</b>　${timeShort(m.turn)}（${ageText(m.turn)}）${who}　${esc(m.text)}`); }).join("");
          // 索敵の結果（新しい順）
          const sm = Object.entries(S.searchMeta || {}).sort((x, y) => y[1].t - x[1].t).slice(0, 12);
          if (sm.length) h += `<h2>索敵の結果</h2>` + sm.map(([afId, x]) => {
            const flying = S.afs[afId] && S.afs[afId].onMap;
            const res = x.finds.length ? x.finds.map((f) => esc(f)).join("・") + " を見つけた" : flying ? "飛行中。まだ何も見つけていない" : "何も見つからなかった";
            return `<div class="msg">${esc(x.name)}（${esc(x.from)}から、${timeShort(x.t)}）：${res}</div>`;
          }).join("");
          h += `<h2>味方の空母</h2>` + playerCarriers().map((s) => `<div class="msg">${s.name}：命中 ${s.hits}/${s.df}${E.crippled(s) ? "・航行不能" : ""}　飛行機 ${E.unitPlanes(s)}</div>`).join("");
        }
        if (tab === "fleet") {
          for (const tf of playerTfs()) {
            const p = plans[tf.id];
            const steps = p.plan.map((d) => G.DIR_JA[d]).join(" → ") || "動かない";
            h += `<div class="box"><h3>${tf.name}</h3>
              <div class="dim">${G.where(tf.c, tf.r)}　${E.liveShips(tf).map((s) => s.name + (s.hits ? `(命中${s.hits})` : "")).join("・")}</div>
              <div class="row">針路：<b>${p.follow ? "第16任務部隊と一緒" : courseText(tf)}</b></div>
              <div class="row">このターン：${steps}</div>
              ${p.why ? `<div class="msg warnline">${esc(p.why)}</div>` : ""}
              <div class="row"><div class="dirpad">
                <button data-tf="${tf.id}" data-d="6">北西</button><button data-tf="${tf.id}" data-d="1">北</button><button data-tf="${tf.id}" data-d="2">北東</button>
                <button data-tf="${tf.id}" data-d="5">南西</button><button data-tf="${tf.id}" data-d="4">南</button><button data-tf="${tf.id}" data-d="3">南東</button>
              </div><div><button data-pickto="${tf.id}">地図で目的地</button><br><button data-stop="${tf.id}" style="margin-top:4px">止まる</button></div></div></div>`;
          }
          if (S.tfs.TF17 && S.tfs.TF16 && E.tfAlive(S.tfs.TF17) && E.tfAlive(S.tfs.TF16)) h += `<div class="row"><button id="sameTogether">第17任務部隊を第16と同じ針路に</button></div>`;
          h += `<div class="dim">針路は一度決めると、変えるまで毎ターンそのまま進む。</div>`;
        }
        if (tab === "air") {
          for (const s of playerCarriers()) {
            const mv = st.moves[s.id], snap = st.snap[s.id];
            if (!mv) continue;
            const used = usedReady(s);
            const tfp = plannedLaunch(s);
            const tier = tfp ? E.lfTier(s, tfp) : "min";
            let rows = "";
            for (const ab of ABS) {
              const t = AB[ab];
              if (!(snap.jl[t] || snap.rd[t] || snap.ready.some((g) => g.type === t) || s.air.ready.some((g) => g.type === t))) continue;
              const loads = ["", "GP", "AP", "T"].filter((l) => !l || canLoad(t, l));
              const readyTxt = s.air.ready.filter((g) => g.type === t).map((g) => `${g.n}${g.load ? " " + ld(g.load) : ""}`).join("、") || "0";
              rows += `<tr><td><b>${ab}</b></td><td>${s.air.jl[t] || 0}</td><td>${plusMinus(`${s.id}|jr|${ab}`, mv.jr[ab] || 0)}</td><td>${s.air.rd[t] || 0}</td>
                <td>${plusMinus(`${s.id}|rr|${ab}`, mv.rr[ab] || 0)}${loads.length > 1 ? ` <select data-load="${s.id}|${ab}">${loads.map((l) => `<option value="${l}" ${mv.load[ab] === l ? "selected" : ""}>${l ? ld(l) : "なし"}</option>`).join("")}</select>` : ""}</td><td>${readyTxt}</td></tr>`;
            }
            const ss = st.search[s.id], sk = st.strike[s.id];
            const targets = Object.values(S.memory[PS]).filter((m) => m.kind === "TF" && S.turn - m.turn <= 3).sort((a, b) => noOf(a.id) - noOf(b.id));
            const formed = myAfs().filter((a) => a.formed && a.home === s.id);
            h += `<div class="box" data-ship="${s.id}"><h3>${s.name}<span class="pill">準備 ${used} / ${s.air.rdy}</span></h3>
              <table class="ready"><tr><th></th><th>着艦直後</th><th>準備中へ</th><th>準備中</th><th>発進準備へ</th><th>発進準備</th></tr>${rows}</table>
              <h4>索敵</h4>
              <div class="row">方向 ${plusMinus(`${s.id}|ang|x`, ss.angle + "°")}　本数 ${plusMinus(`${s.id}|lines|x`, ss.n)}
                <button class="mini2" data-look="${s.id}">地図で下見</button><button class="primary mini2" data-search="${s.id}">索敵を出す</button></div>
              <div class="dim">方向：左（西）0°・上（北）90°・右（東）180°・下（南）270°。1本に B（なければ T）を1つ使う。</div>
              <h4>攻撃</h4>
              <div class="row">目標 <select data-target="${s.id}"><option value="">（選ぶ）</option>${targets.map((m) => `<option value="${esc(m.id)}" ${sk.target === m.id ? "selected" : ""}>${esc(enemyLabel(m.id))}</option>`).join("")}</select></div>
              <div class="row">${ABS.map((ab) => `${ab} ${plusMinus(`${s.id}|stk|${ab}`, sk[ab])}`).join("　")}　<button class="primary mini2" data-strike="${s.id}">攻撃隊を出す</button></div>
              <h4>上空直衛</h4>
              <div class="row">F ${plusMinus(`${s.id}|cap|F`, st.cap[s.id])}　<button class="primary mini2" data-cap="${s.id}">直衛を出す</button></div>
              <h4>このターンに発艦する編隊</h4>
              ${formed.length ? formed.map((a) => `<div class="msg">${esc(E.afName(a))}　${esc(missionText(a))}　<button class="mini" data-unform="${a.id}">取り消す</button></div>`).join("") : `<div class="dim">なし</div>`}
              ${tfp ? `<div class="msg ${tier ? "" : "warnline"}">発艦 ${tfp}（発着能力 ${E.shipLf(s).join("/")}）：${tier ? TIER_JA[tier] : "多すぎて発艦できない"}</div>` : ""}
            </div>`;
          }
          h += `<div class="dim">準備は、1ターンに空母ごとに決まった数まで。爆弾・魚雷は「発進準備へ」動かすときに積む。</div>`;
        }
        if (tab === "support") {
          for (const id of ["TF64", "TFH"]) {
            const tf = S.tfs[id];
            if (!tf || !E.tfAlive(tf)) continue;
            const o = (S.supportOrders || {})[id];
            const cur = !o ? "コンピューターに任せる" : o.kind === "hold" ? "その場で待て" : o.kind === "withdraw" ? "逃げろ" : o.kind === "approach" ? `${enemyLabel(o.id)} へ近づけ` : `${G.where(...o.hex)} へ行け`;
            const targets = Object.values(S.memory[PS]).filter((m) => m.kind === "TF" && S.turn - m.turn <= 6).sort((a, b) => noOf(a.id) - noOf(b.id));
            h += `<div class="box"><h3>${tf.name}</h3><div class="dim">${G.where(tf.c, tf.r)}　${E.liveShips(tf).map((s) => s.name).join("・")}</div>
              <div class="row">いまの命令：<b>${esc(cur)}</b></div>
              <div class="row"><select data-sorder="${id}"><option value="">命令を選ぶ</option><option value="ai">コンピューターに任せる</option><option value="hold">その場で待て</option><option value="withdraw">逃げろ</option><option value="goto">地図の場所へ行け</option>
                ${targets.map((m) => `<option value="approach:${esc(m.id)}">${esc(enemyLabel(m.id))} へ近づけ</option>`).join("")}</select></div></div>`;
          }
          h += `<div class="dim">命令は、このターンの移動から効く。</div>`;
        }
        h += `<div class="gobar"><button class="primary big" id="goOps">このターンを進める</button></div>`;
        body(h);
        bind();
      };
      const bind = () => {
        const B = $("body");
        const st = turnState();
        bindRefs();
        B.querySelectorAll("[data-tab]").forEach((b) => (b.onclick = () => { tab = b.dataset.tab; st.notice = ""; preview = null; render(); }));
        // 報告
        B.querySelectorAll("[data-see]").forEach((b) => (b.onclick = () => { flashId = b.dataset.see; const m = latestMarks()[flashId]; if (m) centerOn(m); draw(); }));
        B.querySelectorAll("[data-erase]").forEach((b) => (b.onclick = () => { const id = b.dataset.erase; const last = latestMarks()[id]; for (const m of S.marks) if (m.id === id && m !== last) m.erased = true; render(); }));
        B.querySelectorAll("[data-eraseall]").forEach((b) => (b.onclick = () => { for (const m of S.marks) if (m.id === b.dataset.eraseall) m.erased = true; render(); }));
        // 艦隊
        B.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => { S.tfs[b.dataset.tf].course = { kind: "dir", d: +b.dataset.d }; render(); }));
        B.querySelectorAll("[data-stop]").forEach((b) => (b.onclick = () => { S.tfs[b.dataset.stop].course = null; render(); }));
        B.querySelectorAll("[data-pickto]").forEach((b) => (b.onclick = () => {
          const tf = S.tfs[b.dataset.pickto];
          $("hint").textContent = `${tf.name} の目的地を地図で選ぶ`;
          pick = (c, r) => { if (!G.path([tf.c, tf.r], [c, r], (a, b2, d) => G.shipCanEnter(a, b2, d), 160)) { st.notice = "そこへは船で行けない"; render(); return; } tf.course = { kind: "dest", hex: [c, r] }; render(); };
        }));
        const same = $("sameTogether"); if (same) same.onclick = () => { S.tfs.TF17.course = S.tfs.TF16.course ? JSON.parse(JSON.stringify(S.tfs.TF16.course)) : null; render(); };
        // 飛行機（＋−）
        B.querySelectorAll("[data-pm]").forEach((b) => (b.onclick = () => {
          const [sid, what, ab] = b.dataset.pm.split("|");
          const s = S.ships[sid], v = +b.dataset.v;
          const mv = st.moves[sid], snap = st.snap[sid];
          st.notice = "";
          if (what === "jr" || what === "rr") {
            const cur = mv[what][ab] || 0, nx = cur + v;
            const max = what === "jr" ? snap.jl[AB[ab]] || 0 : snap.rd[AB[ab]] || 0;
            if (nx < 0 || nx > max) return;
            if (v > 0 && usedReady(s) >= s.air.rdy) { st.notice = `準備は1ターンに ${s.air.rdy} まで`; render(); return; }
            mv[what][ab] = nx; rebuildAir(s);
          } else if (what === "ang") { const ss = st.search[sid]; ss.angle = (ss.angle + v * 15 + 360) % 360; showPreview(s); }
          else if (what === "lines") { const ss = st.search[sid]; ss.n = Math.max(1, Math.min(3, ss.n + v)); showPreview(s); }
          else if (what === "stk") { const sk = st.strike[sid]; const nx = sk[ab] + v; if (nx < 0 || nx > readyOf(s, AB[ab])) return; sk[ab] = nx; }
          else if (what === "cap") { const nx = st.cap[sid] + v; if (nx < 0 || nx > readyOf(s, "Wildcat")) return; st.cap[sid] = nx; }
          render();
        }));
        B.querySelectorAll("[data-load]").forEach((sel) => (sel.onchange = () => { const [sid, ab] = sel.dataset.load.split("|"); st.moves[sid].load[ab] = sel.value; rebuildAir(S.ships[sid]); render(); }));
        B.querySelectorAll("[data-target]").forEach((sel) => (sel.onchange = () => { st.strike[sel.dataset.target].target = sel.value; flashId = sel.value || null; draw(); }));
        B.querySelectorAll("[data-look]").forEach((b) => (b.onclick = () => { showPreview(S.ships[b.dataset.look]); draw(); }));
        B.querySelectorAll("[data-search]").forEach((b) => (b.onclick = () => {
          const s = S.ships[b.dataset.search]; const ss = st.search[s.id];
          const lines = searchLines(s, ss.angle, ss.n);
          let made = 0;
          for (const pts of lines) {
            let use = takeEls(s, "Dauntless", 1, [null, "AP", "GP"]);
            if (!use.length) use = takeEls(s, "Avenger", 1, [null, "GP", "T"]);
            if (!use.length || !pts.length) break;
            const loaded = !!use[0].load;
            const af = E.formAf(PS, s.id, use, { kind: "route", pts, i: 0 }, loaded ? "low" : "high");
            if (af) { if (loaded) af.climbLater = true; made++; }
          }
          st.notice = made === lines.length ? `${s.name}：索敵を ${made} 本出す（${ss.angle}°）` : made ? `発進準備の B と T が足りず、${made} 本だけ出す` : "発進準備の B か T がない。先に「発進準備へ」動かす";
          preview = null; render();
        }));
        B.querySelectorAll("[data-strike]").forEach((b) => (b.onclick = () => {
          const s = S.ships[b.dataset.strike]; const sk = st.strike[s.id];
          const m = S.memory[PS][sk.target];
          if (!m) { st.notice = "攻撃の目標を選ぶ"; render(); return; }
          if (!sk.B && !sk.T && !sk.F) { st.notice = "出す数を＋で決める"; render(); return; }
          const mission = () => ({ kind: "strike", targetId: m.id, hex: [m.c, m.r] });
          const fB = sk.T ? Math.ceil(sk.F / 2) : sk.F, fT = sk.F - fB;
          if (sk.B) { const els = takeEls(s, "Dauntless", sk.B, ["AP", "GP", null]).concat(fB ? takeEls(s, "Wildcat", fB, [null]) : []); const af = E.formAf(PS, s.id, els, mission(), "low"); if (af) af.climbLater = true; }
          if (sk.T) { const els = takeEls(s, "Avenger", sk.T, ["T", "GP", null]).concat(fT ? takeEls(s, "Wildcat", fT, [null]) : []); E.formAf(PS, s.id, els, mission(), "low"); }
          if (!sk.B && !sk.T) E.formAf(PS, s.id, takeEls(s, "Wildcat", sk.F, [null]), mission(), "high");
          st.notice = `${s.name}：${L(noOf(m.id))}へ攻撃隊を出す`;
          st.strike[s.id] = { F: 0, B: 0, T: 0, target: sk.target };
          render();
        }));
        B.querySelectorAll("[data-cap]").forEach((b) => (b.onclick = () => {
          const s = S.ships[b.dataset.cap]; const n = st.cap[s.id];
          if (!n) { st.notice = "出す数を＋で決める"; render(); return; }
          E.formAf(PS, s.id, takeEls(s, "Wildcat", n, [null]), { kind: "cap", tf: s.tf }, "high");
          st.cap[s.id] = 0; st.notice = `${s.name}：上空直衛に F ${n}`; render();
        }));
        B.querySelectorAll("[data-unform]").forEach((b) => (b.onclick = () => { E.unformAf(b.dataset.unform); render(); }));
        // 味方の部隊
        B.querySelectorAll("[data-sorder]").forEach((sel) => (sel.onchange = () => {
          const id = sel.dataset.sorder, v = sel.value;
          S.supportOrders = S.supportOrders || {};
          if (!v) return;
          if (v === "ai") delete S.supportOrders[id];
          else if (v === "hold" || v === "withdraw") S.supportOrders[id] = { kind: v };
          else if (v.startsWith("approach:")) S.supportOrders[id] = { kind: "approach", id: v.slice(9) };
          else if (v === "goto") { $("hint").textContent = `${S.tfs[id].name} の行き先を地図で選ぶ`; pick = (c, r) => { S.supportOrders[id] = { kind: "goto", hex: [c, r] }; render(); }; return; }
          render();
        }));
        $("goOps").onclick = () => { refreshPlans(); preview = null; panel = null; resolve(); };
      };
      panel = {
        refresh: render,
        showEnemy(id) { tab = "report"; openEnemy = id; render(); const el = $("body").querySelector(`[data-enemy="${CSS.escape(id)}"]`); if (el) el.scrollIntoView({ block: "center" }); },
      };
      render();
    });
  }
  function missionText(a) {
    const m = a.mission || {};
    if (m.kind === "route") return "索敵（線）";
    if (m.kind === "search") return `索敵 → ${G.where(...m.target)}`;
    if (m.kind === "strike") return `攻撃 → ${L(noOf(m.targetId))}`;
    if (m.kind === "cap") return `上空直衛（${E.S.tfs[m.tf] ? E.S.tfs[m.tf].name : ""}）`;
    if (m.kind === "goto") return `${G.where(...m.hex)} へ`;
    if (m.kind === "return") return "帰る";
    return "";
  }

  // ---------- 航空移動の前の命令 ----------
  function airPanel() {
    return new Promise((resolve) => {
      const S = E.S;
      const list = myAfs().filter((a) => a.onMap);
      if (!list.length) { resolve(); return; }
      const render = () => {
        header(); draw();
        let h = `<h2>飛んでいる編隊への命令</h2><div class="dim">イニシアティブ：${E.SIDE_JA[S.initiative]}</div>`;
        for (const a of list) {
          if (!S.afs[a.id]) continue;
          const cs = Object.values(S.memory[PS]).filter((m) => m.kind === "TF" && S.turn - m.turn <= 2);
          const seenTf = Object.entries(S.seen[PS]).filter(([, v]) => v.kind === "TF" && v.cond >= 2);
          h += `<div class="box" data-af="${a.id}"><h3>${esc(E.afName(a))}</h3>
            <div class="dim">${G.where(a.c, a.r)}　${a.alt === "high" ? "高高度" : "低高度"}　燃料：あと ${E.afLandBy(a) - S.turn} ターン　任務：${esc(missionText(a))}</div>
            <div class="row">任務：<select data-m>
              <option value="keep">このまま</option><option value="return">帰る</option><option value="cap">上空直衛</option><option value="goto">地図の場所へ</option>
              ${cs.map((m) => `<option value="strike:${esc(m.id)}">攻撃：${esc(enemyLabel(m.id))}</option>`).join("")}
            </select></div>
            <div class="row">高度：<select data-alt><option value="low" ${a.alt === "low" ? "selected" : ""}>低高度</option><option value="high" ${a.alt === "high" ? "selected" : ""}>高高度</option></select>
              <label><input type="checkbox" data-search ${a.wantSearch === false ? "" : "checked"}> 索敵する</label></div>
            ${seenTf.length && !E.isNight() ? `<div class="row">触接：<select data-shadow><option value="">しない</option>${seenTf.map(([id]) => `<option value="${esc(id)}">${esc(enemyLabel(id))}</option>`).join("")}</select></div>` : ""}
          </div>`;
        }
        h += `<div class="gobar"><button class="primary big" id="goAir">飛ばす</button></div>`;
        body(h);
        $("body").querySelectorAll("[data-af]").forEach((box) => {
          const a = S.afs[box.dataset.af];
          box.querySelector("[data-alt]").onchange = (ev) => {
            if (ev.target.value === "high" && a.launched === S.turn && a.els.some((e) => e.load)) { $("hint").textContent = "爆弾・魚雷を積んだ飛行機は、発艦したターンは高高度へ上がれない"; ev.target.value = "low"; return; }
            a.alt = ev.target.value; a.climbLater = false;
          };
          box.querySelector("[data-search]").onchange = (ev) => (a.wantSearch = ev.target.checked);
          const sh = box.querySelector("[data-shadow]"); if (sh) sh.onchange = (ev) => (a.wantShadow = ev.target.value || null);
          box.querySelector("[data-m]").onchange = (ev) => {
            const v = ev.target.value;
            if (v === "keep") return;
            if (v === "return") a.mission = { kind: "return" };
            else if (v === "cap") a.mission = { kind: "cap", tf: E.unit(a.home).tf || playerTfs()[0].id };
            else if (v.startsWith("strike:")) { const id = v.slice(7); const m = S.memory[PS][id]; a.mission = { kind: "strike", targetId: id, hex: [m.c, m.r] }; }
            else { $("hint").textContent = "地図で場所を選ぶ"; pick = (c, r) => { a.mission = { kind: "goto", hex: [c, r] }; render(); }; return; }
            render();
          };
        });
        $("goAir").onclick = () => resolve();
      };
      render();
    });
  }

  // ---------- 進行 ----------
  // 見るだけのモード
  let autoPlay = false;
  function watchPanel() {
    return new Promise((resolve) => {
      header(); draw();
      const h = `<h2>見るだけのモード</h2><div class="dim">両軍ともコンピューターが動かしている。</div>
        <div class="gobar row"><button class="primary big" id="wNext">次のターン</button><button id="wAuto">${autoPlay ? "自動を止める" : "自動で進める"}</button></div>
        <h2>報告</h2>${reportHtml(reportFrom)}`;
      body(h); bindRefs();
      $("wNext").onclick = () => resolve();
      $("wAuto").onclick = () => { autoPlay = !autoPlay; if (autoPlay) resolve(); else $("wAuto").textContent = "自動で進める"; };
      if (autoPlay) setTimeout(() => { if (autoPlay) resolve(); }, 1500);
    });
  }
  const watching = () => !!(E.S.options && E.S.options.watch);

  // ---------- 戦闘報告（戦いのあったターンは、ここで止まって見せる）と、終わりの報告書 ----------
  const PL = typeof PLANES !== "undefined" ? PLANES : {};
  const planeJa = (t) => (PL[t] ? PL[t].ja : t);
  function planeTotals(S, side) {
    const t = {};
    const add = (ty, n) => { if (n > 0) t[ty] = (t[ty] || 0) + n; };
    for (const u of [...Object.values(S.ships), ...Object.values(S.bases)]) {
      if (u.side !== side || !u.air || u.sunk) continue;
      for (const [ty, n] of Object.entries(u.air.jl || {})) add(ty, n);
      for (const [ty, n] of Object.entries(u.air.rd || {})) add(ty, n);
      for (const g of u.air.ready || []) add(g.type, g.n);
    }
    for (const af of Object.values(S.afs)) if (af.side === side) for (const e of af.els || []) add(e.type, e.n);
    return t;
  }
  function takeSnap(S) {
    return { turn: S.turn, logLen: S.log.length, ships: Object.fromEntries(Object.values(S.ships).map((x) => [x.id, { hits: x.hits, sunk: !!x.sunk }])), planes: { allies: planeTotals(S, "allies"), japan: planeTotals(S, "japan") } };
  }
  const crip = (x) => x.df >= 3 && x.hits >= x.df - 1;
  function shipState(x) { return x.sunk ? "沈没" : crip(x) ? "航行不能" : x.hits * 2 >= x.df ? "速力低下" : x.hits ? "損傷" : "無傷"; }
  function shipRows(S, side, before) {
    const rows = Object.values(S.ships).filter((x) => x.side === side).map((x) => {
      const b = before ? before.ships[x.id] : { hits: 0, sunk: false };
      const d = x.hits - (b ? b.hits : 0);
      if (!d && !(x.sunk && !(b && b.sunk))) return "";
      return `<tr><td>${esc(x.name)}</td><td>命中 ${d}</td><td>計 ${x.hits} / ${x.df}</td><td><b>${shipState(x)}</b></td></tr>`;
    }).join("");
    return rows ? `<table class="ready">${rows}</table>` : `<div class="dim">なし</div>`;
  }
  function planeRows(S, side, before) {
    const now = planeTotals(S, side), was = before.planes[side];
    const parts = Object.keys(Object.assign({}, was, now)).map((t) => [t, (was[t] || 0) - (now[t] || 0)]).filter(([, n]) => n > 0);
    return parts.length ? parts.map(([t, n]) => `${esc(planeJa(t))} ${n}`).join("、") + "（1は約3機）" : "なし";
  }
  function timeline(from, to) {
    const list = E.S.log.slice(from, to).filter((l) => visible(l) && (l.kind === "combat" || l.kind === "sink" || l.kind === "loss" || (l.kind === "sight" && l.ref)));
    let out = "", last = null;
    for (const l of list) {
      if (l.t !== last) { out += `<h4>${esc(E.timeText(l.t))}</h4>`; last = l.t; }
      out += tidy([l]);
    }
    return out || `<div class="dim">なし</div>`;
  }
  let snap = null;
  function hasBattle(from) { return E.S.log.slice(from).some((l) => visible(l) && (l.kind === "combat" || l.kind === "sink")); }
  function battlePanel() {
    return new Promise((resolve) => {
      const S = E.S, fog = S.options && S.options.fog;
      header(); draw();
      const claims = S.log.slice(snap.logLen).filter((l) => l.claim).map((l) => `<div class="msg combat">${esc(l.text)}</div>`).join("");
      body(`<h2>戦闘報告</h2><div class="dim">${esc(E.timeText(snap.turn))} から ${esc(E.timeText())} まで</div>
        <h3>受けた損害</h3><h4>艦</h4>${shipRows(S, "allies", snap)}<h4>飛行機</h4><div>${planeRows(S, "allies", snap)}</div>
        <h3>与えた損害</h3>${fog ? `<div class="dim">攻撃隊の報告（確かではない）</div>${claims || `<div class="dim">なし</div>`}` : `<h4>艦</h4>${shipRows(S, "japan", snap)}<h4>飛行機</h4><div>${planeRows(S, "japan", snap)}</div>`}
        <h3>経過</h3>${timeline(snap.logLen)}
        <div class="gobar row"><button class="primary big" id="bClose">閉じて命令へ</button></div>`);
      bindRefs();
      $("bClose").onclick = () => resolve();
    });
  }
  function finalReport() {
    const S = E.S, start = S.planesStart || { allies: {}, japan: {} };
    const zero = { ships: {}, planes: start };
    const allShips = (side) => `<table class="ready">${Object.values(S.ships).filter((x) => x.side === side).map((x) => `<tr><td>${esc(x.name)}</td><td>命中 ${x.hits} / ${x.df}</td><td><b>${shipState(x)}</b></td></tr>`).join("")}</table>`;
    const trackRows = Object.entries(S.track || {}).map(([id, pts]) => { const tf = S.tfs[id]; if (!tf || !tf.player || !pts.length) return ""; const a = pts[0], b = pts[pts.length - 1]; return `<div>${esc(tf.name)}：${esc(G.where(a[0], a[1]))} から ${esc(G.where(b[0], b[1]))} まで、${pts.length - 1} ヘクス（航跡は地図の線）</div>`; }).join("");
    return `<h2>戦闘詳報</h2><div class="msg">${S.result === "draw" ? "引き分け" : E.SIDE_JA[S.result] + "の勝ち"}（勝利点 連合軍 ${S.vp.allies}・日本軍 ${S.vp.japan}）</div>
      <h3>受けた損害</h3><h4>艦</h4>${allShips("allies")}<h4>失った飛行機</h4><div>${planeRows(S, "allies", zero)}</div>
      <h3>与えた損害${S.options && S.options.fog ? "（戦いの後で分かった本当の結果）" : ""}</h3><h4>艦</h4>${allShips("japan")}<h4>落とした飛行機</h4><div>${planeRows(S, "japan", zero)}</div>
      <h3>航跡</h3>${trackRows || `<div class="dim">なし</div>`}
      <h3>経過（時系列）</h3>${timeline(0)}`;
  }
  const io = {
    choose: (q) => (watching() ? Promise.resolve(q.options[0].value) : choose(q)),
    async orders(kind) {
      if (kind === "ops") {
        if (window.FT_UI && window.FT_UI.hooks.beforeOps) await window.FT_UI.hooks.beforeOps();
        if (watching()) await watchPanel(); else await opsPanel();
        snap = takeSnap(E.S);
      }
      if (kind === "air" && !watching()) await airPanel();
      reportFrom = E.S.log.length;
    },
  };
  async function loop() {
    if (busy) return;
    busy = true;
    try {
      while (!E.S.over) {
        await E.runTurn(io);
        autosave();
        if (window.FT_UI && window.FT_UI.hooks.afterTurn) window.FT_UI.hooks.afterTurn();
        header(); draw();
      }
      header(); draw();
      const S = E.S;
      if (window.FT_UI && window.FT_UI.hooks.afterGame) await window.FT_UI.hooks.afterGame(finalReport());
      body(finalReport()); bindRefs();
    } finally { busy = false; }
  }
  const toJson = () => JSON.stringify(E.S, (k, v) => (v === Infinity ? "Infinity" : v));
  function autosave() { try { localStorage.setItem("flattop-scruz-auto", toJson()); } catch (e) { /* 容量 */ } }
  function restore(json) {
    const S = typeof json === "string" ? JSON.parse(json, (k, v) => (v === "Infinity" ? Infinity : v)) : json;
    S.marks = S.marks || []; S.searched = S.searched || []; S.track = S.track || {}; S.supportOrders = S.supportOrders || {};
    E.S = S; T = null; snap = null;
    reportFrom = Math.max(0, S.log.length - 30);
  }
  $("saveBtn").onclick = () => {
    const blob = new Blob([toJson()], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `サンタクルーズ_${E.timeText().replace(/[ 月日]/g, "_")}.json`; a.click();
  };
  $("loadBtn").onclick = () => $("fileIn").click();
  $("loadFileBtn").onclick = () => $("fileIn").click();
  $("fileIn").onchange = async (ev) => {
    const f = ev.target.files[0]; if (!f) return;
    const text = await f.text();
    if (busy) { if (!confirm("いまのターンをやめて、このセーブを読み込みますか")) return; sessionStorage.setItem("flattop-scruz-pending", text); location.reload(); return; }
    restore(text); start();
  };
  $("logBtn").onclick = () => {
    const S = E.S; if (!S) return;
    const w = window.open("", "_blank");
    w.document.write(`<meta charset="utf-8"><title>記録</title><body style="font-family:sans-serif;background:#111;color:#ddd">${S.log.filter(visible).map((l) => `<div>${esc(E.timeText(l.t))}　${esc(l.text)}</div>`).join("")}</body>`);
  };
  $("helpBtn").onclick = () => {
    alert(["遊び方", "",
      "・毎ターン（1時間）、右の欄で命令して「このターンを進める」を押す。",
      "・艦隊：方角か地図の目的地を一度決めると、変えるまでそのまま進む。",
      "・飛行機：＋−で、着艦直後→準備中、準備中→発進準備（爆弾・魚雷を積む）へ動かす。",
      "・索敵：方向（左が0°、時計回り）と本数（3本まで）を決めて出す。調べた所は地図が赤くなる。",
      "・攻撃：見つけた敵の番号を選び、F・B・T の数を決めて出す。",
      "・見つけた敵は番号つきの赤い丸。前に見た所は色が変わって残る。消すのは自分で。",
      "・味方の部隊：第64任務部隊などに、近づけ・逃げろ・待て を命令できる。",
      "・セーブ／ロードは下のボタン。毎ターンの終わりに自動の控えも残る。"].join("\n"));
  };
  function start() {
    $("title").style.display = "none";
    setZoom(0.7); header(); draw();
    setTimeout(() => centerOn(E.S.tfs.TF16), 50);
    loop();
  }
  $("startBtn").onclick = () => { E.newGame(undefined, { fog: !!($("optFog") && $("optFog").checked), watch: !!($("optWatch") && $("optWatch").checked), noWx: !!($("optNoWx") && $("optNoWx").checked) }); autoPlay = false; T = null; reportFrom = 0; snap = null; E.S.planesStart = { allies: planeTotals(E.S, "allies"), japan: planeTotals(E.S, "japan") }; start(); };
  $("contBtn").onclick = () => { let t = null; try { t = localStorage.getItem("flattop-scruz-auto"); } catch (e) { /* 使えない */ } if (!t) { alert("自動の控えがありません"); return; } restore(t); start(); };
  // ほかの版（claude.ai に置く版）から使う入り口。ここだけでは何もしない
  window.FT_UI = { hooks: {}, visible, esc, reportHtml, toJson, restore, start, isBusy: () => busy, focusOn, centerOnLabel, getZoom: () => zoom, setZoom, markRead: () => { reportFrom = E.S.log.length; }, finalText: () => { const d = document.createElement("div"); d.innerHTML = finalReport(); return d.innerText; } };
  let pending = null;
  try { pending = sessionStorage.getItem("flattop-scruz-pending"); if (pending) sessionStorage.removeItem("flattop-scruz-pending"); } catch (e) { /* 使えない */ }
  if (pending) { restore(pending); start(); }
  setZoom(0.7);
})();
