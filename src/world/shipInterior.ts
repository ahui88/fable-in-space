// ─────────────────────────────────────────────────────────────────────────────
// THE SECOND NOTICE — home, on two levels.
//
//   The hold      z -10 .. 0.5   where you come in: cargo, training corner, workbench, stairs
//   Below         z 0.5 .. 9.2   under the balcony: Nan's galley, the table, the bunks
//   Above         z 0.5 .. 13.4  the balcony: lounge, trophies, mirror, and the cockpit in front
//
// Bigger inside than outside. Nan says that's the only thing you've ever got for free.
// Numbers are meters, relative to the middle of the room.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, DynamicTexture, Mesh, MeshBuilder, PointLight, StandardMaterial, Vector3, type AbstractMesh, type Scene } from "../core/babylon";
import { film, Planet, Sky, type PlanetLook } from "../look/skies";
import { sharedSurface } from "../look/surface";
import type { Lighting, Place } from "./place";
import * as F from "./shipFurniture";
import { bulkhead, C, deck, EDGE, hull, NOTE, pipes, ShipKit, UPPER, WARN, type Lamp } from "./shipKit";

const ORIGIN = new Vector3(600, 0, 0);
/** Half the width, the height, the round of the corners, and both ends. */
const W = 5.2, H = 6.5, ROUND = 1.7, BACK = -10, FRONT = 13.4;
/** The wall behind the bunks. */
const PARTITION = 9.2;
const WEST = -Math.PI / 2, EAST = Math.PI / 2;
const STAIRS = { x: -4.35, width: 1.3, from: -3.76, to: 0.4 };

export function buildShipInterior(scene: Scene, lighting: Lighting): Place {
  const { shadows, glow } = lighting;
  const kit = new ShipKit(scene, shadows);
  kit.at(ORIGIN.x, 0, ORIGIN.z, 0, () => {
    buildHull(kit);
    buildStairs(kit);
    buildHold(kit);
    buildBelow(kit);
    buildAbove(kit);
    buildTrophies(kit);
    buildEvents(kit);
  });
  kit.finish();
  const candles = kit.lamps.find((l) => l.name === "candles") as Lamp;
  const still = kit.lightUp();
  // Four lamps, the sun, the sky, and sometimes candles.
  sharedSurface(scene, "world").maxSimultaneousLights = 7;
  const outside = buildSpace(scene, lighting);
  for (const m of outside.all) glow.addExcludedMesh(m);
  const lamps = new Lamps(scene, kit.lamps, [...still, ...outside.all]);
  const swing = kit.mover("crane"), dice = kit.mover("dice"), stars = kit.mover("little stars"), blink = [kit.mover("blink 0"), kit.mover("blink 1")];
  const steam = new Steam(scene, ORIGIN.add(new Vector3(4.55, 1.3, 2.95)));

  const place = (x: number, z: number, y = 0) => ORIGIN.add(new Vector3(x, y, z));
  const spot = (x: number, z: number, yaw: number, y = 0, sits = false) => ({ at: place(x, z, y), yaw, sits });
  const door = { at: place(0, -7.8, 1.2), yaw: 0 };
  const guest = spot(1.2, 6.2, 2.6, UPPER);
  let time = 0;
  return {
    id: "ship",
    air: {
      background: [0.01, 0.01, 0.03],
      fog: { density: 0, color: [0, 0, 0] },
      sky: { strength: 0.62, color: [1, 0.9, 0.8], ground: [0.5, 0.38, 0.32] },
      sun: { strength: 0.42, color: [1, 0.88, 0.72], direction: [0.18, -1, 0.22] },
      look: { mirror: 0.8 },
    },
    spawnPoint: door.at,
    shadows, glow, crates: [],
    halfSize: 0, enemySpawns: [],
    dummySpot: place(-3.0, -7.9),
    people: {
      nan: spot(3.35, 4.5, WEST),
      lou: spot(3.98, 3.07, -0.785, UPPER + 0.07, true),
      tilly: spot(-1.7, -4.6, WEST),
      pip: spot(1.7, 7.0, WEST),
      vesper: spot(2.7, 10.7, -2.4, UPPER),
      nessa: guest, doc: guest, ferris: guest,
    },
    usables: [
      { id: "outside", at: place(0, -9.6), reach: 2.1 },
      { id: "garage", at: place(-4.4, -5.6), reach: 1.7 },
      { id: "box", at: place(3.6, -0.6), reach: 2 },
      { id: "stove", at: place(4.3, 2.8), reach: 1.5 },
      { id: "bunk", at: place(-3.9, 7.5), reach: 1.6 },
      { id: "map", at: place(0, 9.9, UPPER), reach: 1.8 },
      { id: "seat", at: place(-0.95, 11.9, UPPER), reach: 1.4 },
      { id: "mirror", at: place(-4.7, 7.75, UPPER), reach: 1.8 },
    ],
    door, wake: door,
    seat: { at: place(-0.95, 12.45, UPPER + 1.0), yaw: 0 },
    bedside: { at: place(-2.3, 5.6, 1.2), yaw: 3 },
    dinner: { hero: { at: place(2.35, 9.1, UPPER + 1.2), yaw: EAST }, guest: spot(4.2, 9.1, WEST, UPPER), nan: spot(3.3, 10.5, Math.PI, UPPER) },
    holds: (p) => Math.abs(p.x - ORIGIN.x) < W + 0.6 && p.z > BACK - 0.5 && p.z < FRONT + 0.8 && p.y > -1 && p.y < H,
    digs: [],
    gateSpot: place(0, 0),
    isInYard: () => false,
    setGate: () => {},
    show: (group, visible) => {
      if (group in outside.planets) for (const m of outside.planets[group]) m.setEnabled(visible);
      else kit.show(group, visible);
      if (group === "dinner") lamps.lit(candles, visible);
    },
    update: (dt, hero) => {
      time += dt;
      for (const [ball] of Object.values(outside.planets)) ball.rotation.y = time * 0.012;
      lamps.update(dt, hero);
      steam.update(dt);
      swing.rotation.set(Math.sin(time * 0.7) * 0.022, Math.sin(time * 0.31) * 0.12, Math.sin(time * 0.83 + 1) * 0.028);
      dice.rotation.set(Math.sin(time * 1.3) * 0.05, 0, Math.sin(time * 1.1) * 0.07);
      stars.rotation.y = time * 0.25;
      blink.forEach((b, i) => b.setEnabled((time * 0.7 + i * 0.5) % 1 < 0.62));
    },
  };
}

