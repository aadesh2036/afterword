import { useReflection, type ReflectionProps } from '../shared/useReflection';
import { request } from '../services/journal';
import { MotionModal } from './Motion';
import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useState, type ReactNode } from 'react';
import { localDate } from '../utils/localDate';
import { Alert, Text, TouchableOpacity, View, StyleSheet, FlatList } from 'react-native';
import {
  ArrowLeft,
  BookOpen,
  BookPlus,
  CalendarDays,
  Check,
  ChevronRight,
  ChevronDown,
  List,
  Orbit,
  PenLine,
  Trash2,
  NotebookText,
  Palette,
  Search,
  Sparkles,
  X,
} from 'lucide-react-native';
import { BookCover } from './BookCover';
import { CoverEditor } from './CoverEditor';
import { Page, BookInfo, Button, Copy, Field, Heading, ui, palette as c } from './JournalUI';
import { SectionRise, ShelfSlide, TactilePress } from './Motion';
import type { Book, BookCover as BookCoverData, Entry } from '../services/journal';

function JournalActions({
  edit,
  remove,
  compact = false,
}: {
  edit: () => void;
  remove: () => void;
  compact?: boolean;
}) {
  const { t } = useAppLanguage();
  return (
    <View style={[ui.row, { gap: 4, flexWrap: 'wrap' }]}>
      <TactilePress onPress={edit} style={[styles.journalAction, { backgroundColor: c.mist }]}>
        <PenLine size={16} color={c.forest} />
        <Text style={[ui.small, { color: c.forest }]}>
          {compact ? t('Edit', 'बदलें', 'बदला') : t('Edit journal', 'डायरी बदलें', 'दैनंदिनी बदला')}
        </Text>
      </TactilePress>
      <TactilePress onPress={remove} style={styles.journalAction}>
        <Trash2 size={16} color="#983E30" />
        <Text style={[ui.small, { color: '#983E30' }]}>
          {compact ? t('Delete', 'हटाएँ', 'हटवा') : t('Delete journal', 'डायरी हटाएँ', 'दैनंदिनी हटवा')}
        </Text>
      </TactilePress>
    </View>
  );
}

