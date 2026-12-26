// WORK BOOK — the job board, the job you're on, and the shops you own with their prices.
// From a board it also shows what's on offer there. With J you can look at the rest anywhere.

import type { PlanetId } from "../config/storyData";
import { BOUNTIES, CARGO, PAYDAY, PRICE_LEVELS, PRICE_TALK, SHOP_IDS, SHOPS, type PriceLevel, type ShopId } from "../config/workData";
import { GIFT_IDS, GIFTS, SUITOR_IDS, SUITORS } from "../config/loveData";
import { PEOPLE } from "../config/storyData";
import type { StoryState } from "../story/story";
import type { Job } from "../story/work";

const PLANETS: Record<PlanetId, string> = { overtime: "Overtime", casino: "the Golden Exit", office: "Head Office", painted: "Still Life" };

/** One line about the job, for the corner of the screen. */
export function jobWords(job: Job, s: StoryState): string {
  if (job.kind === "bounty") {
    const b = BOUNTIES[job.id];
    return `${b.name} ${b.name === "The Kevins" ? "are" : "is"} waiting in the ${b.planet === "overtime" ? "loading yard on Overtime" : "High Roller Pit"}`;
  }
  const c = CARGO[job.id];
  const { planet } = SHOPS[c.from === "overtime" ? "gifts" : "bar"];
  return `Take “${c.label}” to ${PEOPLE[c.to].name}${s.planet === planet ? "" : ` at ${PLANETS[planet]}`}`;
}

export class WorkBook {
  isOpen = false;
  private atBoard = false;
  private root = document.createElement("div");

