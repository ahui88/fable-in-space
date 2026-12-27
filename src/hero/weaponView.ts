// WEAPON VIEW — the sword and the blaster, and the light the sword leaves behind.
// Only looks. The rules live in combat/.
//
// The sword is open in his hand while there is something to fight. Otherwise it folds into
// its hilt, and the hilt hangs on his hip.

import { HERO_ANIM } from "../config/heroAnimData";
import { Color3, Color4, Matrix, MeshBuilder, Quaternion, StandardMaterial, TransformNode, Vector3, type Mesh, type Scene, type ShadowGenerator } from "../core/babylon";
import { PBRMaterial, type Material } from "../core/babylonModels";
import type { FighterPose } from "./heroAnimator";
import { swordLength } from "./swordFold";
import type { SwordModel } from "./swordModel";

const BOLT_COLOR = new Color3(0.35, 0.9, 1);
const TRAIL_COLOR = new Color3(1, 0.5, 0.16);
const GOLD = new Color3(1, 0.8, 0.25);
const HOT = new Color3(1, 0.35, 0.1);

/** Where the grip sits in the hand. */
const GRIP = new Vector3(0, 0.09, 0.03);
/** Between swings the sword points away from the body, or running would swing it through his face. In a fight it points straight ahead. */
const REST_TURN = new Vector3(-0.2, 1, 0);
/** The hilt on his right hip, seen from the hero (his right is +x), and which way it points: up, a little forward. */
const HIP = { at: new Vector3(0.215, 0.925, -0.03), turn: new Vector3(-Math.PI / 2 + 0.22, 0, -0.12) };
/** Extra meters outward for the bulkiest build. */
const BULKY_HIP = 0.05;
/** The light trail begins this far along the sword. */
const TRAIL_FROM = 0.42;

export class WeaponView {
  private sword: TransformNode;
  private hip: TransformNode;
  private tip: TransformNode;
  private gun: TransformNode;
  private gunTipMat: StandardMaterial;
  private trail: Trail;
  /** 0 = only the hilt, 1 = a sword. */
  private open = 0;
  /** 0 = on the hip, 1 = in the hand. */
  private inHand = 0;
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
  constructor(scene: Scene, private readonly model: SwordModel, private readonly hand: TransformNode, hips: TransformNode, hero: TransformNode, shadows: ShadowGenerator) {
    this.gunTipMat = glowing(scene, "gunTipMat", BOLT_COLOR);
    const metal = new PBRMaterial("weaponMetal", scene);
    metal.albedoColor = new Color3(0.12, 0.13, 0.16);
    metal.metallic = 0.85;
    metal.roughness = 0.32;

    this.sword = model.root;
    this.sword.rotationQuaternion = new Quaternion();
    model.castShadows(shadows);
    this.tip = new TransformNode("bladeTip", scene);
    this.tip.parent = this.sword;

    // Where the hip is, worked out once while he stands still. After that it follows the bone.
    this.hip = new TransformNode("hip", scene);
    this.hip.parent = hips;
    const place = Matrix.Compose(Vector3.One(), Quaternion.FromEulerVector(HIP.turn), HIP.at).multiply(hero.computeWorldMatrix(true));
    const local = place.multiply(Matrix.Invert(hips.computeWorldMatrix(true)));
    this.hip.rotationQuaternion = new Quaternion();
    local.decompose(this.hip.scaling, this.hip.rotationQuaternion, this.hip.position);
    this.sword.parent = this.hip;

    this.gun = new TransformNode("gun", scene);
    this.gun.parent = hand;
    this.gun.position.copyFrom(GRIP);
    this.gun.rotation.set(-Math.PI / 2 - 0.186, 0, Math.PI); // the last bit lines it up with the crosshair
    box(scene, "gunGrip", 0.05, 0.14, 0.07, Vector3.Zero(), metal, this.gun);
    const body = box(scene, "gunBody", 0.08, 0.1, 0.36, new Vector3(0, 0.1, 0.1), metal, this.gun);
    box(scene, "gunTip", 0.05, 0.05, 0.1, new Vector3(0, 0.1, 0.32), this.gunTipMat, this.gun);
    shadows.addShadowCaster(body);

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
    this.gun.setEnabled(showGun);
    this.gunTipMat.emissiveColor = p.overheated ? HOT : p.boosted ? GOLD : BOLT_COLOR;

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

    const length = swordLength(isLong, this.spread);
    this.tip.position.z = length;
    if (hitting && dt > 0) {
      this.sword.computeWorldMatrix(true);
      const at = (z: number) => Vector3.TransformCoordinates(new Vector3(0, 0, z), this.sword.getWorldMatrix());
      this.trail.add(at(TRAIL_FROM * length), at(length), clock);
    }
    if (dt > 0) this.trail.fade(clock);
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
    this.sword.parent = this.hip;
    const out = BULKY_HIP * Math.max(0, this.build);
    this.sword.position.set(out, 0, 0);
    turn.copyFromFloats(0, 0, 0, 1);
    if (this.inHand <= 0) return;
    inHand();
    const there = Matrix.Compose(Vector3.One(), turn, GRIP).multiply(this.hand.computeWorldMatrix(true)).multiply(Matrix.Invert(this.hip.computeWorldMatrix(true)));
    const [size, goal, at] = [new Vector3(), new Quaternion(), new Vector3()];
    there.decompose(size, goal, at);
    // The hand's space is mirrored, the hip's isn't. Half a turn puts the edge on the same side in both.
    if (size.x * size.y * size.z < 0) goal.multiplyInPlace(Quaternion.RotationAxis(Vector3.Forward(), Math.PI));
    const k = this.inHand * this.inHand * (3 - 2 * this.inHand);
    Vector3.LerpToRef(this.sword.position, at, k, this.sword.position);
    Quaternion.SlerpToRef(Quaternion.Identity(), goal, k, turn);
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

function box(scene: Scene, name: string, w: number, h: number, d: number, at: Vector3, mat: Material, parent: TransformNode): Mesh {
  const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
  m.position = at;
  m.material = mat;
  m.parent = parent;
  m.isPickable = false;
  return m;
}
