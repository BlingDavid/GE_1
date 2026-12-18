import type {
  EngineConfig,
  InputState,
  RadialDivider,
  SimulationSnapshot,
  WallSegment,
} from '../core/types';
import { TWO_PI, angularDistance, getSectorArc, normalizeAngle, shortestAngleDelta } from '../math/polar';

const AUTOPILOT_DEADZONE_RAD = 0.035;
const MAX_LOOKAHEAD_RINGS = 4;
const EPSILON = 1e-4;
const CREATURE_CANDIDATE_COUNT = 48;

interface PredictedCreature {
  angleAtArrive: number;
  tArrive: number;
  tClear: number;
  halfPad: number;
  currentAngle: number;
}

function isTransitPathSafe(
  fromAngle: number,
  dir: -1 | 1,
  travelDist: number,
  angularSpeed: number,
  threats: readonly PredictedCreature[],
): boolean {
  if (travelDist <= EPSILON) return true;
  for (let i = 0; i < threats.length; i++) {
    const t = threats[i]!;
    if (t.tArrive > travelDist / angularSpeed + 0.08) continue;
    const distToThreat =
      dir === 1
        ? normalizeAngle(t.currentAngle - fromAngle)
        : normalizeAngle(fromAngle - t.currentAngle);
    if (distToThreat <= travelDist + t.halfPad * 0.7) {
      const tPass = distToThreat / angularSpeed;
      if (tPass >= t.tArrive - 0.07 && tPass <= t.tClear + 0.05) {
        return false;
      }
    }
  }
  return true;
}

