import { useAppLanguage } from '../i18n';
import { Connections } from './Connections';
import { useState } from 'react';
import {
  ArrowUpRight,
  NotebookPen,
  ScanText,
  Layers,
  BookPlus,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  PenLine,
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
  lookup,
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
  lookup: () => void;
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
  const { t, locale } = useAppLanguage();
  const actions = [
    {
      name: t('Reflect', 'मन की बात', 'मनातलं लिहा'),
      description: t('What stayed with you today?', 'आज क्या याद रह गया?', 'आज काय लक्षात राहिलं?'),
      icon: NotebookPen,
      run: onStartReflect,
    },
    {
      name: t('Recall', 'दोहराएँ', 'उजळणी'),
      description: t('Revisit your reflections', 'अपने विचार फिर पढ़ें', 'तुमचे विचार पुन्हा वाचा'),
      icon: Layers,
      run: onGoRecall,
    },
    {
      name: t('Scan a page', 'पन्ना स्कैन करें', 'पान स्कॅन करा'),
      description: t('Understand a passage', 'अंश समझें', 'उतारा समजून घ्या'),
      icon: ScanText,
      run: onStartReading,
    },
    {
      name: t('Difficult word', 'कठिन शब्द', 'कठीण शब्द'),
      description: t('Look up a meaning', 'अर्थ खोजें', 'अर्थ शोधा'),
      icon: BookA,
      run: lookup,
    },
  ];
  return (
    <div className="animate-rise">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h1 className="text-[clamp(1.6rem,4vw,2.25rem)]">
          {t('Welcome back.', 'फिर स्वागत है।', 'पुन्हा स्वागत आहे.')}
        </h1>
        <button
          className="inline-flex min-h-11 items-center gap-2 font-bold text-sm text-forest hover:underline"
          onClick={onGoLibrary}
        >
          <ArrowLeftRight size={17} /> {t('Switch book', 'किताब बदलें', 'पुस्तक बदला')}
        </button>
      </div>
      <section className="current">
        <button
          aria-label={t('Edit book and cover', 'किताब और कवर बदलें', 'पुस्तक व मुखपृष्ठ बदला')}
          onClick={onEditCover}
          className="relative shrink-0 transition hover:-translate-y-1"
        >
          <BookCover title={book.title} author={book.author} cover={book.cover} width={126} />
          <span className="absolute -right-2 -bottom-2 p-2.5 rounded-full bg-ivory shadow-sm">
            <Palette size={16} />
          </span>
        </button>
        <div className="current-details">
          <p className="eyebrow">{t('Currently reading', 'अभी पढ़ रहे हैं', 'सध्या वाचत आहात')}</p>
          <h2 className="line-clamp-2" title={book.title}>
            {book.title}
          </h2>
          {book.author && <p className="line-clamp-1">{book.author}</p>}
          <button
            onClick={onGoJournal}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline mt-1"
          >
            <NotebookText size={17} />
            {count
              ? count + t(count === 1 ? ' reflection' : ' reflections', ' विचार', ' विचार')
              : t('Open journal', 'डायरी खोलें', 'दैनंदिनी उघडा')}
            <ChevronRight size={15} />
          </button>
        </div>
      </section>
      <div className="actions">
        {actions.map(({ name, description, icon: Icon, run }, index) => (
          <button
            key={name}
            onClick={run}
            className={index < 2 ? 'primary-action' : 'reading-tool'}
          >
            <span className="action-icon">
              <Icon size={index < 2 ? 34 : 26} strokeWidth={1.65} />
            </span>
            <span className="flex-1">
              <strong>{name}</strong>
              <span className="text-sm">{description}</span>
            </span>
            {index < 2 ? <ArrowUpRight size={21} /> : <ChevronRight size={18} />}
          </button>
        ))}
      </div>
      <Connections token={token} />
      <div className="grid md:grid-cols-[1.65fr_1fr] gap-7 md:gap-10 mt-9">
        <section>
          <div className="flex justify-between items-center gap-3 mb-3">
            <h2 className="text-2xl">{t('From your journal', 'आपकी डायरी से', 'तुमच्या दैनंदिनीतून')}</h2>
            <button
              onClick={onGoJournal}
              className="inline-flex items-center gap-1 min-h-11 text-sm font-bold hover:underline"
            >
              {t('View all', 'सभी देखें', 'सर्व पहा')} <ChevronRight size={16} />
            </button>
          </div>
          <button
            className="excerpt"
            onClick={() => (latestEntry ? onOpenEntry(latestEntry) : onStartReflect())}
          >
            <span className="eyebrow">
              {latestEntry
                ? new Date(latestEntry.createdAt).toLocaleDateString(locale, {
                    day: 'numeric',
                    month: 'long',
                  })
                : t('Your first reflection', 'आपका पहला विचार', 'तुमचा पहिला विचार')}
            </span>
            <span className="prose-text line-clamp-3">
              {latestEntry
                ? latestEntry.approved?.note || latestEntry.original
                : t(
                    'What made you pause on the page today?',
                    'आज किस बात ने आपको सोचने पर मजबूर किया?',
                    'आज काय वाचून तुम्ही थांबलात?',
                  )}
            </span>
            <span className="inline-flex gap-1 items-center text-sm text-forest font-bold">
              {latestEntry
                ? t('Open reflection', 'विचार पढ़ें', 'विचार वाचा')
                : t('Write a reflection', 'विचार लिखें', 'विचार लिहा')}{' '}
              <ChevronRight size={15} />
            </span>
          </button>
        </section>
        <section>
          <h2 className="text-2xl leading-[44px] mb-3">{t('Explore', 'और देखें', 'आणखी पहा')}</h2>
          <button className="explore" onClick={onOpenWords}>
            <BookA />
            <span>
              <strong>{t('Word library', 'शब्द संग्रह', 'शब्दसंग्रह')}</strong>
              {wordCount
                ? wordCount + t(wordCount === 1 ? ' saved word' : ' saved words', ' शब्द', ' शब्द')
                : t('Practice with flashcards', 'कार्ड से अभ्यास करें', 'कार्डने सराव करा')}
            </span>
            <ChevronRight size={18} />
          </button>
          <button className="explore" onClick={onOpenDiscover}>
            <Compass />
            <span>
              <strong>{t('Discover books', 'किताबें खोजें', 'पुस्तके शोधा')}</strong>
              {t('Find your next read', 'अगली किताब चुनें', 'पुढचं पुस्तक निवडा')}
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
  const { t } = useAppLanguage();
  const [query, setQuery] = useState('');
  const filtered = books.filter((b) =>
    `${b.title} ${b.author ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <div className="animate-rise space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-ink">
            {t('Your library', 'आपका पुस्तकालय', 'तुमचं ग्रंथालय')}
          </h1>
          <p className="text-sm text-muted">
            {books.length} {t(books.length === 1 ? 'book' : 'books', 'किताबें', 'पुस्तके')}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onOpenDiscover}
            className="h-11 px-4 rounded-2xl bg-mist text-forest font-bold text-sm flex items-center gap-2 hover:bg-sage/60"
          >
            <Sparkles className="h-4 w-4" /> {t('Discover', 'खोजें', 'शोधा')}
          </button>
          <button
            type="button"
            onClick={onAddBook}
            className="h-11 px-4 rounded-2xl bg-forest text-ivory font-bold text-sm flex items-center gap-2 hover:bg-forest-soft"
          >
            <BookPlus className="h-4 w-4" /> {t('Add book', 'किताब जोड़ें', 'पुस्तक जोडा')}
          </button>
        </div>
      </div>

      {books.length >= 3 && (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Search books or authors', 'किताब या लेखक खोजें', 'पुस्तक किंवा लेखक शोधा')}
            className="w-full h-12 rounded-2xl bg-ivory pl-10 pr-10 text-ink outline-none focus:ring-2 focus:ring-sage"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('Clear search', 'खोज हटाएँ', 'शोध साफ करा')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {!filtered.length && (
        <p role="status" className="py-8 text-center text-muted">
          {t(
            'No matches. Try another title or author.',
            'दूसरी किताब या लेखक खोजें।',
            'दुसरे पुस्तक किंवा लेखक शोधा.',
          )}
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
                      <Check className="h-3.5 w-3.5" />{' '}
                      {t('Reading now', 'अभी पढ़ रहे हैं', 'सध्या वाचत आहात')}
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
                  <Palette className="h-3.5 w-3.5" /> {t('Edit', 'बदलें', 'बदला')}
                </button>
                {books.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteBook(book)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-3 min-h-11 text-sm font-bold text-clay-deep"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> {t('Delete', 'हटाएँ', 'हटवा')}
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
  const { t, locale } = useAppLanguage();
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
      new Date(entry.createdAt).toLocaleDateString(locale, {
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
          <h1 className="text-3xl font-bold text-ink">
            {t('Your journal', 'आपकी डायरी', 'तुमची दैनंदिनी')}
          </h1>
          <p className="text-sm text-muted">
            {book.title} · {entries.length}{' '}
            {t(entries.length === 1 ? 'reflection' : 'reflections', 'विचार', 'विचार')}
          </p>
        </div>
        <button
          type="button"
          onClick={onReflect}
          className="h-11 px-4 rounded-2xl bg-forest text-ivory font-bold text-sm flex items-center gap-2 hover:bg-forest-soft"
        >
          <PenLine className="h-4 w-4" /> {t('New reflection', 'नया विचार', 'नवा विचार')}
        </button>
      </div>

      {entries.length >= 3 && (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'Search reflections or passages',
              'विचार या अंश खोजें',
              'विचार किंवा उतारे शोधा',
            )}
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
            {query
              ? t('No matching entries', 'कुछ नहीं मिला', 'काही सापडलं नाही')
              : t('A fresh page', 'एक नया पन्ना', 'नवं पान')}
          </h3>
          <p className="text-muted text-sm">
            {query
              ? t('Try a different keyword.', 'कोई और शब्द खोजें।', 'दुसरा शब्द शोधा.')
              : t(
                  'Your saved reflections for this book will appear here.',
                  'इस किताब पर आपके विचार यहाँ दिखेंगे।',
                  'या पुस्तकावरील तुमचे विचार इथे दिसतील.',
                )}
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
  const { t, locale } = useAppLanguage();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const entry = entries[index];

  if (!entry) {
    return (
      <div className="animate-rise rounded-[26px] bg-ivory p-10 text-center max-w-lg mx-auto space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-mist flex items-center justify-center text-forest">
          <RefreshCw className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-bold text-ink">
          {t('An idea worth revisiting', 'फिर से सोचें', 'पुन्हा विचार करा')}
        </h2>
        <p className="text-muted">
          {t(
            'Save your first reflection to practice recall here.',
            'अभ्यास के लिए अपना पहला विचार सहेजें।',
            'उजळणीसाठी पहिला विचार जतन करा.',
          )}
        </p>
        <button
          type="button"
          onClick={onReflect}
          className="h-12 px-6 rounded-2xl bg-forest text-ivory font-bold hover:bg-forest-soft"
        >
          {t('Reflect now', 'अभी लिखें', 'आता लिहा')}
        </button>
      </div>
    );
  }

  const date = new Date(entry.createdAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="animate-rise max-w-xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-ink">{t('Recall', 'दोहराएँ', 'उजळणी')}</h1>
        <span className="text-sm font-bold text-muted">
          {index + 1} / {entries.length}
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
              <span className="text-xs font-bold tracking-wider text-forest">
                {t('THINK BACK', 'याद करें', 'आठवून पहा')}
              </span>
              <h2 className="text-2xl font-bold text-ink mt-1">
                {entry.passage
                  ? t(
                      'What did this passage mean to you?',
                      'इस अंश का आपके लिए क्या मतलब था?',
                      'तुमच्यासाठी या उताऱ्याचा अर्थ काय होता?',
                    )
                  : t(
                      'What idea did you want to remember?',
                      'आप क्या याद रखना चाहते थे?',
                      'तुम्हाला काय लक्षात ठेवायचं होतं?',
                    )}
              </h2>
            </div>
            <span className="text-xs font-bold text-forest">
              {t('Reveal reflection →', 'विचार देखें →', 'विचार पहा →')}
            </span>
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
              <span className="text-xs font-bold tracking-wider text-forest">
                {t('YOUR REFLECTION', 'आपका विचार', 'तुमचा विचार')}
              </span>
              <p className="prose-text mt-2">{entry.approved?.note || entry.original}</p>
            </div>
            <span className="text-xs font-bold text-muted">
              {t('Hide reflection', 'विचार छिपाएँ', 'विचार लपवा')}
            </span>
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
          <ChevronLeft className="h-4 w-4" /> {t('Previous', 'पिछला', 'मागे')}
        </button>
        {revealed && (
          <button
            type="button"
            onClick={() => onOpenEntry(entry)}
            className="order-last w-full h-12 px-5 rounded-2xl bg-mist font-bold text-forest hover:bg-sage/60"
          >
            {t('Open entry', 'पन्ना खोलें', 'नोंद उघडा')}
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
          {t('Next', 'अगला', 'पुढे')} <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
