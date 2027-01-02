// ─────────────────────────────────────────────────────────────────────────────
// ENEMY — an enemy's body: physics capsule, steering, looks.
// Its Brain decides what it wants; this carries it out.
// ─────────────────────────────────────────────────────────────────────────────

import type { EnemyMod } from "../config/workData";
import { TRICK_OF, TRICKS } from "../config/trickData";
import {
  CharacterSupportedState,
  PhysicsCharacterController,
  Vector3,
  type Color3,
  type GlowLayer,
  type Scene,
  type ShadowGenerator,
  type TransformNode,
} from "../core/babylon";
import { ENEMIES, type AttackData, type EnemyData, type EnemyKind } from "../config/combatData";
import { Health } from "../combat/health";
import { angleBetween, flatDistance, yawTo } from "../combat/targeting";
import { TUNING } from "../config/tuning";
import { lerpAngle, moveToward } from "../core/math";
import { LAYER, type WorldRays } from "../core/physics";
import { Brain, type Move } from "./brain";
import type { Act } from "./enemyPose";
import type { EnemyModels } from "./enemyModels";
import { EnemyView } from "./enemyView";
import type { Navigation } from "./nav";
import type { Stickers } from "./stickers";

const DOWN = new Vector3(0, -1, 0);
const NO_GRAVITY = Vector3.Zero();

export interface EnemyContext {
  heroFeet: Vector3;
  /** Flat, in m/s. */
  heroVelocity: Vector3;
  heroOnGround: boolean;
  heroIsDown: boolean;
  mayAttack: boolean;
  others: readonly Enemy[];
  nav: Navigation;
  rays: WorldRays;
}

/** What a trick (combat/tricks/) tells him to do. Without any, he decides for himself. */
export interface Orders {
  /** Go and stand here. */
  goTo?: Vector3;
  /** This attack, now. Null: no attacks. */
  attack?: AttackData | null;
  /** Moved like this, in m/s, whatever his legs say. Gravity doesn't count. */
  drive?: Vector3;
}

/** Seconds: a last moment on his feet, falling, lying there, sinking away. */
const COLLAPSE = { still: 0.1, falls: 0.55, lies: 1.7, sinks: 0.7 };

export class Enemy {
  readonly data: EnemyData;
  readonly health: Health;
  readonly brain: Brain;
  /** Feet position at the latest tick. */
  readonly position = new Vector3();
  facing = 0;
  /** The last swing that hit this enemy, so one swing hits it once: the hero's, and each intern's. */
  readonly lastSwingHit = [-1, -1, -1];
  /** This attack has already hit the hero. */
  attackLanded = false;
  /** Just ran into a wall. The fight notices, and makes some noise. */
  hitWall = false;
  /** Held by a Gravity Well: can't think or act. Set again on every tick it's caught. */
  caughtBy: Vector3 | null = null;
  /** Above 0 while in a well's grip. */
  caughtTicks = 0;
  orders: Orders = {};
  /** Something a robot usually doesn't do. */
  act: Act | null = null;

  private controller: PhysicsCharacterController;
  private view: EnemyView;
  private prev = new Vector3();
  private prevFacing = 0;
  private walk = new Vector3();
  private knock = new Vector3();
  private fallSpeed = 0;
  /** Seconds left in which the ground doesn't count: just thrown into the air. */
  private liftOff = 0;
  private isAirborne = false;
  /** Which way around obstacles, and around the hero, this one prefers. */
  private side = Math.random() < 0.5 ? 1 : -1;
  /** Where to walk next, and seconds until looking for a way again. */
  private waypoint: Vector3 | null = null;
  private untilReplan = Math.random() * 0.3;
  /** For noticing that we're walking but not getting anywhere. */
  private readonly lastProgress = new Vector3();
  private untilProgressCheck = 0.6;
  private sidestepLeft = 0;
  /** Bolts the shield has taken lately. */
  private shieldWear = 0;
  private sinceShieldHit = Infinity;
  /** Seconds a charge has been stuck against something. */
  private blockedFor = 0;

  /** Where a point of his body is now. Measured on the model from the floor, in meters, moving along with this part. */
  spot(part: string, x: number, y: number, z: number): Vector3 {
    return this.view.spot(part, x, y, z);
  }

  /** What he wears on top of everything turns with this. */
  get anchor(): TransformNode {
    return this.view.turner;
  }

  /** A shot leaves a label. */
  stick(stickers: Stickers, from: Vector3, velocity: Vector3, kind?: number): void {
    this.view.stick(stickers, from, velocity, this.center, kind);
  }

  repaint(color: Color3): void {
    this.view.repaint(color);
  }

