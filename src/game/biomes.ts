import type { BiomeDefinition } from '../engine/core/types';
import { EMERALD_KINGDOM } from './landscapes/emeraldKingdom';
import { HARVEST_REALM } from './landscapes/harvestRealm';
import { SKY_CITADEL } from './landscapes/skyCitadel';
import { MOON_DOMINION } from './landscapes/moonDominion';

/**
 * Four complete 5-stage Medieval Fantasy Landscapes for GE_1 (20 stages total).
 * Difficulty escalates monotonically across both stages (1..5) and realms (Apprentice -> Sovereign).
 */
export const LANDSCAPE_BIOMES: readonly BiomeDefinition[] = [
  EMERALD_KINGDOM,
  HARVEST_REALM,
  SKY_CITADEL,
  MOON_DOMINION,
];