  constructor(private readonly story: () => StoryState | null, private readonly onTake: () => void, private readonly onDrop: () => void, private readonly isFighting: () => boolean, private readonly onClose: () => void) {
    this.root.id = "work";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Jobs and shops");
    this.root.style.display = "none";
    document.body.append(this.root);
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      const s = this.story();
      if (!b || !s) return;
      if (b.dataset.do === "close") return this.onClose();
      if (b.dataset.do === "drop") {
        s.work.drop();
        this.onDrop();
      }
      if (b.dataset.take) {
        const [kind, id] = b.dataset.take.split(" ");
        if (s.work.take(kind as Job["kind"], id, Math.random())) return this.onTake();
      }
      if (b.dataset.price) {
        const [id, level] = b.dataset.price.split(" ");
        s.work.setPrices(id as ShopId, Number(level) as PriceLevel);
      }
      this.draw(b.dataset.price ? `[data-price="${b.dataset.price}"]` : "[data-do=close]");
    });
    window.addEventListener("keydown", (e) => {
      if (this.isOpen && e.key === "Escape") this.onClose();
    });
  }

  open(atBoard: boolean): void {
    this.atBoard = atBoard;
    this.isOpen = true;
    this.root.style.display = "block";
    this.draw("[data-take]");
    this.root.scrollTop = 0;
  }

  close(): void {
    this.isOpen = false;
    this.root.style.display = "none";
  }

  private draw(focus: string): void {
    const s = this.story();
    if (!s) return;
    const { work, love } = s;
    const friends = SUITOR_IDS.filter((id) => love.isOpen(id));
    const pocket = GIFT_IDS.filter((id) => love.gifts[id]).map((id) => `${GIFTS[id].name.replace(/[,(].*/, "").trim().toLowerCase()}${(love.gifts[id] ?? 0) > 1 ? ` (${love.gifts[id]})` : ""}`).join(", ");
    const here = s.planet;
    const offers = [
      ...work.bounties(here).map((id) => ({ take: `bounty ${id}`, tag: work.beaten[id] ? "Bounty, again" : "Bounty", title: BOUNTIES[id].name, text: BOUNTIES[id].wanted, pay: work.bountyPay(id) })),
      ...work.cargo(here).map((id) => ({ take: `cargo ${id}`, tag: work.isSneaky(id) ? "Cargo, no questions asked" : "Cargo", title: `“${CARGO[id].label}”`, text: `For ${PEOPLE[CARGO[id].to].name} at ${PLANETS[here === "overtime" ? "casino" : "overtime"]}.${work.isSneaky(id) ? " Customs may have a question or two." : ""}`, pay: work.cargoPay(id) })),
    ];
    const nothing = !work.isOpen("overtime") ? "Only one note: “COURIER. FINISH WHAT YOU STARTED.” It's in Pip's handwriting." : "The board is empty. Finish your business on this planet, then people will trust you with theirs.";
    const minutes = (n: number) => (n < 1 ? "under a minute" : `${Math.round(n)} minutes`);
    this.root.innerHTML = `
      <style>
        #work { position: fixed; inset: 0; z-index: 10; overflow: auto; touch-action: pan-y; background: #140b08fa; color: #fbeedb; font: 15px/1.45 system-ui, sans-serif; }
        #work .page { max-width: 900px; margin: 0 auto; padding: calc(24px + env(safe-area-inset-top)) calc(20px + env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) calc(20px + env(safe-area-inset-left)); }
        #work header { display: flex; justify-content: space-between; align-items: center; gap: 16px; } #work h1 { margin: 0; font-size: 28px; line-height: 1.1; } #work h2 { font-size: 19px; margin: 26px 0 8px; color: #ffc880; } #work p { margin: 0; color: #dcc8ad; }
        #work .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; }
        #work .card { background: #241510; border: 1px solid #6b4a34; border-radius: 10px; padding: 13px 15px; display: flex; flex-direction: column; gap: 7px; } #work .card p { flex: 1; } #work h3 { margin: 0; font-size: 17px; } #work .tag { color: #ffb866; font-size: 13px; }
        #work .poster { background: #f0dfb4; color: #2b2118; border-color: #f0dfb4; } #work .poster p { color: #4a3a2a; } #work .poster .tag { color: #a3261c; font-weight: 700; }
        #work footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-weight: 700; }
        #work button { font: inherit; font-weight: 700; color: #fbeedb; background: #3a2418; border: 1px solid #a8683a; border-radius: 8px; padding: 9px 15px; cursor: pointer; } #work .poster button { background: #a3261c; border-color: #a3261c; color: #fff; } #work button:disabled { opacity: .45; cursor: default; } #work button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; } #work .poster button:focus-visible { outline-color: #2b2118; }
        #work .levels { display: flex; flex-wrap: wrap; gap: 6px; } #work .levels button { flex: 1; padding: 8px 6px; } #work [aria-pressed=true] { background: #ffb13d; border-color: #ffb13d; color: #2a1608; }
        #work .numbers { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; } #work .numbers b { text-align: right; }
      </style>
      <div class="page">
        <header><h1>${this.atBoard ? "Help wanted" : "Jobs and shops"}</h1><button type="button" data-do="close">Back</button></header>
        ${work.job ? `<h2>Your job</h2><div class="card"><p>${jobWords(work.job, s)}.</p><footer><span>${work.job.kind === "bounty" ? work.bountyPay(work.job.id) : work.cargoPay(work.job.id)} credits</span><button type="button" data-do="drop" ${this.isFighting() ? "disabled" : ""}>${this.isFighting() ? "Too late now" : "Give it up"}</button></footer></div>` : ""}
        ${this.atBoard ? `<h2>On the board</h2>${offers.length ? `<div class="grid">${offers.map((o) => `<div class="card poster"><span class="tag">${o.tag}</span><h3>${o.title}</h3><p>${o.text}</p><footer><span>${o.pay} credits</span><button type="button" data-take="${o.take}" ${work.job ? "disabled" : ""}>Take it</button></footer></div>`).join("")}</div>${work.job ? "<p>One job at a time. You're not a manager.</p>" : ""}` : `<p>${nothing}</p>`}` : work.job ? "" : "<h2>Your job</h2><p>None. There's a board near every landing pad. Gus always needs a hand, and the staff vein is behind the ConEv office.</p>"}
        ${friends.length && !this.atBoard ? `<h2>Matters of the heart</h2>${pocket ? `<p>In your pocket: ${pocket}.</p>` : ""}
        <div class="grid" style="margin-top:10px">${friends.map((id) => `<div class="card"><h3>${PEOPLE[id].name} <span class="tag" role="img" aria-label="${love.fullHearts(id)} of 5 hearts">${love.heartsOf(id)}</span></h3><p>${love.isMarried(id) ? SUITORS[id].perk : SUITORS[id].clue}</p><span class="tag">${love.nextStep(id)}</span></div>`).join("")}</div>` : ""}
        <h2>Your shops</h2>
        ${work.income ? `<p>${work.income} credits every payday. The next one is in ${Math.max(1, Math.round(PAYDAY - work.clock))} seconds.</p>` : "<p>You don't own any. Once the trouble on a planet is over, ask the shopkeepers.</p>"}
        <div class="grid" style="margin-top:10px">${SHOP_IDS.map((id) => {
          const shop = SHOPS[id];
          const level = work.shops[id];
          if (level === undefined) return `<div class="card"><h3>${shop.name}</h3><p>${PEOPLE[shop.keeper].name}, ${PLANETS[shop.planet]}</p><div class="numbers"><span>Price</span><b>${shop.price}</b><span>Income per payday</span><b>${work.rent(id, 0)} to ${work.rent(id, 2)}</b><span>Pays for itself in</span><b>${minutes((shop.price / shop.rent) * (PAYDAY / 60))}</b></div></div>`;
          return `<div class="card"><h3>${shop.name}</h3><p>${PRICE_LEVELS[level].text} ${level !== 1 ? `Word on the street: “${PRICE_TALK[id][level][0]}”` : ""}</p><div class="numbers"><span>Income per payday</span><b>${work.rent(id)}</b></div>
            <div class="levels" role="group" aria-label="Prices">${PRICE_LEVELS.map((l, i) => `<button type="button" data-price="${id} ${i}" aria-pressed="${i === level}">${l.name}</button>`).join("")}</div></div>`;
        }).join("")}</div>
      </div>`;
    (this.root.querySelector<HTMLElement>(`${focus}:not(:disabled)`) ?? this.root.querySelector<HTMLElement>("[data-do=close]"))?.focus({ preventScroll: true });
  }
}
