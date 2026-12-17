import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Globe,
  Layers,
  Loader2,
  Mail,
  ShieldCheck,
} from 'lucide-react';

interface SignInPageProps {
  loading: boolean;
  error: string | null;
  infoMessage?: string | null;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailRegister: (name: string, email: string, password: string) => Promise<void>;
  onBackToChart: () => void;
}

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const SignInPage: React.FC<SignInPageProps> = ({
  loading,
  error,
  infoMessage,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailRegister,
  onBackToChart,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'register') {
      if (name.trim().length < 2) {
        setLocalError('Please enter your trader display name.');
        return;
      }
      await onEmailRegister(name.trim(), trimmedEmail, password);
    } else {
      await onEmailSignIn(trimmedEmail, password);
    }
  };

  const displayedError = localError || error;

  return (
    <div className="min-h-screen w-screen bg-[#131315] text-[#D1D4DC] flex flex-col">
      {/* Top Bar */}
      <header className="h-14 shrink-0 flex items-center justify-between px-4 sm:px-6 border-b border-[#2A2B30]">
        <button
          type="button"
          onClick={onBackToChart}
          className="font-display font-bold text-base tracking-tight text-white whitespace-nowrap shrink-0"
        >
          ChartVista
        </button>

        <button
          type="button"
          onClick={onBackToChart}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A2B30] hover:bg-[#1C1D22] text-xs font-medium text-[#D1D4DC] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Chart</span>
        </button>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8 sm:py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Editorial Overview */}
          <section className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#60A5FA]">
                Trader Account · Cloud Workspace
              </p>
              <h1 className="font-display font-bold text-2xl sm:text-4xl text-white tracking-tight text-balance leading-tight">
                Sign in or register to publish setups, sync watchlists, and journal every trade.
              </h1>
              <p className="text-sm text-[#9BA1AE] leading-relaxed max-w-xl">
                Connect with Google or create an email trader account to save watchlists across sessions, publish chart analyses to the community feed, and track entry-to-exit execution.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#2A2B30]">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Globe className="w-4 h-4 text-[#2962FF]" />
                  <span>Publish Community Posts</span>
                </div>
                <p className="text-xs text-[#8A8D98] leading-relaxed">
                  Share directional bias, entry, target, and stop levels directly from your active chart.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <BookOpen className="w-4 h-4 text-[#089981]" />
                  <span>Cloud Trade Journal</span>
                </div>
                <p className="text-xs text-[#8A8D98] leading-relaxed">
                  Log closed paper trades and jump straight back into bar replay on any setup.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Layers className="w-4 h-4 text-[#60A5FA]" />
                  <span>Synced Watchlist & Defaults</span>
                </div>
                <p className="text-xs text-[#8A8D98] leading-relaxed">
                  Keep your tracked instruments and preferred timeframe ready whenever you return.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <ShieldCheck className="w-4 h-4 text-[#089981]" />
                  <span>Private Profile Isolation</span>
                </div>
                <p className="text-xs text-[#8A8D98] leading-relaxed">
                  Your email and journal entries remain visible strictly to your authenticated account.
                </p>
              </div>
            </div>
          </section>

          {/* Right Single-Elevation Auth Panel */}
          <section className="lg:col-span-5">
            <div className="rounded-xl border border-[#2A2B30] bg-[#1C1D22] p-5 sm:p-7 space-y-4">
              {/* Login / Register Toggle */}
              <div
                className="grid grid-cols-2 rounded-lg bg-[#131315] border border-[#2A2B30] p-1 gap-1"
                role="tablist"
                aria-label="Account authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setLocalError(null);
                  }}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-[#2962FF] text-white'
                      : 'text-[#8A8D98] hover:text-white'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setLocalError(null);
                  }}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-[#2962FF] text-white'
                      : 'text-[#8A8D98] hover:text-white'
                  }`}
                >
                  Register
                </button>
              </div>

              <div className="space-y-1">
                <h2 className="font-display font-semibold text-xl text-white">
                  {mode === 'login' ? 'Login to ChartVista' : 'Create Trader Account'}
                </h2>
                <p className="text-xs text-[#9BA1AE]">
                  {mode === 'login'
                    ? 'Sign in with email & password or 1-click Google.'
                    : 'Register with email & password or continue with Google.'}
                </p>
              </div>

              {displayedError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#F23645]/40 bg-[#F23645]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                >
                  {displayedError}
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  className="rounded-lg border border-[#089981]/40 bg-[#089981]/10 px-3.5 py-2.5 text-xs text-[#6EE7B7]"
                >
                  {infoMessage}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'register' && (
                  <div className="space-y-1">
                    <label htmlFor="auth-name" className="block text-[11px] font-medium text-[#9BA1AE]">
                      Trader Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex Trader"
                      autoComplete="name"
                      className="w-full px-3 py-2 rounded-lg bg-[#131315] border border-[#2A2B30] focus:border-[#2962FF] focus:outline-none text-xs text-white"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="auth-email" className="block text-[11px] font-medium text-[#9BA1AE]">
                    Email Address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="trader@example.com"
                    autoComplete="email"
                    className="w-full px-3 py-2 rounded-lg bg-[#131315] border border-[#2A2B30] focus:border-[#2962FF] focus:outline-none text-xs text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-password" className="block text-[11px] font-medium text-[#9BA1AE]">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full px-3 py-2 rounded-lg bg-[#131315] border border-[#2A2B30] focus:border-[#2962FF] focus:outline-none text-xs text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2962FF] hover:bg-[#1E53E5] disabled:opacity-60 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {loading
                      ? 'Please wait...'
                      : mode === 'login'
                        ? 'Login with Email'
                        : 'Create Account'}
                  </span>
                </button>
              </form>

              <div className="flex items-center gap-2 text-[11px] text-[#8A8D98]">
                <div className="flex-1 h-px bg-[#2A2B30]" />
                <span>or</span>
                <div className="flex-1 h-px bg-[#2A2B30]" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={onGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg bg-white text-[#131315] hover:bg-slate-100 disabled:opacity-60 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#131315]" />
                ) : (
                  <GoogleIcon />
                )}
                <span>Continue with Google</span>
              </button>

              <button
                type="button"
                onClick={onBackToChart}
                className="w-full px-4 py-2 rounded-lg border border-[#2A2B30] hover:bg-[#232429] text-xs font-medium text-[#D1D4DC] transition-colors whitespace-nowrap"
              >
                Continue as Guest to Chart
              </button>

              <div className="pt-3 border-t border-[#2A2B30] flex items-center gap-2 text-[11px] text-[#8A8D98]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#089981] shrink-0" />
                <span>Free charting access with optional cloud sync.</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
