import {
  GameState, Vec2, Enemy, Projectile, DamageNumber, Particle,
  Weapon, EnemyType, XpGem, GroundEffect, BossOrb, UpgradeOption, PassiveUpgrade, PassiveType,
  WaveType, WaveTypeConfig,
} from '../types/game';
import { createWeapon, ALL_WEAPON_TYPES, createPassive, ALL_PASSIVE_TYPES } from './weaponDefs';
import { StatBuffs } from '../data/items';

const WORLD_W = 1600;
const WORLD_H = 900;

export { WORLD_W, WORLD_H };

// ─── Wave Type Definitions ────────────────────────────────────────────────────

export const WAVE_TYPE_CONFIGS: Record<WaveType, WaveTypeConfig> = {
  standard: {
    id: 'standard',
    displayName: 'Standard',
    color: '#aaaacc',
    spawnWeights: { goblin: 0.35, skeleton: 0.28, demon: 0.17, orc: 0.20 },
    spawnRateMultiplier: 1.0,
    countMultiplier: 1.0,
    bossName: 'Dark Overlord',
    bossColor: '#1a0033',
    bossAbility: 'charge_volley',
  },
  goblin_horde: {
    id: 'goblin_horde',
    displayName: 'Goblin Horde',
    color: '#44bb22',
    spawnWeights: { goblin: 0.50, shaman: 0.25, spider: 0.25 },
    spawnRateMultiplier: 1.3,
    countMultiplier: 1.4,
    bossName: 'Goblin King',
    bossColor: '#227700',
    bossAbility: 'shockwave',
  },
  undead_rising: {
    id: 'undead_rising',
    displayName: 'Undead Rising',
    color: '#44ffaa',
    spawnWeights: { skeleton: 0.45, exploder: 0.30, witch: 0.25 },
    spawnRateMultiplier: 1.1,
    countMultiplier: 1.2,
    bossName: 'Bone Lord',
    bossColor: '#aaaacc',
    bossAbility: 'summon_skeletons',
  },
  demon_raid: {
    id: 'demon_raid',
    displayName: 'Demon Raid',
    color: '#ff4400',
    spawnWeights: { demon: 0.55, goblin: 0.25, orc: 0.20 },
    spawnRateMultiplier: 0.85,
    countMultiplier: 0.85,
    bossName: 'Demon Lord',
    bossColor: '#880022',
    bossAbility: 'aoe_stomp',
  },
  swarm: {
    id: 'swarm',
    displayName: 'Swarm',
    color: '#ffcc00',
    spawnWeights: { goblin: 0.40, shaman: 0.12, skeleton: 0.18, spider: 0.20, witch: 0.10 },
    spawnRateMultiplier: 1.5,
    countMultiplier: 1.3,
    bossName: 'Swarm Queen',
    bossColor: '#997700',
    bossAbility: 'swarm_call',
  },
};

// Simple deterministic seeded RNG (xorshift32) — same wave number always yields same type
function seededRand(seed: number): number {
  let x = seed ^ (seed << 13);
  x ^= x >> 17;
  x ^= x << 5;
  return (x >>> 0) / 0xFFFFFFFF;
}

