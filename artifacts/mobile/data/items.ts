export interface StatBuffs {
  maxHp?: number;
  armor?: number;
  speed?: number;
  damageMultiplier?: number;
  xpMultiplier?: number;
  hpRegenRate?: number;
  projectileCount?: number;
  startHeal?: number;
}

export interface Item {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  buffs: StatBuffs;
  unlockCost: number;
  category: 'defense' | 'offense' | 'utility';
}

export const ITEMS_CATALOG: Item[] = [
  {
    id: 'iron_shield',
    name: 'Iron Shield',
    description: '+25 Max HP',
    icon: '🛡️',
    color: '#8899aa',
    buffs: { maxHp: 25 },
    unlockCost: 50,
    category: 'defense',
  },
  {
    id: 'knights_plate',
    name: "Knight's Plate",
    description: '+9% Damage Reduction',
    icon: '⚔️',
    color: '#99aacc',
    buffs: { armor: 0.09 },
    unlockCost: 80,
    category: 'defense',
  },
  {
    id: 'herbal_remedy',
    name: 'Herbal Remedy',
    description: '+2 HP/sec Regen',
    icon: '🌿',
    color: '#44cc66',
    buffs: { hpRegenRate: 2 },
    unlockCost: 60,
    category: 'defense',
  },
  {
    id: 'healing_flask',
    name: 'Healing Flask',
    description: 'Restore 30 HP at run start',
    icon: '🧪',
    color: '#ff6688',
    buffs: { startHeal: 30 },
    unlockCost: 40,
    category: 'defense',
  },
  {
    id: 'war_boots',
    name: 'War Boots',
    description: '+15% Move Speed',
    icon: '👢',
    color: '#cc8844',
    buffs: { speed: 0.15 },
    unlockCost: 70,
    category: 'utility',
  },
  {
    id: 'tome_of_xp',
    name: 'Tome of XP',
    description: '+20% XP Gain',
    icon: '📖',
    color: '#cc88ff',
    buffs: { xpMultiplier: 0.20 },
    unlockCost: 90,
    category: 'utility',
  },
  {
    id: 'lucky_coin',
    name: 'Lucky Coin',
    description: '+50 Max HP & +3% Damage Reduction',
    icon: '🪙',
    color: '#ffdd00',
    buffs: { maxHp: 50, armor: 0.03 },
    unlockCost: 120,
    category: 'defense',
  },
  {
    id: 'fire_rune',
    name: 'Fire Rune',
    description: '+25% Weapon Damage',
    icon: '🔥',
    color: '#ff6600',
    buffs: { damageMultiplier: 0.25 },
    unlockCost: 100,
    category: 'offense',
  },
  {
    id: 'twin_daggers',
    name: 'Twin Daggers',
    description: '+1 Projectile per weapon',
    icon: '🗡️',
    color: '#ff4499',
    buffs: { projectileCount: 1 },
    unlockCost: 150,
    category: 'offense',
  },
  {
    id: 'berserker_band',
    name: 'Berserker Band',
    description: '+40% Damage, -10 Max HP',
    icon: '💢',
    color: '#ee2244',
    buffs: { damageMultiplier: 0.40, maxHp: -10 },
    unlockCost: 130,
    category: 'offense',
  },
  {
    id: 'swift_amulet',
    name: 'Swift Amulet',
    description: '+25% Speed & +1 HP/sec',
    icon: '💎',
    color: '#00ddff',
    buffs: { speed: 0.25, hpRegenRate: 1 },
    unlockCost: 140,
    category: 'utility',
  },
  {
    id: 'titan_heart',
    name: 'Titan Heart',
    description: '+80 Max HP & +6% Damage Reduction',
    icon: '❤️',
    color: '#ff3355',
    buffs: { maxHp: 80, armor: 0.06 },
    unlockCost: 200,
    category: 'defense',
  },
];
