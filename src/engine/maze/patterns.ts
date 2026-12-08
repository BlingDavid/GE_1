import type { MazeChunk, MazeTier, RadialDivider, WallSegment } from '../core/types';
import type { SeededRandom } from '../core/prng';
import { wrapSector } from '../math/polar';

export interface PatternBuildContext {
  sectorCount: number;
  startDistance: number;
  wallThickness: number;
  ringSpacing: number;
  entrySector: number;
  stageId: string;
  rng: SeededRandom;
}

type RawWall = Omit<WallSegment, 'id' | 'passed'>;
type RawDivider = Omit<RadialDivider, 'id'>;

function buildRingWithGaps(
  distance: number,
  thickness: number,
  sectorCount: number,
  gapSectors: readonly number[],
  stageId: string,
): RawWall[] {
  const gaps = new Set(gapSectors.map((s) => wrapSector(s, sectorCount)));
  if (gaps.size === 0) {
    throw new Error('Invariant violation: a maze ring must contain at least one open gap sector');
  }
  const walls: RawWall[] = [];
  for (let s = 0; s < sectorCount; s++) {
    if (!gaps.has(s)) {
      walls.push({
        sector: s,
        sectorCount,
        distance,
        thickness,
        stageId,
      });
    }
  }
  return walls;
}

function boundaryBetween(sector: number, dir: -1 | 1, sectorCount: number): number {
  return dir === 1 ? wrapSector(sector + 1, sectorCount) : wrapSector(sector, sectorCount);
}

/**
 * Tier 1: Wide Gate — a single curved arc ring with two adjacent open lanes.
 */
export function buildWideGatePattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const shift = rng.nextInt(-1, 1);
  const gapA = wrapSector(entrySector + shift, sectorCount);
  const gapB = wrapSector(gapA + 1, sectorCount);

  const walls = buildRingWithGaps(startDistance, wallThickness, sectorCount, [gapA, gapB], stageId);
  return {
    name: 'Wide Gate',
    tier: 1,
    walls,
    dividers: [],
    totalDepth: ringSpacing * 1.12,
    exitSector: gapA,
  };
}

/**
 * Tier 1: Alternating Split — rhythmic opposing open lanes.
 */
export function buildAlternatingSplitPattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const walls: RawWall[] = [];
  const baseOffset = wrapSector(entrySector + (rng.chance(0.5) ? 0 : 1), sectorCount);
  const rings = 3;

  for (let i = 0; i < rings; i++) {
    const dist = startDistance + i * ringSpacing * 1.04;
    const parity = i % 2;
    const gaps: number[] = [];
    for (let s = 0; s < sectorCount; s++) {
      if ((s + parity) % 2 === 0) {
        gaps.push(wrapSector(baseOffset + s, sectorCount));
      }
    }
    walls.push(...buildRingWithGaps(dist, wallThickness, sectorCount, gaps, stageId));
  }

  const exitSector = wrapSector(baseOffset + ((rings - 1) % 2), sectorCount);
  return {
    name: 'Alternating Split',
    tier: 1,
    walls,
    dividers: [],
    totalDepth: rings * ringSpacing * 1.04 + ringSpacing * 0.38,
    exitSector,
  };
}

/**
 * Tier 2: Spiral Descent — stepped single-gap rings sweeping smoothly clockwise or counter-clockwise.
 */
export function buildSpiralPattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const dir: -1 | 1 = rng.chance(0.5) ? 1 : -1;
  const steps = Math.min(sectorCount, rng.nextInt(4, 5));
  const walls: RawWall[] = [];
  const stepDist = ringSpacing * 0.85;

  let currentGap = wrapSector(entrySector + dir, sectorCount);
  for (let i = 0; i < steps; i++) {
    const dist = startDistance + i * stepDist;
    walls.push(...buildRingWithGaps(dist, wallThickness, sectorCount, [currentGap], stageId));
    if (i < steps - 1) {
      currentGap = wrapSector(currentGap + dir, sectorCount);
    }
  }

  return {
    name: 'Spiral Descent',
    tier: 2,
    walls,
    dividers: [],
    totalDepth: steps * stepDist + ringSpacing * 0.62,
    exitSector: currentGap,
  };
}

