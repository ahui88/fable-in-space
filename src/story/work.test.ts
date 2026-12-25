import { describe, expect, it } from "vitest";
import { BOUNTIES, CARGO, PAYDAY, PRICE_MORALS, SEAL_TIP, SHOPS, type CargoId } from "../config/workData";
import { LINES, openingLine } from "../config/storyData";
import { Conversation } from "./conversation";
import { gossipHere } from "./gossip";
import { BAR, BarShift, MINE, MineShift } from "./shifts";
import { StoryState } from "./story";

function free(): StoryState {
  const s = new StoryState();
  Object.assign(s, { stage: "done", ending: "miners", trip: "done", house: "open", final: "mail", credits: 1000 });
  return s;
}
const reload = (s: StoryState) => StoryState.from(JSON.parse(JSON.stringify(s)));

describe("the job board", () => {
  it("is empty until the quest on that planet is over", () => {
    const s = new StoryState();
    expect([s.work.bounties("overtime"), s.work.cargo("overtime")]).toEqual([[], []]);
    expect(s.work.take("bounty", "intern", 0)).toBe(false);
    s.stage = "done";
    s.trip = "host";
    expect(s.work.bounties("overtime").length).toBe(3);
    expect(s.work.bounties("casino")).toEqual([]);
    expect(s.work.cargo("overtime").length).toBe(2);
  });
  it("one job at a time; a bounty pays full once, then half", () => {
    const s = free();
    expect(s.work.take("bounty", "seven", 0)).toBe(false); // hangs on the other planet's board
    expect(s.work.take("bounty", "intern", 0)).toBe(true);
    expect(s.work.take("bounty", "gary", 0)).toBe(false);
    expect(s.work.wonBounty()).toBe(BOUNTIES.intern.pay);
    s.work.take("bounty", "intern", 0);
    expect(s.work.wonBounty()).toBe(BOUNTIES.intern.pay / 2);
    expect(s.work.wonBounty()).toBe(0);
  });
  it("every box can be delivered, and only on the other planet", () => {
    for (const id of Object.keys(CARGO) as CargoId[]) {
      const s = free();
      const { from, to, pay } = CARGO[id];
      s.planet = from;
      s.work.job = { kind: "cargo", id, checked: true, smooth: true, peeked: id === "soup" };
      expect(openingLine(to, s)).toBe(`cargo ${id}`);
      new Conversation(`cargo ${id}`, s).next();
      expect([s.credits, s.work.job]).toEqual([1000 + pay + (id === "soup" ? 0 : SEAL_TIP), null]);
      expect(LINES).toHaveProperty([`box ${id}`]);
    }
  });
  it("customs only bothers smugglers who have landed", () => {
    const s = free();
    s.work.take("cargo", "forms", 0.9);
    expect(s.work.customsWaits).toBe(false);
    s.planet = "casino";
    s.aboard = true;
    expect(s.work.customsWaits).toBe(false);
    s.aboard = false;
    expect(s.work.customsWaits).toBe(true);
    const c = new Conversation("customs hello", s);
    c.choose(0); // not smooth: caught
    c.next();
    expect([s.work.job, s.credits]).toEqual([null, 1000]);
  });
  it("keeping a box pays more, and shows", () => {
    const s = free();
    s.work.take("cargo", "forms", 0);
    const c = () => new Conversation("box forms", s);
    expect(c().choices.length).toBe(1); // nobody to sell to here, or it would be free money
    s.planet = "casino";
    expect(c().choices.length).toBe(1); // not past customs yet
    if (s.work.job?.kind === "cargo") s.work.job.checked = true;
    c().choose(1);
    expect(s.credits).toBe(1000 + CARGO.forms.pay * 1.25);
    expect(s.good).toBeLessThan(0);
  });
});

