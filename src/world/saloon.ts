// ─────────────────────────────────────────────────────────────────────────────
// THE LAST STRAW — a saloon you walk into, through two swinging doors, without a loading screen.
//
// built.ts draws it. This file is about being there: what you bump into, the doors, the fan,
// the regulars, and the light on people indoors.
// ─────────────────────────────────────────────────────────────────────────────

import { STRAW } from "../config/townData";
import type { Look } from "../config/looks";
import mirrorUrl from "../assets/town/saloon-mirror.webp?url";
import { Color3, HemisphericLight, Mesh, MeshBuilder, PointLight, StandardMaterial, Texture, Vector3, type AbstractMesh, type DirectionalLight, type PhysicsAggregate, type Scene, type ShadowGenerator } from "../core/babylon";
import { VertexData } from "../core/babylonModels";
import { LAYER } from "../core/physics";
import { PhysicsShapeType } from "../core/babylon";
import { Figure } from "../people/crowd";
import type { PeopleModels } from "../people/peopleModels";
import { loadBuilt, makeSpot, type Built } from "./built";
import { makeStatic } from "./levelKit";

type Three = [number, number, number];
const { at: AT, halfWidth: W, depth: D, floor: F, porch: PORCH, doors: DOORS } = STRAW;

/** Somebody the indoor light should fall on. */
export interface Lit {
  at: Vector3;
  /** Asked again when they come in or go out. */
  meshes: () => readonly AbstractMesh[];
  /** Out of sight right now. */
  isGone?: () => boolean;
}

/** A door on a spring. Whoever walks through pushes it; then it swings until it's tired. */
class SwingDoor {
  private angle = 0;
  private speed = 0;
  private pushed = 0;
  constructor(private readonly mesh: Mesh, private readonly side: 1 | -1) {}

  /** @param walkers where people are: x in front of the doors, z along them */
  update(dt: number, walkers: { x: number; z: number }[]): boolean {
    let push = 0;
    let starts = false;
    for (const w of walkers) {
      if (Math.abs(w.z) > 1.05 || Math.abs(w.x) > DOORS.reach) continue;
      if (this.pushed === 0) {
        this.pushed = w.x > 0 ? 1 : -1; // from outside it opens inward
        starts = true;
      }
      const near = 1 - Math.abs(w.x) / DOORS.reach;
      push = Math.max(push, Math.min(1, near * 1.7) * DOORS.open);
    }
    if (push === 0) this.pushed = 0;
    this.speed += (-DOORS.spring * this.angle - DOORS.drag * this.speed) * dt;
    this.angle += this.speed * dt;
    if (push > 0 && this.angle * this.pushed < push) {
      const before = this.angle;
      this.angle += (push * this.pushed - this.angle) * (1 - Math.exp(-16 * dt));
      this.speed = Math.max(-4, Math.min(4, (this.angle - before) / Math.max(dt, 1e-3)));
    }
    this.angle = Math.max(-1.6, Math.min(1.6, this.angle));
    // Both doors open the same way, so their hinges turn against each other.
    this.mesh.rotation.y = this.angle * this.side;
    return starts;
  }
}

export class Saloon {
  private built: Built | null = null;
  private solids: PhysicsAggregate[] = [];
  private blockers: Mesh[] = [];
  private doors: SwingDoor[] = [];
  private fan: Mesh | null = null;
  private readonly room: HemisphericLight;
  /** The two lamps nearest to you, for people. Walls and tables have theirs in the pictures of light. */
  private readonly lamps: PointLight[] = [];
  private readonly inside = new Map<Lit, readonly AbstractMesh[]>();
  private readonly spots: Mesh[] = [];
  private readonly patrons: { figure: Figure; at: Vector3; from: number; to: number; untilMove: number; sits: boolean }[] = [];
  private isOn = false;
  private isAsked = false;

