import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import appJson from '../../../app.json';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from './AnimatedPressable';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const ATTRIBUTION_URL =
  'https://atlas.openapp.asia/data/atlases/ATTRIBUTION.md';
const OFFICIAL_URL = 'https://www.openapp.asia/products/openchronicle-atlas/';

/** App 内「关于」：版本、AI 生成内容说明与来源入口，应用内可读。 */
export function AboutModal({ visible, onClose }: Props) {
  const { t } = useI18n();
  const dataVersion = useAtlasStore((state) => state.dataVersion);
  const loadIndex = useAtlasStore((state) => state.loadIndex);

  useEffect(() => {
    if (visible && !dataVersion) void loadIndex();
  }, [visible, dataVersion, loadIndex]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Text style={styles.kicker}>OPENCHRONICLE ATLAS</Text>
            <AnimatedPressable onPress={onClose}>
              <Text style={styles.link}>{t('about.back')}</Text>
            </AnimatedPressable>
          </View>

          <Text style={styles.title}>{t('about.title')}</Text>

          <View style={styles.row}>
            <Text style={styles.label}>{t('about.version')}</Text>
            <Text style={styles.value}>{appJson.expo.version}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>{t('about.dataVersion')}</Text>
            <Text style={styles.value}>{dataVersion ?? '—'}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('about.aiTitle')}</Text>
            <Text style={styles.paragraph}>{t('about.aiBody')}</Text>
            <Text style={styles.paragraph}>{t('about.aiCovers')}</Text>
            <Text style={styles.paragraph}>{t('about.aiText')}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('about.regionsTitle')}</Text>
            <Text style={styles.paragraph}>{t('about.regionsBody')}</Text>
            <AnimatedPressable onPress={() => void Linking.openURL(ATTRIBUTION_URL)}>
              <Text style={styles.link}>{t('about.regionsAttribution')}</Text>
            </AnimatedPressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('about.sources')}</Text>
            <AnimatedPressable onPress={() => void Linking.openURL(ATTRIBUTION_URL)}>
              <Text style={styles.link}>{t('about.aiMore')}</Text>
            </AnimatedPressable>
            <AnimatedPressable onPress={() => void Linking.openURL(OFFICIAL_URL)}>
              <Text style={styles.link}>{t('about.repo')}</Text>
            </AnimatedPressable>
          </View>

          <AnimatedPressable style={styles.button} onPress={onClose}>
            <Text style={styles.buttonText}>{t('about.back')}</Text>
          </AnimatedPressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  content: { padding: spacing.xl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontSize: 11, letterSpacing: 4, color: colors.cinnabar, fontWeight: '600' },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, marginTop: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  label: { fontSize: 13, color: colors.inkSoft, opacity: 0.7, flexShrink: 0 },
  value: { fontSize: 13, color: colors.ink, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  section: { gap: spacing.xs, marginTop: spacing.sm },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  paragraph: { fontSize: 14, lineHeight: 23, color: colors.inkSoft },
  link: { fontSize: 14, color: colors.cinnabar, textDecorationLine: 'underline' },
  button: {
    marginTop: spacing.lg,
    backgroundColor: colors.cinnabar,
    paddingVertical: 14,
    borderRadius: radii.pill,
    alignItems: 'center',
  },
  buttonText: { color: colors.parchment, fontSize: 15, fontWeight: '600' },
});
