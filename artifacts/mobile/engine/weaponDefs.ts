import { Weapon, WeaponType, PassiveType, PassiveUpgrade } from '../types/game';
import colors from '../constants/colors';

export const WEAPON_DEFS: Record<WeaponType, Omit<Weapon, 'level'>> = {
  chakram: {
    id: 'chakram',
    name: 'Chakram',
    description: 'Spinning discs that pierce through enemies',
    tags: ['Rebound', 'Storm'],
    damage: 18,
    speed: 280,
    cooldown: 1200,
    count: 2,
    color: colors.chakramColor,
    size: 14,
  },
  boomerang: {
    id: 'boomerang',
    name: 'Boomerang',
    description: 'Returns to you after hitting enemies',
    tags: ['Rebound', 'Physical'],
    damage: 25,
    speed: 240,
    cooldown: 1800,
    count: 1,
    color: colors.boomerangColor,
    size: 16,
  },
  withdraw: {
    id: 'withdraw',
    name: 'Withdraw',
    description: 'Dark energy orbs that orbit and damage nearby foes',
    tags: ['Rebound', 'Arcane'],
    damage: 30,
    speed: 200,
    cooldown: 2000,
    count: 3,
    color: colors.withdrawColor,
    size: 12,
  },
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    description: 'Blazing projectiles that leave scorch marks on impact',
    tags: ['Fire', 'Storm'],
    damage: 22,
    speed: 320,
    cooldown: 1000,
    count: 1,
    color: colors.fireballColor,
    size: 13,
  },
  lightning: {
    id: 'lightning',
    name: 'Lightning',
    description: 'Chain lightning that arcs through groups of enemies',
    tags: ['Storm', 'Holy'],
    damage: 35,
    speed: 500,
    cooldown: 2200,
    count: 1,
    color: colors.lightningColor,
    size: 10,
  },
  cross: {
    id: 'cross',
    name: 'Holy Cross',
    description: 'Fires in 4 directions simultaneously, piercing through enemies',
    tags: ['Holy', 'Storm'],
    damage: 22,
    speed: 260,
    cooldown: 1800,
    count: 4,
    color: colors.crossColor,
    size: 12,
  },
  frost: {
    id: 'frost',
    name: 'Frost Shard',
    description: 'Ice shards that slow enemies on hit',
    tags: ['Ice', 'Arcane'],
    damage: 14,
    speed: 230,
    cooldown: 1300,
    count: 3,
    color: colors.frostColor,
    size: 11,
  },
  glaive: {
    id: 'glaive',
    name: 'Glaive',
    description: 'A massive spinning blade that carves through all enemies in its path',
    tags: ['Physical'],
    damage: 55,
    speed: 180,
    cooldown: 2600,
    count: 1,
    color: colors.glaiveColor,
    size: 20,
  },
  nova: {
    id: 'nova',
    name: 'Void Nova',
    description: 'Erupts a wave of arcane energy in all directions at once',
    tags: ['Arcane', 'Storm'],
    damage: 18,
    speed: 200,
    cooldown: 3200,
    count: 6,
    color: colors.novaColor,
    size: 10,
  },
};

export const PASSIVE_DEFS: Record<PassiveType, Omit<PassiveUpgrade, 'level'>> = {
  speed: {
    id: 'speed',
    name: 'Fleet Foot',
    description: '+15% movement speed. Move faster to dodge and collect gems.',
    tags: ['Passive'],
    color: '#44ddaa',
    isPassive: true,
  },
  hpRegen: {
    id: 'hpRegen',
    name: 'Life Drain',
    description: 'Regenerate 2 HP per second. Survive the endless horde.',
    tags: ['Passive'],
    color: '#ee4444',
    isPassive: true,
  },
  armor: {
    id: 'armor',
    name: 'Iron Will',
    description: '-15% incoming damage. Each hit will hurt less.',
    tags: ['Passive'],
    color: '#aabbcc',
    isPassive: true,
  },
  magnet: {
    id: 'magnet',
    name: 'Arcane Magnet',
    description: '+50 XP gem pull radius. Collect experience from farther away.',
    tags: ['Passive'],
    color: '#bb44ff',
    isPassive: true,
  },
  critChance: {
    id: 'critChance',
    name: 'Sharpened Edge',
    description: '+12% critical hit chance. More frequent double-damage strikes.',
    tags: ['Passive'],
    color: '#ff8800',
    isPassive: true,
  },
  maxHp: {
    id: 'maxHp',
    name: 'Fortitude',
    description: '+25 max HP and immediately heals that amount.',
    tags: ['Passive'],
    color: '#ff4455',
    isPassive: true,
  },
  damageBoost: {
    id: 'damageBoost',
    name: 'Berserker',
    description: '+15% damage from all weapons. Ruthlessly efficient.',
    tags: ['Passive'],
    color: '#ff4400',
    isPassive: true,
  },
};

export function createWeapon(type: WeaponType, level = 1): Weapon {
  const def = WEAPON_DEFS[type];
  return { ...def, level };
}

export function createPassive(type: PassiveType, level = 1): PassiveUpgrade {
  const def = PASSIVE_DEFS[type];
  return { ...def, level };
}

export const ALL_WEAPON_TYPES: WeaponType[] = ['chakram', 'boomerang', 'withdraw', 'fireball', 'lightning', 'cross', 'frost', 'glaive', 'nova'];
export const ALL_PASSIVE_TYPES: PassiveType[] = ['speed', 'hpRegen', 'armor', 'magnet', 'critChance', 'maxHp', 'damageBoost'];

export const TAG_COLORS: Record<string, string> = {
  Rebound: '#4db8ff',
  Storm: '#4db8ff',
  Physical: '#aaa',
  Arcane: '#e91e63',
  Fire: '#ff6b35',
  Holy: '#ffd700',
  Ice: '#88eeff',
  Passive: '#44ddaa',
};
