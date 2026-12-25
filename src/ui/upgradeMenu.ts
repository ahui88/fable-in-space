// UPGRADE MENU (issue #18) — the screen where XP is spent. The game is paused while it's open.

import type { Upgrades } from "../combat/upgrades";
import type { Style, XpPools } from "../combat/xp";
import { yearsFor } from "../story/transformation";
import { UPGRADES, type UpgradeId } from "../config/upgradeData";

const TREES: { style: Style; title: string; from: string; color: string }[] = [
  { style: "strength", title: "Strength", from: "Earned with the blade", color: "#ff8a4a" },
  { style: "skill", title: "Skill", from: "Earned with the blaster", color: "#5fd8ff" },
  { style: "will", title: "Will", from: "Earned with powers", color: "#b98cff" },
];

export class UpgradeMenu {
  isOpen = false;
  private root = document.createElement("div");

  constructor(
    private readonly upgrades: Upgrades,
    private readonly xp: XpPools,
    /** The player closed the menu with a button. */
    private readonly onClose: () => void,
    private readonly onBuy: () => void,
    private readonly onMirror: () => void,
    private readonly age: () => number,
    /** Null: on the test range there's nothing to do but fight. */
    private readonly onWork: (() => void) | null,
  ) {
    this.root.id = "upgrades";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Upgrades");
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("click", (e) => {
      const button = (e.target as HTMLElement).closest("button");
      if (!button) return;
      if (button.dataset.buy) {
        if (this.upgrades.buy(button.dataset.buy as UpgradeId)) this.onBuy();
      } else if (button.dataset.do === "refund") this.upgrades.refundAll();
      else if (button.dataset.do === "close") return this.onClose();
      else if (button.dataset.do === "mirror") return this.onMirror();
      else if (button.dataset.do === "work") return this.onWork?.();
      this.draw(button.dataset.buy ?? button.dataset.do);
    });
    window.addEventListener("keydown", (e) => {
      if (this.isOpen && e.key === "Escape") this.onClose();
    });
  }

  open(): void {
    this.isOpen = true;
    this.root.style.display = "block";
    this.draw();
    this.root.scrollTop = 0;
  }

  close(): void {
    this.isOpen = false;
    this.root.style.display = "none";
  }

  /** @param focus which button had the focus, so keyboard users keep their place. */
  private draw(focus?: string): void {
    const label = { owned: "Owned", affordable: "Buy", tooExpensive: "Not enough XP", locked: "Locked" };
    this.root.innerHTML = `
      <style>
        #upgrades { position: fixed; inset: 0; z-index: 10; overflow: auto; background: #04060ffa; color: #dcecff; font: 14px/1.45 system-ui, sans-serif; }
        #upgrades { touch-action: pan-y; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
        #upgrades .page { max-width: 1080px; margin: 0 auto; padding: 28px 20px; }
        #upgrades header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 20px; }
        #upgrades h1 { margin: 0 auto 0 0; font-size: 26px; }
        #upgrades .trees { display: grid; grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 20px; }
        #upgrades h2 { margin: 0; font-size: 19px; color: var(--c); display: flex; justify-content: space-between; }
        #upgrades .from { margin: 0 0 10px; opacity: .7; }
        #upgrades article { margin-bottom: 10px; padding: 12px 14px; background: #101728; border: 1px solid #2a3550; border-radius: 8px; }
        #upgrades article.owned { border-color: var(--c); }
        #upgrades article.locked { opacity: .55; }
        #upgrades h3 { margin: 0 0 3px; font-size: 15px; }
        #upgrades article p { margin: 0 0 10px; }
        #upgrades article footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
        #upgrades button { font: inherit; font-weight: 600; padding: 8px 16px; border-radius: 6px; border: 1px solid #44557a; background: #1b2540; color: inherit; cursor: pointer; }
        #upgrades button:hover:enabled { background: #28365c; }
        #upgrades button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
        #upgrades button:disabled { cursor: default; opacity: .75; border-color: transparent; background: none; padding-inline: 0; }
        #upgrades article.affordable button { background: var(--c); border-color: var(--c); color: #0a0e18; }
      </style>
      <div class="page">
        <header><h1>Upgrades</h1><button data-do="mirror">Your hero</button>${this.onWork ? '<button data-do="work">Jobs and shops</button>' : ""}<button data-do="refund">Refund all</button><button data-do="close">Back to the fight</button></header>
        <p class="from">You are ${this.age()}. Power costs years: every upgrade makes you older, and shows on your body. A refund gives the years back.</p>
        <div class="trees">${TREES.map(
          (t) => `<section style="--c:${t.color}">
            <h2><span>${t.title}</span><span>${Math.floor(this.xp.available(t.style))} XP</span></h2>
            <p class="from">${t.from}</p>
            ${UPGRADES.filter((u) => u.style === t.style)
              .map((u) => {
                const state = this.upgrades.state(u);
                const needs = state === "locked" ? `Needs ${UPGRADES.find((x) => x.id === u.needs)?.name}` : `${u.cost} XP · ${yearsFor(u.cost)} years`;
                return `<article class="${state}"><h3>${u.name}</h3><p>${u.description}</p>
                  <footer><span>${needs}</span><button data-buy="${u.id}" ${state === "affordable" ? "" : "disabled"}>${label[state]}</button></footer></article>`;
              })
              .join("")}
          </section>`,
        ).join("")}</div>
      </div>`;
    const button = (selector: string) => this.root.querySelector<HTMLButtonElement>(`button${selector}:enabled`);
    const next = focus && (button(`[data-buy="${focus}"]`) ?? button(`[data-do="${focus}"]`));
    (next || button("[data-buy]") || button('[data-do="close"]'))?.focus({ preventScroll: true });
  }
}
