// STICKERS (issue #52) — the labels a parcel scanner leaves on a robot. Only looks.
// All labels share one picture, drawn here. Each kind is one small mesh, and every label on
// a robot is a copy of it (an instance), so forty of them cost no more to draw than one.

import { DynamicTexture, Mesh, Vector3, type AbstractMesh, type InstancedMesh, type Scene } from "../core/babylon";
import { PBRMaterial, VertexBuffer } from "../core/babylonModels";

const WIDTH = 0.19;
const HEIGHT = 0.095;
/** Off the surface, or the robot's paint would shine through. */
const LIFT = 0.012;

export class Stickers {
  private kinds: Mesh[];

  constructor(scene: Scene, texts: string[]) {
    const [w, h] = [512, 256];
    const picture = new DynamicTexture("stickers", { width: w, height: h * texts.length }, scene, true);
    const pen = picture.getContext() as CanvasRenderingContext2D;
    texts.forEach((text, i) => drawLabel(pen, text, i * h, w, h, i));
    picture.update();
    picture.anisotropicFilteringLevel = 8;
    const paper = new PBRMaterial("sticker", scene);
    paper.albedoTexture = picture;
    paper.metallic = 0;
    paper.roughness = 0.75;
    paper.backFaceCulling = false;
    this.kinds = texts.map((_, i) => {
      const m = new Mesh(`sticker ${i}`, scene);
      const [x, y, n] = [WIDTH / 2, HEIGHT / 2, texts.length];
      const [top, bottom] = [1 - i / n, 1 - (i + 1) / n];
      m.setVerticesData(VertexBuffer.PositionKind, [-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0]);
      m.setVerticesData(VertexBuffer.NormalKind, [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
      // Seen from the front (+z looks at you), x runs to the left.
      m.setVerticesData(VertexBuffer.UVKind, [1, bottom, 0, bottom, 0, top, 1, top]);
      m.setIndices([0, 1, 2, 0, 2, 3]);
      m.material = paper;
      m.isPickable = false;
      m.receiveShadows = true;
      m.isVisible = false; // only its copies are
      return m;
    });
  }

  /** Sticks a random label on a part of a robot. @param at and `out` (away from the surface) in the world */
  stick(on: AbstractMesh, at: Vector3, out: Vector3): InstancedMesh {
    const s = this.kinds[Math.floor(Math.random() * this.kinds.length)].createInstance("sticker");
    s.isPickable = false;
    s.position = at.add(out.scale(LIFT));
    s.lookAt(s.position.add(out), 0, 0, (Math.random() - 0.5) * 0.9);
    s.setParent(on);
    return s;
  }
}

function drawLabel(pen: CanvasRenderingContext2D, text: string, y: number, w: number, h: number, seed: number): void {
  pen.fillStyle = "#efe8d8";
  pen.fillRect(0, y, w, h);
  pen.fillStyle = "#d8621e";
  pen.fillRect(0, y, w, 30);
  pen.fillStyle = "#1b1a18";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  let size = 74;
  do pen.font = `900 ${size}px Inter, Arial, sans-serif`;
  while (pen.measureText(text).width > w - 44 && (size -= 2) > 20);
  pen.fillText(text, w / 2, y + 88);
  // A bar code. It means nothing. Neither does the parcel service.
  for (let x = 40, i = seed + 3; x < w - 40; i++) {
    const bar = 3 + ((i * 7919) % 5) * 2.4;
    pen.fillRect(x, y + 140, bar, 84);
    x += bar + 4 + ((i * 104729) % 4) * 2.6;
  }
}
