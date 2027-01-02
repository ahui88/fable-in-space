// ─────────────────────────────────────────────────────────────────────────────
// STORY DATA — the first quest: who says what, what you can answer, and what it costs.
//
// A conversation is a set of lines with names. Each line leads to the next one, or to
// choices. A choice can need something (`if`), do something (`deed`, `event`, `buy`)
// and lead on. No code: to change the story, change the words here.
// Canon and tone: docs/narrative/story-bible.md.
// ─────────────────────────────────────────────────────────────────────────────

import type { RealLook } from "./realRobotData";
import type { GunId } from "./gunData";
import type { StoryState } from "../story/story";
import { CASINO_LINES, CASINO_PEOPLE, HOUSE_NAME, type CasinoPersonId, type HouseEnding } from "./casinoData";
import { CARGO, shopChoices, WORK_LINES, type ShopId } from "./workData";
import { COMPANY_NAME, HOME_LINES, NAN_AFTER, OFFICE_LINES, OFFICE_PEOPLE, type OfficePersonId, type Verdict } from "./officeData";
import { PAINT_LINES, PAINT_PEOPLE, paintLine, type ArtEnding, type PaintEvent, type PaintPersonId } from "./paintData";
import { FLIGHT_LINES } from "./flightData";
import { FAME_LINES } from "./fameData";
import { heartChoice, isSuitor, LOVE_LINES, LOVE_VARIANTS, presentChoice, type GiftId, type LoveEvent } from "./loveData";
import { CREW_LINES, isCrewId, NAN, type CrewId } from "./crewData";
import { POT_LINES, type HomeEvent } from "./homeData";

/** Planets you can fly to. */
export type PlanetId = "overtime" | "casino" | "office" | "painted";
export const PLANET_IDS: PlanetId[] = ["overtime", "casino", "office", "painted"];
export type PlaceId = PlanetId | "ship";

// ── Deeds: everything the galaxy has an opinion about ────────────────────────

export type Faction = "miners" | "company" | "guests";

export interface Deed {
  /** Shown to the player. */
  title: string;
  /** Good is positive, evil negative. */
  good?: number;
  miners?: number;
  company?: number;
  guests?: number;
  credits?: number;
  renown?: number;
  /** Changes what people think of you only this many times. */
  counts?: number;
}

export const DEEDS = {
  politeToPip: { title: "Agreed with a manager", company: 5 },
  rudeToPip: { title: "Talked back to a manager", company: -5, miners: 3 },
  heardDot: { title: "Listened to the strikers", good: 3, miners: 5 },
  mockedStrike: { title: "Mocked a picket line", good: -4, miners: -6 },
  clearedYard: { title: "Cleared the loading yard", renown: 10, credits: 40 },
  gaveToCompany: { title: "Delivered the parcel, as ordered", good: -40, miners: -50, company: 50, credits: 500, renown: 30 },
  gaveToMiners: { title: "Gave the parcel to the strikers", good: 40, miners: 50, company: -50, renown: 30 },
  soldTwice: { title: "Sold the same parcel twice", good: -12, miners: -15, company: -15, credits: 420, renown: 40 },
  finaleMiners: { title: "Beat the Regional Manager", miners: 10, renown: 40 },
  finaleCompany: { title: "Broke the robot picket line", company: 10, credits: 100, renown: 40 },
  finaleBoth: { title: "Survived the audit", renown: 40, credits: 60 },
  heardLou: { title: "Promised to bring Lou home", good: 3, guests: 5 },
  clearedPit: { title: "Got past the bouncers", renown: 10, credits: 60 },
  openedDoors: { title: "Opened every door", good: 40, guests: 50, company: -40, renown: 30 },
  partnered: { title: "Became a partner", good: -40, guests: -50, company: 40, credits: 600, renown: 30 },
  trickedHouse: { title: "Tricked a building", good: 5, guests: 20, company: -20, credits: 350, renown: 40 },
  finaleOpen: { title: "Beat the Pit Boss", guests: 10, renown: 40 },
  finalePartner: { title: "Stopped the check-out rush", company: 10, credits: 120, renown: 40 },
  finaleSwindle: { title: "Beat the Pit Boss", renown: 40, credits: 60 },
  bountyDone: { title: "Bounty collected", renown: 5 },
  deliveredCargo: { title: "Delivered, unopened", good: 1, renown: 2, counts: 5 },
  keptCargo: { title: "Kept somebody's parcel", good: -6 },
  bribed: { title: "Bribed a customs drone", good: -2, credits: -40, counts: 5 },
  honest: { title: "Told customs the truth", good: 4, counts: 2 },
  tippedGus: { title: "Tipped the barkeep", good: 2, miners: 2, credits: -10, counts: 2 },
  verdictClose: { title: "Closed the company", good: 45, miners: 20, company: -100, guests: 20, renown: 60 },
  verdictChair: { title: "Took the chair", good: -50, miners: -30, company: 100, guests: -30, renown: 60, credits: 5000 },
  verdictLoop: { title: "Asked a company to confirm", good: 8, company: -40, renown: 60 },
  verdictNan: { title: "Asked your grandmother", good: 25, miners: 20, company: 20, guests: 20, renown: 60 },
  beatTheChair: { title: "Beat the Chair", renown: 60, credits: 300 },
  passedReview: { title: "Passed your performance review", renown: 20, credits: 100 },
  wonDogfight: { title: "Won a fight in space", renown: 4, counts: 12 },
  leftACorner: { title: "Left a masterpiece unfinished", good: 15, company: -10, renown: 20 },
  soldTheView: { title: "Sold somebody's planet", good: -20, company: 15, credits: 900, renown: 20 },
  signedIt: { title: "Signed somebody else's planet", good: -2, renown: 45 },
  married: { title: "Got married, in orbit", renown: 15, counts: 1 },
  scaredSomeone: { title: "Threatened a bystander", good: -1, counts: 5 },
} satisfies Record<string, Deed>;
export type DeedId = keyof typeof DEEDS;

