export type GamePhase = 'title' | 'playing' | 'boon' | 'paused' | 'gameover';

export type MazeTier = 1 | 2 | 3 | 4;

export type AmbientParticleKind = 'petal' | 'leaf' | 'cloud' | 'sparkle' | 'ember' | 'mist';

export type AdventurerSkin = 'master_wizard' | 'elder_witch';

export type FireballElement = 'red' | 'green';

export type DifficultyLabel = 'Apprentice' | 'Knight' | 'Warden' | 'Sovereign' | 'Siege';

export type BiomeMode = 'maze' | 'creatures';

export type CreatureKind = 'goblin' | 'skeleton' | 'orc' | 'shadow_bat' | 'dark_knight' | 'dragon';

export type BoonId =
  | 'fireball_ammo'
  | 'fireball_blast'
  | 'orbit_speed'
  | 'dash_haste'
  | 'frost_haste'
  | 'frost_radius'
  | 'frost_chill'
  | 'lightning_chains'
  | 'lightning_haste'
  | 'heart_mend'
  | 'heart_vessel'
  | 'aegis';

export interface BoonDefinition {
  id: BoonId;
  name: string;
  tag: string;
  description: string;
  accent: string;
  /** Max stackable ranks for permanent upgrades (use 0 for repeatable instant/ward boons) */
  maxRank: number;
}

export interface AbilityState {
  fireballCharges: number;
  maxFireballCharges: number;
  frostNovaCd: number;
  frostNovaMaxCd: number;
  dashCd: number;
  dashMaxCd: number;
  lightningCd: number;
  lightningMaxCd: number;
  frostSlowSec: number;
  killStreakForCharge: number;
  hasAegisShield: boolean;
}

export interface FrostNovaWave {
  id: number;
  radius: number;
  maxRadius: number;
  ageSec: number;
  durationSec: number;
  element: FireballElement;
}

export interface LightningBolt {
  id: number;
  points: readonly { x: number; y: number }[];
  ageSec: number;
  durationSec: number;
  element: FireballElement;
}

export interface DashAfterimage {
  id: number;
  angle: number;
  ageSec: number;
  durationSec: number;
  element: FireballElement;
}

export interface PixelSpriteDefinition {
  readonly grid: readonly string[];
  readonly palette: Readonly<Record<string, string>>;
}

export interface BiomePalette {
  /** Primary & alternating concentric/radial ground shades */
  groundInner: string;
  groundOuter: string;
  groundAccent: string;
  /** Atmospheric horizon haze tint around the circular rim for depth */
  horizonFog: string;
  /** Circular central sanctuary medallion fill and rim */
  coreFill: string;
  coreRim: string;
  /** Incoming curved wall base, sunlit leading rim, and deep pixel outline */
  wallFace: string;
  wallHighlight: string;
  wallShadow: string;
  /** Radial corridor divider rail color */
  dividerColor: string;
  /** Ambient biome particle primary & secondary colors */
  particleColor: string;
  particleAltColor: string;
  /** HUD / badge accent tint */
  uiAccent: string;
  /** Motion trail sparkle/ribbon color */
  trailColor: string;
}

export interface StageArtDefinition {
  /** 16x16 pixel-art medieval structures, trees, towers, or spires lining curved walls */
  wallProps: readonly PixelSpriteDefinition[];
  /** 10x10 repeating fence post, torch pillar, baluster, or crystal flame for maze dividers */
  dividerPost: PixelSpriteDefinition;
  /** 20x20 animated 2-frame central sanctuary landmark (fountain, crest, altar, brazier) */
  landmarkFrames: readonly [PixelSpriteDefinition, PixelSpriteDefinition];
  /** 7x7 ground scatter props (wildflowers, cobblestones, mushrooms, embers, clouds) */
  groundProps: readonly PixelSpriteDefinition[];
}

export interface StageDefinition {
  id: string;
  name: string;
  subtitle: string;
  /** Seconds elapsed inside this landscape when this stage begins */
  startTimeSec: number;
  /** Speed multiplier relative to landscape baseWallSpeed */
  speedMultiplier: number;
  /** Rotation multiplier relative to landscape baseRotationSpeed */
  rotationMultiplier: number;
  /** Minimum maze complexity tier active in this stage */
  minMazeTier: MazeTier;
  /** Ambient particle motif for this stage */
  ambientParticle: AmbientParticleKind;
  palette: BiomePalette;
  art: StageArtDefinition;
}

