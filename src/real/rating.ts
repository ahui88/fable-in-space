// RATING — five stars and a review, floating over the hero's head. The words and rules are in config/ratingData.ts.
import { RATING, reviewsFor, starsFor } from "../config/ratingData";
import { Mesh, MeshBuilder, StandardMaterial, Vector3, type Scene, type TransformNode } from "../core/babylon";
import { PaintedTexture } from "../look/painted";

const [W, H] = [1024, 460];
const POINTS = Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.42 : 1), -Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.42 : 1)]);

export class Rating {
  private readonly picture: PaintedTexture;
  private readonly mat: StandardMaterial;
  private readonly plane: Mesh;
  private shows = "";
  private good = 0;
  private evil = 0;
  private time = 0;
  private light = 0;
  /** How high the ceiling is, in the world. */
  roof = 99;

  constructor(scene: Scene, private readonly head: TransformNode) {
    this.picture = new PaintedTexture("customer rating", { width: W, height: H }, scene, true);
    this.picture.hasAlpha = true;
    const m = (this.mat = new StandardMaterial("customer rating", scene));
    this.picture.level = 1.15; // it's a lamp, not paint
    m.disableLighting = true;
    m.emissiveTexture = m.opacityTexture = this.picture;
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    this.plane = MeshBuilder.CreatePlane("customer rating", { width: RATING.wide, height: (RATING.wide * H) / W }, scene);
    this.plane.material = m;
    this.plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.plane.isPickable = false;
    this.plane.metadata = { dark: true };
    this.plane.setEnabled(false);
  }

  set(good: number, evil: number): void {
    if ((good > 0) !== (this.good > 0) || (evil > 0) !== (this.evil > 0)) this.time = 0;
    [this.good, this.evil] = [good, evil];
  }

  /** @param isCalm nobody to fight and nothing to aim at */
  update(dt: number, isShown: boolean, isCalm: boolean): void {
    const isOn = isShown && Math.max(this.good, this.evil) > 0;
    this.light += ((isOn ? (isCalm ? 1 : RATING.inFight) : 0) - this.light) * (1 - Math.exp(-5 * dt));
    this.plane.setEnabled(this.light > 0.02 && isShown);
    if (!this.plane.isEnabled()) return;
    this.time += dt;
    const reviews = reviewsFor(this.good, this.evil);
    // The newest one first
    const review = reviews[reviews.length - 1 - (Math.floor(this.time / RATING.turn) % reviews.length)];
    const stars = starsFor(this.good, this.evil);
    const key = `${stars} ${review}`;
    if (isOn && key !== this.shows) {
      this.shows = key;
      this.draw(stars, review, this.evil > 0);
    }
    // Cheap hologram: steady, with a hiccup now and then. The bad one has more of them.
    const hiccup = Math.sin(this.time * 1.7) * Math.sin(this.time * 0.63) > (this.evil > 0 ? 0.7 : 0.9) && Math.sin(this.time * 55) > 0;
    this.mat.alpha = this.light * (hiccup ? 0.35 : 0.94 + 0.05 * Math.sin(this.time * 9));
    this.head.computeWorldMatrix(true);
    const head = this.head.getAbsolutePosition();
    const camera = this.plane.getScene().activeCamera;
    const { perMeter, from, to } = RATING.grows;
    let size = camera ? Math.min(to, Math.max(from, Vector3.Distance(camera.globalPosition, head) * perMeter)) : 1;
    // The stars stay where they are and the rest grows upward, as far as there's room
    const tall = (RATING.wide * H) / W;
    const room = (this.roof - head.y - RATING.above - 0.06) / tall + 0.41;
    size = Math.max(0.7, Math.min(size, room));
    this.plane.scaling.setAll(size);
    this.plane.position.copyFrom(head).addInPlaceFromFloats(0, RATING.above + (tall / 2) * (size - 0.82) + 0.008 * Math.sin(this.time * 1.4), 0);
  }

  private draw(stars: number, review: string, isBad: boolean): void {
    const c = this.picture.getContext() as unknown as CanvasRenderingContext2D;
    const color = isBad ? RATING.colors.evil : RATING.colors.good;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = c.fillStyle = color;
    c.lineJoin = "round";
    // A dark rim, so that it can be read in front of the sky as well as a wall
    c.shadowColor = "rgba(12, 8, 14, 0.95)";
    c.shadowBlur = 16;
    for (let i = 0; i < 5; i++) {
      const off = i - 2;
      const [x, y, r] = [W / 2 + off * 178, 306 + off * off * 17, 76];
      const path = () => {
        c.beginPath();
        // The last star of a bad courier hangs a little loose
        const tilt = isBad && i === Math.ceil(stars) - 1 ? 0.22 : 0;
        for (const [px, py] of POINTS) c.lineTo(x + (px * Math.cos(tilt) - py * Math.sin(tilt)) * r, y + (px * Math.sin(tilt) + py * Math.cos(tilt)) * r);
        c.closePath();
      };
      const full = Math.max(0, Math.min(1, stars - i));
      if (full > 0) {
        c.save();
        c.beginPath();
        c.rect(x - r, 0, 2 * r * full, H);
        c.clip();
        path();
        c.fill();
        c.restore();
      }
      c.globalAlpha = full >= 1 ? 1 : 0.7;
      c.lineWidth = 5;
      path();
      c.stroke();
      c.globalAlpha = 1;
    }
    c.shadowBlur = 0;
    // Two lines if it's a long one, on a dark haze, so that rock, sky and walls all do behind it
    c.font = "800 74px Inter, system-ui, sans-serif";
    c.textAlign = "center";
    const words = `“${review}”`.split(" ");
    let lines = [words.join(" ")];
    if (c.measureText(lines[0]).width > W - 90) {
      const wide = (n: number) => Math.max(c.measureText(words.slice(0, n).join(" ")).width, c.measureText(words.slice(n).join(" ")).width);
      const cut = words.map((_, n) => n).slice(1).reduce((best, n) => (wide(n) < wide(best) ? n : best), 1);
      lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
    }
    lines.forEach((line, n) => {
      const [y, w] = [172 - (lines.length - 1 - n) * 84, Math.min(W - 60, c.measureText(line).width)];
      c.fillStyle = "rgba(14, 9, 16, 0.5)";
      c.shadowColor = "rgba(14, 9, 16, 0.9)";
      c.shadowBlur = 26;
      c.fillRect(W / 2 - w / 2 - 8, y - 62, w + 16, 78);
      c.shadowBlur = 0;
      c.fillStyle = isBad ? RATING.words.evil : RATING.words.good;
      c.fillText(line, W / 2, y, W - 60);
    });
    this.picture.update();
  }
}
