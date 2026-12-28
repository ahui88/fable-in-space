// MIRROR — a good look at your hero: what he's become, what people think, and what he wears.

import { ITEMS, WEARABLE, type ItemId } from "../config/storyData";
import { GUN_IDS, gunOf, type GunId } from "../config/gunData";
import type { StoryState } from "../story/story";
import type { Transformation } from "../story/transformation";

export class Mirror {
  isOpen = false;
  /** Radians the view is turned around him. */
  turn = 0.35;
  private root = document.createElement("div");

  constructor(private readonly body: () => Transformation, private readonly story: () => StoryState | null, private readonly onChange: () => void, private readonly onClose: () => void) {
    this.root.id = "mirror";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Your hero");
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (!b) return;
      if (b.dataset.do === "close") return this.onClose();
      if (b.dataset.do === "left") this.turn -= Math.PI / 4;
      if (b.dataset.do === "right") this.turn += Math.PI / 4;
      const id = b.dataset.wear as ItemId | undefined;
      const s = this.story();
      const gun = b.dataset.gun as GunId | undefined;
      if (gun && s?.guns.hold(gun)) {
        this.onChange();
        this.draw(undefined, gun);
      }
      if (id && s) {
        s.wear(id, !s.worn.has(id));
        this.onChange();
        this.draw(id);
      }
    });
    // Drag beside the panel to walk around him.
    let from: number | null = null;
    this.root.addEventListener("pointerdown", (e) => {
      if (e.target === this.root) from = e.clientX;
    });
    this.root.addEventListener("pointermove", (e) => {
      if (from === null) return;
      this.turn += (e.clientX - from) * 0.01;
      from = e.clientX;
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) this.root.addEventListener(type, () => (from = null));
    // On the window: after a drag, nothing in here has the focus.
    window.addEventListener("keydown", (e) => {
      if (!this.isOpen) return;
      if (e.key === "Escape") this.onClose();
      if (e.key === "ArrowLeft") this.turn -= 0.3;
      if (e.key === "ArrowRight") this.turn += 0.3;
    });
  }

  /** In pixels: this much of the screen is not free. */
  get panelSize(): { width: number; height: number } {
    const r = this.root.querySelector(".panel")?.getBoundingClientRect();
    return { width: r?.width ?? 0, height: r?.height ?? 0 };
  }

  open(): void {
    this.isOpen = true;
    this.turn = 0.35;
    this.root.style.display = "block";
    this.draw();
  }

  close(): void {
    this.isOpen = false;
    this.root.style.display = "none";
  }

  private draw(focus?: string, gun?: GunId): void {
    const t = this.body();
    const s = this.story();
    const escape = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
    const bar = (name: string, share: number, color: string) => `<div class="row"><span>${name}</span><i><b style="width:${Math.round(share * 100)}%;background:${color}"></b></i></div>`;
    const scale = (name: string, value: number, low: string, high: string) => `<div class="scale"><span>${low}</span><i role="img" aria-label="${name}: ${value}"><b style="left:${50 + value / 2}%"></b></i><span>${high}</span></div>`;
    const owned = s ? WEARABLE.filter((id) => s.items.has(id)) : [];
    this.root.innerHTML = `
      <style>
        #mirror { position: fixed; inset: 0; z-index: 10; color: #fbeedb; font: 15px/1.45 system-ui, sans-serif; touch-action: none; cursor: grab; }
        #mirror .panel { position: absolute; right: 0; top: 0; bottom: 0; width: min(390px, 100%); box-sizing: border-box; overflow: auto; background: #140b08; padding: calc(22px + env(safe-area-inset-top)) calc(22px + env(safe-area-inset-right)) 22px 22px; cursor: default; touch-action: pan-y; }
        #mirror h1 { margin: 0; font-size: 28px; line-height: 1.1; } #mirror .title { color: #ffc880; margin: 2px 0 14px; }
        #mirror h2 { font-size: 16px; margin: 20px 0 6px; color: #ffc880; }
        #mirror .row { display: grid; grid-template-columns: 84px 1fr; align-items: center; gap: 12px; margin: 5px 0; }
        #mirror i { display: block; position: relative; height: 8px; border-radius: 4px; background: #ffffff1f; font-style: normal; }
        #mirror .row b { display: block; height: 100%; border-radius: 4px; }
        #mirror .scale { display: grid; grid-template-columns: 84px 1fr 60px; align-items: center; gap: 12px; margin: 9px 0; }
        #mirror .scale i { background: linear-gradient(90deg, #a81f2d, #4a4048, #7fd4ff); }
        #mirror .scale.sides i { background: #ffffff1f; }
        #mirror .scale b { position: absolute; top: -4px; width: 4px; height: 16px; margin-left: -2px; background: #fff; border-radius: 2px; }
        #mirror button { font: inherit; font-weight: 600; color: inherit; background: #2a1a14; border: 1px solid #a8683a; border-radius: 8px; padding: 9px 14px; cursor: pointer; }
        #mirror button:hover { background: #4a2c1c; } #mirror button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
        #mirror button[aria-pressed=true] { background: #ffb13d; color: #2a1608; border-color: #ffb13d; }
        #mirror .buttons { display: flex; flex-wrap: wrap; gap: 8px; } #mirror p { margin: 0; color: #dcc8ad; }
        #mirror .turns { position: absolute; left: calc((100% - min(390px, 100%)) / 2); bottom: 26px; transform: translateX(-50%); display: flex; gap: 10px; }
        @media (orientation: portrait) { #mirror .panel { top: 48%; width: 100%; } #mirror .turns { left: 50%; bottom: calc(52% + 12px); } }
      </style>
      <div class="turns"><button type="button" data-do="left" aria-label="Turn left">◀</button><button type="button" data-do="right" aria-label="Turn right">▶</button></div>
      <div class="panel">
        <h1>${escape(s?.name ?? "Test pilot")}, ${t.years}</h1><p class="title">${escape(s?.title ?? "On the test range")}</p>
        <div class="buttons"><button type="button" data-do="close">Back</button></div>
        <h2>What you've trained</h2>
        ${bar("Strength", t.trees.strength, "#ff8a4a")}${bar("Skill", t.trees.skill, "#5fd8ff")}${bar("Will", t.trees.will, "#b98cff")}
        ${s ? `<h2>What you've done</h2>${scale("Morals", s.good, "Wicked", "Good")}
        <h2>What they think of you</h2><div class="sides">${scale("Miners", s.factions.miners, "Miners", "")}${scale("Company", s.factions.company, "Company", "")}${s.factions.guests ? scale("Guests", s.factions.guests, "Guests", "") : ""}</div>
        <p>${s.scars === 0 ? "No scars yet." : `Knocked out ${s.scars === 1 ? "once" : `${s.scars} times`}. Dr. Maybe sends her regards.`}</p>
        <h2>Blasters</h2><div class="buttons">${s.guns.owned.map((id) => `<button type="button" data-gun="${id}" aria-pressed="${s.guns.held === id}">${gunOf(id).name}</button>`).join("")}</div>
        <p style="margin-top:8px">${s.guns.gun.description}</p>
        ${GUN_IDS.some((id) => !s.guns.has(id)) ? `<p style="margin-top:8px;opacity:.8">Still out there:<br>${GUN_IDS.filter((id) => !s.guns.has(id)).map((id) => `${gunOf(id).name}. ${gunOf(id).hint}`).join("<br>")}</p>` : ""}
        <h2>Wardrobe</h2><div class="buttons">${owned.length ? owned.map((id) => `<button type="button" data-wear="${id}" aria-pressed="${s.worn.has(id)}">${escape(ITEMS[id].name.replace(/ \(.*/, ""))}</button>`).join("") : "<p>One space suit. Nessa sells more at the Company Store.</p>"}</div>` : ""}
      </div>`;
    this.root.querySelector<HTMLElement>(gun ? `[data-gun="${gun}"]` : focus ? `[data-wear="${focus}"]` : '[data-do="close"]')?.focus({ preventScroll: true });
  }
}
