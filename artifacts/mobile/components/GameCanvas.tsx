import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Circle, Rect, G, Ellipse, Line, Defs, RadialGradient, Stop,
  Text as SvgText, Path, Polyline,
} from 'react-native-svg';
import { GameState, Vec2, EnemyType } from '../types/game';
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

// ------- Player Sprite -------
function PlayerSprite({ x, y, invincible, facing }: { x: number; y: number; invincible: boolean; facing: number }) {
  const op = invincible ? 0.4 : 1;
  const deg = (facing * 180 / Math.PI) + 90; // SVG rotation: 0 = up → add 90 since default faces right
  return (
    <G x={x} y={y} opacity={op} rotation={deg} origin="0,0">
      {/* Shadow */}
      <Ellipse cx={0} cy={22} rx={14} ry={5} fill="rgba(0,0,0,0.35)" />
      {/* Cloak */}
      <Rect x={-13} y={0} width={26} height={24} fill="#1a3566" rx={3} />
      {/* Armor body */}
      <Rect x={-10} y={-7} width={20} height={20} fill="#2255aa" rx={2} />
      {/* Shoulder pads */}
      <Rect x={-15} y={-5} width={8} height={8} fill="#3370cc" rx={2} />
      <Rect x={7} y={-5} width={8} height={8} fill="#3370cc" rx={2} />
      {/* Head */}
      <Rect x={-9} y={-24} width={18} height={17} fill="#d4aa70" rx={3} />
      {/* Helmet */}
      <Rect x={-10} y={-30} width={20} height={9} fill="#2255aa" rx={3} />
      <Rect x={-6} y={-32} width={12} height={5} fill="#4488dd" rx={2} />
      {/* Visor glow */}
      <Rect x={-7} y={-22} width={14} height={5} fill="#66ccff" rx={1} />
      <Rect x={-5} y={-21} width={10} height={3} fill="#aaeeff" rx={1} opacity={0.7} />
      {/* Belt */}
      <Rect x={-10} y={11} width={20} height={3} fill="#334466" />
      {/* Sword */}
      <Rect x={11} y={-27} width={5} height={32} fill="#d0d0d0" rx={1} />
      <Rect x={6} y={-14} width={16} height={4} fill="#aaaaaa" rx={1} />
      <Rect x={12} y={-31} width={4} height={7} fill="#ddaa33" rx={1} />
      {/* Sword glow */}
      <Rect x={11} y={-27} width={5} height={32} fill="#aaddff" rx={1} opacity={0.35} />
    </G>
  );
}

// ------- Enemy Sprites -------
function GoblinSprite({ x, y, hp, maxHp, flash }: { x: number; y: number; hp: number; maxHp: number; flash: boolean }) {
  const hpR = hp / maxHp;
  const body = flash ? '#ffffff' : '#5a8a30';
  const skin = flash ? '#ffeecc' : '#8bc34a';
  const dark = flash ? '#88ff88' : '#33660a';
  return (
    <G x={x} y={y}>
      <Ellipse cx={0} cy={14} rx={10} ry={4} fill="rgba(0,0,0,0.3)" />
      {/* Legs */}
      <Rect x={-7} y={4} width={5} height={10} fill={dark} rx={2} />
      <Rect x={2} y={4} width={5} height={10} fill={dark} rx={2} />
      {/* Body */}
      <Rect x={-9} y={-8} width={18} height={15} fill={body} rx={3} />
      {/* Arms */}
      <Rect x={-14} y={-6} width={6} height={10} fill={skin} rx={2} />
      <Rect x={8} y={-6} width={6} height={10} fill={skin} rx={2} />
      {/* Head */}
      <Ellipse cx={0} cy={-16} rx={10} ry={9} fill={skin} />
      {/* Ears */}
      <Ellipse cx={-10} cy={-16} rx={3} ry={5} fill={skin} />
      <Ellipse cx={10} cy={-16} rx={3} ry={5} fill={skin} />
      {/* Eyes */}
      <Circle cx={-4} cy={-17} r={2.5} fill="#ff4400" />
      <Circle cx={4} cy={-17} r={2.5} fill="#ff4400" />
      <Circle cx={-4} cy={-17} r={1.2} fill="#ffaa00" />
      <Circle cx={4} cy={-17} r={1.2} fill="#ffaa00" />
      {/* Club */}
      <Rect x={10} y={-12} width={5} height={22} fill="#8B5E3C" rx={2} />
      <Ellipse cx={12.5} cy={-14} rx={7} ry={5} fill="#6a4020" />
      {hpR < 0.99 && (
        <G y={-28}>
          <Rect x={-11} y={0} width={22} height={4} fill="#1a0a0a" rx={2} />
          <Rect x={-11} y={0} width={22 * hpR} height={4} fill={hpR > 0.5 ? '#44cc44' : hpR > 0.25 ? '#ffaa00' : '#ee2222'} rx={2} />
        </G>
      )}
    </G>
  );
}

