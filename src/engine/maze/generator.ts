import type { BiomeDefinition, MazeChunk, MazeTier, StageDefinition } from '../core/types';
import { SeededRandom } from '../core/prng';
import { TWO_PI, circularSectorDistance, wrapSector } from '../math/polar';
import { getPatternPoolForTier } from './patterns';

export interface MazeDirectorOptions {
  playerAngularSpeed: number;
  wallThickness: number;
  seed: number;
}

/**
 * Validates that moving from `fromSector` to `toSector` across a radial spacing `radialGap`
 * is physically reachable given `wallSpeed` and `playerAngularSpeed`, including a reaction safety factor.
 */
export function isTransitionReachable(
  fromSector: number,
  toSector: number,
  sectorCount: number,
  radialGap: number,
  wallSpeed: number,
  playerAngularSpeed: number,
  safetyFactor = 1.32,
): boolean {
  if (sectorCount < 3 || wallSpeed <= 0 || playerAngularSpeed <= 0) {
    return false;
  }
  const sectorSteps = circularSectorDistance(fromSector, toSector, sectorCount);
  const requiredAngle = (sectorSteps + 0.35) * (TWO_PI / sectorCount);
  const timeNeeded = (requiredAngle / playerAngularSpeed) * safetyFactor;
  const timeAvailable = radialGap / wallSpeed;
  return timeAvailable >= timeNeeded;
}

/**
 * Computes minimum safe radial spacing between consecutive maze rings.
 * Tighter landscapes scale down spacing slightly while NEVER falling below the mathematical reachability floor.
 */
export function computeSafeRingSpacing(
  sectorCount: number,
  wallSpeed: number,
  playerAngularSpeed: number,
  wallThickness: number,
  maxSectorJump = 1,
  safetyFactor = 1.54,
): number {
  const anglePerJump = (maxSectorJump + 0.42) * (TWO_PI / sectorCount);
  const minTravelTime = (anglePerJump / playerAngularSpeed) * safetyFactor;
  const dynamicSpacing = minTravelTime * wallSpeed;
  return Math.max(wallThickness * 4.15, dynamicSpacing);
}

/**
 * Determines base maze complexity tier from elapsed survival time (seconds).
 */
export function computeMazeTier(elapsedSec: number): MazeTier {
  if (elapsedSec < 11) return 1;
  if (elapsedSec < 25) return 2;
  if (elapsedSec < 42) return 3;
  return 4;
}

/**
 * Resolves effective maze tier combining elapsed survival time and stage/landscape minimum difficulty.
 */
export function resolveEffectiveMazeTier(elapsedSec: number, stage: StageDefinition): MazeTier {
  const timeTier = computeMazeTier(elapsedSec);
  return (Math.max(timeTier, stage.minMazeTier) as MazeTier);
}

/**
 * Procedural MazeDirector responsible for landscape-aware difficulty scaling,
 * pattern selection, tier escalation, and mathematical solvability guarantees.
 */
export class MazeDirector {
  private rng: SeededRandom;
  private readonly playerAngularSpeed: number;
  private readonly wallThickness: number;
  private lastExitSector = 0;
  private lastPatternName = '';

  constructor(options: MazeDirectorOptions) {
    if (options.playerAngularSpeed <= 0 || !Number.isFinite(options.playerAngularSpeed)) {
      throw new RangeError('playerAngularSpeed must be a positive finite number');
    }
    if (options.wallThickness <= 0 || !Number.isFinite(options.wallThickness)) {
      throw new RangeError('wallThickness must be a positive finite number');
    }
    this.playerAngularSpeed = options.playerAngularSpeed;
    this.wallThickness = options.wallThickness;
    this.rng = new SeededRandom(options.seed);
  }

  public reset(seed: number, initialSector = 0): void {
    this.rng = new SeededRandom(seed);
    this.lastExitSector = initialSector;
    this.lastPatternName = '';
  }

  public generateNextChunk(
    biome: BiomeDefinition,
    stage: StageDefinition,
    elapsedSec: number,
    wallSpeed: number,
    startDistance: number,
  ): MazeChunk {
    const tier = resolveEffectiveMazeTier(elapsedSec, stage);
    const pool = getPatternPoolForTier(tier);

    // Harder landscapes (higher difficultyRank / lower ringSpacingScale) tighten safety margin down toward 1.36x
    const baseSafety = tier >= 3 ? 1.46 : 1.62;
    const tunedSafety = Math.max(1.36, baseSafety * biome.ringSpacingScale);
    const ringSpacing = computeSafeRingSpacing(
      biome.sectors,
      wallSpeed,
      this.playerAngularSpeed,
      this.wallThickness,
      1,
      tunedSafety,
    );

    const entrySector = wrapSector(this.lastExitSector, biome.sectors);

    let builder = this.rng.pick(pool);
    let chunk = builder({
      sectorCount: biome.sectors,
      startDistance,
      wallThickness: this.wallThickness,
      ringSpacing,
      entrySector,
      stageId: stage.id,
      rng: this.rng,
    });

    if (pool.length > 1 && chunk.name === this.lastPatternName) {
      builder = this.rng.pick(pool);
      chunk = builder({
        sectorCount: biome.sectors,
        startDistance,
        wallThickness: this.wallThickness,
        ringSpacing,
        entrySector,
        stageId: stage.id,
        rng: this.rng,
      });
    }

    // Verify chunk solvability invariant: every distinct ring distance must have >= 1 open gap
    const byDistance = new Map<number, Set<number>>();
    for (const wall of chunk.walls) {
      const key = Math.round(wall.distance * 100);
      let set = byDistance.get(key);
      if (!set) {
        set = new Set<number>();
        byDistance.set(key, set);
      }
      set.add(wall.sector);
    }
    for (const occupied of byDistance.values()) {
      if (occupied.size >= biome.sectors) {
        throw new Error(`MazeDirector invariant violation in "${chunk.name}": solid wall ring with zero gaps`);
      }
    }

    this.lastExitSector = chunk.exitSector;
    this.lastPatternName = chunk.name;
    return chunk;
  }
}
