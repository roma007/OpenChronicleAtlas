import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LanguageToggle } from '../components/layout/LanguageToggle';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useI18n } from '../hooks/useI18n';
import {
  APP_GALLERY,
  APP_STORE,
  MIN_IOS_VERSION,
  OFFICIAL_PRODUCT_URL,
} from '../config/downloads';
import { detectPlatform, type PlatformId } from '../lib/platform';

const ctaClass =
  'inline-flex items-center justify-center rounded-full bg-cinnabar px-5 py-2.5 text-sm font-medium text-parchment transition hover:bg-cinnabar/90';
const subCtaClass =
  'inline-flex items-center justify-center rounded-full border border-ink/15 px-5 py-2.5 text-sm text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar';

interface PlatformCardProps {
  highlight: boolean;
  title: string;
  body: string;
  children: ReactNode;
}

function PlatformCard({ highlight, title, body, children }: PlatformCardProps) {
  return (
    <section
      className={`rounded-2xl border bg-parchment p-5 shadow-sm ${
        highlight ? 'border-cinnabar/40 ring-2 ring-cinnabar/15' : 'border-ink/10'
      }`}
    >
      <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-7 text-ink-soft">{body}</p>
      <div className="mt-4 flex flex-wrap gap-3">{children}</div>
    </section>
  );
}

/**
 * 下载页：把「从网页第一次认识这个产品」的人接到 App 上。
 *
 * 三端都能打开这个页面（网页、桌面、Tauri 内），所以：
 * - 桌面浏览器只推荐网页版与手机 App，不推荐桌面安装包；
 * - 桌面 App 内先说明「你已经装好了」，手机入口照常保留；
 * - 安卓明确写清只上架了华为市场，其余用户走官网 APK，避免「搜不到」的差评。
 */
export function DownloadPage() {
  const { t } = useI18n();
  const [platform, setPlatform] = useState<PlatformId>('web');

  useDocumentMeta({
    title: `${t('download.title')} · ${t('app.title')}`,
    description: t('download.lead'),
  });

  useEffect(() => {
    setPlatform(detectPlatform());
  }, []);

  return (
    <div className="min-h-full bg-parchment">
      <header className="border-b border-ink/10 bg-parchment/90">
        <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/"
              className="rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
            >
              {t('download.back')}
            </Link>
            <LanguageToggle />
          </div>
          <h1 className="mt-6 font-serif text-3xl font-semibold tracking-wider text-ink">
            {t('download.title')}
          </h1>
          <p className="mt-3 text-sm leading-7 text-ink-soft">{t('download.lead')}</p>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-3xl space-y-4 px-5 py-8 text-sm leading-7 text-ink-soft sm:px-8"
      >
        {platform === 'desktop' ? (
          <p className="rounded-2xl border border-cinnabar/30 bg-cinnabar/5 p-4 text-ink">
            {t('download.inDesktop')}
          </p>
        ) : null}

        <PlatformCard
          highlight={platform === 'ios'}
          title={t('download.ios.title')}
          body={t('download.ios.body', { version: MIN_IOS_VERSION })}
        >
          <a href={APP_STORE.href} target="_blank" rel="noreferrer noopener" className={ctaClass}>
            {t('download.ios.cta')}
          </a>
        </PlatformCard>

        <PlatformCard
          highlight={platform === 'android'}
          title={t('download.android.title')}
          body={t('download.android.body')}
        >
          <a href={APP_GALLERY.href} target="_blank" rel="noreferrer noopener" className={ctaClass}>
            {t('download.android.cta')}
          </a>
          <a
            href={OFFICIAL_PRODUCT_URL}
            target="_blank"
            rel="noreferrer noopener"
            className={subCtaClass}
          >
            {t('download.android.apk')}
          </a>
        </PlatformCard>

        <PlatformCard
          highlight={false}
          title={t('download.desktop.title')}
          body={t('download.desktop.body')}
        >
          <a
            href={OFFICIAL_PRODUCT_URL}
            target="_blank"
            rel="noreferrer noopener"
            className={subCtaClass}
          >
            {t('download.desktop.cta')}
          </a>
        </PlatformCard>

        <PlatformCard
          highlight={platform === 'web'}
          title={t('download.web.title')}
          body={t('download.web.body')}
        >
          <Link to="/" className={subCtaClass}>
            {t('download.web.cta')}
          </Link>
        </PlatformCard>

        <p className="px-1 text-xs leading-6 text-ink-soft/70">{t('download.memberNote')}</p>
      </main>
    </div>
  );
}
