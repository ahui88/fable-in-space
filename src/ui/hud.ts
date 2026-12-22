// ─────────────────────────────────────────────────────────────────────────────
// HUD — plain HTML layered over the 3D canvas: crosshair, controls help,
// a "click to play" prompt, and a debug readout (toggle with the ` key).
// ─────────────────────────────────────────────────────────────────────────────

export class Hud {
  private debugEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private crosshairEl: HTMLDivElement;
  private actionEl: HTMLDivElement;
  private actionTimer = 0;
  private debugVisible = true;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <style>
        #hud { position: fixed; inset: 0; pointer-events: none; font: 13px/1.45 ui-monospace, Menlo, Consolas, monospace; color: #cfe6ff; }
        #hud .crosshair { position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px;
          border-radius: 50%; background: #7fe3ff; box-shadow: 0 0 8px #3fc8ff; opacity: .85; }
        #hud .crosshair::after { content: ""; position: absolute; inset: -10px; border: 2px solid #7fe3ff; border-radius: 50%;
          opacity: 0; transform: scale(.4); transition: opacity .12s, transform .12s; }
        #hud .crosshair.aiming::after { opacity: 1; transform: scale(1); }
        #hud .action { position: absolute; left: 0; right: 0; top: calc(50% + 34px); text-align: center; letter-spacing: .12em;
          color: #ffb066; opacity: 0; }
        #hud .title { position: absolute; left: 16px; top: 12px; letter-spacing: .12em; font-size: 12px; opacity: .8; }
        #hud .title b { color: #ffb066; }
        #hud .help { position: absolute; left: 16px; bottom: 14px; opacity: .75; }
        #hud .debug { position: absolute; right: 16px; top: 12px; text-align: right; opacity: .8; white-space: pre; }
        #hud .prompt { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
          background: rgba(3,4,12,.45); font-size: 16px; letter-spacing: .08em; }
        #hud .prompt div { padding: 14px 22px; border: 1px solid #3fc8ff88; background: #060a18cc; border-radius: 6px; }
        #hud .loading { color: #ffb066; }
      </style>
      <div class="crosshair"></div>
      <div class="action"></div>
      <div class="title"><b>FABLE IN SPACE</b> · M1 TEST RANGE</div>
      <div class="help">WASD move · Mouse look · Shift sprint · Space jump · Left click blade (hold: heavy) · Right click aim · Q power · \` debug · Esc release mouse</div>
      <div class="debug"></div>
      <div class="prompt"><div class="loading">Loading physics…</div></div>
    `;
    this.debugEl = root.querySelector(".debug") as HTMLDivElement;
    this.crosshairEl = root.querySelector(".crosshair") as HTMLDivElement;
    this.actionEl = root.querySelector(".action") as HTMLDivElement;
    this.promptEl = root.querySelector(".prompt") as HTMLDivElement;
  }

  setReady(): void {
    this.promptEl.innerHTML = "<div>Click to play</div>";
  }

  setPointerLocked(locked: boolean): void {
    this.promptEl.style.display = locked ? "none" : "flex";
  }

  /** Small dot normally; a ring while aiming. (Turning red over an enemy comes with the first enemy, #8.) */
  setAiming(aiming: boolean): void {
    this.crosshairEl.classList.toggle("aiming", aiming);
  }

  /** Placeholder: names the action the game understood, until the real blade, blaster and power exist. */
  showAction(name: string): void {
    this.actionEl.textContent = name;
    this.actionEl.style.opacity = "1";
    clearTimeout(this.actionTimer);
    this.actionTimer = window.setTimeout(() => (this.actionEl.style.opacity = "0"), 350);
  }

  toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    this.debugEl.style.display = this.debugVisible ? "block" : "none";
  }

  updateDebug(info: { fps: number; tps: number; speed: number; state: string; pos: { x: number; y: number; z: number } }): void {
    if (!this.debugVisible) return;
    this.debugEl.textContent =
      `${info.fps.toFixed(0)} fps · ${info.tps} ticks/s\n` +
      `speed ${info.speed.toFixed(1)} m/s\n` +
      `${info.state}\n` +
      `x ${info.pos.x.toFixed(1)}  y ${info.pos.y.toFixed(1)}  z ${info.pos.z.toFixed(1)}`;
  }
}
