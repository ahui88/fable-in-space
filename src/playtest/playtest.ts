// ─────────────────────────────────────────────────────────────────────────────
// PLAYTEST — a panel for trying things out: be wicked or good, be anywhere, fight the Chair.
//
// Only there with `?playtest` in the address, and then the game keeps a save of its own
// (see useTestSave), so nobody's real adventure is touched. Not part of the game itself.
// ─────────────────────────────────────────────────────────────────────────────

import type { PlaceId } from "../config/storyData";
import { StoryState } from "../story/story";

export const isPlaytest = (): boolean => new URLSearchParams(location.search).has("playtest");

/** Opens and closes the panel. */
export const PLAYTEST_KEY = "KeyP";

/** Someone who has been through the first two quests, so nothing in the world is waiting to interrupt. */
export function tester(): StoryState {
  const s = new StoryState();
  s.name = "Tester";
  s.stage = "done";
  s.ending = "miners";
  s.trip = "done";
  s.house = "open";
  s.final = "mail";
  s.credits = 500;
  return s;
}

/** In words, how good someone with -100..100 is. */
export function moralWords(good: number): string {
  const n = Math.abs(good);
  if (n <= 15) return "neutral"; // below this nothing shows, see TRANSFORM.morals
  const side = good > 0 ? "good" : "wicked";
  return n >= 70 ? `fully ${side}` : `partly ${side}`;
}

export interface PlaytestHooks {
  good: () => number;
  /** @param atOnce no drifting and no jolt: he has always been like this */
  setGood: (good: number, atOnce: boolean) => void;
  place: () => PlaceId;
  /** @returns what's in the way, or null if he's there now */
  goTo: (place: PlaceId | "boss") => string | null;
  setUnhurtable: (on: boolean) => void;
  fps: () => number;
  open: () => void;
  close: () => void;
}

const PLACES: [PlaceId, string][] = [["overtime", "Mining town"], ["ship", "Your ship"], ["casino", "Casino"], ["office", "Head Office"], ["painted", "The painting"]];

const STYLE = `
  #playtest-tab, #playtest-fps { position: fixed; z-index: 8; font: 650 13px/1 system-ui, sans-serif; color: #fbeedb; background: #2a1a14e6; border: 1px solid #a8683a; }
  #playtest-tab { left: 0; top: 50%; transform: translateY(-50%); min-height: 44px; padding: 0 12px 0 calc(12px + env(safe-area-inset-left)); border-left: 0; border-radius: 0 8px 8px 0; cursor: pointer; touch-action: manipulation; }
  #playtest-fps { left: 0; top: calc(50% + 28px); padding: 6px 10px 6px calc(12px + env(safe-area-inset-left)); border-left: 0; border-radius: 0 8px 8px 0; font-weight: 500; pointer-events: none; font-variant-numeric: tabular-nums; }
  #playtest { position: fixed; z-index: 11; right: 0; top: 0; bottom: 0; width: min(340px, 46vw); box-sizing: border-box; overflow: auto; touch-action: pan-y; background: #140b08f2; border-left: 1px solid #a8683a; color: #fbeedb; font: 15px/1.4 system-ui, sans-serif;
    padding: calc(14px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) 16px; }
  #playtest header { display: flex; justify-content: space-between; align-items: center; } #playtest h1 { margin: 0; font-size: 20px; }
  #playtest h2 { margin: 16px 0 6px; font-size: 14px; font-weight: 650; color: #ffc880; } #playtest h2 output { color: #fbeedb; font-weight: 500; }
  #playtest p { margin: 4px 0 0; font-size: 13px; color: #d9c4a6; } #playtest .news { color: #ffb866; min-height: 1.4em; }
  #playtest .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } #playtest .row.three { grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 4px; }
  #playtest button { font: 600 14px/1.2 system-ui, sans-serif; color: #fbeedb; background: #2a1a14; border: 1px solid #a8683a; border-radius: 8px; min-height: 44px; padding: 6px 8px; cursor: pointer; touch-action: manipulation; }
  #playtest button:hover { background: #4a2c1c; } #playtest button[aria-pressed=true], #playtest button.main { background: #ffb13d; border-color: #ffb13d; color: #2a1608; }
  #playtest button.wide { width: 100%; margin-top: 8px; }
  #playtest :focus-visible, #playtest-tab:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  #playtest input[type=range] { width: 100%; height: 32px; margin: 0; accent-color: #ffb13d; touch-action: none; }
  #playtest label { display: flex; justify-content: space-between; align-items: center; min-height: 44px; } #playtest input[type=checkbox] { width: 22px; height: 22px; accent-color: #ffb13d; }
  @media (pointer: coarse) { #playtest-tab span { display: none; } }
  @media (orientation: portrait) and (max-width: 700px) { #playtest { left: 0; top: auto; width: auto; max-height: 40vh; border-left: 0; border-top: 1px solid #a8683a; } }
`;

