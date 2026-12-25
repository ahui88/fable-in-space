// ─────────────────────────────────────────────────────────────────────────────
// CREW DATA — life on the Second Notice: Nan, the dog, and whoever you bring home.
//
// Everyone who moves in does something useful. The rules for that are in story.ts,
// the words are here.
// ─────────────────────────────────────────────────────────────────────────────

import { heartChoice, SUITORS } from "./loveData";
import type { Choice, Line, PersonId, PersonInfo } from "./storyData";

/** People who can move in, and what it does for you. */
export const CREW = {
  tilly: { job: "Vegetable enthusiast", joins: "Tilly has moved in", perk: "She finds 25 credits in the cargo bay when you fly on." },
  pip: { job: "Assistant to nobody, finally", joins: "Pip has moved in", perk: "He disputes your clinic bills. All of them." },
  lou: { job: "Your aunt, staying the weekend", joins: "Aunt Lou has moved in", perk: "She knows how slot machines think. Better odds for you." },
  vesper: { job: "Director of Your Hospitality", joins: "Vesper has moved in", perk: "Shops now give you ten percent off. Don't ask why." },
} as const;
export type CrewId = keyof typeof CREW;
export const isCrewId = (id: unknown): id is CrewId => typeof id === "string" && id in CREW;

export const DOG_NAME = "Receipt";
/** What he brings up when he digs. */
export const DIGS = [
  { credits: 30, text: "A wallet! Empty. And next to it, everything that was in it." },
  { credits: 15, text: "A jar of coins labeled DO NOT DIG UP." },
  { credits: 40, text: "Somebody's retirement plan. It was a good plan." },
  { credits: 20, text: "A treasure map to this exact hole. And some change." },
  { credits: 35, text: "A lost parcel with your name on the 'delivered by' line." },
  { credits: 25, text: "A smaller hole. With money in it." },
];
export const PETS = ["Good boy.", "Who's a proof of purchase? You are.", "His tail knocks something over.", "He leans on you with his whole weight.", "He'd die for you. He'd also die for a sandwich.", "Fur, everywhere. It's yours now."];
export const PETS_EVIL = ["He growls, then remembers you have hands that scratch.", "His eyes glow a little. So do yours. It's nice, in a way.", "Good boy. Bad everything else."];

export const NAN: PersonInfo = {
  name: "Nan", job: "Your grandmother. Runs the galley, and you", voice: 205,
  barks: ["I moved in for a week. That was six years ago.", "Wipe your feet. It's space, it gets everywhere.", "There's stew. There's always stew.", "That dog's had two dinners. He says one."],
  after: {},
  emotes: { nod: "Yes, dear.", dance: "Your grandfather danced like that. We had it looked at.", mock: "If the wind changes, you'll stay like that. We're in space, but still.", threaten: "I'll threaten YOU, with a ladle." },
};

/** Said in passing, on board. */
export const SHIP_BARKS: Partial<Record<PersonId, string[]>> = {
  tilly: ["There's a THIRD vegetable. It's purple!", "I've never been up before. Only down.", "Nan let me stir!"],
  pip: ["I've alphabetized the airlock.", "Is there a dress code? I've brought one.", "The dog ate a form. He handled it better than most."],
  lou: ["A window that opens! Oh. No. It doesn't. Good.", "Nobody's offered me a free breakfast all day. Heaven.", "I'll be out of your hair by the weekend, pet."],
  nessa: SUITORS.nessa.barks,
  doc: SUITORS.doc.barks,
  ferris: SUITORS.ferris.barks,
  vesper: ["Charming little place. Have you considered a cover charge?", "I've put a mint on your pillow. That's two credits.", "Your grandmother frightens me. I mean that as a compliment."],
};

const nanTalk: Choice[] = [
  { text: "What's cooking?", to: "nan food", if: (s) => !s.fed },
  { text: "How do I look, Nan?", to: "nan looks" },
  { text: "Where did we get the dog?", to: "nan dog" },
  { text: "Just passing through.", to: null },
];
const join = (who: CrewId, yes: string, no: string): Choice[] => [
  { text: yes, to: `${who} joins`, event: `join ${who}`, tone: "good" },
  { text: no, to: null },
];

