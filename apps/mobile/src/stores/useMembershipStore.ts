import type { MembershipSnapshot } from '@atlas/shared';
import { FREE_MEMBERSHIP } from '@atlas/shared';
import { create } from 'zustand';
import {
  ApiError,
  appleLogin,
  clearMembershipToken,
  consumeLinkCode,
  createLinkCode,
  deleteAccount as deleteAccountApi,
  devLogin,
  fetchMe,
  fetchPlaybackUrl,
  huaweiLogin,
  logoutSession,
  readMembershipToken,
  writeMembershipToken,
  type MembershipUser,
} from '../data/membership';

interface MembershipState {
  user: MembershipUser | null;
  membership: MembershipSnapshot;
  token: string | null;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  refresh: () => Promise<void>;
  loginDev: (phone: string) => Promise<void>;
  loginApple: (params: {
    identityToken: string;
    nonce?: string;
    displayName?: string | null;
  }) => Promise<void>;
  loginHuawei: (params: { accessToken: string; displayName?: string | null }) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  generateLinkCode: () => Promise<{ code: string; expiresAt: string }>;
  linkAccount: (code: string) => Promise<void>;
  playbackUrl: (
    atlasId: string,
    segmentId: string,
  ) => Promise<{ url: string; expiresAt: number }>;
}

export const useMembershipStore = create<MembershipState>((set, get) => ({
  user: null,
  membership: FREE_MEMBERSHIP,
  token: null,
  loading: false,
  initialized: false,
  error: null,

  initialize: async () => {
    if (get().initialized || get().loading) return;
    const token = await readMembershipToken();
    if (!token) {
      set({ initialized: true, membership: FREE_MEMBERSHIP });
      return;
    }
    set({ token, loading: true, error: null });
    try {
      const me = await fetchMe(token);
      set({
        user: me.user,
        membership: me.membership,
        loading: false,
        initialized: true,
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearMembershipToken();
        set({
          token: null,
          user: null,
          membership: FREE_MEMBERSHIP,
          loading: false,
          initialized: true,
        });
        return;
      }
      set({
        loading: false,
        initialized: true,
        error: error instanceof Error ? error.message : '会员状态加载失败',
      });
    }
  },

  refresh: async () => {
    const token = get().token;
    if (!token) {
      set({ user: null, membership: FREE_MEMBERSHIP, initialized: true });
      return;
    }
    set({ loading: true, error: null });
    try {
      const me = await fetchMe(token);
      set({ user: me.user, membership: me.membership, loading: false, initialized: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearMembershipToken();
        set({
          token: null,
          user: null,
          membership: FREE_MEMBERSHIP,
          loading: false,
          initialized: true,
        });
        return;
      }
      set({
        loading: false,
        initialized: true,
        error: error instanceof Error ? error.message : '会员状态加载失败',
      });
    }
  },

  loginDev: async (phone: string) => {
    const result = await devLogin(phone);
    await writeMembershipToken(result.token);
    set({
      token: result.token,
      user: result.user,
      membership: result.membership,
      initialized: true,
      error: null,
    });
  },

  loginApple: async (params) => {
    const result = await appleLogin(params);
    await writeMembershipToken(result.token);
    set({
      token: result.token,
      user: result.user,
      membership: result.membership,
      initialized: true,
      error: null,
    });
  },

  generateLinkCode: async () => {
    const token = get().token;
    if (!token) throw new Error('请先登录');
    return createLinkCode(token);
  },

  linkAccount: async (code: string) => {
    const token = get().token;
    if (!token) throw new Error('请先登录');
    const me = await consumeLinkCode(code, token);
    set({ user: me.user, membership: me.membership, error: null });
  },

  loginHuawei: async (params) => {
    const result = await huaweiLogin(params);
    await writeMembershipToken(result.token);
    set({
      token: result.token,
      user: result.user,
      membership: result.membership,
      initialized: true,
      error: null,
    });
  },

  deleteAccount: async () => {
    const token = get().token;
    if (token) {
      await deleteAccountApi(token);
    }
    await clearMembershipToken();
    set({ token: null, user: null, membership: FREE_MEMBERSHIP, error: null });
  },

  logout: async () => {
    const token = get().token;
    if (token) {
      try {
        await logoutSession(token);
      } catch {
        // 本地清理优先
      }
    }
    await clearMembershipToken();
    set({ token: null, user: null, membership: FREE_MEMBERSHIP, error: null });
  },

  playbackUrl: async (atlasId: string, segmentId: string) => {
    const result = await fetchPlaybackUrl(atlasId, segmentId, get().token);
    // 媒体链接带时效（服务端 MEDIA_TOKEN_TTL_SECONDS）：调用方记住过期时间，
    // 暂停久了再点播放时换一条新链接，否则原生播放器会静默播不动。
    return { url: result.url, expiresAt: Date.now() + result.expiresIn * 1000 };
  },
}));
