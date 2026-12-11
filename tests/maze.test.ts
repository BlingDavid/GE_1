import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../src/engine/core/prng';
import {
  MazeDirector,
  computeMazeTier,
  computeSafeRingSpacing,
  isTransitionReachable,
} from '../src/engine/maze/generator';
import { CREATURE_FORMATIONS, CreatureWaveDirector } from '../src/engine/maze/creatures';
import { buildFunnelPattern } from '../src/engine/maze/patterns';
import { angularDistance, circularSectorDistance } from '../src/engine/math/polar';
import { LANDSCAPE_BIOMES } from '../src/game/biomes';
import { MONSTER_SIEGE } from '../src/game/landscapes/monsterSiege';

describe('SeededRandom & MazeDirector', () => {
  it('produces identical sequences for identical seeds', () => {
    const a = new SeededRandom(424242);
    const b = new SeededRandom(424242);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('rejects invalid PRNG and MazeDirector parameters cleanly', () => {
    expect(() => new SeededRandom(Number.NaN)).toThrow(RangeError);
    expect(() => new SeededRandom(1).nextInt(5, 2)).toThrow(RangeError);
    expect(() => new SeededRandom(1).pick([])).toThrow(RangeError);
    expect(
      () => new MazeDirector({ playerAngularSpeed: 0, wallThickness: 24, seed: 1 }),
    ).toThrow(RangeError);
    expect(
      () => new MazeDirector({ playerAngularSpeed: 6, wallThickness: -1, seed: 1 }),
    ).toThrow(RangeError);
  });

  it('escalates maze tier monotonically with survival time', () => {
    expect(computeMazeTier(0)).toBe(1);
    expect(computeMazeTier(17.5)).toBe(1);
    expect(computeMazeTier(20)).toBe(2);
    expect(computeMazeTier(36)).toBe(3);
    expect(computeMazeTier(55)).toBe(4);
  });

  it('guarantees every generated ring across all landscapes & stages has at least one passable gap', () => {
    const director = new MazeDirector({
      playerAngularSpeed: 6.6,
      wallThickness: 24,
      seed: 9001,
    });

    let dividerChunksSeen = 0;

    for (const biome of LANDSCAPE_BIOMES) {
      for (const stage of biome.stages) {
        for (let i = 0; i < 8; i++) {
          const speed = Math.min(biome.maxWallSpeed, biome.baseWallSpeed * stage.speedMultiplier);
          const chunk = director.generateNextChunk(biome, stage, stage.startTimeSec + 2, speed, 425);
          expect(chunk.walls.length).toBeGreaterThan(0);
          expect(chunk.totalDepth).toBeGreaterThan(0);
          expect(chunk.exitSector).toBeGreaterThanOrEqual(0);
          expect(chunk.exitSector).toBeLessThan(biome.sectors);
          expect(chunk.walls[0]!.stageId).toBe(stage.id);

          if (chunk.dividers.length > 0) {
            dividerChunksSeen++;
          }

          const rings = new Map<number, Set<number>>();
          for (const w of chunk.walls) {
            const key = Math.round(w.distance * 10);
            let set = rings.get(key);
            if (!set) {
              set = new Set<number>();
              rings.set(key, set);
            }
            set.add(w.sector);
          }

          for (const occupied of rings.values()) {
            expect(occupied.size).toBeLessThan(biome.sectors);
          }
        }
      }
    }

    expect(dividerChunksSeen).toBeGreaterThan(0);
  });

  it('computes solvable ring spacing that passes reachability validation even at top speed', () => {
    for (const biome of LANDSCAPE_BIOMES) {
      const spacing = computeSafeRingSpacing(biome.sectors, biome.maxWallSpeed, 6.6, 24, 1, 1.48);
      expect(
        isTransitionReachable(0, 1, biome.sectors, spacing, biome.maxWallSpeed, 6.6, 1.32),
      ).toBe(true);
    }

    expect(isTransitionReachable(0, 2, 6, 10, 400, 5.0, 1.32)).toBe(false);
  });

  it('keeps Twin Funnel middle-ring openings symmetrically within 1 sector of the exit gap', () => {
    for (const sectorCount of [6, 7, 8]) {
      for (let seed = 1; seed <= 12; seed++) {
        const chunk = buildFunnelPattern({
          sectorCount,
          startDistance: 400,
          wallThickness: 24,
          ringSpacing: 96,
          entrySector: seed % sectorCount,
          stageId: 'ek_village',
          rng: new SeededRandom(seed),
        });
        // Middle ring is at startDistance + ringSpacing = 496
        const midOccupied = new Set(
          chunk.walls.filter((w) => Math.abs(w.distance - 496) < 1).map((w) => w.sector),
        );
        const midOpen: number[] = [];
        for (let s = 0; s < sectorCount; s++) {
          if (!midOccupied.has(s)) {
            midOpen.push(s);
          }
        }
        expect(midOpen.length).toBe(2);
        for (const openSector of midOpen) {
          expect(circularSectorDistance(openSector, chunk.exitSector, sectorCount)).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('spawns all 6 synchronized Monster Siege formations (lines, columns, wedges, pincers, spirals, cross) with guaranteed safe lanes', () => {
    const director = new CreatureWaveDirector({
      playerOrbitRadius: 68,
      playerAngularSpeed: 6.4,
      seed: 1337,
    });
    const stage = MONSTER_SIEGE.stages[0]!;
    const waves = CREATURE_FORMATIONS.map(() => director.generateNextWave(stage, 145, 420));

    // Opening 6 waves showcase every distinct formation once
    expect(waves.map((w) => w.formation)).toEqual([...CREATURE_FORMATIONS]);

    // 1. phalanx_line: all monsters march at identical radius and identical speed in unison
    const phalanx = waves[0]!;
    expect(phalanx.creatures.length).toBeGreaterThanOrEqual(5);
    const firstDist = phalanx.creatures[0]!.distance;
    const firstSpeed = phalanx.creatures[0]!.speedMul;
    for (const c of phalanx.creatures) {
      expect(c.distance).toBe(firstDist);
      expect(c.speedMul).toBe(firstSpeed);
      expect(c.weaveAmp).toBe(0);
    }

    // 2. charge_column: monsters line up directly behind each other on shared radial rays
    const column = waves[1]!;
    const uniqueColumnAngles = new Set(column.creatures.map((c) => c.angle.toFixed(4)));
    expect(uniqueColumnAngles.size).toBeGreaterThanOrEqual(2);
    expect(column.creatures.length).toBeGreaterThanOrEqual(uniqueColumnAngles.size * 3);

    // 3. spear_wedge: single vanguard tip at front (420) followed by symmetric pairs behind
    const wedge = waves[2]!;
    const minDist = Math.min(...wedge.creatures.map((c) => c.distance));
    const frontUnits = wedge.creatures.filter((c) => Math.abs(c.distance - minDist) < 0.01);
    expect(frontUnits.length).toBe(1);
    expect(wedge.creatures.length).toBeGreaterThanOrEqual(5);

    // Every single monster across all 6 formations stays clear of the guaranteed safe corridor
    for (const wave of waves) {
      expect(wave.creatures.length).toBeGreaterThanOrEqual(5);
      for (const c of wave.creatures) {
        expect(angularDistance(c.angle, wave.safeAngle)).toBeGreaterThan(0.6);
      }
    }
  });
});
