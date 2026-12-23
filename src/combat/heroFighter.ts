// ─────────────────────────────────────────────────────────────────────────────
// HERO FIGHTER — the hero's fighting half: blade, dodge, blaster, power, health.
//
// Every tick it gets what the player wants (CombatIntent), decides what really
// happens, and tells the hero how that changes movement. What happens to the
// rest of the world (who gets hit, bolts, the well) goes through CombatWorld.
//
// Who wins when two things want to happen at once:
//   knocked out  >  rolling  >  blade  >  blaster  >  walking
// ─────────────────────────────────────────────────────────────────────────────

import { Vector3 } from "../core/babylon";
import { BLADE, BLASTER, GRAVITY_WELL, HERO_COMBAT, type SwingData } from "../config/combatData";
import { UPGRADE_VALUES as UP } from "../config/upgradeData";
import type { Fighter, FightContext, FightMotion } from "../hero/hero";
import type { WeaponPose } from "../hero/weaponView";
import { Blade } from "./blade";
import { BlasterHeat } from "./blasterHeat";
import type { CombatWorld } from "./combatWorld";
import { Dodge } from "./dodge";
import { Health } from "./health";
import { flatDistance, pickTarget, yawTo } from "./targeting";
import { ALMOST_ZERO, Cooldowns, PressBuffer } from "./timers";
import { Upgrades } from "./upgrades";
import { XpPools, type Style } from "./xp";

export const GRAVITY_WELL_NAME = "gravityWell";

const lerpNumber = (a: number, b: number, t: number) => a + (b - a) * t;
const heading = (yaw: number) => new Vector3(Math.sin(yaw), 0, Math.cos(yaw));

export class HeroFighter implements Fighter {
  readonly health = new Health(HERO_COMBAT.maxHealth);
  readonly blade = new Blade({ ...BLADE, bufferTime: HERO_COMBAT.bufferTime });
  readonly dodge = new Dodge(HERO_COMBAT.dodge, HERO_COMBAT.dodgeBufferTime);
  readonly heat = new BlasterHeat(BLASTER);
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
  private downLeft = 0;
  private safeLeft = 0;
  private sinceHurt = Infinity;
  private sinceShot = Infinity;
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

  get boltDamage(): number {
    return BLASTER.damage * (this.isBoosted ? UP.perfectDodge.damage : 1);
  }

  get wellCooldown(): number {
    return this.upgrades.has("quickWell") ? UP.quickWell.cooldown : GRAVITY_WELL.cooldown;
  }

  /** An enemy went down. */
  onKill(style: Style): void {
    if (style === "strength" && this.upgrades.has("bladeHeal")) this.health.heal(UP.bladeHeal.health);
  }

  get isDown(): boolean {
    return this.downLeft > ALMOST_ZERO;
  }

  tick(dt: number, ctx: FightContext): FightMotion {
    const world = this.world as CombatWorld;
    const { intent, onGround, steer } = ctx;
    this.sinceHurt += dt;
    this.sinceShot += dt;
    this.cooldowns.tick(dt);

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
      // Busy, but remember what's pressed now, so it follows right after.
      this.dodge.tick(dt, ctx.dodgePressed, () => false);
      this.blade.tick(dt, { pressed: intent.lightAttack, held: intent.bladeHeld, onGround, mayStart: false });
      this.powerBuffer.tick(dt, intent.power1);
      this.heat.tick(dt, false);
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
    this.heat.shotHeat = this.upgrades.has("coolRunning") ? UP.coolRunning.heat : 1;
    const trigger = intent.firing && !this.dodge.isRolling && !this.blade.isBusy;
    if (this.heat.tick(dt, trigger)) {
      this.sinceShot = 0;
      const moving = steer.lengthSquared() > 0.01;
      world.fireHeroBolt(ctx.feet, ctx.cameraYaw, !onGround ? BLASTER.spread.airborne : moving ? BLASTER.spread.moving : BLASTER.spread.standing);
    }
    if (this.heat.isOverheated && !this.wasOverheated) world.sounds.play("overheat");
    this.wasOverheated = this.heat.isOverheated;

    // ── Gravity Well ──
    this.powerBuffer.tick(dt, intent.power1);
    if (this.powerBuffer.waiting && !this.dodge.isRolling && this.cooldowns.use(GRAVITY_WELL_NAME, this.wellCooldown)) {
      this.powerBuffer.clear();
      world.throwWell(ctx.feet, ctx.cameraYaw);
    }

    return this.motion(ctx);
  }

