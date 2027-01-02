// ─────────────────────────────────────────────────────────────────────────────
// THE GOLDEN EXIT — the second planet: a casino resort nobody has ever left.
//
// South to north: the landing pad, a red carpet, the casino floor under the open
// night sky, a gold gate, and the High Roller Pit (the arena) with the wheel of house
// rules and the House itself. The same plan as Overtime, so the same story code works.
// Numbers are meters, relative to ORIGIN.
// ─────────────────────────────────────────────────────────────────────────────

import { HOUSE_RULES } from "../config/casinoData";
import { LAKE, LAKE_LIGHT } from "../config/lakeData";
import type { Look } from "../config/looks";
import {
  Color3, Mesh, MeshBuilder, StandardMaterial, Texture, Vector3, Vector4,
  type PhysicsBody, type Scene, type ShadowGenerator,
} from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import type { PBRMaterial } from "../core/babylonModels";
import { Planet, Sky, type PlanetLook, type SkyLook } from "../look/skies";
import { surface, type Kind } from "../look/surface";
import { LevelKit, makeCrate, type SignStyle } from "./levelKit";
import { billboard, buildCliffs, buildGate, jobBoard, plinth } from "./miningTown";
import { parkedShip } from "./parkedShip";
import { random, type Lighting, type Place } from "./place";

/** Where in the one big world this place is. */
export const CASINO_AT = new Vector3(-600, 0, 0);
const ORIGIN = CASINO_AT;
const GOLD = "#e0b03a", WINE = "#5a1a3a", DARK = "#33224a", CREAM = "#f0e2c8", FELT = "#1f6a4c", PINK = "#ff5fa2", CYAN = "#5fd8ff", LILAC = "#b98cff", BULB = "#ffe2a0";
const KINDS = { [GOLD]: "metal", [WINE]: "leather", [DARK]: "smooth", [CREAM]: "smooth", [FELT]: "cloth", "#a3213f": "carpet" } as const;
const NEON: SignStyle = { ink: "#ffe9b0", paper: "#4a1030" };
const POSH: SignStyle = { ink: "#3a1a10", paper: "#ffd98a" };
const BLUE: SignStyle = { ink: "#d8f6ff", paper: "#1a2f5a" };

/** People without a name, or a way out. */
export interface Extra {
  /** Who plays them in the lifelike look (real/cast.ts). */
  id: string;
  look: Look;
  at: Vector3;
  yaw: number;
  /** Only there until the doors open. */
  dances?: boolean;
}

export interface Casino extends Place {
  crowd: Extra[];
  /** For the lifelike look (real/goldenExit.ts), which has shapes of its own. */
  lake: {
    /** Put today's look away, or bring it back. What you bump into stays, plus the pools. */
    veil: (on: boolean) => void;
    /** How it ended here: which banner hangs. */
    ending: () => string;
    isGateOpen: () => boolean;
    dice: Mesh[];
  };
}

export function buildCasino(scene: Scene, lighting: Lighting): Casino {
  const { shadows, glow } = lighting;
  const kit = new LevelKit(scene, shadows, 27, KINDS);
  const w = (x: number, z: number, y = 0) => ORIGIN.add(new Vector3(x, y, z));
  kit.at(ORIGIN.x, 0, ORIGIN.z, 0, () => {
    kit.solid([140, 1, 140], [0, -0.5, 0]);
    buildCliffs(kit, "#4b3a6b", "#35284f", 7);
    parkedShip(kit, -39, "#4a3a5e", "#5c4872");
    kit.only("today", () => {
      buildWay(kit);
      buildFacade(kit);
      buildFloor(kit);
      buildPit(kit);
    });
    kit.only("lake", () => lakeSolids(kit));
    buildDecor(kit);
    buildFame(kit);
  });
  kit.finish();
  for (const g of ["ad0", "ad1", "ad2", "ad2evil", "statue open", "statue partner", "statue swindle"]) kit.show(g, false);
  kit.show("lake", false);
  const floors = buildGrounds(scene);
  const night = buildNight(scene, lighting);
  for (const m of night.meshes) glow.addExcludedMesh(m);
  const today = new Set(scene.meshes);
  const gate = buildGate(scene, glow, ORIGIN.x, 22, new Color3(1, 0.78, 0.25));
  const bars = scene.meshes.filter((m) => m.name === "gateBar" && !today.has(m));
  const wheel = buildWheel(scene);
  const face = buildFace(scene);
  const { crates, dice } = buildDice(scene, shadows);
  const features = scene.meshes.filter((m) => m.name === "house eye" || m.name === "house mouth");
  const ENDINGS = ["queueing", "open", "partner", "swindle"];
  let ending = "queueing";
  let isOpen = false;
  let isVeiled = false;
  let time = 0;
  let from = 0;
  let to = 0;
  let turned = 1;

  const west = -Math.PI / 2, east = Math.PI / 2;
  const spot = (x: number, z: number, yaw: number) => ({ at: w(x, z), yaw });
  return {
    id: "casino",
    air: {
      background: [0.05, 0.03, 0.1],
      fog: { density: 0.006, color: [0.16, 0.09, 0.24] },
      sky: { strength: 1.3, color: [0.86, 0.74, 1], ground: [0.5, 0.26, 0.34] },
      sun: { strength: 1.25, color: [1, 0.84, 0.72], direction: [-0.5, -0.9, 0.35] },
    },
    spawnPoint: w(0, -30, 1.2),
    shadows, glow, crates,
    halfSize: 18,
    navCenter: w(0, 34),
    enemySpawns: [w(-13, 41), w(13, 41), w(-14, 31), w(14, 31), w(-6, 40), w(6, 40)],
    dummySpot: null,
    people: {
      vesper: spot(2.7, -13.2, Math.PI + 0.25),
      lou: spot(-9.2, 5.2, east),
      ferris: spot(-14.6, 6, east),
      odette: spot(12.2, 12.5, west),
      flo: spot(9.2, -5.2, west),
      moss: spot(-4.6, -5.6, Math.PI),
    },
    crowd: buildCrowd(w),
    usables: [
      { id: "ship", at: w(0, -32.4), reach: 2.3 },
      { id: "slots", at: w(10.3, -8), reach: 1.6 }, { id: "slots", at: w(10.3, -2.4), reach: 1.6 }, { id: "slots", at: w(10.3, 0.4), reach: 1.6 },
      { id: "slots", at: w(-10.3, -9.4), reach: 1.6 }, { id: "slots", at: w(-10.3, -6.6), reach: 1.6 }, { id: "slots", at: w(-10.3, -3.8), reach: 1.6 },
      { id: "board", at: w(-5.4, -24.3), reach: 2 },
      { id: "house", at: w(0, 42.6), reach: 3.6 },
      { id: "statue", at: w(6, -26.4), reach: 2.2 },
    ],
    statueSpot: () => spotAt(w(6, -24.6, 1.55)),
    door: { at: w(0, -27.6, 1.2), yaw: 0 },
    wake: { at: w(6.6, -20.5, 1.2), yaw: -0.8 },
    digs: [w(-17.6, -28), w(16, -34), w(14.6, 18.6)],
    gateSpot: w(0, 25.5),
    isInYard: (p) => p.z > 24.2 && p.z < 47 && Math.abs(p.x - ORIGIN.x) < 18,
    setGate: (open) => {
      gate((isOpen = open));
      if (isVeiled) for (const b of bars) b.setEnabled(false);
    },
    show: (group, visible) => {
      kit.show(group, visible);
      if (visible && ENDINGS.includes(group)) ending = group;
    },
    lake: {
      ending: () => ending,
      isGateOpen: () => isOpen,
      dice,
      veil: (on) => {
        isVeiled = on;
        kit.veil(["today", ...ENDINGS], on);
        kit.show("lake", on);
        kit.show("ponds", !on);
        for (const m of [...floors, ...features]) m.setEnabled(!on);
        for (const b of bars) b.setEnabled(!on && !isOpen);
        for (const d of dice) d.isVisible = !on;
        night.calm(on);
      },
    },
    spinWheel: (rule) => {
      from = wheel.rotation.z;
      const slice = (Math.PI * 2) / HOUSE_RULES.length;
      const goal = (rule + 0.5) * slice;
      to = goal + Math.PI * 2 * Math.ceil((from - goal) / (Math.PI * 2) + 3);
      turned = 0;
    },
    update: (dt) => {
      time += dt;
      if (turned < 1) {
        turned = Math.min(1, turned + dt / 1.7);
        wheel.rotation.z = from + (to - from) * (1 - (1 - turned) ** 3);
      }
      face(time);
    },
  };
}

