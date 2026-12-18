import type {
  BossCreatureKind,
  CreatureEntity,
  CreatureKind,
  EnemyProjectileKind,
  RegularCreatureKind,
  StageDefinition,
} from '../core/types';
import { SeededRandom } from '../core/prng';
import { TWO_PI, angularDistance, normalizeAngle } from '../math/polar';

export type CreatureFormationKind =
  | 'phalanx_line'
  | 'charge_column'
  | 'spear_wedge'
  | 'pincer_claws'
  | 'spiral_sweep'
  | 'cross_assault';

export const CREATURE_FORMATIONS: readonly CreatureFormationKind[] = [
  'phalanx_line',
  'charge_column',
  'spear_wedge',
  'pincer_claws',
  'spiral_sweep',
  'cross_assault',
];

export interface CreatureWaveResult {
  creatures: Omit<CreatureEntity, 'id' | 'passed'>[];
  totalDepth: number;
  safeAngle: number;
  formation: CreatureFormationKind;
}

export interface SiegeBossMeta {
  name: string;
  title: string;
  kind: BossCreatureKind;
}

export interface SiegeBossSpawn {
  bossEntity: Omit<CreatureEntity, 'id' | 'passed'>;
  bossMeta: SiegeBossMeta;
}

export interface CreatureProfile {
  speedMul: number;
  radialHalfSize: number;
  angularHalfWidth: number;
  renderSize: number;
  weaveAmp: number;
  weaveFreq: number;
  baseDrift: number;
}

export const CREATURE_PROFILES: Readonly<Record<CreatureKind, CreatureProfile>> = {
  // Original 6 medieval siege monsters
  goblin: {
    speedMul: 1.01,
    radialHalfSize: 9.5,
    angularHalfWidth: 0.125,
    renderSize: 38,
    weaveAmp: 0.04,
    weaveFreq: 5.4,
    baseDrift: 0.0,
  },
  skeleton: {
    speedMul: 0.98,
    radialHalfSize: 10.5,
    angularHalfWidth: 0.135,
    renderSize: 40,
    weaveAmp: 0.015,
    weaveFreq: 3.0,
    baseDrift: 0.0,
  },
  orc: {
    speedMul: 0.96,
    radialHalfSize: 12.5,
    angularHalfWidth: 0.155,
    renderSize: 44,
    weaveAmp: 0.012,
    weaveFreq: 2.6,
    baseDrift: 0.0,
  },
  shadow_bat: {
    speedMul: 1.04,
    radialHalfSize: 9.0,
    angularHalfWidth: 0.115,
    renderSize: 38,
    weaveAmp: 0.045,
    weaveFreq: 7.2,
    baseDrift: 0.22,
  },
  dark_knight: {
    speedMul: 1.0,
    radialHalfSize: 12.5,
    angularHalfWidth: 0.155,
    renderSize: 45,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.0,
  },
  dragon: {
    speedMul: 0.97,
    radialHalfSize: 15.0,
    angularHalfWidth: 0.21,
    renderSize: 64,
    weaveAmp: 0.02,
    weaveFreq: 3.2,
    baseDrift: 0.1,
  },

  // 6 new regular medieval monsters
  slime_knight: {
    speedMul: 0.92,
    radialHalfSize: 10.5,
    angularHalfWidth: 0.135,
    renderSize: 40,
    weaveAmp: 0.038,
    weaveFreq: 6.4,
    baseDrift: 0.0,
  },
  plague_doctor: {
    speedMul: 0.94,
    radialHalfSize: 10.5,
    angularHalfWidth: 0.135,
    renderSize: 42,
    weaveAmp: 0.018,
    weaveFreq: 3.4,
    baseDrift: 0.0,
  },
  gargoyle: {
    speedMul: 1.08,
    radialHalfSize: 11.5,
    angularHalfWidth: 0.145,
    renderSize: 44,
    weaveAmp: 0.022,
    weaveFreq: 4.8,
    baseDrift: 0.12,
  },
  dire_wolf: {
    speedMul: 1.18,
    radialHalfSize: 9.5,
    angularHalfWidth: 0.125,
    renderSize: 40,
    weaveAmp: 0.036,
    weaveFreq: 6.8,
    baseDrift: 0.08,
  },
  cultist: {
    speedMul: 0.95,
    radialHalfSize: 10.5,
    angularHalfWidth: 0.135,
    renderSize: 42,
    weaveAmp: 0.02,
    weaveFreq: 3.8,
    baseDrift: 0.0,
  },
  iron_golem: {
    speedMul: 0.80,
    radialHalfSize: 14.0,
    angularHalfWidth: 0.175,
    renderSize: 52,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.0,
  },

  // 4 named 5-wave Siege Bosses
  boss_goblin_king: {
    speedMul: 0.72,
    radialHalfSize: 18,
    angularHalfWidth: 0.24,
    renderSize: 78,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.42,
  },
  boss_lich_lord: {
    speedMul: 0.68,
    radialHalfSize: 18,
    angularHalfWidth: 0.24,
    renderSize: 78,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.48,
  },
  boss_dread_knight: {
    speedMul: 0.76,
    radialHalfSize: 18,
    angularHalfWidth: 0.24,
    renderSize: 78,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.56,
  },
  boss_elder_wyrm: {
    speedMul: 0.74,
    radialHalfSize: 18,
    angularHalfWidth: 0.24,
    renderSize: 78,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.62,
  },
};

