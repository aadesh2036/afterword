import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { pipLabels, usePip } from '../assets/usePip';
import { useSafeMotion } from './Motion';

export function Pip({ locale, size }: { locale: keyof typeof pipLabels; size?: number }) {
  const { svg, looking, greet, message } = usePip(locale);
  const motion = useSafeMotion();
  const breath = useSharedValue(0);
  const hop = useSharedValue(0);
  useEffect(() => {
    breath.value = motion
      ? withRepeat(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }), -1, true)
      : 0;
  }, [motion, breath]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: -1.2 * breath.value - 7 * hop.value },
      { rotate: 2 * breath.value - 8 * hop.value + 'deg' },
      { scaleY: 1 + 0.03 * breath.value },
    ],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={message + ' ' + pipLabels[locale]}
      style={{
        alignSelf: size ? 'center' : 'flex-end',
        flexDirection: size ? 'column' : 'row',
        alignItems: 'center',
        gap: 7,
        maxWidth: '100%',
      }}
      onPress={() => {
        if (looking) return;
        greet();
        if (motion)
          hop.value = withSequence(
            withTiming(1, { duration: 185 }),
            withTiming(0, { duration: 180 }),
            withTiming(0.32, { duration: 110 }),
            withTiming(0, { duration: 140 }),
          );
      }}
    >
      <View
        style={{
          flexShrink: 1,
          backgroundColor: '#fffef6',
          borderRadius: 18,
          paddingVertical: 8,
          paddingHorizontal: 14,
          borderWidth: 1,
          borderColor: '#e4d6b9',
        }}
      >
        <View
          style={{
            position: 'absolute',
            width: 10,
            height: 10,
            backgroundColor: '#fffef6',
            transform: [{ rotate: '45deg' }],
            ...(size ? { bottom: -4, alignSelf: 'center' } : { right: -4, top: '40%' }),
          }}
        />
        <Text
          accessibilityLiveRegion="polite"
          style={{
            fontSize: 14,
            lineHeight: 20,
            fontWeight: '600',
            color: '#214c3b',
            textAlign: 'center',
          }}
        >
          {message}
        </Text>
      </View>
      <Animated.View pointerEvents="none" style={style}>
        <SvgXml xml={svg} width={size ?? 72} height={size ?? 72} />
      </Animated.View>
    </Pressable>
  );
}
