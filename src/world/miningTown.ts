// ─────────────────────────────────────────────────────────────────────────────
// OVERTIME — the first planet: a mining town with one street.
//
// South to north: the landing pad with your ship, the street with its shops, the
// square where the miners are on strike, a gate, and the loading yard (the arena).
// x goes right (east), z goes up the street (north). Numbers are meters.
// ─────────────────────────────────────────────────────────────────────────────

import {
  Color3, DynamicTexture, Mesh, MeshBuilder, StandardMaterial, Texture, TransformNode, Vector3,
  type GlowLayer, type PhysicsBody, type Scene, type ShadowGenerator,
} from "../core/babylon";
import { LAYER } from "../core/physics";
import { LevelKit, makeCrate, makeStatic, type SignStyle } from "./levelKit";
import { parkedShip } from "./parkedShip";
import { random, type Lighting, type Place } from "./place";

/** Things that are only there at some points of the story. */
export type Decor = "strike" | "won" | "smiling" | "joking";

const WOOD = "#7d5638", RUST = "#9a5a3a", STEEL = "#6d7480", DARK = "#33303a", TEAL = "#3f7f7d", PLUM = "#6b4f6e", GOLD = "#e0a63a";
const ROCK = "#b0623a", ROCK_DARK = "#8f4c32";
const SHOP: SignStyle = { ink: "#2b2118", paper: "#f0dfb4" };
const COMPANY: SignStyle = { ink: "#eaf6ff", paper: "#24507a" };
const ANGRY: SignStyle = { ink: "#a3261c", paper: "#f4ecd8" };
const HAPPY: SignStyle = { ink: "#ffffff", paper: "#ff5fa2" };

export function buildMiningTown(scene: Scene, { shadows, glow }: Lighting): Place {
  const kit = new LevelKit(scene, shadows);
  buildGround(scene);
  kit.solid([140, 1, 140], [0, -0.5, 0]);
  buildCliffs(kit);
  parkedShip(kit, -39);
  kit.at(6.6, 0, -23.5, 0.35, () => post(kit, "WELCOME TO OVERTIME\nPOPULATION: CONTRACTUALLY OBLIGED", 4.4, 1.2, COMPANY));
  kit.at(-4.6, 0, -31, -0.2, () => barrels(kit));
  kit.at(-5.4, 0, -23.6, -0.3, () => jobBoard(kit, { ink: "#ffe2a0", paper: "#7a2f1c" }));
  // On the clinic's roof, where nobody can miss it
  kit.at(-12.2, 7.1, -15.2, 0, () => {
    const ad = (group: string, lines: [string, string], style: SignStyle, mood: "plain" | "good" | "evil") => kit.only(group, () => {
      for (const s of [-1, 1]) kit.box([0.2, 3.6, 0.2], [s * 2.6, -2.2, 0.35], WOOD, [0.12, 0, 0]);
      billboard(kit, lines, style, mood);
    });
    ad("ad0", ["SEEN THIS COURIER?", "HE HAS OUR PARCEL"], SHOP, "plain");
    ad("ad1", ["THE COURIER!", "WE MET HIM. ONCE. BRIEFLY"], SHOP, "plain");
    ad("ad2", ["HE DRINKS SOUP", "WHAT'S YOUR EXCUSE?"], { ink: "#1f5c3a", paper: "#fdf3cf" }, "good");
    ad("ad2evil", ["HE KNOWS WHERE YOU LIVE", "HE DELIVERS"], ANGRY, "evil");
  });
  buildVein(kit);
  buildStreet(kit);
  buildSquare(kit);
  buildYard(kit);
  buildDecor(kit);
  kit.finish();
  for (const g of ["won", "smiling", "joking", "ad0", "ad1", "ad2", "ad2evil", "statue miners", "statue both", "statue company"]) kit.show(g, false);
  for (const m of buildSky(scene)) glow.addExcludedMesh(m);

  const crates = buildCrates(scene, shadows);
  const gate = buildGate(scene, glow);
  const wheel = buildWheel(scene, shadows);
  const dust = buildDust(scene);
  glow.addExcludedMesh(dust);
  let time = 0;

  const east = -Math.PI / 2; // people on the east side look west, across the street
  return {
    id: "overtime",
    air: {
      background: [0.86, 0.55, 0.38],
      fog: { density: 0.0075, color: [0.93, 0.68, 0.52] },
      sky: { strength: 0.75, color: [0.86, 0.88, 1], ground: [0.42, 0.24, 0.2] },
      sun: { strength: 1.9, color: [1, 0.82, 0.6], direction: [0.62, -0.78, 0.42] },
    },
    usables: [{ id: "ship", at: new Vector3(0, 0, -32.4), reach: 2.3 }, { id: "board", at: new Vector3(-5.2, 0, -24.5), reach: 2 }, { id: "vein", at: new Vector3(13.2, 0, 16), reach: 2.3 }, { id: "statue", at: new Vector3(1.6, 0, 1), reach: 2.4 }],
    statueSpot: (ending) => ({ at: ending === "company" ? new Vector3(3.6, 1.55, 2.5) : new Vector3(0, 1.55, 2.5), yaw: Math.PI }),
    door: { at: new Vector3(0, 1.2, -27.6), yaw: 0 },
    digs: [new Vector3(-17.5, 0, -30), new Vector3(16.8, 0, -4.4), new Vector3(-16.4, 0, 16.5)],
    spawnPoint: new Vector3(0, 1.2, -27.6),
    shadows, glow, crates,
    halfSize: 18,
    navCenter: new Vector3(0, 0, 34),
    enemySpawns: [new Vector3(-13, 0, 41), new Vector3(13, 0, 41), new Vector3(-14, 0, 31), new Vector3(14, 0, 31), new Vector3(-6, 0, 42), new Vector3(6, 0, 42)],
    dummySpot: null,
    people: {
      pip: { at: new Vector3(6.9, 0, 5.2), yaw: east },
      dot: { at: new Vector3(-1.8, 0, 9.6), yaw: Math.PI },
      bo: { at: new Vector3(-4.2, 0, 10.6), yaw: Math.PI - 0.2 },
      tilly: { at: new Vector3(-5.6, 0, 8), yaw: Math.PI - 0.9 },
      marl: { at: new Vector3(1.4, 0, 11), yaw: Math.PI + 0.3 },
      doc: { at: new Vector3(-6.9, 0, -14.6), yaw: -east },
      gus: { at: new Vector3(-6.9, 0, -2), yaw: -east },
      nessa: { at: new Vector3(6.9, 0, -11), yaw: east },
    },
    wake: { at: new Vector3(-5.4, 1.2, -12.2), yaw: Math.PI / 2 },
    gateSpot: new Vector3(0, 0, 25.5),
    isInYard: (p) => p.z > 24.2 && p.z < 47 && Math.abs(p.x) < 18,
    setGate: gate,
    show: (group, visible) => kit.show(group, visible),
    update: (dt, hero) => {
      time += dt;
      wheel.rotation.x = time * 0.35;
      dust.position.set(hero.x, 0, hero.z);
      dust.rotation.y = time * 0.02;
    },
  };
}

