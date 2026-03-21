import React, { useRef } from 'react';
import { View, StyleSheet, PanResponder, Animated } from 'react-native';
import { Vec2 } from '../types/game';

interface Props {
  onMove: (direction: Vec2) => void;
  size?: number;
}

export default function Joystick({ onMove, size = 130 }: Props) {
  const knobSize = size * 0.4;
  const maxRadius = (size - knobSize) / 2 - 4;

  const knobPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        // allow gesture
      },
      onPanResponderMove: (_, gestureState) => {
        const { dx, dy } = gestureState;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const clampedDist = Math.min(dist, maxRadius);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clampedDist;
        const ky = Math.sin(angle) * clampedDist;

        knobPos.setValue({ x: kx, y: ky });

        const norm: Vec2 = {
          x: clampedDist > 5 ? Math.cos(angle) : 0,
          y: clampedDist > 5 ? Math.sin(angle) : 0,
        };
        onMove(norm);
      },
      onPanResponderRelease: () => {
        knobPos.setValue({ x: 0, y: 0 });
        onMove({ x: 0, y: 0 });
      },
      onPanResponderTerminate: () => {
        knobPos.setValue({ x: 0, y: 0 });
        onMove({ x: 0, y: 0 });
      },
    })
  ).current;

  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      {...panResponder.panHandlers}
    >
      {/* Direction indicators */}
      <View style={styles.arrowUp} />
      <View style={styles.arrowDown} />
      <View style={styles.arrowLeft} />
      <View style={styles.arrowRight} />

      {/* Knob */}
      <Animated.View
        style={[
          styles.knob,
          {
            width: knobSize,
            height: knobSize,
            borderRadius: knobSize / 2,
            transform: [{ translateX: knobPos.x }, { translateY: knobPos.y }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
    shadowColor: '#4db8ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 10,
    elevation: 6,
  },
  arrowUp: {
    position: 'absolute',
    top: 10,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'rgba(255,255,255,0.3)',
  },
  arrowDown: {
    position: 'absolute',
    bottom: 10,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: 'rgba(255,255,255,0.3)',
  },
  arrowLeft: {
    position: 'absolute',
    left: 10,
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderRightWidth: 10,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: 'rgba(255,255,255,0.3)',
  },
  arrowRight: {
    position: 'absolute',
    right: 10,
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 10,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: 'rgba(255,255,255,0.3)',
  },
});
