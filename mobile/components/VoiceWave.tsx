import { useEffect, useRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { AudioPlayer } from 'expo-audio';
import { useSafeMotion } from './Motion';

const BAR_COUNT = 25;

type Props = {
  player: AudioPlayer;
  inputRef: RefObject<((pcm: Int16Array) => void) | null>;
  speaking: boolean;
  listening: boolean;
  muted?: boolean;
  thinking?: boolean;
  volume?: number;
  onLevel?: (level: number) => void;
};

function WaveBar({
  value,
  color,
}: {
  value: SharedValue<number>;
  color: string;
}) {
  const animated = useAnimatedStyle(() => ({
    transform: [{ scaleY: value.value }],
  }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, animated]} />;
}

export function VoiceWave({
  player,
  inputRef,
  speaking,
  listening,
  muted = false,
  thinking = false,
  volume = 1,
  onLevel,
}: Props) {
  const motion = useSafeMotion();
  // Create a fixed pool of Reanimated shared values for 25 smooth bars.
  const b0 = useSharedValue(0.14);
  const b1 = useSharedValue(0.14);
  const b2 = useSharedValue(0.14);
  const b3 = useSharedValue(0.14);
  const b4 = useSharedValue(0.14);
  const b5 = useSharedValue(0.14);
  const b6 = useSharedValue(0.14);
  const b7 = useSharedValue(0.14);
  const b8 = useSharedValue(0.14);
  const b9 = useSharedValue(0.14);
  const b10 = useSharedValue(0.14);
  const b11 = useSharedValue(0.14);
  const b12 = useSharedValue(0.14);
  const b13 = useSharedValue(0.14);
  const b14 = useSharedValue(0.14);
  const b15 = useSharedValue(0.14);
  const b16 = useSharedValue(0.14);
  const b17 = useSharedValue(0.14);
  const b18 = useSharedValue(0.14);
  const b19 = useSharedValue(0.14);
  const b20 = useSharedValue(0.14);
  const b21 = useSharedValue(0.14);
  const b22 = useSharedValue(0.14);
  const b23 = useSharedValue(0.14);
  const b24 = useSharedValue(0.14);

  const bars = [
    b0, b1, b2, b3, b4, b5, b6, b7, b8, b9, b10, b11, b12,
    b13, b14, b15, b16, b17, b18, b19, b20, b21, b22, b23, b24,
  ];
  const barsRef = useRef<SharedValue<number>[]>(bars);
  const smoothed = useRef<number[]>(Array(BAR_COUNT).fill(0.14));
  const onLevelRef = useRef(onLevel);
  useEffect(() => {
    onLevelRef.current = onLevel;
  }, [onLevel]);

  useEffect(() => {
    const activeBars = barsRef.current;
    let lastDraw = 0;

    function resetFlat(level = 0.14) {
      activeBars.forEach((bar, i) => {
        smoothed.current[i] = level;
        bar.set(
          motion ? withTiming(level, { duration: 180, easing: Easing.out(Easing.quad) }) : level,
        );
      });
      onLevelRef.current?.(0);
    }

    function drawSamples(samples: ArrayLike<number>, scale: number, gain = 1) {
      const now = Date.now();
      if (now - lastDraw < 55 || !samples.length) return;
      lastDraw = now;
      const chunk = Math.max(1, Math.floor(samples.length / BAR_COUNT));
      let totalAmp = 0;

      for (let idx = 0; idx < BAR_COUNT; idx++) {
        let sum = 0;
        const start = idx * chunk;
        const end = Math.min(start + chunk, samples.length);
        for (let i = start; i < end; i++) {
          const v = samples[i] / scale;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / Math.max(1, end - start));
        totalAmp += rms;
        const norm = Math.min(1, (Math.log1p(rms * 85) / 2.8) * gain);
        const envelope = 0.36 + 0.64 * Math.sin((Math.PI * idx) / (BAR_COUNT - 1));
        const target = 0.14 + 0.86 * envelope * norm;
        const prev = smoothed.current[idx];
        const next = target > prev ? prev * 0.25 + target * 0.75 : prev * 0.62 + target * 0.38;
        smoothed.current[idx] = next;
        activeBars[idx].set(withTiming(next, { duration: 68, easing: Easing.out(Easing.quad) }));
      }

      onLevelRef.current?.(Math.min(1, (totalAmp / BAR_COUNT) * 7.5));
    }

    if (!motion || (muted && speaking)) {
      resetFlat(muted && speaking ? 0.1 : 0.18);
      return () => {
        inputRef.current = null;
      };
    }

    if (listening) {
      inputRef.current = (pcm) => drawSamples(pcm, 32768, 1.05);
      return () => {
        inputRef.current = null;
      };
    }

    if (speaking && player.isAudioSamplingSupported) {
      const sub = player.addListener('audioSampleUpdate', (sample) => {
        if (sample.channels[0]) drawSamples(sample.channels[0].frames, 1, Math.max(0.2, volume));
      });
      player.setAudioSamplingEnabled(true);
      return () => {
        sub.remove();
        player.setAudioSamplingEnabled(false);
        inputRef.current = null;
      };
    }

    if (speaking || thinking) {
      let tick = 0;
      const interval = setInterval(() => {
        tick += 0.36;
        for (let idx = 0; idx < BAR_COUNT; idx++) {
          const envelope = 0.38 + 0.62 * Math.sin((Math.PI * idx) / (BAR_COUNT - 1));
          const wave = speaking
            ? (0.35 +
                0.32 * Math.sin(tick * 1.9 + idx * 0.52) +
                0.22 * Math.cos(tick * 1.2 - idx * 0.31)) *
              Math.max(0.25, volume)
            : 0.16 + 0.12 * Math.sin(tick * 0.9 + idx * 0.35);
          const height = Math.max(0.14, Math.min(0.95, 0.14 + wave * envelope));
          activeBars[idx].set(
            withTiming(height, {
              duration: speaking ? 95 : 220,
              easing: Easing.inOut(Easing.sin),
            }),
          );
        }
        onLevelRef.current?.(0);
      }, speaking ? 95 : 190);
      return () => clearInterval(interval);
    }

    resetFlat(0.14);
    return () => {
      inputRef.current = null;
    };
  }, [inputRef, listening, motion, muted, player, speaking, thinking, volume]);

  const barColor =
    muted && speaking
      ? '#9A9D90'
      : speaking
        ? '#B05638'
        : listening
          ? '#193C2F'
          : '#78936C';

  const trackBg =
    speaking && !muted
      ? '#F4E5DC'
      : listening
        ? '#DCE5D1'
        : '#E6E2D5';

  return (
    <View
      accessible={false}
      style={[styles.container, { backgroundColor: trackBg }]}
    >
      {bars.map((shared, i) => (
        <WaveBar key={i} value={shared} color={barColor} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 52,
    borderRadius: 18,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bar: {
    height: 36,
    width: 4.5,
    borderRadius: 3,
  },
});