// ── The land ────────────────────────────────────────────────────────────────

function buildGround(scene: Scene): void {
  const size = 1024;
  const tex = new DynamicTexture("dirt", size, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = "#b06a40";
  ctx.fillRect(0, 0, size, size);
  const rand = random(11);
  // Soft patches first, then grit. Each is drawn on both sides of the edges, so the tiles join.
  const spot = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      if (x + dx + r < 0 || x + dx - r > size || y + dy + r < 0 || y + dy - r > size) continue;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (let i = 0; i < 260; i++) spot(rand() * size, rand() * size, 30 + rand() * 90, `rgba(${rand() < 0.5 ? "214,140,92" : "140,78,50"},${0.03 + rand() * 0.05})`);
  for (let i = 0; i < 5200; i++) spot(rand() * size, rand() * size, 0.6 + rand() * 2, `rgba(${rand() < 0.5 ? "226,158,110" : "98,54,36"},${0.25 + rand() * 0.4})`);
  for (let i = 0; i < 90; i++) {
    const [x, y, r] = [rand() * size, rand() * size, 3 + rand() * 6];
    spot(x + 2, y + 3, r, "rgba(70,38,28,.55)");
    spot(x, y, r, "#a8704e");
  }
  tex.update();
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;

  tex.anisotropicFilteringLevel = 8;
  const mat = new StandardMaterial("dirt", scene);
  mat.diffuseTexture = tex;
  mat.specularColor = Color3.Black();
  const ground = MeshBuilder.CreateGround("ground", { width: 260, height: 260 }, scene);
  tex.uScale = tex.vScale = 24;
  ground.material = mat;
  ground.receiveShadows = true;
  ground.isPickable = false;
  ground.freezeWorldMatrix();
}

/** Red rock all around, so nobody walks off the planet. */
/** @param north how much farther back the rocks behind the arena stand */
export function buildCliffs(kit: LevelKit, light = ROCK, dark = ROCK_DARK, north = 0): void {
  const rand = random(5);
  const wall = (x0: number, z0: number, x1: number, z1: number, away: [number, number]) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.max(1, Math.round(length / 6.5));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const h = 9 + rand() * 9;
      const w = 9 + rand() * 4;
      const out = 3 + rand() * 1.5 + (z0 > 40 && z1 > 40 ? north : 0);
      const [x, z] = [x0 + (x1 - x0) * t + away[0] * out, z0 + (z1 - z0) * t + away[1] * out];
      kit.rock([w, h, w], [x, h * 0.32, z], rand() < 0.5 ? light : dark, rand() * 50);
      // The rocks bulge into the town, so they need to be solid themselves. Two boxes make a rough circle.
      if (z0 < 22) for (const turn of [0, Math.PI / 4]) kit.solid([w * 0.72, 12, w * 0.72], [x, 6, z], [0, turn, 0]);
    }
    kit.solid([Math.abs(x1 - x0) + 1, 14, Math.abs(z1 - z0) + 1], [(x0 + x1) / 2 + away[0] * 0.8, 7, (z0 + z1) / 2 + away[1] * 0.8]);
  };
  wall(-24, -46, -24, 22, [-1, 0]);
  wall(24, -46, 24, 22, [1, 0]);
  wall(-24, -46, 24, -46, [0, -1]);
  wall(-24, 22, -18.5, 22, [0, 1]);
  wall(18.5, 22, 24, 22, [0, 1]);
  wall(-19, 22, -19, 47, [-1, 0]);
  wall(19, 22, 19, 47, [1, 0]);
  wall(-19, 47, -5, 47, [0, 1]);
  wall(5, 47, 19, 47, [0, 1]);
  wall(-5, 49, 5, 49, [0, 1]);
  // Mesas in the distance.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.25;
    const far = 78 + rand() * 26;
    const h = 22 + rand() * 24;
    kit.rock([26 + rand() * 16, h, 24 + rand() * 14], [Math.cos(a) * far, h * 0.35, Math.sin(a) * far], dark, rand() * 50);
  }
  for (let i = 0; i < 26; i++) {
    const side = rand() < 0.5 ? -1 : 1;
    const s = 0.5 + rand() * 1.3;
    const at = [side * (18.5 + rand() * 4), s * 0.25, -43 + rand() * 62] as const;
    kit.rock([s * 1.5, s, s * 1.3], [...at], light, rand() * 50);
    kit.solid([s * 1.1, s * 1.3, s * 0.95], [...at]);
  }
}

// ── The street ──────────────────────────────────────────────────────────────

interface House {
  w: number;
  d: number;
  h: number;
  wall: string;
  roof: string;
  trim: string;
  name: string;
  style: SignStyle;
}

