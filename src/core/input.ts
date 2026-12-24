// ─────────────────────────────────────────────────────────────────────────────
// INPUT — the "action" layer.
//
// Game code never asks "is W pressed?". It asks "is the player moving
// forward?" or "did they press jump this frame?". Keys map to actions here,
// in one table. That's what makes gamepad support (or rebinding keys) a
// drop-in change later: add another source that sets the same actions.
// Touch is such a source: ui/touchControls.ts calls the ...Touch methods below.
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
  | "dodge"
  | "parry"
  | "startWave"
  | "mute"
  | "upgrades"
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
  AltLeft: "dodge",
  KeyE: "parry",
  KeyF: "startWave",
  KeyM: "mute",
  KeyU: "upgrades",
  Backquote: "toggleDebug",
};

/** Default mouse buttons (numbers come from the browser: 0 = left, 1 = middle, 2 = right). */
const MOUSE_BINDINGS: Record<number, Action> = {
  0: "attack",
  2: "aim",
};

/** Without mouse capture, the camera keeps turning while the cursor is this close to the edge (0..1). */
const EDGE_ZONE = 0.1;
/** ...at this many pixels of mouse movement per second. */
const EDGE_SPEED = 700;

export class Input {
  private held = new Set<Action>();
  private pressedThisFrame = new Set<Action>();
  /** Presses waiting for the next gameplay tick (see wasPressedThisTick). */
  private pressedForTick = new Set<Action>();
  private mouseDX = 0;
  private mouseDY = 0;
  private edgeX = 0;
  private edgeY = 0;
  private canvas: HTMLCanvasElement;
  /**
   * True if the browser refused to capture the mouse (some embedded previews do).
   * Moving the mouse still turns the camera, and resting it near an edge keeps turning.
   */
  freeLookMode = false;
  /** True once the browser has let us capture the mouse, which proves a refusal is only temporary. */
  private captureWorks = false;
  /** A menu is open: mouse and keys belong to it, except the key that closes it. */
  menuOpen = false;
  /** True once the player has clicked into the game at least once. */
  started = false;
  /** Playing with fingers: there's no mouse to capture. */
  isTouch = false;
  private touchPaused = false;
  private stick = { x: 0, y: 0 };

  /** Ask for the mouse. Only works right after a click or key press. */
  readonly capture: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    window.addEventListener("keydown", (e) => {
      const action = KEY_BINDINGS[e.code];
      if (this.menuOpen && action !== "upgrades") return;
      // Left Alt is our dodge, so while playing we block the browser's Alt shortcuts
      // (Alt+D: address bar, Alt+E: menu...). Alt+F4 still closes the window.
      if (action || (e.altKey && this.hasMouse && e.code !== "F4")) e.preventDefault();
      if (action && !e.repeat) this.press(action);
    });
    window.addEventListener("keyup", (e) => {
      const action = KEY_BINDINGS[e.code];
      if (!action || this.menuOpen) return;
      e.preventDefault(); // letting go of Alt by itself would open the browser's menu
      this.held.delete(action);
    });

