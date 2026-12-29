import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeIn, ReduceMotion, SlideInDown } from 'react-native-reanimated';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Camera, Check, ImagePlus, Trash2, X } from 'lucide-react-native';
import {
  coverColorIds,
  coverPalettes,
  coverPatternIds,
  coverPatternLabels,
  resolveCover,
  type BookCover as BookCoverData,
  type CoverColor,
  type CoverPattern,
} from '../constants/covers';
import { theme } from '../constants/theme';
import { BookCover } from './BookCover';
import { ImageCropper } from './ImageCropper';
import { Field, palette as c, ui } from './JournalUI';
import { TactilePress } from './Motion';

const COVER_RATIO = 1 / 1.42;

async function encodeCompactCover(uri: string): Promise<string> {
  // Resize down to crisp small cover dimensions so base64 stays well under API limits.
  const sizes = [
    { width: 240, compress: 0.72 },
    { width: 200, compress: 0.62 },
    { width: 160, compress: 0.52 },
  ];
  for (const step of sizes) {
    const ctx = ImageManipulator.manipulate(uri);
    ctx.resize({ width: step.width });
    const rendered = await ctx.renderAsync();
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: step.compress,
      base64: true,
    });
    rendered.release();
    ctx.release();
    if (saved.base64) {
      const dataUrl = `data:image/jpeg;base64,${saved.base64}`;
      if (dataUrl.length <= 85000) return dataUrl;
    } else {
      const bytes = await new File(saved.uri).bytes();
      if (bytes.length < 60000) {
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const dataUrl = `data:image/jpeg;base64,${btoa(binary)}`;
        if (dataUrl.length <= 85000) return dataUrl;
      }
    }
  }
  throw new Error('This photo is too detailed. Try another image or a simpler crop.');
}

