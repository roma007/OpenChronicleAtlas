/**
 * 用高德 `getLatLng` 反推「经纬度 → 屏幕」的单应矩阵。
 *
 * 地图平面在透视相机下是一个平面到平面的投影，pitch/bearing/zoom 都包含在
 * 单应矩阵里。取 4 个屏幕采样点，调用高德原生 `getLatLng` 得到对应 GCJ 坐标，
 * 解 8 元线性方程组即可得到 H；之后任意路线点都能在 JS/Skia 里投影，
 * 不需要每帧走原生桥。
 */
export interface ScreenPoint {
  x: number;
  y: number;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface Homography {
  /** 归一化坐标下的 8 个系数 */
  h: number[];
  cx: number;
  cy: number;
  scale: number;
}

/** WGS84/GCJ 经纬度 → Web Mercator 归一化坐标（0–1）。 */
export function mercator(lng: number, lat: number): [number, number] {
  const sin = Math.sin((lat * Math.PI) / 180);
  return [
    (lng + 180) / 360,
    0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI),
  ];
}

function solveLinear(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const a = matrix.map((row) => row.slice());
  const b = rhs.slice();
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(a[row]![col]!) > Math.abs(a[pivot]![col]!)) pivot = row;
    }
    if (Math.abs(a[pivot]![col]!) < 1e-12) return null;
    if (pivot !== col) {
      const tmpRow = a[col]!;
      a[col] = a[pivot]!;
      a[pivot] = tmpRow;
      const tmpB = b[col]!;
      b[col] = b[pivot]!;
      b[pivot] = tmpB;
    }
    const divisor = a[col]![col]!;
    for (let c = col; c < n; c += 1) a[col]![c]! /= divisor;
    b[col]! /= divisor;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = a[row]![col]!;
      if (factor === 0) continue;
      for (let c = col; c < n; c += 1) {
        a[row]![c]! -= factor * a[col]![c]!;
      }
      b[row]! -= factor * b[col]!;
    }
  }
  return b;
}

/**
 * 从 4 组（Mercator → 屏幕）对应点解单应矩阵。
 * 源点先做中心化/缩放，避免经纬度数值过小导致病态。
 */
export function solveHomography(
  source: Array<[number, number]>,
  target: ScreenPoint[],
): Homography | null {
  if (source.length < 4 || target.length < 4) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of source.slice(0, 4)) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const scale = Math.max(maxX - minX, maxY - minY, 1e-12);

  const rows: number[][] = [];
  const rhs: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const [rawX, rawY] = source[i]!;
    const x = (rawX - cx) / scale;
    const y = (rawY - cy) / scale;
    const { x: u, y: v } = target[i]!;
    rows.push([x, y, 1, 0, 0, 0, -x * u, -y * u]);
    rhs.push(u);
    rows.push([0, 0, 0, x, y, 1, -x * v, -y * v]);
    rhs.push(v);
  }
  const h = solveLinear(rows, rhs);
  return h ? { h, cx, cy, scale } : null;
}

export function projectMercator(
  homography: Homography,
  mx: number,
  my: number,
): ScreenPoint {
  const x = (mx - homography.cx) / homography.scale;
  const y = (my - homography.cy) / homography.scale;
  const { h } = homography;
  const w = h[6]! * x + h[7]! * y + 1;
  return {
    x: (h[0]! * x + h[1]! * y + h[2]!) / w,
    y: (h[3]! * x + h[4]! * y + h[5]!) / w,
  };
}

/** GCJ 经纬度 → 屏幕。 */
export function projectGcj(
  homography: Homography,
  lng: number,
  lat: number,
): ScreenPoint {
  const [mx, my] = mercator(lng, lat);
  return projectMercator(homography, mx, my);
}

export interface ProjectedRoute {
  points: ScreenPoint[];
  /** 每个点对应的累计屏幕像素距离 */
  distances: number[];
  total: number;
}

/** 投影整条路线，并记录累计屏幕距离，供拖尾按像素截取。 */
export function projectRoute(
  homography: Homography,
  coordinates: Array<[number, number]>,
  toGcj: (lng: number, lat: number) => { lng: number; lat: number },
): ProjectedRoute | null {
  if (coordinates.length < 2) return null;
  const points: ScreenPoint[] = [];
  const distances: number[] = [];
  let total = 0;
  let previous: ScreenPoint | null = null;
  for (const [lng, lat] of coordinates) {
    const gcj = toGcj(lng, lat);
    const point = projectGcj(homography, gcj.lng, gcj.lat);
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    if (previous) {
      const step = Math.hypot(point.x - previous.x, point.y - previous.y);
      if (step < 0.4) continue;
      total += step;
      distances.push(total);
    } else {
      distances.push(0);
    }
    points.push(point);
    previous = point;
  }
  if (points.length < 2 || total < 2) return null;
  return { points, distances, total };
}

export function pointAtDistance(
  route: ProjectedRoute,
  distance: number,
): ScreenPoint {
  'worklet';
  const clamped = Math.max(0, Math.min(route.total, distance));
  const { distances, points } = route;
  let low = 0;
  let high = distances.length - 1;
  while (low < high - 1) {
    const middle = (low + high) >> 1;
    if (distances[middle]! <= clamped) low = middle;
    else high = middle;
  }
  const start = points[low]!;
  const end = points[high]!;
  const span = distances[high]! - distances[low]!;
  const ratio = span > 0 ? (clamped - distances[low]!) / span : 0;
  return {
    x: start.x + (end.x - start.x) * ratio,
    y: start.y + (end.y - start.y) * ratio,
  };
}
