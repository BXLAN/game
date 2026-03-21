import React, { useRef, useCallback } from 'react';
import { View, StyleSheet, PanResponder } from 'react-native';
import { Vec2 } from '../types/game';
import colors from '../constants/colors';

interface Props {
  onMove: (direction: Vec2) => void;
  size?: number;
}

const JOYSTICK_SIZE = 120;
const KNOB_SIZE = 50;

export default function Joystick({ onMove, size = JOYSTICK_SIZE }: Props) {
  const knobSize = size * 0.42;
  const maxRadius = (size - knobSize) / 2 - 4;
  const knobPosRef = useRef<Vec2>({ x: 0, y: 0 });
  const knobViewRef = useRef<View>(null);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {},
      onPanResponderMove: (_, gestureState) => {
        const { dx, dy } = gestureState;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const clampedDist = Math.min(dist, maxRadius);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clampedDist;
        const ky = Math.sin(angle) * clampedDist;
        knobPosRef.current = { x: kx, y: ky };

        if (knobViewRef.current) {
          (knobViewRef.current as any).setNativeProps({
            style: {
              transform: [{ translateX: kx }, { translateY: ky }],
            },
          });
        }

        const normalized: Vec2 = {
          x: clampedDist > 4 ? Math.cos(angle) : 0,
          y: clampedDist > 4 ? Math.sin(angle) : 0,
        };
        onMove(normalized);
      },
      onPanResponderRelease: () => {
        knobPosRef.current = { x: 0, y: 0 };
        if (knobViewRef.current) {
          (knobViewRef.current as any).setNativeProps({
            style: {
              transform: [{ translateX: 0 }, { translateY: 0 }],
            },
          });
        }
        onMove({ x: 0, y: 0 });
      },
      onPanResponderTerminate: () => {
        onMove({ x: 0, y: 0 });
      },
    })
  ).current;

  return (
    <View
      style={[styles.base, { width: size, height: size, borderRadius: size / 2 }]}
      {...panResponder.panHandlers}
    >
      <View
        ref={knobViewRef}
        style={[
          styles.knob,
          {
            width: knobSize,
            height: knobSize,
            borderRadius: knobSize / 2,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: {
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
    shadowColor: '#4db8ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
});
