// ─────────────────────────────────────────────────────────────────────────────
// FACE RIG — puts a performer's muscles, eyes and jaw on a body.
//
// The skin, brows and beard are pushed corner by corner (faceShapes.ts). Eyeballs really
// turn. Teeth and tongue are small meshes on the head bone that only exist while the mouth
// is open. Things that sit on moving skin (a moustache, a steel jaw) go along.
// ─────────────────────────────────────────────────────────────────────────────

import type { Muscle } from "../config/faceData";
import { Matrix, Mesh, Quaternion, Vector3, type Scene } from "../core/babylon";
import { PBRMaterial, VertexBuffer, VertexData } from "../core/babylonModels";
import { MovingMesh, type FaceShapes } from "./faceShapes";
import type { Angles } from "./gaze";

const RAD = Math.PI / 180;
/** Below this the lips are as good as closed. */
const OPEN = 0.035;
/** Meters forward. */
const LASH = 0.0009;

interface Rider {
  mesh: Mesh;
  home: Vector3;
  /** The skin it sits on. */
  corners: number[];
}

export interface FaceBody {
  skin: Mesh;
  eyes: Mesh;
  brows: Mesh;
  beard: Mesh | null;
  /** Hangs a mesh on the head. Places are measured on a standing model. */
  hang(mesh: Mesh): void;
  /** Turns a direction measured on a standing model into the head bone's own. */
  toHead: Matrix;
}

export class FaceRig {
  private skin: MovingMesh;
  private brows: MovingMesh;
  private beard: MovingMesh | null;
  private size = 1;
  private upper: Mesh;
  private lower: Mesh;
  private lowerRest: Quaternion;
  private ball: { positions: Float32Array; normals: Float32Array; out: Float32Array; outNormals: Float32Array; middle: [number, number, number][] };
  private riders: Rider[] = [];
  private last = new Float32Array(32).fill(9);

  constructor(private readonly body: FaceBody, private readonly shapes: FaceShapes, scene: Scene) {
    const read = (m: Mesh, kind: string) => Float32Array.from(m.getVerticesData(kind) as ArrayLike<number>);
    const { PositionKind, NormalKind } = VertexBuffer;
    this.size = this.headSize();
    const moving = (m: Mesh, group: keyof FaceShapes["shapes"]) => new MovingMesh(shapes.shapes[group], read(m, PositionKind), read(m, NormalKind), this.size);
    this.skin = moving(body.skin, "body");
    this.brows = moving(body.brows, "brows");
    this.liftLashes();
    this.beard = body.beard && moving(body.beard, "beard");
    const eyes = read(body.eyes, PositionKind);
    this.ball = { positions: eyes, normals: read(body.eyes, NormalKind), out: Float32Array.from(eyes), outNormals: read(body.eyes, NormalKind), middle: middles(eyes) };
    for (const m of [body.skin, body.brows, body.beard, body.eyes]) {
      if (!m) continue;
      m.setVerticesData(NormalKind, read(m, NormalKind), true);
      m.setVerticesData(PositionKind, read(m, PositionKind), true);
    }

    const mat = inMouth(scene);
    // The body is stored mirrored: its own left is +x. The world has it at -x.
    const make = (name: "upper" | "lower", y: number, z: number): Mesh => {
      const from = shapes.meshes[name];
      const m = new Mesh(`${body.skin.name} ${name} teeth`, scene);
      const d = new VertexData();
      d.positions = Float32Array.from(from.positions, (v, i) => (i % 3 === 0 ? -v : i % 3 === 1 ? v - y : v - z));
      d.normals = Float32Array.from(from.normals, (v, i) => (i % 3 === 0 ? -v : v));
      d.colors = from.colors;
      d.indices = Uint32Array.from(from.indices, (_, i) => from.indices[i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i]);
      d.applyToMesh(m);
      m.position.set(0, y, z);
      m.material = mat;
      m.isPickable = false;
      m.receiveShadows = true;
      m.alwaysSelectAsActiveMesh = true;
      m.metadata = { dark: true };
      body.hang(m);
      m.setEnabled(false);
      return m;
    };
    this.upper = make("upper", 0, 0);
    this.lower = make("lower", shapes.hinge[0], shapes.hinge[1]);
    this.lowerRest = this.lower.rotationQuaternion?.clone() ?? Quaternion.FromEulerVector(this.lower.rotation);
  }

  /** The body was rebuilt: older, stronger, in other clothes. */
  rest(): void {
    const at = (m: Mesh) => Float32Array.from(m.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>);
    this.skin.rest(at(this.body.skin));
    this.brows.rest(at(this.body.brows));
    this.liftLashes();
    if (this.body.beard) this.beard?.rest(at(this.body.beard));
    this.ball.positions = at(this.body.eyes);
    this.ball.out.set(this.ball.positions);
    this.ball.middle = middles(this.ball.positions);
    this.last.fill(9);
  }

  /** Something that sits on the face at this spot moves with the skin there. */
  carry(mesh: Mesh, at: readonly [number, number, number]): void {
    const p = this.skin.positions;
    const near: [number, number][] = [];
    // Things worn are measured with the body's right at +x.
    for (let v = 0; v < this.shapes.vertices; v++) near.push([(p[v * 3] + at[0]) ** 2 + (p[v * 3 + 1] - at[1]) ** 2 + (p[v * 3 + 2] - at[2]) ** 2, v]);
    near.sort((a, b) => a[0] - b[0]);
    this.riders.push({ mesh, home: mesh.position.clone(), corners: near.slice(0, 6).map(([, v]) => v) });
  }

