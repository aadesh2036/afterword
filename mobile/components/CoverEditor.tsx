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
  initialTitle,
  initialAuthor,
  initialCover,
  editDetails = false,
  saving = false,
  onClose,
  onSave,
}: {
  visible: boolean;
  initialTitle: string;
  initialAuthor?: string;
  initialCover?: BookCoverData;
  editDetails?: boolean;
  saving?: boolean;
  onClose: () => void;
  onSave: (result: { title: string; author?: string; cover: BookCoverData }) => void;
}) {
  const start = resolveCover(initialCover);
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
        Alert.alert('Camera needed', 'Allow camera access in Settings or choose a photo.');
        return;
      }
      const res = camera
        ? await Picker.launchCameraAsync({ mediaTypes: ['images'] })
        : await Picker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (res.canceled || !res.assets[0]?.uri) return;
      setCropSource(res.assets[0].uri);
    } catch (error) {
      Alert.alert(
        'Could not open photo',
        error instanceof Error ? error.message : 'Please try again.',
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
        'Cover photo',
        error instanceof Error ? error.message : 'Could not prepare that image.',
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
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.sheetTitle}>
                {editDetails ? 'Edit book & cover' : 'Choose book cover'}
              </Text>
              <Text style={ui.small}>Personalize how this book looks on your shelf.</Text>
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
                <Text style={[ui.label, { fontSize: 16 }]}>Custom photo</Text>
                <Text style={[ui.small, { fontSize: 13, lineHeight: 18 }]}>
                  Snap or pick your book’s real cover and crop it to fit.
                </Text>
                <View style={[ui.row, { gap: 8, flexWrap: 'wrap' }]}>
                  <TactilePress
                    accessibilityLabel="Take cover photo"
                    disabled={encoding}
                    onPress={() => void pickPhoto(true)}
                    style={styles.photoChip}
                  >
                    <Camera color={c.forest} size={16} />
                    <Text style={styles.photoChipText}>Camera</Text>
                  </TactilePress>
                  <TactilePress
                    accessibilityLabel="Choose cover photo from gallery"
                    disabled={encoding}
                    onPress={() => void pickPhoto(false)}
                    style={styles.photoChip}
                  >
                    <ImagePlus color={c.forest} size={16} />
                    <Text style={styles.photoChipText}>Gallery</Text>
                  </TactilePress>
                  {image && (
                    <TactilePress
                      accessibilityLabel="Remove custom cover photo"
                      onPress={() => setImage(undefined)}
                      style={[styles.photoChip, { backgroundColor: '#F3DFDA' }]}
                    >
                      <Trash2 color="#903E32" size={16} />
                      <Text style={[styles.photoChipText, { color: '#903E32' }]}>Remove</Text>
                    </TactilePress>
                  )}
                </View>
                {encoding && (
                  <Text style={[ui.small, { color: c.forest }]}>Optimizing cover photo…</Text>
                )}
              </View>
            </View>

            {editDetails && (
              <View style={{ gap: 10 }}>
                <View style={{ gap: 5 }}>
                  <Text style={ui.label}>Book title</Text>
                  <Field
                    value={title}
                    onChangeText={setTitle}
                    placeholder="Book title"
                    maxLength={300}
                  />
                </View>
                <View style={{ gap: 5 }}>
                  <Text style={ui.label}>
                    Author <Text style={ui.small}>(optional)</Text>
                  </Text>
                  <Field
                    value={author}
                    onChangeText={setAuthor}
                    placeholder="Author’s name"
                    maxLength={200}
                  />
                </View>
              </View>
            )}

            {/* Color Palettes */}
            <View style={{ gap: 8 }}>
              <Text style={ui.label}>Cover color</Text>
              <View style={styles.swatchGrid}>
                {coverColorIds.map((id) => {
                  const p = coverPalettes[id];
                  const active = color === id && !image;
                  return (
                    <TactilePress
                      key={id}
                      accessibilityRole="radio"
                      accessibilityLabel={`${p.label} cover color`}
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
                      <Text style={[styles.swatchLabel, { color: p.ink }]}>{p.label}</Text>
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
              <Text style={ui.label}>Cover style</Text>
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
                      accessibilityLabel={`${coverPatternLabels[id]} style`}
                      accessibilityState={{ checked: active }}
                      onPress={() => {
                        setImage(undefined);
                        setPattern(id);
                      }}
                      style={[
                        styles.patternCard,
                        active && styles.patternCardActive,
                      ]}
                    >
                      <BookCover
                        title={title || initialTitle}
                        cover={{ color, pattern: id }}
                        width={52}
                        compact
                      />
                      <Text style={[styles.patternLabel, active && { color: c.forest }]}>
                        {coverPatternLabels[id]}
                      </Text>
                    </TactilePress>
                  );
                })}
              </ScrollView>
            </View>
          </ScrollView>

          <TactilePress
            accessibilityLabel="Save book cover"
            disabled={saving || encoding || (editDetails && !title.trim())}
            onPress={() =>
              onSave({
                title: (editDetails ? title : initialTitle).trim(),
                author: (editDetails ? author : initialAuthor ?? '').trim() || undefined,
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
              {saving ? 'Saving…' : editDetails ? 'Save changes' : 'Apply cover'}
            </Text>
          </TactilePress>
        </Animated.View>
      </Animated.View>

      {cropSource && (
        <ImageCropper
          uri={cropSource}
          title="Frame book cover"
          subtitle="Crop to match the cover shape."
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
