import type {
  AtlasDataset,
  AtlasEvent,
  AtlasFilters,
  AtlasRegion,
  AtlasRouteFeature,
  AtlasTerritoryFeature,
  Locale,
  MessageKey,
  RouteGeometry,
} from '@atlas/shared';
import {
  applyEventFilters,
  buildRouteDisplayGeometry,
  clusterEvents,
  eventStart,
  latestEventAt,
  matchesRegionFilter,
  isRegionDescendant,
  parseDateString,
  partialPathAt,
  regionAncestors,
  regionShortName,
  resolveLocalized,
  routeLabelPoint,
  routeProgress,
  routeStyleForSegmentType,
  sampleRouteAt,
  segmentTypeLabel,
  territoryVisualStyle,
  trailPath,
  wgs84ToGcj02,
} from '@atlas/shared';
import { useEffect, useRef, useState } from 'react';
import { amapStyleId, loadAMap } from '../../map/amap';
import { RouteEffectLayer } from '../../map/webgl-effects';
import { MapAngleControl } from './MapAngleControl';
import { useAtlasStore, type OrbitSpeed } from '../../stores/useAtlasStore';
import { useI18n } from '../../hooks/useI18n';
import { RouteTooltip } from './RouteTooltip';

const INITIAL_CENTER: [number, number] = [106.5, 32];
const BUBBLE_MIN_GAP_MS = 1200;
/** 拖动时间轴时的事件信息条：跟手更新，不需要播放时那么长的间隔 */
const SCRUB_BUBBLE_MIN_GAP_MS = 120;
const DEFENSE_TICK_INTERVAL_M = 24000;
const DEFENSE_TICK_MIN_ZOOM = 6;
const ROUTE_LABEL_MIN_ZOOM = 6;
const ROUTE_LABEL_PROGRESS = 0.45;
const ROUTE_HEAD_MIN_ZOOM = 5;
const ROUTE_LABEL_PADDING_PX = 3;
/** 线头尾迹长度（米），只画在活跃路线的线头后方 */
/** 抵达涟漪持续时间 */
const ROUTE_ARRIVAL_MS = 1500;
/** 拖动时间轴时限制涟漪密度：同时最多几圈、两圈之间至少隔多久 */
const ARRIVAL_MAX_ACTIVE = 6;
const ARRIVAL_MIN_GAP_MS = 90;
/** 未尽之路（淡墨预告线）最低缩放 */
const ROUTE_GHOST_MIN_ZOOM = 5;
/** 到达该缩放级别后按精确坐标拆分圆点，不同地点各有自己的点 */
const MARKER_SPLIT_ZOOM = 12;
/**
 * 当前事件所属线路整体抬高的层级偏移。
 * 普通路线最高是番号牌 120、事件圆点 130，抬高 150 后线路落在 192–220，
 * 压过所有普通标注；当前事件圆点再用 400 压在线路之上。
 */
const ACTIVE_ROUTE_Z_BOOST = 150;
const ACTIVE_EVENT_Z = 400;
/**
 * 流光最低缩放。再远时线路已缩成细线，粒子会互相叠成噪声。
 */
const FLOW_MIN_ZOOM = 4.5;
/** 巡游速度（度/秒）；跟随同时开启时再乘 0.5，避免晕 */
const ORBIT_DEG_PER_SECOND: Record<OrbitSpeed, number> = {
  slow: 1.5,
  medium: 3,
  fast: 5,
};
/** 事件标签分级：重要事件在低缩放也保留，普通事件只在放大或悬停时出现 */
const EVENT_LABEL_ZOOM: Record<number, number> = { 3: 5, 2: 7, 1: 9 };
const EVENT_LABEL_MAX_WIDTH = 220;
/**
 * 发生在固定地点、没有行进箭头的事件类别：即使同主体路线正好经过，
 * 也不把标签拖到线头上。其余类别（行军、渡口、战斗、会师等）按路线跟随。
 */
const FIXED_EVENT_CATEGORIES = new Set([
  '会议',
  '重要会议',
  '政权',
  '根据地',
  '建制',
  '牺牲',
]);

interface LineEntry {
  feature: AtlasRouteFeature;
  geometry: RouteGeometry;
  line: any;
  /** 未尽之路：整条路线的淡墨虚线，行进时垫在实线下面 */
  ghost: any | null;
  /** 线头后方的光晕尾迹 */
  trail: any | null;
  label: any | null;
  /** 番号牌已换算到 GCJ-02 的落点，用于屏幕空间避让 */
  labelPoint: [number, number] | null;
  labelText: string;
  labelPriority: number;
  /** 线头箭头：随播放沿路线移动 */
  head: { marker: any; element: HTMLElement } | null;
  /** 当前时间进度，供标签避让与线头箭头复用 */
  progress: number;
  ticks: Array<{ marker: any; progress: number }>;
  strongpoints: Array<{ marker: any; progress: number }>;
  /** 原始线宽与透明度，缩放、聚焦时在此基础上调整 */
  baseWeight: number;
  baseOpacity: number;
  /** 主体原色，聚焦切换后用于还原 */
  color: string;
  /** 淡出为灰线（非当前讲解主体） */
  ghosted: boolean;
  /** 当前讲解主体：线加粗、保持原色 */
  emphasized: boolean;
  dimmed: boolean;
  /** 播放时非当前事件主体的线路：整体压暗，突出当前行动 */
  muted: boolean;
  /** 讲解播放中：已结束 30 天以上的历史路线进一步淡出（如被抽走的围剿线），避免和当前行动混淆 */
  stale: boolean;
  /** 是否为当前事件所属线路（层级整体抬高） */
  active: boolean;
}

interface RouteTipState {
  x: number;
  y: number;
  title: string;
  meta: string;
  detail?: string;
}

interface ScreenRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface MarkerEntry {
  events: AtlasEvent[];
  marker: any;
  element: HTMLButtonElement;
  /** 标签里的主体名（如「韩愈」），与事件名分开展示，避免只靠圆点颜色认主体 */
  entityEl: HTMLSpanElement;
  nameEl: HTMLSpanElement;
  countEl: HTMLSpanElement;
  /** 当前呈现的事件 id，用于避免播放时每帧重设位置与文案 */
  displayedId: string | null;
  /** 是否为最新的高亮事件，用于抬高层级避免标题被其他事件遮挡 */
  active: boolean;
  /** 当前事件的等级：3 为关键事件，低缩放也保留标签 */
  importance: number;
  /** 已换算到 GCJ-02 的落点，用于标签避让 */
  point: [number, number];
  /** 同坐标多主体拆点时的经纬度偏移（度），避免两个主体互相盖住 */
  offset: [number, number];
  /** 该聚合点发生过的历史事件数 */
  count: number;
  entityText: string;
  nameText: string;
}

interface MarkerGroup {
  key: string;
  events: AtlasEvent[];
  center: [number, number];
  /** 同坐标多主体拆点时的偏移（度） */
  offset?: [number, number];
}

interface TerritoryEntry {
  feature: AtlasTerritoryFeature;
  polygons: any[];
  label: any;
}

interface RegionLabelEntry {
  region: AtlasRegion;
  label: any;
  text: string;
  point: [number, number];
}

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

function toGcjPoint(coordinate: [number, number]): [number, number] {
  const point = wgs84ToGcj02(coordinate[0], coordinate[1]);
  return [point.lng, point.lat];
}

/**
 * 每个圆点只呈现当前时间最新的事件：
 * 时间推进到同一地点的新事件后，旧事件即被覆盖隐藏，标题也随之换成新事件。
 */
function applyEventMarkerState(
  entry: MarkerEntry,
  time: number,
  latestId: string | undefined,
  entitiesById: AtlasDataset['entitiesById'],
  locale: Locale,
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
  preferOngoing: boolean,
): void {
  const event = latestEventAt(entry.events, time, { preferOngoing });
  if (!event) {
    entry.displayedId = null;
    entry.element.classList.remove('atlas-marker--active', 'atlas-marker--labeled');
    entry.marker.hide();
    return;
  }

  if (entry.displayedId !== event.id) {
    const entityId = event.entityIds[0];
    const entity = entityId ? entitiesById.get(entityId) : undefined;
    const point = wgs84ToGcj02(
      event.location.lng + entry.offset[0],
      event.location.lat + entry.offset[1],
    );
    const name = resolveLocalized(event.name, locale);
    const entityName = entity ? resolveLocalized(entity.name, locale) : '';
    const color = entity?.color ?? '#8c2f24';
    const count = entry.events.filter((item) => eventStart(item) <= time).length;

    entry.displayedId = event.id;
    entry.point = [point.lng, point.lat];
    entry.importance = event.importance ?? 1;
    entry.entityText = entityName;
    entry.nameText = name;
    entry.count = count;
    entry.marker.show();
    entry.marker.setPosition([point.lng, point.lat]);
    entry.element.style.setProperty('--marker-color', color);
    applyLabelPalette(entry.element, color);
    entry.element.dataset.importance = String(entry.importance);
    entry.entityEl.textContent = entityName;
    entry.nameEl.textContent = name;
    entry.countEl.textContent = count > 99 ? '99+' : count > 2 ? String(count) : '';
    entry.element.classList.toggle('atlas-marker--cluster', count > 2);
    entry.element.setAttribute(
      'aria-label',
      t('map.eventLabel', { name: entityName ? `${entityName} · ${name}` : name }),
    );

    // 新事件出现时给一个极轻的落点动效；播放中每秒都可能换点，不叠加动画
    if (!prefersReducedMotion()) {
      entry.element.classList.remove('atlas-marker--enter');
      void entry.element.offsetWidth;
      entry.element.classList.add('atlas-marker--enter');
    }
  }

  const active = event.id === latestId;
  if (entry.active !== active) {
    entry.active = active;
    // 高亮事件的标题必须压在其它圆点与标题之上，避免被遮挡
    entry.marker.setzIndex(active ? ACTIVE_EVENT_Z : 100);
  }
  entry.element.classList.toggle('atlas-marker--active', active);
  entry.element.classList.toggle('atlas-marker--key', entry.importance >= 3);
}

/**
 * 事件/番号标签的纸色跟随主体色：
 * 非当前事件用主体色 14% 的浅染底，当前事件用主体色实底；
 * 再按主体色亮度选择深墨或纸白文字，浅色主体（如陕北红军的粉红）也能读清。
 */
interface LabelPalette {
  /** 非当前事件的浅染底色 */
  tint: string;
  /** 浅染底的描边 */
  border: string;
  /** 非当前事件的主体名颜色（浅色主体会压深） */
  accent: string;
  /** 当前事件的实底颜色 */
  solid: string;
  /** 实底上的主文字颜色 */
  onSolid: string;
  /** 实底上的主体名颜色 */
  onSolidSub: string;
}

const PAPER_RGB: [number, number, number] = [250, 246, 238];
const INK_RGB: [number, number, number] = [43, 36, 29];

