import React, { useMemo } from 'react';
import { View, StyleSheet, PixelRatio } from 'react-native';
import Svg, {
  Circle, Rect, G, Ellipse, Line, Defs, RadialGradient, Stop,
  LinearGradient, Text as SvgText, Path,
} from 'react-native-svg';
import { GameState, Vec2 } from '../types/game';
import { WORLD_W, WORLD_H } from '../engine/gameLogic';

interface Props {
  state: GameState;
  screenW: number;
  screenH: number;
}

const TILE_SIZE = 80;

function seededRand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function worldToScreen(worldPos: Vec2, cameraPos: Vec2, screenW: number, screenH: number): Vec2 {
  return {
    x: worldPos.x - cameraPos.x + screenW / 2,
    y: worldPos.y - cameraPos.y + screenH / 2,
  };
}

// --- Sprites ---

function PlayerSprite({ x, y, invincible }: { x: number; y: number; invincible: boolean }) {
  const op = invincible ? 0.45 : 1;
  return (
    <G x={x} y={y} opacity={op}>
      {/* Shadow */}
      <Ellipse cx={0} cy={20} rx={14} ry={5} fill="rgba(0,0,0,0.4)" />
      {/* Cloak */}
      <Rect x={-13} y={0} width={26} height={24} fill="#1a3566" rx={3} />
      {/* Armor body */}
      <Rect x={-10} y={-6} width={20} height={18} fill="#2255aa" rx={2} />
      {/* Shoulder pads */}
      <Rect x={-14} y={-4} width={7} height={7} fill="#3370cc" rx={2} />
      <Rect x={7} y={-4} width={7} height={7} fill="#3370cc" rx={2} />
      {/* Head */}
      <Rect x={-9} y={-22} width={18} height={16} fill="#d4aa70" rx={3} />
      {/* Helmet */}
      <Rect x={-10} y={-28} width={20} height={9} fill="#2255aa" rx={3} />
      <Rect x={-6} y={-30} width={12} height={5} fill="#4488dd" rx={2} />
      {/* Visor glow */}
      <Rect x={-7} y={-20} width={14} height={5} fill="#66ccff" rx={1} />
      <Rect x={-5} y={-19} width={10} height={3} fill="#aaeeff" rx={1} opacity={0.7} />
      {/* Belt */}
      <Rect x={-10} y={10} width={20} height={3} fill="#334466" />
      {/* Sword */}
      <Rect x={12} y={-24} width={5} height={30} fill="#cccccc" rx={1} />
      <Rect x={7} y={-12} width={15} height={4} fill="#aaaaaa" rx={1} />
      <Rect x={13} y={-28} width={4} height={7} fill="#ddaa33" rx={1} />
      {/* Sword glow */}
      <Rect x={12} y={-24} width={5} height={30} fill="#aaddff" rx={1} opacity={0.3} />
    </G>
  );
}

const ENEMY_BODY = ['#8B4513', '#6B3410', '#9B5523', '#7A3D18'];
const ENEMY_LIGHT = ['#BC6D40', '#9B5230', '#CC8055', '#AA5C30'];
const ENEMY_ROBE = ['#5A1A1A', '#3A0A0A', '#6A2020', '#4A1010'];

