// ─────────────────────────────────────────────────────────────────────────────
// FACE SHAPES — reads man-face.bin and woman-face.bin (made by scripts/build-faces.py)
// and adds muscles up.
//
// Usually the graphics card blends such shapes ("morph targets"). With 23 muscles and 20
// people that would be 100 MB of nearly empty pictures. Only 1500 corners of a head move,
// so we add them up ourselves, and everybody shares the same few hundred kilobytes.
// No Babylon in here.
// ─────────────────────────────────────────────────────────────────────────────

import { MUSCLES, type Muscle } from "../config/faceData";

/** What one muscle does to one mesh: these corners, this far (meters), and how the light changes. */
interface Shape {
  corners: Uint16Array;
  moves: Float32Array;
  normals: Float32Array;
}
export type Group = "body" | "brows" | "beard";
export interface PlainMesh {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  indices: Uint16Array;
}

export interface FaceShapes {
  /** The body must have exactly this many corners, or the shapes belong to another one. */
  vertices: number;
  /** Corners of the lower lip that get a twin, and the triangles that use the twin from now on. */
  low: number[];
  strip: number[][];
  /** The jaw: turns around a line through y and z, this many degrees at full pull. */
  hinge: [number, number];
  jaw: number;
  /** The left eye. */
  eye: [number, number, number];
  /** Corners of the brows mesh that are lashes. */
  lashes: number[];
  /** Corners inside the mouth, and how dark. */
  dark: [number, number][];
  shapes: Record<Group, Partial<Record<Muscle, Shape>>>;
  meshes: Record<"upper" | "lower", PlainMesh>;
}

export function readFaceShapes(bytes: Uint8Array): FaceShapes {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const size = new DataView(buffer).getUint32(0, true);
  const info = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  const start = 4 + size;
  const shapes: FaceShapes["shapes"] = { body: {}, brows: {}, beard: {} };
  for (const group of Object.keys(info.shapes) as Group[]) {
    for (const [name, [at, n]] of Object.entries(info.shapes[group]) as [Muscle, [number, number]][]) {
      const from = start + at;
      shapes[group][name] = {
        corners: new Uint16Array(buffer.slice(from, from + n * 2)),
        moves: Float32Array.from(new Int16Array(buffer.slice(from + n * 2, from + n * 8)), (v) => v / 1e5),
        normals: Float32Array.from(new Int8Array(buffer.slice(from + n * 8, from + n * 11)), (v) => v / 60),
      };
    }
  }
  const mesh = ([at, n, count]: [number, number, number]): PlainMesh => {
    const from = start + at;
    const floats = (skip: number, length: number) => new Float32Array(buffer.slice(from + skip * 4, from + (skip + length) * 4));
    return { positions: floats(0, n * 3), normals: floats(n * 3, n * 3), colors: floats(n * 6, n * 4), indices: new Uint16Array(buffer.slice(from + n * 40, from + n * 40 + count * 2)) };
  };
  return { ...info, shapes, meshes: { upper: mesh(info.meshes.upper), lower: mesh(info.meshes.lower) } };
}

/** Gives the strip of skin between the lips corners of its own. Twins come after all others, in the order of `low`. */
export function twin(data: ArrayLike<number>, size: number, low: readonly number[]): Float32Array {
  const out = new Float32Array(data.length + low.length * size);
  out.set(data);
  low.forEach((v, i) => {
    for (let k = 0; k < size; k++) out[data.length + i * size + k] = data[v * size + k];
  });
  return out;
}

export function cutLips(indices: ArrayLike<number>, f: Pick<FaceShapes, "low" | "strip" | "vertices">): Uint32Array {
  const out = Uint32Array.from(indices);
  const key = (a: number, b: number, c: number) => [a, b, c].sort((x, y) => x - y).join();
  const strip = new Set(f.strip.map(([a, b, c]) => key(a, b, c)));
  const twins = new Map(f.low.map((v, i) => [v, f.vertices + i]));
  for (let i = 0; i < out.length; i += 3) {
    if (!strip.has(key(out[i], out[i + 1], out[i + 2]))) continue;
    for (let k = i; k < i + 3; k++) out[k] = twins.get(out[k]) ?? out[k];
  }
  return out;
}

/** One mesh of a face, with all its muscles. */
export class MovingMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  private moving: Uint16Array;
  private used: [Muscle, Shape][];

  constructor(group: Partial<Record<Muscle, Shape>>, private restPositions: Float32Array, private restNormals: Float32Array, private readonly size = 1) {
    this.positions = Float32Array.from(restPositions);
    this.normals = Float32Array.from(restNormals);
    this.used = MUSCLES.flatMap((m) => (group[m] ? [[m, group[m]] as [Muscle, Shape]] : []));
    this.moving = Uint16Array.from(new Set(this.used.flatMap(([, s]) => [...s.corners])));
  }

  /** The body under it changed. */
  rest(positions: Float32Array): void {
    this.restPositions = positions;
    this.positions.set(positions);
  }

  pose(pulls: Readonly<Record<Muscle, number>>): void {
    const { positions: p, normals: n, restPositions, restNormals, moving } = this;
    for (let i = 0; i < moving.length; i++) {
      const v = moving[i] * 3;
      p[v] = restPositions[v];
      p[v + 1] = restPositions[v + 1];
      p[v + 2] = restPositions[v + 2];
      n[v] = restNormals[v];
      n[v + 1] = restNormals[v + 1];
      n[v + 2] = restNormals[v + 2];
    }
    for (const [muscle, { corners, moves, normals }] of this.used) {
      const pull = pulls[muscle];
      if (Math.abs(pull) < 0.002) continue;
      const far = pull * this.size;
      for (let i = 0, k = 0; i < corners.length; i++, k += 3) {
        const v = corners[i] * 3;
        p[v] += moves[k] * far;
        p[v + 1] += moves[k + 1] * far;
        p[v + 2] += moves[k + 2] * far;
        n[v] += normals[k] * pull;
        n[v + 1] += normals[k + 1] * pull;
        n[v + 2] += normals[k + 2] * pull;
      }
    }
    for (let i = 0; i < moving.length; i++) {
      const v = moving[i] * 3;
      const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1;
      n[v] /= l;
      n[v + 1] /= l;
      n[v + 2] /= l;
    }
  }

  /** How far a corner is from where it rests. */
  moved(corner: number, axis: number): number {
    return this.positions[corner * 3 + axis] - this.restPositions[corner * 3 + axis];
  }
}
