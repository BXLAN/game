import React, { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Circle, Rect, G, Ellipse, Line, Defs, RadialGradient, Stop,
  LinearGradient, Text as SvgText, Path, Polygon, Image as SvgImage,
} from 'react-native-svg';

import { GameState, Vec2, EnemyType } from '../types/game';
import { WORLD_W, WORLD_H } from '../engine/gameLogic';

// ---------------------------------------------------------------------------
// Building definitions — world-space positions matching the isometric map.
// Each building has:
//   x, y   — center of the building footprint in world coords
//   w, h   — total building size (width, height in world px)
//   baseY  — Y of the building's front/base edge (depth sort key)
//   frontH — height of the visible front-face overlay
//   color  — approximate fill color of the front face
// ---------------------------------------------------------------------------
interface BuildingDef {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  baseY: number;
  frontH: number;
  color: string;
  roofColor: string;
}

const BUILDINGS: BuildingDef[] = [
  // Church (large gray building with blue roof, center-top)
  {
    id: 'church',
    x: 800, y: 140,
    w: 260, h: 220,
    baseY: 280,
    frontH: 110,
    color: '#b8b8c8',
    roofColor: '#4a7fc1',
  },
  // Upper-left house (large red brick house, partially off-left)
  {
    id: 'house_ul',
    x: 115, y: 175,
    w: 210, h: 170,
    baseY: 310,
    frontH: 100,
    color: '#8c4a3a',
    roofColor: '#6e3028',
  },
  // Middle-left house (red brick, middle-left)
  {
    id: 'house_ml',
    x: 200, y: 360,
    w: 240, h: 190,
    baseY: 480,
    frontH: 110,
    color: '#8c4a3a',
    roofColor: '#6e3028',
  },
  // Bottom-center house (smaller house, lower area)
  {
    id: 'house_bc',
    x: 430, y: 520,
    w: 200, h: 160,
    baseY: 630,
    frontH: 90,
    color: '#8c4a3a',
    roofColor: '#6e3028',
  },
];

const MAP_BG = require('../assets/map_background.webp');

interface Props {
  state: GameState;
  screenW: number;
  screenH: number;
}

function worldToScreen(worldPos: Vec2, cameraPos: Vec2, screenW: number, screenH: number): Vec2 {
  return {
    x: worldPos.x - cameraPos.x + screenW / 2,
    y: worldPos.y - cameraPos.y + screenH / 2,
  };
}

// --- Player Sprite — pre-split individual frame images ---
// The sprite sheet (1260×691, 6 cols × 2 rows) has a 178px black border on the left,
// so equal 210px divisions were wrong. scripts/extract-frames.js crops the real green
// content region (x=178..1081, y=6..690) into 6 PNG files of 150×342 px each.
// Each frame is a standalone Image — no overflow:hidden clipping needed.
const WALK_FRAMES = [
  require('../assets/frames/walk_0.png'),
  require('../assets/frames/walk_1.png'),
  require('../assets/frames/walk_2.png'),
  require('../assets/frames/walk_3.png'),
  require('../assets/frames/walk_4.png'),
  require('../assets/frames/walk_5.png'),
] as const;

// Natural frame size after extraction: 150×342 px (ratio ≈ 2.28 tall)
const FRAME_NATURAL_W = 150;
const FRAME_NATURAL_H = 342;
const FRAME_DISPLAY_W = 26;
const FRAME_DISPLAY_H = Math.round(FRAME_DISPLAY_W * (FRAME_NATURAL_H / FRAME_NATURAL_W)); // ~59

// Frame rate for the walk cycle: one frame every 100 ms = 10 fps
const WALK_FRAME_MS = 100;
// Frames 1–5 are strides; frame 0 is the idle pose shown when still
const WALK_STRIDE_START = 1;
const WALK_STRIDE_COUNT = WALK_FRAMES.length - 1; // 5

// ---------------------------------------------------------------------------
// PlayerSvgSprite — renders the player inside the SVG so it participates in
// the Y-depth sort pass alongside enemies and building overlays.
// x, y are screen-space coordinates of the player center (foot at y).
// ---------------------------------------------------------------------------
function PlayerSvgSprite({
  x, y, frameIndex, flipX, invincible,
}: {
  x: number; y: number;
  frameIndex: number; flipX: number; invincible: boolean;
}) {
  const imgX = x - FRAME_DISPLAY_W / 2;
  const imgY = y - FRAME_DISPLAY_H * 0.57;
  const shadowCy = y + Math.round(FRAME_DISPLAY_H * 0.3);

  // SVG horizontal flip: translate so center stays at x, then scale(-1,1).
  // transform="translate(2*x, 0) scale(-1, 1)" mirrors around x=0, then shifts cx back.
  const flipTransform = flipX < 0
    ? `translate(${2 * x}, 0) scale(-1, 1)`
    : undefined;

  return (
    <G opacity={invincible ? 0.45 : 1} transform={flipTransform}>
      <Ellipse cx={x} cy={shadowCy} rx={22} ry={7} fill="rgba(0,0,0,0.4)" />
      <SvgImage
        x={imgX}
        y={imgY}
        width={FRAME_DISPLAY_W}
        height={FRAME_DISPLAY_H}
        href={WALK_FRAMES[frameIndex]}
        preserveAspectRatio="none"
      />
    </G>
  );
}

// --- Enemy Sprites (distinct top-down pixel art monsters) ---

function GoblinSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.009) * 2;
  const bodyCol = flash ? '#ffffff' : '#44bb22';
  const darkCol = flash ? '#ccffcc' : '#227700';
  const skinCol = flash ? '#ddffdd' : '#33aa11';

  return (
    <G x={x} y={y + bob}>
      <Ellipse cx={0} cy={radius * 0.7} rx={radius * 0.65} ry={radius * 0.2} fill="rgba(0,0,0,0.4)" />
      <Ellipse cx={0} cy={0} rx={radius * 0.55} ry={radius * 0.65} fill={bodyCol} />
      <Ellipse cx={0} cy={radius * 0.15} rx={radius * 0.35} ry={radius * 0.4} fill={skinCol} opacity={0.8} />
      <Ellipse cx={-radius * 0.6} cy={-radius * 0.1} rx={radius * 0.18} ry={radius * 0.28} fill={bodyCol} />
      <Ellipse cx={radius * 0.6} cy={-radius * 0.1} rx={radius * 0.18} ry={radius * 0.28} fill={bodyCol} />
      <Rect x={-radius * 0.72} y={radius * 0.06} width={radius * 0.12} height={radius * 0.14} fill={darkCol} rx={1} />
      <Rect x={-radius * 0.58} y={radius * 0.08} width={radius * 0.12} height={radius * 0.14} fill={darkCol} rx={1} />
      <Rect x={radius * 0.46} y={radius * 0.06} width={radius * 0.12} height={radius * 0.14} fill={darkCol} rx={1} />
      <Rect x={radius * 0.6} y={radius * 0.08} width={radius * 0.12} height={radius * 0.14} fill={darkCol} rx={1} />
      <Ellipse cx={0} cy={-radius * 0.55} rx={radius * 0.48} ry={radius * 0.42} fill={bodyCol} />
      <Path d={`M ${-radius * 0.45} ${-radius * 0.7} L ${-radius * 0.62} ${-radius * 0.9} L ${-radius * 0.3} ${-radius * 0.62}`} fill={bodyCol} />
      <Path d={`M ${radius * 0.45} ${-radius * 0.7} L ${radius * 0.62} ${-radius * 0.9} L ${radius * 0.3} ${-radius * 0.62}`} fill={bodyCol} />
      <Ellipse cx={-radius * 0.2} cy={-radius * 0.6} rx={radius * 0.12} ry={radius * 0.13} fill="#ffdd00" />
      <Ellipse cx={radius * 0.2} cy={-radius * 0.6} rx={radius * 0.12} ry={radius * 0.13} fill="#ffdd00" />
      <Circle cx={-radius * 0.2} cy={-radius * 0.6} r={radius * 0.06} fill="#111" />
      <Circle cx={radius * 0.2} cy={-radius * 0.6} r={radius * 0.06} fill="#111" />
      <Rect x={-radius * 0.18} y={-radius * 0.42} width={radius * 0.36} height={radius * 0.12} fill={darkCol} rx={2} />
      <Rect x={-radius * 0.14} y={-radius * 0.44} width={radius * 0.08} height={radius * 0.1} fill="#fff" rx={1} />
      <Rect x={radius * 0.06} y={-radius * 0.44} width={radius * 0.08} height={radius * 0.1} fill="#fff" rx={1} />
      <Rect x={radius * 0.6} y={-radius * 0.8} width={radius * 0.14} height={radius * 0.55} fill="#7a5533" rx={2} />
      <Ellipse cx={radius * 0.67} cy={-radius * 0.85} rx={radius * 0.2} ry={radius * 0.18} fill="#553311" />
    </G>
  );
}

function SkeletonSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.011) * 2.5;
  const boneCol = flash ? '#ffffff' : '#ddddc8';
  const shadowCol = flash ? '#ddddcc' : '#aaaaaa';
  const eyeGlow = flash ? '#ffffff' : '#44ffaa';

  return (
    <G x={x} y={y + bob}>
      <Ellipse cx={0} cy={radius * 0.75} rx={radius * 0.6} ry={radius * 0.18} fill="rgba(0,0,0,0.4)" />
      <Rect x={-radius * 0.38} y={radius * 0.1} width={radius * 0.76} height={radius * 0.45} fill={boneCol} rx={3} />
      <Rect x={-radius * 0.35} y={radius * 0.45} width={radius * 0.18} height={radius * 0.38} fill={boneCol} rx={2} />
      <Rect x={radius * 0.17} y={radius * 0.45} width={radius * 0.18} height={radius * 0.38} fill={boneCol} rx={2} />
      <Rect x={-radius * 0.42} y={-radius * 0.4} width={radius * 0.84} height={radius * 0.55} fill={boneCol} rx={3} />
      <Rect x={-radius * 0.36} y={-radius * 0.3} width={radius * 0.72} height={radius * 0.08} fill={shadowCol} rx={1} opacity={0.5} />
      <Rect x={-radius * 0.36} y={-radius * 0.18} width={radius * 0.72} height={radius * 0.08} fill={shadowCol} rx={1} opacity={0.5} />
      <Rect x={-radius * 0.36} y={-radius * 0.06} width={radius * 0.72} height={radius * 0.08} fill={shadowCol} rx={1} opacity={0.5} />
      <Rect x={-radius * 0.62} y={-radius * 0.38} width={radius * 0.18} height={radius * 0.65} fill={boneCol} rx={2} />
      <Rect x={radius * 0.44} y={-radius * 0.38} width={radius * 0.18} height={radius * 0.65} fill={boneCol} rx={2} />
      <Circle cx={-radius * 0.53} cy={radius * 0.3} r={radius * 0.12} fill={boneCol} />
      <Circle cx={radius * 0.53} cy={radius * 0.3} r={radius * 0.12} fill={boneCol} />
      <Ellipse cx={0} cy={-radius * 0.72} rx={radius * 0.4} ry={radius * 0.38} fill={boneCol} />
      <Rect x={-radius * 0.28} y={-radius * 0.42} width={radius * 0.56} height={radius * 0.2} fill={boneCol} rx={2} />
      <Rect x={-radius * 0.24} y={-radius * 0.42} width={radius * 0.1} height={radius * 0.12} fill="#222" rx={1} />
      <Rect x={-radius * 0.1} y={-radius * 0.42} width={radius * 0.1} height={radius * 0.12} fill="#222" rx={1} />
      <Rect x={radius * 0.04} y={-radius * 0.42} width={radius * 0.1} height={radius * 0.12} fill="#222" rx={1} />
      <Rect x={radius * 0.18} y={-radius * 0.42} width={radius * 0.1} height={radius * 0.12} fill="#222" rx={1} />
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.76} rx={radius * 0.12} ry={radius * 0.13} fill="#111" />
      <Ellipse cx={radius * 0.18} cy={-radius * 0.76} rx={radius * 0.12} ry={radius * 0.13} fill="#111" />
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.76} rx={radius * 0.07} ry={radius * 0.08} fill={eyeGlow} opacity={0.9} />
      <Ellipse cx={radius * 0.18} cy={-radius * 0.76} rx={radius * 0.07} ry={radius * 0.08} fill={eyeGlow} opacity={0.9} />
      <Rect x={radius * 0.48} y={-radius * 1.0} width={radius * 0.12} height={radius * 1.2} fill="#5a4a2a" rx={2} />
      <Path
        d={`M ${radius * 0.54} ${-radius * 0.98} Q ${radius * 1.1} ${-radius * 1.3} ${radius * 0.9} ${-radius * 0.6}`}
        fill="none" stroke={boneCol} strokeWidth={radius * 0.12} strokeLinecap="round"
      />
    </G>
  );
}

function DemonSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.007) * 3;
  const wingFlap = Math.sin(gameTime * 0.018) * 8;
  const bodyCol = flash ? '#ffffff' : '#880022';
  const scaleCol = flash ? '#ffcccc' : '#550011';
  const glowCol = flash ? '#ffffff' : '#ff4400';
  const hornCol = flash ? '#ffdddd' : '#cc3300';

  return (
    <G x={x} y={y + bob}>
      <Ellipse cx={0} cy={radius * 0.9} rx={radius * 0.65} ry={radius * 0.2} fill="rgba(0,0,0,0.45)" />
      <Path
        d={`M ${-radius * 0.3} ${-radius * 0.2} L ${-radius * 1.0} ${-radius * 0.5 - wingFlap} L ${-radius * 0.9} ${radius * 0.3} L ${-radius * 0.45} ${radius * 0.1} Z`}
        fill={scaleCol} opacity={0.85}
      />
      <Path
        d={`M ${radius * 0.3} ${-radius * 0.2} L ${radius * 1.0} ${-radius * 0.5 - wingFlap} L ${radius * 0.9} ${radius * 0.3} L ${radius * 0.45} ${radius * 0.1} Z`}
        fill={scaleCol} opacity={0.85}
      />
      <Line x1={-radius * 0.3} y1={-radius * 0.2} x2={-radius * 0.95} y2={-radius * 0.48 - wingFlap} stroke={bodyCol} strokeWidth={radius * 0.08} opacity={0.5} />
      <Line x1={radius * 0.3} y1={-radius * 0.2} x2={radius * 0.95} y2={-radius * 0.48 - wingFlap} stroke={bodyCol} strokeWidth={radius * 0.08} opacity={0.5} />
      <Path d={`M 0 ${radius * 0.7} Q ${radius * 0.5} ${radius * 0.9} ${radius * 0.35} ${radius * 1.1}`} fill="none" stroke={scaleCol} strokeWidth={radius * 0.16} strokeLinecap="round" />
      <Path d={`M ${radius * 0.35} ${radius * 1.1} L ${radius * 0.5} ${radius * 1.25} L ${radius * 0.2} ${radius * 1.25} Z`} fill={hornCol} />
      <Ellipse cx={0} cy={radius * 0.15} rx={radius * 0.5} ry={radius * 0.65} fill={bodyCol} />
      <Ellipse cx={0} cy={radius * 0.05} rx={radius * 0.32} ry={radius * 0.45} fill={scaleCol} opacity={0.5} />
      <Ellipse cx={0} cy={radius * 0.2} rx={radius * 0.2} ry={radius * 0.32} fill={glowCol} opacity={0.3} />
      <Ellipse cx={-radius * 0.6} cy={0} rx={radius * 0.2} ry={radius * 0.32} fill={bodyCol} />
      <Ellipse cx={radius * 0.6} cy={0} rx={radius * 0.2} ry={radius * 0.32} fill={bodyCol} />
      <Rect x={-radius * 0.74} y={radius * 0.2} width={radius * 0.1} height={radius * 0.16} fill={hornCol} rx={1} />
      <Rect x={-radius * 0.62} y={radius * 0.22} width={radius * 0.1} height={radius * 0.16} fill={hornCol} rx={1} />
      <Rect x={-radius * 0.5} y={radius * 0.2} width={radius * 0.1} height={radius * 0.16} fill={hornCol} rx={1} />
      <Rect x={radius * 0.4} y={radius * 0.2} width={radius * 0.1} height={radius * 0.16} fill={hornCol} rx={1} />
      <Rect x={radius * 0.52} y={radius * 0.22} width={radius * 0.1} height={radius * 0.16} fill={hornCol} rx={1} />
      <Rect x={radius * 0.64} y={radius * 0.2} width={radius * 0.1} height={radius * 0.16} fill={hornCol} rx={1} />
      <Ellipse cx={0} cy={-radius * 0.6} rx={radius * 0.46} ry={radius * 0.42} fill={bodyCol} />
      <Path d={`M ${-radius * 0.28} ${-radius * 0.88} L ${-radius * 0.42} ${-radius * 1.22} L ${-radius * 0.14} ${-radius * 0.92}`} fill={hornCol} />
      <Path d={`M ${radius * 0.28} ${-radius * 0.88} L ${radius * 0.42} ${-radius * 1.22} L ${radius * 0.14} ${-radius * 0.92}`} fill={hornCol} />
      <Ellipse cx={-radius * 0.2} cy={-radius * 0.64} rx={radius * 0.14} ry={radius * 0.12} fill={glowCol} />
      <Ellipse cx={radius * 0.2} cy={-radius * 0.64} rx={radius * 0.14} ry={radius * 0.12} fill={glowCol} />
      <Ellipse cx={-radius * 0.2} cy={-radius * 0.64} rx={radius * 0.07} ry={radius * 0.06} fill="#ffffff" opacity={0.9} />
      <Ellipse cx={radius * 0.2} cy={-radius * 0.64} rx={radius * 0.07} ry={radius * 0.06} fill="#ffffff" opacity={0.9} />
      <Path d={`M ${-radius * 0.22} ${-radius * 0.44} Q 0 ${-radius * 0.35} ${radius * 0.22} ${-radius * 0.44}`} fill="none" stroke={hornCol} strokeWidth={radius * 0.1} strokeLinecap="round" />
    </G>
  );
}

