import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../constants/colors';
import { GameState } from '../types/game';

interface Props {
  state: GameState;
  bestScore: number;
  goldEarned: number;
  totalGold: number;
  bossGoldBonus?: number;
  onRestart: () => void;
  onHome: () => void;
}

export default function GameOverScreen({ state, bestScore, goldEarned, totalGold, bossGoldBonus = 0, onRestart, onHome }: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const isNewBest = state.score >= bestScore && state.score > 0;

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: false }),
      Animated.spring(slideAnim, { toValue: 0, friction: 8, useNativeDriver: false }),
    ]).start();
  }, []);

  const formatTime = (ms: number) => {
    const secs = Math.floor(ms / 1000);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
      <View style={[styles.container, { paddingTop: topInset + 40, paddingBottom: bottomInset + 20 }]}>
        <Animated.View style={[styles.content, { transform: [{ translateY: slideAnim }] }]}>
          {/* Death header */}
          <View style={styles.header}>
            <View style={styles.deathIcon}>
              <View style={styles.skull} />
            </View>
            <Text style={styles.gameOverText}>FALLEN</Text>
            <Text style={styles.subtitleText}>Your kingdom has been overrun</Text>
          </View>

          {/* Stats */}
          <View style={styles.statsCard}>
            {isNewBest && (
              <View style={styles.newBestBanner}>
                <Text style={styles.newBestText}>NEW BEST SCORE!</Text>
              </View>
            )}

            <View style={styles.statRow}>
              <Text style={styles.statLabel}>SCORE</Text>
              <Text style={[styles.statValue, isNewBest && styles.goldText]}>{state.score.toLocaleString()}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>WAVE REACHED</Text>
              <Text style={styles.statValue}>{state.wave}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>ENEMIES KILLED</Text>
              <Text style={styles.statValue}>{state.kills}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>TIME SURVIVED</Text>
              <Text style={styles.statValue}>{formatTime(state.gameTime)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>LEVEL REACHED</Text>
              <Text style={styles.statValue}>{state.player.level}</Text>
            </View>
          </View>

          {/* Gold Reward */}
          <View style={styles.goldCard}>
            <View style={styles.goldRow}>
              <Text style={styles.goldLabel}>GOLD EARNED</Text>
              <View style={styles.goldEarned}>
                <Text style={styles.goldEarnedIcon}>🪙</Text>
                <Text style={styles.goldEarnedText}>+{goldEarned}</Text>
              </View>
            </View>
            {bossGoldBonus > 0 && (
              <View style={styles.goldRow}>
                <Text style={styles.goldLabel}>  ↳ BOSS BOUNTY</Text>
                <Text style={styles.bossGoldText}>+{bossGoldBonus} 🪙</Text>
              </View>
            )}
            <View style={styles.goldRow}>
              <Text style={styles.goldLabel}>TOTAL GOLD</Text>
              <Text style={styles.goldTotal}>{totalGold.toLocaleString()} 🪙</Text>
            </View>
          </View>

          {/* Weapons used */}
          <View style={styles.weaponsSection}>
            <Text style={styles.weaponsSectionLabel}>WEAPONS</Text>
            <View style={styles.weaponsList}>
              {state.weapons.map(w => {
                const wColors: Record<string, string> = {
                  chakram: colors.chakramColor,
                  boomerang: colors.boomerangColor,
                  withdraw: colors.withdrawColor,
                  fireball: colors.fireballColor,
                  lightning: colors.lightningColor,
                };
                return (
                  <View key={w.id} style={[styles.weaponChip, { borderColor: wColors[w.id] || '#aaa' }]}>
                    <Text style={[styles.weaponChipText, { color: wColors[w.id] || '#aaa' }]}>
                      {w.name} Lv{w.level}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Buttons */}
          <TouchableOpacity style={styles.restartButton} onPress={onRestart} activeOpacity={0.85}>
            <Text style={styles.restartText}>PLAY AGAIN</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.titleButton} onPress={onHome} activeOpacity={0.85}>
            <Text style={styles.titleButtonText}>Main Menu</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 3, 10, 0.95)',
    zIndex: 200,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  content: {
    width: '100%',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  deathIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2a0a0a',
    borderWidth: 2,
    borderColor: colors.healthRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  skull: {
    width: 30,
    height: 26,
    backgroundColor: colors.text,
    borderRadius: 8,
  },
  gameOverText: {
    color: colors.healthRed,
    fontSize: 36,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 4,
    marginBottom: 6,
  },
  subtitleText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  statsCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 16,
    marginBottom: 12,
  },
  newBestBanner: {
    backgroundColor: colors.gold + '22',
    borderRadius: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.gold + '55',
    alignItems: 'center',
    marginBottom: 12,
  },
  newBestText: {
    color: colors.gold,
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.5,
  },
  statValue: {
    color: colors.text,
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
  },
  goldText: {
    color: colors.gold,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  goldCard: {
    width: '100%',
    backgroundColor: 'rgba(255,221,0,0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,221,0,0.2)',
    padding: 14,
    marginBottom: 12,
    gap: 8,
  },
  goldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goldLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.5,
  },
  goldEarned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  goldEarnedIcon: {
    fontSize: 14,
  },
  goldEarnedText: {
    color: colors.gold,
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  goldTotal: {
    color: colors.gold,
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  bossGoldText: {
    color: colors.gold,
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    opacity: 0.85,
  },
  weaponsSection: {
    width: '100%',
    marginBottom: 20,
  },
  weaponsSectionLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  weaponsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  weaponChip: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  weaponChipText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  restartButton: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
  },
  restartText: {
    color: '#fff',
    fontSize: 17,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.5,
  },
  titleButton: {
    paddingVertical: 12,
  },
  titleButtonText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
