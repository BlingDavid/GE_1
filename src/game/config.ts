import type { EngineConfig } from '../engine/core/types';
import { LANDSCAPE_BIOMES } from './biomes';

export function createDefaultGameConfig(seed?: number): EngineConfig {
  return {
    coreRadius: 42,
    playerOrbitRadius: 68,
    playerRadialHalfSize: 6.5,
    playerAngularHalfSize: 0.082,
    playerAngularSpeed: 6.6,
    spawnRadius: 425,
    wallThickness: 24,
    // 240Hz fixed simulation step aligns smoothly with 60Hz, 120Hz, 144Hz, and 240Hz displays
    fixedTimestep: 1 / 240,
    maxSpeedMultiplier: 1.5,
    biomes: LANDSCAPE_BIOMES,
    seed,
  };
}