/** Which lamps burn, how brightly, and what they do to people. */
class Lamps {
  /** People walk from lamp to lamp. Two lights of their own follow them, and copy the lamps nearest to the hero. */
  private readonly near: PointLight[];
  private mode = "";
  private readonly out = new Set<Lamp>();

  /** For lamps that only burn sometimes. */
  lit(lamp: Lamp, on: boolean): void {
    if (on) this.out.delete(lamp);
    else this.out.add(lamp);
    lamp.light.setEnabled(on);
    lamp.light.intensity = lamp.power;
  }

  constructor(scene: Scene, private readonly lamps: Lamp[], still: AbstractMesh[]) {
    this.near = [0, 1].map(() => {
      const l = new PointLight("near lamp", ORIGIN.clone(), scene);
      l.excludedMeshes = still;
      l.radius = 0.15;
      l.range = 9;
      l.intensity = 0;
      return l;
    });
  }

  update(dt: number, hero: Vector3): void {
    if (this.mode !== film.mode) this.choose(film.mode);
    const eyes = hero.add(new Vector3(0, 1.4, 0));
    // A floor in between counts as far away.
    const far = (l: Lamp) => Vector3.Distance(l.light.position, eyes) + (l.zone !== "hold" && (l.light.position.y > UPPER) !== hero.y > UPPER - 1 ? 9 : 0);
    const best = this.lamps.filter((l) => !this.out.has(l)).sort((a, b) => far(a) - far(b));
    const t = 1 - Math.exp(-5 * dt);
    this.near.forEach((l, i) => {
      const lamp = best[i];
      Vector3.LerpToRef(l.position, lamp.light.position, t, l.position);
      Color3.LerpToRef(l.diffuse, lamp.light.diffuse, t, l.diffuse);
      l.specular.copyFrom(l.diffuse).scaleToRef(0.4, l.specular);
      l.intensity += (lamp.power * 0.8 - l.intensity) * t;
    });
  }

