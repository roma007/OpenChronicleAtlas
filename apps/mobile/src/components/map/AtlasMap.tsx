import type { AtlasRegion, RouteGeometry } from '@atlas/shared';
import {
  applyEventFilters,
  buildRouteDisplayGeometry,
  clusterEvents,
  eventStart,
  latestEventAt,
  matchesRegionFilter,
  offsetPoint,
  partialPathAt,
  parseDateString,
  regionAncestors,
  regionShortName,
  resolveLocalized,
  routeLabelPoint,
  routeProgress,
  routeStyleForSegmentType,
  sampleRouteAt,
  territoryVisualStyle,
  wgs84ToGcj02,
  type AtlasEvent,
} from '@atlas/shared';
import { MapType, MapView, Marker, Polygon, Polyline, type MapViewRef } from 'expo-gaode-map';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, labelPalette, metersPerPixel, radii, withAlpha } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { useI18n } from '../../hooks/useI18n';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MapSettingsSheet } from './MapSettingsSheet';
import {
  ArrivalRipples,
  type ArrivalRippleSpec,
  type MapPoint,
} from './MapEffects';
import { AnimatedRoutePolyline } from './AnimatedRoutePolyline';
import { ActiveRouteLayer } from './ActiveRouteLayer';
import { RouteSkiaOverlay, type RouteSkiaHandle, type SkiaRouteHead } from './RouteSkiaOverlay';

const ROUTE_HEAD_MIN_ZOOM = 0;
const ROUTE_GHOST_MIN_ZOOM = 5;
/** 线头小圆点最低缩放：和 Web 的 ROUTE_HEAD_MIN_ZOOM 对齐 */
const HEAD_DOT_MIN_ZOOM = 5;
/** 非当前事件路线的线头主体标签：比圆点晚一级出现，避免低 zoom 刷屏 */
const HEAD_LABEL_MIN_ZOOM = 6;
const HEAD_LABEL_MAX = 10;
/** 跟随镜头固定在这个层级：既有城市感，又能让原生瓦片/覆盖物保持 60fps。 */
const FOLLOW_ZOOM = 8;
/**
 * 地图主体的重算节拍。路线主体、标签、据点只在粗时间上更新，
 * 避免整棵覆盖物树跟着 30fps 重渲染；当前线路由 iOS 原生 MAPolyline
 * 原地更新坐标（Android 用 ActiveRouteLayer 降级）。
 */
const ROUTE_COARSE_MS = 500;
const ROUTE_LABEL_MIN_ZOOM = 6;
const ROUTE_LABEL_PROGRESS = 0.45;
const DEFENSE_TICK_INTERVAL_M = 24_000;
const DEFENSE_TICK_MIN_ZOOM = 6;
const ARRIVAL_MAX_ACTIVE = 6;
const ARRIVAL_MIN_GAP_MS = 90;
const ROUTE_LABEL_PADDING_PX = 3;
const MARKER_SPLIT_ZOOM = 12;
const EVENT_LABEL_ZOOM: Record<number, number> = { 3: 5, 2: 7, 1: 9 };
const FIXED_EVENT_CATEGORIES = new Set([
  '会议',
  '重要会议',
  '政权',
  '根据地',
  '建制',
  '牺牲',
]);
const ORBIT_DEG_PER_SECOND: Record<'slow' | 'medium' | 'fast', number> = {
  slow: 1.5,
  medium: 3,
  fast: 5,
};
/**
 * 事件标签是「两行纸笺 + 圆点」的整体，锚点必须落在圆点中心。
 * 高度：标签 36（主体 12 + 事件名 15 + 内边距 8 + 间距 1）+ 间距 2 + 圆点槽 24。
 */
const EVENT_MARKER_LABEL_HEIGHT = 36;
const EVENT_DOT_SLOT = 24;
const EVENT_MARKER_HEIGHT = EVENT_MARKER_LABEL_HEIGHT + 2 + EVENT_DOT_SLOT;
const EVENT_DOT_CENTER_FROM_TOP = EVENT_MARKER_LABEL_HEIGHT + 2 + EVENT_DOT_SLOT / 2;
/**
 * 当前事件所属线路整体抬高的层级偏移。
 * 普通路线最高是番号牌 120、事件圆点 130，抬高 150 后线路落在 192–220，
 * 压过所有普通标注；当前事件圆点再用 400 压在线路之上。
 */
const ACTIVE_ROUTE_Z_BOOST = 150;
const ACTIVE_EVENT_Z = 400;

function toGcj(lng: number, lat: number) {
  const point = wgs84ToGcj02(lng, lat);
  return { latitude: point.lat, longitude: point.lng };
}

function toGcjPoint(coordinate: [number, number]): MapPoint {
  return toGcj(coordinate[0], coordinate[1]);
}

/** 屏幕上的矩形，用于番号牌避让（与 Web 端同一套估算方式）。 */
interface ScreenRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function estimateLabelRect(text: string, x: number, y: number): ScreenRect {
  let wide = 0;
  let narrow = 0;
  for (const char of text) {
    if (/[\u2e80-\u9fff\uf900-\ufaff]/.test(char)) wide += 1;
    else narrow += 1;
  }
  const width = wide * 11 + narrow * 6.2 + 14;
  const height = 18;
  return {
    left: x - width / 2,
    right: x + width / 2,
    top: y - height / 2,
    bottom: y + height / 2,
  };
}

function rectsOverlap(a: ScreenRect, b: ScreenRect): boolean {
  return !(
    a.right + ROUTE_LABEL_PADDING_PX < b.left ||
    a.left - ROUTE_LABEL_PADDING_PX > b.right ||
    a.bottom + ROUTE_LABEL_PADDING_PX < b.top ||
    a.top - ROUTE_LABEL_PADDING_PX > b.bottom
  );
}

/** 非当前讲解主体的路线统一退成浅灰，避免多支红军同色分不清（与 Web 同一颜色）。 */
const GHOST_ROUTE_COLOR = '#A8A29E';

interface RouteShape {
  key: string;
  entityId: string;
  order: number;
  geometry: RouteGeometry;
  /** 路线起止时间（毫秒），用于把事件匹配到对应路线段 */
  startDate: number;
  endDate: number;
  /** 已属于当前事件（当前事件的线路必须压在所有普通图层之上） */
  active: boolean;
  /** 常驻线（苏区内部机动线等）没有推进过程 */
  staticRoute: boolean;
  /** 防御线没有推进方向，不画线头小圆点（与 Web 一致） */
  defense: boolean;
  points: MapPoint[];
  /** 未尽之路：整条路线的淡墨虚线 */
  ghostPoints: MapPoint[];
  color: string;
  strokeWidth: number;
  opacity: number;
  dotted: boolean;
  progress: number;
  label: {
    key: string;
    point: MapPoint;
    text: string;
    priority: number;
    color: string;
    active: boolean;
    entityId: string;
    order: number;
  } | null;
  ticks: Array<{ key: string; points: [MapPoint, MapPoint]; progress: number }>;
  strongpoints: Array<{ key: string; point: MapPoint; progress: number }>;
}

interface EventMarkerGroup {
  key: string;
  events: AtlasEvent[];
  center: [number, number];
  /** 同坐标多主体拆点时的偏移（度），与 Web 一致 */
  offset?: [number, number];
}

/** 多边形外环的顶点平均值，作为疆域名的缺省落点。 */
function ringCenter(rings: [number, number][][]): [number, number] {
  const ring = rings[0] ?? [];
  if (ring.length === 0) return [0, 0];
  let lng = 0;
  let lat = 0;
  for (const [x, y] of ring) {
    lng += x;
    lat += y;
  }
  return [lng / ring.length, lat / ring.length];
}

/** Web 墨卡托投影：把 GCJ-02 坐标换算到当前相机的屏幕位置。 */
function projectToScreen(
  point: MapPoint,
  center: { lng: number; lat: number; zoom: number },
  size: { width: number; height: number },
): { x: number; y: number } {
  const scale = 256 * 2 ** center.zoom;
  const worldX = (lng: number) => ((lng + 180) / 360) * scale;
  const worldY = (lat: number) => {
    const sin = Math.sin((lat * Math.PI) / 180);
    return (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  };
  return {
    x: worldX(point.longitude) - worldX(center.lng) + size.width / 2,
    y: worldY(point.latitude) - worldY(center.lat) + size.height / 2,
  };
}

/**
 * 与 Web 端相同的「事件 → 路线段」匹配：同主体、且事件日期落在这段路线的
 * 行军时段内才跟随。防御线没有行进方向，不参与；事件不落在任何一段的时段内
 * 时返回 undefined，让标记停在事件原始坐标，而不是被拖到无关旧路线的终点
 * （例如滇军金沙江封锁被拖到上一段「驰援贵阳」的终点贵阳）。
 */
function routeForEvent(
  event: AtlasEvent,
  shapes: RouteShape[],
): RouteShape | undefined {
  if (event.extensions?.routeEvent === false) return undefined;
  if (FIXED_EVENT_CATEGORIES.has(event.category)) return undefined;

  const time = eventStart(event);
  let best: RouteShape | undefined;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const shape of shapes) {
    if (shape.defense) continue;
    if (!event.entityIds.includes(shape.entityId)) continue;
    if (shape.progress < 0) continue;
    if (time < shape.startDate || time > shape.endDate) continue;

    const entityRank = shape.entityId === event.entityIds[0] ? 0 : 1;
    const score = entityRank * 1e11;
    if (score < bestScore) {
      best = shape;
      bestScore = score;
    }
  }
  return best;
}

