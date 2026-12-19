import type {
  AdventurerSkin,
  EngineConfig,
  EngineEvent,
  MetaRunModifiers,
  PerformanceMetrics,
  SimulationSnapshot,
} from './core/types';
import { FixedTimestepClock } from './core/clock';
import { GameSimulation } from './world/simulation';
import { CanvasRenderer } from './render/renderer';
import { InputController } from './input/controller';
import { AudioSynth } from './audio/synth';
import { computeAutopilotInput } from './ai/autopilot';

export interface EngineCallbacks {
  onSnapshot?: (snapshot: SimulationSnapshot, perf: PerformanceMetrics) => void;
  onEvent?: (event: EngineEvent) => void;
  onRestartRequested?: () => void;
  onTitleStartRequested?: () => void;
}

const PERF_WINDOW_SIZE = 120;
const HUD_UPDATE_INTERVAL_MS = 33; // ~30Hz DOM HUD refresh keeps 144fps+ canvas zero-jank
const MODAL_INPUT_GRACE_MS = 420; // Prevents spamming Space/R during combat from skipping Game Over or auto-picking Boon #1

/**
 * Top-level GE_1 Runtime Engine tuned for 144fps+ smooth execution.
 */
export class GE1Engine {
  private readonly config: EngineConfig;
  private readonly simulation: GameSimulation;
  private readonly clock: FixedTimestepClock;
  private readonly renderer: CanvasRenderer;
  private readonly input: InputController;
  private readonly audio: AudioSynth;
  private readonly callbacks: EngineCallbacks;

  private autopilotEnabled = false;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastHudNotifyMs = 0;
  private lastNotifiedPhase: string | null = null;
  private lastNotifiedStageId: string | null = null;
  private modalPhaseEnteredMs = 0;
  private running = false;

  // Rolling zero-allocation performance telemetry ring buffer
  private readonly workSamples = new Float64Array(PERF_WINDOW_SIZE);
  private readonly sortedScratch = new Float64Array(PERF_WINDOW_SIZE);
  private workSampleCursor = 0;
  private workSampleCount = 0;
  private emaFps = 144;
  private readonly perfMetrics: PerformanceMetrics = {
    fps: 144,
    avgFrameWorkMs: 0.5,
    p95FrameWorkMs: 0.8,
    capacityFps: 1000,
    activeObstacles: 0,
  };

  constructor(canvas: HTMLCanvasElement, config: EngineConfig, callbacks: EngineCallbacks = {}) {
    this.config = config;
    this.callbacks = callbacks;
    this.simulation = new GameSimulation(config);
    this.clock = new FixedTimestepClock(config.fixedTimestep, 0.05);
    this.renderer = new CanvasRenderer(canvas, config);
    this.audio = new AudioSynth();

    const isModalGraceElapsed = (): boolean => performance.now() - this.modalPhaseEnteredMs >= MODAL_INPUT_GRACE_MS;

    const triggerRestart = (): void => {
      if (this.callbacks.onRestartRequested) {
        this.callbacks.onRestartRequested();
      } else {
        this.startRun();
      }
    };

    const triggerTitleStart = (): void => {
      if (this.callbacks.onTitleStartRequested) {
        this.callbacks.onTitleStartRequested();
      } else {
        this.startRun();
      }
    };

    this.input = new InputController(canvas, {
      onConfirm: () => {
        const snap = this.simulation.getReadonlySnapshot();
        if (snap.phase === 'title') {
          triggerTitleStart();
        } else if (snap.phase === 'gameover') {
          if (isModalGraceElapsed()) {
            triggerRestart();
          }
        } else if (snap.phase === 'paused') {
          this.resume();
        } else if (snap.phase === 'boon') {
          if (isModalGraceElapsed()) {
            this.pickBoon(0);
          }
        } else if (snap.phase === 'playing') {
          this.castFireball();
        }
      },
      onCastFireball: () => {
        this.castFireball();
      },
      onCastFrostNova: () => {
        this.castFrostNova();
      },
      onCastDash: () => {
        this.castArcaneDash();
      },
      onCastLightning: () => {
        const snap = this.simulation.getReadonlySnapshot();
        if (snap.phase === 'boon') {
          if (isModalGraceElapsed()) {
            this.rerollBoons();
          }
        } else if (snap.phase === 'gameover') {
          if (isModalGraceElapsed()) {
            triggerRestart();
          }
        } else if (snap.phase === 'paused') {
          triggerRestart();
        } else {
          this.castChainLightning();
        }
      },
      onDigitKey: (digit) => {
        const snap = this.simulation.getReadonlySnapshot();
        if (snap.phase === 'boon') {
          if (digit >= 1 && digit <= 3 && isModalGraceElapsed()) {
            this.pickBoon(digit - 1);
          }
          return;
        }
        if (snap.phase === 'playing') {
          if (digit === 1) this.castFireball();
          else if (digit === 2) this.castFrostNova();
          else if (digit === 3) this.castArcaneDash();
          else if (digit === 4) this.castChainLightning();
        }
      },
      onPause: () => {
        const snap = this.simulation.getReadonlySnapshot();
        if (snap.phase === 'playing' || snap.phase === 'paused') {
          this.togglePause();
        }
      },
      onRestart: () => {
        const snap = this.simulation.getReadonlySnapshot();
        if (snap.phase === 'playing' || snap.phase === 'paused') {
          triggerRestart();
        } else if (snap.phase === 'gameover' && isModalGraceElapsed()) {
          triggerRestart();
        }
      },
      onMute: () => {
        this.toggleMute();
      },
    });

    this.simulation.onEvent((event) => {
      if (event.type === 'player_hit' || event.type === 'boon_offered') {
        this.modalPhaseEnteredMs = performance.now();
        this.clock.reset();
      }
      try {
        this.audio.handleEvent(event);
      } catch (err) {
        console.error('[GE_1] Audio event error recovered:', err);
      }
      try {
        this.callbacks.onEvent?.(event);
      } catch (err) {
        console.error('[GE_1] UI event callback error recovered:', err);
      }
    });

    window.addEventListener('resize', this.handleResize);
  }

