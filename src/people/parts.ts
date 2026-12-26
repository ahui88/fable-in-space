// PARTS — small shapes people wear or carry. They're painted at the corners instead of with
// materials, so everything on one bone becomes a single mesh, and a crowd stays cheap to draw.

import { Color3, Mesh, MeshBuilder, Quaternion, Vector3, type Scene } from "../core/babylon";
import { VertexBuffer } from "../core/babylonModels";
import { softBox } from "../look/shapes";
import { kindNumber, kindOf, type Kind } from "../look/surface";
import type { Extra, Look, Scar } from "../config/looks";

/** Places are in meters on a man 1.8 m tall, standing at the middle, looking along +z. His right is +x. */
export interface Shape {
  bone: string;
  kind: "box" | "ball" | "tube" | "ring" | "dome";
  size: [number, number, number];
  at: [number, number, number];
  turn?: [number, number, number];
  color: string;
  /** What it's made of. Left out: smooth, or a guess where buildParts is told to guess. */
  made?: Kind;
  /** Sits on skin that moves when the face does. Such a shape stays a mesh of its own. */
  onSkin?: boolean;
  /** How much wider the bottom of a tube is than the top. */
  taper?: number;
}

const EYE = { y: 1.7, z: 0.085, x: 0.032 };

const EXTRAS: Record<Extra, (look: Look) => Shape[]> = {
  hardHat: () => [
    { bone: "Head", kind: "dome", size: [0.235, 0.2, 0.27], at: [0, 1.745, -0.01], color: "#f2c230" },
    { bone: "Head", kind: "tube", size: [0.285, 0.014, 0.33], at: [0, 1.748, 0.008], color: "#e0b020" },
    { bone: "Head", kind: "box", size: [0.05, 0.04, 0.03], at: [0, 1.785, 0.125], color: "#40444f" },
    { bone: "Head", kind: "ball", size: [0.04, 0.04, 0.02], at: [0, 1.785, 0.142], color: "#fff6c8" },
  ],
  cap: (l) => [
    { bone: "Head", kind: "dome", size: [0.215, 0.17, 0.245], at: [0, 1.75, -0.012], color: l.trim },
    { bone: "Head", kind: "box", size: [0.14, 0.01, 0.075], at: [0, 1.757, 0.128], turn: [0.2, 0, 0], color: l.trim },
  ],
  goggles: () => [
    { bone: "Head", kind: "tube", size: [0.2, 0.026, 0.225], at: [0, 1.752, -0.005], turn: [-0.12, 0, 0], color: "#3a2f28" },
    ...[-1, 1].flatMap((s): Shape[] => [
      { bone: "Head", kind: "tube", size: [0.058, 0.03, 0.058], at: [s * 0.036, 1.765, 0.108], turn: [Math.PI / 2 - 0.2, 0, 0], color: "#8a7a5c" },
      { bone: "Head", kind: "tube", size: [0.044, 0.034, 0.044], at: [s * 0.036, 1.766, 0.111], turn: [Math.PI / 2 - 0.2, 0, 0], color: "#7fd6e8" },
    ]),
  ],
  glasses: () => [
    ...[-1, 1].flatMap((s): Shape[] => [
      { bone: "Head", kind: "ring", size: [0.05, 0.006, 0.05], at: [s * EYE.x, EYE.y - 0.002, 0.103], turn: [Math.PI / 2, 0, 0], color: "#1c1f2a" },
      { bone: "Head", kind: "box", size: [0.004, 0.005, 0.1], at: [s * 0.068, EYE.y + 0.004, 0.052], color: "#1c1f2a" },
    ]),
    { bone: "Head", kind: "box", size: [0.018, 0.005, 0.005], at: [0, EYE.y, 0.107], color: "#1c1f2a" },
  ],
  moustache: (l) => [-1, 1].map((s): Shape => ({ bone: "Head", kind: "ball", size: [0.052, 0.02, 0.022], at: [s * 0.022, 1.632, 0.104], turn: [0, s * 0.45, s * -0.35], color: l.hairColor, onSkin: true })),
  tie: () => [
    { bone: "spine_03", kind: "box", size: [0.036, 0.034, 0.02], at: [0, 1.47, 0.105], turn: [-0.5, 0, 0], color: "#c23b3b" },
    { bone: "spine_03", kind: "box", size: [0.05, 0.24, 0.012], at: [0, 1.34, 0.15], turn: [-0.12, 0, 0], color: "#c23b3b" },
  ],
  apron: () => [], // cloth, see garment.ts
  hammer: () => [
    { bone: "hand_r", kind: "box", size: [0.035, 0.8, 0.035], at: [0, 0.3, 0], color: "#8a6a44" },
    { bone: "hand_r", kind: "box", size: [0.1, 0.1, 0.24], at: [0, 0.7, 0], color: "#5a606c" },
  ],
  tablet: () => [
    { bone: "hand_l", kind: "box", size: [0.2, 0.27, 0.012], at: [0, 0.1, 0.05], color: "#1c2233" },
    { bone: "hand_l", kind: "box", size: [0.18, 0.24, 0.004], at: [0, 0.1, 0.042], color: "#9fe8ff" },
  ],
  stethoscope: () => [
    { bone: "spine_03", kind: "ring", size: [0.17, 0.014, 0.2], at: [0, 1.475, 0.03], turn: [0.75, 0, 0], color: "#2c303a" },
    { bone: "spine_03", kind: "tube", size: [0.05, 0.016, 0.05], at: [0.0, 1.385, 0.155], turn: [Math.PI / 2, 0, 0], color: "#c8ccd6" },
  ],
  backpack: () => [
    { bone: "spine_03", kind: "box", size: [0.3, 0.4, 0.17], at: [0, 1.3, -0.2], color: "#6b5836" },
    { bone: "spine_03", kind: "tube", size: [0.12, 0.36, 0.12], at: [0, 1.52, -0.2], turn: [0, 0, Math.PI / 2], color: "#8a7a5c" },
  ],
  bowTie: () => [
    // A tie's wing is narrow at the knot and wide at the end.
    ...[-1, 1].map((s): Shape => ({ bone: "neck_01", kind: "tube", size: [0.058, 0.056, 0.022], at: [s * 0.034, 1.512, 0.077], turn: [0, 0, (s * -Math.PI) / 2], taper: 0.35, color: "#101116" })),
    { bone: "neck_01", kind: "box", size: [0.02, 0.026, 0.028], at: [0, 1.512, 0.08], color: "#23252e" },
    ...[-1, 1].map((s): Shape => ({ bone: "neck_01", kind: "box", size: [0.062, 0.042, 0.008], at: [s * 0.036, 1.53, 0.062], turn: [-0.5, s * 0.35, s * -0.3], color: "#fbfaf5" })),
    ...[1.42, 1.33, 1.24].map((y): Shape => ({ bone: "spine_03", kind: "ball", size: [0.014, 0.014, 0.01], at: [0, y, 0.152], color: "#101116" })),
  ],
  cummerbund: () => [], // cloth, see garment.ts
  shades: () => [
    ...[-1, 1].flatMap((s): Shape[] => [
      { bone: "Head", kind: "box", size: [0.056, 0.034, 0.008], at: [s * 0.034, EYE.y, 0.106], turn: [0, s * 0.18, 0], color: "#0c0d12" },
      { bone: "Head", kind: "box", size: [0.004, 0.007, 0.1], at: [s * 0.07, EYE.y + 0.01, 0.052], color: "#0c0d12" },
    ]),
    { bone: "Head", kind: "box", size: [0.02, 0.006, 0.006], at: [0, EYE.y + 0.01, 0.11], color: "#0c0d12" },
  ],
  topHat: () => [
    { bone: "Head", kind: "tube", size: [0.225, 0.2, 0.245], at: [0, 1.875, -0.012], color: "#17141c", taper: 0.94 },
    { bone: "Head", kind: "tube", size: [0.33, 0.014, 0.35], at: [0, 1.772, -0.008], turn: [-0.04, 0, 0], color: "#17141c" },
    { bone: "Head", kind: "tube", size: [0.226, 0.04, 0.246], at: [0, 1.8, -0.012], color: "#e0b03a" },
  ],
  monocle: () => [
    { bone: "Head", kind: "ring", size: [0.05, 0.007, 0.05], at: [0.034, EYE.y, 0.112], turn: [Math.PI / 2, 0, 0], color: "#e0b03a" },
    { bone: "Head", kind: "box", size: [0.003, 0.13, 0.003], at: [0.062, 1.625, 0.092], turn: [0.25, 0, 0.12], color: "#e0b03a" },
  ],
  // Corrupted tech that grows out of someone who has done bad things.
  shards: () => [-1, 1].flatMap((s): Shape[] => [
    { bone: "clavicle_" + (s > 0 ? "r" : "l"), kind: "tube", size: [0.004, 0.24, 0.004], at: [s * 0.12, 1.57, -0.055], turn: [-0.45, 0, s * -0.4], taper: 14, color: "#1a161f" },
    { bone: "clavicle_" + (s > 0 ? "r" : "l"), kind: "tube", size: [0.004, 0.17, 0.004], at: [s * 0.165, 1.565, -0.09], turn: [-0.7, 0, s * -0.65], taper: 9, color: "#2b2430" },
  ]),
  horns: () => [-1, 1].flatMap((s): Shape[] => [
    { bone: "Head", kind: "tube", size: [0.004, 0.11, 0.004], at: [s * 0.072, 1.795, 0.02], turn: [0.2, 0, s * -0.45], taper: 8, color: "#1a161f" },
  ]),
  parcel: () => [
    { bone: "spine_03", kind: "box", size: [0.42, 0.36, 0.28], at: [0, 1.33, -0.27], color: "#e9dcc0" },
    { bone: "spine_03", kind: "box", size: [0.43, 0.06, 0.29], at: [0, 1.33, -0.27], color: "#ff5fa2" },
    { bone: "spine_03", kind: "box", size: [0.06, 0.37, 0.29], at: [0, 1.33, -0.27], color: "#ff5fa2" },
    { bone: "spine_03", kind: "box", size: [0.13, 0.09, 0.01], at: [0.11, 1.43, -0.413], color: "#c23b3b" },
    // Straps in short pieces, so they can follow a chest.
    ...[-1, 1].flatMap((s) => [1.5, 1.44, 1.38, 1.32, 1.26, 1.2].map((y, i): Shape => ({ bone: "spine_03", kind: "box", size: [0.035, 0.066, 0.02], at: [s * 0.12, y, [0.085, 0.125, 0.143, 0.142, 0.132, 0.122][i]], turn: [[-0.75, -0.45, -0.1, 0.1, 0.15, 0.15][i], 0, 0], color: "#6b4a34" }))),
  ],
  // What a courier carries on his belt.
  pouches: () => [
    ...([[0.152, 0.05, 0.07], [-0.158, 0.035, 0.065], [0.085, 0.112, 0.055], [-0.09, -0.118, 0.085]] as const).flatMap(([x, z, w]): Shape[] => [
      { bone: "pelvis", kind: "box", size: [w, 0.08, 0.046], at: [x, 0.962, z], color: "#4f3322", made: "leather" },
      { bone: "pelvis", kind: "box", size: [w * 1.08, 0.032, 0.052], at: [x, 0.994, z], color: "#5c3d2a", made: "leather" },
      { bone: "pelvis", kind: "ball", size: [0.011, 0.011, 0.011], at: [x, 0.982, z + Math.sign(z) * 0.027], color: "#d9a441", made: "metal" },
    ]),
  ],
  kerchief: () => [
    { bone: "neck_01", kind: "ring", size: [0.128, 0.04, 0.135], at: [0, 1.525, -0.02], turn: [0.35, 0, 0], color: "#c23b3b" },
    { bone: "neck_01", kind: "ball", size: [0.045, 0.05, 0.04], at: [0, 1.495, 0.055], color: "#c23b3b" },
  ],
};