function hexToRgb(value: string): [number, number, number] {
  const hex = value.trim().replace('#', '');
  if (hex.length === 3) {
    return [
      parseInt(hex[0]! + hex[0]!, 16),
      parseInt(hex[1]! + hex[1]!, 16),
      parseInt(hex[2]! + hex[2]!, 16),
    ];
  }
  if (hex.length >= 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return [140, 47, 36];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  ratio: number,
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * ratio),
    Math.round(a[1] + (b[1] - a[1]) * ratio),
    Math.round(a[2] + (b[2] - a[2]) * ratio),
  ];
}

function rgbaCss(rgb: [number, number, number], alpha = 1): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function labelPalette(color: string): LabelPalette {
  const rgb = hexToRgb(color);
  const light = relativeLuminance(rgb) > 0.2;
  return {
    tint: rgbaCss(mixRgb(rgb, PAPER_RGB, 0.86), 0.96),
    border: rgbaCss(rgb, 0.5),
    accent: light ? rgbaCss(mixRgb(rgb, INK_RGB, 0.55)) : rgbaCss(rgb),
    solid: rgbaCss(rgb),
    onSolid: light ? '#2b241d' : '#faf6ee',
    onSolidSub: light
      ? rgbaCss(mixRgb(rgb, INK_RGB, 0.45), 0.9)
      : rgbaCss(mixRgb(rgb, [255, 255, 255], 0.55), 0.95),
  };
}

function applyLabelPalette(element: HTMLElement, color: string): void {
  const palette = labelPalette(color);
  element.style.setProperty('--label-bg', palette.tint);
  element.style.setProperty('--label-border', palette.border);
  element.style.setProperty('--label-accent', palette.accent);
  element.style.setProperty('--label-solid', palette.solid);
  element.style.setProperty('--label-on-solid', palette.onSolid);
  element.style.setProperty('--label-on-solid-sub', palette.onSolidSub);
}

/**
 * 找出「这个事件对应的路线段」：只认「同主体、且事件日期落在行军时段内」的路线。
 * 防线没有行进箭头，不参与；尚未开始（progress 为负）的路线也不参与。
 * 事件日期不落在任何一段的时段内时返回 undefined，让标记停在事件原始坐标——
 * 不能退而跟「之前最近开始的一段」，否则会把标记拖到无关旧路线的终点
 * （例如滇军金沙江封锁被拖到上一段「驰援贵阳」的终点贵阳）。
 */
function routeForEvent(
  event: AtlasEvent,
  entries: Iterable<LineEntry>,
): LineEntry | undefined {
  if (event.extensions?.routeEvent === false) return undefined;
  if (FIXED_EVENT_CATEGORIES.has(event.category)) return undefined;

  const time = eventStart(event);
  let best: LineEntry | undefined;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const entry of entries) {
    const properties = entry.feature.properties;
    if (properties.segmentType === 'defense') continue;
    if (!event.entityIds.includes(properties.entityId)) continue;

    const start = parseDateString(properties.startDate);
    const end = parseDateString(properties.endDate);
    if (time < start || time > end) continue;
    // 事件日期恰为路线起点时 progress 为 0，此时线头就在起点，可以跟
    if (entry.progress < 0) continue;

    // 多主体事件（如会师）优先跟事件的第一主体，避免跟到另一方
    const entityRank = properties.entityId === event.entityIds[0] ? 0 : 1;
    const score = entityRank * 1e11;

    if (score < bestScore) {
      best = entry;
      bestScore = score;
    }
  }

  return best;
}

/**
 * 事件标签跟随路线箭头：取该事件对应路线在当前时间的线头位置。
 * 路线尚未开始、或找不到对应路线时，保持在事件原始坐标。
 */
function eventFollowPoint(
  event: AtlasEvent,
  entries: Iterable<LineEntry>,
): { point: [number, number]; route: LineEntry } | null {
  const route = routeForEvent(event, entries);
  if (!route) return null;

  const distance = route.geometry.totalLength * Math.min(1, route.progress);
  const sample = sampleRouteAt(route.geometry, distance);
  if (!sample) return null;

  const point = wgs84ToGcj02(sample.point[0], sample.point[1]);
  return { point: [point.lng, point.lat], route };
}

/**
 * 事件标签的显示规则：只让「当前事件」和「关键事件」常驻，
 * 其余在放大到一定级别后才出现，悬停时由 CSS 兜底。
 * 这样全国视角不再被几十条小药丸盖住，线路与地形重新成为主角。
 */
function updateEventLabelVisibility(
  entry: MarkerEntry,
  zoom: number,
  playing: boolean,
  activeId: string | undefined,
  focusIds: ReadonlySet<string>,
  map: any,
  AMap: any,
  placedRects: ScreenRect[],
): ScreenRect | null {
  const active = entry.displayedId !== null && entry.displayedId === activeId;
  const threshold = EVENT_LABEL_ZOOM[entry.importance] ?? 99;
  const storyFocusing = focusIds.size > 0;
  const focused =
    storyFocusing && entry.displayedId !== null && focusIds.has(entry.displayedId);
  // 讲解中只给「本段相关事件」挂常驻标签，其余事件点退到背景，不再抢字。
  const wanted = storyFocusing
    ? focused
    : active || (!playing && zoom >= threshold);

  if (!wanted) {
    entry.element.classList.remove('atlas-marker--labeled');
    return null;
  }

  const containerPoint = map.lngLatToContainer(
    new AMap.LngLat(entry.point[0], entry.point[1]),
  );
  const text = entry.entityText ? `${entry.entityText} · ${entry.nameText}` : entry.nameText;

  // 先挂上标签再量实际尺寸：标签是两行、宽度随主体名长短变化，
  // 用公式估算会把「中央红军（红一方面军）」这种长主体名算宽一倍（220 vs 实测 125），
  // 要么漏判重叠、要么把本来放得下的标签挤掉。
  entry.element.classList.add('atlas-marker--labeled');
  const rect =
    measureEventLabelRect(entry.element, map) ??
    estimateEventLabelRect(text, containerPoint.x, containerPoint.y);

  if (!active && placedRects.some((placed) => rectsOverlap(placed, rect))) {
    entry.element.classList.remove('atlas-marker--labeled');
    return null;
  }

  return rect;
}

/**
 * 讲解焦点：本段 eventIds（含一层 relatedIds）对应的事件与主体集合。
 * 地图用事件集合淡化无关事件，用主体集合淡化无关路线。
 */
function storyFocusContext(dataset: AtlasDataset, focusIds: ReadonlySet<string>) {
  const events: AtlasEvent[] = [];
  const entityIds = new Set<string>();
  for (const id of focusIds) {
    const event = dataset.eventsById.get(id);
    if (!event) continue;
    events.push(event);
    for (const entityId of event.entityIds) entityIds.add(entityId);
  }
  return { events, entityIds };
}

/**
 * 当前事件所属线路前置：线、未尽之路、尾迹、番号牌、线头、齿线、据点一起抬高，
 * 避免被其它事件圆点、番号牌或地区标注盖住。
 */
function applyLineZIndex(entry: LineEntry, active: boolean): void {
  if (entry.active === active) return;
  entry.active = active;
  const boost = active ? ACTIVE_ROUTE_Z_BOOST : 0;
  entry.line.setOptions({ zIndex: 50 + boost });
  entry.ghost?.setOptions({ zIndex: 42 + boost });
  entry.trail?.setOptions({ zIndex: 56 + boost });
  entry.label?.setOptions({ zIndex: 120 + boost });
  entry.head?.marker.setzIndex(58 + boost);
  for (const tick of entry.ticks) tick.marker.setzIndex(52 + boost);
  for (const point of entry.strongpoints) point.marker.setzIndex(90 + boost);
}

/** 非当前讲解主体的路线统一退成浅灰，避免多支红军同色分不清。 */
const GHOST_ROUTE_COLOR = '#A8A29E';

/**
 * 按「压暗 / 淡出 / 聚焦」三种状态重设线样式。
 * 缩放与聚焦都改线宽，集中在一处算，避免两个 effect 互相覆盖。
 */
function applyLineStyle(entry: LineEntry, zoomScale: number): void {
  if (entry.ghosted) {
    entry.line.setOptions({
      strokeColor: GHOST_ROUTE_COLOR,
      strokeWeight: Math.max(1, entry.baseWeight * zoomScale * 0.8),
      strokeOpacity: 0.22,
    });
    return;
  }
  entry.line.setOptions({
    strokeColor: entry.color,
    strokeWeight:
      entry.baseWeight * zoomScale * (entry.emphasized ? 1.25 : 1) * (entry.stale ? 0.8 : 1),
    strokeOpacity:
      entry.baseOpacity *
      (entry.dimmed ? 0.32 : 1) *
      (entry.muted ? 0.35 : 1) *
      (entry.stale ? 0.2 : 1),
  });
}

interface TerritoryVisibilityState {
  activeEntityIds: ReadonlySet<string>;
  currentTime: number;
  showTerritories: boolean;
  showAdminBoundaries: boolean;
  zoom: number;
}

/**
 * 时代疆域与历史省界：按时间、图层开关、实体筛选同步可见性。
 *
 * 图层重建后必须立即调用一次：AMap 的多边形创建时是隐藏的，若只依赖
 * 「时间变化」effect 去显示，遇到重建但依赖没变的渲染就会整层消失，
 * 直到下一次缩放才恢复。
 */
function applyTerritoryVisibility(
  entries: Map<string, TerritoryEntry>,
  dataset: AtlasDataset,
  filters: AtlasFilters,
  state: TerritoryVisibilityState,
) {
  // 纯疆域实体（没有路线与事件）不参与图例筛选，始终跟随「时代疆域遮罩」显示。
  const entitiesWithData = new Set([
    ...dataset.routes.map((route) => route.properties.entityId),
    ...dataset.events.flatMap((event) => event.entityIds),
  ]);

  for (const entry of entries.values()) {
    const { feature } = entry;
    const start = parseDateString(feature.properties.startDate);
    const end = parseDateString(feature.properties.endDate);
    const entityId = feature.properties.entityId;
    const ext = feature.properties.extensions ?? {};
    const isAdmin = ext.kind === 'admin-boundary';
    const regionId = typeof ext.regionId === 'string' ? ext.regionId : undefined;
    const selected = Boolean(isAdmin && regionId && filters.regionIds.includes(regionId));
    const ancestorSelected = Boolean(
      isAdmin &&
        regionId &&
        !selected &&
        filters.regionIds.some((id) => isRegionDescendant(dataset.regionsById, id, regionId)),
    );
    const visible =
      (isAdmin ? state.showAdminBoundaries : state.showTerritories) &&
      (entitiesWithData.has(entityId) ? state.activeEntityIds.has(entityId) : true) &&
      state.currentTime >= start &&
      state.currentTime <= end;
    for (const polygon of entry.polygons) {
      polygon[visible ? 'show' : 'hide']();
      if (visible && isAdmin) {
        polygon.setOptions({
          fillColor: selected || ancestorSelected ? '#8c2f24' : '#5b7f6b',
          fillOpacity: selected ? 0.1 : ancestorSelected ? 0.05 : 0,
          strokeColor: selected || ancestorSelected ? '#8c2f24' : '#5b7f6b',
          strokeOpacity: selected ? 0.95 : ancestorSelected ? 0.7 : 0.65,
          strokeWeight: selected ? 2.2 : ancestorSelected ? 1.7 : 1.1,
          strokeStyle: selected || ancestorSelected ? 'solid' : 'dashed',
          strokeDasharray: selected || ancestorSelected ? undefined : [7, 5],
        });
      }
    }
    const minLabelZoom =
      typeof ext.minLabelZoom === 'number' ? ext.minLabelZoom : 0;
    entry.label[
      visible && state.zoom >= minLabelZoom &&
      (!isAdmin || state.zoom >= 6 || selected || ancestorSelected)
        ? 'show'
        : 'hide'
    ]();
  }
}

