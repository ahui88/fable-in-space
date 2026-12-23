// ─────────────────────────────────────────────────────────────────────────────
// COMBAT WORLD — enemies, bolts, Gravity Wells, and every hit between them.
//
// All damage to enemies goes through one function, damageEnemy. That's the
// single place where a hit turns into lost health, XP, numbers, sound and shake.
// ─────────────────────────────────────────────────────────────────────────────

import type { ChaseCamera } from "../camera/chaseCamera";
import { BLASTER, GRAVITY_WELL, MELEE_ATTACKERS_AT_ONCE, WAVES, XP, type EnemyKind, type SwingData } from "../config/combatData";
import { TUNING } from "../config/tuning";
import { UPGRADE_VALUES as UP } from "../config/upgradeData";
import { Color3, MeshBuilder, StandardMaterial, Vector3, type Mesh, type PhysicsBody, type Scene } from "../core/babylon";
import { LAYER, WorldRays } from "../core/physics";
import { Enemy } from "../enemies/enemy";
import { Navigation } from "../enemies/nav";
import type { Effects } from "../fx/effects";
import type { SoundName, Sounds } from "../fx/sounds";
import type { Hud } from "../ui/hud";
import type { Level } from "../world/testLevel";
import type { HeroFighter } from "./heroFighter";
import { flatDistance, inSweep, lineHitsCapsule, yawTo } from "./targeting";
import type { Style } from "./xp";

const CYAN = new Color3(0.4, 0.9, 1);
const ORANGE = new Color3(1, 0.55, 0.2);
const RED = new Color3(1, 0.25, 0.15);
const VIOLET = new Color3(0.7, 0.4, 1);

interface Bolt {
  position: Vector3;
  velocity: Vector3;
  rangeLeft: number;
  /** Null for the hero's bolts, else the damage an enemy bolt does. */
  enemyDamage: number | null;
  /** The hero's bolts: damage, how many more enemies it can go through, and who it already hit. */
  damage: number;
  pierce: number;
  hit: Set<Enemy>;
  mesh: Mesh;
}

interface Well {
  position: Vector3;
  velocity: Vector3;
  rangeLeft: number;
  /** Seconds since it opened, or null while still flying. */
  open: number | null;
  caught: Set<Enemy>;
  /** Bigger with an upgrade: multiplies both the pull and the blast. */
  size: number;
  core: Mesh;
  ring: Mesh;
}

interface Hit {
  damage: number;
  style: Style;
  /** Pushed away from here. */
  from: Vector3;
  knockback: number;
  staggers: boolean;
  hitStop: number;
  shake: number;
  sound: SoundName | null;
}

const heading = (yaw: number) => new Vector3(Math.sin(yaw), 0, Math.cos(yaw));

export class CombatWorld {
  readonly enemies: Enemy[] = [];
  /** Waves cleared so far. The next one is number wave + 1. */
  wave = 0;
  isFighting = false;
  /** Seconds the whole game stays frozen, so an impact can be felt. */
  hitStop = 0;

  private bolts: Bolt[] = [];
  private wells: Well[] = [];
  private rays: WorldRays;
  private sweptCrates = { swing: -1, crates: new Set<PhysicsBody>() };
  private nav: Navigation;
  private heroFeet = new Vector3();
  private heroVelocity = new Vector3();
  private heroOnGround = true;
  /** The last tick was frozen by hit-stop. */
  private isFrozen = false;
  private heroBoltMat: StandardMaterial;
  private enemyBoltMat: StandardMaterial;
  private goldBoltMat: StandardMaterial;
  private coreMat: StandardMaterial;
  private ringMat: StandardMaterial;