  /** Phones: one lamp for each part of the ship, but a stronger one. */
  private choose(mode: string): void {
    this.mode = mode;
    const seen = new Set<string>();
    for (const l of this.lamps.filter((x) => x.name !== "candles").sort((a, b) => b.power * b.light.range - a.power * a.light.range)) {
      const isFirst = !seen.has(l.zone);
      seen.add(l.zone);
      l.light.setEnabled(mode !== "light" || isFirst);
      l.light.intensity = l.power * (mode === "light" ? 1.7 : 1);
    }
  }
}

/** Something is always on the stove. */
class Steam {
  private readonly puffs: Mesh[];
  private time = 0;

  constructor(scene: Scene, private readonly from: Vector3) {
    const soft = new DynamicTexture("steam", 64, scene, false);
    const ctx = soft.getContext() as CanvasRenderingContext2D;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    soft.update();
    soft.hasAlpha = true;
    const mat = new StandardMaterial("steam", scene);
    mat.diffuseTexture = soft;
    mat.useAlphaFromDiffuseTexture = true;
    mat.emissiveColor = new Color3(0.7, 0.62, 0.55);
    mat.disableLighting = true;
    this.puffs = Array.from({ length: 5 }, () => {
      const m = MeshBuilder.CreatePlane("steam", { size: 0.34 }, scene);
      m.material = mat;
      m.billboardMode = 7;
      m.isPickable = false;
      m.metadata = { dark: true };
      return m;
    });
  }

  update(dt: number): void {
    this.time += dt;
    this.puffs.forEach((m, i) => {
      const t = (this.time * 0.32 + i / this.puffs.length) % 1;
      m.position.set(this.from.x + Math.sin(i * 2.1 + t * 3) * 0.06, this.from.y + t * 0.75, this.from.z + Math.cos(i * 1.7 + t * 2) * 0.06);
      m.scaling.setAll(0.5 + t);
      m.visibility = Math.sin(t * Math.PI) * 0.4;
    });
  }
}

function buildHull(kit: ShipKit): void {
  kit.shell(() => {
    hull(kit, BACK, FRONT, W, H, ROUND, { seed: 5, lower: C.steel, sky: [1, 7] });
    bulkhead(kit, BACK, W, H, ROUND, 2.3, 2.5, "#b7ab92");
    bulkhead(kit, FRONT, W, H, ROUND, 8.4, 2.3, C.cream, UPPER + 1.95);
    // The skylight's frame
    for (const s of [-1, 1]) kit.r([0.16, 0.2, 6.2], [s * 3.5, H - 0.02, 4], C.orange, 0.05);
    for (const z of [1, 4, 7]) kit.r([7, 0.18, 0.14], [0, H, z], C.trim, 0.05, undefined, "metal");
  });
  // Floors. The upper one is Nan's ceiling.
  deck(kit, BACK, EDGE, W, 0, "#4f4d50", true);
  deck(kit, EDGE, PARTITION, W, 0, "#6a5444");
  kit.shell(() => {
    deck(kit, EDGE, FRONT, W, UPPER, "#6a5444");
    kit.box([2 * W, 0.08, PARTITION - EDGE], [0, UPPER - 0.17, (EDGE + PARTITION) / 2], C.light);
  });
  kit.solid([2 * W, 0.3, FRONT - EDGE], [0, UPPER - 0.15, (EDGE + FRONT) / 2]);
  // What you can't walk through. Thick: thin walls can be squeezed through.
  for (const s of [-1, 1]) {
    kit.solid([3, H + 2, 28], [s * (W + 1.46), H / 2, 2]);
    kit.solid([0.6, 3.2, 28], [s * (W - 0.42), H - 0.42, 2], [0, 0, s * (Math.PI / 4)]);
    // The orange line goes on upstairs.
    kit.r([0.1, 0.12, FRONT - EDGE - 0.1], [s * (W - 0.05), UPPER + 1.13, (EDGE + FRONT) / 2], C.orange, 0.03);
    kit.r([0.07, 1.05, FRONT - EDGE - 0.1], [s * (W - 0.06), UPPER + 0.55, (EDGE + FRONT) / 2], C.teal, 0.03, undefined, "paint");
  }
  kit.solid([14, 3, 30], [0, H + 1.45, 2]);
  kit.solid([14, H + 2, 3], [0, H / 2, BACK - 1.4]);
  kit.solid([14, H + 2, 3], [0, H / 2, FRONT + 1.4]);
  // The wall behind the bunks
  kit.r([2 * W, UPPER - 0.25, 0.2], [0, UPPER / 2 - 0.12, PARTITION + 0.1], C.cream, 0.02, undefined, "paint");
  kit.r([2 * W, 1, 0.08], [0, 0.5, PARTITION - 0.04], C.plum, 0.03, undefined, "paint");
  kit.r([2 * W, 0.14, 0.1], [0, 1.07, PARTITION - 0.04], C.orange, 0.03, undefined, "paint");
  kit.solid([2 * W, UPPER, 3], [0, UPPER / 2 - 0.1, PARTITION + 1.48]);
  F.door(kit, BACK + 0.05);
}

