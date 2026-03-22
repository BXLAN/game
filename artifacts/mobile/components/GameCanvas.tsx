import React, { useMemo, useRef, useEffect } from 'react';
import { Asset } from 'expo-asset';
import { View, StyleSheet } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Svg, {
  Circle, Rect, G, Ellipse, Line, Defs, RadialGradient, Stop,
  LinearGradient, Text as SvgText, Path, Polygon, Image as SvgImage,
} from 'react-native-svg';

import { GameState, Vec2, EnemyType } from '../types/game';
import { WORLD_W, WORLD_H, WAVE_TYPE_CONFIGS } from '../engine/gameLogic';

const MAP_BG = require('../assets/map_background.jpg');

interface Props {
  state: GameState;
  screenW: number;
  screenH: number;
  characterId?: string;
}

function worldToScreen(worldPos: Vec2, cameraPos: Vec2, screenW: number, screenH: number): Vec2 {
  return {
    x: worldPos.x - cameraPos.x + screenW / 2,
    y: worldPos.y - cameraPos.y + screenH / 2,
  };
}

// Skip rendering entities outside this padded viewport — biggest perf win for SVG
const CULL_PAD = 80;
function isVisible(sc: Vec2, sw: number, sh: number): boolean {
  return sc.x > -CULL_PAD && sc.x < sw + CULL_PAD && sc.y > -CULL_PAD && sc.y < sh + CULL_PAD;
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
const FRAME_DISPLAY_W = 44;
const FRAME_DISPLAY_H = Math.round(FRAME_DISPLAY_W * (FRAME_NATURAL_H / FRAME_NATURAL_W)); // 100

// Frame rate for the walk cycle: one frame every 100 ms = 10 fps
const WALK_FRAME_MS = 100;
// Frames 1–5 are strides; frame 0 is the idle pose shown when still
const WALK_STRIDE_START = 1;
const WALK_STRIDE_COUNT = WALK_FRAMES.length - 1; // 5

// --- Guy character — 8 frames extracted from green-screen sprite sheet (175×384 px each)
const GUY_FRAMES = [
  require('../assets/frames/guy_0.png'),
  require('../assets/frames/guy_1.png'),
  require('../assets/frames/guy_2.png'),
  require('../assets/frames/guy_3.png'),
  require('../assets/frames/guy_4.png'),
  require('../assets/frames/guy_5.png'),
  require('../assets/frames/guy_6.png'),
  require('../assets/frames/guy_7.png'),
] as const;

const GUY_FRAME_DISPLAY_W = 44;
const GUY_FRAME_DISPLAY_H = Math.round(GUY_FRAME_DISPLAY_W * (384 / 175)); // 96
const GUY_STRIDE_COUNT = 7; // frames 1–7 are the walk cycle

// --- Armored Knight — 8 frames extracted from green-screen sprite sheet (~175×381 px each)
const ARMORED_FRAMES = [
  require('../assets/frames/armored_0.png'),
  require('../assets/frames/armored_1.png'),
  require('../assets/frames/armored_2.png'),
  require('../assets/frames/armored_3.png'),
  require('../assets/frames/armored_4.png'),
  require('../assets/frames/armored_5.png'),
  require('../assets/frames/armored_6.png'),
  require('../assets/frames/armored_7.png'),
] as const;

const ARMORED_FRAME_DISPLAY_W = 44;
const ARMORED_FRAME_DISPLAY_H = Math.round(ARMORED_FRAME_DISPLAY_W * (381 / 175)); // 96
const ARMORED_STRIDE_COUNT = 6; // row-1 frames 1–6 are the step cycle; frame 7 = idle variant

// expo-image handles iOS alpha premultiplication and source-swap correctly:
// no black fringe, no flicker, no caching stale frames.
// transition={null} disables the built-in fade so frame changes are instant.
function PlayerRNSprite({
  screenW, screenH, frameIndex, flipX, invincible,
}: {
  screenW: number; screenH: number;
  frameIndex: number; flipX: number; invincible: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: screenW / 2 - FRAME_DISPLAY_W / 2,
        top: screenH / 2 - FRAME_DISPLAY_H * 0.57,
        opacity: invincible ? 0.45 : 1,
        transform: [{ scaleX: flipX }],
      }}
    >
      <ExpoImage
        source={WALK_FRAMES[frameIndex]}
        contentFit="fill"
        transition={null}
        style={{ width: FRAME_DISPLAY_W, height: FRAME_DISPLAY_H }}
      />
    </View>
  );
}

function PlayerGuySprite({
  screenW, screenH, frameIndex, flipX, invincible,
}: {
  screenW: number; screenH: number;
  frameIndex: number; flipX: number; invincible: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: screenW / 2 - GUY_FRAME_DISPLAY_W / 2,
        top: screenH / 2 - GUY_FRAME_DISPLAY_H * 0.57,
        opacity: invincible ? 0.45 : 1,
        transform: [{ scaleX: flipX }],
      }}
    >
      <ExpoImage
        source={GUY_FRAMES[frameIndex]}
        contentFit="fill"
        transition={null}
        style={{ width: GUY_FRAME_DISPLAY_W, height: GUY_FRAME_DISPLAY_H }}
      />
    </View>
  );
}

function PlayerArmoredSprite({
  screenW, screenH, frameIndex, flipX, invincible,
}: {
  screenW: number; screenH: number;
  frameIndex: number; flipX: number; invincible: boolean;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: screenW / 2 - ARMORED_FRAME_DISPLAY_W / 2,
        top: screenH / 2 - ARMORED_FRAME_DISPLAY_H * 0.57,
        opacity: invincible ? 0.45 : 1,
        transform: [{ scaleX: flipX }],
      }}
    >
      <ExpoImage
        source={ARMORED_FRAMES[frameIndex]}
        contentFit="fill"
        transition={null}
        style={{ width: ARMORED_FRAME_DISPLAY_W, height: ARMORED_FRAME_DISPLAY_H }}
      />
    </View>
  );
}

// --- Enemy Sprites (distinct top-down pixel art monsters) ---

function GoblinSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.009) * 2;
  const bodyCol = flash ? '#ffffff' : '#44bb22';
  const darkCol = flash ? '#ccffcc' : '#1e6600';
  const skinCol = flash ? '#ddffdd' : '#33aa11';
  const eyeCol = flash ? '#ffffff' : '#ffee00';

  return (
    <G x={x} y={y + bob}>
      {/* Shadow */}
      <Ellipse cx={0} cy={radius * 0.72} rx={radius * 0.65} ry={radius * 0.2} fill="rgba(0,0,0,0.4)" />
      {/* Body */}
      <Ellipse cx={0} cy={radius * 0.05} rx={radius * 0.52} ry={radius * 0.62} fill={bodyCol} />
      {/* Belly */}
      <Ellipse cx={0} cy={radius * 0.18} rx={radius * 0.33} ry={radius * 0.38} fill={skinCol} opacity={0.85} />
      {/* Arms */}
      <Ellipse cx={-radius * 0.62} cy={radius * 0.05} rx={radius * 0.18} ry={radius * 0.3} fill={bodyCol} />
      <Ellipse cx={radius * 0.62} cy={radius * 0.05} rx={radius * 0.18} ry={radius * 0.3} fill={bodyCol} />
      {/* Knuckle bumps left */}
      <Circle cx={-radius * 0.7} cy={radius * 0.22} r={radius * 0.1} fill={bodyCol} />
      <Circle cx={-radius * 0.58} cy={radius * 0.26} r={radius * 0.1} fill={bodyCol} />
      {/* Crude serrated knife (right side) */}
      <Rect x={radius * 0.56} y={-radius * 0.85} width={radius * 0.11} height={radius * 0.7} fill="#7a5533" rx={2} />
      <Path d={`M ${radius * 0.67} ${-radius * 0.82} L ${radius * 0.9} ${-radius * 0.68} L ${radius * 0.67} ${-radius * 0.55} L ${radius * 0.84} ${-radius * 0.44} L ${radius * 0.67} ${-radius * 0.32} L ${radius * 0.67} ${-radius * 0.82} Z`} fill="#9a9a9a" />
      <Path d={`M ${radius * 0.67} ${-radius * 0.82} L ${radius * 0.78} ${-radius * 0.74} L ${radius * 0.67} ${-radius * 0.55}`} fill="#cccccc" opacity={0.6} />
      {/* Head */}
      <Ellipse cx={0} cy={-radius * 0.58} rx={radius * 0.48} ry={radius * 0.44} fill={bodyCol} />
      {/* Big pointed ears */}
      <Path d={`M ${-radius * 0.44} ${-radius * 0.68} L ${-radius * 0.78} ${-radius * 1.02} L ${-radius * 0.28} ${-radius * 0.6}`} fill={bodyCol} />
      <Path d={`M ${-radius * 0.44} ${-radius * 0.68} L ${-radius * 0.64} ${-radius * 0.95} L ${-radius * 0.3} ${-radius * 0.65}`} fill={skinCol} opacity={0.7} />
      <Path d={`M ${radius * 0.44} ${-radius * 0.68} L ${radius * 0.78} ${-radius * 1.02} L ${radius * 0.28} ${-radius * 0.6}`} fill={bodyCol} />
      <Path d={`M ${radius * 0.44} ${-radius * 0.68} L ${radius * 0.64} ${-radius * 0.95} L ${radius * 0.3} ${-radius * 0.65}`} fill={skinCol} opacity={0.7} />
      {/* Eyes */}
      <Ellipse cx={-radius * 0.2} cy={-radius * 0.64} rx={radius * 0.14} ry={radius * 0.14} fill={eyeCol} />
      <Ellipse cx={radius * 0.2} cy={-radius * 0.64} rx={radius * 0.14} ry={radius * 0.14} fill={eyeCol} />
      <Circle cx={-radius * 0.2} cy={-radius * 0.64} r={radius * 0.07} fill="#111" />
      <Circle cx={radius * 0.2} cy={-radius * 0.64} r={radius * 0.07} fill="#111" />
      {/* Scowling brow ridge */}
      <Path d={`M ${-radius * 0.34} ${-radius * 0.78} Q ${-radius * 0.2} ${-radius * 0.85} ${-radius * 0.06} ${-radius * 0.8}`} fill="none" stroke={darkCol} strokeWidth={radius * 0.1} strokeLinecap="round" />
      <Path d={`M ${radius * 0.06} ${-radius * 0.8} Q ${radius * 0.2} ${-radius * 0.85} ${radius * 0.34} ${-radius * 0.78}`} fill="none" stroke={darkCol} strokeWidth={radius * 0.1} strokeLinecap="round" />
      {/* Toothy grin */}
      <Path d={`M ${-radius * 0.22} ${-radius * 0.42} Q 0 ${-radius * 0.32} ${radius * 0.22} ${-radius * 0.42}`} fill="none" stroke={darkCol} strokeWidth={radius * 0.09} strokeLinecap="round" />
      <Rect x={-radius * 0.16} y={-radius * 0.46} width={radius * 0.09} height={radius * 0.09} fill="#fff" rx={1} />
      <Rect x={radius * 0.07} y={-radius * 0.46} width={radius * 0.09} height={radius * 0.09} fill="#fff" rx={1} />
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

function BossSprite({ x, y, flash, radius, gameTime, charging, tintColor }: { x: number; y: number; flash: boolean; radius: number; gameTime: number; charging?: boolean; tintColor?: string }) {
  const pulse = 0.96 + 0.04 * Math.sin(gameTime * 0.005);
  const bob = Math.sin(gameTime * 0.004) * 5;
  const wingFlap = Math.sin(gameTime * 0.012) * 18;
  const wingFlap2 = Math.sin(gameTime * 0.012 + 0.5) * 10;
  const runeGlow = 0.6 + 0.4 * Math.sin(gameTime * 0.008);

  const r = radius;
  // Tint: blend variant color into boss's default dark theme
  const baseTint = tintColor ?? '#1a0033';

  // Color palette
  const bodyCol = flash ? '#ffffff' : baseTint;
  const armorCol = flash ? '#ffeeaa' : '#2a1a4a';
  const armorHighlight = flash ? '#ffffff' : '#4a2a7a';
  const crownCol = flash ? '#ffffff' : '#cc9900';
  const crownGlow = flash ? '#ffffff' : '#ffdd44';
  const runeCol = flash ? '#ffffff' : `rgba(180,60,255,${runeGlow})`;
  const eyeGlow = flash ? '#ffffff' : '#ff3300';
  const auraCol = flash ? 'rgba(255,220,255,0.18)' : `rgba(120,0,200,0.18)`;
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

function ShamanSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.008) * 2;
  const pulse = 0.7 + 0.3 * Math.sin(gameTime * 0.012);
  const bodyCol = flash ? '#ffffff' : '#882acc';
  const darkCol = flash ? '#ddaaff' : '#551188';
  const glowCol = flash ? '#ffffff' : '#dd88ff';

  return (
    <G x={x} y={y + bob}>
      {/* Aura glow */}
      <Circle cx={0} cy={0} r={radius * 1.3} fill={`rgba(170,68,255,${0.15 * pulse})`} />
      <Ellipse cx={0} cy={radius * 0.7} rx={radius * 0.65} ry={radius * 0.2} fill="rgba(0,0,0,0.4)" />
      <Ellipse cx={0} cy={0} rx={radius * 0.55} ry={radius * 0.65} fill={bodyCol} />
      <Ellipse cx={0} cy={radius * 0.15} rx={radius * 0.35} ry={radius * 0.4} fill={darkCol} opacity={0.7} />
      {/* Staff */}
      <Rect x={radius * 0.5} y={-radius * 1.1} width={radius * 0.12} height={radius * 1.6} fill="#7a4a2a" rx={2} />
      <Circle cx={radius * 0.56} cy={-radius * 1.15} r={radius * 0.22} fill={glowCol} opacity={pulse} />
      <Circle cx={radius * 0.56} cy={-radius * 1.15} r={radius * 0.12} fill="#ffffff" opacity={0.9} />
      {/* Head */}
      <Ellipse cx={0} cy={-radius * 0.55} rx={radius * 0.48} ry={radius * 0.42} fill={bodyCol} />
      {/* Hood */}
      <Path d={`M ${-radius * 0.55} ${-radius * 0.5} Q 0 ${-radius * 1.2} ${radius * 0.55} ${-radius * 0.5} Z`} fill={darkCol} opacity={0.85} />
      {/* Eyes */}
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.58} rx={radius * 0.1} ry={radius * 0.11} fill={glowCol} opacity={0.95} />
      <Ellipse cx={radius * 0.18} cy={-radius * 0.58} rx={radius * 0.1} ry={radius * 0.11} fill={glowCol} opacity={0.95} />
      {/* Rune marks */}
      <Path d={`M ${-radius * 0.2} ${-radius * 0.05} L 0 ${-radius * 0.25} L ${radius * 0.2} ${-radius * 0.05} Z`} fill={glowCol} opacity={0.5 * pulse} />
    </G>
  );
}

function ExploderSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.013) * 1.5;
  const pulse = 0.75 + 0.25 * Math.sin(gameTime * 0.022);
  const pulseFast = 0.6 + 0.4 * Math.sin(gameTime * 0.035);
  const skinCol = flash ? '#ffffff' : '#d4834a';
  const crackCol = flash ? '#ffee88' : '#ff5500';
  const glowCol = flash ? '#ffffff' : '#ff8800';
  const eyeGlow = flash ? '#ffffff' : '#ffaa00';

  return (
    <G x={x} y={y + bob}>
      {/* Outer glow aura — pulsing warning */}
      <Circle cx={0} cy={radius * 0.1} r={radius * 1.05 * pulse} fill={crackCol} opacity={0.18 * pulse} />
      {/* Shadow */}
      <Ellipse cx={0} cy={radius * 0.82} rx={radius * 0.62} ry={radius * 0.19} fill="rgba(0,0,0,0.4)" />
      {/* Bloated round body */}
      <Circle cx={0} cy={radius * 0.1} r={radius * 0.72} fill={skinCol} />
      {/* Body shading – darker underside */}
      <Ellipse cx={0} cy={radius * 0.35} rx={radius * 0.55} ry={radius * 0.38} fill="rgba(0,0,0,0.15)" />
      {/* Glowing crack network */}
      <Path d={`M 0 ${-radius * 0.5} L ${-radius * 0.18} ${-radius * 0.1} L ${radius * 0.08} ${radius * 0.05} L ${-radius * 0.12} ${radius * 0.38} L 0 ${radius * 0.55}`}
        fill="none" stroke={crackCol} strokeWidth={radius * 0.09} strokeLinecap="round" opacity={0.85 * pulseFast} />
      <Path d={`M ${radius * 0.08} ${radius * 0.05} L ${radius * 0.32} ${radius * 0.28} L ${radius * 0.18} ${radius * 0.55}`}
        fill="none" stroke={crackCol} strokeWidth={radius * 0.06} strokeLinecap="round" opacity={0.7 * pulseFast} />
      <Path d={`M ${-radius * 0.18} ${-radius * 0.1} L ${-radius * 0.42} ${radius * 0.15}`}
        fill="none" stroke={crackCol} strokeWidth={radius * 0.06} strokeLinecap="round" opacity={0.65 * pulseFast} />
      {/* Inner glow at crack center */}
      <Circle cx={0} cy={radius * 0.05} r={radius * 0.25 * pulse} fill={glowCol} opacity={0.55 * pulse} />
      <Circle cx={0} cy={radius * 0.05} r={radius * 0.12} fill="#ffffff" opacity={0.35 * pulseFast} />
      {/* Arms — stubby */}
      <Ellipse cx={-radius * 0.7} cy={radius * 0.0} rx={radius * 0.18} ry={radius * 0.26} fill={skinCol} />
      <Ellipse cx={radius * 0.7} cy={radius * 0.0} rx={radius * 0.18} ry={radius * 0.26} fill={skinCol} />
      {/* Head — round and large */}
      <Circle cx={0} cy={-radius * 0.75} r={radius * 0.44} fill={skinCol} />
      {/* Head crack */}
      <Path d={`M ${-radius * 0.1} ${-radius * 1.1} L 0 ${-radius * 0.85} L ${radius * 0.1} ${-radius * 0.65}`}
        fill="none" stroke={crackCol} strokeWidth={radius * 0.06} strokeLinecap="round" opacity={0.75 * pulseFast} />
      {/* Eyes — wide and glowing */}
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.78} rx={radius * 0.14} ry={radius * 0.15} fill="#111" />
      <Ellipse cx={radius * 0.18} cy={-radius * 0.78} rx={radius * 0.14} ry={radius * 0.15} fill="#111" />
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.78} rx={radius * 0.09} ry={radius * 0.1} fill={eyeGlow} opacity={pulseFast} />
      <Ellipse cx={radius * 0.18} cy={-radius * 0.78} rx={radius * 0.09} ry={radius * 0.1} fill={eyeGlow} opacity={pulseFast} />
      {/* Grimacing mouth */}
      <Path d={`M ${-radius * 0.2} ${-radius * 0.56} Q 0 ${-radius * 0.48} ${radius * 0.2} ${-radius * 0.56}`}
        fill="none" stroke={crackCol} strokeWidth={radius * 0.08} strokeLinecap="round" opacity={0.85} />
    </G>
  );
}

function OrcSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.006) * 2;
  const bodyCol = flash ? '#ffffff' : '#5a8a2a';
  const armorCol = flash ? '#ffddaa' : '#7a5028';
  const armorHi = flash ? '#ffffff' : '#aa7840';
  const skinDark = flash ? '#ddffdd' : '#3a5c18';
  const eyeCol = flash ? '#ffffff' : '#ff2200';
  const tuskCol = flash ? '#ffffee' : '#e8e8c0';

  return (
    <G x={x} y={y + bob}>
      {/* Shadow */}
      <Ellipse cx={0} cy={radius * 0.88} rx={radius * 0.78} ry={radius * 0.22} fill="rgba(0,0,0,0.4)" />
      {/* Body — wide and stocky */}
      <Ellipse cx={0} cy={radius * 0.12} rx={radius * 0.7} ry={radius * 0.76} fill={bodyCol} />
      {/* Chest armor plate */}
      <Path d={`M ${-radius * 0.55} ${-radius * 0.22} L ${-radius * 0.58} ${radius * 0.45} L ${radius * 0.58} ${radius * 0.45} L ${radius * 0.55} ${-radius * 0.22} Z`} fill={armorCol} />
      <Path d={`M 0 ${-radius * 0.22} L ${-radius * 0.44} ${radius * 0.45} M 0 ${-radius * 0.22} L ${radius * 0.44} ${radius * 0.45}`} stroke={armorHi} strokeWidth={radius * 0.06} opacity={0.7} />
      {/* Rivets on armor */}
      <Circle cx={-radius * 0.38} cy={-radius * 0.04} r={radius * 0.05} fill={armorHi} opacity={0.8} />
      <Circle cx={radius * 0.38} cy={-radius * 0.04} r={radius * 0.05} fill={armorHi} opacity={0.8} />
      {/* Shoulder pads */}
      <Ellipse cx={-radius * 0.78} cy={-radius * 0.1} rx={radius * 0.32} ry={radius * 0.22} fill={armorCol} />
      <Ellipse cx={-radius * 0.78} cy={-radius * 0.14} rx={radius * 0.2} ry={radius * 0.14} fill={armorHi} opacity={0.55} />
      <Ellipse cx={radius * 0.78} cy={-radius * 0.1} rx={radius * 0.32} ry={radius * 0.22} fill={armorCol} />
      <Ellipse cx={radius * 0.78} cy={-radius * 0.14} rx={radius * 0.2} ry={radius * 0.14} fill={armorHi} opacity={0.55} />
      {/* Arms — thick */}
      <Ellipse cx={-radius * 0.76} cy={radius * 0.32} rx={radius * 0.24} ry={radius * 0.36} fill={bodyCol} />
      <Ellipse cx={radius * 0.76} cy={radius * 0.32} rx={radius * 0.24} ry={radius * 0.36} fill={bodyCol} />
      {/* Fists */}
      <Circle cx={-radius * 0.76} cy={radius * 0.68} r={radius * 0.22} fill={bodyCol} />
      <Circle cx={radius * 0.76} cy={radius * 0.68} r={radius * 0.22} fill={bodyCol} />
      {/* Axe — right hand */}
      <Rect x={radius * 0.62} y={-radius * 0.28} width={radius * 0.1} height={radius * 1.1} fill="#4a3018" rx={3} />
      <Path d={`M ${radius * 0.72} ${-radius * 0.26} L ${radius * 1.12} ${-radius * 0.5} L ${radius * 1.15} ${radius * 0.12} L ${radius * 0.72} ${radius * 0.06} Z`} fill={armorCol} />
      <Path d={`M ${radius * 0.72} ${-radius * 0.24} L ${radius * 1.06} ${-radius * 0.44} L ${radius * 1.06} ${radius * 0.0}`} fill={armorHi} opacity={0.45} />
      {/* Head — wide with brow ridge */}
      <Ellipse cx={0} cy={-radius * 0.72} rx={radius * 0.56} ry={radius * 0.5} fill={bodyCol} />
      {/* Brow ridge */}
      <Path d={`M ${-radius * 0.52} ${-radius * 0.84} Q 0 ${-radius * 1.06} ${radius * 0.52} ${-radius * 0.84}`} fill={skinDark} opacity={0.7} />
      {/* Face */}
      <Ellipse cx={0} cy={-radius * 0.64} rx={radius * 0.4} ry={radius * 0.3} fill={skinDark} opacity={0.5} />
      {/* Eyes — deep-set, glowing red */}
      <Ellipse cx={-radius * 0.22} cy={-radius * 0.74} rx={radius * 0.14} ry={radius * 0.11} fill="#110000" />
      <Ellipse cx={radius * 0.22} cy={-radius * 0.74} rx={radius * 0.14} ry={radius * 0.11} fill="#110000" />
      <Ellipse cx={-radius * 0.22} cy={-radius * 0.74} rx={radius * 0.08} ry={radius * 0.07} fill={eyeCol} opacity={0.9} />
      <Ellipse cx={radius * 0.22} cy={-radius * 0.74} rx={radius * 0.08} ry={radius * 0.07} fill={eyeCol} opacity={0.9} />
      {/* Flat wide nose */}
      <Ellipse cx={0} cy={-radius * 0.6} rx={radius * 0.12} ry={radius * 0.08} fill={skinDark} opacity={0.8} />
      <Circle cx={-radius * 0.07} cy={-radius * 0.6} r={radius * 0.05} fill="#221100" opacity={0.7} />
      <Circle cx={radius * 0.07} cy={-radius * 0.6} r={radius * 0.05} fill="#221100" opacity={0.7} />
      {/* Jutting lower jaw with tusks */}
      <Path d={`M ${-radius * 0.35} ${-radius * 0.5} Q 0 ${-radius * 0.42} ${radius * 0.35} ${-radius * 0.5}`}
        fill="none" stroke={skinDark} strokeWidth={radius * 0.1} strokeLinecap="round" opacity={0.8} />
      <Path d={`M ${-radius * 0.18} ${-radius * 0.48} L ${-radius * 0.22} ${-radius * 0.28} L ${-radius * 0.1} ${-radius * 0.28} Z`} fill={tuskCol} />
      <Path d={`M ${radius * 0.1} ${-radius * 0.48} L ${radius * 0.1} ${-radius * 0.28} L ${radius * 0.22} ${-radius * 0.28} Z`} fill={tuskCol} />
    </G>
  );
}

function WitchSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const bob = Math.sin(gameTime * 0.009) * 3.5;
  const pulse = 0.7 + 0.3 * Math.sin(gameTime * 0.011);
  const hatCol = flash ? '#ffffff' : '#18082a';
  const robeCol = flash ? '#ddaaff' : '#5a188a';
  const skinCol = flash ? '#ffffff' : '#7aaa60';
  const glowCol = flash ? '#ffffff' : '#bb44ff';
  const rimCol = flash ? '#ffffaa' : '#cc9900';

  return (
    <G x={x} y={y + bob}>
      {/* Floating shadow */}
      <Ellipse cx={0} cy={radius * 1.15} rx={radius * 0.42} ry={radius * 0.11} fill="rgba(0,0,0,0.28)" />
      {/* Broomstick */}
      <Rect x={-radius * 0.85} y={radius * 0.52} width={radius * 1.7} height={radius * 0.1} fill="#7a5530" rx={3} />
      <Ellipse cx={radius * 0.92} cy={radius * 0.5} rx={radius * 0.17} ry={radius * 0.13} fill="#996622" opacity={0.85} />
      {/* Robe body */}
      <Ellipse cx={0} cy={radius * 0.18} rx={radius * 0.52} ry={radius * 0.65} fill={robeCol} />
      {/* Robe fold (single) */}
      <Path d={`M ${-radius * 0.32} ${-radius * 0.12} Q ${-radius * 0.46} ${radius * 0.32} ${-radius * 0.36} ${radius * 0.72}`}
        fill="none" stroke="#380a60" strokeWidth={radius * 0.07} opacity={0.55} />
      {/* Sleeves */}
      <Ellipse cx={-radius * 0.64} cy={radius * 0.06} rx={radius * 0.18} ry={radius * 0.36} fill={robeCol} />
      <Ellipse cx={radius * 0.64} cy={radius * 0.06} rx={radius * 0.18} ry={radius * 0.36} fill={robeCol} />
      {/* Staff (left) */}
      <Rect x={-radius * 0.7} y={-radius * 1.05} width={radius * 0.1} height={radius * 1.55} fill="#4a3010" rx={2} />
      <Circle cx={-radius * 0.65} cy={-radius * 1.1} r={radius * 0.22} fill={glowCol} opacity={pulse} />
      <Circle cx={-radius * 0.65} cy={-radius * 1.1} r={radius * 0.1} fill="#ffffff" opacity={0.9} />
      {/* Head */}
      <Ellipse cx={0} cy={-radius * 0.52} rx={radius * 0.48} ry={radius * 0.42} fill={skinCol} />
      {/* Nose */}
      <Path d={`M ${-radius * 0.06} ${-radius * 0.54} Q ${radius * 0.06} ${-radius * 0.37} ${radius * 0.2} ${-radius * 0.46}`}
        fill="none" stroke={skinCol} strokeWidth={radius * 0.15} />
      {/* Eyes */}
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.58} rx={radius * 0.12} ry={radius * 0.1} fill="#0a000a" />
      <Ellipse cx={radius * 0.16} cy={-radius * 0.58} rx={radius * 0.12} ry={radius * 0.1} fill="#0a000a" />
      <Ellipse cx={-radius * 0.18} cy={-radius * 0.58} rx={radius * 0.07} ry={radius * 0.07} fill={glowCol} opacity={0.9} />
      <Ellipse cx={radius * 0.16} cy={-radius * 0.58} rx={radius * 0.07} ry={radius * 0.07} fill={glowCol} opacity={0.9} />
      {/* Pointy hat brim */}
      <Ellipse cx={0} cy={-radius * 0.8} rx={radius * 0.65} ry={radius * 0.14} fill={hatCol} />
      <Ellipse cx={0} cy={-radius * 0.8} rx={radius * 0.65} ry={radius * 0.07} fill={rimCol} opacity={0.6} />
      {/* Hat cone */}
      <Path d={`M ${-radius * 0.4} ${-radius * 0.84} Q ${radius * 0.06} ${-radius * 0.88} ${radius * 0.04} ${-radius * 1.88} Q ${-radius * 0.02} ${-radius * 1.9} ${-radius * 0.4} ${-radius * 0.84} Z`} fill={hatCol} />
      {/* Hat band */}
      <Ellipse cx={-radius * 0.14} cy={-radius * 0.98} rx={radius * 0.28} ry={radius * 0.06} fill={rimCol} opacity={0.8} />
    </G>
  );
}

