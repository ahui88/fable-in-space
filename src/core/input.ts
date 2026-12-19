// ─────────────────────────────────────────────────────────────────────────────
// INPUT — the "action" layer.
//
// Game code never asks "is W pressed?". It asks "is the player moving
// forward?" or "did they press jump this frame?". Keys map to actions here,
// in one table. That's what makes gamepad support (or rebinding keys) a
// drop-in change later: add another source that sets the same actions.
// ─────────────────────────────────────────────────────────────────────────────

export type Action =
  | "moveForward"
  | "moveBack"
  | "moveLeft"
  | "moveRight"
  | "sprint"
  | "jump"
  | "toggleDebug";

/** Default keyboard bindings. `KeyW` etc. are physical key positions, so AZERTY keyboards work too. */
const KEY_BINDINGS: Record<string, Action> = {
  KeyW: "moveForward",
  ArrowUp: "moveForward",
  KeyS: "moveBack",
  ArrowDown: "moveBack",
  KeyA: "moveLeft",
  ArrowLeft: "moveLeft",
  KeyD: "moveRight",
  ArrowRight: "moveRight",
  ShiftLeft: "sprint",
  ShiftRight: "sprint",
  Space: "jump",
  Backquote: "toggleDebug",
};

export class Input {
  private held = new Set<Action>();
  private pressedThisFrame = new Set<Action>();
  private mouseDX = 0;
  private mouseDY = 0;
  private canvas: HTMLCanvasElement;
  private dragging = false;
  /** True if mouse capture is unavailable and we're using click-and-drag to look instead. */
  dragLookMode = false;
  /** True once the player has clicked into the game at least once. */
  started = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    window.addEventListener("keydown", (e) => {
      const action = KEY_BINDINGS[e.code];
      if (!action) return;
      e.preventDefault();
      if (!this.held.has(action)) this.pressedThisFrame.add(action);
      this.held.add(action);
    });

    window.addEventListener("keyup", (e) => {
      const action = KEY_BINDINGS[e.code];
      if (action) this.held.delete(action);
    });

    // If the window loses focus, release everything so the hero doesn't keep running.
    window.addEventListener("blur", () => this.held.clear());

    // Click the game to capture the mouse (pointer lock). Esc releases it.
    canvas.addEventListener("click", () => {
      this.started = true;
      if (!this.isPointerLocked && !this.dragLookMode) {
        try {
          const p = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
          p?.catch?.(() => (this.dragLookMode = true));
        } catch {
          this.dragLookMode = true;
        }
      }
    });
    // Some embedded previews don't allow pointer lock: fall back to click-and-drag to look.
    document.addEventListener("pointerlockerror", () => (this.dragLookMode = true));
    canvas.addEventListener("mousedown", () => (this.dragging = true));
    window.addEventListener("mouseup", () => (this.dragging = false));

    document.addEventListener("mousemove", (e) => {
      if (!this.isPointerLocked && !(this.dragLookMode && this.dragging)) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
  }

  get isPointerLocked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** True while the action's key is held down. */
  isHeld(action: Action): boolean {
    return this.held.has(action);
  }

  /** True only on the first frame the action was pressed. */
  wasPressed(action: Action): boolean {
    return this.pressedThisFrame.has(action);
  }

  /**
   * Movement intent as a 2D vector: x = right(+)/left(-), y = forward(+)/back(-).
   * Length is at most 1, so diagonal movement isn't faster.
   */
  getMoveAxis(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isHeld("moveForward")) y += 1;
    if (this.isHeld("moveBack")) y -= 1;
    if (this.isHeld("moveRight")) x += 1;
    if (this.isHeld("moveLeft")) x -= 1;
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  /** Mouse movement since last frame, in pixels. Reading it resets it. */
  consumeMouseDelta(): { dx: number; dy: number } {
    const d = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return d;
  }

  /** Call once at the very end of each frame. */
  endFrame(): void {
    this.pressedThisFrame.clear();
  }
}
