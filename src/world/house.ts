// ─────────────────────────────────────────────────────────────────────────────
// HOUSE — a building you walk into, without a loading screen: The Last Straw, the Walk-It-Off Clinic.
//
// built.ts draws it, townData.ts has its numbers, houseShapes.ts what's solid. This file is about
// being there: the doors, who's in, and the light on people indoors.
// ─────────────────────────────────────────────────────────────────────────────

import { DOORS, isIndoors, toHouse, toTown, turnOf, type OpenHouse } from "../config/townData";
import type { Look } from "../config/looks";
import mirrorUrl from "../assets/town/saloon-mirror.webp?url";
import { Color3, HemisphericLight, Mesh, MeshBuilder, PointLight, StandardMaterial, Texture, Vector3, type AbstractMesh, type DirectionalLight, type PhysicsAggregate, type Scene, type ShadowGenerator } from "../core/babylon";
import { VertexData } from "../core/babylonModels";
import { LAYER } from "../core/physics";
import { PhysicsShapeType } from "../core/babylon";
import { Figure } from "../people/crowd";
import type { PeopleModels } from "../people/peopleModels";
import { loadBuilt, makeSpot, type Built } from "./built";
import { HOUSE_SHAPES, type Three } from "./houseShapes";
import { makeStatic } from "./levelKit";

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
  constructor(private readonly parts: Mesh[], private readonly side: 1 | -1, private readonly how: typeof DOORS.swing) {}

  /** At rest: the camera stays on its side of a glass door. */
  get isShut(): boolean {
    return Math.abs(this.angle) < 0.08;
  }

  /** @param walkers where people are: x in front of the doors, z along them */
  update(dt: number, walkers: { x: number; z: number }[]): boolean {
    const { how } = this;
    let push = 0;
    let starts = false;
    for (const w of walkers) {
      if (Math.abs(w.z) > 1.05 || Math.abs(w.x) > how.reach) continue;
      if (this.pushed === 0) {
        this.pushed = w.x > 0 ? 1 : -1; // from outside it opens inward
        starts = true;
      }
      const near = 1 - Math.abs(w.x) / how.reach;
      push = Math.max(push, Math.min(1, near * 1.7) * how.open);
    }
    if (push === 0) this.pushed = 0;
    this.speed += (-how.spring * this.angle - how.drag * this.speed) * dt;
    this.angle += this.speed * dt;
    if (push > 0 && this.angle * this.pushed < push) {
      const before = this.angle;
      this.angle += (push * this.pushed - this.angle) * (1 - Math.exp(-16 * dt));
      this.speed = Math.max(-4, Math.min(4, (this.angle - before) / Math.max(dt, 1e-3)));
    }
    this.angle = Math.max(-1.6, Math.min(1.6, this.angle));
    // Both doors open the same way, so their hinges turn against each other.
    for (const p of this.parts) p.rotation.y = this.angle * this.side;
    return starts;
  }
}

/** A door that slides into the wall for whoever comes near. The right one sticks a little. */
class SlideDoor {
  private open = 0;
  private stuckFor = 0;
  private shakes = 0;
  private isAsked = false;
  /** Good for whoever's inside: the camera stays in, too. */
  get isShut(): boolean {
    return this.open < 0.1;
  }
  constructor(private readonly parts: Mesh[], private readonly side: 1 | -1) {}

  update(dt: number, walkers: { x: number; z: number }[]): boolean {
    const D = DOORS.slide;
    const wants = walkers.some((w) => Math.abs(w.z) < 1.4 && Math.abs(w.x) < D.reach);
    const starts = wants && !this.isAsked && this.open < 0.05;
    if (starts && this.side > 0) this.stuckFor = D.stuck;
    this.isAsked = wants;
    let to = wants ? D.open : 0;
    let shake = 0;
    if (wants && this.stuckFor > 0 && this.open >= D.jam - 0.01) {
      this.stuckFor -= dt;
      this.shakes += dt;
      to = D.jam;
      shake = Math.sin(this.shakes * 75) * 0.006;
    }
    const most = D.speed * (wants ? 1 : 0.45) * dt;
    this.open += Math.max(-most, Math.min(most, to - this.open));
    for (const p of this.parts) p.position.z = this.side * this.open + shake;
    return starts;
  }
}