  constructor(
    private readonly scene: Scene,
    private readonly level: Level,
    private readonly hero: HeroFighter,
    private readonly cam: ChaseCamera,
    private readonly hud: Hud,
    private readonly fx: Effects,
    readonly sounds: Sounds,
  ) {
    this.rays = new WorldRays(scene);
    this.nav = new Navigation(this.rays, level.halfSize);
    this.heroBoltMat = this.glow("heroBolt", CYAN);
    this.enemyBoltMat = this.glow("enemyBolt", RED);
    this.goldBoltMat = this.glow("goldBolt", new Color3(1, 0.8, 0.25));
    this.coreMat = this.glow("wellCore", new Color3(0.05, 0, 0.12));
    this.ringMat = this.glow("wellRing", VIOLET);
    this.spawn("dummy", level.dummySpot);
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
    this.tickWells(dt);
    this.tickEnemies(dt);
    this.tickBolts(dt);
    if (this.isFighting && this.foesLeft === 0) {
      this.isFighting = false;
      this.wave++;
      this.sounds.play("cleared");
      this.hud.announce(`WAVE ${this.wave} CLEARED`, "Press F for the next one");
    }
  }

  get foesLeft(): number {
    return this.enemies.filter((e) => e.kind !== "dummy").length;
  }

  /** Enemies the blade assist may pick: in reach by height, and not behind a wall. */
  targets(feet: Vector3): Enemy[] {
    const chest = feet.add(new Vector3(0, 1.1, 0));
    return this.enemies.filter((e) => Math.abs(e.center.y - chest.y) < 2 && this.rays.isClear(chest, e.center));
  }

  startNextWave(): void {
    if (this.isFighting || this.hero.isDown) return;
    this.isFighting = true;
    const kinds = waveList(this.wave);
    // Appear at the spots farthest from the hero.
    const spots = [...this.level.enemySpawns].sort((a, b) => flatDistance(b, this.heroFeet) - flatDistance(a, this.heroFeet));
    kinds.forEach((kind, i) => {
      const spot = spots[i % (spots.length - 1)].add(new Vector3(i >= spots.length - 1 ? 1.6 : 0, 0, 0));
      this.spawn(kind, spot).brain.wake();
      this.fx.burst(spot.add(new Vector3(0, 1, 0)), ORANGE, 8, 5);
    });
    this.sounds.play("wave");
    this.hud.announce(`WAVE ${this.wave + 1}`, describe(kinds));
  }

  /** Remove the current wave (after a knockout). The same wave can then be tried again. */
  clearWave(): void {
    for (const e of [...this.enemies]) if (e.kind !== "dummy") this.remove(e);
    for (const b of this.bolts) b.mesh.dispose();
    this.bolts = [];
    this.isFighting = false;
  }

  // ── The hero's attacks ─────────────────────────────────────────────────────

  /** The blade's active moments. Called on several ticks, but hits each enemy once per swing. */
  bladeSweep(swing: SwingData, swingId: number, feet: Vector3, facing: number): void {
    const chest = feet.add(new Vector3(0, 1.1, 0));
    if (this.sweptCrates.swing !== swingId) {
      this.sweptCrates = { swing: swingId, crates: new Set() };
      const strong = swing.staggers;
      this.fx.slash(feet, facing, swing.reach, swing.arc, swing.name === "light 2", strong);
      if (strong) this.sounds.play("heavySwing");
    }
    for (const e of [...this.enemies]) {
      if (e.lastSwingHit === swingId) continue;
      if (e.position.y > feet.y + 2.4 || e.position.y + e.data.height < feet.y - 0.3) continue;
      if (!inSweep(feet, facing, swing.reach, swing.arc, e.position, e.data.radius)) continue;
      if (!this.rays.isClear(chest, e.center)) continue;
      e.lastSwingHit = swingId;
      this.damageEnemy(e, {
        damage: swing.damage,
        style: "strength",
        from: feet,
        knockback: swing.knockback,
        staggers: swing.staggers || e.data.hover > 0, // any blade hit rattles a drone
        hitStop: swing.hitStop,
        shake: swing.shake,
        sound: swing.staggers ? "heavyHit" : "hit",
      });
    }
    for (const crate of this.level.crates) {
      const at = crate.transformNode.position;
      if (this.sweptCrates.crates.has(crate) || Math.abs(at.y - chest.y) > 1.6) continue;
      if (!inSweep(feet, facing, swing.reach, swing.arc, at, 0.5)) continue;
      this.sweptCrates.crates.add(crate);
      crate.applyImpulse(heading(yawTo(feet, at)).scale(14 + swing.knockback * 7).addInPlaceFromFloats(0, 12, 0), at);
      this.sounds.play("hit");
    }
  }

