// MENUS — the title screen, the pause buttons and the settings (issue #15).

import { ACTION_NAMES, ACTIONS, keyLabel, type Action } from "../core/bindings";
import type { Settings } from "../core/settings";

const STYLE = `
  .menu { position: fixed; inset: 0; z-index: 12; color: #fbeedb; font: 16px/1.5 system-ui, sans-serif; overflow: auto; touch-action: pan-y;
    padding: calc(24px + env(safe-area-inset-top)) calc(24px + env(safe-area-inset-right)) calc(24px + env(safe-area-inset-bottom)) calc(24px + env(safe-area-inset-left)); box-sizing: border-box; }
  .menu button, .menu input { font: inherit; }
  .menu button { font-weight: 650; color: #fbeedb; background: #2a1a14e6; border: 1px solid #a8683a; border-radius: 8px; padding: 10px 20px; cursor: pointer; touch-action: manipulation; }
  .menu button:hover { background: #4a2c1c; }
  .menu button.main { background: #ffb13d; border-color: #ffb13d; color: #2a1608; }
  .menu button.main:hover { background: #ffc566; }
  .menu button:focus-visible, .menu input:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  #title { background: linear-gradient(90deg, #1a0d08e0 0, #1a0d0899 34%, #1a0d0800 66%); display: flex; align-items: center; }
  #title .side { width: min(430px, 100%); }
  #title h1 { margin: 0; font: 800 clamp(40px, 7.4vw, 84px)/.92 "Arial Narrow", "Helvetica Neue", Impact, sans-serif; font-stretch: condensed; letter-spacing: -.01em; color: #ffd9a0; text-shadow: 0 3px 0 #7a3a1c, 0 8px 30px #0008; }
  #title p { margin: 14px 0 22px; font: italic 19px/1.4 Georgia, serif; text-shadow: 0 1px 4px #000a; }
  #title .list { display: grid; gap: 10px; justify-items: start; }
  #title .list button { min-width: 250px; text-align: left; }
  #title small { display: block; font-weight: 400; font-size: 13px; opacity: .85; }
  #title form { display: grid; gap: 10px; justify-items: start; }
  #title input { background: #1a0d08; color: #fff; border: 1px solid #a8683a; border-radius: 8px; padding: 10px 14px; width: 250px; box-sizing: border-box; font-size: 17px; }
  #settings { background: #140b08f5; }
  #settings .page { max-width: 760px; margin: 0 auto; }
  #settings header { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; } #settings h1 { margin: 0 auto 0 0; font-size: 26px; }
  #settings h2 { font-size: 18px; margin: 26px 0 8px; color: #ffc880; }
  #settings label { display: grid; grid-template-columns: 170px 1fr 48px; gap: 14px; align-items: center; min-height: 40px; }
  #settings label.check { grid-template-columns: 170px auto; justify-content: start; }
  #settings input[type=range] { width: 100%; accent-color: #ffb13d; } #settings select { font: inherit; color: #f4ecd8; background: #241d2e; border: 1px solid #5a4c66; border-radius: 6px; padding: 6px 8px; min-height: 36px; } #settings input[type=checkbox] { width: 20px; height: 20px; accent-color: #ffb13d; }
  #settings .why { margin: 2px 0 8px; font-size: 15px; color: #e2cfb4; } #settings .why button { padding: 5px 12px; margin-left: 8px; }
  #settings pre { background: #0d0705; border: 1px solid #6b4a34; border-radius: 8px; padding: 14px; overflow-x: auto; font: 14px/1.5 ui-monospace, Menlo, Consolas, monospace; user-select: text; }
  #settings .keys { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 6px 28px; }
  #settings .key { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  #settings .key button { min-width: 128px; padding: 6px 12px; }
  #settings .key button.unset { border-color: #ff6a50; color: #ff9a86; }
  #settings .key button.waiting { background: #ffb13d; color: #2a1608; }
  #settings .news { min-height: 1.5em; color: #ffb866; margin: 0; position: sticky; top: 0; background: #140b08; padding: 6px 0; z-index: 1; }
  #pause { position: fixed; z-index: 7; left: 0; right: 0; top: calc(50% + 48px); display: none; justify-content: center; gap: 10px; pointer-events: none; }
  #pause button { pointer-events: auto; }
  @media (max-height: 480px) { #title h1 { font-size: 44px; } #title p { margin: 6px 0 10px; font-size: 16px; } #title .list { grid-template-columns: auto auto; gap: 8px; } #title .list button { min-width: 180px; padding: 7px 14px; } #pause { top: calc(50% + 40px); } }
`;

