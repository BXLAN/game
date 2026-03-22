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
};

export function createWeapon(type: WeaponType, level = 1): Weapon {
  const def = WEAPON_DEFS[type];
  return { ...def, level };
}

export function createPassive(type: PassiveType, level = 1): PassiveUpgrade {
  const def = PASSIVE_DEFS[type];
  return { ...def, level };
}

export const ALL_WEAPON_TYPES: WeaponType[] = ['chakram', 'boomerang', 'withdraw', 'fireball', 'lightning'];
export const ALL_PASSIVE_TYPES: PassiveType[] = ['speed', 'hpRegen', 'armor', 'magnet'];

export const TAG_COLORS: Record<string, string> = {
  Rebound: '#4db8ff',
  Storm: '#4db8ff',
  Physical: '#aaa',
  Arcane: '#e91e63',
  Fire: '#ff6b35',
  Holy: '#ffd700',
  Passive: '#44ddaa',
};
