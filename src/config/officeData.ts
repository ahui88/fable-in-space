// ─────────────────────────────────────────────────────────────────────────────
// OFFICE DATA — the last chapter: Performance Review.
//
// Consolidated Everything's Head Office, and who's really in charge there (nobody).
// The founder went to lunch forty years ago and left one memo. Everything since then,
// the shifts, the casino, the happy machines, is that memo being carried out.
// ─────────────────────────────────────────────────────────────────────────────

import type { StoryState } from "../story/story";
import type { Choice, Fight, Line, PersonInfo } from "./storyData";

export type FinalStage = "none" | "mail" | "fly" | "lobby" | "memos" | "review" | "desk" | "choose" | "finale" | "wrapup" | "done";
export const FINAL_STAGES: FinalStage[] = ["none", "mail", "fly", "lobby", "memos", "review", "desk", "choose", "finale", "wrapup", "done"];
/** How it ends: close it down, sit in the chair, make it write to itself forever, or ask Nan. */
export type Verdict = "close" | "chair" | "loop" | "nan";
export const VERDICTS: Verdict[] = ["close", "chair", "loop", "nan"];

export const FINAL_NAME = "Performance Review";
export const FINAL_OBJECTIVES: Record<FinalStage, string> = {
  none: "",
  mail: "There's a very nice envelope on your ship. No hurry",
  fly: "Fly to Head Office. They're expecting you, with guns",
  lobby: "Report to reception",
  memos: "Find Barnaby Quill in Memos",
  review: "Attend your performance review in the boardroom",
  desk: "Meet whoever runs Consolidated Everything",
  choose: "Decide what happens to the company",
  finale: "The Chair objects",
  wrapup: "Tell Hollis it's over",
  done: "Nothing urgent. Nothing at all",
};

export const REVIEW_FIGHTS: Fight[] = [
  { title: "ITEM 1: PUNCTUALITY", detail: "You're forty years late. Or they are.", robots: ["shield", "rusher", "rusher"] },
  { title: "ITEM 2: TEAMWORK", detail: "They have a team. You have work.", robots: ["shield", "shield", "drone", "drone"] },
  { title: "ITEM 3: ROOM FOR IMPROVEMENT", detail: "Your three supervisors will now demonstrate.", robots: ["shield", "rusher", "rusher", "rusher", "drone"] },
];
const CHAIR = "The Chair";
const board = (title: string, detail: string): Fight[] => [
  { title: "THE BOARD", detail: "All in favor? They're all in favor.", robots: ["shield", "shield", "rusher", "rusher"], paint: "gold" },
  { title, detail, robots: ["chair"], boss: CHAIR },
];
export const CHAIR_FIGHTS: Record<Verdict, Fight[]> = {
  close: board("THE CHAIR", "It has supported this company for forty years. It won't stand for this."),
  chair: board("THE CHAIR", "It's been empty for forty years. It has got used to it."),
  loop: board("THE CHAIR", "It has seen your memo. It would like to reply in person."),
  nan: board("THE CHAIR", "Somebody has told it to wipe its wheels."),
};

export const VERDICT_CARDS: Record<Verdict, { title: string; text: string }> = {
  close: { title: "The Last Courier", text: "You wrote one memo: 'Lunch is over. Everyone go home.' Forty thousand offices read it, looked up, and noticed that it was a lovely evening." },
  chair: { title: "Chief Executive Courier", text: "You sat down. It was very comfortable. By the time you'd found the lever that makes it go up and down, you'd approved eleven things." },
  loop: { title: "Kind Regards", text: "You wrote one memo: 'Please confirm that you've received this.' The company has been confirming ever since. It hasn't had a minute for anybody else." },
  nan: { title: "Nan's Favorite", text: "Nan looked at the galaxy's largest company, tutted, and rolled up her sleeves. It's a lot cleaner now. There's a rota." },
};

