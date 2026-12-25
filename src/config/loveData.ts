// ─────────────────────────────────────────────────────────────────────────────
// LOVE DATA — four people you can court: what they like, what they say, what it takes.
//
// Everyone asks questions, and what they want to hear tells you who they are. The first
// answer in every list below is the best one, the last the worst. In the game they're
// shuffled. The rules are in story/love.ts, the numbers are here.
// ─────────────────────────────────────────────────────────────────────────────

import type { StoryState } from "../story/story";
import type { Choice, Line, PlanetId } from "./storyData";

export type SuitorId = "nessa" | "vesper" | "doc" | "ferris";
export type GiftId = "flowers" | "chocolates" | "form27" | "bell" | "xray" | "chandelier" | "ring";
export type Reaction = "loved" | "liked" | "hated";

/** Out of 100. A day is one payday: about two minutes. */
export const LOVE = {
  /** Best, middling and worst answer: in a chat, and on a date. */
  chat: [10, 4, -4],
  date: [6, 2, -4],
  gift: { loved: 14, liked: 8, hated: -6 },
  /** The same present again is worth this much of the first one. */
  sameGift: 0.5,
  evening: 12,
  /** From here on they'll come to dinner, and from here on they'll think about a ring. */
  dateAt: 30,
  proposeAt: 75,
  datesNeeded: 3,
  /** What they don't like to hear about you. */
  heard: -8,
  /** Another date elsewhere, or a present to someone else once you're married. */
  jealous: -12,
  /** A blade or a threat in their direction. */
  hurt: -15,
  /** Marriage needs a little attention. Neglect alone never ends one. */
  fade: { perDay: -3, never: 30 },
  upsetAt: 25,
  /** They take half when it ends, but never more than this. */
  half: 500,
};

export const GIFTS: Record<GiftId, { name: string; price: number; shop: "nessa" | "odette"; thanks: string }> = {
  flowers: { name: "Flowers (plastic, eternal)", price: 15, shop: "nessa", thanks: "They'll outlive the both of you." },
  chocolates: { name: "Chocolates, mostly", price: 25, shop: "nessa", thanks: "Mostly chocolate. The rest is also brown." },
  form27: { name: "Form 27, one copy", price: 40, shop: "nessa", thanks: "Last one! They've been out of these everywhere for years. Who even WANTS one?" },
  bell: { name: "Antique cash register bell", price: 45, shop: "odette", thanks: "Off a shop that went bust. Lovely tone. You can hear the debt." },
  xray: { name: "Somebody's X-ray, framed", price: 40, shop: "odette", thanks: "A guest left it as a deposit. Good elbow." },
  chandelier: { name: "Chandelier, small", price: 70, shop: "odette", thanks: "Our smallest! It only lights up one person at a time." },
  ring: { name: "Ring, one previous finger", price: 150, shop: "odette", thanks: "Ooh! Who's the lucky... no, don't tell me. I'll tell everyone." },
};
export const GIFT_IDS = Object.keys(GIFTS) as GiftId[];

interface Question {
  ask: string;
  /** Best, middling, worst. */
  answers: [string, string, string];
  yes: string;
  no: string;
}

export interface Suitor {
  planet: PlanetId;
  loves: GiftId;
  hates: GiftId;
  /** For your notes. */
  clue: string;
  /** What it takes to marry them, besides time. */
  wish: string;
  isRight: (s: StoryState) => boolean;
  /** What they don't want to hear about. */
  minds: (good: number) => boolean;
  perk: string;
  /** Hello, by how things are: stranger, friend, dating, married, married and upset, over. */
  hello: [string, string, string, string, string, string];
  chats: Question[];
  dates: { questions: Question[]; end: string }[];
  evening: string;
  gifts: Record<Reaction, string>;
  yes: string;
  notYet: string;
  vow: string;
  doubt: string;
  goodbye: string;
  /** Muttered on board. */
  barks: string[];
}

