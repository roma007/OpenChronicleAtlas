import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  StyleSheet,
  Text,
} from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, motion, radii, spacing } from '../../theme';
import { AnimatedPressable } from './AnimatedPressable';

const CHECK_INTERVAL_MS = 5 * 60 * 1000;

/**
 * 数据更新提示：与 Web 端 DataUpdatePrompt 对齐，
 * 定时与回到前台时检查 dataVersion，有新数据时提示刷新。
 */
export function DataUpdatePrompt() {
  const dataVersion = useAtlasStore((state) => state.dataVersion);
  const available = useAtlasStore((state) => state.dataUpdateAvailable);
  const checkDataUpdate = useAtlasStore((state) => state.checkDataUpdate);
  const applyDataUpdate = useAtlasStore((state) => state.applyDataUpdate);
  const { t } = useI18n();

  const [mounted, setMounted] = useState(available);
  const progress = useRef(new Animated.Value(available ? 1 : 0)).current;

  useEffect(() => {
    if (!dataVersion) return;

    void checkDataUpdate();
    const interval = setInterval(() => {
      void checkDataUpdate();
    }, CHECK_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkDataUpdate();
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [dataVersion, checkDataUpdate]);

  useEffect(() => {
    if (available) setMounted(true);
    Animated.timing(progress, {
      toValue: available ? 1 : 0,
      duration: available ? motion.base : motion.fast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !available) setMounted(false);
    });
  }, [available, progress]);

  if (!mounted) return null;

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View
      style={[styles.prompt, { opacity: progress, transform: [{ translateY }] }]}
    >
      <Text style={styles.text}>{t('dataUpdate.available')}</Text>
      <AnimatedPressable
        style={styles.button}
        onPress={() => void applyDataUpdate()}
        accessibilityRole="button"
      >
        <Text style={styles.buttonText}>{t('dataUpdate.refresh')}</Text>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  prompt: {
    maxWidth: '94%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.cinnabar + '4D',
    backgroundColor: colors.parchment + 'F2',
    paddingHorizontal: spacing.lg,
    paddingVertical: 8,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  text: { flexShrink: 1, fontSize: 11, lineHeight: 16, color: colors.ink },
  button: {
    borderRadius: radii.pill,
    backgroundColor: colors.cinnabar,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  buttonText: { fontSize: 11, fontWeight: '600', color: colors.parchment },
});