interface SiegeBossDefinition {
  kind: BossCreatureKind;
  name: string;
  title: string;
  baseHp: number;
  rangedKind: EnemyProjectileKind;
  stageId: string;
}

const SIEGE_BOSS_ROSTER: readonly SiegeBossDefinition[] = [
  {
    kind: 'boss_goblin_king',
    name: 'King Grimgut',
    title: 'Goblin Warlord',
    baseHp: 16,
    rangedKind: 'bone_arrow',
    stageId: 'ms_goblins',
  },
  {
    kind: 'boss_lich_lord',
    name: 'Malakor',
    title: 'The Crypt Lich',
    baseHp: 22,
    rangedKind: 'arcane_orb',
    stageId: 'ms_skeletons',
  },
  {
    kind: 'boss_dread_knight',
    name: 'Sir Vaelor',
    title: 'Obsidian Dreadlord',
    baseHp: 28,
    rangedKind: 'shadow_lance',
    stageId: 'ms_dark_knights',
  },
  {
    kind: 'boss_elder_wyrm',
    name: 'Ignis Rex',
    title: 'The Elder Wyrm',
    baseHp: 36,
    rangedKind: 'dragon_fire',
    stageId: 'ms_dragons',
  },
];

/**
 * Constructs a named 5-wave Siege Boss encounter entity and metadata.
 * Cycles every 5 waves:
 * - Wave 5, 25, ...  -> King Grimgut (Goblin Warlord)
 * - Wave 10, 30, ... -> Malakor (The Crypt Lich)
 * - Wave 15, 35, ... -> Sir Vaelor (Obsidian Dreadlord)
 * - Wave 20, 40, ... -> Ignis Rex (The Elder Wyrm)
 */
