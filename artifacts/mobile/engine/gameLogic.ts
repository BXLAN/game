import {
  GameState, Vec2, Enemy, Projectile, DamageNumber, Particle,
  Weapon, EnemyType, XpGem, GroundEffect, BossOrb, UpgradeOption, PassiveUpgrade, PassiveType,
} from '../types/game';
import { createWeapon, ALL_WEAPON_TYPES, createPassive, ALL_PASSIVE_TYPES } from './weaponDefs';
import { StatBuffs } from '../data/items';

const WORLD_W = 1600;
const WORLD_H = 900;

export { WORLD_W, WORLD_H };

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
  };
}

function uid(): string {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

function dist(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

function normalize(v: Vec2): Vec2 {
  const d = Math.sqrt(v.x * v.x + v.y * v.y) || 1;
  return { x: v.x / d, y: v.y / d };
}

function selectEnemyType(wave: number): EnemyType {
  const r = Math.random();
  if (wave >= 4 && r < 0.18) return 'demon';
  if (wave >= 2 && r < 0.40) return 'skeleton';
  return 'goblin';
}

function enemyStatsForType(type: EnemyType, wave: number) {
  switch (type) {
    case 'skeleton':
      return {
        hp: 20 + wave * 8,
        speed: 85 + wave * 6,
        damage: 6 + wave * 1.5,
        radius: 13,
      };
    case 'demon':
      return {
        hp: 65 + wave * 22,
        speed: 38 + wave * 2.5,
        damage: 14 + wave * 3,
        radius: 24,
      };
    default:
      return {
        hp: 30 + wave * 12,
        speed: 58 + wave * 4,
        damage: 8 + wave * 2,
        radius: 17,
      };
  }
}

export function spawnEnemies(state: GameState, count: number): GameState {
  const px = state.player.pos.x;
  const py = state.player.pos.y;
  const newEnemies = [...state.enemies];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = 360 + Math.random() * 100;
    const x = Math.max(20, Math.min(WORLD_W - 20, px + Math.cos(angle) * spawnDist));
    const y = Math.max(20, Math.min(WORLD_H - 20, py + Math.sin(angle) * spawnDist));

    const type = selectEnemyType(state.wave);
    const stats = enemyStatsForType(type, state.wave);
    const hp = stats.hp + Math.random() * stats.hp * 0.3;

    newEnemies.push({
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
    });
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
  };

  return { ...state, enemies: [...state.enemies, boss], bossOrbs: [] };
}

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

  let pierce = 1;
  if (weapon.id === 'chakram') pierce = 3;
  else if (weapon.id === 'boomerang') pierce = 5;
  else if (weapon.id === 'lightning') pierce = 999;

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
  let bestDist = Infinity;
  for (const e of enemies) {
    const d = dist(pos, e.pos);
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return best;
}

function spawnParticles(pos: Vec2, color: string, count: number, particles: Particle[]): Particle[] {
  const result = [...particles];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 100;
    result.push({
      id: uid(),
      pos: { x: pos.x, y: pos.y },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      color,
      size: 2 + Math.random() * 5,
      life: 400 + Math.random() * 500,
      maxLife: 900,
    });
  }
  return result;
}

function dropXpGems(pos: Vec2, count: number, valueEach: number, gems: XpGem[]): XpGem[] {
  const result = [...gems];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 60 + Math.random() * 80;
    result.push({
      id: uid(),
      pos: { x: pos.x + (Math.random() - 0.5) * 20, y: pos.y + (Math.random() - 0.5) * 20 },
      vel: { x: Math.cos(angle) * spd, y: Math.sin(angle) * spd },
      value: valueEach,
      age: 0,
    });
  }
  return result;
}

