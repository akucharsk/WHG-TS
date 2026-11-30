/** Keyboard (arrows / WASD), an on-screen touch stick, and gamepads, merged into one 8-way direction. */
export class InputState {
  private readonly keys = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private stickPointer: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  /** Touch steering is only live while a level is being played. */
  touchEnabled = false;

  constructor(private readonly surface: HTMLElement, private readonly stick: HTMLElement) {
    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    surface.addEventListener('pointerdown', (e) => this.stickStart(e));
    window.addEventListener('pointermove', (e) => this.stickMove(e));
    window.addEventListener('pointerup', (e) => this.stickEnd(e));
    window.addEventListener('pointercancel', (e) => this.stickEnd(e));
  }

  clear(): void {
    this.keys.clear();
    this.stickEnd(null);
  }

  direction(): { x: number; y: number } {
    const k = this.keys;
    let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    let y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    if (x === 0 && y === 0) {
      x = this.stickX;
      y = this.stickY;
    }
    if (x === 0 && y === 0) [x, y] = this.gamepad();
    return { x, y };
  }

  private gamepad(): [number, number] {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const b = (i: number): boolean => pad.buttons[i]?.pressed ?? false;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const x = (b(15) || ax > 0.4 ? 1 : 0) - (b(14) || ax < -0.4 ? 1 : 0);
      const y = (b(13) || ay > 0.4 ? 1 : 0) - (b(12) || ay < -0.4 ? 1 : 0);
      if (x || y) return [x, y];
    }
    return [0, 0];
  }

  private stickStart(e: PointerEvent): void {
    if (!this.touchEnabled || e.pointerType === 'mouse' || this.stickPointer !== null) return;
    this.stickPointer = e.pointerId;
    this.stickOrigin = { x: e.clientX, y: e.clientY };
    const box = this.surface.getBoundingClientRect();
    this.stick.style.left = `${e.clientX - box.left}px`;
    this.stick.style.top = `${e.clientY - box.top}px`;
    this.stick.hidden = false;
    this.setKnob(0, 0);
    e.preventDefault();
  }

  private stickMove(e: PointerEvent): void {
    if (e.pointerId !== this.stickPointer) return;
    const vx = e.clientX - this.stickOrigin.x;
    const vy = e.clientY - this.stickOrigin.y;
    const len = Math.hypot(vx, vy);
    if (len < 10) {
      this.stickX = this.stickY = 0;
    } else {
      // sin(22.5°) ≈ 0.38 splits the circle into eight equal sectors.
      this.stickX = vx / len > 0.38 ? 1 : vx / len < -0.38 ? -1 : 0;
      this.stickY = vy / len > 0.38 ? 1 : vy / len < -0.38 ? -1 : 0;
    }
    const reach = Math.min(len, 36);
    this.setKnob(len ? (vx / len) * reach : 0, len ? (vy / len) * reach : 0);
  }

  private stickEnd(e: PointerEvent | null): void {
    if (e && e.pointerId !== this.stickPointer) return;
    this.stickPointer = null;
    this.stickX = this.stickY = 0;
    this.stick.hidden = true;
  }

  private setKnob(x: number, y: number): void {
    const knob = this.stick.firstElementChild as HTMLElement | null;
    if (knob) knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
  }
}
