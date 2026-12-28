import { Pip } from './Pip';
import { useAppLanguage } from '../i18n';
import { useState } from 'react';
import {
  ArrowUpRight,
  NotebookPen,
  ScanText,
  Layers,
  BookPlus,
  Check,
  ChevronRight,
  ArrowLeftRight,
  BookA,
  NotebookText,
  Palette,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Book, Entry } from '../lib/api';
import { BookCover } from './BookCover';

export function Dashboard({
  lookup,
  book,
  count,
  onStartReading,
  onStartReflect,
  onGoRecall,
  onGoLibrary,
  onGoJournal,
  onEditCover,
}: {
  book: Book;
  count: number;
  lookup: () => void;
  latestEntry?: Entry;
  onStartReading: () => void;
  onStartReflect: () => void;
  onGoRecall: () => void;
  onGoLibrary: () => void;
  onGoJournal: () => void;
  onEditCover: () => void;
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
      description: t('Practice ideas with flashcards', 'कार्ड से विचार दोहराएँ', 'कार्डवरून विचार आठवा'),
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
        <Pip locale={locale} />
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
