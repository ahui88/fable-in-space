// ─────────────────────────────────────────────────────────────────────────────
// FLIGHT VIEW — shows a Dogfight: ships, shots, rocks, stars, bangs, and the camera.
//
// It lives in its own corner of the world, far from every planet, and is switched off
// when nobody is flying. It only reads the rules, it never changes them.
// ─────────────────────────────────────────────────────────────────────────────

import { SHIP } from "../config/flightData";
import { Color3, MeshBuilder, Quaternion, StandardMaterial, TransformNode, UniversalCamera, Vector3, type AbstractMesh, type InstancedMesh, type Mesh, type Scene } from "../core/babylon";
import type { PBRMaterial } from "../core/babylonModels";
import { clamp, lerp } from "../core/math";
import type { Effects } from "../fx/effects";
import { ROCKS } from "../config/spaceData";
import { realLook } from "../real/look";
import { asteroid, Bangs, gas, shotShape } from "../real/space";
import { Space } from "../world/space";
import { random, type Lighting } from "../world/place";
import { rockMesh } from "../world/levelKit";
import { surface, tint } from "../look/surface";
import { CraftModels, type CraftModel } from "./craftModels";
import type { Dogfight, Foe } from "./dogfight";
import { heading, type V } from "./vec";

const ORIGIN = new Vector3(0, 6000, 0);
const DUST = 90;
const DUST_BOX = 130;
const FIRE = new Color3(1, 0.62, 0.25), WHITE = new Color3(1, 0.93, 0.75), BLUE = new Color3(0.45, 0.85, 1), PAPER = new Color3(0.96, 0.92, 0.84);