/** A shop. Local -z is the front. */
function house(kit: LevelKit, o: House): void {
  const { w, d, h, wall, roof, trim } = o;
  const front = -d / 2;
  kit.block([w, h, d], [0, h / 2, 0], wall);
  kit.box([w + 0.12, 0.35, d + 0.12], [0, 0.17, 0], DARK);
  for (const s of [-1, 1]) kit.box([0.22, h, 0.22], [s * (w / 2 - 0.05), h / 2, front], trim);
  for (let i = 0; i < 4; i++) kit.box([w + 0.03, 0.05, 0.05], [0, 0.95 + i * 0.75, front - 0.005], trim); // planks
  // False front, as every respectable frontier town has.
  kit.box([w + 0.5, 1.5, 0.35], [0, h + 0.55, front + 0.05], wall);
  kit.box([w + 0.7, 0.16, 0.5], [0, h + 1.35, front + 0.05], trim);
  kit.box([w + 0.3, 0.18, d + 0.2], [0, h + 0.05, 0.1], roof);
  kit.sign(o.name, w - 0.7, 1.05, [0, h + 0.58, front - 0.2], o.style);
  // Door and windows
  kit.box([1.5, 2.5, 0.12], [0, 1.25, front - 0.03], trim);
  kit.box([1.2, 2.25, 0.14], [0, 1.12, front - 0.05], DARK);
  kit.light([0.5, 0.45, 0.04], [0, 1.72, front - 0.13], "#ffd58a");
  for (const s of [-1, 1]) {
    const x = s * (w / 4 + 0.45);
    kit.box([1.45, 1.35, 0.12], [x, 1.7, front - 0.03], trim);
    kit.light([1.2, 1.1, 0.06], [x, 1.7, front - 0.07], "#e8a95c");
    kit.box([0.06, 1.15, 0.05], [x, 1.7, front - 0.11], trim);
    kit.box([1.25, 0.06, 0.05], [x, 1.7, front - 0.11], trim);
  }
  // Porch: a step, posts and a sagging roof
  kit.box([w, 0.14, 1.9], [0, 0.07, front - 0.95], WOOD);
  for (const s of [-1, 1]) {
    kit.box([0.16, 2.75, 0.16], [s * (w / 2 - 0.3), 1.4, front - 1.7], WOOD);
    kit.solid([0.2, 2.8, 0.2], [s * (w / 2 - 0.3), 1.4, front - 1.7]);
  }
  kit.box([w + 0.3, 0.09, 2.1], [0, 2.95, front - 0.95], roof, [-0.14, 0, 0]);
  // Bits on the roof
  kit.tube([0.5, 1.3, 0.5], [w * 0.28, h + 0.7, 1], STEEL);
  kit.tube([0.75, 0.2, 0.3], [w * 0.28, h + 1.4, 1], DARK);
  kit.box([1.3, 0.8, 1.1], [-w * 0.22, h + 0.5, 1.2], STEEL);
}

function buildStreet(kit: LevelKit): void {
  const west = (z: number, work: () => void) => kit.at(-12.5, 0, z, -Math.PI / 2, work);
  const east = (z: number, work: () => void) => kit.at(12.5, 0, z, Math.PI / 2, work);
  west(-14, () => {
    house(kit, { w: 8.5, d: 7, h: 3.7, wall: "#d9d0bb", roof: RUST, trim: "#b04a3f", name: "WALK-IT-OFF CLINIC", style: { ink: "#b03a30", paper: "#f6f0e2" } });
    kit.light([0.28, 0.9, 0.1], [3.3, 2.45, -3.62], "#ff5648");
    kit.light([0.9, 0.28, 0.1], [3.3, 2.45, -3.62], "#ff5648");
  });
  west(-2, () => {
    house(kit, { w: 9.5, d: 7, h: 3.5, wall: RUST, roof: WOOD, trim: "#5a3626", name: "THE LAST STRAW", style: { ink: "#ffd27a", paper: "#4a2a1e" } });
    kit.at(2.7, 0, -5.9, 0.3, () => table(kit));
    kit.at(-3.6, 0, -5.6, 0, () => barrels(kit));
  });
  west(9.5, () => house(kit, { w: 8, d: 7, h: 3.3, wall: PLUM, roof: RUST, trim: "#3f2c42", name: "BUNKHOUSE\n(SLEEP IS A PRIVILEGE)", style: SHOP }));
  east(-10.5, () => {
    house(kit, { w: 9.5, d: 7, h: 3.9, wall: TEAL, roof: "#7a4a34", trim: "#21403f", name: "COMPANY STORE", style: SHOP });
    kit.sign("SALE! WAS 10, NOW 12", 2, 0.5, [-3.1, 0.75, -3.72], ANGRY);
    kit.at(3.4, 0, -5.4, 0.2, () => crateStack(kit));
  });
  // The office: bigger and shinier than anything else, naturally.
  east(5, () => {
    house(kit, { w: 12, d: 7.5, h: 5.2, wall: "#8fa3b5", roof: "#3b4658", trim: "#24507a", name: "CONSOLIDATED EVERYTHING", style: COMPANY });
    kit.sign("REGIONAL OFFICE", 3, 0.5, [0, 3.7, -3.85], COMPANY);
    for (const s of [-1, 1]) kit.light([1.6, 1.2, 0.08], [s * 3.9, 4.0, -3.78], "#7fa9c4");
    kit.tube([0.18, 4, 0.08], [4.3, 7.2, 1], STEEL);
    kit.light([0.22, 0.22, 0.22], [4.3, 9.25, 1], "#ff4a3a");
  });
  east(-22, () => {
    // Water tower
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) kit.box([0.25, 5, 0.25], [x, 2.5, z], WOOD);
    for (const y of [1.6, 3.4]) for (const s of [-1, 1]) {
      kit.box([3, 0.14, 0.14], [0, y, s * 1.5], WOOD);
      kit.box([0.14, 0.14, 3], [s * 1.5, y, 0], WOOD);
    }
    kit.tube([4.2, 3, 4.2], [0, 6.4, 0], "#a77a4e", undefined, 14);
    for (const y of [5.3, 6.4, 7.5]) kit.tube([4.3, 0.12, 4.3], [0, y, 0], DARK, undefined, 14);
    kit.tube([4.7, 1.4, 0.3], [0, 8.6, 0], RUST, undefined, 14);
    kit.sign("WATER\n(10 CREDITS TO LOOK)", 2.6, 0.9, [0, 6.4, -2.16], SHOP);
    kit.solid([3.4, 5, 3.4], [0, 2.5, 0]);
  });
  kit.at(-13, 0, -25, -Math.PI / 2 + 0.25, () => post(kit, "YOUR SAFETY IS YOUR HOBBY", 5, 1.3, COMPANY));
  // Street lamps and the cable between them
  for (const z of [-21, -8, 14]) for (const s of [-1, 1]) lampPost(kit, s * 6.4, z, s);
  for (const [x, z, r] of [[-3.8, -19, 0.2], [4.6, -4, 1.2], [-4.7, -7.5, 0.5]]) kit.at(x, 0, z, r, () => crateStack(kit));
}

