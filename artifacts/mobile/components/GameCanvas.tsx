import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Circle, Rect, Polygon, Line, Ellipse, G } from 'react-native-svg';
import { GameState, Vec2 } from '../types/game';
import { WORLD_W, WORLD_H } from '../engine/gameLogic';
import colors from '../constants/colors';

interface Props {
  state: GameState;
  screenW: number;
  screenH: number;
}

const TILE_SIZE = 64;
const VISIBLE_RADIUS = 300;

// Deterministic pseudo-random based on seed
function seededRand(seed: number) {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

function worldToScreen(worldPos: Vec2, cameraPos: Vec2, screenW: number, screenH: number): Vec2 {
  return {
    x: worldPos.x - cameraPos.x + screenW / 2,
    y: worldPos.y - cameraPos.y + screenH / 2,
  };
}

const ENEMY_COLORS = ['#9b5a3a', '#7a3f2a', '#c47a50', '#6a3020'];
const ENEMY_ACCENT = ['#cc7755', '#aa5540', '#ddaa80', '#883322'];

function EnemySprite({ x, y, hp, maxHp, variant, flash, radius }: {
  x: number; y: number; hp: number; maxHp: number; variant: number; flash: boolean; radius: number;
}) {
  const s = radius * 1.1;
  const bodyColor = flash ? '#ffffff' : ENEMY_COLORS[variant % 4];
  const accentColor = flash ? '#ffaaaa' : ENEMY_ACCENT[variant % 4];
  const hpRatio = hp / maxHp;

  return (
    <G x={x} y={y}>
      {/* Shadow */}
      <Ellipse cx={0} cy={s * 0.7} rx={s * 0.6} ry={s * 0.2} fill="rgba(0,0,0,0.3)" />
      {/* Body */}
      <Rect x={-s * 0.55} y={-s * 0.4} width={s * 1.1} height={s * 1.0}
        fill={bodyColor} rx={2} />
      {/* Head */}
      <Rect x={-s * 0.45} y={-s * 0.9} width={s * 0.9} height={s * 0.6}
        fill={bodyColor} rx={2} />
      {/* Eyes */}
      <Rect x={-s * 0.3} y={-s * 0.75} width={s * 0.18} height={s * 0.18} fill="#fff" />
      <Rect x={s * 0.1} y={-s * 0.75} width={s * 0.18} height={s * 0.18} fill="#fff" />
      <Rect x={-s * 0.25} y={-s * 0.7} width={s * 0.1} height={s * 0.1} fill="#222" />
      <Rect x={s * 0.14} y={-s * 0.7} width={s * 0.1} height={s * 0.1} fill="#222" />
      {/* Weapon / pitchfork */}
      <Rect x={s * 0.55} y={-s * 0.5} width={s * 0.12} height={s * 1.0} fill={accentColor} />
      <Rect x={s * 0.45} y={-s * 0.55} width={s * 0.1} height={s * 0.3} fill={accentColor} />
      <Rect x={s * 0.67} y={-s * 0.55} width={s * 0.1} height={s * 0.3} fill={accentColor} />
      {/* HP bar */}
      {hpRatio < 1 && (
        <G y={-s * 1.05}>
          <Rect x={-s * 0.55} y={0} width={s * 1.1} height={4} fill="#333" rx={1} />
          <Rect x={-s * 0.55} y={0} width={s * 1.1 * hpRatio} height={4}
            fill={hpRatio > 0.5 ? '#4caf50' : hpRatio > 0.25 ? '#ff9800' : '#e63946'} rx={1} />
        </G>
      )}
    </G>
  );
}

function PlayerSprite({ x, y, invincible }: { x: number; y: number; invincible: boolean }) {
  const alpha = invincible ? 0.5 : 1;
  return (
    <G x={x} y={y} opacity={alpha}>
      {/* Shadow */}
      <Ellipse cx={0} cy={18} rx={13} ry={5} fill="rgba(0,0,0,0.35)" />
      {/* Cape / cloak */}
      <Rect x={-12} y={-2} width={24} height={22} fill="#1a3a6a" rx={2} />
      {/* Body armor */}
      <Rect x={-9} y={-8} width={18} height={20} fill="#2a5a9a" rx={2} />
      {/* Head */}
      <Rect x={-8} y={-22} width={16} height={14} fill="#c8a464" rx={2} />
      {/* Helmet */}
      <Rect x={-9} y={-26} width={18} height={8} fill="#3a70ba" rx={2} />
      <Rect x={-7} y={-26} width={14} height={4} fill="#5a90da" rx={1} />
      {/* Face visor */}
      <Rect x={-6} y={-20} width={12} height={4} fill="#4db8ff" rx={1} />
      {/* Sword */}
      <Rect x={11} y={-18} width={4} height={24} fill="#aaa" rx={1} />
      <Rect x={7} y={-8} width={12} height={4} fill="#888" rx={1} />
      <Rect x={11} y={-22} width={4} height={6} fill="#ffd700" rx={1} />
    </G>
  );
}

function ProjectileSprite({ x, y, color, size, weaponType, age }: {
  x: number; y: number; color: string; size: number; weaponType: string; age: number;
}) {
  const spin = (age * 0.006) % (Math.PI * 2);

  if (weaponType === 'chakram') {
    return (
      <G x={x} y={y}>
        <Circle cx={0} cy={0} r={size} fill="none" stroke={color} strokeWidth={3} />
        <Circle cx={0} cy={0} r={size * 0.4} fill={color} opacity={0.6} />
        <Line x1={-size} y1={0} x2={size} y2={0} stroke={color} strokeWidth={2} />
        <Line x1={0} y1={-size} x2={0} y2={size} stroke={color} strokeWidth={2} />
        <Circle cx={0} cy={0} r={2} fill="#fff" />
      </G>
    );
  }

  if (weaponType === 'boomerang') {
    return (
      <G x={x} y={y}>
        <Circle cx={-size * 0.3} cy={0} r={size * 0.8} fill="none" stroke={color} strokeWidth={4} />
        <Circle cx={size * 0.3} cy={0} r={size * 0.8} fill="none" stroke={color} strokeWidth={4} />
        <Circle cx={0} cy={0} r={size * 0.35} fill={color} />
      </G>
    );
  }

  if (weaponType === 'withdraw') {
    return (
      <G x={x} y={y}>
        <Circle cx={0} cy={0} r={size * 1.2} fill={color} opacity={0.25} />
        <Circle cx={0} cy={0} r={size * 0.7} fill={color} opacity={0.6} />
        <Circle cx={0} cy={0} r={size * 0.3} fill="#fff" opacity={0.8} />
      </G>
    );
  }

  if (weaponType === 'fireball') {
    return (
      <G x={x} y={y}>
        <Circle cx={0} cy={0} r={size * 1.4} fill="#ff3300" opacity={0.2} />
        <Circle cx={0} cy={0} r={size} fill={color} />
        <Circle cx={-size * 0.3} cy={-size * 0.3} r={size * 0.4} fill="#ffee00" opacity={0.8} />
      </G>
    );
  }

  // Lightning / default
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={size * 1.5} fill={color} opacity={0.15} />
      <Circle cx={0} cy={0} r={size} fill={color} />
      <Circle cx={0} cy={0} r={size * 0.4} fill="#fff" />
    </G>
  );
}