  /** What the crosshair points at. Starts level with the hero, so nothing behind him gets in the way. */
  aim(feet: Vector3): { point: Vector3; enemy: Enemy | null } {
    const eye = this.cam.camera.position;
    const look = this.cam.lookDirection;
    const skip = Math.max(0, Vector3.Dot(feet.add(new Vector3(0, 1.3, 0)).subtract(eye), look));
    const from = eye.add(look.scale(skip));
    const to = eye.add(look.scale(BLASTER.range));
    const wall = this.rays.cast(from, to);
    const first = this.firstEnemyHit(from, wall ? wall.point : to);
    return first ?? { point: wall ? wall.point : to, enemy: null };
  }

  fireHeroBolt(feet: Vector3, yaw: number, spreadDegrees: number): void {
    const hand = this.hand(feet, yaw);
    const look = this.cam.lookDirection;
    let dir = this.aim(feet).point.subtract(hand).normalize();
    if (Vector3.Dot(dir, look) < 0.3) dir = look; // aiming at something closer than the gun itself
    const spread = (spreadDegrees * Math.PI) / 180;
    const wobble = () => (Math.random() * 2 - 1) * spread;
    dir = dir.add(new Vector3(wobble(), wobble(), wobble()).scale(0.7)).normalize();
    const bolt = this.addBolt(hand, dir.scale(BLASTER.boltSpeed), BLASTER.range, null);
    bolt.damage = this.hero.boltDamage;
    bolt.pierce = this.hero.upgrades.has("piercing") ? 1 : 0;
    if (this.hero.isBoosted) bolt.mesh.material = this.goldBoltMat;
    this.sounds.play("shot");
    this.cam.addShake(0.08);
  }

  throwWell(feet: Vector3, yaw: number): void {
    const hand = this.hand(feet, yaw);
    const toTarget = this.aim(feet).point.subtract(hand);
    const core = MeshBuilder.CreateSphere("wellCore", { diameter: 0.5, segments: 16 }, this.scene);
    core.material = this.coreMat;
    const ring = MeshBuilder.CreateTorus("wellRing", { diameter: 0.8, thickness: 0.07, tessellation: 40 }, this.scene);
    ring.material = this.ringMat;
    this.wells.push({
      position: hand,
      velocity: toTarget.normalizeToNew().scale(GRAVITY_WELL.throwSpeed),
      rangeLeft: Math.min(GRAVITY_WELL.throwRange, toTarget.length()),
      open: null,
      caught: new Set(),
      size: this.hero.upgrades.has("bigWell") ? UP.bigWell.radius : 1,
      core,
      ring,
    });
    this.sounds.play("throwWell");
  }

