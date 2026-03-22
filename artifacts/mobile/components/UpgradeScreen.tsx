import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Weapon, PassiveUpgrade, UpgradeOption } from '../types/game';
import colors from '../constants/colors';
import { TAG_COLORS } from '../engine/weaponDefs';

interface Props {
  choices: UpgradeOption[];
  currentWeapons: Weapon[];
  currentPassives: string[];
  wave: number;
  onSelect: (choice: UpgradeOption) => void;
}

function TagBadge({ tag }: { tag: string }) {
  const color = TAG_COLORS[tag] || '#aaa';
  return (
    <View style={[styles.tagBadge, { borderColor: color, backgroundColor: color + '22' }]}>
      <Text style={[styles.tagText, { color }]}>{tag}</Text>
    </View>
  );
}

function WeaponCard({
  weapon,
  isOwned,
  onSelect,
}: {
  weapon: Weapon;
  isOwned: boolean;
  onSelect: () => void;
}) {
  const primaryTag = weapon.tags[0];
  const borderColor = TAG_COLORS[primaryTag] || '#4a3880';

  const weaponColorMap: Record<string, string> = {
    chakram: colors.chakramColor,
    boomerang: colors.boomerangColor,
    withdraw: colors.withdrawColor,
    fireball: colors.fireballColor,
    lightning: colors.lightningColor,
  };
  const wColor = weaponColorMap[weapon.id] || '#fff';

  return (
    <TouchableOpacity onPress={onSelect} activeOpacity={0.85} style={styles.cardWrapper}>
      <View style={[styles.card, { borderColor }]}>
        <View style={[styles.iconArea, { backgroundColor: wColor + '22', borderColor: wColor + '44' }]}>
          <View style={[styles.weaponOrb, { backgroundColor: wColor }]} />
          <View style={[styles.weaponRing, { borderColor: wColor }]} />
          {isOwned && (
            <View style={styles.levelBadge}>
              <Text style={styles.levelBadgeText}>Lv{weapon.level}</Text>
            </View>
          )}
        </View>
        <View style={styles.cardInfo}>
          <View style={styles.cardHeader}>
            <Text style={styles.weaponName}>{weapon.name}</Text>
            {isOwned && (
              <View style={styles.upgradeBadge}>
                <Text style={styles.upgradeBadgeText}>UPGRADE</Text>
              </View>
            )}
          </View>
          <Text style={styles.weaponDesc}>{weapon.description}</Text>
          <View style={styles.statsRow}>
            <Text style={styles.statItem}>
              <Text style={styles.statLabel}>DMG </Text>
              <Text style={styles.statNumber}>{weapon.damage}</Text>
            </Text>
            <Text style={styles.statItem}>
              <Text style={styles.statLabel}>  CNT </Text>
              <Text style={styles.statNumber}>{weapon.count}</Text>
            </Text>
          </View>
          <View style={styles.tagsRow}>
            {weapon.tags.map(tag => (
              <TagBadge key={tag} tag={tag} />
            ))}
          </View>
        </View>
        <View style={[styles.cornerTL, { borderTopColor: borderColor, borderLeftColor: borderColor }]} />
        <View style={[styles.cornerBR, { borderBottomColor: borderColor, borderRightColor: borderColor }]} />
      </View>
    </TouchableOpacity>
  );
}

function PassiveCard({
  passive,
  stacks,
  onSelect,
}: {
  passive: PassiveUpgrade;
  stacks: number;
  onSelect: () => void;
}) {
  const col = passive.color;
  return (
    <TouchableOpacity onPress={onSelect} activeOpacity={0.85} style={styles.cardWrapper}>
      <View style={[styles.card, { borderColor: col }]}>
        <View style={[styles.iconArea, { backgroundColor: col + '22', borderColor: col + '55' }]}>
          <View style={[styles.passiveOrbOuter, { borderColor: col }]} />
          <View style={[styles.passiveOrbInner, { backgroundColor: col }]} />
          {stacks > 0 && (
            <View style={[styles.levelBadge, { backgroundColor: col + 'cc' }]}>
              <Text style={styles.levelBadgeText}>×{stacks}</Text>
            </View>
          )}
        </View>
        <View style={styles.cardInfo}>
          <View style={styles.cardHeader}>
            <Text style={styles.weaponName}>{passive.name}</Text>
            <View style={[styles.passiveBadge, { borderColor: col + '88', backgroundColor: col + '22' }]}>
              <Text style={[styles.passiveBadgeText, { color: col }]}>PASSIVE</Text>
            </View>
          </View>
          <Text style={styles.weaponDesc}>{passive.description}</Text>
          <View style={styles.tagsRow}>
            <TagBadge tag="Passive" />
          </View>
        </View>
        <View style={[styles.cornerTL, { borderTopColor: col, borderLeftColor: col }]} />
        <View style={[styles.cornerBR, { borderBottomColor: col, borderRightColor: col }]} />
      </View>
    </TouchableOpacity>
  );
}

