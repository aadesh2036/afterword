import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  BookPlus,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Mic,
  NotebookText,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Book, Entry } from '../lib/api';
import { BookCover } from './BookCover';

export function Dashboard({
  book,
  count,
  latestEntry,
  onStartReading,
  onStartReflect,
  onGoRecall,
  onGoLibrary,
  onOpenDiscover,
  onEditCover,
  onOpenEntry,
}: {
  book: Book;
  count: number;
  latestEntry?: Entry;
  onStartReading: () => void;
  onStartReflect: () => void;
  onGoRecall: () => void;
  onGoLibrary: () => void;
  onOpenDiscover: () => void;
  onEditCover: () => void;
  onOpenEntry: (e: Entry) => void;
}) {
  return (
    <div className="animate-rise space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-ink">Continue reading</h1>
        <p className="text-muted text-sm mt-1">Pick up right where you left off.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Current book card */}
        <div className="lg:col-span-6 rounded-[26px] bg-ivory p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onEditCover}
              title="Edit cover"
              className="relative group shrink-0"
            >
              <BookCover title={book.title} author={book.author} cover={book.cover} width={104} />
              <span className="absolute -right-2 -bottom-2 h-8 w-8 rounded-full bg-paper flex items-center justify-center text-forest group-hover:scale-110 transition">
                <Palette className="h-4 w-4" />
              </span>
            </button>
            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="text-2xl font-bold text-ink line-clamp-2">{book.title}</h2>
              {book.author && <p className="text-muted">{book.author}</p>}
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-mist px-3 py-1.5 text-xs font-bold text-forest mt-2">
                <NotebookText className="h-3.5 w-3.5" />
                {count} {count === 1 ? 'reflection' : 'reflections'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoLibrary}
            className="flex items-center justify-between pt-4 border-t border-cream text-sm font-bold text-forest hover:opacity-80"
          >
            Switch book in library <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Action tiles */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onStartReading}
            className="flex items-center gap-4 rounded-[22px] bg-forest p-5 text-left text-ivory hover:bg-forest-soft active:scale-[0.99] transition"
          >
            <span className="h-12 w-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
              <BookOpen className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold">Read &amp; understand</span>
              <span className="block text-sm text-mist">Scan or paste a passage and discuss it</span>
            </span>
            <ArrowUpRight className="h-5 w-5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onStartReflect}
            className="flex items-center gap-4 rounded-[22px] bg-sage p-5 text-left text-ink hover:brightness-95 active:scale-[0.99] transition"
          >
            <span className="h-12 w-12 rounded-2xl bg-white/45 flex items-center justify-center shrink-0">
              <Mic className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold">Reflect</span>
              <span className="block text-sm text-forest">Write or speak what stayed with you</span>
            </span>
            <ArrowUpRight className="h-5 w-5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onGoRecall}
            className="flex items-center gap-4 rounded-[22px] bg-cream p-5 text-left text-ink hover:brightness-95 active:scale-[0.99] transition"
          >
            <span className="h-12 w-12 rounded-2xl bg-white/55 flex items-center justify-center shrink-0">
              <RefreshCw className="h-6 w-6" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-bold">Recall</span>
              <span className="block text-sm text-muted">Flip through your saved reflections</span>
            </span>
            <ArrowUpRight className="h-5 w-5 shrink-0" />
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {latestEntry && (
          <button
            type="button"
            onClick={() => onOpenEntry(latestEntry)}
            className="rounded-[22px] bg-ivory p-5 text-left flex flex-col gap-2 hover:bg-white transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-forest">LATEST NOTE</span>
              <span className="text-xs text-muted">
                {new Date(latestEntry.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </span>
            </div>
            <p className="text-ink line-clamp-2">{latestEntry.approved?.note || latestEntry.original}</p>
            <span className="text-xs font-bold text-forest flex items-center gap-1 mt-1">
              Open reflection <ChevronRight className="h-3.5 w-3.5" />
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenDiscover}
          className="rounded-[22px] bg-mist p-5 text-left flex items-center gap-4 hover:bg-sage/60 transition"
        >
          <span className="h-12 w-12 rounded-2xl bg-forest text-ivory flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block font-bold text-ink">Discover your next read</span>
            <span className="block text-sm text-muted">Sarvam 105B + live Open Library search</span>
          </span>
          <ChevronRight className="h-5 w-5 text-forest" />
        </button>
      </div>
    </div>
  );
}

export function LibraryView({
  books,
  current,
  onSelectBook,
  onAddBook,
  onEditBook,
  onDeleteBook,
  onOpenDiscover,
}: {
  books: Book[];
  current: Book;
  onSelectBook: (id: string) => void;
  onAddBook: () => void;
  onEditBook: (book: Book) => void;
  onDeleteBook: (book: Book) => void;
  onOpenDiscover: () => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = books.filter((b) =>
    `${b.title} ${b.author ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="animate-rise space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-ink">Your library</h1>
          <p className="text-sm text-muted">{books.length} {books.length === 1 ? 'book' : 'books'}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onOpenDiscover}
            className="h-11 px-4 rounded-2xl bg-mist text-forest font-bold text-sm flex items-center gap-2 hover:bg-sage/60"
          >
            <Sparkles className="h-4 w-4" /> Discover
          </button>
          <button
            type="button"
            onClick={onAddBook}
            className="h-11 px-4 rounded-2xl bg-forest text-ivory font-bold text-sm flex items-center gap-2 hover:bg-forest-soft"
          >
            <BookPlus className="h-4 w-4" /> Add book
          </button>
        </div>
      </div>

      {books.length >= 3 && (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search books or authors"
            className="w-full h-12 rounded-2xl bg-ivory pl-10 pr-10 text-ink outline-none focus:ring-2 focus:ring-sage"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((book) => {
          const active = book._id === current._id;
          return (
            <div
              key={book._id}
              className={`rounded-[22px] p-4 flex flex-col gap-4 transition ${
                active ? 'bg-mist' : 'bg-ivory'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectBook(book._id)}
                className="flex items-center gap-4 text-left"
              >
                <BookCover title={book.title} author={book.author} cover={book.cover} width={68} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-ink line-clamp-2 text-lg leading-snug">{book.title}</h3>
                  {book.author && <p className="text-sm text-muted truncate">{book.author}</p>}
                  {active && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-forest mt-1.5">
                      <Check className="h-3.5 w-3.5" /> Reading now
                    </span>
                  )}
                </div>
              </button>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-black/5">
                <button
                  type="button"
                  onClick={() => onEditBook(book)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-paper px-3 py-1.5 text-xs font-bold text-forest hover:bg-sage/50"
                >
                  <Palette className="h-3.5 w-3.5" /> Edit
                </button>
                {books.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteBook(book)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-3 py-1.5 text-xs font-bold text-clay-deep"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function JournalView({
  book,
  entries,
  onReflect,
  onOpenEntry,
}: {
  book: Book;
  entries: Entry[];
  onReflect: () => void;
  onOpenEntry: (e: Entry) => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = entries.filter((e) =>
    `${e.approved?.note ?? ''} ${e.original} ${e.passage ?? ''} ${e.chapter ?? ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );

  const groups = new Map<string, Entry[]>();
  for (const entry of filtered) {
    const label =
      entry.chapter ||
      new Date(entry.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    groups.set(label, [...(groups.get(label) ?? []), entry]);
  }

  return (
    <div className="animate-rise space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-ink">Your journal</h1>
          <p className="text-sm text-muted">{book.title} · {entries.length} {entries.length === 1 ? 'reflection' : 'reflections'}</p>
        </div>
        <button
          type="button"
          onClick={onReflect}
          className="h-11 px-4 rounded-2xl bg-forest text-ivory font-bold text-sm flex items-center gap-2 hover:bg-forest-soft"
        >
          <Mic className="h-4 w-4" /> New reflection
        </button>
      </div>

      {entries.length >= 3 && (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reflections or passages"
            className="w-full h-12 rounded-2xl bg-ivory pl-10 pr-4 text-ink outline-none focus:ring-2 focus:ring-sage"
          />
        </div>
      )}

      {!groups.size ? (
        <div className="rounded-[24px] bg-ivory p-10 text-center space-y-2">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-mist flex items-center justify-center text-forest">
            <NotebookText className="h-7 w-7" />
          </div>
          <h3 className="font-bold text-lg text-ink">{query ? 'No matching entries' : 'A fresh page'}</h3>
          <p className="text-muted text-sm">{query ? 'Try a different keyword.' : 'Your saved reflections for this book will appear here.'}</p>
        </div>
      ) : (
        [...groups].map(([label, list]) => (
          <div key={label} className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted font-bold">
              <CalendarDays className="h-4 w-4" />
              <span>{label}</span>
              <div className="h-px flex-1 bg-cream" />
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {list.map((entry) => (
                <button
                  key={entry._id}
                  type="button"
                  onClick={() => onOpenEntry(entry)}
                  className="rounded-[20px] bg-ivory p-5 text-left flex items-start justify-between gap-3 hover:bg-white transition"
                >
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold tracking-wider text-forest">REFLECTION</span>
                    <p className="text-ink line-clamp-3">{entry.approved?.note || entry.original}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-forest shrink-0 mt-1" />
                </button>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function RecallView({
  entries,
  onReflect,
  onOpenEntry,
}: {
  entries: Entry[];
  onReflect: () => void;
  onOpenEntry: (e: Entry) => void;
}) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const entry = entries[index];

  if (!entry) {
    return (
      <div className="animate-rise rounded-[26px] bg-ivory p-10 text-center max-w-lg mx-auto space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-mist flex items-center justify-center text-forest">
          <RefreshCw className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-bold text-ink">An idea worth revisiting</h2>
        <p className="text-muted">Save your first reflection to practice recall here.</p>
        <button
          type="button"
          onClick={onReflect}
          className="h-12 px-6 rounded-2xl bg-forest text-ivory font-bold hover:bg-forest-soft"
        >
          Reflect now
        </button>
      </div>
    );
  }

  const date = new Date(entry.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

  return (
    <div className="animate-rise max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-ink">Recall</h1>
        <span className="text-sm font-bold text-muted">{index + 1} of {entries.length}</span>
      </div>
      <div className="h-2 rounded-full bg-cream overflow-hidden">
        <div
          className="h-full rounded-full bg-forest transition-all duration-300"
          style={{ width: `${((index + 1) / entries.length) * 100}%` }}
        />
      </div>

      <div className="flip-stage cursor-pointer" onClick={() => setRevealed(!revealed)}>
        <div className={`flip-inner ${revealed ? 'is-flipped' : ''}`}>
          {/* Front */}
          <div className="flip-face min-h-[290px] rounded-[28px] bg-mist p-7 flex flex-col justify-between gap-5">
            <div className="flex items-center gap-3 text-sm text-muted">
              <span className="h-10 w-10 rounded-xl bg-cream flex items-center justify-center text-forest">
                <Sparkles className="h-5 w-5" />
              </span>
              {[entry.chapter, date].filter(Boolean).join(' · ')}
            </div>
            {entry.passage && (
              <blockquote className="border-l-2 border-forest pl-3 text-ink line-clamp-4">
                “{entry.passage}”
              </blockquote>
            )}
            <div>
              <span className="text-xs font-bold tracking-wider text-forest">THINK BACK</span>
              <h2 className="text-2xl font-bold text-ink mt-1">
                {entry.passage
                  ? 'What did this passage mean to you?'
                  : 'What idea did you want to remember?'}
              </h2>
            </div>
            <span className="text-xs font-bold text-forest">Click card to reveal answer →</span>
          </div>

          {/* Back */}
          <div className="flip-face flip-back min-h-[290px] rounded-[28px] bg-ivory p-7 flex flex-col justify-between gap-5">
            <div className="flex items-center gap-3 text-sm text-muted">
              <span className="h-10 w-10 rounded-xl bg-mist flex items-center justify-center text-forest">
                <NotebookText className="h-5 w-5" />
              </span>
              {[entry.chapter, date].filter(Boolean).join(' · ')}
            </div>
            <div>
              <span className="text-xs font-bold tracking-wider text-forest">YOUR REFLECTION</span>
              <p className="text-2xl font-bold text-ink mt-2 leading-snug">
                {entry.approved?.note || entry.original}
              </p>
            </div>
            <span className="text-xs font-bold text-muted">Click card to flip back</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => {
            setIndex((i) => i - 1);
            setRevealed(false);
          }}
          className="h-12 px-5 rounded-2xl bg-ivory font-bold text-ink flex items-center gap-1 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </button>
        {revealed && (
          <button
            type="button"
            onClick={() => onOpenEntry(entry)}
            className="h-12 px-5 rounded-2xl bg-mist font-bold text-forest hover:bg-sage/60"
          >
            Open entry
          </button>
        )}
        <button
          type="button"
          disabled={index + 1 >= entries.length}
          onClick={() => {
            setIndex((i) => i + 1);
            setRevealed(false);
          }}
          className="h-12 px-5 rounded-2xl bg-ivory font-bold text-ink flex items-center gap-1 disabled:opacity-40"
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
