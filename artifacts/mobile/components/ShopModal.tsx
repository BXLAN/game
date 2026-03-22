import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  SafeAreaView,
  Alert,
} from 'react-native';
import colors from '../constants/colors';
import { ITEMS_CATALOG, Item } from '../data/items';
import { PlayerProfile } from '../hooks/usePlayerProfile';

interface Props {
  profile: PlayerProfile;
  onBuy: (itemId: string, cost: number) => boolean;
  onClose: () => void;
}

function ShopCard({ item, owned, canAfford, onBuy }: {
  item: Item;
  owned: boolean;
  canAfford: boolean;
  onBuy: () => void;
}) {
  return (
    <View style={[styles.card, owned && styles.cardOwned]}>
      <View style={styles.cardLeft}>
        <Text style={styles.cardIcon}>{item.icon}</Text>
      </View>
      <View style={styles.cardCenter}>
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardDesc}>{item.description}</Text>
        <View style={styles.costRow}>
          <Text style={styles.costIcon}>🪙</Text>
          <Text style={[styles.costText, !canAfford && !owned && styles.costTextLow]}>
            {item.unlockCost}
          </Text>
        </View>
      </View>
      <View style={styles.cardRight}>
        {owned ? (
          <View style={styles.ownedBadge}>
            <Text style={styles.ownedText}>OWNED</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.buyBtn, !canAfford && styles.buyBtnDisabled]}
            onPress={canAfford ? onBuy : undefined}
            activeOpacity={0.8}
          >
            <Text style={[styles.buyText, !canAfford && styles.buyTextDisabled]}>BUY</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export default function ShopModal({ profile, onBuy, onClose }: Props) {
  const lockedItems = ITEMS_CATALOG.filter(i => !profile.ownedItemIds.includes(i.id));
  const ownedItems = ITEMS_CATALOG.filter(i => profile.ownedItemIds.includes(i.id));

  const handleBuy = (item: Item) => {
    const success = onBuy(item.id, item.unlockCost);
    if (!success) {
      Alert.alert('Not enough gold', `You need ${item.unlockCost} 🪙 to unlock ${item.name}.`);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>🏪 Shop</Text>
            <View style={styles.goldBadge}>
              <Text style={styles.goldIcon}>🪙</Text>
              <Text style={styles.goldText}>{profile.gold.toLocaleString()}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.8}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {lockedItems.length > 0 && (
              <>
                <Text style={styles.sectionHeader}>AVAILABLE</Text>
                {lockedItems.map(item => (
                  <ShopCard
                    key={item.id}
                    item={item}
                    owned={false}
                    canAfford={profile.gold >= item.unlockCost}
                    onBuy={() => handleBuy(item)}
                  />
                ))}
              </>
            )}
            {ownedItems.length > 0 && (
              <>
                <Text style={styles.sectionHeader}>OWNED</Text>
                {ownedItems.map(item => (
                  <ShopCard
                    key={item.id}
                    item={item}
                    owned={true}
                    canAfford={false}
                    onBuy={() => {}}
                  />
                ))}
              </>
            )}
            {lockedItems.length === 0 && ownedItems.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>Shop is empty!</Text>
              </View>
            )}
            <Text style={styles.hint}>💡 Earn gold by completing runs</Text>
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
    gap: 10,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    flex: 1,
  },
  goldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,221,0,0.12)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,221,0,0.3)',
  },
  goldIcon: {
    fontSize: 13,
  },
  goldText: {
    color: colors.gold,
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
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
  sectionHeader: {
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
  cardOwned: {
    opacity: 0.6,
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
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
  costIcon: {
    fontSize: 11,
  },
  costText: {
    color: colors.gold,
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
  },
  costTextLow: {
    color: colors.healthRed,
  },
  cardRight: {},
  buyBtn: {
    backgroundColor: colors.gold,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  buyBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  buyText: {
    color: '#000',
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
  },
  buyTextDisabled: {
    color: colors.textMuted,
  },
  ownedBadge: {
    backgroundColor: 'rgba(68,221,255,0.12)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.primary + '44',
  },
  ownedText: {
    color: colors.primary,
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 0.5,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
