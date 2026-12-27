import {PageGuide} from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useState } from 'react';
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
} from 'lucide-react';
import { request, type Book, type BookSuggestion, type SuggestionsResponse } from '../lib/api';
import type { Language } from '../lib/languages';
import { BookCover } from './BookCover';
import { LanguageSelect } from './LanguageSelect';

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
];
const MOODS = [
  'Reflective',
  'Light & easy',
  'Mind-bending',
  'Deep dive',
  'Inspiring',
  'Story-driven',
];
const LENGTHS = [
  { id: 'any', label: 'Any' },
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
] as const;

function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

export function DiscoverModal({
  token,
  currentBook,
  books,
  entryCount,
  language,
  onClose,
  onAddBook,
}: {
  token: string;
  currentBook?: Book;
  books: Book[];
  entryCount: number;
  language: Language;
  onClose: () => void;
  onAddBook: (s: BookSuggestion) => Promise<void>;
}) {
  const { t } = useAppLanguage();
  const labels: Record<string, string> = {
    Fiction: t('Fiction', 'कथा', 'कथा'),
    'Non-fiction': t('Non-fiction', 'कथेतर', 'कथेतर'),
    Philosophy: t('Philosophy', 'दर्शन', 'तत्त्वज्ञान'),
    Psychology: t('Psychology', 'मनोविज्ञान', 'मानसशास्त्र'),
    History: t('History', 'इतिहास', 'इतिहास'),
    Science: t('Science', 'विज्ञान', 'विज्ञान'),
    Biography: t('Biography', 'जीवनी', 'चरित्र'),
    'Self-growth': t('Self-growth', 'आत्मविकास', 'स्वविकास'),
    Classics: t('Classics', 'कालजयी', 'अभिजात'),
    Poetry: t('Poetry', 'कविता', 'कविता'),
    'Sci-Fi & Fantasy': t('Sci-Fi & Fantasy', 'विज्ञान कथा और कल्पना', 'विज्ञानकथा आणि कल्पनारम्य'),
    'Indian Literature': t('Indian Literature', 'भारतीय साहित्य', 'भारतीय साहित्य'),
    Reflective: t('Reflective', 'विचारशील', 'चिंतनशील'),
    'Light & easy': t('Light & easy', 'हल्की-फुल्की', 'हलकीफुलकी'),
    'Mind-bending': t('Mind-bending', 'चौंकाने वाली', 'विचार बदलणारी'),
    'Deep dive': t('Deep dive', 'गहन', 'सखोल'),
    Inspiring: t('Inspiring', 'प्रेरक', 'प्रेरणादायी'),
    'Story-driven': t('Story-driven', 'कहानी प्रधान', 'कथाप्रधान'),
    Any: t('Any', 'कोई भी', 'कोणतीही'),
    Short: t('Short', 'छोटी', 'लहान'),
    Medium: t('Medium', 'मध्यम', 'मध्यम'),
    Long: t('Long', 'लंबी', 'मोठी'),
  };
  const [scope, setScope] = useState<'all' | 'book'>('all');
  const [categories, setCategories] = useState<string[]>([]);
  const [mood, setMood] = useState<string>();
  const [length, setLength] = useState<'any' | 'short' | 'medium' | 'long'>('any');
  const [lang, setLang] = useState<Language>(language);
  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [addingTitle, setAddingTitle] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState<SuggestionsResponse>();
  const [seen, setSeen] = useState<string[]>([]);

  const existing = new Set(books.map((b) => norm(b.title)));

  function toggleCat(cat: string) {
    setCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : prev.length >= 6 ? prev : [...prev, cat],
    );
  }

  async function runSearch(refresh = false) {
    setLoading(true);
    setError('');
    try {
      const excludeTitles = refresh
        ? [...new Set([...seen, ...(result?.suggestions.map((s) => s.title) ?? [])])]
        : [];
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
      setSeen((prev) =>
        [...new Set([...prev, ...data.suggestions.map((s) => s.title)])].slice(-40),
      );
      setFiltersOpen(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Could not fetch suggestions.', 'सुझाव नहीं मिले।', 'शिफारसी मिळाल्या नाहीत.'),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/55 md:p-6">
      <div className="w-full h-full md:h-[90vh] md:max-w-4xl bg-paper md:rounded-[28px] flex flex-col overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-cream">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close', 'बंद करें', 'बंद करा')}
            className="h-11 w-11 rounded-2xl bg-mist flex items-center justify-center text-ink"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <PageGuide page="discover"/>
            <h2 className="text-xl font-bold text-ink">
              {t('Discover books', 'किताबें खोजें', 'पुस्तके शोधा')}
            </h2>
            <p className="text-xs text-muted">
              {books.length}{' '}
              {books.length === 1 ? t('book', 'किताब', 'पुस्तक') : t('books', 'किताबें', 'पुस्तके')} ·{' '}
              {entryCount} {t('reflections', 'विचार', 'विचार')}
            </p>
          </div>
          {result && (
            <button
              type="button"
              onClick={() => setFiltersOpen(!filtersOpen)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 ${
                filtersOpen ? 'bg-forest text-ivory' : 'bg-mist text-forest'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" /> {t('Filters', 'फ़िल्टर', 'फिल्टर')}
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {filtersOpen && (
            <div className="rounded-[24px] bg-ivory p-5 space-y-4">
              {currentBook && (
                <div className="space-y-2">
                  <span className="text-sm font-bold text-ink">
                    {t('Use context from', 'सुझाव का आधार', 'शिफारसींचा आधार')}
                  </span>
                  <div className="grid grid-cols-2 rounded-2xl bg-cream p-1 gap-1">
                    {(['all', 'book'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setScope(s)}
                        className={`h-10 rounded-xl text-sm font-bold ${
                          scope === s ? 'bg-forest text-ivory' : 'text-ink'
                        }`}
                      >
                        {s === 'all'
                          ? t('All journals', 'सभी डायरियाँ', 'सर्व डायऱ्या')
                          : t('Current book', 'अभी की किताब', 'सध्याचे पुस्तक')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-bold text-ink">{t('Categories', 'श्रेणियाँ', 'प्रकार')}</span>
                  <span className="text-xs text-muted">{categories.length} / 6</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCat(cat)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold flex items-center gap-1 transition ${
                          active ? 'bg-forest text-ivory' : 'bg-mist text-ink hover:bg-sage/60'
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                        {labels[cat]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-sm font-bold text-ink">{t('Mood', 'मिज़ाज', 'मनःस्थिती')}</span>
                <div className="flex flex-wrap gap-2">
                  {MOODS.map((m) => {
                    const active = mood === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMood(active ? undefined : m)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          active ? 'bg-clay text-ivory' : 'bg-cream text-ink hover:bg-sage/40'
                        }`}
                      >
                        {labels[m]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-sm font-bold text-ink">
                    {t('Length', 'किताब की लंबाई', 'पुस्तकाची लांबी')}
                  </span>
                  <div className="grid grid-cols-4 rounded-2xl bg-cream p-1 gap-1">
                    {LENGTHS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setLength(l.id)}
                        className={`h-9 rounded-xl text-xs font-bold ${
                          length === l.id ? 'bg-forest text-ivory' : 'text-ink'
                        }`}
                      >
                        {labels[l.label]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <span className="text-sm font-bold text-ink">
                    {t('Language', 'भाषा', 'भाषा')}
                  </span>
                  <LanguageSelect value={lang} onChange={setLang} />
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-sm font-bold text-ink">
                  {t(
                    'What are you in the mood for?',
                    'आप क्या पढ़ना चाहेंगे?',
                    'तुम्हाला काय वाचायला आवडेल?',
                  )}
                </span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    'e.g. Calm focus, slow living, or Indian history…',
                    'जैसे भारतीय इतिहास या सादा जीवन…',
                    'उदा. भारतीय इतिहास किंवा साधी जीवनशैली…',
                  )}
                  className="w-full rounded-2xl bg-paper p-3.5 text-ink outline-none focus:ring-2 focus:ring-sage"
                />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={() => void runSearch(false)}
                className="w-full h-14 rounded-2xl bg-forest text-ivory font-bold text-base flex items-center justify-center gap-2 hover:bg-forest-soft disabled:opacity-50"
              >
                <Sparkles className="h-5 w-5" />
                {loading
                  ? t('Finding books…', 'किताबें खोज रहे हैं…', 'पुस्तके शोधत आहोत…')
                  : t('Suggest books', 'किताबें सुझाएँ', 'पुस्तके सुचवा')}
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-2xl bg-[#F6E2DD] px-4 py-3 text-sm text-clay-deep">
              {error}
            </div>
          )}

          {loading && (
            <div className="rounded-[24px] bg-mist p-8 text-center space-y-2">
              <div className="flex justify-center gap-1.5">
                {[0, 150, 300].map((d) => (
                  <span
                    key={d}
                    style={{ animationDelay: `${d}ms` }}
                    className="typing-dot h-2.5 w-2.5 rounded-full bg-forest"
                  />
                ))}
              </div>
              <p className="font-bold text-ink">
                {t(
                  'Finding books for you…',
                  'आपके लिए किताबें खोज रहे हैं…',
                  'तुमच्यासाठी पुस्तके शोधत आहोत…',
                )}
              </p>
              <p className="text-sm text-muted">
                {t(
                  'Checking Open Library for verified titles, years, and page counts.',
                  'Open Library पर नाम, साल और पन्नों की संख्या जाँच रहे हैं।',
                  'Open Library वर नाव, वर्ष आणि पृष्ठसंख्या तपासत आहोत.',
                )}
              </p>
            </div>
          )}

          {!loading && result && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-xs font-bold text-forest">
                  {result.webSearchUsed ? (
                    <Globe className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {result.webSearchUsed
                    ? t('AI picks with web search', 'वेब खोज के साथ AI सुझाव', 'वेब शोधासह AI शिफारसी')
                    : t('AI picks', 'AI सुझाव', 'AI शिफारसी')}
                </span>
                <button
                  type="button"
                  onClick={() => void runSearch(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ivory px-3.5 py-1.5 text-xs font-bold text-forest hover:bg-mist"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> {t('More picks', 'और सुझाव', 'आणखी शिफारसी')}
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {result.suggestions.map((item, idx) => {
                  const added = existing.has(norm(item.title));
                  return (
                    <div
                      key={`${item.title}-${idx}`}
                      className="animate-rise rounded-[22px] bg-ivory p-5 flex flex-col gap-3"
                    >
                      <div className="flex gap-4">
                        <BookCover
                          title={item.title}
                          author={item.author}
                          cover={item.cover}
                          width={82}
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-cream px-2 py-0.5 text-[11px] font-bold text-ink">
                              {item.category}
                            </span>
                            {item.year && (
                              <span className="text-[11px] text-muted">{item.year}</span>
                            )}
                            {item.pages && (
                              <span className="text-[11px] text-muted">{item.pages}p</span>
                            )}
                          </div>
                          <h3 className="font-bold text-lg leading-snug text-ink">{item.title}</h3>
                          <p className="text-xs text-muted">{item.author}</p>
                          <p className="text-sm text-ink leading-relaxed pt-1">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2 rounded-2xl bg-mist p-3 text-xs text-ink">
                        <BookOpen className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                        <span>{item.reason}</span>
                      </div>

                      <div className="flex gap-2 mt-auto">
                        <button
                          type="button"
                          disabled={added || !!addingTitle}
                          onClick={async () => {
                            setAddingTitle(item.title);
                            try {
                              await onAddBook(item);
                            } finally {
                              setAddingTitle('');
                            }
                          }}
                          className={`flex-1 h-11 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 ${
                            added
                              ? 'bg-mist text-forest'
                              : 'bg-forest text-ivory hover:bg-forest-soft'
                          }`}
                        >
                          {added ? <Check className="h-4 w-4" /> : <BookPlus className="h-4 w-4" />}
                          {added
                            ? t('In your library', 'लाइब्रेरी में है', 'ग्रंथालयात आहे')
                            : addingTitle === item.title
                              ? t('Adding…', 'जोड़ रहे हैं…', 'जोडत आहोत…')
                              : t('Add to library', 'लाइब्रेरी में जोड़ें', 'ग्रंथालयात जोडा')}
                        </button>
                        {item.sourceUrl && (
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`View ${item.title} on Open Library`}
                            className="h-11 w-11 rounded-xl bg-cream flex items-center justify-center text-forest hover:bg-sage/60"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
