// ─────────────────────────────────────────────────────────────────────────────
// TOUCH CONTROLS — play on a phone or tablet.
//
//   left thumb:  a stick that appears where you put it. Push past its edge to sprint.
//   right thumb: drag anywhere to look around, tap the buttons to fight.
//                You can also start on a button and drag: hold FIRE and aim with one thumb.
//
// It only feeds core/input.ts, the same way keys and mouse do. The game itself doesn't
// know (or care) that you're on a phone.
// ─────────────────────────────────────────────────────────────────────────────

import { TUNING } from "../config/tuning";
import type { Action, Input } from "../core/input";
import { readStick } from "../core/stick";

type ButtonId = "attack" | "aim" | "nextGun" | "dodge" | "parry" | "jump" | "power1" | "power2" | "interact" | "upgrades" | "mute" | "pause" | "emotes" | "emote1" | "emote2" | "emote3" | "emote4";

/** Everything that can change on the buttons while playing. */
export interface TouchInfo {
  aiming: boolean;
  /** 0..1 until the power is ready again. */
  powerWait: number;
  powerLeft: number;
  /** The Gravity Well is armed: the big button casts it. */
  placing: boolean;
  /** The second power, once he has it. */
  second: { left: number; cooldown: number; isOn: boolean } | null;
  /** What the use button does right now, e.g. "TALK". Empty: nothing to use. */
  use: string;
  /** There are people to gesture at. */
  hasEmotes: boolean;
  canUpgrade: boolean;
  /** He has more than one blaster. */
  canSwap: boolean;
  muted: boolean;
  /** In the ship: the same buttons do other things. */
  flying: boolean;
}

interface Finger {
  role: "stick" | "look" | ButtonId;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** A finger on a button only starts turning the camera after a real drag. */
  looks: boolean;
}

export class TouchControls {
  private root = document.createElement("div");
  private fingers = new Map<number, Finger>();
  private parts = new Map<string, HTMLElement>();
  private last = "";
  private emotesOpen = false;
  private flying = false;