// ── The quest ────────────────────────────────────────────────────────────────

export type Stage = "deliver" | "listen" | "yard" | "choose" | "finale" | "wrapup" | "done";
export type Ending = "miners" | "company" | "both";
export type Place = "gate" | "pip" | "dot";

export const QUEST_NAME = "Handle With Care";
export const OBJECTIVES: Record<Stage, { text: string; at: Place[] }> = {
  deliver: { text: "Deliver the parcel to the ConEv office", at: ["pip"] },
  listen: { text: "Ask Dot Grimshaw why nobody is working", at: ["dot"] },
  yard: { text: "Clear the security robots out of the loading yard", at: ["gate"] },
  choose: { text: "Decide who gets the parcel: Dot or Pip", at: ["dot", "pip"] },
  finale: { text: "Trouble in the loading yard. Again", at: ["gate"] },
  wrapup: { text: "Tell them how it went", at: ["dot", "pip"] },
  done: { text: "Quest complete. Have a look around town", at: [] }, // the second quest takes over
};

/** Who answers the bell in the loading yard, one group after the other. */
export interface Fight {
  title: string;
  detail: string;
  robots: ("rusher" | "drone" | "shield" | "boss" | "chair")[];
  /** Somebody else's robots, in their colors. */
  paint?: "union" | "luggage" | "gold";
  /** What this boss is called. */
  boss?: string;
  /** Lifelike version: who plays him, if it isn't the usual one. */
  look?: RealLook;
}
export const YARD_FIGHTS: Fight[] = [
  { title: "BADGE CHECK", detail: "Your badge has expired. So will you.", robots: ["rusher"] },
  { title: "BADGE CHECK, AGAIN", detail: "Two forms of identification, please.", robots: ["rusher", "rusher"] },
  { title: "SECOND NOTICE", detail: "Security has requested more security.", robots: ["shield", "rusher", "drone"] },
];
export const FINALES: Record<Ending, Fight[]> = {
  miners: [{ title: "THE REGIONAL MANAGER", detail: "He'd like to discuss your attitude.", robots: ["boss"] }],
  both: [{ title: "SURPRISE AUDIT", detail: "The Regional Manager has found a discrepancy. It's you.", robots: ["boss"] }],
  company: [
    { title: "ROBOT PICKET LINE", detail: "The miners taught the loaders to strike. They strike hard.", robots: ["rusher", "rusher", "drone"], paint: "union" },
    { title: "SOLIDARITY", detail: "They brought friends.", robots: ["shield", "shield", "rusher", "drone"], paint: "union" },
  ],
};

export const INTRO: string[] = [
  "The galaxy, probably a Tuesday. You haul cargo in a ship called the Second Notice. It's named after your mail.",
  "Today's job: one parcel, marked HANDLE WITH CARE, for a mining planet called Overtime. Pays 500 credits. You owe 9,000.",
  "The parcel has been humming since breakfast. You've decided that's none of your business.",
];

export const ENDINGS: Record<Ending, { title: string; text: string }> = {
  miners: { title: "Friend of the Working Person", text: "The strike is won. Overtime now has a 24-hour day, soup, and a hero it can't afford to pay." },
  company: { title: "Employee of the Month", text: "Everyone on Overtime is happy now. Nobody can stop being happy. You've been paid in full." },
  both: { title: "Freelance Consultant", text: "Both sides paid, both sides lost, and the parcel now tells jokes on the office roof. You've never been richer, or less invited." },
};

// ── People ───────────────────────────────────────────────────────────────────

export type PersonId = "pip" | "dot" | "doc" | "gus" | "nessa" | "tilly" | "marl" | "bo" | "nan" | CasinoPersonId | OfficePersonId | PaintPersonId;

export interface PersonInfo {
  name: string;
  job: string;
  /** Pitch of the mumbling while they talk. */
  voice: number;
  /** Said to passersby. By the ending of the quest on their planet, once there is one. */
  barks: string[];
  after: Partial<Record<Ending | HouseEnding | Verdict | ArtEnding | "freed", string[]>>;
  emotes: { nod: string; dance: string; mock: string; threaten: string };
}

const HAPPY = ["I love shifts!", "Productivity is a kind of hug!", "I haven't blinked since noon!", "Remember weekends? I don't!", "My back hurts and it's WONDERFUL!"];

