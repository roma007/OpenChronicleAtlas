import { describe, expect, it } from 'vitest';
import { isMediaTokenExpired } from '../membership';

describe('isMediaTokenExpired', () => {
  const expiresAt = 1_800_000_000_000;

  it('未到过期时间（含提前量之外）返回 false', () => {
    expect(isMediaTokenExpired(expiresAt, expiresAt - 60_000)).toBe(false);
    expect(isMediaTokenExpired(expiresAt, expiresAt - 5_001)).toBe(false);
  });

  it('进入提前量窗口即视为过期', () => {
    expect(isMediaTokenExpired(expiresAt, expiresAt - 5_000)).toBe(true);
    expect(isMediaTokenExpired(expiresAt, expiresAt - 1_000)).toBe(true);
  });

  it('已过期返回 true', () => {
    expect(isMediaTokenExpired(expiresAt, expiresAt + 30_000)).toBe(true);
  });

  it('空值与非法值不判过期（退回旧行为）', () => {
    expect(isMediaTokenExpired(null, expiresAt)).toBe(false);
    expect(isMediaTokenExpired(undefined, expiresAt)).toBe(false);
    expect(isMediaTokenExpired(Number.NaN, expiresAt)).toBe(false);
  });

  it('可自定义提前量', () => {
    expect(isMediaTokenExpired(expiresAt, expiresAt - 10_000, 0)).toBe(false);
    expect(isMediaTokenExpired(expiresAt, expiresAt, 0)).toBe(true);
  });
});
