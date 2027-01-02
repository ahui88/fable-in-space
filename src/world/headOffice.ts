// ─────────────────────────────────────────────────────────────────────────────
// HEAD OFFICE — the last place: Consolidated Everything, where every memo comes from
// and nobody wrote the first one.
//
// South to north, the same plan as the other planets: visitor parking, reception and the
// open-plan floor, a gate, and the boardroom (the arena) with the founder's empty office
// at the far end. The walls are filing cabinets. All of them. Meters, relative to ORIGIN.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, MeshBuilder, StandardMaterial, Vector3, type InstancedMesh, type Scene } from "../core/babylon";
import { CAMPUS_AIR, CAMPUS_SKY } from "../config/campusData";
import { Sky } from "../look/skies";
import { LevelKit, type SignStyle } from "./levelKit";
import { buildGate } from "./miningTown";
import { parkedShip } from "./parkedShip";
import { random, type Lighting, type Place } from "./place";

const ORIGIN = new Vector3(1200, 0, 0);
const CARPET = "#5f7385", DARK = "#3a4450", CREAM = "#e9e4d6", BLUE = "#24507a", WOOD = "#8a5f3f", OAK = "#5a3626", PINK = "#ff5fa2", LEAF = "#4f8a5a", BRASS = "#d9a441", LIGHT = "#aebccb";
const KINDS = { [CARPET]: "carpet", [DARK]: "metal", [CREAM]: "smooth", [BLUE]: "paint", [BRASS]: "metal", [LIGHT]: "paint", [LEAF]: "smooth", "#8d9aa5": "paint", "#7f8d99": "paint", "#98a4ae": "paint", "#76858f": "paint", "#b6c0c8": "paint", "#6b2f3a": "carpet", "#7a3844": "carpet", "#2f4a6a": "carpet", "#8c3f3a": "carpet", "#8fa3b5": "carpet", "#77828e": "concrete" } as const;
const CORP: SignStyle = { ink: "#eaf6ff", paper: "#24507a" };
const NOTE: SignStyle = { ink: "#2c3550", paper: "#f4f1e6" };
const PLAQUE: SignStyle = { ink: "#3b2f1c", paper: "#e0a63a" };
const HAPPY: SignStyle = { ink: "#ffffff", paper: "#ff5fa2" };

export const OFFICE_AT = ORIGIN;
const ENDINGS = ["close", "chair", "loop", "nan"];

export interface HeadOffice extends Place {
  /** For the lifelike look (real/campus.ts), which has shapes of its own. */
  campus: {
    /** Put today's look away, or bring it back. What you bump into stays. */
    veil: (on: boolean) => void;
    /** What the story shows now: the founder's chair, the bought view, an ending. */
    isShown: (group: string) => boolean;
  };
}

