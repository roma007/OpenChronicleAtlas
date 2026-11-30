import { useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { motion } from '../../theme';

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
};

/**
 * 带按压缩放过渡的 Pressable。
 * Web 端按钮用 120ms ease 的 transform 过渡，这里沿用同一时长与缓动，
 * 让移动端按钮、卡片与标记的按压反馈和 Web 对齐。
 */
export function AnimatedPressable({
  style,
  onPressIn,
  onPressOut,
  ...rest
}: Props) {
  const press = useRef(new Animated.Value(0)).current;

  const animate = (toValue: number) => {
    Animated.timing(press, {
      toValue,
      duration: motion.fast,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const scale = press.interpolate({
    inputRange: [0, 1],
    outputRange: [1, motion.pressScale],
  });

  return (
    <AnimatedPressableBase
      {...rest}
      onPressIn={(event) => {
        animate(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animate(0);
        onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}
