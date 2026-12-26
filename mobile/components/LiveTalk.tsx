import { useImperativeHandle, type Ref, useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, type SharedValue } from 'react-native-reanimated';
import { VoiceWave } from './VoiceWave';
import {
  type AudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
} from 'expo-audio';
import { Mic, PhoneOff, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react-native';
import { hasVoice, type Language } from '../constants/languages';
import { listenForTurn, type VoicePhase } from '../services/live';
import { theme } from '../constants/theme';
import { palette as c, ui } from './JournalUI';
import { TactilePress } from './Motion';

type Props = {
  ref: Ref<() => void>;
  player: AudioPlayer;
  token: string;
  language: Language;
  volume: number;
  muted: boolean;
  autoSpeak: boolean;
  showCaptions: boolean;
  micLevel: SharedValue<number>;
  onToggleMute: () => void;
  onOpenMixer: () => void;
  onListeningChange?: (listening: boolean) => void;
  answer: (text: string, signal: AbortSignal) => Promise<{ assistant: string; last: boolean }>;
  speak: (text: string, signal: AbortSignal, onStart: () => void) => Promise<void>;
  end: (draft: string, error?: string, finish?: boolean) => void;
};

export function LiveTalk({
  ref,
  player,
  token,
  language,
  volume,
  muted,
  autoSpeak,
  showCaptions,
  micLevel,
  onToggleMute,
  onOpenMixer,
  onListeningChange,
  answer,
  speak,
  end,
}: Props) {
  const [phase, setPhase] = useState<VoicePhase>('Connecting');
  const [caption, setCaption] = useState('');
  const input = useRef<((pcm: Int16Array) => void) | null>(null);
  const { stream } = useAudioStream({
    sampleRate: 16000,
    channels: 1,
    encoding: 'int16',
    onBuffer: ({ data }) => input.current?.(new Int16Array(data)),
  });
  const session = useRef<AbortController | null>(null);
  const playback = useRef<AbortController | null>(null);
  const draft = useRef('');
  const autoSpeakRef = useRef(autoSpeak);
  const mutedRef = useRef(muted);
  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  function finish(write = false) {
    session.current?.abort();
    playback.current?.abort();
    end(draft.current, undefined, write);
  }
  useImperativeHandle(ref, () => finish);
  const respond = useEffectEvent(answer);
  const say = useEffectEvent(speak);
  const close = useEffectEvent(end);
  const notifyListening = useEffectEvent((active: boolean) => onListeningChange?.(active));

  const listening = phase === 'Listening' || phase === 'Hearing you';
  useEffect(() => {
    notifyListening(listening);
  }, [listening]);

  useEffect(() => {
    const call = new AbortController();
    session.current = call;
    const { signal } = call;
    const stop = () => {
      call.abort();
      playback.current?.abort();
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !signal.aborted) {
        stop();
        close(draft.current);
      }
    });
    async function conversation() {
      if (!(await requestRecordingPermissionsAsync()).granted)
        throw new Error('Allow microphone access in Settings or continue by typing.');
      while (!signal.aborted) {
        setPhase('Connecting');
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        if (signal.aborted) break;
        const text = await listenForTurn(token, language, stream, signal, setPhase, (value) => {
          draft.current = value;
          setCaption(value);
        });
        draft.current = text;
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        if (signal.aborted) break;
        setCaption('');
        draft.current = '';
        setPhase('Thinking');
        const { assistant: reply, last } = await respond(text, signal);
        if (signal.aborted) break;
        const audio = new AbortController();
        playback.current = audio;
        if (hasVoice(language) && autoSpeakRef.current && !mutedRef.current) {
          setPhase('Preparing voice');
          try {
            await say(reply, audio.signal, () => setPhase('Speaking'));
          } catch (error) {
            if (!audio.signal.aborted) throw error;
          }
        } else if (!last) {
          setPhase('Reading time');
          await new Promise<void>((resolve) =>
            audio.signal.addEventListener('abort', () => resolve()),
          );
        }
        playback.current = null;
        if (last) {
          if (!signal.aborted) close('');
          return;
        }
      }
    }
    conversation().catch((error) => {
      if (!signal.aborted)
        close(draft.current, error instanceof Error ? error.message : 'Live voice stopped.');
    });
    return () => {
      subscription.remove();
      stop();
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    };
  }, [token, language, stream]);

  const canInterrupt =
    phase === 'Speaking' || phase === 'Preparing voice' || phase === 'Reading time';
  const speaking = phase === 'Speaking';
  const thinking = phase === 'Thinking' || phase === 'Preparing voice' || phase === 'Connecting';
  const statusColor = speaking && !muted ? '#A95536' : listening ? c.forest : c.secondary;

  return (
    <View style={{ gap: 10 }}>
      {/* Live status badge + quick mixer/mute strip */}
      <View style={[ui.row, { justifyContent: 'space-between', gap: 8 }]}>
        <View
          accessibilityLiveRegion="polite"
          style={[
            styles.phasePill,
            {
              backgroundColor: speaking && !muted ? '#F4E5DC' : listening ? c.mist : c.paper,
            },
          ]}
        >
          {listening ? (
            <Mic color={statusColor} size={16} />
          ) : canInterrupt ? (
            muted ? (
              <VolumeX color="#903E32" size={16} />
            ) : (
              <Volume2 color={statusColor} size={16} />
            )
          ) : (
            <ActivityIndicator color={statusColor} size="small" />
          )}
          <Text style={[styles.phaseText, { color: statusColor }]}>{phase}</Text>
        </View>

        <View style={[ui.row, { gap: 6 }]}>
          {hasVoice(language) && (
            <TactilePress
              accessibilityLabel={muted ? 'Unmute companion' : 'Mute companion'}
              onPress={onToggleMute}
              style={[
                styles.miniControl,
                muted && { backgroundColor: '#F3DFDA' },
              ]}
            >
              {muted ? (
                <VolumeX color="#903E32" size={18} />
              ) : (
                <Volume2 color={c.forest} size={18} />
              )}
              <Text style={[styles.miniText, muted && { color: '#903E32' }]}>
                {muted ? 'Muted' : `${Math.round(volume * 100)}%`}
              </Text>
            </TactilePress>
          )}
          <TactilePress
            accessibilityLabel="Open sound mixer"
            onPress={onOpenMixer}
            style={styles.miniIcon}
          >
            <SlidersHorizontal color={c.forest} size={18} />
          </TactilePress>
        </View>
      </View>

      {/* Smooth volume-reactive waveform */}
      <VoiceWave
        player={player}
        inputRef={input}
        listening={listening}
        speaking={speaking}
        thinking={thinking}
        muted={muted}
        volume={volume}
        onLevel={(level) => micLevel.set(level)}
      />

      {/* Optional live partial captions */}
      {showCaptions && !!caption && (
        <Animated.View
          entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
          style={styles.captionBox}
        >
          <Text style={[ui.body, { fontSize: 15, lineHeight: 21 }]} numberOfLines={3} ellipsizeMode="head">
            {caption}
          </Text>
        </Animated.View>
      )}

      {/* Primary Live Actions */}
      <View style={[ui.row, { gap: 8 }]}>
        {canInterrupt ? (
          <TactilePress
            accessibilityLabel={phase === 'Reading time' ? 'Take my turn' : 'Interrupt reply'}
            onPress={() => playback.current?.abort()}
            style={styles.interruptBtn}
          >
            <Text style={ui.label}>{phase === 'Reading time' ? 'My turn' : 'Interrupt'}</Text>
          </TactilePress>
        ) : (
          <View style={styles.hintBox}>
            <Text style={[ui.small, { fontSize: 13 }]}>
              {listening
                ? 'Speak freely — pause when done.'
                : phase === 'Thinking'
                  ? 'Mic paused while replying.'
                  : 'Getting ready to listen…'}
            </Text>
          </View>
        )}

        <TactilePress
          accessibilityLabel="End live conversation"
          onPress={() => finish(true)}
          style={styles.endBtn}
        >
          <PhoneOff size={18} color={c.paper} />
          <Text style={[ui.label, { color: c.paper }]}>End</Text>
        </TactilePress>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phasePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  phaseText: {
    fontFamily: theme.fonts.heading,
    fontSize: 14,
  },
  miniControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 11,
    borderRadius: 13,
    backgroundColor: c.paper,
  },
  miniText: {
    fontFamily: theme.fonts.heading,
    fontSize: 12,
    color: c.forest,
  },
  miniIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: c.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionBox: {
    backgroundColor: c.paper,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  interruptBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: c.paper,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  hintBox: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  endBtn: {
    minHeight: 50,
    borderRadius: 15,
    backgroundColor: '#903E32',
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
});
