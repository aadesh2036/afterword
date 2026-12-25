import type { AudioStream } from 'expo-audio';
import type { Language } from '../constants/languages';
import { liveSocket } from './api';

export type VoicePhase =
  | 'Connecting'
  | 'Listening'
  | 'Hearing you'
  | 'Thinking'
  | 'Preparing voice'
  | 'Speaking'
  | 'Reading time';

// Only send audio between the server's ready event and the end of this utterance.
// The mic is closed while the assistant speaks, preventing speaker feedback.
export function listenForTurn(
  token: string,
  language: Language,
  stream: AudioStream,
  signal: AbortSignal,
  phase: (value: VoicePhase) => void,
  caption: (value: string) => void,
) {
  return new Promise<string>((resolve, reject) => {
    if (signal.aborted) return reject(new Error('Ended'));
    const socket = liveSocket(token, language);
    let done = false;
    let started = false;
    let timer = setTimeout(
      () => finish('', 'Could not connect to live voice. Check the backend and Wi-Fi.'),
      15000,
    );
    const cancel = () => finish('', 'Ended');
    const sub = stream.addListener('audioStreamBuffer', ({ data, sampleRate, channels }) => {
      if (done || socket.readyState !== WebSocket.OPEN) return;
      if (sampleRate !== 16000 || channels !== 1) {
        finish('', 'This microphone does not support live mode. Use the voice message button.');
        return;
      }
      try {
        socket.send(data);
      } catch {
        finish('', 'Audio connection interrupted. Try again.');
      }
    });
    function finish(text: string, error?: string) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      sub.remove();
      stream.stop();
      socket.close();
      if (error) reject(new Error(error));
      else resolve(text);
    }
    signal.addEventListener('abort', cancel);
    socket.onerror = () =>
      finish('', 'Live voice is unavailable. Check your connection or send a voice message.');
    socket.onclose = () => finish('', 'Live voice disconnected. You can continue in chat.');
    socket.onmessage = async ({ data }) => {
      if (done) return;
      try {
        const { event, text } = JSON.parse(String(data));
        if (event === 'ready' && !started) {
          started = true;
          await stream.start();
          if (done) return stream.stop();
          phase('Listening');
          clearTimeout(timer);
          timer = setTimeout(() => finish('', 'No speech detected. Tap Live to resume.'), 20000);
        }
        if (event === 'speech' || event === 'partial') {
          phase('Hearing you');
          clearTimeout(timer);
          timer = setTimeout(
            () => finish('', 'Voice input paused. Check your draft and continue.'),
            30000,
          );
        }
        if (event === 'partial') caption(text);
        if (event === 'final') finish(text);
      } catch {
        finish('', 'Could not start the microphone. Check permission or use a voice message.');
      }
    };
  });
}
