// ─────────────────────────────────────────────────────────────────────────────
// WORK DATA — ways to make money, and what people say about you behind your back.
//
// Jobs from the board (bounties and cargo), shifts (bar and mine), shops you can own,
// and rumors. Rules are in story/work.ts and story/shifts.ts. Change the numbers here.
// ─────────────────────────────────────────────────────────────────────────────

import type { RealLook } from "./realRobotData";
import { statueOn } from "./fameData";
import type { StoryState } from "../story/story";
import type { HouseRule } from "./casinoData";
import type { Choice, Line, PersonId, PlanetId } from "./storyData";

// ── Bounties: one named robot each, with a twist ─────────────────────────────

/** How this robot differs from others of its kind. Multipliers. */
export interface EnemyMod {
  health?: number;
  size?: number;
  speed?: number;
  damage?: number;
  /** Lifelike version: comes as somebody else than usual. */
  look?: RealLook;
}

export interface Bounty {
  planet: PlanetId;
  name: string;
  /** On the poster. */
  wanted: string;
  pay: number;
  robots: ("rusher" | "drone" | "shield" | "boss")[];
  mod: EnemyMod;
  /** The mod is for all of them, not only for the first. */
  all?: boolean;
  paint: string;
  rule?: HouseRule;
}

export const BOUNTIES = {
  intern: { planet: "overtime", name: "The Unpaid Intern", wanted: "Does three jobs at once, all of them running. Very fast. Very tired.", pay: 60, robots: ["rusher"], mod: { speed: 1.4, health: 2.4, size: 0.8, look: "intern" }, paint: "#8fd0e8" },
  kevins: { planet: "overtime", name: "The Kevins", wanted: "Two compliance officers with one name. Whatever happens to one of them, the other one signs it off. So far nothing has ever happened to either.", pay: 90, robots: ["shield", "shield"], mod: { look: "crab" }, all: true, paint: "#e8c24a" },
  gary: { planet: "overtime", name: "Gary from Accounting", wanted: "Large. Patient. Has kept every receipt since the planet formed. Whatever you do to him, he pays back. With interest. Spinning.", pay: 120, robots: ["shield"], mod: { size: 1.45, look: "tortoise" }, paint: "#7a5ac0" },
  seven: { planet: "casino", name: "Lucky Seven", wanted: "Seven drones who share one brain cell. It's somebody else's turn with it.", pay: 130, robots: ["drone", "drone", "drone", "drone", "drone", "drone", "drone"], mod: { health: 0.35, size: 0.75, damage: 0.5 }, all: true, paint: "#ff8ac0" },
  bouncer: { planet: "casino", name: "Tiny", wanted: "Bouncer. Armored all over. The name is a joke nobody has explained to him. Can fly. Nobody has explained that to him, either.", pay: 120, robots: ["rusher"], mod: { size: 1.6, look: "beetle" }, paint: "#2f9a5a" },
  employee: { planet: "casino", name: "Former Employee of the Month", wanted: "A Regional Manager who was replaced by a spreadsheet. Took his desk lamp with him. Now he turns off everybody else's lights.", pay: 220, robots: ["boss"], mod: { look: "angler" }, paint: "#e0502e" },
  committee: { planet: "casino", name: "The Committee", wanted: "Five Regional Managers in one suit, to save on suits. Can't be hurt without a majority. They voted on this poster. Three against, one for, one asleep.", pay: 240, robots: ["boss"], mod: { look: "committee" }, paint: "#a01f6a" },
} satisfies Record<string, Bounty>;
export type BountyId = keyof typeof BOUNTIES;
/** A robot you've already beaten pays this much of the first price. */
export const REPEAT_PAY = 0.5;

// ── Cargo ────────────────────────────────────────────────────────────────────

export interface Cargo {
  from: PlanetId;
  to: PersonId;
  label: string;
  pay: number;
  /** Better paid, because nobody is supposed to know. Customs would like to. */
  sneaky?: boolean;
  /** What you see if you look. */
  inside: string;
  thanks: string;
}

