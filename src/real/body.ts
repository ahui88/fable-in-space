// ─────────────────────────────────────────────────────────────────────────────
// REAL BODY — a lifelike person laid over one of the game's people.
//
// The game goes on moving its old body, which nobody sees anymore. Every frame the lifelike
// one takes its pose from one of two places, or a blend of both:
//   recorded  movement of real people (standing, walking, running, talking)
//   copied    whatever the old body does (a swing, a roll, a jump), bone by bone
// Then its feet look for the ground, and the face gets the performer's muscles and eyes.
//
// Everything is worked out in the body's own space: x to its left, y up, z ahead.
// ─────────────────────────────────────────────────────────────────────────────

import { Quaternion, TransformNode, Vector3, type AbstractMesh, type Mesh, type Scene, type ShadowGenerator } from "../core/babylon";
import { LoadAssetContainerAsync, type AssetContainer, type MorphTarget, type PBRMaterial } from "../core/babylonModels";
import { unpack } from "../core/packed";
import type { Muscle } from "../config/faceData";
import type { Move } from "../people/crowd";
import type { Person } from "../people/peopleModels";
import type { Performer } from "../people/performer";
import { PoseLayer } from "../people/pose";
import { realLook } from "./look";
import { REAL_MOVES, REAL_WOMEN } from "./cast";
import { copyPose, loadMoves, mixPose, MOVE_BONES, newPose, readClip, type Pose, type RealClip } from "./moves";
import { HeroChange } from "./heroChange";
import { heroMaterials } from "./heroSkin";
import { realMaterials, type RealPart } from "./skin";

