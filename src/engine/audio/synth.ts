import type { EngineEvent } from '../core/types';

/**
 * Zero-dependency Web Audio procedural synth & SFX generator.
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastExplosionMs = 0;
  private muted = false;
  private readonly bassScale = [110, 130.81, 146.83, 164.81, 196.0, 146.83, 130.81, 98.0];

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) {
          this.ctx = new AudioCtor();
          this.noiseBuffer = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore Web Audio initialization failures (e.g., audio device unavailable or autoplay restriction)
    }
  }

  public handleEvent(event: EngineEvent): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      switch (event.type) {
        case 'beat_pulse':
          this.playBeat(event.beatIndex);
          break;
        case 'biome_changed':
          [329.63, 440, 587.33, 659.25].forEach((n, i) => this.tone('triangle', n, n, 0.075, 0.22, i * 0.055));
          break;
        case 'stage_changed':
          [293.66, 369.99, 440].forEach((n, i) => this.tone('triangle', n, n, 0.06, 0.19, i * 0.05));
          break;
        case 'fireball_cast':
          if (event.skin === 'sun_paladin') {
            this.tone('sawtooth', 420, 175, 0.09, 0.14);
            this.tone('triangle', 880, 1320, 0.055, 0.16, 0.02);
          } else if (event.skin === 'pyro_berserker') {
            this.tone('sawtooth', 190, 62, 0.13, 0.19);
            this.tone('square', 310, 110, 0.06, 0.12, 0.02);
          } else if (event.skin === 'shadow_rogue') {
            this.tone('triangle', 1480, 520, 0.08, 0.09);
            this.tone('sine', 1840, 740, 0.05, 0.08, 0.04);
          } else if (event.skin === 'frost_necromancer') {
            this.tone('triangle', 640, 260, 0.085, 0.16);
            this.tone('sine', 1120, 1580, 0.045, 0.13, 0.02);
          } else if (event.skin === 'elder_witch') {
            this.tone('sawtooth', 320, 620, 0.075, 0.14);
            this.tone('sine', 520, 280, 0.05, 0.13, 0.04);
          } else {
            this.tone('sawtooth', 260, 740, 0.09, 0.16);
          }
          break;
        case 'frost_nova_cast':
          if (event.skin === 'pyro_berserker') {
            this.tone('sawtooth', 160, 280, 0.12, 0.28);
            this.tone('sawtooth', 240, 120, 0.09, 0.24, 0.08);
          } else if (event.skin === 'sun_paladin') {
            [392, 587.33, 783.99].forEach((n, i) => this.tone('triangle', n, n * 1.01, 0.075, 0.28, i * 0.04));
          } else if (event.skin === 'shadow_rogue') {
            [1320, 1560, 1880].forEach((n, i) => this.tone('triangle', n, n * 0.45, 0.06, 0.09, i * 0.028));
          } else if (event.skin === 'elder_witch') {
            this.tone('sine', 220, 460, 0.09, 0.24);
            this.tone('triangle', 380, 190, 0.07, 0.26, 0.06);
          } else if (event.skin === 'frost_necromancer') {
            [293.66, 349.23, 440, 587.33].forEach((n, i) => this.tone('sine', n, n * 0.96, 0.07, 0.24, i * 0.05));
          } else {
            this.tone('sine', 920, 340, 0.1, 0.28);
            this.tone('triangle', 1320, 660, 0.06, 0.22, 0.04);
          }
          break;
        case 'dash_cast':
          if (event.skin === 'pyro_berserker') {
            this.tone('sawtooth', 240, 58, 0.14, 0.24);
          } else if (event.skin === 'sun_paladin') {
            this.tone('square', 340, 160, 0.09, 0.16);
            this.tone('triangle', 660, 980, 0.06, 0.14, 0.03);
          } else if (event.skin === 'shadow_rogue') {
            this.tone('sine', 980, 320, 0.07, 0.11);
            this.tone('triangle', 1580, 640, 0.06, 0.09, 0.05);
          } else if (event.skin === 'frost_necromancer') {
            this.tone('sine', 520, 880, 0.07, 0.18);
          } else {
            this.tone('triangle', 420, 1180, 0.08, 0.12);
          }
          break;
        case 'lightning_cast':
          if (event.skin === 'sun_paladin') {
            [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
              this.tone('triangle', n, n, 0.08, 0.24, i * 0.035),
            );
          } else if (event.skin === 'pyro_berserker') {
            this.tone('sawtooth', 150, 44, 0.15, 0.3);
            this.tone('square', 220, 72, 0.08, 0.22, 0.05);
          } else if (event.skin === 'shadow_rogue') {
            [1680, 1280, 1920, 960].forEach((n, i) => this.tone('sawtooth', n, n * 0.5, 0.065, 0.09, i * 0.03));
          } else if (event.skin === 'elder_witch') {
            [330, 392, 493.88].forEach((n, i) => this.tone('sawtooth', n, n * 0.85, 0.07, 0.2, i * 0.04));
          } else if (event.skin === 'frost_necromancer') {
            this.tone('sine', 740, 310, 0.09, 0.24);
            this.tone('triangle', 1046.5, 523.25, 0.06, 0.22, 0.04);
          } else {
            this.tone('sawtooth', 1240, 220, 0.1, 0.14);
            this.tone('square', 880, 1480, 0.06, 0.1, 0.05);
          }
          break;
        case 'boon_picked':
          [392, 523.25, 659.25, 783.99].forEach((n, i) => this.tone('triangle', n, n, 0.065, 0.18, i * 0.045));
          break;
        case 'enemy_shot':
          if (event.kind === 'dragon_fire') {
            this.tone('sawtooth', 320, 150, 0.05, 0.14);
          } else if (event.kind === 'shadow_lance') {
            this.tone('triangle', 680, 240, 0.05, 0.12);
          } else if (event.kind === 'arcane_orb') {
            this.tone('sine', 560, 310, 0.055, 0.13);
          } else {
            this.tone('triangle', 840, 420, 0.04, 0.08);
          }
          break;
        case 'boss_spawned':
          [110, 146.83, 130.81, 98.0].forEach((n, i) => {
            this.tone('sawtooth', n, n * 0.94, 0.11, 0.26, i * 0.11);
            this.tone('triangle', n * 2, n * 1.96, 0.06, 0.22, i * 0.11);
          });
          break;
        case 'boss_slain':
          this.playWallExplosion(true);
          [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((n, i) =>
            this.tone('triangle', n, n, 0.085, 0.24, 0.04 + i * 0.055),
          );
          break;
        case 'pickup_collected':
          if (event.kind === 'gold') {
            this.tone('triangle', 987.77, 1318.51, 0.055, 0.08);
            this.tone('sine', 1318.51, 1567.98, 0.045, 0.09, 0.045);
          } else if (event.kind === 'mana_gem') {
            [659.25, 880, 1174.66].forEach((n, i) => this.tone('sine', n, n * 1.04, 0.06, 0.13, i * 0.035));
          } else {
            [440, 587.33, 880].forEach((n, i) => this.tone('triangle', n, n, 0.075, 0.15, i * 0.045));
          }
          break;
        case 'evolution_unlocked':
          [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((n, i) => {
            this.tone('triangle', n, n, 0.08, 0.22, i * 0.05);
            this.tone('sine', n * 2, n * 2, 0.035, 0.18, i * 0.05 + 0.02);
          });
          break;
        case 'phoenix_revive':
          this.tone('sawtooth', 180, 520, 0.12, 0.32);
          [293.66, 440, 587.33, 880, 1174.66].forEach((n, i) =>
            this.tone('triangle', n, n * 1.03, 0.085, 0.28, 0.06 + i * 0.06),
          );
          break;
        case 'wall_destroyed':
        case 'creature_slain':
          this.playWallExplosion(false);
          break;
        case 'rotation_reversed':
          this.tone('sine', 280, 480, 0.045, 0.11);
          break;
        case 'shield_broken':
          this.tone('triangle', 740, 280, 0.11, 0.22);
          break;
        case 'player_damaged':
          this.tone('sawtooth', 260, 95, 0.13, 0.2);
          break;
        case 'player_hit':
          this.tone('sawtooth', 190, 38, 0.16, 0.28);
          break;
        case 'run_started':
          this.tone('triangle', 392, 523.25, 0.07, 0.19);
          break;
        default:
          break;
      }
    } catch {
      // Never allow transient Web Audio errors to interrupt or freeze the game loop
    }
  }

  private tone(
    type: OscillatorType,
    f0: number,
    f1: number,
    peakGain: number,
    dur: number,
    delay = 0,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!Number.isFinite(now)) return;

    const safeDelay = Math.max(0, Number.isFinite(delay) ? delay : 0);
    const safeDur = Math.max(0.02, Number.isFinite(dur) ? dur : 0.1);
    const safeF0 = Math.max(20, Number.isFinite(f0) ? f0 : 220);
    const safeF1 = Math.max(20, Number.isFinite(f1) ? f1 : safeF0);
    const safeGain = Math.max(0.002, Math.min(0.5, Number.isFinite(peakGain) ? peakGain : 0.08));

    try {
      const t0 = now + safeDelay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(safeF0, t0);
      if (safeF1 !== safeF0) osc.frequency.exponentialRampToValueAtTime(safeF1, t0 + safeDur);
      gain.gain.setValueAtTime(safeGain, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + safeDur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      };
      osc.start(t0);
      osc.stop(t0 + safeDur + 0.01);
    } catch {
      // Ignore scheduling errors when audio hardware changes state
    }
  }

  private playBeat(beatIndex: number): void {
    const freq = this.bassScale[beatIndex % this.bassScale.length] ?? 110;
    this.tone(beatIndex % 4 === 0 ? 'sawtooth' : 'triangle', freq, freq * 0.96, 0.08, 0.15);
    if (beatIndex % 2 === 0) {
      this.tone('sine', 135, 42, 0.11, 0.1);
    }
  }

  private getOrCreateNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const sampleRate = this.ctx.sampleRate;
    if (!Number.isFinite(sampleRate) || sampleRate < 8000) return null;
    const len = Math.max(64, Math.floor(sampleRate * 0.22));
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playWallExplosion(force: boolean): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!force && nowMs - this.lastExplosionMs < 45) {
      return;
    }
    this.lastExplosionMs = nowMs;

    this.tone('sawtooth', 160, 34, 0.15, 0.25);

    try {
      const now = this.ctx.currentTime;
      if (!Number.isFinite(now)) return;
      const buf = this.getOrCreateNoiseBuffer();
      if (!buf) return;

      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.21);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.onended = () => {
        try {
          noise.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };
      noise.start(now);
    } catch {
      // Ignore noise playback failure
    }
  }
}
