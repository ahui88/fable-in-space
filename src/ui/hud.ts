// ─────────────────────────────────────────────────────────────────────────────
// HUD — plain HTML layered over the 3D canvas: crosshair, controls help,
// a "click to play" prompt, and a debug readout (toggle with the ` key).
// ─────────────────────────────────────────────────────────────────────────────

export class Hud {
  private debugEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private debugVisible = true;
  private crosshairEl: HTMLDivElement;
  private actionEl: HTMLDivElement;
  private actionTimer = 0;

  constructor(root: HTMLElement) {
    root.innerHTML = `
      <style>
        #hud { position: fixed; inset: 0; pointer-events: none; font: 13px/1.45 ui-monospace, Menlo, Consolas, monospace; color: #cfe6ff; }
        #hud .crosshair { position: absolute; left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px;
          box-sizing: border-box; border: 0 solid #7fe3ff;
          border-radius: 50%; background: #7fe3ff; box-shadow: 0 0 8px #3fc8ff; opacity: .85; transition: all .12s; }
        #hud .crosshair.aim { width: 26px; height: 26px; margin: -13px 0 0 -13px; border-width: 2px; background: transparent; opacity: 1; }
        #hud .action { position: absolute; left: 0; right: 0; top: calc(50% + 48px); text-align: center; font-size: 15px;
          color: #ffb066; text-shadow: 0 1px 4px #000; opacity: 0; transition: opacity .25s; }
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
      <div class="title"><b>FABLE IN SPACE</b> · M0 TEST RANGE</div>
      <div class="help">WASD move · Mouse look · Shift sprint · Space jump<br>Left click blade (hold = heavy) · Hold right click aim · Q power<br>\` debug · Esc release mouse</div>
      <div class="debug"></div>
      <div class="prompt"><div class="loading">Loading physics…</div></div>
    `;
    this.debugEl = root.querySelector(".debug") as HTMLDivElement;
    this.promptEl = root.querySelector(".prompt") as HTMLDivElement;
    this.crosshairEl = root.querySelector(".crosshair") as HTMLDivElement;
    this.actionEl = root.querySelector(".action") as HTMLDivElement;
  }

  setReady(): void {
    this.promptEl.innerHTML = "<div>Click to play</div>";
  }

  setPointerLocked(locked: boolean): void {
    this.promptEl.style.display = locked ? "none" : "flex";
  }

  /** Small dot normally, a ring while aiming. */
  setAiming(aiming: boolean): void {
    this.crosshairEl.classList.toggle("aim", aiming);
  }

  /** Placeholder feedback: names the attack that fired, until real attacks exist (#4, #5, #7). */
  showAction(text: string): void {
    this.actionEl.textContent = text;
    this.actionEl.style.opacity = "1";
    window.clearTimeout(this.actionTimer);
    this.actionTimer = window.setTimeout(() => (this.actionEl.style.opacity = "0"), 600);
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
