import type { AdventurerSkin, CreatureKind, MetaRunModifiers } from '../engine/core/types';

// ============================================================================
// Constants & Storage Keys
// ============================================================================

export const META_STORAGE_KEY = 'wildward.meta.v1';
export const META_SAVE_VERSION = 1;
export const MAX_ASCENSION_LEVEL = 10;

export const STARTER_HERO_SKINS: readonly AdventurerSkin[] = [
  'master_wizard',
  'elder_witch',
  'sun_paladin',
];

export const ALL_HERO_SKINS: readonly AdventurerSkin[] = [
  'master_wizard',
  'elder_witch',
  'sun_paladin',
  'shadow_rogue',
  'pyro_berserker',
  'frost_necromancer',
];

const HERO_SKIN_SET: ReadonlySet<string> = new Set<string>(ALL_HERO_SKINS);

// ============================================================================
// 1. Permanent Citadel Armory Upgrades
// ============================================================================

export type ArmoryUpgradeId =
  | 'armory_fireballs'
  | 'armory_hearts'
  | 'armory_speed'
  | 'armory_haste'
  | 'armory_crit'
  | 'armory_gold'
  | 'armory_rerolls'
  | 'armory_aegis';

export interface ArmoryUpgradeDefinition {
  readonly id: ArmoryUpgradeId;
  readonly name: string;
  readonly description: string;
  readonly maxRank: number;
  readonly costs: readonly number[];
  readonly accent: string;
}

export const ARMORY_UPGRADES: readonly ArmoryUpgradeDefinition[] = [
  {
    id: 'armory_fireballs',
    name: 'Arcane Reservoir',
    description: '+1 Starting Max Fireball per rank',
    maxRank: 3,
    costs: [60, 140, 280],
    accent: '#ff8a36',
  },
  {
    id: 'armory_hearts',
    name: 'Vitality Crest',
    description: '+1 Starting Max Heart per rank',
    maxRank: 2,
    costs: [100, 260],
    accent: '#ff5268',
  },
  {
    id: 'armory_speed',
    name: 'Boots of Alacrity',
    description: '+4% permanent Orbit Speed per rank',
    maxRank: 5,
    costs: [45, 95, 175, 290, 440],
    accent: '#6be3ff',
  },
  {
    id: 'armory_haste',
    name: "Scholar's Hourglass",
    description: '-5% all Spell Cooldowns per rank',
    maxRank: 5,
    costs: [55, 115, 200, 320, 480],
    accent: '#9c8cff',
  },
  {
    id: 'armory_crit',
    name: 'Keen Edge',
    description: '+5% base Crit Chance per rank',
    maxRank: 5,
    costs: [50, 110, 190, 300, 450],
    accent: '#ff6e9c',
  },
  {
    id: 'armory_gold',
    name: "Merchant's Guild",
    description: '+15% Gold earned per rank',
    maxRank: 5,
    costs: [50, 105, 185, 295, 440],
    accent: '#ffd85c',
  },
  {
    id: 'armory_rerolls',
    name: "Oracle's Dice",
    description: '+1 Upgrade Draft Reroll per run',
    maxRank: 3,
    costs: [75, 170, 320],
    accent: '#63f0ff',
  },
  {
    id: 'armory_aegis',
    name: 'Sanctuary Ward',
    description: 'Begin every run with an Arcane Aegis shield',
    maxRank: 1,
    costs: [220],
    accent: '#ffe073',
  },
];

const ARMORY_UPGRADE_MAP = new Map<ArmoryUpgradeId, ArmoryUpgradeDefinition>(
  ARMORY_UPGRADES.map((u) => [u.id, u]),
);

export function getArmoryUpgradeById(id: ArmoryUpgradeId): ArmoryUpgradeDefinition | undefined {
  return ARMORY_UPGRADE_MAP.get(id);
}

// ============================================================================
// 2. Steam-Style Achievements
// ============================================================================

export type AchievementId =
  | 'first_blood'
  | 'goblin_bane'
  | 'horde_breaker'
  | 'legendary_slayer'
  | 'wave_3'
  | 'boss_slayer'
  | 'bloodmoon_survivor'
  | 'abyssal_warden'
  | 'combo_15'
  | 'combo_35'
  | 'first_evolution'
  | 'armory_investor'
  | 'full_roster'
  | 'ascendant'
  | 'daily_challenger'
  | 'bestiary_scholar';

