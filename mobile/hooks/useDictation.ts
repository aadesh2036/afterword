import { useEffect, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';
import { useAudioStream, requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { liveSocket } from '../services/api';
import { languages, type Language } from '../constants/languages';
import { useAppLanguage } from '../i18n';

type Session = { stop: () => void; dispose: () => void };

export function useDictation(
  token: string,
  detect: (language: Language) => void,
  write: (text: string) => void,
) {
  const { t } = useAppLanguage();
  const { stream } = useAudioStream({
    sampleRate: 16000,
    channels: 1,
    encoding: 'int16',
    onBuffer: () => {},
  });
  const active = useRef<Session | null>(null);
  const [phase, setPhase] = useState<'idle' | 'connecting' | 'listening' | 'finishing'>('idle');
  const [error, setError] = useState('');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') active.current?.stop();
    });
    return () => {
      subscription.remove();
      active.current?.dispose();
    };
  }, []);
  async function start(draft: string) {
    if (active.current) return;
    Keyboard.dismiss();
    setError('');
    setPhase('connecting');
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let sub: { remove: () => void } | undefined;
    let listening = false,
      stopping = false,
      finished = false;
    const turns = new Map<number, string>();
    const spoken = new Map<number, Language>();
    const finals = new Set<number>();
    const interrupted = t(
      'Dictation stopped. Check the draft, then tap Dictate to continue.',
      'डिक्टेशन रुका। लिखे हुए शब्द जाँचकर फिर बोलें।',
      'बोलणे थांबले. मजकूर तपासा आणि पुन्हा बोला.',
    );
    function release() {
      sub?.remove();
      if (listening) stream.stop();
      listening = false;
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
    function finish(message = '', dispose = false) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      release();
      socket?.close();
      active.current = null;
      if (!dispose) {
        setPhase('idle');
        setError(message);
      }
    }
    function stop() {
      if (stopping || finished) return;
      if (!listening || socket?.readyState !== WebSocket.OPEN) return finish();
      stopping = true;
      release();
      setPhase('finishing');
      clearTimeout(timer);
      timer = setTimeout(() => finish(interrupted), 15000);
      try {
        socket.send('end');
      } catch {
        finish(interrupted);
      }
    }
    active.current = { stop, dispose: () => finish('', true) };
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (finished) return;
      if (!permission.granted)
        return finish(
          t(
            'Allow microphone access or type instead.',
            'माइक की अनुमति दें या टाइप करें।',
            'माइकची परवानगी द्या किंवा टाइप करा.',
          ),
        );
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (finished) return release();
      const ws = liveSocket(token, 'auto', 'dictate');
      socket = ws;
      timer = setTimeout(() => finish(interrupted), 15000);
      ws.onerror = () => finish(interrupted);
      ws.onclose = () => finish(interrupted);
      ws.onmessage = async ({ data }) => {
        if (finished) return;
        try {
          const { event, index, text, language } = JSON.parse(String(data));
          if (event === 'ready') {
            clearTimeout(timer);
            sub = stream.addListener('audioStreamBuffer', (frame) => {
              if (stopping || finished) return;
              if (
                frame.sampleRate !== 16000 ||
                frame.channels !== 1 ||
                ws.readyState !== WebSocket.OPEN
              )
                return finish(interrupted);
              try {
                ws.send(frame.data);
              } catch {
                finish(interrupted);
              }
            });
            await stream.start();
            if (finished) return stream.stop();
            listening = true;
            setPhase('listening');
            timer = setTimeout(stop, 29 * 60000);
          } else if (event === 'done') {
            finish(
              turns.size
                ? ''
                : t(
                    'No speech detected. Try again.',
                    'आवाज़ नहीं मिली। फिर कोशिश करें।',
                    'आवाज आला नाही. पुन्हा प्रयत्न करा.',
                  ),
            );
          } else if (event === 'partial' || event === 'final') {
            // A newer partial may arrive before the previous turn is polished.
            if (finals.has(index)) return;
            turns.set(index, text);
            if (Object.hasOwn(languages, language)) {
              spoken.set(index, language);
              // A short code switch should not relabel a longer reflection.
              const scores = new Map<Language, number>();
              for (const [turn, code] of spoken)
                scores.set(code, (scores.get(code) ?? 0) + (turns.get(turn)?.length ?? 0));
              detect([...scores].sort((a, b) => b[1] - a[1])[0][0]);
            }
            if (event === 'final') finals.add(index);
            const transcript = [...turns]
              .sort(([a], [b]) => a - b)
              .map(([, value]) => value)
              .join(' ');
            const next = [draft, transcript].filter(Boolean).join('\n');
            write(next);
            if (next.length >= 12000) stop();
          }
        } catch {
          finish(interrupted);
        }
      };
    } catch {
      finish(interrupted);
    }
  }
  return { start, stop: () => active.current?.stop(), phase, error, active: phase !== 'idle' };
}
