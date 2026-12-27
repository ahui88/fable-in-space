// TOWN GROUND — trodden dirt with ruts, stones and dry grass, over the flat floor the game walks on.
// The physics stays flat: the bumps are at most a few centimeters, and feet look for them (body.ts).

import "@babylonjs/core/Meshes/thinInstanceMesh";
import { Color3, Matrix, Mesh, MeshBuilder, Quaternion, Texture, Vector3, type Scene, type ShadowGenerator } from "../core/babylon";
import { PBRMaterial, VertexBuffer, VertexData } from "../core/babylonModels";
import { kindNumber, surface } from "../look/surface";
import { isOnFloor } from "../config/townData";
import col from "../assets/real/dirt-col.webp?url";
import nrm from "../assets/real/dirt-nrm.webp?url";
import orm from "../assets/real/dirt-orm.webp?url";

const AREA = { x0: -22, x1: 22, z0: -47, z1: 50, step: 0.17 };
const N = 256;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grid = Float32Array.from({ length: N * N }, rnd);
const soft = (a: number) => a * a * (3 - 2 * a);
function value(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [s, t] = [soft(x - i), soft(y - j)];
  const g = (a: number, b: number) => grid[(((b % N) + N) % N) * N + (((a % N) + N) % N)];
  return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t;
}
const noise = (x: number, y: number) => value(x, y) * 0.52 + value(x * 2.1, y * 2.1) * 0.29 + value(x * 4.3, y * 4.3) * 0.19;

/** Where the carts go: down the main street, into the yard. */
const rut = (x: number, z: number) => Math.abs(x + 0.5 * Math.sin(z * 0.12) + 0.25 * Math.sin(z * 0.31)) - 0.85;

/** Meters above the flat floor. */
export function townHeight(x: number, z: number): number {
  if (x < AREA.x0 || x > AREA.x1 || z < AREA.z0 || z > AREA.z1) return 0;
  if (isOnFloor(x, z)) return 0;
  const road = Math.exp(-((x / 4.6) ** 2));
  const r = rut(x, z);
  const edge = Math.exp(-(((r - 0.33) / 0.15) ** 2)) + 0.6 * Math.exp(-(((r + 0.34) / 0.16) ** 2));
  return (noise(x * 0.35, z * 0.35) - 0.5) * 0.11 * (1 - 0.6 * road) + (noise(x * 1.5, z * 1.5) - 0.5) * 0.05 - Math.exp(-((r / 0.21) ** 2)) * 0.042 + edge * 0.02 - 0.014;
}

