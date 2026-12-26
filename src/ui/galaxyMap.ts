// GALAXY MAP — where the ship can go. Planets you know, and a few you don't.

import { ENCOUNTERS } from "../config/flightData";
import { canPaint } from "../config/paintData";
import type { PlanetId } from "../config/storyData";
import type { StoryState } from "../story/story";

interface Stop {
  id: PlanetId | null;
  name: string;
  text: string;
  /** Place on the map, in percent. */
  x: number;
  y: number;
  color: string;
}

export const STOPS: Stop[] = [
  { id: "overtime", name: "Overtime", text: "Mining town. 25-hour days, 26-hour shifts, lukewarm soup.", x: 24, y: 62, color: "#d0743f" },
  { id: "casino", name: "The Golden Exit", text: "Casino resort. Nobody has ever left a bad review. Nobody has ever left.", x: 60, y: 34, color: "#b04fa8" },
  { id: "office", name: "Head Office", text: "Consolidated Everything. It's square. All of it.", x: 84, y: 72, color: "#7f93a8" },
  { id: "painted", name: "Still Life", text: "A planet with a frame around it. Somebody drew it on the map afterwards.", x: 47, y: 84, color: "#7fae6a" },
];

export class GalaxyMap {
  isOpen = false;
  private root = document.createElement("div");

  constructor(private readonly story: () => StoryState | null, private readonly onFly: (to: PlanetId) => void, private readonly onTrouble: () => void, private readonly onClose: () => void) {
    this.root.id = "galaxy";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Galaxy map");
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (b?.dataset.do === "close") this.onClose();
      if (b?.dataset.do === "trouble") this.onTrouble();
      if (b?.dataset.fly && !b.disabled) this.onFly(b.dataset.fly as PlanetId);
    });
    window.addEventListener("keydown", (e) => {
      if (this.isOpen && e.key === "Escape") this.onClose();
    });
  }

  close(): void {
    this.isOpen = false;
    this.root.style.display = "none";
  }

  open(): void {
    const s = this.story();
    if (!s) return;
    this.isOpen = true;
    this.root.style.display = "block";
    const canFly = (id: PlanetId | null) => id === "overtime" || (id === "casino" && !["none", "mail"].includes(s.trip)) || (id === "office" && !["none", "mail"].includes(s.final)) || (id === "painted" && canPaint(s));
    const [a, b, c] = STOPS;
    this.root.innerHTML = `
      <style>
        #galaxy { position: fixed; inset: 0; z-index: 10; overflow: auto; color: #fbeedb; font: 15px/1.45 system-ui, sans-serif; background: radial-gradient(circle at 62% 30%, #3a1f52 0, #0000 42%), radial-gradient(circle at 22% 66%, #4a2a1e 0, #0000 38%), #0a0814; }
        #galaxy .page { box-sizing: border-box; max-width: 980px; min-height: 100%; margin: 0 auto; display: flex; flex-direction: column; padding: calc(20px + env(safe-area-inset-top)) calc(20px + env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) calc(20px + env(safe-area-inset-left)); }
        #galaxy header { display: flex; align-items: center; justify-content: space-between; gap: 16px; } #galaxy h1 { margin: 0; font-size: 28px; line-height: 1.1; }
        #galaxy .sky { position: relative; flex: 1; min-height: 250px; margin: 12px 0; }
        #galaxy svg { position: absolute; inset: 0; width: 100%; height: 100%; }
        #galaxy .dot { position: absolute; transform: translate(-50%, -50%); display: grid; justify-items: center; gap: 6px; font-weight: 600; text-align: center; }
        #galaxy .dot i { width: clamp(44px, 9vw, 84px); aspect-ratio: 1; border-radius: 50%; background: radial-gradient(circle at 32% 30%, #ffffff55, #0000 45%), var(--c); box-shadow: inset -10px -10px 22px #0009; }
        #galaxy .dot.square i { border-radius: 9px; transform: rotate(8deg) scale(.86); }
        #galaxy .dot.here i { outline: 3px solid #ffd98a; outline-offset: 5px; } #galaxy .dot.locked { opacity: .55; }
        #galaxy .list { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; }
        #galaxy .stop { background: #1a1024e6; border: 1px solid #4a3560; border-radius: 10px; padding: 13px 15px; display: flex; flex-direction: column; gap: 9px; } #galaxy .stop p { margin: 0; color: #dcc8d8; flex: 1; } #galaxy h2 { margin: 0; font-size: 17px; }
        #galaxy button { font: inherit; font-weight: 700; color: #2a1608; background: #ffb13d; border: 0; border-radius: 8px; padding: 10px 16px; cursor: pointer; }
        #galaxy button:disabled, #galaxy header button { background: #35254a; color: #e8d8ee; } #galaxy button:disabled { cursor: default; }
        #galaxy button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
        @media (max-height: 480px) { #galaxy .sky { display: none; } #galaxy .list { margin-top: 12px; } }
      </style>
      <div class="page">
        <header><h1>Where to?</h1><button type="button" data-do="close">Back</button></header>
        <div class="sky" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${stars()}<path d="M${a.x} ${a.y} Q 40 30 ${b.x} ${b.y} Q 78 44 ${c.x} ${c.y}" fill="none" stroke="#ffd98a" stroke-dasharray="1.2 1.4" stroke-width=".4" vector-effect="none"/></svg>
          ${STOPS.map((p) => `<div class="dot ${p.id === "office" ? "square" : ""} ${p.id === s.planet ? "here" : ""} ${canFly(p.id) ? "" : "locked"}" style="left:${p.x}%;top:${p.y}%;--c:${p.color}"><i></i>${p.name}</div>`).join("")}</div>
        <div class="list">${STOPS.map((p) => `<div class="stop"><h2>${p.name}</h2><p>${p.text}</p>
          <button type="button" ${p.id ? `data-fly="${p.id}"` : ""} ${p.id === s.planet || !canFly(p.id) ? "disabled" : ""}>${p.id === s.planet ? "You're in orbit here" : canFly(p.id) ? `Fly to ${p.name.replace(/^The /, "the ")}` : p.id ? "Not on the map yet" : "Closed"}</button></div>`).join("")}${s.fleet.hasMet ? `<div class="stop"><h2>Look for trouble</h2><p>Three waves of angry stationery, and ${ENCOUNTERS.patrol.pay + Math.min(10, s.fleet.patrols) * 8} credits if you come back. It gets worse every time.</p><button type="button" data-do="trouble">Go looking</button></div>` : ""}</div>
      </div>`;
    this.root.scrollTop = 0;
    (this.root.querySelector<HTMLElement>(".list button:not(:disabled)") ?? this.root.querySelector<HTMLElement>("[data-do=close]"))?.focus({ preventScroll: true });
  }
}

function stars(): string {
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 90 }, () => `<circle cx="${(r() * 100).toFixed(1)}" cy="${(r() * 100).toFixed(1)}" r="${(0.08 + r() * 0.14).toFixed(2)}" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`).join("");
}
