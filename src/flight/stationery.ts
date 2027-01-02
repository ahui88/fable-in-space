// STATIONERY — the lifelike things that attack you in space: envelopes, darts, a filing cabinet, a clause and The Fine Print.
// Shapes: scripts/build-stationery.py. What's written on them is painted here, once, into one picture.

import url from "../assets/models/stationery.bin?url";
import type { CraftKind } from "../config/flightData";
import { Color3, StandardMaterial, TransformNode, type Mesh, type Scene } from "../core/babylon";
import type { Material } from "../core/babylonModels";
import { PaintedTexture } from "../look/painted";
import { unpackMeshes } from "../look/shipModel";
import { surface } from "../look/surface";

export class Stationery {
  private static patterns: { name: string; mesh: Mesh }[] | null = null;
  private static isAsked = false;

  /** Early: when you're on the ship. Until it's here, today's shapes fly. */
  static async load(scene: Scene): Promise<void> {
    if (Stationery.isAsked) return;
    Stationery.isAsked = true;
    try {
      const patterns = await unpackMeshes(scene, url, "stationery");
      const made = new Map<string, Material>();
      const materialOf = (part: string) => made.get(part) ?? (made.set(part, material(scene, part)).get(part) as Material);
      for (const { name, mesh } of patterns) {
        const part = name.slice(name.indexOf(" ") + 1);
        mesh.material = materialOf(part);
        mesh.applyFog = false;
        mesh.metadata = { dark: !part.startsWith("lamp") };
      }
      Stationery.patterns = patterns;
    } catch (e) {
      Stationery.isAsked = false;
      console.warn("The lifelike stationery didn't load", e);
    }
  }

  static copy(scene: Scene, kind: CraftKind): { root: TransformNode; meshes: Mesh[] } | null {
    if (!Stationery.patterns) return null;
    const root = new TransformNode(`craft ${kind}`, scene);
    const meshes = Stationery.patterns.filter((p) => p.name.startsWith(`${kind} `)).map((p) => {
      const m = p.mesh.clone(p.name, root) as Mesh;
      m.setEnabled(true);
      m.metadata = p.mesh.metadata;
      return m;
    });
    return { root, meshes };
  }
}

function material(scene: Scene, part: string): Material {
  if (part === "solid") return surface("stationery", scene, { scale: 0.7 });
  if (part.startsWith("lamp")) {
    const m = new StandardMaterial(`stationery ${part}`, scene);
    m.disableLighting = true;
    m.emissiveColor = Color3.FromHexString(`#${part.split("_")[1]}`);
    m.fogEnabled = false;
    return m;
  }
  const m = surface("stationery words", scene, { kind: "cloth" });
  m.albedoTexture = words(scene);
  return m;
}

/** Places: LABEL in scripts/build-stationery.py. */
function words(scene: Scene): PaintedTexture {
  const N = 1024;
  const t = new PaintedTexture("stationery words", { width: N, height: N }, scene, true);
  const c = t.getContext() as CanvasRenderingContext2D;
  const serif = "Rockwell, 'Roboto Slab', Georgia, serif";
  const plate = (x: number, y: number, w: number, h: number, paper: string, ink: string, text: string, size: number, font = serif) => {
    c.fillStyle = paper;
    c.fillRect(x, y, w, h);
    c.fillStyle = ink;
    c.font = `800 ${size}px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, x + w / 2, y + h / 2 + size * 0.04, w * 0.94);
  };
  c.fillStyle = "#eadfc4";
  c.fillRect(0, 0, N, N);
  plate(0, 0, 512, 128, "#eadfc4", "#a8241c", "FINAL REMINDER", 74);
  plate(512, 0, 512, 128, "#b02c24", "#f6ead0", "PAST DUE", 92);
  ["A – F", "G – M", "N – Z"].forEach((s, i) => plate(i * 256, 128, 256, 64, "#efe6cd", "#2c2a28", s, 46));
  // The stamp on the back of an envelope
  plate(576, 256, 256, 256, "#eadfc4", "#a8241c", "", 10);
  c.fillStyle = "#3f6f7a";
  c.fillRect(600, 276, 208, 216);
  c.fillStyle = "#eadfc4";
  c.font = `800 44px ${serif}`;
  c.fillText("CON", 704, 346);
  c.fillText("EV", 704, 396);
  c.font = `600 20px ${serif}`;
  c.fillText("POSTAGE: YOURS", 704, 456);
  plate(576, 512, 256, 256, "#f2ead4", "#a8241c", "§ 12", 104);
  // The Fine Print itself
  const [w, h] = [576, 768];
  c.fillStyle = "#efe5cb";
  c.fillRect(0, 256, w, h);
  c.fillStyle = "#3a332c";
  c.textAlign = "left";
  c.font = `800 42px ${serif}`;
  c.fillText("TERMS & CONDITIONS", 40, 318, 500);
  c.font = `500 11px ${serif}`;
  const lines = ["The Customer agrees to agree.", "Breathing counts as acceptance.", "“Free” is a feeling, not a price.", "This clause is invisible. You have read it.", "Any shot fired at this contract is deemed a signature.", "Lunch: see lunch.", "Returns are accepted at a location that has moved.", "The sun is provided as is.", "See clause 9, which refers to clause 8."];
  for (let i = 0; i < 38; i++) {
    c.globalAlpha = 0.92;
    const y = 362 + i * 14.2;
    c.fillText(`${i + 1}. ${lines[(i * 4) % lines.length]} ${lines[(i * 7 + 2) % lines.length]} ${lines[(i * 2 + 5) % lines.length]}`, 40, y, 496);
  }
  c.globalAlpha = 1;
  c.fillRect(190, 950, 340, 3);
  c.fillStyle = "#a8241c";
  c.font = `800 46px ${serif}`;
  c.fillText("✕", 148, 938);
  c.font = `800 18px ${serif}`;
  c.fillText("SIGN HERE. OR DON'T. IT'S THE SAME.", 190, 974, 340);
  t.update();
  return t;
}
