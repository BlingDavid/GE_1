import type { CreatureEntity, CreatureKind, StageDefinition } from '../core/types';
import { SeededRandom } from '../core/prng';
import { TWO_PI, angularDistance, normalizeAngle } from '../math/polar';

export interface CreatureWaveResult {
  creatures: Omit<CreatureEntity, 'id' | 'passed'>[];
  totalDepth: number;
  safeAngle: number;
}

interface CreatureProfile {
  speedMul: number;
  radialHalfSize: number;
  angularHalfWidth: number;
  renderSize: number;
  weaveAmp: number;
  weaveFreq: number;
  baseDrift: number;
}

const CREATURE_PROFILES: Record<CreatureKind, CreatureProfile> = {
  goblin: {
    speedMul: 1.01,
    radialHalfSize: 9.5,
    angularHalfWidth: 0.125,
    renderSize: 28,
    weaveAmp: 0.04,
    weaveFreq: 5.4,
    baseDrift: 0.0,
  },
  skeleton: {
    speedMul: 0.98,
    radialHalfSize: 10.5,
    angularHalfWidth: 0.135,
    renderSize: 30,
    weaveAmp: 0.015,
    weaveFreq: 3.0,
    baseDrift: 0.0,
  },
  orc: {
    speedMul: 0.96,
    radialHalfSize: 12.5,
    angularHalfWidth: 0.155,
    renderSize: 34,
    weaveAmp: 0.012,
    weaveFreq: 2.6,
    baseDrift: 0.0,
  },
  shadow_bat: {
    speedMul: 1.04,
    radialHalfSize: 9.0,
    angularHalfWidth: 0.115,
    renderSize: 27,
    weaveAmp: 0.045,
    weaveFreq: 7.2,
    baseDrift: 0.22,
  },
  dark_knight: {
    speedMul: 1.0,
    radialHalfSize: 12.5,
    angularHalfWidth: 0.155,
    renderSize: 34,
    weaveAmp: 0.0,
    weaveFreq: 0.0,
    baseDrift: 0.0,
  },
  dragon: {
    speedMul: 0.97,
    radialHalfSize: 15.0,
    angularHalfWidth: 0.21,
    renderSize: 48,
    weaveAmp: 0.02,
    weaveFreq: 3.2,
    baseDrift: 0.1,
  },
};

interface StageWaveConfig {
  minCount: number;
  maxCount: number;
  safeHalfArc: number;
  baseSpacing: number;
  roster: readonly CreatureKind[];
  guaranteedDragonCount: number;
}

const STAGE_WAVE_CONFIGS: Record<string, StageWaveConfig> = {
  ms_goblins: {
    minCount: 5,
    maxCount: 6,
    safeHalfArc: 0.80,
    baseSpacing: 142,
    roster: ['goblin', 'goblin', 'goblin', 'goblin', 'shadow_bat'],
    guaranteedDragonCount: 0,
  },
  ms_skeletons: {
    minCount: 6,
    maxCount: 7,
    safeHalfArc: 0.74,
    baseSpacing: 136,
    roster: ['skeleton', 'skeleton', 'skeleton', 'goblin', 'shadow_bat'],
    guaranteedDragonCount: 0,
  },
  ms_orcs: {
    minCount: 6,
    maxCount: 8,
    safeHalfArc: 0.68,
    baseSpacing: 132,
    roster: ['orc', 'orc', 'shadow_bat', 'shadow_bat', 'goblin', 'skeleton'],
    guaranteedDragonCount: 0,
  },
  ms_dark_knights: {
    minCount: 7,
    maxCount: 8,
    safeHalfArc: 0.64,
    baseSpacing: 130,
    roster: ['dark_knight', 'dark_knight', 'dark_knight', 'skeleton', 'shadow_bat', 'orc'],
    guaranteedDragonCount: 0,
  },
  ms_dragons: {
    minCount: 6,
    maxCount: 8,
    safeHalfArc: 0.62,
    baseSpacing: 134,
    roster: ['dragon', 'dark_knight', 'dark_knight', 'shadow_bat', 'orc'],
    guaranteedDragonCount: 2,
  },
};

const DEFAULT_WAVE_CONFIG: StageWaveConfig = STAGE_WAVE_CONFIGS.ms_goblins!;

/**
 * Deterministic 360-degree Creature Siege wave director.
 * Spawns organic packs of goblins, skeletons, orcs, shadow bats, dark knights, and crimson dragons
 * converging from all sides while mathematically guaranteeing a fair, reachable dodge corridor.
 */
export class CreatureWaveDirector {
  private readonly playerOrbitRadius: number;
  private readonly playerAngularSpeed: number;
  private rng: SeededRandom;
  private lastSafeAngle = 0.5;
  private waveCount = 0;

  constructor(options: { playerOrbitRadius: number; playerAngularSpeed: number; seed: number }) {
    this.playerOrbitRadius = options.playerOrbitRadius;
    this.playerAngularSpeed = options.playerAngularSpeed;
    this.rng = new SeededRandom(options.seed);
  }

  public reset(seed: number, initialSafeAngle: number): void {
    this.rng = new SeededRandom(seed);
    this.lastSafeAngle = normalizeAngle(initialSafeAngle);
    this.waveCount = 0;
  }

