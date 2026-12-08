import { describe, expect, it } from 'vitest';
import {
  FREE_MEMBERSHIP,
  MEMBERSHIP_FEATURES,
  MEMBERSHIP_PLANS,
  hasMembershipFeature,
  isMembershipActive,
  membershipFeatures,
  type MembershipSnapshot,
} from '../membership';

const now = Date.parse('2026-12-08T00:00:00.000Z');

function member(overrides: Partial<MembershipSnapshot> = {}): MembershipSnapshot {
  return {
    status: 'active',
    plan: 'yearly',
    startsAt: '2026-12-01T00:00:00.000Z',
    expiresAt: '2027-12-01T00:00:00.000Z',
    autoRenew: false,
    features: ['voice'],
    ...overrides,
  };
}

describe('membership', () => {
  it('有效会员包含当前收费功能', () => {
    const membership = member();
    expect(isMembershipActive(membership, now)).toBe(true);
    expect(membershipFeatures(membership, now)).toEqual(MEMBERSHIP_FEATURES);
    expect(hasMembershipFeature(membership, 'voice', now)).toBe(true);
  });

  it('宽限期仍然有效', () => {
    const membership = member({ status: 'grace' });
    expect(isMembershipActive(membership, now)).toBe(true);
  });

  it('到期、无到期日或非 active 状态都不算有效', () => {
    expect(isMembershipActive(member({ expiresAt: '2026-12-07T00:00:00.000Z' }), now)).toBe(false);
    expect(isMembershipActive(member({ expiresAt: undefined }), now)).toBe(false);
    expect(isMembershipActive(member({ status: 'expired' }), now)).toBe(false);
    expect(isMembershipActive(FREE_MEMBERSHIP, now)).toBe(false);
    expect(isMembershipActive(null, now)).toBe(false);
  });

  it('未激活时不返回任何功能', () => {
    expect(membershipFeatures(FREE_MEMBERSHIP, now)).toEqual([]);
    expect(hasMembershipFeature(FREE_MEMBERSHIP, 'voice', now)).toBe(false);
  });

  it('计划只决定展示周期，功能集合一致', () => {
    expect(MEMBERSHIP_PLANS.monthly.durationDays).toBe(30);
    expect(MEMBERSHIP_PLANS.yearly.durationDays).toBe(365);
    expect(MEMBERSHIP_PLANS.monthly.features).toEqual(MEMBERSHIP_PLANS.yearly.features);
  });
});
