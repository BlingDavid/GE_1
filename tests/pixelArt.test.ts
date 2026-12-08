import { describe, expect, it } from 'vitest';
import { LANDSCAPE_BIOMES } from '../src/game/biomes';
import { refineGridTo32Bit } from '../src/engine/render/pixelCompiler';
import { getAllCharacterSpriteDefinitions } from '../src/engine/render/sprite';
import type { PixelSpriteDefinition } from '../src/engine/core/types';

function assertValidSpriteGrid(name: string, def: PixelSpriteDefinition, expectedSize?: number): void {
  expect(def.grid.length, `${name} height`).toBeGreaterThan(0);
  const width = def.grid[0]!.length;
  expect(width, `${name} width`).toBeGreaterThan(0);
  if (expectedSize !== undefined) {
    expect(def.grid.length, `${name} expected height ${expectedSize}`).toBe(expectedSize);
    expect(width, `${name} expected width ${expectedSize}`).toBe(expectedSize);
  }
  for (let y = 0; y < def.grid.length; y++) {
    const row = def.grid[y]!;
    expect(row.length, `${name} row ${y} width mismatch`).toBe(width);
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') continue;
      const color = def.palette[ch];
      expect(color, `${name} missing palette key '${ch}' at (${x},${y})`).toBeDefined();
      expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  }
}

describe('16-bit medieval pixel-art landscape & character atlas integrity', () => {
  it('verifies all 4 landscapes have 5 progressive stages (20 stages total), monotonic difficulty, and valid pixel grids', () => {
    expect(LANDSCAPE_BIOMES.length).toBe(4);

    for (let bIdx = 0; bIdx < LANDSCAPE_BIOMES.length; bIdx++) {
      const biome = LANDSCAPE_BIOMES[bIdx]!;
      expect(biome.stages.length, `${biome.id} must have 5 medieval stages`).toBe(5);
      expect(biome.difficultyRank).toBe(bIdx + 1);

      if (bIdx > 0) {
        const prev = LANDSCAPE_BIOMES[bIdx - 1]!;
        expect(biome.baseWallSpeed, `${biome.id} baseWallSpeed > ${prev.id}`).toBeGreaterThan(prev.baseWallSpeed);
        expect(biome.maxWallSpeed, `${biome.id} maxWallSpeed > ${prev.id}`).toBeGreaterThan(prev.maxWallSpeed);
        expect(biome.baseRotationSpeed, `${biome.id} baseRotationSpeed > ${prev.id}`).toBeGreaterThan(prev.baseRotationSpeed);
        expect(biome.ringSpacingScale, `${biome.id} tighter ringSpacingScale`).toBeLessThan(prev.ringSpacingScale);
        expect(biome.reverseIntervalScale, `${biome.id} quicker reversals`).toBeLessThan(prev.reverseIntervalScale);
        expect(biome.bpm, `${biome.id} higher BPM`).toBeGreaterThan(prev.bpm);
      }

      let prevStart = -1;
      for (const stage of biome.stages) {
        expect(stage.startTimeSec, `${stage.id} startTimeSec must increase`).toBeGreaterThan(prevStart);
        prevStart = stage.startTimeSec;

        expect(stage.art.wallProps.length, `${stage.id} wallProps`).toBeGreaterThanOrEqual(3);
        stage.art.wallProps.forEach((prop, idx) =>
          assertValidSpriteGrid(`${stage.id}.wallProp[${idx}]`, prop, 16),
        );
        assertValidSpriteGrid(`${stage.id}.dividerPost`, stage.art.dividerPost, 10);
        assertValidSpriteGrid(`${stage.id}.landmark[0]`, stage.art.landmarkFrames[0], 20);
        assertValidSpriteGrid(`${stage.id}.landmark[1]`, stage.art.landmarkFrames[1], 20);
        stage.art.groundProps.forEach((gp, idx) =>
          assertValidSpriteGrid(`${stage.id}.groundProp[${idx}]`, gp, 7),
        );
      }
    }
  });

  it('verifies every Wizard skin frame (Verdant Wizard, Moon Wizard, Ember Sage) is well-formed 32x32 pixel art', () => {
    const defs = getAllCharacterSpriteDefinitions();
    expect(Object.keys(defs).length).toBe(15);

    for (const [name, def] of Object.entries(defs)) {
      assertValidSpriteGrid(name, def, 32);
    }
  });

  it('refines 16x16 landscape props into crisp 32x32 32-bit pixel art and 20x20 landmarks into 40x40', () => {
    const firstStage = LANDSCAPE_BIOMES[0]!.stages[0]!;
    const refinedWall = refineGridTo32Bit(firstStage.art.wallProps[0]!);
    expect(refinedWall.width).toBe(32);
    expect(refinedWall.height).toBe(32);
    expect(refinedWall.pixels.some((p) => p !== null && /^#[0-9a-fA-F]{6}$/.test(p))).toBe(true);

    const refinedLandmark = refineGridTo32Bit(firstStage.art.landmarkFrames[0]);
    expect(refinedLandmark.width).toBe(40);
    expect(refinedLandmark.height).toBe(40);
  });
});
