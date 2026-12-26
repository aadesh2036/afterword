import { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View, StyleSheet, useWindowDimensions } from 'react-native';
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
  BookOpen,
  ChevronLeft,
  ChevronRight,
  House,
  Mic,
  NotebookText,
  RefreshCw,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import { BookInfo, Button, Copy, Heading, ui, palette as c } from './JournalUI';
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

const tabs = { Home: House, Library: BookOpen, Journal: NotebookText, Recall: RefreshCw };
const tabKeys = Object.keys(tabs) as Tab[];
export type Tab = keyof typeof tabs;

export function Navigation({ tab, go }: { tab: Tab; go: (tab: Tab) => void }) {
  const [barWidth, setBarWidth] = useState(0);
  const motion = useSafeMotion();
  const activeIndex = tabKeys.indexOf(tab);
  const slotWidth = barWidth > 0 ? (barWidth - 24 - 12) / tabKeys.length : 0;
  const pillX = useSharedValue(activeIndex);
  const iconPop = useSharedValue(1);

  useEffect(() => {
    pillX.value = motion ? withSpring(activeIndex, SPRING_TACTILE) : activeIndex;
    if (motion) {
      iconPop.value = withSequence(
        withTiming(1.14, { duration: 110 }),
        withSpring(1, SPRING_SNAP),
      );
    }
  }, [activeIndex, iconPop, motion, pillX]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value * (slotWidth + 4) }],
  }));

  const popStyle = useAnimatedStyle(() => ({
    transform: [{ scale: iconPop.value }],
  }));

  return (
    <View
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      style={styles.navigation}
    >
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
              {name}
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
  onPress,
  compact = false,
}: {
  title: string;
  caption: string;
  icon: LucideIcon;
  color: string;
  onPress: () => void;
  compact?: boolean;
}) {
  const ink = color === c.forest ? c.paper : c.ink;
  return (
    <TactilePress
      onPress={onPress}
      scaleTo={0.975}
      style={[
        styles.action,
        compact && { minHeight: 70, padding: 10, gap: 9 },
        { backgroundColor: color },
      ]}
    >
      <View
        style={[styles.icon, { backgroundColor: color === c.forest ? '#FFFFFF18' : '#FFFFFF60' }]}
      >
        <Icon size={23} color={ink} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={[
            ui.label,
            { color: ink, fontSize: compact ? 16 : 18, lineHeight: compact ? 20 : 23 },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            ui.small,
            { color: ink, fontSize: compact ? 12 : 13, lineHeight: compact ? 16 : 18 },
          ]}
        >
          {caption}
        </Text>
      </View>
      <ArrowUpRight color={ink} size={19} strokeWidth={1.8} />
    </TactilePress>
  );
}

