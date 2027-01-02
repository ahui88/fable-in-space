// PAD CONTROLS — a game controller, from the browser to the game.
//
// While you play it presses the same actions as keys do (core/pad.ts). In menus it moves from
// button to button: all our menus are ordinary HTML buttons, so nothing in them had to change.
// Whoever touches the keyboard or clicks gets the mouse back, and every hint changes along.

import { RUMBLE, padLabels, padNames } from "../config/padData";
import { TUNING } from "../config/tuning";
import type { Input } from "../core/input";
import { PadActions, PadReader, type Way } from "../core/pad";
import type { Settings } from "../core/settings";

interface Around {
  isFlying: boolean;
  /** One of the screens you reach with View. */
  hasPages: boolean;
}

interface Calls {
  /** Hints have to change. */
  switched: (on: boolean) => void;
  resume: () => void;
  paused: () => void;
  /** The next or last of: jobs, upgrades, your hero. */
  page: (by: 1 | -1) => void;
  /** Look at the nearest robot. */
  snap: () => void;
}

export class PadControls {
  private reader = new PadReader();
  private actions = new PadActions();
  private at: number | null = null;
  private id = "";
  private wasPlaying = false;
  private readonly chooser = document.createElement("div");

  constructor(private readonly input: Input, private readonly settings: Settings, private readonly calls: Calls) {
    const style = document.createElement("style");
    style.textContent = `body.pad :is(button, input, select):focus { outline: 3px solid #fff !important; outline-offset: 2px; box-shadow: 0 0 0 6px #0009; }
      #gestures { position: fixed; z-index: 6; left: 50%; bottom: 176px; transform: translateX(-50%); display: none; gap: 8px; font: 600 15px/1.2 system-ui, sans-serif; color: #fff4e2; pointer-events: none; }
      #gestures.on { display: flex; } #gestures span { background: #1a1210e0; border: 1px solid #c98a4a; border-radius: 8px; padding: 8px 14px; } #gestures b { color: #ffc880; margin-right: 7px; }`;
    this.chooser.id = "gestures";
    document.head.append(style);
    document.body.append(this.chooser);
    const back = (e: Event) => e.isTrusted && this.use(false);
    window.addEventListener("keydown", back, true);
    window.addEventListener("mousedown", back, true);
    window.addEventListener("touchstart", back, { capture: true, passive: true });
    window.addEventListener("gamepaddisconnected", (e) => {
      if (e.gamepad.index !== this.at || !input.isPad) return;
      input.pauseTouch(); // the battery is empty, not the hero
      this.calls.paused();
    });
  }

  private find(): Gamepad | null {
    let list: (Gamepad | null)[] = [];
    try {
      list = [...(navigator.getGamepads?.() ?? [])];
    } catch {
      return null; // some frames don't allow it
    }
    const all = list.filter((p): p is Gamepad => !!p && p.connected && p.buttons.length >= 12);
    const busy = all.find((p) => p.index !== this.at && p.buttons.some((b) => b.pressed));
    return busy ?? all.find((p) => p.index === this.at) ?? all[0] ?? null;
  }

  private use(on: boolean): void {
    if (this.input.isPad === on) return;
    this.input.isPad = on;
    this.settings.bindings.pad = on ? padLabels(this.id) : null;
    document.body.classList.toggle("pad", on);
    this.actions.clear();
    this.chooser.classList.remove("on");
    if (!on) this.input.setStick(0, 0, false);
    const n = padNames(this.id);
    this.chooser.innerHTML = ([["A", "Nod"], ["B", "Dance"], ["X", "Mock"], ["Y", "Threaten"]] as const).map(([b, what]) => `<span><b>${n[b]}</b>${what}</span>`).join("");
    this.calls.switched(on);
  }

  /** Call once per drawn frame, before anybody asks the input. */
  update(dt: number, around: Around): void {
    const pad = this.find();
    if (!pad) return;
    if (pad.index !== this.at) {
      this.at = pad.index;
      this.id = pad.id;
      this.reader = new PadReader();
    }
    const news = this.reader.read(pad, Math.min(dt, 0.1));
    const { input } = this;
    if (!input.isPad) {
      if (!news.isUsed || input.isTouch) return;
      this.use(true);
      if (!input.isPointerLocked && input.started && !input.menuOpen && !input.isAtTitle) return this.calls.resume();
      this.focusFirst();
      return; // the press that wakes it does nothing else
    }
    const isPlaying = input.hasMouse && !input.isAtTitle;
    if (isPlaying !== this.wasPlaying) this.actions.clear();
    this.wasPlaying = isPlaying;
    if (!isPlaying) {
      input.setStick(0, 0, false);
      this.chooser.classList.remove("on");
      return this.menu(news.way, news.down, around);
    }
    if (news.down.includes("MENU")) {
      input.pauseTouch();
      this.calls.paused();
      return;
    }
    if (input.isListening) {
      if (news.way === "up" || news.way === "down") input.tell(news.way === "up" ? "ArrowUp" : "ArrowDown");
      if (news.down.some((b) => b === "A" || b === "X" || b === "Y" || b === "RT")) input.tell("Enter");
      return;
    }
    const a = this.actions.step(news, dt, around.isFlying);
    for (const x of a.press) input.pressTouch(x);
    for (const x of a.release) input.releaseTouch(x);
    input.setStick(news.move.x, news.move.y, a.sprint);
    if (news.look.x || news.look.y) input.lookTouch(news.look.x / TUNING.camera.mouseSensitivity, news.look.y / TUNING.camera.mouseSensitivity);
    if (a.gun) input.turnWheel(a.gun);
    if (a.snap && !around.isFlying) this.calls.snap();
    if (news.down.includes("VIEW") && !around.isFlying) {
      input.pressTouch("upgrades");
      input.releaseTouch("upgrades");
    }
    this.chooser.classList.toggle("on", this.actions.isChoosingGesture);
  }

