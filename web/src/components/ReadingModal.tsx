import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Crop,
  ChevronDown,
  ImagePlus,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { request, streamDiscussion, type Book, type Entry, type Turn } from '../lib/api';
import { hasVoice, type Language } from '../lib/languages';
import { ImageCropModal } from './ImageCropModal';
import { LanguageSelect } from './LanguageSelect';

type PageItem = { id: string; blob: Blob; previewUrl: string; original: Blob; cropped: boolean };

export function ReadingModal({
  token,
  book,
  guided,
  language,
  chapters,
  onClose,
  onSaved,
}: {
  token: string;
  book: Book;
  guided: boolean;
  language: Language;
  chapters: string[];
  onClose: () => void;
  onSaved: (entry: Entry, language: Language) => void;
}) {
  const [step, setStep] = useState<'pages' | 'discuss' | 'review'>(guided ? 'pages' : 'discuss');
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [sourceLang, setSourceLang] = useState<Language>(language);
  const [lang, setLang] = useState<Language>(language);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [cropping, setCropping] = useState<{ id: string; blob: Blob } | null>(null);
  const [passage, setPassage] = useState('');
  const [thought, setThought] = useState('');
  const [turns, setTurns] = useState<(Turn & { language: Language })[]>([]);
  const [pending, setPending] = useState('');
  const [reply, setReply] = useState('');
  const [complete, setComplete] = useState(false);
  const [note, setNote] = useState('');
  const [chapter, setChapter] = useState(chapters[0] ?? '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [clientId] = useState(() => crypto.randomUUID());

  // Audio playback & mixer
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [pace, setPace] = useState<1 | 1.1 | 1.25>(1.1);
  const [playing, setPlaying] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const steps = guided ? ['Passage', 'Discuss', 'Review'] : ['Reflect', 'Review'];
  const activeStep = step === 'review' ? steps.length - 1 : guided && step === 'discuss' ? 1 : 0;
  const original = [...turns.map((t) => t.reader), thought.trim()].filter(Boolean).join('\n');

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  useEffect(() => {
    if (!expanded) threadEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [turns, pending, reply, expanded]);

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [step, error]);

  function back() {
    if (cropping) return setCropping(null);
    if (busy) return;
    setError('');
    audioRef.current?.pause();
    setPlaying(false);
    if (step === 'review') return setStep('discuss');
    if (guided && step === 'discuss' && !turns.length) return setStep('pages');
    if ((original || passage || pages.length) && !window.confirm('Discard this unsaved entry?'))
      return;
    onClose();
  }

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const room = 5 - pages.length;
    const incoming = Array.from(fileList).slice(0, room);
    if (!incoming.length) return;
    const items: PageItem[] = incoming.map((f) => ({
      id: crypto.randomUUID(),
      blob: f,
      original: f,
      previewUrl: URL.createObjectURL(f),
      cropped: false,
    }));
    setPages((prev) => [...prev, ...items]);
    if (items.length === 1) {
      setCropping({ id: items[0].id, blob: items[0].original });
    }
  }

  async function extractPages() {
    if (!pages.length) return;
    setError('');
    setBusy('Extracting text from pages…');
    try {
      const form = new FormData();
      form.append('language', sourceLang);
      pages.forEach((p, idx) => form.append('file', p.blob, `page-${idx}.jpg`));
      const { text } = await request<{ text: string }>('/reading/parse', token, form);
      setPassage(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not extract text.');
    } finally {
      setBusy('');
    }
  }

  async function sendTurn(e?: React.FormEvent) {
    e?.preventDefault();
    const msg = thought.trim();
    if (!msg || busy) return;
    setError('');
    if (original.length > 12000) return;
    setExpanded(false);
    setPending(msg);
    setThought('');
    setReply('');
    setBusy('Replying…');
    try {
      const { assistant, last } = await streamDiscussion(
        token,
        {
          language: lang,
          passage,
          interpretation: msg,
          history: turns.slice(-8).map(({ reader, assistant }) => ({ reader, assistant })),
        },
        (partial) => setReply(partial),
      );
      setTurns((prev) => [...prev, { reader: msg, assistant, language: lang }]);
      setComplete(last);
    } catch (err) {
      setThought(msg);
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setPending('');
      setReply('');
      setBusy('');
    }
  }

  async function speakText(text: string, speakLang: Language) {
    if (!hasVoice(speakLang)) return;
    audioRef.current?.pause();
    setError('');
    setBusy('Preparing audio…');
    try {
      const { audio } = await request<{ audio: string }>('/reading/speak', token, {
        language: speakLang,
        text,
        pace,
      });
      const el = new Audio(`data:audio/wav;base64,${audio}`);
      el.volume = muted ? 0 : volume;
      el.muted = muted;
      el.onended = () => setPlaying(false);
      el.onerror = () => setPlaying(false);
      audioRef.current = el;
      setPlaying(true);
      await el.play();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio playback unavailable.');
    } finally {
      setBusy('');
    }
  }

  async function draftReflection() {
    if (!original) return;
    setError('');
    setBusy('Drafting your reflection…');
    try {
      const { text } = await request<{ text: string }>('/reading/discuss', token, {
        action: 'polish',
        language: lang,
        passage,
        interpretation: original,
      });
      setNote(text);
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not draft reflection.');
    } finally {
      setBusy('');
    }
  }

  async function saveEntry() {
    if (!note.trim() || note.length > 800) return;
    setError('');
    setBusy('Saving to journal…');
    try {
      if (lang !== language) {
        await request('/me', token, { language: lang }, 'PATCH').catch(() => {});
      }
      const entry = await request<Entry>(`/books/${book._id}/items`, token, {
        kind: 'reflection',
        clientId,
        original,
        language: lang,
        chapter: book.organization === 'chapter' ? chapter.trim() : undefined,
        passage: guided ? passage : undefined,
        approved: { language: lang, note },
      });
      onSaved(entry, lang);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setBusy('');
    }
  }

  return (
    <dialog
      ref={dialog}
      className="reader-dialog"
      aria-labelledby="reading-title"
      onCancel={(event) => {
        event.preventDefault();
        back();
      }}
    >
      <div className="w-full h-full md:h-[90vh] md:max-w-3xl bg-paper md:rounded-[28px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 py-4 bg-paper border-b border-cream">
          <button
            type="button"
            onClick={back}
            disabled={!!busy}
            aria-label="Back"
            className="h-11 w-11 rounded-2xl bg-mist flex items-center justify-center text-ink"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h2 id="reading-title" className="text-xl text-ink truncate">
              {step === 'review' ? 'Make it yours' : guided ? 'Read & understand' : 'Reflect'}
            </h2>
            <p className="text-xs text-muted truncate">{book.title}</p>
          </div>
          {guided && step === 'discuss' && (
            <button
              type="button"
              onClick={() => setMixerOpen(!mixerOpen)}
              className={`h-10 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 ${
                muted ? 'bg-[#F6E2DD] text-clay-deep' : 'bg-mist text-forest'
              }`}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
              {muted ? 'Muted' : `${pace}×`}
            </button>
          )}
          {playing && (
            <button
              type="button"
              onClick={() => {
                audioRef.current?.pause();
                setPlaying(false);
              }}
              className="h-10 w-10 rounded-xl bg-forest text-ivory flex items-center justify-center"
              aria-label="Stop playback"
            >
              <Square className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Inline voice mixer strip */}
        {mixerOpen && guided && step === 'discuss' && (
          <div className="bg-mist px-5 py-3 flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <button
                type="button"
                onClick={() => setMuted(!muted)}
                className="h-8 w-8 rounded-lg bg-ivory flex items-center justify-center text-forest"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-clay-deep" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                }}
                className="flex-1 accent-[#193C2F]"
              />
              <span className="text-xs font-bold text-forest w-9">
                {muted ? 'Mute' : `${Math.round(volume * 100)}%`}
              </span>
            </div>
            <div className="flex rounded-xl bg-ivory p-1 gap-1">
              {([1, 1.1, 1.25] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPace(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                    pace === p ? 'bg-forest text-ivory' : 'text-ink'
                  }`}
                >
                  {p}×
                </button>
              ))}
            </div>
          </div>
        )}

        <ol className="reading-steps">
          {steps.map((name, index) => (
            <li
              key={name}
              aria-current={index === activeStep ? 'step' : undefined}
              className={index <= activeStep ? 'reached' : ''}
            >
              {name}
            </li>
          ))}
        </ol>
        {/* Body */}
        <div ref={body} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-2xl bg-[#F6E2DD] px-4 py-3 text-sm text-clay-deep">
              {error}
            </div>
          )}

          {busy && (
            <div className="rounded-2xl bg-mist px-4 py-3 text-sm font-bold text-forest flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-forest animate-pulse" />
              {busy}
            </div>
          )}

          {step === 'pages' && (
            <div className="space-y-4">
              <h3 className="text-2xl">What are you reading?</h3>
              <div className="space-y-1.5">
                <span className="text-sm font-bold text-ink">Page language</span>
                <LanguageSelect label="Page language" value={sourceLang} onChange={setSourceLang} />
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              {pages.length > 0 && (
                <div className="flex flex-wrap gap-3">
                  {pages.map((p, idx) => (
                    <div key={p.id} className="rounded-2xl bg-ivory p-1.5 flex flex-col gap-1">
                      <div className="relative w-24 h-28 rounded-xl overflow-hidden bg-cream">
                        <img
                          src={p.previewUrl}
                          alt={`Page ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {p.cropped && (
                          <span className="absolute bottom-1 left-1 rounded bg-forest/90 px-1.5 py-0.5 text-[10px] font-bold text-ivory">
                            Cropped
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between px-1">
                        <button
                          type="button"
                          onClick={() => setCropping({ id: p.id, blob: p.original })}
                          className="p-1 text-forest hover:bg-mist rounded-lg"
                          aria-label={`Crop page ${idx + 1}`}
                        >
                          <Crop className="h-4 w-4" />
                        </button>
                        <span className="text-xs text-muted">{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setPages((prev) => prev.filter((item) => item.id !== p.id))
                          }
                          className="p-1 text-clay-deep hover:bg-[#F6E2DD] rounded-lg"
                          aria-label={`Remove page ${idx + 1}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {pages.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="min-h-16 flex-1 px-4 rounded-2xl border border-dashed border-[#78946d] bg-mist/50 text-forest font-bold text-sm flex items-center justify-center gap-2 hover:bg-mist"
                  >
                    <ImagePlus className="h-4 w-4" />{' '}
                    {pages.length ? 'Add page (' + pages.length + '/5)' : 'Upload up to 5 pages'}
                  </button>
                )}
                {pages.length > 0 && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => void extractPages()}
                    className="h-12 px-5 rounded-2xl bg-forest text-ivory font-bold text-sm hover:bg-forest-soft disabled:opacity-50"
                  >
                    Extract text
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="passage" className="text-sm font-bold text-ink">
                    {pages.length ? 'Passage text' : 'Or paste a passage'}
                  </label>
                  {passage.trim() && (
                    <button
                      type="button"
                      onClick={() => setPassage('')}
                      className="text-xs font-bold text-forest"
                    >
                      Clear ({passage.trim().split(/\s+/).length} words)
                    </button>
                  )}
                </div>
                <textarea
                  id="passage"
                  value={passage}
                  onChange={(e) => setPassage(e.target.value)}
                  rows={5}
                  placeholder="Paste or type the lines you’d like to discuss…"
                  className="w-full rounded-2xl bg-ivory p-4 text-ink outline-none focus:ring-2 focus:ring-sage"
                />
              </div>
            </div>
          )}

          {step === 'discuss' && guided && (
            <div className="space-y-4">
              <LanguageSelect value={lang} onChange={setLang} showVoiceHint />

              <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                aria-expanded={expanded}
                className="block w-full text-left rounded-2xl bg-cream p-4 space-y-2"
              >
                <span className="flex items-center gap-2 text-sm font-bold text-forest">
                  <BookOpen size={17} /> Your passage
                  <ChevronDown size={18} className={expanded ? 'ml-auto rotate-180' : 'ml-auto'} />
                </span>
                <span className={expanded ? 'prose-text block' : 'prose-text line-clamp-2'}>
                  {passage}
                </span>
              </button>

              <div className="space-y-3">
                <div className="max-w-[88%] rounded-[20px] rounded-tl-[5px] bg-ivory p-4">
                  <p className="text-xs text-muted mb-1">Pip · Reading companion</p>
                  <p className="text-ink">What does this passage mean to you?</p>
                </div>

                {turns.map((turn, idx) => (
                  <div key={idx} className="space-y-3">
                    <div className="ml-auto max-w-[86%] rounded-[20px] rounded-tr-[5px] bg-forest p-4 text-ivory">
                      <p className="text-xs text-mist mb-1">You</p>
                      <p>{turn.reader}</p>
                    </div>
                    <div className="max-w-[88%] rounded-[20px] rounded-tl-[5px] bg-ivory p-4">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs text-muted">Pip · Reading companion</span>
                        {hasVoice(turn.language) && (
                          <button
                            type="button"
                            onClick={() => void speakText(turn.assistant, turn.language)}
                            className="p-1.5 rounded-lg bg-mist text-forest hover:bg-sage/60"
                            aria-label="Play reply"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <p className="text-ink">{turn.assistant}</p>
                    </div>
                  </div>
                ))}

                {pending && (
                  <>
                    <div className="ml-auto max-w-[86%] rounded-[20px] rounded-tr-[5px] bg-forest p-4 text-ivory">
                      <p className="text-xs text-mist mb-1">You</p>
                      <p>{pending}</p>
                    </div>
                    <div className="max-w-[88%] rounded-[20px] rounded-tl-[5px] bg-ivory p-4">
                      <p className="text-xs text-muted mb-1">Pip · Reading companion</p>
                      {reply ? (
                        <p className="text-ink">{reply}</p>
                      ) : (
                        <div className="flex gap-1.5 py-2">
                          {[0, 150, 300].map((d) => (
                            <span
                              key={d}
                              style={{ animationDelay: `${d}ms` }}
                              className="typing-dot h-2 w-2 rounded-full bg-forest"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
                <div ref={threadEndRef} />
              </div>
            </div>
          )}

          {step === 'discuss' && !guided && (
            <div className="space-y-4">
              <LanguageSelect value={lang} onChange={setLang} />
              <div className="py-1">
                <h3 className="text-xl font-bold text-ink">What stayed with you?</h3>
              </div>
              <textarea
                aria-label="My thoughts"
                value={thought}
                onChange={(e) => setThought(e.target.value)}
                rows={7}
                placeholder="Write freely in your own words…"
                className="w-full rounded-2xl bg-ivory p-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-2xl">Keep what matters</h3>
                <p className="mt-1 text-muted text-sm">
                  Edit your reflection before saving. Your original words will stay with it.
                </p>
              </div>
              {book.organization === 'chapter' && (
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-ink">Chapter</label>
                  <input
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    placeholder="Chapter name or number"
                    className="w-full h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
                  />
                  {chapters.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {chapters.map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setChapter(ch)}
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            chapter === ch ? 'bg-forest text-ivory' : 'bg-mist text-ink'
                          }`}
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <textarea
                aria-label="My reflection"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={6}
                className="w-full rounded-2xl bg-ivory p-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-cream overflow-hidden">
                  <div
                    className={`h-full transition-all ${note.length > 800 ? 'bg-clay' : note.length > 680 ? 'bg-ochre' : 'bg-forest'}`}
                    style={{ width: `${Math.min(100, (note.length / 800) * 100)}%` }}
                  />
                </div>
                <p
                  className={`text-right text-xs ${note.length > 800 ? 'text-clay-deep font-bold' : 'text-muted'}`}
                >
                  {note.length > 800 && 'Shorten your reflection to save it. '}
                  {note.length} / 800
                </p>
              </div>
              <div className="rounded-2xl bg-cream p-4 space-y-1">
                <span className="text-xs font-bold text-forest">MY ORIGINAL WORDS</span>
                <p className="prose-text">{original}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer composer / actions */}
        <div className="px-5 py-4 bg-paper border-t border-cream">
          {step === 'pages' && passage.length > 20000 && (
            <p role="alert" className="text-clay mb-2">
              Shorten your passage to 20,000 characters.
            </p>
          )}
          {step === 'discuss' && original.length > 12000 && (
            <p role="alert" className="text-clay mb-2">
              Shorten your thoughts to 12,000 characters.
            </p>
          )}
          {step === 'pages' && (
            <button
              type="button"
              disabled={!passage.trim() || passage.length > 20000 || !!busy}
              onClick={() => setStep('discuss')}
              className="w-full h-14 rounded-2xl bg-forest text-ivory font-bold text-base disabled:opacity-45 hover:bg-forest-soft"
            >
              Use this passage
            </button>
          )}

          {step === 'discuss' && guided && (
            <div className="space-y-2.5">
              {complete && (
                <button
                  type="button"
                  onClick={() => setComplete(false)}
                  className="w-full font-bold min-h-11 hover:underline"
                >
                  Keep discussing
                </button>
              )}
              {!complete && (
                <form onSubmit={sendTurn} className="flex gap-2">
                  <input
                    readOnly={!!pending}
                    value={thought}
                    onChange={(e) => setThought(e.target.value)}
                    placeholder="Share your thoughts…"
                    className="flex-1 h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
                  />
                  <button
                    type="submit"
                    disabled={!thought.trim() || original.length > 12000 || !!busy}
                    className="h-12 w-12 rounded-2xl bg-forest text-ivory flex items-center justify-center disabled:opacity-45"
                    aria-label="Send message"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </form>
              )}
              {original && original.length <= 12000 && !busy && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => void draftReflection()}
                    className="flex-1 h-11 rounded-2xl bg-forest text-ivory font-bold text-sm disabled:opacity-45"
                  >
                    {complete ? 'Draft reflection' : 'Finish early & draft'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNote(original);
                      setStep('review');
                    }}
                    className="h-11 px-4 rounded-2xl bg-mist text-forest font-bold text-sm"
                  >
                    Use my words
                  </button>
                </div>
              )}
            </div>
          )}

          {step === 'discuss' && !guided && (
            <button
              type="button"
              disabled={!thought.trim() || original.length > 12000 || !!busy}
              onClick={() => {
                setNote(thought.trim());
                setStep('review');
              }}
              className="w-full h-14 rounded-2xl bg-forest text-ivory font-bold disabled:opacity-45"
            >
              Review my entry
            </button>
          )}

          {step === 'review' && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('discuss')}
                className="h-14 px-5 rounded-2xl bg-mist text-ink font-bold"
              >
                Back
              </button>
              <button
                type="button"
                disabled={
                  !!busy ||
                  !note.trim() ||
                  note.length > 800 ||
                  (book.organization === 'chapter' && !chapter.trim())
                }
                onClick={() => void saveEntry()}
                className="flex-1 h-14 rounded-2xl bg-forest text-ivory font-bold flex items-center justify-center gap-2 disabled:opacity-45"
              >
                <Check className="h-5 w-5" /> Save to journal
              </button>
            </div>
          )}
        </div>
      </div>

      {cropping && (
        <ImageCropModal
          file={cropping.blob}
          title="Crop page for extraction"
          onCancel={() => setCropping(null)}
          onApply={(blob, dataUrl) => {
            setPages((prev) =>
              prev.map((item) =>
                item.id === cropping.id
                  ? { ...item, blob, previewUrl: dataUrl, cropped: true }
                  : item,
              ),
            );
            setCropping(null);
          }}
        />
      )}
    </dialog>
  );
}
