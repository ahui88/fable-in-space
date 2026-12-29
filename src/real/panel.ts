// PREVIEW PANEL — a small bar at the top: the clock, and today's look against the lifelike one.
import type { Day } from "./day";
import { realLook, setRealLook } from "./look";

export class PreviewPanel {
  private readonly box = document.createElement("div");
  private readonly slider: HTMLInputElement;
  private readonly clock: HTMLElement;
  private readonly look: HTMLButtonElement;
  private readonly run: HTMLButtonElement;
  private readonly pace: number;
  private readonly who: HTMLButtonElement;
  private isRunning = true;
  private held = 0;

  /**
   * @param onRobots send some in, to try the weapons and powers
   * @param onStanding be somebody else: a nobody, loved, feared
   */
  constructor(private readonly day: Day, onRobots: () => void, onStanding: () => void, private readonly standing: () => string) {
    this.pace = day.pace;
    const style = document.createElement("style");
    style.textContent = `#real-panel{position:fixed;left:50%;top:calc(3px + env(safe-area-inset-top));transform:translateX(-50%);z-index:9;display:flex;gap:10px;align-items:center;padding:3px 10px;border-radius:10px;background:#14100ed0;color:#f3e6d2;font:500 13px/1.2 system-ui,sans-serif;white-space:nowrap}
      #real-panel button{font:inherit;color:inherit;background:#ffffff1c;border:0;border-radius:7px;padding:5px 10px;cursor:pointer}#real-panel button:focus-visible,#real-panel input:focus-visible{outline:2px solid #ffb070}#real-panel input{width:150px;accent-color:#e8853a}#real-panel b{font-variant-numeric:tabular-nums;min-width:42px}
      #real-panel kbd{font:600 11px system-ui;border:1px solid #ffffff55;border-radius:4px;padding:1px 5px;margin-right:5px}@media (pointer:coarse),(max-width:700px){#real-panel{left:calc(12px + env(safe-area-inset-left));top:calc(84px + env(safe-area-inset-top));transform:none;flex-direction:column;align-items:stretch;gap:5px;padding:6px 8px;width:126px;font-size:12px}#real-panel input{width:100%;height:22px;margin:0}#real-panel button{padding:7px 4px}#real-panel kbd{display:none}}@media (pointer:coarse) and (orientation:landscape){#real-panel{gap:3px;padding:4px 8px}#real-panel input{height:18px}#real-panel button{padding:4px}#real-panel.talk{top:8px}}@media (pointer:coarse) and (orientation:portrait),(max-width:700px) and (orientation:portrait){#real-panel{top:calc(170px + env(safe-area-inset-top))}}`;
    document.head.append(style);
    this.box.id = "real-panel";
    this.box.innerHTML = `<b></b><input type="range" min="0" max="24" step="0.05" aria-label="Time of day"><button type="button"></button><button type="button"></button><button type="button"><kbd>N</kbd>Send in robots</button><button type="button"></button>`;
    this.clock = this.box.querySelector("b") as HTMLElement;
    this.slider = this.box.querySelector("input") as HTMLInputElement;
    [this.run, this.look] = [...this.box.querySelectorAll("button")];
    this.slider.addEventListener("input", () => {
      day.hour = Number(this.slider.value) % 24;
      day.refresh();
    });
    this.run.addEventListener("click", () => this.toggleClock());
    this.box.querySelectorAll("button")[2].addEventListener("click", onRobots);
    this.who = this.box.querySelectorAll("button")[3];
    this.who.addEventListener("click", onStanding);
    this.look.addEventListener("click", () => setRealLook(!realLook.on));
    for (const kind of ["pointerdown", "mousedown", "touchstart", "click"]) this.box.addEventListener(kind, (e) => e.stopPropagation());
    addEventListener("keydown", (e) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      if (e.code === "KeyN") onRobots();
      if (e.code === "KeyG") onStanding();
      if (e.code === "KeyB") setRealLook(!realLook.on);
      if (e.code === "KeyT") this.held = performance.now();
    });
    addEventListener("keyup", (e) => {
      if (e.code === "KeyT") this.held = 0;
    });
    document.body.append(this.box);
  }

  private toggleClock(): void {
    this.isRunning = !this.isRunning;
  }

  update(isHidden: boolean, isTalking: boolean): void {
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
    const who = `<kbd>G</kbd>You're ${{ nobody: "a nobody", loved: "loved", feared: "feared" }[this.standing()]}`;
    if (this.who.innerHTML !== who) this.who.innerHTML = who;
    if (this.run.innerHTML !== run) this.run.innerHTML = run;
    if (this.look.textContent !== look.replace(/<[^>]+>/g, "")) this.look.innerHTML = look;
  }
}