function buildSquare(kit: LevelKit): void {
  // An empty pedestal says more than a statue.
  kit.block([2, 0.5, 2], [0, 0.25, 2.5], "#8d857c");
  kit.block([1.4, 1.1, 1.4], [0, 1, 2.5], "#a39b90");
  const brass: SignStyle = { ink: "#3b2f1c", paper: GOLD };
  kit.only("shoes", () => {
    kit.sign("EMPLOYEE OF THE MONTH", 1.3, 0.34, [0, 1.15, 1.77], brass);
    for (const s of [-1, 1]) kit.ball([0.24, 0.12, 0.42], [s * 0.2, 1.6, 2.5], "#7a736a"); // only his shoes are left
  });
  // Your statue: on the old pedestal, or beside it, if that's taken.
  kit.only("statue miners", () => kit.sign("DELIVERED, EVENTUALLY", 1.3, 0.34, [0, 1.15, 1.77], brass));
  kit.only("statue both", () => kit.sign("STILL OWES US A BATTERY", 1.3, 0.34, [0, 1.15, 1.77], brass));
  kit.only("statue company", () => plinth(kit, 3.6, 2.5, "SMILE BACK", HAPPY));
}

/** Something to stand on, for somebody important. */
export function plinth(kit: LevelKit, x: number, z: number, words: string, style: SignStyle, color = "#a39b90"): void {
  kit.at(x, 0, z, 0, () => {
    kit.block([1.8, 0.4, 1.8], [0, 0.2, 0], color);
    kit.block([1.3, 1.15, 1.3], [0, 0.98, 0], color);
    kit.sign(words, 1.25, 0.34, [0, 1.12, -0.7], style);
  });
}

/** The courier, by someone who has had him described. The board faces -z. */
export function billboard(kit: LevelKit, lines: [string, string], style: SignStyle, mood: "plain" | "good" | "evil"): void {
  kit.box([7.6, 2.9, 0.16], [0, 0, 0.12], style.paper);
  for (const s of [-1, 1]) kit.box([0.16, 3.1, 0.24], [s * 3.8, 0, 0.1], DARK);
  for (const s of [-1, 1]) kit.box([7.76, 0.14, 0.26], [0, s * 1.5, 0.1], DARK);
  kit.sign(lines[0], 4.9, 1.05, [1.2, 0.62, -0.02], style);
  kit.sign(lines[1], 4.9, 0.72, [1.2, -0.62, -0.02], style);
  kit.at(-2.55, -0.1, 0, 0, () => {
    kit.box([1.5, 0.7, 0.06], [0, -1.0, 0], "#e1e4ec");
    kit.box([0.5, 0.3, 0.08], [0, -0.62, -0.01], "#c98f6b");
    kit.box([0.95, 1.15, 0.08], [0, 0.05, -0.03], "#c98f6b");
    kit.box([1.05, 0.34, 0.1], [0, 0.62, -0.04], "#5c3a28");
    for (const s of [-1, 1]) {
      kit.box([0.12, 0.5, 0.1], [s * 0.5, 0.36, -0.03], "#5c3a28");
      kit.box([0.22, 0.13, 0.04], [s * 0.22, 0.12, -0.08], "#ffffff");
      if (mood === "evil") kit.light([0.12, 0.12, 0.04], [s * 0.2, 0.12, -0.11], "#ff2a1a");
      else kit.box([0.09, 0.11, 0.04], [s * 0.2, 0.12, -0.11], "#2a1a14");
      kit.box([0.28, 0.06, 0.04], [s * 0.22, 0.3, -0.09], "#4a2c1c", [0, 0, s * (mood === "evil" ? 0.35 : -0.08)]);
      if (mood === "evil") kit.tube([0.2, 0.42, 0.02], [s * 0.36, 0.93, -0.02], "#3a1a1a", [0, 0, s * -0.35], 6);
    }
    kit.box([0.14, 0.26, 0.08], [0, -0.06, -0.1], "#b97e5b");
    kit.box([0.44, 0.07, 0.04], [0.03, -0.32, -0.08], "#7a3a30", [0, 0, mood === "plain" ? 0 : 0.12]);
    if (mood === "good") kit.ring(0.8, 0.07, [0.05, 0.98, -0.05], "#ffe28a", [-0.35, 0, 0.12]);
  });
}

