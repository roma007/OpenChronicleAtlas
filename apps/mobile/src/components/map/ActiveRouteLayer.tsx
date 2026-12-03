import {
  sampleRouteAt,
  wgs84ToGcj02,
  type RouteGeometry,
} from '@atlas/shared';
import { Circle, Polyline } from 'expo-gaode-map';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { metersPerPixel, withAlpha } from '../../theme';

export interface ActiveRoute {
  key: string;
  geometry: RouteGeometry;
  startDate: number;
  endDate: number;
  color: string;
  strokeWidth: number;
  opacity: number;
  dotted: boolean;
  staticRoute: boolean;
}

function toGcjPoint(point: [number, number]) {
  const gcj = wgs84ToGcj02(point[0], point[1]);
  return { latitude: gcj.lat, longitude: gcj.lng };
}

/**
 * 当前正在推进的线路：独立订阅 30fps 的 currentTime，只重渲染这一条线路。
 *
 * 之前整棵地图覆盖物树按 500ms 重算，线尾会明显「一节一节」；现在把
 * 当前线路的主体、描边、拖尾和线头都放在这里，每帧只更新这几条原生
 * Polyline/Circle，地图其它覆盖物仍保持粗节拍。
 */
export function ActiveRouteLayer({
  route,
  zoom,
}: {
  route: ActiveRoute | null;
  zoom: number;
}) {
  const currentTime = useAtlasStore((state) => state.currentTime);

  if (!route) return null;
  const span = route.endDate - route.startDate;
  const progress =
    route.staticRoute || span <= 0
      ? 1
      : Math.min(1, Math.max(0, (currentTime - route.startDate) / span));
  if (progress <= 0.0005 || progress >= 0.9995) return null;

  const headSample = sampleRouteAt(
    route.geometry,
    route.geometry.totalLength * progress,
  );
  if (!headSample) return null;
  const pixel = metersPerPixel(headSample.point[1], zoom);
  const total = route.geometry.totalLength * progress;
  const steps = Math.min(
    80,
    Math.max(8, Math.ceil(total / Math.max(600, pixel * 4))),
  );
  const points: Array<{ latitude: number; longitude: number }> = [];
  for (let index = 0; index <= steps; index += 1) {
    const sample = sampleRouteAt(route.geometry, (total * index) / steps);
    if (sample) points.push(toGcjPoint(sample.point));
  }
  if (points.length < 2) return null;

  const head = toGcjPoint(headSample.point);

  return (
    <>
      {/* 一条主体色发光主体 + 线头光点：只占 2 个原生覆盖物，保证逐帧更新 */}
      <Polyline
        points={points}
        strokeColor={withAlpha(route.color, 0.92)}
        strokeWidth={route.strokeWidth + 1.5}
        dotted={false}
        zIndex={50}
      />
      <Circle
        center={head}
        radius={6 * pixel}
        strokeWidth={2}
        strokeColor={withAlpha(route.color, 0.95)}
        fillColor={route.color}
        zIndex={58}
      />
    </>
  );
}