export interface AchievementDefinition {
  readonly id: AchievementId;
  readonly name: string;
  readonly description: string;
  readonly rewardGold: number;
  readonly icon: string;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first_blood',
    name: 'First Blood',
    description: 'Slay your first monster',
    rewardGold: 30,
    icon: '⚔',
  },
  {
    id: 'goblin_bane',
    name: 'Goblin Bane',
    description: 'Slay 50 total monsters',
    rewardGold: 50,
    icon: '🗡',
  },
  {
    id: 'horde_breaker',
    name: 'Horde Breaker',
    description: 'Slay 250 total monsters',
    rewardGold: 100,
    icon: '🔥',
  },
  {
    id: 'legendary_slayer',
    name: 'Legendary Slayer',
    description: 'Slay 1,000 total monsters',
    rewardGold: 250,
    icon: '👑',
  },
  {
    id: 'wave_3',
    name: 'Hold the Line',
    description: 'Reach Wave 3 in Monster Siege',
    rewardGold: 50,
    icon: '🛡',
  },
  {
    id: 'boss_slayer',
    name: 'Kingslayer',
    description: 'Defeat your first 5-Wave Siege Boss',
    rewardGold: 120,
    icon: '💀',
  },
  {
    id: 'bloodmoon_survivor',
    name: 'Bloodmoon Survivor',
    description: 'Reach Wave 6 (Tier II Bloodmoon)',
    rewardGold: 100,
    icon: '🌙',
  },
  {
    id: 'abyssal_warden',
    name: 'Abyssal Warden',
    description: 'Reach Wave 11 (Tier III Abyssal)',
    rewardGold: 180,
    icon: '☄',
  },
  {
    id: 'combo_15',
    name: 'Relentless Fury',
    description: 'Reach a 15x Kill Combo in one run',
    rewardGold: 60,
    icon: '⚡',
  },
  {
    id: 'combo_35',
    name: 'Unstoppable Storm',
    description: 'Reach a 35x Kill Combo in one run',
    rewardGold: 140,
    icon: '🌩',
  },
  {
    id: 'first_evolution',
    name: 'Arcane Apotheosis',
    description: 'Unlock a Legendary Spell Evolution',
    rewardGold: 100,
    icon: '✦',
  },
  {
    id: 'armory_investor',
    name: 'Citadel Patron',
    description: 'Purchase 5 Citadel Armory upgrades',
    rewardGold: 75,
    icon: '⚒',
  },
  {
    id: 'full_roster',
    name: 'Fellowship of Wildward',
    description: 'Unlock all 6 Medieval Hero Classes',
    rewardGold: 200,
    icon: '⚜',
  },
  {
    id: 'ascendant',
    name: 'Ascendant',
    description: 'Survive to Wave 5 on Ascension 1+',
    rewardGold: 150,
    icon: '★',
  },
  {
    id: 'daily_challenger',
    name: 'Daily Challenger',
    description: 'Complete a Daily Seed Challenge run',
    rewardGold: 80,
    icon: '☀',
  },
  {
    id: 'bestiary_scholar',
    name: 'Bestiary Scholar',
    description: 'Discover 10 different Monster/Boss species',
    rewardGold: 120,
    icon: '📖',
  },
];

const ACHIEVEMENT_MAP = new Map<AchievementId, AchievementDefinition>(
  ACHIEVEMENTS.map((a) => [a.id, a]),
);

const ACHIEVEMENT_ID_SET: ReadonlySet<string> = new Set<string>(ACHIEVEMENTS.map((a) => a.id));

export function getAchievementById(id: AchievementId): AchievementDefinition | undefined {
  return ACHIEVEMENT_MAP.get(id);
}

// ============================================================================
// 3. Monster Bestiary & Codex Metadata
// ============================================================================

export type BestiaryRole = 'Skirmisher' | 'Ranged' | 'Brute' | 'Flyer' | 'Armored' | 'Boss';

export interface BestiaryEntry {
  readonly kind: CreatureKind;
  readonly name: string;
  readonly role: BestiaryRole;
  readonly tierLabel: string;
  readonly abilityNote: string;
  readonly isBoss: boolean;
}

