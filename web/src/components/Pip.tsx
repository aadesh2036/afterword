import { pipLabels, usePip } from '../../../mobile/assets/usePip';

export function Pip({
  locale,
  placement = 'home',
}: {
  locale: keyof typeof pipLabels;
  placement?: 'home' | 'welcome' | 'setup';
}) {
  const { looking, greet, svg, message } = usePip(locale);
  return (
    <button
      type="button"
      className={'pip pip-' + placement}
      data-looking={looking}
      aria-label={pipLabels[locale]}
      onClick={greet}
    >
      <span className="pip-bubble" aria-live="polite">
        {message}
      </span>
      <span className="pip-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
    </button>
  );
}
