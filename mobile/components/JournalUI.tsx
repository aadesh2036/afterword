import { useTour } from './tourContext';
import { useAppLanguage } from '../i18n';
import { useRef, useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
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
} from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Palette } from 'lucide-react-native';
import { theme } from '../constants/theme';
import type { Book } from '../services/journal';
import { BookCover } from './BookCover';
import { TactilePress } from './Motion';

export const palette = {
  ...theme.colors,
  ink: '#1D392E',
  forest: '#214C3B',
  sage: '#B3C7A4',
  cream: '#F1E8D7',
  paper: '#FFFEFA',
  mist: '#E4ECDB',
  line: '#E1DFD2',
  muted: '#586956',
  amber: '#BD8B4B',
};
const c = palette;
export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    fontFamily: theme.fonts.display,
    fontSize: 29,
    letterSpacing: -0.8,
    color: c.ink,
    lineHeight: 38,
  },
  prose: { fontFamily: theme.fonts.prose, fontSize: 17, lineHeight: 28, color: c.ink },
  italic: { fontFamily: theme.fonts.italic, color: '#4B6C4A' },
  eyebrow: {
    fontFamily: theme.fonts.heading,
    fontSize: 11,
    letterSpacing: 1.5,
    color: '#51664B',
    textTransform: 'uppercase',
  },
  label: { fontFamily: theme.fonts.heading, fontSize: 17, color: c.ink },
  body: { fontFamily: theme.fonts.body, fontSize: 17, lineHeight: 24, color: c.ink },
  small: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 21, color: c.secondary },
  panel: { padding: 18, borderRadius: 18, backgroundColor: c.paper, gap: 12 },
  button: {
    minHeight: 54,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 28,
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
  return (
    <Animated.View
      entering={FadeInDown.duration(260)
        .delay(delay)
        .springify()
        .damping(22)
        .stiffness(240)
        .reduceMotion(ReduceMotion.System)}
      style={style}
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
  const { step } = useTour();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const wasTouring = useRef(false);
  useEffect(() => {
    if (step < 0 && !wasTouring.current) return;
    wasTouring.current = step >= 0;
    const timer = setTimeout(() => {
      if (step >= 0 && step < 4) scroll.current?.scrollToEnd({ animated: false });
      else scroll.current?.scrollTo({ y: 0, animated: false });
    }, 60);
    return () => clearTimeout(timer);
  }, [step, width]);
  const inset = width < 360 ? 16 : 20;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {header}
        <ScrollView
          ref={scroll}
          scrollEnabled={step < 0}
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
          <View
            pointerEvents={step >= 0 ? 'none' : 'auto'}
            accessibilityElementsHidden={step >= 0}
            style={{
              flexGrow: 1,
              gap: width < 360 ? 12 : 16,
              width: '100%',
              maxWidth: 560,
              alignSelf: 'center',
            }}
          >
            {children}
          </View>
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Brand({ children }: { children?: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <View style={[ui.row, { justifyContent: 'space-between', minHeight: 48, gap: 6 }]}>
      <View style={[ui.row, { gap: 7, flexShrink: 1 }]}>
        <Image
          source={require('../assets/images/afterword-icon.png')}
          resizeMode="contain"
          style={{ width: width < 360 ? 28 : 32, height: 32 }}
        />
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
          maxFontSizeMultiplier={1.1}
          style={[
            ui.title,
            {
              fontSize: width < 360 ? 20 : 23,
              letterSpacing: -0.8,
              flexShrink: 1,
              paddingRight: 4,
            },
          ]}
        >
          {theme.name}
        </Text>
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
  return (
    <TactilePress
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.97}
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
    </TactilePress>
  );
}

export function BookInfo({
  book,
  compact,
  onEditCover,
  animateCover = false,
  current = false,
  children,
}: {
  book: Book;
  compact?: boolean;
  onEditCover?: () => void;
  animateCover?: boolean;
  current?: boolean;
  children?: ReactNode;
}) {
  const { t } = useAppLanguage();
  const { mark } = useTour();
  const width = compact ? (current ? 74 : 54) : 86;
  const coverNode = (
    <View style={{ position: 'relative' }}>
      <BookCover
        title={book.title}
        author={book.author}
        cover={book.cover}
        width={width}
        compact={compact && !current}
        animate={animateCover}
      />
      {onEditCover && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: -6,
            bottom: -6,
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: c.paper,
            borderWidth: 1.5,
            borderColor: '#D9D5C4',
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 3,
          }}
        >
          <Palette size={14} color={c.forest} strokeWidth={2.2} />
        </View>
      )}
    </View>
  );

  return (
    <View style={[ui.row, { gap: compact ? 12 : 18 }]}>
      {onEditCover ? (
        <TouchableOpacity
          accessibilityRole="button"
          style={current ? mark(5) : undefined}
          accessibilityLabel={`Edit cover for ${book.title}`}
          onPress={onEditCover}
          hitSlop={6}
          activeOpacity={0.8}
        >
          {coverNode}
        </TouchableOpacity>
      ) : (
        coverNode
      )}
      <View style={{ flex: 1, gap: 3 }}>
        {current && (
          <Text style={[ui.eyebrow, { fontSize: 10 }]}>
            {t('Currently reading', 'अभी पढ़ रहे हैं', 'सध्या वाचत आहात')}
          </Text>
        )}
        <Text
          numberOfLines={3}
          style={[ui.title, { fontSize: compact ? 19 : 23, lineHeight: compact ? 24 : 28 }]}
        >
          {book.title}
        </Text>
        {!!book.author && (
          <Text numberOfLines={2} style={ui.small}>
            {book.author}
          </Text>
        )}
        {children}
      </View>
    </View>
  );
}
