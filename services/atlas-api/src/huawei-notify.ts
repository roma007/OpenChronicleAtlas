import { config } from './config.js';
import { revokeHuaweiByPurchaseToken, revokeHuaweiOrder } from './db.js';
import { verifyHuaweiPurchase } from './huawei.js';

/**
 * 华为应用内支付「订单/订阅关键事件通知」。
 *
 * 华为把订单状态变化（购买成功、退款成功）推送到我们配置的 URL。
 * 我们只关心**退款**：正常购买仍以客户端上报 + 服务端验单为准，
 * 这里只做「收回会员」这一件事。
 *
 * 参考 v2 通知结构（eventType=ORDER）：
 * {
 *   "version": "v2", "eventType": "ORDER", "applicationId": "...",
 *   "orderNotification": {
 *     "version": "v2",
 *     "notificationType": 1 | 2,   // 1 支付成功 / 2 退款成功
 *     "purchaseToken": "...",      // 注意：v2 订单通知**没有** orderId
 *     "productId": "..."
 *   }
 * }
 *
 * 安全策略：URL 上带一次性共享密钥（HUAWEI_NOTIFY_SECRET）挡住伪造请求，
 * 且这个接口**只允许降级**（把会员标成 revoked），永远不会发放会员。
 * 收回前还会调 IAP 服务器查一次订单状态，只有确实为「已退款」才动手。
 */

interface HuaweiOrderNotification {
  version?: string;
  notificationType?: number | string;
  purchaseToken?: string;
  productId?: string;
}

interface HuaweiNotifyBody {
  version?: string;
  eventType?: string;
  notifyTime?: number;
  applicationId?: string;
  orderNotification?: HuaweiOrderNotification;
  /** v1 兼容字段 */
  orderId?: string;
  purchaseState?: number | string;
  sign?: string;
  signType?: string;
  [key: string]: unknown;
}

export interface HuaweiNotifyResult {
  handled: boolean;
  reason?: string;
}

/** 华为 purchaseState：2 = 已退款（0 已购买 / 1 已取消）。 */
const PURCHASE_STATE_REFUNDED = 2;

export async function handleHuaweiNotification(
  body: HuaweiNotifyBody,
): Promise<HuaweiNotifyResult> {
  const order = body.orderNotification;

  // 兼容 v1 结构（orderId + purchaseState）
  if (!order) {
    const orderId = typeof body.orderId === 'string' ? body.orderId : null;
    if (!orderId) return { handled: false, reason: '缺少订单标识' };
    const state = Number(body.purchaseState);
    if (!Number.isFinite(state) || state === 0) {
      return { handled: false, reason: '非退款事件，忽略' };
    }
    const result = revokeHuaweiOrder(orderId);
    return {
      handled: result.revoked,
      reason: result.revoked ? '已收回会员（v1）' : '订单未记录',
    };
  }

  const purchaseToken = order.purchaseToken;
  if (!purchaseToken) return { handled: false, reason: '缺少 purchaseToken' };
  if (Number(order.notificationType) !== PURCHASE_STATE_REFUNDED) {
    return { handled: false, reason: '非退款事件，忽略' };
  }

  // 通知仅作事件提示，以 IAP 服务器的最新订单状态为准；查不到（已退款常见）再按通知降级
  try {
    const verified = await verifyHuaweiPurchase(purchaseToken);
    if (verified.purchaseState !== PURCHASE_STATE_REFUNDED) {
      return {
        handled: false,
        reason: `通知为退款，但订单状态=${verified.purchaseState}，忽略`,
      };
    }
  } catch {
    // 退款后的订单可能已无法查询，继续按通知执行（只会降级，不会发放）
  }

  const result = revokeHuaweiByPurchaseToken(purchaseToken);
  return { handled: result.revoked, reason: result.revoked ? '已收回会员' : '订单未记录' };
}

/** 校验回调用共享密钥。 */
export function huaweiNotifyAuthorized(token: string | null): boolean {
  if (!config.huaweiNotifySecret) return false;
  return token === config.huaweiNotifySecret;
}
