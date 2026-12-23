// ENEMY VIEW — placeholder looks, built from simple shapes.
// The important part is reading the enemy: its eye turns hot and its body coils
// during the windup, so you always see an attack coming.

import {
  Color3,
  MeshBuilder,
  StandardMaterial,
  TransformNode,
  Vector3,
  type GlowLayer,
  type Mesh,
  type Scene,
  type ShadowGenerator,
} from "../core/babylon";
import type { EnemyData, EnemyKind } from "../config/combatData";
import type { BrainState } from "./brain";

const CALM_EYE = new Color3(1, 0.75, 0.2);
const HOT_EYE = new Color3(1, 0.1, 0.05);
const FLASH_TIME = 0.09;

export class EnemyView {
  private root: TransformNode;
  private lean: TransformNode;
  private spinner: TransformNode | null = null;
  private eye: StandardMaterial;
  private charge: Mesh | null = null;
  private skins: { mat: StandardMaterial; normal: Color3 }[] = [];
  private barBack: Mesh;
  private bar: Mesh;
  private flashLeft = 0;
  private time = Math.random() * 10;
  private meshes: Mesh[] = [];
  private ownMaterials: StandardMaterial[] = [];

  constructor(
    private readonly kind: EnemyKind,
    private readonly data: EnemyData,
    private readonly scene: Scene,
    private readonly shadows: ShadowGenerator,
    glow: GlowLayer,
  ) {
    this.root = new TransformNode(kind, scene);
    this.lean = new TransformNode(`${kind}Lean`, scene);
    this.lean.parent = this.root;
    this.eye = this.material("eye", CALM_EYE, CALM_EYE);

    if (kind === "rusher") this.buildRusher();
    else if (kind === "drone") this.buildDrone();
    else this.buildDummy();

    this.barBack = this.barMesh("barBack", new Color3(0.08, 0.08, 0.12), 0.94, 0.12, 0);
    this.bar = this.barMesh("bar", new Color3(1, 0.35, 0.25), 0.9, 0.08, -0.01);
    glow.addExcludedMesh(this.barBack);
    glow.addExcludedMesh(this.bar);
  }

  flash(): void {
    this.flashLeft = FLASH_TIME;
  }

  update(dt: number, feet: Vector3, facing: number, s: { state: BrainState; windup: number; health: number; speed: number }): void {
    this.time += dt;
    this.root.position.copyFrom(feet);
    this.lean.rotation.y = facing;

    // Lean: into a run, back while coiling, forward in the leap, wobbling when staggered.
    let lean = Math.min(0.25, s.speed * 0.04);
    if (s.state === "windup") lean = -0.45 * s.windup;
    else if (s.state === "attack") lean = 0.6;
    else if (s.state === "stagger") lean = -0.35 + Math.sin(this.time * 30) * 0.08;
    this.lean.rotation.x += (lean - this.lean.rotation.x) * Math.min(1, dt * 22);
    this.lean.position.y = this.kind === "drone" ? Math.sin(this.time * 2.6) * 0.08 : 0;
    if (this.spinner) this.spinner.rotation.y += dt * 7;

    const heat = s.state === "windup" ? 0.35 + 0.65 * s.windup : s.state === "attack" ? 1 : 0;
    this.eye.emissiveColor = Color3.Lerp(CALM_EYE, HOT_EYE, heat);
    if (this.charge) this.charge.scaling.setAll(s.state === "windup" ? 0.1 + s.windup : 0.001);

    this.flashLeft = Math.max(0, this.flashLeft - dt);
    for (const skin of this.skins) skin.mat.emissiveColor = this.flashLeft > 0 ? Color3.White() : skin.normal;

    const showBar = s.health < 1 && s.health > 0;
    this.barBack.setEnabled(showBar);
    this.bar.setEnabled(showBar);
    this.bar.scaling.x = Math.max(0.001, s.health);
  }

  dispose(): void {
    for (const m of this.meshes) this.shadows.removeShadowCaster(m);
    this.root.dispose(false, false);
    for (const m of this.ownMaterials) m.dispose();
  }

  // ── Building ───────────────────────────────────────────────────────────────

  private buildRusher(): void {
    const shell = this.skin("rusherShell", new Color3(0.62, 0.2, 0.22));
    const dark = this.skin("rusherDark", new Color3(0.2, 0.18, 0.24));
    this.box(0.8, 0.7, 0.6, 0, 0.95, 0, shell);
    this.box(0.5, 0.34, 0.45, 0, 1.4, 0.06, shell);
    this.box(0.36, 0.1, 0.06, 0, 1.42, 0.3, this.eye);
    for (const x of [-1, 1]) {
      this.box(0.2, 0.62, 0.24, 0.24 * x, 0.31, 0, dark); // legs
      this.box(0.18, 0.2, 0.8, 0.52 * x, 0.95, 0.28, dark); // ramming arms
    }
  }

  private buildDrone(): void {
    const shell = this.skin("droneShell", new Color3(0.3, 0.5, 0.45));
    const dark = this.skin("droneDark", new Color3(0.18, 0.2, 0.26));
    const body = MeshBuilder.CreateSphere("droneBody", { diameter: 0.72, segments: 12 }, this.scene);
    this.place(body, 0, 0.45, 0, shell, this.lean);
    this.box(0.3, 0.14, 0.1, 0, 0.48, 0.34, this.eye);
    this.spinner = new TransformNode("droneSpinner", this.scene);
    this.spinner.parent = this.lean;
    for (const [w, d] of [[1.5, 0.12], [0.12, 1.5]]) {
      const rotor = MeshBuilder.CreateBox("rotor", { width: w, height: 0.03, depth: d }, this.scene);
      this.place(rotor, 0, 0.88, 0, dark, this.spinner);
    }
    this.charge = MeshBuilder.CreateSphere("droneCharge", { diameter: 0.42, segments: 8 }, this.scene);
    this.place(this.charge, 0, 0.4, 0.62, this.eye, this.lean);
  }

  private buildDummy(): void {
    const padding = this.skin("dummyPadding", new Color3(0.8, 0.7, 0.5));
    const target = this.skin("dummyTarget", new Color3(0.85, 0.3, 0.2));
    const post = MeshBuilder.CreateCylinder("dummyPost", { height: 1.5, diameter: 0.55 }, this.scene);
    this.place(post, 0, 0.85, 0, padding, this.lean);
    const head = MeshBuilder.CreateSphere("dummyHead", { diameter: 0.42, segments: 12 }, this.scene);
    this.place(head, 0, 1.72, 0, padding, this.lean);
    this.box(1.3, 0.14, 0.14, 0, 1.25, 0, padding);
    const ring = MeshBuilder.CreateTorus("dummyRing", { diameter: 0.6, thickness: 0.08 }, this.scene);
    this.place(ring, 0, 1.1, 0, target, this.lean);
  }

  private box(w: number, h: number, d: number, x: number, y: number, z: number, mat: StandardMaterial): void {
    this.place(MeshBuilder.CreateBox("part", { width: w, height: h, depth: d }, this.scene), x, y, z, mat, this.lean);
  }

  private place(m: Mesh, x: number, y: number, z: number, mat: StandardMaterial, parent: TransformNode): void {
    m.position.set(x, y, z);
    m.material = mat;
    m.parent = parent;
    m.isPickable = false;
    this.shadows.addShadowCaster(m);
    this.meshes.push(m);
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
    m.renderingGroupId = 0;
    return m;
  }

  private skin(name: string, color: Color3): StandardMaterial {
    const normal = color.scale(0.18);
    const mat = this.material(name, color, normal);
    this.skins.push({ mat, normal });
    return mat;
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