export const BESTIARY_ENTRIES: readonly BestiaryEntry[] = [
  {
    kind: 'goblin',
    name: 'Goblin Raider',
    role: 'Skirmisher',
    tierLabel: 'Wave 1 · Vanguard',
    abilityNote: 'Swift raider charging in disciplined phalanx lines and pincer claws.',
    isBoss: false,
  },
  {
    kind: 'dire_wolf',
    name: 'Dire Wolf',
    role: 'Skirmisher',
    tierLabel: 'Wave 1 · Vanguard',
    abilityNote: 'Fast flanking warhound that sprints inward faster than infantry.',
    isBoss: false,
  },
  {
    kind: 'slime_knight',
    name: 'Slime Knight',
    role: 'Skirmisher',
    tierLabel: 'Wave 1 · Vanguard',
    abilityNote: 'Crowned toxic ooze advancing with bouncy, resilient hops.',
    isBoss: false,
  },
  {
    kind: 'shadow_bat',
    name: 'Shadow Bat',
    role: 'Flyer',
    tierLabel: 'Wave 1 · Aerial',
    abilityNote: 'Agile winged swooper that weaves erratically and spits venom bolts.',
    isBoss: false,
  },
  {
    kind: 'skeleton',
    name: 'Skeleton Archer',
    role: 'Ranged',
    tierLabel: 'Wave 2 · Crypt',
    abilityNote: 'Telegraphs aimed bone arrows fired straight toward the sanctuary.',
    isBoss: false,
  },
  {
    kind: 'plague_doctor',
    name: 'Plague Doctor',
    role: 'Ranged',
    tierLabel: 'Wave 2 · Crypt',
    abilityNote: 'Masked apothecary lobbing toxic venom bolts from mid-range.',
    isBoss: false,
  },
  {
    kind: 'orc',
    name: 'Orc Berserker',
    role: 'Brute',
    tierLabel: 'Wave 3 · Warband',
    abilityNote: 'Heavy warband bruiser marching relentlessly in spear wedges.',
    isBoss: false,
  },
  {
    kind: 'cultist',
    name: 'Blood Cultist',
    role: 'Ranged',
    tierLabel: 'Wave 3 · Warband',
    abilityNote: 'Crimson blood-mage casting glowing arcane orbs across the arena.',
    isBoss: false,
  },
  {
    kind: 'gargoyle',
    name: 'Stone Gargoyle',
    role: 'Armored',
    tierLabel: 'Wave 3 · Citadel',
    abilityNote: 'Winged castle sentinel with innate 2 HP stone armor even in Tier I.',
    isBoss: false,
  },
  {
    kind: 'dark_knight',
    name: 'Dark Knight',
    role: 'Armored',
    tierLabel: 'Wave 4 · Dread',
    abilityNote: 'Heavy obsidian champion that hurls piercing shadow lances.',
    isBoss: false,
  },
  {
    kind: 'iron_golem',
    name: 'Iron Golem',
    role: 'Brute',
    tierLabel: 'Wave 4 · Dread',
    abilityNote: 'Hulking riveted siege juggernaut boasting 3 HP furnace-forged plating.',
    isBoss: false,
  },
  {
    kind: 'dragon',
    name: 'Crimson Dragon',
    role: 'Flyer',
    tierLabel: 'Wave 5 · Inferno',
    abilityNote: 'Apex winged drake sweeping the sky and breathing searing dragonfire.',
    isBoss: false,
  },
  {
    kind: 'boss_goblin_king',
    name: 'King Grimgut',
    role: 'Boss',
    tierLabel: 'Wave 5 Boss · Goblin Warlord',
    abilityNote: 'Orbits at mid-range unleashing bone-arrow volleys and goblin swarms.',
    isBoss: true,
  },
  {
    kind: 'boss_lich_lord',
    name: 'Malakor',
    role: 'Boss',
    tierLabel: 'Wave 10 Boss · The Crypt Lich',
    abilityNote: 'Ancient archlich weaving arcane orb barrages amidst Bloodmoon legions.',
    isBoss: true,
  },
  {
    kind: 'boss_dread_knight',
    name: 'Sir Vaelor',
    role: 'Boss',
    tierLabel: 'Wave 15 Boss · Obsidian Dreadlord',
    abilityNote: 'Towering dreadlord firing relentless shadow-lance salvos.',
    isBoss: true,
  },
  {
    kind: 'boss_elder_wyrm',
    name: 'Ignis Rex',
    role: 'Boss',
    tierLabel: 'Wave 20 Boss · The Elder Wyrm',
    abilityNote: 'Colossal sovereign wyrm engulfing the arena in dragonfire storms.',
    isBoss: true,
  },
];

const BESTIARY_MAP = new Map<CreatureKind, BestiaryEntry>(
  BESTIARY_ENTRIES.map((entry) => [entry.kind, entry]),
);

const CREATURE_KIND_SET: ReadonlySet<string> = new Set<string>(
  BESTIARY_ENTRIES.map((entry) => entry.kind),
);

