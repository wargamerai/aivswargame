// ゲリラ AI対戦：サポートの板（見えている情報だけで計算する）
// Guerilla vs AI: Support panel (computed from public information only).
//
// 隠れた情報（AI の手札・AI の忠誠・山札の順）は、最初に publicView() で消してから計算します。
// Hidden information (AI hands, AI loyalties, deck order) is wiped by publicView() before anything is computed.
// ルールもAIも変えません。戦闘の確率は engine.js の戦闘の手順をそのまま数え上げます。
// Nothing here changes rules or AI. Combat odds enumerate the exact dice procedure of engine.js.
'use strict';
var GUASSIST = (function () {
  const E = (typeof GU !== 'undefined') ? GU : require('./engine.js');
  const AI = (typeof GUAI !== 'undefined') ? GUAI : require('./ai.js');
  const CARDS = E.CARDS;
  const bi = (ja, en) => ({ ja, en });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pc = x => (Math.round(x * 1000) / 10).toFixed(1) + '%';
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1);

  // ---------- 見えている情報だけの写し / public view ----------
  function publicView(G, s) {
    const V = JSON.parse(JSON.stringify(Object.assign({}, G, { log: [], lastRound: null, rounds: null, result: null })));
    for (const x of V.seats) if (x !== s) { V.P[x].hand = []; V.P[x].loy = null; }
    // AI だけの覚え（本当に欲しいもの・おとり）と、進行中のトレードの裏向きのカードも消す / AI memory and face-down trade cards
    V.aim = {};
    if (V.trade) V.trade = null;
    V.opts = Object.assign({}, V.opts, { cheat: false });
    V.deck = V.deck.map(() => -1);
    V.discard = V.discard.map((c, i, a) => (i === a.length - 1 ? c : -1)); // 見えるのは一番上だけ / only the top is visible
    V.aside = V.aside.map(() => -1);
    const mine = new Set(s != null && V.P[s] ? V.P[s].hand : []);
    for (const k of Object.keys(V.forced)) if (!mine.has(+k)) delete V.forced[k];
    V.rng = 0;
    return V;
  }

  // ---------- 戦闘の数え上げ / exact battle enumeration ----------
  const sumS = us => us.reduce((a, u) => a + u.s, 0);
  // 損失の組と「1枚だけ残ったリーダー」/ loss set + lone leader (as engine.combat)
  function applyLoss(cands, need, groups, fac) {
    const total = cands.reduce((a, c) => a + c.v, 0);
    const chosen = (!cands.length || total <= need) ? cands.map(c => c.cid) : E.autoLoss(cands, need);
    const pre = new Set(chosen), ext = [];
    for (const g of groups) {
      if (!g.u.some(u => pre.has(u)) && !pre.has(g.ld)) continue; // 触れたグループだけ / touched groups only
      if (g.cx == null && g.ld != null && !pre.has(g.ld) && g.u.every(u => pre.has(u))) ext.push(g.ld);
    }
    const removed = chosen.concat(ext);
    return { removed, pts: removed.reduce((a, c) => a + E.pval(c, fac), 0), total };
  }
  function settle(A, Dd, diff, defGroup, attGroups) {
    if (diff === 0) return { winner: null, removed: [], pts: 0, capture: false };
    const need = Math.abs(diff);
    if (Dd.un) return { winner: diff > 0 ? 'att' : 'def', removed: [], pts: 0, capture: false };
    if (diff > 0) {
      const cands = Dd.units.map(u => ({ cid: u.cid, v: E.lossv(u.cid, Dd.fac), p: E.pval(u.cid, Dd.fac) }));
      if (Dd.ld != null) cands.push({ cid: Dd.ld, v: 1, p: E.pval(Dd.ld, Dd.fac), leader: true });
      const r = applyLoss(cands, need, defGroup ? [defGroup] : [], Dd.fac);
      return { winner: 'att', removed: r.removed, pts: r.pts, capture: !!Dd.cx && need > r.total };
    }
    const cands = A.units.map(u => ({ cid: u.cid, v: E.lossv(u.cid, A.fac), p: E.pval(u.cid, A.fac) }));
    for (const x of A.lds) cands.push({ cid: x.cid, v: 1, p: E.pval(x.cid, A.fac), leader: true });
    const r = applyLoss(cands, need, attGroups, A.fac);
    return { winner: 'def', removed: r.removed, pts: r.pts, capture: false };
  }
  // 1回の戦闘のすべての結果（待伏せマーカーのサイ → 攻撃のサイ → 防御のサイ）
  // every outcome of one battle (ambush-marker die, then attack die, then defence die)
  function battle(A, Dd, amb, defGroup, attGroups) {
    const br = [];
    if (!Dd.un && Dd.units.length && amb > 0) {
      const best = Dd.units.slice().sort((a, b) => b.s - a.s)[0];
      br.push({ p: Math.min(amb, 10) / 10, dbl: best.cid, used: true });
      if (amb < 10) br.push({ p: 1 - amb / 10, dbl: null, used: false });
    } else br.push({ p: 1, dbl: null, used: false });
    const aS = sumS(A.units), out = [];
    for (const b of br) {
      const dS = Dd.un ? 10 : Dd.units.reduce((a, u) => a + u.s * (u.cid === b.dbl ? 2 : 1), 0);
      const cnt = new Map();
      for (let ra = 1; ra <= 10; ra++) for (let rd = 1; rd <= 10; rd++) {
        const av = aS + A.mod + ra - A.iso, dv = Dd.un ? dS + rd : dS + Dd.mod + Dd.df + rd - Dd.iso;
        cnt.set(av - dv, (cnt.get(av - dv) || 0) + 1);
      }
      for (const [diff, n] of cnt) out.push(Object.assign({ p: b.p * n / 100, diff, used: b.used }, settle(A, Dd, diff, defGroup, attGroups)));
    }
    return out;
  }
  function summarize(outs, Dd) {
    const r = { win: 0, tie: 0, lose: 0, elim: 0, mine: 0, theirs: 0 };
    for (const o of outs) {
      if (o.winner === 'att') {
        r.win += o.p; r.theirs += o.p * o.pts;
        if (Dd.un || o.capture || (!Dd.cx && Dd.units.length && Dd.units.every(u => o.removed.includes(u.cid)))) r.elim += o.p;
      } else if (o.winner === 'def') { r.lose += o.p; r.mine += o.p * o.pts; } else r.tie += o.p;
    }
    return r;
  }
  // 機甲部隊の連続攻撃（防御側は一番強いユニットで受け、攻撃側は勝つ限り続ける）
  // Armor Column chain (defender meets it with the strongest unit; attacker continues while winning)
  function armorChain(V, ag, tg, amb0) {
    const df = tg.cx != null ? CARDS[tg.cx].df : 0, iso = E.isoLvl(tg);
    const A = E.attackerOf(V, [ag]); A.armorAtt = true;
    const attG = [{ cx: null, ld: null, u: ag.u.slice() }];
    const memo = new Map();
    let first = null;
    function f(u, ld, amb, k) {
      const key = u.join(',') + '|' + ld + '|' + amb + '|' + k;
      if (memo.has(key)) return memo.get(key);
      const pick = u.length ? u.slice().sort((x, y) => E.str(y, 'R') - E.str(x, 'R'))[0] : null;
      const Dd = { seat: tg.seat, fac: 'R', gid: tg.id, units: pick != null ? [{ cid: pick, s: E.str(pick, 'R') }] : [], ld, mod: ld != null ? E.lmod(ld, 'R') : 0, df, iso, cx: tg.cx != null, un: false };
      const outs = battle(A, Dd, amb, { cx: tg.cx, ld, u }, attG);
      if (k === 0) first = summarize(outs, Dd);
      const r = { elim: 0, theirs: 0, mine: 0 };
      for (const o of outs) {
        if (o.winner === 'def') { r.mine += o.p * o.pts; continue; }
        if (o.winner !== 'att') continue;
        r.theirs += o.p * o.pts;
        if (!o.removed.length && !o.capture) continue;
        const u2 = u.filter(x => !o.removed.includes(x)), ld2 = o.removed.includes(ld) ? null : ld;
        if (o.capture || (tg.cx == null && !u2.length)) { r.elim += o.p; continue; }
        if (k + 1 >= 8) continue;
        const sub = f(u2, ld2, o.used ? amb - 1 : amb, k + 1);
        r.elim += o.p * sub.elim; r.theirs += o.p * sub.theirs; r.mine += o.p * sub.mine;
      }
      memo.set(key, r);
      return r;
    }
    const r = f(tg.u.slice(), tg.ld, amb0, 0);
    return { win: first.win, tie: first.tie, lose: first.lose, elim: r.elim, mine: r.mine, theirs: r.theirs };
  }
  const dieCount = pred => { let n = 0; for (let r = 1; r <= 10; r++) if (pred(r)) n++; return n / 10; };
  const dice2 = pred => { let n = 0; for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) if (pred(a, b)) n++; return n / 100; };

  // ---------- 文 / text ----------
  const gn = id => 'G' + id;
  function modeT(V, tg, m, l) {
    const j = l === 'ja';
    if (m === 'side') return j ? '横向きのユニットだけ' : 'sideways units only';
    if (m === 'all') return j ? 'すべてのユニット' : 'all units';
    if (typeof m === 'number') return j ? `${E.cname(m, 'ja', tg.fac)}を狙う` : `target ${E.cname(m, 'en', tg.fac)}`;
    if (tg && tg.cx != null) return j ? '守備隊とコンプレックス' : 'garrison and Complex';
    if (tg && E.sideways(tg).length) return j ? '指揮下のユニット' : 'units in command';
    return '';
  }
  function actText(V, a, l) {
    const j = l === 'ja', cn = (c, f) => E.cname(c, l, f), sep = j ? '・' : ', ';
    const g = id => E.grp(V, id);
    switch (a.type) {
      case 'tv': { const t = E.groupOf(V, a.cid); return j ? `テレビ局のプロパガンダ → ${cn(a.cid, t.fac)}（${gn(t.id)}）` : `TV propaganda → ${cn(a.cid, t.fac)} (${gn(t.id)})`; }
      case 'police': { const t = g(a.tgt); return j ? `警察署で暗殺 → ${cn(t.ld, t.fac)}（${gn(t.id)}）` : `Policia assassination → ${cn(t.ld, t.fac)} (${gn(t.id)})`; }
      case 'assassin': { const t = g(a.tgt); return j ? `暗殺 → ${cn(t.ld, t.fac)}（${gn(t.id)}）` : `Assassin → ${cn(t.ld, t.fac)} (${gn(t.id)})`; }
      case 'air': { const t = g(a.tgt); return a.cid != null ? (j ? `空爆 → ${cn(a.cid, t.fac)}（${gn(t.id)}）` : `Air strike → ${cn(a.cid, t.fac)} (${gn(t.id)})`) : (j ? `空爆 → ${cn(t.cx)}（${gn(t.id)}）` : `Air strike → ${cn(t.cx)} (${gn(t.id)})`); }
      case 'attack': {
        if (a.tgt === 'UN') return j ? `${gn(a.gid)}で国連の介入を攻撃` : `${gn(a.gid)} attacks the U.N.`;
        const m = modeT(V, g(a.tgt), a.mode, l);
        return (j ? `${gn(a.gid)}で${gn(a.tgt)}を攻撃` : `${gn(a.gid)} attacks ${gn(a.tgt)}`) + (m ? (j ? `（${m}）` : ` (${m})`) : '') + (a.arms != null ? (j ? '（武器庫で2回目）' : ' (Arms Cache, 2nd attack)') : '');
      }
      case 'armor': return j ? `機甲部隊 ${gn(a.gid)} で ${gn(a.tgt)} を攻撃` : `Armor Column ${gn(a.gid)} attacks ${gn(a.tgt)}`;
      case 'aa': {
        if (a.mode === 'combine') { const m = modeT(V, g(a.tgt), a.tmode, l); return (j ? `エアアサルト：${gn(a.gids[0])}と${gn(a.gids[1])}の合同攻撃 → ${gn(a.tgt)}` : `Air Assault: ${gn(a.gids[0])} + ${gn(a.gids[1])} attack ${gn(a.tgt)}`) + (m ? (j ? `（${m}）` : ` (${m})`) : ''); }
        if (a.mode === 'deploy') return j ? `エアアサルト：${a.cards.map(c => cn(c, 'G')).join(sep)}を配備してすぐ${gn(a.tgt)}を攻撃` : `Air Assault: deploy ${a.cards.map(c => cn(c, 'G')).join(sep)} and attack ${gn(a.tgt)}`;
        return j ? `エアアサルト：孤立した${gn(a.gid)}を強化して攻撃` : `Air Assault: reinforce isolated ${gn(a.gid)} and attack`;
      }
      case 'cut': return j ? `補給遮断：${gn(a.gid)}が${gn(a.tgt)}の補給を断つ` : `Supply Cut: ${gn(a.gid)} cuts ${gn(a.tgt)}`;
      case 'demolish': { const t = g(a.tgt); return j ? `武器庫で解体攻撃 → ${cn(t.cx)}（${gn(t.id)}）` : `Arms Cache demolition → ${cn(t.cx)} (${gn(t.id)})`; }
      case 'destroy': return j ? `${gn(a.gid)}の反政府軍コンプレックスを破壊して得点` : `Destroy ${gn(a.gid)}'s Rebel Complex for points`;
      case 'relief': return j ? `武器庫で${gn(a.gid)}の孤立を救援` : `Arms Cache: relieve ${gn(a.gid)}`;
      case 'deploy': return j ? `${E.FN[a.fac].ja}のグループを配備：${a.cards.map(c => cn(c, a.fac)).join(sep)}` : `Deploy a ${E.FN[a.fac].en} group: ${a.cards.map(c => cn(c, a.fac)).join(sep)}`;
      case 'reinforce': { const t = g(a.gid); return j ? `${gn(a.gid)}を強化：${a.cards.map(c => cn(c, t.fac)).join(sep)}` : `Reinforce ${gn(a.gid)}: ${a.cards.map(c => cn(c, t.fac)).join(sep)}`; }
      case 'palace': return j ? `大統領官邸：${gn(a.gid)}にリーダーを入れる` : `Palace: place the leader in ${gn(a.gid)}`;
      case 'recon': return j ? `偵察哨戒（${gn(a.gid)}）でプレイヤー${a.target}の手札を調べる` : `Recon Patrol (${gn(a.gid)}): inspect Player ${a.target}'s hand`;
      case 'un': return j ? `国連の介入：プレイヤー${a.prot}を守る` : `U.N. Intervention: protect Player ${a.prot}`;
      case 'repair': return j ? `${gn(a.gid)}のコンプレックスを修復` : `Repair ${gn(a.gid)}'s Complex`;
      case 'discard': return j ? `捨てる：${a.cards.map(c => cn(c)).join(sep)}` : `Discard: ${a.cards.map(c => cn(c)).join(sep)}`;
      case 'barracks': return j ? '兵舎で捨札から取る' : 'Barracks: take from the discard pile';
      case 'port': return j ? '港湾で捨札から取る' : 'Port: take from the discard pile';
      case 'draw': return j ? '手札の上限までカードを引く' : 'Draw up to hand capacity';
      case 'ambush': return j ? '待伏せマーカーを1つ買う' : 'Buy 1 ambush marker point';
    }
    return a.type;
  }

  // ---------- 1. いまの形 / situation ----------
  function situation(V, s) {
    const loy = V.P[s].loy, fs = V.fs, out = { fs: { G: fs.G, R: fs.R }, loy, deck: V.deck.length, n: V.n, two: V.n >= 5 && !(V.opts && V.opts.oneDeck), pass: V.deckPass, discard: V.discard.length };
    if (loy === 'G' || loy === 'R') out.lead = fs[loy] - fs[E.opp(loy)];
    else out.gap = Math.abs(fs.G - fs.R);
    if (V.sudden) { const th = E.SD[V.sudden.idx]; out.sudden = { th, pEnd: (11 - th) / 10 }; }
    return out;
  }
  // ---------- 2. おすすめの手 / suggestions (ai.js の決まりをそのまま使う) ----------
  function suggestions(V, s) {
    if (V.stage === 'initdeploy') {
      if (!V.P[s].hand.length) return { notTurn: true };
      const plan = AI.decide(V, s, 'initialDeploy', {}, E) || [];
      return { init: plan.map(p => ({ id: p.cards.some(c => E.K(c) === 'complex') ? 'I1' : p.cards.some(c => E.K(c) === 'leader') ? 'I2' : 'I3', a: { type: 'deploy', fac: p.fac, cards: p.cards } })) };
    }
    if (!V.turn || V.turn.seat !== s || V.turn.done) return { notTurn: true };
    const W = JSON.parse(JSON.stringify(V));
    W.turn.skip = {};
    const out = [];
    for (let i = 0; i < 12; i++) { // 手札のカードの順位のために、決まりを順に多めに見る / walk more rules to rank every card in hand
      const n = AI.next(W, s, E, { assist: true });
      if (!n) break;
      const why = n.a.why; delete n.a.why;
      out.push({ id: n.rule.id, rule: bi(n.rule.ja, n.rule.en), a: n.a, why });
      W.turn.skip[n.rule.id] = true;
    }
    return { list: out.slice(0, 3), all: out, ended: !!V.turn.ended };
  }
  // ---------- 3. 攻撃の見込み / attack odds ----------
  function attackOdds(V, s) {
    if (!V.turn || V.turn.seat !== s || V.turn.done) return { notTurn: true };
    const rows = [], hand = V.P[s].hand, H = k => hand.find(c => E.K(c) === k);
    const ok = a => !E.check(V, s, a);
    const arms = H('arms');
    for (const g of E.groupsOf(V, s)) {
      if (g.armor) {
        for (const tg of V.groups) { const a = { type: 'armor', gid: g.id, tgt: tg.id }; if (ok(a)) rows.push({ a, kind: 'armor', r: armorChain(V, g, tg, V.P[tg.seat].amb) }); }
        continue;
      }
      if (g.cx != null || !g.u.length) continue;
      for (const tg of V.groups) for (const mode of E.defModes(tg)) {
        const a = { type: 'attack', gid: g.id, tgt: tg.id, mode };
        if (g.att && arms != null) a.arms = arms;
        if (!ok(a)) continue;
        const A = E.attackerOf(V, [g]), Dd = E.defenderOf(V, tg, mode);
        rows.push({ a, kind: tg.cx != null ? 'cx' : 'grp', r: summarize(battle(A, Dd, V.P[tg.seat].amb, tg, [g]), Dd) });
      }
      if (V.un) {
        const a = { type: 'attack', gid: g.id, tgt: 'UN', mode: 'cmd' };
        if (g.att && arms != null) a.arms = arms;
        if (ok(a)) { const A = E.attackerOf(V, [g]), Dd = { seat: V.un.seat, fac: 'U', units: [], ld: null, mod: 0, df: 0, iso: 0, un: true }; rows.push({ a, kind: 'un', r: summarize(battle(A, Dd, 0, null, [g]), Dd) }); }
      }
    }
    const aa = H('aa');
    if (aa != null) {
      const gs = E.groupsOf(V, s).filter(g => g.fac === 'G' && g.cx == null && !g.armor && g.u.length);
      for (let i = 0; i < gs.length; i++) for (let k = i + 1; k < gs.length; k++) for (const tg of V.groups) for (const m of E.defModes(tg)) {
        const a = { type: 'aa', card: aa, mode: 'combine', gids: [gs[i].id, gs[k].id], tgt: tg.id, tmode: m };
        if (!ok(a)) continue;
        const A = E.attackerOf(V, [gs[i], gs[k]]), Dd = E.defenderOf(V, tg, m);
        rows.push({ a, kind: tg.cx != null ? 'cx' : 'grp', r: summarize(battle(A, Dd, V.P[tg.seat].amb, tg, [gs[i], gs[k]]), Dd) });
      }
    }
    // 特別な攻撃（サイ1〜2個）/ special attacks
    const sp = [];
    for (const tg of V.groups) {
      for (const u of tg.u) {
        const a = { type: 'air', tgt: tg.id, cid: u };
        if (ok(a)) {
          const dv0 = E.str(u, tg.fac) + E.modOf(tg) - E.isoLvl(tg);
          const last = tg.cx == null && tg.u.length === 1 && tg.ld != null;
          sp.push({ a, p: dice2((r1, r2) => 6 + r1 > dv0 + r2), pts: E.pval(u, tg.fac) + (last ? E.pval(tg.ld, tg.fac) : 0) });
        }
        const t = { type: 'tv', cid: u };
        if (ok(t)) { const v = E.str(u, tg.fac) + E.modOf(tg); sp.push({ a: t, p: dieCount(r => r - v >= 1), pts: E.pval(u, tg.fac) + (tg.cx == null && tg.u.length === 1 && tg.ld != null ? E.pval(tg.ld, tg.fac) : 0) }); }
      }
      if (tg.cx != null) {
        const df = CARDS[tg.cx].df, a = { type: 'air', tgt: tg.id, cid: null };
        if (ok(a)) sp.push({ a, p: dice2((r1, r2) => 6 + r1 - (df + r2 - E.isoLvl(tg)) > 0), pd: dice2((r1, r2) => { const d = 6 + r1 - (df + r2 - E.isoLvl(tg)); return d > 0 && tg.dmg + d > df; }), cx: true, gov: ownsGov(V, s, 'airfield') });
        if (arms != null) { const d = { type: 'demolish', card: arms, tgt: tg.id }; if (ok(d)) sp.push({ a: d, p: dice2((r1, r2) => 6 + r1 - (df + r2) > 0), pd: dice2((r1, r2) => { const x = 6 + r1 - (df + r2); return x > 0 && tg.dmg + x > df; }), cx: true, vp: CARDS[tg.cx].vp }); }
      }
      if (tg.ld != null) {
        const mod = E.lmod(tg.ld, tg.fac), pk = dieCount(r => r - mod >= 6), pts = E.pval(tg.ld, tg.fac);
        const pa = { type: 'police', tgt: tg.id }; if (ok(pa)) sp.push({ a: pa, p: pk, pts: Math.max(0, pts), bg: true });
        const as = H('assbody'); if (as != null) { const x = { type: 'assassin', card: as, tgt: tg.id }; if (ok(x)) sp.push({ a: x, p: pk, pts: Math.max(0, pts), bg: true }); }
      }
    }
    rows.sort((x, y) => y.r.win - x.r.win);
    sp.sort((x, y) => y.p - x.p);
    return { rows, sp, phase: V.turn.phase };
  }
  function ownsGov(V, s, key) { const g = E.ownsFn(V, s, key); return g ? g.fac === 'G' : false; }

  // ---------- 4. 守りの危なさ / defence risk ----------
  function hypoTurn(V, seat) {
    const W = JSON.parse(JSON.stringify(V));
    W.stage = 'turn';
    W.turn = { seat, phase: 'A', base: 2, bank: 0, bankFac: null, bridge: false, repair: false, air: false, police: false, tv: false, barracks: false, ended: false, done: false };
    for (const g of W.groups) g.att = false;
    return W;
  }
  function defenceRisk(V, s) {
    const Ws = {}, rows = [];
    const W = x => (Ws[x] = Ws[x] || hypoTurn(V, x));
    for (const mg of E.groupsOf(V, s)) {
      const threats = [];
      for (const eg of V.groups) {
        if (eg.seat === s || eg.fac === mg.fac || eg.cx != null || !eg.u.length) continue;
        const w = W(eg.seat), wg = E.grp(w, eg.id), wt = E.grp(w, mg.id);
        if (eg.armor) {
          if (E.check(w, eg.seat, { type: 'armor', gid: eg.id, tgt: mg.id })) continue;
          threats.push({ eg, armor: true, r: armorChain(w, wg, wt, w.P[s].amb) });
          continue;
        }
        let worst = null;
        for (const mode of E.defModes(wt)) {
          if (E.check(w, eg.seat, { type: 'attack', gid: eg.id, tgt: mg.id, mode })) continue;
          const A = E.attackerOf(w, [wg]), Dd = E.defenderOf(w, wt, mode);
          const r = summarize(battle(A, Dd, w.P[s].amb, wt, [wg]), Dd);
          if (!worst || r.win > worst.r.win) worst = { eg, mode, r };
        }
        if (worst) threats.push(worst);
      }
      threats.sort((x, y) => y.r.win - x.r.win);
      rows.push({ g: mg, threats });
    }
    return { rows, prot: E.protectedSeat(V, s) };
  }

  // ---------- 5. 得点の見込み / score if the round ended now ----------
  function scoreNow(V, s) {
    const fs = { G: V.fs.G, R: V.fs.R }, mineCx = [];
    let mine = V.P[s].score;
    for (const g of V.groups) if (g.cx != null) {
      const v = Math.max(0, CARDS[g.cx].vp - E.isoLvl(g) - g.dmg);
      fs[g.fac] += v;
      if (g.seat === s) { mine += v; mineCx.push({ cx: g.cx, v, fac: g.fac }); }
    }
    const win = fs.G >= fs.R ? 'G' : 'R', gap = Math.abs(fs.G - fs.R), loy = V.P[s].loy;
    const full = loy === 'M' ? gap < 25 : loy === win;
    return { fs, win, gap, loy, base: V.P[s].score, mine, mineCx, full, got: full ? mine : Math.floor(mine / 2), total: V.P[s].total, multi: V.opts.rounds > 1 };
  }

  // ---------- 6. 手札のカード / hand cards ----------
  function handInfo(V, s) {
    const hand = V.P[s].hand, myTurn = !!(V.turn && V.turn.seat === s && !V.turn.done);
    const ok = a => myTurn && !E.check(V, s, a);
    const mineG = E.groupsOf(V, s), others = V.groups.filter(g => g.seat !== s);
    const out = [];
    for (const c of hand) {
      const k = E.K(c), uses = [];
      let when = null;
      const tryA = a => { if (uses.length < 6 && ok(a)) uses.push(a); };
      if (k === 'unit' || k === 'armor') {
        for (const f of ['G', 'R']) tryA({ type: 'deploy', fac: f, cards: [c] });
        if (k === 'unit') for (const g of V.groups) tryA({ type: 'reinforce', gid: g.id, cards: [c] });
      } else if (k === 'leader') {
        for (const f of ['G', 'R']) { const u = hand.find(x => E.K(x) === 'unit' && ok({ type: 'deploy', fac: f, cards: [c, x] })); if (u != null) tryA({ type: 'deploy', fac: f, cards: [c, u] }); }
        for (const g of V.groups) tryA({ type: 'reinforce', gid: g.id, cards: [c] });
        for (const g of others) tryA({ type: 'palace', ld: c, gid: g.id });
      } else if (k === 'arms') {
        for (const g of others) tryA({ type: 'demolish', card: c, tgt: g.id });
        for (const g of mineG) tryA({ type: 'relief', card: c, gid: g.id });
        for (const g of mineG) if (g.att) for (const tg of others) for (const m of E.defModes(tg)) tryA({ type: 'attack', gid: g.id, tgt: tg.id, mode: m, arms: c });
        when = bi('反政府軍で攻撃する戦闘では、攻撃ユニット1枚を2倍にできます。', 'In a battle where you attack as Rebels, it can double one attacking unit.');
      } else if (k === 'aa') {
        const gs = mineG.filter(g => g.fac === 'G' && g.cx == null && !g.armor);
        for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) for (const tg of others) for (const m of E.defModes(tg)) tryA({ type: 'aa', card: c, mode: 'combine', gids: [gs[i].id, gs[j].id], tgt: tg.id, tmode: m });
        for (const u of hand.filter(x => E.K(x) === 'unit')) for (const tg of others) for (const m of E.defModes(tg)) tryA({ type: 'aa', card: c, mode: 'deploy', cards: [u], tgt: tg.id, tmode: m });
        for (const g of mineG) if (g.iso) for (const u of hand.filter(x => E.K(x) === 'unit')) tryA({ type: 'aa', card: c, mode: 'reinforce', gid: g.id, cards: [u] });
      } else if (k === 'cut') {
        for (const g of mineG) for (const tg of others) tryA({ type: 'cut', card: c, gid: g.id, tgt: tg.id });
      } else if (k === 'recon') {
        for (const g of mineG) for (const t of V.seats) tryA({ type: 'recon', card: c, gid: g.id, target: t });
      } else if (k === 'assbody') {
        for (const g of others) tryA({ type: 'assassin', card: c, tgt: g.id });
        when = bi('ボディーガードとしては、あなたのリーダーが暗殺・警察署に狙われたときに使います。', 'As Bodyguard, it is played when your leader is targeted by Assassin or Policia.');
      } else if (k === 'ambinf') {
        when = bi('手番の行動では使いません。戦闘のとき（攻撃でも防御でも）に使います。', 'Not a turn action: played during a battle (attacking or defending).');
      } else if (k === 'atrpress') {
        when = bi('手番の行動では使いません。得点の出た戦闘の直後に使います。', 'Not a turn action: played right after a battle that scores points.');
      } else if (k === 'un') {
        for (const t of V.seats) tryA({ type: 'un', card: c, prot: t });
        if (!V.atrocity) when = bi('このラウンドに残虐行為が起きるまで使えません。', 'Cannot be used until an Atrocity happens this round.');
      }
      out.push({ cid: c, k, uses, when, forced: V.forced[c] || null, discard: ok({ type: 'discard', cards: [c] }) });
    }
    return { cards: out, myTurn };
  }

  // ---------- 7. 手番でできること / what you can do on your turn ----------
  // [type, phase, cost, 説明, description, 候補がないときの理由]
  const TURN_ACTS = [
    ['withdraw', 'A', bi('1（橋梁なら0）', '1 (0 with Bridge)'), bi('撤退：グループのユニット・リーダーを手札に戻す（コンプレックスは戻せない）。', 'Withdraw: return units/leaders of a group to your hand (never a Complex).'), bi('撤退できるグループがありません。', 'No group that can withdraw.')],
    ['attack', 'B', bi('1', '1'), bi('攻撃：グループ1つが相手派閥のグループを攻撃（1手番に1回。成功の可能性が必要）。', 'Attack: one group attacks an opposing group (once per turn; must have a chance to succeed).'), bi('攻撃できるグループと相手がありません。', 'No group and target for an attack.')],
    ['armor', 'B', bi('1', '1'), bi('機甲部隊の攻撃：反政府軍のユニットを1枚ずつ続けて攻撃する。', 'Armor Column attack: attacks Rebel units one at a time, continuing.'), bi('場に機甲部隊がありません。', 'No Armor Column in play.')],
    ['cut', 'B', bi('1', '1'), bi('補給遮断（カード）：攻撃の代わりに相手のグループを孤立させる。', 'Supply Cut (card): isolate an opposing group instead of attacking.'), bi('補給遮断のカードがありません。', 'No Supply Cut card.')],
    ['air', 'B', bi('1', '1'), bi('空爆（飛行場）：相手派閥のユニットかコンプレックスを 6＋サイ で攻撃（1手番に1回）。', 'Air strike (Airfield): 6 + die against an opposing unit or Complex (once per turn).'), bi('使える飛行場を持っていません。', 'You do not control a working Airfield.')],
    ['tv', 'B', bi('0', '0'), bi('プロパガンダ（テレビ局）：相手派閥の一番弱いユニットを狙う（1手番に1回）。', 'Propaganda (TV Station): target the weakest opposing unit (once per turn).'), bi('使えるテレビ局を持っていません。', 'You do not control a working TV Station.')],
    ['police', 'B', bi('1', '1'), bi('警察署：他のプレイヤーの同じ派閥のリーダーを暗殺（1手番に1回）。', "Policia: kill another player's leader of the same faction (once per turn)."), bi('使える警察署を持っていません。', 'You do not control a working Policia.')],
    ['assassin', 'B', bi('1', '1'), bi('暗殺（カード）：他のプレイヤーのリーダーを狙う。', "Assassin (card): target another player's leader."), bi('暗殺のカードがありません。', 'No Assassin card.')],
    ['demolish', 'B', bi('1', '1'), bi('解体攻撃（武器庫）：他人の政府軍コンプレックスを 6＋サイ 対 DF＋サイ で攻撃。', "Demolition (Arms Cache): 6 + die vs DF + die on another player's Government Complex."), bi('武器庫のカードがありません。', 'No Arms Cache card.')],
    ['destroy', 'B', bi('1', '1'), bi('自分の反政府軍コンプレックスを破壊して得点にする。', 'Destroy your own Rebel Complex for its points.'), bi('自分の反政府軍コンプレックスがありません。', 'You have no Rebel Complex.')],
    ['aa', 'B', bi('1', '1'), bi('エアアサルト（カード・政府軍）：配備してすぐ攻撃、合同攻撃、孤立したグループの強化。', 'Air Assault (card, Government): deploy and attack, combined attack, or reinforce an isolated group.'), bi('エアアサルトのカードがありません。', 'No Air Assault card.')],
    ['recon', 'B', bi('0', '0'), bi('偵察哨戒（カード）：単独の政府軍ユニットのグループで相手の手札を調べる。', 'Recon Patrol (card): a lone Government unit group inspects a hand.'), bi('偵察哨戒のカードがありません。', 'No Recon Patrol card.')],
    ['deploy', 'C', bi('1（橋梁なら0）', '1 (0 with Bridge)'), bi('配備：手札から新しいグループを置く。', 'Deploy: place a new group from your hand.'), bi('配備できるカードがありません。', 'No cards to deploy.')],
    ['reinforce', 'C', bi('1（橋梁なら0）', '1 (0 with Bridge)'), bi('強化：手札のユニット・リーダーをグループに加える（他人のグループにも可）。', "Reinforce: add units/leaders from hand to a group (also another player's)."), bi('強化に使えるカードか空きがありません。', 'No card or room to reinforce.')],
    ['un', 'C', bi('1', '1'), bi('国連の介入（カード）：残虐行為の後、プレイヤー1人を守る。', 'U.N. Intervention (card): after an Atrocity, protect one player.'), bi('国連の介入のカードがありません。', 'No U.N. Intervention card.')],
    ['palace', 'C', bi('1', '1'), bi('大統領官邸：他人の同じ派閥のグループにリーダーを入れる。', "Presidential Palace: place a leader into another player's group of its faction."), bi('使える大統領官邸を持っていません。', 'You do not control a working Palace.')],
    ['relief', 'C', bi('1', '1'), bi('救援（武器庫）：孤立した自分の反政府軍グループを救う。', 'Relief (Arms Cache): end the isolation of your Rebel group.'), bi('武器庫のカードか孤立した反政府軍グループがありません。', 'No Arms Cache or isolated Rebel group.')],
    ['trade', 'D', bi('1', '1'), bi('トレードの申し出：手札のカードを表か裏で出し、見返りに欲しいものを言う。ほかのプレイヤーが順に見返りを出し、1つを受けるか全部断る。', 'Offer a trade: put cards from your hand face up or down and say what you want; the others answer in turn; accept one answer or refuse all.'), bi('手札がありません。', 'Your hand is empty.')],
    ['discard', 'E', bi('1', '1'), bi('捨札：手札を4枚まで捨てる。', 'Discard: up to 4 cards from your hand.'), bi('手札がありません。', 'Your hand is empty.')],
    ['repair', 'E', bi('1', '1'), bi('修復：破損したコンプレックスをサイの半分だけ直す（1手番に1回）。', 'Repair: fix half a die of damage on your Complex (once per turn).'), bi('破損した自分のコンプレックスがありません。', 'You have no damaged Complex.')],
    ['barracks', 'F', bi('0', '0'), bi('兵舎：捨札から一番上のユニット・リーダー・偵察哨戒を1枚取る（1手番に1回）。', 'Barracks: take the topmost unit, leader or Recon Patrol from the discard pile (once per turn).'), bi('', '')],
    ['port', 'F', bi('1', '1'), bi('港湾：捨札から武器庫（反政府軍）か機甲部隊・エアアサルト（政府軍）を取る。', 'Port: take Arms Cache (Rebel) or Armor Column / Air Assault (Government) from the discard pile.'), bi('', '')],
    ['draw', 'F', bi('1', '1'), bi('ドロー：手札の上限までカードを引く。赤いカードを引いたら手番は終わり。', 'Draw up to hand capacity; drawing a red card ends the turn.'), bi('', '')],
    ['ambush', '*', bi('1', '1'), bi('待伏せマーカーを1つ買う（いつでも。防御のときサイがマーカー以下で待ち伏せと同じ効果）。', 'Buy 1 ambush marker point (any phase; when defending, a die ≤ the marker acts as an Ambush).'), bi('', '')],
  ];
  function turnCands(V, s, type) {
    const hand = V.P[s].hand, H = k => hand.filter(c => E.K(c) === k), mine = E.groupsOf(V, s), others = V.groups.filter(g => g.seat !== s), out = [];
    const units = H('unit'), lds = H('leader');
    switch (type) {
      case 'withdraw': for (const g of mine) { const cs = [g.ld, ...g.u].filter(x => x != null); if (cs.length) out.push({ type, gid: g.id, cards: cs }); for (const c of cs) out.push({ type, gid: g.id, cards: [c] }); } break;
      case 'attack': for (const g of mine) { const arms = g.att ? H('arms')[0] : undefined; for (const tg of others) for (const m of E.defModes(tg)) out.push({ type, gid: g.id, tgt: tg.id, mode: m, arms }); if (V.un) out.push({ type, gid: g.id, tgt: 'UN', mode: 'cmd', arms }); } break;
      case 'armor': for (const g of mine.filter(g => g.armor)) for (const tg of others) out.push({ type, gid: g.id, tgt: tg.id }); break;
      case 'cut': for (const c of H('cut').slice(0, 1)) for (const g of mine) for (const tg of others) out.push({ type, card: c, gid: g.id, tgt: tg.id }); break;
      case 'air': if (E.ownsFn(V, s, 'airfield')) for (const tg of others) { for (const u of tg.u) out.push({ type, tgt: tg.id, cid: u }); if (tg.cx != null) out.push({ type, tgt: tg.id, cid: null }); } break;
      case 'tv': if (E.ownsFn(V, s, 'tv')) for (const tg of others) for (const u of tg.u) out.push({ type, cid: u }); break;
      case 'police': if (E.ownsFn(V, s, 'policia')) for (const tg of others) out.push({ type, tgt: tg.id }); break;
      case 'assassin': for (const c of H('assbody').slice(0, 1)) for (const tg of others) out.push({ type, card: c, tgt: tg.id }); break;
      case 'demolish': for (const c of H('arms').slice(0, 1)) for (const tg of others) out.push({ type, card: c, tgt: tg.id }); break;
      case 'destroy': for (const g of mine) if (g.cx != null && g.fac === 'R') out.push({ type, gid: g.id, arms: g.att ? H('arms')[0] : undefined }); break;
      case 'aa': for (const c of H('aa').slice(0, 1)) {
        const gs = mine.filter(g => g.fac === 'G' && g.cx == null && !g.armor);
        for (let i = 0; i < gs.length; i++) for (let k = i + 1; k < gs.length; k++) for (const tg of others) for (const m of E.defModes(tg)) out.push({ type, card: c, mode: 'combine', gids: [gs[i].id, gs[k].id], tgt: tg.id, tmode: m });
        for (const u of units) for (const tg of others) for (const m of E.defModes(tg)) out.push({ type, card: c, mode: 'deploy', cards: [u], tgt: tg.id, tmode: m });
        for (const g of mine) if (g.iso) for (const u of units) out.push({ type, card: c, mode: 'reinforce', gid: g.id, cards: [u] });
      } break;
      case 'recon': for (const c of H('recon').slice(0, 1)) for (const g of mine) for (const t of V.seats) if (t !== s) out.push({ type, card: c, gid: g.id, target: t }); break;
      case 'deploy': for (const f of ['G', 'R']) { for (const u of units.concat(H('armor'))) out.push({ type, fac: f, cards: [u] }); for (const l of lds) for (const u of units) out.push({ type, fac: f, cards: [l, u] }); } break;
      case 'reinforce': for (const g of V.groups) for (const c of units.concat(lds)) out.push({ type, gid: g.id, cards: [c] }); break;
      case 'un': for (const c of H('un').slice(0, 1)) for (const t of V.seats) out.push({ type, card: c, prot: t }); break;
      case 'palace': if (E.ownsFn(V, s, 'palace')) for (const l of lds) for (const g of others) out.push({ type, ld: l, gid: g.id }); break;
      case 'relief': for (const c of H('arms').slice(0, 1)) for (const g of mine) if (g.iso && g.fac === 'R') out.push({ type, card: c, gid: g.id }); break;
      case 'discard': if (hand.length) out.push({ type, cards: [hand[0]] }); break;
      case 'repair': for (const g of mine) if (g.cx != null && g.dmg) out.push({ type, gid: g.id }); break;
      case 'trade': if (hand.length) out.push({ type, cards: [{ cid: hand[0], up: true }], want: [], to: null }); break;
      default: out.push({ type });
    }
    return out;
  }
  function turnActions(V, s) {
    const myTurn = !!(V.turn && V.turn.seat === s && !V.turn.done && V.stage === 'turn');
    const rows = TURN_ACTS.map(([type, ph, cost, desc, none]) => {
      if (!myTurn) return { type, ph, cost, desc, ok: false, why: null };
      const cs = turnCands(V, s, type);
      let err = null;
      for (const a of cs) { const e = E.check(V, s, a); if (!e) return { type, ph, cost, desc, ok: true, n: cs.filter(x => !E.check(V, s, x)).length }; if (!err) err = e; }
      return { type, ph, cost, desc, ok: false, why: err || none };
    });
    return { rows, myTurn, phase: V.turn ? V.turn.phase : null, left: V.turn ? E.actionsLeft(V) : 0, bank: V.turn ? V.turn.bank : 0 };
  }

  // ---------- 手札のカードごとに、すること（おすすめの順）/ per-card plan, best first ----------
  function cardsOfAct(a) { return [].concat(a.cards || [], a.card != null ? [a.card] : [], a.ld != null ? [a.ld] : [], a.arms != null ? [a.arms] : []); }
  function cardPlan(V, s, acts, lang) {
    const j = lang === 'ja', hand = V.P[s].hand, done = new Set(), out = [];
    const g = id => E.grp(V, id);
    for (const a of acts) for (const c of cardsOfAct(a)) {
      if (!hand.includes(c) || done.has(c)) continue;
      done.add(c);
      let fac = a.fac || (a.gid != null && g(a.gid) ? g(a.gid).fac : undefined), what;
      switch (a.type) {
        case 'deploy': what = j ? `${E.FN[a.fac].ja}で配備する` : `deploy as ${E.FN[a.fac].en}`; break;
        case 'reinforce': what = j ? `${gn(a.gid)} を強化する` : `reinforce ${gn(a.gid)}`; break;
        case 'assassin': what = j ? `${gn(a.tgt)} のリーダーを狙う` : `target ${gn(a.tgt)}'s leader`; break;
        case 'discard': what = j ? '捨てる' : 'discard'; break;
        case 'attack': case 'destroy': what = j ? `${gn(a.gid)} の攻撃で使う` : `use in ${gn(a.gid)}'s attack`; break;
        case 'demolish': what = j ? `${gn(a.tgt)} を解体攻撃する` : `demolish ${gn(a.tgt)}`; break;
        case 'relief': what = j ? `${gn(a.gid)} の孤立を救う` : `relieve ${gn(a.gid)}`; break;
        case 'cut': what = j ? `${gn(a.tgt)} の補給を断つ` : `cut ${gn(a.tgt)}'s supply`; break;
        case 'recon': what = j ? `プレイヤー${a.target}の手札を調べる` : `inspect Player ${a.target}'s hand`; break;
        case 'un': what = j ? `プレイヤー${a.prot}を守る` : `protect Player ${a.prot}`; break;
        case 'palace': what = j ? `${gn(a.gid)} に入れる（大統領官邸）` : `place in ${gn(a.gid)} (Palace)`; break;
        default: what = actText(V, a, lang);
      }
      out.push({ cid: c, fac, what });
    }
    for (const c of hand) if (!done.has(c)) {
      const k = E.K(c), battle = ['ambinf', 'assbody', 'arms', 'atrpress'].includes(k);
      out.push({ cid: c, what: battle ? (j ? '持っておく（戦闘で使う）' : 'keep (for battles)') : k === 'un' ? (j ? '持っておく（残虐行為の後に使う）' : 'keep (after an Atrocity)') : (j ? '持っておく' : 'keep') });
    }
    return out.map(x => ({ name: E.cname(x.cid, lang, x.fac), what: x.what }));
  }

  // ---------- まとめて計算 / compute everything ----------
  function compute(G, s) {
    const V = publicView(G, s);
    return { V, sit: situation(V, s), sug: suggestions(V, s), att: attackOdds(V, s), def: defenceRisk(V, s), score: scoreNow(V, s), hand: handInfo(V, s), acts: turnActions(V, s) };
  }

  // ---------- HTML ----------
  function htmlParts(G, s, lang) {
    if (s == null || !G || !G.P[s] || G.stage === 'setup') return '';
    const j = lang === 'ja', T = (a, b) => (j ? a : b), B = o => (o ? o[lang] : '');
    const R = compute(G, s), V = R.V, FJ = f => E.FN[f][lang];
    const cls = f => (f === 'G' ? 'gov' : f === 'R' ? 'reb' : '');
    const card = (title, body) => `<div class="acard"><h4>${title}</h4>${body}</div>`;
    const cards = [];
    // 1
    {
      const x = R.sit;
      let h = `<div><span class="gov">${T('政府軍', 'Government')} <b>${x.fs.G}</b></span>${T('・', ' · ')}<span class="reb">${T('反政府軍', 'Rebels')} <b>${x.fs.R}</b></span></div>`;
      if (x.loy === 'G' || x.loy === 'R') {
        const me = `<span class="${cls(x.loy)}">${FJ(x.loy)}</span>`;
        h += `<div>${x.lead > 0 ? T(`あなたの派閥（${me}）が <b>${x.lead}</b> 点リード`, `Your faction (${me}) leads by <b>${x.lead}</b>`)
          : x.lead < 0 ? T(`あなたの派閥（${me}）が <b>${-x.lead}</b> 点負けています`, `Your faction (${me}) is behind by <b>${-x.lead}</b>`)
          : T(`同点（同点なら政府軍の勝ち）。あなたは${me}`, `Tied (a tie goes to the Government). You are ${me}`)}</div>`;
      } else h += `<div>${T(`あなたは傭兵。両派閥の差 <b>${x.gap}</b> 点（25未満なら個人点はすべて、25以上なら半分）`, `You are a Mercenary. Faction gap <b>${x.gap}</b> (under 25: full personal points; 25+: half)`)}</div>`;
      if (x.sudden) h += `<div>${T(`サドンデス中：手番の終わりのサイが <b>${x.sudden.th}</b> 以上で終わり（この手番で終わる確率 ${pc(x.sudden.pEnd)}）`, `Sudden death: the round ends on <b>${x.sudden.th}</b>+ at the end of a turn (${pc(x.sudden.pEnd)} this turn)`)}</div>`;
      else if (x.two && x.pass === 1) h += `<div>${T(`1回目の山札 残り <b>${x.deck}</b> 枚。なくなると捨札（今 ${x.discard} 枚）をまぜて2回目の山札にし、それもなくなるとサドンデスが始まります。`, `First deck: <b>${x.deck}</b> cards left. Then the discard pile (now ${x.discard}) becomes the second deck; when that runs out, sudden death begins.`)}</div>`;
      else h += `<div>${T(`山札 残り <b>${x.deck}</b> 枚${x.two ? '（2回目）' : ''}。あと ${x.deck} 枚引かれるとサドンデスが始まります（サイ10→9→…→5以上で終わり）。`, `Deck: <b>${x.deck}</b> cards left${x.two ? ' (second deck)' : ''}. After ${x.deck} more cards are drawn, sudden death begins (ends on 10, then 9 … 5+).`)}</div>`;
      cards.push(card(T('いまの形', 'Situation'), h));
    }
    // 2
    {
      const x = R.sug;
      let h;
      const acts = x.init ? x.init.map(i => i.a) : (x.all || []).map(i => i.a);
      if (x.notTurn) h = `<div class="small">${T('あなたの手番になると出ます。', 'Shown on your turn.')}</div>`;
      else if (!x.init && x.ended) h = `<div class="small">${T('赤いカードを引いたので、手番は終わりです。', 'A red card was drawn: the turn is over.')}</div>`;
      // おすすめはボタン：押すとその手を実行（ユーザーの指示 2026-12-17）/ suggestions are buttons that run the move
      else if (x.init) h = acts.length ? `<ol>${acts.map(a => `<li><button class="sugbtn" data-sug="${esc(JSON.stringify(a))}">${esc(actText(V, a, lang))}</button></li>`).join('')}</ol>` : `<div>${T('今はやることがありません', 'Nothing to do now')}</div>`;
      else {
        // 7つのアクションをいつも全部、おすすめの順に（できないものは下に「できない」）/ always all 7 actions, best first; impossible ones at the bottom
        const CAT = [
          ['A', T('A 撤退', 'A Withdraw'), ['withdraw']],
          ['B', T('B 攻撃', 'B Attack'), ['attack', 'armor', 'cut', 'air', 'tv', 'police', 'assassin', 'demolish', 'destroy', 'aa', 'recon']],
          ['C', T('C 配備', 'C Deploy'), ['deploy', 'reinforce', 'un', 'palace', 'relief']],
          ['D', T('D 交渉', 'D Trade'), ['trade']],
          ['E', T('E 捨札・修復', 'E Discard/Repair'), ['discard', 'repair']],
          ['F', T('F 引く', 'F Draw'), ['draw', 'barracks', 'port']],
          ['*', T('待伏せマーカー', 'Ambush marker'), ['ambush']],
        ];
        // 見出しの言葉を繰り返さない短い文 / short text that does not repeat the action word
        const j = lang === 'ja', sep = j ? '・' : ', ', cn = (c, f) => E.cname(c, lang, f);
        const say = a => {
          switch (a.type) {
            case 'deploy': return j ? `${E.FN[a.fac].ja}のグループ（${a.cards.map(c => cn(c, a.fac)).join(sep)}）` : `${E.FN[a.fac].en} group (${a.cards.map(c => cn(c, a.fac)).join(sep)})`;
            case 'discard': return j ? `${a.cards.map(c => cn(c)).join(sep)}を捨てる` : `${a.cards.map(c => cn(c)).join(sep)}`;
            case 'ambush': return j ? '1つ買う' : 'buy 1';
            case 'trade': { const w = ((V.bub || {})[s] || []).map(k => E.wname(k, lang)); return j ? `トレードを申し込む${w.length ? `（欲しい：${w.join(sep)}）` : ''}` : `offer a trade${w.length ? ` (want: ${w.join(sep)})` : ''}`; }
            case 'withdraw': { const g = E.grp(V, a.gid); return j ? `G${a.gid} の ${a.cards.map(c => cn(c, g && g.fac)).join(sep)} を手札に戻す` : `return ${a.cards.map(c => cn(c, g && g.fac)).join(sep)} from G${a.gid} to hand`; }
            case 'attack': { const t = actText(V, a, lang); return j ? t.replace(/^(G\d+)で(G\d+)を攻撃/, '$1 → $2') : t.replace(/^(G\d+) attacks (G\d+)/, '$1 → $2'); }
            case 'draw': return j ? '手札の上限まで' : 'up to hand capacity';
          }
          return actText(V, a, lang);
        };
        const rows = CAT.map((c, ci) => {
          const k = acts.findIndex(a => c[2].includes(a.type));
          if (k >= 0) return { ci, rank: k, txt: `${c[1]}${T('：', ': ')}${say(acts[k])}`, a: acts[k] };
          // おすすめにないが、今できるもの：できる手の最初の1つ / possible but not recommended: its first possible move
          if (x.myTurn !== false) for (const t of c[2]) { const a = turnCands(V, s, t).find(a => !E.check(V, s, a)); if (a) return { ci, rank: 100 + ci, txt: `${c[1]}${T('：', ': ')}${say(a)}`, a }; }
          return { ci, rank: 1000 + ci, txt: `${c[1]}${T('：できない', ': not possible')}` };
        }).sort((p, q) => p.rank - q.rank);
        h = `<ol>${rows.map(r => `<li${r.rank >= 1000 ? ' class="small"' : ''}>${r.a ? `<button class="sugbtn" data-sug="${esc(JSON.stringify(r.a))}">${esc(r.txt)}</button>` : esc(r.txt)}</li>`).join('')}</ol>`;
      }
      cards.push(card(T('おすすめの手', 'Suggested moves'), h));
    }
    // 3
    {
      const x = R.att;
      let h;
      if (x.notTurn) h = `<div class="small">${T('あなたの手番になると出ます。', 'Shown on your turn.')}</div>`;
      else if (!x.rows.length && !x.sp.length) h = `<div class="small">${x.phase > 'B' ? T('攻撃フェイズ（B）は過ぎました。', 'The attack phase (B) is over.') : T('今できる攻撃はありません。', 'No attack is possible now.')}</div>`;
      else {
        h = '';
        if (x.rows.length) h += `<table class="t at"><tr><th>${T('攻撃', 'Attack')}</th><th>${T('勝ち', 'Win')}</th><th title="${esc(T('全滅・占拠', 'Wipe/capture'))}">${T('全滅', 'Wipe')}</th><th title="${esc(T('損失の得点の見込み（あなた／相手）', 'Expected points lost (you / them)'))}">${T('損失 自/相', 'Loss me/them')}</th></tr>` +
          x.rows.map(r => `<tr><td>${esc(actText(V, r.a, lang))}</td><td><b>${pc(r.r.win)}</b>${r.r.tie > 0.0005 ? `<span class="small"> ${T('同点', 'tie')}${pc(r.r.tie)}</span>` : ''}</td><td>${pc(r.r.elim)}</td><td>${f1(r.r.mine)}/${f1(r.r.theirs)}</td></tr>`).join('') + '</table>';
        if (x.sp.length) h += `<table class="t at"><tr><th>${T('特別な攻撃', 'Special attack')}</th><th>${T('成功', 'Success')}</th><th>${T('結果', 'Result')}</th></tr>` +
          x.sp.map(r => `<tr><td>${esc(actText(V, r.a, lang))}</td><td><b>${pc(r.p)}</b></td><td class="small">${r.cx ? T(`破損 ${pc(r.p)}・破壊 ${pc(r.pd)}`, `damage ${pc(r.p)}, destroy ${pc(r.pd)}`) + (r.a.type === 'air' && r.gov ? T('（政府による破壊は得点なし）', ' (no points when Government destroys)') : '') : T(`${r.pts} 点`, `${r.pts} pts`)}${r.bg ? T('（ボディーガードなし）', ' (no Bodyguard)') : ''}</td></tr>`).join('') + '</table>';
        h = `<div title="${esc(T('サイ（10面、0は10）のすべての目を数えた正確な値です。損失は「その戦闘で除かれるカードの得点」の期待値（両者とも相手の得点が一番少ない組を選ぶとして）。見えている待伏せマーカーは入れていますが、AI の手札（待ち伏せ・密告者・武器庫・ボディーガード・報道／残虐行為）は見えないので入れていません。あなたの戦闘カードも入れていません。機甲部隊は、相手が一番強いユニットで受け、勝つ限り続けるとして数えています（「勝ち」は1回目の戦闘）。', 'Exact values counting every die face (d10, 0 = 10). Losses are the expected points of the cards removed in that battle (each side choosing the set worth the fewest points to the opponent). The visible ambush markers are included; AI hand cards (Ambush, Informant, Arms Cache, Bodyguard, Press/Atrocities) are hidden and not included, nor are your own battle cards. Armor: the defender meets it with its strongest unit and you continue while winning ("Win" = the first battle).'))}">${h}</div>`;
      }
      cards.push(card(T('攻撃の見込み', 'Attack odds'), h));
    }
    // 4
    {
      const x = R.def;
      let h;
      if (!x.rows.length) h = `<div class="small">${T('あなたのグループはありません。', 'You have no groups.')}</div>`;
      else if (x.prot) h = `<div class="small">${T('あなたは国連に守られているので、グループでの攻撃は受けません。', 'You are protected by the U.N.: no group attacks against you.')}</div>`;
      else {
        h = `<table class="t at"><tr><th>${T('あなたのグループ', 'Your group')}</th><th>${T('攻撃できる相手', 'Can be attacked by')}</th><th>${T('負ける', 'Lose')}</th><th>${T('全滅・占拠', 'Wiped/captured')}</th><th>${T('失う点', 'Pts lost')}</th></tr>`;
        for (const row of x.rows) {
          const nm = `${gn(row.g.id)} ${row.g.cx != null ? E.cname(row.g.cx, lang) : `<span class="${cls(row.g.fac)}">${FJ(row.g.fac)}</span>`}`;
          if (!row.threats.length) { h += `<tr><td>${nm}</td><td colspan="4" class="small">${T('攻撃できる相手のグループはありません', 'No enemy group can attack it')}</td></tr>`; continue; }
          row.threats.forEach((t, i) => {
            const m = t.armor ? T('機甲部隊', 'Armor Column') : modeT(V, row.g, t.mode, lang);
            h += `<tr>${i === 0 ? `<td rowspan="${row.threats.length}">${nm}</td>` : ''}<td>${gn(t.eg.id)}${T(`（P${t.eg.seat}）`, ` (P${t.eg.seat})`)}${m ? `<span class="small"> ${esc(m)}</span>` : ''}</td><td><b>${pc(t.r.win)}</b></td><td>${pc(t.r.elim)}</td><td>${f1(t.r.theirs)}</td></tr>`;
          });
        }
        h += '</table>';
        h += `<div class="small">${T('相手の次の手番に、見えているグループが今の形のまま攻撃してきたときの確率です（相手は一番あなたが負けやすい狙い方を選ぶとして）。あなたの待伏せマーカーは入れ、手札（あなたのもの・AI のもの）は入れていません。', "Probabilities if a visible enemy group attacks as things stand now on its owner's next turn (assuming it picks the targeting that makes you most likely to lose). Your ambush marker is included; hand cards (yours and the AIs') are not.")}</div>`;
      }
      cards.push(card(T('守りの危なさ', 'Defence risk'), h));
    }
    // 5
    {
      const x = R.score;
      let h = `<div><span class="gov">${T('政府軍', 'Government')} <b>${x.fs.G}</b></span>${T('・', ' · ')}<span class="reb">${T('反政府軍', 'Rebels')} <b>${x.fs.R}</b></span> → <b class="${cls(x.win)}">${FJ(x.win)}</b> ${T('の勝ち', 'win')}${x.fs.G === x.fs.R ? T('（同点は政府軍）', ' (a tie goes to the Government)') : ''}</div>`;
      h += `<div>${T(`あなたの個人点 ${x.base}`, `Your personal points ${x.base}`)}${x.mineCx.length ? T(' ＋ ', ' + ') + x.mineCx.map(c => `${esc(E.cname(c.cx, lang))} ${c.v}`).join(T(' ＋ ', ' + ')) + T(` ＝ ${x.mine}`, ` = ${x.mine}`) : ''}</div>`;
      const why = x.loy === 'M' ? T(`傭兵：差 ${x.gap} 点${x.gap < 25 ? '（25未満）なのですべて' : '（25以上）なので半分'}`, `Mercenary: gap ${x.gap}${x.gap < 25 ? ' (under 25) → full' : ' (25+) → half'}`)
        : x.full ? T(`あなたの派閥（${FJ(x.loy)}）の勝ちなのですべて`, `your faction (${FJ(x.loy)}) wins → full`) : T(`あなたの派閥（${FJ(x.loy)}）の負けなので半分`, `your faction (${FJ(x.loy)}) loses → half`);
      h += `<div>${T('もらえる点：', 'You would get: ')}<b>${x.got}</b> ${T('点', 'pts')} <span class="small">${T(`（${esc(why)}）`, `(${esc(why)})`)}</span>${x.multi ? `<div class="small">${T(`これまでの合計 ${x.total} → ${x.total + x.got}`, `Total so far ${x.total} → ${x.total + x.got}`)}</div>` : ''}</div>`;
      h += `<div class="small">${T('コンプレックスの点（得点−孤立−破損）は持っている人と派閥に入れました。', 'Complex points (VP − isolation − damage) are added to their holder and faction.')}</div>`;
      cards.push(card(T('得点の見込み（今ラウンドが終わったら）', 'Score if the round ended now'), h));
    }
    // 6
    {
      const x = R.hand;
      let h = '';
      if (!x.cards.length) h = `<div class="small">${T('手札はありません。', 'Your hand is empty.')}</div>`;
      else h = '<ul class="ah">' + x.cards.map(c => {
        const nm = esc(E.cname(c.cid, lang));
        let st;
        if (c.uses.length) st = `<span class="ok">${T('今使える', 'Usable now')}</span>${T('：', ': ')}` + c.uses.map(a => esc(actText(V, a, lang))).join(T('／', ' / '));
        else if (V.stage === 'initdeploy') st = `<span class="small">${T('最初の配備中', 'Initial deployment')}</span>`;
        else if (!x.myTurn) st = `<span class="small">${T('あなたの手番ではありません', 'Not your turn')}</span>`;
        else if (!c.when) st = `<span class="small">${T('今の手番の行動では使えません', 'No turn action possible with it now')}</span>`;
        else st = '';
        if (c.when) st += `${st ? ' ' : ''}<span class="small">${esc(B(c.when))}</span>`;
        if (c.forced) st += ` <span class="small">${T(`（兵舎で取ったので${FJ(c.forced)}で配備）`, `(Barracks card: deploy as ${FJ(c.forced)})`)}</span>`;
        return `<li><b>${nm}</b> — ${st}<div class="small">${esc(CARDS[c.cid].fx[lang])}</div></li>`;
      }).join('') + '</ul>';
      if (x.myTurn && x.cards.some(c => c.discard)) h += `<div class="small">${T('どのカードもフェイズEで捨てられます（1アクションで4枚まで）。', 'Any card can be discarded in phase E (up to 4 for 1 action).')}</div>`;
      cards.push(card(T('手札のカード', 'Your cards'), h));
    }
    // 7
    {
      const x = R.acts;
      let h = x.myTurn ? `<div>${T(`今はフェイズ <b>${x.phase}</b>・残りアクション <b>${x.left}</b>${x.bank ? '（うち銀行1）' : ''}`, `Now phase <b>${x.phase}</b>, <b>${x.left}</b> action(s) left${x.bank ? ' (incl. 1 bank)' : ''}`)}</div>`
        : `<div class="small">${T('あなたの手番ではないので、一覧だけを出します（○×は手番に出ます）。', 'Not your turn: the list only (possible / not possible is shown on your turn).')}</div>`;
      const PHN = { A: T('A 撤退', 'A Withdraw'), B: T('B 攻撃', 'B Attack'), C: T('C 配備', 'C Deploy'), D: T('D 交渉', 'D Trade'), E: T('E 捨札・修復', 'E Discard/Repair'), F: T('F 引く', 'F Draw'), '*': T('いつでも', 'Any phase') };
      h += `<table class="t at"><tr><th>${T('フェイズ', 'Phase')}</th><th>${T('行動', 'Action')}</th><th>${T('アクション', 'Cost')}</th><th>${T('今', 'Now')}</th></tr>`;
      let last = null;
      for (const r of x.rows) {
        const st = !x.myTurn ? '—' : r.ok ? `<span class="ok">○</span>` : `× <span class="small">${esc(B(r.why))}</span>`;
        h += `<tr><td>${r.ph !== last ? esc(PHN[r.ph]) : ''}</td><td>${esc(B(r.desc))}</td><td>${esc(B(r.cost))}</td><td>${st}</td></tr>`;
        last = r.ph;
      }
      h += '</table>';
      h += `<div class="small">${T('フェイズは A→F の順で、戻れません。アクションは1手番に2つ（国立中央銀行の所有者は＋1）。', 'Phases run A → F and never go back. 2 actions per turn (+1 for the Banco owner).')}</div>`;
      cards.push(card(T('手番でできること', 'What you can do on your turn'), h).replace('class="acard"', 'class="acard wide"'));
    }
    return { main: cards[1] + cards[2], more: '' };
  }
  function html(G, s, lang) { const p = htmlParts(G, s, lang); return typeof p === 'string' ? p : p.main + p.more; }

  return { publicView, battle, summarize, armorChain, situation, suggestions, attackOdds, defenceRisk, scoreNow, handInfo, turnActions, compute, html, htmlParts, actText };
})();
if (typeof module !== 'undefined') module.exports = GUASSIST;
