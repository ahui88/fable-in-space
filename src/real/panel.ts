// PREVIEW PANEL — a small bar at the top: the clock, and today's look against the lifelike one.
import type { Day } from "./day";
import { realLook, setRealLook } from "./look";
import { trial } from "./trial";

/** Buttons that show him at another age, patched up, or dressed up. */
const TRIALS = [
  { key: "KeyY", what: "years", words: () => (trial.years ? `He's ${trial.years}` : "His own age") },
  { key: "KeyH", what: "parts", words: () => (trial.parts ? `${trial.parts} knockout${trial.parts > 1 ? "s" : ""}` : "His own scars") },
  { key: "KeyO", what: "outfit", words: () => (trial.outfit ? { tuxedo: "Tuxedo", goldSuit: "Gold suit" }[trial.outfit] : "His own clothes") },
] as const;

export class PreviewPanel {
  private readonly box = document.createElement("div");
  private readonly slider: HTMLInputElement;
  private readonly clock: HTMLElement;
  private readonly look: HTMLButtonElement;
  private readonly run: HTMLButtonElement;
  private readonly pace: number;
  private readonly who: HTMLButtonElement;
  private readonly trials: HTMLButtonElement[];
  private readonly mirror: HTMLButtonElement;
  private isRunning = true;
  private held = 0;

  /**
   * @param onRobots send some in, to try the weapons and powers
   * @param onBounty fight the next of the six with a trick
   * @param onStanding be somebody else: a nobody, loved, feared
   * @param onTrial he looks different now: show it
   * @param floor the casino's mirror floor: costly, so it has a switch
   */
  constructor(private readonly day: Day, onRobots: () => void, onBounty: () => void, onStanding: () => void, private readonly standing: () => string, onTrial: () => void, private readonly floor: { isHere: () => boolean; isOn: () => boolean; flip: () => void }) {
    this.pace = day.pace;
    const style = document.createElement("style");
    style.textContent = `#real-panel.fight{max-width:280px}#real-panel.fight>*:not(.bounty):not(.look){display:none}#real-panel{position:fixed;left:50%;top:calc(3px + env(safe-area-inset-top));transform:translateX(-50%);z-index:9;display:flex;gap:10px;align-items:center;padding:3px 10px;border-radius:10px;background:#14100ed0;color:#f3e6d2;font:500 13px/1.2 system-ui,sans-serif;white-space:nowrap}@media (max-width:1640px){#real-panel{left:auto;right:8px;transform:none;flex-wrap:wrap;justify-content:flex-end;gap:5px 8px;max-width:min(620px,calc(100vw - 390px))}}
      #real-panel button{font:inherit;color:inherit;background:#ffffff1c;border:0;border-radius:7px;padding:5px 10px;cursor:pointer}#real-panel button:focus-visible,#real-panel input:focus-visible{outline:2px solid #ffb070}#real-panel input{width:150px;accent-color:#e8853a}#real-panel b{font-variant-numeric:tabular-nums;min-width:42px}
      #real-panel kbd{font:600 11px system-ui;border:1px solid #ffffff55;border-radius:4px;padding:1px 5px;margin-right:5px}@media (pointer:coarse),(max-width:700px){#real-panel{right:auto;max-width:none;flex-wrap:nowrap;left:calc(12px + env(safe-area-inset-left));top:calc(84px + env(safe-area-inset-top));transform:none;flex-direction:column;align-items:stretch;gap:5px;padding:6px 8px;width:126px;font-size:12px}#real-panel input{width:100%;height:22px;margin:0}#real-panel button{padding:7px 4px}#real-panel kbd{display:none}}@media (pointer:coarse) and (orientation:landscape){#real-panel{gap:3px;padding:4px 8px}#real-panel input{height:18px}#real-panel .trial{display:none}#real-panel button{padding:4px}#real-panel.talk{top:8px}}@media (pointer:coarse) and (orientation:portrait),(max-width:700px) and (orientation:portrait){#real-panel{top:calc(170px + env(safe-area-inset-top))}}`;
    document.head.append(style);
    this.box.id = "real-panel";
    this.box.innerHTML = `<b></b><input type="range" min="0" max="24" step="0.05" aria-label="Time of day"><button type="button"></button><button type="button"></button><button type="button"><kbd>N</kbd>Send in robots</button><button type="button" class="bounty"><kbd>K</kbd>Fight a bounty</button><button type="button"></button>${TRIALS.map(() => `<button type="button" class="trial"></button>`).join("")}`;
    this.clock = this.box.querySelector("b") as HTMLElement;
    this.slider = this.box.querySelector("input") as HTMLInputElement;
    [this.run, this.look] = [...this.box.querySelectorAll("button")];
    this.look.classList.add("look");
    this.slider.addEventListener("input", () => {
      day.hour = Number(this.slider.value) % 24;
      day.refresh();
    });
    this.run.addEventListener("click", () => this.toggleClock());
    this.box.querySelectorAll("button")[2].addEventListener("click", onRobots);
    this.box.querySelector(".bounty")?.addEventListener("click", onBounty);
    this.who = this.box.querySelectorAll("button")[4];
    this.who.addEventListener("click", onStanding);
    const change = (what: (typeof TRIALS)[number]["what"]) => {
      trial.next(what);
      onTrial();
    };
    this.trials = [...this.box.querySelectorAll<HTMLButtonElement>(".trial")];
    this.trials.forEach((b, i) => b.addEventListener("click", () => change(TRIALS[i].what)));
    this.look.addEventListener("click", () => setRealLook(!realLook.on));
    for (const kind of ["pointerdown", "mousedown", "touchstart", "click"]) this.box.addEventListener(kind, (e) => e.stopPropagation());
    addEventListener("keydown", (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      if (e.code === "KeyN") onRobots();
      if (e.code === "KeyK") onBounty();
      if (e.code === "KeyG") onStanding();
      for (const t of TRIALS) if (e.code === t.key) change(t.what);
      if (e.code === "KeyB") setRealLook(!realLook.on);
      if (e.code === "KeyL" && floor.isHere()) floor.flip();
      if (e.code === "KeyT") this.held = performance.now();
    });
    addEventListener("keyup", (e) => {
      if (e.code === "KeyT") this.held = 0;
    });
    this.mirror = document.createElement("button");
    this.mirror.type = "button";
    this.mirror.addEventListener("click", () => floor.flip());
    this.box.append(this.mirror);
    document.body.append(this.box);
  }

