function ufUsesVictory(scenario, id) {
  return !!scenario && ((scenario.victoryPresets && (scenario.victoryPresets.includes(id) || (id === 'C' && scenario.victoryPresets.includes('O')))) ??
    ((scenario.victoryPreset || scenario.id) === id));
}

/* ============================================================
 * Up Front シナリオデータ
 *
 * 各シナリオの兵士編成 (使用カード番号), 勝利条件, 手札枚数,
 * デッキサイクル数, 開始時地形配置などを定義する。
 * 歩兵専用; AFV/IG/砲兵を含むシナリオは別ファイルで管理する。
 * ============================================================ */
(function (global) {
  'use strict';

  /**
   * シナリオA「パトロール」
   *   双方が斥候/前哨戦闘を行う基本シナリオ。
   *   - ソ連 : Rus 1-12 (12名)
   *   - ドイツ: Ger 1-10 (10名)
   *   - 米軍 : US  1-15 (15名)
   *   勝利条件: 制限時間切れ時に勝利点の多い側 (§16.4)
   *   崩壊判定: §16.5 自軍の半数を超える損害で負け
   */
  const SCENARIO_A_PATROL = {
    id: 'A',
    name: 'パトロール',
    description: '斥候同士の遭遇戦。両軍は互いに前進し、相対距離を詰めて勝利点を稼ぐ。',
    factions: {
      ger: { soldierRange: [1, 10] },
      rus: { soldierRange: [1, 15] },
      us:  { soldierRange: [1, 12] },
      jpn: { soldierRange: [1, 13] },
      uk:  { soldierRange: [1, 10] },
      // images/シナリオ/Scenario A.gif のとおり
      fra: { soldierRange: [1, 12] },
      ita: { soldierRange: [1, 18] },
      fin: { soldierRange: [1, 9] },
    },
    // §3.6 / §4.1 先攻陣営
    firstPlayer: 'ger',
    // §16.3 制限時間 (山札サイクル数)
    deckCycles: 3,
    // §3.5 国籍別手札枚数 (シナリオによる例外なし)
    handLimits: { ger: 5, us: 6, rus: 4 },
    // §3.6 開始地形配置: 規定なし(プレイヤーが手札の地形カードを配置)
    initialTerrain: null,
    // 勝利条件 (§16.42 達成型):
    //   相対距離 4 以内 / 侵入されていない自軍グループ /
    //   ピン状態でない兵士が 4 名以上 / その兵士たちへの射撃力を
    //   減じることのできる地形 にいる ことを満たせば勝ち
    victory: {
      type: 'reachAndHold',
      minSoldiers: 4,
      maxRelativeRange: 4,      // この値「以下」を達成
      requireProtectiveTerrain: true,
      requireNotInfiltrated: true,
    },
    // シナリオAでは「トーチカ」「地雷原」を使用しない → 引かれたら「平地」として扱う
    treatAsPlain: ['PILLBOX', 'MINEFIELD'],
    // §16.1 デッキ改変:
    //   判定用 (RNC/RPC) として引かれて捨て札になった、もしくは
    //   手札から捨てるか RNC/RPC に使った最初の 5 枚の
    //   「建物 (BUILDINGS)」カードはゲームから完全に除去する。
    //   (除去後、残り 3 枚の建物カードは地形カードとして使用できる)
    deckRemovals: [
      { type: 'BUILDINGS', count: 5, trigger: 'firstDiscard' },
    ],
  };

  /**
   * シナリオB「市街戦」
   *   建物占拠がVPの鍵。森林4枚除去、特殊地形はCower扱い。
   */
  const SCENARIO_B_CITY = {
    id: 'B',
    name: '市街戦',
    description: '市街での戦闘。建物の占拠がVPの鍵。',
    factions: {
      ger: { soldierList: [1,2,3,4,6,9,10,17,18,22], dc: true },
      rus: { soldierList: [2,3,4,5,6,7,8,9,11,12,15,22,23,24,26], dc: true },
      us:  { soldierList: [1,2,3,4,5,6,7,8,9,11,21,22], dc: true },
      jpn: { soldierList: [1,2,3,4,5,6,7,8,9,10,18,19,20], dc: true },
      uk:  { soldierList: [1,2,3,4,5,6,7,16,17,18], dc: true },
      // images/シナリオ/Scenario B.gif のとおり
      fra: { soldierList: [2,3,4,5,6,7,8,9,11,12,18,20,21], dc: true },
      ita: { soldierList: [2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,23,24], dc: true },
      fin: { soldierList: [1,2,3,4,5,6,7,17,22], dc: true },
    },
    firstPlayer: 'ger',
    deckCycles: 3,
    handLimits: { ger: 5, us: 6, rus: 4, jpn: 4, uk: 5 },
    initialTerrain: null,
    // 建物占拠兵のみ領土VP。時間切れ時VP多い側勝利。
    victory: {
      type: 'vpCount',
      requireBuildingsForTerritorial: true,
    },
    // 特殊地形はCower(非機能)扱い
    treatAsPlain: ['PILLBOX','MINEFIELD','MARSH'],
    // 森林4枚除去
    deckRemovals: [
      { type: 'WOODS', count: 4, trigger: 'firstDiscard' },
    ],
  };

  /**
   * シナリオC「要塞強襲」
   *   攻撃側が防御側トーチカを破壊する非対称シナリオ。
   */
  const SCENARIO_C_ASSAULT = {
    id: 'C',
    name: '要塞強襲',
    description: '攻撃側が防御側のトーチカを破壊せよ。',
    asymmetric: true,
    attackerRole: 'player',
    factions: {
      ger: { soldierList: [1,3,4,5,6,9,10,14,17,24], dc: true },
      rus: { soldierList: [3,5,6,9,11,14,16,17,19,20,22,23,24,25,26], dc: true },
      us:  { soldierList: [1,2,3,4,5,6,7,8,9,12,16,25], dc: true },
      jpn: { soldierList: [1,2,4,5,6,7,8,9,10,12,16,17,18], dc: true },
      uk:  { soldierList: [1,3,4,5,6,9,10,14,17,22], dc: true },
      // images/シナリオ/Scenario C.gif のとおり
      fra: { soldierList: [1,2,3,4,5,6,7,8,9,10,11,12,14,17], dc: true },
      ita: { soldierList: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,26], dc: true },
      fin: { soldierList: [1,2,3,4,5,6,9,14,22], dc: true },
    },
    defenderFactions: {
      ger: { soldierList: [3,4,5,8,9,10,23,24] },
      rus: { soldierList: [1,2,4,5,6,7,9,10,11,14,15,24,25] },
      us:  { soldierList: [1,2,3,4,5,6,7,8,10,12] },
      jpn: { soldierList: [4,5,6,7,8,11,12,13,21,25,27] },
      uk:  { soldierList: [1,4,5,6,7,9,12,22] },
      fra: { soldierList: [1,3,4,5,6,8,9,10,19,22] },
      ita: { soldierList: [1,3,5,6,7,9,10,11,12,13,14,15,16,19,22] },
      fin: { soldierList: [2,5,8,10,12,23,26] },
    },
    firstPlayer: 'attacker',
    deckCycles: 3,
    handLimits: { ger: 5, us: 6, rus: 4, jpn: 4, uk: 5 },
    // C.1 防御側はシナリオ開始前にトーチカをグループBに配置
    initialTerrain: {
      defender: [{ groupName: 'B', type: 'PILLBOX' }],
    },
    victory: {
      type: 'pillboxClear',
      description: '攻撃側はトーチカ内の人格カード全滅または放棄で勝利',
    },
    // C.2 攻撃側保有時の地雷原/狙撃兵はCower扱い、湿地は全てCower扱い
    treatAsPlainAttacker: ['MINEFIELD','SNIPER'],
    treatAsPlain: ['MARSH'],
    deckRemovals: [
      { type: 'STREAM', count: 1, trigger: 'firstDiscard' },
      { type: 'BUILDINGS', count: 4, trigger: 'firstDiscard' },
    ],
  };

  /**
   * シナリオD「後衛戦」
   *   攻撃側が防御側を圧迫する非対称シナリオ。
   */
  const SCENARIO_D_REARGUARD = {
    id: 'D',
    name: '後衛戦',
    description: '攻撃側が防御側の後衛部隊を突破する。',
    asymmetric: true,
    attackerRole: 'player',
    factions: {
      ger: { soldierList: [2,3,4,5,6,7,8,9,10,18,22,23,25] },
      rus: { soldierList: [3,4,5,6,7,8,9,10,11,12,19,20,23,24,25,26,27,28] },
      us:  { soldierList: [1,2,4,5,6,7,8,9,10,11,12,17,19,24,28] },
      jpn: { soldierList: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,23] },
      uk:  { soldierList: [1,3,4,5,6,7,9,10,15,19,22,23,25] },
      // images/シナリオ/Scenario D.gif のとおり
      fra: { soldierList: [2,3,4,5,6,7,8,9,10,11,12,19,20,21,23,25] },
      ita: { soldierList: [2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,23,24,25] },
      fin: { soldierList: [2,3,4,5,8,10,19,21,22,23,25] },
    },
    defenderFactions: {
      ger: { soldierList: [2,4,6,8,9,10,12,23] },
      rus: { soldierList: [2,3,4,5,6,7,12,13,14,23,24,25,26] },
      us:  { soldierList: [3,4,6,7,8,9,17,18,20,27] },
      jpn: { soldierList: [1,2,3,4,5,6,7,8,10,18,20] },
      uk:  { soldierList: [3,4,5,9,15,17,21,22] },
      fra: { soldierList: [2,3,4,6,7,8,9,10,20,21] },
      ita: { soldierList: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18] },
      fin: { soldierList: [3,9,10,15,23,24,26] },
    },
    firstPlayer: 'attacker',
    deckCycles: 3,
    handLimits: { ger: 5, us: 6, rus: 4, jpn: 4, uk: 5 },
    initialTerrain: null,
    victory: {
      type: 'reducedDefender',
      attackerMinSoldiers: 5,
      attackerRange: 5,
      requireProtectiveTerrain: true,
    },
    // D.1 攻撃側保有時の狙撃兵はCower扱い、D.2 トーチカ・地雷原はCower扱い
    treatAsPlainAttacker: ['SNIPER'],
    treatAsPlain: ['PILLBOX','MINEFIELD'],
    deckRemovals: [
      { type: 'BUILDINGS', count: 4, trigger: 'firstDiscard' },
    ],
  };

  const SCENARIO_SURPRISE = {
    id: 'S3',
    name: '奇襲',
    description: '守備側は山札から先に出た建物3枚に展開してから対局を始める。',
    asymmetric: true,
    onlyFactions: ['jpn', 'uk'],
    factions: {
      jpn: { soldierRange: [1, 14] },
      uk: { soldierRange: [1, 11] },
    },
    firstPlayer: 'attacker',
    defenderInitialBuildings: 3,
    deckCycles: 3,
    victory: {
      type: 'buildingParity',
      description: '攻撃側は建物を1枚以上占領し、占領枚数で守備側に並ぶか上回れば勝ち。山札3巡まで守れば守備側の勝ち。',
    },
  };

  const SCENARIOS = {
    A: SCENARIO_A_PATROL,
    B: SCENARIO_B_CITY,
    C: SCENARIO_C_ASSAULT,
    D: SCENARIO_D_REARGUARD,
    S3: SCENARIO_SURPRISE,
  };

  /**
   * シナリオから 1 陣営の兵士カード番号配列を取り出す。
   * role='attacker'|'defender' を指定すれば非対称シナリオの defenderFactions を参照
   */
  /** このシナリオで、この国・役割の部隊に爆薬があるか（部隊表の dc: true） */
  function hasDemo(scenario, factionKey, role) {
    if (!scenario) return false;
    const f = (role === 'defender' && scenario.defenderFactions && scenario.defenderFactions[factionKey])
      || (scenario.factions && scenario.factions[factionKey]);
    return !!(f && f.dc);
  }
  function getSoldierNumbers(scenario, factionKey, role) {
    if (!scenario) return [];
    let f;
    if (role === 'defender' && scenario.defenderFactions && scenario.defenderFactions[factionKey]) {
      f = scenario.defenderFactions[factionKey];
    } else {
      f = scenario.factions && scenario.factions[factionKey];
    }
    if (!f) return [];
    if (f.soldierList) return f.soldierList.slice();
    if (f.soldierRange) {
      const [lo, hi] = f.soldierRange;
      const out = [];
      for (let i = lo; i <= hi; i++) out.push(i);
      return out;
    }
    return [];
  }

  /**
   * シナリオから 1 陣営のユニットカード(state.groups[].cards 用)を生成する。
   * UI 側の makeCard と同じ形式 (id, img, imgBack)。
   */
  function buildUnitCards(scenario, factionKey, role) {
    const fac = (global.FACTIONS || {})[factionKey];
    if (!fac) return [];
    const enc = global.encPath || (s => s);
    const nums = getSoldierNumbers(scenario, factionKey, role);
    return nums.map(num => {
      if (typeof global.makeCardWithMeta === 'function') return global.makeCardWithMeta(factionKey, num);
      // ソ連は番号により prefix が異なる (russian/Rus)
      let prefix = fac.prefix;
      let dir = fac.dir;
      if (factionKey === 'rus') {
        prefix = num <= 30 ? 'russian' : 'Rus';
      }
      return {
        id: `${prefix} ${num}`,
        img:     enc(`${dir}/${prefix} ${num}f.gif`),
        imgBack: enc(`${dir}/${prefix} ${num}b.gif`),
      };
    });
  }

  /**
   * 初期グループ分割: 兵士配列を A〜D の最大 4 グループに分配する。
   * §3.2 各グループ最少 2 名 / 最大 10 名
   * 配分は均等優先 (端数は若いグループへ)。
   */
  function distributeIntoGroups(unitCards) {
    const N = unitCards.length;
    if (N === 0) return [];
    // できるだけ 4 グループ, 各グループ 2 以上 / 10 以下
    let groupCount = Math.min(4, Math.floor(N / 2));
    if (groupCount < 1) groupCount = 1;
    // 1 グループあたりが 10 を超えるなら グループ数を増やす(最大 4)
    while (Math.ceil(N / groupCount) > 10 && groupCount < 4) groupCount++;
    const groups = [];
    const base = Math.floor(N / groupCount);
    let extra = N - base * groupCount;
    let idx = 0;
    const NAMES = ['A', 'B', 'C', 'D'];
    for (let g = 0; g < groupCount; g++) {
      const size = base + (extra > 0 ? 1 : 0);
      if (extra > 0) extra--;
      const cards = unitCards.slice(idx, idx + size);
      idx += size;
      groups.push({
        name: NAMES[g],
        cards,
        distance: 0,
        terrain: [],
        actions: [],
        _faction: null, // 呼び出し側で設定
      });
    }
    return groups;
  }

  /**
   * シナリオ + 陣営キーから 完全な初期グループ配列を作る。
   * state.groups.player / state.groups.ai に直接代入できる形式。
   */
  function buildInitialGroups(scenario, factionKey, role) {
    const units = buildUnitCards(scenario, factionKey, role);
    const groups = distributeIntoGroups(units);
    groups.forEach(g => { g._faction = factionKey; });
    return groups;
  }

  // ===== AI 用の賢い編成 ============================================

  function isFlameDef(def) { return !!(def && def.weaponCat && def.weaponCat.indexOf('火炎放射器') === 0); }
  function isCrewWeaponDef(def) {
    return !!(def && def.needsCrew);
  }
  function isLeaderDef(def) {
    return !!(def && def.leader && def.leader.trim().length > 0);
  }

  function getSoldierDefByNum(factionKey, num) {
    const list = (global.SOLDIER_CARDS && global.SOLDIER_CARDS[factionKey]) || [];
    return list.find(s => s.num === num) || null;
  }

  /**
   * 賢い AI 編成:
   *   - グループ数 = round(N / 5) を 2..4 に丸め (デフォルト 2 グループ以上)
   *   - リーダー(分隊長/副分隊長/コミッサール等)を別グループへ分散
   *   - 各クルー操作兵器に同グループのアシスタントを割当
   *   - 残りはサイズが揃うように分配
   * 戻り値: state.groups.{player|ai} に直接代入できる配列
   *         各グループは crewPairs (主番号→副番号) を含む
   */
  function _buildGroupsWaveOrSplit(scenario, factionKey, role, mode) {
    const units = buildUnitCards(scenario, factionKey, role);
    const N = units.length;
    // シナリオA: モラル4以上を勝利目標グループに、残りを火力支援グループに
    if (scenario && scenario.id === 'A' && N >= 6) {
      const enriched = units.map(u => {
        const m = String(u.id).match(/(\d+)\s*$/);
        const num = m ? parseInt(m[1], 10) : null;
        const def = getSoldierDefByNum(factionKey, num);
        return { unit: u, num, def, morale: def ? (parseInt(def.morale, 10) || 0) : 0, leader: isLeaderDef(def), crew: isCrewWeaponDef(def) };
      });
      // 勝利グループA: モラル降順で最大5名（リーダー優先）
      enriched.sort((a, b) => {
        if (a.leader !== b.leader) return a.leader ? -1 : 1;
        return b.morale - a.morale;
      });
      const victorySize = Math.min(5, Math.max(4, Math.floor(N / 2)));
      const victory = enriched.slice(0, victorySize);
      const support = enriched.slice(victorySize);
      // 支援の兵が 7人以上なら、1グループ 6人までになるように B・C（・D）に分ける。
      //   大きいグループは 1人ピン状態になると全体が動けず、回復カードは 1〜2人のものが多いため
      const supportGroups = mode === 'wave' ? 1 : Math.min(3, Math.max(1, Math.ceil(support.length / 6)));
      const NAMES2 = ['A', 'B', 'C', 'D'].slice(0, 1 + supportGroups);
      const groups2 = NAMES2.map((nm, gi) => ({
        name: nm, cards: [], distance: 0, terrain: [], actions: [], _faction: factionKey, crewPairs: {},
      }));
      victory.forEach(e => addCard(groups2[0], e));
      // クルー兵器の持ち主を先に各グループへ分け、残りは人数の少ないグループへ（クルーの助手は後で同じグループ内から割り当てる）
      const sg = groups2.slice(1);
      const smallest = () => sg.reduce((a, b) => (b.cards.length < a.cards.length ? b : a));
      support.filter(e => e.crew).forEach(e => addCard(smallest(), e));
      support.filter(e => !e.crew).forEach(e => addCard(smallest(), e));
      // 各グループ内のクルー兵器にアシスタントを割当
      groups2.forEach(g => {
        g.cards.forEach((card, ci) => {
          const e = enriched.find(x => x.unit === card);
          if (!e || !e.crew) return;
          const candidate = g.cards.find((c2, ci2) => {
            if (ci2 === ci) return false;
            const e2 = enriched.find(x => x.unit === c2);
            if (!e2) return false;
            if (e2.crew) return false;
            return true;
          });
          if (candidate) {
            const ownerNum = e.num;
            const assistNum = candidate.num != null ? candidate.num : extractNum(candidate);
            g.crewPairs[ownerNum] = assistNum;
          }
        });
      });
      return groups2;
    }
    if (N === 0) return [];

    // グループ数とサイズ:
    //   勝利条件達成のため 最低 1 グループは 4 人以上必要 (シナリオA §16.42)。
    //   グループ数候補からランダムに選ぶ (常に 1 グループは 4+ になるよう調整)。
    let groupCount;
    let groupSizes;
    {
      // 候補: 2 / 3 グループ。N から各サイズ案を作る。
      const candidates = [];
      // 2 グループ案
      if (N >= 4) {
        // 5-5, 4-6, 6-4 等 のうち偏りを抑えた組
        for (let a = Math.max(2, Math.ceil(N/2)); a <= Math.min(10, N - 2); a++) {
          const b = N - a;
          if (b >= 2 && b <= 10) candidates.push([a, b]);
        }
      }
      // 3 グループ案 (どれか 1 つは 4 以上)
      if (N >= 6) {
        for (let a = 4; a <= Math.min(10, N - 4); a++) {
          // 残りを 2 分割 (各 2 以上)
          const rem = N - a;
          for (let b = 2; b <= Math.min(10, rem - 2); b++) {
            const c = rem - b;
            if (c >= 2 && c <= 10) candidates.push([a, b, c]);
          }
        }
      }
      // 1 グループ全員 (極小編成)
      if (N >= 2 && N <= 10) candidates.push([N]);
      // 4 人以上を含むものに限定
      // 人海戦術: 2グループの分け方だけ。小分け: 1グループ 6人まで（大きいグループは 1人ピン状態で全体が動けない）
      let cands = candidates;
      if (mode === 'wave') { const two = candidates.filter(arr => arr.length === 2); if (two.length) cands = two; }
      const valid6 = mode === 'wave' ? [] : cands.filter(arr => arr.some(x => x >= 4) && arr.every(x => x <= 6));
      const valid = valid6.length ? valid6 : cands.filter(arr => arr.some(x => x >= 4));
      const pool = valid.length ? valid : cands;
      groupSizes = pool[Math.floor(Math.random() * pool.length)];
      groupCount = groupSizes.length;
    }

    const NAMES = ['A','B','C','D'];
    const groups = [];
    for (let g = 0; g < groupCount; g++) {
      groups.push({
        name: NAMES[g], cards: [], distance: 0,
        terrain: [], actions: [], _faction: factionKey,
        crewPairs: {},
      });
    }

    // unit に def を取り出し
    const enriched = units.map(u => {
      const m = String(u.id).match(/(\d+)\s*$/);
      const num = m ? parseInt(m[1], 10) : null;
      const def = getSoldierDefByNum(factionKey, num);
      return { unit: u, num, def, leader: isLeaderDef(def), crew: isCrewWeaponDef(def) };
    });

    // 各グループの目標サイズ (groupSizes) に従って配置する。
    // 残席が 0 のグループには入れない。
    function pickAvailable(skip) {
      // 残席のあるグループ内で最も空きが大きいものを返す
      let best = -1, bestRoom = -1;
      for (let i = 0; i < groupCount; i++) {
        if (skip && skip.has(i)) continue;
        const room = groupSizes[i] - groups[i].cards.length;
        if (room > 0 && room > bestRoom) { bestRoom = room; best = i; }
      }
      return best;
    }

    // 1. リーダーを別グループへ (1 つずつ別の空きグループへ)
    const leaders = enriched.filter(e => e.leader);
    leaders.forEach((e) => {
      const used = new Set(groups.map((g, gi) => g.cards.some(c => {
        const ee = enriched.find(x => x.unit === c);
        return ee && ee.leader;
      }) ? gi : -1).filter(x => x >= 0));
      let gi = pickAvailable(used);
      if (gi < 0) gi = pickAvailable(); // 全グループにリーダー配置済 → 空き優先
      if (gi < 0) return;
      addCard(groups[gi], e);
    });

    // 2. クルー兵器持ち (リーダー以外) を 残席優先で配布
    const crews = enriched.filter(e => e.crew && !e.leader);
    crews.forEach((e) => {
      const gi = pickAvailable();
      if (gi < 0) return;
      addCard(groups[gi], e);
    });

    // 3. 残り
    const rest = enriched.filter(e => !e.leader && !e.crew);
    rest.forEach((e) => {
      const gi = pickAvailable();
      if (gi < 0) return;
      addCard(groups[gi], e);
    });

    // 4. 各クルー兵器に同グループ内のアシスタント(非リーダー/非クルー)を割当
    groups.forEach((g, gi) => {
      // ピック済アシスタント番号セット
      const used = new Set();
      g.cards.forEach((card, ci) => {
        const e = enriched.find(x => x.unit === card);
        if (!e || !e.crew) return;
        // 同グループから assistant 候補を探す
        const candidate = g.cards.find((c2, ci2) => {
          if (ci2 === ci) return false;
          if (used.has(c2.num != null ? c2.num : extractNum(c2))) return false;
          const e2 = enriched.find(x => x.unit === c2);
          if (!e2) return false;
          // 別のクルー兵器でないこと, リーダーは可とする
          if (e2.crew) return false;
          return true;
        });
        if (candidate) {
          const ownerNum = e.num;
          const assistNum = candidate.num != null ? candidate.num : extractNum(candidate);
          g.crewPairs[ownerNum] = assistNum;
          used.add(assistNum);
        }
      });
    });

    return groups;
  }

  // ===== AI の作戦（ゲームの始めに 1回選ぶ） =====
  //   wave=人海戦術（2グループで押す） / split=小分け（1グループ 6人まで） /
  //   fireMove=火力と機動（真ん中に機関銃の大きなグループ、両側に小さな機動のグループ） /
  //   assault=突撃（モラル 4以上の兵のグループが止まらず前進し、残りが支援）
  const AI_STRATEGY_NAMES = { wave: '人海戦術', split: '小分け', fireMove: '火力と機動', assault: '突撃', hold: '守備' };

  function _enrichUnits(units, factionKey) {
    return units.map(u => {
      const m = String(u.id).match(/(\d+)\s*$/);
      const num = m ? parseInt(m[1], 10) : null;
      const def = getSoldierDefByNum(factionKey, num);
      return { unit: u, num, def, morale: def ? (parseInt(def.morale, 10) || 0) : 0, leader: isLeaderDef(def), crew: isCrewWeaponDef(def), flame: isFlameDef(def) };
    });
  }

  /** 国ごとの作戦の傾向（出やすくする作戦は重み 3倍） */
  const AI_STRATEGY_NATION = {
    rus: ['wave', 'assault'],    // ソ連: 人数が多い
    ger: ['fireMove'],           // ドイツ: 機関銃を中心に戦う
    us:  ['fireMove', 'split'],  // アメリカ: 火力が大きく、モラルの高い兵が少ない
    jpn: ['assault'],            // 日本: モラルの高い兵が多く、白兵戦が得意
    uk:  ['split', 'fireMove'],  // イギリス: 人数が少なめで、モラル 5の兵が多い
  };

  /** 部隊の中身・シナリオ・性格・国から作戦をくじで選ぶ */
  function chooseAIStrategy(scenario, enriched, style, factionKey) {
    const w = { wave: 1, split: 1 };
    if (enriched.length >= 5 && enriched.some(e => e.crew)) w.fireMove = 1;
    // 突撃: モラル 4以上の兵が 4人以上。さらに、突撃のグループになる兵（モラルの高い順に 6人まで）の白兵戦の値（CCV・武装時）の平均が 5以上
    //   （モラルが高くても白兵戦の値が低い国＝イギリスなどは、着いてから負けるので突撃を選ばない）
    const _elite = enriched.filter(e => e.morale >= 4).sort((a, b) => b.morale - a.morale).slice(0, 6);
    const _ccvArmed = e => parseInt(String((e.def && e.def.ccvFront) || '0').split('/')[0], 10) || 0;
    const _eliteCCV = _elite.length ? _elite.reduce((t, e) => t + _ccvArmed(e), 0) / _elite.length : 0;
    if (_elite.length >= 4 && _eliteCCV >= 5) w.assault = 1;
    if (scenario && scenario.id === 'A') { if (w.assault) w.assault *= 2; w.wave *= 2; } // 距離が勝利条件: 前へ出る作戦
    if (style === 'aggr') { if (w.assault) w.assault *= 2; w.wave *= 2; }
    if (style === 'def' && w.fireMove) w.fireMove *= 3;
    (AI_STRATEGY_NATION[factionKey] || []).forEach(k => { if (w[k]) w[k] *= 3; }); // 国の傾向
    const keys = Object.keys(w);
    const total = keys.reduce((t, k) => t + w[k], 0);
    let r = Math.random() * total;
    for (const k of keys) { r -= w[k]; if (r < 0) return k; }
    return keys[0];
  }

  function _newGroup(name, factionKey) {
    return { name, cards: [], distance: 0, terrain: [], actions: [], _faction: factionKey, crewPairs: {} };
  }
  /** 各クルー兵器に、同じグループの非クルー兵器の兵を助手として付ける */
  function _assignCrew(groups, enriched) {
    groups.forEach(g => {
      const used = new Set();
      g.cards.forEach((card, ci) => {
        const e = enriched.find(x => x.num === card.num);
        if (!e || !e.crew) return;
        const cand = g.cards.find((c2, ci2) => {
          if (ci2 === ci || used.has(c2.num)) return false;
          const e2 = enriched.find(x => x.num === c2.num);
          return e2 && !e2.crew;
        });
        if (cand) { g.crewPairs[e.num] = cand.num; used.add(cand.num); }
      });
    });
  }
  /** 兵を、人数の少ないグループへ順に入れる（指揮官は先に 1人ずつ別のグループへ） */
  function _spread(groups, list) {
    const smallest = () => groups.reduce((a, b) => (b.cards.length < a.cards.length ? b : a));
    const leaders = list.filter(e => e.leader), others = list.filter(e => !e.leader);
    leaders.forEach((e, k) => addCard(k < groups.length ? groups[k] : smallest(), e)); // 1人ずつ別のグループへ、余れば人数の少ないグループへ
    others.sort((a, b) => b.morale - a.morale).forEach(e => addCard(smallest(), e));
  }

  /** 移動と火力（全部の国共通。ユーザーの指示 2026-11-04）
   *  火力: 真ん中。クルー兵器・副分隊長・士気の低い兵で約半分。止まって撃つ
   *  移動: 分隊長・火炎放射器・士気の高い兵。火炎放射器と爆薬が両方あれば 2つに分ける（片方がやられても攻撃が続く）
   *  hasDemo: このシナリオでこの部隊に爆薬があるか。爆薬を持つ兵は uf_report_save.js で移動グループから選ぶ */
  function _formFireMove(enriched, factionKey, hasDemo, maneuverGoal = 0) {
    const N = enriched.length;
    const { GROUP_MIN, GROUP_MAX } = global.INFANTRY_RULES;
    const availableForFire = N - Math.min(maneuverGoal, N);
    const fireLimit = maneuverGoal ? (availableForFire >= GROUP_MIN ? Math.min(GROUP_MAX, availableForFire) : 0) : N;
    const fireSize = Math.min(fireLimit, GROUP_MAX, Math.max(3, Math.round(N / 2)));
    const isSL = e => !!(e.def && e.def.leader === '分隊長');
    const fire = [], pool = enriched.slice();
    const take = e => { pool.splice(pool.indexOf(e), 1); fire.push(e); };
    pool.filter(e => e.crew && !e.flame).slice(0, fireLimit).forEach(take);
    // 分隊長以外の指揮官は火力へ（指揮官のいないグループを作らない）。分隊長がいなければ最初の指揮官は移動へ残す
    const lds = pool.filter(e => e.leader && !isSL(e)).sort((a, b) => b.morale - a.morale);
    (enriched.some(isSL) ? lds : lds.slice(1)).slice(0, fireLimit - fire.length).forEach(take);
    // 残りは士気の低い兵から（士気の高い兵は撃たれる移動グループへ）
    pool.filter(e => !e.leader && !e.flame).sort((a, b) => a.morale - b.morale).forEach(e => { if (fire.length < fireSize) take(e); });
    const rest = pool;
    const nMan = rest.length === 0 ? 0 : ((hasDemo && rest.some(e => e.flame) && rest.length >= 4) ? 2 : 1);
    const fireG = _newGroup('B', factionKey); fireG._role = 'fire';
    fire.forEach(e => addCard(fireG, e));
    const man = [];
    for (let k = 0; k < nMan; k++) { const g = _newGroup(k === 0 ? 'A' : 'C', factionKey); g._role = 'maneuver'; man.push(g); }
    if (man.length) {
      rest.filter(e => e.flame).forEach(e => addCard(man[0], e));
      _spread(man, rest.filter(e => !e.flame));
    }
    const groups = nMan === 0 ? [fireG] : (nMan === 1 ? [man[0], fireG] : [man[0], fireG, man[1]]);
    groups.forEach((g, i) => { g.name = ['A', 'B', 'C', 'D'][i]; });
    return groups;
  }

  /** 突撃: モラル 4以上の兵をモラルの高い順に 4〜6人（指揮官がいなければモラルの一番高い指揮官を足す）で A、残りで支援（7人を超えれば 2つ） */
  function _formAssault(enriched, factionKey) {
    const elite = enriched.filter(e => e.morale >= 4).sort((a, b) => (b.morale - a.morale) || (b.leader - a.leader)).slice(0, 6);
    if (!elite.some(e => e.leader)) {
      const ld = enriched.filter(e => e.leader && elite.indexOf(e) < 0).sort((a, b) => b.morale - a.morale)[0];
      if (ld) elite.push(ld);
    }
    // 火炎放射器（相対距離5でだけ撃てる）は、前に出る突撃のグループへ
    enriched.filter(e => e.flame && elite.indexOf(e) < 0).forEach(e => elite.push(e));
    const rest = enriched.filter(e => elite.indexOf(e) < 0);
    const aG = _newGroup('A', factionKey); aG._role = 'assault';
    elite.forEach(e => addCard(aG, e));
    const nSup = rest.length > 7 ? 2 : (rest.length > 0 ? 1 : 0);
    const sup = [];
    for (let k = 0; k < nSup; k++) { const g = _newGroup(k === 0 ? 'B' : 'C', factionKey); g._role = 'support'; sup.push(g); }
    if (sup.length) _spread(sup, rest);
    return [aG].concat(sup);
  }

  /** AI のグループを作る（作戦を選び、各グループに役割 _role と作戦 _strategy を付ける）。style: AI の性格 */
  function buildAIGroupsSmart(scenario, factionKey, role, style, equipmentHolders = new Set()) {
    const _g = buildAIGroupsSmart0(scenario, factionKey, role, style, equipmentHolders);
    return _placeSpecialGroups(_pillboxFix(scenario, role, _g, factionKey), factionKey, scenario, role);
  }
  /** ずる版の「車両がある攻め側の流れ」の編成（ユーザーの指示 2026-12-03）
   *  1. 攻める側は、車両を含めて3グループにする（歩兵は車両を抜きにして、主力と火力の2グループ。2026-12-04）
   *  2. 車両は、端の D では相手に届きにくいので、B か C に置く。
   *     開始時（相対距離0）の火力で、歩兵の B より車両が強ければ B、そうでなければ C（歩兵の B はそのまま） */
  function _placeSpecialGroups(groups, factionKey, scenario, role) {
    try {
      if (!global.UF_ZURU || role === 'defender') return groups; // 通常版と守る側は今までどおり
      if (!groups || groups.length < 3 || groups.some(g => 'ABCD'.indexOf(g.name) < 0)) return groups;
      const defOfCard = c => getSoldierDefByNum(factionKey, c.num);
      const special = g => g.cards.length > 0 && g.cards.every(c => { const d = defOfCard(c); return d && d.afv; });
      const sp = groups.filter(special);
      let inf = groups.filter(g => !special(g));
      if (!sp.length || inf.length < 2) return groups;
      {
        // 車両は抜きにして、歩兵を2グループに分ける（ユーザーの指示 2026-12-04。12月3日の「主力6人と残り」はやめた）
        //   火力: クルー兵器（機関銃など）の兵と、2人目の指揮官。後ろに残って撃つ
        //   主力: 残り全員。前に出て勝ちを取りに行く。火力より少なくならないようにする
        const GROUP_MAX = global.INFANTRY_RULES.GROUP_MAX || 10, GROUP_MIN = global.INFANTRY_RULES.GROUP_MIN || 2;
        const all = inf.flatMap(g => g.cards);
        const total = all.length;
        const morale = c => parseInt((defOfCard(c) || {}).morale, 10) || 0;
        const isLeader = c => isLeaderDef(defOfCard(c));
        const isCrew = c => isCrewWeaponDef(defOfCard(c));
        if (total >= GROUP_MIN * 2) {
          const fire = all.filter(isCrew);
          const leaders = all.filter(isLeader).sort((x, y) => morale(y) - morale(x));
          if (leaders.length >= 2 && !fire.includes(leaders[1])) fire.push(leaders[1]);
          // クルー兵器ごとに助手を1人（士気の低い小銃兵から）
          const plain = () => all.filter(c => !fire.includes(c) && !isLeader(c) && !isCrew(c)).sort((x, y) => morale(x) - morale(y));
          for (let k = all.filter(isCrew).length; k > 0 && plain().length; k--) fire.push(plain()[0]);
          // 人数を整える: 火力は歩兵の3分の1（2人以上）を目安に、主力は火力以上
          const fireGoal = Math.max(GROUP_MIN, Math.ceil(total / 3));
          while (fire.length < fireGoal && plain().length) fire.push(plain()[0]);
          while (fire.length > Math.floor(total / 2)) {
            const out = fire.filter(c => !isCrew(c)).sort((x, y) => morale(y) - morale(x))[0] || fire[fire.length - 1];
            fire.splice(fire.indexOf(out), 1);
          }
          const main = all.filter(c => !fire.includes(c));
          if (fire.length >= GROUP_MIN && main.length >= GROUP_MIN && main.length <= GROUP_MAX && fire.length <= GROUP_MAX) {
            inf[0].cards = main; inf[0]._role = 'main';
            inf[1].cards = fire; inf[1]._role = 'fire'; inf[1]._support = true; // 前に出ない火力のグループ
            inf = [inf[0], inf[1]];
            inf.forEach(g => { g.crewPairs = {}; });
            _assignCrew(inf, _enrichUnits(buildUnitCards(scenario, factionKey, role), factionKey));
          } else return groups;
        } else return groups;
      }
      const R = global.INFANTRY_RULES;
      const fp0 = g => {
        const afv = global.AFV && g.cards.map(c => global.AFV.defOf(c)).find(Boolean);
        if (afv && afv.ce && afv.ce.fp) return afv.ce.fp[0] || 0;
        const crewMap = typeof global.buildCrewMapFromPairs === 'function' ? global.buildCrewMapFromPairs(g) : undefined;
        return R.calcGroupFirepower(g, factionKey, 0, { moving: false, crewMap }) || 0;
      };
      const first = sp[0];
      const order = fp0(first) > fp0(inf[1])
        ? [inf[0], first, ...inf.slice(1)]
        : [inf[0], inf[1], first, ...inf.slice(2)];
      sp.slice(1).forEach(g => order.push(g));
      order.forEach((g, i) => { g.name = 'ABCD'[i]; });
      return order;
    } catch (e) {
      if (global.__ufDebugGroups) console.log('_placeSpecialGroups', e);
      return groups;
    }
  }
  // テスト用（2026-11-08）: §23.3 トーチカ（C の守備側の B）は3人まで、迫撃砲・擲弾筒・バズーカ・パンツァーシュレックは入れない
  function _pillboxFix(scenario, role, groups, factionKey) {
    if (!scenario || scenario.id !== 'C' || role !== 'defender' || !groups || !groups.length) return groups;
    const B = groups.find(g => g.name === 'B'); if (!B) return groups;
    const others = groups.filter(g => g !== B);
    const defOf = c => getSoldierDefByNum(factionKey, c.num);
    const bad = c => { const d = defOf(c); return d && /迫撃砲|擲弾筒|バズーカ|パンツァーシュレック/.test(d.weaponCat || ''); };
    const crewW = c => { const d = defOf(c); return !!(d && isCrewWeaponDef(d)); };
    const ok = B.cards.filter(c => !bad(c));
    // 残す3人: クルー兵器（機関銃）→ 指揮官 → 士気の高い兵
    ok.sort((a, b) => (crewW(b) - crewW(a)) || (isLeaderDef(defOf(b)) - isLeaderDef(defOf(a))) || ((parseInt((defOf(b) || {}).morale, 10) || 0) - (parseInt((defOf(a) || {}).morale, 10) || 0)));
    const keep = ok.slice(0, 3);
    const out = B.cards.filter(c => keep.indexOf(c) < 0);
    if (!out.length) return groups;
    let tgt = others;
    if (!tgt.length) { const ng = _newGroup(groups.some(g => g.name === 'A') ? 'C' : 'A', factionKey); ng._role = B._role; ng._strategy = B._strategy; groups.push(ng); tgt = [ng]; }
    B.cards = keep; B.crewPairs = {};
    out.forEach(c => { const t = tgt.reduce((a, b) => (b.cards.length < a.cards.length ? b : a)); t.cards.push(c); t.crewPairs = {}; });
    window.__pillboxFixed = (window.__pillboxFixed || 0) + 1;
    return groups;
  }
  // テスト用（2026-11-08）: グループの人数を決め打ち（シナリオ A）。A=前に出るグループ（指揮官・士気の高い兵）、残りは火力（クルー兵器を先に）
  function _forcedSplit(enriched, factionKey, sizes) {
    const gs = sizes.map((n, i) => { const g = _newGroup(['A', 'B', 'C', 'D'][i], factionKey); g._role = i === 0 ? 'maneuver' : 'fire'; g._strategy = 'forced'; return g; });
    const pool = enriched.slice();
    const takeTo = (g, e) => { pool.splice(pool.indexOf(e), 1); addCard(g, e); };
    const room = g => sizes[gs.indexOf(g)] - g.cards.length;
    if (gs.length === 1) { pool.slice().forEach(e => takeTo(gs[0], e)); return gs; }
    const sup = gs.slice(1);
    const roomiest = () => sup.filter(g => room(g) > 0).sort((a, b) => room(b) - room(a))[0] || gs.filter(g => room(g) > 0)[0];
    // 支援の各グループに指揮官を1人ずつ（2人目以降の指揮官）、クルー兵器は支援へ
    const lds = pool.filter(e => e.leader).sort((a, b) => b.morale - a.morale);
    if (lds.length) takeTo(gs[0], lds[0]);
    lds.slice(1).forEach((e, k) => { const g = sup[k] && room(sup[k]) > 0 ? sup[k] : roomiest(); if (g) takeTo(g, e); });
    pool.filter(e => e.crew).forEach(e => { const g = roomiest(); if (g) takeTo(g, e); });
    // A には士気の高い兵から
    pool.slice().sort((a, b) => b.morale - a.morale).forEach(e => { if (room(gs[0]) > 0) takeTo(gs[0], e); });
    pool.slice().forEach(e => { const g = roomiest(); if (g) takeTo(g, e); });
    _assignCrew(gs, enriched);
    return gs.filter(g => g.cards.length);
  }
  function maneuverGoalSize(scenario, role, startingCount) {
    const dyoGoal = scenario?.dyo?.goal;
    if (dyoGoal === 6) return 4;
    if (dyoGoal === 7 && role === 'attacker') return Math.min(10, Math.ceil(startingCount / 2));
    if (scenario?.victoryPreset) {
      const usesAny = ids => ids.some(id => ufUsesVictory(scenario, id));
      const attacking = role === 'attacker';
      const halfForce = attacking && ufUsesVictory(scenario, 'I') ? Math.ceil(startingCount / 2) : 0;
      let fixedGoal = 0;
      if (attacking && usesAny(['D', 'H', 'Q'])) fixedGoal = 5;
      else if (usesAny(['A', 'E', 'F', 'K', 'M', 'T', 'U']) || (attacking && usesAny(['L', 'P', 'S']))) fixedGoal = 4;
      return Math.min(global.INFANTRY_RULES.GROUP_MAX, Math.max(fixedGoal, halfForce));
    }
    const victory = scenario?.victory;
    if (victory?.type === 'reachAndHold') return victory.minSoldiers;
    return role === 'attacker' ? victory?.attackerMinSoldiers || 0 : 0;
  }
  function formMissionGroups(enriched, factionKey, { maneuverGoal, requiredGroups, minimumGroups, equipped }) {
    const { GROUP_MIN, GROUP_MAX, MAX_GROUPS_INITIAL } = global.INFANTRY_RULES;
    const vehicles = enriched.filter(unit => unit.def?.afv);
    const infantry = enriched.filter(unit => !unit.def?.afv);
    const total = infantry.length;
    const available = MAX_GROUPS_INITIAL - vehicles.length;
    const fixed = requiredGroups ? requiredGroups - vehicles.length : 0;
    const minimum = Math.max(Math.ceil(total / GROUP_MAX), minimumGroups - vehicles.length, fixed);
    if (total < GROUP_MIN || minimum > available || minimum * GROUP_MIN > total ||
        (requiredGroups && fixed !== minimum)) return null;
    const requiredInMain = Math.min(total - (minimum - 1) * GROUP_MIN, GROUP_MAX, Math.max(GROUP_MIN, maneuverGoal));
    const limit = fixed || Math.min(available, 1 + Math.floor((total - requiredInMain) / GROUP_MIN));
    const leaders = infantry.filter(unit => unit.leader && !unit.crew &&
      !unit.def?.infantryGun && !unit.flame).sort((a, b) => b.morale - a.morale);
    const leader = leaders.find(unit => unit.def.leader !== '分隊長') || leaders[0];
    const riflemen = infantry.filter(unit => !unit.leader && !unit.crew && !unit.def?.infantryGun &&
      !equipped(unit) && /^(ボルトアクション小銃|半自動小銃|カービン|突撃銃)/.test(unit.def?.weaponCat || ''));
    const partner = riflemen.slice().sort((a, b) => b.morale - a.morale)[0];

    // 主力の必要人数と車両の枠を確保し、残る枠に側面・手札回しを加える。
    const main = { role: 'main', members: [], size: GROUP_MIN };
    const plan = [main];
    if (limit >= 2 && leader && partner) {
      plan.unshift({ role: 'flank', members: [leader, partner], size: GROUP_MIN });
    }
    const unassignedRifles = riflemen.filter(unit => !plan.some(group => group.members.includes(unit)));
    const privates = unassignedRifles.filter(unit => /^(兵卒|二等兵)$/.test(unit.def.rank));
    const cycle = (privates.length >= GROUP_MIN ? privates : unassignedRifles)
      .slice().sort((a, b) => a.morale - b.morale).slice(0, GROUP_MIN);
    if (plan.length < limit && cycle.length === GROUP_MIN) {
      plan.push({ role: 'cycle', members: cycle, size: GROUP_MIN });
    }
    const capacity = () => plan.reduce((sum, group) =>
      sum + (group.role === 'main' || group.role === 'fire' ? GROUP_MAX : GROUP_MIN), 0);
    while (plan.length < limit && (capacity() < total || plan.length < minimum)) {
      plan.push({ role: 'fire', members: [], size: GROUP_MIN });
    }

    let extra = total - plan.length * GROUP_MIN;
    const fillOrder = [main, ...plan.filter(group => group.role === 'fire'),
      ...plan.filter(group => group.role === 'flank'), ...plan.filter(group => group.role === 'cycle')];
    for (const group of fillOrder) {
      const added = Math.min(extra, GROUP_MAX - GROUP_MIN);
      group.size += added;
      extra -= added;
    }
    if (extra > 0) return null;
    const assigned = new Set(plan.flatMap(group => group.members));
    const important = unit => Number(unit.leader || unit.crew || equipped(unit));
    const pool = infantry.filter(unit => !assigned.has(unit))
      .sort((a, b) => important(b) - important(a) || b.morale - a.morale);
    for (const group of fillOrder) {
      group.members.push(...pool.splice(0, group.size - group.members.length));
      if (group.role === 'cycle' && group.size > GROUP_MIN) group.role = 'fire';
    }
    const groups = plan.map(({ role, members }, index) => {
      const group = _newGroup('ABCD'[index], factionKey);
      group._role = role;
      if (role === 'main') group._strategy = 'fireMove';
      members.forEach(unit => addCard(group, unit));
      return group;
    });
    _assignCrew(groups, infantry);
    for (const unit of vehicles) {
      const group = _newGroup('ABCD'[groups.length], factionKey);
      addCard(group, unit);
      groups.push(group);
    }
    return groups;
  }
  function buildDYOGroups(units, faction, maneuverGoal, pillbox = []) {
    const { GROUP_MAX } = global.INFANTRY_RULES;
    const shelter = units.filter(unit => pillbox.includes(unit.num));
    const vehicles = units.filter(unit => unit.def?.afv);
    const field = units.filter(unit => !unit.def?.afv && !pillbox.includes(unit.num));
    const soloGun = field.length === 3 && !vehicles.length && !shelter.length
      ? field.find(unit => unit.def.infantryGun) : null;
    if (soloGun) vehicles.push(...field.splice(field.indexOf(soloGun), 1));
    const count = Math.max(Math.ceil(field.length / GROUP_MAX),
      2 - vehicles.length - Number(Boolean(shelter.length)));
    const lead = count > 1 ? Math.max(Math.ceil(field.length / count), Math.min(
      GROUP_MAX, maneuverGoal, field.length - (count - 1) * 2)) : field.length;
    const support = field.length - lead;
    const sizes = Array.from({ length: count }, (_, i) => i === 0 ? lead :
      Math.floor(support / (count - 1)) + Number(i <= support % (count - 1)));
    const groups = field.length ? _forcedSplit(field, faction, sizes) : [];
    vehicles.forEach(unit => {
      const group = _newGroup('', faction);
      addCard(group, unit);
      groups.push(group);
    });
    if (shelter.length) {
      const fort = _newGroup('B', faction);
      fort._role = 'hold';
      shelter.forEach(unit => addCard(fort, unit));
      groups.splice(1, 0, fort);
    }
    groups.forEach((group, index) => { group.name = 'ABCD'[index]; });
    _assignCrew(groups, units);
    return groups;
  }
  // ===== 調べた定番編成（ユーザーの指示 2026-12-02「取り込んで採用して」） =====
  // 出典: Relative Range 8号・9号「Opening Setups Revisited」（Andrew Maly）、1号「The Deadly French?!」（Don Hawthorne）
  //   番号つきはその兵をそのグループに。人数だけのものは、火力群=分隊長・クルー兵器・士気の高い兵、
  //   主力（勝利を取りに行く群）=副分隊長と次に士気の高い兵、手札回し=士気の低い兵 で埋める。
  //   役割: main=主力 / fire=火力群 / cycle=手札回し（cycle は士気の低い順）
  const RESEARCH_FORMATIONS = {
    A: {
      ger: [{ role: 'main', nums: [5, 8, 7, 2] }, { role: 'fire', nums: [10, 9, 4, 6, 3, 1] }],
      us: [{ role: 'main', nums: [12, 8, 10, 6, 2] }, { role: 'fire', nums: [11, 5, 7, 4, 9, 3, 1] }],
      uk: [{ role: 'main', nums: [9, 10, 7, 2] }, { role: 'fire', nums: [4, 6, 8, 5, 3, 1] }],
      rus: [{ role: 'cycle', size: 3 }, { role: 'fire', size: 7 }, { role: 'main', size: 5 }],
      jpn: [{ role: 'cycle', size: 2 }, { role: 'fire', size: 6 }, { role: 'main', size: 5 }],
      ita: [{ role: 'main', size: 6 }, { role: 'fire', size: 6 }, { role: 'fire', size: 6 }],
      fra: [{ role: 'cycle', size: 2, leader: true }, { role: 'fire', size: 8 }, { role: 'cycle', size: 2 }],
    },
    B: {
      ger: [{ role: 'main', size: 4 }, { role: 'fire', size: 6 }],
      us: [{ role: 'cycle', size: 3 }, { role: 'main', size: 4 }, { role: 'fire', size: 5 }],
      rus: [{ role: 'cycle', size: 3 }, { role: 'fire', size: 7 }, { role: 'main', size: 5 }],
      fra: [{ role: 'cycle', size: 3 }, { role: 'fire', size: 6 }, { role: 'main', size: 4 }],
    },
  };
  function researchFormation(scenario, factionKey, role, enriched) {
    if (global.__noResearchFormation || !scenario || scenario.victoryPreset || scenario.victoryPresets ||
        scenario.dyo || scenario.challenge || role) return null;
    const spec = (RESEARCH_FORMATIONS[scenario.id] || {})[factionKey];
    if (!spec) return null;
    const total = spec.reduce((t, g) => t + (g.nums ? g.nums.length : g.size), 0);
    if (total !== enriched.length) return null; // 兵員表が違う時は使わない
    const pool = enriched.slice();
    const take = (g, e) => { pool.splice(pool.indexOf(e), 1); addCard(g, e); };
    const groups = spec.map((x, i) => { const g = _newGroup('ABCD'[i], factionKey); g._role = x.role; g._strategy = 'research'; return g; });
    // 番号つきのグループ
    for (let i = 0; i < spec.length; i++) {
      if (!spec[i].nums) continue;
      for (const n of spec[i].nums) {
        const e = pool.find(u => u.num === n);
        if (!e) return null;
        take(groups[i], e);
      }
    }
    const room = i => spec[i].size - groups[i].cards.length;
    const byRole = r => spec.map((x, i) => (x.role === r && !x.nums ? i : -1)).filter(i => i >= 0);
    const high = () => pool.slice().sort((a, b) => b.morale - a.morale);
    const sl = () => pool.find(e => e.def && e.def.leader === '分隊長');
    const asl = () => pool.find(e => e.def && e.def.leader === '副分隊長') || pool.find(e => e.leader);
    // 指揮官: 分隊長は火力群（仏は捨て駒として手札回しの群に）、副分隊長は主力
    const leaderCycle = spec.findIndex(x => x.leader && !x.nums);
    if (leaderCycle >= 0 && sl()) take(groups[leaderCycle], sl());
    const fires = byRole('fire'), mains = byRole('main'), cycles = byRole('cycle');
    if (fires.length && sl()) take(groups[fires[0]], sl());
    if (mains.length && asl()) take(groups[mains[0]], asl());
    // クルー兵器は火力群へ（1群に1挺ずつ）
    pool.filter(e => e.crew).forEach((e, k) => { const i = fires[k % Math.max(1, fires.length)]; if (i != null && room(i) > 0) take(groups[i], e); });
    // 手札回しの群は士気の低い兵から
    cycles.forEach(i => { pool.slice().sort((a, b) => a.morale - b.morale).forEach(e => { if (room(i) > 0) take(groups[i], e); }); });
    // 火力群、主力の順に士気の高い兵から
    [...fires, ...mains].forEach(i => { high().forEach(e => { if (room(i) > 0) take(groups[i], e); }); });
    if (pool.length) return null;
    _assignCrew(groups, enriched);
    return groups;
  }

  function buildAIGroupsSmart0(scenario, factionKey, role, style, equipmentHolders) {
    const units = buildUnitCards(scenario, factionKey, role);
    if (!units.length) return [];
    const enriched = _enrichUnits(units, factionKey);
    const research = researchFormation(scenario, factionKey, role, enriched);
    if (research) return research;
    const maneuverGoal = maneuverGoalSize(scenario, role, enriched.length);
    const isEditor = Boolean(scenario?.victoryPreset || scenario?.challenge);
    // R2 パラシュート部隊は4人以下の4グループ
    if (role === 'attacker' && scenario?.parachuteDrop && enriched.length >= 4 && enriched.length <= 16) {
      const sizes = Array.from({ length: 4 }, (_, i) => Math.floor(enriched.length / 4) + Number(i < enriched.length % 4));
      return _forcedSplit(enriched, factionKey, sizes);
    }
    if (role === 'defender' && scenario?.dyoPillboxRoster) {
      return buildDYOGroups(enriched, factionKey, maneuverGoal, scenario.dyoPillboxRoster);
    }
    const fixedDefense = role === 'defender' && (scenario?.evacuationSetup || scenario?.defenderPillbox || ufUsesVictory(scenario, 'C'));
    if (!fixedDefense && !global.__forceSplit) {
      const requiredGroups = role === 'defender' ? scenario?.defenderInitialBuildings : 0;
      const equipped = unit => equipmentHolders.has(unit.num) ||
        reservedSecondaryWeapon(scenario, factionKey, unit.num);
      const groups = formMissionGroups(enriched, factionKey,
        { maneuverGoal, requiredGroups, minimumGroups: isEditor ? 1 : 2, equipped });
      if (groups) return groups;
    }
    if (scenario?.dyo) return buildDYOGroups(enriched, factionKey, maneuverGoal);
    if (isEditor || (scenario?.id === 'E' && role === 'attacker')) {
      if (scenario.evacuationSetup && role === 'defender') {
        const count = enriched.length > 30 ? 4 : 3;
        const sizes = Array.from({ length: count }, (_, i) =>
          Math.floor(enriched.length / count) + Number(i < enriched.length % count));
        const groups = _forcedSplit(enriched, factionKey, sizes);
        groups.forEach(group => { group.distance = 2; });
        return groups;
      }
      const vehicles = enriched.filter(unit => unit.def?.afv);
      const pillboxStart = role === 'defender' && (scenario.defenderPillbox || ufUsesVictory(scenario, 'C'));
      if (vehicles.length || pillboxStart || enriched.length === 1 || (isEditor && maneuverGoal)) {
        const infantry = enriched.filter(unit => !unit.def?.afv);
        const secondaryHolders = new Set(infantry.map(unit => unit.num).filter(num =>
          equipmentHolders.has(num) || reservedSecondaryWeapon(scenario, factionKey, num)));
        const pillbox = pillboxStart ? editorPillboxSize(infantry.map(unit => unit.num), factionKey, secondaryHolders) : 0;
        const field = infantry.length - pillbox;
        const { GROUP_MIN, GROUP_MAX, MAX_GROUPS_INITIAL } = global.INFANTRY_RULES;
        const minFieldGroups = Math.ceil(field / GROUP_MAX);
        const minManeuver = Math.max(GROUP_MIN, Math.min(maneuverGoal, field));
        // 移動グループに目標の人数を確保し、余った歩兵を射撃グループに回す。
        const canSplitInfantry = !pillbox && field >= minManeuver + GROUP_MIN &&
          vehicles.length + 2 <= MAX_GROUPS_INITIAL;
        const groupCount = canSplitInfantry ? Math.max(2, minFieldGroups) : minFieldGroups;
        const fireGroups = groupCount - 1;
        const moving = groupCount ? Math.max(Math.ceil(field / groupCount),
          Math.min(minManeuver, field - fireGroups * GROUP_MIN)) : 0;
        const supporting = field - moving;
        const sizes = Array.from({ length: groupCount }, (_, i) => i === 0 ? moving :
          Math.floor(supporting / fireGroups) + Number(i <= supporting % fireGroups));
        if (pillbox) sizes.splice(1, 0, pillbox);
        const groups = infantry.length ? _forcedSplit(infantry, factionKey, sizes) : [];
        if (pillbox) {
          const shelter = groups[1];
          shelter._role = 'hold';
          const allowed = card => {
            const def = getSoldierDef(factionKey, card.num);
            return def && !def.infantryGun && !pillboxForbiddenWeapon(def.weaponCat) && !secondaryHolders.has(card.num);
          };
          for (const [i, card] of shelter.cards.entries()) {
            if (allowed(card)) continue;
            const outside = groups.find(group => group !== shelter && group.cards.some(allowed));
            const replacement = outside.cards.findIndex(allowed);
            shelter.cards[i] = outside.cards[replacement];
            outside.cards[replacement] = card;
          }
          groups.forEach(group => { group.crewPairs = {}; });
          _assignCrew(groups, infantry);
        }
        for (const vehicle of vehicles) {
          const g = _newGroup('ABCD'[groups.length], factionKey);
          addCard(g, vehicle);
          groups.push(g);
        }
        return groups;
      }
    }
    if (role === 'defender' && scenario?.defenderInitialBuildings) {
      const count = scenario.defenderInitialBuildings;
      const size = Math.floor(enriched.length / count);
      const remainder = enriched.length % count;
      return _forcedSplit(enriched, factionKey,
        Array.from({length: count}, (_, i) => size + Number(i < remainder)));
    }
    const _isChart = typeof window !== 'undefined' && window.__chartAI && (window.__chartNat === 'all' || factionKey === (window.__chartNat || 'us'));
    const _splitA = _isChart && window.__splitA ? (typeof window.__splitA === 'object' ? window.__splitA[factionKey] : window.__splitA) : null;
    const _defAdv = _isChart && window.__defAdv && role === 'defender' && (window.__defAdv !== 'D' || (scenario && scenario.id === 'D'));
    if (_splitA && !(scenario && scenario.id === 'C' && role === 'defender')) {
      const { GROUP_MIN, GROUP_MAX } = global.INFANTRY_RULES;
      const total = enriched.length;
      const preferred = maneuverGoal
        ? Math.min(GROUP_MAX, Math.max(+_splitA, maneuverGoal, total - GROUP_MAX)) : +_splitA;
      const moving = Math.min(total, preferred);
      const sizes = total - moving >= GROUP_MIN ? [moving, total - moving] : [total];
      return _forcedSplit(enriched, factionKey, sizes);
    }
    if (_isChart && window.__pillboxFixed3 && scenario && scenario.id === 'C' && role === 'defender') {
      const fix = { ger: [3, 10, 23], us: [1, 3, 4], rus: [2, 4, 24], jpn: [4, 21, 27], uk: [1, 5, 12] }[factionKey] || [];
      const gA = _newGroup('A', factionKey), gB = _newGroup('B', factionKey); gA._role = 'hold'; gB._role = 'hold'; gA._strategy = gB._strategy = 'hold';
      enriched.forEach(e => addCard(fix.indexOf(e.num) >= 0 ? gB : gA, e));
      _assignCrew([gA, gB], enriched);
      return [gA, gB].filter(g => g.cards.length);
    }
    if (_isChart && window.__forceSplit) { const sz = String(window.__forceSplit).split(',').map(Number); if (sz.reduce((a, b) => a + b, 0) === enriched.length) return _forcedSplit(enriched, factionKey, sz); window.__forceSplitBad = enriched.length; }
    // テスト用（2026-11-08）: 守備側も前進の表で戦う。グループはふつうの作り方（守備の小分けにしない）
    if (_defAdv) style = style === 'def' ? 'bal' : style;
    if (_defAdv) { const strategy = enriched.length >= 5 ? 'fireMove' : chooseAIStrategy(scenario, enriched, style, factionKey); let groups; const _hasDemo = hasDemo(scenario, factionKey, role); if (strategy === 'fireMove') { groups = _formFireMove(enriched, factionKey, _hasDemo); _assignCrew(groups, enriched); } else if (strategy === 'assault') { groups = _formAssault(enriched, factionKey); _assignCrew(groups, enriched); } else groups = _buildGroupsWaveOrSplit(scenario, factionKey, role, strategy); groups = groups.filter(g => g.cards.length > 0); groups.forEach(g => { g._strategy = strategy; }); return groups; }
    // シナリオC・D・E の防御側（時間切れで勝つ）: 「守備」。小分けで作り、全グループが前に出ない（射撃・隠蔽・回復を最優先）
    //   ごく稀に違う性格（防御的でない）になったときは、ふつうの編成にする（ユーザーの指示 2026-11-06）
    if (scenario && role === 'defender' && (scenario.id === 'C' || ((scenario.id === 'D' || scenario.id === 'E') && style === 'def'))) {
      const g0 = _buildGroupsWaveOrSplit(scenario, factionKey, role, 'split').filter(g => g.cards.length > 0);
      g0.forEach(g => { g._strategy = 'hold'; g._role = 'hold'; });
      return g0;
    }
    // 全部の国で移動と火力に分ける（ユーザーの指示 2026-11-04）。5人未満は分けられないので従来の選び方
    const strategy = enriched.length >= 5 ? 'fireMove' : chooseAIStrategy(scenario, enriched, style, factionKey);
    let groups;
    const _hasDemo = hasDemo(scenario, factionKey, role);
    if (strategy === 'fireMove') { groups = _formFireMove(enriched, factionKey, _hasDemo, maneuverGoal); _assignCrew(groups, enriched); }
    else if (strategy === 'assault') { groups = _formAssault(enriched, factionKey); _assignCrew(groups, enriched); }
    else groups = _buildGroupsWaveOrSplit(scenario, factionKey, role, strategy);
    groups = groups.filter(g => g.cards.length > 0);
    groups.forEach(g => { g._strategy = strategy; });
    return groups;
  }

  function addCard(group, e) {
    // unit に num を持たせて場の描画でも使えるように
    const u = Object.assign({}, e.unit, { num: e.num });
    group.cards.push(u);
  }
  function smallestGroupIdx(groups) {
    let best = 0, bestN = Infinity;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].cards.length < bestN) { bestN = groups[i].cards.length; best = i; }
    }
    return best;
  }
  function extractNum(card) {
    const m = String(card.id).match(/(\d+)\s*$/);
    return m ? parseInt(m[1], 10) : null;
  }

  // ===== デッキ除去ルール ============================================

  function isScenarioCardTypeDisabled(scenario, type, role) {
    return Boolean(scenario?.treatAsPlain?.includes(type) ||
      (role === 'attacker' && scenario?.treatAsPlainAttacker?.includes(type)) ||
      (role === 'defender' && scenario?.treatAsPlainDefender?.includes(type)));
  }

  /** シナリオの非機能指定と、除外枚数に達するまでの使用制限を判定する。 */
  function isCardDisabledAsTerrain(scenario, card, isAttacker) {
    if (!card?.terrain) return false;
    const t = card.terrain.type;
    if (t === 'SMOKE' && global.state?.isNight) return true; // §13.26
    if (!scenario) return false;
    const printed = typeof TERRAIN_CARDS !== 'undefined' ? TERRAIN_CARDS[card.terrainIndex]?.type : undefined;
    const types = scenario.victoryPresets && !card.nationalFaces && printed && printed !== t ? [t, printed] : [t];
    const role = isAttacker ? 'attacker' : 'defender';
    if (types.some(type => isScenarioCardTypeDisabled(scenario, type, role))) return true;
    // 以前のエディタで開始した対局のセーブを引き継ぐ。
    const deck = global.state?.terrainDeck;
    const cycles = (deck?.cycle || 0) + Number(Boolean(deck?.draw && !deck.draw.length));
    if (types.some(type => scenario.terrainCutoffs?.[type] != null &&
        cycles >= scenario.terrainCutoffs[type])) return true;
    const removed = global.state?.deckRemoved || {};
    return (scenario.deckRemovals || []).some(rule =>
      rule.type === (printed || t) && (removed[rule.type] || 0) < rule.count);
  }

  /** カードが捨て札になる前に除去対象か判定する。
   *  除去対象なら true を返す（呼び出し側は捨て札山に入れない）。 */
  function shouldRemoveFromGame(scenario, card, deckRemoved) {
    if (!scenario || !scenario.deckRemovals || !card || !card.terrain) return false;
    for (let i = 0; i < scenario.deckRemovals.length; i++) {
      const rule = scenario.deckRemovals[i];
      if (card.terrain.type !== rule.type) continue;
      const key = rule.type;
      if (!deckRemoved[key]) deckRemoved[key] = 0;
      if (deckRemoved[key] < rule.count) {
        deckRemoved[key]++;
        return true;
      }
    }
    return false;
  }

  // ===== キャンペーン: 昇進テーブル ===================================
  const PROMOTION_TABLE = {
    us:  { ranks: ['兵卒','上等兵','伍長','軍曹','曹長'], thresholds: [0, 20, 50, 100, 200] },
    ger: { ranks: ['兵卒','上等兵','伍長','軍曹','曹長'], thresholds: [0, 20, 50, 100, 200] },
    rus: { ranks: ['兵卒','上等兵','伍長','軍曹'],        thresholds: [0, 20, 50, 100] },
  };

  function getPromotionTable(factionKey) {
    return PROMOTION_TABLE[factionKey] || PROMOTION_TABLE.us;
  }

  global.PROMOTION_TABLE = PROMOTION_TABLE;
  global.SCENARIOS = SCENARIOS;
  global.SCENARIO_HELPERS = {
    hasDemo,
    getSoldierNumbers,
    buildUnitCards,
    distributeIntoGroups,
    buildInitialGroups,
    buildAIGroupsSmart,
    chooseAIStrategy,
    AI_STRATEGY_NAMES,
    shouldRemoveFromGame,
    isCardDisabledAsTerrain,
    isScenarioCardTypeDisabled,
    getPromotionTable,
  };

})(typeof window !== 'undefined' ? window : this);
