import { MEMBERSHIP_PLANS } from '@atlas/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { LanguageToggle } from '../components/layout/LanguageToggle';
import { membershipEnabled } from '../data/membership';
import { useI18n } from '../hooks/useI18n';
import { useMembershipStore } from '../stores/useMembershipStore';
import { signInWithApple } from '../lib/appleSignIn';

function formatExpiry(value: string | undefined, dateLocale: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(dateLocale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function MembershipPage() {
  const { t, dateLocale } = useI18n();
  const user = useMembershipStore((state) => state.user);
  const membership = useMembershipStore((state) => state.membership);
  const loading = useMembershipStore((state) => state.loading);
  const initialized = useMembershipStore((state) => state.initialized);
  const error = useMembershipStore((state) => state.error);
  const refresh = useMembershipStore((state) => state.refresh);
  const loginDev = useMembershipStore((state) => state.loginDev);
  const loginApple = useMembershipStore((state) => state.loginApple);
  const loginWithLinkCode = useMembershipStore((state) => state.loginWithLinkCode);
  const createLinkCode = useMembershipStore((state) => state.createLinkCode);
  const logout = useMembershipStore((state) => state.logout);

  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [appleBusy, setAppleBusy] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [linkExpires, setLinkExpires] = useState<string | null>(null);
  const [linkMessage, setLinkMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (membershipEnabled && !initialized) void refresh();
  }, [initialized, refresh]);

  const active = membership.status === 'active' || membership.status === 'grace';
  const statusLabel = active
    ? t('member.status.active')
    : membership.status === 'expired'
      ? t('member.status.expired')
      : t('member.status.none');

  const handleLinkLogin = async () => {
    const code = linkInput.trim().toUpperCase();
    if (!code || linkBusy) return;
    setLinkBusy(true);
    setFormError(null);
    try {
      await loginWithLinkCode(code);
      setLinkInput('');
    } catch (linkError) {
      setFormError(linkError instanceof Error ? linkError.message : t('member.linkError'));
    } finally {
      setLinkBusy(false);
    }
  };

  const handleGenerateLink = async () => {
    if (linkBusy) return;
    setLinkBusy(true);
    setLinkMessage(null);
    try {
      const result = await createLinkCode();
      setLinkCode(result.code);
      setLinkExpires(result.expiresAt);
    } catch (linkError) {
      setLinkMessage(linkError instanceof Error ? linkError.message : t('member.linkError'));
    } finally {
      setLinkBusy(false);
    }
  };

  const handleAppleLogin = async () => {
    if (appleBusy) return;
    setAppleBusy(true);
    setFormError(null);
    try {
      const code = await signInWithApple();
      await loginApple(code);
    } catch (appleError) {
      setFormError(appleError instanceof Error ? appleError.message : t('member.appleError'));
    } finally {
      setAppleBusy(false);
    }
  };

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    if (!phone.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await loginDev(phone.trim());
      setPhone('');
    } catch (loginError) {
      setFormError(loginError instanceof Error ? loginError.message : t('member.error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-parchment">
      <header className="border-b border-ink/10 bg-parchment/90">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-5 py-6 sm:px-8">
          <Link
            to="/"
            className="rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
          >
            {t('member.back')}
          </Link>
          <LanguageToggle />
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <p className="text-[10px] tracking-[0.35em] text-cinnabar">OPENCHRONICLE ATLAS</p>
        <h1 className="mt-2 font-serif text-3xl font-semibold tracking-wider text-ink">
          {t('member.title')}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">{t('member.subtitle')}</p>

        {!membershipEnabled ? (
          <div className="mt-8 rounded-2xl border border-ink/10 bg-parchment-deep/40 p-6 text-sm text-ink-soft">
            {t('member.webPurchaseOnly')}
          </div>
        ) : null}

        {error ? (
          <p className="mt-6 rounded-xl border border-cinnabar/30 bg-cinnabar/5 px-4 py-3 text-sm text-cinnabar">
            {error}
          </p>
        ) : null}

        {!initialized || loading ? (
          <p className="mt-8 text-sm tracking-wider text-ink-soft">{t('member.loading')}</p>
        ) : null}

        {initialized && !user ? (
          <section className="mt-8 rounded-2xl border border-ink/10 bg-parchment/80 p-6 shadow-sm">
            <h2 className="font-serif text-xl text-ink">{t('member.loginTitle')}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">{t('member.loginHint')}</p>
            {import.meta.env.DEV && membershipEnabled ? (
              <>
                <p className="mt-3 text-xs text-ink-soft/70">{t('member.devHint')}</p>
                <form onSubmit={handleLogin} className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <label className="sr-only" htmlFor="member-phone">
                    {t('member.phone')}
                  </label>
                  <input
                    id="member-phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder={t('member.phonePlaceholder')}
                    inputMode="tel"
                    className="min-w-0 flex-1 rounded-xl border border-ink/15 bg-parchment px-4 py-2.5 text-sm text-ink outline-none transition focus:border-cinnabar/50"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !phone.trim()}
                    className="rounded-xl bg-cinnabar px-5 py-2.5 text-sm text-parchment transition hover:bg-cinnabar/90 disabled:opacity-40"
                  >
                    {t('member.devLogin')}
                  </button>
                </form>
                {formError ? (
                  <p className="mt-3 text-xs text-cinnabar">{formError}</p>
                ) : null}
              </>
            ) : null}
            <div className="mt-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => void handleAppleLogin()}
                disabled={appleBusy}
                className="flex items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-parchment transition hover:bg-ink/90 disabled:opacity-60"
              >
                {appleBusy ? t('member.appleSigningIn') : t('member.appleLogin')}
              </button>
              <p className="text-xs leading-5 text-ink-soft/80">{t('member.webPurchaseOnly')}</p>
              {formError ? <p className="text-xs text-cinnabar">{formError}</p> : null}

              <div className="mt-2 border-t border-ink/10 pt-4">
                <p className="text-sm text-ink-soft">{t('member.linkLoginHint')}</p>
                <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                  <input
                    value={linkInput}
                    onChange={(event) => setLinkInput(event.target.value.toUpperCase())}
                    placeholder={t('member.linkInputPlaceholder')}
                    autoCapitalize="characters"
                    className="min-w-0 flex-1 rounded-xl border border-ink/15 bg-parchment px-4 py-2.5 text-sm tracking-widest text-ink outline-none transition focus:border-cinnabar/50"
                  />
                  <button
                    type="button"
                    onClick={() => void handleLinkLogin()}
                    disabled={linkBusy || !linkInput.trim()}
                    className="rounded-xl border border-cinnabar/40 px-5 py-2.5 text-sm text-cinnabar transition hover:bg-cinnabar/5 disabled:opacity-40"
                  >
                    {linkBusy ? t('member.linkMerging') : t('member.linkLogin')}
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {initialized && user ? (
          <>
            <section className="mt-8 rounded-2xl border border-ink/10 bg-parchment/80 p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-ink-soft">
                    {user.displayName || user.phoneMasked || user.email}
                  </p>
                  <p className={`mt-2 font-serif text-2xl ${active ? 'text-cinnabar' : 'text-ink'}`}>
                    {statusLabel}
                  </p>
                  {active && membership.expiresAt ? (
                    <p className="mt-1 text-sm text-ink-soft">
                      {t('member.expiresAt', {
                        date: formatExpiry(membership.expiresAt, dateLocale),
                      })}
                    </p>
                  ) : null}
                  {active ? (
                    <p className="mt-1 text-xs text-ink-soft/70">
                      {membership.autoRenew ? t('member.autoRenew') : t('member.manualRenew')}
                    </p>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void refresh()}
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
                  >
                    {t('member.refresh')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="rounded-full border border-ink/15 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
                  >
                    {t('member.logout')}
                  </button>
                </div>
              </div>
            </section>

            <section className="mt-6">
              <h2 className="font-serif text-lg text-ink">{t('member.benefits')}</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                <li className="rounded-xl border border-ink/10 bg-parchment/70 px-4 py-3 text-sm text-ink-soft">
                  {t('member.benefit.voice')}
                </li>
                <li className="rounded-xl border border-ink/10 bg-parchment/70 px-4 py-3 text-sm text-ink-soft">
                  {t('member.benefit.future')}
                </li>
              </ul>
            </section>

            <section className="mt-8 rounded-2xl border border-ink/10 bg-parchment/60 p-6">
              <h2 className="font-serif text-lg text-ink">{t('member.linkTitle')}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{t('member.linkHint')}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleGenerateLink()}
                  disabled={linkBusy}
                  className="rounded-xl border border-ink/20 px-4 py-2 text-sm text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar disabled:opacity-40"
                >
                  {linkBusy && !linkCode ? t('member.linkPending') : t('member.linkGenerate')}
                </button>
                {linkCode ? (
                  <span className="select-all font-mono text-2xl tracking-[0.3em] text-cinnabar">
                    {linkCode}
                  </span>
                ) : null}
              </div>
              {linkExpires ? (
                <p className="mt-2 text-xs text-ink-soft/80">
                  {t('member.linkExpires', { time: new Date(linkExpires).toLocaleTimeString() })}
                </p>
              ) : null}
              {linkMessage ? <p className="mt-2 text-xs text-cinnabar">{linkMessage}</p> : null}
            </section>
          </>
        ) : null}

        <section className="mt-8">
          <h2 className="font-serif text-lg text-ink">{t('member.plans')}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {[MEMBERSHIP_PLANS.monthly, MEMBERSHIP_PLANS.yearly].map((plan) => (
              <div
                key={plan.id}
                className="rounded-2xl border border-ink/10 bg-parchment/80 p-5 shadow-sm"
              >
                <p className="font-serif text-lg text-ink">
                  {plan.id === 'monthly' ? t('member.plan.monthly') : t('member.plan.yearly')}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  {t('member.plan.days', { days: plan.durationDays })}
                </p>
                <button
                  type="button"
                  disabled
                  className="mt-4 w-full rounded-full border border-ink/15 px-4 py-2 text-sm text-ink-soft/60"
                >
                  {t('member.webOnlyShort')}
                </button>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-12 flex flex-wrap gap-4 text-xs text-ink-soft/70">
          <Link className="underline underline-offset-2 hover:text-cinnabar" to="/privacy">
            {t('privacy.link')}
          </Link>
          <Link className="underline underline-offset-2 hover:text-cinnabar" to="/about">
            {t('about.link')}
          </Link>
        </footer>
      </main>
    </div>
  );
}
