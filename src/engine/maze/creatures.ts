import type { CreatureEntity, CreatureKind, StageDefinition } from '../core/types';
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
};

interface StageWaveConfig {
  minCount: number;
  maxCount: number;
  safeHalfArc: number;
  baseSpacing: number;
  vanguardKind: CreatureKind;
  lineKind: CreatureKind;
  flankKind: CreatureKind;
  roster: readonly CreatureKind[];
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
    flankKind: 'shadow_bat',
    roster: ['goblin', 'goblin', 'goblin', 'goblin', 'shadow_bat'],
    guaranteedDragonCount: 0,
  },
  ms_skeletons: {
    minCount: 6,
    maxCount: 7,
    safeHalfArc: 0.74,
    baseSpacing: 136,
    vanguardKind: 'skeleton',
    lineKind: 'skeleton',
    flankKind: 'goblin',
    roster: ['skeleton', 'skeleton', 'skeleton', 'goblin', 'shadow_bat'],
    guaranteedDragonCount: 0,
  },
  ms_orcs: {
    minCount: 6,
    maxCount: 8,
    safeHalfArc: 0.68,
    baseSpacing: 132,
    vanguardKind: 'orc',
    lineKind: 'orc',
    flankKind: 'shadow_bat',
    roster: ['orc', 'orc', 'shadow_bat', 'shadow_bat', 'goblin', 'skeleton'],
    guaranteedDragonCount: 0,
  },
  ms_dark_knights: {
    minCount: 7,
    maxCount: 8,
    safeHalfArc: 0.64,
    baseSpacing: 130,
    vanguardKind: 'dark_knight',
    lineKind: 'dark_knight',
    flankKind: 'skeleton',
    roster: ['dark_knight', 'dark_knight', 'dark_knight', 'skeleton', 'shadow_bat', 'orc'],
    guaranteedDragonCount: 0,
  },
  ms_dragons: {
    minCount: 6,
    maxCount: 8,
    safeHalfArc: 0.62,
    baseSpacing: 134,
    vanguardKind: 'dragon',
    lineKind: 'dark_knight',
    flankKind: 'dragon',
    roster: ['dragon', 'dark_knight', 'dark_knight', 'shadow_bat', 'orc'],
    guaranteedDragonCount: 2,
  },
};

const DEFAULT_WAVE_CONFIG: StageWaveConfig = STAGE_WAVE_CONFIGS.ms_goblins!;

