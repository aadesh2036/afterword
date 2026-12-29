import { Pip } from './components/Pip';
import {PageGuide} from './components/PageGuide';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, Languages, X } from 'lucide-react';
import { Brand } from './components/Brand';

const storageKey = 'afterword.appLanguage';
const names = { en: 'English', hi: 'हिन्दी', mr: 'मराठी' } as const;
type Locale = keyof typeof names;
const locales = Object.keys(names) as Locale[];
const Language = createContext({ locale: 'en' as Locale, choose: (_: Locale) => {} });

export function useAppLanguage() {
  const { locale } = useContext(Language);
  function t(en: string, hi: string, mr: string) {
    return { en, hi, mr }[locale];
  }
  return { locale, t };
}

function Choices({
  onSelect,
  current,
}: {
  onSelect: (language: Locale) => void;
  current?: Locale;
}) {
  const { t } = useAppLanguage();
  return (
    <section className="w-full max-w-md text-center">
      <PageGuide page="start"/>
      <h1 id="language-title" className="text-3xl sm:text-4xl leading-snug">
        {t('Choose your app language', 'ऐप की भाषा चुनें', 'ॲपची भाषा निवडा')}
      </h1>
      {!current && (
        <p className="mt-3 text-muted">
          <span lang="hi">ऐप की भाषा चुनें</span> · <span lang="mr">ॲपची भाषा निवडा</span>
        </p>
      )}
      <div className="mt-7 grid gap-3">
        {locales.map((code) => (
          <button
            key={code}
            type="button"
            lang={code}
            aria-current={current === code}
            className="flex items-center justify-between rounded-2xl px-6 py-5 text-xl bg-ivory hover:bg-mist aria-current:bg-mist font-bold"
            onClick={() => onSelect(code)}
          >
            {names[code]}
            {current === code ? <Check /> : <ArrowRight />}
          </button>
        ))}
      </div>
    </section>
  );
}

export function AppLanguageButton() {
  const { locale, choose } = useContext(Language);
  const { t } = useAppLanguage();
  const picker = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="flex gap-2 min-h-12 items-center font-bold text-forest"
        onClick={() => picker.current?.showModal()}
      >
        <Languages size={20} /> {t('App language', 'ऐप की भाषा', 'ॲपची भाषा')} · {names[locale]}
      </button>
      <dialog
        ref={picker}
        aria-labelledby="language-title"
        className="rounded-3xl bg-paper text-ink p-6 w-[min(92vw,32rem)] backdrop:bg-black/40"
      >
        <button
          type="button"
          className="flex ml-auto p-3"
          aria-label={t('Close', 'बंद करें', 'बंद करा')}
          onClick={() => picker.current?.close()}
        >
          <X />
        </button>
        <Choices
          current={locale}
          onSelect={(code) => {
            choose(code);
            picker.current?.close();
          }}
        />
      </dialog>
    </>
  );
}

export function AppLanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return locales.find((code) => code === saved) ??
        (new URLSearchParams(window.location.search).get('judge') === '1' ? 'en' : undefined);
    } catch {
      return undefined;
    }
  });
  useEffect(() => {
    document.documentElement.lang = locale ?? 'en';
  }, [locale]);
  function choose(code: Locale) {
    setLocale(code);
    try {
      localStorage.setItem(storageKey, code);
    } catch {
      /* Private sessions can continue. */
    }
  }
  return (
    <Language.Provider value={{ locale: locale ?? 'en', choose }}>
      {locale ? (
        children
      ) : (
        <main className="min-h-dvh flex flex-col items-center justify-center px-5 py-10">
          <Brand />
          <Pip locale="en" placement="setup" />
          <Choices onSelect={choose} />
        </main>
      )}
    </Language.Provider>
  );
}