function buildDecor(kit: LevelKit): void {
  kit.only("strike", () => {
    banner(kit, 13.2, "ON STRIKE  ·  LOCAL 404", ANGRY);
    kit.at(-3.2, 0, 7.3, 0, () => {
      kit.tube([0.75, 0.95, 0.75], [0, 0.48, 0], "#6b3a28");
      kit.light([0.42, 0.3, 0.42], [0, 1.02, 0], "#ff9a3a", [0.2, 0.5, 0.1]);
      kit.light([0.24, 0.5, 0.24], [0.04, 1.2, 0], "#ffd05a", [0.1, 0.2, 0.25]);
    });
    const signs: [string, number, number, number][] = [["26 HOURS IS\nNOT A DAY", -7.2, 7, 0.5], ["SOUP SHOULD\nBE HOT", 3, 12.2, -0.3], ["WE DIG. YOU\nDON'T.", -2.8, 12.6, 0.1], ["FAIR PAY\nNOW", -4.9, 10.5, -0.12]];
    for (const [words, x, z, r] of signs) kit.at(x, 0, z, r, () => {
      kit.box([0.08, 1.9, 0.08], [0, 0.95, 0.06], WOOD);
      kit.sign(words, 1.25, 0.8, [0, 1.65, 0], ANGRY, [0, 0, r * 0.15]);
    });
    kit.at(-7.4, 0, 14.6, 0.6, () => tent(kit, "#c9a26a"));
    kit.at(5.6, 0, 14.8, -0.5, () => tent(kit, "#8a9a72"));
  });
  kit.only("won", () => {
    banner(kit, 13.2, "8 HOURS!  ·  WEEKENDS!  ·  SOUP!", { ink: "#1f5c3a", paper: "#fdf3cf" });
    for (const z of [-17, -5, 7]) for (let i = 0; i < 13; i++) {
      const x = -6 + i;
      const sag = 0.7 * (1 - ((x / 6) ** 2));
      kit.box([0.42, 0.5, 0.03], [x, 4.4 - sag, z], ["#e0503a", "#ffd166", "#3fa796", "#f4ecd8"][i % 4], [0, 0, Math.PI / 4]);
    }
    kit.at(-3.2, 0, 7.3, 0, () => {
      kit.tube([0.9, 0.7, 1.15], [0, 0.65, 0], "#3a3a42");
      kit.tube([1, 0.05, 1], [0, 0.98, 0], "#d98a3a");
      kit.light([0.6, 0.18, 0.6], [0, 0.14, 0], "#ff9a3a");
    });
  });
  kit.only("smiling", () => {
    banner(kit, 13.2, "EVERYONE IS HAPPY", HAPPY);
    for (const [x, z, yaw] of [[-9.05, -8, -Math.PI / 2], [9.05, -3.2, Math.PI / 2], [-9.05, 4, -Math.PI / 2]]) kit.at(x, 0, z, yaw, () => {
      kit.box([0.12, 2.4, 0.12], [0, 1.2, 0.1], STEEL);
      kit.sign(": )", 1.3, 1.3, [0, 2.3, 0], HAPPY);
    });
    kit.at(0, 0, 2.5, 0, () => {
      // The Morale Adjuster gets the pedestal.
      kit.box([0.7, 0.55, 0.55], [0, 1.86, 0], "#f0e6d2");
      kit.box([0.74, 0.1, 0.59], [0, 1.86, 0], "#ff5fa2");
      kit.tube([0.06, 1.3, 0.06], [0, 2.7, 0], STEEL);
      for (const y of [2.6, 2.95, 3.3]) kit.ring(0.9 - (y - 2.6) * 0.7, 0.05, [0, y, 0], "#ff8fc0");
      kit.light([0.24, 0.24, 0.24], [0, 3.45, 0], "#ff5fa2");
    });
  });
  kit.only("joking", () => {
    kit.at(8.6, 5.95, 5, Math.PI / 2, () => {
      kit.box([0.7, 0.55, 0.55], [0, 1.1, 0], "#f0e6d2");
      kit.box([0.74, 0.1, 0.59], [0, 1.1, 0], "#ff5fa2");
      kit.light([0.4, 0.1, 0.05], [0, 1.2, -0.3], "#ffd05a");
      kit.box([0.04, 0.9, 0.04], [0.65, 1.2, -0.3], STEEL);
      kit.ball([0.14, 0.14, 0.14], [0.65, 1.68, -0.3], DARK);
    });
    const rand = random(3);
    for (let i = 0; i < 9; i++) kit.rock([0.35, 0.3, 0.35], [5 + rand() * 3.5, 0.1, 1 + rand() * 7], ROCK, i);
  });
}

// ── The loading yard ────────────────────────────────────────────────────────

