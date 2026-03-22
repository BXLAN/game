import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
  AppState,
} from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameState, Vec2, UpgradeOption } from '../../types/game';
import {
  initGame, tickGame, spawnEnemies, spawnBoss, applyUpgrade,
} from '../../engine/gameLogic';
import GameCanvas from '../../components/GameCanvas';
import HUD from '../../components/HUD';
import Joystick from '../../components/Joystick';
import UpgradeScreen from '../../components/UpgradeScreen';
import WaveBanner from '../../components/WaveBanner';
import BossBanner from '../../components/BossBanner';
import TitleScreen from '../../components/TitleScreen';
import GameOverScreen from '../../components/GameOverScreen';

function getSpawnConfig(wave: number) {
  const count = Math.min(3 + wave, 14);
  const interval = Math.max(2800 - wave * 200, 1100);
  return { count, interval };
}

export default function GameScreen() {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [gameState, setGameState] = useState<GameState>(() => ({
    ...initGame(), phase: 'title',
  }));
  const [bestScore, setBestScore] = useState(0);
  const [showWaveBanner, setShowWaveBanner] = useState(false);
  const [waveBannerWave, setWaveBannerWave] = useState(1);
  const [showBossBanner, setShowBossBanner] = useState(false);

  const gameStateRef = useRef<GameState>(gameState);
  const joystickRef = useRef<Vec2>({ x: 0, y: 0 });
  const weaponCooldownsRef = useRef<Record<string, number>>({});
  const lastTickRef = useRef<number>(0);
  const rafRef = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);
  const spawnIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastBannerWaveRef = useRef(1); // starts at 1 so wave-1 level-ups never trigger banner
  const isRunningRef = useRef(false);
  const prevPhaseRef = useRef<string>('title');

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    AsyncStorage.getItem('ks_best_score').then(val => {
      if (val) setBestScore(parseInt(val, 10));
    });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState !== 'active') {
        setGameState(prev =>
          prev.phase === 'playing' ? { ...prev, paused: true } : prev
        );
      }
    });
    return () => sub.remove();
  }, []);

  // Show wave banner when a new wave begins; show boss banner when entering boss phase
  useEffect(() => {
    const prev = prevPhaseRef.current;
    if (
      prev === 'upgrade' &&
      gameState.phase === 'playing' &&
      gameState.wave > lastBannerWaveRef.current
    ) {
      lastBannerWaveRef.current = gameState.wave;
      setWaveBannerWave(gameState.wave);
      setShowWaveBanner(true);
    }
    if (prev === 'playing' && gameState.phase === 'boss') {
      setShowBossBanner(true);
    }
    prevPhaseRef.current = gameState.phase;
  }, [gameState.phase, gameState.wave]);

  // Haptics: phase transition effects — useEffect guarantees exactly one call per change
  const hapticPhaseRef = useRef<GameState['phase']>('title');
  useEffect(() => {
    const prev = hapticPhaseRef.current;
    hapticPhaseRef.current = gameState.phase;
    if (Platform.OS === 'web') return;
    if (gameState.phase === 'upgrade' && prev !== 'upgrade') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    if (gameState.phase === 'gameover' && prev !== 'gameover') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [gameState.phase]);

  // Haptics: damage — fires when invincibility activates (0 → positive)
  const prevInvincibleRef = useRef(0);
  useEffect(() => {
    if (gameState.player.invincibleTimer > 0 && prevInvincibleRef.current <= 0) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    }
    prevInvincibleRef.current = gameState.player.invincibleTimer;
  }, [gameState.player.invincibleTimer]);

  const stopAll = useCallback(() => {
    isRunningRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    rafRef.current = null;
    spawnIntervalRef.current = null;
  }, []);

  const startSpawning = useCallback((wave: number) => {
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    const cfg = getSpawnConfig(wave);

    setGameState(prev => spawnEnemies(prev, cfg.count + 2));

    spawnIntervalRef.current = setInterval(() => {
      const cur = gameStateRef.current;
      if (cur.phase !== 'playing' || cur.paused) return;
      if (cur.enemies.length < 80) {
        setGameState(prev => {
          if (prev.phase !== 'playing') return prev;
          return spawnEnemies(prev, getSpawnConfig(prev.wave).count);
        });
      }
    }, cfg.interval);
  }, []);

  const startBossPhaseSpawning = useCallback((wave: number) => {
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    const reducedCount = Math.max(1, Math.floor(getSpawnConfig(wave).count * 0.4));
    const reducedInterval = Math.max(3500, getSpawnConfig(wave).interval * 1.8);

    spawnIntervalRef.current = setInterval(() => {
      const cur = gameStateRef.current;
      if (cur.phase !== 'boss' || cur.paused) return;
      const regularEnemyCount = cur.enemies.filter(e => !e.isBoss).length;
      if (regularEnemyCount < 20) {
        setGameState(prev => {
          if (prev.phase !== 'boss') return prev;
          return spawnEnemies(prev, reducedCount);
        });
      }
    }, reducedInterval);
  }, []);

  const gameLoop = useCallback(() => {
    if (!isRunningRef.current) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (lastTickRef.current === 0) lastTickRef.current = now;
    const dt = Math.min(now - lastTickRef.current, 80);
    lastTickRef.current = now;

    let bossPhaseStarted = false;
    let bossWave = 1;

    setGameState(prev => {
      if ((prev.phase !== 'playing' && prev.phase !== 'boss') || prev.paused) return prev;

      const next = tickGame(prev, dt, joystickRef.current, weaponCooldownsRef);

      // Detect transition into boss phase — spawn boss alongside remaining enemies
      if (prev.phase === 'playing' && next.phase === 'boss') {
        const bossState = spawnBoss(next);
        bossPhaseStarted = true;
        bossWave = bossState.wave;
        return bossState;
      }

      if (next.phase === 'gameover') {
        isRunningRef.current = false;
        if (next.score > bestScore) {
          setBestScore(next.score);
          AsyncStorage.setItem('ks_best_score', String(next.score));
        }
      }

      return next;
    });

    // Start reduced boss-phase spawning outside the state updater
    if (bossPhaseStarted) {
      startBossPhaseSpawning(bossWave);
    }

    if (isRunningRef.current) {
      rafRef.current = requestAnimationFrame(gameLoop);
    }
  }, [bestScore, startBossPhaseSpawning]);

  const startGame = useCallback(() => {
    stopAll();
    weaponCooldownsRef.current = {};
    joystickRef.current = { x: 0, y: 0 };
    lastTickRef.current = 0;
    prevPhaseRef.current = 'playing';
    lastBannerWaveRef.current = 1;
    setShowWaveBanner(false);
    setShowBossBanner(false);

    const fresh = initGame();
    gameStateRef.current = fresh;
    setGameState(fresh);

    isRunningRef.current = true;
    rafRef.current = requestAnimationFrame(gameLoop);
    startSpawning(1);
  }, [stopAll, gameLoop, startSpawning]);

  const handleUpgradeSelect = useCallback((choice: UpgradeOption) => {
    setGameState(prev => {
      const next = applyUpgrade(prev, choice);
      if (next.wave !== prev.wave) {
        setTimeout(() => startSpawning(next.wave), 100);
      }
      return next;
    });

    if (!isRunningRef.current) {
      isRunningRef.current = true;
      lastTickRef.current = 0;
      rafRef.current = requestAnimationFrame(gameLoop);
    }
  }, [gameLoop, startSpawning]);

  const handleJoystick = useCallback((dir: Vec2) => {
    joystickRef.current = dir;
  }, []);

  useEffect(() => () => stopAll(), [stopAll]);

  const prevWaveRef = useRef(1);
  useEffect(() => {
    if (gameState.wave !== prevWaveRef.current && gameState.phase === 'playing') {
      prevWaveRef.current = gameState.wave;
      startSpawning(gameState.wave);
    }
    if (gameState.phase === 'playing') {
      prevWaveRef.current = gameState.wave;
    }
  }, [gameState.wave, gameState.phase, startSpawning]);

  const bottomInset = Platform.OS === 'web' ? 44 : (insets.bottom || 0) + 16;

  // Shake offset — computed each render from damageShake value
  const shakeX = gameState.damageShake > 0.5
    ? (Math.random() - 0.5) * gameState.damageShake
    : 0;
  const shakeY = gameState.damageShake > 0.5
    ? (Math.random() - 0.5) * gameState.damageShake
    : 0;

  if (gameState.phase === 'title') {
    return <TitleScreen bestScore={bestScore} onStart={startGame} />;
  }

  if (gameState.phase === 'gameover') {
    return (
      <GameOverScreen
        state={gameState}
        bestScore={bestScore}
        onRestart={startGame}
        onTitle={() => setGameState(prev => ({ ...prev, phase: 'title' }))}
      />
    );
  }

  const isDamaged = gameState.player.invincibleTimer > 0;
  // Vignette fades as invincibility timer winds down (bright on hit, fades to nothing)
  const vignetteOpacity = isDamaged
    ? Math.min(1, gameState.player.invincibleTimer / 250)
    : 0;

  return (
    <View style={[styles.root, { width: screenW, height: screenH }]}>
      {/* Game canvas with screen shake */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [{ translateX: shakeX }, { translateY: shakeY }],
            pointerEvents: 'none',
          },
        ]}
      >
        <GameCanvas state={gameState} screenW={screenW} screenH={screenH} />
      </View>

      {/* Damage vignette — radial gradient edge flash, fades with invincibility */}
      {vignetteOpacity > 0 && (
        <View style={[StyleSheet.absoluteFill, { opacity: vignetteOpacity, pointerEvents: 'none' }]}>
          <Svg width={screenW} height={screenH} style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="dmg_vignette" cx="50%" cy="50%" r="70%">
                <Stop offset="35%" stopColor="#cc0000" stopOpacity="0" />
                <Stop offset="100%" stopColor="#ff0000" stopOpacity="0.75" />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={screenW} height={screenH} fill="url(#dmg_vignette)" />
          </Svg>
        </View>
      )}

      {/* HUD — non-interactive */}
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <HUD state={gameState} />
      </View>

      {/* Wave Banner */}
      <WaveBanner
        wave={waveBannerWave}
        visible={showWaveBanner}
        onDone={() => setShowWaveBanner(false)}
      />

      {/* Boss Banner */}
      <BossBanner
        visible={showBossBanner}
        onDone={() => setShowBossBanner(false)}
      />

      {/* Interactive layer: joystick */}
      {(gameState.phase === 'playing' || gameState.phase === 'boss') && (
        <View
          style={[styles.joystickContainer, { bottom: bottomInset, left: 24, pointerEvents: 'box-none' }]}
        >
          <Joystick onMove={handleJoystick} size={130} />
        </View>
      )}

      {/* Upgrade overlay */}
      {gameState.phase === 'upgrade' && (
        <View style={StyleSheet.absoluteFill}>
          <UpgradeScreen
            choices={gameState.upgradeChoices}
            currentWeapons={gameState.weapons}
            currentPassives={gameState.player.passives}
            wave={gameState.wave}
            onSelect={handleUpgradeSelect}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    backgroundColor: '#b89a50',
    overflow: 'hidden',
  },
  joystickContainer: {
    position: 'absolute',
  },

});