export function createSiegeBoss(
  waveNumber: number,
  spawnRadius: number,
  ascensionLevel = 0,
): SiegeBossSpawn {
  const safeWaveNum = Math.max(1, Math.floor(waveNumber));
  const safeAscension = Math.max(0, Math.floor(ascensionLevel));
  const siegeTier = Math.floor((safeWaveNum - 1) / 5) + 1;
  const bossDef = SIEGE_BOSS_ROSTER[(siegeTier - 1) % SIEGE_BOSS_ROSTER.length]!;
  const profile = CREATURE_PROFILES[bossDef.kind];

  const scaledHp = Math.round(
    bossDef.baseHp * (1 + (siegeTier - 1) * 0.45) * (1 + safeAscension * 0.14),
  );
  const ascensionSpeedMul = 1 + safeAscension * 0.035;
  const shootCooldown = Math.max(
    0.75,
    1.45 - Math.min(0.4, (siegeTier - 1) * 0.08) - safeAscension * 0.05,
  );

  return {
    bossEntity: {
      kind: bossDef.kind,
      angle: normalizeAngle(Math.PI * 1.5),
      distance: spawnRadius * 0.96,
      speedMul: profile.speedMul * ascensionSpeedMul,
      angularDrift: profile.baseDrift * ascensionSpeedMul,
      weaveAmp: 0,
      weaveFreq: 0,
      weavePhase: 0,
      radialHalfSize: profile.radialHalfSize,
      angularHalfWidth: profile.angularHalfWidth,
      renderSize: profile.renderSize,
      stageId: bossDef.stageId,
      animTime: 0,
      hp: scaledHp,
      maxHp: scaledHp,
      eliteTier: Math.max(1, Math.min(3, siegeTier)),
      rangedKind: bossDef.rangedKind,
      shootCooldown,
      telegraphSec: 0,
      isBoss: true,
      bossOrbitDir: 1,
      bossTargetDist: 215,
      hitFlashSec: 0,
    },
    bossMeta: {
      name: bossDef.name,
      title: bossDef.title,
      kind: bossDef.kind,
    },
  };
}

interface StageWaveConfig {
  minCount: number;
  maxCount: number;
  safeHalfArc: number;
  baseSpacing: number;
  vanguardKind: RegularCreatureKind;
  lineKind: RegularCreatureKind;
  flankKind: RegularCreatureKind;
  supportKind: RegularCreatureKind;
  roster: readonly RegularCreatureKind[];
  guaranteedDragonCount: number;
}

const STAGE_WAVE_CONFIGS: Record<string, StageWaveConfig> = {
  ms_goblins: {
    minCount: 5,
    maxCount: 6,
    safeHalfArc: 0.80,
    baseSpacing: 142,
    vanguardKind: 'goblin',
    lineKind: 'goblin',
    flankKind: 'dire_wolf',
    supportKind: 'slime_knight',
    roster: ['goblin', 'dire_wolf', 'slime_knight', 'shadow_bat'],
    guaranteedDragonCount: 0,
  },
  ms_skeletons: {
    minCount: 6,
    maxCount: 7,
    safeHalfArc: 0.74,
    baseSpacing: 136,
    vanguardKind: 'skeleton',
    lineKind: 'skeleton',
    flankKind: 'plague_doctor',
    supportKind: 'slime_knight',
    roster: ['skeleton', 'plague_doctor', 'slime_knight', 'goblin'],
    guaranteedDragonCount: 0,
  },
  ms_orcs: {
    minCount: 6,
    maxCount: 8,
    safeHalfArc: 0.68,
    baseSpacing: 132,
    vanguardKind: 'orc',
    lineKind: 'orc',
    flankKind: 'dire_wolf',
    supportKind: 'cultist',
    roster: ['orc', 'cultist', 'dire_wolf', 'shadow_bat', 'gargoyle'],
    guaranteedDragonCount: 0,
  },
  ms_dark_knights: {
    minCount: 7,
    maxCount: 8,
    safeHalfArc: 0.64,
    baseSpacing: 130,
    vanguardKind: 'dark_knight',
    lineKind: 'dark_knight',
    flankKind: 'gargoyle',
    supportKind: 'iron_golem',
    roster: ['dark_knight', 'iron_golem', 'gargoyle', 'cultist'],
    guaranteedDragonCount: 0,
  },
  ms_dragons: {
    minCount: 6,
    maxCount: 8,
    safeHalfArc: 0.62,
    baseSpacing: 134,
    vanguardKind: 'dragon',
    lineKind: 'dark_knight',
    flankKind: 'gargoyle',
    supportKind: 'iron_golem',
    roster: ['dragon', 'dark_knight', 'iron_golem', 'gargoyle', 'cultist'],
    guaranteedDragonCount: 2,
  },
};

const DEFAULT_WAVE_CONFIG: StageWaveConfig = STAGE_WAVE_CONFIGS.ms_goblins!;

