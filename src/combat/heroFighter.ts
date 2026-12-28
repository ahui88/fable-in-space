// ─────────────────────────────────────────────────────────────────────────────
// HERO FIGHTER — the hero's fighting half: blade, dodge, blaster, power, health.
//
// Every tick it gets what the player wants (CombatIntent), decides what really
// happens, and tells the hero how that changes movement. What happens to the
// rest of the world (who gets hit, bolts, the well) goes through CombatWorld.
//
// Who wins when two things want to happen at once:
//   knocked out  >  parrying  >  rolling  >  blade  >  blaster  >  walking
// ─────────────────────────────────────────────────────────────────────────────

import { Vector3 } from "../core/babylon";
import { BLADE, BLASTER, GRAVITY_WELL, HERO_COMBAT, PARRY, XP, type SwingData } from "../config/combatData";
import type { Gun } from "../config/gunData";
import { DELEGATION } from "../config/internData";
import { UPGRADE_VALUES as UP } from "../config/upgradeData";
import type { Fighter, FightContext, FightMotion } from "../hero/hero";
import type { FighterPose, HeroAction } from "../hero/heroAnimator";
import { Arsenal } from "./arsenal";
import { Blade } from "./blade";
import { BlasterHeat, heatOf } from "./blasterHeat";
import type { CombatWorld } from "./combatWorld";
import { Dodge } from "./dodge";
import { Health } from "./health";
import { Parry } from "./parry";
import { angleBetween, flatDistance, pickTarget, yawTo } from "./targeting";
import { ALMOST_ZERO, Cooldowns, PressBuffer } from "./timers";
import { Upgrades } from "./upgrades";
import { XpPools } from "./xp";

export const GRAVITY_WELL_NAME = "gravityWell";
export const DELEGATION_NAME = "delegation";

const heading = (yaw: number) => new Vector3(Math.sin(yaw), 0, Math.cos(yaw));

export class HeroFighter implements Fighter {
  readonly health = new Health(HERO_COMBAT.maxHealth);
  readonly blade = new Blade({ ...BLADE, bufferTime: HERO_COMBAT.bufferTime });
  readonly dodge = new Dodge(HERO_COMBAT.dodge, HERO_COMBAT.dodgeBufferTime);
  readonly parry = new Parry(PARRY, HERO_COMBAT.bufferTime);
  /** His blasters. In the story this is the one from the save. */
  arsenal = new Arsenal();
  readonly heat = new BlasterHeat(heatOf(this.arsenal.gun));
  readonly cooldowns = new Cooldowns();
  readonly xp = new XpPools();
  readonly upgrades = new Upgrades(this.xp);
  /** Times knocked out. Lasting scars will grow out of this in Milestone 3. */
  knockouts = 0;

  /** Called when the hero wakes up after a knockout, to move him to safety. */
  onWakeUp: () => void = () => {};

  private world: CombatWorld | null = null;
  /** Pressed during a roll, the power goes off when the roll ends. */
  private powerBuffer = new PressBuffer(HERO_COMBAT.dodge.duration);
  private castBuffer = new PressBuffer(HERO_COMBAT.dodge.duration);
  private internBuffer = new PressBuffer(HERO_COMBAT.dodge.duration);
  /** Which way he's facing. The interns look the same way. */
  facing = 0;
  isAiming = false;
  private placing = false;
  /** Where to look while casting. */
  private castYaw = 0;
  private downLeft = 0;
  private safeLeft = 0;
  private sinceHurt = Infinity;
  private sinceShot = Infinity;
  private sinceWell = Infinity;
  private sinceParry = Infinity;
  private guardYaw = 0;
  private rollDirection = new Vector3();
  private rollsBackward = false;
  private swingYaw = 0;
  private lungeSpeed = 0;
  private wasOverheated = false;
  private pendingShove: Vector3 | null = null;
  private usedAirDodge = false;
  /** Seconds of double blaster damage left (Just-in-Time Delivery). */
  private boostLeft = 0;
  /** Slamming down from the air, and the short pause after landing. */
  private isPlunging = false;
  /** Seconds the latest attack press has been held. */
  private attackHeldFor = 0;
  private slamPause = 0;

