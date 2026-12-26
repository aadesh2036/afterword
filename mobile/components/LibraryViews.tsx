import { useState } from 'react';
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
  PenLine,
  NotebookText,
  Palette,
  Search,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react-native';
import { BookCover } from './BookCover';
import { CoverEditor } from './CoverEditor';
import { BookInfo, Button, Copy, Field, Heading, ui, palette as c } from './JournalUI';
import { SectionRise, ShelfSlide, TactilePress } from './Motion';
import type { Book, BookCover as BookCoverData, Entry, Reader } from '../services/journal';

export function LibraryShelf({
  books,
  current,
  add,
  choose,
  editBook,
  discover,
}: {
  books: Book[];
  current: Book;
  add: () => void;
  choose: (id: string) => void;
  editBook: (book: Book) => void;
  discover: () => void;
}) {
  const [query, setQuery] = useState('');
  const trimmed = query.trim().toLowerCase();
  const visible = trimmed
    ? books.filter(
        (b) =>
          b.title.toLowerCase().includes(trimmed) ||
          (b.author ?? '').toLowerCase().includes(trimmed),
      )
    : books;

  return (
    <>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 3 }}>
          <Heading>Your library</Heading>
          <Text style={ui.small}>
            {books.length} {books.length === 1 ? 'book' : 'books'}
          </Text>
        </View>
        <TactilePress accessibilityLabel="Add a book" onPress={add} style={styles.add}>
          <BookPlus color={c.paper} size={22} />
          <Text style={[ui.label, { color: c.paper, fontSize: 14 }]}>Add</Text>
        </TactilePress>
      </View>

      <TactilePress
        accessibilityLabel="Discover personalized book suggestions"
        onPress={discover}
        scaleTo={0.98}
        style={styles.discoverBanner}
      >
        <View style={styles.discoverIcon}>
          <Sparkles color={c.paper} size={21} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[ui.label, { color: c.paper, fontSize: 16 }]}>Discover your next read</Text>
          <Text style={[ui.small, { color: c.mist, fontSize: 13 }]}>
            Based on the books and ideas you save
          </Text>
        </View>
        <ChevronRight color={c.sage} size={20} />
      </TactilePress>

      {books.length >= 3 && (
        <View style={styles.searchWrap}>
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder="Search books or authors"
            style={{ paddingLeft: 44, paddingRight: query ? 44 : 16, minHeight: 48 }}
          />
          <View pointerEvents="none" style={styles.searchIcon}>
            <Search color={c.secondary} size={18} />
          </View>
          {!!query && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              style={styles.clearIcon}
            >
              <X color={c.secondary} size={18} />
            </TouchableOpacity>
          )}
        </View>
      )}

      <View style={styles.bookList}>
        {!visible.length && (
          <View style={[ui.panel, { alignItems: 'center', paddingVertical: 26 }]}>
            <Text style={ui.small}>No books match “{query}”.</Text>
          </View>
        )}
        {visible.map((book, index) => {
          const active = book._id === current._id;
          return (
            <ShelfSlide key={book._id} index={index}>
              <TactilePress
                accessibilityState={{ selected: active }}
                onPress={() => choose(book._id)}
                scaleTo={0.985}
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
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={`Edit cover and details for ${book.title}`}
                  onPress={() => editBook(book)}
                  hitSlop={6}
                  style={styles.editBtn}
                >
                  <Palette size={19} color={c.forest} />
                </TouchableOpacity>
                <ChevronRight size={19} color={c.secondary} />
              </TactilePress>
            </ShelfSlide>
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
  cover,
  setTitle,
  setAuthor,
  setChapters,
  setCover,
  create,
  cancel,
}: {
  title: string;
  author: string;
  chapters: boolean;
  cover: BookCoverData;
  setTitle: (value: string) => void;
  setAuthor: (value: string) => void;
  setChapters: (value: boolean) => void;
  setCover: (value: BookCoverData) => void;
  create: () => void;
  cancel?: () => void;
}) {
  const [pickingCover, setPickingCover] = useState(false);

  return (
    <>
      <SectionRise style={styles.intro}>
        <Heading>Start a book journal</Heading>
        <Copy>All you need is a title. You can change the cover anytime.</Copy>
      </SectionRise>

      {/* Live interactive cover preview */}
      <SectionRise delay={45}>
        <TactilePress
          accessibilityLabel="Customize book cover"
          onPress={() => setPickingCover(true)}
          scaleTo={0.985}
          style={styles.coverBanner}
        >
          <BookCover
            title={title || 'Your next book'}
            author={author}
            cover={cover}
            width={74}
            animate
          />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={ui.label}>Book cover</Text>
            <Text style={[ui.small, { fontSize: 13, lineHeight: 18 }]}>
              Choose a design or take a photo.
            </Text>
            <View style={styles.coverPill}>
              <Palette size={15} color={c.forest} />
              <Text style={[ui.label, { fontSize: 13, color: c.forest }]}>Customize cover</Text>
            </View>
          </View>
        </TactilePress>
      </SectionRise>

      <SectionRise delay={90} style={{ gap: 14 }}>
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>Book title</Text>
          <Field
            placeholder="Title of your book"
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
              <TactilePress
                key={String(chapter)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setChapters(chapter)}
                scaleTo={0.96}
                style={[
                  styles.option,
                  active && { borderColor: c.forest, backgroundColor: c.mist },
                ]}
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
              </TactilePress>
            );
          })}
        </View>
      </SectionRise>

      <SectionRise delay={135} style={{ gap: 10 }}>
        <Button
          title="Create journal"
          icon={<BookPlus size={20} color={c.paper} />}
          onPress={create}
          disabled={!title.trim()}
        />
        {cancel && <Button light title="Cancel" onPress={cancel} />}
      </SectionRise>

      {pickingCover && (
        <CoverEditor
          visible
          initialTitle={title || 'Your next book'}
          initialAuthor={author}
          initialCover={cover}
          onClose={() => setPickingCover(false)}
          onSave={({ cover: nextCover }) => {
            setCover(nextCover);
            setPickingCover(false);
          }}
        />
      )}
    </>
  );
}

