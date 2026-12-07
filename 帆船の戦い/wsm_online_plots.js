// Online movement orders are committed before either player reveals them.
(function (root) {
  'use strict';

  const SIDES = ['jp', 'us'];
  const HEX_256 = /^[0-9a-f]{64}$/;
  const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

  function normalizePlots(plots) {
    if (!Array.isArray(plots)) throw new Error('Invalid movement orders');
    const ships = new Set();
    return plots.map(({ shipIndex, moves, anchor = null, anchorMode = null, grapple = null, sail = null }) => {
      if (!Number.isSafeInteger(shipIndex) || shipIndex < 0 || ships.has(shipIndex) ||
          !Array.isArray(moves) || !moves.length || moves.length > 128 ||
          moves.some(move => typeof move !== 'string' || !/^[0-5789]$/.test(move)) ||
          ![null, 'drop', 'raise', 'cut'].includes(anchor) ||
          ![null, 'A', 'AS', 'AB'].includes(anchorMode) ||
          ![null, 'attach', 'detach'].includes(grapple) ||
          ![null, 'full', 'battle'].includes(sail)) {
        throw new Error('Invalid ship movement order');
      }
      ships.add(shipIndex);
      return { shipIndex, moves: [...moves], anchor, anchorMode, grapple, sail };
    }).sort((a, b) => a.shipIndex - b.shipIndex);
  }

  class OnlinePlots {
    constructor(room, turn) {
      if (typeof room !== 'string' || !room || !Number.isSafeInteger(turn) || turn < 1) {
        throw new Error('Invalid movement round');
      }
      this.room = room;
      this.turn = turn;
      this.commitments = new Map();
      this.revealed = new Map();
    }

    async digest(side, nonce, plots) {
      const payload = JSON.stringify(['wsm-movement-v1', this.room, this.turn, side, nonce, plots]);
      return hex(new Uint8Array(await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload))));
    }

    // Retain the reveal on the submitting device until both commitments arrive.
    async prepare(side, orders) {
      if (!SIDES.includes(side)) throw new Error('Invalid side');
      const plots = normalizePlots(orders);
      const nonce = hex(root.crypto.getRandomValues(new Uint8Array(32)));
      const identity = { room: this.room, turn: this.turn, side };
      return {
        commitment: { ...identity, digest: await this.digest(side, nonce, plots) },
        reveal: { ...identity, nonce, plots },
      };
    }

    matches(message, sender) {
      return SIDES.includes(sender) && message?.side === sender &&
        message.room === this.room && message.turn === this.turn;
    }

    acceptCommitment(message, sender) {
      if (!this.matches(message, sender) || typeof message.digest !== 'string' || !HEX_256.test(message.digest)) {
        throw new Error('Invalid movement commitment');
      }
      const existing = this.commitments.get(sender);
      if (existing && existing !== message.digest) throw new Error('Movement commitment already locked');
      this.commitments.set(sender, message.digest);
    }

    get readyToReveal() {
      return SIDES.every(side => this.commitments.has(side));
    }

    async acceptReveal(message, sender) {
      if (!this.readyToReveal) throw new Error('Waiting for both commitments');
      if (!this.matches(message, sender) || typeof message.nonce !== 'string' || !HEX_256.test(message.nonce)) {
        throw new Error('Invalid movement reveal');
      }
      const plots = normalizePlots(message.plots);
      const digest = await this.digest(sender, message.nonce, plots);
      if (digest !== this.commitments.get(sender)) throw new Error('Movement orders do not match the commitment');
      this.revealed.set(sender, plots);
    }

    orders() {
      if (!SIDES.every(side => this.revealed.has(side))) return null;
      return Object.fromEntries(SIDES.map(side => [side, normalizePlots(this.revealed.get(side))]));
    }
  }

  root.WSMOnlinePlots = OnlinePlots;
  if (typeof module !== 'undefined') module.exports = OnlinePlots;
})(globalThis);
