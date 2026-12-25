import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import {
  ArrowLeft,
  BookOpen,
  BookPlus,
  CalendarDays,
  Check,
  ChevronRight,
  List,
  LogOut,
  Mic,
  NotebookText,
  UserRound,
} from 'lucide-react-native';
import { BookInfo, Button, Copy, Field, Heading, ui, palette as c } from './JournalUI';
import type { Book, Entry, Reader } from '../services/journal';

export function LibraryShelf({
  books,
  current,
  add,
  choose,
}: {
  books: Book[];
  current: Book;
  add: () => void;
  choose: (id: string) => void;
}) {
  return (
    <>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 3 }}>
          <Heading>Your library</Heading>
          <Text style={ui.small}>
            {books.length} {books.length === 1 ? 'book' : 'books'}
          </Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Add a book"
          onPress={add}
          style={styles.add}
        >
          <BookPlus color={c.paper} size={22} />
          <Text style={[ui.label, { color: c.paper, fontSize: 14 }]}>Add</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.bookList}>
        {books.map((book) => {
          const active = book._id === current._id;
          return (
            <TouchableOpacity
              key={book._id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => choose(book._id)}
              activeOpacity={0.8}
              style={[
                styles.libraryCard,
                active && { backgroundColor: c.mist, borderColor: '#C9D6BD' },
              ]}
            >
              <View style={{ flex: 1 }}>
                <BookInfo book={book} compact>
                  {active && (
                    <View style={[ui.row, { gap: 4 }]}>
                      <Check color={c.forest} size={14} />
                      <Text style={[ui.small, { color: c.forest, fontSize: 12 }]}>
                        Currently reading
                      </Text>
                    </View>
                  )}
                </BookInfo>
              </View>
              <ChevronRight size={19} color={c.secondary} />
            </TouchableOpacity>
          );
        })}
      </View>
    </>
  );
}