/** What the lifelike look adds to bump into: rims, flower beds and planters. All of it low enough to hop onto. */
function lakeSolids(kit: LevelKit): void {
  const { pools, rim, middle } = LAKE;
  for (const s of [-1, 1]) {
    const [w, l] = [pools.width, pools.length];
    for (const e of [-1, 1]) {
      kit.solid([w + 0.53, rim, 0.55], [s * pools.x, rim / 2, pools.z + (e * l) / 2]);
      kit.solid([0.55, rim, l + 0.5], [s * pools.x + (e * w) / 2, rim / 2, pools.z]);
    }
    for (const z of [21.45, 22.55]) kit.solid([15.4, 0.44, 0.42], [s * 11.75, 0.22, z]); // along the gate wall
    for (const z of [21.55, 22.45]) for (let i = 0; i < 6; i++) kit.solid([0.42, 4, 0.42], [s * 11.75 - 7.55 + i * 3.02, 2, z]); // and its columns
    kit.solid([2.6, 6, 2.6], [s * 16.45, 3, 20.95]); // the corner towers
    for (let i = 0; i < 3; i++) kit.solid([2, 0.44, 0.44], [s * (7.95 + i * 3.3), 0.22, -15.3]);
    for (let i = 0; i < 7; i++) kit.solid([0.5, 0.48, 2.4], [s * 16.58, 0.24, -12.9 + i * 5.25]);
  }
  // The fountain with the coin: a post, a rim of twelve pieces, four beds
  kit.solid([0.9, 3.4, 0.9], [0, 1.7, middle.z]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    kit.solid([0.3, 0.57, 1.1], [Math.cos(a) * middle.basin, 0.285, middle.z + Math.sin(a) * middle.basin], [0, -a, 0]);
  }
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) {
    const a = (k * Math.PI) / 2 + 0.35 + ((i + 0.5) * 0.87) / 3;
    kit.solid([0.44, 0.36, 0.78], [Math.cos(a) * middle.beds, 0.18, middle.z + Math.sin(a) * middle.beds], [0, -a, 0]);
  }
}

// ── The way in ──────────────────────────────────────────────────────────────

function buildWay(kit: LevelKit): void {
  kit.box([4.2, 0.05, 14.5], [0, 0.03, -23.6], "#a3213f");
  for (const s of [-1, 1]) {
    kit.box([0.16, 0.06, 14.5], [s * 2.1, 0.035, -23.6], GOLD);
    for (const z of [-29, -25, -21, -18]) {
      kit.tube([0.36, 0.08, 0.3], [s * 2.6, 0.04, z], GOLD);
      kit.tube([0.07, 1, 0.07], [s * 2.6, 0.5, z], GOLD);
      kit.ball([0.14, 0.14, 0.14], [s * 2.6, 1.03, z], GOLD);
    }
    for (const [a, b] of [[-29, -25], [-25, -21], [-21, -18]]) kit.box([0.06, 0.08, b - a], [s * 2.6, 0.82, (a + b) / 2], "#a3213f");
    for (const z of [-28, -20.5]) palm(kit, s * 7.6, z);
    // A fountain each side. The water is decorative, the coins are the point.
    kit.only("ponds", () => kit.at(s * 11.5, 0, -24.5, 0, () => fountain(kit, 2.4)));
  }
  kit.at(-5.6, 0, -23.4, -0.3, () => jobBoard(kit, NEON));
  kit.at(6.6, 0, -18.8, 0, () => {
    // The clinic has opened a branch. It's a tent.
    for (const s of [-1, 1]) kit.box([0.06, 2.5, 2.6], [s * 0.85, 1.05, 0], "#f1efe8", [0, 0, s * 0.62]);
    kit.box([0.08, 0.08, 2.8], [0, 2.1, 0], "#c94f4f");
    kit.light([0.5, 0.15, 0.05], [0, 1.6, -1.36], "#ff5648");
    kit.light([0.15, 0.5, 0.05], [0, 1.6, -1.36], "#ff5648");
    kit.solid([2.2, 2, 2.4], [0, 1, 0]);
    kit.sign("WALK-IT-OFF, WEST BRANCH", 2.4, 0.4, [0, 2.45, -1.3], { ink: "#b03a30", paper: "#f6f0e2" });
  });
}

