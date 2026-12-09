import { createSign } from 'node:crypto';
import fs from 'node:fs';
import { config } from './config.js';

/**
 * 网页版 Sign in with Apple（Apple JS popup 流程）。
 *
 * 客户端拿到 `code` 后交给服务端，服务端用 .p8 私钥签一个 client_secret，
 * 向 Apple 换取 `id_token`，再用与 iOS 相同的 JWKS 验签逻辑校验（aud = Service ID）。
 *
 * 关键点：Service ID 的 Primary App ID 必须绑到 `com.openchronicle.atlas`，
 * 这样 Apple 返回的 `sub` 与 iOS 端一致，网页登录会落到同一个账号与会员。
 */

const TOKEN_URL = 'https://appleid.apple.com/auth/token';
const CLIENT_SECRET_TTL_SECONDS = 60 * 60 * 24 * 150; // Apple 上限 6 个月

interface AppleTokenResponse {
  access_token?: string;
  expires_in?: number;
  id_token?: string;
  refresh_token?: string;
  error?: string;
}

function base64url(input: Buffer | string): string {
  return (typeof input === 'string' ? Buffer.from(input) : input).toString('base64url');
}

let cachedSecret: { value: string; expiresAt: number } | null = null;

function clientSecret(): string {
  const now = Math.floor(Date.now() / 1000);
  if (cachedSecret && cachedSecret.expiresAt - 300 > now) return cachedSecret.value;

  const key = fs.readFileSync(config.appleWebKeyPath, 'utf8');
  const header = { alg: 'ES256', kid: config.appleWebKeyId, typ: 'JWT' };
  const payload = {
    iss: config.appleWebTeamId,
    iat: now,
    exp: now + CLIENT_SECRET_TTL_SECONDS,
    aud: 'https://appleid.apple.com',
    sub: config.appleWebClientId,
  };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  // dsaEncoding=ieee-p1363 输出 R||S，正是 JWT 要求的 ES256 签名格式
  const signature = createSign('SHA256')
    .update(signingInput)
    .sign({ key, dsaEncoding: 'ieee-p1363' });

  const token = `${signingInput}.${base64url(signature)}`;
  cachedSecret = { value: token, expiresAt: payload.exp };
  return token;
}

/** 用授权码换 Apple 的 id_token（未验签，调用方必须再走 verifyAppleIdentityToken）。 */
export async function exchangeAppleWebCode(code: string): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: config.appleWebClientId,
    client_secret: clientSecret(),
  });

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(10_000),
  });

  const payload = (await response.json()) as AppleTokenResponse;
  if (!response.ok || !payload.id_token) {
    throw new Error(
      `Apple 授权码换取失败（${response.status}）：${payload.error ?? '缺少 id_token'}`,
    );
  }
  return payload.id_token;
}