export const CREW_LINES: Record<string, Line> = {
  // ── Nan ──
  "nan hello": { who: "nan", text: "There you are. I take us up to orbit whenever you come in. They charge for parking down there by the minute. Have you eaten?", choices: nanTalk },
  "nan food": { who: "nan", text: "Stew. Don't ask what kind, it's the kind there is. Eat up, you look like a coat hanger.", to: null, event: "ate" },
  "nan looks plain": { who: "nan", text: "Like your grandfather, before the accounting incident. Stand up straight.", to: null },
  "nan looks old": { who: "nan", text: "You look older than ME. What do they put in those upgrades? In my day we got strong by carrying things, and we only aged on weekends.", to: null },
  "nan looks good": { who: "nan", text: "There's a ring floating over your head. It's crooked. Come here, I'll just... no, it won't straighten. It suits you, love.", to: null },
  "nan looks evil": { who: "nan", text: "Are your eyes RED? I'm not angry. I'm just laying an extra place at the table, for whatever's got into you.", to: null },
  "nan dog": { who: "nan", text: "Receipt? He came with a delivery and nobody signed for him. So he's ours. He's got a nose for buried things. If he sits down and barks at the ground, dig there.", to: null },
  "nan mail": { who: "nan", text: "Post's come. Red envelope, gold edges, smells of carpet. It's about your debt, love. The nine thousand. They've sold it. To a casino.", to: "nan mail lou" },
  "nan mail lou": { who: "nan", text: "The Golden Exit. 'Settle in person and enjoy a complimentary shrimp.' I know that place. Your aunt Lou went there for a weekend. That was eleven years ago.", choices: [
    { text: "Eleven YEARS?", to: "nan mail years", tone: "funny" },
    { text: "I'll bring her home, Nan.", to: "nan mail home", tone: "good" },
    { text: "How complimentary is the shrimp?", to: "nan mail shrimp", tone: "funny" },
  ] },
  "nan mail years": { who: "nan", text: "She writes every month. Always the same: 'Nearly out of here, just one more go.' I've had a hundred and thirty of those.", to: "nan mail go" },
  "nan mail home": { who: "nan", text: "You're a good one, whatever the police say. She'll tell you she's fine. She's got my pride and her father's sense of direction.", to: "nan mail go" },
  "nan mail shrimp": { who: "nan", text: "Nothing's free that comes with a photograph of itself. Mind yourself down there.", to: "nan mail go" },
  "nan mail go": { who: "nan", text: "The map's at the front, by the big window. Pick the place that glitters. And no gambling! You've got my luck, and I've got none.", to: null, event: "gotMail" },
  "nan go": { who: "nan", text: "The map's at the front, by the window. Go and get your aunt.", choices: nanTalk },
  "nan there": { who: "nan", text: "That's it down there, all lit up like a guilty conscience. Go and find your aunt. And don't sign anything.", choices: nanTalk },
  "nan after open waiting": { who: "nan", text: "You opened those doors. I heard the cheering from orbit. Lou's still down there, packing. Go and fetch her, love. She'll say she doesn't need a lift.", choices: nanTalk },
  "nan after open": { who: "nan", text: "Lou's home. Eleven years, and the first thing she did was rearrange my spices. I'm so happy I could throw her out.", choices: nanTalk },
  "nan after partner": { who: "nan", text: "So you own a piece of that place now. And Lou's still in it. I've made stew. I'm not talking to you. I'm only feeding you.", choices: nanTalk },
  "nan after swindle": { who: "nan", text: "You tricked a building into checking itself in. Your grandfather would've been so proud, and then arrested.", choices: nanTalk },

  // ── Moving in ──
  "tilly join": { who: "tilly", text: "It's you! Listen, I've got HOLIDAYS now. I've never had one, I don't know where you plug it in. Could I come and see some vegetables? I can dig. I can also not dig.", choices: join("tilly", "Get your things.", "Not this time.") },
  "tilly joins": { who: "tilly", text: "This IS my things! It's a helmet! See you on the ship!", to: null },
  "tilly ship": { who: "tilly", text: "I found twenty-five credits in the cargo bay! And a shoe! Every time we fly somewhere there's more. Space is FULL of stuff. Have you seen the purple vegetable?", to: null },
  "pip join": { who: "pip", text: "Quick word? The smiling has started to follow me home. I've been offered 'field liaison', which is a job anywhere that isn't here. You're anywhere, aren't you?", choices: join("pip", "Welcome to anywhere.", "I'm full. Sorry.") },
  "pip join both": { who: "pip", text: "It's doing my VOICE now. From the ROOF. It's better at being me than I am. I've put in for a transfer to literally any vehicle. Is yours a vehicle?", choices: join("pip", "On good days. Hop in.", "Not for you.") },
  "pip joins": { who: "pip", text: "Oh, thank you. I've brought my own stapler. You won't regret this. I've drafted a statement in case you do.", to: null },
  "pip ship": { who: "pip", text: "I went through your clinic bills. You've been PAYING them. Nobody pays them. I've filed an objection, and from now on I'll file one every time you fall over.", to: null },
  "lou join": { who: "lou", text: "Still here, pet. Force of habit. I got to the door and queued for it. Any room on that ship of yours?", choices: join("lou", "Come on, Lou. Nan's made stew.", "Let me ask Nan first.") },
  "lou joins": { who: "lou", text: "Lovely. I'm packed. I packed eleven years ago. I'll only stay the weekend.", to: null },
  "lou ship": { who: "lou", text: "I've watched those slot machines for eleven years, pet. Pull the lever like you're not bothered. They can smell hope.", to: null },
  "vesper join": { who: "vesper", text: "My employer has checked itself in and left a one-star review. I find myself between positions. Any openings on that ship? I can fold a napkin into a contract.", choices: [...join("vesper", "You start today.", "I'd count my spoons."), heartChoice("vesper", "Never mind the ship. Got a minute?")] },
  "vesper join partner": { who: "vesper", text: "Partner! Between us, I'd love to get out more. I've never seen outside. We sold the windows. Do you have room for someone with no principles and excellent posture?", choices: [...join("vesper", "You'll fit right in.", "I have enough problems."), heartChoice("vesper", "Never mind the ship. Got a minute?")] },
  "vesper joins": { who: "vesper", text: "Splendid. I shall bring my own chandelier. No? A smaller one, then.", to: null },
  "vesper ship": { who: "vesper", text: "I've had a word with your shopkeepers. They'd like to give you ten percent off, and they'd like me to stop calling them.", choices: [heartChoice("vesper"), { text: "Keep calling them.", to: null }] },
};
