// STICKERS (issues #52, #53) — what a shot leaves on a robot: the scanner's labels, or soup. Only looks.
// All labels share one picture, drawn here. Each kind is one small mesh, and every label on
// a robot is a copy of it (an instance), so forty of them cost no more to draw than one.

import type { Gun } from "../config/gunData";
import { type DynamicTexture, Mesh, Vector3, type AbstractMesh, type InstancedMesh, type Scene } from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import { PBRMaterial, VertexBuffer } from "../core/babylonModels";

/** Meters, on a robot. */
export const LABEL_WIDTH = 0.19;
const HEIGHT = 0.095;
/** Off the surface, or the robot's paint would shine through. */
const LIFT = 0.012;

type Marks = NonNullable<Gun["marks"]>;

export class Stickers {
  private kinds: Mesh[];
  /** The same, for labels in the air: they shine a little, or you'd lose them in the shade. */
  private flying: Mesh[] = [];

  constructor(scene: Scene, marks: Marks) {
    const [w, h] = [512, 256];
    const isSoup = marks.kind === "soup";
    const texts = isSoup ? ["", "", ""] : marks.texts;
    const [width, height] = isSoup ? [0.22, 0.2] : [LABEL_WIDTH, HEIGHT];
    const picture = new PaintedTexture("stickers", { width: w, height: h * texts.length }, scene, true);
    const pen = picture.getContext() as CanvasRenderingContext2D;
    texts.forEach((text, i) => (isSoup ? drawSoup(pen, i * h, w, h, i) : drawLabel(pen, text, i * h, w, h, i)));
    picture.update();
    picture.anisotropicFilteringLevel = 8;
    const paper = this.paper(scene, picture);
    if (isSoup) {
      paper.roughness = 0.25;
      picture.hasAlpha = true;
      paper.useAlphaFromAlbedoTexture = true;
      paper.transparencyMode = 1; // there or not there, nothing in between: cheap, and no trouble with what's behind it
    }
    this.kinds = texts.map((_, i) => {
      const m = new Mesh(`sticker ${i}`, scene);
      const [x, y, n] = [width / 2, height / 2, texts.length];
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

  private paper(scene: Scene, picture: DynamicTexture): PBRMaterial {
    const m = new PBRMaterial("sticker", scene);
    m.albedoTexture = picture;
    m.metallic = 0;
    m.roughness = 0.75;
    m.backFaceCulling = false;
    return m;
  }

  /** Which label comes out of the printer next. */
  pick(): number {
    return Math.floor(Math.random() * this.kinds.length);
  }

  /** A label on its way. Its front looks along +z. @param width in meters */
  fly(kind: number, parent: AbstractMesh, width: number): InstancedMesh {
    if (!this.flying.length) {
      // Not a clone of the other material: that would come with an empty copy of the picture.
      const picture = (this.kinds[0].material as PBRMaterial).albedoTexture as DynamicTexture;
      const paper = this.paper(this.kinds[0].getScene(), picture);
      paper.emissiveTexture = picture;
      paper.emissiveColor.set(0.35, 0.35, 0.35);
      this.flying = this.kinds.map((k) => {
        const m = k.clone(`flying ${k.name}`);
        m.material = paper;
        m.receiveShadows = false;
        m.isVisible = false;
        m.metadata = { dark: true }; // no halo: it's paper
        return m;
      });
    }
    const s = this.flying[kind].createInstance("flying label");
    s.isPickable = false;
    s.parent = parent;
    s.scaling.setAll(width / LABEL_WIDTH);
    return s;
  }

  /** Sticks a label on a part of a robot. @param at and `out` (away from the surface) in the world */
  stick(on: AbstractMesh, at: Vector3, out: Vector3, kind = this.pick()): InstancedMesh {
    const s = this.kinds[kind].createInstance("sticker");
    s.isPickable = false;
    s.position = at.add(out.scale(LIFT));
    s.lookAt(s.position.add(out), 0, 0, (Math.random() - 0.5) * 0.9);
    s.setParent(on);
    return s;
  }
}

/** A splash with drops around it, and noodles. */
function drawSoup(pen: CanvasRenderingContext2D, y: number, w: number, h: number, seed: number): void {
  let n = seed * 97 + 5;
  const random = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  random();
  const blob = (cx: number, cy: number, r: number, color: string) => {
    pen.fillStyle = color;
    pen.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const rr = r * (0.84 + 0.1 * Math.sin(a * 3 + seed * 2) + 0.07 * Math.sin(a * 5 + seed));
      pen.lineTo(cx + Math.cos(a) * rr * (w / h), cy + Math.sin(a) * rr);
    }
    pen.fill();
  };
  const [cx, cy] = [w / 2, y + h / 2];
  blob(cx, cy, 92, "#9a4a12");
  blob(cx - 6, cy - 5, 76, "#d07a22");
  for (let i = 0; i < 7; i++) {
    const a = random() * Math.PI * 2;
    blob(cx + Math.cos(a) * 190, cy + Math.sin(a) * 96, 8 + random() * 9, "#c06a1a");
  }
  pen.strokeStyle = "#f0d08a";
  pen.lineWidth = 9;
  pen.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const [x, yy] = [cx - 80 + random() * 110, cy - 34 + random() * 50];
    pen.beginPath();
    pen.moveTo(x, yy);
    pen.bezierCurveTo(x + 30, yy - 34, x + 50, yy + 34, x + 84, yy - 4);
    pen.stroke();
  }
  pen.fillStyle = "#d8622a"; // carrot
  for (let i = 0; i < 3; i++) pen.fillRect(cx - 70 + random() * 130, cy - 40 + random() * 60, 20, 15);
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