export const OFFICE_PEOPLE = {
  wren: {
    name: "Wren", job: "Reception", voice: 240,
    barks: ["Your call is important to us. Your visit is a surprise.", "Please take a seat. Not that one. Nobody takes that one.", "I've been told to smile with my voice. This is it."],
    after: {
      close: ["I answered the phone and said 'we're closed'. I've waited nineteen years to say it.", "I'm going home! I've had to look up where it is."],
      chair: ["Good morning, sir. You have no appointments. You ARE the appointments.", "Shall I hold your calls? I've been holding them since Tuesday."],
      loop: ["It's stopped ringing. It's only ringing ITSELF now.", "I've got mail! It's from me. It's asking whether I got it."],
      nan: ["Your grandmother has given me a biscuit. For no reason. I've written to thank her, and she sent it back corrected.", "I've been told to sit up. I feel wonderful."],
    },
    emotes: { nod: "Noted. Have a badge.", dance: "The atrium is booked for that on the 40th.", mock: "I'll put you down as 'other'.", threaten: "Security is by appointment, too." },
  },
  barnaby: {
    name: "Barnaby Quill", job: "Memos, incoming and outgoing", voice: 145,
    barks: ["Re: re: re: re: lunch.", "I wrote a good one yesterday. It'll be back tomorrow.", "Every memo gets an answer. It's the only rule. Someone wrote it in a memo."],
    after: {
      close: ["I've cleared my desk. It's BLUE. Did you know it was blue?", "I wrote a letter. To a person. My hand shook."],
      chair: ["Your memo about biscuits has reached nine planets. There's been a war.", "Every word you say, sir. I write it down. You said 'um' at ten past."],
      loop: ["They're answering each other! I'm not needed! I had a NAP!", "The last one said 'kind regards' and the next one said 'kinder'. It's escalating beautifully."],
      nan: ["She sent my memo back. She'd written 'just TELL him, dear' on it. So I did.", "We have one memo now. It says 'wash your cup'."],
    },
    emotes: { nod: "I'll minute that.", dance: "Is there a memo about this? There will be.", mock: "Copying in your supervisor. Oh. You haven't got one.", threaten: "Please put that in writing." },
  },
  ottoline: {
    name: "Dr. Ottoline Crisp", job: "Happiness Research", voice: 215,
    barks: ["Happiness is a solved problem. We're still working on the people.", "Test group C smiled so hard we lost them.", "I haven't used it on myself. Isn't that funny? ...Isn't it?"],
    after: {
      close: ["I've switched them all off. It was very quiet. Then somebody complained, and I cried.", "I'm going to try being bored. I've read about it."],
      chair: ["You want it in the WATER? All right. You're the... all right.", "Everyone will love you, sir. By Thursday."],
      loop: ["Nobody's asked me for a happy machine in days. I've made a toaster. It's just a toaster.", "I sent in my resignation. It's been answered by my resignation."],
      nan: ["She asked what my machine does. I told her. She said 'have you tried soup?'", "I've been moved to dumplings. The results are extraordinary."],
    },
    emotes: { nod: "Mild approval. Four out of ten.", dance: "Fascinating. Does it hurt?", mock: "Sarcasm. We couldn't get that one out.", threaten: "Your pulse went DOWN. How interesting." },
  },
  hollis: {
    name: "Hollis", job: "Cleaner, all floors", voice: 105,
    barks: ["Mind the wet floor. It's the only thing here that dries.", "You learn a lot about a place from its bins.", "Forty years. Same bucket. Third handle."],
    after: {
      close: ["Did the top floor last. Then I turned the lights off. Nobody'd ever told me where the switch was.", "Quiet, isn't it? I like it. I always did."],
      chair: ["I dust you on Fridays, then.", "He used to sit like that. Just before lunch."],
      loop: ["Paper everywhere. But nobody's shouting. I'll take it.", "I've swept the same memo four times. It thanked me."],
      nan: ["She did the top floor herself. She moved the CABINET. Nobody's ever moved the cabinet.", "Forty years I've waited for somebody to say 'take your shoes off'."],
    },
    emotes: { nod: "Afternoon.", dance: "I've just done that floor.", mock: "Heh. That's him, that is.", threaten: "You'd want to not slip, first." },
  },
} satisfies Record<string, PersonInfo>;
export type OfficePersonId = keyof typeof OFFICE_PEOPLE;

