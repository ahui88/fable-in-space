// ─────────────────────────────────────────────────────────────────────────────
// DIRECTOR — runs the quest on stage.
//
// story.ts knows the rules (what happens after what). The director makes it happen in
// the world: opens the gate, sends in the robots, points the camera, starts the music,
// and lets the town look the way your choices made it.
// ─────────────────────────────────────────────────────────────────────────────

import { FLOORS, type AmbienceId } from "../config/ambienceData";
import { callVisitors } from "../real/robots";
import { gunOf, type GunId } from "../config/gunData";
import { gunKeys } from "../core/bindings";
import type { Cinema } from "./cinema";
import { CASINO_AT } from "../world/casino";
import { OFFICE_AT } from "../world/headOffice";
import type { ChaseCamera, Shot } from "../camera/chaseCamera";
import type { CombatWorld } from "../combat/combatWorld";
import type { HeroFighter } from "../combat/heroFighter";
import { SCAR_NEWS, SCARS } from "../config/looks";
import {
  deskLine, ENDINGS, FINALES, houseLine, INTRO, OBJECTIVES, openingLine, PEOPLE, QUEST_NAME, YARD_FIGHTS,
  type Deed, type Fight, type PersonId, type PlaceId, type PlanetId, type Stage, type StoryEvent, VOICES,
} from "../config/storyData";
import {
  CASINO_PEOPLE, HOUSE_CARDS, HOUSE_FINALES, HOUSE_RULES, PIT_FIGHTS, SLOT_PRICE, TRIP_NAME, TRIP_OBJECTIVES, type TripStage,
} from "../config/casinoData";
import { BOUNTIES, boxLine, CARGO, PRICE_LEVELS, SHOPS, type ShopId } from "../config/workData";
import { CREDITS, epilogue, FINAL_NAME, FINAL_OBJECTIVES, OFFICE_PEOPLE, REVIEW_FIGHTS, CHAIR_FIGHTS, type FinalStage } from "../config/officeData";
import { ENCOUNTERS, REFITS, type EncounterId } from "../config/flightData";
import { FAME_AT, FAME_NEWS, statueOn } from "../config/fameData";
import { SUITORS, type SuitorId } from "../config/loveData";
import type { LoveNews } from "./love";
import { Statue } from "../world/statue";
import { CREW, DOG_NAME, isCrewId, PETS, PETS_EVIL, type CrewId } from "../config/crewData";
import { MEAL, MEALS, SLEEP } from "../config/homeData";
import type { EmoteClip } from "../config/heroAnimData";
import { Color3, Vector3, type Mesh, type Scene, Ray } from "../core/babylon";
import type { Input } from "../core/input";
import { LAYER, WorldRays } from "../core/physics";
import type { Effects } from "../fx/effects";
import type { Sounds } from "../fx/sounds";
import type { Hero } from "../hero/hero";
import type { PeopleModels } from "../people/peopleModels";
import { Dog, SMELLS } from "../people/dog";
import { Figure } from "../people/crowd";
import { Bystander, Townsperson, type Mood } from "../people/townsperson";
import { DialogueBox } from "../ui/dialogueBox";
import type { StoryHud, StoryInfo } from "../ui/storyHud";
import { jobWords } from "../ui/workBook";
import type { Casino } from "../world/casino";
import { CustomsDrone } from "../world/customsDrone";
import type { Place, Places, ShipCondition, Spot, Usable } from "../world/place";
import type { Feeling } from "../config/faceData";
import { feelingsOf } from "../config/feelingData";
import { nextSpot, PAINT_NEWS, PAINT_SPOTS, PAINT_PEOPLE, PAINT_QUEST, paintObjective, type PaintSpot } from "../config/paintData";
import { isPainted, type PaintedPlace } from "../world/paintedPlanet";
import { Performer } from "../people/performer";
import { Conversation } from "./conversation";
import { CARGO_FINDS, type StoryState } from "./story";
import { gossipHere } from "./gossip";
import { traits, type Transformation } from "./transformation";
import { LOOK_BARKS } from "../config/transformData";

const PAINT = { union: new Color3(1, 0.72, 0.25), luggage: new Color3(0.36, 0.78, 0.86), gold: new Color3(1, 0.78, 0.3) };
/** Coming out of the ship. */
const WELCOME: Record<PlanetId, [string, string]> = { overtime: ["Overtime", "A Consolidated Everything community."], casino: ["The Golden Exit", "Every door leads further in."], office: ["Head Office", "Please have your reason ready."], painted: ["Still Life", "Oil on planet. Unsigned."] };
const CLINICS: Record<PlaceId, string> = { overtime: "Walk-It-Off Clinic", casino: "Walk-It-Off Clinic, West Branch", office: "Walk-It-Off Clinic, Corporate Partner", painted: "Walk-It-Off Clinic, in watercolor", ship: "Nan's sofa" };
const PLANET_NAMES: Record<PlanetId, string> = { overtime: "Overtime", casino: "the Golden Exit", office: "Head Office", painted: "Still Life" };
/** Seconds the wheel in the Pit takes to pick a rule. */
const WHEEL_TIME = 1.9;
/** And seconds to read it, before the robots come. */
const READING_TIME = 1.3;
const EMOTES: { clip: EmoteClip; kind: keyof (typeof PEOPLE)["pip"]["emotes"]; seconds: number; opinion: number }[] = [
  { clip: "Nod", kind: "nod", seconds: 1.4, opinion: 1 },
  { clip: "Dance", kind: "dance", seconds: 4, opinion: 1 },
  { clip: "Zombie", kind: "mock", seconds: 2.6, opinion: -1 },
  { clip: "Punch", kind: "threaten", seconds: 1.2, opinion: -2 },
];
const TALK_DISTANCE = 2.9;

export interface Stage3D {
  scene: Scene;
  places: Places;
  hero: Hero;
  fighter: HeroFighter;
  world: CombatWorld;
  cam: ChaseCamera;
  input: Input;
  sounds: Sounds;
  fx: Effects;
  hud: StoryHud;
  people: PeopleModels;
  isTouch: () => boolean;
  save: () => void;
  /** The flight is over: back to walking. */
  landed: () => void;
  body: () => Transformation;
  /** The hero's body and clothes, and the people's opinion of them, are up to date. */
  showBody: () => void;
  openPanel: (panel: PanelName) => void;
  /** Take the ship into a fight. */
  startFlight: (id: EncounterId, done: (won: boolean, wave: number) => void) => void;
}

/** Screens that something in the world can open. */
export type PanelName = "map" | "mirror" | "board" | "bar" | "mine" | "garage";

/** What the use button would do. */
export interface Use {
  words: string;
  /** The same in one word, for the button on a phone. */
  short: string;
  act: () => void;
}

/**
 * A picture of someone's face, with the hands still in it and room for the words below.
 * @param yaw where the camera stands, seen from them
 * @param side how far it steps to the side: 1 is over one shoulder, -1 over the other
 */
function portrait(p: Townsperson, yaw: number, side: number): Shot {
  const [x, z] = [Math.sin(yaw), Math.cos(yaw)];
  const up = p.faceHeight;
  return { from: p.at.add(new Vector3(x * 1.45 + z * 0.55 * side, up - 0.03, z * 1.45 - x * 0.55 * side)), to: p.at.add(new Vector3(0, up - 0.23, 0)), fov: 0.68 };
}

/** In the order of the tricks they teach. */
const TRY = ["kevins", "gary", "bouncer", "pit boss", "employee", "committee"] as const;

export class Director {
  /** Everyone who is where you are. */
  readonly folk = new Map<PersonId, Townsperson>();
  readonly dog: Dog;
  /** Everyone you've met so far, wherever they are now. */
  private everyone = new Map<PersonId, Townsperson>();
  crowd: Bystander[] | null = null;
  private statue: Statue;
  /** Who came to dinner, and is standing by the window. */
  private guest: SuitorId | null = null;
  /** What happens once this conversation is over. */
  private afterTalk: (() => void) | null = null;
  /** Where you were before dinner. */
  private cameFrom: { id: PlaceId; at: Spot } | null = null;
  /** Out for the evening. Nothing is saved until you're back, so a reload starts it over. */
  isOut = false;
  private fame = 0;
  private customs: CustomsDrone;
  private customsTalk = false;
  private isMoving = false;
  private nearSmell: string | null = null;
  private rays: WorldRays;
  private wheelLeft = 0;
  private lastRule = -1;
  readonly box: DialogueBox;
  private talkingTo: PersonId | null = null;
  private fightsLeft = 0;
  private isPracticing = false;
  private untilBark = 6;
  private cards: (() => void)[] = [];
  private isCardOpen = false;
  private cardShownAt = 0;
  private walked = 0;
  /** Set by the game: are you in one of the town's houses? */
  isIndoors: () => boolean = () => false;
  private get air(): AmbienceId {
    return this.place.id === "overtime" ? "town" : this.place.id;
  }
  private lastFeet = new Vector3();
  private sinceFight = Infinity;
  private emoteCooldown = 0;
  private wasFighting = false;
  private startled = 0;
  /** The parcel or the House is about to speak up. */
  private voiceIn = -1;
  /** Seconds since anyone got hurt: then the last robots are hard to find. */
  private sinceContact = 0;
  private lastFoeHealth = 0;
  private lessons = new Set<string>();

