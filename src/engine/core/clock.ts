/**
 * Fixed-timestep accumulator clock.
 * Prevents physics tunneling on frame drops and guarantees deterministic simulation steps.
 */
export class FixedTimestepClock {
  private readonly fixedDt: number;
  private readonly maxFrameDt: number;
  private accumulator = 0;

  constructor(fixedDt = 1 / 120, maxFrameDt = 0.05) {
    if (!Number.isFinite(fixedDt) || fixedDt <= 0) {
      throw new RangeError(`fixedDt must be a positive finite number, got ${fixedDt}`);
    }
    if (!Number.isFinite(maxFrameDt) || maxFrameDt < fixedDt) {
      throw new RangeError(`maxFrameDt (${maxFrameDt}) must be >= fixedDt (${fixedDt})`);
    }
    this.fixedDt = fixedDt;
    this.maxFrameDt = maxFrameDt;
  }

  /**
   * Advances accumulator by raw frame delta and invokes `stepFn` for each fixed step.
   * Returns number of simulation steps executed.
   */
  public tick(rawDeltaSec: number, stepFn: (dt: number) => void): number {
    if (!Number.isFinite(rawDeltaSec) || rawDeltaSec <= 0) {
      return 0;
    }
    const clampedDt = Math.min(rawDeltaSec, this.maxFrameDt);
    this.accumulator += clampedDt;

    let steps = 0;
    const epsilon = 1e-9;
    while (this.accumulator + epsilon >= this.fixedDt) {
      stepFn(this.fixedDt);
      this.accumulator = Math.max(0, this.accumulator - this.fixedDt);
      steps++;
    }
    return steps;
  }

  public get alpha(): number {
    return this.accumulator / this.fixedDt;
  }

  public reset(): void {
    this.accumulator = 0;
  }
}