export interface BiomeDefinition {
  id: string;
  name: string;
  subtitle: string;
  difficultyRank: 1 | 2 | 3 | 4 | 5;
  difficultyLabel: DifficultyLabel;
  /** 'maze' for classic incoming landscape wall arcs; 'creatures' for 360° monster onslaught */
  mode?: BiomeMode;
  /** Logical circular lane divisions (e.g., 6, 7, 8) */
  sectors: number;
  /** Base inward landscape speed in world units per second */
  baseWallSpeed: number;
  /** Max inward landscape speed cap for this landscape */
  maxWallSpeed: number;
  /** Base world rotation speed in radians/sec */
  baseRotationSpeed: number;
  /** Ring spacing tightness multiplier (lower = denser mazes, guarded by solvability) */
  ringSpacingScale: number;
  /** Rotation reversal interval multiplier (lower = more frequent reversals) */
  reverseIntervalScale: number;
  /** Tempo in BPM used for world pulse and procedural synth beat */
  bpm: number;
  /** Minimum total run seconds before transitioning to this landscape in endless mode */
  unlockTimeSec: number;
  /** Ordered 5-stage medieval narrative progression within this landscape */
  stages: readonly StageDefinition[];
}

export interface EngineConfig {
  /** Radius of the central circular sanctuary medallion (world units) */
  coreRadius: number;
  /** Radius where the sprite adventurer orbits (world units) */
  playerOrbitRadius: number;
  /** Collision half-thickness of the adventurer along radial axis */
  playerRadialHalfSize: number;
  /** Collision half-width of the adventurer in radians */
  playerAngularHalfSize: number;
  /** Adventurer angular speed in radians per second */
  playerAngularSpeed: number;
  /** Outer circular horizon radius where incoming maze arcs spawn */
  spawnRadius: number;
  /** Default wall thickness in world units */
  wallThickness: number;
  /** Fixed simulation timestep in seconds (e.g., 1/240 for 144Hz+ displays) */
  fixedTimestep: number;
  /** Maximum speed multiplier over long endless runs */
  maxSpeedMultiplier: number;
  /** Ordered list of multi-stage medieval landscapes */
  biomes: readonly BiomeDefinition[];
  /** Starting & maximum hearts per run (default 3; 1 hit = 1 heart) */
  maxHp?: number;
  /** Number of fireball ability charges granted per run (default 5) */
  maxFireballCharges?: number;
  /** Optional deterministic PRNG seed */
  seed?: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
}

/**
 * Curved circular arc wall occupying one radial lane at a given distance.
 */
export interface WallSegment {
  id: number;
  /** Lane index in [0, sectorCount - 1] */
  sector: number;
  /** Total lanes of the circular arena when spawned */
  sectorCount: number;
  /** Inner leading edge distance from center (world units) */
  distance: number;
  /** Radial thickness of the wall (world units) */
  thickness: number;
  /** Stage ID at spawn time so incoming walls keep the art of the stage that spawned them */
  stageId: string;
  /** Whether the wall has already been cleared past the player */
  passed: boolean;
}

/**
 * Longitudinal radial divider separating two adjacent circular lanes along a radial span.
 */
export interface RadialDivider {
  id: number;
  /** Lane boundary index in [0, sectorCount - 1] */
  boundaryIndex: number;
  sectorCount: number;
  /** Inner distance from center */
  innerDistance: number;
  /** Outer distance from center */
  outerDistance: number;
  /** Angular half-width of the divider rib */
  halfWidthRad: number;
  /** Stage ID at spawn time for consistent divider post art */
  stageId: string;
}

export type EnemyProjectileKind = 'bone_arrow' | 'shadow_lance' | 'dragon_fire' | 'venom_bolt';

/**
 * Ranged projectile fired inward by siege monsters (Skeleton bone arrows, Dark Knight shadow lances,
 * Crimson Dragon fire orbs, and Shadow Bat venom bolts).
 */