function computeCreatureAutopilotInput(
  snapshot: SimulationSnapshot,
  config: EngineConfig,
): InputState {
  const playerMinR = config.playerOrbitRadius - config.playerRadialHalfSize;
  const playerMaxR = config.playerOrbitRadius + config.playerRadialHalfSize;
  const wallSpeed = Math.max(1, snapshot.wallSpeed);
  const playerAngle = snapshot.player.angle;
  const creatures = snapshot.creatures;

  const chillFactor = snapshot.abilities.frostSlowSec > 0 ? 0.45 : 1;
  const threats: PredictedCreature[] = [];
  for (let i = 0; i < creatures.length; i++) {
    const c = creatures[i]!;
    // Orbiting Siege Bosses hold at mid-range (~215u) and fire projectiles instead of colliding into orbit
    if (c.isBoss && c.distance > 180) continue;
    const cInner = c.distance - c.radialHalfSize;
    const cOuter = c.distance + c.radialHalfSize;
    if (cOuter < playerMinR - 2 || cInner > config.spawnRadius * 1.05) continue;

    const speed = Math.max(1, wallSpeed * c.speedMul * chillFactor);
    const tArrive = Math.max(0, (cInner - playerMaxR) / speed);
    if (tArrive > 1.45) continue;

    const tClear = Math.max(0, (cOuter - playerMinR) / speed);
    threats.push({
      currentAngle: c.angle,
      angleAtArrive: normalizeAngle(c.angle + c.angularDrift * tArrive),
      tArrive,
      tClear,
      halfPad: c.angularHalfWidth + c.weaveAmp + config.playerAngularHalfSize + 0.07,
    });
  }

  const enemyProjectiles = snapshot.enemyProjectiles;
  for (let i = 0; i < enemyProjectiles.length; i++) {
    const p = enemyProjectiles[i]!;
    const pInner = p.distance - p.radialHalfSize;
    const pOuter = p.distance + p.radialHalfSize;
    if (pOuter < playerMinR - 2 || pInner > config.spawnRadius * 1.05) continue;

    const speed = Math.max(1, p.speed * chillFactor);
    const tArrive = Math.max(0, (pInner - playerMaxR) / speed);
    if (tArrive > 1.45) continue;

    const tClear = Math.max(0, (pOuter - playerMinR) / speed);
    threats.push({
      currentAngle: p.angle,
      angleAtArrive: p.angle,
      tArrive,
      tClear,
      halfPad: p.angularHalfWidth + config.playerAngularHalfSize + 0.085,
    });
  }

  if (threats.length === 0) {
    return { left: false, right: false };
  }

  let bestScore = Number.NEGATIVE_INFINITY;
  let bestDir: -1 | 0 | 1 = 0;
  let bestDist = 0;

  for (let k = 0; k < CREATURE_CANDIDATE_COUNT; k++) {
    const candAngle = (k / CREATURE_CANDIDATE_COUNT) * TWO_PI;
    const cwDist = normalizeAngle(candAngle - playerAngle);
    const ccwDist = normalizeAngle(playerAngle - candAngle);
    const cwOk = isTransitPathSafe(playerAngle, 1, cwDist, config.playerAngularSpeed, threats);
    const ccwOk = isTransitPathSafe(playerAngle, -1, ccwDist, config.playerAngularSpeed, threats);

    let dir: -1 | 0 | 1 = 0;
    let travelDist = 0;
    let blocked = false;
    if (cwDist <= EPSILON || ccwDist <= EPSILON) {
      dir = 0;
      travelDist = 0;
    } else if (cwOk && ccwOk) {
      if (cwDist <= ccwDist) { dir = 1; travelDist = cwDist; }
      else { dir = -1; travelDist = ccwDist; }
    } else if (cwOk) {
      dir = 1; travelDist = cwDist;
    } else if (ccwOk) {
      dir = -1; travelDist = ccwDist;
    } else {
      blocked = true;
      if (cwDist <= ccwDist) { dir = 1; travelDist = cwDist; }
      else { dir = -1; travelDist = ccwDist; }
    }

    const travelTime = travelDist / config.playerAngularSpeed;
    let score = blocked ? -900 : 0;
    score -= travelDist * 1.25;

    for (let i = 0; i < threats.length; i++) {
      const t = threats[i]!;
      const angDist = angularDistance(candAngle, t.angleAtArrive);
      const urgency = 1 / (0.14 + t.tArrive);

      if (angDist < t.halfPad) {
        score -= (t.halfPad - angDist) * 180 * urgency + (t.tArrive < 0.65 ? 360 : 75);
      } else {
        score += Math.min(0.45, angDist - t.halfPad) * 16 * urgency;
      }

      if (t.tArrive < 0.55 && travelTime > t.tArrive + 0.03 && angDist < t.halfPad + 0.14) {
        score -= 180;
      }
      if (t.tArrive === 0 && t.tClear > 0 && angDist >= t.halfPad) {
        score += 45;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
      bestDist = travelDist;
    }
  }

  if (bestDir === 0 || bestDist <= AUTOPILOT_DEADZONE_RAD) {
    return { left: false, right: false };
  }
  const delta = shortestAngleDelta(playerAngle, normalizeAngle(playerAngle + bestDir * bestDist));
  if (Math.abs(delta) <= AUTOPILOT_DEADZONE_RAD) {
    return { left: false, right: false };
  }
  return bestDir < 0 ? { left: true, right: false } : { left: false, right: true };
}

interface IncomingRing {
  distance: number;
  outerDistance: number;
  sectorCount: number;
  walls: WallSegment[];
  openSectors: number[];
}

interface DirectionalPath {
  blocked: boolean;
  dir: -1 | 0 | 1;
  distance: number;
}

function clusterIncomingRings(
  walls: readonly WallSegment[],
  minOuterEdge: number,
  clusterTolerance: number,
): IncomingRing[] {
  const incoming: WallSegment[] = [];
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i]!;
    if (w.distance + w.thickness > minOuterEdge) {
      incoming.push(w);
    }
  }

  if (incoming.length === 0) {
    return [];
  }

  incoming.sort((a, b) => a.distance - b.distance);

  const rings: IncomingRing[] = [];
  let current: IncomingRing | null = null;

  for (let i = 0; i < incoming.length; i++) {
    const wall = incoming[i]!;
    const wallOuter = wall.distance + wall.thickness;

    if (
      current === null ||
      wall.sectorCount !== current.sectorCount ||
      wall.distance - current.distance > clusterTolerance
    ) {
      if (rings.length >= MAX_LOOKAHEAD_RINGS) {
        break;
      }
      current = {
        distance: wall.distance,
        outerDistance: wallOuter,
        sectorCount: wall.sectorCount,
        walls: [wall],
        openSectors: [],
      };
      rings.push(current);
    } else {
      current.walls.push(wall);
      if (wallOuter > current.outerDistance) {
        current.outerDistance = wallOuter;
      }
    }
  }

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]!;
    const occupied = new Uint8Array(ring.sectorCount);
    for (let i = 0; i < ring.walls.length; i++) {
      const s = ring.walls[i]!.sector;
      if (s >= 0 && s < ring.sectorCount) {
        occupied[s] = 1;
      }
    }
    for (let s = 0; s < ring.sectorCount; s++) {
      if (occupied[s] === 0) {
        ring.openSectors.push(s);
      }
    }
  }

  return rings;
}

