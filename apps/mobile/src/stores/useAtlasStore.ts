import type {
  AtlasDataset,
  AtlasFilters,
  AtlasSummary,
  AtlasTime,
  Locale,
  SearchIndexFile,
  ShareView,
  Timeline,
} from '@atlas/shared';
import {
  EMPTY_FILTERS,
  clampPitch,
  clampToTimeline,
  datasetDateRange,
  createTimeline,
  defaultAngleFor,
  isDataVersionNewer,
  isRegionDescendant,
  normalizeLocale,
  normalizeRegionSelection,
  normalizeRotation,
  parseStoredAngles,
  ratioToTime,
  serializeAngles,
  stepDays as addDays,
  type MapAngle,
  type MapAngles,
} from '@atlas/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import {
  fetchAtlas,
  fetchAtlasIndex,
  fetchLatestDataVersion,
  fetchSearchIndex,
} from '../data/client';
import {
  clearAtlasCache,
  consumeCacheHit,
  resetCacheHit,
} from '../data/cache';

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;
export type BasemapMode = 'standard' | 'satellite';
export type OrbitSpeed = 'slow' | 'medium' | 'fast';

interface ViewRequest {
  view: ShareView;
  nonce: number;
}

const DEFAULT_ANGLES: MapAngles = {
  standard: defaultAngleFor('standard'),
  satellite: defaultAngleFor('satellite'),
};

const MAP_PREFS_KEY = 'atlas-map-prefs';

function persistMapPreferences(basemap: BasemapMode, mapAngles: MapAngles): void {
  void AsyncStorage.setItem(
    MAP_PREFS_KEY,
    JSON.stringify({
      basemap,
      angles: JSON.parse(serializeAngles(mapAngles)) as MapAngles,
    }),
  ).catch(() => {});
}

interface MobileAtlasState {
  index: AtlasSummary[] | null;
  dataset: AtlasDataset | null;
  loading: boolean;
  error: string | null;

  timeline: Timeline | null;
  currentTime: AtlasTime;
  playing: boolean;
  speed: PlaybackSpeed;
  selectedEventId: string | null;
  bubbleEventId: string | null;

  activeEntityIds: Set<string>;
  filters: AtlasFilters;
  showTerritories: boolean;
  showAdminBoundaries: boolean;
  showRegionLabels: boolean;
  locale: Locale;
  fromCache: boolean;
  mapView: ShareView | null;
  viewRequest: ViewRequest | null;
  /** 底图：高德标准矢量 / 高德卫星影像 */
  basemap: BasemapMode;
  mapAngle: MapAngle;
  mapAngles: MapAngles;
  cinematicFollow: boolean;
  cinematicOrbit: boolean;
  cinematicOrbitSpeed: OrbitSpeed;
  cinematicReturnView: ShareView | null;
  regionFocus: { regionId: string; nonce: number } | null;
  routeFocus: { entityId: string; order: number; nonce: number } | null;
  selectedRoute: { entityId: string; order: number } | null;

  searchIndex: SearchIndexFile | null;
  searchLoading: boolean;
  searchError: string | null;

  dataVersion: string | null;
  dataUpdateAvailable: boolean;