function buildYard(kit: LevelKit): void {
  // Fence, with a gap for the gate
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 5; i++) kit.box([0.25, 3.4, 0.25], [s * (4 + i * 3.1), 1.7, 22], DARK);
    kit.box([15.5, 0.16, 0.16], [s * 11.7, 3.2, 22], STEEL);
    kit.box([15.5, 0.16, 0.16], [s * 11.7, 0.4, 22], STEEL);
    for (let i = 0; i < 31; i++) kit.box([0.06, 2.8, 0.06], [s * (4.25 + i * 0.5), 1.8, 22], STEEL);
    kit.solid([15.7, 5, 0.5], [s * 11.75, 2.5, 22]);
    kit.block([1, 5.2, 1], [s * 3.6, 2.6, 22], "#5a5562");
    kit.light([0.4, 0.4, 0.1], [s * 3.6, 4.4, 21.46], "#ffb13d");
  }
  kit.box([8.4, 0.7, 0.8], [0, 5.3, 22], "#5a5562");
  kit.sign("LOADING YARD\nAUTHORIZED PERSONNEL (NOBODY)", 6, 1.15, [0, 6.2, 21.7], COMPANY);

  // Mine entrance in the north cliff
  kit.box([7, 5.2, 1], [0, 2.4, 47.6], "#1a1210");
  for (const s of [-1, 1]) kit.box([0.7, 5.2, 0.9], [s * 3.3, 2.6, 46.8], WOOD, [0, 0, s * 0.05]);
  kit.box([8.2, 0.8, 1], [0, 5.4, 46.8], WOOD);
  kit.sign("MINE 1\n(THERE IS NO MINE 2)", 3.6, 0.95, [0, 6.4, 46.5], SHOP);
  for (const s of [-1, 1]) kit.light([0.3, 0.4, 0.3], [s * 2.6, 4.6, 46.4], "#ffc66a");
  kit.solid([9, 7, 1], [0, 3.5, 47.4]);

  // Rails into the mine, with carts
  for (const s of [-1, 1]) kit.box([0.1, 0.1, 21], [s * 0.7, 0.07, 36.5], STEEL);
  for (let i = 0; i < 20; i++) kit.box([2.1, 0.07, 0.3], [0, 0.03, 26.7 + i * 1.05], WOOD);
  for (const [x, z, r, solid] of [[-9.5, 27.6, 0.5, 1], [10.5, 38.6, -0.3, 1]]) kit.at(x, 0, z, r, () => cart(kit, solid === 1));

  // Containers and low walls to hide behind
  const box = (x: number, z: number, r: number, color: string, words: string) => kit.at(x, 0, z, r, () => {
    kit.block([5, 2.5, 2.3], [0, 1.25, 0], color);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) kit.box([0.12, 2.2, 0.06], [-2.2 + i * 0.55, 1.25, s * 1.17], DARK);
    kit.sign(words, 2.2, 0.6, [0, 1.6, -1.24], COMPANY);
  });
  box(-12.5, 36, 1.35, "#a8503a", "PROPERTY OF ConEv");
  box(12.8, 29.2, -1.3, "#3f6f80", "ALSO OURS");
  for (const [x, z, r] of [[-5.5, 33, 0.35], [6, 34.5, -0.25], [-5, 41.5, 0], [5.2, 27.8, 0.1]]) kit.at(x, 0, z, r, () => {
    kit.block([3.2, 1.05, 0.6], [0, 0.525, 0], "#c9b48a");
    kit.box([3.24, 0.22, 0.64], [0, 0.8, 0], "#e0a63a");
  });

  // The headframe that lifts miners in and out
  kit.at(14, 0, 43.2, 0, () => {
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) kit.box([0.35, 11, 0.35], [x * 0.8, 5.5, z * 0.8], DARK, [-z * 0.045, 0, x * 0.045]);
    for (const y of [2.4, 5, 7.6, 10]) {
      const r = 1.75 - y * 0.085;
      for (const s of [-1, 1]) {
        kit.box([r * 2, 0.2, 0.2], [0, y, s * r], STEEL);
        kit.box([0.2, 0.2, r * 2], [s * r, y, 0], STEEL);
      }
    }
    kit.box([2.6, 0.3, 2.6], [0, 11, 0], DARK);
    kit.solid([3.2, 6, 3.2], [0, 3, 0]);
  });
  // Conveyor
  kit.at(-14.5, 0, 43, 0.5, () => {
    kit.box([1.3, 0.25, 9], [0, 2.6, 0], STEEL, [-0.38, 0, 0]);
    kit.box([1, 0.05, 8.8], [0, 2.77, 0], DARK, [-0.38, 0, 0]);
    for (const z of [-2.5, 2.5]) kit.box([1.1, 2.6 + z * 0.4, 0.2], [0, 1.3 + z * 0.2, z], DARK);
    kit.rock([3.4, 2, 3.2], [0, 0.5, -5.6], "#6f5560", 4);
    kit.solid([1.6, 4, 9], [0, 2, 0]);
    kit.solid([4, 2.4, 3], [0, 1.2, -5.6]); // or there'd be a corner behind it that no robot can reach
  });
  for (const [x, z] of [[-16.5, 26], [16.5, 34.5], [-16.8, 31]]) lampPost(kit, x, z, Math.sign(x));
}

/** Behind the office: dig your own wages. */
function buildVein(kit: LevelKit): void {
  kit.at(13.6, 0, 17.4, 0, () => {
    kit.rock([5.6, 4.6, 4.2], [0.4, 1.4, 1.2], "#6f5560", 12);
    kit.rock([2.6, 2, 2.2], [-2, 0.5, 0.5], "#7d6070", 31);
    const rand = random(41);
    for (let i = 0; i < 11; i++) kit.light([0.16, 0.42, 0.16], [-1.4 + rand() * 2.6, 0.5 + rand() * 1.7, -0.75 + rand() * 0.35], i % 3 ? "#ffd166" : "#ffb13d", [rand() * 2, rand() * 3, rand() * 2]);
    kit.solid([5.2, 4, 3.2], [0.2, 2, 1.1]);
    kit.at(2.6, 0, -1.6, -0.25, () => post(kit, "STAFF VEIN\nDIG YOUR OWN WAGES", 2.4, 0.8, COMPANY));
    kit.box([0.07, 1.3, 0.07], [-1.5, 0.6, -0.85], WOOD, [0.3, 0, 0.12]);
    kit.box([0.7, 0.09, 0.09], [-1.42, 1.2, -1.02], STEEL, [0.3, 0, 0.12]);
  });
}

// ── Small things ────────────────────────────────────────────────────────────

function post(kit: LevelKit, words: string, w: number, h: number, style: SignStyle): void {
  for (const s of [-1, 1]) {
    kit.box([0.18, 2.6 + h, 0.18], [s * (w / 2 - 0.3), (2.6 + h) / 2 - 0.2, 0.18], WOOD);
    kit.solid([0.2, 3, 0.2], [s * (w / 2 - 0.3), 1.5, 0.18]);
  }
  kit.sign(words, w, h, [0, 2.1 + h / 2, 0], style);
}

function banner(kit: LevelKit, z: number, words: string, style: SignStyle): void {
  for (const s of [-1, 1]) kit.box([0.18, 5.6, 0.18], [s * 5.2, 2.8, z], WOOD);
  kit.sign(words, 9.6, 1.1, [0, 4.8, z - 0.05], style);
}

