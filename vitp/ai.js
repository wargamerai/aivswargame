// 太平洋の覇者 AI（両軍）
// 打ち方は、ユーザーからもらった「戦略・プレイ方針完全ガイド」の方針どおり。
// ガイドがルールブックと違う所はルールブックに合わせた（12/30 ユーザー「今はルールどおりにやって」）。
// ガイドに書いていない細かい所（昼夜の選び方、撃つ相手、退く時など）は、つまみ（K）で決める。
// 使い方: VITP_AI.decide(g, K) → 今の決めごとへの命令
'use strict';
(function (G) {
  const V = (typeof module !== 'undefined' && module.exports && typeof require !== 'undefined') ? require('./rules.js') : G.VITP;
  const { SEAS, PORTS, SEA_IDS, PORT_IDS, enemy } = V;

  // つまみの初めの値（j_ = 日本, a_ = 連合軍, x_ = 両軍の戦い方。x_ は j_x_ / a_x_ として軍ごとに持つ）
  const DEF = {
    // 日本（ガイド 第2章）
    j_phEscorts: 0,     // 真珠湾攻撃部隊: 空母6隻に足す護衛の数（ガイドは「空母6隻」）
    j_phStayCv: 5,      // 空襲の後、無傷の空母がこの数以上なら残って戦う
    j_earlyEnd: 4,      // ここまでが「3択の揺さぶり」（2〜4ターン）
    j_defTurn: 5,       // ここからが守り（5〜8ターン）
    j_patrolPow: 6,     // 一つの海域に出す哨戒の砲撃の合計
    j_lbaInd: 3,        // インドネシアに置く基地航空隊（ガイド「3ユニット常駐」）
    j_raidMinAir: 6,    // 襲撃の空母部隊の航空の合計がこれ以上の時だけ出す
    j_finalAll: 1,      // 最後のターンは全部を高い得点の海域へ
    j_cvPatrol: 1,      // 哨戒に出す空母の数（6.11 空母も哨戒できる。12/31「直せ」）
    j_slowRaid: 1,      // 速さ6未満の艦も穴埋めの襲撃に出す（1）か出さない（0）（12/31「直せ」）
    // 連合軍（ガイド 第3章）
    a_saveTurn: 3,      // ここまで空母を大事にする（1〜3ターン）
    a_counterTurn: 4,   // ここから反攻（4〜5ターン）
    a_forwardTurn: 6,   // ここから全面反攻（6〜8ターン）
    a_patrolPow: 6,     // 一つの海域に出す哨戒の砲撃の合計
    a_cruiserDeny: 1,   // 1〜3ターン、巡洋艦を襲撃で日本の哨戒海域へ送る
    a_escortPow: 4,     // 上陸部隊を出すのに、その海域にいる味方の哨戒の砲撃の合計
    a_cvPatrol: 1,      // 哨戒に出す空母の数（6.11）
    // 戦い方（ガイドにない所。両軍それぞれ）
    x_dayBias: 0,       // 昼を選ぶ偏り（昼の差 + これ ≥ 夜の差 なら昼）
    // 逃げるタイミング（ユーザーの指示 12/30）。まず「1でも多いか、1でも少ないか」、その先は1割きざみ
    //  0 = 相手が1でも多ければ逃げる、 1 = 1割多いと、 2 = 2割多いと … 10 = 10割多いと
    // -1 = 相手が1少なくても逃げる、 -2 = 1割少なくても、 -3 = 2割少なくても … -6 = 5割少なくても
    x_retreat: 5,       // 相手の全体の力で
    x_retAir: 0,        // 相手の飛行機（航空の力）で
    x_retShip: 0,       // 相手の船（砲撃の力）で
    x_pursue: 1.0,      // 相手の組のこれ倍以上の力なら追う
    x_overkill: 1.2,    // 一つの相手に、沈めるのに要る損害のこれ倍まで弾を集める
    x_fireCarriers: 0,  // 夜に空母の砲撃を使う（1）か使わない（0）
    x_maxRounds: 20,    // 一つの海域でこのラウンド数を超えたら退く・追うのをやめる
    x_split: 1,         // 退く時、速さごとに組を分ける（8.32・8.42）（1）か、1組のまま（0）
    x_raidSplit: 1,     // 空襲の空母を、沈めるのに要る分ずつ港に分ける（9.13）（1）か、全部一つの港へ（0）
    // POC の重み（ユーザー 12/31）。海域の値打ち = (自分の得点 + 相手の得点) × その組の重み。上の組が下の組より小さくならない
    //   g1: 日本とその周辺（日本列島・アリューシャン・中部太平洋・マリアナ・インドネシア）  g2: トラックの周囲（マーシャル・南太平洋）
    //   g3: 連合軍0点・日本2点（インド洋）  g4: 連合軍の点が高い（ハワイ・米国委任統治領・珊瑚海・ベンガル湾）  g5: 北太平洋
    x_w_g1: 5, x_w_g2: 4, x_w_g3: 3, x_w_g4: 2, x_w_g5: 1,
    j_cvOut: 1,         // 日本の空母が連合軍よりこの数以上多ければ、国防圏の外へ攻めに出る。それ以外は分散して守る（ユーザー 12/31）
    // 連合軍（ユーザー 12/31）：海域の値打ちの組。外側 ≧ 中 ≧ 内（上の組が下より小さくならない）
    //   外側: アリューシャン・北太平洋・ハワイ・米国委任統治領・珊瑚海・インド洋・ベンガル湾  中: 南太平洋・マーシャル・中部太平洋（ミッドウェー）  内: 日本列島・マリアナ・インドネシア
    a_wPlan: 0,         // 1 = 連合軍の海域の値打ちを、この外側・中・内の重みで見る。0 = 前のまま（日本と同じ組の重み）
    a_w_out: 3, a_w_mid: 2, a_w_in: 1,
    a_trukTurn: 3,      // a_wPlan = 1 の時、このターンから、トラックの海域（マリアナ・マーシャル・南太平洋）を一番上の重みにする（早期にトラックの支配）
    a_intercept: 0,     // 1 = 連合軍の襲撃を、日本が来た海域への迎撃にする（下の a_icRatio）。0 = 前のまま
    a_icRatio: 1.0,     // 日本が来た海域へは、空は空母の航空、海は砲で、日本のこれ倍以上になる時だけ迎撃に集中する（勝てる所）
    a_reachMax: 13,     // 哨戒で、日本の手が届く海域に出すのはこの数まで（13 = 限りなし、前のまま）
    j_defRatio: 1.0,    // 守りの襲撃は、その海域の空の脅威度・海の脅威度それぞれのこれ倍になるまで送る（空には空母、海には砲）（ユーザー 12/31）
    x_surround: 1,      // 哨戒は、敵の港・基地に面した海域を先に押さえる（5.72・14.1）（1）か、順番なし（0）
    // ---- 兵力の置き方のつまみ（ユーザー 12/31「特に縛らない」。両軍それぞれ。はじめの値は今の動きのまま） ----
    x_lbaKnob: 0,       // 1 = 基地航空隊を、下の海域ごとの数（x_lba_海域）で置く。0 = 今のまま
    x_lba_ALE: 1, x_lba_NPO: 0, x_lba_JAP: 0, x_lba_CPO: 1, x_lba_MAR: 1, x_lba_MSH: 1, x_lba_HAW: 0, x_lba_IND: 3, x_lba_SPO: 1, x_lba_USM: 0, x_lba_CRL: 0, x_lba_IOC: 0, x_lba_BOB: 0,
    x_patRatio: 5,      // 哨戒は、敵の船がこちらのこれ倍以上いる海域を避ける（敵とのバランス）
    x_patN: 1,          // 一つの海域に出す哨戒の数
    x_patWho: 0,        // 哨戒に誰を出すか：0 = 巡洋艦から、1 = 戦艦から、2 = 弱い艦から
    x_patMax: 13,       // 哨戒に出す海域の数の上限
    x_raidStyle: 0,     // 1 = 襲撃を下の組分けで出す。0 = 今のまま
    x_raidGroups: 1,    // 襲撃を何組に分けるか（1 = まとめて、2〜4 = 分散）
    x_raidRatio: 1.0,   // 一つの組は、行き先の敵のこれ倍以上の力（空は航空、海は砲）の時だけ行く
    x_raidHit: 2.0,     // 敵のいる海域の値打ちをこれ倍に見る
    j_garMax: 4,        // 日本の守備隊を置く基地の数（トラックから、そのあと押さえた基地）
    a_garMax: 0,        // 連合軍の守備隊を置く基地の数
    x_subMode: 0,       // 潜水艦：0 = 敵の艦の値打ちが一番の海域、1 = 敵の空母が一番多い海域、2 = 敵の哨戒の多い海域
    x_amphPick: 0,      // 上陸の狙い：0 = 今のまま、1 = 敵の基地を値打ちの順に全部、2 = 近い敵の基地から
    // ---- 12の海域の順番による置き方（ユーザー 12/31 の表）。x_plan2 = 1 で使う ----
    //  順番：1 真珠湾 2 ベンガル 3 インド洋 4 米国委任統治 5 北太平洋 6 アリューシャン 7 珊瑚海 8 南太平洋 9 ミッドウェー
    //        10 マーシャル 11 マリアナ 12 東京＋インドネシア。アメリカは上から、日本は下から
    x_plan2: 0,
    // 基地航空隊：その海域へ来られる敵の飛行機の何倍を置くか（少なくとも1つ）。番号は上の順番
    x_r1: 1, x_r2: 1, x_r3: 1, x_r4: 1, x_r5: 1, x_r6: 1, x_r7: 1, x_r8: 1, x_r9: 1, x_r10: 1, x_r11: 1, x_r12: 1,
    // 日本の空母が少ない時の守り：その海域へ来られる敵の空母の飛行機の何倍の空母を置くか
    j_d1: 1, j_d2: 1, j_d3: 1, j_d4: 1, j_d5: 1, j_d6: 1, j_d7: 1, j_d8: 1, j_d9: 1, j_d10: 1, j_d11: 1, j_d12: 1,
    x_bbGroups: 1,      // 戦艦（空母でない砲3以上の艦）を何組に分けて出すか（1〜12、ユーザー 12/31）
    x_lbaGroups: 10,    // 基地航空隊を置く海域の数（1〜10、ユーザー 12/31）
    x_cvGroups: 1,      // こちらの空母が多い時、何組に分けて攻めるか（1〜空母の数）
    x_tAir: 1,          // 戦いで、飛行機（空母・基地航空隊）を狙う重み
    x_tShip: 1,         // 戦いで、船を狙う重み
    // ---- 敵を上回って広く置く作り（ユーザー 12/31）。x_plan3 = 1 で使う（x_plan2 と一緒に） ----
    //  12の海域の順番に見て、敵の来られる海域へ、敵の飛行機の ra 倍の飛行機（基地航空隊＋空母）、敵の砲の rg 倍の戦艦を置く。
    //  敵の来ない海域には置かない。敵が来ても飛行機がなければ空母は置かず、戦艦が行く。倍に届いたら次の海域へ
    //  連合軍の基地航空隊は、日本の配置を見て上回るように置き、置けない時は順番で真珠湾から遠い海域へ
    x_plan3: 0,
    x_ra1: 1, x_ra2: 1, x_ra3: 1, x_ra4: 1, x_ra5: 1, x_ra6: 1, x_ra7: 1, x_ra8: 1, x_ra9: 1, x_ra10: 1, x_ra11: 1, x_ra12: 1,
    x_rg1: 1, x_rg2: 1, x_rg3: 1, x_rg4: 1, x_rg5: 1, x_rg6: 1, x_rg7: 1, x_rg8: 1, x_rg9: 1, x_rg10: 1, x_rg11: 1, x_rg12: 1,
    x_airFirst: 0,
    // 日本の防衛圏の縛り（ユーザー 12/31）：日本の艦が全体で j_outLoss 隻以上減ったら（沈んだら）、防衛圏（日本・インドネシア・
    //  マリアナ・マーシャル・中部太平洋・南太平洋）とアリューシャンの外へは出ない
    j_outLoss: 99,      // 置く順：0 = 基地航空隊が先（足りない分を空母で）、1 = 空母が先（足りない分を基地航空隊で）
  };
  function KK(K, side) {
    const k = Object.assign({}, DEF, K || {});
    const p = side === 'J' ? 'j_x_' : 'a_x_';
    for (const n in DEF) if (n.startsWith('x_') && k[p + n.slice(2)] !== undefined) k[n] = k[p + n.slice(2)];
    k.__side = side;
    return k;
  }

  // ---------- POC の値打ち ----------
  const GROUP = { JAP: 1, ALE: 1, CPO: 1, MAR: 1, IND: 1, MSH: 2, SPO: 2, IOC: 3, HAW: 4, USM: 4, CRL: 4, BOB: 4, NPO: 5 };
  function groupW(K) {   // 上の組が下の組より小さくならないように
    const w = []; let m = 0;
    for (let g = 5; g >= 1; g--) { m = Math.max(m, K['x_w_g' + g]); w[g] = m; }
    return w;
  }
  const A_GROUP = { ALE: 'out', NPO: 'out', HAW: 'out', USM: 'out', CRL: 'out', IOC: 'out', BOB: 'out', SPO: 'mid', MSH: 'mid', CPO: 'mid', JAP: 'in', MAR: 'in', IND: 'in' };
  function seaWorth(S, sea, K) {
    if (K.__side === 'A' && K.a_wPlan) {
      const wi = K.a_w_in, wm = Math.max(K.a_w_mid, wi), wo = Math.max(K.a_w_out, wm);
      let w = A_GROUP[sea] === 'out' ? wo : A_GROUP[sea] === 'mid' ? wm : wi;
      if (S.turn >= K.a_trukTurn && PORTS.TRK.seas.includes(sea)) w = wo;   // 早期にトラックの支配
      return (SEAS[sea].J + SEAS[sea].A) * w;
    }
    return (SEAS[sea].J + SEAS[sea].A) * groupW(K)[GROUP[sea]];
  }
  // ---- 12の海域の順番（x_plan2） ----
  const ORDER12 = [['HAW'], ['BOB'], ['IOC'], ['USM'], ['NPO'], ['ALE'], ['CRL'], ['SPO'], ['CPO'], ['MSH'], ['MAR'], ['JAP', 'IND']];
  // [番号, 海域] を、アメリカは1から、日本は12から
  function order12(side) {
    const out = [];
    const idx = side === 'A' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
    for (const i of idx) for (const sea of ORDER12[i]) out.push([i + 1, sea]);
    return (side === 'J' && _jIn) ? out.filter(x => J_KEY.includes(x[1])) : out;
  }
  // 敵がその海域へ来られるか（もういる艦・航空隊と、港の艦が襲撃で来られるもの）と、来られる敵の飛行機・空母の飛行機
  function enemyReach(S, side, sea) {
    let any = false, air = 0, cvAir = 0;
    for (const u of Object.values(S.U)) {
      if (u.side === side || !onMap(u)) continue;
      if (u.type !== 'ship' && u.type !== 'air') continue;
      const here = V.seaOf(u) === sea;
      if (!here && !(u.type === 'ship' && V.portOf(u) && pathTo(S, u, sea, maxMove(u, 'raid')))) continue;
      any = true;
      if (u.type === 'air') air += V.effAir(u);
      else if (V.isCarrier(u)) { air += V.effAir(u); cvAir += V.effAir(u); }
    }
    return { any, air, cvAir };
  }
  // 敵がその海域へ来られる砲の力（もういる艦と、港の艦が襲撃で来られるもの）
  function enemyGun(S, side, sea) {
    let g = 0;
    for (const u of Object.values(S.U)) {
      if (u.side === side || !onMap(u) || u.type !== 'ship') continue;
      if (V.seaOf(u) === sea || (V.portOf(u) && pathTo(S, u, sea, maxMove(u, 'raid')))) g += V.effGun(u);
    }
    return g;
  }
  const isBB3 = u => !V.isCarrier(u) && u.type === 'ship' && u.gun >= 3;
  // 足りない分 need を、pool から選んで埋める：一つで足りる一番小さいもの、なければ一番大きいもの（送りすぎない）
  function pickFill(pool, need, val) {
    const out = []; let got = 0;
    const left = pool.slice();
    while (got < need && left.length) {
      left.sort((a, b) => val(a) - val(b));
      let i = left.findIndex(u => got + val(u) >= need);
      if (i < 0) i = left.length - 1;
      const u = left.splice(i, 1)[0]; out.push(u); got += val(u);
    }
    return out;
  }
  // 空母の割り振り（港の空母、12の順番）。have(sea) は今その海域にいる味方の飛行機
  function planCarriers3(S, side, K, cvs, have) {
    const moves = {}, add = {};
    for (const [no, sea] of order12(side)) {
      const er = enemyReach(S, side, sea); if (!er.any || !er.air) continue;
      const need = er.air * K['x_ra' + no] - have(sea) - (add[sea] || 0);
      if (need <= 0) continue;
      const can = cvs.filter(u => !moves[u.id] && pathTo(S, u, sea, maxMove(u, 'raid')));
      for (const u of pickFill(can, need, x => V.effAir(x))) { moves[u.id] = pathTo(S, u, sea, maxMove(u, 'raid')); add[sea] = (add[sea] || 0) + V.effAir(u); }
    }
    return { moves, add };
  }
  // 基地航空隊を置く（1個ずつ、日本と交互）
  function airPlan3(S, side, d, K) {
    const airAt = (sea, sd) => pow(S, V.atSea(S, sea, sd).map(u => u.id), 'day');
    if (side === 'A') {
      // 日本の配置を見て、上回るように
      for (const [no, sea] of order12('A')) {
        const j = airAt(sea, 'J'); if (!j) continue;
        if (airAt(sea, 'A') >= j * K['x_ra' + no] && airAt(sea, 'A') > j) continue;
        if (d.seas.includes(sea)) return { id: d.units[0], sea };
      }
      // 置けない時は、順番で真珠湾から遠い海域へ（まだ置いていない所から）
      const far = order12('A').slice().reverse().map(x => x[1]).filter(s => d.seas.includes(s));
      const s = far.find(x => !V.atSea(S, x, 'A').some(u => u.type === 'air')) || far[0];
      return s ? { id: d.units[0], sea: s } : { pass: true };
    }
    // 日本：敵の飛行機が来られる海域へ、ra 倍まで
    let extra = () => 0;
    if (K.x_airFirst) { // 空母が先：港の空母がどこへ行くかを先に見て、足りない分を基地航空隊で
      const cvs = Object.values(S.U).filter(u => u.side === side && V.isCarrier(u) && V.portOf(u) && V.effAir(u) > 0);
      const pc = planCarriers3(S, side, K, cvs, sea => airAt(sea, side));
      extra = sea => pc.add[sea] || 0;
    }
    for (const [no, sea] of order12(side)) {
      if (!d.seas.includes(sea)) continue;
      const er = enemyReach(S, side, sea); if (!er.any || !er.air) continue;
      if (airAt(sea, side) + extra(sea) < er.air * K['x_ra' + no]) return { id: d.units[0], sea };
    }
    return { pass: true };
  }
  // 襲撃：空母と戦艦を、敵を上回るように順番に
  function raidPlan3(S, side, K, units) {
    const airAt = sea => pow(S, V.atSea(S, sea, side).map(u => u.id), 'day');
    const cvs = units.filter(u => V.isCarrier(u) && V.effAir(u) > 0);
    const { moves } = planCarriers3(S, side, K, cvs, airAt);
    const bbs = units.filter(u => isBB3(u));
    const addG = {};
    for (const [no, sea] of order12(side)) {
      const er = enemyReach(S, side, sea); if (!er.any) continue;
      const eg = enemyGun(S, side, sea); if (!eg) continue;
      const here = pow(S, V.atSea(S, sea, side).map(u => u.id), 'night') + (addG[sea] || 0)
        + cvs.filter(u => moves[u.id] && moves[u.id][moves[u.id].length - 1] === sea).reduce((a, u) => a + V.effGun(u), 0);
      const need = eg * K['x_rg' + no] - here; if (need <= 0) continue;
      const can = bbs.filter(u => !moves[u.id] && pathTo(S, u, sea, maxMove(u, 'raid')));
      for (const u of pickFill(can, need, x => V.effGun(x))) { moves[u.id] = pathTo(S, u, sea, maxMove(u, 'raid')); addG[sea] = (addG[sea] || 0) + V.effGun(u); }
    }
    fillRaid(S, side, K, units.filter(u => !isBB3(u)), moves);
    return { moves };
  }
  // 基地航空隊の置き方の計画：順番どおりに、敵が来られる海域へ、敵の飛行機の r 倍（少なくとも1つ）。なくなったら止まる
  function lbaPlan2(S, side, K) {
    let left = Object.values(S.U).filter(u => u.side === side && u.type === 'air' && onMap(u)).map(u => V.effAir(u)).sort((a, b) => b - a);
    const plan = [];
    for (const [no, sea] of order12(side)) {
      if (!left.length || plan.length >= Math.round(K.x_lbaGroups || 10)) break;
      if (!V.friendlyBaseTouching(S, sea, side)) continue;
      const er = enemyReach(S, side, sea); if (!er.any) continue;
      const need = er.air * K['x_r' + no];
      let got = 0, n = 0;
      while (left.length && (n === 0 || got < need)) { got += left.shift(); n++; }
      plan.push([sea, n]);
    }
    return plan;
  }

  // 日本の手が届く海域：もう日本の艦がいる海域と、港の日本の艦が襲撃で来られる海域
  function jReach(S) {
    const r = new Set();
    for (const u of Object.values(S.U)) {
      if (u.side !== 'J' || u.type !== 'ship' || !onMap(u)) continue;
      if (V.seaOf(u)) { r.add(V.seaOf(u)); continue; }
      if (V.portOf(u)) for (const s of SEA_IDS) if (!r.has(s) && pathTo(S, u, s, maxMove(u, 'raid'))) r.add(s);
    }
    return r;
  }
  const portWorth = (S, p, K) => Math.max(...PORTS[p].seas.map(s => seaWorth(S, s, K)));
  // 日本が必ず押さえる海域：東京を囲む海域＋トラックの海域（ユーザー 12/31「1-2ターンまでに必ず攻略」）
  const J_KEY = ['JAP', 'ALE', 'CPO', 'MAR', 'IND', 'MSH', 'SPO'];
  const TOKYO_RING = ['ALE', 'CPO', 'MAR', 'IND'];
  const onMap = u => typeof u.loc === 'string' && (u.loc.startsWith('S:') || u.loc.startsWith('P:'));
  const carrierCount = (S, side) => Object.values(S.U).filter(u => u.side === side && V.isCarrier(u) && onMap(u) && V.effAir(u) > 0).length;

  // ---------- 力の見積もり ----------
  const U = (S, id) => S.U[id];
  function pow(S, ids, kind) {
    let s = 0;
    for (const id of ids) { const u = U(S, id); s += kind === 'day' ? ((u.type === 'air' || V.isCarrier(u)) ? V.effAir(u) : 0) : (u.type === 'ship' ? V.effGun(u) : 0); }
    return s;
  }
  // 逃げるか（them = 相手の力、me = 自分の力、n = つまみ）
  function flee(them, me, n) {
    n = Math.round(n);
    if (n >= 1) return them > me * (1 + n / 10);
    if (n === 0) return them >= me + 1;
    if (n === -1) return them >= me - 1;
    return them > me * (1 - (-n - 1) / 10);
  }
  const bestPow = (S, ids) => Math.max(pow(S, ids, 'day'), pow(S, ids, 'night'));
  const hp = u => (u.type === 'air' ? u.armor - u.dmg : u.armor - u.dmg + 1);
  const value = u => (V.isCarrier(u) ? 3 * u.air : 0) + (u.type === 'ship' ? u.gun + u.armor : 0) + (u.type === 'amph' ? 5 : 0) + (u.type === 'air' ? u.air : 0);

  // 港から海域への道（6章の決まりどおり、敵の支配する海域では止まる）
  function pathTo(S, u, sea, max) {
    const from = V.portOf(u); if (!from) return null;
    const start = PORTS[from].seas;
    const q = start.map(s => [s]);
    const seen = new Set(start);
    while (q.length) {
      const p = q.shift(), cur = p[p.length - 1];
      if (cur === sea) return p;
      if (p.length >= max || S.ctrl[cur] === enemy(u.side)) continue;
      for (const n of SEAS[cur].adj) if (!seen.has(n)) { seen.add(n); q.push(p.concat(n)); }
    }
    return null;
  }
  const maxMove = (u, step) => (u.type === 'amph' ? 2 : step === 'patrol' ? 2 : (u.nat === 'J' || u.nat === 'US') ? 3 : 2);

  // ---------- 各ターンの狙う海域（ガイドの方針） ----------
  function phase(S, side, K) {
    const t = S.turn;
    if (side === 'J') return t === S.lastTurn && K.j_finalAll ? 'final' : t <= 1 ? 'open' : t <= K.j_earlyEnd ? 'press' : t >= K.j_defTurn ? 'defend' : 'press';
    return t <= K.a_saveTurn ? 'save' : t < K.a_forwardTurn ? 'counter' : 'forward';
  }
  function patrolGoals(S, side, K) {
    const ph = phase(S, side, K);
    if (side === 'J') {
      if (ph === 'open') return ['JAP', 'MAR', 'MSH', 'CPO', 'IND']; // ガイド 第1ターン
      if (ph === 'press') return ['IND', 'JAP', 'MAR', 'MSH', 'CPO', 'SPO', 'BOB']; // インドネシア〜ベンガル湾の蓋
      if (ph === 'defend') return ['MAR', 'IND', 'JAP', 'MSH'];
      return SEA_IDS.slice().sort((a, b) => SEAS[b].J - SEAS[a].J); // 最後のターン
    }
    if (ph === 'save') return ['HAW', 'USM', 'CRL', 'IOC', 'BOB']; // 生命線とイギリスの海
    if (ph === 'counter') return ['HAW', 'USM', 'CRL', 'SPO', 'CPO', 'MSH', 'IOC', 'BOB'];
    return ['HAW', 'USM', 'CRL', 'SPO', 'MSH', 'CPO', 'MAR', 'IND', 'JAP', 'IOC', 'BOB'];
  }
  function amphTargets(S, side, K) {
    if (K.x_amphPick === 1) return PORT_IDS.filter(p => !PORTS[p].major && S.own[p] === enemy(side)).sort((a, b) => portWorth(S, b, K) - portWorth(S, a, K));
    if (K.x_amphPick === 2) {
      const home = side === 'J' ? 'JAP' : 'HAW';
      return PORT_IDS.filter(p => !PORTS[p].major && S.own[p] === enemy(side)).sort((a, b) => seaDist(home, a) - seaDist(home, b));
    }
    return amphTargetsOld(S, side, K);
  }
  function amphTargetsOld(S, side, K) {
    const ph = phase(S, side, K);
    if (side === 'J') {
      if (ph === 'open') return ['MID', 'PHI', 'LAE']; // ミッドウェー（ユーザー 12/31）、ガイド: インドネシアの拠点
      if (ph === 'press') return ['MID', 'JOH', 'POM', 'LAE', 'GUA', 'NHB', 'DUT', 'PHI', 'AND', 'ATT']; // 拠点攻略（真珠湾・サモアは港なので上陸できない）
      return ['MID', 'SAP', 'PHI', 'KWA', 'MAL', 'OKI', 'LAE']; // 守り: 取られた所を取り返す（ミッドウェーが先）
    }
    if (ph === 'save') return [];
    return ['MID', 'JOH', 'GUA', 'NHB', 'POM', 'LAE', 'KWA', 'MAL', 'SAP', 'PHI', 'OKI', 'DUT', 'ATT', 'AND']; // 外周から
  }
  function lbaGoals(S, side, K) {
    const ph = phase(S, side, K);
    if (K.x_plan2) return lbaPlan2(S, side, K);
    if (K.x_lbaKnob) return SEA_IDS.map(s => [s, Math.round(K['x_lba_' + s] || 0)]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
    if (side === 'J') {
      // ミッドウェーを持ち中部太平洋を押さえて東京が安全なら、日本列島には置かない（ユーザー 12/31）
      const safe = S.own.MID === 'J' && S.ctrl.CPO === 'J';
      const g = lbaGoalsJ(S, ph, K);
      return safe ? g.filter(x => x[0] !== 'JAP') : g;
    }
    return lbaGoalsA(S, ph, K);
  }
  function lbaGoalsJ(S, ph, K) {
    // 調べ用：j_lbaPlan = { 海域: 数 } を渡すと、その振り分けで置く（数の多い海域から）。渡さなければ今のまま
    if (K.j_lbaPlan) return Object.entries(K.j_lbaPlan).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
    {
      // 東京のまわり（中部太平洋・アリューシャン・マリアナ・インドネシア）を先に（ユーザー 12/31）
      // インドネシアのあと、残りはまず日本列島に（ユーザー 12/31「他のをまずは日本に置くしか無いだろ」）
      if (ph === 'open' || ph === 'press') return [['IND', K.j_lbaInd], ['MSH', 1], ['SPO', 1], ['CPO', 1], ['ALE', 1], ['MAR', 1], ['BOB', 1], ['HAW', 1], ['CRL', 1]];   // トラックのまわり（マーシャル・南太平洋）は哨戒が届かないので基地航空隊で（12/31）
      return [['IND', 2], ['MSH', 1], ['SPO', 1], ['CPO', 1], ['ALE', 1], ['MAR', 2]]; // 絶対国防圏
    }
  }
  function lbaGoalsA(S, ph, K) {
    if (ph === 'save') return [['HAW', 2], ['CRL', 2], ['IOC', 1], ['BOB', 1], ['USM', 1]]; // 拠点を守る
    return [['SPO', 2], ['MSH', 2], ['MAR', 2], ['IND', 2], ['CRL', 1], ['HAW', 1], ['CPO', 1], ['USM', 1]]; // 前へ
  }

  // ---------- 決めごとごと ----------
  function decide(g, Kin) {
    const q = V.pending(g); if (!q) return null;
    const S = g.S, side = q.side, d = q.data, K = KK(Kin, side);
    _K = K;
    _jIn = side === 'J' && jInside(S, K);
    const f = H[q.type];
    if (!f) throw new Error('AI が知らない決めごと: ' + q.type);
    return f(S, side, d, K);
  }

  // 日本が防衛圏の中にとどまるか（日本の艦が全体で j_outLoss 隻以上沈んだら、とどまる）
  let _jIn = false;
  function jInside(S, K) {
    return Object.values(S.U).filter(u => u.side === 'J' && u.type === 'ship' && u.loc === 'sunk').length >= K.j_outLoss;
  }
  const H = {};
  H.phRaid = (S, side, d, K) => { // ガイド: 南雲機動部隊（空母6隻）で真珠湾
    const cv = ['Shokaku', 'Zuikaku', 'Akagi', 'Kaga', 'Soryu', 'Hiryu'].filter(id => d.eligible.includes(id));
    const esc = d.eligible.filter(id => !cv.includes(id) && U(S, id).type === 'ship' && !V.isCarrier(U(S, id)))
      .sort((a, b) => U(S, b).gun - U(S, a).gun).slice(0, K.j_phEscorts);
    return { ids: cv.concat(esc).slice(0, d.max) };
  };
  H.phStay = (S, side, d, K) => { // ダイス目と損害を見て
    const ok = V.atSea(S, 'HAW', 'J').filter(u => V.isCarrier(u) && u.dmg === 0).length;
    return { stay: ok >= K.j_phStayCv };
  };
  H.phTargets = (S, side, d) => {
    const tg = d.targets.map(id => U(S, id)).filter(u => u.type === 'ship' && !V.resting(u)).sort((a, b) => value(b) - value(a));
    const assign = {}; let i = 0;
    for (const c of d.carriers) if (tg.length) assign[c] = tg[Math.min(i++, tg.length - 1)].id;
    return { assign };
  };
  H.phRetreat = (S, side, d, K) => {
    const me = V.atSea(S, 'HAW', 'A').map(u => u.id), them = V.atSea(S, 'HAW', 'J').map(u => u.id);
    return { retreat: flee(bestPow(S, them), bestPow(S, me), K.x_retreat) };
  };

  // 帰る港の好み
  function portPref(S, u) {
    if (u.side === 'J' && u.type === 'amph') {   // 守備隊のいない所へ（トラックが先）
      const need = garList(S, 'J').filter(p => !amphIn(S, p, 'J').length && !_retTaken.has(p));
      return need.concat(['TRK', 'SAP', 'KWA', 'MAL', 'SAI', 'SIN', 'YOK', 'OKI', 'PHI', 'LAE']);
    }
    // 連合軍の空母は、損害がなければ真珠湾より西の港へ（ユーザー 12/31「移動出来る範囲が増える」）
    if (u.side === 'A' && u.nat === 'US' && V.isCarrier(u) && u.dmg === 0) return ['GUA', 'POM', 'NHB', 'MID', 'AUS', 'SAM', 'JOH', 'PEA'];
    if (u.side === 'J') {
      if (u.type === 'ship' && u.dmg > 0) return ['YOK', 'TRK', 'SAI'];
      return ['TRK', 'SAP', 'KWA', 'MAL', 'SAI', 'SIN', 'YOK', 'OKI', 'PHI', 'LAE'];
    }
    if (u.nat === 'BR') return ['CEY', 'SIN', 'SAI', 'YOK', 'PEA'];
    if (u.nat === 'AD') return u.dmg > 0 ? ['AUS', 'PEA'] : ['AUS', 'POM', 'NHB', 'SAM', 'PEA'];
    if (u.type === 'ship' && u.dmg > 0) return ['PEA', 'SAM', 'AUS'];
    return ['PEA', 'SAM', 'AUS', 'NHB', 'GUA', 'JOH', 'MID'];
  }
  let _retTaken = new Set();   // この帰り先選びで、もう守備隊を送った港
  // 海域から港までの近さ（その港の海域まで、いくつ海域をたどるか）
  function seaDist(a, port) {
    const goal = new Set(PORTS[port].seas); if (goal.has(a)) return 0;
    const seen = new Set([a]); let fr = [a];
    for (let d = 1; fr.length; d++) { const nx = []; for (const c of fr) for (const n of SEAS[c].adj) if (!seen.has(n)) { if (goal.has(n)) return d; seen.add(n); nx.push(n); } fr = nx; }
    return 99;
  }
  function pickPort(S, u, opts) {
    // 米軍の艦は、移動した先から一番近い港へ帰る。損害を受けていたら真珠湾（ユーザー 12/31）
    if (u.side === 'A' && u.nat === 'US' && u.type === 'ship' && V.seaOf(u)) {
      if (u.dmg > 0 && opts.includes('PEA')) return 'PEA';
      if (_K && _K.x_plan2) {   // 真珠湾より西の港へ（ユーザー 12/31）
        const west = ['GUA', 'POM', 'NHB', 'MID', 'AUS', 'SAM', 'JOH'].filter(p => opts.includes(p));
        if (west.length) return west.sort((a, b) => seaDist(V.seaOf(u), a) - seaDist(V.seaOf(u), b))[0];
      }
      const sea = V.seaOf(u);
      return opts.slice().sort((a, b) => seaDist(sea, a) - seaDist(sea, b))[0];
    }
    for (const p of portPref(S, u)) if (opts.includes(p)) { if (u.type === 'amph') _retTaken.add(p); return p; }
    return opts[0];
  }
  H.return = H.returning = (S, side, d) => {
    const dest = {};
    _retTaken = new Set();
    for (const id in d.options) dest[id] = pickPort(S, U(S, id), d.options[id]);
    return { dest };
  };
  H.removal = (S, side, d) => { // 一番弱っている艦を除く
    const c = d.options.map(id => U(S, id)).sort((a, b) => (value(a) - a.dmg) - (value(b) - b.dmg));
    return { id: c[0].id };
  };

  // 哨戒の移動（5.21）と修理（11.4）
  // ユーザー 12/31「哨戒は行ける限りの範囲でいけ。得点には見ない。CAをばらまけ。ただ素からその海域の5倍の船がいるエリアは避ける」
  H.patrol = (S, side, d, K) => {
    const repair = {}; const left = Object.assign({}, d.repairPoints);
    const rep = d.repairable.map(id => U(S, id)).sort((a, b) => ((side === 'J' || K.x_plan2) ? (V.isCarrier(b) ? 1 : 0) - (V.isCarrier(a) ? 1 : 0) : 0) || value(b) - value(a));   // 空母から（ユーザー 12/31）
    for (const u of rep) { const p = V.portOf(u); if (left[p] > 0) { const n = Math.min(left[p], u.dmg); repair[u.id] = n; left[p] -= n; } }
    if (K.x_plan2) {
      // 順番どおりに、敵が来られる海域で、基地航空隊を置かない所へ、支配のために船を1隻（巡洋艦から）。空母は出さない
      const moves = {};
      const lba = new Set(lbaPlan2(S, side, K).map(e => e[0]));
      const ships = d.units.filter(id => !repair[id]).map(id => U(S, id)).filter(u => u.type === 'ship' && !V.isCarrier(u)).sort((a, b) => value(a) - value(b));
      for (const [no, sea] of order12(side)) {
        if (lba.has(sea) || V.atSea(S, sea, side).length) continue;
        if (!enemyReach(S, side, sea).any) continue;
        const u = ships.find(x => !moves[x.id] && pathTo(S, x, sea, 2)); if (!u) continue;
        moves[u.id] = pathTo(S, u, sea, 2);
      }
      return { moves, repair };
    }
    let pool = d.units.filter(id => !repair[id]).map(id => U(S, id));
    // 空母は哨戒に出す数（つまみ）だけ。残りは襲撃にとっておく
    const nCv = side === 'J' ? K.j_cvPatrol : K.a_cvPatrol;
    const moves = {};
    const own = {};      // 海域ごとの、こちらの哨戒の船の数（出したもの）
    // 日本：基地航空隊が足りない海域には、小さい空母（航空2以下）を哨戒に出して補う（ユーザー 12/31）
    if (side === 'J') {
      let nAir = Object.values(S.U).filter(u => u.side === 'J' && u.type === 'air' && u.loc !== 'R' && u.loc !== 'pool').length;
      // 日本列島には基地航空隊の代わりに空母を置く（ユーザー 12/31「その代わり空母日本におけよ」）。ミッドウェーと中部太平洋を持てば置かない
      const short = (S.own.MID === 'J' && S.ctrl.CPO === 'J') ? [] : ['JAP'];
      for (const [sea, n] of lbaGoals(S, side, K)) for (let i = 0; i < n; i++) { if (nAir > 0) nAir--; else if (!short.includes(sea)) short.push(sea); }
      const small = pool.filter(u => V.isCarrier(u) && u.air <= 2).sort((a, b) => V.effAir(b) - V.effAir(a));
      for (const sea of short) {
        const u = small.find(x => !moves[x.id] && pathTo(S, x, sea, 2)); if (!u) continue;
        moves[u.id] = pathTo(S, u, sea, 2); own[sea] = 1;
      }
      pool = pool.filter(u => !moves[u.id]);
    }
    const cvs = pool.filter(u => V.isCarrier(u)).sort((a, b) => V.effAir(a) - V.effAir(b)).slice(0, Math.max(0, Math.round(nCv)));
    pool = pool.filter(u => !V.isCarrier(u) || cvs.includes(u));
    const enemyShips = sea => V.atSea(S, sea, enemy(side)).filter(u => u.type === 'ship').length;   // 素からいる敵の船
    const touchesEnemy = sea => PORT_IDS.some(p => PORTS[p].seas.includes(sea) && S.own[p] === enemy(side));
    const isCA = u => u.type === 'ship' && !V.isCarrier(u) && u.gun <= 1;
    // 哨戒は一つの海域に1隻だけ（ユーザー 12/31「哨戒は1隻でいい」「襲撃の船がたりなくなる」）。CA から出す。残りは襲撃に
    let order = pool.filter(isCA).concat(pool.filter(u => !isCA(u)));
    if (K.x_patWho === 1) order = pool.slice().sort((a, b) => V.effGun(b) - V.effGun(a));        // 戦艦から
    if (K.x_patWho === 2) order = pool.slice().sort((a, b) => value(a) - value(b));              // 弱い艦から
    let nSeas = 0;
    const RING = J_KEY;   // 日本：東京を囲む海域とトラックの海域を先に押さえる（ユーザー 12/31）
    // 連合軍は後手なので、日本の手の届かない海域と届く海域に分ける。届く海域は a_reachMax まで（ユーザー 12/31）
    const jr = side === 'A' ? jReach(S) : null; let nReach = 0;
    for (const u of order) {
      let best = null;
      for (const sea of SEA_IDS) {
        const path = pathTo(S, u, sea, 2); if (!path) continue;
        const n = own[sea] || 0;
        if (n >= Math.max(1, Math.round(K.x_patN))) continue;   // 1隻いれば足りる（15.3）。つまみで数を変えられる
        if (!n && nSeas >= Math.round(K.x_patMax)) continue;
        if (jr && jr.has(sea) && nReach >= Math.round(K.a_reachMax)) continue;
        if (enemyShips(sea) >= K.x_patRatio * (n + 1)) continue;   // 敵の船がこちらのこれ倍いる海域は避ける（はじめ5）
        // 日本は、船が足りない時に減らす海域を後回しにする：連合軍の得点が0の海域、日本の得点の低い海域から減らす（ユーザー 12/31）
        // 船が足りない時は、値打ちの低い海域から減らす（値打ち = POC × 重み）
        const key = [n, side === 'J' && RING.includes(sea) ? 0 : 1, -seaWorth(S, sea, K), K.x_surround && touchesEnemy(sea) ? 0 : 1, path.length];
        let better = !best;
        if (best) for (let i = 0; i < key.length; i++) { if (key[i] !== best.key[i]) { better = key[i] < best.key[i]; break; } }
        if (better) best = { sea, path, key };
      }
      if (best) { if (!own[best.sea]) nSeas++; moves[u.id] = best.path; own[best.sea] = (own[best.sea] || 0) + 1; if (jr && jr.has(best.sea)) nReach++; }
    }
    return { moves, repair };
  };

  // 基地航空隊を一つずつ置く（5.22）
  H.air = (S, side, d, K) => {
    if (K.x_plan2 && K.x_plan3) return airPlan3(S, side, d, K);
    const placed = {};
    for (const u of Object.values(S.U)) if (u.side === side && u.type === 'air' && V.seaOf(u)) placed[V.seaOf(u)] = (placed[V.seaOf(u)] || 0) + 1;
    for (const [sea, n] of lbaGoals(S, side, K)) {
      if (!d.seas.includes(sea)) continue;
      if ((placed[sea] || 0) < n) return { id: d.units[0], sea };
    }
    // 敵の哨戒がいる所で、置ける所（値打ちの高い海域から）
    const en = d.seas.filter(s => V.atSea(S, s, enemy(side)).some(u => u.mode === 'patrol')).sort((a, b) => seaWorth(S, b, K) - seaWorth(S, a, K));
    if (en.length) return { id: d.units[0], sea: en[0] };
    // こちらの哨戒も航空隊もいない海域で、値打ちの高い所
    const empty = d.seas.filter(s => !V.atSea(S, s, side).some(u => u.mode === 'patrol' || u.type === 'air')).sort((a, b) => seaWorth(S, b, K) - seaWorth(S, a, K));
    if (empty.length) return { id: d.units[0], sea: empty[0] };
    return { pass: true };
  };

  // 上陸部隊の移動（5.23）。連合軍は護衛と一緒に（ガイド）
  // 日本の守備隊（ユーザー 12/31「トラックには必ず残せ。ミッドウエーやマーシャルに余裕があれば配置しろ」）
  const J_GARRISON = ['TRK', 'MID', 'KWA', 'MAL'];
  let _K = null;
  // 守備隊を置く基地：日本はトラック・ミッドウェー・クェゼリン・マロエラップ、そのあと押さえた基地（値打ちの順）。garMax の数まで
  function garList(S, side) {
    const K = _K || DEF;
    const n = Math.round(side === 'J' ? K.j_garMax : K.a_garMax);
    const base = side === 'J' ? J_GARRISON.slice() : [];
    const others = PORT_IDS.filter(p => !base.includes(p) && !PORTS[p].major && S.own[p] === side).sort((a, b) => portWorth(S, b, K) - portWorth(S, a, K));
    return base.concat(others).filter(p => S.own[p] === side).slice(0, Math.max(0, n));
  }
  const amphIn = (S, p, side) => V.inPort(S, p, side).filter(u => u.type === 'amph');
  function isGarrison(S, u) {
    const p = V.portOf(u); if (!p || !garList(S, u.side).includes(p)) return false;
    return amphIn(S, p, u.side)[0] === u;   // その港の最初の1つが守備隊
  }
  H.amph = (S, side, d, K) => {
    const moves = {};
    const targets = amphTargets(S, side, K).filter(p => V.PORTS[p] && S.own[p] === enemy(side)).sort((a, b) => portWorth(S, b, K) - portWorth(S, a, K));   // 値打ちの高い基地から
    // 日本はミッドウェーを一番先に取る（中部太平洋に基地航空隊を置いて東京への道をふさぐ。ユーザー 12/31）
    if (side === 'J' && targets.includes('MID')) targets.unshift(...targets.splice(targets.indexOf('MID'), 1));
    const used = {};
    // トラックに日本の上陸部隊がいなければ、1つをトラックに面した海域へ出し、上陸させて守備隊にする
    let toTruk = side === 'J' && S.own.TRK === 'J' && !amphIn(S, 'TRK', 'J').length &&
      !Object.values(S.U).some(x => x.side === 'J' && x.type === 'amph' && V.seaOf(x) && PORTS.TRK.seas.includes(V.seaOf(x)));
    for (const id of d.units) {
      const u = U(S, id);
      if (isGarrison(S, u)) continue;   // 守備隊は動かさない
      if (toTruk) {
        const path = PORTS.TRK.seas.map(sea => pathTo(S, u, sea, 2)).filter(Boolean).sort((a, b) => a.length - b.length)[0];
        if (path) { moves[id] = path; toTruk = false; continue; }
      }
      for (const p of targets) {
        if ((used[p] || 0) >= 2) continue; // 一つの基地へ2つまで（1つ目が侵攻、2つ目が残って守る 13.42）
        let best = null;
        for (const sea of PORTS[p].seas) {
          const path = pathTo(S, u, sea, 2); if (!path) continue;
          const esc = pow(S, V.atSea(S, sea, side).filter(x => x.type === 'ship').map(x => x.id), 'night');
          if (side === 'A' && esc < K.a_escortPow) continue;
          if (!best || path.length < best.length) best = path;
        }
        if (best) { moves[id] = best; used[p] = (used[p] || 0) + 1; break; }
      }
    }
    return { moves };
  };

  // 脅威度（ユーザー 12/31「アメリカの移動力を見て、各エリアの脅威度を算出」「空と海で分けろ。空には空でしか対抗できない」）
  //  海域ごとに、連合軍の艦（港にいて襲撃で来られるもの＋もう海にいるもの）の、空（空母の航空）と海（砲）を別々に足す
  function threat(S, sea) {
    let air = 0, gun = 0;
    for (const u of Object.values(S.U)) {
      if (u.side !== 'A' || u.type !== 'ship' || !onMap(u)) continue;
      const here = V.seaOf(u) === sea;
      if (!here && !(V.portOf(u) && pathTo(S, u, sea, maxMove(u, 'raid')))) continue;
      air += V.isCarrier(u) ? V.effAir(u) : 0; gun += V.effGun(u);
    }
    return { air, gun };
  }
  // 脅威度に合わせて、国防圏の海域へ襲撃の艦を分けて送る（脅威度 × 値打ちの大きい海域から）
  //  空の脅威には空母（と置いてある基地航空隊）の航空で、海の脅威には砲で、それぞれ脅威度の j_defRatio 倍になるまで
  function defendRaid(S, K, list, moves) {
    const thr = {}; for (const s of J_KEY) thr[s] = threat(S, s);
    const order = J_KEY.filter(s => thr[s].air + thr[s].gun > 0)
      .sort((a, b) => (thr[b].air + thr[b].gun) * seaWorth(S, b, K) - (thr[a].air + thr[a].gun) * seaWorth(S, a, K));
    const sent = {};
    const mine = s => V.atSea(S, s, 'J').map(u => u.id).concat(list.filter(u => sent[u.id] === s).map(u => u.id));
    const send = (u, s) => { const p = pathTo(S, u, s, maxMove(u, 'raid')); if (!p) return; moves[u.id] = p; sent[u.id] = s; };
    const free = () => list.filter(x => !sent[x.id] && !moves[x.id]);
    for (const s of order) {
      // 空には空
      for (const u of free().filter(x => V.isCarrier(x)).sort((a, b) => V.effAir(b) - V.effAir(a))) {
        if (pow(S, mine(s), 'day') >= thr[s].air * K.j_defRatio) break;
        send(u, s);
      }
      // 海には海（空母でない艦）
      for (const u of free().filter(x => !V.isCarrier(x)).sort((a, b) => V.effGun(b) - V.effGun(a))) {
        if (pow(S, mine(s), 'night') >= thr[s].gun * K.j_defRatio) break;
        send(u, s);
      }
    }
  }

  // 襲撃で哨戒の穴を埋める（ユーザー 12/31「襲撃で穴埋めする予定だから、1隻といった」）
  //  空母と一緒に出ない艦を、まず敵のいる海域へ敵より強くなるまで、残りは値打ちの高い海域（日本は東京のまわりから）へ守りに
  function fillRaid(S, side, K, units, moves) {
    const free = units.filter(u => !moves[u.id] && !V.isCarrier(u) && u.type === 'ship' && !(side === 'J' && !K.j_slowRaid && u.speed < 6));
    const RING = J_KEY;
    const order = SEA_IDS.filter(s => !(side === 'J' && _jIn) || J_KEY.includes(s)).sort((a, b) => (side === 'J' ? (RING.includes(a) ? 0 : 1) - (RING.includes(b) ? 0 : 1) : 0) || seaWorth(S, b, K) - seaWorth(S, a, K));
    const sent = {};
    const here = s => V.atSea(S, s, side).map(u => u.id).concat(free.filter(u => sent[u.id] === s).map(u => u.id));
    const go = (u, s) => { const p = pathTo(S, u, s, maxMove(u, 'raid')); if (!p) return false; moves[u.id] = p; sent[u.id] = s; return true; };
    // 1) 敵のいる海域
    for (const s of order) {
      const en = V.atSea(S, s, enemy(side)).map(u => u.id); if (!en.length) continue;
      const need = bestPow(S, en) + 1;
      for (const u of free.filter(x => !sent[x.id]).sort((a, b) => V.effGun(b) - V.effGun(a))) {
        if (pow(S, here(s), 'night') >= need) break;
        go(u, s);
      }
    }
    // 2) 残りは、こちらの哨戒がいる値打ちの高い海域へ、1つの海域に1隻ずつ守りに
    for (const s of order) {
      if (!V.atSea(S, s, side).some(u => u.mode === 'patrol' || u.type === 'air')) continue;
      if (free.some(x => sent[x.id] === s)) continue;
      const u = free.filter(x => !sent[x.id]).sort((a, b) => V.effGun(b) - V.effGun(a)).find(x => pathTo(S, x, s, maxMove(x, 'raid')));
      if (u) go(u, s);
    }
  }

  // 襲撃の移動（5.24）
  // 襲撃の組分け（x_raidStyle = 1）：空母と速い艦を x_raidGroups 組に分け、組ごとに勝てる一番値打ちの高い海域へ
  function raidGroups(S, side, K, units, moves) {
    const G = Math.max(1, Math.round(K.x_raidGroups));
    const cv = units.filter(u => V.isCarrier(u) && V.effAir(u) > 0).sort((a, b) => V.effAir(b) - V.effAir(a));
    const sh = units.filter(u => !V.isCarrier(u) && u.type === 'ship' && u.speed >= 6).sort((a, b) => V.effGun(b) - V.effGun(a));
    const groups = []; for (let i = 0; i < G; i++) groups.push([]);
    cv.forEach((u, i) => groups[i % G].push(u)); sh.forEach((u, i) => groups[i % G].push(u));
    const used = new Set();
    for (const grp of groups) {
      if (!grp.length) continue;
      let best = null;
      for (const s of SEA_IDS) {
        if (used.has(s)) continue;
        const go = grp.filter(u => pathTo(S, u, s, maxMove(u, 'raid'))); if (!go.length) continue;
        const en = V.atSea(S, s, enemy(side)).map(u => u.id), ids = go.map(u => u.id).concat(V.atSea(S, s, side).map(u => u.id));
        if (en.length && (pow(S, ids, 'day') < pow(S, en, 'day') * K.x_raidRatio || pow(S, ids, 'night') < pow(S, en, 'night') * K.x_raidRatio)) continue;
        if (!en.length && S.ctrl[s] === side) continue;   // もう押さえている海域へは行かない
        const sc = seaWorth(S, s, K) * (en.length ? K.x_raidHit : 1);
        if (!best || sc > best.sc) best = { s, sc, go };
      }
      if (best) { used.add(best.s); for (const u of best.go) moves[u.id] = pathTo(S, u, best.s, maxMove(u, 'raid')); }
    }
    fillRaid(S, side, K, units, moves);
    return { moves };
  }
  function raidPlan2(S, side, K, units) {
    const moves = {};
    const cv = units.filter(u => V.isCarrier(u) && V.effAir(u) > 0).sort((a, b) => V.effAir(b) - V.effAir(a));
    const isBB = u => !V.isCarrier(u) && u.type === 'ship' && u.gun >= 3;
    const fast = units.filter(u => !V.isCarrier(u) && u.type === 'ship' && u.speed >= 6 && !isBB(u));
    const go = (u, s) => { const p = pathTo(S, u, s, maxMove(u, 'raid')); if (p) { moves[u.id] = p; return true; } return false; };
    const mine = carrierCount(S, side), theirs = carrierCount(S, enemy(side));
    const pts = s => side === 'J' ? SEAS[s].J : SEAS[s].A;
    if (side === 'A') {
      // アメリカ：日本の空母がいる海域へ、同数以上になるように。いない所にも割り振って、幅広く取りに行く
      for (const [no, sea] of order12('A')) {
        const jcv = V.atSea(S, sea, 'J').filter(u => V.isCarrier(u)).length; if (!jcv) continue;
        const have = V.atSea(S, sea, 'A').filter(u => V.isCarrier(u)).length;
        const can = cv.filter(u => !moves[u.id] && pathTo(S, u, sea, maxMove(u, 'raid')));
        if (have + can.length < jcv) continue;
        for (const u of can.slice(0, Math.max(0, jcv - have))) go(u, sea);
      }
      for (const [no, sea] of order12('A')) {
        if (S.ctrl[sea] === 'A' && !V.atSea(S, sea, 'J').length) continue;
        if (cv.some(u => moves[u.id] && moves[u.id][moves[u.id].length - 1] === sea)) continue;
        const u = cv.find(x => !moves[x.id] && pathTo(S, x, sea, maxMove(x, 'raid'))); if (u) go(u, sea);
      }
    } else if (mine > theirs) {
      // 日本の空母が多い：何組かに分けて、点の高い海域へ
      const G = Math.max(1, Math.min(Math.round(K.x_cvGroups), cv.length)); // 空母1隻の組もできる（ユーザー 12/31）
      const groups = []; for (let i = 0; i < G; i++) groups.push([]);
      cv.forEach((u, i) => groups[i % G].push(u)); fast.forEach((u, i) => groups[i % G].push(u));
      const used = new Set();
      for (const grp of groups) {
        const seas = SEA_IDS.filter(s => !used.has(s) && grp.some(u => pathTo(S, u, s, maxMove(u, 'raid'))))
          .sort((a, b) => pts(b) - pts(a) || V.atSea(S, b, 'A').length - V.atSea(S, a, 'A').length);
        if (!seas.length) continue;
        used.add(seas[0]); for (const u of grp) go(u, seas[0]);
      }
    } else {
      // 日本の空母が少ない：12から順に、敵が来られる海域を守る。敵の空母の飛行機の d 倍まで
      for (const [no, sea] of order12('J')) {
        const er = enemyReach(S, 'J', sea); if (!er.any || !er.cvAir) continue;
        const need = er.cvAir * K['j_d' + no];
        const now = () => pow(S, V.atSea(S, sea, 'J').map(u => u.id).concat(cv.filter(u => moves[u.id] && moves[u.id][moves[u.id].length - 1] === sea).map(u => u.id)), 'day');
        for (const u of cv.filter(x => !moves[x.id])) { if (now() >= need) break; go(u, sea); }
      }
    }
    { // 戦艦：x_bbGroups 組に分けて、組ごとに点の高い海域へ（空母の組とは別）
      const bb = units.filter(u => isBB(u) && !moves[u.id]).sort((a, b) => V.effGun(b) - V.effGun(a));
      const G = Math.max(1, Math.min(Math.round(K.x_bbGroups || 1), bb.length));
      const groups = []; for (let i = 0; i < G; i++) groups.push([]);
      bb.forEach((u, i) => groups[i % G].push(u));
      const used = new Set();
      for (const grp of groups) {
        if (!grp.length) continue;
        const seas = SEA_IDS.filter(s => !used.has(s) && grp.some(u => pathTo(S, u, s, maxMove(u, 'raid'))))
          .sort((a, b) => pts(b) - pts(a) || V.atSea(S, b, enemy(side)).length - V.atSea(S, a, enemy(side)).length);
        if (!seas.length) continue;
        used.add(seas[0]); for (const u of grp) go(u, seas[0]);
      }
    }
    fillRaid(S, side, K, units, moves);
    return { moves };
  }
  H.raid = (S, side, d, K) => {
    if (K.x_plan2 && K.x_plan3) return raidPlan3(S, side, K, d.units.map(id => U(S, id)));
    if (K.x_plan2) return raidPlan2(S, side, K, d.units.map(id => U(S, id)));
    if (K.x_raidStyle) return raidGroups(S, side, K, d.units.map(id => U(S, id)), {});
    const ph = phase(S, side, K);
    const moves = {};
    const units = d.units.map(id => U(S, id));
    const cv = units.filter(u => V.isCarrier(u) && V.effAir(u) > 0);
    const fast = units.filter(u => !V.isCarrier(u) && u.speed >= 6);   // 空母と一緒に行くのは速い艦だけ。遅い艦は穴埋めへ
    const enemyAt = s => V.atSea(S, s, enemy(side));
    const reach = (us, s) => us.filter(u => pathTo(S, u, s, maxMove(u, 'raid')));
    if (side === 'J') {
      // ユーザー 12/31：東京の隣の海域を取られていたら取り返す。
      //   空母が連合軍より j_cvOut 隻以上多ければ、空母は国防圏の外へ攻めに出る（最大得点の海域か真珠湾）。
      //   それ以外（同数以下）は、空母もほかの艦も脅威度に合わせて国防圏に分散して守る
      const mine = carrierCount(S, 'J'), theirs = carrierCount(S, 'A');
      const reachable = s => reach(cv, s).length > 0;
      let target = null;
      const lost = TOKYO_RING.filter(s => S.ctrl[s] === 'A' && reachable(s)).sort((a, b) => seaWorth(S, b, K) - seaWorth(S, a, K));
      if (lost.length) target = lost[0];                       // 取られた東京の隣を取り返す
      else if (mine - theirs >= K.j_cvOut) {                    // 国防圏の外へ攻める
        const cand = SEA_IDS.filter(s => !J_KEY.includes(s) && (SEAS[s].J >= 2 || s === 'HAW') && reachable(s))
          .sort((a, b) => (enemyAt(b).length ? 1 : 0) - (enemyAt(a).length ? 1 : 0) || seaWorth(S, b, K) - seaWorth(S, a, K));
        if (cand.length) target = cand[0];
      }
      if (target && pow(S, cv.map(u => u.id), 'day') >= K.j_raidMinAir)
        for (const u of cv.concat(fast)) { const p = pathTo(S, u, target, maxMove(u, 'raid')); if (p) moves[u.id] = p; }
      // 残りの艦（攻めない時は空母も）は、脅威度に合わせて国防圏へ
      defendRaid(S, K, units.filter(u => u.type === 'ship' && !moves[u.id] && !(V.isCarrier(u) && V.effAir(u) <= 0) && !(!V.isCarrier(u) && !K.j_slowRaid && u.speed < 6)), moves);
      return { moves };
    }
    // 連合軍
    // a_intercept = 1：日本が来た海域へ、値打ちの高い海域から、勝てる所だけ集中して迎撃する（ユーザー 12/31）。
    //   空には空母の航空、海には砲で、それぞれ日本の a_icRatio 倍以上（同数以上）になる時だけ送る。0 なら前のまま
    if (K.a_intercept) {
      const free = () => units.filter(u => !moves[u.id] && u.type === 'ship');
      const seas = SEA_IDS.filter(s => enemyAt(s).length).sort((a, b) => seaWorth(S, b, K) - seaWorth(S, a, K));
      for (const s of seas) {
        const en = enemyAt(s).map(u => u.id);
        const jAir = pow(S, en, 'day'), jGun = pow(S, en, 'night');
        const have = V.atSea(S, s, side).map(u => u.id), pick = [];
        const now = kind => pow(S, have.concat(pick.map(u => u.id)), kind);
        for (const u of free().filter(x => V.isCarrier(x) && V.effAir(x) > 0 && pathTo(S, x, s, maxMove(x, 'raid'))).sort((a, b) => V.effAir(b) - V.effAir(a))) {
          if (now('day') >= jAir * K.a_icRatio) break; pick.push(u);
        }
        for (const u of free().filter(x => !V.isCarrier(x) && !pick.includes(x) && pathTo(S, x, s, maxMove(x, 'raid'))).sort((a, b) => V.effGun(b) - V.effGun(a))) {
          if (now('night') >= jGun * K.a_icRatio) break; pick.push(u);
        }
        if (now('day') >= jAir * K.a_icRatio && now('night') >= jGun * K.a_icRatio)
          for (const u of pick) moves[u.id] = pathTo(S, u, s, maxMove(u, 'raid'));
      }
      return { moves };
    }
    // 連合軍
    if (ph === 'save') {
      // 空母は日本の空母がいない海域だけ。巡洋艦は日本の哨戒海域へ（得点を削る）
      const jcvAt = s => enemyAt(s).some(u => V.isCarrier(u));
      for (const u of cv) {
        const seas = SEA_IDS.filter(s => enemyAt(s).some(x => x.mode === 'patrol') && !jcvAt(s) && pathTo(S, u, s, maxMove(u, 'raid')))
          .sort((a, b) => seaWorth(S, b, K) - seaWorth(S, a, K));
        if (seas.length) moves[u.id] = pathTo(S, u, seas[0], maxMove(u, 'raid'));
      }
      if (K.a_cruiserDeny) for (const u of units.filter(x => !V.isCarrier(x) && x.gun <= 1)) {
        const seas = SEA_IDS.filter(s => enemyAt(s).some(x => x.mode === 'patrol') && pathTo(S, u, s, maxMove(u, 'raid')))
          .sort((a, b) => seaWorth(S, b, K) - seaWorth(S, a, K));
        if (seas.length) moves[u.id] = pathTo(S, u, seas[0], maxMove(u, 'raid'));
      }
      fillRaid(S, side, K, units, moves);
      return { moves };
    }
    // 反攻: 日本の空母と消耗戦（ガイド）。いなければ高い得点の日本の哨戒海域へ
    let best = null;
    for (const s of SEA_IDS) {
      const en = enemyAt(s); if (!en.length) continue;
      const r = reach(cv, s); if (!r.length) continue;
      const jcv = en.filter(u => V.isCarrier(u)).length;
      const sc = jcv * 3 + seaWorth(S, s, K) * 2 - bestPow(S, en.map(u => u.id)) * 0.3;
      if (!best || sc > best.sc) best = { s, sc };
    }
    if (best) for (const u of cv.concat(fast)) { const p = pathTo(S, u, best.s, maxMove(u, 'raid')); if (p) moves[u.id] = p; }
    fillRaid(S, side, K, units, moves);
    return { moves };
  };

  H.sub = (S, side, d, K) => { // 敵の艦が一番値打ちのある海域へ（x_subMode で変えられる）
    let best = null;
    for (const s of SEA_IDS) {
      const en = V.atSea(S, s, enemy(side)).filter(u => u.type === 'ship' || u.type === 'amph');
      const v = K.x_subMode === 1 ? en.filter(u => V.isCarrier(u)).length : K.x_subMode === 2 ? en.filter(u => u.mode === 'patrol').length : en.reduce((a, u) => a + value(u), 0);
      if (v > 0 && (!best || v > best.v)) best = { s, v };
    }
    return best ? { sea: best.s } : { none: true };
  };
  H.subAttack = (S, side, d) => {
    const t = d.targets.map(id => U(S, id)).sort((a, b) => value(b) - value(a));
    return { target: t[0].id };
  };

  // ---------- 戦い ----------
  function sides(S, sea, side) {
    return { me: V.atSea(S, sea, side).map(u => u.id), them: V.atSea(S, sea, enemy(side)).map(u => u.id) };
  }
  H.daynight = (S, side, d, K) => { // 戦いに加わっている駒だけで比べる
    const me = side === 'J' ? d.J : d.A;
    // 夜は船、飛行機は昼（ユーザーの指示 12/30）
    if (pow(S, me, 'day') > 0) return { choice: 'day' }; // 飛行機があれば昼
    return { choice: 'night' }; // それ以外は夜
  };
  H.nightCarriers = (S, side, d, K) => ({ fire: K.x_fireCarriers ? d.carriers.slice() : [] });
  H.kamikaze = () => ({ ids: [] }); // ガイドに書いていない

  // 撃つ相手: 昼は空母から、夜は強い艦から。沈めるのに要る分だけ集めて次へ
  H.attack = (S, side, d, K) => {
    let tg = d.targets.slice();
    if (d.kind === 'night') {
      const legal = d.defFiring.filter(id => tg.includes(id));
      const ships = tg.filter(id => U(S, id).type === 'ship');
      tg = legal.length ? legal : ships.length ? ships : tg;
    }
    const prio = K.x_plan2 ? (u => value(u) * ((V.isCarrier(u) || u.type === 'air') ? K.x_tAir : K.x_tShip))   // 狙う重み（ユーザー 12/31）
      : (u => (d.kind === 'day' ? (V.isCarrier(u) ? 100 + V.effAir(u) * 10 : 0) : 0) + value(u) - (u.type === 'air' && d.kind === 'day' ? 5 : 0));
    tg.sort((a, b) => prio(U(S, b)) - prio(U(S, a)));
    const exp = {}; const assign = {};
    const atk = d.attackers.map(id => U(S, id)).sort((a, b) => shots(b, d.kind) - shots(a, d.kind));
    for (const a of atk) {
      const optional = d.kind === 'night' && V.isCarrier(a) && !d.must.includes(a.id);
      if (optional && !K.x_fireCarriers) continue; // 夜に空母の砲撃を使うかはつまみ
      let t = tg.find(id => (exp[id] || 0) < need(U(S, id)) * K.x_overkill) || tg[0];
      if (!t) continue;
      assign[a.id] = t;
      exp[t] = (exp[t] || 0) + shots(a, d.kind) * hitDmg(S, a, U(S, t), d.kind);
    }
    return { assign };
  };
  const shots = (a, kind) => (kind === 'day' ? V.effAir(a) : a.type === 'sub' ? 1 : V.effGun(a));
  const need = u => (u.type === 'air' ? u.armor - u.dmg : u.armor - u.dmg + 1);
  function hitDmg(S, a, t, kind) {
    let b = false;
    if (t.type !== 'air') b = kind === 'day' ? (a.type === 'ship' && a.airB) : V.gunBonus(S, a);
    return (b ? 2 : 1) / 6 * 3.5;
  }

  // 速さごとに組を分ける（8.32）。速い組は遅い追っ手から逃げられる
  const bySpeed = (S, ids) => { const m = {}; for (const id of ids) { const v = V.speedOf(U(S, id)); (m[v] = m[v] || []).push(id); } return Object.keys(m).sort((a, b) => b - a).map(k => m[k]); };
  H.retreat = (S, side, d, K) => {
    const { me, them } = sides(S, d.sea, side);
    const mine = bestPow(S, me), theirs = bestPow(S, them);
    if ((S.rounds || 0) >= K.x_maxRounds) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] };
    // 相手が飛行機（空母・航空隊）だけで、こちらに飛行機がない時は、すぐ退く（ユーザーの指示 12/30）
    const isPlane = id => U(S, id).type === 'air' || V.isCarrier(U(S, id));
    if (them.length && them.every(isPlane) && !me.some(isPlane)) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] };
    // 相手の飛行機（航空の力）が自分より多ければ、すぐ退く（ユーザーの指示 12/30）
    if (pow(S, them, 'day') > 0 && flee(pow(S, them, 'day'), pow(S, me, 'day'), K.x_retAir)) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] };
    // 相手の船（砲撃の力）が自分より多ければ、すぐ退く（ユーザーの指示 12/30）
    if (pow(S, them, 'night') > 0 && flee(pow(S, them, 'night'), pow(S, me, 'night'), K.x_retShip)) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] };
    if (theirs === 0 && mine === 0) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] }; // どちらも撃てない
    if (flee(theirs, mine, K.x_retreat)) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] };
    if (mine === 0) return { retreat: true, groups: d.units.length ? (K.x_split ? bySpeed(S, d.units) : [d.units]) : [] };
    return { retreat: false };
  };
  H.pursue = H.pursueNext = (S, side, d, K) => {
    const assign = {};
    if ((S.rounds || 0) >= K.x_maxRounds) return { assign };
    d.groups.forEach((g, i) => {
      const gp = bestPow(S, g);
      const can = d.pursuers.filter(id => assign[id] === undefined && V.speedOf(U(S, id)) >= d.groupSpeed[i]);
      if (!can.length) return;
      if (bestPow(S, can) >= K.x_pursue * gp) for (const id of can) assign[id] = i;
    });
    return { assign };
  };
  H.split = (S, side, d, K) => { const g = bySpeed(S, d.group); return K.x_split && g.length > 1 ? { groups: g } : {}; };   // 8.42
  H.airRaid = (S, side, d, K) => { // 一番値打ちのある港へ全部
    let best = null;
    for (const p of d.ports) {
      const v = V.inPort(S, p, enemy(side)).reduce((a, u) => a + value(u), 0);
      if (!best || v > best.v) best = { p, v };
    }
    const assign = {};
    if (!K.x_raidSplit) { for (const c of d.carriers) assign[c] = best.p; return { assign }; }
    // 値打ちの高い港から、沈めるのに要る分ずつ空母を割り当てる（9.13）。港の艦は2倍の損害で沈む（9.23）
    const ports = d.ports.map(p => ({ p, v: V.inPort(S, p, enemy(side)).reduce((a, u) => a + value(u), 0),
      need: V.inPort(S, p, enemy(side)).reduce((a, u) => a + (u.type === 'air' ? u.armor - u.dmg : u.type === 'amph' ? u.armor - u.dmg + 1 : 2 * u.armor - u.dmg + 1), 0), got: 0 }))
      .sort((a, b) => b.v - a.v);
    const cvs = d.carriers.map(id => U(S, id)).sort((a, b) => V.effAir(b) - V.effAir(a));
    for (const c of cvs) {
      const t = ports.find(x => x.got < x.need) || ports[0];
      assign[c.id] = t.p; t.got += V.effAir(c) * 2 * (1 / 6) * 3.5 * 2;   // 2ラウンド分の見込み
    }
    return { assign };
  };
  H.land = (S, side, d, K) => { // 狙いの敵の基地へ上陸
    const land = {};
    const targets = amphTargets(S, side, K);
    const used = {};
    // 一つの敵の基地に2つずつ送る。1つ目が侵攻して基地を取り、2つ目はそのまま基地に残って守る（13.41・13.42、ユーザー 12/31「いれろよ」）
    for (const id of d.units) {
      if (side === 'J' && d.ports.includes('TRK') && S.own.TRK === 'J' && !amphIn(S, 'TRK', 'J').length && !used.TRK) { land[id] = 'TRK'; used.TRK = 1; continue; }   // トラックの守備隊が先
      const p = (side === 'J' && d.ports.includes('MID') && S.own.MID === 'A' && (used.MID || 0) < 2 ? 'MID' : null)
        || d.ports.find(p => S.own[p] === enemy(side) && (used[p] || 0) < 2 && targets.includes(p))
        || d.ports.find(p => S.own[p] === enemy(side) && (used[p] || 0) < 2);
      if (p) { land[id] = p; used[p] = (used[p] || 0) + 1; continue; }
      // 侵攻しない上陸部隊は、守る者のいない味方の基地に上陸して守る（13.3・13.41 の例外）。日本はトラック・ミッドウェー・マーシャルを先に
      const free = q => S.own[q] === side && !PORTS[q].major ? true : (side === 'J' && q === 'TRK' && S.own[q] === 'J');
      const pref = garList(S, side).concat(d.ports);
      const g = pref.find(q => d.ports.includes(q) && free(q) && !amphIn(S, q, side).length && !used[q]);
      if (g) { land[id] = g; used[g] = 1; }
    }
    return { land };
  };
  H.area = (S, side, d) => ({ sea: d.seas[0] });

  const API = { decide, DEF };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else G.VITP_AI = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