/**
 * 地区标注：选区内的县市/地点优先，其次按缩放级别显示，并做屏幕空间避让。
 *
 * 与疆域层同理，标注重建后要立即同步一次可见性。
 */
function applyRegionLabelVisibility(
  entries: Map<string, RegionLabelEntry>,
  map: any,
  AMap: any,
  dataset: AtlasDataset,
  filters: AtlasFilters,
  state: { showRegionLabels: boolean; zoom: number },
) {
  if (!state.showRegionLabels) {
    for (const entry of entries.values()) entry.label.hide();
    return;
  }

  const selectedRegionSet = new Set(filters.regionIds);
  const expandedRegionSet = new Set<string>();
  for (const id of filters.regionIds) {
    for (const region of regionAncestors(dataset.regionsById, id)) {
      expandedRegionSet.add(region.id);
    }
  }
  const size = map.getSize();
  const placedRegionRects: ScreenRect[] = [];
  const regionCandidates = Array.from(entries.values()).sort((a, b) => {
    const priority = (entry: RegionLabelEntry) => {
      if (selectedRegionSet.has(entry.region.id)) return 0;
      if (expandedRegionSet.has(entry.region.id)) return 1;
      if (entry.region.level === 'municipality') return 2;
      if (entry.region.level === 'county') return 3;
      return 4;
    };
    return priority(a) - priority(b);
  });
  for (const entry of regionCandidates) {
    const selected = selectedRegionSet.has(entry.region.id);
    const ancestorSelected = expandedRegionSet.has(entry.region.id);
    const minZoom =
      entry.region.level === 'municipality' ? 4.5 : entry.region.level === 'county' ? 7 : 9;
    const visible = selected || (ancestorSelected && state.zoom >= 6.5) || state.zoom >= minZoom;
    if (!visible) {
      entry.label.hide();
      continue;
    }
    const containerPoint = map.lngLatToContainer(
      new AMap.LngLat(entry.point[0], entry.point[1]),
    );
    if (
      containerPoint.x < -80 ||
      containerPoint.x > size.width + 80 ||
      containerPoint.y < -40 ||
      containerPoint.y > size.height + 40
    ) {
      entry.label.hide();
      continue;
    }
    const rect = estimateLabelRect(entry.text, containerPoint.x, containerPoint.y);
    if (placedRegionRects.some((placed) => rectsOverlap(placed, rect))) {
      entry.label.hide();
      continue;
    }
    placedRegionRects.push(rect);
    entry.label.show();
  }
}

/** 取路线某里程处的点、法线方向与行进方向（角度制，0=正北，顺时针） */
function sampleRoute(
  geometry: RouteGeometry,
  distance: number,
): ReturnType<typeof sampleRouteAt> {
  return sampleRouteAt(geometry, distance);
}

/** 抵达终点时放一圈扩散涟漪，1.5s 后自动移除；拖动时间轴时按密度限流 */
interface ArrivalState {
  timers: number[];
  active: number;
  lastAt: number;
}

function emitArrival(
  map: any,
  AMap: any,
  point: [number, number],
  color: string,
  state: ArrivalState,
) {
  const now = performance.now();
  if (
    state.active >= ARRIVAL_MAX_ACTIVE ||
    now - state.lastAt < ARRIVAL_MIN_GAP_MS
  ) {
    return;
  }
  state.active += 1;
  state.lastAt = now;

  const element = document.createElement('span');
  element.className = 'atlas-arrival';
  element.style.setProperty('--marker-color', color);
  const marker = new AMap.Marker({
    position: toGcjPoint(point),
    content: element,
    anchor: 'center',
    zIndex: 96,
    bubble: true,
  });
  map.add(marker);
  state.timers.push(
    window.setTimeout(() => {
      map.remove(marker);
      state.active = Math.max(0, state.active - 1);
    }, ROUTE_ARRIVAL_MS + 200),
  );
}

/** 估算番号牌在屏幕上的外接框，避免逐帧读取 DOM 造成布局抖动 */
function estimateLabelRect(
  text: string,
  x: number,
  y: number,
): ScreenRect {
  let wide = 0;
  let narrow = 0;
  for (const char of text) {
    if (/[\u2e80-\u9fff\uf900-\ufaff]/.test(char)) wide += 1;
    else narrow += 1;
  }
  // 汉字约 11px，西文约 6.2px，左右 padding 与边框合计约 14px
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

/**
 * 事件标签是圆点上方的两行小笺：主体一行、事件名一行。
 * 宽度按最长一行估算并夹到 CSS 的最大宽度，高度按实际行高留足。
 *
 * 高度取 38 而不是一行文本的 24：标签实际是「主体 + 事件名」两行（`.atlas-marker__label`
 * 用 flex 纵向排列，padding 4/5），量出来是 38px。按 30 估算会导致上下相邻的两个标签
 * 判成不重叠，画面上叠在一起（s03 新圩 / 红三十四师一次实测）。
 */
/** 量标签在屏幕上的真实外框（相对地图容器）；拿不到时返回 null，退回估算。 */
function measureEventLabelRect(element: HTMLElement, map: any): ScreenRect | null {
  const label = element.querySelector('.atlas-marker__label') as HTMLElement | null;
  if (!label) return null;
  const box = label.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return null;
  const frame = map.getContainer?.()?.getBoundingClientRect?.();
  const left = frame?.left ?? 0;
  const top = frame?.top ?? 0;
  return {
    left: box.left - left,
    right: box.right - left,
    top: box.top - top,
    bottom: box.bottom - top,
  };
}

function estimateEventLabelRect(text: string, x: number, y: number): ScreenRect {
  let wide = 0;
  let narrow = 0;
  for (const char of text) {
    if (/[\u2e80-\u9fff\uf900-\ufaff]/.test(char)) wide += 1;
    else narrow += 1;
  }
  const width = Math.min(EVENT_LABEL_MAX_WIDTH, Math.max(64, wide * 12 + narrow * 6.4 + 20));
  const height = 38;
  return {
    left: x - width / 2,
    right: x + width / 2,
    // 标签在圆点上方，底边留 10px 给圆点与标签之间的箭头
    top: y - height - 14,
    bottom: y - 14,
  };
}

let reducedMotionQuery: MediaQueryList | null = null;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  reducedMotionQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)');
  return reducedMotionQuery.matches;
}