function eventFollowPoint(
  event: AtlasEvent,
  shapes: RouteShape[],
): { point: MapPoint; shape: RouteShape } | null {
  const shape = routeForEvent(event, shapes);
  if (!shape) return null;
  const sample = sampleRouteAt(
    shape.geometry,
    shape.geometry.totalLength * Math.min(1, shape.progress),
  );
  if (!sample) return null;
  return { point: toGcjPoint(sample.point), shape };
}

export function AtlasMap() {
  const mapRef = useRef<MapViewRef>(null);
  const skiaOverlayRef = useRef<RouteSkiaHandle>(null);
  const routeShapeCacheRef = useRef(
    new Map<string, { signature: string; shape: RouteShape }>(),
  );
  // 未走之路是整条路线的静态虚线，缓存转换后的坐标，避免每帧为所有路线重建
  const ghostCacheRef = useRef(new Map<string, MapPoint[]>());
  const [mapReady, setMapReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const dataset = useAtlasStore((state) => state.dataset);
  // 主体只在 500ms 的粗节拍上重算；当前线路由原生折线逐帧更新。
  // 暂停/拖动时间轴时用真实时间，保证拖动立即响应。
  const currentTime = useAtlasStore((state) =>
    state.playing
      ? Math.floor(state.currentTime / ROUTE_COARSE_MS) * ROUTE_COARSE_MS
      : state.currentTime,
  );
  const playing = useAtlasStore((state) => state.playing);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const storyEntityIds = useAtlasStore((state) => state.storyEntityIds);
  const filters = useAtlasStore((state) => state.filters);
  const selectedEventId = useAtlasStore((state) => state.selectedEventId);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const pause = useAtlasStore((state) => state.pause);
  const setMapView = useAtlasStore((state) => state.setMapView);
  const mapView = useAtlasStore((state) => state.mapView);
  const viewRequest = useAtlasStore((state) => state.viewRequest);
  const basemap = useAtlasStore((state) => state.basemap);
  const mapAngle = useAtlasStore((state) => state.mapAngle);
  const setMapAngle = useAtlasStore((state) => state.setMapAngle);
  const cinematicFollow = useAtlasStore((state) => state.cinematicFollow);
  const cinematicOrbit = useAtlasStore((state) => state.cinematicOrbit);
  const cinematicOrbitSpeed = useAtlasStore((state) => state.cinematicOrbitSpeed);
  const stopCinematic = useAtlasStore((state) => state.stopCinematic);
  const showTerritories = useAtlasStore((state) => state.showTerritories);
  const showAdminBoundaries = useAtlasStore((state) => state.showAdminBoundaries);
  const showRegionLabels = useAtlasStore((state) => state.showRegionLabels);
  const regionFocus = useAtlasStore((state) => state.regionFocus);
  const routeFocus = useAtlasStore((state) => state.routeFocus);
  const selectedRoute = useAtlasStore((state) => state.selectedRoute);
  const selectRoute = useAtlasStore((state) => state.selectRoute);
  const toggleRegion = useAtlasStore((state) => state.toggleRegion);
  const { locale, t } = useI18n();
  const reducedMotion = useReducedMotion();
  const zoom = mapView?.zoom ?? dataset?.manifest.defaultView.zoom ?? 4;
  const cinematicActive = cinematicFollow || cinematicOrbit;

  const geometries = useMemo(() => {
    if (!dataset) return new Map();
    return new Map(
      dataset.routes.map((route, index) => [
        `${route.properties.entityId}:${route.properties.order}:${index}`,
        buildRouteDisplayGeometry(route),
      ]),
    );
  }, [dataset]);

  const boundaryPeriod =
    currentTime < parseDateString('1932-01-01')
      ? '1931'
      : currentTime < parseDateString('1938-01-01')
        ? '1932'
        : currentTime < parseDateString('1945-01-01')
          ? '1938'
          : '1945';

  // 时代疆域：除历史省界外的所有疆域面，按实体配色半透明铺底。
  // 时间区间 + 实体筛选与 Web 端 applyTerritoryVisibility 保持一致：
  // 有路线/事件的实体参与图例筛选，纯疆域实体始终跟随开关显示。
  const territoryPolygons = useMemo(() => {
    if (!dataset || !showTerritories) return [];
    const entitiesWithData = new Set([
      ...dataset.routes.map((route) => route.properties.entityId),
      ...dataset.events.flatMap((event) => event.entityIds),
    ]);
    const result: Array<{
      key: string;
      points: Array<{ latitude: number; longitude: number }>;
      fillColor: string;
      strokeColor: string;
      strokeWidth: number;
      outlineColor: string;
      dashed?: boolean;
    }> = [];
    for (const [index, feature] of dataset.territories.entries()) {
      if (feature.properties.extensions?.kind === 'admin-boundary') continue;
      const entityId = feature.properties.entityId;
      if (entitiesWithData.has(entityId) && !activeEntityIds.has(entityId)) continue;
      const start = parseDateString(feature.properties.startDate);
      const end = parseDateString(feature.properties.endDate);
      if (currentTime < start || currentTime > end) continue;
      const entity = dataset.entitiesById.get(entityId);
      const color = entity?.color ?? colors.moss;
      const style = territoryVisualStyle(feature, feature.properties.opacity ?? 0.16);
      const outlineColor = withAlpha(
        style.neutralStroke ? '#6b7280' : color,
        style.strokeOpacity,
      );
      const parts =
        feature.geometry.type === 'Polygon'
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      for (const [partIndex, rings] of parts.entries()) {
        const outer = rings[0];
        if (!outer || outer.length < 3) continue;
        const dashed = style.dashed;
        result.push({
          key: `territory:${entityId}:${index}:${partIndex}`,
          points: outer.map(([lng, lat]) => toGcj(lng, lat)),
          fillColor: withAlpha(color, style.fillOpacity),
          strokeColor: withAlpha(color, dashed ? 0 : style.strokeOpacity),
          strokeWidth: 1.2,
          outlineColor,
          dashed,
        });
      }
    }
    return result;
  }, [dataset, showTerritories, activeEntityIds, currentTime]);

  // 疆域国名：与 Web 端一致，取 label / name / 实体名，按实体色与政权状态排版。
  const territoryLabels = useMemo(() => {
    if (!dataset || !showTerritories) return [];
    const entitiesWithData = new Set([
      ...dataset.routes.map((route) => route.properties.entityId),
      ...dataset.events.flatMap((event) => event.entityIds),
    ]);
    const result: Array<{
      key: string;
      point: MapPoint;
      text: string;
      color: string;
      italic: boolean;
    }> = [];
    for (const [index, feature] of dataset.territories.entries()) {
      if (feature.properties.extensions?.kind === 'admin-boundary') continue;
      const entityId = feature.properties.entityId;
      if (entitiesWithData.has(entityId) && !activeEntityIds.has(entityId)) continue;
      const start = parseDateString(feature.properties.startDate);
      const end = parseDateString(feature.properties.endDate);
      if (currentTime < start || currentTime > end) continue;
      const rawMinZoom = feature.properties.extensions?.minLabelZoom;
      const minLabelZoom = typeof rawMinZoom === 'number' ? rawMinZoom : 0;
      if (zoom < minLabelZoom) continue;
      const entity = dataset.entitiesById.get(entityId);
      if (!entity) continue;
      const style = territoryVisualStyle(feature, feature.properties.opacity ?? 0.16);
      const parts =
        feature.geometry.type === 'Polygon'
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      const labelPoint = feature.properties.labelPoint ?? ringCenter(parts[0] ?? []);
      const labelSource = feature.properties.label ?? feature.properties.name ?? entity.name;
      result.push({
        key: `territory-label:${entityId}:${index}`,
        point: toGcjPoint(labelPoint),
        text: resolveLocalized(labelSource, locale),
        color: style.neutralStroke ? '#6b7280' : entity.color,
        italic: style.italic,
      });
    }
    return result;
  }, [dataset, showTerritories, activeEntityIds, currentTime, zoom, locale]);

  const adminPolygons = useMemo(() => {
    if (!dataset || !showAdminBoundaries) return [];
    const periodStart =
      boundaryPeriod === '1931'
        ? parseDateString('1931-09-18')
        : boundaryPeriod === '1932'
          ? parseDateString('1932-01-01')
          : boundaryPeriod === '1938'
            ? parseDateString('1938-01-01')
            : parseDateString('1945-01-01');
    const periodEnd =
      boundaryPeriod === '1931'
        ? parseDateString('1931-12-31')
        : boundaryPeriod === '1932'
          ? parseDateString('1937-12-31')
          : boundaryPeriod === '1938'
            ? parseDateString('1944-12-31')
            : parseDateString('1945-12-31');
    const result: Array<{
      key: string;
      points: Array<{ latitude: number; longitude: number }>;
      fillColor: string;
      strokeColor: string;
      strokeWidth: number;
    }> = [];
    for (const [index, feature] of dataset.territories.entries()) {
      if (feature.properties.extensions?.kind !== 'admin-boundary') continue;
      const start = parseDateString(feature.properties.startDate);
      const end = parseDateString(feature.properties.endDate);
      if (end < periodStart || start > periodEnd) continue;
      const regionId =
        typeof feature.properties.extensions?.regionId === 'string'
          ? feature.properties.extensions.regionId
          : undefined;
      const selected = Boolean(regionId && filters.regionIds.includes(regionId));
      const parts =
        feature.geometry.type === 'Polygon'
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      for (const [partIndex, rings] of parts.entries()) {
        const outer = rings[0];
        if (!outer || outer.length < 3) continue;
        result.push({
          key: `${feature.properties.entityId}:${index}:${partIndex}`,
          points: outer.map(([lng, lat]) => toGcj(lng, lat)),
          fillColor: selected ? 'rgba(140,47,36,0.12)' : 'rgba(0,0,0,0)',
          strokeColor: selected ? '#8c2f24' : '#6b7280',
          strokeWidth: selected ? 2 : 1,
        });
      }
    }
    return result;
  }, [dataset, showAdminBoundaries, boundaryPeriod, filters.regionIds]);

  const provinceLabels = useMemo(() => {
    if (!dataset || !showAdminBoundaries || zoom < 4.5) return [];
    const periodStart =
      boundaryPeriod === '1931'
        ? parseDateString('1931-09-18')
        : boundaryPeriod === '1932'
          ? parseDateString('1932-01-01')
          : boundaryPeriod === '1938'
            ? parseDateString('1938-01-01')
            : parseDateString('1945-01-01');
    const periodEnd =
      boundaryPeriod === '1931'
        ? parseDateString('1931-12-31')
        : boundaryPeriod === '1932'
          ? parseDateString('1937-12-31')
          : boundaryPeriod === '1938'
            ? parseDateString('1944-12-31')
            : parseDateString('1945-12-31');
    const result: Array<{
      key: string;
      point: { latitude: number; longitude: number };
      text: string;
      regionId: string;
    }> = [];
    for (const [index, feature] of dataset.territories.entries()) {
      if (feature.properties.extensions?.kind !== 'admin-boundary') continue;
      const start = parseDateString(feature.properties.startDate);
      const end = parseDateString(feature.properties.endDate);
      if (end < periodStart || start > periodEnd) continue;
      const regionId =
        typeof feature.properties.extensions?.regionId === 'string'
          ? feature.properties.extensions.regionId
          : undefined;
      const labelPoint = feature.properties.labelPoint;
      if (!regionId || !labelPoint) continue;
      const region = dataset.regionsById.get(regionId);
      result.push({
        key: `province:${regionId}:${index}`,
        point: toGcj(labelPoint[0], labelPoint[1]),
        text: region ? regionShortName(region, locale) : resolveLocalized(feature.properties.label, locale),
        regionId,
      });
    }
    return result;
  }, [dataset, showAdminBoundaries, boundaryPeriod, zoom, locale]);

  const regionLabels = useMemo(() => {
    if (!dataset || !showRegionLabels) return [];
    const selected = new Set(filters.regionIds);
    const expanded = new Set<string>();
    for (const id of filters.regionIds) {
      for (const region of regionAncestors(dataset.regionsById, id)) {
        expanded.add(region.id);
      }
    }
    const minZoomFor = (level: string) =>
      level === 'municipality' ? 4.5 : level === 'county' ? 7 : 9;
    return dataset.regions
      .filter(
        (region) =>
          region.point &&
          (region.level === 'county' ||
            region.level === 'place' ||
            region.level === 'municipality'),
      )
      .filter((region) => {
        const selectedHere = selected.has(region.id);
        const ancestorSelected = expanded.has(region.id);
        return (
          selectedHere ||
          (ancestorSelected && zoom >= 6.5) ||
          zoom >= minZoomFor(region.level)
        );
      })
      .sort((a, b) => {
        const priority = (region: AtlasRegion) => {
          if (selected.has(region.id)) return 0;
          if (expanded.has(region.id)) return 1;
          if (region.level === 'municipality') return 2;
          if (region.level === 'county') return 3;
          return 4;
        };
        return priority(a) - priority(b);
      })
      .slice(0, 80)
      .map((region) => {
        const pointSource =
          typeof region.extensions?.pointSource === 'string'
            ? region.extensions.pointSource
            : undefined;
        const isPlace = region.level === 'place';
        const isApprox = region.level === 'county' && pointSource === 'event-average';
        const prefix = isPlace ? '· ' : isApprox ? '≈ ' : '◎ ';
        return {
          id: region.id,
          point: toGcj(region.point![0], region.point![1]),
          text: `${prefix}${
            region.level === 'county'
              ? resolveLocalized(region.name, locale)
              : regionShortName(region, locale)
          }`,
          selected: selected.has(region.id),
          kind: isPlace ? 'place' : isApprox ? 'approx' : 'seat',
        };
      });
  }, [dataset, showRegionLabels, filters.regionIds, zoom, locale]);

  const visibleEvents = useMemo(() => {
    if (!dataset) return [];
    return applyEventFilters(dataset.events, filters).filter(
      (event) =>
        event.entityIds.some((entityId) => activeEntityIds.has(entityId)) &&
        eventStart(event) <= currentTime,
    );
  }, [dataset, filters, activeEntityIds, currentTime]);

  const filteredEvents = useMemo(() => {
    if (!dataset) return [];
    return applyEventFilters(dataset.events, filters).filter((event) =>
      event.entityIds.some((entityId) => activeEntityIds.has(entityId)),
    );
  }, [dataset, filters, activeEntityIds]);

  // 与 Web 一致：低缩放按网格聚成一个点；缩放到 12 级后按精确坐标拆分，
  // 让同一片区内的不同地点各自拥有自己的圆点与事件标签。
  const markerGroups = useMemo<EventMarkerGroup[]>(() => {
    const clusters = clusterEvents(filteredEvents, zoom);
    return clusters.flatMap((cluster) => {
      // 与 Web 一致：同一坐标（100m 网格）上若有两方主体的事件（如照金红军与国民党军合围），
      // 按主体拆成各自的小点并轻微错位，避免最新事件把另一方完全盖住。
      const byBucket = new Map<string, AtlasEvent[]>();
      for (const event of cluster.events) {
        const bucketKey = `${Math.round(event.location.lng * 1000)}:${Math.round(
          event.location.lat * 1000,
        )}`;
        const bucket = byBucket.get(bucketKey);
        if (bucket) bucket.push(event);
        else byBucket.set(bucketKey, [event]);
      }
      const groups: EventMarkerGroup[] = [];
      const remaining: AtlasEvent[] = [];
      for (const [bucketKey, events] of byBucket) {
        const byEntity = new Map<string, AtlasEvent[]>();
        for (const event of events) {
          const entityKey = event.entityIds[0] ?? '__none__';
          const list = byEntity.get(entityKey);
          if (list) list.push(event);
          else byEntity.set(entityKey, [event]);
        }
        if (byEntity.size <= 1) {
          remaining.push(...events);
          continue;
        }
        const base = events[0]!.location;
        const entries = [...byEntity.entries()].sort((left, right) =>
          left[0].localeCompare(right[0]),
        );
        const radius = 0.04;
        const lngScale = 1 / Math.cos((base.lat * Math.PI) / 180);
        entries.forEach(([entityKey, list], index) => {
          const angle = (Math.PI * 2 * index) / entries.length - Math.PI / 2;
          groups.push({
            key: `${cluster.id}:${bucketKey}:${entityKey}`,
            events: list,
            center: [base.lng, base.lat],
            offset: [
              Math.cos(angle) * radius * lngScale,
              Math.sin(angle) * radius,
            ],
          });
        });
      }
      if (remaining.length > 0) {
        if (zoom < MARKER_SPLIT_ZOOM) {
          const lng = remaining.reduce((sum, event) => sum + event.location.lng, 0) / remaining.length;
          const lat = remaining.reduce((sum, event) => sum + event.location.lat, 0) / remaining.length;
          groups.push({ key: cluster.id, events: remaining, center: [lng, lat] });
        } else {
          const buckets = new Map<string, AtlasEvent[]>();
          for (const event of remaining) {
            const bucketKey = `${Math.round(event.location.lng * 1000)}:${Math.round(
              event.location.lat * 1000,
            )}`;
            const bucket = buckets.get(bucketKey);
            if (bucket) bucket.push(event);
            else buckets.set(bucketKey, [event]);
          }
          for (const [bucketKey, events] of buckets) {
            groups.push({
              key: `${cluster.id}:${bucketKey}`,
              events,
              center: [events[0]!.location.lng, events[0]!.location.lat] as [number, number],
            });
          }
        }
      }
      return groups;
    });
  }, [filteredEvents, zoom]);

  const latest = useMemo(
    () => latestEventAt(visibleEvents, currentTime),
    [visibleEvents, currentTime],
  );

  useEffect(() => {
    routeShapeCacheRef.current.clear();
    ghostCacheRef.current.clear();
  }, [dataset]);

  const routeShapes = useMemo<RouteShape[]>(() => {
    if (!dataset) return [];
    // 与 Web 端一致：低缩放收细、近景加粗
    const zoomScale = zoom <= 5 ? 0.78 : zoom >= 9 ? 1.45 : 1;

    return dataset.routes
      .filter((route) => {
        const entity = dataset.entitiesById.get(route.properties.entityId);
        // legend: false 的实体（如海防线）不进入图例，但作为地图背景始终显示。
        const alwaysVisible = entity?.extensions?.legend === false;
        if (!alwaysVisible && !activeEntityIds.has(route.properties.entityId)) return false;
        if (
          !alwaysVisible &&
          filters.regionIds.length > 0 &&
          !matchesRegionFilter(route.properties.regionIds, filters.regionIds)
        ) {
          return false;
        }
        return true;
      })
      .map<RouteShape | null>((route, index) => {
        const key = `${route.properties.entityId}:${route.properties.order}:${index}`;
        const geometry = geometries.get(key);
        if (!geometry) return null;

        const rawProgress = routeProgress(route, currentTime);
        if (rawProgress < 0) return null;
        // 起点当天也显示一小段，避免路线在出发日完全消失（与 Web 端一致）
        const progress = rawProgress === 0 ? 0.001 : rawProgress;

        const entity = dataset.entitiesById.get(route.properties.entityId);
        // 非当前讲解主体的线路退成灰线（国民党军追堵线保持原样，本来就淡）
        const ghosted =
          storyEntityIds.size > 0 &&
          !storyEntityIds.has(route.properties.entityId) &&
          !route.properties.entityId.startsWith('kmt-');
        const emphasized =
          storyEntityIds.size > 0 && storyEntityIds.has(route.properties.entityId);
        const color = ghosted ? GHOST_ROUTE_COLOR : entity?.color ?? colors.cinnabar;
        // 当前事件的线路：同一实体且当前时间已开始绘制。抬高层级压过其它图层。
        const active = Boolean(latest?.entityIds.includes(route.properties.entityId));
        const style = routeStyleForSegmentType(route.properties.segmentType);
        const isDefense = route.properties.segmentType === 'defense';
        const isKmt = route.properties.entityId.startsWith('kmt-');
        const useDefenseSymbol = isDefense && Boolean(route.properties.label);
        const baseStrokeWeight = isKmt
          ? isDefense
            ? style.weight
            : Math.max(2, style.weight - 1)
          : style.weight;
        const weight = ghosted
          ? Math.max(1, baseStrokeWeight * 0.8)
          : baseStrokeWeight * (emphasized ? 1.25 : 1);
        const baseOpacity = isKmt
          ? Math.min(style.opacity, isDefense ? 0.65 : 0.6)
          : style.opacity;
        // 播放时压暗已经走完的路线；非当前事件主体的线路整体退到背景；
        // 正在推进的主体也压暗一档，让发光线头与「走过之后」形成明暗对比
        const focused = Boolean(latest?.entityIds.includes(route.properties.entityId));
        // 讲解中「主体」由 storyEntityIds 判定：灰线已经承担背景化，不再额外压暗主体
        const muted =
          storyEntityIds.size > 0
            ? false
            : Boolean(playing && latest && !focused);
        const tracing = Boolean(playing && active && progress > 0.001 && progress < 0.999);
        const opacity = ghosted
          ? 0.22
          : baseOpacity *
            (playing && progress >= 0.999 ? 0.32 : 1) *
            (muted ? 0.35 : 1) *
            (tracing ? 0.6 : 1);

        const signature = [
          dataset.manifest.id,
          Math.round(progress * 1000),
          active ? 1 : 0,
          muted ? 1 : 0,
          ghosted ? 1 : 0,
          emphasized ? 1 : 0,
          playing ? 1 : 0,
          zoom,
          locale,
        ].join('|');
        const cached = routeShapeCacheRef.current.get(key);
        if (cached?.signature === signature) return cached.shape;

        const points = partialPathAt(geometry, progress).map(toGcjPoint);
        if (points.length < 2) return null;

        // 未尽之路是整条路线，坐标与时间无关，缓存起来避免每个节拍重复转换
        let ghostPoints: MapPoint[] = [];
        if (!ghosted && progress < 0.999 && zoom >= ROUTE_GHOST_MIN_ZOOM) {
          const cachedGhost = ghostCacheRef.current.get(key);
          if (cachedGhost) {
            ghostPoints = cachedGhost;
          } else {
            ghostPoints = geometry.coordinates.map(toGcjPoint);
            ghostCacheRef.current.set(key, ghostPoints);
          }
        }

        const label = route.properties.label && !ghosted
          ? {
              key: `route-label:${key}`,
              point: toGcjPoint(route.properties.labelPoint ?? routeLabelPoint(geometry)),
              text: resolveLocalized(route.properties.label, locale),
              // 当前事件的番号牌优先落位，且不会被其它标签挤掉
              priority: (active ? -10_000 : 0) + (useDefenseSymbol ? 0 : 1000) + route.properties.order,
              color,
              active,
              entityId: route.properties.entityId,
              order: route.properties.order,
            }
          : null;

        const ticks: RouteShape['ticks'] = [];
        if (
          useDefenseSymbol &&
          !ghosted &&
          geometry.totalLength >= 30_000 &&
          zoom >= DEFENSE_TICK_MIN_ZOOM
        ) {
          for (
            let distance = DEFENSE_TICK_INTERVAL_M / 2;
            distance < geometry.totalLength;
            distance += DEFENSE_TICK_INTERVAL_M
          ) {
            const sample = sampleRouteAt(geometry, distance);
            if (!sample) continue;
            // 齿线在屏幕上保持 12px 宽，按当前缩放换算成地面距离
            const halfKm = (6 * metersPerPixel(sample.point[1], zoom)) / 1000;
            const [normalEast, normalNorth] = sample.normal;
            ticks.push({
              key: `tick:${key}:${Math.round(distance)}`,
              progress: distance / geometry.totalLength,
              points: [
                toGcjPoint(
                  offsetPoint(sample.point, normalEast * halfKm, normalNorth * halfKm),
                ),
                toGcjPoint(
                  offsetPoint(sample.point, -normalEast * halfKm, -normalNorth * halfKm),
                ),
              ],
            });
          }
        }

        const strongpoints: RouteShape['strongpoints'] = [];
        if (useDefenseSymbol && !ghosted) {
          const first = geometry.coordinates[0];
          const last = geometry.coordinates.at(-1);
          if (first) {
            strongpoints.push({ key: `strong:${key}:start`, point: toGcjPoint(first), progress: 0 });
          }
          if (last) {
            strongpoints.push({ key: `strong:${key}:end`, point: toGcjPoint(last), progress: 1 });
          }
        }

        const shape: RouteShape = {
          key,
          entityId: route.properties.entityId,
          order: route.properties.order,
          geometry,
          startDate: parseDateString(route.properties.startDate),
          endDate: parseDateString(route.properties.endDate),
          active,
          staticRoute: route.properties.extensions?.static === true,
          defense: isDefense,
          points,
          ghostPoints,
          color,
          strokeWidth: weight * zoomScale,
          opacity,
          dotted: !useDefenseSymbol && style.dash !== 'solid',
          progress,
          label,
          ticks,
          strongpoints,
        };
        routeShapeCacheRef.current.set(key, { signature, shape });
        return shape;
      })
      .filter((shape): shape is RouteShape => shape !== null);
  }, [
    dataset,
    activeEntityIds,
    geometries,
    currentTime,
    filters.regionIds,
    locale,
    zoom,
    playing,
    latest,
    storyEntityIds,
  ]);

  const selectedShape = useMemo(
    () =>
      selectedRoute
        ? routeShapes.find(
            (shape) =>
              shape.entityId === selectedRoute.entityId &&
              shape.order === selectedRoute.order,
          )
        : undefined,
    [routeShapes, selectedRoute],
  );

  const followedRoute = useMemo(() => {
    if (!latest) return null;
    return eventFollowPoint(latest, routeShapes);
  }, [latest, routeShapes]);

  // 需要发光推进的线路：当前事件路线 → 主实体主线 → 当前事件主体 → 离事件/视野最近的
  // 正在行进线路。事件优先，确保金色拖尾跟当前事件；固定事件才回退主实体主线。
  const glowRoutes = useMemo<RouteShape[]>(() => {
    if (zoom < ROUTE_HEAD_MIN_ZOOM) return [];
    const candidates = routeShapes.filter(
      (shape) =>
        !shape.staticRoute &&
        shape.progress > 0.001 &&
        shape.progress < 0.999 &&
        shape.endDate > shape.startDate,
    );
    if (candidates.length === 0) return [];
    // 事件优先：当前事件有匹配路线时，金色拖尾/线头跟着事件走；
    // 只有固定事件（会议/根据地等）没有事件路线时，才回退到主实体主线。
    // 代价是主实体主线会在多支部队之间跳，这是明确接受的取舍。
    if (followedRoute) {
      const followed = candidates.find(
        (shape) => shape.key === followedRoute.shape.key,
      );
      return followed ? [followed] : [];
    }
    const primaryEntityId = dataset?.manifest.entities?.[0]?.id;
    if (primaryEntityId) {
      const primaryRoutes = candidates.filter(
        (shape) => shape.entityId === primaryEntityId,
      );
      if (primaryRoutes.length > 0) {
        // 没有事件路线时，主实体同一时间可能有多段（主线 + 佯动）；取最长的一段。
        return [
          primaryRoutes.reduce((longest, shape) =>
            shape.geometry.totalLength > longest.geometry.totalLength
              ? shape
              : longest,
          ),
        ];
      }
    }
    const active = candidates.find((shape) => shape.active);
    if (active) return [active];

    const center =
      latest?.location ??
      (mapView ? { lng: mapView.lng, lat: mapView.lat } : null);
    if (!center) return [candidates[0]!];

    const cosLat = Math.cos((center.lat * Math.PI) / 180);
    let best = candidates[0]!;
    let bestDistance = Infinity;
    for (const shape of candidates) {
      const sample = sampleRouteAt(
        shape.geometry,
        shape.geometry.totalLength * shape.progress,
      );
      if (!sample) continue;
      const distance = Math.hypot(
        (sample.point[0] - center.lng) * cosLat,
        sample.point[1] - center.lat,
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        best = shape;
      }
    }
    return [best];
  }, [routeShapes, zoom, followedRoute, dataset, latest, mapView]);

  const hasActiveTrail = glowRoutes.length > 0;

  // 所有进行中路线的线头小圆点：只做投影和画点，不新增原生覆盖物。
  // 当前事件路线由下面的金色线头/拖尾单独绘制，这里跳过避免双点。
  const routeHeads = useMemo<SkiaRouteHead[]>(() => {
    if (zoom < HEAD_DOT_MIN_ZOOM) return [];
    const currentKey = glowRoutes[0]?.key;
    const heads: SkiaRouteHead[] = [];
    for (const shape of routeShapes) {
      if (shape.defense || shape.staticRoute) continue;
      if (shape.key === currentKey) continue;
      if (shape.progress <= 0.01 || shape.progress >= 0.999) continue;
      const sample = sampleRouteAt(
        shape.geometry,
        shape.geometry.totalLength * shape.progress,
      );
      if (!sample) continue;
      const point = toGcjPoint(sample.point);
      heads.push({
        key: shape.key,
        lng: point.longitude,
        lat: point.latitude,
        color: shape.color,
      });
    }
    return heads;
  }, [routeShapes, zoom, glowRoutes]);

  // 非当前事件路线的线头主体标签：跟着线头走，不再固定在 routeLabelPoint。
  const routeHeadLabels = useMemo<
    Array<{
      key: string;
      point: MapPoint;
      text: string;
      color: string;
      priority: number;
    }>
  >(() => {
    if (zoom < HEAD_LABEL_MIN_ZOOM) return [];
    const currentKey = glowRoutes[0]?.key;
    const labels: Array<{
      key: string;
      point: MapPoint;
      text: string;
      color: string;
      priority: number;
    }> = [];
    for (const shape of routeShapes) {
      if (shape.defense || shape.staticRoute) continue;
      if (shape.key === currentKey) continue;
      if (shape.progress <= 0.01 || shape.progress >= 0.999) continue;
      const entity = dataset?.entitiesById.get(shape.entityId);
      const text =
        shape.label?.text ??
        (entity ? resolveLocalized(entity.name, locale) : '');
      if (!text) continue;
      const sample = sampleRouteAt(
        shape.geometry,
        shape.geometry.totalLength * shape.progress,
      );
      if (!sample) continue;
      labels.push({
        key: shape.key,
        point: toGcjPoint(sample.point),
        text,
        color: shape.color,
        priority: shape.label?.priority ?? 1000 + shape.order,
      });
    }
    labels.sort((a, b) => a.priority - b.priority);
    return labels.slice(0, HEAD_LABEL_MAX);
  }, [routeShapes, zoom, glowRoutes, dataset, locale]);

  // 有头部标签的路线不再显示原来的静态番号牌，避免同一路线两个标签。
  const headLabelStaticKeys = useMemo(
    () => new Set(routeHeadLabels.map((label) => `route-label:${label.key}`)),
    [routeHeadLabels],
  );

  const activePoint = useMemo<MapPoint | null>(() => {
    if (!latest) return null;
    if (followedRoute) return followedRoute.point;
    const group = markerGroups.find((item) =>
      item.events.some((event) => event.id === latest.id),
    );
    if (!group) return null;
    return toGcj(group.center[0], group.center[1]);
  }, [markerGroups, latest, followedRoute]);

  // 设置面板/本地缓存恢复角度后，把地图相机同步过去
  useEffect(() => {
    activePointRef.current = activePoint;
  }, [activePoint]);

  // 跟随镜头用细时间单独算目标点：地图主体每 500ms 才重算一次，
  // 但相机必须逐帧平滑推进，否则镜头会跟着主体一起「一节一节」。
  useEffect(() => {
    followRouteRef.current = followedRoute?.shape ?? null;
  }, [followedRoute]);

  useEffect(() => {
    if (!mapReady) return;
    const current = cameraRef.current;
    if (
      Math.abs(current.bearing - mapAngle.rotation) < 0.1 &&
      Math.abs(current.tilt - mapAngle.pitch) < 0.1
    ) {
      return;
    }
    cameraRef.current = {
      bearing: mapAngle.rotation,
      tilt: mapAngle.pitch,
    };
    void mapRef.current?.moveCamera(
      { bearing: mapAngle.rotation, tilt: mapAngle.pitch },
      0,
    );
  }, [mapReady, mapAngle.pitch, mapAngle.rotation]);


  // 关键事件到站时，跟随/巡游一起暂停一会儿
  useEffect(() => {
    if (!latest) {
      lastCinematicEventRef.current = null;
      return;
    }
    if (latest.id === lastCinematicEventRef.current) return;
    if ((latest.importance ?? 1) >= 3) {
      cinematicHoldUntilRef.current = Date.now() + 1_300;
    }
    lastCinematicEventRef.current = latest.id;
  }, [latest]);

  // 进入跟随时至少抬到 50°，让行进方向有纵深感
  useEffect(() => {
    if (!mapReady || !cinematicFollow) return;
    if (cameraRef.current.tilt < 32) {
      cameraRef.current.tilt = 50;
      setMapAngle({
        pitch: 50,
        rotation: cameraRef.current.bearing,
      });
      void mapRef.current?.moveCamera(
        { tilt: 50, bearing: cameraRef.current.bearing },
        0,
      );
    }
  }, [cinematicFollow, mapReady, setMapAngle]);

  // 仅巡游：用一次长原生动画转 90°，结束后再续下一段。
  // 高频 moveCamera 会受 JS→原生桥限制，实测 25fps 命令也只能得到约 8fps 的相机更新；
  // 长动画交给 CoreAnimation 插值，桥调用降到每 18–60 秒一次。
  useEffect(() => {
    if (!mapReady || !cinematicOrbit || cinematicFollow || reducedMotion) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const speed = ORBIT_DEG_PER_SECOND[cinematicOrbitSpeed] ?? ORBIT_DEG_PER_SECOND.medium;
    const chunk = 90;
    const durationMs = Math.max(2_000, (chunk / speed) * 1000);
    let nextBearing = cameraRef.current.bearing;

    const run = () => {
      if (cancelled) return;
      const map = mapRef.current;
      if (!map) return;
      if (AppState.currentState !== 'active') {
        timer = setTimeout(run, 1_000);
        return;
      }
      const target = (nextBearing + chunk) % 360;
      nextBearing = target;
      cameraRef.current = { bearing: target, tilt: cameraRef.current.tilt };
      void map.moveCamera(
        { bearing: target, tilt: cameraRef.current.tilt },
        durationMs,
      );
      timer = setTimeout(run, durationMs);
    };

    const start = async () => {
      const map = mapRef.current;
      if (!map) return;
      try {
        const camera = await map.getCameraPosition();
        if (cancelled) return;
        nextBearing = camera.bearing ?? cameraRef.current.bearing;
        cameraRef.current = {
          bearing: nextBearing,
          tilt: camera.tilt ?? cameraRef.current.tilt,
        };
      } catch {
        // 取不到相机时沿用当前记录
      }
      run();
    };

    void start();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      const map = mapRef.current;
      if (map) {
        void map
          .getCameraPosition()
          .then((camera) => {
            cameraRef.current = {
              bearing: camera.bearing ?? cameraRef.current.bearing,
              tilt: camera.tilt ?? cameraRef.current.tilt,
            };
            void map.moveCamera(
              {
                bearing: cameraRef.current.bearing,
                tilt: cameraRef.current.tilt,
              },
              0,
            );
          })
          .catch(() => {});
      }
    };
  }, [
    mapReady,
    cinematicOrbit,
    cinematicFollow,
    cinematicOrbitSpeed,
    reducedMotion,
  ]);

  // 跟随循环：仅跟随 100ms；跟随+巡游改为 200ms 命令 + 260ms 原生补间，
  // 避免 40ms 高频命令被桥合并成一顿一顿的相机跳步。
  useEffect(() => {
    if (!mapReady || !cinematicFollow) return;
    let cancelled = false;
    let last = Date.now();
    const commandMs = cinematicOrbit ? 200 : 100;
    const animationMs = commandMs + 60;

    const tick = () => {
      if (cancelled) return;
      if (AppState.currentState !== 'active') return;
      const now = Date.now();
      const delta = Math.max(0.04, (now - last) / 1000);
      last = now;

      if (cinematicFollow && now < cinematicHoldUntilRef.current) return;

      const state = useAtlasStore.getState();
      const bearing = cameraRef.current.bearing;

      if (cinematicOrbit && !reducedMotion) {
        const base = ORBIT_DEG_PER_SECOND[cinematicOrbitSpeed];
        const factor = cinematicFollow ? 0.5 : 1;
        cameraRef.current.bearing = (bearing + base * factor * delta) % 360;
      }

      if (cinematicFollow && !state.playing) {
        // 暂停时只保留巡游，不移动中心
      } else if (cinematicFollow) {
        let target = activePointRef.current;
        const shape = followRouteRef.current;
        if (shape) {
          const span = shape.endDate - shape.startDate;
          const fine =
            shape.staticRoute || span <= 0
              ? 1
              : Math.min(1, Math.max(0, (state.currentTime - shape.startDate) / span));
          const sample = sampleRouteAt(shape.geometry, shape.geometry.totalLength * fine);
          if (sample) target = toGcjPoint(sample.point);
        }
        if (target) {
          void mapRef.current?.moveCamera(
            {
              target,
              zoom: FOLLOW_ZOOM,
              bearing: cameraRef.current.bearing,
              tilt: cameraRef.current.tilt,
            },
            animationMs,
          );
          return;
        }
      }

      if (cinematicOrbit && !reducedMotion) {
        void mapRef.current?.moveCamera(
          {
            bearing: cameraRef.current.bearing,
            tilt: cameraRef.current.tilt,
          },
          animationMs,
        );
      }
    };

    const timer = setInterval(tick, commandMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    mapReady,
    cinematicFollow,
    cinematicOrbit,
    cinematicOrbitSpeed,
    reducedMotion,
  ]);

  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const viewAppliedRef = useRef(false);
  const cameraRef = useRef({
    bearing: mapAngle.rotation,
    tilt: mapAngle.pitch,
  });
  const activePointRef = useRef<MapPoint | null>(null);
  const followRouteRef = useRef<RouteShape | null>(null);
  const cinematicHoldUntilRef = useRef(0);
  const lastCinematicEventRef = useRef<string | null>(null);
  const lastViewSyncRef = useRef(0);
  const onMapLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setMapSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height },
    );
  }, []);

  const camera = useMemo(() => {
    if (mapView) return { lng: mapView.lng, lat: mapView.lat, zoom: mapView.zoom };
    if (!dataset) return null;
    return {
      lng: dataset.manifest.defaultView.center[0],
      lat: dataset.manifest.defaultView.center[1],
      zoom: dataset.manifest.defaultView.zoom,
    };
  }, [mapView, dataset]);

  /** 番号牌：按缩放与进度筛选后做屏幕空间避让，重叠时保留优先级高的。 */
  const visibleRouteLabels = useMemo(() => {
    const candidates = routeShapes
      .filter(
        (shape) =>
          shape.label &&
          zoom >= ROUTE_LABEL_MIN_ZOOM &&
          shape.progress >= ROUTE_LABEL_PROGRESS,
      )
      .sort((a, b) => a.label!.priority - b.label!.priority);

    if (!camera || mapSize.width <= 0 || mapSize.height <= 0) {
      return candidates.map((shape) => shape.label!);
    }

    const placed: ScreenRect[] = [];
    const result: Array<NonNullable<RouteShape['label']>> = [];
    for (const shape of candidates) {
      const label = shape.label!;
      const { x, y } = projectToScreen(label.point, camera, mapSize);
      const rect = estimateLabelRect(label.text, x, y);
      if (placed.some((item) => rectsOverlap(item, rect))) continue;
      placed.push(rect);
      result.push(label);
    }
    return result;
  }, [routeShapes, zoom, camera, mapSize]);

  /** 地区标注：已按优先级排序，再做屏幕空间避让与视口外裁剪。 */
  const visibleRegionLabels = useMemo(() => {
    if (regionLabels.length === 0) return [];
    if (!camera || mapSize.width <= 0 || mapSize.height <= 0) return regionLabels;

    const placed: ScreenRect[] = [];
    const result: typeof regionLabels = [];
    for (const region of regionLabels) {
      const { x, y } = projectToScreen(region.point, camera, mapSize);
      if (
        x < -80 ||
        x > mapSize.width + 80 ||
        y < -40 ||
        y > mapSize.height + 40
      ) {
        continue;
      }
      const rect = estimateLabelRect(region.text, x, y);
      if (placed.some((item) => rectsOverlap(item, rect))) continue;
      placed.push(rect);
      result.push(region);
    }
    return result;
  }, [regionLabels, camera, mapSize]);

  const [arrivals, setArrivals] = useState<ArrivalRippleSpec[]>([]);
  const lastProgressRef = useRef<Map<string, number>>(new Map());
  const lastArrivalAtRef = useRef(-Infinity);

  useEffect(() => {
    lastProgressRef.current.clear();
    lastArrivalAtRef.current = -Infinity;
    setArrivals([]);
  }, [dataset]);

  // 路线走完时放一圈抵达涟漪；拖动时间轴时按密度限流，与 Web 端一致
  useEffect(() => {
    if (!dataset) return;
    const now = Date.now();
    const spawned: ArrivalRippleSpec[] = [];
    for (const route of dataset.routes) {
      const key = `${route.properties.entityId}:${route.properties.order}:${route.properties.startDate}`;
      const progress = routeProgress(route, currentTime);
      const previous = lastProgressRef.current.get(key) ?? -1;
      if (previous > 0 && previous < 0.999 && progress >= 0.999) {
        if (now - lastArrivalAtRef.current >= ARRIVAL_MIN_GAP_MS) {
          const end = route.geometry.coordinates.at(-1);
          const entity = dataset.entitiesById.get(route.properties.entityId);
          if (end) {
            spawned.push({
              id: `${key}:${now}`,
              point: toGcjPoint(end),
              color: entity?.color ?? colors.cinnabar,
              createdAt: now,
            });
            lastArrivalAtRef.current = now;
          }
        }
      }
      lastProgressRef.current.set(key, progress);
    }
    if (spawned.length > 0) {
      setArrivals((prev) => [...prev, ...spawned].slice(-ARRIVAL_MAX_ACTIVE));
    }
  }, [currentTime, dataset]);

  const removeArrival = useCallback((id: string) => {
    setArrivals((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const allPoints = useMemo(() => {
    if (!dataset) return [];
    const points = dataset.routes.flatMap((route) =>
      route.geometry.coordinates.map(([lng, lat]) => toGcj(lng, lat)),
    );
    return points;
  }, [dataset]);

  useEffect(() => {
    viewAppliedRef.current = false;
  }, [dataset, selectedEventId]);

  useEffect(() => {
    if (!mapReady || !dataset) return;
    const timer = setTimeout(() => {
      if (viewAppliedRef.current) return;
      if (selectedEventId) {
        const event = dataset.eventsById.get(selectedEventId);
        if (event) {
          const point = toGcj(event.location.lng, event.location.lat);
          void mapRef.current?.moveCamera({ target: point, zoom: 6 }, 300);
          return;
        }
      }
      if (allPoints.length > 0) {
        void mapRef.current?.fitToCoordinates(allPoints, {
          paddingFactor: 0.15,
          minZoom: 4.5,
          maxZoom: 10,
          duration: 300,
        });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [mapReady, dataset, selectedEventId, allPoints]);

  // 深链/分享恢复视野：中心、缩放、俯仰、旋转一起应用
  useEffect(() => {
    if (!mapReady || !viewRequest) return;
    viewAppliedRef.current = true;
    const angle = useAtlasStore.getState().mapAngle;
    const pitch = viewRequest.view.pitch ?? angle.pitch;
    const rotation = viewRequest.view.rotation ?? angle.rotation;
    void mapRef.current
      ?.moveCamera(
        {
          target: {
            latitude: viewRequest.view.lat,
            longitude: viewRequest.view.lng,
          },
          zoom: viewRequest.view.zoom,
          bearing: rotation,
          tilt: pitch,
        },
        0,
      )
      .finally(() => useAtlasStore.setState({ viewRequest: null }));
  }, [mapReady, viewRequest]);

  useEffect(() => {
    if (!mapReady || !dataset || !regionFocus) return;
    const id = regionFocus.regionId;
    if (!dataset.regionsById.has(id)) return;
    const points: Array<{ latitude: number; longitude: number }> = [];
    const region = dataset.regionsById.get(id);
    if (region?.point) points.push(toGcj(region.point[0], region.point[1]));
    for (const event of dataset.events) {
      if (event.location.regionIds?.includes(id)) {
        points.push(toGcj(event.location.lng, event.location.lat));
      }
    }
    for (const route of dataset.routes) {
      if (!route.properties.regionIds?.includes(id)) continue;
      route.geometry.coordinates.forEach(([lng, lat], index) => {
        if (
          index === 0 ||
          index === route.geometry.coordinates.length - 1 ||
          index % 8 === 0
        ) {
          points.push(toGcj(lng, lat));
        }
      });
    }
    for (const child of dataset.regions) {
      if (!child.point) continue;
      if (regionAncestors(dataset.regionsById, child.id).some((item) => item.id === id)) {
        points.push(toGcj(child.point[0], child.point[1]));
      }
    }
    if (points.length === 0) return;
    if (points.length === 1) {
      void mapRef.current?.moveCamera({ target: points[0]!, zoom: 9 }, 300);
      return;
    }
    void mapRef.current?.fitToCoordinates(points, {
      paddingFactor: 0.2,
      minZoom: 4.5,
      maxZoom: 10,
      duration: 300,
    });
  }, [mapReady, dataset, regionFocus]);

  useEffect(() => {
    if (!mapReady || !dataset || !routeFocus) return;
    const route = dataset.routes.find(
      (item) =>
        item.properties.entityId === routeFocus.entityId &&
        item.properties.order === routeFocus.order,
    );
    if (!route) return;
    const points = route.geometry.coordinates.map(([lng, lat]) => toGcj(lng, lat));
    if (points.length === 0) return;
    if (points.length === 1) {
      void mapRef.current?.moveCamera({ target: points[0]!, zoom: 9 }, 300);
      return;
    }
    void mapRef.current?.fitToCoordinates(points, {
      paddingFactor: 0.2,
      minZoom: 4.5,
      maxZoom: 10,
      duration: 300,
    });
  }, [mapReady, dataset, routeFocus]);

  if (!dataset) return null;

  // 播放时不再需要隐藏地图/时间轴细节：线路由原生 CADisplayLink 独立绘制，
  // JS 线程即使被重渲染阻塞，也不会影响线路的 60fps。
  const detailTerritoryPolygons = territoryPolygons;
  const detailTerritoryLabels = territoryLabels;
  const detailAdminPolygons = adminPolygons;
  const detailProvinceLabels = provinceLabels;
  const detailMarkerGroups = markerGroups;
  const detailRouteLabels = visibleRouteLabels;
  const detailRegionLabels = visibleRegionLabels;

  const initial = toGcj(
    dataset.manifest.defaultView.center[0],
    dataset.manifest.defaultView.center[1],
  );
  const styleId = process.env.EXPO_PUBLIC_AMAP_STYLE_ID;

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onMapLayout}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialCameraPosition={{
          target: initial,
          zoom: dataset.manifest.defaultView.zoom,
          bearing: mapAngle.rotation,
          tilt: mapAngle.pitch,
        }}
        mapType={basemap === 'satellite' ? MapType.Satellite : MapType.Standard}
        scaleControlsEnabled
        compassEnabled={false}
        zoomControlsEnabled={false}
        labelsEnabled
        buildingsEnabled={false}
        scrollGesturesEnabled={!cinematicActive}
        zoomGesturesEnabled={!cinematicActive}
        rotateGesturesEnabled={!cinematicActive}
        tiltGesturesEnabled={!cinematicActive}
        customMapStyle={styleId ? { styleId } : undefined}
        onLoad={() => setMapReady(true)}
        onCameraMove={() => skiaOverlayRef.current?.requestProjection()}
        cameraEventThrottleMs={80}
        onMapPress={() => {
          stopCinematic();
          selectEvent(null);
          selectRoute(null);
        }}
        onCameraIdle={(event) => {
          skiaOverlayRef.current?.requestProjection();
          const camera = event.nativeEvent.cameraPosition;
          if (!camera.target) return;
          cameraRef.current = {
            bearing: camera.bearing ?? cameraRef.current.bearing,
            tilt: camera.tilt ?? cameraRef.current.tilt,
          };
          const now = Date.now();
          const state = useAtlasStore.getState();
          const anyCinematic = state.cinematicFollow || state.cinematicOrbit;
          if (anyCinematic && now - lastViewSyncRef.current < 400) return;
          lastViewSyncRef.current = now;
          setMapView({
            lng: camera.target.longitude,
            lat: camera.target.latitude,
            zoom: camera.zoom ?? dataset.manifest.defaultView.zoom,
            pitch: camera.tilt ?? mapAngle.pitch,
            rotation: camera.bearing ?? mapAngle.rotation,
          });
          setMapAngle(
            {
              pitch: camera.tilt ?? mapAngle.pitch,
              rotation: camera.bearing ?? mapAngle.rotation,
            },
            !anyCinematic,
          );
        }}
      >
        {detailTerritoryPolygons.map((polygon) => (
          <Polygon
            key={polygon.key}
            points={polygon.points}
            fillColor={polygon.fillColor}
            strokeColor={polygon.strokeColor}
            strokeWidth={polygon.strokeWidth}
            zIndex={8}
          />
        ))}

        {territoryPolygons
          .filter((polygon) => polygon.dashed)
          .map((polygon) => (
            <Polyline
              key={`territory-outline:${polygon.key}`}
              points={[...polygon.points, polygon.points[0]]}
              strokeColor={polygon.outlineColor}
              strokeWidth={1.4}
              dotted
              zIndex={9}
            />
          ))}

        {detailTerritoryLabels.map((label) => {
          const palette = labelPalette(label.color);
          return (
            <Marker
              key={label.key}
              position={label.point}
              cacheKey={`${label.key}:${label.text}`}
              zIndex={20}
            >
              <View
                style={[
                  styles.territoryLabel,
                  { backgroundColor: palette.tint, borderColor: palette.border },
                ]}
              >
                <Text
                  style={[
                    styles.territoryLabelText,
                    {
                      color: palette.accent,
                      fontStyle: label.italic ? 'italic' : 'normal',
                    },
                  ]}
                >
                  {label.text}
                </Text>
              </View>
            </Marker>
          );
        })}

        {detailAdminPolygons.map((polygon) => (
          <Polygon
            key={polygon.key}
            points={polygon.points}
            fillColor={polygon.fillColor}
            strokeColor={polygon.strokeColor}
            strokeWidth={polygon.strokeWidth}
            zIndex={10}
          />
        ))}

        {routeShapes.map((shape) => {
          // 当前事件的线路整体抬高，避免被路线番号牌、其它事件圆点遮挡
          const z = (base: number) => base + (shape.active ? ACTIVE_ROUTE_Z_BOOST : 0);
          // 当前发光线路的「未走/已走/彗星」由 deck.gl 的 WebView 绘制，
          // 原生这一层要隐藏，否则 500ms 粗节拍的线尾会露出来继续顿。
          const webRendered = glowRoutes[0]?.key === shape.key;
          return (
            <Fragment key={shape.key}>
              {/* 未尽之路不再画：只保留主体色已走线，避免浅色虚线 */}

              {!webRendered && shape.active ? (
                <Polyline
                  points={shape.points}
                  strokeColor={withAlpha(shape.color, 0.2)}
                  strokeWidth={shape.strokeWidth + 2.5}
                  zIndex={z(49)}
                />
              ) : null}

              {!webRendered && followedRoute?.shape.key === shape.key ? (
                <Polyline
                  points={shape.points}
                  strokeColor={withAlpha(shape.color, 0.16)}
                  strokeWidth={shape.strokeWidth + 6}
                  zIndex={z(55)}
                />
              ) : null}

              {!webRendered ? (
                <Polyline
                  points={shape.points}
                  strokeColor={withAlpha(shape.color, shape.opacity)}
                  strokeWidth={shape.strokeWidth}
                  dotted={shape.active ? false : shape.dotted}
                  zIndex={z(50)}
                  onPolylinePress={() =>
                    selectRoute({ entityId: shape.entityId, order: shape.order })
                  }
                />
              ) : null}

              {/* 防御齿线：只显示已经被时间轴“画到”的部分 */}
              {shape.ticks
                .filter((tick) => tick.progress <= shape.progress + 0.001)
                .map((tick) => (
                  <Polyline
                    key={tick.key}
                    points={tick.points}
                    strokeColor={shape.color}
                    strokeWidth={1.4}
                    zIndex={z(52)}
                  />
                ))}

              {/* 据点：起点在路线出现后显示，终点在路线走完后显示 */}
              {shape.strongpoints
                .filter((point) =>
                  point.progress === 0 ? shape.progress > 0 : shape.progress >= 0.999,
                )
                .map((point) => (
                  <Marker
                    key={point.key}
                    position={point.point}
                    cacheKey={point.key}
                    zIndex={z(90)}
                  >
                    <View style={[styles.strongpoint, { backgroundColor: shape.color }]} />
                  </Marker>
                ))}
            </Fragment>
          );
        })}

        {/* 当前线路：iOS 用原生 setPolylineWithCoordinates 逐帧更新；Android 降级 */}
        {Platform.OS === 'ios' ? (
          <AnimatedRoutePolyline route={glowRoutes[0] ?? null} />
        ) : (
          <ActiveRouteLayer route={glowRoutes[0] ?? null} zoom={zoom} />
        )}

        {selectedShape && selectedShape.points.length >= 2 ? (
          <>
            <Polyline
              points={selectedShape.points}
              strokeColor="#f3ead9"
              strokeWidth={9}
              zIndex={selectedShape.active ? 240 : 78}
            />
            <Polyline
              points={selectedShape.points}
              strokeColor="#8c2f24"
              strokeWidth={4.5}
              zIndex={selectedShape.active ? 241 : 79}
            />
          </>
        ) : null}

        {detailRouteLabels
          .filter((label) => !headLabelStaticKeys.has(label.key))
          .map((label) => {
          const palette = labelPalette(label.color);
          return (
            <Marker
              key={label.key}
              position={label.point}
              cacheKey={`${label.key}:${label.text}`}
              zIndex={label.active ? 120 + ACTIVE_ROUTE_Z_BOOST : 120}
              onMarkerPress={() =>
                selectRoute({ entityId: label.entityId, order: label.order })
              }
            >
              <View
                style={[
                  styles.routeLabel,
                  { backgroundColor: palette.tint, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.routeLabelText, { color: palette.accent }]}>
                  {label.text}
                </Text>
              </View>
            </Marker>
          );
        })}

        {routeHeadLabels.map((label) => {
          const palette = labelPalette(label.color);
          return (
            <Marker
              key={`route-head-label:${label.key}`}
              position={label.point}
              anchor={{ x: 0.5, y: 1 }}
              centerOffset={{ x: 0, y: -8 }}
              cacheKey={`route-head-label:${label.key}:${label.text}`}
              zIndex={110}
            >
              <View
                style={[
                  styles.headLabel,
                  { backgroundColor: palette.tint, borderColor: palette.border },
                ]}
              >
                <Text
                  style={[styles.headLabelText, { color: palette.accent }]}
                  numberOfLines={1}
                >
                  {label.text}
                </Text>
              </View>
            </Marker>
          );
        })}

        {detailProvinceLabels.map((province) => (
          <Marker
            key={province.key}
            position={province.point}
            cacheKey={province.key}
            zIndex={32}
            onMarkerPress={() => toggleRegion(province.regionId)}
          >
            <View style={styles.provinceLabel}>
              <Text style={styles.provinceLabelText}>{province.text}</Text>
            </View>
          </Marker>
        ))}

        {detailRegionLabels.map((region) => (
          <Marker
            key={`region:${region.id}`}
            position={region.point}
            cacheKey={`region:${region.id}:${region.selected ? 1 : 0}`}
            zIndex={30}
            onMarkerPress={() => toggleRegion(region.id)}
          >
            <View
              style={[
                styles.regionLabel,
                region.kind === 'place' && styles.regionLabelPlace,
                region.kind === 'approx' && styles.regionLabelApprox,
                region.selected && styles.regionLabelSelected,
              ]}
            >
              <Text
                style={[
                  styles.regionLabelText,
                  region.kind === 'place' && styles.regionLabelTextPlace,
                  region.kind === 'approx' && styles.regionLabelTextApprox,
                  region.selected && styles.regionLabelTextSelected,
                ]}
              >
                {region.text}
              </Text>
            </View>
          </Marker>
        ))}

        <ArrivalRipples ripples={arrivals} zoom={zoom} onDone={removeArrival} />

        {detailMarkerGroups.map((group) => {
          const visible = group.events.filter((event) => eventStart(event) <= currentTime);
          if (visible.length === 0) return null;

          // 与 Web 一致：同一圆点只显示当前时间最新的事件，旧事件被覆盖。
          const latestVisible = latestEventAt(visible, currentTime);
          if (!latestVisible) return null;

          const offset = group.offset ?? [0, 0];
          const point = toGcj(group.center[0] + offset[0], group.center[1] + offset[1]);
          const entity = dataset.entitiesById.get(latestVisible.entityIds[0] ?? '');
          const markerColor = entity?.color ?? colors.cinnabar;
          const active = latestVisible.id === latest?.id;
          const followed = active ? followedRoute : null;
          const markerPoint = followed ? followed.point : point;
          const entityName = entity ? resolveLocalized(entity.name, locale) : '';
          const eventName = resolveLocalized(latestVisible.name, locale);
          const importance = latestVisible.importance ?? 1;
          const threshold = EVENT_LABEL_ZOOM[importance] ?? 99;
          const showLabel = active || (!playing && zoom >= threshold);
          const count = visible.length;
          const cluster = count > 2;
          const muted = Boolean(
            playing &&
              latest &&
              !latestVisible.entityIds.some((id) => latest.entityIds.includes(id)),
          );
          const palette = labelPalette(markerColor);
          const markerHeight = showLabel ? EVENT_MARKER_HEIGHT : EVENT_DOT_SLOT;
          const dotCenter = showLabel ? EVENT_DOT_CENTER_FROM_TOP : EVENT_DOT_SLOT / 2;

          return (
            <Marker
              key={group.key}
              position={markerPoint}
              // 锚点落在圆点中心：圆点与涟漪同心，标签向上展开。
              anchor={{ x: 0.5, y: dotCenter / markerHeight }}
              centerOffset={{ x: 0, y: markerHeight / 2 - dotCenter }}
              cacheKey={`${group.key}:${latestVisible.id}:${active ? 1 : 0}:${showLabel ? 1 : 0}:${count}`}
              zIndex={active ? ACTIVE_EVENT_Z : 100}
              onMarkerPress={() => {
                pause();
                selectEvent(latestVisible.id);
              }}
            >
              <View style={[styles.eventMarker, muted && styles.eventMarkerMuted]}>
                {showLabel ? (
                  <View
                    style={[
                      styles.eventLabel,
                      active
                        ? { backgroundColor: palette.solid, borderColor: palette.solid }
                        : { backgroundColor: palette.tint, borderColor: palette.border },
                    ]}
                  >
                    {entityName ? (
                      <Text
                        style={[
                          styles.eventLabelEntity,
                          { color: active ? palette.onSolidSub : palette.accent },
                        ]}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {entityName}
                      </Text>
                    ) : null}
                    <Text
                      style={[
                        styles.eventLabelText,
                        { color: active ? palette.onSolid : colors.ink },
                      ]}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                    >
                      {eventName}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.dotSlot}>
                  <View
                    style={[
                      styles.dot,
                      cluster && !active ? styles.dotCluster : null,
                      cluster && !active
                        ? { backgroundColor: palette.tint, borderColor: markerColor }
                        : { backgroundColor: markerColor },
                      active ? styles.dotActive : null,
                      active && cluster
                        ? { backgroundColor: markerColor, borderColor: colors.parchment }
                        : null,
                      active && hasActiveTrail ? { opacity: 0 } : null,
                    ]}
                  >
                    {cluster && !active ? (
                      <Text style={[styles.dotCount, { color: palette.accent }]}>
                        {count > 99 ? '99+' : count}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
            </Marker>
          );
        })}
      </MapView>

      <RouteSkiaOverlay
        ref={skiaOverlayRef}
        mapRef={mapRef}
        mapSize={mapSize}
        route={glowRoutes[0] ?? null}
        heads={routeHeads}
      />

      <AnimatedPressable
        style={styles.mapSettingsButton}
        onPress={() => setSettingsOpen(true)}
      >
        <View style={styles.mapSettingsDotRow}>
          <View style={styles.mapSettingsCompass}>
            <Text
              style={[
                styles.mapSettingsCompassArrow,
                { transform: [{ rotate: `${mapAngle.rotation}deg` }] },
              ]}
            >
              ▲
            </Text>
          </View>
          <Text style={styles.mapSettingsText}>{t('map.view')}</Text>
          <Text style={styles.mapSettingsValue}>
            {Math.round(mapAngle.pitch)}°
          </Text>
          {cinematicFollow || cinematicOrbit ? (
            <View style={styles.mapSettingsActiveDot} />
          ) : null}
        </View>
      </AnimatedPressable>

      {cinematicFollow || cinematicOrbit ? (
        <AnimatedPressable style={styles.cinematicExit} onPress={stopCinematic}>
          <Text style={styles.cinematicExitText}>{t('map.camera.exit')}</Text>
        </AnimatedPressable>
      ) : null}

      <MapSettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        mapRef={mapRef}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mapSettingsButton: {
    position: 'absolute',
    right: 14,
    bottom: 232,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    backgroundColor: colors.parchment + 'F2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    shadowColor: colors.ink,
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  mapSettingsDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mapSettingsText: { fontSize: 11, color: colors.inkSoft },
  mapSettingsCompass: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.parchment,
  },
  mapSettingsCompassArrow: {
    fontSize: 10,
    lineHeight: 12,
    color: colors.cinnabar,
  },
  mapSettingsValue: {
    fontSize: 11,
    color: colors.ink,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  mapSettingsActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.cinnabar,
  },
  cinematicExit: {
    position: 'absolute',
    right: 14,
    bottom: 276,
    borderRadius: radii.pill,
    backgroundColor: colors.cinnabar,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: colors.ink,
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  cinematicExitText: {
    fontSize: 11,
    color: colors.parchment,
    fontWeight: '600',
  },
  eventMarker: { alignItems: 'center', gap: 2 },
  eventMarkerMuted: { opacity: 0.26 },
  eventLabel: {
    maxWidth: 220,
    borderRadius: 5,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
    gap: 1,
    alignItems: 'flex-start',
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  eventLabelEntity: {
    maxWidth: 200,
    fontSize: 9,
    lineHeight: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  eventLabelText: {
    maxWidth: 202,
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
  },
  // 固定尺寸的槽位：激活时放大圆点也不会被 Marker 的截图边界裁掉
  dotSlot: {
    width: EVENT_DOT_SLOT,
    height: EVENT_DOT_SLOT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.parchment,
  },
  dotActive: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
    borderWidth: 2,
    borderColor: colors.parchment,
  },
  dotCluster: {
    width: 21,
    height: 21,
    borderRadius: 10.5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotCount: {
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
  provinceLabel: {
    backgroundColor: colors.parchment + 'E6',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '44',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  provinceLabelText: { fontSize: 11, fontWeight: '700', color: colors.ink },
  regionLabel: {
    backgroundColor: colors.parchment + 'DD',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '33',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  regionLabelPlace: {
    borderColor: colors.moss + '55',
    backgroundColor: colors.parchment + 'B3',
  },
  regionLabelApprox: {
    borderStyle: 'dashed',
    borderColor: colors.ochre + '88',
    backgroundColor: colors.parchment + 'C7',
  },
  regionLabelSelected: {
    borderColor: colors.cinnabar + '99',
    backgroundColor: colors.cinnabar + '1A',
  },
  regionLabelText: { fontSize: 9, color: colors.ink },
  regionLabelTextPlace: { color: colors.moss, fontSize: 8 },
  regionLabelTextApprox: { color: colors.ochre },
  regionLabelTextSelected: { color: colors.cinnabar, fontWeight: '700' },
  strongpoint: {
    width: 9,
    height: 9,
    borderRadius: 1,
    borderWidth: 2,
    borderColor: colors.parchment,
  },
  territoryLabel: {
    backgroundColor: 'rgba(247,241,229,0.78)',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  territoryLabelText: { fontSize: 12, fontWeight: '600' },
  routeLabel: {
    backgroundColor: colors.parchment + 'E6',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  routeLabelText: { fontSize: 10, fontWeight: '700' },
  headLabel: {
    backgroundColor: colors.parchment + 'E6',
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 1,
    maxWidth: 110,
  },
  headLabelText: { fontSize: 9, fontWeight: '600' },
});
