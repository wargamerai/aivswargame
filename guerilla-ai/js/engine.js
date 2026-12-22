// ゲリラ ルールエンジン（再編集版ルール 1.3a に従う）/ Guerilla rules engine (re-edited rules v1.3a)
// ブラウザでも node でも動く。 Runs in a browser page or in node.
//
// 進め方 / Flow:
//   G = GU.newGame({ n, human, seed, opts })   … 対局の状態（JSON にそのまま保存できる）
//   await GU.run(G, io)                         … 終わるまで進める
// io（画面やテストが用意するもの / supplied by the UI or tests）:
//   io.decide(seat, kind, ctx) → 選択（Promise 可）  … 人の判断。AI の席は io.ai.decide に回す
//   io.humanTurn(G, seat) → Promise                 … 人の手番（画面から GU.act を呼び、終わったら解決）
//   io.ai                                          … ai.js（GUAI）
//   io.log(entry), io.step(), io.turnStart(G)       … 記録・表示・自動セーブ用（なくてもよい）
'use strict';
var GU = (function () {
  const D = (typeof GUDATA !== 'undefined') ? GUDATA : require('./data.js');
  const CARDS = D.cards;
  const opp = f => (f === 'G' ? 'R' : 'G');
  const FN = { G: { ja: '政府軍', en: 'Government' }, R: { ja: '反政府軍', en: 'Rebel' }, M: { ja: '傭兵', en: 'Mercenary' } };
  const PH = ['A', 'B', 'C', 'D', 'E', 'F'];
  const SD = [10, 9, 8, 7, 6, 5]; // サドンデスタイル / sudden death tile
  const bi = (ja, en) => ({ ja, en });

  // ---------- 乱数（保存できる）/ seeded RNG ----------
  function rnd(G) {
    let x = G.rng | 0 || 0x9e3779b9;
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    G.rng = x | 0;
    return (x >>> 0) / 4294967296;
  }
  const d10 = G => 1 + Math.floor(rnd(G) * 10); // 0 の目は 10 / a "0" counts as 10
  // 画面に見せるサイ：ボタンは表示を待つだけで、目はいつもエンジンの乱数 / a visible die: the UI only waits, the value is always the engine's
  // show：人が関わるときだけ見せる / show only when the human is involved. who：振る人（null＝だれでもない）
  async function die(G, io, who, label, show) {
    const vis = !!(io && io.dice && G.human != null); // だれのサイも同じように見せる（ユーザーの指示 2026-12-17）/ every die is shown the same way
    if (vis) await io.dice('pre', who, label);
    const r = d10(G);
    if (vis) await io.dice('post', who, label, r);
    return r;
  }
  let BWN = 0; // 戦闘の窓を出した回数（同じ行動で変化の窓を重ねないため）/ battle windows shown
  const hum = (G, ...seats) => G.human != null && seats.includes(G.human);
  function shuffle(G, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ---------- カードの値 / card values ----------
  const K = cid => CARDS[cid].k;
  const str = (cid, f) => { const c = CARDS[cid]; return c.k === 'armor' ? 8 : c.k === 'unit' ? c.s[f] : 0; };
  const lcmd = (cid, f) => CARDS[cid].l[f].c;
  const lmod = (cid, f) => CARDS[cid].l[f].m;
  const pval = (cid, f) => { const c = CARDS[cid]; return c.k === 'leader' ? c.l[f].c + c.l[f].m : str(cid, f); }; // 得点 / points
  const lossv = (cid, f) => (K(cid) === 'leader' ? 1 : str(cid, f)); // 損失を満たす値 / value toward a loss
  const sign = n => (n >= 0 ? '+' + n : String(n));

  function cname(cid, lang, f) {
    const c = CARDS[cid], j = lang === 'ja';
    if (c.k === 'unit' && f) return j ? `${FN[f].ja}兵${c.s[f]}` : `${f === 'G' ? 'Gov' : 'Rebel'} inf ${c.s[f]}`;
    if (c.k === 'leader' && f) return j ? `${c.n.ja}（${f === 'G' ? '政' : '反'} 指揮${c.l[f].c} ${sign(c.l[f].m)}）` : `${c.n.en} (${f} cmd ${c.l[f].c} ${sign(c.l[f].m)})`;
    if (c.k === 'leader') return j ? `${c.n.ja}（政 ${c.l.G.c}/${sign(c.l.G.m)}・反 ${c.l.R.c}/${sign(c.l.R.m)}）` : `${c.n.en} (G ${c.l.G.c}/${sign(c.l.G.m)}, R ${c.l.R.c}/${sign(c.l.R.m)})`;
    if (c.k === 'complex') return j ? `${c.n.ja}（得点${c.vp}・DF${c.df}）` : `${c.n.en} (VP ${c.vp}, DF ${c.df})`;
    return c.n[lang];
  }
  const cn2 = (cid, f) => bi(cname(cid, 'ja', f), cname(cid, 'en', f));
  const P = (G, s) => G.P[s];
  const pn = (G, s, lang) => (lang === 'ja' ? `プレイヤー${s}` : `Player ${s}`) + (G.human === s ? (lang === 'ja' ? '（あなた）' : ' (you)') : '');

  // ---------- 記録 / log ----------
  // e: {ja, en}. priv: その席だけに見せる / visible only to that seat
  function log(G, io, ja, en, cls, priv, extra) {
    const e = Object.assign({ ja, en, cls: cls || '', t: G.turnNo, b: G.blk || 0, priv: priv == null ? null : priv }, extra || {});
    G.log.push(e); // 対局全体の記録を残す（ラウンドをまたいでも消さない）/ keep the whole game's log
    if (io && io.log) io.log(e);
  }
  const L = (G, io, f, cls, priv, extra) => log(G, io, f('ja'), f('en'), cls, priv, extra);
  // 記録をまとまり（手番ごと）に分ける。見せてよい行だけ / split the log into blocks (one per turn); only lines seat may see
  const hasCls = (e, c) => (' ' + (e.cls || '') + ' ').includes(' ' + c + ' ');
  function logBlocks(G, seat) {
    const out = [], byKey = new Map();
    for (const e of G.log) {
      if (!(e.priv == null || e.priv === seat)) continue;
      const k = e.b != null ? 'b' + e.b : 't' + e.t;
      let B = byKey.get(k);
      if (!B) { B = { key: k, head: null, sums: [], det: [] }; byKey.set(k, B); out.push(B); }
      if (hasCls(e, 'hd') && !B.head) B.head = e;
      else if (hasCls(e, 'sum') || hasCls(e, 'x')) B.sums.push(e);
      else B.det.push(e);
    }
    return out;
  }
  const headText = (e, l) => (e.h ? e.h[l] : e[l]);
  // 記録を文字にする（画面と同じまとまり。くわしくは下に）/ the log as plain text (same blocks, details below)
  function logText(G, seat, l) {
    const lines = [l === 'ja' ? `ゲリラ AI対戦 記録（${G.n}人）` : `Guerilla vs AI — log (${G.n} players)`, ''];
    for (const B of logBlocks(G, seat)) {
      lines.push(B.head ? headText(B.head, l) : (l === 'ja' ? '（準備）' : '(setup)'));
      for (const e of B.sums) lines.push('  ' + e[l]);
      if (B.det.length) { lines.push(l === 'ja' ? '  くわしく：' : '  Details:'); for (const e of B.det) lines.push('    ' + e[l]); }
      lines.push('');
    }
    return lines.join('\n');
  }

  // ---------- 新しい対局 / new game ----------
  function newGame(o) {
    const n = o.n, seats = [];
    for (let s = 1; s <= n; s++) seats.push(s);
    const G = {
      v: 1, n, seats, human: o.human == null ? null : o.human, rng: (o.seed >>> 0) || 12345,
      opts: Object.assign({ mercs2: false, ambush4: false, oneDeck: false, rounds: 1, cheat: false, trade: true, deceive: true }, o.opts || {}),
      round: 0, dealer: null, order: [], cur: 0, P: {}, deck: [], discard: [], aside: [], deckPass: 1,
      groups: [], gseq: 1, un: null, atrocity: false, weather: null, fs: { G: 0, R: 0 }, sudden: null,
      turn: null, turnNo: 0, stage: 'setup', log: [], forced: {}, over: false, result: null, lastTurnSeat: null,
      bub: {}, pev: [], aim: {}, trade: null, decl: {}, req: {}, // req：頼み（公開・無料・約束ではない）/ public requests // decl：表明（独自のルール。うそでもよい）/ declared faction (house rule) // 吹き出し（公開）・公開の行動の記録・AI だけの覚え（非公開）・進行中のトレード
    };
    for (const s of seats) G.P[s] = { seat: s, loy: null, hand: [], score: 0, total: 0, amb: 0, ai: s !== G.human };
    if (o.dealer && seats.includes(o.dealer)) G.dealer = o.dealer;
    return G;
  }

  // ---------- グループ / groups ----------
  const grp = (G, id) => G.groups.find(g => g.id === id) || null;
  const groupOf = (G, cid) => G.groups.find(g => g.cx === cid || g.ld === cid || g.u.includes(cid)) || null;
  const cardsOf = g => [g.cx, g.ld, ...g.u].filter(x => x != null);
  const cmdOf = g => (g.ld != null ? lcmd(g.ld, g.fac) : 0);
  const modOf = g => (g.ld != null ? lmod(g.ld, g.fac) : 0);
  const inCmd = g => (g.armor ? g.u.slice() : g.ld != null ? g.u.slice(0, cmdOf(g)) : []);
  const sideways = g => (g.ld != null && !g.armor ? g.u.slice(cmdOf(g)) : []);
  const isoLvl = g => (g.iso ? g.iso.lvl : 0);
  const sortG = g => { if (!g.armor) g.u.sort((a, b) => str(b, g.fac) - str(a, g.fac)); };
  const functional = g => !!(g && g.cx != null && !g.dmg && !g.iso);
  const cxKey = g => (g.cx != null ? CARDS[g.cx].key : null);
  const cxGroup = (G, key) => G.groups.find(g => g.cx != null && CARDS[g.cx].key === key) || null;
  const ownsFn = (G, seat, key) => { const g = cxGroup(G, key); return g && g.seat === seat && functional(g) ? g : null; };
  const protectedSeat = (G, s) => !!(G.un && G.un.seat === s);
  const palaceImmune = (G, s) => !!ownsFn(G, s, 'palace');
  const groupsOf = (G, s) => G.groups.filter(g => g.seat === s);

  function cap(G, s) {
    const facs = new Set(groupsOf(G, s).map(g => g.fac));
    return (facs.size === 2 ? 8 : 7) + (ownsFn(G, s, 'port') ? 1 : 0);
  }
  function nextSlot(G, s) {
    const used = new Set(groupsOf(G, s).map(g => g.slot));
    let i = 0; while (used.has(i)) i++;
    return i;
  }
  function newGroup(G, seat, fac, cards) {
    const g = { id: G.gseq++, seat, fac, cx: null, ld: null, u: [], armor: false, iso: null, cut: null, dmg: 0, att: false, slot: nextSlot(G, seat) };
    for (const c of cards) {
      const k = K(c);
      if (k === 'complex') g.cx = c; else if (k === 'leader') g.ld = c; else { g.u.push(c); if (k === 'armor') g.armor = true; }
    }
    sortG(g);
    G.groups.push(g);
    return g;
  }
  // グループの形の決まり / group composition
  function groupErr(g) {
    const n = cardsOf(g).length;
    if (!n) return bi('カードがありません。', 'No cards.');
    if (g.u.some(c => K(c) === 'armor')) {
      if (g.u.length !== 1 || g.ld != null || g.cx != null) return bi('機甲部隊は単独のグループです。', 'Armor Column must be alone in its group.');
      if (g.fac !== 'G') return bi('機甲部隊は政府軍だけです。', 'Armor Column is Government only.');
      return null;
    }
    if (g.u.some(c => K(c) !== 'unit') || (g.ld != null && K(g.ld) !== 'leader') || (g.cx != null && K(g.cx) !== 'complex'))
      return bi('グループに入れられないカードです。', 'That card cannot be in a group.');
    if (g.cx != null) {
      if (g.u.length > 1) return bi('コンプレックスの守備隊はユニット1枚とリーダー1枚までです。', 'A Complex garrison is at most 1 unit and 1 leader.');
      return null;
    }
    if (!g.u.length) return bi('リーダーは単独では置けません（ユニットと一緒に）。', 'A leader can never be alone (needs a unit).');
    if (g.u.length > 3) return bi('グループのユニットは3枚までです。', 'A group has at most 3 units.');
    return null;
  }
  function sim(g, add, remove) {
    const h = { id: g ? g.id : 0, seat: g ? g.seat : 0, fac: g ? g.fac : 'G', cx: g ? g.cx : null, ld: g ? g.ld : null, u: g ? g.u.slice() : [], armor: g ? g.armor : false };
    for (const c of remove || []) { if (h.cx === c) h.cx = null; else if (h.ld === c) h.ld = null; else h.u = h.u.filter(x => x !== c); }
    for (const c of add || []) {
      const k = K(c);
      if (k === 'complex') { if (h.cx != null) h.bad = true; h.cx = c; }
      else if (k === 'leader') { if (h.ld != null) h.bad = true; h.ld = c; }
      else { h.u.push(c); if (k === 'armor') h.armor = true; }
    }
    return h;
  }
  function simErr(h) { if (h.bad) return bi('リーダーやコンプレックスは1グループに1枚だけです。', 'Only one leader and one Complex per group.'); return groupErr(h); }

  // ---------- 手札と山札 / hand and deck ----------
  const inHand = (G, s, cid) => P(G, s).hand.includes(cid);
  const handOf = (G, s, kind) => P(G, s).hand.filter(c => K(c) === kind);
  function takeFromHand(G, s, cid) { const h = P(G, s).hand, i = h.indexOf(cid); if (i >= 0) h.splice(i, 1); }
  function toDiscard(G, cid) { delete G.forced[cid]; G.discard.push(cid); }
  function award(G, seat, fac, pts) { if (pts <= 0) return; P(G, seat).score += pts; G.fs[fac] += pts; }

  // ---------- 判断を頼む / ask for a decision ----------
  async function ask(G, io, seat, kind, ctx) {
    if (P(G, seat).ai) return io.ai.decide(G, seat, kind, ctx, api);
    return await io.decide(seat, kind, ctx);
  }

  // ---------- 準備 / setup ----------
  function dealOne(G, s) { const c = G.deck.pop(); if (c != null) P(G, s).hand.push(c); return c; }
  function setupRound(G, io) {
    G.round++; G.blk = (G.blk || 0) + 1; // 記録のまとまり / log block
    G.groups = []; G.discard = []; G.aside = []; G.deck = []; G.un = null; G.atrocity = false; G.weather = null;
    G.fs = { G: 0, R: 0 }; G.sudden = null; G.deckPass = 1; G.forced = {}; G.turn = null;
    const hb = G.human != null && G.bub ? G.bub[G.human] : null; // 人の吹き出しはラウンドをまたいで残す / keep the human's bubble
    G.bub = {}; G.pev = []; G.aim = {}; G.trade = null; G.decl = {}; G.req = {};
    if (hb) G.bub[G.human] = hb;
    for (const s of G.seats) { const p = P(G, s); p.hand = []; p.score = 0; p.amb = 0; p.loy = null; }
    if (G.dealer == null) G.dealer = G.seats[Math.floor(rnd(G) * G.n)];
    else if (G.round > 1) G.dealer = G.seats[(G.seats.indexOf(G.dealer) + 1) % G.n];
    const di = G.seats.indexOf(G.dealer);
    G.order = G.seats.slice(di).concat(G.seats.slice(0, di)); // 親から時計回り / clockwise from the dealer
    G.cur = 0;
    // 忠誠マーカー / loyalty
    let m = G.n % 2, h = Math.floor(G.n / 2);
    if (G.opts.mercs2 && (G.n === 4 || G.n === 6)) { m = 2; h = G.n / 2 - 1; }
    const loys = shuffle(G, [].concat(Array(h).fill('G'), Array(h).fill('R'), Array(m).fill('M')));
    G.seats.forEach((s, i) => { P(G, s).loy = loys[i]; });
    // 革命と裏切り3枚を脇へ / set aside Revolution and 3 Traitors
    for (const c of CARDS) { if (c.k === 'revo' || c.k === 'traitor') G.aside.push(c.id); else G.deck.push(c.id); }
    let tries = 0;
    for (;;) {
      shuffle(G, G.deck);
      for (let i = 0; i < 8; i++) for (const s of G.order) dealOne(G, s);
      if (G.seats.every(s => P(G, s).hand.some(c => K(c) === 'unit')) || tries++ > 50) break;
      L(G, io, l => l === 'ja' ? 'ユニットが配られなかったプレイヤーがいるので配り直します。' : 'A player got no units: redealing.');
      for (const s of G.seats) { G.deck.push(...P(G, s).hand); P(G, s).hand = []; }
    }
    L(G, io, l => l === 'ja' ? `第${G.round}ラウンド開始。親はプレイヤー${G.dealer}。手番の順：${G.order.join('→')}` : `Round ${G.round} begins. Dealer: Player ${G.dealer}. Turn order: ${G.order.join(' → ')}`, 'turn hd');
    for (const s of G.seats) L(G, io, l => l === 'ja' ? `あなたの忠誠：${FN[P(G, s).loy].ja}` : `Your loyalty: ${FN[P(G, s).loy].en}`, 'priv', s);
  }

  // 最初の配備：groups = [{fac, cards}] / initial deployment
  function checkInitial(G, seat, groups) {
    const hand = P(G, seat).hand, used = new Set();
    for (const gr of groups) {
      if (gr.fac !== 'G' && gr.fac !== 'R') return bi('派閥を選んでください。', 'Choose a faction.');
      for (const c of gr.cards) {
        if (!hand.includes(c) || used.has(c)) return bi('手札にないカードです。', 'Card not in hand.');
        used.add(c);
        if (!['unit', 'leader', 'complex'].includes(K(c))) return bi('最初の配備ではユニット・リーダー・コンプレックスだけを置けます。', 'Only units, leaders and Complexes are deployed at start.');
      }
      if (gr.cards.some(c => K(c) === 'complex') && gr.fac !== 'G') return bi('コンプレックスは最初は政府軍の支配下です。', 'Complexes start under Government control.');
      const e = simErr(sim(null, gr.cards)); if (e) return e;
      if (gr.cards.filter(c => K(c) === 'complex').length > 1) return bi('コンプレックスは1グループに1枚です。', 'One Complex per group.');
    }
    if (hand.some(c => K(c) === 'complex' && !used.has(c))) return bi('手札のコンプレックスはすべて配備しなければなりません。', 'All Complexes in hand must be deployed.');
    return null;
  }
  async function initialDeploy(G, io) {
    // 最初の手札の悪天候は親に戻す（ルールに書かれていないので、補充の赤いカードと同じ扱い）
    const back = [];
    for (const s of G.seats) for (const c of P(G, s).hand.slice()) if (K(c) === 'weather') { takeFromHand(G, s, c); back.push(c); }
    const plans = {};
    for (const s of G.order) {
      let plan = await ask(G, io, s, 'initialDeploy', {});
      let e = checkInitial(G, s, plan || []);
      if (e) { // 人の入力が正しくなければ、コンプレックスだけを単独で置く / fallback
        L(G, io, l => (l === 'ja' ? 'プレイヤー' + s + 'の最初の配備が正しくありません：' : 'Player ' + s + ' initial deployment invalid: ') + e[l]);
        plan = P(G, s).hand.filter(c => K(c) === 'complex').map(c => ({ fac: 'G', cards: [c] }));
      }
      plans[s] = plan;
    }
    for (const s of G.order) {
      for (const gr of plans[s]) {
        gr.cards.forEach(c => takeFromHand(G, s, c));
        const g = newGroup(G, s, gr.fac, gr.cards);
        L(G, io, l => (l === 'ja' ? `プレイヤー${s}：${FN[g.fac].ja}のグループを配備 ` : `Player ${s}: deploys a ${FN[g.fac].en} group `) + gtext(G, g, l));
        const body = gr.cards.filter(c => K(c) !== 'complex'); // コンプレックスは必ず政府軍なので数えない / Complexes are always Government
        if (body.length) note(G, { k: 'dep', s, f: g.fac, v: body.reduce((x, c) => x + pval(c, g.fac), 0) });
      }
    }
    // 手札を上限まで補充。赤いカードは親に戻して引き直す / refill; red cards go back to the dealer
    for (const s of G.order) {
      while (P(G, s).hand.length < cap(G, s) && G.deck.length) {
        const c = G.deck.pop();
        if (CARDS[c].red) back.push(c); else P(G, s).hand.push(c);
      }
    }
    // 戻った赤いカードと裏切り3枚を山に入れてシャッフル。半分に切り、片方に革命を入れて下にする
    const revo = G.aside.find(c => K(c) === 'revo');
    const traitors = G.aside.filter(c => K(c) === 'traitor');
    G.aside = [];
    G.deck.push(...back, ...traitors);
    shuffle(G, G.deck);
    const half = Math.floor(G.deck.length / 2);
    const bottom = G.deck.slice(0, half), top = G.deck.slice(half);
    bottom.push(revo); shuffle(G, bottom);
    G.deck = bottom.concat(top); // 配列の最後が山の一番上 / last element = top of the deck
    L(G, io, l => l === 'ja' ? `最初の配備が終わりました。山札 ${G.deck.length} 枚（革命は下半分）。` : `Initial deployment done. Deck: ${G.deck.length} cards (Revolution in the bottom half).`);
    if (io.ai && io.ai.refresh) for (const s of G.order) if (P(G, s).ai) io.ai.refresh(G, s, api, io);
  }

  // ---------- 表示用の文 / text helpers ----------
  // 短い名前：「プレイヤー1 の G2（反政府軍）」/ short name
  function stext(G, g, l) { return l === 'ja' ? `プレイヤー${g.seat} の G${g.id}（${FN[g.fac].ja}）` : `Player ${g.seat}'s G${g.id} (${FN[g.fac].en})`; }
  function gtext(G, g, lang) {
    const j = lang === 'ja', parts = [];
    if (g.cx != null) parts.push(cname(g.cx, lang));
    if (g.ld != null) parts.push(cname(g.ld, lang, g.fac));
    const cm = inCmd(g), sw = sideways(g);
    for (const u of g.u) parts.push(cname(u, lang, g.fac) + (sw.includes(u) ? (j ? '［横向き］' : ' [sideways]') : ''));
    let s = (j ? `［G${g.id}・P${g.seat}・${g.fac === 'G' ? '政' : '反'}］` : `[G${g.id} P${g.seat} ${g.fac}] `) + parts.join(j ? '・' : ', ');
    if (g.dmg) s += j ? `（破損${g.dmg}）` : ` (damage ${g.dmg})`;
    if (g.iso) s += j ? `（孤立${g.iso.lvl ? ' −' + g.iso.lvl : ''}）` : ` (isolated${g.iso.lvl ? ' −' + g.iso.lvl : ''})`;
    void cm;
    return s;
  }
  const gt2 = (G, g) => bi(gtext(G, g, 'ja'), gtext(G, g, 'en'));

  // ---------- 手番 / turn ----------
  function newTurn(G, seat) {
    const bank = ownsFn(G, seat, 'banco');
    return { seat, phase: 'A', base: 2, bank: bank ? 1 : 0, bankFac: bank ? bank.fac : null, bridge: false, repair: false, air: false, police: false, tv: false, barracks: false, ended: false, done: false };
  }
  const actionsLeft = G => (G.turn ? G.turn.base + G.turn.bank : 0);
  function canSpend(G, fac) { const T = G.turn; return T.base > 0 || (T.bank > 0 && (fac === null || fac === T.bankFac)); }
  function spend(G, fac) { const T = G.turn; if (T.bank > 0 && (fac === null || fac === T.bankFac)) T.bank--; else T.base--; }
  const bridgeFree = (G, seat, fac) => { const b = ownsFn(G, seat, 'bridge'); return b && b.fac === fac && !G.turn.bridge; };

  // ---------- 戦闘の値 / combat values ----------
  // 攻撃側 / attacker: groups → {units:[{cid,gid,s}], mod, iso, lds}
  function attackerOf(G, groups, fresh) {
    const units = [], lds = [];
    let mods = [];
    for (const g of groups) {
      let us;
      if (g.armor) us = g.u.slice();
      else if (g.ld != null) us = inCmd(g);
      else us = g.u.length ? [g.u.slice().sort((a, b) => str(b, g.fac) - str(a, g.fac))[0]] : []; // リーダーなし：1枚だけ（一番強いもの）
      for (const c of us) {
        let s = str(c, g.fac);
        if (g.iso && !(fresh && fresh.includes(c))) s = Math.floor(s / 2);
        units.push({ cid: c, gid: g.id, s });
      }
      if (g.ld != null) { lds.push({ cid: g.ld, gid: g.id }); mods.push(lmod(g.ld, g.fac)); }
    }
    let mod = 0;
    if (groups.length === 1) mod = mods[0] || 0;
    else if (mods.length === 2) mod = Math.min(...mods);              // 合同攻撃：両方にリーダー→低い方
    else if (mods.length === 1) mod = mods[0] < 0 ? mods[0] : 0;     // 片方だけ→負の時だけ
    const iso = Math.max(0, ...groups.map(isoLvl));
    return { units, mod, iso, lds, fac: groups[0].fac, seat: groups[0].seat, gids: groups.map(g => g.id) };
  }
  // 防御側 / defender
  function defModes(g) {
    if (g.armor) return ['cmd'];
    if (g.cx != null) return ['cmd'];
    if (g.ld == null) return g.u.slice(); // 攻撃側が防御ユニットを選ぶ / attacker picks the defending unit
    return sideways(g).length ? ['cmd', 'side', 'all'] : ['cmd'];
  }
  function defenderOf(G, g, mode) {
    let us, ld = null;
    if (g.armor) us = g.u.slice();
    else if (g.cx != null) { us = g.u.slice(); ld = g.ld; }
    else if (g.ld == null) us = [mode];
    else if (mode === 'side') us = sideways(g);
    else if (mode === 'all') { us = g.u.slice(); ld = g.ld; }
    else { us = inCmd(g); ld = g.ld; }
    return { seat: g.seat, fac: g.fac, gid: g.id, units: us.map(c => ({ cid: c, s: str(c, g.fac) })), ld, mod: ld != null ? lmod(ld, g.fac) : 0,
      df: g.cx != null ? CARDS[g.cx].df : 0, iso: isoLvl(g), cx: g.cx != null, un: false };
  }
  const sumS = us => us.reduce((a, u) => a + u.s, 0);
  const attBase = A => sumS(A.units) + A.mod - A.iso;
  const defBase = Dd => (Dd.un ? 10 : sumS(Dd.units) + Dd.mod + Dd.df - Dd.iso);
  // 成功する可能性 / possibility of success
  const possible = (A, Dd) => attBase(A) + 10 > defBase(Dd) + 1;

  // ---------- 孤立 / isolation ----------
  function endIso(G, io, ig, toHand) {
    if (!ig || !ig.iso) return;
    const cutter = grp(G, ig.iso.by), card = ig.iso.card, bySeat = ig.iso.bySeat;
    if (toHand) P(G, bySeat).hand.push(card); else toDiscard(G, card);
    if (cutter) cutter.cut = null;
    ig.iso = null;
    L(G, io, l => l === 'ja' ? `G${ig.id} の孤立が終わりました（補給遮断カードは${toHand ? 'プレイヤー' + bySeat + 'の手札へ' : '捨札へ'}）。` : `Isolation of G${ig.id} ends (Supply Cut card ${toHand ? 'returns to Player ' + bySeat + "'s hand" : 'discarded'}).`);
  }
  function endCutBy(G, io, g) { if (g && g.cut != null) { const t = grp(G, g.cut); if (t) endIso(G, io, t, false); g.cut = null; } }
  function changeFaction(G, io, g) {
    if (g.armor) return false;
    g.fac = opp(g.fac); sortG(g);
    if (g.iso) endIso(G, io, g, true);
    endCutBy(G, io, g);
    return true;
  }

  // カードを取り除く（捨札へ）。リーダーだけ残れば除く。空のグループを消す / remove cards
  function removeCards(G, io, cids, reason) {
    const touched = new Set();
    for (const c of cids) {
      const g = groupOf(G, c); if (!g) continue;
      if (g.cx === c) g.cx = null; else if (g.ld === c) g.ld = null; else g.u = g.u.filter(x => x !== c);
      if (!g.u.some(x => K(x) === 'armor')) g.armor = false;
      toDiscard(G, c); touched.add(g);
    }
    const extra = [];
    for (const g of touched) {
      if (g.cx == null && !g.u.length && g.ld != null) { extra.push(g.ld); toDiscard(G, g.ld); g.ld = null; }
      sortG(g);
    }
    cleanup(G, io, reason);
    return extra;
  }
  function cleanup(G, io, reason) {
    for (const g of G.groups.slice()) {
      if (cardsOf(g).length) continue;
      if (g.iso) endIso(G, io, g, true); // 消えた孤立グループ：蹂躙 → カードは遮断側の手札へ
      endCutBy(G, io, g);
      G.groups = G.groups.filter(x => x !== g);
      void reason;
    }
  }

  // ---------- 戦闘 / combat ----------
  function minimalLoss(cands, need) { // 損失の正しい組か / legal loss set?
    return (sel) => {
      const sum = sel.reduce((a, c) => a + c.v, 0);
      const total = cands.reduce((a, c) => a + c.v, 0);
      if (total <= need) return sel.length === cands.length; // 足りなければ全部 / not enough → all
      if (sum < need) return false;
      return sel.every(c => sum - c.v < need); // 余計なものを含まない / nothing extra
    };
  }
  // 損失：得点の小さい正しい組（AI と人の初期値）/ cheapest legal loss set
  function autoLoss(cands, need) {
    const total = cands.reduce((a, c) => a + c.v, 0);
    if (total <= need) return cands.map(c => c.cid);
    const ok = minimalLoss(cands, need);
    let best = null;
    const n = cands.length;
    for (let m = 1; m < (1 << n); m++) {
      const sel = cands.filter((_, i) => m & (1 << i));
      if (!ok(sel)) continue;
      const pts = sel.reduce((a, c) => a + c.p, 0), hasL = sel.some(c => c.leader) ? 1 : 0;
      const key = [pts, hasL, sel.length];
      if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { sel, key };
    }
    return best ? best.sel.map(c => c.cid) : cands.map(c => c.cid);
  }

  function combatOpts(G, s, A, Dd, eff, info) {
    const o = [], hand = P(G, s).hand;
    const amb = hand.find(c => K(c) === 'ambinf'), arms = hand.find(c => K(c) === 'arms');
    const dbl = new Set(eff.filter(e => !e.off && e.kind === 'double').map(e => e.side + ':' + e.cid));
    if (amb != null && !info.noCards) {
      if (s === A.seat && !A.armorAtt) {
        for (const u of A.units) if (!dbl.has('att:' + u.cid)) o.push({ t: 'ambDouble', side: 'att', cid: u.cid, card: amb, label: bi(`待ち伏せ：攻撃の${cname(u.cid, 'ja', A.fac)}を2倍`, `Ambush: double attacking ${cname(u.cid, 'en', A.fac)}`) });
        if (!Dd.un && Dd.units.length > 1) for (const u of Dd.units) o.push({ t: 'ambSelect', side: 'att', cid: u.cid, card: amb, label: bi(`待ち伏せ：防御するのは${cname(u.cid, 'ja', Dd.fac)}だけ`, `Ambush: only ${cname(u.cid, 'en', Dd.fac)} defends`) });
      }
      if (s === Dd.seat && !Dd.un) {
        for (const u of Dd.units) if (!dbl.has('def:' + u.cid)) o.push({ t: 'ambDouble', side: 'def', cid: u.cid, card: amb, label: bi(`待ち伏せ：防御の${cname(u.cid, 'ja', Dd.fac)}を2倍`, `Ambush: double defending ${cname(u.cid, 'en', Dd.fac)}`) });
        if (Dd.units.length > 1) for (const u of Dd.units) o.push({ t: 'ambSelect', side: 'def', cid: u.cid, card: amb, label: bi(`待ち伏せ：${cname(u.cid, 'ja', Dd.fac)}だけで防御`, `Ambush: defend with ${cname(u.cid, 'en', Dd.fac)} only`) });
      }
      eff.forEach((e, i) => { if (!e.off) o.push({ t: 'infCancel', idx: i, card: amb, label: bi(`密告者：待ち伏せ（${e.side === 'att' ? '攻撃側' : '防御側'}の${e.kind === 'double' ? '2倍' : '1枚選び'}）を打ち消す`, `Informant: cancel the ${e.side === 'att' ? 'attacker' : 'defender'} ambush (${e.kind === 'double' ? 'double' : 'select'})`) }); });
      const dg = grp(G, Dd.gid);
      if (!Dd.un && Dd.fac === 'R' && dg && !dg.iso && dg.u.length && !info.noRetreat)
        o.push({ t: 'infRetreat', card: amb, label: bi(`密告者：防御の反政府軍グループ G${dg.id} を戦闘前に退却させる`, `Informant: Rebel group G${dg.id} retreats before the battle`) });
    }
    if (arms != null && s === A.seat && A.fac === 'R' && !info.noCards)
      for (const u of A.units) if (!dbl.has('att:' + u.cid)) o.push({ t: 'armsDouble', side: 'att', cid: u.cid, card: arms, label: bi(`武器庫：攻撃の${cname(u.cid, 'ja', A.fac)}を2倍`, `Arms Cache: double attacking ${cname(u.cid, 'en', A.fac)}`) });
    return o;
  }

  // 戦闘を1回解く / resolve one battle. info: {title, noCards, noRetreat, noPoints, fixedEff}
  async function combat(G, io, A, Dd, info) {
    info = info || {};
    const eff = (info.fixedEff || []).slice();
    L(G, io, l => (l === 'ja' ? '【戦闘】' : '[Battle] ') + info.title[l], 'fight');
    // 戦闘はだれのものでも同じ窓で見せる（ユーザーの指示 2026-12-17：結果だけにせず、皆同じように）/ every battle uses the same window
    const show = !!(io && io.battle) && G.human != null;
    const bw = show ? (ev, d) => io.battle(ev, d) : async () => {};
    const bdone = async (d) => { await bw('end', d); };
    if (show && hum(G, A.seat, Dd.un ? -1 : Dd.seat)) BWN++;
    await bw('start', { A, Dd, title: info.title, armor: !!A.armorAtt });
    // 待伏せマーカー / ambush marker
    if (!Dd.un && Dd.units.length && P(G, Dd.seat).amb > 0 && !info.noCards) {
      const m = P(G, Dd.seat).amb, r = await die(G, io, Dd.seat, bi(`待伏せマーカー（${m}以下で成功）`, `Ambush marker (succeeds on ${m} or less)`), show);
      if (r <= m) {
        const best = Dd.units.slice().sort((a, b) => b.s - a.s)[0];
        eff.push({ seat: Dd.seat, side: 'def', kind: 'double', cid: best.cid, src: 'marker' });
        P(G, Dd.seat).amb = m - 1;
        L(G, io, l => l === 'ja' ? `待伏せマーカー（${m}）：サイ${r} → 成功。${cname(best.cid, 'ja', Dd.fac)}を2倍。マーカーは${m - 1}に。` : `Ambush marker (${m}): die ${r} → success. ${cname(best.cid, 'en', Dd.fac)} doubled. Marker now ${m - 1}.`);
      } else L(G, io, l => l === 'ja' ? `待伏せマーカー（${m}）：サイ${r} → 効果なし。` : `Ambush marker (${m}): die ${r} → no effect.`);
    }
    // カードを使う機会 / card windows: attacker, defender, then the others
    const seats = [A.seat];
    if (!Dd.un && !seats.includes(Dd.seat)) seats.push(Dd.seat);
    for (const s of G.order) if (!seats.includes(s)) seats.push(s);
    for (let pass = 0; pass < 3; pass++) {
      let any = false;
      for (const s of seats) {
        let guard = 0;
        for (;;) {
          const opts = combatOpts(G, s, A, Dd, eff, info);
          if (!opts.length || guard++ > 6) break;
          const ch = await ask(G, io, s, 'combat', { A, Dd, eff, opts, title: info.title });
          const o = ch == null ? null : opts[typeof ch === 'number' ? ch : opts.findIndex(x => x.t === ch.t && x.cid === ch.cid && x.idx === ch.idx && x.side === ch.side)];
          if (!o) break;
          any = true;
          takeFromHand(G, s, o.card); toDiscard(G, o.card);
          L(G, io, l => `${pn(G, s, l)}：${o.label[l]}`);
          await bw('card', { seat: s, card: o.card, label: o.label }); // 使ったカードを見せる / show the card played
          if (o.t === 'ambDouble' || o.t === 'armsDouble') eff.push({ seat: s, side: o.side, kind: 'double', cid: o.cid, src: o.t });
          else if (o.t === 'ambSelect') eff.push({ seat: s, side: o.side, kind: 'select', cid: o.cid, src: 'card' });
          else if (o.t === 'infCancel') eff[o.idx].off = true;
          else if (o.t === 'infRetreat') {
            const dg = grp(G, Dd.gid);
            let ok = true;
            if (dg.seat !== s) ok = !!(await ask(G, io, dg.seat, 'acceptRetreat', { gid: dg.id, by: s }));
            if (!ok) { L(G, io, l => l === 'ja' ? `プレイヤー${dg.seat}は退却を断りました。` : `Player ${dg.seat} refuses to retreat.`); continue; }
            const back = [dg.ld, ...dg.u].filter(x => x != null);
            dg.ld = null; dg.u = [];
            P(G, dg.seat).hand.push(...back);
            endCutBy(G, io, dg);
            L(G, io, l => l === 'ja' ? `G${dg.id} の反政府軍が退却し、${back.length}枚が手札に戻りました。` : `G${dg.id} Rebels retreat; ${back.length} card(s) return to hand.`);
            if (dg.cx == null) { cleanup(G, io); await bdone({ retreat: true, removed: [] }); return { retreat: true, winner: null, removed: [] }; }
            Dd.units = []; Dd.ld = null; Dd.mod = 0;
            for (const e of eff) if (e.side === 'def') e.off = true;
          }
        }
      }
      if (!any) break;
    }
    // 解決 / resolve
    const on = eff.filter(e => !e.off);
    const dblA = new Set(on.filter(e => e.side === 'att' && e.kind === 'double').map(e => e.cid));
    const dblD = new Set(on.filter(e => e.side === 'def' && e.kind === 'double').map(e => e.cid));
    const sel = on.filter(e => e.kind === 'select').pop();
    let dUnits = Dd.units;
    if (sel && dUnits.some(u => u.cid === sel.cid)) dUnits = dUnits.filter(u => u.cid === sel.cid);
    const aS = A.units.reduce((a, u) => a + u.s * (dblA.has(u.cid) ? 2 : 1), 0);
    const dS = Dd.un ? 10 : dUnits.reduce((a, u) => a + u.s * (dblD.has(u.cid) ? 2 : 1), 0);
    await bw('calc', { A, Dd, dUnits, dblA: [...dblA], dblD: [...dblD], aS, dS });
    const ra = await die(G, io, A.seat, bi('攻撃側のサイ', 'Attacker die'), show), rd = await die(G, io, Dd.un ? null : Dd.seat, bi('防御側のサイ', 'Defender die'), show);
    const av = aS + A.mod + ra - A.iso, dv = Dd.un ? dS + rd : dS + Dd.mod + Dd.df + rd - Dd.iso;
    L(G, io, l => l === 'ja'
      ? `攻撃 ${aS}${A.mod ? sign(A.mod) : ''}${A.iso ? '−' + A.iso : ''}＋サイ${ra}＝${av}　防御 ${dS}${Dd.mod ? sign(Dd.mod) : ''}${Dd.df ? '＋DF' + Dd.df : ''}${Dd.iso ? '−' + Dd.iso : ''}＋サイ${rd}＝${dv}`
      : `Attack ${aS}${A.mod ? sign(A.mod) : ''}${A.iso ? '−' + A.iso : ''} + die ${ra} = ${av}   Defense ${dS}${Dd.mod ? sign(Dd.mod) : ''}${Dd.df ? ' + DF ' + Dd.df : ''}${Dd.iso ? '−' + Dd.iso : ''} + die ${rd} = ${dv}`, 'dice');
    const diff = av - dv;
    const res = { winner: null, diff, removed: [], captured: false, av, dv };
    await bw('result', { ra, rd, av, dv, diff, loserSeat: diff > 0 ? Dd.seat : diff < 0 ? A.seat : null });
    if (diff === 0) { L(G, io, l => l === 'ja' ? '同点：損失なし。' : 'Tie: no losses.'); await bdone({ removed: [] }); return res; }
    res.winner = diff > 0 ? 'att' : 'def';
    const need = Math.abs(diff);
    // UN が負けた / the U.N. lost
    if (Dd.un && diff > 0) {
      const c = G.un.card; G.un = null; toDiscard(G, c);
      L(G, io, l => l === 'ja' ? '国連の介入カードは除去されました（得点なし）。' : 'The U.N. Intervention card is removed (no points).');
      await bdone({ removed: [], un: true });
      return res;
    }
    let cands, loserSeat, loserFac;
    if (diff > 0) {
      cands = dUnits.map(u => ({ cid: u.cid, v: lossv(u.cid, Dd.fac), p: pval(u.cid, Dd.fac) }));
      if (Dd.ld != null) cands.push({ cid: Dd.ld, v: 1, p: pval(Dd.ld, Dd.fac), leader: true });
      loserSeat = Dd.seat; loserFac = Dd.fac;
    } else {
      cands = A.units.map(u => ({ cid: u.cid, v: lossv(u.cid, A.fac), p: pval(u.cid, A.fac) }));
      for (const x of A.lds) cands.push({ cid: x.cid, v: 1, p: pval(x.cid, A.fac), leader: true });
      loserSeat = A.seat; loserFac = A.fac;
    }
    const total = cands.reduce((a, c) => a + c.v, 0);
    let chosen;
    if (!cands.length || total <= need) chosen = cands.map(c => c.cid);
    else {
      chosen = await ask(G, io, loserSeat, 'losses', { cands, need, fac: loserFac });
      const ok = minimalLoss(cands, need);
      const selc = cands.filter(c => (chosen || []).includes(c.cid));
      if (!chosen || !ok(selc) || selc.length !== chosen.length) chosen = autoLoss(cands, need);
    }
    const capture = diff > 0 && Dd.cx && need > total;
    // リーダーだけ残るなら除去 / a leader left alone is removed
    const pre = new Set(chosen);
    const ext = [];
    const gidsTouched = new Set(chosen.map(c => groupOf(G, c)).filter(Boolean).map(g => g.id));
    for (const gid of gidsTouched) {
      const g = grp(G, gid);
      if (g.cx == null && g.ld != null && !pre.has(g.ld) && g.u.every(u => pre.has(u))) ext.push(g.ld);
    }
    const allRemoved = chosen.concat(ext);
    let pts = allRemoved.reduce((a, c) => a + pval(c, loserFac), 0);
    const winSeat = diff > 0 ? A.seat : Dd.seat, winFac = diff > 0 ? A.fac : Dd.fac;
    L(G, io, l => (l === 'ja' ? `${diff > 0 ? '攻撃側' : '防御側'}の勝ち（差${need}）。除去：` : `${diff > 0 ? 'Attacker' : 'Defender'} wins (by ${need}). Removed: `) + (allRemoved.length ? allRemoved.map(c => cname(c, l, loserFac)).join(l === 'ja' ? '・' : ', ') : (l === 'ja' ? 'なし' : 'none')), 'loss');
    // 戦闘の直後：残虐行為／報道 / right after the battle
    if (pts > 0 && !Dd.un && !info.noPoints) {
      const order = [winSeat, loserSeat].concat(G.order.filter(s => s !== winSeat && s !== loserSeat));
      let played = false;
      for (const s of order) {
        if (played) break;
        const card = P(G, s).hand.find(c => K(c) === 'atrpress');
        if (card == null) continue;
        const opts = [{ t: 'press', label: bi(`報道：この戦闘の得点（${pts}）を2倍`, `Press: double this battle's points (${pts})`) }, { t: 'atro', label: bi(`残虐行為：この戦闘の得点（${pts}）を半分`, `Atrocities: halve this battle's points (${pts})`) }];
        const ch = await ask(G, io, s, 'post', { pts, winSeat, loserSeat, winFac, opts });
        const o = ch == null ? null : opts[typeof ch === 'number' ? ch : opts.findIndex(x => x.t === ch.t)];
        if (!o) continue;
        played = true;
        takeFromHand(G, s, card); toDiscard(G, card);
        if (o.t === 'press') pts *= 2;
        else {
          pts = Math.floor(pts / 2);
          G.atrocity = true;
          if (G.un && G.un.seat !== loserSeat) { G.un.seat = loserSeat; L(G, io, l => l === 'ja' ? `国連の介入はプレイヤー${loserSeat}に移ります。` : `The U.N. moves to Player ${loserSeat}.`); }
        }
        L(G, io, l => `${pn(G, s, l)}：${o.label[l]}`);
        await bw('card', { seat: s, card, label: o.label }); // 使ったカードを見せる / show the card played
      }
    }
    if (!Dd.un && !info.noPoints) {
      award(G, winSeat, winFac, pts);
      if (pts) L(G, io, l => l === 'ja' ? `プレイヤー${winSeat}（${FN[winFac].ja}）が ${pts} 点。` : `Player ${winSeat} (${FN[winFac].en}) scores ${pts}.`, 'pts');
    }
    removeCards(G, io, chosen);
    res.removed = allRemoved;
    // コンプレックスの占拠 / capture
    if (capture) {
      const cg = grp(G, Dd.gid);
      if (cg && cg.cx != null) {
        const wasIso = !!cg.iso;
        if (wasIso) endIso(G, io, cg, true);
        endCutBy(G, io, cg);
        cg.seat = A.seat; cg.fac = A.fac; cg.slot = -1; cg.slot = nextSlot(G, A.seat); cg.att = true;
        res.captured = cg.id;
        L(G, io, l => l === 'ja' ? `${cname(cg.cx, 'ja')} はプレイヤー${A.seat}（${FN[A.fac].ja}）に占拠されました。` : `${cname(cg.cx, 'en')} is captured by Player ${A.seat} (${FN[A.fac].en}).`, 'pts');
        // 守備隊を入れる / designate a garrison
        const src = A.gids.map(id => grp(G, id)).filter(g => g && !g.armor && g.cx == null);
        if (src.length) {
          const ch = await ask(G, io, A.seat, 'garrison', { cgid: cg.id, from: src.map(g => g.id) });
          if (ch && (ch.u != null || ch.ld != null)) {
            const fromG = src.find(g => (ch.u == null || g.u.includes(ch.u)) && (ch.ld == null || g.ld === ch.ld));
            if (fromG) {
              const rm = [ch.u, ch.ld].filter(x => x != null);
              const rest = sim(fromG, [], rm), into = sim(cg, rm, []);
              if ((!cardsOf(rest).length || !simErr(rest)) && !simErr(into)) {
                for (const c of rm) { if (fromG.ld === c) fromG.ld = null; else fromG.u = fromG.u.filter(x => x !== c); if (K(c) === 'leader') cg.ld = c; else cg.u.push(c); }
                L(G, io, l => (l === 'ja' ? '守備隊に入れる：' : 'Garrison: ') + rm.map(c => cname(c, l, cg.fac)).join(l === 'ja' ? '・' : ', '));
                cleanup(G, io);
              }
            }
          }
        }
      }
    }
    await bdone({ removed: allRemoved, captured: res.captured, pts });
    return res;
  }

  // ---------- 行動 / actions ----------
  const E = (ja, en) => bi(ja, en);
  const phaseIdx = p => PH.indexOf(p);
  function baseCheck(G, seat, ph) {
    const T = G.turn;
    if (!T || T.seat !== seat || G.stage !== 'turn') return E('あなたの手番ではありません。', 'It is not your turn.');
    if (T.done) return E('手番は終わっています。', 'The turn is over.');
    if (T.ended && ph !== '*') return E('赤いカードを引いたので、手番は終わりです。', 'A red card was drawn: the turn is over.');
    if (ph !== '*' && phaseIdx(ph) < phaseIdx(T.phase)) return E(`フェイズ${ph}はもう過ぎました（今はフェイズ${T.phase}）。`, `Phase ${ph} is already over (now phase ${T.phase}).`);
    return null;
  }
  const noAct = E('アクションが足りません。', 'Not enough actions.');
  function cardIn(G, seat, cid, kind) { return cid != null && inHand(G, seat, cid) && K(cid) === kind; }

  // 攻撃の相手として正しいか / is tg a legal target for attacker groups
  function targetErr(G, seat, ags, tg, mode) {
    if (!tg) return E('相手のグループがありません。', 'No such target.');
    if (tg.seat === seat) return E('自分のグループは攻撃できません。', 'You cannot attack your own group.');
    if (tg.fac === ags[0].fac) return E('反政府軍は政府軍を、政府軍は反政府軍を攻撃します。', 'Rebels attack Government and vice versa.');
    if (protectedSeat(G, tg.seat)) return E('国連に守られたプレイヤーは攻撃できません。', 'That player is protected by the U.N.');
    for (const g of ags) if (g.iso && g.iso.by !== tg.id) return E('孤立したグループは補給を遮断しているグループしか攻撃できません。', 'An isolated group may only attack the group cutting its supply.');
    const modes = defModes(tg);
    if (!modes.includes(mode)) return E('攻撃のしかた（狙うユニット）が正しくありません。', 'Invalid choice of defending units.');
    return null;
  }
  function attackSim(G, seat, ags, tg, mode, fresh) {
    const A = attackerOf(G, ags, fresh), Dd = defenderOf(G, tg, mode);
    return { A, Dd };
  }

  const ACT = {};
  // A 撤退 / withdraw
  ACT.withdraw = {
    ph: 'A',
    check(G, s, a) {
      const g = grp(G, a.gid);
      if (!g || g.seat !== s) return E('自分のグループを選んでください。', 'Choose one of your groups.');
      if (g.iso) return E('孤立したグループは撤退できません。', 'An isolated group cannot withdraw.');
      const cs = a.cards || [];
      if (!cs.length) return E('撤退させるカードを選んでください。', 'Choose cards to withdraw.');
      if (cs.some(c => c === g.cx || !cardsOf(g).includes(c))) return E('コンプレックスは撤退できません。', 'Complexes never withdraw.');
      const rest = sim(g, [], cs);
      if (cardsOf(rest).length && simErr(rest)) return simErr(rest);
      if (!bridgeFree(G, s, g.fac) && !canSpend(G, g.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid);
      if (bridgeFree(G, s, g.fac)) { G.turn.bridge = true; L(G, io, l => l === 'ja' ? '（橋梁：アクションなし）' : '(Bridge: free)'); } else spend(G, g.fac);
      for (const c of a.cards) { if (g.ld === c) g.ld = null; else g.u = g.u.filter(x => x !== c); P(G, s).hand.push(c); }
      g.armor = g.u.some(x => K(x) === 'armor');
      L(G, io, l => (l === 'ja' ? `プレイヤー${s}：G${g.id} から撤退 ` : `Player ${s}: withdraws from G${g.id}: `) + a.cards.map(c => cname(c, l, g.fac)).join(l === 'ja' ? '・' : ', '));
      if (!g.u.length && g.ld == null) endCutBy(G, io, g);
      cleanup(G, io);
    },
  };
  // B 攻撃 / attack: {gid, tgt (gid | 'UN'), mode, sortie?:[cids], arms?:cid}
  ACT.attack = {
    ph: 'B',
    check(G, s, a) {
      const g = grp(G, a.gid);
      if (!g || g.seat !== s) return E('自分のグループを選んでください。', 'Choose one of your groups.');
      if (g.cx != null) return E('コンプレックスの守備隊は攻撃できません。', 'A Complex garrison cannot attack.');
      if (g.armor) return E('機甲部隊は「機甲部隊の攻撃」で攻撃します。', 'Use "Armor Column attack" for armor.');
      if (!g.u.length) return E('ユニットがいません。', 'No units.');
      if (protectedSeat(G, s)) return E('国連に守られている間は攻撃できません。', 'You are protected by the U.N. and cannot attack.');
      if (g.att) {
        if (a.arms == null) return E('このグループはこの手番にもう攻撃しました。', 'This group has already attacked this turn.');
        if (!cardIn(G, s, a.arms, 'arms') || g.fac !== 'R') return E('2回目の攻撃には武器庫（反政府軍）が要ります。', 'A second attack needs an Arms Cache (Rebel).');
      } else if (a.arms != null) return E('武器庫は2回目の攻撃に使います。', 'Arms Cache is for a second attack.');
      let ag = g;
      if (a.sortie && a.sortie.length) {
        if (g.iso) return E('孤立したグループは出撃できません。', 'An isolated group cannot sortie.');
        const all = [g.ld, ...g.u].filter(x => x != null);
        if (a.sortie.some(c => !all.includes(c)) || a.sortie.length >= all.length) return E('出撃するカードはグループの一部です。', 'A sortie takes part of the group.');
        const out = sim(null, a.sortie); out.fac = g.fac; const rest = sim(g, [], a.sortie);
        if (simErr(out) || simErr(rest)) return simErr(out) || simErr(rest);
        ag = Object.assign({}, g, out, { iso: null });
        sortG(ag);
      }
      if (a.tgt === 'UN') {
        if (!G.un) return E('国連のカードは場にありません。', 'The U.N. card is not in play.');
        if (G.un.seat === s) return E('自分を守る国連は攻撃できません。', 'You cannot attack your own U.N. protection.');
        if (g.iso) return E('孤立したグループは補給を遮断しているグループしか攻撃できません。', 'An isolated group may only attack the group cutting its supply.');
        const A = attackerOf(G, [ag]);
        if (!(attBase(A) + 10 > 11)) return E('成功する可能性がない攻撃はできません。', 'An attack with no chance of success is not allowed.');
      } else {
        const tg = grp(G, a.tgt);
        const e = targetErr(G, s, [ag], tg, a.mode); if (e) return e;
        const { A, Dd } = attackSim(G, s, [ag], tg, a.mode);
        if (!possible(A, Dd)) return E('成功する可能性がない攻撃はできません。', 'An attack with no chance of success is not allowed.');
      }
      if (!canSpend(G, g.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      let g = grp(G, a.gid);
      spend(G, g.fac);
      if (a.arms != null) { takeFromHand(G, s, a.arms); toDiscard(G, a.arms); L(G, io, l => l === 'ja' ? `プレイヤー${s}：武器庫で2回目の攻撃。` : `Player ${s}: Arms Cache for a second attack.`); }
      if (a.sortie && a.sortie.length) {
        for (const c of a.sortie) { if (g.ld === c) g.ld = null; else g.u = g.u.filter(x => x !== c); }
        sortG(g); g.att = true;
        const ng = newGroup(G, s, g.fac, a.sortie);
        L(G, io, l => (l === 'ja' ? `G${g.id} から出撃して新しいグループ ` : `Sortie from G${g.id}: new group `) + gtext(G, ng, l));
        g = ng;
      }
      endCutBy(G, io, g); // 遮断しているグループが再び攻撃すると遮断は終わる
      g.att = true;
      if (a.tgt === 'UN') {
        const A = attackerOf(G, [g]);
        const Dd = { seat: G.un.seat, fac: 'U', gid: null, units: [], ld: null, mod: 0, df: 0, iso: 0, un: true };
        await combat(G, io, A, Dd, { title: bi(`${stext(G, g, 'ja')} が 国連の介入 を攻撃`, `${stext(G, g, 'en')} attacks the U.N.`), noPoints: true, noCards: true });
        return;
      }
      const tg = grp(G, a.tgt);
      const A = attackerOf(G, [g]), Dd = defenderOf(G, tg, a.mode);
      await combat(G, io, A, Dd, { title: bi(`${stext(G, g, 'ja')} が ${stext(G, tg, 'ja')} を攻撃`, `${stext(G, g, 'en')} attacks ${stext(G, tg, 'en')}`) });
    },
  };
  function modeText(tg, mode, l) {
    const j = l === 'ja';
    if (mode === 'side') return j ? '（横向きのユニットだけ）' : ' (sideways units only)';
    if (mode === 'all') return j ? '（すべてのユニット）' : ' (all units)';
    if (typeof mode === 'number') return j ? `（${cname(mode, 'ja', tg.fac)}を狙う）` : ` (targeting ${cname(mode, 'en', tg.fac)})`;
    return '';
  }
  // B 機甲部隊 / Armor Column attack: {gid, tgt}
  ACT.armor = {
    ph: 'B',
    check(G, s, a) {
      const g = grp(G, a.gid);
      if (!g || g.seat !== s || !g.armor) return E('自分の機甲部隊を選んでください。', 'Choose your Armor Column.');
      if (g.att) return E('この機甲部隊はこの手番にもう攻撃しました。', 'This armor has already attacked this turn.');
      if (protectedSeat(G, s)) return E('国連に守られている間は攻撃できません。', 'You are protected by the U.N.');
      const tg = grp(G, a.tgt);
      if (!tg || tg.fac !== 'R' || tg.seat === s) return E('他のプレイヤーの反政府軍グループを選んでください。', "Choose another player's Rebel group.");
      if (protectedSeat(G, tg.seat)) return E('国連に守られたプレイヤーは攻撃できません。', 'That player is protected by the U.N.');
      if (g.iso && g.iso.by !== tg.id) return E('孤立したグループは補給を遮断しているグループしか攻撃できません。', 'An isolated group may only attack the group cutting its supply.');
      if (!canSpend(G, 'G')) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid);
      spend(G, 'G'); endCutBy(G, io, g); g.att = true;
      for (let k = 0; k < 8; k++) {
        const tg = grp(G, a.tgt), ag = grp(G, a.gid);
        if (!tg || !ag || tg.fac !== 'R') break;
        let pick;
        if (tg.u.length) {
          pick = tg.u.length === 1 ? tg.u[0] : await ask(G, io, tg.seat, 'armorPick', { gid: tg.id, units: tg.u.slice() });
          if (!tg.u.includes(pick)) pick = tg.u.slice().sort((x, y) => str(y, 'R') - str(x, 'R'))[0];
        }
        const A = attackerOf(G, [ag]); A.armorAtt = true;
        const Dd = { seat: tg.seat, fac: 'R', gid: tg.id, units: pick != null ? [{ cid: pick, s: str(pick, 'R') }] : [], ld: tg.ld, mod: modOf(tg), df: tg.cx != null ? CARDS[tg.cx].df : 0, iso: isoLvl(tg), cx: tg.cx != null, un: false };
        const r = await combat(G, io, A, Dd, { title: bi(`機甲部隊 G${ag.id} が ${stext(G, tg, 'ja')} を攻撃`, `Armor G${ag.id} attacks ${stext(G, tg, 'en')}`) });
        if (r.retreat || r.winner !== 'att' || (!r.removed.length && !r.captured)) break;
        const t2 = grp(G, a.tgt);
        if (!t2 || t2.fac !== 'R' || !grp(G, a.gid) || r.captured) break;
        const go = await ask(G, io, s, 'armorContinue', { gid: a.gid, tgt: a.tgt });
        if (!go) break;
      }
    },
  };
  // B 補給遮断 / Supply Cut: {card, gid, tgt}
  ACT.cut = {
    ph: 'B',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'cut')) return E('補給遮断のカードがありません。', 'No Supply Cut card.');
      const g = grp(G, a.gid), tg = grp(G, a.tgt);
      if (!g || g.seat !== s || g.armor || g.cx != null || !g.u.length) return E('自分の歩兵グループを選んでください。', 'Choose one of your infantry groups.');
      if (g.att) return E('このグループはこの手番にもう攻撃しました。', 'This group has already attacked.');
      if (g.iso) return E('孤立したグループは補給を遮断できません。', 'An isolated group cannot cut supply.');
      if (!tg || tg.seat === s || tg.fac === g.fac) return E('相手派閥の、他のプレイヤーのグループを選んでください。', "Choose another player's group of the opposing faction.");
      if (tg.iso) return E('そのグループはもう孤立しています。', 'That group is already isolated.');
      if (protectedSeat(G, s) || protectedSeat(G, tg.seat)) return E('国連の介入により補給遮断はできません。', 'The U.N. stops new supply cuts.');
      if (!canSpend(G, g.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid), tg = grp(G, a.tgt);
      spend(G, g.fac); takeFromHand(G, s, a.card); endCutBy(G, io, g); g.att = true;
      const used = new Set(G.groups.filter(x => x.iso).map(x => x.iso.letter));
      const letter = ['A', 'B', 'C'].find(x => !used.has(x)) || 'A';
      tg.iso = { by: g.id, bySeat: s, card: a.card, lvl: 0, letter };
      g.cut = tg.id;
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：補給遮断。${gtext(G, g, 'ja')} が ${gtext(G, tg, 'ja')} の補給を断ちました。` : `Player ${s}: Supply Cut. ${gtext(G, g, 'en')} cuts the supply of ${gtext(G, tg, 'en')}.`, 'fight');
    },
  };
  // B 空爆 / Air strike: {tgt, cid (unit) | null (complex)}
  ACT.air = {
    ph: 'B',
    check(G, s, a) {
      const af = ownsFn(G, s, 'airfield');
      if (!af) return E('使える飛行場を持っていません。', 'You do not control a working Airfield.');
      if (G.turn.air) return E('空爆は1手番に1回です。', 'One air strike per turn.');
      if (G.weather) return E('悪天候なので空爆できません。', 'Bad Weather prevents air strikes.');
      if (protectedSeat(G, s)) return E('国連に守られている間は攻撃できません。', 'You are protected by the U.N.');
      const tg = grp(G, a.tgt);
      if (!tg || tg.seat === s || tg.fac === af.fac) return E('相手派閥の、他のプレイヤーのグループを選んでください。', "Choose another player's opposing group.");
      if (protectedSeat(G, tg.seat)) return E('国連に守られたプレイヤーは攻撃できません。', 'That player is protected by the U.N.');
      if (a.cid == null ? tg.cx == null : !tg.u.includes(a.cid)) return E('ユニットかコンプレックスを選んでください。', 'Choose a unit or a Complex.');
      if (!canSpend(G, af.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const af = ownsFn(G, s, 'airfield'), tg = grp(G, a.tgt);
      spend(G, af.fac); G.turn.air = true;
      const sh = hum(G, s, tg ? tg.seat : -1);
      const r1 = await die(G, io, s, bi('空爆のサイ', 'Air strike die'), sh), r2 = await die(G, io, tg ? tg.seat : null, bi('防御のサイ', 'Defence die'), sh), at = 6 + r1;
      if (a.cid != null) {
        const dv = str(a.cid, tg.fac) + modOf(tg) + r2 - isoLvl(tg);
        L(G, io, l => l === 'ja' ? `プレイヤー${s}：空爆 → ${cname(a.cid, 'ja', tg.fac)}（G${tg.id}）。攻撃 6＋サイ${r1}＝${at}、防御 ${dv}（サイ${r2}）` : `Player ${s}: air strike → ${cname(a.cid, 'en', tg.fac)} (G${tg.id}). Attack 6 + die ${r1} = ${at}, defense ${dv} (die ${r2})`, 'fight');
        if (at > dv) {
          const pts = pval(a.cid, tg.fac), fac = tg.fac;
          const ext = removeCards(G, io, [a.cid]);
          const p2 = pts + ext.reduce((x, c) => x + pval(c, fac), 0);
          award(G, s, af.fac, p2);
          L(G, io, l => l === 'ja' ? `除去。プレイヤー${s}（${FN[af.fac].ja}）が ${p2} 点。` : `Destroyed. Player ${s} (${FN[af.fac].en}) scores ${p2}.`, 'pts');
        } else L(G, io, l => l === 'ja' ? '空爆は失敗。' : 'The air strike fails.');
      } else {
        const dv = CARDS[tg.cx].df + r2 - isoLvl(tg);
        L(G, io, l => l === 'ja' ? `プレイヤー${s}：空爆 → ${cname(tg.cx, 'ja')}。攻撃 ${at}、防御 ${dv}` : `Player ${s}: air strike → ${cname(tg.cx, 'en')}. Attack ${at}, defense ${dv}`, 'fight');
        damageComplex(G, io, s, af.fac, tg, at - dv);
      }
    },
  };
  function damageComplex(G, io, s, byFac, tg, dmg) {
    if (dmg <= 0) { L(G, io, l => l === 'ja' ? '破損なし。' : 'No damage.'); return; }
    tg.dmg += dmg;
    const c = tg.cx, df = CARDS[c].df;
    if (tg.dmg > df) {
      const vp = CARDS[c].vp;
      tg.cx = null; tg.dmg = 0; toDiscard(G, c);
      if (byFac === 'R') award(G, s, 'R', vp);
      L(G, io, l => l === 'ja' ? `${cname(c, 'ja')} は破壊されました。${byFac === 'R' ? `プレイヤー${s}（反政府軍）が ${vp} 点。` : '（政府による破壊は得点なし）'}` : `${cname(c, 'en')} is destroyed.${byFac === 'R' ? ` Player ${s} (Rebel) scores ${vp}.` : ' (no points when Government destroys it)'}`, 'pts');
      if (!tg.u.length && tg.ld != null) { toDiscard(G, tg.ld); tg.ld = null; }
      if (tg.iso && !cardsOf(tg).length) endIso(G, io, tg, true);
      cleanup(G, io);
    } else L(G, io, l => l === 'ja' ? `${cname(c, 'ja')} に破損 ${dmg}（合計 ${tg.dmg}）。特殊能力を失います。` : `${cname(c, 'en')} takes ${dmg} damage (total ${tg.dmg}) and loses its special ability.`, 'loss');
  }
  // 暗殺の解決（暗殺カード・警察署）/ assassination
  async function assassinate(G, io, s, tg, label, pointsFac) {
    const ld = tg.ld, f = tg.fac, mod = lmod(ld, f);
    let dice = 1;
    for (let k = 0; k < 4; k++) {
      const bg = P(G, tg.seat).hand.find(c => K(c) === 'assbody');
      if (bg == null || tg.seat === s) break;
      const ch = await ask(G, io, tg.seat, 'bodyguard', { gid: tg.id, by: s });
      if (!ch) break;
      takeFromHand(G, tg.seat, bg); toDiscard(G, bg); dice++;
      L(G, io, l => l === 'ja' ? `プレイヤー${tg.seat}：ボディーガード（サイを1個追加して低い目を使う）。` : `Player ${tg.seat}: Bodyguard (an extra die; lowest counts).`);
    }
    const rolls = []; for (let i = 0; i < dice; i++) rolls.push(await die(G, io, s, bi('暗殺のサイ', 'Assassination die'), hum(G, s, tg.seat)));
    const r = Math.min(...rolls), v = r - mod;
    L(G, io, l => l === 'ja' ? `${label.ja} → ${cname(ld, 'ja', f)}。サイ ${rolls.join('・')} → ${r}−(${sign(mod)})＝${v}` : `${label.en} → ${cname(ld, 'en', f)}. Dice ${rolls.join(', ')} → ${r} − (${sign(mod)}) = ${v}`, 'fight');
    if (v >= 6) {
      const pts = pval(ld, f);
      tg.ld = null; toDiscard(G, ld); cleanup(G, io);
      award(G, s, pointsFac, pts);
      L(G, io, l => l === 'ja' ? `リーダーは死亡。プレイヤー${s}（${FN[pointsFac].ja}）が ${Math.max(0, pts)} 点。` : `The leader dies. Player ${s} (${FN[pointsFac].en}) scores ${Math.max(0, pts)}.`, 'pts');
    } else L(G, io, l => l === 'ja' ? '暗殺は失敗。' : 'The assassination fails.');
  }
  // B 警察署 / Policia: {tgt}
  ACT.police = {
    ph: 'B',
    check(G, s, a) {
      const pg = ownsFn(G, s, 'policia');
      if (!pg) return E('使える警察署を持っていません。', 'You do not control a working Policia.');
      if (G.turn.police) return E('警察署は1手番に1回です。', 'Policia once per turn.');
      const tg = grp(G, a.tgt);
      if (!tg || tg.seat === s || tg.ld == null || tg.fac !== pg.fac) return E('他のプレイヤーの、警察署と同じ派閥のリーダーを選んでください。', "Choose another player's leader of the Policia's faction.");
      if (!canSpend(G, pg.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const pg = ownsFn(G, s, 'policia'); spend(G, pg.fac); G.turn.police = true;
      await assassinate(G, io, s, grp(G, a.tgt), bi(`プレイヤー${s}：警察署`, `Player ${s}: Policia`), pg.fac);
    },
  };
  // B 暗殺 / Assassin: {card, tgt}
  ACT.assassin = {
    ph: 'B',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'assbody')) return E('暗殺のカードがありません。', 'No Assassin card.');
      const tg = grp(G, a.tgt);
      if (!tg || tg.seat === s || tg.ld == null) return E('他のプレイヤーのリーダーを選んでください。', "Choose another player's leader.");
      if (!canSpend(G, '-')) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      spend(G, '-'); takeFromHand(G, s, a.card); toDiscard(G, a.card);
      const tg = grp(G, a.tgt);
      await assassinate(G, io, s, tg, bi(`プレイヤー${s}：暗殺`, `Player ${s}: Assassin`), opp(tg.fac));
    },
  };
  // B テレビ局 / TV propaganda: {cid}
  function tvTargets(G, s) {
    const tv = ownsFn(G, s, 'tv'); if (!tv) return [];
    const list = [];
    for (const g of G.groups) if (g.seat !== s && g.fac !== tv.fac) for (const u of g.u) list.push({ cid: u, gid: g.id, w: str(u, g.fac) + modOf(g) - isoLvl(g) });
    if (!list.length) return [];
    const mn = Math.min(...list.map(x => x.w));
    return list.filter(x => x.w === mn);
  }
  ACT.tv = {
    ph: 'B',
    check(G, s, a) {
      if (!ownsFn(G, s, 'tv')) return E('使えるテレビ局を持っていません。', 'You do not control a working TV Station.');
      if (G.turn.tv) return E('プロパガンダは1手番に1回です。', 'Propaganda once per turn.');
      if (!tvTargets(G, s).some(x => x.cid === a.cid)) return E('相手派閥の一番弱いユニットを選んでください。', 'Choose the weakest opposing unit.');
      return null;
    },
    async run(G, io, s, a) {
      const tv = ownsFn(G, s, 'tv'); G.turn.tv = true;
      const g = groupOf(G, a.cid), f = g.fac, v = str(a.cid, f) + modOf(g), r = await die(G, io, s, bi(`プロパガンダのサイ（狙い：G${g.id} の${cname(a.cid, 'ja', f)}。${v + 1}以上で除去）`, `Propaganda die (target: ${cname(a.cid, 'en', f)} in G${g.id}; removed on ${v + 1}+)`), hum(G, s, g.seat));
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：テレビ局のプロパガンダ → ${cname(a.cid, 'ja', f)}（G${g.id}）。サイ${r}−${v}＝${r - v}` : `Player ${s}: TV propaganda → ${cname(a.cid, 'en', f)} (G${g.id}). Die ${r} − ${v} = ${r - v}`, 'fight');
      if (r - v >= 1) {
        const wasIso = g.iso ? g : null;
        const pts = pval(a.cid, f);
        const ext = removeCards(G, io, [a.cid]);
        const p2 = pts + ext.reduce((x, c) => x + pval(c, f), 0);
        award(G, s, tv.fac, p2);
        void wasIso;
        L(G, io, l => l === 'ja' ? `除去。プレイヤー${s}（${FN[tv.fac].ja}）が ${p2} 点。` : `Removed. Player ${s} (${FN[tv.fac].en}) scores ${p2}.`, 'pts');
      } else L(G, io, l => l === 'ja' ? 'プロパガンダは失敗。' : 'Propaganda fails.');
    },
  };
  // B 解体攻撃（武器庫）/ demolition: {card, tgt}
  ACT.demolish = {
    ph: 'B',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'arms')) return E('武器庫のカードがありません。', 'No Arms Cache card.');
      if (!groupsOf(G, s).some(g => g.fac === 'R')) return E('武器庫は反政府軍グループを持つプレイヤーだけが使えます。', 'Arms Cache needs one of your Rebel groups.');
      const tg = grp(G, a.tgt);
      if (!tg || tg.cx == null || tg.fac !== 'G' || tg.seat === s) return E('他のプレイヤーの政府軍コンプレックスを選んでください。', "Choose another player's Government Complex.");
      if (!canSpend(G, 'R')) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      spend(G, 'R'); takeFromHand(G, s, a.card); toDiscard(G, a.card);
      const tg = grp(G, a.tgt), sh = hum(G, s, tg.seat), r1 = await die(G, io, s, bi('解体攻撃のサイ', 'Demolition die'), sh), r2 = await die(G, io, tg.seat, bi('防御のサイ', 'Defence die'), sh), at = 6 + r1, dv = CARDS[tg.cx].df + r2;
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：武器庫で解体攻撃 → ${cname(tg.cx, 'ja')}。攻撃 6＋サイ${r1}＝${at}、防御 DF＋サイ${r2}＝${dv}` : `Player ${s}: demolition (Arms Cache) → ${cname(tg.cx, 'en')}. Attack 6 + die ${r1} = ${at}, defense DF + die ${r2} = ${dv}`, 'fight');
      damageComplex(G, io, s, 'R', tg, at - dv);
    },
  };
  // B 自分の反政府軍コンプレックスを破壊 / destroy own Rebel Complex: {gid, arms?}
  ACT.destroy = {
    ph: 'B',
    check(G, s, a) {
      const g = grp(G, a.gid);
      if (!g || g.seat !== s || g.cx == null || g.fac !== 'R') return E('自分の反政府軍コンプレックスを選んでください。', 'Choose your Rebel Complex.');
      if (g.att && !cardIn(G, s, a.arms, 'arms')) return E('このグループはこの手番にもう攻撃（占拠）しました（武器庫があれば可）。', 'This group already attacked/captured this turn (possible with Arms Cache).');
      if (!canSpend(G, 'R')) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid);
      spend(G, 'R');
      if (g.att) { takeFromHand(G, s, a.arms); toDiscard(G, a.arms); }
      g.att = true;
      const c = g.cx, vp = CARDS[c].vp;
      g.cx = null; g.dmg = 0; toDiscard(G, c);
      award(G, s, 'R', vp);
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：反政府軍が ${cname(c, 'ja')} を破壊。${vp} 点。` : `Player ${s}: the Rebels destroy ${cname(c, 'en')}. ${vp} points.`, 'pts');
      if (!g.u.length && g.ld != null) { toDiscard(G, g.ld); g.ld = null; }
      if (g.iso && !cardsOf(g).length) endIso(G, io, g, true);
      cleanup(G, io);
    },
  };
  // B エアアサルト / Air Assault: {card, mode:'deploy'|'combine'|'reinforce', cards, gids, gid, tgt, tmode}
  ACT.aa = {
    ph: 'B',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'aa')) return E('エアアサルトのカードがありません。', 'No Air Assault card.');
      if (G.weather) return E('悪天候なのでエアアサルトは使えません。', 'Bad Weather prevents Air Assault.');
      if (protectedSeat(G, s)) return E('国連に守られている間は攻撃できません。', 'You are protected by the U.N.');
      if (!canSpend(G, 'G')) return noAct;
      if (a.mode === 'deploy') {
        const cs = a.cards || [];
        if (!cs.length || cs.some(c => !inHand(G, s, c))) return E('手札から配備するカードを選んでください。', 'Choose cards from your hand.');
        if (cs.some(c => G.forced[c] && G.forced[c] !== 'G')) return E('兵舎から取ったカードは兵舎の派閥で配備します。', 'Barracks cards must deploy on the Barracks side.');
        const h = sim(null, cs); h.fac = 'G'; h.seat = s;
        if (h.cx != null) return E('コンプレックスは配備できません。', 'Complexes cannot be deployed this way.');
        const e = simErr(h); if (e) return e;
        const tg = grp(G, a.tgt);
        const te = targetErr(G, s, [h], tg, a.tmode); if (te) return te;
        if (!possible(attackerOf(G, [h]), defenderOf(G, tg, a.tmode))) return E('成功する可能性がない攻撃はできません。', 'No chance of success.');
        return null;
      }
      if (a.mode === 'combine') {
        const gs = (a.gids || []).map(id => grp(G, id));
        if (gs.length !== 2 || gs[0] === gs[1] || gs.some(g => !g || g.seat !== s || g.fac !== 'G' || g.cx != null || g.att || g.iso || !g.u.length)) return E('攻撃していない自分の政府軍グループを2つ選んでください。', 'Choose two of your Government groups that have not attacked.');
        const tg = grp(G, a.tgt);
        const te = targetErr(G, s, gs, tg, a.tmode); if (te) return te;
        if (!possible(attackerOf(G, gs), defenderOf(G, tg, a.tmode))) return E('成功する可能性がない攻撃はできません。', 'No chance of success.');
        return null;
      }
      if (a.mode === 'reinforce') {
        const g = grp(G, a.gid);
        if (!g || g.seat !== s || g.fac !== 'G' || !g.iso) return E('自分の孤立した政府軍グループを選んでください。', 'Choose your isolated Government group.');
        const cs = a.cards || [];
        if (!cs.length || cs.some(c => !inHand(G, s, c) || !['unit', 'leader'].includes(K(c)))) return E('手札からユニットかリーダーを選んでください。', 'Choose units or leaders from your hand.');
        const e = simErr(sim(g, cs)); if (e) return e;
        const tg = grp(G, g.iso.by);
        if (!tg) return E('遮断しているグループがありません。', 'No cutting group.');
        if (g.cx != null) return E('コンプレックスの守備隊は攻撃できません。', 'A Complex garrison cannot attack.');
        return null;
      }
      return E('使い方を選んでください。', 'Choose how to use it.');
    },
    async run(G, io, s, a) {
      spend(G, 'G'); takeFromHand(G, s, a.card); toDiscard(G, a.card);
      if (a.mode === 'deploy') {
        a.cards.forEach(c => { takeFromHand(G, s, c); delete G.forced[c]; });
        const g = newGroup(G, s, 'G', a.cards); g.att = true;
        const tg = grp(G, a.tgt);
        L(G, io, l => (l === 'ja' ? `プレイヤー${s}：エアアサルトで配備してすぐ攻撃 ` : `Player ${s}: Air Assault — deploys and attacks at once `) + gtext(G, g, l));
        await combat(G, io, attackerOf(G, [g]), defenderOf(G, tg, a.tmode), { title: bi(`${stext(G, g, 'ja')} が ${stext(G, tg, 'ja')} を攻撃`, `${stext(G, g, 'en')} attacks ${stext(G, tg, 'en')}`) });
      } else if (a.mode === 'combine') {
        const gs = a.gids.map(id => grp(G, id));
        gs.forEach(g => { endCutBy(G, io, g); g.att = true; });
        const tg = grp(G, a.tgt);
        L(G, io, l => l === 'ja' ? `プレイヤー${s}：エアアサルトで G${gs[0].id} と G${gs[1].id} の合同攻撃` : `Player ${s}: Air Assault — combined attack by G${gs[0].id} and G${gs[1].id}`);
        await combat(G, io, attackerOf(G, gs), defenderOf(G, tg, a.tmode), { title: bi(`合同攻撃が ${stext(G, tg, 'ja')} を攻撃`, `Combined attack on ${stext(G, tg, 'en')}`) });
      } else {
        const g = grp(G, a.gid);
        a.cards.forEach(c => { takeFromHand(G, s, c); delete G.forced[c]; if (K(c) === 'leader') g.ld = c; else g.u.push(c); });
        sortG(g); g.att = true;
        const tg = grp(G, g.iso.by);
        L(G, io, l => (l === 'ja' ? `プレイヤー${s}：エアアサルトで孤立したグループを強化 ` : `Player ${s}: Air Assault reinforces an isolated group `) + gtext(G, g, l));
        const modes = defModes(tg);
        const best = modes.map(m => ({ m, v: defBase(defenderOf(G, tg, m)) })).sort((x, y) => x.v - y.v)[0].m;
        await combat(G, io, attackerOf(G, [g], a.cards), defenderOf(G, tg, a.tmode != null && modes.includes(a.tmode) ? a.tmode : best), { title: bi(`孤立したグループが ${stext(G, tg, 'ja')} を攻撃`, `Isolated group attacks ${stext(G, tg, 'en')}`) });
      }
    },
  };
  // B 偵察哨戒 / Recon Patrol: {card, gid, target}
  ACT.recon = {
    ph: 'B',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'recon')) return E('偵察哨戒のカードがありません。', 'No Recon Patrol card.');
      const g = grp(G, a.gid);
      if (!g || g.seat !== s || g.fac !== 'G' || g.armor || g.cx != null || g.ld != null || g.u.length !== 1) return E('ユニット1枚だけの自分の政府軍グループを選んでください。', 'Choose your Government group of one lone unit.');
      if (g.iso) return E('孤立したグループでは使えません。', 'Not with an isolated group.');
      if (g.att) return E('このグループはこの手番にもう攻撃しました。', 'This group has already attacked.');
      if (!G.seats.includes(a.target) || a.target === s) return E('他のプレイヤーを選んでください。', 'Choose another player.');
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid); takeFromHand(G, s, a.card); toDiscard(G, a.card); g.att = true;
      const t = a.target;
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：偵察哨戒（G${g.id}）でプレイヤー${t}の手札を調べます。` : `Player ${s}: Recon Patrol (G${g.id}) inspects Player ${t}'s hand.`, 'fight');
      const amb = P(G, t).hand.find(c => K(c) === 'ambinf'), units = P(G, t).hand.filter(c => K(c) === 'unit' && (!G.forced[c] || G.forced[c] === 'R'));
      if (amb != null && units.length) {
        const ch = await ask(G, io, t, 'reconCounter', { gid: g.id, units, leaders: P(G, t).hand.filter(c => K(c) === 'leader' && (!G.forced[c] || G.forced[c] === 'R')) });
        if (ch && units.includes(ch.u)) {
          const cs = [ch.u].concat(ch.ld != null && inHand(G, t, ch.ld) && K(ch.ld) === 'leader' ? [ch.ld] : []);
          takeFromHand(G, t, amb); toDiscard(G, amb); cs.forEach(c => { takeFromHand(G, t, c); delete G.forced[c]; });
          const cg = newGroup(G, t, 'R', cs);
          L(G, io, l => (l === 'ja' ? `プレイヤー${t}：待ち伏せで反撃。配備 ` : `Player ${t}: Ambush counter. Deploys `) + gtext(G, cg, l));
          const A = attackerOf(G, [cg]);
          const r = await combat(G, io, A, defenderOf(G, g, 'cmd'), { title: bi('偵察哨戒への待ち伏せ（戦力2倍）', 'Ambush vs. Recon Patrol (double strength)'), noCards: true, fixedEff: [{ seat: t, side: 'att', kind: 'double', cid: ch.u, src: 'recon' }] });
          if (r.removed.includes(g.u[0]) || !grp(G, a.gid)) { L(G, io, l => l === 'ja' ? '偵察哨戒は失敗しました。' : 'The Recon Patrol fails.'); return; }
          if (!grp(G, a.gid) || !grp(G, a.gid).u.length) { L(G, io, l => l === 'ja' ? '偵察哨戒は失敗しました。' : 'The Recon Patrol fails.'); return; }
        }
      }
      const elig = P(G, t).hand.filter(c => ['arms', 'ambinf', 'assbody'].includes(K(c)));
      // 偵察の結果は2人だけが知る（手札は秘密）/ only the two players learn what the hand held
      const both = (f) => { for (const x of [s, t]) L(G, io, f, 'priv', x); };
      if (!elig.length) { L(G, io, l => l === 'ja' ? `偵察哨戒：プレイヤー${s}は何も取りませんでした。` : `Recon Patrol: Player ${s} takes nothing.`); both(l => l === 'ja' ? '取れるカード（武器庫・待ち伏せ・暗殺）はありませんでした。' : 'No Arms Cache, Ambush or Assassin found.'); return; }
      const ch = await ask(G, io, s, 'reconTake', { target: t, cards: elig });
      if (!ch || !elig.includes(ch.cid)) { L(G, io, l => l === 'ja' ? `偵察哨戒：プレイヤー${s}は何も取りませんでした。` : `Recon Patrol: Player ${s} takes nothing.`); return; }
      takeFromHand(G, t, ch.cid);
      if (ch.take) P(G, s).hand.push(ch.cid); else toDiscard(G, ch.cid);
      // もらったカードは秘密。捨てさせたカードは捨札の一番上に出るので公開 / a taken card stays secret; a discarded one is face up on the pile
      if (ch.take) { L(G, io, l => l === 'ja' ? `偵察哨戒：プレイヤー${s}はプレイヤー${t}の手札から1枚もらいました。` : `Recon Patrol: Player ${s} takes 1 card from Player ${t}'s hand.`); both(l => l === 'ja' ? `偵察哨戒でもらったカード：${cname(ch.cid, 'ja')}` : `Card taken by Recon Patrol: ${cname(ch.cid, 'en')}`); }
      else L(G, io, l => l === 'ja' ? `偵察哨戒：プレイヤー${s}はプレイヤー${t}に${cname(ch.cid, 'ja')}を捨てさせました。` : `Recon Patrol: Player ${s} makes Player ${t} discard ${cname(ch.cid, 'en')}.`);
    },
  };
  // C 配備 / deploy a new group: {fac, cards}
  ACT.deploy = {
    ph: 'C',
    check(G, s, a) {
      const cs = a.cards || [];
      if (!cs.length || cs.some(c => !inHand(G, s, c))) return E('手札から配備するカードを選んでください。', 'Choose cards from your hand.');
      if (a.fac !== 'G' && a.fac !== 'R') return E('派閥を選んでください。', 'Choose a faction.');
      if (cs.some(c => G.forced[c] && G.forced[c] !== a.fac)) return E('兵舎から取ったカードは兵舎の派閥で配備します。', 'Barracks cards must deploy on the Barracks side.');
      if (cs.some(c => !['unit', 'leader', 'armor'].includes(K(c)))) return E('配備できるのはユニット・リーダー・機甲部隊です。', 'Only units, leaders and Armor Column can be deployed.');
      const h = sim(null, cs); h.fac = a.fac;
      const e = simErr(h); if (e) return e;
      if (!bridgeFree(G, s, a.fac) && !canSpend(G, a.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      if (bridgeFree(G, s, a.fac)) { G.turn.bridge = true; L(G, io, l => l === 'ja' ? '（橋梁：アクションなし）' : '(Bridge: free)'); } else spend(G, a.fac);
      a.cards.forEach(c => { takeFromHand(G, s, c); delete G.forced[c]; });
      const g = newGroup(G, s, a.fac, a.cards);
      L(G, io, l => (l === 'ja' ? `プレイヤー${s}：配備 ` : `Player ${s}: deploys `) + gtext(G, g, l));
    },
  };
  // C 強化 / reinforce any group: {gid, cards}
  ACT.reinforce = {
    ph: 'C',
    check(G, s, a) {
      const g = grp(G, a.gid), cs = a.cards || [];
      if (!g) return E('グループを選んでください。', 'Choose a group.');
      if (!cs.length || cs.some(c => !inHand(G, s, c) || !['unit', 'leader'].includes(K(c)))) return E('手札からユニットかリーダーを選んでください。', 'Choose units or leaders from your hand.');
      if (g.iso) return E('孤立したグループはエアアサルトでしか強化できません。', 'Only Air Assault can reinforce an isolated group.');
      if (g.armor) return E('機甲部隊のグループには入れられません。', 'Nothing can join the Armor Column.');
      if (cs.some(c => G.forced[c] && G.forced[c] !== g.fac)) return E('兵舎から取ったカードは兵舎の派閥で配備します。', 'Barracks cards must deploy on the Barracks side.');
      if (g.seat !== s && protectedSeat(G, g.seat) && false) return null;
      const e = simErr(sim(g, cs)); if (e) return e;
      if (!bridgeFree(G, s, g.fac) && !canSpend(G, g.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid);
      if (bridgeFree(G, s, g.fac)) { G.turn.bridge = true; L(G, io, l => l === 'ja' ? '（橋梁：アクションなし）' : '(Bridge: free)'); } else spend(G, g.fac);
      a.cards.forEach(c => { takeFromHand(G, s, c); delete G.forced[c]; if (K(c) === 'leader') g.ld = c; else g.u.push(c); });
      sortG(g);
      L(G, io, l => (l === 'ja' ? `プレイヤー${s}：G${g.id} を強化 → ` : `Player ${s}: reinforces G${g.id} → `) + gtext(G, g, l));
    },
  };
  // C 国連 / U.N.: {card, prot}
  ACT.un = {
    ph: 'C',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'un')) return E('国連の介入のカードがありません。', 'No U.N. card.');
      if (!G.atrocity) return E('このラウンドに残虐行為が起きていないと使えません。', 'Needs an Atrocity this round.');
      if (!G.seats.includes(a.prot)) return E('守るプレイヤーを選んでください。', 'Choose the player to protect.');
      if (!canSpend(G, null)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      spend(G, null); takeFromHand(G, s, a.card);
      G.un = { card: a.card, seat: a.prot };
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：国連の介入。プレイヤー${a.prot}を守ります。` : `Player ${s}: U.N. Intervention protects Player ${a.prot}.`, 'pts');
    },
  };
  // C 大統領官邸 / Palace: {ld, gid}
  ACT.palace = {
    ph: 'C',
    check(G, s, a) {
      const pg = ownsFn(G, s, 'palace');
      if (!pg) return E('使える大統領官邸を持っていません。', 'You do not control a working Palace.');
      if (!inHand(G, s, a.ld) || K(a.ld) !== 'leader') return E('手札のリーダーを選んでください。', 'Choose a leader from your hand.');
      if (G.forced[a.ld] && G.forced[a.ld] !== pg.fac) return E('兵舎から取ったカードは兵舎の派閥で配備します。', 'Barracks cards must deploy on the Barracks side.');
      const g = grp(G, a.gid);
      if (!g || g.seat === s || g.fac !== pg.fac || g.armor || g.iso) return E('他のプレイヤーの、官邸と同じ派閥のグループを選んでください。', "Choose another player's group of the Palace's faction.");
      if (!canSpend(G, pg.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const pg = ownsFn(G, s, 'palace'); spend(G, pg.fac);
      const g = grp(G, a.gid);
      takeFromHand(G, s, a.ld); delete G.forced[a.ld];
      if (g.ld != null) { const old = g.ld; toDiscard(G, old); L(G, io, l => (l === 'ja' ? '元のリーダーは捨札へ（得点なし）：' : 'Old leader discarded (no points): ') + cname(old, l, g.fac)); }
      g.ld = a.ld;
      L(G, io, l => (l === 'ja' ? `プレイヤー${s}：大統領官邸でリーダーを入れる → ` : `Player ${s}: Palace places a leader → `) + gtext(G, g, l));
    },
  };
  // C 武器庫で孤立を救う / Arms Cache relief: {card, gid}
  ACT.relief = {
    ph: 'C',
    check(G, s, a) {
      if (!cardIn(G, s, a.card, 'arms')) return E('武器庫のカードがありません。', 'No Arms Cache card.');
      const g = grp(G, a.gid);
      if (!g || g.seat !== s || g.fac !== 'R' || !g.iso) return E('自分の孤立した反政府軍グループを選んでください。', 'Choose your isolated Rebel group.');
      if (!canSpend(G, 'R')) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      spend(G, 'R'); takeFromHand(G, s, a.card); toDiscard(G, a.card);
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：武器庫で G${a.gid} を救援。` : `Player ${s}: Arms Cache relieves G${a.gid}.`);
      endIso(G, io, grp(G, a.gid), false);
    },
  };
  // D トレード / trade offer: {cards:[{cid, up}], want:[want keys], to: seat|null}
  // ルール：申し出は1アクション（成立してもしなくても）。カードは表でも裏でもよい。ほかのプレイヤーは順番に見返りを出せる。
  // 申し出た人は見返りを見てから申し出を変えられず、1つを受け入れるか、すべて断るだけ。誰も手札の上限を超えて終われない
  // （多すぎる人は受け取ったカードからどれを返すかを選ぶ）。約束は守らなくてよい（この画面に約束の仕組みはない）。
  // Rules: 1 action whether or not a trade happens; cards face up or down; others answer in turn; the offerer may only
  // accept one answer or refuse all, never change the offer; nobody may end above hand capacity (the receiver picks which
  // received cards to return). Promises are not binding.
  ACT.trade = {
    ph: 'D',
    check(G, s, a) {
      if (G.opts.trade === false) return E('この対局ではトレードを使いません。', 'Trading is off in this game.');
      const e = tradeCardsErr(G, s, a && a.cards); if (e) return e;
      const w = (a && a.want) || [];
      if (!Array.isArray(w) || w.length > 3 || w.some(k => !WANTK[k])) return E('欲しいものは種類の一覧から3つまで選びます。', 'Choose up to 3 wanted types from the list.');
      if (a.to != null && (!G.seats.includes(a.to) || a.to === s)) return E('相手のプレイヤーを選び直してください。', 'Choose another player.');
      if (!canSpend(G, null)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      spend(G, null);
      await runTrade(G, io, s, a);
    },
  };
  // 欲しいものの種類（吹き出し）/ wanted card types (speech bubbles). 派閥の名前は出さない / never names a faction
  const WANTS = [
    { k: 'leader', ja: 'リーダー', en: 'Leader' },
    { k: 'unit', ja: 'ユニット', en: 'Unit' },
    { k: 'unit3', ja: '戦力3以上のユニット', en: 'Unit of strength 3+' },
    { k: 'ambinf', ja: '待ち伏せ／密告者', en: 'Ambush / Informant' },
    { k: 'assbody', ja: '暗殺／ボディーガード', en: 'Assassin / Bodyguard' },
    { k: 'arms', ja: '武器庫', en: 'Arms Cache' },
    { k: 'armor', ja: '機甲部隊', en: 'Armor Column' },
    { k: 'aa', ja: 'エアアサルト', en: 'Air Assault' },
    { k: 'recon', ja: '偵察哨戒', en: 'Recon Patrol' },
    { k: 'cut', ja: '補給遮断', en: 'Supply Cut' },
    { k: 'atrpress', ja: '残虐行為／報道', en: 'Atrocities / Press' },
    { k: 'un', ja: '国連の介入', en: 'U.N. Intervention' },
  ];
  const WANTK = Object.fromEntries(WANTS.map(w => [w.k, w]));
  const wname = (k, l) => (WANTK[k] ? WANTK[k][l] : k);
  // カードが欲しいものに当たるか。f を渡すとその派閥の戦力で見る / does card cid fit wanted type w (f: judge strength for faction f)
  function wantMatch(cid, w, f) {
    const k = K(cid);
    if (w === 'leader' || w === 'unit') return k === w;
    if (w === 'unit3') return k === 'unit' && (f ? str(cid, f) : Math.max(CARDS[cid].s.G, CARDS[cid].s.R)) >= 3;
    return k === w;
  }
  // 吹き出しを決める（人はいつでも。AI は ai.js が決める）/ set a speech bubble (max 2 types)
  // 表明（独自のルール。ルールブックにはない）：いつでも、アクションなしで変えられる。うそでもよい。変えたら公開で記録
  // declared faction (house rule, not in the rulebook): free, any time, may be a lie; every change is logged publicly
  function setDecl(G, io, s, v) {
    if (!['G', 'R', 'M', null].includes(v)) return false;
    G.decl = G.decl || {};
    const old = G.decl[s] == null ? null : G.decl[s];
    if (old === v) return false;
    G.decl[s] = v;
    const nm = (f, l) => (f ? FN[f][l] : (l === 'ja' ? '表明なし' : 'no declaration'));
    L(G, io, l => old == null ? (l === 'ja' ? `プレイヤー${s} は ${nm(v, 'ja')} を表明しました（独自ルール）。` : `Player ${s} declares ${nm(v, 'en')} (house rule).`)
      : (l === 'ja' ? `プレイヤー${s} は表明を ${nm(old, 'ja')} → ${nm(v, 'ja')} に変えました。` : `Player ${s} changes the declaration: ${nm(old, 'en')} → ${nm(v, 'en')}.`), 'decl x');
    return true;
  }
  // 頼み（公開・アクションなし・守らなくてよい）/ support requests (public, free, not binding)
  // {k:'deploy', f} 派閥のグループを配置してほしい / {k:'reinforce', gid} 強くしてほしい / {k:'protect', gid} コンプレックスを守ってほしい / {k:'attack', gid} 攻撃してほしい
  const REQK = ['deploy', 'reinforce', 'protect', 'attack'], REQ_MAX = 2;
  function reqOk(G, s, r) {
    if (!r || !REQK.includes(r.k)) return false;
    if (r.k === 'deploy') return r.f === 'G' || r.f === 'R';
    const g = grp(G, r.gid); if (!g) return false;
    if (r.k === 'attack') return g.seat !== s;
    if (r.k === 'protect') return g.seat === s && g.cx != null;
    return g.seat === s;
  }
  function reqText(G, r, l) {
    const j = l === 'ja', g = r.gid != null ? grp(G, r.gid) : null;
    if (r.k === 'deploy') return j ? `${FN[r.f].ja}が弱い。${FN[r.f].ja}のグループを配置してほしい` : `The ${FN[r.f].en} side is weak. Please deploy a ${FN[r.f].en} group`;
    if (r.k === 'reinforce') return j ? `G${r.gid} を強くしてほしい${g && g.ld != null ? '（ユニットが欲しい）' : g && g.ld == null && g.cx == null ? '（リーダーが欲しい）' : ''}` : `Please reinforce G${r.gid}${g && g.ld != null ? ' (units wanted)' : g && g.ld == null && g.cx == null ? ' (a leader wanted)' : ''}`;
    if (r.k === 'protect') return j ? `コンプレックス ${g ? cname(g.cx, 'ja') : ''}（G${r.gid}）を守ってほしい` : `Please protect the Complex ${g ? cname(g.cx, 'en') : ''} (G${r.gid})`;
    return j ? `G${r.gid} を攻撃してほしい` : `Please attack G${r.gid}`;
  }
  const reqKey = r => r.k + (r.f || '') + (r.gid != null ? r.gid : '');
  function setReq(G, io, s, list) {
    G.req = G.req || {};
    const nl = [], seen = new Set();
    for (const r of list || []) { const k = r && reqKey(r); if (reqOk(G, s, r) && !seen.has(k) && nl.length < REQ_MAX) { seen.add(k); nl.push({ k: r.k, f: r.f || null, gid: r.gid != null ? r.gid : null }); } }
    const old = G.req[s] || [];
    if (old.map(reqKey).join() === nl.map(reqKey).join()) return false;
    G.req[s] = nl;
    for (const r of nl) if (!old.some(o => reqKey(o) === reqKey(r))) {
      L(G, io, l => (l === 'ja' ? `プレイヤー${s} の頼み：「` : `Player ${s} asks: "`) + reqText(G, r, l) + (l === 'ja' ? '」（約束ではありません）' : '" (not binding)'), 'req x');
      const g = r.gid != null ? grp(G, r.gid) : null, f = r.k === 'deploy' ? r.f : g ? (r.k === 'attack' ? opp(g.fac) : g.fac) : null;
      if (f === 'G' || f === 'R') note(G, { s, k: 'req', f });
    }
    return true;
  }
  // 行動が他の人の頼みに合えば、公開で記録して頼みを消す / an action that answers someone's request
  function reqAnswered(G, io, seat, a) {
    G.req = G.req || {};
    for (const x of G.seats) {
      if (x === seat || !(G.req[x] || []).length) continue;
      const hit = G.req[x].filter(r => (r.k === 'reinforce' || r.k === 'protect') ? a.type === 'reinforce' && a.gid === r.gid
        : r.k === 'attack' ? ['attack', 'air', 'demolish', 'cut', 'tv', 'assassin'].includes(a.type) && a.tgt === r.gid
        : a.type === 'deploy' && a.fac === r.f);
      for (const r of hit) {
        L(G, io, l => l === 'ja' ? `（プレイヤー${seat} はプレイヤー${x} の頼み「${reqText(G, r, 'ja')}」に応えました）` : `(Player ${seat} answered Player ${x}'s request "${reqText(G, r, 'en')}")`, 'req x');
        note(G, { s: seat, k: 'help', ts: x });
      }
      if (hit.length) G.req[x] = G.req[x].filter(r => !hit.includes(r));
    }
    for (const x of G.seats) if (G.req[x]) G.req[x] = G.req[x].filter(r => reqOk(G, x, r)); // なくなったグループへの頼みは消す / drop stale requests
  }
  function setBubble(G, s, list) {
    const w = [...new Set((list || []).filter(k => WANTK[k]))].slice(0, 2);
    G.bub = G.bub || {}; G.bub[s] = w;
    return w;
  }
  function tradeCardsErr(G, s, cards) {
    const cs = cards || [];
    if (!Array.isArray(cs) || !cs.length) return E('手札から出すカードを1枚以上選んでください。', 'Choose at least one card from your hand.');
    const ids = cs.map(x => x && x.cid);
    if (new Set(ids).size !== ids.length || ids.some(c => !inHand(G, s, c))) return E('出せるのは自分の手札のカードだけです（同じカードは1回）。', 'Only cards from your own hand, each once.');
    return null;
  }
  // 手札の上限：多すぎる人が受け取ったカードを返して、2人とも上限以内で終われるか（枚数だけで計算）
  // hand capacity: can both end within capacity after the over-full side returns received cards?
  function tradeSettle(G, a, na, b, nb) {
    const hA = P(G, a).hand.length, hB = P(G, b).hand.length, cA = cap(G, a), cB = cap(G, b);
    let ra = 0, rb = 0, endA = 0, endB = 0; // ra: a のカードを b が返す枚数 / a's cards returned by b
    for (let i = 0; i < 20; i++) {
      endA = hA - na + ra + (nb - rb); endB = hB - nb + rb + (na - ra);
      if (endB > cB && ra < na) { ra += Math.min(endB - cB, na - ra); continue; }
      if (endA > cA && rb < nb) { rb += Math.min(endA - cA, nb - rb); continue; }
      break;
    }
    return { ok: endA <= cA && endB <= cB, ra, rb, endA, endB };
  }
  // 見えるカードだけ / mask face-down cards
  const maskCards = cs => cs.map(x => ({ cid: x.up ? x.cid : null, up: !!x.up }));
  const cardsText = (cs, l) => {
    const up = cs.filter(x => x.up).map(x => cname(x.cid, l)), dn = cs.length - up.length;
    const parts = up.slice();
    if (dn) parts.push(l === 'ja' ? `裏向き${dn}枚` : `${dn} face-down`);
    return parts.join(l === 'ja' ? '・' : ', ');
  };
  const wantText = (w, l) => (w.length ? w.map(k => wname(k, l)).join(l === 'ja' ? '・' : ', ') : (l === 'ja' ? '（言わない）' : '(not stated)'));
  async function runTrade(G, io, s, a) {
    const T = { from: s, to: a.to == null ? null : a.to, cards: a.cards.map(x => ({ cid: x.cid, up: !!x.up })), want: (a.want || []).slice(), answers: [] };
    G.trade = T; G.turn.trade = { result: 'none', with: null };
    for (const x of T.cards) if (x.up) note(G, { k: 'give', s, ck: K(x.cid) });
    for (const w of T.want) note(G, { k: 'ask', s, w });
    L(G, io, l => l === 'ja'
      ? `プレイヤー${s}：トレードを申し出ます${T.to != null ? `（プレイヤー${T.to}に向けて）` : ''}。出すカード：${cardsText(T.cards, 'ja')}。見返りに欲しいもの：${wantText(T.want, 'ja')}`
      : `Player ${s} offers a trade${T.to != null ? ` (aimed at Player ${T.to})` : ''}. Cards: ${cardsText(T.cards, 'en')}. Wants in return: ${wantText(T.want, 'en')}`, 'trade');
    for (const x of T.cards) if (!x.up) { /* 裏向きのカードは本人だけが知っている / only the offerer knows face-down cards */ }
    const i0 = G.order.indexOf(s), passes = [];
    for (let k = 1; k < G.n; k++) {
      const x = G.order[(i0 + k) % G.n];
      const ctx = { from: s, to: T.to, offer: maskCards(T.cards), n: T.cards.length, want: T.want.slice(), answers: T.answers.map(q => ({ seat: q.seat, cards: maskCards(q.cards) })) };
      let ans = await ask(G, io, x, 'tradeAnswer', ctx);
      let bad = null;
      if (ans && ans.cards && ans.cards.length) {
        bad = tradeCardsErr(G, x, ans.cards);
        if (!bad && !tradeSettle(G, s, T.cards.length, x, ans.cards.length).ok) bad = E('その枚数では手札の上限を超えます。', 'That would exceed a hand capacity.');
      } else ans = null;
      if (ans && !bad) {
        const q = { seat: x, cards: ans.cards.map(y => ({ cid: y.cid, up: !!y.up })) };
        T.answers.push(q);
        for (const y of q.cards) if (y.up) note(G, { k: 'give', s: x, ck: K(y.cid) });
        L(G, io, l => l === 'ja' ? `プレイヤー${x}の見返り：${cardsText(q.cards, 'ja')}` : `Player ${x} answers: ${cardsText(q.cards, 'en')}`, 'trade');
      } else {
        if (bad) L(G, io, l => (l === 'ja' ? `プレイヤー${x}の見返りは無効です：` : `Player ${x}'s answer is invalid: `) + bad[l], 'trade');
        passes.push(x);
      }
    }
    if (passes.length) L(G, io, l => l === 'ja' ? `見返りを出さなかった：${passes.map(x => 'プレイヤー' + x).join('・')}` : `No answer from: ${passes.map(x => 'Player ' + x).join(', ')}`, 'trade');
    if (!T.answers.length) {
      L(G, io, l => l === 'ja' ? 'トレードは成立しませんでした（見返りなし）。' : 'No trade (no answers).', 'trade');
      G.turn.trade.result = 'noanswer';
      G.trade = null; return;
    }
    const pick = await ask(G, io, s, 'tradeChoose', { answers: T.answers.map(q => ({ seat: q.seat, cards: maskCards(q.cards) })), offer: T.cards.map(x => ({ cid: x.cid, up: x.up })), want: T.want.slice() });
    const q = Number.isInteger(pick) && pick >= 0 && pick < T.answers.length ? T.answers[pick] : null;
    // 受け入れられるのは1つだけ / only one answer may be accepted
    if (!q || !T.cards.every(x => inHand(G, s, x.cid)) || !q.cards.every(y => inHand(G, q.seat, y.cid)) || !tradeSettle(G, s, T.cards.length, q.seat, q.cards.length).ok) {
      L(G, io, l => l === 'ja' ? `プレイヤー${s}はすべての見返りを断りました。` : `Player ${s} refuses all answers.`, 'trade');
      G.turn.trade.result = 'refused';
      G.trade = null; return;
    }
    await doTrade(G, io, s, T.cards, q.seat, q.cards);
    G.turn.trade = { result: 'done', with: q.seat };
    G.trade = null;
    if (io.ai && io.ai.refresh) for (const x of [s, q.seat]) if (P(G, x).ai) io.ai.refresh(G, x, api, io);
  }
  async function doTrade(G, io, a, ca, b, cb) {
    for (const x of ca) { takeFromHand(G, a, x.cid); P(G, b).hand.push(x.cid); }
    for (const y of cb) { takeFromHand(G, b, y.cid); P(G, a).hand.push(y.cid); }
    L(G, io, l => l === 'ja' ? `トレード成立：プレイヤー${a}→プレイヤー${b}：${cardsText(ca, 'ja')}／プレイヤー${b}→プレイヤー${a}：${cardsText(cb, 'ja')}` : `Trade done: Player ${a} → Player ${b}: ${cardsText(ca, 'en')} / Player ${b} → Player ${a}: ${cardsText(cb, 'en')}`, 'trade');
    // 裏向きで受け取ったカードは受け取った人だけに見せる / face-down cards are shown only to the receiver
    const dnA = ca.filter(x => !x.up), dnB = cb.filter(y => !y.up);
    if (dnA.length) L(G, io, l => (l === 'ja' ? `裏向きで受け取ったカード（プレイヤー${a}から）：` : `Face-down cards received from Player ${a}: `) + dnA.map(x => cname(x.cid, l)).join(l === 'ja' ? '・' : ', '), 'priv', b);
    if (dnB.length) L(G, io, l => (l === 'ja' ? `裏向きで受け取ったカード（プレイヤー${b}から）：` : `Face-down cards received from Player ${b}: `) + dnB.map(y => cname(y.cid, l)).join(l === 'ja' ? '・' : ', '), 'priv', a);
    // 上限を超えた人は、受け取ったカードから返すものを選ぶ / over capacity: the receiver returns cards of its choice
    const got = { [a]: cb.slice(), [b]: ca.slice() };
    for (let i = 0; i < 6; i++) {
      let moved = false;
      for (const [x, y] of [[b, a], [a, b]]) {
        const over = P(G, x).hand.length - cap(G, x);
        const mine = got[x].filter(c => inHand(G, x, c.cid));
        if (over <= 0 || !mine.length) continue;
        const n = Math.min(over, mine.length);
        let ch = await ask(G, io, x, 'tradeReturn', { from: y, n, cards: mine.map(c => c.cid) });
        ch = Array.isArray(ch) ? [...new Set(ch)].filter(c => mine.some(m => m.cid === c)) : [];
        for (const c of mine.map(m => m.cid)) { if (ch.length >= n) break; if (!ch.includes(c)) ch.push(c); }
        ch = ch.slice(0, n);
        const back = mine.filter(m => ch.includes(m.cid));
        for (const m of back) { takeFromHand(G, x, m.cid); P(G, y).hand.push(m.cid); got[y].push(m); }
        got[x] = got[x].filter(m => !ch.includes(m.cid));
        L(G, io, l => l === 'ja' ? `手札の上限のため、プレイヤー${x}はプレイヤー${y}に返しました：${cardsText(back, 'ja')}` : `Hand capacity: Player ${x} returns to Player ${y}: ${cardsText(back, 'en')}`, 'trade');
        moved = true;
      }
      if (!moved) break;
    }
  }

  // ---------- 公開の行動の記録（AI が忠誠を推し量るため。見えることだけ）/ public action record (for loyalty estimates) ----------
  function note(G, ev) { (G.pev = G.pev || []).push(Object.assign({ t: G.turnNo }, ev)); }
  function noteAct(G, s, a) {
    const g = a.gid != null ? grp(G, a.gid) : null, tg = a.tgt != null && a.tgt !== 'UN' ? grp(G, a.tgt) : null;
    const fx = key => { const c = ownsFn(G, s, key); return c ? c.fac : null; };
    const sumv = (cs, f) => (cs || []).filter(c => K(c) !== 'complex').reduce((x, c) => x + pval(c, f), 0);
    let ev = null;
    switch (a.type) {
      case 'attack': if (g) ev = { k: 'att', f: g.fac }; break;
      case 'armor': ev = { k: 'att', f: 'G' }; break;
      case 'cut': if (g) ev = { k: 'cut', f: g.fac }; break;
      case 'air': ev = { k: 'fn', f: fx('airfield') }; break;
      case 'tv': ev = { k: 'fn', f: fx('tv') }; break;
      case 'police': ev = { k: 'fn', f: fx('policia') }; break;
      case 'palace': ev = { k: 'fn', f: fx('palace') }; break;
      case 'assassin': if (tg) ev = { k: 'fn', f: opp(tg.fac) }; break;
      case 'demolish': ev = { k: 'demolish', f: 'R' }; break;
      case 'destroy': ev = { k: 'destroy', f: 'R' }; break;
      case 'relief': ev = { k: 'fn', f: 'R' }; break;
      case 'aa': ev = { k: 'fn', f: 'G' }; break;
      case 'recon': ev = { k: 'fn', f: 'G' }; break;
      case 'deploy': ev = { k: 'dep', f: a.fac, v: sumv(a.cards, a.fac) }; break;
      case 'reinforce': if (g) ev = { k: 'dep', f: g.fac, v: sumv(a.cards, g.fac) }; break;
    }
    if (ev && (ev.f === 'G' || ev.f === 'R')) note(G, Object.assign({ s }, ev, tg ? { ts: tg.seat } : {}));
  }

  // ---------- 人のカード・グループの変化（AI の行動のあと）/ changes to the human's cards and groups after an AI action ----------
  // 見えることだけ：場のグループと、手札の枚数（手札の中身は本人のものなので見せてよい）/ public groups + the human's own hand
  function humanSnap(G) {
    const h = G.human, gs = {};
    for (const g of G.groups) if (g.seat === h) gs[g.id] = { id: g.id, seat: g.seat, fac: g.fac, cards: cardsOf(g), cx: g.cx, dmg: g.dmg, iso: g.iso ? g.iso.lvl : 0 };
    return { gs, hand: P(G, h).hand.slice() };
  }
  async function humanChanged(G, io, pre, line) {
    const h = G.human, now = humanSnap(G);
    const changed = [];
    for (const id of new Set([...Object.keys(pre.gs), ...Object.keys(now.gs)])) {
      const a = pre.gs[id], b = now.gs[id];
      if (JSON.stringify(a || null) !== JSON.stringify(b || null)) changed.push(+id);
    }
    // 人のものでなくなったグループ（占拠・裏切りの持ち主はそのまま）/ groups that left the human
    const handOut = pre.hand.filter(c => !now.hand.includes(c) && !G.discard.includes(c)), handIn = now.hand.filter(c => !pre.hand.includes(c));
    if (!changed.length && !handOut.length) return;
    const after = {}; for (const id of changed) { const g = grp(G, id); after[id] = g ? { id, seat: g.seat, fac: g.fac, cards: cardsOf(g), cx: g.cx, dmg: g.dmg, iso: g.iso ? g.iso.lvl : 0 } : null; }
    await io.change({ line, before: changed.map(id => pre.gs[id] || null).filter(Boolean), after, changed, handOut, handIn });
  }
  // ---------- 手番のまとめの1行 / one short summary line per action ----------
  const CIRC = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨'];
  function snapState(G, s) {
    const gs = {};
    for (const g of G.groups) gs[g.id] = { cards: cardsOf(g), seat: g.seat, fac: g.fac, dmg: g.dmg, cx: g.cx };
    return { act: actionsLeft(G), gs, sc: Object.fromEntries(G.seats.map(x => [x, P(G, x).score])), amb: P(G, s).amb };
  }
  // 行動の言い方（まとめの行と、行う前の知らせで使う）/ wording of an action
  function verbOf(G, s, a, l) {
    const T0 = G.turn || {};
    const g = id => `G${id}`;
    const nm = (cs, l, f) => cs.map(c => cname(c, l, f)).join(l === 'ja' ? '・' : ', ');
    return (() => {
      const j = l === 'ja';
      switch (a.type) {
        case 'withdraw': return j ? `${g(a.gid)} から${a.cards.length}枚を手札に戻す` : `withdraw ${a.cards.length} card(s) from ${g(a.gid)}`;
        case 'attack': return a.tgt === 'UN' ? (j ? `${g(a.gid)} で国連の介入を攻撃` : `${g(a.gid)} attacks the U.N.`) : (j ? `${g(a.gid)} で ${g(a.tgt)} を攻撃` : `${g(a.gid)} attacks ${g(a.tgt)}`);
        case 'armor': return j ? `機甲部隊 ${g(a.gid)} で ${g(a.tgt)} を攻撃` : `Armor ${g(a.gid)} attacks ${g(a.tgt)}`;
        case 'cut': return j ? `${g(a.gid)} で ${g(a.tgt)} の補給を断つ` : `${g(a.gid)} cuts the supply of ${g(a.tgt)}`;
        case 'air': return j ? `飛行場から ${g(a.tgt)} を空爆` : `air strike on ${g(a.tgt)}`;
        case 'police': return j ? `警察署で ${g(a.tgt)} のリーダーを狙う` : `Policia targets the leader of ${g(a.tgt)}`;
        case 'assassin': return j ? `暗殺で ${g(a.tgt)} のリーダーを狙う` : `Assassin targets the leader of ${g(a.tgt)}`;
        case 'tv': return j ? 'テレビ局のプロパガンダ' : 'TV propaganda';
        case 'demolish': return j ? `武器庫で ${g(a.tgt)} を解体攻撃` : `Arms Cache demolition of ${g(a.tgt)}`;
        case 'destroy': return j ? `${g(a.gid)} の反政府軍コンプレックスを破壊` : `destroy the Rebel Complex ${g(a.gid)}`;
        case 'aa': return j ? 'エアアサルト' : 'Air Assault';
        case 'recon': return j ? `偵察哨戒でプレイヤー${a.target}の手札を調べる` : `Recon Patrol on Player ${a.target}`;
        case 'deploy': return j ? `${FN[a.fac].ja}のグループを配備（${nm(a.cards, 'ja', a.fac)}）` : `deploy a ${FN[a.fac].en} group (${nm(a.cards, 'en', a.fac)})`;
        case 'reinforce': { const gg = grp(G, a.gid), f = gg ? gg.fac : null; return j ? `${g(a.gid)} を強化（${nm(a.cards, 'ja', f)}）` : `reinforce ${g(a.gid)} (${nm(a.cards, 'en', f)})`; }
        case 'un': return j ? `国連の介入でプレイヤー${a.prot}を守る` : `U.N. Intervention protects Player ${a.prot}`;
        case 'palace': return j ? `大統領官邸で ${g(a.gid)} にリーダーを入れる` : `Palace places a leader in ${g(a.gid)}`;
        case 'relief': return j ? `武器庫で ${g(a.gid)} の孤立を救う` : `Arms Cache relieves ${g(a.gid)}`;
        case 'trade': { const r = T0.trade || {}; return (j ? 'トレードを申し出る' : 'offer a trade') + (r.result === 'done' ? (j ? ` → プレイヤー${r.with}と成立` : ` → done with Player ${r.with}`) : r.result === 'refused' ? (j ? ' → すべて断った' : ' → all answers refused') : (j ? ' → 見返りなし' : ' → no answers')); }
        case 'discard': return j ? `${a.cards.length}枚を捨てる` : `discard ${a.cards.length} card(s)`;
        case 'repair': return j ? `${g(a.gid)} を修復` : `repair ${g(a.gid)}`;
        case 'barracks': return j ? '兵舎で捨札から取る' : 'Barracks draw from the discard pile';
        case 'port': return j ? '港湾で捨札から取る' : 'Port draw from the discard pile';
        case 'draw': return (j ? `カードを引く（${T0.drawn || 0}枚）` : `draw (${T0.drawn || 0} card(s))`) + (T0.red != null ? (j ? ` → 赤いカード「${cname(T0.red, 'ja')}」` : ` → red card "${cname(T0.red, 'en')}"`) : '');
        case 'ambush': return j ? `待伏せマーカーを買う（${P(G, s).amb}）` : `buy an ambush marker (${P(G, s).amb})`;
      }
      return a.type;
    })();
  }
  function sumLine(G, io, s, a, pre) {
    const T0 = G.turn; if (!T0) return;
    const spent = pre.act - actionsLeft(G);
    const g = id => `G${id}`;
    const nm = (cs, l, f) => cs.map(c => cname(c, l, f)).join(l === 'ja' ? '・' : ', ');
    const verb = l => verbOf(G, s, a, l);
    // 結果：場から消えたカード・占拠・破損・得点（見えることだけ）/ result: removed cards, captures, damage, points (public only)
    const res = l => {
      const j = l === 'ja', out = [];
      const now = new Map(); for (const gg of G.groups) for (const c of cardsOf(gg)) now.set(c, gg);
      const rmT = [], rmA = [], back = [];
      for (const [id, o] of Object.entries(pre.gs)) for (const c of o.cards) if (!now.has(c)) {
        if (G.P[o.seat].hand.includes(c)) back.push(c);
        else if (o.seat === s) rmA.push([c, o.fac]); else rmT.push([c, o.fac]);
        void id;
      }
      const nmF = xs => xs.map(([c, f]) => cname(c, l, f)).join(j ? '・' : ', ');
      const fight = ['attack', 'armor', 'aa'].includes(a.type);
      if (fight) {
        if (back.length && !rmT.length && !rmA.length) out.push(j ? '相手が退却' : 'the defender retreats');
        else if (rmT.length) out.push((j ? '勝ち（除去：' : 'won (removed: ') + nmF(rmT) + (j ? '）' : ')'));
        else if (rmA.length) out.push((j ? '負け（除去：' : 'lost (removed: ') + nmF(rmA) + (j ? '）' : ')'));
      } else if (rmT.length || rmA.length) out.push((j ? '除去：' : 'removed: ') + nmF(rmT.concat(rmA)));
      for (const gg of G.groups) { const o = pre.gs[gg.id]; if (!o) continue;
        if (o.cx != null && gg.cx === o.cx && o.seat !== gg.seat) out.push(j ? `${cname(gg.cx, 'ja')}を占拠` : `captured ${cname(gg.cx, 'en')}`);
        else if (o.fac !== gg.fac) out.push(j ? `${g(gg.id)} が${FN[gg.fac].ja}に` : `${g(gg.id)} turns ${FN[gg.fac].en}`);
        if (gg.dmg > o.dmg) out.push(j ? `${g(gg.id)} に破損${gg.dmg - o.dmg}` : `${g(gg.id)} damaged ${gg.dmg - o.dmg}`); }
      for (const [id, o] of Object.entries(pre.gs)) if (o.cx != null && !G.groups.some(gg => gg.cx === o.cx)) out.push(j ? `${cname(o.cx, 'ja')}を破壊` : `${cname(o.cx, 'en')} destroyed`);
      for (const x of G.seats) { const d = P(G, x).score - pre.sc[x]; if (d > 0) out.push(j ? `プレイヤー${x} +${d}点` : `Player ${x} +${d}`); }
      if (!out.length && (fight || ['air', 'police', 'assassin', 'tv', 'demolish'].includes(a.type))) out.push(j ? '効果なし' : 'no effect');
      return out.length ? ' → ' + out.join(j ? '、' : '; ') : '';
    };
    let mark = '・';
    if (spent > 0) { T0.sumN = (T0.sumN || 0) + spent; mark = spent === 1 ? CIRC[T0.sumN - 1] || `(${T0.sumN})` : CIRC.slice(T0.sumN - spent, T0.sumN).join(''); }
    const txt = { ja: `${mark} ${verb('ja')}${res('ja')}`, en: `${mark} ${verb('en')}${res('en')}` };
    if (a.type === 'draw') T0.red = null;
    L(G, io, l => txt[l], 'sum');
  }
  // E 捨札 / discard: {cards}
  ACT.discard = {
    ph: 'E',
    check(G, s, a) {
      const cs = a.cards || [];
      if (!cs.length || cs.length > 4 || new Set(cs).size !== cs.length || cs.some(c => !inHand(G, s, c))) return E('手札から1〜4枚を選んでください。', 'Choose 1–4 cards from your hand.');
      if (!canSpend(G, null)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      spend(G, null);
      a.cards.forEach(c => { takeFromHand(G, s, c); toDiscard(G, c); });
      const top = a.cards[a.cards.length - 1];
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：${a.cards.length}枚を捨てました（見えるのは一番上の ${cname(top, 'ja')}）。` : `Player ${s} discards ${a.cards.length} card(s) (top shows ${cname(top, 'en')}).`);
    },
  };
  // E 修復 / repair: {gid}
  ACT.repair = {
    ph: 'E',
    check(G, s, a) {
      const g = grp(G, a.gid);
      if (!g || g.seat !== s || g.cx == null || !g.dmg) return E('自分の破損したコンプレックスを選んでください。', 'Choose your damaged Complex.');
      if (G.turn.repair) return E('修復は1手番に1回です。', 'One repair per turn.');
      if (!canSpend(G, g.fac)) return noAct;
      return null;
    },
    async run(G, io, s, a) {
      const g = grp(G, a.gid); spend(G, g.fac); G.turn.repair = true;
      const r = await die(G, io, s, bi('修復のサイ', 'Repair die'), hum(G, s)), fix = Math.floor(r / 2);
      g.dmg = Math.max(0, g.dmg - fix);
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：${cname(g.cx, 'ja')} を修復。サイ${r} → ${fix} 直す（残り破損 ${g.dmg}）。` : `Player ${s}: repairs ${cname(g.cx, 'en')}. Die ${r} → repairs ${fix} (damage left ${g.dmg}).`);
    },
  };
  // F 兵舎 / Barracks
  ACT.barracks = {
    ph: 'F',
    check(G, s) {
      if (!ownsFn(G, s, 'barracks')) return E('使える兵舎を持っていません。', 'You do not control working Barracks.');
      if (G.turn.barracks) return E('兵舎は1手番に1回です。', 'Barracks once per turn.');
      if (G.sudden == null && false) return null;
      return null;
    },
    async run(G, io, s) {
      const b = ownsFn(G, s, 'barracks'); G.turn.barracks = true;
      for (let i = G.discard.length - 1; i >= 0; i--) {
        const c = G.discard[i], k = K(c);
        if (k === 'unit' || k === 'leader' || (k === 'recon' && b.fac === 'G')) {
          G.discard.splice(i, 1); P(G, s).hand.push(c);
          if (k !== 'recon') G.forced[c] = b.fac;
          L(G, io, l => l === 'ja' ? `プレイヤー${s}：兵舎で捨札から1枚取りました${k === 'recon' ? '' : `（${FN[b.fac].ja}で配備しなければならない）`}。` : `Player ${s}: Barracks takes a card from the discard pile${k === 'recon' ? '' : ` (must deploy as ${FN[b.fac].en})`}.`);
          L(G, io, l => (l === 'ja' ? '兵舎で取ったカード：' : 'Barracks card: ') + cname(c, l), 'priv', s);
          return;
        }
      }
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：兵舎 — 捨札に取れるカードはありませんでした。` : `Player ${s}: Barracks — nothing to take.`);
    },
  };
  // F 港湾 / Port
  ACT.port = {
    ph: 'F',
    check(G, s) {
      const p = ownsFn(G, s, 'port');
      if (!p) return E('使える港湾を持っていません。', 'You do not control a working Port.');
      if (!canSpend(G, p.fac)) return noAct;
      return null;
    },
    async run(G, io, s) {
      const p = ownsFn(G, s, 'port'); spend(G, p.fac);
      const ok = p.fac === 'R' ? ['arms'] : ['armor', 'aa'];
      for (let i = G.discard.length - 1; i >= 0; i--) {
        const c = G.discard[i];
        if (ok.includes(K(c))) {
          G.discard.splice(i, 1); P(G, s).hand.push(c);
          L(G, io, l => l === 'ja' ? `プレイヤー${s}：港湾で捨札から1枚取りました。` : `Player ${s}: Port takes a card from the discard pile.`);
          L(G, io, l => (l === 'ja' ? '港湾で取ったカード：' : 'Port card: ') + cname(c, l), 'priv', s);
          return;
        }
      }
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：港湾 — 捨札に取れるカードはありませんでした。` : `Player ${s}: Port — nothing found.`);
    },
  };
  // F ドロー / draw
  ACT.draw = {
    ph: 'F',
    check(G, s) {
      if (P(G, s).hand.length >= cap(G, s)) return E('手札はもう上限です。', 'Your hand is already full.');
      if (!G.deck.length) return E('山札がありません（サドンデス中は引けません）。', 'No deck (no draws during sudden death).');
      if (!canSpend(G, null)) return noAct;
      return null;
    },
    async run(G, io, s) {
      spend(G, null);
      let n = 0;
      while (P(G, s).hand.length < cap(G, s)) {
        if (!G.deck.length) { if (!deckOut(G, io)) break; }
        const c = G.deck.pop();
        if (c == null) break;
        if (!G.deck.length) deckOut(G, io);
        if (CARDS[c].red) {
          L(G, io, l => l === 'ja' ? `プレイヤー${s}：${n}枚引いた後、赤いカード「${cname(c, 'ja')}」を引きました。` : `Player ${s} drew ${n} card(s), then the red card "${cname(c, 'en')}".`, 'red');
          G.turn.red = c; G.turn.drawn = n;
          await playRed(G, io, s, c);
          G.turn.ended = true;
          return;
        }
        P(G, s).hand.push(c); n++;
        L(G, io, l => (l === 'ja' ? '引いたカード：' : 'Drew: ') + cname(c, l), 'priv', s);
      }
      G.turn.drawn = n;
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：${n}枚引きました（山札 残り${G.deck.length}）。` : `Player ${s} draws ${n} card(s) (deck: ${G.deck.length} left).`);
    },
  };
  // 山札が尽きた / the deck ran out. 戻り値：引き続き引けるか
  function deckOut(G, io) {
    if (G.deck.length) return true;
    if (G.n >= 5 && !G.opts.oneDeck && G.deckPass === 1) { // 選択：人数に関係なく1山で終わる
      G.deckPass = 2;
      G.deck = shuffle(G, G.discard.splice(0));
      L(G, io, l => l === 'ja' ? `1回目の山札がなくなりました。捨札をシャッフルして2回目の山札（${G.deck.length}枚）にします。` : `The first deck is used up. The discard pile is shuffled into the second deck (${G.deck.length} cards).`, 'turn x');
      return G.deck.length > 0;
    }
    if (!G.sudden) {
      G.sudden = { idx: 0, from: G.turnNo };
      L(G, io, l => l === 'ja' ? '山札がなくなりました。サドンデス開始（ラウンド終了マーカーは10）。' : 'The deck is empty. Sudden death begins (End of Round marker on 10).', 'turn x');
    }
    return false;
  }
  // 待伏せマーカーを買う / buy ambush marker
  ACT.ambush = {
    ph: '*',
    check(G, s) {
      const mx = G.opts.ambush4 ? 4 : 3;
      if (P(G, s).amb >= mx) return E(`待伏せマーカーは最大${mx}です。`, `The ambush marker maximum is ${mx}.`);
      if (!canSpend(G, null)) return noAct;
      return null;
    },
    async run(G, io, s) {
      spend(G, null); P(G, s).amb++;
      L(G, io, l => l === 'ja' ? `プレイヤー${s}：待伏せマーカーを買いました（${P(G, s).amb}）。` : `Player ${s} buys an ambush marker point (now ${P(G, s).amb}).`);
    },
  };
  // 次のフェイズへ / advance phase: {to}
  ACT.phase = {
    ph: '*',
    check(G, s, a) { if (phaseIdx(a.to) <= phaseIdx(G.turn.phase)) return E('前のフェイズには戻れません。', 'You cannot go back.'); return null; },
    async run(G, io, s, a) { G.turn.phase = a.to; },
  };

  // ---------- 赤いカード / red cards ----------
  async function playRed(G, io, s, c) {
    const k = K(c);
    if (k === 'complex') {
      const opts = groupsOf(G, s).filter(g => g.fac === 'G' && g.cx == null && !g.iso && !g.armor && g.u.length <= 1);
      let gid = opts.length ? await ask(G, io, s, 'complexPlace', { card: c, opts: opts.map(g => g.id) }) : null;
      const g = opts.find(x => x.id === gid);
      if (g) { g.cx = c; L(G, io, l => (l === 'ja' ? `${cname(c, 'ja')} を自分の政府軍グループに加えました → ` : `${cname(c, 'en')} joins a Government group → `) + gtext(G, g, l), 'red x'); }
      else { const ng = newGroup(G, s, 'G', [c]); L(G, io, l => (l === 'ja' ? `${cname(c, 'ja')} を単独で配備（政府軍の支配） ` : `${cname(c, 'en')} is deployed alone (Government control) `) + gtext(G, ng, l), 'red x'); }
      return;
    }
    if (k === 'weather') {
      G.weather = { card: c, seat: s, turnNo: G.turnNo };
      L(G, io, l => l === 'ja' ? `悪天候のカードはプレイヤー${s}の前に置かれます。エアアサルトと空爆はできません。` : `Bad Weather is placed before Player ${s}. No Air Assault or air strikes.`, 'red x');
      return;
    }
    if (k === 'revo') {
      const elig = G.seats.filter(x => !palaceImmune(G, x));
      const gopts = G.groups.filter(g => g.fac === 'G' && !g.armor && !palaceImmune(G, g.seat)).map(g => g.id);
      let ch = await ask(G, io, s, 'revolution', { elig, gopts }) || {};
      if (ch.swap && ch.swap.length === 2 && ch.swap[0] !== ch.swap[1] && ch.swap.every(x => elig.includes(x))) {
        const [a1, b1] = ch.swap, t = P(G, a1).loy;
        P(G, a1).loy = P(G, b1).loy; P(G, b1).loy = t;
        // 公開の記録も入れ替える（忠誠マーカーと一緒に、それまでの行動の傾向も移る）/ swap the public record with the markers
        for (const ev of (G.pev || [])) { if (ev.s === a1) ev.s = b1; else if (ev.s === b1) ev.s = a1; }
        L(G, io, l => l === 'ja' ? `革命：プレイヤー${a1}とプレイヤー${b1}の忠誠マーカーを交換しました。` : `Revolution: Players ${a1} and ${b1} swap loyalty markers.`, 'red x');
        for (const x of [a1, b1]) L(G, io, l => l === 'ja' ? `あなたの新しい忠誠：${FN[P(G, x).loy].ja}` : `Your new loyalty: ${FN[P(G, x).loy].en}`, 'priv', x);
      } else L(G, io, l => l === 'ja' ? '革命：忠誠マーカーの交換はしませんでした。' : 'Revolution: no loyalty swap.', 'red x');
      let gid = gopts.includes(ch.gid) ? ch.gid : gopts[0];
      if (gid != null && gopts.length > 1) {
        // 一番強い政府軍グループを反政府軍に変えた→反政府寄り、一番弱い→政府寄り / strongest → Rebel lean, weakest → Government lean
        const w = id => { const g = grp(G, id); return g.u.reduce((x, u) => x + str(u, 'G'), 0) + (g.cx != null ? 5 : 0); };
        const ws = gopts.map(w), v = w(gid), hi = Math.max(...ws), lo = Math.min(...ws);
        if (hi !== lo) { if (v === hi) note(G, { k: 'revo', s, f: 'R' }); else if (v === lo) note(G, { k: 'revo', s, f: 'G' }); }
      }
      if (gid != null) {
        const g = grp(G, gid); changeFaction(G, io, g);
        L(G, io, l => (l === 'ja' ? '革命：政府軍グループを反政府軍に変えました → ' : 'Revolution: a Government group turns Rebel → ') + gtext(G, g, l), 'red x');
      }
      toDiscard(G, c);
      return;
    }
    if (k === 'traitor') {
      const tg = G.groups.filter(g => !palaceImmune(G, g.seat) && !g.armor && (g.ld != null || g.cx != null)).map(g => g.id);
      let gid = tg.length ? await ask(G, io, s, 'traitor', { opts: tg }) : null;
      if (!tg.includes(gid)) gid = tg[0];
      if (gid != null) {
        const g = grp(G, gid), r = await die(G, io, s, bi('裏切りのサイ', 'Traitors die'), hum(G, s, grp(G, gid).seat)), m = g.ld != null ? lmod(g.ld, g.fac) : 0, v = r + m;
        note(G, { k: 'traitor', s, f: opp(g.fac) });
        L(G, io, l => l === 'ja' ? `裏切り → ${gtext(G, g, 'ja')}。サイ${r}${g.ld != null ? sign(m) : ''}＝${v}` : `Traitors → ${gtext(G, g, 'en')}. Die ${r}${g.ld != null ? sign(m) : ''} = ${v}`, 'red x');
        if (v > 5) { changeFaction(G, io, g); L(G, io, l => (l === 'ja' ? 'グループ全体の派閥が変わりました → ' : 'The whole group changes faction → ') + gtext(G, g, l), 'red x'); }
        else if (g.ld != null) { const ld = g.ld; g.ld = null; toDiscard(G, ld); L(G, io, l => (l === 'ja' ? 'リーダーは裏切り者として射殺されました（得点なし）：' : 'The leader is shot as a traitor (no points): ') + cname(ld, l, g.fac), 'red x'); cleanup(G, io); }
        else L(G, io, l => l === 'ja' ? '何も起きませんでした。' : 'Nothing happens.', 'red x');
      } else L(G, io, l => l === 'ja' ? '裏切りの対象がありません。' : 'No target for Traitors.', 'red');
      toDiscard(G, c);
    }
  }

  // ---------- 行動の入口 / action entry point ----------
  function check(G, seat, a) {
    const h = a && ACT[a.type];
    if (!h) return E('知らない行動です。', 'Unknown action.');
    const e = baseCheck(G, seat, h.ph); if (e) return e;
    return h.check(G, seat, a);
  }
  async function act(G, seat, a, io) {
    const e = check(G, seat, a);
    if (e) return e;
    const h = ACT[a.type];
    if (h.ph !== '*') G.turn.phase = h.ph;
    const pre = a.type === 'phase' ? null : snapState(G, seat);
    if (pre) noteAct(G, seat, a);
    const preH = pre && a.type !== 'trade' && G.human != null && seat !== G.human && io && io.change ? humanSnap(G) : null;
    const bw0 = BWN;
    // 行う前に、何をどこへするかを矢印つきで知らせて待つ（ユーザーの指示 2026-12-17）/ announce the action with its arrow first
    if (pre && io && io.preAct && G.human != null && !['trade', 'discard'].includes(a.type)) await io.preAct(G, seat, a, { ja: verbOf(G, seat, a, 'ja'), en: verbOf(G, seat, a, 'en') });
    await h.run(G, io, seat, a);
    for (const g of G.groups) sortG(g);
    if (pre) sumLine(G, io, seat, a, pre);
    if (pre) reqAnswered(G, io, seat, a);
    if (preH && BWN === bw0) await humanChanged(G, io, preH, G.log.filter(e => hasCls(e, 'sum')).pop());
    return null;
  }

  // ---------- 手番の流れ / turn flow ----------
  async function playTurn(G, io) {
    const s = G.order[G.cur];
    G.turnNo++; G.blk = (G.blk || 0) + 1;
    G.turn = newTurn(G, s);
    for (const g of G.groups) { g.att = false; sortG(g); }
    L(G, io, l => l === 'ja' ? `── 第${G.turnNo}手番：${pn(G, s, 'ja')}（アクション ${actionsLeft(G)}）──` : `── Turn ${G.turnNo}: ${pn(G, s, 'en')} (${actionsLeft(G)} actions) ──`, 'turn hd', null,
      { h: bi(`第${G.turnNo}手番：${pn(G, s, 'ja')}の手番`, `Turn ${G.turnNo}: ${pn(G, s, 'en')}`) });
    if (G.weather && G.weather.seat === s && G.weather.turnNo < G.turnNo) {
      const r = await die(G, io, s, bi('悪天候のサイ', 'Bad Weather die'), hum(G, s));
      if (r > 5) { toDiscard(G, G.weather.card); G.weather = null; L(G, io, l => l === 'ja' ? `悪天候：サイ${r} → 晴れました。` : `Bad Weather: die ${r} → it clears.`); }
      else L(G, io, l => l === 'ja' ? `悪天候：サイ${r} → まだ続きます。` : `Bad Weather: die ${r} → it continues.`);
    }
    if (P(G, s).ai) await io.ai.playTurn(G, s, api, io);
    else await io.humanTurn(G, s);
    await endTurn(G, io, s);
  }
  async function endTurn(G, io, s) {
    G.turn.done = true;
    // 手札の上限 / hand capacity: 他のプレイヤーが無作為に選んで捨てる
    const p = P(G, s), c = cap(G, s);
    if (p.hand.length > c) {
      const k = p.hand.length - c;
      shuffle(G, p.hand);
      const out = p.hand.splice(0, k);
      out.forEach(x => toDiscard(G, x));
      L(G, io, l => l === 'ja' ? `手札が上限（${c}）を超えたので、無作為に${k}枚を捨てました（一番上：${cname(out[out.length - 1], 'ja')}）。` : `Hand over capacity (${c}): ${k} random card(s) discarded (top: ${cname(out[out.length - 1], 'en')}).`);
    }
    // 孤立マーカーを増やす・降伏 / isolation and surrender
    const preS = G.human === s && io && io.change ? humanSnap(G) : null;
    for (const g of groupsOf(G, s).slice()) {
      if (!g.iso) continue;
      g.iso.lvl++;
      const hi = Math.max(g.cx != null ? CARDS[g.cx].df : 0, ...g.u.map(u => str(u, g.fac)), 0);
      L(G, io, l => l === 'ja' ? `G${g.id} の孤立修正が −${g.iso.lvl} になりました。` : `G${g.id} isolation modifier is now −${g.iso.lvl}.`);
      if (g.iso.lvl >= hi) {
        const cut = grp(G, g.iso.by), bySeat = g.iso.bySeat, byFac = cut ? cut.fac : opp(g.fac);
        const rm = [g.ld, ...g.u].filter(x => x != null);
        const pts = rm.reduce((a, x) => a + pval(x, g.fac), 0);
        L(G, io, l => (l === 'ja' ? `G${g.id} は降伏しました。除去：` : `G${g.id} surrenders. Removed: `) + (rm.length ? rm.map(x => cname(x, l, g.fac)).join(l === 'ja' ? '・' : ', ') : '—'), 'loss x');
        rm.forEach(x => toDiscard(G, x)); g.ld = null; g.u = [];
        award(G, bySeat, byFac, pts);
        if (pts) L(G, io, l => l === 'ja' ? `プレイヤー${bySeat}（${FN[byFac].ja}）が ${pts} 点。` : `Player ${bySeat} (${FN[byFac].en}) scores ${pts}.`, 'pts');
        endIso(G, io, g, true);
        if (g.cx != null) { g.seat = bySeat; g.fac = byFac; g.slot = -1; g.slot = nextSlot(G, bySeat); L(G, io, l => l === 'ja' ? `${cname(g.cx, 'ja')} はプレイヤー${bySeat}の支配になりました。` : `${cname(g.cx, 'en')} passes to Player ${bySeat}.`, 'pts'); }
        cleanup(G, io);
      }
    }
    if (preS) await humanChanged(G, io, preS, null);
    G.lastTurnSeat = s;
    if (P(G, s).ai && io.ai && io.ai.refresh) io.ai.refresh(G, s, api, io);
    // サドンデス / sudden death roll
    if (G.sudden) {
      const th = SD[G.sudden.idx], r = await die(G, io, s, bi(`サドンデスのサイ（${SD[G.sudden.idx]}以上で終了）`, `Sudden death die (ends on ${SD[G.sudden.idx]}+)`), hum(G, s));
      if (r >= th) {
        L(G, io, l => l === 'ja' ? `サドンデス：サイ${r}（${th}以上で終了）→ ラウンド終了！` : `Sudden death: die ${r} (needs ${th}+) → the round ends!`, 'turn x');
        G.stage = 'roundEnd';
      } else {
        G.sudden.idx = Math.min(G.sudden.idx + 1, SD.length - 1);
        L(G, io, l => l === 'ja' ? `サドンデス：サイ${r}（${th}以上で終了）→ 続行。マーカーは${SD[G.sudden.idx]}へ。` : `Sudden death: die ${r} (needs ${th}+) → play on. Marker moves to ${SD[G.sudden.idx]}.`, 'turn');
      }
    }
    G.turn = null;
    if (G.stage === 'turn') G.cur = (G.cur + 1) % G.n;
  }
  // ラウンドの得点 / round scoring
  function scoreRound(G, io) {
    G.blk = (G.blk || 0) + 1;
    const cxPts = {}; // ラウンドの終わりにコンプレックスで入った点（表で内訳を出すため）/ complex points at round end, per seat
    for (const g of G.groups) if (g.cx != null) {
      const v = Math.max(0, CARDS[g.cx].vp - isoLvl(g) - g.dmg);
      award(G, g.seat, g.fac, v);
      if (v > 0) cxPts[g.seat] = (cxPts[g.seat] || 0) + v;
      if (v) L(G, io, l => l === 'ja' ? `${cname(g.cx, 'ja')}：プレイヤー${g.seat}（${FN[g.fac].ja}）に ${v} 点。` : `${cname(g.cx, 'en')}: Player ${g.seat} (${FN[g.fac].en}) gets ${v}.`, 'pts');
    }
    const win = G.fs.G >= G.fs.R ? 'G' : 'R', gap = Math.abs(G.fs.G - G.fs.R);
    const rows = [];
    for (const s of G.seats) {
      const p = P(G, s);
      let full;
      if (p.loy === 'M') full = gap < 25; else full = p.loy === win;
      const got = full ? p.score : Math.floor(p.score / 2);
      p.total += got;
      rows.push({ seat: s, loy: p.loy, score: p.score, cx: cxPts[s] || 0, got, total: p.total, full });
    }
    L(G, io, l => l === 'ja' ? `第${G.round}ラウンド終了。政府軍 ${G.fs.G} 点・反政府軍 ${G.fs.R} 点 → ${FN[win].ja}の勝ち。` : `Round ${G.round} over. Government ${G.fs.G}, Rebels ${G.fs.R} → ${FN[win].en} win.`, 'turn hd');
    for (const r of rows) L(G, io, l => l === 'ja' ? `プレイヤー${r.seat}（忠誠：${FN[r.loy].ja}）個人点 ${r.score} → 陣営の勝ち負けで${r.score > 0 && r.got !== r.score ? '半分' : 'そのまま'} → 最終得点 ${r.got}` : `Player ${r.seat} (loyalty: ${FN[r.loy].en}) personal ${r.score} → ${r.got} (total ${r.total})`, 'pts');
    G.lastRound = { round: G.round, of: G.opts.rounds || 1, fs: Object.assign({}, G.fs), win, gap, rows };
    (G.rounds = G.rounds || []).push(G.lastRound);
  }
  function finish(G, io) {
    const mx = Math.max(...G.seats.map(s => P(G, s).total));
    let tied = G.seats.filter(s => P(G, s).total === mx);
    // 同点なら、最も直近で手番を迎えたプレイヤー / tie: the one whose turn came most recently
    if (tied.length > 1 && G.lastTurnSeat != null) {
      const li = G.order.indexOf(G.lastTurnSeat);
      const recency = s => (li - G.order.indexOf(s) + G.n) % G.n;
      tied.sort((a, b) => recency(a) - recency(b));
    }
    G.over = true; G.stage = 'over';
    G.result = { winner: tied[0], totals: Object.fromEntries(G.seats.map(s => [s, P(G, s).total])) };
    L(G, io, l => l === 'ja' ? `ゲーム終了。勝者はプレイヤー${tied[0]}（${mx} 点）。` : `Game over. Winner: Player ${tied[0]} (${mx} points).`, 'turn x');
  }

  async function run(G, io) {
    let guard = 0;
    while (!G.over) {
      if (guard++ > 100000) throw new Error('too many steps');
      if (G.stage === 'setup') { setupRound(G, io); G.stage = 'initdeploy'; }
      else if (G.stage === 'initdeploy') {
        if (io.turnStart) await io.turnStart(G);
        if (G.over) break;
        await initialDeploy(G, io); G.stage = 'turn'; G.cur = 0;
      } else if (G.stage === 'turn') {
        if (io.turnStart) await io.turnStart(G);
        if (G.over) break;
        await playTurn(G, io);
        if (G.turnNo > 2000) G.stage = 'roundEnd';
      } else if (G.stage === 'roundEnd') {
        scoreRound(G, io);
        if (G.round >= G.opts.rounds) finish(G, io); else G.stage = 'setup';
        if (io.roundEnd) await io.roundEnd(G);
      } else throw new Error('bad stage ' + G.stage);
    }
    return G;
  }

  // ---------- 正しい状態か（試験用）/ invariant check for tests ----------
  function audit(G) {
    const errs = [], seen = new Map();
    const note = (c, w) => { if (seen.has(c)) errs.push(`card ${c} in ${seen.get(c)} and ${w}`); seen.set(c, w); };
    G.deck.forEach(c => note(c, 'deck')); G.discard.forEach(c => note(c, 'discard')); G.aside.forEach(c => note(c, 'aside'));
    for (const s of G.seats) P(G, s).hand.forEach(c => note(c, 'hand' + s));
    for (const g of G.groups) {
      cardsOf(g).forEach(c => note(c, 'G' + g.id));
      const e = groupErr(g); if (e) errs.push(`G${g.id}: ${e.en}`);
      if (g.iso && !grp(G, g.iso.by) && g.iso) errs.push(`G${g.id} isolated by missing group`);
      if (g.iso) note(g.iso.card, 'iso' + g.id);
      if (g.cut != null) { const t = grp(G, g.cut); if (!t || !t.iso || t.iso.by !== g.id) errs.push(`G${g.id} cut mismatch`); }
      if (!G.seats.includes(g.seat)) errs.push('bad seat');
    }
    if (G.un) note(G.un.card, 'un');
    if (G.weather) note(G.weather.card, 'weather');
    if (seen.size !== CARDS.length) errs.push(`cards accounted ${seen.size}/${CARDS.length}`);
    return errs;
  }

  const api = {
    CARDS, FN, PH, SD, opp, bi, rnd, d10, str, lcmd, lmod, pval, lossv, cname, gtext, grp, groupOf, cardsOf, cmdOf, modOf, inCmd, sideways,
    isoLvl, functional, cxKey, cxGroup, ownsFn, protectedSeat, palaceImmune, groupsOf, cap, groupErr, sim, simErr, actionsLeft, canSpend,
    attackerOf, defenderOf, defModes, attBase, defBase, possible, targetErr, tvTargets, autoLoss, minimalLoss, checkInitial,
    newGame, run, act, check, audit, K, pn, ACT,
    logBlocks, logText, hasCls, setDecl, setReq, reqText, reqOk, REQK, WANTS, WANTK, wname, wantMatch, setBubble, tradeSettle, tradeCardsErr, maskCards, inHand: (G, s, c) => inHand(G, s, c),
    tradeOpen: (G, s) => baseCheck(G, s, 'D') || (canSpend(G, null) ? null : noAct) || (G.opts.trade === false ? E('この対局ではトレードを使いません。', 'Trading is off in this game.') : null),
  };
  return api;
})();
if (typeof module !== 'undefined') module.exports = GU;