const METAL = "#8d94a6";
const SCAR_SHAPES: Record<Scar, Shape[]> = {
  cheek: [
    { bone: "Head", kind: "box", size: [0.006, 0.058, 0.004], at: [-0.049, 1.655, 0.0815], turn: [0.05, -0.65, 0.35], color: "#7a2f2a", onSkin: true },
    ...[-0.016, 0, 0.016].map((d): Shape => ({ bone: "Head", kind: "box", size: [0.018, 0.004, 0.004], at: [-0.049 - d * 0.35, 1.655 + d, 0.083], turn: [0.05, -0.65, 0.35], color: "#54201d", onSkin: true })),
  ],
  eye: [
    { bone: "Head", kind: "tube", size: [0.05, 0.022, 0.05], at: [-EYE.x - 0.002, EYE.y, 0.088], turn: [Math.PI / 2, 0, 0], color: METAL },
    { bone: "Head", kind: "ball", size: [0.03, 0.03, 0.018], at: [-EYE.x - 0.002, EYE.y, 0.1], color: "#ff4a30" },
    { bone: "Head", kind: "box", size: [0.05, 0.02, 0.05], at: [-0.075, EYE.y, 0.05], turn: [0, -0.5, 0], color: "#5a6072" },
  ],
  arm: [
    { bone: "lowerarm_l", kind: "tube", size: [0.115, 0.17, 0.115], at: [0, 0.12, 0], color: METAL },
    { bone: "lowerarm_l", kind: "tube", size: [0.13, 0.025, 0.13], at: [0, 0.055, 0], color: "#5a6072" },
    { bone: "lowerarm_l", kind: "tube", size: [0.13, 0.025, 0.13], at: [0, 0.18, 0], color: "#ffb13d" },
  ],
  shoulder: [
    { bone: "upperarm_r", kind: "dome", size: [0.2, 0.14, 0.2], at: [0, 0.03, 0], turn: [0, 0, 0], color: METAL },
    { bone: "upperarm_r", kind: "tube", size: [0.19, 0.03, 0.19], at: [0, 0.05, 0], color: "#ffb13d" },
  ],
  jaw: [
    { bone: "Head", kind: "box", size: [0.11, 0.035, 0.05], at: [0, 1.59, 0.077], turn: [0.25, 0, 0], color: METAL, onSkin: true },
    ...[-1, 1].map((s): Shape => ({ bone: "Head", kind: "box", size: [0.016, 0.045, 0.085], at: [s * 0.066, 1.606, 0.03], turn: [0.2, 0, 0], color: "#5a6072", onSkin: true })),
  ],
  ear: [
    { bone: "Head", kind: "tube", size: [0.045, 0.026, 0.045], at: [0.083, 1.688, -0.012], turn: [0, 0, Math.PI / 2], color: METAL },
    { bone: "Head", kind: "tube", size: [0.008, 0.2, 0.008], at: [0.097, 1.785, -0.03], turn: [-0.15, 0, -0.1], color: "#5a6072" },
    { bone: "Head", kind: "ball", size: [0.022, 0.022, 0.022], at: [0.107, 1.885, -0.045], color: "#ff4a30" },
  ],
};