function EnemySprite({
  x, y, hp, maxHp, variant, flash, radius,
}: {
  x: number; y: number; hp: number; maxHp: number;
  variant: number; flash: boolean; radius: number;
}) {
  const s = radius;
  const bodyCol = flash ? '#ffffff' : ENEMY_BODY[variant % 4];
  const lightCol = flash ? '#ffdddd' : ENEMY_LIGHT[variant % 4];
  const robeCol = flash ? '#ffaaaa' : ENEMY_ROBE[variant % 4];
  const hpR = hp / maxHp;

  return (
    <G x={x} y={y}>
      {/* Shadow */}
      <Ellipse cx={0} cy={s * 0.75} rx={s * 0.65} ry={s * 0.22} fill="rgba(0,0,0,0.35)" />
      {/* Robe / cloak */}
      <Rect x={-s * 0.6} y={-s * 0.2} width={s * 1.2} height={s * 0.95} fill={robeCol} rx={3} />
      {/* Body */}
      <Rect x={-s * 0.5} y={-s * 0.45} width={s} height={s * 0.85} fill={bodyCol} rx={2} />
      {/* Head */}
      <Rect x={-s * 0.45} y={-s * 0.95} width={s * 0.9} height={s * 0.58} fill={bodyCol} rx={3} />
      {/* Hat */}
      <Rect x={-s * 0.4} y={-s * 1.05} width={s * 0.8} height={s * 0.18} fill={robeCol} rx={1} />
      <Rect x={-s * 0.22} y={-s * 1.35} width={s * 0.44} height={s * 0.34} fill={robeCol} rx={2} />
      {/* Eyes */}
      <Rect x={-s * 0.32} y={-s * 0.82} width={s * 0.2} height={s * 0.2} fill="#ff2222" rx={1} />
      <Rect x={s * 0.12} y={-s * 0.82} width={s * 0.2} height={s * 0.2} fill="#ff2222" rx={1} />
      {/* Eye glow */}
      <Rect x={-s * 0.28} y={-s * 0.79} width={s * 0.12} height={s * 0.12} fill="#ff8888" rx={1} />
      <Rect x={s * 0.16} y={-s * 0.79} width={s * 0.12} height={s * 0.12} fill="#ff8888" rx={1} />
      {/* Staff */}
      <Rect x={s * 0.55} y={-s * 0.6} width={s * 0.12} height={s * 1.1} fill={lightCol} rx={1} />
      <Circle cx={s * 0.61} cy={-s * 0.7} r={s * 0.16} fill="#dd3333" />
      <Circle cx={s * 0.61} cy={-s * 0.7} r={s * 0.1} fill="#ff8888" />
      {/* HP bar */}
      {hpR < 0.99 && (
        <G y={-s * 1.12}>
          <Rect x={-s * 0.55} y={0} width={s * 1.1} height={5} fill="#1a0a0a" rx={2} />
          <Rect x={-s * 0.55} y={0} width={s * 1.1 * hpR} height={5}
            fill={hpR > 0.5 ? '#44cc44' : hpR > 0.25 ? '#ffaa00' : '#ee2222'} rx={2} />
        </G>
      )}
    </G>
  );
}

function ChakramSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const rot = (age * 0.008) % (Math.PI * 2);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={16} fill="none" stroke="#00d4ff" strokeWidth={3} />
      <Circle cx={0} cy={0} r={10} fill="none" stroke="#66eeff" strokeWidth={1.5} opacity={0.6} />
      <Circle cx={0} cy={0} r={4} fill="#aaeeff" />
      <Line x1={cos * -14} y1={sin * -14} x2={cos * 14} y2={sin * 14} stroke="#00d4ff" strokeWidth={2} />
      <Line x1={sin * -14} y1={cos * -14} x2={sin * 14} y2={cos * 14} stroke="#00d4ff" strokeWidth={2} />
    </G>
  );
}

function BoomerangSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const rot = (age * 0.005) % (Math.PI * 2);
  return (
    <G x={x} y={y}>
      <Path
        d={`M -16 0 Q 0 -12 16 0 Q 10 10 0 4 Q -10 10 -16 0 Z`}
        fill="#9b59b6"
        opacity={0.85}
      />
      <Circle cx={0} cy={0} r={4} fill="#cc88ff" />
    </G>
  );
}

function WithdrawSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const pulse = 0.7 + 0.3 * Math.sin(age * 0.01);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={18 * pulse} fill="#e91e63" opacity={0.15} />
      <Circle cx={0} cy={0} r={11 * pulse} fill="#e91e63" opacity={0.4} />
      <Circle cx={0} cy={0} r={6} fill="#ff69b4" />
      <Circle cx={0} cy={0} r={3} fill="#ffffff" opacity={0.9} />
    </G>
  );
}

function FireballSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const flicker = 0.85 + 0.15 * Math.sin(age * 0.02);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={18 * flicker} fill="#ff4400" opacity={0.2} />
      <Circle cx={0} cy={0} r={13} fill="#ff6600" />
      <Circle cx={-4} cy={-4} r={6} fill="#ffdd00" />
      <Circle cx={2} cy={2} r={3} fill="#ffffff" opacity={0.7} />
    </G>
  );
}

function LightningSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const flicker = Math.sin(age * 0.05) > 0 ? 1 : 0.5;
  return (
    <G x={x} y={y} opacity={flicker}>
      <Circle cx={0} cy={0} r={14} fill="#ffd700" opacity={0.25} />
      <Circle cx={0} cy={0} r={8} fill="#ffffaa" />
      <Circle cx={0} cy={0} r={4} fill="#ffffff" />
    </G>
  );
}