export const CARGO = {
  soup: { from: "overtime", to: "odette", label: "Soup, family size", pay: 60, inside: "It really is soup. It's still hot. It was sealed eleven days ago.", thanks: "The souvenir soup! We put it in little globes. You shake it, and it's still soup." },
  rocks: { from: "overtime", to: "moss", label: "Rocks, decorative", pay: 65, inside: "Rocks. One of them has a smaller rock inside. It's tasteful, really.", thanks: "I ordered these! Or I am these. Either way, thank you." },
  forms: { from: "overtime", to: "ferris", label: "NOTHING. (Really.)", pay: 140, sneaky: true, inside: "Four hundred copies of form 27. Whoever gets these will be a king.", thanks: "Is that... form 27? Keep your voice down. I have to sit. I AM sitting." },
  shrimp: { from: "casino", to: "gus", label: "Shrimp (photographs)", pay: 60, inside: "Forty photographs of the same shrimp. It looks tired in the last few.", thanks: "Good. Menu's been empty. Now it's got pictures." },
  carpet: { from: "casino", to: "bo", label: "One carpet sample, loud", pay: 65, inside: "A square of casino carpet. You look away, and it's still there.", thanks: "For my tent. It's nice. It's looking at me." },
  dice: { from: "casino", to: "marl", label: "Definitely not dice", pay: 140, sneaky: true, inside: "Loaded dice, and a note: 'For the pension fund.'", thanks: "Ah, my medicine. Rattles, does it? That's how you know it's working." },
} satisfies Record<string, Cargo>;
export type CargoId = keyof typeof CARGO;
/** Selling the cargo yourself pays this much of the fee. */
export const KEEP_PAY = 1.25;
/** Extra for a box that nobody looked into. */
export const SEAL_TIP = 15;
export const BRIBE = 60;
/** How often customs believes in laundry. */
export const LIE_LUCK = 0.7;

// ── Shifts ───────────────────────────────────────────────────────────────────

/** Tired: every further shift before the next payday pays this much of the one before, but never less than the second number. */
export const TIRED = { factor: 0.7, least: 0.3 };

// ── Shops ────────────────────────────────────────────────────────────────────

export type ShopId = "bar" | "clinic" | "store" | "gifts";
export interface Shop {
  name: string;
  planet: PlanetId;
  keeper: PersonId;
  price: number;
  /** Credits per payday at fair prices. */
  rent: number;
}
export const SHOPS: Record<ShopId, Shop> = {
  bar: { name: "The Last Straw", planet: "overtime", keeper: "gus", price: 600, rent: 72 },
  clinic: { name: "Walk-It-Off Clinic", planet: "overtime", keeper: "doc", price: 750, rent: 88 },
  store: { name: "Company Store", planet: "overtime", keeper: "nessa", price: 900, rent: 104 },
  gifts: { name: "Exit Through the Gift Shop", planet: "casino", keeper: "odette", price: 1200, rent: 136 },
};
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[];
/** Seconds of playing from one payday to the next. */
export const PAYDAY = 120;
/** What you charge the customers. Morals count once per payday, however many shops you have. */
export const PRICE_LEVELS = [
  { name: "Generous", rent: 0.5, good: 1, text: "Half the income. People will love you for it, slowly." },
  { name: "Fair", rent: 1, good: 0, text: "Nobody writes songs about fair." },
  { name: "Greedy", rent: 1.7, good: -1, text: "More money, and everyone knows whose fault it is." },
] as const;
export type PriceLevel = 0 | 1 | 2;
/** Prices alone make nobody a saint or a monster. */
export const PRICE_MORALS = 25;
/** An owner pays half in his own shop. */
export const OWNER_PRICE = 0.5;
/** What shopkeepers do when their side likes or hates you: below, above, and the factors. */
export const STANDING = { liked: 30, hated: -30, discount: 0.9, extra: 1.15 };

// ── What people say ──────────────────────────────────────────────────────────