/** On arms and hands, places are measured along the bone instead: y runs from the joint outward. */
export const isAlongBone = (bone: string): boolean => /^(hand|lowerarm|upperarm)/.test(bone);

function build(scene: Scene, s: Shape, usual: Kind | "guess"): Mesh {
  const [w, h, d] = s.size;
  let m: Mesh;
  if (s.kind === "box") m = softBox("part", w, h, d, scene, 0.12);
  else if (s.kind === "ball") m = MeshBuilder.CreateSphere("part", { diameterX: w, diameterY: h, diameterZ: d, segments: 12 }, scene);
  else if (s.kind === "dome") m = MeshBuilder.CreateSphere("part", { diameterX: w, diameterY: h * 1.6, diameterZ: d, segments: 14, slice: 0.5 }, scene);
  else if (s.kind === "ring") {
    m = MeshBuilder.CreateTorus("part", { diameter: 1, thickness: h / w, tessellation: 28 }, scene);
    m.scaling.set(w, w, d);
  } else {
    m = MeshBuilder.CreateCylinder("part", { diameterTop: 1, diameterBottom: s.taper ?? 1, height: h, tessellation: 22 }, scene);
    m.scaling.set(w, 1, d);
  }
  const c = Color3.FromHexString(s.color);
  const n = m.getTotalVertices();
  const colors = new Float32Array(n * 4);
  const kind = kindNumber(s.made ?? (usual === "guess" ? kindOf(s.color) : usual));
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b, kind], i * 4);
  m.setVerticesData(VertexBuffer.ColorKind, colors);
  m.rotationQuaternion = s.turn ? Quaternion.FromEulerAngles(...s.turn) : null;
  m.position = new Vector3(...s.at);
  return m;
}

/** One mesh per bone, and one for each thing on moving skin. @param usual what things are made of unless they say so */
export function buildParts(scene: Scene, shapes: Shape[], usual: Kind | "guess" = "smooth"): { bone: string; mesh: Mesh; rides?: Shape["at"] }[] {
  const together = new Map<string, Mesh[]>();
  for (const s of shapes) if (!s.onSkin) together.set(s.bone, [...(together.get(s.bone) ?? []), build(scene, s, usual)]);
  return [
    ...[...together].map(([bone, meshes]) => ({ bone, mesh: Mesh.MergeMeshes(meshes, true) as Mesh })),
    // Merged too, so its place starts at the model's feet like everything else's.
    ...shapes.filter((s) => s.onSkin).map((s) => ({ bone: s.bone, mesh: Mesh.MergeMeshes([build(scene, s, usual)], true) as Mesh, rides: s.at })),
  ];
}

export const extraShapes = (look: Look): Shape[] => look.extras.flatMap((e) => EXTRAS[e](look));
export const scarShapes = (scar: Scar): Shape[] => SCAR_SHAPES[scar];
