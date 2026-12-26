import { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  BookOpen,
  BookPlus,
  Check,
  ExternalLink,
  Globe,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react-native';
import {
  request,
  type Book,
  type BookSuggestion,
  type Language,
  type SuggestionsResponse,
} from '../services/journal';
import { theme } from '../constants/theme';
import { BookCover } from './BookCover';
import { LanguagePicker } from './LanguagePicker';
import { Button, Field, palette as c, ui } from './JournalUI';
import { SectionRise, ShelfSlide, TactilePress, TypingDots } from './Motion';

const CATEGORIES = [
  'Fiction',
  'Non-fiction',
  'Philosophy',
  'Psychology',
  'History',
  'Science',
  'Biography',
  'Self-growth',
  'Classics',
  'Poetry',
  'Sci-Fi & Fantasy',
  'Indian Literature',
] as const;

const MOODS = [
  'Reflective',
  'Light & easy',
  'Mind-bending',
  'Deep dive',
  'Inspiring',
  'Story-driven',
] as const;

const LENGTHS = [
  { id: 'any', label: 'Any' },
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
] as const;

type LengthId = (typeof LENGTHS)[number]['id'];

function normalizeKey(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function BookSuggestions({
  visible,
  token,
  currentBook,
  books,
  entryCount,
  language,
  onClose,
  onAddBook,
}: {
  visible: boolean;
  token: string;
  currentBook?: Book;
  books: Book[];
  entryCount: number;
  language: Language;
  onClose: () => void;
  onAddBook: (suggestion: BookSuggestion) => Promise<void>;
}) {
  const [scope, setScope] = useState<'all' | 'book'>('all');
  const [categories, setCategories] = useState<string[]>([]);
  const [mood, setMood] = useState<string>();
  const [length, setLength] = useState<LengthId>('any');
  const [lang, setLang] = useState<Language>(language);
  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [addingTitle, setAddingTitle] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<SuggestionsResponse>();
  const [seenTitles, setSeenTitles] = useState<string[]>([]);

  if (!visible) return null;

  const existingTitles = new Set(books.map((b) => normalizeKey(b.title)));

  function toggleCategory(cat: string) {
    setCategories((prev) => {
      if (prev.includes(cat)) return prev.filter((item) => item !== cat);
      if (prev.length >= 6) return prev;
      return [...prev, cat];
    });
  }

  async function fetchSuggestions(refresh = false) {
    setLoading(true);
    setError('');
    try {
      const excludeTitles = refresh ? [...new Set([...seenTitles, ...(result?.suggestions.map((s) => s.title) ?? [])])] : [];
      const data = await request<SuggestionsResponse>('/reading/suggestions', token, {
        language: lang,
        scope: currentBook ? scope : 'all',
        bookId: scope === 'book' && currentBook ? currentBook._id : undefined,
        categories,
        mood,
        length,
        query: query.trim(),
        excludeTitles,
        count: 4,
      });
      setResult(data);
      setSeenTitles((prev) => [...new Set([...prev, ...data.suggestions.map((s) => s.title)])].slice(-40));
      setFiltersOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch suggestions right now.');
    } finally {
      setLoading(false);
    }
  }

  async function addSuggestion(item: BookSuggestion) {
    setAddingTitle(item.title);
    try {
      await onAddBook(item);
    } catch (err) {
      Alert.alert(
        'Could not add book',
        err instanceof Error ? err.message : 'Please try again.',
      );
    } finally {
      setAddingTitle('');
    }
  }

  const activeFilterCount =
    categories.length + (mood ? 1 : 0) + (length !== 'any' ? 1 : 0) + (query.trim() ? 1 : 0);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
        {/* Header */}
        <View style={styles.header}>
          <TactilePress
            accessibilityLabel="Back"
            onPress={onClose}
            style={styles.backBtn}
          >
            <ArrowLeft color={c.ink} size={22} />
          </TactilePress>
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={styles.headerTitle}>
              Discover books
            </Text>
            <Text style={ui.small} numberOfLines={1}>
              {scope === 'book' && currentBook
                ? `Based on ${currentBook.title}`
                : `${books.length} ${books.length === 1 ? 'book' : 'books'} · ${entryCount} ${entryCount === 1 ? 'reflection' : 'reflections'}`}
            </Text>
          </View>
          {result && (
            <TactilePress
              accessibilityLabel={filtersOpen ? 'Hide filters' : 'Edit filters'}
              onPress={() => setFiltersOpen(!filtersOpen)}
              style={[styles.filterToggle, filtersOpen && { backgroundColor: c.forest }]}
            >
              <SlidersHorizontal color={filtersOpen ? c.paper : c.forest} size={18} />
            </TactilePress>
          )}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scroll}
        >
          {/* Preferences & Filter Card */}
          {filtersOpen ? (
            <SectionRise style={styles.filterCard}>
              {/* Scope toggle */}
              {currentBook && (
                <View style={{ gap: 8 }}>
                  <Text style={styles.sectionLabel}>Use context from</Text>
                  <View style={styles.segmentTrack}>
                    {(
                      [
                        { id: 'all', label: 'All journals' },
                        { id: 'book', label: 'Current book' },
                      ] as const
                    ).map((opt) => {
                      const active = scope === opt.id;
                      return (
                        <TactilePress
                          key={opt.id}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          onPress={() => setScope(opt.id)}
                          style={[styles.segmentItem, active && styles.segmentItemActive]}
                        >
                          <Text style={[styles.segmentText, active && { color: c.paper }]}>
                            {opt.label}
                          </Text>
                        </TactilePress>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Categories */}
              <View style={{ gap: 8 }}>
                <View style={[ui.row, { justifyContent: 'space-between' }]}>
                  <Text style={styles.sectionLabel}>Categories</Text>
                  <Text style={[ui.small, { fontSize: 12 }]}>
                    {categories.length ? `${categories.length} / 6 picked` : 'Optional'}
                  </Text>
                </View>
                <View style={styles.chipWrap}>
                  {CATEGORIES.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <TactilePress
                        key={cat}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: active }}
                        onPress={() => toggleCategory(cat)}
                        scaleTo={0.95}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        {active && <Check size={13} color={c.paper} strokeWidth={2.6} />}
                        <Text style={[styles.chipText, active && { color: c.paper }]}>{cat}</Text>
                      </TactilePress>
                    );
                  })}
                </View>
              </View>

              {/* Mood / Vibe */}
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>Mood</Text>
                <View style={styles.chipWrap}>
                  {MOODS.map((item) => {
                    const active = mood === item;
                    return (
                      <TactilePress
                        key={item}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => setMood(active ? undefined : item)}
                        scaleTo={0.95}
                        style={[styles.chip, styles.moodChip, active && styles.moodChipActive]}
                      >
                        <Text style={[styles.chipText, active && { color: c.paper }]}>{item}</Text>
                      </TactilePress>
                    );
                  })}
                </View>
              </View>

              {/* Length */}
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>Length</Text>
                <View style={styles.segmentTrack}>
                  {LENGTHS.map((opt) => {
                    const active = length === opt.id;
                    return (
                      <TactilePress
                        key={opt.id}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: active }}
                        onPress={() => setLength(opt.id)}
                        style={[styles.segmentItem, active && styles.segmentItemActive]}
                      >
                        <Text style={[styles.segmentText, active && { color: c.paper }]}>
                          {opt.label}
                        </Text>
                      </TactilePress>
                    );
                  })}
                </View>
              </View>

              {/* Short text input */}
              <View style={{ gap: 8 }}>
                <Text style={styles.sectionLabel}>What are you in the mood for?</Text>
                <Field
                  multiline
                  style={{ minHeight: 86 }}
                  maxLength={400}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="e.g. A thoughtful book on slow living or Indian history…"
                />
              </View>

              {/* Language */}
              <View style={{ gap: 6 }}>
                <Text style={styles.sectionLabel}>Response language</Text>
                <LanguagePicker page value={lang} change={setLang} />
              </View>

              <Button
                title={loading ? 'Finding books…' : 'Suggest books'}
                icon={<Sparkles size={19} color={c.paper} />}
                disabled={loading}
                onPress={() => void fetchSuggestions(false)}
              />
            </SectionRise>
          ) : (
            /* Compact active filter summary pill */
            <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}>
              <TactilePress
                accessibilityLabel="Edit suggestion filters"
                onPress={() => setFiltersOpen(true)}
                style={styles.summaryStrip}
              >
                <SlidersHorizontal size={16} color={c.forest} />
                <Text style={[ui.small, { flex: 1, color: c.ink, fontSize: 13.5 }]} numberOfLines={1}>
                  {activeFilterCount
                    ? [...categories, mood, length !== 'any' ? length : null, query.trim() || null]
                        .filter(Boolean)
                        .join(' · ')
                    : 'All genres · Personalized from your journal'}
                </Text>
                <Text style={styles.editLink}>Edit</Text>
              </TactilePress>
            </Animated.View>
          )}

          {/* Error Banner */}
          {!!error && (
            <Animated.View
              entering={FadeInDown.duration(200).reduceMotion(ReduceMotion.System)}
              accessibilityRole="alert"
              style={styles.errorCard}
            >
              <Text style={[ui.body, { fontSize: 15, color: '#7D3025' }]}>{error}</Text>
              <Button light title="Try again" onPress={() => void fetchSuggestions(false)} />
            </Animated.View>
          )}

          {/* Loading State */}
          {loading && (
            <View style={{ gap: 12 }}>
              <View style={styles.loadingCard}>
                <TypingDots color={c.forest} />
                <Text style={[ui.label, { fontSize: 15 }]}>
                  Searching with Sarvam 105B…
                </Text>
                <Text style={[ui.small, { fontSize: 13, textAlign: 'center' }]}>
                  Reading your journal themes and finding verified books that fit.
                </Text>
              </View>
              {[0, 1].map((idx) => (
                <View key={idx} style={styles.skeletonCard}>
                  <View style={styles.skeletonCover} />
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={[styles.skeletonLine, { width: '75%', height: 18 }]} />
                    <View style={[styles.skeletonLine, { width: '48%', height: 13 }]} />
                    <View style={[styles.skeletonLine, { width: '100%', height: 12 }]} />
                    <View style={[styles.skeletonLine, { width: '88%', height: 12 }]} />
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Results */}
          {!loading && result && (
            <View style={{ gap: 12 }}>
              <View style={[ui.row, { justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }]}>
                <View style={styles.sourceBadge}>
                  {result.webSearchUsed ? (
                    <Globe size={14} color={c.forest} />
                  ) : (
                    <Sparkles size={14} color={c.forest} />
                  )}
                  <Text style={styles.sourceBadgeText}>
                    {result.webSearchUsed ? 'Sarvam 105B · Web search' : 'Sarvam 105B'}
                  </Text>
                </View>
                <TactilePress
                  accessibilityLabel="Get fresh book suggestions"
                  onPress={() => void fetchSuggestions(true)}
                  style={styles.refreshBtn}
                >
                  <RefreshCw size={14} color={c.forest} />
                  <Text style={styles.refreshText}>More picks</Text>
                </TactilePress>
              </View>

              {result.suggestions.map((item, idx) => {
                const added = existingTitles.has(normalizeKey(item.title));
                const adding = addingTitle === item.title;
                return (
                  <ShelfSlide key={`${item.title}-${idx}`} index={idx}>
                    <View style={styles.bookCard}>
                      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
                        <BookCover
                          title={item.title}
                          author={item.author}
                          cover={item.cover}
                          width={82}
                          animate
                        />
                        <View style={{ flex: 1, gap: 4 }}>
                          <View style={styles.metaRow}>
                            <View style={styles.catPill}>
                              <Text style={styles.catText}>{item.category}</Text>
                            </View>
                            {!!item.year && <Text style={styles.metaText}>{item.year}</Text>}
                            {!!item.pages && <Text style={styles.metaText}>{item.pages}p</Text>}
                          </View>
                          <Text style={styles.bookTitle}>{item.title}</Text>
                          <Text style={styles.bookAuthor}>{item.author}</Text>
                          <Text style={styles.bookDesc}>{item.description}</Text>
                        </View>
                      </View>

                      <View style={styles.reasonBox}>
                        <BookOpen size={15} color={c.forest} />
                        <Text style={styles.reasonText}>{item.reason}</Text>
                      </View>

                      <View style={[ui.row, { gap: 8 }]}>
                        <View style={{ flex: 1 }}>
                          <TactilePress
                            accessibilityLabel={
                              added ? `${item.title} is in your library` : `Add ${item.title} to library`
                            }
                            disabled={added || !!addingTitle}
                            onPress={() => void addSuggestion(item)}
                            style={[styles.addBtn, added && styles.addedBtn]}
                          >
                            {added ? (
                              <Check size={17} color={c.forest} strokeWidth={2.5} />
                            ) : (
                              <BookPlus size={17} color={c.paper} />
                            )}
                            <Text style={[styles.addBtnText, added && { color: c.forest }]}>
                              {added ? 'In your library' : adding ? 'Adding…' : 'Add to library'}
                            </Text>
                          </TactilePress>
                        </View>
                        {item.sourceUrl && (
                          <TactilePress
                            accessibilityLabel={`Open web source for ${item.title}`}
                            onPress={() => void Linking.openURL(item.sourceUrl!)}
                            style={styles.linkBtn}
                          >
                            <ExternalLink size={17} color={c.forest} />
                          </TactilePress>
                        )}
                      </View>
                    </View>
                  </ShelfSlide>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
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
  headerTitle: { fontFamily: theme.fonts.heading, fontSize: 23, color: c.ink, lineHeight: 28 },
  filterToggle: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: c.mist,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingHorizontal: 18, paddingBottom: 28, gap: 14 },
  filterCard: {
    backgroundColor: c.paper,
    borderRadius: 24,
    padding: 16,
    gap: 14,
  },
  sectionLabel: { fontFamily: theme.fonts.heading, fontSize: 15, color: c.ink },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: c.cream,
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentItemActive: { backgroundColor: c.forest },
  segmentText: { fontFamily: theme.fonts.heading, fontSize: 13, color: c.ink },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: c.mist,
  },
  chipActive: { backgroundColor: c.forest },
  moodChip: { backgroundColor: c.cream },
  moodChipActive: { backgroundColor: '#9C4A38' },
  chipText: { fontFamily: theme.fonts.heading, fontSize: 13, color: c.ink },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: c.paper,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  editLink: { fontFamily: theme.fonts.heading, fontSize: 13, color: c.forest },
  errorCard: {
    backgroundColor: '#F6E2DD',
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  loadingCard: {
    backgroundColor: c.mist,
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  skeletonCard: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: c.paper,
    borderRadius: 22,
    padding: 14,
    opacity: 0.72,
  },
  skeletonCover: { width: 82, height: 116, borderRadius: 8, backgroundColor: c.cream },
  skeletonLine: { borderRadius: 6, backgroundColor: c.cream },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.mist,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  sourceBadgeText: { fontFamily: theme.fonts.heading, fontSize: 12, color: c.forest },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.paper,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  refreshText: { fontFamily: theme.fonts.heading, fontSize: 13, color: c.forest },
  bookCard: {
    backgroundColor: c.paper,
    borderRadius: 22,
    padding: 15,
    gap: 12,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  catPill: {
    backgroundColor: c.cream,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  catText: { fontFamily: theme.fonts.heading, fontSize: 11, color: c.ink },
  metaText: { fontFamily: theme.fonts.body, fontSize: 11.5, color: c.secondary },
  bookTitle: { fontFamily: theme.fonts.heading, fontSize: 18, lineHeight: 22, color: c.ink },
  bookAuthor: { fontFamily: theme.fonts.body, fontSize: 13.5, color: c.secondary },
  bookDesc: { fontFamily: theme.fonts.body, fontSize: 13.5, lineHeight: 19, color: c.ink, marginTop: 2 },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: c.mist,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  reasonText: { flex: 1, fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18, color: c.ink },
  addBtn: {
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: c.forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  addedBtn: { backgroundColor: c.mist },
  addBtnText: { fontFamily: theme.fonts.heading, fontSize: 15, color: c.paper },
  linkBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: c.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