  /** @param onTap something was tapped. Browsers allow sound and full screen only right then. */
  constructor(private readonly input: Input, private readonly onTap: () => void) {
    const button = (id: ButtonId, label: string) => `<button type="button" tabindex="-1" data-id="${id}"><span>${label}</span></button>`;
    this.root.id = "touch";
    this.root.innerHTML = `
      <style>
        #touch { position: fixed; inset: 0; display: none; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
          font: 700 11px/1 system-ui, sans-serif; letter-spacing: .04em; color: #e8f4ff; }
        #touch .fight, #touch .top { position: absolute; }
        #touch .fight { right: env(safe-area-inset-right); bottom: env(safe-area-inset-bottom); }
        #touch .top { top: calc(8px + env(safe-area-inset-top)); right: calc(10px + env(safe-area-inset-right)); display: flex; gap: 8px; }
        #touch.waiting .fight, #touch.waiting .top, #touch.waiting .stick { visibility: hidden; }
        #touch button { font: inherit; letter-spacing: inherit; color: inherit; padding: 0; margin: 0; background: #0b1430a8; border: 2px solid #8fc7ff88; touch-action: none; -webkit-tap-highlight-color: transparent; }
        #touch .fight button { position: absolute; width: 60px; height: 60px; border-radius: 50%; transform: translate(50%, 50%); }
        #touch .fight button[data-id="attack"] { width: 86px; height: 86px; font-size: 14px; border-color: #7fe3ff; background: #0e3a55b8; }
        #touch .fight button[data-id="nextGun"] { width: 48px; height: 48px; font-size: 10px; border-color: #b8f06a; }
        #touch .fight button[data-id="parry"] { border-color: #ffcf5a; }
        #touch .fight button[data-id="power1"], #touch .fight button[data-id="power2"] { border-color: #b98cff; }
        #touch .fight button[data-id="power2"] { width: 56px; height: 56px; font-size: 10px; letter-spacing: 0; }
        #touch .top button { min-width: 44px; height: 40px; padding: 0 12px; border-radius: 8px; }
        #touch .emotes { position: absolute; display: none; gap: 8px; top: calc(56px + env(safe-area-inset-top)); right: calc(10px + env(safe-area-inset-right)); }
        #touch .emotes.open { display: flex; }
        #touch .emotes button { min-width: 44px; height: 40px; padding: 0 12px; border-radius: 8px; }
        #touch .top button[data-id="interact"] { background: #ffb13d; border-color: #ffb13d; color: #2a1608; }
        @media (orientation: portrait) { #touch .emotes { top: calc(156px + env(safe-area-inset-top)); } #touch .top button { padding: 0 9px; } #touch .top button[data-id="interact"] { position: absolute; right: 0; top: min(330px, calc(100vh - 330px)); height: 50px; padding: 0 22px; font-size: 14px; } }
        #touch .fight button.casts { background: #6a3fc0d8; border-color: #d9c4ff; }
        #touch button.down { background: #3a78a8d0; }
        #touch button.on { background: #ff5a45c8; border-color: #ffd0c8; }
        #touch button.good { background: #ffcf5a; border-color: #ffcf5a; color: #1a1405; }
        #touch button.waiting { color: #a594c4; }
        #touch .stick { position: absolute; width: ${TUNING.touch.stick.radius * 2}px; height: ${TUNING.touch.stick.radius * 2}px; margin: -${TUNING.touch.stick.radius}px 0 0 -${TUNING.touch.stick.radius}px;
          box-sizing: border-box; border: 2px solid #8fc7ff66; border-radius: 50%; background: #0b143055; }
        #touch .stick i { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; background: #bfe2ff99; }
        #touch .stick.sprint { border-color: #7fe3ff; } #touch .stick.sprint i { background: #7fe3ff; }
        #touch .stick.resting { opacity: .55; }
      </style>
      <div class="stick resting"><i></i></div>
      <div class="fight">${button("attack", "BLADE")}${button("aim", "AIM")}${button("nextGun", "SWAP")}${button("dodge", "DODGE")}${button("parry", "PARRY")}${button("jump", "JUMP")}${button("power1", "WELL")}${button("power2", "INTERNS")}</div>
      <div class="top">${button("interact", "")}${button("emotes", "EMOTE")}${button("upgrades", "UPGRADES")}${button("mute", "SOUND")}${button("pause", "PAUSE")}</div>
      <div class="emotes">${button("emote1", "NOD")}${button("emote2", "DANCE")}${button("emote3", "MOCK")}${button("emote4", "THREATEN")}</div>`;
    document.body.append(this.root);
    for (const b of this.root.querySelectorAll<HTMLElement>("button")) this.parts.set(b.dataset.id as string, b);
    this.parts.set("stick", this.root.querySelector(".stick") as HTMLElement);
    this.parts.set("knob", this.root.querySelector(".stick i") as HTMLElement);
    // Where each button's middle sits, measured from the bottom right corner: an arc around the thumb.
    const places: [ButtonId, number, number][] = [["attack", 70, 72], ["dodge", 156, 46], ["parry", 146, 116], ["aim", 70, 160], ["nextGun", 204, 108], ["jump", 226, 46], ["power1", 140, 186], ["power2", 206, 170]];
    for (const [id, right, bottom] of places) {
      const b = this.part(id);
      b.style.right = `${right}px`;
      b.style.bottom = `${bottom}px`;
    }
    this.restStick();

    this.root.addEventListener("pointerdown", (e) => this.down(e));
    this.root.addEventListener("pointermove", (e) => this.move(e));
    this.root.addEventListener("pointerup", (e) => this.up(e, true));
    this.root.addEventListener("pointercancel", (e) => this.up(e, false));
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    // Safari on iPhone zooms and scrolls unless the touch itself is refused.
    for (const type of ["touchstart", "touchmove", "gesturestart"]) this.root.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    window.addEventListener("resize", () => this.restStick());
  }

  show(visible: boolean): void {
    this.root.style.display = visible ? "block" : "none";
    if (!visible) this.letGo();
  }

  /** Called every frame. Only touches the page when something changed. */
  update(playing: boolean, t: TouchInfo): void {
    if (!playing && this.fingers.size > 0) this.letGo();
    const wait = Math.ceil(t.powerWait * 40) / 40;
    const now = JSON.stringify([playing, t.aiming, t.placing, t.second && [Math.ceil(t.second.left * 4), t.second.isOn], wait, Math.ceil(t.powerLeft), t.use, t.hasEmotes, this.emotesOpen, t.canUpgrade, t.canSwap, t.muted, t.flying]);
    if (now === this.last) return;
    this.last = now;
    this.root.classList.toggle("waiting", !playing);
    this.flying = t.flying;
    for (const id of ["parry", "jump", "upgrades"] as const) this.part(id).style.display = t.flying ? "none" : "";
    this.part("nextGun").style.display = t.canSwap && !t.flying ? "" : "none";
    this.label("attack", t.placing ? "CAST" : t.aiming || t.flying ? "FIRE" : "BLADE");
    this.part("attack").classList.toggle("casts", t.placing);
    this.label("aim", t.flying ? "JUNK" : "AIM");
    this.label("dodge", t.flying ? "ROLL" : "DODGE");
    this.part("aim").classList.toggle("on", t.aiming && !t.flying);
    this.label("power1", t.powerLeft > 0 ? String(Math.ceil(t.powerLeft)) : t.flying ? "TRASH" : t.placing ? "PUT AWAY" : "WELL");
    this.part("power1").classList.toggle("waiting", t.powerLeft > 0);
    this.part("power1").style.background = t.powerLeft > 0 ? `conic-gradient(#5a3a99cc ${360 * (1 - wait)}deg, #1a0f33cc 0)` : "";
    const second = this.part("power2"), s = t.second;
    second.style.display = s && !t.flying ? "" : "none";
    if (s) {
      this.label("power2", s.left > 0 ? String(Math.ceil(s.left)) : "INTERNS");
      second.classList.toggle("waiting", s.left > 0 && !s.isOn);
      second.classList.toggle("casts", s.isOn);
      second.style.background = s.left > 0 && !s.isOn ? `conic-gradient(#5a3a99cc ${360 * (1 - s.left / s.cooldown)}deg, #1a0f33cc 0)` : "";
    }
    this.part("interact").style.display = t.use ? "" : "none";
    this.label("interact", t.use);
    this.part("emotes").style.display = t.hasEmotes ? "" : "none";
    this.root.querySelector(".emotes")?.classList.toggle("open", this.emotesOpen && t.hasEmotes);
    this.part("upgrades").classList.toggle("good", t.canUpgrade);
    this.label("mute", t.muted ? "SOUND OFF" : "SOUND");
  }

