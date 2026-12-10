import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ExpoGaodeMapModule } from 'expo-gaode-map';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  BackHandler,
  Linking as RNLinking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ApplePurchaseSync } from './components/membership/ApplePurchaseSync';
import { PrivacyPolicyModal } from './components/common/PrivacyPolicyModal';
import { AnimatedPressable } from './components/common/AnimatedPressable';
import { ErrorBoundary } from './components/system/ErrorBoundary';
import { StatusOverlay } from './components/system/StatusOverlay';
import { AtlasScreen } from './screens/AtlasScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { MembershipScreen } from './screens/MembershipScreen';
import { SearchScreen } from './screens/SearchScreen';
import { colors, radii, spacing } from './theme';
import { LanguageToggle } from './components/common/LanguageToggle';
import { useI18n } from './hooks/useI18n';
import { useAtlasStore } from './stores/useAtlasStore';
import type { RootStackParamList } from './navigation/types';
import { decodeShareState, type ShareState } from '@atlas/shared';
import { clearLegacyAtlasCache } from './data/cleanup';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

function parseDeepLink(
  url: string,
): { atlasId: string; t?: string; event?: string; share?: ShareState } | null {
  try {
    const parsed = Linking.parse(url);
    const path = parsed.path ?? '';
    const match = /^atlas\/([a-z0-9-]+)$/.exec(path);
    if (!match) return null;
    const query = parsed.queryParams ?? {};
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === 'string') params.set(key, value);
    }
    const share = decodeShareState(params) ?? undefined;
    const playRaw = query.play;
    const followRaw = query.follow;
    const play =
      typeof playRaw === 'string' && (playRaw === '1' || playRaw === 'true');
    const follow =
      typeof followRaw === 'string' &&
      (followRaw === '1' || followRaw === 'true');
    return {
      atlasId: match[1]!,
      t: share?.time,
      event: share?.eventId,
      share,
      ...(play ? { play: true } : {}),
      ...(follow ? { follow: true } : {}),
    };
  } catch {
    return null;
  }
}

