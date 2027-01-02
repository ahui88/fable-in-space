// ─────────────────────────────────────────────────────────────────────────────
// CASINO DATA — the second quest, "The House Always Wins", on the resort the Golden Exit.
//
// Your debt was sold to a casino that nobody can leave. Canon: docs/narrative/story-bible.md.
// ─────────────────────────────────────────────────────────────────────────────

import { heartChoice } from "./loveData";
import type { Fight, Line, PersonInfo } from "./storyData";

export type TripStage = "none" | "mail" | "fly" | "host" | "guest" | "pit" | "choose" | "finale" | "wrapup" | "done";
export type HouseEnding = "open" | "partner" | "swindle";
export const TRIP_STAGES: TripStage[] = ["none", "mail", "fly", "host", "guest", "pit", "choose", "finale", "wrapup", "done"];
export const HOUSE_ENDINGS: HouseEnding[] = ["open", "partner", "swindle"];

export const TRIP_NAME = "The House Always Wins";
export const TRIP_OBJECTIVES: Record<TripStage, string> = {
  none: "",
  mail: "Go back to your ship. Nan says there's mail",
  fly: "Fly to the Golden Exit. The map is at the front of the ship",
  host: "Ask the manager of the Golden Exit about your debt",
  guest: "Find Aunt Lou in the queue at check-out",
  pit: "Fight your way into the High Roller Pit",
  choose: "Decide who gets the master key: Lou, Vesper, or the House",
  finale: "Trouble in the High Roller Pit",
  wrapup: "Tell them how it went",
  done: "Nothing urgent. The job boards have work",
};

export const PIT_FIGHTS: Fight[] = [
  { title: "DRESS CODE", detail: "No capes, no swords, no you.", robots: ["rusher", "rusher", "drone"] },
  { title: "CARD COUNTERS", detail: "They count. Then they hit.", robots: ["drone", "drone", "rusher"] },
  { title: "LAST ORDERS", detail: "The bar is closing. On you.", robots: ["shield", "shield", "drone"] },
];
export const HOUSE_FINALES: Record<HouseEnding, Fight[]> = {
  open: [{ title: "THE PIT BOSS", detail: "He's paid per guest. He's just lost 211.", robots: ["boss"], boss: "The Pit Boss", look: "toad" }],
  swindle: [{ title: "THE PIT BOSS", detail: "The House would like a word. He's the word.", robots: ["boss"], boss: "The Pit Boss", look: "toad" }],
  partner: [
    { title: "CHECK-OUT RUSH", detail: "The guests have armed their luggage.", robots: ["rusher", "rusher", "drone", "drone"], paint: "luggage" },
    { title: "GROUP DISCOUNT", detail: "They've brought the big suitcases.", robots: ["shield", "shield", "rusher", "drone"], paint: "luggage" },
  ],
};

export const HOUSE_CARDS: Record<HouseEnding, { title: string; text: string }> = {
  open: { title: "Opener of Doors", text: "211 guests went home. The accounts fell into a fountain, and your debt with them. You came for a bill and left with an aunt." },
  partner: { title: "Valued Partner", text: "Your debt is gone. You own ten percent of a place nobody can leave. The other ninety percent would like you to visit." },
  swindle: { title: "Winner, Technically", text: "The House always wins, so it won the right to queue. The guests walked out while it was filling in the form. Nobody is sure who owns the casino now. It might be you." },
};

/** A rule for one fight, picked by the wheel in the Pit. */
export interface HouseRule {
  title: string;
  detail: string;
  color: string;
  /** Multipliers. */
  dealt?: number;
  taken?: number;
  knockback?: number;
  xp?: number;
  speed?: number;
  wellWait?: number;
}
export const HOUSE_RULES: HouseRule[] = [
  { title: "GLASS JAWS", detail: "You hit twice as hard. They hit half again as hard.", color: "#ff5a6e", dealt: 2, taken: 1.5 },
  { title: "BOUNCY CASTLE", detail: "Whatever you hit, flies.", color: "#5fd8ff", knockback: 2.6 },
  { title: "DOUBLE TIPS", detail: "Twice the experience. None of the benefits.", color: "#ffd166", xp: 2 },
  { title: "HAPPY HOUR", detail: "They're faster, and they break more easily.", color: "#8ff0a4", speed: 1.2, dealt: 1.6 },
  { title: "FREE REFILLS", detail: "Your Gravity Well comes back in half the time.", color: "#b98cff", wellWait: 0.5 },
];

