import { createHash, createPublicKey, verify as verifySignature, type KeyObject } from 'node:crypto';
import { config } from './config.js';

/**
 * Sign in with Apple（原生 App 流程）身份令牌校验。
 *
 * 客户端用 `expo-apple-authentication` 拿到 `identityToken`（JWS，RS256），
 * 服务端用 Apple 公布的 JWKS 验签，再校验 iss / aud / exp。
 * 不需要 client secret，也不走授权码换取——原生流程的 identityToken 本身就是凭证。
 */

const APPLE_ISSUER = 'https://appleid.apple.com';
const APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
const KEY_CACHE_MS = 60 * 60 * 1000;
const LEEWAY_SECONDS = 120;

export interface AppleIdentity {
  /** Apple 用户唯一标识（同一 App 内稳定，跨 App 不共享） */
  sub: string;
  email: string | null;
  emailVerified: boolean;
}

interface AppleJwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

interface KeyCache {
  keys: Map<string, KeyObject>;
  fetchedAt: number;
}

let keyCache: KeyCache | null = null;

function decodeSegment<T>(segment: string): T {
  try {
    return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
  } catch {
    throw new Error('Apple 身份令牌格式错误');
  }
}

async function fetchKeys(): Promise<Map<string, KeyObject>> {
  const response = await fetch(APPLE_JWKS_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`获取 Apple 公钥失败（${response.status}）`);
  const body = (await response.json()) as { keys?: AppleJwk[] };
  const keys = new Map<string, KeyObject>();
  for (const jwk of body.keys ?? []) {
    if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e) continue;
    try {
      keys.set(
        jwk.kid,
        createPublicKey({
          key: { kty: 'RSA', n: jwk.n, e: jwk.e },
          format: 'jwk',
        }),
      );
    } catch {
      // 单个公钥解析失败不影响其它 kid
    }
  }
  if (keys.size === 0) throw new Error('Apple 公钥为空');
  return keys;
}

async function getKeys(force: boolean): Promise<Map<string, KeyObject>> {
  if (!force && keyCache && Date.now() - keyCache.fetchedAt < KEY_CACHE_MS) {
    return keyCache.keys;
  }
  const keys = await fetchKeys();
  keyCache = { keys, fetchedAt: Date.now() };
  return keys;
}

function audienceMatches(aud: unknown, expected: string): boolean {
  const list = Array.isArray(aud) ? aud : [aud];
  return list.some((item) => item === expected);
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  expectedNonce?: string | null,
  /** 受众：iOS 为 bundle id，网页版为 Service ID */
  expectedAudience: string = config.appleBundleId,
): Promise<AppleIdentity> {
  const parts = identityToken.split('.');
  if (parts.length !== 3) throw new Error('Apple 身份令牌格式错误');
  const headerB64 = parts[0] as string;
  const payloadB64 = parts[1] as string;
  const signatureB64 = parts[2] as string;

  const header = decodeSegment<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Apple 身份令牌算法不受支持');

  let keys = await getKeys(false);
  let key = keys.get(header.kid);
  if (!key) {
    // Apple 轮换密钥时 refresha 一次
    keys = await getKeys(true);
    key = keys.get(header.kid);
  }
  if (!key) throw new Error('Apple 公钥未找到');

  const signed = Buffer.from(`${headerB64}.${payloadB64}`);
  const signature = Buffer.from(signatureB64, 'base64url');
  if (!verifySignature('RSA-SHA256', signed, key, signature)) {
    throw new Error('Apple 身份令牌签名无效');
  }

  const payload = decodeSegment<{
    iss?: string;
    aud?: string | string[];
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean | string;
    nonce?: string;
  }>(payloadB64);

  if (payload.iss !== APPLE_ISSUER) throw new Error('Apple 身份令牌签发方不匹配');
  if (!audienceMatches(payload.aud, expectedAudience)) {
    throw new Error('Apple 身份令牌受众不匹配');
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number') throw new Error('Apple 身份令牌缺少有效期');
  if (payload.exp + LEEWAY_SECONDS < nowSeconds) throw new Error('Apple 身份令牌已过期');
  if (typeof payload.iat === 'number' && payload.iat - LEEWAY_SECONDS > nowSeconds) {
    throw new Error('Apple 身份令牌签发时间异常');
  }
  if (!payload.sub) throw new Error('Apple 身份令牌缺少用户标识');

  if (expectedNonce) {
    // Apple 在不同流程里给出的 nonce 形式不一致：原生 ASAuthorization 的 identityToken
    // 既可能带 SHA-256（hex）、也可能带 base64url，个别 iOS 版本直接回原始串。
    // 三种都接受——nonce 只用于绑定本次请求，exp 才负责时效。
    const digest = createHash('sha256').update(expectedNonce).digest();
    const accepted = new Set([digest.toString('hex'), digest.toString('base64url'), expectedNonce]);
    const claim = payload.nonce;
    if (!claim || !accepted.has(claim)) {
      console.warn('[apple-auth] nonce mismatch', {
        hasClaim: Boolean(claim),
        claimLength: claim?.length ?? 0,
        claimPrefix: claim ? claim.slice(0, 6) : null,
      });
      throw new Error('Apple 登录 nonce 校验失败');
    }
  }

  return {
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    emailVerified:
      payload.email_verified === true || payload.email_verified === 'true',
  };
}
