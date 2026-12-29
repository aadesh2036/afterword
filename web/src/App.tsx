import { useTourHint } from '../../mobile/shared/useTourHint';
import { Account } from './components/Account';
import { Brain } from './components/Brain';
import { PageGuide } from './components/PageGuide';
import { JournalView } from './components/JournalView';
import { RecallView } from './components/RecallView';
import { Walkthrough } from './components/Walkthrough';
import { useAppLanguage } from './i18n';
import { Brand } from './components/Brand';
import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  BookPlus,
  CalendarDays,
  Check,
  Home,
  List,
  Orbit,
  NotebookText,
  Palette,
  History,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  ApiError,
  listAll,
  request,
  type Book,
  type BookSuggestion,
  type Entry,
  type Reader,
  type WordEntry,
} from './lib/api';
import type { BookCoverData } from './lib/covers';
import { BookCover } from './components/BookCover';
import { CoverEditorModal } from './components/CoverEditorModal';
import { DiscoverModal } from './components/DiscoverModal';
import { Dashboard, LibraryView } from './components/MainViews';
import { ReadingModal } from './components/ReadingModal';
import { WelcomeAuth } from './components/WelcomeAuth';
import { WordBubble, WordLibraryModal } from './components/WordTools';

const TOKEN_KEY = 'afterword.web.session';
type Tab = 'Home' | 'Library' | 'Journal' | 'Recall' | 'Account' | 'Brain';
type LibraryState = {
  token: string;
  reader: Reader;
  books: Book[];
  book?: Book;
  entries: Entry[];
  words: WordEntry[];
};

async function loadLibrary(token: string): Promise<LibraryState> {
  const [reader, books, words] = await Promise.all([
    request<Reader>('/me', token),
    listAll<Book>('/books', token),
    request<WordEntry[]>('/words', token).catch(() => []),
  ]);
  const book = books.find((b) => b._id === reader.currentBook) ?? books[0];
  const entries = book
    ? await listAll<Entry>(`/books/${book._id}/items?kind=reflection`, token)
    : [];
  return { token, reader, books, book, entries, words };
}

