// ─────────────────────────────────────────────────────────────────────────────
// ENEMY VIEW — what you see of an enemy: the robot, its eyes, its health bar.
//
// The important part is reading it. Eyes: yellow = calm, red = an attack you can
// parry or dodge, purple = an attack you can only get away from.
// enemyPose.ts says how the robot holds itself; here the parts glide there.
// ─────────────────────────────────────────────────────────────────────────────

import {
  Color3,
  MeshBuilder,
  StandardMaterial,
  TransformNode,
  Vector3,
  Mesh,
  type GlowLayer,
  type Scene,
  type ShadowGenerator,
} from "../core/babylon";
import type { EnemyData, EnemyKind } from "../config/combatData";
import type { Material, PBRMaterial } from "../core/babylonModels";
import { surface, type Kind } from "../look/surface";
import { buildParts, type Shape } from "../people/parts";
import type { EnemyModels } from "./enemyModels";
import { enemyPose, type EnemyMood, type Pose } from "./enemyPose";

/** What the last boss sits in, stands in, and is. */
const LEATHER = "#7a2230", WOODEN = "#4a2c1c", BRASS = "#d9a441";
const OFFICE_CHAIR: Shape[] = [
  { bone: "c", kind: "box", size: [2.1, 2.7, 0.34], at: [0, 2.35, -0.95], turn: [-0.1, 0, 0], color: LEATHER },
  { bone: "c", kind: "box", size: [2.4, 0.3, 0.44], at: [0, 3.75, -1.1], turn: [-0.1, 0, 0], color: WOODEN },
  ...[-1, 1].flatMap((s): Shape[] => [
    { bone: "c", kind: "box", size: [0.2, 2.9, 0.4], at: [s * 1.12, 2.3, -0.95], turn: [-0.1, 0, 0], color: WOODEN },
    { bone: "c", kind: "ball", size: [0.42, 0.42, 0.42], at: [s * 1.14, 3.95, -1.12], color: BRASS },
    ...[1.6, 2.3, 3].map((y): Shape => ({ bone: "c", kind: "ball", size: [0.16, 0.16, 0.1], at: [s * 0.5, y, -0.76 - (y - 2.3) * 0.1], color: BRASS })),
  ]),
  { bone: "c", kind: "box", size: [2.1, 0.34, 0.6], at: [0, 0.95, -0.85], color: LEATHER },
  { bone: "c", kind: "tube", size: [0.26, 0.6, 0.26], at: [0, 0.6, -0.9], color: BRASS },
  ...[0, 1, 2, 3, 4].flatMap((i): Shape[] => [
    { bone: "c", kind: "box", size: [0.16, 0.12, 0.8], at: [Math.sin(i * 1.257) * 0.4, 0.32, -0.9 + Math.cos(i * 1.257) * 0.4], turn: [0, i * 1.257, 0], color: BRASS },
    { bone: "c", kind: "ball", size: [0.26, 0.26, 0.26], at: [Math.sin(i * 1.257) * 0.8, 0.14, -0.9 + Math.cos(i * 1.257) * 0.8], color: "#22181a" },
  ]),
];

const CALM_EYE = new Color3(1, 0.75, 0.2);
const HOT_EYE = new Color3(1, 0.08, 0.04);
const DANGER_EYE = new Color3(0.75, 0.25, 1);
const FLASH_TIME = 0.09;
/** Meters covered by two steps, for a robot 1 m tall. */
const STRIDE = 1.5;

export class EnemyView {
  private root: TransformNode;
  private turner: TransformNode;
  private parts: Map<string, TransformNode>;
  private rest = new Map<string, Vector3>();
  private eye: StandardMaterial;
  private skin: PBRMaterial;
  private flashSkin: StandardMaterial;
  /** Everything that flashes white when hit, and its normal paint. */
  private body: { mesh: Mesh; paint: Material }[] = [];
  private charge: Mesh | null = null;
  /** Shows how far a slam will reach. */
  private ring: Mesh | null = null;
  private ringFill: Mesh | null = null;
  private barBack: Mesh;
  private bar: Mesh;
  private pose: Pose | null = null;
  private flashLeft = 0;
  private isWhite = false;
  private time = Math.random() * 10;
  private step = Math.random();
  private ownMaterials: Material[] = [];

