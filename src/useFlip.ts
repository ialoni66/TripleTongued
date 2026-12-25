import { ComponentRef, useRef } from 'react';
import { Animated, View } from 'react-native';

const HALF_MS = 130;

/** Squeezes the card shut, swaps its side, then opens it again. */
export function useFlip() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const width = useRef(new Animated.Value(1)).current;

  const flip = (change: () => void) => {
    const to = (toValue: number) =>
      Animated.timing(width, { toValue, duration: HALF_MS, useNativeDriver: true });
    to(0).start(() => {
      change();
      to(1).start();
    });
  };

  return { ref, flip, style: { transform: [{ scaleX: width }] } };
}
