import { useRef } from 'react';
import { Headphones } from 'lucide-react';
import mobilePages from '../../../mobile/assets/guide/pages.json';
import { useAppLanguage } from '../i18n';
import webPages from '../../../mobile/assets/guide/web.json';
const pages = { ...mobilePages, ...webPages };
const recordings = import.meta.glob<string>('../../../mobile/assets/guide/*-[a-z]*.mp3', {
  eager: true,
  import: 'default',
  query: '?url',
});
export function PageGuide({
  page,
  beforeOpen,
}: {
  page: keyof typeof pages;
  beforeOpen?: () => void;
}) {
  const { locale, t } = useAppLanguage();
  const audio = useRef<HTMLAudioElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const title = t('Page walkthrough', 'इस पेज की जानकारी', 'या पानाची माहिती');
  return (
    <>
      <button
        type="button"
        aria-label={title}
        title={title}
        className="inline-grid place-items-center shrink-0 h-11 w-11 rounded-full text-forest bg-mist"
        onClick={() => {
          beforeOpen?.();
          dialog.current?.showModal();
          const player = audio.current!;
          player.currentTime = 0;
          void player.play().catch(() => {});
        }}
      >
        <Headphones size={20} />
      </button>
      <dialog
        ref={dialog}
        onClose={() => audio.current?.pause()}
        aria-label={title}
        className="m-auto bg-paper text-ink w-[min(92vw,26rem)] p-6 rounded-3xl backdrop:bg-ink/50"
      >
        <h2 className="text-2xl">{title}</h2>
        <p className="my-5 text-lg">{pages[page][locale]}</p>
        <audio
          controls
          preload="none"
          className="w-full"
          ref={audio}
          src={recordings['../../../mobile/assets/guide/' + locale + '-' + page + '.mp3']}
        />
        <button
          type="button"
          className="mt-5 rounded-full bg-forest text-ivory px-6 min-h-11"
          onClick={() => dialog.current?.close()}
        >
          {t('Done', 'हो गया', 'झाले')}
        </button>
      </dialog>
    </>
  );
}