export const PEOPLE: Record<PersonId, PersonInfo> = {
  pip: {
    name: "Pip Larkwell", job: "Assistant to the Regional Manager", voice: 250,
    barks: ["Is it a strike if I don't acknowledge it?", "Please don't lean on the building. It's leased.", "I've sent an email about this."],
    after: { miners: ["I've been asked to work an eight-hour day. What do I DO with the rest?", "I'm in the union now. I'm the treasurer."], company: ["Morale is up 900 percent!", "The dancing is optional. They just can't stop."], both: ["The parcel is on my roof. It knows my middle name.", "Head office wants a receipt. For a CONCEPT."] },
    emotes: { nod: "Finally, professionalism.", dance: "Is that... billable?", mock: "I'm writing this down.", threaten: "I have a form for that! Several!" },
  },
  dot: {
    name: "Dot Grimshaw", job: "Strike leader, Local 404", voice: 170,
    barks: ["What do we want? Weekends! When do we want them? On weekends!", "Twenty-six hours a day, they had us. Do the math.", "Local 404! Most people can't find us."],
    after: { miners: ["Eight hours. Eight! I've taken up pottery.", "Soup's on, courier. For life."], company: HAPPY, both: ["You sold us a battery. A BATTERY.", "We're still on strike. Out of spite, mostly."] },
    emotes: { nod: "Good. Someone with manners.", dance: "Ha! Do that on the picket line.", mock: "My gran did it better, and she's a statue.", threaten: "Sweetheart, I've been threatened by a mountain." },
  },
  doc: {
    name: "Dr. Maybe", job: "Walk-It-Off Clinic", voice: 215,
    barks: ["You look alive. Let me check.", "Two procedures, one price! Not saying which two.", "I'm nearly a doctor."],
    after: { miners: ["The union wants me to wash my hands. BETWEEN patients.", "Fewer injuries. It's a disaster."], company: ["No complaints today! None! It's unsettling.", "They come in smiling. They leave smiling. I didn't treat them."], both: ["Someone threw a pickaxe at someone. Lovely.", "Business as usual, thank goodness."] },
    emotes: { nod: "Neck still works. That'll be ten credits.", dance: "Hips fine, dignity terminal.", mock: "I can fix that face. Probably.", threaten: "Careful. I know where your spleen is. Do you?" },
  },
  gus: {
    name: "Gus", job: "The Last Straw, food and drink", voice: 110,
    barks: ["Soup of the day is soup.", "Tab's closed. Tab's been closed since the incident.", "We've got both kinds of drink."],
    after: { miners: ["On the house! Not you. All right, you.", "First time I've seen them sober AND happy."], company: ["They ordered water. They CHEERED for the water.", "I miss the shouting."], both: ["Half of them want to thank you. The other half have rocks.", "Good for business, being angry."] },
    emotes: { nod: "Mm.", dance: "No dancing. There was an incident.", mock: "Heard worse from the soup.", threaten: "Settle up or settle down." },
  },
  nessa: {
    name: "Nessa Till", job: "Company Store", voice: 235,
    barks: ["Everything's on sale! It has to be. It's a shop.", "Prices went up while you read this.", "We accept credits, wages and regret."],
    after: { miners: ["Under new ownership! It's still me.", "They made me put the REAL price on things."], company: ["They keep buying smiles. We're out of smiles.", "Best quarter ever. I feel ill."], both: ["Selling a lot of rocks lately.", "Both sides buy banners. I love a stalemate."] },
    emotes: { nod: "You look like someone with money.", dance: "Buy something or dance outside.", mock: "That's free. Everything else isn't.", threaten: "Threats are ten percent extra." },
  },
  tilly: {
    name: "Tilly", job: "Miner, on strike", voice: 260,
    barks: ["My sign had a pun on it. The rain got it.", "I've got three jobs. All of them this one.", "Dot says I'm a natural at standing still."],
    after: { miners: ["I slept! In a BED!", "You're the parcel one! Sign my helmet?"], company: HAPPY, both: ["So whose side ARE you on?", "I bet on you. I'd like that back."] },
    emotes: { nod: "Hiya!", dance: "Oh, we're doing this? We're doing this!", mock: "Ooh, do the one with the arms again.", threaten: "Eep." },
  },
  marl: {
    name: "Old Marl", job: "Miner, technically retired", voice: 130,
    barks: ["Retired nine years ago. They keep losing the form.", "I remember when this hole was a hill.", "In my day we were exploited PROPERLY."],
    after: { miners: ["Got my pension. It's a spoon. But it's MY spoon.", "Never thought I'd see it. Can't see much, mind."], company: HAPPY, both: ["Seen worse. Seen it Tuesday.", "Typical courier. Leaves it with a neighbor."] },
    emotes: { nod: "Eh? Yes. Same to you.", dance: "That hip won't last.", mock: "I had a face like that. Sold it.", threaten: "Go on, then. I could use the lie-down." },
  },
  bo: {
    name: "Bo", job: "Miner, guards the big sign", voice: 95,
    barks: ["Sign's heavy.", "Dot says stand here. So.", "I like rocks. It's the hours."],
    after: { miners: ["Put the sign down.", "Going to see the sea. Dot drew me one."], company: HAPPY, both: ["Still got the sign.", "Dot says I'm not to talk to you."] },
    emotes: { nod: "Hey.", dance: "Nice.", mock: "Is that me? That's good.", threaten: "No, thank you." },
  },
  nan: NAN,
  ...CASINO_PEOPLE,
  ...OFFICE_PEOPLE,
  ...PAINT_PEOPLE,
};
/** On Overtime, once the happiness has been switched off. */
const FREED: Partial<Record<PersonId, string[]>> = {
  dot: ["My cheeks hurt. I'm not talking to you. My cheeks HURT.", "I've got my list of demands back. It's longer."],
  tilly: ["I couldn't stop dancing. I don't even LIKE dancing.", "I was happy for weeks. I hated it."],
  marl: ["Best weeks of my life. Never do that again.", "I smiled at a shovel. Forty years, and I smiled at a shovel."],
  bo: ["Dot says you fixed it. Dot says you broke it, too.", "I'm a normal amount of happy now. It's better."],
  pip: ["They all looked at me at once. I've handed in my tie.", "I said sorry to everybody. It took a day. I did it alphabetically."],
  doc: ["Complaints! Lovely, moaning complaints! I'm BACK.", "I've prescribed frowning. Twice a day."],
  gus: ["They asked for a drink. An actual drink. I cried in the brown.", "Shouting's back. Nice."],
  nessa: ["They want their money back for the smiles. I've given it. ME.", "Sold nine axes this morning. I'd go round the back, love."],
};
for (const [who, lines] of Object.entries(FREED)) PEOPLE[who as PersonId].after.freed = lines;