  connect(world: CombatWorld): void {
    this.world = world;
  }

  get isBoosted(): boolean {
    return this.boostLeft > ALMOST_ZERO;
  }

  get gun(): Gun {
    return this.arsenal.gun;
  }

  /** @param heat of the gun just before the shot */
  shotDamage(heat: number): number {
    const { damage, hotDamage = damage } = this.gun;
    return (damage + (hotDamage - damage) * heat) * this.boost;
  }

  get boost(): number {
    return this.isBoosted ? UP.perfectDodge.damage : 1;
  }

  /** The casino's house rules can shorten the wait. */
  wellWait = 1;
  /** What a good meal and a good night do. */
  readonly comfort = { blade: 1, well: 1, xp: 1 };

  get wellCooldown(): number {
    return this.wellWait * this.comfort.well * (this.upgrades.has("quickWell") ? UP.quickWell.cooldown : GRAVITY_WELL.cooldown);
  }

  /** An enemy went down. @param bladeShare 1 for his own blade, an intern's part for theirs, 0 for anything else */
  onKill(bladeShare: number): void {
    if (this.upgrades.has("bladeHeal")) this.health.heal(UP.bladeHeal.health * bladeShare);
  }

  get isDown(): boolean {
    return this.downLeft > ALMOST_ZERO;
  }

