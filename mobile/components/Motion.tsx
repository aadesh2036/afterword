import { useEffect, type ReactNode } from 'react';
import {
  Modal,
  type ModalProps,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOut,
  ReduceMotion,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export function MotionModal({ animationType, ...props }: ModalProps) {
  const reduced = useReducedMotion();
  return <Modal {...props} animationType={reduced ? 'none' : animationType} />;
}

export const SPRING_TACTILE = { damping: 18, stiffness: 320, mass: 0.7 };
export const SPRING_SOFT = { damping: 22, stiffness: 200, mass: 0.9 };
export const SPRING_SNAP = { damping: 20, stiffness: 380, mass: 0.6 };

export function useSafeMotion() {
  return !useReducedMotion();
}

/**
 * Purpose-built pressable with physical spring depression instead of flat opacity fades.
 */
export function TactilePress({
  children,
  onPress,
  disabled,
  style,
  scaleTo = 0.97,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityState,
  accessibilityHint,
  hitSlop,
}: {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  accessibilityHint?: string;
  hitSlop?: number;
}) {
  const motion = useSafeMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: motion && !disabled ? scale.value : 1 }],
  }));

  // Let the outer touch target occupy its share of a row of controls.
  const flex = StyleSheet.flatten(style)?.flex;
  return (
    <Pressable
      style={flex !== undefined ? { flex } : undefined}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState ?? { disabled: !!disabled }}
      accessibilityHint={accessibilityHint}
      hitSlop={hitSlop}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        if (motion) scale.set(withTiming(scaleTo, { duration: 85 }));
      }}
      onPressOut={() => {
        scale.set(motion ? withSpring(1, SPRING_TACTILE) : 1);
      }}
    >
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </Pressable>
  );
}

/**
 * Physical book hinge settle & subtle selection pop whenever cover appearance changes.
 */
export function BookCoverMotion({
  children,
  triggerKey,
  style,
}: {
  children: ReactNode;
  triggerKey?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const motion = useSafeMotion();
  const tilt = useSharedValue(motion ? 1 : 0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!motion) {
      tilt.value = 0;
      pop.value = 1;
      return;
    }
    tilt.value = 0.7;
    tilt.value = withSpring(0, SPRING_SOFT);
    pop.value = withSequence(
      withTiming(1.045, { duration: 110, easing: Easing.out(Easing.quad) }),
      withSpring(1, SPRING_TACTILE),
    );
  }, [motion, pop, tilt, triggerKey]);

  const animated = useAnimatedStyle(() => ({
    transform: [
      { perspective: 700 },
      { rotateY: `${interpolate(tilt.value, [0, 1], [0, -14])}deg` },
      { scale: pop.value },
    ],
  }));

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/**
 * Index-card 3D flip used in Recall to make remembering feel like turning a physical card.
 */
export function RecallFlipCard({
  revealed,
  front,
  back,
  style,
}: {
  revealed: boolean;
  front: ReactNode;
  back: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const motion = useSafeMotion();
  const progress = useSharedValue(revealed ? 1 : 0);

  useEffect(() => {
    if (!motion) {
      progress.value = revealed ? 1 : 0;
      return;
    }
    progress.value = withSpring(revealed ? 1 : 0, {
      damping: 24,
      stiffness: 210,
      mass: 0.8,
      overshootClamping: true,
    });
  }, [motion, progress, revealed]);

  const frontStyle = useAnimatedStyle(() => {
    const deg = interpolate(progress.value, [0, 1], [0, 180]);
    return {
      opacity: progress.value < 0.5 ? 1 : 0,
      transform: [{ perspective: 1100 }, { rotateY: `${deg}deg` }],
      backfaceVisibility: 'hidden',
    };
  });

  const backStyle = useAnimatedStyle(() => {
    const deg = interpolate(progress.value, [0, 1], [-180, 0]);
    return {
      opacity: progress.value >= 0.5 ? 1 : 0,
      transform: [{ perspective: 1100 }, { rotateY: `${deg}deg` }],
      backfaceVisibility: 'hidden',
    };
  });

  return (
    <View style={style}>
      <Animated.View
        pointerEvents={revealed ? 'none' : 'auto'}
        accessibilityElementsHidden={revealed}
        importantForAccessibility={revealed ? 'no-hide-descendants' : 'auto'}
        style={[
          frontStyle,
          revealed ? { position: 'absolute', left: 0, right: 0, top: 0 } : undefined,
        ]}
      >
        {front}
      </Animated.View>
      <Animated.View
        pointerEvents={revealed ? 'auto' : 'none'}
        accessibilityElementsHidden={!revealed}
        importantForAccessibility={!revealed ? 'no-hide-descendants' : 'auto'}
        style={[
          backStyle,
          !revealed ? { position: 'absolute', left: 0, right: 0, top: 0 } : undefined,
        ]}
      >
        {back}
      </Animated.View>
    </View>
  );
}

/**
 * Smoothly growing bar fill for step indicators, recall progress, and character meters.
 */
export function AnimatedMeter({
  progress,
  color,
  trackColor,
  height = 5,
  radius = 4,
}: {
  progress: number;
  color: string;
  trackColor: string;
  height?: number;
  radius?: number;
}) {
  const motion = useSafeMotion();
  const value = useSharedValue(motion ? 0 : Math.max(0, Math.min(1, progress)));

  useEffect(() => {
    const clamped = Math.max(0, Math.min(1, progress));
    value.value = motion
      ? withTiming(clamped, { duration: 360, easing: Easing.out(Easing.cubic) })
      : clamped;
  }, [motion, progress, value]);

  const fill = useAnimatedStyle(() => ({
    width: `${value.value * 100}%`,
    height,
    borderRadius: radius,
    backgroundColor: color,
  }));

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height, borderRadius: radius, backgroundColor: trackColor, overflow: 'hidden' }}
    >
      <Animated.View style={fill} />
    </View>
  );
}

