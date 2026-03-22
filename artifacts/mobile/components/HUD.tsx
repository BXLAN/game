import React from 'react';
import { View, Text, StyleSheet, Platform, type DimensionValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

const WEAPON_ICONS: Record<string, { symbol: string; bg: string; border: string }> = {
  chakram: { symbol: '◎', bg: '#003344', border: colors.chakramColor },
  boomerang: { symbol: '↩', bg: '#220044', border: colors.boomerangColor },
  withdraw: { symbol: '✦', bg: '#330022', border: colors.withdrawColor },
  fireball: { symbol: '🔥', bg: '#331100', border: colors.fireballColor },
  lightning: { symbol: '⚡', bg: '#333300', border: colors.lightningColor },
};

function WeaponIcon({ type, level }: { type: string; level: number }) {
  const cfg = WEAPON_ICONS[type] || { symbol: '?', bg: '#222', border: '#888' };
  return (
    <View style={[styles.weaponIcon, { borderColor: cfg.border, backgroundColor: cfg.bg }]}>
      <Text style={[styles.weaponSymbol, { color: cfg.border }]}>{cfg.symbol}</Text>
      {level > 1 && (
        <View style={[styles.weaponLevel, { backgroundColor: cfg.border + 'cc' }]}>
          <Text style={styles.weaponLevelText}>{level}</Text>
        </View>
      )}
    </View>
  );
}

function PassiveIcon({ type }: { type: string }) {
  const passiveColors: Record<string, string> = {
    speed: '#44ddaa',
    hpRegen: '#ee4444',
    armor: '#aabbcc',
    magnet: '#bb44ff',
  };
  const passiveLetters: Record<string, string> = {
    speed: 'S', hpRegen: 'R', armor: 'A', magnet: 'M',
  };
  const col = passiveColors[type] || '#aaa';
  const letter = passiveLetters[type] || '?';
  return (
    <View style={[styles.weaponIcon, { borderColor: col, borderStyle: 'dashed' }]}>
      <View style={[styles.weaponIconInner, { backgroundColor: col + '22' }]}>
        <Text style={{ color: col, fontSize: 12, fontFamily: 'Inter_700Bold' }}>{letter}</Text>
      </View>
    </View>
  );
}

export default function HUD({ state }: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;

  const hpPct = state.player.hp / state.player.maxHp;
  const xpPct = state.player.xp / state.player.xpToNext;
  const wavePct = 1 - state.waveTimer / state.waveDuration;

  // Find boss
  const boss = state.enemies.find(e => e.isBoss);
  const bossHpPct = boss ? boss.hp / boss.maxHp : 0;

  const bossBarWidth: DimensionValue = `${Math.max(0, bossHpPct * 100)}%` as any;
  const hpBarWidth: DimensionValue = `${Math.max(0, hpPct * 100)}%` as any;
  const waveBarWidth: DimensionValue = `${Math.max(0, wavePct * 100)}%` as any;
  const xpBarWidth: DimensionValue = `${Math.max(0, xpPct * 100)}%` as any;

  const hpBarColor = hpPct > 0.5 ? colors.healthRed
    : hpPct > 0.25 ? '#ff8833'
    : '#ff2255';

  return (
    <View style={[styles.hud, { paddingTop: topInset + 4, pointerEvents: 'none' }]}>
      {/* Boss HP bar */}
      {boss && (
        <View style={styles.bossBarContainer}>
          <Text style={styles.bossLabel}>⚠ BOSS</Text>
          <View style={styles.bossBarBg}>
            <View style={[styles.bossBar, { width: bossBarWidth }]} />
          </View>
          <Text style={styles.bossHpText}>{Math.ceil(boss.hp)}</Text>
        </View>
      )}

      {/* Top bar */}
      <View style={styles.topRow}>
        {/* HP */}
        <View style={styles.statContainer}>
          <View style={styles.statLabelRow}>
            <View style={styles.heartIcon} />
            <Text style={styles.statValue}>{Math.ceil(state.player.hp)}/{state.player.maxHp}</Text>
          </View>
          <View style={styles.barBg}>
            <View style={[styles.bar, { width: hpBarWidth, backgroundColor: hpBarColor }]} />
            <View style={styles.barShine} />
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
        <View style={[styles.waveBar, { width: waveBarWidth }]} />
        <View style={styles.waveBarShine} />
      </View>
      <Text style={styles.waveBarLabel}>WAVE PROGRESS</Text>

      {/* XP bar */}
      <View style={styles.xpBarBg}>
        <View style={[styles.xpBar, { width: xpBarWidth }]} />
        <View style={styles.xpBarShine} />
      </View>

      {/* Level badge */}
      <View style={styles.levelBadge}>
        <Text style={styles.levelText}>LV{state.player.level}</Text>
      </View>

      {/* Weapons + passives row */}
      <View style={styles.weaponsRow}>
        {state.weapons.map(w => (
          <WeaponIcon key={w.id} type={w.id} level={w.level} />
        ))}
        {/* Unique passives */}
        {[...new Set(state.player.passives)].map(p => (
          <PassiveIcon key={p} type={p} />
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
    paddingHorizontal: 10,
  },
  bossBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#ff2244',
    gap: 8,
  },
  bossLabel: {
    color: '#ff2244',
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
    minWidth: 44,
  },
  bossBarBg: {
    flex: 1,
    height: 10,
    backgroundColor: 'rgba(255,0,0,0.2)',
    borderRadius: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#ff224466',
  },
  bossBar: {
    height: '100%',
    backgroundColor: '#ff2244',
    borderRadius: 5,
  },
  bossHpText: {
    color: '#ff8899',
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    minWidth: 40,
    textAlign: 'right',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  statContainer: {
    flex: 1,
    marginRight: 8,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  heartIcon: {
    width: 11,
    height: 11,
    backgroundColor: colors.healthRed,
    borderRadius: 2,
    marginRight: 5,
    borderWidth: 1,
    borderColor: '#ff8888',
  },
  statValue: {
    color: colors.text,
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
  barBg: {
    height: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
    position: 'relative',
  },
  bar: {
    height: '100%',
    borderRadius: 2,
  },
  barShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 2,
  },
  centerInfo: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  waveText: {
    color: colors.gold,
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 2,
  },
  timerText: {
    color: colors.text,
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
  },
  killsContainer: {
    flex: 1,
    alignItems: 'flex-end',
  },
  killsLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.5,
  },
  killsValue: {
    color: colors.text,
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
  },
  waveBarBg: {
    height: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,220,0,0.3)',
    marginBottom: 1,
    position: 'relative',
  },
  waveBar: {
    height: '100%',
    backgroundColor: colors.gold,
    borderRadius: 2,
  },
  waveBarShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 2,
  },
  waveBarLabel: {
    color: colors.textMuted,
    fontSize: 7,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1.5,
    textAlign: 'right',
    marginBottom: 3,
  },
  xpBarBg: {
    height: 7,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 3,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(68,136,255,0.4)',
    position: 'relative',
  },
  xpBar: {
    height: '100%',
    backgroundColor: colors.xpBlue,
    borderRadius: 2,
  },
  xpBarShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '50%',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 2,
  },
  levelBadge: {
    position: 'absolute',
    right: 10,
    bottom: -18,
    backgroundColor: colors.xpBlue,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#88aaff',
  },
  levelText: {
    color: '#fff',
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
  },
  weaponsRow: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 24,
    flexWrap: 'wrap',
  },
  weaponIcon: {
    width: 40,
    height: 40,
    borderRadius: 6,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  weaponIconInner: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weaponSymbol: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  weaponLevel: {
    position: 'absolute',
    bottom: 1,
    right: 2,
    paddingHorizontal: 2,
    borderRadius: 3,
  },
  weaponLevelText: {
    color: '#fff',
    fontSize: 9,
    fontFamily: 'Inter_700Bold',
  },
});
