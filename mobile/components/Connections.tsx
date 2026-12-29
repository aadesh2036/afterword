import { MotionModal } from './Motion';
import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useEffect, useState } from 'react';
import { request, type Entry } from '../services/journal';
import { Text, View } from 'react-native';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { TactilePress } from './Motion';
import { Page, ui, palette as c } from './JournalUI';
import { EntryDetails } from './LibraryViews';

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

function useConnections(token: string) {
  const [feed, setFeed] = useState<Feed>();
  const { t } = useAppLanguage();
  const [original, setOriginal] = useState<{ source: Source; entry: Entry }>();
  const [error, setError] = useState(false);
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
        if (active) setError(true);
      }
    }
    void load(0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [token, revision]);

  async function act(action: Source | 'retry' | 'refresh' | { dismiss: string }) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      if (typeof action === 'object' && 'id' in action) {
        const entry = await request<Entry>('/books/' + action.book + '/items/' + action.id, token);
        setOriginal({ entry, source: action });
      } else {
        if (typeof action === 'object')
          await request('/connections/' + action.dismiss, token, undefined, 'DELETE');
        if (action === 'retry') await request('/connections/retry', token, {});
        refresh((v) => v + 1);
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return {
    canRefresh: !!error || paused,
    feed,
    original,
    error: error && t('Could not update connections.', 'संबंध नहीं खुले।', 'धागे उघडले नाहीत.'),
    act,
    busy,
    close: () => setOriginal(undefined),
  };
}

export function Connections({ token, bookId }: { token: string; bookId: string }) {
  const { t } = useAppLanguage();
  const labels = {
    shared: t('Shared idea', 'समान विचार', 'समान विचार'),
    contrast: t('Different views', 'अलग दृष्टिकोण', 'वेगळे दृष्टिकोन'),
    complement: t('Complementary ideas', 'पूरक विचार', 'पूरक विचार'),
    application: t('Idea in practice', 'विचार का उपयोग', 'विचाराचा वापर'),
  };
  const { canRefresh, feed, original, error, act, busy, close } = useConnections(token);
  const [expanded, setExpanded] = useState<string | null>();
  const priority = (card: Card) => Number(card.pair.some((source) => source.book === bookId));
  const cards = [...(feed?.cards ?? [])].sort((a, b) => priority(b) - priority(a));
  const opened = expanded === undefined ? cards[0]?._id : expanded;
  if (!feed && !error)
    return (
      <Text style={ui.small}>{t('Loading connections…', 'संबंध खुल रहे हैं…', 'धागे उघडत आहेत…')}</Text>
    );
  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      <View style={ui.row}>
        <PageGuide page="connections" />
        <Text accessibilityRole="header" style={[ui.title, { fontSize: 23, flex: 1 }]}>
          {t('Connections', 'विचारों के बीच संबंध', 'विचारांचे धागे')}
        </Text>
      </View>
      {cards.length
        ? cards.map((card) => {
            const open = opened === card._id;
            const Arrow = open ? ChevronDown : ChevronRight;
            return (
              <View key={card._id} style={[ui.panel, open && { backgroundColor: c.mist }]}>
                <TactilePress
                  onPress={() => setExpanded(open ? null : card._id)}
                  accessibilityState={{ expanded: open }}
                  style={ui.row}
                >
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={ui.eyebrow}>{labels[card.relation]}</Text>
                    <Text style={ui.label}>{card.title}</Text>
                    {!open && (
                      <Text style={ui.small}>{card.pair.map((s) => s.title).join(' · ')}</Text>
                    )}
                  </View>
                  <Arrow size={20} color={c.forest} />
                </TactilePress>
                {open && (
                  <>
                    {card.pair.map((s) => (
                      <TactilePress
                        key={s.id}
                        disabled={busy}
                        accessibilityHint={t(
                          'Open original reflection',
                          'मूल विचार खोलें',
                          'मूळ विचार उघडा',
                        )}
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
                      <Text style={[ui.italic, { fontSize: 17, lineHeight: 25 }]}>
                        {card.question}
                      </Text>
                    )}
                    <View style={[ui.row, { justifyContent: 'space-between' }]}>
                      <TactilePress
                        disabled={busy}
                        onPress={() => act({ dismiss: card._id })}
                        style={{ minHeight: 48, justifyContent: 'center' }}
                      >
                        <Text style={ui.small}>{t('Dismiss', 'हटाएँ', 'बाजूला ठेवा')}</Text>
                      </TactilePress>
                    </View>
                  </>
                )}
              </View>
            );
          })
        : !error && (
            <Text style={ui.small}>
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
            </Text>
          )}
      {!!error && <Text style={ui.small}>{error}</Text>}
      {(canRefresh || feed?.retry) && (
        <TactilePress
          disabled={busy}
          onPress={() => act(canRefresh && !feed?.retry ? 'refresh' : 'retry')}
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={ui.label}>
            {canRefresh && !feed?.retry
              ? t('Refresh', 'फिर देखें', 'पुन्हा पहा')
              : t('Retry discovery', 'फिर खोजें', 'पुन्हा शोधा')}
          </Text>
        </TactilePress>
      )}
      {original && (
        <MotionModal onRequestClose={close} animationType="slide">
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
        </MotionModal>
      )}
    </View>
  );
}