function palm(kit: LevelKit, x: number, z: number): void {
  kit.at(x, 0, z, x + z, () => {
    kit.tube([1.5, 0.5, 1.3], [0, 0.25, 0], GOLD);
    for (let i = 0; i < 7; i++) kit.tube([0.34, 0.75, 0.42], [Math.sin(i * 0.22) * 0.32, 0.8 + i * 0.68, 0], i % 2 ? "#7a4a5a" : "#8c5a68", [0, 0, -0.06], 8);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      kit.light([0.1, 0.06, 1.5], [0.32 + Math.sin(a) * 0.8, 5.55, Math.cos(a) * 0.8], i % 2 ? "#4affb0" : "#35d08f", [0.3, a, 0]);
      kit.light([0.08, 0.05, 1], [0.32 + Math.sin(a) * 1.85, 5.05, Math.cos(a) * 1.85], i % 2 ? "#4affb0" : "#35d08f", [0.75, a, 0]);
    }
    kit.solid([1, 5, 1], [0, 2.5, 0]);
  });
}

function fountain(kit: LevelKit, r: number): void {
  kit.tube([r * 2, 0.55, r * 2], [0, 0.27, 0], CREAM, undefined, 20);
  kit.tube([r * 1.8, 0.06, r * 1.8], [0, 0.56, 0], "#3f9fd0", undefined, 20);
  kit.tube([0.7, 1.3, 0.4], [0, 1, 0], CREAM);
  kit.tube([0.5, 0.2, 1.9], [0, 1.6, 0], CREAM, undefined, 16);
  kit.tube([1.7, 0.05, 1.7], [0, 1.72, 0], "#58b8e8", undefined, 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    kit.box([0.05, 1.1, 0.05], [Math.cos(a) * 0.95, 1.12, Math.sin(a) * 0.95], "#bfe8ff");
  }
  const rand = random(5);
  for (let i = 0; i < 22; i++) kit.tube([0.13, 0.03, 0.13], [(rand() - 0.5) * r * 1.3, 0.6, (rand() - 0.5) * r * 1.3], GOLD);
  kit.solid([r * 1.85, 1.6, r * 1.85], [0, 0.8, 0]);
}

/** The front: a giant arrow that says EXIT and points inside. */
function buildFacade(kit: LevelKit): void {
  for (const s of [-1, 1]) {
    kit.block([12.4, 6, 0.9], [s * 11, 3, -16], WINE);
    kit.box([12.5, 0.3, 1.1], [s * 11, 6.05, -16], GOLD);
    kit.box([12.5, 0.5, 1.05], [s * 11, 0.25, -16], DARK);
    for (let i = 0; i < 5; i++) kit.box([0.5, 5.2, 0.25], [s * (6 + i * 2.5), 3, -16.5], "#6f2348");
    for (let i = 0; i < 4; i++) kit.light([1.2, 2.2, 0.05], [s * (7.25 + i * 2.5), 2.6, -16.48], i % 2 ? "#7a2a6a" : "#8a4a1a");
    kit.block([1.5, 7.6, 1.5], [s * 4.7, 3.8, -16], "#7a2a50");
    kit.box([1.9, 0.4, 1.9], [s * 4.7, 7.7, -16], GOLD);
    for (let i = 0; i < 9; i++) kit.light([0.16, 0.16, 0.16], [s * 4.7, 0.9 + i * 0.75, -16.82], BULB);
    // Side walls of the casino floor
    kit.solid([0.9, 8, 38], [s * 17.2, 4, 3]);
    kit.box([0.6, 4.6, 38], [s * 17.2, 2.3, 3], WINE);
    kit.box([0.8, 0.25, 38], [s * 17.2, 4.7, 3], GOLD);
    kit.light([0.1, 0.1, 37], [s * 16.85, 4.3, 3], PINK);
    kit.light([0.1, 0.1, 37], [s * 16.85, 0.5, 3], LILAC);
    for (let i = 0; i < 6; i++) kit.box([0.25, 4, 0.7], [s * 16.85, 2.3, -13 + i * 6.4], "#6f2348");
  }
  kit.box([8.4, 0.6, 1.2], [0, 6.4, -16], "#7a2a50");
  for (let i = 0; i < 13; i++) kit.light([0.16, 0.16, 0.16], [-3.9 + i * 0.65, 6.4, -16.66], BULB);
  kit.sign("THE GOLDEN EXIT", 11, 2, [0, 9.2, -16.3], NEON);
  for (const y of [8, 10.4]) for (let i = 0; i < 18; i++) kit.light([0.18, 0.18, 0.18], [-5.6 + i * 0.66, y, -16.45], BULB);
  // The arrow, pointing in
  for (const s of [-1, 1]) kit.light([0.3, 1.7, 0.2], [s * 0.52, 7.45, -16.6], PINK, [0, 0, s * -0.7]);
  kit.sign("NO REFUNDS  ·  NO CLOCKS  ·  NO WINDOWS", 6.6, 0.5, [0, 5.75, -16.66], POSH);
}

// ── The casino floor ────────────────────────────────────────────────────────

function slotMachine(kit: LevelKit, x: number, z: number, yaw: number, color: string, name: string): void {
  // Local -z is the front.
  kit.at(x, 0, z, yaw, () => {
    kit.box([1.1, 0.95, 0.9], [0, 0.48, 0], color);
    kit.box([1.1, 1.15, 0.6], [0, 1.5, 0.15], color);
    kit.box([1.16, 0.08, 1], [0, 0.97, -0.02], GOLD);
    kit.light([0.85, 0.5, 0.04], [0, 1.5, -0.17], "#fff4d8");
    for (const [i, c] of [["#e8394a"], ["#f2c230"], ["#6a3a9a"]].entries()) kit.box([0.2, 0.26, 0.03], [(i - 1) * 0.27, 1.5, -0.2], c[0]);
    kit.tube([0.9, 0.5, 0.9], [0, 2.1, 0.15], GOLD, [Math.PI / 2, 0, 0], 16);
    kit.light([0.5, 0.18, 0.05], [0, 2.18, -0.13], color === "#a3213f" ? CYAN : PINK);
    kit.tube([0.06, 0.6, 0.06], [0.64, 1.35, -0.05], "#c9c6c2", [-0.25, 0, 0]);
    kit.ball([0.15, 0.15, 0.15], [0.64, 1.66, -0.13], "#e8394a");
    kit.sign(name, 0.95, 0.22, [0, 0.7, -0.47], NEON);
    kit.tube([0.48, 0.5, 0.48], [0, 0.25, -1.05], DARK);
    kit.tube([0.52, 0.1, 0.52], [0, 0.54, -1.05], "#a3213f");
    kit.solid([1.2, 2.2, 1], [0, 1.1, 0]);
  });
}