function buildStairs(kit: ShipKit): void {
  const { x, width, from, to } = STAIRS;
  const n = 13, run = to - from, [left, right] = [x - width / 2 - 0.02, x + width / 2 + 0.02];
  for (let i = 0; i < n; i++) kit.r([width, 0.09, run / n + 0.06], [x, ((i + 1) * UPPER) / n - 0.05, from + ((i + 0.5) * run) / n], C.steel, 0.03, undefined, "metal");
  for (const side of [left, right]) kit.hose([[side, 0.05, from - 0.05], [side, UPPER, to + 0.05]], 0.06, C.orange, "metal");
  kit.hose([[right, 0, from - 0.05], [right, 1, from - 0.05], [right, UPPER + 1, EDGE]], 0.035, C.brass, "metal");
  for (const t of [0.33, 0.66]) kit.hose([[right, t * UPPER, from + t * run], [right, t * UPPER + 1, from + t * run]], 0.025, C.brass, "metal");
  // A ramp under the steps: feet glide up it.
  const slope = Math.atan2(UPPER, run), long = Math.hypot(UPPER, run) + 0.3, thick = 0.4;
  kit.solid([width + 0.1, thick, long], [x, UPPER / 2 - (thick / 2) * Math.cos(slope), (from + to) / 2 + (thick / 2) * Math.sin(slope)], [-slope, 0, 0]);
  // Under it: cupboards. The side of the stairs is closed, up to the handrail.
  kit.low([0.12, UPPER + 1.1, run], [right + 0.03, UPPER / 2 + 0.5, (from + to) / 2]);
  for (const [z, h] of [[-0.75, 1.75], [-1.75, 1.0]] as const) {
    kit.r([width - 0.1, h, 0.96], [x, h / 2, z], C.teal, 0.05, undefined, "paint");
    kit.r([0.04, h - 0.16, 0.8], [right - 0.06, h / 2, z], C.tealL, 0.03, undefined, "paint");
    kit.hose([[right, h / 2 + 0.1, z - 0.28], [right, h / 2 - 0.1, z - 0.28]], 0.016, C.brass, "metal");
  }
  kit.r([width, UPPER - 0.25, 0.1], [x, UPPER / 2 - 0.12, EDGE - 0.02], C.cream, 0.03);
  kit.low([width + 0.1, UPPER - 0.3, 0.3], [x, UPPER / 2 - 0.15, EDGE - 0.02]);
  // The balcony's edge, and its rail
  kit.r([2 * W, 0.4, 0.3], [0, UPPER - 0.22, EDGE], C.orange, 0.06);
  for (const y of [0.5, 1]) kit.hose([[right, UPPER + y, EDGE], [W, UPPER + y, EDGE]], y === 1 ? 0.04 : 0.025, C.brass, "metal");
  for (let post = right; post < W; post += 1.27) kit.hose([[post, UPPER, EDGE], [post, UPPER + 1, EDGE]], 0.03, C.brass, "metal");
  kit.low([W - right, 1.1, 0.14], [(right + W) / 2, UPPER + 0.55, EDGE]);
  kit.sign("NO JUMPING. AGAIN", 1.7, 0.3, [0.6, UPPER - 0.2, EDGE - 0.2], WARN);
}

