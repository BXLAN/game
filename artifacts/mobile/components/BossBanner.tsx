import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { WaveType } from '../types/game';
import { WAVE_TYPE_CONFIGS } from '../engine/gameLogic';

interface Props {
  visible: boolean;
  waveType?: WaveType;
  onDone: () => void;
}

export default function BossBanner({ visible, waveType = 'standard', onDone }: Props) {
  const slideY = useRef(new Animated.Value(-140)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.6)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  const cfg = WAVE_TYPE_CONFIGS[waveType];

  useEffect(() => {
    if (!visible) return;

    slideY.setValue(-140);
    opacity.setValue(0);
    scale.setValue(0.6);
    glowAnim.setValue(0);

    Animated.sequence([
      Animated.parallel([
        Animated.spring(slideY, {
          toValue: 0,
          friction: 6,
          tension: 110,
          useNativeDriver: false,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: false,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 5,
          tension: 130,
          useNativeDriver: false,
        }),
      ]),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 280, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0, duration: 280, useNativeDriver: false }),
        ]),
        { iterations: 2 }
      ),
      Animated.delay(200),
      Animated.parallel([
        Animated.timing(slideY, {
          toValue: -140,
          duration: 380,
          useNativeDriver: false,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: false,
        }),
      ]),
    ]).start(() => onDone());
  }, [visible, waveType]);

  if (!visible) return null;

  const borderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#cc2200', '#ff6600'],
  });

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
      <Animated.View style={[styles.inner, { borderColor }]}>
        <Text style={styles.warningIcon}>⚠</Text>
        <Text style={styles.bossLabel}>BOSS</Text>
        <Text style={[styles.bossName, { color: cfg.color }]}>{cfg.bossName.toUpperCase()}</Text>
        <View style={styles.divider} />
        <Text style={styles.subtitle}>PREPARE YOURSELF</Text>
      </Animated.View>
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
    zIndex: 250,
  },
  inner: {
    backgroundColor: 'rgba(20, 2, 2, 0.94)',
    borderWidth: 2.5,
    borderColor: '#cc2200',
    borderRadius: 14,
    paddingHorizontal: 44,
    paddingVertical: 16,
    alignItems: 'center',
    minWidth: 220,
    shadowColor: '#ff2200',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 18,
  },
  warningIcon: {
    fontSize: 22,
    color: '#ff4400',
    marginBottom: 2,
  },
  bossLabel: {
    color: '#ff2200',
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 6,
    marginBottom: 0,
  },
  bossName: {
    fontSize: 36,
    fontFamily: 'Inter_700Bold',
    lineHeight: 42,
  },
  divider: {
    width: 50,
    height: 2.5,
    backgroundColor: '#ff2200',
    borderRadius: 2,
    marginBottom: 5,
  },
  subtitle: {
    color: '#ff9966',
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 3,
  },
});