export function buildTownGround(scene: Scene, shadows: ShadowGenerator): Mesh[] {
  const { x0, x1, z0, z1, step } = AREA;
  const [nx, nz] = [Math.round((x1 - x0) / step), Math.round((z1 - z0) / step)];
  const count = (nx + 1) * (nz + 1);
  const [P, C, U, normals] = [new Float32Array(count * 3), new Float32Array(count * 4), new Float32Array(count * 2), new Float32Array(count * 3)];
  const I = new Uint32Array(nx * nz * 6);
  const hex = (s: string) => Color3.FromHexString(s);
  const [red, dry, pale, dark] = [hex("#c08063"), hex("#dcb090"), hex("#f0d2b0"), hex("#8a5a45")];
  const c = new Color3();
  for (let j = 0, v = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, v++) {
    const [x, z] = [x0 + i * step, z0 + j * step];
    const y = townHeight(x, z);
    P.set([x, y, z], v * 3);
    U.set([x / 3.2, z / 3.2], v * 2);
    const [m, f] = [noise(x * 0.16 + 9, z * 0.16), noise(x * 1.3 + 40, z * 1.3)];
    Color3.LerpToRef(red, dry, Math.min(1, Math.max(0, (m - 0.36) * 3.6)), c);
    Color3.LerpToRef(c, pale, 0.5 * Math.exp(-((x / 4) ** 2)) * (0.5 + f), c);
    Color3.LerpToRef(c, dark, Math.min(0.6, Math.max(0, (0.42 - f) * 1.6) + Math.max(0, -y * 5)), c);
    C.set([c.r, c.g, c.b, 1], v * 4);
    const e = 0.08;
    const [dx, dz] = [townHeight(x + e, z) - townHeight(x - e, z), townHeight(x, z + e) - townHeight(x, z - e)];
    const l = 1 / Math.hypot(dx, 2 * e, dz);
    normals.set([-dx * l, 2 * e * l, -dz * l], v * 3);
  }
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 6) {
    const a = j * (nx + 1) + i;
    const d = a + nx + 1;
    I.set([a, a + 1, d + 1, a, d + 1, d], k);
  }
  const vd = new VertexData();
  [vd.positions, vd.indices, vd.uvs, vd.normals, vd.colors] = [P, I, U, normals, C];
  const land = new Mesh("ground (real)", scene);
  vd.applyToMesh(land);
  land.hasVertexAlpha = false;
  const mat = new PBRMaterial("dirt (real)", scene);
  const picture = (url: string, color: boolean) => {
    const t = new Texture(url, scene);
    t.gammaSpace = color;
    t.anisotropicFilteringLevel = 16;
    return t;
  };
  mat.albedoTexture = picture(col, true);
  mat.bumpTexture = picture(nrm, false);
  mat.metallicTexture = picture(orm, false);
  mat.useRoughnessFromMetallicTextureAlpha = false;
  mat.useRoughnessFromMetallicTextureGreen = mat.useAmbientOcclusionFromMetallicTextureRed = true;
  mat.metallic = 0;
  mat.metallicF0Factor = 0.35;
  mat.backFaceCulling = false;
  land.material = mat;
  land.receiveShadows = true;
  land.isPickable = false;
  land.freezeWorldMatrix();

  // Stones, more of them beside the road and along the walls
  const out: Mesh[] = [land];
  const rock = surface("stones", scene, { kind: "rock", scale: 6 });
  const paint = (m: Mesh, color: (y: number) => Color3, kind: "rock" | "cloth") => {
    const p = m.getVerticesData(VertexBuffer.PositionKind) as ArrayLike<number>;
    const colors = new Float32Array((p.length / 3) * 4);
    for (let i = 0; i < p.length / 3; i++) {
      const q = color(p[i * 3 + 1]);
      colors.set([q.r, q.g, q.b, kindNumber(kind)], i * 4);
    }
    m.setVerticesData(VertexBuffer.ColorKind, colors);
    m.hasVertexAlpha = false;
    m.receiveShadows = true;
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
  };
  const scatter = (m: Mesh, tries: number, place: () => Matrix | null) => {
    const all: number[] = [];
    for (let i = 0; i < tries; i++) place()?.copyToArray(all as unknown as Float32Array, all.length);
    m.thinInstanceSetBuffer("matrix", new Float32Array(all), 16, true);
    out.push(m);
  };
  const free = (x: number, z: number) => !(z < -27 && Math.abs(x) < 7) && !(Math.abs(x) > 6 && z < 13 && z > -26); // not on the landing pad or in the houses
  ["#9a6246", "#b98a6c", "#7e4c38", "#a5795f"].forEach((color, n) => {
    const m = MeshBuilder.CreateIcoSphere(`stones ${n}`, { radius: 0.5, subdivisions: 2, flat: false }, scene);
    const p = m.getVerticesData(VertexBuffer.PositionKind) as Float32Array;
    for (let i = 0; i < p.length; i += 3) {
      const k = 0.72 + 0.55 * noise(p[i] * 2.2 + n * 7 + 3, p[i + 2] * 2.2 + p[i + 1] * 3.1);
      p[i] *= k * 1.2;
      p[i + 1] *= k * 0.62;
      p[i + 2] *= k;
    }
    m.setVerticesData(VertexBuffer.PositionKind, p);
    const normals_: number[] = [];
    VertexData.ComputeNormals(p, m.getIndices(), normals_);
    m.setVerticesData(VertexBuffer.NormalKind, normals_);
    paint(m, () => hex(color), "rock");
    m.material = rock;
    scatter(m, 1700, () => {
      const [x, z] = [(rnd() * 2 - 1) * 19, z0 + 3 + rnd() * 92];
      if (!free(x, z) || Math.exp(-((x / 3.4) ** 2)) > rnd() + 0.12 || noise(x * 0.5, z * 0.5) < 0.4 + 0.12 * rnd()) return null;
      const s = 0.018 + 0.16 * rnd() ** 7 + 0.035 * rnd();
      return Matrix.Compose(new Vector3(s, s, s), Quaternion.FromEulerAngles(rnd() - 0.5, rnd() * 7, rnd() - 0.5), new Vector3(x, townHeight(x, z) + s * 0.12, z));
    });
    shadows.addShadowCaster(m);
  });

  // Dry grass: a tuft is 26 bent blades
  const [tp, ti, tn, tu]: number[][] = [[], [], [], []];
  for (let b = 0; b < 26; b++) {
    const [a, r, l, bend] = [rnd() * 6.28, rnd() * 0.05, 0.12 + rnd() * 0.2, 0.05 + rnd() * 0.13];
    const first = tp.length / 3;
    for (let q = 0; q <= 3; q++) {
      const t = q / 3;
      const [far, y, w] = [r + bend * t * t, l * (t - 0.25 * t * t), 0.0035 * (1 - 0.85 * t)];
      for (const s of [-1, 1]) {
        tp.push(Math.cos(a) * far + s * Math.sin(a) * w, y, Math.sin(a) * far - s * Math.cos(a) * w);
        tn.push(0, 1, 0);
        tu.push(0, t);
      }
      if (q < 3) ti.push(first + q * 2, first + q * 2 + 1, first + q * 2 + 3, first + q * 2, first + q * 2 + 3, first + q * 2 + 2);
    }
  }
  const tuft = new Mesh("dry grass", scene);
  const td = new VertexData();
  [td.positions, td.indices, td.normals, td.uvs] = [tp, ti, tn, tu];
  td.applyToMesh(tuft);
  paint(tuft, (y) => new Color3(0.5 + 0.84 * y, 0.38 + 0.72 * y, 0.2 + 0.42 * y), "cloth");
  const straw = surface("dry grass", scene, { kind: "cloth" });
  straw.backFaceCulling = false;
  tuft.material = straw;
  scatter(tuft, 3600, () => {
    const [x, z] = [(rnd() < 0.5 ? -1 : 1) * (3.6 + rnd() * 15), z0 + 3 + rnd() * 92];
    if (!free(x, z) || noise(x * 0.33 + 60, z * 0.33) < 0.55) return null;
    const s = 0.6 + rnd() * 1.1;
    return Matrix.Compose(new Vector3(s, s, s), Quaternion.FromEulerAngles(0, rnd() * 7, 0), new Vector3(x, townHeight(x, z) - 0.01, z));
  });
  shadows.addShadowCaster(tuft);
  return out;
}