function buildHold(kit: ShipKit): void {
  kit.at(W - 0.15, 0, -7.2, EAST, () => F.cargo(kit));
  kit.at(W - 0.15, 0, -3.6, EAST, () => F.cargo(kit));
  for (const z of [-7.2, -3.6]) kit.low([1.75, 1.7, 3.1], [W - 0.85, 0.85, z]);
  kit.at(-W + 0.1, 0, -5.6, WEST, () => F.bench(kit));
  kit.low([0.85, 1, 2.3], [-W + 0.5, 0.5, -5.6]);
  kit.at(-3, 0, -7.9, 0, () => F.trainingMat(kit));
  kit.sign("TRAINING. HE HAD IT COMING", 1.9, 0.28, [-W + 0.15, 2.45, -8.2], NOTE, [0, WEST, 0]);
  kit.sign("DAYS SINCE LAST EXPLOSION: 3", 1.9, 0.36, [W - 0.15, 2.7, -5.4], WARN, [0, EAST, 0]);
  pipes(kit, BACK + 0.1, EDGE - 0.2, W, 3.6);
  // Up on a hook, since nobody remembers how it comes down
  kit.moving("crane", [2.7, H - 0.2, -5], () => {
    kit.hose([[2.7, H - 0.2, -5], [2.7, 4.12, -5]], 0.03, C.dark, "metal");
    F.crate(kit, 2.7, 3.2, -5, 1.05, 0.4, C.orange);
    kit.ring(0.3, 0.06, [2.7, 4.07, -5], C.steel, [Math.PI / 2, 0, 0]);
  });
  kit.r([0.3, 0.24, 2.2], [2.7, H - 0.14, -5], C.trim, 0.05, undefined, "metal");
  F.dogbed(kit, -2.3, -1.1);
  // Where the day's box goes
  kit.at(3.6, 0, -0.6, 0, () => {
    kit.r([1.3, 0.1, 0.8], [0, 0.62, 0], C.woodL, 0.03, undefined, "wood");
    for (const s of [-1, 1]) kit.r([0.12, 0.58, 0.7], [s * 0.5, 0.29, 0], C.steel, 0.03, undefined, "metal");
    kit.low([1.3, 0.9, 0.8], [0, 0.45, 0]);
    kit.sign("TODAY'S PROBLEM", 0.9, 0.16, [0, 0.4, -0.42], NOTE);
    kit.only("box", () => {
      kit.r([0.6, 0.46, 0.46], [-0.1, 0.9, 0], "#b98a5a", 0.03, [0, 0.3, 0]);
      kit.r([0.62, 0.05, 0.12], [-0.1, 1.12, 0], "#e8dcc2", 0.02, [0, 0.3, 0]);
      kit.sign("FRAGILE-ISH", 0.4, 0.12, [-0.17, 0.9, -0.25], NOTE, [0, 0.3, 0]);
    });
  });
  for (const [x, z] of [[-3, -7], [3, -5]]) {
    kit.lamp([x, 4.4, z], x < 0 ? "#ffe3b8" : "#ffc68a", 1.8, 10);
    F.pendant(kit, x, 4.5, z, H - 0.1, C.mustard, 1.5);
  }
}

