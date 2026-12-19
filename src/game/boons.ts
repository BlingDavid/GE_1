import type { BoonDefinition, BoonId } from '../engine/core/types';

/**
 * Focused, single-stat Roguelike Arcane Upgrades and Legendary Spell Evolutions
 * offered between Monster Siege waves.
 * Every regular upgrade improves strictly ONE clear stat so each pick stacks cleanly,
 * while Legendary Evolutions unlock once their prerequisite upgrade ranks are met.
 */
export const ROGUELIKE_BOONS: readonly BoonDefinition[] = [
  // 20 Single-Stat Upgrades
  {
    id: 'fireball_ammo',
    name: 'Ember Quiver',
    tag: 'PRIMARY',
    description: '+1 Max Primary Skill charge (SPC · starts filled).',
    accent: '#ff8a36',
    rarity: 'common',
    maxRank: 5,
  },
  {
    id: 'fireball_blast',
    name: 'Wildfire Core',
    tag: 'PRIMARY',
    description: '+30% Primary Skill splash radius & melee cleave reach.',
    accent: '#ff6629',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'fireball_homing',
    name: 'Seeker Flame',
    tag: 'PRIMARY',
    description: 'Projectiles & slash shockwaves curve toward the nearest monster or Boss.',
    accent: '#ff9e42',
    rarity: 'rare',
    maxRank: 3,
  },
  {
    id: 'orbit_speed',
    name: 'Windstride Boots',
    tag: 'MOBILITY',
    description: '+14% orbit movement speed.',
    accent: '#6be3ff',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'dash_haste',
    name: 'Blink Sigil',
    tag: 'MOBILITY',
    description: '-20% Mobility Skill (E) cooldown.',
    accent: '#9c8cff',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'frost_haste',
    name: 'Glacial Haste',
    tag: 'TACTICAL',
    description: '-20% Tactical Skill (Q) cooldown.',
    accent: '#75e8ff',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'frost_radius',
    name: 'Shatter Ring',
    tag: 'TACTICAL',
    description: '+32 Tactical Skill (Q) AoE, zone radius & Whirlwind reach.',
    accent: '#5cd1ff',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'frost_chill',
    name: 'Deep Permafrost',
    tag: 'TACTICAL',
    description: '+1.5s Tactical Skill (Q) chill, hazard zone & minion duration.',
    accent: '#9cf2ff',
    rarity: 'rare',
    maxRank: 4,
  },
  {
    id: 'lightning_chains',
    name: 'Forked Arc',
    tag: 'ULTIMATE',
    description: '+2 Ultimate (R) strike targets & eruptions per cast.',
    accent: '#ffe052',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'lightning_haste',
    name: 'Storm Conduit',
    tag: 'ULTIMATE',
    description: '-20% Ultimate (R) cooldown.',
    accent: '#ffc43d',
    rarity: 'common',
    maxRank: 4,
  },
  {
    id: 'crit_chance',
    name: 'Keen Focus',
    tag: 'CRIT',
    description: '+12% Critical Hit chance across all spells.',
    accent: '#ff78c8',
    rarity: 'rare',
    maxRank: 4,
  },
  {
    id: 'crit_power',
    name: "Executioner's Rune",
    tag: 'CRIT',
    description: '+45% Critical Hit damage multiplier.',
    accent: '#ff4da6',
    rarity: 'rare',
    maxRank: 4,
  },
  {
    id: 'arcane_orbs',
    name: 'Orbiting Familiar',
    tag: 'FAMILIAR',
    description: '+1 Orbiting Rune Orb that slices monsters automatically.',
    accent: '#b975ff',
    rarity: 'epic',
    maxRank: 4,
  },
  {
    id: 'spell_power',
    name: 'Archmage Sigil',
    tag: 'POWER',
    description: '+1 base spell damage against Elites & Siege Bosses.',
    accent: '#c98bff',
    rarity: 'epic',
    maxRank: 4,
  },
  {
    id: 'vampiric_soul',
    name: 'Sanguine Chalice',
    tag: 'SURVIVAL',
    description: 'Restore +1 Heart every 28 monsters slain (faster per rank).',
    accent: '#e63956',
    rarity: 'epic',
    maxRank: 3,
  },
  {
    id: 'gold_greed',
    name: "Merchant's Crown",
    tag: 'TREASURE',
    description: '+35% Gold earned from kills, coins & waves.',
    accent: '#f5c542',
    rarity: 'rare',
    maxRank: 4,
  },
  {
    id: 'heart_mend',
    name: 'Crimson Elixir',
    tag: 'HEARTS',
    description: 'Restore +1 missing Heart immediately.',
    accent: '#ff5268',
    rarity: 'common',
    maxRank: 0,
  },
  {
    id: 'heart_vessel',
    name: 'Heart Vessel',
    tag: 'HEARTS',
    description: '+1 Max Heart (up to 6).',
    accent: '#ff7088',
    rarity: 'rare',
    maxRank: 3,
  },
  {
    id: 'aegis',
    name: 'Arcane Aegis',
    tag: 'WARD',
    description: 'Conjure a glowing ward that absorbs the next hit.',
    accent: '#ffd257',
    rarity: 'rare',
    maxRank: 0,
  },
  {
    id: 'extra_reroll',
    name: 'Fate Dice',
    tag: 'UTILITY',
    description: '+2 Upgrade Draft Rerolls for this run.',
    accent: '#6df2b8',
    rarity: 'rare',
    maxRank: 3,
  },

  // 6 Legendary Spell Evolutions
  {
    id: 'evo_meteor',
    name: 'Meteor Cataclysm',
    tag: 'EVOLUTION',
    description:
      'EVOLUTION: Fireballs become colossal Golden Meteors with massive splash & +2 Boss damage.',
    accent: '#ffb833',
    rarity: 'legendary',
    maxRank: 1,
    isEvolution: true,
    requires: [
      { id: 'fireball_ammo', minRank: 2 },
      { id: 'fireball_blast', minRank: 2 },
    ],
  },
  {
    id: 'evo_absolute_zero',
    name: 'Absolute Zero',
    tag: 'EVOLUTION',
    description:
      'EVOLUTION: Frost Nova shatters arena-wide projectiles & deals 4 damage to frozen foes.',
    accent: '#52f0ff',
    rarity: 'legendary',
    maxRank: 1,
    isEvolution: true,
    requires: [
      { id: 'frost_haste', minRank: 2 },
      { id: 'frost_radius', minRank: 2 },
    ],
  },
  {
    id: 'evo_tempest',
    name: 'Tempest Sovereign',
    tag: 'EVOLUTION',
    description: 'EVOLUTION: Chain Lightning strikes twice & arcs across +4 additional enemies.',
    accent: '#fff066',
    rarity: 'legendary',
    maxRank: 1,
    isEvolution: true,
    requires: [
      { id: 'lightning_chains', minRank: 2 },
      { id: 'lightning_haste', minRank: 2 },
    ],
  },
  {
    id: 'evo_phantom_blink',
    name: 'Phantom Blink',
    tag: 'EVOLUTION',
    description: 'EVOLUTION: Arcane Dash leaves detonating flame runes at every afterimage.',
    accent: '#b491ff',
    rarity: 'legendary',
    maxRank: 1,
    isEvolution: true,
    requires: [
      { id: 'orbit_speed', minRank: 2 },
      { id: 'dash_haste', minRank: 2 },
    ],
  },
  {
    id: 'evo_blade_ring',
    name: 'Orbital Blade Ring',
    tag: 'EVOLUTION',
    description:
      'EVOLUTION: Orbiting Orbs spin 2x faster, deal double damage & shred incoming arrows.',
    accent: '#d88cff',
    rarity: 'legendary',
    maxRank: 1,
    isEvolution: true,
    requires: [{ id: 'arcane_orbs', minRank: 2 }],
  },
  {
    id: 'evo_phoenix',
    name: 'Phoenix Pact',
    tag: 'EVOLUTION',
    description:
      'EVOLUTION: Once per run, fatal damage revives you with 2 Hearts and a screen-clearing supernova.',
    accent: '#ff6b4a',
    rarity: 'legendary',
    maxRank: 1,
    isEvolution: true,
    requires: [{ id: 'heart_vessel', minRank: 1 }],
  },
];

const BOON_MAP = new Map<BoonId, BoonDefinition>(ROGUELIKE_BOONS.map((b) => [b.id, b]));
const EVOLUTION_BOONS: readonly BoonDefinition[] = ROGUELIKE_BOONS.filter(
  (b) => b.isEvolution === true,
);

export function getBoonById(id: BoonId): BoonDefinition | undefined {
  return BOON_MAP.get(id);
}

export function getEvolutionBoons(): readonly BoonDefinition[] {
  return EVOLUTION_BOONS;
}

export function areBoonRequirementsMet(
  boon: BoonDefinition,
  rankCounts: ReadonlyMap<BoonId, number>,
): boolean {
  if (!boon.requires || boon.requires.length === 0) {
    return true;
  }
  return boon.requires.every((req) => (rankCounts.get(req.id) ?? 0) >= req.minRank);
}
