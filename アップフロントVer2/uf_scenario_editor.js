(() => {
  const storageKey = 'upfront-custom-scenario-j';
  const scenarioFileFormat = 'upfront-scenario';
  const aiPolicies = ['advance', 'hold', 'retreat'];
  const panzerfaustKind = 'panzerfaustHolders';
  const maxPanzerfaust = 2;
  const equipmentKinds = ['demo', panzerfaustKind, 'antiTankMines', 'radioHolders'];
  const desertFactions = ['ita', 'fra'];
  const canPurchasePartisans = (faction, year) => faction === 'fra' || faction === 'ita' && year >= 1943;

  function formationPoints(team, cardCosts) {
    const radio = team.equipment?.includes('radioHolders') && desertFactions.includes(team.faction)
      ? desertRadioCost(team.faction, team.troopType, team.radioStrength ?? 5) : 0;
    const troopMultiplier = team.partisans ? 0.95 :
      ['bersaglieri', 'legionnaires'].includes(team.troopType) ? 1.15 :
      ['blackshirts', 'reservists'].includes(team.troopType) ? 0.85 : 1;
    const personnel = cardCosts.reduce((sum, cost) => sum + (cost ?? 0), 0);
    return Math.ceil(personnel * troopMultiplier) + radio;
  }
  const terrainLabels = {
    BUILDINGS: '建物', WOODS: '森林', HILL: '丘', WALL: '障壁', BRUSH: '繁み',
    GULLY: '涸れ谷', STREAM: '河川', MARSH: '湿地', PILLBOX: 'トーチカ',
    MINEFIELD: '地雷原', WIRE: '鉄条網', SMOKE: '煙幕',
  };
  const dialog = document.createElement('dialog');
  dialog.style.cssText = 'background:#292929;color:#eee;border:1px solid #888;border-radius:8px;width:760px;max-width:calc(100% - 2rem);max-height:85vh;overflow:auto';
  dialog.innerHTML = `
    <style>
      .uf-editor-tabs { display:flex; gap:6px; overflow-x:auto; padding:3px 2px 8px; border-bottom:1px solid #686868; }
      .uf-editor-tabs button { flex:none; padding:8px 12px; border:1px solid #777; border-radius:5px; background:#393939; color:#eee; }
      .uf-editor-tabs button[aria-selected="true"] { background:#dceabb; color:#202716; border-color:#dceabb; font-weight:bold; }
      .uf-editor-panel { padding:12px 0; }
      .uf-editor-panel[hidden] { display:none; }
      .uf-editor-panel fieldset { margin:0; }
      .uf-editor-formation { min-width:0; }
      .uf-editor-formation-layout { display:grid; grid-template-columns:minmax(0, 2fr) minmax(0, 3fr); gap:16px; }
      .uf-editor-roster { max-height:290px; overflow:auto; }
      .uf-editor-formation-preview { min-width:0; max-height:435px; overflow:auto; }
      .uf-editor-formation-preview h3 { margin:4px 0 8px; font-size:1em; }
      .uf-editor-formation-gallery { display:grid; grid-template-columns:repeat(auto-fill, minmax(86px, 1fr)); gap:10px; margin-bottom:12px; }
      .uf-editor-formation-gallery p { grid-column:1 / -1; margin:0; color:#ccc; }
      .uf-editor-formation-gallery figure { margin:0; min-width:0; }
      .uf-editor-formation-gallery button { display:block; width:100%; padding:0; border:0; background:none; cursor:zoom-in; }
      .uf-editor-formation-gallery button[hidden] { display:none; }
      .uf-editor-formation-gallery img { display:block; width:100%; height:auto; border-radius:4px; }
      .uf-editor-card-zoom { background:#222; color:#fff; border:1px solid #777; border-radius:8px; text-align:center; }
      .uf-editor-card-zoom::backdrop { background:rgba(0,0,0,.74); }
      .uf-editor-card-zoom img { display:block; width:auto; height:min(74vh, 680px); max-width:82vw; object-fit:contain; margin:0 auto 8px; }
      .uf-editor-weapon-chit { width:24px; height:24px; object-fit:contain; vertical-align:middle; border-radius:2px; margin:0 4px; }
      .uf-editor-formation-gallery figcaption { margin-top:3px; font-size:0.82em; overflow-wrap:anywhere; }
      @media (max-width:540px) {
        .uf-editor-formation-layout { grid-template-columns:minmax(0, 1fr); }
        .uf-editor-roster { max-height:200px; }
      }
      .uf-editor-panel td, .uf-editor-panel th { padding:5px 8px; text-align:left; }
      .uf-editor-footer { position:sticky; bottom:0; background:#292929; border-top:1px solid #686868; padding:8px 0 2px; }
      .uf-editor-footer [data-message]:empty { display:none; }
    </style>
    <form novalidate>
      <h2 id="uf-editor-title">シナリオエディタ</h2>
      <div class="uf-editor-tabs" role="tablist" aria-label="シナリオ設定">
        <button type="button" role="tab" data-tab="victory">勝利条件</button>
        <button type="button" role="tab" data-tab="special">特別ルール</button>
        <button type="button" role="tab" data-tab="sides">両軍の編成</button>
        <button type="button" role="tab" data-tab="cards">カード・山札</button>
        <button type="button" role="tab" data-tab="saved">保存</button>
        <button type="button" role="tab" data-tab="challenge">チャレンジ</button>
      </div>
      <section class="uf-editor-panel" role="tabpanel" data-panel="victory">
        <div data-victories></div>
        <p><small>複数選んだ場合は、いずれかの条件を先に達成した側が勝ちます。同じ判定で両軍が達成した場合は引き分けです。時間切れの勝敗は、選んだ条件で判定します。</small></p>
      </section>
      <section class="uf-editor-panel" role="tabpanel" data-panel="special">
        <p><label>時間帯 <select name="timeOfDay"><option value="day">昼</option><option value="night">夜</option></select></label></p>
        <p><label>AIの方針
          <select name="aiPolicy">
            <option value="">従来どおり</option>
            <option value="advance">前進</option>
            <option value="hold">死守</option>
            <option value="retreat">後退</option>
          </select>
        </label></p>
        <div data-special></div>
      </section>
      <section class="uf-editor-panel" role="tabpanel" data-panel="sides">
        <p><label>年代 <input name="formationYear" type="number" min="1936" max="1945" placeholder="指定なし" style="width:7em"></label></p>
        <div class="uf-editor-tabs" data-side-tabs role="tablist" aria-label="編成する軍">
          <button type="button" role="tab">自軍</button>
          <button type="button" role="tab">相手軍</button>
        </div>
        <div data-sides></div>
      </section>
      <section class="uf-editor-panel" role="tabpanel" data-panel="cards">
        <p>除外枚数を指定すると、手札から捨てたカードや判定に出たカードを最初の指定枚数まで両軍共通で除外します。その後、残りは地形として使えます。</p>
        <p>「非機能」はチェックした側に対局を通して適用します。同じ地形に「特別ルール」の除外枚数もある場合は、多い方を使います。</p>
        <table>
          <thead><tr><th>カード</th><th>攻撃側で非機能</th><th>守備側で非機能</th><th>最初に除外する枚数</th></tr></thead>
          <tbody data-terrain></tbody>
        </table>
      </section>
      <section class="uf-editor-panel" role="tabpanel" data-panel="saved">
        <label>シナリオ名 <input name="scenarioName" maxlength="60" required value="自由シナリオ"></label>
        <p><button type="button" data-open-file>ファイルから読み込む</button><input type="file" data-scenario-file accept=".json,application/json" hidden></p>
        <p data-browser-saves hidden><label>以前のブラウザ保存 <select name="saved"></select></label> <button type="button" data-load>呼び出す</button></p>
      </section>
      <section class="uf-editor-panel" role="tabpanel" data-panel="challenge">
        <p>シナリオA「パトロール」。自軍は攻撃側です。AIの陣営と部隊は対局を開始するまで伏せられます。</p>
        <p><label>年代 <input type="number" id="challenge-year" min="1936" max="1945" value="1944" required style="width:5em"></label>
          <label>AIのDYO倍率 × <input type="number" id="challenge-multiplier" min="1" step="0.1" value="1.0" style="width:5em"></label>
          <span data-challenge-budget aria-live="polite"></span></p>
        <div data-challenge-formation></div>
      </section>
      <div class="uf-editor-footer">
      <p data-message role="status"></p>
      <button type="button" data-close>閉じる</button>
      <button type="button" data-save>ファイルに保存</button>
      <button type="submit" data-try-scenario>決定して試遊</button>
      <button type="submit" data-try-challenge hidden>編成へ</button>
      </div>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const message = dialog.querySelector('[data-message]');
  let usingDefaultName = true;
  form.elements.scenarioName.addEventListener('input', () => { usingDefaultName = false; });
  dialog.setAttribute('aria-labelledby', 'uf-editor-title');
  const cardZoom = document.createElement('dialog');
  cardZoom.className = 'uf-editor-card-zoom';
  cardZoom.innerHTML = '<img alt=""><button type="button" autofocus>閉じる</button>';
  document.body.append(cardZoom);
  const zoomImage = cardZoom.querySelector('img');
  cardZoom.querySelector('button').addEventListener('click', () => cardZoom.close());
  cardZoom.addEventListener('click', event => {
    if (event.target === cardZoom) cardZoom.close();
  });
  function bindTabs(tabs, panels, idPrefix, onSelect) {
    function selectTab(index, focus = false) {
      tabs.forEach((tab, position) => {
        const active = position === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[position].hidden = !active;
      });
      if (focus) tabs[index].focus();
      onSelect?.(index);
    }
    tabs.forEach((tab, index) => {
      const panel = panels[index];
      tab.id = `${idPrefix}-tab-${index}`;
      panel.id = `${idPrefix}-panel-${index}`;
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', () => selectTab(index));
      tab.addEventListener('keydown', event => {
        const target = { ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
        if (target == null) return;
        event.preventDefault();
        selectTab(target, true);
      });
    });
    selectTab(0);
    return selectTab;
  }
  const tabs = Array.from(dialog.querySelectorAll('[data-tab]'));
  const challengePanel = dialog.querySelector('[data-panel="challenge"]');
  const challengeYear = challengePanel.querySelector('#challenge-year');
  const multiplierField = challengePanel.querySelector('#challenge-multiplier');
  const challengeBudget = challengePanel.querySelector('[data-challenge-budget]');
  const selectTab = bindTabs(tabs, tabs.map(tab => dialog.querySelector(`[data-panel="${tab.dataset.tab}"]`)), 'uf-editor', index => {
    const isChallenge = tabs[index].dataset.tab === 'challenge';
    dialog.querySelector('[data-save]').hidden = isChallenge;
    dialog.querySelector('[data-try-scenario]').hidden = isChallenge;
    dialog.querySelector('[data-try-challenge]').hidden = !isChallenge;
    message.textContent = '';
  });
  function showTab(name) {
    selectTab(tabs.findIndex(tab => tab.dataset.tab === name));
  }

  const presets = Object.values(window.SCENARIOS).filter(scenario => /^[A-X]$/.test(scenario.id));
  const specialChoices = new Map();
  const victoryChoices = new Map();
  const victoryDetails = {
    A: '距離チット4の防御地形に、ピン状態でないカードを合計4枚以上確保する。',
    B: '時間切れに、建物だけの陣地点と損害点の合計で勝負する。',
    C: '守備側Bグループを全滅させるか、トーチカを放棄させる。',
    D: '攻撃側が守備側と相対距離5の防御地形にピン状態でないカードを合計5枚確保するか、守備側を残り1グループにして損害で上回る。',
    E: '距離チット4の防御地形に、ピン状態でないカードを合計4枚以上確保する。時間切れは守備側の勝利。',
  };
  function addSpecial(key, label, rule) {
    const check = document.createElement('input');
    check.type = 'checkbox';
    const field = document.createElement('label');
    field.style.display = 'block';
    field.append(check, label);
    field.dataset.ruleSource = key[0];
    dialog.querySelector('[data-special]').append(field);
    specialChoices.set(key, { check, label, rule });
  }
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
    ['I2', 'ドイツ軍の狙撃・地雷原を非機能にし、ソ連軍をパルチザンとして扱う', { partisans: 'rus', treatAsPlainAttacker: ['SNIPER', 'MINEFIELD'] }],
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
  ];
  for (const [key, label, rule] of fromImages) {
    addSpecial(key, `${key}　${label}${rule ? '' : '（未実装）'}`, rule);
    specialChoices.get(key).check.disabled = !rule;
  }
  for (const [id, count] of Object.entries({ F: 4, H: 4, I: 6, K: 4, L: 5, M: 5, T: 4, U: 4, V: 4, X: 4 })) {
    addSpecial(id + 'buildings', `${id} 捨て札・判定に出た最初の建物${count}枚を除外`,
      { deckRemoval: { type: 'BUILDINGS', count, trigger: 'firstDiscard' } });
  }
  const specialList = dialog.querySelector('[data-special]');
  const specialRows = Array.from(specialList.children);
  for (const id of 'ABCDEFGHIKLMNOPQRSTUVWX') {
    const group = document.createElement('fieldset');
    group.style.marginBottom = '8px';
    const heading = document.createElement('legend');
    heading.textContent = id;
    group.append(heading);
    const rows = specialRows.filter(row => row.dataset.ruleSource === id);
    if (rows.length) group.append(...rows);
    else group.append('指定画像に特別ルール欄なし。');
    if (id === 'X') group.append('特別ルール画像はなく、編成カードの山札除外設定を表示しています。');
    specialList.append(group);
  }
  Object.assign(victoryDetails, {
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
  });
  const victoryList = document.createElement('ul');
  dialog.querySelector('[data-victories]').append(victoryList);
  for (const id of 'ABCDEFGHIKLMNOPQSTUVW') {
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.checked = id === 'B';
    const item = document.createElement('li');
    const label = document.createElement('label');
    label.append(check, `${id}　${victoryDetails[id]}`);
    item.append(label);
    victoryList.append(item);
    victoryChoices.set(id, check);
  }

  const terrainRows = new Map();
  const cardTypes = new Map(Object.entries(terrainLabels));
  for (const card of TERRAIN_CARDS) {
    for (const type of [card.type, card.rightType]) {
      if (type && !cardTypes.has(type)) cardTypes.set(type, type);
    }
  }
  for (const [type, label] of cardTypes) {
    const row = document.createElement('tr');
    const printedCount = Object.hasOwn(terrainLabels, type)
      ? TERRAIN_CARDS.filter(card => card.type === type).length : 0;
    row.innerHTML = `<th scope="row">${label}</th>
      <td><input type="checkbox" aria-label="攻撃側で${label}を非機能にする"></td>
      <td><input type="checkbox" aria-label="守備側で${label}を非機能にする"></td>
      <td>${printedCount ? `<input type="number" min="1" max="${printedCount}" placeholder="なし" aria-label="${label}を最初に除外する枚数" style="width:5em">` : '—'}</td>`;
    dialog.querySelector('[data-terrain]').append(row);
    const [attacker, defender, removalCount] = row.querySelectorAll('input');
    terrainRows.set(type, { attacker, defender, removalCount });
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

  function availability(definition) {
    const date = /(?:登場|利用可能)\s*[：:]?\s*((?:\d{1,2}\/)?\d{4}(?:年(?:\d{1,2}月)?)?\s*(?:[-–—〜～]\s*(?:\d{1,2}\/)?\d{4})?)/.exec(definition?.noteBack || '');
    const years = date?.[1].match(/\d{4}/g)?.map(Number);
    return years ? { from: years[0], until: years[1] } : null;
  }

  function cardAvailableInYear(definition, year) {
    const dates = availability(definition);
    return !year || !dates || (year >= dates.from && (dates.until == null || year <= dates.until));
  }

  function printedPoints(definition) {
    if (!definition || definition.pt == null || !/^\d+$/.test(String(definition.pt).trim())) return null;
    return Number(definition.pt);
  }

  const h1Choice = specialChoices.get('H1');
  const h1Deck = h1Choice.rule.reservesAfter + 1;
  let deckCycles = 3;
  function createFormation(label, index, challenge = false) {
    const panel = document.createElement('section');
    panel.className = 'uf-editor-panel';
    if (!challenge) panel.setAttribute('role', 'tabpanel');
    panel.innerHTML = `<fieldset class="uf-editor-formation">
      <legend>${label}</legend>
      <div class="uf-editor-formation-layout">
        <div data-roster-controls>
          <label>陣営 <select></select></label>
          <div data-desert-troops hidden>
            <label>部隊種別 <select data-troop-type></select></label>
            <label><input type="checkbox" data-partisans> パルチザン（§37）</label>
          </div>
          <p><label>ポイント上限 <input data-point-limit type="number" min="1" max="99999" placeholder="上限なし" style="width:7em"></label>
          <span data-count aria-live="polite"></span></p>
          <div data-roster class="uf-editor-roster"></div>
          <details data-reserve-panel>
            <summary>増援</summary>
            <p><label>登場可能になる山札 <input data-reserve-deck type="number" min="1" step="1" value="${h1Deck}" style="width:4em"></label></p>
            <p><small>開始時の編成と別のカードを選びます。指定した山札に入ると、移動カードで登場できます。</small></p>
            <div data-reserves style="max-height:175px;overflow:auto"></div>
          </details>
          <div data-equipment style="margin-top:12px">
            <b>持ち込む装備</b>
            <label data-radio-strength-control hidden>無線支援の射撃力
              <select data-radio-strength><option>5</option><option>6</option><option>7</option></select>
              <span data-radio-cost></span>
            </label>
          </div>
        </div>
        <aside class="uf-editor-formation-preview">
          <h3>選択したカード</h3>
          <div data-selected-cards class="uf-editor-formation-gallery"></div>
          <section data-reserve-preview hidden>
            <h3>増援</h3>
            <div data-selected-reserves class="uf-editor-formation-gallery"></div>
          </section>
        </aside>
      </div>
    </fieldset>`;
    const field = panel.firstElementChild;
    const faction = field.querySelector('select');
    const preview = field.querySelector('[data-selected-cards]');
    const reservePreview = field.querySelector('[data-reserve-preview]');
    const reserveGallery = field.querySelector('[data-selected-reserves]');
    const roster = field.querySelector('[data-roster]');
    const count = field.querySelector('[data-count]');
    const pointLimit = field.querySelector('[data-point-limit]');
    const year = challenge ? challengeYear : form.elements.formationYear;
    if (challenge) {
      pointLimit.parentElement.hidden = true;
      field.querySelector('[data-reserve-panel]').hidden = true;
    }
    const reserveDeck = field.querySelector('[data-reserve-deck]');
    const reserves = field.querySelector('[data-reserves]');
    for (const [key, team] of Object.entries(FACTIONS)) faction.add(new Option(team.name, key));
    faction.value = index ? 'us' : 'ger';
    const numbersOf = list => Array.from(list.querySelectorAll('input:checked'), input => Number(input.value));
    const maxQuantity = window.INFANTRY_RULES.GROUP_MAX * window.INFANTRY_RULES.MAX_GROUPS_INITIAL;
    const quantity = input => input.validity.valid ? input.valueAsNumber || 0 : 0;
    const selected = () => challenge ? Array.from(roster.querySelectorAll('[data-card-number]'))
      .flatMap(input => Array(quantity(input)).fill(Number(input.dataset.cardNumber))) : numbersOf(roster);
    const selectedReserves = () => numbersOf(reserves);
    const equipment = field.querySelector('[data-equipment]');
    const troopControls = field.querySelector('[data-desert-troops]');
    const troopType = field.querySelector('[data-troop-type]');
    const partisans = field.querySelector('[data-partisans]');
    const radioStrength = field.querySelector('[data-radio-strength]');
    const radioStrengthControl = field.querySelector('[data-radio-strength-control]');
    const radioCost = field.querySelector('[data-radio-cost]');
    const equipmentControls = equipmentKinds.map(kind => {
      const label = document.createElement('label');
      label.style.display = 'block';
      const input = document.createElement(!challenge && kind === panzerfaustKind ? 'select' : 'input');
      input.dataset.equipmentKind = kind;
      if (challenge) {
        input.type = 'number';
        input.min = '0';
        input.max = String(maxQuantity);
        input.step = '1';
        input.value = '0';
        input.style.width = '4em';
      } else if (kind === panzerfaustKind) {
        for (let count = 0; count <= maxPanzerfaust; count++) {
          input.add(new Option(String(count), String(count)));
        }
      } else {
        input.type = 'checkbox';
      }
      const icon = document.createElement('img');
      icon.className = 'uf-editor-weapon-chit';
      icon.alt = '';
      label.append(input, icon, secondaryWeaponLabel(kind, false));
      equipment.append(label);
      return { kind, input, icon };
    });
    const selectedEquipment = () => equipmentControls.flatMap(({ kind, input }) => {
      if (input.disabled) return [];
      const count = challenge ? quantity(input) : kind === panzerfaustKind ? Number(input.value) : Number(input.checked);
      return Array(count).fill(kind);
    });
    const options = () => troopControls.hidden ? {} : {
      troopType: partisans.checked ? 'regular' : troopType.value,
      partisans: partisans.checked,
      radioStrength: Number(radioStrength.value),
    };
    function showCards(gallery, numbers) {
      const cards = numbers.map(num => {
        const def = getSoldierDef(faction.value, num);
        const name = `#${def.cardNumber ?? num} ${def.name}`;
        const card = document.createElement('figure');
        const front = document.createElement('img');
        front.src = soldierFrontImage(faction.value, num, def);
        front.alt = name;
        const enlarge = document.createElement('button');
        enlarge.type = 'button';
        enlarge.title = 'Shift＋クリックで拡大';
        enlarge.setAttribute('aria-label', `${name}を拡大`);
        enlarge.append(front);
        front.addEventListener('error', () => { enlarge.hidden = true; });
        enlarge.addEventListener('click', event => {
          if (!event.shiftKey && event.detail !== 0) return;
          zoomImage.src = front.src;
          zoomImage.alt = name;
          cardZoom.setAttribute('aria-label', name);
          cardZoom.showModal();
        });
        const caption = document.createElement('figcaption');
        caption.textContent = name;
        card.append(enlarge, caption);
        return card;
      });
      if (!cards.length) {
        const empty = document.createElement('p');
        empty.textContent = 'カードが選択されていません。';
        cards.push(empty);
      }
      gallery.replaceChildren(...cards);
    }
    function updatePreview() {
      showCards(preview, selected());
      const reinforcements = selectedReserves();
      reservePreview.hidden = !reinforcements.length;
      showCards(reserveGallery, reinforcements);
    }
    function updateRoster() {
      const starters = selected();
      const reinforcements = selectedReserves();
      const chosen = [...starters, ...reinforcements];
      const costs = chosen.map(num => printedPoints(getSoldierDef(faction.value, num)));
      const selectedYear = year.valueAsNumber;
      partisans.disabled = !canPurchasePartisans(faction.value, selectedYear);
      if (partisans.disabled) partisans.checked = false;
      troopType.disabled = partisans.checked;
      const team = { faction: faction.value, equipment: selectedEquipment(), ...options() };
      radioStrengthControl.hidden = troopControls.hidden || !team.equipment.includes('radioHolders');
      radioCost.textContent = radioStrengthControl.hidden ? '' :
        `${desertRadioCost(team.faction, team.troopType, team.radioStrength)} pt`;
      const known = formationPoints(team, costs);
      const total = costs.includes(null) ? `${known} pt ＋未登録` : `${known} pt`;
      count.textContent = ` 選択 ${starters.length}枚 / ${total}${pointLimit.value ? ' / 上限 ' + pointLimit.value : ''}`;
      for (const input of [...roster.querySelectorAll('input'), ...reserves.querySelectorAll('input')]) {
        const num = Number(challenge ? input.dataset.cardNumber : input.value);
        const def = getSoldierDef(faction.value, num);
        const allowed = challenge ? UF_CHALLENGE.availableInYear(def, selectedYear, faction.value) : cardAvailableInYear(def, selectedYear);
        const otherCards = reserves.contains(input) ? starters : reinforcements;
        input.disabled = challenge ? !allowed && !Number(input.value) : !input.checked && (!allowed || otherCards.includes(num));
        input.parentElement.querySelector('[data-year-warning]').hidden = allowed;
      }
      if (challenge) {
        const points = UF_CHALLENGE.points(faction.value, starters, selectedEquipment());
        count.textContent = ` 選択 ${starters.length}枚 / DYO ${points} pt`;
        const amount = multiplierField.valueAsNumber;
        challengeBudget.textContent = multiplierField.validity.valid && Number.isFinite(amount)
          ? `AIの予算 ${UF_CHALLENGE.budget(points, amount)} pt` : '';
      }
      updatePreview();
    }
    function draw(numbers = [], reserveNumbers = [], equipment = [], team = {}) {
      troopControls.hidden = challenge || !desertFactions.includes(faction.value);
      troopType.replaceChildren(new Option('通常部隊', 'regular'), ...(troopControls.hidden ? [] :
        BASIC_TROOP_TYPES[faction.value].map(([key, label]) => new Option(label, key))));
      troopType.value = team.troopType || 'regular';
      partisans.checked = team.partisans === true;
      radioStrength.value = team.radioStrength ?? 5;
      for (const { kind, input, icon } of equipmentControls) {
        input.disabled = (kind === panzerfaustKind && faction.value !== 'ger') ||
          (kind === 'antiTankMines' && !['ger','rus'].includes(faction.value));
        if (challenge && !Number.isFinite(UF_CHALLENGE.equipmentPrice(kind, faction.value))) input.disabled = true;
        if (challenge || kind === panzerfaustKind) {
          input.value = String(input.disabled ? 0 : equipment.filter(item => item === kind).length);
        } else {
          input.checked = !input.disabled && equipment.includes(kind);
        }
        icon.src = setupEquipmentImage(kind, faction.value);
      }
      roster.replaceChildren();
      reserves.replaceChildren();
      const cards = challenge ? UF_CHALLENGE.playableCards(faction.value) : SOLDIER_CARDS[faction.value]
        .filter(def => def.weaponCat !== 'AFV' || (def.afv && !def.afvButtoned))
        .filter(def => !def.weaponCat.startsWith('対戦車砲') || def.infantryGun);
      cards.sort((a, b) => (a.cardNumber ?? a.num) - (b.cardNumber ?? b.num));
      for (const def of cards) {
        const row = document.createElement('label');
        row.style.display = 'block';
        const input = document.createElement('input');
        if (challenge) {
          input.type = 'number';
          input.min = '0';
          input.max = String(maxQuantity);
          input.step = '1';
          input.value = String(numbers.filter(num => num === def.num).length);
          input.dataset.cardNumber = def.num;
          input.style.width = '4em';
        } else {
          input.type = 'checkbox';
          input.value = def.num;
          input.checked = numbers.includes(def.num);
        }
        const yearWarning = document.createElement('small');
        yearWarning.dataset.yearWarning = '';
        yearWarning.textContent = '（指定年代の対象外）';
        const points = printedPoints(def);
        row.append(input, ` #${def.cardNumber ?? def.num} ${def.name} ${def.weaponCat} · ${points ?? '未登録'} pt`, yearWarning);
        roster.append(row);
        if (!challenge) {
          const reserveRow = row.cloneNode(true);
          reserveRow.firstChild.checked = reserveNumbers.includes(def.num);
          reserves.append(reserveRow);
        }
      }
      updateRoster();
    }
    faction.addEventListener('change', () => draw());
    roster.addEventListener('change', () => updateRoster());
    reserves.addEventListener('change', () => updateRoster());
    if (!challenge) equipment.addEventListener('change', () => updateRoster());
    troopControls.addEventListener('change', () => updateRoster());
    pointLimit.addEventListener('input', () => updateRoster());
    if (challenge) {
      equipment.addEventListener('change', updateRoster);
      multiplierField.addEventListener('input', updateRoster);
    }
    year.addEventListener('input', updateRoster);
    return { panel, faction, selected, selectedReserves, selectedEquipment, options, draw, reserveDeck, pointLimit };
  }
  const sides = ['自軍', '相手軍'].map((label, index) => createFormation(label, index));
  dialog.querySelector('[data-sides]').append(...sides.map(side => side.panel));
  const challengeFormation = createFormation('自軍（攻撃側）', 0, true);
  challengePanel.querySelector('[data-challenge-formation]').append(challengeFormation.panel);
  const sideTabs = Array.from(dialog.querySelector('[data-side-tabs]').children);
  const selectSideTab = bindTabs(sideTabs, sides.map(side => side.panel), 'uf-editor-side');
  function showFormation(index) {
    showTab('sides');
    selectSideTab(index);
  }
  function updateReserveTiming() {
    for (const { reserveDeck } of sides) {
      reserveDeck.max = deckCycles;
      reserveDeck.disabled = h1Choice.check.checked;
      if (reserveDeck.disabled) reserveDeck.value = h1Deck;
    }
  }
  h1Choice.check.addEventListener('change', updateReserveTiming);

  function jungleMatch(first, second) {
    return first === 'jpn' || second === 'jpn';
  }

  function collect() {
    const invalid = form.querySelector('input:invalid:not([data-reserve-deck])');
    if (invalid) {
      showTab(invalid.closest('[data-panel]').dataset.panel);
      const sideIndex = sides.findIndex(side => side.panel.contains(invalid));
      if (sideIndex >= 0) selectSideTab(sideIndex);
      invalid.reportValidity();
      return null;
    }
    const formationYear = form.elements.formationYear.valueAsNumber || null;
    const [player, opponent] = sides.map(side => ({
      faction: side.faction.value,
      soldiers: side.selected(),
      reserves: side.selectedReserves(),
      equipment: side.selectedEquipment(),
      pointLimit: side.pointLimit.valueAsNumber || null,
      ...side.options(),
    }));
    if (player.faction === opponent.faction) {
      showTab('sides');
      message.textContent = '自軍と相手軍は別の陣営を選んでください。';
      return null;
    }
    const emptySide = [player, opponent].findIndex(side => !side.soldiers.length);
    if (emptySide >= 0) {
      showFormation(emptySide);
      message.textContent = `${emptySide ? '相手軍' : '自軍'}の開始時の部隊カードを選んでください。`;
      return null;
    }
    for (const [index, team] of [player, opponent].entries()) {
      const cardDefinitions = [...team.soldiers, ...team.reserves].map(num => getSoldierDef(team.faction, num));
      const unavailable = cardDefinitions.find(def => !cardAvailableInYear(def, formationYear));
      const starters = cardDefinitions.slice(0, team.soldiers.length);
      const groundCards = starters.filter(def => def && !def.afv);
      const vehicles = starters.length - groundCards.length;
      if ((groundCards.length === 1 && !canFormSoloGroup(groundCards[0])) ||
          vehicles + Math.ceil(groundCards.length / 10) > 4) {
        showFormation(index);
        message.textContent = `${index ? '相手軍' : '自軍'}は4グループ以内で編成してください。歩兵は2〜10枚ずつ、車両は1両ずつです。歩兵砲は単独でも編成できます。`;
        return null;
      }
      const costs = cardDefinitions.map(printedPoints);
      const total = formationPoints(team, costs);
      const name = index ? '相手軍' : '自軍';
      if (team.partisans) {
        const error = partisanFormationError({ partisans: team.faction }, team.faction, [...team.soldiers, ...team.reserves]);
        if (error) {
          showFormation(index);
          message.textContent = error;
          return null;
        }
      }
      if (unavailable || (team.pointLimit && (costs.includes(null) || total > team.pointLimit))) {
        showFormation(index);
        if (unavailable) message.textContent = `${name}の #${unavailable.cardNumber ?? unavailable.num} ${unavailable.name} は${formationYear}年に編成できません。`;
        else if (costs.includes(null)) message.textContent = `${name}の編成にポイント未登録のカードがあります。`;
        else message.textContent = `${name}の編成は増援を含めて${total} ptです。上限は${team.pointLimit} ptです。`;
        return null;
      }
      if (planSetupEquipment(team.soldiers, team.faction, team.equipment).size < team.equipment.length) {
        showFormation(index);
        message.textContent = `${name}に、持ち込む装備を分担できる兵士を選んでください。副次兵器は1人につき1つです。`;
        return null;
      }
      const squadSizes = { ger:10, us:12, rus:15 };
      const limit = { ger:2, us:1, rus:3 }[team.faction];
      const infantry = team.soldiers.filter(number => {
        const def = getSoldierDef(team.faction, number);
        return !def?.afv && !def?.infantryGun;
      }).length;
      const max = limit * Math.ceil(infantry / squadSizes[team.faction]);
      const antiTank = team.equipment.filter(kind => kind === panzerfaustKind || kind === 'antiTankMines').length;
      if (limit && antiTank > max) {
        showFormation(index);
        message.textContent = `この編成で指定できる対戦車用の副次兵器は${max}個までです。`;
        return null;
      }
    }
    if (h1Choice.check.checked && !player.reserves.length && !opponent.reserves.length) {
      showTab('sides');
      message.textContent = 'H1の増援を自軍か相手軍から選んでください。';
      return null;
    }
    for (const [index, team] of [player, opponent].entries()) {
      if (!team.reserves.length) continue;
      const reserveDeck = sides[index].reserveDeck;
      const hasVehicle = team.reserves.some(num => getSoldierDef(team.faction, num)?.afv);
      if (team.reserves.some(num => team.soldiers.includes(num)) || team.reserves.length > (hasVehicle ? 1 : 10)) {
        showFormation(index);
        reserveDeck.closest('details').open = true;
        message.textContent = '増援は開始時と重ならないカードから、歩兵など10枚まで、または車両1両を選んでください。';
        return null;
      }
      team.reserveDeck = h1Choice.check.checked ? h1Deck : reserveDeck.valueAsNumber;
      if (!Number.isInteger(team.reserveDeck) || team.reserveDeck < 1 || team.reserveDeck > deckCycles) {
        showFormation(index);
        reserveDeck.closest('details').open = true;
        message.textContent = h1Choice.check.checked
          ? `このシナリオは第${deckCycles}山までです。H1の増援は第${h1Deck}山から登場できます。`
          : `増援が登場可能になる山札を第1山〜第${deckCycles}山から指定してください。`;
        return null;
      }
    }
    const terrainRules = { treatAsPlainAttacker: [], treatAsPlainDefender: [], terrainRemovalCounts: {} };
    for (const [type, { attacker, defender, removalCount }] of terrainRows) {
      if (attacker.checked) terrainRules.treatAsPlainAttacker.push(type);
      if (defender.checked) terrainRules.treatAsPlainDefender.push(type);
      if (removalCount?.value) terrainRules.terrainRemovalCounts[type] = removalCount.valueAsNumber;
    }
    const name = form.elements.scenarioName.value.trim();
    if (!name || /[<>]/.test(name)) {
      showTab('saved');
      message.textContent = 'シナリオ名を入力してください。';
      return null;
    }
    const victories = Array.from(victoryChoices).filter(([, check]) => check.checked).map(([key]) => key);
    if (!victories.length) {
      showTab('victory');
      message.textContent = '勝利条件を1つ以上選んでください。';
      return null;
    }
    const defenderInfantry = opponent.soldiers.filter(num => !getSoldierDef(opponent.faction, num)?.afv).length;
    const defenderVehicles = opponent.soldiers.length - defenderInfantry;
    const special = Array.from(specialChoices).filter(([, choice]) => !choice.check.disabled && choice.check.checked).map(([key]) => key);
    const rules = special.map(key => specialChoices.get(key).rule);
    const blockedForDefender = new Set([...terrainRules.treatAsPlainDefender,
      ...rules.flatMap(rule => rule.treatAsPlain || [])]);
    const unavailableTerrain = new Set([...blockedForDefender,
      ...buildDeckRemovals(terrainRules.terrainRemovalCounts, rules).map(rule => rule.type)]);
    const pillboxStart = victories.some(id => id === 'C' || id === 'O') || rules.some(rule => rule.defenderPillbox);
    if (pillboxStart) {
      const holders = planSetupEquipment(opponent.soldiers, opponent.faction, opponent.equipment);
      const size = editorPillboxSize(opponent.soldiers, opponent.faction, new Set(holders.values()));
      if (size < 2 || Math.ceil((defenderInfantry - size) / 10) + 1 + defenderVehicles > 4) {
        showTab('sides');
        message.textContent = '守備側は、トーチカに入れる兵士2名以上を含め、トーチカの外にも1グループを編成してください。';
        return null;
      }
      if (unavailableTerrain.has('PILLBOX')) {
        showTab('cards');
        message.textContent = 'トーチカを使う勝利条件や特別ルールには、使用可能なトーチカが必要です。';
        return null;
      }
    }
    if ((victories.includes('K') || special.includes('K3')) && !special.includes('K2')) {
      showTab('special');
      message.textContent = 'Kの勝利条件とK3には、区間を切り替えるK2が必要です。';
      return null;
    }
    if (victories.includes('P') && !special.includes('P2')) {
      showTab('special');
      message.textContent = 'Pの勝利条件には初期負傷兵が必要です。P2を選択してください。';
      return null;
    }
    if (special.includes('P2') && (defenderVehicles || defenderInfantry < 6 || opponent.soldiers.some(num =>
        getSoldierDef(opponent.faction, num)?.infantryGun))) {
      showFormation(1);
      message.textContent = 'P2では守備側に歩兵を6名以上選び、車両と歩兵砲を外してください。';
      return null;
    }
    if (special.includes('P2') && (victories.some(id => id === 'C' || id === 'O') ||
        rules.some(rule => rule.defenderPillbox))) {
      showTab('special');
      message.textContent = 'P2の守備側編成とトーチカ開始は併用できません。';
      return null;
    }
    if (special.includes('I2')) {
      const error = player.faction === 'ger' && opponent.faction === 'rus'
        ? partisanFormationError({ partisans: 'rus' }, 'rus', [...opponent.soldiers, ...opponent.reserves])
        : 'I2を使うには、攻撃側をドイツ軍、守備側をソ連軍に指定してください。';
      if (error) {
        showTab('sides');
        message.textContent = error;
        return null;
      }
    }
    const jungleGame = victories.includes('N') || (special.includes('Q3') && jungleMatch(player.faction, opponent.faction));
    if (jungleGame && (special.includes('W2') || special.includes('G1'))) {
      showTab('special');
      message.textContent = 'ジャングルでは建物が森林になるため、建物で開始するW2とG1は併用できません。';
      return null;
    }
    if (special.includes('W2') && (blockedForDefender.has('BUILDINGS') ||
        victories.some(id => id === 'C' || id === 'O') || rules.some(rule => rule.defenderPillbox))) {
      showTab('special');
      message.textContent = 'W2には使用可能な建物が必要です。トーチカ開始とは併用できません。';
      return null;
    }
    if (special.includes('W3') && !opponent.soldiers.some(num =>
        surpriseReadyRifleman(getSoldierDef(opponent.faction, num)))) {
      showFormation(1);
      message.textContent = 'W3を使うには守備側に士気3の小銃兵が1人以上必要です。';
      return null;
    }
    if (rules.some(rule => rule.defenderBonusBuilding) && unavailableTerrain.has('BUILDINGS')) {
      showTab('special');
      message.textContent = 'G1を使うには、開始時に建物を使用できる設定にしてください。';
      return null;
    }
    if (rules.some(rule => rule.defenderGuaranteedTerrain) && !TERRAIN_CARDS.some(card =>
        Object.hasOwn(terrainLabels, card.type) && !unavailableTerrain.has(card.type) &&
        !['SMOKE', 'WIRE', 'MINEFIELD'].includes(card.type))) {
      showTab('special');
      message.textContent = 'H3を使うには、初期配置に使用できる地形が必要です。';
      return null;
    }
    const timeOfDay = form.elements.timeOfDay.value;
    const aiPolicy = form.elements.aiPolicy.value || undefined;
    return { name, player, opponent, formationYear, deckCycles, timeOfDay, aiPolicy, ...terrainRules, victories, special };
  }

  function library() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(value) ? value.filter(entry => typeof entry?.name === 'string' &&
        Array.isArray(entry.player?.soldiers) && Array.isArray(entry.opponent?.soldiers)) : [];
    } catch { return []; }
  }
  function refreshLibrary() {
    const entries = library();
    const select = form.elements.saved;
    select.replaceChildren(new Option('選択してください', ''));
    for (const entry of entries) select.add(new Option(entry.name, entry.name));
    select.closest('[data-browser-saves]').hidden = !entries.length;
  }
  function load(saved) {
    if (saved) form.elements.formationYear.value = saved.formationYear ?? '';
    sides.forEach((side, index) => {
      const team = saved?.[index ? 'opponent' : 'player'];
      if (team && Object.hasOwn(FACTIONS, team.faction)) side.faction.value = team.faction;
      if (saved) {
        side.pointLimit.value = team?.pointLimit ?? '';
        side.reserveDeck.value = team?.reserveDeck ?? h1Deck;
      }
      const equipment = saved ? (team?.equipment || equipmentKinds.flatMap(kind => {
        const count = team?.secondary?.[kind === 'demo' ? 'demoHolders' : kind]?.length || 0;
        return Array(Math.min(count, kind === panzerfaustKind ? maxPanzerfaust : 1)).fill(kind);
      })) : side.selectedEquipment();
      side.draw(team?.soldiers || side.selected(), saved ? (team?.reserves || []) : side.selectedReserves(), equipment,
        team || side.options());
    });
    if (saved) {
      form.elements.scenarioName.value = saved.name;
      usingDefaultName = false;
      deckCycles = saved.deckCycles ?? 3;
      form.elements.timeOfDay.value = saved.timeOfDay === 'night' ? 'night' : 'day';
      form.elements.aiPolicy.value = aiPolicies.includes(saved.aiPolicy) ? saved.aiPolicy : '';
      for (const [key, check] of victoryChoices) check.checked = (saved.victories || [saved.victory || 'B']).includes(key);
      for (const [key, choice] of specialChoices) choice.check.checked = (saved.special || []).includes(key);
      for (const [type, { attacker, defender, removalCount }] of terrainRows) {
        const bothSides = saved.treatAsPlain?.includes(type);
        attacker.checked = bothSides || !!saved.treatAsPlainAttacker?.includes(type);
        defender.checked = bothSides || !!saved.treatAsPlainDefender?.includes(type);
        if (removalCount) removalCount.value = saved.terrainRemovalCounts?.[type] ?? '';
      }
    }
    updateReserveTiming();
    message.textContent = '';
  }
  function openEditor(tab = 'victory') {
    if (dialog.open) return;
    window.AFV?.registerCards();
    registerOrdnanceCards();
    load();
    challengeFormation.draw(challengeFormation.selected(), [], challengeFormation.selectedEquipment());
    refreshLibrary();
    if (usingDefaultName) form.elements.scenarioName.value = LANG === 'ja' ? '自由シナリオ' : langTranslate('自由シナリオ');
    showTab(tab);
    dialog.showModal();
  }
  window.UF_SCENARIO_EDITOR = { open: openEditor };
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-load]').addEventListener('click', () => {
    const saved = library().find(entry => entry.name === form.elements.saved.value);
    if (saved) load(saved);
  });
  function readScenarioConfig(saved) {
    if (saved?.format !== scenarioFileFormat || saved.version !== 1) return null;
    const config = saved.scenario;
    return validScenarioFile(config) ? config : null;
  }

  function validEquipment(team) {
    const equipment = team.equipment;
    if (equipment == null) return true;
    if (!Array.isArray(equipment) || equipment.some(kind => !equipmentKinds.includes(kind))) return false;
    if (team.faction !== 'ger' && equipment.includes(panzerfaustKind)) return false;
    return equipmentKinds.every(kind =>
      equipment.filter(item => item === kind).length <= (kind === panzerfaustKind ? maxPanzerfaust : 1));
  }

  function validScenarioFile(config) {
    if (typeof config?.name !== 'string' || !config.name.trim() || /[<>]/.test(config.name)) return false;
    if (config.deckCycles != null && (!Number.isInteger(config.deckCycles) || config.deckCycles < 1)) return false;
    if (config.timeOfDay != null && !['day', 'night'].includes(config.timeOfDay)) return false;
    if (config.aiPolicy != null && !aiPolicies.includes(config.aiPolicy)) return false;
    if (['victories', 'special', 'treatAsPlain', 'treatAsPlainAttacker', 'treatAsPlainDefender'].some(key =>
        config[key] != null && (!Array.isArray(config[key]) || config[key].some(value => typeof value !== 'string')))) return false;
    const victories = config.victories?.length ? config.victories : [config.victory || 'B'];
    if (victories.some(key => !victoryChoices.has(key))) return false;
    if (config.terrainRemovalCounts != null && (typeof config.terrainRemovalCounts !== 'object' ||
        Array.isArray(config.terrainRemovalCounts) || Object.entries(config.terrainRemovalCounts).some(([type, count]) =>
          !terrainRows.has(type) || !Number.isInteger(count) || count < 1))) return false;
    return [config.player, config.opponent].every(team =>
      team && Object.hasOwn(FACTIONS, team.faction) && Array.isArray(team.soldiers) &&
      team.soldiers.every(Number.isInteger) && (team.reserves == null ||
        (Array.isArray(team.reserves) && team.reserves.every(Number.isInteger))) &&
      (team.reserveDeck == null || (Number.isInteger(team.reserveDeck) &&
        team.reserveDeck >= 1 && team.reserveDeck <= (config.deckCycles ?? 3))) &&
      (team.troopType == null || desertFactions.includes(team.faction) &&
        (team.troopType === 'regular' || BASIC_TROOP_TYPES[team.faction].some(([key]) => key === team.troopType))) &&
      (team.radioStrength == null || desertFactions.includes(team.faction) && [5, 6, 7].includes(team.radioStrength)) &&
      (team.partisans == null || team.partisans === false ||
        team.partisans === true && canPurchasePartisans(team.faction, config.formationYear) &&
        (team.troopType == null || team.troopType === 'regular')) &&
      validEquipment(team)) && config.player.faction !== config.opponent.faction;
  }

  const scenarioFileInput = dialog.querySelector('[data-scenario-file]');
  let scenarioReader;
  dialog.querySelector('[data-open-file]').addEventListener('click', () => scenarioFileInput.click());
  dialog.addEventListener('close', () => scenarioReader?.abort());
  scenarioFileInput.addEventListener('change', () => {
    const file = scenarioFileInput.files[0];
    scenarioFileInput.value = '';
    if (!file) return;
    scenarioReader?.abort();
    const reader = new FileReader();
    scenarioReader = reader;
    reader.addEventListener('load', () => {
      let saved;
      try { saved = JSON.parse(reader.result); } catch { /* エラー表示は形式が異なる場合と共通 */ }
      const config = readScenarioConfig(saved);
      if (!config) {
        message.textContent = 'Up Frontのシナリオファイルを読み込めませんでした。';
        return;
      }
      load(config);
      message.textContent = `${config.name}を読み込みました。`;
    });
    reader.addEventListener('error', () => {
      message.textContent = 'シナリオファイルを読み込めませんでした。';
    });
    reader.readAsText(file);
  });

  dialog.querySelector('[data-save]').addEventListener('click', () => {
    const config = collect();
    if (!config) return;
    const saved = { format: scenarioFileFormat, version: 1, scenario: config };
    const data = new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    try {
      const url = URL.createObjectURL(data);
      link.href = url;
      link.download = config.name.replace(/[\\/:*?"|]/g, '_') + '.json';
      document.body.append(link);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      message.textContent = `${link.download}のダウンロードを開始しました。`;
    } catch {
      message.textContent = 'シナリオファイルを保存できませんでした。';
    } finally {
      link.remove();
    }
  });
  function buildEditorScenario(config) {
    const { name, player, opponent, formationYear, deckCycles = 3, timeOfDay = 'day', aiPolicy,
      treatAsPlainAttacker, treatAsPlainDefender, terrainRemovalCounts } = config;
    const victories = config.victories?.length ? config.victories : [config.victory || 'B'];
    const special = config.special || [];
    const rules = special.map(key => specialChoices.get(key)?.rule).filter(Boolean);
    const teams = [player, opponent];
    const partisans = [...rules.flatMap(rule => rule.partisans || []),
      ...teams.filter(team => team.partisans).map(team => team.faction)];
    const scenario = {
      id: 'custom', name, attackerRole: 'player', firstPlayer: player.faction,
      onlyFactions: [player.faction, opponent.faction],
      formationYear: formationYear ?? null,
      pointLimits: { [player.faction]: player.pointLimit ?? null, [opponent.faction]: opponent.pointLimit ?? null },
      factions: Object.fromEntries([player, opponent].map(team => [team.faction, { soldierList: team.soldiers }])),
      secondaryEquipment: { [player.faction]: player.equipment, [opponent.faction]: opponent.equipment },
      defenderPillbox: rules.some(rule => rule.defenderPillbox),
      defenderBonusBuilding: rules.some(rule => rule.defenderBonusBuilding),
      defenderGuaranteedTerrain: rules.some(rule => rule.defenderGuaranteedTerrain),
      partisans: partisans.length <= 1 ? partisans[0] : partisans,
      troopTypes: Object.fromEntries(teams.filter(team => desertFactions.includes(team.faction))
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
      eliteAttackers: rules.some(rule => rule.eliteAttackers),
      randomDefenderReinforcements: rules.some(rule => rule.randomDefenderReinforcements),
      jungleMode: victories.includes('N') ||
        (rules.some(rule => rule.japanJungle) && jungleMatch(player.faction, opponent.faction)),
      openingBuildings: rules.some(rule => rule.openingBuildings),
      surprisePinning: rules.some(rule => rule.surprisePinning),
      surpriseSniper: rules.some(rule => rule.surpriseSniper),
      deckCycles, timeOfDay, aiPolicy, victoryPreset: victories[0], victoryPresets: victories,
      treatAsPlain: [...new Set([...(config.treatAsPlain || []), ...rules.flatMap(rule => rule.treatAsPlain || [])])],
      treatAsPlainAttacker: [...new Set([...(treatAsPlainAttacker || []), ...rules.flatMap(rule => rule.treatAsPlainAttacker || [])])],
      treatAsPlainDefender: treatAsPlainDefender || [],
      deckRemovals: buildDeckRemovals(terrainRemovalCounts || {}, rules),
      victory: window.SCENARIOS[victories[0]]?.victory,
      victoryLabels: victories.map(id => id + ' ' + victoryDetails[id]),
      specialLabels: special.map(key => specialChoices.get(key)).filter(choice =>
        Object.keys(choice.rule).some(key => !['treatAsPlain', 'treatAsPlainAttacker', 'deckRemoval'].includes(key)))
        .map(choice => choice.label),
    };
    return { faction: player.faction, scenario };
  }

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
      opponent: {"faction": "ger", "soldiers": [1, 2, 3, 4, 5, 7, 9, 10, 17, 18, 20], "reserves": [], "equipment": ["panzerfaustHolders"], "pointLimit": null},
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
      opponent: {"faction": "ger", "soldiers": [3, 5, 8, 9, 10, 23, 28], "reserves": [2, 6, 16, 17], "equipment": ["panzerfaustHolders"], "pointLimit": null, "reserveDeck": 2},
      formationYear: null,
      deckCycles: 3,
      timeOfDay: "day",
      treatAsPlainAttacker: ["PILLBOX", "MINEFIELD", "SNIPER"],
      treatAsPlainDefender: ["PILLBOX", "MINEFIELD"],
      terrainRemovalCounts: {"BUILDINGS": 4},
      victories: ["H"],
      special: ["H2", "H3", "Hbuildings"],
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
      opponent: {"faction": "ger", "soldiers": [4, 9, 10, 13, 23, 25], "reserves": [], "equipment": [], "pointLimit": null},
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
  for (const [id, config] of Object.entries(contributedScenarios)) {
    const { scenario } = buildEditorScenario(config);
    const allowSecondPanzerfaust = scenario.secondaryEquipment.ger?.filter(kind => kind === panzerfaustKind).length === 1;
    window.SCENARIOS[id] = { ...scenario, id, fixedAttackerFaction: config.player.faction, allowSecondPanzerfaust };
  }

  // シナリオ表（images/シナリオ/Scenario F〜L.gif）の国別の使用カード。[攻撃側, 守備側]
  // 書式: "番号" に ;pzf=N ;atmm=N ;dc ;radio ;R=番号（増援・H のみ）を付ける。
  // ドイツの車両は表の30→内部31（SPW 251/1）、表の31→内部1031（SdKfz 231）。
  // パンツァーファウストの「2x」は、従来どおり1個＋選択で2個目（allowSecondPanzerfaust）。
  const sheetForces = {
    F: {
      ger: ['3-7,9,23,24,31', '3-10,23,24;pzf=1'],
      rus: ['3-12,19,26,28,40', '1-15,18;atmm=3'],
      us: ['3-9,11,18,20,32', '1-10,13,22'],
      uk: ['4,6-8,12,21,22,25,32', '1,2,6-12'],
      jpn: ['3-10,20,21,25,32', '1-13,28;atmm=3'],
    },
    G: {
      ger: ['1,8-10,12,18,22,24,40', '1-5,7,9,10,17,18;pzf=1'],
      rus: ['2-9,12,13,24-26,34', '2-10,12,18,22-26;atmm=3'],
      us: ['3-9,18,20,25,34', '3-8,13,18,20,22,23,27'],
      uk: ['12,15-19,21,22,42', '1,2,6,8-10,12,17,18,20'],
      jpn: ['1-12,18-20,35', '1-11,20,26,28;atmm=3'],
    },
    H: {
      ger: ['3-10,23,24,42', '3,5,8-10,23,28;pzf=1;R=2,4,6,17'],
      rus: ['1,6-15,21,28,32;R=37', '2-8,12,18,20,26,29;atmm=2;R=22-25'],
      us: ['3-5,7-9,11,12,18,20,23,25,41', '3-8,18,29;R=9,11-13,20'],
      uk: ['1-10,37', '1-4,17,18,27;R=6-9,24,26'],
      jpn: ['1-11,18,20,33;dc', '1-6,18-20,29;atmm=2;R=12-15,28'],
    },
    K: {
      ger: ['1-5,10,15,19,26,27', '3-5,7-10,22-24'],
      rus: ['2-8,12,13,20,22-26', '1,4-7,9-11,13-15,20-22,28'],
      us: ['3-5,7-9,11,12,17,18,20,21', '1,2,4-8,10-12,19,26'],
      uk: ['1,3,4,6,15-18,22,24', '5,9,10,12,15,16,18,19,21,22'],
      jpn: ['1-4,6,10-15,18-20', '6-13,15,19,21,25-27'],
    },
    L: {
      ger: ['1-10,15,17,22,46;radio', '4,9,10,13,23-25'],
      rus: ['2-15,20,23,26,28,32;radio', '2,5,10-16,18,26,27;radio'],
      us: ['3-8,10-12,18-23,40', '1,2,4-8,15,28'],
      uk: ['1-10,12,15,16,34;dc;radio', '1,2,5,6,8,13,23'],
      jpn: ['1-15,18,19,23,24,36;radio', '1,2,4-8,16,23,25'],
    },
  };
  const matchupLabels = { us: 'US', ger: 'GE', rus: 'RUS', uk: 'UK', jpn: 'JAP' };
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
      else if (key === 'pzf') force.equipment.push(...Array(+value).fill(panzerfaustKind));
      else if (key === 'atmm') force.equipment.push(...Array(+value).fill('antiTankMines'));
      else if (key === 'dc') force.equipment.push('demo');
      else if (key === 'radio') force.equipment.push('radioHolders');
    }
    return force;
  }
  function buildSheetMatchup(id, attacker, defender) {
    const base = contributedScenarios[id];
    if (attacker === base.player.faction && defender === base.opponent.faction) return window.SCENARIOS[id];
    const attack = parseSheetForce(attacker, sheetForces[id][attacker][0]);
    const defend = parseSheetForce(defender, sheetForces[id][defender][1]);
    const team = (faction, force, source) => ({ faction, soldiers: force.soldiers, reserves: force.reserves,
      equipment: force.equipment, pointLimit: null, ...(force.reserves.length && source.reserveDeck ? { reserveDeck: source.reserveDeck } : {}) });
    const config = { ...base,
      name: base.name.replace(/ US vs (GE|JAP)( JUNGLE RULES)?$/, '') + ` ${matchupLabels[attacker]} vs ${matchupLabels[defender]}`,
      player: team(attacker, attack, base.opponent), opponent: team(defender, defend, base.opponent) };
    const { scenario } = buildEditorScenario(config);
    const allowSecondPanzerfaust = scenario.secondaryEquipment.ger?.filter(kind => kind === panzerfaustKind).length === 1;
    return { ...scenario, id, fixedAttackerFaction: attacker, allowSecondPanzerfaust };
  }
  // 表の読み取りや既存設定との食い違いが未確認の組み合わせは、確認が取れるまで開放しない（米対独の既存設定は除く）
  function unsureMatchups(id, attacker, defender) {
    if (attacker === 'us' && defender === 'ger') return false;
    if (['G', 'H', 'L'].includes(id) && defender === 'ger') return true; // ドイツ守備側の番号が既存設定と食い違う
    if (id === 'H' && ['rus', 'jpn'].includes(defender)) return true; // ATMMの数が不明
    if (id === 'F' && attacker === 'ger') return true; // ドイツ車両31番の対応が未確認
    return false;
  }
  for (const id of Object.keys(sheetForces)) {
    const nations = Object.keys(sheetForces[id]);
    window.SCENARIOS[id].matchupKeys = nations.flatMap(a => nations.filter(d => d !== a).map(d => a + '-' + d))
      .filter(key => !unsureMatchups(id, ...key.split('-')));
  }
  window.UF_SHEET_MATCHUP = (id, attacker, defender) =>
    sheetForces[id] ? buildSheetMatchup(id, attacker, defender) : null;

  function startEditorScenario(config, returnToEditor) {
    const { faction, scenario } = buildEditorScenario(config);
    setupState.fromCampaign = false;
    setupState.aiFactionOverride = null;
    openSetupScreen(faction, scenario, false, returnToEditor);
  }

  window.UF_SCENARIO_FILES = {
    format: scenarioFileFormat,
    open(saved) {
      const config = readScenarioConfig(saved);
      if (!config) return false;
      window.AFV?.registerCards();
      registerOrdnanceCards();
      for (const team of [config.player, config.opponent]) {
        if (!team.soldiers.length || [...team.soldiers, ...(team.reserves || [])].some(number =>
            printedSoldierNumber(number) !== number || !getSoldierDef(team.faction, number))) return false;
        if (planSetupEquipment(team.soldiers, team.faction, team.equipment).size < (team.equipment?.length || 0)) return false;
        if (team.partisans && partisanFormationError({ partisans: team.faction }, team.faction,
            [...team.soldiers, ...(team.reserves || [])])) return false;
      }
      startEditorScenario(config, false);
      return true;
    },
  };

  function startChallenge() {
    const faction = challengeFormation.faction.value;
    const formationYear = challengeYear.valueAsNumber;
    if (!challengeYear.validity.valid || !Number.isInteger(formationYear)) {
      message.textContent = radioText('1936年から1945年までの年代を指定してください。',
        'Choose a year between 1936 and 1945.');
      challengeYear.focus();
      return;
    }
    const invalidCount = challengeFormation.panel.querySelector('input:invalid');
    if (invalidCount) {
      message.textContent = radioText('兵士と装備の数を整数で指定してください。', 'Use whole numbers for soldiers and equipment.');
      invalidCount.focus();
      return;
    }
    const selections = challengeFormation.selected();
    const unavailable = selections.map(number => getSoldierDef(faction, number))
      .find(def => !UF_CHALLENGE.availableInYear(def, formationYear, faction));
    if (unavailable) {
      message.textContent = radioText(
        `${unavailable.name}は${formationYear}年に編成できません。個数を0にするか、年代を変更してください。`,
        `${unavailable.name} is unavailable in ${formationYear}. Set its quantity to 0 or change the year.`);
      return;
    }
    const soldiers = UF_CHALLENGE.uniqueSoldiers(selections);
    const equipment = challengeFormation.selectedEquipment();
    const multiplier = multiplierField.valueAsNumber;
    if (!multiplierField.validity.valid || !Number.isSafeInteger(Math.round(multiplier * 10))) {
      message.textContent = radioText('AIのDYO倍率は1.0以上、0.1刻みで指定してください。',
        'Use an AI DYO multiplier of at least 1.0, in steps of 0.1.');
      multiplierField.focus();
      return;
    }
    if (!UF_CHALLENGE.validFormation(faction, soldiers)) {
      message.textContent = radioText('戦力を選び、4グループ以内に収めてください。車両は1両で1グループです。',
        'Choose a force that fits in four groups. Each vehicle forms its own group.');
      return;
    }
    if (planSetupEquipment(soldiers, faction, equipment).size < equipment.length) {
      message.textContent = radioText('選んだ装備を分担できる兵士を編成してください。',
        'Select enough eligible soldiers to carry the equipment.');
      return;
    }
    const points = UF_CHALLENGE.points(faction, soldiers, equipment);
    const budget = UF_CHALLENGE.budget(points, multiplier);
    if (!Number.isSafeInteger(budget)) {
      message.textContent = radioText('AIのDYO倍率を下げてください。', 'Choose a smaller AI DYO multiplier.');
      return;
    }
    const scenario = {
      ...window.SCENARIOS.A,
      name: radioText('チャレンジ', 'Challenge'),
      attackerRole: 'player',
      firstPlayer: faction,
      timeOfDay: 'day',
      formationYear,
      factions: { [faction]: { soldierList: soldiers } },
      secondaryEquipment: { [faction]: equipment },
      challenge: { points, budget, multiplier },
    };
    setupState.fromCampaign = false;
    setupState.aiFactionOverride = null;
    dialog.close();
    openSetupScreen(faction, scenario, false, true);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!challengePanel.hidden) {
      startChallenge();
      return;
    }
    const config = collect();
    if (!config) return;
    dialog.close();
    startEditorScenario(config, true);
  });
})();