    // Mouse buttons only count once the game has the mouse. That's why the
    // click that starts the game doesn't also swing the blade.
    canvas.addEventListener("mousedown", (e) => {
      const action = MOUSE_BINDINGS[e.button];
      if (action && this.hasMouse) this.press(action);
    });
    window.addEventListener("mouseup", (e) => {
      const action = MOUSE_BINDINGS[e.button];
      if (action) this.held.delete(action);
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault()); // right mouse is ours

    // Losing focus (Alt+Tab) or the mouse (Esc) releases everything, so the
    // hero doesn't keep running, aiming or firing by itself.
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.isTouch) this.pauseTouch(); // a phone call, or another app
    });
    document.addEventListener("pointerlockchange", () => {
      if (this.isPointerLocked) {
        this.captureWorks = true;
        this.freeLookMode = false;
      } else this.releaseAll();
    });

    // Click the game to capture the mouse (pointer lock). Esc releases it.
    // Chrome refuses for about a second after Esc. If capture has worked before, we just
    // keep showing "Click to play" until it works again, rather than using the fallback.
    const onRefused = () => {
      if (!this.captureWorks) this.freeLookMode = true;
    };
    this.capture = () => {
      this.started = true;
      this.touchPaused = false;
      if (this.isPointerLocked || this.isTouch) return;
      try {
        const p = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
        p?.catch?.(onRefused);
      } catch {
        onRefused();
      }
    };
    canvas.addEventListener("click", this.capture);
    document.addEventListener("pointerlockerror", onRefused);

    document.addEventListener("mousemove", (e) => {
      if (!this.hasMouse) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
      this.edgeX = edgePush(e.clientX / window.innerWidth);
      this.edgeY = edgePush(e.clientY / window.innerHeight);
    });
    document.addEventListener("mouseleave", () => (this.edgeX = this.edgeY = 0));
  }

  get isPointerLocked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** True while mouse movement and buttons belong to the game. */
  get hasMouse(): boolean {
    if (this.isTouch) return this.started && !this.touchPaused && !this.menuOpen;
    return !this.menuOpen && (this.isPointerLocked || (this.freeLookMode && this.started));
  }

  /** True while the action's key or button is held down. */
  isHeld(action: Action): boolean {
    return this.held.has(action);
  }

  /** True only on the first FRAME the action was pressed. For menus and other per-frame code. */
  wasPressed(action: Action): boolean {
    return this.pressedThisFrame.has(action);
  }

  /**
   * True on the first gameplay TICK after the action was pressed. Use this in gameplay.
   *
   * Why not wasPressed? Frames and ticks don't line up. A 144 Hz screen draws
   * some frames with no tick, so a press on such a frame would be lost. Here a
   * press waits for the next tick, and then counts exactly once.
   */
  wasPressedThisTick(action: Action): boolean {
    return this.pressedForTick.has(action);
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
    x += this.stick.x;
    y += this.stick.y;
    const len = Math.hypot(x, y);
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  /** Mouse movement since last frame, in pixels. Reading it resets it. */
  consumeMouseDelta(frameSeconds: number): { dx: number; dy: number } {
    const d = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    if (this.hasMouse && !this.isPointerLocked && !this.isTouch) {
      d.dx += this.edgeX * EDGE_SPEED * frameSeconds;
      d.dy += this.edgeY * EDGE_SPEED * frameSeconds;
    }
    return d;
  }

  /** Call at the very end of each gameplay tick. */
  endTick(): void {
    this.pressedForTick.clear();
  }

  /** Call once at the very end of each frame. */
  endFrame(): void {
    this.pressedThisFrame.clear();
  }

  private press(action: Action): void {
    if (this.held.has(action)) return; // keyboards repeat a held key; that isn't a new press
    this.held.add(action);
    this.pressedThisFrame.add(action);
    this.pressedForTick.add(action);
  }

  // ── Touch ──────────────────────────────────────────────────────────────────

  /** Something on the screen was pressed. */
  pressTouch(action: Action): void {
    this.press(action);
  }

  releaseTouch(action: Action): void {
    this.held.delete(action);
  }

  /** For actions you'd hold on a keyboard: one tap on, one tap off. */
  toggleTouch(action: Action): void {
    if (this.held.has(action)) this.held.delete(action);
    else this.press(action);
  }

  /** @param x,y -1..1. Less than a full push walks slower. */
  setStick(x: number, y: number, sprint: boolean): void {
    this.stick = { x, y };
    if (sprint) this.held.add("sprint");
    else if (this.isTouch) this.held.delete("sprint");
  }

  /** Turn the camera, in pixels of mouse movement. */
  lookTouch(dx: number, dy: number): void {
    this.mouseDX += dx;
    this.mouseDY += dy;
  }

  pauseTouch(): void {
    this.touchPaused = true;
    this.releaseAll();
  }

  /** Hand the mouse to a menu, or take it back. */
  setMenu(open: boolean): void {
    this.menuOpen = open;
    this.releaseAll();
    if (open) document.exitPointerLock?.();
    else this.capture();
  }

  private releaseAll(): void {
    this.held.clear();
    this.pressedForTick.clear();
    this.stick = { x: 0, y: 0 };
    this.edgeX = this.edgeY = 0;
  }
}

/** -1..1: how far into the edge zone a 0..1 screen position is; 0 anywhere else. */
function edgePush(p: number): number {
  if (p < EDGE_ZONE) return -(EDGE_ZONE - p) / EDGE_ZONE;
  if (p > 1 - EDGE_ZONE) return (p - (1 - EDGE_ZONE)) / EDGE_ZONE;
  return 0;
}