export default function App() {
  const [privacyReady, setPrivacyReady] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentDeclined, setConsentDeclined] = useState(false);
  const { t } = useI18n();
  const hydrateLocale = useAtlasStore((state) => state.hydrateLocale);
  const hydrateMapPreferences = useAtlasStore(
    (state) => state.hydrateMapPreferences,
  );

  useEffect(() => {
    void hydrateLocale();
    void hydrateMapPreferences();
    void clearLegacyAtlasCache();
  }, [hydrateLocale, hydrateMapPreferences]);

  useEffect(() => {
    try {
      const status = ExpoGaodeMapModule.getPrivacyStatus();
      if (status.hasAgree && status.isReady) setPrivacyReady(true);
    } catch {
      // 模块不可用时仍允许进入应用，地图页会显示错误
      setPrivacyReady(true);
    }
  }, []);

  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (!url) return;
      const target = parseDeepLink(url);
      if (!target || !navigationRef.isReady()) return;
      navigationRef.navigate('Atlas', target);
    };

    void Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener('url', (event) => handleUrl(event.url));
    return () => subscription.remove();
  }, []);

  const agreePrivacy = () => {
    try {
      ExpoGaodeMapModule.setPrivacyConfig({
        hasShow: true,
        hasContainsPrivacy: true,
        hasAgree: true,
        privacyVersion: '1',
      });
    } catch {
      // 忽略：地图页会提示模块错误
    }
    setPrivacyReady(true);
  };

  const resetToGallery = () => {
    if (navigationRef.isReady()) {
      navigationRef.resetRoot({ index: 0, routes: [{ name: 'Gallery' }] });
    }
  };

  if (consentDeclined) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.privacyContent}>
            <View style={styles.privacyHeader}>
              <Text style={styles.kicker}>OPENCHRONICLE ATLAS</Text>
              <LanguageToggle />
            </View>
            <Text style={styles.title}>{t('consent.declinedTitle')}</Text>
            <Text style={styles.paragraph}>{t('consent.declinedBody')}</Text>
            <AnimatedPressable
              style={styles.primaryButton}
              onPress={() => setConsentDeclined(false)}
            >
              <Text style={styles.primaryButtonText}>{t('consent.declinedBack')}</Text>
            </AnimatedPressable>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => {
                // 安卓直接退出；iOS 不允许程序退出，保留页面即可
                if (Platform.OS === 'android') {
                  BackHandler.exitApp();
                }
              }}
            >
              <Text style={styles.secondaryButtonText}>{t('consent.exit')}</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (!privacyReady) {
    return (
      <SafeAreaProvider>
        <ErrorBoundary onReset={resetToGallery}>
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.privacyContent}>
            <View style={styles.privacyHeader}>
              <Text style={styles.kicker}>OPENCHRONICLE ATLAS</Text>
              <LanguageToggle />
            </View>
            <Text style={styles.title}>{t('consent.title')}</Text>
            <Text style={styles.paragraph}>{t('consent.body1')}</Text>
            <Text style={styles.paragraph}>{t('consent.body2')}</Text>
            <Pressable
              onPress={() => {
                void RNLinking.openURL('https://lbs.amap.com/pages/privacy/');
              }}
            >
              <Text style={styles.link}>{t('consent.amapPolicy')}</Text>
            </Pressable>
            <Pressable onPress={() => setPrivacyOpen(true)}>
              <Text style={styles.link}>{t('consent.ourPolicy')}</Text>
            </Pressable>
            <Pressable
              style={styles.consentRow}
              onPress={() => setConsentChecked((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consentChecked }}
            >
              <View style={[styles.checkbox, consentChecked && styles.checkboxChecked]}>
                {consentChecked ? <Text style={styles.checkboxMark}>✓</Text> : null}
              </View>
              <Text style={styles.consentText}>{t('consent.checkbox')}</Text>
            </Pressable>
            <AnimatedPressable
              style={[
                styles.primaryButton,
                !consentChecked && styles.primaryButtonDisabled,
              ]}
              disabled={!consentChecked}
              onPress={agreePrivacy}
            >
              <Text style={styles.primaryButtonText}>{t('consent.agree')}</Text>
            </AnimatedPressable>
            <Pressable
              style={styles.secondaryButton}
              onPress={() => setConsentDeclined(true)}
            >
              <Text style={styles.secondaryButtonText}>{t('consent.reject')}</Text>
            </Pressable>
            <Text style={styles.note}>{t('consent.rejectNote')}</Text>
          </ScrollView>
        </SafeAreaView>
        <PrivacyPolicyModal visible={privacyOpen} onClose={() => setPrivacyOpen(false)} />
        </ErrorBoundary>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <ErrorBoundary onReset={resetToGallery}>
        <NavigationContainer ref={navigationRef}>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Gallery" component={GalleryScreen} />
            <Stack.Screen name="Atlas" component={AtlasScreen} />
            <Stack.Screen name="Search" component={SearchScreen} />
            <Stack.Screen name="Membership" component={MembershipScreen} />
          </Stack.Navigator>
        </NavigationContainer>
        <ApplePurchaseSync />
        <StatusOverlay />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  privacyContent: { padding: spacing.xl, gap: spacing.md },
  privacyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 11, letterSpacing: 4, color: colors.cinnabar, fontWeight: '600' },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, marginTop: spacing.sm },
  paragraph: { fontSize: 14, lineHeight: 23, color: colors.inkSoft },
  link: { fontSize: 14, color: colors.cinnabar, textDecorationLine: 'underline' },
  primaryButton: {
    marginTop: spacing.lg,
    backgroundColor: colors.cinnabar,
    paddingVertical: 14,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  primaryButtonText: { color: colors.parchment, fontSize: 15, fontWeight: '600' },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkboxChecked: { backgroundColor: colors.cinnabar, borderColor: colors.cinnabar },
  checkboxMark: { color: colors.parchment, fontSize: 13, fontWeight: '700' },
  consentText: { flex: 1, fontSize: 13, lineHeight: 20, color: colors.inkSoft },
  primaryButtonDisabled: { opacity: 0.45 },
  secondaryButton: {
    marginTop: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '33',
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryButtonText: { fontSize: 14, color: colors.inkSoft },
  note: { fontSize: 12, color: colors.inkSoft, opacity: 0.7 },
});
