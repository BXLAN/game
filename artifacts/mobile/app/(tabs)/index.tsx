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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameState, Vec2, UpgradeOption, WaveType } from '../../types/game';
import {
  initGame, tickGame, spawnEnemies, spawnBoss, applyUpgrade, WAVE_TYPE_CONFIGS,
} from '../../engine/gameLogic';
import GameCanvas from '../../components/GameCanvas';
import HUD from '../../components/HUD';
import Joystick from '../../components/Joystick';
import UpgradeScreen from '../../components/UpgradeScreen';
import WaveBanner from '../../components/WaveBanner';
import BossBanner from '../../components/BossBanner';
import HomeScreen from '../../components/HomeScreen';
import GameOverScreen from '../../components/GameOverScreen';
import { usePlayerProfile, computeEquippedBuffs } from '../../hooks/usePlayerProfile';
import { ITEMS_CATALOG } from '../../data/items';
import { COSTUMES } from '../../data/costumes';

function getSpawnConfig(wave: number, waveType: WaveType = 'standard') {
  const cfg = WAVE_TYPE_CONFIGS[waveType];
  // Base count passed to spawnEnemies — spawnEnemies applies countMultiplier internally
  const count = Math.min(2 + wave, 10);
  // Interval: faster for wave types with higher spawnRateMultiplier
  const interval = Math.round(Math.max(2800 - wave * 200, 1100) / cfg.spawnRateMultiplier);
  // Cap scaled by countMultiplier for wave type pacing
  const cap = Math.round(40 * cfg.countMultiplier);
  return { count, interval, cap };
}

