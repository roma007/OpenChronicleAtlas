import type {
  AtlasDataset,
  AtlasFilters,
  AtlasSummary,
  AtlasTime,
  DatePrecision,
  Locale,
  SearchIndexFile,
  ShareView,
  Timeline,
  RouteCurveStrength,
} from '@atlas/shared';
import {
  EMPTY_FILTERS,
  clampToTimeline,
  datasetDateRange,
  isDataVersionNewer,
  createTimeline,
  normalizeLocale,
  normalizeRegionSelection,
  isRegionDescendant,
  ratioToTime,
  resolveDatePrecision,
  stepDays as addDays,
} from '@atlas/shared';
import { create } from 'zustand';
import { fetchAtlas, fetchAtlasIndex, fetchSearchIndex } from '../data/client';
import {
  clampPitch,
  defaultAngleFor,
  normalizeRotation,
  parseStoredAngles,
  serializeAngles,
  type MapAngle,
  type MapAngles,
} from '../map/angle';

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;
export type BasemapMode = 'standard' | 'satellite';
export type OrbitSpeed = 'slow' | 'medium' | 'fast';

function initialBasemap(): BasemapMode {
  if (typeof window === 'undefined') return 'standard';
  try {
    return window.localStorage.getItem('atlas-basemap') === 'satellite'
      ? 'satellite'
      : 'standard';
  } catch {
    return 'standard';
  }
}

function initialMapAngles(): MapAngles {
  const fallback: MapAngles = {
    standard: defaultAngleFor('standard'),
    satellite: defaultAngleFor('satellite'),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    return parseStoredAngles(window.localStorage.getItem('atlas-map-angle')) ?? fallback;
  } catch {
    return fallback;
  }
}

let anglePersistTimer: number | undefined;

/** 拖动滑杆时每帧写 localStorage 太浪费，停下来 150ms 再落盘 */
function persistMapAngles(angles: MapAngles): void {
  if (typeof window === 'undefined') return;
  if (anglePersistTimer !== undefined) window.clearTimeout(anglePersistTimer);
  anglePersistTimer = window.setTimeout(() => {
    try {
      window.localStorage.setItem('atlas-map-angle', serializeAngles(angles));
    } catch {
      // 忽略隐私模式下的写入失败
    }
  }, 150);
}

const initialBasemapMode = initialBasemap();
const initialAngles = initialMapAngles();

function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'zh';
  try {
    return normalizeLocale(window.localStorage.getItem('atlas-locale'));
  } catch {
    return 'zh';
  }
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

function precisionForActiveLayers(
  dataset: AtlasDataset,
  timeline: Timeline,
  activeEntityIds: ReadonlySet<string>,
): DatePrecision {
  const base =
    (dataset.manifest.extensions?.datePrecision as DatePrecision | undefined) ?? 'day';
  return resolveDatePrecision(base, activeEntityIds.size, timeline.end - timeline.start);
}

/** 切换图层后把当前时间夹到新的进度范围内。 */
function clampTimeToTimeline(currentTime: AtlasTime, timeline: Timeline): AtlasTime {
  return Math.min(timeline.end, Math.max(timeline.start, currentTime));
}

interface ViewRequest {
  view: ShareView;
  nonce: number;
}

interface AtlasState {
  index: AtlasSummary[] | null;
  dataset: AtlasDataset | null;
  loading: boolean;
  error: string | null;
  selectedEventId: string | null;
  activeEntityIds: Set<string>;
  preSoloEntityIds: Set<string> | null;
  filters: AtlasFilters;
  locale: Locale;
  showTerritories: boolean;
  showAdminBoundaries: boolean;
  showRegionLabels: boolean;
  /** 底图：高德标准矢量 / 高德卫星影像（3D 倾斜） */
  basemap: BasemapMode;
  /** 临时设置：路线弧化强度；确认效果后移除并固定 */
  routeCurve: RouteCurveStrength;
  /** 当前底图的俯仰与旋转角 */
  mapAngle: MapAngle;
  /** 两种底图分别记住自己的角度 */
  mapAngles: MapAngles;
  /** 电影化镜头：跟随与巡游相互独立，可同时开启 */
  cinematicFollow: boolean;
  cinematicOrbit: boolean;
  cinematicOrbitSpeed: OrbitSpeed;
  /** 进入镜头模式前的视角，全部关闭时恢复 */
  cinematicReturnView: ShareView | null;

  timeline: Timeline | null;
  /** 当前图层组合下的显示精度；单选短跨度主体时会细化到月/日 */
  datePrecision: DatePrecision;
  currentTime: AtlasTime;
  playing: boolean;
  /** 正在拖动时间轴：用于让地图临时进入「聚焦当前」的压暗状态 */
  scrubbing: boolean;
  speed: PlaybackSpeed;
  bubbleEventId: string | null;
  /**
   * 语音讲解当前段落/镜头的焦点事件（含一层 relatedIds）。
   * 地图据此把无关事件与路线退到背景；为空时不影响时间轴播放的行为。
   */
  focusEventIds: ReadonlySet<string>;
  /**
   * 语音讲解当前段落所讲部队（段落事件的主体并集 + 本段动画实体）。
   * 地图据此把「当前主体」的路线画实、其余主体退成灰线，避免多支红军同色分不清。
   */
  storyEntityIds: ReadonlySet<string>;

