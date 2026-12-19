import type {
  AbilityState,
  AdventurerSkin,
  AlliedMinion,
  ArenaPickup,
  ArenaPickupKind,
  BiomeDefinition,
  BoonDefinition,
  BoonId,
  BossCreatureKind,
  BossState,
  CreatureEntity,
  DashAfterimage,
  EnemyProjectile,
  EnemyProjectileKind,
  EngineConfig,
  EngineEvent,
  FireballElement,
  FireballProjectile,
  FloatingText,
  FrostNovaWave,
  GamePhase,
  HazardZone,
  HazardZoneKind,
  InputState,
  LightningBolt,
  MazeTier,
  MeleeSlash,
  MeleeSlashStyle,
  MetaRunModifiers,
  OrbitingOrb,
  PlayerState,
  RadialDivider,
  SimulationSnapshot,
  SkyBeam,
  SkyBeamKind,
  StageDefinition,
  WallExplosion,
  WallSegment,
} from '../core/types';
import { SeededRandom } from '../core/prng';
import {
  TWO_PI,
  angleOverlapsSector,
  angleToSector,
  angularDistance,
  getSectorArc,
  normalizeAngle,
  shortestAngleDelta,
} from '../math/polar';
import { CreatureWaveDirector, createSiegeBoss, type SiegeBossMeta } from '../maze/creatures';
import { MazeDirector, resolveEffectiveMazeTier } from '../maze/generator';
import { ROGUELIKE_BOONS, areBoonRequirementsMet } from '../../game/boons';
import { getHeroClass } from '../../game/classes';

export type EngineEventListener = (event: EngineEvent) => void;

/** Duration (seconds) of each infinite Monster Siege wave before earning a Roguelike Upgrade */
export const SIEGE_WAVE_DURATION_SEC = 30;

const DEFAULT_TRAIL_LENGTH = 10;
const STAGE_CROSSFADE_SEC = 2.2;
const DEFAULT_MAX_HP = 3;
const MAX_HP_CAP = 6;
const MAX_FIREBALL_CAP = 12;
const MAX_FLOATING_TEXTS = 24;
const MAX_PICKUPS = 28;
const MAX_HAZARD_ZONES = 8;
const MAX_ALLIED_MINIONS = 6;
const COMBO_WINDOW_SEC = 3.5;
const POISON_DURATION_SEC = 3.0;
const POISON_TICK_INTERVAL_SEC = 1.2;
const HIT_INVULN_SEC = 1.35;
const SHIELD_INVULN_SEC = 0.95;
const DEFAULT_MAX_FIREBALL_CHARGES = 5;
const FIREBALL_COOLDOWN_SEC = 0.16;
const FIREBALL_SPEED = 560;
const FIREBALL_RADIUS = 11;
const FIREBALL_ANGULAR_HALF_WIDTH = 0.085;
const WALL_EXPLOSION_DURATION_SEC = 0.52;
const FROST_NOVA_BASE_CD = 5.5;
const FROST_NOVA_DURATION_SEC = 0.52;
const FROST_SLOW_BASE_SEC = 3.0;
const DASH_BASE_CD = 3.5;
const DASH_ANGLE_STEP = 1.25;
const DASH_INVULN_SEC = 0.42;
const DASH_GHOST_DURATION_SEC = 0.38;
const LIGHTNING_BASE_CD = 7.0;
const LIGHTNING_DURATION_SEC = 0.34;
const KILLS_PER_FIREBALL_CHARGE = 6;
const ENEMY_TELEGRAPH_DURATION_SEC = 0.48;
const MAX_ENEMY_PROJECTILES_BASE = 6;
const DEFAULT_META_MODIFIERS: MetaRunModifiers = {
  bonusMaxHp: 0,
  bonusMaxFireballs: 0,
  speedBonus: 0,
  cooldownReduction: 0,
  critChanceBonus: 0,
  goldMultiplier: 1,
  startingRerolls: 1,
  startWithAegis: false,
  ascensionLevel: 0,
};

function validateConfig(config: EngineConfig): void {
  if (!config.biomes || config.biomes.length === 0) {
    throw new Error('EngineConfig.biomes must contain at least one BiomeDefinition');
  }
  if (config.coreRadius <= 0 || config.playerOrbitRadius <= config.coreRadius) {
    throw new RangeError('playerOrbitRadius must be strictly greater than coreRadius > 0');
  }
  if (config.spawnRadius <= config.playerOrbitRadius + config.wallThickness) {
    throw new RangeError('spawnRadius must exceed playerOrbitRadius + wallThickness');
  }
  if (config.playerAngularSpeed <= 0 || config.wallThickness <= 0) {
    throw new RangeError('playerAngularSpeed and wallThickness must be positive');
  }
  for (const biome of config.biomes) {
    if (biome.sectors < 3) {
      throw new RangeError(`Biome "${biome.id}" must have at least 3 sectors`);
    }
    if (biome.baseWallSpeed <= 0 || biome.maxWallSpeed < biome.baseWallSpeed) {
      throw new RangeError(`Biome "${biome.id}" has invalid wall speed bounds`);
    }
    if (!biome.stages || biome.stages.length === 0) {
      throw new RangeError(`Biome "${biome.id}" must define at least one StageDefinition`);
    }
  }
}

/**
 * Pure, headless, zero-GC-in-hot-loop simulation core for GE_1.
 * Runs cleanly at 240Hz fixed timestep for buttery-smooth 144fps+ rendering.
 */
export class GameSimulation {
  private readonly config: EngineConfig;
  private readonly listeners = new Set<EngineEventListener>();
  private readonly mazeDirector: MazeDirector;
  private readonly creatureDirector: CreatureWaveDirector;
  private rng: SeededRandom;

  private phase: GamePhase = 'title';
  private endlessMode = true;
  private autoPickBoons = false;
  private startBiomeIndex = 0;
  private biomeIndex = 0;
  private stageIndex = 0;
  private previousStage: StageDefinition;
  private stageBlend = 1;
  private seed: number;

  private elapsedSec = 0;
  private landscapeElapsedSec = 0;
  private bestTimeSec = 0;
  private wallsCleared = 0;
  private kills = 0;
  private goldEarned = 0;
  private comboCount = 0;
  private maxCombo = 0;
  private comboTimerSec = 0;
  private rerollsLeft = 1;
  private bossesSlain = 0;
  private killStreakForCharge = 0;
  private killsPerCharge = KILLS_PER_FIREBALL_CHARGE;
  private siegeWaveNumber = 1;
  private mazeTier: MazeTier = 1;

  private worldAngle = 0;
  private rotationDir: -1 | 1 = 1;
  private rotationSpeed = 0;
  private nextReverseTimeSec = 6.5;
  private wallSpeed = 0;

  private beatAccumulator = 0;
  private beatIndex = 0;
  private beatPulse = 0;
  private screenShake = 0;
  private hitFlash = 0;

  private nextEntityId = 1;
  private spawnFrontier = 0;
  private selectedSkin: AdventurerSkin = 'master_wizard';
  private metaModifiers: MetaRunModifiers = { ...DEFAULT_META_MODIFIERS };

  private readonly baseMaxHp: number;
  private readonly baseMaxFireballCharges: number;
  private maxFireballCharges: number;
  private fireballCharges: number;
  private fireballCooldownSec = 0;
  private frostNovaCd = 0;
  private frostNovaMaxCd = FROST_NOVA_BASE_CD;
  private dashCd = 0;
  private dashMaxCd = DASH_BASE_CD;
  private lightningCd = 0;
  private lightningMaxCd = LIGHTNING_BASE_CD;
  private frostSlowSec = 0;
  private whirlwindSec = 0;
  private whirlwindTickSec = 0;
  private slashFlipToggle = false;
  private hasAegisShield = false;
  private hasPhoenixPact = false;
  private phoenixReviveUsed = false;

  // Roguelike Boon & Hero Class modifiers (reset each run)
  private fireballSplashScale = 1;
  private fireballHomingRank = 0;
  private playerSpeedMultiplier = 1;
  private frostRadiusBonus = 0;
  private frostDurationBonus = 0;
  private lightningMaxTargets = 4;
  private critChance = 0.1;
  private critDamageMul = 2.0;
  private spellPowerBonus = 0;
  private vampiricRank = 0;
  private vampiricKillCounter = 0;
  private goldBonusMul = 1;
  private orbitingOrbCount = 0;
  private orbitingOrbPhase = 0;

  // Legendary Spell Evolution flags (reset each run)
  private hasEvoMeteor = false;
  private hasEvoAbsoluteZero = false;
  private hasEvoTempest = false;
  private hasEvoPhantomBlink = false;
  private hasEvoBladeRing = false;

  // Active 5-Wave Siege Boss tracking
  private activeBossMeta: (SiegeBossMeta & { id: number }) | null = null;
  private bossOrbitSwitchTimer = 0;
  private readonly bossView: BossState = {
    id: 0,
    kind: 'boss_goblin_king',
    name: '',
    title: '',
    hp: 0,
    maxHp: 0,
    phase: 1,
  };

  private player: PlayerState = {
    angle: Math.PI / 6,
    moveDir: 0,
    facing: 1,
    animTime: 0,
    alive: true,
    hp: DEFAULT_MAX_HP,
    maxHp: DEFAULT_MAX_HP,
    invulnSec: 0,
    skin: 'master_wizard',
    castAnimSec: 0,
    castSlot: 0,
    castSwingFlip: false,
    trail: Array.from({ length: DEFAULT_TRAIL_LENGTH }, () => Math.PI / 6),
  };

  private readonly abilitiesView: AbilityState = {
    fireballCharges: DEFAULT_MAX_FIREBALL_CHARGES,
    maxFireballCharges: DEFAULT_MAX_FIREBALL_CHARGES,
    frostNovaCd: 0,
    frostNovaMaxCd: FROST_NOVA_BASE_CD,
    dashCd: 0,
    dashMaxCd: DASH_BASE_CD,
    lightningCd: 0,
    lightningMaxCd: LIGHTNING_BASE_CD,
    frostSlowSec: 0,
    whirlwindSec: 0,
    activeMinions: 0,
    killStreakForCharge: 0,
    hasAegisShield: false,
    hasPhoenixPact: false,
  };

