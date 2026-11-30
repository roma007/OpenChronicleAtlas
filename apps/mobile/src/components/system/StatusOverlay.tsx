import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '../../theme';
import { DataUpdatePrompt } from '../common/DataUpdatePrompt';
import { OfflineBanner } from '../common/OfflineBanner';

/**
 * 全局状态浮层：离线横幅与数据更新提示固定在时间轴面板上方，
 * 避免遮挡专题页顶部导航，也不影响各页面自身布局。
 */
export function StatusOverlay() {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.layer, { bottom: insets.bottom + 118 }]}
    >
      <OfflineBanner />
      <DataUpdatePrompt />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: spacing.sm,
  },
});