  constructor(private readonly s: Stage3D, readonly story: StoryState) {
    this.rays = new WorldRays(s.scene);
    this.customs = new CustomsDrone(s.scene);
    this.statue = new Statue(s.scene, s.places.lighting.shadows, s.people);
    this.fame = this.fameNow;
    this.dog = new Dog(s.scene, s.places.lighting.shadows);
    this.box = new DialogueBox(story, (pitch) => this.speaker || s.sounds.mumble(pitch), () => s.sounds.play("click"), (who, line) => this.onLine(who, line), (tone) => this.hears(tone));
    // A click on a card also takes the mouse back, if Esc or another window had let go of it.
    s.hud.listenForCard(() => {
      s.input.capture();
      this.nextCard();
    });
    story.onDeed = (d) => this.deedDone(d);
    story.onStage = (stage) => this.stageReached(stage);
    story.onTrip = (stage) => this.tripReached(stage);
    story.onFinal = (stage) => this.finalReached(stage);
    story.onSky = (what) => this.sky(what);
    story.onJoin = (who) => this.joined(who);
    story.onPaint = (spot) => this.painted(spot);
    story.onWork = (what, credits) => this.workDone(what, credits);
    story.love.onNews = (what, who, credits) => this.loveNews(what, who, credits);
    story.onGun = (id) => this.gunArrived(id);
    story.onMeal = (meal) => {
      s.sounds.play("quest");
      s.hud.toast(`${MEALS[meal].name}: ${MEALS[meal].effect}`, `${MEALS[meal].joke} It lasts until your next knockout.`, "#ffb866");
      this.comfort();
    };
    s.world.onPractice = (p) => s.hud.toast(`${p.damage} damage in ${p.hits} hits`, `${p.perSecond === null ? "" : `${p.perSecond} a second. `}The hardest one: ${p.best}. The dummy says thank you.`, "#6fd8ff", "practice");
    this.comfort();
    s.fighter.health.setMax(100 + story.extraHealth);
    for (const scar of SCARS.slice(0, story.scars)) s.hero.model.addScar(scar);
    const id = story.aboard ? "ship" : story.planet;
    this.arrive(id, id !== "overtime" ? undefined : { at: story.stage === "deliver" && story.scars === 0 ? new Vector3(0, 1.2, -27.6) : new Vector3(0, 1.2, -6), yaw: 0 });
  }

  /** Somebody without a body wants to speak up: the parcel, the House, or customs. */
  private get voiceLine(): string | null {
    const { stage, trip, heardParcel, heardHouse, work } = this.story;
    if (work.customsWaits) return "customs hello";
    if (this.place.id === "casino") return trip === "choose" && !heardHouse ? "house hello" : null;
    return stage === "choose" && !heardParcel ? "parcel hello" : null; // the parcel is on your back, wherever you go
  }

  // ── Places ────────────────────────────────────────────────────────────────

  get place(): Place {
    return this.s.places.here;
  }

  /** The hero is somewhere else, from one moment to the next. */
  private arrive(id: PlaceId, at?: Spot): void {
    const { places, world, hero, cam, sounds } = this.s;
    this.s.hud.hush();
    const place = places.enter(id);
    this.condition = this.story.fleet.condition;
    this.ready = place.renew?.(this.condition) ?? null;
    this.story.aboard = id === "ship";
    if (id !== "ship") {
      this.story.planet = id;
      this.story.hasLanded = true;
    }
    world.setLevel(place);
    callVisitors(id);
    this.fightsLeft = 0;
    this.wheelLeft = 0;
    this.isPracticing = false;
    const spot = at ?? place.door;
    hero.placeAt(spot.at, spot.yaw);
    places.lighting.follow(hero.position);
    cam.jump(spot.yaw);
    this.cast();
    this.dressPlace();
    this.dog.come(hero.feet, spot.yaw);
    this.untilBark = 2.5;
    this.voiceIn = this.voiceLine ? 2 : -1;
    sounds.music.play(this.mood);
  }

  /** Still loading, if anything: the rooms of the ship. */
  private ready: Promise<unknown> | null = null;
  private condition: ShipCondition = 1;

  /** After the workbench: enough improvements, and the whole ship looks newer. */
  refit(): void {
    const { condition } = this.story.fleet;
    const { renew } = this.place;
    if (condition === this.condition || !renew) return;
    const news = REFITS[condition], before = this.condition;
    this.condition = condition;
    void renew(condition).then((worked) => {
      if (!worked) this.condition = before; // the next visit to the workbench tries again
      else if (news && this.place.id === "ship" && this.condition === condition) this.s.hud.toast(news.title, news.text, "#8fd0ff");
    });
  }

  /** For playtests: be somewhere else at once, whatever was going on. Never in the middle of a curtain or a flight. */
  jump(to: PlaceId | "boss"): boolean {
    const { hud, input, hero, cam, world, fighter, save } = this.s;
    if (this.isMoving || fighter.isDown) return false;
    this.cinema?.stop();
    this.afterTalk = this.afterCard = this.heading = this.guest = null;
    this.cards = [];
    this.isCardOpen = this.isOut = this.customsTalk = false;
    this.box.close();
    hud.closeCard();
    input.listen(null);
    world.clearWave();
    if (to === "boss") {
      const { story } = this;
      story.stage = "done";
      story.ending ??= "miners";
      story.trip = "done";
      story.house ??= "open";
      story.verdict = "close";
      story.final = "finale";
    }
    this.arrive(to === "boss" ? "office" : to);
    if (to === "boss") {
      hero.placeAt(this.place.gateSpot.add(new Vector3(0, 0, 2)), 0);
      cam.jump(0);
      this.closeGate(true);
      this.sinceContact = 0;
      this.fightsLeft = 1; // straight to the last round
      this.nextFight();
    }
    fighter.health.refill();
    save();
    return true;
  }

  /** For the preview: the next of the six bounties with a trick, right now, for no pay and no consequences. */
  tryBounty(): void {
    const { world, fighter, hero, cam, hud, sounds } = this.s;
    if (this.isMoving || this.isBusyTalking || fighter.isDown || this.place.id === "ship" || this.isPracticing || (this.fightsLeft > 0 && world.isFighting && !this.isTrying)) return;
    const id = TRY[this.tried++ % TRY.length];
    const b = id === "pit boss" ? null : BOUNTIES[id];
    const planet = b?.planet ?? "casino";
    if (this.place.id !== planet && !this.jump(planet)) return void this.tried--;
    world.clearWave();
    this.isTrying = true;
    hero.placeAt(this.place.gateSpot.add(new Vector3(0, 0, 3)), 0);
    cam.jump(0);
    fighter.health.refill();
    this.sinceContact = 0;
    this.fightsLeft = 1;
    this.closeGate(true);
    const name = b?.name ?? "The Pit Boss";
    world.startFight(b?.robots ?? ["boss"], name.toUpperCase(), b?.wanted ?? "Nothing gets past his belly. Everything gets on his nerves.", () => {
      this.fightsLeft = 0;
      this.isTrying = false;
      this.closeGate(false);
      hud.toast(`${name}: done`, "That was for practice. Press K for the next one.", "#ffd166");
      sounds.play("coins");
    }, b ? Color3.FromHexString(b.paint) : undefined, name, null, b ? { name, mod: b.mod, all: "all" in b } : null, b ? undefined : "toad");
  }
  private isTrying = false;
  private tried = 0;

  /** Puts people where they live. */
  private cast(): void {
    const { scene, people } = this.s;
    const { place, story } = this;
    this.folk.clear();
    for (const [id, home] of Object.entries(place.people) as [PersonId, Spot][]) {
      const isCrew = isCrewId(id) && story.crew.has(id);
      // Whoever you marry lives on the ship and still goes to work. They commute.
      if (this.guest && id !== "nan" && id !== this.guest) continue; // the others have found something to do
      if (place.id === "ship" ? !isCrew && id !== "nan" && id !== story.love.spouse && id !== this.guest : isCrew) continue;
      const spot = id === this.guest && place.dinner ? place.dinner.guest : home;
      let p = this.everyone.get(id);
      if (p) p.moveTo(spot);
      else this.everyone.set(id, (p = new Townsperson(id, scene, people, spot)));
      this.folk.set(id, p);
    }
    for (const [id, p] of this.everyone) if (!this.folk.has(id)) p.moveTo(null);
    if (place.id === "casino") this.crowd ??= (place as Casino).crowd.map((x) => new Bystander(people, x.id, x.look, x, x.dances));
  }

  /** Somebody's spot has changed: go there. */
  resettle(id: PersonId): void {
    const spot = this.place.people[id];
    if (spot) this.folk.get(id)?.moveTo(spot);
  }

  /** Through a door, or across the galaxy. */
  private travel(title: string, text: string, isFlight: boolean, go: () => void, then: () => void = () => {}): void {
    const { hud, input, save } = this.s;
    if (this.isMoving) return;
    this.isMoving = true;
    input.listen(() => {});
    void hud.curtain(title, text, isFlight, () => {
      this.ready = null;
      go();
      this.s.showBody();
      const end = () => {
        this.isMoving = false;
        input.listen(null);
        save();
      };
      if (!this.ready) return end();
      return this.rooms(this.ready).then(end);
    }).then(then);
  }

  /** Waits for the ship's rooms, but not forever. */
  private rooms(ready: Promise<unknown>): Promise<unknown> {
    return Promise.race([ready, new Promise((done) => setTimeout(done, 40000))]);
  }

  /** The game goes on aboard: nobody should see the furniture before the ship. */
  wakeAboard(): void {
    const { ready } = this;
    if (ready) void this.s.hud.curtain("The Second Notice", "Home, sweet home. Mind the crates.", false, () => this.rooms(ready), true);
  }

  board(): void {
    this.s.sounds.play("door");
    this.travel("The Second Notice", "Home, sweet home. Mind the crates.", false, () => this.arrive("ship"));
  }

  stepOut(): void {
    this.s.sounds.play("door");
    const { planet } = this.story;
    const [name, words] = WELCOME[planet];
    this.travel(name, planet === "painted" && this.story.art.end === "signed" ? "Oil on planet. Signed." : words, false, () => this.arrive(planet));
  }

  /** For tests: nobody out there. */
  quiet = false;
  private heading: { to: PlanetId; met: EncounterId } | null = null;