/** HELP WANTED. Every landing pad has one. */
export function jobBoard(kit: LevelKit, style: SignStyle): void {
  for (const s of [-1, 1]) kit.box([0.16, 2.7, 0.16], [s * 1.25, 1.35, 0.1], WOOD);
  kit.box([2.9, 0.12, 0.6], [0, 2.75, 0.05], RUST, [0.18, 0, 0]);
  kit.box([2.5, 1.5, 0.08], [0, 1.55, 0.1], "#5a4030");
  kit.sign("HELP WANTED", 2.2, 0.36, [0, 2.45, 0], style);
  const rand = random(23);
  for (let i = 0; i < 9; i++) {
    const [x, y, r] = [-0.95 + (i % 5) * 0.47 + rand() * 0.06, 1.95 - Math.floor(i / 5) * 0.66, (rand() - 0.5) * 0.3];
    kit.box([0.36, 0.48, 0.02], [x, y, 0.045], ["#f0dfb4", "#f4ecd8", "#e8d0a0"][i % 3], [0, 0, r]);
    kit.box([0.2, 0.17, 0.02], [x, y + 0.06, 0.032], ["#a3261c", "#3a3a42", "#24507a"][i % 3], [0, 0, r]);
  }
  kit.solid([2.7, 2.6, 0.3], [0, 1.3, 0.1]);
}

function lampPost(kit: LevelKit, x: number, z: number, side: number): void {
  kit.tube([0.2, 4.4, 0.12], [x, 2.2, z], DARK, undefined, 8);
  kit.box([1.1, 0.1, 0.1], [x - side * 0.5, 4.35, z], DARK);
  kit.tube([0.55, 0.22, 0.2], [x - side * 0.95, 4.25, z], DARK, undefined, 8);
  kit.light([0.24, 0.16, 0.24], [x - side * 0.95, 4.1, z], "#ffdf9a");
  kit.solid([0.25, 4.4, 0.25], [x, 2.2, z]);
}

function barrels(kit: LevelKit): void {
  for (const [x, z, c] of [[0, 0, "#7a3f2c"], [0.75, 0.2, "#4f6a5a"], [0.3, 0.75, "#8a6a3c"]] as const) {
    kit.tube([0.62, 0.95, 0.62], [x, 0.48, z], c);
    for (const y of [0.25, 0.7]) kit.tube([0.66, 0.05, 0.66], [x, y, z], DARK);
  }
  kit.solid([1.4, 1, 1.4], [0.35, 0.5, 0.3]);
}

function crateStack(kit: LevelKit): void {
  const crate = (x: number, y: number, z: number, s: number, r: number) => kit.at(x, y, z, r, () => {
    kit.box([s, s, s], [0, s / 2, 0], "#9a7248");
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box([s + 0.03, 0.09, 0.09], [0, s / 2 + (a * s) / 2.15, (b * s) / 2.05], WOOD);
  });
  crate(0, 0, 0, 0.95, 0);
  crate(1.02, 0, 0.12, 0.8, 0.3);
  crate(0.35, 0.95, 0.05, 0.7, 0.5);
  kit.solid([2, 1.4, 1.1], [0.45, 0.7, 0.05]);
}

function table(kit: LevelKit): void {
  kit.tube([1.1, 0.07, 1.1], [0, 0.78, 0], WOOD);
  kit.tube([0.14, 0.78, 0.14], [0, 0.39, 0], DARK);
  for (const [x, z] of [[0.95, 0], [-0.8, 0.5], [-0.2, -0.95]]) kit.tube([0.4, 0.46, 0.4], [x, 0.23, z], "#6b4a30");
  for (const [x, z, c] of [[0.2, 0.1, "#b8772f"], [-0.25, -0.15, "#cfe6e8"]] as const) kit.tube([0.09, 0.15, 0.1], [x, 0.89, z], c);
  kit.solid([1, 0.8, 1], [0, 0.4, 0]);
}

function tent(kit: LevelKit, color: string): void {
  for (const s of [-1, 1]) kit.box([0.06, 2.5, 3.2], [s * 0.78, 1.02, 0], color, [0, 0, s * 0.65]);
  kit.box([0.08, 0.08, 3.5], [0, 2.02, 0], WOOD);
  kit.box([1.5, 0.18, 2.4], [0, 0.1, 0], "#7a6a8a");
  kit.solid([2.2, 1.6, 3], [0, 0.8, 0]);
}

function cart(kit: LevelKit, solid: boolean): void {
  kit.box([1.4, 0.9, 2.1], [0, 0.85, 0], RUST);
  kit.box([1.55, 0.12, 2.25], [0, 1.3, 0], DARK);
  kit.rock([1.3, 0.8, 1.9], [0, 1.35, 0], "#6f5560", 8);
  for (const x of [-0.7, 0.7]) for (const z of [-0.65, 0.65]) kit.tube([0.5, 0.12, 0.5], [x, 0.27, z], DARK, [0, 0, Math.PI / 2]);
  if (solid) kit.solid([1.5, 1.5, 2.2], [0, 0.75, 0]);
}

// ── What moves ──────────────────────────────────────────────────────────────

function buildCrates(scene: Scene, shadows: ShadowGenerator): PhysicsBody[] {
  const mat = new StandardMaterial("crate", scene);
  mat.diffuseColor = Color3.FromHexString("#8a6844");
  mat.specularColor = Color3.Black();
  const places: [number, number, number][] = [[-9, 0.5, 40], [-8, 0.5, 40.4], [-8.6, 1.5, 40.1], [9.5, 0.5, 33], [10, 0.5, 34.1], [3.4, 0.5, 43], [-13, 0.5, 29]];
  return places.map(([x, y, z], i) => {
    const c = MeshBuilder.CreateBox(`crate${i}`, { size: 0.95 }, scene);
    const bands = [-0.4, 0.4].map((dy) => {
      const b = MeshBuilder.CreateBox("band", { width: 0.99, height: 0.1, depth: 0.99 }, scene);
      b.position.y = dy;
      b.parent = c;
      b.material = mat;
      return b;
    });
    for (const m of [c, ...bands]) {
      m.material = mat;
      m.receiveShadows = true;
      shadows.addShadowCaster(m);
    }
    c.position.set(x, y, z);
    c.rotation.y = i * 0.7;
    return makeCrate(c, scene);
  });
}