  public mount(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrameMs = performance.now();
    this.lastHudNotifyMs = 0;
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    this.rafId = requestAnimationFrame(this.loop);
  }

  public startRun(seed?: number): void {
    this.audio.unlock();
    this.clock.reset();
    this.simulation.setAutoPickBoons(this.autopilotEnabled);
    this.simulation.startRun(seed);
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public setMetaModifiers(mods: Partial<MetaRunModifiers>, notify = true): void {
    this.simulation.setMetaModifiers(mods);
    if (notify) {
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
  }

  public setStartBiome(biomeIndex: number, endlessMode: boolean): void {
    this.simulation.setStartBiome(biomeIndex, endlessMode);
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public setAdventurerSkin(skin: AdventurerSkin): void {
    this.simulation.setAdventurerSkin(skin);
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public setBestTime(seconds: number): void {
    this.simulation.setBestTime(seconds);
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public castFireball(): boolean {
    this.audio.unlock();
    const cast = this.simulation.castFireball();
    if (cast) {
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
    return cast;
  }

  public castFrostNova(): boolean {
    this.audio.unlock();
    const cast = this.simulation.castFrostNova();
    if (cast) {
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
    return cast;
  }

  public castArcaneDash(): boolean {
    this.audio.unlock();
    const cast = this.simulation.castArcaneDash();
    if (cast) {
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
    return cast;
  }

  public castChainLightning(): boolean {
    this.audio.unlock();
    const cast = this.simulation.castChainLightning();
    if (cast) {
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
    return cast;
  }

  public pickBoon(optionIndex: number): boolean {
    this.audio.unlock();
    const picked = this.simulation.pickBoon(optionIndex);
    if (picked) {
      this.clock.reset();
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
    return picked;
  }

  public rerollBoons(): boolean {
    this.audio.unlock();
    const rerolled = this.simulation.rerollBoons();
    if (rerolled) {
      this.notifyHud(this.simulation.getReadonlySnapshot(), true);
    }
    return rerolled;
  }

  public togglePause(): void {
    this.simulation.togglePause();
    this.clock.reset();
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public resume(): void {
    this.simulation.resume();
    this.clock.reset();
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public returnToTitle(): void {
    this.simulation.returnToTitle();
    this.clock.reset();
    this.notifyHud(this.simulation.getReadonlySnapshot(), true);
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public setAutopilot(enabled: boolean): void {
    this.autopilotEnabled = enabled;
    this.simulation.setAutoPickBoons(enabled);
  }

  public toggleAutopilot(): boolean {
    this.autopilotEnabled = !this.autopilotEnabled;
    this.simulation.setAutoPickBoons(this.autopilotEnabled);
    return this.autopilotEnabled;
  }

  public isAutopilot(): boolean {
    return this.autopilotEnabled;
  }

  public getSnapshot(): SimulationSnapshot {
    return this.simulation.getSnapshot();
  }

  public getPerformanceMetrics(): PerformanceMetrics {
    return { ...this.perfMetrics };
  }

  private handleResize = (): void => {
    this.renderer.resize();
  };

  private recordPerf(frameDtSec: number, workMs: number, activeObstacles: number): void {
    if (frameDtSec > 0.0005 && frameDtSec < 0.25) {
      const instantFps = 1 / frameDtSec;
      this.emaFps = this.emaFps * 0.92 + instantFps * 0.08;
    }

    this.workSamples[this.workSampleCursor] = workMs;
    this.workSampleCursor = (this.workSampleCursor + 1) % PERF_WINDOW_SIZE;
    if (this.workSampleCount < PERF_WINDOW_SIZE) {
      this.workSampleCount++;
    }

    let sum = 0;
    for (let i = 0; i < this.workSampleCount; i++) {
      const v = this.workSamples[i]!;
      sum += v;
      this.sortedScratch[i] = v;
    }

    const avg = sum / Math.max(1, this.workSampleCount);
    // Compute p95 without allocating a new array
    const slice = this.sortedScratch.subarray(0, this.workSampleCount);
    slice.sort();
    const p95Idx = Math.min(this.workSampleCount - 1, Math.floor(this.workSampleCount * 0.95));
    const p95 = slice[p95Idx] ?? avg;

    this.perfMetrics.fps = Math.round(this.emaFps);
    this.perfMetrics.avgFrameWorkMs = Number(avg.toFixed(2));
    this.perfMetrics.p95FrameWorkMs = Number(p95.toFixed(2));
    this.perfMetrics.capacityFps = Math.min(999, Math.round(1000 / Math.max(0.1, avg)));
    this.perfMetrics.activeObstacles = activeObstacles;

    // Expose live metrics on window for automated telemetry verification
    (window as unknown as { __GE1_PERF__?: PerformanceMetrics }).__GE1_PERF__ = this.perfMetrics;
  }

  private notifyHud(snapshot: SimulationSnapshot, force: boolean): void {
    const now = performance.now();
    const stateChanged =
      snapshot.phase !== this.lastNotifiedPhase ||
      snapshot.stage.id !== this.lastNotifiedStageId;

    if (force || stateChanged || now - this.lastHudNotifyMs >= HUD_UPDATE_INTERVAL_MS) {
      this.lastHudNotifyMs = now;
      this.lastNotifiedPhase = snapshot.phase;
      this.lastNotifiedStageId = snapshot.stage.id;
      try {
        this.callbacks.onSnapshot?.(snapshot, this.perfMetrics);
      } catch (err) {
        console.error('[GE_1] HUD snapshot error recovered:', err);
      }
    }
  }

  private loop = (nowMs: number): void => {
    if (!this.running) return;

    try {
      const safeNow = Number.isFinite(nowMs) ? nowMs : performance.now();
      const workStart = performance.now();
      const frameDt = Math.max(0, (safeNow - this.lastFrameMs) / 1000);
      this.lastFrameMs = safeNow;

      const manualInput = this.input.getState();
      this.clock.tick(frameDt, (dt) => {
        const stepInput = this.autopilotEnabled
          ? computeAutopilotInput(this.simulation.getReadonlySnapshot(), this.config)
          : manualInput;
        this.simulation.step(dt, stepInput);
      });

      const snapshot = this.simulation.getReadonlySnapshot();
      this.renderer.render(snapshot, frameDt);

      const workMs = performance.now() - workStart;
      this.recordPerf(frameDt, workMs, snapshot.walls.length + snapshot.dividers.length + snapshot.creatures.length);
      this.notifyHud(snapshot, false);
    } catch (err) {
      console.error('[GE_1] Runtime frame error recovered:', err);
      this.clock.reset();
    } finally {
      if (this.running) {
        this.rafId = requestAnimationFrame(this.loop);
      }
    }
  };

  public destroy(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
    window.removeEventListener('resize', this.handleResize);
  }
}
