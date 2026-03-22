export type Vec2 = { x: number; y: number };

export type WeaponType = 'chakram' | 'boomerang' | 'withdraw' | 'fireball' | 'lightning' | 'cross' | 'frost' | 'glaive' | 'nova';
export type WeaponTag = 'Rebound' | 'Storm' | 'Physical' | 'Arcane' | 'Fire' | 'Holy' | 'Ice' | 'Passive';
export type PassiveType = 'speed' | 'hpRegen' | 'armor' | 'magnet' | 'critChance' | 'maxHp' | 'damageBoost';
export type EnemyType = 'goblin' | 'skeleton' | 'demon' | 'boss' | 'shaman' | 'exploder' | 'orc' | 'witch' | 'spider';

export type WaveType = 'standard' | 'goblin_horde' | 'undead_rising' | 'demon_raid' | 'swarm';

export interface WaveTypeConfig {
  id: WaveType;
  displayName: string;
  color: string;
  spawnWeights: Partial<Record<EnemyType, number>>;
  spawnRateMultiplier: number;
  countMultiplier: number;
  bossName: string;
  bossColor: string;
  bossAbility: 'shockwave' | 'summon_skeletons' | 'aoe_stomp' | 'charge_volley' | 'swarm_call';
}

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
  bossAttackCooldown?: number;
  chargeState?: 'idle' | 'telegraph' | 'charging';
  chargeTimer?: number;
  chargeVel?: Vec2;
  chargeDamage?: number;
  slamState?: 'idle' | 'telegraph' | 'firing';
  slamTimer?: number;
  telegraphColor?: string;
  bossVariant?: WaveType;
  bossExtraAbilityCooldown?: number;
  bossExtraAbilityState?: 'idle' | 'active';
  bossExtraAbilityTimer?: number;

  // Ability system
  abilityTimer?: number;
  abilityState?: string;
  abilityData?: Record<string, number | boolean | string>;
  speedMultiplier?: number;
  speedMultiplierTimer?: number;
  reanimated?: boolean;
  reanimateFlashTimer?: number;
  healPulseRippleTimer?: number;
  explosionTriggered?: boolean;
  healPulseJustFired?: boolean;
}

export interface GroundEffect {
  id: string;
  pos: Vec2;
  type: 'scorch' | 'explosion' | 'heal_ripple' | 'shockwave' | 'stomp';
  life: number;
  maxLife: number;
  size: number;
  color?: string;
}

export interface BossOrb {
  id: string;
  pos: Vec2;
  vel: Vec2;
  damage: number;
  life: number;
  maxLife: number;
  hit: boolean;
  radius?: number;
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

export interface XpGem {
  id: string;
  pos: Vec2;
  vel: Vec2;
  value: number;
  age: number;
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
    xpMultiplier: number;
    critChance: number;
    damageBoost: number;
    passives: PassiveType[];
  };
  enemies: Enemy[];
  projectiles: Projectile[];
  bossOrbs: BossOrb[];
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
  phase: 'playing' | 'boss' | 'upgrade' | 'gameover' | 'title' | 'home';
  upgradeChoices: UpgradeOption[];
  paused: boolean;
  waveType: WaveType;
  bossGoldEarned: number;
}

export interface UpgradeChoice {
  weapon: Weapon;
  isNew: boolean;
}
