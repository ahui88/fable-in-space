// ─────────────────────────────────────────────────────────────────────────────
// HERO MODEL — the character you see: loads the file and bends the bones.
//
// A model is a skin around a skeleton. Every bone turns inside its parent (the hand
// follows the arm follows the back), so a pose is simply one rotation per bone.
// heroAnimator.ts says which clips to show; here we read each bone's rotation from
// them, mix them, and hand the result to the skeleton.
//
// To try another character: another file here, with its bone names in BONES.
// ─────────────────────────────────────────────────────────────────────────────

import heroUrl from "../assets/models/hero-quaternius.glb?url";
import { Quaternion, TransformNode, Vector3, type Scene, type ShadowGenerator } from "../core/babylon";
import { ImportMeshAsync, PBRMaterial, type AnimationGroup } from "../core/babylonModels";
import { TUNING } from "../config/tuning";
import { HERO_ANIM, type Clip } from "../config/heroAnimData";
import { urlOrBytes } from "../core/dataUrl";
import type { FighterPose, Layer, Shot } from "./heroAnimator";
import { Track } from "./track";
import { WeaponView } from "./weaponView";

/** The bones with a special job. */
const BONES = { hips: "pelvis", waist: "spine_01", hand: "hand_r" };

interface Bone {
  node: TransformNode;
  parent: number;
  /** From the waist up. */
  isUpper: boolean;
  restTurn: Quaternion;
  restPlace: Vector3;
  turn: Quaternion;
  place: Vector3;
  /** The pose at the moment the latest blend began. */
  fromTurn: Quaternion;
  fromPlace: Vector3;
}

interface ClipTracks {
  length: number;
  turns: (Track | null)[];
  places: (Track | null)[];
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

export class HeroModel {
  readonly root: TransformNode;
  private bones: Bone[] = [];
  private hips = 0;
  private waist = 0;
  private clips = new Map<Clip, ClipTracks>();
  private weapons!: WeaponView;
  private key = "";
  private blendStart = -Infinity;
  private clock = 0;
  private buffer = new Float32Array(4);
  private lastPose: FighterPose["action"] = null;

  private constructor(scene: Scene) {
    this.root = new TransformNode("heroModel", scene);
  }

  static async load(scene: Scene, shadows: ShadowGenerator): Promise<HeroModel> {
    const model = new HeroModel(scene);
    const loaded = await ImportMeshAsync(urlOrBytes(heroUrl), scene, { pluginExtension: ".glb" });
    const holder = loaded.meshes[0];
    const box = holder.getHierarchyBoundingVectors();
    model.root.scaling.setAll(TUNING.hero.height / (box.max.y - box.min.y));
    holder.parent = model.root;

    for (const m of loaded.meshes) {
      if (m.getTotalVertices() === 0) continue;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true; // its box doesn't follow the bones, so Babylon could think it's off screen
      shadows.addShadowCaster(m);
      if (m.material instanceof PBRMaterial) {
        // A little self-illumination so the hero never disappears into shadow.
        m.material.emissiveTexture = m.material.albedoTexture;
        m.material.emissiveColor = m.material.albedoColor.scale(0.05);
        m.material.directIntensity = 0.75; // a white suit in full sun would lose all its shape
      }
    }
    model.readSkeleton(loaded.transformNodes);
    for (const g of loaded.animationGroups) {
      model.readClip(g);
      g.dispose();
    }
    model.weapons = new WeaponView(scene, model.bone(BONES.hand).node, shadows);
    return model;
  }

  length(clip: Clip): number {
    return this.clip(clip).length;
  }

  /** @param pitch how far down the camera looks, for aiming */
  show(shot: Shot, pitch: number): void {
    this.clock = shot.clock;
    // A new move: remember the pose we're in and blend away from it.
    if (shot.key !== this.key) {
      this.key = shot.key;
      this.blendStart = shot.clock;
      for (const b of this.bones) {
        b.fromTurn.copyFrom(b.turn);
        b.fromPlace.copyFrom(b.place);
      }
    }
    const t = shot.blend > 0 ? Math.min(1, Math.max(0, (shot.clock - this.blendStart) / shot.blend)) : 1;
    const eased = t * t * (3 - 2 * t);

    this.bones.forEach((b, i) => {
      this.mix(shot.body, i, b.turn, b.place);
      if (shot.land) {
        Quaternion.SlerpToRef(b.turn, this.turnIn(shot.land, i), shot.land.weight, b.turn);
        Vector3.LerpToRef(b.place, this.placeIn(shot.land, i), shot.land.weight, b.place);
      }
    });
    if (shot.legTurn !== 0 || shot.upper) this.splitAtTheWaist(shot, pitch);
    for (const b of this.bones) {
      if (eased < 1) {
        Quaternion.SlerpToRef(b.fromTurn, b.turn, eased, b.turn);
        Vector3.LerpToRef(b.fromPlace, b.place, eased, b.place);
      }
      b.node.rotationQuaternion = b.node.rotationQuaternion ?? new Quaternion();
      b.node.rotationQuaternion.copyFrom(b.turn);
      b.node.position.copyFrom(b.place);
    }
  }

  showWeapons(p: FighterPose, aiming: boolean): void {
    const a = p.action;
    const swinging = a?.kind === "swing" && (a.phase === "active" || (a.phase === "windup" && a.progress > HERO_ANIM.trail.fromWindup));
    const hitting = swinging || p.action?.kind === "plunge" || (p.action?.kind === "slam" && p.action.seconds < 0.08);
    if (p.action?.kind !== this.lastPose?.kind) this.weapons.newMove();
    this.lastPose = p.action;
    this.weapons.show(p, aiming, hitting, this.clock);
  }