function isDirectionBlocked(
  fromAngle: number,
  travelDist: number,
  dir: -1 | 1,
  dividers: readonly RadialDivider[],
  blockingWalls: readonly WallSegment[],
): boolean {
  if (travelDist <= EPSILON) {
    return false;
  }

  for (let i = 0; i < dividers.length; i++) {
    const d = dividers[i]!;
    const boundaryAngle = normalizeAngle((d.boundaryIndex * TWO_PI) / d.sectorCount);
    const distToBoundary =
      dir === 1
        ? normalizeAngle(boundaryAngle - fromAngle)
        : normalizeAngle(fromAngle - boundaryAngle);
    if (distToBoundary > EPSILON && distToBoundary < travelDist - EPSILON) {
      return true;
    }
  }

  for (let i = 0; i < blockingWalls.length; i++) {
    const w = blockingWalls[i]!;
    const centerAngle = getSectorArc(w.sector, w.sectorCount).center;
    const distToWall =
      dir === 1
        ? normalizeAngle(centerAngle - fromAngle)
        : normalizeAngle(fromAngle - centerAngle);
    if (distToWall > EPSILON && distToWall < travelDist - EPSILON) {
      return true;
    }
  }

  return false;
}

function evaluateDirectionalPath(
  fromAngle: number,
  toAngle: number,
  dividers: readonly RadialDivider[],
  blockingWalls: readonly WallSegment[],
): DirectionalPath {
  const normFrom = normalizeAngle(fromAngle);
  const normTo = normalizeAngle(toAngle);
  const cwDist = normalizeAngle(normTo - normFrom);
  const ccwDist = normalizeAngle(normFrom - normTo);

  if (cwDist <= EPSILON || ccwDist <= EPSILON) {
    return { blocked: false, dir: 0, distance: 0 };
  }

  const cwBlocked = isDirectionBlocked(normFrom, cwDist, 1, dividers, blockingWalls);
  const ccwBlocked = isDirectionBlocked(normFrom, ccwDist, -1, dividers, blockingWalls);

  if (!cwBlocked && !ccwBlocked) {
    return cwDist <= ccwDist
      ? { blocked: false, dir: 1, distance: cwDist }
      : { blocked: false, dir: -1, distance: ccwDist };
  }

  if (!cwBlocked) {
    return { blocked: false, dir: 1, distance: cwDist };
  }

  if (!ccwBlocked) {
    return { blocked: false, dir: -1, distance: ccwDist };
  }

  return cwDist <= ccwDist
    ? { blocked: true, dir: 1, distance: cwDist }
    : { blocked: true, dir: -1, distance: ccwDist };
}

/**
 * Fair, input-only radial maze & 360° creature siege autopilot.
 * Inspects incoming curved wall rings, radial dividers, and charging creatures from the public
 * `SimulationSnapshot` and emits standard `{ left, right }` steering commands.
 */
