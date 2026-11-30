/**
 * 地图视角角度的实现已下沉到 `@atlas/shared`，Web 与移动端共用同一套夹取与持久化规则。
 */
export {
  DEFAULT_MAP_ANGLE,
  DEFAULT_STANDARD_ANGLE,
  MAX_PITCH,
  MIN_PITCH,
  clampPitch,
  defaultAngleFor,
  normalizeRotation,
  parseStoredAngle,
  parseStoredAngles,
  serializeAngle,
  serializeAngles,
} from '@atlas/shared';
export type { AngleMode, MapAngle, MapAngles } from '@atlas/shared';