export function buildHeadOffice(scene: Scene, lighting: Lighting): HeadOffice {
  const { shadows, glow } = lighting;
  const kit = new LevelKit(scene, shadows, 24, KINDS);
  const w = (x: number, z: number, y = 0) => ORIGIN.add(new Vector3(x, y, z));
  kit.at(ORIGIN.x, 0, ORIGIN.z, 0, () => {
    kit.solid([140, 1, 140], [0, -0.5, 0]);
    parkedShip(kit, -39, "#6d7785", "#5a6472", "no pad");
    kit.only("today", () => {
      buildShell(kit);
      buildReception(kit);
      buildFloor(kit);
      buildBoardroom(kit);
    });
    buildEndings(kit);
    kit.only("view", () => buildView(kit));
  });
  kit.finish();
  for (const g of ENDINGS) kit.show(g, false);
  const shown = new Set(["emptyChair", "view"]);
  const today = new Set(scene.meshes);
  const gate = buildGate(scene, glow, ORIGIN.x, 22, new Color3(0.4, 0.75, 1));
  const bars = scene.meshes.find((m) => m.name === "gateBar" && !today.has(m))?.material as StandardMaterial;
  const blue = bars.emissiveColor;
  // A very good day, every day: only for the lifelike look
  const sky = new Sky(scene, CAMPUS_SKY, new Vector3(...CAMPUS_AIR.sun.direction).normalize());
  sky.dome.setEnabled(false);
  lighting.watch(sky);
  glow.addExcludedMesh(sky.dome);
  const memos = buildMemos(scene);
  let time = 0;
  const west = -Math.PI / 2, east = Math.PI / 2;
  const spot = (x: number, z: number, yaw: number) => ({ at: w(x, z), yaw });
  return {
    id: "office",
    air: {
      background: [0.62, 0.7, 0.78],
      fog: { density: 0.008, color: [0.68, 0.75, 0.82] },
      sky: { strength: 1.0, color: [0.94, 0.97, 1], ground: [0.45, 0.48, 0.55] },
      sun: { strength: 1.0, color: [1, 0.98, 0.93], direction: [0.35, -1, 0.3] },
    },
    spawnPoint: w(0, -27.6, 1.2),
    shadows, glow, crates: [],
    halfSize: 18,
    navCenter: w(0, 34),
    enemySpawns: [w(-13, 40), w(13, 40), w(-14, 31), w(14, 31), w(-6, 41), w(6, 41)],
    dummySpot: null,
    people: {
      wren: spot(0, -13.2, Math.PI),
      barnaby: spot(-8.6, 2.6, east),
      ottoline: spot(9.4, 7.4, west),
      hollis: spot(3.4, 17.2, Math.PI + 0.5),
    },
    usables: [
      { id: "ship", at: w(0, -32.4), reach: 2.3 },
      { id: "desk", at: w(0, 41.8), reach: 3.4 },
    ],
    door: { at: w(0, -27.6, 1.2), yaw: 0 },
    wake: { at: w(12.4, -19.4, 1.2), yaw: -1.2 },
    digs: [w(-17, -30), w(16.4, 14.6), w(-15.6, 17.6)],
    gateSpot: w(0, 25.5),
    isInYard: (p) => p.z > 24.2 && p.z < 47 && Math.abs(p.x - ORIGIN.x) < 18,
    setGate: gate,
    show: (group, visible) => {
      if (visible) shown.add(group);
      else shown.delete(group);
      if (group === "memos") for (const m of memos.all) m.setEnabled(visible);
      else kit.show(group, visible);
    },
    campus: {
      isShown: (group) => shown.has(group),
      veil: (on) => {
        kit.veil(["today", "view", "emptyChair", ...ENDINGS], on);
        sky.dome.setEnabled(on);
        bars.emissiveColor = on ? new Color3(1, 0.3, 0.62) : blue;
      },
    },
    update: (dt) => {
      time += dt;
      memos.move(time);
    },
  };
}

/** A wall of drawers. Somewhere in there is the form you need. */
function cabinets(kit: LevelKit, x: number, z: number, length: number, along: "x" | "z", face: number, seed: number, h = 9): void {
  const rand = random(seed);
  const wide = 2.4;
  const n = Math.round(length / wide);
  for (let i = 0; i < n; i++) {
    const at = (i - (n - 1) / 2) * (length / n);
    const tall = h + Math.floor(rand() * 4) * 1.1;
    const [px, pz] = along === "x" ? [x + at, z] : [x, z + at];
    const yaw = along === "x" ? (face > 0 ? Math.PI : 0) : face > 0 ? -Math.PI / 2 : Math.PI / 2;
    kit.at(px, 0, pz, yaw, () => {
      kit.box([length / n - 0.06, tall, 1.6], [0, tall / 2, 0], ["#8d9aa5", "#7f8d99", "#98a4ae", "#76858f"][Math.floor(rand() * 4)]);
      for (let y = 0.65; y < tall - 0.3; y += 1.15) {
        const open = rand() < 0.07 ? 0.7 : 0;
        kit.box([length / n - 0.3, 1.02, 0.08 + open], [0, y, -0.82 - open / 2], "#b6c0c8");
        kit.box([0.6, 0.08, 0.08], [0, y - 0.1, -0.9 - open], DARK);
        kit.box([0.7, 0.26, 0.03], [0, y + 0.22, -0.88 - open], CREAM);
        if (open) kit.box([1.6, 0.5, 0.5], [0, y + 0.42, -1.1], "#f4f1e6");
      }
    });
  }
  kit.solid(along === "x" ? [length, 14, 1.8] : [1.8, 14, length], [x, 7, z]);
}