/** Lines of the parcel itself. It wakes up when the yard is clear. */
export const PARCEL_NAME = "The parcel";
/** Voices without a body. */
export const VOICES: Record<string, { name: string; pitch: number }> = { parcel: { name: PARCEL_NAME, pitch: 480 }, company: { name: COMPANY_NAME, pitch: 88 }, house: { name: HOUSE_NAME, pitch: 72 }, you: { name: "You", pitch: 150 }, customs: { name: "Customs", pitch: 620 }, box: { name: "The box", pitch: 60 } };

// ── Conversations ────────────────────────────────────────────────────────────

/** Things a conversation can set in motion. */
export type StoryEvent = "metPip" | "metDot" | "choseCompany" | "choseMiners" | "choseBoth" | "wrappedUp"
  | "gotMail" | "metVesper" | "metLou" | "choseOpen" | "chosePartner" | "choseSwindle" | "houseDone" | "barShift" | "delivered" | "kept" | "seized" | `own ${ShopId}` | `join ${CrewId}` | LoveEvent | "polish" | "moustache" | HomeEvent | "sky fight" | "sky pay" | "gotReview" | "metWren" | "metBarnaby" | "heardCompany" | "reviewDone" | `verdict ${Verdict}` | PaintEvent;

export interface Choice {
  text: string;
  to: string | null;
  if?: (s: StoryState) => boolean;
  deed?: DeedId;
  event?: StoryEvent;
  buy?: ItemId;
  /** A present for someone. */
  gift?: GiftId;
  /** Shown at the end of the answer. */
  note?: (s: StoryState) => string;
  /** What kind of choice this is, for the little label. */
  tone?: "good" | "evil" | "funny";
}

export interface Line {
  who: PersonId | "parcel" | "house" | "company" | "customs" | "box" | "you";
  text: string;
  to?: string | null;
  choices?: Choice[];
  deed?: DeedId;
  event?: StoryEvent;
  /** Shown next to the name. */
  note?: (s: StoryState) => string;
}

export type ItemId = "hardHat" | "moustache" | "warranty" | "lunch" | "shades" | "tuxedo" | "topHat" | "monocle" | "goldSuit" | "dogBow" | "soupGun";
export interface Item {
  name: string;
  price: number;
  thanks: string;
  /** Something to wear: where it goes. One thing per place. */
  slot?: "head" | "eyes" | "face" | "body" | "dog";
  /** Who sells it. */
  shop: "nessa" | "odette";
  /** Not to wear, but to shoot with. */
  gun?: GunId;
}
export const ITEMS: Record<ItemId, Item> = {
  hardHat: { name: "Hard Hat (protects your image)", price: 30, shop: "nessa", slot: "head", thanks: "Suits you! Everything suits you. No refunds." },
  moustache: { name: "Premium Moustache", price: 60, shop: "nessa", slot: "face", thanks: "Dashing. Nobody will know it's you. Nobody knew before." },
  shades: { name: "Executive Shades", price: 45, shop: "nessa", slot: "eyes", thanks: "Now nobody can tell whether you're listening. Management wears two pairs." },
  tuxedo: { name: "Tuxedo, barely haunted", price: 220, shop: "nessa", slot: "body", thanks: "Previous owner left it at the altar. And the altar, and the planet." },
  warranty: { name: "Extended Warranty (+25 health)", price: 150, shop: "nessa", thanks: "You're now covered against most of the things that'll happen to you." },
  lunch: { name: "Motivational Lunch (+15 health)", price: 80, shop: "nessa", thanks: "Don't ask what's motivating it." },
  soupGun: { name: "Soup of the Day (blaster, hot)", price: 400, shop: "nessa", gun: "soupOfTheDay", thanks: "Point it away from your face. It bites back. The soup, I mean." },
  topHat: { name: "Top Hat (adds status)", price: 90, shop: "odette", slot: "head", thanks: "Taller already! Mind the chandeliers. They're on a tab." },
  monocle: { name: "Monocle (for half the problem)", price: 70, shop: "odette", slot: "eyes", thanks: "Now you can look at people the way we look at people." },
  goldSuit: { name: "Golden Suit, cooled by regret", price: 320, shop: "odette", slot: "body", thanks: "It's real gold paint! Don't sweat. Don't bend. Don't check the label." },
  dogBow: { name: "Bow Tie for the dog", price: 40, shop: "odette", slot: "dog", thanks: "Oh, he'll be the best-dressed animal in the queue. There are nine." },
};
/** What the wardrobe can hold. */
export const WEARABLE = (Object.keys(ITEMS) as ItemId[]).filter((id) => ITEMS[id].slot);
/** This much opinion of you earns a discount. */
export const FRIEND_PRICE = { opinion: 3, factor: 0.8 };

const buy = (id: ItemId): Choice => ({ text: ITEMS[id].name, to: `bought ${id}`, buy: id, if: (s) => !s.items.has(id) });