/**
 * Library shelf item entering like a book sliding neatly into place.
 */
export function ShelfSlide({
  children,
  index,
  style,
}: {
  children: ReactNode;
  index: number;
  style?: StyleProp<ViewStyle>;
}) {
  const capped = Math.min(index, 6);
  return (
    <Animated.View
      entering={FadeInRight.duration(260)
        .delay(capped * 30)
        .withInitialValues({ transform: [{ translateX: 14 }] })
        .easing(Easing.out(Easing.cubic))
        .reduceMotion(ReduceMotion.System)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Staggered section reveal for dashboards, forms, and detail views.
 */
export function SectionRise({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View
      entering={FadeInDown.duration(255)
        .delay(Math.min(delay, 150))
        .withInitialValues({ transform: [{ translateY: 10 }] })
        .easing(Easing.out(Easing.cubic))
        .reduceMotion(ReduceMotion.System)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Subtle three-dot companion thinking indicator used while awaiting streamed text.
 */
export function TypingDots({ color }: { color: string }) {
  const motion = useSafeMotion();
  const d0 = useSharedValue(0.35);
  const d1 = useSharedValue(0.35);
  const d2 = useSharedValue(0.35);

  useEffect(() => {
    if (!motion) {
      d0.value = 0.8;
      d1.value = 0.8;
      d2.value = 0.8;
      return;
    }
    const pulse = (delayMs: number) =>
      withDelay(
        delayMs,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 360, easing: Easing.inOut(Easing.ease) }),
            withTiming(0.28, { duration: 360, easing: Easing.inOut(Easing.ease) }),
          ),
          -1,
          false,
        ),
      );
    d0.value = pulse(0);
    d1.value = pulse(160);
    d2.value = pulse(320);
  }, [d0, d1, d2, motion]);

  const s0 = useAnimatedStyle(() => ({
    opacity: d0.value,
    transform: [{ translateY: interpolate(d0.value, [0.28, 1], [0, -3]) }],
  }));
  const s1 = useAnimatedStyle(() => ({
    opacity: d1.value,
    transform: [{ translateY: interpolate(d1.value, [0.28, 1], [0, -3]) }],
  }));
  const s2 = useAnimatedStyle(() => ({
    opacity: d2.value,
    transform: [{ translateY: interpolate(d2.value, [0.28, 1], [0, -3]) }],
  }));

  const dotStyle: ViewStyle = {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: color,
  };

  return (
    <View
      accessibilityLabel="Companion is thinking"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6 }}
    >
      <Animated.View style={[dotStyle, s0]} />
      <Animated.View style={[dotStyle, s1]} />
      <Animated.View style={[dotStyle, s2]} />
    </View>
  );
}

/**
 * Radiating concentric pulse ring around an active microphone button or live status orb.
 */
export function PulseRings({
  active,
  color,
  size = 84,
}: {
  active: boolean;
  color: string;
  size?: number;
}) {
  const motion = useSafeMotion();
  const r1 = useSharedValue(0);
  const r2 = useSharedValue(0);

  useEffect(() => {
    if (!active || !motion) {
      r1.value = 0;
      r2.value = 0;
      return;
    }
    const wave = (delayMs: number) =>
      withDelay(
        delayMs,
        withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }), -1, false),
      );
    r1.value = wave(0);
    r2.value = wave(750);
  }, [active, motion, r1, r2]);

  const s1 = useAnimatedStyle(() => ({
    opacity: active ? interpolate(r1.value, [0, 0.2, 1], [0, 0.36, 0]) : 0,
    transform: [{ scale: interpolate(r1.value, [0, 1], [0.95, 1.52]) }],
  }));
  const s2 = useAnimatedStyle(() => ({
    opacity: active ? interpolate(r2.value, [0, 0.2, 1], [0, 0.28, 0]) : 0,
    transform: [{ scale: interpolate(r2.value, [0, 1], [0.95, 1.52]) }],
  }));

  const ring: ViewStyle = {
    position: 'absolute',
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: color,
    backgroundColor: color + '22',
  };

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View style={[ring, s1]} />
      <Animated.View style={[ring, s2]} />
    </View>
  );
}

/**
 * Lightweight animated feedback toast that slides in cleanly and fades out without blocking taps.
 */
export function ToastBanner({
  message,
  color,
  textColor,
  icon,
}: {
  message: string;
  color: string;
  textColor: string;
  icon?: ReactNode;
}) {
  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(180).reduceMotion(ReduceMotion.System)}
      style={{
        position: 'absolute',
        top: 48,
        maxWidth: '92%',
        alignSelf: 'center',
        zIndex: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: color,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 999,
        elevation: 6,
        shadowColor: '#132F25',
        shadowOpacity: 0.18,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
      }}
    >
      {icon}
      <Animated.Text
        style={{
          flexShrink: 1,
          color: textColor,
          fontFamily: 'NunitoBold',
          fontSize: 14,
        }}
      >
        {message}
      </Animated.Text>
    </Animated.View>
  );
}

/**
 * Crossfading quote wrapper for Welcome screen.
 */
export function QuoteReveal({ quoteKey, children }: { quoteKey: number; children: ReactNode }) {
  return (
    <Animated.View
      key={quoteKey}
      entering={FadeInDown.duration(280).reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  );
}
