export type Vec2 = { x: number; y: number };

export type WeaponType = 'chakram' | 'boomerang' | 'withdraw' | 'fireball' | 'lightning';
export type WeaponTag = 'Rebound' | 'Storm' | 'Physical' | 'Arcane' | 'Fire' | 'Holy' | 'Passive';
export type PassiveType = 'speed' | 'hpRegen' | 'armor' | 'magnet';
export type EnemyType = 'goblin' | 'skeleton' | 'demon' | 'boss';

export interface Weapon {
  id: WeaponType;
  name: string;
  description: string;
  tags: WeaponTag[];
  damage: number;
  speed: number;
  cooldown: number;
  count: number;
  level: number;
  color: string;
  size: number;
}

export interface PassiveUpgrade {
  id: PassiveType;
  name: string;
  description: string;
  tags: WeaponTag[];
  color: string;
  isPassive: true;
  level: number;
}

export type UpgradeOption = Weapon | PassiveUpgrade;

export interface Projectile {
  id: string;
  pos: Vec2;
  vel: Vec2;
  weaponType: WeaponType;
  damage: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  pierce: number;
  hitEnemies: Set<string>;
  returnTarget?: Vec2;
  returning?: boolean;
}

export interface Enemy {
  id: string;
  pos: Vec2;
  vel: Vec2;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  type: EnemyType;
  flashTimer: number;
  isBoss?: boolean;
  abilityTimer?: number;
  chargeTimer?: number;
  abilityPhase?: number;
}

export interface BossProjectile {
  id: string;
  pos: Vec2;
  vel: Vec2;
  life: number;
  radius: number;
  damage: number;
}

export interface XpGem {
  id: string;
  pos: Vec2;
  vel: Vec2;
  value: number;
  age: number;
}

export interface GroundEffect {
  id: string;
  pos: Vec2;
  type: 'scorch';
  life: number;
  maxLife: number;
  size: number;
}

export interface DamageNumber {
  id: string;
  pos: Vec2;
  value: number;
  isCrit: boolean;
  age: number;
  maxAge: number;
  color: string;
}

export interface Particle {
  id: string;
  pos: Vec2;
  vel: Vec2;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface GameState {
  player: {
    pos: Vec2;
    vel: Vec2;
    hp: number;
    maxHp: number;
    speed: number;
    facing: number;
    xp: number;
    xpToNext: number;
    level: number;
    invincibleTimer: number;
    armor: number;
    magnetRadius: number;
    hpRegenRate: number;
    passives: PassiveType[];
  };
  enemies: Enemy[];
  projectiles: Projectile[];
  bossProjectiles: BossProjectile[];
  xpGems: XpGem[];
  groundEffects: GroundEffect[];
  damageNumbers: DamageNumber[];
  particles: Particle[];
  weapons: Weapon[];
  kills: number;
  wave: number;
  waveTimer: number;
  waveDuration: number;
  gameTime: number;
  walkTime: number;
  score: number;
  damageShake: number;
  phase: 'playing' | 'boss' | 'upgrade' | 'gameover' | 'title';
  upgradeChoices: UpgradeOption[];
  paused: boolean;
}

export interface UpgradeChoice {
  weapon: Weapon;
  isNew: boolean;
}