/** Somebody's planet, bought for the corridor. (config/paintData.ts) */
function buildView(kit: LevelKit): void {
  kit.at(-21.2, 0, -17.6, -Math.PI / 2, () => {
    for (const s of [-1, 1]) kit.box([0.12, 2.7, 0.12], [s * 1.2, 1.35, 0.1], OAK, [0.08, 0, s * -0.06]);
    kit.box([3.4, 2.1, 0.12], [0, 1.95, 0], BRASS);
    kit.box([3, 1.75, 0.06], [0, 1.95, -0.06], "#e8b878");
    kit.box([3, 0.6, 0.07], [0, 1.37, -0.065], "#5f8f3f");
    kit.box([1.1, 0.2, 0.07], [0.5, 1.6, -0.07], "#5a9ab4");
    kit.box([0.5, 0.4, 0.07], [-0.9, 1.75, -0.075], "#f1ead8");
    kit.box([0.62, 0.14, 0.07], [-0.9, 1.99, -0.08], "#b8563a", [0, 0, 0.1]);
    for (let i = 0; i < 4; i++) kit.box([0.9 - i * 0.12, 0.05, 0.07], [0.3 + i * 0.1, 2.3 + i * 0.11, -0.07], "#fff0b0", [0, 0, 0.12 * i - 0.2]);
    kit.sign("A VIEW\n(PLEASE DON'T ENJOY IT DURING WORKING HOURS)", 2.4, 0.42, [0, 0.72, -0.1], NOTE);
    kit.solid([3.4, 3, 0.5], [0, 1.5, 0]);
  });
}

function plant(kit: LevelKit, x: number, z: number): void {
  kit.tube([0.8, 0.7, 1], [x, 0.35, z], CREAM);
  for (let i = 0; i < 9; i++) kit.box([0.2, 1.3, 0.03], [x + Math.sin(i * 0.7) * 0.28, 1.3 + (i % 3) * 0.12, z + Math.cos(i * 0.7) * 0.28], i % 2 ? LEAF : "#3f7a4c", [Math.cos(i * 0.7) * 0.45, 0, Math.sin(i * 0.7) * -0.45]);
  kit.solid([0.9, 1.6, 0.9], [x, 0.8, z]);
}

function buildShell(kit: LevelKit): void {
  kit.box([52, 0.04, 26], [0, 0.0, -33.5], "#77828e");
  kit.box([48, 0.05, 42], [0, 0.01, 1.2], CARPET);
  for (let x = -23; x <= 23; x += 2) for (let z = -19; z <= 21; z += 2) if ((x + z) % 4 === 0) kit.box([1.9, 0.012, 1.9], [x, 0.04, z], "#566a7c");
  kit.box([38, 0.05, 26], [0, 0.012, 35], "#6b2f3a");
  kit.box([35, 0.012, 23], [0, 0.045, 35], "#7a3844");
  kit.box([5, 0.03, 40], [0, 0.05, 1], "#8fa3b5");
  cabinets(kit, -24.6, -12, 68, "z", 1, 3);
  cabinets(kit, 24.6, -12, 68, "z", -1, 4);
  cabinets(kit, 0, -47, 49, "x", 1, 5);
  cabinets(kit, -19.8, 34.6, 25, "z", 1, 6, 7);
  cabinets(kit, 19.8, 34.6, 25, "z", -1, 7, 7);
  cabinets(kit, -13, 48, 14, "x", -1, 8, 8);
  cabinets(kit, 13, 48, 14, "x", -1, 9, 8);
  for (const s of [-1, 1]) cabinets(kit, s * 22, 22.6, 4.8, "x", -1, 10 + s, 7); // no way round the boardroom
  kit.solid([60, 14, 2], [0, 7, 52]);
  // The ceiling: only lamps, hanging from more cabinets, presumably
  for (let x = -18; x <= 18; x += 9) for (let z = -40; z <= 44; z += 9) {
    kit.light([4.4, 0.1, 0.8], [x, 9.4, z], LIGHT);
    kit.box([4.8, 0.2, 1.1], [x, 9.55, z], "#c9d2da");
    for (const s of [-1, 1]) kit.box([0.05, 6, 0.05], [x + s * 1.9, 12.6, z], DARK);
  }
  // Parking
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box([0.2, 0.03, 6], [s * (10 + i * 3.4), 0.03, -38], "#f4f1e6");
  kit.sign("VISITOR PARKING\n(MAX. 10 MINUTES, MIN. 3 FORMS)", 6.4, 1.3, [-14, 3.2, -45.6], CORP, [0, Math.PI, 0]);
  kit.sign("RESERVED FOR THE FOUNDER", 4, 0.6, [15.2, 2.4, -45.6], NOTE, [0, Math.PI, 0]);
  kit.box([2.4, 0.5, 5.6], [15.2, 0.6, -38], "#a8503a"); // his boat. Of course he had a boat.
  kit.box([2, 0.5, 4.6], [15.2, 1.0, -38.2], WOOD);
  kit.box([1.2, 0.8, 1.4], [15.2, 1.6, -39], CREAM);
  kit.solid([2.6, 2, 6], [15.2, 1, -38]);
  kit.sign("“WIFE”", 1.2, 0.3, [13.94, 0.8, -38], NOTE, [0, Math.PI / 2, 0]);
}

