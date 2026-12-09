import type {
  AdventurerSkin,
  BiomeDefinition,
  CreatureEntity,
  EngineConfig,
  EngineEvent,
  FireballProjectile,
  GamePhase,
  InputState,
  MazeTier,
  PlayerState,
  RadialDivider,
  SimulationSnapshot,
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
import { CreatureWaveDirector } from '../maze/creatures';
import { MazeDirector, resolveEffectiveMazeTier } from '../maze/generator';

export type EngineEventListener = (event: EngineEvent) => void;

const DEFAULT_TRAIL_LENGTH = 10;
const STAGE_CROSSFADE_SEC = 2.2;
const DEFAULT_MAX_FIREBALL_CHARGES = 5;
const FIREBALL_COOLDOWN_SEC = 0.16;
const FIREBALL_SPEED = 560;
const FIREBALL_RADIUS = 11;
const FIREBALL_ANGULAR_HALF_WIDTH = 0.085;
const WALL_EXPLOSION_DURATION_SEC = 0.52;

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
  private readonly maxFireballCharges: number;
  private fireballCharges: number;
  private fireballCooldownSec = 0;

  private player: PlayerState = {
    angle: Math.PI / 6,
    moveDir: 0,
    facing: 1,
    animTime: 0,
    alive: true,
    skin: 'master_wizard',
    trail: Array.from({ length: DEFAULT_TRAIL_LENGTH }, () => Math.PI / 6),
  };

  private walls: WallSegment[] = [];
  private dividers: RadialDivider[] = [];
  private creatures: CreatureEntity[] = [];
  private fireballs: FireballProjectile[] = [];
  private explosions: WallExplosion[] = [];

  /** Reusable snapshot container to prevent per-frame object allocations at 144fps+ */
  private readonly reusableSnapshot: SimulationSnapshot;

  constructor(config: EngineConfig) {
    validateConfig(config);
    this.config = config;
    this.maxFireballCharges = Math.max(0, Math.floor(config.maxFireballCharges ?? DEFAULT_MAX_FIREBALL_CHARGES));
    this.fireballCharges = this.maxFireballCharges;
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
      fireballCharges: this.fireballCharges,
      maxFireballCharges: this.maxFireballCharges,
      mazeTier: 1,
      biomeIndex: 0,
      biome: initialBiome,
      stageIndex: 0,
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
      walls: this.walls,
      dividers: this.dividers,
      creatures: this.creatures,
      fireballs: this.fireballs,
      explosions: this.explosions,
      endlessMode: true,
      seed: this.seed,
    };

    this.syncBiomeDynamics();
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

  public startRun(seed?: number): void {
    this.seed = seed ?? (this.config.seed ?? Math.floor(Date.now() % 2147483647));
    this.rng = new SeededRandom(this.seed);
    this.biomeIndex = this.startBiomeIndex;
    this.stageIndex = 0;
    this.elapsedSec = 0;
    this.landscapeElapsedSec = 0;
    this.wallsCleared = 0;

    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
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
    this.fireballs.length = 0;
    this.explosions.length = 0;
    this.fireballCharges = this.maxFireballCharges;
    this.fireballCooldownSec = 0;
    this.nextEntityId = 1;

    const initialAngle = getSectorArc(0, biome.sectors).center;
    this.player.angle = initialAngle;
    this.player.moveDir = 0;
    this.player.facing = 1;
    this.player.animTime = 0;
    this.player.alive = true;
    this.player.skin = this.selectedSkin;
    for (let i = 0; i < DEFAULT_TRAIL_LENGTH; i++) {
      this.player.trail[i] = initialAngle;
    }

    this.mazeDirector.reset(this.seed ^ 0x51f15e, 0);
    this.creatureDirector.reset(this.seed ^ 0x2c9e1f, initialAngle);
    this.syncBiomeDynamics();

    // Give the player a crisp visual runway from the circular horizon
    this.spawnFrontier = this.config.spawnRadius * 0.94;
    this.fillSpawnQueue();

    this.phase = 'playing';
    this.emit({ type: 'run_started', biomeId: biome.id, stageId: stage.id, seed: this.seed });
  }

  /**
   * Fires a wizard fireball straight outward from the wizard's current angle,
   * destroying the incoming wall or creature ahead in flames so the wizard can pass through.
   * Returns true if a charge was consumed and a fireball was cast.
   */
  public castFireball(): boolean {
    if (this.phase !== 'playing' || !this.player.alive) {
      return false;
    }
    if (this.fireballCharges <= 0 || this.fireballCooldownSec > 0) {
      return false;
    }

    this.fireballCharges--;
    this.fireballCooldownSec = FIREBALL_COOLDOWN_SEC;

    this.fireballs.push({
      id: this.nextEntityId++,
      angle: this.player.angle,
      distance: this.config.playerOrbitRadius + this.config.playerRadialHalfSize * 0.6,
      speed: FIREBALL_SPEED,
      radius: FIREBALL_RADIUS,
      angularHalfWidth: FIREBALL_ANGULAR_HALF_WIDTH,
      element: this.player.skin === 'elder_witch' ? 'green' : 'red',
      ageSec: 0,
    });

    this.emit({ type: 'fireball_cast', remainingCharges: this.fireballCharges });
    return true;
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
    this.fireballs.length = 0;
    this.explosions.length = 0;
    this.fireballCharges = this.maxFireballCharges;
    this.fireballCooldownSec = 0;
    this.biomeIndex = this.startBiomeIndex;
    this.stageIndex = 0;
    const stage = this.getCurrentStage();
    this.previousStage = stage;
    this.stageBlend = 1;
    this.syncBiomeDynamics();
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
      // Keep fading out fiery explosions smoothly if hit happened mid-explosion
      this.advanceExplosions(dt, 0);
      return;
    }

    this.elapsedSec += dt;
    this.landscapeElapsedSec += dt;
    if (this.elapsedSec > this.bestTimeSec) {
      this.bestTimeSec = this.elapsedSec;
    }

    // 1. Update 5-stage progression within current landscape + endless landscape transitions
    this.updateProgression();
    this.syncBiomeDynamics();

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

    // 4. Advance wizard fireballs outward & blow up hit walls/creatures BEFORE lethal player collision
    const deltaR = this.wallSpeed * dt;
    this.advanceFireballs(dt);
    this.advanceExplosions(dt, deltaR * 0.55);

    // 5. Advance curved walls, dividers & creatures inward, check collision, compact arrays in-place
    this.spawnFrontier -= deltaR;
    this.advanceObstaclesAndCollide(dt, deltaR);

    // 6. Refill upcoming maze chunks or creature waves up to circular horizon
    if (this.phase === 'playing') {
      this.fillSpawnQueue();
    }
  }

  private updateProgression(): void {
    // A) Check Endless Landscape transition first
    if (this.endlessMode) {
      const startOffset = this.config.biomes[this.startBiomeIndex]?.unlockTimeSec ?? 0;
      const effectiveTime = this.elapsedSec + startOffset;

      let targetBiomeIndex = this.biomeIndex;
      for (let i = this.biomeIndex + 1; i < this.config.biomes.length; i++) {
        const candidate = this.config.biomes[i]!;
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

    // B) Advance through the 5 medieval stages inside the current landscape
    const biome = this.getCurrentBiome();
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

      // Progression reward: advancing to a new medieval stage restores +1 Fireball charge (up to max)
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
    const timeRamp = 1 + Math.min(this.config.maxSpeedMultiplier - 1, this.elapsedSec * 0.0075);
    const desiredWallSpeed = biome.baseWallSpeed * stage.speedMultiplier * timeRamp;
    this.wallSpeed = Math.min(biome.maxWallSpeed, desiredWallSpeed);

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
    const desiredDelta = dir * this.config.playerAngularSpeed * dt;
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

  private advanceObstaclesAndCollide(dt: number, deltaR: number): void {
    const playerMinR = this.config.playerOrbitRadius - this.config.playerRadialHalfSize;
    const playerMaxR = this.config.playerOrbitRadius + this.config.playerRadialHalfSize;
    const hitAngleHalf = this.config.playerAngularHalfSize * 0.92;
    const pruneThreshold = this.config.coreRadius * 0.4;

    let hit = false;
    let newlyCleared = 0;

    // Advance and compact walls in-place (zero allocation!)
    let wallWrite = 0;
    for (let i = 0; i < this.walls.length; i++) {
      const wall = this.walls[i]!;
      wall.distance -= deltaR;
      const wallInner = wall.distance;
      const wallOuter = wall.distance + wall.thickness;

      if (wallInner <= playerMaxR && wallOuter >= playerMinR) {
        if (angleOverlapsSector(this.player.angle, hitAngleHalf, wall.sector, wall.sectorCount)) {
          hit = true;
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

    // Advance and compact 360° charging creatures in-place (zero allocation!)
    let creatureWrite = 0;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i]!;
      c.distance -= deltaR * c.speedMul;
      c.animTime += dt;

      const weaveVel =
        c.weaveAmp > 0 && c.weaveFreq > 0
          ? Math.cos(c.animTime * c.weaveFreq + c.weavePhase) * c.weaveAmp * c.weaveFreq
          : 0;
      if (c.angularDrift !== 0 || weaveVel !== 0) {
        c.angle = normalizeAngle(c.angle + (c.angularDrift + weaveVel) * dt);
      }

      const cInner = c.distance - c.radialHalfSize;
      const cOuter = c.distance + c.radialHalfSize;
      if (cInner <= playerMaxR && cOuter >= playerMinR) {
        if (angularDistance(this.player.angle, c.angle) <= c.angularHalfWidth + hitAngleHalf) {
          hit = true;
        }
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

    if (newlyCleared > 0) {
      this.wallsCleared += newlyCleared;
      this.emit({ type: 'wall_passed', count: this.wallsCleared });
    }

    if (hit) {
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
  }

  private fillSpawnQueue(): void {
    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
    const horizon = this.config.spawnRadius * 1.42;
    let safetyGuard = 0;

    while (this.spawnFrontier < horizon && safetyGuard < 12) {
      const startDist = Math.max(this.config.spawnRadius, this.spawnFrontier);

      if (biome.mode === 'creatures') {
        const wave = this.creatureDirector.generateNextWave(stage, this.wallSpeed, startDist);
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
    let fbWrite = 0;

    for (let i = 0; i < this.fireballs.length; i++) {
      const fb = this.fireballs[i]!;
      fb.distance += fb.speed * dt;
      fb.ageSec += dt;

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

      // 2. Check impact against active 360° siege creatures
      let hitCreatureIndex = -1;
      let closestCreatureDist = Number.POSITIVE_INFINITY;

      for (let cIdx = 0; cIdx < this.creatures.length; cIdx++) {
        const c = this.creatures[cIdx]!;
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

        // Destroy hit creature + any huddled pack mates inside tight fireball splash radius
        let writeC = 0;
        for (let cIdx = 0; cIdx < this.creatures.length; cIdx++) {
          const c = this.creatures[cIdx]!;
          const isSplashHit =
            cIdx === hitCreatureIndex ||
            (Math.abs(c.distance - blastDist) <= 34 && angularDistance(c.angle, blastAngle) <= 0.3);
          if (isSplashHit) {
            this.wallsCleared++;
            this.explosions.push({
              id: this.nextEntityId++,
              sector: 0,
              sectorCount: 8,
              innerDistance: Math.max(this.config.coreRadius * 0.6, c.distance - c.radialHalfSize * 1.15),
              outerDistance: c.distance + c.radialHalfSize * 1.15,
              centerAngle: c.angle,
              element: fb.element,
              ageSec: 0,
              durationSec: WALL_EXPLOSION_DURATION_SEC,
            });
          } else {
            this.creatures[writeC++] = c;
          }
        }
        this.creatures.length = writeC;

        this.screenShake = Math.max(this.screenShake, 0.36);
        this.emit({
          type: 'creature_slain',
          kind: primary.kind,
          distance: blastDist,
          remainingCharges: this.fireballCharges,
        });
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

      if (fb.distance < maxHorizon) {
        this.fireballs[fbWrite++] = fb;
      }
    }

    this.fireballs.length = fbWrite;
  }

  private advanceExplosions(dt: number, inwardDrift: number): void {
    if (this.explosions.length === 0) return;

    let write = 0;
    for (let i = 0; i < this.explosions.length; i++) {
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

  public injectCreatureForTest(creature: Omit<CreatureEntity, 'id' | 'passed'>): void {
    this.creatures.push({
      ...creature,
      id: this.nextEntityId++,
      passed: false,
    });
  }

  public clearObstaclesForTest(): void {
    this.walls.length = 0;
    this.dividers.length = 0;
    this.creatures.length = 0;
    this.fireballs.length = 0;
    this.explosions.length = 0;
    this.spawnFrontier = Number.POSITIVE_INFINITY;
  }

  /**
   * Zero-allocation read-only state view for the 144fps+ CanvasRenderer hot loop.
   */
  public getReadonlySnapshot(): SimulationSnapshot {
    const biome = this.getCurrentBiome();
    const stage = this.getCurrentStage();
    const lastStageStart = biome.stages[biome.stages.length - 1]?.startTimeSec ?? 48;
    const stageProgress = Math.max(0, Math.min(1, this.landscapeElapsedSec / Math.max(1, lastStageStart + 12)));

    let nextBiomeProgress = stageProgress;
    if (this.endlessMode && this.biomeIndex < this.config.biomes.length - 1) {
      const nextBiome = this.config.biomes[this.biomeIndex + 1]!;
      const startOffset = this.config.biomes[this.startBiomeIndex]?.unlockTimeSec ?? 0;
      const prevUnlock = Math.max(0, biome.unlockTimeSec - startOffset);
      const nextUnlock = Math.max(prevUnlock + 1, nextBiome.unlockTimeSec - startOffset);
      nextBiomeProgress = Math.max(0, Math.min(1, (this.elapsedSec - prevUnlock) / (nextUnlock - prevUnlock)));
    }

    const snap = this.reusableSnapshot;
    snap.phase = this.phase;
    snap.elapsedSec = this.elapsedSec;
    snap.landscapeElapsedSec = this.landscapeElapsedSec;
    snap.bestTimeSec = this.bestTimeSec;
    snap.wallsCleared = this.wallsCleared;
    snap.fireballCharges = this.fireballCharges;
    snap.maxFireballCharges = this.maxFireballCharges;
    snap.mazeTier = this.mazeTier;
    snap.biomeIndex = this.biomeIndex;
    snap.biome = biome;
    snap.stageIndex = this.stageIndex;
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
      player: {
        ...this.player,
        trail: [...this.player.trail],
      },
      walls: [...this.walls],
      dividers: [...this.dividers],
      creatures: [...this.creatures],
      fireballs: [...this.fireballs],
      explosions: [...this.explosions],
    };
  }
}
