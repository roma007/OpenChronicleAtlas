import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MembershipPlanId, MembershipSnapshot } from '@atlas/shared';

const API_BASE = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://atlas.openapp.asia/api'
).replace(/\/+$/, '');

const TOKEN_KEY = 'atlas.member.token';

/**
 * 会员入口默认开启：只有显式设置 `EXPO_PUBLIC_MEMBERSHIP_ENABLED=0` 才关闭。
 * 之前是 `=== '1'`，而该变量只写在 `eas.json` 里，用 Xcode 本地 Archive
 * 时读不到，打出来的包会员入口会整块消失——线上必须默认开。
 */
export const membershipEnabled = process.env.EXPO_PUBLIC_MEMBERSHIP_ENABLED !== '0';

export interface MembershipUser {
  id: string;
  phoneMasked: string | null;
  email: string | null;
  displayName: string | null;
  createdAt: string;
}

export interface MeResponse {
  user: MembershipUser;
  membership: MembershipSnapshot;
  serverNow: string;
}

export interface PlaybackResponse {
  url: string;
  expiresIn: number;
  free: boolean;
  requiredFeature: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class MembershipRequiredError extends Error {
  constructor() {
    super('该内容需要会员');
    this.name = 'MembershipRequiredError';
  }
}

export async function readMembershipToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function writeMembershipToken(token: string): Promise<void> {
  try {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

export async function clearMembershipToken(): Promise<void> {
  try {
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function readError(response: Response): Promise<ApiError> {
  let code = `HTTP_${response.status}`;
  let message = `请求失败（${response.status}）`;
  try {
    const raw = (await response.json()) as {
      error?: { code?: string; message?: string };
    };
    if (raw.error?.code) code = raw.error.code;
    if (raw.error?.message) message = raw.error.message;
  } catch {
    // ignore
  }
  return new ApiError(response.status, code, message);
}

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as T;
}

export async function fetchMe(token: string): Promise<MeResponse> {
  return request<MeResponse>('/v1/me', {}, token);
}

export async function devLogin(phone: string): Promise<MeResponse & { token: string; expiresAt: string }> {
  return request<MeResponse & { token: string; expiresAt: string }>('/v1/dev/login', {
    method: 'POST',
    body: JSON.stringify({ phone, platform: 'mobile' }),
  });
}

/** Sign in with Apple：把 Apple 的 identityToken 交给服务端验签，换本服务会话。 */
export async function appleLogin(params: {
  identityToken: string;
  nonce?: string;
  displayName?: string | null;
}): Promise<MeResponse & { token: string; expiresAt: string }> {
  return request<MeResponse & { token: string; expiresAt: string }>('/v1/auth/apple', {
    method: 'POST',
    body: JSON.stringify({
      identityToken: params.identityToken,
      nonce: params.nonce,
      displayName: params.displayName ?? undefined,
      platform: 'ios',
    }),
  });
}

export async function huaweiLogin(params: {
  accessToken: string;
  displayName?: string | null;
}): Promise<MeResponse & { token: string; expiresAt: string }> {
  return request<MeResponse & { token: string; expiresAt: string }>('/v1/auth/huawei', {
    method: 'POST',
    body: JSON.stringify({
      accessToken: params.accessToken,
      displayName: params.displayName ?? undefined,
      platform: 'android',
    }),
  });
}

/** 华为订单上报：服务端验单通过后返回最新会员状态。 */
export async function verifyHuaweiPurchase(
  purchaseToken: string,
  token: string,
): Promise<MeResponse> {
  return request<MeResponse>(
    '/v1/iap/huawei/verify',
    { method: 'POST', body: JSON.stringify({ purchaseToken }) },
    token,
  );
}

/** 生成跨设备绑定码（10 分钟一次性）。 */
export async function createLinkCode(
  token: string,
): Promise<{ code: string; expiresAt: string }> {
  return request<{ code: string; expiresAt: string }>(
    '/v1/link/code',
    { method: 'POST' },
    token,
  );
}

/** 输入绑定码：把当前账号并入生成方，返回合并后的账号。 */
export async function consumeLinkCode(code: string, token: string): Promise<MeResponse> {
  return request<MeResponse>('/v1/link/consume', { method: 'POST', body: JSON.stringify({ code }) }, token);
}

export async function fetchPlaybackUrl(
  atlasId: string,
  segmentId: string,
  token?: string | null,
): Promise<PlaybackResponse> {
  try {
    return await request<PlaybackResponse>(
      '/v1/playback',
      {
        method: 'POST',
        body: JSON.stringify({ atlasId, segmentId }),
      },
      token,
    );
  } catch (error) {
    // 未登录访问会员段：服务端先回 401，这里同样当作「需要会员」，
    // 否则匿名用户只会看到一个语焉不详的加载失败，而不是开通引导。
    if (
      error instanceof ApiError &&
      (error.code === 'MEMBERSHIP_REQUIRED' || error.status === 401)
    ) {
      throw new MembershipRequiredError();
    }
    throw error;
  }
}

export interface AppleVerifyResponse {
  membership: MembershipSnapshot;
  transaction: {
    transactionId: string;
    originalTransactionId: string;
    productId: string;
    environment: string;
    expiresAt: string;
  };
}

export async function verifyApplePurchase(
  jws: string,
  token: string,
): Promise<AppleVerifyResponse> {
  return request<AppleVerifyResponse>(
    '/v1/iap/apple/verify',
    {
      method: 'POST',
      body: JSON.stringify({ jws }),
    },
    token,
  );
}

export async function logoutSession(token: string): Promise<void> {
  await request<{ ok: boolean }>('/v1/auth/logout', { method: 'POST' }, token);
}

/** 删除账号：服务端会物理删除用户、会员记录、历史交易号与会话。 */
export async function deleteAccount(token: string): Promise<void> {
  await request<{ deleted: boolean }>('/v1/me', { method: 'DELETE' }, token);
}

export async function grantDevMembership(
  adminToken: string,
  phone: string,
  plan: MembershipPlanId = 'monthly',
): Promise<MeResponse & { token: string; expiresAt: string }> {
  const response = await fetch(`${API_BASE}/v1/dev/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Token': adminToken,
    },
    body: JSON.stringify({ phone, plan, platform: 'mobile' }),
  });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as MeResponse & { token: string; expiresAt: string };
}
