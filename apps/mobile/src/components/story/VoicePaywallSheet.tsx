import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import type { RootStackParamList } from '../../navigation/types';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { colors, radii, spacing } from '../../theme';

/**
 * 语音付费墙。
 *
 * 免费用户播到收费段时弹出：说清「为什么被拦」「开会员能得到什么」「多少钱」，
 * 主按钮直接进会员页，次按钮回地图，不把用户堵死在弹窗里。
 * 卡片整体可滚动，避免小屏 + 长文案（英文）被截断。
 */
export function VoicePaywallSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const benefits = [
    t('story.paywallBenefitAll'),
    t('story.paywallBenefitNew'),
    t('story.paywallBenefitDevices'),
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card} onStartShouldSetResponder={() => true}>
          <ScrollView
            contentContainerStyle={styles.cardContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.kicker}>{t('story.paywallKicker')}</Text>
            <Text style={styles.title}>{t('story.membershipTitle')}</Text>
            <Text style={styles.body}>{t('story.membershipBody')}</Text>

            <View style={styles.benefits}>
              {benefits.map((benefit) => (
                <View key={benefit} style={styles.benefitRow}>
                  <Text style={styles.check}>✓</Text>
                  <Text style={styles.benefitText}>{benefit}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.price}>{t('story.paywallPrice')}</Text>

            <AnimatedPressable
              style={styles.button}
              onPress={() => {
                onClose();
                navigation.navigate('Membership');
              }}
              accessibilityRole="button"
              accessibilityLabel={t('story.paywallCta')}
            >
              <Text style={styles.buttonText}>{t('story.paywallCta')}</Text>
            </AnimatedPressable>

            <AnimatedPressable style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>{t('story.membershipClose')}</Text>
            </AnimatedPressable>

            <Text style={styles.note}>{t('story.paywallNote')}</Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.overlay,
  },
  card: {
    maxHeight: '86%',
    borderRadius: radii.lg,
    backgroundColor: colors.parchment,
  },
  cardContent: {
    padding: spacing.lg,
  },
  kicker: {
    fontSize: 10,
    letterSpacing: 2,
    color: colors.cinnabar,
  },
  title: {
    marginTop: spacing.xs,
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
  },
  body: {
    marginTop: spacing.sm,
    fontSize: 14,
    lineHeight: 22,
    color: colors.inkSoft,
  },
  benefits: {
    marginTop: spacing.md,
    gap: 6,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  check: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.cinnabar,
  },
  benefitText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: colors.ink,
  },
  price: {
    marginTop: spacing.md,
    fontSize: 15,
    fontWeight: '600',
    color: colors.cinnabar,
  },
  button: {
    marginTop: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.cinnabar,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.parchment,
    fontSize: 15,
    fontWeight: '600',
  },
  closeButton: {
    marginTop: spacing.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    paddingVertical: 10,
    alignItems: 'center',
  },
  closeButtonText: {
    color: colors.inkSoft,
    fontSize: 13,
  },
  note: {
    marginTop: spacing.sm,
    fontSize: 11,
    lineHeight: 16,
    color: colors.inkSoft + 'cc',
  },
});