  private toggleClock(): void {
    this.isRunning = !this.isRunning;
  }

  /** In a fight only two buttons stay: the top of the screen belongs to whoever you're fighting. */
  update(isHidden: boolean, isTalking: boolean, isFighting: boolean): void {
    this.box.classList.toggle("fight", isFighting);
    this.box.style.display = isHidden ? "none" : "flex";
    this.box.classList.toggle("talk", isTalking);
    // Hold T: an hour in half a second
    this.day.pace = this.held ? 2 : this.isRunning ? this.pace : 0;
    if (this.held) this.day.refresh();
    const m = Math.floor(this.day.hour * 60);
    const text = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    if (this.clock.textContent !== text) this.clock.textContent = text;
    if (document.activeElement !== this.slider) this.slider.value = String(this.day.hour);
    const [run, look] = [`<kbd>T</kbd>${this.isRunning ? "Stop the clock" : "Run the clock"}`, `<kbd>B</kbd>${realLook.on ? "Show today's look" : "Show lifelike look"}`];
    const mirror = this.floor.isHere() ? `<kbd>L</kbd>${this.floor.isOn() ? "Floor reflects" : "Floor doesn't reflect"}` : "";
    if (this.mirror.innerHTML !== mirror) this.mirror.innerHTML = mirror;
    this.mirror.hidden = mirror === "";
    const who = `<kbd>G</kbd>You're ${{ nobody: "a nobody", loved: "loved", feared: "feared" }[this.standing()]}`;
    if (this.who.innerHTML !== who) this.who.innerHTML = who;
    this.trials.forEach((b, i) => {
      const words = `<kbd>${TRIALS[i].key.slice(3)}</kbd>${TRIALS[i].words()}`;
      if (b.innerHTML !== words) b.innerHTML = words;
    });
    if (this.run.innerHTML !== run) this.run.innerHTML = run;
    if (this.look.textContent !== look.replace(/<[^>]+>/g, "")) this.look.innerHTML = look;
  }
}
