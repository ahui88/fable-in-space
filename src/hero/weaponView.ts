// WEAPON VIEW — the blade and the blaster in the hero's right hand, and the light the blade leaves behind.
// Only looks. The rules live in combat/.

import { HERO_ANIM } from "../config/heroAnimData";
import { Color3, Color4, MeshBuilder, StandardMaterial, TransformNode, Vector3, type Mesh, type Scene, type ShadowGenerator } from "../core/babylon";
import { PBRMaterial, type Material } from "../core/babylonModels";
import type { FighterPose } from "./heroAnimator";

const BLADE_COLOR = new Color3(0.35, 0.9, 1);
const GOLD = new Color3(1, 0.8, 0.25);
const HOT = new Color3(1, 0.35, 0.1);

/** Where the grip sits in the hand. */
const GRIP = new Vector3(0, 0.09, 0.03);
/** At rest the blade points away from the body, or running would swing it through his face. In a fight it points straight ahead. */
const REST_TURN = new Vector3(-0.2, 1, 0);
/** The full blade, from the hilt to the tip. */
const BLADE = { from: 0.14, length: 1.15 };

export class WeaponView {
  private blade: TransformNode;
  private edge: Mesh;
  private bladeMat: StandardMaterial;
  private gun: TransformNode;
  private gunTipMat: StandardMaterial;
  private trail: Trail;
  private length = HERO_ANIM.restingBlade;
  /** 1 = at rest, 0 = fighting. */
  private rest = 1;
  private clock = 0;

  constructor(scene: Scene, hand: TransformNode, shadows: ShadowGenerator) {
    this.bladeMat = glowing(scene, "bladeMat", BLADE_COLOR);
    this.gunTipMat = glowing(scene, "gunTipMat", BLADE_COLOR);
    const metal = new PBRMaterial("weaponMetal", scene);
    metal.albedoColor = new Color3(0.12, 0.13, 0.16);
    metal.metallic = 0.85;
    metal.roughness = 0.32;

    this.blade = new TransformNode("blade", scene);
    this.blade.parent = hand;
    this.blade.position.copyFrom(GRIP);
    box(scene, "hilt", 0.05, 0.05, 0.28, Vector3.Zero(), metal, this.blade);
    this.edge = box(scene, "bladeEdge", 0.035, 0.09, 1, Vector3.Zero(), this.bladeMat, this.blade);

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
   * @param hitting the blade is cutting through the air: that's when it leaves a trail
   * @param clock game time in seconds. It stands still during hit-stop, and so do we.
   */
  show(p: FighterPose, aiming: boolean, hitting: boolean, clock: number): void {
    const dt = Math.max(0, clock - this.clock);
    this.clock = clock;
    const soon = (perSecond: number) => 1 - Math.exp(-perSecond * dt);
    const fighting = p.action !== null && p.action.kind !== "roll" && p.action.kind !== "down";
    const showGun = aiming && !fighting;
    this.gun.setEnabled(showGun);
    this.gunTipMat.emissiveColor = p.overheated ? HOT : p.boosted ? GOLD : BLADE_COLOR;

    this.blade.setEnabled(!showGun);
    const goal = fighting ? p.bladeLength : HERO_ANIM.restingBlade;
    this.length += (goal - this.length) * soon(goal > this.length ? 55 : 8); // out in a flash, back slowly
    this.rest += ((fighting ? 0 : 1) - this.rest) * soon(fighting ? 55 : 8);
    REST_TURN.scaleToRef(this.rest, this.blade.rotation);
    this.edge.scaling.z = BLADE.length * this.length;
    this.edge.position.z = BLADE.from + this.edge.scaling.z / 2;
    this.bladeMat.emissiveColor = Color3.Lerp(BLADE_COLOR.scale(fighting ? 0.85 : 0.6), Color3.White(), p.bladePower);

    if (hitting && dt > 0) {
      this.blade.computeWorldMatrix(true);
      const at = (z: number) => Vector3.TransformCoordinates(new Vector3(0, 0, z), this.blade.getWorldMatrix());
      this.trail.add(at(BLADE.from + BLADE.length * this.length * 0.35), at(BLADE.from + BLADE.length * this.length), clock);
    }
    if (dt > 0) this.trail.fade(clock);
  }

  putAway(): void {
    this.blade.setEnabled(false);
    this.gun.setEnabled(false);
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
    const mat = glowing(scene, "trailMat", BLADE_COLOR);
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
