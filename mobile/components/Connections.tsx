import { useEffect, useState } from 'react';
import { request, type Entry } from '../services/journal';
import { Modal, Text, View } from 'react-native';
import { ChevronRight, Link2 } from 'lucide-react-native';
import { TactilePress } from './Motion';
import { Page, ui, palette as c } from './JournalUI';
import { EntryDetails } from './LibraryViews';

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
    <View style={{ gap: 10, marginTop: 8 }}>
      <View style={ui.row}>
        <Link2 size={22} color={c.forest} />
        <Text accessibilityRole="header" style={[ui.title, { fontSize: 23 }]}>
          Connections
        </Text>
      </View>
      {card ? (
        <View style={[ui.panel, { backgroundColor: '#E8EEDC', gap: 14 }]}>
          <Text style={ui.eyebrow}>{labels[card.relation]}</Text>
          <Text style={[ui.title, { fontSize: 22, lineHeight: 28 }]}>{card.title}</Text>
          {card.pair.map((s) => (
            <TactilePress
              key={s.id}
              disabled={busy}
              accessibilityHint="Open original reflection"
              onPress={() => act(s)}
              style={[ui.panel, { padding: 13, gap: 6 }]}
            >
              <View style={ui.row}>
                <Text style={[ui.label, { flex: 1, fontSize: 16 }]}>{s.title}</Text>
                <ChevronRight color={c.forest} size={18} />
              </View>
              <Text style={ui.body}>{s.text}</Text>
            </TactilePress>
          ))}
          <Text style={ui.prose}>{card.explanation}</Text>
          {!!card.question && (
            <Text style={[ui.italic, { fontSize: 17, lineHeight: 25 }]}>{card.question}</Text>
          )}
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            <TactilePress
              disabled={busy}
              onPress={() => act('dismiss')}
              style={{ minHeight: 48, justifyContent: 'center' }}
            >
              <Text style={ui.small}>Dismiss</Text>
            </TactilePress>
            {feed && feed.cards.length > 1 && (
              <TactilePress onPress={next} style={[ui.row, { minHeight: 48 }]}>
                <Text style={ui.label}>Next</Text>
                <ChevronRight size={18} color={c.forest} />
              </TactilePress>
            )}
          </View>
        </View>
      ) : (
        !error && (
          <Text style={ui.small}>
            {feed?.pending
              ? 'Looking for links across your books…'
              : 'When ideas from different books connect, you’ll find them here.'}
          </Text>
        )
      )}
      {!!error && <Text style={ui.small}>{error}</Text>}
      {(canRefresh || feed?.retry) && (
        <TactilePress
          disabled={busy}
          onPress={() => act(canRefresh && !feed?.retry ? 'refresh' : 'retry')}
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={ui.label}>{canRefresh && !feed?.retry ? 'Refresh' : 'Retry discovery'}</Text>
        </TactilePress>
      )}
      {original && (
        <Modal onRequestClose={close} animationType="slide">
          <Page>
            <EntryDetails
              book={{
                _id: original.source.book,
                title: original.source.title,
                organization: 'date',
              }}
              entry={original.entry}
              tab="Connections"
              back={close}
            />
          </Page>
        </Modal>
      )}
    </View>
  );
}