export interface TitleChoices {
  /** Null: no save. */
  saved: { name: string; detail: string } | null;
  canStore: boolean;
  onContinue: () => void;
  onNew: (name: string) => void;
  /** Null: not offered here. */
  onRange: (() => void) | null;
}

export class Menus {
  private title = panel("title", "Fable in Space");
  private settingsPage = panel("settings", "Settings");
  private pause = document.createElement("div");
  private waiting: Action | null = null;
  private news = "";
  private hasWarned = false;
  private closeSettings: (() => void) | null = null;

  constructor(private readonly settings: Settings, private readonly onChange: () => void, private readonly onQuit: () => void) {
    const style = document.createElement("style");
    style.textContent = STYLE;
    document.head.append(style);
    this.pause.id = "pause";
    this.pause.className = "menu-pause";
    this.pause.innerHTML = `<div class="menu" style="position:static;padding:0;display:flex;gap:10px;overflow:visible"><button type="button" data-do="settings">Settings</button><button type="button" data-do="quit">Main menu</button></div>`;
    document.body.append(this.title, this.settingsPage, this.pause);
    this.pause.addEventListener("click", (e) => {
      const what = (e.target as HTMLElement).closest("button")?.dataset.do;
      if (what === "settings") this.openSettings();
      if (what === "quit") this.onQuit();
    });
    this.settingsPage.addEventListener("click", (e) => this.settingsClick(e));
    this.settingsPage.addEventListener("input", (e) => this.settingsInput(e.target as HTMLInputElement));
    // While waiting for a new key, everything pressed belongs to us.
    window.addEventListener("keydown", (e) => {
      if (this.waiting) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.assign(e.code);
      } else if (e.code === "Escape" && this.isSettingsOpen) this.close(true);
    }, true);
    window.addEventListener("mousedown", (e) => {
      if (!this.waiting) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.assign(`Mouse${e.button}`);
      // The click that follows would press the button again.
      window.addEventListener("click", (c) => c.stopImmediatePropagation(), { capture: true, once: true });
      setTimeout(() => window.dispatchEvent(new MouseEvent("click")), 250);
    }, true);
    this.settingsPage.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  get isSettingsOpen(): boolean {
    return this.settingsPage.style.display !== "none";
  }

  get isTitleOpen(): boolean {
    return this.title.style.display !== "none";
  }

  // ── Title ─────────────────────────────────────────────────────────────────