export const SUITORS: Record<SuitorId, Suitor> = {
  nessa: {
    planet: "overtime", loves: "bell", hates: "flowers",
    clue: "Respects a haggler. Misses the sound of an old cash register.",
    wish: "Would never marry a customer. Own a shop first.",
    isRight: (s) => s.work.income > 0,
    minds: () => false,
    perk: "She does your books: your shops earn 20% more.",
    hello: [
      "Just me, not the shop? That's new. People usually talk to the counter.",
      "Oh, it's you! I've put the 'back in five minutes' sign up. It's never five minutes.",
      "There he is. I've told nobody about us. I've told Gus. I've told everyone.",
      "Hello, husband. Best deal I ever made, and I didn't even get it in writing. I did. It's framed.",
      "Hello, HUSBAND. I've been doing our accounts, and one of us is in the red.",
      "We're closed. Not the shop, the shop's open. I'M closed. ...What do you want?",
    ],
    chats: [
      { ask: "What's the most you've ever paid for something?", answers: ["Nothing yet. I haggle.", "My ship. It wasn't worth it.", "I never look at prices, life's too short."], yes: "Haggle! Say that again, slower.", no: "Oh, love. And you're allowed out on your own?" },
      { ask: "If I gave you something for free, what would you think?", answers: ["What's the catch?", "Um. Thank you?", "That you're a nice person."], yes: "Right answer. There's always a catch. It's me. I'm the catch.", no: "Nice? In MY shop? Keep your voice down, people might hear." },
      { ask: "I dreamed I'd sold the whole planet. Guess how I felt.", answers: ["Did you get a good price?", "Rich?", "Homeless?"], yes: "TERRIBLE price! I woke up furious. You get me.", no: "Furious! I'd let it go for half. You'd make a rotten accountant, love." },
      { ask: "My first shop was a blanket with three spoons on it. What would you have bought?", answers: ["The blanket.", "One of the spoons.", "Nothing. I've got spoons."], yes: "THE BLANKET. Nobody ever asked for the blanket! I'd have sold it, too, and stood there holding three spoons.", no: "That's what they all said. I was eight. I still remember their faces." },
    ],
    dates: [
      { questions: [
        { ask: "Lovely ship. What did it cost?", answers: ["Too much. Make me an offer.", "I'm still paying it off.", "You can't put a price on a home."], yes: "Forty credits and my cap. ...You're supposed to say forty-five. Never mind. I'm having a lovely time.", no: "You can put a price on anything. I've got the little stickers in my pocket." },
        { ask: "Your nan charged me for the stew. Was that a joke?", answers: ["She charges me, too.", "I'll pay you back.", "I'll have a word with her."], yes: "Then I'm FAMILY! She's never charged a stranger in her life, she said.", no: "Don't you dare. I haggled her down to one story about your school play. Best deal of my life." },
        { ask: "Look at that planet down there. What do you see?", answers: ["A lot of customers.", "It's pretty.", "Rocks, mostly."], yes: "Four hundred of them. And from up here, not one wants a refund. ...It's nice, this.", no: "Hm. I see four hundred customers. Still, the rocks are nice from above. They look like stock." },
      ], end: "I don't say this often: no charge. For tonight, I mean. Take me back before I change my mind." },
      { questions: [
        { ask: "I brought you something. It's a receipt. Go on, read it.", answers: ["“One evening. Paid in full.”", "I can't read your writing.", "Is this a bill?"], yes: "I've never written 'paid in full' before. I had to look up how it's spelled.", no: "It says 'one evening, paid in full'. I've never written that on anything. Keep it. There's no copy." },
        { ask: "Be honest. Do you think I'm only after your money?", answers: ["I'm only after your staff discount.", "What money?", "Are you?"], yes: "Ha! There it is. Everybody wants something. I like it when they say so.", no: "Love, I've SEEN your money. I was thinking of you more as a long-term investment." },
        { ask: "If I closed the shop for one day, what would we do?", answers: ["Go to other people's shops and complain.", "Nothing. Sleep.", "You'd never close the shop. It wouldn't be you."], yes: "And leave without buying! Oh, that's FILTHY. Let's do it.", no: "I might. For the right customer. That was a hint, by the way. Hints are free on weekends." },
      ], end: "Know what I've noticed? I've stopped counting the minutes. I count everything. Take me back, and mind the step, it isn't insured." },
    ],
    evening: "We went round the ship and put a price on everything we own. It took four minutes. So we did it again, slower.",
    gifts: {
      loved: "A register bell! DING! That's the sound of my childhood. Well, other people's childhoods. I was working. DING! I'm never going to stop.",
      liked: "For me? What did you pay? ...Oh, they SAW you coming. It's sweet. You're sweet. You were robbed.",
      hated: "Plastic flowers. From MY shop. I sold you these for fifteen, love. They cost me two. I don't know whether to laugh or give you a loan.",
    },
    yes: "Is that a ring or a price? ...It's a ring. What do you want for it? ME? Oh. Oh, that's a terrible deal for you. Yes. Quick, before you read the small print.",
    notYet: "Love, I'd marry you tomorrow. But I swore I'd never marry a customer. Own a shop, any shop, then ask me across a counter, like a professional.",
    vow: "I, Nessa Till, take this man as seen. No returns, no exchanges. And I'm not even keeping the receipt. ...I'm keeping a copy.",
    doubt: "You want a REFUND? On US?",
    goodbye: "Fine. Half of everything, and I'm taking the good spoon. I know what it's worth. I'm the one who priced it.",
    barks: ["I've put a price on the dog. He's not for sale. I just like to know.", "Your nan won't take my money. She's the toughest customer I've ever had.", "I commute. Don't ask how. It's a business expense."],
  },
  vesper: {
    planet: "casino", loves: "chandelier", hates: "flowers",
    clue: "Prefers nerve to manners. Once asked for a small chandelier.",
    wish: "Can't marry a saint. Be a little less good.",
    isRight: (s) => s.good <= 40,
    minds: (good) => good >= 4,
    perk: "He negotiates for you: bounties and cargo pay 35% more.",
    hello: [
      "A private word? Those are usually extra. I'll waive it this once, so that you'll wonder why.",
      "Ah. I was just not thinking about you. I'd been not thinking about you all morning.",
      "Darling. You look like a man with poor judgment. I'm so glad.",
      "Husband. I say it to the mirror as well. The mirror has asked me to stop.",
      "Husband. I've had a chair moved. It faces away from yours. I'd like you to notice the chair.",
      "How brave of you. I've kept nothing of yours, except what I've sold.",
    ],
    chats: [
      { ask: "Tell me, what's the loveliest word you know?", answers: ["“Non-refundable.”", "“Dessert.”", "“Honesty.”"], yes: "Oh, you HAVE been reading our brochures. Say it again, toward the chandelier.", no: "How sweet. I'll have it removed from the building." },
      { ask: "A guest once paid me a compliment. What do you suppose I did with it?", answers: ["You charged him for it.", "You framed it.", "You thanked him."], yes: "Twice! Once for the compliment, and once for the pen.", no: "How innocent. I put it on his tab, dear. Under 'extras'." },
      { ask: "What do you do when nobody's watching?", answers: ["I check who isn't watching.", "I sit down.", "The same as when somebody's watching."], yes: "Splendid. I have an entire wall for that.", no: "Then why own a curtain at all? Everyone needs a curtain." },
      { ask: "I was a waiter once. I dropped a tray on a duke. Guess what I said.", answers: ["“Would sir care for another?”", "“I'm so terribly sorry, sir.”", "“It was the floor's fault.”"], yes: "He TIPPED me. They do, if you never look down. I haven't looked down since.", no: "I said 'compliments of the house', and he tipped me. People will thank you for anything, if you bow." },
    ],
    dates: [
      { questions: [
        { ask: "A window! A real one. We sold ours. May I touch it?", answers: ["That's extra.", "Go ahead, it's only glass.", "Don't smudge it."], yes: "You'd CHARGE me? Oh, I feel quite at home.", no: "It's cold. And there's nothing behind it but MORE. Is this what outside does to people?" },
        { ask: "Your grandmother has asked about my intentions. What shall I tell her?", answers: ["Something expensive.", "The truth.", "That you haven't any."], yes: "I told her my intentions are imported. She gave me a second helping.", no: "I tried that. She said 'hm'. I've faced riots with less in them than that 'hm'." },
        { ask: "Do you know what I first liked about you? Do guess.", answers: ["My balance.", "My eyes.", "My honesty."], yes: "The FIRST thing I noticed! Nine thousand in debt, and you wore it like a medal.", no: "Close. You owed us nine thousand, and you walked in as though we owed YOU." },
      ], end: "I've had evenings that cost more. I can't think of one I'd pay more for. Don't repeat that. I have a reputation, and I polish it daily." },
      { questions: [
        { ask: "I've left my name tag behind. I hardly know who I am. Who am I?", answers: ["Whoever you like. Nobody's keeping a tab.", "Vesper Vale.", "The man who kept my aunt for eleven years."], yes: "'Nobody's keeping a tab.' What a frightening sentence. Say it once more.", no: "Yes, that's on the tag as well, in smaller print. I was rather hoping for one evening off." },
        { ask: "A confession. The moustache is real. The accent isn't. Does it matter?", answers: ["I'd like the accent to stay.", "What do you really sound like?", "I knew it."], yes: "So would I. I was born in a place called Mud Lane. The accent got me out. One doesn't dismiss a colleague like that.", no: "Like a man from Mud Lane, dear, which I am. The accent got me out. One doesn't dismiss a colleague like that." },
        { ask: "If you could lock up one evening and never let it leave, which would it be?", answers: ["I'd leave the door open, and see if it stayed.", "This one.", "None of them. I've been to your casino, and I've seen how that ends."], yes: "And it might! Do you know, in all my years I've never once tried that.", no: "I'd have picked one, too, once. Lately I wonder what happens if one simply leaves the door open." },
      ], end: "I should go. I'm told it's what people do. ...I notice that I'm not going. How very unprofessional." },
    ],
    evening: "We watched the stars go by. I gave two of them a poor review. You laughed at both.",
    gifts: {
      loved: "A small chandelier! I asked for one once, and everyone thought I was joking. I don't joke about chandeliers. So somebody WAS listening.",
      liked: "How thoughtful. I'll keep it on my desk, facing outward, so that people have to ask.",
      hated: "Plastic flowers. How brave. I'll put them where they'll get the light they deserve.",
    },
    yes: "On one knee? In THOSE trousers? ...I've written ten thousand contracts, and I never wanted to be in one. Yes. There's no small print. I looked. I'm terrified.",
    notYet: "You GLOW, dear. I can see my own conscience by it, and I'd hoped the two of us would never meet. Be a little worse, and ask me again.",
    vow: "I, Vesper Vale, do solemnly swear. I've never solemnly anything. I find that I mean it. How extraordinary. Nobody write that down.",
    doubt: "You'd like to check out? Nobody's ever checked out on ME.",
    goodbye: "I see. I'll take half, and the last word. Goodbye. No, that one was yours. THIS is the last word.",
    barks: ["I've offered your grandmother a partnership. She offered me a mop.", "Married! To a man with ONE window. My mother would faint, if I'd invented her better.", "I've put a mint on your pillow. No charge. I feel ill."],
  },
  doc: {
    planet: "overtime", loves: "xray", hates: "chocolates",
    clue: "Curious rather than careful. Collects X-rays.",
    wish: "Wants to have patched you up at least once.",
    isRight: (s) => s.scars >= 1,
    minds: () => false,
    perk: "She keeps an eye on you, and sometimes gives it back: +30 health.",
    hello: [
      "Is this medical? No? Oh! Then I don't know how to stand. Is this how people stand?",
      "You're here, and you're not even limping! Did you just come to... see me? With your EYES?",
      "There's my favorite ribcage! And the rest of you! I've told all my patients. The awake ones.",
      "Husband! Sit down, say 'ah'. There's no reason. I just like it when you say 'ah'.",
      "I'm cross with you. I've looked it up, and there's no operation for it.",
      "I'll still stitch you up. I just won't hum while I do it.",
    ],
    chats: [
      { ask: "Quick question. How many bones do you think you have?", answers: ["Counting the new ones?", "Two hundred and six.", "Why? What did you do?"], yes: "EXACTLY! Everyone forgets the new ones. You're at two hundred and eight, and a spoon.", no: "That's what the books would say. I like to leave room for surprises." },
      { ask: "If I found something interesting in you, would you want to know?", answers: ["Only if I can name it.", "I suppose so.", "No. Never. Please don't look."], yes: "It's YOURS, of course you can name it! I've been calling it Gerald.", no: "Then forget I asked. And try not to hum near it." },
      { ask: "I took the doctor's exam eleven times. Guess what I learned.", answers: ["Where they keep the exam.", "Medicine?", "That it's never too late to give up?"], yes: "Third drawer down! The lock's a formality. So is the exam, it turns out.", no: "How to hold a pen for eleven hours. That's most of surgery, really." },
      { ask: "What's the nicest thing anyone's ever said while you were unconscious?", answers: ["“Ooh, what's THIS?”", "I was unconscious.", "“Is he paying cash?”"], yes: "That was ME! You heard me! Oh, that's lovely. Medically it's awful, but it's lovely.", no: "I always say something nice, just in case. Last week I told a man he had elegant knees." },
    ],
    dates: [
      { questions: [
        { ask: "Dinner, and nobody's hurt! What do we do with our hands?", answers: ["We could hold them.", "Eat something?", "Wash them, I hope?"], yes: "Each other's? With nothing WRONG with them? ...Oh. Yours is warm. That's normal. I think that's normal.", no: "Practical! I was going to suggest juggling. I've got the... no, let's eat." },
        { ask: "Your nan's stew just moved. I'd like to keep some. Is that rude?", answers: ["I'll get you a jar.", "You'd better ask her first.", "It's only a bubble."], yes: "A JAR. Nobody's ever just brought me a jar. They always ask what it's for.", no: "I brought a jar, in any case. I always bring a jar. You never know, at a dinner." },
        { ask: "When you wake up in my clinic, what's the first thing you think?", answers: ["“Good. It's her.”", "“Ow.”", "“How much is this going to cost me?”"], yes: "Oh. People usually count their fingers first. I'll have to sit down. Medically.", no: "That's most people. One man said 'not again'. I think that was you, too." },
      ], end: "That's the best evening I've had with everyone awake. Walk me back? If you faint on the way, I know someone." },
      { questions: [
        { ask: "I have to tell you something. I'm not really a doctor.", answers: ["I know. You're better company.", "WHAT?", "Then I'd like my money back, please."], yes: "You KNEW? And you kept falling over near me? That's the most romantic thing anyone's ever survived.", no: "It says 'Maybe' on the SIGN! It isn't a name! Well, it is now. I've signed too many things." },
        { ask: "Would you like to hear your heart? I've brought the thing.", answers: ["Yours first.", "All right.", "Is it optional?"], yes: "Mine? Nobody's ever... it's going very fast. I think that's you. I'll write down that it's you.", no: "Boom. Boom. Clonk. Boom. The clonk's one of mine, I put it in on a Tuesday. It sounds happy." },
        { ask: "What if one day I can't fix you?", answers: ["Then you'll have to keep me broken.", "You always do.", "Then I'll find a proper doctor."], yes: "I could do that. I've had no training in it at all, and I could do that.", no: "I'd keep trying. I've never finished a course in my life, but I'd finish that one." },
      ], end: "I'm prescribing another one of these. Twice a week, with food. That's real medicine. I think. It FEELS real." },
    ],
    evening: "We played 'guess the X-ray'. I won. You were the X-ray.",
    gifts: {
      loved: "Somebody's X-RAY! In a FRAME! Look at that ELBOW! It's going over the bed. Which bed? All of them.",
      liked: "A present! And it isn't even wriggling!",
      hated: "Chocolates? Do you know what these do to my patients? They CHEER THEM UP. I'll have nobody left!",
    },
    yes: "A ring! I only ever take them OFF people, when the finger's gone purple! Yes! Yes. Oh, is this what a pulse is FOR?",
    notYet: "But you've never even fallen over for me! I haven't put a single thing back in you! Get knocked out, just once, and ask me when you wake up.",
    vow: "I promise to look after you in sickness and in health. Mostly in sickness, it's where I'm strongest. In health, you'll have to show me what people do.",
    doubt: "You want to take us apart? I don't know how to put us back. There's no diagram.",
    goodbye: "All right. It'll hurt for a while, and then it'll itch. I'm taking half the credits, and the jar.",
    barks: ["Your nan lets me stir. She stands very close when I stir.", "I've labeled everyone's bunk by blood type. Guess whose is 'soup'!", "The dog's in perfect health. I'm almost sure it's a dog."],
  },
  ferris: {
    planet: "casino", loves: "form27", hates: "chandelier",
    clue: "Kind to people who can wait. Has been out of form 27 for years.",
    wish: "Can't marry a scoundrel. Be a little less wicked.",
    isRight: (s) => s.good >= -45,
    minds: (good) => good <= -2,
    perk: "He's filled in your customs forms. All of them, forever. Customs won't stop you again.",
    hello: [
      "You're not in the queue. You're... beside the queue. On purpose?",
      "I've put out a second chair. It isn't for anyone. It's for you.",
      "I've started taking lunch breaks. I had to look up what they're for. They're for this.",
      "Husband. I've updated all the forms. There's a box for it. In thirty years I'd never noticed the box.",
      "I've started a file on us. I don't want to finish it. Please don't make me finish it.",
      "Your file is closed. I've kept it on the desk, not in the drawer. It means nothing. It's about space.",
    ],
    chats: [
      { ask: "You took a number. Hardly anyone does. Which is it?", answers: ["Four million and three. I can wait.", "Is it my turn?", "I threw it away. It was only a bit of paper."], yes: "'I can wait.' Thirty years at this desk, and nobody has ever said that and meant it.", no: "It's nobody's turn. That's what the numbers are for." },
      { ask: "I cut my sandwich into four parts. What do you suppose happens to the third?", answers: ["You save it.", "You eat it.", "Somebody steals it."], yes: "For the afternoon. So that there's something IN the afternoon. I've never told anyone about the third part.", no: "I save it for the afternoon. So that there's something in the afternoon." },
      { ask: "Which do you like better, a stamp or a signature?", answers: ["A stamp. You know where you are with a stamp.", "A signature. It's more personal.", "Does it matter, as long as it's quick?"], yes: "You do. You know exactly where you are. And the date.", no: "I see. I'll file that under 'differences'. It's a thick file, but I'm fond of it." },
      { ask: "There's a bell on this desk. In thirty years I've rung it once. Guess why.", answers: ["To hear what it sounds like.", "It was closing time.", "Somebody pushed in."], yes: "It was a quiet evening. It's a B flat. I've hummed it ever since.", no: "I wanted to know what it sounds like. It's a B flat. I thought about it for a week." },
    ],
    dates: [
      { questions: [
        { ask: "I've never left the desk before. I've brought a smaller desk, in case. Was that necessary?", answers: ["Put it by the window.", "Probably not.", "You brought a DESK? To DINNER?"], yes: "By the window. Facing the stars. I'd like it noted that this is a good place for a desk.", no: "It folds. I'm told that other people feel this way about coats." },
        { ask: "All those lights out there. Is somebody keeping a list?", answers: ["Not yet.", "I doubt it.", "Who'd want to?"], yes: "'Not yet.' ...One. Two. Three. Would you mind terribly if I didn't talk for a while?", no: "Somebody ought to. I'd start on the left." },
        { ask: "Your grandmother asked if I was hungry. She didn't give me a form. How do I answer?", answers: ["Say yes. She'll fill in the rest.", "Just say yes.", "Ask her for a form."], yes: "She did fill in the rest. There were dumplings in the rest.", no: "I said 'pending', and she gave me dumplings. It's a remarkably efficient system." },
      ], end: "It's four minutes past nine. I'm usually asleep at nine. I'd like to apply for another evening like this. There's no form for it. I looked." },
      { questions: [
        { ask: "I feel as if I've been promoted. Is that something one says?", answers: ["Say it again, and I'll stamp it.", "It's a nice thing to say.", "Not really, no. Not where I'm from."], yes: "You've brought a stamp. You BROUGHT a stamp. It says 'APPROVED'. I need to look out of the window for a moment.", no: "I've put it in the minutes. We could strike it. I'd rather not." },
        { ask: "You've come to my desk more often than anyone, and you've never checked out. Why?", answers: ["The service is good.", "I kept forgetting.", "The queue doesn't move."], yes: "It isn't. It's terrible. There was a survey. ...Thank you.", no: "I had three theories. I'd ranked them. I put the nicest one last, so that I wouldn't get used to it." },
        { ask: "Everyone I've ever met was on their way out. That's the job. Are you?", answers: ["No. I've lost my ticket.", "Not today.", "Isn't everybody, in the end?"], yes: "Then I can't process you. I'm afraid you'll have to stay. Rules are rules. I'm very fond of rules.", no: "I see. Well, the desk is open late tonight. It's never been open late. I've only just decided it." },
      ], end: "I've kept the third part of my sandwich. Here. It's for you. I'd usually want a receipt. I don't want a receipt." },
    ],
    evening: "We sat. Neither of us was next. I'd forgotten it could be like that.",
    gifts: {
      loved: "Form 27. A real one. Do you know what this is? With this, I can order MORE of them. I'm going to put it somewhere safe, and then I'm going to go and look at it.",
      liked: "That's very kind. I'll enter it under 'gifts, received'. It's a short column. It's a column now.",
      hated: "It's a chandelier. I don't have a ceiling. I have a desk. Where would I FILE it?",
    },
    yes: "There's a form for this. I've had it filled in since the second sandwich. All but the date. ...Would you hold the pen with me? My hand isn't quite regulation.",
    notYet: "I'd have to write 'good character' on the form. I've never put anything false on a form. Be a little better, would you? I'll keep the pen warm.",
    vow: "I've waited thirty years at a desk. I thought it was for the next customer. I'd like to go off duty now, please. With you.",
    doubt: "You'd like to check out. I see. I'm obliged to ask whether you're sure.",
    goodbye: "Sign here. And here. Half goes to me, it's standard. I'm sorry, I can't read this line. There's something in my eye. It's you, leaving.",
    barks: ["I've given the bunks numbers. Now serving: ours.", "Your grandmother stamps the bread. I've never felt so understood.", "The stars are up to four thousand and twelve. I'm on the left side."],
  },
};
export const SUITOR_IDS = Object.keys(SUITORS) as SuitorId[];
export const isSuitor = (id: unknown): id is SuitorId => typeof id === "string" && id in SUITORS;
export const isGift = (id: unknown): id is GiftId => typeof id === "string" && id in GIFTS;

