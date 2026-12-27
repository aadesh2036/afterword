import { useEffect, useState } from 'react';
import { request, type Entry } from '../lib/api';
import { ChevronRight, Link2, ArrowLeft } from 'lucide-react';

type Source = { book: string; id: string; title: string; text: string };
const labels = {
  shared: 'Shared idea',
  contrast: 'Different views',
  complement: 'Complementary ideas',
  application: 'Idea in practice',
};
type Card = {
  _id: string;
  title: string;
  relation: keyof typeof labels;
  pair: Source[];
  explanation: string;
  question?: string;
};
type Feed = { cards: Card[]; retry: boolean; pending: boolean };

function useConnections(token: string) {
  const [feed, setFeed] = useState<Feed>();
  const [index, setIndex] = useState(0);
  const [original, setOriginal] = useState<{ source: Source; entry: Entry }>();
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true,
      timer: ReturnType<typeof setTimeout>;
    async function load(attempt: number) {
      try {
        const result = await request<Feed>('/connections', token);
        if (!active) return;
        setFeed(result);
        setPaused(result.pending && attempt >= 18);
        if (result.pending && attempt < 18) timer = setTimeout(() => load(attempt + 1), 5000);
      } catch {
        if (active) setError('Could not refresh connections.');
      }
    }
    void load(0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, revision]);
  const cards = feed?.cards ?? [];
  const card = cards[index % cards.length];
  async function act(action: Source | 'retry' | 'dismiss' | 'refresh') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (typeof action === 'object') {
        const entry = await request<Entry>('/books/' + action.book + '/items/' + action.id, token);
        setOriginal({ entry, source: action });
      } else {
        if (action === 'dismiss')
          await request('/connections/' + card._id, token, undefined, 'DELETE');
        if (action === 'retry') await request('/connections/retry', token, {});
        refresh((v) => v + 1);
      }
    } catch {
      setError('Could not open or update this connection.');
    } finally {
      setBusy(false);
    }
  }
  return {
    canRefresh: !!error || paused,
    feed,
    card,
    original,
    error,
    act,
    busy,
    close: () => setOriginal(undefined),
    next: () => setIndex((i) => (i + 1) % cards.length),
  };
}

export function Connections({ token }: { token: string }) {
  const { canRefresh, feed, card, original, error, act, busy, close, next } = useConnections(token);
  if (!feed && !error) return null;
  return (
    <section className="mt-8 space-y-3">
      <h2 className="text-2xl flex items-center gap-3">
        <Link2 size={23} />
        Connections
      </h2>
      {original ? (
        <article className="rounded-2xl p-5 bg-ivory space-y-4">
          <button className="flex gap-2 items-center font-bold min-h-11" onClick={close}>
            <ArrowLeft size={18} />
            Back to Connections
          </button>
          <h3 className="text-2xl">{original.source.title}</h3>
          <p className="text-muted">
            {[original.entry.chapter, new Date(original.entry.createdAt).toLocaleDateString()]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {original.entry.approved?.note && (
            <p className="prose-text">{original.entry.approved.note}</p>
          )}
          {original.entry.original !== original.entry.approved?.note && (
            <p className="prose-text">{original.entry.original}</p>
          )}
          {original.entry.passage && (
            <blockquote className="bg-cream p-4 rounded-xl">{original.entry.passage}</blockquote>
          )}
        </article>
      ) : card ? (
        <article className="rounded-2xl bg-mist p-5 sm:p-7 space-y-4">
          <span className="eyebrow">{labels[card.relation]}</span>
          <h3 className="text-2xl">{card.title}</h3>
          <div className="grid md:grid-cols-2 gap-3">
            {card.pair.map((s) => (
              <button
                key={s.id}
                disabled={busy}
                onClick={() => act(s)}
                className="bg-ivory rounded-xl p-4 text-left hover:bg-white"
              >
                <strong className="flex justify-between gap-2 mb-2">
                  {s.title}
                  <ChevronRight size={18} />
                </strong>
                {s.text}
              </button>
            ))}
          </div>
          <p className="prose-text">{card.explanation}</p>
          {card.question && <p className="prose-text italic">{card.question}</p>}
          <div className="flex justify-between">
            <button className="min-h-11 text-muted" disabled={busy} onClick={() => act('dismiss')}>
              Dismiss
            </button>
            {feed && feed.cards.length > 1 && (
              <button onClick={next} className="font-bold">
                Next connection →
              </button>
            )}
          </div>
        </article>
      ) : (
        !error && (
          <p className="text-muted">
            {feed?.pending
              ? 'Looking for links across your books…'
              : 'When ideas from different books connect, you’ll find them here.'}
          </p>
        )
      )}
      {!!error && <p role="alert">{error}</p>}
      {(canRefresh || feed?.retry) && (
        <button
          className="font-bold min-h-11"
          disabled={busy}
          onClick={() => act(canRefresh && !feed?.retry ? 'refresh' : 'retry')}
        >
          {canRefresh && !feed?.retry ? 'Refresh' : 'Retry discovery'}
        </button>
      )}
    </section>
  );
}
