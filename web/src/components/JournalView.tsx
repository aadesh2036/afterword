import { useState } from 'react';
import {
  CalendarDays,
  ChevronRight,
  LibraryBig,
  Link2,
  NotebookText,
  Orbit,
  PenLine,
  Search,
  Trash2,
} from 'lucide-react';
import { useAppLanguage } from '../i18n';
import type { Book, Entry } from '../lib/api';
import { localDate } from '../lib/localDate';
import { Connections } from './Connections';

type Props = {
  token: string;
  book: Book;
  entries: Entry[];
  onEdit: () => void;
  onDelete: () => void;
  connectionsRevision: number;
  onBrain: () => void;
  onReflect: () => void;
  onOpenEntry: (e: Entry) => void;
};

export function JournalView({
  book,
  token,
  entries,
  onEdit,
  onDelete,
  connectionsRevision,
  onBrain,
  onOpenEntry,
  onReflect,
}: Props) {
  const { t, locale } = useAppLanguage();
  const [links, setLinks] = useState(false);
  const [query, setQuery] = useState('');
  const [day, setDay] = useState('');
  const [limit, setLimit] = useState(5);
  const byChapter = book.organization === 'chapter';
  const term = query.trim().toLowerCase();
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key = byChapter ? entry.chapter?.trim() || '' : localDate(new Date(entry.createdAt));
    if (day && key !== day) continue;
    if (
      term &&
      ![entry.chapter, entry.original, entry.approved?.note, entry.passage].some((value) =>
        value?.toLowerCase().includes(term),
      )
    )
      continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(entry);
  }
  const sorted = [...groups.keys()].sort((a, b) =>
    byChapter
      ? !a
        ? 1
        : !b
          ? -1
          : a.localeCompare(b, locale, { numeric: true })
      : b.localeCompare(a),
  );
  const recentChapter = entries[0]?.chapter?.trim() || '';
  const expanded = byChapter && groups.has(recentChapter) ? recentChapter : sorted[0];
  const visible = byChapter || term ? sorted : sorted.slice(0, limit);
  const searchLabel = t(
    'Search reflections or passages',
    'विचार या अंश खोजें',
    'विचार किंवा उतारे शोधा',
  );
  return (
    <div className="animate-rise max-w-3xl mx-auto space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-auto break-words">
          <h1 className="text-3xl">{t('Your journal', 'आपकी डायरी', 'तुमची दैनंदिनी')}</h1>
          <p className="text-muted text-sm">
            {book.title} · {entries.length}{' '}
            {t(entries.length === 1 ? 'reflection' : 'reflections', 'विचार', 'विचार')}
          </p>
        </div>
        <button
          onClick={onReflect}
          className="min-h-11 px-4 rounded-2xl bg-forest text-ivory font-bold text-sm flex items-center gap-2 hover:bg-forest-soft"
        >
          <PenLine size={16} />
          {t('New reflection', 'नया विचार', 'नवा विचार')}
        </button>
        <div className="flex items-center gap-2 w-full border-t border-line pt-2">
          <button
            onClick={onEdit}
            className="inline-flex items-center justify-center gap-2 px-3 rounded-xl min-h-11 bg-mist text-sm font-bold text-forest hover:bg-sage/50"
          >
            <PenLine size={16} />
            {t('Edit journal', 'डायरी बदलें', 'दैनंदिनी बदला')}
          </button>
          <button
            onClick={onDelete}
            className="inline-flex items-center justify-center gap-2 px-3 rounded-xl min-h-11 text-sm font-bold text-clay-deep hover:bg-[#F6E2DD]"
          >
            <Trash2 size={16} />
            {t('Delete journal', 'डायरी हटाएँ', 'दैनंदिनी हटवा')}
          </button>
        </div>
      </header>
      <button className="brain-link" onClick={onBrain}>
        <Orbit size={23} />
        <strong>{t('Digital Brain', 'विचारों का नक्शा', 'विचारांचा नकाशा')}</strong>
        <ChevronRight size={18} />
      </button>
      <div className="flex p-1 rounded-2xl bg-cream text-sm font-bold">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            onClick={() => setLinks(value)}
            aria-pressed={links === value}
            className="flex flex-1 items-center justify-center gap-2 min-h-11 rounded-xl aria-pressed:bg-ivory aria-pressed:shadow-sm"
          >
            {value ? (
              <>
                <Link2 size={17} />
                {t('Connections', 'संबंध', 'दुवे')}
              </>
            ) : (
              <>
                <NotebookText size={17} />
                {t('Reflections', 'विचार', 'विचार')}
              </>
            )}
          </button>
        ))}
      </div>
      {links ? (
        <Connections
          key={connectionsRevision}
          openEntry={onOpenEntry}
          token={token}
          bookId={book._id}
        />
      ) : !entries.length ? (
        <p className="text-muted text-center py-12">
          {t(
            'Your saved reflections for this book will appear here.',
            'इस किताब पर आपके विचार यहाँ दिखेंगे।',
            'या पुस्तकावरील तुमचे विचार इथे दिसतील.',
          )}
        </p>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="relative flex-1">
              <Search className="absolute top-4 left-3 text-muted" size={16} />
              <input
                type="search"
                aria-label={searchLabel}
                placeholder={searchLabel}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full h-12 rounded-2xl pl-10 pr-3 bg-ivory outline-none focus:ring-2 focus:ring-sage"
              />
            </label>
            {!byChapter && (
              <label className="flex items-center gap-3 text-sm text-muted font-bold">
                {t('Find by date', 'तारीख से खोजें', 'तारखेनुसार शोधा')}
                <input
                  type="date"
                  className="bg-ivory h-12 px-3 rounded-2xl flex-1"
                  value={day}
                  onChange={(event) => setDay(event.target.value)}
                />
              </label>
            )}
          </div>
          {(day || term) && (
            <div className="flex justify-between items-center text-sm text-muted">
              <span role="status">
                {[...groups.values()].reduce((n, list) => n + list.length, 0)}{' '}
                {t('results', 'परिणाम', 'निकाल')}
              </span>
              <button
                onClick={() => {
                  setQuery('');
                  setDay('');
                  setLimit(5);
                }}
                className="min-h-11 font-bold text-forest underline"
              >
                {t('Clear filters', 'फ़िल्टर हटाएँ', 'फिल्टर काढा')}
              </button>
            </div>
          )}
          {!visible.length && (
            <p className="text-center py-8 text-muted">
              {t('No matching entries', 'कुछ नहीं मिला', 'काही सापडलं नाही')}
            </p>
          )}
          <div className="space-y-2" key={JSON.stringify([day, term])}>
            {visible.map((key) => {
              const list = groups.get(key)!;
              const date = new Date(list[0].createdAt);
              return (
                <details
                  key={key}
                  open={key === expanded}
                  className="group bg-ivory border border-line rounded-[18px] open:border-sage overflow-hidden"
                >
                  <summary className="flex items-center gap-3 px-4 py-4 cursor-pointer hover:bg-mist group-open:bg-mist [&::-webkit-details-marker]:hidden">
                    {byChapter ? (
                      <LibraryBig size={18} className="shrink-0" />
                    ) : (
                      <CalendarDays size={18} className="shrink-0" />
                    )}
                    <strong className="flex-1">
                      {byChapter
                        ? key || t('No chapter', 'अध्याय नहीं', 'प्रकरण नाही')
                        : date.toLocaleDateString(locale, {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                    </strong>
                    <span className="text-sm text-muted tabular-nums">{list.length}</span>
                    <ChevronRight size={18} className="group-open:rotate-90 transition-transform" />
                  </summary>
                  <div className="divide-y divide-line px-2">
                    {list.map((entry) => (
                      <button
                        key={entry._id}
                        onClick={() => onOpenEntry(entry)}
                        className="flex items-center w-full gap-3 text-left px-3 py-4 hover:bg-paper"
                      >
                        <span className="flex-1 min-w-0">
                          <time dateTime={entry.createdAt} className="text-sm font-bold text-muted">
                            {new Date(entry.createdAt).toLocaleString(locale, {
                              ...(byChapter && { dateStyle: 'medium' }),
                              timeStyle: 'short',
                            })}
                          </time>
                          <span className="prose-text line-clamp-2 mt-1">
                            {entry.approved?.note || entry.original}
                          </span>
                        </span>
                        <ChevronRight size={16} className="shrink-0" />
                      </button>
                    ))}
                  </div>
                </details>
              );
            })}
            {visible.length < sorted.length && (
              <button
                className="w-full font-bold py-4 hover:underline"
                onClick={() => setLimit((n) => n + 5)}
              >
                {t('Show older dates', 'पुरानी तारीखें देखें', 'जुन्या तारखा पहा')}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
