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
  initialTitle,
  initialAuthor = '',
  initialCover,
  editDetails = false,
  saving = false,
  onClose,
  onSave,
}: {
  initialTitle: string;
  initialAuthor?: string;
  initialCover?: BookCoverData;
  editDetails?: boolean;
  saving?: boolean;
  onClose: () => void;
  onSave: (data: { title: string; author?: string; cover: BookCoverData }) => void;
}) {
  const start = resolveCover(initialCover);
  const [title, setTitle] = useState(initialTitle);
  const [author, setAuthor] = useState(initialAuthor);
  const [color, setColor] = useState<CoverColor>(start.color);
  const [pattern, setPattern] = useState<CoverPattern>(start.pattern);
  const [image, setImage] = useState<string | undefined>(start.image);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4">
      <div className="animate-rise w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[28px] bg-paper p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-ink">{editDetails ? 'Edit book & cover' : 'Choose book cover'}</h2>
            <p className="text-sm text-muted">Pick a palette, style, or upload the real cover.</p>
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
          <BookCover title={title || initialTitle} author={author || initialAuthor} cover={{ color, pattern, image }} width={100} />
          <div className="flex-1 flex flex-col gap-2">
            <span className="font-bold text-ink">Custom cover photo</span>
            <p className="text-xs text-muted">Upload a cover image and crop it to fit.</p>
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
                <ImagePlus className="h-4 w-4" /> Upload photo
              </button>
              {image && (
                <button
                  type="button"
                  onClick={() => setImage(undefined)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6E2DD] px-3 py-2 text-xs font-bold text-clay-deep"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
          </div>
        </div>

        {editDetails && (
          <div className="grid gap-3">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book title"
              className="h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
            />
            <input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author (optional)"
              className="h-12 rounded-2xl bg-ivory px-4 text-ink outline-none focus:ring-2 focus:ring-sage"
            />
          </div>
        )}

        <div className="space-y-2">
          <span className="text-sm font-bold text-ink">Cover color</span>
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
                  {p.label}
                  {active && (
                    <span style={{ backgroundColor: p.ink, color: p.bg }} className="absolute top-1.5 right-1.5 h-4 w-4 rounded-full flex items-center justify-center">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-sm font-bold text-ink">Cover style</span>
          <div className="grid grid-cols-6 gap-2">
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
                  {coverPatternLabels[id]}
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
              title: (editDetails ? title : initialTitle).trim(),
              author: (editDetails ? author : initialAuthor).trim() || undefined,
              cover: { color, pattern, ...(image ? { image } : {}) },
            })
          }
          className="h-14 rounded-2xl bg-forest text-ivory font-bold text-base flex items-center justify-center gap-2 hover:bg-forest-soft disabled:opacity-50"
        >
          <Check className="h-5 w-5" />
          {saving ? 'Saving…' : editDetails ? 'Save changes' : 'Apply cover'}
        </button>
      </div>

      {cropFile && (
        <ImageCropModal
          file={cropFile}
          title="Frame book cover"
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
