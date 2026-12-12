import { describe, expect, it } from 'vitest';
import { FixedTimestepClock } from '../src/engine/core/clock';
import type { EngineEvent, InputState } from '../src/engine/core/types';
import { getSectorArc, shortestAngleDelta } from '../src/engine/math/polar';
import { GameSimulation } from '../src/engine/world/simulation';
import { createDefaultGameConfig } from '../src/game/config';

const IDLE: InputState = { left: false, right: false };
const LEFT: InputState = { left: true, right: false };
const RIGHT: InputState = { left: false, right: true };

describe('FixedTimestepClock', () => {
  it('executes fixed steps and clamps huge lag spikes to prevent tunneling', () => {
    const clock = new FixedTimestepClock(1 / 100, 0.05);
    let steps = 0;
    const ran = clock.tick(2.0, () => {
      steps++;
    });
    expect(ran).toBe(5);
    expect(steps).toBe(5);
  });

  it('rejects invalid clock parameters', () => {
    expect(() => new FixedTimestepClock(0)).toThrow(RangeError);
    expect(() => new FixedTimestepClock(0.05, 0.01)).toThrow(RangeError);
  });
});

describe('GameSimulation headless 144fps+ multi-stage core', () => {
  it('validates EngineConfig and rejects invalid geometry or empty biome lists', () => {
    const badBiomes = { ...createDefaultGameConfig(), biomes: [] };
    expect(() => new GameSimulation(badBiomes)).toThrow();

    const badOrbit = { ...createDefaultGameConfig(), coreRadius: 80, playerOrbitRadius: 60 };
    expect(() => new GameSimulation(badOrbit)).toThrow(RangeError);
  });

  it('runs deterministically with identical seed and inputs at 240Hz fixed step', () => {
    const config = createDefaultGameConfig(777);
    const simA = new GameSimulation(config);
    const simB = new GameSimulation(config);

    simA.startRun(777);
    simB.startRun(777);

    for (let i = 0; i < 360; i++) {
      const input = i % 120 < 60 ? RIGHT : LEFT;
      simA.step(1 / 240, input);
      simB.step(1 / 240, input);
    }

    const snapA = simA.getSnapshot();
    const snapB = simB.getSnapshot();
    expect(snapA.elapsedSec).toBeCloseTo(snapB.elapsedSec, 10);
    expect(snapA.player.angle).toBeCloseTo(snapB.player.angle, 10);
    expect(snapA.worldAngle).toBeCloseTo(snapB.worldAngle, 10);
    expect(snapA.walls.length).toBe(snapB.walls.length);
  });

  it('removes 1 heart per hit (3 hearts total) with brief i-frames and triggers gameover on the 3rd hit', () => {
    const config = createDefaultGameConfig(123);
    const sim = new GameSimulation(config);
    const events: EngineEvent[] = [];
    sim.onEvent((e) => events.push(e));

    sim.startRun(123);
    sim.clearObstaclesForTest();
    expect(sim.getSnapshot().player.hp).toBe(3);
    expect(sim.getSnapshot().player.maxHp).toBe(3);

    // Hit 1: 3 -> 2 hearts (stays playing with invulnerability frames)
    sim.injectWallForTest({
      sector: 0,
      sectorCount: 6,
      distance: config.playerOrbitRadius + 25,
      thickness: 24,
      stageId: 'ek_village',
    });
    for (let i = 0; i < 120; i++) sim.step(1 / 240, IDLE);
    expect(sim.getSnapshot().phase).toBe('playing');
    expect(sim.getSnapshot().player.hp).toBe(2);
    expect(sim.getSnapshot().player.invulnSec).toBeGreaterThan(0);

    // Wait out i-frames, then Hit 2: 2 -> 1 heart
    for (let i = 0; i < 360; i++) sim.step(1 / 240, IDLE);
    sim.clearObstaclesForTest();
    sim.injectWallForTest({
      sector: 0,
      sectorCount: 6,
      distance: config.playerOrbitRadius + 25,
      thickness: 24,
      stageId: 'ek_village',
    });
    for (let i = 0; i < 120; i++) sim.step(1 / 240, IDLE);
    expect(sim.getSnapshot().phase).toBe('playing');
    expect(sim.getSnapshot().player.hp).toBe(1);

    // Wait out i-frames, then Hit 3: 1 -> 0 hearts -> gameover + player_hit
    for (let i = 0; i < 360; i++) sim.step(1 / 240, IDLE);
    sim.clearObstaclesForTest();
    sim.injectWallForTest({
      sector: 0,
      sectorCount: 6,
      distance: config.playerOrbitRadius + 25,
      thickness: 24,
      stageId: 'ek_village',
    });
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 240, IDLE);
      if (sim.getSnapshot().phase === 'gameover') break;
    }

    const snap = sim.getSnapshot();
    expect(snap.phase).toBe('gameover');
    expect(snap.player.alive).toBe(false);
    expect(snap.player.hp).toBe(0);
    expect(events.filter((e) => e.type === 'player_damaged').length).toBe(2);
    expect(events.some((e) => e.type === 'player_hit')).toBe(true);
  });

  it('allows safe passage through an open gap and increments wallsCleared', () => {
    const config = createDefaultGameConfig(123);
    const sim = new GameSimulation(config);
    sim.startRun(123);
    sim.clearObstaclesForTest();

    for (let s = 1; s < 6; s++) {
      sim.injectWallForTest({
        sector: s,
        sectorCount: 6,
        distance: config.playerOrbitRadius + 20,
        thickness: 24,
        stageId: 'ek_village',
      });
    }

    for (let i = 0; i < 180; i++) {
      sim.step(1 / 240, IDLE);
    }

    const snap = sim.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.player.alive).toBe(true);
    expect(snap.wallsCleared).toBe(5);
  });

  it('applies forgiving side-slide instead of killing player brushing a wall flank', () => {
    const config = createDefaultGameConfig(123);
    const sim = new GameSimulation(config);
    sim.startRun(123);
    sim.clearObstaclesForTest();

    sim.injectWallForTest({
      sector: 1,
      sectorCount: 6,
      distance: config.playerOrbitRadius - 10,
      thickness: 36,
      stageId: 'ek_village',
    });

    for (let i = 0; i < 30; i++) {
      sim.step(1 / 240, RIGHT);
    }

    const snap = sim.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.player.alive).toBe(true);
    const sector1Start = getSectorArc(1, 6).start;
    expect(shortestAngleDelta(snap.player.angle, sector1Start)).toBeGreaterThan(0);
  });

  it('guides the player along radial corridor dividers without killing them', () => {
    const config = createDefaultGameConfig(123);
    const sim = new GameSimulation(config);
    sim.startRun(123);
    sim.clearObstaclesForTest();

    sim.injectDividerForTest({
      boundaryIndex: 1,
      sectorCount: 6,
      innerDistance: config.playerOrbitRadius - 20,
      outerDistance: config.playerOrbitRadius + 80,
      halfWidthRad: 0.042,
      stageId: 'ek_village',
    });

    for (let i = 0; i < 80; i++) {
      sim.step(1 / 240, RIGHT);
    }

    const snap = sim.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.player.alive).toBe(true);
    expect(sim.getPlayerSector()).toBe(0);
  });

  it('progresses through all 5 medieval stages of Emerald Kingdom (Village -> Castle -> Forest -> Dark Forest -> Fortress)', () => {
    const config = createDefaultGameConfig(999);
    const sim = new GameSimulation(config);
    const stageHistory: string[] = [];

    sim.onEvent((e) => {
      if (e.type === 'stage_changed') {
        stageHistory.push(e.toStageId);
      }
    });

    sim.setStartBiome(0, false); // Stay in Emerald Kingdom to walk all 5 stages
    sim.startRun(999);
    sim.clearObstaclesForTest();

    expect(sim.getSnapshot().stage.id).toBe('ek_village');
    const initialSpeed = sim.getSnapshot().wallSpeed;

    // Advance 52 seconds at 240Hz -> walks Village (0s) -> Castle (10s) -> Forest (22s) -> Dark Forest (35s) -> Fortress (48s)
    for (let i = 0; i < 52 * 240; i++) {
      sim.step(1 / 240, IDLE);
    }

    const finalSnap = sim.getSnapshot();
    expect(stageHistory).toEqual([
      'ek_castle',
      'ek_forest',
      'ek_dark_forest',
      'ek_enemy_castle',
    ]);
    expect(finalSnap.stage.id).toBe('ek_enemy_castle');
    expect(finalSnap.stageIndex).toBe(4);
    expect(finalSnap.mazeTier).toBe(4);
    expect(finalSnap.wallSpeed).toBeGreaterThan(initialSpeed);

    // Pause freezes time; restart cleanly resets stage to 0 while keeping bestTimeSec
    const beforePause = finalSnap.elapsedSec;
    sim.pause();
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 240, RIGHT);
    }
    expect(sim.getSnapshot().phase).toBe('paused');
    expect(sim.getSnapshot().elapsedSec).toBe(beforePause);

    sim.startRun(1000);
    const resetSnap = sim.getSnapshot();
    expect(resetSnap.stage.id).toBe('ek_village');
    expect(resetSnap.stageIndex).toBe(0);
    expect(resetSnap.bestTimeSec).toBeCloseTo(52, 4);
  });

  it('executes 10,000 fixed simulation steps well within 144fps+ CPU budget (< 150ms total)', () => {
    const config = createDefaultGameConfig(555);
    const sim = new GameSimulation(config);
    sim.startRun(555);
    sim.clearObstaclesForTest();

    // Populate a realistic high-density obstacle load (24 walls + 6 dividers)
    for (let i = 0; i < 24; i++) {
      sim.injectWallForTest({
        sector: (i % 5) + 1,
        sectorCount: 6,
        distance: 140 + i * 28,
        thickness: 24,
        stageId: 'ek_village',
      });
    }
    for (let i = 0; i < 6; i++) {
      sim.injectDividerForTest({
        boundaryIndex: i,
        sectorCount: 6,
        innerDistance: 150 + i * 30,
        outerDistance: 210 + i * 30,
        halfWidthRad: 0.042,
        stageId: 'ek_village',
      });
    }

    const t0 = performance.now();
    for (let i = 0; i < 10000; i++) {
      sim.step(1 / 240, IDLE);
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(150);
  });

  it('transitions across all 4 medieval landscapes in Endless Odyssey mode with escalating difficulty', () => {
    const config = createDefaultGameConfig(314);
    const sim = new GameSimulation(config);
    const visitedBiomes: string[] = [];

    sim.onEvent((e) => {
      if (e.type === 'biome_changed') {
        visitedBiomes.push(e.toBiomeId);
      }
    });

    sim.setStartBiome(0, true);
    sim.startRun(314);
    sim.clearObstaclesForTest();

    // Advance 195s at 240Hz -> unlocks harvest_realm (62s), sky_citadel (124s), moon_dominion (186s)
    for (let i = 0; i < 195 * 240; i++) {
      sim.step(1 / 240, IDLE);
    }

    const snap = sim.getSnapshot();
    expect(visitedBiomes).toEqual(['harvest_realm', 'sky_citadel', 'moon_dominion']);
    expect(snap.biome.id).toBe('moon_dominion');
    expect(snap.biome.difficultyRank).toBe(4);
    expect(snap.biome.sectors).toBe(8);
    expect(snap.wallSpeed).toBeGreaterThan(280);
  });

  it('maintains spacious clearance around the wizard and deducts 1 heart immediately on leading-edge contact', () => {
    const config = createDefaultGameConfig(42);
    // Generous open space between the central fountain rim and the wizard's inner hitbox edge
    expect(config.playerOrbitRadius - config.playerRadialHalfSize - config.coreRadius).toBeGreaterThanOrEqual(24);

    const sim = new GameSimulation(config);
    sim.startRun(42);
    sim.clearObstaclesForTest();
    expect(sim.getSnapshot().player.hp).toBe(3);

    // Place a wall 1 world unit outside the wizard's leading radial hitbox edge: full 3 hearts before contact
    sim.injectWallForTest({
      sector: 0,
      sectorCount: 6,
      distance: config.playerOrbitRadius + config.playerRadialHalfSize + 1.0,
      thickness: config.wallThickness,
      stageId: 'ek_village',
    });

    // Step 1 tick (wall moves ~0.51u inward, still ~0.49u clear) -> still 3 hearts
    sim.step(1 / 240, IDLE);
    expect(sim.getSnapshot().player.hp).toBe(3);

    // Step 1 more tick (wall crosses playerOrbitRadius + playerRadialHalfSize) -> immediately loses 1 heart (3 -> 2)!
    sim.step(1 / 240, IDLE);
    expect(sim.getSnapshot().phase).toBe('playing');
    expect(sim.getSnapshot().player.hp).toBe(2);
    expect(sim.getSnapshot().player.invulnSec).toBeGreaterThan(0);
  });

  it('grants 5 fireball charges that blow up walls ahead in flames and let the wizard pass through safely', () => {
    const config = createDefaultGameConfig(88);
    const sim = new GameSimulation(config);
    const events: EngineEvent[] = [];
    sim.onEvent((e) => events.push(e));

    sim.startRun(88);
    sim.clearObstaclesForTest();

    expect(sim.getSnapshot().fireballCharges).toBe(5);
    expect(sim.getSnapshot().maxFireballCharges).toBe(5);

    // Place a solid wall directly in front of the wizard in sector 0 (which would normally kill them)
    sim.injectWallForTest({
      sector: 0,
      sectorCount: 6,
      distance: config.playerOrbitRadius + 65,
      thickness: config.wallThickness,
      stageId: 'ek_village',
    });

    // Cast fireball as Master Wizard: consumes 1 charge (5 -> 4) and spawns a red fireball
    expect(sim.castFireball()).toBe(true);
    expect(sim.getSnapshot().fireballCharges).toBe(4);
    expect(sim.getSnapshot().fireballs.length).toBe(1);
    expect(sim.getSnapshot().fireballs[0]!.element).toBe('red');

    // Immediate double-tap during cooldown should not accidentally burn a second charge
    expect(sim.castFireball()).toBe(false);

    // Step forward 0.6s: fireball hits & destroys wall in red flames, and wizard passes straight through safely!
    let sawRedExplosion = false;
    for (let i = 0; i < 144; i++) {
      sim.step(1 / 240, IDLE);
      if (sim.getSnapshot().explosions.some((e) => e.element === 'red')) {
        sawRedExplosion = true;
      }
    }

    const afterPass = sim.getSnapshot();
    expect(afterPass.phase).toBe('playing');
    expect(afterPass.player.alive).toBe(true);
    expect(afterPass.walls.length).toBe(0);
    expect(afterPass.wallsCleared).toBe(1);
    expect(sawRedExplosion).toBe(true);
    expect(events.some((e) => e.type === 'fireball_cast' && e.remainingCharges === 4)).toBe(true);
    expect(events.some((e) => e.type === 'wall_destroyed' && e.sector === 0)).toBe(true);

    // Spend remaining 4 charges with cooldown spacing, then verify 6th cast fails at 0 charges
    for (let c = 0; c < 4; c++) {
      for (let t = 0; t < 48; t++) sim.step(1 / 240, IDLE);
      expect(sim.castFireball()).toBe(true);
    }
    expect(sim.getSnapshot().fireballCharges).toBe(0);
    for (let t = 0; t < 48; t++) sim.step(1 / 240, IDLE);
    expect(sim.castFireball()).toBe(false);

    // Switch to Elder Witch & restart: restores all 5 charges and shoots green witchfire fireballs & explosions
    sim.setAdventurerSkin('elder_witch');
    sim.startRun(89);
    sim.clearObstaclesForTest();
    expect(sim.getSnapshot().fireballCharges).toBe(5);
    expect(sim.getSnapshot().player.skin).toBe('elder_witch');

    sim.injectWallForTest({
      sector: 0,
      sectorCount: 6,
      distance: config.playerOrbitRadius + 65,
      thickness: config.wallThickness,
      stageId: 'ek_village',
    });

    expect(sim.castFireball()).toBe(true);
    expect(sim.getSnapshot().fireballs[0]!.element).toBe('green');

    let sawGreenExplosion = false;
    for (let i = 0; i < 144; i++) {
      sim.step(1 / 240, IDLE);
      if (sim.getSnapshot().explosions.some((e) => e.element === 'green')) {
        sawGreenExplosion = true;
      }
    }
    expect(sawGreenExplosion).toBe(true);
    expect(sim.getSnapshot().phase).toBe('playing');
    expect(sim.getSnapshot().walls.length).toBe(0);
  });

  it('recharges +1 fireball on stage advance and +2 on realm advance without exceeding max charges', () => {
    const config = createDefaultGameConfig(101);
    const sim = new GameSimulation(config);
    sim.setStartBiome(0, true);
    sim.startRun(101);
    sim.clearObstaclesForTest();

    // Spend 3 fireball charges (5 -> 2)
    for (let c = 0; c < 3; c++) {
      expect(sim.castFireball()).toBe(true);
      for (let t = 0; t < 48; t++) sim.step(1 / 240, IDLE);
    }
    expect(sim.getSnapshot().fireballCharges).toBe(2);

    // Advance past Stage 2 threshold (10s) -> +1 Fireball (2 -> 3)
    while (sim.getSnapshot().elapsedSec < 10.5) {
      sim.step(1 / 240, IDLE);
    }
    expect(sim.getSnapshot().stageIndex).toBe(1);
    expect(sim.getSnapshot().fireballCharges).toBe(3);

    // Spend all 3 remaining charges (3 -> 0) before advancing into Harvest Realm (62s)
    while (sim.getSnapshot().elapsedSec < 60.0) {
      sim.step(1 / 240, IDLE);
    }
    while (sim.getSnapshot().fireballCharges > 0) {
      expect(sim.castFireball()).toBe(true);
      for (let t = 0; t < 48; t++) sim.step(1 / 240, IDLE);
    }
    expect(sim.getSnapshot().fireballCharges).toBe(0);

    // Cross into Harvest Realm (62s) -> +2 Fireballs (0 -> 2)
    while (sim.getSnapshot().elapsedSec < 62.5) {
      sim.step(1 / 240, IDLE);
    }
    expect(sim.getSnapshot().biome.id).toBe('harvest_realm');
    expect(sim.getSnapshot().fireballCharges).toBe(2);

    // Verify cap at maxFireballCharges (5) across later stage transitions
    while (sim.getSnapshot().elapsedSec < 120.0) {
      sim.step(1 / 240, IDLE);
    }
    expect(sim.getSnapshot().fireballCharges).toBe(5);
  });

  it('runs Monster Siege with 360-degree creatures (no walls) and lets fireballs slay charging monsters', () => {
    const config = createDefaultGameConfig(707);
    const siegeIndex = config.biomes.findIndex((b) => b.id === 'monster_siege');
    expect(siegeIndex).toBe(4);

    const sim = new GameSimulation(config);
    const events: EngineEvent[] = [];
    sim.onEvent((e) => events.push(e));
    sim.setStartBiome(siegeIndex, false);
    sim.startRun(707);

    const startSnap = sim.getSnapshot();
    expect(startSnap.biome.mode).toBe('creatures');
    expect(startSnap.walls.length).toBe(0);
    expect(startSnap.dividers.length).toBe(0);
    expect(startSnap.creatures.length).toBeGreaterThan(0);

    // Clear and test fireball slaying a charging Crimson Dragon directly ahead
    sim.clearObstaclesForTest();
    sim.injectCreatureForTest({
      kind: 'dragon',
      angle: sim.getSnapshot().player.angle,
      distance: config.playerOrbitRadius + 85,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 15.5,
      angularHalfWidth: 0.22,
      renderSize: 48,
      stageId: 'ms_dragons',
      animTime: 0,
    });

    expect(sim.castFireball()).toBe(true);
    for (let i = 0; i < 120; i++) {
      sim.step(1 / 240, IDLE);
    }

    const afterBlast = sim.getSnapshot();
    expect(afterBlast.phase).toBe('playing');
    expect(afterBlast.creatures.length).toBe(0);
    expect(afterBlast.wallsCleared).toBe(1);
    expect(events.some((e) => e.type === 'creature_slain' && e.kind === 'dragon')).toBe(true);

    // Inject a Goblin directly ahead without casting -> removes 1 heart (3 -> 2) and disperses the goblin!
    sim.injectCreatureForTest({
      kind: 'goblin',
      angle: sim.getSnapshot().player.angle,
      distance: config.playerOrbitRadius + 24,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 9.5,
      angularHalfWidth: 0.125,
      renderSize: 28,
      stageId: 'ms_goblins',
      animTime: 0,
    });

    for (let i = 0; i < 80; i++) {
      sim.step(1 / 240, IDLE);
    }
    expect(sim.getSnapshot().phase).toBe('playing');
    expect(sim.getSnapshot().player.hp).toBe(2);
    expect(sim.getSnapshot().creatures.length).toBe(0);
  });

  it('supports Frost Nova, Arcane Dash, Chain Lightning, and Roguelike Wave Boons in Monster Siege', () => {
    const config = createDefaultGameConfig(909);
    const siegeIndex = config.biomes.findIndex((b) => b.id === 'monster_siege');
    const sim = new GameSimulation(config);
    sim.setStartBiome(siegeIndex, false);
    sim.startRun(909);
    sim.clearObstaclesForTest();

    // 1. Frost Nova shatters close creatures (< 172u) and chills distant ones
    sim.injectCreatureForTest({
      kind: 'goblin',
      angle: 0.5,
      distance: 130,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 9.5,
      angularHalfWidth: 0.125,
      renderSize: 28,
      stageId: 'ms_goblins',
      animTime: 0,
    });
    sim.injectCreatureForTest({
      kind: 'skeleton',
      angle: 2.0,
      distance: 300,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 10.5,
      angularHalfWidth: 0.135,
      renderSize: 30,
      stageId: 'ms_skeletons',
      animTime: 0,
    });

    expect(sim.castFrostNova()).toBe(true);
    expect(sim.castFrostNova()).toBe(false); // on cooldown
    const afterFrost = sim.getSnapshot();
    expect(afterFrost.creatures.length).toBe(1); // goblin shattered, distant skeleton remains
    expect(afterFrost.kills).toBe(1);
    expect(afterFrost.abilities.frostSlowSec).toBeGreaterThan(2.5);
    expect(afterFrost.frostWaves.length).toBe(1);

    // 2. Chain Lightning chains across up to 4 nearby monsters
    sim.clearObstaclesForTest();
    for (let i = 0; i < 4; i++) {
      sim.injectCreatureForTest({
        kind: 'orc',
        angle: 0.4 + i * 0.22,
        distance: 190 + i * 10,
        speedMul: 1.0,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: 12.5,
        angularHalfWidth: 0.155,
        renderSize: 34,
        stageId: 'ms_orcs',
        animTime: 0,
      });
    }
    expect(sim.castChainLightning()).toBe(true);
    const afterZap = sim.getSnapshot();
    expect(afterZap.creatures.length).toBe(0);
    expect(afterZap.kills).toBe(5);
    expect(afterZap.lightningBolts.length).toBe(1);
    expect(afterZap.lightningBolts[0]!.points.length).toBe(5); // wizard + 4 chained orcs

    // 3. Arcane Dash phase-blinks around the orbit, grants brief invuln, and slays a monster along the arc
    const startAngle = sim.getSnapshot().player.angle;
    sim.injectCreatureForTest({
      kind: 'dark_knight',
      angle: startAngle + 0.6,
      distance: config.playerOrbitRadius + 8,
      speedMul: 1.0,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 12.5,
      angularHalfWidth: 0.155,
      renderSize: 34,
      stageId: 'ms_dark_knights',
      animTime: 0,
    });
    expect(sim.castArcaneDash(1)).toBe(true);
    const afterDash = sim.getSnapshot();
    expect(afterDash.creatures.length).toBe(0);
    expect(afterDash.kills).toBe(6); // 6th kill triggers +1 Fireball recharge if below max
    expect(afterDash.player.invulnSec).toBeGreaterThan(0.35);
    expect(afterDash.dashGhosts.length).toBe(4);

    // 4. Advancing into Wave 2 (30s) offers 3 Roguelike Upgrades and pauses in 'boon' phase until picked
    sim.clearObstaclesForTest();
    while (sim.getSnapshot().phase === 'playing' && sim.getSnapshot().elapsedSec < 31) {
      sim.step(1 / 240, IDLE);
    }
    const boonSnap = sim.getSnapshot();
    expect(boonSnap.phase).toBe('boon');
    expect(boonSnap.waveNumber).toBe(2);
    expect(boonSnap.pendingBoons.length).toBe(3);

    expect(sim.pickBoon(0)).toBe(true);
    const resumedSnap = sim.getSnapshot();
    expect(resumedSnap.phase).toBe('playing');
    expect(resumedSnap.activeBoons.length).toBe(1);
    expect(resumedSnap.pendingBoons.length).toBe(0);
  });

  it('applies single-stat roguelike upgrades one at a time, stacks ranks, and filters ineligible offers', () => {
    const config = createDefaultGameConfig(4242);
    const siegeIndex = config.biomes.findIndex((b) => b.id === 'monster_siege');
    const sim = new GameSimulation(config);
    sim.setStartBiome(siegeIndex, false);
    sim.startRun(4242);
    sim.clearObstaclesForTest();

    const base = sim.getSnapshot();
    expect(base.abilities.maxFireballCharges).toBe(5);
    const baseDashCd = base.abilities.dashMaxCd;
    const baseFrostCd = base.abilities.frostNovaMaxCd;
    const baseLightningCd = base.abilities.lightningMaxCd;

    // 1. Ember Quiver adds strictly +1 max fireball (and stacks to 7 on second pick), without touching cooldowns
    expect(sim.applyBoonForTest('fireball_ammo')).toBe(true);
    expect(sim.applyBoonForTest('fireball_ammo')).toBe(true);
    let snap = sim.getSnapshot();
    expect(snap.abilities.maxFireballCharges).toBe(7);
    expect(snap.abilities.dashMaxCd).toBe(baseDashCd);
    expect(snap.abilities.frostNovaMaxCd).toBe(baseFrostCd);
    expect(snap.abilities.lightningMaxCd).toBe(baseLightningCd);

    // 2. Blink Sigil reduces ONLY Arcane Dash cooldown
    expect(sim.applyBoonForTest('dash_haste')).toBe(true);
    snap = sim.getSnapshot();
    expect(snap.abilities.dashMaxCd).toBeLessThan(baseDashCd);
    expect(snap.abilities.frostNovaMaxCd).toBe(baseFrostCd);
    expect(snap.abilities.lightningMaxCd).toBe(baseLightningCd);

    // 3. Glacial Haste reduces ONLY Frost Nova cooldown
    expect(sim.applyBoonForTest('frost_haste')).toBe(true);
    snap = sim.getSnapshot();
    expect(snap.abilities.frostNovaMaxCd).toBeLessThan(baseFrostCd);
    expect(snap.abilities.lightningMaxCd).toBe(baseLightningCd);

    // 4. Storm Conduit reduces ONLY Chain Lightning cooldown
    expect(sim.applyBoonForTest('lightning_haste')).toBe(true);
    snap = sim.getSnapshot();
    expect(snap.abilities.lightningMaxCd).toBeLessThan(baseLightningCd);

    // 5. Heart Vessel adds strictly +1 max heart (3 -> 4 -> 5 cap)
    expect(sim.applyBoonForTest('heart_vessel')).toBe(true);
    expect(sim.applyBoonForTest('heart_vessel')).toBe(true);
    snap = sim.getSnapshot();
    expect(snap.player.maxHp).toBe(5);
    expect(snap.player.hp).toBe(5);

    // 6. Arcane Aegis grants shield; when full HP (5/5) + shielded, Wave 2 (30s) offer excludes heart_mend, heart_vessel, and aegis
    expect(sim.applyBoonForTest('aegis')).toBe(true);
    while (sim.getSnapshot().phase === 'playing' && sim.getSnapshot().elapsedSec < 31) {
      sim.clearObstaclesForTest();
      sim.step(1 / 240, IDLE);
    }
    const offered = sim.getSnapshot().pendingBoons;
    expect(sim.getSnapshot().phase).toBe('boon');
    expect(offered.length).toBe(3);
    expect(offered.some((b) => b.id === 'heart_mend')).toBe(false);
    expect(offered.some((b) => b.id === 'heart_vessel')).toBe(false);
    expect(offered.some((b) => b.id === 'aegis')).toBe(false);
  });

  it('supports infinite 30s waves, 5-wave monster tier escalation, and ranged enemy attacks with Frost Nova counterplay', () => {
    const config = createDefaultGameConfig(7777);
    const siegeIndex = config.biomes.findIndex((b) => b.id === 'monster_siege');
    const sim = new GameSimulation(config);
    sim.setStartBiome(siegeIndex, false);
    sim.setAutoPickBoons(true);
    sim.startRun(7777);
    sim.clearObstaclesForTest();

    const w1Speed = sim.getSnapshot().wallSpeed;
    expect(sim.getSnapshot().waveNumber).toBe(1);
    expect(sim.getSnapshot().siegeTier).toBe(1);

    // Advance 155 seconds cleanly into Wave 6 (Tier II Bloodmoon) — proves infinite waves past 5 and monotonic speed ramp
    for (let i = 0; i < 155 * 60; i++) {
      sim.clearObstaclesForTest();
      sim.step(1 / 60, IDLE);
    }
    const w6Snap = sim.getSnapshot();
    expect(w6Snap.waveNumber).toBe(6);
    expect(w6Snap.siegeTier).toBe(2);
    expect(w6Snap.wallSpeed).toBeGreaterThan(w1Speed * 1.25);

    // Inject a ranged Skeleton Archer aimed directly at the wizard and verify telegraph -> arrow shot -> 1 heart damage
    sim.clearObstaclesForTest();
    const playerAngle = sim.getSnapshot().player.angle;
    sim.injectCreatureForTest({
      kind: 'skeleton',
      angle: playerAngle,
      distance: 240,
      speedMul: 0.4,
      angularDrift: 0,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: 10.5,
      angularHalfWidth: 0.135,
      renderSize: 40,
      stageId: 'ms_skeletons',
      animTime: 0,
      hp: 2,
      maxHp: 2,
      eliteTier: 1,
      rangedKind: 'bone_arrow',
      shootCooldown: 0.05,
      telegraphSec: 0,
    });

    // Step 0.7s so the archer telegraphs (0.48s) and fires a bone_arrow projectile
    let sawTelegraph = false;
    let sawProjectile = false;
    for (let i = 0; i < 180; i++) {
      sim.step(1 / 240, IDLE);
      const s = sim.getSnapshot();
      if (s.creatures.some((c) => c.telegraphSec > 0)) sawTelegraph = true;
      if (s.enemyProjectiles.some((p) => p.kind === 'bone_arrow')) sawProjectile = true;
    }
    expect(sawTelegraph).toBe(true);
    expect(sawProjectile).toBe(true);

    // Frost Nova shatters incoming bone arrows inside the ring
    expect(sim.castFrostNova()).toBe(true);
    expect(sim.getSnapshot().enemyProjectiles.length).toBe(0);
  });
});
