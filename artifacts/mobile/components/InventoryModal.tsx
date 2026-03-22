import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  SafeAreaView,
} from 'react-native';
import colors from '../constants/colors';
import { ITEMS_CATALOG, Item } from '../data/items';
import { PlayerProfile } from '../hooks/usePlayerProfile';

interface Props {
  profile: PlayerProfile;
  onEquip: (itemId: string) => void;
  onUnequip: (itemId: string) => void;
  onClose: () => void;
}

function ItemCard({ item, isEquipped, canEquip, onEquip, onUnequip }: {
  item: Item;
  isEquipped: boolean;
  canEquip: boolean;
  onEquip: () => void;
  onUnequip: () => void;
}) {
  return (
    <View style={[styles.card, isEquipped && styles.cardEquipped]}>
      <View style={styles.cardLeft}>
        <Text style={styles.cardIcon}>{item.icon}</Text>
      </View>
      <View style={styles.cardCenter}>
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardDesc}>{item.description}</Text>
        <View style={[styles.categoryBadge, { backgroundColor: categoryColor(item.category) + '22' }]}>
          <Text style={[styles.categoryText, { color: categoryColor(item.category) }]}>
            {item.category.toUpperCase()}
          </Text>
        </View>
      </View>
      <View style={styles.cardRight}>
        {isEquipped ? (
          <TouchableOpacity style={styles.unequipBtn} onPress={onUnequip} activeOpacity={0.8}>
            <Text style={styles.unequipText}>REMOVE</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.equipBtn, !canEquip && styles.equipBtnDisabled]}
            onPress={canEquip ? onEquip : undefined}
            activeOpacity={0.8}
          >
            <Text style={[styles.equipText, !canEquip && styles.equipTextDisabled]}>EQUIP</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function categoryColor(cat: Item['category']): string {
  switch (cat) {
    case 'defense': return colors.healthGreen;
    case 'offense': return colors.healthRed;
    case 'utility': return colors.primary;
  }
}

export default function InventoryModal({ profile, onEquip, onUnequip, onClose }: Props) {
  const ownedItems = ITEMS_CATALOG.filter(i => profile.ownedItemIds.includes(i.id));
  const canEquipMore = profile.equippedItemIds.length < 3;

  const byCategory = {
    defense: ownedItems.filter(i => i.category === 'defense'),
    offense: ownedItems.filter(i => i.category === 'offense'),
    utility: ownedItems.filter(i => i.category === 'utility'),
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>🎒 Inventory</Text>
            <View style={styles.slotInfo}>
              <Text style={styles.slotText}>{profile.equippedItemIds.length}/3 equipped</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.8}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {ownedItems.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🏪</Text>
                <Text style={styles.emptyText}>No items yet. Visit the Shop!</Text>
              </View>
            ) : (
              (['defense', 'offense', 'utility'] as const).map(cat => {
                const items = byCategory[cat];
                if (!items.length) return null;
                return (
                  <View key={cat}>
                    <Text style={styles.categoryHeader}>{cat.toUpperCase()}</Text>
                    {items.map(item => (
                      <ItemCard
                        key={item.id}
                        item={item}
                        isEquipped={profile.equippedItemIds.includes(item.id)}
                        canEquip={canEquipMore && !profile.equippedItemIds.includes(item.id)}
                        onEquip={() => onEquip(item.id)}
                        onUnequip={() => onUnequip(item.id)}
                      />
                    ))}
                  </View>
                );
              })
            )}
            <View style={{ height: 32 }} />
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0f0d1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    flex: 1,
  },
  slotInfo: {
    backgroundColor: 'rgba(68,221,255,0.12)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(68,221,255,0.3)',
  },
  slotText: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: colors.textSecondary,
    fontSize: 16,
  },
  list: {
    paddingHorizontal: 16,
  },
  categoryHeader: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 2,
    marginTop: 14,
    marginBottom: 6,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 12,
    marginBottom: 8,
    alignItems: 'center',
    gap: 10,
  },
  cardEquipped: {
    borderColor: colors.primary + '66',
    backgroundColor: 'rgba(68,221,255,0.07)',
  },
  cardLeft: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIcon: {
    fontSize: 20,
  },
  cardCenter: {
    flex: 1,
    gap: 2,
  },
  cardName: {
    color: colors.text,
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
  },
  cardDesc: {
    color: colors.textSecondary,
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 3,
  },
  categoryText: {
    fontSize: 9,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.5,
  },
  cardRight: {},
  equipBtn: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  equipBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  equipText: {
    color: '#000',
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
  },
  equipTextDisabled: {
    color: colors.textMuted,
  },
  unequipBtn: {
    backgroundColor: 'rgba(255,51,85,0.15)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.healthRed + '44',
  },
  unequipText: {
    color: colors.healthRed,
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  emptyIcon: {
    fontSize: 40,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