function buildReception(kit: LevelKit): void {
  for (const s of [-1, 1]) {
    kit.block([14, 5.4, 0.5], [s * 13.6, 2.7, -20.4], "#c4ced6");
    kit.box([14.1, 0.4, 0.6], [s * 13.6, 5.4, -20.4], BLUE);
    kit.box([14.1, 0.3, 0.56], [s * 13.6, 0.15, -20.4], DARK);
    kit.block([1.1, 7, 1.1], [s * 6, 3.5, -20.4], "#dfe6ec");
    for (let i = 0; i < 3; i++) kit.light([2.6, 2.2, 0.05], [s * (9.6 + i * 3.8), 2.8, -20.68], "#7f9fb8");
    plant(kit, s * 7.6, -22);
  }
  kit.box([13.2, 1.7, 0.8], [0, 7.8, -20.4], BLUE);
  kit.sign("CONSOLIDATED EVERYTHING", 12, 1.3, [0, 7.8, -20.86], CORP);
  kit.sign("YOUR WORLD. OUR PROPERTY.", 6, 0.5, [0, 6.6, -20.86], NOTE);
  // The desk
  kit.at(0, 0, -14.6, 0, () => {
    kit.block([7, 1.15, 1.1], [0, 0.58, 0], CREAM);
    kit.box([7.3, 0.12, 1.35], [0, 1.2, 0], BLUE);
    kit.light([6.6, 0.08, 0.05], [0, 0.35, -0.58], "#6fb8e8");
    kit.box([0.5, 0.3, 0.36], [1.6, 1.4, 0], DARK);
    kit.box([0.4, 0.1, 0.2], [1.6, 1.6, 0], "#c94f4f");
    kit.ball([0.2, 0.14, 0.2], [-1.7, 1.32, -0.1], BRASS);
    for (let i = 0; i < 6; i++) kit.box([0.5, 0.05, 0.36], [2.7, 1.29 + i * 0.05, 0], "#f4f1e6", [0, i * 0.15, 0]);
    kit.sign("RECEPTION", 2.6, 0.5, [0, 0.72, -0.6], CORP);
  });
  for (const x of [-15.2, -12.6, -10]) kit.at(x, 0, -17.6, Math.PI, () => {
    kit.box([1.4, 0.4, 1.2], [0, 0.35, 0], "#4f6f8a");
    kit.box([1.4, 1, 0.3], [0, 0.9, 0.5], "#4f6f8a");
    kit.solid([1.4, 1.2, 1.3], [0, 0.6, 0]);
  });
  kit.sign("NOBODY SITS HERE", 1.3, 0.3, [-12.6, 1.6, -18.2], NOTE, [0, Math.PI, 0]);
  // First aid: the clinic has a franchise here, too
  kit.at(14.6, 0, -18.4, 0, () => {
    kit.box([3, 0.5, 1.4], [0, 0.45, 0], "#f1efe8");
    kit.box([0.6, 0.2, 1.2], [1.1, 0.8, 0], "#ffffff");
    kit.light([0.7, 0.2, 0.05], [0, 2.4, -1.72], "#ff5648");
    kit.light([0.2, 0.7, 0.05], [0, 2.4, -1.72], "#ff5648");
    kit.solid([3, 0.9, 1.4], [0, 0.45, 0]);
  });
  // The founder, larger than life and slightly out of focus
  kit.at(-24.6 + 1.05, 0, -4, -Math.PI / 2, () => {
    kit.box([4.4, 5.4, 0.2], [0, 4.6, 0], BRASS);
    kit.box([3.9, 4.9, 0.1], [0, 4.6, -0.1], "#3f5f6a");
    kit.box([2.4, 1.6, 0.06], [0, 2.95, -0.17], "#3f9f7a");
    kit.box([1.25, 1.55, 0.08], [0, 4.7, -0.18], "#c98f6b");
    kit.box([1.3, 0.6, 0.1], [0, 4.05, -0.2], "#8a7a62"); // the beard
    kit.box([1.5, 0.4, 0.1], [0, 5.5, -0.2], "#6b4a34"); // the cap
    kit.box([1.2, 0.12, 0.2], [0, 5.3, -0.26], "#6b4a34");
    for (const s of [-1, 1]) kit.box([0.16, 0.12, 0.04], [s * 0.27, 4.9, -0.24], "#2a1a14");
    kit.box([0.4, 0.06, 0.04], [0, 4.2, -0.26], "#7a3a30");
    kit.sign("OUR FOUNDER\nBACK SOON", 2.2, 0.6, [0, 1.55, -0.1], PLAQUE);
  });
}

