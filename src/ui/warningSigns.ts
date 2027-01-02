// WARNING SIGNS — a sign over every robot that is about to hit: round = parry, pointed = get away.
//
// The robots' eyes say the same in red and purple. Not everybody can tell those two apart, and
// in a big fight nobody can see every eye. Off by default: Settings, "Signs over attacks".

import type { Bindings } from "../core/bindings";
import { Vector3 } from "../core/babylon";
import type { Enemy } from "../enemies/enemy";
import type { ToScreen } from "./hud";

export class WarningSigns {
  private readonly root = document.createElement("div");
  private readonly signs: HTMLElement[] = [];

  constructor() {
    this.root.id = "signs";
    this.root.innerHTML = `<style>#signs { position: fixed; inset: 0; z-index: 6; pointer-events: none; overflow: hidden; font: 800 calc(15px * var(--text, 1))/1 system-ui, sans-serif; }
      #signs div { position: absolute; left: 0; top: 0; display: none; will-change: transform; }
      #signs b { display: grid; place-items: center; min-width: 2.5em; height: 2.5em; box-sizing: border-box; padding: 0 .7em; border-radius: 2em; background: #fff; color: #10121a; border: 3px solid #10121a; box-shadow: 0 0 0 3px #fff; white-space: nowrap; }
      #signs .away b { border-radius: 0; background: #10121a; color: #ffe14a; border-color: #ffe14a; box-shadow: 0 0 0 3px #10121a; }
      #signs .away b::before { content: "▲"; } #signs .away b { grid-auto-flow: column; gap: .45em; }</style>`;
    document.body.append(this.root);
  }

  update(isOn: boolean, foes: readonly Enemy[], keys: Bindings, toScreen: ToScreen): void {
    let n = 0;
    if (isOn) for (const e of foes) {
      const { brain, data } = e;
      if (brain.state !== "windup" || !brain.attack || e.health.isDead) continue;
      const p = toScreen(e.position.add(new Vector3(0, data.hover + data.height + 0.55, 0)));
      if (!p) continue;
      const s = (this.signs[n] ??= this.root.appendChild(Object.assign(document.createElement("div"), { innerHTML: "<b></b>" })));
      n++;
      const canParry = brain.attack.canParry;
      s.className = canParry ? "" : "away";
      const words = keys.label(canParry ? "parry" : "dodge");
      const b = s.firstChild as HTMLElement;
      if (b.textContent !== words) b.textContent = words;
      s.style.display = "block";
      // Grows while there's still time, so its size says "when"
      s.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%) scale(${0.75 + 0.45 * brain.windupProgress})`;
    }
    for (let i = n; i < this.signs.length; i++) this.signs[i].style.display = "none";
  }
}