  /** Landing from a plunge (Downward Trend). */
  slam(feet: Vector3): void {
    const p = UP.plunge;
    for (const e of [...this.enemies]) {
      if (flatDistance(e.position, feet) > p.radius + e.data.radius || Math.abs(e.position.y - feet.y) > 2.2) continue;
      if (!this.rays.isClear(feet.add(new Vector3(0, 1, 0)), e.center, LAYER.world)) continue;
      this.damageEnemy(e, { damage: p.damage, style: "strength", from: feet, knockback: p.knockback, staggers: true, hitStop: p.hitStop, shake: 0, sound: null });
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
    this.blast(feet.add(new Vector3(0, 1, 0)), this.hero.upgrades.has("bigWell") ? UP.bigWell.radius : 1);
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

  heroWasKnockedOut(): void {
    this.sounds.play("knockout");
    this.hud.announce("KNOCKED OUT", "Management has been notified. You'll wake up shortly.");
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  render(alpha: number, dt: number): void {
    for (const e of this.enemies) e.renderInterpolated(alpha, dt);
    const back = this.isFrozen ? 0 : (1 - alpha) / TUNING.loop.tickRate; // draw between ticks, like the hero
    for (const b of this.bolts) b.mesh.position = b.position.subtract(b.velocity.scale(back));
    for (const w of this.wells) {
      w.core.position = w.open === null ? w.position.subtract(w.velocity.scale(back)) : w.position.clone();
      w.ring.position = w.core.position;
      const size = w.open === null ? 1 : 1.6 + Math.sin(w.open * 16) * 0.15 + w.open * 0.5;
      w.core.scaling.setAll(size);
      w.ring.scaling.setAll(w.open === null ? 1 : 1 + ((w.open * 2.5) % 1 === 0 ? 0 : (1 - ((w.open * 2.5) % 1)) * 4));
      w.ring.rotation.addInPlaceFromFloats(dt * 5, dt * 3, 0);
    }
  }

  holdStill(): void {
    this.isFrozen = true;
    for (const e of this.enemies) e.holdStill();
  }

  // ── Inside ─────────────────────────────────────────────────────────────────

  private tickEnemies(dt: number): void {
    let attackers = this.enemies.filter((e) => e.data.attack?.boltSpeed === 0 && e.brain.isAttacking).length;
    for (const e of [...this.enemies]) {
      if (!this.enemies.includes(e)) continue; // gone since this loop began (Golden Parachute)
      const melee = e.data.attack?.boltSpeed === 0;
      const before = e.brain.state;
      e.tick(dt, {
        heroFeet: this.heroFeet,
        heroVelocity: this.heroVelocity,
        heroOnGround: this.heroOnGround,
        heroIsDown: this.hero.isDown,
        mayAttack: !melee || attackers < MELEE_ATTACKERS_AT_ONCE,
        others: this.enemies,
        nav: this.nav,
        rays: this.rays,
      });
      if (before !== "windup" && e.brain.state === "windup") {
        if (melee) attackers++;
        this.sounds.play("warning");
      }
      if (e.brain.attackStarted && !melee) this.enemyShoots(e);
      if (melee && e.brain.state === "attack" && !e.attackLanded) this.enemyStrikes(e);
      if (e.position.y < TUNING.world.killPlaneY) this.remove(e);
    }
  }

  private enemyStrikes(e: Enemy): void {
    const a = e.data.attack;
    if (!a || !e.reachesHeight(this.heroFeet.y, this.heroOnGround)) return;
    if (!inSweep(e.position, e.facing, a.reach, 110, this.heroFeet, TUNING.hero.radius)) return;
    if (!this.rays.isClear(e.center, this.heroFeet.add(new Vector3(0, 1, 0)), LAYER.world)) return;
    if (this.hero.hurt(a.damage, e.position, this.heroFeet) === "hit") e.attackLanded = true;
  }

  private enemyShoots(e: Enemy): void {
    const a = e.data.attack;
    if (!a) return;
    const muzzle = e.center.add(heading(e.facing).scale(0.6));
    const dir = this.heroFeet.add(new Vector3(0, 1.1, 0)).subtract(muzzle).normalize();
    this.addBolt(muzzle, dir.scale(a.boltSpeed), 40, a.damage);
    this.sounds.play("enemyShot");
  }

  private tickBolts(dt: number): void {
    this.bolts = this.bolts.filter((b) => {
      const to = b.position.add(b.velocity.scale(dt));
      const wall = this.rays.cast(b.position, to);
      const end = wall ? wall.point : to;
      if (b.enemyDamage === null) {
        for (let hit = this.firstEnemyHit(b.position, end, b.hit); hit; hit = this.firstEnemyHit(b.position, end, b.hit)) {
          b.hit.add(hit.enemy);
          this.damageEnemy(hit.enemy, {
            damage: b.damage,
            style: "skill",
            from: b.position.subtract(b.velocity.scale(0.1)),
            knockback: BLASTER.knockback,
            staggers: false,
            hitStop: 0,
            shake: 0,
            sound: "hit",
          });
          if (b.pierce-- <= 0) return this.endBolt(b, hit.point);
        }
      } else if (
        lineHitsCapsule(b.position, end, this.heroFeet, TUNING.hero.height, TUNING.hero.radius) !== null &&
        this.hero.hurt(b.enemyDamage, b.position, this.heroFeet) === "hit"
      ) {
        return this.endBolt(b, end);
      }
      if (wall) {
        if (wall.body && this.level.crates.includes(wall.body)) wall.body.applyImpulse(b.velocity.scale(0.25), wall.point);
        return this.endBolt(b, wall.point);
      }
      b.position = to;
      b.rangeLeft -= b.velocity.length() * dt;
      if (b.rangeLeft > 0) return true;
      b.mesh.dispose();
      return false;
    });
  }

  private endBolt(b: Bolt, at: Vector3): false {
    this.fx.burst(at, b.enemyDamage === null ? CYAN : RED, 4, 3);
    b.mesh.dispose();
    return false;
  }

  private tickWells(dt: number): void {
    const g = GRAVITY_WELL;
    this.wells = this.wells.filter((w) => {
      if (w.open === null) {
        const to = w.position.add(w.velocity.scale(dt));
        const wall = this.rays.cast(w.position, to);
        const touched = this.firstEnemyHit(w.position, to);
        w.rangeLeft -= g.throwSpeed * dt;
        if (!wall && !touched && w.rangeLeft > 0) {
          w.position = to;
          return true;
        }
        // Open here, a little off the surface, and close to the ground so it can catch walkers.
        const at = wall ? wall.point.add(wall.normal.scale(0.9)) : touched ? touched.point : to;
        const floor = this.rays.cast(at, at.add(new Vector3(0, -8, 0)));
        w.position = floor && floor.distance > 1.2 && !touched ? floor.point.add(new Vector3(0, 1.2, 0)) : at;
        w.open = 0;
        this.sounds.play("well");
        return true;
      }

      w.open += dt;
      for (const e of this.enemies) {
        const pull = w.position.subtract(e.center);
        const distance = pull.length();
        if (distance > g.radius * w.size || e.isRooted || !this.rays.isClear(w.position, e.center, LAYER.world)) continue;
        const speed = Math.min(g.pullSpeed, distance / 0.12); // slow down near the middle instead of jittering
        e.caughtTicks = 2; // stays "caught" through the pop, which comes right after the pull ends
        e.caughtBy = distance > 0.05 ? pull.scale(speed / distance) : Vector3.Zero();
        if (!w.caught.has(e)) {
          w.caught.add(e);
          e.brain.hurt(true);
          this.hero.xp.earn("will", XP.perCatch);
        }
      }
      for (const crate of this.level.crates) {
        const pull = w.position.subtract(crate.transformNode.position);
        const distance = pull.length();
        if (distance > g.radius * w.size || distance < 0.1) continue;
        crate.applyForce(pull.scale(g.cratePull / distance), crate.transformNode.position);
        crate.setLinearVelocity(crate.getLinearVelocity().scale(0.96)); // spiral in, don't orbit
      }
      if (w.open < g.duration) return true;
      this.blast(w.position, w.size);
      w.core.dispose();
      w.ring.dispose();
      return false;
    });
  }

  /** The pop at the end of a Gravity Well. */
  private blast(at: Vector3, size: number): void {
    const g = GRAVITY_WELL;
    const radius = g.popRadius * size;
    for (const e of [...this.enemies]) {
      if (Vector3.Distance(e.center, at) > radius || !this.rays.isClear(at, e.center, LAYER.world)) continue;
      this.damageEnemy(e, {
        damage: g.popDamage,
        style: "will",
        from: at,
        knockback: g.popKnockback,
        staggers: true,
        hitStop: g.hitStop,
        shake: g.shake,
        sound: null,
      });
    }
    for (const crate of this.level.crates) {
      const place = crate.transformNode.position;
      const away = place.subtract(at);
      if (away.length() > radius) continue;
      crate.applyImpulse(away.normalize().scale(70).addInPlaceFromFloats(0, 35, 0), place);
    }
    this.fx.blast(at, radius, VIOLET);
    this.fx.burst(at, VIOLET, 22, 11);
    this.sounds.play("pop");
    this.cam.addShake(g.shake);
  }

  private damageEnemy(e: Enemy, hit: Hit): void {
    const bonus = e.caughtTicks > 0 && this.hero.upgrades.has("vulnerable") ? UP.vulnerable.damage : 1;
    const dealt = e.health.damage(hit.damage * bonus);
    if (dealt === 0) return;
    const isDummy = e.kind === "dummy";
    if (!isDummy) this.hero.xp.earn(hit.style, dealt * XP.perDamage);

    e.brain.hurt(hit.staggers);
    // Enemies standing exactly on the center still need a direction to fly in.
    const away = flatDistance(hit.from, e.position) > 0.05 ? yawTo(hit.from, e.position) : Math.random() * Math.PI * 2;
    e.push(heading(away).scale(hit.knockback));
    e.flash();

    this.hud.showDamage(e.center.add(new Vector3(0, e.data.height / 2 + 0.2, 0)), dealt, hit.staggers);
    this.fx.burst(e.center, hit.style === "will" ? VIOLET : hit.style === "skill" ? CYAN : ORANGE, hit.staggers ? 8 : 4, 5);
    this.hitStop = Math.max(this.hitStop, hit.hitStop);
    if (hit.shake > 0) this.cam.addShake(hit.shake);
    if (hit.sound) this.sounds.play(hit.sound);

    if (!e.health.isDead) return;
    if (isDummy) {
      e.health.refill(); // a dummy never complains
      return;
    }
    this.hero.xp.earn(hit.style, e.data.killXp);
    this.hero.onKill(hit.style);
    this.fx.burst(e.center, ORANGE, 18, 9);
    this.fx.blast(e.center, 1.4, ORANGE);
    this.sounds.play("death");
    this.remove(e);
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

  private addBolt(from: Vector3, velocity: Vector3, range: number, enemyDamage: number | null): Bolt {
    const fromHero = enemyDamage === null;
    const mesh = MeshBuilder.CreateBox("bolt", { width: fromHero ? 0.07 : 0.2, height: fromHero ? 0.07 : 0.2, depth: fromHero ? 0.9 : 0.5 }, this.scene);
    mesh.material = fromHero ? this.heroBoltMat : this.enemyBoltMat;
    mesh.isPickable = false;
    mesh.position.copyFrom(from);
    mesh.lookAt(from.add(velocity));
    const bolt: Bolt = { position: from, velocity, rangeLeft: range, enemyDamage, damage: 0, pierce: 0, hit: new Set(), mesh };
    this.bolts.push(bolt);
    return bolt;
  }

  private spawn(kind: EnemyKind, at: Vector3): Enemy {
    const e = new Enemy(kind, this.scene, at, this.level.shadows, this.level.glow);
    e.facing = yawTo(at, this.heroFeet);
    this.enemies.push(e);
    return e;
  }

  private remove(e: Enemy): void {
    const i = this.enemies.indexOf(e);
    if (i < 0) return;
    this.enemies.splice(i, 1);
    e.dispose();
  }

  private glow(name: string, color: Color3): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.disableLighting = true;
    m.emissiveColor = color;
    return m;
  }
}

/** The enemies in a wave. After the written ones, each wave adds one more, up to 9. */
function waveList(index: number): EnemyKind[] {
  if (index < WAVES.length) return WAVES[index];
  const list = [...WAVES[WAVES.length - 1]];
  for (let i = WAVES.length; i <= index && list.length < 9; i++) list.push(i % 3 === 0 ? "drone" : "rusher");
  return list;
}

function describe(kinds: EnemyKind[]): string {
  const part = (kind: EnemyKind, one: string) => {
    const n = kinds.filter((k) => k === kind).length;
    return n === 0 ? "" : `${n} ${one}${n > 1 ? "s" : ""}`;
  };
  return [part("rusher", "Rusher"), part("drone", "drone")].filter(Boolean).join(" + ");
}
