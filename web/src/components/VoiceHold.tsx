import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { useAppLanguage } from '../i18n';
import { request } from '../lib/api';
import type { Language } from '../lib/languages';

// Convert the browser's native codec to mono PCM for the same speech endpoint as mobile.
async function voiceFile(chunks: Blob[]) {
  const rate = 16000;
  const decoder = new OfflineAudioContext(1, 1, rate);
  const audio = await decoder.decodeAudioData(await new Blob(chunks).arrayBuffer());
  const pcm = audio.getChannelData(0);
  const bytes = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(bytes);
  const tag = (offset: number, value: string) =>
    new Uint8Array(bytes).set(new TextEncoder().encode(value), offset);
  tag(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  tag(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, pcm.length * 2, true);
  pcm.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([bytes], { type: 'audio/wav' });
}

type Props = {
  token: string;
  language: Language;
  disabled: boolean;
  onActive: (value: boolean) => void;
  onText: (text: string) => void;
};

export function VoiceHold({ token, language, disabled, onActive, onText }: Props) {
  const { t } = useAppLanguage();
  const [status, setStatus] = useState('');
  const active = useRef<AbortController | null>(null);
  const release = useRef<((discard: boolean) => void) | null>(null);
  const hint = t('Hold to speak', 'बोलने के लिए दबाए रखें', 'बोलण्यासाठी दाबून ठेवा');
  useEffect(() => {
    const cancel = () => release.current?.(true);
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      active.current?.abort();
      cancel();
    };
  }, []);

  async function start() {
    if (active.current || disabled) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const done = (message = '') => {
      if (active.current !== controller || signal.aborted) return;
      active.current = null;
      release.current = null;
      setStatus(message);
      onActive(false);
    };
    const failed = t(
      'Voice unavailable. Type to continue.',
      'माइक उपलब्ध नहीं है। टाइप करें।',
      'माइक उपलब्ध नाही. टाइप करा.',
    );
    onActive(true);
    setStatus('…');
    release.current = (discard) => done(discard ? '' : hint);
    let stream: MediaStream | undefined;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (active.current !== controller || signal.aborted) return stop();
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.start();
      const started = Date.now();
      setStatus(
        t(
          'Release to send · Slide left to cancel',
          'भेजने के लिए छोड़ें · रद्द करने के लिए बाएँ खिसकाएँ',
          'पाठवण्यासाठी सोडा · रद्द करण्यासाठी डावीकडे सरकवा',
        ),
      );
      const timer = setTimeout(() => release.current?.(false), 28000);
      recorder.onerror = () => release.current?.(true);
      release.current = (discard) => {
        release.current = null;
        clearTimeout(timer);
        const short = Date.now() - started < 350;
        recorder.onstop = async () => {
          if (discard || signal.aborted || short) return done(short && !discard ? hint : '');
          setStatus(t('Transcribing…', 'लिख रहे हैं…', 'लिहीत आहोत…'));
          try {
            const form = new FormData();
            form.append('language', language);
            form.append('file', await voiceFile(chunks), 'voice.wav');
            const { text } = await request<{ text: string }>(
              '/reading/transcribe',
              token,
              form,
              'POST',
              signal,
            );
            if (!signal.aborted) {
              done();
              onText(text);
            }
          } catch {
            done(failed);
          }
        };
        if (recorder.state !== 'inactive') recorder.stop();
        else done(failed);
        stop();
      };
    } catch {
      stop();
      done(failed);
    }
  }

  return (
    <>
      {status && (
        <span role="status" className="w-full text-sm text-forest order-first">
          {status}
        </span>
      )}
      <button
        type="button"
        aria-label={hint}
        title={hint}
        disabled={disabled}
        className="flex h-12 w-12 touch-none select-none items-center justify-center rounded-2xl bg-mist text-forest active:bg-clay active:text-white disabled:opacity-45"
        onContextMenu={(event) => event.preventDefault()}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          void start();
        }}
        onPointerUp={(event) =>
          release.current?.(event.clientX < event.currentTarget.getBoundingClientRect().left - 36)
        }
        onLostPointerCapture={() => release.current?.(true)}
        onPointerCancel={() => release.current?.(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') release.current?.(true);
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) void start();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === ' ' || event.key === 'Enter') release.current?.(false);
        }}
        onBlur={() => release.current?.(true)}
      >
        <Mic size={21} />
      </button>
    </>
  );
}
