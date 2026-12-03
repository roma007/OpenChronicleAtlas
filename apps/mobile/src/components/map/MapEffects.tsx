import { Circle } from 'expo-gaode-map';
import { useEffect } from 'react';
import { metersPerPixel, withAlpha } from '../../theme';
import { useMapNow, useMapPhase } from './mapClock';

export interface MapPoint {
  latitude: number;
  longitude: number;
}

const EMPTY_FILL = 'rgba(0,0,0,0)';
const PULSE_DURATION_MS = 1_800;
const ARRIVAL_DURATION_MS = 1_500;

/** 当前事件的呼吸脉冲：从圆点边缘（10px）扩到 22px，对应 Web 的 `atlas-pulse`。 */
export function ActivePulse({
  point,
  color,
  zoom,
  animated = true,
}: {
  point: MapPoint | null;
  color: string;
  zoom: number;
  animated?: boolean;
}) {
  const phase = useMapPhase(PULSE_DURATION_MS, animated && point !== null);
  if (!point) return null;

  if (!animated) {
    return (
      <Circle
        center={point}
        radius={12 * metersPerPixel(point.latitude, zoom)}
        strokeWidth={2}
        strokeColor={withAlpha(color, 0.22)}
        fillColor={EMPTY_FILL}
        zIndex={380}
      />
    );
  }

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
  const now = useMapNow(true);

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