  pose(pulls: Readonly<Record<Muscle, number>>, eyes: Angles): void {
    if (!this.hasChanged(pulls, eyes)) return;
    const { body, shapes } = this;
    const { PositionKind, NormalKind } = VertexBuffer;
    for (const [mesh, moving] of [[body.skin, this.skin], [body.brows, this.brows], [body.beard, this.beard]] as const) {
      if (!mesh || !moving || !mesh.isEnabled(false)) continue;
      moving.pose(pulls);
      mesh.updateVerticesData(PositionKind, moving.positions);
      mesh.updateVerticesData(NormalKind, moving.normals);
    }
    this.turnEyes(eyes);

    const shows = pulls.open > OPEN || pulls.ee > 0.25 || pulls.fv > 0.15 || pulls.smileL + pulls.smileR > 0.9;
    this.upper.setEnabled(shows);
    this.lower.setEnabled(shows);
    if (shows) this.lowerRest.multiplyToRef(Quaternion.RotationAxis(Vector3.Right(), pulls.open * shapes.jaw * RAD * Math.sign(this.lower.scaling.x * this.lower.scaling.y * this.lower.scaling.z)), (this.lower.rotationQuaternion ??= new Quaternion()));

    this.riders = this.riders.filter((r) => !r.mesh.isDisposed());
    for (const { mesh, home, corners } of this.riders) {
      const mean = (axis: number) => corners.reduce((s, v) => s + this.skin.moved(v, axis), 0) / corners.length;
      Vector3.TransformNormalToRef(new Vector3(-mean(0), mean(1), mean(2)), body.toHead, mesh.position);
      mesh.position.addInPlace(home);
    }
  }

  /** In the file they lie half in the lid, which would swallow them bit by bit when it moves. */
  private liftLashes(): void {
    const { positions } = this.brows;
    for (const v of this.shapes.lashes) positions[v * 3 + 2] += LASH;
    this.brows.rest(Float32Array.from(positions));
  }

  /** Heads of the old and the strong are a few percent bigger. The muscles grow along. */
  private headSize(): number {
    const [[x]] = middles(this.body.eyes.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>);
    return Math.abs(x) / this.shapes.eye[0];
  }

  private hasChanged(pulls: Readonly<Record<Muscle, number>>, eyes: Angles): boolean {
    let changed = false;
    let i = 0;
    const see = (v: number, least: number) => {
      if (Math.abs(v - this.last[i]) > least) {
        this.last[i] = v;
        changed = true;
      }
      i++;
    };
    for (const m in pulls) see(pulls[m as Muscle], 0.003);
    see(eyes.side, 0.06);
    see(eyes.up, 0.06);
    return changed;
  }

  private turnEyes({ side, up }: Angles): void {
    const { positions, normals, out, outNormals, middle } = this.ball;
    const [cs, ss, cu, su] = [Math.cos(side * RAD), Math.sin(side * RAD), Math.cos(up * RAD), Math.sin(up * RAD)];
    for (let v = 0; v < positions.length; v += 3) {
      const m = middle[positions[v] > 0 ? 0 : 1];
      for (const [from, to, c] of [[positions, out, m], [normals, outNormals, ZERO]] as const) {
        const [x, y, z] = [from[v] - c[0], from[v + 1] - c[1], from[v + 2] - c[2]];
        const y2 = y * cu + z * su;
        const z2 = -y * su + z * cu;
        to[v] = c[0] + x * cs + z2 * ss;
        to[v + 1] = c[1] + y2;
        to[v + 2] = c[2] - x * ss + z2 * cs;
      }
    }
    this.body.eyes.updateVerticesData(VertexBuffer.PositionKind, out);
    this.body.eyes.updateVerticesData(VertexBuffer.NormalKind, outNormals);
  }
}

const ZERO: [number, number, number] = [0, 0, 0];

/** The middle of the left and the right eyeball. */
function middles(p: ArrayLike<number>): [number, number, number][] {
  return [1, -1].map((s) => {
    const [low, high] = [[9, 9, 9], [-9, -9, -9]];
    for (let v = 0; v < p.length; v += 3) {
      if (p[v] * s <= 0) continue;
      for (let k = 0; k < 3; k++) {
        low[k] = Math.min(low[k], p[v + k]);
        high[k] = Math.max(high[k], p[v + k]);
      }
    }
    return [0, 1, 2].map((k) => (low[k] + high[k]) / 2) as [number, number, number];
  });
}

const materials = new WeakMap<Scene, PBRMaterial>();
/** Wet, and in the shade. */
function inMouth(scene: Scene): PBRMaterial {
  let m = materials.get(scene);
  if (!m) {
    m = new PBRMaterial("teeth and tongue", scene);
    m.metallic = 0;
    m.roughness = 0.3;
    m.directIntensity = 0.55;
    m.environmentIntensity = 0.7;
    m.backFaceCulling = false;
    materials.set(scene, m);
  }
  return m;
}