export default function GameCanvas({ state, screenW, screenH }: Props) {
  const camera = state.player.pos;

  // Background tiles
  const tiles = useMemo(() => {
    const t: Array<{ x: number; y: number; shade: number; type: number }> = [];
    const startTileX = Math.floor((camera.x - screenW / 2) / TILE_SIZE) - 1;
    const startTileY = Math.floor((camera.y - screenH / 2) / TILE_SIZE) - 1;
    const tilesX = Math.ceil(screenW / TILE_SIZE) + 3;
    const tilesY = Math.ceil(screenH / TILE_SIZE) + 3;

    for (let tx = startTileX; tx < startTileX + tilesX; tx++) {
      for (let ty = startTileY; ty < startTileY + tilesY; ty++) {
        const seed = tx * 1000 + ty;
        const shade = seededRand(seed);
        const type = Math.floor(seededRand(seed + 500) * 6); // 0-5 for decorations
        t.push({ x: tx, y: ty, shade, type });
      }
    }
    return t;
  }, [Math.floor(camera.x / TILE_SIZE), Math.floor(camera.y / TILE_SIZE), screenW, screenH]);

  // Decorations (cacti, dead trees, rocks)
  const decorations = useMemo(() => {
    const d: Array<{ wx: number; wy: number; type: number; scale: number }> = [];
    const gridSize = 120;
    const startGX = Math.floor((camera.x - screenW) / gridSize) - 1;
    const startGY = Math.floor((camera.y - screenH) / gridSize) - 1;
    const countX = Math.ceil(screenW * 2 / gridSize) + 2;
    const countY = Math.ceil(screenH * 2 / gridSize) + 2;

    for (let gx = startGX; gx < startGX + countX; gx++) {
      for (let gy = startGY; gy < startGY + countY; gy++) {
        const seed = gx * 7919 + gy * 6271;
        const r = seededRand(seed);
        if (r < 0.3) {
          const wx = gx * gridSize + seededRand(seed + 1) * gridSize;
          const wy = gy * gridSize + seededRand(seed + 2) * gridSize;
          const type = Math.floor(seededRand(seed + 3) * 4);
          const scale = 0.6 + seededRand(seed + 4) * 0.8;
          d.push({ wx, wy, type, scale });
        }
      }
    }
    return d;
  }, [Math.floor(camera.x / 60), Math.floor(camera.y / 60), screenW, screenH]);

  const age = state.gameTime;

  return (
    <View style={[styles.container, { width: screenW, height: screenH }]}>
      <Svg width={screenW} height={screenH}>
        {/* Background tiles */}
        {tiles.map(tile => {
          const sx = tile.x * TILE_SIZE - camera.x + screenW / 2;
          const sy = tile.y * TILE_SIZE - camera.y + screenH / 2;
          const baseColor = `rgb(${185 + Math.floor(tile.shade * 25)}, ${150 + Math.floor(tile.shade * 20)}, ${95 + Math.floor(tile.shade * 20)})`;
          const hasDark = tile.type === 3 && tile.shade < 0.4;
          return (
            <Rect key={`${tile.x}_${tile.y}`}
              x={sx} y={sy}
              width={TILE_SIZE} height={TILE_SIZE}
              fill={hasDark ? '#a09060' : baseColor}
            />
          );
        })}

        {/* Decorations */}
        {decorations.map((dec, i) => {
          const screen = worldToScreen({ x: dec.wx, y: dec.wy }, camera, screenW, screenH);
          const s = dec.scale;
          if (dec.type === 0) {
            // Cactus
            return (
              <G key={`dec_${i}`} x={screen.x} y={screen.y}>
                <Rect x={-5 * s} y={-30 * s} width={10 * s} height={30 * s} fill="#5a8a40" />
                <Rect x={-14 * s} y={-22 * s} width={9 * s} height={6 * s} fill="#5a8a40" />
                <Rect x={5 * s} y={-18 * s} width={9 * s} height={6 * s} fill="#5a8a40" />
              </G>
            );
          }
          if (dec.type === 1) {
            // Dead tree
            return (
              <G key={`dec_${i}`} x={screen.x} y={screen.y}>
                <Rect x={-5 * s} y={-40 * s} width={10 * s} height={40 * s} fill="#5a3a1a" />
                <Rect x={-18 * s} y={-30 * s} width={13 * s} height={5 * s} fill="#5a3a1a" />
                <Rect x={5 * s} y={-26 * s} width={14 * s} height={4 * s} fill="#5a3a1a" />
                <Rect x={-10 * s} y={-40 * s} width={8 * s} height={4 * s} fill="#5a3a1a" />
                <Rect x={2 * s} y={-38 * s} width={7 * s} height={4 * s} fill="#5a3a1a" />
              </G>
            );
          }
          if (dec.type === 2) {
            // Rock
            return (
              <G key={`dec_${i}`} x={screen.x} y={screen.y}>
                <Ellipse cx={0} cy={0} rx={15 * s} ry={10 * s} fill="#887055" />
                <Ellipse cx={-4 * s} cy={-3 * s} rx={10 * s} ry={7 * s} fill="#a08868" />
              </G>
            );
          }
          // Flower/plant
          return (
            <G key={`dec_${i}`} x={screen.x} y={screen.y}>
              <Rect x={-2 * s} y={-12 * s} width={4 * s} height={12 * s} fill="#5a7a30" />
              <Circle cx={0} cy={-14 * s} r={5 * s} fill={dec.scale > 1 ? '#cc66aa' : '#ee9944'} />
            </G>
          );
        })}

        {/* Particles */}
        {state.particles.map(p => {
          const screen = worldToScreen(p.pos, camera, screenW, screenH);
          const alpha = p.life / p.maxLife;
          return (
            <Circle key={p.id}
              cx={screen.x} cy={screen.y}
              r={p.size * alpha}
              fill={p.color}
              opacity={alpha}
            />
          );
        })}

        {/* Projectiles */}
        {state.projectiles.map(proj => {
          const screen = worldToScreen(proj.pos, camera, screenW, screenH);
          const projAge = proj.maxLife - proj.life;
          return (
            <ProjectileSprite
              key={proj.id}
              x={screen.x}
              y={screen.y}
              color={proj.color}
              size={proj.size}
              weaponType={proj.weaponType}
              age={projAge}
            />
          );
        })}

        {/* Enemies */}
        {state.enemies.map(enemy => {
          const screen = worldToScreen(enemy.pos, camera, screenW, screenH);
          return (
            <EnemySprite
              key={enemy.id}
              x={screen.x}
              y={screen.y}
              hp={enemy.hp}
              maxHp={enemy.maxHp}
              variant={enemy.variant}
              flash={enemy.flashTimer > 0}
              radius={enemy.radius}
            />
          );
        })}

        {/* Player */}
        <PlayerSprite
          x={screenW / 2}
          y={screenH / 2}
          invincible={state.player.invincibleTimer > 0}
        />

        {/* Damage Numbers */}
        {state.damageNumbers.map(dn => {
          const screen = worldToScreen(dn.pos, camera, screenW, screenH);
          const progress = dn.age / dn.maxAge;
          const sy = screen.y - progress * 45;
          const alpha = 1 - Math.max(0, progress - 0.5) * 2;
          const scale = dn.isCrit ? 1 + (1 - progress) * 0.5 : 1;

          return (
            <G key={dn.id} x={screen.x} y={sy} opacity={alpha}>
              <Rect
                x={dn.isCrit ? -22 * scale : -16}
                y={-14 * scale}
                width={dn.isCrit ? 44 * scale : 32}
                height={16 * scale}
                fill="rgba(0,0,0,0.5)"
                rx={2}
              />
              {/* We can't render text in SVG easily, render colored number blocks */}
              <Circle cx={0} cy={-6} r={dn.isCrit ? 8 : 6} fill={dn.color} opacity={0.9} />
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
  },
});