export function computeAutopilotInput(
  snapshot: SimulationSnapshot,
  config: EngineConfig,
): InputState {
  if (snapshot.phase !== 'playing' || !snapshot.player.alive) {
    return { left: false, right: false };
  }

  if ((snapshot.creatures.length > 0 || snapshot.enemyProjectiles.length > 0) && snapshot.walls.length === 0) {
    return computeCreatureAutopilotInput(snapshot, config);
  }

  const playerMinR = config.playerOrbitRadius - config.playerRadialHalfSize;
  const playerMaxR = config.playerOrbitRadius + config.playerRadialHalfSize;
  const incomingThreshold = playerMinR - 2;
  const clusterTolerance = config.wallThickness * 0.75;

  const rings = clusterIncomingRings(snapshot.walls, incomingThreshold, clusterTolerance);
  if (rings.length === 0) {
    return { left: false, right: false };
  }

  const ring0 = rings[0]!;
  if (ring0.openSectors.length === 0) {
    return { left: false, right: false };
  }

  const wallSpeed = Math.max(1, snapshot.wallSpeed);

  // Backwards DP across up to MAX_LOOKAHEAD_RINGS to prefer open lanes that remain
  // solvable through upcoming funnels, corridors, and double-helix gauntlets.
  const survivable: boolean[][] = new Array(rings.length);
  const futureCost: number[][] = new Array(rings.length);

  const lastIdx = rings.length - 1;
  survivable[lastIdx] = rings[lastIdx]!.openSectors.map(() => true);
  futureCost[lastIdx] = rings[lastIdx]!.openSectors.map(() => 0);

  for (let r = lastIdx - 1; r >= 0; r--) {
    const curRing = rings[r]!;
    const nextRing = rings[r + 1]!;
    const nextSurv = survivable[r + 1]!;
    const nextCost = futureCost[r + 1]!;

    const corridorDividers: RadialDivider[] = [];
    for (let i = 0; i < snapshot.dividers.length; i++) {
      const d = snapshot.dividers[i]!;
      if (d.outerDistance > curRing.distance && d.innerDistance < nextRing.distance) {
        corridorDividers.push(d);
      }
    }

    const clearGapR =
      nextRing.distance - curRing.outerDistance - 2 * config.playerRadialHalfSize - 2;
    const availTimeSec = Math.max(0, clearGapR / wallSpeed);
    const nextSectorMargin = Math.max(
      0,
      0.5 * (TWO_PI / nextRing.sectorCount) - config.playerAngularHalfSize * 0.9,
    );
    const maxReachRad = availTimeSec * config.playerAngularSpeed * 0.92 + nextSectorMargin;

    const curSurv: boolean[] = new Array(curRing.openSectors.length);
    const curCost: number[] = new Array(curRing.openSectors.length);

    for (let i = 0; i < curRing.openSectors.length; i++) {
      const fromSector = curRing.openSectors[i]!;
      const fromCenter = getSectorArc(fromSector, curRing.sectorCount).center;

      let foundSurvivable = false;
      let bestSurvCost = Number.POSITIVE_INFINITY;
      let bestFallbackCost = Number.POSITIVE_INFINITY;

      for (let j = 0; j < nextRing.openSectors.length; j++) {
        const toSector = nextRing.openSectors[j]!;
        const toCenter = getSectorArc(toSector, nextRing.sectorCount).center;
        const path = evaluateDirectionalPath(fromCenter, toCenter, corridorDividers, []);

        const stepCost = path.distance + 0.5 * nextCost[j]!;
        const reachable = !path.blocked && path.distance <= maxReachRad;

        if (reachable && nextSurv[j]) {
          foundSurvivable = true;
          if (stepCost < bestSurvCost) {
            bestSurvCost = stepCost;
          }
        }

        const fallbackPenalty = path.blocked ? 10 : 0;
        if (stepCost + fallbackPenalty < bestFallbackCost) {
          bestFallbackCost = stepCost + fallbackPenalty;
        }
      }

      curSurv[i] = foundSurvivable;
      curCost[i] = foundSurvivable ? bestSurvCost : bestFallbackCost;
    }

    survivable[r] = curSurv;
    futureCost[r] = curCost;
  }

  // Gather dividers blocking angular movement in the current player -> ring0 corridor.
  const activeDividers: RadialDivider[] = [];
  const dividerUpperBound = Math.max(playerMaxR, ring0.distance);
  for (let i = 0; i < snapshot.dividers.length; i++) {
    const d = snapshot.dividers[i]!;
    if (d.outerDistance >= playerMinR && d.innerDistance <= dividerUpperBound) {
      activeDividers.push(d);
    }
  }

  // If ring0 is currently straddling the player's orbit, its walls also block crossing.
  const straddlingWalls =
    ring0.distance <= playerMaxR && ring0.outerDistance >= playerMinR ? ring0.walls : [];

  const playerAngle = snapshot.player.angle;
  const timeToRing0 = Math.max(0, (ring0.distance - playerMaxR) / wallSpeed);
  const ring0Margin = Math.max(
    0,
    0.5 * (TWO_PI / ring0.sectorCount) - config.playerAngularHalfSize * 0.9,
  );
  const maxNowRad = timeToRing0 * config.playerAngularSpeed + ring0Margin;

  let bestTier = Number.POSITIVE_INFINITY;
  let bestScore = Number.POSITIVE_INFINITY;
  let bestPath: DirectionalPath | null = null;

  const ring0Surv = survivable[0]!;
  const ring0Future = futureCost[0]!;

  for (let i = 0; i < ring0.openSectors.length; i++) {
    const sector = ring0.openSectors[i]!;
    const targetAngle = getSectorArc(sector, ring0.sectorCount).center;
    const path = evaluateDirectionalPath(playerAngle, targetAngle, activeDividers, straddlingWalls);

    const reachableNow = !path.blocked && path.distance <= maxNowRad + 0.05;
    const canSurviveAhead = ring0Surv[i]!;

    let tier = 4;
    if (reachableNow && canSurviveAhead) {
      tier = 0;
    } else if (reachableNow) {
      tier = 1;
    } else if (!path.blocked && canSurviveAhead) {
      tier = 2;
    } else if (!path.blocked) {
      tier = 3;
    }

    const score = path.distance + 0.35 * ring0Future[i]!;
    if (tier < bestTier || (tier === bestTier && score < bestScore)) {
      bestTier = tier;
      bestScore = score;
      bestPath = path;
    }
  }

  if (!bestPath || bestPath.dir === 0 || bestPath.distance <= AUTOPILOT_DEADZONE_RAD) {
    return { left: false, right: false };
  }

  return bestPath.dir < 0 ? { left: true, right: false } : { left: false, right: true };
}
