import { Dictate } from './Dictate';
import { PageGuide } from './PageGuide';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  Send,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { request, streamDiscussion, type Book, type Entry, type Turn } from '../lib/api';
import { hasVoice, type Language } from '../lib/languages';
import { PassageScanner } from './PassageScanner';
import { VoiceHold } from './VoiceHold';
import { playbackNotice } from '../lib/playback';
import { useAppLanguage } from '../i18n';
import { LanguageSelect } from './LanguageSelect';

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
  const { t } = useAppLanguage();
  const [lang, setLang] = useState<Language>(language);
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
  const [holding, setHolding] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  const recoveryClips = useRef(new Map<Language, string>());
  useEffect(() => {
    if (guided && step === 'discuss' && hasVoice(lang)) {
      void playbackNotice(lang)
        .load()
        .then((src) => recoveryClips.current.set(lang, src))
        .catch(() => {
          /* Keep the text notice available. */
        });
    }
  }, [guided, step, lang]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);

  const steps = [t('Reflect', 'मन की बात', 'मनातलं लिहा'), t('Review', 'समीक्षा', 'तपासा')];
  const activeStep = step === 'review' ? 1 : 0;
  const scanBack = useRef<(() => void) | null>(null);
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
    if (step === 'pages') return scanBack.current?.();
    if (busy || holding) return;
    setError('');
    audioRef.current?.pause();
    setPlaying(false);
    if (step === 'review') return setStep('discuss');
    if (
      thought.trim() &&
      !window.confirm(t('Discard this unsaved entry?', 'यह प्रविष्टि हटाएँ?', 'ही नोंद काढायची?'))
    )
      return;
    onClose();
  }

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  async function sendTurn(e?: React.FormEvent, transcript?: string) {
    e?.preventDefault();
    const msg = [thought, transcript].filter(Boolean).join(' ').trim();
    if (!msg || busy) return;
    setError('');
    if (original.length + (transcript?.length ?? 0) > 12000) {
      setThought(msg);
      return;
    }
    setExpanded(false);
    setPending(msg);
    setThought('');
    setReply('');
    setBusy(t('Replying…', 'जवाब दे रहे हैं…', 'उत्तर देत आहोत…'));
    try {
      const { assistant, last } = await streamDiscussion(
        token,
        {
          language: lang,
          passage,
          interpretation: msg,
          voice: !!transcript,
          history: turns.slice(-8).map(({ reader, assistant }) => ({ reader, assistant })),
        },
        (partial) => setReply(partial),
      );
      setTurns((prev) => [...prev, { reader: msg, assistant, language: lang }]);
      setComplete(last);
      if (transcript && !muted && volume > 0) await speakText(assistant, lang);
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
    setBusy(t('Preparing audio…', 'आवाज़ तैयार हो रही है…', 'आवाज तयार होत आहे…'));
    const prompt = playbackNotice(speakLang);
    if (!recoveryClips.current.has(speakLang)) {
      void prompt
        .load()
        .then((src) => recoveryClips.current.set(speakLang, src))
        .catch(() => {});
    }
    let failed = false;
    function recover() {
      if (failed) return;
      failed = true;
      setPlaying(false);
      setComplete(false);
      const audio = recoveryClips.current.get(speakLang);
      setError(prompt.message);
      if (audio && !muted && volume > 0) {
        const notice = new Audio(audio);
        audioRef.current = notice;
        notice.volume = volume;
        void notice.play().catch(() => {
          /* Caption remains visible. */
        });
      }
    }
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
      el.onerror = () => {
        if (audioRef.current === el) recover();
      };
      audioRef.current = el;
      setPlaying(true);
      await el.play();
    } catch {
      recover();
    } finally {
      setBusy('');
    }
  }

  async function saveEntry() {
    if (!note.trim() || note.length > 12000) return;
    setError('');
    setBusy(t('Saving to journal…', 'डायरी में सहेज रहे हैं…', 'डायरीत जतन करत आहोत…'));
    try {
      const entry = await request<Entry>(`/books/${book._id}/items`, token, {
        kind: 'reflection',
        clientId,
        original,
        language: lang,
        chapter: book.organization === 'chapter' ? chapter.trim() : undefined,
        approved: { language: lang, note },
      });
      onSaved(entry, language);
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
              {step === 'review'
                ? t('Make it yours', 'अपने शब्दों में', 'तुमच्या शब्दांत')
                : guided
                  ? t('Understand', 'समझें', 'समजून घ्या')
                  : t('Reflect', 'मन की बात', 'मनातलं लिहा')}
            </h2>
            <p className="text-xs text-muted truncate">{book.title}</p>
          </div>
          {!holding && step !== 'pages' && (
            <PageGuide
              page={
                guided
                  ? mixerOpen
                    ? 'webmixer'
                    : 'webchat'
                  : step === 'review'
                    ? 'review'
                    : 'reflect'
              }
            />
          )}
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

        {!guided && (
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
        )}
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
            <PassageScanner
              token={token}
              language={language}
              back={scanBack}
              close={onClose}
              start={(text, choice) => {
                setPassage(text);
                setLang(choice);
                setStep('discuss');
              }}
            />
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
                  <BookOpen size={17} /> {t('Your passage', 'आपका अंश', 'तुमचा उतारा')}
                  <ChevronDown size={18} className={expanded ? 'ml-auto rotate-180' : 'ml-auto'} />
                </span>
                <span className={expanded ? 'prose-text block' : 'prose-text line-clamp-2'}>
                  {passage}
                </span>
              </button>

              <div className="space-y-3">
                <div className="max-w-[88%] rounded-[20px] rounded-tl-[5px] bg-ivory p-4">
                  <p className="text-xs text-muted mb-1">
                    {t('Pip · Reading companion', 'पिप · पठन साथी', 'पिप · वाचन सोबती')}
                  </p>
                  <p className="text-ink">
                    {lang === 'hi'
                      ? 'मैं क्या समझाऊँ?'
                      : lang === 'mr'
                        ? 'मी काय समजावून सांगू?'
                        : 'What would you like me to explain?'}
                  </p>
                </div>

                {turns.map((turn, idx) => (
                  <div key={idx} className="space-y-3">
                    <div className="ml-auto max-w-[86%] rounded-[20px] rounded-tr-[5px] bg-forest p-4 text-ivory">
                      <p className="text-xs text-mist mb-1">{t('You', 'आप', 'तुम्ही')}</p>
                      <p>{turn.reader}</p>
                    </div>
                    <div className="max-w-[88%] rounded-[20px] rounded-tl-[5px] bg-ivory p-4">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs text-muted">
                          {t('Pip · Reading companion', 'पिप · पठन साथी', 'पिप · वाचन सोबती')}
                        </span>
                        {hasVoice(turn.language) && (
                          <button
                            type="button"
                            disabled={holding || !!busy}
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
                      <p className="text-xs text-mist mb-1">{t('You', 'आप', 'तुम्ही')}</p>
                      <p>{pending}</p>
                    </div>
                    <div className="max-w-[88%] rounded-[20px] rounded-tl-[5px] bg-ivory p-4">
                      <p className="text-xs text-muted mb-1">
                        {t('Pip · Reading companion', 'पिप · पठन साथी', 'पिप · वाचन सोबती')}
                      </p>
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
              <Dictate
                token={token}
                draft={thought}
                write={setThought}
                detect={setLang}
                lock={setHolding}
              />
              <div className="py-1">
                <h3 className="text-xl font-bold text-ink">
                  {t('What stayed with you?', 'आपको क्या याद रह गया?', 'तुमच्या मनात काय राहिलं?')}
                </h3>
              </div>
              <textarea
                readOnly={holding}
                aria-label="My thoughts"
                value={thought}
                onChange={(e) => setThought(e.target.value)}
                rows={7}
                placeholder={t(
                  'Write freely in your own words…',
                  'अपने शब्दों में लिखें…',
                  'तुमच्या शब्दांत लिहा…',
                )}
                className="w-full rounded-2xl bg-ivory p-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
            </div>
          )}

          {step === 'review' && (
            <div className="space-y-4">
              <LanguageSelect
                value={lang}
                onChange={setLang}
                label={t('Reflection language', 'विचार की भाषा', 'विचाराची भाषा')}
              />
              <div>
                <h3 className="text-2xl">
                  {t('Keep what matters', 'ज़रूरी बातें सहेजें', 'महत्त्वाचे ते जतन करा')}
                </h3>
                <p className="mt-1 text-muted text-sm">
                  {t(
                    'Edit your reflection before saving. Your original words will stay with it.',
                    'सहेजने से पहले बदलाव करें। मूल शब्द साथ रहेंगे।',
                    'जतन करण्याआधी नोंद तपासा. मूळ शब्दही जतन होतील.',
                  )}
                </p>
              </div>
              {book.organization === 'chapter' && (
                <div className="space-y-1.5">
                  <label className="text-sm font-bold text-ink">
                    {t('Chapter', 'अध्याय', 'प्रकरण')}
                  </label>
                  <input
                    value={chapter}
                    onChange={(e) => setChapter(e.target.value)}
                    placeholder={t(
                      'Chapter name or number',
                      'अध्याय का नाम या क्रमांक',
                      'प्रकरणाचे नाव किंवा क्रमांक',
                    )}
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
                aria-label={t('My reflection', 'मेरा चिंतन', 'माझे चिंतन')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={6}
                className="w-full rounded-2xl bg-ivory p-4 text-ink outline-none focus:ring-2 focus:ring-sage"
              />
              <div className="space-y-1">
                <div className="h-1.5 rounded-full bg-cream overflow-hidden">
                  <div
                    className={`h-full transition-all ${note.length > 12000 ? 'bg-clay' : note.length > 10200 ? 'bg-ochre' : 'bg-forest'}`}
                    style={{ width: `${Math.min(100, (note.length / 12000) * 100)}%` }}
                  />
                </div>
                <p
                  className={`text-right text-xs ${note.length > 12000 ? 'text-clay-deep font-bold' : 'text-muted'}`}
                >
                  {note.length > 12000 && 'Shorten your reflection to save it. '}
                  {note.length} / 12,000
                </p>
              </div>
              <div className="rounded-2xl bg-cream p-4 space-y-1">
                <span className="text-xs font-bold text-forest">
                  {t('MY ORIGINAL WORDS', 'मेरे मूल शब्द', 'माझे मूळ शब्द')}
                </span>
                <p className="prose-text">{original}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer composer / actions */}
        {step !== 'pages' && (
          <div className="px-5 py-4 bg-paper border-t border-cream">
            {step === 'discuss' && original.length > 12000 && (
              <p role="alert" className="text-clay mb-2">
                Shorten your thoughts to 12,000 characters.
              </p>
            )}
            {step === 'discuss' && guided && (
              <div className="space-y-2.5">
                {complete && (
                  <button
                    type="button"
                    onClick={() => setComplete(false)}
                    className="w-full font-bold min-h-11 hover:underline"
                  >
                    {t('Keep discussing', 'चर्चा जारी रखें', 'चर्चा चालू ठेवा')}
                  </button>
                )}
                {!complete && (
                  <form onSubmit={sendTurn} className="flex flex-wrap gap-2">
                    {!turns.length && !holding && !thought && !busy && (
                      <p className="w-full text-sm text-muted">
                        {t(
                          'Hold the mic to speak, or type a message.',
                          'माइक दबाकर बोलें या लिखें।',
                          'माइक दाबून बोला किंवा लिहा.',
                        )}
                      </p>
                    )}
                    <input
                      readOnly={!!pending || holding}
                      value={thought}
                      onChange={(e) => setThought(e.target.value)}
                      placeholder={t(
                        'Ask about this passage…',
                        'अपना सवाल लिखें…',
                        'तुमचा प्रश्न लिहा…',
                      )}
                      className="min-w-0 flex-1 h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
                    />
                    <VoiceHold
                      token={token}
                      language={lang}
                      disabled={!!busy}
                      onActive={(active) => {
                        setHolding(active);
                        if (active) {
                          audioRef.current?.pause();
                          audioRef.current = null;
                          setPlaying(false);
                        }
                      }}
                      onText={(text) => void sendTurn(undefined, text)}
                    />
                    <button
                      type="submit"
                      disabled={holding || !thought.trim() || original.length > 12000 || !!busy}
                      className="h-12 w-12 rounded-2xl bg-forest text-ivory flex items-center justify-center disabled:opacity-45"
                      aria-label="Send message"
                    >
                      <Send className="h-5 w-5" />
                    </button>
                  </form>
                )}
                {complete && (
                  <button
                    className="min-h-12 rounded-2xl bg-forest text-ivory font-bold w-full"
                    onClick={onClose}
                  >
                    {t('Done', 'हो गया', 'झाले')}
                  </button>
                )}
              </div>
            )}

            {step === 'discuss' && !guided && (
              <button
                type="button"
                disabled={holding || !thought.trim() || original.length > 12000 || !!busy}
                onClick={() => {
                  setNote(thought.trim());
                  setStep('review');
                }}
                className="w-full h-14 rounded-2xl bg-forest text-ivory font-bold disabled:opacity-45"
              >
                {t('Review my entry', 'मेरी प्रविष्टि देखें', 'माझी नोंद तपासा')}
              </button>
            )}

            {step === 'review' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('discuss')}
                  className="h-14 px-5 rounded-2xl bg-mist text-ink font-bold"
                >
                  {t('Back', 'वापस', 'मागे')}
                </button>
                <button
                  type="button"
                  disabled={
                    !!busy ||
                    !note.trim() ||
                    note.length > 12000 ||
                    (book.organization === 'chapter' && !chapter.trim())
                  }
                  onClick={() => void saveEntry()}
                  className="flex-1 h-14 rounded-2xl bg-forest text-ivory font-bold flex items-center justify-center gap-2 disabled:opacity-45"
                >
                  <Check className="h-5 w-5" />{' '}
                  {t('Save to journal', 'डायरी में सहेजें', 'डायरीत जतन करा')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