/** Things that happen between two people, as conversations report them. */
export type LoveEvent =
  | `heart ${SuitorId} chat ${0 | 1 | 2}` | `heart ${SuitorId} answer ${0 | 1 | 2}` | `heart ${SuitorId} give ${GiftId}`
  | `heart ${SuitorId} date` | `heart ${SuitorId} home` | `heart ${SuitorId} engaged` | `heart ${SuitorId} married` | `heart ${SuitorId} split`;

const hearts = (who: SuitorId) => (s: StoryState) => s.love.note(who);

/** The line where everything between the two of you starts. */
function hub(who: SuitorId): Choice[] {
  return [
    { text: "Ask me something.", to: `${who} chat`, if: (s) => s.love.canChat(who) },
    { text: "I brought you something.", to: `${who} gifts`, if: (s) => s.love.canGive(who) },
    { text: "Have dinner with me. On my ship.", to: `${who} invited`, if: (s) => s.love.canDate(who) && !s.love.isMarried(who) },
    { text: "Let's spend the evening together.", to: `${who} dinner`, if: (s) => s.love.canDate(who) && s.love.isMarried(who) },
    { text: "Will you marry me?", to: `${who} proposal`, if: (s) => s.love.canPropose(who) },
    { text: "This isn't working.", to: `${who} doubt`, if: (s) => s.love.isMarried(who) },
    { text: "Just saying hello.", to: null },
  ];
}