function table(kit: LevelKit, x: number, z: number, roulette: boolean): void {
  kit.at(x, 0, z, 0, () => {
    kit.tube([1.1, 0.8, 1.5], [0, 0.4, 0], WINE, undefined, 18);
    kit.tube([2.8, 0.16, 2.8], [0, 0.86, 0], GOLD, undefined, 24);
    kit.tube([2.55, 0.06, 2.55], [0, 0.93, 0], FELT, undefined, 24);
    if (roulette) {
      kit.tube([1.1, 0.1, 0.9], [0, 0.99, 0], DARK, undefined, 20);
      for (let i = 0; i < 12; i++) kit.box([0.2, 0.03, 0.09], [Math.cos((i / 12) * 6.283) * 0.36, 1.05, Math.sin((i / 12) * 6.283) * 0.36], i % 2 ? "#e8394a" : CREAM, [0, (-i / 12) * 6.283, 0]);
      kit.ball([0.2, 0.2, 0.2], [0, 1.1, 0], GOLD);
    } else for (let i = 0; i < 6; i++) kit.box([0.17, 0.02, 0.25], [Math.cos(i) * 0.8, 0.97, Math.sin(i) * 0.8], i % 2 ? CREAM : "#e8394a", [0, i * 1.3, 0]);
    for (let i = 0; i < 9; i++) kit.tube([0.13, 0.05 + (i % 4) * 0.05, 0.13], [Math.cos(i * 2.1) * 1.05, 0.99 + (i % 4) * 0.025, Math.sin(i * 2.1) * 1.05], ["#e8394a", CYAN, GOLD][i % 3]);
    for (const a of [0.5, 2.2, 3.8, 5.4]) {
      kit.tube([0.12, 0.62, 0.12], [Math.cos(a) * 1.95, 0.31, Math.sin(a) * 1.95], GOLD);
      kit.tube([0.46, 0.12, 0.46], [Math.cos(a) * 1.95, 0.66, Math.sin(a) * 1.95], "#a3213f");
    }
    kit.solid([2.3, 1, 2.3], [0, 0.5, 0]);
  });
}

function buildFloor(kit: LevelKit): void {
  const names = ["SAD CHERRIES", "NOT TODAY", "SO CLOSE", "THE BOOT", "ONE MORE GO", "MUM'S RING", "RENT MONEY"];
  [-8, -5.2, -2.4, 0.4].forEach((z, i) => slotMachine(kit, 11.6, z, Math.PI / 2, i % 2 ? "#a3213f" : "#3a3a9a", names[i]));
  [-9.4, -6.6, -3.8].forEach((z, i) => slotMachine(kit, -11.6, z, -Math.PI / 2, i % 2 ? "#3a3a9a" : "#a3213f", names[i + 4]));
  kit.at(14.6, 0, -9.5, 0, () => slotBacks(kit));
  kit.at(-14.6, 0, -11, 0, () => slotBacks(kit));
  table(kit, 5.6, 6.4, true);
  table(kit, -4.8, -7.9, false);
  table(kit, 5, -8.6, false);
  // In the middle: the fountain that people throw their last coin into
  kit.only("ponds", () => kit.at(0, 0, 1, 0, () => {
    fountain(kit, 2.1);
    kit.tube([1.5, 0.22, 1.5], [0, 2.75, 0], GOLD, [Math.PI / 2, 0.4, 0], 24);
    kit.sign("9", 0.8, 0.8, [-0.045, 2.75, -0.13], POSH, [0, 0.4, 0]);
    kit.tube([0.12, 0.7, 0.12], [0, 1.95, 0], GOLD);
  }));
  // Chandeliers hang from nothing. It's cheaper.
  for (const [x, z] of [[-8, 0], [8, 3], [0, 13]]) {
    kit.ring(3.4, 0.1, [x, 6.2, z], GOLD);
    kit.ring(1.9, 0.08, [x, 6.9, z], GOLD);
    for (let i = 0; i < 12; i++) kit.light([0.14, 0.26, 0.14], [x + Math.cos((i / 12) * 6.283) * 1.7, 6.05, z + Math.sin((i / 12) * 6.283) * 1.7], BULB);
    for (let i = 0; i < 7; i++) kit.light([0.12, 0.22, 0.12], [x + Math.cos((i / 7) * 6.283) * 0.95, 6.75, z + Math.sin((i / 7) * 6.283) * 0.95], "#ffc6e0");
    kit.ball([0.5, 0.7, 0.5], [x, 6.5, z], CREAM);
  }
  // Check-out: one desk, forever
  kit.at(-13.2, 0, 6, 0, () => {
    kit.block([1.1, 1.1, 5], [0, 0.55, 0], WINE);
    kit.box([1.35, 0.1, 5.2], [0, 1.14, 0], GOLD);
    kit.light([0.05, 0.08, 4.8], [0.58, 0.9, 0], CYAN);
    kit.box([0.35, 0.28, 0.45], [0, 1.33, 1.2], DARK);
    kit.ball([0.18, 0.13, 0.18], [0.25, 1.24, -0.7], GOLD);
    for (let i = 0; i < 5; i++) kit.box([0.32, 0.05, 0.42], [-0.05, 1.21 + i * 0.05, -1.7], CREAM, [0, i * 0.12, 0]);
    kit.sign("CHECK-OUT", 3.4, 0.9, [-3.2, 3.6, 0], BLUE, [0, -Math.PI / 2, 0]);
    kit.only("queueing", () => kit.sign("NOW SERVING: 9", 2.6, 0.5, [-3.2, 2.8, 0], NEON, [0, -Math.PI / 2, 0]));
  });
  for (const z of [4.1, 7.9]) for (let i = 0; i < 6; i++) {
    const x = -10.8 + i * 1.6;
    kit.tube([0.3, 0.06, 0.26], [x, 0.03, z], GOLD);
    kit.tube([0.06, 0.95, 0.06], [x, 0.48, z], GOLD);
    if (i < 5) kit.box([1.6, 0.07, 0.05], [x + 0.8, 0.82, z], "#a3213f");
  }
  // Gift shop
  kit.at(14.2, 0, 12.5, Math.PI / 2, () => {
    kit.block([5.5, 3, 1.6], [0, 1.5, 0.9], "#7a2a50");
    kit.box([5.9, 0.12, 1.6], [0, 3.05, -0.3], GOLD, [-0.15, 0, 0]);
    kit.block([4.6, 0.95, 0.6], [0, 0.48, -0.75], CREAM);
    kit.box([4.8, 0.08, 0.8], [0, 0.98, -0.75], GOLD);
    kit.sign("EXIT THROUGH THE GIFT SHOP", 5.2, 0.8, [0, 3.6, 0], POSH);
    for (let i = 0; i < 9; i++) kit.tube([0.2, 0.24, 0.2], [-1.9 + i * 0.24, 1.14, -0.7], [PINK, CYAN, GOLD][i % 3]);
    kit.tube([0.32, 0.3, 0.32], [1.1, 1.17, -0.75], DARK);
    kit.tube([0.52, 0.03, 0.52], [1.1, 1.03, -0.75], DARK);
    kit.ball([0.3, 0.3, 0.3], [1.75, 1.17, -0.75], "#cfeaff");
    for (const x of [-1.6, 0, 1.6]) kit.light([1.2, 0.8, 0.04], [x, 2.1, 0.08], "#c98a4a");
  });
  for (const [x, z] of [[-14.8, 14.5], [-14.8, 0.6], [14.8, 6], [6.4, 19.4], [-6.4, 19.4]]) kit.at(x, 0, z, 0, () => {
    kit.tube([0.9, 0.8, 1.2], [0, 0.4, 0], GOLD);
    for (let i = 0; i < 7; i++) kit.box([0.16, 1.5, 0.03], [Math.sin(i * 0.9) * 0.3, 1.4, Math.cos(i * 0.9) * 0.3], i % 2 ? "#2f8a5a" : "#3fa46c", [Math.cos(i * 0.9) * 0.4, 0, Math.sin(i * 0.9) * -0.4]);
    kit.solid([1, 2, 1], [0, 1, 0]);
  });
  kit.sign("COMPLIMENTARY SHRIMP\n(PHOTOGRAPH)", 3, 0.9, [-10.5, 2.5, 21.55], POSH);
  kit.sign("YOU ARE ALMOST WINNING", 3.6, 0.6, [10.5, 2.5, 21.55], NEON);
}

