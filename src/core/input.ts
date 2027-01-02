// ─────────────────────────────────────────────────────────────────────────────
// INPUT — the "action" layer.
//
// Game code never asks "is W pressed?". It asks "is the player moving
// forward?" or "did they press jump this frame?". Which key means what is in
// bindings.ts, and the player can change it.
// Touch is such a source: ui/touchControls.ts calls the ...Touch methods below.
// A game controller is another: ui/padControls.ts reads it and calls the same methods.
// ─────────────────────────────────────────────────────────────────────────────

import type { Action, Bindings } from "./bindings";
export type { Action } from "./bindings";

/** Without mouse capture, the camera keeps turning while the cursor is this close to the edge (0..1). */
const EDGE_ZONE = 0.1;
/** ...at this many pixels of mouse movement per second. */
const EDGE_SPEED = 700;

export class Input {
  private held = new Set<Action>();
  private pressedThisFrame = new Set<Action>();
  /** Presses waiting for the next gameplay tick (see wasPressedThisTick). */
  private pressedForTick = new Set<Action>();
  private wheel = 0;
  private lastWheel = 0;
  private lastNotch = 0;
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
  /** The title screen is up: nothing here is for the game. */
  isAtTitle = false;
  /** Playing with fingers: there's no mouse to capture. */
  isTouch = false;
  /** Playing with a game controller: it needs no mouse either. */
  isPad = false;
  private touchPaused = false;
  private stick = { x: 0, y: 0 };

  /** Ask for the mouse. Only works right after a click or key press. */
  readonly capture: () => void;

  /** Someone is talking: keys go to the conversation, and the hero stands still. */
  private listener: ((code: string) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, readonly bindings: Bindings) {
    this.canvas = canvas;

    window.addEventListener("keydown", (e) => {
      const action = bindings.actionFor(e.code);
      // Menus listen for themselves, names contain a W now and then, and a key pressed while paused does nothing.
      const isTyping = e.target instanceof HTMLElement && e.target.closest("input, button") !== null;
      if (this.menuOpen || this.isAtTitle || isTyping || (this.started && !this.hasMouse)) return;
      if (this.listener && this.hasMouse && e.code !== "Escape") {
        e.preventDefault();
        if (!e.repeat) this.listener(e.code);
        return;
      }
      // Left Alt is our dodge, so while playing we block the browser's Alt shortcuts
      // (Alt+D: address bar, Alt+E: menu...). Alt+F4 still closes the window.
      if (action || (e.altKey && this.hasMouse && e.code !== "F4")) e.preventDefault();
      if (action && !e.repeat) this.press(action);
    });
    window.addEventListener("keyup", (e) => {
      const action = bindings.actionFor(e.code);
      if (!action || this.menuOpen) return;
      e.preventDefault(); // letting go of Alt by itself would open the browser's menu
      this.held.delete(action);
    });

    // Mouse buttons only count once the game has the mouse. That's why the
    // click that starts the game doesn't also swing the blade.
    canvas.addEventListener("mousedown", (e) => {
      if (!this.hasMouse) return;
      if (this.listener) return this.listener(`Mouse${e.button}`);
      const action = bindings.actionFor(`Mouse${e.button}`);
      if (action) this.press(action);
    });
    window.addEventListener("mouseup", (e) => {
      const action = bindings.actionFor(`Mouse${e.button}`);
      if (action) this.held.delete(action);
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault()); // right mouse is ours

    // One notch of a wheel is one step. A touchpad sends a flood of small ones: a whole flick is one step.
    canvas.addEventListener("wheel", (e) => {
      if (!this.hasMouse || this.listener) return;
      e.preventDefault();
      const by = e.deltaY || e.deltaX; // with Shift held (sprinting), some systems scroll sideways
      const now = performance.now();
      const isNotch = e.deltaMode !== 0 || Math.abs(by) >= 90;
      const isNew = isNotch ? now - this.lastNotch > 90 : now - this.lastWheel > 200;
      this.lastWheel = now;
      if (!isNew || Math.abs(by) < 2) return;
      this.lastNotch = now;
      this.wheel = Math.sign(by);
    }, { passive: false });

    // Losing focus (Alt+Tab) or the mouse (Esc) releases everything, so the
    // hero doesn't keep running, aiming or firing by itself.
    window.addEventListener("blur", () => this.releaseAll());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && (this.isTouch || this.isPad)) this.pauseTouch(); // a phone call, or another app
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
      if (this.isPointerLocked || this.isTouch || this.isPad) return;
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
    if (this.isTouch || this.isPad) return this.started && !this.touchPaused && !this.menuOpen;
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
    if (this.listener) return { dx: 0, dy: 0 };
    if (this.hasMouse && !this.isPointerLocked && !this.isTouch && !this.isPad) {
      d.dx += this.edgeX * EDGE_SPEED * frameSeconds;
      d.dy += this.edgeY * EDGE_SPEED * frameSeconds;
    }
    return d;
  }

  /** 1 = the wheel went down one step, -1 = up. Reading it resets it. */
  consumeWheel(): number {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }

  /** Call at the very end of each gameplay tick. */
  endTick(): void {
    this.pressedForTick.clear();
  }

  /** Call once at the very end of each frame. */
  endFrame(): void {
    this.pressedThisFrame.clear();
  }

  /** While someone talks, all keys and clicks go here. Null: back to playing. */
  listen(to: ((code: string) => void) | null): void {
    this.listener = to;
    this.releaseAll();
  }

  get isListening(): boolean {
    return this.listener !== null;
  }

  private press(action: Action): void {
    if (this.listener) return;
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
    this.stick = this.listener ? { x: 0, y: 0 } : { x, y };
    if (sprint && !this.listener) this.held.add("sprint");
    else if (this.isTouch || this.isPad) this.held.delete("sprint");
  }

  /** Turn the camera, in pixels of mouse movement. */
  lookTouch(dx: number, dy: number): void {
    this.mouseDX += dx;
    this.mouseDY += dy;
  }

  /** One step of the wheel, from something that isn't one. */
  turnWheel(by: number): void {
    this.wheel = by;
  }

  /** To whoever is listening (a conversation). Nobody: nothing happens. */
  tell(code: string): void {
    this.listener?.(code);
  }

  get isPaused(): boolean {
    return this.started && !this.hasMouse && !this.menuOpen;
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