function buildBelow(kit: ShipKit): void {
  kit.at(W - 0.12, 0, 3.5, EAST, () => F.galley(kit, 3.6));
  kit.low([0.85, 1, 3.6], [W - 0.52, 0.5, 3.5]);
  kit.solid([0.85, 1.9, 0.95], [W - 0.52, 0.95, 5.82]);
  kit.at(-W + 0.25, 0, 3.1, WEST, () => F.booth(kit, 1.55));
  F.boothSolids(kit, -W + 0.25, 0, 3.1, WEST, 1.55);
  F.pendant(kit, -3.35, 1.9, 3.1, UPPER - 0.2, C.orange, 1.2);
  kit.lamp([-3.35, 1.8, 3.1], "#ffc27a", 1.2, 7);
  F.rug(kit, 0.3, 3.4, 1.6, C.red);
  // Bunks. The left ones are yours; the top one is where you keep the things that fall off it.
  kit.at(-W + 0.1, 0, 7.6, WEST, () => F.bunks(kit, "#3f6f80", C.rust));
  kit.at(W - 0.1, 0, 7.9, EAST, () => F.bunks(kit, C.plum, C.mustard, 2.1));
  kit.solid([1.3, 2.8, 2.7], [-W + 0.7, 1.4, 7.6]);
  kit.solid([1.3, 2.8, 2.5], [W - 0.7, 1.4, 7.9]);
  kit.lamp([0, 2.3, 7.4], "#ffa65a", 0.8, 6);
  F.pendant(kit, 0, 2.3, 7.4, UPPER - 0.2, C.teal, 0.9);
  kit.at(0, 0, PARTITION - 0.08, 0, () => F.bookcase(kit, 2));
  kit.solid([2.1, 2.1, 0.5], [0, 1.05, PARTITION - 0.25]);
  kit.sign("QUIET HOURS:\nALL OF THEM", 1.1, 0.5, [-2.3, 2.0, PARTITION - 0.1], NOTE);
  kit.sign("VISIT\nOVERTIME", 0.9, 0.5, [2.3, 2.0, PARTITION - 0.1], { ink: "#f4ecd8", paper: C.rust });
  F.bulbs(kit, [-W, 2.75, 1], [W, 2.75, 1], 18, 0.2);
  F.plant(kit, -4.5, 0, 5.4, 1.4, C.teal);
  kit.box([0.26, 0.2, PARTITION - EDGE], [2.2, UPPER - 0.27, (EDGE + PARTITION) / 2], C.trim);
  kit.box([0.26, 0.2, PARTITION - EDGE], [-1.6, UPPER - 0.27, (EDGE + PARTITION) / 2], C.trim);
}

function buildAbove(kit: ShipKit): void {
  const y = UPPER;
  // Lounge
  kit.at(W - 0.2, y, 3.6, EAST, () => F.booth(kit, 1.5, C.teal));
  F.boothSolids(kit, W - 0.2, y, 3.6, EAST, 1.5);
  F.pendant(kit, 3.45, y + 2.25, 3.6, H - 0.05, C.mustard, 1.2);
  kit.lamp([3.4, y + 2.15, 3.6], "#ffc88a", 1.0, 8);
  kit.at(0, y, 0, 0, () => {
    F.rug(kit, 0.1, 3.7, 1.7, C.plum);
    F.runner(kit, 0, 6.2, 8.9, 1.6);
    F.beanbag(kit, -1.2, 2.5, C.mustard);
    F.beanbag(kit, 0.6, 5.0, C.rust);
    F.telescope(kit, -2.3, 1.5);
    F.plant(kit, 2.2, 0, 1.15, 1.5, C.orange);
    F.plant(kit, 4.5, 0, 6.6, 1.6, C.rust);
    F.floorLamp(kit, 4.6, 1.2);
  });
  kit.low([0.7, 0.8, 0.7], [-1.2, y + 0.3, 2.5]);
  kit.low([0.7, 0.8, 0.7], [0.6, y + 0.3, 5.0]);
  kit.low([0.4, 1.4, 0.4], [-2.3, y + 0.7, 1.5]);
  // Dressing corner
  kit.at(-W + 0.1, y, 7.75, WEST, () => F.mirror(kit));
  kit.at(-W + 0.15, y, 6.15, WEST, () => F.wardrobe(kit));
  kit.solid([0.7, 1.9, 1.9], [-W + 0.4, y + 0.9, 6.15]);
  F.bulbs(kit, [-W + 0.1, y + 2.4, 1], [-W + 0.1, y + 2.4, 10], 16, 0.2);
  F.bulbs(kit, [W - 0.1, y + 2.4, 1], [W - 0.1, y + 2.4, 10], 16, 0.2);
  kit.at(W - 0.15, y, 8.3 - 0.6, EAST, () => F.jukebox(kit));
  kit.low([0.7, 1.6, 1], [W - 0.45, y + 0.8, 7.7]);
  kit.lamp([-2.4, y + 2.3, 6.4], "#ffd09a", 0.9, 8);
  // Cockpit
  F.cockpit(kit, 4.7, FRONT - 0.35, y);
  kit.low([9.4, 1.1, 1.2], [0, y + 0.55, FRONT - 0.2]);
  for (const s of [-1, 1]) kit.low([1.6, 1.1, 2.0], [s * 4.0, y + 0.55, 12.2], [0, s * 0.75, 0]);
  F.mapTable(kit, 0, y, 9.9);
  kit.low([0.9, 0.9, 0.9], [0, y + 0.45, 9.9]);
  F.windowBars(kit, FRONT, 8.4, y + 0.82, y + 3.1, [-1.5, 1.5]);
  F.dice(kit, -0.52, y + 3.1, FRONT - 0.4);
  pipes(kit, EDGE + 0.4, FRONT - 0.3, W, y + 2.75);
}

