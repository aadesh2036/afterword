import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useState } from 'react';
import {
  ArrowLeft,
  BookA,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Library,
  List,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { request, type WordEntry, type WordLookupResult } from '../lib/api';
import { languages, type Language } from '../lib/languages';
import { LanguageSelect } from './LanguageSelect';

function normalizeWord(s: string) {
  return s.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function WordBubble({
  hideButton,
  open,
  setOpen,
  token,
  defaultLanguage,
  currentBookId,
  words,
  onWordSaved,
  onOpenLibrary,
}: {
  token: string;
  defaultLanguage: Language;
  currentBookId?: string;
  words: WordEntry[];
  hideButton: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  onWordSaved: (entry: WordEntry) => void;
  onOpenLibrary: () => void;
}) {
  const { t } = useAppLanguage();
  const [query, setQuery] = useState('');
  const [targetLang, setTargetLang] = useState<Language>(defaultLanguage);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WordLookupResult>();

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setError('');
    setResult(undefined);

    const key = normalizeWord(trimmed);
    const localHit = words.find((w) => w.normalizedWord === key && w.targetLanguage === targetLang);
    if (localHit) {
      setResult({
        ...localHit,
        translationModel: 'local',
        cached: true,
        savedId: localHit._id,
      });
      return;
    }

    setBusy(true);
    try {
      const data = await request<WordLookupResult>('/reading/words/lookup', token, {
        word: trimmed,
        targetLanguage: targetLang,
      });
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Lookup failed.', 'खोज असफल रही।', 'शोध अयशस्वी झाला.'),
      );
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!result || saving) return;
    setSaving(true);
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
      setError(
        err instanceof Error
          ? err.message
          : t('Could not save word.', 'शब्द सहेजा नहीं गया।', 'शब्द जतन झाला नाही.'),
      );
    } finally {
      setSaving(false);
    }
  }

  const isSaved =
    !!result?.savedId ||
    (!!result &&
      words.some(
        (w) =>
          w.normalizedWord === result.normalizedWord && w.targetLanguage === result.targetLanguage,
      ));

  return (
    <>
      {!hideButton && (
        <button
          type="button"
          onClick={() => {
            if (!result) setTargetLang(defaultLanguage);
            setOpen(true);
          }}
          aria-label={`Open difficult word lookup (${words.length} saved)`}
          title={t('Look up a word', 'शब्द खोजें', 'शब्द शोधा')}
          className="min-h-11 min-w-11 flex gap-2 items-center justify-center text-forest font-bold text-sm lg:px-4 rounded-full border border-line hover:bg-mist"
        >
          <BookA size={20} />
          <span className="hidden lg:inline">{t('Look up a word', 'शब्द खोजें', 'शब्द शोधा')}</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-ink/55 md:p-4">
          <div className="animate-rise w-full md:max-w-md rounded-t-[28px] md:rounded-[28px] bg-paper p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-mist flex items-center justify-center text-forest">
                <BookA className="h-5 w-5" />
              </span>
              <div className="flex-1">
                <h3 className="font-bold text-lg text-ink">
                  {t('Word meaning', 'शब्द का अर्थ', 'शब्दाचा अर्थ')}
                </h3>
                <p className="text-xs text-muted">
                  {t(
                    'Choose the language for your definition.',
                    'अर्थ किस भाषा में चाहिए?',
                    'अर्थ कोणत्या भाषेत हवा?',
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close lookup"
                onClick={() => setOpen(false)}
                className="h-9 w-9 rounded-full bg-mist flex items-center justify-center text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <PageGuide page="word" />
            <form onSubmit={search} className="flex gap-2">
              <input
                autoFocus
                maxLength={120}
                aria-label="Word to look up"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setResult(undefined);
                }}
                placeholder={t('Type any word…', 'शब्द लिखें…', 'शब्द लिहा…')}
                className="flex-1 h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
              <button
                type="submit"
                disabled={!query.trim() || busy}
                className="h-12 w-12 rounded-2xl bg-forest text-ivory flex items-center justify-center disabled:opacity-45"
                aria-label="Search meaning"
              >
                <Search className="h-5 w-5" />
              </button>
            </form>

            <LanguageSelect
              value={targetLang}
              onChange={(l) => {
                setTargetLang(l);
                setResult(undefined);
              }}
            />

            {busy && (
              <p className="text-sm font-bold text-forest">
                {t('Looking up your word…', 'शब्द खोज रहे हैं…', 'शब्द शोधत आहोत…')}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-[#F6E2DD] px-3 py-2 text-sm text-clay-deep">
                {error}
              </p>
            )}

            {result && (
              <div className="rounded-[20px] bg-ivory p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-bold text-ink">{result.word}</span>
                    {result.partOfSpeech && (
                      <span className="rounded-md bg-cream px-2 py-0.5 text-[11px] font-bold text-muted">
                        {result.partOfSpeech}
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold ${
                      result.cached ? 'bg-mist text-forest' : 'bg-[#F5E1D9] text-clay-deep'
                    }`}
                  >
                    {result.cached ? <Zap className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
                    {isSaved
                      ? t('In your library', 'सहेजा गया', 'जतन झाला')
                      : t('AI definition', 'AI का अर्थ', 'AI ने दिलेला अर्थ')}
                  </span>
                </div>

                <p className="text-lg font-bold text-ink leading-snug">{result.meaning}</p>
                {result.example && (
                  <p className="border-l-2 border-sage pl-3 text-sm text-muted">
                    “{result.example}”
                  </p>
                )}
                {result.targetLanguage !== 'en' && (
                  <p className="text-xs text-muted">English: {result.baseMeaning}</p>
                )}

                <button
                  type="button"
                  disabled={isSaved || saving}
                  onClick={() => void save()}
                  className={`w-full h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${
                    isSaved ? 'bg-mist text-forest' : 'bg-forest text-ivory hover:bg-forest-soft'
                  }`}
                >
                  {isSaved ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <BookmarkPlus className="h-4 w-4" />
                  )}
                  {isSaved
                    ? `${t('Saved', 'सहेजा गया', 'जतन केले')} (${languages[result.targetLanguage][0]})`
                    : saving
                      ? t('Saving…', 'सहेज रहे हैं…', 'जतन होत आहे…')
                      : t('Save to word library', 'शब्द सहेजें', 'शब्द जतन करा')}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenLibrary();
              }}
              className="w-full flex items-center gap-3 rounded-2xl bg-mist p-3.5 text-left hover:bg-sage/60"
            >
              <Library className="h-5 w-5 text-forest" />
              <div>
                <p className="font-bold text-sm text-ink">
                  {t('Word library', 'शब्द संग्रह', 'शब्दसंग्रह')}
                </p>
                <p className="text-xs text-muted">
                  {words.length}{' '}
                  {t(
                    'saved · Practice with flashcards',
                    'शब्द · कार्ड से अभ्यास करें',
                    'शब्द · कार्डने सराव करा',
                  )}
                </p>
              </div>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function WordLibraryModal({
  token,
  words,
  onClose,
  onWordsChange,
}: {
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
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const mastered = words.filter((w) => w.stage >= 3).length;
  const filtered = words.filter((w) => {
    if (filter === 'mastered' && w.stage < 3) return false;
    if (filter === 'learning' && w.stage >= 3) return false;
    return `${w.word} ${w.meaning} ${w.baseMeaning}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });
  const card = deck[idx];

  function startDeck() {
    const learning = words.filter((w) => w.stage < 3);
    setDeck(learning.length ? learning : words);
    setIdx(0);
    setFlipped(false);
    setDone(false);
    setMode('flashcards');
  }

  async function remove(item: WordEntry) {
    if (!window.confirm(`Remove “${item.word}” from your word library?`)) return;
    await request(`/words/${item._id}`, token, undefined, 'DELETE');
    onWordsChange(words.filter((w) => w._id !== item._id));
  }

  async function rate(rating: 'again' | 'got_it') {
    if (!card || saving) return;
    setSaving(true);
    setError('');
    try {
      const updated = await request<WordEntry>(`/words/${card._id}`, token, { rating }, 'PATCH');
      onWordsChange(words.map((w) => (w._id === updated._id ? updated : w)));
      setFlipped(false);
      if (idx + 1 >= deck.length) setDone(true);
      else setIdx(idx + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your review. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/55 md:p-6">
      <div className="w-full h-full md:h-[88vh] md:max-w-3xl bg-paper md:rounded-[28px] flex flex-col overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-cream">
          <button
            type="button"
            aria-label="Close word library"
            onClick={onClose}
            className="h-11 w-11 rounded-2xl bg-mist flex items-center justify-center text-ink"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <PageGuide page={mode === 'list' ? 'words' : 'cards'} />
            <h2 className="text-xl font-bold text-ink">
              {t('Word library', 'शब्द संग्रह', 'शब्दसंग्रह')}
            </h2>
            <p className="text-xs text-muted">
              {words.length} {t('words', 'शब्द', 'शब्द')} · {mastered}{' '}
              {t('mastered', 'याद हैं', 'पाठ झाले')}
            </p>
          </div>
        </div>

        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 rounded-2xl bg-cream p-1 gap-1">
            <button
              type="button"
              onClick={() => setMode('list')}
              className={`h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${
                mode === 'list' ? 'bg-forest text-ivory' : 'text-ink'
              }`}
            >
              <List className="h-4 w-4" /> {t('Words', 'शब्द', 'शब्द')}
            </button>
            <button
              type="button"
              onClick={startDeck}
              className={`h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${
                mode === 'flashcards' ? 'bg-forest text-ivory' : 'text-ink'
              }`}
            >
              <Layers className="h-4 w-4" /> {t('Flashcards', 'अभ्यास कार्ड', 'सराव कार्ड')}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {words.length === 0 ? (
            <div className="rounded-[24px] bg-ivory p-10 text-center space-y-2">
              <p className="font-bold text-lg text-ink">
                {t('No saved words yet', 'अभी कोई शब्द नहीं है', 'अद्याप शब्द नाहीत')}
              </p>
              <p className="text-sm text-muted">
                {t(
                  'Open Difficult word on Home to look up and save a word.',
                  'होम पर कठिन शब्द खोलें और शब्द सहेजें।',
                  'मुख्य पानावर कठीण शब्द उघडा आणि शब्द जतन करा.',
                )}
              </p>
            </div>
          ) : mode === 'list' ? (
            <>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'Search saved words or meanings',
                  'शब्द या अर्थ खोजें',
                  'शब्द किंवा अर्थ शोधा',
                )}
                className="w-full h-11 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
              <div className="flex flex-wrap gap-2">
                {(['all', 'learning', 'mastered'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilter(f)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                      filter === f ? 'bg-forest text-ivory' : 'bg-mist text-ink'
                    }`}
                  >
                    {f === 'all'
                      ? `${t('All', 'सभी', 'सर्व')} (${words.length})`
                      : f === 'learning'
                        ? `${t('Learning', 'अभ्यास', 'सराव')} (${words.length - mastered})`
                        : `${t('Mastered', 'याद है', 'पाठ झाले')} (${mastered})`}
                  </button>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                {filtered.map((item) => (
                  <div key={item._id} className="rounded-[20px] bg-ivory p-4 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-lg text-ink">{item.word}</span>
                          {item.partOfSpeech && (
                            <span className="rounded bg-cream px-1.5 py-0.5 text-[10px] font-bold text-muted">
                              {item.partOfSpeech}
                            </span>
                          )}
                          <span className="rounded bg-mist px-1.5 py-0.5 text-[10px] font-bold text-forest">
                            {languages[item.targetLanguage]?.[0] ?? item.targetLanguage}
                          </span>
                        </div>
                        <p className="text-sm text-ink mt-1">{item.meaning}</p>
                        {item.example && (
                          <p className="text-xs text-muted mt-1">“{item.example}”</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void remove(item)}
                        aria-label={`Remove ${item.word}`}
                        className="p-2 rounded-xl bg-[#F6E2DD] text-clay-deep"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      {[0, 1, 2].map((d) => (
                        <span
                          key={d}
                          className={`h-2 w-2 rounded-full ${item.stage > d ? 'bg-forest' : 'bg-cream'}`}
                        />
                      ))}
                      <span className="text-[11px] text-muted ml-1">
                        {item.stage >= 3
                          ? t('Mastered', 'याद है', 'पाठ झाले')
                          : `${t('Level', 'स्तर', 'पातळी')} ${item.stage} / 3`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : done || !card ? (
            <div className="rounded-[24px] bg-mist p-10 text-center space-y-4">
              <Sparkles className="h-10 w-10 text-forest mx-auto" />
              <h3 className="text-2xl font-bold text-ink">
                {t('Nice review session!', 'बहुत अच्छा अभ्यास!', 'छान सराव झाला!')}
              </h3>
              <button
                type="button"
                onClick={startDeck}
                className="h-12 px-6 rounded-2xl bg-forest text-ivory font-bold"
              >
                {t('Review again', 'फिर दोहराएँ', 'पुन्हा सराव करा')}
              </button>
            </div>
          ) : (
            <div className="max-w-md mx-auto space-y-4">
              <div className="flex justify-between text-sm text-muted font-bold">
                <span>{t('Flashcards', 'अभ्यास कार्ड', 'सराव कार्ड')}</span>
                <span>
                  {idx + 1} / {deck.length}
                </span>
              </div>
              <div className="h-2 rounded-full bg-cream overflow-hidden">
                <div
                  className="h-full bg-forest transition-all"
                  style={{ width: `${((idx + 1) / deck.length) * 100}%` }}
                />
              </div>
              <button
                type="button"
                className="flip-stage block w-full text-left cursor-pointer"
                onClick={() => setFlipped(!flipped)}
              >
                <div className={`flip-inner ${flipped ? 'is-flipped' : ''}`}>
                  <div
                    aria-hidden={flipped}
                    className="flip-face min-h-[260px] rounded-[26px] bg-mist p-7 flex flex-col items-center justify-center gap-4 text-center"
                  >
                    <span className="rounded-lg bg-cream px-2.5 py-1 text-xs font-bold text-muted">
                      {card.partOfSpeech || 'word'} →{' '}
                      {languages[card.targetLanguage]?.[0] ?? card.targetLanguage}
                    </span>
                    <span
                      className="text-3xl font-medium text-ink"
                      style={{ fontFamily: 'var(--serif)' }}
                    >
                      {card.word}
                    </span>
                  </div>
                  <div
                    aria-hidden={!flipped}
                    className="flip-face flip-back min-h-[260px] rounded-[26px] bg-ivory p-7 flex flex-col justify-center gap-3"
                  >
                    <span className="text-xs font-bold tracking-wider text-forest">
                      {t('MEANING', 'अर्थ', 'अर्थ')}
                    </span>
                    <p className="text-2xl font-bold text-ink leading-snug">{card.meaning}</p>
                    {card.example && (
                      <p className="border-l-2 border-sage pl-3 text-sm text-muted">
                        “{card.example}”
                      </p>
                    )}
                    {card.targetLanguage !== 'en' && (
                      <p className="text-xs text-muted">English: {card.baseMeaning}</p>
                    )}
                  </div>
                </div>
              </button>
              {error && (
                <p role="alert" className="text-clay">
                  {error}
                </p>
              )}
              {flipped ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void rate('again')}
                    className="h-12 rounded-2xl bg-[#F6E2DD] text-clay-deep font-bold flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="h-4 w-4" />{' '}
                    {t('Practice again', 'फिर अभ्यास करें', 'पुन्हा सराव करा')}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void rate('got_it')}
                    className="h-12 rounded-2xl bg-forest text-ivory font-bold flex items-center justify-center gap-2"
                  >
                    <Check className="h-4 w-4" /> {t('Got it', 'याद है', 'आठवले')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setFlipped(true)}
                  className="w-full h-12 rounded-2xl bg-forest text-ivory font-bold"
                >
                  {t('Reveal meaning', 'अर्थ देखें', 'अर्थ पाहा')}
                </button>
              )}
              <div className="flex justify-between">
                <button
                  type="button"
                  disabled={saving || idx === 0}
                  onClick={() => {
                    setIdx(idx - 1);
                    setFlipped(false);
                  }}
                  className="h-10 px-4 rounded-xl bg-ivory font-bold text-sm flex items-center gap-1 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('Prev', 'पिछला', 'मागे')}
                </button>
                <button
                  type="button"
                  disabled={saving || idx + 1 >= deck.length}
                  onClick={() => {
                    setIdx(idx + 1);
                    setFlipped(false);
                  }}
                  className="h-10 px-4 rounded-xl bg-ivory font-bold text-sm flex items-center gap-1 disabled:opacity-40"
                >
                  {t('Skip', 'छोड़ें', 'वगळा')} <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