/** Machines against the wall, too broken to play. */
function slotBacks(kit: LevelKit): void {
  for (let i = 0; i < 3; i++) {
    kit.box([1, 2, 0.8], [0, 1, i * 1.3], ["#3a3a6a", "#5a2a5a", "#2a4a6a"][i], [0, 0.1 * i, 0]);
    kit.light([0.05, 0.4, 0.5], [0, 1.4, i * 1.3], "#4a3a5a");
  }
  kit.solid([1.1, 2, 3.8], [0, 1, 1.3]);
}

// ── The High Roller Pit ─────────────────────────────────────────────────────

function chips(kit: LevelKit, x: number, z: number, n: number, color: string, size = 2.2): void {
  for (let i = 0; i < n; i++) {
    const [dx, dz] = [Math.sin(i * 2.3) * 0.07, Math.cos(i * 1.7) * 0.07];
    kit.tube([size, 0.3, size], [x + dx, 0.15 + i * 0.32, z + dz], i % 2 ? CREAM : color, undefined, 20);
    for (let k = 0; k < 6; k++) kit.box([0.34, 0.31, 0.06], [x + dx + Math.sin(k * 1.047 + i) * (size / 2), 0.15 + i * 0.32, z + dz + Math.cos(k * 1.047 + i) * (size / 2)], i % 2 ? color : CREAM, [0, k * 1.047 + i, 0]);
  }
  kit.solid([size * 0.86, n * 0.32, size * 0.86], [x, n * 0.16, z]);
}

function buildPit(kit: LevelKit): void {
  for (const s of [-1, 1]) {
    kit.block([15.4, 4.2, 0.6], [s * 11.75, 2.1, 22], WINE);
    kit.box([15.5, 0.25, 0.8], [s * 11.75, 4.3, 22], GOLD);
    kit.light([15, 0.1, 0.1], [s * 11.75, 3.9, 21.65], PINK);
    kit.light([15, 0.1, 0.1], [s * 11.75, 3.9, 22.35], PINK);
    kit.block([1.2, 6, 1.2], [s * 3.8, 3, 22], GOLD);
    kit.ball([1.1, 1.1, 1.1], [s * 3.8, 6.5, 22], CREAM);
  }
  kit.box([8.6, 0.7, 0.9], [0, 5.4, 22], "#7a2a50");
  kit.sign("HIGH ROLLER PIT\nLEAVE YOUR FUTURE AT THE DOOR", 6.4, 1.2, [0, 6.4, 21.7], NEON);
  // Cover: piles of other people's money
  chips(kit, -6, 32.6, 3, "#e8394a", 2.6);
  chips(kit, 6.4, 34.2, 3, "#3a5ad0", 2.6);
  chips(kit, -11.8, 28.4, 7, "#3a5ad0");
  chips(kit, 12.4, 28.6, 6, "#2f9a5a");
  chips(kit, 12.8, 38.6, 7, "#e8394a");
  chips(kit, 5, 27.6, 3, "#2f9a5a", 2.4);
  for (const [x, z, r] of [[-12.6, 38, 0.4], [-5, 40, -0.35]]) kit.at(x, 0, z, r, () => {
    // Fallen cards make good walls.
    kit.block([3.2, 1.05, 0.5], [0, 0.52, 0], CREAM);
    kit.box([3.26, 0.16, 0.54], [0, 0.98, 0], "#e8394a");
    kit.box([0.36, 0.36, 0.54], [-1.1, 0.5, 0], "#e8394a", [0, 0, Math.PI / 4]);
  });
  // The House lives in the back wall.
  kit.block([13, 8.6, 1], [0, 4.3, 47.2], DARK);
  kit.box([10.6, 6.2, 0.3], [0, 4.6, 46.6], GOLD);
  kit.box([10, 5.6, 0.34], [0, 4.6, 46.56], "#12081c");
  for (let i = 0; i < 17; i++) for (const y of [1.6, 7.6]) kit.light([0.18, 0.18, 0.18], [-5.2 + i * 0.65, y, 46.4], BULB);
  kit.sign("THE HOUSE", 4.4, 0.8, [0, 8.5, 46.5], NEON);
  kit.at(-11, 0, 45.4, 0, () => {
    kit.box([0.4, 5, 0.4], [0, 2.5, 0.3], GOLD);
    kit.box([3.2, 0.3, 1.2], [0, 0.15, 0.2], GOLD);
    kit.light([0.34, 0.6, 0.12], [0, 6.95, -0.2], "#ffffff", [0, 0, 0]);
    kit.sign("HOUSE RULES", 2.6, 0.5, [0, 7.6, 0], NEON);
    kit.solid([3.2, 5, 1.2], [0, 2.5, 0.3]);
  });
  // Beside the screen: no gaps to squeeze into
  chips(kit, 8.3, 46.5, 10, "#2f9a5a", 2.9);
  chips(kit, -7.9, 46.5, 9, "#e8394a", 2.7);
  kit.at(11.4, 0, 45, 0.2, () => {
    chips(kit, 0, 0, 12, GOLD, 2.4);
    chips(kit, 2.3, -0.8, 8, "#6a3a9a", 2);
  });
}

