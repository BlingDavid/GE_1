import type { BoonDefinition, BoonId } from '../engine/core/types';

/**
 * Focused, single-stat Roguelike Arcane Upgrades offered between Monster Siege waves.
 * Every upgrade improves exactly ONE stat so each pick clearly stacks and builds on the last.
 */
export const ROGUELIKE_BOONS: readonly BoonDefinition[] = [
  {
    id: 'fireball_ammo',
    name: 'Ember Quiver',
    tag: 'FIREBALL',
    description: '+1 Max Fireball charge (starts filled).',
    accent: '#ff8a36',
    maxRank: 5,
  },
  {
    id: 'fireball_blast',
    name: 'Wildfire Core',
    tag: 'FIREBALL',
    description: '+30% Fireball blast splash radius.',
    accent: '#ff6629',
    maxRank: 4,
  },
  {
    id: 'orbit_speed',
    name: 'Windstride Boots',
    tag: 'MOBILITY',
    description: '+14% orbit movement speed.',
    accent: '#6be3ff',
    maxRank: 4,
  },
  {
    id: 'dash_haste',
    name: 'Blink Sigil',
    tag: 'DASH',
    description: '-20% Arcane Dash cooldown.',
    accent: '#9c8cff',
    maxRank: 4,
  },
  {
    id: 'frost_haste',
    name: 'Glacial Haste',
    tag: 'FROST NOVA',
    description: '-20% Frost Nova cooldown.',
    accent: '#75e8ff',
    maxRank: 4,
  },
  {
    id: 'frost_radius',
    name: 'Shatter Ring',
    tag: 'FROST NOVA',
    description: '+32 Frost Nova freeze & shatter reach.',
    accent: '#5cd1ff',
    maxRank: 4,
  },
  {
    id: 'frost_chill',
    name: 'Deep Permafrost',
    tag: 'FROST NOVA',
    description: '+1.5s Frost Nova chill slow duration.',
    accent: '#9cf2ff',
    maxRank: 4,
  },
  {
    id: 'lightning_chains',
    name: 'Forked Arc',
    tag: 'LIGHTNING',
    description: '+2 Chain Lightning targets per cast.',
    accent: '#ffe052',
    maxRank: 4,
  },
  {
    id: 'lightning_haste',
    name: 'Storm Conduit',
    tag: 'LIGHTNING',
    description: '-20% Chain Lightning cooldown.',
    accent: '#ffc43d',
    maxRank: 4,
  },
  {
    id: 'heart_mend',
    name: 'Crimson Elixir',
    tag: 'HEARTS',
    description: 'Restore +1 missing Heart immediately.',
    accent: '#ff5268',
    maxRank: 0,
  },
  {
    id: 'heart_vessel',
    name: 'Heart Vessel',
    tag: 'HEARTS',
    description: '+1 Max Heart (up to 5).',
    accent: '#ff7088',
    maxRank: 2,
  },
  {
    id: 'aegis',
    name: 'Arcane Aegis',
    tag: 'WARD',
    description: 'Conjure a glowing ward that absorbs the next hit.',
    accent: '#ffd257',
    maxRank: 0,
  },
];

const BOON_MAP = new Map<BoonId, BoonDefinition>(ROGUELIKE_BOONS.map((b) => [b.id, b]));

export function getBoonById(id: BoonId): BoonDefinition | undefined {
  return BOON_MAP.get(id);
}