  private walls: WallSegment[] = [];
  private dividers: RadialDivider[] = [];
  private creatures: CreatureEntity[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private fireballs: FireballProjectile[] = [];
  private explosions: WallExplosion[] = [];
  private frostWaves: FrostNovaWave[] = [];
  private lightningBolts: LightningBolt[] = [];
  private dashGhosts: DashAfterimage[] = [];
  private meleeSlashes: MeleeSlash[] = [];
  private hazardZones: HazardZone[] = [];
  private alliedMinions: AlliedMinion[] = [];
  private skyBeams: SkyBeam[] = [];
  private pickups: ArenaPickup[] = [];
  private floatingTexts: FloatingText[] = [];
  private orbitingOrbs: OrbitingOrb[] = [];
  private pendingBoons: BoonDefinition[] = [];
  private activeBoons: BoonId[] = [];
  private evolutionsUnlocked: BoonId[] = [];
  private readonly boonRanks = new Map<BoonId, number>();
  private speciesSlainThisRun: Record<string, number> = {};

  /** Reusable snapshot container to prevent per-frame object allocations at 144fps+ */
  private readonly reusableSnapshot: SimulationSnapshot;

  constructor(config: EngineConfig) {
    validateConfig(config);
    this.config = config;
    this.baseMaxHp = Math.max(1, Math.floor(config.maxHp ?? DEFAULT_MAX_HP));
    this.baseMaxFireballCharges = Math.max(0, Math.floor(config.maxFireballCharges ?? DEFAULT_MAX_FIREBALL_CHARGES));
    this.maxFireballCharges = this.baseMaxFireballCharges;
    this.fireballCharges = this.maxFireballCharges;
    this.player.hp = this.baseMaxHp;
    this.player.maxHp = this.baseMaxHp;
    this.seed = config.seed ?? 1337;
    this.rng = new SeededRandom(this.seed);
    this.mazeDirector = new MazeDirector({
      playerAngularSpeed: config.playerAngularSpeed,
      wallThickness: config.wallThickness,
      seed: this.seed,
    });
    this.creatureDirector = new CreatureWaveDirector({
      playerOrbitRadius: config.playerOrbitRadius,
      playerAngularSpeed: config.playerAngularSpeed,
      seed: this.seed ^ 0x2c9e1f,
    });

    const initialBiome = this.config.biomes[0]!;
    const initialStage = initialBiome.stages[0]!;
    this.previousStage = initialStage;

    this.reusableSnapshot = {
      phase: this.phase,
      elapsedSec: 0,
      landscapeElapsedSec: 0,
      bestTimeSec: 0,
      wallsCleared: 0,
      kills: 0,
      goldEarned: 0,
      comboCount: 0,
      maxCombo: 0,
      comboTimerSec: 0,
      rerollsLeft: this.rerollsLeft,
      ascensionLevel: 0,
      bossesSlain: 0,
      critChance: this.critChance,
      fireballCharges: this.fireballCharges,
      maxFireballCharges: this.maxFireballCharges,
      abilities: this.abilitiesView,
      mazeTier: 1,
      biomeIndex: 0,
      biome: initialBiome,
      stageIndex: 0,
      waveNumber: 1,
      siegeTier: 1,
      stage: initialStage,
      previousStage: initialStage,
      stageBlend: 1,
      stageProgress: 0,
      nextBiomeProgress: 0,
      worldAngle: 0,
      rotationSpeed: 0,
      wallSpeed: 0,
      beatPulse: 0,
      screenShake: 0,
      hitFlash: 0,
      player: this.player,
      boss: null,
      walls: this.walls,
      dividers: this.dividers,
      creatures: this.creatures,
      enemyProjectiles: this.enemyProjectiles,
      fireballs: this.fireballs,
      explosions: this.explosions,
      frostWaves: this.frostWaves,
      lightningBolts: this.lightningBolts,
      dashGhosts: this.dashGhosts,
      meleeSlashes: this.meleeSlashes,
      hazardZones: this.hazardZones,
      alliedMinions: this.alliedMinions,
      skyBeams: this.skyBeams,
      pickups: this.pickups,
      floatingTexts: this.floatingTexts,
      orbitingOrbs: this.orbitingOrbs,
      pendingBoons: this.pendingBoons,
      activeBoons: this.activeBoons,
      evolutionsUnlocked: this.evolutionsUnlocked,
      speciesSlainThisRun: this.speciesSlainThisRun,
      endlessMode: true,
      seed: this.seed,
    };

    this.syncBiomeDynamics();
  }

  public setMetaModifiers(mods: Partial<MetaRunModifiers>): void {
    const merged: MetaRunModifiers = {
      ...DEFAULT_META_MODIFIERS,
      ...this.metaModifiers,
      ...mods,
    };
    this.metaModifiers = {
      bonusMaxHp: Math.max(0, Math.floor(merged.bonusMaxHp)),
      bonusMaxFireballs: Math.max(0, Math.floor(merged.bonusMaxFireballs)),
      speedBonus: Math.max(0, Math.min(0.6, merged.speedBonus)),
      cooldownReduction: Math.max(0, Math.min(0.5, merged.cooldownReduction)),
      critChanceBonus: Math.max(0, Math.min(0.6, merged.critChanceBonus)),
      goldMultiplier: Math.max(0.5, merged.goldMultiplier),
      startingRerolls: Math.max(0, Math.floor(merged.startingRerolls)),
      startWithAegis: Boolean(merged.startWithAegis),
      ascensionLevel: Math.max(0, Math.min(10, Math.floor(merged.ascensionLevel))),
    };
    if (this.phase === 'title') {
      this.rerollsLeft = this.metaModifiers.startingRerolls;
      this.syncBiomeDynamics();
    }
  }

  public setAutoPickBoons(enabled: boolean): void {
    this.autoPickBoons = enabled;
  }

  public onEvent(listener: EngineEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: EngineEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  public setBestTime(seconds: number): void {
    if (Number.isFinite(seconds) && seconds > this.bestTimeSec) {
      this.bestTimeSec = seconds;
    }
  }

  public setAdventurerSkin(skin: AdventurerSkin): void {
    this.selectedSkin = skin;
    this.player.skin = skin;
  }

  public setStartBiome(biomeIndex: number, endlessMode = true): void {
    if (biomeIndex < 0 || biomeIndex >= this.config.biomes.length) {
      throw new RangeError(`biomeIndex ${biomeIndex} out of bounds [0, ${this.config.biomes.length - 1}]`);
    }
    this.startBiomeIndex = biomeIndex;
    this.endlessMode = endlessMode;
    if (this.phase === 'title') {
      this.biomeIndex = biomeIndex;
      this.stageIndex = 0;
      const stage = this.getCurrentStage();
      this.previousStage = stage;
      this.stageBlend = 1;
      this.syncBiomeDynamics();
    }
  }

  public getCurrentBiome(): BiomeDefinition {
    return this.config.biomes[this.biomeIndex] as BiomeDefinition;
  }

  public getCurrentStage(): StageDefinition {
    const biome = this.getCurrentBiome();
    const clampedIdx = Math.min(this.stageIndex, biome.stages.length - 1);
    return biome.stages[clampedIdx] as StageDefinition;
  }

  private getElement(): FireballElement {
    return getHeroClass(this.player.skin).element;
  }

  public startRun(seed?: number): void {
    this.seed = seed ?? (this.config.seed ?? Math.floor(Date.now() % 2147483647));
    this.rng = new SeededRandom(this.seed);
    this.biomeIndex = this.startBiomeIndex;
    this.stageIndex = 0;
    this.elapsedSec = 0;
    this.landscapeElapsedSec = 0;
    this.wallsCleared = 0;
    this.kills = 0;
    this.goldEarned = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimerSec = 0;
    this.bossesSlain = 0;
    this.killStreakForCharge = 0;
    this.siegeWaveNumber = 1;

    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
    const hero = getHeroClass(this.selectedSkin);
    const meta = this.metaModifiers;
    this.previousStage = stage;
    this.stageBlend = 1;
    this.mazeTier = stage.minMazeTier;

    this.worldAngle = 0;
    this.rotationDir = this.rng.chance(0.5) ? 1 : -1;
    this.nextReverseTimeSec = (5.0 + this.rng.next() * 2.8) * biome.reverseIntervalScale;
    this.beatAccumulator = 0;
    this.beatIndex = 0;
    this.beatPulse = 0;
    this.screenShake = 0;
    this.hitFlash = 0;

    this.walls.length = 0;
    this.dividers.length = 0;
    this.creatures.length = 0;
    this.enemyProjectiles.length = 0;
    this.fireballs.length = 0;
    this.explosions.length = 0;
    this.frostWaves.length = 0;
    this.lightningBolts.length = 0;
    this.dashGhosts.length = 0;
    this.meleeSlashes.length = 0;
    this.hazardZones.length = 0;
    this.alliedMinions.length = 0;
    this.skyBeams.length = 0;
    this.pickups.length = 0;
    this.floatingTexts.length = 0;
    this.orbitingOrbs.length = 0;
    this.pendingBoons.length = 0;
    this.activeBoons.length = 0;
    this.evolutionsUnlocked.length = 0;
    this.boonRanks.clear();
    this.speciesSlainThisRun = {};
    this.reusableSnapshot.speciesSlainThisRun = this.speciesSlainThisRun;
    this.activeBossMeta = null;
    this.bossOrbitSwitchTimer = 0;

    // Wire Hero Class & Meta Citadel Armory modifiers
    const metaCdMul = Math.max(0.4, 1 - meta.cooldownReduction);
    const startMaxHp = Math.min(MAX_HP_CAP, Math.max(1, hero.baseMaxHp + meta.bonusMaxHp));
    const startMaxFireballs = Math.min(
      MAX_FIREBALL_CAP,
      Math.max(0, hero.baseMaxFireballs + meta.bonusMaxFireballs),
    );

    this.maxFireballCharges = startMaxFireballs;
    this.fireballCharges = startMaxFireballs;
    this.fireballCooldownSec = 0;
    this.frostNovaMaxCd = Math.max(1.8, FROST_NOVA_BASE_CD * metaCdMul * hero.frostCdMul);
    this.frostNovaCd = 0;
    this.dashMaxCd = Math.max(0.9, DASH_BASE_CD * metaCdMul * hero.dashCdMul);
    this.dashCd = 0;
    this.lightningMaxCd = Math.max(2.0, LIGHTNING_BASE_CD * metaCdMul * hero.lightningCdMul);
    this.lightningCd = 0;
    this.frostSlowSec = 0;
    this.whirlwindSec = 0;
    this.whirlwindTickSec = 0;
    this.slashFlipToggle = false;
    this.hasAegisShield = hero.startsWithAegis || meta.startWithAegis;
    this.hasPhoenixPact = false;
    this.phoenixReviveUsed = false;

    this.fireballSplashScale = hero.splashScale;
    this.fireballHomingRank = 0;
    this.playerSpeedMultiplier = hero.speedMul + meta.speedBonus;
    this.frostRadiusBonus = hero.frostRadiusBonus;
    this.frostDurationBonus = hero.frostDurationBonus;
    this.lightningMaxTargets = 4 + hero.lightningBonusTargets;
    this.killsPerCharge = hero.killsPerCharge;
    this.critChance = Math.min(0.95, Math.max(0, hero.critChance + meta.critChanceBonus));
    this.critDamageMul = hero.critDamageMul;
    this.spellPowerBonus = 0;
    this.vampiricRank = 0;
    this.vampiricKillCounter = 0;
    this.goldBonusMul = hero.goldBonusMul * meta.goldMultiplier;
    this.rerollsLeft = meta.startingRerolls;

    this.hasEvoMeteor = false;
    this.hasEvoAbsoluteZero = false;
    this.hasEvoTempest = false;
    this.hasEvoPhantomBlink = false;
    this.hasEvoBladeRing = false;

    // Frost Necromancer signature passive: starts with 1 Orbiting Rune Orb
    this.orbitingOrbCount = hero.id === 'frost_necromancer' ? 1 : 0;
    this.orbitingOrbPhase = 0;
    this.nextEntityId = 1;

    const initialAngle = getSectorArc(0, biome.sectors).center;
    this.player.angle = initialAngle;
    this.player.moveDir = 0;
    this.player.facing = 1;
    this.player.animTime = 0;
    this.player.alive = true;
    this.player.hp = startMaxHp;
    this.player.maxHp = startMaxHp;
    this.player.invulnSec = 0;
    this.player.skin = this.selectedSkin;
    this.player.castAnimSec = 0;
    this.player.castSlot = 0;
    this.player.castSwingFlip = false;
    for (let i = 0; i < DEFAULT_TRAIL_LENGTH; i++) {
      this.player.trail[i] = initialAngle;
    }

    this.syncOrbitingOrbs();
    this.mazeDirector.reset(this.seed ^ 0x51f15e, 0);
    this.creatureDirector.reset(this.seed ^ 0x2c9e1f, initialAngle);
    this.syncBiomeDynamics();

    // Give the player a crisp visual runway from the circular horizon
    this.spawnFrontier = this.config.spawnRadius * 0.94;
    this.fillSpawnQueue();

    this.phase = 'playing';
    this.emit({ type: 'run_started', biomeId: biome.id, stageId: stage.id, seed: this.seed });
  }

  private getEffectiveGoldMultiplier(): number {
    const comboBonus = 1 + Math.min(2.0, this.comboCount * 0.05);
    const ascensionBonus = 1 + this.metaModifiers.ascensionLevel * 0.15;
    return this.goldBonusMul * comboBonus * ascensionBonus;
  }

  private rollSpellDamage(baseDamage: number, bonusCritChance = 0): { damage: number; isCrit: boolean } {
    const totalBase = baseDamage + this.spellPowerBonus;
    const effectiveCrit = Math.min(1, Math.max(0, this.critChance + bonusCritChance));
    const isCrit = effectiveCrit > 0 && this.rng.next() < effectiveCrit;
    const damage = isCrit ? Math.max(totalBase + 1, Math.round(totalBase * this.critDamageMul)) : totalBase;
    return { damage, isCrit };
  }

  private spawnHazardZone(opts: {
    angle: number;
    distance: number;
    radius: number;
    fullRing?: boolean;
    kind: HazardZoneKind;
    element: FireballElement;
    maxAgeSec: number;
    tickIntervalSec: number;
    damagePerTick: number;
    slows: boolean;
    dissolvesProjectiles: boolean;
    appliesPoison?: boolean;
  }): void {
    if (this.hazardZones.length >= MAX_HAZARD_ZONES) {
      this.hazardZones.shift();
    }
    this.hazardZones.push({
      id: this.nextEntityId++,
      angle: normalizeAngle(opts.angle),
      distance: opts.distance,
      radius: opts.radius,
      fullRing: opts.fullRing,
      kind: opts.kind,
      element: opts.element,
      ageSec: 0,
      maxAgeSec: opts.maxAgeSec,
      tickTimerSec: 0.08,
      tickIntervalSec: opts.tickIntervalSec,
      damagePerTick: opts.damagePerTick,
      slows: opts.slows,
      dissolvesProjectiles: opts.dissolvesProjectiles,
      appliesPoison: opts.appliesPoison,
    });
  }

  private spawnAlliedSkeleton(angle: number, distance: number, evolved: boolean): void {
    if (this.alliedMinions.length >= MAX_ALLIED_MINIONS) {
      this.alliedMinions.shift();
    }
    const maxHp = evolved ? 3 : 2;
    this.alliedMinions.push({
      id: this.nextEntityId++,
      kind: 'frost_skeleton',
      angle: normalizeAngle(angle),
      distance: Math.max(this.config.playerOrbitRadius + 16, Math.min(this.config.spawnRadius * 0.85, distance)),
      speed: evolved ? 158 : 132,
      hp: maxHp,
      maxHp,
      ageSec: 0,
      maxAgeSec: evolved ? 9.5 : 7.5,
      animTime: this.rng.next() * 4,
      attackCd: 0,
      element: 'cyan',
      evolved,
    });
  }

  private spawnSkyBeam(
    angle: number,
    distance: number,
    radius: number,
    kind: SkyBeamKind,
    element: FireballElement,
    durationSec = 0.44,
  ): void {
    this.skyBeams.push({
      id: this.nextEntityId++,
      angle: normalizeAngle(angle),
      distance,
      radius,
      kind,
      element,
      ageSec: 0,
      durationSec,
    });
  }

  private executeMeleeArc(opts: {
    angle: number;
    innerRadius: number;
    outerRadius: number;
    arcHalfWidth: number;
    baseDamage: number;
    bonusCritChance?: number;
    knockback: number;
    style: MeleeSlashStyle;
    element: FireballElement;
    evolved?: boolean;
    durationSec?: number;
    shatterProjectiles?: boolean;
    breakWalls?: boolean;
  }): { hitCount: number; slainCount: number } {
    this.slashFlipToggle = !this.slashFlipToggle;
    this.meleeSlashes.push({
      id: this.nextEntityId++,
      angle: normalizeAngle(opts.angle),
      innerRadius: opts.innerRadius,
      outerRadius: opts.outerRadius,
      arcHalfWidth: opts.arcHalfWidth,
      style: opts.style,
      element: opts.element,
      ageSec: 0,
      durationSec: opts.durationSec ?? 0.34,
      flipped: this.slashFlipToggle,
      evolved: opts.evolved,
    });

    const applyWitchPoison = this.player.skin === 'elder_witch';
    let hitCount = 0;
    let slainCount = 0;

    // 1. Cleave all monsters inside the melee arc
    if (this.creatures.length > 0) {
      let writeC = 0;
      for (let i = 0; i < this.creatures.length; i++) {
        const c = this.creatures[i]!;
        const inRadial =
          c.distance + c.radialHalfSize >= opts.innerRadius &&
          c.distance - c.radialHalfSize <= opts.outerRadius;
        const inArc =
          opts.arcHalfWidth >= Math.PI - 0.01 ||
          angularDistance(c.angle, opts.angle) <= opts.arcHalfWidth + c.angularHalfWidth;

        if (inRadial && inArc) {
          hitCount++;
          const { damage, isCrit } = this.rollSpellDamage(opts.baseDamage, opts.bonusCritChance ?? 0);
          c.hp -= damage;
          c.hitFlashSec = 0.16;
          if (isCrit) {
            this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.25);
          }
          this.explosions.push({
            id: this.nextEntityId++,
            sector: 0,
            sectorCount: 8,
            innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
            outerDistance: c.distance + c.radialHalfSize,
            centerAngle: c.angle,
            element: opts.element,
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC * 0.85,
          });
          if (c.hp <= 0) {
            slainCount++;
            this.wallsCleared++;
            this.recordKill(c);
          } else {
            c.distance += c.isBoss ? Math.round(opts.knockback * 0.25) : opts.knockback;
            c.telegraphSec = 0;
            if (applyWitchPoison) {
              c.poisonSec = POISON_DURATION_SEC;
            }
            this.creatures[writeC++] = c;
          }
        } else {
          this.creatures[writeC++] = c;
        }
      }
      this.creatures.length = writeC;
    }

    // 2. Deflect/shatter incoming enemy projectiles caught in the blade sweep
    if (opts.shatterProjectiles !== false && this.enemyProjectiles.length > 0) {
      let writeP = 0;
      for (let i = 0; i < this.enemyProjectiles.length; i++) {
        const p = this.enemyProjectiles[i]!;
        const inRadial =
          p.distance + p.radialHalfSize >= opts.innerRadius &&
          p.distance - p.radialHalfSize <= opts.outerRadius + 16;
        const inArc =
          opts.arcHalfWidth >= Math.PI - 0.01 ||
          angularDistance(p.angle, opts.angle) <= opts.arcHalfWidth + p.angularHalfWidth + 0.08;
        if (!(inRadial && inArc)) {
          this.enemyProjectiles[writeP++] = p;
        }
      }
      this.enemyProjectiles.length = writeP;
    }

    // 3. Shatter incoming curved walls in Wall Maze minigame when within blade reach
    if (opts.breakWalls && this.walls.length > 0) {
      let writeW = 0;
      for (let i = 0; i < this.walls.length; i++) {
        const w = this.walls[i]!;
        const wInner = w.distance;
        const wOuter = w.distance + w.thickness;
        const inRadial = wOuter >= opts.innerRadius && wInner <= opts.outerRadius + 24;
        const inArc =
          opts.arcHalfWidth >= Math.PI - 0.01 ||
          angleOverlapsSector(opts.angle, opts.arcHalfWidth * 0.65, w.sector, w.sectorCount);
        if (inRadial && inArc) {
          this.wallsCleared++;
          this.explosions.push({
            id: this.nextEntityId++,
            sector: w.sector,
            sectorCount: w.sectorCount,
            innerDistance: w.distance,
            outerDistance: w.distance + w.thickness,
            element: opts.element,
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC,
          });
          this.emit({
            type: 'wall_destroyed',
            sector: w.sector,
            distance: w.distance,
            remainingCharges: this.fireballCharges,
          });
        } else {
          this.walls[writeW++] = w;
        }
      }
      this.walls.length = writeW;
    }

    return { hitCount, slainCount };
  }

  private spawnFloatingText(
    angle: number,
    distance: number,
    text: string,
    color: string,
    scale = 1,
    durationSec = 0.85,
  ): void {
    if (this.floatingTexts.length >= MAX_FLOATING_TEXTS) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push({
      id: this.nextEntityId++,
      angle: normalizeAngle(angle),
      distance,
      text,
      color,
      scale,
      ageSec: 0,
      durationSec,
    });
  }

  private spawnPickup(kind: ArenaPickupKind, angle: number, distance: number, value: number): void {
    if (this.pickups.length >= MAX_PICKUPS) {
      return;
    }
    this.pickups.push({
      id: this.nextEntityId++,
      kind,
      angle: normalizeAngle(angle),
      distance: Math.max(this.config.playerOrbitRadius + 8, distance),
      value,
      ageSec: 0,
      maxAgeSec: 10,
    });
  }

  private syncOrbitingOrbs(): void {
    const count = Math.max(0, Math.min(4, this.orbitingOrbCount));
    const orbitR = this.config.playerOrbitRadius + 24;
    const element = this.getElement();
    while (this.orbitingOrbs.length < count) {
      this.orbitingOrbs.push({
        angle: 0,
        radius: orbitR,
        element,
        evolved: this.hasEvoBladeRing,
      });
    }
    this.orbitingOrbs.length = count;
    for (let i = 0; i < count; i++) {
      const orb = this.orbitingOrbs[i]!;
      orb.angle = normalizeAngle(this.orbitingOrbPhase + (i * TWO_PI) / count);
      orb.radius = orbitR;
      orb.element = element;
      orb.evolved = this.hasEvoBladeRing;
    }
  }

  private recordKill(creature?: CreatureEntity): void {
    this.kills++;
    this.comboCount++;
    if (this.comboCount > this.maxCombo) {
      this.maxCombo = this.comboCount;
    }
    this.comboTimerSec = COMBO_WINDOW_SEC;

    if (creature) {
      this.speciesSlainThisRun[creature.kind] = (this.speciesSlainThisRun[creature.kind] ?? 0) + 1;
      if (creature.isBoss) {
        this.bossesSlain++;
        const siegeTier = this.getSiegeTier();
        const goldBonus = Math.max(1, Math.round(80 * siegeTier * this.getEffectiveGoldMultiplier()));
        this.goldEarned += goldBonus;
        const bossName = this.activeBossMeta?.name ?? 'Siege Boss';
        // Drop 4 Gold coins + 1 Mana Gem around the defeated Boss
        for (let g = 0; g < 4; g++) {
          const offsetAngle = creature.angle + (g - 1.5) * 0.22;
          this.spawnPickup('gold', offsetAngle, creature.distance + (g % 2) * 14, 10 * siegeTier);
        }
        this.spawnPickup('mana_gem', creature.angle, creature.distance - 10, 1);
        this.spawnFloatingText(creature.angle, creature.distance, 'BOSS SLAIN!', '#ffd85c', 1.45, 1.35);
        this.activeBossMeta = null;
        this.screenShake = Math.max(this.screenShake, 0.85);
        this.emit({
          type: 'boss_slain',
          kind: creature.kind as BossCreatureKind,
          name: bossName,
          goldBonus,
          waveNumber: this.siegeWaveNumber,
        });
      } else {
        // Small immediate kill bounty + Arena Pickup drop chance
        const killGold = Math.max(1, Math.round((1 + creature.eliteTier) * this.getEffectiveGoldMultiplier()));
        this.goldEarned += killGold;
        const dropRoll = this.rng.next();
        if (dropRoll < 0.35) {
          this.spawnPickup('gold', creature.angle, creature.distance, this.rng.nextInt(4, 10));
        } else if (dropRoll < 0.43) {
          this.spawnPickup('mana_gem', creature.angle, creature.distance, 1);
        } else if (dropRoll < 0.46 && this.player.hp < this.player.maxHp) {
          this.spawnPickup('heart_drop', creature.angle, creature.distance, 1);
        }
      }
    }

    this.killStreakForCharge++;
    if (this.killStreakForCharge >= this.killsPerCharge) {
      this.killStreakForCharge = 0;
      if (this.fireballCharges < this.maxFireballCharges) {
        this.fireballCharges++;
      }
    }

    // Vampiric Soul (Sanguine Chalice): restore +1 Heart every 28 / 22 / 16 kills
    if (this.vampiricRank > 0) {
      const vampThreshold = this.vampiricRank === 1 ? 28 : this.vampiricRank === 2 ? 22 : 16;
      this.vampiricKillCounter++;
      if (this.vampiricKillCounter >= vampThreshold) {
        this.vampiricKillCounter = 0;
        if (this.player.hp < this.player.maxHp) {
          this.player.hp++;
          this.spawnFloatingText(
            this.player.angle,
            this.config.playerOrbitRadius + 16,
            '+1 ♥',
            '#ff5268',
            1.15,
            0.95,
          );
        }
      }
    }
  }

  /**
   * Ability Slot 1 (Space / Up / W / 1) — Class-Specific Primary Attack:
   * - Master Wizard: Fireball (classic explosive arcane orb)
   * - Elder Witch: Venom Volley (twin emerald piercing hexbolts)
   * - Sun Paladin: Sunblade Cleave (wide golden greatsword melee arc + radiant wave)
   * - Shadow Rogue: Twin Fang (X-cross melee dagger slash +25% Crit + twin throwing shurikens)
   * - Pyro Berserker: Greataxe Cleave (heavy 3-dmg molten axe arc + cinder shockwave)
   * - Frost Necromancer: Soul Scythe (chilling scythe cleave + piercing Bone Lance)
   */
  private triggerCastAnim(slot: 0 | 1 | 2 | 3, duration = 0.32): void {
    this.player.castAnimSec = duration;
    this.player.castSlot = slot;
    if (slot === 0) {
      this.player.castSwingFlip = !this.player.castSwingFlip;
    }
  }

  public castFireball(): boolean {
    if (this.phase !== 'playing' || !this.player.alive) {
      return false;
    }
    if (this.fireballCharges <= 0 || this.fireballCooldownSec > 0) {
      return false;
    }

    this.fireballCharges--;
    this.fireballCooldownSec = FIREBALL_COOLDOWN_SEC;
    this.triggerCastAnim(0, 0.32);
    const evolved = this.hasEvoMeteor;
    const skin = this.player.skin;
    const element = this.getElement();
    const orbitR = this.config.playerOrbitRadius;
    const reachScale = Math.min(1.65, 0.72 + this.fireballSplashScale * 0.28);

    if (skin === 'elder_witch') {
      // Venom Volley: twin emerald hexbolts in a tight V-spread (pierce 1 weak foe, poison elites)
      const spread = evolved ? [-0.15, 0, 0.15] : [-0.09, 0.09];
      for (let i = 0; i < spread.length; i++) {
        this.fireballs.push({
          id: this.nextEntityId++,
          angle: normalizeAngle(this.player.angle + spread[i]!),
          distance: orbitR + this.config.playerRadialHalfSize * 0.6,
          speed: FIREBALL_SPEED * 1.06,
          radius: evolved ? FIREBALL_RADIUS * 1.25 : FIREBALL_RADIUS * 0.95,
          angularHalfWidth: FIREBALL_ANGULAR_HALF_WIDTH * 0.95,
          element: 'green',
          style: 'venom_bolt',
          pierceLeft: evolved ? 2 : 1,
          hitCreatureIds: [],
          damageOverride: evolved ? 3 : 2,
          evolved,
          ageSec: 0,
        });
      }
    } else if (skin === 'sun_paladin') {
      // Sunblade Cleave: wide golden greatsword melee sweep + radiant crescent sword-wave
      const outerR = Math.round((evolved ? 225 : 185) * reachScale);
      const res = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: Math.max(this.config.coreRadius * 0.8, orbitR - 22),
        outerRadius: outerR,
        arcHalfWidth: evolved ? 0.95 : 0.74,
        baseDamage: evolved ? 4 : 2,
        knockback: 28,
        style: 'sunblade',
        element: 'gold',
        evolved,
        durationSec: 0.28,
        shatterProjectiles: true,
        breakWalls: true,
      });
      this.fireballs.push({
        id: this.nextEntityId++,
        angle: this.player.angle,
        distance: orbitR + 22,
        speed: FIREBALL_SPEED * 0.94,
        radius: evolved ? 16 : 13,
        angularHalfWidth: evolved ? 0.18 : 0.14,
        element: 'gold',
        style: 'axe_wave',
        pierceLeft: evolved ? 2 : 1,
        hitCreatureIds: [],
        damageOverride: evolved ? 3 : 2,
        maxDistance: evolved ? this.config.spawnRadius * 0.98 : this.config.spawnRadius * 0.86,
        evolved,
        ageSec: 0,
      });
      this.screenShake = Math.max(this.screenShake, res.hitCount > 0 ? 0.34 : 0.18);
    } else if (skin === 'shadow_rogue') {
      // Twin Fang: rapid X-cross melee dagger slash (+25% Crit!) + twin spinning throwing daggers
      const outerR = Math.round((evolved ? 195 : 162) * reachScale);
      this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: Math.max(this.config.coreRadius * 0.8, orbitR - 22),
        outerRadius: outerR,
        arcHalfWidth: evolved ? 0.72 : 0.56,
        baseDamage: evolved ? 3 : 2,
        bonusCritChance: 0.25,
        knockback: 14,
        style: 'twin_fang',
        element: 'violet',
        evolved,
        durationSec: 0.22,
        shatterProjectiles: true,
        breakWalls: true,
      });
      const daggerAngles = evolved ? [-0.14, 0, 0.14] : [-0.08, 0.08];
      for (let i = 0; i < daggerAngles.length; i++) {
        this.fireballs.push({
          id: this.nextEntityId++,
          angle: normalizeAngle(this.player.angle + daggerAngles[i]!),
          distance: orbitR + 14,
          speed: FIREBALL_SPEED * 1.24,
          radius: 9,
          angularHalfWidth: 0.075,
          element: 'violet',
          style: 'dagger',
          pierceLeft: evolved ? 2 : 1,
          hitCreatureIds: [],
          damageOverride: evolved ? 2 : 1,
          bonusCritChance: 0.25,
          noSplash: true,
          evolved,
          ageSec: 0,
        });
      }
      this.screenShake = Math.max(this.screenShake, 0.2);
    } else if (skin === 'pyro_berserker') {
      // Greataxe Cleave: brutal molten double-axe sweep (3 base dmg!) + flaming cinder wave
      const outerR = Math.round((evolved ? 235 : 196) * reachScale);
      const res = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: Math.max(this.config.coreRadius * 0.75, orbitR - 24),
        outerRadius: outerR,
        arcHalfWidth: evolved ? 1.05 : 0.85,
        baseDamage: evolved ? 5 : 3,
        knockback: 36,
        style: 'greataxe',
        element: 'red',
        evolved,
        durationSec: 0.3,
        shatterProjectiles: true,
        breakWalls: true,
      });
      this.fireballs.push({
        id: this.nextEntityId++,
        angle: this.player.angle,
        distance: orbitR + 24,
        speed: FIREBALL_SPEED * 0.9,
        radius: evolved ? 17 : 14,
        angularHalfWidth: evolved ? 0.2 : 0.15,
        element: 'red',
        style: 'axe_wave',
        pierceLeft: evolved ? 2 : 0,
        hitCreatureIds: [],
        damageOverride: evolved ? 4 : 2,
        maxDistance: evolved ? this.config.spawnRadius * 0.96 : this.config.spawnRadius * 0.82,
        evolved,
        ageSec: 0,
      });
      this.screenShake = Math.max(this.screenShake, res.hitCount > 0 ? 0.42 : 0.24);
    } else if (skin === 'frost_necromancer') {
      // Soul Scythe: chilling spectral scythe cleave + piercing Bone Lance (pierces 3 monsters!)
      const outerR = Math.round((evolved ? 210 : 178) * reachScale);
      this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: Math.max(this.config.coreRadius * 0.8, orbitR - 20),
        outerRadius: outerR,
        arcHalfWidth: evolved ? 0.86 : 0.68,
        baseDamage: evolved ? 3 : 2,
        knockback: 20,
        style: 'scythe',
        element: 'cyan',
        evolved,
        durationSec: 0.27,
        shatterProjectiles: true,
        breakWalls: true,
      });
      this.frostSlowSec = Math.max(this.frostSlowSec, 0.55);
      this.fireballs.push({
        id: this.nextEntityId++,
        angle: this.player.angle,
        distance: orbitR + 18,
        speed: FIREBALL_SPEED * 1.15,
        radius: evolved ? 13 : 10,
        angularHalfWidth: 0.085,
        element: 'cyan',
        style: 'bone_lance',
        pierceLeft: evolved ? 4 : 3,
        hitCreatureIds: [],
        damageOverride: evolved ? 3 : 2,
        noSplash: true,
        evolved,
        ageSec: 0,
      });
      this.screenShake = Math.max(this.screenShake, 0.22);
    } else {
      // Master Wizard (classic arcane kit — unchanged!)
      this.fireballs.push({
        id: this.nextEntityId++,
        angle: this.player.angle,
        distance: orbitR + this.config.playerRadialHalfSize * 0.6,
        speed: FIREBALL_SPEED,
        radius: evolved ? FIREBALL_RADIUS * 1.45 : FIREBALL_RADIUS,
        angularHalfWidth: evolved ? FIREBALL_ANGULAR_HALF_WIDTH * 1.35 : FIREBALL_ANGULAR_HALF_WIDTH,
        element,
        style: 'fireball',
        evolved,
        ageSec: 0,
      });
    }

    this.emit({ type: 'fireball_cast', remainingCharges: this.fireballCharges, skin });
    return true;
  }

  /**
   * Ability Slot 2 (Q / 2) — Class-Specific Tactical / AoE / Summon Skill:
   * - Master Wizard: Frost Nova (360° glacial ring shatter + chill)
   * - Elder Witch: Blight Pool (bubbling cauldron zone that melts foes & dissolves arrows)
   * - Sun Paladin: Consecration (360° sacred ground ring burning & slowing foes for 4s)
   * - Shadow Rogue: Fan of Knives (360° burst of 10+ piercing spinning steel daggers)
   * - Pyro Berserker: Whirlwind (2.2s spinning greataxe cyclone shredding close foes)
   * - Frost Necromancer: Raise Dead (summons 3+ allied Spectral Skeletons that hunt enemies)
   */
  public castFrostNova(): boolean {
    if (this.phase !== 'playing' || !this.player.alive || this.frostNovaCd > 0) {
      return false;
    }

    this.frostNovaCd = this.frostNovaMaxCd;
    this.triggerCastAnim(1, 0.36);
    const evolved = this.hasEvoAbsoluteZero;
    const skin = this.player.skin;
    const element = this.getElement();
    const orbitR = this.config.playerOrbitRadius;
    let shatteredCount = 0;

    if (skin === 'elder_witch') {
      // Blight Pool: lingering bubbling toxic cauldron pool ahead + instant close splash + slow
      const poolDist = orbitR + 82;
      const poolRadius = 86 + this.frostRadiusBonus * 0.45 + (evolved ? 34 : 0);
      const poolDur = 4.6 + this.frostDurationBonus * 0.55 + (evolved ? 1.5 : 0);
      this.frostSlowSec = Math.max(this.frostSlowSec, 2.2 + this.frostDurationBonus * 0.5);
      this.spawnHazardZone({
        angle: this.player.angle,
        distance: poolDist,
        radius: poolRadius,
        kind: 'blight_pool',
        element: 'green',
        maxAgeSec: poolDur,
        tickIntervalSec: 0.52,
        damagePerTick: evolved ? 2 : 1,
        slows: true,
        dissolvesProjectiles: true,
        appliesPoison: true,
      });
      // Immediate cauldron splash burst around the Witch & pool
      const res = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: orbitR - 20,
        outerRadius: poolDist + poolRadius * 0.65,
        arcHalfWidth: Math.PI,
        baseDamage: evolved ? 3 : 2,
        knockback: 14,
        style: 'leap_slam',
        element: 'green',
        evolved,
        durationSec: 0.25,
        shatterProjectiles: true,
      });
      shatteredCount += res.slainCount;
      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: orbitR,
        maxRadius: Math.min(this.config.spawnRadius * 0.85, poolDist + poolRadius),
        ageSec: 0,
        durationSec: 0.42,
        element: 'green',
        evolved,
      });
      this.spawnFloatingText(this.player.angle, orbitR + 22, 'BLIGHT POOL!', '#5ce66d', 1.15);
      this.screenShake = Math.max(this.screenShake, 0.28);
      this.emit({ type: 'frost_nova_cast', shatteredCount, skin });
      return true;
    }

    if (skin === 'sun_paladin') {
      // Consecration: full 360° Golden Sacred Ground Ring burning & slowing enemies for 4s
      const ringOuterR = Math.min(
        this.config.spawnRadius * 0.82,
        186 + this.frostRadiusBonus * 0.75 + (evolved ? 48 : 0),
      );
      const dur = 4.2 + this.frostDurationBonus * 0.55 + (evolved ? 1.5 : 0);
      this.frostSlowSec = Math.max(this.frostSlowSec, 2.4 + this.frostDurationBonus * 0.5);
      this.spawnHazardZone({
        angle: 0,
        distance: 0,
        radius: ringOuterR,
        fullRing: true,
        kind: 'consecration',
        element: 'gold',
        maxAgeSec: dur,
        tickIntervalSec: 0.58,
        damagePerTick: evolved ? 2 : 1,
        slows: true,
        dissolvesProjectiles: evolved,
      });
      const res = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: Math.max(this.config.coreRadius * 0.7, orbitR - 22),
        outerRadius: ringOuterR,
        arcHalfWidth: Math.PI,
        baseDamage: evolved ? 3 : 2,
        knockback: 22,
        style: 'sunblade',
        element: 'gold',
        evolved,
        durationSec: 0.3,
        shatterProjectiles: true,
      });
      shatteredCount += res.slainCount;
      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: orbitR,
        maxRadius: ringOuterR,
        ageSec: 0,
        durationSec: 0.48,
        element: 'gold',
        evolved,
      });
      this.spawnFloatingText(this.player.angle, orbitR + 22, 'CONSECRATION!', '#ffd85c', 1.15);
      this.screenShake = Math.max(this.screenShake, 0.34);
      this.emit({ type: 'frost_nova_cast', shatteredCount, skin });
      return true;
    }

    if (skin === 'shadow_rogue') {
      // Fan of Knives: 360° burst of 10 (or 14 evolved) piercing spinning steel daggers!
      const knifeCount = evolved ? 14 : 10;
      for (let i = 0; i < knifeCount; i++) {
        const a = normalizeAngle(this.player.angle + (i / knifeCount) * TWO_PI);
        this.fireballs.push({
          id: this.nextEntityId++,
          angle: a,
          distance: orbitR + 12,
          speed: FIREBALL_SPEED * 1.22,
          radius: 10,
          angularHalfWidth: 0.085,
          element: 'violet',
          style: 'dagger',
          pierceLeft: evolved ? 2 : 1,
          hitCreatureIds: [],
          damageOverride: evolved ? 3 : 2,
          bonusCritChance: 0.2,
          noSplash: true,
          evolved,
          ageSec: 0,
        });
      }
      // Also shred immediate close monsters & arrows caught in the knife spin
      const closeRes = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: orbitR - 22,
        outerRadius: orbitR + 75 + this.frostRadiusBonus * 0.35,
        arcHalfWidth: Math.PI,
        baseDamage: evolved ? 3 : 2,
        bonusCritChance: 0.2,
        knockback: 16,
        style: 'twin_fang',
        element: 'violet',
        evolved,
        durationSec: 0.22,
        shatterProjectiles: true,
      });
      shatteredCount += closeRes.slainCount;
      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: orbitR,
        maxRadius: orbitR + 110,
        ageSec: 0,
        durationSec: 0.3,
        element: 'violet',
        evolved,
      });
      this.spawnFloatingText(this.player.angle, orbitR + 22, 'FAN OF KNIVES!', '#d59eff', 1.15);
      this.screenShake = Math.max(this.screenShake, 0.26);
      this.emit({ type: 'frost_nova_cast', shatteredCount, skin });
      return true;
    }

    if (skin === 'pyro_berserker') {
      // Whirlwind: 2.2s (+duration bonus) blazing greataxe cyclone shredding all close foes!
      const wwDur = 2.2 + this.frostDurationBonus * 0.45 + (evolved ? 0.9 : 0);
      this.whirlwindSec = Math.max(this.whirlwindSec, wwDur);
      this.whirlwindTickSec = 0.22;
      const wwRadius = Math.min(this.config.spawnRadius * 0.72, 168 + this.frostRadiusBonus * 0.45 + (evolved ? 38 : 0));
      const res = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: Math.max(this.config.coreRadius * 0.7, orbitR - 24),
        outerRadius: wwRadius,
        arcHalfWidth: Math.PI,
        baseDamage: evolved ? 3 : 2,
        knockback: 22,
        style: 'greataxe',
        element: 'red',
        evolved,
        durationSec: 0.26,
        shatterProjectiles: true,
      });
      shatteredCount += res.slainCount;
      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: orbitR,
        maxRadius: wwRadius + 18,
        ageSec: 0,
        durationSec: 0.38,
        element: 'red',
        evolved,
      });
      this.spawnFloatingText(this.player.angle, orbitR + 24, 'WHIRLWIND!', '#ff6b4a', 1.2);
      this.screenShake = Math.max(this.screenShake, 0.34);
      this.emit({ type: 'frost_nova_cast', shatteredCount, skin });
      return true;
    }

    if (skin === 'frost_necromancer') {
      // Raise Dead: summons 3 (4 evolved) allied Spectral Skeletons that march outward & hunt foes!
      const count = evolved ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const offset = ((i - (count - 1) * 0.5) * 0.75);
        this.spawnAlliedSkeleton(this.player.angle + offset, orbitR + 28 + (i % 2) * 14, evolved);
      }
      const slowDuration = FROST_SLOW_BASE_SEC + this.frostDurationBonus;
      this.frostSlowSec = Math.max(this.frostSlowSec, slowDuration);
      const pulseRes = this.executeMeleeArc({
        angle: this.player.angle,
        innerRadius: orbitR - 20,
        outerRadius: 155 + this.frostRadiusBonus * 0.45 + (evolved ? 40 : 0),
        arcHalfWidth: Math.PI,
        baseDamage: evolved ? 3 : 2,
        knockback: 20,
        style: 'scythe',
        element: 'cyan',
        evolved,
        durationSec: 0.28,
        shatterProjectiles: true,
      });
      shatteredCount += pulseRes.slainCount;
      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: orbitR,
        maxRadius: 195 + this.frostRadiusBonus * 0.5,
        ageSec: 0,
        durationSec: 0.46,
        element: 'cyan',
        evolved,
      });
      this.spawnFloatingText(this.player.angle, orbitR + 24, `RAISE DEAD ×${count}!`, '#63f0ff', 1.15);
      this.screenShake = Math.max(this.screenShake, 0.3);
      this.emit({ type: 'frost_nova_cast', shatteredCount, skin });
      return true;
    }

    // Master Wizard: Classic Frost Nova (unchanged!)
    const slowDuration = FROST_SLOW_BASE_SEC + this.frostDurationBonus;
    this.frostSlowSec = Math.max(this.frostSlowSec, slowDuration);

    const shatterRadius = 172 + this.frostRadiusBonus + (evolved ? 48 : 0);
    const baseDmg = evolved ? 4 : 2;

    let writeC = 0;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i]!;
      if (c.distance <= shatterRadius) {
        const { damage, isCrit } = this.rollSpellDamage(baseDmg);
        c.hp -= damage;
        c.hitFlashSec = 0.16;
        if (isCrit) {
          this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.25);
        }
        this.explosions.push({
          id: this.nextEntityId++,
          sector: 0,
          sectorCount: 8,
          innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
          outerDistance: c.distance + c.radialHalfSize,
          centerAngle: c.angle,
          element,
          ageSec: 0,
          durationSec: WALL_EXPLOSION_DURATION_SEC,
        });
        if (c.hp <= 0) {
          shatteredCount++;
          this.wallsCleared++;
          this.recordKill(c);
        } else {
          // Knock back surviving Armored Champion (gentle for Bosses) & interrupt any ranged wind-up
          c.distance += c.isBoss ? 10 : 24;
          c.telegraphSec = 0;
          this.creatures[writeC++] = c;
        }
      } else {
        this.creatures[writeC++] = c;
      }
    }
    this.creatures.length = writeC;

    // Frost Nova shatters incoming enemy projectiles inside the blast ring (arena-wide when Absolute Zero evolved!)
    if (this.enemyProjectiles.length > 0) {
      if (evolved) {
        shatteredCount += this.enemyProjectiles.length;
        this.enemyProjectiles.length = 0;
      } else {
        let writeP = 0;
        for (let i = 0; i < this.enemyProjectiles.length; i++) {
          const p = this.enemyProjectiles[i]!;
          if (p.distance <= shatterRadius + 18) {
            shatteredCount++;
          } else {
            this.enemyProjectiles[writeP++] = p;
          }
        }
        this.enemyProjectiles.length = writeP;
      }
    }

    this.frostWaves.push({
      id: this.nextEntityId++,
      radius: orbitR,
      maxRadius: evolved
        ? this.config.spawnRadius * 0.96
        : Math.min(this.config.spawnRadius * 0.92, shatterRadius + 95),
      ageSec: 0,
      durationSec: FROST_NOVA_DURATION_SEC,
      element,
      evolved,
    });

    this.screenShake = Math.max(this.screenShake, evolved ? 0.42 : 0.28);
    this.emit({ type: 'frost_nova_cast', shatteredCount, skin });
    return true;
  }

  /**
   * Ability Slot 3 (E / Shift / 3) — Class-Specific Mobility / Defense Skill:
   * - Master Wizard: Arcane Dash (phase-blink + afterimages)
   * - Elder Witch: Broom Flight (longer curved flight dropping toxic spore pools)
   * - Sun Paladin: Shield Bash (tower-shield charge; bashing 2+ foes restores Arcane Aegis!)
   * - Shadow Rogue: Shadowstep (smoke bomb at departure + blink + guaranteed-CRIT backstab)
   * - Pyro Berserker: Heroic Leap (orbital vault + seismic lava crater slam at landing)
   * - Frost Necromancer: Wraith Walk (ghostly phase-glide + extends/summons Skeleton minions)
   */
  public castArcaneDash(dirOverride?: -1 | 1): boolean {
    if (this.phase !== 'playing' || !this.player.alive || this.dashCd > 0) {
      return false;
    }

    this.dashCd = this.dashMaxCd;
    this.triggerCastAnim(2, 0.3);
    const skin = this.player.skin;
    const dir: -1 | 1 = dirOverride ?? (this.player.moveDir !== 0 ? this.player.moveDir : this.player.facing);
    const startAngle = this.player.angle;
    const angleStep =
      skin === 'elder_witch'
        ? 1.55
        : skin === 'shadow_rogue'
          ? 1.48
          : skin === 'pyro_berserker' || skin === 'frost_necromancer'
            ? 1.38
            : DASH_ANGLE_STEP;
    const endAngle = normalizeAngle(startAngle + dir * angleStep);
    const element = this.getElement();
    const orbitR = this.config.playerOrbitRadius;
    const applyWitchPoison = skin === 'elder_witch';
    const dashBaseDmg = skin === 'shadow_rogue' || skin === 'sun_paladin' ? 3 : 2;
    const ghostAngles: number[] = [];

    for (let g = 0; g < 4; g++) {
      const frac = g / 4;
      const gAngle = normalizeAngle(startAngle + dir * angleStep * frac);
      ghostAngles.push(gAngle);
      this.dashGhosts.push({
        id: this.nextEntityId++,
        angle: gAngle,
        ageSec: 0,
        durationSec: DASH_GHOST_DURATION_SEC * (0.7 + frac * 0.35),
        element,
      });
      if (this.hasEvoPhantomBlink) {
        this.explosions.push({
          id: this.nextEntityId++,
          sector: 0,
          sectorCount: 8,
          innerDistance: Math.max(this.config.coreRadius * 0.7, orbitR - 18),
          outerDistance: orbitR + 46,
          centerAngle: gAngle,
          element,
          ageSec: 0,
          durationSec: WALL_EXPLOSION_DURATION_SEC * 0.9,
        });
      }
    }

    // Slay/bash creatures along the dash path
    const blinkBandInner = orbitR - 30;
    const blinkBandOuter = orbitR + (skin === 'sun_paladin' ? 62 : 46);
    const phantomBandOuter = orbitR + 96;
    let hitAlongPath = 0;
    let slainCount = 0;
    let writeC = 0;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i]!;
      let hitByDash = false;
      let hitByPhantomBurst = false;
      if (c.distance >= blinkBandInner && c.distance <= blinkBandOuter) {
        const distFromStart =
          dir === 1 ? normalizeAngle(c.angle - startAngle) : normalizeAngle(startAngle - c.angle);
        if (distFromStart <= angleStep + c.angularHalfWidth + 0.16) {
          hitByDash = true;
        }
      }
      if (!hitByDash && this.hasEvoPhantomBlink && c.distance >= blinkBandInner && c.distance <= phantomBandOuter) {
        for (let g = 0; g < ghostAngles.length; g++) {
          if (angularDistance(c.angle, ghostAngles[g]!) <= c.angularHalfWidth + 0.34) {
            hitByPhantomBurst = true;
            break;
          }
        }
      }
      if (hitByDash || hitByPhantomBurst) {
        hitAlongPath++;
        const { damage, isCrit } = this.rollSpellDamage(hitByDash ? dashBaseDmg : 2);
        c.hp -= damage;
        c.hitFlashSec = 0.16;
        if (isCrit) {
          this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.25);
        }
        this.explosions.push({
          id: this.nextEntityId++,
          sector: 0,
          sectorCount: 8,
          innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
          outerDistance: c.distance + c.radialHalfSize,
          centerAngle: c.angle,
          element,
          ageSec: 0,
          durationSec: WALL_EXPLOSION_DURATION_SEC,
        });
        if (c.hp <= 0) {
          slainCount++;
          this.wallsCleared++;
          this.recordKill(c);
        } else {
          if (!c.isBoss) {
            c.distance += skin === 'sun_paladin' ? 48 : 18;
          }
          c.telegraphSec = 0;
          if (applyWitchPoison) {
            c.poisonSec = POISON_DURATION_SEC;
          }
          this.creatures[writeC++] = c;
        }
      } else {
        this.creatures[writeC++] = c;
      }
    }
    this.creatures.length = writeC;

    // Disperse enemy projectiles along the phase-blink path
    if (this.enemyProjectiles.length > 0) {
      let writeP = 0;
      for (let i = 0; i < this.enemyProjectiles.length; i++) {
        const p = this.enemyProjectiles[i]!;
        let cut = false;
        if (p.distance >= blinkBandInner && p.distance <= blinkBandOuter) {
          const distFromStart =
            dir === 1 ? normalizeAngle(p.angle - startAngle) : normalizeAngle(startAngle - p.angle);
          if (distFromStart <= angleStep + p.angularHalfWidth + 0.16) {
            cut = true;
          }
        }
        if (!cut) {
          this.enemyProjectiles[writeP++] = p;
        }
      }
      this.enemyProjectiles.length = writeP;
    }

    this.player.angle = endAngle;
    this.player.facing = dir;
    const invuln =
      skin === 'shadow_rogue' || skin === 'frost_necromancer'
        ? 0.58
        : skin === 'sun_paladin' || skin === 'pyro_berserker'
          ? 0.5
          : DASH_INVULN_SEC;
    this.player.invulnSec = Math.max(this.player.invulnSec, invuln);
    this.pushTrailInPlace(endAngle);

    // Class-signature Mobility Secondary Effects!
    if (skin === 'elder_witch') {
      // Broom Flight: drops 2 lingering toxic spore clouds along the swept trajectory
      const midA = normalizeAngle(startAngle + dir * angleStep * 0.45);
      this.spawnHazardZone({
        angle: startAngle,
        distance: orbitR + 18,
        radius: 56,
        kind: 'blight_pool',
        element: 'green',
        maxAgeSec: 2.6,
        tickIntervalSec: 0.55,
        damagePerTick: 1,
        slows: true,
        dissolvesProjectiles: false,
        appliesPoison: true,
      });
      this.spawnHazardZone({
        angle: midA,
        distance: orbitR + 24,
        radius: 56,
        kind: 'blight_pool',
        element: 'green',
        maxAgeSec: 2.6,
        tickIntervalSec: 0.55,
        damagePerTick: 1,
        slows: true,
        dissolvesProjectiles: false,
        appliesPoison: true,
      });
    } else if (skin === 'sun_paladin') {
      // Shield Bash: massive golden shield shockwave at end + restores Arcane Aegis if 2+ foes bashed!
      const bashRes = this.executeMeleeArc({
        angle: endAngle,
        innerRadius: orbitR - 22,
        outerRadius: orbitR + 95,
        arcHalfWidth: 0.85,
        baseDamage: 2,
        knockback: 48,
        style: 'shield_bash',
        element: 'gold',
        durationSec: 0.28,
        shatterProjectiles: true,
      });
      slainCount += bashRes.slainCount;
      if (hitAlongPath + bashRes.hitCount >= 2 && !this.hasAegisShield) {
        this.hasAegisShield = true;
        this.spawnFloatingText(endAngle, orbitR + 24, 'AEGIS FORGED!', '#ffd85c', 1.2);
      }
      this.screenShake = Math.max(this.screenShake, 0.34);
    } else if (skin === 'shadow_rogue') {
      // Shadowstep: drops a slowing Smoke Cloud at departure + guaranteed-CRIT Backstab upon landing!
      this.spawnHazardZone({
        angle: startAngle,
        distance: orbitR + 16,
        radius: 68,
        kind: 'smoke_cloud',
        element: 'violet',
        maxAgeSec: 3.2,
        tickIntervalSec: 0.65,
        damagePerTick: 1,
        slows: true,
        dissolvesProjectiles: true,
      });
      const backstab = this.executeMeleeArc({
        angle: endAngle,
        innerRadius: orbitR - 22,
        outerRadius: orbitR + 115,
        arcHalfWidth: 0.78,
        baseDamage: 2,
        bonusCritChance: 1.0, // Guaranteed Backstab CRIT!
        knockback: 18,
        style: 'twin_fang',
        element: 'violet',
        durationSec: 0.25,
        shatterProjectiles: true,
      });
      slainCount += backstab.slainCount;
      this.spawnFloatingText(endAngle, orbitR + 22, 'BACKSTAB!', '#e2b8ff', 1.1);
    } else if (skin === 'pyro_berserker') {
      // Heroic Leap: crashes down in a blazing molten crater slam smashing everything near landing!
      const slam = this.executeMeleeArc({
        angle: endAngle,
        innerRadius: Math.max(this.config.coreRadius * 0.7, orbitR - 28),
        outerRadius: orbitR + 135,
        arcHalfWidth: 1.05,
        baseDamage: 3,
        knockback: 38,
        style: 'leap_slam',
        element: 'red',
        durationSec: 0.34,
        shatterProjectiles: true,
        breakWalls: true,
      });
      slainCount += slam.slainCount;
      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: orbitR,
        maxRadius: orbitR + 125,
        ageSec: 0,
        durationSec: 0.36,
        element: 'red',
      });
      this.spawnFloatingText(endAngle, orbitR + 24, 'CRATER SLAM!', '#ff6b4a', 1.2);
      this.screenShake = Math.max(this.screenShake, 0.45);
    } else if (skin === 'frost_necromancer') {
      // Wraith Walk: extends active Skeleton Minions by +2s (or raises 1 fresh Skeleton if none!)
      if (this.alliedMinions.length > 0) {
        for (let i = 0; i < this.alliedMinions.length; i++) {
          const m = this.alliedMinions[i]!;
          m.ageSec = Math.max(0, m.ageSec - 2.0);
          m.hp = Math.min(m.maxHp, m.hp + 1);
        }
        this.spawnFloatingText(endAngle, orbitR + 22, 'SOULS RENEWED!', '#7df2ff', 1.05);
      } else {
        this.spawnAlliedSkeleton(endAngle, orbitR + 30, this.hasEvoAbsoluteZero);
        this.spawnFloatingText(endAngle, orbitR + 22, '+1 SKELETON!', '#7df2ff', 1.05);
      }
    }

    this.emit({ type: 'dash_cast', slainCount, skin });
    return true;
  }

  /**
   * Ability Slot 4 (R / 4) — Class-Specific Ultimate / Burst Skill:
   * - Master Wizard: Chain Lightning (auto-chaining jagged electric bolts across 4+ monsters)
   * - Elder Witch: Soul Hex (emerald pentagram beams + heavy venom + siphons +1 charge!)
   * - Sun Paladin: Judgment (vertical golden heaven sky-pillars prioritizing Bosses & Elites!)
   * - Shadow Rogue: Death Mark (instant shadow-blitz assassination chain with +35% Crit!)
   * - Pyro Berserker: Seismic Sunder (molten magma geyser pillars + burning lava fissure zone!)
   * - Frost Necromancer: Soul Harvest (icy soul-tether chains + raises a Skeleton at slain corpse!)
   */
  public castChainLightning(): boolean {
    if (this.phase !== 'playing' || !this.player.alive || this.lightningCd > 0) {
      return false;
    }

    const skin = this.player.skin;
    const element = this.getElement();
    const evolved = this.hasEvoTempest;
    const applyWitchPoison = skin === 'elder_witch';
    const orbitR = this.config.playerOrbitRadius;
    const playerX = Math.cos(this.player.angle) * orbitR;
    const playerY = Math.sin(this.player.angle) * orbitR;

    if (this.creatures.length > 0) {
      // Target selection varies by class! Sun Paladin Judgment prioritizes Bosses & high-HP Elites!
      const hitIndices = new Set<number>();
      const orderedTargets: number[] = [];

      if (skin === 'sun_paladin') {
        // Judgment: prioritize Bosses & highest-HP threats inside horizon
        const scored: { idx: number; score: number }[] = [];
        for (let i = 0; i < this.creatures.length; i++) {
          const c = this.creatures[i]!;
          if (c.distance > this.config.spawnRadius * 0.98) continue;
          const score = (c.isBoss ? 1000 : 0) + c.hp * 80 - c.distance * 0.25;
          scored.push({ idx: i, score });
        }
        if (scored.length === 0) return false;
        scored.sort((a, b) => b.score - a.score);
        const maxHits = Math.min(this.lightningMaxTargets, scored.length);
        for (let k = 0; k < maxHits; k++) {
          const idx = scored[k]!.idx;
          hitIndices.add(idx);
          orderedTargets.push(idx);
        }
      } else {
        // Find closest threatening creature inside the arena horizon, then greedily chain
        let firstIdx = -1;
        let bestDist = Number.POSITIVE_INFINITY;
        for (let i = 0; i < this.creatures.length; i++) {
          const c = this.creatures[i]!;
          if (c.distance > this.config.spawnRadius * 0.98) continue;
          if (c.distance < bestDist) {
            bestDist = c.distance;
            firstIdx = i;
          }
        }
        if (firstIdx < 0) return false;

        hitIndices.add(firstIdx);
        orderedTargets.push(firstIdx);

        let cur = this.creatures[firstIdx]!;
        let curX = Math.cos(cur.angle) * cur.distance;
        let curY = Math.sin(cur.angle) * cur.distance;
        const maxHits = skin === 'elder_witch' ? this.lightningMaxTargets + 1 : this.lightningMaxTargets;
        const chainRange = evolved || skin === 'shadow_rogue' ? 225 : 175;
        const chainRangeSq = chainRange * chainRange;

        while (hitIndices.size < maxHits) {
          let nextIdx = -1;
          let minSq = chainRangeSq;
          for (let i = 0; i < this.creatures.length; i++) {
            if (hitIndices.has(i)) continue;
            const cand = this.creatures[i]!;
            if (cand.distance > this.config.spawnRadius * 0.98) continue;
            const cx = Math.cos(cand.angle) * cand.distance;
            const cy = Math.sin(cand.angle) * cand.distance;
            const dSq = (cx - curX) * (cx - curX) + (cy - curY) * (cy - curY);
            if (dSq < minSq) {
              minSq = dSq;
              nextIdx = i;
            }
          }
          if (nextIdx < 0) break;
          hitIndices.add(nextIdx);
          orderedTargets.push(nextIdx);
          cur = this.creatures[nextIdx]!;
          curX = Math.cos(cur.angle) * cur.distance;
          curY = Math.sin(cur.angle) * cur.distance;
        }
      }

      this.lightningCd = this.lightningMaxCd;
      const points: { x: number; y: number }[] = [{ x: playerX, y: playerY }];
      for (let k = 0; k < orderedTargets.length; k++) {
        const t = this.creatures[orderedTargets[k]!]!;
        points.push({ x: Math.cos(t.angle) * t.distance, y: Math.sin(t.angle) * t.distance });
      }

      const baseDmg =
        skin === 'sun_paladin' || skin === 'pyro_berserker'
          ? evolved
            ? 5
            : 3
          : evolved
            ? 3
            : 2;
      const bonusCrit = skin === 'shadow_rogue' ? 0.35 : 0;

      let lastSlainAngle = this.player.angle;
      let lastSlainDist = orbitR + 65;
      let slainInCast = 0;

      let writeC = 0;
      for (let i = 0; i < this.creatures.length; i++) {
        const c = this.creatures[i]!;
        if (hitIndices.has(i)) {
          const { damage, isCrit } = this.rollSpellDamage(baseDmg, bonusCrit);
          c.hp -= damage;
          c.hitFlashSec = 0.18;
          if (isCrit) {
            this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.25);
          }

          // Class-unique Ultimate Visuals per target!
          if (skin === 'sun_paladin') {
            this.spawnSkyBeam(c.angle, c.distance, 32, 'judgment', 'gold', 0.62);
          } else if (skin === 'elder_witch') {
            this.spawnSkyBeam(c.angle, c.distance, 28, 'soul_hex', 'green', 0.62);
          } else if (skin === 'shadow_rogue') {
            this.spawnSkyBeam(c.angle, c.distance, 28, 'death_mark', 'violet', 0.5);
          } else if (skin === 'pyro_berserker') {
            this.spawnSkyBeam(c.angle, c.distance, 34, 'fissure_pillar', 'red', 0.62);
          } else if (skin === 'frost_necromancer') {
            this.spawnSkyBeam(c.angle, c.distance, 28, 'soul_harvest', 'cyan', 0.6);
          }

          this.explosions.push({
            id: this.nextEntityId++,
            sector: 0,
            sectorCount: 8,
            innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
            outerDistance: c.distance + c.radialHalfSize,
            centerAngle: c.angle,
            element,
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC,
          });
          if (c.hp <= 0) {
            slainInCast++;
            lastSlainAngle = c.angle;
            lastSlainDist = c.distance;
            this.wallsCleared++;
            this.recordKill(c);
          } else {
            c.telegraphSec = 0;
            if (skin === 'pyro_berserker' && !c.isBoss) {
              c.distance += 32;
            }
            if (applyWitchPoison) {
              c.poisonSec = 5.0; // Heavy Soul Hex venom burn!
            }
            this.creatures[writeC++] = c;
          }
        } else {
          this.creatures[writeC++] = c;
        }
      }
      this.creatures.length = writeC;

      // Render chain-bolt arc for Master Wizard, Elder Witch (curse tethers), Shadow Rogue (shadow-blitz trail), and Frost Necromancer (soul tethers)
      if (skin !== 'sun_paladin' && skin !== 'pyro_berserker') {
        this.lightningBolts.push({
          id: this.nextEntityId++,
          points,
          ageSec: 0,
          durationSec: evolved ? LIGHTNING_DURATION_SEC * 1.25 : LIGHTNING_DURATION_SEC,
          element,
          evolved,
        });
      }

      // Class-unique Ultimate Payoffs!
      if (skin === 'elder_witch') {
        if (this.fireballCharges < this.maxFireballCharges) {
          this.fireballCharges++;
        }
        this.spawnFloatingText(this.player.angle, orbitR + 22, 'SOUL SIPHON +1!', '#7dff78', 1.12);
      } else if (skin === 'sun_paladin') {
        this.spawnFloatingText(this.player.angle, orbitR + 24, 'JUDGMENT!', '#ffe066', 1.25);
      } else if (skin === 'shadow_rogue') {
        this.spawnFloatingText(this.player.angle, orbitR + 24, 'DEATH MARK!', '#ff66b2', 1.2);
      } else if (skin === 'pyro_berserker') {
        // Seismic Sunder also leaves a burning molten lava fissure zone ahead of the Berserker!
        this.spawnHazardZone({
          angle: this.player.angle,
          distance: orbitR + 92,
          radius: 82 + (evolved ? 28 : 0),
          kind: 'fissure',
          element: 'red',
          maxAgeSec: 3.8,
          tickIntervalSec: 0.5,
          damagePerTick: evolved ? 2 : 1,
          slows: true,
          dissolvesProjectiles: false,
        });
        this.spawnFloatingText(this.player.angle, orbitR + 24, 'SEISMIC SUNDER!', '#ff8a36', 1.2);
      } else if (skin === 'frost_necromancer') {
        // Soul Harvest raises a bonus Spectral Skeleton from the slain corpse!
        if (slainInCast > 0) {
          this.spawnAlliedSkeleton(lastSlainAngle, lastSlainDist, evolved || this.hasEvoAbsoluteZero);
          this.spawnFloatingText(lastSlainAngle, lastSlainDist, 'SOUL RAISED!', '#63f0ff', 1.15);
        }
      }

      this.triggerCastAnim(3, 0.42);
      this.screenShake = Math.max(this.screenShake, evolved ? 0.46 : 0.36);
      this.emit({ type: 'lightning_cast', chainedCount: hitIndices.size, skin });
      return true;
    }

    // Wall Maze minigame fallback: shatter closest incoming wall
    let hitWallIdx = -1;
    let bestWallDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i]!;
      if (w.distance > this.config.spawnRadius * 0.96 || w.distance + w.thickness < orbitR) continue;
      if (w.distance < bestWallDist) {
        bestWallDist = w.distance;
        hitWallIdx = i;
      }
    }
    if (hitWallIdx < 0) return false;

    this.lightningCd = this.lightningMaxCd;
    this.triggerCastAnim(3, 0.42);
    const destroyed = this.walls.splice(hitWallIdx, 1)[0]!;
    this.wallsCleared++;
    const arcCenter = getSectorArc(destroyed.sector, destroyed.sectorCount).center;
    const wx = Math.cos(arcCenter) * (destroyed.distance + destroyed.thickness * 0.5);
    const wy = Math.sin(arcCenter) * (destroyed.distance + destroyed.thickness * 0.5);
    if (skin === 'sun_paladin' || skin === 'pyro_berserker') {
      this.spawnSkyBeam(
        arcCenter,
        destroyed.distance + destroyed.thickness * 0.5,
        30,
        skin === 'sun_paladin' ? 'judgment' : 'fissure_pillar',
        element,
        0.45,
      );
    } else {
      this.lightningBolts.push({
        id: this.nextEntityId++,
        points: [{ x: playerX, y: playerY }, { x: wx, y: wy }],
        ageSec: 0,
        durationSec: LIGHTNING_DURATION_SEC,
        element,
        evolved,
      });
    }
    this.explosions.push({
      id: this.nextEntityId++,
      sector: destroyed.sector,
      sectorCount: destroyed.sectorCount,
      innerDistance: destroyed.distance,
      outerDistance: destroyed.distance + destroyed.thickness,
      element,
      ageSec: 0,
      durationSec: WALL_EXPLOSION_DURATION_SEC,
    });
    this.screenShake = Math.max(this.screenShake, 0.32);
    this.emit({ type: 'lightning_cast', chainedCount: 1, skin });
    return true;
  }

  /**
   * Selects one of the 3 offered Roguelike Boons and resumes Monster Siege gameplay.
   */
  public pickBoon(optionIndex: number): boolean {
    if (this.phase !== 'boon' || optionIndex < 0 || optionIndex >= this.pendingBoons.length) {
      return false;
    }
    const chosen = this.pendingBoons[optionIndex]!;
    this.pendingBoons.length = 0;
    this.applyBoon(chosen);
    this.phase = 'playing';
    // Brief 0.6s grace shield after resuming from a boon card so the player reorients cleanly
    this.player.invulnSec = Math.max(this.player.invulnSec, 0.6);
    this.emit({ type: 'boon_picked', boon: chosen });
    return true;
  }

  /**
   * Consumes 1 Upgrade Draft Reroll while in 'boon' phase to draft 3 fresh eligible cards.
   */
  public rerollBoons(): boolean {
    if (this.phase !== 'boon' || this.rerollsLeft <= 0) {
      return false;
    }
    this.rerollsLeft--;
    const previousIds = new Set<BoonId>(this.pendingBoons.map((b) => b.id));
    const offered = this.draftBoonOptions(previousIds);
    this.pendingBoons.length = 0;
    for (const b of offered) this.pendingBoons.push(b);
    this.emit({ type: 'boon_offered', options: [...this.pendingBoons] });
    return true;
  }

  /**
   * Test helper: applies a specific BoonId directly to verify single-stat upgrade behavior.
   */
  public applyBoonForTest(id: BoonId): boolean {
    const boon = ROGUELIKE_BOONS.find((b) => b.id === id);
    if (!boon) return false;
    this.applyBoon(boon);
    return true;
  }

  private getBoonRank(id: BoonId): number {
    return this.boonRanks.get(id) ?? 0;
  }

  private isBoonEligible(boon: BoonDefinition): boolean {
    if (boon.maxRank > 0 && this.getBoonRank(boon.id) >= boon.maxRank) {
      return false;
    }
    if (boon.requires && !areBoonRequirementsMet(boon, this.boonRanks)) {
      return false;
    }
    if (boon.id === 'heart_mend') return this.player.hp < this.player.maxHp;
    if (boon.id === 'heart_vessel') return this.player.maxHp < MAX_HP_CAP;
    if (boon.id === 'aegis') return !this.hasAegisShield;
    if (boon.id === 'arcane_orbs') return this.orbitingOrbCount < 4;
    if (boon.id === 'fireball_ammo') return this.maxFireballCharges < MAX_FIREBALL_CAP;
    if (boon.id === 'evo_phoenix') return !this.hasPhoenixPact && !this.phoenixReviveUsed;
    return true;
  }

  private applyBoon(boon: BoonDefinition): void {
    this.activeBoons.push(boon.id);
    this.boonRanks.set(boon.id, (this.boonRanks.get(boon.id) ?? 0) + 1);

    switch (boon.id) {
      case 'fireball_ammo':
        this.maxFireballCharges = Math.min(MAX_FIREBALL_CAP, this.maxFireballCharges + 1);
        this.fireballCharges = Math.min(this.maxFireballCharges, this.fireballCharges + 1);
        break;
      case 'fireball_blast':
        this.fireballSplashScale = Math.min(3.2, +(this.fireballSplashScale + 0.3).toFixed(2));
        break;
      case 'fireball_homing':
        this.fireballHomingRank = Math.min(3, this.fireballHomingRank + 1);
        break;
      case 'orbit_speed':
        this.playerSpeedMultiplier = Math.min(2.1, +(this.playerSpeedMultiplier + 0.14).toFixed(2));
        break;
      case 'dash_haste':
        this.dashMaxCd = Math.max(0.9, this.dashMaxCd * 0.8);
        this.dashCd = Math.min(this.dashCd, this.dashMaxCd);
        break;
      case 'frost_haste':
        this.frostNovaMaxCd = Math.max(1.8, this.frostNovaMaxCd * 0.8);
        this.frostNovaCd = Math.min(this.frostNovaCd, this.frostNovaMaxCd);
        break;
      case 'frost_radius':
        this.frostRadiusBonus = Math.min(180, this.frostRadiusBonus + 32);
        break;
      case 'frost_chill':
        this.frostDurationBonus = Math.min(8, this.frostDurationBonus + 1.5);
        break;
      case 'lightning_chains':
        this.lightningMaxTargets = Math.min(18, this.lightningMaxTargets + 2);
        break;
      case 'lightning_haste':
        this.lightningMaxCd = Math.max(2.0, this.lightningMaxCd * 0.8);
        this.lightningCd = Math.min(this.lightningCd, this.lightningMaxCd);
        break;
      case 'crit_chance':
        this.critChance = Math.min(0.95, +(this.critChance + 0.12).toFixed(4));
        break;
      case 'crit_power':
        this.critDamageMul = Math.min(5.0, +(this.critDamageMul + 0.45).toFixed(2));
        break;
      case 'arcane_orbs':
        this.orbitingOrbCount = Math.min(4, this.orbitingOrbCount + 1);
        this.syncOrbitingOrbs();
        break;
      case 'spell_power':
        this.spellPowerBonus = Math.min(6, this.spellPowerBonus + 1);
        break;
      case 'vampiric_soul':
        this.vampiricRank = Math.min(3, this.vampiricRank + 1);
        break;
      case 'gold_greed':
        this.goldBonusMul = +(this.goldBonusMul + 0.35).toFixed(2);
        break;
      case 'heart_mend':
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        break;
      case 'heart_vessel':
        if (this.player.maxHp < MAX_HP_CAP) {
          this.player.maxHp++;
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        }
        break;
      case 'aegis':
        this.hasAegisShield = true;
        break;
      case 'extra_reroll':
        this.rerollsLeft += 2;
        break;
      case 'evo_meteor':
        this.hasEvoMeteor = true;
        this.fireballSplashScale = Math.min(3.6, +(this.fireballSplashScale + 0.55).toFixed(2));
        break;
      case 'evo_absolute_zero':
        this.hasEvoAbsoluteZero = true;
        break;
      case 'evo_tempest':
        this.hasEvoTempest = true;
        this.lightningMaxTargets = Math.min(22, this.lightningMaxTargets + 4);
        break;
      case 'evo_phantom_blink':
        this.hasEvoPhantomBlink = true;
        break;
      case 'evo_blade_ring':
        this.hasEvoBladeRing = true;
        this.syncOrbitingOrbs();
        break;
      case 'evo_phoenix':
        this.hasPhoenixPact = true;
        break;
    }

    if (boon.isEvolution) {
      if (!this.evolutionsUnlocked.includes(boon.id)) {
        this.evolutionsUnlocked.push(boon.id);
      }
      this.spawnFloatingText(
        this.player.angle,
        this.config.playerOrbitRadius + 24,
        `${boon.name.toUpperCase()}!`,
        boon.accent,
        1.35,
        1.25,
      );
      this.emit({ type: 'evolution_unlocked', boon });
    }
  }

  private draftBoonOptions(excludeIds?: ReadonlySet<BoonId>): BoonDefinition[] {
    const eligible = ROGUELIKE_BOONS.filter((b) => this.isBoonEligible(b));
    const freshEligible = excludeIds
      ? eligible.filter((b) => !excludeIds.has(b.id))
      : eligible;
    const primaryPool = freshEligible.length >= 3 ? freshEligible : eligible;

    const readyEvos = primaryPool.filter((b) => b.isEvolution === true);
    const regularPool = primaryPool.filter((b) => !b.isEvolution);

    const offered: BoonDefinition[] = [];
    // Prioritize surfacing up to 1 ready Legendary Spell Evolution in the 3 drafted cards!
    if (readyEvos.length > 0) {
      const evoIdx = this.rng.nextInt(0, readyEvos.length - 1);
      offered.push(readyEvos[evoIdx]!);
    }

    const regCopy = [...regularPool];
    while (offered.length < 3 && regCopy.length > 0) {
      const idx = this.rng.nextInt(0, regCopy.length - 1);
      offered.push(regCopy.splice(idx, 1)[0]!);
    }

    // Fallback to any remaining eligible cards (including extra evolutions or previously shown cards)
    if (offered.length < 3) {
      const remaining = eligible.filter((b) => !offered.some((o) => o.id === b.id));
      while (offered.length < 3 && remaining.length > 0) {
        const idx = this.rng.nextInt(0, remaining.length - 1);
        offered.push(remaining.splice(idx, 1)[0]!);
      }
    }

    // Final safety fallback if nearly every upgrade is maxed
    if (offered.length < 3) {
      const fallback = ROGUELIKE_BOONS.filter(
        (b) => !b.isEvolution && !offered.some((o) => o.id === b.id),
      );
      while (offered.length < 3 && fallback.length > 0) {
        const idx = this.rng.nextInt(0, fallback.length - 1);
        offered.push(fallback.splice(idx, 1)[0]!);
      }
    }

    return offered;
  }

  private offerBoons(): void {
    const offered = this.draftBoonOptions();

    if (this.autoPickBoons) {
      const chosen = offered[0];
      if (chosen) {
        this.applyBoon(chosen);
        this.emit({ type: 'boon_picked', boon: chosen });
      }
      return;
    }

    this.pendingBoons.length = 0;
    for (const b of offered) this.pendingBoons.push(b);
    this.phase = 'boon';
    this.emit({ type: 'boon_offered', options: [...this.pendingBoons] });
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.walls.length = 0;
    this.dividers.length = 0;
    this.creatures.length = 0;
    this.enemyProjectiles.length = 0;
    this.fireballs.length = 0;
    this.explosions.length = 0;
    this.frostWaves.length = 0;
    this.lightningBolts.length = 0;
    this.dashGhosts.length = 0;
    this.meleeSlashes.length = 0;
    this.hazardZones.length = 0;
    this.alliedMinions.length = 0;
    this.skyBeams.length = 0;
    this.pickups.length = 0;
    this.floatingTexts.length = 0;
    this.orbitingOrbs.length = 0;
    this.pendingBoons.length = 0;
    this.activeBoons.length = 0;
    this.evolutionsUnlocked.length = 0;
    this.boonRanks.clear();
    this.speciesSlainThisRun = {};
    this.reusableSnapshot.speciesSlainThisRun = this.speciesSlainThisRun;
    this.activeBossMeta = null;
    this.goldEarned = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.comboTimerSec = 0;
    this.bossesSlain = 0;
    this.rerollsLeft = this.metaModifiers.startingRerolls;
    this.fireballCharges = this.baseMaxFireballCharges;
    this.maxFireballCharges = this.baseMaxFireballCharges;
    this.fireballCooldownSec = 0;
    this.frostNovaCd = 0;
    this.dashCd = 0;
    this.lightningCd = 0;
    this.frostSlowSec = 0;
    this.whirlwindSec = 0;
    this.whirlwindTickSec = 0;
    this.slashFlipToggle = false;
    this.hasAegisShield = false;
    this.hasPhoenixPact = false;
    this.phoenixReviveUsed = false;
    this.orbitingOrbCount = 0;
    this.player.alive = true;
    this.player.hp = this.baseMaxHp;
    this.player.maxHp = this.baseMaxHp;
    this.player.invulnSec = 0;
    this.biomeIndex = this.startBiomeIndex;
    this.stageIndex = 0;
    this.siegeWaveNumber = 1;
    const stage = this.getCurrentStage();
    this.previousStage = stage;
    this.stageBlend = 1;
    this.syncBiomeDynamics();
  }

  private getSiegeTier(): number {
    return Math.floor((Math.max(1, this.siegeWaveNumber) - 1) / 5) + 1;
  }

  /**
   * Advances simulation by fixed timestep `dt` in seconds (zero heap allocation in steady state).
   */
  public step(dt: number, input: InputState): void {
    if (!Number.isFinite(dt) || dt <= 0) {
      return;
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 3.4);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.8);
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.2);
    this.fireballCooldownSec = Math.max(0, this.fireballCooldownSec - dt);
    if (this.stageBlend < 1) {
      this.stageBlend = Math.min(1, this.stageBlend + dt / STAGE_CROSSFADE_SEC);
    }

    if (this.phase === 'title') {
      this.worldAngle = normalizeAngle(this.worldAngle + 0.28 * dt);
      this.player.animTime += dt * 4.5;
      return;
    }

    if (this.phase !== 'playing') {
      // Keep fading out visual spell FX smoothly during boon selection / gameover (freeze when paused)
      if (this.phase !== 'paused') {
        this.advanceExplosions(dt, 0);
        this.advanceSpellFx(dt);
      }
      return;
    }

    this.frostNovaCd = Math.max(0, this.frostNovaCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.lightningCd = Math.max(0, this.lightningCd - dt);
    this.frostSlowSec = Math.max(0, this.frostSlowSec - dt);
    this.player.invulnSec = Math.max(0, this.player.invulnSec - dt);
    if (this.player.castAnimSec && this.player.castAnimSec > 0) {
      this.player.castAnimSec = Math.max(0, this.player.castAnimSec - dt);
    }

    if (this.comboTimerSec > 0) {
      this.comboTimerSec = Math.max(0, this.comboTimerSec - dt);
      if (this.comboTimerSec <= 0) {
        this.comboCount = 0;
      }
    }

    this.elapsedSec += dt;
    this.landscapeElapsedSec += dt;
    if (this.elapsedSec > this.bestTimeSec) {
      this.bestTimeSec = this.elapsedSec;
    }

    // 1. Update infinite waves (Monster Siege) or 5-stage progression (Maze) + Wave Upgrades
    this.updateProgression();
    this.syncBiomeDynamics();
    if (this.phase !== 'playing') {
      return;
    }

    // 2. Beat pulse & landscape-tuned rotation reversals
    const biome = this.getCurrentBiome();
    const beatPeriod = 60 / biome.bpm;
    this.beatAccumulator += dt;
    if (this.beatAccumulator >= beatPeriod) {
      this.beatAccumulator -= beatPeriod;
      this.beatIndex++;
      this.beatPulse = 1;
      this.emit({ type: 'beat_pulse', beatIndex: this.beatIndex });
    }

    if (this.elapsedSec >= this.nextReverseTimeSec) {
      this.rotationDir = (this.rotationDir * -1) as -1 | 1;
      const baseMinInterval = Math.max(2.3, 4.9 - this.elapsedSec * 0.025);
      const scaledInterval = baseMinInterval * biome.reverseIntervalScale;
      this.nextReverseTimeSec = this.elapsedSec + scaledInterval + this.rng.next() * 2.8 * biome.reverseIntervalScale;
      this.emit({ type: 'rotation_reversed', direction: this.rotationDir });
    }

    this.worldAngle = normalizeAngle(this.worldAngle + this.rotationSpeed * this.rotationDir * dt);

    // 3. Player orbital steering + forgiving side-slide along curved walls & radial dividers
    this.updatePlayerMovement(dt, input);

    // 4. Advance class skills (projectiles, whirlwind, hazard zones, allied skeletons, orbs, pickups & FX) BEFORE collision
    const chillFactor = this.frostSlowSec > 0 ? (biome.mode === 'creatures' ? 0.45 : 0.65) : 1;
    const deltaR = this.wallSpeed * chillFactor * dt;
    this.advanceFireballs(dt);
    this.advanceWhirlwind(dt);
    this.advanceHazardZones(dt);
    this.advanceAlliedMinions(dt);
    this.advanceOrbitingOrbs(dt);
    this.advancePickups(dt);
    this.advanceExplosions(dt, deltaR * 0.55);
    this.advanceSpellFx(dt);

    // 5. Advance walls, dividers, creatures, bosses & enemy projectiles inward, check heart collision
    this.spawnFrontier -= deltaR;
    this.advanceObstaclesAndCollide(dt, deltaR, chillFactor);

    // 6. Refill upcoming maze chunks or creature waves up to circular horizon
    if (this.phase === 'playing') {
      this.fillSpawnQueue();
    }
  }

  private hasActiveBoss(): boolean {
    for (let i = 0; i < this.creatures.length; i++) {
      if (this.creatures[i]!.isBoss) return true;
    }
    return false;
  }

  private spawnBossForWave(waveNumber: number): void {
    const { bossEntity, bossMeta } = createSiegeBoss(
      waveNumber,
      this.config.spawnRadius,
      this.metaModifiers.ascensionLevel,
    );
    const id = this.nextEntityId++;
    this.creatures.push({
      ...bossEntity,
      id,
      passed: false,
    });
    this.activeBossMeta = { id, ...bossMeta };
    this.bossOrbitSwitchTimer = 4.5 + this.rng.next() * 2.5;
    this.screenShake = Math.max(this.screenShake, 0.55);
    this.spawnFloatingText(
      bossEntity.angle,
      this.config.playerOrbitRadius + 90,
      `${bossMeta.name.toUpperCase()}!`,
      '#ff6b4a',
      1.35,
      1.4,
    );
    this.emit({
      type: 'boss_spawned',
      boss: {
        id,
        kind: bossMeta.kind,
        name: bossMeta.name,
        title: bossMeta.title,
        hp: bossEntity.hp,
        maxHp: bossEntity.maxHp,
        phase: 1,
      },
      waveNumber,
    });
  }

  private collectRemainingGoldPickups(): void {
    if (this.pickups.length === 0) return;
    let writeP = 0;
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i]!;
      if (p.kind === 'gold') {
        const gain = Math.max(1, Math.round(p.value * this.getEffectiveGoldMultiplier()));
        this.goldEarned += gain;
        this.emit({ type: 'pickup_collected', kind: 'gold', value: gain });
      } else {
        this.pickups[writeP++] = p;
      }
    }
    this.pickups.length = writeP;
  }

  private updateProgression(): void {
    const initialBiome = this.getCurrentBiome();

    // A) Check Endless Landscape transition (Wall Maze realms only; Monster Siege stays in infinite waves forever)
    if (this.endlessMode && initialBiome.mode !== 'creatures') {
      const startOffset = this.config.biomes[this.startBiomeIndex]?.unlockTimeSec ?? 0;
      const effectiveTime = this.elapsedSec + startOffset;

      let targetBiomeIndex = this.biomeIndex;
      for (let i = this.biomeIndex + 1; i < this.config.biomes.length; i++) {
        const candidate = this.config.biomes[i]!;
        if (candidate.mode === 'creatures') continue;
        if (effectiveTime >= candidate.unlockTimeSec) {
          targetBiomeIndex = i;
        }
      }

      if (targetBiomeIndex !== this.biomeIndex) {
        const prevBiome = this.getCurrentBiome();
        const prevStage = this.getCurrentStage();
        this.biomeIndex = targetBiomeIndex;
        this.stageIndex = 0;
        this.landscapeElapsedSec = 0;
        this.previousStage = prevStage;
        this.stageBlend = 0;

        const nextBiome = this.getCurrentBiome();
        this.fireballCharges = Math.min(this.maxFireballCharges, this.fireballCharges + 2);
        this.spawnFrontier = Math.max(this.spawnFrontier, this.config.spawnRadius + 105);
        this.emit({
          type: 'biome_changed',
          fromBiomeId: prevBiome.id,
          toBiomeId: nextBiome.id,
          elapsedSec: this.elapsedSec,
        });
      }
    }

    const biome = this.getCurrentBiome();

    // B) Infinite Escalating Waves in Monster Siege (30s per wave, 5-wave monster evolution & Boss intervals)
    if (biome.mode === 'creatures') {
      const targetWave = Math.floor(this.landscapeElapsedSec / SIEGE_WAVE_DURATION_SEC) + 1;
      if (targetWave > this.siegeWaveNumber) {
        const fromStage = this.getCurrentStage();
        this.siegeWaveNumber = targetWave;
        this.stageIndex = (this.siegeWaveNumber - 1) % biome.stages.length;
        const toStage = this.getCurrentStage();
        this.previousStage = fromStage;
        this.stageBlend = 0;

        // Auto-collect any remaining Gold coins on wave transition + grant wave clear Gold bonus
        this.collectRemainingGoldPickups();
        const waveGold = Math.max(1, Math.round(10 * this.getSiegeTier() * this.getEffectiveGoldMultiplier()));
        this.goldEarned += waveGold;

        // Clear any leftover enemy projectiles right on wave completion so the upgrade pause is clean
        this.enemyProjectiles.length = 0;
        this.fireballCharges = Math.min(this.maxFireballCharges, this.fireballCharges + 1);

        // Sun Paladin signature passive: refreshes Arcane Aegis on odd waves
        if (this.player.skin === 'sun_paladin' && this.siegeWaveNumber % 2 === 1) {
          if (!this.hasAegisShield) {
            this.hasAegisShield = true;
            this.spawnFloatingText(
              this.player.angle,
              this.config.playerOrbitRadius + 20,
              'AEGIS!',
              '#ffd85c',
              1.15,
            );
          }
        }

        this.emit({
          type: 'stage_changed',
          biomeId: biome.id,
          fromStageId: fromStage.id,
          toStageId: toStage.id,
          stageIndex: this.stageIndex,
          stageName: toStage.name,
          waveNumber: this.siegeWaveNumber,
          siegeTier: this.getSiegeTier(),
        });

        // 5-Wave Named Siege Bosses (Wave 5, 10, 15, 20, ...)
        if (this.siegeWaveNumber % 5 === 0 && !this.hasActiveBoss()) {
          this.spawnBossForWave(this.siegeWaveNumber);
        }

        this.offerBoons();
      }
    } else {
      // Wall Maze 5-stage progression inside the current landscape
      let targetStageIdx = this.stageIndex;
      for (let i = this.stageIndex + 1; i < biome.stages.length; i++) {
        if (this.landscapeElapsedSec >= biome.stages[i]!.startTimeSec) {
          targetStageIdx = i;
        }
      }

      if (targetStageIdx !== this.stageIndex) {
        const fromStage = this.getCurrentStage();
        this.stageIndex = targetStageIdx;
        const toStage = this.getCurrentStage();
        this.previousStage = fromStage;
        this.stageBlend = 0;

        this.fireballCharges = Math.min(this.maxFireballCharges, this.fireballCharges + 1);

        this.emit({
          type: 'stage_changed',
          biomeId: biome.id,
          fromStageId: fromStage.id,
          toStageId: toStage.id,
          stageIndex: targetStageIdx,
          stageName: toStage.name,
        });
      }
    }

    // C) Resolve effective Maze Tier from survival time + stage minimum difficulty
    const activeStage = this.getCurrentStage();
    const newTier = resolveEffectiveMazeTier(this.elapsedSec, activeStage);
    if (newTier !== this.mazeTier) {
      this.mazeTier = newTier;
      this.emit({ type: 'tier_changed', tier: newTier });
    }
  }

  private syncBiomeDynamics(): void {
    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
    const ascSpeedMul = 1 + this.metaModifiers.ascensionLevel * 0.03;

    if (biome.mode === 'creatures') {
      // Smooth infinite per-wave progression (every wave marches faster and rotates brisker)
      const waveIdx = Math.max(0, this.siegeWaveNumber - 1);
      const waveRamp = 1 + waveIdx * 0.065;
      const intraWaveRamp = 1 + Math.min(0.05, (this.landscapeElapsedSec % SIEGE_WAVE_DURATION_SEC) * 0.0016);
      this.wallSpeed = Math.min(350, biome.baseWallSpeed * waveRamp * intraWaveRamp * ascSpeedMul);
      this.rotationSpeed = Math.min(0.68, biome.baseRotationSpeed * (0.88 + waveIdx * 0.045));
      return;
    }

    const timeRamp = 1 + Math.min(this.config.maxSpeedMultiplier - 1, this.elapsedSec * 0.0075);
    const desiredWallSpeed = biome.baseWallSpeed * stage.speedMultiplier * timeRamp * ascSpeedMul;
    this.wallSpeed = Math.min(biome.maxWallSpeed * ascSpeedMul, desiredWallSpeed);

    const rotRamp = 1 + Math.min(0.45, this.elapsedSec * 0.0055);
    this.rotationSpeed = biome.baseRotationSpeed * stage.rotationMultiplier * rotRamp;
  }

  private updatePlayerMovement(dt: number, input: InputState): void {
    const dir: -1 | 0 | 1 =
      input.left && !input.right ? -1 : input.right && !input.left ? 1 : 0;

    this.player.moveDir = dir;
    if (dir !== 0) {
      this.player.facing = dir;
      this.player.animTime += dt * 14;
    } else {
      this.player.animTime += dt * 9;
    }

    if (dir === 0) {
      this.pushTrailInPlace(this.player.angle);
      return;
    }

    const prevAngle = this.player.angle;
    const desiredDelta = dir * this.config.playerAngularSpeed * this.playerSpeedMultiplier * dt;
    let nextAngle = normalizeAngle(prevAngle + desiredDelta);

    const playerMinR = this.config.playerOrbitRadius - this.config.playerRadialHalfSize;
    const playerMaxR = this.config.playerOrbitRadius + this.config.playerRadialHalfSize;
    const padAngle = this.config.playerAngularHalfSize;

    // A) Forgiving slide against active RadialDividers
    for (let i = 0; i < this.dividers.length; i++) {
      const divider = this.dividers[i]!;
      if (divider.innerDistance <= playerMaxR && divider.outerDistance >= playerMinR) {
        const boundaryAngle = (divider.boundaryIndex * TWO_PI) / divider.sectorCount;
        const clearance = divider.halfWidthRad + padAngle;

        const prevDelta = shortestAngleDelta(boundaryAngle, prevAngle);
        const nextDelta = shortestAngleDelta(boundaryAngle, nextAngle);

        const crossed = prevDelta * nextDelta <= 0 && Math.abs(prevDelta) < Math.PI * 0.5;
        const entered = Math.abs(nextDelta) < clearance && Math.abs(prevDelta) >= clearance * 0.8;

        if (crossed || entered) {
          const side = prevDelta >= 0 ? 1 : -1;
          nextAngle = normalizeAngle(boundaryAngle + side * (clearance + 0.002));
        }
      }
    }

    // B) Forgiving side-slide against walls already straddling player's orbit
    for (let i = 0; i < this.walls.length; i++) {
      const wall = this.walls[i]!;
      const wallInner = wall.distance;
      const wallOuter = wall.distance + wall.thickness;
      if (wallInner <= playerMaxR && wallOuter >= playerMinR) {
        const wasInside = angleOverlapsSector(prevAngle, padAngle * 0.92, wall.sector, wall.sectorCount);
        const willBeInside = angleOverlapsSector(nextAngle, padAngle * 0.92, wall.sector, wall.sectorCount);

        if (!wasInside && willBeInside) {
          const { start, end } = getSectorArc(wall.sector, wall.sectorCount);
          const distToStart = angularDistance(prevAngle, start);
          const distToEnd = angularDistance(prevAngle, end);
          if (distToStart <= distToEnd) {
            nextAngle = normalizeAngle(start - padAngle * 0.95 - 0.002);
          } else {
            nextAngle = normalizeAngle(end + padAngle * 0.95 + 0.002);
          }
        }
      }
    }

    this.player.angle = nextAngle;
    this.pushTrailInPlace(nextAngle);
  }

  private pushTrailInPlace(angle: number): void {
    const trail = this.player.trail;
    for (let i = trail.length - 1; i > 0; i--) {
      trail[i] = trail[i - 1]!;
    }
    trail[0] = angle;
  }

  private spawnEnemyProjectile(
    kind: EnemyProjectileKind,
    angle: number,
    distance: number,
  ): void {
    const siegeTier = this.getSiegeTier();
    const speedMul =
      kind === 'shadow_lance'
        ? 1.62
        : kind === 'venom_bolt'
          ? 1.56
          : kind === 'bone_arrow'
            ? 1.52
            : kind === 'arcane_orb'
              ? 1.48
              : 1.44;
    const speed = Math.min(440, this.wallSpeed * (speedMul + Math.min(0.18, (siegeTier - 1) * 0.05)));
    const radialHalfSize =
      kind === 'dragon_fire' ? 10 : kind === 'shadow_lance' ? 9 : kind === 'arcane_orb' ? 8.5 : 7;
    const angularHalfWidth =
      kind === 'dragon_fire' ? 0.095 : kind === 'arcane_orb' ? 0.078 : kind === 'shadow_lance' ? 0.075 : 0.062;

    this.enemyProjectiles.push({
      id: this.nextEntityId++,
      kind,
      angle: normalizeAngle(angle),
      distance: Math.max(this.config.playerOrbitRadius + 24, distance - 12),
      speed,
      radialHalfSize,
      angularHalfWidth,
      ageSec: 0,
    });
  }

  private advanceOrbitingOrbs(dt: number): void {
    if (this.orbitingOrbCount <= 0) {
      if (this.orbitingOrbs.length > 0) this.orbitingOrbs.length = 0;
      return;
    }

    const orbSpeed = this.hasEvoBladeRing ? 6.2 : 3.2;
    this.orbitingOrbPhase = normalizeAngle(this.orbitingOrbPhase + orbSpeed * dt);
    this.syncOrbitingOrbs();

    const orbitR = this.config.playerOrbitRadius + 24;
    const baseOrbDmg = this.hasEvoBladeRing ? 2 : 1;
    const element = this.getElement();
    const applyWitchPoison = this.player.skin === 'elder_witch';

    // 1. Orbs slice creatures they touch (with 0.25s hit-flash cooldown so Bosses aren't instakilled in 1 frame)
    if (this.creatures.length > 0) {
      let writeC = 0;
      for (let i = 0; i < this.creatures.length; i++) {
        const c = this.creatures[i]!;
        let touchedByOrb = false;
        if ((c.hitFlashSec ?? 0) <= 0 && Math.abs(c.distance - orbitR) <= c.radialHalfSize + 13) {
          for (let o = 0; o < this.orbitingOrbs.length; o++) {
            const orb = this.orbitingOrbs[o]!;
            if (angularDistance(orb.angle, c.angle) <= c.angularHalfWidth + 0.14) {
              touchedByOrb = true;
              break;
            }
          }
        }
        if (touchedByOrb) {
          const { damage, isCrit } = this.rollSpellDamage(baseOrbDmg);
          c.hp -= damage;
          c.hitFlashSec = 0.25;
          if (isCrit) {
            this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.2);
          }
          this.explosions.push({
            id: this.nextEntityId++,
            sector: 0,
            sectorCount: 8,
            innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
            outerDistance: c.distance + c.radialHalfSize,
            centerAngle: c.angle,
            element,
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC * 0.7,
          });
          if (c.hp <= 0) {
            this.wallsCleared++;
            this.recordKill(c);
            continue;
          }
          if (applyWitchPoison) {
            c.poisonSec = POISON_DURATION_SEC;
          }
        }
        this.creatures[writeC++] = c;
      }
      this.creatures.length = writeC;
    }

    // 2. Orbital Blade Ring evolution shreds enemy projectiles on contact!
    if (this.hasEvoBladeRing && this.enemyProjectiles.length > 0) {
      let writeP = 0;
      for (let i = 0; i < this.enemyProjectiles.length; i++) {
        const p = this.enemyProjectiles[i]!;
        let shredded = false;
        if (Math.abs(p.distance - orbitR) <= p.radialHalfSize + 15) {
          for (let o = 0; o < this.orbitingOrbs.length; o++) {
            const orb = this.orbitingOrbs[o]!;
            if (angularDistance(orb.angle, p.angle) <= p.angularHalfWidth + 0.18) {
              shredded = true;
              break;
            }
          }
        }
        if (!shredded) {
          this.enemyProjectiles[writeP++] = p;
        }
      }
      this.enemyProjectiles.length = writeP;
    }
  }

  private advancePickups(dt: number): void {
    if (this.pickups.length === 0) return;

    const orbitR = this.config.playerOrbitRadius;
    const playerAngle = this.player.angle;
    let writeP = 0;

    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i]!;
      p.ageSec += dt;
      if (p.ageSec >= p.maxAgeSec) {
        continue;
      }

      // Drift inward smoothly toward player orbit
      if (p.distance > orbitR) {
        p.distance = Math.max(orbitR, p.distance - 68 * dt);
      }

      // Magnetic snap to player when near orbit
      if (p.distance <= orbitR + 58) {
        const deltaA = shortestAngleDelta(p.angle, playerAngle);
        const maxStep = 6.0 * dt;
        const clampedStep = Math.max(-maxStep, Math.min(maxStep, deltaA));
        p.angle = normalizeAngle(p.angle + clampedStep);
        if (p.distance > orbitR) {
          p.distance = Math.max(orbitR, p.distance - 95 * dt);
        }
      }

      if (Math.abs(p.distance - orbitR) <= 22 && angularDistance(p.angle, playerAngle) <= 0.34) {
        if (p.kind === 'gold') {
          const gain = Math.max(1, Math.round(p.value * this.getEffectiveGoldMultiplier()));
          this.goldEarned += gain;
          this.spawnFloatingText(p.angle, orbitR + 14, `+${gain}g`, '#ffd85c', 0.95, 0.75);
          this.emit({ type: 'pickup_collected', kind: 'gold', value: gain });
        } else if (p.kind === 'mana_gem') {
          this.frostNovaCd = Math.max(0, this.frostNovaCd - 1.5);
          this.dashCd = Math.max(0, this.dashCd - 1.5);
          this.lightningCd = Math.max(0, this.lightningCd - 1.5);
          if (this.fireballCharges < this.maxFireballCharges) {
            this.fireballCharges++;
          }
          this.spawnFloatingText(p.angle, orbitR + 16, 'MANA!', '#63f0ff', 1.1, 0.85);
          this.emit({ type: 'pickup_collected', kind: 'mana_gem', value: p.value });
        } else if (p.kind === 'heart_drop') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
          this.spawnFloatingText(p.angle, orbitR + 16, '+1 ♥', '#ff5c77', 1.15, 0.9);
          this.emit({ type: 'pickup_collected', kind: 'heart_drop', value: 1 });
        }
        continue;
      }

      this.pickups[writeP++] = p;
    }

    this.pickups.length = writeP;
  }

  private advanceObstaclesAndCollide(dt: number, deltaR: number, chillFactor: number): void {
    const playerMinR = this.config.playerOrbitRadius - this.config.playerRadialHalfSize;
    const playerMaxR = this.config.playerOrbitRadius + this.config.playerRadialHalfSize;
    const hitAngleHalf = this.config.playerAngularHalfSize * 0.92;
    const pruneThreshold = this.config.coreRadius * 0.4;
    const isInvuln = this.player.invulnSec > 0;
    const siegeTier = this.getSiegeTier();
    const maxEnemyProj = MAX_ENEMY_PROJECTILES_BASE + siegeTier * 2;
    const minFireDist = this.config.playerOrbitRadius + 86;
    const maxFireDist = this.config.spawnRadius * 0.90;

    let hitWall = false;
    let hitCreature = false;
    let hitProjectile = false;
    let newlyCleared = 0;

    // Advance and compact walls in-place (zero allocation!)
    let wallWrite = 0;
    for (let i = 0; i < this.walls.length; i++) {
      const wall = this.walls[i]!;
      wall.distance -= deltaR;
      const wallInner = wall.distance;
      const wallOuter = wall.distance + wall.thickness;

      if (!isInvuln && wallInner <= playerMaxR && wallOuter >= playerMinR) {
        if (angleOverlapsSector(this.player.angle, hitAngleHalf, wall.sector, wall.sectorCount)) {
          hitWall = true;
        }
      }

      if (!wall.passed && wallOuter < playerMinR) {
        wall.passed = true;
        newlyCleared++;
      }

      if (wallOuter > pruneThreshold) {
        this.walls[wallWrite++] = wall;
      }
    }
    this.walls.length = wallWrite;

    // Advance and compact dividers in-place (zero allocation!)
    let divWrite = 0;
    for (let i = 0; i < this.dividers.length; i++) {
      const divider = this.dividers[i]!;
      divider.innerDistance -= deltaR;
      divider.outerDistance -= deltaR;
      if (divider.outerDistance > pruneThreshold) {
        this.dividers[divWrite++] = divider;
      }
    }
    this.dividers.length = divWrite;

    // Advance and compact 360° charging creatures & orbiting Siege Bosses in-place (zero allocation!)
    const element = this.getElement();
    let creatureWrite = 0;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i]!;
      c.animTime += dt;

      if (c.hitFlashSec !== undefined && c.hitFlashSec > 0) {
        c.hitFlashSec = Math.max(0, c.hitFlashSec - dt);
      }

      // Elder Witch hex poison burn tick (1 dmg every 1.2s)
      if (c.poisonSec !== undefined && c.poisonSec > 0) {
        const prevPoison = c.poisonSec;
        const nextPoison = Math.max(0, prevPoison - dt);
        c.poisonSec = nextPoison;
        if (Math.ceil(prevPoison / POISON_TICK_INTERVAL_SEC) > Math.ceil(nextPoison / POISON_TICK_INTERVAL_SEC)) {
          c.hp -= 1;
          c.hitFlashSec = 0.12;
          this.spawnFloatingText(c.angle, c.distance, '-1 HEX', '#5ce66d', 0.85, 0.55);
          if (c.hp <= 0) {
            this.explosions.push({
              id: this.nextEntityId++,
              sector: 0,
              sectorCount: 8,
              innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
              outerDistance: c.distance + c.radialHalfSize,
              centerAngle: c.angle,
              element: 'green',
              ageSec: 0,
              durationSec: WALL_EXPLOSION_DURATION_SEC,
            });
            this.wallsCleared++;
            this.recordKill(c);
            continue;
          }
        }
      }

      if (c.isBoss) {
        // Boss AI: descend smoothly to hold radius (215u), then orbit smoothly & fire tight fan volleys
        const holdDist = c.bossTargetDist ?? 215;
        if (c.distance > holdDist) {
          c.distance = Math.max(holdDist, c.distance - deltaR * c.speedMul);
        } else {
          this.bossOrbitSwitchTimer -= dt;
          if (this.bossOrbitSwitchTimer <= 0) {
            c.bossOrbitDir = ((c.bossOrbitDir ?? 1) * -1) as -1 | 1;
            this.bossOrbitSwitchTimer = 3.8 + this.rng.next() * 3.0;
          }
          const isPhase2 = c.hp <= c.maxHp * 0.5;
          const orbitRate = 0.48 * (isPhase2 ? 1.2 : 1.0) * (chillFactor < 1 ? 0.55 : 1);
          c.angle = normalizeAngle(c.angle + orbitRate * (c.bossOrbitDir ?? 1) * dt);
        }

        if (c.rangedKind !== null) {
          const isPhase2 = c.hp <= c.maxHp * 0.5;
          if (c.telegraphSec > 0) {
            c.telegraphSec -= dt * (chillFactor < 1 ? 0.65 : 1);
            if (c.telegraphSec <= 0) {
              c.telegraphSec = 0;
              // 3-shot tight fan volley (4-shot in Phase 2) aimed around Boss's current angle
              const fanOffsets = isPhase2 ? [-0.30, -0.10, 0.10, 0.30] : [-0.22, 0, 0.22];
              const bossProjCap = maxEnemyProj + 4;
              for (let f = 0; f < fanOffsets.length; f++) {
                if (this.enemyProjectiles.length < bossProjCap) {
                  this.spawnEnemyProjectile(c.rangedKind, c.angle + fanOffsets[f]!, c.distance);
                }
              }
              this.emit({ type: 'enemy_shot', kind: c.rangedKind });
              c.shootCooldown = Math.max(
                1.25,
                (isPhase2 ? 1.65 : 2.2) - this.metaModifiers.ascensionLevel * 0.05,
              );
            }
          } else if (c.distance <= this.config.spawnRadius * 0.92) {
            c.shootCooldown -= dt * (chillFactor < 1 ? 0.6 : 1);
            if (c.shootCooldown <= 0 && this.enemyProjectiles.length < maxEnemyProj + 2) {
              c.shootCooldown = 0;
              c.telegraphSec = ENEMY_TELEGRAPH_DURATION_SEC + 0.12;
            }
          }
        }

        this.creatures[creatureWrite++] = c;
        continue;
      }

      // Standard charging monster kinematics
      c.distance -= deltaR * c.speedMul;

      const weaveVel =
        c.weaveAmp > 0 && c.weaveFreq > 0
          ? Math.cos(c.animTime * c.weaveFreq + c.weavePhase) * c.weaveAmp * c.weaveFreq
          : 0;
      if (c.angularDrift !== 0 || weaveVel !== 0) {
        c.angle = normalizeAngle(c.angle + (c.angularDrift + weaveVel) * dt);
      }

      // Ranged attack wind-up & release for Skeleton Archers, Plague Doctors, Cultists, Dark Knights, Dragons & Tier II+ Skirmishers
      if (c.rangedKind !== null && (c.telegraphSec > 0 || c.shootCooldown >= 0)) {
        if (c.telegraphSec > 0) {
          c.telegraphSec -= dt * (chillFactor < 1 ? 0.65 : 1);
          if (c.telegraphSec <= 0) {
            c.telegraphSec = 0;
            if (c.distance > this.config.playerOrbitRadius + 62) {
              this.spawnEnemyProjectile(c.rangedKind, c.angle, c.distance);
              // Tier III+ Abyssal Dragons & Dark Knights fire tight twin-wing volleys!
              if (
                siegeTier >= 3 &&
                (c.kind === 'dragon' || c.kind === 'dark_knight') &&
                this.enemyProjectiles.length < maxEnemyProj
              ) {
                this.spawnEnemyProjectile(c.rangedKind, c.angle + 0.14, c.distance + 8);
              }
              this.emit({ type: 'enemy_shot', kind: c.rangedKind });
              // Reload only if monster stays alive long enough (e.g. chilled or high tier)
              c.shootCooldown = Math.max(1.85, 2.9 - c.eliteTier * 0.35);
            } else {
              c.shootCooldown = -1;
            }
          }
        } else if (c.distance >= minFireDist && c.distance <= maxFireDist) {
          c.shootCooldown -= dt * (chillFactor < 1 ? 0.6 : 1);
          if (c.shootCooldown <= 0 && this.enemyProjectiles.length < maxEnemyProj) {
            c.shootCooldown = 0;
            c.telegraphSec = ENEMY_TELEGRAPH_DURATION_SEC;
          }
        }
      }

      const cInner = c.distance - c.radialHalfSize;
      const cOuter = c.distance + c.radialHalfSize;
      let collidedThisCreature = false;
      if (!isInvuln && !hitCreature && cInner <= playerMaxR && cOuter >= playerMinR) {
        if (angularDistance(this.player.angle, c.angle) <= c.angularHalfWidth + hitAngleHalf) {
          hitCreature = true;
          collidedThisCreature = true;
        }
      }

      if (collidedThisCreature) {
        // Knock out / disperse the colliding creature on impact so it never double-hits
        this.explosions.push({
          id: this.nextEntityId++,
          sector: 0,
          sectorCount: 8,
          innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
          outerDistance: c.distance + c.radialHalfSize,
          centerAngle: c.angle,
          element,
          ageSec: 0,
          durationSec: WALL_EXPLOSION_DURATION_SEC * 0.85,
        });
        continue;
      }

      if (!c.passed && cOuter < playerMinR) {
        c.passed = true;
        newlyCleared++;
      }

      if (cOuter > pruneThreshold) {
        this.creatures[creatureWrite++] = c;
      }
    }
    this.creatures.length = creatureWrite;

    // Advance and compact inward enemy projectiles (arrows, shadow lances, dragon fire, venom bolts, arcane orbs)
    if (this.enemyProjectiles.length > 0) {
      let projWrite = 0;
      for (let i = 0; i < this.enemyProjectiles.length; i++) {
        const p = this.enemyProjectiles[i]!;
        p.distance -= p.speed * chillFactor * dt;
        p.ageSec += dt;

        const pInner = p.distance - p.radialHalfSize;
        const pOuter = p.distance + p.radialHalfSize;
        if (
          !isInvuln &&
          !hitCreature &&
          !hitWall &&
          !hitProjectile &&
          pInner <= playerMaxR &&
          pOuter >= playerMinR &&
          angularDistance(this.player.angle, p.angle) <= p.angularHalfWidth + hitAngleHalf
        ) {
          hitProjectile = true;
          this.explosions.push({
            id: this.nextEntityId++,
            sector: 0,
            sectorCount: 8,
            innerDistance: Math.max(this.config.coreRadius * 0.6, p.distance - 10),
            outerDistance: p.distance + 10,
            centerAngle: p.angle,
            element,
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC * 0.65,
          });
          continue;
        }

        if (pOuter > pruneThreshold) {
          this.enemyProjectiles[projWrite++] = p;
        }
      }
      this.enemyProjectiles.length = projWrite;
    }

    if (newlyCleared > 0) {
      this.wallsCleared += newlyCleared;
      this.emit({ type: 'wall_passed', count: this.wallsCleared });
    }

    if (hitWall || hitCreature || hitProjectile) {
      this.applyPlayerDamage();
    }
  }

  private triggerPyroBerserkerCounterBlast(): void {
    const blastRadius = 155;
    let writeC = 0;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i]!;
      if (c.distance < blastRadius) {
        const { damage, isCrit } = this.rollSpellDamage(2);
        c.hp -= damage;
        c.hitFlashSec = 0.16;
        if (isCrit) {
          this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.25);
        }
        this.explosions.push({
          id: this.nextEntityId++,
          sector: 0,
          sectorCount: 8,
          innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
          outerDistance: c.distance + c.radialHalfSize,
          centerAngle: c.angle,
          element: 'red',
          ageSec: 0,
          durationSec: WALL_EXPLOSION_DURATION_SEC,
        });
        if (c.hp <= 0) {
          this.wallsCleared++;
          this.recordKill(c);
        } else {
          if (!c.isBoss) c.distance += 24;
          c.telegraphSec = 0;
          this.creatures[writeC++] = c;
        }
      } else {
        this.creatures[writeC++] = c;
      }
    }
    this.creatures.length = writeC;

    this.fireballCharges = Math.min(this.maxFireballCharges, this.fireballCharges + 2);
    this.frostWaves.push({
      id: this.nextEntityId++,
      radius: this.config.playerOrbitRadius,
      maxRadius: blastRadius + 30,
      ageSec: 0,
      durationSec: 0.42,
      element: 'red',
    });
    this.spawnFloatingText(
      this.player.angle,
      this.config.playerOrbitRadius + 22,
      'BLOODLUST +2!',
      '#ff5c4d',
      1.2,
      1.0,
    );
  }

  private applyPlayerDamage(): void {
    // Arcane Aegis absorbs 1 hit completely without losing a heart
    if (this.hasAegisShield) {
      this.hasAegisShield = false;
      this.player.invulnSec = SHIELD_INVULN_SEC;
      this.screenShake = Math.max(this.screenShake, 0.55);
      this.hitFlash = Math.max(this.hitFlash, 0.5);
      this.emit({ type: 'shield_broken', elapsedSec: this.elapsedSec });
      return;
    }

    // 1 hit = 1 heart gone
    this.player.hp = Math.max(0, this.player.hp - 1);

    if (this.player.hp > 0) {
      // Pyro Berserker signature passive: fiery counter-blast (dist < 155, 2 dmg) & +2 instant Fireballs
      if (this.player.skin === 'pyro_berserker') {
        this.triggerPyroBerserkerCounterBlast();
      }
      this.player.invulnSec = HIT_INVULN_SEC;
      this.screenShake = Math.max(this.screenShake, 0.72);
      this.hitFlash = Math.max(this.hitFlash, 0.72);
      this.emit({
        type: 'player_damaged',
        hp: this.player.hp,
        maxHp: this.player.maxHp,
        elapsedSec: this.elapsedSec,
      });
      return;
    }

    // Phoenix Pact Legendary Evolution: once per run, fatal damage revives with 2 Hearts + supernova
    if (this.hasPhoenixPact) {
      this.hasPhoenixPact = false;
      this.phoenixReviveUsed = true;
      const restored = Math.min(this.player.maxHp, 2);
      this.player.hp = restored;
      this.player.alive = true;
      this.player.invulnSec = 2.0;

      // Clear all enemy projectiles & blast nearby foes
      this.enemyProjectiles.length = 0;
      const clearRadius = 240;
      let writeC = 0;
      for (let i = 0; i < this.creatures.length; i++) {
        const c = this.creatures[i]!;
        if (c.distance < clearRadius) {
          this.explosions.push({
            id: this.nextEntityId++,
            sector: 0,
            sectorCount: 8,
            innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
            outerDistance: c.distance + c.radialHalfSize,
            centerAngle: c.angle,
            element: 'gold',
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC,
          });
          if (c.isBoss) {
            c.hp -= 6;
            c.hitFlashSec = 0.25;
            c.telegraphSec = 0;
            if (c.hp <= 0) {
              this.wallsCleared++;
              this.recordKill(c);
            } else {
              this.creatures[writeC++] = c;
            }
          } else {
            this.wallsCleared++;
            this.recordKill(c);
          }
        } else {
          this.creatures[writeC++] = c;
        }
      }
      this.creatures.length = writeC;

      this.frostWaves.push({
        id: this.nextEntityId++,
        radius: this.config.playerOrbitRadius,
        maxRadius: this.config.spawnRadius * 0.94,
        ageSec: 0,
        durationSec: 0.65,
        element: 'gold',
        evolved: true,
      });
      this.screenShake = 1;
      this.hitFlash = 0.9;
      this.spawnFloatingText(
        this.player.angle,
        this.config.playerOrbitRadius + 24,
        'PHOENIX REVIVE!',
        '#ff7b3b',
        1.45,
        1.4,
      );
      this.emit({ type: 'phoenix_revive', hpRestored: restored });
      return;
    }

    this.player.alive = false;
    this.phase = 'gameover';
    this.screenShake = 1;
    this.hitFlash = 1;
    this.emit({
      type: 'player_hit',
      elapsedSec: this.elapsedSec,
      biomeId: this.getCurrentBiome().id,
      stageId: this.getCurrentStage().id,
    });
  }

  private fillSpawnQueue(): void {
    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
    const horizon = this.config.spawnRadius * 1.42;
    let safetyGuard = 0;

    while (this.spawnFrontier < horizon && safetyGuard < 12) {
      const startDist = Math.max(this.config.spawnRadius, this.spawnFrontier);

      if (biome.mode === 'creatures') {
        const wave = this.creatureDirector.generateNextWave(
          stage,
          this.wallSpeed,
          startDist,
          this.siegeWaveNumber,
          this.metaModifiers.ascensionLevel,
        );
        for (let i = 0; i < wave.creatures.length; i++) {
          const c = wave.creatures[i]!;
          this.creatures.push({
            ...c,
            id: this.nextEntityId++,
            passed: false,
          });
        }
        this.spawnFrontier = startDist + wave.totalDepth;
      } else {
        const chunk = this.mazeDirector.generateNextChunk(
          biome,
          stage,
          this.elapsedSec,
          this.wallSpeed,
          startDist,
        );

        for (let i = 0; i < chunk.walls.length; i++) {
          const w = chunk.walls[i]!;
          this.walls.push({
            ...w,
            id: this.nextEntityId++,
            passed: false,
          });
        }

        for (let i = 0; i < chunk.dividers.length; i++) {
          const d = chunk.dividers[i]!;
          this.dividers.push({
            ...d,
            id: this.nextEntityId++,
          });
        }

        this.spawnFrontier = startDist + chunk.totalDepth;
      }

      safetyGuard++;
    }
  }

  private advanceFireballs(dt: number): void {
    if (this.fireballs.length === 0) return;

    const maxHorizon = this.config.spawnRadius * 1.06;
    const splashRadial = 36 * this.fireballSplashScale;
    const splashAngle = 0.32 * this.fireballSplashScale;
    const applyWitchPoison = this.player.skin === 'elder_witch';
    const homingTurnRate = this.fireballHomingRank > 0 ? (1.6 + this.fireballHomingRank * 0.95) * dt : 0;
    let fbWrite = 0;

    for (let i = 0; i < this.fireballs.length; i++) {
      const fb = this.fireballs[i]!;
      fb.distance += fb.speed * dt;
      fb.ageSec += dt;

      // Seeker Flame homing: gently curve toward nearest enemy or Boss ahead
      if (homingTurnRate > 0 && this.creatures.length > 0) {
        let bestTargetAngle = fb.angle;
        let bestScore = Number.POSITIVE_INFINITY;
        for (let cIdx = 0; cIdx < this.creatures.length; cIdx++) {
          const c = this.creatures[cIdx]!;
          if (c.distance < fb.distance - 24 || c.distance > this.config.spawnRadius * 1.02) continue;
          if (fb.hitCreatureIds && fb.hitCreatureIds.includes(c.id)) continue;
          const aDist = angularDistance(fb.angle, c.angle);
          if (aDist > 1.35) continue;
          const rDiff = Math.abs(c.distance - fb.distance);
          const score = aDist * 180 + rDiff * 0.35;
          if (score < bestScore) {
            bestScore = score;
            bestTargetAngle = c.angle;
          }
        }
        if (bestScore < Number.POSITIVE_INFINITY) {
          const delta = shortestAngleDelta(fb.angle, bestTargetAngle);
          const clamped = Math.max(-homingTurnRate, Math.min(homingTurnRate, delta));
          fb.angle = normalizeAngle(fb.angle + clamped);
        }
      }

      // 1. Check direct impact against active curved walls
      let hitWallIndex = -1;
      let closestWallDist = Number.POSITIVE_INFINITY;

      for (let wIdx = 0; wIdx < this.walls.length; wIdx++) {
        const wall = this.walls[wIdx]!;
        const wallInner = wall.distance;
        const wallOuter = wall.distance + wall.thickness;

        if (fb.distance + fb.radius >= wallInner && fb.distance - fb.radius <= wallOuter) {
          if (angleOverlapsSector(fb.angle, fb.angularHalfWidth, wall.sector, wall.sectorCount)) {
            if (wallInner < closestWallDist) {
              closestWallDist = wallInner;
              hitWallIndex = wIdx;
            }
          }
        }
      }

      // 2. Check impact against active 360° siege creatures & bosses
      let hitCreatureIndex = -1;
      let closestCreatureDist = Number.POSITIVE_INFINITY;

      for (let cIdx = 0; cIdx < this.creatures.length; cIdx++) {
        const c = this.creatures[cIdx]!;
        if (fb.hitCreatureIds && fb.hitCreatureIds.includes(c.id)) continue;
        if (
          fb.distance + fb.radius >= c.distance - c.radialHalfSize &&
          fb.distance - fb.radius <= c.distance + c.radialHalfSize
        ) {
          if (angularDistance(fb.angle, c.angle) <= c.angularHalfWidth + fb.angularHalfWidth + 0.08) {
            if (c.distance < closestCreatureDist) {
              closestCreatureDist = c.distance;
              hitCreatureIndex = cIdx;
            }
          }
        }
      }

      if (hitCreatureIndex >= 0 && closestCreatureDist <= closestWallDist) {
        const primary = this.creatures[hitCreatureIndex]!;
        const blastAngle = primary.angle;
        const blastDist = primary.distance;
        const directBase = fb.damageOverride ?? (fb.evolved ? 4 : 2);
        const splashBase = fb.evolved ? 2 : 1;
        const bonusCrit = fb.bonusCritChance ?? 0;
        const canPierce = (fb.pierceLeft ?? 0) > 0;
        let primaryCrit = false;

        let writeC = 0;
        for (let cIdx = 0; cIdx < this.creatures.length; cIdx++) {
          const c = this.creatures[cIdx]!;
          const isDirect = cIdx === hitCreatureIndex;
          const isSplashHit =
            isDirect ||
            (!fb.noSplash &&
              !canPierce &&
              Math.abs(c.distance - blastDist) <= splashRadial &&
              angularDistance(c.angle, blastAngle) <= splashAngle);
          if (isSplashHit) {
            const { damage, isCrit } = this.rollSpellDamage(isDirect ? directBase : splashBase, bonusCrit);
            if (isDirect) primaryCrit = isCrit;
            c.hp -= damage;
            c.hitFlashSec = 0.14;
            if (isCrit) {
              this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.25);
            }
            this.explosions.push({
              id: this.nextEntityId++,
              sector: 0,
              sectorCount: 8,
              innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize * 1.15),
              outerDistance: c.distance + c.radialHalfSize * 1.15,
              centerAngle: c.angle,
              element: fb.element,
              ageSec: 0,
              durationSec: WALL_EXPLOSION_DURATION_SEC * (fb.noSplash ? 0.72 : 1),
            });
            if (c.hp <= 0) {
              this.wallsCleared++;
              this.recordKill(c);
            } else {
              // Surviving Armored Elite staggers back and cancels any ranged shot wind-up
              if (!c.isBoss) {
                c.distance += 14;
              }
              c.telegraphSec = 0;
              if (applyWitchPoison || fb.style === 'venom_bolt') {
                c.poisonSec = POISON_DURATION_SEC;
              }
              this.creatures[writeC++] = c;
            }
          } else {
            this.creatures[writeC++] = c;
          }
        }
        this.creatures.length = writeC;

        this.screenShake = Math.max(this.screenShake, fb.evolved ? 0.48 : fb.noSplash ? 0.18 : 0.34);
        this.emit({
          type: 'creature_slain',
          kind: primary.kind,
          distance: blastDist,
          remainingCharges: this.fireballCharges,
          isCrit: primaryCrit,
        });

        if (canPierce) {
          fb.pierceLeft = (fb.pierceLeft ?? 1) - 1;
          if (!fb.hitCreatureIds) fb.hitCreatureIds = [];
          fb.hitCreatureIds.push(primary.id);
          const capDist = fb.maxDistance ?? maxHorizon;
          if (fb.distance < capDist) {
            this.fireballs[fbWrite++] = fb;
          }
        }
        continue;
      }

      if (hitWallIndex >= 0) {
        const destroyed = this.walls[hitWallIndex]!;
        this.walls.splice(hitWallIndex, 1);
        this.wallsCleared++;

        this.explosions.push({
          id: this.nextEntityId++,
          sector: destroyed.sector,
          sectorCount: destroyed.sectorCount,
          innerDistance: destroyed.distance,
          outerDistance: destroyed.distance + destroyed.thickness,
          element: fb.element,
          ageSec: 0,
          durationSec: WALL_EXPLOSION_DURATION_SEC,
        });

        this.screenShake = Math.max(this.screenShake, 0.36);
        this.emit({
          type: 'wall_destroyed',
          sector: destroyed.sector,
          distance: destroyed.distance,
          remainingCharges: this.fireballCharges,
        });
        continue;
      }

      const capDist = fb.maxDistance ?? maxHorizon;
      if (fb.distance < capDist) {
        this.fireballs[fbWrite++] = fb;
      }
    }

    this.fireballs.length = fbWrite;
  }

  private advanceWhirlwind(dt: number): void {
    if (this.whirlwindSec <= 0) return;
    this.whirlwindSec = Math.max(0, this.whirlwindSec - dt);
    this.whirlwindTickSec -= dt;
    if (this.whirlwindTickSec > 0) return;

    this.whirlwindTickSec = 0.24;
    const evolved = this.hasEvoAbsoluteZero;
    const orbitR = this.config.playerOrbitRadius;
    const wwRadius = Math.min(this.config.spawnRadius * 0.72, 168 + this.frostRadiusBonus * 0.45 + (evolved ? 38 : 0));

    this.executeMeleeArc({
      angle: this.player.angle,
      innerRadius: Math.max(this.config.coreRadius * 0.7, orbitR - 24),
      outerRadius: wwRadius,
      arcHalfWidth: Math.PI,
      baseDamage: evolved ? 2 : 1,
      knockback: 18,
      style: 'greataxe',
      element: 'red',
      evolved,
      durationSec: 0.2,
      shatterProjectiles: true,
    });
  }

  private advanceHazardZones(dt: number): void {
    if (this.hazardZones.length === 0) return;

    let writeZ = 0;
    for (let zIdx = 0; zIdx < this.hazardZones.length; zIdx++) {
      const z = this.hazardZones[zIdx]!;
      z.ageSec += dt;
      if (z.ageSec >= z.maxAgeSec) {
        continue;
      }

      const zx = z.fullRing ? 0 : Math.cos(z.angle) * z.distance;
      const zy = z.fullRing ? 0 : Math.sin(z.angle) * z.distance;
      const radSq = z.radius * z.radius;

      // Dissolve incoming enemy projectiles crossing Blight Pools / Smoke Clouds / Evolved Consecration
      if (z.dissolvesProjectiles && this.enemyProjectiles.length > 0) {
        let writeP = 0;
        for (let i = 0; i < this.enemyProjectiles.length; i++) {
          const p = this.enemyProjectiles[i]!;
          let inside = false;
          if (z.fullRing) {
            inside = p.distance <= z.radius && p.distance >= this.config.coreRadius * 0.6;
          } else {
            const px = Math.cos(p.angle) * p.distance;
            const py = Math.sin(p.angle) * p.distance;
            const dx = px - zx;
            const dy = py - zy;
            inside = dx * dx + dy * dy <= radSq;
          }
          if (!inside) {
            this.enemyProjectiles[writeP++] = p;
          }
        }
        this.enemyProjectiles.length = writeP;
      }

      z.tickTimerSec -= dt;
      if (z.tickTimerSec <= 0) {
        z.tickTimerSec = z.tickIntervalSec;
        if (this.creatures.length > 0) {
          let writeC = 0;
          for (let i = 0; i < this.creatures.length; i++) {
            const c = this.creatures[i]!;
            let inside = false;
            if (z.fullRing) {
              inside = c.distance - c.radialHalfSize <= z.radius && c.distance + c.radialHalfSize >= this.config.coreRadius * 0.7;
            } else {
              const cx = Math.cos(c.angle) * c.distance;
              const cy = Math.sin(c.angle) * c.distance;
              const dx = cx - zx;
              const dy = cy - zy;
              const effR = z.radius + c.radialHalfSize;
              inside = dx * dx + dy * dy <= effR * effR;
            }

            if (inside) {
              const { damage, isCrit } = this.rollSpellDamage(z.damagePerTick);
              c.hp -= damage;
              c.hitFlashSec = 0.12;
              if (isCrit) {
                this.spawnFloatingText(c.angle, c.distance, `CRIT ${damage}!`, '#ffd85c', 1.15);
              }
              if (z.appliesPoison) {
                c.poisonSec = Math.max(c.poisonSec ?? 0, POISON_DURATION_SEC);
              }
              if (z.slows && !c.isBoss) {
                c.distance += 6; // Subtle bog-down pushback inside pool/consecration/smoke
              }
              if (c.hp <= 0) {
                this.explosions.push({
                  id: this.nextEntityId++,
                  sector: 0,
                  sectorCount: 8,
                  innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize),
                  outerDistance: c.distance + c.radialHalfSize,
                  centerAngle: c.angle,
                  element: z.element,
                  ageSec: 0,
                  durationSec: WALL_EXPLOSION_DURATION_SEC * 0.8,
                });
                this.wallsCleared++;
                this.recordKill(c);
                continue;
              }
            }
            this.creatures[writeC++] = c;
          }
          this.creatures.length = writeC;
        }
      }

      this.hazardZones[writeZ++] = z;
    }
    this.hazardZones.length = writeZ;
  }

  private advanceAlliedMinions(dt: number): void {
    if (this.alliedMinions.length === 0) return;

    const minDist = this.config.playerOrbitRadius + 16;
    const maxDist = this.config.spawnRadius * 0.92;
    let writeM = 0;

    for (let mIdx = 0; mIdx < this.alliedMinions.length; mIdx++) {
      const m = this.alliedMinions[mIdx]!;
      m.ageSec += dt;
      m.animTime += dt;
      m.attackCd = Math.max(0, m.attackCd - dt);
      if (m.ageSec >= m.maxAgeSec || m.hp <= 0) {
        continue;
      }

      // Find nearest enemy inside the arena to hunt
      const mx = Math.cos(m.angle) * m.distance;
      const my = Math.sin(m.angle) * m.distance;
      let targetIdx = -1;
      let bestSq = Number.POSITIVE_INFINITY;
      for (let i = 0; i < this.creatures.length; i++) {
        const c = this.creatures[i]!;
        if (c.distance > this.config.spawnRadius * 0.98) continue;
        const cx = Math.cos(c.angle) * c.distance;
        const cy = Math.sin(c.angle) * c.distance;
        const dSq = (cx - mx) * (cx - mx) + (cy - my) * (cy - my);
        if (dSq < bestSq) {
          bestSq = dSq;
          targetIdx = i;
        }
      }

      if (targetIdx >= 0) {
        const target = this.creatures[targetIdx]!;
        const dAngle = shortestAngleDelta(m.angle, target.angle);
        const maxTurn = (m.speed / Math.max(60, m.distance)) * 1.65 * dt;
        m.angle = normalizeAngle(m.angle + Math.max(-maxTurn, Math.min(maxTurn, dAngle)));
        const dRad = target.distance - m.distance;
        const radStep = m.speed * dt;
        m.distance = Math.max(minDist, Math.min(maxDist, m.distance + Math.max(-radStep, Math.min(radStep, dRad))));

        // Check melee strike contact with target
        const nx = Math.cos(m.angle) * m.distance;
        const ny = Math.sin(m.angle) * m.distance;
        const tx = Math.cos(target.angle) * target.distance;
        const ty = Math.sin(target.angle) * target.distance;
        const contactDist = target.radialHalfSize + 18;
        if (m.attackCd <= 0 && (tx - nx) * (tx - nx) + (ty - ny) * (ty - ny) <= contactDist * contactDist) {
          m.attackCd = 0.42;
          m.hp--;
          const { damage, isCrit } = this.rollSpellDamage(m.evolved ? 3 : 2);
          target.hp -= damage;
          target.hitFlashSec = 0.16;
          if (isCrit) {
            this.spawnFloatingText(target.angle, target.distance, `CRIT ${damage}!`, '#ffd85c', 1.15);
          }
          this.explosions.push({
            id: this.nextEntityId++,
            sector: 0,
            sectorCount: 8,
            innerDistance: Math.max(this.config.coreRadius * 0.6, target.distance - target.radialHalfSize),
            outerDistance: target.distance + target.radialHalfSize,
            centerAngle: target.angle,
            element: 'cyan',
            ageSec: 0,
            durationSec: WALL_EXPLOSION_DURATION_SEC * 0.78,
          });
          if (target.hp <= 0) {
            this.creatures.splice(targetIdx, 1);
            this.wallsCleared++;
            this.recordKill(target);
          } else if (!target.isBoss) {
            target.distance += 18;
            target.telegraphSec = 0;
          }
        }
      } else {
        // Patrol cleanly around the outer guard ring when arena is momentarily clear
        m.angle = normalizeAngle(m.angle + 1.15 * dt);
        const patrolR = this.config.playerOrbitRadius + 68;
        const dRad = patrolR - m.distance;
        m.distance += Math.max(-65 * dt, Math.min(65 * dt, dRad));
      }

      if (m.hp > 0) {
        this.alliedMinions[writeM++] = m;
      }
    }
    this.alliedMinions.length = writeM;
  }

  private advanceExplosions(dt: number, inwardDrift: number): void {
    if (this.explosions.length === 0) return;

    const MAX_EXPLOSIONS = 48;
    const startIdx = this.explosions.length > MAX_EXPLOSIONS ? this.explosions.length - MAX_EXPLOSIONS : 0;
    let write = 0;
    for (let i = startIdx; i < this.explosions.length; i++) {
      const exp = this.explosions[i]!;
      exp.ageSec += dt;
      exp.innerDistance = Math.max(this.config.coreRadius * 0.6, exp.innerDistance - inwardDrift);
      exp.outerDistance = Math.max(exp.innerDistance + 4, exp.outerDistance - inwardDrift);
      if (exp.ageSec < exp.durationSec) {
        this.explosions[write++] = exp;
      }
    }
    this.explosions.length = write;
  }

  private advanceSpellFx(dt: number): void {
    if (this.frostWaves.length > 0) {
      let write = 0;
      for (let i = 0; i < this.frostWaves.length; i++) {
        const w = this.frostWaves[i]!;
        w.ageSec += dt;
        const p = Math.min(1, w.ageSec / w.durationSec);
        w.radius = this.config.playerOrbitRadius + (w.maxRadius - this.config.playerOrbitRadius) * (1 - (1 - p) * (1 - p));
        if (w.ageSec < w.durationSec) {
          this.frostWaves[write++] = w;
        }
      }
      this.frostWaves.length = write;
    }

    if (this.lightningBolts.length > 0) {
      let write = 0;
      for (let i = 0; i < this.lightningBolts.length; i++) {
        const bolt = this.lightningBolts[i]!;
        bolt.ageSec += dt;
        if (bolt.ageSec < bolt.durationSec) {
          this.lightningBolts[write++] = bolt;
        }
      }
      this.lightningBolts.length = write;
    }

    if (this.dashGhosts.length > 0) {
      let write = 0;
      for (let i = 0; i < this.dashGhosts.length; i++) {
        const g = this.dashGhosts[i]!;
        g.ageSec += dt;
        if (g.ageSec < g.durationSec) {
          this.dashGhosts[write++] = g;
        }
      }
      this.dashGhosts.length = write;
    }

    if (this.meleeSlashes.length > 0) {
      let write = 0;
      for (let i = 0; i < this.meleeSlashes.length; i++) {
        const s = this.meleeSlashes[i]!;
        s.ageSec += dt;
        if (s.ageSec < s.durationSec) {
          this.meleeSlashes[write++] = s;
        }
      }
      this.meleeSlashes.length = write;
    }

    if (this.skyBeams.length > 0) {
      let write = 0;
      for (let i = 0; i < this.skyBeams.length; i++) {
        const b = this.skyBeams[i]!;
        b.ageSec += dt;
        if (b.ageSec < b.durationSec) {
          this.skyBeams[write++] = b;
        }
      }
      this.skyBeams.length = write;
    }

    if (this.floatingTexts.length > 0) {
      let write = 0;
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i]!;
        ft.ageSec += dt;
        ft.distance += 24 * dt;
        if (ft.ageSec < ft.durationSec) {
          this.floatingTexts[write++] = ft;
        }
      }
      this.floatingTexts.length = write;
    }
  }

  public getPlayerSector(): number {
    return angleToSector(this.player.angle, this.getCurrentBiome().sectors);
  }

  public injectWallForTest(wall: Omit<WallSegment, 'id' | 'passed'>): void {
    this.walls.push({
      ...wall,
      id: this.nextEntityId++,
      passed: false,
    });
  }

  public injectDividerForTest(divider: Omit<RadialDivider, 'id'>): void {
    this.dividers.push({
      ...divider,
      id: this.nextEntityId++,
    });
  }

  public injectCreatureForTest(
    creature: Omit<
      CreatureEntity,
      'id' | 'passed' | 'hp' | 'maxHp' | 'eliteTier' | 'rangedKind' | 'shootCooldown' | 'telegraphSec'
    > &
      Partial<Pick<CreatureEntity, 'hp' | 'maxHp' | 'eliteTier' | 'rangedKind' | 'shootCooldown' | 'telegraphSec'>>,
  ): void {
    const hp = creature.hp ?? 1;
    this.creatures.push({
      ...creature,
      hp,
      maxHp: creature.maxHp ?? hp,
      eliteTier: creature.eliteTier ?? 0,
      rangedKind: creature.rangedKind ?? null,
      shootCooldown: creature.shootCooldown ?? -1,
      telegraphSec: creature.telegraphSec ?? 0,
      id: this.nextEntityId++,
      passed: false,
    });
  }

  public injectEnemyProjectileForTest(proj: Omit<EnemyProjectile, 'id' | 'ageSec'>): void {
    this.enemyProjectiles.push({
      ...proj,
      id: this.nextEntityId++,
      ageSec: 0,
    });
  }

  public clearObstaclesForTest(): void {
    this.walls.length = 0;
    this.dividers.length = 0;
    this.creatures.length = 0;
    this.enemyProjectiles.length = 0;
    this.fireballs.length = 0;
    this.explosions.length = 0;
    this.frostWaves.length = 0;
    this.lightningBolts.length = 0;
    this.dashGhosts.length = 0;
    this.meleeSlashes.length = 0;
    this.hazardZones.length = 0;
    this.alliedMinions.length = 0;
    this.skyBeams.length = 0;
    this.pickups.length = 0;
    this.floatingTexts.length = 0;
    this.whirlwindSec = 0;
    this.whirlwindTickSec = 0;
    this.activeBossMeta = null;
    this.player.invulnSec = 0;
    this.spawnFrontier = Number.POSITIVE_INFINITY;
  }

  /**
   * Zero-allocation read-only state view for the 144fps+ CanvasRenderer hot loop.
   */
  public getReadonlySnapshot(): SimulationSnapshot {
    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
    const isCreatureMode = biome.mode === 'creatures';
    const lastStageStart = biome.stages[biome.stages.length - 1]?.startTimeSec ?? 48;
    const stageProgress = isCreatureMode
      ? Math.max(0, Math.min(1, (this.landscapeElapsedSec % SIEGE_WAVE_DURATION_SEC) / SIEGE_WAVE_DURATION_SEC))
      : Math.max(0, Math.min(1, this.landscapeElapsedSec / Math.max(1, lastStageStart + 12)));

    let nextBiomeProgress = stageProgress;
    if (!isCreatureMode && this.endlessMode) {
      let nextMazeBiome: BiomeDefinition | undefined;
      for (let i = this.biomeIndex + 1; i < this.config.biomes.length; i++) {
        const cand = this.config.biomes[i];
        if (cand && cand.mode !== 'creatures') {
          nextMazeBiome = cand;
          break;
        }
      }
      if (nextMazeBiome) {
        const startOffset = this.config.biomes[this.startBiomeIndex]?.unlockTimeSec ?? 0;
        const prevUnlock = Math.max(0, biome.unlockTimeSec - startOffset);
        const nextUnlock = Math.max(prevUnlock + 1, nextMazeBiome.unlockTimeSec - startOffset);
        nextBiomeProgress = Math.max(0, Math.min(1, (this.elapsedSec - prevUnlock) / (nextUnlock - prevUnlock)));
      }
    }

    const ab = this.abilitiesView;
    ab.fireballCharges = this.fireballCharges;
    ab.maxFireballCharges = this.maxFireballCharges;
    ab.frostNovaCd = this.frostNovaCd;
    ab.frostNovaMaxCd = this.frostNovaMaxCd;
    ab.dashCd = this.dashCd;
    ab.dashMaxCd = this.dashMaxCd;
    ab.lightningCd = this.lightningCd;
    ab.lightningMaxCd = this.lightningMaxCd;
    ab.frostSlowSec = this.frostSlowSec;
    ab.whirlwindSec = this.whirlwindSec;
    ab.activeMinions = this.alliedMinions.length;
    ab.killStreakForCharge = this.killStreakForCharge;
    ab.hasAegisShield = this.hasAegisShield;
    ab.hasPhoenixPact = this.hasPhoenixPact;

    let activeBoss: BossState | null = null;
    if (this.activeBossMeta) {
      for (let i = 0; i < this.creatures.length; i++) {
        const c = this.creatures[i]!;
        if (c.isBoss) {
          this.bossView.id = c.id;
          this.bossView.kind = this.activeBossMeta.kind;
          this.bossView.name = this.activeBossMeta.name;
          this.bossView.title = this.activeBossMeta.title;
          this.bossView.hp = c.hp;
          this.bossView.maxHp = c.maxHp;
          this.bossView.phase = c.hp <= c.maxHp * 0.5 ? 2 : 1;
          activeBoss = this.bossView;
          break;
        }
      }
      if (!activeBoss) {
        this.activeBossMeta = null;
      }
    }

    const snap = this.reusableSnapshot;
    snap.phase = this.phase;
    snap.elapsedSec = this.elapsedSec;
    snap.landscapeElapsedSec = this.landscapeElapsedSec;
    snap.bestTimeSec = this.bestTimeSec;
    snap.wallsCleared = this.wallsCleared;
    snap.kills = this.kills;
    snap.goldEarned = this.goldEarned;
    snap.comboCount = this.comboCount;
    snap.maxCombo = this.maxCombo;
    snap.comboTimerSec = this.comboTimerSec;
    snap.rerollsLeft = this.rerollsLeft;
    snap.ascensionLevel = this.metaModifiers.ascensionLevel;
    snap.bossesSlain = this.bossesSlain;
    snap.critChance = this.critChance;
    snap.fireballCharges = this.fireballCharges;
    snap.maxFireballCharges = this.maxFireballCharges;
    snap.mazeTier = this.mazeTier;
    snap.biomeIndex = this.biomeIndex;
    snap.biome = biome;
    snap.stageIndex = this.stageIndex;
    snap.waveNumber = isCreatureMode ? this.siegeWaveNumber : this.stageIndex + 1;
    snap.siegeTier = isCreatureMode ? this.getSiegeTier() : 1;
    snap.stage = stage;
    snap.previousStage = this.previousStage;
    snap.stageBlend = this.stageBlend;
    snap.stageProgress = stageProgress;
    snap.nextBiomeProgress = nextBiomeProgress;
    snap.worldAngle = this.worldAngle;
    snap.rotationSpeed = this.rotationSpeed * this.rotationDir;
    snap.wallSpeed = this.wallSpeed;
    snap.beatPulse = this.beatPulse;
    snap.screenShake = this.screenShake;
    snap.hitFlash = this.hitFlash;
    snap.boss = activeBoss;
    snap.endlessMode = this.endlessMode;
    snap.seed = this.seed;
    return snap;
  }

  /**
   * Returns a cloned snapshot safe for storing or comparing in tests/UI.
   */
  public getSnapshot(): SimulationSnapshot {
    const view = this.getReadonlySnapshot();
    return {
      ...view,
      abilities: { ...this.abilitiesView },
      boss: view.boss ? { ...view.boss } : null,
      player: {
        ...this.player,
        trail: [...this.player.trail],
      },
      walls: [...this.walls],
      dividers: [...this.dividers],
      creatures: [...this.creatures],
      enemyProjectiles: [...this.enemyProjectiles],
      fireballs: [...this.fireballs],
      explosions: [...this.explosions],
      frostWaves: [...this.frostWaves],
      lightningBolts: [...this.lightningBolts],
      dashGhosts: [...this.dashGhosts],
      meleeSlashes: [...this.meleeSlashes],
      hazardZones: [...this.hazardZones],
      alliedMinions: [...this.alliedMinions],
      skyBeams: [...this.skyBeams],
      pickups: [...this.pickups],
      floatingTexts: [...this.floatingTexts],
      orbitingOrbs: this.orbitingOrbs.map((o) => ({ ...o })),
      pendingBoons: [...this.pendingBoons],
      activeBoons: [...this.activeBoons],
      evolutionsUnlocked: [...this.evolutionsUnlocked],
      speciesSlainThisRun: { ...this.speciesSlainThisRun },
    };
  }
}
