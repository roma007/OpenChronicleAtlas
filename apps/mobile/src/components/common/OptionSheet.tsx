import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnimatedPressable } from './AnimatedPressable';
import { colors, radii, spacing } from '../../theme';

export interface OptionItem<T extends string | number> {
  value: T;
  label: string;
}

/**
 * 移动端下拉选择：按钮 + 底部弹层。
 * React Native 没有原生 <select>，用这套替代 Web 端的 select，外观保持一致。
 */
export function OptionSheet<T extends string | number>({
  visible,
  title,
  options,
  value,
  onSelect,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: Array<OptionItem<T>>;
  value: T;
  onSelect: (value: T) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          onStartShouldSetResponder={() => true}
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}
        >
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {options.map((option) => {
              const active = option.value === value;
              return (
                <AnimatedPressable
                  key={String(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    onSelect(option.value);
                    onClose();
                  }}
                  style={[styles.row, active && styles.rowActive]}
                >
                  <Text style={[styles.rowText, active && styles.rowTextActive]}>
                    {option.label}
                  </Text>
                  <Text style={[styles.check, active && styles.checkActive]}>
                    {active ? '✓' : ''}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  sheet: {
    maxHeight: '64%',
    backgroundColor: colors.parchment,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.ink + '22',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  list: { flexGrow: 0 },
  listContent: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 12,
    borderRadius: radii.sm,
  },
  rowActive: { backgroundColor: colors.cinnabar + '12' },
  rowText: { flex: 1, fontSize: 14, color: colors.inkSoft },
  rowTextActive: { color: colors.cinnabar, fontWeight: '600' },
  check: { fontSize: 13, color: colors.cinnabar, width: 16, textAlign: 'right' },
  checkActive: { color: colors.cinnabar },
});
