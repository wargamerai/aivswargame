// ゲリラ AI：上から順に「もし〜なら〜する」を調べる決まりの表（点数づけはしない）
// Guerilla AI: an ordered list of "if X then do Y" rules (no score weighting).
// 決まりの中身は AIの決まり.md と同じ順番。 Same order as AIの決まり.md.
'use strict';
var GUAI = (function () {
  const bi = (ja, en) => ({ ja, en });

  // 自分の派閥（忠誠から）。傭兵は点の少ない派閥（同点なら反政府軍）
  // "My side": loyalty faction; a Mercenary backs the faction that is behind (Rebels on a tie)
  function side(G, s) {
    const l = G.P[s].loy;
    if (l === 'G' || l === 'R') return l;
    return G.fs.G < G.fs.R ? 'G' : 'R';
  }
  // その派閥のために動いてよいか / may I act for faction f
  function okFac(G, s, f) {
    if (G.P[s].loy === 'M' && Math.abs(G.fs.G - G.fs.R) < 10) return true;
    return f === side(G, s);
  }
  // ドローのために1アクション残すか / keep one action for the draw
  function reserve(G, s, E) {
    return G.P[s].hand.length < E.cap(G, s) && G.deck.length > 0 && E.actionsLeft(G) <= 1;
  }
  const by = (f) => (a, b) => { const x = f(a), y = f(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; }; // 大きい順 / descending
  const handK = (G, s, E, k) => G.P[s].hand.filter(c => E.K(c) === k);

  // ---------- 変えられる数（AIの決まり.md と同じ）/ tunable constants (documented in AIの決まり.md) ----------
  const CFG = {
    // 吹き出し / speech bubble
    P_HIDE_TOP: 0.25,   // 一番欲しいものを隠して2番目だけ見せる確率 / hide the top want, show only the second
    P_DECOY: 0.25,      // おとり（本当は要らないもの）を混ぜる確率 / add a decoy want
    // 忠誠の見積もり（公開の行動を数える）/ loyalty estimate from public actions
    EST_MIN: 3,         // 合計がこれより少なければ「分からない」/ below this total: unknown
    EST_LEAN: 3,        // 政府と反政府の差がこれ以上ならその派閥 / lean = difference of at least this
    EST_MERC_MIN: 12,   // 差が小さく合計がこれ以上なら傭兵 / small difference but this much activity: Mercenary
    TALLY: { att: 2, cut: 1, fn: 1, demolish: 2, destroy: 2, revo: 2, traitor: 2, give: 1, ask: 1, bubble: 1, depBase: 1, depPer: 4, decl: 1, req: 1 },
    // 見積もりの割合（画面に出す。公開の数えだけ）/ percentages shown on the seats (public tally only)
    PCT_PRIOR: 2,       // 政府・反政府のはじめの重み / starting weight for Government and Rebel
    PCT_PRIOR_M: 1,     // 傭兵のはじめの重み / starting weight for Mercenary
    PCT_MIX: 2,         // 両派閥の少ない方 × これ を傭兵の重みに足す / mixed behaviour → Mercenary weight
    // 表明（独自ルール）/ declaration (house rule)
    P_DECL_TRUE: 0.7,   // はじめに本当の側を表明する確率（傭兵は今支えている側）/ declare truthfully at the start
    DECL_SWITCH: 6,     // 自分の公開の数えが表明と反対にこれ以上かたよったら表明を変える / switch when the tally contradicts by this much
    DECL_HOLD: 3,       // 表明を変えてからこの手番数は、上の決まりで変えない / turns to keep a changed declaration
    DECL_DECEIVE_P: 0.5, // 見せかけ（V1）をしたとき、反対の派閥を表明する確率 / on a V1 deception, also declare the other faction
    // 頼み / support requests
    REQ_BEHIND: 5,      // RQ4：自分の側の派閥がこれ以上負けていたら「配置してほしい」/ my side behind by this much → ask for a deployment
    REQ_THREAT: 2,      // RQ1/RQ3：相手派閥のグループの攻撃の基本値が、自分のコンプレックスの防御の基本値＋これ 以上なら「ねらわれている」（B4 と同じ差）/ threat margin (same as B4)
    REQ_LIE_P: 0.5,     // （表明が変わったときに1回だけサイを振る / rolled once per declaration）
    REQ_KEEP: 2,        // 出した頼みを残す周回数 / rounds of turns a posted request stays up
    REQ_COOLDOWN: 2,    // 同じ頼みは、出してからこの周回数（全員の手番×これ）はもう一度出さない / do not re-post the same request for this many rounds of turns     // RQ5：表明がうそのとき、表明した派閥の「配置してほしい」を出す確率 / support a lie with a request for the declared faction
    HELP_MAX_STR: 3,    // H2：頼みに応えて渡すユニットの戦力の上限（安いものだけ）/ max strength of a unit given to answer a request
    HELP_ATT_EDGE: 1,   // H1：頼まれた相手なら、基本値の差がこれ以上で攻撃する（B4 は 2）/ attack a requested target with this margin
    // 見せかけ / deception
    DECEIVE_LEAN: 6,    // 自分の数え方の差がこれ以上なら見せかけを考える / own lean at least this
    DECEIVE_P: 0.25,    // その手番に見せかけをする確率（サイ）/ chance per turn
    DECEIVE_MAX_STR: 2, // 見せかけに使うユニットの、相手派閥での戦力の上限 / max strength of a unit used
    FRIEND_ATTACK_COMPLEX: true, // B4：味方のグループでもコンプレックスのグループは攻撃する（占拠で自分の派閥のものにするため）/ B4 still attacks a friend's Complex group
  };
  // 欲しい・出すと派閥が分かりやすいカード / cards that hint a faction
  const HINT = { arms: 'R', armor: 'G', aa: 'G', recon: 'G' };
  let ASSIST = false; // サポートの板から呼ばれたとき（見積もり・ずる・AI だけの決まりを使わない）/ called from the support panel
  const cheatOn = G => !!(G.opts && G.opts.cheat) && !ASSIST;
  const opp = f => (f === 'G' ? 'R' : 'G');

  // 公開の行動の数え上げ / public tally of a player's actions → {G, R}
  function tally(G, x) {
    const t = { G: 0, R: 0 }, W = CFG.TALLY;
    for (const ev of (G.pev || [])) {
      if (ev.s !== x) continue;
      if (ev.k === 'give') { const h = HINT[ev.ck]; if (h) t[opp(h)] += W.give; continue; }
      if (ev.k === 'ask') { const h = HINT[ev.w]; if (h) t[h] += W.ask; continue; }
      if (ev.f !== 'G' && ev.f !== 'R') continue;
      if (ev.k === 'req') { t[ev.f] += W.req; continue; }
      if (ev.k === 'dep') t[ev.f] += W.depBase + Math.floor((ev.v || 0) / W.depPer);
      else t[ev.f] += W[ev.k] || 0;
    }
    for (const w of ((G.bub || {})[x] || [])) { const h = HINT[w]; if (h) t[h] += W.bubble; }
    const d = (G.decl || {})[x]; if (d === 'G' || d === 'R') t[d] += W.decl; // 表明は弱い手がかり / a declaration is weak evidence
    return t;
  }
  // 数えの中身（画面の「くわしく」用）/ breakdown of the tally for the seat display
  function tallyDetail(G, x) {
    const W = CFG.TALLY, out = [];
    const nm = { att: bi('攻撃', 'attack'), cut: bi('補給遮断', 'supply cut'), fn: bi('コンプレックス・カードの力', 'Complex / card power'), demolish: bi('解体攻撃', 'demolition'), destroy: bi('反政府軍コンプレックスの破壊', 'destroying a Rebel Complex'), revo: bi('革命で変えたグループ', 'Revolution group choice'), traitor: bi('裏切りの狙い', 'Traitors target'), dep: bi('配備・強化', 'deploy / reinforce'), req: bi('頼み', 'request'), give: bi('トレードで出した', 'gave in a trade'), ask: bi('トレードで求めた', 'asked in a trade') };
    for (const ev of (G.pev || [])) {
      if (ev.s !== x) continue;
      let f = null, p = 0;
      if (ev.k === 'give') { const h = HINT[ev.ck]; if (h) { f = opp(h); p = W.give; } }
      else if (ev.k === 'ask') { const h = HINT[ev.w]; if (h) { f = h; p = W.ask; } }
      else if (ev.f === 'G' || ev.f === 'R') { f = ev.f; p = ev.k === 'dep' ? W.depBase + Math.floor((ev.v || 0) / W.depPer) : (W[ev.k] || 0); }
      if (f && p) out.push({ t: ev.t, f, p, what: nm[ev.k] || bi(ev.k, ev.k) });
    }
    for (const w of ((G.bub || {})[x] || [])) { const h = HINT[w]; if (h) out.push({ t: null, f: h, p: W.bubble, what: bi('吹き出し', 'speech bubble') }); }
    const d = (G.decl || {})[x]; if (d === 'G' || d === 'R') out.push({ t: null, f: d, p: W.decl, what: bi('表明', 'declaration') });
    return out;
  }
  // 割合（公開の数えだけ。ずるでも本当の忠誠は使わない）/ percentages from the public tally only (never true loyalties)
  function pct(G, x) {
    const t = tally(G, x), w = { G: CFG.PCT_PRIOR + t.G, R: CFG.PCT_PRIOR + t.R, M: CFG.PCT_PRIOR_M + CFG.PCT_MIX * Math.min(t.G, t.R) };
    const tot = w.G + w.R + w.M, g = Math.round(100 * w.G / tot), r = Math.round(100 * w.R / tot);
    return { G: g, R: r, M: 100 - g - r, t };
  }
  // 見積もり：'G' | 'R' | 'M' | null（分からない）。ずるのときは本当の忠誠 / estimate (true loyalty in cheat mode)
  function estimate(G, x) {
    if (cheatOn(G)) return G.P[x].loy;
    const t = tally(G, x), tot = t.G + t.R, d = t.G - t.R;
    if (tot < CFG.EST_MIN) return null;
    if (Math.abs(d) >= CFG.EST_LEAN) return d > 0 ? 'G' : 'R';
    if (tot >= CFG.EST_MERC_MIN) return 'M';
    return null;
  }
  // 味方か敵か（傭兵の AI は決めない）/ friend or foe (a Mercenary AI has neither)
  function rel(G, s, x) {
    if (ASSIST || x === s) return null;
    const my = G.P[s].loy;
    if (my !== 'G' && my !== 'R') return null;
    const e = estimate(G, x);
    return e === my ? 'friend' : e === opp(my) ? 'foe' : null;
  }
  const hitOk = (G, s, seat) => seat === s || rel(G, s, seat) !== 'friend';
  const aimOf = (G, s) => { G.aim = G.aim || {}; return (G.aim[s] = G.aim[s] || { decoy: null, refused: {} }); };

  // 本当に欲しいもの（上から順に）/ true wants in priority order (W1–W7)
  function trueWants(G, s, E) {
    const f = side(G, s), hand = G.P[s].hand, mine = E.groupsOf(G, s), out = [];
    const okC = c => !G.forced[c] || G.forced[c] === f;
    const hasK = k => hand.some(c => E.K(c) === k);
    const units = hand.filter(c => E.K(c) === 'unit' && okC(c)), lds = hand.filter(c => E.K(c) === 'leader' && okC(c));
    if (!lds.length && (units.length || mine.some(g => g.cx == null && !g.armor && g.ld == null && g.u.length && okFac(G, s, g.fac)))) out.push('leader'); // W1
    if (!units.length && mine.some(g => g.cx != null && !g.u.length && !g.iso)) out.push('unit'); // W2
    if (!units.some(c => E.str(c, f) >= 3) && (lds.length || mine.some(g => g.ld != null && g.cx == null && !g.iso && !g.armor && g.u.length < Math.min(3, E.cmdOf(g))))) out.push('unit3'); // W3
    if (f === 'R' && !hasK('arms')) out.push('arms'); // W4
    if (f === 'G' && !hasK('armor') && !mine.some(g => g.armor)) out.push('armor'); // W5
    if (!hasK('ambinf')) out.push('ambinf'); // W6
    if (!hasK('assbody') && G.groups.some(g => g.seat !== s && g.ld != null && g.fac !== f)) out.push('assbody'); // W7
    return out;
  }
  // 今は役に立たないカード（E3 の最初の2段：兵舎で取った違う派閥のカード・自分の側で使えないカード）/ currently useless cards
  function useless(G, s, E) {
    const p = G.P[s];
    if (p.loy === 'M' && Math.abs(G.fs.G - G.fs.R) < 10) return []; // 両派閥のために動く傭兵 / a Mercenary acting for both
    const f = side(G, s), bad = f === 'G' ? ['arms'] : ['aa', 'armor', 'recon'];
    return p.hand.filter(c => (G.forced[c] && G.forced[c] !== f) || bad.includes(E.K(c)));
  }
  // カードの役立ち度（E3 と同じ。小さいほど要らない）/ usefulness as in E3 (lower = less useful)
  function cardVal(G, s, E, c) {
    const f = side(G, s), hand = G.P[s].hand, bad = f === 'G' ? ['arms'] : ['aa', 'armor', 'recon'], k = E.K(c);
    if (G.forced[c] && G.forced[c] !== f) return -2; if (bad.includes(k)) return -1;
    if (k === 'unit') return E.str(c, f); if (k === 'leader') return E.lcmd(c, f) + E.lmod(c, f);
    return 100 - hand.filter(x => E.K(x) === k).length;
  }
  // 表明（独自ルール）/ declaration (house rule)
  //  DC1 はじめ：確率 P_DECL_TRUE で本当の側（傭兵は今支えている側）、それ以外は反対の派閥を表明
  //  DC2 自分の公開の数えが表明と反対に DECL_SWITCH 以上かたよったら、数えの多い側に変える（変えてから DECL_HOLD 手番はしない）
  //  DC3 見せかけ（V1）をしたとき、確率 DECL_DECEIVE_P で反対の派閥を表明する（playTurn の中）
  function declare(G, s, E, io) {
    if (!E.setDecl) return;
    G.decl = G.decl || {};
    const m = aimOf(G, s), loy = G.P[s].loy, truth = loy === 'M' ? side(G, s) : loy;
    if (G.decl[s] === undefined) { // DC1
      const v = E.rnd(G) < CFG.P_DECL_TRUE ? truth : opp(truth);
      E.setDecl(G, io, s, v); m.declT = G.turnNo; return;
    }
    const d = G.decl[s];
    if ((d === 'G' || d === 'R') && G.turnNo - (m.declT || 0) >= CFG.DECL_HOLD * G.n) { // DC2
      const t = tally(G, s);
      if (t[opp(d)] - t[d] >= CFG.DECL_SWITCH) { E.setDecl(G, io, s, opp(d)); m.declT = G.turnNo; }
    }
  }
  // 頼みを出す（自分の手番の終わり。無料・公開）/ post requests at the end of my turn (free, public)
  //  RQ1 自分の側のコンプレックスが相手派閥のグループにねらわれていれば「守ってほしい」（得点の大きいもの）
  //  RQ2 指揮に空きのある自分のリーダーのグループがあり、手札に使えるユニットがなければ「強くしてほしい」
  //  RQ3 RQ1 のねらっているグループ（見積もりで味方の人のものは除く）に「攻撃してほしい」
  //  RQ4 自分の側の派閥が REQ_BEHIND 点以上負けていれば「配置してほしい」
  //  RQ5 表明がうそのときは、確率 REQ_LIE_P で、上の代わりに表明した派閥の「配置してほしい」だけを出す
  //  2つまで。上から順
  function threatOf(G, s, E, g) {
    let best = null;
    for (const tg of G.groups) {
      if (tg.seat === s || tg.fac === g.fac || tg.cx != null || !tg.u.length || rel(G, s, tg.seat) === 'friend') continue;
      const A = E.attackerOf(G, [tg]);
      for (const mode of E.defModes(g)) {
        const m = E.attBase(A) - E.defBase(E.defenderOf(G, g, mode));
        if (m >= CFG.REQ_THREAT && (!best || m > best.m)) best = { tg, m };
      }
    }
    return best;
  }
  function requests(G, s, E, io) {
    if (!E.setReq) return;
    const f = side(G, s), d = (G.decl || {})[s], out = [], m = aimOf(G, s);
    m.reqT = m.reqT || {};
    const key = r => r.k + (r.f || '') + (r.gid != null ? r.gid : '');
    const cur = ((G.req || {})[s] || []).map(key);
    const post = list => {
      // 出した頼みは、まだ当てはまるあいだ、または REQ_KEEP 周回のあいだ残す（応えてもらうかグループがなくなれば消える）/ keep a request while it still applies or for REQ_KEEP rounds
      const keep = ((G.req || {})[s] || []).filter(r => (list.some(q => key(q) === key(r)) || G.turnNo - (m.reqT[key(r)] || 0) < CFG.REQ_KEEP * G.n) && !(m.lieReq && d !== f && !(r.k === 'deploy' && r.f === d)));
      const fresh = list.filter(r => !cur.includes(key(r)) && (m.reqT[key(r)] == null || G.turnNo - m.reqT[key(r)] >= CFG.REQ_COOLDOWN * G.n));
      const l = keep.concat(fresh).slice(0, 2);
      for (const r of l) if (!cur.includes(key(r))) m.reqT[key(r)] = G.turnNo;
      E.setReq(G, io, s, l);
    };
    if (m.lieFor !== d) { m.lieFor = d; m.lieReq = (d === 'G' || d === 'R') && d !== f && E.rnd(G) < CFG.REQ_LIE_P; }
    if (m.lieReq && d !== f) { post([{ k: 'deploy', f: d }]); return; } // RQ5
    const cxs = E.groupsOf(G, s).filter(g => g.cx != null && g.fac === f).sort(by(g => [E.CARDS[g.cx].vp || 0]));
    let thr = null;
    for (const g of cxs) { const t = threatOf(G, s, E, g); if (t) { out.push({ k: 'protect', gid: g.id }); thr = t; break; } } // RQ1
    const okC = c => !G.forced[c] || G.forced[c] === f;
    if (!G.P[s].hand.some(c => E.K(c) === 'unit' && okC(c))) {
      const g = E.groupsOf(G, s).find(g => g.fac === f && g.ld != null && g.cx == null && !g.iso && !g.armor && g.u.length < Math.min(3, E.cmdOf(g)));
      if (g) out.push({ k: 'reinforce', gid: g.id }); // RQ2
    }
    if (thr) out.push({ k: 'attack', gid: thr.tg.id }); // RQ3
    if (G.fs[opp(f)] - G.fs[f] >= CFG.REQ_BEHIND) out.push({ k: 'deploy', f }); // RQ4
    post(out);
  }
  // 頼みに応えてよい相手：見積もりで味方、または分からないが表明が自分の側 / whom I help
  function helpOk(G, s, x) {
    if (ASSIST || x === s) return false;
    const r = rel(G, s, x);
    if (r === 'friend') return true;
    return r == null && (G.decl || {})[x] === side(G, s);
  }
  // 吹き出しを作り直す（自分の手番の終わり・最初の配備の後・トレードの後）/ rebuild the speech bubble
  function refresh(G, s, E, io) {
    declare(G, s, E, io);
    requests(G, s, E, io);
    if (!G.opts || G.opts.trade === false) return;
    const w = trueWants(G, s, E), m = aimOf(G, s);
    let shown = w.slice(0, 2);
    if (E.rnd(G) < CFG.P_HIDE_TOP) shown = w.slice(1, 2); // 一番を隠す / hide the top want
    m.decoy = null;
    if (E.rnd(G) < CFG.P_DECOY) {
      m.decoy = side(G, s) === 'G' ? 'arms' : 'armor'; // 反対の派閥を思わせるもの / suggests the other faction
      shown = E.rnd(G) < 0.5 ? [m.decoy].concat(shown.slice(0, 1)) : shown.slice(0, 1).concat([m.decoy]);
    }
    E.setBubble(G, s, shown);
  }

  // ---------- 手番の決まり / turn rules (in priority order) ----------
  const RULES = [
    { id: 'A1', pja: 'やられそうなグループを手札に戻す', pen: 'withdraw a group about to be beaten', cost: true, ja: '自分のグループ（コンプレックスなし・孤立していない）を、味方らしくない人のグループが基本値で3以上上回って攻撃できるなら、そのグループのカードを全部手札に戻す（得点の一番大きいもの）', en: 'If a non-friend group beats one of my groups (no Complex, not isolated) by 3+ on base values, withdraw all its cards (most points first)',
      fn(G, s, E) {
        const c = [];
        for (const g of E.groupsOf(G, s)) {
          if (g.cx != null || g.iso || g.armor) continue;
          const cards = E.cardsOf(g); if (!cards.length) continue;
          let worst = -99;
          for (const eg of G.groups) {
            if (eg.seat === s || eg.fac === g.fac || eg.cx != null || !eg.u.length || !hitOk(G, s, eg.seat)) continue;
            const ab = E.attBase(E.attackerOf(G, [eg]));
            for (const m of E.defModes(g)) worst = Math.max(worst, ab - E.defBase(E.defenderOf(G, g, m)));
          }
          if (worst < 3) continue;
          const a = { type: 'withdraw', gid: g.id, cards };
          if (!E.check(G, s, a)) c.push({ a, p: cards.reduce((x, y) => x + E.pval(y, g.fac), 0) });
        }
        const t = c.sort(by(x => [x.p]))[0];
        return t ? t.a : null;
      } },
    { id: 'A2', pja: '自分の側でない派閥のグループを手札に戻す', pen: 'withdraw a group of the wrong faction', cost: true, ja: '自分のグループ（コンプレックスなし）が自分の側でない派閥なら、そのカードを全部手札に戻す（あとで自分の側で出し直す）', en: 'If one of my groups (no Complex) is not on my side, withdraw all its cards to redeploy them',
      fn(G, s, E) {
        if (G.P[s].loy === 'M') return null;
        const g = E.groupsOf(G, s).find(g => g.cx == null && !g.iso && g.fac !== side(G, s) && E.cardsOf(g).length && !E.check(G, s, { type: 'withdraw', gid: g.id, cards: E.cardsOf(g) }));
        return g ? { type: 'withdraw', gid: g.id, cards: E.cardsOf(g) } : null;
      } },
    { id: 'A3', pja: 'ひとりのユニットを手札に戻して付け替える', pen: 'withdraw a lone unit to move it', cost: true, ja: '手札にユニットがなく、自分の側の派閥のリーダーのグループに指揮の空きがあり、リーダーのいない自分のユニット1枚だけのグループ（コンプレックスなし）があれば、そのユニットを手札に戻す（C3 でリーダーのグループに入れる）', en: 'If I hold no unit, a my-side leader group has spare command and I have a leaderless lone-unit group (no Complex), withdraw that unit (C3 then adds it)',
      fn(G, s, E) {
        const f = side(G, s);
        if (G.P[s].hand.some(c => E.K(c) === 'unit')) return null;
        const lg = E.groupsOf(G, s).find(g => g.fac === f && g.ld != null && g.cx == null && !g.iso && g.u.length < E.lcmd(g.ld, f));
        if (!lg) return null;
        const g = E.groupsOf(G, s).find(g => g !== lg && g.fac === f && g.ld == null && g.cx == null && !g.iso && !g.armor && g.u.length === 1 && !E.check(G, s, { type: 'withdraw', gid: g.id, cards: [g.u[0]] }));
        return g ? { type: 'withdraw', gid: g.id, cards: [g.u[0]] } : null;
      } },
    { id: 'B1', pja: 'テレビ局で一番弱いユニットにプロパガンダ', pen: "TV propaganda on the weakest unit", cost: false, ja: '自分の側の派閥のテレビ局が使えれば、相手派閥の一番弱いユニットにプロパガンダ攻撃する', en: 'If I have a working TV Station on my side, propaganda-attack the weakest opposing unit',
      fn(G, s, E) {
        const tv = E.ownsFn(G, s, 'tv'); if (!tv || !okFac(G, s, tv.fac)) return null;
        const t = E.tvTargets(G, s).filter(x => hitOk(G, s, E.grp(G, x.gid).seat)).sort(by(x => [E.pval(x.cid, E.grp(G, x.gid).fac)]))[0];
        return t ? { type: 'tv', cid: t.cid } : null;
      } },
    { id: 'B2', pja: '警察署でリーダーを暗殺', pen: "Policia assassination", cost: true, ja: '自分の側の派閥の警察署が使えれば、他人の同じ派閥のリーダーで指揮修正が0以下のものを暗殺しようとする（修正の一番低いもの）', en: "If I have a working Policia on my side, try to kill another player's same-faction leader with modifier ≤ 0 (lowest first)",
      fn(G, s, E) {
        const pg = E.ownsFn(G, s, 'policia'); if (!pg || !okFac(G, s, pg.fac)) return null;
        const t = G.groups.filter(g => g.seat !== s && hitOk(G, s, g.seat) && g.ld != null && g.fac === pg.fac && E.lmod(g.ld, g.fac) <= 0)
          .sort(by(g => [-E.lmod(g.ld, g.fac), E.pval(g.ld, g.fac)]))[0];
        return t ? { type: 'police', tgt: t.id } : null;
      } },
    { id: 'B3', pja: '飛行場から弱いユニットを空爆', pen: "air strike on a weak unit", cost: true, ja: '自分の側の派閥の飛行場が使え、悪天候でなければ、相手派閥のユニットで（戦力＋修正−孤立）が4以下のものを空爆する（一番弱いもの）', en: 'If I have a working Airfield on my side and no Bad Weather, air-strike an opposing unit whose strength + modifier − isolation ≤ 4 (weakest first)',
      fn(G, s, E) {
        const af = E.ownsFn(G, s, 'airfield'); if (!af || G.weather || !okFac(G, s, af.fac)) return null;
        const list = [];
        for (const g of G.groups) if (g.seat !== s && hitOk(G, s, g.seat) && g.fac !== af.fac && !E.protectedSeat(G, g.seat)) for (const u of g.u) {
          const w = E.str(u, g.fac) + E.modOf(g) - E.isoLvl(g);
          if (w <= 4) list.push({ g, u, w, p: E.pval(u, g.fac) });
        }
        const t = list.sort(by(x => [-x.w, x.p]))[0];
        return t ? { type: 'air', tgt: t.g.id, cid: t.u } : null;
      } },
    { id: 'B4', pja: '有利な攻撃', pen: "favourable attack", cost: true, ja: '自分の派閥のグループで、攻撃の基本値が防御の基本値より2以上大きい相手があれば攻撃する（差の一番大きい相手。同じならコンプレックス、次に得点の大きい相手）', en: 'If one of my-side groups beats a target by 2+ on base values, attack it (largest margin; ties: Complex first, then most points)',
      fn(G, s, E) {
        if (E.protectedSeat(G, s)) return null;
        const best = [];
        for (const g of E.groupsOf(G, s)) {
          // 攻撃済みでも、反政府軍で武器庫があれば2回目の攻撃（ユーザーの指示 2026-12-17）/ a second attack with Arms Cache
          const arms2 = g.att && g.fac === 'R' ? handK(G, s, E, 'arms')[0] : null;
          if (g.cx != null || g.armor || !g.u.length || (g.att && arms2 == null) || !okFac(G, s, g.fac)) continue;
          const A = E.attackerOf(G, [g]);
          for (const tg of G.groups) {
            if (tg.seat === s || tg.fac === g.fac || ((tg.cx == null || !CFG.FRIEND_ATTACK_COMPLEX) && !hitOk(G, s, tg.seat))) continue;
            // ずる：相手が待ち伏せを持っていれば、一番強い防御ユニットの2倍を見込む / cheat: expect the defender's Ambush
            const ambush = cheatOn(G) && G.P[tg.seat].hand.some(c => E.K(c) === 'ambinf');
            for (const mode of E.defModes(tg)) {
              const a = { type: 'attack', gid: g.id, tgt: tg.id, mode }; if (arms2 != null) a.arms = arms2;
              if (E.check(G, s, a)) continue;
              const Dd = E.defenderOf(G, tg, mode), m = E.attBase(A) - E.defBase(Dd) - (ambush ? Math.max(0, ...Dd.units.map(u => u.s)) : 0);
              if (m < 2) continue;
              const pts = Dd.units.reduce((x, u) => x + E.pval(u.cid, tg.fac), 0);
              best.push({ a, m, cx: tg.cx != null ? 1 : 0, pts });
            }
          }
        }
        const t = best.sort(by(x => [x.m, x.cx, x.pts]))[0];
        return t ? Object.assign(t.a, { why: { ja: `差 +${t.m}`, en: `margin +${t.m}` } }) : null;
      } },
    { id: 'B4a', pja: 'エアアサルトで攻撃', pen: "Air Assault attack", cost: true, ja: 'エアアサルトを持ち、政府軍の側なら、攻撃していない自分の政府軍グループ2つの合同攻撃か、手札から配備してすぐの攻撃で、基本値が2以上大きい相手を攻撃する（差の一番大きい相手）', en: 'If I hold Air Assault and back the Government, attack a target I beat by 2+ on base values with a combined attack of two unused groups or a fresh deployment from hand (largest margin)',
      fn(G, s, E) {
        const card = handK(G, s, E, 'aa')[0]; if (card == null || G.weather || E.protectedSeat(G, s) || !okFac(G, s, 'G')) return null;
        const okC = c => !G.forced[c] || G.forced[c] === 'G', hand = G.P[s].hand;
        const lds = hand.filter(c => E.K(c) === 'leader' && okC(c)).sort(by(c => [E.lcmd(c, 'G'), E.lmod(c, 'G')]));
        const us = hand.filter(c => E.K(c) === 'unit' && okC(c)).sort(by(c => [E.str(c, 'G')]));
        const packs = [];
        if (us.length) packs.push(lds.length ? [lds[0], ...us.slice(0, Math.min(3, E.lcmd(lds[0], 'G')))] : [us[0]]);
        const own = E.groupsOf(G, s).filter(g => g.fac === 'G' && g.cx == null && !g.armor && !g.att && !g.iso && g.u.length);
        const best = [];
        for (const tg of G.groups) {
          if (tg.seat === s || tg.fac === 'G' || ((tg.cx == null || !CFG.FRIEND_ATTACK_COMPLEX) && !hitOk(G, s, tg.seat))) continue;
          for (const tmode of E.defModes(tg)) {
            const Dd = E.defenderOf(G, tg, tmode), pts = Dd.units.reduce((x, u) => x + E.pval(u.cid, tg.fac), 0);
            for (let i = 0; i < own.length; i++) for (let j = i + 1; j < own.length; j++) {
              const a = { type: 'aa', card, mode: 'combine', gids: [own[i].id, own[j].id], tgt: tg.id, tmode };
              if (E.check(G, s, a)) continue;
              const m = E.attBase(E.attackerOf(G, [own[i], own[j]])) - E.defBase(Dd);
              if (m >= 2) best.push({ a, m, cx: tg.cx != null ? 1 : 0, pts });
            }
            for (const cs of packs) {
              const a = { type: 'aa', card, mode: 'deploy', cards: cs, tgt: tg.id, tmode };
              if (E.check(G, s, a)) continue;
              const h = E.sim(null, cs); h.fac = 'G'; h.seat = s;
              const m = E.attBase(E.attackerOf(G, [h])) - E.defBase(Dd);
              if (m >= 2) best.push({ a, m, cx: tg.cx != null ? 1 : 0, pts });
            }
          }
        }
        const t = best.sort(by(x => [x.m, x.cx, x.pts]))[0];
        return t ? t.a : null;
      } },
    { id: 'B4b', pja: '偵察哨戒で手札を調べる', pen: "Recon Patrol", cost: true, ja: '偵察哨戒を持ち、政府軍の側で、ユニット1枚だけの自分の政府軍グループがあれば、味方らしくない人で手札の一番多い人を調べる', en: 'If I hold Recon Patrol, back the Government and have a lone-unit Government group, inspect the non-friend with the most cards',
      fn(G, s, E) {
        const card = handK(G, s, E, 'recon')[0]; if (card == null || !okFac(G, s, 'G')) return null;
        const t = G.seats.filter(x => x !== s && hitOk(G, s, x) && G.P[x].hand.length).sort(by(x => [G.P[x].hand.length]))[0];
        if (t == null) return null;
        const g = E.groupsOf(G, s).find(g => !E.check(G, s, { type: 'recon', card, gid: g.id, target: t }));
        return g ? { type: 'recon', card, gid: g.id, target: t } : null;
      } },
    { id: 'B5', pja: '機甲部隊で攻撃', pen: "Armor Column attack", cost: true, ja: '機甲部隊を持っていれば、一番強いユニット（＋修正＋DF−孤立）が6以下の反政府軍グループを攻撃する', en: 'If I have an Armor Column, attack a Rebel group whose strongest unit (+ modifier + DF − isolation) is 6 or less',
      fn(G, s, E) {
        if (E.protectedSeat(G, s) || !okFac(G, s, 'G')) return null;
        for (const g of E.groupsOf(G, s)) {
          if (!g.armor || g.att) continue;
          const c = [];
          for (const tg of G.groups) {
            if (!hitOk(G, s, tg.seat)) continue;
            const a = { type: 'armor', gid: g.id, tgt: tg.id };
            if (E.check(G, s, a)) continue;
            const hi = Math.max(0, ...tg.u.map(u => E.str(u, 'R')));
            const v = hi + E.modOf(tg) + (tg.cx != null ? E.CARDS[tg.cx].df : 0) - E.isoLvl(tg);
            if (v <= 6) c.push({ a, v });
          }
          const t = c.sort(by(x => [-x.v]))[0];
          if (t) return t.a;
        }
        return null;
      } },
    { id: 'B6', pja: 'コンプレックスの補給を断つ', pen: "cut a Complex's supply", cost: true, ja: '補給遮断を持っていれば、まだ攻撃していない自分の派閥の歩兵グループで、相手派閥のコンプレックスのグループ（得点の一番大きいもの）の補給を断つ', en: "If I hold Supply Cut, an unused my-side infantry group cuts the supply of an opposing Complex group (highest VP)",
      fn(G, s, E) {
        const card = handK(G, s, E, 'cut')[0]; if (card == null) return null;
        for (const g of E.groupsOf(G, s)) {
          if (!okFac(G, s, g.fac)) continue;
          const t = G.groups.filter(tg => tg.cx != null && hitOk(G, s, tg.seat) && !E.check(G, s, { type: 'cut', card, gid: g.id, tgt: tg.id }))
            .sort(by(tg => [E.CARDS[tg.cx].vp]))[0];
          if (t) return { type: 'cut', card, gid: g.id, tgt: t.id };
        }
        return null;
      } },
    { id: 'B7', pja: '政府軍コンプレックスを解体攻撃', pen: "demolition of a Government Complex", cost: true, ja: '武器庫を持ち、反政府軍の側なら、DF6以下の他人の政府軍コンプレックスを解体攻撃する（DFの一番低いもの）', en: "If I hold Arms Cache and back the Rebels, demolish another player's Government Complex with DF ≤ 6 (lowest DF)",
      fn(G, s, E) {
        const card = handK(G, s, E, 'arms')[0]; if (card == null || !okFac(G, s, 'R')) return null;
        const t = G.groups.filter(tg => tg.cx != null && hitOk(G, s, tg.seat) && E.CARDS[tg.cx].df <= 6 && !E.check(G, s, { type: 'demolish', card, tgt: tg.id }))
          .sort(by(tg => [-E.CARDS[tg.cx].df, E.CARDS[tg.cx].vp]))[0];
        return t ? { type: 'demolish', card, tgt: t.id } : null;
      } },
    { id: 'B8', pja: 'リーダーを暗殺', pen: "assassinate a leader", cost: true, ja: '暗殺を持っていれば、相手派閥の他人のリーダーを狙う（指揮修正の一番低いもの、同じなら得点の大きいもの）', en: "If I hold Assassin, target another player's opposing-faction leader (lowest modifier, then most points)",
      fn(G, s, E) {
        const card = handK(G, s, E, 'assbody')[0]; if (card == null) return null;
        const my = side(G, s);
        const t = G.groups.filter(g => g.seat !== s && hitOk(G, s, g.seat) && g.ld != null && g.fac !== my)
          .sort(by(g => [-E.lmod(g.ld, g.fac), E.pval(g.ld, g.fac)]))[0];
        return t && !E.check(G, s, { type: 'assassin', card, tgt: t.id }) ? { type: 'assassin', card, tgt: t.id } : null;
      } },
    { id: 'B9', pja: '自分の反政府軍コンプレックスを破壊して得点', pen: "destroy own Rebel Complex for points", cost: true, ja: '自分の反政府軍コンプレックスが破損・孤立している、またはサドンデス中なら、それを破壊して得点にする', en: 'If my Rebel Complex is damaged or isolated, or sudden death is on, destroy it for its points',
      fn(G, s, E) {
        if (!okFac(G, s, 'R')) return null;
        const g = E.groupsOf(G, s).find(g => g.cx != null && g.fac === 'R' && (g.dmg || g.iso || G.sudden) && !E.check(G, s, { type: 'destroy', gid: g.id }));
        return g ? { type: 'destroy', gid: g.id } : null;
      } },
    { id: 'V1', ai: true, pja: '（行動による）', pen: '(by action)', cost: true, ja: '見せかけ：自分の公開の数え方が本当の忠誠の側に DECEIVE_LEAN 以上かたよっていて、その手番のサイ（DECEIVE_P）が当たれば、反対の派閥らしい行動を1つする（一番安いものから：他人の反対の派閥のグループを弱いユニットで強化→反対の派閥の自分のグループで弱い相手を攻撃）', en: 'Deception: if my public tally leans DECEIVE_LEAN+ toward my true loyalty and this turn\'s die (DECEIVE_P) hits, take one other-faction-looking action (cheapest first: reinforce another player\'s other-faction group with a weak unit → attack a weak target with my other-faction group)',
      fn(G, s, E) {
        if (ASSIST || G.opts.deceive === false || G.turn.deceived) return null;
        const my = G.P[s].loy; if (my !== 'G' && my !== 'R') return null;
        const t = tally(G, s); if (t[my] - t[opp(my)] < CFG.DECEIVE_LEAN) return null;
        if (G.turn.dRoll == null) G.turn.dRoll = E.rnd(G) < CFG.DECEIVE_P;
        if (!G.turn.dRoll) return null;
        const o = opp(my), hand = G.P[s].hand;
        const weak = hand.filter(c => E.K(c) === 'unit' && E.str(c, o) <= CFG.DECEIVE_MAX_STR && (!G.forced[c] || G.forced[c] === o))
          .sort((a, b) => E.str(a, my) - E.str(b, my) || E.str(a, o) - E.str(b, o));
        // （V1a 弱いユニット1枚を反対の派閥で配備、は取りやめ：すぐ取られて点を渡すだけのため 2026-12-19）
        // V1b 他人の反対の派閥のグループを弱いユニットで強化 / reinforce another player's other-faction group
        if (weak.length) for (const g of G.groups) {
          if (g.seat === s || g.fac !== o || g.cx != null || g.armor) continue;
          const a = { type: 'reinforce', gid: g.id, cards: [weak[0]], lbl: bi('グループを強化', 'reinforce a group') };
          if (!E.check(G, s, a)) return a;
        }
        // V1c 反対の派閥の自分のグループで、弱い相手（防御の基本値が一番小さく、差が2以上）を攻撃 / attack a weak target
        if (!E.protectedSeat(G, s)) {
          const c = [];
          for (const g of E.groupsOf(G, s)) {
            if (g.fac !== o || g.cx != null || g.armor || !g.u.length || g.att) continue;
            const A = E.attackerOf(G, [g]);
            for (const tg of G.groups) {
              if (tg.seat === s || tg.fac === o || tg.cx != null || !hitOk(G, s, tg.seat)) continue;
              const a = { type: 'attack', gid: g.id, tgt: tg.id, mode: 'cmd', lbl: bi('有利な攻撃', 'favourable attack') };
              if (E.check(G, s, a)) continue;
              const Dd = E.defenderOf(G, tg, 'cmd'), d = E.defBase(Dd);
              if (E.attBase(A) - d >= 2) c.push({ a, d });
            }
          }
          const t2 = c.sort((x, y) => x.d - y.d)[0];
          if (t2) return t2.a;
        }
        return null;
      } },
    { id: 'H1', ai: true, pja: '頼まれた相手を攻撃', pen: 'attack a requested target', cost: true, ja: '味方らしい人（見積もり、分からなければ表明）が「攻撃してほしい」と頼んだグループを、自分の側の派閥のグループで基本値の差 HELP_ATT_EDGE 以上で攻撃できれば攻撃する', en: 'If a likely friend (estimate, or declaration when unknown) asked for an attack on a group and one of my-side groups beats it by HELP_ATT_EDGE+ on base values, attack it',
      fn(G, s, E) {
        if (ASSIST || E.protectedSeat(G, s)) return null;
        for (const x of G.order) {
          if (!helpOk(G, s, x)) continue;
          for (const r of ((G.req || {})[x] || [])) {
            if (r.k !== 'attack') continue;
            const tg = E.grp(G, r.gid); if (!tg || tg.seat === s || rel(G, s, tg.seat) === 'friend') continue;
            for (const g of E.groupsOf(G, s)) {
              if (g.cx != null || g.armor || !g.u.length || g.att || g.fac !== side(G, s) || tg.fac === g.fac) continue;
              const A = E.attackerOf(G, [g]);
              for (const mode of E.defModes(tg)) {
                const a = { type: 'attack', gid: g.id, tgt: tg.id, mode };
                if (E.check(G, s, a)) continue;
                const m = E.attBase(A) - E.defBase(E.defenderOf(G, tg, mode));
                if (m >= CFG.HELP_ATT_EDGE) return Object.assign(a, { why: { ja: `プレイヤー${x}の頼み・差 +${m}`, en: `Player ${x}'s request, margin +${m}` } });
              }
            }
          }
        }
        return null;
      } },
    { id: 'C1', pja: '孤立したグループを救援', pen: "relieve an isolated group", cost: true, ja: '武器庫を持ち、自分の反政府軍グループが孤立していれば救援する', en: 'If I hold Arms Cache and one of my Rebel groups is isolated, relieve it',
      fn(G, s, E) {
        const card = handK(G, s, E, 'arms')[0]; if (card == null) return null;
        const g = E.groupsOf(G, s).find(g => g.iso && g.fac === 'R');
        return g && !E.check(G, s, { type: 'relief', card, gid: g.id }) ? { type: 'relief', card, gid: g.id } : null;
      } },
    { id: 'C2', pja: 'リーダーとユニットで新しいグループ', pen: "new group with a leader and units", cost: true, ja: '手札にリーダーとユニットがあれば、自分の派閥で新しいグループを作る（指揮値の一番大きいリーダー＋強いユニットを指揮値の枚数まで）', en: 'If I hold a leader and a unit, deploy a new my-side group (highest-command leader + strongest units up to its command)',
      fn(G, s, E) {
        const f = side(G, s), hand = G.P[s].hand, okC = c => !G.forced[c] || G.forced[c] === f;
        const lds = hand.filter(c => E.K(c) === 'leader' && okC(c)).sort(by(c => [E.lcmd(c, f), E.lmod(c, f)]));
        const us = hand.filter(c => E.K(c) === 'unit' && okC(c)).sort(by(c => [E.str(c, f)]));
        if (!lds.length || !us.length) return null;
        return { type: 'deploy', fac: f, cards: [lds[0], ...us.slice(0, Math.min(3, E.lcmd(lds[0], f)))] };
      } },
    { id: 'C2a', pja: '大統領官邸でリーダーを入れる', pen: "Palace places a leader", cost: true, ja: '自分の側の派閥の大統領官邸が使え、手札にリーダーがあれば、敵らしい人を除いた他人の同じ派閥のグループで、リーダーのいないもの（ユニットの多いもの）に一番強いリーダーを入れる', en: "If I have a working Palace on my side and a leader in hand, put my best leader into another player's leaderless group of that faction (most units), skipping likely foes",
      fn(G, s, E) {
        const pg = E.ownsFn(G, s, 'palace'); if (!pg || !okFac(G, s, pg.fac)) return null;
        const f = pg.fac, ld = G.P[s].hand.filter(c => E.K(c) === 'leader' && (!G.forced[c] || G.forced[c] === f)).sort(by(c => [E.lcmd(c, f), E.lmod(c, f)]))[0];
        if (ld == null) return null;
        const t = G.groups.filter(g => g.seat !== s && g.ld == null && g.u.length && rel(G, s, g.seat) !== 'foe' && !E.check(G, s, { type: 'palace', ld, gid: g.id })).sort(by(g => [g.u.length]))[0];
        return t ? { type: 'palace', ld, gid: t.id } : null;
      } },
    { id: 'C3', pja: 'リーダーのグループを強化', pen: "reinforce a leader group", cost: true, ja: '自分のリーダーのグループに指揮の空きがあれば、手札の一番強いユニットで強化する', en: 'If one of my leader groups has spare command, reinforce it with my strongest unit',
      fn(G, s, E) {
        for (const g of E.groupsOf(G, s)) {
          if (g.ld == null || g.cx != null || g.iso || g.armor || g.u.length >= Math.min(3, E.cmdOf(g))) continue;
          const u = G.P[s].hand.filter(c => E.K(c) === 'unit' && (!G.forced[c] || G.forced[c] === g.fac)).sort(by(c => [E.str(c, g.fac)]))[0];
          if (u != null) return { type: 'reinforce', gid: g.id, cards: [u] };
        }
        return null;
      } },
    { id: 'C4', pja: 'コンプレックスに守備隊を入れる', pen: "garrison a Complex", cost: true, ja: '自分のコンプレックスに守備のユニットがいなければ、手札の一番強いユニットを入れる', en: 'If one of my Complexes has no garrison unit, put my strongest unit in it',
      fn(G, s, E) {
        for (const g of E.groupsOf(G, s)) {
          if (g.cx == null || g.u.length || g.iso) continue;
          const u = G.P[s].hand.filter(c => E.K(c) === 'unit' && (!G.forced[c] || G.forced[c] === g.fac)).sort(by(c => [E.str(c, g.fac)]))[0];
          if (u != null) return { type: 'reinforce', gid: g.id, cards: [u] };
        }
        return null;
      } },
    { id: 'C5', pja: '機甲部隊を配備', pen: "deploy the Armor Column", cost: true, ja: '機甲部隊を持ち、政府軍の側なら配備する', en: 'If I hold an Armor Column and back the Government, deploy it',
      fn(G, s, E) {
        const c = handK(G, s, E, 'armor')[0];
        return c != null && okFac(G, s, 'G') ? { type: 'deploy', fac: 'G', cards: [c] } : null;
      } },
    { id: 'C6', pja: 'ユニット1枚でグループを作る', pen: "deploy a lone unit", cost: true, ja: '攻撃できるグループ（コンプレックスなし）が1つもなく、手札にユニットがあれば、一番強いユニット1枚でグループを作る', en: 'If I have no attack-capable group and hold a unit, deploy my strongest unit alone',
      fn(G, s, E) {
        if (E.groupsOf(G, s).some(g => g.cx == null)) return null;
        const f = side(G, s);
        const u = G.P[s].hand.filter(c => E.K(c) === 'unit' && (!G.forced[c] || G.forced[c] === f)).sort(by(c => [E.str(c, f)]))[0];
        return u != null ? { type: 'deploy', fac: f, cards: [u] } : null;
      } },
    { id: 'C7', pja: '国連の介入で自分を守る', pen: "U.N. protection for myself", cost: true, ja: '残虐行為の後で国連の介入を持っていれば、自分を守る', en: 'After an Atrocity, if I hold U.N. Intervention, protect myself',
      fn(G, s, E) {
        const c = handK(G, s, E, 'un')[0];
        return c != null && G.atrocity ? { type: 'un', card: c, prot: s } : null;
      } },
    { id: 'C8', ai: true, pja: '味方らしいプレイヤーのグループを強化', pen: "reinforce a likely friend's group", cost: true, ja: '手札が上限で、見積もりで味方のプレイヤーに、自分の側の派閥のリーダーのグループで指揮の空きがあれば、手札の一番弱いユニットで強化する', en: "If my hand is full and a player I estimate to be a friend has a my-side leader group with spare command, reinforce it with my weakest unit",
      fn(G, s, E) {
        if (ASSIST || G.P[s].hand.length < E.cap(G, s)) return null;
        const f = side(G, s);
        for (const g of G.groups) {
          if (g.seat === s || rel(G, s, g.seat) !== 'friend' || g.fac !== f || g.ld == null || g.cx != null || g.iso || g.armor || g.u.length >= Math.min(3, E.cmdOf(g))) continue;
          const u = G.P[s].hand.filter(c => E.K(c) === 'unit' && (!G.forced[c] || G.forced[c] === g.fac)).sort((a, b) => E.str(a, g.fac) - E.str(b, g.fac))[0];
          if (u != null) return { type: 'reinforce', gid: g.id, cards: [u] };
        }
        return null;
      } },
    { id: 'H2', ai: true, pja: '頼まれたグループを強化', pen: 'reinforce a requested group', cost: true, ja: '味方らしい人（見積もり、分からなければ表明）が「強くしてほしい／守ってほしい」と頼んだ自分の側の派閥のグループに、戦力 HELP_MAX_STR 以下の一番弱いユニットを入れる（手札のユニットが2枚以上か、手札が上限のときだけ）', en: 'If a likely friend asked to reinforce/protect a my-side group, add my weakest unit of strength HELP_MAX_STR or less (only with 2+ units in hand or a full hand)',
      fn(G, s, E) {
        if (ASSIST) return null;
        const f = side(G, s), hand = G.P[s].hand;
        for (const x of G.order) {
          if (!helpOk(G, s, x)) continue;
          for (const r of ((G.req || {})[x] || [])) {
            if (r.k !== 'reinforce' && r.k !== 'protect') continue;
            const g = E.grp(G, r.gid); if (!g || g.fac !== f) continue;
            const us = hand.filter(c => E.K(c) === 'unit' && (!G.forced[c] || G.forced[c] === f));
            if (us.length < 2 && hand.length < E.cap(G, s)) continue;
            const u = us.filter(c => E.str(c, f) <= CFG.HELP_MAX_STR).sort((a, b) => E.str(a, f) - E.str(b, f))[0];
            if (u == null) continue;
            const a = { type: 'reinforce', gid: g.id, cards: [u] };
            if (!E.check(G, s, a)) return Object.assign(a, { why: { ja: `プレイヤー${x}の頼み`, en: `Player ${x}'s request` } });
          }
        }
        return null;
      } },
    { id: 'D1', ai: true, pja: 'トレードを申し出る', pen: 'offer a trade', cost: true, ja: '本当に欲しいものがあり、今は役に立たないカードを持っていて、そのカードが他のプレイヤー（見積もりで敵の人を除く・時計回り）の吹き出しに合えば、そのカード1枚を表向きで出し、本当に欲しいもの（上から2つ）を見返りに求める。1手番に1回。断られた相手には、その人の吹き出しが変わるまで同じ申し出をしない', en: "If I truly want something and hold a currently useless card that fits another player's bubble (skipping estimated foes, clockwise), offer that one card face up and ask for my top 2 true wants. Once per turn; never repeat an offer to a player who refused until their bubble changes",
      fn(G, s, E) {
        if (ASSIST || !G.opts || G.opts.trade === false || G.turn.offered) return null;
        const my = trueWants(G, s, E); if (!my.length) return null;
        const junk = useless(G, s, E); if (!junk.length) return null;
        const m = aimOf(G, s), f = side(G, s), i0 = G.order.indexOf(s);
        for (let k = 1; k < G.n; k++) {
          const t = G.order[(i0 + k) % G.n];
          if (rel(G, s, t) === 'foe') continue;
          // 見積もりが分からない人は、表明が自分と反対なら飛ばす / unknown estimate: skip a player declaring the opposite faction
          const myL = G.P[s].loy;
          if ((myL === 'G' || myL === 'R') && rel(G, s, t) == null && (G.decl || {})[t] === opp(myL)) continue;
          // ずる：AI の相手は本当に欲しいもの、相手の手札に自分の欲しいものがあるかも見る / cheat: true wants and true hand
          const theirs = cheatOn(G) && G.P[t].ai ? trueWants(G, t, E) : ((G.bub || {})[t] || []);
          const key = theirs.join(',');
          if (m.refused[t] === key) continue;
          if (cheatOn(G) && !G.P[t].hand.some(c => my.some(w => E.wantMatch(c, w, f)))) continue;
          // 味方（同じ陣営）には、吹き出しに合わなくても役に立たないカードで申し出る（ユーザーの指示 2026-12-17）
          const card = junk.find(c => theirs.some(w => E.wantMatch(c, w))) ?? (rel(G, s, t) === 'friend' ? junk[0] : null);
          if (card == null || !E.tradeSettle(G, s, 1, t, 1).ok) continue;
          G.turn.offered = true;
          return { type: 'trade', cards: [{ cid: card, up: true }], want: my.slice(0, 2), to: t, key };
        }
        return null;
      } },
    { id: 'E1', pja: 'コンプレックスを修復', pen: "repair a Complex", cost: true, ja: '自分のコンプレックスが破損していれば修復する', en: 'If my Complex is damaged, repair it',
      fn(G, s, E) {
        const g = E.groupsOf(G, s).find(g => g.cx != null && g.dmg);
        return g ? { type: 'repair', gid: g.id } : null;
      } },
    { id: 'E2', pja: '使わないカードを捨てる', pen: "discard unneeded cards", cost: true, ja: '手札が上限で、自分の側では使えないカード（政府側なら武器庫、反政府側ならエアアサルト・機甲部隊・偵察哨戒）があれば、4枚まで捨てる', en: "If my hand is full and holds cards my side can't use (Arms Cache for Government; Air Assault, Armor, Recon for Rebels), discard up to 4",
      fn(G, s, E) {
        if (G.P[s].hand.length < E.cap(G, s) || G.P[s].loy === 'M') return null;
        const bad = side(G, s) === 'G' ? ['arms'] : ['aa', 'armor', 'recon'];
        const cs = G.P[s].hand.filter(c => bad.includes(E.K(c))).slice(0, 4);
        return cs.length ? { type: 'discard', cards: cs } : null;
      } },
    { id: 'E3', pja: '弱いカードを捨てて引き直す', pen: "discard weak cards to redraw", cost: true, ja: '山札があり、アクションが2つ以上残っていれば（捨てたあと F3 で引けるように）、役に立たないカード（兵舎で取った違う派閥のカード・自分の側で使えないカード・自分の側で戦力1以下のユニット）を4枚まで捨てる。それがなく手札が上限なら、役に立ちにくいカードを2枚捨てる（兵舎で取った違う派閥のカード→自分の側で使えないカード→一番弱いユニット・リーダー→同じ種類が一番多いイベントカードの順）', en: 'If the deck has cards and 2+ actions are left (so F3 can draw afterwards), discard up to 4 useless cards (Barracks cards locked to the other faction, cards my side cannot use, units of strength 1 or less for my side). If there are none and my hand is full, discard the 2 least useful cards (other-faction Barracks cards, unusable cards, weakest units/leaders, then the event I hold most copies of)',
      fn(G, s, E) {
        if (!G.deck.length) return null;
        const f = side(G, s);
        const hand = G.P[s].hand, bad = f === 'G' ? ['arms'] : ['aa', 'armor', 'recon'];
        const val = c => { const k = E.K(c); if (G.forced[c] && G.forced[c] !== f) return -2; if (bad.includes(k)) return -1; if (k === 'unit') return E.str(c, f); if (k === 'leader') return E.lcmd(c, f) + E.lmod(c, f); return 100 - hand.filter(x => E.K(x) === k).length; };
        // 弱いカードを捨てて引き直す / discard useless cards, then F3 draws
        if (E.actionsLeft(G) >= 2) {
          const junk = hand.filter(c => val(c) < 0 || (E.K(c) === 'unit' && E.str(c, f) <= 1)).sort((a, b) => val(a) - val(b)).slice(0, 4);
          if (junk.length) return { type: 'discard', cards: junk };
        }
        if (hand.length < E.cap(G, s)) return null;
        const cs = hand.slice().sort((a, b) => val(a) - val(b)).slice(0, 2);
        return cs.length ? { type: 'discard', cards: cs } : null;
      } },
    { id: 'F1', pja: '兵舎で捨札から取る', pen: "Barracks draw", cost: false, ja: '兵舎が使え、兵舎が自分の側の派閥で、手札が上限より少なければ、捨札から取る', en: 'If I have working Barracks on my side and my hand is below capacity, take from the discard pile',
      fn(G, s, E) { const b = E.ownsFn(G, s, 'barracks'); return b && okFac(G, s, b.fac) && !G.turn.barracks && G.P[s].hand.length < E.cap(G, s) ? { type: 'barracks' } : null; } },
    { id: 'F2', pja: '港湾で捨札から取る', pen: "Port draw", cost: true, ja: '港湾が使え、港湾が自分の側の派閥で、手札が上限より少なく、アクションが2つ以上残っていれば、捨札から取る', en: 'If I have a working Port on my side, my hand is below capacity and 2+ actions are left, take from the discard pile',
      fn(G, s, E) {
        const pt = E.ownsFn(G, s, 'port');
        if (!pt || !okFac(G, s, pt.fac) || G.turn.portTried) return null;
        if (E.actionsLeft(G) < 2 || G.P[s].hand.length >= E.cap(G, s)) return null;
        G.turn.portTried = true;
        return { type: 'port' };
      } },
    { id: 'F3', pja: 'カードを引く', pen: "draw cards", cost: false, ja: '手札が上限より少なく山札があれば、カードを引く', en: 'If my hand is below capacity and the deck has cards, draw',
      fn(G, s, E) { return { type: 'draw' }; } },
    { id: 'X1', pja: '待伏せマーカーを買う', pen: "buy an ambush marker", cost: false, ja: 'まだアクションが残っていれば、待伏せマーカーを買う', en: 'If actions remain, buy an ambush marker point',
      fn(G, s, E) { return { type: 'ambush' }; } },
  ];

  // o.assist：サポートの板から（見積もり・ずる・AI だけの決まり V1/C8/D1 を使わない）/ support-panel mode
  function next(G, s, E, o) {
    ASSIST = !!(o && o.assist);
    try { return next0(G, s, E); } finally { ASSIST = false; }
  }
  function next0(G, s, E) {
    if (!G.turn || G.turn.ended) return null;
    for (const r of RULES) {
      if (ASSIST && r.ai) continue;
      if (G.turn.skip && G.turn.skip[r.id]) continue;
      if (r.cost && reserve(G, s, E)) continue;
      const a = r.fn(G, s, E);
      if (!a) continue;
      if (E.check(G, s, a)) continue;
      return { rule: r, a };
    }
    return null;
  }

  async function playTurn(G, s, E, io) {
    G.turn.skip = {};
    for (let i = 0; i < 60; i++) {
      const n = next(G, s, E);
      if (!n) break;
      const why = n.a.why; delete n.a.why;
      const lbl = n.a.lbl; delete n.a.lbl;
      const key = n.a.key; delete n.a.key;
      // 記録には忠誠の分かる条件は書かず、何をしたかだけを書く / log only what it does (no loyalty hints)
      const pja = lbl ? lbl.ja : n.rule.pja, pen = lbl ? lbl.en : n.rule.pen;
      const msg = { ja: `AI（プレイヤー${s}）決まり${n.rule.id}：${pja}${why ? '（' + why.ja + '）' : ''}`, en: `AI (Player ${s}) rule ${n.rule.id}: ${pen}${why ? ' (' + why.en + ')' : ''}` };
      G.log.push({ ja: msg.ja, en: msg.en, cls: 'ai', t: G.turnNo, b: G.blk || 0, priv: null });
      if (io && io.log) io.log(G.log[G.log.length - 1]);
      const err = await E.act(G, s, n.a, io);
      if (err) G.turn.skip[n.rule.id] = true;
      if (!err && n.rule.id === 'V1') {
        G.turn.deceived = true;
        const my = G.P[s].loy; // DC3
        if (E.setDecl && (my === 'G' || my === 'R') && E.rnd(G) < CFG.DECL_DECEIVE_P) { E.setDecl(G, io, s, opp(my)); aimOf(G, s).declT = G.turnNo; }
      }
      if (!err && n.a.type === 'trade' && G.turn && G.turn.trade && G.turn.trade.result !== 'done') aimOf(G, s).refused[n.a.to] = key;
      if (io && io.step) await io.step(G);
    }
  }

  // ---------- 手番以外の判断 / decisions outside the turn ----------
  function decide(G, s, kind, ctx, E) {
    const f = side(G, s);
    switch (kind) {
      case 'initialDeploy': {
        // I1 コンプレックスはすべて単独で置く。I2 リーダー＋ユニットのグループを1つ。I3 なければ一番強いユニット1枚。
        const hand = G.P[s].hand, plan = [];
        for (const c of hand) if (E.K(c) === 'complex') plan.push({ fac: 'G', cards: [c] });
        const lds = hand.filter(c => E.K(c) === 'leader').sort(by(c => [E.lcmd(c, f), E.lmod(c, f)]));
        const us = hand.filter(c => E.K(c) === 'unit').sort(by(c => [E.str(c, f)]));
        if (lds.length && us.length) plan.push({ fac: f, cards: [lds[0], ...us.slice(0, Math.min(3, E.lcmd(lds[0], f)))] });
        else if (us.length) plan.push({ fac: f, cards: [us[0]] });
        return plan;
      }
      case 'combat': {
        // R1〜R3：戦闘中のカード / battle cards
        const { A, Dd, opts } = ctx;
        const margin = E.attBase(A) - E.defBase(Dd);
        const pick = t => opts.findIndex(t);
        const myAtt = s === A.seat, myDef = s === Dd.seat;
        // R1 自分に向いた待ち伏せを密告者で打ち消す / cancel an ambush that hurts me
        let i = pick(o => o.t === 'infCancel' && ((myAtt && ctx.eff[o.idx].side === 'def') || (myDef && ctx.eff[o.idx].side === 'att')));
        if (i >= 0) return i;
        if (myDef) {
          // R2 防御：攻撃側の基本値が自分以上なら、待ち伏せで一番強い防御ユニットを2倍 / defend
          if (margin >= 0 && !ctx.eff.some(e => !e.off && e.side === 'def' && e.kind === 'double')) {
            const best = Dd.units.slice().sort((a, b) => b.s - a.s)[0];
            i = best ? pick(o => o.t === 'ambDouble' && o.side === 'def' && o.cid === best.cid) : -1;
            if (i >= 0) return i;
          }
          // R3 反政府軍で、差が5以上で負けそうで、コンプレックスがなければ退却 / retreat
          const dg = E.grp(G, Dd.gid);
          if (margin >= 5 && dg && dg.cx == null) { i = pick(o => o.t === 'infRetreat'); if (i >= 0) return i; }
        }
        if (myAtt && margin < 3 && !ctx.eff.some(e => !e.off && e.side === 'att' && e.kind === 'double')) {
          // R4 攻撃：差が3未満なら、一番強い攻撃ユニットを2倍（待ち伏せ、なければ武器庫）
          const best = A.units.slice().sort((a, b) => b.s - a.s)[0];
          i = best ? pick(o => o.t === 'ambDouble' && o.side === 'att' && o.cid === best.cid) : -1;
          if (i < 0 && best) i = pick(o => o.t === 'armsDouble' && o.cid === best.cid);
          if (i >= 0) return i;
        }
        return null;
      }
      case 'acceptRetreat': return true;
      case 'losses': return E.autoLoss(ctx.cands, ctx.need); // R5 得点の一番小さい組 / cheapest legal set
      case 'garrison': {
        // R6 占拠したら、攻撃グループにユニットが2枚以上あれば一番弱いユニットを守備隊に
        for (const id of ctx.from) {
          const g = E.grp(G, id);
          if (g && g.u.length >= 2) return { u: g.u.slice().sort((a, b) => E.str(a, g.fac) - E.str(b, g.fac))[0], ld: null };
        }
        return null;
      }
      case 'armorPick': return ctx.units.slice().sort((a, b) => E.str(b, 'R') - E.str(a, 'R'))[0]; // R7 一番強いユニットで受ける
      case 'armorContinue': return true; // R8 機甲部隊は勝ち続ける限り続ける
      case 'complexPlace': {
        // R9 引いたコンプレックスは、リーダーのいるグループ（修正の一番大きいもの）に入れる。なければ単独
        const gs = ctx.opts.map(id => E.grp(G, id)).filter(g => g.ld != null).sort(by(g => [E.modOf(g)]));
        return gs.length ? gs[0].id : null;
      }
      case 'revolution': {
        // R10 入れ替えられる2人の組（自分が入らない組も）と「入れ替えない」を全部比べ、今ラウンドが終わったときの
        //     自分の得点と、自分以外の一番上の人の得点との差が一番良くなるものを選ぶ。良くならなければ入れ替えない。
        //     忠誠は、自分は本当の忠誠、ほかは見積もり（ずるなら本当）。分からない人は相手にも比べる相手にも入れない。
        //     グループは、反政府側なら一番強い政府軍グループ、それ以外は一番弱い政府軍グループを反政府軍に。
        // R10 compare every swap of two known players (and no swap) by the round-end margin over the best other player
        const loyOf = {};
        for (const x of G.seats) { const e = x === s ? G.P[s].loy : estimate(G, x); if (e) loyOf[x] = e; }
        const known = G.seats.filter(x => loyOf[x]);
        const winSide = G.fs.G >= G.fs.R ? 'G' : 'R', gap = Math.abs(G.fs.G - G.fs.R);
        const final = (x, loy) => G.P[x].total + ((loy === 'M' ? gap < 25 : loy === winSide) ? G.P[x].score : Math.floor(G.P[x].score / 2));
        const margin = sw => {
          const l = Object.assign({}, loyOf);
          if (sw) [l[sw[0]], l[sw[1]]] = [loyOf[sw[1]], loyOf[sw[0]]];
          const rivals = known.filter(x => x !== s).map(x => final(x, l[x]));
          return rivals.length ? final(s, l[s]) - Math.max(...rivals) : 0;
        };
        let swap = null, best = margin(null);
        const cand = ctx.elig.filter(x => loyOf[x]);
        for (let i = 0; i < cand.length; i++) for (let j = i + 1; j < cand.length; j++) {
          const sw = [cand[i], cand[j]];
          if (loyOf[sw[0]] === loyOf[sw[1]]) continue;
          const m = margin(sw);
          if (m > best) { best = m; swap = sw; }
        }
        const sgs = ctx.gopts.map(id => E.grp(G, id)).sort(by(g => [g.u.reduce((a, u) => a + E.str(u, 'G'), 0) + (g.cx != null ? 5 : 0)]));
        const gid = sgs.length ? (f === 'R' ? sgs[0].id : sgs[sgs.length - 1].id) : null;
        return { swap, gid };
      }
      case 'traitor': {
        // R11 相手派閥の、他人のリーダーのグループで修正の一番大きいもの（寝返りやすい）。なければ相手派閥のコンプレックス。
        const gs = ctx.opts.map(id => E.grp(G, id));
        const a = gs.filter(g => g.fac !== f && g.ld != null && g.seat !== s).sort(by(g => [E.lmod(g.ld, g.fac)]))[0]
          || gs.filter(g => g.fac !== f && g.seat !== s)[0] || gs.filter(g => g.seat !== s)[0] || gs[0];
        return a ? a.id : null;
      }
      case 'bodyguard': return true; // R12 ボディーガードは持っていれば使う
      case 'reconCounter': return { u: ctx.units.slice().sort((a, b) => E.str(b, 'R') - E.str(a, 'R'))[0], ld: null }; // R13
      case 'reconTake': {
        // R14 待ち伏せ＞暗殺＞武器庫の順にもらう
        const order = ['ambinf', 'assbody', 'arms'];
        const c = ctx.cards.slice().sort((a, b) => order.indexOf(E.K(a)) - order.indexOf(E.K(b)))[0];
        return c != null ? { cid: c, take: true } : null;
      }
      case 'tradeAnswer': {
        // T1 申し出た人が見積もりで敵なら出さない / pass if the offerer is an estimated foe
        if (!G.opts || G.opts.trade === false || rel(G, s, ctx.from) === 'foe') return null;
        // T2 出されたカード（表向きだけ。ずるなら裏向きも）に本当に欲しいものがなければ出さない。おとりだけなら断る
        //    pass unless a visible offered card (all cards in cheat mode) fits a TRUE want; a decoy alone is refused
        const f = side(G, s), my = trueWants(G, s, E);
        const seen = cheatOn(G) && G.trade ? G.trade.cards.map(x => x.cid) : ctx.offer.filter(x => x.up && x.cid != null).map(x => x.cid);
        // 同じ陣営（見積もりで味方）なら、欲しいものがなくても出す（ユーザーの指示 2026-12-17）/ a friend gets an answer anyway
        const fr = rel(G, s, ctx.from) === 'friend';
        if (!fr && !seen.some(c => my.some(w => E.wantMatch(c, w, f)))) return null;
        if (fr) {
          // 味方には、相手の欲しいものに合うカードを出す（自分に一番役に立たないもの）。なければ役に立たないカード
          const hand = G.P[s].hand.slice().sort((a, b) => cardVal(G, s, E, a) - cardVal(G, s, E, b));
          const give = hand.find(c => ctx.want.some(w => E.wantMatch(c, w))) ?? useless(G, s, E).sort((a, b) => cardVal(G, s, E, a) - cardVal(G, s, E, b))[0] ?? hand[0];
          if (give != null && E.tradeSettle(G, ctx.from, ctx.n, s, 1).ok) return { cards: [{ cid: give, up: true }] };
          return null;
        }
        // T3 今は役に立たないカード1枚を表向きで出す。相手の欲しいものに合うものがあればそれ、なければ一番役に立たないもの
        //    answer with one currently useless card face up: one that fits the offerer's wants if any, else the least useful
        const junk = useless(G, s, E).sort((a, b) => cardVal(G, s, E, a) - cardVal(G, s, E, b));
        const give = junk.find(c => ctx.want.some(w => E.wantMatch(c, w))) ?? junk[0];
        if (give == null || !E.tradeSettle(G, ctx.from, ctx.n, s, 1).ok) return null;
        return { cards: [{ cid: give, up: true }] };
      }
      case 'tradeChoose': {
        // T4 見返りを順に見て、敵でない人の見返りに本当に欲しいもの（表向き。ずるなら裏向きも）があれば受ける。なければすべて断る
        //    accept the first answer from a non-foe holding a TRUE want (visible; all in cheat mode); otherwise refuse all
        const f = side(G, s), my = trueWants(G, s, E);
        // 同じ陣営（見積もりで味方）の見返りは、欲しいものでなくても受ける。欲しいものがある味方を先に（ユーザーの指示 2026-12-17）
        const seenOf = i => cheatOn(G) && G.trade ? G.trade.answers[i].cards.map(x => x.cid) : ctx.answers[i].cards.filter(x => x.up && x.cid != null).map(x => x.cid);
        const frs = ctx.answers.map((q, i) => i).filter(i => rel(G, s, ctx.answers[i].seat) === 'friend' && ctx.answers[i].cards.length);
        const frWant = frs.find(i => seenOf(i).some(c => my.some(w => E.wantMatch(c, w, f))));
        if (frWant != null) return frWant;
        if (frs.length) return frs[0];
        for (let i = 0; i < ctx.answers.length; i++) {
          const q = ctx.answers[i];
          if (rel(G, s, q.seat) === 'foe') continue;
          const seen = cheatOn(G) && G.trade ? G.trade.answers[i].cards.map(x => x.cid) : q.cards.filter(x => x.up && x.cid != null).map(x => x.cid);
          if (seen.some(c => my.some(w => E.wantMatch(c, w, f)))) return i;
        }
        return null;
      }
      case 'tradeReturn': // T5 上限を超えたら、受け取ったカードのうち役に立たない順に返す / return the least useful received cards
        return ctx.cards.slice().sort((a, b) => cardVal(G, s, E, a) - cardVal(G, s, E, b)).slice(0, ctx.n);
      case 'post': {
        // R15 自分の側の派閥が負けているとき（ユーザーの指示 2026-12-17）：だれの戦闘でも、
        //   自分の側の派閥が勝った戦闘なら報道（2倍）。ただし勝った人が自分でなく、2倍で自分の個人点を超えるなら使わない。
        //   相手の派閥が勝った戦闘なら残虐行為（半分）。
        //   1点・2点では使わない。10点以上なら、派閥が負けていなくても同じように使う（ユーザーの指示 2026-12-17）
        if (ctx.pts < 3) return null;
        { const f = side(G, s), o = f === 'G' ? 'R' : 'G';
          if (G.fs[f] < G.fs[o] || ctx.pts >= 10) {
            if (ctx.winFac === f) return (ctx.winSeat === s || G.P[ctx.winSeat].score + ctx.pts * 2 <= G.P[s].score) ? 0 : null;
            if (ctx.winSeat !== s) return 1; // 自分の点は半分にしない / never halve my own points
          } }
        // それ以外：自分が勝った戦闘で3点以上なら報道（2倍）、自分が負けた戦闘で3点以上なら残虐行為（半分）
        if (ctx.pts < 3) return null;
        if (s === ctx.winSeat) return 0;
        if (s === ctx.loserSeat) return 1;
        return null;
      }
    }
    return null;
  }

  return { RULES, CFG, next, playTurn, decide, side, refresh, tally, tallyDetail, pct, helpOk, estimate, rel, trueWants, useless };
})();
if (typeof module !== 'undefined') module.exports = GUAI;