  private skinOf(kind: Kind): PBRMaterial {
    const m = surface("skin", this.scene, { kind, scale: 1.4 });
    m.emissiveColor = new Color3(0.012, 0.012, 0.014); // never quite black: you have to see them coming
    this.ownMaterials.push(m);
    return m;
  }

  /** Another coat of paint, over the model's own colors. */
  repaint(color: Color3): void {
    this.skin.albedoColor = color;
  }

  constructor(
    private readonly kind: EnemyKind,
    private readonly data: EnemyData,
    private readonly scene: Scene,
    models: EnemyModels,
    private readonly shadows: ShadowGenerator,
    private readonly glow: GlowLayer,
    size = 1,
  ) {
    this.root = new TransformNode(kind, scene);
    this.root.scaling.setAll(size);
    this.turner = new TransformNode(`${kind}Turner`, scene);
    this.turner.parent = this.root;
    this.eye = this.material("eye", CALM_EYE, CALM_EYE);
    this.eye.disableLighting = true; // a warning must look the same in any light
    this.skin = this.skinOf("paint"); // the colors are painted on the model
    this.flashSkin = this.material("flash", Color3.White(), Color3.White());
    this.flashSkin.disableLighting = true;

    const model = kind === "chair" ? "boss" : kind;
    if (models.has(model)) {
      const copy = models.copy(model);
      copy.root.parent = this.turner;
      this.parts = copy.parts;
      for (const [name, part] of this.parts) {
        this.rest.set(name, part.position.clone());
        if (!(part instanceof Mesh)) continue;
        if (name === "eye") {
          part.useVertexColors = false;
          part.material = this.eye;
          part.isPickable = false;
        } else this.addBody(part, this.skin);
      }
    } else {
      this.parts = new Map();
      this.buildDummy();
    }
    if (kind === "chair") {
      this.skin.albedoColor = new Color3(0.62, 0.45, 0.4);
      const leather = this.skinOf("leather");
      for (const { mesh } of buildParts(scene, OFFICE_CHAIR)) {
        mesh.parent = this.turner;
        this.addBody(mesh, leather);
      }
    }
    if (kind === "drone") {
      this.charge = MeshBuilder.CreateSphere("droneCharge", { diameter: 0.32, segments: 8 }, scene);
      this.charge.parent = this.turner;
      this.charge.position.set(0, 0.45, 0.66);
      this.charge.material = this.eye;
      this.charge.isPickable = false;
    }
    const slam = data.attacks.find((a) => a.shockwave)?.shockwave;
    if (slam) {
      const paint = this.material("slamRing", Color3.Black(), DANGER_EYE);
      paint.disableLighting = true;
      paint.alpha = 0.5;
      // The rim is nearly white, so it stands out on every floor, purple ones too.
      const rim = this.material("slamRim", Color3.Black(), Color3.Lerp(DANGER_EYE, Color3.White(), 0.65));
      rim.disableLighting = true;
      this.ring = MeshBuilder.CreateTorus("slamRing", { diameter: slam * 2, thickness: 0.2, tessellation: 64 }, scene);
      this.ringFill = MeshBuilder.CreateDisc("slamFill", { radius: slam, tessellation: 64 }, scene);
      this.ringFill.rotation.x = Math.PI / 2;
      for (const m of [this.ring, this.ringFill]) {
        m.parent = this.root;
        m.position.y = 0.12;
        m.material = m === this.ring ? rim : paint;
        m.isPickable = false;
        m.setEnabled(false);
        glow.addExcludedMesh(m);
      }
    }

    this.barBack = this.barMesh("barBack", new Color3(0.08, 0.08, 0.12), 0.94, 0.12, 0);
    this.bar = this.barMesh("bar", new Color3(1, 0.35, 0.25), 0.9, 0.08, -0.01);
    glow.addExcludedMesh(this.barBack);
    glow.addExcludedMesh(this.bar);
  }

  flash(): void {
    this.flashLeft = FLASH_TIME;
  }

