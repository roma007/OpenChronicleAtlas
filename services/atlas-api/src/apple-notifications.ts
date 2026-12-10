import {
  NotificationTypeV2,
  type JWSRenewalInfoDecodedPayload,
  type ResponseBodyV2DecodedPayload,
} from '@apple/app-store-server-library';
import { getVerifiers, isoFromAppleMs, applePlanForProduct, verifyAppleTransaction } from './apple.js';
import {
  applyStoreMembership,
  findUserIdByOriginalTransaction,
  hasAppleNotification,
  recordAppleNotification,
  updateStoreMembershipStatus,
} from './db.js';

/**
 * App Store Server Notifications V2。
 *
 * 续费、退款、取消、宽限期这些事件由 Apple 主动推送，
 * 不再依赖用户打开 App 才补会员状态。
 */

/** 验证通知的 JWS（先 Sandbox 再 Production）。 */
export async function verifyAppleNotification(
  signedPayload: string,
): Promise<ResponseBodyV2DecodedPayload> {
  const errors: string[] = [];
  for (const verifier of getVerifiers()) {
    try {
      return await verifier.verifyAndDecodeNotification(signedPayload);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  throw new Error(`Apple 通知验签失败：${errors.join(' | ')}`);
}

async function verifyRenewalInfo(
  signedRenewalInfo: string | undefined,
): Promise<JWSRenewalInfoDecodedPayload | null> {
  if (!signedRenewalInfo) return null;
  const errors: string[] = [];
  for (const verifier of getVerifiers()) {
    try {
      return await verifier.verifyAndDecodeRenewalInfo(signedRenewalInfo);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  console.warn('[apple-notifications] renewalInfo 验签失败', errors.join(' | '));
  return null;
}

export interface NotificationResult {
  handled: boolean;
  reason?: string;
}

/** 处理一条通知：续费/退款/取消等。 */
export async function handleAppleNotification(
  notification: ResponseBodyV2DecodedPayload,
): Promise<NotificationResult> {
  const uuid = notification.notificationUUID;
  const type = notification.notificationType;
  const subtype = notification.subtype ?? null;
  if (!uuid || !type) return { handled: false, reason: '缺少 notificationUUID/type' };

  if (hasAppleNotification(uuid)) return { handled: false, reason: '重复通知' };

  const data = notification.data;
  const signedTransaction = data?.signedTransactionInfo;
  if (!signedTransaction) {
    // TEST 通知或没有交易信息的类型，只记录不处理
    recordAppleNotification({ uuid, type, subtype, originalTransactionId: null });
    return { handled: false, reason: '无 signedTransactionInfo' };
  }

  const transaction = await verifyAppleTransaction(signedTransaction);
  const plan = applePlanForProduct(transaction.productId);
  const originalTransactionId = transaction.originalTransactionId ?? transaction.transactionId ?? null;

  if (!plan || !originalTransactionId) {
    recordAppleNotification({ uuid, type, subtype, originalTransactionId });
    return { handled: false, reason: '未知商品或缺少交易号' };
  }

  // 优先用交易记录反查（权威映射），兜底用 appAccountToken（就是我们的 user.id）
  const userId =
    findUserIdByOriginalTransaction(originalTransactionId) ??
    transaction.appAccountToken ??
    null;

  if (!userId) {
    recordAppleNotification({ uuid, type, subtype, originalTransactionId });
    return { handled: false, reason: '找不到对应用户' };
  }

  const renewal = await verifyRenewalInfo(data?.signedRenewalInfo);
  const autoRenew = renewal ? renewal.autoRenewStatus === 1 : false;
  const expiresAt = isoFromAppleMs(transaction.expiresDate);

  switch (type) {
    case NotificationTypeV2.SUBSCRIBED:
    case NotificationTypeV2.DID_RENEW:
    case NotificationTypeV2.OFFER_REDEEMED:
    case NotificationTypeV2.RENEWAL_EXTENDED: {
      if (expiresAt) {
        applyStoreMembership(userId, plan, 'apple', originalTransactionId, expiresAt, autoRenew);
      }
      break;
    }
    case NotificationTypeV2.DID_CHANGE_RENEWAL_STATUS: {
      if (expiresAt) {
        applyStoreMembership(userId, plan, 'apple', originalTransactionId, expiresAt, autoRenew);
      }
      break;
    }
    case NotificationTypeV2.EXPIRED:
    case NotificationTypeV2.GRACE_PERIOD_EXPIRED: {
      updateStoreMembershipStatus(userId, 'apple', originalTransactionId, 'expired');
      break;
    }
    case NotificationTypeV2.REFUND:
    case NotificationTypeV2.REVOKE: {
      updateStoreMembershipStatus(userId, 'apple', originalTransactionId, 'revoked');
      break;
    }
    default:
      break;
  }

  recordAppleNotification({ uuid, type, subtype, originalTransactionId });
  return { handled: true };
}