  /** @param onDoor somebody goes through the doors: loud if it's you */
  constructor(private readonly scene: Scene, private readonly shadows: ShadowGenerator, private readonly people: PeopleModels, private readonly tint: () => number, private readonly onDoor: () => void) {
    const l = (this.room = new HemisphericLight("room light", new Vector3(0.2, 1, 0.1), scene));
    l.specular = Color3.Black();
    l.includedOnlyMeshes = [this.nobody()];
    l.intensity = 0;
    for (let i = 0; i < 2; i++) {
      const p = new PointLight(`bar lamp ${i}`, new Vector3(0, -50, 0), scene);
      p.diffuse = p.specular = new Color3(1, 0.68, 0.38);
      p.range = 8;
      p.renderPriority = 9;
      p.includedOnlyMeshes = [this.nobody()];
      this.lamps.push(p);
    }
  }

  private nobody(): Mesh {
    return new Mesh("nobody indoors", this.scene); // an empty list would mean everybody
  }

  /** Is this spot under its roof? */
  static holds(p: { x: number; z: number }): boolean {
    const [x, z] = [p.x - AT[0], p.z - AT[2]];
    return x < 0 && x > -D && Math.abs(z) < W;
  }
  /** Is this spot on its floor or its porch? The street's bumps end here. */
  static covers(x: number, z: number): boolean {
    return x - AT[0] < PORCH + 0.5 && x - AT[0] > -D - 0.2 && Math.abs(z - AT[2]) < W + 0.1;
  }

  get isReady(): boolean {
    return this.built !== null;
  }
  get isShown(): boolean {
    return this.isOn;
  }

  async load(isLight: boolean): Promise<void> {
    if (this.isAsked) return;
    this.isAsked = true;
    const at = new Vector3(...AT);
    const built = await loadBuilt(this.scene, "saloon", at, (p) => p !== "out", isLight, this.tint);
    const mesh = (n: string) => built.parts.get(n) as Mesh;
    this.doors = [new SwingDoor(mesh("doorL"), 1), new SwingDoor(mesh("doorR"), 1)];
    this.fan = mesh("fan");
    for (const n of ["out", "in", "room", "glass", "glassy"]) mesh(n).freezeWorldMatrix();
    built.root.setEnabled(false);
    // Of all lights only the sun is real for the building itself. The others are in its pictures of light already.
    for (const l of this.scene.lights) if (l.name !== "sun" && l !== this.room && !this.lamps.includes(l as PointLight)) l.excludedMeshes = [...l.excludedMeshes, ...built.parts.values()];
    this.makeSolids();
    this.makeBlockers();
    for (const p of STRAW.patrons) {
      const isWoman = p.id === "patron3";
      const look: Look = { loose: true, body: isWoman ? "woman" : "man", skin: "#c98f6b", hair: "buzzed", hairColor: "#3a2a20", build: -0.6, age: 0, shirt: "#6a6a70", trousers: "#3c3a44", gloves: null, boots: "#2a2622", trim: "#2a2622", extras: [] };
      const figure = new Figure(this.people, look, p.id);
      const spot = new Vector3(AT[0] + p.at[0], F, AT[2] + p.at[1]);
      figure.root.position.copyFrom(spot);
      figure.root.rotation.y = p.yaw;
      figure.play(p.sits ? "Sit" : "Stand");
      figure.root.setEnabled(false);
      this.patrons.push({ figure, at: spot, from: p.from, to: p.to, sits: p.sits, untilMove: 4 + Math.random() * 6 });
    }
    const dark = new StandardMaterial("indoor spots", this.scene);
    dark.disableLighting = true;
    dark.emissiveColor = Color3.Black();
    dark.opacityTexture = makeSpot(this.scene);
    dark.alpha = 0.55;
    dark.zOffset = -2;
    for (let i = 0; i < 8; i++) {
      const s = MeshBuilder.CreateGround(`indoor spot ${i}`, { width: 0.95, height: 0.95 }, this.scene);
      s.material = dark;
      s.isPickable = false;
      s.setEnabled(false);
      this.spots.push(s);
    }
    this.hangMirror(built);
    this.built = built;
  }

