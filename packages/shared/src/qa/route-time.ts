import type {
  AtlasDataset,
  AtlasEvent,
  AtlasRouteFeature,
  DateString,
  LocalizedString,
} from '../types';
import { buildRouteGeometry } from '../timeline/route';
import { diffDays, parseDateString, toDateString } from '../time/date';

const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LNG_AT_EQUATOR = 111.32;
const DEFAULT_THRESHOLD_KM = 30;
const DEFAULT_TOLERANCE_DAYS = 7;

export type RouteTimeDirection = 'early' | 'late';

export interface RouteTimeIssue {
  atlasId: string;
  eventId: string;
  eventName: LocalizedString;
  entityId: string;
  routeOrder: number;
  routeName?: LocalizedString;
  routeStartDate: DateString;
  routeEndDate: DateString;
  eventStartDate: DateString;
  eventEndDate: DateString;
  /** 路线离事件最近处所对应的日期 */
  approachDate: DateString;
  /** 正数表示偏离天数；0 表示落在事件当天/事件区间内 */
  gapDays: number;
  direction: RouteTimeDirection;
  /** 最近点与事件点的距离（公里） */
  distanceKm: number;
}

export interface RouteTimeOptions {
  /** 路线「经过」事件的判定距离，默认 30km */
  thresholdKm?: number;
  /** 允许的日期偏差，默认 7 天 */
  toleranceDays?: number;
}

export interface RouteApproach {
  distanceKm: number;
  /** 路线按日期线性推进时，到达最近点的日期 */
  date: DateString;
  /** 最近点距路线起点的弧长（米） */
  distanceAlong: number;
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function normalizeLngDelta(delta: number): number {
  let value = delta;
  while (value > 180) value -= 360;
  while (value < -180) value += 360;
  return value;
}

/** 以 origin 为原点做局部切平面投影，返回公里坐标 */
function projectToLocalKm(
  origin: [number, number],
  target: [number, number],
): [number, number] {
  const latRad = toRadians(origin[1]);
  const x =
    normalizeLngDelta(target[0] - origin[0]) *
    KM_PER_DEG_LNG_AT_EQUATOR *
    Math.cos(latRad);
  const y = (target[1] - origin[1]) * KM_PER_DEG_LAT;
  return [x, y];
}

/** 点到线段的最近距离与参数 t（0..1），使用局部平面近似 */
function closestOnSegment(
  point: [number, number],
  start: [number, number],
  end: [number, number],
): { distanceKm: number; t: number } {
  const [ax, ay] = projectToLocalKm(point, start);
  const [bx, by] = projectToLocalKm(point, end);
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return { distanceKm: Math.hypot(ax, ay), t: 0 };
  }

  const rawT = -(ax * dx + ay * dy) / lengthSquared;
  const t = Math.min(1, Math.max(0, rawT));
  const distanceKm = Math.hypot(ax + t * dx, ay + t * dy);
  return { distanceKm, t };
}

/**
 * 找出路线在阈值距离内接近某点的所有位置，并按日期换算。
 *
 * 前端按「弧长占比 = 时间占比」推进路线（见 timeline/route.ts），
 * 这里用同一套假设反推到达日期，才能发现「线路过早/过晚到达事件」的问题。
 */
export function closestRouteApproaches(
  route: AtlasRouteFeature,
  point: [number, number],
  thresholdKm = DEFAULT_THRESHOLD_KM,
): RouteApproach[] {
  const geometry = buildRouteGeometry(route);
  if (geometry.coordinates.length < 2 || geometry.totalLength === 0) return [];

  const startTime = parseDateString(route.properties.startDate);
  const endTime = parseDateString(route.properties.endDate);
  const span = endTime - startTime;
  const coordinates = geometry.coordinates;

  const approaches: RouteApproach[] = [];
  const seen = new Set<number>();

  for (let index = 1; index < coordinates.length; index += 1) {
    const from = coordinates[index - 1]!;
    const to = coordinates[index]!;
    const { distanceKm, t } = closestOnSegment(point, from, to);
    if (distanceKm > thresholdKm) continue;

    const distanceAlong =
      geometry.cumulative[index - 1]! +
      t * (geometry.cumulative[index]! - geometry.cumulative[index - 1]!);
    const key = Math.round(distanceAlong);
    if (seen.has(key)) continue;
    seen.add(key);

    const date =
      span === 0
        ? route.properties.endDate
        : toDateString(startTime + (distanceAlong / geometry.totalLength) * span);

    approaches.push({ distanceKm, date, distanceAlong });
  }

  return approaches;
}

function dateGap(
  date: DateString,
  eventStart: DateString,
  eventEnd: DateString,
): { gapDays: number; direction: RouteTimeDirection } {
  const t = parseDateString(date);
  const start = parseDateString(eventStart);
  const end = parseDateString(eventEnd);
  if (t < start) return { gapDays: diffDays(start, t), direction: 'early' };
  if (t > end) return { gapDays: diffDays(t, end), direction: 'late' };
  return { gapDays: 0, direction: 'early' };
}

