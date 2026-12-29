// LUNCH SIGN — ConEv timed your fight. A board comes out of the street and says so.
import { fightTime, LUNCH_SIGN as SIGN } from "../config/townReactionData";
import { MeshBuilder, StandardMaterial, Color3, TransformNode, type Mesh, type ShadowGenerator, type Scene, type Vector3 } from "../core/babylon";
import { smoothstep } from "../core/math";
import { PaintedTexture } from "../look/painted";

const DEEP = SIGN.size.up + SIGN.size.high + 0.15;

export class LunchSign {
  private root: TransformNode | null = null;
  private picture!: PaintedTexture;
  private fight = 0;
  private wasFighting = false;
  private isFirst = true;
  /** One is planned: seconds until it comes up. Below 0: it waits until you look. */
  private isDue = false;
  private wait = 0;
  private stays = 0;
  /** 0 in the ground, 1 all the way up. */
  private up = 0;
  private last = 0;
  /** From the hero, a frame ago. */
  private far = 0;

  /** @param onMove it starts to rise or sink */
  constructor(private readonly scene: Scene, private readonly shadows: ShadowGenerator, private readonly onMove: () => void, private readonly chance: () => number = Math.random) {}

  get isUp(): boolean {
    return this.up > 0;
  }
  /** Something to walk around. */
  get spot(): { x: number; z: number } | null {
    return this.root && this.up > 0 ? this.root.position : null;
  }

  /** @param isAllowed the hero stands in this street, and nobody is talking */
  update(dt: number, isFighting: boolean, isAllowed: boolean, hero: Vector3, view: { at: Vector3; ahead: Vector3 }): void {
    if (isFighting) this.fight = this.wasFighting ? this.fight + dt : dt;
    else if (this.wasFighting && isAllowed && this.fight >= SIGN.least && (this.isFirst || this.chance() < SIGN.chance)) [this.isDue, this.wait] = [true, SIGN.after];
    this.wasFighting = isFighting;
    if (isFighting) {
      this.isDue = false;
      this.stays = 0;
    }
    if (this.wait > -SIGN.patience && isAllowed && this.isDue) {
      this.wait -= dt;
      if (this.wait < 0) this.isDue = !this.rise(hero, view);
    }
    if (!this.root) return;
    this.stays -= dt;
    const { position } = this.root;
    const far = Math.hypot(position.x - hero.x, position.z - hero.z);
    const nears = dt > 0 ? Math.max(0, Math.min(12, (this.far - far) / dt)) : 0;
    this.far = far;
    if (!isAllowed || far < SIGN.shy.near + nears * SIGN.shy.seconds) this.stays = Math.min(this.stays, 0);
    const before = this.up;
    this.up = Math.max(0, Math.min(1, this.up + (this.stays > 0 ? dt / SIGN.rise : -dt / SIGN.drop)));
    if (before === 1 && this.up < 1) this.onMove();
    if (before !== this.up) {
      const s = smoothstep(this.up);
      position.y = -DEEP * (1 - s) + (this.stays > 0 ? Math.sin(this.up * Math.PI) * 0.09 : 0);
    }
    this.root.setEnabled(this.up > 0);
  }

  /** Not while you look somewhere else. */
  private rise(hero: Vector3, { at, ahead }: { at: Vector3; ahead: Vector3 }): boolean {
    // The hatch you can see best: in front of you, not too near, not too far
    const flat = Math.hypot(ahead.x, ahead.z) || 1;
    const middle = ([x, z]: [number, number]) => ((x - at.x) * ahead.x + (z - at.z) * ahead.z) / flat / (Math.hypot(x - at.x, z - at.z) || 1);
    const score = (s: [number, number]) => middle(s) * 40 - Math.abs(Math.hypot(s[0] - at.x, s[1] - at.z) - 8.5) * 0.5;
    const [best] = SIGN.spots.filter((s) => middle(s) > 0.9 && Math.hypot(s[0] - hero.x, s[1] - hero.z) > SIGN.shy.near + 1).sort((a, b) => score(b) - score(a));
    if (!best || Math.hypot(best[0] - at.x, best[1] - at.z) > 18) return false;
    const [x, z] = best;
    this.isFirst = false;
    this.root ??= this.build();
    this.root.position.set(x, -DEEP, z);
    this.root.rotation.y = Math.atan2(x - at.x, z - at.z);
    this.paint();
    this.stays = SIGN.stays;
    this.up = 0.001;
    this.onMove();
    return true;
  }

  private paint(): void {
    const [w, h] = [1024, Math.round((1024 * SIGN.size.high) / SIGN.size.wide)];
    const g = this.picture.getContext() as CanvasRenderingContext2D;
    const [paper, ink] = ["#f4efe2", "#8c1f16"];
    g.fillStyle = paper;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = ink;
    g.lineWidth = 12;
    g.strokeRect(22, 22, w - 44, h - 44);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const write = (text: string, y: number, size: number) => {
      g.font = `800 ${size}px "Inter Tight", Inter, Arial, sans-serif`;
      while (g.measureText(text).width > w - 110) g.font = `800 ${--size}px "Inter Tight", Inter, Arial, sans-serif`;
      g.fillText(text, w / 2, y * h);
    };
    write(SIGN.top, 0.17, 74);
    write(fightTime(this.fight), 0.41, 158);
    const lines = SIGN.bottom[this.last++ % SIGN.bottom.length].split("\n");
    lines.forEach((l, i) => write(l, 0.68 + i * 0.145, 62));
    this.picture.update();
  }

  private build(): TransformNode {
    const { scene } = this;
    const { wide, high, up } = SIGN.size;
    const root = new TransformNode("lunch sign", scene);
    const paint = (color: string) => {
      const m = new StandardMaterial("lunch sign", scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.specularColor = Color3.Black();
      return m;
    };
    const add = (m: Mesh, x: number, y: number, z: number, mat: StandardMaterial) => {
      m.parent = root;
      m.position.set(x, y, z);
      m.material = mat;
      m.isPickable = false;
      m.receiveShadows = true;
      this.shadows.addShadowCaster(m, false);
    };
    this.picture = new PaintedTexture("lunch sign", { width: 1024, height: Math.round((1024 * high) / wide) }, scene, true);
    const front = paint("#ffffff");
    front.diffuseTexture = this.picture;
    const steel = paint("#3d4a57");
    add(MeshBuilder.CreatePlane("lunch sign", { width: wide, height: high }, scene), 0, up + high / 2, -0.032, front);
    add(MeshBuilder.CreateBox("lunch sign back", { width: wide + 0.07, height: high + 0.07, depth: 0.05 }, scene), 0, up + high / 2, 0, steel);
    for (const s of [-1, 1]) add(MeshBuilder.CreateBox("lunch sign leg", { width: 0.07, height: up + high, depth: 0.07 }, scene), s * (wide / 2 - 0.2), (up + high) / 2, 0.05, steel);
    return root;
  }
}
