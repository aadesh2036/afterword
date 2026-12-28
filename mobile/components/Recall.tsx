import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { CheckCircle2, Lightbulb } from 'lucide-react-native';
import { useAppLanguage } from '../i18n';
import { request } from '../services/journal';
import { localDate } from '../utils/localDate';
import { Button, Copy, ui, palette as c } from './JournalUI';
import { AnimatedMeter, RecallFlipCard, SectionRise, TactilePress } from './Motion';

type Card = {
  _id: string;
  itemId: string;
  question: string;
  hint: string;
  answer: string;
  chapter?: string;
  createdAt: string;
  stage: number;
  dueOn: string | null;
};
type Feed = { cards: Card[]; pending: number; failed: number; missing: number };
type Rating = 'again' | 'good' | 'easy';

function useCards(path: string, token: string) {
  const [feed, setFeed] = useState<Feed>();
  const [reload, setReload] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    async function load(attempt: number) {
      try {
        const next = await request<Feed>(path, token, undefined, 'GET', signal);
        if (signal.aborted) return;
        if (next.missing && !attempt) {
          await request(path + '/prepare', token, { retry: false }, 'POST', signal);
          if (signal.aborted) return;
        }
        // Late cards join the end of the round. Polling must not flip the current
        // question or undo a grade submitted while a GET was in flight.
        setFeed((previous) => {
          if (!previous) return next;
          const ids = new Set(previous.cards.map((card) => card._id));
          const available = new Set(next.cards.map((card) => card._id));
          return {
            ...next,
            cards: [
              ...previous.cards.filter((card) => available.has(card._id)),
              ...next.cards.filter((card) => !ids.has(card._id)),
            ],
          };
        });
        setFailed(false);
        const waiting = next.pending + next.missing > 0;
        setPaused(waiting && attempt >= 20);
        if (waiting && attempt < 20) timer = setTimeout(() => load(attempt + 1), 5000);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void load(0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [path, token, reload]);

  async function refresh() {
    setRetrying(true);
    try {
      if (feed?.failed && !failed && !paused)
        await request(path + '/prepare', token, { retry: true });
      setReload((v) => v + 1);
    } catch {
      setFailed(true);
    } finally {
      setRetrying(false);
    }
  }

  return { feed, setFeed, paused, failed, retrying, refresh };
}

export function Recall({
  token,
  bookId,
  reflect,
}: {
  token: string;
  bookId: string;
  reflect: () => void;
}) {
  const { t, locale } = useAppLanguage();
  const path = '/books/' + bookId + '/recall';
  const { feed, setFeed, paused, failed, retrying, refresh } = useCards(path, token);
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const lock = useRef(false);
  const today = localDate(new Date());
  const cards = feed?.cards ?? [];
  const due = cards.filter((card) => !card.dueOn || card.dueOn <= today);
  const remaining = (all ? cards : due).filter((card) => !reviewed.has(card._id));
  const card = remaining[0];
  const total = reviewed.size + remaining.length;
  const waiting = !!feed && (feed.pending > 0 || feed.missing > 0);
  const practice = t('Practice all', 'सभी का अभ्यास', 'सर्वांचा सराव');

  function start(practiceAll: boolean) {
    setReviewed(new Set());
    setAll(practiceAll);
    setSaveError(false);
  }

  async function grade(rating: Rating) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      const { stage, dueOn } = await request<Pick<Card, 'stage' | 'dueOn'>>(
        path + '/' + card._id,
        token,
        { rating, today: localDate(new Date()) },
        'PATCH',
      );
      setFeed(
        (old) =>
          old && {
            ...old,
            cards: old.cards.map((c) => (c._id === card._id ? { ...c, stage, dueOn } : c)),
          },
      );
      setReviewed((old) => new Set(old).add(card._id));
    } catch {
      setSaveError(true);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      {card ? (
        <>
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            <Text style={[ui.label, { flex: 1 }]}>
              {all ? practice : t('Due today', 'आज का अभ्यास', 'आजची उजळणी')}
            </Text>
            <Text style={ui.small}>
              {reviewed.size + 1} / {total}
            </Text>
          </View>
          <AnimatedMeter
            progress={(reviewed.size + 1) / total}
            color={c.forest}
            trackColor={c.cream}
            height={6}
          />
          <Idea
            key={(all ? 'practice' : 'review') + card._id}
            card={card}
            grade={grade}
            saving={saving}
            error={saveError}
            next={
              all ? () => setReviewed((previous) => new Set(previous).add(card._id)) : undefined
            }
          />
          {all ? (
            <Button
              light
              title={t('Leave practice', 'अभ्यास से बाहर आएँ', 'सराव थांबवा')}
              onPress={() => start(false)}
            />
          ) : (
            !reviewed.size && (
              <Button
                light
                disabled={saving}
                title={practice + ' · ' + cards.length}
                onPress={() => start(true)}
              />
            )
          )}
        </>
      ) : cards.length ? (
        <SectionRise style={ui.panel}>
          <CheckCircle2 size={30} color={c.forest} />
          <Text style={ui.title}>
            {reviewed.size
              ? t('Round complete', 'अभ्यास पूरा हुआ', 'सराव पूर्ण झाला')
              : t('All caught up', 'आज का अभ्यास पूरा है', 'आजची उजळणी झाली')}
          </Text>
          {reviewed.size > 0 && (
            <Text style={ui.body}>
              {t('Cards reviewed', 'दोहराए गए कार्ड', 'उजळणी केलेली कार्डे')} · {reviewed.size}
            </Text>
          )}
          {due.length ? (
            <Button
              title={
                (all
                  ? t('Due today', 'आज का अभ्यास', 'आजची उजळणी')
                  : t('Try again', 'फिर अभ्यास करें', 'पुन्हा सराव करा')) +
                ' · ' +
                due.length
              }
              onPress={() => start(false)}
            />
          ) : (
            <Text style={ui.small}>
              {t('Next review', 'अगला अभ्यास', 'पुढची उजळणी')} ·{' '}
              {new Date(cards.map((c) => c.dueOn).sort()[0] + 'T12:00:00').toLocaleDateString(
                locale,
              )}
            </Text>
          )}
          <Button title={practice + ' · ' + cards.length} light onPress={() => start(true)} />
        </SectionRise>
      ) : feed && !waiting && !feed.failed && !failed ? (
        <View style={ui.panel}>
          <Copy>
            {t(
              'Save a reflection to practice its ideas here.',
              'अभ्यास के लिए एक विचार सहेजें।',
              'सरावासाठी एखादा विचार जतन करा.',
            )}
          </Copy>
          <Button title={t('Reflect', 'मन की बात', 'मनातलं लिहा')} onPress={reflect} />
        </View>
      ) : null}
      {(!feed || waiting) && !failed && (
        <View style={ui.row}>
          {!paused && <ActivityIndicator color={c.forest} />}
          <Text style={[ui.small, { flex: 1 }]}>
            {feed
              ? t(
                  'Preparing cards from your ideas…',
                  'आपके विचारों से कार्ड बन रहे हैं…',
                  'तुमच्या विचारांवरून कार्डे तयार होत आहेत…',
                )
              : t('Loading cards…', 'कार्ड खुल रहे हैं…', 'कार्डे उघडत आहेत…')}
          </Text>
        </View>
      )}
      {(failed || paused || !!feed?.failed) && (
        <View style={ui.panel}>
          {failed ? (
            <Copy>{t('Could not load cards.', 'कार्ड नहीं खुले।', 'कार्डे उघडली नाहीत.')}</Copy>
          ) : (
            !!feed?.failed && (
              <Copy>
                {t(
                  'Some cards could not be prepared.',
                  'कुछ कार्ड नहीं बन सके।',
                  'काही कार्डे तयार झाली नाहीत.',
                )}
              </Copy>
            )
          )}
          <Button
            light
            disabled={retrying}
            title={t('Try again', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')}
            onPress={refresh}
          />
        </View>
      )}
    </>
  );
}

function Idea({
  card,
  next,
  grade,
  saving,
  error,
}: {
  card: Card;
  next?: () => void;
  grade: (rating: Rating) => void;
  saving: boolean;
  error: boolean;
}) {
  const { t, locale } = useAppLanguage();
  const [revealed, reveal] = useState(false);
  const [hint, showHint] = useState(false);
  const date = new Date(card.createdAt).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
  });
  const ratings = [
    ['again', t('Again', 'फिर से', 'पुन्हा'), 0],
    ['good', t('Good', 'ठीक', 'जमलं'), card.stage + 1],
    ['easy', t('Easy', 'आसान', 'सोपं'), card.stage + 2],
  ] as const;
  return (
    <SectionRise style={{ gap: 12 }}>
      <RecallFlipCard
        revealed={revealed}
        front={
          <View style={[ui.panel, { backgroundColor: c.mist, gap: 18 }]}>
            <Text style={ui.eyebrow}>{[card.chapter, date].filter(Boolean).join(' · ')}</Text>
            <Text style={[ui.title, { fontSize: 23, lineHeight: 31 }]}>{card.question}</Text>
            <TactilePress
              onPress={() => showHint(!hint)}
              accessibilityState={{ expanded: hint }}
              style={[ui.row, { minHeight: 44 }]}
            >
              <Lightbulb size={20} color={c.forest} />
              <Text style={[ui.body, { flex: 1 }]}>
                {hint ? card.hint : t('Show hint', 'संकेत देखें', 'संकेत पहा')}
              </Text>
            </TactilePress>
            <Button
              title={t('Reveal idea', 'विचार देखें', 'विचार पहा')}
              onPress={() => reveal(true)}
            />
          </View>
        }
        back={
          <View style={[ui.panel, { borderWidth: 1, borderColor: c.sage }]}>
            <Text style={ui.small}>{card.question}</Text>
            <Text selectable style={ui.prose}>
              {card.answer}
            </Text>
            {next ? (
              <>
                <Text style={ui.small}>
                  {t(
                    'Practice keeps your review dates unchanged.',
                    'अभ्यास से अगली समीक्षा की तारीख नहीं बदलेगी।',
                    'सरावामुळे उजळणीची तारीख बदलणार नाही.',
                  )}
                </Text>
                <Button title={t('Next', 'अगला', 'पुढे')} onPress={next} />
              </>
            ) : (
              <>
                <Text style={ui.eyebrow}>{t('How did it go?', 'कितना याद था?', 'किती आठवलं?')}</Text>
                <View style={[ui.row, { gap: 6 }]}>
                  {ratings.map(([rating, label, stage]) => {
                    const days = [0, 1, 3, 7, 14, 30, 60][Math.min(stage, 6)];
                    return (
                      <TactilePress
                        key={rating}
                        onPress={() => grade(rating)}
                        disabled={saving}
                        style={{
                          flex: 1,
                          alignItems: 'center',
                          paddingVertical: 10,
                          borderRadius: 14,
                          backgroundColor: rating === 'again' ? c.cream : c.mist,
                          opacity: saving ? 0.5 : 1,
                        }}
                      >
                        <Text style={ui.label}>{label}</Text>
                        <Text style={ui.small}>
                          {days
                            ? days + ' ' + t(days === 1 ? 'day' : 'days', 'दिन', 'दिवस')
                            : t('Today', 'आज', 'आज')}
                        </Text>
                      </TactilePress>
                    );
                  })}
                </View>
                {error && (
                  <Copy>
                    {t(
                      'Could not save your rating. Please try again.',
                      'अभ्यास सहेजा नहीं गया। फिर कोशिश करें।',
                      'सराव जतन झाला नाही. पुन्हा प्रयत्न करा.',
                    )}
                  </Copy>
                )}
              </>
            )}
          </View>
        }
      />
    </SectionRise>
  );
}
