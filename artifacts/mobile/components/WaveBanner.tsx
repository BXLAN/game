import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import colors from '../constants/colors';
import { WaveType } from '../types/game';
import { WAVE_TYPE_CONFIGS } from '../engine/gameLogic';

interface Props {
  wave: number;
  waveType?: WaveType;
  visible: boolean;
  onDone: () => void;
}

export default function WaveBanner({ wave, waveType = 'standard', visible, onDone }: Props) {
  const slideY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.7)).current;

  const cfg = WAVE_TYPE_CONFIGS[waveType];

  useEffect(() => {
    if (!visible) return;

    slideY.setValue(-120);
    opacity.setValue(0);
    scale.setValue(0.7);

    Animated.sequence([
      Animated.parallel([
        Animated.spring(slideY, {
          toValue: 0,
          friction: 7,
          tension: 100,
          useNativeDriver: false,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: false,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 6,
          tension: 120,
          useNativeDriver: false,
        }),
      ]),
      Animated.delay(1800),
      Animated.parallel([
        Animated.timing(slideY, {
          toValue: -120,
          duration: 350,
          useNativeDriver: false,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 280,
          useNativeDriver: false,
        }),
      ]),
    ]).start(() => onDone());
  }, [visible, wave, waveType]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.banner,
        {
          transform: [{ translateY: slideY }, { scale }],
          opacity,
          pointerEvents: 'none',
        },
      ]}
    >
      <View style={[styles.inner, { borderColor: cfg.color }]}>
        <Text style={styles.waveLabel}>WAVE</Text>
        <Text style={styles.waveNumber}>{wave}</Text>
        <View style={[styles.divider, { backgroundColor: cfg.color }]} />
        <Text style={[styles.waveTypeName, { color: cfg.color }]}>{cfg.displayName.toUpperCase()}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 160,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 200,
  },
  inner: {
    backgroundColor: 'rgba(8, 6, 20, 0.92)',
    borderWidth: 2,
    borderRadius: 12,
    paddingHorizontal: 40,
    paddingVertical: 14,
    alignItems: 'center',
    minWidth: 200,
  },
  waveLabel: {
    color: '#aaaacc',
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 4,
    marginBottom: 0,
  },
  waveNumber: {
    color: '#ffffff',
    fontSize: 52,
    fontFamily: 'Inter_700Bold',
    lineHeight: 58,
  },
  divider: {
    width: 40,
    height: 2,
    borderRadius: 1,
    marginBottom: 4,
  },
  waveTypeName: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 3,
  },
});
