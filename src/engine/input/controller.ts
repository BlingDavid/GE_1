import type { InputState } from '../core/types';

export interface InputActionCallbacks {
  onConfirm?: () => void;
  onCastFireball?: () => void;
  onCastFrostNova?: () => void;
  onCastDash?: () => void;
  onCastLightning?: () => void;
  onDigitKey?: (digit: 1 | 2 | 3 | 4) => void;
  onPause?: () => void;
  onRestart?: () => void;
  onMute?: () => void;
}

/**
 * Unified keyboard + pointer/touch controller for GE_1.
 * Supports ArrowLeft/ArrowRight, A/D, 4 roguelike spell hotkeys (Space/W/Up, Q, E/Shift, R, 1-4), and touch steering.
 */
export class InputController {
  private readonly target: HTMLElement;
  private readonly callbacks: InputActionCallbacks;
  private readonly keys = new Set<string>();
  private pointerLeft = false;
  private pointerRight = false;
  private activePointers = new Map<number, 'left' | 'right'>();

  constructor(target: HTMLElement, callbacks: InputActionCallbacks = {}) {
    this.target = target;
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.target.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  public getState(): InputState {
    const left =
      this.keys.has('ArrowLeft') ||
      this.keys.has('KeyA') ||
      this.pointerLeft;
    const right =
      this.keys.has('ArrowRight') ||
      this.keys.has('KeyD') ||
      this.pointerRight;
    return { left, right };
  }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    if (!target || typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
      return false;
    }
    const tag = target.tagName;
    return tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'A';
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const interactive = this.isInteractiveTarget(event.target);

    if (
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      (event.code === 'Space' && !interactive)
    ) {
      event.preventDefault();
    }

    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') {
        if (!interactive) {
          this.callbacks.onConfirm?.();
        }
      } else if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        this.callbacks.onCastFireball?.();
      } else if (event.code === 'KeyQ') {
        this.callbacks.onCastFrostNova?.();
      } else if (event.code === 'KeyE' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.callbacks.onCastDash?.();
      } else if (event.code === 'KeyR') {
        this.callbacks.onCastLightning?.();
      } else if (event.code === 'Digit1') {
        this.callbacks.onDigitKey?.(1);
      } else if (event.code === 'Digit2') {
        this.callbacks.onDigitKey?.(2);
      } else if (event.code === 'Digit3') {
        this.callbacks.onDigitKey?.(3);
      } else if (event.code === 'Digit4') {
        this.callbacks.onDigitKey?.(4);
      } else if (event.code === 'KeyP' || event.code === 'Escape') {
        this.callbacks.onPause?.();
      } else if (event.code === 'KeyM') {
        this.callbacks.onMute?.();
      }
    }

    this.keys.add(event.code);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private handlePointerDown = (event: PointerEvent): void => {
    // Only steer on direct canvas interaction (ignore UI overlay buttons)
    if (event.target !== this.target) {
      return;
    }
    const rect = this.target.getBoundingClientRect();
    const side: 'left' | 'right' = event.clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
    this.activePointers.set(event.pointerId, side);
    this.syncPointerFlags();
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (this.activePointers.delete(event.pointerId)) {
      this.syncPointerFlags();
    }
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.activePointers.clear();
    this.syncPointerFlags();
  };

  private syncPointerFlags(): void {
    let left = false;
    let right = false;
    for (const side of this.activePointers.values()) {
      if (side === 'left') left = true;
      if (side === 'right') right = true;
    }
    this.pointerLeft = left;
    this.pointerRight = right;
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.target.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }
}
