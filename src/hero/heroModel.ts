// ─────────────────────────────────────────────────────────────────────────────
// HERO MODEL — the character you see: bends the bones.
//
// A model is a skin around a skeleton. Every bone turns inside its parent (the hand
// follows the arm follows the back), so a pose is simply one rotation per bone.
// heroAnimator.ts says which clips to show; here we read each bone's rotation from
// them, mix them, and hand the result to the skeleton.
//
// The body itself, its face and its clothes come from people/peopleModels.ts.
// ─────────────────────────────────────────────────────────────────────────────

import { Quaternion, TransformNode, Vector3, type Scene, type ShadowGenerator } from "../core/babylon";
import { HERO_ANIM, type Clip } from "../config/heroAnimData";
import { HERO_LOOK, type Extra, type Scar } from "../config/looks";
import type { PeopleModels, Person } from "../people/peopleModels";
import type { Watched } from "../people/gaze";
import { Performer } from "../people/performer";
import { PoseLayer } from "../people/pose";
import { Spring } from "../people/random";
import type { FighterPose, Layer, Shot } from "./heroAnimator";
import { RealBody } from "../real/body";
import { realLook } from "../real/look";
import type { GunRack } from "./gunModel";
import type { SwordModel } from "./swordModel";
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

/** The lifelike hero has his own answer to these (real/heroChange.ts). */
const TODAY_ONLY = new Set<Extra>(["horns", "shards", "bowTie", "pouches"]);
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

export class HeroModel {
  readonly root: TransformNode;
  private bones: Bone[] = [];
  private hips = 0;
  private waist = 0;
  private clips = new Map<Clip, ClipTracks>();
  private weapons!: WeaponView;
  person!: Person;
  real!: RealBody;
  private shotKey = "";
  /** His face, eyes and posture. */
  readonly actor = new Performer("hero");
  private layer!: PoseLayer;
  private atEase = new Spring();
  private key = "";
  private blendStart = -Infinity;
  private clock = 0;
  private buffer = new Float32Array(4);
  private lastPose: FighterPose["action"] = null;
  /** Nobody to fight, nothing to aim at. Walking about is fine. */
  private isPeaceful = true;

  private constructor(scene: Scene) {
    this.root = new TransformNode("heroModel", scene);
  }

  static create(scene: Scene, people: PeopleModels, sword: SwordModel, guns: GunRack, shadows: ShadowGenerator): HeroModel {
    const model = new HeroModel(scene);
    model.person = people.create({ ...HERO_LOOK, beard: true }, "hero"); // the beard waits until he's old enough (heroLook.ts)
    model.person.restyle(HERO_LOOK);
    model.person.root.parent = model.root;
    model.readSkeleton(model.person.bones);
    model.layer = new PoseLayer(model.bones.map((b) => ({ name: b.node.name, turn: b.restTurn })));
    for (const [name, clip] of people.clips) {
      const tracks = (from: Map<string, Track>) => model.bones.map((b) => from.get(b.node.name) ?? null);
      model.clips.set(name as Clip, { length: clip.length, turns: tracks(clip.turns), places: tracks(clip.places) });
    }
    model.real = new RealBody(model.person, "hero", scene, shadows);
    model.weapons = new WeaponView(scene, sword, guns, model.real.bone(BONES.hand), model.real.bone(BONES.hips), model.root, shadows);
    return model;
  }

  addScar(scar: Scar): void {
    this.person.addScar(scar);
    this.real.soon(() => this.real.change?.addScar(scar));
  }

  private worn = new Map<Extra, { hairColor: string; meshes: ReturnType<Person["wear"]> }>();

  wear(extra: Extra, on = true): void {
    const { hairColor } = this.person.look;
    const old = this.worn.get(extra);
    // A moustache goes gray too.
    if (old && on && extra === "moustache" && old.hairColor !== hairColor) {
      for (const m of old.meshes) m.setEnabled(false);
      for (const m of old.meshes) this.person.remove(m);
      this.worn.delete(extra);
    }
    if (on && !this.worn.has(extra)) {
      const meshes = this.person.wear({ ...HERO_LOOK, extras: [extra], hairColor });
      this.worn.set(extra, { hairColor, meshes });
      for (const m of meshes) {
        if (!TODAY_ONLY.has(extra)) this.real.keep(m);
        m.parent = this.real.bone(m.name.split(" ").at(-2) ?? "Head");
      }
    }
    for (const m of this.worn.get(extra)?.meshes ?? []) m.setEnabled(on);
  }

  length(clip: Clip): number {
    return this.clip(clip).length;
  }

  /** @param pitch how far down the camera looks, for aiming */
  show(shot: Shot, pitch: number): void {
    this.clock = shot.clock;
    this.shotKey = shot.key;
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

  /**
   * The living part, on top of whatever the body does. Call after `show`.
   * @param atEase standing or strolling: a fight needs its poses exactly as they are
   * @param isSeen the camera can see his face
   */
  perform(dt: number, you: Watched | null, atEase: boolean, isSeen: boolean): void {
    this.actor.update(dt, you, this.layer.faces);
    this.layer.bend(this.bones.map((b) => b.node.rotationQuaternion as Quaternion), this.actor.posture, this.atEase.step(atEase ? 1 : 0, atEase ? 0.7 : 0.15, dt));
    if (isSeen && !this.real.isReady) this.person.face().pose(this.actor.face.now, this.actor.eyes);
    this.real.update(dt, { moves: /^(move|calm)$/.test(this.shotKey) ? 1 : 0, isSeen }, this.actor);
    this.real.change?.update(dt, realLook.on, this.isPeaceful);
  }

  /** @param away nobody to fight: the sword is folded up on his hip */
  showWeapons(p: FighterPose, aiming: boolean, away = false): void {
    const a = p.action;
    this.isPeaceful = away && !aiming && !a;
    const swinging = a?.kind === "swing" && (a.phase === "active" || (a.phase === "windup" && a.progress > HERO_ANIM.trail.fromWindup));
    const hitting = swinging || p.action?.kind === "plunge" || (p.action?.kind === "slam" && p.action.seconds < 0.08);
    if (p.action?.kind !== this.lastPose?.kind) this.weapons.newMove();
    this.lastPose = p.action;
    this.weapons.build = this.person.look.build ?? 0;
    this.weapons.isLifelike = realLook.on && this.real.isReady;
    this.weapons.show(p, aiming, hitting, !away, this.clock);
    this.real.holds.gun = this.weapons.gunInHand;
    this.real.holds.sword = this.weapons.inHand;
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
}
