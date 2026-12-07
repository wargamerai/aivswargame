(() => {
  'use strict';

  const params = new URLSearchParams(location.search);
  if (params.get('direct') !== '1') return;

  let match;
  try {
    const active = window.parent !== window && window.parent.WAS_DIRECT_MATCH;
    if (active?.credentials.id === params.get('room')) match = active;
  } catch {
    // The standalone game may have been opened outside its direct match tab.
  }

  window.WAS_DIRECT_PLAY = match || { credentials: null };
  window.WAS_ROOM_FETCH = (path, options) => match
    ? match.fetch(path, options)
    : Promise.reject(new Error('Open the game from the direct invitation page.'));
})();