  /** A sound was played: how does it feel? */
  feel(sound: string, near: number): void {
    const r = RUMBLE[sound];
    const strength = this.settings.rumble * near;
    if (!r || !this.input.isPad || strength <= 0 || this.at === null) return;
    const motor = navigator.getGamepads?.()[this.at]?.vibrationActuator;
    motor?.playEffect?.("dual-rumble", { strongMagnitude: Math.min(1, r[0] * strength), weakMagnitude: Math.min(1, r[1] * strength), duration: r[2] })?.catch?.(() => {});
  }

  // ── Menus ───────────────────────────────────────────────────────────────

  /** The menu on top: of everything with a button in it, the one in front. */
  private top(): HTMLElement | null {
    let best: HTMLElement | null = null;
    let z = -1;
    for (const el of document.body.children) {
      if (!(el instanceof HTMLElement) || ["game", "hud", "story", "touch", "real-panel"].includes(el.id) || !list(el).length) continue;
      const n = Number(getComputedStyle(el).zIndex) || 0;
      if (n >= z) [best, z] = [el, n];
    }
    return best;
  }

  private focusFirst(): void {
    const menu = this.top();
    if (!menu || menu.contains(document.activeElement)) return;
    (menu.querySelector<HTMLElement>("button.main:not([disabled])") ?? list(menu)[0])?.focus();
  }

  private menu(way: Way | null, down: readonly string[], around: Around): void {
    const { input } = this;
    if (down.includes("B") || (down.includes("VIEW") && around.hasPages)) {
      if (input.isPaused && !document.querySelector("#settings[style*=block]")) return this.calls.resume();
      press("Escape");
      setTimeout(() => this.focusFirst(), 30);
      return;
    }
    if (down.includes("MENU") && input.isPaused) return this.calls.resume();
    if (around.hasPages && (down.includes("LB") || down.includes("RB"))) {
      this.calls.page(down.includes("RB") ? 1 : -1);
      return this.focusFirst();
    }
    const menu = this.top();
    const here = document.activeElement as HTMLElement | null;
    const isIn = !!menu && !!here && menu.contains(here);
    if (down.includes("A") || down.includes("X")) {
      if (isIn) here.click();
      else if (menu?.id === "shift") press("Space"); // swinging a pickaxe
      else if (input.isPaused) this.calls.resume();
      // The old button may be gone now: stand on the new ones.
      setTimeout(() => this.focusFirst(), 30);
      return;
    }
    if (!way || !menu) return;
    if (!isIn) return this.focusFirst();
    if ((way === "left" || way === "right") && nudge(here, way === "right" ? 1 : -1)) return;
    const next = nearest(here, list(menu), way);
    next?.focus();
    next?.scrollIntoView({ block: "nearest" });
  }
}

const press = (code: string) => window.dispatchEvent(new KeyboardEvent("keydown", { code, key: code === "Space" ? " " : code, bubbles: true, cancelable: true }));

/** Everything you could click in there right now. */
function list(menu: HTMLElement): HTMLElement[] {
  return [...menu.querySelectorAll<HTMLElement>("button, input, select, a[href], [tabindex='0']")].filter((e) => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden");
}

/** Sliders and lists change with left and right. */
function nudge(e: HTMLElement, by: number): boolean {
  if (e instanceof HTMLInputElement && e.type === "range") e.value = String(Number(e.value) + by * Number(e.step || 1));
  else if (e instanceof HTMLSelectElement) e.selectedIndex = Math.max(0, Math.min(e.options.length - 1, e.selectedIndex + by));
  else return false;
  e.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

/** The next one in that direction. Straight ahead beats a bit to the side. */
export function nearest<T extends { getBoundingClientRect(): { left: number; right: number; top: number; bottom: number } }>(from: T, all: T[], way: Way): T | null {
  const a = from.getBoundingClientRect();
  const isUpright = way === "up" || way === "down";
  let best: T | null = null;
  let least = Infinity;
  for (const e of all) {
    if (e === from) continue;
    const b = e.getBoundingClientRect();
    const along = way === "down" ? b.top - a.bottom : way === "up" ? a.top - b.bottom : way === "right" ? b.left - a.right : a.left - b.right;
    if (along < -4) continue;
    const aside = isUpright ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
    const middle = isUpright ? Math.abs(a.left + a.right - b.left - b.right) / 2 : Math.abs(a.top + a.bottom - b.top - b.bottom) / 2;
    const far = along + aside * 2.5 + middle * 0.15;
    if (far < least) [best, least] = [e, far];
  }
  return best;
}
