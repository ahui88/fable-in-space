// ─────────────────────────────────────────────────────────────────────────────
// DIRECTOR — runs the quest on stage.
//
// story.ts knows the rules (what happens after what). The director makes it happen in
// the world: opens the gate, sends in the robots, points the camera, starts the music,
// and lets the town look the way your choices made it.
// ─────────────────────────────────────────────────────────────────────────────

import type { ChaseCamera } from "../camera/chaseCamera";
import type { CombatWorld } from "../combat/combatWorld";
import type { HeroFighter } from "../combat/heroFighter";
import { SCAR_NEWS, SCARS } from "../config/looks";
import {
  ENDINGS, FINALES, INTRO, OBJECTIVES, openingLine, PEOPLE, QUEST_NAME, YARD_FIGHTS,
  type Deed, type PersonId, type Place, type Stage,
} from "../config/storyData";
import type { EmoteClip } from "../config/heroAnimData";
import { Color3, Vector3, type Scene } from "../core/babylon";
import type { Input } from "../core/input";
import type { Sounds } from "../fx/sounds";
import type { Hero } from "../hero/hero";
import type { PeopleModels } from "../people/peopleModels";
import { Townsperson } from "../people/townsperson";
import { DialogueBox } from "../ui/dialogueBox";
import type { StoryHud, StoryInfo } from "../ui/storyHud";
import type { Town } from "../world/miningTown";
import { Conversation } from "./conversation";
import type { StoryState } from "./story";
import { traits, type Transformation } from "./transformation";
import { LOOK_BARKS } from "../config/transformData";

const UNION_PAINT = new Color3(1, 0.72, 0.25);
const EMOTES: { clip: EmoteClip; kind: keyof (typeof PEOPLE)["pip"]["emotes"]; seconds: number; opinion: number }[] = [
  { clip: "Nod", kind: "nod", seconds: 1.4, opinion: 1 },
  { clip: "Dance", kind: "dance", seconds: 4, opinion: 1 },
  { clip: "Zombie", kind: "mock", seconds: 2.6, opinion: -1 },
  { clip: "Punch", kind: "threaten", seconds: 1.2, opinion: -2 },
];
const TALK_DISTANCE = 2.9;

export interface Stage3D {
  scene: Scene;
  town: Town;
  hero: Hero;
  fighter: HeroFighter;
  world: CombatWorld;
  cam: ChaseCamera;
  input: Input;
  sounds: Sounds;
  hud: StoryHud;
  people: PeopleModels;
  isTouch: () => boolean;
  save: () => void;
  body: () => Transformation;
}

export class Director {
  readonly folk = new Map<PersonId, Townsperson>();
  readonly box: DialogueBox;
  private talkingTo: PersonId | null = null;
  private fightsLeft = 0;
  private isPracticing = false;
  private untilBark = 6;
  private cards: (() => void)[] = [];
  private isCardOpen = false;
  private cardShownAt = 0;
  private walked = 0;
  private lastFeet = new Vector3();
  private sinceFight = Infinity;
  private emoteCooldown = 0;
  private startled = 0;
  private parcelSpeaksIn = -1;
  /** Seconds since anyone got hurt: then the last robots are hard to find. */
  private sinceContact = 0;
  private lastFoeHealth = 0;
  private lessons = new Set<string>();

  constructor(private readonly s: Stage3D, readonly story: StoryState) {
    for (const id of Object.keys(PEOPLE) as PersonId[]) this.folk.set(id, new Townsperson(id, s.scene, s.people, s.town.people[id]));
    this.box = new DialogueBox(story, (pitch) => s.sounds.mumble(pitch), () => s.sounds.play("click"), (who) => this.onLine(who));
    // A click on a card also takes the mouse back, if Esc or another window had let go of it.
    s.hud.listenForCard(() => {
      s.input.capture();
      this.nextCard();
    });
    story.onDeed = (d) => this.deedDone(d);
    story.onStage = (stage) => this.stageReached(stage);
    s.fighter.health.setMax(100 + story.extraHealth);
    s.hero.placeAt(story.stage === "deliver" && story.scars === 0 ? s.town.spawnPoint : new Vector3(0, 1.2, -6), 0);
    for (const scar of SCARS.slice(0, story.scars)) s.hero.model.addScar(scar);
    this.dressTown();
    if (story.stage === "choose" && !story.heardParcel) this.parcelSpeaksIn = 2;
    s.sounds.music.play(this.townMood);
  }