function BossSprite({ x, y, flash, radius, gameTime, charging }: { x: number; y: number; flash: boolean; radius: number; gameTime: number; charging?: boolean }) {
  const pulse = 0.96 + 0.04 * Math.sin(gameTime * 0.005);
  const bob = Math.sin(gameTime * 0.004) * 5;
  const wingFlap = Math.sin(gameTime * 0.012) * 18;
  const wingFlap2 = Math.sin(gameTime * 0.012 + 0.5) * 10;
  const runeGlow = 0.6 + 0.4 * Math.sin(gameTime * 0.008);

  const r = radius;

  // Color palette
  const bodyCol = flash ? '#ffffff' : '#1a0033';
  const armorCol = flash ? '#ffeeaa' : '#2a1a4a';
  const armorHighlight = flash ? '#ffffff' : '#4a2a7a';
  const crownCol = flash ? '#ffffff' : '#cc9900';
  const crownGlow = flash ? '#ffffff' : '#ffdd44';
  const runeCol = flash ? '#ffffff' : `rgba(180,60,255,${runeGlow})`;
  const eyeGlow = flash ? '#ffffff' : '#ff3300';
  const auraCol = flash ? 'rgba(255,220,255,0.18)' : 'rgba(120,0,200,0.18)';
  const auraCol2 = flash ? 'rgba(255,200,255,0.10)' : 'rgba(80,0,160,0.12)';
  const wingCol = flash ? '#ffccff' : '#0d001a';
  const wingVein = flash ? '#ffffff' : '#6600aa';
  const fistCol = flash ? '#ffeeaa' : '#3a2800';
  const fistArmor = flash ? '#ffffff' : '#7a5500';

  // Precompute wing tip positions
  const wLx = -r * 2.1;
  const wLy = -r * 0.4 - wingFlap;
  const wRx = r * 2.1;
  const wRy = -r * 0.4 - wingFlap;

  return (
    <G x={x} y={y + bob} scale={pulse}>
      {/* Charge aura — bright orange ring when charging */}
      {charging && (
        <Circle cx={0} cy={0} r={r * 2.6} fill="rgba(255,90,0,0.22)"
          stroke="rgba(255,140,0,0.7)" strokeWidth={r * 0.13} />
      )}
      {/* Dark pulsing aura rings */}
      <Circle cx={0} cy={0} r={r * 1.9} fill={charging ? 'rgba(255,80,0,0.20)' : auraCol2} />
      <Circle cx={0} cy={0} r={r * 1.55} fill={charging ? 'rgba(255,60,0,0.14)' : auraCol} />

      {/* Bat wings — left */}
      <Path
        d={`M ${-r * 0.45} ${-r * 0.1}
            L ${wLx} ${wLy}
            L ${wLx + r * 0.45} ${r * 0.7}
            L ${-r * 0.55} ${r * 0.55}
            Z`}
        fill={wingCol} opacity={0.93}
      />
      {/* Wing membrane segments left */}
      <Path
        d={`M ${-r * 0.45} ${-r * 0.1}
            L ${wLx * 0.7} ${wLy * 0.8 + wingFlap2}
            L ${-r * 0.55} ${r * 0.55}
            Z`}
        fill={wingVein} opacity={0.18}
      />
      <Line x1={-r * 0.45} y1={-r * 0.1} x2={wLx} y2={wLy} stroke={wingVein} strokeWidth={r * 0.06} opacity={0.6} />
      <Line x1={-r * 0.45} y1={-r * 0.1} x2={wLx * 0.6} y2={wLy * 0.55 + wingFlap2 * 0.5} stroke={wingVein} strokeWidth={r * 0.04} opacity={0.45} />
      <Line x1={-r * 0.45} y1={-r * 0.1} x2={wLx * 0.3} y2={r * 0.4} stroke={wingVein} strokeWidth={r * 0.03} opacity={0.35} />

      {/* Bat wings — right */}
      <Path
        d={`M ${r * 0.45} ${-r * 0.1}
            L ${wRx} ${wRy}
            L ${wRx - r * 0.45} ${r * 0.7}
            L ${r * 0.55} ${r * 0.55}
            Z`}
        fill={wingCol} opacity={0.93}
      />
      <Path
        d={`M ${r * 0.45} ${-r * 0.1}
            L ${wRx * 0.7} ${wRy * 0.8 + wingFlap2}
            L ${r * 0.55} ${r * 0.55}
            Z`}
        fill={wingVein} opacity={0.18}
      />
      <Line x1={r * 0.45} y1={-r * 0.1} x2={wRx} y2={wRy} stroke={wingVein} strokeWidth={r * 0.06} opacity={0.6} />
      <Line x1={r * 0.45} y1={-r * 0.1} x2={wRx * 0.6} y2={wRy * 0.55 + wingFlap2 * 0.5} stroke={wingVein} strokeWidth={r * 0.04} opacity={0.45} />
      <Line x1={r * 0.45} y1={-r * 0.1} x2={wRx * 0.3} y2={r * 0.4} stroke={wingVein} strokeWidth={r * 0.03} opacity={0.35} />

      {/* Ground shadow */}
      <Ellipse cx={0} cy={r * 1.05} rx={r * 0.75} ry={r * 0.2} fill="rgba(0,0,0,0.55)" />

      {/* Body torso — dark armored */}
      <Ellipse cx={0} cy={r * 0.2} rx={r * 0.65} ry={r * 0.78} fill={bodyCol} />

      {/* Chest armor plates */}
      <Path
        d={`M ${-r * 0.55} ${-r * 0.1} L ${-r * 0.3} ${-r * 0.55} L 0 ${-r * 0.45} L ${r * 0.3} ${-r * 0.55} L ${r * 0.55} ${-r * 0.1} L 0 ${r * 0.15} Z`}
        fill={armorCol}
      />
      <Path
        d={`M ${-r * 0.42} ${-r * 0.08} L ${-r * 0.22} ${-r * 0.48} L 0 ${-r * 0.4} L ${r * 0.22} ${-r * 0.48} L ${r * 0.42} ${-r * 0.08} L 0 ${r * 0.08} Z`}
        fill={armorHighlight} opacity={0.7}
      />

      {/* Runic markings on chest */}
      <Path d={`M 0 ${-r * 0.3} L ${-r * 0.18} ${-r * 0.1} L ${r * 0.18} ${-r * 0.1} Z`} fill={runeCol} opacity={0.9} />
      <Line x1={0} y1={-r * 0.3} x2={0} y2={r * 0.08} stroke={runeCol} strokeWidth={r * 0.04} opacity={0.85} />
      <Line x1={-r * 0.18} y1={-r * 0.1} x2={r * 0.18} y2={-r * 0.1} stroke={runeCol} strokeWidth={r * 0.035} opacity={0.8} />
      {/* Side runes */}
      <Path d={`M ${-r * 0.48} ${r * 0.1} L ${-r * 0.38} ${-r * 0.05} L ${-r * 0.28} ${r * 0.1} Z`} fill={runeCol} opacity={0.7} />
      <Path d={`M ${r * 0.28} ${r * 0.1} L ${r * 0.38} ${-r * 0.05} L ${r * 0.48} ${r * 0.1} Z`} fill={runeCol} opacity={0.7} />

      {/* Shoulder pauldrons */}
      <Ellipse cx={-r * 0.78} cy={-r * 0.05} rx={r * 0.26} ry={r * 0.2} fill={armorCol} />
      <Ellipse cx={-r * 0.78} cy={-r * 0.08} rx={r * 0.18} ry={r * 0.13} fill={armorHighlight} opacity={0.6} />
      <Ellipse cx={r * 0.78} cy={-r * 0.05} rx={r * 0.26} ry={r * 0.2} fill={armorCol} />
      <Ellipse cx={r * 0.78} cy={-r * 0.08} rx={r * 0.18} ry={r * 0.13} fill={armorHighlight} opacity={0.6} />

      {/* Arms */}
      <Ellipse cx={-r * 0.82} cy={r * 0.35} rx={r * 0.2} ry={r * 0.35} fill={bodyCol} />
      <Ellipse cx={r * 0.82} cy={r * 0.35} rx={r * 0.2} ry={r * 0.35} fill={bodyCol} />

      {/* Glowing fist weapons */}
      <Rect x={-r * 0.97} y={r * 0.58} width={r * 0.34} height={r * 0.3} rx={r * 0.06} fill={fistCol} />
      <Rect x={-r * 0.94} y={r * 0.56} width={r * 0.28} height={r * 0.12} rx={r * 0.04} fill={fistArmor} />
      <Rect x={-r * 0.91} y={r * 0.62} width={r * 0.22} height={r * 0.06} rx={r * 0.03} fill={runeCol} opacity={0.9} />
      <Rect x={r * 0.63} y={r * 0.58} width={r * 0.34} height={r * 0.3} rx={r * 0.06} fill={fistCol} />
      <Rect x={r * 0.66} y={r * 0.56} width={r * 0.28} height={r * 0.12} rx={r * 0.04} fill={fistArmor} />
      <Rect x={r * 0.69} y={r * 0.62} width={r * 0.22} height={r * 0.06} rx={r * 0.03} fill={runeCol} opacity={0.9} />

      {/* Head */}
      <Ellipse cx={0} cy={-r * 0.72} rx={r * 0.5} ry={r * 0.46} fill={bodyCol} />
      {/* Face armor */}
      <Ellipse cx={0} cy={-r * 0.74} rx={r * 0.38} ry={r * 0.32} fill={armorCol} opacity={0.85} />

      {/* Crown of horns */}
      {/* Outer horns */}
      <Path d={`M ${-r * 0.44} ${-r * 1.0} L ${-r * 0.52} ${-r * 1.52} L ${-r * 0.3} ${-r * 1.0} Z`} fill={crownCol} />
      <Path d={`M ${r * 0.3} ${-r * 1.0} L ${r * 0.52} ${-r * 1.52} L ${r * 0.44} ${-r * 1.0} Z`} fill={crownCol} />
      {/* Middle horns */}
      <Path d={`M ${-r * 0.2} ${-r * 1.02} L ${-r * 0.22} ${-r * 1.62} L ${r * 0.0} ${-r * 1.0} Z`} fill={crownCol} />
      <Path d={`M ${0} ${-r * 1.0} L ${r * 0.22} ${-r * 1.62} L ${r * 0.2} ${-r * 1.02} Z`} fill={crownCol} />
      {/* Crown base band */}
      <Rect x={-r * 0.5} y={-r * 1.08} width={r} height={r * 0.18} rx={r * 0.04} fill={crownCol} />
      <Rect x={-r * 0.5} y={-r * 1.08} width={r} height={r * 0.07} rx={r * 0.04} fill={crownGlow} opacity={0.7} />
      {/* Crown gem */}
      <Ellipse cx={0} cy={-r * 1.02} rx={r * 0.11} ry={r * 0.09} fill={runeCol} opacity={runeGlow} />
      <Ellipse cx={0} cy={-r * 1.02} rx={r * 0.06} ry={r * 0.05} fill="#ffffff" opacity={0.9} />

      {/* Eyes — glowing red */}
      <Ellipse cx={-r * 0.2} cy={-r * 0.74} rx={r * 0.13} ry={r * 0.1} fill={eyeGlow} opacity={0.95} />
      <Ellipse cx={r * 0.2} cy={-r * 0.74} rx={r * 0.13} ry={r * 0.1} fill={eyeGlow} opacity={0.95} />
      <Ellipse cx={-r * 0.2} cy={-r * 0.74} rx={r * 0.07} ry={r * 0.06} fill="#ff8800" opacity={0.9} />
      <Ellipse cx={r * 0.2} cy={-r * 0.74} rx={r * 0.07} ry={r * 0.06} fill="#ff8800" opacity={0.9} />
      <Ellipse cx={-r * 0.2} cy={-r * 0.74} rx={r * 0.03} ry={r * 0.03} fill="#ffffff" opacity={1} />
      <Ellipse cx={r * 0.2} cy={-r * 0.74} rx={r * 0.03} ry={r * 0.03} fill="#ffffff" opacity={1} />

      {/* Mouth slash */}
      <Path d={`M ${-r * 0.22} ${-r * 0.54} Q 0 ${-r * 0.46} ${r * 0.22} ${-r * 0.54}`} fill="none" stroke="#ff2200" strokeWidth={r * 0.04} opacity={0.8} />
      <Line x1={-r * 0.12} y1={-r * 0.52} x2={-r * 0.06} y2={-r * 0.45} stroke="#ff2200" strokeWidth={r * 0.035} opacity={0.7} />
      <Line x1={r * 0.06} y1={-r * 0.45} x2={r * 0.12} y2={-r * 0.52} stroke="#ff2200" strokeWidth={r * 0.035} opacity={0.7} />
    </G>
  );
}

