import { Pip } from './Pip';
import { useTour } from './tourContext';
import { useAppLanguage } from '../i18n';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useEffect, useState } from 'react';
import { Image, Text, TouchableOpacity, View, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  ArrowUpRight,
  NotebookPen,
  ScanText,
  Layers,
  BookOpen,
  ChevronRight,
  House,
  UserRound,
  Orbit,
  BookA,
  ArrowLeftRight,
  NotebookText,
  History,
  type LucideIcon,
} from 'lucide-react-native';
import { BookInfo, ui, palette as c } from './JournalUI';
import { SectionRise, SPRING_SNAP, SPRING_TACTILE, TactilePress, useSafeMotion } from './Motion';
import type { Book, Entry } from '../services/journal';

const tabs = {
  Home: House,
  Journal: NotebookText,
  Recall: History,
  Library: BookOpen,
  Account: UserRound,
};
const tabKeys = Object.keys(tabs) as Tab[];
export type Tab = keyof typeof tabs;

export function Navigation({ tab, go }: { tab: Tab; go: (tab: Tab) => void }) {
  const { t } = useAppLanguage();
  const tabNames = {
    Account: t('Account', 'खाता', 'खाते'),
    Home: t('Home', 'होम', 'मुख्य पान'),
    Journal: t('Journal', 'डायरी', 'दैनंदिनी'),
    Recall: t('Recall', 'दोहराएँ', 'उजळणी'),
    Library: t('Library', 'पुस्तकालय', 'ग्रंथालय'),
  };
  const { mark } = useTour();
  const [barWidth, setBarWidth] = useState(0);
  const motion = useSafeMotion();
  const activeIndex = tabKeys.indexOf(tab);
  const slotWidth = barWidth > 0 ? (barWidth - 24 - 4 * (tabKeys.length - 1)) / tabKeys.length : 0;
  const pillX = useSharedValue(activeIndex);
  const iconPop = useSharedValue(1);

  useEffect(() => {
    pillX.value = motion ? withSpring(activeIndex, SPRING_TACTILE) : activeIndex;
    if (motion) {
      iconPop.value = withSequence(withTiming(1.14, { duration: 110 }), withSpring(1, SPRING_SNAP));
    }
  }, [activeIndex, iconPop, motion, pillX]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value * (slotWidth + 4) }],
  }));

  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconPop.value }],
  }));

  return (
    <View onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)} style={styles.navigation}>
      {slotWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.activePill,
            {
              left: 12 + (slotWidth - 54) / 2,
              width: 54,
            },
            pillStyle,
          ]}
        />
      )}
      {tabKeys.map((name) => {
        const Icon = tabs[name];
        const active = tab === name;
        return (
          <TouchableOpacity
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => go(name)}
            activeOpacity={0.75}
            style={[
              styles.tab,
              mark(name === 'Account' ? 6 : name === 'Home' ? 7 : name === 'Recall' ? 1 : 4),
            ]}
          >
            <Animated.View style={[styles.tabIcon, active && popStyle]}>
              <Icon
                color={active ? c.forest : c.secondary}
                size={22}
                strokeWidth={active ? 2.3 : 1.65}
              />
            </Animated.View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[active ? ui.label : ui.small, { fontSize: 11.5, lineHeight: 17 }]}
            >
              {tabNames[name]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function Action({
  target,
  title,
  caption,
  icon: Icon,
  color,
  ink = c.ink,
  onPress,
}: {
  title: string;
  target: number;
  caption?: string;
  icon: LucideIcon;
  color: string;
  ink?: string;
  onPress: () => void;
}) {
  const { width } = useWindowDimensions();
  const { mark } = useTour();
  const small = width < 375;
  return (
    <TactilePress
      onPress={onPress}
      style={[
        styles.action,
        mark(target),
        { backgroundColor: color, padding: small ? 12 : 16, minHeight: caption ? 148 : 92 },
      ]}
    >
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Icon size={caption ? 34 : 26} color={ink} strokeWidth={1.7} />
        {caption && <ArrowUpRight color={ink} size={19} />}
      </View>
      <Text
        style={[
          caption ? ui.title : ui.label,
          { color: ink, fontSize: caption ? 23 : small ? 15 : 16, lineHeight: caption ? 30 : 22 },
        ]}
      >
        {title}
      </Text>
      {caption && (
        <Text style={[ui.small, { color: ink, fontSize: 14, lineHeight: 19 }]}>{caption}</Text>
      )}
    </TactilePress>
  );
}

export function Dashboard({
  lookup,
  brain,
  book,
  count,
  go,
  start,
  editCover,
}: {
  book: Book;
  count: number;
  latestEntry?: Entry;
  lookup: () => void;
  brain: () => void;
  go: (tab: Tab) => void;
  start: (mode: 'direct' | 'guided') => void;
  editCover: () => void;
}) {
  const { t, locale } = useAppLanguage();
  const { width, height } = useWindowDimensions();
  const { mark } = useTour();
  const compact = width < 360 || height < 680;
  return (
    <>
      <SectionRise style={[ui.row, { justifyContent: 'space-between', gap: 6 }]}>
        <Text
          accessibilityRole="header"
          style={[ui.title, { fontSize: compact ? 21 : 25, flexShrink: 1 }]}
        >
          {t('Welcome back.', 'फिर स्वागत है।', 'पुन्हा स्वागत आहे.')}
        </Text>
        <TactilePress
          onPress={() => go('Library')}
          style={[ui.row, mark(5), { gap: 6, minHeight: 48 }]}
        >
          <ArrowLeftRight size={16} color={c.forest} />
          <Text style={[ui.label, { fontSize: 14 }]}>
            {t('Switch book', 'किताब बदलें', 'पुस्तक बदला')}
          </Text>
        </TactilePress>
      </SectionRise>
      <SectionRise delay={45}>
        <View style={styles.bookCard}>
          <View
            pointerEvents="none"
            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 128 }}
          >
            <Image
              source={require('../assets/images/hills.jpg')}
              style={{ position: 'absolute', width: '100%', height: '100%' }}
              resizeMode="stretch"
              accessible={false}
            />
            <Svg width="100%" height="100%" style={{ position: 'absolute' }}>
              <Defs>
                <LinearGradient id="fade" x1="0%" x2="0%" y1="0%" y2="100%">
                  <Stop offset="0%" stopColor="#FFF0D9" />
                  <Stop offset="50%" stopColor="#FFF0D9" stopOpacity={0.87} />
                  <Stop offset="100%" stopColor="#FFF0D9" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#fade)" />
            </Svg>
          </View>
          <BookInfo book={book} compact onEditCover={editCover} animateCover current>
            <TactilePress
              accessibilityLabel={t('Open journal', 'डायरी खोलें', 'दैनंदिनी उघडा')}
              onPress={() => go('Journal')}
              style={[ui.row, mark(5), { minHeight: 48, gap: 6 }]}
            >
              <NotebookText color={c.forest} size={16} />
              <Text style={[ui.label, { fontSize: 14, flexShrink: 1 }]}>
                {count
                  ? count + t(count === 1 ? ' reflection' : ' reflections', ' विचार', ' विचार')
                  : t('Open journal', 'डायरी खोलें', 'दैनंदिनी उघडा')}
              </Text>
              <ChevronRight color={c.forest} size={16} />
            </TactilePress>
          </BookInfo>
          <Pip locale={locale} />
        </View>
      </SectionRise>
      <SectionRise delay={95} style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Action
            target={0}
            title={t('Reflect', 'मन की बात', 'मनातलं लिहा')}
            caption={t('What stayed with you today?', 'आज क्या याद रह गया?', 'आज काय लक्षात राहिलं?')}
            icon={NotebookPen}
            color={c.forest}
            ink={c.paper}
            onPress={() => start('direct')}
          />
          <Action
            target={1}
            title={t('Recall', 'दोहराएँ', 'उजळणी')}
            caption={t('Practice ideas with cards', 'कार्ड से विचार याद करें', 'कार्डने विचार आठवा')}
            icon={Layers}
            color={c.mist}
            onPress={() => go('Recall')}
          />
        </View>
        <Text style={[ui.eyebrow, { marginTop: 5 }]}>
          {t('Reading tools', 'पढ़ने में मदद', 'वाचनासाठी मदत')}
        </Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Action
            target={2}
            title={t('Scan a page', 'पन्ना स्कैन करें', 'पान स्कॅन करा')}
            icon={ScanText}
            color="#F5E5D6"
            ink="#774328"
            onPress={() => start('guided')}
          />
          <Action
            target={3}
            title={t('Difficult word', 'कठिन शब्द', 'कठीण शब्द')}
            icon={BookA}
            color="#E7E6F3"
            ink="#4E4669"
            onPress={lookup}
          />
        </View>
        <TactilePress
          onPress={brain}
          style={[ui.row, { backgroundColor: '#183E34', borderRadius: 20, padding: 18 }]}
        >
          <Orbit size={24} color="#F7CD89" />
          <View style={{ flex: 1 }}>
            <Text style={[ui.label, { color: c.paper }]}>
              {t('Digital Brain', 'विचारों का नक्शा', 'विचारांचा नकाशा')}
            </Text>
            <Text style={[ui.small, { color: c.mist }]}>
              {t(
                'Explore connections across your books',
                'किताबों के बीच संबंध देखें',
                'पुस्तकांमधील दुवे पहा',
              )}
            </Text>
          </View>
          <ArrowUpRight color={c.paper} size={18} />
        </TactilePress>
      </SectionRise>
    </>
  );
}

const styles = StyleSheet.create({
  navigation: {
    flexDirection: 'row',
    backgroundColor: c.paper,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#DEDCD0',
    gap: 4,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 8,
    height: 31,
    borderRadius: 16,
    backgroundColor: '#DCEBD4',
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 58 },
  tabIcon: {
    width: 54,
    height: 31,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: {
    flex: 1,
    gap: 7,
    justifyContent: 'space-between',
    borderRadius: 20,
  },
  bookCard: {
    borderRadius: 20,
    backgroundColor: '#FFF0D9',
    padding: 18,
    paddingBottom: 2,
    overflow: 'hidden',
  },
});
