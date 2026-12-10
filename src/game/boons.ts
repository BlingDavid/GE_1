import type { BoonDefinition } from '../engine/core/types';

/**
 * Roguelike Arcane Boons offered between Monster Siege waves.
 * Each boon meaningfully amplifies one pillar of the spellcaster's combat kit.
 */
export const ROGUELIKE_BOONS: readonly BoonDefinition[] = [
  {
    id: 'pyromancy',
    name: 'Pyromancy Mastery',
    tag: 'FIREBALL',
    description: '+2 Max Fireballs, +2 instant charges, and +35% blast splash radius.',
    accent: '#ff8a36',
  },
  {
    id: 'swift_boots',
    name: 'Windstride Boots',
    tag: 'MOBILITY',
    description: '+15% orbit movement speed and -20% Arcane Dash cooldown.',
    accent: '#6be3ff',
  },
  {
    id: 'permafrost',
    name: 'Permafrost Core',
    tag: 'FROST NOVA',
    description: '-22% Frost Nova cooldown, wider shatter zone, and +1.5s chill slow.',
    accent: '#75e8ff',
  },
  {
    id: 'stormcaller',
    name: 'Stormcaller Staff',
    tag: 'LIGHTNING',
    description: 'Chain Lightning arcs to +2 extra monsters and cools down 22% faster.',
    accent: '#ffe052',
  },
  {
    id: 'vitality',
    name: 'Vitality Elixir',
    tag: 'HEARTS',
    description: 'Restore +1 Heart immediately (or gain +1 Max Heart up to 5 if full).',
    accent: '#ff5268',
  },
  {
    id: 'aegis',
    name: 'Arcane Aegis',
    tag: 'WARD',
    description: 'Conjure a glowing magical ward that absorbs the next monster hit.',
    accent: '#ffd257',
  },
];