// --- Decorations ---
function Cactus({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G x={x} y={y}>
      <Rect x={-5 * s} y={-32 * s} width={10 * s} height={32 * s} fill="#4a7a32" rx={2} />
      <Rect x={-14 * s} y={-24 * s} width={9 * s} height={7 * s} fill="#4a7a32" rx={2} />
      <Rect x={-14 * s} y={-24 * s} width={3 * s} height={12 * s} fill="#4a7a32" rx={1} />
      <Rect x={5 * s} y={-20 * s} width={9 * s} height={7 * s} fill="#4a7a32" rx={2} />
      <Rect x={12 * s} y={-20 * s} width={3 * s} height={12 * s} fill="#4a7a32" rx={1} />
      {/* highlight */}
      <Rect x={-3 * s} y={-30 * s} width={3 * s} height={28 * s} fill="#6aaa48" rx={1} opacity={0.5} />
    </G>
  );
}

function DeadTree({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G x={x} y={y}>
      <Rect x={-5 * s} y={-44 * s} width={10 * s} height={44 * s} fill="#4a2e12" rx={2} />
      <Rect x={-20 * s} y={-32 * s} width={15 * s} height={5 * s} fill="#4a2e12" rx={2} />
      <Rect x={-22 * s} y={-32 * s} width={5 * s} height={14 * s} fill="#4a2e12" rx={2} />
      <Rect x={5 * s} y={-28 * s} width={16 * s} height={5 * s} fill="#4a2e12" rx={2} />
      <Rect x={18 * s} y={-28 * s} width={4 * s} height={10 * s} fill="#4a2e12" rx={2} />
      <Rect x={-9 * s} y={-44 * s} width={5 * s} height={5 * s} fill="#4a2e12" rx={2} />
      <Rect x={4 * s} y={-42 * s} width={6 * s} height={5 * s} fill="#4a2e12" rx={2} />
    </G>
  );
}

function Rock({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G x={x} y={y}>
      <Ellipse cx={0} cy={0} rx={16 * s} ry={10 * s} fill="#7a6555" />
      <Ellipse cx={-3 * s} cy={-3 * s} rx={10 * s} ry={7 * s} fill="#9a8070" />
      <Rect x={-6 * s} y={-5 * s} width={4 * s} height={2 * s} fill="#bba898" rx={1} opacity={0.7} />
    </G>
  );
}

function Flower({ x, y, s, col }: { x: number; y: number; s: number; col: string }) {
  return (
    <G x={x} y={y}>
      <Rect x={-2 * s} y={-14 * s} width={4 * s} height={14 * s} fill="#4a7a30" rx={1} />
      <Circle cx={0} cy={-17 * s} r={6 * s} fill={col} />
      <Circle cx={0} cy={-17 * s} r={3 * s} fill="#ffeeaa" />
    </G>
  );
}