  // ── Every tick ────────────────────────────────────────────────────────────

  tick(dt: number): void {
    const { hero, fighter, world, town, input } = this.s;
    this.sinceFight = world.isFighting ? 0 : this.sinceFight + dt;
    const isBusy = fighter.pose.action !== null || hero.isAiming;
    if (isBusy) this.sinceBusy = 0;
    else this.sinceBusy += dt;
    hero.isCalm = !world.isFighting && this.sinceBusy > 3 && !(town.isInYard(hero.feet) && this.sinceFight < 6);
    this.emoteCooldown = Math.max(0, this.emoteCooldown - dt);
    this.startled = Math.max(0, this.startled - dt);
    this.steps(dt);
    if (world.isFighting) this.watchFight(dt);
    if (this.isBusyTalking) return;

    if (input.wasPressedThisTick("interact")) this.use();
    ([1, 2, 3, 4] as const).forEach((n) => input.wasPressedThisTick(`emote${n}`) && this.emote(n - 1));
    if (fighter.blade.phase === "active" && this.startled === 0) this.startle();

    const { stage } = this.story;
    if ((stage === "yard" || stage === "finale") && !world.isFighting && this.fightsLeft === 0 && !fighter.isDown && town.isInYard(hero.feet)) this.beginFights();
    if (this.parcelSpeaksIn > 0 && !fighter.isDown) {
      this.parcelSpeaksIn -= dt;
      if (this.parcelSpeaksIn <= 0) {
        this.story.heardParcel = true;
        this.talk(null, "parcel hello");
      }
    }
  }
  private sinceBusy = 10;

  /** Every frame, also while someone talks. */
  frame(dt: number): void {
    const { hero, hud, sounds, world } = this.s;
    for (const p of this.folk.values()) p.update(dt, hero.position);
    this.box.update(dt);
    sounds.music.play(world.isFighting ? "fight" : this.townMood);
    this.untilBark -= dt;
    if (this.untilBark <= 0 && !this.isBusyTalking && !world.isFighting) {
      this.untilBark = 5 + Math.random() * 6;
      const near = [...this.folk.values()].filter((p) => Vector3.Distance(p.at, hero.position) < 9 && !hud.isSaying(p.id));
      const who = near[Math.floor(Math.random() * near.length)];
      if (who) this.say(who, this.remark(who.id) ?? who.bark(this.endingInTown));
    }
  }