/**
 * Resolves the ranged attack kind unlocked for a monster at a given wave & 5-wave siege tier.
 * - Wave 1: melee-only warm-up
 * - Wave 2+: Skeletons shoot bone arrows & Plague Doctors lob venom bolts
 * - Wave 3+: Blood Cultists fire arcane orbs
 * - Wave 4+: Dark Knights hurl shadow lances
 * - Wave 5+: Crimson Dragons spit blazing dragon fire
 * - Wave 6+ (Tier II+): Shadow Bats spit venom bolts & Goblin Skirmishers shoot bone darts
 */
function resolveRangedKind(
  kind: CreatureKind,
  waveNumber: number,
  siegeTier: number,
): EnemyProjectileKind | null {
  if (kind === 'boss_goblin_king') return 'bone_arrow';
  if (kind === 'boss_lich_lord') return 'arcane_orb';
  if (kind === 'boss_dread_knight') return 'shadow_lance';
  if (kind === 'boss_elder_wyrm') return 'dragon_fire';
  if (waveNumber < 2) return null;
  if (kind === 'skeleton') return 'bone_arrow';
  if (kind === 'plague_doctor') return 'venom_bolt';
  if (kind === 'cultist' && waveNumber >= 3) return 'arcane_orb';
  if (kind === 'dark_knight' && waveNumber >= 4) return 'shadow_lance';
  if (kind === 'dragon' && waveNumber >= 5) return 'dragon_fire';
  if (kind === 'shadow_bat' && siegeTier >= 2) return 'venom_bolt';
  if (kind === 'goblin' && siegeTier >= 2) return 'bone_arrow';
  return null;
}

/**
 * Resolves innate monster armor and 5-wave tier escalation (Armored Elites at Tier II+,
 * Abyssal Champions at Tier III+):
 * - Iron Golems have 3 HP and Gargoyles have 2 HP even in Tier I.
 * - Every 5-wave Tier smoothly scales elite HP and rank.
 */
function resolveMonsterStats(
  kind: CreatureKind,
  siegeTier: number,
  isVanguard: boolean,
): { hp: number; eliteTier: number } {
  if (siegeTier <= 1) {
    if (kind === 'iron_golem') return { hp: 3, eliteTier: 0 };
    if (kind === 'gargoyle') return { hp: 2, eliteTier: 0 };
    return { hp: 1, eliteTier: 0 };
  }

  const isHeavy =
    kind === 'dragon' ||
    kind === 'dark_knight' ||
    kind === 'orc' ||
    kind === 'slime_knight';

  if (siegeTier === 2) {
    // Waves 6-10 (Bloodmoon): innate tanks scale up; heavies & formation vanguards become 2-HP Armored Elites
    if (kind === 'iron_golem') return { hp: 4, eliteTier: 1 };
    if (kind === 'gargoyle') return { hp: 3, eliteTier: 1 };
    return isHeavy || isVanguard ? { hp: 2, eliteTier: 1 } : { hp: 1, eliteTier: 0 };
  }

  // Waves 11+ (Abyssal & Cataclysm): Iron Golems, Dragons, Dark Knights & Gargoyles lead escalated ranks
  const eliteRank = Math.min(3, siegeTier - 1);
  const extraTierHp = Math.min(3, siegeTier - 3);
  if (kind === 'iron_golem') {
    return { hp: 5 + extraTierHp, eliteTier: eliteRank };
  }
  if (kind === 'dragon' || kind === 'dark_knight' || kind === 'gargoyle') {
    return { hp: 3 + extraTierHp, eliteTier: eliteRank };
  }
  if (isHeavy || isVanguard) {
    return { hp: 2 + Math.floor(extraTierHp / 2), eliteTier: Math.min(2, siegeTier - 1) };
  }
  return siegeTier >= 4 ? { hp: 2, eliteTier: 1 } : { hp: 1, eliteTier: 0 };
}

