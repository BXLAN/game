import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GameState } from '../types/game';
import colors from '../constants/colors';

interface Props {
  state: GameState;
}

function formatTime(ms: number): string {
  const secs = Math.ceil(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function WeaponIcon({ type, count, level }: { type: string; count: number; level: number }) {
  const iconColors: Record<string, string> = {
    chakram: colors.chakramColor,
    boomerang: colors.boomerangColor,
    withdraw: colors.withdrawColor,
    fireball: colors.fireballColor,
    lightning: colors.lightningColor,
  };
  const col = iconColors[type] || '#fff';

  return (
    <View style={[styles.weaponIcon, { borderColor: col }]}>
      <View style={[styles.weaponIconInner, { backgroundColor: col + '33' }]}>
        <View style={[styles.weaponDot, { backgroundColor: col }]} />
      </View>
      {level > 1 && (
        <View style={styles.weaponLevel}>
          <Text style={styles.weaponLevelText}>{level}</Text>
        </View>
      )}
    </View>
  );
}

export default function HUD({ state }: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  const hpPct = state.player.hp / state.player.maxHp;
  const xpPct = state.player.xp / state.player.xpToNext;
  const wavePct = 1 - state.waveTimer / state.waveDuration;

  return (
    <View style={[styles.hud, { paddingTop: topInset + 4, pointerEvents: 'none' }]}>
      {/* Top bar */}
      <View style={styles.topRow}>
        {/* HP */}
        <View style={styles.statContainer}>
          <View style={styles.statLabelRow}>
            <View style={styles.heartIcon} />
            <Text style={styles.statValue}>{Math.ceil(state.player.hp)}/{state.player.maxHp}</Text>
          </View>
          <View style={styles.barBg}>
            <View style={[styles.bar, styles.hpBar, { width: `${Math.max(0, hpPct * 100)}%` as any }]} />
          </View>
        </View>

        {/* Center info */}
        <View style={styles.centerInfo}>
          <Text style={styles.waveText}>WAVE {state.wave}</Text>
          <Text style={styles.timerText}>{formatTime(state.waveTimer)}</Text>
        </View>

        {/* Kill counter */}
        <View style={styles.killsContainer}>
          <Text style={styles.killsLabel}>KILLS</Text>
          <Text style={styles.killsValue}>{state.kills}</Text>
        </View>
      </View>

      {/* Wave progress bar */}
      <View style={styles.waveBarBg}>
        <View style={[styles.waveBar, { width: `${wavePct * 100}%` as any }]} />
      </View>

      {/* XP bar */}
      <View style={styles.xpBarBg}>
        <View style={[styles.xpBar, { width: `${xpPct * 100}%` as any }]} />
      </View>

      {/* Level */}
      <View style={styles.levelBadge}>
        <Text style={styles.levelText}>Lv{state.player.level}</Text>
      </View>

      {/* Weapons row at bottom-ish */}
      <View style={styles.weaponsRow}>
        {state.weapons.map(w => (
          <WeaponIcon key={w.id} type={w.id} count={w.count} level={w.level} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hud: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  statContainer: {
    flex: 1,
    marginRight: 8,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  heartIcon: {
    width: 10,
    height: 10,
    backgroundColor: colors.healthRed,
    borderRadius: 2,
    marginRight: 4,
  },
  statValue: {
    color: colors.text,
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  barBg: {
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  bar: {
    height: '100%',
    borderRadius: 4,
  },
  hpBar: {
    backgroundColor: colors.healthRed,
  },
  centerInfo: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  waveText: {
    color: colors.gold,
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.5,
  },
  timerText: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
  },
  killsContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  killsLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1,
  },
  killsValue: {
    color: colors.text,
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
  },
  waveBarBg: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 2,
  },
  waveBar: {
    height: '100%',
    backgroundColor: colors.gold,
    borderRadius: 2,
  },
  xpBarBg: {
    height: 5,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(77,136,255,0.3)',
  },
  xpBar: {
    height: '100%',
    backgroundColor: colors.xpBlue,
    borderRadius: 3,
  },
  levelBadge: {
    position: 'absolute',
    right: 12,
    bottom: -16,
    backgroundColor: colors.xpBlue,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  levelText: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
  },
  weaponsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 24,
  },
  weaponIcon: {
    width: 36,
    height: 36,
    borderRadius: 6,
    borderWidth: 2,
    overflow: 'hidden',
    position: 'relative',
  },
  weaponIconInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weaponDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  weaponLevel: {
    position: 'absolute',
    bottom: 1,
    right: 2,
  },
  weaponLevelText: {
    color: '#ffd700',
    fontSize: 9,
    fontFamily: 'Inter_700Bold',
  },
});
