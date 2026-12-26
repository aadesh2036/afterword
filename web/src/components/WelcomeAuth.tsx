import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, RefreshCw, Sparkles } from 'lucide-react';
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

export function WelcomeAuth({ onAuthenticated }: { onAuthenticated: (token: string) => void }) {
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
      if (signup) await request('/auth/register', '', credentials);
      const { token } = await request<{ token: string }>('/auth/login', '', credentials);
      onAuthenticated(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper px-5 py-8 flex items-center justify-center">
      <div className="w-full max-w-5xl grid md:grid-cols-2 gap-10 items-center">
        {/* Left brand showcase */}
        <div className="flex flex-col items-center md:items-start text-center md:text-left gap-5">
          <div className="flex items-center gap-3">
            <img src="/afterword-icon.png" alt="afterword." className="h-12 w-12" />
            <span className="text-3xl font-bold tracking-tight text-ink">afterword.</span>
          </div>

          <div className="relative flex items-center justify-center py-4">
            <div className="absolute h-52 w-52 md:h-64 md:w-64 rounded-full bg-mist" />
            <Sparkles className="absolute top-3 right-2 h-7 w-7 text-ochre" />
            <img
              src="/reading-owl.png"
              alt="Pip the reading owl"
              className="animate-pip relative z-10 h-56 w-56 md:h-72 md:w-72 object-contain"
            />
          </div>

          <h1 className="text-4xl md:text-5xl font-bold leading-tight tracking-tight text-ink">
            A little reading,
            <br />a lot of wonder.
          </h1>
          <p className="text-muted text-lg max-w-md">
            Your calm reading companion for physical books — read, reflect, recall, discover, and build your vocabulary.
          </p>
        </div>

        {/* Right card: quote or auth form */}
        <div className="w-full max-w-md mx-auto">
          {stage === 'welcome' ? (
            <div className="animate-rise rounded-[28px] bg-cream p-7 md:p-8 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold uppercase tracking-wider text-forest">
                  A thought for today
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuoteIdx((cur) => (cur + 1 + Math.floor(Math.random() * (quotes.length - 1))) % quotes.length)
                  }
                  aria-label="Get another quote"
                  className="h-11 w-11 rounded-2xl bg-mist flex items-center justify-center text-forest hover:scale-105 active:scale-95 transition"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
              <p className="text-2xl leading-snug text-ink font-normal">
                “{quotes[quoteIdx]}”
              </p>
              <button
                type="button"
                onClick={() => setStage('auth')}
                className="w-full h-14 rounded-2xl bg-forest text-ivory font-bold text-lg flex items-center justify-center gap-2 hover:bg-forest-soft active:scale-[0.98] transition"
              >
                Let’s read <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="animate-rise rounded-[28px] bg-ivory p-7 md:p-8 flex flex-col gap-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-ink">
                    {signup ? 'Create account' : 'Welcome back'}
                  </h2>
                  <p className="text-sm text-muted">
                    {signup ? 'Start your private book journal.' : 'Sign in to continue reading.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStage('welcome')}
                  aria-label="Back to welcome"
                  className="h-11 w-11 rounded-2xl bg-mist flex items-center justify-center text-ink hover:scale-105 transition"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 rounded-2xl bg-mist p-1 gap-1">
                {([true, false] as const).map((isSignup) => (
                  <button
                    key={String(isSignup)}
                    type="button"
                    onClick={() => {
                      setSignup(isSignup);
                      setError('');
                    }}
                    className={`h-11 rounded-xl font-bold text-sm transition ${
                      signup === isSignup ? 'bg-forest text-ivory' : 'text-ink hover:bg-paper/60'
                    }`}
                  >
                    {isSignup ? 'Create account' : 'Sign in'}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-bold text-ink">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                  <input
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
                <label className="text-sm font-bold text-ink">Password</label>
                <div className="relative">
                  <LockKeyhole className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    maxLength={256}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (15+ characters)"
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
                    <p className={`text-xs flex items-center gap-1 ${password.length >= 15 ? 'text-forest font-bold' : 'text-muted'}`}>
                      {password.length >= 15 && <Check className="h-3.5 w-3.5" />}
                      {password.length >= 15 ? 'Great length — ready' : `${password.length} / 15 characters minimum`}
                    </p>
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="rounded-xl bg-[#F6E2DD] px-3.5 py-2.5 text-sm text-clay-deep">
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
        </div>
      </div>
    </div>
  );
}