/** Party things: a wedding, a dinner by the big window. */
function buildEvents(kit: ShipKit): void {
  kit.only("married", () => {
    for (const z of [2.2, 5.6]) for (let i = 0; i < 11; i++) {
      const x = -4.4 + i * 0.88;
      kit.box([0.34, 0.4, 0.03], [x, UPPER + 2.75 - 0.45 * (1 - (x / 4.6) ** 2), z], ["#e85f8a", "#ffd166", "#f4ecd8"][i % 3], [0, 0, Math.PI / 4]);
    }
    kit.sign("OUR SHIP (CREDITORS PERMITTING)", 2.3, 0.36, [0, UPPER - 0.6, PARTITION - 0.16], NOTE);
  });
  kit.only("dinner", () => kit.at(3.27, UPPER, 9.1, 0, () => {
    kit.turn([[0, 0], [0.3, 0], [0.26, 0.05], [0.05, 0.1], [0.05, 0.74], [0, 0.74]], [0, 0, 0], C.steel, { kind: "metal" });
    kit.turn([[0.45, 0.6], [0.43, 0.78], [0, 0.78]], [0, 0, 0], "#cbbfa8", { kind: "cloth" });
    for (const s of [-1, 1]) kit.turn([[0, 0.01], [0.1, 0.015], [0.14, 0.03]], [s * 0.24, 0.78, 0], "#ffffff", { soft: true, kind: "smooth" });
    for (const s of [-1, 1]) {
      kit.tube([0.04, 0.22, 0.04], [0, 0.89, s * 0.2], "#f4ecd8");
      kit.bulb(0.055, [0, 1.03, s * 0.2], "#ffc060");
    }
    kit.low([0.8, 0.9, 0.8], [0, 0.45, 0]);
    kit.lamp([0, 1.5, 0], "#ffb35a", 0.6, 5, "candles");
  }));
}