  tick(dt: number, ctx: FightContext): FightMotion {
    const world = this.world as CombatWorld;
    const { intent, onGround, steer } = ctx;
    this.sinceHurt += dt;
    this.sinceShot += dt;
    this.sinceWell += dt;
    this.sinceParry += dt;
    this.cooldowns.tick(dt);
    this.facing = ctx.facingYaw;
    this.isAiming = intent.stance === "aim";

    if (this.isDown) return this.lieDown(dt);
    this.safeLeft = Math.max(0, this.safeLeft - dt);
    this.boostLeft = Math.max(0, this.boostLeft - dt);
    this.slamPause = Math.max(0, this.slamPause - dt);
    if (onGround) this.usedAirDodge = false;
    if (this.isPlunging && onGround) {
      this.isPlunging = false;
      this.slamPause = UP.plunge.recovery;
      world.slam(ctx.feet);
    }
    this.attackHeldFor = intent.bladeHeld && !intent.lightAttack ? this.attackHeldFor + dt : 0;
    if (this.isPlunging || this.slamPause > ALMOST_ZERO) {
      this.parry.tick(dt, ctx.parryPressed, () => false);
      this.rememberPresses(dt, ctx);
      return this.motion(ctx);
    }
    // ── Parry ──
    const guards = this.parry.tick(dt, ctx.parryPressed, () => !this.dodge.isRolling && this.blade.cancelForDodge());
    if (guards) {
      this.guardYaw = world.threatYaw(ctx.feet) ?? ctx.cameraYaw;
      world.sounds.play("guard");
    }
    if (this.parry.isBusy) {
      this.rememberPresses(dt, ctx);
      return this.motion(ctx);
    }

    if (this.sinceHurt > HERO_COMBAT.regenDelay) this.health.heal(HERO_COMBAT.regenPerSecond * dt);

    // ── Dodge ──
    const rolled = this.dodge.tick(dt, ctx.dodgePressed, () => {
      const canRollHere = onGround || (this.upgrades.has("airDodge") && !this.usedAirDodge);
      return canRollHere && this.blade.cancelForDodge();
    });
    if (rolled) {
      this.usedAirDodge = !onGround;
      this.rollsBackward = steer.lengthSquared() < 0.01;
      this.rollDirection = this.rollsBackward ? heading(ctx.facingYaw + Math.PI) : steer.clone();
      world.sounds.play("dodge");
    }

    // ── Blade ──
    const aiming = intent.stance === "aim";
    this.blade.tick(dt, {
      pressed: intent.lightAttack,
      held: intent.bladeHeld,
      onGround,
      mayStart: !this.dodge.isRolling && !aiming,
      airCombo: this.upgrades.has("airCombo"),
    });
    // Still holding the same press after a swing in the air: slam down. (A new tap means: next hit of the combo.)
    const holdsOn = this.attackHeldFor >= UP.plunge.holdTime && this.blade.phase === "recovery";
    if (this.upgrades.has("plunge") && !onGround && holdsOn && this.cooldowns.use("plunge", UP.plunge.cooldown)) {
      this.blade.reset();
      this.isPlunging = true;
      world.sounds.play("heavySwing");
      return this.motion(ctx);
    }
    if (this.blade.started) this.beginSwing(ctx, world);
    if (this.blade.phase === "active") world.bladeSweep(this.swing, this.blade.swingId, ctx.feet, this.swingYaw);

    // ── Blaster ──
    this.heat.use(heatOf(this.gun));
    const heatBefore = this.heat.heat;
    this.heat.shotHeat = this.upgrades.has("coolRunning") ? UP.coolRunning.heat : 1;
    const trigger = intent.firing && !this.dodge.isRolling && !this.blade.isBusy;
    if (this.heat.tick(dt, trigger)) {
      this.sinceShot = 0;
      const moving = steer.lengthSquared() > 0.01;
      world.fireHeroBolt(ctx.feet, ctx.cameraYaw, !onGround ? BLASTER.spread.airborne : moving ? BLASTER.spread.moving : BLASTER.spread.standing, heatBefore);
    }
    if (this.heat.isOverheated && !this.wasOverheated) world.sounds.play("overheat");
    this.wasOverheated = this.heat.isOverheated;

    // ── Gravity Well ── The first press arms it, a click casts it. Only casting uses it up.
    this.powerBuffer.tick(dt, intent.power1);
    this.castBuffer.tick(dt, intent.cast);
    if (intent.putAway) this.putAway();
    if (!this.dodge.isRolling) {
      if (this.powerBuffer.waiting && this.placing) this.putAway();
      else if (this.powerBuffer.waiting && this.cooldowns.isReady(GRAVITY_WELL_NAME)) {
        this.powerBuffer.clear();
        this.placing = true;
        world.sounds.play("wellReady");
      }
      if (this.placing && this.castBuffer.waiting) this.cast(ctx, world);
    }

    // ── Delegation ── Nothing to aim: they come at once, even in the middle of a roll.
    this.internBuffer.tick(dt, intent.power2);
    if (this.internBuffer.waiting && this.upgrades.has("delegation") && this.cooldowns.use(DELEGATION_NAME, DELEGATION.cooldown)) {
      this.internBuffer.clear();
      world.callInterns(ctx.feet, ctx.facingYaw);
    }

    return this.motion(ctx);
  }

  get isPlacing(): boolean {
    return this.placing;
  }

  /** The next click is meant for the power: it's armed, or will be as soon as this roll or parry is over. */
  get wantsClick(): boolean {
    return this.placing || (this.powerBuffer.waiting && this.cooldowns.isReady(GRAVITY_WELL_NAME));
  }

  /** Not now after all. Costs nothing. */
  putAway(): void {
    if (this.placing) this.world?.sounds.play("wellAway");
    this.placing = false;
    this.powerBuffer.clear();
    this.castBuffer.clear();
  }

  private cast(ctx: FightContext, world: CombatWorld): void {
    this.castBuffer.clear();
    const spot = world.wellSpot(ctx.feet);
    if (!spot || !this.cooldowns.use(GRAVITY_WELL_NAME, this.wellCooldown)) return;
    this.placing = false;
    this.sinceWell = 0;
    this.castYaw = flatDistance(ctx.feet, spot) > 0.3 ? yawTo(ctx.feet, spot) : ctx.cameraYaw;
    world.castWell(ctx.feet, this.castYaw, spot);
  }