function cubicle(kit: LevelKit, x: number, z: number, yaw: number, seed: number): void {
  const rand = random(seed);
  kit.at(x, 0, z, yaw, () => {
    kit.box([3, 1.6, 0.1], [0, 0.8, 1.2], "#93a5b4");
    for (const s of [-1, 1]) kit.box([0.1, 1.6, 2.4], [s * 1.5, 0.8, 0], "#93a5b4");
    kit.box([2.8, 0.08, 1], [0, 0.78, 0.6], CREAM);
    kit.box([0.8, 0.56, 0.1], [0, 1.2, 0.75], DARK);
    kit.light([0.7, 0.46, 0.03], [0, 1.2, 0.68], ["#9fe8ff", "#bfe0a8", "#ffd9a0"][Math.floor(rand() * 3)]);
    for (let i = 0; i < 4 + rand() * 7; i++) kit.box([0.44, 0.04, 0.32], [0.95, 0.84 + i * 0.045, 0.55], "#f4f1e6", [0, rand() * 0.5, 0]);
    kit.tube([0.12, 0.16, 0.14], [-0.9, 0.9, 0.5], ["#c94f4f", "#3f7f7d", BRASS][Math.floor(rand() * 3)]);
    kit.tube([0.6, 0.1, 0.6], [0, 0.5, -0.3], "#4a5a6e");
    kit.box([0.55, 0.65, 0.1], [0, 0.95, -0.6], "#4a5a6e");
    kit.tube([0.1, 0.5, 0.1], [0, 0.25, -0.3], DARK);
    kit.solid([3.1, 1.6, 1.6], [0, 0.8, 0.5]);
  });
}

function buildFloor(kit: LevelKit): void {
  for (const [i, [x, z]] of ([[-19.6, -9], [-19.6, 2], [-19.6, 9], [-15.8, -9], [19.6, -9], [19.6, -4], [19.6, 1], [15.8, -9], [15.8, -4]] as const).entries()) cubicle(kit, x, z, i % 2 ? Math.PI : 0, i + 40);
  // Memos: where every tube ends, and begins
  kit.at(-10.6, 0, 2.6, 0, () => {
    kit.block([1.2, 1, 5], [0, 0.5, 0], WOOD);
    kit.box([1.4, 0.1, 5.2], [0, 1.04, 0], OAK);
    const rand = random(12);
    for (let i = 0; i < 40; i++) kit.box([0.44, 0.03, 0.32], [(rand() - 0.5) * 0.7, 1.1 + Math.floor(i / 6) * 0.06, -2.1 + (i % 6) * 0.82], ["#f4f1e6", "#e8e2cf", "#ffffff"][i % 3], [0, rand() * 3, 0]);
    kit.sign("MEMOS: IN", 1.6, 0.4, [0.62, 0.6, -1.4], NOTE, [0, -Math.PI / 2, 0]);
    kit.sign("MEMOS: ALSO IN", 1.8, 0.4, [0.62, 0.6, 1.3], NOTE, [0, -Math.PI / 2, 0]);
    for (const z of [-1.6, 0, 1.6]) {
      kit.tube([0.5, 6, 0.5], [-0.9, 5.4, z], "#bcd8e8", undefined, 10);
      kit.tube([0.62, 0.3, 0.62], [-0.9, 2.4, z], BRASS, undefined, 10);
    }
  });
  for (const [x, y, z, l, turn] of [[-11.5, 8.3, 9, 26, 0], [3, 8.3, 4.2, 30, 1], [3, 8.7, 1, 30, 1]] as const) kit.tube([0.5, l, 0.5], [x, y, z], "#bcd8e8", turn ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], 10);
  // Happiness Research
  kit.at(12.6, 0, 7.4, 0, () => {
    kit.block([2.6, 1, 4.4], [0.6, 0.5, 0], "#f4f7fa");
    for (const z of [-1.5, 0, 1.5]) {
      kit.box([0.7, 0.55, 0.55], [0.4, 1.3, z], "#f0e6d2");
      kit.box([0.74, 0.1, 0.59], [0.4, 1.3, z], PINK);
      kit.light([0.05, 0.16, 0.16], [0.03, 1.36, z], "#ffd05a");
    }
    kit.sign("HAPPINESS RESEARCH", 3.4, 0.6, [1.4, 3.2, 0], HAPPY, [0, Math.PI / 2, 0]);
    kit.sign("DAYS SINCE LAST FROWN: 0", 2.6, 0.4, [1.4, 2.55, 0], NOTE, [0, Math.PI / 2, 0]);
    kit.box([0.12, 3.6, 4.8], [1.9, 1.8, 0], "#c4ced6");
    kit.solid([0.3, 3.6, 4.8], [1.9, 1.8, 0]);
  });
  // Water cooler, where all the real decisions are made
  kit.at(8, 0, -6.4, 0, () => {
    kit.box([0.6, 1.1, 0.6], [0, 0.55, 0], "#eef3f7");
    kit.tube([0.5, 0.75, 0.5], [0, 1.5, 0], "#7fc4ea");
    kit.solid([0.6, 1.9, 0.6], [0, 0.95, 0]);
  });
  kit.at(5.6, 0, 17.6, 0, () => {
    kit.tube([0.5, 0.5, 0.6], [0, 0.25, 0], "#e0b03a");
    kit.tube([0.05, 1.7, 0.05], [0.1, 0.95, 0], WOOD, [0.18, 0, -0.1]);
    kit.sign("MIND THE FLOOR", 0.8, 0.5, [-1.1, 0.4, 0], { ink: "#2a1608", paper: "#ffd23d" }, [-0.25, 0, 0]);
  });
  // Posters
  kit.sign("HANG IN THERE.\nOR ELSE.", 2.6, 1.3, [23.64, 3.6, -14], NOTE, [0, Math.PI / 2, 0]);
  kit.sign("THERE IS NO “I” IN TEAM\nWE HAD IT REMOVED", 4.2, 1.3, [23.64, 3.6, -1], CORP, [0, Math.PI / 2, 0]);
  kit.sign("YOU ARE A VALUED NUMBER", 4.2, 0.8, [-23.64, 3.6, 13], CORP, [0, -Math.PI / 2, 0]);
  kit.sign("LUNCH: 12:10 – ", 2.6, 0.7, [23.64, 3.4, 14], NOTE, [0, Math.PI / 2, 0]);
  for (const [x, z] of [[-5.4, -9], [5.4, -9], [-5.4, 14], [22, 18], [-22, 18]]) plant(kit, x, z);
}