export function selectWaveType(wave: number): WaveType {
  const easeIn = Math.min(1, (wave - 1) / 8);
  const weights: [WaveType, number][] = [
    ['standard', 0.30 - easeIn * 0.10],
    ['goblin_horde', 0.20 + easeIn * 0.05],
    ['undead_rising', 0.18 + easeIn * 0.05],
    ['demon_raid', 0.15 + easeIn * 0.07],
    ['swarm', 0.17 + easeIn * 0.08],
  ];
  // Seeded by wave number — same wave always produces the same wave type
  const r = seededRand(wave * 1337 + 42);
  let cumulative = 0;
  for (const [type, w] of weights) {
    cumulative += w;
    if (r < cumulative) return type;
  }
  return 'standard';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uid(): string {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

function dist(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// Squared distance — avoids sqrt when only comparing to a threshold
function distSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function normalize(v: Vec2): Vec2 {
  const d = Math.sqrt(v.x * v.x + v.y * v.y) || 1;
  return { x: v.x / d, y: v.y / d };
}

// ─── Enemy Type Spawning ──────────────────────────────────────────────────────

function selectEnemyTypeForWave(wave: number, waveType: WaveType): EnemyType {
  const weights = WAVE_TYPE_CONFIGS[waveType].spawnWeights;
  // Only allow demon/shaman/exploder from certain waves
  const effectiveWeights: Partial<Record<EnemyType, number>> = { ...weights };
  if (wave < 4 && effectiveWeights.demon) {
    effectiveWeights.goblin = (effectiveWeights.goblin ?? 0) + effectiveWeights.demon;
    delete effectiveWeights.demon;
  }
  if (wave < 3 && effectiveWeights.orc) {
    effectiveWeights.goblin = (effectiveWeights.goblin ?? 0) + effectiveWeights.orc;
    delete effectiveWeights.orc;
  }

  const entries = Object.entries(effectiveWeights) as [EnemyType, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [type, w] of entries) {
    r -= w;
    if (r <= 0) return type;
  }
  return 'goblin';
}

function enemyStatsForType(type: EnemyType, wave: number) {
  switch (type) {
    case 'skeleton':
      return { hp: 20 + wave * 8, speed: 85 + wave * 6, damage: 6 + wave * 1.5, radius: 13 };
    case 'demon':
      return { hp: 65 + wave * 22, speed: 38 + wave * 2.5, damage: 14 + wave * 3, radius: 24 };
    case 'shaman':
      return { hp: 28 + wave * 10, speed: 45 + wave * 3, damage: 5 + wave * 1.2, radius: 15 };
    case 'exploder':
      return { hp: 18 + wave * 6, speed: 55 + wave * 4, damage: 4 + wave, radius: 14 };
    case 'orc':
      return { hp: 85 + wave * 34, speed: 46 + wave * 2, damage: 20 + wave * 4, radius: 20 };
    case 'witch':
      return { hp: 38 + wave * 13, speed: 66 + wave * 3, damage: 8 + wave * 2, radius: 14 };
    case 'spider':
      return { hp: 18 + wave * 5, speed: 100 + wave * 7, damage: 4 + wave, radius: 11 };
    default: // goblin
      return { hp: 30 + wave * 12, speed: 58 + wave * 4, damage: 8 + wave * 2, radius: 17 };
  }
}

// ─── Game Init ────────────────────────────────────────────────────────────────

export function initGame(buffs?: StatBuffs): GameState {
  const startWeapon = createWeapon('chakram');

  const baseMaxHp = 100;
  const buffedMaxHp = Math.max(1, baseMaxHp + (buffs?.maxHp ?? 0));
  const startHeal = buffs?.startHeal ?? 0;
  // startHeal grants temporary overheal (up to 20% above max), representing a consumable flask used at run start
  const startHp = Math.min(Math.round(buffedMaxHp * 1.2), buffedMaxHp + startHeal);
  const baseSpeed = 160;
  const buffedSpeed = baseSpeed * (1 + (buffs?.speed ?? 0));

  const weapons: Weapon[] = [startWeapon];
  if (buffs?.projectileCount) {
    const extra = buffs.projectileCount;
    weapons[0] = { ...weapons[0], count: Math.max(1, weapons[0].count + extra) };
  }
  if (buffs?.damageMultiplier) {
    const mult = 1 + buffs.damageMultiplier;
    weapons[0] = { ...weapons[0], damage: Math.round(weapons[0].damage * mult) };
  }

  return {
    player: {
      pos: { x: WORLD_W / 2, y: WORLD_H / 2 },
      vel: { x: 0, y: 0 },
      hp: startHp,
      maxHp: buffedMaxHp,
      speed: buffedSpeed,
      facing: 0,
      xp: 0,
      xpToNext: 50,
      level: 1,
      invincibleTimer: 0,
      armor: buffs?.armor ?? 0,
      magnetRadius: 80,
      hpRegenRate: buffs?.hpRegenRate ?? 0,
      xpMultiplier: 1 + (buffs?.xpMultiplier ?? 0),
      critChance: 0.15,
      damageBoost: 1.0,
      passives: [],
    },
    enemies: [],
    projectiles: [],
    bossOrbs: [],
    xpGems: [],
    groundEffects: [],
    damageNumbers: [],
    particles: [],
    weapons,
    kills: 0,
    wave: 1,
    waveTimer: 45000,
    waveDuration: 45000,
    gameTime: 0,
    walkTime: 0,
    score: 0,
    damageShake: 0,
    phase: 'playing',
    upgradeChoices: [],
    paused: false,
    waveType: 'standard',
    bossGoldEarned: 0,
  };
}

// ─── Spawning ─────────────────────────────────────────────────────────────────

export function spawnEnemies(state: GameState, count: number): GameState {
  const px = state.player.pos.x;
  const py = state.player.pos.y;
  const newEnemies = [...state.enemies];
  const cfg = WAVE_TYPE_CONFIGS[state.waveType];
  const effectiveCount = Math.round(count * cfg.countMultiplier);

  for (let i = 0; i < effectiveCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = 360 + Math.random() * 100;
    const x = Math.max(20, Math.min(WORLD_W - 20, px + Math.cos(angle) * spawnDist));
    const y = Math.max(20, Math.min(WORLD_H - 20, py + Math.sin(angle) * spawnDist));

    const type = selectEnemyTypeForWave(state.wave, state.waveType);
    const stats = enemyStatsForType(type, state.wave);
    const hp = stats.hp + Math.random() * stats.hp * 0.3;

    const enemy: Enemy = {
      id: uid(),
      pos: { x, y },
      vel: { x: 0, y: 0 },
      hp,
      maxHp: hp,
      speed: stats.speed,
      damage: stats.damage,
      radius: stats.radius,
      type,
      flashTimer: 0,
      abilityTimer: 0,
      abilityState: 'idle',
      abilityData: {},
      speedMultiplier: 1,
      speedMultiplierTimer: 0,
    };

    // Shaman: heal pulse cooldown starts at random offset to stagger healing
    if (type === 'shaman') {
      enemy.abilityTimer = 2000 + Math.random() * 1500;
    }
    // Demon: charge cooldown
    if (type === 'demon') {
      enemy.abilityTimer = 2000 + Math.random() * 2000;
      enemy.abilityState = 'idle';
    }

    newEnemies.push(enemy);
  }

  return { ...state, enemies: newEnemies };
}

export function spawnBoss(state: GameState): GameState {
  const px = state.player.pos.x;
  const py = state.player.pos.y;
  const angle = Math.random() * Math.PI * 2;
  const spawnDist = 420;
  const x = Math.max(80, Math.min(WORLD_W - 80, px + Math.cos(angle) * spawnDist));
  const y = Math.max(80, Math.min(WORLD_H - 80, py + Math.sin(angle) * spawnDist));

  const wave = state.wave;
  const scaleFactor = 1 + (wave - 1) * 0.35;
  const baseHp = Math.round((800 + wave * 400) * scaleFactor);
  const cfg = WAVE_TYPE_CONFIGS[state.waveType];

  const boss: Enemy = {
    id: uid(),
    pos: { x, y },
    vel: { x: 0, y: 0 },
    hp: baseHp,
    maxHp: baseHp,
    speed: 32 + wave * 4,
    damage: 18 + wave * 6,
    radius: 40 + Math.min(wave * 3, 30),
    type: 'boss',
    flashTimer: 0,
    isBoss: true,
    bossAttackCooldown: 2000,
    chargeState: 'idle',
    chargeTimer: 0,
    slamState: 'idle',
    slamTimer: 0,
    telegraphColor: undefined,
    bossVariant: state.waveType,
    bossExtraAbilityCooldown: 5000,
    bossExtraAbilityState: 'idle',
    bossExtraAbilityTimer: 0,
  };

  return { ...state, enemies: [...state.enemies, boss], bossOrbs: [] };
}

// ─── Particle Helpers ─────────────────────────────────────────────────────────

function createProjectile(
  weapon: Weapon,
  playerPos: Vec2,
  targetPos: Vec2,
  offsetAngle: number = 0
): Projectile {
  const dx = targetPos.x - playerPos.x;
  const dy = targetPos.y - playerPos.y;
  const baseAngle = Math.atan2(dy, dx);
  const angle = baseAngle + offsetAngle;

  let life = 1800;
  if (weapon.id === 'boomerang') life = 1200;
  else if (weapon.id === 'lightning') life = 400;
  else if (weapon.id === 'cross') life = 1400;
  else if (weapon.id === 'frost') life = 1600;
  else if (weapon.id === 'glaive') life = 2200;
  else if (weapon.id === 'nova') life = 1100;

  let pierce = 1;
  if (weapon.id === 'chakram') pierce = 3;
  else if (weapon.id === 'boomerang') pierce = 5;
  else if (weapon.id === 'lightning') pierce = 999;
  else if (weapon.id === 'cross') pierce = 2;
  else if (weapon.id === 'glaive') pierce = 10;

  return {
    id: uid(),
    pos: { x: playerPos.x, y: playerPos.y },
    vel: {
      x: Math.cos(angle) * weapon.speed,
      y: Math.sin(angle) * weapon.speed,
    },
    weaponType: weapon.id,
    damage: weapon.damage,
    color: weapon.color,
    size: weapon.size,
    life,
    maxLife: life,
    pierce,
    hitEnemies: new Set<string>(),
    returnTarget: weapon.id === 'boomerang' ? { x: playerPos.x, y: playerPos.y } : undefined,
    returning: false,
  };
}

function nearestEnemy(pos: Vec2, enemies: Enemy[]): Enemy | null {
  let best: Enemy | null = null;
  let bestDistSq = Infinity;
  for (const e of enemies) {
    const dsq = distSq(pos, e.pos);
    if (dsq < bestDistSq) { bestDistSq = dsq; best = e; }
  }
  return best;
}

// Mutates the working copy directly — callers already hold a fresh copy so no extra spread needed
function spawnParticles(pos: Vec2, color: string, count: number, particles: Particle[]): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 100;
    particles.push({
      id: uid(),
      pos: { x: pos.x, y: pos.y },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      color,
      size: 2 + Math.random() * 5,
      life: 400 + Math.random() * 500,
      maxLife: 900,
    });
  }
}

function dropXpGems(pos: Vec2, count: number, valueEach: number, gems: XpGem[]): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 60 + Math.random() * 80;
    gems.push({
      id: uid(),
      pos: { x: pos.x + (Math.random() - 0.5) * 20, y: pos.y + (Math.random() - 0.5) * 20 },
      vel: { x: Math.cos(angle) * spd, y: Math.sin(angle) * spd },
      value: valueEach,
      age: 0,
    });
  }
}

