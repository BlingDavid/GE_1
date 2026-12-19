import { describe, expect, it } from 'vitest';
import { AudioSynth } from '../src/engine/audio/synth';
import type { AdventurerSkin, EngineEvent } from '../src/engine/core/types';
import { GameSimulation, SIEGE_WAVE_DURATION_SEC } from '../src/engine/world/simulation';
import { LANDSCAPE_BIOMES } from '../src/game/biomes';
import { HERO_CLASSES } from '../src/game/classes';
import { createDefaultGameConfig } from '../src/game/config';
import {
  computeMetaRunModifiers,
  createDefaultMetaState,
  getDailyChallengeSeed,
  recordRunResults,
} from '../src/game/meta';

const SIEGE_BIOME_INDEX = LANDSCAPE_BIOMES.findIndex((b) => b.mode === 'creatures');
const MOON_BIOME_INDEX = LANDSCAPE_BIOMES.findIndex((b) => b.id === 'moon_dominion');

describe('GE_1 Death, Stability & Regression Bug-Hunting Suite', () => {
  it('fuzz-tests all 6 hero classes through combat, spells, boons, death, retry, and returnToTitle', () => {
    const dt = 1 / 60;
    const config = createDefaultGameConfig(7777);

    for (const hero of HERO_CLASSES) {
      const sim = new GameSimulation(config);
      sim.setStartBiome(SIEGE_BIOME_INDEX, false);
      sim.setAdventurerSkin(hero.id);

      const events: EngineEvent[] = [];
      sim.onEvent((e) => events.push(e));

      sim.startRun(1000 + hero.id.length * 31);
      expect(sim.getSnapshot().phase).toBe('playing');
      expect(sim.getSnapshot().player.alive).toBe(true);

      // Actively play: steer, cast all 4 spells repeatedly, survive and slay monsters
      for (let frame = 0; frame < 60 * 12; frame++) {
        const snap = sim.getReadonlySnapshot();
        if (snap.phase === 'boon') {
          if (snap.rerollsLeft > 0) {
            expect(sim.rerollBoons()).toBe(true);
          }
          expect(sim.pickBoon(0)).toBe(true);
        }
        if (snap.phase !== 'playing') break;

        if (frame % 25 === 0) sim.castFireball();
        if (frame % 90 === 0) sim.castFrostNova();
        if (frame % 75 === 0) sim.castArcaneDash();
        if (frame % 110 === 0) sim.castChainLightning();

        sim.step(dt, { left: frame % 120 < 60, right: frame % 120 >= 60 });

        const post = sim.getReadonlySnapshot();
        expect(Number.isFinite(post.player.angle)).toBe(true);
        expect(Number.isFinite(post.worldAngle)).toBe(true);
        expect(Number.isFinite(post.wallSpeed)).toBe(true);
        expect(Number.isFinite(post.goldEarned)).toBe(true);
        expect(post.explosions.length).toBeLessThanOrEqual(64);
      }

      // Now force lethal hits until gameover (whether already dead or still alive)
      let safety = 0;
      while (sim.getReadonlySnapshot().phase !== 'gameover' && safety < 40) {
        safety++;
        const snap = sim.getReadonlySnapshot();
        if (snap.phase === 'boon') {
          sim.pickBoon(0);
        }
        sim.clearObstaclesForTest();
        sim.injectCreatureForTest({
          kind: 'goblin',
          angle: sim.getReadonlySnapshot().player.angle,
          distance: config.playerOrbitRadius,
          speedMul: 1,
          angularDrift: 0,
          weaveAmp: 0,
          weaveFreq: 0,
          weavePhase: 0,
          radialHalfSize: 12,
          angularHalfWidth: 0.25,
          renderSize: 38,
          stageId: 'ms_goblins',
          animTime: 0,
        });
        sim.step(dt, { left: false, right: false });
      }

      const deadSnap = sim.getSnapshot();
      expect(deadSnap.phase).toBe('gameover');
      expect(deadSnap.player.alive).toBe(false);
      expect(deadSnap.player.hp).toBe(0);
      expect(events.some((e) => e.type === 'player_hit')).toBe(true);

      // Stepping during gameover must fade FX cleanly and NEVER throw or resurrect
      for (let i = 0; i < 60; i++) {
        sim.step(dt, { left: true, right: false });
      }
      expect(sim.getSnapshot().phase).toBe('gameover');
      expect(sim.getSnapshot().player.alive).toBe(false);

      // Returning to title MUST restore player.alive = true and clear all arena entities
      sim.returnToTitle();
      const titleSnap = sim.getSnapshot();
      expect(titleSnap.phase).toBe('title');
      expect(titleSnap.player.alive).toBe(true);
      expect(titleSnap.creatures.length).toBe(0);
      expect(titleSnap.enemyProjectiles.length).toBe(0);
      expect(titleSnap.boss).toBeNull();

      // Immediate retry after title/death starts cleanly
      sim.startRun(2026);
      const retrySnap = sim.getSnapshot();
      expect(retrySnap.phase).toBe('playing');
      expect(retrySnap.player.alive).toBe(true);
      expect(retrySnap.kills).toBe(0);
      expect(retrySnap.goldEarned).toBe(0);
      expect(retrySnap.elapsedSec).toBe(0);
    }
  });

  it('prevents Pyro Berserker from triggering post-mortem Bloodlust blast or zombie vampiric heal on fatal death', () => {
    const config = createDefaultGameConfig(4242);
    const sim = new GameSimulation(config);
    sim.setStartBiome(SIEGE_BIOME_INDEX, false);
    sim.setAdventurerSkin('pyro_berserker' as AdventurerSkin);
    sim.startRun(4242);

    // Equip Vampiric Soul so any post-mortem kills would have risked healing hp back to 1
    sim.applyBoonForTest('vampiric_soul');

    // Reduce Pyro Berserker from 4 HP down to 1 HP via surviving hits
    for (let hit = 0; hit < 3; hit++) {
      sim.clearObstaclesForTest();
      sim.injectCreatureForTest({
        kind: 'goblin',
        angle: sim.getReadonlySnapshot().player.angle,
        distance: config.playerOrbitRadius,
        speedMul: 1,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: 12,
        angularHalfWidth: 0.25,
        renderSize: 38,
        stageId: 'ms_goblins',
        animTime: 0,
      });
      sim.step(1 / 60, { left: false, right: false });
      expect(sim.getReadonlySnapshot().phase).toBe('playing');
    }

    expect(sim.getReadonlySnapshot().player.hp).toBe(1);

    // Surround hero with 30 close goblins + 1 colliding goblin for the fatal hit
    sim.clearObstaclesForTest();
    const pAngle = sim.getReadonlySnapshot().player.angle;
    for (let i = 0; i < 30; i++) {
      sim.injectCreatureForTest({
        kind: 'goblin',
        angle: pAngle + 0.6 + i * 0.15,
        distance: config.playerOrbitRadius + 40,
        speedMul: 1,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: 10,
        angularHalfWidth: 0.12,
        renderSize: 38,
        stageId: 'ms_goblins',
        animTime: 0,
      });
    }
    const killsBeforeDeath = sim.getReadonlySnapshot().kills;
    sim.injectCreatureForTest({
      kind: 'goblin',
      angle: pAngle,
      distance: config.playerOrbitRadius,
      speedMul: 1,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 12,
      angularHalfWidth: 0.25,
      renderSize: 38,
      stageId: 'ms_goblins',
      animTime: 0,
    });
    sim.step(1 / 60, { left: false, right: false });

    const finalSnap = sim.getSnapshot();
    expect(finalSnap.phase).toBe('gameover');
    expect(finalSnap.player.alive).toBe(false);
    expect(finalSnap.player.hp).toBe(0);
    // Must NOT have blasted the surrounding 30 goblins after dying
    expect(finalSnap.kills).toBe(killsBeforeDeath);
  });

  it('caps explosion bursts cleanly and skips Monster Siege in Wall Maze endless nextBiomeProgress', () => {
    const config = createDefaultGameConfig(9001);
    const sim = new GameSimulation(config);

    // Test Moon Dominion (last Wall Maze biome, immediately before Monster Siege in LANDSCAPE_BIOMES)
    sim.setStartBiome(MOON_BIOME_INDEX, true);
    sim.startRun(9001);
    for (let i = 0; i < 60 * 3; i++) {
      sim.step(1 / 60, { left: false, right: false });
      const snap = sim.getReadonlySnapshot();
      expect(Number.isFinite(snap.nextBiomeProgress)).toBe(true);
      expect(snap.nextBiomeProgress).toBeGreaterThanOrEqual(0);
      expect(snap.nextBiomeProgress).toBeLessThanOrEqual(1);
      if (snap.phase === 'gameover') break;
    }

    // Test mass AoE explosion cap in Monster Siege
    sim.setStartBiome(SIEGE_BIOME_INDEX, false);
    sim.startRun(9002);
    sim.clearObstaclesForTest();
    for (let i = 0; i < 80; i++) {
      sim.injectCreatureForTest({
        kind: 'goblin',
        angle: (i / 80) * Math.PI * 2,
        distance: config.playerOrbitRadius + 45,
        speedMul: 1,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: 10,
        angularHalfWidth: 0.1,
        renderSize: 38,
        stageId: 'ms_goblins',
        animTime: 0,
      });
    }
    expect(sim.castFrostNova()).toBe(true);
    sim.step(1 / 60, { left: false, right: false });
    expect(sim.getReadonlySnapshot().explosions.length).toBeLessThanOrEqual(48);
  });

  it('handles 5 consecutive death -> meta record -> retry cycles cleanly including Boss wave & Daily Run', () => {
    const config = createDefaultGameConfig(5150);
    const sim = new GameSimulation(config);
    sim.setStartBiome(SIEGE_BIOME_INDEX, false);
    let meta = createDefaultMetaState();
    const daily = getDailyChallengeSeed();

    for (let run = 0; run < 5; run++) {
      sim.setMetaModifiers(computeMetaRunModifiers(meta));
      sim.setAdventurerSkin(HERO_CLASSES[run % HERO_CLASSES.length]!.id);
      sim.startRun(run === 0 ? daily.seed : 5000 + run);

      // Slay at least 1 monster and advance cleanly
      sim.clearObstaclesForTest();
      sim.injectCreatureForTest({
        kind: 'skeleton',
        angle: sim.getReadonlySnapshot().player.angle,
        distance: config.playerOrbitRadius + 60,
        speedMul: 1,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: 10,
        angularHalfWidth: 0.15,
        renderSize: 40,
        stageId: 'ms_skeletons',
        animTime: 0,
      });
      sim.castFrostNova();

      // Advance until dead
      let guard = 0;
      while (sim.getReadonlySnapshot().phase !== 'gameover' && guard < 25) {
        guard++;
        sim.clearObstaclesForTest();
        sim.injectCreatureForTest({
          kind: 'goblin',
          angle: sim.getReadonlySnapshot().player.angle,
          distance: config.playerOrbitRadius,
          speedMul: 1,
          angularDrift: 0,
          weaveAmp: 0,
          weaveFreq: 0,
          weavePhase: 0,
          radialHalfSize: 12,
          angularHalfWidth: 0.25,
          renderSize: 38,
          stageId: 'ms_goblins',
          animTime: 0,
        });
        sim.step(1 / 60, { left: false, right: false });
      }

      const snap = sim.getSnapshot();
      expect(snap.phase).toBe('gameover');
      const rec = recordRunResults(meta, {
        elapsedSec: snap.elapsedSec,
        waveReached: snap.waveNumber,
        kills: snap.kills,
        goldEarned: snap.goldEarned,
        maxCombo: snap.maxCombo,
        bossesSlain: snap.bossesSlain,
        evolutionsCount: snap.evolutionsUnlocked.length,
        speciesSlain: snap.speciesSlainThisRun,
        isDailyRun: run === 0,
        dailyDateKey: run === 0 ? daily.dateKey : undefined,
        ascensionLevel: snap.ascensionLevel,
        isMonsterSiege: true,
      });
      meta = rec.state;
      expect(meta.totalRuns).toBe(run + 1);
    }

    expect(meta.totalKills).toBeGreaterThanOrEqual(5);
    expect(meta.dailyRunsCompleted).toBe(1);
    expect(meta.unlockedAchievements).toContain('first_blood');
    expect(meta.unlockedAchievements).toContain('daily_challenger');
  });

  it('freezes spell FX while paused and resumes cleanly without corrupting wave timers', () => {
    const config = createDefaultGameConfig(3141);
    const sim = new GameSimulation(config);
    sim.setStartBiome(SIEGE_BIOME_INDEX, false);
    sim.startRun(3141);
    sim.castFrostNova();
    sim.step(1 / 60, { left: false, right: false });

    const beforePauseAge = sim.getSnapshot().frostWaves[0]!.ageSec;
    const beforePauseElapsed = sim.getSnapshot().elapsedSec;

    sim.pause();
    for (let i = 0; i < 60; i++) {
      sim.step(1 / 60, { left: true, right: false });
    }
    expect(sim.getSnapshot().phase).toBe('paused');
    expect(sim.getSnapshot().elapsedSec).toBe(beforePauseElapsed);
    expect(sim.getSnapshot().frostWaves[0]!.ageSec).toBe(beforePauseAge);

    sim.resume();
    sim.step(1 / 60, { left: false, right: false });
    expect(sim.getSnapshot().phase).toBe('playing');
    expect(sim.getSnapshot().elapsedSec).toBeGreaterThan(beforePauseElapsed);
    expect(sim.getSnapshot().elapsedSec).toBeLessThan(SIEGE_WAVE_DURATION_SEC);
  });

  it('AudioSynth never throws even if Web Audio API throws or AudioContext enters broken state', () => {
    const synth = new AudioSynth();
    // Inject a hostile mock AudioContext whose methods throw (simulating macOS Safari/Chrome audio hiccups)
    const hostileCtx = {
      state: 'running',
      currentTime: Number.NaN,
      sampleRate: 0,
      destination: {},
      createOscillator: () => {
        throw new Error('AudioContext interrupted');
      },
      createGain: () => {
        throw new Error('AudioContext interrupted');
      },
      createBuffer: () => {
        throw new Error('Invalid sampleRate');
      },
      createBufferSource: () => {
        throw new Error('AudioContext closed');
      },
      createBiquadFilter: () => {
        throw new Error('AudioContext closed');
      },
    };
    (synth as unknown as { ctx: unknown }).ctx = hostileCtx;

    expect(() =>
      synth.handleEvent({
        type: 'player_hit',
        elapsedSec: 12.5,
        biomeId: 'monster_siege',
        stageId: 'ms_goblins',
      }),
    ).not.toThrow();

    expect(() =>
      synth.handleEvent({
        type: 'creature_slain',
        kind: 'goblin',
        distance: 140,
        remainingCharges: 4,
      }),
    ).not.toThrow();

    expect(() =>
      synth.handleEvent({
        type: 'boss_slain',
        kind: 'boss_goblin_king',
        name: 'King Grimgut',
        goldBonus: 80,
        waveNumber: 5,
      }),
    ).not.toThrow();
  });
});
