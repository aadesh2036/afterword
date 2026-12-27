import { redeemTicket } from './dictationTicket.js';
import { WebSocket, WebSocketServer } from 'ws';
import { allowTransport } from './app.js';
import { findSession } from './auth.js';
import { languages } from './languages.js';

function connectSpeech(language, dictate) {
  const params = new URLSearchParams({
    model: dictate ? 'dictate-v1' : 'saaras:v4',
    language_code: language === 'auto' ? 'auto' : (language === 'od' ? 'or' : language) + '-IN',
    stream_type: 'fast',
    ...(!dictate && { mode: 'transcribe' }),
    encoding: 'linear16',
    sample_rate: '16000',
    endpointing: 'vad',
  });
  const path = dictate ? '/v2/dictate/ws' : '/speech-to-text-realtime/ws';
  return new WebSocket('wss://api.sarvam.ai' + path + '?' + params, {
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY },
    handshakeTimeout: 10000,
    maxPayload: 128 * 1024,
  });
}

// One connection per utterance. No open transcription stream during AI replies.
export function attachLiveVoice(server, options = {}, connect = connectSpeech) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 16000 });
  const readers = new Map();
  const sweep = setInterval(() => {
    for (const [owner, slot] of readers) {
      if (!slot.active && Date.now() >= slot.reset) readers.delete(owner);
    }
  }, 60000).unref();

  server.on('upgrade', async (req, socket, head) => {
    const reject = (status) => socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\n\r\n');
    socket.on('error', () => socket.destroy());
    try {
      if (!allowTransport(req, options)) return reject('403 Forbidden');
      const [, route, lang] = /^\/reading\/(live|dictate)\/([a-z]{2,3}|auto)$/.exec(req.url) ?? [];
      const dictate = route === 'dictate';
      if (!(dictate && lang === 'auto') && !Object.hasOwn(languages, lang))
        return reject('404 Not Found');
      const session = dictate && !req.headers.authorization
        ? await redeemTicket(req.headers["sec-websocket-protocol"])
        : await findSession(req.headers.authorization);
      if (!session) return reject('401 Unauthorized');
      if (!process.env.SARVAM_API_KEY) return reject('503 Service Unavailable');
      const owner = String(session.owner);
      let slot = readers.get(owner);
      if (slot?.active) return reject('409 Conflict');
      if (!slot || Date.now() >= slot.reset) {
        slot = { active: false, count: 0, reset: Date.now() + 60000 };
        readers.set(owner, slot);
      }
      if (++slot.count > 15) return reject('429 Too Many Requests');
      sockets.handleUpgrade(req, socket, head, (client) => {
        slot.active = true;
        client.once('close', () => {
          slot.active = false;
        });
        client.on('error', () => client.terminate());
        try {
          relay(client, connect(lang, dictate), dictate);
        } catch {
          client.close(1011, 'Voice unavailable');
        }
      });
    } catch {
      reject('503 Service Unavailable');
    }
  });
  return () => {
    clearInterval(sweep);
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
  };
}

function relay(client, upstream, dictate) {
  let draining = false;
  let ready = false;
  let bytes = 0;
  const started = Date.now();
  const timeout = setTimeout(
    () => finish(1000, 'Listening timed out'),
    dictate ? 30 * 60000 : 90000,
  );
  function finish(code, message) {
    clearTimeout(timeout);
    if (client.readyState === WebSocket.OPEN) client.close(code, message);
    if (upstream.readyState < WebSocket.CLOSING) upstream.terminate();
  }
  client.once('close', () => finish(1000, 'Ended'));
  upstream.once('error', () => finish(1011, 'Voice unavailable'));
  upstream.once('close', () => finish(1011, 'Voice disconnected'));
  client.on('message', (data, binary) => {
    if (!ready || upstream.readyState !== WebSocket.OPEN) return;
    if (draining) return;
    if (dictate && !binary && data.toString() === 'end') {
      draining = true;
      upstream.send(JSON.stringify({ event: 'end' }));
      return;
    }
    // 16 kHz mono, two bytes/sample. Allow two seconds of network jitter.
    bytes += data.length;
    if (!binary || !data.length || data.length % 2 || bytes > 32 * (Date.now() - started + 2000)) {
      return finish(1008, 'Invalid audio stream');
    }
    upstream.send(JSON.stringify({ event: 'audio_input', audio: data.toString('base64') }));
  });
  upstream.on('message', (data) => {
    if (client.readyState !== WebSocket.OPEN) return;
    try {
      const { event, text, utterance_idx: index, language_code } = JSON.parse(data);
      if (dictate && event === 'session.end') {
        client.send(JSON.stringify({ event: 'done' }));
        return finish(1000, 'Dictation complete');
      }
      if (
        dictate &&
        ['transcript.partial', 'transcript.final', 'dictation.final'].includes(event)
      ) {
        const base = typeof language_code === 'string' ? language_code.split('-')[0] : '';
        const detected = base === 'or' ? 'od' : base;
        if (Number.isInteger(index) && index >= 0 && typeof text === 'string' && text.trim()) {
          client.send(
            JSON.stringify({
              event: event === 'dictation.final' ? 'final' : 'partial',
              index,
              language: Object.hasOwn(languages, detected) ? detected : undefined,
              text: text.trim(),
            }),
          );
        }
        return;
      }
      if (event === 'error' || event === 'session.end')
        return finish(1011, 'Speech recognition stopped');
      if (event === 'session.begin') {
        ready = true;
        client.send(JSON.stringify({ event: 'ready' }));
      }
      if (event === 'vad.speech_start') client.send(JSON.stringify({ event: 'speech' }));
      if (event === 'transcript.partial' || event === 'transcript.final') {
        if (!text?.trim()) return;
        const final = event === 'transcript.final';
        client.send(JSON.stringify({ event: final ? 'final' : 'partial', text: text.trim() }));
        if (final) finish(1000, 'Turn complete');
      }
    } catch {
      finish(1011, 'Invalid transcription');
    }
  });
}