const spotAt = (at: Vector3) => ({ at, yaw: Math.PI });

/** Your face, on things. */
function buildFame(kit: LevelKit): void {
  kit.at(11.2, 8.1, -16.2, 0, () => {
    const ad = (group: string, lines: [string, string], style: SignStyle, mood: "plain" | "good" | "evil") => kit.only(group, () => {
      for (const s of [-1, 1]) kit.box([0.2, 1.4, 0.2], [s * 2.6, -1.6, 0.3], GOLD);
      billboard(kit, lines, style, mood);
    });
    ad("ad0", ["WELCOME, 9,000 CREDITS!", "(YOU KNOW WHO YOU ARE)"], POSH, "plain");
    ad("ad1", ["HE CAME. HE OWED.", "COULD YOU OWE MORE?"], POSH, "plain");
    ad("ad2", ["EVEN HEROES LOSE HERE", "PLAY LIKE THE COURIER"], BLUE, "good");
    ad("ad2evil", ["LOSE LIKE A VILLAIN", "HE'D WANT YOU TO"], NEON, "evil");
  });
  for (const [ending, words] of [["open", "HE HELD THE DOOR"], ["partner", "TEN PERCENT OF THIS IS HIS"], ["swindle", "PLEASE TAKE A NUMBER"]] as const) kit.only(`statue ${ending}`, () => {
    plinth(kit, 6, -24.6, words, POSH, CREAM);
    kit.at(6, 0, -24.6, 0, () => {
      if (ending === "open") for (let i = 0; i < 5; i++) kit.ball([0.16, 0.16, 0.16], [-0.5 + i * 0.2, 0.52, -0.78], [PINK, "#ffd166", "#ffffff"][i % 3]);
      if (ending === "partner") kit.box([0.14, 0.12, 0.34], [0.55, 0.47, -0.76], "#3a2a22", [0, 0.6, 0.3]);
      if (ending === "swindle") kit.box([0.22, 0.01, 0.14], [0.2, 0.42, -0.78], CREAM, [0, 0.4, 0]);
    });
  });
}

/** What changes with how it ended. */
function buildDecor(kit: LevelKit): void {
  const banner = (words: string, style: SignStyle) => {
    for (const s of [-1, 1]) kit.box([0.14, 5.4, 0.14], [s * 5, 2.7, 16.6], GOLD);
    kit.sign(words, 9.4, 1.1, [0, 4.8, 16.55], style);
  };
  kit.only("queueing", () => banner("EVERYONE'S A WINNER  (THE HOUSE IS EVERYONE)", NEON));
  kit.only("open", () => {
    banner("THANK YOU FOR LEAVING", { ink: "#1f5c3a", paper: "#fdf3cf" });
    kit.sign("CLOSED. PEOPLE HAVE HOMES", 2.6, 0.5, [-16.4, 2.8, 6], POSH, [0, -Math.PI / 2, 0]);
    // What they left behind
    const rand = random(8);
    for (let i = 0; i < 14; i++) kit.box([0.5, 0.36, 0.2], [-9 + rand() * 18, 0.18, -14 + rand() * 28], ["#8a5f3f", "#3f6f80", "#a3213f"][i % 3], [0, rand() * 3, 0]);
  });
  kit.only("partner", () => {
    banner("UNDER NEW MANAGEMENT  (10%)", POSH);
    kit.sign("NOW SERVING: 9", 2.6, 0.5, [-16.4, 2.8, 6], NEON, [0, -Math.PI / 2, 0]);
  });
  kit.only("swindle", () => {
    banner("THE HOUSE IS CURRENTLY A GUEST", BLUE);
    kit.sign("NOW SERVING: THE BUILDING", 2.6, 0.5, [-16.4, 2.8, 6], NEON, [0, -Math.PI / 2, 0]);
  });
}

function buildCrowd(w: (x: number, z: number) => Vector3): Extra[] {
  const guest = (o: Partial<Look> & Pick<Look, "body" | "hair" | "hairColor" | "skin" | "shirt" | "trousers">): Look => ({ loose: true, build: -0.6, age: 0.2, gloves: null, boots: "#241c22", trim: "#241c22", extras: [], ...o });
  const east = Math.PI / 2, west = -Math.PI / 2;
  return [
    { id: "guest1", at: w(-7.6, 6.4), yaw: west, look: guest({ body: "man", hair: "bald", hairColor: "#444", skin: "#d9a88a", shirt: "#e8c24a", trousers: "#4a5a7a", build: -0.2, extras: ["moustache"] }) },
    { id: "guest2", at: w(-6, 5.4), yaw: west, look: guest({ body: "woman", hair: "long", hairColor: "#7a3a20", skin: "#8a5a3c", shirt: "#3f9f9a", trousers: "#5a3a5a" }) },
    { id: "guest3", at: w(-4.5, 6.3), yaw: west, look: guest({ body: "man", hair: "buzzed", hairColor: "#ddd8cc", skin: "#c98f6b", shirt: "#c26a8a", trousers: "#3a3a44", age: 0.9, extras: ["glasses"] }) },
    { id: "guest4", at: w(-3.2, 5.2), yaw: west - 0.5, look: guest({ body: "woman", hair: "buns", hairColor: "#1d1716", skin: "#5d3a28", shirt: "#e8804a", trousers: "#2f4a5a", age: 0.5, extras: ["backpack"] }) },
    { id: "guest5", at: w(9.4, 0.5), yaw: east, look: guest({ body: "man", hair: "parted", hairColor: "#2a2220", skin: "#e0b090", shirt: "#7a5ac0", trousers: "#2a2a3a" }), dances: true },
    { id: "guest6", at: w(-9.4, -6.5), yaw: west, look: guest({ body: "woman", hair: "long", hairColor: "#c9c6c2", skin: "#e6c3a4", shirt: "#d94a5a", trousers: "#3a2a4a", age: 0.8 }), dances: true },
  ];
}