export function JournalEntries({
  book,
  entries,
  reflect,
  open,
  editCover,
}: {
  book: Book;
  entries: Entry[];
  reflect: () => void;
  open: (entry: Entry) => void;
  editCover?: () => void;
}) {
  const [query, setQuery] = useState('');
  const trimmed = query.trim().toLowerCase();
  const filtered = trimmed
    ? entries.filter((entry) =>
        [entry.approved?.note, entry.original, entry.passage, entry.chapter]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(trimmed),
      )
    : entries;

  const groups = new Map<string, Entry[]>();
  for (const entry of filtered) {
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
          <BookInfo book={book} compact onEditCover={editCover}>
            <Text style={ui.small}>
              {entries.length} {entries.length === 1 ? 'reflection' : 'reflections'}
            </Text>
          </BookInfo>
        </View>
      </View>
      <Button
        title="New reflection"
        icon={<PenLine color={c.paper} size={21} />}
        onPress={reflect}
      />
      {entries.length >= 3 && (
        <View style={styles.searchWrap}>
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder="Search reflections or passages"
            style={{ paddingLeft: 44, paddingRight: query ? 44 : 16, minHeight: 48 }}
          />
          <View pointerEvents="none" style={styles.searchIcon}>
            <Search color={c.secondary} size={18} />
          </View>
          {!!query && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setQuery('')}
              style={styles.clearIcon}
            >
              <X color={c.secondary} size={18} />
            </TouchableOpacity>
          )}
        </View>
      )}
      {!groups.size && (
        <SectionRise>
          <View style={[ui.panel, { alignItems: 'center', paddingVertical: 30, gap: 10 }]}>
            <View style={styles.roundIcon}>
              <NotebookText color={c.forest} size={26} />
            </View>
            <Text style={ui.label}>{trimmed ? 'No matching entries' : 'A fresh page'}</Text>
            <Text style={[ui.body, { textAlign: 'center' }]}>
              {trimmed
                ? 'Try a different keyword or clear the search.'
                : 'Your first reflection will appear here.'}
            </Text>
          </View>
        </SectionRise>
      )}
      {[...groups].map(([label, group], groupIndex) => (
        <View key={label} style={{ gap: 8 }}>
          <View style={[ui.row, { gap: 8, marginTop: 6 }]}>
            <CalendarDays color={c.secondary} size={16} />
            <Text style={[ui.small, { flex: 1 }]}>{label}</Text>
            <View style={{ height: 1, backgroundColor: '#DBDCCE', flex: 0.5 }} />
          </View>
          {group.map((entry, idx) => (
            <ShelfSlide key={entry._id} index={groupIndex + idx}>
              <TactilePress onPress={() => open(entry)} scaleTo={0.985} style={styles.entryCard}>
                <View style={{ flex: 1, gap: 8 }}>
                  <Text style={ui.eyebrow}>
                    {new Date(entry.createdAt).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </Text>
                  <Text style={ui.prose} numberOfLines={4}>
                    {entry.approved?.note || entry.original}
                  </Text>
                </View>
                <ChevronRight size={20} color={c.forest} />
              </TactilePress>
            </ShelfSlide>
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
      <SectionRise>
        <View style={[ui.panel, { alignItems: 'center', paddingVertical: 26, gap: 12 }]}>
          <View style={[styles.roundIcon, { width: 76, height: 76, borderRadius: 38 }]}>
            <UserRound color={c.forest} size={35} />
          </View>
          <Text style={[ui.label, { textAlign: 'center' }]}>{reader.email}</Text>
        </View>
      </SectionRise>
      <SectionRise delay={60} style={{ gap: 10 }}>
        <Button light title="Back" icon={<ArrowLeft color={c.forest} size={20} />} onPress={back} />
        <Button title="Sign out" icon={<LogOut color={c.paper} />} onPress={signOut} />
      </SectionRise>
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
      <TactilePress
        onPress={back}
        style={[ui.row, { alignSelf: 'flex-start', minHeight: 48, paddingRight: 10 }]}
      >
        <ArrowLeft color={c.forest} size={23} />
        <Text style={ui.label}>Back to {tab}</Text>
      </TactilePress>
      <SectionRise style={{ gap: 6 }}>
        <Text style={ui.eyebrow}>Reflection</Text>
        <Heading>{entry.chapter || book.title}</Heading>
        <Text style={ui.small}>{new Date(entry.createdAt).toLocaleString()}</Text>
      </SectionRise>
      {!!entry.approved?.note && (
        <SectionRise delay={50}>
          <View style={[ui.panel, { backgroundColor: c.mist }]}>
            <Text style={ui.label}>My reflection</Text>
            <Text selectable style={ui.prose}>
              {entry.approved.note}
            </Text>
          </View>
        </SectionRise>
      )}
      {entry.original !== entry.approved?.note && (
        <SectionRise delay={95}>
          <View style={ui.panel}>
            <View style={ui.row}>
              <NotebookText color={c.forest} size={20} />
              <Text style={ui.label}>My words</Text>
            </View>
            <Text selectable style={ui.prose}>
              {entry.original}
            </Text>
          </View>
        </SectionRise>
      )}
      {!!entry.passage && (
        <SectionRise delay={135}>
          <View style={ui.panel}>
            <View style={ui.row}>
              <BookOpen color={c.forest} size={20} />
              <Text style={ui.label}>Passage</Text>
            </View>
            <View style={{ borderLeftWidth: 2, borderLeftColor: c.sage, paddingLeft: 12 }}>
              <Text selectable style={ui.prose}>
                {entry.passage}
              </Text>
            </View>
          </View>
        </SectionRise>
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
  searchWrap: { justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 15 },
  clearIcon: {
    position: 'absolute',
    right: 4,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookList: { gap: 11 },
  libraryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 19,
    backgroundColor: c.paper,
    padding: 13,
    minHeight: 92,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  editBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: c.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discoverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    backgroundColor: c.forest,
    padding: 14,
  },
  discoverIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 14,
    borderRadius: 20,
    backgroundColor: '#FFF0D9',
    borderWidth: 1,
    borderColor: '#E2DED0',
  },
  coverPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
    backgroundColor: c.mist,
    marginTop: 2,
  },
  intro: { gap: 6, marginBottom: 2 },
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
