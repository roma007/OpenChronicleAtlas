import { APPLE_MEMBERSHIP_PRODUCT_IDS, type MembershipPlanId } from '@atlas/shared';
import {
  endConnection,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  requestPurchase,
  restorePurchases,
  type ProductSubscription,
  type Purchase,
} from 'expo-iap';
import { Platform } from 'react-native';
import { verifyApplePurchase, type AppleVerifyResponse } from './membership';

export const appleIapAvailable = Platform.OS === 'ios';

let connection: Promise<boolean> | null = null;

export function connectIap(): Promise<boolean> {
  connection ??= initConnection().catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

export async function disconnectIap(): Promise<void> {
  if (!connection) return;
  connection = null;
  await endConnection().catch(() => false);
}

export function planForProductId(productId: string | undefined): MembershipPlanId | null {
  if (!productId) return null;
  if (productId === APPLE_MEMBERSHIP_PRODUCT_IDS.monthly) return 'monthly';
  if (productId === APPLE_MEMBERSHIP_PRODUCT_IDS.yearly) return 'yearly';
  return null;
}

export async function fetchMembershipProducts(): Promise<ProductSubscription[]> {
  if (!appleIapAvailable) return [];
  await connectIap();
  const products = await fetchProducts({
    skus: [
      APPLE_MEMBERSHIP_PRODUCT_IDS.monthly,
      APPLE_MEMBERSHIP_PRODUCT_IDS.yearly,
    ],
    type: 'subs',
  });
  return (products ?? []) as ProductSubscription[];
}

export async function purchaseMembership(
  plan: MembershipPlanId,
  appAccountToken: string,
): Promise<void> {
  if (!appleIapAvailable) throw new Error('当前设备不支持 Apple 内购');
  await connectIap();
  await requestPurchase({
    request: {
      apple: {
        sku: APPLE_MEMBERSHIP_PRODUCT_IDS[plan],
        appAccountToken,
      },
    },
    type: 'subs',
  });
}

/** 校验 StoreKit JWS、写会员、再 finish；校验失败时不要 finish。 */
export async function verifyAndFinishPurchase(
  purchase: Purchase,
  sessionToken: string,
): Promise<AppleVerifyResponse> {
  const jws = purchase.purchaseToken;
  if (!jws) throw new Error('购买结果缺少 JWS');
  const result = await verifyApplePurchase(jws, sessionToken);
  await finishTransaction({ purchase, isConsumable: false });
  return result;
}

export async function restoreApplePurchases(): Promise<Purchase[]> {
  if (!appleIapAvailable) return [];
  await connectIap();
  await restorePurchases();
  const purchases = await getAvailablePurchases();
  return (purchases ?? []).filter(
    (purchase) =>
      purchase.store === 'apple' ||
      purchase.productId === APPLE_MEMBERSHIP_PRODUCT_IDS.monthly ||
      purchase.productId === APPLE_MEMBERSHIP_PRODUCT_IDS.yearly,
  );
}
