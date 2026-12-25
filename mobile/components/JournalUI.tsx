import { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  type TextInputProps,
  TouchableOpacity,
  View,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  useWindowDimensions,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../constants/theme';
import type { Book } from '../services/journal';

export const palette = {
  ...theme.colors,
  ink: '#132F25',
  forest: '#193C2F',
  sage: '#B3C7A4',
  cream: '#EAE3D2',
  paper: '#FFFCF4',
  mist: '#DCE5D1',
  line: '#DDDCCE',
  muted: '#727D6C',
  amber: '#BD8B4B',
};
const c = palette;
export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: theme.fonts.heading, fontSize: 28, color: c.ink, lineHeight: 35 },
  label: { fontFamily: theme.fonts.heading, fontSize: 17, color: c.ink },
  body: { fontFamily: theme.fonts.body, fontSize: 17, lineHeight: 24, color: c.ink },
  small: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 21, color: c.secondary },
  panel: { padding: 18, borderRadius: 23, backgroundColor: c.paper, gap: 12 },
  button: {
    minHeight: 54,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 15,
    backgroundColor: c.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  input: {
    backgroundColor: c.paper,
    borderRadius: 15,
    paddingHorizontal: 16,
    paddingVertical: 13,
    color: c.ink,
    fontFamily: theme.fonts.body,
    fontSize: 17,
    minHeight: 54,
    borderWidth: 1,
    borderColor: c.line,
  },
});

export function useMotionEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (reduced) => {
        if (active) setEnabled(!reduced);
      },
      () => {},
    );
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (reduced) =>
      setEnabled(!reduced),
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

export function FadeIn({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const motion = useMotionEnabled();
  const [progress] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!motion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 300,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [motion, delay, progress]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }),
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function Page({
  children,
  footer,
  header,
}: {
  children: ReactNode;
  footer?: ReactNode;
  header?: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const inset = width < 360 ? 16 : 20;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {header}
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: inset,
            paddingTop: 16,
            paddingBottom: width < 360 ? 16 : 24,
          }}
        >
          <FadeIn
            style={{
              flexGrow: 1,
              gap: width < 360 ? 12 : 16,
              width: '100%',
              maxWidth: 560,
              alignSelf: 'center',
            }}
          >
            {children}
          </FadeIn>
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Brand({ children }: { children?: ReactNode }) {
  return (
    <View style={[ui.row, { justifyContent: 'space-between', minHeight: 48 }]}>
      <View style={[ui.row, { gap: 7, flexShrink: 1 }]}>
        <Image
          source={require('../assets/images/afterword-icon.png')}
          style={{ width: 43, height: 43 }}
        />
        <Text style={[ui.title, { fontSize: 25, flexShrink: 1 }]}>{theme.name}</Text>
      </View>
      {children}
    </View>
  );
}
export function Heading({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={ui.title}>
      {children}
    </Text>
  );
}
export function Copy({ children }: { children: ReactNode }) {
  return <Text style={ui.body}>{children}</Text>;
}
export function Field(props: TextInputProps) {
  return (
    <TextInput
      accessibilityLabel={props.placeholder}
      placeholderTextColor="#69766D"
      {...props}
      style={[
        ui.input,
        props.multiline && { minHeight: 134, textAlignVertical: 'top' },
        props.style,
      ]}
    />
  );
}
export function Button({
  title,
  onPress,
  light,
  disabled,
  icon,
}: {
  title: string;
  onPress: () => void;
  light?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  const motion = useMotionEnabled();
  const [scale] = useState(() => new Animated.Value(1));
  const animate = (pressed: boolean) => {
    if (!motion) return;
    Animated.spring(scale, {
      toValue: pressed ? 0.975 : 1,
      speed: 35,
      bounciness: 0,
      useNativeDriver: true,
    }).start();
  };
  return (
    <Animated.View style={{ flexShrink: 1, transform: [{ scale }] }}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => animate(true)}
        onPressOut={() => animate(false)}
        activeOpacity={0.82}
        style={[
          ui.button,
          light && { backgroundColor: c.mist },
          disabled && { backgroundColor: '#D7D8CC' },
        ]}
      >
        {icon}
        <Text
          style={[
            ui.label,
            {
              textAlign: 'center',
              flexShrink: 1,
              color: disabled ? c.secondary : light ? c.ink : c.paper,
            },
          ]}
        >
          {title}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}
export function BookInfo({
  book,
  compact,
  children,
}: {
  book: Book;
  compact?: boolean;
  children?: ReactNode;
}) {
  const width = compact ? 46 : 98;
  return (
    <View style={[ui.row, { gap: compact ? 12 : 18 }]}>
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={{
          width,
          height: width * 1.42,
          backgroundColor: '#FCF5E5',
          borderRadius: 8,
          elevation: 3,
          overflow: 'hidden',
          padding: compact ? 5 : 12,
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: -width * 0.99,
            right: -width * 0.56,
            width: width * 1.5,
            height: width * 1.5,
            borderRadius: width,
            backgroundColor: '#90A880',
          }}
        />
        {!compact && (
          <>
            <Text numberOfLines={3} style={[ui.label, { fontSize: 16, lineHeight: 17 }]}>
              {book.title}
            </Text>
            <Text
              numberOfLines={2}
              style={[ui.small, { fontSize: 10, lineHeight: 12, marginTop: 6 }]}
            >
              {book.author}
            </Text>
          </>
        )}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          numberOfLines={3}
          style={[ui.title, { fontSize: compact ? 19 : 23, lineHeight: compact ? 24 : 28 }]}
        >
          {book.title}
        </Text>
        {!!book.author && (
          <Text numberOfLines={2} style={ui.body}>
            {book.author}
          </Text>
        )}
        {children}
      </View>
    </View>
  );
}