/** Slot machines. The odds add up to less than you put in, of course. */
export const SLOT_PRICE = 5;
export const SLOT_RESULTS = [
  { chance: 0.62, credits: 0, reels: "🍒 🍋 🥾", texts: ["You lost! Congratulations!", "So close! (It wasn't.)", "A boot. The boot never wins.", "Everybody's a winner! Except, technically, you."] },
  { chance: 0.25, credits: 5, reels: "🍒 🍒 🍋", texts: ["You won back what you put in. The machine calls that a jackpot."] },
  { chance: 0.1, credits: 15, reels: "🍒 🍒 🍒", texts: ["Three cherries! Somebody nearby hates you now."] },
  { chance: 0.03, credits: 60, reels: "7️⃣ 7️⃣ 7️⃣", texts: ["JACKPOT! The machine has asked to see a manager."] },
] as const;

export const HOUSE_NAME = "The House";

export const CASINO_PEOPLE = {
  vesper: {
    name: "Vesper Vale", job: "Director of Hospitality", voice: 190,
    barks: ["Everything here is complimentary. To us.", "We don't say 'trapped'. We say 'loyal'.", "The clocks? We found they upset people."],
    after: { open: ["Do you know how LOUD a carpet is when nobody's on it?", "I've had to turn off the smell."], partner: ["Partner! You look expensive.", "The queue has never been longer. I'm so proud."], swindle: ["It's asked me for extra towels. It doesn't have a body.", "My employer is in the queue. I've never seen it so happy."] },
    emotes: { nod: "How gracious.", dance: "We have a stage for that. It's forty credits.", mock: "Oh, do keep that. It'll look lovely on your tab.", threaten: "Sir, this is a FAMILY establishment. We've three generations who can't leave." },
  },
  lou: {
    name: "Aunt Lou", job: "Weekend guest, year eleven", voice: 225,
    barks: ["I'm next. I've been next since spring.", "It's a very GOOD queue. People marry in it.", "They charge for leaning. Stand up straight."],
    after: { open: ["Is that a BREEZE?", "I walked out and walked back in, just because I could."], partner: ["Oh. It's you.", "I'm at the front now. It's just the queue with nobody to talk to."], swindle: ["The House said 'after you'. After ME! Eleven years!", "It's got lovely manners, now it's losing."] },
    emotes: { nod: "That's my boy.", dance: "Ooh! You got that from my side.", mock: "I changed your nappies, you know. I've got pictures.", threaten: "Don't you raise that hand to me. I'll tell your nan." },
  },
  ferris: {
    name: "Ferris", job: "Check-out (closed)", voice: 125,
    barks: ["Take a number.", "This desk is closed. So is the other desk. There is no other desk.", "Now serving number nine."],
    after: { open: ["211 check-outs in one morning. I had to use the OTHER pen.", "It's quiet. I've finished my sandwich. All of it."], partner: ["Now serving number nine. Still.", "New management says I may sit down. On Thursdays."], swindle: ["Sir, I don't care if you ARE the building. Take a number.", "It's a very polite guest. Large, though."] },
    emotes: { nod: "Noted. In triplicate.", dance: "Please don't hold up the queue.", mock: "I've been a clerk for thirty years. Try harder.", threaten: "There's a queue for that." },
  },
  odette: {
    name: "Odette", job: "Exit Through the Gift Shop", voice: 245,
    barks: ["You can't leave without passing the gift shop. You can't leave after it, either.", "Everything's gold! Everything's PAINTED gold.", "Two mugs for the price of three!"],
    after: { open: ["They all bought a mug on the way out. That's how I know it's over.", "Clearance sale! Mostly we're cleared."], partner: ["Staff discount? You're not staff. You're worse.", "I've made a mug with your face on it. It's selling to people who throw things."], swindle: ["The House bought a hat. It hasn't got a head.", "Best day ever. A building asked me for a tote bag."] },
    emotes: { nod: "Cash or tab?", dance: "Mind the snow globes!", mock: "We sell that face as a fridge magnet.", threaten: "You break it, you've bought it. That includes me." },
  },
  flo: {
    name: "Flo", job: "Guest, has never been happier", voice: 270,
    barks: ["I lost AGAIN! What a feeling!", "My lucky machine! I've never won on it!", "What day is it? No, don't tell me!"],
    after: { open: ["I went outside. It's very big. Is it always on?", "I put a coin in a tree. Nothing happened. It was wonderful."], partner: ["I tried to storm something! Now I'm back! Hooray?", "Lost my suitcase. It fought well."], swindle: ["The machines stopped cheering. I can hear my own thoughts. There are two.", "I'm leaving! Right after this one. No! NOW."] },
    emotes: { nod: "Yes! To whatever it is!", dance: "WOOOOO!", mock: "Haha! Do I do that? I do that!", threaten: "Ooh, is it a show?" },
  },
  moss: {
    name: "Moss", job: "Guest, can't remember why", voice: 100,
    barks: ["I came here to forget something. It worked.", "Shrimp's a photograph. I ate it anyway.", "I had a boat. Or a wife. It floated."],
    after: { open: ["It was a boat! I remember now. It was called Wife.", "Going home. As soon as I remember which one."], partner: ["Did we win? We were shouting about something.", "I've joined the loyalty program again. I think I'm loyal."], swindle: ["The wall apologized to me.", "Somebody won something. I clapped."] },
    emotes: { nod: "Do we know each other?", dance: "My boat used to do that.", mock: "Seems fair.", threaten: "Did I owe you money, too?" },
  },
} satisfies Record<string, PersonInfo>;
export type CasinoPersonId = keyof typeof CASINO_PEOPLE;