export const LINES: Record<string, Line> = {
  ...CASINO_LINES,
  ...CREW_LINES,
  ...POT_LINES,
  ...WORK_LINES,
  ...LOVE_LINES,
  ...FAME_LINES,
  ...FLIGHT_LINES,
  ...OFFICE_LINES,
  ...PAINT_LINES,
  ...HOME_LINES,
  ...Object.fromEntries(Object.entries(NAN_AFTER).map(([v, text]): [string, Line] => [`nan home ${v}`, { who: "nan", text, choices: CREW_LINES["nan hello"].choices }])),
  "dot after freed": { who: "dot", text: "I remember all of it. I remember HUGGING PIP. You put that box here, and then you went all the way up there and turned it off. I've got two lists about you now, courier.", to: null },
  "pip after freed": { who: "pip", text: "It stopped. Just like that. Dot looked at me, and I ran, and she caught me, and she gave me a shovel. I'm a miner now. I'm quite bad at it.", to: null },
  "odette hello": { ...CASINO_LINES["odette hello"], choices: [
    { text: "Something to wear.", to: "odette wear", if: (s) => WEARABLE.some((id) => ITEMS[id].shop === "odette" && !s.items.has(id)) },
    presentChoice("odette"),
    ...shopChoices("gifts"),
    { text: "Just looking.", to: "odette bye" },
  ] },
  "odette wear": { who: "odette", text: "Everything a winner wears! And everything a loser wears. It's the same rack.", choices: [buy("topHat"), buy("monocle"), buy("goldSuit"), buy("dogBow"), { text: "On second thought, no.", to: "odette bye" }] },
  // ── Pip: the parcel's owner, more or less ──
  "pip hello": { who: "pip", text: "Welcome to Overtime, a Consolidated Everything community! Is that our parcel? Is it... still humming? Good. That's good. Probably.", choices: [
    { text: "One parcel. Sign here.", to: "pip sign" },
    { text: "What's in it?", to: "pip what" },
    { text: "Why is everyone just standing around?", to: "pip strike" },
  ] },
  "pip what": { who: "pip", text: "It's a morale solution. I'm not allowed to say more, and I'm not allowed to say that I'm not allowed.", to: "pip strike" },
  "pip sign": { who: "pip", text: "Ah. I can't sign. Only the Regional Manager signs, and he's at the far end of the loading yard, and the yard is... having a day.", to: "pip strike" },
  "pip strike": { who: "pip", text: "There's a small misunderstanding with the miners. They've stopped mining. So the security robots stopped seeing badges, and now they hit everyone equally. It's very fair.", choices: [
    { text: "Sounds like the miners' fault.", to: "pip agree", deed: "politeToPip", tone: "evil" },
    { text: "Sounds like YOUR fault.", to: "pip hurt", deed: "rudeToPip", tone: "good" },
    { text: "Do I get paid more for this?", to: "pip money", tone: "funny" },
  ] },
  "pip agree": { who: "pip", text: "THANK you. I'd put you forward for a commendation, if we hadn't automated gratitude.", to: "pip task" },
  "pip hurt": { who: "pip", text: "I have a feelings budget, and you've just spent it.", to: "pip task" },
  "pip money": { who: "pip", text: "You get paid the SAME amount, with a greater sense of achievement.", to: "pip task" },
  "pip task": { who: "pip", text: "Hold on to the parcel for now. If you want the yard open, talk to Dot Grimshaw in the square. She has the gate code. She also has opinions.", to: null, event: "metPip" },
  "pip wait": { who: "pip", text: "Dot. Square. Gate code. Off you pop.", to: null },
  "pip yard": { who: "pip", text: "The yard's through the gate, north end of the street. If a robot asks for your badge, run at it.", to: null },

  // ── Dot ──
  "dot early": { who: "dot", text: "You're the courier. See Pip first, love, he frets. Office with the big sign, the one that's lying.", to: null },
  "dot hello": { who: "dot", text: "Dot Grimshaw, Amalgamated Diggers, Local 404. You've met the boy from the office. Let me guess: 'a small misunderstanding'.", choices: [
    { text: "What's your side of it?", to: "dot side", deed: "heardDot", tone: "good" },
    { text: "He says you're lazy.", to: "dot lazy", deed: "mockedStrike", tone: "evil" },
    { text: "He says you have opinions.", to: "dot opinions", tone: "funny" },
  ] },
  "dot side": { who: "dot", text: "A day here lasts 25 hours. Our shift is 26. We asked for the difference back and they sent a poster of a kitten.", to: "dot parcel" },
  "dot lazy": { who: "dot", text: "Lazy! I dug the hole this town is IN. Mind your mouth, or I'll file you under gravel.", to: "dot parcel" },
  "dot opinions": { who: "dot", text: "I've three. Weekends are good, bosses are bad, and soup should be hot. I've been called a radical.", to: "dot parcel" },
  "dot parcel": { who: "dot", text: "Now, that box. It hums the company jingle, and my lads who stand near it start SMILING. I don't like it. Clear the robots out of the yard so we can get to the workshop and take a proper look.", choices: [
    { text: "I'll do it.", to: "dot code" },
    { text: "What do I get?", to: "dot pay", tone: "funny" },
  ] },
  "dot pay": { who: "dot", text: "Forty credits, my respect, and first go at the soup. Two of those are worth something.", to: "dot code" },
  "dot code": { who: "dot", text: "The gate code's 1-2-3-4. Management picked it. Go on, I've opened it for you.", to: null, event: "metDot" },
  "dot yard": { who: "dot", text: "The yard's straight north. Red eyes: knock the blow aside. Purple eyes: get out of the way. Same as a night at Gus's.", to: null },

  // ── The parcel wakes up ──
  "parcel hello": { who: "parcel", text: "BING-BONG! Hello! I am the Morale Adjuster 3000! My box got a tiny bit punched. Is there a crowd nearby? I would love a crowd.", choices: [
    { text: "What do you do to a crowd?", to: "parcel what" },
    { text: "Why are you talking?", to: "parcel why", tone: "funny" },
  ] },
  "parcel why": { who: "parcel", text: "Focus groups said silent boxes feel sinister! Now, about that crowd.", to: "parcel what" },
  "parcel what": { who: "parcel", text: "I make everyone HAPPY! Permanently! One pulse, and nobody on this planet will ever want anything again. No weekends, no soup, no names! Side effects include everything.", to: "parcel choice" },
  "parcel choice": { who: "parcel", text: "Pip can switch me on. Dot can take me apart, which I'm told is also a journey. Who's it going to be, courier? No pressure! I'll be happy either way. I don't have a choice!", to: null },

  // ── The choice ──
  "pip choice": { who: "pip", text: "You have it! And it's talking! Hand it over and the strike is finished by teatime. Five hundred credits, as agreed. They'll be so HAPPY. Legally, that's all that matters.", choices: [
    { text: "Hand over the parcel. A job's a job.", to: "pip gets it", deed: "gaveToCompany", event: "choseCompany", tone: "evil" },
    { text: "Sell him the box. Keep the battery to sell to Dot.", to: "pip conned", deed: "soldTwice", event: "choseBoth", tone: "funny" },
    { text: "Let me think about it.", to: null },
  ] },
  "pip gets it": { who: "pip", text: "Splendid. Five hundred credits, and a mug. One snag: the miners have taught the loading robots about solidarity, and they're blocking the transmitter in the yard. Be a dear?", to: null },
  "pip conned": { who: "pip", text: "Lighter than I expected! Efficient. Here's your money. Why has it stopped humming? Never mind. Oh, the Regional Manager's on the line. He sounds... he's asking for the serial number. He's coming to the yard. In PERSON.", to: null },
  "dot choice": { who: "dot", text: "So that's it. A box that makes you grateful. Give it here and I'll have it in pieces before it finishes the jingle. I can't pay you. I can only tell you you'd be on the right side, which I know doesn't cover fuel.", choices: [
    { text: "Take it. Nobody should be THAT happy.", to: "dot gets it", deed: "gaveToMiners", event: "choseMiners", tone: "good" },
    { text: "Sell her the battery. Keep the box to sell to Pip.", to: "dot conned", deed: "soldTwice", event: "choseBoth", tone: "funny" },
    { text: "Let me think about it.", to: null },
  ] },
  "dot gets it": { who: "dot", text: "Good on you. Bo, the big hammer! ...There. It said 'thank you for your feedback'. Now the alarm's gone off, and the Regional Manager is stomping about in the yard. He's three meters of tie. Will you see him off?", to: null },
  "dot conned": { who: "dot", text: "This is a battery. Is this the whole thing? You've an honest face. Well, you've a face. Here, it's what was in the strike fund. Hang on, what's that noise from the yard? That's the Regional Manager. He looks like he's counting something.", to: null },
  "finale nudge": { who: "dot", text: "The yard, courier! He's not going to defeat himself. We checked.", to: null },
  "finale nudge pip": { who: "pip", text: "The yard, please. I'd come along, but I've a thing. It's fear.", to: null },

  // ── Afterwards ──
  "wrap miners": { who: "dot", text: "I saw it from the fence. You hit him so hard his TITLE fell off. Head office called: eight-hour shifts, starting now. They want to know who you are.", choices: [
    { text: "Just the delivery service.", to: "wrap miners end", tone: "good" },
    { text: "Tell them I also do birthdays.", to: "wrap miners end", tone: "funny" },
  ] },
  "wrap miners end": { who: "dot", text: "Ha! Well, courier, the soup's yours for life. We'd have put up a statue, but the rock wants paying now too.", to: null, event: "wrappedUp" },
  "wrap company": { who: "pip", text: "The transmitter's live! Look at them! LOOK at them. Nobody's asked for anything in ten minutes. Dot hugged me. It was like being hugged by a cupboard.", choices: [
    { text: "Is this... all right?", to: "wrap company doubt", tone: "good" },
    { text: "Pleasure doing business.", to: "wrap company end", tone: "evil" },
  ] },
  "wrap company doubt": { who: "pip", text: "All right? It's better than all right, it's COMPLIANT. Try not to look at their eyes. I find that helps.", to: "wrap company end" },
  "wrap company end": { who: "pip", text: "You're our Employee of the Month! It comes with a hundred credits, and we'd love it if you never told anyone what you saw.", to: null, event: "wrappedUp" },
  "wrap both dot": { who: "dot", text: "So. I've a battery with no box, he's a box with no battery, and you've my strike fund. I've dug up cleaner things than you, courier.", choices: [
    { text: "Technically, nobody got hurt.", to: "wrap both end", tone: "funny" },
    { text: "Business is business.", to: "wrap both end", tone: "evil" },
  ] },
  "wrap both pip": { who: "pip", text: "It doesn't work! It just tells JOKES! It's got out onto the roof and it's doing twenty minutes about my mother!", choices: [
    { text: "Is she in the audience?", to: "wrap both end", tone: "funny" },
    { text: "All sales are final.", to: "wrap both end", tone: "evil" },
  ] },
  "wrap both end": { who: "parcel", text: "And what's the deal with OVERTIME? You're already IN it! Thank you, I'm here forever. Try the soup!", to: null, event: "wrappedUp" },
  "dot after miners": { who: "dot", text: "Weekend's starting. I've never had one. Do you hold it, or wear it?", to: null },
  "dot after company": { who: "dot", text: "Hello, friend! I used to have a list of demands. Now I have a list of FAVORITE ROCKS. It's all of them!", to: null },
  "dot after both": { who: "dot", text: "Still here? Mind the step on your way out. It's the one I'm about to dig.", to: null },
  "pip after miners": { who: "pip", text: "The union made me take lunch. It has TASTE. Did you know lunch has taste?", to: null },
  "pip after company": { who: "pip", text: "Head office is thrilled. They'd like to do this to every planet. Ha ha! Ha. They mean it.", to: null },
  "pip after both": { who: "pip", text: "It's on to impressions now. It does me. It's very good.", to: null },

  // ── Dr. Maybe ──
  "doc hello": { who: "doc", text: "Welcome to the Walk-It-Off Clinic. If you fall over out there, you'll wake up in here, slightly improved.", choices: [
    { text: "Improved how?", to: "doc how" },
    { text: "Are you a real doctor?", to: "doc real", tone: "funny" },
    heartChoice("doc"),
    ...shopChoices("clinic"),
    { text: "Just browsing.", to: null },
  ] },
  "doc how": { who: "doc", text: "Oh, I replace whatever came loose with whatever's in the drawer. You keep the scar and I keep the leftovers. There's a bill. There's always a bill.", to: null },
  "doc real": { who: "doc", text: "Who's to say? A judge, twice. But who else?", to: null },
  "doc scarred": { who: "doc", text: "There's my best customer! How's the new part? If it hums, that's normal. If it stops humming, come back quickly.", choices: [heartChoice("doc"), ...shopChoices("clinic"), { text: "It hums a bit.", to: null }] },

  // ── Gus ──
  "gus hello": { who: "gus", text: "What'll it be? We've got brown, and we've got clear.", choices: [
    { text: "Brown. (10 credits)", to: "gus brown", deed: "tippedGus", if: (s) => s.credits >= 10 },
    { text: "Got a minute to talk?", to: "gus chat" },
    { text: "Need a hand behind the bar?", to: "gus shift" },
    ...shopChoices("bar"),
    { text: "Nothing, thanks.", to: null },
  ] },
  "gus brown": { who: "gus", text: "Good choice. The clear one's for engines.", to: null },
  "gus strike": { who: "gus", text: "I sell drinks to people with nothing to do and no money. It's a philosophical time.", to: null },
  "gus boss": { who: "gus", text: "Big fella. When he raises both arms, jump, or be somewhere else. When he lowers his head and charges, put a wall behind you, and then don't be there.", to: null },

  // ── The shop ──
  "nessa hello": { who: "nessa", text: "Company Store! Everything you need, at prices you'll remember. What can I sell you?", choices: [
    { text: "Something to wear.", to: "nessa wear", if: (s) => WEARABLE.some((id) => ITEMS[id].shop === "nessa" && !s.items.has(id)) },
    { text: "Something that isn't clothes.", to: "nessa health", if: (s) => !s.items.has("lunch") || !s.items.has("warranty") || !s.items.has("soupGun") || s.work.isOpen("overtime") },
    heartChoice("nessa"),
    ...shopChoices("store"),
    { text: "Just looking.", to: "nessa bye" },
  ] },
  "nessa wear": { who: "nessa", text: "Fashion! One size fits most, and most fits badly. You can change in the mirror whenever you like.", choices: [
    buy("hardHat"), buy("shades"), buy("moustache"), buy("tuxedo"),
    { text: "On second thought, no.", to: "nessa bye" },
  ] },
  "nessa health": { who: "nessa", text: "Smart. Your health is our most popular product. We're always running low.", choices: [
    buy("lunch"), buy("warranty"), buy("soupGun"), presentChoice("nessa"),
    { text: "On second thought, no.", to: "nessa bye" },
  ] },
  "nessa bye": { who: "nessa", text: "Looking's two credits. I'm joking! It's three.", to: null },
  "nessa poor": { who: "nessa", text: "You're a bit short, love. Have you tried having more money?", to: null },
  ...Object.fromEntries((Object.keys(ITEMS) as ItemId[]).map((id) => [`bought ${id}`, { who: ITEMS[id].shop, text: ITEMS[id].thanks, to: null } as Line])),

  // ── Miners ──
  "tilly hello": { who: "tilly", text: "You're from OFF-PLANET? What's it like? Is it true that some places have a second kind of vegetable?", choices: [
    { text: "Dozens of them.", to: "tilly wow", tone: "good" },
    { text: "No. Go back to work.", to: "tilly sad", tone: "evil" },
  ] },
  "tilly wow": { who: "tilly", text: "DOZENS! Wait till I tell Marl. He'll say it was better with one.", to: null },
  "tilly sad": { who: "tilly", text: "Oh. Well, we're not working at the moment. It's sort of the whole thing.", to: null },
  "marl hello": { who: "marl", text: "Been a hero myself, once. Tuesday, it was. Got a scar, a song and a bill. The song had two verses. The bill had nine.", to: null },
  "bo hello": { who: "bo", text: "It says 'FAIR PAY NOW'. It used to say 'FAIR PAY WHENEVER'. Dot fixed it.", to: null },
};