export interface Rumor {
  /** Where people say it: news travels, and gets worse on the way. */
  on: PlanetId;
  if: (s: StoryState) => boolean;
  lines: string[];
}
const landed = (s: StoryState) => s.trip !== "none" && !["mail", "fly"].includes(s.trip);
export const RUMORS: Rumor[] = [
  { on: "overtime", if: (s) => s.art.end === "open", lines: ["There's a planet that's never the same twice. Like the soup.", "They say a courier told a painter to stop. She's been thrilled ever since."] },
  { on: "overtime", if: (s) => s.art.end === "sold", lines: ["Head office bought a view. It's a planet. They've hung it in the lobby.", "I heard there's a gentleman in it who blinks."] },
  { on: "casino", if: (s) => s.art.end === "signed", lines: ["There's a new master about. Works in planets. Can't draw hands.", "I heard he signed a sunset, and then he sent it a bill.", "My cousin bought a print. It's just his name."] },
  { on: "casino", if: (s) => s.ending === "miners", lines: ["Some courier gave a whole planet weekends. We've never met one. A weekend, I mean.", "I heard he beat a manager with a spoon. For soup!", "They say he freed the miners. Or the minors. It was loud when I heard it."] },
  { on: "casino", if: (s) => s.ending === "company" && !s.isFreed, lines: ["That mining town got ever so cheerful. Nobody's complained since. Nobody's done anything since.", "I heard a courier delivered happiness. Express. You had to sign for it.", "My cousin's on Overtime. He writes every day now. It's just smiles. Pages of smiles."] },
  { on: "casino", if: (s) => s.isFreed, lines: ["That cheerful mining town has started complaining again. Isn't it lovely?", "My cousin on Overtime wrote. No smiles. Four pages about his back. I cried."] },
  { on: "casino", if: (s) => s.ending === "both", lines: ["Somebody sold the same box twice. TWICE! That's the most casino thing I ever heard.", "I heard a parcel does stand-up now. Better reviews than ours.", "They say he's eleven feet tall and owes everybody."] },
  { on: "overtime", if: (s) => landed(s) && s.trip === "done" && s.house === "open", lines: ["Somebody opened a casino. No, OPENED it. As in, the doors.", "211 people went home at once. The trains were awful.", "I heard he punched a building until it apologized."] },
  { on: "overtime", if: (s) => s.trip === "done" && s.house === "partner", lines: ["That courier owns a casino now. Funny how the money finds them.", "My aunt went to the Golden Exit. She writes that she's nearly out.", "I heard he's got a queue named after him."] },
  { on: "overtime", if: (s) => s.trip === "done" && s.house === "swindle", lines: ["He told a building to get in the queue. And it DID.", "I heard he won a casino at cards and lost it on the way home.", "They say it's still in line. They say it brought a book."] },
  { on: "overtime", if: (s) => s.good <= -40, lines: ["Don't stare. They say his eyes do that when he's hungry.", "I heard he kicked a dog. Not HIS dog. He's nice to his dog."] },
  { on: "casino", if: (s) => s.good >= 40, lines: ["Is that a halo? They charge extra for those here.", "I heard he pays for things. With MONEY."] },
  { on: "overtime", if: (s) => s.work.count("bounty") >= 2, lines: ["He took down another one off the board. I'd put MY boss up there, but who'd pay?", "I heard he does robots, weddings and light plumbing."] },
  { on: "casino", if: (s) => s.work.count("bounty") >= 2, lines: ["That's the bounty fellow. Stand up straight.", "I heard he only hunts robots. I've been rolling my R's, to be safe."] },
  { on: "overtime", if: (s) => s.love.dating.length === 1, lines: ["That courier's courting. They were seen going up to his ship. His NAN was there.", "I heard it's serious. I heard there was stew."] },
  { on: "casino", if: (s) => s.love.dating.length === 1, lines: ["He's sweet on someone. You can tell. He tipped a plant.", "I heard he took somebody to dinner. In ORBIT. Show-off."] },
  { on: "overtime", if: (s) => s.love.dating.length > 1, lines: ["He's seeing two people at once. Neither of them knows. We all know."] },
  { on: "casino", if: (s) => s.love.dating.length > 1, lines: ["Two at once! He'll be wanting a loyalty card."] },
  { on: "overtime", if: (s) => s.love.spouse !== null, lines: ["He's MARRIED now. In orbit. You can't even throw rice up there, it just stays.", "I heard a cook did the ceremony. I heard she cried in the stew."] },
  { on: "casino", if: (s) => s.love.spouse !== null, lines: ["That's the married one. Somebody got a bargain.", "Three people are wearing black today. I'm not saying it's about him."] },
  { on: "overtime", if: (s) => statueOn("overtime", s) !== null, lines: ["Have you seen the statue? The nose is wrong. It's better.", "My lad wants to be a courier now. We've hidden his shoes."] },
  { on: "casino", if: (s) => statueOn("casino", s) !== null, lines: ["That statue's been tipped more than I have.", "He's shorter than his statue. They always are."] },
  { on: "overtime", if: (s) => s.final === "done" && s.verdict === "close", lines: ["Head Office has closed. We got a letter. It just said 'go home'. I thought that WAS a threat.", "He turned the company off. At the wall, I heard."] },
  { on: "casino", if: (s) => s.final === "done" && s.verdict === "close", lines: ["The company's gone. Who's going to tell us what we want now?", "I heard he beat a chair. Fair fight, they say. It was sitting down."] },
  { on: "overtime", if: (s) => s.final === "done" && s.verdict === "chair", lines: ["Don't say anything about the new boss. That's him. Hello, sir!", "New memo: smiling is now optional, and we've all opted in. Haven't we?"] },
  { on: "casino", if: (s) => s.final === "done" && s.verdict === "chair", lines: ["That's the new CEO. Look busy. Look HAPPY and busy.", "I heard the chair fits him. That's what worries me."] },
  { on: "overtime", if: (s) => s.final === "done" && s.verdict === "loop", lines: ["Head Office hasn't sent a memo in weeks. I sent THEM one. I got nine hundred back.", "They say it's writing to itself. My uncle did that."] },
  { on: "casino", if: (s) => s.final === "done" && s.verdict === "loop", lines: ["Kind regards! It's what everyone says now. Nobody knows why.", "I heard he asked a company a question, and it's still answering."] },
  { on: "overtime", if: (s) => s.final === "done" && s.verdict === "nan", lines: ["Somebody's nan runs the galaxy now. We've all had socks.", "New rule: nobody goes down the mine without a proper breakfast."] },
  { on: "casino", if: (s) => s.final === "done" && s.verdict === "nan", lines: ["She came by. She looked at the carpet. She said 'hm'. It's being replaced.", "I heard she made a building apologize. Not him. HER."] },
  { on: "overtime", if: (s) => s.work.count("kept") >= 1, lines: ["I wouldn't give HIM my post.", "He delivers, they say. Eventually. Some of it."] },
];
/** What customers mutter about the prices you set. */
export const PRICE_TALK: Record<ShopId, Record<PriceLevel, string[]>> = {
  bar: { 0: ["Drinks went DOWN. I checked behind the sign for a camera."], 1: ["Same prices at the Straw as last week. Suspicious."], 2: ["Ten credits to LOOK at the soup!", "The Straw's new owner is a crook. Lovely shoulders, but a crook."] },
  clinic: { 0: ["I got a new knee and CHANGE."], 1: ["The clinic charged me what it said it would. I felt ill again."], 2: ["The clinic charges by the ouch now.", "I'm not going to the clinic at those prices. I'll keep the arm where it is."] },
  store: { 0: ["The store's new owner is soft in the head. Long may he live."], 1: ["Everything at the store costs what it's worth. What's the catch?"], 2: ["The store wants eight credits for a bag. The bag's for the receipt."] },
  gifts: { 0: ["I bought a mug and got CHANGE. What do you do with change?"], 1: ["A fair price at the gift shop. In HERE! I had to sit down."], 2: ["Forty credits for a fridge magnet. I haven't got a fridge.", "Whoever owns the gift shop has learned a lot from the casino."] },
};