/**
 * Deterministic 360-degree Creature Siege tactical wave director.
 * Orchestrates 6 unmistakable medieval battle formations (unison phalanx lines,
 * single-file charge columns, V-spearhead wedges, twin pincer claws, spiral sweeps,
 * and 4-point cardinal cross assaults) across infinite escalating waves with 12 medieval
 * monsters, 5-wave tier evolutions, Ascension scaling, and guaranteed fair escape lanes.
 */
export class CreatureWaveDirector {
  private readonly playerAngularSpeed: number;
  private rng: SeededRandom;
  private lastSafeAngle = 0.5;
  private lastFormation: CreatureFormationKind | null = null;
  private waveCount = 0;

  constructor(options: { playerOrbitRadius: number; playerAngularSpeed: number; seed: number }) {
    this.playerAngularSpeed = options.playerAngularSpeed;
    this.rng = new SeededRandom(options.seed);
  }

  public reset(seed: number, initialSafeAngle: number): void {
    this.rng = new SeededRandom(seed);
    this.lastSafeAngle = normalizeAngle(initialSafeAngle);
    this.lastFormation = null;
    this.waveCount = 0;
  }

  private pickFormation(): CreatureFormationKind {
    // Open each run by showcasing the iconic line, column, wedge, pincer, spiral, and cross formations
    if (this.waveCount <= CREATURE_FORMATIONS.length) {
      return CREATURE_FORMATIONS[this.waveCount - 1]!;
    }
    const candidates = CREATURE_FORMATIONS.filter((f) => f !== this.lastFormation);
    return this.rng.pick(candidates);
  }

