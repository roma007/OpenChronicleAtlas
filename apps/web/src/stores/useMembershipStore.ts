import type { MembershipSnapshot } from '@atlas/shared';
import { FREE_MEMBERSHIP } from '@atlas/shared';
import { create } from 'zustand';
import {
  ApiError,
  appleWebLogin,
  generateLinkCode,
  linkLogin,
  clearMembershipToken,
  devLogin,
  fetchMe,
  fetchPlaybackUrl,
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
  refresh: () => Promise<void>;
  loginApple: (code: string) => Promise<void>;
  loginWithLinkCode: (code: string) => Promise<{ code: string; expiresAt: string }>;
  createLinkCode: () => Promise<{ code: string; expiresAt: string }>;
  loginDev: (phone: string) => Promise<void>;
  logout: () => Promise<void>;
  playbackUrl: (
    atlasId: string,
    segmentId: string,
  ) => Promise<{ url: string; expiresAt: number }>;
}

export const useMembershipStore = create<MembershipState>((set, get) => ({
  user: null,
  membership: FREE_MEMBERSHIP,
  token: typeof window === 'undefined' ? null : readMembershipToken(),
  loading: false,
  initialized: false,
  error: null,

  refresh: async () => {
    const token = get().token;
    if (!token) {
      set({ user: null, membership: FREE_MEMBERSHIP, loading: false, initialized: true });
      return;
    }
    set({ loading: true, error: null });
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
        clearMembershipToken();
        set({
          user: null,
          membership: FREE_MEMBERSHIP,
          token: null,
          loading: false,
          initialized: true,
          error: null,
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

  loginApple: async (code: string) => {
    const result = await appleWebLogin(code);
    writeMembershipToken(result.token);
    set({
      token: result.token,
      user: result.user,
      membership: result.membership,
      initialized: true,
      error: null,
    });
  },

  loginWithLinkCode: async (code: string) => {
    const result = await linkLogin(code);
    writeMembershipToken(result.token);
    set({
      token: result.token,
      user: result.user,
      membership: result.membership,
      initialized: true,
      error: null,
    });
    return { code: '', expiresAt: result.expiresAt };
  },

  createLinkCode: async () => {
    const token = get().token;
    if (!token) throw new Error('请先登录');
    return generateLinkCode(token);
  },

  loginDev: async (phone: string) => {
    const result = await devLogin(phone);
    writeMembershipToken(result.token);
    set({
      token: result.token,
      user: result.user,
      membership: result.membership,
      initialized: true,
      error: null,
    });
  },

  logout: async () => {
    const token = get().token;
    if (token) {
      try {
        await logoutSession(token);
      } catch {
        // 本地清理优先；服务端会话过期不影响退出。
      }
    }
    clearMembershipToken();
    set({ token: null, user: null, membership: FREE_MEMBERSHIP, error: null });
  },

  playbackUrl: async (atlasId: string, segmentId: string) => {
    const result = await fetchPlaybackUrl(atlasId, segmentId, get().token);
    // 媒体链接带时效（服务端 MEDIA_TOKEN_TTL_SECONDS），调用方要记住过期时间，
    // 暂停久了再点播放时换一条新链接，否则会静默失败。
    return { url: result.url, expiresAt: Date.now() + result.expiresIn * 1000 };
  },
}));