  /** Busy with something else, but what's pressed now follows right after. */
  private rememberPresses(dt: number, { intent, dodgePressed, onGround }: FightContext): void {
    this.dodge.tick(dt, dodgePressed, () => false);
    this.blade.tick(dt, { pressed: intent.lightAttack, held: intent.bladeHeld, onGround, mayStart: false });
    this.powerBuffer.tick(0, intent.power1); // however long this takes, it isn't forgotten
    this.castBuffer.tick(0, intent.cast);
    this.internBuffer.tick(0, intent.power2);
    if (intent.putAway) this.putAway();
    this.heat.tick(dt, false);
  }

  /** Only for playtesting. */
  isUnhurtable = false;

  /**
   * Something tries to hurt the hero.
   * @param canParry some attacks can only be avoided
   * @returns whether it connected ("missed" means: rolled through, safe, or already down).
   */
  hurt(damage: number, from: Vector3, feet: Vector3, canParry = false): "hit" | "missed" | "parried" {
    const world = this.world as CombatWorld;
    if (this.isDown || this.safeLeft > ALMOST_ZERO) return "missed";
    if (this.dodge.isSafe) {
      if (this.upgrades.has("perfectDodge")) {
        if (!this.isBoosted) world.sounds.play("perfect");
        this.boostLeft = UP.perfectDodge.seconds;
        this.heat.reset();
      }
      return "missed";
    }
    if (canParry && this.parry.isGuarding && angleBetween(this.guardYaw, yawTo(feet, from)) < (PARRY.arc * Math.PI) / 360) {
      this.parry.succeed();
      this.sinceParry = 0;
      this.safeLeft = PARRY.safeTime;
      this.xp.earn("strength", XP.perParry);
      world.heroParried(feet, from);
      return "parried";
    }
    if (this.isUnhurtable) damage = 0; // still knocked about, so a fight feels the same
    if (damage >= this.health.current && this.upgrades.has("lastChance") && this.cooldowns.use(GRAVITY_WELL_NAME, this.wellCooldown)) {
      const { health, safeTime } = UP.lastChance;
      this.placing = false;
      if (this.health.current > health) this.health.damage(this.health.current - health);
      else this.health.heal(health - this.health.current);
      this.sinceHurt = 0;
      this.safeLeft = safeTime;
      this.blade.interrupt();
      world.emergencyBlast(feet);
      return "hit";
    }
    this.health.damage(damage);
    this.sinceHurt = 0;
    this.blade.interrupt();
    this.parry.reset();
    this.pendingShove = heading(yawTo(from, feet)).scale(6);
    world.heroWasHurt(damage);
    if (this.health.isDead) {
      this.knockouts++;
      this.downLeft = HERO_COMBAT.knockoutTime;
      this.blade.reset();
      this.dodge.reset();
      this.parry.reset();
      this.heat.reset();
      this.putAway();
      this.internBuffer.clear();
      world.dismissInterns();
      this.isPlunging = false;
      this.slamPause = 0;
      this.boostLeft = 0;
      world.heroWasKnockedOut();
    }
    return "hit";
  }

  /** Back on the spawn pad: whatever was going on is over. */
  respawned(): void {
    this.putAway();
    this.isPlunging = false;
    this.slamPause = 0;
    this.blade.reset();
    this.dodge.reset();
    this.parry.reset();
  }

  /** Pushed back without being hurt. */
  shoveAway(from: Vector3, feet: Vector3, speed: number): void {
    if (!this.isDown) this.pendingShove = heading(yawTo(from, feet)).scale(speed);
  }

  /** A push the hero should feel, once. */
  takeShove(): Vector3 | null {
    const s = this.pendingShove;
    this.pendingShove = null;
    return s;
  }

  /** What the animation needs to know. */
  get pose(): FighterPose {
    const b = this.blade;
    return {
      action: this.action,
      bladePower: b.isBusy && b.isHeavy && b.phase !== "recovery" ? (b.phase === "windup" ? b.progress : 1) : 0,
      bladeLength: this.upgrades.has("longBlade") ? UP.longBlade.reach : 1,
      boosted: this.isBoosted,
      gun: this.arsenal.held,
      heat: this.heat.heat,
      overheated: this.heat.isOverheated,
      sinceShot: this.sinceShot,
      sinceWell: this.sinceWell,
      sinceHurt: this.sinceHurt,
      sinceParry: this.sinceParry,
    };
  }