  showTitle(c: TitleChoices): void {
    this.title.style.display = "flex";
    const list = (asking: "" | "name" | "sure") => {
      this.title.innerHTML = `<div class="side"><h1>FABLE<br>IN SPACE</h1><p>A heroic tale of late deliveries.</p><div class="list"></div></div>`;
      const box = this.title.querySelector(".list") as HTMLElement;
      const add = (words: string, detail: string, main: boolean, act: () => void) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = main ? "main" : "";
        b.append(words);
        if (detail) b.append(Object.assign(document.createElement("small"), { textContent: detail }));
        b.addEventListener("click", act);
        box.append(b);
        return b;
      };
      if (asking === "name") {
        const form = document.createElement("form");
        form.innerHTML = `<label for="hero-name">What's the name on your license?</label><input id="hero-name" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Courier" /><button type="submit" class="main">Begin</button>`;
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          c.onNew((form.querySelector("input") as HTMLInputElement).value.trim() || "Courier");
        });
        box.append(form);
        add("Back", "", false, () => list(""));
        (form.querySelector("input") as HTMLInputElement).focus();
        return;
      }
      if (asking === "sure") {
        box.append(Object.assign(document.createElement("div"), { textContent: `This replaces ${c.saved?.name}'s adventure.` }));
        add("Start over", "", true, () => list("name"));
        add("Keep it", "", false, () => list("")).focus();
        return;
      }
      if (c.saved) add(`Continue as ${c.saved.name}`, c.saved.detail, true, c.onContinue).focus();
      const fresh = add("New game", c.canStore ? "" : "This viewer can't keep saves: it lasts until you leave", !c.saved, () => list(c.saved ? "sure" : "name"));
      if (!c.saved) fresh.focus();
      add("Settings", "Controls, sound, picture", false, () => this.openSettings());
      if (c.onRange) add("Test range", "Endless waves of robots, no story", false, c.onRange);
    };
    list("");
  }

  hideTitle(): void {
    this.title.style.display = "none";
  }

  showPause(on: boolean): void {
    this.pause.style.display = on ? "flex" : "none";
  }

  // ── Settings ──────────────────────────────────────────────────────────────

  openSettings(onClose: (() => void) | null = null): void {
    this.closeSettings = onClose;
    this.news = "";
    this.settingsPage.style.display = "block";
    this.draw();
    this.settingsPage.querySelector<HTMLElement>("[data-do=close]")?.focus();
  }

  /** @param sure asked once already */
  close(sure = false): void {
    const { unset } = this.settings.bindings;
    if (unset.length > 0 && !sure && !this.hasWarned) {
      this.hasWarned = true;
      this.news = `Nothing leads to: ${unset.map((a) => ACTION_NAMES[a]).join(", ")}. Give it a key, or press Done again to leave it like this.`;
      return this.draw();
    }
    this.hasWarned = false;
    this.waiting = null;
    this.settingsPage.style.display = "none";
    this.settings.save();
    this.closeSettings?.();
  }

  private draw(): void {
    const s = this.settings;
    const range = (key: string, name: string, value: number, low: number, high: number) =>
      `<label><span>${name}</span><input type="range" data-set="${key}" min="${low}" max="${high}" step="5" value="${Math.round(value * 100)}"><output>${Math.round(value * 100)}%</output></label>`;
    const top = this.settingsPage.scrollTop;
    this.settingsPage.innerHTML = `<div class="page">
      <header><h1>Settings</h1><button type="button" class="main" data-do="close">Done</button></header>
      <p class="news" role="status">${escape(this.news)}</p>
      ${range("sound", "Sound effects", s.sound, 0, 100)}${range("music", "Music", s.music, 0, 100)}${range("lookSpeed", "Look speed", s.lookSpeed, 20, 300)}
      <label class="check"><span>Flip up and down</span><input type="checkbox" data-set="invertY" ${s.invertY ? "checked" : ""}></label>
      <h2>Easier to read and play</h2>
      ${range("textSize", "Text size", s.textSize, 80, 160)}${range("shake", "Camera shake", s.shake, 0, 100)}${range("rumble", "Controller vibration", s.rumble, 0, 100)}
      <label class="check"><span>Big moments on camera</span><input type="checkbox" data-set="bigMoments" ${s.bigMoments ? "checked" : ""}></label>
      <label class="check"><span>Signs over attacks</span><input type="checkbox" data-set="warningSigns" ${s.warningSigns ? "checked" : ""}></label>
      <p class="why">A sign over every robot that's about to hit: round means parry, pointed means get away.</p>
      <h2>Picture</h2>
      <label class="check"><span>Good and evil change how the world looks</span><input type="checkbox" data-set="moralView" ${s.moralView ? "checked" : ""}></label>
      <label><span>Graphics</span><select data-set="graphics">${([["auto", "Automatic"], ["full", "Best looking"], ["light", "Fastest"]] as const).map(([v, name]) => `<option value="${v}" ${s.graphics === v ? "selected" : ""}>${name}</option>`).join("")}</select></label>
      <p class="why">Runs badly? <button type="button" data-do="speed">Speed report</button></p>
      <h2>Controls</h2>
      <p class="why">A controller works, too: plug it in and press a button. Its buttons are fixed.</p>
      <div class="keys">${ACTIONS.map((a) => {
        const codes = s.bindings.codes(a);
        const words = this.waiting === a ? "Press a key…" : codes.length ? codes.map(keyLabel).join(" or ") : "Not set";
        return `<div class="key"><span>${ACTION_NAMES[a]}</span><button type="button" data-key="${a}" class="${this.waiting === a ? "waiting" : codes.length ? "" : "unset"}">${escape(words)}</button></div>`;
      }).join("")}</div>
      <p></p><button type="button" data-do="reset">Reset all controls</button>
    </div>`;
    this.settingsPage.scrollTop = top;
  }

  /** Words about how fast it runs, to copy and send. Filled in by main.ts. */
  speedReport: () => string = () => "";

  private showSpeed(): void {
    const words = this.speedReport();
    this.settingsPage.innerHTML = `<div class="page"><header><h1>Speed report</h1><button type="button" class="main" data-do="close">Done</button></header>
      <p class="why">How smoothly the game has run since you opened it. Play a few minutes first, and visit the places that feel slow.</p><pre></pre><button type="button" class="copy">Copy</button></div>`;
    (this.settingsPage.querySelector("pre") as HTMLElement).textContent = words;
    const copy = this.settingsPage.querySelector(".copy") as HTMLButtonElement;
    copy.addEventListener("click", (e) => {
      e.stopPropagation();
      navigator.clipboard?.writeText(words).then(() => (copy.textContent = "Copied"), () => (copy.textContent = "Select the text above and copy it"));
    });
    copy.focus();
  }

  private settingsClick(e: Event): void {
    const b = (e.target as HTMLElement).closest("button");
    if (!b) return;
    if (b.dataset.do === "close") return this.close();
    if (b.dataset.do === "speed") return this.showSpeed();
    if (b.dataset.do === "reset") {
      this.settings.bindings.reset();
      this.news = "All controls are back to normal.";
    } else if (b.dataset.key) {
      this.waiting = b.dataset.key as Action;
      this.news = "Press the new key or mouse button. Esc cancels.";
    }
    this.draw();
    this.changed();
  }

  private assign(code: string): void {
    const action = this.waiting as Action;
    this.waiting = null;
    if (code === "Escape") this.news = "";
    else {
      const lost = this.settings.bindings.set(action, code);
      if (lost === "reserved") this.news = `${keyLabel(code)} belongs to the browser. Try another key.`;
      else if (lost) this.news = `${keyLabel(code)} was used for "${ACTION_NAMES[lost]}". ${this.settings.bindings.codes(lost).length ? "That still has another key." : "That has no key now: please give it one."}`;
      else this.news = `${ACTION_NAMES[action]} is now ${keyLabel(code)}.`;
    }
    this.draw();
    this.changed();
    this.settingsPage.querySelector<HTMLElement>(`[data-key=${action}]`)?.focus();
  }

  private settingsInput(el: HTMLInputElement): void {
    const s = this.settings;
    if (el.dataset.set === "invertY") s.invertY = el.checked;
    else if (el.dataset.set === "moralView") s.moralView = el.checked;
    else if (el.dataset.set === "warningSigns") s.warningSigns = el.checked;
    else if (el.dataset.set === "bigMoments") s.bigMoments = el.checked;
    else if (el.dataset.set === "graphics") s.graphics = el.value as Settings["graphics"];
    else {
      const v = Number(el.value) / 100;
      if (el.dataset.set === "sound") s.sound = v;
      if (el.dataset.set === "music") s.music = v;
      if (el.dataset.set === "lookSpeed") s.lookSpeed = v;
      if (el.dataset.set === "textSize") s.textSize = v;
      if (el.dataset.set === "shake") s.shake = v;
      if (el.dataset.set === "rumble") s.rumble = v;
      const out = el.nextElementSibling;
      if (out) out.textContent = `${el.value}%`;
    }
    this.changed();
  }

  private changed(): void {
    this.settings.save();
    this.onChange();
  }
}

function panel(id: string, name: string): HTMLElement {
  const el = document.createElement("div");
  el.id = id;
  el.className = "menu";
  el.style.display = "none";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", name);
  return el;
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
