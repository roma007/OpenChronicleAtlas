import { Link } from 'react-router-dom';
import { useI18n } from '../../hooks/useI18n';

/**
 * 会员付费墙占位。
 *
 * 支付/登录接入前先只做“内容已锁定”的明确反馈；
 * 后续在这里接会员状态、月/年计划和 Apple/华为内购。
 */
export function VoicePaywall({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 grid place-items-center bg-ink/45 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={t('story.membershipTitle')}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-ink/10 bg-parchment p-6 shadow-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-[10px] tracking-[0.3em] text-cinnabar">
          {t('story.aiVoice')}
        </p>
        <h2 className="mt-2 font-serif text-xl font-semibold tracking-wider text-ink">
          {t('story.membershipTitle')}
        </h2>
        <p className="mt-3 text-sm leading-6 text-ink-soft">
          {t('story.membershipBody')}
        </p>
        <Link
          to="/membership"
          className="mt-5 block w-full rounded-full bg-cinnabar px-4 py-2 text-center text-sm text-parchment transition hover:bg-cinnabar/90"
        >
          {t('nav.membership')}
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="mt-2 w-full rounded-full border border-ink/15 px-4 py-2 text-sm text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
        >
          {t('story.membershipClose')}
        </button>
      </div>
    </div>
  );
}