  /** From the map. Somebody may be waiting on the way. */
  fly(to: PlanetId): void {
    if (to === this.story.planet) return;
    const isFirst = !this.story.fleet.hasMet;
    const met = this.quiet ? null : this.story.fleet.meet(Math.random(), to);
    if (!met) return this.goTo(to);
    this.heading = { to, met };
    this.s.sounds.play("danger");
    this.talk("nan", isFirst && met === "repo" ? "sky first" : `sky ${met}`);
  }

  /** You've decided what to do about them. */
  private sky(what: "fight" | "pay"): void {
    const h = this.heading;
    if (!h) return;
    this.heading = null;
    if (what === "pay") this.story.fleet.payToll(h.met);
    this.afterTalk = () => (what === "pay" ? this.goTo(h.to) : this.dogfight(h.met, h.to));
  }

  lookForTrouble(): void {
    this.dogfight("patrol", null);
  }

  /** @param to where you were going, null if you only went out for this */
  private dogfight(id: EncounterId, to: PlanetId | null): void {
    const { hud, startFlight } = this.s;
    this.s.sounds.play("engine");
    this.isMoving = true;
    void hud.curtain(ENCOUNTERS[id].title, ENCOUNTERS[id].detail, true, () => {
      this.sleep(true);
      startFlight(id, (won, wave) => {
        void hud.curtain(won ? "All clear" : "Towed", won ? "Bits of paper drift past the window." : "A small tug with a big smile has got you on a hook.", false, () => {
          this.sleep(false);
          this.s.landed();
          this.isMoving = false;
          this.s.input.listen(null);
          const { fleet } = this.story;
          if (won) hud.toast(`${ENCOUNTERS[id].title.charAt(0)}${ENCOUNTERS[id].title.slice(1).toLowerCase()}: seen off`, `+${fleet.won(id)} credits. They'd left their wallets in the envelopes.`, "#ffd166");
          else {
            const before = fleet.extraHull;
            const bill = fleet.lost(id, wave);
            if (fleet.extraHull > before) hud.toast("Nan has been welding", `+${fleet.extraHull} hull. It's the oven door. Don't ask what's for dinner.`, "#8ff0a4");
            hud.toast("Towed home", id === "blockade" && fleet.reached > 0 ? `${bill ? `The bill: ${bill} credits. ` : ""}What you've shot down stays down. Try the workbench at the back.` : bill ? `The bill: ${bill} credits. The workbench at the back can make the ship tougher.` : "Pip has disputed the bill. The workbench at the back can make the ship tougher.", "#ff6a5a");
          }
          this.s.save();
        }).then(() => {
          if (won && to) this.goTo(to);
        });
      });
    });
  }

  /** While we're out in the ship, nobody needs to stand around in it. */
  private sleep(on: boolean): void {
    const { places, hero } = this.s;
    if (on) places.sleep();
    else places.enter(this.place.id);
    hero.model.root.setEnabled(!on);
    for (const p of this.folk.values()) p.show(!on);
    this.dog.show(!on);
  }

  private goTo(to: PlanetId): void {
    this.s.sounds.play("engine");
    const jokes = ["Estimated arrival: eventually.", "Nan has put the good plates away.", "The engine light is on. It's always on. It's more of a lamp.", "Please keep your arms, legs and dog inside the vehicle."];
    this.travel(`Flying to ${PLANET_NAMES[to]}`, jokes[Math.floor(Math.random() * jokes.length)], true, () => {
      const found = this.story.fly(to);
      this.dressPlace();
      if (found) this.s.hud.toast("Tilly found something", `+${CARGO_FINDS} credits, from the cargo bay. Whose were they? Yours, now.`, "#ffd166");
    });
  }

  // ── Every tick ────────────────────────────────────────────────────────────

  tick(dt: number): void {
    const { hero, fighter, world, input, cam } = this.s;
    const { place } = this;
    this.sinceFight = world.isFighting ? 0 : this.sinceFight + dt;
    const isBusy = fighter.pose.action !== null || hero.isAiming;
    if (isBusy) this.sinceBusy = 0;
    else this.sinceBusy += dt;
    hero.isCalm = !world.isFighting && this.sinceBusy > 3 && !(place.isInYard(hero.feet) && this.sinceFight < 6);
    this.emoteCooldown = Math.max(0, this.emoteCooldown - dt);
    this.seatView();
    if (this.wasFighting && !this.s.world.isFighting && this.fightsLeft === 0 && this.story.rested) {
      this.story.rested = false;
      this.comfort();
    }
    this.wasFighting = this.s.world.isFighting;
    this.startled = Math.max(0, this.startled - dt);
    this.steps(dt);
    this.stayAboard();
    if (world.isFighting) this.watchFight(dt);
    if (this.wheelLeft > 0 && !fighter.isDown) {
      const before = this.wheelLeft;
      this.wheelLeft -= dt;
      if (before > READING_TIME && this.wheelLeft <= READING_TIME) this.showRule();
      if (this.wheelLeft <= 0) this.wheelStopped();
    }
    if (this.isBusyTalking) return;

    if (input.wasPressedThisTick("interact")) this.use();
    ([1, 2, 3, 4] as const).forEach((n) => input.wasPressedThisTick(`emote${n}`) && this.emote(n - 1));
    if (fighter.blade.phase === "active" && this.startled === 0) this.startle();

    if (this.fights.length > 0 && !world.isFighting && this.fightsLeft === 0 && !fighter.isDown && place.isInYard(hero.feet)) this.beginFights();
    else if (this.bountyHere && !world.isFighting && this.fightsLeft === 0 && !fighter.isDown && place.isInYard(hero.feet)) this.beginBounty();
    if (this.voiceIn > 0 && !fighter.isDown) {
      this.voiceIn -= dt;
      if (this.voiceIn <= 0) {
        const line = this.voiceLine;
        const { job } = this.story.work;
        if (line === "customs hello" && job?.kind === "cargo") {
          this.customsTalk = true;
          this.customs.come(hero.feet, cam.yaw);
          hero.lookYaw = cam.yaw;
        }
        if (line === "house hello") this.story.heardHouse = true;
        if (line === "parcel hello") this.story.heardParcel = true;
        if (line) this.talk(null, line);
      }
    }
  }
  private sinceBusy = 10;

  /** A safety net: nobody gets lost in space. */
  private stayAboard(): void {
    const { place } = this;
    if (place.id !== "ship") return;
    const { hero, cam } = this.s;
    if (!place.holds || place.holds(hero.feet)) return;
    hero.placeAt(place.door.at, place.door.yaw);
    cam.jump(place.door.yaw);
  }

  /** Every frame, also while someone talks. */
  frame(dt: number): void {
    const { hero, hud, sounds, world } = this.s;
    for (const p of this.folk.values()) p.update(dt, hero.feet, hero.eyes, this.s.cam.at);
    if (this.place.id === "casino") for (const b of this.crowd ?? []) b.update(dt, hero.position);
    this.notice();
    this.walkDog(dt);
    this.passTime(dt);
    this.box.update(dt);
    this.customs.update(dt);
    sounds.ambience(this.air, world.isFighting || this.isBusyTalking || this.isIndoors());
    sounds.music.play(world.isFighting && world.headliner ? "boss" : world.isFighting || this.wheelLeft > 0 ? "fight" : this.mood);
    this.untilBark -= dt;
    if (this.untilBark <= 0 && !this.isBusyTalking && !world.isFighting) {
      this.untilBark = 5 + Math.random() * 6;
      const near = [...this.folk.values()].filter((p) => Vector3.Distance(p.at, hero.position) < 9 && !hud.isSaying(p.id));
      const who = near[Math.floor(Math.random() * near.length)];
      if (who) this.say(who, this.remark(who.id) ?? who.bark(this.moodOf(who.id)));
    }
  }

  /** The clock that brings paydays. It also runs while you work a shift. */
  passTime(dt: number): void {
    const payday = this.story.work.tick(dt);
    if (payday) this.showPayday(payday);
  }

  private showPayday(payday: { rent: number; good: number }): void {
    this.s.hud.toast(`Payday: +${payday.rent} credits`, payday.good > 0 ? "From your shops. People say you're kind. +1 good" : payday.good < 0 ? "From your shops. People say other things. +1 wicked" : "From your shops.", "#ffd166", "payday");
  }

