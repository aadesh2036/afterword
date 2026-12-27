import { useAppLanguage } from '../i18n';
import { useImperativeHandle, type Ref, useEffect, useEffectEvent, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, type SharedValue } from 'react-native-reanimated';
import { playbackNotice } from '../constants/playback';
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
  recover: () => void;
  speak: (text: string, signal: AbortSignal, onStart: () => void) => Promise<void>;
  end: (draft: string, error?: string) => void;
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
  recover,
  speak,
  end,
}: Props) {
  const { t } = useAppLanguage();
  const phaseLabel: Record<VoicePhase, string> = {
    Connecting: t('Connecting', 'जुड़ रहे हैं', 'जोडत आहोत'),
    Listening: t('Listening', 'सुन रहे हैं', 'ऐकत आहोत'),
    'Hearing you': t('Hearing you', 'आवाज़ आ रही है', 'आवाज येतोय'),
    Thinking: t('Thinking', 'सोच रहे हैं', 'विचार करत आहोत'),
    'Preparing voice': t('Preparing voice', 'आवाज़ तैयार हो रही है', 'आवाज तयार होतोय'),
    Speaking: t('Speaking', 'बोल रहे हैं', 'बोलत आहोत'),
    'Reading time': t('Reading time', 'जवाब पढ़ें', 'उत्तर वाचा'),
  };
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
  const canSpeak = useEffectEvent(() => autoSpeak && !muted && volume > 0);
  const permissionMessage = useEffectEvent(() =>
    t(
      'Allow microphone access in Settings or continue by typing.',
      'सेटिंग में माइक की अनुमति दें या टाइप करें।',
      'सेटिंगमध्ये माइकची परवानगी द्या किंवा टाइप करा.',
    ),
  );

  function finish() {
    session.current?.abort();
    playback.current?.abort();
    end(draft.current);
  }
  useImperativeHandle(ref, () => finish);
  const respond = useEffectEvent(answer);
  const guideToChat = useEffectEvent(recover);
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
      if (!(await requestRecordingPermissionsAsync()).granted) throw new Error(permissionMessage());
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
        if (hasVoice(language) && canSpeak()) {
          setPhase('Preparing voice');
          try {
            await say(reply, audio.signal, () => setPhase('Speaking'));
          } catch {
            if (!audio.signal.aborted && !signal.aborted) {
              // The text turn has already been committed. Stop the mic and return to chat.
              close('', playbackNotice(language).message);
              if (canSpeak()) guideToChat();
              return;
            }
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
          <Text style={[styles.phaseText, { color: statusColor }]}>{phaseLabel[phase]}</Text>
        </View>

        <View style={[ui.row, { gap: 6 }]}>
          {hasVoice(language) && (
            <TactilePress
              accessibilityLabel={
                muted
                  ? t('Unmute companion', 'आवाज़ चालू करें', 'आवाज सुरू करा')
                  : t('Mute companion', 'आवाज़ बंद करें', 'आवाज बंद करा')
              }
              onPress={onToggleMute}
              style={[styles.miniControl, muted && { backgroundColor: '#F3DFDA' }]}
            >
              {muted ? (
                <VolumeX color="#903E32" size={18} />
              ) : (
                <Volume2 color={c.forest} size={18} />
              )}
              <Text style={[styles.miniText, muted && { color: '#903E32' }]}>
                {muted ? t('Muted', 'बंद', 'बंद') : `${Math.round(volume * 100)}%`}
              </Text>
            </TactilePress>
          )}
          <TactilePress
            accessibilityLabel={t('Open sound mixer', 'आवाज़ की सेटिंग खोलें', 'आवाजाची सेटिंग उघडा')}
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
          <Text
            style={[ui.body, { fontSize: 15, lineHeight: 21 }]}
            numberOfLines={3}
            ellipsizeMode="head"
          >
            {caption}
          </Text>
        </Animated.View>
      )}

      {/* Primary Live Actions */}
      <View style={[ui.row, { gap: 8 }]}>
        {canInterrupt ? (
          <TactilePress
            accessibilityLabel={
              phase === 'Reading time'
                ? t('Take my turn', 'अब मैं बोलूँ', 'आता मी बोलतो')
                : t('Interrupt reply', 'जवाब रोकें', 'उत्तर थांबवा')
            }
            onPress={() => playback.current?.abort()}
            style={styles.interruptBtn}
          >
            <Text style={ui.label}>
              {phase === 'Reading time'
                ? t('My turn', 'मेरी बारी', 'माझी पाळी')
                : t('Interrupt', 'रोकें', 'थांबवा')}
            </Text>
          </TactilePress>
        ) : (
          <View style={styles.hintBox}>
            <Text style={[ui.small, { fontSize: 13 }]}>
              {listening
                ? t(
                    'Speak freely — pause when done.',
                    'बोलें और बात पूरी होने पर रुकें।',
                    'बोला आणि बोलून झाल्यावर थांबा.',
                  )
                : phase === 'Thinking'
                  ? t(
                      'Mic paused while replying.',
                      'जवाब के दौरान माइक बंद है।',
                      'उत्तर देताना माइक बंद आहे.',
                    )
                  : t('Getting ready to listen…', 'माइक चालू हो रहा है…', 'माइक सुरू होत आहे…')}
            </Text>
          </View>
        )}

        <TactilePress
          accessibilityLabel={t('End live conversation', 'लाइव बातचीत बंद करें', 'लाइव्ह संवाद बंद करा')}
          onPress={finish}
          style={styles.endBtn}
        >
          <PhoneOff size={18} color={c.paper} />
          <Text style={[ui.label, { color: c.paper }]}>{t('End', 'समाप्त', 'बंद करा')}</Text>
        </TactilePress>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phasePill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  phaseText: {
    flexShrink: 1,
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
