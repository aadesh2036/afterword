import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Check, Crop, Maximize2, RotateCw, Undo2, X } from 'lucide-react-native';
import { theme } from '../constants/theme';
import { TactilePress } from './Motion';

type Rect = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };
type Handle =
  | 'move'
  | 'tl'
  | 'tr'
  | 'bl'
  | 'br'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | null;

type Preset = { id: string; label: string; ratio?: number };

const PAGE_PRESETS: Preset[] = [
  { id: 'free', label: 'Free' },
  { id: 'page', label: 'Page 3:4', ratio: 3 / 4 },
  { id: 'strip', label: 'Lines 16:9', ratio: 16 / 9 },
  { id: 'square', label: 'Square', ratio: 1 },
];

const MIN_SIZE = 56;
const HANDLE_RADIUS = 30;

function fitContain(container: Size, image: Size): Rect {
  if (!container.width || !container.height || !image.width || !image.height) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  const scale = Math.min(container.width / image.width, container.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return {
    x: (container.width - width) / 2,
    y: (container.height - height) / 2,
    width,
    height,
  };
}

function initialCropForRatio(frame: Rect, ratio?: number): Rect {
  if (!frame.width || !frame.height) return { x: 0, y: 0, width: 0, height: 0 };
  if (!ratio) {
    // Gentle 4% inset so corner handles feel obviously draggable right away.
    const padX = Math.min(14, frame.width * 0.04);
    const padY = Math.min(14, frame.height * 0.04);
    return {
      x: frame.x + padX,
      y: frame.y + padY,
      width: Math.max(MIN_SIZE, frame.width - padX * 2),
      height: Math.max(MIN_SIZE, frame.height - padY * 2),
    };
  }
  let width = frame.width;
  let height = width / ratio;
  if (height > frame.height) {
    height = frame.height;
    width = height * ratio;
  }
  width *= 0.92;
  height *= 0.92;
  return {
    x: frame.x + (frame.width - width) / 2,
    y: frame.y + (frame.height - height) / 2,
    width,
    height,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function hitTest(px: number, py: number, rect: Rect, locked: boolean): Handle {
  const { x, y, width, height } = rect;
  const right = x + width;
  const bottom = y + height;

  const nearLeft = Math.abs(px - x) <= HANDLE_RADIUS;
  const nearRight = Math.abs(px - right) <= HANDLE_RADIUS;
  const nearTop = Math.abs(py - y) <= HANDLE_RADIUS;
  const nearBottom = Math.abs(py - bottom) <= HANDLE_RADIUS;

  if (nearLeft && nearTop) return 'tl';
  if (nearRight && nearTop) return 'tr';
  if (nearLeft && nearBottom) return 'bl';
  if (nearRight && nearBottom) return 'br';

  if (!locked) {
    const withinX = px >= x - HANDLE_RADIUS && px <= right + HANDLE_RADIUS;
    const withinY = py >= y - HANDLE_RADIUS && py <= bottom + HANDLE_RADIUS;
    if (nearTop && withinX) return 'top';
    if (nearBottom && withinX) return 'bottom';
    if (nearLeft && withinY) return 'left';
    if (nearRight && withinY) return 'right';
  }

  if (px >= x && px <= right && py >= y && py <= bottom) return 'move';
  return null;
}

export function ImageCropper({
  uri,
  title = 'Crop passage',
  subtitle = 'Drag corners to focus on the text you want to read.',
  lockedRatio,
  maxDimension = 2000,
  compress = 0.84,
  applyLabel = 'Use crop',
  skipLabel,
  onSkip,
  onCancel,
  onApply,
}: {
  uri: string;
  title?: string;
  subtitle?: string;
  lockedRatio?: number;
  maxDimension?: number;
  compress?: number;
  applyLabel?: string;
  skipLabel?: string;
  onSkip?: () => void;
  onCancel: () => void;
  onApply: (croppedUri: string, size: Size) => void;
}) {
  const [sourceUri, setSourceUri] = useState(uri);
  const [natural, setNatural] = useState<Size>({ width: 0, height: 0 });
  const [container, setContainer] = useState<Size>({ width: 0, height: 0 });
  const [preset, setPreset] = useState<string>(lockedRatio ? 'locked' : 'free');
  const [rect, setRect] = useState<Rect>({ x: 0, y: 0, width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState('');
  const [rotationCount, setRotationCount] = useState(0);

  const activeRatio = lockedRatio ?? PAGE_PRESETS.find((p) => p.id === preset)?.ratio;

  const frame = useMemo(() => fitContain(container, natural), [container, natural]);

  const dragRef = useRef<{
    handle: Handle;
    start: Rect;
    originPageX: number;
    originPageY: number;
  }>({
    handle: null,
    start: { x: 0, y: 0, width: 0, height: 0 },
    originPageX: 0,
    originPageY: 0,
  });

  useEffect(() => {
    let alive = true;
    Image.getSize(
      sourceUri,
      (width, height) => {
        if (!alive) return;
        const size = { width, height };
        setNatural(size);
        const fitted = fitContain(container, size);
        if (fitted.width > 0 && fitted.height > 0) {
          setRect(initialCropForRatio(fitted, activeRatio));
        }
      },
      () => {
        if (alive) Alert.alert('Image unavailable', 'Choose another photo and try again.');
      },
    );
    return () => {
      alive = false;
    };
    // Only refetch dimensions when sourceUri changes; layout/preset handlers update rect directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceUri]);

  const onStageLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      if (Math.abs(container.width - width) < 1 && Math.abs(container.height - height) < 1) return;
      const nextContainer = { width, height };
      setContainer(nextContainer);
      if (natural.width > 0 && natural.height > 0) {
        const fitted = fitContain(nextContainer, natural);
        setRect(initialCropForRatio(fitted, activeRatio));
      }
    },
    [activeRatio, container.height, container.width, natural],
  );

  function selectPreset(id: string) {
    setPreset(id);
    const ratio = lockedRatio ?? PAGE_PRESETS.find((p) => p.id === id)?.ratio;
    if (frame.width > 0 && frame.height > 0) {
      setRect(initialCropForRatio(frame, ratio));
    }
  }

  function handleGrant(event: GestureResponderEvent) {
    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
    const handle = hitTest(locationX, locationY, rect, !!activeRatio);
    dragRef.current = { handle, start: { ...rect }, originPageX: pageX, originPageY: pageY };
    if (handle) setDragging(true);
  }

  function handleMove(event: GestureResponderEvent) {
    const { handle, start, originPageX, originPageY } = dragRef.current;
    if (!handle || !frame.width || !frame.height) return;

    const dx = event.nativeEvent.pageX - originPageX;
    const dy = event.nativeEvent.pageY - originPageY;
    const minX = frame.x;
    const minY = frame.y;
    const maxX = frame.x + frame.width;
    const maxY = frame.y + frame.height;
    let x: number;
    let y: number;
    let width = start.width;
    let height = start.height;

    if (handle === 'move') {
      x = clamp(start.x + dx, minX, maxX - start.width);
      y = clamp(start.y + dy, minY, maxY - start.height);
    } else if (activeRatio) {
      const anchorX = handle.includes('l') ? start.x + start.width : start.x;
      const anchorY = handle.includes('t') ? start.y + start.height : start.y;
      const maxW = handle.includes('l') ? anchorX - minX : maxX - anchorX;
      const maxH = handle.includes('t') ? anchorY - minY : maxY - anchorY;
      const dxSign = handle.includes('l') ? -1 : 1;
      const dySign = handle.includes('t') ? -1 : 1;
      const targetW = start.width + dx * dxSign;
      const targetH = start.height + dy * dySign;
      const proposedW = Math.abs(dx) >= Math.abs(dy) ? targetW : targetH * activeRatio;
      const limitW = Math.min(maxW, maxH * activeRatio);
      const minW = Math.max(MIN_SIZE, MIN_SIZE * activeRatio);
      width = clamp(proposedW, Math.min(minW, limitW), limitW);
      height = width / activeRatio;
      x = handle.includes('l') ? anchorX - width : anchorX;
      y = handle.includes('t') ? anchorY - height : anchorY;
    } else {
      let left = start.x;
      let right = start.x + start.width;
      let top = start.y;
      let bottom = start.y + start.height;

      if (handle === 'tl' || handle === 'bl' || handle === 'left') {
        left = clamp(start.x + dx, minX, right - MIN_SIZE);
      }
      if (handle === 'tr' || handle === 'br' || handle === 'right') {
        right = clamp(start.x + start.width + dx, left + MIN_SIZE, maxX);
      }
      if (handle === 'tl' || handle === 'tr' || handle === 'top') {
        top = clamp(start.y + dy, minY, bottom - MIN_SIZE);
      }
      if (handle === 'bl' || handle === 'br' || handle === 'bottom') {
        bottom = clamp(start.y + start.height + dy, top + MIN_SIZE, maxY);
      }
      x = left;
      y = top;
      width = right - left;
      height = bottom - top;
    }

    setRect({ x, y, width, height });
  }

  function handleRelease() {
    dragRef.current.handle = null;
    setDragging(false);
  }

  async function rotate() {
    if (busy) return;
    setBusy('Rotating…');
    try {
      const ctx = ImageManipulator.manipulate(sourceUri);
      ctx.rotate(90);
      const rendered = await ctx.renderAsync();
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
      const nextSize = { width: rendered.width, height: rendered.height };
      rendered.release();
      ctx.release();
      setSourceUri(saved.uri);
      setNatural(nextSize);
      setRotationCount((count) => (count + 1) % 4);
    } catch {
      Alert.alert('Could not rotate', 'Try again or choose a different photo.');
    } finally {
      setBusy('');
    }
  }

  function resetFrame() {
    if (!frame.width || !frame.height) return;
    if (activeRatio) {
      setRect(initialCropForRatio(frame, activeRatio));
    } else {
      setRect({ ...frame });
    }
  }

  async function applyCrop() {
    if (busy || !natural.width || !frame.width) return;
    setBusy('Applying crop…');
    try {
      const scaleX = natural.width / frame.width;
      const scaleY = natural.height / frame.height;
      const originX = clamp(Math.round((rect.x - frame.x) * scaleX), 0, natural.width - 1);
      const originY = clamp(Math.round((rect.y - frame.y) * scaleY), 0, natural.height - 1);
      const cropW = clamp(Math.round(rect.width * scaleX), 1, natural.width - originX);
      const cropH = clamp(Math.round(rect.height * scaleY), 1, natural.height - originY);

      const ctx = ImageManipulator.manipulate(sourceUri);
      ctx.crop({ originX, originY, width: cropW, height: cropH });
      const longest = Math.max(cropW, cropH);
      if (longest > maxDimension) {
        ctx.resize(cropW >= cropH ? { width: maxDimension } : { height: maxDimension });
      }
      const rendered = await ctx.renderAsync();
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress });
      const outSize = { width: rendered.width, height: rendered.height };
      rendered.release();
      ctx.release();
      onApply(saved.uri, outSize);
    } catch (error) {
      Alert.alert(
        'Could not crop photo',
        error instanceof Error ? error.message : 'Try again or use the full page.',
      );
    } finally {
      setBusy('');
    }
  }

  const percentW = frame.width ? Math.round((rect.width / frame.width) * 100) : 100;
  const percentH = frame.height ? Math.round((rect.height / frame.height) * 100) : 100;
  const ready = frame.width > 0 && rect.width > 0;

  return (
    <Modal visible animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <SafeAreaView style={styles.root}>
        {/* Header */}
        <View style={styles.header}>
          <TactilePress
            accessibilityLabel="Cancel crop"
            onPress={onCancel}
            style={styles.iconBtn}
          >
            <X color="#F1EFE6" size={22} />
          </TactilePress>
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <View style={styles.percentPill}>
            <Crop color="#B3C7A4" size={13} />
            <Text style={styles.percentText}>
              {percentW}%×{percentH}%
            </Text>
          </View>
        </View>

        {/* Interactive crop stage */}
        <View
          style={styles.stage}
          onLayout={onStageLayout}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={handleGrant}
          onResponderMove={handleMove}
          onResponderRelease={handleRelease}
          onResponderTerminate={handleRelease}
        >
          {ready && (
            <>
              <Image
                source={{ uri: sourceUri }}
                resizeMode="stretch"
                style={{
                  position: 'absolute',
                  left: frame.x,
                  top: frame.y,
                  width: frame.width,
                  height: frame.height,
                }}
              />

              {/* 4-region translucent mask around active crop box */}
              <View
                pointerEvents="none"
                style={[
                  styles.mask,
                  {
                    left: frame.x,
                    top: frame.y,
                    width: frame.width,
                    height: Math.max(0, rect.y - frame.y),
                  },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.mask,
                  {
                    left: frame.x,
                    top: rect.y + rect.height,
                    width: frame.width,
                    height: Math.max(0, frame.y + frame.height - (rect.y + rect.height)),
                  },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.mask,
                  {
                    left: frame.x,
                    top: rect.y,
                    width: Math.max(0, rect.x - frame.x),
                    height: rect.height,
                  },
                ]}
              />
              <View
                pointerEvents="none"
                style={[
                  styles.mask,
                  {
                    left: rect.x + rect.width,
                    top: rect.y,
                    width: Math.max(0, frame.x + frame.width - (rect.x + rect.width)),
                    height: rect.height,
                  },
                ]}
              />

              {/* Active crop border + rule-of-thirds grid + corner brackets */}
              <View
                pointerEvents="none"
                style={[
                  styles.cropFrame,
                  {
                    left: rect.x,
                    top: rect.y,
                    width: rect.width,
                    height: rect.height,
                    borderColor: dragging ? '#F1EFE6' : '#DCE5D1CC',
                  },
                ]}
              >
                {/* Rule-of-thirds guide lines */}
                <View
                  style={[
                    styles.gridLineV,
                    { left: '33.33%', opacity: dragging ? 0.55 : 0.22 },
                  ]}
                />
                <View
                  style={[
                    styles.gridLineV,
                    { left: '66.66%', opacity: dragging ? 0.55 : 0.22 },
                  ]}
                />
                <View
                  style={[
                    styles.gridLineH,
                    { top: '33.33%', opacity: dragging ? 0.55 : 0.22 },
                  ]}
                />
                <View
                  style={[
                    styles.gridLineH,
                    { top: '66.66%', opacity: dragging ? 0.55 : 0.22 },
                  ]}
                />

                {/* Corner L-brackets */}
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />

                {/* Mid-edge bars for free cropping */}
                {!activeRatio && (
                  <>
                    <View style={[styles.edgeH, { top: -2, alignSelf: 'center' }]} />
                    <View style={[styles.edgeH, { bottom: -2, alignSelf: 'center' }]} />
                    <View style={[styles.edgeV, { left: -2, top: rect.height / 2 - 12 }]} />
                    <View style={[styles.edgeV, { right: -2, top: rect.height / 2 - 12 }]} />
                  </>
                )}
              </View>
            </>
          )}

          {(!ready || !!busy) && (
            <Animated.View
              entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
              style={styles.busyOverlay}
            >
              <ActivityIndicator color="#DCE5D1" size="large" />
              <Text style={styles.busyText}>{busy || 'Preparing photo…'}</Text>
            </Animated.View>
          )}
        </View>

        {/* Aspect ratio presets & quick transforms */}
        <View style={styles.toolbar}>
          {!lockedRatio && (
            <View style={styles.presetRow}>
              {PAGE_PRESETS.map((item) => {
                const selected = preset === item.id;
                return (
                  <TactilePress
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => selectPreset(item.id)}
                    style={[styles.presetChip, selected && styles.presetChipActive]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        selected && { color: '#132F25' },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TactilePress>
                );
              })}
            </View>
          )}

          <View style={styles.toolRow}>
            <TactilePress
              accessibilityLabel={`Rotate 90 degrees (${rotationCount * 90}°)`}
              onPress={() => void rotate()}
              disabled={!!busy}
              style={styles.toolButton}
            >
              <RotateCw color="#F1EFE6" size={20} />
              <Text style={styles.toolText}>Rotate</Text>
            </TactilePress>

            <TactilePress
              accessibilityLabel="Reset crop to full frame"
              onPress={resetFrame}
              disabled={!!busy}
              style={styles.toolButton}
            >
              {activeRatio ? (
                <Undo2 color="#F1EFE6" size={20} />
              ) : (
                <Maximize2 color="#F1EFE6" size={20} />
              )}
              <Text style={styles.toolText}>{activeRatio ? 'Reset' : 'Full'}</Text>
            </TactilePress>

            {onSkip && skipLabel && (
              <TactilePress
                accessibilityLabel={skipLabel}
                onPress={onSkip}
                disabled={!!busy}
                style={styles.toolButton}
              >
                <Text style={styles.toolText}>{skipLabel}</Text>
              </TactilePress>
            )}
          </View>

          <TactilePress
            accessibilityLabel={applyLabel}
            onPress={() => void applyCrop()}
            disabled={!!busy || !ready}
            style={[styles.applyButton, (!!busy || !ready) && { opacity: 0.5 }]}
          >
            <Check color="#132F25" size={21} strokeWidth={2.5} />
            <Text style={styles.applyText}>{applyLabel}</Text>
          </TactilePress>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#101D18' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#FFFFFF18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: theme.fonts.heading, fontSize: 18, color: '#F1EFE6' },
  subtitle: { fontFamily: theme.fonts.body, fontSize: 12, color: '#B3C7A4' },
  percentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#FFFFFF14',
  },
  percentText: { fontFamily: theme.fonts.heading, fontSize: 11, color: '#DCE5D1' },
  stage: {
    flex: 1,
    marginHorizontal: 14,
    marginVertical: 6,
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: '#0A1310',
  },
  mask: { position: 'absolute', backgroundColor: '#07110DB5' },
  cropFrame: { position: 'absolute', borderWidth: 1.5 },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: '#F1EFE6',
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#F1EFE6',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#FCF5E5',
  },
  cornerTL: { top: -3, left: -3, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 6 },
  cornerTR: { top: -3, right: -3, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 6 },
  cornerBL: {
    bottom: -3,
    left: -3,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: -3,
    right: -3,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 6,
  },
  edgeH: {
    position: 'absolute',
    width: 24,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FCF5E5',
  },
  edgeV: {
    position: 'absolute',
    width: 4,
    height: 24,
    borderRadius: 2,
    backgroundColor: '#FCF5E5',
  },
  busyOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#0A1310CC',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  busyText: { fontFamily: theme.fonts.heading, fontSize: 15, color: '#F1EFE6' },
  toolbar: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 10,
    backgroundColor: '#162821',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  presetRow: { flexDirection: 'row', gap: 7 },
  presetChip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF14',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  presetChipActive: { backgroundColor: '#DCE5D1' },
  presetText: { fontFamily: theme.fonts.heading, fontSize: 12, color: '#F1EFE6' },
  toolRow: { flexDirection: 'row', gap: 8 },
  toolButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF14',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  toolText: { fontFamily: theme.fonts.heading, fontSize: 14, color: '#F1EFE6' },
  applyButton: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: '#B3C7A4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  applyText: { fontFamily: theme.fonts.heading, fontSize: 17, color: '#132F25' },
});
