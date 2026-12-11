import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useI18n } from '../../hooks/useI18n';

/**
 * 语音付费墙（网页 / 桌面共用同一份构建）。
 *
 * 免费用户播到收费段时弹出：说清「为什么被拦」「开会员能得到什么」「多少钱」，
 * 主按钮进会员页，次按钮回地图。
 * 桌面端窗口可能很矮，所以遮罩层自身可滚动，卡片永远能滚到「开通会员」。
 *
 * 必须走 portal：故事面板的卡片用了 `backdrop-blur`，会给 `position: fixed`
 * 造出一个新的包含块，直接渲染会让遮罩只覆盖面板那一小块（实测只剩 162px 高）。
 */
export function VoicePaywall({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();

  const benefits = [
    t('story.paywallBenefitAll'),
    t('story.paywallBenefitNew'),
    t('story.paywallBenefitDevices'),
  ];

  return createPortal(
    <div
      className="pointer-events-auto fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-ink/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('story.membershipTitle')}
      onClick={onClose}
    >
      <div className="flex min-h-full items-center justify-center">
        <div
          className="w-full max-w-sm rounded-2xl border border-ink/10 bg-parchment p-6 shadow-panel"
          onClick={(event) => event.stopPropagation()}
        >
          <p className="text-[10px] tracking-[0.3em] text-cinnabar">
            {t('story.paywallKicker')}
          </p>
          <h2 className="mt-2 font-serif text-xl font-semibold tracking-wider text-ink">
            {t('story.membershipTitle')}
          </h2>
          <p className="mt-3 text-sm leading-6 text-ink-soft">{t('story.membershipBody')}</p>

          <ul className="mt-4 space-y-1.5">
            {benefits.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2 text-[13px] leading-5 text-ink"
              >
                <span aria-hidden="true" className="text-cinnabar">
                  ✓
                </span>
                <span className="flex-1">{benefit}</span>
              </li>
            ))}
          </ul>

          <p className="mt-4 text-[15px] font-semibold text-cinnabar">
            {t('story.paywallPrice')}
          </p>

          <Link
            to="/membership"
            onClick={onClose}
            className="mt-4 block w-full rounded-full bg-cinnabar px-4 py-2.5 text-center text-[15px] font-medium text-parchment transition hover:bg-cinnabar/90"
          >
            {t('story.paywallCta')}
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="mt-2 w-full rounded-full border border-ink/15 px-4 py-2 text-sm text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
          >
            {t('story.membershipClose')}
          </button>

          <p className="mt-3 text-[11px] leading-4 text-ink-soft/70">{t('story.paywallNote')}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
