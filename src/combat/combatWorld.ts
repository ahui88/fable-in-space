// ─────────────────────────────────────────────────────────────────────────────
// COMBAT WORLD — enemies, bolts, Gravity Wells, and every hit between them.
//
// All damage to enemies goes through one function, damageEnemy. That's the
// single place where a hit turns into lost health, XP, numbers, sound and shake.
// ─────────────────────────────────────────────────────────────────────────────

import type { RealLook } from "../config/realRobotData";
import type { HouseRule } from "../config/casinoData";
import type { EnemyMod } from "../config/workData";
import type { ChaseCamera } from "../camera/chaseCamera";
import { BLASTER, ENDLESS_WAVE, ENEMIES, GRAVITY_WELL, MELEE_ATTACKERS_AT_ONCE, PARRY, SHOOTERS_AT_ONCE, WAVES, XP, type AttackData, type EnemyKind, type SwingData } from "../config/combatData";
import { DELEGATION, INTERN_GOODBYES } from "../config/internData";
import type { Gun } from "../config/gunData";
import { TUNING } from "../config/tuning";
import { UPGRADE_VALUES as UP } from "../config/upgradeData";
import { Color3, Matrix, Mesh, MeshBuilder, StandardMaterial, Vector3, type InstancedMesh, type PhysicsBody, type Scene } from "../core/babylon";
import { VertexBuffer } from "../core/babylonModels";
import { LAYER, WorldRays } from "../core/physics";
import { PracticeLog, type PracticeResult } from "./practice";
import { Enemy } from "../enemies/enemy";
import type { EnemyModels } from "../enemies/enemyModels";
import { Navigation } from "../enemies/nav";
import { LABEL_WIDTH, Stickers } from "../enemies/stickers";
import { Drain, DrainKit } from "../fx/drain";
import type { Effects } from "../fx/effects";
import type { SoundName, Sounds } from "../fx/sounds";
import { realLook } from "../real/look";
import type { Hud } from "../ui/hud";
import type { Level } from "../world/levelKit";
import type { HeroFighter } from "./heroFighter";
import { flatDistance, inSweep, lineHitsCapsule, yawTo } from "./targeting";
import { Interns, type Intern } from "./interns";
import { trickFor } from "./tricks";
import type { BladeTarget, Trick, TrickWorld } from "./tricks/trick";
import { turnSlots, whirlVelocity, withinReach } from "./whirl";
import type { Style } from "./xp";

const CYAN = new Color3(0.4, 0.9, 1);
const ORANGE = new Color3(1, 0.55, 0.2);
const RED = new Color3(1, 0.25, 0.15);
const VIOLET = new Color3(0.7, 0.4, 1);
const GOLD = new Color3(1, 0.85, 0.4);
const STEEL = new Color3(0.75, 0.85, 1);

interface Bolt {
  position: Vector3;
  velocity: Vector3;
  rangeLeft: number;
  /** Null for the hero's bolts, else the damage an enemy bolt does. */
  enemyDamage: number | null;
  /** Who fired it, so a parry can send it back. */
  owner: Enemy | null;
  /** The style that earns the XP. */
  style: Style;
  /** The hero's bolts: damage, how many more enemies it can go through, and who it already hit. */
  damage: number;
  pierce: number;
  hit: Set<Enemy>;
  /** Sent back by a parry: steers toward this enemy. */
  homing: Enemy | null;
  /** Which gun of the hero's fired it. */
  gun: Gun | null;
  /** Meters it has flown. */
  flown: number;
  /** A flying label: the paper itself, and which one it is. The same one sticks where it lands. */
  label: { paper: InstancedMesh; kind: number; roll: number } | null;
  /** What it does to the next robot, if it jumps there. */
  jump: number;
  mesh: Mesh;
}

interface Well {
  /** The middle, on the floor. */
  ground: Vector3;
  /** Where the pull comes from: a little above the floor. */
  position: Vector3;
  /** Seconds since it opened. Below 0 it's still on its way. */
  open: number;
  /** Who is caught, and where on the circle (radians). */
  caught: Map<Enemy, number>;
  /** Bigger with an upgrade: multiplies both the pull and the blast. */
  size: number;
  look: Drain;
}

interface Hit {
  damage: number;
  /** An intern's blade: this much of what a kill with his own would heal. */
  bladeShare?: number;
  style: Style;
  /** Pushed away from here. */
  from: Vector3;
  knockback: number;
  staggers: boolean;
  /** Comes from all around, or strong enough to get through a shield. */
  shield?: "ignores" | "breaks";
  hitStop: number;
  shake: number;
  sound: SoundName | null;
  /** Bolts: how much this wears down a shield. */
  wear?: number;
  /** What struck him, and whether an intern did it. A bounty with a trick wants to know. */
  how: "blade" | "bolt" | "well";
  byIntern?: boolean;
  /** One of many drops: add it up instead of showing a number each. */
  tally?: boolean;
}

const heading = (yaw: number) => new Vector3(Math.sin(yaw), 0, Math.cos(yaw));

/** Somebody from the job board. */
export interface Wanted {
  name: string;
  mod: EnemyMod;
  /** All of them are the target, not only the first. */
  all: boolean;
}

/** At most this many lie about at once. */
const WRECKS = 6;
/** A robot's step, m. */
const STRIDE = 1.5;

/** Soup cools down on the way: how much of the damage is left after this many meters. */
export function farShare(gun: Gun | null, meters: number): number {
  if (!gun?.spray) return 1;
  const { near, far, least } = gun.spray;
  return 1 - (1 - least) * Math.min(1, Math.max(0, (meters - near) / (far - near)));
}

export class CombatWorld {
  readonly enemies: Enemy[] = [];
  /** Waves cleared so far. The next one is number wave + 1. */
  wave = 0;
  isFighting = false;
  /** Seconds the whole game stays frozen, so an impact can be felt. */
  hitStop = 0;

  /** A fight that the story asked for is over. Null: waves, on the test range. */
  onCleared: (() => void) | null = null;

  private bolts: Bolt[] = [];
  private wells: Well[] = [];
  readonly interns = new Interns<Enemy>();
  private rays: WorldRays;
  private sweptCrates = { swing: -1, crates: new Set<PhysicsBody>() };
  private nav!: Navigation;
  private navs = new Map<Level, Navigation>();
  /** One of the casino's rules, for this fight. */
  get rule(): HouseRule | null {
    return this.houseRule;
  }
  set rule(rule: HouseRule | null) {
    this.houseRule = rule;
    this.hero.wellWait = rule?.wellWait ?? 1;
  }
  private houseRule: HouseRule | null = null;
  private wanted: Wanted | null = null;
  /** This one can't be hurt until you've found out how. */
  trick: Trick | null = null;
  /** Nan is on the radio. */
  onCall: (words: string) => void = () => {};
  private wantedOnes: Enemy[] = [];
  /** What the boss is called this time. */
  bossName = ENEMIES.boss.name;
  private heroFeet = new Vector3();
  private heroVelocity = new Vector3();
  private heroOnGround = true;
  /** The last tick was frozen by hit-stop. */
  private isFrozen = false;
  private boltMats = new Map<string, StandardMaterial>();
  /** Drops of one shot count as one number on the screen. */
  private tally = new Map<Enemy, { damage: number; top: Vector3 }>();
  private stickers = new Map<Gun, Stickers>();
  private enemyBoltMat: StandardMaterial;
  private goldBoltMat: StandardMaterial;
  private streaks = new Map<Gun, Mesh>();
  private goldStreakMat: StandardMaterial | null = null;
  private internStreakMat: StandardMaterial | null = null;
  private seedMat: StandardMaterial;
  private internBoltMat: StandardMaterial;
  /** Geysers that are still running. The fight is already done with them. */
  private geysers: Drain[] = [];
  private drains: DrainKit;

  constructor(
    private readonly scene: Scene,
    private level: Level,
    private readonly models: EnemyModels,
    private readonly hero: HeroFighter,
    private readonly cam: ChaseCamera,
    private readonly hud: Hud,
    private readonly fx: Effects,
    readonly sounds: Sounds,
  ) {
    this.rays = new WorldRays(scene);
    this.setLevel(level);
    this.enemyBoltMat = this.glow("enemyBolt", RED);
    this.goldBoltMat = this.glow("goldBolt", new Color3(1, 0.8, 0.25));
    this.seedMat = this.glow("wellSeed", VIOLET);
    this.internBoltMat = this.glow("internBolt", VIOLET);
    this.drains = new DrainKit(scene, this.rays);
  }