// ── Things that aren't boxes ────────────────────────────────────────────────

/** The sand, and on it the floors of today's look: those come back in a list. */
function buildGrounds(scene: Scene): Mesh[] {
  const flat = (name: string, size: number, kind: Kind, paint: (c: CanvasRenderingContext2D) => void) => {
    const t = new PaintedTexture(name, size, scene, true);
    paint(t.getContext() as CanvasRenderingContext2D);
    t.update();
    t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
    t.anisotropicFilteringLevel = 8;
    const m = surface(name, scene, { world: true, kind });
    m.albedoTexture = t;
    return { t, m };
  };
  const put = (mesh: Mesh, x: number, y: number, z: number, m: PBRMaterial) => {
    mesh.position = ORIGIN.add(new Vector3(x, y, z));
    mesh.material = m;
    mesh.receiveShadows = true;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
  };
  const rand = random(14);
  const sand = flat("violet sand", 512, "ground", (c) => {
    c.fillStyle = "#4d3c6c";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = rand() < 0.5 ? "rgba(140,110,180,.25)" : "rgba(30,20,50,.3)";
      c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand() * 2);
    }
  });
  sand.t.uScale = sand.t.vScale = 40;
  put(MeshBuilder.CreateGround("sand", { width: 260, height: 260 }, scene), 0, 0, 0, sand.m);

  // The carpet. Designed to be.
  const carpet = flat("carpet", 512, "carpet", (c) => {
    c.fillStyle = "#6a1838";
    c.fillRect(0, 0, 512, 512);
    const ring = (x: number, y: number, r: number, color: string, width: number) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    };
    for (const [x, y] of [[0, 0], [512, 0], [0, 512], [512, 512], [256, 256]]) {
      for (const [r, color, wide] of [[150, "#e0b03a", 9], [118, "#2f2a7a", 22], [84, "#e0b03a", 6], [50, "#c23a6a", 24], [18, "#e0b03a", 14]] as const) ring(x, y, r, color, wide);
    }
    for (const [x, y] of [[256, 0], [0, 256], [512, 256], [256, 512]]) {
      c.fillStyle = "#e0b03a";
      c.save();
      c.translate(x, y);
      c.rotate(Math.PI / 4);
      c.fillRect(-26, -26, 52, 52);
      c.fillStyle = "#2f2a7a";
      c.fillRect(-15, -15, 30, 30);
      c.restore();
    }
  });
  carpet.t.uScale = 9;
  carpet.t.vScale = 10;
  const rug = MeshBuilder.CreateGround("carpet", { width: 34.4, height: 38 }, scene);
  put(rug, 0, 0.012, 3, carpet.m);

  // The floor of the Pit is a roulette wheel.
  const wheel = flat("roulette", 1024, "smooth", (c) => {
    c.fillStyle = "#1c0f26";
    c.fillRect(0, 0, 1024, 1024);
    const n = 24;
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      c.fillStyle = i === 0 ? "#2f8a5a" : i % 2 ? "#9a2238" : "#241628";
      c.beginPath();
      c.moveTo(512, 512);
      c.arc(512, 512, 490, a, b);
      c.fill();
      c.save();
      c.translate(512, 512);
      c.rotate((a + b) / 2);
      c.fillStyle = "#e8d6a8";
      c.font = "bold 40px Georgia, serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(i === 0 ? "0" : "9", 440, 0); // every number is 9
      c.restore();
    }
    c.strokeStyle = "#e0b03a";
    for (const [r, wide] of [[490, 12], [384, 7], [170, 10]]) {
      c.lineWidth = wide;
      c.beginPath();
      c.arc(512, 512, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.fillStyle = "#3a1836";
    c.beginPath();
    c.arc(512, 512, 164, 0, Math.PI * 2);
    c.fill();
  });
  const pit = MeshBuilder.CreateGround("pit", { width: 40, height: 28 }, scene);
  put(pit, 0, 0.01, 35.5, flat("pit", 64, "smooth", (c) => {
    c.fillStyle = "#2a1a38";
    c.fillRect(0, 0, 64, 64);
  }).m);
  wheel.t.vScale = -1;
  wheel.t.vOffset = 1;
  const disc = MeshBuilder.CreateDisc("roulette", { radius: 11.6, tessellation: 64 }, scene);
  disc.rotation.x = Math.PI / 2;
  put(disc, 0, 0.02, 34, wheel.m);
  return [rug, pit, disc];
}

interface Night {
  meshes: Mesh[];
  /** The quieter night of the lifelike look, or back to today's. */
  calm: (on: boolean) => void;
}

function buildNight(scene: Scene, lighting: Lighting): Night {
  const rand = random(19);
  const sun = new Vector3(0.7, -0.15, -0.6);
  const look: SkyLook = { top: "#0c0a26", middle: "#3a1f62", horizon: "#c0587e", below: "#2a1a3a", glow: "#ff7a9a", reach: 1.15, clouds: 0.34, cloudColor: "#e07aa8", cloudShade: "#3a2358", stars: 0.9 };
  const sky = new Sky(scene, look, sun);
  const stripes: PlanetLook = { kind: "stripes", colors: ["#4a3a78", "#7a5aa8", "#b98cd8"], air: "#d8a8ff", ring: "#ffd98a" };
  const far = new Planet(scene, "violet moon", stripes, ORIGIN.add(new Vector3(150, 120, 320)), 84, new Vector3(-0.7, -0.3, 0.6), 0.3, "#5a2a70");
  lighting.watch(sky, far);
  // A moon that has been rented as a billboard
  const m = new PaintedTexture("moon ad", { width: 512, height: 256 }, scene, true);
  const d = m.getContext() as CanvasRenderingContext2D;
  d.fillStyle = "#f0d9a8";
  d.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 40; i++) {
    d.fillStyle = "rgba(170,130,90,.35)";
    d.beginPath();
    d.arc(rand() * 512, rand() * 256, 4 + rand() * 16, 0, 7);
    d.fill();
  }
  m.update();
  const mm = new StandardMaterial("moon ad", scene);
  mm.disableLighting = true;
  mm.emissiveTexture = m;
  mm.fogEnabled = false;
  const moon = MeshBuilder.CreateSphere("casino moon", { diameter: 70, segments: 24 }, scene);
  moon.position = ORIGIN.add(new Vector3(-95, 120, 300));
  moon.material = mm;
  moon.isPickable = false;
  // The same moon without the paint
  const gray = new Planet(scene, "casino moon (real)", LAKE_LIGHT.moon, moon.position, 70, new Vector3(-0.7, -0.3, 0.6), 0.12, "#3a2450");
  lighting.watch(gray);
  for (const m of gray.meshes) m.setEnabled(false);
  const before = [{ ...look }, { ...stripes }] as const;
  return {
    meshes: [sky.dome, moon, ...far.meshes, ...gray.meshes],
    calm: (on) => {
      Object.assign(look, on ? LAKE_LIGHT.night : before[0]);
      Object.assign(stripes, on ? LAKE_LIGHT.planet : before[1]);
      moon.setEnabled(!on);
      for (const m of gray.meshes) m.setEnabled(on);
    },
  };
}