  private get action(): HeroAction | null {
    const b = this.blade;
    if (this.isDown) return { kind: "down", seconds: HERO_COMBAT.knockoutTime - this.downLeft };
    if (this.parry.isBusy) return { kind: "parry", seconds: this.parry.seconds };
    if (this.dodge.isRolling) return { kind: "roll", progress: this.dodge.progress, backward: this.rollsBackward };
    if (this.isPlunging) return { kind: "plunge" };
    if (this.slamPause > ALMOST_ZERO) return { kind: "slam", seconds: UP.plunge.recovery - this.slamPause };
    if (b.isBusy) return { kind: "swing", id: b.swingId, name: b.swing.name, phase: b.phase, progress: b.progress };
    return null;
  }

  /** The swing in progress, with upgrades applied. */
  private get swing(): SwingData {
    const s = this.blade.swing;
    return this.upgrades.has("longBlade") ? { ...s, reach: s.reach * UP.longBlade.reach } : s;
  }

  private beginSwing(ctx: FightContext, world: CombatWorld): void {
    const { swing } = this.blade;
    const steering = ctx.steer.lengthSquared() > 0.01;
    const direction = steering ? yawTo(Vector3.Zero(), ctx.steer) : ctx.cameraYaw;
    const target = pickTarget(ctx.feet, direction, world.targets(ctx.feet), BLADE.assist);
    this.swingYaw = target ? yawTo(ctx.feet, target.position) : direction;
    world.assignInterns(this.swingYaw, target);

    let lunge = swing.lunge;
    if (target) {
      const gap = flatDistance(ctx.feet, target.position) - BLADE.assist.stopDistance;
      lunge = Math.min(BLADE.assist.maxLunge, Math.max(0, gap));
    }
    this.lungeSpeed = lunge / (swing.windup + swing.active);
    world.sounds.play(this.blade.isHeavy ? "charge" : "swing");
  }

  private motion(ctx: FightContext): FightMotion {
    if (this.isPlunging) return { velocity: Vector3.Zero(), faceYaw: null, canJump: false, fall: -UP.plunge.speed, isDown: false };
    if (this.slamPause > ALMOST_ZERO) return { velocity: Vector3.Zero(), faceYaw: null, canJump: false, fall: 1, isDown: false };
    if (this.parry.isBusy) return { velocity: ctx.onGround ? Vector3.Zero() : null, faceYaw: this.guardYaw, canJump: false, fall: 1, isDown: false };
    if (this.dodge.isRolling) {
      return {
        velocity: this.rollDirection.scale(this.dodge.speed),
        faceYaw: this.rollsBackward ? null : yawTo(Vector3.Zero(), this.rollDirection),
        canJump: false,
        fall: this.usedAirDodge ? 0 : 1,
        isDown: false,
      };
    }
    if (this.blade.isBusy) {
      const stepping = this.blade.phase !== "recovery";
      return {
        // In the air you keep flying; on the ground a swing takes over your feet.
        velocity: ctx.onGround ? heading(this.swingYaw).scale(stepping ? this.lungeSpeed : 0) : null,
        faceYaw: this.swingYaw,
        canJump: false,
        fall: this.upgrades.has("airCombo") ? UP.airCombo.fall : 1,
        isDown: false,
      };
    }
    return { velocity: null, faceYaw: this.sinceWell < 0.25 ? this.castYaw : null, canJump: true, fall: 1, isDown: false };
  }

  private lieDown(dt: number): FightMotion {
    this.downLeft -= dt;
    if (!this.isDown) {
      this.health.refill();
      this.cooldowns.clear();
      this.safeLeft = HERO_COMBAT.wakeUpSafeTime;
      this.onWakeUp();
    }
    return { velocity: Vector3.Zero(), faceYaw: null, canJump: false, fall: 1, isDown: true };
  }
}
