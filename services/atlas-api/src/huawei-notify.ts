import { config } from './config.js';
import { revokeHuaweiOrder } from './db.js';

/**
 * 华为应用内支付「订单/订阅关键事件通知」。
 *
 * 华为把订单状态变化（支付成功、退款、撤销）推送到我们配置的 URL。
 * 我们用它做**退款/撤销的会员回收**——正常购买仍以客户端上报 + 服务端验单为准。
 *
 * 签名：华为使用 SHA256WithRSA/PSS 对参数串签名，但官方未公开稳定的拼接顺序且
 * 我们目前没有真实回调样本。因此采用两层保护：
 *   1. URL 上带一次性共享密钥（HUAWEI_NOTIFY_SECRET），挡住伪造请求；
 *   2. **只允许降级**：这个接口只能把会员标成 revoked，永远不会发放会员。
 *      （即使被伪造，最坏是错误地收回某个订单的会员，不会白送权益）
 * 若能拿到真实 `sign`，再按官方顺序补验签。
 */

interface HuaweiNotifyBody {
  orderId?: string;
  productId?: string;
  purchaseToken?: string;
  purchaseState?: number | string;
  consumptionState?: number | string;
  purchaseTime?: number;
  developerPayload?: string;
  responseCode?: string;
  sign?: string;
  signType?: string;
  [key: string]: unknown;
}

export interface HuaweiNotifyResult {
  handled: boolean;
  reason?: string;
}

/** purchaseState: 0 表示购买成功；其它值（常见为 1）视为已取消/退款。 */
function isRefundState(body: HuaweiNotifyBody): boolean {
  const raw = body.purchaseState;
  if (raw === undefined || raw === null) return false;
  const state = Number(raw);
  return Number.isFinite(state) && state !== 0;
}

export function handleHuaweiNotification(body: HuaweiNotifyBody): HuaweiNotifyResult {
  const orderId = typeof body.orderId === 'string' ? body.orderId : null;
  if (!orderId) return { handled: false, reason: '缺少 orderId' };

  if (!isRefundState(body)) {
    return { handled: false, reason: '非退款/撤销事件，忽略' };
  }

  const result = revokeHuaweiOrder(orderId);
  return { handled: result.revoked, reason: result.revoked ? '已收回会员' : '订单未记录' };
}

/** 校验回调用共享密钥。 */
export function huaweiNotifyAuthorized(token: string | null): boolean {
  if (!config.huaweiNotifySecret) return false;
  return token === config.huaweiNotifySecret;
}
