import { journalWarning, applyReflectionChange } from '../shared/reflections';
import { useTourHint } from '../shared/useTourHint';
import { Account } from '../components/Account';
import { Brain } from '../components/Brain';
import { PageGuide } from '../components/PageGuide';
import { useTour } from '../components/tourContext';
import { Connections } from '../components/Connections';
import { Walkthrough, TourProvider, TourControls } from '../components/Walkthrough';
import { useAppLanguage } from '../i18n';
import * as SecureStore from 'expo-secure-store';
import { Check, UserRound, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Text, View } from 'react-native';
import { BookInfo, Brand, Heading, Page, ui, palette as c } from '../components/JournalUI';
import { Recall } from '../components/Recall';
import { Dashboard, Navigation, type Tab } from '../components/JournalHome';
import { CreateBook, EntryDetails, JournalEntries, LibraryShelf } from '../components/LibraryViews';
import { BookSuggestions } from '../components/BookSuggestions';
import { CoverEditor } from '../components/CoverEditor';
import { WordBubble } from '../components/WordBubble';
import { WordLibrary } from '../components/WordLibrary';
import { SectionRise, TactilePress, ToastBanner } from '../components/Motion';
import { AuthView } from '../components/AuthView';
import { Welcome } from '../components/Welcome';
import { Reading } from '../components/Reading';
import {
  ApiError,
  list,
  request,
  type Book,
  type BookCover,
  type BookSuggestion,
  type Entry,
  type Reader,
  type WordEntry,
} from '../services/journal';

const key = 'afterword.session';
type Library = {
  token: string;
  books: Book[];
  reader: Reader;
  book?: Book;
  entries: Entry[];
  words: WordEntry[];
};

async function library(token: string): Promise<Library> {
  const [reader, books, words] = await Promise.all([
    request<Reader>('/me', token),
    list<Book>('/books', token),
    request<WordEntry[]>('/words', token).catch(() => []),
  ]);
  const book = books.find((b) => b._id === reader.currentBook) ?? books[0];
  const entries = book
    ? await list<Entry>('/books/' + book._id + '/items?kind=reflection', token)
    : [];
  return { token, reader, books, book, entries, words };
}

