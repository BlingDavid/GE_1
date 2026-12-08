import type { InputState } from '../core/types';

export interface InputActionCallbacks {
  onConfirm?: () => void;
  onCastFireball?: () => void;
  onPause?: () => void;
  onRestart?: () => void;
  onMute?: () => void;
}

/**
 * Unified keyboard + pointer/touch controller for GE_1.
 * Supports ArrowLeft/ArrowRight, A/D, ArrowUp/W/Space fireball cast, and left/right screen-half steering.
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

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'ArrowUp' ||
      event.code === 'Space'
    ) {
      event.preventDefault();
    }

    if (!event.repeat) {
      if (event.code === 'Space' || event.code === 'Enter') {
        this.callbacks.onConfirm?.();
      } else if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        this.callbacks.onCastFireball?.();
      } else if (event.code === 'KeyP' || event.code === 'Escape') {
        this.callbacks.onPause?.();
      } else if (event.code === 'KeyR') {
        this.callbacks.onRestart?.();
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