type CooldownsRef = { current: Record<string, number> };

// ─── Main Tick ────────────────────────────────────────────────────────────────

export function tickGame(
  state: GameState,
  dt: number,
  joystick: Vec2,
  weaponCooldowns: CooldownsRef
): GameState {
  if ((state.phase !== 'playing' && state.phase !== 'boss') || state.paused) return state;

  const s = { ...state };
  s.gameTime += dt;
  s.waveTimer = Math.max(0, s.waveTimer - dt);
  s.damageShake = Math.max(0, s.damageShake - dt * 0.025);

  const joystickLen = Math.sqrt(joystick.x * joystick.x + joystick.y * joystick.y);
  s.walkTime = joystickLen > 0.1 ? s.walkTime + dt : 0;

  // --- Move Player ---
  const pSpeed = s.player.speed;
  const newPos: Vec2 = {
    x: Math.max(20, Math.min(WORLD_W - 20, s.player.pos.x + joystick.x * pSpeed * (dt / 1000))),
    y: Math.max(20, Math.min(WORLD_H - 20, s.player.pos.y + joystick.y * pSpeed * (dt / 1000))),
  };

  const jLen = Math.sqrt(joystick.x * joystick.x + joystick.y * joystick.y);
  let facing = s.player.facing;
  if (jLen > 0.1) {
    const targetFacing = Math.atan2(joystick.y, joystick.x);
    let diff = targetFacing - facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    facing += diff * Math.min(1, dt * 0.012);
  }

  const regenHp = Math.min(
    s.player.maxHp,
    s.player.hp + s.player.hpRegenRate * (dt / 1000)
  );

  s.player = {
    ...s.player,
    pos: newPos,
    vel: { x: joystick.x * pSpeed, y: joystick.y * pSpeed },
    hp: regenHp,
    facing,
    invincibleTimer: Math.max(0, s.player.invincibleTimer - dt),
  };

  // --- Boss AI Constants ---
  const CHARGE_TELEGRAPH_MS = 700;
  const CHARGE_DURATION_MS = 500;
  const SLAM_TELEGRAPH_MS = 900;
  const SLAM_FIRE_MS = 200;
  const BOSS_ATTACK_BASE_INTERVAL = 4500;

  let bossAoeProjectiles: { pos: Vec2; vel: Vec2; damage: number }[] = [];
  let newGroundEffects: GroundEffect[] = [...s.groundEffects];
  let newParticles: Particle[] = [...s.particles];
  let newEnemies: Enemy[] = [...s.enemies];

  // --- Update enemies (ability ticks + movement) ---
  // First pass: collect shaman positions for heal logic
  const allEnemiesSnapshot = newEnemies;

  // Track which shamans fired their pulse this tick (pos for heal application)
  const shamanPulsePositions: Vec2[] = [];
  // Boss summon requests (Bone Lord skeleton summon)
  const bossSpawnRequests: Enemy[] = [];

  newEnemies = allEnemiesSnapshot.map(e => {
    if (e.isBoss) {
      return tickBoss(e, s, dt, bossAoeProjectiles, newGroundEffects, newParticles, allEnemiesSnapshot, bossSpawnRequests);
    }
    const result = tickRegularEnemy(e, s, dt, allEnemiesSnapshot, newGroundEffects, newParticles);
    // Collect shaman pulse positions — only when healPulseRippleTimer was just set this tick
    if (result.type === 'shaman' && result.healPulseJustFired) {
      shamanPulsePositions.push({ ...result.pos });
    }
    return result;
  });

  // Heal ripple from shamans: apply HP to nearby enemies — only once per pulse event
  if (shamanPulsePositions.length > 0) {
    for (const pulsePos of shamanPulsePositions) {
      const healAmount = 6 + s.wave * 2;
      const healRadiusSq = 80 * 80;
      for (let i = 0; i < newEnemies.length; i++) {
        if (distSq(pulsePos, newEnemies[i].pos) < healRadiusSq) {
          const other = newEnemies[i];
          newEnemies[i] = { ...other, hp: Math.min(other.maxHp, other.hp + healAmount) };
        }
      }
    }
  }

  // Add boss summons (e.g. Bone Lord summoned skeletons) to enemy list
  if (bossSpawnRequests.length > 0) {
    newEnemies = [...newEnemies, ...bossSpawnRequests];
  }

  // --- Fire Weapons ---
  const now = Date.now();
  let newProjectiles = [...s.projectiles];
  for (const weapon of s.weapons) {
    const key = weapon.id;
    if (!weaponCooldowns.current[key]) weaponCooldowns.current[key] = 0;
    if (now - weaponCooldowns.current[key] >= weapon.cooldown) {
      weaponCooldowns.current[key] = now;
      if (s.enemies.length === 0) continue;

      const target = nearestEnemy(s.player.pos, s.enemies);
      if (!target) continue;

      const boostedWeapon = s.player.damageBoost !== 1
        ? { ...weapon, damage: Math.round(weapon.damage * s.player.damageBoost) }
        : weapon;

      if (weapon.id === 'withdraw' || weapon.id === 'cross' || weapon.id === 'nova') {
        for (let i = 0; i < weapon.count; i++) {
          const angle = (i / weapon.count) * Math.PI * 2;
          newProjectiles.push(createProjectile(boostedWeapon, s.player.pos, {
            x: s.player.pos.x + Math.cos(angle) * 100,
            y: s.player.pos.y + Math.sin(angle) * 100,
          }));
        }
      } else {
        for (let i = 0; i < weapon.count; i++) {
          const spread = weapon.count > 1 ? (i - (weapon.count - 1) / 2) * 0.25 : 0;
          newProjectiles.push(createProjectile(boostedWeapon, s.player.pos, target.pos, spread));
        }
      }
    }
  }

  // --- Move Projectiles + Collision ---
  let newDamageNums: DamageNumber[] = [...s.damageNumbers];
  let newXpGems: XpGem[] = [...s.xpGems];
  let kills = s.kills;
  let score = s.score;
  let bossGoldEarned = s.bossGoldEarned;
  const survivingProjectiles: Projectile[] = [];

  for (const proj of newProjectiles) {
    let p = { ...proj, hitEnemies: new Set(proj.hitEnemies) };
    p.life -= dt;
    if (p.life <= 0) continue;

    if (p.weaponType === 'boomerang') {
      if (!p.returning && p.life < p.maxLife * 0.4) p.returning = true;
      if (p.returning) {
        p.returnTarget = { x: s.player.pos.x, y: s.player.pos.y };
        const dir = normalize({ x: p.returnTarget.x - p.pos.x, y: p.returnTarget.y - p.pos.y });
        p.vel = { x: dir.x * 300, y: dir.y * 300 };
        if (dist(p.pos, p.returnTarget) < 25) continue;
      }
    }

    p.pos = {
      x: p.pos.x + p.vel.x * (dt / 1000),
      y: p.pos.y + p.vel.y * (dt / 1000),
    };

    if (p.pos.x < 0 || p.pos.x > WORLD_W || p.pos.y < 0 || p.pos.y > WORLD_H) continue;

    const newEnemiesAfterHit: Enemy[] = [];
    let projDead = false;

    for (const enemy of newEnemies) {
      if (p.hitEnemies.has(enemy.id)) {
        newEnemiesAfterHit.push(enemy);
        continue;
      }
      const hitRadius = p.size + enemy.radius;
      if (distSq(p.pos, enemy.pos) < hitRadius * hitRadius) {
        p.hitEnemies.add(enemy.id);
        const crit = Math.random() < s.player.critChance;
        const rawDmg = Math.round(p.damage * (crit ? 2 : 1));
        const newHp = enemy.hp - rawDmg;

        newDamageNums.push({
          id: uid(),
          pos: { x: enemy.pos.x + (Math.random() - 0.5) * 30, y: enemy.pos.y - 20 },
          value: rawDmg,
          isCrit: crit,
          age: 0,
          maxAge: 900,
          color: crit ? '#ff6b35' : (p.weaponType === 'frost' ? '#88eeff' : '#fff'),
        });

        if (p.weaponType === 'fireball') {
          newGroundEffects.push({
            id: uid(),
            pos: { ...p.pos },
            type: 'scorch',
            life: 2200,
            maxLife: 2200,
            size: 28,
          });
        }

        if (newHp <= 0) {
          // --- Skeleton Reanimate ---
          if (enemy.type === "skeleton" && !enemy.reanimated && Math.random() < 0.25) {
            const reanimateHp = enemy.maxHp * 0.30;
            newEnemiesAfterHit.push({
              ...enemy,
              hp: reanimateHp,
              flashTimer: 500,
              reanimated: true,
              reanimateFlashTimer: 500,
            });
          } else if (enemy.type === "exploder" && !enemy.explosionTriggered) {
            // --- Exploder death explosion ---
            kills++;
            score += 10 * s.wave;
            const gemCount = 2 + Math.floor(Math.random() * 2);
            const gemValue = 8 + s.wave * 2;
            dropXpGems(enemy.pos, gemCount, gemValue, newXpGems);
            spawnParticles(enemy.pos, "#ff8800", 6, newParticles);
            newGroundEffects.push({
              id: uid(),
              pos: { ...enemy.pos },
              type: "explosion",
              life: 600,
              maxLife: 600,
              size: 60,
              color: "#ff6600",
            });
            // Mark as triggered so we don"t double-process; we"ll check player collision below
            newEnemiesAfterHit.push({ ...enemy, hp: 0, explosionTriggered: true });
          } else {
            kills++;
            score += (10 + (enemy.isBoss ? 200 : 0)) * s.wave;
            const gemCount = enemy.isBoss ? 12 : (2 + Math.floor(Math.random() * 2));
            const gemValue = enemy.isBoss ? 15 : (8 + s.wave * 2);
            dropXpGems(enemy.pos, gemCount, gemValue, newXpGems);
            const deathColor = enemy.type === "skeleton" || enemy.type === "exploder" ? "#ddddcc"
              : enemy.type === "demon" ? "#cc2222"
              : enemy.type === "boss" ? "#ff4444"
              : enemy.type === "shaman" || enemy.type === "witch" ? "#aa44ff"
              : enemy.type === "orc" ? "#4a8a20"
              : enemy.type === "spider" ? "#6622aa"
              : "#cc7744";
            spawnParticles(enemy.pos, deathColor, enemy.isBoss ? 10 : 4, newParticles);

            // Boss gold drop: base 50 + 25 per wave, so later bosses reward more
            if (enemy.isBoss) {
              const goldDrop = 50 + s.wave * 25;
              bossGoldEarned += goldDrop;
              // Show floating "+X Gold" popup using the gold damage number slot
              newDamageNums.push({
                id: uid(),
                pos: { x: enemy.pos.x, y: enemy.pos.y - 40 },
                value: goldDrop,
                isCrit: false,
                age: 0,
                maxAge: 1800,
                color: "#ffdd00",
              });
            }
          }
        } else {
          const frostSlow = (p.weaponType === 'frost' && (enemy.speedMultiplier ?? 1) <= 1)
            ? { speedMultiplier: 0.45, speedMultiplierTimer: 1800 }
            : {};
          newEnemiesAfterHit.push({ ...enemy, hp: newHp, flashTimer: 120, ...frostSlow });
        }

        if (p.hitEnemies.size >= p.pierce) projDead = true;
      } else {
        newEnemiesAfterHit.push(enemy);
      }
    }

    newEnemies = newEnemiesAfterHit;
    if (!projDead) survivingProjectiles.push(p);
  }

  // Remove dead exploder skeletons and track their explosion positions for player damage
  const exploderPositions: Vec2[] = [];
  newEnemies = newEnemies.filter(e => {
    if (e.type === 'exploder' && e.explosionTriggered && e.hp <= 0) {
      exploderPositions.push({ ...e.pos });
      return false;
    }
    return true;
  });

  // --- Player-Enemy Collisions ---
  let playerHp = s.player.hp;
  let playerInvincible = s.player.invincibleTimer;
  let damageShake = s.damageShake;

  if (playerInvincible <= 0) {
    for (const e of newEnemies) {
      if (distSq(s.player.pos, e.pos) < (28 + e.radius) * (28 + e.radius)) {
        const isCharging = e.isBoss && e.chargeState === 'charging';
        const isDemonDashing = e.type === 'demon' && e.abilityState === 'dash';
        const rawDmg = isCharging
          ? e.damage * 2.5
          : isDemonDashing
          ? e.damage * 2 * (dt / 1000)
          : e.damage * (dt / 1000);
        const reduced = rawDmg * (1 - s.player.armor);
        playerHp -= reduced;
        playerInvincible = isCharging ? 800 : 600;
        damageShake = isCharging ? 14 : 9;
        spawnParticles(s.player.pos, '#ff3333', isCharging ? 8 : 4, newParticles);
        break;
      }
    }

    // Exploder explosion damage
    for (const ep of exploderPositions) {
      if (distSq(s.player.pos, ep) < 3600) {
        const explodeDmg = (10 + s.wave * 3) * (1 - s.player.armor);
        playerHp -= explodeDmg;
        playerInvincible = 600;
        damageShake = 11;
        spawnParticles(s.player.pos, '#ff8800', 6, newParticles);
        break;
      }
    }
  }

  // --- Boss AoE Orbs ---
  let newBossOrbs: BossOrb[] = s.bossOrbs
    .map(orb => ({
      ...orb,
      pos: {
        x: orb.pos.x + orb.vel.x * (dt / 1000),
        y: orb.pos.y + orb.vel.y * (dt / 1000),
      },
      life: orb.life - dt,
    }))
    .filter(orb => orb.life > 0 && orb.pos.x > 0 && orb.pos.x < WORLD_W && orb.pos.y > 0 && orb.pos.y < WORLD_H && !orb.hit);

  for (const raw of bossAoeProjectiles) {
    newBossOrbs.push({
      id: uid(),
      pos: { ...raw.pos },
      vel: { ...raw.vel },
      damage: raw.damage,
      life: 2200,
      maxLife: 2200,
      hit: false,
    });
  }

  if (playerInvincible <= 0) {
    for (let i = 0; i < newBossOrbs.length; i++) {
      const orb = newBossOrbs[i];
      if (distSq(s.player.pos, orb.pos) < 400) {
        const reduced = orb.damage * (1 - s.player.armor);
        playerHp -= reduced;
        playerInvincible = 400;
        damageShake = 7;
        spawnParticles(s.player.pos, '#cc44ff', 5, newParticles);
        newBossOrbs[i] = { ...orb, hit: true };
        break;
      }
    }
    newBossOrbs = newBossOrbs.filter(o => !o.hit);
  }

  // --- XP Gem Movement & Collection ---
  const magnetR = s.player.magnetRadius;
  let xpGained = 0;
  newXpGems = newXpGems
    .map(gem => {
      const newAge = gem.age + dt;
      const friction = gem.age < 300 ? 1 : 0.88;
      let vel = { x: gem.vel.x * friction, y: gem.vel.y * friction };

      const d = dist(gem.pos, s.player.pos);
      if (d < magnetR) {
        const dir = normalize({ x: s.player.pos.x - gem.pos.x, y: s.player.pos.y - gem.pos.y });
        const pull = Math.max(60, (1 - d / magnetR) * 300);
        vel = { x: dir.x * pull, y: dir.y * pull };
      }

      return {
        ...gem,
        pos: {
          x: gem.pos.x + vel.x * (dt / 1000),
          y: gem.pos.y + vel.y * (dt / 1000),
        },
        vel,
        age: newAge,
      };
    })
    .filter(gem => {
      if (distSq(gem.pos, s.player.pos) < 400) {
        xpGained += gem.value * (s.player.xpMultiplier ?? 1);
        return false;
      }
      return gem.age < 15000;
    });

  // --- XP Level Up ---
  let xp = s.player.xp + xpGained;
  let xpToNext = s.player.xpToNext;
  let playerLevel = s.player.level;
  let maxHp = s.player.maxHp;
  let shouldUpgrade = false;

  while (xp >= xpToNext) {
    xp -= xpToNext;
    playerLevel++;
    xpToNext = Math.round(xpToNext * 1.35);
    maxHp += 10;
    shouldUpgrade = true;
    spawnParticles(s.player.pos, '#44aaff', 10, newParticles);
  }

  // --- Update Ground Effects ---
  newGroundEffects = newGroundEffects
    .map(ef => ({ ...ef, life: ef.life - dt }))
    .filter(ef => ef.life > 0)
    .slice(-30);

  // --- Update Damage Numbers ---
  newDamageNums = newDamageNums
    .map(d => ({ ...d, age: d.age + dt }))
    .filter(d => d.age < d.maxAge);

  // --- Update Particles ---
  newParticles = newParticles
    .map(p => ({
      ...p,
      pos: { x: p.pos.x + p.vel.x * (dt / 1000), y: p.pos.y + p.vel.y * (dt / 1000) },
      vel: { x: p.vel.x * 0.90, y: p.vel.y * 0.90 },
      life: p.life - dt,
    }))
    .filter(p => p.life > 0);

  if (playerHp <= 0) {
    return { ...s, player: { ...s.player, hp: 0 }, phase: 'gameover' };
  }

  let newPhase = s.phase as GameState['phase'];
  let upgradeChoices = s.upgradeChoices;
  let wave = s.wave;
  let waveTimer = s.waveTimer;
  let waveType = s.waveType;

  // Boss death is checked FIRST so the wave always advances even if the player
  // simultaneously levelled up (shouldUpgrade) from boss XP drops.
  let bossJustDied = false;
  if (s.phase === 'boss') {
    const bossAlive = newEnemies.some(e => e.isBoss);
    if (!bossAlive) {
      bossJustDied = true;
      newBossOrbs = [];
      wave = s.wave + 1;
      waveTimer = 45000 + wave * 5000;
      waveType = selectWaveType(wave);
    }
  }

  if (shouldUpgrade || bossJustDied) {
    // Always offer an upgrade after boss kill or level-up
    const choices = pickUpgradeChoices(s.weapons, s.player.passives);
    if (choices.length > 0) {
      newPhase = 'upgrade';
      upgradeChoices = choices;
    } else {
      newPhase = 'playing';
    }
  } else if (s.phase === 'playing' && s.waveTimer <= 0) {
    newPhase = 'boss';
  }

  return {
    ...s,
    player: {
      ...s.player,
      pos: newPos,
      hp: Math.min(maxHp, playerHp),
      maxHp,
      facing,
      xp,
      xpToNext,
      level: playerLevel,
      invincibleTimer: playerInvincible,
    },
    enemies: newEnemies,
    projectiles: survivingProjectiles,
    bossOrbs: newBossOrbs.slice(-40),
    xpGems: newXpGems.slice(-60),
    groundEffects: newGroundEffects,
    damageNumbers: newDamageNums.slice(-20),
    particles: newParticles.slice(-60),
    kills,
    score,
    wave,
    waveTimer,
    waveType,
    damageShake,
    phase: newPhase,
    upgradeChoices,
    bossGoldEarned,
  };
}

