import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
  AppState,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { GameState, Vec2, Weapon } from '../../types/game';
import { initGame, tickGame, spawnEnemies, applyUpgrade, WORLD_W, WORLD_H } from '../../engine/gameLogic';
import GameCanvas from '../../components/GameCanvas';
import HUD from '../../components/HUD';
import Joystick from '../../components/Joystick';
import UpgradeScreen from '../../components/UpgradeScreen';
import TitleScreen from '../../components/TitleScreen';
import GameOverScreen from '../../components/GameOverScreen';

const TARGET_FPS = 60;
const FRAME_TIME = 1000 / TARGET_FPS;

const SPAWN_SCHEDULE: Array<{ wave: number; count: number; interval: number }> = [
  { wave: 1, count: 3, interval: 3000 },
  { wave: 2, count: 4, interval: 2500 },
  { wave: 3, count: 5, interval: 2200 },
  { wave: 4, count: 6, interval: 2000 },
  { wave: 5, count: 7, interval: 1800 },
];

function getSpawnConfig(wave: number) {
  const cfg = SPAWN_SCHEDULE.find(s => s.wave === wave) || SPAWN_SCHEDULE[SPAWN_SCHEDULE.length - 1];
  return { count: Math.min(cfg.count + Math.max(0, wave - 5), 12), interval: Math.max(cfg.interval - (wave - 5) * 100, 1200) };
}

export default function GameScreen() {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [gameState, setGameState] = useState<GameState>(() => ({ ...initGame(), phase: 'title' }));
  const [bestScore, setBestScore] = useState(0);

  const gameStateRef = useRef<GameState>(gameState);
  const joystickRef = useRef<Vec2>({ x: 0, y: 0 });
  const weaponCooldownsRef = useRef<Record<string, number>>({});
  const lastTickRef = useRef<number>(0);
  const rafRef = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);
  const spawnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spawnIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRunningRef = useRef(false);

  // Keep ref in sync
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  // Load best score
  useEffect(() => {
    AsyncStorage.getItem('ks_best_score').then(val => {
      if (val) setBestScore(parseInt(val, 10));
    });
  }, []);

  // App state handling
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        setGameState(prev => ({ ...prev, paused: prev.phase === 'playing' ? true : prev.paused }));
      }
    });
    return () => sub.remove();
  }, []);

  const stopGame = useCallback(() => {
    isRunningRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (spawnTimerRef.current) clearTimeout(spawnTimerRef.current);
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    rafRef.current = null;
    spawnTimerRef.current = null;
    spawnIntervalRef.current = null;
  }, []);

  const startSpawning = useCallback((wave: number) => {
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    const cfg = getSpawnConfig(wave);

    // Initial burst
    setGameState(prev => spawnEnemies(prev, cfg.count + 2));

    spawnIntervalRef.current = setInterval(() => {
      const current = gameStateRef.current;
      if (current.phase !== 'playing' || current.paused) return;
      if (current.enemies.length < 80) {
        setGameState(prev => spawnEnemies(prev, getSpawnConfig(prev.wave).count));
      }
    }, cfg.interval);
  }, []);

  const gameLoop = useCallback(() => {
    if (!isRunningRef.current) return;

    const now = performance.now ? performance.now() : Date.now();
    const dt = Math.min(now - lastTickRef.current, 100); // cap at 100ms
    lastTickRef.current = now;

    setGameState(prev => {
      if (prev.phase !== 'playing' || prev.paused) return prev;
      const next = tickGame(prev, dt, joystickRef.current, weaponCooldownsRef);

      // Handle phase changes
      if (next.phase === 'gameover' && prev.phase !== 'gameover') {
        isRunningRef.current = false;
        if (next.score > bestScore) {
          setBestScore(next.score);
          AsyncStorage.setItem('ks_best_score', String(next.score));
        }
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
      }

      if (next.phase === 'upgrade' && prev.phase !== 'upgrade') {
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }

      return next;
    });

    if (isRunningRef.current) {
      rafRef.current = requestAnimationFrame(gameLoop);
    }
  }, [bestScore]);

  const startGame = useCallback(() => {
    stopGame();
    weaponCooldownsRef.current = {};
    joystickRef.current = { x: 0, y: 0 };
    const fresh = initGame();
    gameStateRef.current = fresh;
    setGameState(fresh);
    lastTickRef.current = performance.now ? performance.now() : Date.now();
    isRunningRef.current = true;
    rafRef.current = requestAnimationFrame(gameLoop);
    startSpawning(1);
  }, [stopGame, gameLoop, startSpawning]);

  const handleUpgradeSelect = useCallback((weapon: Weapon) => {
    setGameState(prev => {
      const next = applyUpgrade(prev, weapon);
      // If wave changed, restart spawning
      if (next.wave !== prev.wave) {
        setTimeout(() => startSpawning(next.wave), 100);
      }
      return next;
    });

    // Resume game loop if not running
    if (!isRunningRef.current) {
      isRunningRef.current = true;
      lastTickRef.current = performance.now ? performance.now() : Date.now();
      rafRef.current = requestAnimationFrame(gameLoop);
    }
  }, [gameLoop, startSpawning]);

  const handleJoystick = useCallback((dir: Vec2) => {
    joystickRef.current = dir;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopGame();
  }, [stopGame]);

  // Track wave changes to restart spawning
  const prevWaveRef = useRef(1);
  useEffect(() => {
    if (gameState.wave !== prevWaveRef.current && gameState.phase === 'playing') {
      prevWaveRef.current = gameState.wave;
      startSpawning(gameState.wave);
    }
  }, [gameState.wave, gameState.phase]);

  if (gameState.phase === 'title') {
    return (
      <TitleScreen
        bestScore={bestScore}
        onStart={startGame}
      />
    );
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

  return (
    <View style={[styles.game, { width: screenW, height: screenH }]}>
      {/* Game canvas */}
      <GameCanvas
        state={gameState}
        screenW={screenW}
        screenH={screenH}
      />

      {/* HUD */}
      <HUD state={gameState} />

      {/* Joystick */}
      {gameState.phase === 'playing' && (
        <View style={[styles.joystickContainer, { bottom: Platform.OS === 'web' ? 54 : 40 }]}>
          <Joystick onMove={handleJoystick} size={130} />
        </View>
      )}

      {/* Upgrade screen overlay */}
      {gameState.phase === 'upgrade' && (
        <UpgradeScreen
          choices={gameState.upgradeChoices}
          currentWeapons={gameState.weapons}
          wave={gameState.wave}
          onSelect={handleUpgradeSelect}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  game: {
    backgroundColor: '#c8a464',
    overflow: 'hidden',
  },
  joystickContainer: {
    position: 'absolute',
    left: 30,
  },
});
