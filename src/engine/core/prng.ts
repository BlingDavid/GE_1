/**
 * Deterministic seeded PRNG (Mulberry32).
 * Enables reproducible maze sequences for automated testing and replays.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    if (!Number.isFinite(seed)) {
      throw new RangeError(`Seed must be a finite number, got ${seed}`);
    }
    // Mix initial seed into non-zero 32-bit unsigned integer
    this.state = (Math.floor(seed) >>> 0) || 0x9e3779b9;
  }

  /** Returns a float in [0, 1). */
  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [min, max] inclusive. */
  public nextInt(min: number, max: number): number {
    if (max < min) {
      throw new RangeError(`nextInt max (${max}) must be >= min (${min})`);
    }
    const span = max - min + 1;
    return min + Math.floor(this.next() * span);
  }

  /** Returns a random element from a non-empty array. */
  public pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty array');
    }
    const index = Math.floor(this.next() * items.length);
    return items[index] as T;
  }

  /** Returns true with probability `p` in [0, 1]. */
  public chance(p: number): boolean {
    return this.next() < p;
  }
}
