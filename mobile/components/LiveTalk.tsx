import { useImperativeHandle, type Ref, useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Text, TouchableOpacity, View } from 'react-native';
import { VoiceWave } from './VoiceWave';
import {
  type AudioPlayer,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioStream,
} from 'expo-audio';
import { Mic, PhoneOff, Volume2 } from 'lucide-react-native';
import { hasVoice, type Language } from '../constants/languages';
import { listenForTurn, type VoicePhase } from '../services/live';
import { palette as c, ui } from './JournalUI';

type Props = {
  ref: Ref<() => void>;
  player: AudioPlayer;
  token: string;
  language: Language;
  answer: (text: string, signal: AbortSignal) => Promise<{ assistant: string; last: boolean }>;
  speak: (text: string, signal: AbortSignal, onStart: () => void) => Promise<void>;
  end: (draft: string, error?: string, finish?: boolean) => void;
};

export function LiveTalk({ ref, player, token, language, answer, speak, end }: Props) {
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
  function finish(write = false) {
    session.current?.abort();
    playback.current?.abort();
    end(draft.current, undefined, write);
  }
  useImperativeHandle(ref, () => finish);
  const respond = useEffectEvent(answer);
  const say = useEffectEvent(speak);
  const close = useEffectEvent(end);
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
        if (hasVoice(language)) {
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
  const listening = phase === 'Listening' || phase === 'Hearing you';
  return (
    <View style={{ gap: 10 }}>
      <VoiceWave
        player={player}
        inputRef={input}
        listening={listening}
        speaking={phase === 'Speaking'}
      />
      {!!caption && (
        <Text style={ui.body} numberOfLines={3} ellipsizeMode="head">
          {caption}
        </Text>
      )}
      <View style={[ui.row, { gap: 8 }]}>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={[ui.row, { gap: 7 }]} accessibilityLiveRegion="polite">
            {listening ? (
              <Mic color={c.forest} size={21} />
            ) : canInterrupt ? (
              <Volume2 color={c.forest} size={20} />
            ) : (
              <ActivityIndicator color={c.forest} />
            )}
            <Text style={[ui.label, { flex: 1 }]}>{phase}</Text>
          </View>
          {canInterrupt ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => playback.current?.abort()}
              style={{
                minHeight: 48,
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: c.paper,
                borderRadius: 14,
              }}
            >
              <Text style={ui.label}>{phase === 'Reading time' ? 'My turn' : 'Interrupt'}</Text>
            </TouchableOpacity>
          ) : (
            <Text style={ui.small}>
              {listening
                ? 'Pause to send your turn.'
                : phase === 'Thinking'
                  ? 'Mic off while I reply.'
                  : 'Wait for Listening.'}
            </Text>
          )}
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="End live conversation"
          onPress={() => finish(true)}
          style={[ui.button, { backgroundColor: '#903E32', paddingHorizontal: 16 }]}
        >
          <PhoneOff size={20} color={c.paper} />
          <Text style={[ui.label, { color: c.paper }]}>End</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
