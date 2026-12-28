// GARAGE — the workbench on the ship: four parts, three improvements each, paid in credits.

import { PART_IDS, PARTS, type PartId } from "../config/flightData";
import { GUN_IDS, gunOf, type GunId } from "../config/gunData";
import type { StoryState } from "../story/story";

export class Garage {
  isOpen = false;
  private root = document.createElement("div");

  constructor(private readonly story: () => StoryState | null, private readonly onBuy: () => void, private readonly gunKeys: () => string, private readonly onClose: () => void) {
    this.root.id = "garage";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Workbench");
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (b?.dataset.do === "close") return this.onClose();
      const gun = b?.dataset.gun as GunId | undefined;
      if (gun && this.story()?.buildGun(gun)) {
        this.onBuy();
        this.draw("[data-do=close]");
      }
      const id = b?.dataset.part as PartId | undefined;
      if (!id || !this.story()?.fleet.buy(id)) return;
      this.onBuy();
      this.draw(`[data-part=${id}]`);
    });
    window.addEventListener("keydown", (e) => {
      if (this.isOpen && e.key === "Escape") this.onClose();
    });
  }

  open(): void {
    this.isOpen = true;
    this.root.style.display = "block";
    this.draw("[data-part]");
    this.root.scrollTop = 0;
  }

  close(): void {
    this.isOpen = false;
    this.root.style.display = "none";
  }

  private draw(focus: string): void {
    const s = this.story();
    if (!s) return;
    this.root.innerHTML = `
      <style>
        #garage { position: fixed; inset: 0; z-index: 10; overflow: auto; touch-action: pan-y; background: #0e1218fa; color: #f3ecdc; font: 15px/1.45 system-ui, sans-serif; }
        #garage .page { max-width: 940px; margin: 0 auto; padding: calc(24px + env(safe-area-inset-top)) calc(20px + env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) calc(20px + env(safe-area-inset-left)); }
        #garage header { display: flex; justify-content: space-between; align-items: center; gap: 16px; } #garage h1 { margin: 0; font-size: 28px; line-height: 1.1; } #garage p { margin: 0; color: #c6ccd6; }
        #garage .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(205px, 1fr)); gap: 12px; margin-top: 18px; }
        #garage .card { background: #18202b; border: 1px solid #3d4a5e; border-radius: 10px; padding: 13px 15px; display: flex; flex-direction: column; gap: 8px; } #garage .card p { flex: 1; } #garage h2 { margin: 0; font-size: 18px; } #garage .pips { color: #ffb13d; letter-spacing: 3px; } #garage b { color: #ffc880; }
        #garage button { font: inherit; font-weight: 700; color: #f3ecdc; background: #26334a; border: 1px solid #6f86ad; border-radius: 8px; padding: 9px 15px; cursor: pointer; } #garage .card button:not(:disabled) { background: #ffb13d; border-color: #ffb13d; color: #2a1608; } #garage button:disabled { opacity: .6; cursor: default; } #garage button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
      </style>
      <div class="page"><header><h1>Workbench</h1><button type="button" data-do="close">Back</button></header>
        <p>You have ${s.credits} credits. Nan does the welding. Nobody taught her, and nobody dares to ask.</p>
        <div class="grid">${PART_IDS.map((id) => {
          const p = PARTS[id];
          const level = s.fleet.parts[id];
          const price = s.fleet.price(id);
          return `<div class="card"><h2>${p.name}</h2><span class="pips" role="img" aria-label="Level ${level} of 3">${"■".repeat(level)}${"□".repeat(3 - level)}</span><p>${p.text}</p>
            <div>${p.values[level]} ${p.unit}${price === null ? "" : ` → <b>${p.values[level + 1]}</b>`}</div>
            <button type="button" data-part="${id}" ${price === null || s.credits < price ? "disabled" : ""}>${price === null ? "As good as it gets" : `${p.levels[level]} · ${price}`}</button></div>`;
        }).join("")}</div>
        ${GUN_IDS.filter((id) => gunOf(id).from.by === "bench").map((id) => {
          const gun = gunOf(id);
          const price = s.gunPrice(id);
          return `<h2 style="margin-top:24px">For your other hip</h2><div class="grid"><div class="card" style="grid-column: 1 / -1"><h2>${gun.name}</h2><p>${gun.description} Made of whatever fell off the hull.${price === null ? ` <b>${this.gunKeys()} changes blasters.</b>` : ""}</p>
            <button type="button" data-gun="${id}" ${price === null || s.credits < price ? "disabled" : ""}>${price === null ? "It's yours" : `Weld it together · ${price}`}</button></div></div>`;
        }).join("")}</div>`;
    (this.root.querySelector<HTMLElement>(`${focus}:not(:disabled)`) ?? this.root.querySelector<HTMLElement>("[data-do=close]"))?.focus({ preventScroll: true });
  }
}
