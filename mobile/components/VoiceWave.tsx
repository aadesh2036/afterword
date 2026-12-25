import { useEffect, useState, type RefObject } from 'react';
import { Animated, View } from 'react-native';
import type { AudioPlayer } from 'expo-audio';
import { palette as c, useMotionEnabled } from './JournalUI';

type Props = {
  player: AudioPlayer;
  inputRef: RefObject<((pcm: Int16Array) => void) | null>;
  speaking: boolean;
  listening: boolean;
};

export function VoiceWave({ player, inputRef, speaking, listening }: Props) {
  const motion = useMotionEnabled();
  const [bars] = useState(() => Array.from({ length: 31 }, () => new Animated.Value(0.12)));
  useEffect(() => {
    let last = 0;
    function draw(samples: ArrayLike<number>, scale: number) {
      const now = Date.now();
      if (now - last < 60 || !samples.length) return;
      last = now;
      const size = Math.max(1, Math.floor(samples.length / bars.length));
      bars.forEach((bar, index) => {
        let power = 0;
        const start = index * size;
        for (let i = start; i < Math.min(start + size, samples.length); i++)
          power += (samples[i] / scale) ** 2;
        const amplitude = Math.sqrt(power / size);
        const envelope = 0.45 + 0.55 * Math.sin((Math.PI * index) / (bars.length - 1));
        const height = 0.12 + 0.88 * envelope * Math.min(1, Math.log1p(amplitude * 80) / 3);
        Animated.timing(bar, { toValue: height, duration: 90, useNativeDriver: true }).start();
      });
    }
    bars.forEach((bar) => bar.setValue(0.12));
    if (!motion) return;
    if (listening) inputRef.current = (pcm) => draw(pcm, 32768);
    if (speaking && player.isAudioSamplingSupported) {
      const sub = player.addListener('audioSampleUpdate', (sample) => {
        if (sample.channels[0]) draw(sample.channels[0].frames, 1);
      });
      player.setAudioSamplingEnabled(true);
      return () => {
        sub.remove();
        player.setAudioSamplingEnabled(false);
      };
    }
    return () => {
      inputRef.current = null;
    };
  }, [bars, inputRef, listening, motion, player, speaking]);
  return (
    <View
      accessible={false}
      style={{
        height: 36,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-evenly',
      }}
    >
      {bars.map((value, i) => (
        <Animated.View
          key={i}
          style={{
            height: 36,
            width: 5,
            borderRadius: 3,
            backgroundColor: speaking ? '#A95536' : listening ? c.forest : c.sage,
            transform: [{ scaleY: value }],
          }}
        />
      ))}
    </View>
  );
}