export default function Home() {
  return (
    <TourProvider>
      <ReaderHome />
    </TourProvider>
  );
}
function ReaderHome() {
  const { step, setStep, mark } = useTour();
  const { t } = useAppLanguage();
  const [data, setData] = useState<Library>();
  const [busy, setBusy] = useState(true);
  const [signup, setSignup] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [lookupOpen, setLookupOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('Home');
  const [adding, setAdding] = useState(false);
  const [welcome, setWelcome] = useState(true);
  const [profile, setProfile] = useState(false);
  const [brain, setBrain] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [editingBook, setEditingBook] = useState<Book>();
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [wordLibOpen, setWordLibOpen] = useState(false);
  const [savingCover, setSavingCover] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(message: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  }
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  function go(next: Tab) {
    setStep(-1);
    setBrain(false);
    setRotating(false);
    setProfile(next === 'Account');
    if (next !== 'Account') {
      setTab(next);
      setAdding(false);
    }
  }

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [chapters, setChapters] = useState(false);
  const [cover, setCover] = useState<BookCover>({ color: 'sage', pattern: 'arc' });
  const [mode, setMode] = useState<'direct' | 'guided'>();
  const [connectionsRevision, refreshConnections] = useState(0);
  const [selected, setSelected] = useState<Entry>();
  const book = data?.book;

  const hintScreen =
    !data ||
    busy ||
    tab !== 'Home' ||
    profile ||
    adding ||
    brain ||
    step >= 0 ||
    mode ||
    lookupOpen ||
    wordLibOpen ||
    editingBook ||
    discoverOpen ||
    selected
      ? null
      : book
        ? 'home'
        : 'setup';
  const { message, dismiss, begin, activity, setActive } = useTourHint(hintScreen, t);

  useEffect(() => {
    setActive(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, [setActive]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await SecureStore.deleteItemAsync(key);
        setData(undefined);
      }
      Alert.alert('Journal', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then(async (token) => {
        if (token) {
          setData(await library(token));
          setWelcome(false);
          setSignup(false);
        }
      })
      .catch(async (error) => {
        if (error instanceof ApiError && error.status === 401)
          await SecureStore.deleteItemAsync(key);
        else Alert.alert('Could not open journal', error.message);
      })
      .finally(() => setBusy(false));
  }, []);

  async function enter() {
    const credentials = { email: email.trim(), password };
    if (signup) {
      await request('/auth/register', '', credentials);
      setSignup(false);
    }
    const { token } = await request<{ token: string }>('/auth/login', '', credentials);
    setPassword('');
    setSignup(false);
    await SecureStore.setItemAsync(key, token);
    const loaded = await library(token);
    begin(signup && !loaded.book);
    setData(loaded);
  }

  async function choose(id?: string) {
    if (!data) return;
    if (!id && !title.trim()) return Alert.alert('Enter a book title');
    if (id && id === data.book?._id) return go('Home');
    if (id) await request('/me', data.token, { currentBook: id }, 'PATCH');
    else
      await request('/books', data.token, {
        title,
        author: author.trim() || undefined,
        organization: chapters ? 'chapter' : 'date',
        cover: {
          color: cover.color ?? 'sage',
          pattern: cover.pattern ?? 'arc',
          ...(cover.image ? { image: cover.image } : {}),
        },
      });
    const wasNew = !id;
    setTitle('');
    setAuthor('');
    setCover({ color: 'sage', pattern: 'arc' });
    go('Home');
    setData(await library(data.token));
    if (wasNew) showToast(t('Book journal created', 'डायरी बन गई', 'दैनंदिनी तयार झाली'));
  }

  function deleteBook(target: Book) {
    if (!data || busy) return;
    Alert.alert(t('Delete journal', 'डायरी हटाएँ', 'दैनंदिनी हटवा'), journalWarning(target.title, t), [
      { text: t('Cancel', 'रद्द करें', 'रद्द करा'), style: 'cancel' },
      {
        text: t('Delete', 'हटाएँ', 'हटवा'),
        style: 'destructive',
        onPress: () =>
          void run(async () => {
            await request('/books/' + target._id, data.token, undefined, 'DELETE');
            const remaining = await library(data.token);
            setData(remaining);
            if (!remaining.book || target._id === data.book?._id) go('Home');
            showToast(t('Journal deleted', 'डायरी हटा दी', 'दैनंदिनी हटवली'));
          }),
      },
    ]);
  }

  async function saveBookEdit(
    target: Book,
    patch: { organization: Book['organization']; title: string; author?: string; cover: BookCover },
  ) {
    if (!data) return;
    setSavingCover(true);
    try {
      const updated = await request<Book>(
        '/books/' + target._id,
        data.token,
        {
          organization: patch.organization,
          title: patch.title,
          author: patch.author ?? null,
          cover: {
            color: patch.cover.color ?? 'sage',
            pattern: patch.cover.pattern ?? 'arc',
            image: patch.cover.image ?? null,
          },
        },
        'PATCH',
      );
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          books: prev.books.map((b) => (b._id === updated._id ? updated : b)),
          book: prev.book?._id === updated._id ? updated : prev.book,
        };
      });
      setEditingBook(undefined);
      showToast(t('Journal updated', 'डायरी बदल गई', 'दैनंदिनी बदलली'));
    } catch (error) {
      Alert.alert(
        'Could not update book',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setSavingCover(false);
    }
  }

  async function addSuggestedBook(suggestion: BookSuggestion) {
    if (!data) return;
    const previousBookId = data.book?._id;
    const created = await request<Book>('/books', data.token, {
      title: suggestion.title,
      author: suggestion.author || undefined,
      organization: 'date',
      cover: suggestion.cover ?? { color: 'sage', pattern: 'arc' },
    });
    // Preserve the reader's active book when adding a recommendation for later.
    if (previousBookId) {
      await request('/me', data.token, { currentBook: previousBookId }, 'PATCH').catch(() => {});
    }
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        books: [created, ...prev.books.filter((b) => b._id !== created._id)],
      };
    });
    showToast(`Added “${created.title}”`);
  }

  function submit() {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      Alert.alert('Check your email', 'Enter a valid email address.');
      return;
    }
    if (password.length < 15) {
      Alert.alert('Check your password', 'Use at least 15 characters.');
      return;
    }
    void run(enter);
  }

  if (busy)
    return (
      <Page>
        <Brand />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <ActivityIndicator size="large" color={c.forest} />
          <Text accessibilityLiveRegion="polite" style={ui.body}>
            {t('Opening your journal…', 'डायरी खुल रही है…', 'दैनंदिनी उघडत आहे…')}
          </Text>
        </View>
      </Page>
    );

  if (welcome && !data)
    return (
      <Welcome
        continueReading={(create) => {
          setSignup(create);
          setWelcome(false);
        }}
      />
    );

  if (!data)
    return (
      <AuthView
        signup={signup}
        email={email}
        password={password}
        setEmail={setEmail}
        setPassword={setPassword}
        switchMode={() => setSignup(!signup)}
        submit={submit}
        back={() => setWelcome(true)}
      />
    );

  const creating = adding || !book;
  return (
    <View style={{ flex: 1 }} onTouchStart={activity} onTouchMove={activity}>
      <Page
        screen={profile ? 'profile' : brain ? 'brain' : creating ? 'create' : tab}
        scrollEnabled={!rotating}
        footer={
          book && !adding ? (
            <>
              <TourControls />
              <View pointerEvents={step >= 0 ? 'none' : 'auto'}>
                <Navigation tab={profile ? 'Account' : brain ? 'Journal' : tab} go={go} />
              </View>
            </>
          ) : undefined
        }
      >
        <Brand>
          <View style={[ui.row, { gap: 5 }]}>
            {!brain && (profile || creating || tab !== 'Home') && (
              <PageGuide
                beforeOpen={hintScreen === 'setup' ? dismiss : undefined}
                page={
                  profile
                    ? 'profile'
                    : creating
                      ? 'create'
                      : tab === 'Journal'
                        ? 'journal'
                        : tab === 'Recall'
                          ? 'recall'
                          : 'library'
                }
              />
            )}
            {!profile && !creating && (
              <>
                {!brain && tab === 'Home' && <Walkthrough onOpen={dismiss} />}
                <WordBubble
                  hideButton={!brain && tab === 'Home'}
                  open={lookupOpen}
                  setOpen={setLookupOpen}
                  token={data.token}
                  defaultLanguage={data.reader.language}
                  currentBookId={book?._id}
                  words={data.words}
                  onWordSaved={(entry) => {
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            words: [entry, ...prev.words.filter((w) => w._id !== entry._id)],
                          }
                        : prev,
                    );
                    showToast(`Saved “${entry.word}”`);
                  }}
                  onOpenLibrary={() => setWordLibOpen(true)}
                />
              </>
            )}
            <TactilePress
              accessibilityLabel={t('Profile', 'प्रोफ़ाइल', 'प्रोफाइल')}
              onPress={() => (profile ? setProfile(false) : go('Account'))}
              style={{
                ...mark(6),
                width: 48,
                height: 48,
                backgroundColor: c.mist,
                borderRadius: 24,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <UserRound color={c.forest} size={21} />
            </TactilePress>
          </View>
        </Brand>
        {message && (
          <SectionRise style={{ alignSelf: 'flex-end', maxWidth: 350, width: '100%' }}>
            {/* The 44px headphones sit one gap and a 48px profile button from the right. */}
            <View
              style={{
                position: 'absolute',
                top: -7,
                right: 68,
                width: 14,
                height: 14,
                backgroundColor: c.forest,
                transform: [{ rotate: '45deg' }],
              }}
            />
            <View
              style={[
                ui.row,
                {
                  backgroundColor: c.forest,
                  borderRadius: 16,
                  paddingLeft: 16,
                  paddingVertical: 5,
                  gap: 4,
                },
              ]}
            >
              <Text
                accessibilityLiveRegion="polite"
                style={[ui.small, { color: c.paper, flex: 1 }]}
              >
                {message}
              </Text>
              <TactilePress
                accessibilityLabel={t('Dismiss hint', 'सुझाव हटाएँ', 'सूचना बंद करा')}
                style={{ padding: 13 }}
                onPress={dismiss}
              >
                <X size={18} color={c.paper} />
              </TactilePress>
            </View>
          </SectionRise>
        )}
        {profile ? (
          <Account
            reader={data.reader}
            token={data.token}
            update={(reader) =>
              setData((prev) => (prev?.token === data.token ? { ...prev, reader } : prev))
            }
            back={() => setProfile(false)}
            exit={(revoked) =>
              run(async () => {
                if (!revoked) await request('/auth/logout', data.token, {}, 'POST').catch(() => {});
                setEmail('');
                setPassword('');
                setSignup(false);
                await SecureStore.deleteItemAsync(key);
                setTitle('');
                setAuthor('');
                setCover({ color: 'sage', pattern: 'arc' });
                setSelected(undefined);
                go('Home');
                setData(undefined);
              })
            }
          />
        ) : brain ? (
          <Brain
            token={data.token}
            books={data.books}
            back={() => {
              setBrain(false);
              setRotating(false);
            }}
            lock={setRotating}
          />
        ) : creating ? (
          <CreateBook
            title={title}
            author={author}
            chapters={chapters}
            cover={cover}
            setTitle={setTitle}
            setAuthor={setAuthor}
            setChapters={setChapters}
            setCover={setCover}
            create={() => run(() => choose())}
            cancel={book ? () => setAdding(false) : undefined}
          />
        ) : tab === 'Home' ? (
          <Dashboard
            brain={() => setBrain(true)}
            lookup={() => setLookupOpen(true)}
            book={book}
            count={data.entries.length}
            go={go}
            start={setMode}
            editCover={() => setEditingBook(book)}
          />
        ) : tab === 'Library' ? (
          <LibraryShelf
            books={data.books}
            current={book}
            add={() => setAdding(true)}
            choose={(id) => run(() => choose(id))}
            editBook={setEditingBook}
            deleteBook={deleteBook}
            discover={() => setDiscoverOpen(true)}
          />
        ) : tab === 'Recall' ? (
          <>
            <Heading>{t('Recall', 'दोहराएँ', 'उजळणी')}</Heading>
            <BookInfo book={book} compact onEditCover={() => setEditingBook(book)} />
            <Recall
              key={book._id}
              bookId={book._id}
              token={data.token}
              reflect={() => setMode('direct')}
            />
          </>
        ) : (
          <JournalEntries
            brain={() => setBrain(true)}
            key={book._id + book.organization + (data.entries[0]?._id ?? '')}
            book={book}
            entries={data.entries}
            reflect={() => setMode('direct')}
            open={setSelected}
            editCover={() => setEditingBook(book)}
            deleteBook={() => deleteBook(book)}
            connections={
              <Connections
                key={connectionsRevision}
                openEntry={setSelected}
                token={data.token}
                bookId={book._id}
              />
            }
          />
        )}
        {mode && book && (
          <Reading
            token={data.token}
            book={book}
            guided={mode === 'guided'}
            language={data.reader.language}
            chapters={[
              ...new Set(data.entries.flatMap((entry) => (entry.chapter ? [entry.chapter] : []))),
            ]}
            close={() => setMode(undefined)}
            saved={(entry, language) => {
              setMode(undefined);
              go('Journal');
              setData({
                ...data,
                reader: { ...data.reader, language },
                entries: [entry, ...data.entries.filter((existing) => existing._id !== entry._id)],
              });
              showToast(t('Reflection saved', 'विचार सहेजा गया', 'विचार जतन केला'));
            }}
          />
        )}
        {selected && (
          <EntryDetails
            entry={selected}
            title={
              data.books.find((b) => b._id === selected.book)?.title ??
              t('Journal', 'डायरी', 'दैनंदिनी')
            }
            token={data.token}
            close={() => setSelected(undefined)}
            changed={(updated, message) => {
              setData((prev) => applyReflectionChange(prev, selected, updated));
              refreshConnections((v) => v + 1);
              setSelected(undefined);
              showToast(message);
            }}
          />
        )}
        {editingBook && (
          <CoverEditor
            visible
            editDetails
            saving={savingCover}
            initialOrganization={editingBook.organization}
            initialTitle={editingBook.title}
            initialAuthor={editingBook.author}
            initialCover={editingBook.cover}
            onClose={() => {
              if (!savingCover) setEditingBook(undefined);
            }}
            onSave={(patch) => void saveBookEdit(editingBook, patch)}
          />
        )}
        <BookSuggestions
          visible={discoverOpen}
          token={data.token}
          currentBook={book}
          books={data.books}
          entryCount={data.entries.length}
          language={data.reader.language}
          onClose={() => setDiscoverOpen(false)}
          onAddBook={addSuggestedBook}
        />
      </Page>
      <ToastBanner
        message={toast}
        color={c.forest}
        textColor={c.paper}
        icon={<Check size={16} color={c.sage} strokeWidth={2.5} />}
      />
      <WordLibrary
        visible={wordLibOpen}
        token={data.token}
        words={data.words}
        onClose={() => setWordLibOpen(false)}
        onWordsChange={(next) => setData((prev) => (prev ? { ...prev, words: next } : prev))}
      />
    </View>
  );
}