export function buildGate(scene: Scene, glow: GlowLayer, x = 0, z = 22, color = new Color3(1, 0.35, 0.2)): (open: boolean) => void {
  const mat = new StandardMaterial("gate", scene);
  mat.disableLighting = true;
  mat.emissiveColor = color;
  mat.alpha = 0.5;
  mat.backFaceCulling = false;
  const bars = Array.from({ length: 7 }, (_, i) => {
    const b = MeshBuilder.CreateBox("gateBar", { width: 6.4, height: 0.12, depth: 0.08 }, scene);
    b.position.set(x, 0.5 + i * 0.6, z);
    b.material = mat;
    b.isPickable = false;
    return b;
  });
  void glow;
  const wall = MeshBuilder.CreateBox("gate", { width: 6.6, height: 6, depth: 0.5 }, scene);
  wall.position.set(x, 3, z);
  wall.isVisible = false;
  const solid = makeStatic(wall, scene);
  return (open) => {
    solid.shape.filterMembershipMask = open ? 0 : LAYER.world;
    for (const b of bars) b.setEnabled(!open);
  };
}

function buildWheel(scene: Scene, shadows: ShadowGenerator): TransformNode {
  const mat = new StandardMaterial("wheel", scene);
  mat.diffuseColor = Color3.FromHexString(DARK);
  const rim = MeshBuilder.CreateTorus("wheel", { diameter: 2.6, thickness: 0.18, tessellation: 28 }, scene);
  rim.rotation.z = Math.PI / 2;
  const spokes = [0, 1, 2].map((i) => {
    const s = MeshBuilder.CreateBox("spoke", { width: 0.1, height: 2.5, depth: 0.12 }, scene);
    s.rotation.x = (i * Math.PI) / 3;
    return s;
  });
  const m = Mesh.MergeMeshes([rim, ...spokes], true) as Mesh;
  m.material = mat;
  m.position.set(14, 12.4, 43.2);
  shadows.addShadowCaster(m);
  return m;
}

/** Specks drifting in the low sun. They travel along with you. */
function buildDust(scene: Scene): Mesh {
  const rand = random(21);
  const specks = Array.from({ length: 130 }, () => {
    const s = MeshBuilder.CreatePlane("speck", { size: 0.025 + rand() * 0.035 }, scene);
    const [a, r] = [rand() * Math.PI * 2, 2 + rand() * 20];
    s.position.set(Math.cos(a) * r, 0.3 + rand() * 5, Math.sin(a) * r);
    s.rotation.set(rand() * 6, rand() * 6, 0);
    return s;
  });
  const dust = Mesh.MergeMeshes(specks, true) as Mesh;
  const mat = new StandardMaterial("dust", scene);
  mat.disableLighting = true;
  mat.emissiveColor = new Color3(1, 0.85, 0.65);
  mat.alpha = 0.5;
  mat.backFaceCulling = false;
  dust.material = mat;
  dust.isPickable = false;
  dust.alwaysSelectAsActiveMesh = true;
  return dust;
}

function buildSky(scene: Scene): Mesh[] {
  const [w, h] = [1024, 512];
  const tex = new DynamicTexture("dusk", { width: w, height: h }, scene, false);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [at, color] of [[0, "#1d2c55"], [0.18, "#39548a"], [0.3, "#6f7fa6"], [0.38, "#c49aa0"], [0.45, "#f0b58c"], [0.5, "#ffd9a6"], [0.53, "#eeb088"], [1, "#a55f42"]] as const) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rand = random(9);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(255,240,220,${rand() * 0.7})`;
    ctx.fillRect(rand() * w, rand() * h * 0.24, 1.3, 1.3);
  }
  for (let i = 0; i < 40; i++) {
    // Thin bands of cloud
    const [x, y, cw] = [rand() * w, h * (0.3 + rand() * 0.16), 60 + rand() * 170];
    const c = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    c.addColorStop(0, `rgba(255,${170 + rand() * 50},150,.3)`);
    c.addColorStop(1, "rgba(255,190,150,0)");
    for (const dx of [-w, 0, w]) {
      ctx.save();
      ctx.translate(x + dx, y);
      ctx.scale(cw, 3 + rand() * 5);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  tex.update();
  const mat = new StandardMaterial("dusk", scene);
  mat.backFaceCulling = false;
  mat.disableLighting = true;
  mat.emissiveTexture = tex;
  mat.fogEnabled = false;
  const dome = MeshBuilder.CreateSphere("sky", { diameter: 900, segments: 20, sideOrientation: 1 }, scene);
  dome.material = mat;
  dome.infiniteDistance = true;

  const far = (name: string, color: string, glowing: string) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(color);
    m.emissiveColor = Color3.FromHexString(glowing);
    m.specularColor = Color3.Black();
    m.fogEnabled = false;
    return m;
  };
  const moon = MeshBuilder.CreateSphere("moon", { diameter: 90, segments: 32 }, scene);
  moon.position.set(120, 135, 330);
  moon.material = far("moon", "#b98a8a", "#4a3a48");
  const small = MeshBuilder.CreateSphere("smallMoon", { diameter: 26, segments: 24 }, scene);
  small.position.set(-90, 160, 330);
  small.material = far("smallMoon", "#9ab0b0", "#3a4650");
  for (const m of [dome, moon, small]) m.isPickable = false;
  return [dome, moon, small];
}
