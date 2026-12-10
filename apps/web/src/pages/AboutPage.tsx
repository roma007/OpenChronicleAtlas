import { useEffect } from 'react';
import { dataUrl } from '../data/client';
import { Link } from 'react-router-dom';
import { LanguageToggle } from '../components/layout/LanguageToggle';
import { useI18n } from '../hooks/useI18n';
import { useAtlasStore } from '../stores/useAtlasStore';
import { SITE_ICP, SITE_PSB } from '../config/site';

export function AboutPage() {
  const { t } = useI18n();
  const dataVersion = useAtlasStore((state) => state.dataVersion);
  const loadIndex = useAtlasStore((state) => state.loadIndex);

  useEffect(() => {
    void loadIndex();
  }, [loadIndex]);

  return (
    <div className="min-h-full bg-parchment">
      <header className="border-b border-ink/10 bg-parchment/90">
        <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
            >
              {t('about.back')}
            </Link>
            <LanguageToggle />
          </div>
          <h1 className="mt-6 font-serif text-3xl font-semibold tracking-wider text-ink">
            {t('about.title')}
          </h1>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl space-y-4 px-5 py-8 text-sm leading-7 text-ink-soft sm:px-8">
        <section className="rounded-2xl border border-ink/10 bg-parchment p-5 shadow-sm">
          <dl className="space-y-2">
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft/60">{t('about.version')}</dt>
              <dd className="font-medium text-ink">{__APP_VERSION__}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-ink-soft/60">{t('about.dataVersion')}</dt>
              <dd className="break-all text-right font-medium text-ink">{dataVersion ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft/60">{t('about.icp')}</dt>
              <dd className="font-medium text-ink">
                <a
                  href={SITE_ICP.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline decoration-ink/20 underline-offset-2 hover:text-cinnabar"
                >
                  {SITE_ICP.number}
                </a>
                {SITE_PSB.number ? (
                  <>
                    <br />
                    <a
                      href={SITE_PSB.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="underline decoration-ink/20 underline-offset-2 hover:text-cinnabar"
                    >
                      {SITE_PSB.number}
                    </a>
                  </>
                ) : null}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft/60">{t('about.dataContract')}</dt>
              <dd className="font-medium text-ink">v1.2.0</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft/60">{t('about.sources')}</dt>
              <dd className="font-medium text-ink">
                <a
                  href={dataUrl('ATTRIBUTION.md')}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-ink/20 underline-offset-2 hover:text-cinnabar"
                >
                  ATTRIBUTION
                </a>
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft/60">{t('about.mapService')}</dt>
              <dd className="font-medium text-ink">AMap</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-ink/10 bg-parchment p-5 shadow-sm">
          <h2 className="font-serif text-lg font-semibold text-ink">{t('about.aiTitle')}</h2>
          <p className="mt-2">{t('about.aiBody')}</p>
          <p className="mt-2">{t('about.aiCovers')}</p>
          <p className="mt-2">{t('about.aiText')}</p>
          <a
            href={dataUrl('ATTRIBUTION.md')}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-xs text-cinnabar underline underline-offset-2"
          >
            {t('about.aiMore')}
          </a>
        </section>

        <section className="rounded-2xl border border-ink/10 bg-parchment p-5 shadow-sm">
          <h2 className="font-serif text-lg font-semibold text-ink">{t('about.regionsTitle')}</h2>
          <p className="mt-2">{t('about.regionsBody')}</p>
          <a
            href={dataUrl('ATTRIBUTION.md')}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-xs text-cinnabar underline underline-offset-2"
          >
            {t('about.regionsAttribution')}
          </a>
        </section>

        <section className="rounded-2xl border border-ink/10 bg-parchment p-5 shadow-sm">
          <h2 className="font-serif text-lg font-semibold text-ink">{t('about.repo')}</h2>
          <div className="mt-2 flex flex-wrap gap-3 text-xs">
            <a
              className="text-cinnabar underline underline-offset-2"
              href="https://www.openapp.asia/products/openchronicle-atlas/"
              target="_blank"
              rel="noreferrer noopener"
            >
              www.openapp.asia
            </a>
            <Link className="text-cinnabar underline underline-offset-2" to="/privacy">
              {t('privacy.link')}
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
