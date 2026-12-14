(function () {
  'use strict';

  const sides = ['allies', 'axis'];
  const credentialPrefix = window.WAS_FIREBASE_LOBBY?.credentialPrefix || '';
  const formats = new Map([
    ['war-at-sea-online-save', { game: 'war-at-sea', path: '/api/rooms/restore', maxSize: 800 * 1024 }],
    ['sail-online-save', { game: 'sail', path: '/online/lobby-rooms/restore', maxSize: 800 * 1024 }],
    ['up-front-online-save', { game: 'up-front', path: '/api/rooms/restore', maxSize: 3 * 1024 * 1024 }],
  ]);
  const maxSize = Math.max(...Array.from(formats.values(), format => format.maxSize));

  function remember({ id, token, seat }) {
    if (window.WAS_DIRECT_PLAY) {
      const active = window.WAS_DIRECT_PLAY.credentials;
      return active?.id === id && active.token === token && active.seat === seat;
    }
    const value = JSON.stringify({ id, token, seat });
    const keys = {
      sessionStorage: credentialPrefix + 'wasOnlineRoom:' + id,
      localStorage: credentialPrefix + 'wasOnlineSeat:' + id + ':' + seat,
    };
    let saved = false;
    for (const [storage, key] of Object.entries(keys)) {
      try {
        window[storage].setItem(key, value);
        saved = true;
      } catch {
        // A browser may allow one type of storage and deny the other.
      }
    }
    return saved;
  }

  function readSeat(id, seat) {
    if (window.WAS_DIRECT_PLAY) {
      const active = window.WAS_DIRECT_PLAY.credentials;
      return active?.id === id && (!seat || active.seat === seat) ? active : null;
    }
    const read = (storage, key, expected) => {
      try {
        const value = JSON.parse(window[storage].getItem(key) || 'null');
        return value?.id === id && typeof value.token === 'string' &&
          sides.includes(value.seat) && (!expected || value.seat === expected) ? value : null;
      } catch {
        return null;
      }
    };
    const session = read('sessionStorage', credentialPrefix + 'wasOnlineRoom:' + id, seat);
    if (session) return session;
    const candidates = (seat ? [seat] : sides)
      .map(side => read('localStorage', credentialPrefix + 'wasOnlineSeat:' + id + ':' + side, side))
      .filter(Boolean);
    return candidates.length === 1 ? candidates[0] : null;
  }

  // 部屋の中で陣営を入れ替えた時に、前の陣営の欄に残った自分の参加情報を消す
  function forget(id, seat, token) {
    if (window.WAS_DIRECT_PLAY || !sides.includes(seat)) return;
    const key = credentialPrefix + 'wasOnlineSeat:' + id + ':' + seat;
    try {
      const value = JSON.parse(window.localStorage.getItem(key) || 'null');
      if (value?.id === id && value.token === token) window.localStorage.removeItem(key);
    } catch {
      // Storage can be unavailable; the stale record is cleaned up with the room list.
    }
  }

  function download(save) {
    const file = new Blob([JSON.stringify(save)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    if (save.game === 'war-at-sea') {
      link.download = `War-at-Sea-T${save.snapshot.vars.currentTurn}-P${save.snapshot.vars.phaseIdx}.json`;
    } else if (save.game === 'sail') {
      link.download = `Sail-T${save.snapshot.turn}-${save.snapshot.phase}.json`;
    } else {
      link.download = 'Up-Front-online-save.json';
    }
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(file, game) {
    const invalid = () => Object.assign(new Error('このロビーに対応したオンライン対戦の保存ファイルを選んでください。'), { code: 'invalidSave' });
    if (!file || !file.size || file.size > maxSize) throw invalid();
    let save;
    try {
      save = JSON.parse(await file.text());
    } catch {
      throw invalid();
    }
    const format = formats.get(save?.format);
    if (!format || (game && game !== format.game) || file.size > format.maxSize ||
        save.version !== 1 || save.game !== format.game ||
        !sides.includes(save.seat)) throw invalid();
    const response = await (window.WAS_ROOM_FETCH || fetch)(format.path, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ save }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.game !== format.game || !data.id || !data.token || !sides.includes(data.seat)) {
      throw Object.assign(new Error(data?.message || '保存した対戦を読み込めませんでした。'), {
        status: response.status, code: data?.error,
      });
    }
    return data;
  }

  window.WAS_ONLINE_SAVES = { remember, readSeat, forget, download, restore, credentialPrefix };
})();