  /** Now and then people comment on what you've become. */
  private remark(who: PersonId): string | null {
    const { story } = this;
    if (this.s.fighter.isDown || story.stage === "finale" || story.stage === "wrapup") return null; // not now
    // Who has been made to smile only has one thing to say.
    if (this.endingInTown === "company" && !["pip", "nessa", "gus", "doc"].includes(who)) return null;
    const seen = traits(this.s.body()).filter((t) => t === "evil" || (story.opinions[who] ?? 0) >= 0);
    if (seen.length === 0 || Math.random() > 0.4) return null;
    const lines = LOOK_BARKS[seen[Math.floor(Math.random() * seen.length)]];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  /** Hides people who stand between the hero and this place. null: everyone is back. */
  clearView(from: Vector3 | null): void {
    const { position } = this.s.hero;
    for (const p of this.folk.values()) p.show(!from || distanceToLine(p.at, position, from) > 0.6);
  }

  get isBusyTalking(): boolean {
    return this.box.isOpen || this.isCardOpen;
  }

  get info(): StoryInfo {
    const { hero, world, isTouch, input } = this.s;
    const { story } = this;
    const here = hero.position;
    const key = input.bindings.label("interact");
    const use = this.usable();
    return {
      quest: QUEST_NAME,
      objective: OBJECTIVES[story.stage].text,
      credits: story.credits,
      title: story.title,
      good: story.good,
      use: use && !isTouch() ? `${key}   ${use.words}` : "",
      marks: world.isFighting ? this.lostFoes : this.targets().map((at) => ({ at: at.add(new Vector3(0, 2.5, 0)), meters: Math.hypot(at.x - here.x, at.z - here.z) })).filter((m) => m.meters > 3.5),
      hidden: this.isBusyTalking,
    };
  }

  /** What the button would do right now. */
  usable(): { words: string; act: () => void } | null {
    const { hero, world, fighter, town } = this.s;
    if (world.isFighting || fighter.isDown || this.isBusyTalking) return null;
    let best: Townsperson | null = null;
    let nearest = TALK_DISTANCE;
    for (const p of this.folk.values()) {
      const d = Math.hypot(p.at.x - hero.feet.x, p.at.z - hero.feet.z);
      if (d < nearest) [best, nearest] = [p, d];
    }
    if (best) {
      const { id } = best;
      return { words: `Talk to ${PEOPLE[id].name}`, act: () => this.meet(id) };
    }
    if (this.story.stage === "done" && town.isInYard(hero.feet)) return { words: `Ring for security (fight ${world.wave + 1})`, act: () => this.practice() };
    return null;
  }

  // ── Talking ───────────────────────────────────────────────────────────────

  use(): void {
    this.usable()?.act();
  }

  private meet(id: PersonId): void {
    const line = openingLine(id, this.story);
    const p = this.folk.get(id) as Townsperson;
    if (line === null) return this.say(p, p.bark(this.endingInTown));
    this.talk(id, line);
  }

  private talk(id: PersonId | null, line: string): void {
    const { hero, input, isTouch } = this.s;
    this.talkingTo = id;
    this.say(null, "");
    if (id) {
      const p = this.folk.get(id) as Townsperson;
      p.isTalking = true;
      hero.lookYaw = Math.atan2(p.at.x - hero.feet.x, p.at.z - hero.feet.z);
    }
    input.listen((code) => this.box.key(code, input.bindings.codes("interact")));
    this.box.open(new Conversation(line, this.story), isTouch() ? "tap to go on" : `${input.bindings.label("interact")} or click`);
  }

  /** The camera looks at whoever speaks. */
  private onLine(who: string | null): void {
    const { cam, input, save, fighter, hero } = this.s;
    if (who === null) {
      cam.setShot(null);
      hero.lookYaw = null;
      for (const p of this.folk.values()) p.isTalking = false;
      this.talkingTo = null;
      input.listen(null);
      fighter.health.setMax(100 + this.story.extraHealth);
      this.showParcel();
      save();
      if (this.cards.length > 0) this.cards.shift()?.();
      return;
    }
    const h = hero.feet;
    const p = this.talkingTo && this.folk.get(this.talkingTo);
    if (who === "parcel" && this.endingInTown) {
      // It's on the office roof now.
      cam.setShot({ from: new Vector3(1.5, 5.4, 1.5), to: new Vector3(8.6, 6.9, 5) });
      return;
    }
    if (who === "parcel" || !p) {
      // From behind: that's where the parcel sits.
      const yaw = cam.yaw + 0.5;
      const away = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const from = h.add(away.scale(-2.1)).add(new Vector3(0, 1.75, 0));
      cam.setShot({ from, to: h.add(new Vector3(0, 1.3, 0)).add(new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).scale(0.35)) });
      return;
    }
    const toward = new Vector3(p.at.x - h.x, 0, p.at.z - h.z).normalize();
    const right = new Vector3(toward.z, 0, -toward.x);
    // Past the hero's shoulder, close to them, with their face above the box.
    cam.setShot({ from: p.at.add(toward.scale(-1.75)).add(right.scale(0.75)).add(new Vector3(0, 1.62, 0)), to: p.at.add(new Vector3(0, 1.27, 0)) });
  }

  private say(who: Townsperson | null, words: string): void {
    if (who && words) this.s.hud.say(who.id, words, who.bubbleSpot);
  }

  // ── Gestures ──────────────────────────────────────────────────────────────