  loadIndex(): Promise<void>;
  loadAtlas(atlasId: string): Promise<void>;
  selectEvent(eventId: string | null): void;
  setBubbleEvent(eventId: string | null): void;
  toggleEntity(entityId: string): void;
  setActiveEntities(ids: string[]): void;
  setLocale(locale: Locale): void;
  hydrateLocale(): Promise<void>;
  clearCache(): Promise<void>;
  setFilters(filters: AtlasFilters): void;
  toggleCategory(category: string): void;
  toggleRegion(regionId: string): void;
  setRegions(regionIds: string[]): void;
  toggleAdminBoundaries(): void;
  toggleTerritories(): void;
  toggleRegionLabels(): void;
  setShowRegionLabels(value: boolean): void;
  setShowAdminBoundaries(value: boolean): void;
  setShowTerritories(value: boolean): void;
  resetFilters(): void;
  setCurrentTime(time: AtlasTime): void;
  seekRatio(ratio: number): void;
  stepDays(days: number): void;
  play(): void;
  pause(): void;
  togglePlay(): void;
  setSpeed(speed: PlaybackSpeed): void;
  setMapView(view: ShareView): void;
  requestView(view: ShareView): void;
  setBasemap(mode: BasemapMode): void;
  setMapAngle(angle: Partial<MapAngle>, persist?: boolean): void;
  hydrateMapPreferences(): Promise<void>;
  setCinematicFollow(enabled: boolean): void;
  setCinematicOrbit(enabled: boolean): void;
  setCinematicOrbitSpeed(speed: OrbitSpeed): void;
  closeCinematic(): void;
  stopCinematic(): void;
  focusRegion(regionId: string): void;
  focusRoute(entityId: string, order: number): void;
  selectRoute(route: { entityId: string; order: number } | null): void;
  loadSearchData(): Promise<void>;
  checkDataUpdate(): Promise<void>;
  applyDataUpdate(): Promise<void>;
}

/**
 * 进度条范围跟随用户筛选出的图层：
 * 取这些图层中路线与事件的最早/最晚日期；没有可用路线与事件时回退到专题 timeRange。
 * 事件即使 `routeEvent: false` 也参与，避免政治、外交事件被进度条裁掉。
 * 不进入图例的背景线（legend: false，如海防线）不参与范围计算。
 */
function timelineForActiveLayers(
  dataset: AtlasDataset,
  activeEntityIds: ReadonlySet<string>,
): Timeline {
  const range = datasetDateRange(dataset.routes, dataset.events, (entityId) => {
    if (!activeEntityIds.has(entityId)) return false;
    const entity = dataset.entitiesById.get(entityId);
    return entity?.extensions?.legend !== false;
  });
  return createTimeline(range ?? dataset.manifest.timeRange);
}

function clampTimeToTimeline(currentTime: AtlasTime, timeline: Timeline): AtlasTime {
  return Math.min(timeline.end, Math.max(timeline.start, currentTime));
}