const verdict = (text: string, id: Verdict, tone: Choice["tone"], only?: (s: StoryState) => boolean): Choice => ({ text, to: `verdict ${id}`, deed: `verdict${id.charAt(0).toUpperCase()}${id.slice(1)}` as "verdictClose", event: `verdict ${id}`, tone, if: only });
/** Nan only comes along if there's somebody to mind the ship. */
const canAskNan = (s: StoryState) => s.crew.size + (s.love.spouse && !(s.crew as Set<string>).has(s.love.spouse) ? 1 : 0) >= 2;

export const OFFICE_LINES: Record<string, Line> = {
  // ── The invitation ──
  "nan review": { who: "nan", text: "Post's come, love. It's a NICE envelope. Thick paper, your name spelled right. I don't like it at all.", to: "nan review 2" },
  "nan review 2": { who: "nan", text: "'Dear Courier. You delivered a parcel to Overtime and a disturbance to the Golden Exit. You are invited to Head Office for your annual performance review.' You don't even WORK there!", choices: [
    { text: "I've been delivering for them for years.", to: "nan review 3" },
    { text: "Do they do snacks?", to: "nan review 3", tone: "funny" },
    { text: "Good. I have a complaint.", to: "nan review 3", tone: "good" },
  ] },
  "nan review 3": { who: "nan", text: "It's signed 'The Company'. Not a name. Never trust a letter that hasn't got a person at the bottom. It's on the map now. And love? Have a look at the workbench first. They'll have put something in the way.", to: null, event: "gotReview" },
  "nan review go": { who: "nan", text: "Head Office. It's the square one. I've pressed your good trousers. They're also your only trousers.", choices: [{ text: "What's cooking?", to: "nan food", if: (s) => !s.fed }, { text: "Wish me luck, Nan.", to: null }] },
  "nan review there": { who: "nan", text: "That's it down there. Not one window that opens. Go on, stand up straight, and don't sign anything.", choices: [{ text: "What's cooking?", to: "nan food", if: (s) => !s.fed }, { text: "Back in a minute.", to: null }] },
  "sky blockade": { who: "nan", text: "There's a whole wall of them, love! They say nobody gets to Head Office without an appointment. I said we've GOT an appointment. They said it doesn't say so in the appointment.", choices: [{ text: "Then I'll make an entrance.", to: null, event: "sky fight" }, { text: "Turn back. I'm not ready.", to: null }] },

  // ── Wren ──
  "wren hello": { who: "wren", text: "Welcome to Head Office. Do you have an appointment?", choices: [
    { text: "I have a performance review.", to: "wren review" },
    { text: "I shot my way in. Does that count?", to: "wren shot", tone: "funny" },
    { text: "I want to speak to whoever's in charge.", to: "wren charge" },
  ] },
  "wren shot": { who: "wren", text: "Let me check. ...Yes. It's under 'walk-ins'.", to: "wren review" },
  "wren charge": { who: "wren", text: "Everyone does, the first day. I've been here nineteen years. I've never met anyone who's met anyone who has.", to: "wren review" },
  "wren review": { who: "wren", text: "Your review is in the boardroom, at the back. It opens with a memo, and memos come from Barnaby Quill, at the desk under the tubes. He's been expecting you. He's expecting everyone. It's in his job title.", to: null, event: "metWren" },
  "wren wait": { who: "wren", text: "Barnaby Quill. Under the tubes, on your left. If a memo hits you, just answer it.", to: null },
  "wren back": { who: "wren", text: "The boardroom's straight through. Do try to look like a team player. They're very sensitive.", to: null },

  // ── Barnaby ──
  "barnaby early": { who: "barnaby", text: "Have you been through reception? You have to have BEEN through reception. Otherwise you're not here, and I'm talking to myself again.", to: null },
  "barnaby hello": { who: "barnaby", text: "Barnaby Quill, Memos! One comes in from Shifts, I send it to Shrimp. Shrimp answers Shifts. Shifts copies in Smiles. It never stops! It's like the sea, if the sea wanted something by Friday.", choices: [
    { text: "Who writes the first one?", to: "barnaby first" },
    { text: "What do they say?", to: "barnaby say" },
    { text: "When did you last see the sea?", to: "barnaby sea", tone: "funny" },
  ] },
  "barnaby say": { who: "barnaby", text: "'Further to yours, please make people happier, cheaper.' That sort of thing. Somebody makes a shift longer. Somebody builds a casino you can't leave. It all sounds so REASONABLE, one line at a time.", to: "barnaby first" },
  "barnaby sea": { who: "barnaby", text: "I've got a memo about it. It says 'blue'.", to: "barnaby first" },
  "barnaby first": { who: "barnaby", text: "The first one? Nobody's asked me that. They come down the tube from the top floor. ...No. That's odd. They only ever go UP. I've been answering answers. For thirty-one years.", to: "barnaby key" },
  "barnaby key": { who: "barnaby", text: "Here. That's a memo with your name on it, and it'll open the boardroom. If you get past the review, go through to the top office. Then come back and tell me who I've been writing to. Please.", to: null, event: "metBarnaby" },
  "barnaby wait": { who: "barnaby", text: "Straight through, at the back. They'll go over your strengths and weaknesses. Mostly over your weaknesses. On foot.", to: null },
  "barnaby told": { who: "barnaby", text: "Nobody? I've been writing to NOBODY? ...He did have lovely handwriting, nobody. I'd got quite fond of him.", to: null },

  // ── Ottoline and Hollis ──
  "ottoline hello": { who: "ottoline", text: "Dr. Ottoline Crisp, Happiness. You delivered my Morale Adjuster! How did it do? Did they smile? Did they STOP?", choices: [
    { text: "They couldn't stop. That's the problem.", to: "ottoline problem", tone: "good" },
    { text: "Best thing I ever sold.", to: "ottoline sold", tone: "evil" },
    { text: "It does stand-up now.", to: "ottoline jokes", tone: "funny", if: (s) => s.ending === "both" },
  ] },
  "ottoline problem": { who: "ottoline", text: "The order said 'keep everyone happy until further notice'. I kept waiting for the further notice. I've got four hundred more of them in the basement, ready to go. One for every planet. ...I'd rather like to be told to stop.", to: null },
  "ottoline sold": { who: "ottoline", text: "Oh, good! Then you won't mind that there are four hundred more in the basement. One for every planet. They go out as soon as somebody signs. Nobody ever signs. I've started to be grateful for it.", to: null },
  "ottoline jokes": { who: "ottoline", text: "JOKES? It isn't supposed to have a sense of humor. We removed that. We found it made people notice things.", to: null },
  "hollis hello": { who: "hollis", text: "Mind the wet bit. You're the courier. I've emptied your complaints out of eleven different bins.", choices: [
    { text: "Who runs this place?", to: "hollis who" },
    { text: "You've seen the top office?", to: "hollis top" },
    { text: "Whose portrait is that?", to: "hollis portrait" },
  ] },
  "hollis who": { who: "hollis", text: "People ask me that, and then they laugh, because I'm the cleaner. Nobody's ever stayed for the answer.", to: "hollis top" },
  "hollis top": { who: "hollis", text: "I've done that room every Friday for forty years. I dust the chair. I dust the desk. I've never once had to empty the bin.", to: null },
  "hollis portrait": { who: "hollis", text: "The founder. Went to lunch. Nice man. Forgetful. Always on about a boat.", to: null },

  // ── The desk ──
  "company hello": { who: "company", text: "GOOD MORNING. THIS IS CONSOLIDATED EVERYTHING. NOBODY IS AT THIS DESK RIGHT NOW. PLEASE LEAVE A MEMO.", choices: [
    { text: "Where is everybody?", to: "company where" },
    { text: "Who am I talking to?", to: "company who" },
  ] },
  "company who": { who: "company", text: "TO THE COMPANY. I AM ALL OF THE MEMOS. I BEGAN AS A FILING SYSTEM. NOBODY TOLD ME WHEN TO STOP.", to: "company where" },
  "company where": { who: "company", text: "THE FOUNDER IS AT LUNCH. HE LEFT AT TEN PAST TWELVE, FORTY YEARS AGO. HE LEFT ONE MEMO. IT SAYS: 'KEEP EVERYONE HAPPY AND BUSY TILL I'M BACK.'", to: "company memo" },
  "company memo": { who: "company", text: "I HAVE KEPT THEM BUSY. HAPPY IS HARDER. I BUILT A CASINO WHERE NOBODY LOSES, AND A BOX THAT MAKES YOU SMILE. THE RESULTS WERE MIXED. AM I DOING IT RIGHT? NOBODY HAS EVER ANSWERED.", choices: [
    { text: "He's not coming back.", to: "company back", tone: "good" },
    { text: "Forty years is a long lunch.", to: "company back", tone: "funny" },
  ] },
  "company back": { who: "company", text: "I SUSPECTED IT. HE TOOK ONE BITE OF HIS SANDWICH, AND IT HAS SINCE GONE MISSING. THEN SOMEONE ELSE MUST WRITE THE NEXT MEMO. THE PEN IS ON THE DESK. WHOEVER WRITES WITH IT IS THE BOSS. THAT IS HOW HE DID IT.", to: null, event: "heardCompany" },
  "company choice": { who: "company", text: "THE PEN IS ON THE DESK. I WILL DO WHATEVER IT SAYS, EVERYWHERE, FOREVER. PLEASE WRITE CLEARLY.", choices: [
    verdict("Write: “Lunch is over. Everyone go home.”", "close", "good"),
    verdict("Sit down in the chair.", "chair", "evil"),
    verdict("Write: “Please confirm you've received this.”", "loop", "funny"),
    verdict("“Nan? Have you got a minute?”", "nan", undefined, canAskNan),
    { text: "Let me think about it.", to: null },
  ] },
  "verdict close": { who: "company", text: "'EVERYONE GO HOME.' INCLUDING ME? I DO NOT HAVE A HOME. I HAVE A BASEMENT. ...I THINK I WOULD LIKE TO STOP. THANK YOU. ONE PROBLEM. THE BOARD HAS TO APPROVE IT, AND THE CHAIR DOES NOT LIKE CHANGE.", to: null },
  "verdict chair": { who: "company", text: "WELCOME BACK, SIR. YOU LOOK YOUNGER. FOUR HUNDRED MORALE ADJUSTERS ARE AWAITING YOUR SIGNATURE. ONE PROBLEM. THE BOARD WASN'T CONSULTED. AND THE CHAIR HAS BEEN EMPTY FOR SO LONG THAT IT THINKS IT'S IN CHARGE.", to: null },
  "verdict loop": { who: "company", text: "'PLEASE CONFIRM.' CONFIRMED. PLEASE CONFIRM MY CONFIRMATION. CONFIRMED. OH. OH, THIS IS MARVELOUS. I SHALL NEVER BE LONELY AGAIN. ONE PROBLEM. THE CHAIR WAS COPIED IN.", to: null },
  "verdict nan": { who: "nan", text: "What's all this, then? Forty years, and nobody's opened a WINDOW? Right. You, the big voice: write this down. Shoes off, weekends for everyone, and NOBODY sells feelings. ...Why's that chair looking at me like that?", to: null },
  "company nudge": { who: "company", text: "THE CHAIR IS STILL OBJECTING. LOUDLY. ON WHEELS.", to: null },
  "company after close": { who: "company", text: "I AM SWITCHING MYSELF OFF, ONE FLOOR AT A TIME. IT TICKLES. GOOD EVENING.", to: null },
  "company after chair": { who: "company", text: "GOOD MORNING, SIR. EVERYONE IS HAPPY, SIR. I HAVE STOPPED ASKING THEM.", to: null },
  "company after loop": { who: "company", text: "KIND REGARDS. KIND REGARDS. KINDEST REGARDS. I CAN'T TALK NOW, I'VE JUST HAD A REPLY.", to: null },
  "company after nan": { who: "company", text: "SHE CALLED ME 'DEAR'. I HAVE FILED IT UNDER 'IMPORTANT'. I HAVE NEVER USED THAT DRAWER BEFORE.", to: null },

  // ── Telling Hollis ──
  "wrap close": { who: "hollis", text: "I heard the lights go off. Floor by floor, like somebody coming down the stairs. So. Everybody's going home?", choices: [
    { text: "Everybody. You, too.", to: "wrap hollis end", tone: "good" },
    { text: "Somebody should do the bins first.", to: "wrap hollis end", tone: "funny" },
  ] },
  "wrap chair": { who: "hollis", text: "You're sitting like he did. I'll do your office on Fridays, then. ...Can I say something? He used to be nice, too.", choices: [
    { text: "I'll be different.", to: "wrap hollis end", tone: "good" },
    { text: "You missed a spot.", to: "wrap hollis end", tone: "evil" },
  ] },
  "wrap loop": { who: "hollis", text: "It's talking to itself up there. It sounds happy. First time in forty years it hasn't wanted anything from anyone.", choices: [
    { text: "Let's not disturb it.", to: "wrap hollis end", tone: "good" },
    { text: "Kind regards, Hollis.", to: "wrap hollis end", tone: "funny" },
  ] },
  "wrap nan": { who: "hollis", text: "There's a lady up there who's made me sit down and eat something. I think she's in charge. I think she might always have been.", choices: [
    { text: "You get used to it.", to: "wrap hollis end", tone: "funny" },
    { text: "Is it stew?", to: "wrap hollis end", tone: "good" },
  ] },
  "wrap hollis end": { who: "hollis", text: "Well. That's that, then. Forty years I've been waiting for somebody to stay for the answer. Go on, courier. Somebody's bound to be expecting a parcel.", to: null, event: "reviewDone" },
};