  /** Now and then people comment on what you've become. */
  private remark(who: PersonId): string | null {
    const { story } = this;
    if (who === "moss" && story.final === "done" && Math.random() < 0.3) return "There's a picture of me in some office, they say. Must have been a nice lunch.";
    if (this.s.fighter.isDown || ["finale", "wrapup"].includes(story.stage) || ["finale", "wrapup"].includes(story.trip)) return null; // not now
    // Who has been made to smile only has one thing to say.
    if (this.isSmiling(who)) return null;
    const gossip = gossipHere(this.story.planet, story, who);
    if (gossip.length > 0 && Math.random() < 0.35 && this.place.id !== "ship" && !isCrewId(who)) return gossip[Math.floor(Math.random() * gossip.length)];
    const seen = traits(this.s.body()).filter((t) => t === "evil" || (story.opinions[who] ?? 0) >= 0);
    if (seen.length === 0 || Math.random() > 0.4) return null;
    const lines = LOOK_BARKS[seen[Math.floor(Math.random() * seen.length)]];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  /** The dog follows, finds things, and stays out of fights. */
  private walkDog(dt: number): void {
    const { hero, world, hud, sounds } = this.s;
    const { place, dog, story } = this;
    let smell: Vector3 | null = null;
    let name: string | null = null;
    place.digs.forEach((at, i) => {
      if (story.dug.has(`${place.id} ${i}`) || smell || Math.hypot(at.x - hero.feet.x, at.z - hero.feet.z) > SMELLS) return;
      // Dogs can't smell through houses. (He'd walk through them, too.)
      if (!this.rays.isClear(hero.feet.add(new Vector3(0, 0.6, 0)), at.add(new Vector3(0, 0.6, 0)), LAYER.world)) return;
      [smell, name] = [at, `${place.id} ${i}`];
    });
    const had = dog.hasFound;
    dog.update(dt, { feet: hero.feet, fighting: world.isFighting || this.wheelLeft > 0, smell, safe: place.gateSpot.add(new Vector3(1.5, 0, -6)) });
    if (dog.hasFound && (!had || this.nearSmell !== name)) {
      sounds.play("bark");
      hud.say("dog", "Woof! (Something's buried here.)", dog.bubbleSpot, 4);
    }
    this.nearSmell = name;
  }

  /** Hides people who stand between the hero and this place. null: everyone is back. */
  clearView(from: Vector3 | null): void {
    const { position } = this.s.hero;
    for (const p of this.folk.values()) p.show(!from || distanceToLine(p.at, position, from) > 0.6);
    this.dog.show(!from || distanceToLine(this.dog.at, position, from) > 0.7);
  }

  get isBusyTalking(): boolean {
    return this.box.isOpen || this.isCardOpen || this.isMoving;
  }

  get info(): StoryInfo {
    const { hero, world, isTouch, input } = this.s;
    const { story } = this;
    const here = hero.position;
    const { job } = story.work;
    const isLast = story.trip === "done" && story.final !== "none" && story.final !== "done";
    const side = this.place.id === "painted" ? paintObjective(story.art) : null;
    const main = isLast ? FINAL_OBJECTIVES[story.final] : story.trip === "none" ? OBJECTIVES[story.stage].text : TRIP_OBJECTIVES[story.trip];
    const key = input.bindings.label("interact");
    const use = this.usable();
    return {
      quest: side ? PAINT_QUEST : job ? (job.kind === "bounty" ? "Bounty" : "Cargo") : story.trip === "none" ? QUEST_NAME : isLast ? FINAL_NAME : story.trip === "done" ? "Free time" : TRIP_NAME,
      objective: side ?? (job ? jobWords(job, story) : main),
      also: side ? (job ? `Also: ${jobWords(job, story)}` : "") : job && (story.trip !== "done" || isLast) ? `Also: ${main}` : "",
      fighting: world.isFighting,
      credits: story.credits,
      title: story.title,
      good: story.good,
      use: use && !isTouch() ? `${key}   ${use.words}` : "",
      marks: world.isFighting ? this.lostFoes : this.targets().map((at) => ({ at: at.add(new Vector3(0, 2.5, 0)), meters: Math.hypot(at.x - here.x, at.z - here.z) })).filter((m) => m.meters > 3.5),
      hidden: this.isBusyTalking,
    };
  }

  /** What the button would do right now. */
  usable(): Use | null {
    const { hero, world, fighter } = this.s;
    const { place, dog } = this;
    if (world.isFighting || this.wheelLeft > 0 || fighter.isDown || this.isBusyTalking) return null;
    // Upstairs is far away from downstairs.
    const away = (at: Vector3) => Math.hypot(at.x - hero.feet.x, at.z - hero.feet.z) + (Math.abs(at.y - hero.feet.y) > 1.7 ? 99 : 0);
    let best: Townsperson | null = null;
    let nearest = TALK_DISTANCE;
    for (const p of this.folk.values()) if (away(p.at) < nearest) [best, nearest] = [p, away(p.at)];
    const things = place.usables.filter((u) => away(u.at) < u.reach).sort((a, b) => away(a.at) - away(b.at));
    // Someone two steps away doesn't get in the way of what's right in front of you.
    if (best && !things.some((u) => away(u.at) < nearest - 0.4)) {
      const { id } = best;
      return { words: `Talk to ${PEOPLE[id].name}`, short: "TALK", act: () => this.meet(id) };
    }
    if (dog.hasFound && this.nearSmell && away(dog.at) < 2.6) return { words: "Dig here", short: "DIG", act: () => this.dig(this.nearSmell as string) };
    for (const u of things) {
      const use = this.useOf(u);
      if (use) return use;
    }
    if (this.canPractice && place.isInYard(hero.feet)) {
      const words = place.id === "casino" ? "Spin the wheel" : place.id === "office" ? "Call a meeting" : "Ring for security";
      return { words: `${words} (fight ${world.wave + 1})`, short: place.id === "casino" ? "SPIN" : place.id === "office" ? "MEET" : "RING", act: () => this.practice() };
    }
    if (away(dog.at) < 1.5 && dog.isSitting) return { words: `Pet ${DOG_NAME}`, short: "PET", act: () => this.petDog() };
    return null;
  }

  private useOf(u: Usable): Use | null {
    const { story } = this;
    const { hero } = this.s;
    if (u.id === "ship") return { words: "Board the Second Notice", short: "ENTER", act: () => this.board() };
    if (u.id === "outside") return { words: `Step out: ${PLANET_NAMES[story.planet]}`, short: "LEAVE", act: () => this.stepOut() };
    if (u.id === "map") return { words: "Look at the galaxy map", short: "MAP", act: () => this.s.openPanel("map") };
    if (u.id === "seat") return hero.isSitting ? { words: "Where to?", short: "MAP", act: () => this.s.openPanel("map") } : { words: "Take the pilot's seat", short: "SIT", act: () => this.takeSeat() };
    if (u.id === "stove") return { words: "See what's cooking", short: "EAT", act: () => this.talk(null, "stove") };
    if (u.id === "bunk") return { words: story.work.isTired ? "Sleep until payday" : "Lie down for a minute", short: "SLEEP", act: () => this.sleepIn() };
    if (u.id === "garage") return { words: "Work on the ship", short: "BENCH", act: () => this.s.openPanel("garage") };
    if (u.id === "mirror") return { words: "Look in the mirror", short: "LOOK", act: () => this.s.openPanel("mirror") };
    if (u.id === "board") return { words: "Read the job board", short: "READ", act: () => this.s.openPanel("board") };
    if (u.id === "vein") return { words: "Work a shift at the vein", short: "DIG", act: () => this.s.openPanel("mine") };
    if (u.id === "box") {
      const { job } = story.work;
      return job?.kind === "cargo" ? { words: "Look inside the box", short: "PEEK", act: () => {
        job.peeked = true;
        this.talk(null, boxLine(job.id));
      } } : null;
    }
    if (u.id === "statue") {
      const variant = statueOn(story.planet, story);
      return variant ? { words: "Admire the statue", short: "LOOK", act: () => this.talk(null, `statue ${variant === "company" && story.isFreed ? "freed" : variant}`) } : null;
    }
    if (u.id.startsWith("easel ")) {
      const spot = u.id.slice(6) as PaintSpot;
      return story.art.met && story.art[spot] === null ? { words: "Pick up the brush", short: "PAINT", act: () => this.talk(null, `paint ${spot}`) } : null;
    }
    if (u.id === "slots") return story.credits < SLOT_PRICE ? { words: "Not enough credits to lose", short: "NO", act: () => {} } : { words: `Play the slots (${SLOT_PRICE} credits)`, short: "PLAY", act: () => this.playSlots() };
    if (u.id === "desk") {
      const line = deskLine(story);
      return line ? { words: story.final === "desk" ? "Look at the empty desk" : "Talk to the Company", short: "DESK", act: () => this.talk(null, line) } : null;
    }
    const line = houseLine(story);
    return line ? { words: "Talk to the House", short: "TALK", act: () => this.talk(null, line) } : null;
  }

  private get canPractice(): boolean {
    return this.place.id !== "ship" && this.story.work.isOpen(this.place.id);
  }

  private playSlots(): void {
    const { hud, sounds, fx, hero } = this.s;
    if (this.emoteCooldown > 0) return; // the reels need a moment
    this.emoteCooldown = 1;
    const r = this.story.playSlots(Math.random(), Math.random());
    if (!r) return;
    sounds.play("slots");
    if (r.credits > SLOT_PRICE) {
      sounds.play("coins");
      fx.burst(hero.feet.add(new Vector3(0, 2, 0)), new Color3(1, 0.8, 0.25), r.credits > 20 ? 40 : 12, 5);
    }
    const won = r.credits - SLOT_PRICE;
    hud.toast(`${r.reels}   ${won === 0 ? "±0" : won > 0 ? `+${won}` : `−${-won}`} credits`, r.texts[Math.floor(Math.random() * r.texts.length)], r.credits > SLOT_PRICE ? "#ffd166" : "#b98cff", "slots");
  }

  private dig(name: string): void {
    const { hud, sounds, fx, save } = this.s;
    const find = this.story.dig(name);
    if (!find) return;
    sounds.play("dig");
    fx.burst(this.dog.at.add(new Vector3(0, 0.3, 0)), new Color3(0.6, 0.4, 0.25), 18, 5);
    this.dog.enjoy();
    hud.toast(`${DOG_NAME} dug something up: +${find.credits} credits`, find.text, "#ffd166");
    save();
  }

  private petDog(): void {
    const { hud, sounds, fx, hero } = this.s;
    if (this.emoteCooldown > 0) return;
    this.emoteCooldown = 1.6;
    hero.gesture("Nod", 1.2);
    this.dog.enjoy();
    sounds.play("bark");
    fx.burst(this.dog.at.add(new Vector3(0, 1, 0)), new Color3(1, 0.45, 0.6), 7, 2);
    const lines = this.story.good <= -30 ? PETS_EVIL : PETS;
    hud.say("dog", lines[Math.floor(Math.random() * lines.length)], this.dog.bubbleSpot);
  }

  // ── Talking ───────────────────────────────────────────────────────────────

  use(): void {
    this.usable()?.act();
  }

  private meet(id: PersonId): void {
    const line = openingLine(id, this.story);
    const p = this.folk.get(id) as Townsperson;
    if (line === null) return this.say(p, p.bark(this.moodOf(id)));
    this.talk(id, line);
  }

  private talk(id: PersonId | null, line: string): void {
    const { hero, input, isTouch } = this.s;
    this.talkingTo = id;
    for (const p of this.folk.values()) p.actor.hush();
    this.say(null, "");
    if (id) {
      const p = this.folk.get(id) as Townsperson;
      p.isTalking = true;
      hero.lookYaw = Math.atan2(p.at.x - hero.feet.x, p.at.z - hero.feet.z);
    }
    input.listen((code) => this.box.key(code, input.bindings.codes("interact")));
    this.box.open(new Conversation(line, this.story), isTouch() ? "tap to go on" : input.isPad ? input.bindings.label("jump") : `${input.bindings.label("interact")} or click`);
  }

  /** The hero looks at whoever he talks to, or glances at someone close. */
  private notice(): void {
    const { hero } = this.s;
    const other = this.talkingTo && this.folk.get(this.talkingTo);
    const near = other || [...this.folk.values()].filter((p) => p.isAround && Vector3.DistanceSquared(p.at, hero.feet) < 12).sort((a, b) => Vector3.DistanceSquared(a.at, hero.feet) - Vector3.DistanceSquared(b.at, hero.feet))[0];
    hero.watches = near ? near.head : null;
  }

  /** Whoever has a face, uses it. Voices without a body mumble along with the letters instead (dialogueBox.ts). */
  private speaker: Performer | null = null;
  private perform(who: string | null, line: { key: string; text: string } | null): void {
    const { hero, sounds } = this.s;
    if (this.speaker) {
      this.speaker.hush();
      this.speaker.onSyllable = null;
    }
    this.speaker = null;
    const wait = this.tookIn;
    this.tookIn = 0;
    const p = who && this.folk.get(who as PersonId);
    if (!who || !line) return;
    if (p) {
      p.speak(line.key, line.text, wait);
      this.speaker = p.actor;
    } else if (who === "you") {
      hero.model.actor.say(line.text, feelingsOf(line.key, line.text));
      this.speaker = hero.model.actor;
    } else return;
    const pitch = p ? PEOPLE[p.id].voice : VOICES.you.pitch;
    this.speaker.onSyllable = (tune) => sounds.mumble(pitch * (1 + 0.16 * tune));
  }

  /** You've answered. It shows on their face before they say anything. */
  private hears(tone: "good" | "evil" | "funny" | null): void {
    const p = this.talkingTo && this.folk.get(this.talkingTo);
    if (!p || !tone || this.isSmiling(p.id)) return;
    p.actor.feel(tone === "good" ? "warm" : tone === "evil" ? "shocked" : "puzzled", 0.8);
    this.tookIn = 0.42;
  }
  private tookIn = 0;

  /** The camera looks at whoever speaks. */
  private onLine(who: string | null, line: { key: string; text: string } | null): void {
    this.perform(who, line);

    const { cam, input, save, fighter, hero } = this.s;
    if (who === null) {
      this.untilBark = Math.max(this.untilBark, 3); // nobody has the last word the moment you turn away
      cam.setShot(null);
      hero.lookYaw = null;
      for (const p of this.folk.values()) p.isTalking = false;
      this.talkingTo = null;
      this.customs.leave();
      const { job } = this.story.work;
      // Only now: whoever closes the game in the middle of the talk will meet the drone again.
      if (this.customsTalk && job?.kind === "cargo") job.checked = true;
      this.customsTalk = false;
      input.listen(null);
      fighter.health.setMax(100 + this.story.extraHealth);
      this.showParcel();
      save();
      if (this.cards.length > 0) this.cards.shift()?.();
      if (!this.afterTalk) this.heading = null; // turned back
      const next = this.afterTalk;
      this.afterTalk = null;
      if (next) return next();
      this.dressPlace(); // someone may have drawn on something
      const panel = this.panelAfterTalk;
      this.panelAfterTalk = null;
      if (panel) this.s.openPanel(panel);
      return;
    }
    const h = hero.feet;
    const p = this.talkingTo && this.folk.get(this.talkingTo);
    if (who === "company" || (who === "nan" && this.place.id === "office")) {
      const { gateSpot } = this.place;
      cam.setShot({ from: gateSpot.add(new Vector3(2.6, 3, 11.4)), to: gateSpot.add(new Vector3(0, 2, 19.6)) });
      return;
    }
    if (who === "house") {
      const { gateSpot } = this.place;
      cam.setShot({ from: gateSpot.add(new Vector3(2.4, 2.6, 11)), to: gateSpot.add(new Vector3(0, 3.5, 21)) });
      return;
    }
    if (who === "parcel" && this.endingInTown) {
      // It's on the office roof now.
      cam.setShot({ from: new Vector3(1.5, 5.4, 1.5), to: new Vector3(8.6, 6.9, 5) });
      return;
    }
    if (who === "customs") {
      const at = this.customs.at;
      const [x, z] = [at.x - h.x, at.z - h.z];
      cam.setShot({ from: h.add(new Vector3(-x * 0.75 + z * 0.42, 1.75, -z * 0.75 - x * 0.42)), to: at.add(new Vector3(0, -0.3, 0)) });
      return;
    }
    const statue = who === "you" && !this.talkingTo && this.place.statueSpot?.(statueOn(this.story.planet, this.story) ?? "");
    if (statue) {
      this.showFame(); // whatever you just did to it
      cam.setShot({ from: statue.at.add(new Vector3(-1.9, 0.5, -4.3)), to: statue.at.add(new Vector3(0, 0.75, 0)) });
      return;
    }
    if (who === "nan" && this.guest && this.talkingTo !== "nan") {
      const nan = this.folk.get("nan");
      if (nan) return cam.setShot(portrait(nan, nan.facing, 1));
    }
    if (who === "parcel" || !p) {
      // From behind: that's where the parcel sits.
      const yaw = cam.yaw + 0.5;
      const away = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const from = h.add(away.scale(-2.1)).add(new Vector3(0, 1.75, 0));
      cam.setShot({ from, to: h.add(new Vector3(0, 1.3, 0)).add(new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).scale(0.35)) });
      return;
    }
    // From the hero's side of them, past whichever shoulder has the clearer view.
    const yaw = p.sits ? p.facing : Math.atan2(h.x - p.at.x, h.z - p.at.z);
    const wide = Math.max(1, 1.5 / Math.max(0.8, Math.hypot(h.x - p.at.x, h.z - p.at.z))); // standing close, his head would be in the way
    const shots = [-1, 1, -2.4, 2.4].map((side) => portrait(p, yaw, side * wide));
    cam.setShot(shots.find((s) => this.canSee(s.from, p)) ?? shots[0]);
  }

