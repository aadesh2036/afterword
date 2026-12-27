import { PageGuide } from './PageGuide';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Images, ClipboardPaste, ScanText, Volume2, LoaderCircle } from 'lucide-react';
import { request } from '../lib/api';
import { languages, hasVoice, type Language } from '../lib/languages';
import { useAppLanguage } from '../i18n';
import { ImageCropModal } from './ImageCropModal';
import { LanguageSelect } from './LanguageSelect';

type Props = {
  token: string;
  language: Language;
  close: () => void;
  start: (passage: string, lang: Language) => void;
  back: RefObject<(() => void) | null>;
};

export function PassageScanner({ token, language, close, start, back }: Props) {
  const { t } = useAppLanguage();
  const [stage, show] = useState<'camera' | 'crop' | 'reading' | 'retry' | 'paste' | 'language'>(
    'camera',
  );
  const camera = useRef<HTMLVideoElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState<Blob[]>([]);
  const [pages, setPages] = useState<Blob[]>([]);
  const [text, setText] = useState('');
  const [source, setSource] = useState(language);
  const [query, setQuery] = useState('');
  const codes = [language, ...(Object.keys(languages) as Language[]).filter((l) => l !== language)];
  const cameraError = t(
    'Camera unavailable. Choose a photo or paste text.',
    'कैमरा उपलब्ध नहीं है। फ़ोटो चुनें या टेक्स्ट पेस्ट करें।',
    'कॅमेरा उपलब्ध नाही. फोटो निवडा किंवा मजकूर पेस्ट करा.',
  );
  useEffect(() => {
    if (stage !== 'camera') return;
    let active = true;
    let stream: MediaStream | undefined;
    async function init() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          },
        });
        if (!active || !camera.current) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        camera.current.srcObject = media;
        await camera.current.play();
      } catch {
        if (active) setError(cameraError);
      }
    }
    void init();
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [stage, cameraError]);
  function goBack() {
    if (stage === 'camera' || stage === 'reading') return close();
    setError('');
    setReady(false);
    setQuery('');
    show(stage === 'language' && !pages.length ? 'paste' : 'camera');
  }
  useEffect(() => {
    back.current = goBack;
    return () => {
      back.current = null;
    };
  });
  function select(files: Blob[]) {
    if (!files.length) return;
    if (files.length > 5) {
      setError(t('Choose up to five pages.', 'पाँच पन्ने तक चुनें।', 'पाच पाने निवडा.'));
      return;
    }
    setPhotos(files);
    setPages([]);
    show('crop');
  }
  function capture() {
    const el = camera.current;
    if (!el?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    canvas.getContext('2d')?.drawImage(el, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (camera.current === el) {
          if (blob) select([blob]);
          else setError(cameraError);
        }
      },
      'image/jpeg',
      0.94,
    );
  }
  async function extract(images: Blob[]) {
    show('reading');
    setError('');
    try {
      const data = new FormData();
      data.append('language', source);
      images.forEach((image, i) => data.append('file', image, 'page-' + i + '.jpg'));
      const result = await request<{ text: string }>('/reading/parse', token, data);
      if (!result.text.trim()) throw Error('No text found.');
      setText(result.text);
      show(result.text.length > 20000 ? 'paste' : 'language');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
      show('retry');
    }
  }
  const primary = 'w-full min-h-14 rounded-2xl bg-forest text-ivory font-bold disabled:opacity-45';
  return (
    <>
      {stage !== 'camera' && stage !== 'reading' && stage !== 'crop' && <PageGuide page={stage} />}
      {stage === 'camera' ? (
        <div className="flex flex-col h-full bg-ink text-paper rounded-3xl overflow-hidden">
          <div className="relative flex-1 min-h-0">
            <div className="absolute top-3 right-3 z-10">
              <PageGuide page="camera" />
            </div>
            <video
              ref={camera}
              playsInline
              muted
              autoPlay
              className="absolute inset-0 w-full h-full object-contain"
              onCanPlay={() => setReady(true)}
            />
            <div role="status" className="absolute inset-x-3 bottom-5 text-center">
              <span className="inline-block bg-ink/85 px-4 py-2 rounded-xl">
                {error ||
                  (ready
                    ? t('Fit the lines inside the frame', 'पंक्तियों को फ्रेम में रखें', 'ओळी चौकटीत ठेवा')
                    : t('Opening camera…', 'कैमरा खुल रहा है…', 'कॅमेरा उघडत आहे…'))}
              </span>
            </div>
          </div>
          <input
            type="file"
            accept="image/*"
            multiple
            ref={gallery}
            hidden
            onChange={(event) => {
              select(Array.from(event.target.files ?? []));
              event.target.value = '';
            }}
          />
          <div className="flex items-center justify-evenly gap-2 py-5">
            <button
              className="flex flex-col items-center w-20 gap-2 text-sm"
              onClick={() => gallery.current?.click()}
            >
              <Images />
              {t('Gallery', 'गैलरी', 'गॅलरी')}
            </button>
            <button
              className="rounded-full bg-paper text-forest p-5 ring-4 ring-sage disabled:opacity-45"
              disabled={!ready}
              onClick={capture}
              aria-label={t('Take photo', 'फ़ोटो लें', 'फोटो घ्या')}
            >
              <ScanText size={30} />
            </button>
            <button
              className="flex flex-col items-center w-20 gap-2 text-sm"
              onClick={() => {
                setPages([]);
                setText('');
                show('paste');
              }}
            >
              <ClipboardPaste />
              {t('Paste', 'पेस्ट करें', 'पेस्ट करा')}
            </button>
          </div>
        </div>
      ) : stage === 'crop' ? (
        <ImageCropModal
          key={pages.length}
          file={photos[pages.length]}
          title={
            t('Quick crop', 'क्रॉप करें', 'क्रॉप करा') +
            (photos.length > 1 ? ' · ' + (pages.length + 1) + ' / ' + photos.length : '')
          }
          onCancel={goBack}
          onApply={(blob) => {
            const next = [...pages, blob];
            setPages(next);
            if (next.length === photos.length) void extract(next);
          }}
        />
      ) : stage === 'reading' ? (
        <div role="status" className="flex items-center justify-center h-full gap-4">
          <LoaderCircle className="animate-spin" />
          <h3 className="text-2xl">
            {t('Reading your passage…', 'अंश पढ़ रहे हैं…', 'उतारा वाचत आहोत…')}
          </h3>
        </div>
      ) : stage === 'retry' ? (
        <div className="space-y-4">
          <h3 className="text-2xl">
            {t('Couldn’t read this page', 'पन्ना पढ़ नहीं पाए', 'पान वाचता आले नाही')}
          </h3>
          <p role="alert">{error}</p>
          <LanguageSelect label="Page language" value={source} onChange={setSource} />
          <button className={primary} onClick={() => void extract(pages)}>
            {t('Try again', 'फिर कोशिश करें', 'पुन्हा प्रयत्न करा')}
          </button>
          <button className="w-full font-bold min-h-12" onClick={goBack}>
            {t('Scan again', 'दोबारा स्कैन करें', 'पुन्हा स्कॅन करा')}
          </button>
        </div>
      ) : stage === 'paste' ? (
        <div className="space-y-4">
          <h3 className="text-2xl">{t('Paste a passage', 'अंश पेस्ट करें', 'उतारा पेस्ट करा')}</h3>
          <textarea
            id="passage"
            autoFocus
            rows={9}
            className="w-full rounded-2xl bg-ivory p-4 text-ink"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('Paste or type here', 'यहाँ लिखें या पेस्ट करें', 'इथे लिहा किंवा पेस्ट करा')}
          />
          {text.length > 20000 && <p>20,000 characters maximum</p>}
          <button
            className={primary}
            disabled={!text.trim() || text.length > 20000}
            onClick={() => show('language')}
          >
            {t('Continue', 'आगे बढ़ें', 'पुढे जा')}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <h3 className="text-2xl md:text-3xl">
            {t(
              'Which language helps you understand this passage?',
              'आप किस भाषा में समझना चाहेंगे?',
              'तुम्हाला कोणत्या भाषेत समजून घ्यायचे आहे?',
            )}
          </h3>
          <input
            className="w-full p-4 rounded-2xl bg-ivory"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search languages', 'भाषा खोजें', 'भाषा शोधा')}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {codes
              .filter((l) =>
                languages[l]
                  .slice(0, 2)
                  .join(' ')
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              )
              .map((l) => (
                <button
                  key={l}
                  onClick={() => start(text.trim(), l)}
                  className={
                    'rounded-2xl p-4 text-left hover:bg-sage/50 ' +
                    (l === language ? 'bg-mist' : 'bg-ivory')
                  }
                >
                  <strong lang={l} className="text-xl">
                    {languages[l][1]}
                  </strong>
                  <span className="flex gap-1 items-center justify-between text-sm text-muted mt-1">
                    {languages[l][0]}
                    {hasVoice(l) && <Volume2 size={16} />}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
