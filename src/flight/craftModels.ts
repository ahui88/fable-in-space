// CRAFT MODELS — the Second Notice and its enemies, glued together from simple shapes.
// Enemies are stationery: envelopes, paper planes, filing cabinets, and one enormous contract.

import type { CraftKind } from "../config/flightData";
import { Color3, Mesh, MeshBuilder, StandardMaterial, TransformNode, type Scene } from "../core/babylon";
import { buildParts, type Shape } from "../people/parts";

type Three = [number, number, number];
const box = (size: Three, at: Three, color: string, turn?: Three): Shape => ({ bone: "hull", kind: "box", size, at, color, turn });
const tube = (size: Three, at: Three, color: string, turn?: Three, taper?: number): Shape => ({ bone: "hull", kind: "tube", size, at, color, turn, taper });
const lamp = (size: Three, at: Three, color: string): Shape => ({ bone: `lamp ${color}`, kind: "box", size, at, color });
const ALONG: Three = [Math.PI / 2, 0, 0];

const HULL = "#d8d2c4", STRIPE = "#e07b39", DARK = "#4a4f5c", PAPER = "#f4ecd8", FLAP = "#e2d3b2", RED = "#c23b3b", STEEL = "#7a8494";

const SHIP: Shape[] = [
  box([4.4, 2.4, 7.5], [0, 0, -0.5], HULL), box([4.7, 0.5, 7], [0, -0.6, -0.5], STRIPE), box([3.4, 0.5, 6.4], [0, 1.35, -0.8], DARK),
  box([3, 1.7, 2.6], [0, 0.05, 4.1], HULL), box([2.6, 0.9, 1.3], [0, -0.3, 5.5], HULL), box([2.5, 0.75, 0.9], [0, 0.65, 5.05], "#27506a", [0.5, 0, 0]),
  box([1.2, 0.5, 1.3], [0.4, 1.8, -1.6], "#8fa0a8"), tube([0.12, 1.6, 0.12], [-1.1, 2.2, -2.6], DARK), box([1.1, 0.8, 0.05], [1.2, 0.4, 3.28], "#b9a98a", [0, 0, 0.12]),
  ...[-1, 1].flatMap((s): Shape[] => [
    tube([1.7, 4.4, 1.7], [s * 3.1, 0.1, -2.2], DARK, ALONG), tube([1.6, 0.5, 1.6], [s * 3.1, 0.1, -4.6], "#2b2d36", ALONG), box([1.4, 0.25, 2.4], [s * 2.6, 0.5, -1.6], STRIPE),
    tube([0.3, 2.4, 0.3], [s * 2.6, -0.7, 2.6], "#2b2d36", ALONG), lamp([0.95, 0.95, 0.1], [s * 3.1, 0.1, -4.88], "#6fd8ff"),
  ]),
];

const MODELS: Record<CraftKind, Shape[]> = {
  // An envelope with engines, and a red stamp that means it
  reminder: [
    box([5.4, 0.7, 3.4], [0, 0, 0], PAPER), box([2.75, 0.12, 2.2], [-1.1, 0.4, 0.35], FLAP, [0, 0.62, 0]), box([2.75, 0.12, 2.2], [1.1, 0.4, 0.35], FLAP, [0, -0.62, 0]),
    box([1.1, 0.16, 1.1], [0, 0.5, -0.5], RED), box([5.6, 0.2, 0.5], [0, 0, 1.75], RED),
    ...[-1, 1].flatMap((s): Shape[] => [tube([0.8, 1.8, 0.8], [s * 2.2, -0.35, -1.9], STEEL, ALONG), tube([0.2, 1.4, 0.2], [s * 1.5, -0.4, 2.2], "#2b2d36", ALONG), lamp([0.5, 0.5, 0.1], [s * 2.2, -0.35, -2.85], "#ff8a4a"), lamp([0.5, 0.24, 0.1], [s * 0.7, 0.05, 2.04], "#ff3a2a")]),
  ],
  // A paper plane, red, folded in anger
  notice: [
    box([0.24, 1.3, 5], [0, -0.35, 0], "#a82e2e"), box([2.3, 0.14, 4.6], [-1.15, 0.25, -0.2], "#e0503a", [0, 0.28, -0.12]), box([2.3, 0.14, 4.6], [1.15, 0.25, -0.2], "#e0503a", [0, -0.28, 0.12]),
    lamp([0.5, 0.5, 0.2], [0, -0.1, -2.6], "#ffd166"), lamp([0.3, 0.3, 0.3], [0, 0.1, 2.5], "#ff2a1a"),
  ],
  // A filing cabinet that carries out its threats
  agent: [
    box([6, 8, 6], [0, 0, 0], "#6f7d74"), box([6.3, 0.5, 6.3], [0, 4.1, 0], "#55625a"), box([6.3, 0.5, 6.3], [0, -4.1, 0], "#55625a"),
    ...[2.6, 0, -2.6].flatMap((y, i): Shape[] => [box([5.3, 2.2, 0.4 + i * 1.1], [0, y, 3.1 + i * 0.5], "#8b9a90"), box([1.8, 0.3, 0.4], [0, y - 0.4, 3.5 + i * 1.05], DARK), box([1.9, 0.7, 0.1], [0, y + 0.5, 3.35 + i * 1.05], PAPER)]),
    ...[-1, 1].flatMap((s): Shape[] => [tube([1.9, 5, 1.9], [s * 4, -1, -1], STEEL, ALONG), tube([0.6, 4.5, 0.6], [s * 4, 2, 2.4], "#2b2d36", ALONG), lamp([1.2, 1.2, 0.1], [s * 4, -1, -3.6], "#ff8a4a"), lamp([0.7, 0.35, 0.15], [s * 1.2, 4.6, 3], "#ff3a2a")]),
    box([3.4, 0.9, 1], [0, 4.7, 2.5], "#55625a"),
  ],
  // A paperclip turret with a red pen
  clause: [
    box([4.4, 4.4, 1.6], [0, 0, -1], "#e9dcc0"), box([4.8, 0.7, 1.8], [0, 2.1, -1], RED), tube([2.6, 2.4, 2.6], [0, 0, 0.6], STEEL, ALONG), tube([0.8, 4.6, 0.8], [0, 0, 3], RED, ALONG), tube([0.8, 1, 0.8], [0, 0, 5.6], "#2b2118", ALONG, 1.8),
    lamp([0.9, 0.9, 0.2], [0, 1.4, 1.8], "#ff3a2a"),
  ],
  // The Fine Print: a clipboard the size of a street
  contract: [
    box([26, 34, 3], [0, 0, -2], "#8a5f3f"), box([22, 29, 0.6], [0, -1.4, -0.3], PAPER), box([10, 4, 4], [0, 16, -0.6], STEEL), tube([4, 1.6, 4], [0, 18.4, -0.6], STEEL, ALONG),
    ...Array.from({ length: 13 }, (_, i): Shape => box([i % 4 === 3 ? 9 : 17, 0.42, 0.2], [i % 4 === 3 ? -4 : 0, 9.5 - i * 1.25, 0.1], "#5a5148")),
    box([13, 0.3, 0.3], [0, -11.5, 0.15], "#2b2118"), box([1.6, 0.4, 0.3], [-5.4, -10, 0.2], RED, [0, 0, 0.8]), box([1.6, 0.4, 0.3], [-5.4, -10, 0.2], RED, [0, 0, -0.8]),
    ...[-1, 1].flatMap((s): Shape[] => [tube([5, 12, 5], [s * 15.5, -4, -5], STEEL, ALONG), tube([5.4, 1.4, 5.4], [s * 15.5, -4, -11], "#2b2d36", ALONG), lamp([3.4, 3.4, 0.2], [s * 15.5, -4, -11.9], "#ff8a4a")]),
    lamp([3, 0.9, 0.4], [1.5, -10, 0.3], "#ffd166"),
  ],
};