  constructor(readonly kind: EnemyKind, scene: Scene, feet: Vector3, models: EnemyModels, shadows: ShadowGenerator, glow: GlowLayer, mod: EnemyMod = {}) {
    this.data = modified(ENEMIES[kind], mod);
    this.health = new Health(this.data.health);
    this.brain = new Brain(this.data);
    this.controller = new PhysicsCharacterController(
      feet.add(new Vector3(0, this.data.height / 2 + this.data.hover + 0.1, 0)),
      { capsuleHeight: Math.max(this.data.height, this.data.radius * 2 + 0.01), capsuleRadius: this.data.radius },
      scene,
    );
    this.controller.shape.filterMembershipMask = LAYER.fighter;
    this.controller.shape.filterCollideMask = LAYER.world | LAYER.crate;
    this.controller.maxCharacterSpeedForSolver = 30;
    this.controller.characterStrength = this.data.heavyweight ? 4000 : 300;
    this.view = new EnemyView(kind, { ...ENEMIES[kind], attacks: this.data.attacks, heavyweight: this.data.heavyweight }, scene, models, shadows, glow, mod.size, mod.look);
    this.readPosition();
    this.prev.copyFrom(this.position);
  }

  get isRooted(): boolean {
    return this.data.speed === 0;
  }

  /** A bolt hit the shield. @param by most guns count as one bolt. @returns true when that was one too many. */
  wearShield(by = 1): boolean {
    const { shield } = this.data;
    if (!shield) return false;
    this.shieldWear = this.sinceShieldHit > shield.recoverTime ? by : this.shieldWear + by;
    this.sinceShieldHit = 0;
    if (this.shieldWear < shield.bolts - 1e-6) return false;
    this.shieldWear = 0;
    return true;
  }

  /** Is the shield between this enemy and an attack coming from there? */
  blocks(from: Vector3): boolean {
    const { shield } = this.data;
    if (!shield || this.caughtTicks > 0 || !["idle", "chase", "windup"].includes(this.brain.state)) return false;
    return angleBetween(this.facing, yawTo(this.position, from)) < (shield.arc * Math.PI) / 360;
  }

  /** The middle of the body. */
  get center(): Vector3 {
    return new Vector3(this.position.x, this.position.y + this.data.height / 2, this.position.z);
  }

  tick(dt: number, ctx: EnemyContext): void {
    this.prev.copyFrom(this.position);
    this.prevFacing = this.facing;
    this.caughtTicks = Math.max(0, this.caughtTicks - 1);

    const distance = flatDistance(this.position, ctx.heroFeet);
    const heroChest = ctx.heroFeet.add(new Vector3(0, 1.2, 0));
    let move: Move = "stay";
    if (!this.caughtBy) {
      const canSeeHero = distance < this.data.noticeRange && ctx.rays.isClear(this.center, heroChest);
      move = this.brain.tick(dt, {
        distance,
        canSeeHero,
        sameLevel: this.reachesHeight(ctx.heroFeet.y, ctx.heroOnGround),
        mayAttack: ctx.mayAttack,
        heroIsDown: ctx.heroIsDown,
        order: this.orders.attack,
        atGoal: this.orders.goTo && flatDistance(this.position, this.orders.goTo) < 0.6,
      });
      if (this.brain.attackStarted) this.attackLanded = false;
    }

    // Keep watching the hero, except in the last moments before and during an
    // attack: the direction is locked then, so a well-timed dodge works.
    const { state } = this.brain;
    const locked = state === "attack" || state === "stagger" || state === "recover" || this.brain.windupProgress > 0.75;
    if (state !== "idle" && !locked && !this.caughtBy) {
      // A leap aims where the hero is going, not where he is. Just walking on isn't enough to dodge it.
      const lead = state === "windup" ? this.brain.attack?.leadTime ?? 0 : 0;
      const target = ctx.heroFeet.add(ctx.heroVelocity.scale(lead));
      const goal = yawTo(this.position, target);
      const wanted = angleBetween(this.facing, goal) * (1 - Math.exp(-10 * dt));
      if (wanted > 1e-6) this.facing = lerpAngle(this.facing, goal, (1 - Math.exp(-10 * dt)) * Math.min(1, (this.data.turnSpeed * dt) / wanted));
    }

    this.sinceShieldHit += dt;
    this.untilReplan -= dt;
    this.sidestepLeft -= dt;
    this.untilProgressCheck -= dt;
    if (move !== "approach" || this.caughtBy) {
      this.lastProgress.copyFrom(this.position);
      this.untilProgressCheck = 0.6;
    }
    // Even a charging boss looks where he's going: no floor ahead counts as a wall.
    const edge = move === "leap" && this.data.heavyweight === true && !this.hasFloorAhead(ctx.rays);
    const { drive } = this.orders;
    const want = this.caughtBy ?? drive ?? (edge ? Vector3.Zero() : this.wantedVelocity(move, distance, ctx));
    const snap = this.caughtBy || drive || move === "leap" ? 1 : 1 - Math.exp(-9 * dt);
    this.walk.x += (want.x - this.walk.x) * snap;
    this.walk.z += (want.z - this.walk.z) * snap;
    this.knock.scaleInPlace(Math.exp(-7 * dt));

    this.moveBody(dt, ctx);
    this.caughtBy = null;

    // Ran into a wall at full speed: that hurts its pride, and stuns it.
    const stun = move === "leap" ? this.brain.attack?.wallStun : undefined;
    const went = flatDistance(this.prev, this.position) / dt;
    this.blockedFor = stun && (edge || (this.brain.seconds > 0.15 && went < Math.hypot(want.x, want.z) * 0.3)) ? this.blockedFor + dt : 0;
    if (stun && this.blockedFor > 0.05) {
      this.blockedFor = 0;
      this.brain.hitWall(stun);
      this.hitWall = true;
    }
  }

