import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Mail,
  Phone,
  Sparkles,
} from 'lucide-react';
import { GooodStuffLogo } from '../components/Brand';
import { useAppStore } from '../store/AppStoreContext';

function validateLoginContact(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'Please enter your email or Thai phone number.';
  }
  if (trimmed.includes('@')) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    return emailPattern.test(trimmed)
      ? null
      : 'Please enter a valid email address (e.g. panisara@goooodstuff.th).';
  }
  const phoneAllowedPattern = /^[+\d\s\-()]+$/;
  const digitCount = trimmed.replace(/\D/g, '').length;
  if (phoneAllowedPattern.test(trimmed) && digitCount >= 8) {
    return null;
  }
  return 'Enter a valid email or Thai phone number (at least 8 digits).';
}

export function LoginPage() {
  const navigate = useNavigate();
  const { loginUser, clearToast } = useAppStore();

  useEffect(() => {
    clearToast();
  }, [clearToast]);

  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);

  const looksLikePhone =
    contact.trim().length > 0 &&
    !contact.includes('@') &&
    /^[+\d]/.test(contact.trim());

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validationError = validateLoginContact(contact);
    if (validationError) {
      setError(validationError);
      return;
    }

    loginUser(contact.trim());
    navigate('/discover', { replace: true });
  };

  const handleDemoSignIn = () => {
    loginUser();
    navigate('/discover', { replace: true });
  };

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-background">
      {/* Header */}
      <header className="relative flex shrink-0 items-center justify-center px-5 pb-2 pt-5">
        <Link
          to="/"
          aria-label="Back to welcome"
          className="absolute left-5 flex h-10 w-10 items-center justify-center rounded-full bg-secondary/85 text-foreground transition hover:bg-secondary active:scale-95"
        >
          <ArrowLeft size={19} strokeWidth={2.2} aria-hidden="true" />
        </Link>

        <GooodStuffLogo color="brand" size="sm" />
      </header>

      {/* Scrollable body */}
      <div className="flex flex-1 flex-col overflow-y-auto px-6 pb-8 pt-5">
        <div>
          <h1 className="gs-title text-[40px] leading-[1.02] text-foreground">
            Welcome back
          </h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
            Log in to jump right back into Bangkok.
          </p>
        </div>

        {/* Login form */}
        <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-4">
          <div>
            <label
              htmlFor="login-contact"
              className="mb-2 block text-[13px] font-bold tracking-tight text-foreground"
            >
              Email or Thai phone number
            </label>
            <div className="relative">
              {looksLikePhone ? (
                <Phone
                  size={17}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
              ) : (
                <Mail
                  size={17}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
              )}
              <input
                id="login-contact"
                type="text"
                inputMode="email"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="panisara@goooodstuff.th or 081-234-5678"
                autoComplete="username"
                autoFocus
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-contact-error' : undefined}
                className={`h-13.5 w-full rounded-2xl border bg-white pl-11 pr-4 text-[15px] font-medium text-foreground placeholder:text-muted-foreground/75 transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-secondary disabled:text-muted-foreground ${
                  error
                    ? 'border-destructive focus:border-destructive focus:ring-destructive/15'
                    : 'border-border focus:border-[var(--ink)] focus:ring-[var(--ink)]/10'
                }`}
              />
            </div>

            {error && (
              <p
                id="login-contact-error"
                role="alert"
                className="mt-1.5 text-[12.5px] font-medium text-destructive"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-2xl bg-secondary/70 px-3.5 py-2.5 text-[12px] leading-snug text-muted-foreground">
            <Sparkles
              size={14}
              strokeWidth={2.2}
              className="mt-0.5 shrink-0 text-[#18a832]"
              aria-hidden="true"
            />
            <span>
              Instant mock sign-in for POC usability testing — no password
              needed.
            </span>
          </div>

          <button
            type="submit"
            className="gs-btn w-full bg-[var(--brand)] text-[var(--brand-foreground)] shadow-[0_6px_20px_-6px_rgba(62,240,72,0.55)] hover:opacity-95"
          >
            <span>Log In</span>
            <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </form>

        {/* Divider */}
        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[12px] font-semibold uppercase tracking-widest text-muted-foreground">
            or
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* 1-Tap Demo Sign In */}
        <button
          type="button"
          onClick={handleDemoSignIn}
          className="group flex w-full items-center gap-3.5 rounded-2xl border border-border bg-secondary/60 p-3.5 text-left transition hover:border-[var(--ink)]/30 hover:bg-secondary active:scale-[0.985]"
        >
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[15px] font-bold text-[var(--brand)]">
            P
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card bg-[var(--brand)]"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-bold leading-tight text-foreground">
              Continue as Panisara
            </p>
            <p className="mt-0.5 text-[12px] font-medium text-muted-foreground">
              Demo Explorer · 1-tap instant login
            </p>
          </div>

          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition group-hover:translate-x-0.5"
          >
            <ChevronRight size={16} strokeWidth={2.3} />
          </span>
        </button>

        {/* Footer */}
        <p className="mt-auto pt-8 text-center text-[13.5px] text-muted-foreground">
          New to Goooodstuff?{' '}
          <Link
            to="/onboarding"
            className="inline-flex items-center gap-1 font-bold text-foreground underline decoration-[var(--brand)] decoration-2 underline-offset-4 transition hover:opacity-80"
          >
            <span>Create an account</span>
            <span aria-hidden="true">→</span>
          </Link>
        </p>
      </div>
    </main>
  );
}

export default LoginPage;
