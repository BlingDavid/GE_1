import { describe, expect, it } from 'vitest';
import {
  TWO_PI,
  angleOverlapsSector,
  angleToSector,
  angularDistance,
  circularSectorDistance,
  getSectorArc,
  normalizeAngle,
  polarToCartesian,
  shortestAngleDelta,
  wrapSector,
} from '../src/engine/math/polar';

describe('polar geometry primitives', () => {
  it('normalizes positive, negative, and multi-turn angles into [0, 2π)', () => {
    expect(normalizeAngle(0)).toBe(0);
    expect(normalizeAngle(TWO_PI)).toBeCloseTo(0, 10);
    expect(normalizeAngle(-Math.PI / 2)).toBeCloseTo(Math.PI * 1.5, 10);
    expect(normalizeAngle(5 * Math.PI)).toBeCloseTo(Math.PI, 10);
  });

  it('computes shortest signed angular delta across the 0/2π seam', () => {
    const nearZero = 0.05;
    const nearTwoPi = TWO_PI - 0.05;
    expect(shortestAngleDelta(nearTwoPi, nearZero)).toBeCloseTo(0.1, 10);
    expect(shortestAngleDelta(nearZero, nearTwoPi)).toBeCloseTo(-0.1, 10);
    expect(angularDistance(nearZero, nearTwoPi)).toBeCloseTo(0.1, 10);
  });

  it('maps angles to correct sectors for hexagon and pentagon arenas', () => {
    expect(angleToSector(0.01, 6)).toBe(0);
    expect(angleToSector(TWO_PI - 0.01, 6)).toBe(5);
    expect(angleToSector(Math.PI, 6)).toBe(3);

    // Pentagon (5 sectors)
    const pentSpan = TWO_PI / 5;
    expect(angleToSector(pentSpan * 2.5, 5)).toBe(2);
    expect(angleToSector(-0.01, 5)).toBe(4);
  });

  it('detects sector arc overlaps including wraparound edge padding', () => {
    // Sector 0 spans [0, π/3] in a 6-sector arena
    expect(angleOverlapsSector(0.2, 0.05, 0, 6)).toBe(true);
    // Just below 2π should overlap sector 0 when half-width crosses 0
    expect(angleOverlapsSector(TWO_PI - 0.02, 0.05, 0, 6)).toBe(true);
    // Opposite side of the arena should not overlap sector 0
    expect(angleOverlapsSector(Math.PI, 0.05, 0, 6)).toBe(false);
  });

  it('computes circular sector distance and wraps negative indices cleanly', () => {
    expect(circularSectorDistance(0, 5, 6)).toBe(1);
    expect(circularSectorDistance(1, 4, 6)).toBe(3);
    expect(circularSectorDistance(0, 4, 5)).toBe(1);
    expect(wrapSector(-1, 6)).toBe(5);
    expect(wrapSector(7, 6)).toBe(1);
  });

  it('converts polar coordinates to Cartesian accurately', () => {
    const p = polarToCartesian(10, Math.PI / 2);
    expect(p.x).toBeCloseTo(0, 10);
    expect(p.y).toBeCloseTo(10, 10);
  });

  it('rejects invalid sectorCount < 3 cleanly', () => {
    expect(() => getSectorArc(0, 2)).toThrow(RangeError);
    expect(() => angleToSector(0, 1)).toThrow(RangeError);
  });
});
