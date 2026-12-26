import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Image,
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
import Animated, { FadeInDown, FadeInLeft, FadeInRight, ReduceMotion, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReadingUpload } from '../services/upload';
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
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
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Crop,
  Images,
  Mic,
  AudioLines,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react-native';
import { BookInfo, ui, palette as c, Button, Copy, Field, Heading, Page } from './JournalUI';
import {
  request,
  streamDiscussion,
  type Turn,
  type Book,
  type Entry,
  type Language,
} from '../services/journal';

import { AudioMixer } from './AudioMixer';
import { ImageCropper } from './ImageCropper';
import { LanguagePicker } from './LanguagePicker';
import { LiveTalk } from './LiveTalk';
import { AnimatedMeter, PulseRings, TactilePress, TypingDots } from './Motion';
import { hasVoice, languages } from '../constants/languages';
import { useSpeech } from '../hooks/useSpeech';

type PageImage = {
  id: string;
  uri: string;
  originalUri: string;
  cropped: boolean;
};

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
  const [source, setSource] = useState(language);
  const [chapter, setChapter] = useState(chapters[0] ?? '');
  const [images, setImages] = useState<PageImage[]>([]);
  const [cropping, setCropping] = useState<{
    id?: string;
    uri: string;
    indexLabel?: string;
    isNew?: boolean;
  } | null>(null);
  const [mixerOpen, setMixerOpen] = useState(false);
  const [liveListening, setLiveListening] = useState(false);
  const micLevel = useSharedValue(0);
  const [passage, setPassage] = useState('');
  const [thought, setThought] = useState('');
  const [turns, setTurns] = useState<(Turn & { language: Language })[]>([]);
  const [complete, setComplete] = useState(false);
  const [finishRequested, setFinishRequested] = useState(false);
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
  const prompt = languages[lang][guided ? 2 : 3];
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
    if (guided && step === 'thought' && !turns.length) return setStep('pages');
    if (!original && !images.length && !passage && !clip) {
      return close();
    }
    Alert.alert('Discard this entry?', 'Your draft will be lost.', [
      { text: 'Keep writing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          player.pause();
          close();
        },
      },
    ]);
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

  async function normalizeJpeg(assetUri: string, width = 0, height = 0) {
    const context = ImageManipulator.manipulate(assetUri);
    if (Math.max(width, height) > 2000)
      context.resize(width > height ? { width: 2000 } : { height: 2000 });
    const image = await context.renderAsync();
    const jpeg = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.84 });
    files.current.add(jpeg.uri);
    image.release();
    context.release();
    return jpeg.uri;
  }

  async function pick(camera: boolean) {
    if (camera && !(await Picker.requestCameraPermissionsAsync()).granted)
      throw new Error('Allow camera access in settings or choose a photo.');
    const result = camera
      ? await Picker.launchCameraAsync({ mediaTypes: ['images'] })
      : await Picker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          selectionLimit: 5 - images.length,
        });
    if (result.canceled) return;
    if (images.length + result.assets.length > 5) throw new Error('Choose up to five pages.');

    const added: PageImage[] = [];
    for (const asset of result.assets) {
      const normalized = await normalizeJpeg(asset.uri, asset.width, asset.height);
      added.push({
        id: randomUUID(),
        uri: normalized,
        originalUri: normalized,
        cropped: false,
      });
    }

    // For a single captured/selected photo, open the cropper right away with a one-tap skip option.
    if (added.length === 1) {
      const item = added[0];
      setCropping({
        id: item.id,
        uri: item.originalUri,
        indexLabel: `Crop page ${images.length + 1}`,
        isNew: true,
      });
      setImages((prev) => [...prev, item]);
    } else {
      setImages((prev) => [...prev, ...added]);
    }
  }

  async function upload(audio: boolean) {
    const filesToSend: Uint8Array[] = [];
    for (const uri of audio ? [clip] : images.map((item) => item.uri)) {
      const file = new File(uri);
      if (!file.exists || !file.size) {
        throw new Error(
          audio ? 'Record a new clip.' : 'Remove the missing page and select it again.',
        );
      }
      if (file.size > 4 * 1024 * 1024) {
        throw new Error(
          audio ? 'Record a shorter clip.' : 'Choose a smaller image (4 MB maximum).',
        );
      }
      filesToSend.push(await file.bytes());
    }
    const { text } = await request<{ text: string }>(
      audio ? '/reading/transcribe' : '/reading/parse',
      token,
      new ReadingUpload(audio ? lang : source, filesToSend, audio, randomUUID()),
    );
    if (audio) {
      const draft = [thought, text].filter(Boolean).join('\n');
      setThought(draft);
      setClip('');
      if (guided) await send(draft, true);
    } else setPassage(text);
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
    void run('Transcribing', () => upload(true));
  });
  useEffect(() => {
    if (guided && clip && !busy && !recording) transcribeTurn();
  }, [guided, clip, busy, recording]);

  async function send(value: string, voice = false, signal?: AbortSignal) {
    if (complete) throw new Error('Discussion complete. Review your reflection.');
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
      if (last) setFinishRequested(true);
      if (voice && !signal && hasVoice(lang) && autoSpeak && !muted) {
        setPending('');
        setReply('');
        setBusy('Preparing audio');
        try {
          await listen(assistant, lang, last ? new AbortController().signal : undefined);
        } catch {
          setVoiceError('Audio unavailable. Your reply is in the conversation.');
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
      ? () => run('Preparing audio', () => listen(text, language))
      : undefined;
  }

  async function polish() {
    const { text } = await request<{ text: string }>('/reading/discuss', token, {
      action: 'polish',
      language: lang,
      passage,
      interpretation: original,
    });
    setNote(text);
    setStep('review');
  }

  // Wait for the last transcript, any interrupted send, and spoken closing reply.
  const draftReflection = useEffectEvent(() => {
    setFinishRequested(false);
    if (original && original.length <= 12000) void run('Writing your reflection', polish);
  });
  useEffect(() => {
    if (!finishRequested || busy || live || pending) return;
    const timer = setTimeout(() => draftReflection(), 0);
    return () => clearTimeout(timer);
  }, [finishRequested, busy, live, pending]);

  async function save() {
    if (language !== lang) await request('/me', token, { language: lang }, 'PATCH');
    const entry = await request<Entry>('/books/' + book._id + '/items', token, {
      kind: 'reflection',
      clientId,
      original,
      language: lang,
      chapter: book.organization === 'chapter' ? chapter.trim() : undefined,
      passage: guided ? passage : undefined,
      approved: { language: lang, note },
    });
    saved(entry, lang);
  }

  const valid = !!original && original.length <= 12000 && !clip;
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
                    {complete ? 'Complete' : 'Discuss'}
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
                  <Text style={[ui.label, { flex: 1 }]}>Your passage</Text>
                  {expanded ? (
                    <ChevronUp color={c.ink} size={20} />
                  ) : (
                    <ChevronDown color={c.ink} size={20} />
                  )}
                </View>
                <Text style={ui.body} numberOfLines={expanded ? undefined : 2}>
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
                  end={(partial, reason, finish) => {
                    if (finish) setFinishRequested(true);
                    setLive(false);
                    setLiveListening(false);
                    if (partial) setThought(partial);
                    setVoiceError(reason ?? '');
                  }}
                />
              ) : complete ? (
                busy ? (
                  <Busy label={busy} />
                ) : (
                  <>
                    <Text style={ui.label}>Discussion complete</Text>
                    <Button light title="Keep discussing" onPress={() => setComplete(false)} />
                    <Button
                      title={note ? 'Review reflection' : 'Retry reflection'}
                      onPress={() =>
                        note ? setStep('review') : run('Writing your reflection', polish)
                      }
                    />
                    {!note && (
                      <Button
                        light
                        title="Use my words"
                        onPress={() => {
                          setNote(original);
                          setStep('review');
                        }}
                      />
                    )}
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
                          ? 'Share your take first. Tap Live to talk, or type your thoughts.'
                          : 'Live transcribes your voice. Replies in ' +
                            languages[lang][0] +
                            ' are text only.'}
                      </Text>
                    )}
                  {clip && !busy ? (
                    <View style={ui.row}>
                      <Button
                        title="Retry voice"
                        onPress={() => run('Transcribing', () => upload(true))}
                      />
                      <Button light title="Discard clip" onPress={() => setClip('')} />
                    </View>
                  ) : (
                    <View style={[ui.row, { gap: 8, alignItems: 'flex-end' }]}>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={recording ? 'Stop and send' : 'Record a voice message'}
                        disabled={!!busy}
                        style={[
                          reading.iconButton,
                          { backgroundColor: recording ? '#904333' : c.forest },
                        ]}
                        onPress={() => run('Microphone', record)}
                      >
                        {recording ? <Square color={c.paper} /> : <Mic color={c.paper} />}
                      </TouchableOpacity>
                      {recording ? (
                        <Text style={[ui.label, { flex: 1 }]}>
                          Stop and send · {Math.floor(durationMillis / 1000)}s
                        </Text>
                      ) : (
                        <>
                          <Field
                            multiline
                            style={{ flex: 1, minHeight: 54, maxHeight: 110 }}
                            editable={!locked}
                            placeholder="Your thoughts…"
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
                            onPress={() => run('Replying', () => send(thought))}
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
                  {!!original && !locked && (
                    <View style={[ui.row, { gap: 8 }]}>
                      <View style={{ flex: 1 }}>
                        <Button
                          title="Finish early"
                          disabled={!valid}
                          onPress={() => run('Writing your reflection', polish)}
                        />
                      </View>
                      <TouchableOpacity
                        accessibilityRole="button"
                        disabled={!valid}
                        onPress={() => {
                          player.pause();
                          setNote(original);
                          setStep('review');
                        }}
                        style={[reading.secondaryAction, { flex: 1 }]}
                      >
                        <Text style={ui.label}>Use my words</Text>
                      </TouchableOpacity>
                    </View>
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
              {step === 'pages' ? (
                <Button
                  title="Use this passage"
                  disabled={!!busy || !passage.trim() || passage.length > 20000}
                  onPress={() => setStep('thought')}
                />
              ) : step === 'thought' ? (
                <Button
                  title="Review my entry"
                  disabled={!!busy || !valid}
                  onPress={() => {
                    setNote(thought);
                    setStep('review');
                  }}
                />
              ) : (
                <Button
                  title="Save to journal"
                  icon={<Check color={c.paper} size={20} />}
                  disabled={
                    !!busy ||
                    !note.trim() ||
                    note.length > 800 ||
                    (book.organization === 'chapter' && !chapter.trim())
                  }
                  onPress={() => run('Saving', save)}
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
          <Text
            accessibilityRole="header"
            style={[ui.title, { flex: 1, fontSize: compact ? 21 : 24, lineHeight: 30 }]}
          >
            {step === 'review' ? 'Make it yours' : guided ? 'Read & understand' : 'Reflect'}
          </Text>
        </View>
        <Progress guided={guided} step={step} />
        <View style={[ui.panel, reading.book, compact && { padding: 8 }]}>
          <BookInfo compact book={book} />
        </View>
        {!!busy && <Busy label={busy} />}
        <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 14 }}>
          {step === 'pages' && (
            <>
              <Copy>Choose up to five pages in order, or paste a passage below.</Copy>
              <Text style={ui.label}>Page language</Text>
              <LanguagePicker page value={source} change={setSource} />
              <Text style={ui.small}>
                {images.length} of 5 pages selected
                {images.length > 0 ? ' · Tap a page to crop or rotate' : ''}
              </Text>
              {images.length > 0 && (
                <View style={[ui.row, { flexWrap: 'wrap', gap: 10 }]}>
                  {images.map((item, i) => (
                    <View key={item.id} style={reading.thumbnail}>
                      <TactilePress
                        accessibilityLabel={`Crop page ${i + 1}`}
                        onPress={() =>
                          setCropping({
                            id: item.id,
                            uri: item.originalUri,
                            indexLabel: `Crop page ${i + 1}`,
                          })
                        }
                        scaleTo={0.96}
                        style={{ position: 'relative' }}
                      >
                        <Image
                          source={{ uri: item.uri }}
                          style={{ width: 96, height: 118, borderRadius: 12 }}
                        />
                        {item.cropped && (
                          <View style={reading.croppedBadge}>
                            <Check size={10} color={c.paper} strokeWidth={3} />
                            <Text style={reading.croppedText}>Cropped</Text>
                          </View>
                        )}
                      </TactilePress>
                      <View style={reading.thumbActions}>
                        <TouchableOpacity
                          accessibilityLabel={`Crop page ${i + 1}`}
                          accessibilityRole="button"
                          style={reading.thumbBtn}
                          onPress={() =>
                            setCropping({
                              id: item.id,
                              uri: item.originalUri,
                              indexLabel: `Crop page ${i + 1}`,
                            })
                          }
                        >
                          <Crop color={c.forest} size={15} />
                        </TouchableOpacity>
                        <Text style={[ui.small, { fontSize: 13 }]}>{i + 1}</Text>
                        <TouchableOpacity
                          accessibilityLabel={`Remove page ${i + 1}`}
                          accessibilityRole="button"
                          style={reading.thumbBtn}
                          onPress={() => setImages(images.filter((x) => x.id !== item.id))}
                        >
                          <X color="#903E32" size={16} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {images.length < 5 && (
                <View style={ui.row}>
                  <View style={{ flex: 1 }}>
                    <Button
                      icon={<Camera color={c.paper} size={19} />}
                      title="Camera"
                      onPress={() => run('Opening camera', () => pick(true))}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button
                      light
                      icon={<Images color={c.ink} size={19} />}
                      title="Gallery"
                      onPress={() => run('Choosing pages', () => pick(false))}
                    />
                  </View>
                </View>
              )}
              {!!images.length && (
                <Button
                  title={passage.trim() ? 'Extract text again' : 'Extract text'}
                  onPress={() => run('Reading pages', () => upload(false))}
                />
              )}
              <View style={[ui.row, { justifyContent: 'space-between' }]}>
                <Text style={ui.label}>Passage text</Text>
                {!!passage.trim() && (
                  <View style={[ui.row, { gap: 8 }]}>
                    <Text style={[ui.small, { fontSize: 12 }]}>
                      {passage.trim().split(/\s+/).length} words
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Clear passage text"
                      onPress={() => setPassage('')}
                      style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: c.mist }}
                    >
                      <Text style={[ui.small, { fontSize: 12, color: c.forest }]}>Clear</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              <Field
                multiline
                editable={!busy}
                style={{ minHeight: 160 }}
                placeholder="Paste a passage or edit extracted text"
                value={passage}
                onChangeText={setPassage}
              />
              {passage.length > 20000 && <Copy>Trim the passage to 20,000 characters.</Copy>}
            </>
          )}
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
                        : run('Preparing audio', () => listen(prompt, lang))
                    }
                  >
                    {status.playing ? <Square color={c.ink} /> : <Volume2 color={c.ink} />}
                  </TouchableOpacity>
                )}
              </View>
              {!clip && (
                <View style={[reading.voiceArea, compact && { paddingVertical: 8, gap: 5 }]}>
                  <View
                    style={{
                      width: compact ? 76 : 88,
                      height: compact ? 76 : 88,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <PulseRings
                      active={recording}
                      color="#904333"
                      size={compact ? 72 : 84}
                    />
                    <TactilePress
                      accessibilityLabel={recording ? 'Stop recording' : 'Record a thought'}
                      onPress={() => run('Microphone', record)}
                      scaleTo={0.93}
                      style={{
                        backgroundColor: recording ? '#904333' : c.forest,
                        width: compact ? 72 : 84,
                        height: compact ? 72 : 84,
                        borderRadius: 42,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      {recording ? (
                        <Square size={32} fill={c.paper} color={c.paper} />
                      ) : (
                        <Mic size={46} color={c.paper} strokeWidth={1.7} />
                      )}
                    </TactilePress>
                  </View>
                  <Text style={ui.label}>
                    {recording
                      ? 'Stop · 00:' + String(Math.floor(durationMillis / 1000)).padStart(2, '0')
                      : 'Tap to record · 28s'}
                  </Text>
                </View>
              )}
              <Text style={ui.small}>
                Voice is optional. Write freely, or record and edit your transcript.
              </Text>
              {!!clip && (
                <>
                  <Button
                    title="Transcribe clip"
                    onPress={() => run('Transcribing', () => upload(true))}
                  />
                  <Button light title="Discard clip" onPress={() => setClip('')} />
                </>
              )}
              <Text style={ui.label}>My thoughts</Text>
              <Field
                multiline
                editable={!locked}
                style={{ minHeight: 170 }}
                placeholder="What comes to mind?"
                value={thought}
                onChangeText={setThought}
              />
              {thought.length > 12000 && <Copy>Shorten your thoughts to 12,000 characters.</Copy>}
            </>
          )}
          {step === 'review' && (
            <>
              {complete && (
                <View style={[ui.panel, reading.passage]}>
                  <Text style={ui.label}>Closing thought</Text>
                  <Copy>{turns.at(-1)?.assistant}</Copy>
                </View>
              )}
              <Heading>Keep what matters</Heading>
              {book.organization === 'chapter' && (
                <>
                  <Text style={ui.label}>Chapter</Text>
                  <Field
                    placeholder="Chapter name or number"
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
                            style={[
                              ui.label,
                              { fontSize: 14, color: active ? c.paper : c.ink },
                            ]}
                          >
                            {name}
                          </Text>
                        </TactilePress>
                      );
                    })}
                  </View>
                </>
              )}
              <Copy>Edit a short note to remember. Your original words will be saved with it.</Copy>
              <Text style={ui.label}>My reflection</Text>
              <Field
                multiline
                editable={!busy}
                style={{ minHeight: 170 }}
                placeholder="The thought I want to remember"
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
              <Button light title="Back to my thoughts" onPress={() => setStep('thought')} />
              <View style={[ui.panel, reading.passage]}>
                <Text style={ui.label}>My original words</Text>
                <Copy>{original}</Copy>
              </View>
            </>
          )}
        </View>
      </Page>
      {cropping && (
        <ImageCropper
          uri={cropping.uri}
          title={cropping.indexLabel ?? 'Crop passage'}
          subtitle="Trim margins and focus on the lines you want."
          skipLabel={cropping.isNew ? 'Use full' : undefined}
          onSkip={cropping.isNew ? () => setCropping(null) : undefined}
          onCancel={() => {
            if (cropping.isNew && cropping.id) {
              setImages((prev) => prev.filter((item) => item.id !== cropping.id));
            }
            setCropping(null);
          }}
          onApply={(croppedUri) => {
            files.current.add(croppedUri);
            if (cropping.id) {
              setImages((prev) =>
                prev.map((item) =>
                  item.id === cropping.id ? { ...item, uri: croppedUri, cropped: true } : item,
                ),
              );
            }
            setCropping(null);
          }}
        />
      )}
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
          {reader ? 'You' : 'Reading companion'}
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

function Progress({ guided, step }: { guided: boolean; step: 'pages' | 'thought' | 'review' }) {
  const steps = guided ? ['Passage', 'Discuss', 'Review'] : ['Reflect', 'Review'];
  const active = step === 'review' ? steps.length - 1 : guided && step === 'thought' ? 1 : 0;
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
  secondaryAction: { alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: 8 },
  book: { borderWidth: 1, borderColor: c.cream, padding: 14 },
  thumbnail: {
    backgroundColor: c.paper,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: c.line,
    gap: 2,
  },
  croppedBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#193C2FDD',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  croppedText: {
    color: '#FFFCF4',
    fontFamily: 'NunitoBold',
    fontSize: 10,
  },
  thumbActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    minHeight: 38,
  },
  thumbBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: c.background,
    alignItems: 'center',
    justifyContent: 'center',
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
