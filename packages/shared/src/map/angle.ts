export interface MapAngle {
  /** 俯仰角，0 = 俯视，越大越接近地平线 */
  pitch: number;
  /** 顺时针旋转角，0 = 正北 */
  rotation: number;
}

export const DEFAULT_MAP_ANGLE: MapAngle = { pitch: 45, rotation: 342 };
export const DEFAULT_STANDARD_ANGLE: MapAngle = { pitch: 0, rotation: 0 };
export const MIN_PITCH = 0;
/** AMap 允许到 83°，但历史地图不需要贴着地平线，65° 足够表达 3D 感 */
export const MAX_PITCH = 65;

export type AngleMode = 'standard' | 'satellite';

export interface MapAngles {
  standard: MapAngle;
  satellite: MapAngle;
}

export function defaultAngleFor(mode: AngleMode): MapAngle {
  return mode === 'satellite' ? DEFAULT_MAP_ANGLE : DEFAULT_STANDARD_ANGLE;
}

export function clampPitch(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAP_ANGLE.pitch;
  return Math.min(MAX_PITCH, Math.max(MIN_PITCH, Math.round(value)));
}

export function normalizeRotation(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MAP_ANGLE.rotation;
  const normalized = ((value % 360) + 360) % 360;
  return Math.round(normalized * 10) / 10;
}

function normalizeAngleObject(value: unknown): MapAngle | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<MapAngle>;
  if (
    typeof candidate.pitch !== 'number' ||
    typeof candidate.rotation !== 'number'
  ) {
    return null;
  }
  return {
    pitch: clampPitch(candidate.pitch),
    rotation: normalizeRotation(candidate.rotation),
  };
}

/** 兼容 Phase 1 的扁平格式 `{pitch, rotation}`，按影像模式处理 */
export function parseStoredAngle(raw: string | null): MapAngle | null {
  if (!raw) return null;
  try {
    return normalizeAngleObject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function parseStoredAngles(raw: string | null): MapAngles | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as
      | { standard?: unknown; satellite?: unknown }
      | null;
    if (
      parsed &&
      typeof parsed === 'object' &&
      ('standard' in parsed || 'satellite' in parsed)
    ) {
      return {
        standard: normalizeAngleObject(parsed.standard) ?? DEFAULT_STANDARD_ANGLE,
        satellite: normalizeAngleObject(parsed.satellite) ?? DEFAULT_MAP_ANGLE,
      };
    }
  } catch {
    return null;
  }
  // Phase 1 存的是单个角度，迁移成影像模式
  const legacy = parseStoredAngle(raw);
  return legacy ? { standard: DEFAULT_STANDARD_ANGLE, satellite: legacy } : null;
}

export function serializeAngle(angle: MapAngle): string {
  return JSON.stringify({
    pitch: clampPitch(angle.pitch),
    rotation: normalizeRotation(angle.rotation),
  });
}

export function serializeAngles(angles: MapAngles): string {
  return JSON.stringify({
    standard: JSON.parse(serializeAngle(angles.standard)) as MapAngle,
    satellite: JSON.parse(serializeAngle(angles.satellite)) as MapAngle,
  });
}
