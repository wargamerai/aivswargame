'use strict';
// アクセス解析（GoatCounter）は外した。待っているページのために「準備できた」の合図だけ出す
(() => {
  const ready = () => document.dispatchEvent(new Event('game-analytics-ready'));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once: true});
  else ready();
})();
