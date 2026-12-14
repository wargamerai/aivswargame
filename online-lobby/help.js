(() => {
  'use strict';

  const query = new URLSearchParams(location.search);
  const language = query.get('lang') === 'ja' ? 'ja' : 'en';
  document.documentElement.lang = language;

  for (const section of document.querySelectorAll('[data-guide-lang]')) {
    section.hidden = section.dataset.guideLang !== language;
  }
  for (const link of document.querySelectorAll('[data-guide-switch]')) {
    if (link.dataset.guideSwitch === language) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  const heading = document.querySelector(`[data-guide-lang="${language}"] h1`).textContent;
  const lobby = document.querySelector(`[data-guide-lang="${language}"][data-guide-lobby]`).textContent;
  document.title = `${heading} | ${lobby}`;

  for (const link of document.querySelectorAll('[data-guide-link]')) {
    const url = new URL(link.href);
    for (const name of ['firebase', 'firebaseTestClient', 'game']) {
      if (query.has(name)) url.searchParams.set(name, query.get(name));
    }
    link.href = url.href;
  }
})();