function EnemySprite({
  x, y, hp, maxHp, type, flash, radius, gameTime, charging,
}: {
  x: number; y: number; hp: number; maxHp: number;
  type: string; flash: boolean; radius: number; gameTime: number; charging?: boolean;
}) {
  const hpR = hp / maxHp;

  const sprite = type === 'skeleton'
    ? <SkeletonSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'demon'
    ? <DemonSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'boss'
    ? <BossSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} charging={charging} />
    : <GoblinSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />;

  return (
    <G x={x} y={y}>
      {sprite}
      {hpR < 0.99 && (
        <G y={-radius * 1.25}>
          <Rect x={-radius * 0.7} y={0} width={radius * 1.4} height={6} fill="#0a1a0a" rx={3} />
          <Rect x={-radius * 0.7} y={0} width={radius * 1.4 * hpR} height={6}
            fill={hpR > 0.5 ? '#33ee44' : hpR > 0.25 ? '#ffcc00' : '#ff2244'} rx={3} />
          <Rect x={-radius * 0.7} y={0} width={radius * 1.4} height={6}
            fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={1} rx={3} />
        </G>
      )}
    </G>
  );
}

// --- Projectile Sprites ---

function ChakramSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const rot = (age * 0.01) % (Math.PI * 2);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={20} fill="rgba(0,238,255,0.15)" />
      <Circle cx={0} cy={0} r={18} fill="none" stroke="#00eeff" strokeWidth={3.5} />
      <Circle cx={0} cy={0} r={12} fill="none" stroke="#88ffff" strokeWidth={2} opacity={0.7} />
      <Line x1={cos * -16} y1={sin * -16} x2={cos * 16} y2={sin * 16} stroke="#00eeff" strokeWidth={3} strokeLinecap="round" />
      <Line x1={sin * -16} y1={cos * -16} x2={sin * 16} y2={cos * 16} stroke="#00eeff" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={0} cy={0} r={5} fill="#00eeff" />
      <Circle cx={0} cy={0} r={3} fill="#ffffff" opacity={0.9} />
    </G>
  );
}

