import { config } from './config.js';

/**
 * 华为帐号（Account Kit）服务端校验。
 *
 * 客户端用 HMS Account Kit 登录后拿到 accessToken，这里调华为的
 * getTokenInfo 接口换取 open_id —— 由华为确认 token 有效，我们不解析 JWT，
 * 避免依赖 idToken 的签发方/受众细节。
 */

const TOKEN_INFO_URL =
  'https://oauth-api.cloud.huawei.com/rest.php?nsp_fmt=JSON&nsp_svc=huawei.oauth2.user.getTokenInfo';

export interface HuaweiIdentity {
  openId: string;
  unionId: string | null;
  displayName: string | null;
  email: string | null;
}

interface TokenInfoResponse {
  open_id?: string;
  union_id?: string;
  display_name?: string;
  email?: string;
  error?: string;
  error_description?: string;
}

export async function verifyHuaweiAccessToken(accessToken: string): Promise<HuaweiIdentity> {
  const url = `${TOKEN_INFO_URL}&access_token=${encodeURIComponent(accessToken)}`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  const payload = (await response.json()) as TokenInfoResponse;

  if (!response.ok || payload.error || !payload.open_id) {
    throw new Error(
      `华为帐号校验失败：${payload.error_description ?? payload.error ?? `HTTP ${response.status}`}`,
    );
  }

  return {
    openId: payload.open_id,
    unionId: payload.union_id ?? null,
    displayName: payload.display_name ?? null,
    email: payload.email ?? null,
  };
}

/** 华为侧是否已配置（client_id / secret 就绪）。 */
export function huaweiAccountConfigured(): boolean {
  return Boolean(config.huaweiClientId && config.huaweiClientSecret);
}