  emote(n: number): void {
    const { hero, world } = this.s;
    const e = EMOTES[n];
    if (!e || this.emoteCooldown > 0 || world.isFighting || this.isBusyTalking || hero.state !== "grounded") return;
    this.emoteCooldown = 1.2;
    hero.gesture(e.clip, e.seconds);
    const near = [...this.folk.values()].filter((p) => Vector3.Distance(p.at, hero.feet) < 6).sort((a, b) => Vector3.Distance(a.at, hero.feet) - Vector3.Distance(b.at, hero.feet));
    near.slice(0, 3).forEach((p, i) => setTimeout(() => {
      if (this.isBusyTalking) return;
      const smiling = this.endingInTown === "company" && ["dot", "tilly", "marl", "bo"].includes(p.id);
      this.say(p, smiling ? p.bark("company") : PEOPLE[p.id].emotes[e.kind]);
      p.react(e.kind === "threaten" ? "Hurt" : e.kind === "dance" ? "Dance" : e.kind === "nod" ? "Nod" : "ShakeHead");
      const once = `${p.id} ${e.kind}`;
      if (this.story.gestured.has(once)) return; // nobody can be nodded into friendship
      this.story.gestured.add(once);
      this.story.changeOpinion(p.id, e.opinion);
      if (e.kind === "threaten" && i === 0) this.story.deed("scaredSomeone");
    }, 450 + i * 500));
  }

  /** Swinging a blade next to people is rude. */
  private startle(): void {
    const { hero } = this.s;
    for (const p of this.folk.values()) {
      if (Vector3.Distance(p.at, hero.feet) > 2.6) continue;
      this.startled = 4;
      p.react("Hurt");
      this.say(p, ["Oi! Watch it!", "That's my FACE!", "Put that away!", "We have a process for violence!"][Math.floor(Math.random() * 4)]);
      this.story.changeOpinion(p.id, -1);
      this.story.deed("scaredSomeone");
      return;
    }
  }

  // ── Fighting ──────────────────────────────────────────────────────────────

  private get fights() {
    const { stage, ending } = this.story;
    return stage === "yard" ? YARD_FIGHTS : stage === "finale" && ending ? FINALES[ending] : [];
  }

  private beginFights(): void {
    this.fightsLeft = this.fights.length;
    this.sinceContact = 0;
    this.closeGate(true);
    this.nextFight();
  }

  private nextFight(): void {
    const { world } = this.s;
    const list = this.fights;
    const f = list[list.length - this.fightsLeft];
    this.s.fighter.health.refill(); // catch your breath: every fight starts fresh
    world.startFight(f.robots, f.title, f.detail, () => {
      this.fightsLeft--;
      if (this.fightsLeft > 0) {
        this.nextFight();
        return;
      }
      this.closeGate(false);
      const wasYard = this.story.stage === "yard";
      this.story.wonFight();
      if (wasYard) this.parcelSpeaksIn = 2;
    }, "union" in f && f.union ? UNION_PAINT : undefined);
  }

  /** Shows what to do at the moment it matters, once each. And points to robots nobody has seen for a while. */
  private watchFight(dt: number): void {
    const { world, hud, input, isTouch } = this.s;
    const b = input.bindings;
    const teach = (id: string, words: string) => {
      if (this.lessons.has(id)) return;
      this.lessons.add(id);
      hud.hint(words, 7);
    };
    if (this.story.stage === "yard" || this.story.stage === "finale") {
      for (const e of world.enemies) {
        const { attack, state } = e.brain;
        if (e.kind === "shield") teach("shield", isTouch() ? "That one has a shield: hold BLADE for a heavy swing, or get behind it" : `That one has a shield: keep holding ${b.label("attack").toLowerCase()} for a heavy swing, or get behind it`);
        if (state === "windup" && attack?.canParry && attack.reach > 0) teach("red", isTouch() ? "Red eyes: tap PARRY just before it hits!" : `Red eyes: press ${b.label("parry")} just before it hits!`);
        if (state === "windup" && attack && !attack.canParry) teach("purple", isTouch() ? "Purple eyes: DODGE, you can't parry that!" : `Purple eyes: get away with ${b.label("dodge")}, you can't parry that!`);
      }
    }
    const health = world.enemies.reduce((sum, e) => sum + e.health.current, 0) + this.s.fighter.health.current;
    this.sinceContact = Math.abs(health - this.lastFoeHealth) > 0.5 ? 0 : this.sinceContact + dt;
    this.lastFoeHealth = health;
  }

