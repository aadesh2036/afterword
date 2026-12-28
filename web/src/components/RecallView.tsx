import { useEffect, useState } from 'react';
import { ArrowRight, Check, Layers, Lightbulb, LoaderCircle, RefreshCw } from 'lucide-react';
import { useAppLanguage } from '../i18n';
import { request, type Book } from '../lib/api';
import { localDate } from '../lib/localDate';

type Schedule = { stage: number; dueOn: string | null };
type Card = Schedule & {
  _id: string;
  itemId: string;
  question: string;
  hint: string;
  answer: string;
  chapter?: string;
  createdAt: string;
};
type Deck = { cards: Card[]; pending: number; failed: number; missing: number };
type Rating = 'again' | 'good' | 'easy';

function useDeck(path: string, token: string) {
  const [deck, setDeck] = useState<Deck>();
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState({ retry: false });
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    async function load(attempt: number) {
      try {
        if (!attempt && revision.retry)
          await request(path + '/prepare', token, { retry: true }, 'POST', signal);
        let result = await request<Deck>(path, token, undefined, 'GET', signal);
        if (!attempt && result.missing && !revision.retry) {
          // Keep the existing deck usable even if preparing old notes fails.
          if (!signal.aborted) setDeck(result);
          await request(path + '/prepare', token, { retry: false }, 'POST', signal);
          result = await request<Deck>(path, token, undefined, 'GET', signal);
        }
        if (signal.aborted) return;
        setDeck((prev) => {
          // Older due cards come first. Append newly generated cards without moving the current one.
          const order = new Map(prev?.cards.map((card, i) => [card._id, i]));
          const cards = [...result.cards].sort(
            (a, b) =>
              (order.get(a._id) ?? Infinity) - (order.get(b._id) ?? Infinity) ||
              (a.dueOn || '').localeCompare(b.dueOn || ''),
          );
          return { ...result, cards };
        });
        if (result.pending && attempt < 20) timer = setTimeout(() => load(attempt + 1), 5000);
        else setPaused(!!(result.pending || result.missing));
      } catch {
        if (!signal.aborted) setError(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    setLoading(true);
    setPaused(false);
    setError(false);
    void load(0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, path, revision]);
  return { deck, loading, paused, error, reload: (retry: boolean) => setRevision({ retry }) };
}

const primary =
  'min-h-12 flex items-center justify-center gap-2 px-5 py-3 bg-forest hover:bg-forest-soft text-ivory rounded-2xl font-bold';
const secondary =
  'min-h-11 flex items-center justify-center gap-2 font-bold text-forest text-sm hover:underline';

export function RecallView({
  book,
  token,
  onReflect,
}: {
  book: Book;
  token: string;
  onReflect: () => void;
}) {
  const { t, locale } = useAppLanguage();
  const path = '/books/' + book._id + '/recall';
  const { deck, loading, paused, error, reload } = useDeck(path, token);
  const [practice, setPractice] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  // Keep local rating results separate so an in-flight poll can't undo a saved review.
  const [ratings, setRatings] = useState<Record<string, Schedule>>({});
  const today = localDate();
  const all = deck?.cards.map((card) => ({ ...card, ...ratings[card._id] })) ?? [];
  const due = all.filter((card) => !card.dueOn || card.dueOn <= today);
  const done = new Set(seen);
  const queue = (practice ? all : due).filter((card) => !done.has(card._id));
  const card = queue[0];
  const total = queue.length + seen.length;
  const preparing = !!deck?.pending && !paused && !error;
  const waiting = preparing || loading;
  const failed = !!deck?.failed;
  const start = (full: boolean) => {
    setPractice(full);
    setSeen([]);
  };
  const practiceLabel = t('Practice all', 'सभी कार्ड का अभ्यास', 'सर्व कार्डांचा सराव');
  const reviewLabel = t('Due today', 'आज दोहराएँ', 'आजची उजळणी');
  const nextDue = all
    .map((card) => card.dueOn)
    .filter((day): day is string => !!day && day > today)
    .sort()[0];

  return (
    <section className="max-w-xl mx-auto space-y-4 animate-rise">
      <header className="flex flex-wrap justify-between items-center gap-2">
        <div className="min-w-0">
          <h1 className="text-3xl">{t('Recall', 'दोहराएँ', 'उजळणी')}</h1>
          <p className="text-muted text-sm">{book.title}</p>
        </div>
        {card && (
          <span className="rounded-full px-3 py-1.5 text-forest text-sm font-bold bg-mist">
            {practice ? practiceLabel : reviewLabel} · {seen.length + 1} / {total}
          </span>
        )}
      </header>
      {waiting && (
        <p role="status" className="flex gap-2 items-center text-sm text-muted">
          <LoaderCircle size={16} className="motion-safe:animate-spin" />
          {preparing
            ? t(
                'Preparing idea cards from your reflections…',
                'आपके विचारों से कार्ड बन रहे हैं…',
                'तुमच्या विचारांवरून कार्ड बनत आहेत…',
              )
            : t('Loading cards…', 'कार्ड लोड हो रहे हैं…', 'कार्ड लोड होत आहेत…')}
        </p>
      )}
      {(error || paused || failed) && !loading && (
        <div className="rounded-2xl bg-cream px-4 py-2 flex flex-wrap gap-x-3 justify-between items-center text-sm">
          <p role="status">
            {error
              ? t('Could not refresh cards.', 'कार्ड लोड नहीं हुए।', 'कार्ड लोड झाले नाहीत.')
              : paused
                ? t('Cards are still being prepared.', 'कार्ड अभी बन रहे हैं।', 'कार्ड अजून बनत आहेत.')
                : t(
                    'Some reflections couldn’t become cards.',
                    'कुछ विचारों के कार्ड नहीं बने।',
                    'काही विचारांची कार्डे बनली नाहीत.',
                  )}
          </p>
          <button className={secondary} onClick={() => reload(failed && !error && !paused)}>
            <RefreshCw size={15} />
            {failed && !error && !paused
              ? t('Retry', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')
              : t('Refresh', 'फिर देखें', 'पुन्हा पहा')}
          </button>
        </div>
      )}

      {card ? (
        <>
          <div className="h-1.5 bg-cream rounded-full overflow-hidden">
            <div
              className="h-full bg-forest rounded-full transition-all"
              style={{ width: ((seen.length + 1) / total) * 100 + '%' }}
            />
          </div>
          <IdeaCard
            key={card._id}
            card={card}
            practice={practice}
            onNext={async (rating) => {
              if (rating) {
                const schedule = await request<Schedule>(
                  path + '/' + card._id,
                  token,
                  { rating, today: localDate() },
                  'PATCH',
                );
                setRatings((prev) => ({ ...prev, [card._id]: schedule }));
              }
              setSeen((prev) => [...prev, card._id]);
            }}
          />
          {practice && (
            <button onClick={() => start(false)} className={secondary + ' mx-auto'}>
              {t('Leave practice', 'अभ्यास से बाहर आएँ', 'सराव थांबवा')}
            </button>
          )}
        </>
      ) : !waiting && !!all.length ? (
        <div className="rounded-[26px] bg-ivory p-7 text-center space-y-4">
          <Check className="mx-auto p-3 bg-mist rounded-full" size={52} />
          <h2 className="text-3xl">
            {seen.length
              ? t('Round complete', 'दौर पूरा हुआ', 'फेरी पूर्ण झाली')
              : t('All caught up', 'आज का अभ्यास पूरा हुआ', 'आजची उजळणी झाली')}
          </h2>
          {!!seen.length && (
            <p className="text-muted">
              {t('Cards reviewed', 'दोहराए गए कार्ड', 'सराव केलेली कार्डे')} · {seen.length}
            </p>
          )}
          {due.length ? (
            <button className={primary + ' mx-auto'} onClick={() => start(false)}>
              {t('Review again', 'फिर दोहराएँ', 'पुन्हा उजळणी करा')} · {due.length}
              <ArrowRight size={16} />
            </button>
          ) : (
            nextDue && (
              <p className="text-muted">
                {t('Next review', 'अगली बार', 'पुढील उजळणी')} ·{' '}
                {new Date(nextDue + 'T12:00:00').toLocaleDateString(locale, {
                  day: 'numeric',
                  month: 'long',
                })}
              </p>
            )
          )}
          <button className={secondary + ' mx-auto'} onClick={() => start(true)}>
            <Layers size={18} />
            {practiceLabel} · {all.length}
          </button>
        </div>
      ) : !waiting && !error && !paused && !failed && deck ? (
        <div className="rounded-[26px] bg-ivory p-7 text-center space-y-4">
          <Layers className="mx-auto" size={32} />
          <h2 className="text-2xl">
            {t('An idea worth revisiting', 'फिर से सोचें', 'पुन्हा विचार करा')}
          </h2>
          <p>
            {t(
              'Save your first reflection to make idea cards.',
              'कार्ड बनाने के लिए अपना पहला विचार सहेजें।',
              'कार्ड बनवण्यासाठी पहिला विचार जतन करा.',
            )}
          </p>
          <button onClick={onReflect} className={primary + ' mx-auto'}>
            {t('Reflect now', 'अभी लिखें', 'आता लिहा')}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function IdeaCard({
  card,
  practice,
  onNext,
}: {
  card: Card;
  practice: boolean;
  onNext: (rating?: Rating) => Promise<void>;
}) {
  const { t, locale } = useAppLanguage();
  const [hint, setHint] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  async function advance(rating?: Rating) {
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      await onNext(rating);
    } catch {
      setError(true);
      setSaving(false);
    }
  }
  const days = (step: number) => {
    const n = [0, 1, 3, 7, 14, 30, 60][Math.min(6, card.stage + step)];
    return n + t(n === 1 ? ' day' : ' days', ' दिन', ' दिवस');
  };
  const grades = [
    ['again', t('Again', 'फिर से', 'पुन्हा'), t('Today', 'आज', 'आज'), 'bg-cream text-clay-deep'],
    ['good', t('Good', 'अच्छा', 'छान'), days(1), 'bg-mist text-forest'],
    ['easy', t('Easy', 'आसान', 'सोपे'), days(2), 'bg-forest text-ivory'],
  ] as const;
  return (
    <div className="space-y-4 animate-rise">
      <article
        className="bg-ivory border border-line rounded-[26px] overflow-hidden shadow-sm"
        aria-live="polite"
      >
        <div className="bg-mist px-5 py-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2 text-muted text-sm font-bold">
            <Layers size={18} className="shrink-0" />
            {[
              card.chapter,
              new Date(card.createdAt).toLocaleDateString(locale, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
          <h2 className="text-2xl sm:text-3xl leading-snug">{card.question}</h2>
          {!reveal && (
            <div>
              <button className={secondary} aria-expanded={hint} onClick={() => setHint(!hint)}>
                <Lightbulb size={18} />
                {hint
                  ? t('Hide hint', 'संकेत छिपाएँ', 'संकेत लपवा')
                  : t('Show hint', 'संकेत देखें', 'संकेत पहा')}
              </button>
              {hint && <p className="text-forest leading-relaxed">{card.hint}</p>}
            </div>
          )}
        </div>
        <div className="p-5 sm:p-7">
          {reveal ? (
            <div className="animate-rise">
              <p className="eyebrow mb-2">{t('Key idea', 'मुख्य विचार', 'मुख्य कल्पना')}</p>
              <p className="prose-text">{card.answer}</p>
            </div>
          ) : (
            <button className={primary + ' w-full'} onClick={() => setReveal(true)}>
              {t('Reveal answer', 'उत्तर देखें', 'उत्तर पहा')}
              <ArrowRight size={18} />
            </button>
          )}
        </div>
      </article>
      {practice ? (
        <div className="text-center space-y-3">
          <p className="text-sm text-muted">
            {t(
              'Practice keeps your review dates unchanged.',
              'अभ्यास से तारीखें नहीं बदलेंगी।',
              'सरावामुळे उजळणीच्या तारखा बदलणार नाहीत.',
            )}
          </p>
          {reveal && (
            <button className={primary + ' w-full'} onClick={() => void advance()}>
              {t('Next', 'अगला', 'पुढे')}
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      ) : (
        reveal && (
          <div className="text-center space-y-3">
            <p className="font-bold">
              {t('How well did you remember?', 'कितना याद था?', 'किती आठवलं?')}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {grades.map(([rating, label, interval, color]) => (
                <button
                  key={rating}
                  disabled={saving}
                  className={color + ' rounded-2xl py-3 disabled:opacity-60 hover:shadow-md'}
                  onClick={() => void advance(rating)}
                >
                  <strong className="block">{label}</strong>
                  <span className="text-sm">{interval}</span>
                </button>
              ))}
            </div>
            {error && (
              <p role="alert" className="text-clay">
                {t(
                  'Could not save. Please try again.',
                  'सहेजा नहीं गया। फिर कोशिश करें।',
                  'जतन झाले नाही. पुन्हा प्रयत्न करा.',
                )}
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}
