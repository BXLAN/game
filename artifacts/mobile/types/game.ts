export type Vec2 = { x: number; y: number };

export type WeaponType = 'chakram' | 'boomerang' | 'withdraw' | 'fireball' | 'lightning';
export type WeaponTag = 'Rebound' | 'Storm' | 'Physical' | 'Arcane' | 'Fire' | 'Holy';

export interface Weapon {
  id: WeaponType;
  name: string;
  description: string;
  tags: WeaponTag[];
  damage: number;
  speed: number;
  cooldown: number; // ms
  count: number;
  level: number;
  color: string;
  size: number;
}

export interface Projectile {
  id: string;
  pos: Vec2;
  vel: Vec2;
  weaponType: WeaponType;
  damage: number;
  color: string;
  size: number;
  life: number; // ms remaining
  maxLife: number;
  pierce: number;
  hitEnemies: Set<string>;
  returnTarget?: Vec2; // for boomerang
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
  variant: number; // 0-3 for sprite variety
  flashTimer: number;
}

export interface DamageNumber {
  id: string;
  pos: Vec2;
  value: number;
  isCrit: boolean;
  age: number; // ms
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
    xp: number;
    xpToNext: number;
    level: number;
    invincibleTimer: number;
  };
  enemies: Enemy[];
  projectiles: Projectile[];
  damageNumbers: DamageNumber[];
  particles: Particle[];
  weapons: Weapon[];
  kills: number;
  wave: number;
  waveTimer: number; // ms remaining in wave
  waveDuration: number;
  gameTime: number; // total ms elapsed
  score: number;
  phase: 'playing' | 'upgrade' | 'gameover' | 'title';
  upgradeChoices: Weapon[];
  paused: boolean;
}

export interface UpgradeChoice {
  weapon: Weapon;
  isNew: boolean;
}