// ─── Enemy AI Tickers ─────────────────────────────────────────────────────────

function tickBoss(
  e: Enemy,
  s: GameState,
  dt: number,
  bossAoeProjectiles: { pos: Vec2; vel: Vec2; damage: number }[],
  newGroundEffects: GroundEffect[],
  newParticles: Particle[],
  allEnemies: Enemy[],
  bossSpawnRequests: Enemy[]
): Enemy {
  const wave = s.wave;
  const attackInterval = Math.max(2000, 4500 - wave * 300);
  let bossAttackCooldown = (e.bossAttackCooldown ?? attackInterval) - dt;
  let chargeState = e.chargeState ?? 'idle';
  let chargeTimer = (e.chargeTimer ?? 0) - dt;
  let chargeVel = e.chargeVel;
  let slamState = e.slamState ?? 'idle';
  let slamTimer = (e.slamTimer ?? 0) - dt;
  let telegraphColor = e.telegraphColor;
  let pos = { ...e.pos };
  let vel = { ...e.vel };
  let bossExtraAbilityCooldown = (e.bossExtraAbilityCooldown ?? 5000) - dt;
  let bossExtraAbilityState = e.bossExtraAbilityState ?? 'idle';
  let bossExtraAbilityTimer = (e.bossExtraAbilityTimer ?? 0) - dt;

  // Tick charge attack state machine
  if (chargeState === 'telegraph') {
    telegraphColor = '#ff8800';
    if (chargeTimer <= 0) {
      const dir = normalize({ x: s.player.pos.x - pos.x, y: s.player.pos.y - pos.y });
      chargeVel = { x: dir.x * 700, y: dir.y * 700 };
      chargeState = 'charging';
      chargeTimer = 500;
    }
  } else if (chargeState === 'charging') {
    telegraphColor = '#ffdd00';
    if (chargeVel) {
      pos = {
        x: Math.max(e.radius, Math.min(WORLD_W - e.radius, pos.x + chargeVel.x * (dt / 1000))),
        y: Math.max(e.radius, Math.min(WORLD_H - e.radius, pos.y + chargeVel.y * (dt / 1000))),
      };
    }
    if (chargeTimer <= 0) {
      chargeState = 'idle';
      chargeVel = undefined;
      telegraphColor = undefined;
    }
  }

  // Tick slam attack state machine
  if (slamState === 'telegraph') {
    telegraphColor = telegraphColor ?? '#cc00ff';
    if (slamTimer <= 0) {
      slamState = 'firing';
      slamTimer = 200;
      const burstCount = 8 + Math.min(wave * 2, 12);
      for (let i = 0; i < burstCount; i++) {
        const angle = (i / burstCount) * Math.PI * 2;
        const speed = 220 + wave * 15;
        bossAoeProjectiles.push({
          pos: { x: pos.x, y: pos.y },
          vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
          damage: (12 + wave * 4),
        });
      }
    }
  } else if (slamState === 'firing') {
    if (slamTimer <= 0) {
      slamState = 'idle';
      telegraphColor = undefined;
    }
  }

  if (bossAttackCooldown <= 0 && chargeState === 'idle' && slamState === 'idle') {
    bossAttackCooldown = attackInterval;
    if (Math.random() < 0.5) {
      chargeState = 'telegraph';
      chargeTimer = 700;
    } else {
      slamState = 'telegraph';
      slamTimer = 900;
    }
  }

  // Themed extra boss ability
  const variant = e.bossVariant ?? 'standard';
  if (bossExtraAbilityCooldown <= 0 && bossExtraAbilityState === 'idle') {
    bossExtraAbilityCooldown = 6000 + Math.random() * 2000;
    bossExtraAbilityState = 'active';
    bossExtraAbilityTimer = 1200;

    const cfg = WAVE_TYPE_CONFIGS[variant];
    if (cfg.bossAbility === 'shockwave') {
      // Goblin King — radial knockback shockwave
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        bossAoeProjectiles.push({
          pos: { x: pos.x, y: pos.y },
          vel: { x: Math.cos(angle) * 350, y: Math.sin(angle) * 350 },
          damage: 8 + wave * 2,
        });
      }
      newGroundEffects.push({ id: uid(), pos: { ...pos }, type: 'shockwave', life: 400, maxLife: 400, size: 80, color: '#44bb22' });
    } else if (cfg.bossAbility === 'aoe_stomp') {
      // Demon Lord — large AOE stomp ground effect + aoe damage via expanding ground effect
      newGroundEffects.push({ id: uid(), pos: { ...pos }, type: 'stomp', life: 600, maxLife: 600, size: 120, color: '#ff4400' });
      // Also deal damage via orbs at close range
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        bossAoeProjectiles.push({
          pos: { x: pos.x, y: pos.y },
          vel: { x: Math.cos(angle) * 120, y: Math.sin(angle) * 120 },
          damage: 15 + wave * 3,
        });
      }
    } else if (cfg.bossAbility === 'swarm_call') {
      // Swarm Queen — burst of fast small projectiles
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        bossAoeProjectiles.push({
          pos: { x: pos.x, y: pos.y },
          vel: { x: Math.cos(angle) * 280, y: Math.sin(angle) * 280 },
          damage: 5 + wave,
        });
      }
    } else if (cfg.bossAbility === 'summon_skeletons') {
      // Bone Lord — summon 3 skeleton minions around the boss
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        const spawnX = Math.max(20, Math.min(WORLD_W - 20, pos.x + Math.cos(angle) * 80));
        const spawnY = Math.max(20, Math.min(WORLD_H - 20, pos.y + Math.sin(angle) * 80));
        const skelHp = 20 + wave * 6;
        bossSpawnRequests.push({
          id: uid(),
          pos: { x: spawnX, y: spawnY },
          vel: { x: 0, y: 0 },
          hp: skelHp,
          maxHp: skelHp,
          speed: 85 + wave * 5,
          damage: 5 + wave,
          radius: 13,
          type: 'skeleton',
          flashTimer: 300,
          abilityTimer: 0,
          abilityState: 'idle',
          abilityData: {},
          speedMultiplier: 1,
          speedMultiplierTimer: 0,
        });
      }
      newGroundEffects.push({ id: uid(), pos: { ...pos }, type: 'shockwave', life: 500, maxLife: 500, size: 90, color: '#44ffaa' });
    } else if (cfg.bossAbility === 'charge_volley') {
      // Standard boss — fires 5 fast targeted projectiles toward the player
      const dir = normalize({ x: s.player.pos.x - pos.x, y: s.player.pos.y - pos.y });
      const baseAngle = Math.atan2(dir.y, dir.x);
      for (let i = 0; i < 5; i++) {
        const spread = (i - 2) * 0.2;
        const a = baseAngle + spread;
        const speed = 280 + wave * 10;
        bossAoeProjectiles.push({
          pos: { x: pos.x, y: pos.y },
          vel: { x: Math.cos(a) * speed, y: Math.sin(a) * speed },
          damage: 10 + wave * 3,
        });
      }
    }
  }

  if (bossExtraAbilityState === 'active' && bossExtraAbilityTimer <= 0) {
    bossExtraAbilityState = 'idle';
  }

  let moveSpeed = e.speed;
  if (chargeState === 'telegraph' || slamState === 'telegraph') moveSpeed *= 0.3;
  if (chargeState !== 'charging') {
    const dir = normalize({ x: s.player.pos.x - pos.x, y: s.player.pos.y - pos.y });
    pos = {
      x: Math.max(e.radius, Math.min(WORLD_W - e.radius, pos.x + dir.x * moveSpeed * (dt / 1000))),
      y: Math.max(e.radius, Math.min(WORLD_H - e.radius, pos.y + dir.y * moveSpeed * (dt / 1000))),
    };
  }

  return {
    ...e,
    pos,
    vel,
    flashTimer: Math.max(0, e.flashTimer - dt),
    bossAttackCooldown,
    chargeState,
    chargeTimer,
    chargeVel,
    slamState,
    slamTimer,
    telegraphColor,
    bossExtraAbilityCooldown,
    bossExtraAbilityState,
    bossExtraAbilityTimer,
  };
}