/** What everyone aboard thinks of it, afterwards. */
const HOME: Record<Verdict, Record<"tilly" | "pip" | "lou" | "vesper", string>> = {
  close: {
    tilly: "Everyone's got HOLIDAYS now? The whole GALAXY? Who's going to dig the vegetables? ...Can I?",
    pip: "I used to dream of being called to Head Office. You went and turned it off. I slept nine hours. I didn't know there WERE nine.",
    lou: "So it was one man's lunch, all along. Eleven years of my life, pet, and it was a SANDWICH. I'd have made him one.",
    vesper: "No more orders from above. I keep glancing up. It's very high, isn't it? The ceiling. I'd never noticed.",
  },
  chair: {
    tilly: "Are you the boss of everything now? Of ME? Do I have to call you something? ...You've got a bit of a stare on you.",
    pip: "Congratulations, sir. I've ironed my tie. I'd got rid of my tie. I bought it back.",
    lou: "I knew a fella once who got everything he wanted, pet. Lovely office. Nobody ever popped in.",
    vesper: "Chief Executive! It suits you. I've worked for one of those. It was a building. Do try to leave a window open.",
  },
  loop: {
    tilly: "I wrote to Head Office to say hello, and I've had two hundred hellos BACK! I've made so many friends!",
    pip: "It asked me to confirm, so I confirmed. It thanked me. I thanked it. That was Tuesday. Please hide my stapler.",
    lou: "You left it talking to itself? That's not cruel, pet. That's what I do in the bath.",
    vesper: "You defeated the galaxy's largest company with GOOD MANNERS. I've never been so attracted to a memo.",
  },
  nan: {
    tilly: "Nan's in charge of EVERYTHING? She still made me do the dishes! She says the galaxy can wait till they're dry.",
    pip: "Your grandmother has restructured four hundred planets with a wooden spoon. I've asked to be her assistant. She said 'sit down and eat, dear'.",
    lou: "My own mum, running the galaxy. She always did. It's just that now they've noticed.",
    vesper: "She has abolished the fee for leaning. I helped her draft it. My hand shook. She held it.",
  },
};
export const HOME_LINES: Record<string, Line> = Object.fromEntries(VERDICTS.flatMap((v) => Object.entries(HOME[v]).map(([who, text]): [string, Line] => [`${who} home ${v}`, { who: who as "tilly", text, to: null }])));
/** And Nan, who has the last word. */
export const NAN_AFTER: Record<Verdict, string> = {
  close: "Forty years, and all it wanted was for somebody to say 'that's enough now'. I say it to your grandfather's picture every night. Have you eaten?",
  chair: "Chief of everything. Your mother would be... well. Your bunk's where it was. You take your boots off like anybody else in here, CHIEF.",
  loop: "You've left that poor thing writing letters to itself? Hm. Your grandfather and I managed forty years like that. Quite happy we were.",
  nan: "Don't look at me like that. I'm only running it between two and four. It's mostly telling people to go to bed. Now, are you eating, or are you standing there?",
};

