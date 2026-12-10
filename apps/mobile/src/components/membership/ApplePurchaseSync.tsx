import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { membershipEnabled } from '../../data/membership';
import { restoreApplePurchases, verifyAndFinishPurchase } from '../../data/iap';

/**
 * App 冷启动静默同步 Apple 订阅。
 *
 * 之前只有「打开会员页」才会 restore + 上报，导致自动续费在用户不进会员页时
 * 不同步（服务端到期日不更新）。这里在每次冷启动、已登录且 iOS 时补报一次，
 * 只要用户打开过 App，续费就能落到服务端。
 *
 * `restoreApplePurchases()` 内部会 `initConnection()`，所以不需要 useIAP，
 * 也不会和会员页里的 `useIAP` 抢连接。
 *
 * 失败一律静默：不阻塞启动、不弹错误，用户仍可手动进会员页恢复。
 */
export function ApplePurchaseSync() {
  const token = useMembershipStore((state) => state.token);
  const userId = useMembershipStore((state) => state.user?.id);
  const ranRef = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'ios' || !membershipEnabled) return;
    if (!token || !userId || ranRef.current) return;
    ranRef.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const purchases = await restoreApplePurchases();
        if (cancelled || purchases.length === 0) return;
        let changed = false;
        for (const purchase of purchases) {
          try {
            await verifyAndFinishPurchase(purchase, token);
            changed = true;
          } catch {
            // 单笔失败不影响其它交易
          }
        }
        if (changed && !cancelled) await useMembershipStore.getState().refresh();
      } catch {
        // 冷启动同步失败不打扰用户
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, userId]);

  return null;
}