/** Lines that depend on you. Everything else in LINES is what it is. */
export const VARIANTS: Record<string, (s: StoryState) => string> = {
  ...LOVE_VARIANTS,
  "ida next": (s) => paintLine("ida", s) as string,
  "nan looks": (s) => (s.good <= -30 ? "nan looks evil" : s.years >= 50 ? "nan looks old" : s.good >= 30 ? "nan looks good" : "nan looks plain"),
  "customs lie": (s) => (s.work.job?.kind === "cargo" && s.work.job.smooth ? "customs fooled" : "customs caught"),
  ...Object.fromEntries((["bar", "clinic", "store", "gifts"] as const).map((id) => [`${id} business`, (s: StoryState) => `${id} business ${s.work.shops[id] ?? 1}`])),
};

/** Who asks to move in, and with which words. Null: nobody, or they already did. */
export function joinLine(who: PersonId, s: StoryState): string | null {
  if (!isCrewId(who) || s.crew.has(who) || who === s.love.spouse) return null;
  if (who === "tilly") return s.stage === "done" && (s.ending !== "company" || s.isFreed) ? "tilly join" : null;
  if (who === "pip") return s.stage !== "done" || s.ending === "miners" ? null : s.ending === "both" ? "pip join both" : "pip join";
  if (s.trip !== "done") return null;
  if (who === "lou") return s.house === "partner" ? null : "lou join";
  return s.house === "open" ? null : s.house === "partner" ? "vesper join partner" : "vesper join";
}