type CooldownsRef = { current: Record<string, number> };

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

  // Update facing angle based on joystick direction
  const jLen = Math.sqrt(joystick.x * joystick.x + joystick.y * joystick.y);
  let facing = s.player.facing;
  if (jLen > 0.1) {
    const targetFacing = Math.atan2(joystick.y, joystick.x);
    // Smooth interpolation toward target angle
    let diff = targetFacing - facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    facing += diff * Math.min(1, dt * 0.012);
  }

  // HP regen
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

  // --- Move Enemies & Boss AI ---
  const CHARGE_TELEGRAPH_MS = 700;
  const CHARGE_DURATION_MS = 500;
  const SLAM_TELEGRAPH_MS = 900;
  const SLAM_FIRE_MS = 200;
  const BOSS_ATTACK_BASE_INTERVAL = 4500;

  let bossAoeProjectiles: { pos: Vec2; vel: Vec2; damage: number }[] = [];
  s.enemies = s.enemies.map(e => {
    if (e.isBoss) {
      // --- Boss special attack AI ---
      const wave = s.wave;
      const attackInterval = Math.max(2000, BOSS_ATTACK_BASE_INTERVAL - wave * 300);
      let bossAttackCooldown = (e.bossAttackCooldown ?? attackInterval) - dt;
      let chargeState = e.chargeState ?? 'idle';
      let chargeTimer = (e.chargeTimer ?? 0) - dt;
      let chargeVel = e.chargeVel;
      let slamState = e.slamState ?? 'idle';
      let slamTimer = (e.slamTimer ?? 0) - dt;
      let telegraphColor = e.telegraphColor;
      let pos = { ...e.pos };
      let vel = { ...e.vel };

      // Tick charge attack state machine
      if (chargeState === 'telegraph') {
        telegraphColor = '#ff8800';
        if (chargeTimer <= 0) {
          // Lock target and launch charge
          const dir = normalize({ x: s.player.pos.x - pos.x, y: s.player.pos.y - pos.y });
          chargeVel = { x: dir.x * 700, y: dir.y * 700 };
          chargeState = 'charging';
          chargeTimer = CHARGE_DURATION_MS;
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
          slamTimer = SLAM_FIRE_MS;
          // Fire radial projectile burst — collected outside the map, applied after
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

      // When cooldown expires, pick next attack
      if (bossAttackCooldown <= 0 && chargeState === 'idle' && slamState === 'idle') {
        bossAttackCooldown = attackInterval;
        if (Math.random() < 0.5) {
          chargeState = 'telegraph';
          chargeTimer = CHARGE_TELEGRAPH_MS;
        } else {
          slamState = 'telegraph';
          slamTimer = SLAM_TELEGRAPH_MS;
        }
      }

      // Normal boss movement (slower when telegraphing)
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
      };
    }

    // --- Regular enemy movement ---
    const dir = normalize({ x: s.player.pos.x - e.pos.x, y: s.player.pos.y - e.pos.y });
    const isCharging = e.isBoss && (e.chargeTimer ?? 0) > 0;

    let fx = dir.x;
    let fy = dir.y;
    if (!isCharging) {
      const avoidance: Vec2 = { x: 0, y: 0 };
      for (const other of s.enemies) {
        if (other.id === e.id) continue;
        const d = dist(e.pos, other.pos);
        const minDist = e.radius + other.radius;
        if (d < minDist + 4 && d > 0) {
          avoidance.x += (e.pos.x - other.pos.x) / d * 2.5;
          avoidance.y += (e.pos.y - other.pos.y) / d * 2.5;
        }
      }
      fx = dir.x + avoidance.x;
      fy = dir.y + avoidance.y;
    }
    const fl = Math.sqrt(fx * fx + fy * fy) || 1;
    const effectiveSpeed = isCharging ? 300 : e.speed;
    return {
      ...e,
      pos: {
        x: Math.max(20, Math.min(WORLD_W - 20, e.pos.x + (fx / fl) * effectiveSpeed * (dt / 1000))),
        y: Math.max(20, Math.min(WORLD_H - 20, e.pos.y + (fy / fl) * effectiveSpeed * (dt / 1000))),
      },
      flashTimer: e.isBoss ? e.flashTimer : Math.max(0, e.flashTimer - dt),
    };
  });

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

      if (weapon.id === 'withdraw') {
        for (let i = 0; i < weapon.count; i++) {
          const angle = (i / weapon.count) * Math.PI * 2;
          newProjectiles.push(createProjectile(weapon, s.player.pos, {
            x: s.player.pos.x + Math.cos(angle) * 100,
            y: s.player.pos.y + Math.sin(angle) * 100,
          }));
        }
      } else {
        for (let i = 0; i < weapon.count; i++) {
          const spread = weapon.count > 1 ? (i - (weapon.count - 1) / 2) * 0.25 : 0;
          newProjectiles.push(createProjectile(weapon, s.player.pos, target.pos, spread));
        }
      }
    }
  }

  // --- Move Projectiles + Collision ---
  let newDamageNums: DamageNumber[] = [...s.damageNumbers];
  let newParticles: Particle[] = [...s.particles];
  let newGroundEffects: GroundEffect[] = [...s.groundEffects];
  let newXpGems: XpGem[] = [...s.xpGems];
  let newEnemies: Enemy[] = [...s.enemies];
  let kills = s.kills;
  let score = s.score;
  const survivingProjectiles: Projectile[] = [];

  for (const proj of newProjectiles) {
    let p = { ...proj, hitEnemies: new Set(proj.hitEnemies) };
    p.life -= dt;
    if (p.life <= 0) continue;

    // Boomerang return logic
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
      const d = dist(p.pos, enemy.pos);
      const hitRadius = p.size + enemy.radius;
      if (d < hitRadius) {
        p.hitEnemies.add(enemy.id);
        const crit = Math.random() < 0.15;
        const rawDmg = Math.round(p.damage * (crit ? 2 : 1));
        const dmg = rawDmg;
        const newHp = enemy.hp - dmg;

        newDamageNums.push({
          id: uid(),
          pos: { x: enemy.pos.x + (Math.random() - 0.5) * 30, y: enemy.pos.y - 20 },
          value: dmg,
          isCrit: crit,
          age: 0,
          maxAge: 900,
          color: crit ? '#ff6b35' : '#fff',
        });

        // Fireball scorch on hit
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
          kills++;
          score += (10 + (enemy.isBoss ? 200 : 0)) * s.wave;

          const gemCount = enemy.isBoss ? 12 : (2 + Math.floor(Math.random() * 2));
          const gemValue = enemy.isBoss ? 15 : (8 + s.wave * 2);
          newXpGems = dropXpGems(enemy.pos, gemCount, gemValue, newXpGems);

          const deathColor = enemy.type === 'skeleton' ? '#ddddcc'
            : enemy.type === 'demon' ? '#cc2222'
            : enemy.type === 'boss' ? '#ff4444'
            : '#cc7744';
          newParticles = spawnParticles(enemy.pos, deathColor, enemy.isBoss ? 16 : 7, newParticles);
        } else {
          newEnemiesAfterHit.push({ ...enemy, hp: newHp, flashTimer: 120 });
        }

        if (p.hitEnemies.size >= p.pierce) projDead = true;
      } else {
        newEnemiesAfterHit.push(enemy);
      }
    }

    newEnemies = newEnemiesAfterHit;
    if (!projDead) survivingProjectiles.push(p);
  }

  // --- Player-Enemy Collisions ---
  let playerHp = s.player.hp;
  let playerInvincible = s.player.invincibleTimer;
  let damageShake = s.damageShake;

  if (playerInvincible <= 0) {
    for (const e of newEnemies) {
      if (dist(s.player.pos, e.pos) < 28 + e.radius) {
        const isCharging = e.isBoss && e.chargeState === 'charging';
        const rawDmg = isCharging
          ? e.damage * 2.5
          : e.damage * (dt / 1000);
        const reduced = rawDmg * (1 - s.player.armor);
        playerHp -= reduced;
        playerInvincible = isCharging ? 800 : 600;
        damageShake = isCharging ? 14 : 9;
        newParticles = spawnParticles(s.player.pos, '#ff3333', isCharging ? 8 : 4, newParticles);
        break;
      }
    }
  }

  // --- Boss AoE Orbs: spawn new ones from this frame, move existing, check collision ---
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
      if (dist(s.player.pos, orb.pos) < 20) {
        const reduced = orb.damage * (1 - s.player.armor);
        playerHp -= reduced;
        playerInvincible = 400;
        damageShake = 7;
        newParticles = spawnParticles(s.player.pos, "#cc44ff", 5, newParticles);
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
      // Age and friction
      const newAge = gem.age + dt;
      const friction = gem.age < 300 ? 1 : 0.88;
      let vel = { x: gem.vel.x * friction, y: gem.vel.y * friction };

      // Magnet pull when in range
      const d = dist(gem.pos, s.player.pos);
      if (d < magnetR) {
        const dir = normalize({ x: s.player.pos.x - gem.pos.x, y: s.player.pos.y - gem.pos.y });
        const pull = Math.max(60, (1 - d / magnetR) * 300);
        vel = {
          x: dir.x * pull,
          y: dir.y * pull,
        };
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
      // Collect if close enough
      if (dist(gem.pos, s.player.pos) < 20) {
        xpGained += gem.value * (s.player.xpMultiplier ?? 1);
        return false;
      }
      return gem.age < 15000; // expire after 15s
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
    // Level-up particles
    newParticles = spawnParticles(s.player.pos, '#44aaff', 10, newParticles);
  }

  // --- Update Ground Effects ---
  newGroundEffects = newGroundEffects
    .map(ef => ({ ...ef, life: ef.life - dt }))
    .filter(ef => ef.life > 0)
    .slice(-20);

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

  // Check game over
  if (playerHp <= 0) {
    return { ...s, player: { ...s.player, hp: 0 }, phase: 'gameover' };
  }

  // Check wave completion / upgrade
  let newPhase = s.phase as GameState['phase'];
  let upgradeChoices = s.upgradeChoices;
  let wave = s.wave;
  let waveTimer = s.waveTimer;

  if (shouldUpgrade) {
    const choices = pickUpgradeChoices(s.weapons, s.player.passives);
    if (choices.length > 0) {
      newPhase = 'upgrade';
      upgradeChoices = choices;
    }
    // If no choices (extremely late game), stay in playing phase
  } else if (s.phase === 'playing' && s.waveTimer <= 0) {
    // Wave timer expired — transition to boss phase
    newPhase = 'boss';
  } else if (s.phase === 'boss') {
    // In boss phase: check if the boss was just killed (no boss enemies remain)
    const bossAlive = newEnemies.some(e => e.isBoss);
    if (!bossAlive) {
      // Boss defeated — advance wave and go to upgrade; clear boss orbs
      newBossOrbs = [];
      wave = s.wave + 1;
      waveTimer = 45000 + wave * 5000;
      const choices = pickUpgradeChoices(s.weapons, s.player.passives);
      if (choices.length > 0) {
        newPhase = 'upgrade';
        upgradeChoices = choices;
      } else {
        newPhase = 'playing';
      }
    }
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
    bossOrbs: newBossOrbs.slice(-80),
    xpGems: newXpGems.slice(-60),
    groundEffects: newGroundEffects,
    damageNumbers: newDamageNums.slice(-40),
    particles: newParticles.slice(-100),
    kills,
    score,
    wave,
    waveTimer,
    damageShake,
    phase: newPhase,
    upgradeChoices,
  };
}

