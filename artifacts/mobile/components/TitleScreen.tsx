import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../constants/colors';

interface Props {
  bestScore: number;
  onStart: () => void;
}

export default function TitleScreen({ bestScore, onStart }: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 900, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: false }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -8, duration: 2000, useNativeDriver: false }),
        Animated.timing(floatAnim, { toValue: 0, duration: 2000, useNativeDriver: false }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1500, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 1500, useNativeDriver: false }),
      ])
    ).start();
  }, []);

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });

  return (
    <View style={[styles.container, { paddingTop: topInset, paddingBottom: bottomInset + 20 }]}>
      {/* Background grid */}
      <View style={styles.bgGrid} />

      {/* Title area */}
      <View style={styles.titleArea}>
        <Animated.Text style={[styles.kingdomText, { opacity: glowOpacity }]}>
          KINGDOM
        </Animated.Text>
        <Animated.View style={{ transform: [{ translateY: floatAnim }] }}>
          <Text style={styles.survivorsText}>SURVIVORS</Text>
        </Animated.View>
        <View style={styles.subtitleRow}>
          <View style={styles.subtitleLine} />
          <Text style={styles.subtitleText}>SURVIVE THE HORDE</Text>
          <View style={styles.subtitleLine} />
        </View>
      </View>

      {/* Fake pixel character */}
      <View style={styles.heroArea}>
        <Animated.View style={[styles.heroSprite, { transform: [{ translateY: floatAnim }, { scale: pulseAnim }] }]}>
          {/* pixel sword hero */}
          <View style={styles.heroHelmet} />
          <View style={styles.heroHead} />
          <View style={styles.heroVisor} />
          <View style={styles.heroBody} />
          <View style={styles.heroSword} />
        </Animated.View>
      </View>

      {/* Info cards */}
      <View style={styles.infoRow}>
        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>AUTO</Text>
          <Text style={styles.infoValue}>ATTACK</Text>
        </View>
        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>COLLECT</Text>
          <Text style={styles.infoValue}>UPGRADES</Text>
        </View>
        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>SURVIVE</Text>
          <Text style={styles.infoValue}>WAVES</Text>
        </View>
      </View>

      {/* Best score */}
      {bestScore > 0 && (
        <Text style={styles.bestScore}>BEST: {bestScore.toLocaleString()}</Text>
      )}

      {/* Start button */}
      <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
        <TouchableOpacity style={styles.startButton} onPress={onStart} activeOpacity={0.85}>
          <Text style={styles.startText}>TAP TO PLAY</Text>
        </TouchableOpacity>
      </Animated.View>

      <Text style={styles.versionText}>v1.0</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0810',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  bgGrid: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0a0810',
  },
  titleArea: {
    alignItems: 'center',
    marginTop: 20,
  },
  kingdomText: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    color: colors.gold,
    letterSpacing: 8,
    marginBottom: 4,
  },
  survivorsText: {
    fontSize: 46,
    fontFamily: 'Inter_700Bold',
    color: colors.text,
    letterSpacing: 3,
    textShadowColor: colors.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  subtitleLine: {
    width: 30,
    height: 1,
    backgroundColor: colors.textMuted,
  },
  subtitleText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 2,
  },
  heroArea: {
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSprite: {
    width: 60,
    height: 100,
    alignItems: 'center',
    position: 'relative',
  },
  heroHelmet: {
    width: 44,
    height: 16,
    backgroundColor: '#3a70ba',
    borderRadius: 4,
    marginBottom: 0,
  },
  heroHead: {
    width: 38,
    height: 26,
    backgroundColor: '#c8a464',
    marginBottom: 0,
  },
  heroVisor: {
    position: 'absolute',
    top: 22,
    width: 28,
    height: 8,
    backgroundColor: '#4db8ff',
    borderRadius: 2,
    shadowColor: '#4db8ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  heroBody: {
    width: 46,
    height: 44,
    backgroundColor: '#2a5a9a',
    borderRadius: 2,
  },
  heroSword: {
    position: 'absolute',
    right: 0,
    top: 20,
    width: 8,
    height: 50,
    backgroundColor: '#aaa',
    borderRadius: 2,
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  infoCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 12,
    alignItems: 'center',
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 9,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1,
    marginBottom: 2,
  },
  infoValue: {
    color: colors.primary,
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 0.5,
  },
  bestScore: {
    color: colors.gold,
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1,
  },
  startButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 48,
    paddingVertical: 18,
    borderRadius: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
  },
  startText: {
    color: '#fff',
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 2,
  },
  versionText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
});