/** Which line a conversation opens with. Null: they have nothing to say, only a bark. */
export function openingLine(who: PersonId, s: StoryState): string | null {
  if (who === "nan") {
    if (s.trip === "mail") return "nan mail";
    if (s.trip === "done" && s.final === "mail") return "nan review";
    if (s.trip === "done" && s.final !== "done" && s.final !== "none") return s.planet === "office" ? "nan review there" : "nan review go";
    if (s.final === "done" && s.verdict && !(s.house === "open" && !s.crew.has("lou"))) return `nan home ${s.verdict}`;
    if (s.trip === "none") return "nan hello";
    if (s.trip !== "done") return s.house !== null ? "nan hello" : s.planet === "casino" ? "nan there" : "nan go";
    return s.house === "open" && !s.crew.has("lou") ? "nan after open waiting" : `nan after ${s.house}`;
  }
  if (s.aboard) return isSuitor(who) && !(who === "vesper" && s.love.mood(who) === 0) ? `${who} heart` : s.final === "done" && s.verdict && isCrewId(who) ? `${who} home ${s.verdict}` : `${who} ship`;
  const { job } = s.work;
  if (job?.kind === "cargo" && CARGO[job.id].to === who) return `cargo ${job.id}${s.ending === "company" && !s.isFreed && ["marl", "bo"].includes(who) ? " happy" : ""}`;
  if (isCrewId(who) && s.crew.has(who)) return `${who} joins`; // not on board yet
  const asks = joinLine(who, s);
  if (asks) return asks;
  if (who === "vesper" && s.love.isMarried(who)) return "vesper heart";
  if (who in PAINT_PEOPLE) return paintLine(who as PaintPersonId, s);
  if (who in OFFICE_PEOPLE) return officeLine(who as OfficePersonId, s);
  if (who in CASINO_PEOPLE) return casinoLine(who as CasinoPersonId, s);
  return townLine(who, s);
}