function SkeletonSprite({ x, y, hp, maxHp, flash }: { x: number; y: number; hp: number; maxHp: number; flash: boolean }) {
  const hpR = hp / maxHp;
  const bone = flash ? '#ffffff' : '#ddd8cc';
  const dark = flash ? '#ffeeee' : '#aaa090';
  return (
    <G x={x} y={y}>
      <Ellipse cx={0} cy={13} rx={9} ry={3} fill="rgba(0,0,0,0.25)" />
      {/* Legs */}
      <Rect x={-6} y={2} width={3} height={12} fill={bone} rx={1} />
      <Rect x={3} y={2} width={3} height={12} fill={bone} rx={1} />
      {/* Spine / ribs */}
      <Rect x={-4} y={-10} width={8} height={13} fill={dark} rx={1} />
      <Rect x={-6} y={-8} width={12} height={2} fill={bone} rx={1} />
      <Rect x={-6} y={-5} width={12} height={2} fill={bone} rx={1} />
      <Rect x={-6} y={-2} width={12} height={2} fill={bone} rx={1} />
      {/* Arms */}
      <Rect x={-10} y={-9} width={3} height={14} fill={bone} rx={1} />
      <Rect x={7} y={-9} width={3} height={14} fill={bone} rx={1} />
      {/* Skull */}
      <Ellipse cx={0} cy={-18} rx={8} ry={9} fill={bone} />
      {/* Eye sockets */}
      <Ellipse cx={-3} cy={-19} rx={2.5} ry={3} fill="#221100" />
      <Ellipse cx={3} cy={-19} rx={2.5} ry={3} fill="#221100" />
      <Circle cx={-3} cy={-19} r={1} fill="#ff6600" opacity={0.8} />
      <Circle cx={3} cy={-19} r={1} fill="#ff6600" opacity={0.8} />
      {/* Jaw */}
      <Rect x={-5} y={-12} width={10} height={3} fill={bone} rx={1} />
      <Rect x={-4} y={-11} width={2} height={3} fill={dark} />
      <Rect x={0} y={-11} width={2} height={3} fill={dark} />
      {/* Sword */}
      <Rect x={8} y={-18} width={3} height={26} fill="#c0c0c0" rx={1} />
      <Rect x={4} y={-10} width={11} height={3} fill="#999" rx={1} />
      {hpR < 0.99 && (
        <G y={-30}>
          <Rect x={-10} y={0} width={20} height={4} fill="#1a0a0a" rx={2} />
          <Rect x={-10} y={0} width={20 * hpR} height={4} fill={hpR > 0.5 ? '#44cc44' : hpR > 0.25 ? '#ffaa00' : '#ee2222'} rx={2} />
        </G>
      )}
    </G>
  );
}

