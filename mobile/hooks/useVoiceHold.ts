import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  type AudioRecorder,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import * as Speech from 'expo-speech';
import { File } from 'expo-file-system';
import { useAppLanguage } from '../i18n';

type Hold = {
  x: number;
  started: number;
  cancelled: boolean;
  released: boolean;
  timer?: ReturnType<typeof setTimeout>;
};

export function useVoiceHold(
  recorder: AudioRecorder,
  pause: () => void,
  setRecording: (value: boolean) => void,
  onClip: (uri: string) => void,
  report: (message: string) => void,
) {
  const { t } = useAppLanguage();
  const active = useRef<Hold | null>(null);
  const [cancel, setCancel] = useState(false);
  const [ready, setReady] = useState(false);
  const hint = t('Hold to speak', 'बोलने के लिए दबाए रखें', 'बोलण्यासाठी दाबून ठेवा');

  function clear(hold: Hold) {
    clearTimeout(hold.timer);
    if (active.current !== hold) return;
    active.current = null;
    setCancel(false);
    setReady(false);
    setRecording(false);
    void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
  }

  async function release(discard = false) {
    const hold = active.current;
    if (!hold || hold.released) return;
    hold.released = true;
    hold.cancelled ||= discard;
    if (!hold.started) {
      // A permission dialog can end the gesture before recording starts.
      if (!hold.cancelled) report(hint);
      return;
    }
    const short = Date.now() - hold.started < 350;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri || active.current !== hold) return;
      if (!hold.cancelled && !short) onClip(uri);
      else {
        if (short && !hold.cancelled) report(hint);
        new File(uri).delete();
      }
    } catch {
      if (!hold.cancelled) report(t('Please record again.', 'फिर से रिकॉर्ड करें।', 'पुन्हा रेकॉर्ड करा.'));
    } finally {
      clear(hold);
    }
  }

  const cancelHold = useEffectEvent(() => void release(true));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && active.current) {
        active.current.cancelled = true;
        cancelHold();
      }
    });
    return () => {
      subscription.remove();
      const hold = active.current;
      if (!hold) return;
      clearTimeout(hold.timer);
      active.current = null;
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, []);

  async function start(x: number) {
    if (active.current) return;
    const hold: Hold = { x, started: 0, released: false, cancelled: false };
    active.current = hold;
    setRecording(true);
    report('');
    try {
      pause();
      void Speech.stop().catch(() => {});
      if (!(await requestRecordingPermissionsAsync()).granted) {
        report(
          t(
            'Allow microphone access or type instead.',
            'माइक की अनुमति दें या टाइप करें।',
            'माइकची परवानगी द्या किंवा टाइप करा.',
          ),
        );
        return clear(hold);
      }
      if (hold.released || active.current !== hold) return clear(hold);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (hold.released || active.current !== hold) {
        await recorder.stop();
        return clear(hold);
      }
      recorder.record();
      hold.started = Date.now();
      hold.timer = setTimeout(() => void release(), 28000);
      setReady(true);
    } catch {
      clear(hold);
      report(
        t(
          'Microphone unavailable. Type to continue.',
          'माइक उपलब्ध नहीं है। टाइप करें।',
          'माइक उपलब्ध नाही. टाइप करा.',
        ),
      );
    }
  }

  function move(x: number) {
    const hold = active.current;
    if (!hold || hold.released) return;
    hold.cancelled = x - hold.x > 65;
    setCancel(hold.cancelled);
  }

  return { start, move, release, ready, cancel, hint };
}