export function getBestiaryEntry(kind: CreatureKind): BestiaryEntry | undefined {
  return BESTIARY_MAP.get(kind);
}

export function isValidCreatureKind(kind: string): kind is CreatureKind {
  return CREATURE_KIND_SET.has(kind);
}

// ============================================================================
// 4. Ascension Levels (0 through 10)
// ============================================================================

const ASCENSION_ROMAN: readonly string[] = [
  '0',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
];

const ASCENSION_FLAVOR: readonly string[] = [
  'Baseline monster speed, Boss HP, and ranged cadence.',
  'Sharper monster pursuit and tougher Siege Bosses.',
  'Faster ranged telegraphs from crypt archers and mages.',
  'Armored elites press harder in tight siege formations.',
  'Relentless mid-wave volley cadence across the arena.',
  'Bloodmoon intensity arrives earlier with lethal Boss HP.',
  'High-tempo siege pressure demanding crisp Arcane Dashes.',
  'Abyssal champions punish every misstep in orbit.',
  'Warlord salvos saturate lanes with minimal recovery.',
  'Near-mythic velocity — only evolved builds endure.',
  'Apex Citadel mastery — maximum speed, Boss HP, and glory.',
];

export function getAscensionDescription(level: number): string {
  const clamped = clampInt(level, 0, MAX_ASCENSION_LEVEL);
  if (clamped === 0) {
    return `Standard Siege — ${ASCENSION_FLAVOR[0]}`;
  }
  const speedPct = roundStat(clamped * 3.5);
  const bossHpPct = clamped * 14;
  const roman = ASCENSION_ROMAN[clamped] ?? String(clamped);
  const flavor = ASCENSION_FLAVOR[clamped] ?? '';
  return `Ascension ${roman} — +${speedPct}% monster speed, +${bossHpPct}% Boss HP. ${flavor}`;
}

// ============================================================================
// 5. Daily Challenge Seed
// ============================================================================

export interface DailyChallengeSeed {
  readonly seed: number;
  readonly dateKey: string;
}

export function getDailyChallengeSeed(date: Date = new Date()): DailyChallengeSeed {
  const safeDate = Number.isNaN(date.getTime()) ? new Date(0) : date;
  const year = safeDate.getUTCFullYear();
  const month = safeDate.getUTCMonth() + 1;
  const day = safeDate.getUTCDate();
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const dateKey = `${year}-${mm}-${dd}`;
  const seed = year * 10000 + month * 100 + day;
  return { seed, dateKey };
}

// ============================================================================
// 6. Save State & Pure State Manager Functions
// ============================================================================

export type ArmoryRanks = Record<ArmoryUpgradeId, number>;

export interface DailyBestRecord {
  bestWave: number;
  bestTimeSec: number;
  bestKills: number;
}

export interface MetaSaveState {
  version: number;
  gold: number;
  lifetimeGoldEarned: number;
  armoryRanks: ArmoryRanks;
  unlockedHeroes: AdventurerSkin[];
  unlockedAchievements: AchievementId[];
  bestiaryKills: Partial<Record<CreatureKind, number>>;
  maxAscensionUnlocked: number;
  selectedAscension: number;
  totalRuns: number;
  totalKills: number;
  totalBossesSlain: number;
  totalEvolutions: number;
  bestWave: number;
  bestTimeSec: number;
  bestCombo: number;
  bestWaveAtAscensionPlus: number;
  dailyRunsCompleted: number;
  dailyRecords: Record<string, DailyBestRecord>;
}

export interface RunCompletionSummary {
  elapsedSec: number;
  waveReached: number;
  kills: number;
  goldEarned: number;
  maxCombo: number;
  bossesSlain: number;
  evolutionsCount: number;
  speciesSlain: Readonly<Record<string, number>>;
  isDailyRun: boolean;
  dailyDateKey?: string;
  ascensionLevel: number;
  isMonsterSiege: boolean;
}

export interface BuyArmoryResult {
  ok: boolean;
  state: MetaSaveState;
  cost: number;
}

export interface UnlockHeroResult {
  ok: boolean;
  state: MetaSaveState;
}

export interface AchievementEvalResult {
  state: MetaSaveState;
  newlyUnlockedAchievements: AchievementDefinition[];
}

export interface RunRecordResult {
  state: MetaSaveState;
  newlyUnlockedAchievements: AchievementDefinition[];
  newBestiarySpecies: CreatureKind[];
  unlockedNewAscension: boolean;
}