  /**
   * Legs do one thing, the upper body another. The hips carry both, so if we only swapped the
   * arms, the aim would sway with every step. Instead the waist is turned so the upper body
   * faces exactly where its own clip says, whatever the hips below it are doing.
   */
  private splitAtTheWaist(shot: Shot, pitch: number): void {
    const hips = this.bones[this.hips];
    const waist = this.bones[this.waist];
    const below = this.modelTurn(this.hips, (i) => this.bones[i].turn, false);
    if (shot.legTurn !== 0) {
      // Positive is to the right, and the model's own right is -x.
      const turn = Quaternion.RotationAxis(Y, -shot.legTurn);
      hips.turn = Quaternion.Inverse(below).multiply(turn).multiply(below).multiply(hips.turn);
    }
    if (!shot.upper) return;
    const upper = shot.upper;
    let goal = this.modelTurn(this.waist, (i) => this.turnIn(upper, i).clone(), true);
    if (shot.aims) goal = Quaternion.RotationAxis(X, pitch).multiply(goal);
    const parent = below.multiply(hips.turn);
    this.bones.forEach((b, i) => {
      if (!b.isUpper || i === this.waist) return;
      Quaternion.SlerpToRef(b.turn, this.turnIn(upper, i), upper.weight, b.turn);
    });
    Quaternion.SlerpToRef(waist.turn, Quaternion.Inverse(parent).multiply(goal), upper.weight, waist.turn);
  }

  /** A bone's rotation as seen from the hero, not from its parent bone. */
  private modelTurn(index: number, turnOf: (i: number) => Quaternion, withItself: boolean): Quaternion {
    let result = withItself ? turnOf(index).clone() : Quaternion.Identity();
    for (let i = this.bones[index].parent; i >= 0; i = this.bones[i].parent) result = turnOf(i).multiply(result);
    return result;
  }

  private mix(layers: Layer[], i: number, turn: Quaternion, place: Vector3): void {
    let total = 0;
    for (const l of layers) {
      if (l.weight <= 0) continue;
      total += l.weight;
      const share = l.weight / total;
      if (share === 1) {
        turn.copyFrom(this.turnIn(l, i));
        place.copyFrom(this.placeIn(l, i));
      } else {
        Quaternion.SlerpToRef(turn, this.turnIn(l, i), share, turn);
        Vector3.LerpToRef(place, this.placeIn(l, i), share, place);
      }
    }
  }

  private scratchTurn = new Quaternion();
  private scratchPlace = new Vector3();

  private turnIn(l: Layer, i: number): Quaternion {
    const track = this.clip(l.clip).turns[i];
    if (!track) return this.bones[i].restTurn;
    const [x, y, z, w] = track.read(l.time, this.buffer);
    return this.scratchTurn.copyFromFloats(x, y, z, w);
  }

  private placeIn(l: Layer, i: number): Vector3 {
    const track = this.clip(l.clip).places[i];
    if (!track) return this.bones[i].restPlace;
    const [x, y, z] = track.read(l.time, this.buffer);
    return this.scratchPlace.copyFromFloats(x, y, z);
  }

  private clip(name: Clip): ClipTracks {
    const c = this.clips.get(name);
    if (!c) throw new Error(`The hero model has no animation called "${name}"`);
    return c;
  }

  private bone(name: string): Bone {
    const b = this.bones.find((x) => x.node.name === name);
    if (!b) throw new Error(`The hero model has no bone called "${name}"`);
    return b;
  }

  /** Lists the bones, parents before children. */
  private readSkeleton(nodes: TransformNode[]): void {
    const depth = (n: TransformNode) => {
      let d = 0;
      for (let p = n.parent; p; p = p.parent) d++;
      return d;
    };
    for (const node of [...nodes].sort((a, b) => depth(a) - depth(b))) {
      const parent = this.bones.findIndex((b) => b.node === node.parent);
      const turn = node.rotationQuaternion?.clone() ?? new Quaternion();
      this.bones.push({
        node, parent,
        isUpper: node.name === BONES.waist || (parent >= 0 && this.bones[parent].isUpper),
        restTurn: turn, restPlace: node.position.clone(),
        turn: turn.clone(), place: node.position.clone(), fromTurn: turn.clone(), fromPlace: node.position.clone(),
      });
    }
    this.hips = this.bones.indexOf(this.bone(BONES.hips));
    this.waist = this.bones.indexOf(this.bone(BONES.waist));
  }

  /** Takes the recorded rotations out of a Babylon animation, so we can read them at any moment we like. */
  private readClip(group: AnimationGroup): void {
    const clip: ClipTracks = { length: 0, turns: this.bones.map(() => null), places: this.bones.map(() => null) };
    for (const { target, animation } of group.targetedAnimations) {
      const i = this.bones.findIndex((b) => b.node === target);
      if (i < 0) continue;
      const keys = animation.getKeys();
      const times = Float32Array.from(keys, (k) => k.frame / animation.framePerSecond);
      clip.length = Math.max(clip.length, times[times.length - 1]);
      if (animation.targetProperty === "rotationQuaternion") {
        clip.turns[i] = new Track(times, Float32Array.from(keys.flatMap(({ value: q }) => [q.x, q.y, q.z, q.w])), 4);
      } else if (animation.targetProperty === "position") {
        clip.places[i] = new Track(times, Float32Array.from(keys.flatMap(({ value: p }) => [p.x, p.y, p.z])), 3);
      }
    }
    this.clips.set(group.name as Clip, clip);
  }
}