  public generateNextWave(
    stage: StageDefinition,
    wallSpeed: number,
    startDistance: number,
  ): CreatureWaveResult {
    const cfg = STAGE_WAVE_CONFIGS[stage.id] ?? DEFAULT_WAVE_CONFIG;
    this.waveCount++;

    // Choose next safe pocket within fair angular reach of the previous wave's pocket
    const shiftSign = this.rng.chance(0.5) ? 1 : -1;
    const shiftMag = this.waveCount === 1 ? 0.32 : 0.48 + this.rng.next() * 0.72;
    const nextSafeAngle = normalizeAngle(this.lastSafeAngle + shiftSign * shiftMag);

    // Guarantee wave spacing gives the player comfortable time to orbit to nextSafeAngle
    const travelTimeNeeded = shiftMag / (this.playerAngularSpeed * 0.62);
    const minSolvableSpacing = travelTimeNeeded * wallSpeed + 66;
    const totalDepth = Math.max(cfg.baseSpacing, minSolvableSpacing);

    const count = this.rng.nextInt(cfg.minCount, cfg.maxCount);
    const creatures: Omit<CreatureEntity, 'id' | 'passed'>[] = [];

    // Distribute creature arrival angles across the danger arc outside [nextSafeAngle ± safeHalfArc]
    const dangerSpan = TWO_PI - cfg.safeHalfArc * 2;
    const dangerStart = nextSafeAngle + cfg.safeHalfArc;
    const formationStyle = this.waveCount % 3; // 0: encircling horde, 1: pincer flanks, 2: staggered swarm

    const kinds: CreatureKind[] = [];
    for (let i = 0; i < cfg.guaranteedDragonCount && kinds.length < count; i++) {
      kinds.push('dragon');
    }
    while (kinds.length < count) {
      kinds.push(this.rng.pick(cfg.roster));
    }

    // Shuffle kinds so dragons/knights appear from varied sides
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = this.rng.nextInt(0, i);
      const tmp = kinds[i]!;
      kinds[i] = kinds[j]!;
      kinds[j] = tmp;
    }

    for (let i = 0; i < count; i++) {
      const kind = kinds[i]!;
      const profile = CREATURE_PROFILES[kind];

      // Compute well-spaced arrival angle inside the 360° danger arc
      const slotFrac = (i + 0.5) / count;
      const jitter = (this.rng.next() - 0.5) * (dangerSpan / count) * 0.58;
      let arrivalOffset = slotFrac * dangerSpan + jitter;

      // For pincer waves, cluster slightly closer to the two edges of the escape corridor
      if (formationStyle === 1) {
        const half = dangerSpan * 0.5;
        arrivalOffset =
          i % 2 === 0
            ? Math.min(half * 0.85, (i / Math.max(1, count)) * dangerSpan * 0.8 + 0.12)
            : Math.max(half * 1.15, dangerSpan - (i / Math.max(1, count)) * dangerSpan * 0.8 - 0.12);
      }

      const margin = profile.angularHalfWidth + profile.weaveAmp + 0.06;
      const clampedOffset = Math.max(margin, Math.min(dangerSpan - margin, arrivalOffset));
      const desiredArrivalAngle = normalizeAngle(dangerStart + clampedOffset);

      // Organic radial stagger so creatures charge in packs from all sides instead of rigid circles
      const radialStagger =
        formationStyle === 2
          ? (i % 2 === 0 ? -14 : 20) + (this.rng.next() - 0.5) * 14
          : (this.rng.next() - 0.5) * 30;
      const distance = Math.max(startDistance - 16, startDistance + radialStagger);

      const driftDir = this.rng.chance(0.5) ? 1 : -1;
      const angularDrift = profile.baseDrift > 0 ? driftDir * profile.baseDrift * (0.75 + this.rng.next() * 0.5) : 0;

      // Back-calculate spawn angle so drifting bats/dragons arrive cleanly at desiredArrivalAngle
      // and NEVER accidentally drift into the guaranteed safe pocket!
      const radialToPlayer = Math.max(40, distance - this.playerOrbitRadius);
      const arrivalTimeSec = radialToPlayer / Math.max(60, wallSpeed * profile.speedMul);
      const spawnAngle = normalizeAngle(desiredArrivalAngle - angularDrift * arrivalTimeSec);

      // Avoid tight overlap with already-placed creatures in the same wave
      const overlapsExisting = creatures.some(
        (other) =>
          Math.abs(other.distance - distance) < 18 &&
          angularDistance(other.angle, spawnAngle) < other.angularHalfWidth + profile.angularHalfWidth,
      );
      if (overlapsExisting && i > 2) {
        continue;
      }

      creatures.push({
        kind,
        angle: spawnAngle,
        distance,
        speedMul: profile.speedMul,
        angularDrift,
        weaveAmp: profile.weaveAmp,
        weaveFreq: profile.weaveFreq,
        weavePhase: this.rng.next() * TWO_PI,
        radialHalfSize: profile.radialHalfSize,
        angularHalfWidth: profile.angularHalfWidth,
        renderSize: profile.renderSize,
        stageId: stage.id,
        animTime: this.rng.next() * 4,
      });
    }

    this.lastSafeAngle = nextSafeAngle;
    return {
      creatures,
      totalDepth,
      safeAngle: nextSafeAngle,
    };
  }
}
