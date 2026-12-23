// WEAPON VIEW — placeholder blade and blaster in the hero's hands.
// Only looks. The rules live in combat/. Real animations arrive in Milestone 2.

import { Color3, MeshBuilder, StandardMaterial, TransformNode, Vector3, type Mesh, type Scene } from "../core/babylon";

export interface WeaponPose {
  /** Whole-body forward turn in radians (dodge roll, falling over). */
  roll: number;
  /** How far the body's middle drops, in meters. */
  crouch: number;
  /** Blade direction, in radians to the right of straight ahead. Null = not swinging. */
  bladeYaw: number | null;
  /** 0..1: how brightly the blade burns (it brightens as a heavy charges). */
  bladePower: number;
  /** 1 = normal length. */
  bladeLength: number;
  /** Double damage: the gun glows gold. */
  boosted: boolean;
  /** Pointing the blade straight down (plunge). */
  plunging: boolean;
  /** Seconds since the last shot, for the recoil. */
  sinceShot: number;
  overheated: boolean;
}

const BLADE_COLOR = new Color3(0.35, 0.9, 1);
const GOLD = new Color3(1, 0.8, 0.25);
const HOT = new Color3(1, 0.35, 0.1);

export class WeaponView {
  private bladeArm: TransformNode;
  private bladeMat: StandardMaterial;
  private gun: TransformNode;
  private gunTipMat: StandardMaterial;

  constructor(scene: Scene, parent: TransformNode) {
    this.bladeMat = glowing(scene, "bladeMat", BLADE_COLOR);
    this.gunTipMat = glowing(scene, "gunTipMat", BLADE_COLOR);
    const metal = new StandardMaterial("weaponMetal", scene);
    metal.diffuseColor = new Color3(0.3, 0.32, 0.38);

    this.bladeArm = new TransformNode("bladeArm", scene);
    this.bladeArm.parent = parent;
    this.bladeArm.position.set(0, 1.1, 0);
    box(scene, "hilt", 0.07, 0.07, 0.28, new Vector3(0, 0, 0.6), metal, this.bladeArm);
    box(scene, "bladeEdge", 0.05, 0.1, 1.25, new Vector3(0, 0, 1.35), this.bladeMat, this.bladeArm);

    this.gun = new TransformNode("gun", scene);
    this.gun.parent = parent;
    this.gun.position.set(0.38, 1.28, 0.42);
    box(scene, "gunBody", 0.1, 0.16, 0.42, new Vector3(0, 0, 0), metal, this.gun);
    box(scene, "gunTip", 0.06, 0.06, 0.12, new Vector3(0, 0.03, 0.26), this.gunTipMat, this.gun);
  }

  show(p: WeaponPose, aiming: boolean): void {
    const swinging = p.bladeYaw !== null;
    this.gun.setEnabled(aiming && !swinging);
    this.gun.position.z = 0.42 - Math.max(0, 0.1 - p.sinceShot) * 0.9;
    this.gunTipMat.emissiveColor = p.overheated ? HOT : p.boosted ? GOLD : BLADE_COLOR;

    this.bladeArm.setEnabled(swinging || !aiming);
    if (p.plunging) {
      this.bladeArm.position.set(0, 1.2, 0.35);
      this.bladeArm.rotation.set(Math.PI / 2, 0, 0);
      this.bladeArm.scaling.setAll(1);
    } else if (p.bladeYaw !== null) {
      this.bladeArm.position.set(0, 1.1, 0);
      this.bladeArm.rotation.set(0, p.bladeYaw, 0);
      this.bladeArm.scaling.set(1, 1, p.bladeLength);
    } else {
      // At rest: held low at the right side.
      this.bladeArm.position.set(0.42, 1.0, -0.35);
      this.bladeArm.rotation.set(0.75, 0.15, 0);
      this.bladeArm.scaling.setAll(0.7);
    }
    this.bladeMat.emissiveColor = Color3.Lerp(BLADE_COLOR.scale(0.6), Color3.White(), p.bladePower);
  }
}

function glowing(scene: Scene, name: string, color: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.emissiveColor = color;
  return m;
}

function box(scene: Scene, name: string, w: number, h: number, d: number, at: Vector3, mat: StandardMaterial, parent: TransformNode): Mesh {
  const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
  m.position = at;
  m.material = mat;
  m.parent = parent;
  m.isPickable = false;
  return m;
}