/** A question, both reactions, and what comes after. The answers are shuffled, the same way every time. */
function ask(key: string, who: SuitorId, q: Question, event: "chat" | "answer", turn: number, next: string | null): [string, Line][] {
  const choices = q.answers.map((text, i): Choice => ({ text, to: `${key} ${i === 0 ? "yes" : "no"}`, event: `heart ${who} ${event} ${i as 0 | 1 | 2}` }));
  const t = turn % 3;
  return [
    [key, { who, text: q.ask, choices: [...choices.slice(t), ...choices.slice(0, t)], note: hearts(who) }],
    [`${key} yes`, { who, text: q.yes, to: next, note: hearts(who) }],
    [`${key} no`, { who, text: q.no, to: next, note: hearts(who) }],
  ];
}

const buyGift = (id: GiftId): Choice => ({ text: GIFTS[id].name, to: `got ${id}`, gift: id });

export const LOVE_LINES: Record<string, Line> = {
  "nessa presents": { who: "nessa", text: "A present! Is it for anyone I know? Don't answer. I'll find out by lunch.", choices: [buyGift("flowers"), buyGift("chocolates"), buyGift("form27"), { text: "On second thought, no.", to: "nessa bye" }] },
  "odette presents": { who: "odette", text: "A gift from the gift shop! Finally, somebody who can read. What sort of someone is it for?", choices: [buyGift("bell"), buyGift("xray"), buyGift("chandelier"), buyGift("ring"), { text: "On second thought, no.", to: "odette bye" }] },
  ...Object.fromEntries(GIFT_IDS.map((id): [string, Line] => [`got ${id}`, { who: GIFTS[id].shop, text: GIFTS[id].thanks, to: null }])),
  ...Object.fromEntries(SUITOR_IDS.flatMap((who, n): [string, Line][] => {
    const p = SUITORS[who];
    return [
      ...p.hello.map((text, i): [string, Line] => [`${who} heart ${i}`, { who, text, choices: hub(who), note: hearts(who) }]),
      ...p.chats.flatMap((q, i) => ask(`${who} chat ${i}`, who, q, "chat", n + i * 2 + 1, null)),
      [`${who} gifts`, { who, text: "For me?", note: hearts(who), choices: [
        ...GIFT_IDS.filter((g) => g !== "ring").map((g): Choice => ({ text: GIFTS[g].name, to: `${who} gift ${reactionTo(who, g)}`, event: `heart ${who} give ${g}`, if: (s) => (s.love.gifts[g] ?? 0) > 0 })),
        { text: "It's for later.", to: null },
      ] }],
      ...(["loved", "liked", "hated"] as const).map((r): [string, Line] => [`${who} gift ${r}`, { who, text: p.gifts[r], to: null, note: hearts(who) }]),
      [`${who} dinner`, { who: "you", text: "Somebody should warn Nan.", to: null, event: `heart ${who} date` }],
      ...p.dates.flatMap(({ questions, end }, d): [string, Line][] => [
        ...questions.flatMap((q, i) => ask(`${who} date${d} ${i}`, who, q, "answer", n + d + i * 2, i + 1 < questions.length ? `${who} date${d} ${i + 1}` : `${who} date${d} end`)),
        [`${who} date${d} end`, { who, text: end, to: null, event: `heart ${who} home` }],
      ]),
      [`${who} evening`, { who, text: p.evening, to: null, event: `heart ${who} home`, note: hearts(who) }],
      [`${who} yes`, { who, text: p.yes, to: null, event: `heart ${who} engaged` }],
      [`${who} not yet`, { who, text: p.notYet, to: null, note: hearts(who) }],
      [`${who} wedding`, { who: "nan", text: "Everybody stand up straight. I've married eleven couples, and I've a stew on. Do you, love, take this one, quirks and all?", choices: [
        { text: "I do.", to: `${who} vow`, tone: "good" },
        { text: "What quirks?", to: `${who} quirks`, tone: "funny" },
      ] }],
      [`${who} quirks`, { who: "nan", text: "You'll find out. That's what the 'I do' is for. I'll take that as a yes.", to: `${who} vow` }],
      [`${who} vow`, { who, text: p.vow, to: `${who} wed` }],
      [`${who} wed`, { who: "nan", text: "Then you're married, in orbit, by a cook. Kiss, or shake hands, I'm turning round to see to the stew. ...It's the onions. Don't look at me. It's the ONIONS.", to: null, event: `heart ${who} married` }],
      [`${who} doubt`, { who, text: p.doubt, choices: [
        { text: "No. Forget I said anything.", to: null, tone: "good" },
        { text: "Yes. I'm sorry. It's over.", to: `${who} goodbye`, event: `heart ${who} split` },
      ] }],
      [`${who} goodbye`, { who, text: p.goodbye, to: null }],
    ];
  })),
};