  /** Pushed by a hit, in m/s. Pushes add up, but never beyond the strongest one. */
  push(velocity: Vector3): void {
    if (this.isRooted || this.data.heavyweight) return;
    const limit = Math.max(this.knock.length(), velocity.length());
    this.knock.addInPlace(velocity);
    if (this.knock.length() > limit) this.knock.normalize().scaleInPlace(limit);
  }

  /** Thrown straight up, in m/s. Hovering ones find their own way back down. */
  launch(speed: number): void {
    if (this.isRooted || this.data.heavyweight || this.data.hover > 0) return;
    this.fallSpeed = -speed;
    this.liftOff = 0.1;
    this.caughtBy = null; // the well lets go on this very tick
  }

  /**
   * Can a melee attack reach a hero at this height? A hero standing on something low
   * (crates, a beacon) is in reach. One in the middle of a jump isn't: that's a fair dodge.
   */
  reachesHeight(heroY: number, heroOnGround: boolean): boolean {
    const above = heroY - this.position.y;
    return above > -1.2 && above < (heroOnGround ? 2.4 : 1.2);
  }

  flash(seconds?: number): void {
    this.view.flash(seconds);
  }

  renderInterpolated(alpha: number, dt: number): void {
    this.flourish = Math.max(0, this.flourish - dt);
    this.view.update(dt, Vector3.Lerp(this.prev, this.position, alpha), lerpAngle(this.prevFacing, this.facing, alpha), {
      state: this.flourish > 0 ? "rage" : this.brain.state,
      attack: this.brain.attack,
      seconds: this.brain.seconds,
      windup: this.brain.windupProgress,
      raging: this.brain.phase === 2,
      health: this.health.fraction,
      speed: this.act === "onBack" ? 5 : this.caughtTicks > 0 || this.act ? 0 : Math.hypot(this.walk.x, this.walk.z), // on his back, his legs go on walking
      act: this.act,
      tumbles: this.caughtTicks > 0 || this.isAirborne,
    });
  }

  holdStill(): void {
    this.prev.copyFrom(this.position);
    this.prevFacing = this.facing;
  }

  /** Seconds since he was beaten, and which way he goes. */
  private down = -1;
  private blow = Vector3.Zero();
  /** 0 on his feet, 1 on the floor. */
  fallen = 0;

  /** How far below him the floor was when he was beaten. */
  drop = 0;
  private fallsFor = COLLAPSE.falls;