  private get lostFoes(): StoryInfo["marks"] {
    const { world, hero } = this.s;
    if (this.sinceContact < 7 || world.foesLeft > 2) return [];
    return world.enemies.map((e) => ({ at: e.center.add(new Vector3(0, 1, 0)), meters: Vector3.Distance(e.position, hero.position) }));
  }

  /** Losing twice earns you something, too. */
  private consolation(): void {
    const { hud, fighter } = this.s;
    if (this.story.scars === 2 && !this.story.items.has("lunch")) {
      this.story.items.add("lunch");
      fighter.health.setMax(100 + this.story.extraHealth);
      setTimeout(() => hud.toast("Dr. Maybe feels sorry for you", "She packed you a Motivational Lunch: +15 health. Don't ask.", "#6fe0a8"), 1500);
    }
  }

  private practice(): void {
    const { world, sounds } = this.s;
    this.isPracticing = true;
    this.closeGate(true);
    world.startNextWave();
    world.onCleared = () => {
      world.wave++;
      this.isPracticing = false;
      this.closeGate(false);
      this.s.hud.toast("Security beaten", "You could always ring again.");
      sounds.play("coins");
      this.story.credits += 15;
      this.s.save();
    };
  }

  private closeGate(closed: boolean): void {
    this.s.town.setGate(!closed);
    this.s.sounds.play("gate");
  }

  /** The hero wakes up at the clinic, slightly improved. */
  wakeUp(): void {
    const { hero, world, town, hud, save } = this.s;
    world.clearWave();
    this.fightsLeft = 0;
    this.isPracticing = false;
    this.box.close(); // whoever was talking has stopped
    const bill = this.story.knockedOut();
    const scar = SCARS[this.story.scars - 1];
    if (scar) hero.model.addScar(scar);
    town.setGate(this.gateIsOpen);
    hero.placeAt(town.clinic.at, town.clinic.yaw);
    this.s.cam.yaw = town.clinic.yaw;
    hud.toast("Walk-It-Off Clinic", `${scar ? SCAR_NEWS[scar] : "Dr. Maybe has run out of spare parts. She gave you a sticker."} The bill: ${bill} credits.`, "#ff6a5a");
    this.consolation();
    save();
  }

  // ── The story moves on ────────────────────────────────────────────────────

  private stageReached(stage: Stage): void {
    const { hud, sounds } = this.s;
    sounds.play("quest");
    hud.toast(stage === "done" ? "Quest complete" : "New objective", OBJECTIVES[stage].text);
    this.dressTown();
    if (stage === "done" && this.story.ending) {
      const end = ENDINGS[this.story.ending];
      this.cards.push(() => this.showCards([[end.title, end.text]]));
    }
    if (stage === "yard") hud.hint(this.fightHint, 10);
    this.s.save();
  }

  private get fightHint(): string {
    const b = this.s.input.bindings;
    if (this.s.isTouch()) return "BLADE to swing. AIM, then FIRE, to shoot. WELL throws a Gravity Well";
    return `${b.label("attack")}: blade · hold ${b.label("aim").toLowerCase()}: aim and shoot · ${b.label("dodge")}: dodge · ${b.label("power1")}: Gravity Well`;
  }

  private deedDone(d: Deed): void {
    const { hud, sounds } = this.s;
    const parts: string[] = [];
    if (d.good) parts.push(d.good > 0 ? `+${d.good} good` : `+${-d.good} wicked`);
    if (d.miners) parts.push(`miners ${d.miners > 0 ? "+" : "−"}${Math.abs(d.miners)}`);
    if (d.company) parts.push(`company ${d.company > 0 ? "+" : "−"}${Math.abs(d.company)}`);
    if (d.credits) parts.push(`${d.credits > 0 ? "+" : "−"}${Math.abs(d.credits)} credits`);
    if (d.renown) parts.push(`+${d.renown} renown`);
    hud.toast(d.title, parts.join(" · "), (d.good ?? 0) > 0 ? "#6fe0a8" : (d.good ?? 0) < 0 ? "#ff5a4a" : "#ffb866");
    if (Math.abs(d.good ?? 0) >= 10) sounds.play((d.good ?? 0) > 0 ? "deedGood" : "deedEvil");
    else if ((d.credits ?? 0) > 0) sounds.play("coins");
  }