export function CreateBook({
  title,
  author,
  chapters,
  setTitle,
  setAuthor,
  setChapters,
  create,
  cancel,
}: {
  title: string;
  author: string;
  chapters: boolean;
  setTitle: (value: string) => void;
  setAuthor: (value: string) => void;
  setChapters: (value: boolean) => void;
  create: () => void;
  cancel?: () => void;
}) {
  return (
    <>
      <View style={styles.intro}>
        <View style={styles.roundIcon}>
          <BookPlus color={c.forest} size={27} />
        </View>
        <Heading>Start a book journal</Heading>
        <Copy>Give your next read a place to grow.</Copy>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={ui.label}>Book title</Text>
        <Field
          placeholder="e.g. The name of your book"
          value={title}
          maxLength={300}
          onChangeText={setTitle}
        />
      </View>
      <View style={{ gap: 8 }}>
        <Text style={ui.label}>
          Author <Text style={ui.small}>(optional)</Text>
        </Text>
        <Field
          placeholder="Author’s name"
          value={author}
          maxLength={200}
          onChangeText={setAuthor}
        />
      </View>
      <Text style={ui.label}>Group entries by</Text>
      <View style={[ui.row, { alignItems: 'stretch', gap: 10 }]}>
        {[false, true].map((chapter) => {
          const Icon = chapter ? List : CalendarDays;
          const active = chapters === chapter;
          return (
            <TouchableOpacity
              key={String(chapter)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => setChapters(chapter)}
              style={[styles.option, active && { borderColor: c.forest, backgroundColor: c.mist }]}
            >
              <View style={[ui.row, { justifyContent: 'space-between' }]}>
                <Icon color={c.forest} size={22} />
                <View
                  style={[
                    styles.radio,
                    active && { backgroundColor: c.forest, borderColor: c.forest },
                  ]}
                >
                  {active && <Check size={13} color={c.paper} />}
                </View>
              </View>
              <Text style={ui.label}>{chapter ? 'Chapter' : 'Date'}</Text>
              <Text style={[ui.small, { fontSize: 13, lineHeight: 18 }]}>
                {chapter ? 'Follow the book' : 'Follow your days'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Button
        title="Create journal"
        icon={<BookPlus size={20} color={c.paper} />}
        onPress={create}
        disabled={!title.trim()}
      />
      {cancel && <Button light title="Cancel" onPress={cancel} />}
    </>
  );
}

export function JournalEntries({
  book,
  entries,
  reflect,
  open,
}: {
  book: Book;
  entries: Entry[];
  reflect: () => void;
  open: (entry: Entry) => void;
}) {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const label =
      entry.chapter ||
      new Date(entry.createdAt).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    groups.set(label, [...(groups.get(label) ?? []), entry]);
  }
  return (
    <>
      <Heading>Your journal</Heading>
      <View style={styles.libraryCard}>
        <View style={{ flex: 1 }}>
          <BookInfo book={book} compact>
            <Text style={ui.small}>
              {entries.length} {entries.length === 1 ? 'reflection' : 'reflections'}
            </Text>
          </BookInfo>
        </View>
      </View>
      <Button title="New reflection" icon={<Mic color={c.paper} size={21} />} onPress={reflect} />
      {!groups.size && (
        <View style={[ui.panel, { alignItems: 'center', paddingVertical: 30, gap: 10 }]}>
          <View style={styles.roundIcon}>
            <NotebookText color={c.forest} size={26} />
          </View>
          <Text style={ui.label}>A fresh page</Text>
          <Text style={[ui.body, { textAlign: 'center' }]}>
            Your first reflection will appear here.
          </Text>
        </View>
      )}
      {[...groups].map(([label, group]) => (
        <View key={label} style={{ gap: 8 }}>
          <View style={[ui.row, { gap: 8, marginTop: 6 }]}>
            <CalendarDays color={c.secondary} size={16} />
            <Text style={[ui.small, { flex: 1 }]}>{label}</Text>
            <View style={{ height: 1, backgroundColor: '#DBDCCE', flex: 0.5 }} />
          </View>
          {group.map((entry) => (
            <TouchableOpacity
              key={entry._id}
              accessibilityRole="button"
              onPress={() => open(entry)}
              activeOpacity={0.78}
              style={styles.entryCard}
            >
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[ui.small, { color: c.forest, fontSize: 12 }]}>REFLECTION</Text>
                <Text style={ui.body} numberOfLines={4}>
                  {entry.approved?.note || entry.original}
                </Text>
              </View>
              <ChevronRight size={20} color={c.forest} />
            </TouchableOpacity>
          ))}
        </View>
      ))}
    </>
  );
}

export function Account({
  reader,
  back,
  signOut,
}: {
  reader: Reader;
  back: () => void;
  signOut: () => void;
}) {
  return (
    <>
      <Heading>Account</Heading>
      <View style={[ui.panel, { alignItems: 'center', paddingVertical: 26, gap: 12 }]}>
        <View style={[styles.roundIcon, { width: 76, height: 76, borderRadius: 38 }]}>
          <UserRound color={c.forest} size={35} />
        </View>
        <Text style={[ui.label, { textAlign: 'center' }]}>{reader.email}</Text>
      </View>
      <Button light title="Back" icon={<ArrowLeft color={c.forest} size={20} />} onPress={back} />
      <Button title="Sign out" icon={<LogOut color={c.paper} />} onPress={signOut} />
    </>
  );
}

export function EntryDetails({
  book,
  entry,
  back,
  tab,
}: {
  book: Book;
  entry: Entry;
  back: () => void;
  tab: string;
}) {
  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={back}
        style={[ui.row, { alignSelf: 'flex-start', minHeight: 48 }]}
      >
        <ArrowLeft color={c.forest} size={23} />
        <Text style={ui.label}>Back to {tab}</Text>
      </TouchableOpacity>
      <View style={{ gap: 6 }}>
        <Text style={ui.small}>REFLECTION</Text>
        <Heading>{entry.chapter || book.title}</Heading>
        <Text style={ui.small}>{new Date(entry.createdAt).toLocaleString()}</Text>
      </View>
      {!!entry.approved?.note && (
        <View style={[ui.panel, { backgroundColor: c.mist }]}>
          <Text style={ui.label}>Short note</Text>
          <Copy>{entry.approved.note}</Copy>
        </View>
      )}
      <View style={ui.panel}>
        <View style={ui.row}>
          <NotebookText color={c.forest} size={20} />
          <Text style={ui.label}>My words</Text>
        </View>
        <Copy>{entry.original}</Copy>
      </View>
      {!!entry.passage && (
        <View style={ui.panel}>
          <View style={ui.row}>
            <BookOpen color={c.forest} size={20} />
            <Text style={ui.label}>Passage</Text>
          </View>
          <View style={{ borderLeftWidth: 2, borderLeftColor: c.sage, paddingLeft: 12 }}>
            <Copy>{entry.passage}</Copy>
          </View>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 13,
    justifyContent: 'center',
    backgroundColor: c.forest,
  },
  bookList: { gap: 11 },
  libraryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 19,
    backgroundColor: c.paper,
    padding: 13,
    minHeight: 92,
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  intro: { gap: 8, marginBottom: 6 },
  roundIcon: {
    width: 56,
    height: 56,
    borderRadius: 19,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  option: {
    flex: 1,
    minWidth: 0,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DDDCCE',
    backgroundColor: c.paper,
    gap: 6,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: c.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 17,
    gap: 10,
    borderRadius: 18,
    backgroundColor: c.paper,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
});