export function MapCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const amapRef = useRef<any>(null);
  const lineEntriesRef = useRef<Map<string, LineEntry>>(new Map());
  const markerEntriesRef = useRef<Map<string, MarkerEntry>>(new Map());
  const territoryEntriesRef = useRef<Map<string, TerritoryEntry>>(new Map());
  const regionLabelEntriesRef = useRef<Map<string, RegionLabelEntry>>(new Map());
  const routeHighlightRef = useRef<{ halo: any; line: any } | null>(null);
  const effectLayerRef = useRef<RouteEffectLayer | null>(null);
  const followPointRef = useRef<[number, number] | null>(null);
  const lastCinematicEventRef = useRef<string | null>(null);
  const cinematicHoldUntilRef = useRef(0);
  const lastViewSyncRef = useRef(0);
  const lastProgressRef = useRef<Map<string, number>>(new Map());
  const fittedAtlasIdRef = useRef<string | null>(null);
  const lastBubbleRef = useRef<{ id: string; at: number } | null>(null);
  const arrivalStateRef = useRef<ArrivalState>({ timers: [], active: 0, lastAt: -Infinity });
  const zoomScaleRef = useRef(1);

  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(4);
  const [error, setError] = useState<string | null>(null);
  const [routeTip, setRouteTip] = useState<RouteTipState | null>(null);
  const [regionTip, setRegionTip] = useState<RouteTipState | null>(null);

  const dataset = useAtlasStore((state) => state.dataset);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const filters = useAtlasStore((state) => state.filters);
  const currentTime = useAtlasStore((state) => state.currentTime);
  const playing = useAtlasStore((state) => state.playing);
  const scrubbing = useAtlasStore((state) => state.scrubbing);
  const focusEventIds = useAtlasStore((state) => state.focusEventIds);
  const storyEntityIds = useAtlasStore((state) => state.storyEntityIds);
  const selectedEventId = useAtlasStore((state) => state.selectedEventId);
  const showTerritories = useAtlasStore((state) => state.showTerritories);
  const showAdminBoundaries = useAtlasStore((state) => state.showAdminBoundaries);
  const showRegionLabels = useAtlasStore((state) => state.showRegionLabels);
  const basemap = useAtlasStore((state) => state.basemap);
  const mapAngle = useAtlasStore((state) => state.mapAngle);
  const cinematicFollow = useAtlasStore((state) => state.cinematicFollow);
  const cinematicOrbit = useAtlasStore((state) => state.cinematicOrbit);
  const cinematicOrbitSpeed = useAtlasStore((state) => state.cinematicOrbitSpeed);
  const viewRequest = useAtlasStore((state) => state.viewRequest);
  const regionFocus = useAtlasStore((state) => state.regionFocus);
  const routeFocus = useAtlasStore((state) => state.routeFocus);
  const selectedRoute = useAtlasStore((state) => state.selectedRoute);
  const { locale, t } = useI18n();

  const clearBubble = () => {
    useAtlasStore.getState().setBubbleEvent(null);
  };

  useEffect(() => {
    let cancelled = false;
    let readyFrame = 0;
    let map: any;
    let removeRouteLabelClick: (() => void) | undefined;
    const satellite = basemap === 'satellite';
    const savedView = useAtlasStore.getState().mapView;

    loadAMap()
      .then((AMap) => {
        if (cancelled || !containerRef.current) return;

        amapRef.current = AMap;
        map = new AMap.Map(containerRef.current, {
          viewMode: '3D',
          pitch: mapAngle.pitch,
          rotation: mapAngle.rotation,
          pitchEnable: true,
          rotateEnable: true,
          skyColor: '#171310',
          zoom: savedView?.zoom ?? 4,
          center: savedView ? [savedView.lng, savedView.lat] : INITIAL_CENTER,
          layers: satellite ? [new AMap.TileLayer.Satellite()] : undefined,
          mapStyle: satellite ? undefined : amapStyleId(),
          showLabel: !satellite,
        });
        map.addControl(new AMap.Scale());
        map.on('click', (mapEvent: any) => {
          const target = mapEvent?.originEvent?.target as HTMLElement | null;
          if (target?.closest?.('[data-route-order]')) return;
          const state = useAtlasStore.getState();
          state.selectEvent(null);
          state.selectRoute(null);
        });

        // 路线番号牌点击：用事件委托，避免 AMap 复制 marker 内容节点后丢失直接监听
        const onRouteLabelClick = (clickEvent: MouseEvent) => {
          const target = (clickEvent.target as HTMLElement | null)?.closest<HTMLElement>(
            '[data-route-order]',
          );
          if (!target) return;
          const entityId = target.dataset.routeEntity;
          const order = Number(target.dataset.routeOrder);
          if (!entityId || !Number.isFinite(order)) return;
          clickEvent.stopPropagation();
          const state = useAtlasStore.getState();
          state.selectEvent(null);
          state.selectRoute({ entityId, order });
          const entry = Array.from(lineEntriesRef.current.values()).find(
            (item) =>
              item.feature.properties.entityId === entityId &&
              item.feature.properties.order === order,
          );
          if (entry) map.setFitView([entry.line], true, [80, 80, 120, 80]);
        };
        map.getContainer().addEventListener('click', onRouteLabelClick, true);
        removeRouteLabelClick = () =>
          map.getContainer().removeEventListener('click', onRouteLabelClick, true);

        const syncView = () => {
          const now = performance.now();
          const state = useAtlasStore.getState();
          const anyCinematic = state.cinematicFollow || state.cinematicOrbit;
          // 镜头模式下中心/旋转每帧都在变，降频同步 store，避免整页跟着重渲染
          if (anyCinematic && now - lastViewSyncRef.current < 400) return;
          lastViewSyncRef.current = now;
          const center = map.getCenter();
          const nextZoom = map.getZoom();
          setZoom(nextZoom);
          useAtlasStore.getState().setMapAngle({
            pitch: map.getPitch(),
            rotation: map.getRotation(),
          });
          const angle = useAtlasStore.getState().mapAngle;
          useAtlasStore.getState().setMapView({
            lng: center.getLng(),
            lat: center.getLat(),
            zoom: nextZoom,
            pitch: angle.pitch,
            rotation: angle.rotation,
          });
        };
        map.on('moveend', syncView);
        map.on('zoomend', syncView);
        map.on('pitchend', syncView);
        map.on('rotateend', syncView);

        mapRef.current = map;
        setZoom(map.getZoom());
        syncView();
        // 切换底图时沿用当前视野，不再重新 fitView
        const currentDataset = useAtlasStore.getState().dataset;
        fittedAtlasIdRef.current =
          savedView && currentDataset ? currentDataset.manifest.id : null;
        if (import.meta.env.DEV) {
          (window as unknown as { __atlasMap?: any }).__atlasMap = map;
        }
        // 下一帧再置 ready：确保切换底图时先经历一次 ready=false，
        // 否则 React 会把 false/true 合并，重建覆盖物的 effect 不会重跑。
        readyFrame = window.requestAnimationFrame(() => {
          if (!cancelled) setReady(true);
        });
      })
      .catch((loadError: Error) => {
        if (!cancelled) setError(loadError.message);
      });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(readyFrame);
      removeRouteLabelClick?.();
      for (const timer of arrivalStateRef.current.timers) window.clearTimeout(timer);
      arrivalStateRef.current = { timers: [], active: 0, lastAt: -Infinity };
      map?.destroy();
      mapRef.current = null;
      amapRef.current = null;
      lineEntriesRef.current.clear();
      markerEntriesRef.current.clear();
      territoryEntriesRef.current.clear();
      regionLabelEntriesRef.current.clear();
      routeHighlightRef.current = null;
      lastProgressRef.current.clear();
      fittedAtlasIdRef.current = null;
      setReady(false);
    };
  }, [basemap]);

  // 建立/重建时代疆域遮罩：多边形置于路线与标记之下
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready) return;

    const oldOverlays = Array.from(territoryEntriesRef.current.values()).flatMap((entry) => [
      ...entry.polygons,
      entry.label,
    ]);
    if (oldOverlays.length > 0) map.remove(oldOverlays);
    territoryEntriesRef.current.clear();

    dataset.territories.forEach((feature, index) => {
      const entity = dataset.entitiesById.get(feature.properties.entityId);
      if (!entity) return;
      const ext = feature.properties.extensions ?? {};
      const isAdmin = ext.kind === 'admin-boundary';
      const adminRegionId = typeof ext.regionId === 'string' ? ext.regionId : undefined;
      const adminRegion = adminRegionId
        ? dataset.regionsById.get(adminRegionId)
        : undefined;

      const parts =
        feature.geometry.type === 'Polygon'
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;

      const territoryStyle = territoryVisualStyle(
        feature,
        feature.properties.opacity ?? 0.16,
      );
      const dashed = territoryStyle.dashed;
      const strokeColor = territoryStyle.neutralStroke ? '#6b7280' : entity.color;
      const polygons = parts.map((rings) => {
        const polygon = new AMap.Polygon({
          path: rings.map((ring) => ring.map(toGcjPoint)),
          fillColor: entity.color,
          fillOpacity: territoryStyle.fillOpacity,
          strokeColor,
          strokeOpacity: territoryStyle.strokeOpacity,
          strokeWeight: dashed ? 1.4 : 1.2,
          strokeStyle: dashed ? 'dashed' : 'solid',
          strokeDasharray: dashed ? [6, 4] : undefined,
          bubble: true,
          zIndex: 10 + (feature.properties.order ?? 0),
        });
        polygon.hide();
        map.add(polygon);
        return polygon;
      });

      const labelSource = feature.properties.label ?? feature.properties.name ?? entity.name;
      const labelPoint = feature.properties.labelPoint ?? ringCenter(parts[0] ?? []);
      const territoryLabelColor = territoryStyle.neutralStroke ? '#6b7280' : entity.color;
      const territoryPalette = labelPalette(territoryLabelColor);
      const label = new AMap.Text({
        text: resolveLocalized(labelSource, locale),
        position: toGcjPoint(labelPoint),
        anchor: 'center',
        zIndex: 20,
        bubble: true,
        style: {
          'font-size': '12px',
          'font-family': '"Songti SC", "STSong", serif',
          'font-weight': '600',
          'font-style': territoryStyle.italic ? 'italic' : 'normal',
          color: territoryPalette.accent,
          'background-color': territoryPalette.tint,
          border: `1px solid ${territoryPalette.border}`,
          'border-radius': '999px',
          padding: '1px 6px',
          'white-space': 'nowrap',
          'pointer-events': isAdmin && adminRegionId ? 'auto' : 'none',
          cursor: isAdmin && adminRegionId ? 'pointer' : 'default',
        },
      });
      label.hide();
      map.add(label);
      if (isAdmin && adminRegionId && adminRegion) {
        const element = label.dom as HTMLElement | undefined;
        element?.addEventListener('click', () => {
          useAtlasStore.getState().toggleRegion(adminRegionId);
        });
        element?.addEventListener('mouseover', (event: MouseEvent) => {
          setRegionTip({
            x: event.clientX,
            y: event.clientY,
            title: resolveLocalized(adminRegion.name, locale),
            meta: [
              t('region.level.province'),
              adminRegion.modernName
                ? resolveLocalized(adminRegion.modernName, locale)
                : '',
            ]
              .filter(Boolean)
              .join(' · '),
            detail: t('region.source.admin-boundary'),
          });
        });
        element?.addEventListener('mouseout', () => setRegionTip(null));
      }

      const key = `${feature.properties.entityId}:${index}`;
      territoryEntriesRef.current.set(key, { feature, polygons, label });
    });

    // 重建后立刻同步可见性，避免图层停留在创建时的隐藏状态。
    const state = useAtlasStore.getState();
    applyTerritoryVisibility(territoryEntriesRef.current, dataset, state.filters, {
      activeEntityIds: state.activeEntityIds,
      currentTime: state.currentTime,
      showTerritories: state.showTerritories,
      showAdminBoundaries: state.showAdminBoundaries,
      zoom: map.getZoom(),
    });
  }, [dataset, ready, locale, t]);

  // 地区标注：县市/地点/院辖市的当时名称，按缩放级别与选区显示
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready) return;

    const oldLabels = Array.from(regionLabelEntriesRef.current.values(), (entry) => entry.label);
    if (oldLabels.length > 0) map.remove(oldLabels);
    regionLabelEntriesRef.current.clear();

    if (!showRegionLabels) {
      setRegionTip(null);
      return;
    }

    for (const region of dataset.regions) {
      if (!region.point) continue;
      if (region.level !== 'county' && region.level !== 'place' && region.level !== 'municipality') {
        continue;
      }
      const pointSource =
        typeof region.extensions?.pointSource === 'string'
          ? region.extensions.pointSource
          : undefined;
      const isPlace = region.level === 'place';
      const isApprox = region.level === 'county' && pointSource === 'event-average';
      const prefix = isPlace ? '· ' : isApprox ? '≈ ' : '◎ ';
      const labelName =
        region.level === 'county'
          ? resolveLocalized(region.name, locale)
          : regionShortName(region, locale);
      const text = `${prefix}${labelName}`;
      const label = new AMap.Text({
        text,
        position: toGcjPoint(region.point),
        anchor: 'center',
        zIndex: 34,
        bubble: true,
        style: isPlace
          ? {
              'font-size': '9px',
              'font-family': '"Songti SC", "STSong", serif',
              color: '#5b7f6b',
              'background-color': 'rgba(247, 241, 229, 0.7)',
              border: '1px solid rgba(91, 127, 107, 0.3)',
              'border-radius': '999px',
              padding: '0 4px',
              'white-space': 'nowrap',
              'pointer-events': 'auto',
              cursor: 'pointer',
            }
          : {
              'font-size': '10px',
              'font-family': '"Songti SC", "STSong", serif',
              'font-weight': '600',
              color: isApprox ? '#8a6a3b' : '#231c15',
              'background-color': isApprox
                ? 'rgba(247, 241, 229, 0.78)'
                : 'rgba(247, 241, 229, 0.92)',
              border: isApprox
                ? '1px dashed rgba(138, 106, 59, 0.5)'
                : '1px solid rgba(74, 61, 48, 0.22)',
              'border-radius': '999px',
              padding: '0 5px',
              'white-space': 'nowrap',
              'pointer-events': 'auto',
              cursor: 'pointer',
              'box-shadow': '0 1px 3px rgba(35, 28, 21, 0.12)',
            },
      });
      label.hide();
      map.add(label);
      const element = label.dom as HTMLElement | undefined;
      if (element) {
        element.addEventListener('click', () => {
          useAtlasStore.getState().toggleRegion(region.id);
        });
        element.addEventListener('mouseover', (event: MouseEvent) => {
          const modern = region.modernName
            ? resolveLocalized(region.modernName, locale)
            : '';
          const sourceKey = pointSource
            ? (`region.source.${pointSource}` as Parameters<typeof t>[0])
            : undefined;
          setRegionTip({
            x: event.clientX,
            y: event.clientY,
            title: text,
            meta: [t(`region.level.${region.level}`), modern].filter(Boolean).join(' · '),
            detail: sourceKey ? t(sourceKey) : undefined,
          });
        });
        element.addEventListener('mouseout', () => setRegionTip(null));
      }
      regionLabelEntriesRef.current.set(region.id, {
        region,
        label,
        text,
        point: region.point,
      });
    }

    // 标注重建后立刻同步可见性，避免整层标注停在隐藏状态。
    const state = useAtlasStore.getState();
    applyRegionLabelVisibility(
      regionLabelEntriesRef.current,
      map,
      AMap,
      dataset,
      state.filters,
      { showRegionLabels: state.showRegionLabels, zoom: map.getZoom() },
    );
  }, [dataset, ready, locale, showRegionLabels, t]);

  // 建立/重建路线：只在专题或图层开关变化时执行
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready) return;

    const oldOverlays = Array.from(lineEntriesRef.current.values()).flatMap((entry) => [
      entry.line,
      ...(entry.ghost ? [entry.ghost] : []),
      ...(entry.trail ? [entry.trail] : []),
      ...(entry.label ? [entry.label] : []),
      ...(entry.head ? [entry.head.marker] : []),
      ...entry.ticks.map((tick) => tick.marker),
      ...entry.strongpoints.map((point) => point.marker),
    ]);
    if (oldOverlays.length > 0) map.remove(oldOverlays);

    lineEntriesRef.current.clear();
    lastProgressRef.current.clear();
    lastBubbleRef.current = null;
    setRouteTip(null);
    clearBubble();

    const lines: any[] = [];

    for (const route of dataset.routes) {
      const entity = dataset.entitiesById.get(route.properties.entityId);
      if (!entity) continue;
      // legend: false 的实体（如海防线）不进入图例，但作为地图背景始终显示。
      const alwaysVisible = entity.extensions?.legend === false;
      if (!alwaysVisible && !activeEntityIds.has(entity.id)) continue;
      if (
        !alwaysVisible &&
        filters.regionIds.length > 0 &&
        !matchesRegionFilter(route.properties.regionIds, filters.regionIds)
      ) {
        continue;
      }

      const geometry = buildRouteDisplayGeometry(route);
      const key = `${route.properties.entityId}:${route.properties.order}:${route.properties.startDate}`;
      const style = routeStyleForSegmentType(route.properties.segmentType);
      const isDefense = route.properties.segmentType === 'defense';
      const isKmt = route.properties.entityId.startsWith('kmt-');
      const hasLabel = Boolean(route.properties.label);
      // 只有显式写了番号 label 的防御线才启用齿线/据点符号，避免影响其他专题
      const useDefenseSymbol = isDefense && hasLabel;
      const weight = isKmt ? (isDefense ? style.weight : Math.max(2, style.weight - 1)) : style.weight;
      const opacity = isKmt ? Math.min(style.opacity, isDefense ? 0.65 : 0.6) : style.opacity;

      const line = new AMap.Polyline({
        path: geometry.coordinates.map(toGcjPoint),
        strokeColor: entity.color,
        strokeWeight: weight,
        strokeOpacity: opacity,
        // 防御线用细实线打底，齿线与据点另行绘制，避免普通点虚线读成“行程”
        strokeStyle: useDefenseSymbol ? 'solid' : style.dash === 'solid' ? 'solid' : 'dashed',
        strokeDasharray: useDefenseSymbol
          ? undefined
          : style.dash === 'dotted'
            ? [2, 4]
            : style.dash === 'dashed'
              ? [10, 6]
              : undefined,
        lineJoin: 'round',
        lineCap: 'round',
        showDir: !useDefenseSymbol,
        dirColor: '#f7f1e5',
        // 纸色描边让线在密集路网与疆域面上仍然清楚，像地图册里的套色印刷
        isOutline: true,
        outlineColor: '#f7f1e5',
        borderWeight: 0.7,
        zIndex: 50,
      });
      line.hide();
      map.add(line);

      // 未尽之路：整条路线先铺一层淡墨虚线，已走部分由实线盖上去
      const ghost = new AMap.Polyline({
        path: geometry.coordinates.map(toGcjPoint),
        strokeColor: entity.color,
        strokeWeight: Math.max(1.5, weight * 0.55),
        strokeOpacity: 0.2,
        strokeStyle: 'dashed',
        strokeDasharray: [3, 8],
        lineJoin: 'round',
        lineCap: 'round',
        bubble: true,
        zIndex: 42,
      });
      ghost.hide();
      map.add(ghost);

      // 线头尾迹：一段逐渐收窄的光晕，跟着线头走
      let trail: any | null = null;
      if (!isDefense) {
        trail = new AMap.Polyline({
          path: geometry.coordinates.slice(0, 2).map(toGcjPoint),
          strokeColor: entity.color,
          strokeWeight: weight + 4,
          strokeOpacity: 0.28,
          lineJoin: 'round',
          lineCap: 'round',
          bubble: true,
          zIndex: 56,
        });
        trail.hide();
        map.add(trail);
      }

      let label: any | null = null;
      let labelPoint: [number, number] | null = null;
      let labelText = '';
      if (route.properties.label) {
        const rawPoint = route.properties.labelPoint ?? routeLabelPoint(geometry);
        labelPoint = toGcjPoint(rawPoint);
        labelText = resolveLocalized(route.properties.label, locale);
        const routePalette = labelPalette(entity.color);
        const labelElement = document.createElement('span');
        labelElement.textContent = labelText;
        labelElement.dataset.routeEntity = route.properties.entityId;
        labelElement.dataset.routeOrder = String(route.properties.order);
        Object.assign(labelElement.style, {
          fontSize: '11px',
          fontFamily: '"Songti SC", "STSong", serif',
          fontWeight: '600',
          color: routePalette.accent,
          backgroundColor: routePalette.tint,
          border: `1px solid ${routePalette.border}`,
          borderRadius: '999px',
          padding: '1px 6px',
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          boxShadow: '0 1px 4px rgba(35, 28, 21, 0.18)',
          lineHeight: '1.4',
        });
        labelElement.addEventListener('click', (clickEvent) => {
          clickEvent.stopPropagation();
          useAtlasStore.getState().selectEvent(null);
          useAtlasStore.getState().selectRoute({
            entityId: route.properties.entityId,
            order: route.properties.order,
          });
          map.setFitView([line], true, [80, 80, 120, 80]);
        });
        label = new AMap.Marker({
          position: labelPoint,
          content: labelElement,
          anchor: 'center',
          // 高于事件聚合气泡，避免番号牌被“2”“6”这类计数圆点盖住
          zIndex: 120,
          bubble: false,
        });
        label.hide();
        map.add(label);
      }

      // 线头：笔尖光点 + 扩散环；防御线没有推进方向
      let head: { marker: any; element: HTMLElement } | null = null;
      if (!isDefense) {
        const element = document.createElement('span');
        element.className = 'atlas-route-head';
        element.style.setProperty('--marker-color', entity.color);
        const core = document.createElement('span');
        core.className = 'atlas-route-head__core';
        const ping = document.createElement('span');
        ping.className = 'atlas-route-head__ping';
        element.append(core, ping);
        const marker = new AMap.Marker({
          position: toGcjPoint(geometry.coordinates.at(-1) ?? geometry.coordinates[0]!),
          content: element,
          anchor: 'center',
          zIndex: 58,
          bubble: true,
        });
        marker.hide();
        map.add(marker);
        head = { marker, element };
      }

      // 悬停：浮签 + 加粗高亮；点击缩放到整条路线
      const tipTitle = resolveLocalized(
        route.properties.name ?? route.properties.label ?? entity.name,
        locale,
      );
      const tipMeta = `${segmentTypeLabel(route.properties.segmentType, locale)} · ${route.properties.startDate} → ${route.properties.endDate}`;
      const tipDetail =
        route.properties.name && route.properties.label
          ? resolveLocalized(route.properties.label, locale)
          : undefined;
      const restore = () => {
        const current = lineEntriesRef.current.get(key);
        if (current) applyLineStyle(current, zoomScaleRef.current);
        line.setOptions({
          zIndex:
            50 + (lineEntriesRef.current.get(key)?.active ? ACTIVE_ROUTE_Z_BOOST : 0),
        });
        if (map.getContainer) map.getContainer().style.cursor = '';
      };
      line.on('mouseover', (event: any) => {
        line.setOptions({
          strokeWeight: weight * zoomScaleRef.current + 2.5,
          strokeOpacity: Math.min(1, opacity + 0.15),
          zIndex:
            62 + (lineEntriesRef.current.get(key)?.active ? ACTIVE_ROUTE_Z_BOOST : 0),
        });
        if (map.getContainer) map.getContainer().style.cursor = 'pointer';
        const pointer = event?.originEvent as MouseEvent | undefined;
        setRouteTip({
          x: pointer?.clientX ?? 0,
          y: pointer?.clientY ?? 0,
          title: tipTitle,
          meta: tipMeta,
          detail: tipDetail,
        });
      });
      line.on('mouseout', () => {
        restore();
        setRouteTip(null);
      });
      line.on('click', () => {
        useAtlasStore.getState().selectEvent(null);
        useAtlasStore.getState().selectRoute({
          entityId: route.properties.entityId,
          order: route.properties.order,
        });
        map.setFitView([line], true, [80, 80, 120, 80]);
      });

      const ticks: Array<{ marker: any; progress: number }> = [];
      if (useDefenseSymbol && geometry.totalLength >= 30000) {
        for (
          let distance = DEFENSE_TICK_INTERVAL_M / 2;
          distance < geometry.totalLength;
          distance += DEFENSE_TICK_INTERVAL_M
        ) {
          const sample = sampleRoute(geometry, distance);
          if (!sample) continue;
          const [normalEast, normalNorth] = sample.normal;
          const bearing = (Math.atan2(normalEast, normalNorth) * 180) / Math.PI;

          const element = document.createElement('span');
          element.className = 'atlas-defense-tick';
          element.style.setProperty('--marker-color', entity.color);
          element.style.transform = `rotate(${bearing}deg)`;

          const marker = new AMap.Marker({
            position: toGcjPoint(sample.point),
            content: element,
            anchor: 'center',
            zIndex: 52,
            bubble: true,
          });
          marker.hide();
          map.add(marker);
          ticks.push({ marker, progress: distance / geometry.totalLength });
        }
      }

      const strongpoints: Array<{ marker: any; progress: number }> = [];
      if (useDefenseSymbol) {
        const endpoints: Array<[[number, number], number]> = [];
        const first = geometry.coordinates[0];
        const last = geometry.coordinates.at(-1);
        if (first) endpoints.push([first, 0]);
        if (last) endpoints.push([last, 1]);

        for (const [coordinate, progress] of endpoints) {
          const element = document.createElement('span');
          element.className = 'atlas-strongpoint';
          element.style.setProperty('--marker-color', entity.color);
          const marker = new AMap.Marker({
            position: toGcjPoint(coordinate),
            content: element,
            anchor: 'center',
            zIndex: 90,
            bubble: true,
          });
          marker.hide();
          map.add(marker);
          strongpoints.push({ marker, progress });
        }
      }

      lineEntriesRef.current.set(key, {
        feature: route,
        geometry,
        line,
        ghost,
        trail,
        label,
        labelPoint,
        labelText,
        // 防御线优先保留番号；其余按路线顺序，保证避让结果稳定
        labelPriority: (useDefenseSymbol ? 0 : 1000) + route.properties.order,
        head,
        progress: 0,
        ticks,
        strongpoints,
        baseWeight: weight,
        baseOpacity: opacity,
        color: entity.color,
        ghosted: false,
        emphasized: false,
        dimmed: false,
        muted: false,
        stale: false,
        active: false,
      });
      lines.push(line);
    }

    if (lines.length > 0 && fittedAtlasIdRef.current !== dataset.manifest.id) {
      if (!useAtlasStore.getState().selectedEventId) {
        map.setFitView(lines, true, [90, 90, 150, 90], 10);
        if (map.getZoom() < 4.5) {
          map.setZoomAndCenter(4.5, map.getCenter());
        }
      }
      fittedAtlasIdRef.current = dataset.manifest.id;
    }
  }, [dataset, activeEntityIds, ready, locale, filters.regionIds]);

  // 选中路线：叠一层高亮线 + 外层光晕
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready) return;

    if (routeHighlightRef.current) {
      map.remove([routeHighlightRef.current.halo, routeHighlightRef.current.line]);
      routeHighlightRef.current = null;
    }
    if (!selectedRoute) return;
    const route = dataset.routes.find(
      (item) =>
        item.properties.entityId === selectedRoute.entityId &&
        item.properties.order === selectedRoute.order,
    );
    if (!route) return;
    const path = buildRouteDisplayGeometry(route).coordinates.map(toGcjPoint);
    const halo = new AMap.Polyline({
      path,
      strokeColor: '#f3ead9',
      strokeWeight: 9,
      strokeOpacity: 0.55,
      lineJoin: 'round',
      lineCap: 'round',
      bubble: true,
      zIndex: 78,
    });
    const line = new AMap.Polyline({
      path,
      strokeColor: '#8c2f24',
      strokeWeight: 4.5,
      strokeOpacity: 0.95,
      lineJoin: 'round',
      lineCap: 'round',
      showDir: true,
      bubble: true,
      zIndex: 79,
    });
    map.add(halo);
    map.add(line);
    routeHighlightRef.current = { halo, line };

    return () => {
      if (routeHighlightRef.current) {
        map.remove([routeHighlightRef.current.halo, routeHighlightRef.current.line]);
        routeHighlightRef.current = null;
      }
    };
  }, [selectedRoute, dataset, ready]);

  // 缩放变化时微调线宽：总览更细，放大更醒目
  useEffect(() => {
    if (!ready) return;
    const scale = zoom <= 5 ? 0.78 : zoom >= 9 ? 1.45 : 1;
    zoomScaleRef.current = scale;
    for (const entry of lineEntriesRef.current.values()) {
      applyLineStyle(entry, scale);
    }
  }, [zoom, ready, dataset]);

  // 建立/重建事件 Marker：随缩放级别聚合
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready) return;

    const oldMarkers = Array.from(markerEntriesRef.current.values(), (entry) => entry.marker);
    if (oldMarkers.length > 0) map.remove(oldMarkers);
    markerEntriesRef.current.clear();

    const currentTime = useAtlasStore.getState().currentTime;
    const storyFocusIds = useAtlasStore.getState().focusEventIds;
    const storyFocus = storyFocusIds.size > 0
      ? storyFocusContext(dataset, storyFocusIds)
      : null;
    const filteredEvents = applyEventFilters(dataset.events, filters).filter((event) =>
      event.entityIds.some((entityId) => activeEntityIds.has(entityId)),
    );
    const clusters = clusterEvents(filteredEvents, zoom);
    // 讲解中「当前事件」取本段焦点里日期最新的一条，而不是全图最新的一条；
    // 文字模式下同日多事件优先仍在持续的长程事件（如过草地），避免被同日单日事件盖住。
    const preferOngoing = !storyFocus;
    const activeEventId = storyFocus
      ? latestEventAt(storyFocus.events, currentTime)?.id
      : latestEventAt(filteredEvents, currentTime, { preferOngoing: true })?.id;

    // 低缩放按网格聚合为一个圆点；高缩放按精确坐标拆分，让不同地点各有自己的点。
    // 每个圆点只显示当前时间最新的事件，旧事件被同点的新事件覆盖后隐藏。
    const markerGroups = clusters.flatMap((cluster): MarkerGroup[] => {
      // 同一坐标（100m 网格）上若有两方主体的事件（如照金红军与国民党军合围），
      // 按主体拆成各自的小点并轻微错位：否则最新事件会把另一方完全盖住。
      const byBucket = new Map<string, AtlasEvent[]>();
      for (const event of cluster.events) {
        const bucketKey = `${Math.round(event.location.lng * 1000)}:${Math.round(event.location.lat * 1000)}`;
        const bucket = byBucket.get(bucketKey);
        if (bucket) bucket.push(event);
        else byBucket.set(bucketKey, [event]);
      }
      const groups: MarkerGroup[] = [];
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
          const offset: [number, number] = [
            Math.cos(angle) * radius * lngScale,
            Math.sin(angle) * radius,
          ];
          groups.push({
            key: `${cluster.id}:${bucketKey}:${entityKey}`,
            events: list,
            center: [base.lng, base.lat],
            offset,
          });
        });
      }
      if (remaining.length > 0) {
        if (zoom < MARKER_SPLIT_ZOOM) {
          const lng = remaining.reduce((sum, event) => sum + event.location.lng, 0) / remaining.length;
          const lat = remaining.reduce((sum, event) => sum + event.location.lat, 0) / remaining.length;
          groups.push({
            key: cluster.id,
            events: remaining,
            center: [lng, lat],
          });
        } else {
          // 高缩放按精确坐标拆分，让不同地点各有自己的点。
          const buckets = new Map<string, AtlasEvent[]>();
          for (const event of remaining) {
            const bucketKey = `${Math.round(event.location.lng * 1000)}:${Math.round(event.location.lat * 1000)}`;
            const bucket = buckets.get(bucketKey);
            if (bucket) bucket.push(event);
            else buckets.set(bucketKey, [event]);
          }
          for (const [bucketKey, events] of buckets) {
            groups.push({
              key: `${cluster.id}:${bucketKey}`,
              events,
              center: [events[0]!.location.lng, events[0]!.location.lat],
            });
          }
        }
      }
      return groups;
    });

    for (const group of markerGroups) {
      const offset: [number, number] = group.offset ?? [0, 0];
      const point = wgs84ToGcj02(group.center[0] + offset[0], group.center[1] + offset[1]);

      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'atlas-marker';
      element.innerHTML =
        '<span class="atlas-marker__label"><span class="atlas-marker__entity"></span>' +
        '<span class="atlas-marker__name"></span></span>' +
        '<span class="atlas-marker__dot"><span class="atlas-marker__count"></span></span>';

      element.addEventListener('click', (clickEvent) => {
        clickEvent.stopPropagation();
        const state = useAtlasStore.getState();
        const preferOngoingOnClick = state.focusEventIds.size === 0;
        const event = latestEventAt(group.events, state.currentTime, {
          preferOngoing: preferOngoingOnClick,
        });
        if (!event) return;
        state.pause();
        state.selectEvent(event.id);
        clearBubble();
      });

      const marker = new AMap.Marker({
        position: [point.lng, point.lat],
        content: element,
        anchor: 'center',
        zIndex: 100,
      });

      const entry: MarkerEntry = {
        events: group.events,
        marker,
        element,
        entityEl: element.querySelector<HTMLSpanElement>('.atlas-marker__entity')!,
        nameEl: element.querySelector<HTMLSpanElement>('.atlas-marker__name')!,
        countEl: element.querySelector<HTMLSpanElement>('.atlas-marker__count')!,
        displayedId: null,
        active: false,
        importance: 1,
        point: [point.lng, point.lat],
        offset,
        count: 0,
        entityText: '',
        nameText: '',
      };
      applyEventMarkerState(
        entry,
        currentTime,
        activeEventId,
        dataset.entitiesById,
        locale,
        t,
        preferOngoing,
      );
      map.add(marker);
      markerEntriesRef.current.set(group.key, entry);
    }
  }, [dataset, activeEntityIds, filters, ready, zoom, locale, t]);

  // 时间变化：更新路线截断与 Marker 可见性
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!dataset || !ready || !map || !AMap) return;

    const activeEvents = applyEventFilters(dataset.events, filters).filter((event) =>
      event.entityIds.some((entityId) => activeEntityIds.has(entityId)),
    );
    const storyFocus = focusEventIds.size > 0
      ? storyFocusContext(dataset, focusEventIds)
      : null;
    const preferOngoing = !storyFocus;
    const latest = latestEventAt(activeEvents, currentTime, {
      preferOngoing: !storyFocus,
    });
    const focusEntityIds = storyFocus
      ? storyFocus.entityIds
      : new Set(latest?.entityIds ?? []);
    // 讲解中即使音频暂停，也保持「只突出本段相关事件」的状态
    const focusing = Boolean(storyFocus) || (Boolean(latest) && (playing || scrubbing));
    const activeEventId = storyFocus
      ? latestEventAt(storyFocus.events, currentTime)?.id
      : latest?.id;
    // 讲解中：已经结束 30 天以上的路线进一步淡出（例如红军抽走后留下的旧围剿线），
    // 当前这一段的新路线才显眼；暂停浏览时保持正常显示。
    const clockIso = new Date(currentTime).toISOString().slice(0, 10);
    const staleCutoff = new Date(`${clockIso}T00:00:00Z`);
    staleCutoff.setUTCDate(staleCutoff.getUTCDate() - 30);
    const staleCutoffIso = staleCutoff.toISOString().slice(0, 10);

    for (const [key, entry] of lineEntriesRef.current) {
      const rawProgress = routeProgress(entry.feature, currentTime);
      const previous = lastProgressRef.current.get(key) ?? -1;

      if (rawProgress < 0) {
        entry.line.hide();
        entry.ghost?.hide();
        entry.trail?.hide();
        entry.label?.hide();
        entry.progress = 0;
        entry.head?.marker.hide();
        for (const tick of entry.ticks) tick.marker.hide();
        for (const point of entry.strongpoints) point.marker.hide();
        lastProgressRef.current.set(key, 0);
        continue;
      }

      // 起点当天也显示一小段，避免路线在出发日完全消失
      const progress = rawProgress === 0 ? 0.001 : rawProgress;
      const pathChanged = Math.abs(progress - previous) >= 0.001;
      entry.progress = progress;

      if (pathChanged) {
        const path = partialPathAt(entry.geometry, progress).map(toGcjPoint);
        if (path.length < 2) {
          entry.line.hide();
          entry.ghost?.hide();
          entry.trail?.hide();
          entry.label?.hide();
          entry.head?.marker.hide();
          for (const tick of entry.ticks) tick.marker.hide();
          for (const point of entry.strongpoints) point.marker.hide();
          continue;
        }
        entry.line.setPath(path);
        lastProgressRef.current.set(key, progress);
      }

      // 抵达终点：放一圈涟漪。播放和拖动时都触发，拖动时按密度限流
      if (previous > 0 && previous < 0.999 && progress >= 0.999) {
        const end = entry.geometry.coordinates.at(-1);
        const entity = dataset.entitiesById.get(entry.feature.properties.entityId);
        if (end) {
          emitArrival(map, AMap, end, entity?.color ?? '#8c2f24', arrivalStateRef.current);
        }
      }

      entry.line.show();

      // 未尽之路：整条路线淡墨虚线，已走部分被实线覆盖
      entry.ghost?.[
        !entry.ghosted && progress < 0.999 && zoom >= ROUTE_GHOST_MIN_ZOOM
          ? 'show'
          : 'hide'
      ]();

      // 线头尾迹：线头后方 14km 的光晕，跟着推进位置走
      if (entry.trail) {
        const trailVisible =
          !entry.ghosted &&
          zoom >= ROUTE_HEAD_MIN_ZOOM &&
          progress > 0.01 &&
          progress < 0.999;
        if (trailVisible) {
          entry.trail.setPath(trailPath(entry.geometry, progress).map(toGcjPoint));
          entry.trail.show();
        } else {
          entry.trail.hide();
        }
      }

      // 线头：显示在路线当前推进位置，路线走完后收起
      if (entry.head) {
        const sample =
          !entry.ghosted &&
          zoom >= ROUTE_HEAD_MIN_ZOOM &&
          progress > 0.01 &&
          progress < 0.999
            ? sampleRoute(entry.geometry, entry.geometry.totalLength * progress)
            : null;
        if (sample) {
          entry.head.marker.setPosition(toGcjPoint(sample.point));
          entry.head.element.style.transform = `rotate(${sample.bearing}deg)`;
          entry.head.marker.show();
        } else {
          entry.head.marker.hide();
        }
      }

      // 防御齿线：只显示已经被时间轴“画到”的部分；缩放过小时退化为细实线
      for (const tick of entry.ticks) {
        const visible =
          !entry.ghosted &&
          !entry.stale &&
          zoom >= DEFENSE_TICK_MIN_ZOOM &&
          tick.progress <= progress + 0.001;
        tick.marker[visible ? 'show' : 'hide']();
      }

      // 聚焦当前主体：讲解中把本段所讲部队的路线画实，其余主体退成灰线；
      // 播放或拖动时间轴时，已经走完的路线再压暗一档。
      const shouldDim = (playing || scrubbing) && progress >= 0.999;
      // 讲解中「主体」由 storyEntityIds 判定：灰线已经承担背景化，不再额外压暗主体
      const shouldMute =
        storyEntityIds.size === 0 &&
        focusing &&
        !focusEventIds.has(entry.feature.properties.entityId);
      // 全国/大西北收束全景不褪色、不退灰：让各路红军走过的路线同时以本色可见。
      const overviewNoFade = storyEntityIds.size > 0 && zoom <= 5.2;
      // 国民党军的追堵线本来就淡，继续按「压暗」处理；只把其它红军主体退成灰线
      const shouldGhost =
        storyEntityIds.size > 0 &&
        !overviewNoFade &&
        !storyEntityIds.has(entry.feature.properties.entityId) &&
        !entry.feature.properties.entityId.startsWith('kmt-');
      const shouldEmphasize =
        storyEntityIds.size > 0 && storyEntityIds.has(entry.feature.properties.entityId);
      const shouldStale =
        storyEntityIds.size > 0 &&
        !overviewNoFade &&
        progress >= 0.999 &&
        entry.feature.properties.endDate < staleCutoffIso;
      if (
        shouldDim !== entry.dimmed ||
        shouldMute !== entry.muted ||
        shouldGhost !== entry.ghosted ||
        shouldEmphasize !== entry.emphasized ||
        shouldStale !== entry.stale
      ) {
        entry.dimmed = shouldDim;
        entry.muted = shouldMute;
        entry.ghosted = shouldGhost;
        entry.emphasized = shouldEmphasize;
        entry.stale = shouldStale;
        applyLineStyle(entry, zoomScaleRef.current);
      }

      // 据点：起点在路线出现后显示，终点在路线走完后显示
      for (const point of entry.strongpoints) {
        const visible =
          !entry.ghosted &&
          !entry.stale &&
          (point.progress === 0 ? progress > 0 : progress >= 0.999);
        point.marker[visible ? 'show' : 'hide']();
      }
    }

    // 选中路线高亮：跟随时间进度截断
    if (routeHighlightRef.current) {
      const entry = selectedRoute
        ? Array.from(lineEntriesRef.current.values()).find(
            (item) =>
              item.feature.properties.entityId === selectedRoute.entityId &&
              item.feature.properties.order === selectedRoute.order,
          )
        : undefined;
      if (!entry || entry.progress <= 0) {
        routeHighlightRef.current.halo.hide();
        routeHighlightRef.current.line.hide();
      } else {
        const path = partialPathAt(entry.geometry, entry.progress).map(toGcjPoint);
        if (path.length < 2) {
          routeHighlightRef.current.halo.hide();
          routeHighlightRef.current.line.hide();
        } else {
          routeHighlightRef.current.halo.setPath(path);
          routeHighlightRef.current.line.setPath(path);
          routeHighlightRef.current.halo.show();
          routeHighlightRef.current.line.show();
        }
      }
    }

    // 地区标注：选区内的县市/地点优先，其次按缩放级别显示
    applyRegionLabelVisibility(
      regionLabelEntriesRef.current,
      map,
      AMap,
      dataset,
      filters,
      { showRegionLabels, zoom },
    );

    // 事件圆点：先更新当前时间的事件与标签层级，再做屏幕避让。
    // 播放中只保留当前事件的标签，地图回到「线路为主、文字为辅」。
    for (const entry of markerEntriesRef.current.values()) {
      applyEventMarkerState(
        entry,
        currentTime,
        activeEventId,
        dataset.entitiesById,
        locale,
        t,
        preferOngoing,
      );
      const displayed = entry.displayedId
        ? dataset.eventsById.get(entry.displayedId)
        : undefined;
      const muted = storyFocus
        ? displayed !== undefined && !focusEventIds.has(displayed.id)
        : focusing &&
          displayed !== undefined &&
          !displayed.entityIds.some((entityId) => focusEntityIds.has(entityId));
      entry.element.classList.toggle('atlas-marker--muted', muted);
    }

    // 当前事件的标签跟着它自己的路线箭头走：线头到哪里，标签到哪里。
    // 没有路线、路线还没开始，或事件只是政治会议时，仍停在事件坐标。
    let followedRoute: LineEntry | undefined;
    const activeMarker = Array.from(markerEntriesRef.current.values()).find(
      (entry) => entry.active && entry.displayedId !== null,
    );
    if (activeMarker?.displayedId) {
      const activeEvent = dataset.eventsById.get(activeMarker.displayedId);
      if (activeEvent) {
        const follow = eventFollowPoint(activeEvent, lineEntriesRef.current.values());
        if (follow) {
          activeMarker.marker.setPosition(follow.point);
          activeMarker.point = follow.point;
          followedRoute = follow.route;
        }
      }
    }
    // 标签本身已经带着圆点和脉冲，同一条路线不再重复显示线头小点
    if (followedRoute?.head) followedRoute.head.marker.hide();

    followPointRef.current = activeMarker?.point ?? null;
    // 讲解有自己的镜头 cue，不再用时间轴的关键事件镜头抢焦点
    if (!storyFocus && latest && latest.id !== lastCinematicEventRef.current) {
      // 关键事件到站时镜头短暂停一下，再继续跟线头
      if ((latest.importance ?? 1) >= 3) {
        cinematicHoldUntilRef.current = performance.now() + 1300;
      }
      lastCinematicEventRef.current = latest.id;
    }

    const eventLabelRects: ScreenRect[] = [];
    const markerCandidates = Array.from(markerEntriesRef.current.values())
      .filter((entry) => entry.displayedId !== null)
      .sort((a, b) => {
        const rank = (entry: MarkerEntry) =>
          (entry.active ? 100 : 0) + entry.importance * 10;
        return rank(b) - rank(a);
      });
    for (const entry of markerCandidates) {
      const rect = updateEventLabelVisibility(
        entry,
        zoom,
        playing || scrubbing,
        activeEventId,
        focusEventIds,
        map,
        AMap,
        eventLabelRects,
      );
      if (rect) eventLabelRects.push(rect);
    }

    // 番号牌：先按时间与缩放筛选，再做屏幕空间避让，重叠时保留优先级高的。
    // 事件标签已经占据的位置优先让开，避免番号牌压住事件名。
    const labelCandidates = Array.from(lineEntriesRef.current.values())
      .filter((entry) => entry.label !== null)
      // 当前事件线路的番号牌优先落位，避免被其它标签挤掉
      .sort((a, b) =>
        a.active === b.active ? a.labelPriority - b.labelPriority : a.active ? -1 : 1,
      );

    const placedRects: ScreenRect[] = [...eventLabelRects];
    for (const entry of labelCandidates) {
      const label = entry.label;
      const point = entry.labelPoint;
      if (!label) continue;
      // 退到背景的路线不再挂番号牌，避免无关标签压住本段内容
      if (entry.muted || entry.ghosted || entry.stale) {
        label.hide();
        continue;
      }
      const visible =
        zoom >= ROUTE_LABEL_MIN_ZOOM &&
        entry.progress >= ROUTE_LABEL_PROGRESS &&
        point !== null;
      if (!visible || !point) {
        label.hide();
        continue;
      }
      const containerPoint = map.lngLatToContainer(new AMap.LngLat(point[0], point[1]));
      const rect = estimateLabelRect(entry.labelText, containerPoint.x, containerPoint.y);
      if (placedRects.some((placed) => rectsOverlap(placed, rect))) {
        label.hide();
        continue;
      }
      placedRects.push(rect);
      label.show();
    }


    // 时代疆域与历史省界：时间、图层开关、实体筛选
    applyTerritoryVisibility(territoryEntriesRef.current, dataset, filters, {
      activeEntityIds,
      currentTime,
      showTerritories,
      showAdminBoundaries,
      zoom,
    });

    // 当前事件所属线路前置：线、番号牌、线头、据点一起抬高，避免被遮挡
    const activeEventEntityIds = focusEntityIds;
    for (const entry of lineEntriesRef.current.values()) {
      applyLineZIndex(entry, activeEventEntityIds.has(entry.feature.properties.entityId));
    }

    // 选中高亮跟随线路层级：当前事件线路被抬高时，高亮也一起抬高
    if (routeHighlightRef.current && selectedRoute) {
      const selectedEntry = Array.from(lineEntriesRef.current.values()).find(
        (entry) =>
          entry.feature.properties.entityId === selectedRoute.entityId &&
          entry.feature.properties.order === selectedRoute.order,
      );
      const boost = selectedEntry?.active ? ACTIVE_ROUTE_Z_BOOST : 0;
      routeHighlightRef.current.halo.setOptions({ zIndex: 78 + boost });
      routeHighlightRef.current.line.setOptions({ zIndex: 79 + boost });
    }
  }, [currentTime, dataset, activeEntityIds, filters, focusEventIds, storyEntityIds, ready, showTerritories, showAdminBoundaries, showRegionLabels, selectedRoute, locale, zoom, playing, scrubbing, t]);

  // 进入「跟随路线」时至少抬到 50°，让行进方向有纵深感；退出时恢复原视角
  useEffect(() => {
    if (!ready || !cinematicFollow) return;
    const map = mapRef.current;
    if (!map) return;
    if (map.getPitch() < 32) map.setPitch(50, true);
  }, [cinematicFollow, ready]);

  // 镜头循环：跟随与巡游独立执行，可以同一帧同时移动中心和旋转
  useEffect(() => {
    if (!ready || (!cinematicFollow && !cinematicOrbit)) return;
    let frame = 0;
    let last = 0;

    const tick = (now: number) => {
      frame = window.requestAnimationFrame(tick);
      if (now - last < 40) return;
      const delta = last === 0 ? 40 : now - last;
      last = now;

      const map = mapRef.current;
      if (!map) return;

      // 跟随模式下关键事件到站时，两个动作一起暂停，给用户看清事件
      if (cinematicFollow && now < cinematicHoldUntilRef.current) return;

      if (cinematicOrbit && !prefersReducedMotion()) {
        const base = ORBIT_DEG_PER_SECOND[cinematicOrbitSpeed] ?? ORBIT_DEG_PER_SECOND.medium;
        const factor = cinematicFollow ? 0.5 : 1;
        const step = base * factor * (delta / 1000);
        map.setRotation((map.getRotation() + step) % 360, true);
      }

      if (!cinematicFollow) return;
      const state = useAtlasStore.getState();
      if (!state.playing && !state.scrubbing) return;

      const target = followPointRef.current;
      if (!target) return;
      const center = map.getCenter();
      const lng = center.getLng() + (target[0] - center.getLng()) * 0.18;
      const lat = center.getLat() + (target[1] - center.getLat()) * 0.18;
      map.setCenter([lng, lat], true);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [cinematicFollow, cinematicOrbit, cinematicOrbitSpeed, ready]);

  // 用户一拖地图就退出镜头，避免镜头和手势抢控制权；不恢复旧视角
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || (!cinematicFollow && !cinematicOrbit)) return;
    const stop = () => useAtlasStore.getState().stopCinematic();
    map.on('dragstart', stop);
    map.on('touchstart', stop);
    return () => {
      map.off('dragstart', stop);
      map.off('touchstart', stop);
    };
  }, [cinematicFollow, cinematicOrbit, ready, basemap]);

  // WebGL 特效层：只叠加流光，不接管底图与交互。
  // 挂在高德容器内，z-index 夹在矢量图层（0）与事件标记（120）之间。
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const layer = new RouteEffectLayer(map);
    effectLayerRef.current = layer;
    return () => {
      layer.destroy();
      effectLayerRef.current = null;
    };
  }, [ready]);

  // 逐帧挑选当前事件所在、正在推进的线路，交给特效层画拖尾与光点。
  // 与播放器解耦：暂停在某个事件上时，流光仍会沿已走线路缓慢循环。
  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    let last = 0;

    const tick = (now: number) => {
      frame = window.requestAnimationFrame(tick);
      if (now - last < 40) return;
      last = now;

      const layer = effectLayerRef.current;
      const map = mapRef.current;
      if (!layer || !map) return;
      if (prefersReducedMotion() || map.getZoom() < FLOW_MIN_ZOOM) {
        layer.clear();
        return;
      }

      const state = useAtlasStore.getState();
      const dataset = state.dataset;
      if (!dataset) {
        layer.clear();
        return;
      }

      const activeEvents = applyEventFilters(dataset.events, state.filters).filter((event) =>
        event.entityIds.some((entityId) => state.activeEntityIds.has(entityId)),
      );
      const latest = latestEventAt(activeEvents, state.currentTime, {
        preferOngoing: state.focusEventIds.size === 0,
      });
      if (!latest) {
        layer.clear();
        return;
      }

      const route = routeForEvent(latest, lineEntriesRef.current.values());
      if (!route) {
        layer.clear();
        return;
      }

      layer.render([
        {
          path: partialPathAt(route.geometry, route.progress),
          color:
            dataset.entitiesById.get(route.feature.properties.entityId)?.color ?? '#8c2f24',
        },
      ]);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [ready]);


  // 显示后不设定时器收起：时间停在事件上就一直保留，跨到下一个事件时更新，离开事件区间或查看详情时清除。
  useEffect(() => {
    const setBubbleEvent = useAtlasStore.getState().setBubbleEvent;

    if (!ready || !dataset) {
      lastBubbleRef.current = null;
      setBubbleEvent(null);
      return;
    }

    const activeEvents = applyEventFilters(dataset.events, filters).filter((event) =>
      event.entityIds.some((entityId) => activeEntityIds.has(entityId)),
    );
    const latest = latestEventAt(activeEvents, currentTime, {
      preferOngoing: focusEventIds.size === 0,
    });
    if (!latest) {
      lastBubbleRef.current = null;
      setBubbleEvent(null);
      return;
    }

    const previous = lastBubbleRef.current;
    const showing = useAtlasStore.getState().bubbleEventId;
    if (previous?.id === latest.id && showing === latest.id) return;

    const now = Date.now();
    const gap = scrubbing ? SCRUB_BUBBLE_MIN_GAP_MS : BUBBLE_MIN_GAP_MS;
    if (previous && now - previous.at < gap) return;

    lastBubbleRef.current = { id: latest.id, at: now };
    setBubbleEvent(latest.id);
  }, [currentTime, scrubbing, dataset, activeEntityIds, filters, focusEventIds, ready]);

  // 选中事件后定位（深链带 view 时优先恢复视野）
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !dataset || !selectedEventId) return;
    if (useAtlasStore.getState().viewRequest) return;

    const event = dataset.eventsById.get(selectedEventId);
    if (!event) return;

    const point = wgs84ToGcj02(event.location.lng, event.location.lat);
    const zoom = Math.max(map.getZoom(), 6);

    // 放到下一帧，确保不会被同批 effect 里的 fitView 覆盖
    const frame = window.requestAnimationFrame(() => {
      if (mapRef.current === map) {
        map.setZoomAndCenter(zoom, [point.lng, point.lat], true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [selectedEventId, dataset, ready]);

  // 深链恢复视野
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !viewRequest) return;
    const current = useAtlasStore.getState().mapAngle;
    const pitch = viewRequest.view.pitch ?? current.pitch;
    const rotation = viewRequest.view.rotation ?? current.rotation;
    map.setPitch(pitch, true);
    map.setRotation(rotation, true);
    useAtlasStore.getState().setMapAngle({ pitch, rotation });
    map.setZoomAndCenter(
      viewRequest.view.zoom,
      [viewRequest.view.lng, viewRequest.view.lat],
      prefersReducedMotion(),
      900,
    );
    useAtlasStore.setState({ viewRequest: null });
  }, [viewRequest, ready]);

  // 地区筛选「定位」：按选区内的点、事件、路线与省界计算范围
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready || !regionFocus) return;
    const id = regionFocus.regionId;
    if (!dataset.regionsById.has(id)) return;

    const points: [number, number][] = [];
    const region = dataset.regionsById.get(id);
    if (region?.point) points.push(region.point);
    for (const event of dataset.events) {
      if (event.location.regionIds?.includes(id)) {
        points.push([event.location.lng, event.location.lat]);
      }
    }
    for (const route of dataset.routes) {
      if (!route.properties.regionIds?.includes(id)) continue;
      route.geometry.coordinates.forEach((coordinate, index) => {
        if (index === 0 || index === route.geometry.coordinates.length - 1 || index % 8 === 0) {
          points.push(coordinate);
        }
      });
    }
    for (const feature of dataset.territories) {
      if (feature.properties.extensions?.regionId !== id) continue;
      const parts =
        feature.geometry.type === 'Polygon'
          ? [feature.geometry.coordinates]
          : feature.geometry.coordinates;
      for (const rings of parts) {
        for (const ring of rings) {
          ring.forEach((coordinate, index) => {
            if (index % 4 === 0) points.push(coordinate);
          });
        }
      }
    }
    for (const child of dataset.regions) {
      if (!child.point) continue;
      if (regionAncestors(dataset.regionsById, child.id).some((item) => item.id === id)) {
        points.push(child.point);
      }
    }
    if (points.length === 0) return;

    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    for (const [lng, lat] of points) {
      minLng = Math.min(minLng, lng);
      minLat = Math.min(minLat, lat);
      maxLng = Math.max(maxLng, lng);
      maxLat = Math.max(maxLat, lat);
    }
    if (maxLng - minLng < 0.02 && maxLat - minLat < 0.02) {
      map.setZoomAndCenter(9, [(minLng + maxLng) / 2, (minLat + maxLat) / 2], true);
    } else {
      map.setBounds(
        new AMap.Bounds([minLng, minLat], [maxLng, maxLat]),
        false,
        [90, 90, 150, 90],
      );
    }
  }, [regionFocus, dataset, ready]);

  // 本区路线「定位」：缩放到单条路线范围
  useEffect(() => {
    const map = mapRef.current;
    const AMap = amapRef.current;
    if (!map || !AMap || !dataset || !ready || !routeFocus) return;
    const route = dataset.routes.find(
      (item) =>
        item.properties.entityId === routeFocus.entityId &&
        item.properties.order === routeFocus.order,
    );
    if (!route) return;
    const coordinates = route.geometry.coordinates;
    if (coordinates.length === 0) return;
    let minLng = Infinity;
    let minLat = Infinity;
    let maxLng = -Infinity;
    let maxLat = -Infinity;
    for (const [lng, lat] of coordinates) {
      minLng = Math.min(minLng, lng);
      minLat = Math.min(minLat, lat);
      maxLng = Math.max(maxLng, lng);
      maxLat = Math.max(maxLat, lat);
    }
    if (maxLng - minLng < 0.02 && maxLat - minLat < 0.02) {
      map.setZoomAndCenter(9, [(minLng + maxLng) / 2, (minLat + maxLat) / 2], true);
    } else {
      map.setBounds(
        new AMap.Bounds([minLng, minLat], [maxLng, maxLat]),
        false,
        [90, 90, 150, 90],
      );
    }
  }, [routeFocus, dataset, ready]);

  return (
    <div className={`absolute inset-0 ${basemap === 'satellite' ? 'bg-ink' : ''}`}>
      <div
        ref={containerRef}
        className={`h-full w-full ${basemap === 'satellite' ? 'bg-ink' : ''}`}
        aria-label={t('map.title')}
      />

      {basemap === 'satellite' ? <div className="atlas-satellite-tint" aria-hidden /> : null}

      {ready ? <MapAngleControl map={mapRef.current} /> : null}

      {routeTip ? <RouteTooltip {...routeTip} /> : null}
      {regionTip ? <RouteTooltip {...regionTip} /> : null}

      {error ? (
        <div className="absolute inset-0 grid place-items-center bg-parchment/95 p-6">
          <div className="max-w-md rounded-2xl border border-cinnabar/30 bg-parchment p-6 text-center shadow-panel">
            <h2 className="font-serif text-xl text-cinnabar">{t('map.errorTitle')}</h2>
            <p className="mt-3 text-sm leading-6 text-ink-soft">{error}</p>
            <p className="mt-3 text-xs leading-5 text-ink-soft/70">
              {t('map.errorBody')}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
