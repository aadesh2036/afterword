import { useState } from 'react';
import { Text, TouchableOpacity, View, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeIn, ReduceMotion } from 'react-native-reanimated';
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
import type { Book, Entry } from '../services/journal';

const tabs = { Home: House, Library: BookOpen, Journal: NotebookText, Recall: RefreshCw };
export type Tab = keyof typeof tabs;
export function Navigation({ tab, go }: { tab: Tab; go: (tab: Tab) => void }) {
  return (
    <View style={styles.navigation}>
      {(Object.keys(tabs) as Tab[]).map((name) => {
        const Icon = tabs[name];
        const active = tab === name;
        return (
          <TouchableOpacity
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => go(name)}
            style={styles.tab}
          >
            <View style={[styles.tabIcon, active && { backgroundColor: c.mist }]}>
              <Icon
                color={active ? c.forest : c.secondary}
                size={22}
                strokeWidth={active ? 2.3 : 1.65}
              />
            </View>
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
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      activeOpacity={0.78}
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
    </TouchableOpacity>
  );
}

export function Dashboard({
  book,
  count,
  go,
  start,
}: {
  book: Book;
  count: number;
  go: (tab: Tab) => void;
  start: (mode: 'direct' | 'guided') => void;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width < 360 || height < 680;
  return (
    <>
      <Animated.View
        entering={FadeInDown.duration(250).reduceMotion(ReduceMotion.System)}
        style={{ gap: 3 }}
      >
        <Heading>Continue reading</Heading>
      </Animated.View>
      <Animated.View
        entering={FadeInDown.duration(320).delay(40).reduceMotion(ReduceMotion.System)}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={'Open ' + book.title + ' in library'}
          onPress={() => go('Library')}
          activeOpacity={0.8}
          style={[styles.bookCard, compact && { padding: 12, gap: 10 }]}
        >
          <BookInfo book={book} compact={compact}>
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
        </TouchableOpacity>
      </Animated.View>
      <Animated.View
        entering={FadeInDown.duration(320).delay(90).reduceMotion(ReduceMotion.System)}
        style={{ gap: 10 }}
      >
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
      </Animated.View>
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
      <View style={[ui.panel, styles.empty]}>
        <View style={styles.icon}>
          <RefreshCw color={c.forest} size={24} />
        </View>
        <Text style={ui.label}>An idea worth revisiting</Text>
        <Copy>Save your first reflection to review it here.</Copy>
        <Button title="Reflect" onPress={reflect} />
      </View>
    );
  const date = new Date(entry.createdAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
  });
  return (
    <>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Text style={ui.label}>Recall practice</Text>
        <Text style={ui.small}>
          {index + 1} of {entries.length}
        </Text>
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ height: 5, backgroundColor: c.cream, borderRadius: 5, overflow: 'hidden' }}
      >
        <View
          style={{
            width: ((index + 1) / entries.length) * 100 + '%',
            height: 5,
            borderRadius: 5,
            backgroundColor: c.forest,
          }}
        />
      </View>
      <Animated.View
        key={entry._id}
        entering={FadeInDown.duration(260).reduceMotion(ReduceMotion.System)}
        style={[ui.panel, { backgroundColor: c.mist, padding: 20, gap: 20 }]}
      >
        <View style={ui.row}>
          <View style={styles.icon}>
            <Sparkles color={c.forest} size={22} />
          </View>
          <Text style={[ui.small, { flex: 1 }]}>
            {[entry.chapter, date].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {entry.passage && (
          <Text
            numberOfLines={5}
            style={[ui.body, { borderLeftWidth: 2, borderLeftColor: c.forest, paddingLeft: 12 }]}
          >
            “{entry.passage}”
          </Text>
        )}
        <Animated.View
          key={revealed ? 'answer' : 'question'}
          entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
        >
          <Text style={[ui.small, { color: c.forest, marginBottom: 6 }]}>
            {revealed ? 'YOUR REFLECTION' : 'THINK BACK'}
          </Text>
          <Text style={[ui.title, { fontSize: 23, lineHeight: 30 }]}>
            {revealed
              ? entry.approved?.note || entry.original
              : entry.passage
                ? 'What did this passage mean to you?'
                : 'What idea did you want to remember from this reading?'}
          </Text>
        </Animated.View>
        <Button
          title={revealed ? 'Hide answer' : 'Reveal answer'}
          onPress={() => setRevealed(!revealed)}
        />
      </Animated.View>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        {[-1, 1].map((delta) => (
          <TouchableOpacity
            key={delta}
            accessibilityRole="button"
            accessibilityState={{ disabled: !entries[index + delta] }}
            disabled={!entries[index + delta]}
            onPress={() => move(delta)}
            style={[styles.pager, { opacity: entries[index + delta] ? 1 : 0.4 }]}
          >
            {delta === -1 && <ChevronLeft color={c.ink} size={20} />}
            <Text style={ui.label}>{delta === 1 ? 'Next' : 'Previous'}</Text>
            {delta === 1 && <ChevronRight color={c.ink} size={20} />}
          </TouchableOpacity>
        ))}
      </View>
      {revealed && <Button title="Open journal entry" light onPress={() => open(entry)} />}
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
  empty: { alignItems: 'stretch', gap: 16 },
  pager: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: c.paper,
  },
});