  mapView: ShareView | null;
  viewRequest: ViewRequest | null;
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
  toggleEntity(entityId: string): void;
  setActiveEntities(ids: string[]): void;
  soloEntity(entityId: string): void;
  showAllEntities(): void;
  toggleTerritories(): void;
  toggleAdminBoundaries(): void;
  toggleRegionLabels(): void;
  setShowRegionLabels(value: boolean): void;
  setShowAdminBoundaries(value: boolean): void;
  setShowTerritories(value: boolean): void;
  setBasemap(mode: BasemapMode): void;
  setRouteCurve(strength: RouteCurveStrength): void;
  setMapAngle(angle: Partial<MapAngle>): void;
  setCinematicFollow(enabled: boolean): void;
  setCinematicOrbit(enabled: boolean): void;
  setCinematicOrbitSpeed(speed: OrbitSpeed): void;
  /** 显式关闭镜头并恢复进入前的视角 */
  closeCinematic(): void;
  /** 用户手势打断镜头：关闭但不恢复旧视角 */
  stopCinematic(): void;

  setLocale(locale: Locale): void;
  setFilters(filters: AtlasFilters): void;
  toggleCategory(category: string): void;
  toggleRegion(regionId: string): void;
  setRegions(regionIds: string[]): void;
  resetFilters(): void;

  setCurrentTime(time: AtlasTime): void;
  seekRatio(ratio: number): void;
  stepDays(days: number): void;
  play(): void;
  pause(): void;
  togglePlay(): void;
  setScrubbing(value: boolean): void;
  setSpeed(speed: PlaybackSpeed): void;
  resetPlayback(): void;
  setBubbleEvent(eventId: string | null): void;
  setFocusEventIds(eventIds: readonly string[]): void;
  setStoryEntityIds(entityIds: readonly string[]): void;

  setMapView(view: ShareView): void;
  requestView(view: ShareView): void;
  focusRegion(regionId: string): void;
  focusRoute(entityId: string, order: number): void;
  selectRoute(route: { entityId: string; order: number } | null): void;

  loadSearchData(): Promise<void>;
  checkDataUpdate(): Promise<void>;
  applyDataUpdate(): void;
}