function tickRegularEnemy(
  e: Enemy,
  s: GameState,
  dt: number,
  allEnemies: Enemy[],
  newGroundEffects: GroundEffect[],
  newParticles: Particle[]
): Enemy {
  let abilityTimer = (e.abilityTimer ?? 0) - dt;
  let abilityState = e.abilityState ?? 'idle';
  let speedMultiplier = e.speedMultiplier ?? 1;
  let speedMultiplierTimer = (e.speedMultiplierTimer ?? 0) - dt;
  let healPulseRippleTimer = (e.healPulseRippleTimer ?? 0) - dt;
  let reanimateFlashTimer = (e.reanimateFlashTimer ?? 0) - dt;
  let chargeVel = e.chargeVel;

  // Decay speed modifier (boost or slow)
  if (speedMultiplierTimer <= 0 && speedMultiplier !== 1) {
    speedMultiplier = 1;
  }

  // --- Goblin Pack Rush ---
  if (e.type === 'goblin' && speedMultiplierTimer <= 0) {
    if (abilityTimer <= 0) {
      // Count nearby goblins
      let nearbyCount = 0;
      for (const other of allEnemies) {
        if (other.id !== e.id && (other.type === 'goblin' || other.type === 'shaman') && distSq(e.pos, other.pos) < 3600) {
          nearbyCount++;
        }
      }
      if (nearbyCount >= 3) {
        speedMultiplier = 1.7;
        speedMultiplierTimer = 1500;
      }
      abilityTimer = 400; // recheck every 400ms
    }
  }

  // --- Orc Berserker Rage ---
  if (e.type === 'orc' && !e.abilityData?.raged && e.hp / e.maxHp < 0.35) {
    speedMultiplier = 1.65;
    speedMultiplierTimer = 999999;
  }

  // --- Shaman Heal Pulse ---
  let healPulseJustFired = false;
  if (e.type === 'shaman') {
    if (abilityTimer <= 0) {
      abilityTimer = 3000;
      healPulseRippleTimer = 300;
      healPulseJustFired = true; // heal applied once this tick externally
      newGroundEffects.push({
        id: uid(),
        pos: { ...e.pos },
        type: 'heal_ripple',
        life: 400,
        maxLife: 400,
        size: 80,
        color: '#aa44ff',
      });
    }
  }

  // --- Demon Charge ability ---
  if (e.type === 'demon') {
    if (abilityState === 'idle' && abilityTimer <= 0) {
      abilityState = 'windup';
      abilityTimer = 500; // windup duration
    } else if (abilityState === 'windup') {
      if (abilityTimer <= 0) {
        // Launch dash
        const dir = normalize({ x: s.player.pos.x - e.pos.x, y: s.player.pos.y - e.pos.y });
        chargeVel = { x: dir.x * 400, y: dir.y * 400 };
        abilityState = 'dash';
        abilityTimer = 300;
      }
    } else if (abilityState === 'dash') {
      if (abilityTimer <= 0) {
        abilityState = 'idle';
        abilityTimer = 4000; // cooldown before next charge
        chargeVel = undefined;
      }
    }
  }

  // --- Movement ---
  const dir = normalize({ x: s.player.pos.x - e.pos.x, y: s.player.pos.y - e.pos.y });
  let fx = dir.x;
  let fy = dir.y;

  if (abilityState !== 'dash') {
    const avoidance: Vec2 = { x: 0, y: 0 };
    for (const other of allEnemies) {
      if (other.id === e.id) continue;
      const adx = e.pos.x - other.pos.x;
      const ady = e.pos.y - other.pos.y;
      const minDist = e.radius + other.radius + 4;
      // AABB fast reject: skip sqrt unless enemies are close enough to overlap
      if (Math.abs(adx) > minDist || Math.abs(ady) > minDist) continue;
      const adsq = adx * adx + ady * ady;
      if (adsq > 0 && adsq < minDist * minDist) {
        const ad = Math.sqrt(adsq);
        avoidance.x += adx / ad * 2.5;
        avoidance.y += ady / ad * 2.5;
      }
    }
    fx = dir.x + avoidance.x;
    fy = dir.y + avoidance.y;
  }

  const fl = Math.sqrt(fx * fx + fy * fy) || 1;
  let effectiveSpeed: number;
  if (abilityState === 'dash' && chargeVel) {
    fx = chargeVel.x;
    fy = chargeVel.y;
    effectiveSpeed = 1; // chargeVel already scaled
  } else if (abilityState === 'windup') {
    effectiveSpeed = e.speed * 0.2;
  } else {
    effectiveSpeed = e.speed * speedMultiplier;
  }

  const newPos = abilityState === 'dash' && chargeVel ? {
    x: Math.max(20, Math.min(WORLD_W - 20, e.pos.x + chargeVel.x * (dt / 1000))),
    y: Math.max(20, Math.min(WORLD_H - 20, e.pos.y + chargeVel.y * (dt / 1000))),
  } : {
    x: Math.max(20, Math.min(WORLD_W - 20, e.pos.x + (fx / fl) * effectiveSpeed * (dt / 1000))),
    y: Math.max(20, Math.min(WORLD_H - 20, e.pos.y + (fy / fl) * effectiveSpeed * (dt / 1000))),
  };

  return {
    ...e,
    pos: newPos,
    flashTimer: Math.max(0, e.flashTimer - dt),
    abilityTimer,
    abilityState,
    speedMultiplier,
    speedMultiplierTimer,
    healPulseRippleTimer,
    reanimateFlashTimer,
    chargeVel,
    healPulseJustFired,
  };
}