function SpiderSprite({ x, y, flash, radius, gameTime }: { x: number; y: number; flash: boolean; radius: number; gameTime: number }) {
  const skitter = Math.sin(gameTime * 0.028) * 1.2;
  const bodyCol = flash ? '#ffffff' : '#1a0828';
  const legCol = flash ? '#ccbbff' : '#2e1848';
  const eyeCol = flash ? '#ffffff' : '#ff1a00';
  const abdCol = flash ? '#ddddff' : '#0e0418';
  const markCol = flash ? '#ffeeaa' : '#8833ff';

  return (
    <G x={x} y={y + skitter * 0.4}>
      {/* Shadow */}
      <Ellipse cx={0} cy={radius * 0.82} rx={radius * 0.68} ry={radius * 0.16} fill="rgba(0,0,0,0.35)" />
      {/* 8 legs — single segments, no strokeLinecap for performance */}
      <Line x1={0} y1={radius * 0.2} x2={-radius * 1.28} y2={radius * 0.95} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={radius * 0.1} x2={-radius * 1.42} y2={radius * 0.5} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={-radius * 0.05} x2={-radius * 1.4} y2={-radius * 0.18} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={-radius * 0.15} x2={-radius * 1.15} y2={-radius * 0.65} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={radius * 0.2} x2={radius * 1.28} y2={radius * 0.95} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={radius * 0.1} x2={radius * 1.42} y2={radius * 0.5} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={-radius * 0.05} x2={radius * 1.4} y2={-radius * 0.18} stroke={legCol} strokeWidth={radius * 0.09} />
      <Line x1={0} y1={-radius * 0.15} x2={radius * 1.15} y2={-radius * 0.65} stroke={legCol} strokeWidth={radius * 0.09} />
      {/* Abdomen */}
      <Ellipse cx={0} cy={radius * 0.46} rx={radius * 0.46} ry={radius * 0.5} fill={abdCol} />
      <Ellipse cx={0} cy={radius * 0.38} rx={radius * 0.18} ry={radius * 0.12} fill={markCol} opacity={0.65} />
      {/* Cephalothorax */}
      <Ellipse cx={0} cy={-radius * 0.1} rx={radius * 0.37} ry={radius * 0.38} fill={bodyCol} />
      {/* 2 red eyes */}
      <Circle cx={-radius * 0.16} cy={-radius * 0.24} r={radius * 0.1} fill={eyeCol} opacity={0.95} />
      <Circle cx={radius * 0.16} cy={-radius * 0.24} r={radius * 0.1} fill={eyeCol} opacity={0.95} />
    </G>
  );
}

function EnemySprite({
  x, y, hp, maxHp, type, flash, radius, gameTime, charging, speedBoosted, dashing, bossColor,
}: {
  x: number; y: number; hp: number; maxHp: number;
  type: string; flash: boolean; radius: number; gameTime: number; charging?: boolean;
  speedBoosted?: boolean; dashing?: boolean; bossColor?: string;
}) {
  const hpR = hp / maxHp;

  const sprite = type === 'skeleton'
    ? <SkeletonSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'demon'
    ? <DemonSprite x={0} y={0} flash={flash || !!dashing} radius={radius} gameTime={gameTime} />
    : type === 'boss'
    ? <BossSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} charging={charging} tintColor={bossColor} />
    : type === 'shaman'
    ? <ShamanSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'exploder'
    ? <ExploderSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'orc'
    ? <OrcSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'witch'
    ? <WitchSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
    : type === 'spider'
    ? <SpiderSprite x={0} y={0} flash={flash} radius={radius} gameTime={gameTime} />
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

function CrossSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const rot = (age * 0.007) % (Math.PI * 2);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={20} fill="rgba(255,215,0,0.15)" />
      <Line x1={cos * -15} y1={sin * -15} x2={cos * 15} y2={sin * 15} stroke="#ffd700" strokeWidth={5} />
      <Line x1={sin * -15} y1={cos * -15} x2={sin * 15} y2={cos * 15} stroke="#ffd700" strokeWidth={5} />
      <Circle cx={0} cy={0} r={5} fill="#ffd700" />
      <Circle cx={0} cy={0} r={3} fill="#ffffff" opacity={0.9} />
    </G>
  );
}

function FrostSprite({ x, y, velX, velY }: { x: number; y: number; velX: number; velY: number }) {
  const rotDeg = (Math.atan2(velY, velX) * 180) / Math.PI;
  return (
    <G x={x} y={y} rotation={rotDeg} origin="0,0">
      <Circle cx={0} cy={0} r={16} fill="rgba(136,238,255,0.18)" />
      <Path d="M 0 -12 L 7 -6 L 7 6 L 0 12 L -7 6 L -7 -6 Z" fill="#88eeff" opacity={0.85} />
      <Path d="M 0 -8 L 5 -4 L 5 4 L 0 8 L -5 4 L -5 -4 Z" fill="#ccf8ff" opacity={0.6} />
      <Line x1={-11} y1={0} x2={11} y2={0} stroke="#ffffff" strokeWidth={1.5} opacity={0.7} />
      <Line x1={0} y1={-11} x2={0} y2={11} stroke="#ffffff" strokeWidth={1.5} opacity={0.7} />
      <Circle cx={0} cy={0} r={3} fill="#ffffff" opacity={0.9} />
    </G>
  );
}

function GlaiveSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const rot = (age * 0.014) % (Math.PI * 2);
  const rotDeg = (rot * 180) / Math.PI;
  return (
    <G x={x} y={y} rotation={rotDeg} origin="0,0">
      <Circle cx={0} cy={0} r={26} fill="rgba(68,255,136,0.12)" />
      <Circle cx={0} cy={0} r={22} fill="none" stroke="#44ff88" strokeWidth={2.5} opacity={0.5} />
      <Path d="M 0 -20 Q 14 -6 20 0 Q 14 8 0 20 Q -6 8 -10 0 Q -6 -8 0 -20 Z" fill="#44ff88" opacity={0.9} />
      <Path d="M 0 -14 Q 8 -4 12 0 Q 8 5 0 14 Q -3 5 -5 0 Q -3 -4 0 -14 Z" fill="#aaffcc" opacity={0.8} />
      <Circle cx={0} cy={0} r={5} fill="#44ff88" />
      <Circle cx={0} cy={0} r={3} fill="#ffffff" opacity={0.95} />
    </G>
  );
}

