// SHIP MODEL — the Second Notice from outside, as made by scripts/build-ship.py.
//
// The file holds small whole numbers instead of long ones. Here they become a mesh again.

import shipUrl from "../assets/models/second-notice.bin?url";
import { Color3, Mesh, TransformNode, type Scene } from "../core/babylon";
import { PaintedTexture } from "./painted";
import { PBRMaterial, VertexBuffer, VertexData } from "../core/babylonModels";
import { dataUrlBytes } from "../core/dataUrl";
import { surface } from "./surface";

interface Part {
  name: string;
  corners: number;
  indices: number;
  wide: boolean;
  uv: boolean;
  /** Steps in a meter. */
  unit?: number;
}

/** Shapes from a file made by scripts/build-ship.py or build-stationery.py: switched off, and without a material. */
export async function unpackMeshes(scene: Scene, url: string, called: string): Promise<{ name: string; mesh: Mesh }[]> {
  const b = dataUrlBytes(url)?.buffer ?? (await (await fetch(url)).arrayBuffer());
  const size = new DataView(b).getUint32(0, true);
  const parts = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, size))) as Part[];
  let at = 4 + size;
  const take = <T>(make: (from: number) => T, length: number): T => {
    const out = make(at);
    at += Math.ceil(length / 4) * 4;
    return out;
  };
  return parts.map((p) => {
    const n = p.corners;
    const positions = Float32Array.from(take((o) => new Int16Array(b, o, n * 3), n * 6), (v) => v / (p.unit ?? 2000));
    const normals = Float32Array.from(take((o) => new Int8Array(b, o, n * 3), n * 3), (v) => v / 127);
    const colors = Float32Array.from(take((o) => new Uint8Array(b, o, n * 4), n * 4), (v, i) => (i % 4 === 3 ? v / 16 : v / 255));
    const uvs = p.uv ? Float32Array.from(take((o) => new Uint8Array(b, o, n * 2), n * 2), (v) => v / 255) : new Float32Array(n * 2);
    const indices = take((o) => (p.wide ? new Uint32Array(b, o, p.indices) : new Uint16Array(b, o, p.indices)), p.indices * (p.wide ? 4 : 2));
    const m = new Mesh(`${called} ${p.name}`, scene);
    const data = new VertexData();
    [data.positions, data.normals, data.uvs, data.indices] = [positions, normals, uvs, indices];
    data.applyToMesh(m);
    if (p.name.endsWith("solid")) m.setVerticesData(VertexBuffer.ColorKind, colors);
    m.hasVertexAlpha = false;
    m.isPickable = false;
    m.setEnabled(false);
    return { name: p.name, mesh: m };
  });
}

export class ShipModel {
  private static ready: ShipModel | null = null;
  private constructor(private readonly patterns: Mesh[]) {}

  static async load(scene: Scene): Promise<ShipModel> {
    const patterns = (await unpackMeshes(scene, shipUrl, "second notice")).map(({ name, mesh: m }) => {
      m.material = material(scene, name);
      m.metadata = { dark: !name.startsWith("lamp") };
      return m;
    });
    return (ShipModel.ready = new ShipModel(patterns));
  }

  /** Copies share their shape. Null: not loaded (the test range doesn't need it). */
  static copy(scene: Scene, name: string): { root: TransformNode; meshes: Mesh[] } | null {
    if (!ShipModel.ready) return null;
    const root = new TransformNode(name, scene);
    const meshes = ShipModel.ready.patterns.map((p) => {
      const m = p.clone(`${name} ${p.name}`, root) as Mesh;
      m.setEnabled(true);
      m.receiveShadows = true;
      m.metadata = p.metadata;
      return m;
    });
    return { root, meshes };
  }
}

function material(scene: Scene, name: string): PBRMaterial {
  if (name === "solid") return surface("ship", scene, { scale: 1 });
  const m = name.startsWith("sign") ? surface("ship name", scene, { kind: "paint" }) : new PBRMaterial(`ship ${name}`, scene);
  if (name.startsWith("lamp")) {
    m.albedoColor = Color3.Black();
    m.metallic = 0;
    m.roughness = 1;
    m.emissiveColor = Color3.FromHexString(`#${name.split("_")[1]}`);
    m.emissiveIntensity = 1.6;
  } else if (name.startsWith("sign")) {
    const t = new PaintedTexture("ship name", { width: 1024, height: 216 }, scene, true);
    const c = t.getContext() as CanvasRenderingContext2D;
    c.fillStyle = "#d6c7a4";
    c.fillRect(0, 0, 1024, 216);
    c.fillStyle = "#8a3420";
    c.font = "800 132px Rockwell, 'Roboto Slab', Georgia, serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("SECOND NOTICE", 512, 114, 940);
    t.update();
    m.albedoTexture = t;
    m.backFaceCulling = false;
  } else {
    // The window: you see a warm cabin behind it, and the sky in it.
    m.albedoColor = new Color3(0.03, 0.05, 0.07);
    m.metallic = 0;
    m.roughness = 0.05;
    m.alpha = 0.32;
    m.environmentIntensity = 1.6;
  }
  return m;
}