function buildBoardroom(kit: LevelKit): void {
  for (const s of [-1, 1]) {
    kit.block([15.4, 5, 0.6], [s * 11.75, 2.5, 22], OAK);
    kit.box([15.5, 0.3, 0.8], [s * 11.75, 5.1, 22], BRASS);
    for (let i = 0; i < 5; i++) for (const z of [21.66, 22.34]) kit.box([2.2, 3.4, 0.08], [s * (5.6 + i * 3), 2.5, z], "#6b4330");
    kit.block([1.1, 6.4, 1.1], [s * 3.8, 3.2, 22], OAK);
    kit.ball([0.9, 0.9, 0.9], [s * 3.8, 6.8, 22], BRASS);
  }
  kit.box([8.6, 0.7, 0.9], [0, 5.6, 22], OAK);
  kit.sign("BOARDROOM\nMEETING IN PROGRESS SINCE 12:10", 6.4, 1.2, [0, 6.6, 21.7], PLAQUE);
  // The table, in the pieces it was found in: good cover
  for (const [x, z, r, l] of [[-6.4, 32.4, 0.25, 4.2], [6.6, 33.8, -0.3, 4.2], [-11.8, 38.4, 1.2, 3.4], [11.8, 28.6, 1.3, 3.4], [5, 27.8, 0.1, 3]] as const) kit.at(x, 0, z, r, () => {
    kit.block([l, 1.05, 1.3], [0, 0.52, 0], OAK);
    kit.box([l + 0.2, 0.12, 1.5], [0, 1.08, 0], "#7a4a30");
    kit.box([0.44, 0.03, 0.32], [l * 0.2, 1.16, 0.2], "#ffffff", [0, 0.4, 0]);
    kit.tube([0.13, 0.2, 0.15], [-l * 0.25, 1.24, 0], "#c9d2da");
  });
  // Chairs, very ordinary ones
  for (const [x, z, r] of [[-9.6, 30.6, 0.6], [9.4, 36.4, 2.2], [-3.4, 28, 3], [13.6, 34, 1.1], [-14.6, 29.6, 0.2]]) kit.at(x, 0, z, r, () => {
    kit.box([0.8, 0.14, 0.8], [0, 0.55, 0], "#22282f");
    kit.box([0.8, 1, 0.12], [0, 1.1, 0.4], "#22282f", [-0.12, 0, 0]);
    kit.tube([0.12, 0.5, 0.12], [0, 0.28, 0], DARK);
    kit.solid([0.8, 1.5, 0.8], [0, 0.75, 0]);
  });
  kit.sign("PROFITS", 2.4, 0.5, [-17.5, 5.3, 33], NOTE, [0, -Math.PI / 2, 0]);
  for (let i = 0; i < 7; i++) kit.box([0.1, 0.5 + i * 0.45, 0.6], [-18.6, 1.3 + (i * 0.45) / 2, 30 + i], ["#3fa46c", "#e0b03a"][i % 2]);
  // The top office. One desk, one pen, one sandwich shape in the dust.
  kit.box([12, 0.24, 7.4], [0, 0.12, 44.6], OAK);
  kit.solid([12, 0.24, 7.4], [0, 0.12, 44.6]);
  kit.box([11.6, 0.04, 7], [0, 0.26, 44.6], "#2f4a6a");
  kit.block([12, 8.6, 0.8], [0, 4.3, 48.4], OAK);
  kit.box([8.4, 4.6, 0.1], [0, 4.6, 47.96], "#dcecf8"); // no lamp: its glow would shine through whoever stands in front
  for (const x of [-4.2, -1.4, 1.4, 4.2]) kit.box([0.2, 4.8, 0.16], [x, 4.6, 47.88], OAK);
  for (const y of [2.3, 4.6, 6.9]) kit.box([8.6, 0.2, 0.16], [0, y, 47.88], OAK);
  kit.sign("THE FOUNDER", 3.4, 0.6, [0, 8.1, 47.9], PLAQUE);
  kit.at(0, 0.24, 43.8, 0, () => {
    kit.block([4.4, 1, 1.5], [0, 0.5, 0], "#7a4a30");
    kit.box([4.7, 0.12, 1.75], [0, 1.05, 0], OAK);
    kit.box([0.6, 0.02, 0.42], [-0.2, 1.12, -0.3], "#ffffff", [0, 0.1, 0]);
    kit.box([0.04, 0.04, 0.42], [0.35, 1.14, -0.3], "#c23b3b", [0, 0.7, 0]);
    kit.box([0.5, 0.3, 0.3], [1.5, 1.26, 0], DARK);
    kit.sign("GONE TO LUNCH", 1.4, 0.34, [0, 0.62, -0.78], NOTE);
  });
  // The chair behind it: empty, until it isn't
  kit.only("emptyChair", () => kit.at(0, 0.24, 45.9, 0, () => {
    kit.box([1.4, 0.3, 1.3], [0, 0.75, 0], "#7a2230");
    kit.box([1.5, 2.3, 0.3], [0, 1.9, 0.6], "#7a2230", [0.08, 0, 0]);
    kit.box([1.7, 0.2, 0.4], [0, 3.1, 0.7], "#4a2c1c", [0.08, 0, 0]);
    for (const s of [-1, 1]) {
      kit.box([0.22, 0.16, 1.2], [s * 0.8, 1.25, 0], "#4a2c1c");
      kit.ball([0.3, 0.3, 0.3], [s * 0.8, 3.25, 0.72], BRASS);
    }
    kit.tube([0.2, 0.6, 0.2], [0, 0.35, 0], BRASS);
    // Forty years of spiders
    for (let i = 0; i < 5; i++) kit.box([0.012, 1.5, 0.012], [-0.6 + i * 0.12, 2.3, 0.2], "#ffffff", [0.5, 0, 0.5 + i * 0.12]);
  }));
  kit.solid([5, 3, 3.6], [0, 1.5, 46.4]); // nobody hides behind the desk
}