  /** Beaten: nobody bumps into him anymore, he only falls over. @param drop how far below him the floor is */
  collapse(blow: Vector3, drop: number): void {
    this.down = 0;
    this.drop = drop;
    this.fallsFor = Math.max(COLLAPSE.falls, Math.sqrt(drop / 7)); // from high up it takes longer
    this.blow = blow;
    this.controller.dispose();
  }
  /** His chest while he falls: where the sparks come from. */
  get chest(): Vector3 {
    const h = this.data.height * 0.6;
    const a = this.fallen * (Math.PI / 2);
    return this.position.add(this.blow.normalizeToNew().scale(Math.sin(a) * h)).addInPlaceFromFloats(0, Math.cos(a) * h + 0.1 - this.fallen ** 2 * this.drop, 0);
  }
  /** Every drawn frame after that. @returns false: he's gone */
  fall(dt: number): boolean {
    this.down += dt;
    const { still, lies, sinks } = COLLAPSE;
    const falls = this.fallsFor;
    const t = this.down - still;
    const drops = this.data.hover > 0;
    const share = Math.min(1, Math.max(0, t / falls));
    // Slowly, then all at once, and a little bounce
    const after = Math.max(0, t - falls);
    const bounce = after > 0 ? Math.abs(Math.sin(after * 17)) * 0.07 * Math.exp(-after * 9) : 0;
    this.fallen = share;
    const sunk = Math.max(0, t - falls - lies) / sinks;
    const slide = this.blow.scale(Math.min(share, 1) * 0.55);
    const feet = this.position.add(slide);
    feet.y -= share * share * this.drop - (drops ? bounce * 2 : 0);
    feet.y -= sunk * (this.data.radius * 2 + 0.25);
    const shiver = (1 - share) * 0.05 * Math.sin(this.down * 61);
    this.view.update(dt * (1 - 0.8 * share), feet, this.facing + shiver, { state: "stagger", attack: null, seconds: 9, windup: 0, raging: false, health: 0, speed: 0, act: null, tumbles: false });
    this.view.lean(this.blow, drops ? share * 0.5 : Math.max(0, share ** 2.2 - bounce) * (Math.PI / 2) * 0.97, this.data.radius * 0.62 * share, this.down);
    return sunk < 1;
  }

  get isDressed(): boolean {
    return this.view.isDressed;
  }
  get face(): Vector3 {
    return this.view.face ?? this.position.add(new Vector3(0, this.data.height * 0.9, 0));
  }
  /** For a moment he shows who he is. */
  flourish = 0;

  dispose(): void {
    if (this.down < 0) this.controller.dispose();
    this.view.dispose();
  }

  private wantedVelocity(move: Move, distance: number, ctx: EnemyContext): Vector3 {
    const speed = this.data.speed;
    const toHero = yawTo(this.position, ctx.heroFeet);
    let want: Vector3;
    switch (move) {
      case "stay":
        want = Vector3.Zero();
        break;
      case "leap":
        // Stop just short of the hero instead of flying through.
        want = distance > this.data.radius + 0.45 || this.brain.attack?.wallStun ? heading(this.facing).scale(this.brain.attack?.lungeSpeed ?? 0) : Vector3.Zero();
        break;
      case "approach":
        want = this.unstick(this.approach(ctx)).scale(speed);
        break;
      case "backOff":
        want = this.steerAround(toHero + Math.PI, ctx.rays).scale(speed);
        break;
      case "circle":
        want = this.steerAround(toHero + (Math.PI / 2) * this.side, ctx.rays).scale(speed * 0.45);
        break;
    }
    // Keep a little space from each other, and from the hero. Nobody pushes the boss, or a charge, aside.
    if (this.isRooted || this.data.heavyweight || (move === "leap" && this.brain.attack?.wallStun)) return want;
    for (const o of ctx.others) {
      if (o !== this) want.addInPlace(this.keepApart(o.position, this.data.radius + o.data.radius + 0.4));
    }
    return want.addInPlace(this.keepApart(ctx.heroFeet, this.data.radius + TUNING.hero.radius + 0.25));
  }

  private hasFloorAhead(rays: WorldRays): boolean {
    const ahead = this.position.add(heading(this.facing).scale(this.data.radius + 1)).addInPlaceFromFloats(0, 1, 0);
    return rays.cast(ahead, ahead.add(new Vector3(0, -2.5, 0)), LAYER.world) !== null;
  }

  private keepApart(from: Vector3, gap: number): Vector3 {
    const d = flatDistance(this.position, from);
    if (d >= gap || Math.abs(this.position.y - from.y) > 2) return Vector3.Zero();
    const away = d > 0.01 ? yawTo(from, this.position) : this.side;
    return heading(away).scale((1 - d / gap) * 12);
  }

  /** Direction to go to get to the hero. */
  private approach(ctx: EnemyContext): Vector3 {
    const goal = this.orders.goTo ?? ctx.heroFeet;
    let from = this.position;
    if (this.data.hover > 0) {
      const sees = ctx.rays.isClear(this.center, ctx.heroFeet.add(new Vector3(0, 1.2, 0)), LAYER.world);
      if (sees) return this.steerAround(yawTo(this.position, ctx.heroFeet), ctx.rays);
      // Something is in between: take the way a walker would, above the same floor.
      const floor = ctx.rays.cast(this.center, this.center.add(new Vector3(0, -12, 0)), LAYER.world);
      from = floor ? floor.point : this.position;
    }
    // Finding a way costs some work, so do it a few times per second, not on every tick.
    const arrived = this.waypoint !== null && flatDistance(this.position, this.waypoint) < 0.5;
    if (this.untilReplan <= 0 || arrived || !this.waypoint) {
      const big = this.data.heavyweight === true;
      this.waypoint = ctx.nav.next(from, goal, big) ?? (big ? ctx.nav.next(from, goal) : null) ?? goal;
      this.untilReplan = 0.3;
    }
    return heading(yawTo(this.position, this.waypoint));
  }