export const useAtlasStore = create<AtlasState>((set, get) => ({
  index: null,
  dataset: null,
  loading: false,
  error: null,
  selectedEventId: null,
  activeEntityIds: new Set(),
  preSoloEntityIds: null,
  filters: EMPTY_FILTERS,
  locale: initialLocale(),
  showTerritories: true,
  showAdminBoundaries: true,
  showRegionLabels: true,
  basemap: initialBasemapMode,
  routeCurve: 'medium',
  mapAngle: initialAngles[initialBasemapMode],
  mapAngles: initialAngles,
  cinematicFollow: false,
  cinematicOrbit: false,
  cinematicOrbitSpeed: 'medium',
  cinematicReturnView: null,

  timeline: null,
  datePrecision: 'day',
  currentTime: 0,
  playing: false,
  scrubbing: false,
  speed: 1,
  bubbleEventId: null,
  focusEventIds: new Set(),
  storyEntityIds: new Set(),

  mapView: null,
  viewRequest: null,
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
    try {
      const index = await fetchAtlasIndex();
      set({
        index: index.atlases,
        dataVersion: index.dataVersion ?? null,
        loading: false,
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
      playing: false,
      timeline: null,
      filters: EMPTY_FILTERS,
      bubbleEventId: null,
      focusEventIds: new Set(),
      storyEntityIds: new Set(),
      mapView: null,
      viewRequest: null,
      regionFocus: null,
      routeFocus: null,
      selectedRoute: null,
      showAdminBoundaries: true,
      showRegionLabels: true,
      cinematicFollow: false,
      cinematicOrbit: false,
      cinematicReturnView: null,
    });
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
        preSoloEntityIds: null,
        timeline,
        datePrecision: precisionForActiveLayers(dataset, timeline, activeEntityIds),
        currentTime: timeline.start,
        playing: false,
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
      datePrecision: precisionForActiveLayers(dataset, timeline, activeEntityIds),
      currentTime: clampTimeToTimeline(get().currentTime, timeline),
      preSoloEntityIds: null,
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
      datePrecision: precisionForActiveLayers(dataset, timeline, activeEntityIds),
      currentTime: clampTimeToTimeline(get().currentTime, timeline),
      preSoloEntityIds: null,
    });
  },

  soloEntity(entityId) {
    const { dataset, activeEntityIds, preSoloEntityIds } = get();
    if (!dataset) return;
    if (!dataset.manifest.entities.some((entity) => entity.id === entityId)) return;
    const isSolo = activeEntityIds.size === 1 && activeEntityIds.has(entityId);
    if (isSolo && preSoloEntityIds) {
      const next = new Set(preSoloEntityIds);
      const timeline = timelineForActiveLayers(dataset, next);
      set({
        activeEntityIds: next,
        timeline,
        datePrecision: precisionForActiveLayers(dataset, timeline, next),
        currentTime: clampTimeToTimeline(get().currentTime, timeline),
        preSoloEntityIds: null,
      });
      return;
    }
    const next = new Set([entityId]);
    const timeline = timelineForActiveLayers(dataset, next);
    set({
      preSoloEntityIds: new Set(activeEntityIds),
      activeEntityIds: next,
      timeline,
      datePrecision: precisionForActiveLayers(dataset, timeline, next),
      currentTime: clampTimeToTimeline(get().currentTime, timeline),
    });
  },

  showAllEntities() {
    const dataset = get().dataset;
    if (!dataset) return;
    const activeEntityIds = new Set(
      dataset.manifest.entities.map((entity) => entity.id),
    );
    const timeline = timelineForActiveLayers(dataset, activeEntityIds);
    set({
      activeEntityIds,
      timeline,
      datePrecision: precisionForActiveLayers(dataset, timeline, activeEntityIds),
      currentTime: clampTimeToTimeline(get().currentTime, timeline),
      preSoloEntityIds: null,
    });
  },

  toggleTerritories() {
    set({ showTerritories: !get().showTerritories });
  },

  toggleAdminBoundaries() {
    set({ showAdminBoundaries: !get().showAdminBoundaries });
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
    persistMapAngles(mapAngles);
    try {
      window.localStorage.setItem('atlas-basemap', mode);
    } catch {
      // 忽略隐私模式下的写入失败
    }
  },

  setRouteCurve(strength) {
    set({ routeCurve: strength });
  },

  setMapAngle(angle) {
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
    persistMapAngles(mapAngles);
  },

  setCinematicFollow(enabled) {
    const current = get();
    if (enabled === current.cinematicFollow) return;

    if (!enabled && !current.cinematicOrbit) {
      const returnView = current.cinematicReturnView;
      set({
        cinematicFollow: false,
        cinematicOrbit: false,
        cinematicReturnView: null,
      });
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
    if (
      enabled &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    if (!enabled && !current.cinematicFollow) {
      const returnView = current.cinematicReturnView;
      set({
        cinematicFollow: false,
        cinematicOrbit: false,
        cinematicReturnView: null,
      });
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
    set({
      cinematicFollow: false,
      cinematicOrbit: false,
      cinematicReturnView: null,
    });
    if (returnView) get().requestView(returnView);
  },

  stopCinematic() {
    if (!get().cinematicFollow && !get().cinematicOrbit) return;
    set({
      cinematicFollow: false,
      cinematicOrbit: false,
      cinematicReturnView: null,
    });
  },

  setLocale(locale) {
    set({ locale });
    try {
      window.localStorage.setItem('atlas-locale', locale);
    } catch {
      // 忽略隐私模式下的写入失败
    }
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
    // 显式选省/市时，清掉其下的县/地点；选县/地点时，由 normalize 去掉祖先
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

  setScrubbing(value) {
    if (get().scrubbing !== value) set({ scrubbing: value });
  },

  togglePlay() {
    if (get().playing) get().pause();
    else get().play();
  },

  setSpeed(speed) {
    set({ speed });
  },

  resetPlayback() {
    const timeline = get().timeline;
    set({ playing: false, currentTime: timeline?.start ?? 0, bubbleEventId: null });
  },

  setBubbleEvent(eventId) {
    set({ bubbleEventId: eventId });
  },

  setFocusEventIds(eventIds) {
    // 每次都换新 Set，保证订阅者一定收到变化（同一批事件重复设置也幂等）
    set({ focusEventIds: new Set(eventIds) });
  },

  setStoryEntityIds(entityIds) {
    set({ storyEntityIds: new Set(entityIds) });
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
      // 用数据源统一读取（桌面端走 Tauri HTTP 插件），避免直接 fetch 被同源策略拦截。
      const latest = await fetchAtlasIndex();
      if (isDataVersionNewer(current, latest.dataVersion)) {
        set({ dataUpdateAvailable: true });
      }
    } catch {
      // 网络失败时保持现状，下次再检查
    }
  },

  applyDataUpdate() {
    if (typeof window !== 'undefined') window.location.reload();
  },

  async loadSearchData() {
    if (get().searchLoading || get().searchIndex) return;
    set({ searchLoading: true, searchError: null });
    try {
      const searchIndex = await fetchSearchIndex();
      set({
        searchIndex,
        dataVersion: searchIndex.dataVersion ?? get().dataVersion,
        searchLoading: false,
      });
    } catch (error) {
      set({ searchError: (error as Error).message, searchLoading: false });
    }
  },
}));

if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as { __atlasStore?: typeof useAtlasStore }).__atlasStore =
    useAtlasStore;
}

