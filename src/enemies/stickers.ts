// STICKERS (issues #52, #53) — what a shot leaves on a robot: the scanner's labels, or soup. Only looks.
// All labels share one picture, drawn here. Each kind is one small mesh, and every label on
// a robot is a copy of it (an instance), so forty of them cost no more to draw than one.

import type { Gun } from "../config/gunData";
import { DynamicTexture, Mesh, Vector3, type AbstractMesh, type InstancedMesh, type Scene } from "../core/babylon";
import { PBRMaterial, VertexBuffer } from "../core/babylonModels";

const WIDTH = 0.19;
const HEIGHT = 0.095;
/** Off the surface, or the robot's paint would shine through. */
const LIFT = 0.012;

type Marks = NonNullable<Gun["marks"]>;

export class Stickers {
  private kinds: Mesh[];

  constructor(scene: Scene, marks: Marks) {
    const [w, h] = [512, 256];
    const isSoup = marks.kind === "soup";
    const texts = isSoup ? ["", "", ""] : marks.texts;
    const [width, height] = isSoup ? [0.22, 0.2] : [WIDTH, HEIGHT];
    const picture = new DynamicTexture("stickers", { width: w, height: h * texts.length }, scene, true);
    const pen = picture.getContext() as CanvasRenderingContext2D;
    texts.forEach((text, i) => (isSoup ? drawSoup(pen, i * h, w, h, i) : drawLabel(pen, text, i * h, w, h, i)));
    picture.update();
    picture.anisotropicFilteringLevel = 8;
    const paper = new PBRMaterial("sticker", scene);
    paper.albedoTexture = picture;
    paper.metallic = 0;
    paper.roughness = isSoup ? 0.25 : 0.75;
    if (isSoup) {
      picture.hasAlpha = true;
      paper.useAlphaFromAlbedoTexture = true;
      paper.transparencyMode = 1; // there or not there, nothing in between: cheap, and no trouble with what's behind it
    }
    paper.backFaceCulling = false;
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
