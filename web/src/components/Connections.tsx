import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useEffect, useState } from 'react';
import { request, type Entry } from '../lib/api';
import { ChevronRight } from 'lucide-react';

type Source = { book: string; id: string; title: string; text: string };
type Card = {
  _id: string;
  title: string;
  relation: 'shared' | 'contrast' | 'complement' | 'application';
  pair: Source[];
  explanation: string;
  question?: string;
};
type Feed = { cards: Card[]; retry: boolean; pending: boolean };

function useConnections(token: string, openEntry: (entry: Entry) => void) {
  const [feed, setFeed] = useState<Feed>();
  const { t } = useAppLanguage();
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
        if (active)
          setError(
            t('Could not refresh connections.', 'संबंध अपडेट नहीं हुए।', 'दुवे अद्ययावत झाले नाहीत.'),
          );
      }
    }
    void load(0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, revision]);
  async function act(action: Source | 'retry' | 'dismiss' | 'refresh', cardId = '') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (typeof action === 'object') {
        const entry = await request<Entry>('/books/' + action.book + '/items/' + action.id, token);
        openEntry(entry);
      } else {
        if (action === 'dismiss')
          await request('/connections/' + cardId, token, undefined, 'DELETE');
        if (action === 'retry') await request('/connections/retry', token, {});
        refresh((v) => v + 1);
      }
    } catch {
      setError(
        t(
          'Could not open or update this connection.',
          'संबंध नहीं खुला या अपडेट नहीं हुआ।',
          'दुवा उघडता किंवा बदलता आला नाही.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    canRefresh: !!error || paused,
    feed,
    error,
    act,
    busy,
  };
}

export function Connections({
  token,
  bookId,
  openEntry,
}: {
  token: string;
  bookId: string;
  openEntry: (entry: Entry) => void;
}) {
  const { t } = useAppLanguage();
  const labels = {
    shared: t('Shared idea', 'समान विचार', 'समान विचार'),
    contrast: t('Different views', 'अलग दृष्टिकोण', 'वेगळे दृष्टिकोन'),
    complement: t('Complementary ideas', 'पूरक विचार', 'पूरक विचार'),
    application: t('Idea in practice', 'विचार का उपयोग', 'विचाराचा वापर'),
  };
  const { canRefresh, feed, error, act, busy } = useConnections(token, openEntry);
  const current = (card: Card) => Number(card.pair.some((source) => source.book === bookId));
  const cards = [...(feed?.cards ?? [])].sort((a, b) => current(b) - current(a));
  if (!feed && !error)
    return <p role="status">{t('Loading connections…', 'संबंध लोड हो रहे हैं…', 'दुवे लोड होत आहेत…')}</p>;
  return (
    <section className="mt-8 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl">
          {t('Across your library', 'आपकी किताबों के बीच', 'तुमच्या पुस्तकांमधले दुवे')}
        </h2>
        <PageGuide page="connections" />
      </div>
      {cards.length
        ? cards.map((card, index) => (
            <details
              key={card._id}
              open={index === 0}
              className="group rounded-2xl bg-ivory border border-line open:border-sage overflow-hidden"
            >
              <summary className="flex gap-3 px-5 py-4 items-center cursor-pointer hover:bg-mist group-open:bg-mist [&::-webkit-details-marker]:hidden">
                <span className="flex-1 space-y-1">
                  <span className="eyebrow block">{labels[card.relation]}</span>
                  <strong className="block text-lg">{card.title}</strong>
                  <span className="block text-sm text-muted">
                    {card.pair.map((s) => s.title).join(' · ')}
                  </span>
                </span>
                <ChevronRight
                  size={20}
                  className="shrink-0 group-open:rotate-90 transition-transform"
                />
              </summary>
              <article className="p-5 space-y-4">
                <p className="prose-text">{card.explanation}</p>
                <div className="grid md:grid-cols-2 gap-3">
                  {card.pair.map((s) => (
                    <button
                      key={s.id}
                      disabled={busy}
                      onClick={() => act(s)}
                      className="bg-paper rounded-xl p-4 text-left hover:bg-mist"
                    >
                      <strong className="flex justify-between gap-2 mb-2">
                        {s.title}
                        <ChevronRight size={18} />
                      </strong>
                      {s.text}
                    </button>
                  ))}
                </div>
                {card.question && <p className="prose-text italic">{card.question}</p>}
                <button
                  className="min-h-11 text-muted"
                  disabled={busy}
                  onClick={() => act('dismiss', card._id)}
                >
                  {t('Dismiss', 'हटाएँ', 'बाजूला ठेवा')}
                </button>
              </article>
            </details>
          ))
        : !error && (
            <p className="text-muted">
              {feed?.pending
                ? t(
                    'Looking for links across your books…',
                    'किताबों में संबंध खोज रहे हैं…',
                    'पुस्तकांमधले दुवे शोधत आहोत…',
                  )
                : t(
                    'When ideas from different books connect, you’ll find them here.',
                    'अलग-अलग किताबों के विचारों का संबंध यहाँ दिखेगा।',
                    'वेगवेगळ्या पुस्तकांतील विचारांचे दुवे इथे दिसतील.',
                  )}
            </p>
          )}
      {!!error && <p role="alert">{error}</p>}
      {(canRefresh || feed?.retry) && (
        <button
          className="font-bold min-h-11"
          disabled={busy}
          onClick={() => act(canRefresh && !feed?.retry ? 'refresh' : 'retry')}
        >
          {canRefresh && !feed?.retry
            ? t('Refresh', 'फिर देखें', 'पुन्हा पहा')
            : t('Retry discovery', 'फिर खोजें', 'पुन्हा शोधा')}
        </button>
      )}
    </section>
  );
}
