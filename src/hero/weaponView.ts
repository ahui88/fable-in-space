// WEAPON VIEW — the sword and the blaster, and the light the sword leaves behind.
// Only looks. The rules live in combat/.
//
// The sword is open in his hand while there is something to fight. Otherwise it folds into
// its hilt, and the hilt hangs on his right hip. The blaster hangs on the left one, until he aims.

import type { GunId } from "../config/gunData";
import { HERO_ANIM } from "../config/heroAnimData";
import { Color3, Color4, Matrix, MeshBuilder, Quaternion, StandardMaterial, TransformNode, Vector3, type Mesh, type Scene, type ShadowGenerator } from "../core/babylon";
import type { GunModel, GunRack } from "./gunModel";
import type { FighterPose } from "./heroAnimator";
import { swordLength } from "./swordFold";
import type { SwordModel } from "./swordModel";

const TRAIL_COLOR = new Color3(1, 0.5, 0.16);

/** Where the grip sits in the hand. */
const GRIP = new Vector3(0, 0.09, 0.03);
/** Between swings the sword points away from the body, or running would swing it through his face. In a fight it points straight ahead. */
const REST_TURN = new Vector3(-0.2, 1, 0);
/** The hilt on his right hip, seen from the hero (his right is +x), and which way it points: up, a little forward. */
const HIP = { at: new Vector3(0.215, 0.925, -0.03), turn: new Vector3(-Math.PI / 2 + 0.22, 0, -0.12) };
/** The blaster: on the left, muzzle down, its grip toward the hand that will cross over for it. */
const HOLSTER = { at: new Vector3(-0.24, 0.93, -0.035), turn: new Vector3(Math.PI / 2 - 0.12, Math.PI, 0.16) };
/** Where the blaster's grip sits in the fist, and how it lines up with the crosshair. */
const GUN_TURN = Quaternion.FromEulerAngles(-Math.PI / 2 - 0.186, 0, Math.PI);
const GUN_GRIP = GRIP.add(new Vector3(0.026, -0.012, -0.03).applyRotationQuaternion(GUN_TURN)); // seen from the gun: aside, up, forward
/** The lifelike hand is slimmer, and holds it a little lower. */
const REAL_GUN_GRIP = GRIP.add(new Vector3(0.026, -0.045, -0.022).applyRotationQuaternion(GUN_TURN));
const GUN_SIZE = 0.9;
/** Seconds from the hip to the hand, and back. */
const GUN_DRAW = 0.13;
const GUN_STOW = 0.22;
/** Extra meters outward for the bulkiest build. */
const BULKY_HIP = 0.05;
/** The light trail begins this far along the sword. */
const TRAIL_FROM = 0.42;

export class WeaponView {
  /** Whose hand it is: the lifelike one holds a gun a little differently. */
  isLifelike = false;
  private get gunGrip(): Vector3 {
    return this.isLifelike ? REAL_GUN_GRIP : GUN_GRIP;
  }
  private sword: TransformNode;
  private hip: TransformNode;
  private tip: TransformNode;
  private holster: TransformNode;
  private gun: GunModel | null = null;
  /** 0 = the blaster is on his hip, 1 = in his hand. */
  gunInHand = 0;
  private trail: Trail;
  /** 0 = only the hilt, 1 = a sword. */
  private open = 0;
  /** 0 = on the hip, 1 = in the hand. */
  inHand = 0;
  /** 1 = between swings, 0 = swinging. */
  private rest = 1;
  private heat = 0;
  private spread = 0;
  private clock = 0;
  /** How bulky he is, -1 to 1. Bulky hips push the hilt outward. */
  build = 0;

  /**
   * @param hips the bone the hilt hangs on
   * @param hero what "his right" and "up" are measured from
   */
  constructor(scene: Scene, private readonly model: SwordModel, private readonly rack: GunRack, private readonly hand: TransformNode, hips: TransformNode, hero: TransformNode, shadows: ShadowGenerator) {
    this.sword = model.root;
    this.sword.rotationQuaternion = new Quaternion();
    model.castShadows(shadows);
    this.tip = new TransformNode("bladeTip", scene);
    this.tip.parent = this.sword;

    // Where the hips are, worked out once while he stands still. After that they follow the bone.
    const onHip = (name: string, { at, turn }: { at: Vector3; turn: Vector3 }): TransformNode => {
      const node = new TransformNode(name, scene);
      node.parent = hips;
      const place = Matrix.Compose(Vector3.One(), Quaternion.FromEulerVector(turn), at).multiply(hero.computeWorldMatrix(true));
      const local = place.multiply(Matrix.Invert(hips.computeWorldMatrix(true)));
      node.rotationQuaternion = new Quaternion();
      local.decompose(node.scaling, node.rotationQuaternion, node.position);
      return node;
    };
    this.hip = onHip("hip", HIP);
    this.holster = onHip("holster", HOLSTER);
    this.sword.parent = this.hip;

    this.trail = new Trail(scene);
  }