  // ── Fingers ────────────────────────────────────────────────────────────────

  private down(e: PointerEvent): void {
    if (!this.input.hasMouse) return; // the tap that starts the game does nothing else
    const id = (e.target as HTMLElement).closest<HTMLElement>("button")?.dataset.id as ButtonId | undefined;
    const isLeft = e.clientX < window.innerWidth * TUNING.touch.stick.zone;
    const stickIsFree = ![...this.fingers.values()].some((f) => f.role === "stick");
    const role = id ?? (isLeft && stickIsFree ? "stick" : "look");
    this.root.setPointerCapture?.(e.pointerId);
    this.fingers.set(e.pointerId, { role, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, looks: role === "look" });
    if (role === "stick") {
      const s = this.part("stick");
      s.classList.remove("resting");
      s.style.left = `${e.clientX}px`;
      s.style.top = `${e.clientY}px`;
    } else if (role !== "look") {
      this.part(role).classList.add("down");
      if (role === "aim" && !this.flying) this.input.toggleTouch("aim"); // one thumb can't hold aim and fire
      else if (role === "emotes") this.emotesOpen = !this.emotesOpen;
      else if (role !== "pause") this.input.pressTouch(role as Action);
      if (/^emote\d/.test(role)) this.emotesOpen = false;
    }
  }

  private move(e: PointerEvent): void {
    const f = this.fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x;
    const dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (f.role === "stick") return this.moveStick(f);
    if (!f.looks) {
      if (Math.hypot(f.x - f.startX, f.y - f.startY) < TUNING.touch.dragStart) return;
      f.looks = true;
      return; // don't jump by the distance it took to notice
    }
    this.input.lookTouch(dx * TUNING.touch.lookSpeed, dy * TUNING.touch.lookSpeed);
  }

  private up(e: PointerEvent, tapped: boolean): void {
    const f = this.fingers.get(e.pointerId);
    this.fingers.delete(e.pointerId);
    if (tapped) this.onTap();
    if (!f) return;
    if (f.role === "stick") {
      this.input.setStick(0, 0, false);
      this.restStick();
    } else if (f.role !== "look") {
      this.part(f.role).classList.remove("down");
      if (f.role === "pause") {
        if (tapped) this.input.pauseTouch();
      } else if ((f.role !== "aim" || this.flying) && f.role !== "emotes") this.input.releaseTouch(f.role as Action);
    }
  }

  private moveStick(f: Finger): void {
    const o = TUNING.touch.stick;
    const dx = f.x - f.startX;
    const dy = f.y - f.startY;
    const s = readStick(dx, dy, o);
    this.input.setStick(s.x, s.y, s.sprint);
    const far = Math.hypot(dx, dy) || 1;
    const shown = Math.min(far, o.radius * (s.sprint ? o.sprintAt : 1)) / far;
    this.part("knob").style.transform = `translate(${dx * shown}px, ${dy * shown}px)`;
    this.part("stick").classList.toggle("sprint", s.sprint);
  }

  /** Every finger off: paused, or a menu opened under them. */
  private letGo(): void {
    this.fingers.clear();
    this.input.setStick(0, 0, false);
    this.restStick();
    for (const b of this.root.querySelectorAll("button.down")) b.classList.remove("down");
  }

  /** Nobody touches the stick: show faintly where a thumb would go. */
  private restStick(): void {
    const s = this.part("stick");
    s.className = "stick resting";
    s.style.left = `calc(${window.innerWidth < window.innerHeight ? 74 : 100}px + env(safe-area-inset-left))`;
    s.style.top = `${window.innerHeight - 96}px`;
    this.part("knob").style.transform = "";
  }

  private part(name: string): HTMLElement {
    return this.parts.get(name) as HTMLElement;
  }

  private label(id: ButtonId, words: string): void {
    (this.part(id).firstElementChild as HTMLElement).textContent = words;
  }
}

/** Phones and tablets: a finger is the main way to point. Add ?touch to the address to try it with a mouse. */
export const wantsTouch = (): boolean => new URLSearchParams(location.search).has("touch") || matchMedia("(pointer: coarse)").matches;