export function reactionTo(who: SuitorId, gift: GiftId): Reaction {
  return gift === SUITORS[who].loves ? "loved" : gift === SUITORS[who].hates ? "hated" : "liked";
}

/** Lines that depend on how things stand. */
export const LOVE_VARIANTS: Record<string, (s: StoryState) => string> = Object.fromEntries(SUITOR_IDS.flatMap((who): [string, (s: StoryState) => string][] => [
  [`${who} heart`, (s) => `${who} heart ${s.love.mood(who)}`],
  [`${who} chat`, (s) => `${who} chat ${s.love.nextChat(who)}`],
  // Everything she has to say at dinner is about the times she put you back together.
  [`${who} invited`, (s) => (who === "doc" && s.scars === 0 ? "doc not yet" : `${who} dinner`)],
  [`${who} proposal`, (s) => (SUITORS[who].isRight(s) ? `${who} yes` : `${who} not yet`)],
]));

/** For someone's ordinary hello: a way to talk about something else. */
export const heartChoice = (who: SuitorId, text = "Got a minute? Just the two of us."): Choice => ({ text, to: `${who} heart`, if: (s) => s.love.isOpen(who) });
/** For a shopkeeper. */
export const presentChoice = (shop: "nessa" | "odette"): Choice => ({ text: "A present for someone.", to: `${shop} presents`, if: (s) => s.work.isOpen("overtime") });
