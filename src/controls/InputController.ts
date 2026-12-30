export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1 (forward) .. 1 (backward)
  running: boolean;
  cameraDeltaX: number;
  cameraDeltaY: number;
  jumpPressed: boolean;
  interactPressed: boolean;
}

export class InputController {
  private moveX = 0;
  private moveY = 0;
  private runToggle = false;
  private runHold = false;
  private keys = new Set<string>();
  private jumpQueued = false;
  private interactQueued = false;
  private camDX = 0;
  private camDY = 0;

  // Multi-touch pointer tracking
  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyRadius = 46;
  private camPointerId: number | null = null;
  private camLastX = 0;
  private camLastY = 0;

  // Touch fallback tracking for legacy/interrupted WebViews
  private joyTouchId: number | null = null;
  private camTouchId: number | null = null;

  private joyZone: HTMLElement | null = null;
  private joyKnob: HTMLElement | null = null;
  private cleanupFns: (() => void)[] = [];

  private recalcJoyMetrics(): void {
    if (!this.joyZone) return;
    const rect = this.joyZone.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.joyCenterX = rect.left + rect.width * 0.5;
    this.joyCenterY = rect.top + rect.height * 0.5;
    this.joyRadius = Math.max(32, rect.width * 0.4);
  }

  private safeSetCapture(el: HTMLElement, id: number): void {
    try {
      el.setPointerCapture(id);
    } catch {
      // Ignore synthetic/unsupported capture failures
    }
  }

  private safeReleaseCapture(el: HTMLElement, id: number): void {
    try {
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    } catch {
      // Ignore
    }
  }

  private releaseJoystick(): void {
    this.joyPointerId = null;
    this.joyTouchId = null;
    this.moveX = 0;
    this.moveY = 0;
    if (this.joyKnob) {
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
    }
    this.joyZone?.classList.remove('active');
  }

  private releaseCamera(): void {
    this.camPointerId = null;
    this.camTouchId = null;
  }

  public attach(
    joyZone: HTMLElement,
    joyKnob: HTMLElement,
    camZone: HTMLElement,
  ): void {
    this.detach();
    this.joyZone = joyZone;
    this.joyKnob = joyKnob;
    this.recalcJoyMetrics();

    const onResize = () => {
      this.recalcJoyMetrics();
    };

    const onJoyDown = (e: PointerEvent) => {
      if (this.joyPointerId !== null || this.joyTouchId !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      this.recalcJoyMetrics();
      this.safeSetCapture(joyZone, e.pointerId);
      this.updateJoystick(e.clientX, e.clientY);
    };

    const onJoyMove = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this.updateJoystick(e.clientX, e.clientY);
    };

    const onJoyUp = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.safeReleaseCapture(joyZone, e.pointerId);
      this.releaseJoystick();
    };

    // Fallback TouchEvent listeners only activate if pointer handler did not claim touch
    const onJoyTouchStart = (e: TouchEvent) => {
      if (this.joyPointerId !== null || this.joyTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      this.joyTouchId = t.identifier;
      this.recalcJoyMetrics();
      this.updateJoystick(t.clientX, t.clientY);
    };

    const onJoyTouchMove = (e: TouchEvent) => {
      if (this.joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.joyTouchId) {
          e.preventDefault();
          this.updateJoystick(t.clientX, t.clientY);
          return;
        }
      }
    };