/** The same list without these, once each: somebody may be in it twice, for a moment. */
function without(list: readonly AbstractMesh[], gone: readonly AbstractMesh[]): AbstractMesh[] {
  const left = new Set(gone);
  return list.filter((m) => !left.delete(m));
}

export class House {
  private built: Built | null = null;
  private solids: PhysicsAggregate[] = [];
  private blockers: Mesh[] = [];
  private bed: PhysicsAggregate | null = null;
  private doorway: PhysicsAggregate | null = null;
  private doors: (SwingDoor | SlideDoor)[] = [];
  private fan: Mesh | null = null;
  private haunted: Mesh | null = null;
  private readonly room: HemisphericLight;
  /** The two lamps nearest to you, for people. Walls and tables have theirs in the pictures of light. */
  private readonly lamps: PointLight[] = [];
  private readonly inside = new Map<Lit, readonly AbstractMesh[]>();
  private readonly spots: Mesh[] = [];
  private readonly patrons: { figure: Figure; at: Vector3; from: number; to: number; untilMove: number; does: OpenHouse["patrons"][number]["does"] }[] = [];
  private isOn = false;
  private isAsked = false;

  /** @param onDoor somebody goes through the doors: loud if it's you */
  constructor(readonly house: OpenHouse, private readonly scene: Scene, private readonly shadows: ShadowGenerator, private readonly people: PeopleModels, private readonly tint: () => number, private readonly onDoor: () => void) {
    const l = (this.room = new HemisphericLight(`${house.name} room light`, new Vector3(0.2, 1, 0.1), scene));
    l.specular = Color3.Black();
    l.includedOnlyMeshes = [this.nobody()];
    l.intensity = 0;
    for (let i = 0; i < 2; i++) {
      const p = new PointLight(`${house.name} lamp ${i}`, new Vector3(0, -50, 0), scene);
      p.diffuse = p.specular = new Color3(...house.colors.onPeople);
      p.range = 8;
      p.renderPriority = 9;
      p.includedOnlyMeshes = [this.nobody()];
      this.lamps.push(p);
    }
  }

  private nobody(): Mesh {
    return new Mesh("nobody indoors", this.scene); // an empty list would mean everybody
  }