  /** Nothing between the camera and this face. */
  private canSee(from: Vector3, p: Townsperson): boolean {
    const face = p.at.add(new Vector3(0, p.faceHeight, 0));
    const [away, own] = [face.subtract(from), new Set(p.meshes)];
    const ray = new Ray(from, away.normalizeToNew(), away.length() - 0.2);
    // Behind the camera's own near edge nothing shows, so start there.
    return !this.s.scene.pickWithRay(ray, (m) => m.isEnabled() && m.isVisible && m.visibility > 0.5 && !own.has(m) && !m.skeleton && m.getTotalVertices() > 0)?.hit;
  }

  private say(who: Townsperson | null, words: string, feeling: Feeling | null = null): void {
    if (!who || !words) return;
    this.s.hud.say(who.id, words, who.bubbleSpot);
    who.speak(null, words, 0, feeling);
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
      this.say(p, this.isSmiling(p.id) ? p.bark("company") : PEOPLE[p.id].emotes[e.kind], ({ nod: "warm", dance: "laugh", mock: "annoyed", threaten: p.id === "tilly" || p.id === "pip" ? "worried" : "angry" } as const)[e.kind]);
      p.react(e.kind === "threaten" ? "Hurt" : e.kind === "dance" ? "Dance" : e.kind === "nod" ? "Nod" : "ShakeHead");
      const once = `${p.id} ${e.kind}`;
      if (this.story.gestured.has(once)) return; // nobody can be nodded into friendship
      this.story.gestured.add(once);
      this.story.changeOpinion(p.id, e.opinion);
      if (e.kind === "threaten") this.story.love.hurt(p.id);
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
      this.say(p, ["Oi! Watch it!", "That's my FACE!", "Put that away!", "We have a process for violence!"][Math.floor(Math.random() * 4)], "angry");
      this.story.changeOpinion(p.id, -1);
      this.story.love.hurt(p.id);
      this.story.deed("scaredSomeone");
      return;
    }
  }

  // ── Fighting ──────────────────────────────────────────────────────────────

  /** What the story has in store in the arena here. */
  private get fights(): Fight[] {
    const { stage, ending, trip, house } = this.story;
    if (this.place.id === "overtime") return stage === "yard" ? YARD_FIGHTS : stage === "finale" && ending ? FINALES[ending] : [];
    const { final, verdict } = this.story;
    if (this.place.id === "office") return final === "review" ? REVIEW_FIGHTS : final === "finale" && verdict ? CHAIR_FIGHTS[verdict] : [];
    if (this.place.id === "casino") return trip === "pit" ? PIT_FIGHTS : trip === "finale" && house ? HOUSE_FINALES[house] : [];
    return [];
  }

  // ── Home ──────────────────────────────────────────────────────────────────

  /** What Nan's cooking and a night's sleep do in a fight. */
  private comfort(): void {
    const { meal, rested } = this.story;
    Object.assign(this.s.fighter.comfort, { blade: meal === "chili" ? MEAL.blade : 1, well: meal === "tea" ? MEAL.well : 1, xp: rested ? SLEEP.xp : 1 });
  }

  private sleepIn(): void {
    const { hud, fighter, hero, cam, save } = this.s;
    const { story, place } = this;
    const isTired = story.work.isTired;
    let payday: ReturnType<typeof story.work.sleep> = null;
    this.travel(isTired ? "Good night" : "Forty winks", isTired ? "Somewhere, a pipe is snoring. It might be Nan." : "You count sheep. One of them owes you money.", false, () => {
      if (isTired) {
        payday = story.work.sleep();
        story.rested = true;
      }
      fighter.health.refill();
      this.comfort();
      if (place.bedside) {
        hero.placeAt(place.bedside.at, place.bedside.yaw);
        cam.jump(place.bedside.yaw);
        this.dog.come(hero.feet, place.bedside.yaw);
      }
      save();
    }, () => {
      hud.toast(isTired ? "Well rested" : "Not tired yet", isTired ? `${Math.round((SLEEP.xp - 1) * 100)}% more experience in your next fight.` : "Your health is full. Come back when the day is half over for a proper sleep.", "#8fd0ff");
      if (payday) this.showPayday(payday);
    });
  }

  /** Down into the chair, a look at the view, and then the map. */
  private takeSeat(): void {
    const { hero, cam, sounds } = this.s;
    const { seat } = this.place;
    if (!seat) return;
    sounds.play("door");
    hero.sit(seat.at, seat.yaw);
    cam.jump(seat.yaw);
    this.isSeated = true;
    this.seatView();
  }
  private isSeated = false;

  /** In the pilot's seat the camera shows him and the view, also after a look at the map or a flight. Getting up ends it. */
  private seatView(): void {
    if (!this.isSeated) return;
    const { hero, cam } = this.s;
    const { seat } = this.place;
    const isTalking = this.isBusyTalking;
    if (!seat || !hero.isSitting) {
      this.isSeated = false;
      if (!isTalking) cam.setShot(null);
    } else if (!isTalking && !cam.hasShot) cam.setShot({ from: seat.at.add(new Vector3(-1.72, 1.7, -1.26)), to: seat.at.add(new Vector3(0.68, 0.2, 1.14)) });
  }

  /** Someone from the board is waiting in the arena here. */
  private get bountyHere() {
    const { job } = this.story.work;
    return job?.kind === "bounty" && this.fights.length === 0 && BOUNTIES[job.id].planet === this.place.id ? BOUNTIES[job.id] : null;
  }

  private beginBounty(): void {
    const b = this.bountyHere;
    if (!b) return;
    const { world, hud, fighter } = this.s;
    this.fightsLeft = 1;
    this.sinceContact = 0;
    this.closeGate(true);
    fighter.health.refill();
    world.startFight(b.robots, b.name.toUpperCase(), b.wanted, () => {
      this.fightsLeft = 0;
      this.closeGate(false);
      const pay = this.story.work.wonBounty();
      hud.toast(`${b.name}: done`, `+${pay} credits. The poster has been taken down. The nail is still there.`, "#ffd166");
      this.s.sounds.play("coins");
      setTimeout(() => this.story.collectGuns(), 1200); // a bounty can come with a blaster
      this.s.save();
    }, Color3.FromHexString(b.paint), b.name, null, { name: b.name, mod: b.mod, all: "all" in b });
  }

  /** However he got it: what it is, and how to change back. */
  private gunArrived(id: GunId): void {
    const { hud, sounds, input, isTouch, save } = this.s;
    hud.toast(`New blaster: ${gunOf(id).name}`, `${gunOf(id).description} ${isTouch() ? "SWAP" : gunKeys(input.bindings)} changes blasters.`, "#b8f06a");
    sounds.play("quest");
    save();
  }

  /** From the board. The first steps, in one line. */
  jobTaken(): void {
    const { job } = this.story.work;
    if (!job) return;
    this.dressPlace();
    this.s.hud.toast("You've got a job", `${jobWords(job, this.story)}.`);
    this.s.save();
  }

  jobDropped(): void {
    this.dressPlace();
    this.s.save();
  }

  private workDone(what: StoryEvent, credits: number): void {
    const { hud, sounds } = this.s;
    if (what === "barShift") {
      this.panelAfterTalk = "bar";
      return;
    }
    if (what === "delivered" || what === "kept") {
      hud.toast(what === "delivered" ? `Delivered: +${credits} credits` : `Sold: +${credits} credits`, what === "delivered" ? "And nobody asked what it was." : "Somebody is still waiting for that.", "#ffd166");
      sounds.play("coins");
    } else if (what === "seized") hud.toast("The box is gone", "Customs keeps the cargo. No cargo, no pay.", "#ff6a5a");
    else {
      const shop = SHOPS[what.slice(4) as ShopId];
      hud.toast(`You own ${shop.name.replace(/^The /, "the ")}`, `It pays every two minutes. Set the prices: ${PRICE_LEVELS.map((l) => l.name.toLowerCase()).join(", ")}${this.s.isTouch() ? "" : ` (${this.s.input.bindings.label("work")})`}.`, "#8ff0a4");
      sounds.play("quest");
    }
    this.dressPlace();
  }
  private panelAfterTalk: PanelName | null = null;

  // ── Love ──────────────────────────────────────────────────────────────────

  private loveNews(what: LoveNews, who: SuitorId, credits: number): void {
    const { hud, sounds, fx, hero, fighter } = this.s;
    const { name } = PEOPLE[who];
    const pink = "#ff8fb8";
    if (what === "date") this.afterTalk = () => this.dinner(who, "Dinner for two", "Nan has found the good tablecloth. She says she isn't listening.", this.story.love.dateLine(who));
    else if (what === "engaged") this.afterTalk = () => this.dinner(who, "One small ceremony", "Nan has married eleven couples. Two of them on purpose.", `${who} wedding`);
    else if (what === "home") {
      this.afterTalk = () => this.goHome();
      if (this.story.love.dating.includes(who)) hud.toast(`An evening with ${name}`, this.story.love.nextStep(who), pink);
    } else if (what === "married") {
      this.isOut = false; // this one counts, whatever happens next
      sounds.play("quest");
      fx.burst(hero.feet.add(new Vector3(0, 2.2, 0)), new Color3(1, 0.5, 0.7), 60, 6);
      fighter.health.setMax(100 + this.story.extraHealth);
      this.cards.push(() => this.showCards([["Just married", `${name} has moved in${who === "vesper" ? "" : ", and commutes to work"}. ${SUITORS[who].perk}`]], () => this.goHome()));
    } else if (what === "split" || what === "left") {
      sounds.play("deedEvil");
      hud.toast(what === "left" ? `${name} has left you` : `You and ${name} are over`, `${credits > 0 ? `Half of it goes along: −${credits} credits. ` : ""}${what === "left" ? "There was a note. It had points one to nine." : "The bunting stays in a box."}`, "#ff6a5a");
      fighter.health.setMax(100 + this.story.extraHealth);
      // Out of the ship at once, unless they're in the middle of saying goodbye.
      const leave = () => {
        this.cast();
        this.dressPlace();
      };
      if (this.box.isOpen) this.afterTalk = leave;
      else leave();
    } else if (what === "upset") hud.toast(`${name} is upset with you`, "Talk, bring something, or go out together. Soon.", "#ff6a5a");
    else hud.toast(what === "jealous" ? `${name} heard who you were with` : `${name} heard about that`, what === "jealous" ? "From three people. With gestures." : who === "vesper" ? "“How... decent of you.”" : "“I've had to write it in the file.”", pink, `${what} ${who}`);
  }

  /** An evening by the big window. */
  private dinner(who: SuitorId, title: string, joke: string, line: string): void {
    const { hero } = this.s;
    if (!this.cameFrom) this.cameFrom = { id: this.place.id, at: { at: hero.feet.add(new Vector3(0, 1.2, 0)), yaw: this.s.cam.yaw } };
    this.isOut = true;
    this.travel(title, joke, false, () => {
      this.guest = who;
      const { dinner } = this.s.places.enter("ship"); // so that we know where the table is
      this.arrive("ship", dinner?.hero);
      if (dinner && line.endsWith("wedding")) this.folk.get("nan")?.moveTo(dinner.nan);
    }, () => this.talk(who, line));
  }

  private goHome(): void {
    const from = this.cameFrom;
    this.cameFrom = null;
    this.travel(from?.id === "ship" ? "Later that evening" : "The way back", "Nobody says anything. It's a nice sort of nothing.", false, () => {
      this.guest = null;
      this.isOut = false;
      if (from) this.arrive(from.id, from.at);
      else this.arrive(this.story.planet);
    });
  }

  // ── Fame ──────────────────────────────────────────────────────────────────

  private get fameNow(): number {
    return FAME_AT.filter((at) => this.story.renown >= at).length;
  }

  /** New billboards, and later a statue. */
  private showFame(): void {
    const { place, story } = this;
    if (!place.statueSpot) return this.statue.show(null, null, this.s.body(), false);
    const evil = story.good <= -25;
    for (const [group, on] of Object.entries({ ad0: this.fameNow === 1, ad1: this.fameNow === 2, ad2: this.fameNow === 3 && !evil, ad2evil: this.fameNow === 3 && evil })) place.show(group, on);
    const variant = statueOn(story.planet, story);
    const all = place.id === "overtime" ? ["miners", "both", "company"] : ["open", "partner", "swindle"];
    for (const v of all) place.show(`statue ${v}`, v === variant);
    if (place.id === "overtime") place.show("shoes", variant === null || variant === "company");
    this.statue.show(variant, variant && place.statueSpot(variant), this.s.body(), story.scribbled.has(story.planet));
  }

  private beginFights(): void {
    this.fightsLeft = this.fights.length;
    this.sinceContact = 0;
    this.closeGate(true);
    this.nextFight();
  }

  private nextFight(): void {
    this.s.fighter.health.refill(); // catch your breath: every fight starts fresh
    if (this.place.spinWheel) this.spinWheel();
    else this.startFight(null);
  }

  /** In the casino, every fight gets a rule. */
  private spinWheel(): void {
    const { sounds, hud } = this.s;
    let n = Math.floor(Math.random() * (HOUSE_RULES.length - 1));
    if (n >= this.lastRule && this.lastRule >= 0) n++; // never the same rule twice in a row
    this.lastRule = n;
    this.place.spinWheel?.(n);
    this.wheelLeft = WHEEL_TIME + READING_TIME;
    sounds.play("slots");
    hud.hint("The wheel is picking a house rule…", WHEEL_TIME);
  }

  private showRule(): void {
    const { hud, sounds } = this.s;
    const rule = HOUSE_RULES[this.lastRule];
    hud.hint(`House rule: ${rule.title}. ${rule.detail}`, 7);
    sounds.play("coins");
  }

  private wheelStopped(): void {
    const { world } = this.s;
    const rule = HOUSE_RULES[this.lastRule];
    if (!this.isPracticing) return this.startFight(this.lastRule);
    world.startNextWave();
    world.rule = rule;
    this.afterPractice();
  }

  private startFight(rule: number | null): void {
    const { world } = this.s;
    const list = this.fights;
    const f = list[list.length - this.fightsLeft];
    world.startFight(f.robots, f.title, f.detail, () => {
      this.fightsLeft--;
      if (this.fightsLeft > 0) {
        this.nextFight();
        return;
      }
      this.closeGate(false);
      const isFirst = this.story.stage === "yard" || this.story.trip === "pit";
      if (this.place.id === "office") this.story.wonReview();
      else if (this.place.id === "casino") this.story.wonRound();
      else this.story.wonFight();
      if (isFirst) this.voiceIn = 2;
    }, f.paint && PAINT[f.paint], f.boss, rule === null ? null : HOUSE_RULES[rule], null, f.look);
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
    if (this.fights.length > 0) {
      for (const e of world.enemies) {
        const { attack, state } = e.brain;
        if (e.kind === "shield" && !world.trick) teach("shield", isTouch() ? "That one has a shield: hold BLADE for a heavy swing, or get behind it" : `That one has a shield: keep holding ${b.label("attack").toLowerCase()} for a heavy swing, or get behind it`);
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
    if (this.sinceContact < 7 || world.foesLeft > 2 || world.trick) return []; // somebody with a trick isn't lost, only hard to hurt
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
    this.isPracticing = true;
    this.closeGate(true);
    if (this.place.spinWheel) return this.spinWheel();
    this.s.world.startNextWave();
    this.afterPractice();
  }

  private afterPractice(): void {
    const { world, sounds } = this.s;
    const inCasino = this.place.id === "casino";
    world.onCleared = () => {
      world.wave++;
      this.isPracticing = false;
      this.closeGate(false);
      this.s.hud.toast(inCasino ? "You beat the odds" : "Security beaten", inCasino ? "The odds would like another go." : "You could always ring again.");
      sounds.play("coins");
      this.story.credits += 15;
      this.s.save();
    };
  }

  private closeGate(closed: boolean): void {
    this.place.setGate(!closed);
    this.s.sounds.play("gate");
  }

  /** The hero wakes up at the clinic, slightly improved. */
  wakeUp(): void {
    const { hero, world, hud, save } = this.s;
    const { place } = this;
    world.clearWave();
    this.isTrying = false;
    this.fightsLeft = 0;
    this.wheelLeft = 0;
    this.isPracticing = false;
    this.box.close(); // whoever was talking has stopped
    const bill = this.story.knockedOut();
    this.comfort();
    const scar = SCARS[this.story.scars - 1];
    if (scar) hero.model.addScar(scar);
    place.setGate(this.gateIsOpen);
    if (place.wake.sits) hero.sit(place.wake.at, place.wake.yaw);
    else hero.placeAt(place.wake.at, place.wake.yaw);
    this.s.cam.yaw = place.wake.view ?? place.wake.yaw;
    this.dog.come(hero.feet, place.wake.yaw + (place.wake.sits ? 3.5 : 0)); // in front of the bed, not in it
    this.s.fighter.health.setMax(100 + this.story.extraHealth);
    hud.toast(CLINICS[place.id], `${scar ? SCAR_NEWS[scar] : "Dr. Maybe has run out of spare parts. She gave you a sticker."} ${this.story.crew.has("pip") ? "Pip has disputed the bill." : `The bill: ${bill} credits.`}`, "#ff6a5a");
    this.consolation();
    save();
  }

  // ── The story moves on ────────────────────────────────────────────────────

  private stageReached(stage: Stage): void {
    const { hud, sounds } = this.s;
    sounds.play("quest");
    hud.toast(stage === "done" ? "Quest complete" : "New objective", stage === "done" ? QUEST_NAME : OBJECTIVES[stage].text);
    this.dressPlace();
    if (stage === "done" && this.story.ending) {
      const end = ENDINGS[this.story.ending];
      this.cards.push(() => this.showEnding([[end.title, end.text]], () => this.unveil()));
    }
    if (stage === "yard") hud.hint(this.fightHint, 10);
    this.s.save();
  }

  private tripReached(trip: TripStage): void {
    const { hud, sounds } = this.s;
    if (trip !== "mail") sounds.play("quest"); // that one comes right after "Quest complete"
    hud.toast(trip === "done" ? "Quest complete" : trip === "mail" ? "A new quest" : "New objective", trip === "done" ? TRIP_NAME : TRIP_OBJECTIVES[trip]);
    this.dressPlace();
    if (trip === "done" && this.story.house) {
      const end = HOUSE_CARDS[this.story.house];
      this.cards.push(() => this.showEnding([[end.title, end.text]], () => this.unveil()));
    }
    this.s.save();
  }

  private unveil(): void {
    const { planet } = this.story;
    if (statueOn(planet, this.story)) this.s.hud.toast("They've put up a statue of you", planet === "casino" ? "Outside, by the red carpet. It's looking at the ships." : "In the square. The rock was left over.", "#ffd166");
  }

  private finalReached(stage: FinalStage): void {
    const { hud, sounds } = this.s;
    if (stage !== "mail") sounds.play("quest");
    hud.toast(stage === "done" ? "The end. Sort of" : stage === "mail" ? "A new quest, when you feel like it" : "New objective", stage === "done" ? FINAL_NAME : FINAL_OBJECTIVES[stage]);
    this.dressPlace();
    if (stage === "done") {
      this.cards.push(() => {
        this.s.sounds.music.play("home");
        this.showEnding([...epilogue(this.story), ...CREDITS]);
      });
    }
    this.s.save();
  }

  private joined(who: CrewId): void {
    this.s.sounds.play("quest");
    this.s.hud.toast(CREW[who].joins, CREW[who].perk, "#8ff0a4");
  }

  private get fightHint(): string {
    const b = this.s.input.bindings;
    if (this.s.isTouch()) return "BLADE to swing. AIM, then FIRE, to shoot. WELL, then CAST, for a Gravity Well";
    return `${b.label("attack")}: blade · hold ${b.label("aim").toLowerCase()}: aim and shoot · ${b.label("dodge")}: dodge · ${b.label("power1")}, then ${b.label("attack").toLowerCase()}: Gravity Well`;
  }

  private deedDone(d: Deed): void {
    const { hud, sounds } = this.s;
    const parts: string[] = [];
    if (d.good) parts.push(d.good > 0 ? `+${d.good} good` : `+${-d.good} wicked`);
    if (d.miners) parts.push(`miners ${d.miners > 0 ? "+" : "−"}${Math.abs(d.miners)}`);
    if (d.company) parts.push(`company ${d.company > 0 ? "+" : "−"}${Math.abs(d.company)}`);
    if (d.guests) parts.push(`guests ${d.guests > 0 ? "+" : "−"}${Math.abs(d.guests)}`);
    if (d.credits) parts.push(`${d.credits > 0 ? "+" : "−"}${Math.abs(d.credits)} credits`);
    if (d.renown) parts.push(`+${d.renown} renown`);
    hud.toast(d.title, parts.join(" · "), (d.good ?? 0) > 0 ? "#6fe0a8" : (d.good ?? 0) < 0 ? "#ff5a4a" : "#ffb866");
    if (this.fameNow > this.fame) {
      this.fame = this.fameNow;
      hud.toast(FAME_NEWS[this.fame - 1].title, FAME_NEWS[this.fame - 1].text, "#ffd166");
    }
    if (d.renown) this.showFame();
    if (Math.abs(d.good ?? 0) >= 10) sounds.play((d.good ?? 0) > 0 ? "deedGood" : "deedEvil");
    else if ((d.credits ?? 0) > 0) sounds.play("coins");
  }

  private get endingInTown() {
    const { stage, ending } = this.story;
    if (this.story.isFreed) return "freed" as const;
    return stage === "wrapup" || stage === "done" ? ending : null;
  }

  private get houseInTown() {
    const { trip, house } = this.story;
    return trip === "wrapup" || trip === "done" ? house : null;
  }

  private get verdictHere() {
    const { final, verdict } = this.story;
    return final === "wrapup" || final === "done" ? verdict : null;
  }

  /** Which of their lines someone picks from. */
  private moodOf(id: PersonId): Mood {
    return this.place.id === "ship" ? "ship" : id in PAINT_PEOPLE ? this.story.art.end : id in OFFICE_PEOPLE ? this.verdictHere : id in CASINO_PEOPLE ? this.houseInTown : this.endingInTown;
  }

  /** Made happy, whether they like it or not. */
  private isSmiling(id: PersonId): boolean {
    return this.place.id === "overtime" && this.endingInTown === "company" && ["dot", "tilly", "marl", "bo"].includes(id);
  }

  private get mood() {
    if (this.place.id === "ship") return "home";
    if (this.place.id === "casino") return "lounge";
    if (this.place.id === "painted") return "home";
    if (this.place.id === "office") return this.verdictHere === "nan" ? "home" : this.verdictHere === "close" ? "calm" : "smiling";
    return this.endingInTown === "company" ? "smiling" : "calm";
  }

  private get gateIsOpen(): boolean {
    const { stage, trip } = this.story;
    if (this.place.id === "office") return !["lobby", "memos"].includes(this.story.final);
    if (this.place.id === "casino") return !["none", "mail", "fly", "host", "guest"].includes(trip);
    return stage !== "deliver" && stage !== "listen";
  }

  /** The place as your choices made it. */
  private dressPlace(): void {
    const { place, story } = this;
    const show = (groups: Record<string, boolean>) => Object.entries(groups).forEach(([g, on]) => place.show(g, on));
    if (place.id === "overtime") {
      const e = this.endingInTown;
      show({ strike: e === null || e === "both", won: e === "miners", smiling: e === "company", joking: e === "both" });
      for (const id of ["dot", "tilly", "marl", "bo"] as const) this.folk.get(id)?.smile(e === "company");
    } else if (isPainted(place)) {
      place.repaint(story.art, story.name);
      this.hangPortrait(place);
    } else if (place.id === "casino") {
      const h = this.houseInTown;
      show({ queueing: h === null, open: h === "open", partner: h === "partner", swindle: h === "swindle" });
    } else if (place.id === "office") {
      const v = this.verdictHere;
      show({ close: v === "close", chair: v === "chair", loop: v === "loop", nan: v === "nan", memos: v !== "close" && v !== "nan", view: story.art.end === "sold", emptyChair: story.final !== "finale" });
    } else {
      const e = story.stage === "done" ? story.ending : null;
      const h = story.trip === "done" ? story.house : null;
      show({ miners: e === "miners", company: e === "company", both: e === "both", open: h === "open", partner: h === "partner", swindle: h === "swindle", overtime: story.planet === "overtime", casino: story.planet === "casino", office: story.planet === "office", painted: story.planet === "painted", married: story.love.spouse !== null, dinner: this.guest !== null, box: story.work.job?.kind === "cargo" });
    }
    this.portrait?.figure.root.setEnabled(isPainted(place));
    for (const b of this.crowd ?? []) b.show(place.id === "casino" && this.houseInTown !== "open" && this.houseInTown !== "swindle");
    if (!this.s.world.isFighting) place.setGate(this.gateIsOpen);
    this.showFame();
    this.showParcel();
  }

  /** You put something in the picture. Look at it go. */
  private painted(spot: PaintSpot): void {
    const { place, story } = this;
    const { cam, fx, hud, sounds } = this.s;
    if (!isPainted(place)) return;
    place.repaint(story.art, story.name, spot);
    this.hangPortrait(place);
    const at = spot === "sky" ? place.gateSpot.add(new Vector3(0, 26, 60)) : spot === "lake" ? place.gateSpot.add(new Vector3(0, 1.2, 19)) : place.portrait.at.add(new Vector3(0, 1.3, 0));
    cam.turnTo(at, spot === "sky" ? 4 : 1.6);
    if (spot !== "sky") for (const c of [new Color3(0.9, 0.3, 0.2), new Color3(0.95, 0.75, 0.3), new Color3(0.3, 0.55, 0.75)]) fx.burst(at, c, 16, 4);
    sounds.play("quest");
    const left = PAINT_SPOTS.filter((s) => story.art[s] === null).length;
    hud.toast(`${PAINT_NEWS[spot]}: painted`, left ? `${left === 1 ? "One empty spot" : `${left} empty spots`} left. Show Ida.` : "That was the last one. Show Ida.", "#ffd98a");
  }

  /** The hero, in oils: his body as it is now, pressed flat into a frame. */
  private portrait: { figure: Figure; key: string; worn: Mesh[] } | null = null;
  /** He looks different now, and so does his picture. */
  refreshPortrait(): void {
    if (isPainted(this.place)) this.hangPortrait(this.place);
  }
  private hangPortrait(place: PaintedPlace): void {
    const { sitter } = this.story.art;
    const { look } = this.s.hero.model.person;
    const extras = (["hardHat", "topHat", "monocle", "shades", "moustache"] as const).filter((x) => this.story.worn.has(x) && !(x === "moustache" && look.beard));
    const key = `${sitter} ${extras} ${JSON.stringify(look)}`;
    if (key === this.portrait?.key) return;
    if (!sitter) return this.portrait?.figure.root.setEnabled(false);
    // One figure, restyled when he changes: he's older and stronger now, and so is his picture.
    const figure = this.portrait?.figure ?? new Figure(this.s.people, { ...look, extras: [] }, "portrait");
    for (const m of this.portrait?.worn ?? []) figure.person.remove(m);
    figure.person.restyle(look);
    this.portrait = { figure, key, worn: figure.person.wear({ ...look, extras }) };
    const [move, at, feels] = ({ brave: ["FoldArms", 1.2, "proud"], menace: ["Punch", 0.42, "angry"], dance: ["Dance", 1.1, "laugh"] } as const)[sitter];
    figure.play(move);
    const actor = new Performer("hero");
    actor.feel(feels, 1.1, 99);
    for (let t = 0; t < 1.3; t += 0.05) figure.update(0.05, actor, { side: 0, up: 0, distance: 3 }, true);
    figure.pose(at);
    figure.root.setEnabled(true);
    figure.root.position.copyFrom(place.portrait.at);
    figure.root.rotation.y = place.portrait.yaw;
    figure.root.scaling.multiplyInPlace(new Vector3(1.34, 1.34, 0.3));
  }

  private showParcel(): void {
    this.s.hero.model.wear("parcel", ["deliver", "listen", "yard", "choose"].includes(this.story.stage) || (this.story.work.job?.kind === "cargo" && this.place.id !== "ship"));
  }

  /** Where the orange markers point. If it's somewhere else, they point to the way there. */
  private targets(): Vector3[] {
    const { place, story } = this;
    const use = (id: Usable["id"]) => place.usables.filter((u) => u.id === id).map((u) => u.at);
    const person = (...ids: PersonId[]) => ids.flatMap((id) => this.folk.get(id)?.at ?? []);
    const { stage, ending, trip, house } = story;
    const { job } = story.work;
    if (isPainted(place)) {
      // A side trip: the markers follow the picture while you're in it.
      const { art } = story;
      const next = nextSpot(art);
      if (!art.end) return !art.met || art.fresh || !next ? person("ida") : use(`easel ${next}`);
      if (!job) return trip === "none" || (trip === "done" && ["none", "mail", "done"].includes(story.final)) ? [] : use("ship");
    }
    if (job) {
      const planet = job.kind === "bounty" ? BOUNTIES[job.id].planet : CARGO[job.id].from === "overtime" ? "casino" : "overtime";
      if (place.id === "ship") return use(story.planet === planet ? "outside" : "map");
      if (place.id !== planet) return use("ship");
      return job.kind === "bounty" ? [place.gateSpot] : person(CARGO[job.id].to);
    }
    if (trip === "none") {
      if (place.id === "ship") return use("outside");
      let at = OBJECTIVES[stage].at;
      if (stage === "wrapup") at = ending === "miners" ? ["dot"] : ending === "company" ? ["pip"] : ["dot", "pip"];
      return at.flatMap((p) => (p === "gate" ? place.gateSpot : person(p)));
    }
    if (trip === "done") {
      const { final } = story;
      if (final === "none" || final === "mail" || final === "done") return []; // no hurry
      if (final === "fly" || place.id !== "office") return place.id === "ship" ? use(final !== "fly" && story.planet === "office" ? "outside" : "map") : use("ship");
      if (final === "lobby") return person("wren");
      if (final === "memos") return person("barnaby");
      if (final === "desk" || final === "choose") return use("desk");
      return final === "wrapup" ? person("hollis") : [place.gateSpot];
    }
    if (trip === "mail") return place.id === "ship" ? person("nan") : use("ship");
    if (place.id === "ship") return use(story.planet === "casino" ? "outside" : "map");
    if (place.id === "overtime") return use("ship");
    if (trip === "host") return person("vesper");
    if (trip === "guest") return person("lou");
    if (trip === "choose") return [...person("lou", "vesper"), ...use("house")];
    if (trip === "wrapup") return house === "open" ? person("lou") : house === "partner" ? person("vesper") : use("house");
    return [place.gateSpot];
  }

  // ── Cards: a page of text before we go on ─────────────────────────────────

  intro(): void {
    this.showEnding(INTRO.map((text) => ["", text] as [string, string]), () => {
      const { input, isTouch, hud } = this.s;
      const b = input.bindings;
      hud.hint(input.isPad ? `Left stick to walk, right stick to look, ${b.label("sprint")} to run. Follow the orange marker` : isTouch() ? "Left thumb to walk, right thumb to look around. Follow the orange marker" : `${b.label("moveForward")} ${b.label("moveLeft")} ${b.label("moveBack")} ${b.label("moveRight")} to walk, mouse to look, ${b.label("sprint")} to run. Follow the orange marker`, 12);
    });
  }

  /** Set by the game. */
  cinema: Cinema | null = null;
  /** The same cards, in front of the place they're about. */
  private showEnding(pages: [string, string][], then: () => void = () => {}): void {
    this.cinema?.tour(this.place.id, this.middle);
    this.showCards(pages, () => {
      this.cinema?.stop();
      then();
    });
  }
  private get middle(): Vector3 {
    return this.place.id === "casino" ? CASINO_AT : this.place.id === "office" ? OFFICE_AT : Vector3.Zero();
  }

  private showCards(pages: [string, string][], then: () => void = () => {}): void {
    const { hud, input, isTouch } = this.s;
    const [page, ...rest] = pages;
    this.isCardOpen = true;
    this.cardShownAt = performance.now();
    this.afterCard = () => {
      if (rest.length > 0) {
        this.cinema?.next();
        return this.showCards(rest, then);
      }
      this.isCardOpen = false;
      hud.closeCard();
      input.listen(null);
      then();
    };
    hud.card(page[0], page[1], isTouch() ? "Tap to go on" : this.s.input.isPad ? "Press a button" : "Click or press any key", this.cinema?.isTour);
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
      if (dt > 0) sounds.play(this.isIndoors() ? "stepWood" : FLOORS[this.air]);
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
