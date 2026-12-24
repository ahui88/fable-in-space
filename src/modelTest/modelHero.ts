// MODEL HERO — one loaded character: plays moves, changes shape, holds a weapon.

import { Color3, MeshBuilder, Quaternion, StandardMaterial, TransformNode, Vector3, type Mesh, type Scene, type ShadowGenerator } from "../core/babylon";
import { ImportMeshAsync, MorphTarget, MorphTargetManager, PBRMaterial, VertexBuffer, type AbstractMesh, type AnimationGroup } from "../core/babylonModels";
import { reshape, SHAPES, shapeWeights, type BoneInfo, type Region } from "../people/bodyShape";

export type Clip = "Idle" | "Walk" | "Run" | "Sprint" | "JumpStart" | "JumpLoop" | "JumpLand" | "Slash1" | "Slash2" | "Slash3" | "Aim" | "Shoot" | "Dodge" | "Cast" | "Hurt" | "Death" | "GetUp";

export interface ModelInfo {
  name: string;
  file: string;
  /** Which body part each bone belongs to, by the start of its name. */
  regions: [string, Region][];
  /** Bones that lean forward with age. */
  stoop: string[];
  neck: string;
  hand: string;
  /** Where the grip sits in that hand, and which way the blade points. */
  grip: { at: Vector3; turn: Vector3 };
  /** The same for the blaster. */
  gunGrip: { at: Vector3; turn: Vector3 };
  /** Materials that go gray with age. */
  hair: string[];
}

/** Seconds to blend from one move into the next. */
const BLEND = 0.14;

export class ModelHero {
  readonly root: TransformNode;
  /** Makes every model 1.8 m tall. */
  private toSize = 1;
  triangles = 0;
  private clips = new Map<string, AnimationGroup>();
  private playing: { group: AnimationGroup; weight: number }[] = [];
  private morphs: { name: keyof typeof SHAPES; target: MorphTarget }[] = [];
  private stoopBones: TransformNode[] = [];
  private neckBone!: TransformNode;
  private hairMats: { mat: PBRMaterial; color: Color3 }[] = [];
  private blade!: TransformNode;
  private gun!: TransformNode;
  private age = 0;
  private ended: (() => void) | null = null;

  private constructor(private readonly scene: Scene, readonly info: ModelInfo) {
    this.root = new TransformNode(info.name, scene);
  }

  static async load(scene: Scene, info: ModelInfo, shadows: ShadowGenerator): Promise<ModelHero> {
    const hero = new ModelHero(scene, info);
    const r = await ImportMeshAsync(info.file, scene);
    const holder = r.meshes[0];
    // Babylon looks along +z, glTF models come facing us.
    holder.parent = hero.root;
    for (const g of r.animationGroups) {
      g.stop();
      hero.clips.set(g.name, g);
    }
    const nodes = new Map(r.transformNodes.map((n) => [n.name, n]));
    const node = (name: string) => {
      const n = nodes.get(name);
      if (!n) throw new Error(`${info.name} has no bone "${name}"`);
      return n;
    };
    hero.stoopBones = info.stoop.map(node);
    hero.neckBone = node(info.neck);
    for (const m of r.meshes) {
      if (m.getTotalVertices() === 0) continue;
      hero.triangles += m.getTotalIndices() / 3;
      shadows.addShadowCaster(m);
      m.alwaysSelectAsActiveMesh = true;
      if (m.skeleton) hero.addShapes(m);
      if (m.material instanceof PBRMaterial && info.hair.includes(m.material.name) && !hero.hairMats.some((h) => h.mat === m.material)) {
        hero.hairMats.push({ mat: m.material, color: m.material.albedoColor.clone() });
      }
    }
    const box = holder.getHierarchyBoundingVectors();
    hero.toSize = 1.8 / (box.max.y - box.min.y);
    hero.root.scaling.setAll(hero.toSize);
    hero.makeWeapons(node(info.hand));
    scene.onAfterAnimationsObservable.add(() => hero.lean());
    return hero;
  }

  /** Turns the one body we got into five that blend: normal, bulky, lean, young, old. */
  private addShapes(mesh: AbstractMesh): void {
    const at = mesh.getVerticesData(VertexBuffer.PositionKind);
    const influences = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
    const weights = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
    if (!at || !influences || !weights || !mesh.skeleton) return;
    const joints = mesh.skeleton.bones.map((b) => {
      const p = b.getAbsoluteInverseBindMatrix().clone().invert().getTranslation();
      return [p.x, p.y, p.z] as const;
    });
    const bones: BoneInfo[] = mesh.skeleton.bones.map((b, i) => {
      const next = b.children[0];
      const parent = b.getParent();
      const region = this.info.regions.find(([start]) => b.name.toLowerCase().startsWith(start))?.[1] ?? null;
      const start = joints[i];
      let end = next ? joints[mesh.skeleton!.bones.indexOf(next)] : start;
      if (!next && parent) {
        // The last bone of a chain has nothing to point at: carry on in its parent's direction.
        const p = joints[mesh.skeleton!.bones.indexOf(parent)];
        end = [2 * start[0] - p[0], 2 * start[1] - p[1], 2 * start[2] - p[2]];
      }
      // A torso's middle line is straight up, whatever the hips point at.
      if (region === "torso") end = [start[0], start[1] + 1, start[2]];
      return { region, start, end };
    });
    const manager = new MorphTargetManager(this.scene);
    for (const name of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) {
      const target = new MorphTarget(name, 0, this.scene);
      target.setPositions(reshape(at, influences, weights, bones, SHAPES[name]));
      manager.addTarget(target);
      this.morphs.push({ name, target });
    }
    mesh.morphTargetManager = manager;
  }