  holds(p: { x: number; z: number }): boolean {
    return isIndoors(this.house, p);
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
    const { house } = this;
    const { floor: F } = house;
    const built = await loadBuilt(this.scene, house.name, new Vector3(...house.at), house.colors.lamp, (p) => p !== "out", isLight, this.tint);
    const mesh = (n: string) => built.parts.get(n) as Mesh;
    this.doors = house.door.kind === "swing" ? [new SwingDoor([mesh("doorL")], 1, DOORS.swing), new SwingDoor([mesh("doorR")], 1, DOORS.swing)] : house.door.kind === "shop" ? [new SwingDoor([mesh("doorL"), mesh("glassL")], 1, DOORS.shop), new SwingDoor([mesh("doorR"), mesh("glassR")], 1, DOORS.shop)] : [new SlideDoor([mesh("doorL"), mesh("glassL")], -1), new SlideDoor([mesh("doorR"), mesh("glassR")], 1)];
    this.fan = built.parts.get("fan") ?? null;
    this.haunted = built.parts.get("suit") ?? null;
    built.root.rotation.y = turnOf(house);
    for (const n of ["out", "in", "room", "glass", "glassy"]) built.parts.get(n)?.freezeWorldMatrix();
    built.root.setEnabled(false);
    // Of all lights only the sun is real for the building itself. The others are in its pictures of light already.
    for (const l of this.scene.lights) if (l.name !== "sun" && l !== this.room && !this.lamps.includes(l as PointLight)) l.excludedMeshes = [...l.excludedMeshes, ...built.parts.values()];
    this.makeSolids();
    this.makeBlockers();
    for (const p of house.patrons) {
      const { isWoman } = p;
      const look: Look = { loose: true, body: isWoman ? "woman" : "man", skin: "#c98f6b", hair: "buzzed", hairColor: "#3a2a20", build: -0.6, age: 0, shirt: "#6a6a70", trousers: "#3c3a44", gloves: null, boots: "#2a2622", trim: "#2a2622", extras: [] };
      const figure = new Figure(this.people, look, p.id);
      const [x, z] = toTown(house, p.at);
      const spot = new Vector3(x, F + (p.up ?? 0), z);
      figure.root.position.copyFrom(spot);
      figure.root.rotation.y = p.yaw + turnOf(house);
      if (p.does === "lies" || p.does === "sleeps") figure.root.rotation.x = -Math.PI / 2;
      if (p.does === "sleeps" && figure.real) figure.real.isAsleep = true;
      figure.play(p.does === "sits" ? "Sit" : "Stand");
      figure.root.setEnabled(false);
      this.patrons.push({ figure, at: spot, from: p.from, to: p.to, does: p.does, untilMove: 4 + Math.random() * 6 });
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
    if (house.mirror) this.hangMirror(built, house.mirror);
    this.built = built;
  }

  /** Behind the bar: a painted reflection of the empty room. Real mirrors would mean drawing everything twice. */
  private hangMirror(built: Built, at: Three): void {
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
    m.position.set(...at);
    m.isPickable = false;
    m.metadata = { dark: true };
  }

  /** What you bump into. */
  private makeSolids(): void {
    const { floor: F, name } = this.house;
    const add = (m: Mesh, at: Three, shape?: PhysicsShapeType): PhysicsAggregate => {
      const [x, z] = toTown(this.house, [at[0], at[2]]);
      m.position.set(x, at[1], z);
      m.rotation.y += turnOf(this.house);
      m.isVisible = false;
      m.isPickable = false;
      const solid = shape === undefined ? makeStatic(m, this.scene) : makeStatic(m, this.scene, shape);
      this.solids.push(solid);
      return solid;
    };
    const box = (size: Three, turn: Three = [0, 0, 0]) => {
      const m = MeshBuilder.CreateBox(`${name} solid`, { width: size[0], height: size[1], depth: size[2] }, this.scene);
      m.rotation.set(...turn);
      return m;
    };
    const { door } = this.house;
    if (door.kind !== "swing") this.doorway = add(box([0.1, 2.4, 2 * door.half]), [-0.15, F + 1.2, 0]);
    HOUSE_SHAPES[name].solids({
      box: (size, at, turn) => add(box(size, turn), at),
      round: (r, h, x, z) => add(MeshBuilder.CreateCylinder(`${name} solid`, { height: h, diameter: r * 2, tessellation: 16 }, this.scene), [x, F + h / 2, z], PhysicsShapeType.CYLINDER),
      bed: (size, at) => (this.bed = add(box(size), at)),
    });
  }

  /** What the sun is blocked by. */
  private makeBlockers(): void {
    const parts: Mesh[] = [];
    HOUSE_SHAPES[this.house.name].blockers((size, at, turn = 0) => {
      const m = MeshBuilder.CreateBox("b", { width: size[0], height: size[1], depth: size[2] }, this.scene);
      m.position.set(...at);
      m.rotation.z = turn;
      parts.push(m);
    });
    const m = Mesh.MergeMeshes(parts, true) as Mesh;
    m.name = `${this.house.name} blockers`;
    m.position.set(...this.house.at);
    m.rotation.y = turnOf(this.house);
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
    const { built, house } = this;
    if (!built || !this.isOn) return;
    const { floor: F } = house;
    const { lamps, outside: more, day, shade, sun: share } = house.light;
    const { around, below } = house.colors;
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
    l.diffuse.set(around[0] + sky.diffuse.r * sky.intensity * 0.16, around[1] + sky.diffuse.g * sky.intensity * 0.16, around[2] + sky.diffuse.b * sky.intensity * 0.17);
    l.groundColor.set(...below);

    const you = lit[0]?.at ?? Vector3.ZeroReadOnly;
    const [yx, yz] = toHouse(house, you.x, you.z);
    const near = house.lamps.map(([x, y, z]) => ({ at: [x, y, z] as Three, d: Math.hypot(x - yx, z - yz) })).sort((a, b) => a.d - b.d);
    this.lamps.forEach((p, i) => {
      const [x, y, z] = near[i].at;
      const [a, b] = toTown(house, [x, z]);
      p.position.set(a, y, b);
      p.intensity = 26 * same * Math.min(1, Math.max(0, (near[2].d - near[i].d) / 2 + (i === 0 ? 0.4 : 0)));
    });

    const here: { x: number; z: number }[] = [];
    let spot = 0;
    const cast: Lit[] = [...lit, ...this.patrons.filter((p) => p.figure.root.isEnabled()).map((p) => this.asLit(p))];
    for (const who of cast) {
      const isIn = !(who.isGone?.() ?? false) && this.holds(who.at);
      this.move(who, isIn);
      const [x, z] = toHouse(house, who.at.x, who.at.z);
      if (!who.isGone?.() && Math.abs(x) < 2.4 && Math.abs(z) < 1.4) here.push({ x: x + 0.09, z });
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
    if (this.doorway) this.doorway.shape.filterMembershipMask = this.doors.every((d) => d.isShut) ? LAYER.door : 0;
    if (this.bed && house.wake) {
      // While you sit on the edge of the bed, it isn't solid: you'd be pushed off
      const w = house.wake.at;
      const isOnEdge = Math.hypot(yx - w[0], yz - w[1]) < 0.36 && you.y < F + 0.35;
      this.bed.shape.filterMembershipMask = isOnEdge ? 0 : LAYER.world;
    }
    if (this.haunted && house.haunted) this.haunt(this.haunted, house.haunted, yx, yz, dt);
    if (this.fan) this.fan.rotation.y -= dt * 1.7;
    for (const p of this.patrons) {
      const isHere = (hour >= p.from && hour < p.to) || hour + 24 < p.to;
      const shows = isHere && p.figure.real?.isReady === true;
      if (p.figure.root.isEnabled() !== shows) p.figure.root.setEnabled(shows);
      if (!shows) continue;
      p.untilMove -= dt;
      if (p.untilMove <= 0 && p.does === "stands") {
        p.untilMove = 6 + Math.random() * 8;
        p.figure.play((["Stand", "Talk", "FoldArms", "Nod"] as const)[Math.floor(Math.random() * 4)]);
      }
      const hero = lit[0]?.at;
      if (hero && Math.hypot(hero.x - p.at.x, hero.z - p.at.z) < 24) p.figure.update(dt);
    }
  }

  /** A tuxedo in the shop window, previous owner unknown. It never moves. When you look. */
  private haunt(suit: Mesh, [x, z]: readonly [number, number], yx: number, yz: number, dt: number): void {
    const far = Math.hypot(yx - x, yz - z);
    const camera = this.scene.activeCamera;
    if (far > 11 || far < 0.6 || !camera) return;
    const [a, b] = toTown(this.house, [x, z]);
    const to = new Vector3(a, 1.2, b).subtractInPlace(camera.globalPosition).normalize();
    if (Vector3.Dot(to, camera.getForwardRay(1).direction) > 0.45) return; // in the picture, or nearly
    const wants = Math.atan2(-(yz - z), yx - x);
    const turn = Math.atan2(Math.sin(wants - suit.rotation.y), Math.cos(wants - suit.rotation.y));
    suit.rotation.y += Math.max(-3 * dt, Math.min(3 * dt, turn));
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
      for (const l of outdoors) l.excludedMeshes = without(l.excludedMeshes, had);
      for (const l of indoors) l.includedOnlyMeshes = without(l.includedOnlyMeshes, had);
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