  public generateNextWave(
    stage: StageDefinition,
    wallSpeed: number,
    startDistance: number,
    waveNumber = 1,
    ascensionLevel = 0,
  ): CreatureWaveResult {
    const cfg = STAGE_WAVE_CONFIGS[stage.id] ?? DEFAULT_WAVE_CONFIG;
    this.waveCount++;

    const safeWaveNum = Math.max(1, Math.floor(waveNumber));
    const safeAscension = Math.max(0, Math.floor(ascensionLevel));
    const siegeTier = Math.floor((safeWaveNum - 1) / 5) + 1;
    const tierOffset = siegeTier - 1;

    // 5-wave escalation swaps tougher monster lineages into earlier stages on Tier II+
    const vanguardKind: RegularCreatureKind =
      tierOffset >= 2 && cfg.vanguardKind === 'goblin'
        ? 'dark_knight'
        : tierOffset >= 1 && cfg.vanguardKind === 'goblin'
          ? 'orc'
          : tierOffset >= 2 && cfg.vanguardKind === 'skeleton'
            ? 'dark_knight'
            : tierOffset >= 2 && cfg.vanguardKind === 'orc'
              ? 'iron_golem'
              : cfg.vanguardKind;
    const lineKind: RegularCreatureKind =
      tierOffset >= 2 && cfg.lineKind === 'goblin'
        ? 'skeleton'
        : cfg.lineKind;
    const flankKind: RegularCreatureKind =
      tierOffset >= 1 && cfg.flankKind === 'goblin'
        ? 'shadow_bat'
        : cfg.flankKind;
    const supportKind: RegularCreatureKind =
      tierOffset >= 2 && cfg.supportKind === 'slime_knight'
        ? 'gargoyle'
        : cfg.supportKind;
    const rosterAccent: RegularCreatureKind = this.rng.pick(cfg.roster);
    const dragonSlots = cfg.guaranteedDragonCount + (tierOffset >= 2 ? 1 : 0);

    // Progressive per-wave, per-tier, and Ascension tightening (always clamped to solvable bounds)
    const effectiveSafeHalfArc = Math.max(
      0.54,
      cfg.safeHalfArc - tierOffset * 0.045 - ((safeWaveNum - 1) % 5) * 0.012,
    );
    const effectiveBaseSpacing = Math.max(106, cfg.baseSpacing - (safeWaveNum - 1) * 2.5);
    const tierSpeedBonus = Math.min(0.22, tierOffset * 0.055);
    const ascensionSpeedMul = 1 + safeAscension * 0.035;

    const formation = this.pickFormation();
    this.lastFormation = formation;

    // Choose next safe pocket within fair angular reach of the previous wave's pocket
    const shiftSign = this.rng.chance(0.5) ? 1 : -1;
    const shiftMag = this.waveCount === 1 ? 0.30 : 0.46 + this.rng.next() * 0.68;
    const nextSafeAngle = normalizeAngle(this.lastSafeAngle + shiftSign * shiftMag);

    const dangerSpan = TWO_PI - effectiveSafeHalfArc * 2;
    const dangerStart = nextSafeAngle + effectiveSafeHalfArc;
    const oppositeAngle = normalizeAngle(nextSafeAngle + Math.PI);
    const creatures: Omit<CreatureEntity, 'id' | 'passed'>[] = [];
    let maxExtraDepth = 0;

    // Cap active ranged shooters per formation so ranged attacks stay crisp, readable & fair
    // Higher Ascension tightens shooter pressure (+1 shooter every 2 levels, faster shot cadence)
    const ascensionShooterBonus = Math.floor((safeAscension + 1) / 2);
    const maxShooters =
      safeWaveNum < 2
        ? 0
        : Math.min(5, 1 + Math.floor(safeWaveNum / 4) + ascensionShooterBonus);
    let assignedShooters = 0;

    // Helper that enforces the guaranteed safe corridor and prevents cramped overlap
    const pushUnit = (
      kind: CreatureKind,
      angle: number,
      extraDist: number,
      speedMul: number,
      syncAnimTime: number,
      isVanguard = false,
      allowOverlap = false,
    ): boolean => {
      const profile = CREATURE_PROFILES[kind];
      const normAngle = normalizeAngle(angle);
      const minSafeClearance = effectiveSafeHalfArc + profile.angularHalfWidth + 0.04;
      if (angularDistance(normAngle, nextSafeAngle) < minSafeClearance) {
        return false;
      }
      const distance = startDistance + Math.max(0, extraDist);
      if (!allowOverlap) {
        const collides = creatures.some(
          (other) =>
            Math.abs(other.distance - distance) < 16 &&
            angularDistance(other.angle, normAngle) < (other.angularHalfWidth + profile.angularHalfWidth) * 0.85,
        );
        if (collides) return false;
      }
      if (extraDist > maxExtraDepth) maxExtraDepth = extraDist;

      const { hp, eliteTier } = resolveMonsterStats(kind, siegeTier, isVanguard);
      const rangedKind = resolveRangedKind(kind, safeWaveNum, siegeTier);
      let shootCooldown = -1;
      if (rangedKind !== null && assignedShooters < maxShooters) {
        assignedShooters++;
        // Faster trigger in higher 5-wave tiers & Ascension levels; staggered so shots stay readable
        const minDelay = Math.max(0.32, 0.45 - safeAscension * 0.025);
        const baseDelay = Math.max(minDelay, 1.05 - tierOffset * 0.14 - safeAscension * 0.06);
        const staggerStep = Math.max(0.18, 0.32 - safeAscension * 0.02);
        shootCooldown = baseDelay + (assignedShooters - 1) * staggerStep + this.rng.next() * 0.28;
      }

      creatures.push({
        kind,
        angle: normAngle,
        distance,
        speedMul: (speedMul + tierSpeedBonus) * ascensionSpeedMul,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: profile.radialHalfSize,
        angularHalfWidth: profile.angularHalfWidth,
        renderSize: profile.renderSize + (eliteTier > 0 ? 3 : 0),
        stageId: stage.id,
        animTime: syncAnimTime,
        hp,
        maxHp: hp,
        eliteTier,
        rangedKind,
        shootCooldown,
        telegraphSec: 0,
      });
      return true;
    };

    const countBoost = Math.min(2, tierOffset);
    const count = this.rng.nextInt(cfg.minCount, cfg.maxCount) + countBoost;
    const unisonSpeed = CREATURE_PROFILES[lineKind].speedMul;

    if (formation === 'phalanx_line') {
      // 1. UNISON PHALANX LINE: shoulder-to-shoulder firing line marching in lockstep unison
      const lineCount = Math.max(5, Math.min(9, count));
      const margin = 0.26;
      const usableSpan = Math.max(0.4, dangerSpan - margin * 2);
      const centerIdx = Math.floor(lineCount * 0.5);
      for (let i = 0; i < lineCount; i++) {
        const frac = lineCount === 1 ? 0.5 : i / (lineCount - 1);
        const angle = dangerStart + margin + frac * usableSpan;
        const isDragonSlot =
          dragonSlots > 0 &&
          (i === Math.floor(lineCount * 0.3) || (dragonSlots >= 2 && i === Math.floor(lineCount * 0.7)));
        const kind: CreatureKind = isDragonSlot
          ? 'dragon'
          : i === centerIdx
            ? vanguardKind
            : i === 0 || i === lineCount - 1
              ? flankKind
              : Math.abs(i - centerIdx) === 1
                ? supportKind
                : i % 2 === 0
                  ? lineKind
                  : rosterAccent;
        pushUnit(kind, angle, 0, unisonSpeed, 0, i === centerIdx || isDragonSlot);
      }
    } else if (formation === 'charge_column') {
      // 2. SINGLE-FILE CHARGE COLUMNS: 2-3 straight radial trains charging in unison along straight rays
      const columnCount = count >= 7 ? 3 : 2;
      const depthPerCol = 3;
      const radialStep = 30;
      const columnOffsets =
        columnCount === 3
          ? [dangerSpan * 0.20, dangerSpan * 0.50, dangerSpan * 0.80]
          : [dangerSpan * 0.28, dangerSpan * 0.72];

      for (let c = 0; c < columnOffsets.length; c++) {
        const colAngle = dangerStart + columnOffsets[c]!;
        const colBodyKind: CreatureKind =
          dragonSlots > 0 && c < dragonSlots
            ? 'dragon'
            : c % 2 === 0
              ? lineKind
              : flankKind;
        const colTailKind: CreatureKind = c % 2 === 0 ? supportKind : rosterAccent;
        // Every rank within a column shares the same speed so columns stay locked in single-file trains
        const colSpeed = CREATURE_PROFILES[colBodyKind].speedMul;
        for (let rank = 0; rank < depthPerCol; rank++) {
          const unitKind =
            rank === 0
              ? dragonSlots > 0 && c < dragonSlots
                ? 'dragon'
                : c % 2 === 0
                  ? vanguardKind
                  : flankKind
              : rank === 1
                ? colBodyKind
                : colTailKind;
          pushUnit(unitKind, colAngle, rank * radialStep, colSpeed, 0, rank === 0, true);
        }
      }
    } else if (formation === 'spear_wedge') {
      // 3. V-FORMATION SPEARHEAD WEDGE: vanguard captain at the front tip with symmetric diagonal wings
      const wingPairs = Math.max(2, Math.min(3, Math.floor((count - 1) / 2)));
      const angleStep = Math.min(0.38, (dangerSpan * 0.42) / Math.max(1, wingPairs));
      const radialStep = 24;

      // Tip of the arrowhead
      pushUnit(dragonSlots > 0 ? 'dragon' : vanguardKind, oppositeAngle, 0, unisonSpeed, 0, true);
      for (let w = 1; w <= wingPairs; w++) {
        const wingKind: CreatureKind =
          dragonSlots > 1 && w === 1
            ? 'dragon'
            : w === wingPairs
              ? flankKind
              : w === 1
                ? supportKind
                : rosterAccent;
        pushUnit(wingKind, oppositeAngle - w * angleStep, w * radialStep, unisonSpeed, 0, w === 1);
        pushUnit(wingKind, oppositeAngle + w * angleStep, w * radialStep, unisonSpeed, 0, w === 1);
      }
    } else if (formation === 'pincer_claws') {
      // 4. TWIN PINCER CLAWS: two tight synchronized strike squads squeezing from left & right flanks
      const perClaw = Math.max(3, Math.min(4, Math.ceil(count / 2)));
      const clawSpacing = 0.28;
      const edgePad = 0.26;

      for (let i = 0; i < perClaw; i++) {
        const kindLeft: CreatureKind =
          dragonSlots > 0 && i === 0
            ? 'dragon'
            : i === 0
              ? vanguardKind
              : i === 1
                ? supportKind
                : i === 2
                  ? flankKind
                  : rosterAccent;
        const kindRight: CreatureKind =
          dragonSlots > 1 && i === 0
            ? 'dragon'
            : i === 0
              ? vanguardKind
              : i === 1
                ? supportKind
                : i === 2
                  ? flankKind
                  : rosterAccent;
        const clawDepth = i * 12;
        pushUnit(kindLeft, dangerStart + edgePad + i * clawSpacing, clawDepth, unisonSpeed, 0, i === 0);
        pushUnit(kindRight, dangerStart + dangerSpan - edgePad - i * clawSpacing, clawDepth, unisonSpeed, 0, i === 0);
      }
    } else if (formation === 'spiral_sweep') {
      // 5. SWEEPING SPIRAL STAIRCASE: continuous diagonal staircase forcing smooth circular orbiting
      const sweepCount = Math.max(5, Math.min(8, count));
      const clockwise = this.rng.chance(0.5);
      const margin = 0.26;
      const usableSpan = Math.max(0.4, dangerSpan - margin * 2);
      const radialStep = 17;

      for (let i = 0; i < sweepCount; i++) {
        const frac = sweepCount === 1 ? 0.5 : i / (sweepCount - 1);
        const offset = clockwise ? frac * usableSpan : (1 - frac) * usableSpan;
        const angle = dangerStart + margin + offset;
        const kind: CreatureKind =
          dragonSlots > 0 && (i === 0 || (dragonSlots >= 2 && i === sweepCount - 1))
            ? 'dragon'
            : i === 0
              ? vanguardKind
              : i % 3 === 1
                ? supportKind
                : i % 3 === 2
                  ? flankKind
                  : rosterAccent;
        pushUnit(kind, angle, i * radialStep, unisonSpeed, i * 0.08, i === 0);
      }
    } else {
      // 6. CARDINAL CROSS ASSAULT: 4 synchronized vanguard pairs converging from 4 distinct directions
      const margin = 0.26;
      const usableSpan = Math.max(0.6, dangerSpan - margin * 2);
      const armFracs = [0, 0.34, 0.66, 1];
      for (let arm = 0; arm < armFracs.length; arm++) {
        const armAngle = normalizeAngle(dangerStart + margin + armFracs[arm]! * usableSpan);
        const leadKind: CreatureKind =
          dragonSlots > 0 && arm < dragonSlots
            ? 'dragon'
            : arm % 2 === 0
              ? vanguardKind
              : arm === 1
                ? lineKind
                : rosterAccent;
        const followerKind: CreatureKind = arm % 2 === 0 ? supportKind : flankKind;
        const armSpeed = CREATURE_PROFILES[leadKind].speedMul;
        const placedLead = pushUnit(leadKind, armAngle, 0, armSpeed, 0, true);
        if (placedLead) {
          pushUnit(followerKind, armAngle, 28, armSpeed, 0, false, true);
        }
      }
    }

    // Guarantee wave spacing gives the player comfortable time to orbit to nextSafeAngle
    // AND clears the full radial depth of multi-rank formations (columns, wedges, spirals)
    const travelTimeNeeded = shiftMag / (this.playerAngularSpeed * 0.62);
    const minSolvableSpacing = travelTimeNeeded * wallSpeed * ascensionSpeedMul + 66;
    const totalDepth = maxExtraDepth + Math.max(effectiveBaseSpacing, minSolvableSpacing);

    this.lastSafeAngle = nextSafeAngle;
    return {
      creatures,
      totalDepth,
      safeAngle: nextSafeAngle,
      formation,
    };
  }
}
