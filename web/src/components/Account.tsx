import {
  ArrowLeft,
  Check,
  ChevronRight,
  Flame,
  LogOut,
  Mail,
  KeyRound,
  Trash2,
} from 'lucide-react';
import { useAccount, type AccountProps } from '../../../mobile/shared/account';
import { AppLanguageButton, useAppLanguage } from '../i18n';
import { request, type Reader } from '../lib/api';

export function Account(props: AccountProps<Reader>) {
  const { t, locale } = useAppLanguage();
  const a = useAccount(props, request, t);
  const { labels: l, stats, action, busy } = a;
  const { reader, back, exit } = props;
  const goal = reader.weeklyGoal ?? 4;
  const identity = reader.name || reader.email.split('@')[0];
  const message = a.error && (
    <p role="alert" className="text-clay-deep">
      {a.error}
    </p>
  );
  const security = [
    ['email', Mail],
    ['password', KeyRound],
    ['delete', Trash2],
  ] as const;
  return (
    <div className="account animate-rise max-w-5xl mx-auto">
      <header className="flex gap-4 items-center mb-6">
        <button onClick={back} aria-label={t('Back', 'वापस', 'मागे')} className="round">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-3xl">{t('Account', 'खाता', 'खाते')}</h1>
      </header>
      <div className="grid gap-5 md:grid-cols-[1.12fr_1fr] items-start">
        <div className="grid gap-4 min-w-0">
          <section className="streak-panel">
            <div className="flex items-center gap-3">
              <span className="grid place-items-center rounded-full bg-[#f7d69f] text-forest h-12 w-12 shrink-0 text-xl font-bold">
                {Array.from(identity)[0]?.toUpperCase()}
              </span>
              <div>
                <h2 className="text-2xl">{identity}</h2>
                <p className="text-sm text-mist">{reader.email}</p>
              </div>
            </div>
            {stats ? (
              <>
                <div className="flex items-center gap-3 mt-7">
                  <Flame color="#f7cd89" size={30} />
                  <strong className="text-5xl">{stats.streak}</strong>
                  <span className="font-bold">{l.streak}</span>
                </div>
                <p className="text-mist mt-2">{a.hint}</p>
                <div className="flex justify-between mt-7 font-bold text-sm">
                  <span>{l.week}</span>
                  <span>{a.goalLabel}</span>
                </div>
                <div className="goal-meter">
                  <div style={{ width: Math.min(100, (stats.active / goal) * 100) + '%' }} />
                </div>
                <div className="grid grid-cols-7 mt-5 text-center gap-1">
                  {stats.week.map(({ date, count }) => (
                    <div
                      key={date.getTime()}
                      className="grid justify-items-center gap-2 text-xs"
                      title={date.toLocaleDateString(locale) + ' · ' + count + ' ' + l.reflections}
                    >
                      {date.toLocaleDateString(locale, { weekday: 'short' })}
                      <span
                        className="day"
                        data-filled={!!count}
                        aria-label={
                          date.toLocaleDateString(locale) + ' · ' + count + ' ' + l.reflections
                        }
                      >
                        {count ? <Check size={17} /> : date.getDate()}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : a.failed ? (
              <button className="mt-5 underline" onClick={a.retry}>
                {l.retry}
              </button>
            ) : (
              <p role="status">…</p>
            )}
          </section>
          {stats && (
            <div className="surface grid grid-cols-3 text-center gap-2">
              {[
                [stats.best, l.best],
                [stats.total, l.reflections],
                [stats.words, l.words],
              ].map(([n, label]) => (
                <div key={label}>
                  <strong className="text-2xl text-forest block">{n}</strong>
                  <span className="text-muted text-sm">{label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="grid gap-4 min-w-0">
          <form
            className="surface grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void a.save();
            }}
          >
            <h2 className="text-2xl">{l.settings}</h2>
            <fieldset disabled={busy || !!action} className="grid gap-4 min-w-0">
              <label>
                {l.name}
                <input
                  autoComplete="nickname"
                  maxLength={60}
                  value={a.name}
                  onChange={(e) => a.setName(e.target.value)}
                />
              </label>
              <div>
                <p className="font-bold mb-2">{l.goal}</p>
                <div className="grid grid-cols-7 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={n === a.goal}
                      className="font-bold h-11 rounded-xl bg-mist aria-pressed:bg-forest aria-pressed:text-ivory"
                      onClick={() => a.setGoal(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              {!action && message}
              <button className="solid" disabled={!a.changed}>
                {busy && !action ? '…' : a.saved && !a.changed ? l.saved : l.save}
              </button>
            </fieldset>
            <AppLanguageButton />
          </form>
          <section className="surface">
            <h2 className="text-2xl mb-3">{l.security}</h2>
            {!action ? (
              security.map(([key, Icon]) => (
                <button
                  className="settings-row"
                  key={key}
                  disabled={busy}
                  onClick={() => a.switchAction(key)}
                >
                  <Icon size={18} />
                  {l[key]}
                  <ChevronRight size={16} className="ml-auto" />
                </button>
              ))
            ) : (
              <form
                className="grid gap-3 animate-rise"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (action !== 'delete' || window.confirm(l.warning)) void a.save();
                }}
              >
                <strong>{l[action]}</strong>
                <p className="text-sm">{action === 'delete' ? l.warning : l.signIn}</p>
                <label>
                  {l.current}
                  <input
                    required
                    autoComplete="current-password"
                    type="password"
                    maxLength={256}
                    value={a.current}
                    onChange={(e) => a.setCurrent(e.target.value)}
                  />
                </label>
                {action !== 'delete' && (
                  <label>
                    {l.next}
                    <input
                      required
                      autoComplete={action === 'email' ? 'email' : 'new-password'}
                      type={action}
                      maxLength={action === 'email' ? 254 : 256}
                      value={a.value}
                      onChange={(e) => a.setValue(e.target.value)}
                    />
                  </label>
                )}
                {action === 'password' && (
                  <label>
                    {l.repeat}
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      maxLength={256}
                      value={a.repeat}
                      onChange={(e) => a.setRepeat(e.target.value)}
                    />
                  </label>
                )}
                {message}
                <button disabled={busy} className={action === 'delete' ? 'solid danger' : 'solid'}>
                  {busy ? '…' : l[action]}
                </button>
                <button
                  disabled={busy}
                  type="button"
                  className="min-h-11"
                  onClick={() => a.switchAction()}
                >
                  {l.cancel}
                </button>
              </form>
            )}
          </section>
          <button
            className="flex gap-2 items-center justify-center min-h-12 font-bold text-forest"
            disabled={busy}
            onClick={() => void exit(false)}
          >
            <LogOut size={18} />
            {t('Sign out', 'साइन आउट करें', 'बाहेर पडा')}
          </button>
        </div>
      </div>
    </div>
  );
}
