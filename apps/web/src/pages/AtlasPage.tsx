import {
  EMPTY_FILTERS,
  decodeShareState,
  parseDateString,
  resolveLocalized,
} from '@atlas/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { EventDetailPanel } from '../components/detail/EventDetailPanel';
import { RouteDetailPanel } from '../components/detail/RouteDetailPanel';
import { Legend } from '../components/layout/Legend';
import { ShareButton } from '../components/layout/ShareButton';
import { ShareToast } from '../components/layout/ShareToast';
import { Timeline } from '../components/timeline/Timeline';
import { StoryPanel } from '../components/story/StoryPanel';
import { MapCanvas } from '../components/map/MapCanvas';
import { BasemapToggle } from '../components/map/BasemapToggle';
import { useAtlasStore } from '../stores/useAtlasStore';
import { LanguageToggle } from '../components/layout/LanguageToggle';
import { membershipEnabled } from '../data/membership';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useI18n } from '../hooks/useI18n';

export function AtlasPage() {
  const { atlasId } = useParams<{ atlasId: string }>();
  const [searchParams] = useSearchParams();
  const dataset = useAtlasStore((state) => state.dataset);
  const loading = useAtlasStore((state) => state.loading);
  const error = useAtlasStore((state) => state.error);
  const loadAtlas = useAtlasStore((state) => state.loadAtlas);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const requestView = useAtlasStore((state) => state.requestView);
  const pause = useAtlasStore((state) => state.pause);
  const setLocale = useAtlasStore((state) => state.setLocale);
  const setActiveEntities = useAtlasStore((state) => state.setActiveEntities);
  const selectRoute = useAtlasStore((state) => state.selectRoute);
  const setShowRegionLabels = useAtlasStore((state) => state.setShowRegionLabels);
  const setShowAdminBoundaries = useAtlasStore((state) => state.setShowAdminBoundaries);
  const setShowTerritories = useAtlasStore((state) => state.setShowTerritories);
  const setFilters = useAtlasStore((state) => state.setFilters);
  const basemap = useAtlasStore((state) => state.basemap);
  const { locale, t } = useI18n();

  const appliedShareRef = useRef(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [storyMode, setStoryMode] = useState(false);

  useEffect(() => {
    setStoryMode(false);
  }, [atlasId]);

  useEffect(() => {
    if (atlasId) void loadAtlas(atlasId);
  }, [atlasId, loadAtlas]);

  useEffect(() => {
    appliedShareRef.current = false;
  }, [atlasId, dataset]);

  useEffect(() => {
    if (!dataset || appliedShareRef.current) return;
    appliedShareRef.current = true;

    const state = decodeShareState(searchParams);
    if (!state) return;

    pause();
    if (state.locale) setLocale(state.locale);
    if (state.regionLabels !== undefined) setShowRegionLabels(state.regionLabels);
    if (state.adminBoundaries !== undefined) setShowAdminBoundaries(state.adminBoundaries);
    if (state.territories !== undefined) setShowTerritories(state.territories);
    if (state.entities) setActiveEntities(state.entities);
    if (state.categories || state.regions || state.from || state.to) {
      setFilters({
        ...EMPTY_FILTERS,
        categories: state.categories ?? [],
        regionIds: state.regions ?? [],
        from: state.from,
        to: state.to,
      });
    }
    if (state.time) setCurrentTime(parseDateString(state.time));
    if (state.eventId && dataset.eventsById.has(state.eventId)) {
      selectEvent(state.eventId);
    }
    if (
      state.route &&
      dataset.routes.some(
        (route) =>
          route.properties.entityId === state.route!.entityId &&
          route.properties.order === state.route!.order,
      )
    ) {
      selectRoute(state.route);
    }
    if (state.view) requestView(state.view);
  }, [
    dataset,
    searchParams,
    pause,
    setLocale,
    setActiveEntities,
    setFilters,
    setCurrentTime,
    selectEvent,
    selectRoute,
    setShowRegionLabels,
    setShowAdminBoundaries,
    setShowTerritories,
    requestView,
  ]);

  const manifest = dataset && dataset.manifest.id === atlasId ? dataset.manifest : null;
  const metaTitle = manifest
    ? `${resolveLocalized(manifest.title, locale)} · 史迹时空`
    : undefined;
  const metaDescription = manifest?.description
    ? resolveLocalized(manifest.description, locale)
        .replace(/[>`]/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, 120)
    : undefined;
  const metaImage = manifest?.cover
    ? `/data/atlases/${manifest.id}/${manifest.cover}`
    : undefined;
  useDocumentMeta({
    title: metaTitle,
    description: metaDescription,
    image: metaImage,
  });

  const storyAvailable = manifest?.id === 'long-march';
  const modeTabs = storyAvailable ? (
    <StoryModeTabs
      mode={storyMode ? 'voice' : 'text'}
      onChange={(next) => {
        pause();
        setStoryMode(next === 'voice');
      }}
    />
  ) : undefined;

  return (
    <div
      id="main-content"
      tabIndex={-1}
      className="atlas-viewport relative w-full overflow-hidden bg-ink outline-none"
    >
      <MapCanvas />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-30">
        <div className="pointer-events-auto border-b border-ink/10 bg-parchment/95 px-4 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] shadow-sm backdrop-blur md:px-6 md:py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:flex-nowrap">
            <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-none">
              <Link
                to="/"
                className="shrink-0 rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
              >
                {t('nav.backToAtlases')}
              </Link>
              <div className="min-w-0 flex-1 md:flex-none">
                <h1 className="truncate font-serif text-lg font-semibold tracking-wider text-ink">
                  {manifest ? resolveLocalized(manifest.title, locale) : t('common.loading')}
                </h1>
                {manifest?.subtitle ? (
                  <p className="truncate text-[11px] tracking-wider text-ink-soft/70">
                    {resolveLocalized(manifest.subtitle, locale)}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex w-full items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2 md:ml-auto md:w-auto md:overflow-visible md:pb-0">
              <Link
                to="/search"
                className="shrink-0 rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
              >
                {t('nav.search')}
              </Link>
              {membershipEnabled ? (
                <Link
                  to="/membership"
                  className="hidden shrink-0 rounded-full border border-cinnabar/30 px-3 py-1.5 text-xs text-cinnabar transition hover:bg-cinnabar hover:text-parchment sm:inline-flex"
                >
                  {t('nav.membership')}
                </Link>
              ) : null}
              <div className="shrink-0">
                <BasemapToggle />
              </div>
              <div className="shrink-0">
                <LanguageToggle />
              </div>
              <ShareButton />
              <button
                type="button"
                onClick={() => setFiltersOpen(true)}
                className="shrink-0 rounded-full border border-ink/10 px-3 py-1.5 text-xs text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar md:hidden"
              >
                {t('atlas.filters')}
              </button>
              <div className="hidden text-right text-[11px] leading-5 text-ink-soft/60 md:block">
                {t(
                  basemap === 'satellite'
                    ? 'atlas.mapAttribution.satellite'
                    : 'atlas.mapAttribution',
                )}
                <br />
                {t('atlas.draft')}
              </div>
            </div>
          </div>
        </div>
      </header>

      <Legend className="absolute left-4 top-24 z-20 hidden max-h-[calc(100vh-16rem)] w-64 overflow-y-auto md:block" />

      {manifest ? (
        storyMode && storyAvailable ? (
          <StoryPanel
            tabs={modeTabs}
            onClose={() => {
              setStoryMode(false);
              pause();
            }}
          />
        ) : (
          <Timeline tabs={modeTabs} />
        )
      ) : null}

      <EventDetailPanel />
      <RouteDetailPanel />

      {filtersOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 p-4 pt-20 md:hidden"
          onClick={() => setFiltersOpen(false)}
        >
          <div className="w-full max-w-sm" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                aria-label={t('nav.closeFilters')}
                onClick={() => setFiltersOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full bg-parchment text-ink-soft shadow"
              >
                ✕
              </button>
            </div>
            <Legend className="max-h-[75vh] overflow-y-auto" />
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="absolute inset-0 z-40 grid place-items-center bg-parchment/85 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-cinnabar/30 border-t-cinnabar" />
            <p className="text-sm tracking-widest text-ink-soft">{t('atlas.loading')}</p>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-0 z-50 grid place-items-center bg-parchment p-6">
          <div className="max-w-lg rounded-2xl border border-cinnabar/30 bg-parchment p-6 shadow-panel">
            <h2 className="font-serif text-xl text-cinnabar">{t('atlas.errorTitle')}</h2>
            <p className="mt-3 break-words text-sm leading-6 text-ink-soft">{error}</p>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => atlasId && void loadAtlas(atlasId)}
                className="rounded-full bg-cinnabar px-4 py-2 text-sm text-parchment transition hover:bg-cinnabar/90"
              >
                {t('nav.retry')}
              </button>
              <Link
                to="/"
                className="rounded-full border border-ink/15 px-4 py-2 text-sm text-ink-soft transition hover:border-cinnabar/40 hover:text-cinnabar"
              >
                {t('atlas.backToGallery')}
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      <ShareToast />
    </div>
  );
}

/** 底部进度栏上方的凸起模式切换：文字（时间轴）/ 语音（讲解）。 */
function StoryModeTabs({
  mode,
  onChange,
}: {
  mode: 'text' | 'voice';
  onChange: (mode: 'text' | 'voice') => void;
}) {
  const { t } = useI18n();
  const tabs = [
    { id: 'text' as const, label: t('story.tab.text') },
    { id: 'voice' as const, label: t('story.tab.voice') },
  ];
  const activeIndex = mode === 'voice' ? 1 : 0;
  return (
    <div
      role="tablist"
      aria-label={t('story.enter')}
      className="relative inline-flex rounded-full bg-parchment-deep p-1"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-1 left-1 top-1 w-12 rounded-full bg-cinnabar shadow-[0_2px_8px_rgba(140,47,36,0.32)] transition-transform duration-300 ease-out motion-reduce:transition-none sm:w-16"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
      />
      {tabs.map((tab) => {
        const active = mode === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 w-12 rounded-full py-1 text-[10px] transition-colors duration-200 sm:w-16 sm:text-[11px] ${
              active ? 'text-parchment' : 'text-ink-soft/70 hover:text-cinnabar'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