function DemonSprite({ x, y, hp, maxHp, flash }: { x: number; y: number; hp: number; maxHp: number; flash: boolean }) {
  const hpR = hp / maxHp;
  const skin = flash ? '#ffffff' : '#8B0000';
  const dark = flash ? '#ffaaaa' : '#5a0000';
  const light = flash ? '#ffdddd' : '#cc2222';
  return (
    <G x={x} y={y}>
      <Ellipse cx={0} cy={22} rx={18} ry={6} fill="rgba(0,0,0,0.4)" />
      {/* Legs */}
      <Rect x={-10} y={6} width={8} height={16} fill={dark} rx={3} />
      <Rect x={2} y={6} width={8} height={16} fill={dark} rx={3} />
      {/* Body / torso */}
      <Rect x={-16} y={-14} width={32} height={24} fill={skin} rx={4} />
      {/* Armor plate */}
      <Rect x={-12} y={-12} width={24} height={16} fill={dark} rx={3} />
      <Rect x={-8} y={-9} width={16} height={10} fill={light} rx={2} opacity={0.4} />
      {/* Arms */}
      <Rect x={-22} y={-12} width={8} height={18} fill={skin} rx={3} />
      <Rect x={14} y={-12} width={8} height={18} fill={skin} rx={3} />
      {/* Hands / claws */}
      <Path d="M -22 6 L -26 10 M -22 6 L -22 12 M -22 6 L -18 10" stroke={light} strokeWidth={2} />
      <Path d="M 22 6 L 26 10 M 22 6 L 22 12 M 22 6 L 18 10" stroke={light} strokeWidth={2} />
      {/* Head */}
      <Ellipse cx={0} cy={-22} rx={14} ry={12} fill={skin} />
      {/* Horns */}
      <Path d="M -8 -30 L -14 -42 L -6 -34" fill={dark} />
      <Path d="M 8 -30 L 14 -42 L 6 -34" fill={dark} />
      {/* Eyes */}
      <Ellipse cx={-5} cy={-22} rx={4} ry={4} fill="#ff0000" />
      <Ellipse cx={5} cy={-22} rx={4} ry={4} fill="#ff0000" />
      <Circle cx={-5} cy={-22} r={2} fill="#ffaa00" />
      <Circle cx={5} cy={-22} r={2} fill="#ffaa00" />
      <Circle cx={-5} cy={-22} r={1} fill="#ffffff" />
      <Circle cx={5} cy={-22} r={1} fill="#ffffff" />
      {/* Mouth glow */}
      <Ellipse cx={0} cy={-16} rx={5} ry={2} fill="#ff4400" opacity={0.7} />
      {hpR < 0.99 && (
        <G y={-40}>
          <Rect x={-14} y={0} width={28} height={5} fill="#1a0a0a" rx={2} />
          <Rect x={-14} y={0} width={28 * hpR} height={5} fill={hpR > 0.5 ? '#44cc44' : hpR > 0.25 ? '#ffaa00' : '#ee2222'} rx={2} />
        </G>
      )}
    </G>
  );
}

