import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import { motion } from '../../theme';

interface RevealProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** 入场时的垂直位移（像素），负值表示从上方滑入。 */
  offset?: number;
  duration?: number;
}

/**
 * 面板入场过渡：淡入 + 轻微位移。
 * 用于时间轴、顶部栏这类随数据出现/切换的面板，避免生硬地瞬间出现。
 */
export function Reveal({
  children,
  style,
  offset = 12,
  duration = motion.slow,
}: RevealProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress, duration]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [offset, 0],
  });

  return (
    <Animated.View
      style={[style, { opacity: progress, transform: [{ translateY }] }]}
    >
      {children}
    </Animated.View>
  );
}