function pickUpgradeChoices(
  currentWeapons: Weapon[],
  currentPassives: PassiveType[]
): UpgradeOption[] {
  const allOptions: UpgradeOption[] = [];
  const ownedMap = new Map(currentWeapons.map(w => [w.id, w]));

  // Weapon options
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

  // Passive options (count stacks per passive)
  const passiveCounts = new Map<PassiveType, number>();
  for (const p of currentPassives) {
    passiveCounts.set(p, (passiveCounts.get(p) || 0) + 1);
  }
  for (const pType of [...ALL_PASSIVE_TYPES].sort(() => Math.random() - 0.5)) {
    const count = passiveCounts.get(pType) || 0;
    if (count < 10) { // 10 stacks max — prevents running out of choices late-game
      allOptions.push(createPassive(pType, count + 1));
    }
  }

  // Shuffle and pick 3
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
    // Apply passive
    const p = choice as PassiveUpgrade;
    const newPassives = [...state.player.passives, p.id];
    let { speed, armor, magnetRadius, hpRegenRate } = state.player;

    switch (p.id) {
      case 'speed': speed = speed * 1.15; break;
      case 'armor': armor = Math.min(armor + 0.15, 0.65); break;
      case 'magnet': magnetRadius += 50; break;
      case 'hpRegen': hpRegenRate += 2; break;
    }

    return {
      ...base,
      player: {
        ...state.player,
        speed,
        armor,
        magnetRadius,
        hpRegenRate,
        passives: newPassives,
      },
    };
  }

  // Apply weapon upgrade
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