export default function GameScreen() {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [gameState, setGameState] = useState<GameState>(() => ({
    ...initGame(), phase: 'home',
  }));
  const [showWaveBanner, setShowWaveBanner] = useState(false);
  const [waveBannerWave, setWaveBannerWave] = useState(1);
  const [waveBannerType, setWaveBannerType] = useState<WaveType>('standard');
  const [showBossBanner, setShowBossBanner] = useState(false);
  const [showBossWaveType, setShowBossWaveType] = useState<WaveType>('standard');
  const [lastGoldEarned, setLastGoldEarned] = useState(0);

  const { profile, settings, loaded, equipItem, unequipItem, spendGold, selectCostume, recordRunResult, saveSettings } = usePlayerProfile();
  const soundEnabled = settings.soundEnabled;
  const hapticsEnabled = settings.hapticsEnabled;

  const gameStateRef = useRef<GameState>(gameState);
  const joystickRef = useRef<Vec2>({ x: 0, y: 0 });
  const weaponCooldownsRef = useRef<Record<string, number>>({});
  const lastTickRef = useRef<number>(0);
  const rafRef = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);
  const spawnIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastBannerWaveRef = useRef(1);
  const isRunningRef = useRef(false);
  const prevPhaseRef = useRef<string>('home');
  const runResultRecordedRef = useRef(false);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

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
      setWaveBannerType(gameState.waveType);
    }
    if (prev === 'playing' && gameState.phase === 'boss') {
      setShowBossBanner(true);
      setShowBossWaveType(gameState.waveType);
    }
    prevPhaseRef.current = gameState.phase;
  }, [gameState.phase, gameState.wave]);

  const hapticPhaseRef = useRef<GameState['phase']>('home');
  useEffect(() => {
    const prev = hapticPhaseRef.current;
    hapticPhaseRef.current = gameState.phase;
    if (!hapticsEnabled || Platform.OS === 'web') return;
    if (gameState.phase === 'upgrade' && prev !== 'upgrade') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    if (gameState.phase === 'gameover' && prev !== 'gameover') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [gameState.phase, hapticsEnabled]);

  const prevInvincibleRef = useRef(0);
  useEffect(() => {
    if (!hapticsEnabled) return;
    if (gameState.player.invincibleTimer > 0 && prevInvincibleRef.current <= 0) {
      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    }
    prevInvincibleRef.current = gameState.player.invincibleTimer;
  }, [gameState.player.invincibleTimer, hapticsEnabled]);

  const stopAll = useCallback(() => {
    isRunningRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    rafRef.current = null;
    spawnIntervalRef.current = null;
  }, []);

  const startSpawning = useCallback((wave: number, waveType: WaveType = 'standard') => {
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    const cfg = getSpawnConfig(wave, waveType);

    setGameState(prev => spawnEnemies(prev, cfg.count + 2));

    spawnIntervalRef.current = setInterval(() => {
      const cur = gameStateRef.current;
      if (cur.phase !== 'playing' || cur.paused) return;
      const { count, cap } = getSpawnConfig(cur.wave, cur.waveType);
      if (cur.enemies.length < cap) {
        setGameState(prev => {
          if (prev.phase !== 'playing') return prev;
          return spawnEnemies(prev, count);
        });
      }
    }, cfg.interval);
  }, []);

  const startBossPhaseSpawning = useCallback((wave: number, waveType: WaveType = 'standard') => {
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current);
    const baseCfg = getSpawnConfig(wave, waveType);
    // Raw reduced count — spawnEnemies applies countMultiplier internally
    const reducedCount = Math.max(1, Math.floor(baseCfg.count * 0.4));
    const reducedInterval = Math.max(3500, baseCfg.interval * 1.8);
    // Boss-phase cap is flat 20, scaled by countMultiplier for wave pacing
    const bossCap = Math.round(20 * WAVE_TYPE_CONFIGS[waveType].countMultiplier);

    spawnIntervalRef.current = setInterval(() => {
      const cur = gameStateRef.current;
      if (cur.phase !== 'boss' || cur.paused) return;
      const regularEnemyCount = cur.enemies.filter(e => !e.isBoss).length;
      if (regularEnemyCount < bossCap) {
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

      if (prev.phase === 'playing' && next.phase === 'boss') {
        const bossState = spawnBoss(next);
        bossPhaseStarted = true;
        bossWave = bossState.wave;
        return bossState;
      }

      if (next.phase === 'gameover') {
        isRunningRef.current = false;
      }

      return next;
    });

    if (bossPhaseStarted) {
      startBossPhaseSpawning(bossWave, gameStateRef.current.waveType);
    }

    if (isRunningRef.current) {
      rafRef.current = requestAnimationFrame(gameLoop);
    }
  }, [startBossPhaseSpawning]);

  const startGame = useCallback(() => {
    stopAll();
    weaponCooldownsRef.current = {};
    joystickRef.current = { x: 0, y: 0 };
    lastTickRef.current = 0;
    prevPhaseRef.current = 'playing';
    lastBannerWaveRef.current = 1;
    runResultRecordedRef.current = false;
    setShowWaveBanner(false);
    setShowBossBanner(false);
    setLastGoldEarned(0);

    const buffs = computeEquippedBuffs(profile.equippedItemIds, ITEMS_CATALOG);
    const fresh = initGame(buffs);
    gameStateRef.current = fresh;
    setGameState(fresh);

    isRunningRef.current = true;
    rafRef.current = requestAnimationFrame(gameLoop);
    startSpawning(1);
  }, [stopAll, gameLoop, startSpawning, profile.equippedItemIds]);

  const handleUpgradeSelect = useCallback((choice: UpgradeOption) => {
    setGameState(prev => {
      const next = applyUpgrade(prev, choice);
      if (next.wave !== prev.wave) {
        setTimeout(() => startSpawning(next.wave, next.waveType), 100);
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

  // Record run result once when game over
  useEffect(() => {
    if (gameState.phase === 'gameover' && !runResultRecordedRef.current) {
      runResultRecordedRef.current = true;
      const earned = recordRunResult(gameState.score, gameState.kills, gameState.bossGoldEarned);
      setLastGoldEarned(earned);
    }
  }, [gameState.phase, gameState.score, gameState.kills, gameState.bossGoldEarned, recordRunResult]);

  const bottomInset = Platform.OS === 'web' ? 44 : (insets.bottom || 0) + 16;

  const shakeX = gameState.damageShake > 0.5
    ? (Math.random() - 0.5) * gameState.damageShake
    : 0;
  const shakeY = gameState.damageShake > 0.5
    ? (Math.random() - 0.5) * gameState.damageShake
    : 0;

  const activeCostume = COSTUMES.find(c => c.id === profile.selectedCostumeId);
  const costumeCol = activeCostume && activeCostume.col >= 0 ? activeCostume.col : undefined;
  const costumeRow = activeCostume && activeCostume.col >= 0 ? activeCostume.row : undefined;

  if (gameState.phase === 'home' || gameState.phase === 'title') {
    if (!loaded) {
      return <View style={{ flex: 1, backgroundColor: '#0a0810' }} />;
    }
    return (
      <HomeScreen
        profile={profile}
        onFight={startGame}
        onEquip={equipItem}
        onUnequip={unequipItem}
        onBuy={spendGold}
        onSelectCostume={selectCostume}
        soundEnabled={soundEnabled}
        hapticsEnabled={hapticsEnabled}
        onToggleSound={() => saveSettings({ ...settings, soundEnabled: !soundEnabled })}
        onToggleHaptics={() => saveSettings({ ...settings, hapticsEnabled: !hapticsEnabled })}
      />
    );
  }

  if (gameState.phase === 'gameover') {
    return (
      <GameOverScreen
        state={gameState}
        bestScore={profile.bestScore}
        goldEarned={lastGoldEarned}
        totalGold={profile.gold}
        bossGoldBonus={gameState.bossGoldEarned}
        onRestart={startGame}
        onHome={() => setGameState(prev => ({ ...prev, phase: 'home' }))}
      />
    );
  }

  const isDamaged = gameState.player.invincibleTimer > 0;
  const vignetteOpacity = isDamaged
    ? Math.min(1, gameState.player.invincibleTimer / 250)
    : 0;

  return (
    <View style={[styles.root, { width: screenW, height: screenH }]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [{ translateX: shakeX }, { translateY: shakeY }],
            pointerEvents: 'none',
          },
        ]}
      >
        <GameCanvas
          state={gameState}
          screenW={screenW}
          screenH={screenH}
          costumeCol={costumeCol}
          costumeRow={costumeRow}
        />
      </View>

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

      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
        <HUD state={gameState} />
      </View>

      <WaveBanner
        wave={waveBannerWave}
        waveType={waveBannerType}
        visible={showWaveBanner}
        onDone={() => setShowWaveBanner(false)}
      />

      <BossBanner
        visible={showBossBanner}
        waveType={showBossWaveType}
        onDone={() => setShowBossBanner(false)}
      />

      {(gameState.phase === 'playing' || gameState.phase === 'boss') && (
        <View
          style={[styles.joystickContainer, { bottom: bottomInset, left: 24, pointerEvents: 'box-none' }]}
        >
          <Joystick onMove={handleJoystick} size={130} />
        </View>
      )}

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