    const onJoyTouchEnd = (e: TouchEvent) => {
      if (this.joyTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.joyTouchId) {
          this.releaseJoystick();
          return;
        }
      }
    };

    const onCamDown = (e: PointerEvent) => {
      if (this.camPointerId !== null || this.camTouchId !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      e.preventDefault();
      this.camPointerId = e.pointerId;
      this.camLastX = e.clientX;
      this.camLastY = e.clientY;
      this.safeSetCapture(camZone, e.pointerId);
    };

    const onCamMove = (e: PointerEvent) => {
      if (e.pointerId !== this.camPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.camLastX;
      const dy = e.clientY - this.camLastY;
      this.camLastX = e.clientX;
      this.camLastY = e.clientY;
      // Guard against huge jump deltas on pointer re-entry
      if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
        this.camDX += dx;
        this.camDY += dy;
      }
    };

    const onCamUp = (e: PointerEvent) => {
      if (e.pointerId !== this.camPointerId) return;
      this.safeReleaseCapture(camZone, e.pointerId);
      this.releaseCamera();
    };

    const onCamTouchStart = (e: TouchEvent) => {
      if (this.camPointerId !== null || this.camTouchId !== null) return;
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      this.camTouchId = t.identifier;
      this.camLastX = t.clientX;
      this.camLastY = t.clientY;
    };

    const onCamTouchMove = (e: TouchEvent) => {
      if (this.camTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.camTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.camLastX;
          const dy = t.clientY - this.camLastY;
          this.camLastX = t.clientX;
          this.camLastY = t.clientY;
          if (Math.abs(dx) < 180 && Math.abs(dy) < 180) {
            this.camDX += dx;
            this.camDY += dy;
          }
          return;
        }
      }
    };

    const onCamTouchEnd = (e: TouchEvent) => {
      if (this.camTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.camTouchId) {
          this.releaseCamera();
          return;
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
      if (code === 'Space' && !e.repeat) this.jumpQueued = true;
      if ((code === 'KeyE' || code === 'KeyF') && !e.repeat) this.interactQueued = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlurOrHide = () => {
      this.keys.clear();
      this.releaseJoystick();
      this.releaseCamera();
    };

    const onVisibility = () => {
      if (document.hidden) onBlurOrHide();
    };

    joyZone.addEventListener('pointerdown', onJoyDown);
    joyZone.addEventListener('pointermove', onJoyMove);
    joyZone.addEventListener('pointerup', onJoyUp);
    joyZone.addEventListener('pointercancel', onJoyUp);
    joyZone.addEventListener('lostpointercapture', onJoyUp);
    joyZone.addEventListener('touchstart', onJoyTouchStart, { passive: false });
    joyZone.addEventListener('touchmove', onJoyTouchMove, { passive: false });
    joyZone.addEventListener('touchend', onJoyTouchEnd);
    joyZone.addEventListener('touchcancel', onJoyTouchEnd);

    camZone.addEventListener('pointerdown', onCamDown);
    camZone.addEventListener('pointermove', onCamMove);
    camZone.addEventListener('pointerup', onCamUp);
    camZone.addEventListener('pointercancel', onCamUp);
    camZone.addEventListener('lostpointercapture', onCamUp);
    camZone.addEventListener('touchstart', onCamTouchStart, { passive: false });
    camZone.addEventListener('touchmove', onCamTouchMove, { passive: false });
    camZone.addEventListener('touchend', onCamTouchEnd);
    camZone.addEventListener('touchcancel', onCamTouchEnd);

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    this.cleanupFns.push(() => {
      joyZone.removeEventListener('pointerdown', onJoyDown);
      joyZone.removeEventListener('pointermove', onJoyMove);
      joyZone.removeEventListener('pointerup', onJoyUp);
      joyZone.removeEventListener('pointercancel', onJoyUp);
      joyZone.removeEventListener('lostpointercapture', onJoyUp);
      joyZone.removeEventListener('touchstart', onJoyTouchStart);
      joyZone.removeEventListener('touchmove', onJoyTouchMove);
      joyZone.removeEventListener('touchend', onJoyTouchEnd);
      joyZone.removeEventListener('touchcancel', onJoyTouchEnd);
      camZone.removeEventListener('pointerdown', onCamDown);
      camZone.removeEventListener('pointermove', onCamMove);
      camZone.removeEventListener('pointerup', onCamUp);
      camZone.removeEventListener('pointercancel', onCamUp);
      camZone.removeEventListener('lostpointercapture', onCamUp);
      camZone.removeEventListener('touchstart', onCamTouchStart);
      camZone.removeEventListener('touchmove', onCamTouchMove);
      camZone.removeEventListener('touchend', onCamTouchEnd);
      camZone.removeEventListener('touchcancel', onCamTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyRadius);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;

    const norm = clamped / this.joyRadius;
    const dead = 0.08;
    if (norm < dead) {
      this.moveX = 0;
      this.moveY = 0;
    } else {
      const scaled = Math.min(1, (norm - dead) / (1 - dead));
      this.moveX = Math.cos(angle) * scaled;
      this.moveY = Math.sin(angle) * scaled;
    }

    this.joyZone?.classList.add('active');
    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`;
    }
  }

  public triggerJump(): void {
    this.jumpQueued = true;
  }

  public triggerInteract(): void {
    this.interactQueued = true;
  }

  public toggleRun(): boolean {
    this.runToggle = !this.runToggle;
    return this.runToggle;
  }

  public setRunHold(hold: boolean): void {
    this.runHold = hold;
  }

  public isRunning(): boolean {
    return (
      this.runToggle ||
      this.runHold ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight')
    );
  }

  public isJoystickActive(): boolean {
    return this.joyPointerId !== null || this.joyTouchId !== null;
  }

  public sample(): InputState {
    let mx = this.moveX;
    let my = this.moveY;

    // Desktop keyboard blend
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;

    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }

    // Optional keyboard camera orbit (Q / Z / [ / ])
    let cdx = this.camDX;
    if (this.keys.has('KeyQ') || this.keys.has('BracketLeft')) cdx -= 7;
    if (this.keys.has('BracketRight') || this.keys.has('KeyC')) cdx += 7;
    const cdy = this.camDY;

    const state: InputState = {
      moveX: mx,
      moveY: my,
      running: this.isRunning(),
      cameraDeltaX: cdx,
      cameraDeltaY: cdy,
      jumpPressed: this.jumpQueued,
      interactPressed: this.interactQueued,
    };

    this.camDX = 0;
    this.camDY = 0;
    this.jumpQueued = false;
    this.interactQueued = false;
    return state;
  }

  public reset(): void {
    this.releaseJoystick();
    this.releaseCamera();
    this.camDX = 0;
    this.camDY = 0;
    this.jumpQueued = false;
    this.interactQueued = false;
  }

  public detach(): void {
    for (const fn of this.cleanupFns) fn();
    this.cleanupFns = [];
    this.joyPointerId = null;
    this.camPointerId = null;
    this.joyTouchId = null;
    this.camTouchId = null;
  }
}
