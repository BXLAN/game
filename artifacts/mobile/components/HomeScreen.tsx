import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Platform,
  Switch,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors from '../constants/colors';
import { PlayerProfile, computeEquippedBuffs } from '../hooks/usePlayerProfile';
import { ITEMS_CATALOG, Item } from '../data/items';
import { COSTUMES, CostumeId, SPRITE_W, SPRITE_H, SHEET_W, SHEET_H } from '../data/costumes';
import InventoryModal from './InventoryModal';
import ShopModal from './ShopModal';

const OUTFITS_SHEET = require('../assets/outfits.png');
const THUMB_W = 42;
const THUMB_H = Math.round(THUMB_W * (SPRITE_H / SPRITE_W));
const THUMB_SCALE = THUMB_W / SPRITE_W;

interface Props {
  profile: PlayerProfile;
  onFight: () => void;
  onEquip: (itemId: string) => void;
  onUnequip: (itemId: string) => void;
  onBuy: (itemId: string, cost: number) => boolean;
  onSelectCostume: (id: CostumeId) => void;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  onToggleSound: () => void;
  onToggleHaptics: () => void;
}

function StatBonusRow({ buffs }: { buffs: ReturnType<typeof computeEquippedBuffs> }) {
  const lines: string[] = [];
  if (buffs.maxHp) lines.push(`${buffs.maxHp > 0 ? '+' : ''}${buffs.maxHp} Max HP`);
  if (buffs.armor) lines.push(`${buffs.armor > 0 ? '+' : ''}${Math.round(buffs.armor * 100)}% Dmg Reduction`);
  if (buffs.speed) lines.push(`${buffs.speed > 0 ? '+' : ''}${Math.round(buffs.speed * 100)}% Speed`);
  if (buffs.damageMultiplier) lines.push(`+${Math.round(buffs.damageMultiplier * 100)}% Dmg`);
  if (buffs.xpMultiplier) lines.push(`+${Math.round(buffs.xpMultiplier * 100)}% XP`);
  if (buffs.hpRegenRate) lines.push(`+${buffs.hpRegenRate} HP/s Regen`);
  if (buffs.projectileCount) lines.push(`+${buffs.projectileCount} Projectile`);
  if (buffs.startHeal) lines.push(`+${buffs.startHeal} HP at start`);

  if (lines.length === 0) return null;

  return (
    <View style={statStyles.row}>
      {lines.map((line, i) => (
        <View key={i} style={statStyles.chip}>
          <Text style={statStyles.chipText}>{line}</Text>
        </View>
      ))}
    </View>
  );
}

const statStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    marginTop: 8,
  },
  chip: {
    backgroundColor: 'rgba(68, 221, 255, 0.12)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(68, 221, 255, 0.3)',
  },
  chipText: {
    color: colors.primary,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
});

function EquipSlot({ item }: { item: Item | null }) {
  return (
    <View style={slotStyles.slot}>
      {item ? (
        <>
          <Text style={slotStyles.icon}>{item.icon}</Text>
          <Text style={slotStyles.name} numberOfLines={1}>{item.name}</Text>
        </>
      ) : (
        <Text style={slotStyles.empty}>—</Text>
      )}
    </View>
  );
}

const slotStyles = StyleSheet.create({
  slot: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    minHeight: 64,
  },
  icon: {
    fontSize: 22,
    marginBottom: 2,
  },
  name: {
    color: colors.text,
    fontSize: 9,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  empty: {
    color: colors.textMuted,
    fontSize: 18,
  },
});

