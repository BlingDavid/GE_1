import type { BiomeDefinition } from '../engine/core/types';
import { EMERALD_KINGDOM } from './landscapes/emeraldKingdom';
import { HARVEST_REALM } from './landscapes/harvestRealm';
import { SKY_CITADEL } from './landscapes/skyCitadel';
import { MOON_DOMINION } from './landscapes/moonDominion';
import { MONSTER_SIEGE } from './landscapes/monsterSiege';

/**
 * Five complete 5-stage Medieval Fantasy Realms for GE_1 (25 stages total):
 * 4 classic escalating Maze Realms (Apprentice -> Sovereign) + Monster Siege (360° Creature Onslaught).
 */
export const LANDSCAPE_BIOMES: readonly BiomeDefinition[] = [
  EMERALD_KINGDOM,
  HARVEST_REALM,
  SKY_CITADEL,
  MOON_DOMINION,
  MONSTER_SIEGE,
];
