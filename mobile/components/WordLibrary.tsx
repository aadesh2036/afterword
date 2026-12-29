import { MotionModal } from './Motion';
import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  BookA,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  List,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { languages } from '../constants/languages';
import { theme } from '../constants/theme';
import { request, type WordEntry } from '../services/journal';
import { Field, palette as c, ui } from './JournalUI';
import { AnimatedMeter, RecallFlipCard, SectionRise, ShelfSlide, TactilePress } from './Motion';

export function WordLibrary({
  visible,
  token,
  words,
  onClose,
  onWordsChange,
}: {
  visible: boolean;
  token: string;
  words: WordEntry[];
  onClose: () => void;
  onWordsChange: (next: WordEntry[]) => void;
}) {
  const { t } = useAppLanguage();
  // Keep this round stable when a rating moves a word to mastered.
  const [deck, setDeck] = useState<WordEntry[]>([]);
  const [mode, setMode] = useState<'list' | 'flashcards'>('list');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'learning' | 'mastered'>('all');
  const [deckIndex, setDeckIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);
  const [busyId, setBusyId] = useState('');

  if (!visible) return null;

  const trimmed = query.trim().toLowerCase();
  const filteredWords = words.filter((w) => {
    if (filter === 'mastered' && w.stage < 3) return false;
    if (filter === 'learning' && w.stage >= 3) return false;
    if (!trimmed) return true;
    return [w.word, w.meaning, w.baseMeaning, w.partOfSpeech]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(trimmed);
  });

  const activeCard = deck[deckIndex];

  async function deleteWord(item: WordEntry) {
    Alert.alert('Remove word?', `Remove “${item.word}” from your library?`, [
      { text: t('Keep', 'रखें', 'ठेवा'), style: 'cancel' },
      {
        text: t('Remove', 'हटाएँ', 'काढा'),
        style: 'destructive',
        onPress: async () => {
          setBusyId(item._id);
          try {
            await request('/words/' + item._id, token, undefined, 'DELETE');
            onWordsChange(words.filter((w) => w._id !== item._id));
          } catch (err) {
            Alert.alert(
              'Could not remove',
              err instanceof Error
                ? err.message
                : t('Try again.', 'फिर कोशिश करें।', 'पुन्हा प्रयत्न करा.'),
            );
          } finally {
            setBusyId('');
          }
        },
      },
    ]);
  }

  async function rateCard(rating: 'again' | 'got_it') {
    if (!activeCard || busyId) return;
    setBusyId(activeCard._id);
    try {
      const updated = await request<WordEntry>(
        '/words/' + activeCard._id,
        token,
        { rating },
        'PATCH',
      );
      onWordsChange(words.map((w) => (w._id === updated._id ? updated : w)));
      setFlipped(false);
      if (deckIndex + 1 >= deck.length) {
        setSessionDone(true);
      } else {
        setDeckIndex(deckIndex + 1);
      }
    } catch (err) {
      Alert.alert(
        'Could not save review',
        err instanceof Error ? err.message : t('Try again.', 'फिर कोशिश करें।', 'पुन्हा प्रयत्न करा.'),
      );
    } finally {
      setBusyId('');
    }
  }

  function startDeck() {
    const learning = words.filter((w) => w.stage < 3);
    setDeck(learning.length ? learning : words);
    setDeckIndex(0);
    setFlipped(false);
    setSessionDone(false);
    setMode('flashcards');
  }

  const masteredCount = words.filter((w) => w.stage >= 3).length;

  return (
    <MotionModal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
        {/* Header */}
        <View style={styles.header}>
          <PageGuide page={mode === 'list' ? 'words' : 'cards'} />
          <TactilePress accessibilityLabel="Back" onPress={onClose} style={styles.backBtn}>
            <ArrowLeft color={c.ink} size={22} />
          </TactilePress>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.headerTitle}>
              {t('Word library', 'शब्द संग्रह', 'शब्दसंग्रह')}
            </Text>
            <Text style={ui.small}>
              {words.length} {t(words.length === 1 ? 'word' : 'words', 'शब्द', 'शब्द')} ·{' '}
              {masteredCount} {t('mastered', 'याद हैं', 'पाठ झाले')}
            </Text>
          </View>
        </View>

        {/* Segmented Mode Toggle */}
        <View style={{ paddingHorizontal: 18, paddingBottom: 10 }}>
          <View style={styles.segmentTrack}>
            <TactilePress
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'list' }}
              onPress={() => setMode('list')}
              style={[styles.segmentBtn, mode === 'list' && styles.segmentBtnActive]}
            >
              <List size={17} color={mode === 'list' ? c.paper : c.ink} />
              <Text style={[styles.segmentText, mode === 'list' && { color: c.paper }]}>
                {t('Words', 'शब्द', 'शब्द')}
              </Text>
            </TactilePress>
            <TactilePress
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'flashcards' }}
              onPress={startDeck}
              style={[styles.segmentBtn, mode === 'flashcards' && styles.segmentBtnActive]}
            >
              <Layers size={17} color={mode === 'flashcards' ? c.paper : c.ink} />
              <Text style={[styles.segmentText, mode === 'flashcards' && { color: c.paper }]}>
                {t('Flashcards', 'अभ्यास कार्ड', 'सराव कार्ड')}
              </Text>
            </TactilePress>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          {words.length === 0 ? (
            <SectionRise style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <BookA color={c.forest} size={30} />
              </View>
              <Text style={styles.emptyTitle}>
                {t('Your vocabulary shelf is empty', 'अभी कोई शब्द नहीं है', 'अद्याप शब्द नाहीत')}
              </Text>
              <Text style={[ui.body, { textAlign: 'center', fontSize: 15.5 }]}>
                {t(
                  'Open Difficult word on Home to look up and save a word.',
                  'होम पर कठिन शब्द खोलें और शब्द सहेजें।',
                  'मुख्य पानावर कठीण शब्द उघडा आणि शब्द जतन करा.',
                )}
              </Text>
            </SectionRise>
          ) : mode === 'list' ? (
            <>
              {/* Search & Filter chips */}
              <View style={styles.searchWrap}>
                <Field
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t(
                    'Search saved words or meanings',
                    'शब्द या अर्थ खोजें',
                    'शब्द किंवा अर्थ शोधा',
                  )}
                  style={{ paddingLeft: 44, paddingRight: query ? 44 : 14, minHeight: 48 }}
                />
                <View pointerEvents="none" style={styles.searchIcon}>
                  <Search color={c.secondary} size={18} />
                </View>
                {!!query && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    onPress={() => setQuery('')}
                    style={styles.clearIcon}
                  >
                    <X color={c.secondary} size={18} />
                  </TouchableOpacity>
                )}
              </View>

              <View style={[ui.row, { gap: 7 }]}>
                {(
                  [
                    { id: 'all', label: `${t('All', 'सभी', 'सर्व')} (${words.length})` },
                    {
                      id: 'learning',
                      label: `${t('Learning', 'अभ्यास', 'सराव')} (${words.length - masteredCount})`,
                    },
                    {
                      id: 'mastered',
                      label: `${t('Mastered', 'याद है', 'पाठ झाले')} (${masteredCount})`,
                    },
                  ] as const
                ).map((chip) => {
                  const active = filter === chip.id;
                  return (
                    <TactilePress
                      key={chip.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      onPress={() => setFilter(chip.id)}
                      style={[styles.filterChip, active && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterChipText, active && { color: c.paper }]}>
                        {chip.label}
                      </Text>
                    </TactilePress>
                  );
                })}
              </View>

              {filteredWords.length === 0 ? (
                <View style={[ui.panel, { alignItems: 'center', paddingVertical: 24 }]}>
                  <Text style={ui.small}>
                    {t('No words match this filter.', 'कोई शब्द नहीं मिला।', 'शब्द सापडले नाहीत.')}
                  </Text>
                </View>
              ) : (
                filteredWords.map((item, idx) => (
                  <ShelfSlide key={item._id} index={idx}>
                    <View style={styles.wordCard}>
                      <View
                        style={[
                          ui.row,
                          { justifyContent: 'space-between', alignItems: 'flex-start' },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 4 }}>
                          <View style={[ui.row, { gap: 7, flexWrap: 'wrap' }]}>
                            <Text style={styles.wordTitle}>{item.word}</Text>
                            {!!item.partOfSpeech && (
                              <View style={styles.posPill}>
                                <Text style={styles.posText}>{item.partOfSpeech}</Text>
                              </View>
                            )}
                            <View style={styles.langPill}>
                              <Text style={styles.langText}>
                                {languages[item.targetLanguage]?.[0] ?? item.targetLanguage}
                              </Text>
                            </View>
                          </View>
                          <Text selectable style={styles.wordMeaning}>
                            {item.meaning}
                          </Text>
                          {!!item.example && (
                            <Text selectable style={styles.wordExample}>
                              “{item.example}”
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${item.word}`}
                          disabled={busyId === item._id}
                          onPress={() => void deleteWord(item)}
                          style={styles.deleteBtn}
                        >
                          <Trash2 size={17} color="#903E32" />
                        </TouchableOpacity>
                      </View>
                      {/* Mastery dots */}
                      <View style={[ui.row, { gap: 6, marginTop: 2 }]}>
                        {[0, 1, 2].map((dot) => (
                          <View
                            key={dot}
                            style={[
                              styles.stageDot,
                              item.stage > dot && { backgroundColor: c.forest },
                            ]}
                          />
                        ))}
                        <Text style={[ui.small, { fontSize: 12, marginLeft: 4 }]}>
                          {item.stage >= 3
                            ? t('Mastered', 'याद है', 'पाठ झाले')
                            : `${t('Level', 'स्तर', 'पातळी')} ${item.stage} / 3`}
                        </Text>
                      </View>
                    </View>
                  </ShelfSlide>
                ))
              )}
            </>
          ) : sessionDone || !activeCard ? (
            <SectionRise style={styles.doneCard}>
              <View style={styles.emptyIcon}>
                <Sparkles color={c.forest} size={30} />
              </View>
              <Text style={styles.emptyTitle}>
                {t('Nice review session', 'बहुत अच्छा अभ्यास', 'छान सराव झाला')}
              </Text>
              <Text style={[ui.body, { textAlign: 'center', fontSize: 15.5 }]}>
                {t('Words practiced', 'शब्द अभ्यास', 'शब्दांचा सराव')} · {deck.length}
              </Text>
              <TactilePress onPress={startDeck} style={styles.primaryBtn}>
                <RotateCcw color={c.paper} size={18} />
                <Text style={styles.primaryBtnText}>
                  {t('Review again', 'फिर दोहराएँ', 'पुन्हा सराव करा')}
                </Text>
              </TactilePress>
            </SectionRise>
          ) : (
            <View style={{ gap: 14 }}>
              <View style={[ui.row, { justifyContent: 'space-between' }]}>
                <Text style={ui.label}>
                  {t('Flashcard practice', 'कार्ड से अभ्यास', 'कार्डने सराव')}
                </Text>
                <Text style={ui.small}>
                  {deckIndex + 1} / {deck.length}
                </Text>
              </View>
              <AnimatedMeter
                progress={(deckIndex + 1) / deck.length}
                color={c.forest}
                trackColor={c.cream}
                height={6}
              />

              <Animated.View
                key={activeCard._id}
                entering={FadeInDown.duration(240).reduceMotion(ReduceMotion.System)}
              >
                <Pressable
                  onPress={() => setFlipped(!flipped)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    flipped
                      ? t('Show word', 'शब्द देखें', 'शब्द पाहा')
                      : t('Reveal meaning', 'अर्थ देखें', 'अर्थ पाहा')
                  }
                >
                  <RecallFlipCard
                    revealed={flipped}
                    front={
                      <View style={styles.cardFront}>
                        <View style={[ui.row, { gap: 7 }]}>
                          {!!activeCard.partOfSpeech && (
                            <View style={styles.posPill}>
                              <Text style={styles.posText}>{activeCard.partOfSpeech}</Text>
                            </View>
                          )}
                          <View style={styles.langPill}>
                            <Text style={styles.langText}>
                              →{' '}
                              {languages[activeCard.targetLanguage]?.[0] ??
                                activeCard.targetLanguage}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.flashWord}>{activeCard.word}</Text>
                        <Text style={styles.tapHint}>
                          {t(
                            'Tap card to reveal meaning',
                            'अर्थ के लिए कार्ड छुएँ',
                            'अर्थ पाहण्यासाठी कार्डवर टॅप करा',
                          )}
                        </Text>
                      </View>
                    }
                    back={
                      <View style={styles.cardBack}>
                        <Text style={styles.backLabel}>{t('MEANING', 'अर्थ', 'अर्थ')}</Text>
                        <Text selectable style={styles.flashMeaning}>
                          {activeCard.meaning}
                        </Text>
                        {!!activeCard.example && (
                          <View style={styles.exampleBox}>
                            <Text selectable style={styles.wordExample}>
                              “{activeCard.example}”
                            </Text>
                          </View>
                        )}
                        {activeCard.targetLanguage !== 'en' && (
                          <Text style={[ui.small, { fontSize: 12.5 }]}>
                            English: {activeCard.baseMeaning}
                          </Text>
                        )}
                      </View>
                    }
                  />
                </Pressable>
              </Animated.View>

              {flipped ? (
                <View style={[ui.row, { gap: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <TactilePress
                      disabled={!!busyId}
                      onPress={() => void rateCard('again')}
                      style={styles.againBtn}
                    >
                      <RotateCcw color="#903E32" size={18} />
                      <Text style={[styles.rateText, { color: '#903E32' }]}>
                        {t('Practice again', 'फिर अभ्यास करें', 'पुन्हा सराव करा')}
                      </Text>
                    </TactilePress>
                  </View>
                  <View style={{ flex: 1 }}>
                    <TactilePress
                      disabled={!!busyId}
                      onPress={() => void rateCard('got_it')}
                      style={styles.gotItBtn}
                    >
                      <Check color={c.paper} size={19} strokeWidth={2.5} />
                      <Text style={[styles.rateText, { color: c.paper }]}>
                        {t('Got it', 'याद है', 'आठवले')}
                      </Text>
                    </TactilePress>
                  </View>
                </View>
              ) : (
                <TactilePress onPress={() => setFlipped(true)} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>
                    {t('Reveal meaning', 'अर्थ देखें', 'अर्थ पाहा')}
                  </Text>
                </TactilePress>
              )}

              <View style={[ui.row, { justifyContent: 'space-between' }]}>
                <TactilePress
                  disabled={deckIndex === 0}
                  onPress={() => {
                    setDeckIndex(Math.max(0, deckIndex - 1));
                    setFlipped(false);
                  }}
                  style={[styles.pager, deckIndex === 0 && { opacity: 0.4 }]}
                >
                  <ChevronLeft color={c.ink} size={19} />
                  <Text style={ui.label}>{t('Prev', 'पिछला', 'मागे')}</Text>
                </TactilePress>
                <TactilePress
                  disabled={deckIndex + 1 >= deck.length}
                  onPress={() => {
                    setDeckIndex(Math.min(deck.length - 1, deckIndex + 1));
                    setFlipped(false);
                  }}
                  style={[styles.pager, deckIndex + 1 >= deck.length && { opacity: 0.4 }]}
                >
                  <Text style={ui.label}>{t('Skip', 'छोड़ें', 'वगळा')}</Text>
                  <ChevronRight color={c.ink} size={19} />
                </TactilePress>
              </View>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </MotionModal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: theme.fonts.display, fontSize: 23, color: c.ink, lineHeight: 28 },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: c.cream,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  segmentBtnActive: { backgroundColor: c.forest },
  segmentText: { fontFamily: theme.fonts.heading, fontSize: 15, color: c.ink },
  scroll: { paddingHorizontal: 18, paddingBottom: 28, gap: 12 },
  searchWrap: { justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 15 },
  clearIcon: {
    position: 'absolute',
    right: 4,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: c.mist,
  },
  filterChipActive: { backgroundColor: c.forest },
  filterChipText: { fontFamily: theme.fonts.heading, fontSize: 12.5, color: c.ink },
  wordCard: {
    backgroundColor: c.paper,
    borderRadius: 20,
    padding: 15,
    gap: 8,
  },
  wordTitle: { fontFamily: theme.fonts.display, fontSize: 19, color: c.ink },
  posPill: {
    backgroundColor: c.cream,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  posText: { fontFamily: theme.fonts.heading, fontSize: 11, color: c.secondary },
  langPill: {
    backgroundColor: c.mist,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  langText: { fontFamily: theme.fonts.heading, fontSize: 11, color: c.forest },
  wordMeaning: { fontFamily: theme.fonts.body, fontSize: 15.5, lineHeight: 22, color: c.ink },
  wordExample: { fontFamily: theme.fonts.body, fontSize: 13.5, lineHeight: 19, color: c.secondary },
  deleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F6E2DD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: c.cream,
  },
  emptyCard: {
    backgroundColor: c.paper,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  doneCard: {
    backgroundColor: c.mist,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    gap: 14,
    marginTop: 8,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: c.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontFamily: theme.fonts.display, fontSize: 21, color: c.ink, textAlign: 'center' },
  cardFront: {
    minHeight: 270,
    backgroundColor: c.mist,
    borderRadius: 26,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  cardBack: {
    minHeight: 270,
    backgroundColor: c.paper,
    borderRadius: 26,
    padding: 24,
    justifyContent: 'center',
    gap: 14,
  },
  flashWord: { fontFamily: theme.fonts.display, fontSize: 34, color: c.ink, textAlign: 'center' },
  tapHint: { fontFamily: theme.fonts.body, fontSize: 13.5, color: c.secondary },
  backLabel: { fontFamily: theme.fonts.heading, fontSize: 12, letterSpacing: 0.7, color: c.forest },
  flashMeaning: { fontFamily: theme.fonts.heading, fontSize: 22, lineHeight: 30, color: c.ink },
  exampleBox: { borderLeftWidth: 3, borderLeftColor: c.sage, paddingLeft: 12 },
  primaryBtn: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: c.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  primaryBtnText: { fontFamily: theme.fonts.heading, fontSize: 16, color: c.paper },
  againBtn: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: '#F6E2DD',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  gotItBtn: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: c.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  rateText: { fontFamily: theme.fonts.heading, fontSize: 15 },
  pager: {
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: c.paper,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