  /** Behind the bar: a painted reflection of the empty room. Real mirrors would mean drawing everything twice. */
  private hangMirror(built: Built): void {
    const [w, h, up] = [0.4, 0.6, 0.22];
    const rim: [number, number][] = [[-w, -h], [w, -h], [w, h - up - 0.12]];
    for (let i = 0; i <= 12; i++) rim.push([w * Math.cos((i / 12) * Math.PI), h - up - 0.12 + (up + 0.12) * Math.sin((i / 12) * Math.PI)]);
    const m = new Mesh("saloon mirror", this.scene);
    const data = new VertexData();
    data.positions = rim.flatMap(([z, y]) => [0, y, z]);
    data.normals = rim.flatMap(() => [1, 0, 0]);
    data.uvs = rim.flatMap(([z, y]) => [(z + w) / (2 * w), (y + h) / (2 * h)]);
    data.indices = rim.slice(2).flatMap((_, i) => [0, i + 1, i + 2]);
    data.applyToMesh(m);
    const glass = new StandardMaterial("saloon mirror", this.scene);
    glass.disableLighting = true;
    glass.emissiveTexture = new Texture(mirrorUrl, this.scene);
    glass.emissiveColor = Color3.Black();
    glass.backFaceCulling = false;
    m.material = glass;
    m.parent = built.root;
    m.position.set(...STRAW.mirror);
    m.isPickable = false;
    m.metadata = { dark: true };
  }

  /** Walls, floor and furniture, as plain boxes. x, height, z from the middle of the front wall. */
  private makeSolids(): void {
    const box = (size: Three, at: Three, turn: Three = [0, 0, 0]) => {
      const m = MeshBuilder.CreateBox("saloon solid", { width: size[0], height: size[1], depth: size[2] }, this.scene);
      m.position.set(AT[0] + at[0], at[1], AT[2] + at[2]);
      m.rotation.set(...turn);
      m.isVisible = false;
      m.isPickable = false;
      this.solids.push(makeStatic(m, this.scene));
    };
    const round = (r: number, h: number, x: number, z: number) => {
      const m = MeshBuilder.CreateCylinder("saloon solid", { height: h, diameter: r * 2, tessellation: 16 }, this.scene);
      m.position.set(AT[0] + x, F + h / 2, AT[2] + z);
      m.isVisible = false;
      m.isPickable = false;
      this.solids.push(makeStatic(m, this.scene, PhysicsShapeType.CYLINDER));
    };
    box([D + PORCH, 0.6, 2 * W], [(PORCH - D) / 2, F - 0.3, 0]); // floor and porch
    for (const [size, at, turn] of [
      [[0.9, 0.3, 2 * W], [PORCH + 0.36, F - 0.31, 0], [0, 0, -0.27]], // up onto the porch without a jump
    ] as [Three, Three, Three][]) box(size, at, turn);
    // Walls. The front one has a door in it.
    for (const s of [-1, 1]) {
      box([0.24, 6.4, W - 0.85], [-0.08, 3.2, s * (0.85 + (W - 0.85) / 2)]);
      box([D, 4.6, 0.24], [-D / 2, 2.3, s * (W - 0.08)]);
    }
    box([0.24, 3.8, 1.7], [-0.08, 2.62 + 1.9, 0]);
    box([0.24, 4.2, 2 * W], [-D + 0.08, 2.1, 0]);
    box([D + 0.4, 0.2, 2 * W], [-D / 2, 4.32, 0], [0, 0, 0.085]); // the roof
    box([2.5, 0.12, 2 * W + 0.2], [1.2, 3.25, 0], [0, 0, -0.207]);
    // The bar, and the cupboards behind it
    box([0.68, 1.1, 6.2], [-6.75, F + 0.55, -0.8]);
    box([0.52, 1.0, 5.7], [-8.76, F + 0.5, -0.85]);
    for (const z of [-2.6, 0.95]) box([0.26, 1.9, 2.2], [-8.88, 2.1, z]);
    for (const [x, z] of [[-2.55, 3.2], [-2.35, -3.05], [-5.05, 3.75]]) round(0.5, 0.8, x, z);
    for (const z of [-3.35, -2.55, 0.75, 1.55]) round(0.17, 0.8, -5.92, z);
    round(0.32, 1.1, -7.95, 4.35);
    round(0.36, 0.9, -8.35, 2.9);
    round(0.36, 1.2, -0.75, -4.55);
    box([0.85, 0.5, 0.45], [-1.45, F + 0.25, -4.72]);
    // The porch
    for (const z of [-W + 0.12, -1.75, 1.75, W - 0.12]) box([0.18, 3, 0.18], [1.9, 1.6, z]);
    for (const s of [-1, 1]) box([0.12, 1.0, 3.4], [1.9, F + 0.5, s * 3.46]);
    for (const [x, z] of [[0.55, 1.6], [1.35, -4.75]]) round(0.37, 0.9, x, z);
    round(0.37, 0.8, 2.75, -4.6);
    box([0.5, 0.9, 1.16], [0.42, F + 0.45, -3.2]);
    round(0.4, 1.0, 0.95, 3.75);
    box([0.5, 1.1, 0.5], [-1.2, 0.55, W + 0.3]);
    round(0.35, 0.9, -7.9, -W - 0.5);
  }

