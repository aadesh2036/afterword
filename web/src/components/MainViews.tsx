import { Connections } from './Connections';
import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  BookPlus,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  PenLine,
  History,
  Compass,
  ArrowLeftRight,
  BookA,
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
  token,
  book,
  count,
  latestEntry,
  wordCount,
  onStartReading,
  onStartReflect,
  onGoRecall,
  onGoLibrary,
  onGoJournal,
  onOpenDiscover,
  onOpenWords,
  onEditCover,
  onOpenEntry,
}: {
  book: Book;
  count: number;
  token: string;
  wordCount: number;
  latestEntry?: Entry;
  onStartReading: () => void;
  onStartReflect: () => void;
  onGoRecall: () => void;
  onGoLibrary: () => void;
  onGoJournal: () => void;
  onOpenDiscover: () => void;
  onOpenWords: () => void;
  onEditCover: () => void;
  onOpenEntry: (e: Entry) => void;
}) {
  const actions = [
    {
      name: 'Read & understand',
      description: 'Talk through a passage',
      icon: BookOpen,
      run: onStartReading,
    },
    { name: 'Reflect', description: 'Write down a thought', icon: PenLine, run: onStartReflect },
    { name: 'Recall', description: 'Revisit your reflections', icon: History, run: onGoRecall },
  ];
  return (
    <div className="animate-rise">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h1 className="text-[clamp(1.6rem,4vw,2.25rem)]">Welcome back.</h1>
        <button
          className="inline-flex min-h-11 items-center gap-2 font-bold text-sm text-forest hover:underline"
          onClick={onGoLibrary}
        >
          <ArrowLeftRight size={17} /> Switch book
        </button>
      </div>
      <section className="current">
        <button
          aria-label="Edit book and cover"
          onClick={onEditCover}
          className="relative shrink-0 transition hover:-translate-y-1"
        >
          <BookCover title={book.title} author={book.author} cover={book.cover} width={126} />
          <span className="absolute -right-2 -bottom-2 p-2.5 rounded-full bg-ivory shadow-sm">
            <Palette size={16} />
          </span>
        </button>
        <div className="current-details">
          <p className="eyebrow">Currently reading</p>
          <h2 className="line-clamp-2" title={book.title}>
            {book.title}
          </h2>
          {book.author && <p className="line-clamp-1">{book.author}</p>}
          <button
            onClick={onGoJournal}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline mt-1"
          >
            <NotebookText size={17} />
            {count ? count + (count === 1 ? ' reflection' : ' reflections') : 'Open journal'}
            <ChevronRight size={15} />
          </button>
        </div>
      </section>
      <div className="actions">
        {actions.map(({ name, description, icon: Icon, run }) => (
          <button key={name} onClick={run}>
            <span className="action-icon">
              <Icon size={23} strokeWidth={1.8} />
            </span>
            <span className="flex-1">
              <strong>{name}</strong>
              <span className="text-sm">{description}</span>
            </span>
            <ArrowUpRight size={18} />
          </button>
        ))}
      </div>
      <Connections token={token} />
      <div className="grid md:grid-cols-[1.65fr_1fr] gap-7 md:gap-10 mt-9">
        <section>
          <div className="flex justify-between items-center gap-3 mb-3">
            <h2 className="text-2xl">From your journal</h2>
            <button
              onClick={onGoJournal}
              className="inline-flex items-center gap-1 min-h-11 text-sm font-bold hover:underline"
            >
              View all <ChevronRight size={16} />
            </button>
          </div>
          <button
            className="excerpt"
            onClick={() => (latestEntry ? onOpenEntry(latestEntry) : onStartReflect())}
          >
            <span className="eyebrow">
              {latestEntry
                ? new Date(latestEntry.createdAt).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'long',
                  })
                : 'Your first reflection'}
            </span>
            <span className="prose-text line-clamp-3">
              {latestEntry
                ? latestEntry.approved?.note || latestEntry.original
                : 'What made you pause on the page today?'}
            </span>
            <span className="inline-flex gap-1 items-center text-sm text-forest font-bold">
              {latestEntry ? 'Open reflection' : 'Write a reflection'} <ChevronRight size={15} />
            </span>
          </button>
        </section>
        <section>
          <h2 className="text-2xl leading-[44px] mb-3">Explore</h2>
          <button className="explore" onClick={onOpenWords}>
            <BookA />
            <span>
              <strong>Word library</strong>
              {wordCount
                ? wordCount + (wordCount === 1 ? ' saved word' : ' saved words')
                : 'Practice with flashcards'}
            </span>
            <ChevronRight size={18} />
          </button>
          <button className="explore" onClick={onOpenDiscover}>
            <Compass />
            <span>
              <strong>Discover books</strong>Find your next read
            </span>
            <ChevronRight size={18} />
          </button>
        </section>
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
          <p className="text-sm text-muted">
            {books.length} {books.length === 1 ? 'book' : 'books'}
          </p>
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

      {!filtered.length && (
        <p role="status" className="py-8 text-center text-muted">
          No matches. Try another title or author.
        </p>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((book) => {
          const active = book._id === current._id;
          return (
            <div
              key={book._id}
              className={`border border-line rounded-[18px] p-4 flex flex-col gap-4 transition ${
                active ? 'bg-mist' : 'bg-ivory'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectBook(book._id)}
                className="flex items-center gap-4 text-left"
              >
                <BookCover title={book.title} author={book.author} cover={book.cover} width={80} />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-ink line-clamp-2 text-lg leading-snug">
                    {book.title}
                  </h3>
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-paper px-3 min-h-11 text-sm font-bold text-forest hover:bg-sage/50"
                >
                  <Palette className="h-3.5 w-3.5" /> Edit
                </button>
                {books.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteBook(book)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-3 min-h-11 text-sm font-bold text-clay-deep"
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
      new Date(entry.createdAt).toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    groups.set(label, [...(groups.get(label) ?? []), entry]);
  }

  return (
    <div className="animate-rise space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-ink">Your journal</h1>
          <p className="text-sm text-muted">
            {book.title} · {entries.length} {entries.length === 1 ? 'reflection' : 'reflections'}
          </p>
        </div>
        <button
          type="button"
          onClick={onReflect}
          className="h-11 px-4 rounded-2xl bg-forest text-ivory font-bold text-sm flex items-center gap-2 hover:bg-forest-soft"
        >
          <PenLine className="h-4 w-4" /> New reflection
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
          <h3 className="font-bold text-lg text-ink">
            {query ? 'No matching entries' : 'A fresh page'}
          </h3>
          <p className="text-muted text-sm">
            {query
              ? 'Try a different keyword.'
              : 'Your saved reflections for this book will appear here.'}
          </p>
        </div>
      ) : (
        [...groups].map(([label, list]) => (
          <div key={label} className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted font-bold">
              <CalendarDays className="h-4 w-4" />
              <span>{label}</span>
              <div className="h-px flex-1 bg-cream" />
            </div>
            <div className="grid gap-3">
              {list.map((entry) => (
                <button
                  key={entry._id}
                  type="button"
                  onClick={() => onOpenEntry(entry)}
                  className="rounded-[16px] border border-line bg-ivory p-5 text-left flex items-start justify-between gap-3 hover:bg-white transition"
                >
                  <div className="space-y-1.5">
                    <span className="eyebrow">
                      {new Date(entry.createdAt).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                    <p className="prose-text line-clamp-3">
                      {entry.approved?.note || entry.original}
                    </p>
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

  const date = new Date(entry.createdAt).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="animate-rise max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-ink">Recall</h1>
        <span className="text-sm font-bold text-muted">
          {index + 1} of {entries.length}
        </span>
      </div>
      <div className="h-2 rounded-full bg-cream overflow-hidden">
        <div
          className="h-full rounded-full bg-forest transition-all duration-300"
          style={{ width: `${((index + 1) / entries.length) * 100}%` }}
        />
      </div>

      <button
        type="button"
        className="flip-stage block w-full text-left cursor-pointer"
        onClick={() => setRevealed(!revealed)}
      >
        <div className={`flip-inner ${revealed ? 'is-flipped' : ''}`}>
          {/* Front */}
          <div
            aria-hidden={revealed}
            className="flip-face min-h-[290px] rounded-[28px] bg-mist p-7 flex flex-col justify-between gap-5"
          >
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
            <span className="text-xs font-bold text-forest">Reveal reflection →</span>
          </div>

          {/* Back */}
          <div
            aria-hidden={!revealed}
            className="flip-face flip-back min-h-[290px] rounded-[28px] bg-ivory p-7 flex flex-col justify-between gap-5"
          >
            <div className="flex items-center gap-3 text-sm text-muted">
              <span className="h-10 w-10 rounded-xl bg-mist flex items-center justify-center text-forest">
                <NotebookText className="h-5 w-5" />
              </span>
              {[entry.chapter, date].filter(Boolean).join(' · ')}
            </div>
            <div>
              <span className="text-xs font-bold tracking-wider text-forest">YOUR REFLECTION</span>
              <p className="prose-text mt-2">{entry.approved?.note || entry.original}</p>
            </div>
            <span className="text-xs font-bold text-muted">Hide reflection</span>
          </div>
        </div>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2">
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
            className="order-last w-full h-12 px-5 rounded-2xl bg-mist font-bold text-forest hover:bg-sage/60"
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
