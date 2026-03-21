import { GameState, Vec2, Enemy, Projectile, DamageNumber, Particle, Weapon } from '../types/game';
import { createWeapon, ALL_WEAPON_TYPES } from './weaponDefs';

const WORLD_W = 1600;
const WORLD_H = 1600;

export { WORLD_W, WORLD_H };

export function initGame(): GameState {
  const startWeapon = createWeapon('chakram');
  return {
    player: {
      pos: { x: WORLD_W / 2, y: WORLD_H / 2 },
      vel: { x: 0, y: 0 },
      hp: 100,
      maxHp: 100,
      speed: 160,
      xp: 0,
      xpToNext: 50,
      level: 1,
      invincibleTimer: 0,
    },
    enemies: [],
    projectiles: [],
    damageNumbers: [],
    particles: [],
    weapons: [startWeapon],
    kills: 0,
    wave: 1,
    waveTimer: 45000,
    waveDuration: 45000,
    gameTime: 0,
    score: 0,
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

export function spawnEnemies(state: GameState, count: number): GameState {
  const px = state.player.pos.x;
  const py = state.player.pos.y;
  const newEnemies = [...state.enemies];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = 350 + Math.random() * 100;
    const x = Math.max(20, Math.min(WORLD_W - 20, px + Math.cos(angle) * spawnDist));
    const y = Math.max(20, Math.min(WORLD_H - 20, py + Math.sin(angle) * spawnDist));

    const wave = state.wave;
    const hp = 30 + wave * 12 + Math.random() * 20;
    const speed = 55 + wave * 4 + Math.random() * 20;
    const dmg = 8 + wave * 2;

    newEnemies.push({
      id: uid(),
      pos: { x, y },
      vel: { x: 0, y: 0 },
      hp,
      maxHp: hp,
      speed,
      damage: dmg,
      radius: 18,
      variant: Math.floor(Math.random() * 4),
      flashTimer: 0,
    });
  }

  return { ...state, enemies: newEnemies };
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

  const proj: Projectile = {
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

  return proj;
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
    const speed = 40 + Math.random() * 80;
    result.push({
      id: uid(),
      pos: { x: pos.x, y: pos.y },
      vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
      color,
      size: 2 + Math.random() * 4,
      life: 400 + Math.random() * 400,
      maxLife: 800,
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
  if (state.phase !== 'playing' || state.paused) return state;

  const s = { ...state };
  s.gameTime += dt;
  s.waveTimer = Math.max(0, s.waveTimer - dt);

  // --- Move Player ---
  const pSpeed = s.player.speed;
  const newPos: Vec2 = {
    x: Math.max(20, Math.min(WORLD_W - 20, s.player.pos.x + joystick.x * pSpeed * (dt / 1000))),
    y: Math.max(20, Math.min(WORLD_H - 20, s.player.pos.y + joystick.y * pSpeed * (dt / 1000))),
  };
  s.player = { ...s.player, pos: newPos, invincibleTimer: Math.max(0, s.player.invincibleTimer - dt) };

  // --- Move Enemies ---
  s.enemies = s.enemies.map(e => {
    const dir = normalize({ x: s.player.pos.x - e.pos.x, y: s.player.pos.y - e.pos.y });
    const avoidance: Vec2 = { x: 0, y: 0 };
    for (const other of s.enemies) {
      if (other.id === e.id) continue;
      const d = dist(e.pos, other.pos);
      if (d < 36 && d > 0) {
        avoidance.x += (e.pos.x - other.pos.x) / d * 2;
        avoidance.y += (e.pos.y - other.pos.y) / d * 2;
      }
    }
    const fx = dir.x + avoidance.x;
    const fy = dir.y + avoidance.y;
    const fl = Math.sqrt(fx * fx + fy * fy) || 1;
    return {
      ...e,
      pos: {
        x: Math.max(20, Math.min(WORLD_W - 20, e.pos.x + (fx / fl) * e.speed * (dt / 1000))),
        y: Math.max(20, Math.min(WORLD_H - 20, e.pos.y + (fy / fl) * e.speed * (dt / 1000))),
      },
      flashTimer: Math.max(0, e.flashTimer - dt),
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
  let newEnemies: Enemy[] = [...s.enemies];
  let kills = s.kills;
  let score = s.score;
  let xp = s.player.xp;
  const survivingProjectiles: Projectile[] = [];

  for (const proj of newProjectiles) {
    let p = { ...proj, hitEnemies: new Set(proj.hitEnemies) };
    p.life -= dt;
    if (p.life <= 0) continue;

    // Boomerang return logic
    if (p.weaponType === 'boomerang') {
      if (!p.returning && p.life < p.maxLife * 0.4) {
        p.returning = true;
      }
      if (p.returning) {
        p.returnTarget = { x: s.player.pos.x, y: s.player.pos.y };
        const dir = normalize({ x: p.returnTarget.x - p.pos.x, y: p.returnTarget.y - p.pos.y });
        const spd = 280;
        p.vel = { x: dir.x * spd, y: dir.y * spd };
        if (dist(p.pos, p.returnTarget) < 25) continue;
      }
    }

    p.pos = {
      x: p.pos.x + p.vel.x * (dt / 1000),
      y: p.pos.y + p.vel.y * (dt / 1000),
    };

    // Bounds check
    if (p.pos.x < 0 || p.pos.x > WORLD_W || p.pos.y < 0 || p.pos.y > WORLD_H) continue;

    // Hit enemies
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
        const dmg = Math.round(p.damage * (crit ? 2 : 1));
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

        if (newHp <= 0) {
          kills++;
          score += 10 * s.wave;
          xp += 8 + s.wave * 2;
          newParticles = spawnParticles(enemy.pos, '#cc4422', 6, newParticles);
        } else {
          newEnemiesAfterHit.push({ ...enemy, hp: newHp, flashTimer: 120 });
        }

        if (p.hitEnemies.size >= p.pierce) {
          projDead = true;
        }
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
  if (playerInvincible <= 0) {
    for (const e of newEnemies) {
      if (dist(s.player.pos, e.pos) < 28 + e.radius) {
        playerHp -= e.damage * (dt / 1000);
        playerInvincible = 600;
        newParticles = spawnParticles(s.player.pos, '#ff3333', 3, newParticles);
        break;
      }
    }
  }

  // --- XP Level Up ---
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
  }

  // --- Update Damage Numbers ---
  newDamageNums = newDamageNums
    .map(d => ({ ...d, age: d.age + dt }))
    .filter(d => d.age < d.maxAge);

  // --- Update Particles ---
  newParticles = newParticles
    .map(p => ({
      ...p,
      pos: { x: p.pos.x + p.vel.x * (dt / 1000), y: p.pos.y + p.vel.y * (dt / 1000) },
      vel: { x: p.vel.x * 0.92, y: p.vel.y * 0.92 },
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
    newPhase = 'upgrade';
    upgradeChoices = pickUpgradeChoices(s.weapons);
  } else if (s.waveTimer <= 0) {
    wave = s.wave + 1;
    waveTimer = 45000 + wave * 5000;
    newPhase = 'upgrade';
    upgradeChoices = pickUpgradeChoices(s.weapons);
  }

  return {
    ...s,
    player: {
      ...s.player,
      pos: newPos,
      hp: Math.min(maxHp, playerHp),
      maxHp,
      xp,
      xpToNext,
      level: playerLevel,
      invincibleTimer: playerInvincible,
    },
    enemies: newEnemies,
    projectiles: survivingProjectiles,
    damageNumbers: newDamageNums.slice(-40),
    particles: newParticles.slice(-80),
    kills,
    score,
    wave,
    waveTimer,
    phase: newPhase,
    upgradeChoices,
  };
}

function pickUpgradeChoices(currentWeapons: Weapon[]): Weapon[] {
  const ownedMap = new Map(currentWeapons.map(w => [w.id, w]));
  const choices: Weapon[] = [];
  const shuffled = [...ALL_WEAPON_TYPES].sort(() => Math.random() - 0.5);

  for (const wType of shuffled) {
    if (choices.length >= 3) break;
    const existing = ownedMap.get(wType);
    if (existing && existing.level < 5) {
      const upgraded: Weapon = {
        ...existing,
        level: existing.level + 1,
        damage: Math.round(existing.damage * 1.2),
        count: Math.min(existing.count + (existing.level % 2 === 0 ? 1 : 0), 6),
      };
      choices.push(upgraded);
    } else if (!ownedMap.has(wType)) {
      choices.push(createWeapon(wType));
    }
  }

  // Fill to 3 if needed
  if (choices.length < 3 && currentWeapons.length > 0) {
    for (const w of currentWeapons) {
      if (choices.length >= 3) break;
      if (!choices.find(c => c.id === w.id)) {
        choices.push({ ...w, level: w.level + 1, damage: Math.round(w.damage * 1.2) });
      }
    }
  }

  return choices.slice(0, 3);
}

export function applyUpgrade(state: GameState, weapon: Weapon): GameState {
  const idx = state.weapons.findIndex(w => w.id === weapon.id);
  let newWeapons: Weapon[];
  if (idx >= 0) {
    newWeapons = state.weapons.map((w, i) => i === idx ? weapon : w);
  } else {
    newWeapons = [...state.weapons, weapon];
  }

  const newWaveTimer = state.waveTimer <= 0
    ? state.waveDuration + state.wave * 5000
    : state.waveTimer;

  return {
    ...state,
    weapons: newWeapons,
    phase: 'playing',
    upgradeChoices: [],
    waveTimer: newWaveTimer,
  };
}
