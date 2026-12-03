import { wgs84ToGcj02, type RouteGeometry } from '@atlas/shared';
import { Polyline } from 'expo-gaode-map';
import { useEffect, useMemo, useState } from 'react';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { withAlpha } from '../../theme';

const AnimatedPolyline = Polyline as unknown as React.ComponentType<
  Record<string, unknown>
>;

export interface AnimatedRoute {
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

/**
 * iOS 原生平滑线路：用高德单条 MAPolyline 的 setPolylineWithCoordinates
 * 原地更新坐标（不 remove/add），polyline 内部用 CADisplayLink 按 60fps 推进。
 *
 * JS 只每 200ms 下发一次时间，不再参与逐帧绘制。
 */
export function AnimatedRoutePolyline({
  route,
}: {
  route: AnimatedRoute | null;
}) {
  const [state, setState] = useState({ time: 0, playing: false });

  useEffect(() => {
    const timer = setInterval(() => {
      const store = useAtlasStore.getState();
      setState({ time: store.currentTime, playing: store.playing });
    }, 200);
    return () => clearInterval(timer);
  }, []);

  const points = useMemo(() => {
    if (!route) return [];
    return route.geometry.coordinates.map(([lng, lat]) => {
      const gcj = wgs84ToGcj02(lng, lat);
      return { latitude: gcj.lat, longitude: gcj.lng };
    });
  }, [route?.key]);

  if (!route) return null;

  return (
    <>
      {/* 未走之路：整条淡线 */}
      <Polyline
        points={points}
        strokeColor={withAlpha(route.color, 0.16)}
        strokeWidth={Math.max(1.5, route.strokeWidth * 0.55)}
        dotted
        zIndex={42}
      />
      {/* 已走主体：原生逐帧更新同一条折线 */}
      <AnimatedPolyline
        points={points}
        strokeColor={withAlpha(route.color, route.opacity)}
        strokeWidth={route.strokeWidth}
        dotted={route.dotted}
        animationTime={state.time}
        animationStart={route.startDate}
        animationEnd={route.endDate}
        animationPlaying={state.playing}
        zIndex={50}
      />
    </>
  );
}
