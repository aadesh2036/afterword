import { useAppLanguage } from '../i18n';
import { Connections } from './Connections';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useEffect, useState } from 'react';
import { Image, Text, TouchableOpacity, View, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  FadeInDown,
  ReduceMotion,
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
  ChevronLeft,
  ChevronRight,
  House,
  Compass,
  BookA,
  ArrowLeftRight,
  NotebookText,
  History,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import { BookInfo, Button, Copy, ui, palette as c } from './JournalUI';
import {
  AnimatedMeter,
  RecallFlipCard,
  SectionRise,
  SPRING_SNAP,
  SPRING_TACTILE,
  TactilePress,
  useSafeMotion,
} from './Motion';
import type { Book, Entry } from '../services/journal';

const tabs = { Home: House, Journal: NotebookText, Recall: History, Library: BookOpen };
const tabKeys = Object.keys(tabs) as Tab[];
export type Tab = keyof typeof tabs;

export function Navigation({ tab, go }: { tab: Tab; go: (tab: Tab) => void }) {
  const { t } = useAppLanguage();
  const tabNames = {
    Home: t('Home', 'होम', 'मुख्य पान'),
    Journal: t('Journal', 'डायरी', 'दैनंदिनी'),
    Recall: t('Recall', 'दोहराएँ', 'उजळणी'),
    Library: t('Library', 'पुस्तकालय', 'ग्रंथालय'),
  };
  const [barWidth, setBarWidth] = useState(0);
  const motion = useSafeMotion();
  const activeIndex = tabKeys.indexOf(tab);
  const slotWidth = barWidth > 0 ? (barWidth - 24 - 12) / tabKeys.length : 0;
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
            style={styles.tab}
          >
            <Animated.View style={[styles.tabIcon, active && popStyle]}>
              <Icon
                color={active ? c.forest : c.secondary}
                size={22}
                strokeWidth={active ? 2.3 : 1.65}
              />
            </Animated.View>
            <Text style={[active ? ui.label : ui.small, { fontSize: 12, lineHeight: 17 }]}>
              {tabNames[name]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function Action({
  title,
  caption,
  icon: Icon,
  color,
  ink = c.ink,
  onPress,
}: {
  title: string;
  caption?: string;
  icon: LucideIcon;
  color: string;
  ink?: string;
  onPress: () => void;
}) {
  const { width } = useWindowDimensions();
  const small = width < 375;
  return (
    <TactilePress
      onPress={onPress}
      style={[
        styles.action,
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
  token,
  book,
  count,
  latestEntry,
  wordCount,
  openWords,
  go,
  start,
  editCover,
  openEntry,
  discover,
}: {
  book: Book;
  count: number;
  latestEntry?: Entry;
  token: string;
  lookup: () => void;
  wordCount: number;
  openWords: () => void;
  go: (tab: Tab) => void;
  start: (mode: 'direct' | 'guided') => void;
  editCover: () => void;
  openEntry: (entry: Entry) => void;
  discover: () => void;
}) {
  const { t, locale } = useAppLanguage();
  const { width, height } = useWindowDimensions();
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
        <TactilePress onPress={() => go('Library')} style={[ui.row, { gap: 6, minHeight: 48 }]}>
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
              style={[ui.row, { minHeight: 48, gap: 6 }]}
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
        </View>
      </SectionRise>
      <SectionRise delay={95} style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Action
            title={t('Reflect', 'मन की बात', 'मनातलं लिहा')}
            caption={t('What stayed with you today?', 'आज क्या याद रह गया?', 'आज काय लक्षात राहिलं?')}
            icon={NotebookPen}
            color={c.forest}
            ink={c.paper}
            onPress={() => start('direct')}
          />
          <Action
            title={t('Recall', 'दोहराएँ', 'उजळणी')}
            caption={t('Revisit your reflections', 'अपने विचार फिर पढ़ें', 'तुमचे विचार पुन्हा वाचा')}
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
            title={t('Scan a page', 'पन्ना स्कैन करें', 'पान स्कॅन करा')}
            icon={ScanText}
            color="#F5E5D6"
            ink="#774328"
            onPress={() => start('guided')}
          />
          <Action
            title={t('Difficult word', 'कठिन शब्द', 'कठीण शब्द')}
            icon={BookA}
            color="#E7E6F3"
            ink="#4E4669"
            onPress={lookup}
          />
        </View>
      </SectionRise>
      <Connections token={token} />
      <SectionRise delay={135} style={{ gap: 6 }}>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <Text style={[ui.title, { fontSize: 21, flexShrink: 1 }]}>
            {t('From your journal', 'आपकी डायरी से', 'तुमच्या दैनंदिनीतून')}
          </Text>
          <TactilePress onPress={() => go('Journal')} style={[ui.row, { minHeight: 48, gap: 3 }]}>
            <Text style={[ui.label, { fontSize: 14 }]}>{t('View all', 'सभी देखें', 'सर्व पहा')}</Text>
            <ChevronRight color={c.forest} size={15} />
          </TactilePress>
        </View>
        <TactilePress
          onPress={() => (latestEntry ? openEntry(latestEntry) : start('direct'))}
          style={styles.latestCard}
        >
          <Text style={ui.eyebrow}>
            {latestEntry
              ? new Date(latestEntry.createdAt).toLocaleDateString(locale, {
                  month: 'long',
                  day: 'numeric',
                })
              : t('Your first reflection', 'आपका पहला विचार', 'तुमचा पहिला विचार')}
          </Text>
          <Text style={ui.prose} numberOfLines={3}>
            {latestEntry
              ? latestEntry.approved?.note || latestEntry.original
              : t(
                  'What made you pause on the page today?',
                  'आज किस बात ने आपको सोचने पर मजबूर किया?',
                  'आज काय वाचून तुम्ही थांबलात?',
                )}
          </Text>
          <View style={[ui.row, { gap: 4 }]}>
            <Text style={[ui.label, { fontSize: 14 }]}>
              {latestEntry
                ? t('Open reflection', 'विचार पढ़ें', 'विचार वाचा')
                : t('Write a reflection', 'विचार लिखें', 'विचार लिहा')}
            </Text>
            <ChevronRight color={c.forest} size={15} />
          </View>
        </TactilePress>
      </SectionRise>
      <SectionRise delay={170}>
        <TactilePress onPress={openWords} style={styles.explore}>
          <BookA size={21} color={c.forest} />
          <Text style={[ui.label, { flex: 1 }]}>{t('Word library', 'शब्द संग्रह', 'शब्दसंग्रह')}</Text>
          <Text style={ui.small}>
            {wordCount} {t('saved', 'सहेजे', 'जतन केले')}
          </Text>
          <ChevronRight size={17} color={c.forest} />
        </TactilePress>
        <TactilePress onPress={discover} style={styles.explore}>
          <Compass size={21} color={c.forest} />
          <Text style={[ui.label, { flex: 1 }]}>
            {t('Discover your next read', 'अगली किताब खोजें', 'पुढचं पुस्तक शोधा')}
          </Text>
          <ChevronRight size={17} color={c.forest} />
        </TactilePress>
      </SectionRise>
    </>
  );
}

export function Recall({
  entries,
  reflect,
  open,
}: {
  entries: Entry[];
  reflect: () => void;
  open: (entry: Entry) => void;
}) {
  const { t, locale } = useAppLanguage();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const entry = entries[index];

  function move(delta: number) {
    setIndex(index + delta);
    setRevealed(false);
  }

  if (!entry)
    return (
      <SectionRise>
        <View style={[ui.panel, styles.empty]}>
          <View style={styles.icon}>
            <History color={c.forest} size={24} />
          </View>
          <Text style={ui.label}>
            {t('An idea worth revisiting', 'फिर से सोचें', 'पुन्हा विचार करा')}
          </Text>
          <Copy>
            {t(
              'Save your first reflection to review it here.',
              'पहले अपना एक विचार सहेजें।',
              'आधी तुमचा पहिला विचार जतन करा.',
            )}
          </Copy>
          <Button title={t('Reflect', 'मन की बात', 'मनातलं लिहा')} onPress={reflect} />
        </View>
      </SectionRise>
    );

  const date = new Date(entry.createdAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
  });
  const meta = [entry.chapter, date].filter(Boolean).join(' · ');

  const frontFace = (
    <View style={[ui.panel, { backgroundColor: c.mist, padding: 20, gap: 18 }]}>
      <View style={ui.row}>
        <View style={styles.icon}>
          <Sparkles color={c.forest} size={22} />
        </View>
        <Text style={[ui.small, { flex: 1 }]}>{meta}</Text>
      </View>
      {entry.passage && (
        <Text
          numberOfLines={5}
          style={[ui.prose, { borderLeftWidth: 2, borderLeftColor: c.forest, paddingLeft: 12 }]}
        >
          “{entry.passage}”
        </Text>
      )}
      <View>
        <Text style={[ui.small, { color: c.forest, marginBottom: 6 }]}>
          {t('THINK BACK', 'याद करें', 'आठवून पहा')}
        </Text>
        <Text style={[ui.title, { fontSize: 23, lineHeight: 30 }]}>
          {entry.passage
            ? t(
                'What did this passage mean to you?',
                'इस अंश का आपके लिए क्या मतलब था?',
                'तुमच्यासाठी या उताऱ्याचा अर्थ काय होता?',
              )
            : t(
                'What idea did you want to remember from this reading?',
                'इससे आप क्या याद रखना चाहते थे?',
                'या वाचनातून काय लक्षात ठेवायचं होतं?',
              )}
        </Text>
      </View>
      <Button
        title={t('Reveal reflection', 'विचार देखें', 'विचार पहा')}
        onPress={() => setRevealed(true)}
      />
    </View>
  );

  const backFace = (
    <View
      style={[
        ui.panel,
        { backgroundColor: c.paper, padding: 20, gap: 18, borderWidth: 1.5, borderColor: c.sage },
      ]}
    >
      <View style={ui.row}>
        <View style={[styles.icon, { backgroundColor: c.mist }]}>
          <NotebookText color={c.forest} size={21} />
        </View>
        <Text style={[ui.small, { flex: 1 }]}>{meta}</Text>
      </View>
      <View>
        <Text style={[ui.small, { color: c.forest, marginBottom: 6 }]}>
          {t('YOUR REFLECTION', 'आपका विचार', 'तुमचा विचार')}
        </Text>
        <Text selectable style={ui.prose}>
          {entry.approved?.note || entry.original}
        </Text>
      </View>
      <Button
        title={t('Hide reflection', 'विचार छिपाएँ', 'विचार लपवा')}
        light
        onPress={() => setRevealed(false)}
      />
    </View>
  );

  return (
    <>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Text style={ui.label}>{t('Recall practice', 'याद करने का अभ्यास', 'उजळणी')}</Text>
        <Text style={ui.small}>
          {index + 1} / {entries.length}
        </Text>
      </View>
      <AnimatedMeter
        progress={(index + 1) / entries.length}
        color={c.forest}
        trackColor={c.cream}
        height={6}
      />
      <Animated.View
        key={entry._id}
        entering={FadeInDown.duration(260)
          .springify()
          .damping(22)
          .stiffness(240)
          .reduceMotion(ReduceMotion.System)}
      >
        <RecallFlipCard revealed={revealed} front={frontFace} back={backFace} />
      </Animated.View>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        {[-1, 1].map((delta) => (
          <TactilePress
            key={delta}
            accessibilityState={{ disabled: !entries[index + delta] }}
            disabled={!entries[index + delta]}
            onPress={() => move(delta)}
            style={[styles.pager, { opacity: entries[index + delta] ? 1 : 0.4 }]}
          >
            {delta === -1 && <ChevronLeft color={c.ink} size={20} />}
            <Text style={ui.label}>
              {delta === 1 ? t('Next', 'अगला', 'पुढे') : t('Previous', 'पिछला', 'मागे')}
            </Text>
            {delta === 1 && <ChevronRight color={c.ink} size={20} />}
          </TactilePress>
        ))}
      </View>
      {revealed && (
        <SectionRise delay={40}>
          <Button
            title={t('Open journal entry', 'डायरी का पन्ना खोलें', 'दैनंदिनीतील नोंद उघडा')}
            light
            onPress={() => open(entry)}
          />
        </SectionRise>
      )}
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
    backgroundColor: c.mist,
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
  icon: {
    height: 43,
    width: 43,
    borderRadius: 23,
    backgroundColor: c.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookCard: {
    borderRadius: 20,
    backgroundColor: '#FFF0D9',
    padding: 18,
    paddingBottom: 36,
    overflow: 'hidden',
  },
  explore: {
    ...ui.row,
    minHeight: 60,
    borderBottomWidth: 1,
    borderBottomColor: c.line,
  },
  latestCard: {
    borderRadius: 18,
    backgroundColor: c.paper,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  empty: { alignItems: 'stretch', gap: 16 },
  pager: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: c.paper,
  },
});
