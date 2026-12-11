import { MEMBERSHIP_PLANS } from '@atlas/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnimatedPressable } from '../components/common/AnimatedPressable';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { SITE_URL } from '../config';
import { AppleIapButtons } from '../components/membership/AppleIapButtons';
import { AppleSignInButton } from '../components/membership/AppleSignInButton';
import { HuaweiIapButtons } from '../components/membership/HuaweiIapButtons';
import { HuaweiSignInButton } from '../components/membership/HuaweiSignInButton';
import { membershipEnabled } from '../data/membership';
import { useI18n } from '../hooks/useI18n';
import type { RootStackParamList } from '../navigation/types';
import { useMembershipStore } from '../stores/useMembershipStore';
import { colors, radii, spacing } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Membership'>;

function formatExpiry(value: string | undefined, locale: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function MembershipScreen({ navigation }: Props) {
  const { locale, t } = useI18n();
  const user = useMembershipStore((state) => state.user);
  const membership = useMembershipStore((state) => state.membership);
  const loading = useMembershipStore((state) => state.loading);
  const initialized = useMembershipStore((state) => state.initialized);
  const error = useMembershipStore((state) => state.error);
  const refresh = useMembershipStore((state) => state.refresh);
  const loginDev = useMembershipStore((state) => state.loginDev);
  const logout = useMembershipStore((state) => state.logout);
  const removeAccount = useMembershipStore((state) => state.deleteAccount);
  const generateLinkCode = useMembershipStore((state) => state.generateLinkCode);
  const linkAccount = useMembershipStore((state) => state.linkAccount);

  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [linkCode, setLinkCode] = useState<string | null>(null);
  const [linkExpires, setLinkExpires] = useState<string | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  useEffect(() => {
    if (membershipEnabled && !initialized) void refresh();
  }, [initialized, refresh]);

  const active = membership.status === 'active' || membership.status === 'grace';
  const statusLabel = active
    ? t('member.status.active')
    : membership.status === 'expired'
      ? t('member.status.expired')
      : t('member.status.none');

  const handleLogin = async () => {
    if (!phone.trim() || submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      await loginDev(phone.trim());
      setPhone('');
    } catch (loginError) {
      setFormError(loginError instanceof Error ? loginError.message : t('member.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateLink = async () => {
    if (linkBusy) return;
    setLinkBusy(true);
    setLinkMessage(null);
    try {
      const result = await generateLinkCode();
      setLinkCode(result.code);
      setLinkExpires(result.expiresAt);
    } catch (error) {
      setLinkMessage(error instanceof Error ? error.message : t('member.linkError'));
    } finally {
      setLinkBusy(false);
    }
  };

  const handleLinkSubmit = async () => {
    const code = linkInput.trim().toUpperCase();
    if (!code || linkBusy) return;
    setLinkBusy(true);
    setLinkMessage(null);
    try {
      await linkAccount(code);
      setLinkInput('');
      setLinkCode(null);
      setLinkExpires(null);
      setLinkMessage(t('member.linkDone'));
    } catch {
      setLinkMessage(t('member.linkError'));
    } finally {
      setLinkBusy(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(t('member.deleteAccountTitle'), t('member.deleteAccountBody'), [
      { text: t('member.deleteAccountCancel'), style: 'cancel' },
      {
        text: t('member.deleteAccountConfirm'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await removeAccount();
            } catch {
              Alert.alert(t('member.deleteFailed'));
            }
          })();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <AnimatedPressable style={styles.back} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>{t('member.back')}</Text>
          </AnimatedPressable>
          <LanguageToggle />
        </View>

        <Text style={styles.kicker}>OPENCHRONICLE ATLAS</Text>
        <Text style={styles.title}>{t('member.title')}</Text>
        <Text style={styles.subtitle}>{t('member.subtitle')}</Text>

        {!membershipEnabled ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{t('member.disabled')}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {!initialized || loading ? (
          <Text style={styles.loading}>{t('member.loading')}</Text>
        ) : null}

        {initialized && !user ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('member.loginTitle')}</Text>
            <Text style={styles.muted}>{t('member.loginHint')}</Text>
            {Platform.OS === 'ios' ? <AppleSignInButton /> : null}
            {Platform.OS === 'android' ? <HuaweiSignInButton /> : null}
            {__DEV__ && membershipEnabled ? (
              <>
                <Text style={styles.hint}>{t('member.devHint')}</Text>
                <TextInput
                  value={phone}
                  onChangeText={setPhone}
                  placeholder={t('member.phonePlaceholder')}
                  placeholderTextColor={colors.inkSoft + '88'}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
                <AnimatedPressable
                  style={[styles.primary, (!phone.trim() || submitting) && styles.disabled]}
                  onPress={() => void handleLogin()}
                  disabled={!phone.trim() || submitting}
                >
                  <Text style={styles.primaryText}>{t('member.devLogin')}</Text>
                </AnimatedPressable>
                {formError ? <Text style={styles.formError}>{formError}</Text> : null}
              </>
            ) : null}
          </View>
        ) : null}

        {initialized && user ? (
          <>
            <View style={styles.card}>
              <Text style={styles.userName}>
                {user.displayName || user.phoneMasked || user.email}
              </Text>
              <Text style={[styles.status, active && styles.statusActive]}>
                {statusLabel}
              </Text>
              {active && membership.expiresAt ? (
                <Text style={styles.muted}>
                  {t('member.expiresAt', {
                    date: formatExpiry(membership.expiresAt, locale),
                  })}
                </Text>
              ) : null}
              {active ? (
                <Text style={styles.hint}>
                  {membership.autoRenew ? t('member.autoRenew') : t('member.manualRenew')}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <AnimatedPressable style={styles.secondary} onPress={() => void refresh()}>
                  <Text style={styles.secondaryText}>{t('member.refresh')}</Text>
                </AnimatedPressable>
                <AnimatedPressable style={styles.secondary} onPress={() => void logout()}>
                  <Text style={styles.secondaryText}>{t('member.logout')}</Text>
                </AnimatedPressable>
              </View>
              <AnimatedPressable onPress={handleDeleteAccount} style={styles.deleteAccount}>
                <Text style={styles.deleteAccountText}>{t('member.deleteAccount')}</Text>
              </AnimatedPressable>
            </View>

            <Text style={styles.sectionTitle}>{t('member.linkTitle')}</Text>
            <View style={styles.card}>
              <Text style={styles.muted}>{t('member.linkHint')}</Text>
              <AnimatedPressable
                style={[styles.secondary, linkBusy && styles.disabled]}
                onPress={() => void handleGenerateLink()}
                disabled={linkBusy}
              >
                <Text style={styles.secondaryText}>
                  {linkBusy && !linkCode ? t('member.linkPending') : t('member.linkGenerate')}
                </Text>
              </AnimatedPressable>
              {linkCode ? (
                <View style={styles.linkCodeBox}>
                  <Text style={styles.linkCodeLabel}>{t('member.linkCode')}</Text>
                  <Text style={styles.linkCodeValue} selectable>
                    {linkCode}
                  </Text>
                  {linkExpires ? (
                    <Text style={styles.hint}>
                      {t('member.linkExpires', {
                        time: new Date(linkExpires).toLocaleTimeString(
                          locale === 'zh' ? 'zh-CN' : 'en-US',
                          { hour: '2-digit', minute: '2-digit' },
                        ),
                      })}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <TextInput
                value={linkInput}
                onChangeText={setLinkInput}
                placeholder={t('member.linkInputPlaceholder')}
                placeholderTextColor={colors.inkSoft + '88'}
                autoCapitalize="characters"
                style={styles.input}
              />
              <AnimatedPressable
                style={[styles.primary, (!linkInput.trim() || linkBusy) && styles.disabled]}
                onPress={() => void handleLinkSubmit()}
                disabled={!linkInput.trim() || linkBusy}
              >
                <Text style={styles.primaryText}>
                  {linkBusy ? t('member.linkMerging') : t('member.linkSubmit')}
                </Text>
              </AnimatedPressable>
              {linkMessage ? <Text style={styles.hint}>{linkMessage}</Text> : null}
            </View>

            <Text style={styles.sectionTitle}>{t('member.benefits')}</Text>
            <View style={styles.benefit}>
              <Text style={styles.benefitText}>{t('member.benefit.voice')}</Text>
            </View>
            <View style={styles.benefit}>
              <Text style={styles.benefitText}>{t('member.benefit.future')}</Text>
            </View>
          </>
        ) : null}

        {Platform.OS === 'ios' && user ? <AppleIapButtons /> : null}
        {Platform.OS === 'android' && user ? <HuaweiIapButtons /> : null}
        {(Platform.OS !== 'ios' && Platform.OS !== 'android') || !user ? (
          <>
            <Text style={styles.sectionTitle}>{t('member.plans')}</Text>
            <View style={styles.planGrid}>
              {[MEMBERSHIP_PLANS.monthly, MEMBERSHIP_PLANS.yearly].map((plan) => (
                <View key={plan.id} style={styles.plan}>
                  <Text style={styles.planTitle}>
                    {plan.id === 'monthly' ? t('member.plan.monthly') : t('member.plan.yearly')}
                  </Text>
                  <Text style={styles.hint}>
                    {t('member.plan.days', { days: plan.durationDays })}
                  </Text>
                  <View style={styles.planButtonDisabled}>
                    <Text style={styles.planButtonText}>
                      {/* 未登录先引导登录；已登录但当前端不能收款（网页/桌面）才提示去手机买 */}
                      {!user ? t('member.loginToBuy') : t('member.purchaseSoon')}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {/* 订阅类 App 的合规披露：周期、自动续费、取消路径、隐私政策与使用条款 */}
        <Text style={styles.legalText}>{t('member.subscriptionTerms')}</Text>
        <View style={styles.legalLinks}>
          <AnimatedPressable
            onPress={() => {
              void Linking.openURL(`${SITE_URL}/privacy`);
            }}
          >
            <Text style={styles.legalLink}>{t('member.privacy')}</Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => {
              void Linking.openURL('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/');
            }}
          >
            <Text style={styles.legalLink}>{t('member.terms')}</Text>
          </AnimatedPressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: spacing.lg, gap: spacing.sm },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  back: {
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backText: { fontSize: 12, color: colors.inkSoft },
  kicker: {
    marginTop: spacing.md,
    fontSize: 10,
    letterSpacing: 3,
    color: colors.cinnabar,
    fontWeight: '600',
  },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  subtitle: { fontSize: 14, lineHeight: 22, color: colors.inkSoft },
  notice: {
    marginTop: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    padding: spacing.md,
  },
  noticeText: { fontSize: 13, color: colors.inkSoft },
  errorBox: {
    marginTop: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.cinnabar + '12',
    padding: spacing.md,
  },
  errorText: { fontSize: 13, color: colors.cinnabar },
  loading: { marginTop: spacing.md, fontSize: 13, color: colors.inkSoft },
  card: {
    marginTop: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.ink + '14',
    backgroundColor: colors.parchmentDeep + '66',
    padding: spacing.lg,
    gap: spacing.xs,
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: colors.ink },
  userName: { fontSize: 12, color: colors.inkSoft },
  status: { marginTop: spacing.xs, fontSize: 24, fontWeight: '700', color: colors.ink },
  statusActive: { color: colors.cinnabar },  muted: { fontSize: 13, lineHeight: 21, color: colors.inkSoft },
  hint: { fontSize: 12, color: colors.inkSoft, opacity: 0.75 },
  input: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.parchment,
  },
  primary: {
    marginTop: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.cinnabar,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryText: { color: colors.parchment, fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  formError: { marginTop: spacing.xs, fontSize: 12, color: colors.cinnabar },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  secondary: {
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  secondaryText: { fontSize: 12, color: colors.inkSoft },
  linkCodeBox: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.parchmentDeep + '88',
    alignItems: 'center',
  },
  linkCodeLabel: { fontSize: 11, color: colors.inkSoft },
  linkCodeValue: {
    marginTop: 2,
    fontSize: 26,
    letterSpacing: 6,
    fontWeight: '700',
    color: colors.ink,
  },
  deleteAccount: { marginTop: spacing.sm, alignSelf: 'flex-start' },
  deleteAccountText: {
    fontSize: 12,
    color: colors.cinnabar,
    textDecorationLine: 'underline',
  },
  sectionTitle: {
    marginTop: spacing.lg,
    fontSize: 17,
    fontWeight: '600',
    color: colors.ink,
    letterSpacing: 1,
  },
  benefit: {
    marginTop: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.ink + '14',
    backgroundColor: colors.parchmentDeep + '44',
    padding: spacing.md,
  },
  benefitText: { fontSize: 13, color: colors.inkSoft },
  planGrid: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  plan: {
    flex: 1,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.ink + '14',
    backgroundColor: colors.parchmentDeep + '66',
    padding: spacing.md,
  },
  planTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  planButtonDisabled: {
    marginTop: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    paddingVertical: 9,
    alignItems: 'center',
  },
  planButtonText: { fontSize: 11, color: colors.inkSoft + '99' },
  legalText: {
    marginTop: spacing.lg,
    fontSize: 11,
    lineHeight: 18,
    color: colors.inkSoft + 'cc',
  },
  legalLinks: {
    marginTop: spacing.xs,
    marginBottom: spacing.xl,
    flexDirection: 'row',
    gap: spacing.lg,
  },
  legalLink: {
    fontSize: 11,
    color: colors.cinnabar,
    textDecorationLine: 'underline',
  },
});