  /**
   * Something tries to hurt the hero.
   * @returns whether it connected ("missed" means: rolled through, safe, or already down).
   */
  hurt(damage: number, from: Vector3, feet: Vector3): "hit" | "missed" {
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
    if (damage >= this.health.current && this.upgrades.has("lastChance") && this.cooldowns.use(GRAVITY_WELL_NAME, this.wellCooldown)) {
      const { health, safeTime } = UP.lastChance;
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
    this.pendingShove = heading(yawTo(from, feet)).scale(6);
    world.heroWasHurt(damage);
    if (this.health.isDead) {
      this.knockouts++;
      this.downLeft = HERO_COMBAT.knockoutTime;
      this.blade.reset();
      this.dodge.reset();
      this.heat.reset();
      this.powerBuffer.clear();
      this.isPlunging = false;
      this.slamPause = 0;
      this.boostLeft = 0;
      world.heroWasKnockedOut();
    }
    return "hit";
  }

  /** Back on the spawn pad: whatever was going on is over. */
  respawned(): void {
    this.isPlunging = false;
    this.slamPause = 0;
    this.blade.reset();
    this.dodge.reset();
  }

  /** A push the hero should feel, once. */
  takeShove(): Vector3 | null {
    const s = this.pendingShove;
    this.pendingShove = null;
    return s;
  }

  get pose(): WeaponPose {
    let roll = 0;
    let crouch = 0;
    if (this.dodge.isRolling) {
      const p = this.dodge.progress;
      roll = p * Math.PI * 2 * (this.rollsBackward ? -1 : 1);
      crouch = Math.sin(p * Math.PI) * 0.35;
    } else if (this.slamPause > ALMOST_ZERO) {
      crouch = 0.35;
    } else if (this.isDown) {
      const p = Math.min(1, (HERO_COMBAT.knockoutTime - this.downLeft) / 0.35);
      roll = (-Math.PI / 2) * p;
      crouch = 0.55 * p;
    }
    return {
      roll,
      crouch,
      bladeYaw: this.isDown ? null : this.bladeYaw(),
      bladePower: this.blade.isBusy && this.blade.isHeavy && this.blade.phase !== "recovery" ? this.blade.phase === "windup" ? this.blade.progress : 1 : 0,
      bladeLength: this.upgrades.has("longBlade") ? UP.longBlade.reach : 1,
      boosted: this.isBoosted,
      plunging: this.isPlunging,
      sinceShot: this.sinceShot,
      overheated: this.heat.isOverheated,
    };
  }

  /** The swing in progress, with upgrades applied. */
  private get swing(): SwingData {
    const s = this.blade.swing;
    return this.upgrades.has("longBlade") ? { ...s, reach: s.reach * UP.longBlade.reach } : s;
  }

  /** The second light hit swings back the other way; everything else goes right to left. */
  private get swingsLeftToRight(): boolean {
    return this.blade.swing === BLADE.combo[1];
  }

  private bladeYaw(): number | null {
    const b = this.blade;
    if (!b.isBusy) return null;
    const half = (b.swing.arc * Math.PI) / 360;
    const side = this.swingsLeftToRight ? -1 : 1;
    const start = side * (half + 0.35);
    const end = -side * half;
    if (b.phase === "windup") return lerpNumber(side * 0.6, start, Math.min(1, b.progress * 1.5));
    if (b.phase === "active") return lerpNumber(start, end, b.progress);
    return end;
  }

  private beginSwing(ctx: FightContext, world: CombatWorld): void {
    const { swing } = this.blade;
    const steering = ctx.steer.lengthSquared() > 0.01;
    const direction = steering ? yawTo(Vector3.Zero(), ctx.steer) : ctx.cameraYaw;
    const target = pickTarget(ctx.feet, direction, world.targets(ctx.feet), BLADE.assist);
    this.swingYaw = target ? yawTo(ctx.feet, target.position) : direction;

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
    return { velocity: null, faceYaw: null, canJump: true, fall: 1, isDown: false };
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