  private readonly practice = new PracticeLog();
  /** You've stopped hitting the dummy. */
  onPractice: (result: PracticeResult) => void = () => {};

  /** The hero has gone somewhere else. */
  setLevel(level: Level): void {
    this.clearWave();
    for (const w of this.wells) w.look.dispose();
    this.wells = [];
    this.interns.dismiss();
    this.level = level;
    let nav = this.navs.get(level);
    if (!nav) this.navs.set(level, (nav = new Navigation(this.rays, level.halfSize, level.navCenter)));
    this.nav = nav;
    for (const e of [...this.enemies]) this.remove(e); // the dummy stays where he was
    if (level.dummySpot) this.spawn("dummy", level.dummySpot).facing = yawTo(level.dummySpot, level.spawnPoint);
    this.practice.reset();
  }

  private earn(style: Style, xp: number): void {
    this.hero.xp.earn(style, xp * (this.rule?.xp ?? 1) * this.hero.comfort.xp);
  }

  private hurtHero(damage: number, from: Vector3, canParry: boolean) {
    return this.hero.hurt(damage * (this.rule?.taken ?? 1), from, this.heroFeet, canParry);
  }

  // ── Every tick ─────────────────────────────────────────────────────────────

  tick(dt: number, heroFeet: Vector3, heroOnGround: boolean): void {
    this.isFrozen = false;
    // A roll is much faster than a walk. Capped, so enemies can't predict one.
    const v = heroFeet.subtract(this.heroFeet).scaleInPlace(1 / dt);
    v.y = 0;
    this.heroVelocity = v.length() > TUNING.hero.walkSpeed ? v.normalize().scaleInPlace(TUNING.hero.walkSpeed) : v;
    this.heroFeet.copyFrom(heroFeet);
    this.heroOnGround = heroOnGround;
    this.tickInterns(dt);
    this.tickWells(dt);
    if (this.isFighting) this.trick?.tick(dt * (this.rule?.speed ?? 1));
    this.tickEnemies(dt);
    this.tickBolts(dt);
    const result = this.practice.tick(dt);
    if (result) this.onPractice(result);
    if (this.isFighting && this.foesLeft === 0) {
      this.isFighting = false;
      if (this.onCleared) {
        this.won();
        this.hud.clearAnnounce();
        const done = this.onCleared;
        this.onCleared = null;
        this.rule = null;
        this.wanted = null;
        this.endTrick();
        return done();
      }
      this.wave++;
      this.won();
      this.hud.announce(`WAVE ${this.wave} CLEARED`, "Ready when you are");
    }
  }

  /** Somebody important is here: a boss, or a face from a poster. */
  onEntrance: ((who: Enemy, name: string, detail: string) => void) | null = null;
  /** The last one of a fight, or the boss, has just been beaten. */
  onLastBlow: ((who: Enemy) => void) | null = null;
  /** Beaten, and on their way to the floor. */
  private wrecks: Enemy[] = [];

  /** The band has recorded something for this. Without the recording: the old tune. */
  private won(): void {
    if (!this.sounds.music.sting("won")) this.sounds.play("cleared");
  }

  get foesLeft(): number {
    return this.enemies.filter((e) => e.kind !== "dummy").length;
  }

  /** Who the bar at the top is about: a boss, or whoever is on the poster. */
  get headliner(): { name: string; health: number; raging: boolean } | null {
    if (this.wanted && this.isFighting) {
      const [now, full] = [this.wantedOnes.reduce((n, e) => n + e.health.current, 0), this.wantedOnes.reduce((n, e) => n + e.health.max, 0)];
      return now > 0 ? { name: this.wanted.name, health: now / full, raging: this.boss?.brain.phase === 2 } : null;
    }
    return this.boss && { name: this.bossName, health: this.boss.health.fraction, raging: this.boss.brain.phase === 2 };
  }

  /** The boss, while there is one. */
  get boss(): Enemy | null {
    return this.enemies.find((e) => e.data.heavyweight) ?? null;
  }

  /** Which way the nearest danger comes from: an enemy about to hit, or a bolt on its way. */
  threatYaw(feet: Vector3): number | null {
    let best: { at: Vector3; urgency: number } | null = null;
    const consider = (at: Vector3, urgency: number) => {
      if (!best || urgency < best.urgency) best = { at, urgency };
    };
    for (const e of this.enemies) {
      const reach = 5 + e.data.radius * 2;
      const d = flatDistance(e.position, feet);
      if (e.brain.isAttackingUpClose && d < reach) consider(e.position, e.brain.state === "attack" ? d / 10 : d / 5 + 1 - e.brain.windupProgress);
    }
    for (const b of this.bolts) {
      if (b.enemyDamage === null) continue;
      const seconds = Vector3.Distance(b.position, feet) / b.velocity.length();
      if (seconds < 0.6) consider(b.position.subtract(b.velocity.scale(0.2)), seconds);
    }
    return best && yawTo(feet, (best as { at: Vector3 }).at);
  }

  /** Enemies the blade assist may pick: in reach by height, and not behind a wall. */
  targets(feet: Vector3): BladeTarget[] {
    const chest = feet.add(new Vector3(0, 1.1, 0));
    const seen = this.trick?.hides ? [] : this.enemies.filter((e) => Math.abs(e.center.y - chest.y) < 2 && this.rays.isClear(chest, e.center));
    return this.trick ? [...this.trick.bladeTargets, ...seen] : seen;
  }

  startNextWave(): void {
    if (this.isFighting || this.hero.isDown) return;
    this.isFighting = true;
    const kinds = waveList(this.wave);
    this.enter(kinds);
    this.sounds.play("wave");
    this.hud.announce(`WAVE ${this.wave + 1}`, describe(kinds));
    if (this.boss) this.onEntrance?.(this.boss, this.bossName, describe(kinds));
  }

  /** A fight for the story. @param paint makes them look like somebody else's robots */
  startFight(kinds: EnemyKind[], title: string, detail: string, onCleared: () => void, paint?: Color3, bossName = ENEMIES.boss.name, rule: HouseRule | null = null, wanted: Wanted | null = null, bossLook?: RealLook): void {
    this.isFighting = true;
    this.bossName = bossName;
    this.rule = rule;
    this.wanted = wanted;
    this.wantedOnes = [];
    this.onCleared = onCleared;
    this.enter(kinds, paint, bossLook);
    this.sounds.play("wave");
    this.hud.announce(title, detail);
    const star = this.wantedOnes[0] ?? this.boss;
    if (star) this.onEntrance?.(star, this.wanted?.name ?? this.bossName, detail);
  }

  private enter(kinds: EnemyKind[], paint?: Color3, bossLook?: RealLook): void {
    const tricky: Enemy[] = [];
    // Appear at the spots farthest from the hero.
    const spots = [...this.level.enemySpawns].sort((a, b) => flatDistance(b, this.heroFeet) - flatDistance(a, this.heroFeet));
    kinds.forEach((kind, i) => {
      const spot = spots[i % (spots.length - 1)].add(new Vector3(i >= spots.length - 1 ? 1.6 : 0, 0, 0));
      const isTarget = this.wanted !== null && (this.wanted.all || i === 0);
      const e = this.spawn(kind, spot, isTarget ? this.wanted?.mod : kind === "boss" && bossLook ? { look: bossLook } : undefined);
      if (isTarget) this.wantedOnes.push(e);
      if (isTarget || (kind === "boss" && bossLook)) tricky.push(e);
      e.brain.wake();
      if (paint) e.repaint(paint);
      this.fx.burst(spot.add(new Vector3(0, 1, 0)), ORANGE, 8, 5);
    });
    this.endTrick();
    this.trick = trickFor(this.wanted?.mod.look ?? bossLook, this.trickWorld(), tricky);
  }

  private endTrick(): void {
    this.trick?.dispose();
    this.trick = null;
  }

