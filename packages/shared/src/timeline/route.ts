import { parseDateString } from '../time/date';
import type { AtlasRouteFeature, AtlasTime } from '../types';
import type { RouteGeometry } from './types';

const EARTH_RADIUS = 6_371_000;
const KM_PER_DEG_LAT = 110.57;
const KM_PER_DEG_LNG_AT_EQUATOR = 111.32;

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

/** 球面距离（米） */
export function haversine(a: [number, number], b: [number, number]): number {
  const dLat = toRadians(b[1] - a[1]);
  const dLng = toRadians(b[0] - a[0]);
  const lat1 = toRadians(a[1]);
  const lat2 = toRadians(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
}

export function buildRouteGeometry(feature: AtlasRouteFeature): RouteGeometry {
  const coordinates = feature.geometry.coordinates;
  const cumulative: number[] = [0];

  for (let i = 1; i < coordinates.length; i += 1) {
    cumulative.push(cumulative[i - 1]! + haversine(coordinates[i - 1]!, coordinates[i]!));
  }

  return {
    coordinates,
    cumulative,
    totalLength: cumulative[cumulative.length - 1] ?? 0,
  };
}

/** 临时路线弧化强度：off / light / medium / strong */
export type RouteCurveStrength = 'off' | 'light' | 'medium' | 'strong';

const CURVE_BLEND: Record<RouteCurveStrength, number> = {
  off: 0,
  light: 0.3,
  medium: 0.55,
  strong: 0.8,
};

const CURVE_SAMPLES = 8;

/** 只有陆上行军类路线参与弧化；防线、航线、补给线、运河与常驻/范围线保持折线。 */
export function isRouteSmoothable(feature: AtlasRouteFeature): boolean {
  const properties = feature.properties;
  const segmentType = properties.segmentType;
  if (
    segmentType !== 'advance' &&
    segmentType !== 'retreat' &&
    segmentType !== 'counterattack' &&
    segmentType !== 'detachment'
  ) {
    return false;
  }
  if (properties.extensions?.static === true || properties.extensions?.area === true) {
    return false;
  }
  return feature.geometry.coordinates.length >= 3;
}

/** 用 Catmull-Rom 与原始折线做混合：端点固定，强度越大越接近弧线。 */
export function smoothRouteCoordinates(
  coordinates: [number, number][],
  strength: RouteCurveStrength = 'strong',
): [number, number][] {
  const blend = CURVE_BLEND[strength] ?? 0;
  if (blend <= 0 || coordinates.length < 3) return coordinates;

  const result: [number, number][] = [coordinates[0]!];
  for (let i = 0; i < coordinates.length - 1; i += 1) {
    const p0 = coordinates[Math.max(0, i - 1)]!;
    const p1 = coordinates[i]!;
    const p2 = coordinates[i + 1]!;
    const p3 = coordinates[Math.min(coordinates.length - 1, i + 2)]!;

    for (let sample = 1; sample <= CURVE_SAMPLES; sample += 1) {
      const t = sample / CURVE_SAMPLES;
      const t2 = t * t;
      const t3 = t2 * t;
      const linear: [number, number] = [
        p1[0] + (p2[0] - p1[0]) * t,
        p1[1] + (p2[1] - p1[1]) * t,
      ];
      const curve: [number, number] = [
        0.5 *
          (2 * p1[0] +
            (-p0[0] + p2[0]) * t +
            (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
            (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 *
          (2 * p1[1] +
            (-p0[1] + p2[1]) * t +
            (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
            (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ];
      result.push([
        linear[0] + (curve[0] - linear[0]) * blend,
        linear[1] + (curve[1] - linear[1]) * blend,
      ]);
    }
  }

  return result;
}

/** 渲染用几何：在原始数据不改的前提下，只对可平滑路线做弧化。 */
export function buildRouteDisplayGeometry(
  feature: AtlasRouteFeature,
  strength: RouteCurveStrength = 'strong',
): RouteGeometry {
  if (!isRouteSmoothable(feature)) return buildRouteGeometry(feature);
  const coordinates = smoothRouteCoordinates(feature.geometry.coordinates, strength);
  const cumulative: number[] = [0];
  for (let i = 1; i < coordinates.length; i += 1) {
    cumulative.push(cumulative[i - 1]! + haversine(coordinates[i - 1]!, coordinates[i]!));
  }
  return {
    coordinates,
    cumulative,
    totalLength: cumulative[cumulative.length - 1] ?? 0,
  };
}

/**
 * 按进度 0..1 截断路线，返回从起点到当前点的坐标数组。
 * progress <= 0 返回空数组；>= 1 返回完整路线。
 */
export function partialPathAt(
  geometry: RouteGeometry,
  progress: number,
): [number, number][] {
  const clamped = Math.min(1, Math.max(0, progress));
  if (clamped <= 0 || geometry.totalLength === 0) return [];
  if (clamped >= 1) return geometry.coordinates;

  const target = geometry.totalLength * clamped;

  let low = 0;
  let high = geometry.cumulative.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (geometry.cumulative[mid]! < target) low = mid + 1;
    else high = mid;
  }

  const index = Math.max(1, low);
  const start = geometry.coordinates[index - 1]!;
  const end = geometry.coordinates[index]!;
  const segmentStart = geometry.cumulative[index - 1]!;
  const segmentLength = geometry.cumulative[index]! - segmentStart;
  const ratio = segmentLength === 0 ? 0 : (target - segmentStart) / segmentLength;

  const point: [number, number] = [
    start[0] + (end[0] - start[0]) * ratio,
    start[1] + (end[1] - start[1]) * ratio,
  ];

  return [...geometry.coordinates.slice(0, index), point];
}

/**
 * 路线在当前时间下的进度：负数表示尚未出发；1 表示走完。
 * 常驻线（苏区内部机动线等）在起始日整段显示。
 */
export function routeProgress(feature: AtlasRouteFeature, currentTime: AtlasTime): number {
  const start = parseDateString(feature.properties.startDate);
  const end = parseDateString(feature.properties.endDate);
  if (feature.properties.extensions?.static === true) {
    if (feature.properties.extensions?.staticUntilEnd === true) {
      return currentTime >= start && currentTime <= end ? 1 : -1;
    }
    return currentTime >= start ? 1 : -1;
  }
  if (end === start) {
    return currentTime >= end ? 1 : -1;
  }
  const raw = (currentTime - start) / (end - start);
  return raw < 0 ? -1 : Math.min(1, raw);
}

export interface RouteSample {
  point: [number, number];
  /** 法线方向（东、北分量），用于防御齿线等垂直符号 */
  normal: [number, number];
  /** 行进方向，0 = 正北，顺时针，角度制 */
  bearing: number;
}

/** 按弧长取路线上的点、法线与行进方向 */
export function sampleRouteAt(
  geometry: RouteGeometry,
  distance: number,
): RouteSample | null {
  const { coordinates, cumulative, totalLength } = geometry;
  if (coordinates.length < 2 || totalLength === 0) return null;

  const target = Math.min(Math.max(distance, 0), totalLength);
  let low = 1;
  let high = cumulative.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (cumulative[mid]! < target) low = mid + 1;
    else high = mid;
  }

  const index = Math.max(1, low);
  const start = coordinates[index - 1]!;
  const end = coordinates[index]!;
  const segmentStart = cumulative[index - 1]!;
  const segmentLength = cumulative[index]! - segmentStart;
  const ratio = segmentLength === 0 ? 0 : (target - segmentStart) / segmentLength;
  const point: [number, number] = [
    start[0] + (end[0] - start[0]) * ratio,
    start[1] + (end[1] - start[1]) * ratio,
  ];

  // 用局部平面估算切向，与 Web 端路线符号保持一致
  const latRad = (point[1] * Math.PI) / 180;
  const east = (end[0] - start[0]) * KM_PER_DEG_LNG_AT_EQUATOR * Math.cos(latRad);
  const north = (end[1] - start[1]) * KM_PER_DEG_LAT;
  const length = Math.hypot(east, north) || 1;
  const tangentEast = east / length;
  const tangentNorth = north / length;

  return {
    point,
    normal: [-tangentNorth, tangentEast],
    bearing: (Math.atan2(tangentEast, tangentNorth) * 180) / Math.PI,
  };
}

/** 以公里为单位在局部平面上偏移一个经纬度点 */
export function offsetPoint(
  point: [number, number],
  eastKm: number,
  northKm: number,
): [number, number] {
  const latRad = (point[1] * Math.PI) / 180;
  const lngScale = Math.max(0.2, Math.cos(latRad));
  return [
    point[0] + eastKm / (KM_PER_DEG_LNG_AT_EQUATOR * lngScale),
    point[1] + northKm / KM_PER_DEG_LAT,
  ];
}

/** 线头后方一小段尾迹：按等弧长采样，保证折线均匀 */
export function trailPath(
  geometry: RouteGeometry,
  progress: number,
  lengthM = 14_000,
): [number, number][] {
  const end = geometry.totalLength * Math.min(1, Math.max(0, progress));
  const start = Math.max(0, end - lengthM);
  const steps = 10;
  const points: [number, number][] = [];
  for (let index = 0; index <= steps; index += 1) {
    const sample = sampleRouteAt(geometry, start + ((end - start) * index) / steps);
    if (sample) points.push(sample.point);
  }
  return points;
}

/** 番号牌缺省落点：路线中点向法线方向偏移，避免压住线本身 */
export function routeLabelPoint(geometry: RouteGeometry): [number, number] {
  const sample = sampleRouteAt(geometry, geometry.totalLength * 0.5);
  if (!sample) return geometry.coordinates[0]!;
  const [normalEast, normalNorth] = sample.normal;
  return offsetPoint(sample.point, normalEast * 7, normalNorth * 7);
}
