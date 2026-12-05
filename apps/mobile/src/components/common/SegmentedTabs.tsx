import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AnimatedPressable } from './AnimatedPressable';
import { colors, radii } from '../../theme';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
}

/**
 * 胶囊分段标签：深色轨道 + 朱砂滑块。
 * 与 Web 端图例页签、文字/语音切换共用同一套视觉（300ms ease-out 平移）。
 */
export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  accessibilityLabel,
  fullWidth = false,
  minTabWidth = 56,
}: {
  items: Array<SegmentedTabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  accessibilityLabel: string;
  /** 撑满父容器；默认按内容宽度排列（用于文字/语音两段标签）。 */
  fullWidth?: boolean;
  minTabWidth?: number;
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === value),
  );
  const indicator = useRef(new Animated.Value(activeIndex)).current;

  useEffect(() => {
    Animated.timing(indicator, {
      toValue: activeIndex,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeIndex, indicator]);

  const segmentWidth =
    trackWidth > 0 ? Math.max(0, (trackWidth - 8) / items.length) : 0;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
      style={[styles.track, fullWidth ? styles.trackFull : styles.trackInline]}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.indicator,
            {
              width: segmentWidth,
              transform: [
                {
                  translateX: indicator.interpolate({
                    inputRange: [0, Math.max(1, items.length - 1)],
                    outputRange: [0, segmentWidth * (items.length - 1)],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      {items.map((item) => {
        const active = item.id === value;
        return (
          <AnimatedPressable
            key={item.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item.id)}
            style={[
              styles.tab,
              fullWidth ? styles.tabFull : { minWidth: minTabWidth },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[styles.tabText, active && styles.tabTextActive]}
            >
              {item.label}
            </Text>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.parchmentDeep,
  },
  trackInline: { alignSelf: 'flex-start' },
  trackFull: { alignSelf: 'stretch' },
  indicator: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.cinnabar,
    shadowColor: colors.cinnabar,
    shadowOpacity: 0.32,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tab: {
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  tabFull: { flex: 1 },
  tabText: {
    fontSize: 11,
    color: colors.inkSoft,
  },
  tabTextActive: { color: colors.parchment },
});