  /** What a trick may do to the fight. */
  private trickWorld(): TrickWorld {
    const w = this;
    return {
      scene: w.scene, fx: w.fx,
      get rays() { return w.rays; },
      get heroFeet() { return w.heroFeet; },
      get heroOnGround() { return w.heroOnGround; },
      get heroIsDown() { return w.hero.isDown; },
      word: (at, word) => w.hud.showWord(at, word),
      sound: (name) => w.sounds.play(name),
      shake: (amount) => w.cam.addShake(amount),
      call: (words) => w.onCall(words),
      hurtHero: (damage, from, canParry) => w.hurtHero(damage, from, canParry),
      shoveHero: (from, speed) => w.hero.shoveAway(from, w.heroFeet, speed),
      slam: (e, a, radius) => w.enemySlams(e, a, radius),
      throwBack: (e, from, damage) => {
        const way = w.heroFeet.add(new Vector3(0, 1.1, 0)).subtract(from).normalize();
        w.addBolt(from.add(way.scale(0.3)), way.scale(14), 30, damage, e);
      },
    };
  }

  /** Remove the current wave (after a knockout). The same wave can then be tried again. */
  clearWave(): void {
    this.endTrick();
    for (const e of [...this.enemies]) if (e.kind !== "dummy") this.remove(e);
    for (const b of this.bolts) b.mesh.dispose();
    this.bolts = [];
    this.hud.clearAnnounce();
    this.onCleared = null;
    this.isFighting = false;
    this.rule = null;
    this.wanted = null;
    this.wantedOnes = [];
  }

  // ── The hero's attacks ─────────────────────────────────────────────────────

  /** The blade's active moments. Called on several ticks, but hits each enemy once per swing. */
  bladeSweep(swing: SwingData, swingId: number, feet: Vector3, facing: number): void {
    const chest = feet.add(new Vector3(0, 1.1, 0));
    const isNew = this.sweptCrates.swing !== swingId;
    if (isNew) {
      this.sweptCrates = { swing: swingId, crates: new Set() };
      const strong = swing.staggers;
      this.fx.slash(feet, facing, swing.reach, swing.arc, swing.name === "light 2", strong);
      if (strong) this.sounds.play("heavySwing");
    }
    this.trick?.bladeMeets(swing, swingId, feet, facing);
    for (const e of [...this.enemies]) {
      if (e.lastSwingHit[0] === swingId || !this.enemies.includes(e)) continue; // the boss takes his helpers with him
      if (e.position.y > feet.y + 2.4 || e.position.y + e.data.height < feet.y - 0.3) continue;
      if (!inSweep(feet, facing, swing.reach, swing.arc, e.position, e.data.radius)) continue;
      if (!this.rays.isClear(chest, e.center)) continue;
      e.lastSwingHit[0] = swingId;
      this.damageEnemy(e, {
        damage: swing.damage,
        style: "strength",
        from: feet,
        knockback: swing.knockback,
        staggers: swing.staggers || e.data.hover > 0, // any blade hit rattles a drone
        shield: swing.breaksShield ? "breaks" : undefined,
        hitStop: swing.hitStop,
        shake: swing.shake,
        sound: swing.staggers ? "heavyHit" : "hit",
        how: "blade",
      });
    }
    this.internsSweep(swing, swingId, isNew);
    for (const crate of this.level.crates) {
      const at = crate.transformNode.position;
      if (this.sweptCrates.crates.has(crate) || Math.abs(at.y - chest.y) > 1.6) continue;
      if (!inSweep(feet, facing, swing.reach, swing.arc, at, 0.5)) continue;
      this.sweptCrates.crates.add(crate);
      crate.applyImpulse(heading(yawTo(feet, at)).scale(14 + swing.knockback * 7).addInPlaceFromFloats(0, 12, 0), at);
      this.sounds.play("hit");
    }
  }

  /** The interns' share of it. After his own hit: a kill he can make himself is his. */
  private internsSweep(swing: SwingData, swingId: number, isNew: boolean): void {
    this.interns.crew.forEach((i, n) => {
      if (isNew) this.fx.slash(i.feet, i.yaw, swing.reach, swing.arc, swing.name === "light 2", swing.staggers, VIOLET);
      this.internSweep(swing, swingId, i, n + 1);
    });
  }

  /** The same swing, by an intern: weaker, and it throws nobody off balance. */
  private internSweep(swing: SwingData, swingId: number, { feet, yaw }: Intern<Enemy>, who: number): void {
    const chest = feet.add(new Vector3(0, 1.1, 0));
    for (const e of [...this.enemies]) {
      if (e.lastSwingHit[who] === swingId || !this.enemies.includes(e)) continue;
      if (e.position.y > feet.y + 2.4 || e.position.y + e.data.height < feet.y - 0.3) continue;
      if (!inSweep(feet, yaw, swing.reach, swing.arc, e.position, e.data.radius) || !this.rays.isClear(chest, e.center)) continue;
      e.lastSwingHit[who] = swingId;
      this.damageEnemy(e, { damage: swing.damage * DELEGATION.share, style: "will", from: feet, knockback: swing.knockback * DELEGATION.share, staggers: false, hitStop: 0, shake: 0, sound: "hit", how: "blade",
        byIntern: true,
        bladeShare: DELEGATION.share });
    }
  }

  // ── Delegation ─────────────────────────────────────────────────────────────

  callInterns(feet: Vector3, yaw: number): void {
    this.interns.call(feet, yaw);
    this.sounds.play("interns");
    this.fx.burst(feet.add(new Vector3(0, 1.1, 0)), VIOLET, 14, 7);
  }

  /** @param quietly without a goodbye: he's knocked out, or gone */
  dismissInterns(quietly = true): void {
    if (!this.interns.isOn) return;
    const [first] = this.interns.crew;
    for (const i of this.interns.crew) this.fx.burst(i.feet.add(new Vector3(0, 1.1, 0)), VIOLET, 10, 5);
    if (!quietly) {
      this.hud.showWord(first.feet.add(new Vector3(0, 2, 0)), INTERN_GOODBYES[Math.floor(Math.random() * INTERN_GOODBYES.length)]);
      this.sounds.play("clockOut");
    }
    this.interns.dismiss();
  }

  /** The hero begins a swing: who takes which robot? */
  assignInterns(yaw: number, target: { position: Vector3 } | null): void {
    if (!this.interns.isOn) return;
    const chest = this.heroFeet.add(new Vector3(0, 1.1, 0));
    const near = this.enemies.filter((e) => Math.abs(e.position.y - this.heroFeet.y) < 2.4 && this.rays.isClear(chest, e.center, LAYER.world));
    this.interns.assign(this.heroFeet, yaw, near, near.find((e) => e.position === target?.position) ?? null);
  }

  private tickInterns(dt: number): void {
    const feet = this.heroFeet;
    const chest = feet.add(new Vector3(0, 1.1, 0));
    /** Not into walls, not out over an edge, and with both feet on the floor. When the hero jumps, they jump. */
    const reach = (goal: Vector3) => {
      const ahead = new Vector3(goal.x, chest.y, goal.z);
      const wall = this.rays.cast(chest, ahead, LAYER.world);
      if (wall) ahead.copyFrom(chest).addInPlace(new Vector3(goal.x - chest.x, 0, goal.z - chest.z).normalize().scale(Math.max(0, wall.distance - 0.45)));
      const floorAt = (p: Vector3) => this.rays.cast(p, p.add(new Vector3(0, -2.4, 0)), LAYER.world)?.point.y ?? null;
      if (!this.heroOnGround) return new Vector3(ahead.x, Math.max(floorAt(ahead) ?? -Infinity, feet.y), ahead.z);
      for (const share of [1, 0.66, 0.33]) {
        const p = Vector3.Lerp(chest, ahead, share);
        const y = floorAt(p);
        if (y !== null) return new Vector3(p.x, y, p.z);
      }
      return feet.clone();
    };
    if (!this.hero.upgrades.has("delegation")) this.dismissInterns(); // refunded
    const isOver = this.interns.tick(dt, feet, this.hero.facing, this.hero.blade.isBusy, this.hero.isAiming, (e) => this.enemies.includes(e), reach);
    if (isOver) this.dismissInterns(false);
  }