export default function GameCanvas({ state, screenW, screenH }: Props) {
  const camera = state.player.pos;
  const age = state.gameTime;

  // Background tiles (sand variation without harsh lines)
  const tiles = useMemo(() => {
    const t: Array<{ x: number; y: number; shade: number }> = [];
    const startTX = Math.floor((camera.x - screenW / 2) / TILE_SIZE) - 1;
    const startTY = Math.floor((camera.y - screenH / 2) / TILE_SIZE) - 1;
    const countX = Math.ceil(screenW / TILE_SIZE) + 3;
    const countY = Math.ceil(screenH / TILE_SIZE) + 3;

    for (let tx = startTX; tx < startTX + countX; tx++) {
      for (let ty = startTY; ty < startTY + countY; ty++) {
        t.push({ x: tx, y: ty, shade: seededRand(tx * 997 + ty * 571) });
      }
    }
    return t;
  }, [Math.floor(camera.x / TILE_SIZE), Math.floor(camera.y / TILE_SIZE)]);

  // Decorations
  const decorations = useMemo(() => {
    const d: Array<{ wx: number; wy: number; type: number; scale: number }> = [];
    const gridSize = 130;
    const startGX = Math.floor((camera.x - screenW * 0.75) / gridSize) - 1;
    const startGY = Math.floor((camera.y - screenH * 0.75) / gridSize) - 1;
    const countX = Math.ceil(screenW * 1.5 / gridSize) + 2;
    const countY = Math.ceil(screenH * 1.5 / gridSize) + 2;

    for (let gx = startGX; gx < startGX + countX; gx++) {
      for (let gy = startGY; gy < startGY + countY; gy++) {
        const seed = gx * 7919 + gy * 6271;
        const r = seededRand(seed);
        if (r < 0.28) {
          d.push({
            wx: gx * gridSize + seededRand(seed + 1) * gridSize,
            wy: gy * gridSize + seededRand(seed + 2) * gridSize,
            type: Math.floor(seededRand(seed + 3) * 4),
            scale: 0.55 + seededRand(seed + 4) * 0.75,
          });
        }
      }
    }
    return d;
  }, [Math.floor(camera.x / 65), Math.floor(camera.y / 65)]);

  return (
    <View style={[styles.container, { width: screenW, height: screenH }]}>
      <Svg
        width={screenW}
        height={screenH}
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <Defs>
          <RadialGradient id="glow_blue" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#66ccff" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#0088cc" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glow_pink" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#ff88cc" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#cc0066" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glow_fire" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#ffcc44" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#ff4400" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* BACKGROUND TILES */}
        {tiles.map(tile => {
          const sx = tile.x * TILE_SIZE - camera.x + screenW / 2;
          const sy = tile.y * TILE_SIZE - camera.y + screenH / 2;
          const v = Math.floor(tile.shade * 20);
          const r = 195 + v;
          const g = 160 + Math.floor(v * 0.8);
          const b = 100 + Math.floor(v * 0.5);
          return (
            <Rect
              key={`t${tile.x}_${tile.y}`}
              x={sx} y={sy}
              width={TILE_SIZE + 1}
              height={TILE_SIZE + 1}
              fill={`rgb(${r},${g},${b})`}
            />
          );
        })}

        {/* DECORATIONS */}
        {decorations.map((dec, i) => {
          const sc = worldToScreen({ x: dec.wx, y: dec.wy }, camera, screenW, screenH);
          const s = dec.scale;
          if (dec.type === 0) return <Cactus key={`d${i}`} x={sc.x} y={sc.y} s={s} />;
          if (dec.type === 1) return <DeadTree key={`d${i}`} x={sc.x} y={sc.y} s={s} />;
          if (dec.type === 2) return <Rock key={`d${i}`} x={sc.x} y={sc.y} s={s} />;
          const flColors = ['#cc66aa', '#ee8844', '#aa44cc', '#dd6622'];
          return <Flower key={`d${i}`} x={sc.x} y={sc.y} s={s} col={flColors[i % 4]} />;
        })}

        {/* PARTICLES */}
        {state.particles.map(p => {
          const sc = worldToScreen(p.pos, camera, screenW, screenH);
          const alpha = Math.max(0, p.life / p.maxLife);
          return (
            <Circle key={p.id} cx={sc.x} cy={sc.y}
              r={p.size * alpha} fill={p.color} opacity={alpha} />
          );
        })}

        {/* PROJECTILES */}
        {state.projectiles.map(proj => {
          const sc = worldToScreen(proj.pos, camera, screenW, screenH);
          const projAge = proj.maxLife - proj.life;
          if (proj.weaponType === 'chakram')
            return <ChakramSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'boomerang')
            return <BoomerangSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'withdraw')
            return <WithdrawSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'fireball')
            return <FireballSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          return <LightningSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
        })}

        {/* ENEMIES */}
        {state.enemies.map(enemy => {
          const sc = worldToScreen(enemy.pos, camera, screenW, screenH);
          return (
            <EnemySprite
              key={enemy.id}
              x={sc.x} y={sc.y}
              hp={enemy.hp} maxHp={enemy.maxHp}
              variant={enemy.variant}
              flash={enemy.flashTimer > 0}
              radius={enemy.radius}
            />
          );
        })}

        {/* PLAYER */}
        <PlayerSprite
          x={screenW / 2}
          y={screenH / 2}
          invincible={state.player.invincibleTimer > 0}
        />

        {/* DAMAGE NUMBERS */}
        {state.damageNumbers.map(dn => {
          const sc = worldToScreen(dn.pos, camera, screenW, screenH);
          const progress = dn.age / dn.maxAge;
          const sy = sc.y - progress * 50;
          const alpha = 1 - Math.max(0, (progress - 0.5) * 2);
          const fontSize = dn.isCrit ? 20 : 15;
          const strokeWidth = dn.isCrit ? 3 : 2;

          return (
            <G key={dn.id} opacity={alpha}>
              {/* Shadow / stroke for readability */}
              <SvgText
                x={sc.x + 1} y={sy + 1}
                fontSize={fontSize}
                fontWeight="bold"
                textAnchor="middle"
                fill="#000000"
                opacity={0.6}
              >
                {dn.isCrit ? `${dn.value}!` : `${dn.value}`}
              </SvgText>
              {/* Main text */}
              <SvgText
                x={sc.x} y={sy}
                fontSize={fontSize}
                fontWeight="bold"
                textAnchor="middle"
                fill={dn.isCrit ? '#ff6b35' : '#ffffff'}
              >
                {dn.isCrit ? `${dn.value}!` : `${dn.value}`}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#c8a464',
  },
});
