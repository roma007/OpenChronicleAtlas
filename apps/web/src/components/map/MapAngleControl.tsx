import { useEffect, useState } from 'react';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import {
  MAX_PITCH,
  clampPitch,
  defaultAngleFor,
  normalizeRotation,
  type MapAngle,
} from '../../map/angle';

const PRESETS = [0, 30, 45, 60] as const;

/**
 * 影像底图的视角控制：罗盘、俯仰滑杆、旋转滑杆、预设与复位。
 * 地图实例由 MapCanvas 传入；控件本身只改视角，不重建地图。
 */
export function MapAngleControl({ map }: { map: any | null }) {
  const { t } = useI18n();
  const angle = useAtlasStore((state) => state.mapAngle);
  const basemap = useAtlasStore((state) => state.basemap);
  const setMapAngle = useAtlasStore((state) => state.setMapAngle);
  const cinematicFollow = useAtlasStore((state) => state.cinematicFollow);
  const cinematicOrbit = useAtlasStore((state) => state.cinematicOrbit);
  const cinematicOrbitSpeed = useAtlasStore((state) => state.cinematicOrbitSpeed);
  const setCinematicFollow = useAtlasStore((state) => state.setCinematicFollow);
  const setCinematicOrbit = useAtlasStore((state) => state.setCinematicOrbit);
  const setCinematicOrbitSpeed = useAtlasStore(
    (state) => state.setCinematicOrbitSpeed,
  );
  const closeCinematic = useAtlasStore((state) => state.closeCinematic);
  const [open, setOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const apply = (next: Partial<MapAngle>) => {
    const merged: MapAngle = {
      pitch: clampPitch(next.pitch ?? angle.pitch),
      rotation: normalizeRotation(next.rotation ?? angle.rotation),
    };
    map?.setPitch(merged.pitch, true);
    map?.setRotation(merged.rotation, true);
    setMapAngle(merged);
  };

  return (
    <div className="pointer-events-auto absolute bottom-52 right-3 z-20 text-ink sm:bottom-56 sm:right-4">
      {open ? (
        <div className="mb-2 w-60 rounded-xl border border-ink/15 bg-parchment/95 p-3 shadow-panel backdrop-blur">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-serif text-sm font-semibold tracking-wider text-ink">
              {t('map.view')}
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => apply(defaultAngleFor(basemap))}
                className="rounded-full border border-ink/10 px-2 py-0.5 text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
              >
                {t('map.reset')}
              </button>
              <button
                type="button"
                aria-label={t('map.collapse')}
                onClick={() => setOpen(false)}
                className="grid h-6 w-6 place-items-center rounded-full border border-ink/10 text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
              >
                ×
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between text-[11px] text-ink-soft">
            <span>{t('map.pitch')}</span>
            <span className="font-mono text-ink">{Math.round(angle.pitch)}°</span>
          </label>
          <input
            type="range"
            min={0}
            max={MAX_PITCH}
            step={1}
            value={angle.pitch}
            aria-label={t('map.pitch')}
            onChange={(event) => apply({ pitch: Number(event.target.value) })}
            className="mt-1 w-full"
            style={{ accentColor: '#8c2f24' }}
          />
          <div className="mt-1 flex gap-1">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={Math.round(angle.pitch) === preset}
                onClick={() => apply({ pitch: preset })}
                className={`flex-1 rounded-md border px-1 py-1 text-[10px] transition ${
                  Math.round(angle.pitch) === preset
                    ? 'border-cinnabar/50 bg-cinnabar/10 text-cinnabar'
                    : 'border-ink/10 text-ink-soft hover:border-cinnabar/40 hover:text-cinnabar'
                }`}
              >
                {preset}°
              </button>
            ))}
          </div>

          <label className="mt-3 flex items-center justify-between text-[11px] text-ink-soft">
            <span>{t('map.rotation')}</span>
            <span className="font-mono text-ink">{Math.round(angle.rotation)}°</span>
          </label>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={angle.rotation}
            aria-label={t('map.rotation')}
            onChange={(event) => apply({ rotation: Number(event.target.value) })}
            className="mt-1 w-full"
            style={{ accentColor: '#8c2f24' }}
          />
          <button
            type="button"
            onClick={() => apply({ rotation: 0 })}
            className="mt-1 w-full rounded-md border border-ink/10 px-2 py-1 text-[10px] text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
          >
            {t('map.north')}
          </button>

          <div className="mt-3 border-t border-ink/10 pt-2">
            <div className="flex items-center justify-between text-[11px] text-ink-soft">
              <span className="flex items-center gap-1">
                {t('map.camera')}
                {cinematicFollow || cinematicOrbit ? (
                  <span className="text-cinnabar" aria-label={t('map.camera.active')}>
                    ●
                  </span>
                ) : null}
              </span>
              {cinematicFollow || cinematicOrbit ? (
                <button
                  type="button"
                  onClick={closeCinematic}
                  className="rounded-full border border-ink/10 px-2 py-0.5 text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
                >
                  {t('map.camera.close')}
                </button>
              ) : null}
            </div>

            <button
              type="button"
              aria-pressed={cinematicFollow}
              onClick={() => setCinematicFollow(!cinematicFollow)}
              className={`mt-1 flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] transition ${
                cinematicFollow
                  ? 'border-cinnabar/40 bg-cinnabar/5 text-ink'
                  : 'border-ink/10 text-ink-soft hover:border-cinnabar/40 hover:text-cinnabar'
              }`}
            >
              <span
                className={`grid h-3.5 w-3.5 place-items-center rounded-[3px] border text-[9px] ${
                  cinematicFollow
                    ? 'border-cinnabar bg-cinnabar text-parchment'
                    : 'border-ink/25'
                }`}
                aria-hidden="true"
              >
                {cinematicFollow ? '✓' : ''}
              </span>
              {t('map.camera.follow')}
            </button>

            <button
              type="button"
              aria-pressed={cinematicOrbit}
              disabled={reducedMotion}
              title={reducedMotion ? t('map.camera.reduced') : undefined}
              onClick={() => setCinematicOrbit(!cinematicOrbit)}
              className={`mt-1 flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] transition disabled:cursor-not-allowed disabled:opacity-50 ${
                cinematicOrbit
                  ? 'border-cinnabar/40 bg-cinnabar/5 text-ink'
                  : 'border-ink/10 text-ink-soft hover:border-cinnabar/40 hover:text-cinnabar'
              }`}
            >
              <span
                className={`grid h-3.5 w-3.5 place-items-center rounded-[3px] border text-[9px] ${
                  cinematicOrbit
                    ? 'border-cinnabar bg-cinnabar text-parchment'
                    : 'border-ink/25'
                }`}
                aria-hidden="true"
              >
                {cinematicOrbit ? '✓' : ''}
              </span>
              {t('map.camera.orbit')}
            </button>

            {cinematicOrbit ? (
              <div className="mt-1 flex gap-1">
                {(
                  [
                    ['slow', 'map.camera.speed.slow'],
                    ['medium', 'map.camera.speed.medium'],
                    ['fast', 'map.camera.speed.fast'],
                  ] as const
                ).map(([speed, key]) => (
                  <button
                    key={speed}
                    type="button"
                    aria-pressed={cinematicOrbitSpeed === speed}
                    onClick={() => setCinematicOrbitSpeed(speed)}
                    className={`flex-1 rounded-md border px-1 py-1 text-[10px] transition ${
                      cinematicOrbitSpeed === speed
                        ? 'border-cinnabar/50 bg-cinnabar/10 text-cinnabar'
                        : 'border-ink/10 text-ink-soft hover:border-cinnabar/40 hover:text-cinnabar'
                    }`}
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            ) : null}

            <p className="mt-1 text-[10px] leading-4 text-ink-soft/65">
              {reducedMotion ? t('map.camera.reduced') : t('map.camera.hint')}
            </p>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        aria-label={t('map.view')}
        onClick={() => setOpen((value) => !value)}
        className="ml-auto flex items-center gap-2 rounded-full border border-ink/15 bg-parchment/95 px-2.5 py-1.5 text-[11px] text-ink-soft shadow-panel backdrop-blur transition hover:border-cinnabar/40 hover:text-cinnabar"
      >
        <span
          className="grid h-6 w-6 place-items-center rounded-full border border-ink/15 bg-parchment text-[10px] font-bold text-cinnabar"
          aria-hidden="true"
        >
          <span
            className="block leading-none transition-transform"
            style={{ transform: `rotate(${angle.rotation}deg)` }}
          >
            ▲
          </span>
        </span>
        <span className="font-mono">{Math.round(angle.pitch)}°</span>
      </button>
    </div>
  );
}