  update(dt: number, feet: Vector3, facing: number, m: EnemyMood): void {
    this.time += dt;
    this.root.position.copyFrom(feet);
    this.turner.rotation.y = facing;
    this.move(dt, m);

    const heat = m.state === "windup" ? 0.4 + 0.6 * m.windup : m.state === "attack" ? 1 : 0;
    this.eye.emissiveColor = Color3.Lerp(m.raging ? HOT_EYE.scale(0.55) : CALM_EYE, m.attack?.canParry === false ? DANGER_EYE : HOT_EYE, heat);
    if (this.charge) this.charge.scaling.setAll(m.state === "windup" ? 0.1 + m.windup : 0.001);

    const slamming = m.state === "windup" && m.attack?.shockwave !== undefined;
    this.ring?.setEnabled(slamming);
    this.ringFill?.setEnabled(slamming);
    this.ringFill?.scaling.setAll(Math.max(0.01, m.windup));

    this.flashLeft = Math.max(0, this.flashLeft - dt);
    const white = this.flashLeft > 0;
    if (white !== this.isWhite) {
      this.isWhite = white;
      for (const { mesh, paint } of this.body) {
        mesh.useVertexColors = !white;
        mesh.material = white ? this.flashSkin : paint;
      }
    }

    // The boss has a big bar at the top of the screen.
    const showBar = m.health < 1 && m.health > 0 && !this.data.heavyweight;
    this.barBack.setEnabled(showBar);
    this.bar.setEnabled(showBar);
    this.bar.scaling.x = Math.max(0.001, m.health);
  }

  dispose(): void {
    for (const { mesh } of this.body) {
      this.shadows.removeShadowCaster(mesh);
      this.glow.removeExcludedMesh(mesh);
    }
    for (const m of [this.bar, this.barBack, this.ring, this.ringFill]) if (m) this.glow.removeExcludedMesh(m);
    this.root.dispose(false, false);
    for (const m of this.ownMaterials) m.dispose();
  }

  private move(dt: number, m: EnemyMood): void {
    if (this.kind === "dummy") return;
    const goal = enemyPose(this.kind, m, this.time);
    if (!this.pose) this.pose = goal;
    const p = this.pose;
    const t = 1 - Math.exp(-goal.snap * dt);
    const to = (a: number, b: number) => a + (b - a) * t;
    this.pose = {
      lean: to(p.lean, goal.lean),
      twist: to(p.twist, goal.twist),
      crouch: to(p.crouch, goal.crouch),
      nod: to(p.nod, goal.nod),
      walk: to(p.walk, goal.walk),
      snap: goal.snap,
      left: { raise: to(p.left.raise, goal.left.raise), out: to(p.left.out, goal.left.out), elbow: to(p.left.elbow, goal.left.elbow) },
      right: { raise: to(p.right.raise, goal.right.raise), out: to(p.right.out, goal.right.out), elbow: to(p.right.elbow, goal.right.elbow) },
    };
    const q = this.pose;

    if (this.kind === "drone") {
      this.turn("body", q.lean, 0, Math.sin(this.time * 1.7) * 0.06);
      this.place("body", Math.sin(this.time * 2.6) * 0.08);
      for (let i = 0; i < 4; i++) this.turn(`rotor${i}`, 0, this.time * 28 * (i % 2 ? 1 : -1), 0);
      return;
    }

    // Steps follow the ground covered, like the hero's.
    this.step = (this.step + (m.speed * dt) / (STRIDE * this.data.height)) % 1;
    const effort = Math.min(1, m.speed / 2) * q.walk;
    const swing = Math.sin(this.step * Math.PI * 2);
    const reach = Math.min(0.75, 0.25 + m.speed * 0.09) * effort;
    // Crouching: knees bend so the feet stay on the floor.
    const ankle = -(this.rest.get("shin_l")?.y ?? 0) - (this.rest.get("foot_l")?.y ?? 0); // hip to ankle
    const bend = Math.acos(Math.max(0.3, 1 - q.crouch / ankle));
    for (const [side, sign] of [["l", 1], ["r", -1]] as const) {
      const s = swing * sign;
      const lift = Math.max(0, Math.cos(this.step * Math.PI * 2) * sign) * effort; // the leg moving forward bends its knee
      const thigh = -s * reach - bend - lift * 0.5;
      const knee = bend * 2 + lift * 1.1;
      this.turn(`leg_${side}`, thigh, 0, 0);
      this.turn(`shin_${side}`, knee, 0, 0);
      this.turn(`foot_${side}`, -(thigh + knee) * 0.9, 0, 0); // feet stay flat
      const a = side === "l" ? q.left : q.right;
      const shieldArm = this.kind === "shield" && side === "l";
      const armSwing = shieldArm ? 0 : s * reach * 0.7;
      this.turn(`arm_${side}`, -a.raise + armSwing, 0, a.out * sign);
      this.turn(`fore_${side}`, -a.elbow, 0, 0);
    }
    const bob = Math.abs(Math.cos(this.step * Math.PI * 2)) * 0.05 * this.data.height * effort;
    this.place("body", bob - q.crouch);
    this.place("leg_l", -q.crouch);
    this.place("leg_r", -q.crouch);
    this.turn("body", q.lean, q.twist, swing * 0.05 * effort);
    this.turn("head", -q.lean * 0.6 + q.nod, -q.twist * 0.7, 0);
    // The shield stays upright however the arm bends, until he drops it.
    const guard = Math.min(1, Math.max(0, (q.left.raise - 0.2) / 0.6));
    this.turn("shield", (q.left.raise + q.left.elbow - q.lean) * guard, -q.twist * guard, -q.left.out * guard);
  }