describe("shops", () => {
  it("pay on payday, more when you're greedy", () => {
    const s = free();
    expect(s.work.buy("gifts")).toBe(false); // can't afford it
    expect(s.work.buy("store")).toBe(true);
    expect(s.credits).toBe(100);
    expect(s.work.tick(PAYDAY - 1)).toBeNull();
    expect(s.work.tick(1)).toEqual({ rent: SHOPS.store.rent, good: 0 });
    s.work.setPrices("store", 2);
    expect(s.work.tick(PAYDAY)?.rent).toBeGreaterThan(SHOPS.store.rent * 1.6);
    expect(s.good).toBe(-1);
  });
  it("prices alone make nobody a monster", () => {
    const s = free();
    s.work.buy("bar");
    s.work.setPrices("bar", 2);
    for (let i = 0; i < 200; i++) s.work.tick(PAYDAY);
    expect(s.good).toBe(-PRICE_MORALS);
    s.work.setPrices("bar", 0);
    for (let i = 0; i < 200; i++) s.work.tick(PAYDAY);
    expect(s.good).toBe(PRICE_MORALS);
  });
  it("every shop earns itself back in about 10 to 20 minutes", () => {
    for (const shop of Object.values(SHOPS)) {
      const minutes = (share: number) => (shop.price / (shop.rent * share)) * (PAYDAY / 60);
      expect(minutes(1.7)).toBeGreaterThan(9);
      expect(minutes(1)).toBeLessThan(20);
    }
  });
  it("owners pay half, friends of the miners less, their enemies more", () => {
    const s = free();
    s.factions.miners = 50;
    expect(s.price("tuxedo")).toBe(198);
    s.factions.miners = -50;
    expect(s.price("tuxedo")).toBe(253);
    s.work.buy("store");
    expect(s.price("tuxedo")).toBe(110);
  });
});

describe("shifts", () => {
  it("pay less when you're tired, until the next payday", () => {
    const s = free();
    expect([0, 0, 0, 0, 0].map(() => s.work.workedShift("bar", 100))).toEqual([100, 70, 49, 34, 30]);
    s.work.tick(PAYDAY);
    expect(s.work.workedShift("mine", 100)).toBe(100);
  });
  it("bar: the right order pays, a spill costs time and the combo", () => {
    const b = new BarShift(() => 0.3);
    for (const n of [...b.recipe]) b.pour(n);
    expect([b.served, b.combo, b.earned]).toEqual([1, 1, BAR.pay]);
    const left = b.left;
    expect(b.pour(3)).toBe("spilled");
    expect([b.combo, b.left]).toEqual([0, left - BAR.spillCost]);
    b.tick(99);
    expect(b.isOver).toBe(true);
    expect(b.pour(1)).toBeNull();
  });
  it("a good player earns about 40 to 90 per shift, a sleeping one nothing", () => {
    const bar = new BarShift();
    while (!bar.isOver) {
      bar.tick(bar.poured === 0 ? 0.9 : 0.4);
      bar.pour(bar.recipe[bar.poured]);
    }
    const mine = new MineShift();
    while (!mine.isOver) {
      mine.tick(1 / 60);
      const { from, to } = mine.zone;
      if (Math.abs(mine.at - (from + to) / 2) < 0.03 + Math.random() * 0.03) mine.swing();
    }
    for (const x of [bar.earned, mine.earned]) {
      expect(x).toBeGreaterThan(38);
      expect(x).toBeLessThan(110);
    }
    const asleep = new MineShift();
    for (let i = 0; i < 60 * MINE.swings * 3; i++) asleep.tick(1 / 60);
    expect([asleep.isOver, asleep.earned]).toEqual([true, 0]);
  });
});

describe("gossip", () => {
  it("news travels to the other planet, not to the one where it happened", () => {
    const s = free();
    expect(gossipHere("casino", s).join()).toContain("weekends");
    expect(gossipHere("overtime", s).join()).not.toContain("weekends");
    expect(gossipHere("overtime", new StoryState())).toEqual([]);
  });
  it("customers talk about your prices, shopkeepers don't", () => {
    const s = free();
    s.credits = 5000;
    const before = gossipHere("overtime", s).length;
    s.work.buy("clinic");
    s.work.setPrices("clinic", 2);
    expect(gossipHere("overtime", s, "bo").length).toBeGreaterThan(before);
    expect(gossipHere("overtime", s, "bo").join()).not.toContain("soup!");
    expect(gossipHere("overtime", s, "gus").length).toBe(before);
  });
});

describe("saving", () => {
  it("remembers jobs and shops, and survives nonsense", () => {
    const s = free();
    s.work.buy("bar");
    s.work.setPrices("bar", 2);
    s.work.take("cargo", "forms", 0.1);
    s.work.workedShift("bar", 10);
    expect(JSON.stringify(reload(s))).toBe(JSON.stringify(s));
    const odd = JSON.parse(JSON.stringify(s));
    odd.work = { job: { kind: "cargo", id: "gun" }, shops: { bar: 7, moon: 1 }, clock: "late", beaten: 3 };
    expect([StoryState.from(odd).work.job, StoryState.from(odd).work.shops]).toEqual([null, {}]);
  });
});