/**
 * Tier 2: Twin Archway — two symmetric openings narrowing into a single funnel exit.
 */
export function buildFunnelPattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const dir: -1 | 1 = rng.chance(0.5) ? 1 : -1;
  const walls: RawWall[] = [];
  const g0 = wrapSector(entrySector, sectorCount);
  const g0Opposite = wrapSector(g0 + Math.floor(sectorCount / 2), sectorCount);
  const g1 = wrapSector(g0 + dir, sectorCount);
  const g2 = wrapSector(g1 + dir, sectorCount);

  walls.push(...buildRingWithGaps(startDistance, wallThickness, sectorCount, [g0, g0Opposite], stageId));
  walls.push(
    ...buildRingWithGaps(
      startDistance + ringSpacing,
      wallThickness,
      sectorCount,
      [g1, wrapSector(g1 + dir, sectorCount)],
      stageId,
    ),
  );
  walls.push(...buildRingWithGaps(startDistance + ringSpacing * 2, wallThickness, sectorCount, [g2], stageId));

  return {
    name: 'Twin Funnel',
    tier: 2,
    walls,
    dividers: [],
    totalDepth: ringSpacing * 3.05,
    exitSector: g2,
  };
}

/**
 * Tier 3: Curved Corridor Maze — combines curved arc walls with radial divider posts
 * forming genuine curved hallways through the medieval landscape.
 */
export function buildCurvedCorridorPattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const dir: -1 | 1 = rng.chance(0.5) ? 1 : -1;
  const walls: RawWall[] = [];
  const dividers: RawDivider[] = [];
  const corridorDepth = ringSpacing * 1.12;
  const segments = 3;

  let gap = wrapSector(entrySector, sectorCount);
  for (let i = 0; i < segments; i++) {
    const dInner = startDistance + i * corridorDepth;
    const dOuter = dInner + corridorDepth;
    const nextGap = wrapSector(gap + dir, sectorCount);

    walls.push(...buildRingWithGaps(dInner, wallThickness, sectorCount, [gap], stageId));

    const blockedBoundary = boundaryBetween(gap, (dir * -1) as -1 | 1, sectorCount);
    dividers.push({
      boundaryIndex: blockedBoundary,
      sectorCount,
      innerDistance: dInner + wallThickness * 0.5,
      outerDistance: dOuter,
      halfWidthRad: 0.042,
      stageId,
    });

    const farBoundary = boundaryBetween(nextGap, dir, sectorCount);
    if (farBoundary !== blockedBoundary) {
      dividers.push({
        boundaryIndex: farBoundary,
        sectorCount,
        innerDistance: dInner + wallThickness * 0.5,
        outerDistance: dOuter,
        halfWidthRad: 0.042,
        stageId,
      });
    }

    gap = nextGap;
  }

  const finalDist = startDistance + segments * corridorDepth;
  walls.push(...buildRingWithGaps(finalDist, wallThickness, sectorCount, [gap], stageId));

  return {
    name: 'Curved Corridor',
    tier: 3,
    walls,
    dividers,
    totalDepth: (segments + 1) * corridorDepth + ringSpacing * 0.38,
    exitSector: gap,
  };
}

/**
 * Tier 4: Switchback Labyrinth — brisk corridor run followed by a sharp hairpin reversal.
 */
export function buildSwitchbackLabyrinthPattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const firstDir: -1 | 1 = rng.chance(0.5) ? 1 : -1;
  const secondDir: -1 | 1 = (firstDir * -1) as -1 | 1;
  const stepDist = ringSpacing * 1.08;

  const walls: RawWall[] = [];
  const dividers: RawDivider[] = [];

  const g0 = wrapSector(entrySector, sectorCount);
  const g1 = wrapSector(g0 + firstDir, sectorCount);
  const g2 = wrapSector(g1 + firstDir, sectorCount);
  const g3 = wrapSector(g2 + secondDir, sectorCount);
  const g4 = wrapSector(g3 + secondDir, sectorCount);

  const sequence: Array<{ gap: number; nextDir: -1 | 1 | null }> = [
    { gap: g0, nextDir: firstDir },
    { gap: g1, nextDir: firstDir },
    { gap: g2, nextDir: secondDir },
    { gap: g3, nextDir: secondDir },
    { gap: g4, nextDir: null },
  ];

  for (let i = 0; i < sequence.length; i++) {
    const item = sequence[i]!;
    const dInner = startDistance + i * stepDist;
    walls.push(...buildRingWithGaps(dInner, wallThickness, sectorCount, [item.gap], stageId));

    if (item.nextDir !== null) {
      const backWallBoundary = boundaryBetween(item.gap, (item.nextDir * -1) as -1 | 1, sectorCount);
      dividers.push({
        boundaryIndex: backWallBoundary,
        sectorCount,
        innerDistance: dInner + wallThickness * 0.5,
        outerDistance: dInner + stepDist,
        halfWidthRad: 0.044,
        stageId,
      });
    }
  }

  return {
    name: 'Switchback Labyrinth',
    tier: 4,
    walls,
    dividers,
    totalDepth: sequence.length * stepDist + ringSpacing * 0.52,
    exitSector: g4,
  };
}

/**
 * Tier 4: Double Helix Gauntlet — dense fortress gauntlet with alternating guard dividers.
 */
export function buildDoubleHelixPattern(ctx: PatternBuildContext): MazeChunk {
  const { sectorCount, startDistance, wallThickness, ringSpacing, entrySector, stageId, rng } = ctx;
  const dir: -1 | 1 = rng.chance(0.5) ? 1 : -1;
  const stepDist = ringSpacing * 0.9;
  const steps = Math.max(5, Math.min(7, sectorCount));

  const walls: RawWall[] = [];
  const dividers: RawDivider[] = [];
  let gap = wrapSector(entrySector, sectorCount);

  for (let i = 0; i < steps; i++) {
    const dInner = startDistance + i * stepDist;
    const nextGap = wrapSector(gap + dir, sectorCount);
    const twinGap = wrapSector(gap + Math.floor(sectorCount / 2), sectorCount);

    const gaps = i < 2 ? [gap, twinGap] : [gap];
    walls.push(...buildRingWithGaps(dInner, wallThickness, sectorCount, gaps, stageId));

    if (i < steps - 1 && i % 2 === 0) {
      const guardBoundary = boundaryBetween(gap, (dir * -1) as -1 | 1, sectorCount);
      dividers.push({
        boundaryIndex: guardBoundary,
        sectorCount,
        innerDistance: dInner + wallThickness * 0.5,
        outerDistance: dInner + stepDist,
        halfWidthRad: 0.042,
        stageId,
      });
    }
    gap = nextGap;
  }

  return {
    name: 'Helix Gauntlet',
    tier: 4,
    walls,
    dividers,
    totalDepth: steps * stepDist + ringSpacing * 0.6,
    exitSector: wrapSector(gap - dir, sectorCount),
  };
}

export type PatternBuilder = (ctx: PatternBuildContext) => MazeChunk;

export function getPatternPoolForTier(tier: MazeTier): readonly PatternBuilder[] {
  switch (tier) {
    case 1:
      return [buildWideGatePattern, buildAlternatingSplitPattern, buildFunnelPattern];
    case 2:
      return [buildAlternatingSplitPattern, buildSpiralPattern, buildFunnelPattern];
    case 3:
      return [buildSpiralPattern, buildCurvedCorridorPattern, buildFunnelPattern, buildAlternatingSplitPattern];
    case 4:
      return [
        buildCurvedCorridorPattern,
        buildSwitchbackLabyrinthPattern,
        buildDoubleHelixPattern,
        buildSpiralPattern,
      ];
  }
}
