import type { RouteCurveStrength } from '@atlas/shared';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';

const OPTIONS: Array<{ value: RouteCurveStrength; label: 'map.routeCurve.off' | 'map.routeCurve.light' | 'map.routeCurve.medium' | 'map.routeCurve.strong' }> = [
  { value: 'off', label: 'map.routeCurve.off' },
  { value: 'light', label: 'map.routeCurve.light' },
  { value: 'medium', label: 'map.routeCurve.medium' },
  { value: 'strong', label: 'map.routeCurve.strong' },
];

/** 临时设置：比较路线弧化强度；确认后移除。 */
export function RouteCurveToggle() {
  const { t } = useI18n();
  const routeCurve = useAtlasStore((state) => state.routeCurve);
  const setRouteCurve = useAtlasStore((state) => state.setRouteCurve);

  return (
    <label className="hidden items-center gap-1.5 rounded-full border border-ink/10 px-2.5 py-1 text-[11px] text-ink-soft sm:flex">
      <span className="shrink-0">{t('map.routeCurve')}</span>
      <select
        aria-label={t('map.routeCurve')}
        value={routeCurve}
        onChange={(event) => setRouteCurve(event.target.value as RouteCurveStrength)}
        className="rounded-full border-0 bg-transparent py-0.5 text-[11px] text-ink outline-none"
      >
        {OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
    </label>
  );
}