export function App() {
  const { t } = useAppLanguage();
  const tabNames = {
    Account: t('Account', 'खाता', 'खाते'),
    Brain: t('Digital Brain', 'विचारों का नक्शा', 'विचारांचा नकाशा'),
    Home: t('Home', 'होम', 'मुख्य पान'),
    Journal: t('Journal', 'डायरी', 'दैनंदिनी'),
    Recall: t('Recall', 'दोहराएँ', 'उजळणी'),
    Library: t('Library', 'पुस्तकालय', 'ग्रंथालय'),
  };
  const [data, setData] = useState<LibraryState>();
  const [booting, setBooting] = useState(true);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('Home');
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<'guided' | 'direct'>();
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book>();
  const [selectedEntry, setSelectedEntry] = useState<Entry>();
  const previousTab = useRef<Tab>('Home');
  const [toast, setToast] = useState('');
  const [notice, setNotice] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);

  // Create book form state
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newOrg, setNewOrg] = useState<'date' | 'chapter'>('date');
  const [newCover, setNewCover] = useState<BookCoverData>({ color: 'sage', pattern: 'arc' });
  const [pickingNewCover, setPickingNewCover] = useState(false);
  const [busy, setBusy] = useState(false);

  const hintScreen =
    !data ||
    tab !== 'Home' ||
    creating ||
    mode ||
    lookupOpen ||
    discoverOpen ||
    wordsOpen ||
    editingBook ||
    selectedEntry ||
    pickingNewCover ||
    busy
      ? null
      : data.book
        ? 'home'
        : 'setup';
  const { message, dismiss, begin, activity, setActive } = useTourHint(hintScreen, t);

  useEffect(() => {
    const visibility = () => setActive(!document.hidden && window.scrollY < 24);
    const scroll = () => {
      activity();
      visibility();
    };
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'input'];
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('scroll', scroll);
    for (const event of events) window.addEventListener(event, activity, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('scroll', scroll);
      for (const event of events) window.removeEventListener(event, activity);
    };
  }, [activity, setActive]);

  function showToast(msg: string) {
    window.clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setBooting(false);
      return;
    }
    loadLibrary(token)
      .then(setData)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) localStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => setBooting(false));
  }, []);

  async function onAuthenticated(token: string, signup: boolean) {
    localStorage.setItem(TOKEN_KEY, token);
    const library = await loadLibrary(token);
    if (signup) window.scrollTo(0, 0);
    begin(signup && !library.book);
    setData(library);
    go('Home');
  }

  async function signOut(revoked: boolean) {
    if (!data) return;
    if (!revoked) await request('/auth/logout', data.token, {}, 'POST').catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
    setData(undefined);
    go('Home');
    setNewTitle('');
    setNewAuthor('');
    setNewOrg('date');
    setNewCover({ color: 'sage', pattern: 'arc' });
    setToast('');
    setNotice('');
  }

  function go(next: Tab) {
    if (tab !== 'Account' && tab !== 'Brain') previousTab.current = tab;
    setCreating(false);
    setTab(next);
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, creating]);

  async function selectBook(id: string) {
    if (!data || busy) return;
    if (id === data.book?._id) return go('Home');
    setBusy(true);
    setNotice('');
    try {
      await request('/me', data.token, { currentBook: id }, 'PATCH');
      setData(await loadLibrary(data.token));
      setTab('Home');
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not update your library. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function createBook(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !newTitle.trim()) return;
    setBusy(true);
    setNotice('');
    try {
      await request('/books', data.token, {
        title: newTitle.trim(),
        author: newAuthor.trim() || undefined,
        organization: newOrg,
        cover: {
          color: newCover.color ?? 'sage',
          pattern: newCover.pattern ?? 'arc',
          ...(newCover.image ? { image: newCover.image } : {}),
        },
      });
      setNewTitle('');
      setNewAuthor('');
      setNewCover({ color: 'sage', pattern: 'arc' });
      setCreating(false);
      setData(await loadLibrary(data.token));
      setTab('Home');
      if (!data.book) window.scrollTo(0, 0);
      showToast(t('Book journal created', 'डायरी बन गई', 'दैनंदिनी तयार झाली'));
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not update your library. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveBookEdit(
    target: Book,
    patch: { title: string; author?: string; cover: BookCoverData },
  ) {
    if (!data) return;
    setBusy(true);
    setNotice('');
    try {
      const updated = await request<Book>(
        `/books/${target._id}`,
        data.token,
        {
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
      setData((prev) =>
        prev
          ? {
              ...prev,
              books: prev.books.map((b) => (b._id === updated._id ? updated : b)),
              book: prev.book?._id === updated._id ? updated : prev.book,
            }
          : prev,
      );
      setEditingBook(undefined);
      showToast(t('Book cover updated', 'कवर बदल गया', 'मुखपृष्ठ बदलले'));
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not update your library. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteBook(target: Book) {
    if (
      !data ||
      !window.confirm(
        t(
          `Delete “${target.title}” and all its reflections?`,
          `“${target.title}” और इसके सभी विचार हटाएँ?`,
          `“${target.title}” आणि त्यातील सर्व विचार हटवायचे?`,
        ),
      )
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      await request(`/books/${target._id}`, data.token, undefined, 'DELETE');
      setData(await loadLibrary(data.token));
      showToast(t('Book deleted', 'किताब हटा दी', 'पुस्तक हटवले'));
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not update your library. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteEntry(entry: Entry) {
    if (
      !data?.book ||
      !window.confirm(
        t(
          'Delete this reflection permanently?',
          'यह विचार हमेशा के लिए हटाएँ?',
          'हा विचार कायमचा हटवायचा?',
        ),
      )
    )
      return;
    try {
      await request(`/books/${data.book._id}/items/${entry._id}`, data.token, undefined, 'DELETE');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not delete this reflection.');
      return;
    }
    setData((prev) =>
      prev ? { ...prev, entries: prev.entries.filter((e) => e._id !== entry._id) } : prev,
    );
    setSelectedEntry(undefined);
    showToast(t('Reflection deleted', 'विचार हटा दिया', 'विचार हटवला'));
  }

  async function addSuggestedBook(s: BookSuggestion) {
    if (!data) return;
    const prevId = data.book?._id;
    const created = await request<Book>('/books', data.token, {
      title: s.title,
      author: s.author || undefined,
      organization: 'date',
      cover: s.cover ?? { color: 'sage', pattern: 'arc' },
    });
    if (prevId) {
      await request('/me', data.token, { currentBook: prevId }, 'PATCH').catch(() => {});
    }
    setData((prev) =>
      prev
        ? { ...prev, books: [created, ...prev.books.filter((b) => b._id !== created._id)] }
        : prev,
    );
    showToast(`Added “${created.title}”`);
  }

  if (booting) {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center gap-3">
        <img src="/afterword-icon.png" alt="afterword." className="h-14 w-14 animate-pulse" />
        <p className="text-muted font-bold">
          {t('Opening your journal…', 'डायरी खुल रही है…', 'दैनंदिनी उघडत आहे…')}
        </p>
      </div>
    );
  }

  if (!data) return <WelcomeAuth onAuthenticated={onAuthenticated} />;

  const book = data.book;
  const showCreate = creating || !book;
  const navItems: { id: Tab; icon: typeof Home }[] = [
    { id: 'Home', icon: Home },
    { id: 'Journal', icon: NotebookText },
    { id: 'Recall', icon: History },
    { id: 'Library', icon: BookOpen },
    { id: 'Account', icon: UserRound },
  ];

  return (
    <div className="min-h-screen bg-paper">
      <header className="site-bar">
        <div className="flex items-center justify-between gap-2 max-w-6xl mx-auto">
          <button aria-label="afterword. Home" onClick={() => go('Home')}>
            <Brand />
          </button>
          {book && (
            <nav className="hidden md:flex items-center gap-1">
              {navItems
                .filter((item) => item.id !== 'Account')
                .map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => go(id)}
                    aria-current={
                      !creating && (tab === id || (tab === 'Brain' && id === 'Journal'))
                        ? 'page'
                        : undefined
                    }
                  >
                    <Icon size={18} />
                    {tabNames[id]}
                  </button>
                ))}
            </nav>
          )}
          <div className="flex gap-2 items-center">
            <div className={message ? 'tour-anchor' : 'contents'}>
              {tab === 'Account' ? (
                <PageGuide page="profile" />
              ) : tab === 'Brain' ? null : !showCreate && tab === 'Home' ? (
                <Walkthrough onOpen={dismiss} />
              ) : (
                <PageGuide
                  beforeOpen={hintScreen === 'setup' ? dismiss : undefined}
                  page={
                    showCreate
                      ? 'create'
                      : tab === 'Library'
                        ? 'library'
                        : tab === 'Recall'
                          ? 'recall'
                          : 'journal'
                  }
                />
              )}
            </div>
            {book && (
              <>
                <WordBubble
                  hideButton={tab === 'Home' || tab === 'Account'}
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
                  onOpenLibrary={() => setWordsOpen(true)}
                />
              </>
            )}
            <button
              type="button"
              onClick={() => go('Account')}
              aria-current={tab === 'Account' ? 'page' : undefined}
              className={`account-tab h-11 min-w-11 rounded-full bg-mist ${showCreate ? 'flex' : 'hidden md:flex'} items-center justify-center gap-2 text-forest aria-[current]:bg-forest aria-[current]:text-ivory`}
              aria-label={t('Account', 'खाता', 'खाते')}
            >
              <UserRound size={20} />
              <span className="hidden lg:inline font-bold">{tabNames.Account}</span>
            </button>
          </div>
        </div>
        {message && (
          <div className="max-w-6xl mx-auto flex justify-end">
            <div className="tour-tip animate-rise">
              <span role="status">{message}</span>
              <button
                type="button"
                aria-label={t('Dismiss hint', 'सुझाव हटाएँ', 'सूचना बंद करा')}
                onClick={dismiss}
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}
      </header>
      <main className="w-full max-w-6xl mx-auto px-4 sm:px-8 pt-5 md:pt-9 pb-28 md:pb-12">
        {tab === 'Account' ? (
          <Account
            reader={data.reader}
            token={data.token}
            update={(reader) =>
              setData((prev) => (prev?.token === data.token ? { ...prev, reader } : prev))
            }
            exit={signOut}
            back={() => go(previousTab.current)}
          />
        ) : tab === 'Brain' && book ? (
          <Brain token={data.token} books={data.books} back={() => go(previousTab.current)} />
        ) : showCreate ? (
          <form onSubmit={createBook} className="new-book animate-rise max-w-xl mx-auto space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-ink">
                {t('Start a book journal', 'किताब की डायरी शुरू करें', 'पुस्तकाची दैनंदिनी सुरू करा')}
              </h1>
              <p className="text-muted mt-1">
                {t(
                  'All you need is a title. You can change the cover anytime.',
                  'बस नाम लिखें। कवर कभी भी बदल सकते हैं।',
                  'फक्त नाव लिहा. मुखपृष्ठ कधीही बदलता येईल.',
                )}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPickingNewCover(true)}
              className="cover-preview w-full rounded-[20px] p-5 flex items-center gap-5 text-left hover:bg-white transition"
            >
              <BookCover
                title={newTitle || t('Your next book', 'आपकी अगली किताब', 'तुमचं पुढचं पुस्तक')}
                author={newAuthor}
                cover={newCover}
                width={72}
              />
              <div className="flex-1 space-y-1.5">
                <span className="font-bold text-ink block">
                  {t('Book cover', 'किताब का कवर', 'मुखपृष्ठ')}
                </span>
                <span className="text-xs text-muted block">
                  {t(
                    'Choose a design or upload a photo.',
                    'डिज़ाइन चुनें या फ़ोटो लगाएँ।',
                    'रचना निवडा किंवा फोटो वापरा.',
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-mist px-3 py-1.5 text-xs font-bold text-forest mt-1">
                  <Palette className="h-3.5 w-3.5" />{' '}
                  {t('Customize cover', 'कवर बदलें', 'मुखपृष्ठ बदला')}
                </span>
              </div>
            </button>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-ink" htmlFor="title">
                {t('Book title', 'किताब का नाम', 'पुस्तकाचे नाव')}
              </label>
              <input
                required
                id="title"
                maxLength={300}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Atomic Habits"
                className="w-full h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-ink" htmlFor="author">
                {t('Author', 'लेखक', 'लेखक')}{' '}
                <span className="font-normal text-muted">
                  {t('(optional)', '(वैकल्पिक)', '(ऐच्छिक)')}
                </span>
              </label>
              <input
                id="author"
                maxLength={200}
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder={t('Author’s name', 'लेखक का नाम', 'लेखकाचे नाव')}
                className="w-full h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
            </div>

            <p className="text-sm font-bold">
              {t('Group reflections by', 'विचार कैसे रखें?', 'विचार कसे मांडायचे?')}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'date',
                    label: t('By date', 'तारीख के अनुसार', 'तारखेनुसार'),
                    desc: t(
                      'Follow your reading days',
                      'पढ़ने के दिन के हिसाब से',
                      'वाचनाच्या दिवसानुसार',
                    ),
                    icon: CalendarDays,
                  },
                  {
                    id: 'chapter',
                    label: t('By chapter', 'अध्याय के अनुसार', 'प्रकरणानुसार'),
                    desc: t('Follow the book structure', 'किताब के क्रम में', 'पुस्तकाच्या क्रमानुसार'),
                    icon: List,
                  },
                ] as const
              ).map((opt) => {
                const active = newOrg === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    aria-pressed={active}
                    type="button"
                    onClick={() => setNewOrg(opt.id)}
                    className={`rounded-2xl p-4 text-left space-y-1.5 transition ${
                      active ? 'bg-mist ring-2 ring-forest' : 'bg-ivory'
                    }`}
                  >
                    <Icon className="h-5 w-5 text-forest" />
                    <span className="block font-bold text-ink">{opt.label}</span>
                    <span className="block text-xs text-muted">{opt.desc}</span>
                  </button>
                );
              })}
            </div>

            <div className="sticky bottom-0 flex gap-2 py-2 bg-paper">
              {book && (
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="h-14 px-6 rounded-2xl bg-mist font-bold text-ink"
                >
                  {t('Cancel', 'रद्द करें', 'रद्द करा')}
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !newTitle.trim()}
                className="flex-1 h-14 rounded-2xl bg-forest text-ivory font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <BookPlus className="h-5 w-5" />{' '}
                {t('Create journal', 'डायरी बनाएँ', 'दैनंदिनी तयार करा')}
              </button>
            </div>
          </form>
        ) : tab === 'Home' ? (
          <Dashboard
            lookup={() => setLookupOpen(true)}
            book={book}
            count={data.entries.length}
            onGoJournal={() => go('Journal')}
            onStartReading={() => setMode('guided')}
            onStartReflect={() => setMode('direct')}
            onGoRecall={() => setTab('Recall')}
            onGoLibrary={() => setTab('Library')}
            onEditCover={() => setEditingBook(book)}
          />
        ) : tab === 'Library' ? (
          <LibraryView
            books={data.books}
            current={book}
            onSelectBook={(id) => void selectBook(id)}
            onAddBook={() => setCreating(true)}
            onEditBook={setEditingBook}
            onDeleteBook={(b) => void deleteBook(b)}
            onOpenDiscover={() => setDiscoverOpen(true)}
          />
        ) : tab === 'Journal' ? (
          <JournalView
            key={book._id + (data.entries[0]?._id ?? '')}
            token={data.token}
            book={book}
            entries={data.entries}
            onReflect={() => setMode('direct')}
            onBrain={() => go('Brain')}
            onOpenEntry={setSelectedEntry}
          />
        ) : (
          <RecallView
            key={book._id}
            token={data.token}
            book={book}
            onReflect={() => setMode('direct')}
          />
        )}
        {!showCreate && tab === 'Home' && (
          <button className="brain-link" onClick={() => go('Brain')}>
            <Orbit size={25} />
            <span>
              <strong>{tabNames.Brain}</strong>
              <small>
                {t(
                  'Explore connections across your books',
                  'किताबों के बीच संबंध देखें',
                  'पुस्तकांमधील दुवे पहा',
                )}
              </small>
            </span>
            <span aria-hidden>↗</span>
          </button>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      {!showCreate && (
        <nav className="mobile-tabs md:hidden fixed inset-x-0 bottom-0 z-20 flex bg-ivory border-t border-cream px-2 py-1.5">
          {navItems.map(({ id, icon: Icon }) => {
            const active = tab === id || (tab === 'Brain' && id === 'Journal');
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => go(id)}
                className="flex-1 flex flex-col items-center gap-0.5 py-1"
              >
                <span
                  className={`w-12 h-8 rounded-2xl flex items-center justify-center ${active ? 'bg-mist text-forest' : 'text-muted'}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className={`text-[11px] ${active ? 'font-bold text-ink' : 'text-muted'}`}>
                  {tabNames[id]}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Modals */}
      {mode && book && (
        <ReadingModal
          token={data.token}
          book={book}
          guided={mode === 'guided'}
          language={data.reader.language}
          chapters={[...new Set(data.entries.flatMap((e) => (e.chapter ? [e.chapter] : [])))]}
          onClose={() => setMode(undefined)}
          onSaved={(entry, language) => {
            setMode(undefined);
            setTab('Journal');
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    reader: { ...prev.reader, language },
                    entries: [entry, ...prev.entries.filter((e) => e._id !== entry._id)],
                  }
                : prev,
            );
            showToast(t('Reflection saved', 'विचार सहेजा गया', 'विचार जतन केला'));
          }}
        />
      )}

      {discoverOpen && (
        <DiscoverModal
          token={data.token}
          currentBook={book}
          books={data.books}
          entryCount={data.entries.length}
          language={data.reader.language}
          onClose={() => setDiscoverOpen(false)}
          onAddBook={addSuggestedBook}
        />
      )}

      {wordsOpen && (
        <WordLibraryModal
          token={data.token}
          words={data.words}
          onClose={() => setWordsOpen(false)}
          onWordsChange={(next) => setData((prev) => (prev ? { ...prev, words: next } : prev))}
        />
      )}

      {pickingNewCover && (
        <CoverEditorModal
          initialTitle={newTitle || t('Your next book', 'आपकी अगली किताब', 'तुमचं पुढचं पुस्तक')}
          initialAuthor={newAuthor}
          initialCover={newCover}
          onClose={() => setPickingNewCover(false)}
          onSave={({ cover }) => {
            setNewCover(cover);
            setPickingNewCover(false);
          }}
        />
      )}

      {editingBook && (
        <CoverEditorModal
          editDetails
          saving={busy}
          initialTitle={editingBook.title}
          initialAuthor={editingBook.author}
          initialCover={editingBook.cover}
          onClose={() => setEditingBook(undefined)}
          onSave={(patch) => void saveBookEdit(editingBook, patch)}
        />
      )}

      {selectedEntry && book && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4">
          <div className="animate-rise w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-paper p-6 space-y-4">
            <div className="sticky -top-6 -mx-1 px-1 bg-paper py-2 flex items-start justify-between gap-3">
              <PageGuide page="entry" />
              <div className="min-w-0">
                <span className="text-xs font-bold tracking-wider text-forest">
                  {t('REFLECTION', 'विचार', 'विचार')}
                </span>
                <h2 className="text-2xl font-bold text-ink line-clamp-2">
                  {selectedEntry.chapter || book.title}
                </h2>
                <p className="text-xs text-muted">
                  {new Date(selectedEntry.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('Close reflection', 'विचार बंद करें', 'विचार बंद करा')}
                onClick={() => setSelectedEntry(undefined)}
                className="shrink-0 h-11 w-11 rounded-full bg-mist flex items-center justify-center text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {selectedEntry.approved?.note && (
              <div className="rounded-2xl bg-mist p-4 space-y-1">
                <span className="text-xs font-bold text-forest">
                  {t('My reflection', 'मेरा विचार', 'माझा विचार')}
                </span>
                <p className="prose-text">{selectedEntry.approved.note}</p>
              </div>
            )}
            {selectedEntry.original !== selectedEntry.approved?.note && (
              <div className="rounded-2xl bg-ivory p-4 space-y-1">
                <span className="text-xs font-bold text-muted">
                  {t('My words', 'मेरे शब्द', 'माझे शब्द')}
                </span>
                <p className="prose-text">{selectedEntry.original}</p>
              </div>
            )}
            {selectedEntry.passage && (
              <div className="rounded-2xl bg-cream p-4 space-y-1">
                <span className="text-xs font-bold text-muted">{t('Passage', 'अंश', 'उतारा')}</span>
                <p className="prose-text border-l-2 border-forest pl-3">{selectedEntry.passage}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => void deleteEntry(selectedEntry)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-4 py-2.5 text-sm font-bold text-clay-deep"
            >
              <Trash2 className="h-4 w-4" /> {t('Delete reflection', 'विचार हटाएँ', 'विचार हटवा')}
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          role="alert"
          className="fixed z-[70] top-4 inset-x-4 mx-auto max-w-lg rounded-2xl bg-[#F6E2DD] text-clay-deep px-4 py-2 flex items-center justify-between shadow-lg"
        >
          {notice}
          <button
            type="button"
            className="p-3"
            aria-label={t('Dismiss', 'हटाएँ', 'बाजूला ठेवा')}
            onClick={() => setNotice('')}
          >
            <X size={20} />
          </button>
        </div>
      )}
      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-20 md:bottom-5 w-max max-w-[90vw] left-1/2 -translate-x-1/2 z-[60] rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-ivory flex items-center gap-2 shadow-lg"
        >
          <Check className="h-4 w-4 text-sage" />
          {toast}
        </div>
      )}
    </div>
  );
}