export interface EnemyProjectile {
  id: number;
  kind: EnemyProjectileKind;
  /** World-frame angle locked at release */
  angle: number;
  /** Current radial distance from center (world units) */
  distance: number;
  /** Inward radial speed (world units/sec) */
  speed: number;
  /** Collision radial half-size */
  radialHalfSize: number;
  /** Collision angular half-width (radians) */
  angularHalfWidth: number;
  /** Animation clock */
  ageSec: number;
}

/**
 * Free-roaming medieval creature charging in from any 360° direction around the circular arena.
 */
export interface CreatureEntity {
  id: number;
  kind: CreatureKind;
  /** World-frame angle in [0, 2π) */
  angle: number;
  /** Radial center distance from center (world units) */
  distance: number;
  /** Radial speed multiplier relative to current simulation wallSpeed */
  speedMul: number;
  /** Steady angular curve/swoop speed (radians/sec) */
  angularDrift: number;
  /** Sinusoidal weave amplitude (radians) for lively creature motion */
  weaveAmp: number;
  /** Sinusoidal weave frequency (radians/sec) */
  weaveFreq: number;
  /** Initial weave phase offset */
  weavePhase: number;
  /** Collision radial half-size (world units) */
  radialHalfSize: number;
  /** Collision angular half-width (radians) at player orbit */
  angularHalfWidth: number;
  /** Visual pixel sprite render size (world units) */
  renderSize: number;
  /** Stage ID when spawned */
  stageId: string;
  /** Animation clock accumulator */
  animTime: number;
  /** Current hit points (1 for standard, 2-3 for escalated 5-wave Armored Elites) */
  hp: number;
  /** Maximum hit points */
  maxHp: number;
  /** 0 = standard, 1 = Bloodmoon Elite (Wave 6+), 2+ = Abyssal Champion (Wave 11+) */
  eliteTier: number;
  /** Ranged projectile type this monster can fire, or null if melee-only */
  rangedKind: EnemyProjectileKind | null;
  /** Seconds remaining until starting a ranged shot telegraph (-1 if cannot shoot) */
  shootCooldown: number;
  /** Active wind-up telegraph countdown before releasing ranged projectile (0 when idle) */
  telegraphSec: number;
  /** Whether the creature has already passed the player's orbit */
  passed: boolean;
}

/**
 * Outward-flying wizard fireball projectile that destroys the incoming wall or creature directly ahead.
 */
export interface FireballProjectile {
  id: number;
  /** World-frame angle locked at cast time */
  angle: number;
  /** Current radial distance from center (world units) */
  distance: number;
  /** Outward radial speed (world units/sec) */
  speed: number;
  /** Radial collision half-size */
  radius: number;
  /** Angular collision half-width (radians) */
  angularHalfWidth: number;
  /** Fireball color element ('red' for Master Wizard, 'green' for Elder Witch) */
  element: FireballElement;
  /** Animation phase accumulator */
  ageSec: number;
}

/**
 * Fiery explosion effect left behind where a fireball obliterated a curved wall or creature.
 */
export interface WallExplosion {
  id: number;
  sector: number;
  sectorCount: number;
  innerDistance: number;
  outerDistance: number;
  element: FireballElement;
  ageSec: number;
  durationSec: number;
  /** When set, renders a centered radial burst at this world angle (for slain creatures) */
  centerAngle?: number;
}

export interface MazeChunk {
  name: string;
  tier: MazeTier;
  walls: Omit<WallSegment, 'id' | 'passed'>[];
  dividers: Omit<RadialDivider, 'id'>[];
  /** Radial depth consumed by this chunk before the next chunk spawns */
  totalDepth: number;
  /** Lane index of the guaranteed exit gap at the end of this chunk */
  exitSector: number;
}

export interface PlayerState {
  /** Current angle in [0, 2π) relative to the world frame */
  angle: number;
  /** Current movement direction: -1 (CCW), 0 (idle), +1 (CW) */
  moveDir: -1 | 0 | 1;
  /** Last non-zero facing direction for sprite flipping */
  facing: -1 | 1;
  /** Running / wing-flap animation phase accumulator */
  animTime: number;
  /** Alive flag */
  alive: boolean;
  /** Remaining hearts (1 hit = 1 heart gone) */
  hp: number;
  /** Max hearts (starts at 3, can increase via Heart Vessel upgrade) */
  maxHp: number;
  /** Remaining post-hit or Arcane Dash invulnerability seconds */
  invulnSec: number;
  /** Selected adventurer sprite skin */
  skin: AdventurerSkin;
  /** Ring buffer of recent angles for magic/scarf motion ribbon rendering */
  trail: number[];
}