function NovaSprite({ x, y, age }: { x: number; y: number; age: number }) {
  const pulse = 0.8 + 0.2 * Math.sin(age * 0.018);
  return (
    <G x={x} y={y}>
      <Circle cx={0} cy={0} r={18 * pulse} fill="#cc44ff" opacity={0.18} />
      <Circle cx={0} cy={0} r={13 * pulse} fill="#cc44ff" opacity={0.28} />
      <Circle cx={0} cy={0} r={8} fill="#cc44ff" />
      <Circle cx={0} cy={0} r={5} fill="#ee88ff" opacity={0.9} />
      <Circle cx={0} cy={0} r={2.5} fill="#ffffff" opacity={0.95} />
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

export default function GameCanvas({ state, screenW, screenH, characterId = 'knight' }: Props) {
  const camera = state.player.pos;
  const age = state.gameTime;

  // Detect movement via velocity — reliable even if walkTime gets stale
  const vel = state.player.vel;
  const isMoving = vel.x * vel.x + vel.y * vel.y > 0.25;

  // walkStartRef: wall-clock time movement began (never reset while moving).
  // lastMovingRef: wall-clock time of last frame where isMoving was true.
  // Using a 150 ms cooldown before reverting to idle so joystick micro-jitter
  // (a single frame dropping below the velocity threshold) doesn't restart the cycle.
  const walkStartRef = useRef<number | null>(null);
  const lastMovingRef = useRef<number>(0);
  const now = Date.now();

  useEffect(() => {
    Asset.loadAsync([...GUY_FRAMES, ...ARMORED_FRAMES]).catch(() => {});
  }, []);

  if (isMoving) {
    if (walkStartRef.current === null) walkStartRef.current = now;
    lastMovingRef.current = now;
  } else if (now - lastMovingRef.current > 150) {
    walkStartRef.current = null;
  }

  const spriteFrameIndex = walkStartRef.current !== null
    ? WALK_STRIDE_START + (Math.floor((now - walkStartRef.current) / WALK_FRAME_MS) % WALK_STRIDE_COUNT)
    : 0;

  const guyFrameIndex = walkStartRef.current !== null
    ? 1 + (Math.floor((now - walkStartRef.current) / WALK_FRAME_MS) % GUY_STRIDE_COUNT)
    : 0;

  const armoredFrameIndex = walkStartRef.current !== null
    ? 1 + (Math.floor((now - walkStartRef.current) / WALK_FRAME_MS) % ARMORED_STRIDE_COUNT)
    : 0;

  // Sprite frames face LEFT; flip horizontally only when moving right.
  const spriteFlipX = Math.cos(state.player.facing) < 0 ? 1 : -1;

  const mapX = -camera.x + screenW / 2;
  const mapY = -camera.y + screenH / 2;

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
          preserveAspectRatio="none"
        />

        {/* GROUND EFFECTS */}
        {state.groundEffects.map(ge => {
          const sc = worldToScreen(ge.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
          const alpha = ge.life / ge.maxLife;
          if (ge.type === 'scorch') {
            return (
              <Ellipse
                key={ge.id}
                cx={sc.x} cy={sc.y}
                rx={ge.size * 0.9} ry={ge.size * 0.45}
                fill="#1a0a00"
                opacity={alpha * 0.55}
              />
            );
          }
          if (ge.type === 'explosion') {
            const expandR = ge.size * (1 - alpha * 0.3);
            return (
              <G key={ge.id}>
                <Circle cx={sc.x} cy={sc.y} r={expandR} fill={ge.color ?? '#ff6600'} opacity={alpha * 0.55} />
                <Circle cx={sc.x} cy={sc.y} r={expandR * 0.55} fill="#ffcc00" opacity={alpha * 0.65} />
                <Circle cx={sc.x} cy={sc.y} r={expandR * 0.25} fill="#ffffff" opacity={alpha * 0.9} />
              </G>
            );
          }
          if (ge.type === 'heal_ripple') {
            const expandR = ge.size * (1.5 - alpha * 0.5);
            return (
              <Circle
                key={ge.id}
                cx={sc.x} cy={sc.y}
                r={expandR}
                fill="none"
                stroke={ge.color ?? '#aa44ff'}
                strokeWidth={3}
                opacity={alpha * 0.7}
              />
            );
          }
          if (ge.type === 'shockwave') {
            const expandR = ge.size * (2 - alpha);
            return (
              <G key={ge.id}>
                <Circle cx={sc.x} cy={sc.y} r={expandR} fill="none" stroke={ge.color ?? '#44bb22'} strokeWidth={4} opacity={alpha * 0.6} />
                <Circle cx={sc.x} cy={sc.y} r={expandR * 0.7} fill="none" stroke={ge.color ?? '#44bb22'} strokeWidth={2} opacity={alpha * 0.35} />
              </G>
            );
          }
          if (ge.type === 'stomp') {
            const expandR = ge.size * (1.5 - alpha * 0.5);
            return (
              <G key={ge.id}>
                <Circle cx={sc.x} cy={sc.y} r={expandR} fill={ge.color ?? '#ff4400'} opacity={alpha * 0.3} />
                <Circle cx={sc.x} cy={sc.y} r={expandR} fill="none" stroke={ge.color ?? '#ff4400'} strokeWidth={5} opacity={alpha * 0.55} />
              </G>
            );
          }
          return null;
        })}

        {/* XP GEMS */}
        {state.xpGems.map(gem => {
          const sc = worldToScreen(gem.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
          return <XpGemSprite key={gem.id} x={sc.x} y={sc.y} value={gem.value} />;
        })}

        {/* PARTICLES */}
        {state.particles.map(p => {
          const sc = worldToScreen(p.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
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

        {/* BOSS ORBS (radial burst projectiles) */}
        {state.bossOrbs.map(orb => {
          const sc = worldToScreen(orb.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
          const alpha = Math.min(1, orb.life / (orb.maxLife * 0.3));
          return (
            <G key={orb.id}>
              <Circle cx={sc.x} cy={sc.y} r={9} fill="#cc44ff" opacity={alpha * 0.35} />
              <Circle cx={sc.x} cy={sc.y} r={6} fill="#ee88ff" opacity={alpha * 0.7} />
              <Circle cx={sc.x} cy={sc.y} r={3} fill="#ffffff" opacity={alpha} />
            </G>
          );
        })}

        {/* PROJECTILES */}
        {state.projectiles.map(proj => {
          const sc = worldToScreen(proj.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
          const projAge = proj.maxLife - proj.life;
          if (proj.weaponType === 'chakram')
            return <ChakramSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'boomerang')
            return <BoomerangSprite key={proj.id} x={sc.x} y={sc.y} velX={proj.vel.x} velY={proj.vel.y} />;
          if (proj.weaponType === 'withdraw')
            return <WithdrawSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'fireball')
            return <FireballSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'cross')
            return <CrossSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'frost')
            return <FrostSprite key={proj.id} x={sc.x} y={sc.y} velX={proj.vel.x} velY={proj.vel.y} />;
          if (proj.weaponType === 'glaive')
            return <GlaiveSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          if (proj.weaponType === 'nova')
            return <NovaSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
          return <LightningSprite key={proj.id} x={sc.x} y={sc.y} age={projAge} />;
        })}

        {/* ENEMIES */}
        {state.enemies.map(enemy => {
          const sc = worldToScreen(enemy.pos, camera, screenW, screenH);
          if (!enemy.isBoss && !isVisible(sc, screenW, screenH)) return null;
          const isTelegraphing = enemy.isBoss && enemy.telegraphColor != null;
          const isCharging = enemy.isBoss && enemy.chargeState === 'charging';
          const isDemonWindup = enemy.type === 'demon' && enemy.abilityState === 'windup';
          const isDemonDashing = enemy.type === 'demon' && enemy.abilityState === 'dash';
          const isSpeedBoosted = (enemy.type === 'goblin' || enemy.type === 'orc') && (enemy.speedMultiplier ?? 1) > 1;
          const isFrozen = (enemy.speedMultiplier ?? 1) < 1;
          const isReanimating = (enemy.reanimateFlashTimer ?? 0) > 0;
          const bossColor = enemy.isBoss && enemy.bossVariant
            ? WAVE_TYPE_CONFIGS[enemy.bossVariant].bossColor
            : undefined;
          return (
            <G key={enemy.id}>
              {isFrozen && (
                <Circle
                  cx={sc.x} cy={sc.y}
                  r={enemy.radius * 1.45}
                  fill="rgba(136,238,255,0.18)"
                  stroke="#88eeff"
                  strokeWidth={2}
                  opacity={0.75}
                />
              )}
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
              {isDemonWindup && (
                <Circle
                  cx={sc.x} cy={sc.y}
                  r={enemy.radius * 1.5}
                  fill="rgba(255,40,0,0.25)"
                  stroke="#ff4400"
                  strokeWidth={2.5}
                  opacity={0.8}
                />
              )}
              {isDemonDashing && (
                <Circle
                  cx={sc.x} cy={sc.y}
                  r={enemy.radius * 1.7}
                  fill="rgba(255,100,0,0.30)"
                  stroke="#ffaa00"
                  strokeWidth={3}
                  opacity={0.85}
                />
              )}
              {isSpeedBoosted && (
                <Circle
                  cx={sc.x} cy={sc.y}
                  r={enemy.radius * 1.4}
                  fill="rgba(200,255,100,0.18)"
                  stroke="#aaff44"
                  strokeWidth={2}
                  opacity={0.7}
                />
              )}
              {isReanimating && (
                <Circle
                  cx={sc.x} cy={sc.y}
                  r={enemy.radius * 1.6}
                  fill="rgba(255,255,255,0.35)"
                  stroke="#ffffff"
                  strokeWidth={3}
                  opacity={0.85}
                />
              )}
              <EnemySprite
                x={sc.x} y={sc.y}
                hp={enemy.hp} maxHp={enemy.maxHp}
                type={enemy.type}
                flash={enemy.flashTimer > 0 || isCharging || isReanimating}
                radius={enemy.radius}
                gameTime={age}
                speedBoosted={isSpeedBoosted}
                dashing={isDemonDashing}
                bossColor={bossColor}
              />
            </G>
          );
        })}

        {/* BOSS ORBS */}
        {(state.bossOrbs || []).map(bo => {
          const sc = worldToScreen(bo.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
          const alpha = Math.min(1, bo.life / 400);
          return (
            <G key={bo.id}>
              <Circle cx={sc.x} cy={sc.y} r={(bo.radius ?? 8) + 6} fill={`rgba(220,0,180,${0.25 * alpha})`} />
              <Circle cx={sc.x} cy={sc.y} r={bo.radius ?? 8} fill={`rgba(255,40,220,${alpha})`} />
              <Circle cx={sc.x} cy={sc.y} r={(bo.radius ?? 8) * 0.45} fill={`rgba(255,255,255,${0.8 * alpha})`} />
            </G>
          );
        })}

        {/* PLAYER shadow — placed at estimated foot position */}
        <Ellipse
          cx={screenW / 2}
          cy={screenH / 2 + Math.round(FRAME_DISPLAY_H * 0.3)}
          rx={22}
          ry={7}
          fill="rgba(0,0,0,0.4)"
        />

        {/* DAMAGE NUMBERS */}
        {state.damageNumbers.map(dn => {
          const sc = worldToScreen(dn.pos, camera, screenW, screenH);
          if (!isVisible(sc, screenW, screenH)) return null;
          const progress = dn.age / dn.maxAge;
          const isGoldDrop = dn.color === '#ffdd00';
          const sy = sc.y - progress * (isGoldDrop ? 70 : 55);
          const alpha = 1 - Math.max(0, (progress - 0.5) * 2);
          const fontSize = dn.isCrit ? 22 : isGoldDrop ? 20 : 16;
          const scale = dn.isCrit ? (1 + progress * 0.3) : isGoldDrop ? (1 + progress * 0.15) : 1;
          const label = isGoldDrop ? `+${dn.value} \uD83E\uDE99` : dn.isCrit ? `${dn.value}!` : `${dn.value}`;
          const fillColor = dn.isCrit ? '#ff6600' : dn.color || '#ffffff';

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
                {label}
              </SvgText>
              <SvgText
                x={sc.x} y={sy}
                fontSize={fontSize * scale}
                fontWeight="bold"
                textAnchor="middle"
                fill={fillColor}
              >
                {label}
              </SvgText>
            </G>
          );
        })}
      </Svg>

      {/* Player character — frame computed from wall-clock time each RAF tick */}
      {characterId === 'guy'
        ? <PlayerGuySprite
            screenW={screenW}
            screenH={screenH}
            frameIndex={guyFrameIndex}
            flipX={spriteFlipX}
            invincible={state.player.invincibleTimer > 0}
          />
        : characterId === 'armored'
        ? <PlayerArmoredSprite
            screenW={screenW}
            screenH={screenH}
            frameIndex={armoredFrameIndex}
            flipX={spriteFlipX}
            invincible={state.player.invincibleTimer > 0}
          />
        : <PlayerRNSprite
            screenW={screenW}
            screenH={screenH}
            frameIndex={spriteFrameIndex}
            flipX={spriteFlipX}
            invincible={state.player.invincibleTimer > 0}
          />
      }
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
});
