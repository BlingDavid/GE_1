import type { EngineConfig } from '../engine/core/types';
import { LANDSCAPE_BIOMES } from './biomes';

export function createDefaultGameConfig(seed?: number): EngineConfig {
  return {
    // Compact central sanctuary medallion + spacious orbit track gives breathing room around the wizard
    coreRadius: 38,
    playerOrbitRadius: 74,
    // Crisp true-to-sprite hitbox with fair arcade edge grace and responsive 7.2 rad/s steering
    playerRadialHalfSize: 8.5,
    playerAngularHalfSize: 0.095,
    playerAngularSpeed: 7.2,
    spawnRadius: 440,
    wallThickness: 26,
    // 240Hz fixed simulation step aligns smoothly with 60Hz, 120Hz, 144Hz, and 240Hz displays
    fixedTimestep: 1 / 240,
    maxSpeedMultiplier: 1.5,
    maxHp: 3,
    maxFireballCharges: 5,
    biomes: LANDSCAPE_BIOMES,
    seed,
  };
}
