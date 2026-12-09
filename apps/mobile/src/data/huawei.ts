import { Platform } from 'react-native';

/**
 * 华为侧登录与内购的薄封装。
 * - 登录：HMS Account Kit → accessToken → 交给服务端校验（服务端调华为 getTokenInfo）
 * - 内购：HMS IAP（消耗型商品）→ purchaseToken → 服务端验单 → consume 完成订单
 */

export const HUAWEI_MEMBERSHIP_PRODUCT_IDS = {
  monthly: 'com.openchronicle.atlas.member.monthly',
  yearly: 'com.openchronicle.atlas.member.yearly',
} as const;

/** 0: 消耗型商品（我们在 AGC 建的就是消耗型，服务端按天累加） */
const PRICE_TYPE_CONSUMABLE = 0;

export function huaweiAvailable(): boolean {
  return Platform.OS === 'android';
}

export interface HuaweiSignInResult {
  accessToken: string;
  displayName: string | null;
}

export async function signInWithHuawei(): Promise<HuaweiSignInResult> {
  const account = await import('@hmscore/react-native-hms-account');
  const result = await account.HMSAccountAuthService.signIn({
    accountAuthParams: account.HMSAuthParamConstants.DEFAULT_AUTH_REQUEST_PARAM,
    authRequestOption: [
      account.HMSAuthRequestOptionConstants.ACCESS_TOKEN,
      account.HMSAuthRequestOptionConstants.ID_TOKEN,
    ],
    authScopeList: [account.HMSAuthScopeListConstants.EMAIL],
  });
  const accessToken = typeof result.accessToken === 'string' ? result.accessToken : '';
  if (!accessToken) throw new Error('华为帐号未返回 accessToken');
  return {
    accessToken,
    displayName: typeof result.displayName === 'string' ? result.displayName : null,
  };
}

async function iapModule() {
  const mod = await import('@hmscore/react-native-hms-iap');
  return mod.default;
}

export interface HuaweiProductPrice {
  productId: string;
  price: string;
}

/** 拉取两个会员商品的价格文案（如 "¥9.90"）。 */
export async function fetchHuaweiPrices(): Promise<HuaweiProductPrice[]> {
  const iap = await iapModule();
  const result = await iap.obtainProductInfo({
    priceType: PRICE_TYPE_CONSUMABLE,
    skuIds: `${HUAWEI_MEMBERSHIP_PRODUCT_IDS.monthly},${HUAWEI_MEMBERSHIP_PRODUCT_IDS.yearly}`,
  });
  if (result.returnCode !== 0 || !result.productInfoList) {
    throw new Error(result.errMsg || '华为商品信息获取失败');
  }
  return result.productInfoList.map((item) => ({
    productId: item.productId,
    price: item.price,
  }));
}

/**
 * 发起购买并返回 purchaseToken。
 * 购买成功后先不消耗，等**服务端验单通过**再 consume，避免钱付了但会员没到账。
 */
export async function purchaseHuaweiProduct(
  productId: string,
  developerPayload: string,
): Promise<{ purchaseToken: string; productId: string }> {
  const iap = await iapModule();
  const result = await iap.createPurchaseIntent({
    priceType: PRICE_TYPE_CONSUMABLE,
    productId,
    developerPayload,
    reservedInfor: '',
    signatureAlgorithm: '',
  });
  if (result.returnCode !== 0 || !result.inAppPurchaseData) {
    if (result.returnCode === 1) throw new Error('已取消购买');
    throw new Error(result.errMsg || '华为支付未完成');
  }
  const data = result.inAppPurchaseData;
  if (!data.purchaseToken) throw new Error('华为订单缺少 purchaseToken');
  return {
    purchaseToken: data.purchaseToken,
    productId: data.productId ?? productId,
  };
}

/** 服务端验单成功后完成订单（消耗型商品必须 consume，否则无法再次购买）。 */
export async function consumeHuaweiPurchase(purchaseToken: string): Promise<void> {
  const iap = await iapModule();
  const result = await iap.consumeOwnedPurchase({
    purchaseToken,
    developerChallenge: purchaseToken.slice(0, 32),
    signatureAlgorithm: '',
  });
  if (result.returnCode !== 0) {
    throw new Error(result.errMsg || '华为订单消耗失败');
  }
}

/** 恢复购买：查询已购未消耗的订单。 */
export async function listHuaweiOwnedPurchases(): Promise<string[]> {
  const iap = await iapModule();
  const result = await iap.obtainOwnedPurchases({
    priceType: PRICE_TYPE_CONSUMABLE,
    continuationToken: '',
    signatureAlgorithm: '',
  });
  return (result.inAppPurchaseDataList ?? [])
    .map((item) => item.purchaseToken ?? null)
    .filter((token): token is string => Boolean(token));
}
