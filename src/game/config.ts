import type { EngineConfig } from '../engine/core/types';
import { LANDSCAPE_BIOMES } from './biomes';

export function createDefaultGameConfig(seed?: number): EngineConfig {
  return {
    // Compact central sanctuary medallion + spacious orbit track gives breathing room around the wizard
    coreRadius: 38,
    playerOrbitRadius: 74,
    // True-to-sprite 32x32 wizard hitbox (matches visible hat/cloak silhouette cleanly)
    playerRadialHalfSize: 10,
    playerAngularHalfSize: 0.112,
    playerAngularSpeed: 6.8,
    spawnRadius: 440,
    wallThickness: 26,
    // 240Hz fixed simulation step aligns smoothly with 60Hz, 120Hz, 144Hz, and 240Hz displays
    fixedTimestep: 1 / 240,
    maxSpeedMultiplier: 1.5,
    maxFireballCharges: 5,
    biomes: LANDSCAPE_BIOMES,
    seed,
  };
}
