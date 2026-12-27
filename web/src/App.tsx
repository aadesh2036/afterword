import { Brand } from './components/Brand';
import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  BookPlus,
  CalendarDays,
  Check,
  Home,
  List,
  LogOut,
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
import { Dashboard, JournalView, LibraryView, RecallView } from './components/MainViews';
import { ReadingModal } from './components/ReadingModal';
import { WelcomeAuth } from './components/WelcomeAuth';
import { WordBubble, WordLibraryModal } from './components/WordTools';

const TOKEN_KEY = 'afterword.web.session';
type Tab = 'Home' | 'Library' | 'Journal' | 'Recall';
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
  const [data, setData] = useState<LibraryState>();
  const [booting, setBooting] = useState(true);
  const [tab, setTab] = useState<Tab>('Home');
  const [creating, setCreating] = useState(false);
  const [mode, setMode] = useState<'guided' | 'direct'>();
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book>();
  const [selectedEntry, setSelectedEntry] = useState<Entry>();
  const [profileOpen, setProfileOpen] = useState(false);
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

  async function onAuthenticated(token: string) {
    localStorage.setItem(TOKEN_KEY, token);
    setData(await loadLibrary(token));
    go('Home');
  }

  async function signOut() {
    if (!data) return;
    await request('/auth/logout', data.token, {}, 'POST').catch(() => {});
    localStorage.removeItem(TOKEN_KEY);
    setData(undefined);
    setProfileOpen(false);
    setNewTitle('');
    setNewAuthor('');
    setNewOrg('date');
    setNewCover({ color: 'sage', pattern: 'arc' });
    setToast('');
    setNotice('');
  }

  function go(next: Tab) {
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
      showToast('Book journal created');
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
      showToast('Book cover updated');
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not update your library. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteBook(target: Book) {
    if (!data || !window.confirm(`Delete “${target.title}” and all its reflections?`)) return;
    setBusy(true);
    setNotice('');
    try {
      await request(`/books/${target._id}`, data.token, undefined, 'DELETE');
      setData(await loadLibrary(data.token));
      showToast('Book deleted');
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : 'Could not update your library. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteEntry(entry: Entry) {
    if (!data?.book || !window.confirm('Delete this reflection permanently?')) return;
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
    showToast('Reflection deleted');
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
        <p className="text-muted font-bold">Opening your journal…</p>
      </div>
    );
  }

  if (!data) return <WelcomeAuth onAuthenticated={onAuthenticated} />;

  const book = data.book;
  const showCreate = creating || !book;
  const navItems: { id: Tab; icon: typeof Home }[] = [
    { id: 'Home', icon: Home },
    { id: 'Library', icon: BookOpen },
    { id: 'Journal', icon: NotebookText },
    { id: 'Recall', icon: History },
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
              {navItems.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => go(id)}
                  aria-current={!creating && tab === id ? 'page' : undefined}
                >
                  <Icon size={18} />
                  {id}
                </button>
              ))}
            </nav>
          )}
          <div className="flex gap-2 items-center">
            {book && (
              <WordBubble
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
            )}
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="h-11 w-11 rounded-full bg-mist flex items-center justify-center text-forest"
              aria-label="Account"
            >
              <UserRound size={20} />
            </button>
          </div>
        </div>
      </header>
      <main className="w-full max-w-6xl mx-auto px-4 sm:px-8 pt-5 md:pt-9 pb-28 md:pb-12">
        {showCreate ? (
          <form onSubmit={createBook} className="new-book animate-rise max-w-xl mx-auto space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-ink">Start a book journal</h1>
              <p className="text-muted mt-1">
                All you need is a title. You can change the cover anytime.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setPickingNewCover(true)}
              className="cover-preview w-full rounded-[20px] p-5 flex items-center gap-5 text-left hover:bg-white transition"
            >
              <BookCover
                title={newTitle || 'Your next book'}
                author={newAuthor}
                cover={newCover}
                width={72}
              />
              <div className="flex-1 space-y-1.5">
                <span className="font-bold text-ink block">Book cover</span>
                <span className="text-xs text-muted block">Choose a design or upload a photo.</span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-mist px-3 py-1.5 text-xs font-bold text-forest mt-1">
                  <Palette className="h-3.5 w-3.5" /> Customize cover
                </span>
              </div>
            </button>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-ink" htmlFor="title">
                Book title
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
                Author <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="author"
                maxLength={200}
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Author’s name"
                className="w-full h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
            </div>

            <p className="text-sm font-bold">Group reflections by</p>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'date',
                    label: 'By date',
                    desc: 'Follow your reading days',
                    icon: CalendarDays,
                  },
                  {
                    id: 'chapter',
                    label: 'By chapter',
                    desc: 'Follow the book structure',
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
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !newTitle.trim()}
                className="flex-1 h-14 rounded-2xl bg-forest text-ivory font-bold flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <BookPlus className="h-5 w-5" /> Create journal
              </button>
            </div>
          </form>
        ) : tab === 'Home' ? (
          <Dashboard
            token={data.token}
            book={book}
            count={data.entries.length}
            wordCount={data.words.length}
            onGoJournal={() => go('Journal')}
            onOpenWords={() => setWordsOpen(true)}
            latestEntry={data.entries[0]}
            onStartReading={() => setMode('guided')}
            onStartReflect={() => setMode('direct')}
            onGoRecall={() => setTab('Recall')}
            onGoLibrary={() => setTab('Library')}
            onOpenDiscover={() => setDiscoverOpen(true)}
            onEditCover={() => setEditingBook(book)}
            onOpenEntry={setSelectedEntry}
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
            book={book}
            entries={data.entries}
            onReflect={() => setMode('direct')}
            onOpenEntry={setSelectedEntry}
          />
        ) : (
          <RecallView
            key={data.entries.length}
            entries={data.entries}
            onReflect={() => setMode('direct')}
            onOpenEntry={setSelectedEntry}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      {!showCreate && (
        <nav className="md:hidden fixed inset-x-0 bottom-0 z-20 flex bg-ivory border-t border-cream px-2 py-1.5">
          {navItems.map(({ id, icon: Icon }) => {
            const active = tab === id;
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
                  {id}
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
            showToast('Reflection saved');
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
          initialTitle={newTitle || 'Your next book'}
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
              <div className="min-w-0">
                <span className="text-xs font-bold tracking-wider text-forest">REFLECTION</span>
                <h2 className="text-2xl font-bold text-ink line-clamp-2">
                  {selectedEntry.chapter || book.title}
                </h2>
                <p className="text-xs text-muted">
                  {new Date(selectedEntry.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close reflection"
                onClick={() => setSelectedEntry(undefined)}
                className="shrink-0 h-11 w-11 rounded-full bg-mist flex items-center justify-center text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {selectedEntry.approved?.note && (
              <div className="rounded-2xl bg-mist p-4 space-y-1">
                <span className="text-xs font-bold text-forest">My reflection</span>
                <p className="prose-text">{selectedEntry.approved.note}</p>
              </div>
            )}
            {selectedEntry.original !== selectedEntry.approved?.note && (
              <div className="rounded-2xl bg-ivory p-4 space-y-1">
                <span className="text-xs font-bold text-muted">My words</span>
                <p className="prose-text">{selectedEntry.original}</p>
              </div>
            )}
            {selectedEntry.passage && (
              <div className="rounded-2xl bg-cream p-4 space-y-1">
                <span className="text-xs font-bold text-muted">Passage</span>
                <p className="prose-text border-l-2 border-forest pl-3">{selectedEntry.passage}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => void deleteEntry(selectedEntry)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-4 py-2.5 text-sm font-bold text-clay-deep"
            >
              <Trash2 className="h-4 w-4" /> Delete reflection
            </button>
          </div>
        </div>
      )}

      {profileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4">
          <div className="animate-rise w-full max-w-sm rounded-[28px] bg-paper p-6 space-y-4 text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-mist flex items-center justify-center text-forest">
              <UserRound className="h-8 w-8" />
            </div>
            <p className="font-bold text-ink break-all">{data.reader.email}</p>
            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full h-12 rounded-2xl bg-forest text-ivory font-bold flex items-center justify-center gap-2"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(false)}
              className="w-full h-11 rounded-2xl bg-mist font-bold text-ink"
            >
              Close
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
          <button type="button" className="p-3" aria-label="Dismiss" onClick={() => setNotice('')}>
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