export function Dashboard({
  book,
  count,
  latestEntry,
  go,
  start,
  editCover,
  openEntry,
  discover,
}: {
  book: Book;
  count: number;
  latestEntry?: Entry;
  go: (tab: Tab) => void;
  start: (mode: 'direct' | 'guided') => void;
  editCover: () => void;
  openEntry: (entry: Entry) => void;
  discover: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width < 360 || height < 680;
  return (
    <>
      <SectionRise style={{ gap: 3 }}>
        <Heading>Continue reading</Heading>
      </SectionRise>

      <SectionRise delay={45}>
        <TactilePress
          accessibilityLabel={'Open ' + book.title + ' in library'}
          onPress={() => go('Library')}
          scaleTo={0.985}
          style={[styles.bookCard, compact && { padding: 12, gap: 10 }]}
        >
          <BookInfo book={book} compact={compact} onEditCover={editCover} animateCover>
            <View style={styles.count}>
              <NotebookText color={c.forest} size={15} />
              <Text style={[ui.small, { color: c.forest, fontSize: 12 }]}>
                {count} {count === 1 ? 'reflection' : 'reflections'}
              </Text>
            </View>
          </BookInfo>
          {!compact && (
            <View style={styles.bookFooter}>
              <Text style={[ui.small, { color: c.forest }]}>Switch book</Text>
              <ChevronRight color={c.forest} size={19} />
            </View>
          )}
        </TactilePress>
      </SectionRise>

      <SectionRise delay={95} style={{ gap: 10 }}>
        <Action
          compact={compact}
          title="Read & understand"
          caption="Explore a passage from your book"
          icon={BookOpen}
          color={c.forest}
          onPress={() => start('guided')}
        />
        <Action
          compact={compact}
          title="Reflect"
          caption="Speak or write your thoughts"
          icon={Mic}
          color={c.sage}
          onPress={() => start('direct')}
        />
        <Action
          compact={compact}
          title="Recall"
          caption="Revisit your saved reflections"
          icon={RefreshCw}
          color={c.cream}
          onPress={() => go('Recall')}
        />
      </SectionRise>

      {latestEntry && !compact && (
        <SectionRise delay={145}>
          <TactilePress
            accessibilityLabel="Open your latest reflection"
            onPress={() => openEntry(latestEntry)}
            scaleTo={0.985}
            style={styles.latestCard}
          >
            <View style={[ui.row, { justifyContent: 'space-between' }]}>
              <Text style={[ui.small, { color: c.forest, fontSize: 12, fontFamily: 'NunitoBold' }]}>
                LATEST NOTE
              </Text>
              <Text style={[ui.small, { fontSize: 12 }]}>
                {new Date(latestEntry.createdAt).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                })}
              </Text>
            </View>
            <Text style={[ui.body, { fontSize: 15, lineHeight: 21 }]} numberOfLines={2}>
              {latestEntry.approved?.note || latestEntry.original}
            </Text>
            <View style={[ui.row, { gap: 4 }]}>
              <Text style={[ui.small, { color: c.forest, fontSize: 13 }]}>Open reflection</Text>
              <ChevronRight color={c.forest} size={15} />
            </View>
          </TactilePress>
        </SectionRise>
      )}

      <SectionRise delay={180}>
        <TactilePress
          accessibilityLabel="Discover book suggestions from your journal"
          onPress={discover}
          scaleTo={0.98}
          style={styles.discoverPill}
        >
          <Sparkles size={17} color={c.forest} />
          <Text style={[ui.label, { fontSize: 14, color: c.forest, flex: 1 }]}>
            Discover your next read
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
            <RefreshCw color={c.forest} size={24} />
          </View>
          <Text style={ui.label}>An idea worth revisiting</Text>
          <Copy>Save your first reflection to review it here.</Copy>
          <Button title="Reflect" onPress={reflect} />
        </View>
      </SectionRise>
    );

  const date = new Date(entry.createdAt).toLocaleDateString(undefined, {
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
          style={[ui.body, { borderLeftWidth: 2, borderLeftColor: c.forest, paddingLeft: 12 }]}
        >
          “{entry.passage}”
        </Text>
      )}
      <View>
        <Text style={[ui.small, { color: c.forest, marginBottom: 6 }]}>THINK BACK</Text>
        <Text style={[ui.title, { fontSize: 23, lineHeight: 30 }]}>
          {entry.passage
            ? 'What did this passage mean to you?'
            : 'What idea did you want to remember from this reading?'}
        </Text>
      </View>
      <Button title="Reveal answer" onPress={() => setRevealed(true)} />
    </View>
  );

  const backFace = (
    <View style={[ui.panel, { backgroundColor: c.paper, padding: 20, gap: 18, borderWidth: 1.5, borderColor: c.sage }]}>
      <View style={ui.row}>
        <View style={[styles.icon, { backgroundColor: c.mist }]}>
          <NotebookText color={c.forest} size={21} />
        </View>
        <Text style={[ui.small, { flex: 1 }]}>{meta}</Text>
      </View>
      <View>
        <Text style={[ui.small, { color: c.forest, marginBottom: 6 }]}>YOUR REFLECTION</Text>
        <Text selectable style={[ui.title, { fontSize: 22, lineHeight: 30 }]}>
          {entry.approved?.note || entry.original}
        </Text>
      </View>
      <Button title="Hide answer" light onPress={() => setRevealed(false)} />
    </View>
  );

  return (
    <>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Text style={ui.label}>Recall practice</Text>
        <Text style={ui.small}>
          {index + 1} of {entries.length}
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
            <Text style={ui.label}>{delta === 1 ? 'Next' : 'Previous'}</Text>
            {delta === 1 && <ChevronRight color={c.ink} size={20} />}
          </TactilePress>
        ))}
      </View>
      {revealed && (
        <SectionRise delay={40}>
          <Button title="Open journal entry" light onPress={() => open(entry)} />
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
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 84,
    gap: 12,
    padding: 13,
    borderRadius: 20,
  },
  icon: {
    height: 43,
    width: 43,
    borderRadius: 14,
    backgroundColor: c.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookCard: {
    borderRadius: 22,
    backgroundColor: c.paper,
    padding: 16,
    gap: 16,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  bookFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: '#E6E2D6',
    paddingTop: 12,
  },
  count: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
    gap: 5,
    alignItems: 'center',
    backgroundColor: c.mist,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginTop: 7,
  },
  latestCard: {
    borderRadius: 18,
    backgroundColor: c.paper,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  discoverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 16,
    backgroundColor: c.mist,
    paddingHorizontal: 14,
    paddingVertical: 12,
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
