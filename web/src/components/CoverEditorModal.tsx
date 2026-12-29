import { PageGuide } from './PageGuide';
import { useAppLanguage } from '../i18n';
import { useRef, useState } from 'react';
import { Check, ImagePlus, Trash2, X } from 'lucide-react';
import {
  coverColorIds,
  coverPalettes,
  coverPatternIds,
  coverPatternLabels,
  resolveCover,
  type BookCoverData,
  type CoverColor,
  type CoverPattern,
} from '../lib/covers';
import { BookCover } from './BookCover';
import { ImageCropModal } from './ImageCropModal';

export function CoverEditorModal({
  initialOrganization = 'date',
  initialTitle,
  initialAuthor = '',
  initialCover,
  editDetails = false,
  saving = false,
  onClose,
  onSave,
}: {
  initialOrganization?: 'date' | 'chapter';
  initialTitle: string;
  initialAuthor?: string;
  initialCover?: BookCoverData;
  editDetails?: boolean;
  saving?: boolean;
  onClose: () => void;
  onSave: (data: {
    title: string;
    author?: string;
    cover: BookCoverData;
    organization: 'date' | 'chapter';
  }) => void;
}) {
  const { t } = useAppLanguage();
  const labels: Record<string, string> = {
    Sage: t('Sage', 'हल्का हरा', 'फिकट हिरवा'),
    Forest: t('Forest', 'गहरा हरा', 'गडद हिरवा'),
    Clay: t('Clay', 'मिट्टी', 'माती'),
    Ochre: t('Ochre', 'गेरू', 'गेरू'),
    Slate: t('Slate', 'स्लेटी', 'करडा'),
    Plum: t('Plum', 'बैंगनी', 'जांभळा'),
    Olive: t('Olive', 'जैतूनी', 'ऑलिव्ह'),
    Ink: t('Ink', 'स्याही', 'शाई'),
    Arc: t('Arc', 'चाप', 'कमान'),
    Band: t('Band', 'पट्टी', 'पट्टी'),
    Frame: t('Frame', 'फ्रेम', 'चौकट'),
    Crest: t('Crest', 'चिह्न', 'चिन्ह'),
    Horizon: t('Horizon', 'क्षितिज', 'क्षितिज'),
    Cloth: t('Cloth', 'कपड़ा', 'कापड'),
  };
  const start = resolveCover(initialCover);
  const [organization, setOrganization] = useState(initialOrganization);
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState(initialAuthor);
  const [color, setColor] = useState<CoverColor>(start.color);
  const [pattern, setPattern] = useState<CoverPattern>(start.pattern);
  const [image, setImage] = useState<string | undefined>(start.image);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div className="animate-rise w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[28px] bg-paper p-6 flex flex-col gap-5 [&>*]:shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <PageGuide page="cover" />
            <h2 className="text-xl font-bold text-ink">
              {editDetails
                ? t('Edit journal', 'डायरी बदलें', 'दैनंदिनी बदला')
                : t('Choose book cover', 'कवर चुनें', 'मुखपृष्ठ निवडा')}
            </h2>
            <p className="text-sm text-muted">
              {t(
                'Pick a palette, style, or upload the real cover.',
                'रंग और शैली चुनें या असली कवर अपलोड करें।',
                'रंग आणि शैली निवडा किंवा मूळ मुखपृष्ठ अपलोड करा.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-10 w-10 rounded-full bg-mist flex items-center justify-center text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-5 rounded-[22px] bg-ivory p-4">
          <BookCover
            title={title || initialTitle}
            author={author || initialAuthor}
            cover={{ color, pattern, image }}
            width={100}
          />
          <div className="flex-1 flex flex-col gap-2">
            <span className="font-bold text-ink">
              {t('Custom cover photo', 'अपनी फ़ोटो', 'तुमचा फोटो')}
            </span>
            <p className="text-xs text-muted">
              {t(
                'Upload a cover image and crop it to fit.',
                'कवर अपलोड करें और सही आकार में काटें।',
                'मुखपृष्ठ अपलोड करा आणि योग्य आकारात कापा.',
              )}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setCropFile(f);
                e.target.value = '';
              }}
            />
            <div className="flex flex-wrap gap-2 mt-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-mist px-3 py-2 text-xs font-bold text-forest hover:bg-sage/60"
              >
                <ImagePlus className="h-4 w-4" />{' '}
                {t('Upload photo', 'फ़ोटो अपलोड करें', 'फोटो अपलोड करा')}
              </button>
              {image && (
                <button
                  type="button"
                  onClick={() => setImage(undefined)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-3 py-2 text-xs font-bold text-clay-deep"
                >
                  <Trash2 className="h-3.5 w-3.5" /> {t('Remove', 'हटाएँ', 'काढा')}
                </button>
              )}
            </div>
          </div>
        </div>

        {editDetails && (
          <div className="grid gap-3">
            <input
              maxLength={300}
              aria-label={t('Book title', 'किताब का नाम', 'पुस्तकाचे नाव')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('Book title', 'किताब का नाम', 'पुस्तकाचे नाव')}
              className="h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
            />
            <input
              maxLength={200}
              aria-label={t('Author', 'लेखक', 'लेखक')}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder={t('Author (optional)', 'लेखक (वैकल्पिक)', 'लेखक (ऐच्छिक)')}
              className="h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
            />
            <fieldset>
              <legend className="text-sm font-bold mb-2">
                {t('Group reflections by', 'विचारों को समूह में रखें', 'विचारांचे गट करा')}
              </legend>
              <div className="flex rounded-2xl bg-mist p-1">
                {(['date', 'chapter'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={organization === value}
                    className="flex-1 rounded-xl min-h-11 text-sm font-bold aria-pressed:bg-ivory aria-pressed:shadow-sm"
                    onClick={() => setOrganization(value)}
                  >
                    {value === 'date'
                      ? t('Date', 'तारीख', 'तारीख')
                      : t('Chapter', 'अध्याय', 'प्रकरण')}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        <div className="space-y-2">
          <span className="text-sm font-bold text-ink">
            {t('Cover color', 'कवर का रंग', 'मुखपृष्ठाचा रंग')}
          </span>
          <div className="grid grid-cols-4 gap-2">
            {coverColorIds.map((id) => {
              const p = coverPalettes[id];
              const active = color === id && !image;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setImage(undefined);
                    setColor(id);
                  }}
                  style={{ backgroundColor: p.bg, color: p.ink }}
                  className={`relative rounded-2xl py-3 flex flex-col items-center gap-1 text-xs font-bold transition ${
                    active ? 'ring-2 ring-forest scale-[1.03]' : ''
                  }`}
                >
                  <span style={{ backgroundColor: p.accent }} className="h-4 w-4 rounded-full" />
                  {labels[p.label] ?? p.label}
                  {active && (
                    <span
                      style={{ backgroundColor: p.ink, color: p.bg }}
                      className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full flex items-center justify-center"
                    >
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-bold text-ink">
            {t('Cover style', 'कवर की शैली', 'मुखपृष्ठाची शैली')}
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {coverPatternIds.map((id) => {
              const active = pattern === id && !image;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setImage(undefined);
                    setPattern(id);
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl p-2 text-[11px] font-bold transition ${
                    active ? 'bg-mist ring-2 ring-forest text-forest' : 'bg-ivory text-muted'
                  }`}
                >
                  <BookCover title="" cover={{ color, pattern: id }} width={36} compact />
                  {labels[coverPatternLabels[id]] ?? coverPatternLabels[id]}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={saving || (editDetails && !title.trim())}
          onClick={() =>
            onSave({
              organization,
              title: (editDetails ? title : initialTitle).trim(),
              author: (editDetails ? author : initialAuthor).trim() || undefined,
              cover: { color, pattern, ...(image ? { image } : {}) },
            })
          }
          className="h-14 rounded-2xl bg-forest text-ivory font-bold text-base flex items-center justify-center gap-2 hover:bg-forest-soft disabled:opacity-50"
        >
          <Check className="h-5 w-5" />
          {saving
            ? t('Saving…', 'सहेज रहे हैं…', 'जतन होत आहे…')
            : editDetails
              ? t('Save changes', 'बदलाव सहेजें', 'बदल जतन करा')
              : t('Apply cover', 'कवर लगाएँ', 'मुखपृष्ठ लावा')}
        </button>
      </div>

      {cropFile && (
        <ImageCropModal
          file={cropFile}
          title={t('Frame book cover', 'कवर की सीमा चुनें', 'मुखपृष्ठाची चौकट निवडा')}
          aspectRatio={1 / 1.42}
          maxDimension={260}
          compress={0.7}
          onCancel={() => setCropFile(null)}
          onApply={(_, dataUrl) => {
            setImage(dataUrl);
            setCropFile(null);
          }}
        />
      )}
    </div>
  );
}