function BossSprite({ x, y, hp, maxHp, flash }: { x: number; y: number; hp: number; maxHp: number; flash: boolean }) {
  const hpR = hp / maxHp;
  const skin = flash ? '#ffffff' : '#660022';
  const dark = flash ? '#ffcccc' : '#330011';
  const glow = flash ? '#ffffff' : '#ff2244';
  const crown = flash ? '#ffffff' : '#cc8800';
  return (
    <G x={x} y={y}>
      {/* Aura */}
      <Circle cx={0} cy={0} r={46} fill={glow} opacity={0.07} />
      <Circle cx={0} cy={0} r={36} fill={glow} opacity={0.07} />
      <Ellipse cx={0} cy={38} rx={30} ry={10} fill="rgba(0,0,0,0.5)" />
      {/* Legs */}
      <Rect x={-16} y={10} width={13} height={25} fill={dark} rx={5} />
      <Rect x={3} y={10} width={13} height={25} fill={dark} rx={5} />
      {/* Body */}
      <Rect x={-26} y={-22} width={52} height={38} fill={skin} rx={6} />
      <Rect x={-20} y={-18} width={40} height={26} fill={dark} rx={4} />
      <Rect x={-14} y={-14} width={28} height={18} fill={glow} rx={3} opacity={0.2} />
      {/* Wings */}
      <Path d={`M -26 -10 C -50 -30 -56 -50 -40 -40 L -26 -10`} fill={dark} opacity={0.85} />
      <Path d={`M 26 -10 C 50 -30 56 -50 40 -40 L 26 -10`} fill={dark} opacity={0.85} />
      {/* Arms */}
      <Rect x={-38} y={-20} width={14} height={30} fill={skin} rx={5} />
      <Rect x={24} y={-20} width={14} height={30} fill={skin} rx={5} />
      {/* Claws */}
      <Path d="M -38 10 L -44 18 M -38 10 L -38 20 M -38 10 L -32 18" stroke={glow} strokeWidth={3} />
      <Path d="M 38 10 L 44 18 M 38 10 L 38 20 M 38 10 L 32 18" stroke={glow} strokeWidth={3} />
      {/* Head */}
      <Ellipse cx={0} cy={-34} rx={22} ry={19} fill={skin} />
      {/* Crown */}
      <Path d={`M -20 -46 L -16 -56 L -8 -48 L 0 -58 L 8 -48 L 16 -56 L 20 -46 Z`} fill={crown} />
      <Circle cx={-8} cy={-48} r={3} fill="#ff2244" />
      <Circle cx={0} cy={-52} r={4} fill="#ff6600" />
      <Circle cx={8} cy={-48} r={3} fill="#ff2244" />
      {/* Eyes */}
      <Ellipse cx={-8} cy={-35} rx={6} ry={7} fill={glow} />
      <Ellipse cx={8} cy={-35} rx={6} ry={7} fill={glow} />
      <Ellipse cx={-8} cy={-35} rx={3} ry={4} fill="#ffffff" />
      <Ellipse cx={8} cy={-35} rx={3} ry={4} fill="#ffffff" />
      <Circle cx={-8} cy={-35} r={1.5} fill="#110000" />
      <Circle cx={8} cy={-35} r={1.5} fill="#110000" />
      {/* Mouth */}
      <Path d={`M -8 -25 Q 0 -20 8 -25`} stroke={glow} strokeWidth={2} fill="none" />
    </G>
  );
}

function EnemySprite({
  x, y, hp, maxHp, type, flash,
}: {
  x: number; y: number; hp: number; maxHp: number;
  type: EnemyType; flash: boolean;
}) {
  if (type === 'skeleton') return <SkeletonSprite x={x} y={y} hp={hp} maxHp={maxHp} flash={flash} />;
  if (type === 'demon') return <DemonSprite x={x} y={y} hp={hp} maxHp={maxHp} flash={flash} />;
  if (type === 'boss') return <BossSprite x={x} y={y} hp={hp} maxHp={maxHp} flash={flash} />;
  return <GoblinSprite x={x} y={y} hp={hp} maxHp={maxHp} flash={flash} />;
}

// ------- Projectile Sprites -------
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

function BoomerangSprite({ x, y, velX, velY, age }: { x: number; y: number; velX: number; velY: number; age: number }) {
  const headingAngle = Math.atan2(velY, velX) * 180 / Math.PI;
  const spinAngle = age * 0.45; // visible spin over time
  const totalAngle = headingAngle + spinAngle;
  return (
    <G x={x} y={y} rotation={totalAngle} origin="0,0">
      <Path
        d={`M -16 0 Q 0 -14 16 0 Q 10 12 0 5 Q -10 12 -16 0 Z`}
        fill="#9b59b6"
        opacity={0.9}
      />
      <Path
        d={`M -10 0 Q 0 -8 10 0`}
        fill="none" stroke="#cc88ff" strokeWidth={2} opacity={0.6}
      />
      <Circle cx={0} cy={0} r={3} fill="#dd99ff" />
    </G>
  );
}

function WithdrawSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const pulse = 0.7 + 0.3 * Math.sin(age * 0.01);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={22 * pulse} fill="#e91e63" opacity={0.1} />
      <Circle cx={0} cy={0} r={14 * pulse} fill="#e91e63" opacity={0.35} />
      <Circle cx={0} cy={0} r={7} fill="#ff69b4" />
      <Circle cx={0} cy={0} r={3.5} fill="#ffffff" opacity={0.85} />
    </G>
  );
}

function FireballSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const flicker = 0.85 + 0.15 * Math.sin(age * 0.02);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={22 * flicker} fill="#ff3300" opacity={0.18} />
      <Circle cx={0} cy={0} r={14} fill="#ff6600" />
      <Circle cx={-4} cy={-4} r={7} fill="#ffdd00" />
      <Circle cx={3} cy={3} r={3.5} fill="#ffffff" opacity={0.65} />
    </G>
  );
}

function buildBolt(angle: number, len: number, age: number, seed: number): string {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const perp = Math.sin(angle + Math.PI / 2);
  const perpC = Math.cos(angle + Math.PI / 2);
  const segments = 7;
  const points: string[] = ['0,0'];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const jitter = i < segments
      ? Math.sin(age * 0.15 + i * 2.3 + seed) * 10
      : 0;
    const bx = cos * len * t + perpC * jitter;
    const by = sin * len * t + perp * jitter;
    points.push(`${bx.toFixed(1)},${by.toFixed(1)}`);
  }
  return points.join(' ');
}

function LightningSprite({ x, y, velX, velY, age }: { x: number; y: number; velX: number; velY: number; age: number }) {
  const flicker = (Math.sin(age * 0.08) > -0.2) ? 1 : 0.45;
  const angle = Math.atan2(velY, velX);
  // Primary bolt forward
  const primary = buildBolt(angle, 56, age, 0);
  // Secondary branch at ~30° divergence
  const branch = buildBolt(angle + 0.55, 32, age, 5);

  return (
    <G x={x} y={y} opacity={flicker}>
      {/* Wide glow halo */}
      <Circle cx={0} cy={0} r={18} fill="#ffd700" opacity={0.18} />
      <Circle cx={0} cy={0} r={10} fill="#ffffff" opacity={0.25} />
      {/* Primary bolt — white outer + gold inner */}
      <Polyline points={primary} stroke="#fffbd0" strokeWidth={4} fill="none"
        strokeLinecap="round" strokeLinejoin="round" opacity={0.7} />
      <Polyline points={primary} stroke="#ffd700" strokeWidth={2.5} fill="none"
        strokeLinecap="round" strokeLinejoin="round" />
      {/* Branch bolt suggesting chain jump */}
      <Polyline points={branch} stroke="#ffd700" strokeWidth={1.5} fill="none"
        strokeLinecap="round" strokeLinejoin="round" opacity={0.65} />
      {/* Core spark */}
      <Circle cx={0} cy={0} r={5.5} fill="#ffffff" />
      <Circle cx={0} cy={0} r={3} fill="#fff9c4" />
    </G>
  );
}