/** What the House says when you step up to it. */
export function houseLine(s: StoryState): string | null {
  if (s.trip === "choose") return "house play";
  if (s.trip === "finale") return s.house === "swindle" ? "house nudge" : null;
  if (s.trip === "wrapup") return s.house === "swindle" ? "wrap swindle" : `house after ${s.house}`;
  return s.trip === "done" ? `house after ${s.house}` : null;
}

/** What the desk in the top office says. */
export function deskLine(s: StoryState): string | null {
  if (s.final === "desk") return "company hello";
  if (s.final === "choose") return "company choice";
  if (s.final === "finale") return "company nudge";
  return s.verdict && ["wrapup", "done"].includes(s.final) ? `company after ${s.verdict}` : null;
}

function officeLine(who: OfficePersonId, s: StoryState): string | null {
  const at = s.final;
  const isOver = s.verdict !== null && (at === "wrapup" || at === "done");
  if (who === "wren") return at === "lobby" ? "wren hello" : at === "memos" ? "wren wait" : isOver || at === "finale" ? null : "wren back";
  if (who === "barnaby") return at === "lobby" ? "barnaby early" : at === "memos" ? "barnaby hello" : at === "review" || at === "desk" ? "barnaby wait" : at === "choose" || at === "wrapup" ? "barnaby told" : null;
  if (who === "hollis") return at === "wrapup" ? `wrap ${s.verdict}` : isOver ? null : "hollis hello";
  return isOver ? null : "ottoline hello";
}

function casinoLine(who: CasinoPersonId, s: StoryState): string | null {
  const { trip, house } = s;
  const before = ["none", "mail", "fly"].includes(trip);
  if (who === "vesper") {
    if (before) return "vesper early";
    if (trip === "host") return "vesper hello";
    if (trip === "guest") return "vesper wait";
    if (trip === "pit") return "vesper pit";
    if (trip === "choose") return "vesper choice";
    if (trip === "finale") return house === "partner" ? "vesper nudge" : null;
    if (trip === "wrapup" && house === "partner") return "wrap partner";
    return house === "open" ? "vesper after open" : "vesper after";
  }
  if (who === "lou") {
    if (before || trip === "host") return "lou early";
    if (trip === "guest") return "lou hello";
    if (trip === "pit") return "lou pit";
    if (trip === "choose") return "lou choice";
    if (trip === "finale") return house === "open" ? "lou nudge" : `lou nudge ${house}`;
    if (trip === "wrapup" && house === "open") return "wrap open";
    return house === "partner" ? "lou after partner" : null;
  }
  if (who === "odette") return "odette hello";
  if (who === "ferris" && s.love.isOpen(who)) return "ferris heart";
  return house !== null ? null : `${who} hello`;
}

function townLine(who: PersonId, s: StoryState): string | null {
  const { stage, ending } = s;
  const over = stage === "done" && ending !== null;
  const decided = ending !== null && (stage === "wrapup" || over);
  const smiling = ending === "company" && decided && !s.isFreed;
  if (smiling && ["tilly", "marl", "bo"].includes(who)) return null;
  switch (who) {
    case "pip":
      if (stage === "deliver") return "pip hello";
      if (stage === "listen") return "pip wait";
      if (stage === "yard") return "pip yard";
      if (stage === "choose") return "pip choice";
      if (stage === "finale") return "finale nudge pip";
      if (stage === "wrapup") return ending === "company" ? "wrap company" : ending === "both" ? "wrap both pip" : "pip after miners";
      return `pip after ${s.isFreed ? "freed" : ending}`;
    case "dot":
      if (stage === "deliver") return "dot early";
      if (stage === "listen") return "dot hello";
      if (stage === "yard") return "dot yard";
      if (stage === "choose") return "dot choice";
      if (stage === "finale") return ending === "company" ? null : "finale nudge";
      if (stage === "wrapup") return ending === "miners" ? "wrap miners" : ending === "both" ? "wrap both dot" : "dot after company";
      return `dot after ${s.isFreed ? "freed" : ending}`;
    case "doc": return s.scars > 0 ? "doc scarred" : "doc hello";
    case "gus": return "gus hello";
    case "nessa": return "nessa hello";
    default: return decided ? null : `${who} hello`; // old small talk is about the strike
  }
}