/**
 * Deterministic 360-degree Creature Siege tactical wave director.
 * Orchestrates 6 unmistakable medieval battle formations (unison phalanx lines,
 * single-file charge columns, V-spearhead wedges, twin pincer claws, spiral sweeps,
 * and 4-point cardinal cross assaults) while mathematically guaranteeing a fair escape lane.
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
  ): CreatureWaveResult {
    const cfg = STAGE_WAVE_CONFIGS[stage.id] ?? DEFAULT_WAVE_CONFIG;
    this.waveCount++;

    const formation = this.pickFormation();
    this.lastFormation = formation;

    // Choose next safe pocket within fair angular reach of the previous wave's pocket
    const shiftSign = this.rng.chance(0.5) ? 1 : -1;
    const shiftMag = this.waveCount === 1 ? 0.30 : 0.46 + this.rng.next() * 0.68;
    const nextSafeAngle = normalizeAngle(this.lastSafeAngle + shiftSign * shiftMag);

    const dangerSpan = TWO_PI - cfg.safeHalfArc * 2;
    const dangerStart = nextSafeAngle + cfg.safeHalfArc;
    const oppositeAngle = normalizeAngle(nextSafeAngle + Math.PI);
    const creatures: Omit<CreatureEntity, 'id' | 'passed'>[] = [];
    let maxExtraDepth = 0;

    // Helper that enforces the guaranteed safe corridor and prevents cramped overlap
    const pushUnit = (
      kind: CreatureKind,
      angle: number,
      extraDist: number,
      speedMul: number,
      syncAnimTime: number,
      allowOverlap = false,
    ): boolean => {
      const profile = CREATURE_PROFILES[kind];
      const normAngle = normalizeAngle(angle);
      const minSafeClearance = cfg.safeHalfArc + profile.angularHalfWidth + 0.04;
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

      creatures.push({
        kind,
        angle: normAngle,
        distance,
        speedMul,
        angularDrift: 0,
        weaveAmp: 0,
        weaveFreq: 0,
        weavePhase: 0,
        radialHalfSize: profile.radialHalfSize,
        angularHalfWidth: profile.angularHalfWidth,
        renderSize: profile.renderSize,
        stageId: stage.id,
        animTime: syncAnimTime,
      });
      return true;
    };

    const count = this.rng.nextInt(cfg.minCount, cfg.maxCount);
    const unisonSpeed = CREATURE_PROFILES[cfg.lineKind].speedMul;

    if (formation === 'phalanx_line') {
      // 1. UNISON PHALANX LINE: shoulder-to-shoulder firing line marching in lockstep unison
      const lineCount = Math.max(5, Math.min(8, count));
      const margin = 0.24;
      const usableSpan = Math.max(0.4, dangerSpan - margin * 2);
      for (let i = 0; i < lineCount; i++) {
        const frac = lineCount === 1 ? 0.5 : i / (lineCount - 1);
        const angle = dangerStart + margin + frac * usableSpan;
        const isDragonSlot =
          cfg.guaranteedDragonCount > 0 &&
          (i === Math.floor(lineCount * 0.3) || i === Math.floor(lineCount * 0.7));
        const kind: CreatureKind = isDragonSlot ? 'dragon' : cfg.lineKind;
        pushUnit(kind, angle, 0, unisonSpeed, 0);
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
        const colKind: CreatureKind =
          cfg.guaranteedDragonCount > 0 && c < cfg.guaranteedDragonCount
            ? 'dragon'
            : c % 2 === 0
              ? cfg.lineKind
              : cfg.flankKind;
        for (let rank = 0; rank < depthPerCol; rank++) {
          const unitKind = rank === 0 ? (cfg.guaranteedDragonCount > 0 ? 'dragon' : cfg.vanguardKind) : colKind;
          pushUnit(unitKind, colAngle, rank * radialStep, unisonSpeed, 0, true);
        }
      }
    } else if (formation === 'spear_wedge') {
      // 3. V-FORMATION SPEARHEAD WEDGE: vanguard captain at the front tip with symmetric diagonal wings
      const wingPairs = Math.max(2, Math.min(3, Math.floor((count - 1) / 2)));
      const angleStep = Math.min(0.38, (dangerSpan * 0.42) / Math.max(1, wingPairs));
      const radialStep = 24;

      // Tip of the arrowhead
      pushUnit(cfg.vanguardKind, oppositeAngle, 0, unisonSpeed, 0);
      for (let w = 1; w <= wingPairs; w++) {
        const wingKind: CreatureKind =
          cfg.guaranteedDragonCount > 1 && w === 1
            ? 'dragon'
            : w === wingPairs
              ? cfg.flankKind
              : cfg.lineKind;
        pushUnit(wingKind, oppositeAngle - w * angleStep, w * radialStep, unisonSpeed, 0);
        pushUnit(wingKind, oppositeAngle + w * angleStep, w * radialStep, unisonSpeed, 0);
      }
    } else if (formation === 'pincer_claws') {
      // 4. TWIN PINCER CLAWS: two tight synchronized strike squads squeezing from left & right flanks
      const perClaw = Math.max(3, Math.min(4, Math.ceil(count / 2)));
      const clawSpacing = 0.28;
      const edgePad = 0.22;

      for (let i = 0; i < perClaw; i++) {
        const kindLeft: CreatureKind =
          cfg.guaranteedDragonCount > 0 && i === 0 ? 'dragon' : i % 2 === 0 ? cfg.lineKind : cfg.flankKind;
        const kindRight: CreatureKind =
          cfg.guaranteedDragonCount > 1 && i === 0 ? 'dragon' : i % 2 === 0 ? cfg.lineKind : cfg.flankKind;
        // Slight backward echelon on outer claw members creates an unmistakable curved pincer jaw
        const clawDepth = i * 12;
        pushUnit(kindLeft, dangerStart + edgePad + i * clawSpacing, clawDepth, unisonSpeed, 0);
        pushUnit(kindRight, dangerStart + dangerSpan - edgePad - i * clawSpacing, clawDepth, unisonSpeed, 0);
      }
    } else if (formation === 'spiral_sweep') {
      // 5. SWEEPING SPIRAL STAIRCASE: continuous diagonal staircase forcing smooth circular orbiting
      const sweepCount = Math.max(5, Math.min(7, count));
      const clockwise = this.rng.chance(0.5);
      const margin = 0.24;
      const usableSpan = Math.max(0.4, dangerSpan - margin * 2);
      const radialStep = 17;

      for (let i = 0; i < sweepCount; i++) {
        const frac = sweepCount === 1 ? 0.5 : i / (sweepCount - 1);
        const offset = clockwise ? frac * usableSpan : (1 - frac) * usableSpan;
        const angle = dangerStart + margin + offset;
        const kind: CreatureKind =
          cfg.guaranteedDragonCount > 0 && (i === 0 || i === sweepCount - 1)
            ? 'dragon'
            : i % 3 === 2
              ? cfg.flankKind
              : cfg.lineKind;
        pushUnit(kind, angle, i * radialStep, unisonSpeed, i * 0.08);
      }
    } else {
      // 6. CARDINAL CROSS ASSAULT: 4 synchronized vanguard pairs converging from 4 distinct directions
      const margin = 0.24;
      const usableSpan = Math.max(0.6, dangerSpan - margin * 2);
      const armFracs = [0, 0.34, 0.66, 1];
      for (let arm = 0; arm < armFracs.length; arm++) {
        const armAngle = normalizeAngle(dangerStart + margin + armFracs[arm]! * usableSpan);
        const leadKind: CreatureKind =
          cfg.guaranteedDragonCount > 0 && arm < cfg.guaranteedDragonCount ? 'dragon' : cfg.vanguardKind;
        // Front vanguard + close tail wingman marching in unison
        const placedLead = pushUnit(leadKind, armAngle, 0, unisonSpeed, 0);
        if (placedLead) {
          pushUnit(cfg.flankKind, armAngle, 28, unisonSpeed, 0, true);
        }
      }
    }

    // Guarantee wave spacing gives the player comfortable time to orbit to nextSafeAngle
    // AND clears the full radial depth of multi-rank formations (columns, wedges, spirals)
    const travelTimeNeeded = shiftMag / (this.playerAngularSpeed * 0.62);
    const minSolvableSpacing = travelTimeNeeded * wallSpeed + 66;
    const totalDepth = maxExtraDepth + Math.max(cfg.baseSpacing, minSolvableSpacing);

    this.lastSafeAngle = nextSafeAngle;
    return {
      creatures,
      totalDepth,
      safeAngle: nextSafeAngle,
      formation,
    };
  }
}
