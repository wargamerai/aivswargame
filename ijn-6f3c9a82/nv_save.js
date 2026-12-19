// セーブ／ロード（手動）。キャンペーンと戦闘の状態（このゲームが使う localStorage の項目すべて）を JSON ファイルに書き出し、読み込んで再開する
// nv_i18n.js のあと、nv_lang.js の前に読み込む（ボタンと確認文の訳を対訳表に足すため）
(function () {
  const CFG = {
    app: 'kessen-rengo-kantai',
    name: { ja: '決戦連合艦隊', en: 'Decisive-Combined-Fleet' },
    keys: ['hubState', 'campaignState', 'campaignFleet', 'campaignReady', 'battleResult', 'battleResultForCampaign',
      'gunPendingDmg', 'ijnAttackLog', 'manualBattleEnd', 'scenarioMode', 'scenarioRules',
      'fullAutoAI', 'jpAutoAI', 'flagshipMove', 'fogLevel', 'fogOfWar'],
    prefixes: [],
    campaignKey: 'campaignState',
    pages: ['hub.html', 'campaign.html', 'savo.html'],
  };

  // 対訳（英語。ほかの言語は英語にフォールバックする。ボタンだけは各言語）
  const WORDS = {
    'セーブ': { en: 'Save', fr: 'Sauvegarder', de: 'Speichern', it: 'Salva', es: 'Guardar', zh: '保存', ru: 'Сохранить', ko: '저장' },
    'ロード': { en: 'Load', fr: 'Charger', de: 'Laden', it: 'Carica', es: 'Cargar', zh: '读取', ru: 'Загрузить', ko: '불러오기' },
    'ゲームの状態をファイルに保存します': { en: 'Save the game to a file' },
    '保存したファイルから再開します': { en: 'Resume from a saved file' },
    'セーブファイルを読み込めませんでした。': { en: 'Could not read the save file.' },
    'このゲームのセーブファイルではありません。': { en: 'This is not a save file for this game.' },
    '進行中のゲームを、読み込んだセーブデータで置き換えますか？': { en: 'Replace the game in progress with the loaded save?' },
  };
  if (window.NV_I18N_KEYS && window.NV_I18N) {
    let n = 0;
    Object.keys(WORDS).forEach(ja => {
      const id = 'nvsave' + (n++);
      window.NV_I18N_KEYS[ja] = id;
      Object.keys(WORDS[ja]).forEach(l => { (window.NV_I18N[l] = window.NV_I18N[l] || {})[id] = WORDS[ja][l]; });
    });
  }

  const isGameKey = k => CFG.keys.includes(k) || CFG.prefixes.some(p => k.indexOf(p) === 0);
  const pageName = () => decodeURIComponent(location.pathname.split('/').pop() || '');
  const lang = () => document.documentElement.lang || 'ja';
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };

  function collect() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (isGameKey(k)) out[k] = localStorage.getItem(k);
    }
    return out;
  }

  function fileName() {
    const nm = lang() === 'ja' ? CFG.name.ja : CFG.name.en;
    const parts = [nm];
    const camp = read(CFG.campaignKey);
    if (camp && camp.currentTurn) parts.push((lang() === 'ja' ? '第' + camp.currentTurn + '海戦' : 'Battle' + camp.currentTurn));
    const hub = read('hubState');
    if (pageName() === 'hub.html' && hub && hub.combatTurn) parts.push((lang() === 'ja' ? 'ターン' : 'Turn') + hub.combatTurn);
    const d = new Date(), z = v => String(v).padStart(2, '0');
    parts.push(d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()));
    return parts.join('_') + '.json';
  }

  function save() {
    // キャンペーン画面では、画面の最新状態をいったん書き込んでから集める
    if (pageName() === 'campaign.html' && typeof window.saveCampaignState === 'function') { try { window.saveCampaignState(); } catch (e) { /* 何もしない */ } }
    const data = { app: CFG.app, version: 1, savedAt: new Date().toISOString(), page: pageName(), storage: collect() };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function inProgress() {
    return ['hubState', CFG.campaignKey, 'campaignFleet'].some(k => localStorage.getItem(k) !== null);
  }

  async function load(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { alert('セーブファイルを読み込めませんでした。'); return; }
    if (!data || data.app !== CFG.app) { alert('このゲームのセーブファイルではありません。'); return; }
    const st = data.storage;
    if (!st || typeof st !== 'object' || !Object.keys(st).every(k => isGameKey(k) && typeof st[k] === 'string')) { alert('セーブファイルを読み込めませんでした。'); return; }
    if (inProgress() && !confirm('進行中のゲームを、読み込んだセーブデータで置き換えますか？')) return;
    const old = Object.keys(collect());
    old.forEach(k => localStorage.removeItem(k));
    Object.keys(st).forEach(k => localStorage.setItem(k, st[k]));
    const page = CFG.pages.includes(data.page) ? data.page : 'campaign.html';
    location.href = page + location.search;
  }

  window.NV_saveGame = save;
  function input() {
    let inp = document.getElementById('nvSaveFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json,application/json'; inp.id = 'nvSaveFile'; inp.hidden = true;
      inp.onchange = () => { const f = inp.files[0]; inp.value = ''; if (f) load(f); };
      document.body.appendChild(inp);
    }
    return inp;
  }
  if (document.body) input(); else document.addEventListener('DOMContentLoaded', input);
  window.NV_loadGame = () => input().click();
})();
