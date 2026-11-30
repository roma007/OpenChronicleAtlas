import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';
import { useI18n } from '../../hooks/useI18n';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, motion, radii, spacing } from '../../theme';

/**
 * 离线横幅：数据回退到缓存时提示「当前离线，已缓存内容仍可浏览」。
 * 与 Web 端 OfflineBanner 文案一致，出现/消失带淡入位移过渡。
 */
export function OfflineBanner() {
  const offline = useAtlasStore((state) => state.fromCache);
  const { t } = useI18n();
  const [mounted, setMounted] = useState(offline);
  const progress = useRef(new Animated.Value(offline ? 1 : 0)).current;

  useEffect(() => {
    if (offline) setMounted(true);
    Animated.timing(progress, {
      toValue: offline ? 1 : 0,
      duration: offline ? motion.base : motion.fast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !offline) setMounted(false);
    });
  }, [offline, progress]);

  if (!mounted) return null;

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.banner, { opacity: progress, transform: [{ translateY }] }]}
    >
      <Text style={styles.text}>{t('offline.banner')}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ochre + '80',
    backgroundColor: colors.ochre + 'F2',
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    shadowColor: colors.ink,
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  text: { fontSize: 11, color: colors.ink, textAlign: 'center' },
});