  /**
   * @param hitting the sword is cutting through the air: that's when it leaves a trail
   * @param isReady there's something to fight. If not, the sword is on his hip
   * @param clock game time in seconds. It stands still during hit-stop, and so do we.
   */
  show(p: FighterPose, aiming: boolean, hitting: boolean, isReady: boolean, clock: number): void {
    const S = HERO_ANIM.sword;
    const dt = Math.max(0, clock - this.clock);
    this.clock = clock;
    const soon = (perSecond: number) => 1 - Math.exp(-perSecond * dt);
    const kind = p.action?.kind;
    const cuts = kind === "swing" || kind === "parry" || kind === "plunge" || kind === "slam";
    const showGun = aiming && !cuts;

    // Out: hand first, then it unfolds. Away: it folds, then goes to the hip. In a hurry both happen at once.
    const wanted = cuts || (isReady && !showGun && kind !== "down"); // lying down, it would stick into the ground
    const toward = (now: number, goal: number, seconds: number) => (goal > now ? Math.min(goal, now + dt / seconds) : Math.max(goal, now - dt / seconds));
    if (wanted) {
      this.inHand = toward(this.inHand, 1, cuts ? S.drawNow : S.draw);
      if (cuts || this.inHand > 0.8) this.open = toward(this.open, 1, cuts ? S.unfoldNow : S.unfold);
    } else {
      this.open = toward(this.open, 0, showGun ? S.stowNow : S.fold);
      if (showGun || this.open <= 0) this.inHand = toward(this.inHand, 0, showGun ? S.stowNow : S.putAway);
    }

    this.rest += ((cuts ? 0 : 1) - this.rest) * soon(cuts ? 55 : 8);
    this.heat += ((cuts ? 1 + p.bladePower : S.readyHeat) - this.heat) * soon(cuts ? 30 : 3);
    this.spread += ((hitting ? S.spread : 0) - this.spread) * soon(hitting ? 60 : 10);
    const isLong = p.bladeLength > 1;
    this.model.show(this.open, isLong, this.heat, this.spread);
    this.hold();
    this.takeOut(p.gun);
    const inAHurry = p.sinceShot < 0.05; // the first shot doesn't wait for the hand
    this.gunInHand = showGun ? (inAHurry ? 1 : Math.min(1, this.gunInHand + dt / GUN_DRAW)) : Math.max(0, this.gunInHand - dt / GUN_STOW);
    this.holdGun();
    this.gun?.show(p, this.gunInHand >= 1);

    const length = swordLength(isLong, this.spread);
    this.tip.position.z = length;
    if (hitting && dt > 0) {
      this.sword.computeWorldMatrix(true);
      const at = (z: number) => Vector3.TransformCoordinates(new Vector3(0, 0, z), this.sword.getWorldMatrix());
      this.trail.add(at(TRAIL_FROM * length), at(length), clock);
    }
    if (dt > 0) this.trail.fade(clock);
  }

  /** Another blaster: the old one is gone, the new one comes from the hip. */
  private takeOut(id: GunId): void {
    const gun = this.rack.get(id);
    if (gun === this.gun) return;
    this.gun?.root.setEnabled(false);
    this.gun = gun;
    this.gunInHand = 0;
    if (!gun) return;
    gun.root.setEnabled(true);
    gun.root.rotationQuaternion ??= new Quaternion();
    gun.root.scaling.setAll(GUN_SIZE);
  }

  /** Puts the sword in his hand, on his hip, or on its way from one to the other. */
  private hold(): void {
    const turn = this.sword.rotationQuaternion as Quaternion;
    const inHand = () => Quaternion.FromEulerVectorToRef(REST_TURN.scale(this.rest), turn);
    if (this.inHand >= 1) {
      this.sword.parent = this.hand;
      this.sword.position.copyFrom(GRIP);
      inHand();
      return;
    }
    const out = BULKY_HIP * Math.max(0, this.build);
    this.sword.parent = this.hip;
    this.sword.position.set(out, 0, 0);
    turn.copyFromFloats(0, 0, 0, 1);
    if (this.inHand <= 0) return;
    inHand();
    this.between(this.sword, this.hip, GRIP, turn.clone(), this.inHand);
  }