function BoomerangSprite({ x, y, velX, velY }: { x: number; y: number; velX: number; velY: number }) {
  const rotDeg = (Math.atan2(velY, velX) * 180) / Math.PI;
  return (
    <G x={x} y={y} rotation={rotDeg} origin="0,0">
      <Circle cx={0} cy={0} r={14} fill="rgba(170,68,255,0.2)" />
      <Path d={`M -17 2 Q -2 -16 17 2 Q 10 14 0 8 Q -10 14 -17 2 Z`} fill="#aa44ff" />
      <Path d={`M -13 2 Q -2 -10 13 2 Q 8 10 0 6 Q -8 10 -13 2 Z`} fill="#cc88ff" opacity={0.7} />
      <Circle cx={0} cy={2} r={5} fill="#dd99ff" />
      <Circle cx={0} cy={2} r={3} fill="#ffffff" opacity={0.85} />
      <Circle cx={-8} cy={-4} r={2} fill="#eebbff" opacity={0.7} />
      <Circle cx={8} cy={-4} r={2} fill="#eebbff" opacity={0.7} />
    </G>
  );
}

function WithdrawSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const pulse = 0.75 + 0.25 * Math.sin(age * 0.012);
  const rot1 = (age * 0.008) % (Math.PI * 2);
  const rot2 = (-age * 0.006) % (Math.PI * 2);
  const cos1 = Math.cos(rot1);
  const sin1 = Math.sin(rot1);
  const cos2 = Math.cos(rot2);
  const sin2 = Math.sin(rot2);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={22 * pulse} fill="#ff22aa" opacity={0.12} />
      <Circle cx={0} cy={0} r={16 * pulse} fill="#ff22aa" opacity={0.22} />
      <Circle cx={cos1 * 14} cy={sin1 * 14} r={3.5} fill="#ff66cc" opacity={0.9} />
      <Circle cx={-cos1 * 14} cy={-sin1 * 14} r={3.5} fill="#ff66cc" opacity={0.9} />
      <Circle cx={cos2 * 10} cy={sin2 * 10} r={2.5} fill="#ff99dd" opacity={0.8} />
      <Circle cx={-cos2 * 10} cy={-sin2 * 10} r={2.5} fill="#ff99dd" opacity={0.8} />
      <Circle cx={0} cy={0} r={8} fill="#ff22aa" />
      <Circle cx={0} cy={0} r={5} fill="#ff99cc" />
      <Circle cx={0} cy={0} r={2.5} fill="#ffffff" opacity={0.95} />
    </G>
  );
}

function FireballSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const flicker = 0.85 + 0.15 * Math.sin(age * 0.025);
  const flicker2 = 0.8 + 0.2 * Math.sin(age * 0.018 + 1.2);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={22 * flicker} fill="#ff4400" opacity={0.18} />
      <Circle cx={0} cy={0} r={17 * flicker} fill="#ff6600" opacity={0.25} />
      <Path d={`M 0 -16 Q 10 -8 13 0 Q 10 12 0 14 Q -10 12 -13 0 Q -10 -8 0 -16 Z`} fill="#ff6600" scale={flicker} />
      <Circle cx={-3} cy={-3} r={8 * flicker2} fill="#ffcc00" />
      <Circle cx={-2} cy={-4} r={5 * flicker2} fill="#ffee44" />
      <Circle cx={-1} cy={-3} r={3} fill="#ffffff" opacity={0.85} />
      <Circle cx={6} cy={-8} r={2} fill="#ff8800" opacity={flicker * 0.8} />
      <Circle cx={-7} cy={-10} r={1.5} fill="#ffaa00" opacity={flicker * 0.7} />
    </G>
  );
}

function LightningSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const flicker = Math.sin(age * 0.06) > 0 ? 1 : 0.55;
  return (
    <G x={x} y={y} opacity={flicker}>
      <Circle cx={0} cy={0} r={18} fill="#ffee00" opacity={0.18} />
      <Circle cx={0} cy={0} r={13} fill="#ffffaa" opacity={0.28} />
      <Path d={`M 0 -14 L -5 -3 L 2 -1 L -4 12 L 0 9 L 6 0 L -1 -2 L 5 -14 Z`} fill="#ffee00" />
      <Path d={`M 0 -14 L -4 -4 L 2 -2 L -3 10 L 0 8 L 5 0 L -1 -1 L 4 -14 Z`} fill="#ffffff" opacity={0.7} />
      <Circle cx={0} cy={0} r={6} fill="#ffee00" />
      <Circle cx={0} cy={0} r={3.5} fill="#ffffff" opacity={0.95} />
    </G>
  );
}

// --- XP Gems ---
function XpGemSprite({ x, y, value }: { x: number; y: number; value: number }) {
  const col = value >= 5 ? '#dd44ff' : value >= 3 ? '#4488ff' : '#44ee88';
  const innerCol = value >= 5 ? '#ff99ff' : value >= 3 ? '#aaccff' : '#aaffcc';
  return (
    <G x={x} y={y}>
      <Path d={`M 0 -8 L 5 -2 L 5 4 L 0 7 L -5 4 L -5 -2 Z`} fill={col} />
      <Path d={`M 0 -6 L 3 -1 L 3 3 L 0 5 L -3 3 L -3 -1 Z`} fill={innerCol} opacity={0.8} />
      <Circle cx={0} cy={0} r={2} fill="#ffffff" opacity={0.9} />
    </G>
  );
}