export default function UpgradeScreen({ choices, currentWeapons, currentPassives, wave, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const ownedWeaponIds = new Set(currentWeapons.map(w => w.id));
  const passiveCounts = new Map<string, number>();
  for (const p of currentPassives) {
    passiveCounts.set(p, (passiveCounts.get(p) || 0) + 1);
  }

  const isLevelUp = choices.length > 0;

  return (
    <View style={styles.overlay}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: topInset + 20, paddingBottom: bottomInset + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.waveLabel}>WAVE {wave}</Text>
          <Text style={styles.title}>Choose an Upgrade</Text>
          <View style={styles.divider} />
        </View>

        {choices.map((choice, i) => {
          if ('isPassive' in choice) {
            const passive = choice as PassiveUpgrade;
            const stacks = passiveCounts.get(passive.id) || 0;
            return (
              <PassiveCard
                key={`${passive.id}_${i}`}
                passive={passive}
                stacks={stacks}
                onSelect={() => onSelect(choice)}
              />
            );
          }
          const weapon = choice as Weapon;
          return (
            <WeaponCard
              key={`${weapon.id}_${i}`}
              weapon={weapon}
              isOwned={ownedWeaponIds.has(weapon.id)}
              onSelect={() => onSelect(choice)}
            />
          );
        })}

        <TouchableOpacity style={styles.skipButton} onPress={() => choices[0] && onSelect(choices[0])}>
          <Text style={styles.skipText}>Continue →</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8, 6, 16, 0.92)',
    zIndex: 100,
  },
  container: {
    paddingHorizontal: 16,
    alignItems: 'stretch',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  waveLabel: {
    color: colors.gold,
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 2,
    marginBottom: 6,
  },
  title: {
    color: colors.text,
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    marginBottom: 12,
  },
  divider: {
    width: 60,
    height: 2,
    backgroundColor: colors.gold,
    borderRadius: 1,
  },
  cardWrapper: {
    marginBottom: 14,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: '#1a1530',
    borderRadius: 10,
    borderWidth: 2,
    padding: 12,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  iconArea: {
    width: 64,
    height: 64,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    flexShrink: 0,
    position: 'relative',
  },
  weaponOrb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    opacity: 0.9,
  },
  weaponRing: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    opacity: 0.5,
  },
  passiveOrbOuter: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    opacity: 0.5,
  },
  passiveOrbInner: {
    width: 22,
    height: 22,
    borderRadius: 11,
    opacity: 0.85,
  },
  levelBadge: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: colors.gold + 'cc',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  levelBadgeText: {
    color: '#000',
    fontSize: 9,
    fontFamily: 'Inter_700Bold',
  },
  cardInfo: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  weaponName: {
    color: colors.text,
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  upgradeBadge: {
    backgroundColor: colors.gold + '33',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.gold + '66',
  },
  upgradeBadgeText: {
    color: colors.gold,
    fontSize: 9,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
  },
  passiveBadge: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
  },
  passiveBadgeText: {
    fontSize: 9,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
  },
  weaponDesc: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginBottom: 6,
    lineHeight: 16,
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  statItem: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  statLabel: {
    color: colors.textMuted,
  },
  statNumber: {
    color: colors.text,
  },
  tagsRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  tagBadge: {
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  tagText: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  cornerTL: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 10,
    height: 10,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 10,
    height: 10,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },
  skipButton: {
    marginTop: 10,
    alignItems: 'center',
    padding: 14,
  },
  skipText: {
    color: colors.textSecondary,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