  /** @param build -1 lean .. 1 bulky   @param age -1 young .. 1 old */
  setShape(build: number, age: number): void {
    this.age = age;
    const w = shapeWeights(build, age);
    for (const m of this.morphs) m.target.influence = w[m.name];
    this.root.scaling.setAll(this.toSize * (1 - 0.12 * w.young - 0.03 * w.old + 0.04 * w.bulky));
    const gray = new Color3(0.8, 0.82, 0.86);
    for (const h of this.hairMats) h.mat.albedoColor = Color3.Lerp(h.color, gray, w.old);
  }

  /** An old back bends forward, on top of whatever the animation does. The neck bends back, to look ahead. */
  private lean(): void {
    const bend = Math.max(0, this.age) * 0.42;
    if (bend === 0) return;
    const each = Quaternion.RotationAxis(new Vector3(1, 0, 0), bend / this.stoopBones.length);
    for (const b of this.stoopBones) b.rotationQuaternion?.multiplyInPlace(each);
    this.neckBone.rotationQuaternion?.multiplyInPlace(Quaternion.RotationAxis(new Vector3(1, 0, 0), -bend * 0.8));
  }

  has(clip: Clip): boolean {
    return this.clips.has(clip);
  }

  /** Blend into a move. Resolves when it's over (a looping one never is). */
  play(clip: Clip, loop: boolean, speed = 1): Promise<void> {
    const group = this.clips.get(clip);
    if (!group) return Promise.resolve();
    this.ended?.();
    this.playing = this.playing.filter((p) => p.group !== group);
    group.stop();
    group.start(loop, speed, group.from, group.to);
    const weight = this.playing.length === 0 ? 1 : 0;
    group.setWeightForAllAnimatables(weight);
    this.playing.push({ group, weight });
    return new Promise((resolve) => {
      this.ended = resolve;
      // Start blending into the next move a little before this one ends, or its last pose would show.
      if (!loop) this.endsIn = (group.to - group.from) / 60 / speed - BLEND;
      else this.endsIn = Infinity;
    });
  }
  private endsIn = Infinity;

  /** Blend between moves. dt is in animation time, so slow motion works. */
  update(dt: number): void {
    const last = this.playing.length - 1;
    const step = dt / BLEND;
    this.playing.forEach((p, i) => (p.weight = i === last ? Math.min(1, p.weight + step) : Math.max(0, p.weight - step)));
    const total = this.playing.reduce((sum, p) => sum + p.weight, 0) || 1;
    for (const p of this.playing) p.group.setWeightForAllAnimatables(p.weight / total);
    this.playing = this.playing.filter((p, i) => {
      if (i === last || p.weight > 0) return true;
      p.group.stop();
      return false;
    });
    this.endsIn -= dt;
    if (this.endsIn <= 0) {
      this.endsIn = Infinity;
      this.ended?.();
    }
  }

  hold(weapon: "blade" | "gun" | "none"): void {
    this.blade.setEnabled(weapon === "blade");
    this.gun.setEnabled(weapon === "gun");
  }

  private makeWeapons(hand: TransformNode): void {
    const glow = new StandardMaterial("testGlow", this.scene);
    glow.diffuseColor = glow.emissiveColor = new Color3(0.35, 0.9, 1);
    const metal = new StandardMaterial("testMetal", this.scene);
    metal.diffuseColor = new Color3(0.3, 0.32, 0.38);
    const part = (parent: TransformNode, w: number, h: number, d: number, at: Vector3, mat: StandardMaterial): Mesh => {
      const m = MeshBuilder.CreateBox("part", { width: w, height: h, depth: d }, this.scene);
      m.position = at;
      m.material = mat;
      m.parent = parent;
      return m;
    };
    const make = (grip: { at: Vector3; turn: Vector3 }) => {
      const n = new TransformNode("weapon", this.scene);
      n.parent = hand;
      n.position = grip.at.clone();
      n.rotation = grip.turn.clone();
      return n;
    };
    this.blade = make(this.info.grip);
    part(this.blade, 0.05, 0.05, 0.26, Vector3.Zero(), metal);
    part(this.blade, 0.035, 0.08, 1.05, new Vector3(0, 0, 0.66), glow);
    this.gun = make(this.info.gunGrip);
    part(this.gun, 0.05, 0.14, 0.07, Vector3.Zero(), metal);
    part(this.gun, 0.07, 0.09, 0.34, new Vector3(0, 0.1, 0.1), metal);
    part(this.gun, 0.05, 0.05, 0.08, new Vector3(0, 0.1, 0.3), glow);
  }
}