function buildEndings(kit: LevelKit): void {
  const banner = (words: string, style: SignStyle) => {
    for (const s of [-1, 1]) kit.box([0.14, 5.4, 0.14], [s * 5, 2.7, 15.4], DARK);
    kit.sign(words, 9.4, 1.1, [0, 4.8, 15.35], style);
  };
  const rand = random(19);
  kit.only("close", () => {
    banner("LUNCH IS OVER. GO HOME", { ink: "#1f5c3a", paper: "#fdf3cf" });
    for (let i = 0; i < 12; i++) kit.at(-10 + rand() * 20, 0, -6 + rand() * 18, rand() * 3, () => {
      kit.box([0.7, 0.45, 0.5], [0, 0.22, 0], "#b98a5a");
      kit.box([0.12, 0.5, 0.03], [0.1, 0.6, 0], LEAF, [0.2, 0, 0.2]);
    });
  });
  kit.only("chair", () => {
    banner("UNDER OLD MANAGEMENT. NEW BOSS", CORP);
    for (const [x, z, yaw] of [[-23.6, 5, -Math.PI / 2], [23.6, 7, Math.PI / 2]] as const) kit.at(x, 0, z, yaw, () => {
      kit.box([2.6, 3.2, 0.14], [0, 4, 0], BRASS);
      kit.box([2.2, 2.8, 0.1], [0, 4, -0.06], "#6b2f3a");
      kit.box([0.95, 1.15, 0.08], [0, 4.1, -0.14], "#c98f6b");
      kit.box([1.05, 0.34, 0.1], [0, 4.67, -0.16], "#5c3a28");
      for (const s of [-1, 1]) kit.light([0.14, 0.12, 0.04], [s * 0.2, 4.2, -0.2], "#ff2a1a");
      kit.box([0.5, 0.07, 0.04], [0, 3.75, -0.19], "#7a3a30");
      kit.sign("HE SEES YOU SMILING", 2.4, 0.4, [0, 2.1, -0.05], PLAQUE);
    });
  });
  kit.only("loop", () => {
    banner("RE: RE: RE: RE: RE: RE: WELCOME", NOTE);
    for (let i = 0; i < 90; i++) kit.box([0.44, 0.015, 0.32], [-14 + rand() * 28, 0.07 + rand() * 0.05, -10 + rand() * 28], ["#ffffff", "#f4f1e6", "#e8e2cf"][i % 3], [0, rand() * 6, 0]);
    for (const [x, z] of [[-7, 9], [7.6, 1], [-6.6, -4]]) for (let i = 0; i < 26; i++) kit.box([0.5, 0.05, 0.38], [x + (rand() - 0.5) * 0.5, 0.05 + i * 0.05, z + (rand() - 0.5) * 0.5], "#f4f1e6", [0, rand() * 6, 0]);
  });
  kit.only("nan", () => {
    banner("SHOES OFF. THIS MEANS YOU", { ink: "#7a2f1c", paper: "#f0dfb4" });
    for (const [x, z] of [[-6.6, 9], [6.8, 1.4]]) kit.at(x, 0, z, 0, () => {
      kit.tube([1.5, 0.08, 1.5], [0, 0.78, 0], WOOD, undefined, 16);
      kit.tube([0.5, 0.78, 0.2], [0, 0.39, 0], DARK);
      kit.tube([0.62, 0.42, 0.66], [0, 1.03, 0], "#3a3a44", undefined, 14);
      kit.tube([0.58, 0.03, 0.58], [0, 1.24, 0], "#b06a2f", undefined, 14);
      kit.solid([1.3, 1, 1.3], [0, 0.5, 0]);
    });
    for (let i = 0; i < 9; i++) kit.box([0.14, 0.12, 0.34], [-3.6 + (i % 3) * 0.5, 0.1, -18 + Math.floor(i / 3) * 0.5], ["#8c3f3a", "#3a4450", "#e0b03a"][i % 3], [0, rand() * 0.6, 0]);
    kit.box([3.4, 0.05, 1.4], [0, 0.07, -22], "#8c3f3a");
    kit.sign("WIPE YOUR FEET", 2.6, 0.6, [0, 0.11, -22], { ink: "#f0dfb4", paper: "#8c3f3a" }, [Math.PI / 2, 0, 0]);
  });
}

