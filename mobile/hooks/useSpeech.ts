import { useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { playbackNotice } from '../constants/playback';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import type { Language } from '../constants/languages';
import { request } from '../services/journal';

export function guideToChat(language: Language) {
  const { message, locale } = playbackNotice(language);
  try {
    Speech.speak(message, {
      language: locale,
      useApplicationAudioSession: false,
      onError: () => {
        if (locale !== 'en-IN') Speech.speak(playbackNotice('en').message, { language: 'en-IN' });
      },
    });
  } catch {
    // The chat also displays this instruction if device speech is unavailable.
  }
}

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
      void Speech.stop().catch(() => {});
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
      const controller = new AbortController();
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel);
      const timeout = setTimeout(cancel, 20000);
      const { audio } = await request<{ audio: string }>(
        '/reading/speak',
        token,
        { language, text: message, pace },
        'POST',
        controller.signal,
      ).finally(() => {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', cancel);
      });
      if (signal?.aborted) return;
      file = new File(Paths.cache, randomUUID() + '.wav');
      file.write(audio, { encoding: 'base64' });
      cache.current.set(key, file);
    }
    if (signal?.aborted) return;
    player.pause();
    player.replace(file.uri);
    applyOutput(player, volume, muted);
    if (!signal) return player.play();

    // Only resume listening on native playback completion or an explicit interrupt.
    await new Promise<void>((resolve, reject) => {
      let done = false;
      let started = false;
      let progress = -1;
      let timer = setTimeout(() => finish('Playback unavailable.'), 8000);
      const subscription = player.addListener('playbackStatusUpdate', (state) => {
        if (state.error || state.mediaServicesDidReset) return finish('Playback failed.');
        if (state.didJustFinish) return finish();
        if (state.playing && !started) {
          started = true;
          onStart?.();
        }
        // Long answers are fine. Only abort when playback has stopped advancing.
        if (state.currentTime > progress) {
          progress = state.currentTime;
          clearTimeout(timer);
          timer = setTimeout(() => finish('Playback stalled.'), 8000);
        }
      });
      function interrupt() {
        finish();
      }
      function finish(error?: string) {
        if (done) return;
        done = true;
        subscription.remove();
        clearTimeout(timer);
        signal?.removeEventListener('abort', interrupt);
        try {
          player.pause();
        } catch {
          // Native player may already be released on cancellation.
        }
        if (error) reject(new Error(error));
        else resolve();
      }
      signal.addEventListener('abort', interrupt);
      try {
        player.play();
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