function createEmptyArmoryRanks(): ArmoryRanks {
  return {
    armory_fireballs: 0,
    armory_hearts: 0,
    armory_speed: 0,
    armory_haste: 0,
    armory_crit: 0,
    armory_gold: 0,
    armory_rerolls: 0,
    armory_aegis: 0,
  };
}

export function createDefaultMetaState(): MetaSaveState {
  return {
    version: META_SAVE_VERSION,
    gold: 0,
    lifetimeGoldEarned: 0,
    armoryRanks: createEmptyArmoryRanks(),
    unlockedHeroes: [...STARTER_HERO_SKINS],
    unlockedAchievements: [],
    bestiaryKills: {},
    maxAscensionUnlocked: 0,
    selectedAscension: 0,
    totalRuns: 0,
    totalKills: 0,
    totalBossesSlain: 0,
    totalEvolutions: 0,
    bestWave: 0,
    bestTimeSec: 0,
    bestCombo: 0,
    bestWaveAtAscensionPlus: 0,
    dailyRunsCompleted: 0,
    dailyRecords: {},
  };
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
      return null;
    }
    const storage = globalThis.localStorage;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function sanitizeNonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.floor(value));
}

function sanitizeNonNegFloat(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, value);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function roundStat(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function hydrateMetaState(raw: unknown): MetaSaveState {
  const defaults = createDefaultMetaState();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;

  const armoryRanks = createEmptyArmoryRanks();
  const rawRanks =
    obj['armoryRanks'] && typeof obj['armoryRanks'] === 'object'
      ? (obj['armoryRanks'] as Record<string, unknown>)
      : {};
  for (const upgrade of ARMORY_UPGRADES) {
    armoryRanks[upgrade.id] = clampInt(
      sanitizeNonNegInt(rawRanks[upgrade.id], 0),
      0,
      upgrade.maxRank,
    );
  }

  const heroSet = new Set<AdventurerSkin>(STARTER_HERO_SKINS);
  if (Array.isArray(obj['unlockedHeroes'])) {
    for (const item of obj['unlockedHeroes']) {
      if (typeof item === 'string' && HERO_SKIN_SET.has(item)) {
        heroSet.add(item as AdventurerSkin);
      }
    }
  }

  const achSet = new Set<AchievementId>();
  if (Array.isArray(obj['unlockedAchievements'])) {
    for (const item of obj['unlockedAchievements']) {
      if (typeof item === 'string' && ACHIEVEMENT_ID_SET.has(item)) {
        achSet.add(item as AchievementId);
      }
    }
  }

  const bestiaryKills: Partial<Record<CreatureKind, number>> = {};
  if (obj['bestiaryKills'] && typeof obj['bestiaryKills'] === 'object') {
    for (const [key, val] of Object.entries(obj['bestiaryKills'] as Record<string, unknown>)) {
      if (isValidCreatureKind(key)) {
        const count = sanitizeNonNegInt(val, 0);
        if (count > 0) {
          bestiaryKills[key] = count;
        }
      }
    }
  }

  const maxAscensionUnlocked = clampInt(
    sanitizeNonNegInt(obj['maxAscensionUnlocked'], 0),
    0,
    MAX_ASCENSION_LEVEL,
  );
  const selectedAscension = clampInt(
    sanitizeNonNegInt(obj['selectedAscension'], 0),
    0,
    maxAscensionUnlocked,
  );

  const dailyRecords: Record<string, DailyBestRecord> = {};
  if (obj['dailyRecords'] && typeof obj['dailyRecords'] === 'object') {
    for (const [dateKey, rec] of Object.entries(obj['dailyRecords'] as Record<string, unknown>)) {
      if (rec && typeof rec === 'object') {
        const recObj = rec as Record<string, unknown>;
        dailyRecords[dateKey] = {
          bestWave: sanitizeNonNegInt(recObj['bestWave'], 0),
          bestTimeSec: sanitizeNonNegFloat(recObj['bestTimeSec'], 0),
          bestKills: sanitizeNonNegInt(recObj['bestKills'], 0),
        };
      }
    }
  }

  return {
    version: META_SAVE_VERSION,
    gold: sanitizeNonNegInt(obj['gold'], 0),
    lifetimeGoldEarned: sanitizeNonNegInt(obj['lifetimeGoldEarned'], 0),
    armoryRanks,
    unlockedHeroes: Array.from(heroSet),
    unlockedAchievements: Array.from(achSet),
    bestiaryKills,
    maxAscensionUnlocked,
    selectedAscension,
    totalRuns: sanitizeNonNegInt(obj['totalRuns'], 0),
    totalKills: sanitizeNonNegInt(obj['totalKills'], 0),
    totalBossesSlain: sanitizeNonNegInt(obj['totalBossesSlain'], 0),
    totalEvolutions: sanitizeNonNegInt(obj['totalEvolutions'], 0),
    bestWave: sanitizeNonNegInt(obj['bestWave'], 0),
    bestTimeSec: sanitizeNonNegFloat(obj['bestTimeSec'], 0),
    bestCombo: sanitizeNonNegInt(obj['bestCombo'], 0),
    bestWaveAtAscensionPlus: sanitizeNonNegInt(obj['bestWaveAtAscensionPlus'], 0),
    dailyRunsCompleted: sanitizeNonNegInt(obj['dailyRunsCompleted'], 0),
    dailyRecords,
  };
}

export function loadMetaState(): MetaSaveState {
  const storage = getSafeStorage();
  if (!storage) {
    return createDefaultMetaState();
  }
  try {
    const raw = storage.getItem(META_STORAGE_KEY);
    if (!raw) {
      return createDefaultMetaState();
    }
    return hydrateMetaState(JSON.parse(raw));
  } catch {
    return createDefaultMetaState();
  }
}

export function saveMetaState(state: MetaSaveState): void {
  const storage = getSafeStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(META_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function getArmoryNextCost(state: MetaSaveState, id: ArmoryUpgradeId): number | null {
  const upgrade = ARMORY_UPGRADE_MAP.get(id);
  if (!upgrade) {
    return null;
  }
  const currentRank = clampInt(state.armoryRanks[id] ?? 0, 0, upgrade.maxRank);
  if (currentRank >= upgrade.maxRank) {
    return null;
  }
  const cost = upgrade.costs[currentRank];
  return cost === undefined ? null : cost;
}

export function getTotalArmoryRanks(state: MetaSaveState): number {
  let total = 0;
  for (const upgrade of ARMORY_UPGRADES) {
    total += clampInt(state.armoryRanks[upgrade.id] ?? 0, 0, upgrade.maxRank);
  }
  return total;
}

export function getDiscoveredSpeciesCount(state: MetaSaveState): number {
  let count = 0;
  for (const [kind, kills] of Object.entries(state.bestiaryKills)) {
    if (isValidCreatureKind(kind) && typeof kills === 'number' && kills > 0) {
      count += 1;
    }
  }
  return count;
}

export function computeMetaRunModifiers(state: MetaSaveState): MetaRunModifiers {
  const ranks = state.armoryRanks;
  const maxAsc = clampInt(state.maxAscensionUnlocked, 0, MAX_ASCENSION_LEVEL);
  const selectedAsc = clampInt(state.selectedAscension, 0, maxAsc);

  const fireballsRank = clampInt(ranks.armory_fireballs ?? 0, 0, 3);
  const heartsRank = clampInt(ranks.armory_hearts ?? 0, 0, 2);
  const speedRank = clampInt(ranks.armory_speed ?? 0, 0, 5);
  const hasteRank = clampInt(ranks.armory_haste ?? 0, 0, 5);
  const critRank = clampInt(ranks.armory_crit ?? 0, 0, 5);
  const goldRank = clampInt(ranks.armory_gold ?? 0, 0, 5);
  const rerollsRank = clampInt(ranks.armory_rerolls ?? 0, 0, 3);
  const aegisRank = clampInt(ranks.armory_aegis ?? 0, 0, 1);

  return {
    bonusMaxHp: heartsRank,
    bonusMaxFireballs: fireballsRank,
    speedBonus: roundStat(speedRank * 0.04),
    cooldownReduction: roundStat(hasteRank * 0.05),
    critChanceBonus: roundStat(critRank * 0.05),
    goldMultiplier: roundStat(1 + goldRank * 0.15),
    startingRerolls: 1 + rerollsRank,
    startWithAegis: aegisRank >= 1,
    ascensionLevel: selectedAsc,
  };
}

export function buyArmoryUpgrade(state: MetaSaveState, id: ArmoryUpgradeId): BuyArmoryResult {
  const upgrade = ARMORY_UPGRADE_MAP.get(id);
  if (!upgrade) {
    return { ok: false, state, cost: 0 };
  }
  const currentRank = clampInt(state.armoryRanks[id] ?? 0, 0, upgrade.maxRank);
  if (currentRank >= upgrade.maxRank) {
    return { ok: false, state, cost: 0 };
  }
  const cost = upgrade.costs[currentRank];
  if (cost === undefined || state.gold < cost) {
    return { ok: false, state, cost: cost ?? 0 };
  }

  const nextState: MetaSaveState = {
    ...state,
    gold: state.gold - cost,
    armoryRanks: {
      ...state.armoryRanks,
      [id]: currentRank + 1,
    },
  };

  return { ok: true, state: nextState, cost };
}

export function refundAllArmoryUpgrades(state: MetaSaveState): MetaSaveState {
  let refundedGold = 0;
  for (const upgrade of ARMORY_UPGRADES) {
    const rank = clampInt(state.armoryRanks[upgrade.id] ?? 0, 0, upgrade.maxRank);
    for (let i = 0; i < rank; i += 1) {
      refundedGold += upgrade.costs[i] ?? 0;
    }
  }

  return {
    ...state,
    gold: state.gold + refundedGold,
    armoryRanks: createEmptyArmoryRanks(),
  };
}

export function unlockHeroClass(
  state: MetaSaveState,
  skin: AdventurerSkin,
  cost: number,
): UnlockHeroResult {
  if (!HERO_SKIN_SET.has(skin)) {
    return { ok: false, state };
  }
  if (state.unlockedHeroes.includes(skin)) {
    return { ok: false, state };
  }
  if (!Number.isFinite(cost) || cost < 0) {
    return { ok: false, state };
  }
  const safeCost = Math.floor(cost);
  if (state.gold < safeCost) {
    return { ok: false, state };
  }

  const nextState: MetaSaveState = {
    ...state,
    gold: state.gold - safeCost,
    unlockedHeroes: [...state.unlockedHeroes, skin],
  };

  return { ok: true, state: nextState };
}

export function setSelectedAscension(state: MetaSaveState, level: number): MetaSaveState {
  const maxAsc = clampInt(state.maxAscensionUnlocked, 0, MAX_ASCENSION_LEVEL);
  const clamped = clampInt(level, 0, maxAsc);
  if (clamped === state.selectedAscension) {
    return state;
  }
  return {
    ...state,
    selectedAscension: clamped,
  };
}

function isAchievementConditionMet(id: AchievementId, state: MetaSaveState): boolean {
  switch (id) {
    case 'first_blood':
      return state.totalKills >= 1;
    case 'goblin_bane':
      return state.totalKills >= 50;
    case 'horde_breaker':
      return state.totalKills >= 250;
    case 'legendary_slayer':
      return state.totalKills >= 1000;
    case 'wave_3':
      return state.bestWave >= 3;
    case 'boss_slayer':
      return state.totalBossesSlain >= 1;
    case 'bloodmoon_survivor':
      return state.bestWave >= 6;
    case 'abyssal_warden':
      return state.bestWave >= 11;
    case 'combo_15':
      return state.bestCombo >= 15;
    case 'combo_35':
      return state.bestCombo >= 35;
    case 'first_evolution':
      return state.totalEvolutions >= 1;
    case 'armory_investor':
      return getTotalArmoryRanks(state) >= 5;
    case 'full_roster': {
      const unlockedSet = new Set<AdventurerSkin>(state.unlockedHeroes);
      return ALL_HERO_SKINS.every((skin) => unlockedSet.has(skin));
    }
    case 'ascendant':
      return state.bestWaveAtAscensionPlus >= 5;
    case 'daily_challenger':
      return state.dailyRunsCompleted >= 1;
    case 'bestiary_scholar':
      return getDiscoveredSpeciesCount(state) >= 10;
  }
}

export function evaluateAchievements(state: MetaSaveState): AchievementEvalResult {
  const unlockedSet = new Set<AchievementId>(state.unlockedAchievements);
  const newlyUnlockedAchievements: AchievementDefinition[] = [];
  let rewardGold = 0;

  for (const achievement of ACHIEVEMENTS) {
    if (unlockedSet.has(achievement.id)) {
      continue;
    }
    if (isAchievementConditionMet(achievement.id, state)) {
      unlockedSet.add(achievement.id);
      newlyUnlockedAchievements.push(achievement);
      rewardGold += achievement.rewardGold;
    }
  }

  if (newlyUnlockedAchievements.length === 0) {
    return { state, newlyUnlockedAchievements };
  }

  return {
    state: {
      ...state,
      gold: state.gold + rewardGold,
      lifetimeGoldEarned: state.lifetimeGoldEarned + rewardGold,
      unlockedAchievements: Array.from(unlockedSet),
    },
    newlyUnlockedAchievements,
  };
}

export function recordRunResults(
  state: MetaSaveState,
  summary: RunCompletionSummary,
): RunRecordResult {
  const elapsedSec = sanitizeNonNegFloat(summary.elapsedSec, 0);
  const waveReached = sanitizeNonNegInt(summary.waveReached, 0);
  const kills = sanitizeNonNegInt(summary.kills, 0);
  const goldEarned = sanitizeNonNegInt(summary.goldEarned, 0);
  const maxCombo = sanitizeNonNegInt(summary.maxCombo, 0);
  const bossesSlain = sanitizeNonNegInt(summary.bossesSlain, 0);
  const evolutionsCount = sanitizeNonNegInt(summary.evolutionsCount, 0);
  const ascensionLevel = clampInt(
    sanitizeNonNegInt(summary.ascensionLevel, 0),
    0,
    MAX_ASCENSION_LEVEL,
  );

  // Merge Bestiary kill counts & record first-time discoveries
  const nextBestiaryKills: Partial<Record<CreatureKind, number>> = { ...state.bestiaryKills };
  const newBestiarySpecies: CreatureKind[] = [];
  if (summary.speciesSlain && typeof summary.speciesSlain === 'object') {
    for (const [rawKind, rawCount] of Object.entries(summary.speciesSlain)) {
      if (!isValidCreatureKind(rawKind)) {
        continue;
      }
      const count = sanitizeNonNegInt(rawCount, 0);
      if (count <= 0) {
        continue;
      }
      const prev = nextBestiaryKills[rawKind] ?? 0;
      if (prev === 0) {
        newBestiarySpecies.push(rawKind);
      }
      nextBestiaryKills[rawKind] = prev + count;
    }
  }

  // Check Ascension progression (+1 when slaying a Siege Boss at highest unlocked Ascension)
  const currentMaxAsc = clampInt(state.maxAscensionUnlocked, 0, MAX_ASCENSION_LEVEL);
  const unlockedNewAscension =
    summary.isMonsterSiege &&
    bossesSlain > 0 &&
    ascensionLevel >= currentMaxAsc &&
    currentMaxAsc < MAX_ASCENSION_LEVEL;
  const nextMaxAscension = unlockedNewAscension
    ? Math.min(MAX_ASCENSION_LEVEL, currentMaxAsc + 1)
    : currentMaxAsc;

  // Daily Challenge tracking
  let nextDailyRuns = state.dailyRunsCompleted;
  const nextDailyRecords: Record<string, DailyBestRecord> = { ...state.dailyRecords };
  if (summary.isDailyRun) {
    nextDailyRuns += 1;
    const trimmedKey = summary.dailyDateKey?.trim();
    const dateKey =
      trimmedKey && trimmedKey.length > 0 ? trimmedKey : getDailyChallengeSeed().dateKey;
    const prevDaily = nextDailyRecords[dateKey];
    nextDailyRecords[dateKey] = {
      bestWave: Math.max(prevDaily?.bestWave ?? 0, waveReached),
      bestTimeSec: Math.max(prevDaily?.bestTimeSec ?? 0, elapsedSec),
      bestKills: Math.max(prevDaily?.bestKills ?? 0, kills),
    };
  }

  const intermediateState: MetaSaveState = {
    ...state,
    version: META_SAVE_VERSION,
    gold: state.gold + goldEarned,
    lifetimeGoldEarned: state.lifetimeGoldEarned + goldEarned,
    bestiaryKills: nextBestiaryKills,
    maxAscensionUnlocked: nextMaxAscension,
    selectedAscension: clampInt(state.selectedAscension, 0, nextMaxAscension),
    totalRuns: state.totalRuns + 1,
    totalKills: state.totalKills + kills,
    totalBossesSlain: state.totalBossesSlain + bossesSlain,
    totalEvolutions: state.totalEvolutions + evolutionsCount,
    bestWave: summary.isMonsterSiege ? Math.max(state.bestWave, waveReached) : state.bestWave,
    bestTimeSec: Math.max(state.bestTimeSec, elapsedSec),
    bestCombo: Math.max(state.bestCombo, maxCombo),
    bestWaveAtAscensionPlus:
      summary.isMonsterSiege && ascensionLevel >= 1
        ? Math.max(state.bestWaveAtAscensionPlus, waveReached)
        : state.bestWaveAtAscensionPlus,
    dailyRunsCompleted: nextDailyRuns,
    dailyRecords: nextDailyRecords,
  };

  const { state: finalState, newlyUnlockedAchievements } = evaluateAchievements(intermediateState);

  return {
    state: finalState,
    newlyUnlockedAchievements,
    newBestiarySpecies,
    unlockedNewAscension,
  };
}
