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

const quotes = [
  'A single page can change the way you see the day.',
  'Read with curiosity. Leave a little room for wonder.',
  'Every great idea begins with someone paying attention.',
  'A few quiet pages today make room for new thoughts tomorrow.',
  'Take your time. The best parts of a book are worth keeping.',
  'One good sentence can stay with you for a lifetime.',
  'Let the next page surprise you.',
  'Your thoughts are part of the story, too.',
  'Carry one idea with you when you close the book.',
];

export function WelcomeAuth({
  onAuthenticated,
}: {
  onAuthenticated: (token: string) => Promise<void>;
}) {
  const [stage, setStage] = useState<'welcome' | 'auth'>('welcome');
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
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 15) {
      setError('Password must be at least 15 characters.');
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
      await onAuthenticated(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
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

  return (
    <main className="welcome">
      <header className="flex items-center justify-between">
        <Brand />
        {stage === 'welcome' ? (
          <button className="sign-in" onClick={() => openAccount(false)}>
            <UserRound size={17} /> Sign in
          </button>
        ) : (
          <button className="sign-in" onClick={() => setStage('welcome')}>
            <ArrowLeft size={17} /> Back
          </button>
        )}
      </header>
      <section className={`intro ${stage === 'auth' ? 'account' : ''}`}>
        <div className="nook">
          <img
            src="/reading-nook.webp"
            width="1402"
            height="1122"
            alt="Pip the owl reading by a sunny window"
            fetchPriority="high"
          />
        </div>
        {stage === 'welcome' ? (
          <div className="intro-copy animate-rise">
            <div className="eyebrow">A companion for the curious mind</div>
            <h1>
              A little reading,
              <br />
              <em>
                a lot of{' '}
                <span>
                  wonder.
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
              Explore tricky passages, capture your thoughts, and remember more of what you read.
            </p>
            <div className="intro-actions">
              <button className="start" onClick={() => openAccount(true)}>
                Start reading <ArrowRight size={20} />
              </button>
              <button className="tour" onClick={() => tour.current?.showModal()}>
                <CirclePlay size={21} strokeWidth={1.65} /> How it works
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="animate-rise w-full max-w-md mx-auto sm:rounded-[24px] sm:border sm:border-line sm:bg-ivory sm:p-8 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl text-ink">{signup ? 'Create account' : 'Welcome back'}</h2>
                <p className="text-sm text-muted">
                  {signup ? 'Start your private book journal.' : 'Sign in to continue reading.'}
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
                  {isSignup ? 'Create account' : 'Sign in'}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-sm font-bold text-ink">
                Email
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
                Password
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
                  placeholder="Password"
                  className="w-full h-12 rounded-2xl bg-paper pl-10 pr-12 text-ink outline-none focus:ring-2 focus:ring-sage"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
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
                      ? 'Great length — ready'
                      : `${password.length} / 15 characters minimum`}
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
              {busy ? 'Opening journal…' : signup ? 'Create account' : 'Sign in'}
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
            <h2 className="eyebrow">A thought for today</h2>
            <p key={quoteIdx} className="animate-rise" aria-live="polite">
              “{quotes[quoteIdx]}”
            </p>
          </div>
          <button
            aria-label="Get another quote"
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
      <dialog ref={tour} className="guide" aria-labelledby="tour-title">
        <div className="flex items-center justify-between gap-4">
          <h2 id="tour-title" className="text-3xl">
            How it works
          </h2>
          <button
            className="rounded-full bg-mist p-3"
            aria-label="Close"
            onClick={() => tour.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        {[
          {
            icon: BookOpen,
            title: 'Start with your book',
            text: 'Add a title, then upload a page or paste a passage. Share your take and talk it through with Pip in your language.',
          },
          {
            icon: PenLine,
            title: 'Keep a thought',
            text: 'Write a reflection anytime, or review a draft from your conversation. You decide what goes in your journal.',
          },
          {
            icon: History,
            title: 'Come back to it',
            text: 'Flip through your reflections before your next chapter. Look up unfamiliar words and practice them as flashcards.',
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
          Start reading <ArrowRight size={20} />
        </button>
      </dialog>
    </main>
  );
}