export interface CraftModel {
  root: TransformNode;
  meshes: Mesh[];
  /** Engine lights: longer when faster. */
  flames: Mesh[];
}

export class CraftModels {
  private paint: StandardMaterial;
  private lamps = new Map<string, StandardMaterial>();
  private patterns = new Map<string, { mesh: Mesh; lamp: string | null }[]>();

  constructor(private readonly scene: Scene) {
    this.paint = new StandardMaterial("craft paint", scene);
    this.paint.specularColor = new Color3(0.1, 0.1, 0.1);
    this.paint.emissiveColor = new Color3(0.13, 0.12, 0.14);
    this.paint.fogEnabled = false;
  }

  lamp(color: string): StandardMaterial {
    let m = this.lamps.get(color);
    if (!m) {
      this.lamps.set(color, (m = new StandardMaterial(`craft lamp ${color}`, this.scene)));
      m.disableLighting = true;
      m.emissiveColor = Color3.FromHexString(color);
      m.fogEnabled = false;
    }
    return m;
  }

  create(kind: CraftKind | "ship"): CraftModel {
    let pattern = this.patterns.get(kind);
    if (!pattern) {
      pattern = buildParts(this.scene, kind === "ship" ? SHIP : MODELS[kind]).map(({ bone, mesh }) => {
        const lamp = bone.startsWith("lamp") ? bone.slice(5) : null;
        mesh.material = lamp ? this.lamp(lamp) : this.paint;
        if (lamp) mesh.useVertexColors = false;
        else mesh.metadata = { dark: true };
        mesh.isPickable = false;
        mesh.setEnabled(false);
        return { mesh, lamp };
      });
      this.patterns.set(kind, pattern);
    }
    const root = new TransformNode(`craft ${kind}`, this.scene);
    const flames: Mesh[] = [];
    const meshes = pattern.map(({ mesh, lamp }) => {
      const m = mesh.clone(mesh.name, root) as Mesh; // shares its shape with the pattern
      m.setEnabled(true);
      return { m, lamp };
    });
    const color = kind === "ship" ? "#6fd8ff" : "#ff8a4a";
    for (const [x, y, z, s] of kind === "ship" ? [[-3.1, 0.1, -5, 1], [3.1, 0.1, -5, 1]] : kind === "reminder" ? [[-2.2, -0.35, -2.9, 0.6], [2.2, -0.35, -2.9, 0.6]] : kind === "notice" ? [[0, -0.1, -2.7, 0.5]] : kind === "agent" ? [[-4, -1, -3.7, 1.2], [4, -1, -3.7, 1.2]] : []) {
      const f = MeshBuilder.CreateCylinder("flame", { height: 1, diameterBottom: 1, diameterTop: 0.1, tessellation: 8 }, this.scene);
      f.bakeTransformIntoVertices(f.computeWorldMatrix(true));
      f.setPivotPoint(f.position.add(f.position)); // around its middle; moved back below
      f.parent = root;
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, y, z - 0.5);
      f.scaling.set(s, 1, s);
      f.material = this.lamp(color);
      f.isPickable = false;
      flames.push(f);
    }
    return { root, meshes: meshes.map((x) => x.m), flames };
  }
}
