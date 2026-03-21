import React from 'react';
import { Text, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, withSpring } from 'react-native-reanimated';

interface Props {
  value: number;
  isCrit: boolean;
  x: number;
  y: number;
}

export default function DamageNumber({ value, isCrit, x, y }: Props) {
  return null; // Rendered inside SVG canvas now
}
