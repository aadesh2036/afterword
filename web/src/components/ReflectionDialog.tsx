import { useEffect, useRef } from 'react';
import { Check, PenLine, Trash2, X } from 'lucide-react';
import { useReflection, type ReflectionProps } from '../../../mobile/shared/useReflection';
import { useAppLanguage } from '../i18n';
import { request } from '../lib/api';
import { PageGuide } from './PageGuide';

export function ReflectionDialog(props: ReflectionProps) {
  const { entry, title, close } = props;
  const { t, locale } = useAppLanguage();
  const { labels, fields, editing, toggleEdit, busy, error, conflict, submit, canSave } =
    useReflection(props, request, t);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const fieldStyle =
    'w-full bg-ivory rounded-xl p-3 border border-line focus:outline-forest text-ink font-normal';
  const action =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 min-h-11 text-sm font-bold disabled:opacity-50';
  return (
    <dialog
      ref={dialog}
      className="reader-dialog p-3"
      aria-labelledby="reflection-heading"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) editing ? toggleEdit() : close();
      }}
    >
      <div className="animate-rise flex flex-col w-full max-w-xl max-h-[92dvh] rounded-[24px] bg-paper text-ink">
        <header className="flex items-center gap-3 p-4 border-b border-line">
          <PageGuide page="entry" />
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{editing ? labels.edit : t('Reflection', 'विचार', 'विचार')}</p>
            <h2 id="reflection-heading" className="text-xl line-clamp-2 break-words">
              {entry.chapter || title}
            </h2>
            <p className="text-xs text-muted">{new Date(entry.createdAt).toLocaleString(locale)}</p>
          </div>
          <button
            aria-label={
              editing
                ? t('Cancel editing', 'बदलाव रद्द करें', 'बदल रद्द करा')
                : t('Close reflection', 'विचार बंद करें', 'विचार बंद करा')
            }
            onClick={editing ? toggleEdit : close}
            disabled={busy}
            className="shrink-0 h-11 w-11 rounded-full bg-mist grid place-items-center"
          >
            <X size={20} />
          </button>
        </header>
        <div key={String(editing)} className="space-y-4 overflow-y-auto p-4 sm:p-6">
          {editing ? (
            <>
              {fields.map(({ key, label, value, maxLength, change }) => (
                <div key={key} className="space-y-1">
                  <label className="block text-sm font-bold" htmlFor={'reflection-' + key}>
                    {label}
                  </label>
                  {key === 'chapter' ? (
                    <input
                      id={'reflection-' + key}
                      className={fieldStyle}
                      value={value}
                      maxLength={maxLength}
                      disabled={busy}
                      onChange={(e) => change(e.target.value)}
                    />
                  ) : (
                    <textarea
                      id={'reflection-' + key}
                      className={fieldStyle}
                      value={value}
                      rows={key === 'original' && entry.approved?.note ? 3 : 5}
                      required={key !== 'passage'}
                      disabled={busy}
                      maxLength={maxLength}
                      onChange={(e) => change(e.target.value)}
                    />
                  )}
                </div>
              ))}
              <p className="text-sm text-muted">{labels.hint}</p>
            </>
          ) : (
            <>
              <section className="rounded-2xl bg-mist p-4 space-y-1">
                <strong className="text-xs text-forest">{labels.note}</strong>
                <p className="prose-text whitespace-pre-wrap break-words">
                  {entry.approved?.note || entry.original}
                </p>
              </section>
              {entry.approved?.note && entry.original !== entry.approved.note && (
                <section className="rounded-2xl bg-ivory p-4 space-y-1">
                  <strong className="text-xs text-muted">{labels.original}</strong>
                  <p className="prose-text whitespace-pre-wrap break-words">{entry.original}</p>
                </section>
              )}
              {entry.passage && (
                <section className="rounded-2xl bg-cream p-4 space-y-1">
                  <strong className="text-xs text-muted">{labels.passage}</strong>
                  <p className="prose-text border-l-2 border-forest pl-3 whitespace-pre-wrap break-words">
                    {entry.passage}
                  </p>
                </section>
              )}
            </>
          )}
        </div>
        <footer className="border-t border-line p-4 space-y-2">
          {error && (
            <p role="alert" className="text-clay-deep text-sm">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {editing ? (
              <>
                <button className={action + ' bg-mist'} disabled={busy} onClick={toggleEdit}>
                  {labels.cancel}
                </button>
                {conflict ? (
                  <button
                    className={action + ' bg-forest text-ivory flex-auto'}
                    disabled={busy}
                    onClick={() => submit('GET')}
                  >
                    {labels.refresh}
                  </button>
                ) : (
                  <button
                    className={action + ' bg-forest text-ivory flex-auto'}
                    disabled={!canSave}
                    onClick={() => submit('PUT')}
                  >
                    <Check size={17} />
                    {labels.save}
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  className={action + ' bg-forest text-ivory flex-auto'}
                  disabled={busy}
                  onClick={toggleEdit}
                >
                  <PenLine size={17} />
                  {labels.edit}
                </button>
                <button
                  className={action + ' bg-[#F6E2DD] text-clay-deep flex-auto'}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(labels.warning)) void submit('DELETE');
                  }}
                >
                  <Trash2 size={17} />
                  {labels.remove}
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </dialog>
  );
}