  private get endingInTown() {
    const { stage, ending } = this.story;
    return stage === "wrapup" || stage === "done" ? ending : null;
  }

  private get townMood() {
    return this.endingInTown === "company" ? "smiling" : "calm";
  }

  private get gateIsOpen(): boolean {
    return this.story.stage !== "deliver" && this.story.stage !== "listen";
  }

  /** The town as your choices made it. */
  private dressTown(): void {
    const { town } = this.s;
    const ending = this.endingInTown;
    town.show("strike", ending === null || ending === "both");
    town.show("won", ending === "miners");
    town.show("smiling", ending === "company");
    town.show("joking", ending === "both");
    if (!this.s.world.isFighting) town.setGate(this.gateIsOpen);
    for (const id of ["dot", "tilly", "marl", "bo"] as const) this.folk.get(id)?.smile(ending === "company");
    this.showParcel();
  }

  private showParcel(): void {
    this.s.hero.model.wear("parcel", ["deliver", "listen", "yard", "choose"].includes(this.story.stage));
  }

  private targets(): Vector3[] {
    const { stage, ending } = this.story;
    let places: Place[] = OBJECTIVES[stage].at;
    if (stage === "wrapup") places = ending === "miners" ? ["dot"] : ending === "company" ? ["pip"] : ["dot", "pip"];
    return places.map((p) => (p === "gate" ? this.s.town.gateSpot : (this.folk.get(p) as Townsperson).at));
  }

  // ── Cards: a page of text before we go on ─────────────────────────────────

  intro(): void {
    this.showCards(INTRO.map((text) => ["", text] as [string, string]), () => {
      const { input, isTouch, hud } = this.s;
      const b = input.bindings;
      hud.hint(isTouch() ? "Left thumb to walk, right thumb to look around. Follow the orange marker" : `${b.label("moveForward")} ${b.label("moveLeft")} ${b.label("moveBack")} ${b.label("moveRight")} to walk, mouse to look, ${b.label("sprint")} to run. Follow the orange marker`, 12);
    });
  }

  private showCards(pages: [string, string][], then: () => void = () => {}): void {
    const { hud, input, isTouch } = this.s;
    const [page, ...rest] = pages;
    this.isCardOpen = true;
    this.cardShownAt = performance.now();
    this.afterCard = () => {
      if (rest.length > 0) return this.showCards(rest, then);
      this.isCardOpen = false;
      hud.closeCard();
      input.listen(null);
      then();
    };
    hud.card(page[0], page[1], isTouch() ? "Tap to go on" : "Click or press any key");
    input.listen(() => this.nextCard());
  }
  private afterCard: (() => void) | null = null;

  private nextCard(): void {
    if (!this.isCardOpen || performance.now() - this.cardShownAt < 350) return; // not the same click twice
    const go = this.afterCard;
    this.afterCard = null;
    this.s.sounds.play("click");
    go?.();
  }

  private steps(dt: number): void {
    const { hero, sounds } = this.s;
    if (hero.state === "grounded") this.walked += Math.hypot(hero.feet.x - this.lastFeet.x, hero.feet.z - this.lastFeet.z);
    this.lastFeet.copyFrom(hero.feet);
    if (this.walked > (hero.isSprinting ? 2.6 : 2.1)) {
      this.walked = 0;
      if (dt > 0) sounds.play("step");
    }
  }

  /** Did the player leave something half done? For tests and for the pause screen. */
  get isInFight(): boolean {
    return this.fightsLeft > 0 || this.isPracticing;
  }
}

/** Seen from above: how far a place is from the line between two others. */
function distanceToLine(p: Vector3, a: Vector3, b: Vector3): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}