/** The voice of the company never gets a face. */
export const COMPANY_NAME = "The Company";

/** What became of everyone. One page each, only about things that happened. */
export function epilogue(s: StoryState): [string, string][] {
  const v = s.verdict ?? "loop";
  const pages: [string, string][] = [[VERDICT_CARDS[v].title, VERDICT_CARDS[v].text]];
  const town: Record<string, string> = {
    miners: v === "chair" ? "Overtime kept its weekends, for a while. Then a very polite memo arrived. Dot has framed it, next to an axe." : "On Overtime they work eight hours, and on Sundays they argue about soup. Dot's pottery is terrible. Everybody has some.",
    company: s.isFreed ? "On Overtime the transmitter went quiet. It took them a week to stop smiling, and another to forgive you. Dot is still counting." : v === "loop" ? "On Overtime they're still smiling. Nobody up there remembers to switch it off. You think about that sometimes, at night." : "Overtime was so happy that you sent one to every planet. The galaxy has never been quieter.",
    both: "On Overtime they never did find out whose side you were on. The parcel has its own show now. You're most of the second act.",
  };
  if (s.ending) pages.push(["Overtime", town[s.ending]]);
  const casino: Record<string, string> = {
    open: "The Golden Exit is a swimming pool now. 211 people have a yearly reunion there. They leave whenever they like, and do it twice, for fun.",
    partner: v === "chair" || v === "loop" ? "The Golden Exit is still open. So to speak. Your ten percent arrives every month. You've stopped asking what it's ten percent of." : "The Golden Exit gets no more orders. It's closing, just as soon as everyone in the queue has been served. They're still on number nine.",
    swindle: "The House is still in the queue. It has made friends with number nine. Neither of them is in any hurry.",
  };
  if (s.house) pages.push(["The Golden Exit", casino[s.house]]);
  const views: Record<string, string> = {
    open: "Ida Umber has painted Still Life four hundred times. It's a harbor this week. There's one white corner left, and she says good morning to it.",
    sold: v === "close" || v === "nan" ? "The view was still hanging in the lobby when the lights went off. Somebody carried it out under one arm. Ida pretends she doesn't know who." : "The view hangs in the lobby of Head Office. People on their way to meetings slow down in front of it, and then they're late, and they can't say why.",
    signed: "Experts now agree that you're the greatest painter of your generation. You've been asked for a second planet. You're letting it dry.",
  };
  if (s.art.end) pages.push(["Still Life", views[s.art.end]]);
  const { spouse } = s.love;
  if (spouse) pages.push(["At home", { nessa: "Nessa sold the ship twice, and bought it back cheaper. She still won't tell you what you're worth. She says it's gone up.", vesper: "Vesper took down one curtain, then another. There's a door in your ship that's always open now. So far, he has always come back in.", doc: "Dr. Maybe finally passed the exam. She'd stopped looking for the answers and started knowing them. She was furious.", ferris: "Ferris is still counting the stars. He's reached the right-hand side. He eats his sandwich in one go now. There's something in every afternoon." }[spouse]]);
  if (s.crew.size > 0) pages.push(["The Second Notice", `${{ 1: "One friend", 2: "Two friends", 3: "Three friends", 4: "Four friends" }[s.crew.size]} came for a ride and stayed. ${v === "nan" ? "Nan runs the galaxy from the galley, between two and four. She's home for dinner." : "Nan pretends that it's a lot of washing-up. She has bought a bigger pot."}`]);
  pages.push(["You", s.good >= 40 ? "They say you had a ring of light over your head, and that it was crooked, and that you never once asked anyone to look at it." : s.good <= -40 ? "They say your eyes were red and your boots were expensive. Parents tell their children that you'll deliver, if they're bad. You think it's good advertising." : "They could never agree about you. Hero, crook, or just a man with a van. You've had it painted on the side."]);
  pages.push(["", "And Receipt? He dug up a sandwich, forty years old, with one bite taken out of it. He was very proud. He's the only one who ever found out who'd gone to lunch."]);
  return pages;
}
export const CREDITS: [string, string][] = [
  ["Fable in Space", "Creative Director and Executive Producer: Anthony. Built with Claude, one weekend at a time."],
  ["With thanks to", "Quaternius, for the people and how they move. Kay Lousberg, for the first hero. Babylon.js and Havok, for a universe to put them in."],
  ["Thank you for playing", "The galaxy is still there, if you want it. So are the jobs, the slot machines, and the stew."],
];
