import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion, SlideInDown } from 'react-native-reanimated';
import {
  BookA,
  BookmarkCheck,
  BookmarkPlus,
  Library,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react-native';
import { languages } from '../constants/languages';
import { theme } from '../constants/theme';
import {
  request,
  type Language,
  type WordEntry,
  type WordLookupResult,
} from '../services/journal';
import { LanguagePicker } from './LanguagePicker';
import { Field, palette as c, ui } from './JournalUI';
import { TactilePress } from './Motion';

function normalizeWordLocal(raw: string) {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function WordBubble({
  token,
  defaultLanguage,
  currentBookId,
  words,
  onWordSaved,
  onOpenLibrary,
  bottomOffset = 78,
}: {
  token: string;
  defaultLanguage: Language;
  currentBookId?: string;
  words: WordEntry[];
  onWordSaved: (entry: WordEntry) => void;
  onOpenLibrary: () => void;
  bottomOffset?: number;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [targetLang, setTargetLang] = useState<Language>(defaultLanguage);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WordLookupResult>();

  async function searchWord() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setError('');
    setResult(undefined);

    // 1. Instant local match in already-loaded library (0ms, 0 network, 0 credits).
    const key = normalizeWordLocal(trimmed);
    const localHit = words.find(
      (w) => w.normalizedWord === key && w.targetLanguage === targetLang,
    );
    if (localHit) {
      setResult({
        word: localHit.word,
        normalizedWord: localHit.normalizedWord,
        sourceLanguage: localHit.sourceLanguage,
        targetLanguage: localHit.targetLanguage,
        partOfSpeech: localHit.partOfSpeech,
        baseMeaning: localHit.baseMeaning,
        baseExample: localHit.baseExample,
        meaning: localHit.meaning,
        example: localHit.example,
        translationModel: 'local',
        cached: true,
        savedId: localHit._id,
      });
      return;
    }

    // 2. Server cache-first lookup -> Gemma 4 -> Mayura / Sarvam Translate.
    setSearching(true);
    try {
      const data = await request<WordLookupResult>('/reading/words/lookup', token, {
        word: trimmed,
        targetLanguage: targetLang,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not find a meaning right now.');
    } finally {
      setSearching(false);
    }
  }

  async function saveToLibrary() {
    if (!result || result.savedId || saving) return;
    setSaving(true);
    setError('');
    try {
      const created = await request<WordEntry>('/words', token, {
        word: result.word,
        sourceLanguage: result.sourceLanguage,
        targetLanguage: result.targetLanguage,
        partOfSpeech: result.partOfSpeech,
        baseMeaning: result.baseMeaning,
        baseExample: result.baseExample,
        meaning: result.meaning,
        example: result.example,
        bookId: currentBookId ?? null,
      });
      setResult({ ...result, savedId: created._id });
      onWordSaved(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save word.');
    } finally {
      setSaving(false);
    }
  }

  const isSaved = !!result?.savedId || (!!result && words.some((w) => w.normalizedWord === result.normalizedWord && w.targetLanguage === result.targetLanguage));

  return (
    <>
      {/* Small floating difficult-word bubble */}
      <View pointerEvents="box-none" style={[styles.fabWrap, { bottom: bottomOffset }]}>
        <TactilePress
          accessibilityLabel={`Open difficult word lookup. ${words.length} saved words`}
          onPress={() => {
            setTargetLang(defaultLanguage);
            setOpen(true);
          }}
          scaleTo={0.92}
          style={styles.fab}
        >
          <BookA color={c.paper} size={23} strokeWidth={2} />
          {words.length > 0 && (
            <View style={styles.fabBadge}>
              <Text style={styles.fabBadgeText}>{words.length > 99 ? '99' : words.length}</Text>
            </View>
          )}
        </TactilePress>
      </View>

      {/* Expandable bubble lookup sheet */}
      {open && (
        <Modal transparent visible animationType="none" onRequestClose={() => setOpen(false)}>
          <KeyboardAvoidingView
            style={styles.backdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <Animated.View
              entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
              style={StyleSheet.absoluteFill}
            >
              <Pressable
                accessibilityLabel="Close word lookup"
                style={{ flex: 1, backgroundColor: '#132F256E' }}
                onPress={() => setOpen(false)}
              />
            </Animated.View>

            <Animated.View
              entering={SlideInDown.duration(260)
                .springify()
                .damping(22)
                .stiffness(240)
                .reduceMotion(ReduceMotion.System)}
              style={styles.sheet}
            >
              <View style={styles.handle} />
              <View style={ui.row}>
                <View style={styles.titleIcon}>
                  <BookA color={c.forest} size={20} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text accessibilityRole="header" style={styles.sheetTitle}>
                    Word meaning
                  </Text>
                  <Text style={[ui.small, { fontSize: 12.5 }]}>
                    Any word, any language — cached to save credits.
                  </Text>
                </View>
                <TactilePress
                  accessibilityLabel="Close word menu"
                  onPress={() => setOpen(false)}
                  style={styles.closeBtn}
                >
                  <X color={c.ink} size={20} />
                </TactilePress>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
              >
                {/* Word input */}
                <View style={[ui.row, { gap: 8 }]}>
                  <View style={{ flex: 1 }}>
                    <Field
                      value={query}
                      onChangeText={setQuery}
                      placeholder="Type a difficult word…"
                      returnKeyType="search"
                      autoCorrect={false}
                      maxLength={120}
                      onSubmitEditing={() => void searchWord()}
                      style={{ minHeight: 50 }}
                    />
                  </View>
                  <TactilePress
                    accessibilityLabel="Search word meaning"
                    disabled={searching || !query.trim()}
                    onPress={() => void searchWord()}
                    style={[styles.searchBtn, (!query.trim() || searching) && { opacity: 0.45 }]}
                  >
                    {searching ? (
                      <ActivityIndicator color={c.paper} size="small" />
                    ) : (
                      <Search color={c.paper} size={20} />
                    )}
                  </TactilePress>
                </View>

                {/* Meaning language picker */}
                <View style={{ gap: 5 }}>
                  <Text style={[ui.label, { fontSize: 14 }]}>Meaning language</Text>
                  <LanguagePicker
                    page
                    value={targetLang}
                    change={(next) => {
                      setTargetLang(next);
                      setResult(undefined);
                    }}
                  />
                </View>

                {!!error && (
                  <Text accessibilityRole="alert" style={styles.errorText}>
                    {error}
                  </Text>
                )}

                {/* Result Card */}
                {result && (
                  <Animated.View
                    entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
                    style={styles.resultCard}
                  >
                    <View style={[ui.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }]}>
                      <View style={[ui.row, { gap: 6, flexWrap: 'wrap', flexShrink: 1 }]}>
                        <Text style={styles.resultWord}>{result.word}</Text>
                        {!!result.partOfSpeech && (
                          <View style={styles.posPill}>
                            <Text style={styles.posText}>{result.partOfSpeech}</Text>
                          </View>
                        )}
                      </View>
                      <View style={[styles.badge, result.cached ? styles.badgeCached : styles.badgeFresh]}>
                        {result.cached ? (
                          <Zap size={12} color={c.forest} />
                        ) : (
                          <Sparkles size={12} color="#7E392A" />
                        )}
                        <Text style={[styles.badgeText, !result.cached && { color: '#7E392A' }]}>
                          {result.cached
                            ? 'Cached · 0 credits'
                            : result.translationModel === 'mayura:v1'
                              ? 'Gemma 4 · Mayura'
                              : result.translationModel === 'sarvam-translate:v1'
                                ? 'Gemma 4 · Translate'
                                : 'Gemma 4'}
                        </Text>
                      </View>
                    </View>

                    <Text selectable style={styles.meaningText}>
                      {result.meaning}
                    </Text>

                    {!!result.example && (
                      <View style={styles.exampleBox}>
                        <Text selectable style={styles.exampleText}>
                          “{result.example}”
                        </Text>
                      </View>
                    )}

                    {result.targetLanguage !== 'en' && (
                      <Text style={styles.baseHint}>
                        English: {result.baseMeaning}
                      </Text>
                    )}

                    <TactilePress
                      accessibilityLabel={isSaved ? 'Already in word library' : 'Save to word library'}
                      disabled={isSaved || saving}
                      onPress={() => void saveToLibrary()}
                      style={[styles.saveBtn, isSaved && styles.savedBtn]}
                    >
                      {isSaved ? (
                        <BookmarkCheck color={c.forest} size={18} />
                      ) : (
                        <BookmarkPlus color={c.paper} size={18} />
                      )}
                      <Text style={[styles.saveText, isSaved && { color: c.forest }]}>
                        {isSaved
                          ? `Saved (${languages[result.targetLanguage][0]})`
                          : saving
                            ? 'Saving…'
                            : 'Save to word library'}
                      </Text>
                    </TactilePress>
                  </Animated.View>
                )}

                {/* Open Difficult Word Library & Flashcards */}
                <TactilePress
                  accessibilityLabel="Open difficult word library and flashcards"
                  onPress={() => {
                    setOpen(false);
                    onOpenLibrary();
                  }}
                  style={styles.libraryLink}
                >
                  <Library color={c.forest} size={19} />
                  <View style={{ flex: 1 }}>
                    <Text style={[ui.label, { fontSize: 15 }]}>Difficult word library</Text>
                    <Text style={[ui.small, { fontSize: 12 }]}>
                      {words.length
                        ? `${words.length} saved ${words.length === 1 ? 'word' : 'words'} · Practice with flashcards`
                        : 'Save words to build your flashcard deck'}
                    </Text>
                  </View>
                </TactilePress>
              </ScrollView>
            </Animated.View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    position: 'absolute',
    right: 16,
    zIndex: 25,
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: c.forest,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#132F25',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#9C4A38',
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabBadgeText: {
    fontFamily: theme.fonts.heading,
    fontSize: 10.5,
    color: c.paper,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: c.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
    gap: 12,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBCBB8',
    marginBottom: 2,
  },
  titleIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: { fontFamily: theme.fonts.heading, fontSize: 20, color: c.ink },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtn: {
    width: 52,
    height: 50,
    borderRadius: 15,
    backgroundColor: c.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontFamily: theme.fonts.body,
    fontSize: 14,
    color: '#903E32',
    backgroundColor: '#F6E2DD',
    padding: 10,
    borderRadius: 12,
  },
  resultCard: {
    backgroundColor: c.paper,
    borderRadius: 20,
    padding: 15,
    gap: 10,
  },
  resultWord: { fontFamily: theme.fonts.heading, fontSize: 21, color: c.ink },
  posPill: {
    backgroundColor: c.cream,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  posText: { fontFamily: theme.fonts.heading, fontSize: 11, color: c.secondary },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeCached: { backgroundColor: c.mist },
  badgeFresh: { backgroundColor: '#F5E1D9' },
  badgeText: { fontFamily: theme.fonts.heading, fontSize: 10.5, color: c.forest },
  meaningText: { fontFamily: theme.fonts.heading, fontSize: 17, lineHeight: 24, color: c.ink },
  exampleBox: {
    borderLeftWidth: 3,
    borderLeftColor: c.sage,
    paddingLeft: 10,
  },
  exampleText: { fontFamily: theme.fonts.body, fontSize: 14.5, lineHeight: 20, color: c.secondary },
  baseHint: { fontFamily: theme.fonts.body, fontSize: 12.5, color: c.secondary },
  saveBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: c.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 2,
  },
  savedBtn: { backgroundColor: c.mist },
  saveText: { fontFamily: theme.fonts.heading, fontSize: 15, color: c.paper },
  libraryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.mist,
    borderRadius: 18,
    padding: 13,
  },
});
