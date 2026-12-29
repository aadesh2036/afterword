import { useRef, useState } from 'react';
import {
  Headphones,
  Layers,
  NotebookPen,
  ScanText,
  BookA,
  Library,
  Palette,
  UserRound,
  House,
  Pause,
  Volume2,
  X,
} from 'lucide-react';
import { useAppLanguage } from '../i18n';
import script from '../../../mobile/assets/guide/script.json';

const recordings = import.meta.glob<string>('../../../mobile/assets/guide/*-[0-9].mp3', {
  eager: true,
  import: 'default',
  query: '?url',
});
const icons = [NotebookPen, Layers, ScanText, BookA, Library, Palette, UserRound, House];

export function Walkthrough({ onOpen }: { onOpen: () => void }) {
  const { locale, t } = useAppLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const steps = script[locale];
  const [title, caption] = steps[index];
  const Icon = icons[index];
  const label = t('Audio tour', 'ऑडियो गाइड', 'ऑडिओ मार्गदर्शक');
  function play(next: number) {
    const voice = audio.current!;
    setIndex(next);
    voice.src = recordings['../../../mobile/assets/guide/' + locale + '-' + next + '.mp3'];
    void voice.play().catch(() => setPlaying(false));
  }
  return (
    <>
      <button
        type="button"
        onClick={() => {
          onOpen();
          dialog.current?.showModal();
          play(0);
        }}
        className="inline-flex items-center gap-2 min-h-11 text-sm px-3 font-bold text-forest rounded-full bg-mist"
      >
        <Headphones size={18} />
        {label}
      </button>
      <dialog
        ref={dialog}
        onClose={() => audio.current?.pause()}
        aria-label={label}
        className="m-auto bg-paper text-ink p-6 w-[min(94vw,28rem)] rounded-3xl backdrop:bg-ink/60"
      >
        <audio
          ref={audio}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setPlaying(false)}
        />
        <div className="flex justify-between items-center">
          <strong>
            {label} · {index + 1} / {steps.length}
          </strong>
          <button
            onClick={() => dialog.current?.close()}
            className="p-3"
            aria-label={t('Close', 'बंद करें', 'बंद करा')}
          >
            <X />
          </button>
        </div>
        <div className="bg-mist rounded-2xl p-6 my-4 space-y-3" aria-live="polite">
          <Icon size={42} strokeWidth={1.6} />
          <h2 className="text-3xl">{title}</h2>
          <p className="text-lg leading-relaxed">{caption}</p>
          <button
            className="flex gap-2 items-center min-h-11 font-bold"
            onClick={() =>
              playing
                ? audio.current?.pause()
                : void audio.current?.play().catch(() => setPlaying(false))
            }
          >
            {playing ? <Pause size={18} /> : <Volume2 size={18} />}
            {playing ? t('Pause', 'रोकें', 'थांबवा') : t('Listen', 'सुनें', 'ऐका')}
          </button>
        </div>
        <div className="flex justify-between items-center">
          <button
            className="font-bold p-3 disabled:opacity-40"
            disabled={!index}
            onClick={() => play(index - 1)}
          >
            {t('Previous', 'पिछला', 'मागे')}
          </button>
          <button
            className="rounded-full px-7 min-h-12 bg-forest text-ivory font-bold"
            onClick={() => (index + 1 === steps.length ? dialog.current?.close() : play(index + 1))}
          >
            {index + 1 === steps.length ? t('Done', 'हो गया', 'झाले') : t('Next', 'अगला', 'पुढे')}
          </button>
        </div>
      </dialog>
    </>
  );
}
