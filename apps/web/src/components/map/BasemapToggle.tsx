import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore, type BasemapMode } from '../../stores/useAtlasStore';

const MODES: Array<{ id: BasemapMode; label: 'atlas.basemap.standard' | 'atlas.basemap.satellite' }> = [
  { id: 'standard', label: 'atlas.basemap.standard' },
  { id: 'satellite', label: 'atlas.basemap.satellite' },
];

/** 底图切换：高德标准矢量 / 高德卫星影像（3D 倾斜）。 */
export function BasemapToggle() {
  const basemap = useAtlasStore((state) => state.basemap);
  const setBasemap = useAtlasStore((state) => state.setBasemap);
  const { t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('atlas.basemap')}
      className="flex items-center rounded-full border border-ink/10 bg-parchment/80 p-0.5"
    >
      {MODES.map((mode) => {
        const active = basemap === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            aria-pressed={active}
            title={mode.id === 'satellite' ? t('atlas.basemap.satelliteHint') : undefined}
            onClick={() => setBasemap(mode.id)}
            className={`rounded-full px-2.5 py-1 text-[11px] transition ${
              active
                ? 'bg-cinnabar text-parchment shadow-sm'
                : 'text-ink-soft hover:text-cinnabar'
            }`}
          >
            {t(mode.label)}
            {mode.id === 'satellite' ? (
              <span className="ml-1 text-[9px] font-semibold opacity-70">3D</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