  /**
   * The map only knows walls, not crates. If we've been walking for a moment without
   * getting anywhere, something is in the way: step around it, trying the other side next time.
   */
  private unstick(way: Vector3): Vector3 {
    if (this.untilProgressCheck <= 0) {
      if (flatDistance(this.position, this.lastProgress) < 0.4) {
        this.sidestepLeft = 0.5;
        this.side = -this.side as 1 | -1;
      }
      this.lastProgress.copyFrom(this.position);
      this.untilProgressCheck = 0.6;
    }
    return this.sidestepLeft > 0 ? heading(Math.atan2(way.x, way.z) + 1.9 * this.side) : way;
  }

  /** The most direct way that isn't blocked by a wall right ahead. */
  private steerAround(yaw: number, rays: WorldRays): Vector3 {
    const from = this.position.add(new Vector3(0, 0.6, 0));
    for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1]) {
      const dir = heading(yaw + turn * this.side);
      const wall = rays.cast(from, from.add(dir.scale(1.8)));
      if (!wall || wall.normal.y > 0.6) {
        if (Math.abs(turn) >= 1) this.side = turn > 0 ? this.side : (-this.side as 1 | -1); // keep going the same way around
        return dir; // clear, or a slope we can walk on
      }
    }
    return Vector3.Zero();
  }

  private moveBody(dt: number, ctx: EnemyContext): void {
    const v = this.walk.add(this.knock);
    const support = this.controller.checkSupport(dt, DOWN);
    if (this.orders.drive && !this.caughtBy) {
      v.y = this.orders.drive.y;
      this.fallSpeed = 0;
      this.controller.setVelocity(v);
      this.controller.integrate(dt, support, NO_GRAVITY);
    } else if (this.data.hover > 0) {
      const lifted = this.caughtBy ? this.caughtBy.y : null;
      const floor = ctx.rays.cast(this.center, this.center.add(new Vector3(0, -30, 0)));
      const ground = floor ? floor.point.y : 0;
      const height = Math.max(ground, ctx.heroFeet.y - 0.4) + this.data.hover;
      v.y = lifted ?? moveToward(0, (height - this.position.y) * 3, 4);
      this.controller.setVelocity(v);
      this.controller.integrate(dt, support, NO_GRAVITY);
    } else {
      this.liftOff = Math.max(0, this.liftOff - dt);
      const onGround = support.supportedState === CharacterSupportedState.SUPPORTED && this.liftOff === 0;
      this.fallSpeed = this.caughtBy ? 0 : onGround ? 0.5 : this.fallSpeed + TUNING.world.gravity * dt;
      this.isAirborne = !onGround && (this.isAirborne || this.liftOff > 0 || this.caughtBy !== null);
      v.y = this.caughtBy ? this.caughtBy.y : -this.fallSpeed;
      this.controller.setVelocity(v);
      this.controller.integrate(dt, support, this.caughtBy ? NO_GRAVITY : new Vector3(0, -TUNING.world.gravity, 0));
    }
    this.readPosition();
  }

  private readPosition(): void {
    const c = this.controller.getPosition();
    this.position.set(c.x, c.y - this.data.height / 2 - (this.data.hover > 0 ? 0 : this.controller.keepDistance * 2), c.z);
  }
}

function heading(yaw: number): Vector3 {
  return new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
}

/** The same robot, but bigger, faster, tougher... for bounties. */
export function modified(d: EnemyData, { health = 1, size = 1, speed = 1, damage = 1, look }: EnemyMod): EnemyData {
  const trick = look && TRICK_OF[look];
  if (trick) return { ...d, radius: d.radius * size, height: d.height * size, ...TRICKS[trick].enemy };
  if (health === 1 && size === 1 && speed === 1 && damage === 1) return d;
  return {
    ...d,
    health: d.health * health, radius: d.radius * size, height: d.height * size, speed: d.speed * speed,
    attacks: d.attacks.map((a) => ({ ...a, damage: a.damage * damage, reach: a.reach > 0 ? a.reach + d.radius * (size - 1) * 1.5 : a.reach })),
  };
}