/** Paper that never lands: it flies along the tubes and back. */
function buildMemos(scene: Scene): { all: InstancedMesh[]; move: (time: number) => void } {
  const mat = new StandardMaterial("memo", scene);
  mat.emissiveColor = new Color3(0.55, 0.55, 0.5);
  mat.specularColor = Color3.Black();
  mat.backFaceCulling = false;
  const sheet = MeshBuilder.CreatePlane("memo", { width: 0.46, height: 0.62, sideOrientation: 2 }, scene);
  sheet.material = mat;
  sheet.isVisible = false;
  sheet.isPickable = false;
  sheet.position.copyFrom(ORIGIN);
  const rand = random(61);
  const flights = Array.from({ length: 34 }, () => ({ speed: 0.05 + rand() * 0.06, at: rand(), x: rand() * 34 - 17, y: 4.6 + rand() * 3.4, turn: rand() * 6, wide: 2 + rand() * 5 }));
  const all = flights.map(() => {
    const m = sheet.createInstance("memo");
    m.isPickable = false;
    return m;
  });
  return {
    all,
    move: (time) => flights.forEach((f, i) => {
      const t = (f.at + time * f.speed) % 1;
      const m = all[i];
      m.position.set(ORIGIN.x + f.x + Math.sin(t * 6.28 + f.turn) * f.wide, f.y + Math.sin(time * 1.3 + f.turn) * 0.4, -18 + t * 38);
      m.rotation.set(Math.sin(time * 2 + f.turn) * 0.7 + 1, time * 0.7 + f.turn, Math.cos(time * 1.7 + f.turn) * 0.5);
    }),
  };
}
