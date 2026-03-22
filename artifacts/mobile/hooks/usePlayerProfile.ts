import { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatBuffs } from '../data/items';

const STORAGE_KEY = 'ks_player_profile_v1';
const SETTINGS_KEY = 'ks_settings_v1';

export type CharacterId = 'knight' | 'guy' | 'armored';

export interface PlayerProfile {
  gold: number;
  ownedItemIds: string[];
  equippedItemIds: string[];
  bestScore: number;
  selectedCharacterId: CharacterId;
}

export interface PlayerSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

const DEFAULT_PROFILE: PlayerProfile = {
  gold: 0,
  ownedItemIds: [],
  equippedItemIds: [],
  bestScore: 0,
  selectedCharacterId: 'knight',
};

const DEFAULT_SETTINGS: PlayerSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
};

export function computeEquippedBuffs(equippedItemIds: string[], catalog: import('../data/items').Item[]): StatBuffs {
  const result: StatBuffs = {};
  for (const id of equippedItemIds) {
    const item = catalog.find(i => i.id === id);
    if (!item) continue;
    const b = item.buffs;
    if (b.maxHp !== undefined) result.maxHp = (result.maxHp ?? 0) + b.maxHp;
    if (b.armor !== undefined) result.armor = (result.armor ?? 0) + b.armor;
    if (b.speed !== undefined) result.speed = (result.speed ?? 0) + b.speed;
    if (b.damageMultiplier !== undefined) result.damageMultiplier = (result.damageMultiplier ?? 0) + b.damageMultiplier;
    if (b.xpMultiplier !== undefined) result.xpMultiplier = (result.xpMultiplier ?? 0) + b.xpMultiplier;
    if (b.hpRegenRate !== undefined) result.hpRegenRate = (result.hpRegenRate ?? 0) + b.hpRegenRate;
    if (b.projectileCount !== undefined) result.projectileCount = (result.projectileCount ?? 0) + b.projectileCount;
    if (b.startHeal !== undefined) result.startHeal = (result.startHeal ?? 0) + b.startHeal;
  }
  return result;
}

export function usePlayerProfile() {
  const [profile, setProfile] = useState<PlayerProfile>(DEFAULT_PROFILE);
  const profileRef = useRef<PlayerProfile>(DEFAULT_PROFILE);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<PlayerSettings>(DEFAULT_SETTINGS);

  const applyAndPersist = useCallback((updated: PlayerProfile) => {
    profileRef.current = updated;
    setProfile(updated);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }, []);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(STORAGE_KEY),
      AsyncStorage.getItem(SETTINGS_KEY),
    ]).then(([profileRaw, settingsRaw]) => {
      if (profileRaw) {
        try {
          const parsed = JSON.parse(profileRaw) as PlayerProfile;
          const hydrated: PlayerProfile = {
            ...DEFAULT_PROFILE,
            ...parsed,
            equippedItemIds: (parsed.equippedItemIds ?? []).slice(0, 3),
          };
          profileRef.current = hydrated;
          setProfile(hydrated);
        } catch {
          setProfile(DEFAULT_PROFILE);
        }
      }
      if (settingsRaw) {
        try {
          const parsedSettings = JSON.parse(settingsRaw) as PlayerSettings;
          setSettings({ ...DEFAULT_SETTINGS, ...parsedSettings });
        } catch {
          setSettings(DEFAULT_SETTINGS);
        }
      }
      setLoaded(true);
    });
  }, []);

  const saveProfile = useCallback((updated: PlayerProfile) => {
    applyAndPersist(updated);
  }, [applyAndPersist]);

  const saveSettings = useCallback((updated: PlayerSettings) => {
    setSettings(updated);
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
  }, []);

  const spendGold = useCallback((itemId: string, cost: number): boolean => {
    const current = profileRef.current;
    if (current.gold < cost) return false;
    if (current.ownedItemIds.includes(itemId)) return false;
    const updated: PlayerProfile = {
      ...current,
      gold: current.gold - cost,
      ownedItemIds: [...current.ownedItemIds, itemId],
    };
    applyAndPersist(updated);
    return true;
  }, [applyAndPersist]);

  const equipItem = useCallback((itemId: string) => {
    const current = profileRef.current;
    if (!current.ownedItemIds.includes(itemId)) return;
    if (current.equippedItemIds.includes(itemId)) return;
    if (current.equippedItemIds.length >= 3) return;
    applyAndPersist({
      ...current,
      equippedItemIds: [...current.equippedItemIds, itemId],
    });
  }, [applyAndPersist]);

  const unequipItem = useCallback((itemId: string) => {
    const current = profileRef.current;
    applyAndPersist({
      ...current,
      equippedItemIds: current.equippedItemIds.filter(id => id !== itemId),
    });
  }, [applyAndPersist]);

  const setCharacter = useCallback((characterId: CharacterId) => {
    applyAndPersist({ ...profileRef.current, selectedCharacterId: characterId });
  }, [applyAndPersist]);

  const recordRunResult = useCallback((score: number, kills: number, bossGoldBonus: number = 0) => {
    const scoreKillGold = Math.floor(score / 100) + kills * 2;
    const goldEarned = scoreKillGold + bossGoldBonus;
    const current = profileRef.current;
    applyAndPersist({
      ...current,
      gold: current.gold + goldEarned,
      bestScore: Math.max(current.bestScore, score),
    });
    return goldEarned;
  }, [applyAndPersist]);

  return {
    profile,
    settings,
    loaded,
    saveProfile,
    saveSettings,
    spendGold,
    equipItem,
    unequipItem,
    recordRunResult,
    setCharacter,
  };
}