export default function HomeScreen({
  profile,
  onFight,
  onEquip,
  onUnequip,
  onBuy,
  onSelectCostume,
  soundEnabled,
  hapticsEnabled,
  onToggleSound,
  onToggleHaptics,
}: Props) {
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 44 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 24 : (insets.bottom || 0) + 8;

  const [showInventory, setShowInventory] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const floatAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const buttonPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -6, duration: 2200, useNativeDriver: false }),
        Animated.timing(floatAnim, { toValue: 0, duration: 2200, useNativeDriver: false }),
      ])
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1600, useNativeDriver: false }),
        Animated.timing(glowAnim, { toValue: 0, duration: 1600, useNativeDriver: false }),
      ])
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(buttonPulse, { toValue: 1.04, duration: 800, useNativeDriver: false }),
        Animated.timing(buttonPulse, { toValue: 1, duration: 800, useNativeDriver: false }),
      ])
    ).start();
  }, []);

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  const equippedItems = profile.equippedItemIds
    .slice(0, 3)
    .map(id => ITEMS_CATALOG.find(i => i.id === id) ?? null);

  while (equippedItems.length < 3) equippedItems.push(null);

  const buffs = computeEquippedBuffs(profile.equippedItemIds, ITEMS_CATALOG);
  const hasBuffs = Object.keys(buffs).length > 0;

  return (
    <View style={[styles.container, { paddingTop: topInset }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomInset + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header row: Gold + Settings */}
        <View style={styles.headerRow}>
          <View style={styles.goldBadge}>
            <Text style={styles.goldIcon}>🪙</Text>
            <Text style={styles.goldText}>{profile.gold.toLocaleString()}</Text>
          </View>
          <TouchableOpacity style={styles.settingsBtn} onPress={() => setShowSettings(s => !s)} activeOpacity={0.8}>
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>

        {/* Settings panel */}
        {showSettings && (
          <View style={styles.settingsPanel}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>🔊 Sound</Text>
              <Switch
                value={soundEnabled}
                onValueChange={onToggleSound}
                trackColor={{ false: '#333', true: colors.primary }}
                thumbColor="#fff"
              />
            </View>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>📳 Haptics</Text>
              <Switch
                value={hapticsEnabled}
                onValueChange={onToggleHaptics}
                trackColor={{ false: '#333', true: colors.primary }}
                thumbColor="#fff"
              />
            </View>
          </View>
        )}

        {/* Title */}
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

        {/* Equipped Loadout */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>LOADOUT</Text>
          <View style={styles.slotsRow}>
            {equippedItems.map((item, i) => (
              <EquipSlot key={i} item={item} />
            ))}
          </View>
          {hasBuffs && <StatBonusRow buffs={buffs} />}
        </View>

        {/* Costume / Skin Picker */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SKIN</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={costumeStyles.row}
          >
            {COSTUMES.map(costume => {
              const isSelected = profile.selectedCostumeId === costume.id;
              return (
                <TouchableOpacity
                  key={costume.id}
                  onPress={() => onSelectCostume(costume.id)}
                  activeOpacity={0.75}
                  style={[costumeStyles.cell, isSelected && costumeStyles.cellSelected]}
                >
                  {costume.col < 0 ? (
                    <Text style={costumeStyles.defaultIcon}>🗡️</Text>
                  ) : (
                    <View style={costumeStyles.thumbClip}>
                      <Image
                        source={OUTFITS_SHEET}
                        style={{
                          width: SHEET_W * THUMB_SCALE,
                          height: SHEET_H * THUMB_SCALE,
                          position: 'absolute',
                          left: -(costume.col * SPRITE_W) * THUMB_SCALE,
                          top: -(costume.row * SPRITE_H) * THUMB_SCALE,
                        }}
                        resizeMode="stretch"
                      />
                    </View>
                  )}
                  <Text style={[costumeStyles.cellName, isSelected && costumeStyles.cellNameSelected]} numberOfLines={1}>
                    {costume.name}
                  </Text>
                  {isSelected && <View style={costumeStyles.selectedDot} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Best score */}
        {profile.bestScore > 0 && (
          <View style={styles.bestScoreRow}>
            <Text style={styles.bestScoreLabel}>BEST SCORE</Text>
            <Text style={styles.bestScoreValue}>{profile.bestScore.toLocaleString()}</Text>
          </View>
        )}

        {/* FIGHT button */}
        <Animated.View style={{ transform: [{ scale: buttonPulse }], width: '100%' }}>
          <TouchableOpacity style={styles.fightButton} onPress={onFight} activeOpacity={0.85}>
            <Text style={styles.fightText}>⚔️  FIGHT</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Action buttons row */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowInventory(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.actionIcon}>🎒</Text>
            <Text style={styles.actionLabel}>Inventory</Text>
            {profile.ownedItemIds.length > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{profile.ownedItemIds.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => setShowShop(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.actionIcon}>🏪</Text>
            <Text style={styles.actionLabel}>Shop</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {showInventory && (
        <InventoryModal
          profile={profile}
          onEquip={onEquip}
          onUnequip={onUnequip}
          onClose={() => setShowInventory(false)}
        />
      )}

      {showShop && (
        <ShopModal
          profile={profile}
          onBuy={onBuy}
          onClose={() => setShowShop(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0810',
  },
  scroll: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    marginTop: 8,
  },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,221,0,0.12)',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,221,0,0.3)',
  },
  goldIcon: {
    fontSize: 16,
  },
  goldText: {
    color: colors.gold,
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 0.5,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    fontSize: 18,
  },
  settingsPanel: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    padding: 14,
    gap: 12,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settingLabel: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  titleArea: {
    alignItems: 'center',
    marginVertical: 8,
  },
  kingdomText: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    color: colors.gold,
    letterSpacing: 8,
    marginBottom: 2,
  },
  survivorsText: {
    fontSize: 40,
    fontFamily: 'Inter_700Bold',
    color: colors.text,
    letterSpacing: 3,
    textShadowColor: colors.primary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  subtitleLine: {
    width: 24,
    height: 1,
    backgroundColor: colors.textMuted,
  },
  subtitleText: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 2,
  },
  section: {
    width: '100%',
  },
  sectionLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 2,
    marginBottom: 8,
  },
  slotsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  bestScoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    backgroundColor: 'rgba(255,221,0,0.06)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,221,0,0.15)',
  },
  bestScoreLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 1,
  },
  bestScoreValue: {
    color: colors.gold,
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  fightButton: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 20,
    alignItems: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 24,
  },
  fightText: {
    color: '#000',
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  actionButton: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 4,
    position: 'relative',
  },
  actionIcon: {
    fontSize: 24,
  },
  actionLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.5,
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: colors.primary,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#000',
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
  },
});

const costumeStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: THUMB_W + 12,
    paddingBottom: 6,
    paddingTop: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    position: 'relative',
  },
  cellSelected: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(68,221,255,0.1)',
  },
  thumbClip: {
    width: THUMB_W,
    height: THUMB_H,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 4,
  },
  defaultIcon: {
    fontSize: 28,
    marginBottom: 4,
  },
  cellName: {
    color: colors.textMuted,
    fontSize: 8,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  cellNameSelected: {
    color: colors.primary,
  },
  selectedDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
});
