import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../src/engine/core/prng';
import {
  MazeDirector,
  computeMazeTier,
  computeSafeRingSpacing,
  isTransitionReachable,
} from '../src/engine/maze/generator';
import { buildFunnelPattern } from '../src/engine/maze/patterns';
import { circularSectorDistance } from '../src/engine/math/polar';
import { LANDSCAPE_BIOMES } from '../src/game/biomes';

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
    expect(computeMazeTier(10.5)).toBe(1);
    expect(computeMazeTier(15)).toBe(2);
    expect(computeMazeTier(35)).toBe(3);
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
});
