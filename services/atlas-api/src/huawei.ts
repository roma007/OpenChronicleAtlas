import { createVerify } from 'node:crypto';
import { config } from './config.js';

/**
 * 华为应用内支付（IAP Kit）服务端验单。
 *
 * 流程：
 * 1. client_credentials 换 access_token（缓存到过期前 5 分钟）
 * 2. POST /applications/purchases/tokens/verify 校验 purchaseToken
 * 3. 用 AGC「支付公钥」验证 purchaseDataSignature（SHA256withRSA）
 * 4. 解析 purchaseData，得到 productId / orderId / purchaseTime
 *
 * 我们用的是「消耗型商品 + 服务端按天累加」，不走华为的自动续期订阅，
 * 所以到期时间由服务端计算，不依赖 expirationDate。
 */

const OAUTH_URL = 'https://oauth-login.cloud.huawei.com/oauth2/v3/token';
const VERIFY_URL = 'https://orders-dre.iap.hicloud.com/applications/purchases/tokens/verify';
const TOKEN_SAFETY_MS = 5 * 60 * 1000;

export interface HuaweiPurchase {
  orderId: string;
  /** 购买令牌：v2 关键事件通知只带这个，用来关联本地订单并做退款回收 */
  purchaseToken: string;
  productId: string;
  packageName: string;
  purchaseTime: number;
  purchaseState: number;
  consumptionState: number;
  currency?: string;
  price?: number;
  developerPayload?: string;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

export function huaweiConfigured(): boolean {
  return Boolean(config.huaweiClientId && config.huaweiClientSecret && config.huaweiIapPublicKey);
}

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - TOKEN_SAFETY_MS > Date.now()) {
    return cachedToken.value;
  }
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.huaweiClientId,
    client_secret: config.huaweiClientSecret,
  });
  const response = await fetch(OAUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!response.ok || !payload.access_token) {
    throw new Error(
      `华为 access_token 获取失败（${response.status}）：${payload.error ?? '未知错误'}`,
    );
  }
  const ttl = (payload.expires_in ?? 3600) * 1000;
  cachedToken = { value: payload.access_token, expiresAt: Date.now() + ttl };
  return payload.access_token;
}

/** 用 AGC 的支付公钥校验 purchaseDataSignature（SHA256withRSA / PKCS#1 v1.5）。 */
export function verifyHuaweiSignature(purchaseData: string, signature: string): boolean {
  const publicKey = `-----BEGIN PUBLIC KEY-----\n${config.huaweiIapPublicKey}\n-----END PUBLIC KEY-----`;
  const verifier = createVerify('RSA-SHA256');
  verifier.update(purchaseData, 'utf8');
  verifier.end();
  try {
    return verifier.verify(publicKey, signature, 'base64');
  } catch {
    return false;
  }
}

export function parseHuaweiPurchase(purchaseData: string): HuaweiPurchase {
  const raw = JSON.parse(purchaseData) as Record<string, unknown>;
  const orderId =
    (raw.orderId as string | undefined) ??
    (raw.orderID as string | undefined) ??
    (raw.purchaseToken as string | undefined);
  const productId = raw.productId as string | undefined;
  if (!orderId || !productId) throw new Error('华为订单数据缺少 orderId 或 productId');
  return {
    orderId,
    purchaseToken: (raw.purchaseToken as string | undefined) ?? '',
    productId,
    packageName: (raw.packageName as string | undefined) ?? '',
    purchaseTime: Number(raw.purchaseTime ?? 0),
    purchaseState: Number(raw.purchaseState ?? -1),
    consumptionState: Number(raw.consumptionState ?? -1),
    currency: raw.currency as string | undefined,
    price: raw.price === undefined ? undefined : Number(raw.price),
    developerPayload: raw.developerPayload as string | undefined,
  };
}

export interface VerifiedHuaweiPurchase extends HuaweiPurchase {
  raw: string;
}

/** 校验 purchaseToken 并返回已验证的订单。失败时抛错。 */
export async function verifyHuaweiPurchase(purchaseToken: string): Promise<VerifiedHuaweiPurchase> {
  const token = await accessToken();
  const response = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ purchaseToken }),
    signal: AbortSignal.timeout(10_000),
  });

  const payload = (await response.json()) as {
    responseCode?: string;
    responseMessage?: string;
    purchaseData?: string;
    purchaseDataSignature?: string;
    dataSignature?: string;
  };

  if (payload.responseCode !== '0' || !payload.purchaseData) {
    throw new Error(
      `华为验单失败（${payload.responseCode ?? response.status}）：${payload.responseMessage ?? '无效订单'}`,
    );
  }

  const signature = payload.purchaseDataSignature ?? payload.dataSignature ?? '';
  if (!signature || !verifyHuaweiSignature(payload.purchaseData, signature)) {
    throw new Error('华为订单签名校验失败');
  }

  const purchase = parseHuaweiPurchase(payload.purchaseData);
  if (purchase.purchaseState !== 0) throw new Error('华为订单尚未支付成功');
  if (purchase.packageName && purchase.packageName !== config.appleBundleId) {
    // 与 iOS 共用同一个包名；包名不一致说明订单不是本应用的
    throw new Error('华为订单包名不匹配');
  }

  return { ...purchase, raw: payload.purchaseData };
}
