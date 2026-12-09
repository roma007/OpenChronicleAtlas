import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { MembershipPlanId } from '@atlas/shared';
import { useI18n } from '../../hooks/useI18n';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { verifyHuaweiPurchase } from '../../data/membership';
import {
  HUAWEI_MEMBERSHIP_PRODUCT_IDS,
  consumeHuaweiPurchase,
  fetchHuaweiPrices,
  listHuaweiOwnedPurchases,
  purchaseHuaweiProduct,
} from '../../data/huawei';

/**
 * 华为 IAP（消耗型商品 + 服务端按天累加）。
 *
 * 顺序刻意是「购买 → 服务端验单 → consume」：
 * 先验单再消耗，避免用户已付款但会员没写进去。
 */
export function HuaweiIapButtons() {
  const { t } = useI18n();
  const user = useMembershipStore((state) => state.user);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<MembershipPlanId | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchHuaweiPrices()
      .then((list) => {
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const item of list) map[item.productId] = item.price;
        setPrices(map);
      })
      .catch((fetchError: unknown) => {
        if (cancelled) return;
        setError(fetchError instanceof Error ? fetchError.message : null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const priceFor = (plan: MembershipPlanId) => prices[HUAWEI_MEMBERSHIP_PRODUCT_IDS[plan]];

  const buy = async (plan: MembershipPlanId) => {
    const sessionToken = useMembershipStore.getState().token;
    if (!user || !sessionToken) {
      setError(t('member.loginPending'));
      return;
    }
    setBusy(plan);
    setError(null);
    try {
      const order = await purchaseHuaweiProduct(
        HUAWEI_MEMBERSHIP_PRODUCT_IDS[plan],
        user.id,
      );
      await verifyHuaweiPurchase(order.purchaseToken, sessionToken);
      await consumeHuaweiPurchase(order.purchaseToken);
      await useMembershipStore.getState().refresh();
    } catch (purchaseError) {
      setError(
        purchaseError instanceof Error ? purchaseError.message : t('member.error'),
      );
    } finally {
      setBusy(null);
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
      const tokens = await listHuaweiOwnedPurchases();
      if (tokens.length === 0) {
        setError(t('member.noPurchase'));
        return;
      }
      for (const purchaseToken of tokens) {
        await verifyHuaweiPurchase(purchaseToken, sessionToken);
        await consumeHuaweiPurchase(purchaseToken);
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

  return (
    <View style={styles.root}>
      <Text style={styles.sectionTitle}>{t('member.plans')}</Text>
      <View style={styles.grid}>
        {(['monthly', 'yearly'] as MembershipPlanId[]).map((plan) => (
          <AnimatedPressable
            key={plan}
            style={[styles.plan, busy === plan && styles.disabled]}
            onPress={() => void buy(plan)}
            disabled={busy !== null}
          >
            <Text style={styles.planTitle}>
              {plan === 'monthly' ? t('member.plan.monthly') : t('member.plan.yearly')}
            </Text>
            <Text style={styles.price}>
              {priceFor(plan) ?? t('member.loading')}
            </Text>
            <Text style={styles.planHint}>
              {busy === plan ? t('member.loading') : t('member.manualRenew')}
            </Text>
          </AnimatedPressable>
        ))}
      </View>

      <AnimatedPressable
        style={[styles.restore, busy === 'restore' && styles.disabled]}
        onPress={() => void restore()}
        disabled={busy !== null}
      >
        {busy === 'restore' ? (
          <ActivityIndicator color={colors.cinnabar} />
        ) : (
          <Text style={styles.restoreText}>{t('member.restore')}</Text>
        )}
      </AnimatedPressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: spacing.md, gap: spacing.sm },
  sectionTitle: { fontSize: 17, fontWeight: '600', color: colors.ink, letterSpacing: 1 },
  grid: { flexDirection: 'row', gap: spacing.md },
  plan: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.cinnabar + '33',
    backgroundColor: colors.parchmentDeep + '66',
    padding: spacing.md,
  },
  planTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  price: { marginTop: spacing.xs, fontSize: 24, fontWeight: '700', color: colors.cinnabar },
  planHint: { marginTop: 2, fontSize: 11, color: colors.inkSoft },
  restore: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  restoreText: { fontSize: 13, color: colors.cinnabar, textDecorationLine: 'underline' },
  disabled: { opacity: 0.6 },
  error: { fontSize: 13, color: colors.cinnabar },
});