  /** What the crosshair points at. Starts level with the hero, so nothing behind him gets in the way. */
  aim(feet: Vector3): { point: Vector3; enemy: Enemy | null } {
    const eye = this.cam.camera.position;
    const look = this.cam.lookDirection;
    const skip = Math.max(0, Vector3.Dot(feet.add(new Vector3(0, 1.3, 0)).subtract(eye), look));
    const from = eye.add(look.scale(skip));
    const to = eye.add(look.scale(BLASTER.range));
    const wall = this.rays.cast(from, to);
    const first = this.trick?.hides ? null : this.firstEnemyHit(from, wall ? wall.point : to); // the crosshair gives nobody away
    return first ?? { point: wall ? wall.point : to, enemy: null };
  }

  /** The enemy a thumb most likely means: close to where the camera looks, and in sight. */
  aimHelp(range: number, degrees: number): Vector3 | null {
    const eye = this.cam.camera.position;
    let best: Vector3 | null = null;
    let bestScore = Infinity;
    for (const at of this.trick?.aimSpots ?? this.enemies.filter((e) => e.kind !== "dummy").map((e) => e.center)) {
      const to = at.subtract(eye);
      const distance = to.length();
      const angle = (Math.acos(Math.min(1, Vector3.Dot(to, this.cam.lookDirection) / distance)) * 180) / Math.PI;
      if (distance > range || angle > degrees || !this.rays.isClear(eye, at, LAYER.world)) continue;
      const score = angle + distance;
      if (score < bestScore) [best, bestScore] = [at, score];
    }
    return best;
  }

  fireHeroBolt(feet: Vector3, yaw: number, spreadDegrees: number, heat: number): void {
    const at = this.aim(feet).point;
    this.shoot(this.hand(feet, yaw), at, spreadDegrees, heat, null);
    for (const i of this.interns.crew) {
      const chest = i.feet.add(new Vector3(0, 1.28, 0));
      const muzzle = chest.add(new Vector3(Math.cos(i.yaw) * 0.19 + Math.sin(i.yaw) * 0.75, 0.17, Math.cos(i.yaw) * 0.75 - Math.sin(i.yaw) * 0.19));
      this.shoot(this.rays.isClear(chest, muzzle) ? muzzle : chest, at, spreadDegrees, heat, DELEGATION.share);
    }
    this.sounds.play(this.hero.gun.shot.sound);
    this.cam.addShake(this.hero.gun.kick);
  }