  private turn(name: string, x: number, y: number, z: number): void {
    this.parts.get(name)?.rotation.set(x, y, z);
  }

  /** Up or down from where the part belongs. */
  private place(name: string, up: number): void {
    const part = this.parts.get(name);
    const rest = this.rest.get(name);
    if (part && rest) part.position.y = rest.y + up;
  }

  // ── Building ───────────────────────────────────────────────────────────────

  private addBody(mesh: Mesh, paint: Material): void {
    mesh.material = paint;
    mesh.hasVertexAlpha = false;
    mesh.isPickable = false;
    this.shadows.addShadowCaster(mesh);
    this.glow.addExcludedMesh(mesh); // only the eyes glow
    this.body.push({ mesh, paint });
  }

  private buildDummy(): void {
    const paint = (mesh: Mesh, x: number, y: number, z: number, color: Color3) => {
      mesh.position.set(x, y, z);
      mesh.parent = this.turner;
      this.addBody(mesh, this.material("dummy", color, color.scale(0.18)));
    };
    const padding = new Color3(0.8, 0.7, 0.5);
    paint(MeshBuilder.CreateCylinder("dummyPost", { height: 1.5, diameter: 0.55 }, this.scene), 0, 0.85, 0, padding);
    paint(MeshBuilder.CreateSphere("dummyHead", { diameter: 0.42, segments: 12 }, this.scene), 0, 1.72, 0, padding);
    paint(MeshBuilder.CreateBox("dummyArms", { width: 1.3, height: 0.14, depth: 0.14 }, this.scene), 0, 1.25, 0, padding);
    paint(MeshBuilder.CreateTorus("dummyRing", { diameter: 0.6, thickness: 0.08 }, this.scene), 0, 1.1, 0, new Color3(0.85, 0.3, 0.2));
  }

  private barMesh(name: string, color: Color3, w: number, h: number, z: number): Mesh {
    const m = MeshBuilder.CreatePlane(name, { width: w, height: h }, this.scene);
    const mat = this.material(name, Color3.Black(), color);
    mat.disableLighting = true;
    m.material = mat;
    m.parent = this.root;
    m.position.set(0, this.data.height + 0.45, z);
    m.billboardMode = 7; // always faces the camera
    m.isPickable = false;
    return m;
  }

  private material(name: string, diffuse: Color3, emissive: Color3): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseColor = diffuse;
    m.emissiveColor = emissive;
    m.specularColor = new Color3(0.15, 0.15, 0.15);
    this.ownMaterials.push(m);
    return m;
  }
}