export type EngineEvent =
  | { type: 'run_started'; biomeId: string; stageId: string; seed: number }
  | { type: 'wall_passed'; count: number }
  | { type: 'fireball_cast'; remainingCharges: number }
  | { type: 'frost_nova_cast'; shatteredCount: number }
  | { type: 'dash_cast'; slainCount: number }
  | { type: 'lightning_cast'; chainedCount: number }
  | { type: 'enemy_shot'; kind: EnemyProjectileKind }
  | { type: 'wall_destroyed'; sector: number; distance: number; remainingCharges: number }
  | { type: 'creature_slain'; kind: CreatureKind; distance: number; remainingCharges: number }
  | { type: 'boon_offered'; options: readonly BoonDefinition[] }
  | { type: 'boon_picked'; boon: BoonDefinition }
  | {
      type: 'stage_changed';
      biomeId: string;
      fromStageId: string;
      toStageId: string;
      stageIndex: number;
      stageName: string;
      waveNumber?: number;
      siegeTier?: number;
    }
  | { type: 'biome_changed'; fromBiomeId: string; toBiomeId: string; elapsedSec: number }
  | { type: 'tier_changed'; tier: MazeTier }
  | { type: 'rotation_reversed'; direction: -1 | 1 }
  | { type: 'beat_pulse'; beatIndex: number }
  | { type: 'shield_broken'; elapsedSec: number }
  | { type: 'player_damaged'; hp: number; maxHp: number; elapsedSec: number }
  | { type: 'player_hit'; elapsedSec: number; biomeId: string; stageId: string };

export interface PerformanceMetrics {
  /** Observed display refresh / requestAnimationFrame FPS */
  fps: number;
  /** Average CPU + Canvas draw execution time per frame (ms) */
  avgFrameWorkMs: number;
  /** 95th-percentile frame work time (ms) */
  p95FrameWorkMs: number;
  /** Theoretical max FPS capacity based on frame work time (1000 / avgFrameWorkMs) */
  capacityFps: number;
  /** Number of rendered walls + dividers + creatures in latest frame */
  activeObstacles: number;
}

export interface SimulationSnapshot {
  phase: GamePhase;
  elapsedSec: number;
  landscapeElapsedSec: number;
  bestTimeSec: number;
  wallsCleared: number;
  kills: number;
  fireballCharges: number;
  maxFireballCharges: number;
  abilities: Readonly<AbilityState>;
  mazeTier: MazeTier;
  biomeIndex: number;
  biome: BiomeDefinition;
  stageIndex: number;
  /** 1-indexed infinite wave counter in Monster Siege (1, 2, 3, ... ∞) or stageIndex+1 in Maze */
  waveNumber: number;
  /** 1-indexed 5-wave escalation era (1 = Waves 1-5, 2 = Waves 6-10 Bloodmoon, 3 = Waves 11-15 Abyssal, ...) */
  siegeTier: number;
  stage: StageDefinition;
  previousStage: StageDefinition;
  /** 0..1 smooth cross-fade blend from previousStage -> stage */
  stageBlend: number;
  /** 0..1 progress through the current wave (30s) or landscape stages */
  stageProgress: number;
  nextBiomeProgress: number;
  worldAngle: number;
  rotationSpeed: number;
  wallSpeed: number;
  beatPulse: number;
  screenShake: number;
  hitFlash: number;
  player: Readonly<PlayerState>;
  walls: readonly WallSegment[];
  dividers: readonly RadialDivider[];
  creatures: readonly CreatureEntity[];
  enemyProjectiles: readonly EnemyProjectile[];
  fireballs: readonly FireballProjectile[];
  explosions: readonly WallExplosion[];
  frostWaves: readonly FrostNovaWave[];
  lightningBolts: readonly LightningBolt[];
  dashGhosts: readonly DashAfterimage[];
  pendingBoons: readonly BoonDefinition[];
  activeBoons: readonly BoonId[];
  endlessMode: boolean;
  seed: number;
}
