import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import colors from '../constants/colors';

interface Props {
  wave: number;
  visible: boolean;
  onDone: () => void;
}

export default function WaveBanner({ wave, visible, onDone }: Props) {
  const slideY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.7)).current;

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
      Animated.delay(1400),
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
  }, [visible, wave]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.banner,
        {
          transform: [
            { translateY: slideY },
            { scale },
          ],
          opacity,
          pointerEvents: 'none',
        },
      ]}
    >
      <View style={styles.inner}>
        <Text style={styles.waveLabel}>WAVE</Text>
        <Text style={styles.waveNumber}>{wave}</Text>
        <View style={styles.divider} />
        <Text style={styles.subtitle}>BEGINS</Text>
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
    borderColor: colors.gold,
    borderRadius: 12,
    paddingHorizontal: 40,
    paddingVertical: 14,
    alignItems: 'center',
    minWidth: 200,
  },
  waveLabel: {
    color: colors.gold,
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 4,
    marginBottom: 0,
  },
  waveNumber: {
    color: colors.text,
    fontSize: 52,
    fontFamily: 'Inter_700Bold',
    lineHeight: 58,
  },
  divider: {
    width: 40,
    height: 2,
    backgroundColor: colors.gold,
    borderRadius: 1,
    marginBottom: 4,
  },
  subtitle: {
    color: colors.textSecondary,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 3,
  },
});
