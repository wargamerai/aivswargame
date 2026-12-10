// シナリオの表と組み立て（シナリオエディタなしでも使う）。
// 特別ルール・勝利条件の説明・組み込みシナリオ（F〜W）・国別の編成をここに置く。
// scenarios.js・uf_afv.js（シナリオE）の後、uf_scenario_editor.js・uf_lobby.js の前に読み込む。
(() => {
  const panzerfaustKind = 'panzerfaustHolders';
  const desertFactions = ['ita', 'fra'];
  // 兵種（第2線・精鋭）を選べる国。§45.8 日本軍の海軍特別陸戦隊・サムライを含む
  const troopTypeFactions = [...desertFactions, 'jpn', 'fin'];
  const h1Deck = 2; // H1 第2山から増援
  const terrainLabels = {
    BUILDINGS: '建物', WOODS: '森林', HILL: '丘', WALL: '障壁', BRUSH: '繁み',
    GULLY: '涸れ谷', STREAM: '河川', MARSH: '湿地', PILLBOX: 'トーチカ',
    MINEFIELD: '地雷原', WIRE: '鉄条網', SMOKE: '煙幕',
  };

  // ===== 特別ルール =====
  const specialChoices = new Map();
  function addSpecial(key, label, rule, disabled = false) {
    specialChoices.set(key, { label, rule, disabled });
  }
  const presets = Object.values(window.SCENARIOS).filter(scenario => /^[A-X]$/.test(scenario.id));
  for (const preset of presets) {
    for (const [key, prefix] of [['treatAsPlain', '非機能'], ['treatAsPlainAttacker', '攻撃側だけ非機能']]) {
      const types = preset[key] || [];
      if (types.length) addSpecial(preset.id + key,
        `${preset.id} ${prefix} — ${types.map(type => terrainLabels[type] || type).join('・')}`, { [key]: types });
    }
    (preset.deckRemovals || []).forEach((rule, index) => addSpecial(preset.id + 'remove' + index,
      `${preset.id} 捨て札・判定に出た最初の${terrainLabels[rule.type] || rule.type}${rule.count}枚を除外`, { deckRemoval: rule }));
  }
  const fromImages = [
    ['C1', '守備側のグループBをトーチカに置いて開始', { defenderPillbox: true }],
    ['F1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['G1', '守備側の初期手札に防御−3の建物を追加', { defenderBonusBuilding: true }],
    ['G2', '攻撃側だけ狙撃を非機能にする', { treatAsPlainAttacker: ['SNIPER'] }],
    ['G3', 'トーチカ・湿地・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MARSH', 'MINEFIELD'] }],
    ['H1', '第2山から増援の登場を許可。増援カードは「両軍の編成」で指定', { reservesAfter: 1 }],
    ['H2', 'トーチカと地雷原を非機能にし、攻撃側の狙撃も非機能にする',
      { treatAsPlain: ['PILLBOX', 'MINEFIELD'], treatAsPlainAttacker: ['SNIPER'] }],
    ['H3', '守備側の初期手札に使用可能な地形を最低1枚確保', { defenderGuaranteedTerrain: true }],
    ['I1', 'トーチカを非機能にする', { treatAsPlain: ['PILLBOX'] }],
    ['I2', 'ドイツ軍の狙撃・地雷原を非機能にし、守備側（ソ連軍・フランス軍）をパルチザンとして扱う', { partisans: ['rus', 'fra'], treatAsPlainAttacker: ['SNIPER', 'MINEFIELD'] }],
    ['K1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['K2', '攻撃側が第1区間に勝つと、生き残った攻撃側と元の守備側で再編成する。山札は残りを引き継ぐ', { twoSegments: true }],
    ['K3', '第2区間で狙撃と印刷武器を回復。鹵獲武器は持ち越さず、攻撃側の負傷は引き継ぐ', { restoreSegmentWeapons: true }],
    ['L1', '守備側は塹壕に入って開始でき、初期地形の押し付けを受けない', { openingTrenches: true }],
    ['L2', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['M1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['N1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['O1', '守備側のグループBをトーチカに置いて開始', { defenderPillbox: true }],
    ['O2', '攻撃側だけ地雷原・狙撃を非機能にする', { treatAsPlainAttacker: ['MINEFIELD', 'SNIPER'] }],
    ['P1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['P2', '守備側は3〜4グループで距離2から開始。初期地形を置いた後、グループごとに1人をRNCで負傷兵にする', { evacuationSetup: true }],
    ['Q1', 'トーチカ・地雷原を非機能にし、攻撃側の狙撃・鉄条網・河川も非機能にする',
      { treatAsPlain: ['PILLBOX', 'MINEFIELD'], treatAsPlainAttacker: ['SNIPER', 'WIRE', 'STREAM'] }],
    ['Q2', '守備側は適した地形に塹壕を掘って開始できる', { setupTrenches: true }],
    ['Q3', '日本軍が参加する対戦でジャングル地形ルールを使う', { japanJungle: true }],
    ['R1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['R2', '攻撃側は4人以下の4グループ。グループ名をくじで決めて同じ名前の守備側グループの正面に置き、距離チット（-1/0・0/1・2/3・4/5を各2枚）を守備側が1枚ずつ置き、攻撃側のRNCで面を決める', { parachuteDrop: true }],
    ['R3', '森林に配置した攻撃側グループは開始前に全員モラルチェック。失敗した兵はピンではなく負傷', { parachuteWoods: true }],
    ['R4', '攻撃側は軽機関銃をクルー状態で配置できず、最初の守備側ターンに隠ぺいを使えない', { parachuteRestrictions: true }],
    ['R5', '攻撃側はパラシュート部隊で、精鋭部隊の能力を持つ', { eliteAttackers: true, paratroopers: true }],
    ['S1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['S2', '守備側は塹壕に入って開始でき、初期地形の押し付けを受けない', { openingTrenches: true }],
    ['T1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['U1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['V1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['V2', '攻撃側に国籍別の精鋭能力を適用し、士気1の兵士を2にする', { eliteAttackers: true }],
    ['V3', '黒6のRNCまたは山札の再編成後に守備側が増援判定。移動カードの色でEかZから登場', { randomDefenderReinforcements: true }],
    ['W1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['W2', '守備側が建物で開始し、その建物から離れるとカードを除外する', { openingBuildings: true }],
    ['W3', '守備側は士気3の小銃兵1人を除きピン状態で開始。被射撃・爆薬攻撃を生き延びる・自ら攻撃した次の手番のいずれかまで通常回復不可。ヒーローは使用可', { surprisePinning: true }],
    ['W4', '守備側はヒーロー以外で兵士を1人回復するまで狙撃不可', { surpriseSniper: true }],
    ['X1', 'トーチカ・地雷原を非機能にする', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['X2', '日本軍と英軍・米軍の対戦はジャングル地形ルール。それ以外は捨て札・判定に出た最初の建物5枚を除外',
      { japanJungle: true, deckRemovalUnlessJungle: { type: 'BUILDINGS', count: 5, trigger: 'firstDiscard' } }],
    ['X3', '後退に赤のRNCの移動カードはいらない（§5.51）', { freeRetreat: true }],
  ];
  for (const [key, label, rule] of fromImages) {
    addSpecial(key, `${key}　${label}${rule ? '' : '（未実装）'}`, rule, !rule);
  }
  for (const [id, count] of Object.entries({ F: 4, H: 4, I: 6, K: 4, L: 5, M: 5, T: 4, U: 4, V: 4, X: 4 })) {
    addSpecial(id + 'buildings', `${id} 捨て札・判定に出た最初の建物${count}枚を除外`,
      { deckRemoval: { type: 'BUILDINGS', count, trigger: 'firstDiscard' } });
  }
  // UPFRONT Online Scenarios 1.0（2016年）の OL4「THE BEAST」・OL5「THE PRISONER」
  const onlineScenarioRules = [
    ['OL4.0', '守備側が先に配置し、先に動く', { defenderFirst: true }],
    ['OL4.1', 'トーチカ・地雷原・湿地は萎縮カード扱い。狙撃は攻撃側だけ萎縮カード扱い',
      { treatAsPlain: ['PILLBOX', 'MINEFIELD', 'MARSH'], treatAsPlainAttacker: ['SNIPER'] }],
    ['OL4.2', '守備側の全グループは、山札の最初の建物カードに1枚ずつ配置して開始。その後山札を切り直す', { defenderStartBuildings: true }],
    ['OL4.3', '攻撃側は精鋭', { eliteAttackers: true }],
    ['OL4.4', '攻撃側はAFVが閉鎖していなければ通常の手札枚数、閉鎖していれば1枚減る（守備側は§15.6で1枚多い）', { buttonedHandPenalty: true }],
    ['OL4.5', '守備側の増援は指定の山の後に登場（R1＝第1山の後、R2＝第2山の後）', { reservesAfter: 1 }],
    ['OL4.6', '任意ルール：攻撃側のAFVは閉鎖して開始', { afvStartButtoned: true }],
    ['OL5.1', 'トーチカ・地雷原は萎縮カード扱い', { treatAsPlain: ['PILLBOX', 'MINEFIELD'] }],
    ['OL5.2', '攻撃側の6番は捕虜。守備側が配置時に監視役を1人つける', { scenarioPrisoner: 6 }],
    ['OL5.3', '攻撃側は精鋭で、ASLはいない', { eliteAttackers: true }],
  ];
  for (const [key, label, rule] of onlineScenarioRules) addSpecial(key, `${key}　${label}`, rule);

  // ===== 勝利条件の説明 =====
  const victoryDetails = {
    A: '距離チット4の防御地形に、ピン状態でないカードを合計4枚以上確保する。',
    B: '時間切れに、建物だけの陣地点と損害点の合計で勝負する。',
    C: '守備側Bグループを全滅させるか、トーチカを放棄させる。',
    D: '攻撃側が守備側と相対距離5の防御地形にピン状態でないカードを合計5枚確保するか、守備側を残り1グループにして損害で上回る。',
    E: '距離チット4の防御地形に、ピン状態でないカードを合計4枚以上確保する。時間切れは守備側の勝利。',
    F: '防御地形の距離4に、ピン状態でないカードを合計4枚置く。時間切れは守備側の勝利。',
    G: '時間切れに、建物の陣地点と損害点で攻撃側が守備側の2倍以上を取る。',
    H: '攻撃側が防御地形の距離5に、ピン状態でないカードを合計5枚置く。',
    I: '攻撃側の初期兵力の半数が距離5に達し、攻撃側の損害点が守備側の損害点と陣地点の合計を上回る。',
    K: '各区間で、先に距離4の防御地形にピン状態でないカードを合計4枚確保した側が勝つ。攻撃側は両区間を制する必要がある（K2が必要）。',
    L: '攻撃側が防御地形の距離5に、ピン状態でないカードを合計4枚置く。',
    M: '防御地形の距離4に、ピン状態でないカードを合計4枚置く。',
    N: '時間切れに、森林扱いの地形の陣地点と損害点で上回る。ジャングル地形ルールを使用。',
    O: 'トーチカの守備隊を全滅させるか、トーチカを放棄させる。',
    P: '攻撃側は距離5の防御地形にピン状態でないカード4枚を確保すると勝利。守備側は初期負傷兵2人をピン状態の兵がいない防御地形に置き、全攻撃グループと相対距離0にすると勝利（P2が必要）。',
    Q: '攻撃側が、守備側との相対距離5で防御地形にいる、ピン状態でないカードを合計5枚確保する。',
    S: '攻撃側が防御地形の距離5に、ピン状態でないカードを合計4枚置く。',
    T: '防御地形の距離4に、ピン状態でないカードを合計4枚置く。',
    U: '防御地形の距離4または5に、ピン状態でないカードを合計4枚置く。',
    V: '攻撃側が守備隊を崩壊させる。',
    W: '攻撃側が1か所以上の建物を占め、占拠数で守備側に並ぶか上回る。',
    OL4: '攻撃側のAFVがボグしていない状態で距離チット6に入る（地形は問わない）。攻撃側のAFVが移動不能になるか撃破されたら守備側の勝利。時間切れは守備側の勝利。',
    OL5: '捕虜（攻撃側の6番）のいるグループの兵を全滅させて捕虜を解放する。時間切れは守備側の勝利。',
    R: '攻撃側の手番の終わりに、距離チット3・4・5の侵入されていない1グループで、分隊長か副分隊長を含むピン状態でない兵5人以上が防御地形にいる。',
  };

  // §47.2 ジャングルルールは日本軍とイギリス軍またはアメリカ軍の対戦だけ
  function jungleMatch(first, second) {
    const pair = [first, second];
    return pair.includes('jpn') && (pair.includes('uk') || pair.includes('us'));
  }

  function buildDeckRemovals(counts, rules) {
    const removals = new Map(Object.entries(counts));
    for (const { deckRemoval } of rules) {
      if (!deckRemoval) continue;
      const { type, count } = deckRemoval;
      removals.set(type, Math.max(count, removals.get(type) || 0));
    }
    return Array.from(removals, ([type, count]) => ({ type, count, trigger: 'firstDiscard' }));
  }

  function buildScenario(config) {
    const { name, player, opponent, formationYear, deckCycles = 3, timeOfDay = 'day', aiPolicy,
      treatAsPlainAttacker, treatAsPlainDefender, terrainRemovalCounts } = config;
    const victories = config.victories?.length ? config.victories : [config.victory || 'B'];
    const special = config.special || [];
    const rules = special.map(key => specialChoices.get(key)?.rule).filter(Boolean);
    const teams = [player, opponent];
    const partisans = [...rules.flatMap(rule => rule.partisans || []),
      ...teams.filter(team => team.partisans).map(team => team.faction)];
    const jungleMode = (victories.includes('N') || rules.some(rule => rule.japanJungle)) &&
      jungleMatch(player.faction, opponent.faction);
    // X2 ジャングルにならない対戦だけ、建物を除外する
    const removalRules = rules.map(rule => rule.deckRemovalUnlessJungle && !jungleMode ?
      { deckRemoval: rule.deckRemovalUnlessJungle } : rule);
    const scenario = {
      id: 'custom', name, attackerRole: 'player',
      // OL4 守備側が先に配置し、先に動く
      defenderFirst: rules.some(rule => rule.defenderFirst),
      firstPlayer: rules.some(rule => rule.defenderFirst) ? opponent.faction : player.faction,
      defenderStartBuildings: rules.some(rule => rule.defenderStartBuildings),
      buttonedHandPenalty: rules.some(rule => rule.buttonedHandPenalty),
      afvStartButtoned: rules.some(rule => rule.afvStartButtoned),
      scenarioPrisoner: rules.find(rule => rule.scenarioPrisoner)?.scenarioPrisoner ?? null,
      onlyFactions: [player.faction, opponent.faction],
      formationYear: formationYear ?? null,
      pointLimits: { [player.faction]: player.pointLimit ?? null, [opponent.faction]: opponent.pointLimit ?? null },
      factions: Object.fromEntries([player, opponent].map(team => [team.faction, { soldierList: team.soldiers }])),
      secondaryEquipment: { [player.faction]: player.equipment, [opponent.faction]: opponent.equipment },
      defenderPillbox: rules.some(rule => rule.defenderPillbox),
      defenderBonusBuilding: rules.some(rule => rule.defenderBonusBuilding),
      defenderGuaranteedTerrain: rules.some(rule => rule.defenderGuaranteedTerrain),
      partisans: partisans.length <= 1 ? partisans[0] : partisans,
      troopTypes: Object.fromEntries(teams.filter(team => troopTypeFactions.includes(team.faction))
        .map(team => [team.faction, team.troopType || 'regular'])),
      radioStrength: Object.fromEntries(teams.filter(team => team.radioStrength)
        .map(team => [team.faction, team.radioStrength])),
      reinforcements: Object.fromEntries([player, opponent]
        .filter(team => team.reserves?.length)
        .map(team => [team.faction, { afterCycles: (team.reserveDeck ?? h1Deck) - 1, soldiers: team.reserves }])),
      openingTrenches: rules.some(rule => rule.openingTrenches),
      setupTrenches: rules.some(rule => rule.setupTrenches),
      twoSegments: rules.some(rule => rule.twoSegments),
      restoreSegmentWeapons: rules.some(rule => rule.restoreSegmentWeapons),
      evacuationSetup: rules.some(rule => rule.evacuationSetup),
      parachuteDrop: rules.some(rule => rule.parachuteDrop),
      parachuteWoods: rules.some(rule => rule.parachuteWoods),
      parachuteRestrictions: rules.some(rule => rule.parachuteRestrictions),
      paratroopers: rules.some(rule => rule.paratroopers),
      freeRetreat: rules.some(rule => rule.freeRetreat),
      eliteAttackers: rules.some(rule => rule.eliteAttackers),
      randomDefenderReinforcements: rules.some(rule => rule.randomDefenderReinforcements),
      jungleMode,
      openingBuildings: rules.some(rule => rule.openingBuildings),
      surprisePinning: rules.some(rule => rule.surprisePinning),
      surpriseSniper: rules.some(rule => rule.surpriseSniper),
      deckCycles, timeOfDay, aiPolicy, victoryPreset: victories[0], victoryPresets: victories,
      treatAsPlain: [...new Set([...(config.treatAsPlain || []), ...rules.flatMap(rule => rule.treatAsPlain || [])])],
      treatAsPlainAttacker: [...new Set([...(treatAsPlainAttacker || []), ...rules.flatMap(rule => rule.treatAsPlainAttacker || [])])],
      treatAsPlainDefender: treatAsPlainDefender || [],
      deckRemovals: buildDeckRemovals(terrainRemovalCounts || {}, removalRules),
      victory: window.SCENARIOS[victories[0]]?.victory,
      victoryLabels: victories.map(id => id + ' ' + victoryDetails[id]),
      specialLabels: special.map(key => specialChoices.get(key)).filter(choice =>
        Object.keys(choice.rule).some(key => !['treatAsPlain', 'treatAsPlainAttacker', 'deckRemoval'].includes(key)))
        .map(choice => choice.label),
    };
    return { faction: player.faction, scenario };
  }
  const buildEditorScenario = buildScenario;

  // Mauriがシナリオエディタで作成したシナリオ。
  const contributedScenarios = {
    F: {
      name: "INFANTRY'S IRON FIST",
      player: {"faction": "us", "soldiers": [3, 4, 5, 6, 7, 8, 9, 11, 18, 20, 32], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [3, 4, 5, 6, 7, 8, 9, 10, 23, 24], "reserves": [], "equipment": ["panzerfaustHolders"], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: [],
      treatAsPlainDefender: [],
      terrainRemovalCounts: {},
      victories: ["E"],
      special: ["EtreatAsPlain", "Eremove0"],
    },
    G: {
      name: "BLOCK CLEARING",
      player: {"faction": "us", "soldiers": [3, 4, 5, 6, 7, 8, 9, 18, 20, 25, 34], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 7, 9, 10, 17, 18], "reserves": [], "equipment": ["panzerfaustHolders", "panzerfaustHolders"], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["MARSH", "PILLBOX", "MINEFIELD", "SNIPER"],
      treatAsPlainDefender: ["MARSH", "PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"WOODS": 4},
      victories: ["G"],
      special: ["G1", "G2", "G3"],
    },
    H: {
      name: "ARMORED ADVANCE",
      player: {"faction": "us", "soldiers": [3, 4, 5, 7, 8, 9, 11, 12, 18, 20, 23, 25, 41], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [3, 5, 8, 9, 10, 23, 28], "reserves": [2, 4, 6, 17], "equipment": ["panzerfaustHolders"], "pointLimit": null, "reserveDeck": 2},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD", "SNIPER"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["H"],
      special: ["H2", "H3", "Hbuildings"],
    },
    I: {
      name: "PARTISANS",
      player: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "rus", "soldiers": [1, 3, 4, 5, 6, 7, 8, 9, 10, 28], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlain: ["PILLBOX"],
      victories: ["I"],
      special: ["I1", "I2", "Ibuildings"],
    },
    K: {
      name: "ELITE TROOP ON THE ATTACK US vs GE",
      player: {"faction": "us", "soldiers": [3, 4, 5, 7, 8, 9, 11, 12, 17, 18, 20, 21], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [3, 4, 5, 7, 8, 9, 10, 22, 23, 24], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 4,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["K"],
      special: ["K1", "K2", "K3", "Kbuildings", "V2"],
    },
    L: {
      name: "OUTPOST LINE US vs GE",
      player: {"faction": "us", "soldiers": [3, 4, 5, 6, 7, 8, 10, 11, 12, 18, 19, 20, 21, 22, 23, 40], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [4, 9, 10, 13, 23, 24, 25], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "hold",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 5},
      victories: ["L"],
      special: ["L1", "L2", "Lbuildings"],
    },
    M: {
      name: "PATROL US vs GE",
      player: {"faction": "us", "soldiers": [3, 4, 5, 7, 9, 11, 12, 42, 43], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [3, 4, 5, 7, 8, 9, 10, 22, 23, 24], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 5},
      victories: ["M"],
      special: ["M1", "Mbuildings"],
    },
    N: {
      name: "JUNGLE MEETING ENGAGEMENT US vs JAP",
      player: {"faction": "us", "soldiers": [1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 19, 20, 44], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "jpn", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {},
      victories: ["N"],
      special: ["N1"],
    },
    O: {
      name: "ASSAULTING A PILBOX US vs JAP JUNGLE RULES",
      player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 16, 19], "reserves": [], "equipment": ["demo"], "pointLimit": null},
      opponent: {"faction": "jpn", "soldiers": [4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 21, 25], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "hold",
      treatAsPlainAttacker: ["MINEFIELD", "SNIPER"],
      treatAsPlainDefender: [],
      terrainRemovalCounts: {},
      victories: ["O"],
      special: ["O1", "O2", "Q3"],
    },
    P: {
      name: "EVACUATION US vs GE",
      player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "retreat",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["B", "P"],
      special: ["P1", "P2"],
    },
    Q: {
      name: "DELAYING ACTION US vs GE",
      player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 17, 19, 28, 44], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [2, 4, 6, 8, 9, 10, 23, 24], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "hold",
      treatAsPlainAttacker: ["STREAM", "PILLBOX", "MINEFIELD", "WIRE", "SNIPER"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {},
      victories: ["Q"],
      special: ["Q1", "Q2"],
    },
    S: {
      name: "JUNGLE ASSAULT US vs JAP JUNGLE RULES",
      player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 7, 8, 9, 11, 12, 16, 17, 19], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "jpn", "soldiers": [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 21, 25], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "hold",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {},
      victories: ["S"],
      special: ["S1", "S2", "Q3"],
    },
    T: {
      name: "ARMOR PATROL US vs GE",
      player: {"faction": "us", "soldiers": [7, 8, 9, 11, 19, 31, 42, 43], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["T"],
      special: ["T1", "Tbuildings"],
    },
    U: {
      name: "ARMOR US vs GE",
      player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 7, 8, 9, 11, 12, 19, 32], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [3, 4, 5, 6, 7, 8, 9, 10, 23, 24], "reserves": [], "equipment": ["panzerfaustHolders", "panzerfaustHolders"], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["U"],
      special: ["U1", "Ubuildings"],
    },
    V: {
      name: "AMBUSH US vs GE",
      player: {"faction": "us", "soldiers": [4, 5, 7, 8, 9, 13, 16, 17, 18, 19, 20, 21, 22, 23], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 6, 7], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "hold",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["V"],
      special: ["V1", "V2", "V3", "Vbuildings"],
    },
    W: {
      name: "SURPRISE ATTACK US vs GE",
      player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "reserves": [], "equipment": [], "pointLimit": null},
      opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "reserves": [], "equipment": [], "pointLimit": null},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      aiPolicy: "hold",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 8},
      victories: ["W"],
      special: ["W1", "W2", "W3", "W4"],
    },
  };
  // 文書「オリジナル、イギリスと日本のルールについて」のシナリオR（パラシュート部隊降下）
  contributedScenarios.R = {
    name: "PARACHUTE DROP RUS vs GE",
    player: {"faction": "rus", "soldiers": [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 22, 23, 24, 25, 26], "reserves": [], "equipment": [], "pointLimit": null},
    opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "reserves": [], "equipment": [], "pointLimit": null},
    formationYear: null,
    deckCycles: 3,
    timeOfDay: "night",
    aiPolicy: "hold",
    treatAsPlainAttacker: ["PILLBOX", "MINEFIELD"],
    treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
    terrainRemovalCounts: {"BUILDINGS": 5},
    victories: ["R"],
    special: ["R1", "R2", "R3", "R4", "R5"],
  };
  // UPFRONT Online Scenarios 1.0（2016年）の OL3「WASP IN A HORNET'S NEST」
  // 攻撃側（AFV + 爆薬、518pt）がピルボックス守備隊を排除。勝利条件はO（トーチカ守備隊全滅／放棄）
  // OL3.1 守備側は配置前にピルボックスを受け取り Group B に置く（手動対応）
  // OL3.2 攻撃側では地雷原・狙撃兵・湿地は萎縮カード扱い
  // OL3.3 フランス軍は英軍から PIAT 借用、独相手なら Panzerfaust 借用
  // セットアップ: 最初の Stream 1枚と最初の Buildings 4枚を除外
  contributedScenarios.OL3 = {
    name: "WASP IN A HORNET'S NEST",
    player: {"faction": "us", "soldiers": [1,3,5,6,12,17,19,20,22,23,24,26,28,36], "reserves": [], "equipment": [], "pointLimit": null},
    opponent: {"faction": "ger", "soldiers": [1,3,4,5,6,8,9,10,11,12,13,14,15,18,19,22,24,25], "reserves": [], "equipment": [], "pointLimit": null},
    formationYear: null,
    deckCycles: 3,
    timeOfDay: "day",
    treatAsPlain: [],
    treatAsPlainAttacker: ["MINEFIELD", "SNIPER", "MARSH"],
    treatAsPlainDefender: [],
    terrainRemovalCounts: {"STREAM": 1, "BUILDINGS": 4},
    victories: ["O"],
    special: [],
  };

  // UPFRONT Online Scenarios 1.0（2016年）の OL4「THE BEAST」（原題 King Tiger）。基本はドイツ軍のAFV1両（攻撃）対米軍（守備）
  // 守備側が先に配置して先に動く。最初の森林4枚を除外。国別の編成は lateSheetForces.OL4
  contributedScenarios.OL4 = {
    name: "THE BEAST",
    player: {"faction": "ger", "soldiers": [35], "reserves": [], "equipment": [], "pointLimit": null},
    opponent: {"faction": "us", "soldiers": [3, 4, 5, 6, 7, 8, 14, 18, 20, 22, 23, 27], "reserves": [35], "equipment": [], "pointLimit": null, "reserveDeck": 3},
    formationYear: null,
    deckCycles: 3,
    timeOfDay: "day",
    treatAsPlain: [],
    treatAsPlainAttacker: [],
    treatAsPlainDefender: [],
    terrainRemovalCounts: {"WOODS": 4},
    victories: ["OL4"],
    special: ["OL4.0", "OL4.1", "OL4.2", "OL4.3", "OL4.4", "OL4.5"],
  };
  // OL4.6 の任意ルール（攻撃側が強すぎる時は AFV を閉鎖して開始）を使う版
  contributedScenarios.OL4b = {
    ...contributedScenarios.OL4,
    name: "THE BEAST (BUTTONED START)",
    special: [...contributedScenarios.OL4.special, "OL4.6"],
  };

  // UPFRONT Online Scenarios 1.0（2016年）の OL5「THE PRISONER」。基本は米軍（攻撃）対ドイツ軍（守備）
  // 攻撃側の6番が捕虜（表の編成には入っていない）。最初の建物4枚を除外。国別の編成は lateSheetForces.OL5
  contributedScenarios.OL5 = {
    name: "THE PRISONER",
    player: {"faction": "us", "soldiers": [3, 4, 5, 7, 8, 9, 11, 12, 17, 18, 21], "reserves": [], "equipment": [], "pointLimit": null},
    opponent: {"faction": "ger", "soldiers": [3, 4, 5, 8, 9, 10, 23, 24], "reserves": [], "equipment": [], "pointLimit": null},
    formationYear: null,
    deckCycles: 3,
    timeOfDay: "day",
    treatAsPlain: [],
    treatAsPlainAttacker: [],
    treatAsPlainDefender: [],
    terrainRemovalCounts: {"BUILDINGS": 4},
    victories: ["OL5"],
    special: ["OL5.1", "OL5.2", "OL5.3"],
  };

  // UPFRONT Online Scenarios 1.0（2016年）の OL6「IRON FIST IN THE CITY」。基本は米軍（攻撃）対ドイツ軍（守備）
  // OL6.1 トーチカ・地雷原・湿地は萎縮カード扱い（非機能）。最初の森林4枚を除外。勝利条件はFと同じ（距離4で4枚、時間切れは守備側）
  contributedScenarios.OL6 = {
    name: "IRON FIST IN THE CITY",
    player: {"faction": "us", "soldiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 40], "reserves": [], "equipment": [], "pointLimit": null},
    opponent: {"faction": "ger", "soldiers": [3, 4, 5, 6, 7, 8, 9, 10, 23, 24], "reserves": [], "equipment": ["panzerfaustHolders", "panzerfaustHolders"], "pointLimit": null},
    formationYear: null,
    deckCycles: 3,
    timeOfDay: "day",
    treatAsPlain: ["PILLBOX", "MINEFIELD", "MARSH"],
    treatAsPlainAttacker: [],
    treatAsPlainDefender: [],
    terrainRemovalCounts: {"WOODS": 4},
    victories: ["F"],
    special: [],
  };
  for (const [id, config] of Object.entries(contributedScenarios)) {
    const { scenario } = buildEditorScenario(config);
    const allowSecondPanzerfaust = scenario.secondaryEquipment.ger?.filter(kind => kind === panzerfaustKind).length === 1;
    window.SCENARIOS[id] = { ...scenario, id, fixedAttackerFaction: config.player.faction, allowSecondPanzerfaust };
  }

  // シナリオ表（images/シナリオ/Scenario F〜L.gif）の国別の使用カード。[攻撃側, 守備側]
  // 書式: "番号" に ;pzf=N ;atmm=N ;dc ;radio ;R=番号（増援・H のみ）を付ける。
  // ドイツの車両は表の30→内部31（SPW 251/1）、表の31→内部1031（SdKfz 231）。
  // pzf=1 は2本目を選択可（allowSecondPanzerfaust）、pzf=2 は初期装備が2本。
  const sheetForces = {
    F: {
      ger: ['3-7,9,23,24,31', '3-10,23,24;pzf=1'],
      rus: ['3-12,19,26,28,40', '1-15,18;atmm=3'],
      us: ['3-9,11,18,20,32', '1-10,13,22'],
      uk: ['4,6-8,12,21,22,25,32', '1,2,6-12'],
      jpn: ['3-10,20,21,25,32', '1-13,28;atmm=3'],
      fra: ['3,5-10,19,21,22,32', '1-11,18;dc'],
      ita: ['3-15,18,21,22,33', '3-7,9,10,12-19,21,22,28;dc'],
      fin: ['1-9,30', '1-6,9,10,20,22'],
    },
    G: {
      ger: ['1,8-10,12,18,22,24,40', '1-5,7,9,10,17,18;pzf=2'],
      rus: ['2-9,12,13,24-26,34', '2-10,12,18,22-26;atmm=3'],
      us: ['3-9,18,20,25,34', '3-8,13,18,20,22,23,27'],
      uk: ['12,15-19,21,22,42', '1,2,6,8-10,12,17,18,20'],
      jpn: ['1-12,18-20,35', '1-11,20,26,28;atmm=3'],
      fra: ['2-10,15,16,21,34', '1-9,11,15,16;dc'],
      ita: ['2-18,21,34', '1-4,6-16,23,24,28;dc'],
      fin: ['2,5,12,17,21-23,40', '2,4,8,10-12,17,19,23'],
    },
    H: {
      ger: ['3-10,23,24,42', '3,5,8-10,23,28;pzf=1;R=2,4,6,17'],
      rus: ['1,6-15,21,28,32;R=37', '2-8,12,18,20,26,29;atmm=2;R=22-25'],
      us: ['3-5,7-9,11,12,18,20,23,25,41', '3-8,18,29;R=9,11-13,20'],
      uk: ['1-10,37', '1-4,17,18,27;R=6-9,24,26'],
      jpn: ['1-11,18,20,33;dc', '1-6,18-20,29;atmm=2;R=12-15,28'],
      fra: ['1-12,17,18,33', '1,3-8,29;R=2,9-12,20,24'],
      ita: ['1-20,32,34', '1,3-8,15-18,23,30;R=2,9-14,29'],
      fin: ['1-6,8,9,19,31', '1,3-5,9,28;R=10,15,16,24'],
    },
    K: {
      ger: ['1-5,10,15,19,26,27', '3-5,7-10,22-24'],
      rus: ['2-8,12,13,20,22-26', '1,4-7,9-11,13-15,20-22,28'],
      us: ['3-5,7-9,11,12,17,18,20,21', '1,2,4-8,10-12,19,26'],
      uk: ['1,3,4,6,15-18,22,24', '5,9,10,12,15,16,18,19,21,22'],
      jpn: ['1-4,6,10-15,18-20', '6-13,15,19,21,25-27'],
      fra: ['2-4,6-12,15-17,21', '1-6,8-12,15'],
      ita: ['2-18,21,23,24', '1,3-7,9-17,20,22,23'],
      fin: ['1,3,5,9,15,17,18,22,24', '2,4,6,8,9,12,21,23,26'],
    },
    L: {
      ger: ['1-10,15,17,22,46;radio', '4,9,10,13,23-25'],
      rus: ['2-15,20,23,26,28,32;radio', '2,5,10-16,18,26,27;radio'],
      us: ['3-8,10-12,18-23,40', '1,2,4-8,15,28'],
      uk: ['1-10,12,15,16,34;dc;radio', '1,2,5,6,8,13,23'],
      jpn: ['1-15,18,19,23,24,36;radio', '1,2,4-8,16,23,25'],
      fra: ['1-12,19,24,35;radio', '3-7,13,22,23,25'],
      ita: ['1-20,23,24,33;radio', '1-14,16-18,25,27'],
      fin: ['1-9,15,19,33;radio', '1,2,6,10,13,21,25'],
    },
  };
  const matchupLabels = { us: 'US', ger: 'GE', rus: 'RUS', uk: 'UK', jpn: 'JAP', ita: 'ITA', fra: 'FRA', fin: 'FIN' };
  function parseSheetForce(faction, text) {
    const [numbers, ...flags] = text.split(';');
    const expand = list => list.split(',').flatMap(part => {
      const [low, high = low] = part.split('-').map(Number);
      return Array.from({ length: high - low + 1 }, (_, i) => low + i);
    }).map(n => faction === 'ger' && n === 31 ? 1031 : faction === 'ger' && n === 30 ? 31 : n);
    const force = { soldiers: expand(numbers), reserves: [], equipment: [] };
    for (const flag of flags) {
      const [key, value] = flag.split('=');
      if (key === 'R') force.reserves = expand(value);
      // OL4 の R1（第1山の後）・R2（第2山の後）。reserveDeck は増援が出られる山の番号
      else if (key === 'R1' || key === 'R2') { force.reserves = expand(value); force.reserveDeck = Number(key[1]) + 1; }
      else if (key === 'pzf') force.equipment.push(...Array(+value).fill(panzerfaustKind));
      else if (key === 'atmm') force.equipment.push(...Array(+value).fill('antiTankMines'));
      else if (key === 'dc') force.equipment.push(...Array(+(value || 1)).fill('demo'));
      else if (key === 'radio') force.equipment.push('radioHolders');
    }
    return force;
  }
  function buildSheetMatchup(id, attacker, defender) {
    const base = contributedScenarios[id];
    const pair = bookPairs[id]?.[attacker + '-' + defender];
    if (!pair && attacker === base.player.faction && defender === base.opponent.faction) return window.SCENARIOS[id];
    const attack = parseSheetForce(attacker, pair ? pair[0] : sheetForces[id][attacker][0]);
    const defend = parseSheetForce(defender, pair ? pair[1] : sheetForces[id][defender][1]);
    const team = (faction, force, source) => ({ faction, soldiers: force.soldiers, reserves: force.reserves,
      equipment: force.equipment, pointLimit: null,
      ...(force.reserves.length && (force.reserveDeck || source.reserveDeck) ? { reserveDeck: force.reserveDeck || source.reserveDeck } : {}) });
    const config = { ...base, ...(pair ? bookOverrides[id] : null),
      name: base.name.replace(/ [A-Z]+ vs [A-Z]+( JUNGLE RULES)?$/, '') + ` ${matchupLabels[attacker]} vs ${matchupLabels[defender]}`,
      player: team(attacker, attack, base.opponent), opponent: team(defender, defend, base.opponent) };
    const { scenario } = buildEditorScenario(config);
    const allowSecondPanzerfaust = scenario.secondaryEquipment.ger?.filter(kind => kind === panzerfaustKind).length === 1;
    return { ...scenario, id, fixedAttackerFaction: attacker, allowSecondPanzerfaust };
  }
  // 表の読み取りや既存設定との食い違いが未確認の組み合わせは、確認が取れるまで開放しない（米対独の既存設定は除く）
  function unsureMatchups(id, attacker, defender) {
    if (attacker === 'us' && defender === 'ger') return false;
    return false;
  }
  for (const id of Object.keys(sheetForces)) {
    const nations = Object.keys(sheetForces[id]);
    window.SCENARIOS[id].matchupKeys = nations.flatMap(a => nations.filter(d => d !== a).map(d => a + '-' + d))
      .filter(key => !unsureMatchups(id, ...key.split('-')));
  }

  // 文書「オリジナル、イギリスと日本のルールについて」のシナリオM〜W・Rの編成。'攻撃側-守備側': [攻撃側, 守備側]
  // M・N は先攻を争う対称のシナリオなので、基本条件の英・日・米の編成どうしも組み合わせる。#(BAR) は米軍44番
  const bookPairs = {
    I: { 'ger-fra': ['1-10', '1,5,6,8-12,27'] },
    O: { 'us-jpn': ['1-9,11,12,16,19;dc', '4-12,16,20,21,25'], 'uk-jpn': ['1-9,14;dc', '4-11,16,21,25'] },
    P: { 'us-ger': ['1-12', '1-10'], 'ger-uk': ['1-10', '1-10'], 'ger-rus': ['1-10', '1-15'], 'ger-us': ['1-10', '1-12'],
      'rus-jpn': ['1-15', '1-13'], 'rus-ger': ['1-15', '1-10'], 'uk-jpn': ['1-10', '1-13'], 'uk-ger': ['1-10', '1-10'],
      'us-jpn': ['1,3-9,11,12,19,20,44', '1-14,23'] },
    Q: { 'us-jpn': ['1-12,17,19,28,44', '1-13'], 'uk-jpn': ['3-8,17,19,21-25', '1-11'], 'rus-jpn': ['1-15,22,23,27', '1-11'],
      'ger-uk': ['2-10,18,22,23,25', '1-8'], 'uk-ger': ['3-8,17,19,21-25', '2,4,6,8-10,12,23'], 'jpn-rus': ['1-15,23', '2-7,12-14,23-26'] },
    R: { 'rus-ger': ['2-9,11,12,22-26', '1-10'], 'ger-uk': ['1-6,10,17,18,22', '1-10'], 'ger-us': ['1-6,10,17,18,22', '1-12'],
      'ger-rus': ['1-6,10,17,18,22', '1-15'], 'uk-ger': ['1,3-6,8,9,17,18,22', '1-10'] },
    S: { 'us-jpn': ['1-5,7-9,11,12,16,17,19', '4-13,16,21,25'], 'uk-jpn': ['1,3-8,14,16,22,23', '4-13,16,21,25'] },
    T: { 'uk-ger': ['1-6,8,9,34', '1-10'], 'ger-uk': ['4-9,23,24,30', '1-10'], 'rus-jpn': ['1-12,23,31', '1-13'],
      'jpn-rus': ['1-11,37', '1-15'], 'jpn-us': ['1-11,37', '3-5,7,9,11,12,42,43'], 'jpn-uk': ['1-11,37', '1-10'] },
    U: { 'jpn-rus': ['1-11,32', '1-15,18;atmm=3'], 'jpn-uk': ['1-11,32', '1-9,20'], 'jpn-us': ['1-12,23,32', '1-9,11-13,19'],
      'rus-jpn': ['1,3-12,21,28,33', '1-14,28;atmm=3'], 'uk-ger': ['3-8,21,22,32', '3-10,23,24;pzf=2'], 'ger-uk': ['1-8,31', '1-9,20'] },
    V: { 'rus-jpn': ['2-9,11-15,17,18,26,27;dc=2', '1-10'], 'rus-ger': ['2-9,11-15,17,18,26,27;dc=2', '1-7'],
      'jpn-rus': ['1-15,17,23,28;dc', '1-12'], 'jpn-us': ['1-15,17,23,28;dc', '1-5,7-9,11,12'], 'jpn-uk': ['1-15,17,23,28;dc', '1-7'],
      'ger-rus': ['1-6,11,12,14,15,19,27', '1-12'], 'ger-uk': ['1-6,11,12,14,15,19,27', '1-7'], 'ger-us': ['1-6,11,12,14,15,19,27', '1-9'],
      'uk-ger': ['1-6,14-17,20,24', '1-7'] },
    W: { 'jpn-rus': ['1-15', '1-15'], 'us-jpn': ['1,3-9,11,12,19,20,44', '1-15,22'], 'uk-jpn': ['1-10', '1-13'], 'uk-ger': ['1-10', '1-10'],
      'ger-rus': ['1-10', '1-15'], 'ger-us': ['1-10', '1-12'], 'ger-uk': ['1-10', '1-10'], 'rus-ger': ['1-15', '1-10'], 'rus-jpn': ['1-15', '1-13'] },
  };
  const symmetricBases = {
    M: { uk: '1-10', jpn: '1-13', us: '3-5,7,9,11,12,42,43' },
    N: { uk: '1-10', jpn: '1-13', us: '3-5,7,9,11,12,42,43' },
  };
  const symmetricPairs = {
    M: [['jpn', '1-13', 'rus', '1-15'], ['ger', '1-10', 'uk', '1-10']],
    N: [['jpn', '1-14,23', 'us', '1,3-9,11,12,19,20,44'], ['jpn', '1-11,18,19', 'uk', '3-8,17,18,21,22']],
  };
  for (const [id, forces] of Object.entries(symmetricBases)) {
    const pairs = bookPairs[id] = {};
    for (const a of Object.keys(forces)) for (const d of Object.keys(forces)) if (a !== d) pairs[a + '-' + d] = [forces[a], forces[d]];
    for (const [a, af, d, df] of symmetricPairs[id]) { pairs[a + '-' + d] = [af, df]; pairs[d + '-' + a] = [df, af]; }
  }
  // 文書の基本条件で既存の設定と違うところ（文書の編成の時だけ使う）
  const bookOverrides = {
    Q: { special: ['Q1', 'Q2', 'Q3'] },
    T: { terrainRemovalCounts: { BUILDINGS: 5 } },
    V: { deckCycles: 5 },
  };
  for (const [id, pairs] of Object.entries(bookPairs)) {
    const scenario = window.SCENARIOS[id];
    if (!scenario) continue;
    const base = contributedScenarios[id];
    scenario.matchupKeys = [...new Set([base.player.faction + '-' + base.opponent.faction, ...Object.keys(pairs)])];
  }
  // シナリオ表（images/シナリオ/Scenario M〜W.gif）の国別の編成。イタリア・フランス・フィンランドが加わる組み合わせだけに使う。
  // [攻撃側, 守備側]。空の欄はその役割では使えない
  const lateSheetForces = {
    M: { ger: '1-10', rus: '1-15', us: '3-5,7,9,11,12,42,43', uk: '1-10', fra: '1-12', ita: '1-18', jpn: '1-13' },
    N: { us: '3,5,7,9,11,12,42,43', uk: '1-10', fra: '1-12', jpn: '1-13' },
    P: { ger: '1-10', rus: '1-15', us: '1-12', uk: '1-10', fra: '1-12', ita: '1-18', jpn: '1-13', fin: '1-9' },
    W: { ger: '1-10', rus: '1-15', us: '1-12', uk: '1-10', fra: '1-12', ita: '1-18', jpn: '1-13', fin: '1-9' },
    R: { ger: ['1-6,10,17,18,22', '1-10'], rus: ['2-9,11,12,22-26', '2-7,12-14,23-26'], us: ['2-5,7-9,11,17,18,26,27', '1-12'],
      uk: ['1,3-6,8,9,17,18,22', '1-10'], fra: ['', '1-12'], ita: ['2-14,16,18,21', '1-18'], jpn: ['', '1-13'] },
    T: { ger: ['4-9,23,24,30', '1-10'], rus: ['1-12,23,31', '1-15'], us: ['7-9,11,19,31,42,43', '3-5,7,9,11,12,42,43'],
      uk: ['1-6,8,9,34', '1-10'], fra: ['1-3,5,6,8-11,35', '1-12'], ita: ['1-4,6-16,18,31', '1-18'], jpn: ['1-11,37', '1-13'] },
    U: { ger: ['1-8,31', '3-10,23,24;pzf=2'], rus: ['1,3-12,21,28,33', '1-15,18;atmm=3'], us: ['1-5,7-9,11,12,19,32', '1-9,11-13,19'],
      uk: ['3-8,17,20-22,33', '1-9,20'], fra: ['1-10,18,19,24,34', '6,7,15-24,27;dc'], ita: ['1-20,32', '1-19,28;dc'],
      jpn: ['1-11,32', '1-14,28;atmm=3'] },
    V: { ger: ['1-6,8,11,14,15,19,27', '1-7'], rus: ['2-9,11-15,17,18,26,27;dc=2', '1-12'], us: ['3-8,11-13,16-20,44', '1-9'],
      uk: ['1-6,14-17,20,25;dc', '1-7'], fra: ['1-4,6-12,14-17,20,25;dc', '1-9'], ita: ['3-18,22-26,28;dc=2', '1-16'],
      jpn: ['1-15,17,23,28;dc', '1-10'], fin: ['1,3-5,10,14,17,18,20,22,24,25', '1-6'] },
    // OL6 の表（A=米 B=英 F=仏 G=独 I=伊 J=日 R=ソ）。[攻撃側, 守備側]
    OL6: { us: ['1-9,11,40', '1-10,13,22'], uk: ['1-6,8,16,17,24,31', '1,2,6-12'],
      fra: ['3,5-10,16,17,19,21,22,35', '1-11,18;dc'], ger: ['3-7,9,18,22-24,38', '3-10,23,24;pzf=2'],
      ita: ['1,3-15,18,22,34', '3-7,9,10,12-19,21,22,28;dc'], jpn: ['3-8,10,20,21,25,31', '1-13,28;atmm=3'],
      rus: ['2-8,11-13,15,22-24,26,36', '1-15,18;atmm=3'] },
    // OL4 の表（A=米 B=英 G=独 J=日 R=ソ。仏・伊は空欄）。攻撃側はAFV1両（米37 Pershing・英39 Churchill VII・独35 King Tiger・ソ39 IS-2）
    // 表の「4xATM」（日本）は対戦車磁気吸着地雷として扱う
    OL4: { us: ['37', '3-8,14,18,20,22,23,27;R2=35'], uk: ['39', '1,2,6,8-12,17,18;R2=42'],
      ger: ['35', '1-5,7,9,10,17,18,27;pzf=2;R1=6,11,19'], jpn: ['', '1,2,4-8,10,13-16,18,20;atmm=4;R2=35'],
      rus: ['39', '2-10,12,18,22-26;atmm=3;R2=38'] },
    // OL5 の表（A=米 B=英 F=仏 G=独 I=伊 J=日 R=ソ）。攻撃側の6番（捕虜）は表に入っていない
    OL5: { us: ['3-5,7-9,11,12,17,18,21', '1-8,10,12'], uk: ['1,3,4,8,15-18,24', '1,4-7,9,12,22'],
      fra: ['3,4,7-12,15-17,21,23', '1,3-6,8-10,19,22'], ger: ['1,3-5,10,15,19,26,27', '3-5,8-10,23,24'],
      ita: ['3-5,7-21,23,24', '1,3,5-7,9-16,19,22'], jpn: ['1,3,4,7,10-15,18-20', '4-8,11-13,21,25,27'],
      rus: ['3-5,7,8,11-13,20,22-26,28', '1,2,4-7,9-11,14,15,24,25'] },
  };
  lateSheetForces.OL4b = lateSheetForces.OL4;
  // シナリオ表の alt（相手国ごとの編成）。文書にない組み合わせだけに使う
  const altSheetPairs = {
    P: { 'jpn-us': ['1-13', '3-5,7,9,11,12,42,43'] },
    V: { 'us-jpn': ['3-8,11-13,16-20,44', '1-10'] },
    W: { 'jpn-us': ['1-13', '3-5,7,9,11,12,42,43'] },
  };
  for (const [id, forces] of Object.entries(lateSheetForces)) {
    const pairs = bookPairs[id] ||= {};
    const base = contributedScenarios[id];
    const basePair = base.player.faction + '-' + base.opponent.faction;
    const role = (faction, index) => Array.isArray(forces[faction]) ? forces[faction][index] : forces[faction];
    // 文書の組み合わせと元の組み合わせはそのまま。表に編成がある残りの組み合わせを表の編成で加える
    for (const a of Object.keys(forces)) for (const d of Object.keys(forces)) {
      const key = a + '-' + d;
      if (a === d || key === basePair || pairs[key] || !role(a, 0) || !role(d, 1)) continue;
      pairs[key] = altSheetPairs[id]?.[key] || [role(a, 0), role(d, 1)];
    }
    const scenario = window.SCENARIOS[id];
    scenario.matchupKeys = [...new Set([base.player.faction + '-' + base.opponent.faction, ...Object.keys(pairs)])];
  }
  window.UF_SHEET_MATCHUP = (id, attacker, defender) =>
    sheetForces[id] || bookPairs[id] ? buildSheetMatchup(id, attacker, defender) : null;

  window.UF_SCENARIO_BOOK = {
    terrainLabels, specialChoices, victoryDetails, jungleMatch, buildDeckRemovals, build: buildScenario,
  };
})();
