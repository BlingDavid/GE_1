export const TWO_PI = Math.PI * 2;

/**
 * Normalizes any angle in radians into [0, 2π).
 */
export function normalizeAngle(angle: number): number {
  const mod = angle % TWO_PI;
  return mod < 0 ? mod + TWO_PI : mod;
}

/**
 * Returns the signed shortest angular difference (target - source) in (-π, π].
 */
export function shortestAngleDelta(source: number, target: number): number {
  let delta = normalizeAngle(target) - normalizeAngle(source);
  if (delta > Math.PI) {
    delta -= TWO_PI;
  } else if (delta <= -Math.PI) {
    delta += TWO_PI;
  }
  return delta;
}

/**
 * Absolute shortest angular distance in [0, π].
 */
export function angularDistance(a: number, b: number): number {
  return Math.abs(shortestAngleDelta(a, b));
}

/**
 * Converts a polar coordinate (radius, angle) to Cartesian (x, y).
 */
export function polarToCartesian(radius: number, angle: number): { x: number; y: number } {
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

/**
 * Returns the angular span [start, end] of a radial sector index.
 */
export function getSectorArc(sector: number, sectorCount: number): { start: number; end: number; span: number; center: number } {
  if (sectorCount < 3) {
    throw new RangeError(`sectorCount must be >= 3, got ${sectorCount}`);
  }
  const normalizedSector = ((Math.floor(sector) % sectorCount) + sectorCount) % sectorCount;
  const span = TWO_PI / sectorCount;
  const start = normalizedSector * span;
  const end = start + span;
  const center = start + span * 0.5;
  return { start, end, span, center };
}

/**
 * Returns the sector index containing `angle` for a given `sectorCount`.
 */
export function angleToSector(angle: number, sectorCount: number): number {
  if (sectorCount < 3) {
    throw new RangeError(`sectorCount must be >= 3, got ${sectorCount}`);
  }
  const norm = normalizeAngle(angle);
  const raw = Math.floor((norm / TWO_PI) * sectorCount);
  return raw >= sectorCount ? sectorCount - 1 : raw;
}

/**
 * Checks whether an angle (with optional half-width tolerance) overlaps a sector arc.
 */
export function angleOverlapsSector(
  angle: number,
  halfWidthRad: number,
  sector: number,
  sectorCount: number,
): boolean {
  const { center, span } = getSectorArc(sector, sectorCount);
  const dist = angularDistance(angle, center);
  return dist < span * 0.5 + halfWidthRad;
}

/**
 * Computes minimum sector steps around a circular ring between two sector indices.
 */
export function circularSectorDistance(a: number, b: number, sectorCount: number): number {
  const na = ((a % sectorCount) + sectorCount) % sectorCount;
  const nb = ((b % sectorCount) + sectorCount) % sectorCount;
  const diff = Math.abs(na - nb);
  return Math.min(diff, sectorCount - diff);
}

/**
 * Normalizes a sector index into [0, sectorCount - 1].
 */
export function wrapSector(sector: number, sectorCount: number): number {
  return ((sector % sectorCount) + sectorCount) % sectorCount;
}