/** The box you're carrying isn't talking. Yet. */
export const boxLine = (id: CargoId): string => `box ${id}`;

const deal = (shop: ShopId): Choice[] => [
  { text: "Deal.", to: `${shop} sold`, event: `own ${shop}`, if: (s) => s.credits >= SHOPS[shop].price },
  { text: "Not today.", to: null },
];
const price = (shop: ShopId) => `${SHOPS[shop].price} credits`;

/** For a shopkeeper's opening line: buy the place, or ask how it's going. */
export const shopChoices = (shop: ShopId): Choice[] => [
  { text: "Would you sell me this place?", to: `${shop} offer`, if: (s) => s.work.canBuy(shop) },
  { text: "How's business?", to: `${shop} business`, if: (s) => s.work.owns(shop) },
];

export const WORK_LINES: Record<string, Line> = {
  "gus chat": { who: "gus", text: "Talk's free. Don't tell anyone, I'll have to start charging.", choices: [
    { text: "What do you make of the strike?", to: "gus strike", if: (s) => s.ending === null },
    { text: "Tell me about the Regional Manager.", to: "gus boss" },
    { text: "Heard anything lately?", to: "gus rumor" },
  ] },
  "gus rumor": { who: "gus", text: "I hear everything. I just don't listen. Ask the others, they get it all wrong, but with feeling.", to: null },
  "gus shift": { who: "gus", text: "Can you hold a glass? Good. They shout, you pour, in the right order. Break nothing you can't afford.", to: null, event: "barShift" },

  "bar offer": { who: "gus", text: `Sell? Hm. ${price("bar")}. I stay, the stool stays, the smell stays.`, choices: deal("bar") },
  "bar sold": { who: "gus", text: "Yours, then. First order of business: you owe me for the brown.", to: null },
  "bar business 0": { who: "gus", text: "You've made it so cheap they can afford to be happy. It's unsettling. Fewer fights, though.", to: null },
  "bar business 1": { who: "gus", text: "Steady. Some drink. Some pay. Some both.", to: null },
  "bar business 2": { who: "gus", text: "They're paying. They're spitting first, but they're paying.", to: null },
  "clinic offer": { who: "doc", text: `Buy the clinic? For ${price("clinic")} you get two beds, one license (expired), and a drawer I'd rather you didn't open.`, choices: deal("clinic") },
  "clinic sold": { who: "doc", text: "Congratulations! You're now legally responsible for everything I've ever done. Sign here. And here. And run.", to: null },
  "clinic business 0": { who: "doc", text: "We treat anyone now! Even people who are ill. It's a whole new field for me.", to: null },
  "clinic business 1": { who: "doc", text: "As many came in as went out. I count that as a perfect week.", to: null },
  "clinic business 2": { who: "doc", text: "At these prices they get better in the waiting room. Out of spite. Medically, it's fascinating.", to: null },
  "store offer": { who: "nessa", text: `Everything's for sale, love, that's the whole idea. ${price("store")}, and I'll throw in the counter. I come with the counter.`, choices: deal("store") },
  "store sold": { who: "nessa", text: "Sold! Best thing I ever sold, and it wasn't even mine. You get the owner's price from now on. Half off, boss.", to: null },
  "store business 0": { who: "nessa", text: "They're buying things they NEED. I've never seen it before. It's quite moving.", to: null },
  "store business 1": { who: "nessa", text: "Not bad. Not good. I've put a sign up that says so.", to: null },
  "store business 2": { who: "nessa", text: "Wonderful. I sold a man his own hat. You and me, boss, we'll go far, and we'll have to.", to: null },
  "gifts offer": { who: "odette", text: `The shop? ${price("gifts")}. It's the only place here that's ever made an honest profit. By accident.`, choices: deal("gifts") },
  "gifts sold": { who: "odette", text: "Oh, boss! I'll make a mug with your face on it. Half off for you, full price for everyone who likes you.", to: null },
  "gifts business 0": { who: "odette", text: "I gave a lady her change and she asked me what it was. We both cried a little.", to: null },
  "gifts business 1": { who: "odette", text: "Mugs are up, tote bags are down. The snow globes have formed a queue.", to: null },
  "gifts business 2": { who: "odette", text: "Forty credits a magnet! I feel terrible. I feel terrible in new shoes.", to: null },

  "customs hello": { who: "customs", text: "Halt! Customs. I'm a very small drone with a very large stamp. Anything to declare?", choices: [
    { text: "Just laundry.", to: "customs lie", tone: "funny" },
    { text: `Here's ${BRIBE} credits. Buy a bigger stamp.`, to: "customs bribed", deed: "bribed", if: (s) => s.credits >= BRIBE, tone: "evil" },
    { text: "Yes. This box. Take it.", to: "customs honest", deed: "honest", event: "seized", tone: "good" },
  ] },
  "customs fooled": { who: "customs", text: "Laundry. It says 'NOTHING, REALLY' on the side, but it does look like laundry. Move along, citizen!", to: null },
  "customs caught": { who: "customs", text: "I have scanned the laundry. It is not laundry. I'm taking the box, and I'm very disappointed, and I'm STAMPING you.", to: null, event: "seized" },
  "customs bribed": { who: "customs", text: "I have never been so insulted. Thank you. I've already picked out the stamp.", to: null },
  "customs honest": { who: "customs", text: "You... declared it? Nobody has ever... I need a moment. I'm going to tell my mother about you.", to: null },
  "cargo dice happy": { who: "marl", text: "A box! For ME! I don't remember why! I don't need to! Isn't it a lovely box!", to: null, event: "delivered" },
  "cargo carpet happy": { who: "bo", text: "It's got COLORS! I'm going to stand on it until I stop being happy! So, forever!", to: null, event: "delivered" },
  "box kept": { who: "box", text: "Somebody down there pays cash and asks nothing. It's gone before you've finished feeling bad.", to: null },
  ...Object.fromEntries((Object.keys(CARGO) as CargoId[]).flatMap((id): [string, Line][] => [
    [boxLine(id), { who: "box", text: CARGO[id].inside, choices: [
      { text: "Close it again. None of my business.", to: null },
      { text: `Keep it and sell it. (${Math.round(CARGO[id].pay * KEEP_PAY)} credits)`, to: "box kept", event: "kept", if: (s: StoryState) => s.work.canSell, tone: "evil" },
    ] }],
    [`cargo ${id}`, { who: CARGO[id].to, text: CARGO[id].thanks, to: null, event: "delivered" }],
  ])),
};