const models = import.meta.glob(["../assets/real/*.bin", "!../assets/real/moves.bin"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const partLists = import.meta.glob(["../assets/real/*.json", "!../assets/real/moves.json"], { eager: true, import: "default" }) as Record<string, RealPart[]>;

/** The old body's bone, the new one's, and the next along (to line up the two resting poses). */
const PAIRS: [string, string, string?, string?][] = [["pelvis", "Pelvis"], ["spine_01", "Spine"], ["spine_02", "Spine1"], ["spine_03", "Spine2"], ["neck_01", "Neck"], ["Head", "Head"]];
for (const [s, S] of [["l", "L"], ["r", "R"]]) {
  PAIRS.push([`clavicle_${s}`, `${S} Clavicle`], [`upperarm_${s}`, `${S} UpperArm`, `lowerarm_${s}`, `${S} Forearm`], [`lowerarm_${s}`, `${S} Forearm`, `hand_${s}`, `${S} Hand`], [`hand_${s}`, `${S} Hand`, `middle_01_${s}`, `${S} Finger2`]);
  PAIRS.push([`thigh_${s}`, `${S} Thigh`, `calf_${s}`, `${S} Calf`], [`calf_${s}`, `${S} Calf`, `foot_${s}`, `${S} Foot`], [`foot_${s}`, `${S} Foot`], [`ball_${s}`, `${S} Toe0`]);
  for (const [name, n] of [["thumb", 0], ["index", 1], ["middle", 2], ["ring", 3], ["pinky", 4]] as const)
    for (const k of [1, 2, 3]) PAIRS.push([`${name}_0${k}_${s}`, `${S} Finger${n}${k === 1 ? "" : k - 1}`, ...(k < 3 ? [`${name}_0${k + 1}_${s}`, `${S} Finger${n}${k}`] : [])] as never);
}

/** Which of the model's muscles make one of the game's. */
const FACE: Record<Muscle, [string, number][]> = {
  browInL: [["AK_03_BrowInnerUp", 0.5]], browInR: [["AK_03_BrowInnerUp", 0.5]],
  browUpL: [["AK_04_BrowOuterUpLeft", 1]], browUpR: [["AK_05_BrowOuterUpRight", 1]],
  browDownL: [["AK_01_BrowDownLeft", 1]], browDownR: [["AK_02_BrowDownRight", 1]],
  blinkL: [["AK_09_EyeBlinkLeft", 1]], blinkR: [["AK_10_EyeBlinkRight", 1]],
  squintL: [["AK_19_EyeSquintLeft", 0.7], ["AK_07_CheekSquintLeft", 0.7]], squintR: [["AK_20_EyeSquintRight", 0.7], ["AK_08_CheekSquintRight", 0.7]],
  sneerL: [["AK_50_NoseSneerLeft", 0.8], ["AK_48_MouthUpperUpLeft", 0.3]], sneerR: [["AK_51_NoseSneerRight", 0.8], ["AK_49_MouthUpperUpRight", 0.3]],
  smileL: [["AK_44_MouthSmileLeft", 0.8], ["AU_12_L_LipCornerPuller", 0.75]], smileR: [["AK_45_MouthSmileRight", 0.8], ["AU_12_R_LipCornerPuller", 0.75]],
  frownL: [["AK_30_MouthFrownLeft", 0.8]], frownR: [["AK_31_MouthFrownRight", 0.8]],
  open: [["AK_25_JawOpen", 0.95]], oo: [["AK_38_MouthPucker", 0.6], ["AK_32_MouthFunnel", 0.5]], ee: [["AK_46_MouthStretchLeft", 0.6], ["AK_47_MouthStretchRight", 0.6]],
  press: [["AK_36_MouthPressLeft", 0.7], ["AK_37_MouthPressRight", 0.7]], fv: [["AA_VI_02_FF", 0.8]], chin: [["AK_42_MouthShrugLower", 0.8]], aside: [["AK_33_MouthLeft", 0.5], ["AK_39_MouthRight", -0.5]],
};
const RAD = Math.PI / 180;
/** How far each joint of a finger bends around a grip, in degrees: index, middle, ring, little finger. */
const GRIP: [number, number[]][] = [[1, [50, 70, 40]], [2, [58, 82, 45]], [3, [62, 84, 45]], [4, [64, 84, 45]]];
const GRIP_AXIS = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

interface Joint {
  node: TransformNode;
  name: string;
  parent: number;
  restTurn: Quaternion;
  restPlace: Vector3;
  turn: Quaternion;
  place: Vector3;
  /** From the body, not from the parent bone. */
  allTurn: Quaternion;
  allPlace: Vector3;
}

function readJoints(nodes: TransformNode[]): Joint[] {
  const depth = (n: TransformNode) => { let d = 0; for (let p = n.parent; p; p = p.parent) d++; return d; };
  const out: Joint[] = [];
  for (const node of [...nodes].sort((a, b) => depth(a) - depth(b))) {
    const turn = node.rotationQuaternion?.clone() ?? Quaternion.Identity();
    out.push({ node, name: node.name, parent: out.findIndex((j) => j.node === node.parent), restTurn: turn.clone(), restPlace: node.position.clone(), turn, place: node.position.clone(), allTurn: new Quaternion(), allPlace: new Vector3() });
  }
  return out;
}
const scrap = new Vector3();
function walk(joints: Joint[], from = 0): void {
  for (let i = from; i < joints.length; i++) {
    const j = joints[i];
    if (j.parent < 0) {
      j.allTurn.copyFrom(j.turn);
      j.allPlace.copyFrom(j.place);
      continue;
    }
    const p = joints[j.parent];
    p.allTurn.multiplyToRef(j.turn, j.allTurn);
    j.place.rotateByQuaternionToRef(p.allTurn, scrap);
    p.allPlace.addToRef(scrap, j.allPlace);
  }
}
/** The shortest turn from one direction to another. */
function between(a: Vector3, b: Vector3): Quaternion {
  const [x, y] = [a.normalizeToNew(), b.normalizeToNew()];
  const c = Vector3.Cross(x, y);
  const q = new Quaternion(c.x, c.y, c.z, 1 + Vector3.Dot(x, y));
  return q.lengthSquared() < 1e-8 ? Quaternion.Identity() : q.normalize();
}

/** What the body under it is up to. */
export interface Doing {
  /** Townspeople: the move they play. */
  move?: Move;
  /** The hero: 1 while he just stands, walks or runs, 0 while he fights. */
  moves?: number;
  isSeen: boolean;
}

/** So close to the skin that their shadow would only be a row of blocks. */
const FLAT = new Set(["mark jaw", "mark eye", "beard"]);
/** Fear is faster than habit. */
const SUDDEN = new Set<Move>(["Run", "Cower", "HandsUp"]);

/** How high the ground is here, above the flat floor the game walks on. */
export const ground = { height: (_x: number, _z: number): number => 0 };

export class RealBody {
  isReady = false;
  /** Eyes shut, for good. Say so before the body has arrived. */
  isAsleep = false;
  private readonly old: Joint[];
  private joints: Joint[] = [];
  private pairs: { from: Joint; to: number; fromRest: Quaternion; toRest: Quaternion }[] = [];
  private meshes: Mesh[] = [];
  private holder!: TransformNode;
  private clips!: Map<string, RealClip>;
  private byBone: number[] = [];
  private legs: { thigh: number; calf: number; foot: number; toe: number }[] = [];
  private eyes: number[] = [];
  private layer!: PoseLayer;
  private morphs = new Map<string, MorphTarget[]>();
  private kept = new Set<AbstractMesh>();
  private stand = new Map<string, TransformNode>();
  private hipShare = 1;
  private hipHeight = 0.9;

  // What plays now, and what it blends away from
  private pose = newPose();
  private other = newPose();
  private from = newPose();
  private clip: RealClip | null = null;
  private time = 0;
  private since = 9;
  private move: Move | null = null;
  private step = Math.random();
  private recorded = 1;
  private speed = 0;
  private yaw = 0;
  private lean = { side: 0, ahead: 0 };
  private last: { at: Vector3; yaw: number } | null = null;
  private sunk = 0;
  private feet = [0, 0];
  private hero: boolean;
  private sex: "m" | "f";

  /** @param isStatue only his shape: he doesn't change, and nobody paints his skin */
  constructor(private readonly person: Person, readonly id: string, scene: Scene, shadows: ShadowGenerator, private readonly isStatue = false) {
    this.hero = id === "hero";
    this.sex = REAL_WOMEN.has(id) ? "f" : "m";
    this.old = readJoints(person.bones);
    walk(this.old);
    void this.load(scene, shadows).catch((e) => console.warn(`${id} stays as they were`, e));
  }

  private async load(scene: Scene, shadows: ShadowGenerator): Promise<void> {
    const [c, clips] = await Promise.all([unpack(models[`../assets/real/${this.id}.bin`]).then((b) => LoadAssetContainerAsync(new Uint8Array(b), scene, { pluginExtension: ".glb" })) as Promise<AssetContainer>, loadMoves()]);
    // All of them or nobody: a body whose head is still on its way is not a nice sight
    const mats = realMaterials(this.id, partLists[`../assets/real/${this.id}.json`], scene);
    if (this.hero && !this.isStatue) heroMaterials(mats, scene);
    const pictures = [...mats.values()].flatMap((m) => m.getActiveTextures());
    for (let waited = 0; waited < 120 && pictures.some((t) => !t.isReady()); waited += 0.1) await new Promise((go) => setTimeout(go, 100));
    if (this.person.root.isDisposed()) return;
    this.clips = clips;
    c.addAllToScene();
    this.holder = c.rootNodes[0] as TransformNode;
    this.holder.parent = this.person.root;
    const nodes = this.holder.getDescendants(false) as TransformNode[];
    this.joints = readJoints(nodes.filter((n) => n.name.startsWith("Bip01 ")));
    // Whatever stands between the feet and the hips belongs to the hips.
    const rig = this.joints[0].node.parent as TransformNode;
    if (rig !== this.holder) {
      for (const p of [this.joints[0].place, this.joints[0].restPlace]) p.addInPlace(rig.position);
      rig.position.setAll(0);
    }
    walk(this.joints);
    // Both at rest: the old one has been moving about meanwhile
    for (const o of this.old) {
      o.turn.copyFrom(o.restTurn);
      o.place.copyFrom(o.restPlace);
    }
    walk(this.old);
    this.pairUp();
    for (const m of c.meshes as Mesh[]) {
      if (!m.getTotalVertices()) continue;
      const part = (m.material?.name ?? "").replace(/\.\d+$/, "");
      const mat = mats.get(part);
      const was = m.material;
      if (mat) m.material = mat;
      if (was && mat) mat.sideOrientation = was.sideOrientation;
      this.parts.set(m, part);
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      m.receiveShadows = true;
      m.metadata = { dark: true };
      if (!FLAT.has(part)) shadows.addShadowCaster(m, false);
      this.meshes.push(m);
      const mm = m.morphTargetManager;
      for (let i = 0; mm && i < mm.numTargets; i++) {
        const t = mm.getTarget(i);
        this.morphs.set(t.name, [...(this.morphs.get(t.name) ?? []), t]);
      }
    }
    if (this.isAsleep) for (const n of ["AK_09_EyeBlinkLeft", "AK_10_EyeBlinkRight"]) for (const t of this.morphs.get(n) ?? []) t.influence = 1;
    this.mats = mats;
    this.isReady = true;
    if (this.hero && !this.isStatue) this.change = new HeroChange(this, mats, scene);
    for (const f of this.whenReady.splice(0)) f();
    this.update(0.016, { move: "Stand", moves: 1, isSeen: false }, null); // nobody waits with their arms out
  }

  private mats = new Map<string, PBRMaterial>();
  /** What each mesh is: the name of its material in the model. */
  private parts = new Map<Mesh, string>();
  private off = new Set<string>();
  private whenReady: (() => void)[] = [];
  /** Only the hero has this: he changes. */
  change: HeroChange | null = null;
  /** Now, or as soon as the body is here. */
  soon(f: () => void): void {
    if (this.isReady) f();
    else this.whenReady.push(f);
  }
  part(name: string): Mesh[] {
    return this.meshes.filter((m) => this.parts.get(m) === name);
  }
  /** Made of something else: bronze, say. */
  recast(of: (part: string, was: PBRMaterial) => PBRMaterial): void {
    for (const m of this.meshes) {
      const was = m.material as PBRMaterial;
      m.material = of(this.parts.get(m) ?? "", was);
      m.material.sideOrientation = was.sideOrientation;
    }
  }
  /** Parts that aren't there: a beard at twenty, a suit in the closet. */
  setOff(names: Set<string>): void {
    this.off = names;
    for (const m of this.meshes) m.isVisible = this.isShown && !names.has(this.parts.get(m) ?? "");
  }
  /** Give parts the materials that have arrived since. */
  dress(): void {
    for (const m of this.meshes) {
      const mat = this.mats.get(this.parts.get(m) ?? "");
      if (!mat || m.material === mat || this.parts.get(m) === "eyeL") continue;
      mat.sideOrientation = m.material?.sideOrientation ?? mat.sideOrientation;
      m.material = mat;
    }
  }
  /** One of the model's shapes, 0 to 1: Old, Strong, Lean, Long. */
  shape(name: string, much: number): void {
    for (const t of this.morphs.get(name) ?? []) if (t.influence !== much) t.influence = much;
  }

  /** Something the old body wears that the new one should keep. */
  keep(mesh: AbstractMesh): void {
    this.kept.add(mesh);
  }

  /** A stand-in for one of the old body's bones, in the new body's place. Hang things on it. */
  bone(name: string): TransformNode {
    let n = this.stand.get(name);
    if (n) return n;
    const old = this.old.find((j) => j.name === name) as Joint;
    n = new TransformNode(`${name} (real)`, this.person.root.getScene());
    n.parent = this.old[0].node.parent;
    n.rotationQuaternion = old.allTurn.clone();
    n.position.copyFrom(old.allPlace);
    this.stand.set(name, n);
    return n;
  }

  /** Lines up how the two bodies stand at rest, so that a turn of one means the same on the other. */
  private pairUp(): void {
    const at = (name: string) => this.joints.findIndex((j) => j.name === `Bip01 ${name}`);
    const was = (name: string) => this.old.find((j) => j.name === name);
    const aligned = this.joints.map((j) => j.allTurn.clone());
    const extra = this.joints.map(() => Quaternion.Identity());
    this.joints.forEach((j, i) => {
      if (j.parent >= 0) extra[i] = extra[j.parent].clone();
      const pair = PAIRS.find(([, to]) => `Bip01 ${to}` === j.name);
      const [from, next] = [pair?.[2] ? was(pair[2]) : undefined, pair?.[3] ? this.joints[at(pair[3])] : undefined];
      const own = pair && was(pair[0]);
      if (from && next && own) {
        const now = next.allPlace.subtract(j.allPlace).applyRotationQuaternion(extra[i]);
        extra[i] = between(now, from.allPlace.subtract(own.allPlace)).multiply(extra[i]);
      }
      aligned[i] = extra[i].multiply(j.allTurn);
    });
    for (const [a, b] of PAIRS) {
      const [from, to] = [was(a), at(b)];
      if (from && to >= 0) this.pairs.push({ from, to, fromRest: Quaternion.Inverse(from.allTurn), toRest: aligned[to] });
    }
    this.pairs.sort((a, b) => a.to - b.to);
    this.byBone = MOVE_BONES.map((n) => this.joints.findIndex((j) => j.name === n));
    this.legs = ["L", "R"].map((s) => ({ thigh: at(`${s} Thigh`), calf: at(`${s} Calf`), foot: at(`${s} Foot`), toe: at(`${s} Toe0`) }));
    this.eyes = [at("LEye"), at("REye")];
    const hips = this.joints[at("Pelvis")].allPlace.y;
    this.hipHeight = hips;
    this.hipShare = hips / (was("pelvis") as Joint).allPlace.y;
    const names: Record<string, string> = Object.fromEntries(PAIRS.slice(0, 6).map(([a, b]) => [`Bip01 ${b}`, a]));
    this.layer = new PoseLayer(this.joints.map((j) => ({ name: names[j.name] ?? j.name, turn: j.restTurn })));
  }

  /** Every drawn frame, after the old body has its pose. */
  update(dt: number, doing: Doing, actor: Performer | null): void {
    if (!this.isReady) return this.followOld(); // what he holds needs a hand, also before the new one is here
    if (realLook.on !== this.isShown) {
      this.isShown = realLook.on;
      for (const m of this.meshes) m.isVisible = this.isShown && !this.off.has(this.parts.get(m) ?? "");
      for (const m of this.person.meshes) m.isVisible = true;
    }
    if (!this.isShown) return this.followOld();
    for (const m of this.person.meshes) if (m.isVisible !== this.kept.has(m)) m.isVisible = this.kept.has(m);
    this.watch(dt);
    if (this.hero) this.roam(dt, doing.moves ?? 0);
    else this.play(dt, doing.move ?? "Stand");
    this.settle(dt);
    this.closeHand();
    walk(this.joints);
    this.stepOnGround(dt);
    if (actor) this.act(actor, doing.isSeen);
    for (const j of this.joints) {
      (j.node.rotationQuaternion ??= new Quaternion()).copyFrom(j.turn);
      j.node.position.copyFrom(j.place);
    }
    this.moveStandIns();
  }

  /** How fast and which way the body really goes. */
  private watch(dt: number): void {
    const root = this.person.root;
    root.computeWorldMatrix(true);
    const at = root.getAbsolutePosition().clone();
    const ahead = Vector3.TransformNormal(new Vector3(0, 0, 1), root.getWorldMatrix());
    const yaw = Math.atan2(ahead.x, ahead.z);
    if (this.last && dt > 1e-4) {
      const far = Math.hypot(at.x - this.last.at.x, at.z - this.last.at.z);
      const speed = far > 2 ? 0 : far / dt;
      const before = this.speed;
      this.speed += (speed - this.speed) * (1 - Math.exp(-11 * dt));
      const turn = Math.atan2(Math.sin(yaw - this.last.yaw), Math.cos(yaw - this.last.yaw)) / dt;
      this.yaw += (turn - this.yaw) * (1 - Math.exp(-7 * dt));
      // Lean into the curve as far as it takes not to fall over, and into speeding up.
      const side = Math.atan((this.speed * this.yaw) / 9.8) * 0.55;
      const push = Math.max(-0.16, Math.min(0.16, ((this.speed - before) / dt) * 0.011));
      this.lean.side += (Math.max(-0.3, Math.min(0.3, side)) - this.lean.side) * (1 - Math.exp(-8 * dt));
      this.lean.ahead += (push - this.lean.ahead) * (1 - Math.exp(-6 * dt));
    }
    this.last = { at, yaw };
  }

  private get(name: string): RealClip {
    return (this.clips.get(`${this.sex}_${name}`) ?? this.clips.get(`m_${name}`)) as RealClip;
  }

  private begin(clip: RealClip, anywhere: boolean): void {
    if (clip === this.clip) return;
    copyPose(this.pose, this.from);
    this.since = this.clip ? 0 : 9;
    this.clip = clip;
    this.time = anywhere ? Math.random() * clip.length : 0;
  }

  /** Townspeople: the recorded version of whatever they do. */
  private play(dt: number, move: Move): void {
    const list = REAL_MOVES[move];
    this.recorded += ((list ? 1 : 0) - this.recorded) * (1 - Math.exp(-6 * dt));
    if (list && (move !== this.move || (this.clip && !list.hold && this.time > this.clip.length))) {
      const names = (this.sex === "f" && list.f) || list.m;
      const next = this.get(names[Math.floor(Math.random() * names.length)]);
      if (next === this.clip) this.time %= next.length;
      else this.begin(next, next.length > 12);
    }
    this.move = move;
    if (!this.clip) return;
    this.time += dt;
    this.since += dt;
    let at = this.time;
    const hold = (this.sex === "f" && list?.holdF) || list?.hold;
    if (hold) {
      const [from, to, speed] = hold;
      const long = to - from;
      const s = (at * speed) % (2 * long);
      at = from + (s < long ? s : 2 * long - s);
    }
    readClip(this.clip, at, this.pose);
    const t = Math.min(1, this.since / (SUDDEN.has(move) ? 0.32 : 0.7));
    if (t < 1) {
      copyPose(this.pose, this.other);
      copyPose(this.from, this.pose);
      mixPose(this.pose, this.other, t * t * (3 - 2 * t));
    }
  }

  /** The hero: stands, walks, runs and sprints, with steps as long as the ground he covers. */
  private roam(dt: number, moves: number): void {
    this.recorded += (moves - this.recorded) * (1 - Math.exp(-(moves > this.recorded ? 9 : 24) * dt));
    const idle = this.get("idle_neutral_02");
    this.time += dt;
    const gaits = [this.get("walk_slow_01"), this.get("walk_neutral"), this.get("run_slow_01"), this.get("run_neutral"), this.get("run_fast_01")];
    const v = this.speed;
    let k = 0;
    while (k < gaits.length - 2 && v > gaits[k + 1].speed) k++;
    const [a, b] = [gaits[k], gaits[k + 1]];
    const t = Math.min(1, Math.max(0, (v - a.speed) / (b.speed - a.speed)));
    const long = (c: RealClip) => c.speed * c.length;
    const stride = long(a) * (1 - t) + long(b) * t;
    this.step = (this.step + (v * dt) / Math.max(0.5, stride)) % 1;
    readClip(idle, this.time, this.pose);
    const walks = Math.min(1, Math.max(0, (v - 0.12) / 0.6));
    if (walks <= 0) return;
    const read = (c: RealClip, out: Pose) => readClip(c, (this.step + c.lead) * c.length, out);
    read(a, this.other);
    if (t > 0) {
      read(b, this.from);
      mixPose(this.other, this.from, t);
    }
    mixPose(this.pose, this.other, walks);
  }

  /** The recorded pose, the copied pose, or something in between, onto the bones. */
  private settle(dt: number): void {
    void dt;
    const { joints, recorded } = this;
    for (const j of joints) {
      j.turn.copyFrom(j.restTurn);
      j.place.copyFrom(j.restPlace);
    }
    if (recorded > 0.001) {
      const t = this.pose.turns;
      this.byBone.forEach((i, k) => i >= 0 && joints[i].turn.copyFromFloats(t[k * 4], t[k * 4 + 1], t[k * 4 + 2], t[k * 4 + 3]));
      const [x, y, z] = this.pose.hips;
      const usual = this.sex === "f" ? 0.919 : 0.896;
      joints[0].place.set(x, y * (this.hipHeight / usual), z);
      if (this.hero) joints[0].turn = Quaternion.RotationAxis(new Vector3(0, 0, 1), this.lean.side).multiply(Quaternion.RotationAxis(new Vector3(1, 0, 0), this.lean.ahead + Math.min(0.1, this.speed * 0.008))).multiply(joints[0].turn);
    }
    if (recorded > 0.999) return;
    for (const o of this.old) {
      if (o.node.rotationQuaternion) o.turn.copyFrom(o.node.rotationQuaternion);
      o.place.copyFrom(o.node.position);
    }
    walk(this.old);
    let p = 0;
    const pelvis = this.old.find((j) => j.name === "pelvis") as Joint;
    const goal = new Quaternion();
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i];
      const above = j.parent >= 0 ? this.copied[j.parent] : Quaternion.Identity();
      const mine = (this.copied[i] ??= new Quaternion());
      if (this.pairs[p]?.to === i) {
        const { from, fromRest, toRest } = this.pairs[p++];
        from.allTurn.multiplyToRef(fromRest, goal);
        goal.multiplyToRef(toRest, mine);
        const own = Quaternion.Inverse(above).multiply(mine);
        if (recorded < 0.001) j.turn.copyFrom(own);
        else Quaternion.SlerpToRef(own, j.turn, recorded, j.turn);
      } else above.multiplyToRef(j.restTurn, mine);
    }
    const place = pelvis.allPlace.scale(this.hipShare);
    Vector3.LerpToRef(place, joints[0].place, recorded, joints[0].place);
  }
  private copied: Quaternion[] = [];

  /** Each foot goes where the ground is, the hips give way, and the knee follows. */
  private stepOnGround(dt: number): void {
    if (!this.last) return;
    const { at, yaw } = this.last;
    const size = this.person.root.absoluteScaling.y || 1;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const isLow = Math.abs(at.y) < 0.07; // on a porch the floor is flat
    const under = this.legs.map(({ foot }) => {
      if (!isLow) return 0;
      const p = this.joints[foot].allPlace;
      // The body's left is the world's -x
      const [x, z] = [-p.x * size, (p.z + 0.06) * size];
      return ground.height(at.x + x * c + z * s, at.z - x * s + z * c) / size;
    });
    const soon = 1 - Math.exp(-18 * dt);
    this.feet = this.feet.map((f, i) => f + (under[i] - f) * soon);
    this.sunk += (Math.min(...under) - this.sunk) * soon;
    if (Math.abs(this.sunk) + Math.abs(this.feet[0]) + Math.abs(this.feet[1]) < 0.0015) return;
    const { joints } = this;
    joints[0].place.y += this.sunk;
    walk(joints);
    this.legs.forEach((leg, i) => this.reach(leg, this.feet[i] - this.sunk));
    walk(joints);
  }

  /** Lifts one foot by so much, by bending hip and knee. */
  private reach({ thigh, calf, foot }: { thigh: number; calf: number; foot: number }, up: number): void {
    if (Math.abs(up) < 0.0008) return;
    const J = this.joints;
    const [h, k, a] = [J[thigh].allPlace, J[calf].allPlace, J[foot].allPlace];
    const goal = a.add(new Vector3(0, up, 0));
    const [l1, l2] = [Vector3.Distance(h, k), Vector3.Distance(k, a)];
    const d = Math.min(l1 + l2 - 0.002, Math.max(0.1, Vector3.Distance(h, goal)));
    const knee = (x: number) => Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - x * x) / (2 * l1 * l2))));
    const bend = knee(Vector3.Distance(h, a)) - knee(d);
    const axis = Vector3.Cross(a.subtract(k), h.subtract(k));
    if (axis.lengthSquared() < 1e-8) axis.set(1, 0, 0);
    axis.normalize();
    const footTurn = J[foot].allTurn.clone();
    const turnBy = (i: number, q: Quaternion) => {
      J[i].allTurn = q.multiply(J[i].allTurn);
      const up_ = J[J[i].parent].allTurn;
      J[i].turn = Quaternion.Inverse(up_).multiply(J[i].allTurn);
    };
    const q1 = Quaternion.RotationAxis(axis, bend);
    turnBy(calf, q1);
    const a2 = k.add(a.subtract(k).applyRotationQuaternion(q1));
    const q2 = between(a2.subtract(h), goal.subtract(h));
    turnBy(thigh, q2);
    J[calf].allTurn = J[thigh].allTurn.multiply(J[calf].turn);
    J[foot].turn = Quaternion.Inverse(J[calf].allTurn).multiply(footTurn); // the sole stays as it was
  }

  /** Posture, eyes and face, from the same performer that moves the old face. */
  private act(actor: Performer, isSeen: boolean): void {
    const { joints, layer } = this;
    const at = (n: string) => joints.findIndex((j) => j.name === `Bip01 ${n}`);
    const [neck, left, right] = (this.neckAndShoulders ??= [at("Neck"), at("L Clavicle"), at("R Clavicle")]);
    const before = joints[neck].turn.clone();
    layer.bend(joints.map((j) => j.turn), { ...actor.posture, headNod: actor.posture.headNod + 3 }, this.recorded);
    // Here the shoulders hang on the neck. A turning head mustn't take the arms along.
    const back = Quaternion.Inverse(joints[neck].turn).multiply(before);
    for (const i of [left, right]) joints[i].turn = back.multiply(joints[i].turn);
    if (!isSeen) return;
    const { aim } = actor.gaze;
    const side = Math.max(-30, Math.min(30, aim.side - layer.faces.side)) * RAD;
    const up = Math.max(-22, Math.min(18, aim.up - layer.faces.up)) * RAD;
    walk(joints);
    for (const i of this.eyes) {
      const j = joints[i];
      const head = joints[j.parent].allTurn;
      const headRest = this.joints[j.parent];
      const rest = (this.headRest ??= this.restOf(j.parent));
      void headRest;
      // Turned as seen from the face
      const look = rest.multiply(Quaternion.Identity());
      const q = Quaternion.RotationYawPitchRoll(side, -up, 0);
      j.turn = Quaternion.Inverse(look).multiply(q).multiply(look).multiply(j.restTurn);
      void head;
    }
    for (const [muscle, list] of Object.entries(FACE) as [Muscle, [string, number][]][]) {
      const pull = actor.face.now[muscle];
      for (const [name, share] of list) this.pulls.set(name, (this.pulls.get(name) ?? 0) + pull * share);
    }
    const wide = [actor.face.now.blinkL, actor.face.now.blinkR].map((b) => Math.max(0, -b * 4));
    this.pulls.set("AK_21_EyeWideLeft", wide[0]);
    this.pulls.set("AK_22_EyeWideRight", wide[1]);
    for (const [name, v] of this.pulls) {
      for (const t of this.morphs.get(name) ?? []) {
        const now = Math.max(0, Math.min(1.2, v));
        if (Math.abs(t.influence - now) > 0.004) t.influence = now;
      }
      this.pulls.set(name, 0);
    }
  }
  private pulls = new Map<string, number>();
  private neckAndShoulders: number[] | null = null;
  private headRest: Quaternion | null = null;
  /** What he holds in his right hand, 0 to 1: a blaster (the index finger stays at the trigger) or the sword (everything closes). */
  readonly holds = { gun: 0, sword: 0 };
  /** Fingers around the grip. The recorded hands know nothing of what's in them. */
  private closeHand(): void {
    const { gun, sword } = this.holds;
    const how = Math.max(gun, sword);
    if (how <= 0) return;
    for (const [finger, bends] of GRIP) {
      const strength = finger === 1 ? sword + gun * 0.45 * (1 - sword) : 1;
      bends.forEach((bend, k) => {
        const j = this.joints.find((x) => x.name === `Bip01 R Finger${finger}${k || ""}`);
        if (!j) return;
        const goal = j.restTurn.multiply(Quaternion.RotationAxis(GRIP_AXIS, bend * RAD * strength));
        Quaternion.SlerpToRef(j.turn, goal, how, j.turn);
      });
    }
  }

  private restOf(i: number): Quaternion {
    let q = Quaternion.Identity();
    for (let k = i; k >= 0; k = this.joints[k].parent) q = this.joints[k].restTurn.multiply(q);
    return q;
  }

  private isShown = true;
  /** Today's look: what hangs on the stand-ins follows the old bones again. */
  private followOld(): void {
    if (!this.stand.size) return;
    for (const o of this.old) {
      if (o.node.rotationQuaternion) o.turn.copyFrom(o.node.rotationQuaternion);
      o.place.copyFrom(o.node.position);
    }
    walk(this.old);
    for (const [name, node] of this.stand) {
      const o = this.old.find((j) => j.name === name) as Joint;
      (node.rotationQuaternion as Quaternion).copyFrom(o.allTurn);
      node.position.copyFrom(o.allPlace);
    }
  }

  private moveStandIns(): void {
    if (!this.stand.size) return;
    walk(this.joints);
    for (const [name, node] of this.stand) {
      const pair = this.pairs.find((p) => p.from.name === name);
      if (!pair) continue;
      const j = this.joints[pair.to];
      (node.rotationQuaternion as Quaternion).copyFrom(j.allTurn.multiply(Quaternion.Inverse(pair.toRest)).multiply(Quaternion.Inverse(pair.fromRest)));
      node.position.copyFrom(j.allPlace);
    }
  }

  /** For tests: where a foot is, from the body. */
  get soles(): Vector3[] {
    return this.legs.map(({ toe }) => this.joints[toe].allPlace);
  }
  get now(): { recorded: number; speed: number; clip: string | null } {
    return { recorded: this.recorded, speed: this.speed, clip: this.clip?.name ?? null };
  }
}
void UP;
