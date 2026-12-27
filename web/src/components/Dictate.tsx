import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { request, API_URL } from '../lib/api';
import { languages, type Language } from '../lib/languages';
import { useAppLanguage } from '../i18n';

export function Dictate({
  token,
  draft,
  write,
  detect,
  lock,
}: {
  token: string;
  draft: string;
  write: (text: string) => void;
  detect: (lang: Language) => void;
  lock: (active: boolean) => void;
}) {
  const { t } = useAppLanguage();
  const [state, set] = useState<'idle' | 'connecting' | 'listening' | 'finishing'>('idle');
  const [error, report] = useState('');
  const active = useRef<{ stop: () => void; dispose: () => void } | null>(null);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) active.current?.stop();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      active.current?.dispose();
    };
  }, []);
  async function start() {
    if (active.current) return;
    lock(true);
    set('connecting');
    report('');
    let stream: MediaStream | undefined,
      ctx: AudioContext | undefined,
      socket: WebSocket | undefined;
    let ended = false,
      draining = false;
    const failed = t(
      'Dictation stopped. Check your draft and microphone access.',
      'माइक की अनुमति और मसौदा जाँचें।',
      'माइकची परवानगी आणि मसुदा तपासा.',
    );
    let timer = window.setTimeout(() => finish(failed), 30000);
    function release() {
      stream?.getTracks().forEach((track) => track.stop());
      if (ctx && ctx.state !== 'closed') void ctx.close();
    }
    function finish(message = '', dispose = false) {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      release();
      socket?.close();
      active.current = null;
      if (!dispose) {
        set('idle');
        lock(false);
        report(message);
      }
    }
    function stop() {
      if (ended || draining) return;
      if (socket?.readyState !== WebSocket.OPEN) return finish();
      draining = true;
      release();
      set('finishing');
      clearTimeout(timer);
      timer = window.setTimeout(() => finish(failed), 15000);
      socket.send('end');
    }
    active.current = { stop, dispose: () => finish('', true) };
    try {
      const audio = new AudioContext({ sampleRate: 16000 });
      ctx = audio;
      await audio.resume();
      if (ended) return;
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (ended) return release();
      const mic = audio.createMediaStreamSource(stream);
      const processor = audio.createScriptProcessor(4096, 1, 1);
      const { ticket } = await request<{ ticket: string }>('/reading/dictate-ticket', token, {});
      if (ended) return;
      const ws = new WebSocket(API_URL.replace(/^http/, 'ws') + '/reading/dictate/auto', ticket);
      socket = ws;
      const turns = new Map<number, { text: string; language?: Language }>();
      ws.onerror = ws.onclose = () => finish(failed);
      ws.onmessage = (e) => {
        const { event, index, text, language } = JSON.parse(e.data);
        if (event === 'ready') {
          if (draining || ended) return;
          clearTimeout(timer);
          timer = window.setTimeout(stop, 29 * 60000);
          set('listening');
          processor.onaudioprocess = (frame) => {
            if (draining || ended || ws.readyState !== WebSocket.OPEN) return;
            const samples = frame.inputBuffer.getChannelData(0);
            ws.send(Int16Array.from(samples, (v) => Math.max(-1, Math.min(1, v)) * 32767));
          };
          mic.connect(processor);
          processor.connect(audio.destination);
        } else if (event === 'done') finish(turns.size ? '' : failed);
        else if (event === 'partial' || event === 'final') {
          turns.set(index, {
            text,
            language: Object.hasOwn(languages, language) ? language : turns.get(index)?.language,
          });
          const votes = new Map<Language, number>();
          const parts = [...turns]
            .sort(([a], [b]) => a - b)
            .map(([, turn]) => {
              if (turn.language)
                votes.set(turn.language, (votes.get(turn.language) ?? 0) + turn.text.length);
              return turn.text;
            });
          if (votes.size) detect([...votes].sort((a, b) => b[1] - a[1])[0][0]);
          const next = [draft, parts.join(' ')].filter(Boolean).join('\n');
          write(next);
          if (next.length >= 12000) stop();
        }
      };
    } catch {
      finish(failed);
    }
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="bg-forest text-ivory font-bold rounded-full min-h-12 px-5 flex items-center gap-2"
        disabled={state === 'finishing' || (state === 'idle' && draft.length >= 12000)}
        onClick={() => (active.current ? active.current.stop() : void start())}
      >
        {state === 'idle' ? <Mic size={19} /> : <Square size={18} />}
        {state === 'idle'
          ? t('Dictate', 'बोलकर लिखें', 'बोलून लिहा')
          : state === 'connecting'
            ? t('Connecting · Cancel', 'रद्द करें', 'रद्द करा')
            : state === 'finishing'
              ? t('Finishing…', 'पूरा हो रहा है…', 'पूर्ण होत आहे…')
              : t('Stop dictation', 'बोलना रोकें', 'बोलणे थांबवा')}
      </button>
      <p role="status" className="text-muted text-sm">
        {error ||
          t(
            'Language is detected automatically. Check it before saving.',
            'भाषा अपने आप पहचानी जाएगी। सहेजने से पहले जाँचें।',
            'भाषा आपोआप ओळखली जाईल. जतन करण्याआधी तपासा.',
          )}
      </p>
    </div>
  );
}
