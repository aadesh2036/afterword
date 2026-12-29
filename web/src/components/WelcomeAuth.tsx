import { Pip } from './Pip';
import { PageGuide } from './PageGuide';
import { useAppLanguage, AppLanguageButton } from '../i18n';
import { Brand } from './Brand';
import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  RefreshCw,
  BookOpen,
  PenLine,
  History,
  X,
  CirclePlay,
  UserRound,
} from 'lucide-react';
import { request } from '../lib/api';

export function WelcomeAuth({
  onAuthenticated,
}: {
  onAuthenticated: (token: string, signup: boolean) => Promise<void>;
}) {
  const { t, locale } = useAppLanguage();
  const [stage, setStage] = useState<'welcome' | 'auth'>('welcome');
  const quotes = [
    t(
      'A single page can change the way you see the day.',
      'एक पन्ना भी आपका नज़रिया बदल सकता है।',
      'एक पानही तुमचा दृष्टिकोन बदलू शकते.',
    ),
    t(
      'Read with curiosity. Leave a little room for wonder.',
      'जिज्ञासा से पढ़ें। कुछ नया खोजें।',
      'कुतूहलाने वाचा. काहीतरी नवीन शोधा.',
    ),
    t(
      'Every great idea begins with someone paying attention.',
      'हर अच्छे विचार की शुरुआत ध्यान देने से होती है।',
      'प्रत्येक उत्तम विचाराची सुरुवात बारकाईने पाहण्यातून होते.',
    ),
    t(
      'A few quiet pages today make room for new thoughts tomorrow.',
      'आज सुकून से पढ़े पन्ने कल नए विचार जगाते हैं।',
      'आज शांतपणे वाचलेली पाने उद्या नवे विचार सुचवतात.',
    ),
    t(
      'Take your time. The best parts of a book are worth keeping.',
      'धीरे पढ़ें। किताब के अच्छे हिस्सों को सहेजें।',
      'निवांत वाचा. पुस्तकातले आवडते भाग जपून ठेवा.',
    ),
    t(
      'One good sentence can stay with you for a lifetime.',
      'एक अच्छा वाक्य जीवन भर याद रह सकता है।',
      'एक चांगले वाक्य आयुष्यभर लक्षात राहू शकते.',
    ),
    t(
      'Let the next page surprise you.',
      'अगले पन्ने पर कुछ नया खोजें।',
      'पुढच्या पानावर काहीतरी नवीन शोधा.',
    ),
    t(
      'Your thoughts are part of the story, too.',
      'आपके विचार भी कहानी का हिस्सा हैं।',
      'तुमचे विचारही गोष्टीचा भाग आहेत.',
    ),
    t(
      'Carry one idea with you when you close the book.',
      'किताब बंद करते समय एक विचार साथ रखें।',
      'पुस्तक मिटताना एक विचार सोबत ठेवा.',
    ),
  ];

  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * quotes.length));
  const [signup, setSignup] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError(t('Enter a valid email address.', 'सही ईमेल पता लिखें।', 'योग्य ईमेल पत्ता लिहा.'));
      return;
    }
    if (password.length < 15) {
      setError(
        t(
          'Password must be at least 15 characters.',
          'पासवर्ड में कम से कम 15 अक्षर होने चाहिए।',
          'पासवर्डमध्ये किमान 15 अक्षरे हवीत.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const credentials = { email: email.trim(), password };
      if (signup) {
        await request('/auth/register', '', credentials);
        setSignup(false);
      }
      const { token } = await request<{ token: string }>('/auth/login', '', credentials);
      await onAuthenticated(token, signup);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('Could not sign in.', 'लॉग इन नहीं हुआ।', 'लॉग इन झाले नाही.'),
      );
    } finally {
      setBusy(false);
    }
  }

  const judgeMode = new URLSearchParams(window.location.search).get('judge') === '1';
  async function enterJudge() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { token } = await request<{ token: string }>('/auth/judge', '', {});
      await onAuthenticated(token, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Could not open demo.', 'डेमो नहीं खुला।', 'डेमो उघडला नाही.'));
    } finally {
      setBusy(false);
    }
  }

  const tour = useRef<HTMLDialogElement>(null);
  function openAccount(create: boolean) {
    tour.current?.close();
    setSignup(create);
    setShowPw(false);
    setError('');
    setStage('auth');
  }

  if (judgeMode) return (
    <main className="welcome">
      <header className="flex items-center justify-between"><Brand/><AppLanguageButton/></header>
      <section className="intro">
        <div className="nook"><Pip locale={locale} placement="welcome"/></div>
        <div className="intro-copy animate-rise">
          <div className="eyebrow">{t('Judge access', 'जज के लिए', 'परीक्षकांसाठी')}</div>
          <h1>{t('Meet afterword.', 'आफ्टरवर्ड से मिलें।', 'आफ्टरवर्डला भेटा.')}</h1>
          <p>{t('Explore a private sample library with reflections, recall cards and a connected Digital Brain.', 'विचारों, रिविज़न कार्ड और डिजिटल ब्रेन वाली नमूना लाइब्रेरी देखें।', 'विचार, उजळणी कार्डे आणि डिजिटल ब्रेन असलेले नमुना ग्रंथालय पहा.')}</p>
          <div className="intro-actions">
            <button className="start disabled:opacity-50" disabled={busy} onClick={() => void enterJudge()}>
              {busy ? t('Opening demo…', 'डेमो खुल रहा है…', 'डेमो उघडत आहे…') : t('Enter as judge', 'जज के रूप में प्रवेश करें', 'परीक्षक म्हणून प्रवेश करा')} <ArrowRight size={20}/>
            </button>
          </div>
          {error && <p role="alert" className="text-clay-deep">{error}</p>}
        </div>
      </section>
    </main>
  );

  return (
    <main className="welcome">
      <header className="flex items-center justify-between">
        <Brand />
        <PageGuide page={stage} />
        {stage === 'welcome' ? (
          <button className="sign-in" onClick={() => openAccount(false)}>
            <UserRound size={17} /> {t('Sign in', 'लॉग इन करें', 'लॉग इन करा')}
          </button>
        ) : (
          <button className="sign-in" onClick={() => setStage('welcome')}>
            <ArrowLeft size={17} /> {t('Back', 'वापस', 'मागे')}
          </button>
        )}
      </header>
      <section className={`intro ${stage === 'auth' ? 'account' : ''}`}>
        <div className="nook">
          <Pip locale={locale} placement="welcome" />
        </div>
        {stage === 'welcome' ? (
          <div className="intro-copy animate-rise">
            <div className="eyebrow">
              {t('A companion for the curious mind', 'जिज्ञासु मन का साथी', 'जिज्ञासू मनाचा सोबती')}
            </div>
            <h1>
              {t('A little reading,', 'थोड़ा पढ़ें,', 'थोडं वाचा,')}
              <br />
              <em>
                {t('a lot of ', 'बहुत कुछ ', 'खूप काही ')}
                <span>
                  {t('wonder.', 'जानें।', 'जाणून घ्या.')}
                  <svg aria-hidden="true" viewBox="0 0 260 18" preserveAspectRatio="none">
                    <path
                      fill="currentColor"
                      d="M1 15Q87 -7 230 5L218 6Q252 8 259 13Q140 3 5 17L15 14Z"
                    />
                  </svg>
                </span>
              </em>
            </h1>
            <p>
              {t(
                'Explore tricky passages, capture your thoughts, and remember more of what you read.',
                'अपने विचार लिखें, पढ़ा हुआ याद रखें और कठिन अंश समझें।',
                'तुमचे विचार लिहा, वाचलेले आठवा आणि कठीण उतारे समजून घ्या.',
              )}
            </p>
            <div className="intro-actions">
              <button className="start" onClick={() => openAccount(true)}>
                {t('Start reading', 'पढ़ना शुरू करें', 'वाचन सुरू करा')} <ArrowRight size={20} />
              </button>
              <button className="tour" onClick={() => tour.current?.showModal()}>
                <CirclePlay size={21} strokeWidth={1.65} />{' '}
                {t('How it works', 'कैसे इस्तेमाल करें', 'कसे वापरावे')}
              </button>
            </div>
            <a href="?judge=1" className="inline-flex text-sm font-bold text-forest underline underline-offset-4 mt-5">{t('Judge access', 'जज के लिए', 'परीक्षकांसाठी')}</a>
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="animate-rise w-full max-w-md mx-auto sm:rounded-[24px] sm:border sm:border-line sm:bg-ivory sm:p-8 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl text-ink">
                  {signup
                    ? t('Create account', 'खाता बनाएँ', 'खाते तयार करा')
                    : t('Welcome back', 'फिर से स्वागत है', 'पुन्हा स्वागत आहे')}
                </h2>
                <p className="text-sm text-muted">
                  {signup
                    ? t(
                        'Start your private book journal.',
                        'अपनी निजी रीडिंग डायरी बनाएँ।',
                        'तुमची वैयक्तिक वाचन डायरी तयार करा.',
                      )
                    : t(
                        'Sign in to continue reading.',
                        'पढ़ना जारी रखने के लिए लॉग इन करें।',
                        'वाचन पुढे सुरू ठेवण्यासाठी लॉग इन करा.',
                      )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 rounded-2xl bg-mist p-1 gap-1">
              {([true, false] as const).map((isSignup) => (
                <button
                  key={String(isSignup)}
                  aria-pressed={signup === isSignup}
                  type="button"
                  disabled={busy}
                  onClick={() => openAccount(isSignup)}
                  className={`h-11 rounded-xl font-bold text-sm transition ${
                    signup === isSignup ? 'bg-forest text-ivory' : 'text-ink hover:bg-paper/60'
                  }`}
                >
                  {isSignup
                    ? t('Create account', 'खाता बनाएँ', 'खाते तयार करा')
                    : t('Sign in', 'लॉग इन करें', 'लॉग इन करा')}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-sm font-bold text-ink">
                {t('Email', 'ईमेल', 'ईमेल')}
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                <input
                  id="email"
                  autoComplete="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-12 rounded-2xl bg-paper pl-10 pr-4 text-ink outline-none focus:ring-2 focus:ring-sage"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-sm font-bold text-ink">
                {t('Password', 'पासवर्ड', 'पासवर्ड')}
              </label>
              <div className="relative">
                <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                <input
                  id="password"
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  type={showPw ? 'text' : 'password'}
                  required
                  maxLength={256}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('Password', 'पासवर्ड', 'पासवर्ड')}
                  className="w-full h-12 rounded-2xl bg-paper pl-10 pr-12 text-ink outline-none focus:ring-2 focus:ring-sage"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  aria-label={
                    showPw
                      ? t('Hide password', 'पासवर्ड छिपाएँ', 'पासवर्ड लपवा')
                      : t('Show password', 'पासवर्ड दिखाएँ', 'पासवर्ड दाखवा')
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-ink"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {signup && (
                <div className="mt-1 space-y-1">
                  <div className="h-1.5 rounded-full bg-cream overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${password.length >= 15 ? 'bg-forest' : 'bg-ochre'}`}
                      style={{ width: `${Math.min(100, (password.length / 15) * 100)}%` }}
                    />
                  </div>
                  <p
                    className={`text-xs flex items-center gap-1 ${password.length >= 15 ? 'text-forest font-bold' : 'text-muted'}`}
                  >
                    {password.length >= 15 && <Check className="h-3.5 w-3.5" />}
                    {password.length >= 15
                      ? t('Great length — ready', 'पासवर्ड की लंबाई सही है', 'पासवर्डची लांबी योग्य आहे')
                      : t(
                          `${password.length} / 15 characters minimum`,
                          `${password.length} / कम से कम 15 अक्षर`,
                          `${password.length} / किमान 15 अक्षरे`,
                        )}
                  </p>
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-[#F6E2DD] px-3.5 py-2.5 text-sm text-clay-deep"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-14 rounded-2xl bg-forest text-ivory font-bold text-lg flex items-center justify-center gap-2 hover:bg-forest-soft disabled:opacity-50 transition"
            >
              {busy
                ? t('Opening journal…', 'डायरी खुल रही है…', 'डायरी उघडत आहे…')
                : signup
                  ? t('Create account', 'खाता बनाएँ', 'खाते तयार करा')
                  : t('Sign in', 'लॉग इन करें', 'लॉग इन करा')}
              <ArrowRight className="h-5 w-5" />
            </button>
          </form>
        )}
      </section>
      {stage === 'welcome' && (
        <section className="thought">
          <svg aria-hidden="true" viewBox="0 0 100 94" className="sprig">
            <g fill="none" stroke="#586c49" strokeWidth="1.5">
              <path d="M14 88Q59 52 77 16M33 71L24 38M49 55L79 48M39 66L72 71M61 39L52 20" />
            </g>
            <path
              fill="#829469"
              d="M28 53Q9 44 19 20Q32 32 28 53M60 52Q76 34 97 45Q82 57 60 52M57 34Q40 26 49 3Q61 15 57 34"
            />
            <path
              fill="#566e4f"
              d="M68 30Q70 9 90 5Q86 23 68 30M50 68Q70 62 83 76Q65 83 50 68M28 76Q4 72 3 50Q21 55 28 76"
            />
            <g fill="#c98a40">
              <circle cx="39" cy="34" r="4" />
              <circle cx="46" cy="43" r="3" />
              <circle cx="33" cy="43" r="3" />
            </g>
          </svg>
          <div className="flex-1">
            <h2 className="eyebrow">{t('A thought for today', 'आज का विचार', 'आजचा विचार')}</h2>
            <p key={quoteIdx} className="animate-rise" aria-live="polite">
              “{quotes[quoteIdx]}”
            </p>
          </div>
          <button
            aria-label={t('Get another quote', 'दूसरा विचार देखें', 'दुसरा विचार पाहा')}
            onClick={() =>
              setQuoteIdx(
                (cur) =>
                  (cur + 1 + Math.floor(Math.random() * (quotes.length - 1))) % quotes.length,
              )
            }
          >
            <RefreshCw size={18} />
          </button>
        </section>
      )}
      <div className="flex justify-center">
        <AppLanguageButton />
      </div>
      <dialog ref={tour} className="guide" aria-labelledby="tour-title">
        <div className="flex items-center justify-between gap-4">
          <h2 id="tour-title" className="text-3xl">
            {t('How it works', 'कैसे इस्तेमाल करें', 'कसे वापरावे')}
          </h2>
          <button
            className="rounded-full bg-mist p-3"
            aria-label={t('Close', 'बंद करें', 'बंद करा')}
            onClick={() => tour.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        {[
          {
            icon: BookOpen,
            title: t('Start with your book', 'किताब से शुरू करें', 'पुस्तकापासून सुरुवात करा'),
            text: t(
              'Add a title. Scan a passage or look up a word whenever you need help.',
              'किताब का नाम जोड़ें। ज़रूरत हो तो अंश स्कैन करें या किसी शब्द का अर्थ खोजें।',
              'पुस्तकाचे नाव जोडा. गरज पडल्यास उतारा स्कॅन करा किंवा शब्दाचा अर्थ शोधा.',
            ),
          },
          {
            icon: PenLine,
            title: t('Keep a thought', 'विचार लिखें', 'विचार लिहा'),
            text: t(
              'At the end of the day, write or speak a reflection in your own words.',
              'दिन के अंत में अपने विचार लिखें या बोलें।',
              'दिवसाच्या शेवटी स्वतःचे विचार लिहा किंवा बोला.',
            ),
          },
          {
            icon: History,
            title: t('Come back to it', 'फिर से याद करें', 'पुन्हा आठवा'),
            text: t(
              'Flip through your reflections before your next chapter. Look up unfamiliar words and practice them as flashcards.',
              'अगला अध्याय पढ़ने से पहले अपने विचार दोहराएँ। नए शब्दों का अभ्यास कार्ड से करें।',
              'पुढचे प्रकरण वाचण्यापूर्वी तुमचे विचार पुन्हा पाहा. कार्ड वापरून नवीन शब्दांचा सराव करा.',
            ),
          },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="my-6 flex gap-4">
            <Icon className="mt-1 shrink-0 text-forest" />
            <div>
              <h3 className="text-xl">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </div>
          </div>
        ))}
        <button className="start w-full" onClick={() => openAccount(true)}>
          {t('Start reading', 'पढ़ना शुरू करें', 'वाचन सुरू करा')} <ArrowRight size={20} />
        </button>
      </dialog>
    </main>
  );
}