  /** The sun needs something to be blocked by. A few boxes do that for a fraction of the price of every bottle. */
  private makeBlockers(): void {
    const parts: Mesh[] = [];
    const box = (size: Three, at: Three, turn = 0) => {
      const m = MeshBuilder.CreateBox("b", { width: size[0], height: size[1], depth: size[2] }, this.scene);
      m.position.set(...at);
      m.rotation.z = turn;
      parts.push(m);
    };
    /** A wall with holes. across: along z (front and back) or x (sides). */
    const wall = (x0: number, x1: number, top: number, holes: [number, number, number, number][], put: (a: number, b: number, c: number, d: number) => void) => {
      const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b);
      const ys = [...new Set([-0.4, top, ...holes.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) if (!holes.some((h) => h[0] <= xs[i] + 1e-6 && h[1] >= xs[i + 1] - 1e-6 && h[2] <= ys[j] + 1e-6 && h[3] >= ys[j + 1] - 1e-6)) put(xs[i], xs[i + 1], ys[j], ys[j + 1]);
    };
    const T = 0.16;
    wall(-W, W, 4.5, [[-0.85, 0.85, F - 0.6, 2.62], [-4.35, -1.95, 1.05, 2.75], [1.95, 4.35, 1.05, 2.75]], (a, b, c, d) => box([T, d - c, b - a], [-0.1, (c + d) / 2, (a + b) / 2]));
    for (const s of [-1, 1]) wall(-D, 0, 3.9, [[-6.4, -5, 1.2, 2.6]], (a, b, c, d) => box([b - a, d - c, T], [(a + b) / 2, (c + d) / 2, s * (W - 0.09)]));
    box([T, 4.3, 2 * W], [-D + 0.1, 1.75, 0]);
    box([0.08, 2.3, 2 * W + 0.4], [0.06, 5.35, 0]);
    // The roof, around the skylight
    const slope = 0.085;
    const lid = (x0: number, x1: number, z0: number, z1: number) => box([x1 - x0 + 0.02, 0.1, z1 - z0], [(x0 + x1) / 2, 4.63 + (slope * (x0 + x1)) / 2, (z0 + z1) / 2], slope);
    lid(-D - 0.3, -3.7, -W - 0.25, W + 0.25);
    lid(-2.3, 0, -W - 0.25, W + 0.25);
    lid(-3.7, -2.3, -W - 0.25, -0.75);
    lid(-3.7, -2.3, 0.75, W + 0.25);
    box([0.05, 0.05, 1.5], [-3, 4.6, 0]);
    // Window bars
    for (const c of [-3.15, 3.15]) {
      for (let i = 1; i < 4; i++) box([0.05, 1.7, 0.035], [-0.06, 1.9, c - 1.2 + i * 0.6]);
      for (const y of [1.62, 2.18]) box([0.05, 0.035, 2.4], [-0.06, y, c]);
    }
    for (const s of [-1, 1]) {
      box([0.035, 1.4, 0.05], [-5.7, 1.9, s * (W - 0.06)]);
      box([1.4, 0.035, 0.05], [-5.7, 1.9, s * (W - 0.06)]);
    }
    // The porch
    box([2.42, 0.06, 2 * W + 0.3], [1.22, 3.24, 0], -0.207);
    for (const z of [-W + 0.12, -1.75, 1.75, W - 0.12]) box([0.13, 3, 0.13], [1.9, 1.5, z]);
    for (const s of [-1, 1]) {
      box([0.1, 0.05, 3.45], [1.9, F + 0.95, s * 3.46]);
      for (let i = 0; i < 21; i++) box([0.035, 0.75, 0.035], [1.9, F + 0.57, s * (1.9 + i * 0.16)]);
    }
    for (const [x, z] of [[0.55, 1.6], [1.35, -4.75], [2.75, -4.6]]) box([0.6, 0.9, 0.6], [x, F + 0.4, z]);
    // Furniture the sun can reach
    for (const [x, z] of [[-2.55, 3.2], [-2.35, -3.05], [-5.05, 3.75]]) {
      box([0.95, 0.04, 0.95], [x, F + 0.75, z]);
      box([0.12, 0.75, 0.12], [x, F + 0.38, z]);
    }
    box([0.68, 1.1, 6.2], [-6.75, F + 0.53, -0.8]);
    const m = Mesh.MergeMeshes(parts, true) as Mesh;
    m.name = "saloon blockers";
    m.position.set(...AT);
    const hidden = new StandardMaterial("throws shadows only", this.scene);
    hidden.disableColorWrite = true;
    hidden.disableDepthWrite = true;
    m.material = hidden;
    m.isPickable = false;
    m.metadata = { dark: true };
    m.freezeWorldMatrix();
    m.setEnabled(false);
    this.shadows.addShadowCaster(m);
    this.blockers = [m];
  }

  /** Here, or not: solid things too. */
  show(on: boolean): void {
    if (!this.built || on === this.isOn) return;
    this.isOn = on;
    this.built.root.setEnabled(on);
    for (const b of this.blockers) b.setEnabled(on);
    for (const s of this.solids) s.shape.filterMembershipMask = on ? LAYER.world : 0;
    if (!on) for (const p of this.patrons) p.figure.root.setEnabled(false);
  }

  /**
   * @param hour what time it is
   * @param dark 0..1: how much the lamps outside are needed
   * @param exposure how bright the whole picture is set: it follows the sky, and a room shouldn't
   * @param lit everybody who may be indoors, the hero first
   */
  update(dt: number, hour: number, dark: number, exposure: number, lit: readonly Lit[]): void {
    const { built } = this;
    if (!built || !this.isOn) return;
    const { lamps, outside: more, day, shade, sun: share } = STRAW.light;
    const sky = this.scene.getLightByName("skyLight") as HemisphericLight;
    const sun = this.scene.getLightByName("sun") as DirectionalLight;
    const { inside, outside } = built.glow;
    const same = 1 / Math.max(0.6, exposure);
    inside.lamps = lamps * same;
    inside.sky = day;
    sun.diffuse.scaleToRef(sun.intensity * share, inside.bounce);
    outside.lamps = lamps * more * dark;
    outside.sky = shade;
    // People indoors: lamplight from above, some daylight, and little from below
    const l = this.room;
    l.intensity = same;
    l.diffuse.set(0.62 + sky.diffuse.r * sky.intensity * 0.16, 0.42 + sky.diffuse.g * sky.intensity * 0.16, 0.27 + sky.diffuse.b * sky.intensity * 0.17);
    l.groundColor.set(0.17, 0.11, 0.07);

    const you = lit[0]?.at ?? Vector3.ZeroReadOnly;
    const near = STRAW.lamps.map(([x, y, z]) => ({ at: [AT[0] + x, y, AT[2] + z] as Three, d: Math.hypot(AT[0] + x - you.x, AT[2] + z - you.z) })).sort((a, b) => a.d - b.d);
    this.lamps.forEach((p, i) => {
      p.position.set(...near[i].at);
      p.intensity = 26 * same * Math.min(1, Math.max(0, (near[2].d - near[i].d) / 2 + (i === 0 ? 0.4 : 0)));
    });

    const here: { x: number; z: number }[] = [];
    let spot = 0;
    const cast: Lit[] = [...lit, ...this.patrons.filter((p) => p.figure.root.isEnabled()).map((p) => this.asLit(p))];
    for (const who of cast) {
      const isIn = !(who.isGone?.() ?? false) && Saloon.holds(who.at);
      this.move(who, isIn);
      const [x, z] = [who.at.x - AT[0], who.at.z - AT[2]];
      if (!who.isGone?.() && Math.abs(x) < 1.2 && Math.abs(z) < 1.2) here.push({ x: x + 0.09, z });
      if (isIn && spot < this.spots.length) {
        const s = this.spots[spot++];
        s.position.set(who.at.x, F + 0.012, who.at.z);
        s.visibility = Math.max(0, 1 - Math.max(0, who.at.y - F) * 0.8);
        s.setEnabled(true);
      }
    }
    for (; spot < this.spots.length; spot++) this.spots[spot].setEnabled(false);
    let opened = false;
    for (const d of this.doors) opened = d.update(Math.min(dt, 1 / 30), here) || opened;
    if (opened) this.onDoor();
    if (this.fan) this.fan.rotation.y -= dt * 1.7;
    for (const p of this.patrons) {
      const isHere = (hour >= p.from && hour < p.to) || hour + 24 < p.to;
      const shows = isHere && p.figure.real?.isReady === true;
      if (p.figure.root.isEnabled() !== shows) p.figure.root.setEnabled(shows);
      if (!shows) continue;
      p.untilMove -= dt;
      if (p.untilMove <= 0 && !p.sits) {
        p.untilMove = 6 + Math.random() * 8;
        p.figure.play((["Stand", "Talk", "FoldArms", "Nod"] as const)[Math.floor(Math.random() * 4)]);
      }
      const hero = lit[0]?.at;
      if (hero && Math.hypot(hero.x - p.at.x, hero.z - p.at.z) < 24) p.figure.update(dt);
    }
  }

  private lits = new Map<object, Lit>();
  private asLit(p: { figure: Figure; at: Vector3 }): Lit {
    let l = this.lits.get(p);
    if (!l) this.lits.set(p, (l = { at: p.at, meshes: () => p.figure.root.getChildMeshes() }));
    return l;
  }

  /** From the sky's light into the room's light, or back. Only when somebody crosses the doorstep. */
  private move(who: Lit, isIn: boolean): void {
    const had = this.inside.get(who);
    const now = isIn ? who.meshes() : [];
    if (!had && !isIn) return;
    if (had && isIn && had.length === now.length && had[0] === now[0]) return;
    // Not for them any more: the sky, and the lamps in the street
    const outdoors = this.scene.lights.filter((l) => l.name === "skyLight" || l.name.startsWith("street lamp"));
    const indoors: Scene["lights"] = [this.room, ...this.lamps];
    if (had) {
      const gone = new Set(had);
      for (const l of outdoors) l.excludedMeshes = l.excludedMeshes.filter((m) => !gone.has(m));
      for (const l of indoors) l.includedOnlyMeshes = l.includedOnlyMeshes.filter((m) => !gone.has(m));
      this.inside.delete(who);
    }
    if (isIn) {
      for (const l of outdoors) l.excludedMeshes = [...l.excludedMeshes, ...now];
      for (const l of indoors) l.includedOnlyMeshes = [...l.includedOnlyMeshes, ...now];
      this.inside.set(who, now);
    }
  }

  /** When the new look is switched off: nobody keeps the room's light. */
  empty(): void {
    for (const who of [...this.inside.keys()]) this.move(who, false);
    for (const s of this.spots) s.setEnabled(false);
  }
}