export function CoverEditor({
  visible,
  initialOrganization = 'date',
  initialTitle,
  initialAuthor,
  initialCover,
  editDetails = false,
  saving = false,
  onClose,
  onSave,
}: {
  visible: boolean;
  initialOrganization?: 'date' | 'chapter';
  initialTitle: string;
  initialAuthor?: string;
  initialCover?: BookCoverData;
  editDetails?: boolean;
  saving?: boolean;
  onClose: () => void;
  onSave: (result: {
    title: string;
    author?: string;
    cover: BookCoverData;
    organization: 'date' | 'chapter';
  }) => void;
}) {
  const { t } = useAppLanguage();
  const labels: Record<string, string> = {
    Sage: t('Sage', 'हल्का हरा', 'फिकट हिरवा'),
    Forest: t('Forest', 'गहरा हरा', 'गडद हिरवा'),
    Clay: t('Clay', 'मिट्टी', 'माती'),
    Ochre: t('Ochre', 'गेरू', 'गेरू'),
    Slate: t('Slate', 'स्लेटी', 'करडा'),
    Plum: t('Plum', 'बैंगनी', 'जांभळा'),
    Olive: t('Olive', 'जैतूनी', 'ऑलिव्ह'),
    Ink: t('Ink', 'स्याही', 'शाई'),
    Arc: t('Arc', 'चाप', 'कमान'),
    Band: t('Band', 'पट्टी', 'पट्टी'),
    Frame: t('Frame', 'फ्रेम', 'चौकट'),
    Crest: t('Crest', 'चिह्न', 'चिन्ह'),
    Horizon: t('Horizon', 'क्षितिज', 'क्षितिज'),
    Cloth: t('Cloth', 'कपड़ा', 'कापड'),
  };
  const start = resolveCover(initialCover);
  const [organization, setOrganization] = useState(initialOrganization);
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState(initialAuthor ?? '');
  const [color, setColor] = useState<CoverColor>(start.color);
  const [pattern, setPattern] = useState<CoverPattern>(start.pattern);
  const [image, setImage] = useState<string | undefined>(start.image);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [encoding, setEncoding] = useState(false);

  async function pickPhoto(camera: boolean) {
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        Alert.alert(
          'Camera needed',
          t(
            'Allow camera access in Settings or choose a photo.',
            'सेटिंग में कैमरे की अनुमति दें या फ़ोटो चुनें।',
            'सेटिंगमध्ये कॅमेऱ्याला परवानगी द्या किंवा फोटो निवडा.',
          ),
        );
        return;
      }
      const res = camera
        ? await Picker.launchCameraAsync({ mediaTypes: ['images'] })
        : await Picker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (res.canceled || !res.assets[0]?.uri) return;
      setCropSource(res.assets[0].uri);
    } catch (error) {
      Alert.alert(
        t('Could not open photo', 'फ़ोटो नहीं खुली', 'फोटो उघडला नाही'),
        error instanceof Error
          ? error.message
          : t('Please try again.', 'कृपया फिर कोशिश करें।', 'कृपया पुन्हा प्रयत्न करा.'),
      );
    }
  }

  async function handleCropped(croppedUri: string) {
    setCropSource(null);
    setEncoding(true);
    try {
      const dataUrl = await encodeCompactCover(croppedUri);
      setImage(dataUrl);
    } catch (error) {
      Alert.alert(
        t('Cover photo', 'कवर की फ़ोटो', 'मुखपृष्ठाचा फोटो'),
        error instanceof Error
          ? error.message
          : t('Could not prepare that image.', 'फ़ोटो तैयार नहीं हुई।', 'फोटो तयार झाला नाही.'),
      );
    } finally {
      setEncoding(false);
    }
  }

  if (!visible) return null;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Animated.View
        entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
        style={styles.backdrop}
      >
        <Pressable accessibilityLabel="Close cover editor" style={{ flex: 1 }} onPress={onClose} />
        <Animated.View
          entering={SlideInDown.duration(260)
            .springify()
            .damping(22)
            .stiffness(240)
            .reduceMotion(ReduceMotion.System)}
          style={styles.sheet}
        >
          {/* Sheet handle + header */}
          <View style={styles.handle} />
          <View style={ui.row}>
            <PageGuide page="cover" />
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.sheetTitle}>
                {editDetails
                  ? t('Edit journal', 'डायरी बदलें', 'दैनंदिनी बदला')
                  : t('Choose book cover', 'कवर चुनें', 'मुखपृष्ठ निवडा')}
              </Text>
              <Text style={ui.small}>
                {t(
                  'Personalize how this book looks on your shelf.',
                  'किताब को अपनी पसंद का रूप दें।',
                  'पुस्तकाला तुमच्या आवडीचे रूप द्या.',
                )}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X color={c.ink} size={22} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ gap: 16, paddingBottom: 10 }}
          >
            {/* Live Book Cover Preview */}
            <View style={styles.previewCard}>
              <BookCover
                title={title || initialTitle}
                author={author || initialAuthor}
                cover={{ color, pattern, image }}
                width={116}
                animate
              />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[ui.label, { fontSize: 16 }]}>
                  {t('Custom photo', 'अपनी फ़ोटो', 'तुमचा फोटो')}
                </Text>
                <Text style={[ui.small, { fontSize: 13, lineHeight: 18 }]}>
                  {t(
                    'Snap or pick your book’s real cover and crop it to fit.',
                    'कवर की फ़ोटो लें या चुनें और उसे काटें।',
                    'मुखपृष्ठाचा फोटो काढा किंवा निवडा आणि कापा.',
                  )}
                </Text>
                <View style={[ui.row, { gap: 8, flexWrap: 'wrap' }]}>
                  <TactilePress
                    accessibilityLabel="Take cover photo"
                    disabled={encoding}
                    onPress={() => void pickPhoto(true)}
                    style={styles.photoChip}
                  >
                    <Camera color={c.forest} size={16} />
                    <Text style={styles.photoChipText}>{t('Camera', 'कैमरा', 'कॅमेरा')}</Text>
                  </TactilePress>
                  <TactilePress
                    accessibilityLabel="Choose cover photo from gallery"
                    disabled={encoding}
                    onPress={() => void pickPhoto(false)}
                    style={styles.photoChip}
                  >
                    <ImagePlus color={c.forest} size={16} />
                    <Text style={styles.photoChipText}>{t('Gallery', 'गैलरी', 'गॅलरी')}</Text>
                  </TactilePress>
                  {image && (
                    <TactilePress
                      accessibilityLabel="Remove custom cover photo"
                      onPress={() => setImage(undefined)}
                      style={[styles.photoChip, { backgroundColor: '#F3DFDA' }]}
                    >
                      <Trash2 color="#903E32" size={16} />
                      <Text style={[styles.photoChipText, { color: '#903E32' }]}>
                        {t('Remove', 'हटाएँ', 'काढा')}
                      </Text>
                    </TactilePress>
                  )}
                </View>
                {encoding && (
                  <Text style={[ui.small, { color: c.forest }]}>
                    {t('Optimizing cover photo…', 'फ़ोटो तैयार हो रही है…', 'फोटो तयार होत आहे…')}
                  </Text>
                )}
              </View>
            </View>

            {editDetails && (
              <View style={{ gap: 10 }}>
                <View style={{ gap: 5 }}>
                  <Text style={ui.label}>{t('Book title', 'किताब का नाम', 'पुस्तकाचे नाव')}</Text>
                  <Field
                    value={title}
                    onChangeText={setTitle}
                    placeholder={t('Book title', 'किताब का नाम', 'पुस्तकाचे नाव')}
                    maxLength={300}
                  />
                </View>
                <View style={{ gap: 5 }}>
                  <Text style={ui.label}>
                    {t('Author', 'लेखक', 'लेखक')}{' '}
                    <Text style={ui.small}>{t('(optional)', '(वैकल्पिक)', '(ऐच्छिक)')}</Text>
                  </Text>
                  <Field
                    value={author}
                    onChangeText={setAuthor}
                    placeholder={t('Author’s name', 'लेखक का नाम', 'लेखकाचे नाव')}
                    maxLength={200}
                  />
                </View>
                <Text style={ui.label}>
                  {t('Group reflections by', 'विचारों को समूह में रखें', 'विचारांचे गट करा')}
                </Text>
                <View
                  style={[
                    ui.row,
                    { backgroundColor: c.mist, padding: 4, borderRadius: 16, gap: 4 },
                  ]}
                >
                  {(['date', 'chapter'] as const).map((value) => (
                    <TactilePress
                      key={value}
                      accessibilityState={{ selected: organization === value }}
                      onPress={() => setOrganization(value)}
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        minHeight: 46,
                        borderRadius: 12,
                        backgroundColor: organization === value ? c.paper : 'transparent',
                      }}
                    >
                      <Text style={ui.label}>
                        {value === 'date'
                          ? t('Date', 'तारीख', 'तारीख')
                          : t('Chapter', 'अध्याय', 'प्रकरण')}
                      </Text>
                    </TactilePress>
                  ))}
                </View>
              </View>
            )}

            {/* Color Palettes */}
            <View style={{ gap: 8 }}>
              <Text style={ui.label}>{t('Cover color', 'कवर का रंग', 'मुखपृष्ठाचा रंग')}</Text>
              <View style={styles.swatchGrid}>
                {coverColorIds.map((id) => {
                  const p = coverPalettes[id];
                  const active = color === id && !image;
                  return (
                    <TactilePress
                      key={id}
                      accessibilityRole="radio"
                      accessibilityLabel={`${labels[p.label] ?? p.label} cover color`}
                      accessibilityState={{ checked: active }}
                      onPress={() => {
                        setImage(undefined);
                        setColor(id);
                      }}
                      style={[
                        styles.swatchCard,
                        { backgroundColor: p.bg },
                        active && styles.swatchActive,
                      ]}
                    >
                      <View style={[styles.swatchDot, { backgroundColor: p.accent }]} />
                      <Text style={[styles.swatchLabel, { color: p.ink }]}>
                        {labels[p.label] ?? p.label}
                      </Text>
                      {active && (
                        <View style={[styles.checkBadge, { backgroundColor: p.ink }]}>
                          <Check size={11} color={p.bg} strokeWidth={3} />
                        </View>
                      )}
                    </TactilePress>
                  );
                })}
              </View>
            </View>

            {/* Pattern Styles */}
            <View style={{ gap: 8 }}>
              <Text style={ui.label}>{t('Cover style', 'कवर की शैली', 'मुखपृष्ठाची शैली')}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
              >
                {coverPatternIds.map((id) => {
                  const active = pattern === id && !image;
                  return (
                    <TactilePress
                      key={id}
                      accessibilityRole="radio"
                      accessibilityLabel={`${labels[coverPatternLabels[id]] ?? coverPatternLabels[id]} style`}
                      accessibilityState={{ checked: active }}
                      onPress={() => {
                        setImage(undefined);
                        setPattern(id);
                      }}
                      style={[styles.patternCard, active && styles.patternCardActive]}
                    >
                      <BookCover
                        title={title || initialTitle}
                        cover={{ color, pattern: id }}
                        width={52}
                        compact
                      />
                      <Text style={[styles.patternLabel, active && { color: c.forest }]}>
                        {labels[coverPatternLabels[id]] ?? coverPatternLabels[id]}
                      </Text>
                    </TactilePress>
                  );
                })}
              </ScrollView>
            </View>
          </ScrollView>

          <TactilePress
            accessibilityLabel={
              editDetails
                ? t('Save changes', 'बदलाव सहेजें', 'बदल जतन करा')
                : t('Save book cover', 'कवर सहेजें', 'मुखपृष्ठ जतन करा')
            }
            disabled={saving || encoding || (editDetails && !title.trim())}
            onPress={() =>
              onSave({
                organization,
                title: (editDetails ? title : initialTitle).trim(),
                author: (editDetails ? author : (initialAuthor ?? '')).trim() || undefined,
                cover: { color, pattern, ...(image ? { image } : {}) },
              })
            }
            style={[
              styles.saveBtn,
              (saving || encoding || (editDetails && !title.trim())) && { opacity: 0.5 },
            ]}
          >
            <Check color={c.paper} size={20} strokeWidth={2.5} />
            <Text style={styles.saveText}>
              {saving
                ? t('Saving…', 'सहेज रहे हैं…', 'जतन होत आहे…')
                : editDetails
                  ? t('Save changes', 'बदलाव सहेजें', 'बदल जतन करा')
                  : t('Apply cover', 'कवर लगाएँ', 'मुखपृष्ठ लावा')}
            </Text>
          </TactilePress>
        </Animated.View>
      </Animated.View>

      {cropSource && (
        <ImageCropper
          uri={cropSource}
          title={t('Frame book cover', 'कवर की सीमा चुनें', 'मुखपृष्ठाची चौकट निवडा')}
          subtitle={t(
            'Crop to match the cover shape.',
            'कवर के आकार के अनुसार काटें।',
            'मुखपृष्ठाच्या आकारानुसार कापा.',
          )}
          lockedRatio={COVER_RATIO}
          maxDimension={480}
          compress={0.82}
          applyLabel="Use as cover"
          onCancel={() => setCropSource(null)}
          onApply={(uri) => void handleCropped(uri)}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#132F2578',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    backgroundColor: c.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBCBB8',
    marginBottom: 4,
  },
  sheetTitle: { fontFamily: theme.fonts.heading, fontSize: 22, color: c.ink },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 14,
    borderRadius: 22,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  photoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 11,
    borderRadius: 12,
    backgroundColor: c.mist,
  },
  photoChipText: { fontFamily: theme.fonts.heading, fontSize: 13, color: c.forest },
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  swatchCard: {
    width: '23%',
    flexGrow: 1,
    minHeight: 54,
    borderRadius: 14,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 2,
    borderColor: '#00000012',
  },
  swatchActive: {
    borderColor: c.forest,
    elevation: 2,
  },
  swatchDot: { width: 16, height: 16, borderRadius: 8 },
  swatchLabel: { fontFamily: theme.fonts.heading, fontSize: 12 },
  checkBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patternCard: {
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 16,
    backgroundColor: c.paper,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  patternCardActive: {
    borderColor: c.forest,
    backgroundColor: c.mist,
  },
  patternLabel: { fontFamily: theme.fonts.heading, fontSize: 12, color: c.secondary },
  saveBtn: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: c.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  saveText: { fontFamily: theme.fonts.heading, fontSize: 17, color: c.paper },
});
