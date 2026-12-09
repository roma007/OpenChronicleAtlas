import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { huaweiAvailable, signInWithHuawei } from '../../data/huawei';

/**
 * 华为帐号登录（Android）。
 * 登录后服务端拿到 open_id，与 Apple 登录共用同一套 users / memberships。
 */
export function HuaweiSignInButton() {
  const { t } = useI18n();
  const loginHuawei = useMembershipStore((state) => state.loginHuawei);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    setAvailable(huaweiAvailable());
  }, []);

  if (!available) return null;

  const handlePress = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await signInWithHuawei();
      await loginHuawei({
        accessToken: result.accessToken,
        displayName: result.displayName,
      });
    } catch (signInError) {
      setError(
        signInError instanceof Error && signInError.message
          ? signInError.message
          : t('member.huaweiError'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <AnimatedPressable
        style={[styles.button, busy && styles.disabled]}
        onPress={() => void handlePress()}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.label}>{t('member.huaweiLogin')}</Text>
        )}
      </AnimatedPressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  button: {
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.6 },
  label: { color: colors.parchment, fontSize: 15, fontWeight: '600' },
  error: { color: colors.cinnabar, fontSize: 13 },
});