/** A shelf that remembers what you did. */
function buildTrophies(kit: ShipKit): void {
  kit.at(-W + 0.35, UPPER, 9.4, Math.PI, () => {
    kit.solid([0.6, 2.1, 2.3], [0, 1.05, 0]);
    for (const y of [0.35, 0.75, 1.15, 1.95]) kit.r([0.5, 0.07, 2.1], [0, y, 0], C.woodL, 0.02, undefined, "wood");
    for (const z of [-1.03, 1.03]) kit.r([0.46, 2, 0.06], [0.02, 1, z], C.wood, 0.02, undefined, "wood");
    for (let i = 0; i < 17; i++) kit.r([0.2, 0.24 + (i % 4) * 0.02, 0.05 + (i % 3) * 0.012], [0.05, 0.52, -0.92 + i * 0.09], [C.rust, C.teal, C.mustard, C.plum, C.light, C.green, C.orange][(i * 3) % 7], 0.01);
    kit.sign("THINGS THAT HAPPENED", 1.95, 0.32, [-0.08, 2.28, 0], NOTE, [0, Math.PI / 2, 0]);
    const label = (words: string, y: number, z: number) => kit.sign(words, 0.9, 0.17, [-0.26, y - 0.13, z], NOTE, [0, Math.PI / 2, 0]);
    kit.only("miners", () => {
      kit.tube([0.24, 0.2, 0.42], [0, 1.3, -0.52], "#d98a3a");
      kit.tube([0.36, 0.02, 0.36], [0, 1.39, -0.52], "#f0c060");
      label("SOUP, FOR LIFE", 1.15, -0.52);
    });
    kit.only("company", () => {
      kit.tube([0.28, 0.32, 0.28], [0, 1.35, -0.52], "#f4f7fa");
      kit.ring(0.2, 0.04, [0, 1.35, -0.69], "#f4f7fa", [0, 0, Math.PI / 2]);
      kit.box([0.02, 0.14, 0.16], [-0.14, 1.36, -0.52], "#ff5fa2");
      label("EMPLOYEE MUG", 1.15, -0.52);
    });
    kit.only("both", () => {
      kit.box([0.04, 0.42, 0.04], [0, 1.38, -0.52], "#6d7480");
      kit.ball([0.15, 0.17, 0.15], [0, 1.64, -0.52], C.dark);
      label("20 MINUTES OF JOKES", 1.15, -0.52);
    });
    kit.only("open", () => {
      kit.ball([0.22, 0.22, 0.22], [0, 1.34, 0.52], "#ffd166");
      kit.tube([0.12, 0.14, 0.12], [0.08, 1.34, 0.52], "#e0a63a", [0, 0, Math.PI / 2]);
      label("A REAL DOORKNOB", 1.15, 0.52);
    });
    kit.only("partner", () => {
      kit.box([0.05, 0.4, 0.56], [0, 1.4, 0.52], "#5a1a3a", [0, 0, 0.12]);
      kit.box([0.02, 0.3, 0.46], [-0.04, 1.4, 0.52], "#ffd166", [0, 0, 0.12]);
      label("10% OF REGRET", 1.15, 0.52);
    });
    kit.only("swindle", () => {
      kit.box([0.02, 0.34, 0.26], [0, 1.36, 0.52], "#f4ecd8", [0, 0, 0.1]);
      kit.box([0.03, 0.05, 0.2], [-0.01, 1.42, 0.52], "#d94a5a", [0, 0, 0.1]);
      label("TICKET 4,000,002", 1.15, 0.52);
    });
  });
}

/** Stars all around, and a planet. @param size 1 = as seen from the ship's window */
export function buildSpace(scene: Scene, lighting: Lighting, planetAt = ORIGIN.add(new Vector3(48, -34, 260)), size = 1): { all: Mesh[]; planets: Record<string, Mesh[]> } {
  const sun = new Vector3(0.62, -0.5, 0.55);
  const sky = new Sky(scene, { top: "#060818", middle: "#0c1230", horizon: "#0b0f28", below: "#05060f", glow: "#000000", stars: 1, nebula: ["#2c5a94", "#8a3f6a", "#d08a58"] }, sun, 1500);
  const planet = (name: string, look: PlanetLook) => new Planet(scene, name, look, planetAt, 190 * size, sun);
  const planets = {
    overtime: planet("Overtime", { kind: "rock", colors: ["#7a3a20", "#c87040", "#f0bd86"], air: "#ffb27a" }),
    casino: planet("Golden Exit", { kind: "city", colors: ["#2c1a48", "#5c3480", "#8f5aa8"], air: "#d08aff", ring: "#ffd98a" }), // city lights, all of them on
    painted: planet("Still Life", { kind: "stripes", colors: ["#4f8a5a", "#e8c070", "#7fb0d0"], air: "#fff0d0", ring: "#d9a441" }), // the ring is the frame
    office: planet("Head Office", { kind: "windows", colors: ["#50647a", "#8fa6b8", "#e8f4ff"], air: "#bfe4ff" }), // windows, and nobody home
  };
  lighting.watch(sky, ...Object.values(planets));
  const parts = Object.fromEntries(Object.entries(planets).map(([id, p]) => [id, p.meshes]));
  return { all: [sky.dome, ...Object.values(parts).flat()], planets: parts };
}
