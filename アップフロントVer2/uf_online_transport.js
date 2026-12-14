/* Manual WebRTC signaling. The lobby exchanges these codes outside the game.
 * offer() and answer(offerCode) return base64url codes; acceptAnswer(answerCode)
 * completes signaling. send(object) returns false when the channel cannot send.
 * To start a new connection after closing, create and exchange a fresh offer.
 */
const UF_ONLINE_TRANSPORT = (() => {
  'use strict';

  const version = 1;
  const channelName = 'up-front-v1';
  const iceConfig = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  const packetBytes = 8 * 1024;
  const maxMessageBytes = 2 * 1024 * 1024;
  const maxBufferedBytes = 4 * 1024 * 1024;
  const maxSignalChars = 64 * 1024;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });

  function roomToken() {
    return Array.from(crypto.getRandomValues(new Uint8Array(12)),
      byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function encodeSignal(token, description) {
    const bytes = encoder.encode(JSON.stringify({ v: version, token, description }));
    let binary = '';
    for (let i = 0; i < bytes.length; i += packetBytes) {
      binary += String.fromCharCode(...bytes.subarray(i, i + packetBytes));
    }
    const code = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (code.length > maxSignalChars) throw new Error('The connection code is too long.');
    return code;
  }

  function readSignal(code, expectedType) {
    try {
      const value = typeof code === 'string' ? code.trim() : '';
      if (value.length > maxSignalChars || !/^[\w-]+$/.test(value)) throw new Error();
      const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
      const signal = JSON.parse(decoder.decode(Uint8Array.from(binary, char => char.charCodeAt(0))));
      if (signal.v !== version || !/^[a-f0-9]{24}$/.test(signal.token) ||
          signal.description?.type !== expectedType || typeof signal.description.sdp !== 'string' ||
          !signal.description.sdp.length) throw new Error();
      return { token: signal.token, description: { type: signal.description.type, sdp: signal.description.sdp } };
    } catch {
      throw new Error('Invalid Up Front connection code.');
    }
  }

  async function gatherLocalDescription(session, description) {
    const { peer } = session;
    await peer.setLocalDescription(description);
    if (session.closed) throw new Error('The connection was closed.');
    if (peer.iceGatheringState !== 'complete') {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          const hasCandidate = peer.localDescription?.sdp.includes('a=candidate:');
          done(hasCandidate ? undefined : new Error('Timed out while gathering connection details.'));
        }, 15000);
        function check() {
          if (peer.iceGatheringState === 'complete') done();
        }
        function done(error) {
          clearTimeout(timer);
          session.cancelGather = null;
          peer.removeEventListener('icegatheringstatechange', check);
          if (error) reject(error);
          else resolve();
        }
        session.cancelGather = () => done(new Error('The connection was closed.'));
        peer.addEventListener('icegatheringstatechange', check);
        check();
      });
    }
    if (session.closed) throw new Error('The connection was closed.');
    const { type, sdp } = peer.localDescription;
    return { type, sdp };
  }

  function create({ onOpen, onMessage, onStatus, onClose } = {}) {
    let session = null;
    let status = 'closed';

    function setStatus(next, message) {
      if (status === next) return;
      status = next;
      onStatus?.(status, message);
    }

    function stop(active, next = 'closed', reason, notify = true) {
      if (!active || active.closed) return;
      active.closed = true;
      if (session === active) session = null;
      active.cancelGather?.();
      const { peer, channel } = active;
      peer.onconnectionstatechange = peer.ondatachannel = null;
      if (channel) {
        channel.onopen = channel.onmessage = channel.onclose = channel.onerror = null;
        channel.close();
      }
      peer.close();
      if (notify) {
        setStatus(next, reason);
        onClose?.(reason);
      }
    }

    function protocolError(active) {
      stop(active, 'failed', 'The other device returned an invalid game packet.');
    }

    function bindChannel(active, channel) {
      if (active.closed || active.channel || channel.label !== channelName || !channel.ordered ||
          channel.maxPacketLifeTime !== null || channel.maxRetransmits !== null) {
        channel.close();
        return;
      }
      active.channel = channel;
      channel.binaryType = 'arraybuffer';
      let chunks = [];
      let length = 0;
      let opened = false;
      const channelOpen = () => {
        if (active.closed || opened) return;
        opened = true;
        setStatus('connected');
        onOpen?.();
      };
      const channelClosed = () => stop(active, 'closed', 'The opponent disconnected.');
      channel.onopen = channelOpen;
      channel.onclose = channelClosed;
      channel.onerror = () => stop(active, 'failed', 'The game data connection failed.');
      channel.onmessage = event => {
        if (!(event.data instanceof ArrayBuffer) || event.data.byteLength < 2 ||
            event.data.byteLength > packetBytes) return protocolError(active);
        const packet = new Uint8Array(event.data);
        const mark = packet[0];
        const payload = packet.subarray(1);
        if ((mark !== 0 && mark !== 1) || (mark === 0 && packet.length !== packetBytes) ||
            length + payload.length > maxMessageBytes) return protocolError(active);
        chunks.push(payload);
        length += payload.length;
        if (mark === 0) return;

        const bytes = new Uint8Array(length);
        let offset = 0;
        for (const chunk of chunks) {
          bytes.set(chunk, offset);
          offset += chunk.length;
        }
        chunks = [];
        length = 0;
        let message;
        try {
          message = JSON.parse(decoder.decode(bytes));
          if (!message || typeof message !== 'object' || Array.isArray(message)) throw new Error();
        } catch {
          return protocolError(active);
        }
        onMessage?.(message);
      };
      if (channel.readyState === 'open') channelOpen();
      else if (channel.readyState === 'closed') channelClosed();
    }

    function start(token, role) {
      if (typeof RTCPeerConnection !== 'function') throw new Error('This browser does not support WebRTC.');
      stop(session, 'closed', undefined, false);
      const peer = new RTCPeerConnection(iceConfig);
      const active = { peer, token, role, channel: null, closed: false, cancelGather: null };
      session = active;
      peer.onconnectionstatechange = () => {
        if (active.closed) return;
        const next = peer.connectionState;
        if (next === 'failed') stop(active, 'failed', 'The two devices could not connect.');
        else if (next === 'disconnected') setStatus('disconnected', 'Waiting for the connection to recover.');
        else if (next === 'connected' && active.channel?.readyState === 'open') setStatus('connected');
      };
      setStatus('connecting');
      return active;
    }

    return {
      get status() { return status; },
      async offer() {
        const active = start(roomToken(), 'host');
        try {
          bindChannel(active, active.peer.createDataChannel(channelName, { ordered: true }));
          const local = await gatherLocalDescription(active, await active.peer.createOffer());
          return encodeSignal(active.token, local);
        } catch (error) {
          stop(active, 'failed', error.message);
          throw error;
        }
      },
      async answer(offerCode) {
        const offer = readSignal(offerCode, 'offer');
        const active = start(offer.token, 'guest');
        try {
          active.peer.ondatachannel = event => bindChannel(active, event.channel);
          await active.peer.setRemoteDescription(offer.description);
          const local = await gatherLocalDescription(active, await active.peer.createAnswer());
          return encodeSignal(active.token, local);
        } catch (error) {
          stop(active, 'failed', error.message);
          throw error;
        }
      },
      async acceptAnswer(answerCode) {
        const active = session;
        const answer = readSignal(answerCode, 'answer');
        if (!active || active.role !== 'host' || active.token !== answer.token ||
            active.peer.signalingState !== 'have-local-offer') {
          throw new Error('This answer does not match an active invitation.');
        }
        await active.peer.setRemoteDescription(answer.description);
      },
      send(message) {
        const active = session;
        const channel = active?.channel;
        if (channel?.readyState !== 'open' || status !== 'connected' || !message ||
            typeof message !== 'object' || Array.isArray(message)) return false;
        let payload;
        try { payload = encoder.encode(JSON.stringify(message)); } catch { return false; }
        const count = Math.ceil(payload.length / (packetBytes - 1));
        if (!count || payload.length > maxMessageBytes ||
            channel.bufferedAmount + payload.length + count > maxBufferedBytes) return false;
        try {
          for (let offset = 0; offset < payload.length; offset += packetBytes - 1) {
            const end = Math.min(offset + packetBytes - 1, payload.length);
            const packet = new Uint8Array(end - offset + 1);
            packet[0] = end === payload.length ? 1 : 0;
            packet.set(payload.subarray(offset, end), 1);
            channel.send(packet.buffer);
          }
        } catch {
          stop(active, 'failed', 'The game data could not be sent.');
          return false;
        }
        return true;
      },
      close() {
        stop(session);
      },
    };
  }

  return { create };
})();
