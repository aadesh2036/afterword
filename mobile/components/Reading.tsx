import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  ReduceMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReadingUpload } from '../services/upload';
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Mic,
  AudioLines,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { ui, palette as c, Button, Copy, Field, Heading, Page } from './JournalUI';
import {
  request,
  streamDiscussion,
  type Turn,
  type Book,
  type Entry,
  type Language,
} from '../services/journal';

import { AudioMixer } from './AudioMixer';
import { PassageScanner } from './PassageScanner';
import { useAppLanguage } from '../i18n';
import { LanguagePicker } from './LanguagePicker';
import { LiveTalk } from './LiveTalk';
import { AnimatedMeter, PulseRings, TactilePress, TypingDots } from './Motion';
import { hasVoice, languages } from '../constants/languages';
import { useVoiceHold } from '../hooks/useVoiceHold';
import { playbackNotice } from '../constants/playback';
import { guideToChat, useSpeech } from '../hooks/useSpeech';

type Props = {
  token: string;
  book: Book;
  guided: boolean;
  language: Language;
  chapters: string[];
  close: () => void;
  saved: (entry: Entry, language: Language) => void;
};

export function Reading({ token, book, guided, language, chapters, close, saved }: Props) {
  const { height, width } = useWindowDimensions();
  const compact = height < 680 || width < 360;
  const [step, setStep] = useState<'pages' | 'thought' | 'review'>(guided ? 'pages' : 'thought');
  const [lang, setLang] = useState(language);
  const { t } = useAppLanguage();
  const [chapter, setChapter] = useState(chapters[0] ?? '');
  const [mixerOpen, setMixerOpen] = useState(false);
  const [liveListening, setLiveListening] = useState(false);
  const micLevel = useSharedValue(0);
  const [passage, setPassage] = useState('');
  const [thought, setThought] = useState('');
  const [turns, setTurns] = useState<(Turn & { language: Language })[]>([]);
  const [complete, setComplete] = useState(false);
  const [live, setLive] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  const endLive = useRef<(() => void) | null>(null);
  const [pending, setPending] = useState('');
  const [reply, setReply] = useState('');
  const [expanded, setExpanded] = useState(false);
  const thread = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const autoSend = useRef(false);
  const original = [...turns.map((turn) => turn.reader), thought.trim()].filter(Boolean).join('\n');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [clientId] = useState(() => randomUUID());
  const [clip, setClip] = useState('');
  const [recording, setRecording] = useState(false);
  const files = useRef(new Set<string>());
  const {
    player,
    status,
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
    listen,
  } = useSpeech(token);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (event) => {
    if (guided) return;
    if (event.isFinished || event.hasError) {
      setRecording(false);
      if (event.url && !event.hasError) {
        files.current.add(event.url);
        setClip(event.url);
      }
      if (event.hasError)
        Alert.alert('Recording interrupted', 'Try a new clip or type your thought.');
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
  });
  const { durationMillis } = useAudioRecorderState(recorder);
  const hold = useVoiceHold(
    recorder,
    () => player.pause(),
    setRecording,
    (uri) => {
      files.current.add(uri);
      autoSend.current = true;
      setClip(uri);
    },
    setVoiceError,
  );
  const prompt = !guided
    ? languages[lang][3]
    : lang === 'en'
      ? 'What would you like me to explain?'
      : lang === 'hi'
        ? 'मैं क्या समझाऊँ?'
        : lang === 'mr'
          ? 'मी काय समजावून सांगू?'
          : languages[lang][2];
  const locked = !!busy || recording || live;

  useEffect(() => {
    const temporary = files.current;
    return () => {
      for (const uri of temporary) {
        try {
          new File(uri).delete();
        } catch {
          /* Already cleared from cache. */
        }
      }
    };
  }, []);

  function leave() {
    if (live) return endLive.current?.();
    if (locked) return;
    player.pause();
    if (step === 'review') return setStep('thought');
    if (guided && !thought.trim() && !clip) return close();
    if (!original && !clip) {
      return close();
    }
    Alert.alert(
      t('Discard this entry?', 'यह प्रविष्टि हटाएँ?', 'ही नोंद काढायची?'),
      t('Your draft will be lost.', 'ड्राफ़्ट मिट जाएगा।', 'मसुदा गमावला जाईल.'),
      [
        { text: t('Keep writing', 'लिखते रहें', 'लिहीत राहा'), style: 'cancel' },
        {
          text: t('Discard', 'हटाएँ', 'काढा'),
          style: 'destructive',
          onPress: () => {
            player.pause();
            close();
          },
        },
      ],
    );
  }

  async function run(label: string, action: () => Promise<unknown>) {
    setVoiceError('');
    setBusy(label);
    try {
      player.pause();
      await action();
    } catch (error) {
      Alert.alert('Couldn’t finish', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy('');
    }
  }

  async function upload(audio: true) {
    const file = new File(clip);
    if (!file.exists || !file.size) throw new Error('Record a new clip.');
    if (file.size > 4 * 1024 * 1024) throw new Error('Record a shorter clip.');
    const { text } = await request<{ text: string }>(
      '/reading/transcribe',
      token,
      new ReadingUpload(lang, [await file.bytes()], audio, randomUUID()),
    );
    const draft = [thought, text].filter(Boolean).join('\n');
    setThought(draft);
    setClip('');
    if (guided) await send(draft, true);
  }

  async function record() {
    if (recording) {
      await recorder.stop();
      setRecording(false);
      if (!guided && recorder.uri) {
        files.current.add(recorder.uri);
        setClip(recorder.uri);
      }
      await setAudioModeAsync({ allowsRecording: false });
      return;
    }
    if (!(await requestRecordingPermissionsAsync()).granted)
      throw new Error('Allow microphone access in settings, or type your thoughts.');
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    autoSend.current = guided;
    recorder.record({ forDuration: 28 });
    setRecording(true);
  }

  const transcribeTurn = useEffectEvent(() => {
    if (!autoSend.current) return;
    autoSend.current = false;
    void run(t('Transcribing', 'लिख रहे हैं', 'लिहीत आहोत'), () => upload(true));
  });
  useEffect(() => {
    if (guided && clip && !busy && !recording) transcribeTurn();
  }, [guided, clip, busy, recording]);

  async function send(value: string, voice = false, signal?: AbortSignal) {
    if (complete) throw new Error('Discussion complete.');
    Keyboard.dismiss();
    const reader = value.trim();
    if (!reader || [...turns.map((t) => t.reader), reader].join('\n').length > 12000) {
      setThought(value);
      throw new Error('Keep your journal thoughts within 12,000 characters.');
    }
    setPending(reader);
    setThought('');
    setExpanded(false);
    try {
      const { assistant, last } = await streamDiscussion(
        token,
        {
          language: lang,
          passage,
          interpretation: reader,
          history: turns.slice(-8).map(({ reader, assistant }) => ({ reader, assistant })),
          voice,
        },
        (text) => {
          if (!signal?.aborted) setReply(text);
        },
        signal,
      );
      if (signal?.aborted) throw new Error('Ended');
      setTurns((previous) => [...previous, { reader, assistant, language: lang }]);
      setNote('');
      setComplete(last);
      if (voice && !signal && hasVoice(lang) && autoSpeak && !muted) {
        setPending('');
        setReply('');
        setBusy(t('Preparing audio', 'आवाज़ तैयार हो रही है', 'आवाज तयार होत आहे'));
        try {
          await listen(assistant, lang);
        } catch {
          setComplete(false);
          setVoiceError(playbackNotice(lang).message);
          if (volume > 0) guideToChat(lang);
        }
      }
      return { assistant, last };
    } catch (error) {
      setThought(value);
      throw error;
    } finally {
      setReply('');
      setPending('');
    }
  }

  function speakBubble(text: string, language: Language) {
    return hasVoice(language) && !locked
      ? () =>
          run(t('Preparing audio', 'आवाज़ तैयार हो रही है', 'आवाज तयार होत आहे'), () =>
            listen(text, language),
          )
      : undefined;
  }

  async function save() {
    if (language !== lang) await request('/me', token, { language: lang }, 'PATCH');
    const entry = await request<Entry>('/books/' + book._id + '/items', token, {
      kind: 'reflection',
      clientId,
      original,
      language: lang,
      chapter: book.organization === 'chapter' ? chapter.trim() : undefined,
      approved: { language: lang, note },
    });
    saved(entry, lang);
  }

  const valid = !!original && original.length <= 12000 && !clip;
  const scanBack = useRef<(() => void) | null>(null);
  if (guided && step === 'pages')
    return (
      <Modal onRequestClose={() => scanBack.current?.()}>
        <PassageScanner
          back={scanBack}
          token={token}
          language={language}
          close={close}
          start={(text, choice) => {
            setPassage(text);
            setLang(choice);
            setStep('thought');
          }}
        />
      </Modal>
    );
  if (guided && step === 'thought')
    return (
      <Modal onRequestClose={leave}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={reading.header}>
              <View style={ui.row}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  disabled={locked && !live}
                  style={[reading.iconButton, { backgroundColor: c.mist }]}
                  onPress={leave}
                >
                  <ArrowLeft color={c.ink} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text
                    accessibilityRole="header"
                    style={[ui.title, { fontSize: compact ? 19 : 22, lineHeight: 26 }]}
                  >
                    {complete ? t('Complete', 'पूरा हुआ', 'पूर्ण झाले') : t('Discuss', 'चर्चा', 'चर्चा')}
                  </Text>
                  <Text style={ui.small} numberOfLines={1}>
                    {book.title}
                  </Text>
                </View>
                {complete && !live ? null : live ? (
                  <View
                    accessibilityLabel="Live conversation active"
                    style={[
                      ui.row,
                      {
                        gap: 6,
                        backgroundColor: c.mist,
                        borderRadius: 24,
                        paddingHorizontal: 15,
                        paddingVertical: 10,
                      },
                    ]}
                  >
                    <View
                      style={{ width: 9, height: 9, backgroundColor: c.forest, borderRadius: 5 }}
                    />
                    <Text style={ui.label}>Live</Text>
                  </View>
                ) : status.playing ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Stop playback"
                    style={reading.iconButton}
                    onPress={() => player.pause()}
                  >
                    <Square color={c.paper} size={20} />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={
                      hasVoice(lang) ? 'Start live conversation' : 'Start live captions'
                    }
                    disabled={locked || !!clip || !!thought.trim()}
                    onPress={() => {
                      Keyboard.dismiss();
                      player.pause();
                      setExpanded(false);
                      setVoiceError('');
                      setLive(true);
                    }}
                    style={[
                      ui.button,
                      {
                        minHeight: 48,
                        gap: 6,
                        paddingHorizontal: 12,
                        opacity: locked || !!clip || !!thought.trim() ? 0.6 : 1,
                      },
                    ]}
                  >
                    <AudioLines color={c.paper} size={20} />
                    <Text style={[ui.label, { color: c.paper }]}>Live</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={[ui.row, { gap: 8 }, typing && { display: 'none' }]}>
                <View style={{ flex: 1 }}>
                  <LanguagePicker
                    value={lang}
                    disabled={locked || !!clip}
                    change={(value) => {
                      player.pause();
                      setLang(value);
                      setVoiceError('');
                    }}
                  />
                </View>
                <TactilePress
                  accessibilityLabel="Open voice and sound mixer"
                  onPress={() => setMixerOpen(true)}
                  style={[
                    ui.row,
                    {
                      minHeight: 48,
                      paddingHorizontal: 12,
                      borderRadius: 16,
                      gap: 6,
                      backgroundColor: muted ? '#F3DFDA' : c.mist,
                    },
                  ]}
                >
                  {muted ? (
                    <VolumeX size={18} color="#903E32" />
                  ) : (
                    <SlidersHorizontal size={18} color={c.ink} />
                  )}
                  <Text style={[ui.label, { fontSize: 14, color: muted ? '#903E32' : c.ink }]}>
                    {hasVoice(lang) ? (muted ? 'Muted' : `${pace}×`) : 'Sound'}
                  </Text>
                </TactilePress>
              </View>
            </View>
            <ScrollView
              ref={thread}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}
              onLayout={() => {
                if (!expanded) thread.current?.scrollToEnd({ animated: false });
              }}
              onContentSizeChange={() => {
                if (!expanded) thread.current?.scrollToEnd({ animated: false });
              }}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                onPress={() => setExpanded(!expanded)}
                style={[ui.panel, reading.passage]}
              >
                <View style={ui.row}>
                  <BookOpen color={c.ink} size={18} />
                  <Text style={[ui.label, { flex: 1 }]}>
                    {t('Your passage', 'आपका अंश', 'तुमचा उतारा')}
                  </Text>
                  {expanded ? (
                    <ChevronUp color={c.ink} size={20} />
                  ) : (
                    <ChevronDown color={c.ink} size={20} />
                  )}
                </View>
                <Text style={ui.prose} numberOfLines={expanded ? undefined : 2}>
                  {passage}
                </Text>
              </TouchableOpacity>
              <Bubble text={prompt} play={speakBubble(prompt, lang)} />
              {turns.map((turn, index) => (
                <View key={index} style={{ gap: 12 }}>
                  <Bubble reader text={turn.reader} />
                  <Bubble text={turn.assistant} play={speakBubble(turn.assistant, turn.language)} />
                </View>
              ))}
              {!!pending && (
                <>
                  <Bubble reader text={pending} />
                  <Bubble text={reply} thinking={!reply} />
                </>
              )}
              {!!busy && !pending && !complete && <Busy label={busy} />}
            </ScrollView>
            <View style={reading.composer}>
              {live ? (
                <LiveTalk
                  ref={endLive}
                  player={player}
                  token={token}
                  language={lang}
                  volume={volume}
                  muted={muted}
                  autoSpeak={autoSpeak}
                  showCaptions={showCaptions}
                  micLevel={micLevel}
                  onToggleMute={() => {
                    if (muted && volume === 0) setVolume(0.75);
                    setMuted(!muted);
                  }}
                  onOpenMixer={() => setMixerOpen(true)}
                  onListeningChange={setLiveListening}
                  answer={(text, signal) => send(text, true, signal)}
                  speak={(text, signal, onStart) => listen(text, lang, signal, onStart)}
                  end={(partial, reason) => {
                    setLive(false);
                    setLiveListening(false);
                    if (reason) setComplete(false);
                    if (partial) setThought(partial);
                    setVoiceError(reason ?? '');
                  }}
                />
              ) : complete ? (
                busy ? (
                  <Busy label={busy} />
                ) : (
                  <>
                    <Button title={t('Done', 'हो गया', 'झाले')} onPress={leave} />
                    <Button
                      light
                      title={t('Keep discussing', 'चर्चा जारी रखें', 'चर्चा चालू ठेवा')}
                      onPress={() => setComplete(false)}
                    />
                  </>
                )
              ) : (
                <>
                  {!!voiceError && (
                    <Text accessibilityRole="alert" style={[ui.small, { color: '#903E32' }]}>
                      {voiceError}
                    </Text>
                  )}
                  {!voiceError &&
                    !pending &&
                    !thought &&
                    !recording &&
                    !clip &&
                    !typing &&
                    (!turns.length || !hasVoice(lang)) && (
                      <Text style={ui.small}>
                        {hasVoice(lang)
                          ? t(
                              'Hold the mic to speak, or type a message.',
                              'माइक दबाकर बोलें या लिखें।',
                              'माइक दाबून बोला किंवा लिहा.',
                            )
                          : 'Live transcribes your voice. Replies in ' +
                            languages[lang][0] +
                            ' are text only.'}
                      </Text>
                    )}
                  {clip && !busy ? (
                    <View style={ui.row}>
                      <Button
                        title={t('Retry voice', 'फिर से कोशिश करें', 'पुन्हा प्रयत्न करा')}
                        onPress={() =>
                          run(t('Transcribing', 'लिख रहे हैं', 'लिहीत आहोत'), () => upload(true))
                        }
                      />
                      <Button
                        light
                        title={t('Discard clip', 'रिकॉर्डिंग हटाएँ', 'रेकॉर्डिंग काढा')}
                        onPress={() => setClip('')}
                      />
                    </View>
                  ) : (
                    <View style={[ui.row, { gap: 8, alignItems: 'flex-end' }]}>
                      <View
                        accessible
                        accessibilityRole="button"
                        accessibilityLabel={
                          recording
                            ? t('Release to send', 'भेजने के लिए छोड़ें', 'पाठवण्यासाठी सोडा')
                            : hold.hint
                        }
                        accessibilityState={{ disabled: !!busy }}
                        onAccessibilityTap={() => {
                          if (!busy) void (recording ? hold.release() : hold.start(0));
                        }}
                        style={[
                          reading.iconButton,
                          {
                            opacity: busy ? 0.45 : 1,
                            backgroundColor: recording ? '#904333' : c.forest,
                          },
                        ]}
                        onStartShouldSetResponder={() => !busy}
                        onResponderGrant={(e) => void hold.start(e.nativeEvent.pageX)}
                        onResponderMove={(e) => hold.move(e.nativeEvent.pageX)}
                        onResponderRelease={() => void hold.release()}
                        onResponderTerminate={() => void hold.release(true)}
                      >
                        <Mic color={c.paper} />
                      </View>
                      {recording ? (
                        <Text style={[ui.label, { flex: 1 }]}>
                          {hold.cancel
                            ? t('Release to cancel', 'रद्द करने के लिए छोड़ें', 'रद्द करण्यासाठी सोडा')
                            : hold.ready
                              ? t(
                                  'Release to send · Slide right to cancel →',
                                  'भेजने के लिए छोड़ें · रद्द करने के लिए दाएँ खिसकाएँ →',
                                  'पाठवण्यासाठी सोडा · रद्द करण्यासाठी उजवीकडे सरकवा →',
                                ) +
                                ' ' +
                                Math.floor(durationMillis / 1000) +
                                's'
                              : '…'}
                        </Text>
                      ) : (
                        <>
                          <Field
                            multiline
                            style={{ flex: 1, minHeight: 54, maxHeight: 110 }}
                            editable={!locked}
                            placeholder={t(
                              'Ask about this passage…',
                              'अपना सवाल लिखें…',
                              'तुमचा प्रश्न लिहा…',
                            )}
                            value={thought}
                            onChangeText={setThought}
                          />
                          <TouchableOpacity
                            accessibilityLabel="Send"
                            accessibilityRole="button"
                            disabled={locked || !valid || !thought.trim()}
                            style={[
                              reading.iconButton,
                              { opacity: locked || !valid || !thought.trim() ? 0.45 : 1 },
                            ]}
                            onPress={() =>
                              run(t('Replying', 'जवाब दे रहे हैं', 'उत्तर देत आहोत'), () => send(thought))
                            }
                          >
                            <Send color={c.paper} />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  )}
                  {original.length > 12000 && (
                    <Text style={ui.small}>
                      Shorten your message to fit 12,000 characters total.
                    </Text>
                  )}
                </>
              )}
            </View>
          </KeyboardAvoidingView>
          <AudioMixer
            visible={mixerOpen}
            onClose={() => setMixerOpen(false)}
            volume={volume}
            setVolume={setVolume}
            muted={muted}
            setMuted={setMuted}
            pace={pace}
            setPace={setPace}
            voiceSupported={hasVoice(lang)}
            showCaptions={showCaptions}
            setShowCaptions={setShowCaptions}
            autoSpeak={autoSpeak}
            setAutoSpeak={setAutoSpeak}
            liveListening={live && liveListening}
            micLevel={micLevel}
            playing={status.playing}
          />
        </SafeAreaView>
      </Modal>
    );
  return (
    <Modal onRequestClose={leave}>
      <Page
        key={step}
        footer={
          !recording ? (
            <View style={reading.stickyActions}>
              {step === 'thought' ? (
                <Button
                  title={t('Review my entry', 'मेरी प्रविष्टि देखें', 'माझी नोंद तपासा')}
                  disabled={!!busy || !valid}
                  onPress={() => {
                    setNote(thought);
                    setStep('review');
                  }}
                />
              ) : (
                <Button
                  title={t('Save to journal', 'डायरी में सहेजें', 'डायरीत जतन करा')}
                  icon={<Check color={c.paper} size={20} />}
                  disabled={
                    !!busy ||
                    !note.trim() ||
                    note.length > 800 ||
                    (book.organization === 'chapter' && !chapter.trim())
                  }
                  onPress={() => run(t('Saving', 'सहेज रहे हैं', 'जतन करत आहोत'), save)}
                />
              )}
            </View>
          ) : undefined
        }
      >
        <View style={ui.row}>
          <TouchableOpacity
            accessibilityLabel="Back"
            accessibilityRole="button"
            disabled={locked}
            onPress={leave}
            style={[reading.iconButton, { backgroundColor: c.mist }]}
          >
            <ArrowLeft color={c.ink} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              style={[ui.title, { fontSize: compact ? 21 : 24, lineHeight: 30 }]}
            >
              {step === 'review'
                ? t('Make it yours', 'अपने शब्दों में', 'तुमच्या शब्दांत')
                : guided
                  ? t('Understand', 'समझें', 'समजून घ्या')
                  : t('Reflect', 'मन की बात', 'मनातलं लिहा')}
            </Text>
            <Text style={ui.small} numberOfLines={1}>
              {book.title}
            </Text>
          </View>
        </View>
        <Progress step={step} />
        {!!busy && <Busy label={busy} />}
        <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 14 }}>
          {step === 'thought' && (
            <>
              {!recording && (
                <LanguagePicker
                  value={lang}
                  change={(value) => {
                    player.pause();
                    setLang(value);
                  }}
                />
              )}
              <View style={[ui.panel, reading.promptCard, ui.row, compact && { padding: 12 }]}>
                <Text
                  style={[
                    ui.title,
                    { flex: 1, fontSize: compact ? 20 : 24, lineHeight: compact ? 26 : 31 },
                  ]}
                >
                  {prompt}
                </Text>
                {!recording && hasVoice(lang) && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={status.playing ? 'Pause' : 'Listen to the question'}
                    style={[reading.iconButton, { backgroundColor: c.sage }]}
                    onPress={() =>
                      status.playing
                        ? player.pause()
                        : run(t('Preparing audio', 'आवाज़ तैयार हो रही है', 'आवाज तयार होत आहे'), () =>
                            listen(prompt, lang),
                          )
                    }
                  >
                    {status.playing ? <Square color={c.ink} /> : <Volume2 color={c.ink} />}
                  </TouchableOpacity>
                )}
              </View>
              <Field
                multiline
                accessibilityLabel="My thoughts"
                editable={!locked}
                style={[ui.prose, { minHeight: 130 }]}
                placeholder={t('What comes to mind?', 'मन में क्या है?', 'मनात काय आहे?')}
                value={thought}
                onChangeText={setThought}
              />
              {thought.length > 12000 && <Copy>Shorten your thoughts to 12,000 characters.</Copy>}
              {!clip && (
                <View
                  style={[
                    reading.voiceArea,
                    ui.row,
                    { paddingVertical: 4, justifyContent: 'center' },
                  ]}
                >
                  <View
                    style={{
                      width: 60,
                      height: 60,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <PulseRings active={recording} color="#904333" size={54} />
                    <TactilePress
                      accessibilityLabel={recording ? 'Stop recording' : 'Record a thought'}
                      onPress={() => run(t('Microphone', 'माइक', 'माइक'), record)}
                      scaleTo={0.93}
                      style={{
                        backgroundColor: recording ? '#904333' : c.forest,
                        width: 54,
                        height: 54,
                        borderRadius: 42,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      {recording ? (
                        <Square size={32} fill={c.paper} color={c.paper} />
                      ) : (
                        <Mic size={26} color={c.paper} strokeWidth={1.7} />
                      )}
                    </TactilePress>
                  </View>
                  <Text style={[ui.label, { flexShrink: 1 }]}>
                    {recording
                      ? 'Stop · 00:' + String(Math.floor(durationMillis / 1000)).padStart(2, '0')
                      : t('Record a thought · 28s', 'विचार रिकॉर्ड करें · 28s', 'विचार नोंदवा · 28s')}
                  </Text>
                </View>
              )}

              {!!clip && (
                <>
                  <Button
                    title={t('Transcribe clip', 'आवाज़ को टेक्स्ट में बदलें', 'आवाजाचा मजकूर करा')}
                    onPress={() =>
                      run(t('Transcribing', 'लिख रहे हैं', 'लिहीत आहोत'), () => upload(true))
                    }
                  />
                  <Button
                    light
                    title={t('Discard clip', 'रिकॉर्डिंग हटाएँ', 'रेकॉर्डिंग काढा')}
                    onPress={() => setClip('')}
                  />
                </>
              )}
            </>
          )}
          {step === 'review' && (
            <>
              <Heading>{t('Keep what matters', 'ज़रूरी बातें सहेजें', 'महत्त्वाचे ते जतन करा')}</Heading>
              {book.organization === 'chapter' && (
                <>
                  <Text style={ui.label}>{t('Chapter', 'अध्याय', 'प्रकरण')}</Text>
                  <Field
                    placeholder={t(
                      'Chapter name or number',
                      'अध्याय का नाम या क्रमांक',
                      'प्रकरणाचे नाव किंवा क्रमांक',
                    )}
                    maxLength={120}
                    value={chapter}
                    onChangeText={setChapter}
                  />
                  <View style={[ui.row, { flexWrap: 'wrap', gap: 8 }]}>
                    {chapters.map((name) => {
                      const active = chapter.trim() === name;
                      return (
                        <TactilePress
                          key={name}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          onPress={() => setChapter(name)}
                          style={[
                            reading.chapterChip,
                            active && { backgroundColor: c.forest, borderColor: c.forest },
                          ]}
                        >
                          {active && <Check size={14} color={c.paper} strokeWidth={2.5} />}
                          <Text
                            style={[ui.label, { fontSize: 14, color: active ? c.paper : c.ink }]}
                          >
                            {name}
                          </Text>
                        </TactilePress>
                      );
                    })}
                  </View>
                </>
              )}
              <Copy>
                {t(
                  'Edit a short note to remember. Your original words will be saved with it.',
                  'नोट में बदलाव करें। मूल शब्द भी सहेजे जाएँगे।',
                  'नोंद संपादित करा. मूळ शब्दही जतन केले जातील.',
                )}
              </Copy>
              <Text style={ui.label}>{t('My reflection', 'मेरा चिंतन', 'माझे चिंतन')}</Text>
              <Field
                multiline
                editable={!busy}
                style={[ui.prose, { minHeight: 170 }]}
                placeholder={t(
                  'The thought I want to remember',
                  'वह बात जो मैं याद रखना चाहता हूँ',
                  'मला आठवणीत ठेवायचा विचार',
                )}
                value={note}
                onChangeText={setNote}
              />
              <View style={{ gap: 5 }}>
                <AnimatedMeter
                  progress={Math.min(1, note.length / 800)}
                  height={5}
                  trackColor={c.cream}
                  color={note.length > 800 ? '#904333' : note.length > 680 ? c.amber : c.forest}
                />
                <Text
                  style={[
                    ui.small,
                    {
                      fontSize: 13,
                      textAlign: 'right',
                      color: note.length > 800 ? '#904333' : c.secondary,
                    },
                  ]}
                >
                  {note.length} / 800
                </Text>
              </View>
              <Button
                light
                title={t('Back to my thoughts', 'मेरे विचारों पर लौटें', 'माझ्या विचारांकडे परत जा')}
                onPress={() => setStep('thought')}
              />
              <View style={[ui.panel, reading.passage]}>
                <Text style={ui.label}>{t('My original words', 'मेरे मूल शब्द', 'माझे मूळ शब्द')}</Text>
                <Copy>{original}</Copy>
              </View>
            </>
          )}
        </View>
      </Page>
    </Modal>
  );
}

function Bubble({
  text,
  reader = false,
  thinking = false,
  play,
}: {
  text: string;
  reader?: boolean;
  thinking?: boolean;
  play?: () => void;
}) {
  const { t } = useAppLanguage();
  return (
    <Animated.View
      entering={(reader ? FadeInRight : FadeInLeft)
        .duration(230)
        .springify()
        .damping(20)
        .stiffness(240)
        .reduceMotion(ReduceMotion.System)}
      style={[
        ui.panel,
        {
          alignSelf: reader ? 'flex-end' : 'flex-start',
          maxWidth: '90%',
          backgroundColor: reader ? c.forest : c.paper,
          padding: 14,
          gap: 5,
          borderTopLeftRadius: reader ? 20 : 5,
          borderTopRightRadius: reader ? 5 : 20,
        },
      ]}
    >
      <View style={[ui.row, { gap: 6, justifyContent: 'space-between' }]}>
        <Text style={[ui.small, { flexShrink: 1, color: reader ? c.mist : c.secondary }]}>
          {reader ? t('You', 'आप', 'तुम्ही') : t('Reading companion', 'पठन साथी', 'वाचन सोबती')}
        </Text>
        {play && (
          <TouchableOpacity
            accessibilityLabel="Play this reply"
            accessibilityRole="button"
            onPress={play}
            style={{ padding: 8, marginVertical: -6, backgroundColor: c.mist, borderRadius: 18 }}
            hitSlop={6}
          >
            <Volume2 color={c.forest} size={20} />
          </TouchableOpacity>
        )}
      </View>
      {thinking ? (
        <TypingDots color={c.forest} />
      ) : (
        <Text selectable style={[ui.body, { color: reader ? c.paper : c.ink }]}>
          {text}
        </Text>
      )}
    </Animated.View>
  );
}

function Busy({ label }: { label: string }) {
  return (
    <Animated.View
      entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)}
      accessibilityLiveRegion="polite"
      style={[ui.row, reading.busy]}
    >
      <ActivityIndicator color={c.forest} />
      <Text style={[ui.small, { flex: 1 }]}>{label}…</Text>
    </Animated.View>
  );
}

function Progress({ step }: { step: string }) {
  const { t } = useAppLanguage();
  const steps = [t('Reflect', 'मन की बात', 'मनातलं लिहा'), t('Review', 'समीक्षा', 'तपासा')];
  const active = step === 'review' ? 1 : 0;
  return (
    <View
      accessibilityLabel={`Step ${active + 1} of ${steps.length}: ${steps[active]}`}
      style={[ui.row, { gap: 8 }]}
    >
      {steps.map((label, index) => (
        <View key={label} style={{ flex: 1, gap: 5 }}>
          <AnimatedMeter
            progress={index <= active ? 1 : 0}
            height={5}
            radius={3}
            color={c.forest}
            trackColor={c.mist}
          />
          <Text style={[ui.small, { color: index === active ? c.ink : c.secondary }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const reading = StyleSheet.create({
  stickyActions: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: c.background,
    borderTopWidth: 1,
    borderTopColor: c.line,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderColor: c.cream,
  },
  iconButton: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: c.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passage: { backgroundColor: c.cream, gap: 8 },
  composer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 9,
    backgroundColor: c.cream,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  chapterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: c.mist,
    borderWidth: 1,
    borderColor: '#CBD8BE',
  },
  promptCard: { backgroundColor: c.mist, alignItems: 'flex-start' },
  voiceArea: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 18,
    backgroundColor: c.paper,
    borderRadius: 24,
  },
  busy: { backgroundColor: c.mist, padding: 12, borderRadius: 12 },
});
