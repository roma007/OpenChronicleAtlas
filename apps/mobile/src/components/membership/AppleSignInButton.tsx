import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import { useMembershipStore } from '../../stores/useMembershipStore';
import { colors, radii, spacing } from '../../theme';

/**
 * Sign in with Apple。
 *
 * 只依赖 Apple 公开的 identityToken：服务端用 Apple JWKS 验签后换本服务会话，
 * 不需要 client secret，也不需要额外的授权码交换。
 */
export function AppleSignInButton() {
  const { t } = useI18n();
  const loginApple = useMembershipStore((state) => state.loginApple);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void AppleAuthentication.isAvailableAsync()
      .then((ok) => {
        if (!cancelled) setAvailable(ok);
      })
      .catch(() => {
        if (!cancelled) setAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!available) return null;

  const handlePress = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const nonce = Crypto.randomUUID();
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce,
      });
      if (!credential.identityToken) throw new Error(t('member.appleError'));
      const fullName = credential.fullName;
      const displayName =
        fullName?.givenName || fullName?.familyName
          ? [fullName?.givenName, fullName?.familyName].filter(Boolean).join(' ')
          : null;
      await loginApple({
        identityToken: credential.identityToken,
        nonce,
        displayName,
      });
    } catch (signInError) {
      const code = (signInError as { code?: string } | null)?.code;
      if (code !== 'ERR_REQUEST_CANCELED' && code !== 'ERR_CANCELED') {
        setError(
          signInError instanceof Error && signInError.message
            ? signInError.message
            : t('member.appleError'),
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      {busy ? (
        <View style={styles.busy}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.busyText}>{t('member.appleSigningIn')}</Text>
        </View>
      ) : (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={radii.md}
          style={styles.button}
          onPress={() => {
            void handlePress();
          }}
        />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.sm,
  },
  button: {
    height: 48,
    width: '100%',
  },
  busy: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.parchmentDeep,
  },
  busyText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  error: {
    color: colors.cinnabar,
    fontSize: 13,
  },
});