export class Playtest {
  private readonly tab = document.createElement("button");
  private readonly panel = document.createElement("div");
  private readonly fps = document.createElement("div");
  private atOnce = true;
  isOpen = false;

  constructor(private readonly h: PlaytestHooks) {
    const style = document.createElement("style");
    style.textContent = STYLE;
    this.tab.id = "playtest-tab";
    this.tab.type = "button";
    this.tab.innerHTML = `Playtest<span> (P)</span>`;
    this.tab.addEventListener("click", () => this.toggle());
    this.fps.id = "playtest-fps";
    this.fps.hidden = true;
    this.panel.id = "playtest";
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-label", "Playtest");
    this.panel.innerHTML = `
      <header><h1>Playtest</h1><button type="button" class="main" data-do="close">Done</button></header>
      <p>Your real adventure isn't touched.</p>
      <h2 id="pt-good">Good and evil: <output></output></h2>
      <input type="range" min="-100" max="100" step="1" aria-labelledby="pt-good">
      <div class="row three"><button type="button" data-good="-100">Wicked</button><button type="button" data-good="0">Neutral</button><button type="button" data-good="100">Good</button></div>
      <h2>How the world follows</h2>
      <div class="row"><button type="button" data-once="1">Right away</button><button type="button" data-once="">Like in the game</button></div>
      <p class="how"></p>
      <h2>Go to</h2>
      <div class="row">${PLACES.map(([id, name]) => `<button type="button" data-go="${id}">${name}</button>`).join("")}</div>
      <button type="button" class="wide" data-go="boss">Fight the final boss</button>
      <p class="news" role="status"></p>
      <label>Can't be hurt (on foot)<input type="checkbox" data-set="unhurtable"></label>
      <label>Show frames per second<input type="checkbox" data-set="fps"></label>`;
    this.tab.hidden = this.panel.hidden = true;
    document.body.append(style, this.tab, this.fps, this.panel);

    this.slider.addEventListener("input", () => {
      // "Like in the game" is about one deed, so there it counts when you let go.
      if (this.atOnce) this.h.setGood(this.slider.valueAsNumber, true);
      this.draw(this.slider.valueAsNumber);
    });
    this.slider.addEventListener("change", () => this.choose(this.slider.valueAsNumber));
    this.panel.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (!b) return;
      const { good, once, go } = b.dataset;
      if (b.dataset.do === "close") this.toggle();
      if (good !== undefined) this.choose(Number(good));
      if (once !== undefined) {
        this.atOnce = once === "1";
        this.draw();
      }
      if (go !== undefined) {
        const problem = this.h.goTo(go as PlaceId | "boss");
        this.news = problem ?? "";
        if (problem === null && go === "boss") this.toggle();
        this.draw();
      }
    });
    this.panel.addEventListener("change", (e) => {
      const box = e.target as HTMLInputElement;
      if (box.dataset.set === "unhurtable") this.h.setUnhurtable(box.checked);
      if (box.dataset.set === "fps") this.fps.hidden = !box.checked;
    });
    window.addEventListener("keydown", (e) => {
      if (this.tab.hidden || e.repeat || (e.code !== PLAYTEST_KEY && !(e.code === "Escape" && this.isOpen))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggle();
    }, true);
    setInterval(() => {
      if (!this.fps.hidden) this.fps.textContent = `${Math.round(this.h.fps())} per second`;
    }, 500);
  }

  /** The game has begun. */
  ready(): void {
    this.tab.hidden = false;
  }

  toggle(): void {
    this.isOpen = !this.isOpen;
    this.panel.hidden = !this.isOpen;
    if (this.isOpen) {
      this.news = "";
      this.draw();
      this.h.open();
      this.slider.focus({ preventScroll: true });
    } else {
      (document.activeElement as HTMLElement | null)?.blur(); // or keys would still go to a button of the panel
      this.h.close();
    }
  }

  private get slider(): HTMLInputElement {
    return this.panel.querySelector("input[type=range]") as HTMLInputElement;
  }

  private set news(words: string) {
    (this.panel.querySelector(".news") as HTMLElement).textContent = words;
  }

  private choose(good: number): void {
    this.h.setGood(good, this.atOnce);
    this.draw();
  }

  private draw(good = Math.round(this.h.good())): void {
    this.slider.value = String(good);
    (this.panel.querySelector("output") as HTMLElement).textContent = `${good}, ${moralWords(good)}`;
    (this.panel.querySelector(".how") as HTMLElement).textContent = this.atOnce ? "Best for comparing the looks." : "A big change jolts his view, then it drifts for about a minute. Close this panel to watch it: the game waits while it's open.";
    const here = this.h.place();
    for (const b of this.panel.querySelectorAll("button")) {
      if (b.dataset.once !== undefined) b.setAttribute("aria-pressed", String((b.dataset.once === "1") === this.atOnce));
      if (b.dataset.go && b.dataset.go !== "boss") b.setAttribute("aria-pressed", String(b.dataset.go === here));
    }
  }
}
