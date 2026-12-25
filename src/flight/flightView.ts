// ─────────────────────────────────────────────────────────────────────────────
// FLIGHT VIEW — shows a Dogfight: ships, shots, rocks, stars, bangs, and the camera.
//
// It lives in its own corner of the world, far from every planet, and is switched off
// when nobody is flying. It only reads the rules, it never changes them.
// ─────────────────────────────────────────────────────────────────────────────

import { SHIP } from "../config/flightData";
import { Color3, MeshBuilder, Quaternion, StandardMaterial, TransformNode, UniversalCamera, Vector3, type AbstractMesh, type InstancedMesh, type Mesh, type Scene } from "../core/babylon";
import { clamp, lerp } from "../core/math";
import type { Effects } from "../fx/effects";
import { buildSpace } from "../world/shipInterior";
import { random } from "../world/place";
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
  private space: ReturnType<typeof buildSpace>;
  private bank = 0;
  private spin = 0;
  private shake = 0;
  private time = 0;
  private camAt = new Vector3();
  private fresh = true;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private readonly scene: Scene, private readonly camera: UniversalCamera, private readonly fx: Effects, glow: { addExcludedMesh(m: Mesh): void }) {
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
    this.space = buildSpace(scene, ORIGIN.add(new Vector3(380, -330, 900)), 3.4);
    for (const m of this.space.all) glow.addExcludedMesh(m);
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
    for (const [name, meshes] of Object.entries(this.space.planets) as [string, Mesh[]][]) for (const m of meshes) m.setEnabled(name === planet);
    const mat = new StandardMaterial("asteroid", this.scene);
    mat.diffuseColor = new Color3(0.42, 0.36, 0.4);
    mat.specularColor = Color3.Black();
    mat.emissiveColor = new Color3(0.07, 0.06, 0.09);
    mat.fogEnabled = false;
    d.rocks.forEach((r, i) => {
      const m = MeshBuilder.CreateIcoSphere("asteroid", { radius: r.radius, subdivisions: 2, flat: true }, this.scene);
      const p = m.getVerticesData("position") as Float32Array;
      for (let k = 0; k < p.length; k += 3) {
        const [x, y, z] = [p[k] / r.radius, p[k + 1] / r.radius, p[k + 2] / r.radius];
        const bump = 0.93 + 0.12 * Math.sin(x * 5 + i) + 0.1 * Math.sin(z * 6 + i * 2.1) + 0.08 * Math.sin(y * 8 + i * 3.3);
        p[k] *= bump;
        p[k + 1] *= bump * 0.86;
        p[k + 2] *= bump;
      }
      m.setVerticesData("position", p);
      m.convertToFlatShadedMesh();
      m.material = mat;
      m.isPickable = false;
      m.metadata = { dark: true };
      m.parent = this.root;
      m.position.set(r.at.x, r.at.y, r.at.z);
      m.rotation.set(0, i, 0);
      this.rocks.push(m);
    });
  }

  clear(): void {
    for (const f of this.foes.values()) f.root.dispose();
    this.foes.clear();
    this.rocks[0]?.material?.dispose();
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
    this.fx.blast(p, radius * 2.2, FIRE);
    this.fx.blast(p, radius * 1.3, WHITE);
    this.fx.burst(p, FIRE, radius > 8 ? 40 : 12, 16 + radius * 3, 5 + radius);
    this.fx.burst(p, PAPER, radius > 8 ? 40 : 14, 10 + radius * 2, 6 + radius); // it was only paper
  }

  spark(at: V, mine: boolean): void {
    this.fx.burst(this.inWorld(at), mine ? BLUE : FIRE, 3, 14, 4);
  }

  trash(at: V, radius: number): void {
    this.fx.blast(this.inWorld(at), radius, new Color3(0.6, 0.85, 0.4));
    this.fx.burst(this.inWorld(at), PAPER, 40, 60, 8);
  }

  addShake(n: number): void {
    this.shake = Math.min(1, Math.max(this.shake, n));
  }

  /** @param yaw,pitch where the player looks */
  draw(d: Dogfight, yaw: number, pitch: number, slide: number, dt: number): void {
    this.time += dt;
    const { ship } = d;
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
        this.foes.set(f.id, m);
      }
      this.place(m, f);
    }
    for (const [id, m] of this.foes) {
      if (seen.has(id)) continue;
      m.root.dispose();
      this.foes.delete(id);
    }
    this.points(this.bolts.mine, this.bolt.mine, d.shots.filter((x) => x.mine).map((x) => [x.at, x.move]));
    this.points(this.bolts.theirs, this.bolt.theirs, d.shots.filter((x) => !x.mine).map((x) => [x.at, x.move]));
    this.points(this.bolts.junk, this.bolt.junk, d.junk.map((x) => [x.at, { x: Math.sin(this.time * 9), y: Math.cos(this.time * 7), z: x.facing.z }]));

    // Dust gives a feeling of speed: a box of it travels with you, and whatever leaves on one side comes back on the other.
    const wrap = (v: number, c: number) => c + (((v - c) % DUST_BOX) + DUST_BOX * 1.5) % DUST_BOX - DUST_BOX / 2;
    const long = 1 + pace * (ship.isBoosting ? 9 : 2.4);
    const along = facing(ship.move, 0);
    for (const p of this.dust) {
      p.position.set(wrap(p.position.x, ship.at.x), wrap(p.position.y, ship.at.y), wrap(p.position.z, ship.at.z));
      p.rotationQuaternion = along;
      p.scaling.z = long;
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
    if (dt > 0) for (const r of this.rocks) r.rotation.y += dt * 0.02;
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
