// ─────────────────────────────────────────────────────────────────────────────
// INPUT — the "action" layer.
//
// Game code never asks "is W pressed?". It asks "is the player moving
// forward?" or "did they press jump this frame?". Keys and mouse buttons map
// to actions here, in two small tables. That's what makes gamepad support (or rebinding keys) a
// drop-in change later: add another source that sets the same actions.
// ─────────────────────────────────────────────────────────────────────────────

export type Action =
  | "moveForward"
  | "moveBack"
  | "moveLeft"
  | "moveRight"
  | "sprint"
  | "jump"
  | "attack"
  | "aim"
  | "power1"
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
  KeyQ: "power1",
  Backquote: "toggleDebug",
};

/** Mouse buttons: 0 = left, 1 = middle, 2 = right. */
const MOUSE_BINDINGS: Record<number, Action> = {
  0: "attack",
  2: "aim",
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
  /** True on a frame where every button was let go because the game lost focus (Esc, switching windows). */
  interrupted = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    window.addEventListener("keydown", (e) => {
      const action = KEY_BINDINGS[e.code];
      if (!action) return;
      e.preventDefault();
      this.press(action);
    });

    window.addEventListener("keyup", (e) => {
      const action = KEY_BINDINGS[e.code];
      if (action) this.held.delete(action);
    });

    // If the window loses focus, release everything so the hero doesn't keep running.
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("pointerlockchange", () => {
      if (!this.isPointerLocked) this.releaseAll();
    });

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
    canvas.addEventListener("mousedown", (e) => {
      this.dragging = true;
      // Ignore buttons until the game has the mouse, so "click to play" isn't an attack.
      const playing = this.isPointerLocked || (this.dragLookMode && this.started);
      const action = MOUSE_BINDINGS[e.button];
      if (playing && action) this.press(action);
    });
    window.addEventListener("mouseup", (e) => {
      this.dragging = false;
      const action = MOUSE_BINDINGS[e.button];
      if (action) this.held.delete(action);
    });
    // Right-click aims, so don't open the browser's menu over the game.
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    document.addEventListener("mousemove", (e) => {
      if (!this.isPointerLocked && !(this.dragLookMode && this.dragging)) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
  }

  private press(action: Action): void {
    if (!this.held.has(action)) this.pressedThisFrame.add(action);
    this.held.add(action);
  }

  private releaseAll(): void {
    this.held.clear();
    this.pressedThisFrame.clear();
    this.interrupted = true;
  }

  get isPointerLocked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** True while the action's key or button is held down. */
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
    this.interrupted = false;
  }
}