// ─── Upgrade System ───────────────────────────────────────────────────────────

function pickUpgradeChoices(
  currentWeapons: Weapon[],
  currentPassives: PassiveType[]
): UpgradeOption[] {
  const allOptions: UpgradeOption[] = [];
  const ownedMap = new Map(currentWeapons.map(w => [w.id, w]));

  for (const wType of [...ALL_WEAPON_TYPES].sort(() => Math.random() - 0.5)) {
    const existing = ownedMap.get(wType);
    if (existing && existing.level < 5) {
      allOptions.push({
        ...existing,
        level: existing.level + 1,
        damage: Math.round(existing.damage * 1.2),
        count: Math.min(existing.count + (existing.level % 2 === 0 ? 1 : 0), 6),
      });
    } else if (!ownedMap.has(wType)) {
      allOptions.push(createWeapon(wType));
    }
  }

  const passiveCounts = new Map<PassiveType, number>();
  for (const p of currentPassives) {
    passiveCounts.set(p, (passiveCounts.get(p) || 0) + 1);
  }
  for (const pType of [...ALL_PASSIVE_TYPES].sort(() => Math.random() - 0.5)) {
    const count = passiveCounts.get(pType) || 0;
    if (count < 10) {
      allOptions.push(createPassive(pType, count + 1));
    }
  }

  const shuffled = allOptions.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3);
}

