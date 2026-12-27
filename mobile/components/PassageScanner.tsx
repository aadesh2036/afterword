import { PageGuide } from './PageGuide';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Picker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Images, ClipboardPaste, ScanText, Volume2 } from 'lucide-react-native';
import { ReadingUpload } from '../services/upload';
import { request, type Language } from '../services/journal';
import { languages, hasVoice } from '../constants/languages';
import { useAppLanguage } from '../i18n';
import { Button, Field, Heading, Page, ui, palette as c } from './JournalUI';
import { ImageCropper } from './ImageCropper';
import { LanguagePicker } from './LanguagePicker';
import { TactilePress } from './Motion';

type Photo = { uri: string; width: number; height: number };
type Props = {
  back: React.RefObject<(() => void) | null>;
  token: string;
  language: Language;
  close: () => void;
  start: (passage: string, lang: Language) => void;
};

export function PassageScanner({ back: backRef, token, language, close, start }: Props) {
  const { t } = useAppLanguage();
  const [stage, show] = useState<'camera' | 'crop' | 'reading' | 'retry' | 'paste' | 'language'>(
    'camera',
  );
  const camera = useRef<CameraView>(null);
  const [permission, ask] = useCameraPermissions();
  const asked = useRef(false);
  const [ready, setReady] = useState(false);
  const [taking, setTaking] = useState(false);
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [pages, setPages] = useState<string[]>([]);
  const files = useRef(new Set<string>());
  const [text, setText] = useState('');
  const [source, setSource] = useState(language);
  const page = photos[pages.length];
  const [query, setQuery] = useState('');
  const codes = [language, ...(Object.keys(languages) as Language[]).filter((l) => l !== language)];
  const cameraError = t(
    'Camera unavailable. Choose a photo or paste text.',
    'कैमरा उपलब्ध नहीं है। फ़ोटो चुनें या टेक्स्ट पेस्ट करें।',
    'कॅमेरा उपलब्ध नाही. फोटो निवडा किंवा मजकूर पेस्ट करा.',
  );
  useEffect(() => {
    if (permission && !asked.current && permission.canAskAgain && !permission.granted) {
      asked.current = true;
      void ask().catch(() => setError(cameraError));
    }
  }, [ask, permission, cameraError]);
  useEffect(() => {
    const temporary = files.current;
    return () => {
      for (const uri of temporary) {
        try {
          new File(uri).delete();
        } catch {
          /* Already removed. */
        }
      }
    };
  }, []);
  function back() {
    if (stage === 'camera' || stage === 'reading') return close();
    setError('');
    setReady(false);
    setQuery('');
    show(stage === 'language' && !pages.length ? 'paste' : 'camera');
  }
  async function capture(gallery = false) {
    if (taking) return;
    setTaking(true);
    setError('');
    try {
      let selected: Photo[];
      if (gallery) {
        const result = await Picker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsMultipleSelection: true,
          selectionLimit: 5,
          orderedSelection: true,
        });
        if (result.canceled) return;
        selected = result.assets;
      } else {
        const shot = await camera.current?.takePictureAsync({ quality: 0.9 });
        if (!shot) throw Error();
        files.current.add(shot.uri);
        selected = [shot];
      }
      if (selected.length > 5) {
        setError(t('Choose up to five pages.', 'पाँच पन्ने तक चुनें।', 'पाच पाने निवडा.'));
        return;
      }
      setPhotos(selected);
      setPages([]);
      show('crop');
    } catch {
      setError(cameraError);
    } finally {
      setTaking(false);
    }
  }
  async function extract(images: string[]) {
    show('reading');
    setError('');
    try {
      const data = [];
      for (const uri of images) {
        const file = new File(uri);
        if (file.size > 4 * 1024 * 1024) throw new Error('Page too large. Crop a smaller section.');
        data.push(await file.bytes());
      }
      const result = await request<{ text: string }>(
        '/reading/parse',
        token,
        new ReadingUpload(source, data, false, randomUUID()),
      );
      if (!result.text.trim()) throw Error('No text found.');
      setText(result.text);
      show(result.text.length > 20000 ? 'paste' : 'language');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
      show('retry');
    }
  }
  const backButton = (
    <TactilePress
      style={[styles.icon, { backgroundColor: c.mist }]}
      accessibilityLabel={t('Back', 'वापस', 'मागे')}
      onPress={back}
    >
      <ArrowLeft color={c.ink} />
    </TactilePress>
  );
  useEffect(() => {
    backRef.current = back;
    return () => {
      backRef.current = null;
    };
  });
  return (
    <>
      {stage === 'camera' ? (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#101D18' }}>
          <View style={[ui.row, { padding: 16 }]}>
            {backButton}
            <PageGuide page="camera" />
            <Text style={[ui.title, { fontSize: 22, flex: 1, color: c.paper }]}>
              {t('Scan a passage', 'अंश स्कैन करें', 'उतारा स्कॅन करा')}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              marginHorizontal: 16,
              borderRadius: 22,
              overflow: 'hidden',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            {permission?.granted && !error ? (
              <CameraView
                ref={camera}
                style={StyleSheet.absoluteFill}
                facing="back"
                onCameraReady={() => setReady(true)}
                onMountError={() => {
                  setReady(false);
                  setError(cameraError);
                }}
              />
            ) : null}
            {error || (permission && !permission.granted) ? (
              <View style={{ gap: 16 }}>
                <Text style={[ui.body, { color: c.paper, textAlign: 'center' }]}>
                  {error || cameraError}
                </Text>
                {permission?.canAskAgain && !permission.granted && (
                  <Button
                    title={t('Enable camera', 'कैमरा चालू करें', 'कॅमेरा सुरू करा')}
                    onPress={() => void ask().catch(() => setError(cameraError))}
                  />
                )}
              </View>
            ) : !ready ? (
              <ActivityIndicator color={c.paper} />
            ) : (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  bottom: 15,
                  padding: 10,
                  borderRadius: 12,
                  backgroundColor: '#101D18CC',
                }}
              >
                <Text style={[ui.small, { color: c.paper }]}>
                  {t('Fit the lines inside the frame', 'पंक्तियों को फ्रेम में रखें', 'ओळी चौकटीत ठेवा')}
                </Text>
              </View>
            )}
          </View>
          <View style={[ui.row, { justifyContent: 'space-evenly', paddingVertical: 22 }]}>
            <TactilePress style={styles.side} disabled={taking} onPress={() => void capture(true)}>
              <Images color={c.paper} />
              <Text style={[ui.small, { color: c.paper }]}>{t('Gallery', 'गैलरी', 'गॅलरी')}</Text>
            </TactilePress>
            <TactilePress
              accessibilityLabel={t('Take photo', 'फ़ोटो लें', 'फोटो घ्या')}
              style={[styles.shutter, { opacity: ready ? 1 : 0.5 }]}
              disabled={taking || !ready || !!error}
              onPress={() => void capture()}
            >
              {taking ? <ActivityIndicator color={c.ink} /> : <ScanText color={c.ink} size={30} />}
            </TactilePress>
            <TactilePress
              style={styles.side}
              disabled={taking}
              onPress={() => {
                setText('');
                setPages([]);
                show('paste');
              }}
            >
              <ClipboardPaste color={c.paper} />
              <Text style={[ui.small, { color: c.paper }]}>{t('Paste', 'पेस्ट करें', 'पेस्ट करा')}</Text>
            </TactilePress>
          </View>
        </SafeAreaView>
      ) : stage === 'crop' ? (
        <ImageCropper
          key={pages.length}
          uri={page.uri}
          size={page}
          title={
            t('Quick crop', 'क्रॉप करें', 'क्रॉप करा') +
            (photos.length > 1 ? ' · ' + (pages.length + 1) + ' / ' + photos.length : '')
          }
          subtitle={t(
            'Drag the edges around the text.',
            'किनारे खींचकर टेक्स्ट चुनें।',
            'कडा ओढून मजकूर निवडा.',
          )}
          skipLabel={t('Use full page', 'पूरा पन्ना', 'संपूर्ण पान')}
          applyLabel={t('Use crop', 'चुना अंश लें', 'निवडलेला भाग वापरा')}
          onCancel={back}
          onApply={(uri) => {
            files.current.add(uri);
            const next = [...pages, uri];
            setPages(next);
            if (next.length === photos.length) void extract(next);
          }}
        />
      ) : (
        <Page>
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            {backButton}
            {stage !== 'reading' && (
              <PageGuide
                page={
                  stage === 'retry'
                    ? 'retry'
                    : stage === 'paste'
                      ? 'paste'
                      : stage === 'language'
                        ? 'language'
                        : 'camera'
                }
              />
            )}
          </View>
          {stage === 'reading' ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              <ActivityIndicator color={c.forest} size="large" />
              <Heading>{t('Reading your passage…', 'अंश पढ़ रहे हैं…', 'उतारा वाचत आहोत…')}</Heading>
            </View>
          ) : stage === 'retry' ? (
            <>
              <Heading>
                {t('Couldn’t read this page', 'पन्ना पढ़ नहीं पाए', 'पान वाचता आले नाही')}
              </Heading>
              <Text style={ui.body}>{error}</Text>
              <LanguagePicker page value={source} change={setSource} />
              <Button
                title={t('Try again', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')}
                onPress={() => void extract(pages)}
              />
              <Button
                light
                title={t('Scan again', 'दोबारा स्कैन करें', 'पुन्हा स्कॅन करा')}
                onPress={back}
              />
            </>
          ) : stage === 'paste' ? (
            <>
              <Heading>{t('Paste a passage', 'अंश पेस्ट करें', 'उतारा पेस्ट करा')}</Heading>
              <Field
                autoFocus
                multiline
                style={[ui.prose, { minHeight: 190 }]}
                value={text}
                onChangeText={setText}
                placeholder={t('Paste or type here', 'यहाँ लिखें या पेस्ट करें', 'इथे लिहा किंवा पेस्ट करा')}
              />
              {text.length > 20000 && <Text style={ui.small}>20,000 characters maximum</Text>}
              <Button
                title={t('Continue', 'आगे बढ़ें', 'पुढे जा')}
                disabled={!text.trim() || text.length > 20000}
                onPress={() => show('language')}
              />
            </>
          ) : (
            <>
              <Heading>
                {t(
                  'Which language helps you understand this passage?',
                  'आप किस भाषा में समझना चाहेंगे?',
                  'तुम्हाला कोणत्या भाषेत समजून घ्यायचे आहे?',
                )}
              </Heading>
              <Field
                value={query}
                onChangeText={setQuery}
                placeholder={t('Search languages', 'भाषा खोजें', 'भाषा शोधा')}
              />
              <View style={[ui.row, { flexWrap: 'wrap', gap: 10 }]}>
                {codes
                  .filter((l) =>
                    languages[l]
                      .slice(0, 2)
                      .join(' ')
                      .toLowerCase()
                      .includes(query.trim().toLowerCase()),
                  )
                  .map((l) => (
                    <View key={l} style={{ width: '48%' }}>
                      <TactilePress
                        onPress={() => start(text.trim(), l)}
                        style={[
                          ui.panel,
                          {
                            gap: 4,
                            padding: 14,
                            backgroundColor: l === language ? c.mist : c.paper,
                          },
                        ]}
                      >
                        <Text style={[ui.label, { fontSize: 19 }]}>{languages[l][1]}</Text>
                        <View style={ui.row}>
                          <Text style={[ui.small, { flex: 1 }]}>{languages[l][0]}</Text>
                          {hasVoice(l) && <Volume2 size={16} color={c.forest} />}
                        </View>
                      </TactilePress>
                    </View>
                  ))}
              </View>
            </>
          )}
        </Page>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  icon: { width: 48, height: 48, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  side: { alignItems: 'center', justifyContent: 'center', width: 86, gap: 6 },
  shutter: {
    backgroundColor: c.paper,
    borderRadius: 42,
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    borderColor: c.sage,
  },
});