  /** @param share an intern's part of the damage, or null for the hero himself */
  private shoot(hand: Vector3, at: Vector3, spreadDegrees: number, heat: number, share: number | null): void {
    const look = this.cam.lookDirection;
    let dir = at.subtract(hand).normalize();
    if (share === null && Vector3.Dot(dir, look) < 0.3) dir = look; // aiming at something closer than the gun itself. The interns stand to the side: for them, sideways is right
    const spread = (spreadDegrees * Math.PI) / 180;
    const off = (by: number) => new Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).scale(by * 0.7);
    dir = dir.add(off(spread)).normalize();
    const { gun } = this.hero;
    const { spray } = gun;
    for (let i = 0; i < (spray?.drops ?? 1); i++) {
      // The first drop goes where you aim, the others around it.
      const way = spray && i > 0 ? dir.add(off((spray.cone * Math.PI) / 180 / 0.7)).normalize() : dir;
      const speed = gun.boltSpeed * (spray ? 0.9 + 0.2 * Math.random() : 1);
      const bolt = this.addBolt(hand.clone(), way.scale(speed), spray?.range ?? BLASTER.range, null, null, heat);
      bolt.gun = gun;
      bolt.damage = this.hero.shotDamage(heat);
      bolt.pierce = this.hero.upgrades.has("piercing") ? 1 : 0;
      bolt.jump = (gun.jump?.damage ?? 0) * this.hero.boost;
      if (share !== null) {
        bolt.style = "will";
        bolt.damage *= share;
        bolt.jump *= share;
        bolt.mesh.material = bolt.label ? (this.internStreakMat ??= this.streakMat(new Color3(0.8, 0.45, 1.5))) : this.internBoltMat;
      } else if (this.hero.isBoosted) this.gild(bolt);
    }
  }

  /** Double damage: gold, and bigger. */
  private gild(b: Bolt): void {
    b.mesh.material = b.label ? (this.goldStreakMat ??= this.streakMat(new Color3(1.5, 0.9, 0.15))) : this.goldBoltMat;
    b.mesh.scaling.setAll(1.35);
  }

  private get wellSize(): number {
    return this.hero.upgrades.has("bigWell") ? UP.bigWell.radius : 1;
  }

  /** Where a Gravity Well would open now: on the ground, where you look, in range, and never behind a wall. Null: nowhere. */
  wellSpot(feet: Vector3): Vector3 | null {
    return this.findWellSpot(feet)?.spot ?? null;
  }

  private findWellSpot(feet: Vector3): { spot: Vector3; isLimited: boolean } | null {
    const eye = this.cam.camera.position;
    const look = this.cam.lookDirection;
    const skip = Math.max(0, Vector3.Dot(feet.add(new Vector3(0, 1.3, 0)).subtract(eye), look));
    const from = eye.add(look.scale(skip));
    const to = eye.add(look.scale(BLASTER.range));
    const wall = this.rays.cast(from, to, LAYER.world);
    const enemy = this.firstEnemyHit(from, wall ? wall.point : to)?.enemy; // pointing at a robot means: under that robot
    const { spot, isLimited } = withinReach(feet, enemy ? enemy.position : wall ? wall.point : to);
    const drop = (x: number, y: number, z: number) => this.rays.cast(new Vector3(x, y, z), new Vector3(x, y - 14, z), LAYER.world)?.point ?? null;

    // Something you can see, up on a ledge or down below.
    const head = feet.add(new Vector3(0, 1.7, 0));
    const isGround = enemy !== undefined || (wall !== null && wall.normal.y > 0.6);
    if (isGround && !isLimited && this.rays.isClear(head, spot.add(new Vector3(0, 0.4, 0)), LAYER.world)) {
      const floor = drop(spot.x, spot.y + 0.4, spot.z);
      if (floor) return { spot: floor, isLimited };
    }
    // Otherwise straight ahead, up to the first wall.
    const chest = feet.add(new Vector3(0, 1.2, 0));
    const ahead = new Vector3(spot.x, chest.y, spot.z);
    const block = this.rays.cast(chest, ahead, LAYER.world);
    if (block) {
      const way = ahead.subtract(chest).normalize();
      ahead.copyFrom(chest).addInPlace(way.scale(Math.max(0, block.distance - 0.8)));
    }
    const floor = drop(ahead.x, ahead.y, ahead.z) ?? drop(feet.x, feet.y + 0.5, feet.z);
    return floor && { spot: floor, isLimited: isLimited || block !== null };
  }

  /** @param spot on the ground, from wellSpot */
  castWell(feet: Vector3, yaw: number, spot: Vector3): void {
    this.wells.push({
      ground: spot,
      position: spot.add(new Vector3(0, 1.2, 0)),
      open: -GRAVITY_WELL.flightTime,
      caught: new Map(),
      size: this.wellSize,
      look: new Drain(this.drains, spot, this.hand(feet, yaw), this.wellSize, (m) => (m.material = this.seedMat)),
    });
    this.sounds.play("throwWell");
  }

  /** Landing from a plunge (Downward Trend). */
  slam(feet: Vector3): void {
    const p = UP.plunge;
    for (const e of [...this.enemies]) {
      if (flatDistance(e.position, feet) > p.radius + e.data.radius || Math.abs(e.position.y - feet.y) > 2.2) continue;
      if (!this.rays.isClear(feet.add(new Vector3(0, 1, 0)), e.center, LAYER.world)) continue;
      this.damageEnemy(e, { damage: p.damage, style: "strength", from: feet, knockback: p.knockback, staggers: true, shield: "ignores", hitStop: p.hitStop, shake: 0, sound: null, how: "blade" });
    }
    for (const crate of this.level.crates) {
      const at = crate.transformNode.position;
      if (Vector3.Distance(at, feet) < p.radius) crate.applyImpulse(heading(yawTo(feet, at)).scale(45).addInPlaceFromFloats(0, 40, 0), at);
    }
    this.fx.blast(feet.add(new Vector3(0, 0.3, 0)), p.radius, ORANGE);
    this.fx.burst(feet.add(new Vector3(0, 0.3, 0)), ORANGE, 14, 8);
    this.cam.addShake(p.shake);
    this.sounds.play("heavyHit");
  }

  /** The power goes off around the hero instead of a knockout (Golden Parachute). */
  emergencyBlast(feet: Vector3): void {
    const look = new Drain(this.drains, feet.clone(), null, this.wellSize, () => {});
    look.burst(false); // a wave, but no geyser: you'd see nothing for half a second
    this.geysers.push(look);
    this.blast(feet.add(new Vector3(0, 1, 0)), this.wellSize);
    this.hud.announce("GOLDEN PARACHUTE", "Your severance package has been processed.");
    this.hud.hurt();
  }

  // ── What happens to the hero ───────────────────────────────────────────────

  heroWasHurt(damage: number): void {
    this.hitStop = Math.max(this.hitStop, 0.05);
    this.cam.addShake(0.35 + damage * 0.01);
    this.hud.hurt();
    this.sounds.play("hurt");
  }

  /** The guard went up in time. */
  heroParried(feet: Vector3, from: Vector3): void {
    this.hitStop = Math.max(this.hitStop, PARRY.hitStop);
    this.cam.addShake(PARRY.shake);
    const spot = feet.add(new Vector3(0, 1.25, 0)).addInPlace(heading(yawTo(feet, from)).scale(0.7));
    this.fx.burst(spot, GOLD, 16, 9);
    this.fx.blast(spot, 0.9, GOLD);
    this.hud.showWord(spot.add(new Vector3(0, 0.6, 0)), "PARRIED");
    this.sounds.play("parry");
  }

  heroWasKnockedOut(): void {
    this.sounds.play("knockout");
    this.sounds.music.sting("down");
    this.hud.announce("KNOCKED OUT", "Management has been notified. You'll wake up shortly.");
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  render(alpha: number, dt: number): void {
    for (const e of this.enemies) e.renderInterpolated(alpha, this.isFrozen ? 0 : dt);
    this.tidy(this.isFrozen ? 0 : dt);
    this.trick?.render(this.isFrozen ? 0 : dt);
    const back = this.isFrozen ? 0 : (1 - alpha) / TUNING.loop.tickRate; // draw between ticks, like the hero
    for (const b of this.bolts) {
      b.mesh.position = b.position.subtract(b.velocity.scale(back));
      if (!b.label) continue;
      // Out of the printer it's small. On the way it unfolds, and flutters a little.
      const { paper, roll } = b.label;
      paper.scaling.setAll(((b.gun?.shot.width ?? 0) / LABEL_WIDTH) * Math.min(1, 0.5 + b.flown * 0.2));
      paper.rotation.set(0.12, Math.PI + roll, roll + b.flown * 0.06 * Math.sign(roll));
    }
    const flow = this.isFrozen ? 0 : dt;
    for (const w of this.wells) w.look.update(flow, w.open - (w.open > 0 ? 0 : back));
    this.geysers = this.geysers.filter((g) => {
      if (g.fade(flow)) return true;
      g.dispose();
      return false;
    });
    const here = this.hero.isPlacing ? this.findWellSpot(this.heroFeet) : null;
    this.drains.showOutline(here?.spot ?? null, this.wellSize, here?.isLimited ?? false, dt);
  }

  holdStill(): void {
    this.isFrozen = true;
    for (const e of this.enemies) e.holdStill();
    this.interns.holdStill();
  }

  // ── Inside ─────────────────────────────────────────────────────────────────

  private tickEnemies(dt: number): void {
    let attackers = this.enemies.filter((e) => e.brain.isAttackingUpClose && !e.data.heavyweight).length;
    let shooters = this.enemies.filter((e) => e.data.hover > 0 && (e.brain.state === "windup" || e.brain.state === "attack")).length;
    for (const e of [...this.enemies]) {
      if (!this.enemies.includes(e)) continue; // gone since this loop began (Golden Parachute)
      const before = e.brain.state;
      e.tick(dt * (this.rule?.speed ?? 1), {
        heroFeet: this.heroFeet,
        heroVelocity: this.heroVelocity,
        heroOnGround: this.heroOnGround,
        heroIsDown: this.hero.isDown,
        mayAttack: e.data.heavyweight === true || (e.data.hover > 0 ? shooters < SHOOTERS_AT_ONCE : attackers < MELEE_ATTACKERS_AT_ONCE),
        others: this.enemies,
        nav: this.nav,
        rays: this.rays,
      });
      const { attack } = e.brain;
      if (attack && before !== "windup" && e.brain.state === "windup") {
        if (e.brain.isAttackingUpClose && !e.data.heavyweight) attackers++;
        if (e.data.hover > 0) shooters++;
        this.sounds.play(attack.canParry ? "warning" : "danger");
      }
      if (attack && e.brain.attackStarted) {
        if (this.trick?.has(e) && this.trick.attackBegan(e, attack)) {
          // the trick does it
        } else if (attack.boltSpeed > 0) this.enemyShoots(e, attack);
        else if (attack.shockwave) this.enemySlams(e, attack, attack.shockwave);
      }
      if (attack && attack.reach > 0 && e.brain.state === "attack" && !e.attackLanded) this.enemyStrikes(e, attack);
      if (e.hitWall) {
        e.hitWall = false;
        this.fx.burst(e.center.add(heading(e.facing)), STEEL, 24, 9);
        this.cam.addShake(0.6);
        this.sounds.play("heavyHit");
      }
      if (e.position.y < TUNING.world.killPlaneY) this.remove(e);
      // Machines have feet, too. You hear them behind you before you see them
      if (e.kind !== "dummy" && e.data.hover === 0) {
        const at = this.trod.get(e) ?? e.position.clone();
        if (flatDistance(at, e.position) > STRIDE) {
          this.hear("servo", e.position, e.data.heavyweight ? 1.6 : 1);
          at.copyFrom(e.position);
        }
        this.trod.set(e, at);
      }
    }
  }
  /** Where each of them took the last step. */
  private readonly trod = new WeakMap<Enemy, Vector3>();

  /** A sound from somewhere: fainter far away, and from its own side. @param least it never gets fainter than this */
  private hear(name: SoundName, at: Vector3, loud = 1, least = 0): void {
    const away = at.subtract(this.heroFeet);
    const side = heading(this.cam.yaw + Math.PI / 2);
    const d = Math.max(1, Math.hypot(away.x, away.z));
    const near = Math.max(least, Math.min(1, 1.15 - d / 26)) * loud;
    if (near > 0.04) this.sounds.play(name, near, Math.max(-0.8, Math.min(0.8, ((away.x * side.x + away.z * side.z) / d) * Math.min(1, d / 5))));
  }

  private enemyStrikes(e: Enemy, a: AttackData): void {
    if (!e.reachesHeight(this.heroFeet.y, this.heroOnGround)) return;
    if (!inSweep(e.position, e.facing, a.reach, a.arc, this.heroFeet, TUNING.hero.radius)) return;
    if (!this.rays.isClear(e.center, this.heroFeet.add(new Vector3(0, 1.2, 0)), LAYER.world)) return;
    const result = this.hurtHero(a.damage, e.position, a.canParry);
    if (result !== "missed") {
      e.attackLanded = true;
      if (this.trick?.has(e)) this.trick.struck(e, a, result);
    }
    if (result === "parried" && !this.trick?.isOpen(e)) {
      e.brain.stagger(e.data.parriedTime);
      e.push(heading(yawTo(this.heroFeet, e.position)).scale(5));
    }
  }

  /** A shock wave along the ground: get far away, jump, or roll through it. */
  private enemySlams(e: Enemy, a: AttackData, radius: number): void {
    this.fx.blast(e.position.add(new Vector3(0, 0.3, 0)), radius, VIOLET);
    this.fx.burst(e.position.add(new Vector3(0, 0.3, 0)), VIOLET, 24, 10);
    this.sounds.play("heavyHit");
    this.cam.addShake(0.5);
    for (const crate of this.level.crates) {
      const at = crate.transformNode.position;
      if (Vector3.Distance(at, e.position) < radius) crate.applyImpulse(heading(yawTo(e.position, at)).scale(45).addInPlaceFromFloats(0, 40, 0), at);
    }
    const above = this.heroFeet.y - e.position.y;
    if (flatDistance(e.position, this.heroFeet) > radius || above > (this.heroOnGround ? 2 : 0.35) || above < -1.2) return;
    if (!this.rays.isClear(e.center, this.heroFeet.add(new Vector3(0, 1.2, 0)), LAYER.world)) return;
    this.hurtHero(a.damage, e.position, a.canParry);
  }

  private enemyShoots(e: Enemy, a: AttackData): void {
    const muzzle = e.center.add(heading(e.facing).scale(e.data.radius + 0.15)).addInPlaceFromFloats(0, e.data.heavyweight ? 0.6 : 0, 0);
    const dir = this.heroFeet.add(new Vector3(0, 1.1, 0)).subtract(muzzle).normalize();
    const count = a.bolts ?? 1;
    for (let i = 0; i < count; i++) {
      const turn = ((i - (count - 1) / 2) * (a.spread ?? 0) * Math.PI) / 180;
      const aimed = new Vector3(dir.x * Math.cos(turn) + dir.z * Math.sin(turn), dir.y, dir.z * Math.cos(turn) - dir.x * Math.sin(turn));
      this.addBolt(muzzle.clone(), aimed.scale(a.boltSpeed), 40, a.damage, e);
    }
    this.hear("enemyShot", e.position, 1, 0.45);
  }

  /** A parried bolt turns around and becomes the hero's. */
  private sendBack(b: Bolt): void {
    const { damage, speed } = PARRY.returned;
    const home = b.owner && this.enemies.includes(b.owner) ? b.owner.center.subtract(b.position).normalize() : b.velocity.normalizeToNew().scale(-1);
    b.velocity = home.scale(b.velocity.length() * speed);
    b.enemyDamage = null;
    b.damage = damage;
    b.style = "strength";
    b.rangeLeft = 50;
    b.homing = b.owner;
    b.mesh.material = this.goldBoltMat;
    b.mesh.lookAt(b.position.add(b.velocity));
  }

  private tickBolts(dt: number): void {
    this.tally.clear();
    const jumped: Bolt[] = [];
    this.bolts = this.bolts.filter((b) => {
      if (b.homing && this.enemies.includes(b.homing)) {
        const speed = b.velocity.length();
        b.velocity = b.homing.center.subtract(b.position).normalize().scale(speed);
        b.mesh.lookAt(b.position.add(b.velocity));
      }
      if (b.gun?.spray && !b.homing) b.velocity.y -= b.gun.spray.fall * dt;
      const to = b.position.add(b.velocity.scale(dt));
      const wall = this.rays.cast(b.position, to);
      const end = wall ? wall.point : to;
      const caught = b.enemyDamage === null ? this.trick?.boltMeets(b.position, end, b.gun?.shieldWear ?? 1, b.style === "will") : null;
      if (caught) return this.endBolt(b, caught);
      if (b.enemyDamage === null) {
        for (let hit = this.firstEnemyHit(b.position, end, b.hit); hit; hit = this.firstEnemyHit(b.position, end, b.hit)) {
          b.hit.add(hit.enemy);
          const result = this.damageEnemy(hit.enemy, {
            damage: b.damage * farShare(b.gun, b.flown),
            style: b.style,
            from: b.position.subtract(b.velocity.scale(0.1)),
            knockback: b.gun?.knockback ?? BLASTER.knockback,
            wear: b.gun?.shieldWear,
            tally: b.gun?.spray !== undefined,
            staggers: false,
            hitStop: 0,
            shake: 0,
            sound: "hit",
            how: "bolt",
            byIntern: b.style === "will",
          });
          if (b.gun) this.label(b.gun, hit.enemy, b.position, b.velocity, b.label?.kind);
          if (result === "hit" && b.jump > 0) {
            const next = this.passOn(b, hit.enemy, hit.point);
            if (next) jumped.push(next);
            b.jump = 0;
          }
          if (result === "blocked" || b.pierce-- <= 0) return this.endBolt(b, hit.point);
        }
      } else if (lineHitsCapsule(b.position, end, this.heroFeet, TUNING.hero.height, TUNING.hero.radius) !== null) {
        const result = this.hurtHero(b.enemyDamage, b.position.subtract(b.velocity.scale(0.1)), true);
        if (result === "hit") return this.endBolt(b, end);
        if (result === "parried") {
          this.sendBack(b);
          return true;
        }
      }
      if (wall) {
        if (wall.body && this.level.crates.includes(wall.body)) wall.body.applyImpulse(b.velocity.scale(0.25), wall.point);
        return this.endBolt(b, wall.point);
      }
      b.position = to;
      b.flown += b.velocity.length() * dt;
      b.rangeLeft -= b.velocity.length() * dt;
      if (b.rangeLeft > 0) return true;
      b.mesh.dispose();
      return false;
    });
    this.bolts.push(...jumped);
    for (const { top, damage } of this.tally.values()) this.hud.showDamage(top, damage, false);
  }

  /** Kind Regards: the shot is copied in to the nearest other robot it can see. */
  private passOn(b: Bolt, from: Enemy, at: Vector3): Bolt | null {
    const range = b.gun?.jump?.range ?? 0;
    let next: Enemy | null = null;
    let nearest = range;
    for (const e of this.enemies) {
      const d = Vector3.Distance(at, e.center);
      if (e === from || b.hit.has(e) || d >= nearest || !this.rays.isClear(from.center, e.center, LAYER.world)) continue;
      [next, nearest] = [e, d];
    }
    if (!next) return null;
    const speed = b.velocity.length();
    const copy = this.makeBolt(at.clone(), next.center.subtract(at).normalize().scale(speed), range * 2, null);
    copy.gun = b.gun;
    copy.damage = b.jump;
    copy.style = b.style;
    if (b.style === "will") copy.mesh.material = this.internBoltMat;
    copy.homing = next;
    copy.hit.add(from);
    if (b.mesh.material === this.goldBoltMat) this.gild(copy);
    return copy;
  }

  private endBolt(b: Bolt, at: Vector3): false {
    this.fx.burst(at, b.enemyDamage !== null ? RED : b.gun ? new Color3(...b.gun.shot.color) : CYAN, 4, 3);
    b.mesh.dispose();
    return false;
  }

  /** The hit leaves its paperwork. */
  private label(gun: Gun, enemy: Enemy, from: Vector3, velocity: Vector3, kind?: number): void {
    const stickers = this.stickersOf(gun);
    if (stickers) enemy.stick(stickers, from, velocity, kind);
  }

  private stickersOf(gun: Gun): Stickers | null {
    if (!gun.marks) return null;
    let stickers = this.stickers.get(gun);
    if (!stickers) this.stickers.set(gun, (stickers = new Stickers(this.scene, gun.marks)));
    return stickers;
  }

  private tickWells(dt: number): void {
    const g = GRAVITY_WELL;
    this.wells = this.wells.filter((w) => {
      const wasOpen = w.open >= 0;
      w.open += dt;
      if (w.open < 0) return true;
      if (!wasOpen && this.trick?.wellOpens(w.ground)) {
        w.look.dispose();
        return false;
      }
      if (!wasOpen) this.sounds.play("well");

      for (const e of w.caught.keys()) if (!this.enemies.includes(e)) w.caught.delete(e);
      for (const e of this.enemies) {
        if (w.caught.has(e) || e.isRooted || e.data.heavyweight) continue; // once caught, there's no way out
        if (Vector3.Distance(e.center, w.position) > g.radius * w.size || !this.rays.isClear(w.position, e.center, LAYER.world)) continue;
        w.caught.set(e, yawTo(w.position, e.center));
        e.brain.hurt(true);
        this.earn("will", XP.perCatch);
      }
      const held = [...w.caught.keys()];
      turnSlots([...w.caught.values()], dt).forEach((angle, i) => {
        const e = held[i];
        w.caught.set(e, angle);
        e.caughtTicks = 2; // stays "caught" through the pop, which comes right after the pull ends
        e.caughtBy = whirlVelocity(w.ground, e.center, e.data.height / 2, angle, w.open);
      });
      for (const crate of this.level.crates) {
        const pull = w.position.subtract(crate.transformNode.position);
        const distance = pull.length();
        if (distance > g.radius * w.size || distance < 0.1) continue;
        crate.applyForce(pull.scale(g.cratePull / distance), crate.transformNode.position);
        crate.setLinearVelocity(crate.getLinearVelocity().scale(0.96)); // spiral in, don't orbit
      }
      if (w.open < g.duration) return true;
      w.look.burst(true);
      this.geysers.push(w.look);
      this.blast(w.position, w.size, w.caught);
      return false;
    });
  }

  /** The pop at the end of a Gravity Well. */
  private blast(at: Vector3, size: number, held?: ReadonlyMap<Enemy, number>): void {
    const g = GRAVITY_WELL;
    const radius = g.popRadius * size;
    for (const e of [...this.enemies]) {
      // Whoever was held gets it, even if he's just passing behind a pillar.
      if (!held?.has(e) && (Vector3.Distance(e.center, at) > radius || !this.rays.isClear(at, e.center, LAYER.world))) continue;
      this.damageEnemy(e, {
        damage: g.popDamage,
        style: "will",
        from: at,
        knockback: g.popKnockback,
        staggers: true,
        shield: "ignores",
        hitStop: g.hitStop,
        shake: g.shake,
        sound: null,
        how: "well",
      });
      e.launch(g.popLift);
    }
    for (const crate of this.level.crates) {
      const place = crate.transformNode.position;
      const away = place.subtract(at);
      if (away.length() > radius) continue;
      crate.applyImpulse(away.normalize().scale(70).addInPlaceFromFloats(0, 35, 0), place);
    }
    this.fx.burst(at, VIOLET, 22, 11);
    this.sounds.play("pop");
    this.cam.addShake(g.shake);
  }

  private damageEnemy(e: Enemy, hit: Hit): "hit" | "blocked" {
    const top = e.center.add(new Vector3(0, e.data.height / 2 + 0.2, 0));
    if (e.brain.state === "rage") {
      this.hud.showWord(top, "IN A MEETING"); // can't be hurt while changing tactics
      return "blocked";
    }
    const trick = this.trick?.has(e) ? this.trick : null;
    if (trick && !trick.hit(e, { how: hit.how, byIntern: hit.byIntern ?? false, staggers: hit.staggers, worth: hit.wear ?? 1, from: hit.from })) return "blocked";
    let share = 1;
    if (hit.shield !== "ignores" && e.blocks(hit.from)) {
      const spot = e.center.add(heading(e.facing).scale(e.data.radius + 0.3));
      const breaks = hit.shield === "breaks" || (hit.style === "skill" && e.wearShield(hit.wear));
      this.fx.burst(spot, STEEL, breaks ? 18 : 5, breaks ? 9 : 5);
      this.sounds.play(breaks ? "shieldBreak" : "clang");
      if (!breaks) {
        this.hud.showWord(top, "BLOCKED");
        e.brain.hurt(false); // it does notice
        return "blocked";
      }
      this.hud.showWord(top, "SHIELD DOWN");
      share = 0.5;
      e.brain.stagger(e.data.shield?.brokenTime ?? 0);
    }
    const bonus = e.caughtTicks > 0 && this.hero.upgrades.has("vulnerable") ? UP.vulnerable.damage : 1;
    // Nobody skips the second phase, however hard the hit.
    const two = e.brain.phase === 1 ? e.data.phaseTwo : undefined;
    const most = two ? e.health.current - e.health.max * two.at : Infinity;
    const damage = Math.min(hit.damage * bonus * share * (this.rule?.dealt ?? 1) * (hit.style === "strength" ? this.hero.comfort.blade : 1), most);
    if (e.kind === "dummy" && damage >= e.health.current) e.health.refill(); // so that every hit counts in full
    const dealt = e.health.damage(damage);
    if (dealt === 0) return "hit";
    const isDummy = e.kind === "dummy";
    if (isDummy) this.practice.hit(dealt);
    else this.earn(hit.style, dealt * XP.perDamage);

    if (two && dealt >= most - 1e-6) this.startPhaseTwo(e, two.helpers);
    else e.brain.hurt(hit.staggers);
    // Enemies standing exactly on the center still need a direction to fly in.
    const away = flatDistance(hit.from, e.position) > 0.05 ? yawTo(hit.from, e.position) : Math.random() * Math.PI * 2;
    e.push(heading(away).scale(hit.knockback * (this.rule?.knockback ?? 1) * (trick ? 0.35 : 1))); // whoever lies there stays there
    e.flash();

    if (hit.tally) this.tally.set(e, { damage: (this.tally.get(e)?.damage ?? 0) + dealt, top });
    else this.hud.showDamage(top, dealt, hit.staggers);
    this.fx.burst(e.center, hit.style === "will" ? VIOLET : hit.style === "skill" ? CYAN : ORANGE, hit.staggers ? 8 : 4, 5);
    this.hitStop = Math.max(this.hitStop, hit.hitStop);
    if (hit.shake > 0) this.cam.addShake(hit.shake);
    if (hit.sound) this.sounds.play(hit.sound);

    if (!e.health.isDead) return "hit";
    if (isDummy) {
      e.health.refill(); // a dummy never complains
      return "hit";
    }
    this.earn(hit.style, e.data.killXp);
    this.hero.onKill(hit.style === "strength" ? 1 : hit.bladeShare ?? 0);
    this.fx.burst(e.center, ORANGE, 18, 9);
    this.fx.blast(e.center, 1.4, ORANGE);
    this.hear("death", e.position, 1, 0.5);
    const blow = heading(away).scale(hit.staggers ? 1 : 0.6);
    this.remove(e, blow);
    if (this.isFighting && (e.data.heavyweight || this.foesLeft === 0)) this.onLastBlow?.(e);
    if (e.data.heavyweight) {
      // Without a manager, the contractors go home.
      for (const helper of this.enemies.filter((x) => x.kind !== "dummy")) {
        this.fx.burst(helper.center, ORANGE, 12, 8);
        this.remove(helper, heading(Math.random() * Math.PI * 2).scale(0.5));
      }
      this.fx.blast(e.center, 5, GOLD);
      this.fx.burst(e.center, GOLD, 40, 14);
      this.sounds.play("knockout");
      this.cam.addShake(1);
    }
    return "hit";
  }

  /** Half health: the boss pauses, pushes everyone back and calls for help. */
  private startPhaseTwo(e: Enemy, helpers: EnemyKind[]): void {
    e.brain.enrage();
    this.hud.announce("RESTRUCTURING", `${this.bossName} is bringing in contractors.`);
    this.fx.blast(e.center, 6, RED);
    this.cam.addShake(0.8);
    this.sounds.play("rage");
    if (flatDistance(e.position, this.heroFeet) < 6) this.hero.shoveAway(e.position, this.heroFeet, 11);
    const spots = [...this.level.enemySpawns].sort((a, b) => flatDistance(b, this.heroFeet) - flatDistance(a, this.heroFeet));
    helpers.forEach((kind, i) => this.spawn(kind, spots[i % spots.length]).brain.wake());
  }

  private firstEnemyHit(from: Vector3, to: Vector3, except?: Set<Enemy>): { point: Vector3; enemy: Enemy } | null {
    let best: { t: number; enemy: Enemy } | null = null;
    for (const enemy of this.enemies) {
      if (except?.has(enemy)) continue;
      const t = lineHitsCapsule(from, to, enemy.position, enemy.data.height, enemy.data.radius);
      if (t !== null && (!best || t < best.t)) best = { t, enemy };
    }
    return best && { point: Vector3.Lerp(from, to, best.t), enemy: best.enemy };
  }

  /** The gun hand, or the chest when the hand would be inside a wall. */
  private hand(feet: Vector3, yaw: number): Vector3 {
    const chest = feet.add(new Vector3(0, 1.28, 0));
    // Someone right in front of the barrel: start at the chest, or the shot would begin behind them.
    const ahead = heading(yaw);
    const inTheWay = this.enemies.some((e) => {
      const to = e.center.subtract(chest);
      return Vector3.Dot(to, ahead) > -0.2 && Math.hypot(to.x, to.z) < 1.1 + e.data.radius && Math.abs(to.y) < 1.5;
    });
    if (inTheWay) return chest;
    // The muzzle. Aiming up or down turns it around the waist, 1 m up.
    const p = this.cam.pitch;
    const up = 0.45 * Math.cos(p) - 0.75 * Math.sin(p);
    const out = 0.75 * Math.cos(p) + 0.45 * Math.sin(p);
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const muzzle = feet.add(new Vector3(0, 1 + up, 0)).addInPlace(right.scale(0.19)).addInPlace(ahead.scale(out));
    return this.rays.isClear(chest, muzzle) ? muzzle : chest;
  }

  private addBolt(from: Vector3, velocity: Vector3, range: number, enemyDamage: number | null, owner: Enemy | null = null, heat = 0): Bolt {
    const bolt = this.makeBolt(from, velocity, range, enemyDamage, owner, heat);
    this.bolts.push(bolt);
    return bolt;
  }

  private makeBolt(from: Vector3, velocity: Vector3, range: number, enemyDamage: number | null, owner: Enemy | null = null, heat = 0): Bolt {
    const fromHero = enemyDamage === null;
    const { shot } = this.hero.gun;
    let mesh: Mesh;
    let label: Bolt["label"] = null;
    const stickers = fromHero && shot.shape === "label" ? this.stickersOf(this.hero.gun) : null;
    if (stickers) {
      mesh = this.streak(this.hero.gun);
      const kind = stickers.pick();
      label = { paper: stickers.fly(kind, mesh, shot.width), kind, roll: (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.2) };
    } else if (!fromHero) mesh = MeshBuilder.CreateBox("bolt", { width: 0.2, height: 0.2, depth: 0.5 }, this.scene);
    else if (shot.shape === "drop") mesh = MeshBuilder.CreateSphere("bolt", { diameterX: shot.width, diameterY: shot.height, diameterZ: shot.length, segments: 4 }, this.scene);
    else if (shot.shape === "ring") {
      mesh = MeshBuilder.CreateTorus("bolt", { diameter: shot.width, thickness: shot.height, tessellation: 20 }, this.scene);
      mesh.bakeTransformIntoVertices(Matrix.RotationX(Math.PI / 2)); // flies hole first
    } else mesh = MeshBuilder.CreateBox("bolt", { width: shot.width, height: shot.height, depth: shot.length }, this.scene);
    if (!label) mesh.material = fromHero ? this.boltMat(this.hero.gun, heat) : this.enemyBoltMat;
    mesh.isPickable = false;
    mesh.position.copyFrom(from);
    mesh.lookAt(from.add(velocity));
    const bolt: Bolt = { position: from, velocity, rangeLeft: range, enemyDamage, owner, style: "skill", damage: 0, pierce: 0, hit: new Set(), homing: null, gun: null, flown: 0, jump: 0, label, mesh };
    return bolt;
  }

  /** One material per gun, and a few steps in between for one whose shots get hotter. */
  private boltMat(gun: Gun, heat: number): StandardMaterial {
    const { color, hotColor } = gun.shot;
    const step = hotColor ? Math.round(heat * 4) / 4 : 0;
    const key = `${gun.name} ${step}`;
    let m = this.boltMats.get(key);
    if (!m) this.boltMats.set(key, (m = this.glow("heroBolt", Color3.Lerp(new Color3(...color), new Color3(...(hotColor ?? color)), step))));
    return m;
  }

  /** A streak of light that fades out behind the shot. Two flat ones, crossed, so it shows from every side. */
  private streak(gun: Gun): Mesh {
    let first = this.streaks.get(gun);
    if (!first) {
      const { height, length, color } = gun.shot;
      first = new Mesh("bolt", this.scene);
      const [x, end] = [height / 2, height / 12];
      first.setVerticesData(VertexBuffer.PositionKind, [-x, 0, 0, x, 0, 0, end, 0, -length, -end, 0, -length, 0, -x, 0, 0, x, 0, 0, end, -length, 0, -end, -length]);
      first.setVerticesData(VertexBuffer.NormalKind, [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]);
      const [bright, gone] = [[1, 1, 1, 1], [0, 0, 0, 1]];
      first.setVerticesData(VertexBuffer.ColorKind, [bright, bright, gone, gone, bright, bright, gone, gone].flat());
      first.setIndices([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
      first.material = this.streakMat(new Color3(...color));
      first.metadata = { dark: true }; // the glow layer doesn't know that it fades
      first.setEnabled(false);
      this.streaks.set(gun, first);
    }
    const copy = first.clone("bolt");
    copy.setEnabled(true);
    return copy;
  }

  private streakMat(color: Color3): StandardMaterial {
    const m = this.glow("streak", color);
    m.alphaMode = 1; // adds its light to what's behind it
    m.alpha = 0.999;
    m.disableDepthWrite = true;
    m.backFaceCulling = false;
    return m;
  }

  spawn(kind: EnemyKind, at: Vector3, mod?: EnemyMod): Enemy {
    const e = new Enemy(kind, this.scene, at, this.models, this.level.shadows, this.level.glow, mod);
    e.facing = yawTo(at, this.heroFeet);
    this.enemies.push(e);
    return e;
  }

  /** @param blow which way he was hit: then he falls over. Without it he's simply gone */
  private remove(e: Enemy, blow?: Vector3): void {
    const i = this.enemies.indexOf(e);
    if (i < 0) return;
    this.enemies.splice(i, 1);
    if (this.trick?.has(e)) this.trick.gone(e);
    if (!blow || !realLook.on) return e.dispose();
    const floor = this.rays.cast(e.center, e.center.add(new Vector3(0, -30, 0)), LAYER.world)?.point.y;
    e.collapse(blow, Math.max(0, floor === undefined ? e.data.hover * 0.9 : e.position.y - floor - 0.03));
    this.wrecks.push(e);
    while (this.wrecks.length > WRECKS) this.wrecks.shift()?.dispose();
  }
  /** Falling over, sparking, and gone. */
  private tidy(dt: number): void {
    for (const e of [...this.wrecks]) {
      const was = e.fallen;
      if (!e.fall(dt)) {
        this.wrecks.splice(this.wrecks.indexOf(e), 1);
        e.dispose();
        continue;
      }
      if (was < 1 && e.fallen >= 1) this.hear("clang", e.position, e.data.heavyweight ? 1 : 0.7, 0.2);
      if (Math.random() < dt * 5) this.fx.burst(e.chest.addInPlaceFromFloats((Math.random() - 0.5) * 0.6, 0.15, (Math.random() - 0.5) * 0.6), Math.random() < 0.5 ? ORANGE : STEEL, 3, 4);
    }
  }

  private glow(name: string, color: Color3): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true;
    m.emissiveColor = color;
    return m;
  }
}

/** The enemies in a wave. After the written ones, waves keep growing up to 10, and every sixth is a boss. */
export function waveList(index: number): EnemyKind[] {
  if (index < WAVES.length) return WAVES[index];
  if ((index + 1) % WAVES.length === 0) return ["boss", ...(["rusher", "shield"] as const).slice(0, Math.floor(index / WAVES.length))];
  const list = [...ENDLESS_WAVE];
  for (let i = WAVES.length + 1; i <= index && list.length < 10; i++) list.push((["rusher", "drone", "shield"] as const)[i % 3]);
  return list;
}

function describe(kinds: EnemyKind[]): string {
  const names: [EnemyKind, string][] = [["chair", "Chair"], ["boss", "Regional Manager"], ["shield", "Compliance officer"], ["rusher", "Rusher"], ["drone", "drone"]];
  return names.map(([kind, one]) => {
    const n = kinds.filter((k) => k === kind).length;
    if (kind === "boss" && n > 0) return `${ENEMIES.boss.name} would like a word`;
    return n === 0 ? "" : `${n} ${one}${n > 1 ? "s" : ""}`;
  }).filter(Boolean).join(" + ");
}
