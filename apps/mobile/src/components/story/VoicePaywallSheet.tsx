import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import type { RootStackParamList } from '../../navigation/types';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { colors, radii, spacing } from '../../theme';

/** 会员付费墙占位；支付/登录接入后在这里替换为计划与内购入口。 */
export function VoicePaywallSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card} onStartShouldSetResponder={() => true}>
          <Text style={styles.kicker}>{t('story.aiVoice')}</Text>
          <Text style={styles.title}>{t('story.membershipTitle')}</Text>
          <Text style={styles.body}>{t('story.membershipBody')}</Text>
          <AnimatedPressable
            style={styles.button}
            onPress={() => {
              onClose();
              navigation.navigate('Membership');
            }}
          >
            <Text style={styles.buttonText}>{t('nav.membership')}</Text>
          </AnimatedPressable>
          <AnimatedPressable style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>{t('story.membershipClose')}</Text>
          </AnimatedPressable>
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
    borderRadius: radii.lg,
    backgroundColor: colors.parchment,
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
  button: {
    marginTop: spacing.lg,
    borderRadius: 999,
    backgroundColor: colors.cinnabar,
    paddingVertical: 11,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.parchment,
    fontSize: 14,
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
});
