import { Circle, Polyline } from 'expo-gaode-map';
import { sampleRouteAt, wgs84ToGcj02, type RouteGeometry } from '@atlas/shared';
import { useEffect, useState } from 'react';
import { metersPerPixel, withAlpha } from '../../theme';

export interface MapPoint {
  latitude: number;
  longitude: number;
}

interface RingSpec {
  key: string;
  point: MapPoint;
  color: string;
  zIndex: number;
}

const EMPTY_FILL = 'rgba(0,0,0,0)';
const PING_DURATION_MS = 1_700;
const PULSE_DURATION_MS = 1_800;
const ARRIVAL_DURATION_MS = 1_500;
const FRAME_MS = 50;

/** 循环相位 0..1；关闭时归零，避免暂停后残留动画状态。 */
function useLoopPhase(durationMs: number, enabled: boolean): number {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setPhase(0);
      return;
    }
    const startedAt = Date.now();
    const timer = setInterval(() => {
      setPhase(((Date.now() - startedAt) % durationMs) / durationMs);
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [durationMs, enabled]);

  return phase;
}

/**
 * 路线线头的扩散环：与 Web 的 `atlas-head-ping` 一致，
 * 从 0.45 倍放大到 1.45 倍并淡出。
 */
export function RouteHeadPings({ rings, zoom }: { rings: RingSpec[]; zoom: number }) {
  const phase = useLoopPhase(PING_DURATION_MS, rings.length > 0);

  return (
    <>
      {rings.map((ring) => {
        const scale = 0.45 + phase;
        const radius = 6 * metersPerPixel(ring.point.latitude, zoom) * scale;
        return (
          <Circle
            key={ring.key}
            center={ring.point}
            radius={radius}
            strokeWidth={1.5}
            strokeColor={withAlpha(ring.color, 0.75 * (1 - phase))}
            fillColor={EMPTY_FILL}
            zIndex={ring.zIndex}
          />
        );
      })}
    </>
  );
}

/** 当前事件的呼吸脉冲：从圆点边缘（10px）扩到 22px，对应 Web 的 `atlas-pulse`。 */
export function ActivePulse({
  point,
  color,
  zoom,
}: {
  point: MapPoint | null;
  color: string;
  zoom: number;
}) {
  const phase = useLoopPhase(PULSE_DURATION_MS, point !== null);
  if (!point) return null;

  const radius = (10 + phase * 12) * metersPerPixel(point.latitude, zoom);
  return (
    <Circle
      center={point}
      radius={radius}
      strokeWidth={2}
      strokeColor={withAlpha(color, 0.35 * (1 - phase))}
      fillColor={EMPTY_FILL}
      // 压在当前事件线路之上，避免呼吸环被线路或番号牌盖住
      zIndex={380}
    />
  );
}

export interface ArrivalRippleSpec {
  id: string;
  point: MapPoint;
  color: string;
  createdAt: number;
}

function ArrivalRipple({
  ripple,
  zoom,
  onDone,
}: {
  ripple: ArrivalRippleSpec;
  zoom: number;
  onDone: (id: string) => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), FRAME_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => onDone(ripple.id), ARRIVAL_DURATION_MS + 200);
    return () => clearTimeout(timer);
  }, [onDone, ripple.id]);

  const progress = Math.min(1, (now - ripple.createdAt) / ARRIVAL_DURATION_MS);
  if (progress >= 1) return null;

  const radius = (5 + progress * 17) * metersPerPixel(ripple.point.latitude, zoom);
  return (
    <Circle
      center={ripple.point}
      radius={radius}
      strokeWidth={2}
      strokeColor={withAlpha(ripple.color, 0.9 * (1 - progress))}
      fillColor={EMPTY_FILL}
      zIndex={96}
    />
  );
}

/** 路线走完时的抵达涟漪，最多同时保留数圈。 */
export function ArrivalRipples({
  ripples,
  zoom,
  onDone,
}: {
  ripples: ArrivalRippleSpec[];
  zoom: number;
  onDone: (id: string) => void;
}) {
  return (
    <>
      {ripples.map((ripple) => (
        <ArrivalRipple key={ripple.id} ripple={ripple} zoom={zoom} onDone={onDone} />
      ))}
    </>
  );
}

/**
 * 当前事件线路上的流光：沿已走线路循环游走的一段金色拖尾 + 光点。
 * 移动端没有 WebGL 特效层，用原生 Polyline/Circle 每 50ms 更新一次，
 * 同一时刻只画一条，开销可控。
 */
export function RouteFlow({
  geometry,
  progress,
  color,
  zoom,
  enabled,
  zIndex,
}: {
  geometry: RouteGeometry;
  progress: number;
  color: string;
  zoom: number;
  enabled: boolean;
  zIndex: number;
}) {
  const phase = useLoopPhase(2_800, enabled);

  if (!enabled || progress <= 0.02) return null;

  const total = geometry.totalLength * progress;
  const trail = Math.min(18_000, Math.max(4_000, total * 0.28));
  const head = phase * total;
  const start = Math.max(0, head - trail);
  const points: MapPoint[] = [];
  const steps = 14;
  for (let index = 0; index <= steps; index += 1) {
    const sample = sampleRouteAt(geometry, start + ((head - start) * index) / steps);
    if (!sample) continue;
    const gcj = wgs84ToGcj02(sample.point[0], sample.point[1]);
    points.push({ latitude: gcj.lat, longitude: gcj.lng });
  }
  const tip = points[points.length - 1];
  if (!tip || points.length < 2) return null;

  const pixel = metersPerPixel(tip.latitude, zoom);
  return (
    <>
      <Polyline
        points={points}
        strokeColor="#ffcf6e"
        strokeWidth={3}
        zIndex={zIndex}
      />
      <Circle
        center={tip}
        radius={8 * pixel}
        strokeWidth={1.5}
        strokeColor={withAlpha(color, 0.5)}
        fillColor={withAlpha(color, 0.16)}
        zIndex={zIndex + 1}
      />
      <Circle
        center={tip}
        radius={4 * pixel}
        strokeWidth={1.5}
        strokeColor="#f3ead9"
        fillColor="#ffcf6e"
        zIndex={zIndex + 2}
      />
    </>
  );
}