  /** The same for the blaster. Its lettering would read backwards in one of the two spaces, so there it's mirrored. */
  private holdGun(): void {
    if (!this.gun) return;
    const { root } = this.gun;
    const turn = root.rotationQuaternion as Quaternion;
    if (this.gunInHand >= 1) {
      root.parent = this.hand;
      root.scaling.x = GUN_SIZE;
      root.position.copyFrom(this.gunGrip);
      turn.copyFrom(GUN_TURN);
      return;
    }
    root.parent = this.holster;
    root.scaling.x = -GUN_SIZE;
    root.position.set(BULKY_HIP * Math.max(0, this.build), 0, 0);
    turn.copyFromFloats(0, 0, 0, 1);
    if (this.gunInHand > 0) this.between(root, this.holster, this.gunGrip, GUN_TURN, this.gunInHand);
  }

  /** On its way from the hip (where it is now) to a place in the hand. */
  private between(what: TransformNode, hip: TransformNode, grip: Vector3, turnInHand: Quaternion, k: number): void {
    const there = Matrix.Compose(Vector3.One(), turnInHand, grip).multiply(this.hand.computeWorldMatrix(true)).multiply(Matrix.Invert(hip.computeWorldMatrix(true)));
    const [size, goal, at] = [new Vector3(), new Quaternion(), new Vector3()];
    there.decompose(size, goal, at);
    // The hand's space is mirrored, the hip's isn't. Half a turn puts the edge on the same side in both.
    if (size.x * size.y * size.z < 0) goal.multiplyInPlace(Quaternion.RotationAxis(Vector3.Forward(), Math.PI));
    const eased = k * k * (3 - 2 * k);
    Vector3.LerpToRef(what.position, at, eased, what.position);
    Quaternion.SlerpToRef(Quaternion.Identity(), goal, eased, what.rotationQuaternion as Quaternion);
  }

  newMove(): void {
    this.trail.clear();
  }
}

/** A ribbon of light through the last places the blade has been. */
class Trail {
  /** More points than frames in a swing, so a fast one draws a curve and not a zigzag. */
  private static readonly POINTS = 28;
  private places: [Vector3, Vector3, number][] = [];
  private inner: Vector3[];
  private outer: Vector3[];
  private mesh: Mesh;

  constructor(scene: Scene) {
    const count = Trail.POINTS;
    this.inner = Array.from({ length: count }, () => new Vector3());
    this.outer = Array.from({ length: count }, (_, i) => new Vector3(0, 0.001, i * 0.001));
    const glow = (strength: number) => this.inner.map((_, i) => new Color4(1, 1, 1, strength * (i / (count - 1)) ** 1.5));
    this.mesh = MeshBuilder.CreateRibbon("bladeTrail", { pathArray: [this.inner, this.outer], updatable: true, colors: [...glow(0), ...glow(0.45)] }, scene);
    const mat = glowing(scene, "trailMat", TRAIL_COLOR);
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    this.mesh.material = mat;
    this.mesh.hasVertexAlpha = true;
    this.mesh.isPickable = false;
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.setEnabled(false);
  }

  add(inner: Vector3, outer: Vector3, clock: number): void {
    this.places.push([inner, outer, clock]);
  }

  /** The oldest light goes out first. */
  fade(clock: number): void {
    if (this.places.length === 0) return;
    this.places = this.places.filter((p) => clock - p[2] < HERO_ANIM.trail.seconds);
    this.draw();
  }

  clear(): void {
    this.places = [];
    this.mesh.setEnabled(false);
  }

  private draw(): void {
    const n = this.places.length;
    this.mesh.setEnabled(n >= 2);
    if (n < 2) return;
    const count = this.inner.length;
    for (let i = 0; i < count; i++) {
      const at = (i / (count - 1)) * (n - 1);
      const k = Math.min(n - 2, Math.floor(at));
      const p = (j: number) => this.places[Math.max(0, Math.min(n - 1, j))];
      const [a, b, c, d] = [p(k - 1), p(k), p(k + 1), p(k + 2)];
      this.inner[i].copyFrom(Vector3.CatmullRom(a[0], b[0], c[0], d[0], at - k));
      this.outer[i].copyFrom(Vector3.CatmullRom(a[1], b[1], c[1], d[1], at - k));
    }
    MeshBuilder.CreateRibbon("bladeTrail", { pathArray: [this.inner, this.outer], instance: this.mesh });
  }
}

function glowing(scene: Scene, name: string, color: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.disableLighting = true; // or the sun would turn it white
  m.emissiveColor = color;
  return m;
}
