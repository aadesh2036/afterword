import { useEffect, useRef, useState } from 'react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import type { Language } from '../constants/languages';
import { request } from '../services/journal';

export type SpeechPace = 1 | 1.1 | 1.25;

function applyOutput(target: { volume: number; muted: boolean }, volume: number, muted: boolean) {
  try {
    target.volume = muted ? 0 : volume;
    target.muted = muted;
  } catch {
    /* Player not yet ready on platform. */
  }
}

export function useSpeech(token: string) {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [pace, setPace] = useState<SpeechPace>(1.1);
  const [volume, setVolumeState] = useState(0.9);
  const [muted, setMutedState] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const cache = useRef(new Map<string, File>());

  // Keep native expo-audio player volume and mute flag synchronized.
  useEffect(() => {
    applyOutput(player, volume, muted);
  }, [player, volume, muted]);

  useEffect(() => {
    const files = cache.current;
    return () => {
      for (const file of files.values()) {
        try {
          file.delete();
        } catch {
          /* Already evicted. */
        }
      }
    };
  }, []);

  function setVolume(next: number) {
    const clamped = Math.max(0, Math.min(1, next));
    setVolumeState(clamped);
    if (clamped > 0 && muted) setMutedState(false);
  }

  function setMuted(next: boolean) {
    setMutedState(next);
  }

  async function listen(
    message: string,
    language: Language,
    signal?: AbortSignal,
    onStart?: () => void,
  ) {
    const key = JSON.stringify([language, pace, message]);
    let file = cache.current.get(key);
    if (!file?.exists) {
      const { audio } = await request<{ audio: string }>(
        '/reading/speak',
        token,
        { language, text: message, pace },
        'POST',
        signal,
      );
      if (signal?.aborted) return;
      file = new File(Paths.cache, randomUUID() + '.wav');
      file.write(audio, { encoding: 'base64' });
      cache.current.set(key, file);
    }
    if (signal?.aborted) return;
    player.replace(file.uri);
    applyOutput(player, volume, muted);
    if (!signal) return player.play();

    // Only resume listening on native playback completion or an explicit interrupt.
    await new Promise<void>((resolve, reject) => {
      const subscription = player.addListener('playbackStatusUpdate', (state) => {
        if (state.error) finish('Playback failed. Your reply is in chat.');
        else if (state.didJustFinish) finish();
      });
      const timer = setTimeout(() => finish('Playback timed out. Your reply is in chat.'), 60000);
      function interrupt() {
        finish();
      }
      function finish(error?: string) {
        subscription.remove();
        clearTimeout(timer);
        signal?.removeEventListener('abort', interrupt);
        player.pause();
        if (error) reject(new Error(error));
        else resolve();
      }
      signal.addEventListener('abort', interrupt);
      try {
        player.play();
        onStart?.();
      } catch {
        finish('Audio unavailable. Your reply is in chat.');
      }
    });
  }

  return {
    player,
    status,
    listen,
    pace,
    setPace,
    volume,
    setVolume,
    muted,
    setMuted,
    showCaptions,
    setShowCaptions,
    autoSpeak,
    setAutoSpeak,
  };
}
