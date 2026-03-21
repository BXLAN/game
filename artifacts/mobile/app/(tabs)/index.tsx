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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameState, Vec2, Weapon } from '../../types/game';
import {
  initGame, tickGame, spawnEnemies, applyUpgrade,
} from '../../engine/gameLogic';
import GameCanvas from '../../components/GameCanvas';
import HUD from '../../components/HUD';
import Joystick from '../../components/Joystick';
import UpgradeScreen from '../../components/UpgradeScreen';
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

  const gameStateRef = useRef<GameState>(gameState);
  const joystickRef = useRef<Vec2>({ x: 0, y: 0 });
  const weaponCooldownsRef = useRef<Record<string, number>>({});
  const lastTickRef = useRef<number>(0);
  const rafRef = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);
  const spawnIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRunningRef = useRef(false);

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

    // Initial burst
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

  // Game loop — uses ref for state to avoid stale closures
  const gameLoop = useCallback(() => {
    if (!isRunningRef.current) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (lastTickRef.current === 0) lastTickRef.current = now;
    const dt = Math.min(now - lastTickRef.current, 80);
    lastTickRef.current = now;

    setGameState(prev => {
      if (prev.phase !== 'playing' || prev.paused) return prev;

      const next = tickGame(prev, dt, joystickRef.current, weaponCooldownsRef);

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
    stopAll();
    weaponCooldownsRef.current = {};
    joystickRef.current = { x: 0, y: 0 };
    lastTickRef.current = 0;

    const fresh = initGame();
    gameStateRef.current = fresh;
    setGameState(fresh);

    isRunningRef.current = true;
    rafRef.current = requestAnimationFrame(gameLoop);
    startSpawning(1);
  }, [stopAll, gameLoop, startSpawning]);

  const handleUpgradeSelect = useCallback((weapon: Weapon) => {
    setGameState(prev => {
      const next = applyUpgrade(prev, weapon);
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
  }, [gameState.wave, gameState.phase, startSpawning]);

  // Bottom inset for joystick
  const bottomInset = Platform.OS === 'web' ? 44 : (insets.bottom || 0) + 16;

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

  return (
    <View style={[styles.root, { width: screenW, height: screenH }]}>
      {/* Game canvas — non-interactive layer */}
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <GameCanvas state={gameState} screenW={screenW} screenH={screenH} />
      </View>

      {/* HUD — non-interactive */}
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <HUD state={gameState} />
      </View>

      {/* Interactive layer: joystick */}
      {gameState.phase === 'playing' && (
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