function buildWheel(scene: Scene): Mesh {
  const t = new PaintedTexture("house rules", 1024, scene, true);
  const c = t.getContext() as CanvasRenderingContext2D;
  const n = HOUSE_RULES.length;
  c.fillStyle = "#e0b03a";
  c.fillRect(0, 0, 1024, 1024);
  HOUSE_RULES.forEach((r, i) => {
    // Slice 0 starts at the top. The disc is seen from its front, so clockwise is clockwise.
    const [a, b] = [(i / n) * Math.PI * 2 - Math.PI / 2, ((i + 1) / n) * Math.PI * 2 - Math.PI / 2];
    c.fillStyle = r.color;
    c.beginPath();
    c.moveTo(512, 512);
    c.arc(512, 512, 485, a, b);
    c.fill();
    c.save();
    c.translate(512, 512);
    c.rotate((a + b) / 2 + Math.PI / 2);
    c.fillStyle = "#1f1428";
    c.font = "800 58px 'Arial Narrow', Arial, sans-serif";
    c.textAlign = "center";
    r.title.split(" ").forEach((word, k) => c.fillText(word, 0, -340 + k * 62));
    c.restore();
  });
  c.fillStyle = "#1f1428";
  c.beginPath();
  c.arc(512, 512, 70, 0, 7);
  c.fill();
  t.update();
  const m = new StandardMaterial("house rules", scene);
  m.diffuseTexture = t;
  m.emissiveTexture = t;
  m.emissiveColor = new Color3(0.5, 0.5, 0.5);
  m.disableLighting = true;
  m.specularColor = Color3.Black();
  t.vScale = -1; // a disc shows its picture upside down
  t.vOffset = 1;
  const disc = MeshBuilder.CreateDisc("wheel of rules", { radius: 2.5, tessellation: 60 }, scene);
  disc.position = ORIGIN.add(new Vector3(-11, 4.5, 45.05));
  disc.material = m;
  disc.metadata = { dark: true };
  disc.isPickable = false;
  return disc;
}

/** The House: two eyes and a mouth on a wall of lights. It blinks when it thinks. */
function buildFace(scene: Scene): (time: number) => void {
  const mat = new StandardMaterial("house face", scene);
  mat.disableLighting = true;
  mat.emissiveColor = Color3.FromHexString("#ffc84a");
  const part = (name: string, w: number, h: number, x: number, y: number) => {
    const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: 0.1 }, scene);
    m.position = ORIGIN.add(new Vector3(x, y, 46.32));
    m.material = mat;
    m.isPickable = false;
    return m;
  };
  const eyes = [-1, 1].map((s) => part("house eye", 1.1, 1.5, s * 2, 5.4));
  const mouth = [part("house mouth", 3.4, 0.3, 0, 3.1), ...[-1, 1].map((s) => part("house mouth", 0.9, 0.3, s * 1.98, 3.4))];
  mouth[1].rotation.z = -0.7;
  mouth[2].rotation.z = 0.7;
  return (t) => {
    const blink = t % 5.3 < 0.16 ? 0.08 : 1;
    for (const [i, e] of eyes.entries()) {
      e.scaling.y = blink;
      e.position.x = ORIGIN.x + (i ? 2 : -2) + Math.sin(t * 0.6) * 0.25;
    }
    mouth[0].scaling.y = 1 + Math.max(0, Math.sin(t * 2.1)) * 0.25;
  };
}

/** Loose dice to throw around. */
function buildDice(scene: Scene, shadows: ShadowGenerator): { crates: PhysicsBody[]; dice: Mesh[] } {
  const t = new PaintedTexture("dice", { width: 384, height: 64 }, scene, true);
  const c = t.getContext() as CanvasRenderingContext2D;
  c.fillStyle = "#f4ecd8";
  c.fillRect(0, 0, 384, 64);
  c.fillStyle = "#a3213f";
  const pips = [[[2, 2]], [[1, 1], [3, 3]], [[1, 1], [2, 2], [3, 3]], [[1, 1], [1, 3], [3, 1], [3, 3]], [[1, 1], [1, 3], [3, 1], [3, 3], [2, 2]], [[1, 1], [1, 2], [1, 3], [3, 1], [3, 2], [3, 3]]];
  pips.forEach((list, i) => list.forEach(([x, y]) => {
    c.beginPath();
    c.arc(i * 64 + x * 16, y * 16, 6.5, 0, 7);
    c.fill();
  }));
  t.update();
  const mat = surface("dice", scene, { kind: "smooth" });
  mat.albedoTexture = t;
  const faceUV = pips.map((_, i) => new Vector4(i / 6, 0, (i + 1) / 6, 1));
  const dice: Mesh[] = [];
  const crates = [[-9, 34], [-8, 34.8], [9.4, 41], [10.3, 32], [2.6, 39.4], [-14.5, 33.5]].map(([x, z], i) => {
    const m = MeshBuilder.CreateBox("die", { size: 0.95, faceUV }, scene);
    m.material = mat;
    m.receiveShadows = true;
    shadows.addShadowCaster(m);
    m.position = ORIGIN.add(new Vector3(x, 0.5, z));
    m.rotation.y = i * 0.8;
    dice.push(m);
    return makeCrate(m, scene);
  });
  return { crates, dice };
}