export function applyUpgrade(state: GameState, choice: UpgradeOption): GameState {
  const newWaveTimer = state.waveTimer <= 0
    ? state.waveDuration + state.wave * 5000
    : state.waveTimer;

  const base = {
    ...state,
    phase: 'playing' as const,
    upgradeChoices: [],
    waveTimer: newWaveTimer,
  };

  if ('isPassive' in choice) {
    const p = choice as PassiveUpgrade;
    const newPassives = [...state.player.passives, p.id];
    let { speed, armor, magnetRadius, hpRegenRate, critChance, damageBoost, maxHp, hp } = state.player;

    switch (p.id) {
      case 'speed': speed = speed * 1.15; break;
      case 'armor': armor = Math.min(armor + 0.15, 0.65); break;
      case 'magnet': magnetRadius += 50; break;
      case 'hpRegen': hpRegenRate += 2; break;
      case 'critChance': critChance = Math.min(critChance + 0.12, 0.75); break;
      case 'maxHp': maxHp += 25; hp = Math.min(hp + 25, maxHp); break;
      case 'damageBoost': damageBoost = damageBoost * 1.15; break;
    }

    return {
      ...base,
      player: {
        ...state.player,
        speed,
        armor,
        magnetRadius,
        hpRegenRate,
        critChance,
        damageBoost,
        maxHp,
        hp,
        passives: newPassives,
      },
    };
  }

  const weapon = choice as Weapon;
  const idx = state.weapons.findIndex(w => w.id === weapon.id);
  let newWeapons: Weapon[];
  if (idx >= 0) {
    newWeapons = state.weapons.map((w, i) => i === idx ? weapon : w);
  } else {
    newWeapons = [...state.weapons, weapon];
  }

  return { ...base, weapons: newWeapons };
}
