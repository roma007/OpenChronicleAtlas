import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MAP_ANGLE,
  MAX_PITCH,
  clampPitch,
  defaultAngleFor,
  normalizeRotation,
  parseStoredAngle,
  parseStoredAngles,
  serializeAngle,
  serializeAngles,
} from '../angle';

describe('map angle', () => {
  it('把俯仰角夹到 0–65 度', () => {
    expect(clampPitch(-10)).toBe(0);
    expect(clampPitch(MAX_PITCH + 20)).toBe(MAX_PITCH);
    expect(clampPitch(45.6)).toBe(46);
    expect(clampPitch(Number.NaN)).toBe(DEFAULT_MAP_ANGLE.pitch);
  });

  it('把旋转角规范到 0–360 度', () => {
    expect(normalizeRotation(-18)).toBe(342);
    expect(normalizeRotation(360)).toBe(0);
    expect(normalizeRotation(725.5)).toBe(5.5);
    expect(normalizeRotation(Number.POSITIVE_INFINITY)).toBe(
      DEFAULT_MAP_ANGLE.rotation,
    );
  });

  it('解析本地存储时忽略坏数据并夹紧合法值', () => {
    expect(parseStoredAngle(null)).toBeNull();
    expect(parseStoredAngle('not json')).toBeNull();
    expect(parseStoredAngle('{"pitch":"45","rotation":0}')).toBeNull();
    expect(parseStoredAngle('{"pitch":120,"rotation":-18}')).toEqual({
      pitch: MAX_PITCH,
      rotation: 342,
    });
  });

  it('序列化后能往返解析', () => {
    const angle = { pitch: 33, rotation: 270 };
    expect(parseStoredAngle(serializeAngle(angle))).toEqual(angle);
  });

  it('分别保存标准与影像底图的角度', () => {
    const angles = {
      standard: { pitch: 20, rotation: 30 },
      satellite: { pitch: 50, rotation: 342 },
    };
    expect(parseStoredAngles(serializeAngles(angles))).toEqual(angles);
    expect(defaultAngleFor('standard')).toEqual({ pitch: 0, rotation: 0 });
    expect(defaultAngleFor('satellite')).toEqual(DEFAULT_MAP_ANGLE);
  });

  it('把 Phase 1 的单角度迁移到影像模式', () => {
    expect(parseStoredAngles(JSON.stringify({ pitch: 45, rotation: 342 }))).toEqual({
      standard: { pitch: 0, rotation: 0 },
      satellite: { pitch: 45, rotation: 342 },
    });
  });
});
