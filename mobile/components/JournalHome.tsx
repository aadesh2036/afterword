import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  House,
  Mic,
  NotebookText,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react-native';
import { BookInfo, Button, Copy, Heading, ui, palette as c } from './JournalUI';
import type { Book, Entry } from '../services/journal';

const tabs = { Home: House, Library: BookOpen, Journal: NotebookText, Recall: RefreshCw };
export type Tab = keyof typeof tabs;
export function Navigation({ tab, go }: { tab: Tab; go: (tab: Tab) => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: c.background,
        paddingHorizontal: 8,
        paddingVertical: 8,
      }}
    >
      {(Object.keys(tabs) as Tab[]).map((name) => {
        const Icon = tabs[name];
        const active = tab === name;
        return (
          <TouchableOpacity
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => go(name)}
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 3,
              borderRadius: 18,
              minHeight: 60,
              backgroundColor: active ? c.mist : 'transparent',
            }}
          >
            <Icon color={c.ink} size={23} strokeWidth={active ? 2.5 : 1.7} />
            <Text style={[active ? ui.label : ui.body, { fontSize: 14, lineHeight: 18 }]}>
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
}: {
  title: string;
  caption: string;
  icon: LucideIcon;
  color: string;
  onPress: () => void;
}) {
  const ink = color === c.forest ? c.paper : c.ink;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      activeOpacity={0.74}
      style={[
        ui.row,
        {
          backgroundColor: color,
          minHeight: 96,
          borderRadius: 20,
          paddingHorizontal: 18,
          paddingVertical: 16,
        },
      ]}
    >
      <Icon size={39} color={ink} strokeWidth={1.8} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[ui.label, { color: ink, fontSize: 21 }]}>{title}</Text>
        <Text style={[ui.small, { color: ink }]}>{caption}</Text>
      </View>
      <ChevronRight color={ink} size={20} />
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
  return (
    <>
      <Heading>Continue reading</Heading>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => go('Library')}
        style={{ marginBottom: 10 }}
      >
        <BookInfo book={book}>
          <View style={[ui.row, { marginTop: 10, gap: 6 }]}>
            <NotebookText color={c.secondary} size={17} />
            <Text style={ui.small}>
              {count} {count === 1 ? 'entry' : 'entries'}
            </Text>
          </View>
        </BookInfo>
      </TouchableOpacity>
      <Action
        title="Read & understand"
        caption="Scan or paste a passage"
        icon={BookOpen}
        color={c.forest}
        onPress={() => start('guided')}
      />
      <Action
        title="Reflect"
        caption="Speak or write your thoughts"
        icon={Mic}
        color={c.sage}
        onPress={() => start('direct')}
      />
      <Action
        title="Recall"
        caption="Revisit what stayed with you"
        icon={RefreshCw}
        color={c.cream}
        onPress={() => go('Recall')}
      />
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
      <View style={ui.panel}>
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
      <Text style={ui.label}>Today’s review</Text>
      <View style={[ui.panel, { backgroundColor: '#D2DCBF', padding: 22, gap: 20 }]}>
        <Text style={ui.small}>{[entry.chapter, date].filter(Boolean).join(' · ')}</Text>
        {entry.passage && (
          <Text numberOfLines={4} style={ui.body}>
            “{entry.passage}”
          </Text>
        )}
        <Text style={[ui.title, { fontSize: 23, lineHeight: 30 }]}>
          {revealed
            ? entry.approved?.note || entry.original
            : entry.passage
              ? 'What did this passage mean to you?'
              : 'What idea did you want to remember from this reading?'}
        </Text>
        <Button
          title={revealed ? 'Hide answer' : 'Reveal answer'}
          onPress={() => setRevealed(!revealed)}
        />
      </View>
      <View style={[ui.row, { justifyContent: 'space-evenly' }]}>
        {[-1, 1].map((delta) => (
          <View key={delta} style={ui.row}>
            {delta === 1 && (
              <Text style={ui.label}>
                {index + 1} of {entries.length}
              </Text>
            )}
            <TouchableOpacity
              accessibilityLabel={delta === 1 ? 'Next' : 'Previous'}
              accessibilityRole="button"
              disabled={index + delta < 0 || index + delta >= entries.length}
              onPress={() => move(delta)}
              style={[
                ui.button,
                { backgroundColor: c.mist, opacity: entries[index + delta] ? 1 : 0.4 },
              ]}
            >
              {delta === 1 ? <ChevronRight color={c.ink} /> : <ChevronLeft color={c.ink} />}
            </TouchableOpacity>
          </View>
        ))}
      </View>
      {revealed && <Button title="Open journal entry" light onPress={() => open(entry)} />}
    </>
  );
}
