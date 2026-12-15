/**
 * 会员权益模型。
 *
 * 会员是「时间权益」：有效期内解锁所有当前收费功能。
 * 以后新增收费能力时，只需要把新的 feature key 加进 MEMBERSHIP_FEATURES，
 * 不需要改支付、订单或账号模型。
 */

/** 当前会员包含的收费功能。以后新增功能在这里追加。 */
export const MEMBERSHIP_FEATURES = ['voice'] as const;

export type MembershipFeature = (typeof MEMBERSHIP_FEATURES)[number];

/** 计划标识；与支付渠道解耦，Apple/华为/后台赠送都映射到这两个计划。 */
export type MembershipPlanId = 'monthly' | 'yearly';

export interface MembershipPlan {
  id: MembershipPlanId;
  /** 自然日；仅用于展示和后台赠送，商店订阅以商店返回的到期日为准。 */
  durationDays: number;
  features: readonly MembershipFeature[];
}

export const MEMBERSHIP_PLANS: Record<MembershipPlanId, MembershipPlan> = {
  monthly: { id: 'monthly', durationDays: 30, features: MEMBERSHIP_FEATURES },
  yearly: { id: 'yearly', durationDays: 365, features: MEMBERSHIP_FEATURES },
};

/** App Store Connect 商品 ID；与 services/atlas-api 的 APPLE_*_PRODUCT_ID 保持一致。 */
export const APPLE_MEMBERSHIP_PRODUCT_IDS: Record<MembershipPlanId, string> = {
  monthly: 'com.openchronicle.atlas.member.monthly',
  yearly: 'com.openchronicle.atlas.member.yearly',
};

/**
 * 会员状态：
 * - active：正常有效；
 * - grace：扣款失败/商店宽限期，权益仍保留；
 * - expired：已到期；
 * - none：从未开通。
 */
export type MembershipStatus = 'active' | 'grace' | 'expired' | 'none';

/**
 * 服务端返回给客户端的会员快照。
 *
 * `features` 由服务端根据当前会员计划和已启用功能计算，客户端只读，
 * 不要用它做最终鉴权；真正解锁媒体时服务端会再校验一次。
 */
export interface MembershipSnapshot {
  status: MembershipStatus;
  plan?: MembershipPlanId;
  startsAt?: string;
  expiresAt?: string;
  autoRenew?: boolean;
  features?: readonly string[];
}

export const FREE_MEMBERSHIP: MembershipSnapshot = {
  status: 'none',
  features: [],
};

/** 当前快照是否仍在有效期内（含宽限期）。 */
export function isMembershipActive(
  membership: MembershipSnapshot | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!membership) return false;
  if (membership.status !== 'active' && membership.status !== 'grace') return false;
  if (!membership.expiresAt) return false;
  const expiresAt = Date.parse(membership.expiresAt);
  return Number.isFinite(expiresAt) && expiresAt > now;
}

/** 会员当前可用的功能；未激活时返回空数组。 */
export function membershipFeatures(
  membership: MembershipSnapshot | null | undefined,
  now: number = Date.now(),
): readonly string[] {
  if (!membership || !isMembershipActive(membership, now)) return [];
  return membership.features?.length ? membership.features : MEMBERSHIP_FEATURES;
}

/** 是否拥有某个收费功能。 */
export function hasMembershipFeature(
  membership: MembershipSnapshot | null | undefined,
  feature: string,
  now: number = Date.now(),
): boolean {
  return membershipFeatures(membership, now).includes(feature);
}

/**
 * 签名媒体链接是否已到/接近过期（默认提前 5 秒视为过期，留出重新换链的时间）。
 * 会员讲解音频的播放地址带 expires 时间戳，暂停久了再续播前要用它判断是否需要换新链接。
 */
export function isMediaTokenExpired(
  expiresAt: number | null | undefined,
  now: number = Date.now(),
  skewMs: number = 5000,
): boolean {
  return (
    typeof expiresAt === 'number' &&
    Number.isFinite(expiresAt) &&
    now >= expiresAt - Math.max(0, skewMs)
  );
}