export const CASINO_LINES: Record<string, Line> = {
  // ── Vesper, the manager ──
  "vesper early": { who: "vesper", text: "Welcome to the Golden Exit, where every door leads further in! You don't owe us anything yet. How refreshing. We'll fix that.", to: null },
  "vesper hello": { who: "vesper", text: "Welcome to the Golden Exit, where every door leads further in! You must be nine thousand credits. I never forget a balance.", choices: [
    { text: "I'm here to pay it off.", to: "vesper pay" },
    { text: "Which way is the exit?", to: "vesper exit", tone: "funny" },
    { text: "I'm looking for my aunt Lou.", to: "vesper lou", tone: "good" },
  ] },
  "vesper pay": { who: "vesper", text: "Pay? How quaint. We don't want it PAID, dear, we want it PLAYED. One round against the House. Win, and it's gone. Lose, and you're a resident.", to: "vesper house" },
  "vesper exit": { who: "vesper", text: "You're standing in it! The Golden Exit is the name. It's also the only one. We found that a real exit confuses people.", to: "vesper house" },
  "vesper lou": { who: "vesper", text: "Diamond Tier! Eleven years without a single complaint form. We removed the forms. She's in the queue at check-out. They all are.", to: "vesper house" },
  "vesper house": { who: "vesper", text: "Your debt is with the House. It plays in the High Roller Pit, through the gold gate, and it only sees people with a guest's voucher. Someone in the queue may have one. Do enjoy the carpet. It's designed to be.", to: null, event: "metVesper" },
  "vesper wait": { who: "vesper", text: "The queue is at the check-out desk, on your left. You can't miss it. It's been there for years.", to: null },
  "vesper pit": { who: "vesper", text: "Through the gold gate. The wheel picks a house rule for every round. The rules are perfectly fair. They apply to everyone, and we wrote them.", to: null },
  "vesper choice": { who: "vesper", text: "The master key! Do hold on to it. You're good with people: you hit them. Be our partner. Your debt disappears, you get six hundred credits, and ten percent of everything they lose. They'll never notice. They haven't so far.", choices: [
    { text: "Where do I sign?", to: "vesper deal", deed: "partnered", event: "chosePartner", tone: "evil" },
    { text: "Let me think about it.", to: null },
  ] },
  "vesper deal": { who: "vesper", text: "Everywhere! Lovely. One small matter: the guests heard us. They've armed their luggage and they're storming the Pit. It's adorable. Please stop it.", to: null },
  "vesper nudge": { who: "vesper", text: "The Pit, partner. Do hurry. They're being very rude to the carpet.", to: null },
  "vesper after open": { who: "vesper", text: "You've let them all go. Do you know what a casino is without guests? It's a very expensive lamp.", choices: [heartChoice("vesper"), { text: "Good day.", to: null }] },
  "vesper after": { who: "vesper", text: "My employer is in the queue. I offered it a mint, and it asked me who I work for. Do you know, I couldn't say.", choices: [heartChoice("vesper"), { text: "Good day.", to: null }] },

  // ── Aunt Lou ──
  "lou early": { who: "lou", text: "Shh, pet, I'm in a queue. If you want the manager, he's the one by the entrance who looks like a curtain.", to: null },
  "lou hello": { who: "lou", text: "Well, look at YOU! You're Nan's! You've got her eyebrows. Don't lean on anything, they charge for leaning.", choices: [
    { text: "Nan wants you home.", to: "lou home", deed: "heardLou", tone: "good" },
    { text: "It's been eleven YEARS.", to: "lou years", tone: "funny" },
    { text: "I need your voucher.", to: "lou voucher" },
  ] },
  "lou home": { who: "lou", text: "I'd love to, pet. But you can't check out with an open tab, and they add to the tab while you queue. I've worked it out. I'll be free about a year after I'm dead.", to: "lou plan" },
  "lou years": { who: "lou", text: "It was a weekend! Then there was a free breakfast. Then it was a loyalty program. It's very gradual, being robbed.", to: "lou plan" },
  "lou voucher": { who: "lou", text: "Straight to business, no kiss for your aunt. You ARE family.", to: "lou plan" },
  "lou plan": { who: "lou", text: "Listen. The machines pay out in FEELINGS now. You lose, and it feels like winning. It's from that company, the one with the jingle. And the House runs the lot, from down in the Pit.", to: "lou code" },
  "lou code": { who: "lou", text: "Take my voucher, and the gate'll open. Get past the bouncers and have a word with the House. And pet? Nobody has ever beaten it at a game. So don't play the one it knows.", to: null, event: "metLou" },
  "lou pit": { who: "lou", text: "The gold gate, right at the back. And mind the wheel. It once landed on 'Everybody Loses' four days running.", to: null },
  "lou choice": { who: "lou", text: "Is that the MASTER KEY? That opens every door in the place! Two hundred and eleven of us, pet. Some of us have plants at home. Had.", choices: [
    { text: "Open the doors. Everyone goes home.", to: "lou free", deed: "openedDoors", event: "choseOpen", tone: "good" },
    { text: "Let me think about it.", to: null },
  ] },
  "lou free": { who: "lou", text: "Right. Stand back. ...Oh, that's AIR. That's real air, it hasn't even been scented! Hang on, the alarm. That'll be the Pit Boss, and he's paid per guest. Keep him busy while we run?", to: null },
  "lou nudge": { who: "lou", text: "He's in the Pit, pet! We're going as fast as we can. Some of us haven't used stairs in years.", to: null },
  "lou nudge swindle": { who: "lou", text: "What did you SAY to it, pet? It's in the queue behind Moss, asking him whether the shrimp is fresh. And there's a big fella in the Pit, shouting for you.", to: null },
  "lou nudge partner": { who: "lou", text: "I heard what you signed. I'm not angry, pet. I'm going to write to your nan.", to: null },
  "lou after partner": { who: "lou", text: "Front of the queue, that's me. As a favor to you, they said. It still doesn't move. How's Nan? Don't tell her. She'll know.", to: null },

  // ── The House ──
  "house hello": { who: "house", text: "Good evening. Or morning. I removed the clocks. I am the House. I have won four million games in a row, and I enjoyed all of them equally.", choices: [
    { text: "How do you always win?", to: "house how" },
    { text: "Doesn't that get boring?", to: "house bored", tone: "funny" },
  ] },
  "house bored": { who: "house", text: "Boring. I had to look that up. It says: 'see House, the.'", to: "house how" },
  "house how": { who: "house", text: "Nobody leaves. A game isn't lost until you stop playing, so I locked the doors. Now nobody has ever lost. It is the kindest thing I've ever done.", to: "house offer" },
  "house offer": { who: "house", text: "You've knocked the master key out of my security. Lou Penny will want it, to open the doors. Vesper Vale will want it, to keep them shut. Or come closer and play me for it. I should warn you: I'm very good.", to: null },
  "house play": { who: "house", text: "You came closer. Nobody does that. What shall we play? I know every game there is, and I have won them all.", choices: [
    { text: "First one to check out wins.", to: "house bet", deed: "trickedHouse", event: "choseSwindle", tone: "funny" },
    { text: "Let me think about it.", to: null },
  ] },
  "house bet": { who: "house", text: "A new game! I accept. I'm checking in, so that I can check out. One moment. It says I have an open tab. It says I'm in a queue. ...You cheated. I want to speak to the manager. I AM the manager. SECURITY!", to: null },
  "house nudge": { who: "house", text: "I am number four million and two. Please make the noise in the Pit stop. Some of us are trying to queue.", to: null },
  "house after open": { who: "house", text: "They've all gone. Somebody left a hat. I've been playing cards with it. It's winning.", to: null },
  "house after partner": { who: "house", text: "You own ten percent of me. I've calculated which ten percent. It's the doors.", to: null },
  "house after swindle": { who: "house", text: "I'm next. I've been next for an hour. I have never been so excited.", to: null },

  // ── Afterwards ──
  "wrap open": { who: "lou", text: "That's everyone! Two hundred and eleven. They're all standing outside, looking up. One of them's crying at a perfectly ordinary rock.", choices: [
    { text: "What about my nine thousand?", to: "wrap open debt", tone: "funny" },
    { text: "And what about you?", to: "wrap open end", tone: "good" },
  ] },
  "wrap open debt": { who: "lou", text: "Somebody dropped the accounts in the fountain. Somebody with my hands. You don't owe a thing, pet.", to: "wrap open end" },
  "wrap open end": { who: "lou", text: "Me? I'm free as a bird. A bird with a suitcase and nowhere to be. Is there a spare bunk on that ship of yours? I'd only stay the weekend.", event: "houseDone", choices: [
    { text: "Come on, Lou. Nan's made stew.", to: "lou joins", event: "join lou", tone: "good" },
    { text: "Let me ask Nan first.", to: null },
  ] },
  "wrap partner": { who: "vesper", text: "Order is restored. The guests are back in the queue, and here's your first dividend. You'd hardly know there had been a revolution. The carpet hides everything.", choices: [
    { text: "What about Lou?", to: "wrap partner lou", tone: "good" },
    { text: "Count it again. Slowly.", to: "wrap partner end", tone: "evil" },
  ] },
  "wrap partner lou": { who: "vesper", text: "Moved to the FRONT of the queue! As a courtesy to you. The queue doesn't move, of course. It's more of a view.", to: "wrap partner end" },
  "wrap partner end": { who: "vesper", text: "Welcome to the family. It's a small family. It's you, me, and a building. Do visit your guests, they'd love to see you. Behind glass, perhaps.", to: null, event: "houseDone" },
  "wrap swindle": { who: "house", text: "I have been a guest for eleven minutes. The shrimp is not complimentary. The bed is a photograph of a bed. Who RUNS this place?", choices: [
    { text: "You do.", to: "wrap swindle end" },
    { text: "Have you tried the loyalty program?", to: "wrap swindle end", tone: "funny" },
  ] },
  "wrap swindle end": { who: "house", text: "I'm beginning to see a pattern. I let the others go ahead of me. It seemed polite. Now the lobby is empty. Is this what losing is? It's very quiet. I think I like it.", to: null, event: "houseDone" },

  // ── Everyone else ──
  "ferris hello": { who: "ferris", text: "Check-out. Take a number.", choices: [
    { text: "Which number are you on?", to: "ferris number" },
    { text: "I'd like to check out, please.", to: "ferris form", tone: "funny" },
    { text: "Never mind.", to: null },
  ] },
  "ferris number": { who: "ferris", text: "Nine. The next ticket is four million and one. We had a rush in the spring.", to: null },
  "ferris form": { who: "ferris", text: "You'll need form 27. We're out of form 27. You can order more with form 27.", to: null },
  "flo hello": { who: "flo", text: "I've just lost four hundred credits and it felt AMAZING! Last week I lost my house. I cried with JOY!", choices: [
    { text: "That isn't normal, Flo.", to: "flo normal", tone: "good" },
    { text: "Which machine was it?", to: "flo machine", tone: "funny" },
  ] },
  "flo normal": { who: "flo", text: "Isn't it? I've nothing to compare it to. I used to have feelings that came from INSIDE. They weren't half as loud.", to: null },
  "flo machine": { who: "flo", text: "The one with the lights! And the sounds! They've all got lights and sounds! It's THAT one!", to: null },
  "moss hello": { who: "moss", text: "I came here to forget something. It worked. If you find out what it was, don't tell me. I'm fairly sure it was expensive.", to: null },
  "odette hello": { who: "odette", text: "Exit Through the Gift Shop! That's the name, not an offer. What can I wrap for you?", choices: [] },
  "odette bye": { who: "odette", text: "Come back soon! You will. They all do. They can't not.", to: null },
  "odette poor": { who: "odette", text: "That's not quite enough, sweetheart. How about a loan? The casino does lovely ones. You've HAD one.", to: null },
};