export default function GameCanvas({ state, screenW, screenH }: Props) {
  const camera = state.player.pos;
  const age = state.gameTime;

  // Detect movement via velocity — reliable even if walkTime gets stale
  const vel = state.player.vel;
  const isMoving = vel.x * vel.x + vel.y * vel.y > 0.25;

  // Wall-clock walk timer: track when movement started so frame cycles
  // immediately from stride frame 1, independent of game-state updates
  const walkStartRef = useRef<number | null>(null);
  const now = Date.now();
  if (isMoving) {
    if (walkStartRef.current === null) walkStartRef.current = now;
  } else {
    walkStartRef.current = null;
  }
  const spriteFrameIndex = isMoving && walkStartRef.current !== null
    ? WALK_STRIDE_START + (Math.floor((now - walkStartRef.current) / WALK_FRAME_MS) % WALK_STRIDE_COUNT)
    : 0;

  // Sprite frames face LEFT; flip horizontally only when moving right.
  const spriteFlipX = Math.cos(state.player.facing) < 0 ? 1 : -1;

  const mapX = -camera.x + screenW / 2;
  const mapY = -camera.y + screenH / 2;

  // ---------------------------------------------------------------------------
  // Unified depth-sorted entity list: player + enemies + building front-face
  // overlays, all in one pass.
  // Lower Y = further away = drawn first (rendered behind).
  // Higher Y = closer = drawn last (rendered in front).
  // ---------------------------------------------------------------------------
  type DepthItem =
    | { kind: 'player'; depthY: number }
    | { kind: 'enemy'; depthY: number; enemy: typeof state.enemies[number] }
    | { kind: 'building'; depthY: number; building: BuildingDef };

  const playerDepthY = state.player.pos.y;
  const depthItems: DepthItem[] = [];

  depthItems.push({ kind: 'player', depthY: playerDepthY });
  for (const enemy of state.enemies) {
    depthItems.push({ kind: 'enemy', depthY: enemy.pos.y, enemy });
  }
  for (const b of BUILDINGS) {
    depthItems.push({ kind: 'building', depthY: b.baseY, building: b });
  }
  depthItems.sort((a, b) => a.depthY - b.depthY);

  return (
    <View style={[styles.container, { width: screenW, height: screenH }]}>
      <Svg
        width={screenW}
        height={screenH}
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <Defs>
          <RadialGradient id="glow_cyan" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#00eeff" stopOpacity="0.85" />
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
          <RadialGradient id="glow_purple" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#cc88ff" stopOpacity="0.8" />
            <Stop offset="100%" stopColor="#6600cc" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* ISOMETRIC MAP BACKGROUND */}
        <SvgImage
          x={mapX}
          y={mapY}
          width={WORLD_W}
          height={WORLD_H}
          href={MAP_BG}
          preserveAspectRatio="xMidYMid meet"
        />

        {/* GROUND EFFECTS (scorch marks) — always below depth-sorted entities */}
        {state.groundEffects.map(ge => {
          const sc = worldToScreen(ge.pos, camera, screenW, screenH);
          const alpha = ge.life / ge.maxLife;
          return (
            <Ellipse
              key={ge.id}
              cx={sc.x} cy={sc.y}
              rx={ge.size * 0.9} ry={ge.size * 0.45}
              fill="#1a0a00"
              opacity={alpha * 0.55}
            />
          );
        })}

        {/* XP GEMS — always below depth-sorted entities */}
        {state.xpGems.map(gem => {
          const sc = worldToScreen(gem.pos, camera, screenW, screenH);
          return <XpGemSprite key={gem.id} x={sc.x} y={sc.y} value={gem.value} />;
        })}

        {/* PARTICLES — always below depth-sorted entities */}
        {state.particles.map(p => {
          const sc = worldToScreen(p.pos, camera, screenW, screenH);
          const alpha = Math.max(0, p.life / p.maxLife);
          const particleSize = Math.max(1, p.size * alpha);
          return (
            <Rect
              key={p.id}
              x={sc.x - particleSize / 2}
              y={sc.y - particleSize / 2}
              width={particleSize}
              height={particleSize}
              fill={p.color}
              opacity={alpha}
            />
          );
        })}

        {/* BOSS ORBS (radial burst projectiles) — below depth-sorted entities */}
        {state.bossOrbs.map(orb => {
          const sc = worldToScreen(orb.pos, camera, screenW, screenH);
          const alpha = Math.min(1, orb.life / (orb.maxLife * 0.3));
          return (
            <G key={orb.id}>
              <Circle cx={sc.x} cy={sc.y} r={9} fill="#cc44ff" opacity={alpha * 0.35} />
              <Circle cx={sc.x} cy={sc.y} r={6} fill="#ee88ff" opacity={alpha * 0.7} />
              <Circle cx={sc.x} cy={sc.y} r={3} fill="#ffffff" opacity={alpha} />
            </G>
          );
        })}

        {/* PROJECTILES — always below depth-sorted entities */}
        {state.projectiles.map(proj => {
          const sc = worldToScreen(proj.pos, camera, screenW, screenH);
          const projAge = proj.maxLife - proj.life;
          if (proj.weaponType === 'chakram')
            return <ChakramSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'boomerang')
            return <BoomerangSprite key={proj.id} x={sc.x} y={sc.y} velX={proj.vel.x} velY={proj.vel.y} />;
          if (proj.weaponType === 'withdraw')
            return <WithdrawSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'fireball')
            return <FireballSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          return <LightningSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
        })}

        {/* DEPTH-SORTED PASS: player, enemies, and building front-face overlays
            all rendered together in ascending Y order so closer entities (higher Y)
            draw on top of farther entities (lower Y). */}
        {depthItems.map(item => {
          if (item.kind === 'player') {
            return (
              <PlayerSvgSprite
                key="player"
                x={screenW / 2}
                y={screenH / 2}
                frameIndex={spriteFrameIndex}
                flipX={spriteFlipX}
                invincible={state.player.invincibleTimer > 0}
              />
            );
          }

          if (item.kind === 'enemy') {
            const enemy = item.enemy;
            const sc = worldToScreen(enemy.pos, camera, screenW, screenH);
            const isTelegraphing = enemy.isBoss && enemy.telegraphColor != null;
            const isCharging = enemy.isBoss && enemy.chargeState === 'charging';
            return (
              <G key={enemy.id}>
                {isTelegraphing && (
                  <Circle
                    cx={sc.x} cy={sc.y}
                    r={enemy.radius * 1.55}
                    fill="none"
                    stroke={enemy.telegraphColor}
                    strokeWidth={3}
                    opacity={0.85}
                  />
                )}
                {isCharging && (
                  <Circle
                    cx={sc.x} cy={sc.y}
                    r={enemy.radius * 1.8}
                    fill={enemy.telegraphColor ?? '#ffdd00'}
                    opacity={0.22}
                  />
                )}
                <EnemySprite
                  x={sc.x} y={sc.y}
                  hp={enemy.hp} maxHp={enemy.maxHp}
                  type={enemy.type}
                  flash={enemy.flashTimer > 0 || isCharging}
                  radius={enemy.radius}
                  gameTime={age}
                />
              </G>
            );
          }

          // kind === 'building': render the building front-face overlay in the
          // depth-sorted SVG pass. Entities with lower Y than baseY draw behind it.
          const b = item.building;
          const sc = worldToScreen({ x: b.x, y: b.baseY }, camera, screenW, screenH);
          return (
            <G key={`bldg_${b.id}`}>
              <Rect
                x={sc.x - b.w / 2}
                y={sc.y - b.frontH}
                width={b.w}
                height={b.frontH}
                fill={b.color}
                rx={2}
              />
              <Rect
                x={sc.x - b.w / 2}
                y={sc.y - b.frontH}
                width={b.w}
                height={b.frontH * 0.18}
                fill={b.roofColor}
                opacity={0.85}
              />
              <Rect
                x={sc.x - b.w / 2 + b.w * 0.1}
                y={sc.y - b.frontH + b.frontH * 0.3}
                width={b.w * 0.22}
                height={b.frontH * 0.45}
                fill="rgba(0,0,0,0.55)"
                rx={2}
              />
              <Rect
                x={sc.x - b.w / 2 + b.w * 0.68}
                y={sc.y - b.frontH + b.frontH * 0.3}
                width={b.w * 0.22}
                height={b.frontH * 0.45}
                fill="rgba(0,0,0,0.55)"
                rx={2}
              />
              <Rect
                x={sc.x - b.w / 2 + b.w * 0.38}
                y={sc.y - b.frontH + b.frontH * 0.35}
                width={b.w * 0.24}
                height={b.frontH * 0.55}
                fill="rgba(0,0,0,0.65)"
                rx={2}
              />
              <Rect
                x={sc.x - b.w / 2}
                y={sc.y - b.frontH}
                width={b.w}
                height={b.frontH}
                fill="none"
                stroke="rgba(0,0,0,0.3)"
                strokeWidth={2}
                rx={2}
              />
            </G>
          );
        })}

        {/* DAMAGE NUMBERS — guaranteed top layer, always above depth-sorted entities */}
        {state.damageNumbers.map(dn => {
          const sc = worldToScreen(dn.pos, camera, screenW, screenH);
          const progress = dn.age / dn.maxAge;
          const sy = sc.y - progress * 55;
          const alpha = 1 - Math.max(0, (progress - 0.5) * 2);
          const fontSize = dn.isCrit ? 22 : 16;
          const scale = dn.isCrit ? (1 + progress * 0.3) : 1;

          return (
            <G key={dn.id} opacity={alpha}>
              <SvgText
                x={sc.x + 2} y={sy + 2}
                fontSize={fontSize * scale}
                fontWeight="bold"
                textAnchor="middle"
                fill="#000000"
                opacity={0.7}
              >
                {dn.isCrit ? `${dn.value}!` : `${dn.value}`}
              </SvgText>
              <SvgText
                x={sc.x} y={sy}
                fontSize={fontSize * scale}
                fontWeight="bold"
                textAnchor="middle"
                fill={dn.isCrit ? '#ff6600' : '#ffffff'}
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
    backgroundColor: '#000000',
  },
});