export const useAtlasStore = create<MobileAtlasState>((set, get) => ({
  index: null,
  dataset: null,
  loading: false,
  error: null,

  timeline: null,
  currentTime: 0,
  playing: false,
  speed: 1,
  selectedEventId: null,
  bubbleEventId: null,

  activeEntityIds: new Set(),
  filters: EMPTY_FILTERS,
  showTerritories: true,
  showAdminBoundaries: true,
  showRegionLabels: true,
  locale: 'zh',
  fromCache: false,
  mapView: null,
  viewRequest: null,
  basemap: 'standard',
  mapAngle: DEFAULT_ANGLES.standard,
  mapAngles: DEFAULT_ANGLES,
  cinematicFollow: false,
  cinematicOrbit: false,
  cinematicOrbitSpeed: 'medium',
  cinematicReturnView: null,
  regionFocus: null,
  routeFocus: null,
  selectedRoute: null,

  searchIndex: null,
  searchLoading: false,
  searchError: null,

  dataVersion: null,
  dataUpdateAvailable: false,

  async loadIndex() {
    if (get().loading || get().index) return;
    set({ loading: true, error: null });
    resetCacheHit();
    try {
      const index = await fetchAtlasIndex();
      set({
        index: index.atlases,
        dataVersion: index.dataVersion ?? null,
        loading: false,
        fromCache: consumeCacheHit(),
      });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
    }
  },

  async loadAtlas(atlasId) {
    set({
      loading: true,
      error: null,
      dataset: null,
      selectedEventId: null,
      bubbleEventId: null,
      playing: false,
      timeline: null,
      filters: EMPTY_FILTERS,
      mapView: null,
      viewRequest: null,
      regionFocus: null,
      routeFocus: null,
      selectedRoute: null,
      fromCache: false,
      showTerritories: true,
      showAdminBoundaries: true,
      showRegionLabels: true,
      cinematicFollow: false,
      cinematicOrbit: false,
      cinematicReturnView: null,
    });
    resetCacheHit();
    try {
      const dataset = await fetchAtlas(atlasId);
      const activeEntityIds = new Set(
        dataset.manifest.entities.map((entity) => entity.id),
      );
      const timeline = timelineForActiveLayers(dataset, activeEntityIds);
      set({
        dataset,
        loading: false,
        activeEntityIds,
        timeline,
        currentTime: timeline.start,
        playing: false,
        fromCache: consumeCacheHit(),
      });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
    }
  },

  selectEvent(eventId) {
    set({
      selectedEventId: eventId,
      ...(eventId ? { selectedRoute: null } : {}),
    });
  },

  setBubbleEvent(eventId) {
    set({ bubbleEventId: eventId });
  },

  setActiveEntities(ids) {
    const dataset = get().dataset;
    if (!dataset) return;
    const valid = new Set(dataset.manifest.entities.map((entity) => entity.id));
    const next = ids.filter((id) => valid.has(id));
    if (next.length === 0) return;
    const activeEntityIds = new Set(next);
    const timeline = timelineForActiveLayers(dataset, activeEntityIds);
    set({
      activeEntityIds,
      timeline,
      currentTime: clampTimeToTimeline(get().currentTime, timeline),
    });
  },

  toggleEntity(entityId) {
    const dataset = get().dataset;
    if (!dataset) return;
    const activeEntityIds = new Set(get().activeEntityIds);
    if (activeEntityIds.has(entityId)) activeEntityIds.delete(entityId);
    else activeEntityIds.add(entityId);
    const timeline = timelineForActiveLayers(dataset, activeEntityIds);
    set({
      activeEntityIds,
      timeline,
      currentTime: clampTimeToTimeline(get().currentTime, timeline),
    });
  },

  setLocale(locale) {
    set({ locale });
    void AsyncStorage.setItem('atlas-locale', locale).catch(() => {});
  },

  async hydrateLocale() {
    try {
      const stored = await AsyncStorage.getItem('atlas-locale');
      if (stored) set({ locale: normalizeLocale(stored) });
    } catch {
      // 读取失败时保持默认中文
    }
  },

  async clearCache() {
    await clearAtlasCache();
    set({ fromCache: false });
  },

  setFilters(filters) {
    const dataset = get().dataset;
    const regionIds = dataset
      ? normalizeRegionSelection(dataset.regionsById, filters.regionIds ?? [])
      : filters.regionIds;
    set({ filters: { ...filters, regionIds } });
  },

  toggleCategory(category) {
    const current = get().filters;
    const categories = current.categories.includes(category)
      ? current.categories.filter((item) => item !== category)
      : [...current.categories, category];
    set({ filters: { ...current, categories } });
  },

  toggleRegion(regionId) {
    const { dataset, filters } = get();
    if (!dataset) return;
    if (!dataset.regionsById.has(regionId)) return;
    const current = normalizeRegionSelection(dataset.regionsById, filters.regionIds ?? []);
    if (current.includes(regionId)) {
      set({ filters: { ...filters, regionIds: current.filter((id) => id !== regionId) } });
      return;
    }
    const next = current.filter(
      (id) => !isRegionDescendant(dataset.regionsById, id, regionId),
    );
    next.push(regionId);
    set({
      filters: {
        ...filters,
        regionIds: normalizeRegionSelection(dataset.regionsById, next),
      },
    });
  },

  setRegions(regionIds) {
    const dataset = get().dataset;
    const next = dataset
      ? normalizeRegionSelection(dataset.regionsById, regionIds)
      : regionIds;
    set({ filters: { ...get().filters, regionIds: next } });
  },

  toggleAdminBoundaries() {
    set({ showAdminBoundaries: !get().showAdminBoundaries });
  },

  toggleTerritories() {
    set({ showTerritories: !get().showTerritories });
  },

  toggleRegionLabels() {
    set({ showRegionLabels: !get().showRegionLabels });
  },

  setShowRegionLabels(value) {
    set({ showRegionLabels: value });
  },

  setShowAdminBoundaries(value) {
    set({ showAdminBoundaries: value });
  },

  setShowTerritories(value) {
    set({ showTerritories: value });
  },

  resetFilters() {
    set({ filters: EMPTY_FILTERS });
  },

  setCurrentTime(time) {
    const timeline = get().timeline;
    if (!timeline) return;
    set({ currentTime: clampToTimeline(time, timeline) });
  },

  seekRatio(ratio) {
    const timeline = get().timeline;
    if (!timeline) return;
    set({ currentTime: ratioToTime(ratio, timeline) });
  },

  stepDays(days) {
    const { timeline, currentTime } = get();
    if (!timeline) return;
    set({
      currentTime: clampToTimeline(addDays(currentTime, days), timeline),
      playing: false,
    });
  },

  play() {
    const { timeline, currentTime } = get();
    if (!timeline) return;
    set({
      playing: true,
      currentTime: currentTime >= timeline.end ? timeline.start : currentTime,
    });
  },

  pause() {
    set({ playing: false });
  },

  togglePlay() {
    if (get().playing) get().pause();
    else get().play();
  },

  setSpeed(speed) {
    set({ speed });
  },

  setMapView(view) {
    set({ mapView: view });
  },

  requestView(view) {
    const angle = get().mapAngle;
    const merged: ShareView = {
      ...view,
      pitch: view.pitch ?? angle.pitch,
      rotation: view.rotation ?? angle.rotation,
    };
    set({
      viewRequest: { view: merged, nonce: (get().viewRequest?.nonce ?? 0) + 1 },
      mapView: merged,
    });
  },

  setBasemap(mode) {
    const currentMode = get().basemap;
    if (currentMode === mode) return;
    const mapAngles: MapAngles = {
      ...get().mapAngles,
      [currentMode]: get().mapAngle,
    };
    const mapAngle = mapAngles[mode] ?? defaultAngleFor(mode);
    mapAngles[mode] = mapAngle;
    const mapView = get().mapView;
    set({
      basemap: mode,
      mapAngles,
      mapAngle,
      cinematicFollow: false,
      cinematicOrbit: false,
      cinematicReturnView: null,
      ...(mapView
        ? { mapView: { ...mapView, pitch: mapAngle.pitch, rotation: mapAngle.rotation } }
        : {}),
    });
    persistMapPreferences(mode, mapAngles);
  },

  setMapAngle(angle, persist = true) {
    const current = get().mapAngle;
    const next: MapAngle = {
      pitch: clampPitch(angle.pitch ?? current.pitch),
      rotation: normalizeRotation(angle.rotation ?? current.rotation),
    };
    if (next.pitch === current.pitch && next.rotation === current.rotation) return;
    const mode = get().basemap;
    const mapAngles: MapAngles = { ...get().mapAngles, [mode]: next };
    const mapView = get().mapView;
    set({
      mapAngle: next,
      mapAngles,
      ...(mapView
        ? { mapView: { ...mapView, pitch: next.pitch, rotation: next.rotation } }
        : {}),
    });
    if (persist) persistMapPreferences(mode, mapAngles);
  },

  async hydrateMapPreferences() {
    try {
      const raw = await AsyncStorage.getItem(MAP_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        basemap?: BasemapMode;
        angles?: unknown;
      } | null;
      const basemap = parsed?.basemap === 'satellite' ? 'satellite' : 'standard';
      const angles =
        parseStoredAngles(JSON.stringify(parsed?.angles ?? null)) ?? DEFAULT_ANGLES;
      set({
        basemap,
        mapAngles: angles,
        mapAngle: angles[basemap],
      });
    } catch {
      // 读取失败时保持默认
    }
  },

  setCinematicFollow(enabled) {
    const current = get();
    if (enabled === current.cinematicFollow) return;

    if (!enabled && !current.cinematicOrbit) {
      const returnView = current.cinematicReturnView;
      set({ cinematicFollow: false, cinematicOrbit: false, cinematicReturnView: null });
      if (returnView) get().requestView(returnView);
      return;
    }

    const anyActive = current.cinematicFollow || current.cinematicOrbit;
    if (!anyActive && enabled) {
      set({ cinematicFollow: true, cinematicReturnView: current.mapView });
      return;
    }

    set({ cinematicFollow: enabled });
  },

  setCinematicOrbit(enabled) {
    const current = get();
    if (enabled === current.cinematicOrbit) return;

    if (!enabled && !current.cinematicFollow) {
      const returnView = current.cinematicReturnView;
      set({ cinematicFollow: false, cinematicOrbit: false, cinematicReturnView: null });
      if (returnView) get().requestView(returnView);
      return;
    }

    const anyActive = current.cinematicFollow || current.cinematicOrbit;
    if (!anyActive && enabled) {
      set({ cinematicOrbit: true, cinematicReturnView: current.mapView });
      return;
    }

    set({ cinematicOrbit: enabled });
  },

  setCinematicOrbitSpeed(speed) {
    set({ cinematicOrbitSpeed: speed });
  },

  closeCinematic() {
    const current = get();
    if (!current.cinematicFollow && !current.cinematicOrbit) {
      if (current.cinematicReturnView) set({ cinematicReturnView: null });
      return;
    }
    const returnView = current.cinematicReturnView;
    set({ cinematicFollow: false, cinematicOrbit: false, cinematicReturnView: null });
    if (returnView) get().requestView(returnView);
  },

  stopCinematic() {
    if (!get().cinematicFollow && !get().cinematicOrbit) return;
    set({ cinematicFollow: false, cinematicOrbit: false, cinematicReturnView: null });
  },

  focusRegion(regionId) {
    set({ regionFocus: { regionId, nonce: (get().regionFocus?.nonce ?? 0) + 1 } });
  },

  focusRoute(entityId, order) {
    set({
      selectedRoute: { entityId, order },
      routeFocus: { entityId, order, nonce: (get().routeFocus?.nonce ?? 0) + 1 },
    });
  },

  selectRoute(route) {
    set({ selectedRoute: route });
  },

  async checkDataUpdate() {
    const current = get().dataVersion;
    if (!current) return;
    try {
      const latest = await fetchLatestDataVersion();
      // 请求成功说明网络恢复，离线横幅随之收起
      set({ fromCache: false });
      if (latest && isDataVersionNewer(current, latest)) {
        set({ dataUpdateAvailable: true });
      }
    } catch {
      // 网络失败时提示处于离线状态，下次检查再恢复
      set({ fromCache: true });
    }
  },

  async applyDataUpdate() {
    await clearAtlasCache();
    set({
      dataUpdateAvailable: false,
      index: null,
      dataset: null,
      searchIndex: null,
      error: null,
      fromCache: false,
    });
    await get().loadIndex();
  },

  async loadSearchData() {
    if (get().searchLoading || get().searchIndex) return;
    set({ searchLoading: true, searchError: null });
    resetCacheHit();
    try {
      const searchIndex = await fetchSearchIndex();
      set({
        searchIndex,
        dataVersion: searchIndex.dataVersion ?? get().dataVersion,
        searchLoading: false,
        fromCache: consumeCacheHit(),
      });
    } catch (error) {
      set({ searchError: (error as Error).message, searchLoading: false });
    }
  },
}));
