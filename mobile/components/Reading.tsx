import { useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReadingUpload } from '../services/upload';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { ArrowLeft, Camera, Images, Mic, Send, Square, Volume2 } from 'lucide-react-native';
import {
  BookInfo,
  ui,
  palette as c,
  Button,
  Copy,
  Field,
  Heading,
  Languages,
  Page,
} from './JournalUI';
import {
  request,
  streamDiscussion,
  type Turn,
  type Book,
  type Entry,
  type Language,
} from '../services/journal';

type Props = {
  token: string;
  book: Book;
  guided: boolean;
  language: Language;
  chapters: string[];
  close: () => void;
  saved: (entry: Entry, language: Language) => void;
};
const prompts = {
  en: 'What does this passage mean to you?',
  hi: 'इस अंश का आपके लिए क्या अर्थ है?',
  mr: 'या उताऱ्याचा तुम्हाला काय अर्थ वाटतो?',
};
const direct = {
  en: 'What stayed with you?',
  hi: 'आपको क्या याद रह गया?',
  mr: 'तुमच्या मनात काय राहिलं?',
};

export function Reading({ token, book, guided, language, chapters, close, saved }: Props) {
  const [step, setStep] = useState<'pages' | 'thought' | 'review'>(guided ? 'pages' : 'thought');
  const [lang, setLang] = useState(language);
  const [source, setSource] = useState(language);
  const [chapter, setChapter] = useState(chapters[0] ?? '');
  const [images, setImages] = useState<string[]>([]);
  const [passage, setPassage] = useState('');
  const [thought, setThought] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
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
  const playback = useRef(new Map<string, string>());
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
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
  const prompt = turns.at(-1)?.assistant || (guided ? prompts : direct)[lang];
  const locked = !!busy || recording;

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
    if (locked) return;
    if (!thought && !images.length && !passage && !clip) return close();
    Alert.alert('Discard this entry?', 'Your draft will be lost.', [
      { text: 'Keep writing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: close },
    ]);
  }

  async function run(label: string, action: () => Promise<void>) {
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
    const next = [...images];
    for (const asset of result.assets) {
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 2000)
        context.resize(asset.width > asset.height ? { width: 2000 } : { height: 2000 });
      const image = await context.renderAsync();
      const jpeg = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
      files.current.add(jpeg.uri);
      next.push(jpeg.uri);
      image.release();
      context.release();
    }
    setImages(next);
  }

  async function upload(audio: boolean) {
    const filesToSend: Uint8Array[] = [];
    for (const uri of audio ? [clip] : images) {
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

  async function listen(message = prompt) {
    const key = lang + message;
    let uri = playback.current.get(key);
    if (!uri) {
      const { audio } = await request<{ audio: string }>('/reading/speak', token, {
        language: lang,
        text: message,
      });
      const file = new File(Paths.cache, randomUUID() + '.wav');
      file.write(audio, { encoding: 'base64' });
      uri = file.uri;
      files.current.add(uri);
      playback.current.set(key, uri);
    }
    player.replace(uri);
    player.play();
  }

  async function send(value: string, voice = false) {
    const reader = value.trim();
    if (!reader || [...turns.map((t) => t.reader), reader].join('\n').length > 12000)
      throw new Error('Keep your journal thoughts within 12,000 characters.');
    setPending(reader);
    setThought('');
    try {
      const assistant = await streamDiscussion(
        token,
        {
          language: lang,
          passage,
          interpretation: reader,
          history: turns.slice(-8),
        },
        setReply,
      );
      setTurns([...turns, { reader, assistant }]);
      if (voice) {
        setPending('');
        setReply('');
        setBusy('Preparing audio');
        try {
          await listen(assistant);
        } catch {
          Alert.alert('Audio unavailable', 'Your reply is in the conversation.');
        }
      }
    } catch (error) {
      setThought(value);
      throw error;
    } finally {
      setReply('');
      setPending('');
    }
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
            <View style={{ padding: 14, gap: 10 }}>
              <View style={ui.row}>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  disabled={locked}
                  style={[ui.button, { backgroundColor: c.mist }]}
                  onPress={() => (turns.length ? leave() : setStep('pages'))}
                >
                  <ArrowLeft color={c.ink} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={ui.label}>Read together</Text>
                  <Text style={ui.small} numberOfLines={1}>
                    {book.title}
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={status.playing ? 'Pause' : 'Listen to the latest reply'}
                  disabled={locked}
                  style={[ui.button, { backgroundColor: c.sage }]}
                  onPress={() => (status.playing ? player.pause() : run('Preparing audio', listen))}
                >
                  {status.playing ? <Square color={c.ink} /> : <Volume2 color={c.ink} />}
                </TouchableOpacity>
              </View>
              {!locked && <Languages value={lang} change={setLang} />}
            </View>
            <ScrollView
              ref={thread}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 12 }}
              onContentSizeChange={() => {
                if (!expanded) thread.current?.scrollToEnd({ animated: false });
              }}
            >
              <TouchableOpacity
                onPress={() => setExpanded(!expanded)}
                style={[ui.panel, { backgroundColor: c.cream }]}
              >
                <Text style={ui.body} numberOfLines={expanded ? undefined : 2}>
                  {passage}
                </Text>
                <Text style={ui.small}>{expanded ? 'Collapse passage' : 'Show passage'}</Text>
              </TouchableOpacity>
              <Bubble text={prompts[lang]} />
              {turns.map((turn, index) => (
                <View key={index} style={{ gap: 12 }}>
                  <Bubble reader text={turn.reader} />
                  <Bubble text={turn.assistant} />
                </View>
              ))}
              {!!pending && (
                <>
                  <Bubble reader text={pending} />
                  <Bubble text={reply || '…'} />
                </>
              )}
              {!!busy && !pending && <Text style={ui.small}>{busy}…</Text>}
            </ScrollView>
            <View style={{ padding: 14, gap: 8, backgroundColor: c.cream }}>
              {!turns.length && !pending && (
                <Text style={ui.small}>
                  Speak for up to 28s. Stopping sends your clip to Sarvam and plays the reply.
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
                <View style={[ui.row, { gap: 8 }]}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={recording ? 'Stop and send' : 'Speak'}
                    disabled={!!busy}
                    style={[ui.button, { backgroundColor: recording ? '#904333' : c.forest }]}
                    onPress={() => run('Microphone', record)}
                  >
                    {recording ? <Square color={c.paper} /> : <Mic color={c.paper} />}
                  </TouchableOpacity>
                  {recording ? (
                    <Text style={ui.label}>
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
                          ui.button,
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
                <Text style={ui.small}>Shorten your message to fit 12,000 characters total.</Text>
              )}
              {!!original && !locked && (
                <View style={{ gap: 6 }}>
                  <Button
                    title="Polish my interpretation"
                    disabled={!valid}
                    onPress={() => run('Polishing', polish)}
                  />
                  <TouchableOpacity
                    accessibilityRole="button"
                    disabled={!valid}
                    onPress={() => {
                      setNote(original);
                      setStep('review');
                    }}
                    style={{ alignItems: 'center', padding: 8 }}
                  >
                    <Text style={ui.label}>Review my own words</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    );
  return (
    <Modal onRequestClose={leave}>
      <Page key={step}>
        <View style={ui.row}>
          <TouchableOpacity
            accessibilityLabel="Back"
            accessibilityRole="button"
            disabled={locked}
            onPress={leave}
            style={{ backgroundColor: c.mist, borderRadius: 15, padding: 12 }}
          >
            <ArrowLeft color={c.ink} />
          </TouchableOpacity>
          <Heading>
            {step === 'review' ? 'Review entry' : guided ? 'Understand' : 'Reflect'}
          </Heading>
        </View>
        <BookInfo compact book={book} />
        {!!busy && <Copy>{busy}…</Copy>}
        <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 14 }}>
          {step === 'pages' && (
            <>
              <Text style={ui.label}>Page language</Text>
              <Languages value={source} change={setSource} />
              <Text style={ui.small}>
                Choose up to five pages in order. Sarvam extracts the text when you tap Extract
                text.
              </Text>
              {images.length > 0 && (
                <View style={[ui.row, { flexWrap: 'wrap' }]}>
                  {images.map((uri, i) => (
                    <View key={uri}>
                      <Image
                        source={{ uri }}
                        style={{ width: 82, height: 108, borderRadius: 12 }}
                      />
                      <Button
                        light
                        title={String(i + 1) + ' ×'}
                        onPress={() => setImages(images.filter((x) => x !== uri))}
                      />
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
                  title="Extract text"
                  disabled={!!passage.trim()}
                  onPress={() => run('Reading pages', () => upload(false))}
                />
              )}
              <Field
                multiline
                editable={!busy}
                placeholder="Paste a passage or edit extracted text"
                value={passage}
                onChangeText={setPassage}
              />
              {passage.length > 20000 && <Copy>Trim the passage to 20,000 characters.</Copy>}
              <Button
                title="Use this passage"
                disabled={!passage.trim() || passage.length > 20000}
                onPress={() => setStep('thought')}
              />
            </>
          )}
          {step === 'thought' && (
            <>
              {!recording && <Languages value={lang} change={setLang} />}
              <View style={ui.row}>
                <Text style={[ui.label, { flex: 1, fontSize: 21 }]}>{prompt}</Text>
                {!recording && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={status.playing ? 'Pause' : 'Listen to the question'}
                    style={{ padding: 13, borderRadius: 16, backgroundColor: c.sage }}
                    onPress={() =>
                      status.playing ? player.pause() : run('Preparing audio', listen)
                    }
                  >
                    {status.playing ? <Square color={c.ink} /> : <Volume2 color={c.ink} />}
                  </TouchableOpacity>
                )}
              </View>
              {!clip && (
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={recording ? 'Stop recording' : 'Record a thought'}
                    onPress={() => run('Microphone', record)}
                    style={{
                      backgroundColor: recording ? '#904333' : c.forest,
                      width: 100,
                      height: 100,
                      borderRadius: 50,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    {recording ? (
                      <Square size={35} fill={c.paper} color={c.paper} />
                    ) : (
                      <Mic size={49} color={c.paper} strokeWidth={1.7} />
                    )}
                  </TouchableOpacity>
                  <Text style={ui.label}>
                    {recording
                      ? 'Stop · 00:' + String(Math.floor(durationMillis / 1000)).padStart(2, '0')
                      : 'Tap to record · 28s'}
                  </Text>
                </View>
              )}
              <Text style={ui.small}>
                Sarvam processes voice clips, spoken prompts and guided discussions.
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
              <Field
                multiline
                editable={!locked}
                placeholder="Write here or edit your transcript"
                value={thought}
                onChangeText={setThought}
              />
              {thought.length > 12000 && <Copy>Shorten your thoughts to 12,000 characters.</Copy>}
              {!recording && (
                <>
                  <Button
                    light={guided}
                    title="Review my entry"
                    disabled={!valid}
                    onPress={() => {
                      setNote(thought);
                      setStep('review');
                    }}
                  />
                </>
              )}
            </>
          )}
          {step === 'review' && (
            <>
              <Text style={ui.label}>My reflection</Text>
              {book.organization === 'chapter' && (
                <>
                  <Field
                    placeholder="Chapter name or number"
                    maxLength={120}
                    value={chapter}
                    onChangeText={setChapter}
                  />
                  <View style={[ui.row, { flexWrap: 'wrap' }]}>
                    {chapters.map((c) => (
                      <Button key={c} title={c} light onPress={() => setChapter(c)} />
                    ))}
                  </View>
                </>
              )}
              <Copy>
                Edit your short note for recall. Your original words are kept alongside it.
              </Copy>
              <Field
                multiline
                editable={!busy}
                placeholder="The thought I want to remember"
                value={note}
                onChangeText={setNote}
              />
              <Copy>{note.length} / 800</Copy>
              <Button
                title="Save to journal"
                disabled={
                  !note.trim() ||
                  note.length > 800 ||
                  (book.organization === 'chapter' && !chapter.trim())
                }
                onPress={() => run('Saving', save)}
              />
              <Button light title="Back to my thoughts" onPress={() => setStep('thought')} />
              <Text style={ui.label}>My original words</Text>
              <Copy>{original}</Copy>
            </>
          )}
        </View>
      </Page>
    </Modal>
  );
}

function Bubble({ text, reader = false }: { text: string; reader?: boolean }) {
  return (
    <View
      style={[
        ui.panel,
        {
          alignSelf: reader ? 'flex-end' : 'flex-start',
          maxWidth: '90%',
          backgroundColor: reader ? c.forest : c.paper,
          padding: 14,
        },
      ]}
    >
      <Text selectable style={[ui.body, { color: reader ? c.paper : c.ink }]}>
        {text}
      </Text>
    </View>
  );
}
