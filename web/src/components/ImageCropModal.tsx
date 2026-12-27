import {PageGuide} from './PageGuide';
import { useEffect, useRef, useState } from 'react';
import { useAppLanguage } from '../i18n';
import { Check, RotateCw, X } from 'lucide-react';

export function ImageCropModal({
  file,
  title = 'Crop & rotate page',
  aspectRatio,
  maxDimension = 1800,
  compress = 0.85,
  onCancel,
  onApply,
}: {
  file: Blob | string;
  title?: string;
  aspectRatio?: number;
  maxDimension?: number;
  compress?: number;
  onCancel: () => void;
  onApply: (blob: Blob, dataUrl: string) => void;
}) {
  const { t } = useAppLanguage();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [srcUrl, setSrcUrl] = useState('');
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState(0);
  // Normalized crop rectangle in 0..1 coordinates
  const [crop, setCrop] = useState({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: 'move' | 'tl' | 'tr' | 'bl' | 'br';
    sx: number;
    sy: number;
    start: typeof crop;
  } | null>(null);

  useEffect(() => {
    if (typeof file === 'string') {
      setSrcUrl(file);
      return;
    }
    const url = URL.createObjectURL(file);
    setSrcUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!srcUrl) return;
    const im = new Image();
    im.onload = () => {
      setImgEl(im);
      if (aspectRatio) {
        const natRatio = im.width / im.height;
        let w = 0.88;
        let h = (w * natRatio) / aspectRatio;
        if (h > 0.88) {
          h = 0.88;
          w = (h * aspectRatio) / natRatio;
        }
        setCrop({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
      }
    };
    im.onerror = () => setFailed(true);
    im.src = srcUrl;
  }, [srcUrl, aspectRatio]);

  function startDrag(e: React.PointerEvent, mode: 'move' | 'tl' | 'tr' | 'bl' | 'br') {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { mode, sx: e.clientX, sy: e.clientY, start: { ...crop } };
  }

  function onMove(e: React.PointerEvent) {
    const d = dragRef.current;
    const box = stageRef.current?.getBoundingClientRect();
    if (!d || !box || !box.width || !box.height) return;
    const dx = (e.clientX - d.sx) / box.width;
    const dy = (e.clientY - d.sy) / box.height;
    const min = 0.14;
    let { x, y, w, h } = d.start;

    if (d.mode === 'move') {
      x = Math.max(0, Math.min(1 - w, x + dx));
      y = Math.max(0, Math.min(1 - h, y + dy));
    } else {
      let l = x;
      let r = x + w;
      let t = y;
      let b = y + h;
      if (d.mode === 'tl' || d.mode === 'bl') l = Math.max(0, Math.min(r - min, l + dx));
      if (d.mode === 'tr' || d.mode === 'br') r = Math.min(1, Math.max(l + min, r + dx));
      if (d.mode === 'tl' || d.mode === 'tr') t = Math.max(0, Math.min(b - min, t + dy));
      if (d.mode === 'bl' || d.mode === 'br') b = Math.min(1, Math.max(t + min, b + dy));
      x = l;
      y = t;
      w = r - l;
      h = b - t;
    }
    setCrop({ x, y, w, h });
  }

  function endDrag() {
    dragRef.current = null;
  }

  function apply(full = false) {
    if (!imgEl || saving) return;
    setSaving(true);
    const bounds = full ? { x: 0, y: 0, w: 1, h: 1 } : crop;

    // First apply rotation onto a temporary canvas
    const swap = rotation % 180 !== 0;
    const rw = swap ? imgEl.naturalHeight : imgEl.naturalWidth;
    const rh = swap ? imgEl.naturalWidth : imgEl.naturalHeight;
    const sx = Math.round(bounds.x * rw);
    const sy = Math.round(bounds.y * rh);
    const sw = Math.max(1, Math.round(bounds.w * rw));
    const sh = Math.max(1, Math.round(bounds.h * rh));

    const scale = Math.min(1, maxDimension / Math.max(sw, sh));
    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.max(1, Math.round(sw * scale));
    outCanvas.height = Math.max(1, Math.round(sh * scale));
    const ctx = outCanvas.getContext('2d')!;
    ctx.scale(outCanvas.width / sw, outCanvas.height / sh);
    ctx.translate(rw / 2 - sx, rh / 2 - sy);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(imgEl, -imgEl.naturalWidth / 2, -imgEl.naturalHeight / 2);
    const dataUrl = aspectRatio ? outCanvas.toDataURL('image/jpeg', compress) : '';
    outCanvas.toBlob(
      (blob) => {
        if (blob) onApply(blob, dataUrl);
        else {
          setFailed(true);
          setSaving(false);
        }
      },
      'image/jpeg',
      compress,
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-4">
      <div className="w-full max-w-xl rounded-[28px] bg-[#101D18] text-paper overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center gap-3 px-5 py-4">
          <PageGuide page="crop"/>
          <button
            type="button"
            onClick={onCancel}
            className="h-10 w-10 rounded-xl bg-white/10 flex items-center justify-center hover:bg-white/20"
            aria-label="Cancel crop"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <h3 className="font-bold text-lg">{title}</h3>
            <p className="text-xs text-sage">
              {t('Drag the corners to select text', 'कोने खींचकर टेक्स्ट चुनें', 'कोपरे ओढून मजकूर निवडा')}
            </p>
          </div>
          <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-mist">
            {Math.round(crop.w * 100)}%×{Math.round(crop.h * 100)}%
          </span>
        </div>

        {failed && (
          <p role="alert" className="p-4">
            Could not open the page. Choose another image.
          </p>
        )}
        <div className="flex-1 flex items-center justify-center px-5 py-2 overflow-hidden">
          <div
            ref={stageRef}
            onPointerMove={onMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="relative select-none touch-none max-h-[55vh] rounded-xl overflow-hidden bg-black"
          >
            {srcUrl && (
              <img
                src={srcUrl}
                alt="Crop preview"
                draggable={false}
                style={{ transform: `rotate(${rotation}deg)` }}
                className="max-h-[55vh] max-w-full object-contain block"
              />
            )}
            {/* Active crop box */}
            <div
              onPointerDown={(e) => startDrag(e, 'move')}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
                boxShadow: '0 0 0 9999px rgba(7,17,13,0.62)',
              }}
              className="absolute border-2 border-ivory cursor-move"
            >
              {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
                <div
                  key={corner}
                  onPointerDown={(e) => startDrag(e, corner)}
                  className={`absolute h-6 w-6 rounded-full bg-sage cursor-pointer ${
                    corner === 'tl'
                      ? '-left-3 -top-3'
                      : corner === 'tr'
                        ? '-right-3 -top-3'
                        : corner === 'bl'
                          ? '-left-3 -bottom-3'
                          : '-right-3 -bottom-3'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 bg-[#162821] px-5 py-4">
          {aspectRatio && (
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="h-12 flex-1 rounded-xl bg-white/10 font-bold text-sm flex items-center justify-center gap-2 hover:bg-white/20"
            >
              <RotateCw className="h-4 w-4" /> Rotate 90°
            </button>
          )}
          <button
            type="button"
            disabled={!imgEl || saving}
            onClick={() => (aspectRatio ? setCrop({ x: 0, y: 0, w: 1, h: 1 }) : apply(true))}
            className="h-12 flex-1 rounded-xl bg-white/10 font-bold text-sm hover:bg-white/20"
          >
            {aspectRatio ? 'Full' : t('Use full page', 'पूरा पन्ना', 'संपूर्ण पान')}
          </button>
          <button
            type="button"
            disabled={!imgEl || saving}
            onClick={() => apply()}
            className="h-12 flex-[1.5] rounded-xl bg-sage text-ink font-bold text-sm flex items-center justify-center gap-2 hover:bg-mist"
          >
            <Check className="h-4 w-4" /> {t('Use crop', 'चुना अंश लें', 'निवडलेला भाग वापरा')}
          </button>
        </div>
      </div>
    </div>
  );
}