function isRouteTimeExempt(route: AtlasRouteFeature): boolean {
  if (route.properties.extensions?.static === true) return true;
  // 部队驻防/活动区域/长期转战线：表示一段时期的存在范围，不是一次行军。
  if (route.properties.extensions?.area === true) return true;
  // 防线、航线、补给线不是行军线，和 check:heads 的豁免保持一致。
  const segmentType = route.properties.segmentType;
  if (segmentType === 'defense' || segmentType === 'naval' || segmentType === 'supply') {
    return true;
  }
  // 城市/关隘等「地点线」通常只有几百米，日期跨度却是整个朝代；
  // 它们不是行军路线，按时间插值没有意义。
  if (buildRouteGeometry(route).totalLength < 2_000) return true;
  // 跨年度的「活动区域 / 转战区域」线是长期存在范围，不是一次行军。
  if (segmentType === 'other') {
    const duration =
      parseDateString(route.properties.endDate) -
      parseDateString(route.properties.startDate);
    if (duration > 365 * 86_400_000) return true;
  }
  return false;
}

/** 路线日期区间是否与事件区间（外扩容忍天数）重叠 */
function isRouteDateRelevant(
  route: AtlasRouteFeature,
  event: AtlasEvent,
  toleranceDays: number,
): boolean {
  const margin = toleranceDays * 86_400_000;
  const eventStart = parseDateString(event.date);
  const eventEnd = parseDateString(event.endDate ?? event.date);
  const routeStart = parseDateString(route.properties.startDate);
  const routeEnd = parseDateString(route.properties.endDate);
  return routeStart <= eventEnd + margin && routeEnd >= eventStart - margin;
}

/**
 * 检查「事件日期 ↔ 路线到达日期」是否一致。
 *
 * 现有 `checkDatasetRoutes` 只验证事件点是否落在路线上，不验证路线在事件当天
 * 是否走到该点。这里补上时间维度：取路线与事件点最接近的位置，按弧长/时间
 * 线性换算到达日期，偏离事件区间超过容忍天数即报出。
 */
export function checkDatasetRouteTime(
  dataset: AtlasDataset,
  options: RouteTimeOptions = {},
): RouteTimeIssue[] {
  const thresholdKm = options.thresholdKm ?? DEFAULT_THRESHOLD_KM;
  const toleranceDays = options.toleranceDays ?? DEFAULT_TOLERANCE_DAYS;
  const issues: RouteTimeIssue[] = [];

  const routesByEntity = new Map<string, AtlasRouteFeature[]>();
  for (const route of dataset.routes) {
    const entityId = route.properties.entityId;
    const list = routesByEntity.get(entityId);
    if (list) list.push(route);
    else routesByEntity.set(entityId, [route]);
  }

  for (const event of dataset.events) {
    if (event.extensions?.routeEvent === false) continue;
    const eventEndDate = event.endDate ?? event.date;
    const point: [number, number] = [event.location.lng, event.location.lat];
    const precision = event.extensions?.datePrecision;
    const precisionTolerance =
      precision === 'year' ? 366 : precision === 'month' ? 31 : 0;
    // 跨度超过一个月的战役/事件，事件点只是代表点，日期也常是区间，
    // 用日级 15 天去卡会产生大量无意义的「早/晚十几天」。
    const eventSpanDays = event.endDate
      ? diffDays(parseDateString(event.endDate), parseDateString(event.date))
      : 0;
    const campaignTolerance = eventSpanDays >= 30 ? 30 : 0;
    const effectiveToleranceDays = Math.max(
      toleranceDays,
      precisionTolerance,
      campaignTolerance,
    );

    for (const entityId of event.entityIds) {
      const routes = routesByEntity.get(entityId);
      if (!routes || routes.length === 0) continue;

      let best: {
        route: AtlasRouteFeature;
        approach: RouteApproach;
        gapDays: number;
        direction: RouteTimeDirection;
      } | null = null;

      for (const route of routes) {
        if (isRouteTimeExempt(route)) continue;
        // 只考虑日期区间与事件重叠的路线；否则会把同一走廊上另一年的路线
        // 误判成「这条事件走错了时间」。
        if (!isRouteDateRelevant(route, event, effectiveToleranceDays)) continue;
        const approaches = closestRouteApproaches(route, point, thresholdKm);
        for (const approach of approaches) {
          const { gapDays, direction } = dateGap(
            approach.date,
            event.date,
            eventEndDate,
          );
          if (
            !best ||
            gapDays < best.gapDays ||
            (gapDays === best.gapDays && approach.distanceKm < best.approach.distanceKm)
          ) {
            best = { route, approach, gapDays, direction };
          }
        }
      }

      if (!best || best.gapDays <= effectiveToleranceDays) continue;

      issues.push({
        atlasId: dataset.manifest.id,
        eventId: event.id,
        eventName: event.name,
        entityId,
        routeOrder: best.route.properties.order,
        routeName: best.route.properties.name,
        routeStartDate: best.route.properties.startDate,
        routeEndDate: best.route.properties.endDate,
        eventStartDate: event.date,
        eventEndDate,
        approachDate: best.approach.date,
        gapDays: best.gapDays,
        direction: best.direction,
        distanceKm: best.approach.distanceKm,
      });
    }
  }

  return issues;
}

export function checkDatasetsRouteTime(
  datasets: AtlasDataset[],
  options: RouteTimeOptions = {},
): RouteTimeIssue[] {
  return datasets.flatMap((dataset) => checkDatasetRouteTime(dataset, options));
}