export class FlightView {
  private root: TransformNode;
  private models: CraftModels;
  private ship: CraftModel;
  private bubble: Mesh;
  private foes = new Map<number, CraftModel>();
  private rocks: Mesh[] = [];
  private bolt: { mine: Mesh; theirs: Mesh; junk: Mesh };
  private bolts: { mine: InstancedMesh[]; theirs: InstancedMesh[]; junk: InstancedMesh[] } = { mine: [], theirs: [], junk: [] };
  private dust: InstancedMesh[] = [];
  private space: Space;
  /** Lifelike, for this flight. */
  private isReal = false;
  private readonly boulders: Mesh[] = [];
  private readonly scraps: { mesh: InstancedMesh; move: Vector3; turn: Vector3; left: number }[] = [];
  private readonly scrap: Mesh;
  private readonly bangs: Bangs;
  private readonly lifelike: { mine: Mesh; theirs: Mesh };
  private bank = 0;
  private spin = 0;
  private stone: PBRMaterial;
  private readonly boulder: PBRMaterial;
  private shake = 0;
  private time = 0;
  private camAt = new Vector3();
  private fresh = true;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private readonly scene: Scene, private readonly camera: UniversalCamera, private readonly fx: Effects, private readonly lighting: Lighting) {
    this.stone = surface("asteroid", scene, { kind: "rock", scale: 0.22 });
    this.boulder = surface("boulder", scene, { kind: "rock", scale: 11, own: { wear: 0, dirt: 0.25, shine: 0 } });
    this.root = new TransformNode("flight", scene);
    this.root.position.copyFrom(ORIGIN);
    this.models = new CraftModels(scene);
    this.ship = this.models.create("ship");
    this.ship.root.parent = this.root;
    this.bubble = MeshBuilder.CreateSphere("shield", { diameter: 13, segments: 16 }, scene);
    const b = new StandardMaterial("shield", scene);
    b.disableLighting = true;
    b.emissiveColor = new Color3(0.35, 0.75, 1);
    b.alpha = 0.22;
    b.fogEnabled = false;
    this.bubble.material = b;
    this.bubble.parent = this.ship.root;
    this.bubble.isPickable = false;
    const bolt = (name: string, size: [number, number, number], color: string) => {
      const m = MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene);
      m.material = this.models.lamp(color);
      m.isPickable = false;
      m.isVisible = false;
      m.parent = this.root;
      return m;
    };
    this.bolt = { mine: bolt("my shot", [0.32, 0.32, 7], "#8ff0ff"), theirs: bolt("their shot", [0.7, 0.7, 5], "#ff5a3a"), junk: bolt("junk", [1.6, 1.6, 1.6], "#ffd166") };
    const speck = bolt("dust", [0.09, 0.09, 1], "#c8d4ff");
    for (let i = 0; i < DUST; i++) {
      const d = speck.createInstance("dust");
      d.parent = this.root;
      d.isPickable = false;
      this.dust.push(d);
    }
    const rand = random(77);
    this.dust.forEach((d) => d.position.set(rand() * DUST_BOX, rand() * DUST_BOX, rand() * DUST_BOX));
    this.space = new Space(scene, lighting, ORIGIN.add(new Vector3(380, -330, 900)), 3.4);
    for (const m of this.space.all) lighting.glow.addExcludedMesh(m);
    const shot = (name: string, kind: "mine" | "theirs", radius: number, length: number) => {
      const m = shotShape(scene, name, radius, length);
      m.material = gas(scene, kind, false);
      m.isVisible = false;
      m.parent = this.root;
      lighting.glow.addExcludedMesh(m);
      return m;
    };
    this.lifelike = { mine: shot("my bolt", "mine", 0.34, 9), theirs: shot("their bolt", "theirs", 0.62, 6) };
    this.bangs = new Bangs(scene, this.root);
    for (const m of this.bangs.meshes) lighting.glow.addExcludedMesh(m);
    // It was only paper
    this.scrap = MeshBuilder.CreatePlane("scrap", { width: 0.9, height: 1.25, sideOrientation: 2 }, scene);
    const sheet = new StandardMaterial("scrap", scene);
    sheet.diffuseColor = new Color3(0.9, 0.85, 0.74);
    sheet.specularColor = Color3.Black();
    sheet.backFaceCulling = false;
    sheet.fogEnabled = false;
    this.scrap.material = sheet;
    this.scrap.isVisible = false;
    this.scrap.isPickable = false;
    this.scrap.parent = this.root;
    this.setVisible(false);
  }

  setVisible(on: boolean): void {
    this.root.setEnabled(on);
    for (const m of this.space.all) m.setEnabled(on);
    this.fresh = true;
  }

  /** @param planet which one hangs in the background */
  begin(d: Dogfight, planet: string): void {
    this.clear();
    this.setVisible(true);
    this.isReal = realLook.on;
    this.models.isReal = this.isReal;
    this.ship.root.dispose();
    this.bubble.parent = null;
    this.ship = this.models.create("ship");
    this.ship.root.parent = this.root;
    this.bubble.parent = this.ship.root;
    this.castShadows(this.ship);
    for (const [name, meshes] of Object.entries(this.space.planets) as [string, Mesh[]][]) for (const m of meshes) m.setEnabled(name === planet);
    if (this.isReal) return this.placeBoulders(d);
    d.rocks.forEach((r, i) => {
      const m = rockMesh(this.scene, [r.radius * 2, r.radius * 1.8, r.radius * 2], i * 3.7, 10, 0);
      tint(m, ["#8c7a76", "#7a6f7c", "#94806a"][i % 3], "rock");
      m.material = this.stone;
      m.isPickable = false;
      m.metadata = { dark: true };
      m.applyFog = false;
      m.parent = this.root;
      m.position.set(r.at.x, r.at.y, r.at.z);
      m.rotation.set(0, i, 0);
      this.rocks.push(m);
    });
  }

  /** A few shapes, each used many times: turned and stretched, nobody can tell. */
  private placeBoulders(d: Dogfight): void {
    const shapes = this.boulders;
    for (let i = shapes.length; i < ROCKS.shapes; i++) {
      const m = asteroid(this.scene, i + 1, ROCKS.detail.full);
      m.material = this.boulder;
      m.isVisible = false;
      m.parent = this.root;
      shapes.push(m);
    }
    d.rocks.forEach((r, i) => {
      const m = shapes[i % shapes.length].clone(`asteroid ${i}`, this.root) as Mesh;
      m.isVisible = true;
      m.scaling.set(r.radius, r.radius * 0.86, r.radius * 0.94);
      m.position.set(r.at.x, r.at.y, r.at.z);
      m.rotation.set(i * 1.9, i * 0.7, i * 2.6);
      this.rocks.push(m);
    });
  }

  private castShadows(m: CraftModel): void {
    if (!this.isReal) return;
    for (const x of m.meshes) {
      this.lighting.shadows.addShadowCaster(x, false);
      x.receiveShadows = true;
    }
  }

  clear(): void {
    for (const s of this.scraps.splice(0)) s.mesh.dispose();
    for (const f of this.foes.values()) f.root.dispose();
    this.foes.clear();
    for (const r of this.rocks) r.dispose();
    this.rocks = [];
    for (const list of Object.values(this.bolts)) for (const b of list.splice(0)) b.dispose();
  }

  /** Where something in the fight is in the real scene. */
  inWorld(at: V): Vector3 {
    return new Vector3(at.x + ORIGIN.x, at.y + ORIGIN.y, at.z + ORIGIN.z);
  }

  boom(at: V, radius: number): void {
    const p = this.inWorld(at);
    if (this.isReal) {
      this.bangs.add(at.x, at.y, at.z, radius * 1.6);
      for (let i = 0; i < (radius > 8 ? 5 : 1); i++) this.bangs.add(at.x + (Math.random() - 0.5) * radius * 1.6, at.y + (Math.random() - 0.5) * radius * 1.6, at.z + (Math.random() - 0.5) * radius, radius * (0.7 + Math.random() * 0.6));
      this.fx.burst(p, FIRE, radius > 8 ? 30 : 10, 22 + radius * 4, 3 + radius * 0.4);
      return this.tear(at, radius);
    }
    this.fx.blast(p, radius * 2.2, FIRE);
    this.fx.blast(p, radius * 1.3, WHITE);
    this.fx.burst(p, FIRE, radius > 8 ? 40 : 12, 16 + radius * 3, 5 + radius);
    this.fx.burst(p, PAPER, radius > 8 ? 40 : 14, 10 + radius * 2, 6 + radius); // it was only paper
  }

  /** Sheets of paper, turning in the sun. */
  private tear(at: V, radius: number): void {
    const any = (n: number) => (Math.random() * 2 - 1) * n;
    for (let i = 0; i < (radius > 8 ? 110 : 34) && this.scraps.length < 260; i++) {
      const mesh = this.scrap.createInstance("scrap");
      mesh.parent = this.root;
      mesh.isPickable = false;
      mesh.position.set(at.x + any(radius * 0.5), at.y + any(radius * 0.5), at.z + any(radius * 0.5));
      mesh.rotation.set(any(3), any(3), any(3));
      mesh.scaling.setAll(0.5 + Math.random() * (radius > 8 ? 1.6 : 0.7));
      const way = new Vector3(any(1), any(1), any(1)).normalize().scale((3 + Math.random() * 15) * (1 + radius * 0.06));
      this.scraps.push({ mesh, move: way, turn: new Vector3(any(5), any(5), any(5)), left: 4 + Math.random() * 5 });
    }
  }
  private drift(dt: number): void {
    for (let i = this.scraps.length - 1; i >= 0; i--) {
      const s = this.scraps[i];
      s.left -= dt;
      if (s.left <= 0) {
        s.mesh.dispose();
        this.scraps.splice(i, 1);
        continue;
      }
      s.mesh.position.addInPlace(s.move.scale(dt));
      s.mesh.rotation.addInPlace(s.turn.scale(dt));
      if (s.left < 0.5) s.mesh.scaling.scaleInPlace(Math.max(0.01, 1 - dt * 5)); // nothing to burn with, so they just get smaller
    }
  }

  spark(at: V, mine: boolean): void {
    this.fx.burst(this.inWorld(at), mine ? BLUE : FIRE, 3, 14, 4);
  }

  trash(at: V, radius: number): void {
    if (this.isReal) return this.tear(at, 10);
    this.fx.blast(this.inWorld(at), radius, new Color3(0.6, 0.85, 0.4));
    this.fx.burst(this.inWorld(at), PAPER, 40, 60, 8);
  }

  addShake(n: number): void {
    this.shake = Math.min(1, Math.max(this.shake, n));
  }

  /** @param yaw,pitch where the player looks */
  draw(d: Dogfight, yaw: number, pitch: number, slide: number, dt: number): void {
    this.time += dt;
    this.space.update(this.time);
    this.drift(dt);
    this.bangs.update(dt);
    const { ship } = d;
    if (this.isReal) this.lighting.follow(this.inWorld(ship.at));
    const s = this.ship.root;
    const look = heading(yaw, pitch);
    s.position.set(ship.at.x, ship.at.y, ship.at.z);
    // Leans into turns, like something with wings would.
    const turn = Math.atan2(look.x, look.z) - Math.atan2(ship.facing.x, ship.facing.z);
    const goal = clamp(-Math.atan2(Math.sin(turn), Math.cos(turn)) * 1.5 - slide * 0.35, -1.1, 1.1);
    this.bank += (goal - this.bank) * (1 - Math.exp(-6 * dt));
    this.spin = ship.rolling > 0 ? (1 - ship.rolling / SHIP.roll.time) * Math.PI * 2 * -ship.rollSide : 0;
    s.rotationQuaternion = facing(ship.facing, this.bank + this.spin);
    const pace = ship.speed / d.stats.speed;
    for (const f of this.ship.flames) stretch(f, (ship.isBoosting ? 5 : 2.2) * pace * (0.85 + 0.3 * Math.random()));
    this.bubble.visibility = clamp(1 - ship.sinceHit * 2.2, 0, 1) * (ship.shield > 0 ? 1 : 0.15);
    this.bubble.setEnabled(this.bubble.visibility > 0.02);

    const seen = new Set<number>();
    for (const f of d.foes) {
      seen.add(f.id);
      let m = this.foes.get(f.id);
      if (!m) {
        m = this.models.create(f.kind);
        m.root.parent = this.root;
        this.castShadows(m);
        this.foes.set(f.id, m);
      }
      this.place(m, f);
    }
    for (const [id, m] of this.foes) {
      if (seen.has(id)) continue;
      m.root.dispose();
      this.foes.delete(id);
    }
    const shots = this.isReal ? this.lifelike : this.bolt;
    this.points(this.bolts.mine, shots.mine, d.shots.filter((x) => x.mine).map((x) => [x.at, x.move]));
    this.points(this.bolts.theirs, shots.theirs, d.shots.filter((x) => !x.mine).map((x) => [x.at, x.move]));
    this.points(this.bolts.junk, this.bolt.junk, d.junk.map((x) => [x.at, { x: Math.sin(this.time * 9), y: Math.cos(this.time * 7), z: x.facing.z }]));

    // Dust gives a feeling of speed: a box of it travels with you, and whatever leaves on one side comes back on the other.
    const wrap = (v: number, c: number) => c + (((v - c) % DUST_BOX) + DUST_BOX * 1.5) % DUST_BOX - DUST_BOX / 2;
    const long = (1 + pace * (ship.isBoosting ? 9 : 2.4)) * (this.isReal ? 0.7 : 1);
    const along = facing(ship.move, 0);
    for (const p of this.dust) {
      p.position.set(wrap(p.position.x, ship.at.x), wrap(p.position.y, ship.at.y), wrap(p.position.z, ship.at.z));
      p.rotationQuaternion = along;
      p.scaling.set(this.isReal ? 0.4 : 1, this.isReal ? 0.4 : 1, long);
    }

    const boost = ship.isBoosting ? 1 : 0;
    const back = this.inWorld(ship.at).add(new Vector3(look.x, look.y, look.z).scale(-25 - boost * 4)).add(new Vector3(0, 8.2, 0));
    if (this.fresh) this.camAt.copyFrom(back);
    this.fresh = false;
    Vector3.LerpToRef(this.camAt, back, 1 - Math.exp(-14 * dt), this.camAt);
    // Never farther behind than this, however fast we go.
    const lag = this.camAt.subtract(back);
    if (lag.length() > 4) this.camAt.copyFrom(back.add(lag.normalize().scale(4)));
    this.shake = Math.max(0, this.shake - dt * 2);
    const w = this.calm.matches ? 0 : this.shake ** 2 * 0.05;
    this.camera.position.copyFrom(this.camAt);
    const v = heading(yaw + Math.sin(this.time * 71) * w, pitch + Math.sin(this.time * 89) * w);
    this.camera.setTarget(this.camAt.add(new Vector3(v.x, v.y, v.z).scale(100)));
    const shape = this.scene.getEngine().getAspectRatio(this.camera);
    const fov = lerp(this.camera.fov, 0.95 + boost * 0.18, 1 - Math.exp(-5 * dt));
    this.camera.fov = shape < 1 ? Math.max(fov, 1.25) : fov;
    if (dt > 0) this.rocks.forEach((r, i) => (r.rotation.y += dt * (this.isReal ? 0.05 * Math.sin(i * 2.3) : 0.02)));
  }

  private place(m: CraftModel, f: Foe): void {
    m.root.position.set(f.at.x, f.at.y, f.at.z);
    const wobble = f.kind === "notice" ? Math.sin(this.time * 7 + f.id) * 0.5 : f.kind === "reminder" ? Math.sin(this.time * 1.6 + f.id) * 0.5 : 0;
    m.root.rotationQuaternion = facing(f.facing, wobble);
    for (const x of m.flames) stretch(x, 2 + Math.random());
    // A short flinch says: that one counted.
    m.root.scaling.setAll(f.sinceHit < 0.09 ? 1.08 : 1);
  }

  private points(list: InstancedMesh[], pattern: Mesh, at: [V, V][]): void {
    while (list.length < at.length) {
      const m = pattern.createInstance(pattern.name);
      m.parent = this.root;
      m.isPickable = false;
      list.push(m);
    }
    list.forEach((m: AbstractMesh, i) => {
      m.setEnabled(i < at.length);
      if (i >= at.length) return;
      const [p, move] = at[i];
      m.position.set(p.x, p.y, p.z);
      m.rotationQuaternion = facing(move, 0);
    });
  }
}

/** Looking along a direction, leaning this much. */
function facing(d: V, roll: number): Quaternion {
  return Quaternion.RotationYawPitchRoll(Math.atan2(d.x, d.z), -Math.atan2(d.y, Math.hypot(d.x, d.z)), roll);
}

/** Longer flames, still starting at the engine. */
function stretch(f: Mesh, length: number): void {
  const was = f.scaling.y;
  f.scaling.y = length;
  f.position.z -= (length - was) / 2;
}
