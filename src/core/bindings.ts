// ─────────────────────────────────────────────────────────────────────────────
// BINDINGS (issue #15) — which key or mouse button does what.
//
// Every action has a list of keys. The input layer asks the other way around:
// "KeyE was pressed, what does that mean?" Both answers come from one table, so
// changing it changes the whole game, including every hint on the screen.
// ─────────────────────────────────────────────────────────────────────────────

export type Action =
  | "moveForward" | "moveBack" | "moveLeft" | "moveRight" | "sprint" | "jump" | "dodge"
  | "attack" | "aim" | "nextGun" | "parry" | "power1" | "power2"
  | "interact" | "upgrades" | "mirror" | "work"
  | "emote1" | "emote2" | "emote3" | "emote4"
  | "mute" | "toggleDebug";

/** `KeyW` etc. are places on the keyboard, not letters, so AZERTY keyboards work too. Mouse0 is the left button. */
export const DEFAULT_KEYS: Record<Action, readonly string[]> = {
  moveForward: ["KeyW", "ArrowUp"],
  moveBack: ["KeyS", "ArrowDown"],
  moveLeft: ["KeyA", "ArrowLeft"],
  moveRight: ["KeyD", "ArrowRight"],
  sprint: ["ShiftLeft", "ShiftRight"],
  jump: ["Space"],
  dodge: ["AltLeft"],
  attack: ["Mouse0"],
  aim: ["Mouse2"],
  nextGun: ["KeyR"],
  parry: ["KeyE"],
  power1: ["KeyQ"],
  power2: ["KeyV"],
  interact: ["KeyF"],
  upgrades: ["KeyU"],
  mirror: ["KeyC"],
  work: ["KeyJ"],
  emote1: ["Digit1"],
  emote2: ["Digit2"],
  emote3: ["Digit3"],
  emote4: ["Digit4"],
  mute: ["KeyM"],
  toggleDebug: ["Backquote"],
};

const DEFAULTS = new Set(Object.values(DEFAULT_KEYS).flat());
/** Within reach of the left hand, and nobody's default. */
const SPARE_KEYS = ["KeyX", "KeyZ", "KeyG", "KeyT", "KeyB"];

export const ACTION_NAMES: Record<Action, string> = {
  moveForward: "Move forward", moveBack: "Move back", moveLeft: "Move left", moveRight: "Move right",
  sprint: "Sprint", jump: "Jump", dodge: "Dodge",
  attack: "Blade / fire", aim: "Aim", nextGun: "Next blaster", parry: "Parry", power1: "Gravity Well", power2: "Delegation",
  interact: "Talk / use", upgrades: "Upgrades", mirror: "Your hero", work: "Jobs and shops",
  emote1: "Emote: nod", emote2: "Emote: dance", emote3: "Emote: mock", emote4: "Emote: threaten",
  mute: "Sound on/off", toggleDebug: "Debug info",
};

export const ACTIONS = Object.keys(DEFAULT_KEYS) as Action[];

/** Esc always frees the mouse; the browser doesn't let us change that. */
const RESERVED = new Set(["Escape", "F5", "F11", "F12", "MetaLeft", "MetaRight", "OSLeft", "OSRight"]);

export class Bindings {
  /** A controller is in use: these are its names for everything. Null: keys and mouse. */
  pad: Record<Action, string> | null = null;
  private keys = new Map<Action, string[]>();

  constructor(saved: unknown = null) {
    this.reset();
    this.load(saved);
  }

  /** What this key means, if anything. */
  actionFor(code: string): Action | undefined {
    for (const [action, codes] of this.keys) if (codes.includes(code)) return action;
    return undefined;
  }

  codes(action: Action): readonly string[] {
    return this.keys.get(action) ?? [];
  }

  /** Actions no key leads to anymore. */
  get unset(): Action[] {
    return ACTIONS.filter((a) => this.codes(a).length === 0);
  }

  /**
   * Give an action this key, and only this one.
   * @returns the action that had it before and lost it, null if nobody did, or "reserved" if the key can't be used
   */
  set(action: Action, code: string): Action | null | "reserved" {
    if (RESERVED.has(code)) return "reserved";
    const before = this.actionFor(code);
    if (before && before !== action) this.keys.set(before, this.codes(before).filter((c) => c !== code));
    this.keys.set(action, [code]);
    return before && before !== action ? before : null;
  }

  reset(): void {
    for (const a of ACTIONS) this.keys.set(a, [...DEFAULT_KEYS[a]]);
  }

  /** The key's name for hints: "F", "Left Alt", "Left click". */
  label(action: Action): string {
    if (this.pad) return this.pad[action];
    const code = this.codes(action)[0];
    return code ? keyLabel(code) : "(no key)";
  }

  toJSON(): Record<string, string[]> {
    return Object.fromEntries(this.keys);
  }

  /** Takes over what makes sense and ignores the rest, so an old or broken file can't lock anyone out. */
  private load(saved: unknown): void {
    if (typeof saved !== "object" || saved === null) return;
    const used = new Set<string>();
    const next = new Map<Action, string[]>();
    for (const a of ACTIONS) {
      const codes = (saved as Record<string, unknown>)[a];
      if (!Array.isArray(codes)) continue;
      next.set(a, codes.filter((c): c is string => typeof c === "string" && !RESERVED.has(c) && !used.has(c) && !!used.add(c)));
    }
    // An action from a newer version keeps its default key. If the player already uses that one, it gets a spare.
    for (const a of ACTIONS) {
      if (next.has(a)) continue;
      const free = [...DEFAULT_KEYS[a], ...SPARE_KEYS].filter((c) => !used.has(c) && !(DEFAULTS.has(c) && !DEFAULT_KEYS[a].includes(c)));
      const keys = DEFAULT_KEYS[a].some((c) => !used.has(c)) ? free.filter((c) => DEFAULT_KEYS[a].includes(c)) : free.slice(0, 1);
      next.set(a, keys);
      for (const c of keys) used.add(c);
    }
    this.keys = next;
  }
}

/** "R or the wheel", or just the wheel for someone who uses R for something else. */
export const gunKeys = (b: Bindings): string => b.pad ? b.pad.nextGun : (b.codes("nextGun").length ? `${b.label("nextGun")} or the wheel` : "The mouse wheel");

const NAMES: Record<string, string> = {
  Mouse0: "Left click", Mouse1: "Middle click", Mouse2: "Right click", Mouse3: "Mouse 4", Mouse4: "Mouse 5",
  Space: "Space", AltLeft: "Left Alt", AltRight: "Right Alt", ShiftLeft: "Shift", ShiftRight: "Right Shift", ControlLeft: "Ctrl", ControlRight: "Right Ctrl",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Backquote: "`", Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backslash: "\\", CapsLock: "Caps Lock", Tab: "Tab", Enter: "Enter", Backspace: "Backspace",
};

export function keyLabel(code: string): string {
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "Num ");
}