export function LibraryShelf({
  books,
  current,
  add,
  choose,
  editBook,
  deleteBook,
  discover,
}: {
  books: Book[];
  current: Book;
  add: () => void;
  choose: (id: string) => void;
  editBook: (book: Book) => void;
  deleteBook: (book: Book) => void;
  discover: () => void;
}) {
  const { t } = useAppLanguage();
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
          <Heading>{t('Your library', 'आपकी लाइब्रेरी', 'तुमचे ग्रंथालय')}</Heading>
          <Text style={ui.small}>
            {books.length}{' '}
            {books.length === 1 ? t('book', 'किताब', 'पुस्तक') : t('books', 'किताबें', 'पुस्तके')}
          </Text>
        </View>
        <TactilePress
          accessibilityLabel={t('Add a book', 'किताब जोड़ें', 'पुस्तक जोडा')}
          onPress={add}
          style={styles.add}
        >
          <BookPlus color={c.paper} size={22} />
          <Text style={[ui.label, { color: c.paper, fontSize: 14 }]}>
            {t('Add', 'जोड़ें', 'जोडा')}
          </Text>
        </TactilePress>
      </View>

      <TactilePress
        accessibilityLabel={t(
          'Discover personalized book suggestions',
          'अपने लिए किताबें खोजें',
          'तुमच्यासाठी पुस्तके शोधा',
        )}
        onPress={discover}
        scaleTo={0.98}
        style={styles.discoverBanner}
      >
        <View style={styles.discoverIcon}>
          <Sparkles color={c.paper} size={21} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[ui.label, { color: c.paper, fontSize: 16 }]}>
            {t('Discover your next read', 'अगली किताब खोजें', 'पुढचे पुस्तक शोधा')}
          </Text>
          <Text style={[ui.small, { color: c.mist, fontSize: 13 }]}>
            {t(
              'Based on the books and ideas you save',
              'आपकी किताबों और विचारों के आधार पर',
              'तुमच्या पुस्तकांवर आणि विचारांवर आधारित',
            )}
          </Text>
        </View>
        <ChevronRight color={c.sage} size={20} />
      </TactilePress>

      {books.length >= 3 && (
        <View style={styles.searchWrap}>
          <Field
            value={query}
            onChangeText={setQuery}
            placeholder={t('Search books or authors', 'किताब या लेखक खोजें', 'पुस्तक किंवा लेखक शोधा')}
            style={{ paddingLeft: 44, paddingRight: query ? 44 : 16, minHeight: 48 }}
          />
          <View pointerEvents="none" style={styles.searchIcon}>
            <Search color={c.secondary} size={18} />
          </View>
          {!!query && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('Clear search', 'खोज हटाएँ', 'शोध पुसा')}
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
            <Text style={ui.small}>
              {t('No books found', 'कोई किताब नहीं मिली', 'पुस्तक सापडले नाही')} · {query}
            </Text>
          </View>
        )}
        {visible.map((book, index) => {
          const active = book._id === current._id;
          return (
            <ShelfSlide key={book._id} index={index}>
              <View
                style={[
                  styles.libraryCard,
                  { flexDirection: 'column', alignItems: 'stretch' },
                  active && { backgroundColor: c.mist, borderColor: '#C9D6BD' },
                ]}
              >
                <TactilePress
                  accessibilityState={{ selected: active }}
                  onPress={() => choose(book._id)}
                  scaleTo={0.985}
                  style={ui.row}
                >
                  <View style={{ flex: 1 }}>
                    <BookInfo book={book} compact>
                      {active && (
                        <View style={[ui.row, { gap: 4 }]}>
                          <Check color={c.forest} size={14} />
                          <Text style={[ui.small, { color: c.forest, fontSize: 12 }]}>
                            {t('Currently reading', 'अभी पढ़ रहे हैं', 'सध्या वाचत आहात')}
                          </Text>
                        </View>
                      )}
                    </BookInfo>
                  </View>
                  <ChevronRight size={19} color={c.secondary} />
                </TactilePress>
                <JournalActions
                  compact
                  edit={() => editBook(book)}
                  remove={() => deleteBook(book)}
                />
              </View>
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
  const { t } = useAppLanguage();
  const [pickingCover, setPickingCover] = useState(false);

  return (
    <>
      <SectionRise style={styles.intro}>
        <Heading>{t('Start a book journal', 'किताब की डायरी बनाएँ', 'वाचन डायरी सुरू करा')}</Heading>
        <Copy>
          {t(
            'All you need is a title. You can change the cover anytime.',
            'बस किताब का नाम लिखें। आप कवर कभी भी बदल सकते हैं।',
            'फक्त पुस्तकाचे नाव लिहा. मुखपृष्ठ कधीही बदलता येईल.',
          )}
        </Copy>
      </SectionRise>

      {/* Live interactive cover preview */}
      <SectionRise delay={45}>
        <TactilePress
          accessibilityLabel={t('Customize book cover', 'किताब का कवर बदलें', 'पुस्तकाचे मुखपृष्ठ बदला')}
          onPress={() => setPickingCover(true)}
          scaleTo={0.985}
          style={styles.coverBanner}
        >
          <BookCover
            title={title || t('Your next book', 'आपकी अगली किताब', 'तुमचे पुढचे पुस्तक')}
            author={author}
            cover={cover}
            width={74}
            animate
          />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={ui.label}>{t('Book cover', 'किताब का कवर', 'मुखपृष्ठ')}</Text>
            <Text style={[ui.small, { fontSize: 13, lineHeight: 18 }]}>
              {t(
                'Choose a design or take a photo.',
                'डिज़ाइन चुनें या फ़ोटो लें।',
                'डिझाइन निवडा किंवा फोटो काढा.',
              )}
            </Text>
            <View style={styles.coverPill}>
              <Palette size={15} color={c.forest} />
              <Text style={[ui.label, { fontSize: 13, color: c.forest }]}>
                {t('Customize cover', 'कवर बदलें', 'मुखपृष्ठ बदला')}
              </Text>
            </View>
          </View>
        </TactilePress>
      </SectionRise>

      <SectionRise delay={90} style={{ gap: 14 }}>
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>{t('Book title', 'किताब का नाम', 'पुस्तकाचे नाव')}</Text>
          <Field
            placeholder={t('Title of your book', 'किताब का नाम लिखें', 'पुस्तकाचे नाव लिहा')}
            value={title}
            maxLength={300}
            onChangeText={setTitle}
          />
        </View>
        <View style={{ gap: 8 }}>
          <Text style={ui.label}>
            {t('Author', 'लेखक', 'लेखक')}{' '}
            <Text style={ui.small}>{t('(optional)', '(वैकल्पिक)', '(ऐच्छिक)')}</Text>
          </Text>
          <Field
            placeholder={t('Author’s name', 'लेखक का नाम', 'लेखकाचे नाव')}
            value={author}
            maxLength={200}
            onChangeText={setAuthor}
          />
        </View>
        <Text style={ui.label}>{t('Group entries by', 'प्रविष्टियाँ कैसे रखें', 'नोंदी कशा ठेवायच्या')}</Text>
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
                <Text style={ui.label}>
                  {chapter ? t('Chapter', 'अध्याय', 'प्रकरण') : t('Date', 'तारीख', 'तारीख')}
                </Text>
                <Text style={[ui.small, { fontSize: 13, lineHeight: 18 }]}>
                  {chapter
                    ? t('Follow the book', 'अध्याय के अनुसार', 'प्रकरणानुसार')
                    : t('Follow your days', 'तारीख के अनुसार', 'तारखेनुसार')}
                </Text>
              </TactilePress>
            );
          })}
        </View>
      </SectionRise>

      <SectionRise delay={135} style={{ gap: 10 }}>
        <Button
          title={t('Create journal', 'डायरी बनाएँ', 'डायरी तयार करा')}
          icon={<BookPlus size={20} color={c.paper} />}
          onPress={create}
          disabled={!title.trim()}
        />
        {cancel && <Button light title={t('Cancel', 'रद्द करें', 'रद्द करा')} onPress={cancel} />}
      </SectionRise>

      {pickingCover && (
        <CoverEditor
          visible
          initialTitle={title || t('Your next book', 'आपकी अगली किताब', 'तुमचे पुढचे पुस्तक')}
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

function JournalDate({
  dates,
  onChange,
  value,
}: {
  dates: string[];
  onChange: (date: string) => void;
  value: string;
}) {
  const { t, locale } = useAppLanguage();
  const [show, setShow] = useState(false);
  const [query, setQuery] = useState('');
  const format = (date: string) =>
    new Date(date + 'T12:00:00').toLocaleDateString(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  const filtered = dates.filter((date) =>
    [date, date.split('-').reverse().join('/'), format(date)].some((label) =>
      label.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  const title = t('Find by date', 'तारीख से खोजें', 'तारखेनुसार शोधा');
  return (
    <>
      <View style={ui.row}>
        <TactilePress
          style={[ui.row, { flex: 1, minHeight: 44 }]}
          onPress={() => {
            setQuery('');
            setShow(true);
          }}
        >
          <CalendarDays color={c.forest} size={19} />
          <Text style={ui.label}>{value ? format(value) : title}</Text>
          <ChevronDown color={c.forest} size={18} />
        </TactilePress>
        {!!value && (
          <TactilePress
            onPress={() => onChange('')}
            hitSlop={12}
            accessibilityLabel={t('Clear date', 'तारीख हटाएँ', 'तारीख काढा')}
          >
            <X size={20} color={c.forest} />
          </TactilePress>
        )}
      </View>
      <MotionModal
        visible={show}
        animationType="slide"
        transparent
        onRequestClose={() => setShow(false)}
      >
        <View style={{ flex: 1, backgroundColor: '#12231270', justifyContent: 'flex-end' }}>
          <View style={[ui.panel, { height: '80%', paddingBottom: 36 }]}>
            <View style={ui.row}>
              <Text style={[ui.label, { flex: 1 }]}>{title}</Text>
              <TactilePress
                onPress={() => setShow(false)}
                hitSlop={12}
                accessibilityLabel={t('Close', 'बंद करें', 'बंद करा')}
              >
                <X size={22} color={c.forest} />
              </TactilePress>
            </View>
            <Field
              value={query}
              onChangeText={setQuery}
              placeholder={t(
                'Month, year or DD/MM/YYYY',
                'महीना, साल या DD/MM/YYYY',
                'महिना, वर्ष किंवा DD/MM/YYYY',
              )}
            />
            <FlatList
              data={filtered}
              keyExtractor={(date) => date}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={ui.small}>
                  {t('No entries', 'कोई परिणाम नहीं', 'नोंदी सापडल्या नाहीत')}
                </Text>
              }
              renderItem={({ item }) => (
                <TactilePress
                  onPress={() => {
                    onChange(item);
                    setShow(false);
                  }}
                  style={[ui.row, { minHeight: 54, borderBottomWidth: 1, borderColor: c.line }]}
                >
                  <Text style={[ui.body, { flex: 1 }]}>{format(item)}</Text>
                  {value === item && <Check size={18} color={c.forest} />}
                </TactilePress>
              )}
            />
          </View>
        </View>
      </MotionModal>
    </>
  );
}

export function JournalEntries({
  book,
  entries,
  reflect,
  open,
  editCover,
  deleteBook,
  connections,
  brain,
}: {
  book: Book;
  entries: Entry[];
  reflect: () => void;
  open: (entry: Entry) => void;
  editCover: () => void;
  deleteBook: () => void;
  connections: ReactNode;
  brain: () => void;
}) {
  const { t, locale } = useAppLanguage();
  const [query, setQuery] = useState('');
  const [links, showLinks] = useState(false);
  const [date, setDate] = useState('');
  const [count, setCount] = useState(5);
  const [expanded, setExpanded] = useState<string | null>();
  const trimmed = query.trim().toLowerCase();
  const chapters = book.organization === 'chapter';
  const groups = new Map<string, Entry[]>();
  const dates = new Set<string>();
  for (const entry of entries) {
    const day = localDate(new Date(entry.createdAt));
    dates.add(day);
    if (!chapters && date && day !== date) continue;
    if (
      trimmed &&
      ![entry.approved?.note, entry.original, entry.passage, entry.chapter].some((value) =>
        value?.toLowerCase().includes(trimmed),
      )
    )
      continue;
    const key = chapters ? entry.chapter?.trim() || '' : day;
    const group = groups.get(key) ?? [];
    group.push(entry);
    groups.set(key, group);
  }
  const sections = [...groups.keys()].sort((a, b) =>
    chapters
      ? a && b
        ? a.localeCompare(b, locale, { numeric: true })
        : Number(!a) - Number(!b)
      : b.localeCompare(a),
  );
  const visible = chapters || trimmed || date ? sections : sections.slice(0, count);
  const opened =
    expanded === undefined || (expanded !== null && !groups.has(expanded)) ? visible[0] : expanded;
  return (
    <>
      <Heading>{t('Your journal', 'आपकी डायरी', 'तुमची डायरी')}</Heading>
      <View style={[styles.libraryCard, { flexDirection: 'column', alignItems: 'stretch' }]}>
        <BookInfo book={book} compact>
          <Text style={ui.small}>
            {entries.length}{' '}
            {entries.length === 1
              ? t('reflection', 'विचार', 'विचार')
              : t('reflections', 'विचार', 'विचार')}
          </Text>
        </BookInfo>
        <JournalActions edit={editCover} remove={deleteBook} />
      </View>
      <Button
        title={t('New reflection', 'नया विचार लिखें', 'नवा विचार लिहा')}
        icon={<PenLine color={c.paper} size={21} />}
        onPress={reflect}
      />
      <Button
        title={t('Digital Brain', 'विचारों का नक्शा', 'विचारांचा नकाशा')}
        onPress={brain}
        light
        icon={<Orbit size={21} color={c.forest} />}
      />
      <View style={[ui.row, { backgroundColor: c.mist, borderRadius: 18, padding: 4, gap: 4 }]}>
        {[false, true].map((isLinks) => (
          <TactilePress
            key={String(isLinks)}
            onPress={() => showLinks(isLinks)}
            accessibilityState={{ selected: isLinks === links }}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isLinks === links ? c.paper : 'transparent',
            }}
          >
            <Text style={ui.label}>
              {isLinks ? t('Connections', 'संबंध', 'धागे') : t('Reflections', 'विचार', 'विचार')}
            </Text>
          </TactilePress>
        ))}
      </View>
      {links ? (
        connections
      ) : (
        <>
          {entries.length > 0 && (
            <View style={styles.searchWrap}>
              <Field
                value={query}
                onChangeText={(value) => {
                  setExpanded(undefined);
                  setQuery(value);
                }}
                placeholder={t(
                  'Search reflections or passages',
                  'विचार या अंश खोजें',
                  'विचार किंवा उतारे शोधा',
                )}
                style={{ paddingLeft: 44, paddingRight: query ? 44 : 16, minHeight: 48 }}
              />
              <View pointerEvents="none" style={styles.searchIcon}>
                <Search color={c.secondary} size={18} />
              </View>
              {!!query && (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel={t('Clear search', 'खोज हटाएँ', 'शोध पुसा')}
                  onPress={() => {
                    setExpanded(undefined);
                    setQuery('');
                  }}
                  style={styles.clearIcon}
                >
                  <X color={c.secondary} size={18} />
                </TouchableOpacity>
              )}
            </View>
          )}
          {entries.length > 0 && !chapters && (
            <JournalDate
              dates={[...dates].sort().reverse()}
              value={date}
              onChange={(value) => {
                setDate(value);
                setExpanded(undefined);
              }}
            />
          )}
          {!groups.size && (
            <SectionRise>
              <View style={[ui.panel, { alignItems: 'center', paddingVertical: 30, gap: 10 }]}>
                <View style={styles.roundIcon}>
                  <NotebookText color={c.forest} size={26} />
                </View>
                <Text style={ui.label}>
                  {trimmed
                    ? t('No matching entries', 'कोई परिणाम नहीं', 'नोंदी सापडल्या नाहीत')
                    : t('A fresh page', 'एक नया पन्ना', 'नवे पान')}
                </Text>
                <Text style={[ui.body, { textAlign: 'center' }]}>
                  {trimmed
                    ? t(
                        'Try a different keyword or clear the search.',
                        'दूसरा शब्द खोजें या खोज हटाएँ।',
                        'दुसरा शब्द शोधा किंवा शोध पुसा.',
                      )
                    : t(
                        'Your first reflection will appear here.',
                        'आपका पहला विचार यहाँ दिखेगा।',
                        'तुमचा पहिला विचार येथे दिसेल.',
                      )}
                </Text>
              </View>
            </SectionRise>
          )}
          {visible.map((key) => {
            const group = groups.get(key)!;
            const label = chapters
              ? key || t('No chapter', 'बिना अध्याय', 'प्रकरण नाही')
              : new Date(key + 'T12:00:00').toLocaleDateString(locale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                });
            const expanded = opened === key;
            const Symbol = chapters ? BookOpen : CalendarDays;
            const Arrow = expanded ? ChevronDown : ChevronRight;
            return (
              <View key={key} style={{ gap: 8 }}>
                <TactilePress
                  accessibilityState={{ expanded }}
                  onPress={() => setExpanded(expanded ? null : key)}
                  style={[
                    ui.row,
                    {
                      backgroundColor: expanded ? c.mist : c.paper,
                      minHeight: 56,
                      padding: 14,
                      borderRadius: 16,
                    },
                  ]}
                >
                  <Symbol color={c.forest} size={19} />
                  <Text style={[ui.label, { flex: 1 }]}>{label}</Text>
                  <Text style={ui.small}>{group.length}</Text>
                  <Arrow color={c.forest} size={19} />
                </TactilePress>
                {expanded &&
                  group.map((entry) => (
                    <TactilePress
                      key={entry._id}
                      onPress={() => open(entry)}
                      scaleTo={0.985}
                      style={[styles.entryCard, { marginLeft: 14 }]}
                    >
                      <View style={{ flex: 1, gap: 6 }}>
                        <Text style={ui.eyebrow}>
                          {new Date(entry.createdAt).toLocaleString(locale, {
                            ...(chapters && { month: 'short', day: 'numeric' }),
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </Text>
                        <Text style={ui.prose} numberOfLines={3}>
                          {entry.approved?.note || entry.original}
                        </Text>
                      </View>
                      <ChevronRight size={20} color={c.forest} />
                    </TactilePress>
                  ))}
              </View>
            );
          })}
          {visible.length < sections.length && (
            <Button
              light
              title={t('Older dates', 'पुरानी तारीखें', 'जुन्या तारखा')}
              onPress={() => setCount((n) => n + 5)}
            />
          )}
        </>
      )}
    </>
  );
}

export function EntryDetails(props: ReflectionProps) {
  const { entry, title, close } = props;
  const { t, locale } = useAppLanguage();
  const { labels, editing, toggleEdit, busy, fields, canSave, submit, conflict, error } =
    useReflection(props, request, t);
  function back() {
    if (busy) return;
    if (editing) toggleEdit();
    else close();
  }
  function remove() {
    Alert.alert(labels.remove, labels.warning, [
      { text: labels.cancel, style: 'cancel' },
      {
        text: t('Delete', 'हटाएँ', 'हटवा'),
        style: 'destructive',
        onPress: () => void submit('DELETE'),
      },
    ]);
  }
  return (
    <MotionModal animationType="slide" onRequestClose={back}>
      <Page screen={editing ? 'edit' : 'read'}>
        <View style={[ui.row, { justifyContent: 'space-between' }]}>
          <TactilePress
            onPress={back}
            disabled={busy}
            style={[ui.row, { minHeight: 48, paddingRight: 10 }]}
          >
            <ArrowLeft color={c.forest} size={23} />
            <Text style={ui.label}>{editing ? labels.cancel : t('Back', 'वापस', 'मागे')}</Text>
          </TactilePress>
          <PageGuide page="entry" />
        </View>
        <SectionRise style={{ gap: 6 }}>
          <Text style={ui.eyebrow}>
            {editing ? labels.edit : t('Reflection', 'विचार', 'विचार')}
          </Text>
          <Heading>{entry.chapter || title}</Heading>
          <Text style={ui.small}>{new Date(entry.createdAt).toLocaleString(locale)}</Text>
        </SectionRise>
        {editing ? (
          <>
            {fields.map(({ key, label, value, maxLength, change }) => (
              <View key={key} style={{ gap: 6 }}>
                <Text style={ui.label}>{label}</Text>
                <Field
                  accessibilityLabel={label}
                  multiline={key !== 'chapter'}
                  editable={!busy}
                  maxLength={maxLength}
                  value={value}
                  onChangeText={change}
                />
              </View>
            ))}
            <Text style={ui.small}>{labels.hint}</Text>
            {!!error && (
              <Text accessibilityRole="alert" style={[ui.body, { color: '#983E30' }]}>
                {error}
              </Text>
            )}
            {conflict ? (
              <Button title={labels.refresh} disabled={busy} onPress={() => void submit('GET')} />
            ) : (
              <Button title={labels.save} disabled={!canSave} onPress={() => void submit('PUT')} />
            )}
          </>
        ) : (
          <>
            <View style={[ui.row, { flexWrap: 'wrap', gap: 4 }]}>
              <TactilePress
                disabled={busy}
                onPress={toggleEdit}
                style={[styles.journalAction, { backgroundColor: c.mist }]}
              >
                <PenLine size={16} color={c.forest} />
                <Text style={[ui.small, { color: c.forest }]}>{labels.edit}</Text>
              </TactilePress>
              <TactilePress disabled={busy} onPress={remove} style={styles.journalAction}>
                <Trash2 size={16} color="#983E30" />
                <Text style={[ui.small, { color: '#983E30' }]}>{labels.remove}</Text>
              </TactilePress>
            </View>
            {!!error && (
              <Text accessibilityRole="alert" style={[ui.body, { color: '#983E30' }]}>
                {error}
              </Text>
            )}
            {!!entry.approved?.note && (
              <SectionRise delay={50}>
                <View style={[ui.panel, { backgroundColor: c.mist }]}>
                  <Text style={ui.label}>{t('My reflection', 'मेरा विचार', 'माझा विचार')}</Text>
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
                    <Text style={ui.label}>{t('My words', 'मेरे शब्द', 'माझे शब्द')}</Text>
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
                    <Text style={ui.label}>{t('Passage', 'अंश', 'उतारा')}</Text>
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
        )}
      </Page>
    </MotionModal>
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
  journalAction: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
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
