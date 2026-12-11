import type { MembershipPlanId, MembershipSnapshot } from '@atlas/shared';
import { apiFetch } from './api';

const TOKEN_KEY = 'atlas.member.token';

/**
 * 会员入口默认开启，只有显式 `VITE_MEMBERSHIP_ENABLED=0` 才关闭。
 * 网页与桌面端不做支付，但必须能登录查看会员状态、播放已购语音，
 * 所以默认值和移动端保持一致（默认可读，不默认可买）。
 */
export const membershipEnabled = import.meta.env.VITE_MEMBERSHIP_ENABLED !== '0';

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

export function readMembershipToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeMembershipToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // 隐私模式下 localStorage 可能不可写；token 仍保存在内存 store 中。
  }
}

export function clearMembershipToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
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

  const response = await apiFetch(path, { ...init, headers });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as T;
}

export async function linkLogin(
  code: string,
): Promise<MeResponse & { token: string; expiresAt: string }> {
  return request<MeResponse & { token: string; expiresAt: string }>('/v1/link/login', {
    method: 'POST',
    body: JSON.stringify({ code, platform: 'web' }),
  });
}

export async function generateLinkCode(
  token: string,
): Promise<{ code: string; expiresAt: string }> {
  return request<{ code: string; expiresAt: string }>('/v1/link/code', { method: 'POST' }, token);
}

export async function appleWebLogin(
  code: string,
): Promise<MeResponse & { token: string; expiresAt: string }> {
  return request<MeResponse & { token: string; expiresAt: string }>('/v1/auth/apple/web', {
    method: 'POST',
    body: JSON.stringify({ code, platform: 'web' }),
  });
}

export async function fetchMe(token: string): Promise<MeResponse> {
  return request<MeResponse>('/v1/me', {}, token);
}

export async function logoutSession(token: string): Promise<void> {
  await request<{ ok: boolean }>('/v1/auth/logout', { method: 'POST' }, token);
}

export async function devLogin(phone: string): Promise<MeResponse & { token: string; expiresAt: string }> {
  return request<MeResponse & { token: string; expiresAt: string }>('/v1/dev/login', {
    method: 'POST',
    body: JSON.stringify({ phone, platform: 'web' }),
  });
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

export async function grantDevMembership(
  adminToken: string,
  phone: string,
  plan: MembershipPlanId = 'monthly',
): Promise<MeResponse & { token: string; expiresAt: string }> {
  const response = await apiFetch('/v1/dev/grant', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Token': adminToken,
    },
    body: JSON.stringify({ phone, plan, platform: 'web' }),
  });
  if (!response.ok) throw await readError(response);
  return (await response.json()) as MeResponse & { token: string; expiresAt: string };
}