// ------- Decorations -------
function Cactus({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G x={x} y={y}>
      <Rect x={-5 * s} y={-32 * s} width={10 * s} height={32 * s} fill="#4a7a32" rx={2} />
      <Rect x={-14 * s} y={-24 * s} width={9 * s} height={7 * s} fill="#4a7a32" rx={2} />
      <Rect x={-14 * s} y={-24 * s} width={3 * s} height={12 * s} fill="#4a7a32" rx={1} />
      <Rect x={5 * s} y={-20 * s} width={9 * s} height={7 * s} fill="#4a7a32" rx={2} />
      <Rect x={12 * s} y={-20 * s} width={3 * s} height={12 * s} fill="#4a7a32" rx={1} />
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
      <Svg width={screenW} height={screenH} style={{ position: 'absolute', top: 0, left: 0 }}>
        <Defs>
          <RadialGradient id="glow_blue" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#66ccff" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#0088cc" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* BACKGROUND TILES */}
        {tiles.map(tile => {
          const sx = tile.x * TILE_SIZE - camera.x + screenW / 2;
          const sy = tile.y * TILE_SIZE - camera.y + screenH / 2;
          const v = Math.floor(tile.shade * 22);
          const r = 192 + v;
          const g = 157 + Math.floor(v * 0.8);
          const b = 98 + Math.floor(v * 0.5);
          return (
            <Rect key={`t${tile.x}_${tile.y}`} x={sx} y={sy}
              width={TILE_SIZE + 1} height={TILE_SIZE + 1}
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

        {/* GROUND EFFECTS (scorch marks) */}
        {state.groundEffects.map(ef => {
          const sc = worldToScreen(ef.pos, camera, screenW, screenH);
          const alpha = (ef.life / ef.maxLife) * 0.55;
          return (
            <Ellipse key={ef.id} cx={sc.x} cy={sc.y}
              rx={ef.size} ry={ef.size * 0.45}
              fill="#220800" opacity={alpha}
            />
          );
        })}

        {/* PARTICLES */}
        {state.particles.map(p => {
          const sc = worldToScreen(p.pos, camera, screenW, screenH);
          const alpha = Math.max(0, p.life / p.maxLife);
          return (
            <Circle key={p.id} cx={sc.x} cy={sc.y}
              r={p.size * alpha} fill={p.color} opacity={alpha}
            />
          );
        })}

        {/* XP GEMS */}
        {state.xpGems.map(gem => {
          const sc = worldToScreen(gem.pos, camera, screenW, screenH);
          const pulse = 0.85 + 0.15 * Math.sin(gem.age * 0.008);
          return (
            <G key={gem.id} x={sc.x} y={sc.y}>
              <Circle cx={0} cy={0} r={9 * pulse} fill="#33aaff" opacity={0.35} />
              <Circle cx={0} cy={0} r={6} fill="#55ccff" />
              <Circle cx={-1.5} cy={-1.5} r={2.5} fill="#aaeeff" opacity={0.9} />
              <Circle cx={0} cy={0} r={2} fill="#ffffff" opacity={0.7} />
            </G>
          );
        })}

        {/* PROJECTILES */}
        {state.projectiles.map(proj => {
          const sc = worldToScreen(proj.pos, camera, screenW, screenH);
          const projAge = proj.maxLife - proj.life;
          if (proj.weaponType === 'chakram')
            return <ChakramSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'boomerang')
            return <BoomerangSprite key={proj.id} x={sc.x} y={sc.y} velX={proj.vel.x} velY={proj.vel.y} age={projAge} />;
          if (proj.weaponType === 'withdraw')
            return <WithdrawSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'fireball')
            return <FireballSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          return <LightningSprite key={proj.id} x={sc.x} y={sc.y} velX={proj.vel.x} velY={proj.vel.y} age={projAge} />;
        })}

        {/* ENEMIES */}
        {state.enemies.map(enemy => {
          const sc = worldToScreen(enemy.pos, camera, screenW, screenH);
          return (
            <EnemySprite
              key={enemy.id}
              x={sc.x} y={sc.y}
              hp={enemy.hp} maxHp={enemy.maxHp}
              type={enemy.type}
              flash={enemy.flashTimer > 0}
            />
          );
        })}

        {/* PLAYER */}
        <PlayerSprite
          x={screenW / 2}
          y={screenH / 2}
          invincible={state.player.invincibleTimer > 0}
          facing={state.player.facing}
        />

        {/* DAMAGE NUMBERS */}
        {state.damageNumbers.map(dn => {
          const sc = worldToScreen(dn.pos, camera, screenW, screenH);
          const progress = dn.age / dn.maxAge;
          const sy = sc.y - progress * 55;
          const alpha = 1 - Math.max(0, (progress - 0.5) * 2);
          const fontSize = dn.isCrit ? 22 : 16;

          return (
            <G key={dn.id} opacity={alpha}>
              <SvgText x={sc.x + 1} y={sy + 1} fontSize={fontSize} fontWeight="bold"
                textAnchor="middle" fill="#000000" opacity={0.55}>
                {dn.isCrit ? `${dn.value}!` : `${dn.value}`}
              </SvgText>
              <SvgText x={sc.x} y={sy} fontSize={fontSize} fontWeight="bold"
                textAnchor="middle" fill={dn.isCrit ? '#ff6b35' : '#ffffff'}>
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
    backgroundColor: '#c0a060',
  },
});
