import {
  APPLE_MEMBERSHIP_PRODUCT_IDS,
  type MembershipPlanId,
} from '@atlas/shared';
import {
  ErrorCode,
  useIAP,
  type Product,
  type Purchase,
} from 'expo-iap';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import {
  restoreApplePurchases,
  verifyAndFinishPurchase,
} from '../../data/iap';

/** 仅 iOS 渲染；订阅购买、恢复购买和 JWS 上报都在这里。 */
export function AppleIapButtons() {
  const { t } = useI18n();
  const user = useMembershipStore((state) => state.user);
  const token = useMembershipStore((state) => state.token);
  const membership = useMembershipStore((state) => state.membership);
  const [busy, setBusy] = useState<MembershipPlanId | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);

  /**
   * StoreKit 的报错文案是系统本地化的（例如统一显示「请求已取消」），
   * 只看文案无法定位问题；把 code / nativeCode 一起显示，便于真机排查。
   */
  const describeError = (error: unknown): string => {
    if (!(error instanceof Error)) return t('member.error');
    const detail = error as Error & { code?: string | number; nativeCode?: string | number };
    const code = detail.code ?? detail.nativeCode;
    return code ? `${error.message} · ${String(code)}` : error.message;
  };

  const {
    connected,
    products,
    fetchProducts,
    requestPurchase,
  } = useIAP({
    onPurchaseSuccess: (purchase: Purchase) => {
      void (async () => {
        const sessionToken = useMembershipStore.getState().token;
        if (!sessionToken) {
          setError(t('member.loginPending'));
          setBusy(null);
          return;
        }
        try {
          await verifyAndFinishPurchase(purchase, sessionToken);
          await useMembershipStore.getState().refresh();
        } catch (purchaseError) {
          setError(
            purchaseError instanceof Error
              ? purchaseError.message
              : t('member.error'),
          );
        } finally {
          setBusy(null);
        }
      })();
    },
    onPurchaseError: (purchaseError) => {
      setBusy(null);
      if (purchaseError.code === ErrorCode.AlreadyOwned) {
        setError(t('member.restoreHint'));
        return;
      }
      // 不再默默吞掉 UserCancelled：沙盒环境里「取消」往往就是失败原因本身。
      setError(describeError(purchaseError));
    },
  });

  useEffect(() => {
    if (!connected) return;
    void fetchProducts({
      skus: [
        APPLE_MEMBERSHIP_PRODUCT_IDS.monthly,
        APPLE_MEMBERSHIP_PRODUCT_IDS.yearly,
      ],
      type: 'subs',
    }).catch((fetchError: unknown) => {
      setError(fetchError instanceof Error ? fetchError.message : t('member.error'));
    });
  }, [connected, fetchProducts, t]);

  const productList = (products ?? []) as Product[];
  const priceFor = (plan: MembershipPlanId) =>
    productList.find((product) => product.id === APPLE_MEMBERSHIP_PRODUCT_IDS[plan])
      ?.displayPrice;

  const buy = async (plan: MembershipPlanId) => {
    if (!user || !token) {
      setError(t('member.loginPending'));
      return;
    }
    setBusy(plan);
    setError(null);
    try {
      await requestPurchase({
        request: {
          apple: {
            sku: APPLE_MEMBERSHIP_PRODUCT_IDS[plan],
            appAccountToken: user.id,
          },
        },
        type: 'subs',
      });
    } catch (purchaseError) {
      setBusy(null);
      setError(describeError(purchaseError));
    }
  };

  const restore = async () => {
    const sessionToken = useMembershipStore.getState().token;
    if (!sessionToken) {
      setError(t('member.loginPending'));
      return;
    }
    setBusy('restore');
    setError(null);
    try {
      const purchases = await restoreApplePurchases();
      if (purchases.length === 0) {
        setError(t('member.noPurchase'));
        return;
      }
      for (const purchase of purchases) {
        await verifyAndFinishPurchase(purchase, sessionToken);
      }
      await useMembershipStore.getState().refresh();
    } catch (restoreError) {
      setError(
        restoreError instanceof Error ? restoreError.message : t('member.error'),
      );
    } finally {
      setBusy(null);
    }
  };

  /**
   * 会员已有效时才在打开页面后静默核对一次交易（例如续费、换设备）。
   * 未开通时不做任何自动恢复：`restorePurchases` 会要求登录 App Store 账号，
   * 一进页面就弹账号登录框非常像故障，用户和审核员都会误以为出错。
   */
  useEffect(() => {
    if (!connected || !user || !token) return;
    const active =
      membership.status === 'active' ||
      membership.status === 'grace' ||
      membership.status === 'expired';
    if (!active) return;
    let cancelled = false;
    void (async () => {
      try {
        const purchases = await restoreApplePurchases();
        for (const purchase of purchases) {
          await verifyAndFinishPurchase(purchase, token);
        }
        if (!cancelled) await useMembershipStore.getState().refresh();
      } catch {
        // 静默同步失败不覆盖页面；用户仍可手动恢复或重新购买。
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connected, token, user?.id, membership.status]);

  return (
    <View style={styles.root}>
      <Text style={styles.sectionTitle}>{t('member.plans')}</Text>
      <View style={styles.grid}>
        {(['monthly', 'yearly'] as const).map((plan) => (
          <AnimatedPressable
            key={plan}
            style={[styles.plan, busy === plan && styles.planBusy]}
            onPress={() => void buy(plan)}
            disabled={!connected || busy !== null}
          >
            <Text style={styles.planTitle}>
              {plan === 'monthly' ? t('member.plan.monthly') : t('member.plan.yearly')}
            </Text>
            <Text style={styles.price}>
              {priceFor(plan) ?? (plan === 'monthly' ? '¥9.90' : '¥68.00')}
            </Text>
            <Text style={styles.planHint}>{t('member.autoRenew')}</Text>
          </AnimatedPressable>
        ))}
      </View>
      <AnimatedPressable
        style={styles.restore}
        onPress={() => void restore()}
        disabled={busy !== null}
      >
        <Text style={styles.restoreText}>
          {busy === 'restore' ? t('member.restoring') : t('member.restore')}
        </Text>
      </AnimatedPressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: spacing.lg },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.ink,
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  grid: { flexDirection: 'row', gap: spacing.md },
  plan: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cinnabar + '44',
    backgroundColor: colors.cinnabar + '08',
    padding: spacing.md,
  },
  planBusy: { opacity: 0.6 },
  planTitle: { fontSize: 16, fontWeight: '600', color: colors.ink },
  price: { marginTop: spacing.xs, fontSize: 24, fontWeight: '700', color: colors.cinnabar },
  planHint: { marginTop: spacing.xs, fontSize: 11, color: colors.inkSoft },
  restore: { marginTop: spacing.md, paddingVertical: spacing.sm },
  restoreText: { fontSize: 12, color: colors.cinnabar, textDecorationLine: 'underline' },
  error: { marginTop: spacing.sm, fontSize: 12, color: colors.cinnabar },
});
