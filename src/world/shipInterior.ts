// ─────────────────────────────────────────────────────────────────────────────
// THE SECOND NOTICE — home. One long room: door at the back (south), galley on the
// right, bunks on the left, and the cockpit with the big window in front (north).
//
// Bigger inside than outside. Nan says that's the only thing you've ever got for free.
// Numbers are meters, relative to the middle of the room.
// ─────────────────────────────────────────────────────────────────────────────

import { Color3, DynamicTexture, MeshBuilder, StandardMaterial, Vector3, type Mesh, type Scene } from "../core/babylon";
import { LevelKit, type SignStyle } from "./levelKit";
import { random, type Lighting, type Place } from "./place";

const ORIGIN = new Vector3(600, 0, 0);
const HULL = "#6d6a78", PANEL = "#8b8794", DARK = "#2f2d38", ORANGE = "#e07b39", WOOD = "#8a5f3f", CREAM = "#e8dcc2", TEAL = "#3f7f7d";
const NOTE: SignStyle = { ink: "#4a2a1e", paper: "#f0dfb4" };
const WARN: SignStyle = { ink: "#2a1608", paper: "#ffb13d" };

export function buildShipInterior(scene: Scene, { shadows, glow }: Lighting): Place {
  const kit = new LevelKit(scene, shadows);
  kit.at(ORIGIN.x, 0, ORIGIN.z, 0, () => {
    buildHull(kit);
    buildCockpit(kit);
    buildGalley(kit);
    buildBunks(kit);
    buildBack(kit);
    buildTrophies(kit);
    buildJust(kit);
  });
  kit.finish();
  const outside = buildSpace(scene);
  for (const m of outside.all) glow.addExcludedMesh(m);
  const spot = (x: number, z: number, yaw: number) => ({ at: ORIGIN.add(new Vector3(x, 0, z)), yaw });
  const place = (x: number, z: number) => ORIGIN.add(new Vector3(x, 0, z));
  const west = -Math.PI / 2, east = Math.PI / 2;
  let time = 0;
  return {
    id: "ship",
    air: {
      background: [0.01, 0.01, 0.03],
      fog: { density: 0, color: [0, 0, 0] },
      sky: { strength: 0.95, color: [1, 0.9, 0.78], ground: [0.45, 0.36, 0.42] },
      sun: { strength: 1.0, color: [1, 0.86, 0.68], direction: [0.25, -1, 0.3] },
    },
    spawnPoint: ORIGIN.add(new Vector3(0, 1.2, -6.4)),
    shadows, glow, crates: [],
    halfSize: 0, enemySpawns: [], dummySpot: null,
    people: {
      nan: spot(3.35, 2.6, west),
      lou: spot(3.5, -2.2, west - 0.5),
      tilly: spot(-3.3, -3.3, east),
      pip: spot(-3.3, 1.4, east),
      vesper: spot(-3.2, 5.3, east + 0.4),
      nessa: spot(3.3, 6.6, west - 0.4),
      doc: spot(3.3, 6.6, west - 0.4),
      ferris: spot(3.3, 6.6, west - 0.4),
    },
    usables: [
      { id: "outside", at: place(0, -8.3), reach: 2.1 },
      { id: "map", at: place(0, 10.6), reach: 2.3 },
      { id: "box", at: place(2.75, -4.4), reach: 2.1 },
      { id: "mirror", at: place(-4.6, 7.25), reach: 1.9 },
      { id: "garage", at: place(-4.3, -5.8), reach: 1.7 },
    ],
    door: { at: ORIGIN.add(new Vector3(0, 1.2, -6.4)), yaw: 0 },
    wake: { at: ORIGIN.add(new Vector3(0, 1.2, -6.4)), yaw: 0 },
    digs: [],
    gateSpot: place(0, 0),
    isInYard: () => false,
    setGate: () => {},
    show: (group, visible) => {
      if (group in outside.planets) for (const m of outside.planets[group]) m.setEnabled(visible);
      else kit.show(group, visible);
    },
    update: (dt) => {
      time += dt;
      for (const [ball] of Object.values(outside.planets)) ball.rotation.y = time * 0.012;
    },
  };
}

function buildHull(kit: LevelKit): void {
  kit.solid([14, 1, 30], [0, -0.5, 1]);
  kit.box([11.4, 0.1, 25], [0, -0.05, 2.5], "#575363");
  for (let z = -9; z <= 13; z += 2) kit.box([11.4, 0.02, 0.06], [0, 0.005, z], DARK);
  kit.box([2.2, 0.03, 17.5], [0, 0.015, 0.2], "#8c3f3a"); // Nan's good runner
  for (const s of [-1, 1]) kit.box([0.14, 0.035, 17.5], [s * 1.04, 0.017, 0.2], "#e0a63a");
  for (const s of [-1, 1]) {
    kit.solid([3, 7, 26], [s * 6.95, 2.5, 0]); // thick: thin walls can be squeezed through
    kit.box([0.3, 4.4, 20.4], [s * 5.65, 2.2, 0.8], HULL);
    kit.box([0.12, 1.1, 20.4], [s * 5.5, 0.55, 0.8], PANEL);
    kit.box([0.16, 0.12, 20.4], [s * 5.48, 1.14, 0.8], ORANGE);
    kit.light([0.05, 0.06, 20], [s * 5.44, 0.1, 0.8], "#ff9d4a");
    // Ribs, with sky between them
    for (let z = -9; z <= 11; z += 2.5) {
      kit.box([0.34, 4.5, 0.34], [s * 5.4, 2.25, z], DARK);
      kit.box([3.2, 0.26, 0.34], [s * 4.1, 4.62, z], DARK, [0, 0, s * -0.32]);
    }
    kit.box([0.26, 0.26, 20.4], [s * 2.6, 5.1, 0.8], DARK);
    for (const z of [-6, -1, 4]) {
      kit.tube([0.34, 0.2, 0.14], [s * 4.75, 3.35, z + 1.2], DARK, undefined, 10);
      kit.light([0.2, 0.12, 0.2], [s * 4.75, 3.22, z + 1.2], "#ffd9a0");
      kit.box([0.7, 0.05, 0.05], [s * 5.1, 3.45, z + 1.2], DARK);
    }
  }
  for (let z = -9; z <= 11; z += 2.5) kit.box([5.4, 0.26, 0.34], [0, 5.12, z], DARK);
  kit.solid([14, 3, 28], [0, 6.8, 2]);
  // Pipes that go somewhere, probably
  for (const [x, y, c] of [[-5.2, 4.05, "#a8503a"], [-5.2, 3.8, TEAL], [5.2, 4.0, "#b98a3a"]] as const) kit.tube([0.14, 20, 0.14], [x, y, 0.8], c, [Math.PI / 2, 0, 0], 8);
  kit.sign("DAYS SINCE LAST EXPLOSION: 3", 2.1, 0.42, [-5.32, 2.75, -5.25], WARN, [0, -Math.PI / 2, 0]);
}

function buildCockpit(kit: LevelKit): void {
  // The hull narrows toward the window.
  for (const s of [-1, 1]) {
    kit.box([0.3, 4.6, 3.9], [s * 4.75, 2.3, 12.6], HULL, [0, s * -0.42, 0]);
    kit.solid([2.6, 7, 4.8], [s * 5.76, 2.5, 13], [0, s * -0.42, 0]);
    kit.box([0.3, 4.2, 0.3], [s * 2.0, 2.6, 14.35], DARK, [0, 0, s * -0.06]);
  }
  kit.box([8.4, 1.1, 0.35], [0, 0.55, 14.4], HULL);
  kit.box([8.4, 0.5, 0.35], [0, 4.65, 14.4], HULL);
  kit.box([8.2, 0.14, 0.4], [0, 1.15, 14.35], ORANGE);
  kit.solid([12, 7, 3], [0, 2.5, 15.8]);
  // Console, with a map of everything you owe money to
  kit.block([4.6, 0.85, 1], [0, 0.425, 13.2], PANEL);
  kit.box([4.6, 0.1, 1.2], [0, 0.92, 13.15], DARK, [-0.18, 0, 0]);
  const rand = random(17);
  for (let i = 0; i < 26; i++) kit.light([0.09, 0.03, 0.09], [-2.1 + rand() * 4.2, 1.0 + rand() * 0.02, 12.85 + rand() * 0.6], ["#ff5a4a", "#ffd166", "#6fe0a8", "#6fd8ff"][i % 4]);
  kit.sign("CHECK ENGINE", 0.7, 0.2, [1.5, 0.62, 12.68], WARN);
  kit.tube([1.1, 0.8, 0.7], [0, 0.4, 11.75], DARK, undefined, 10);
  kit.tube([1.5, 0.08, 1.5], [0, 0.84, 11.75], PANEL, undefined, 20);
  kit.solid([1.3, 1, 1.3], [0, 0.5, 11.75]);
  kit.ring(1.35, 0.03, [0, 1.35, 11.75], "#9fdcff", [0.2, 0, 0.1]);
  kit.light([0.16, 0.16, 0.16], [0, 1.4, 11.75], "#ffd166");
  kit.light([0.1, 0.1, 0.1], [0.52, 1.32, 11.5], "#ff8a4a");
  kit.light([0.1, 0.1, 0.1], [-0.4, 1.5, 12.05], "#d18cff");
  kit.light([0.07, 0.07, 0.07], [-0.55, 1.25, 11.4], "#6fe0a8");
  for (const s of [-1, 1]) kit.at(s * 2.7, 0, 11.6, s * 0.35, () => {
    kit.box([0.85, 0.16, 0.8], [0, 0.55, 0], "#8c3f3a");
    kit.box([0.85, 1.0, 0.16], [0, 1.1, -0.38], "#8c3f3a", [-0.12, 0, 0]);
    kit.tube([0.2, 0.5, 0.3], [0, 0.25, 0], DARK);
    kit.solid([0.8, 1.4, 0.8], [0, 0.7, 0]);
  });
  // Dice on a string. Of course.
  for (const [x, y] of [[-1.2, 3.55], [-1.02, 3.42]]) {
    kit.box([0.01, 4.4 - y, 0.01], [x, (4.4 + y) / 2, 13.9], CREAM);
    kit.box([0.16, 0.16, 0.16], [x, y, 13.9], "#d94a5a", [0.4, x * 7, 0.3]);
  }
}

function buildGalley(kit: LevelKit): void {
  kit.at(4.75, 0, 2.6, 0, () => {
    kit.block([1.05, 0.95, 5], [0, 0.475, 0], WOOD);
    kit.box([1.2, 0.08, 5.15], [-0.03, 0.98, 0], CREAM);
    for (let i = 0; i < 5; i++) {
      kit.box([0.03, 0.72, 0.86], [-0.54, 0.46, -2 + i], "#a67650");
      kit.box([0.05, 0.05, 0.2], [-0.57, 0.66, -2 + i], "#e0a63a");
    }
    // The stew
    kit.tube([0.62, 0.42, 0.66], [-0.05, 1.24, 0.9], "#3a3a44", undefined, 14);
    kit.tube([0.58, 0.03, 0.58], [-0.05, 1.45, 0.9], "#b06a2f", undefined, 14);
    kit.box([0.04, 0.5, 0.04], [0.05, 1.62, 1.0], WOOD, [0.3, 0, 0.35]);
    kit.light([0.5, 0.03, 0.5], [-0.05, 1.03, 0.9], "#ff7a3a");
    for (const [z, h, c] of [[-0.6, 0.3, "#c2417a"], [-0.85, 0.22, "#ffd166"], [-1.1, 0.36, TEAL], [-1.9, 0.26, "#a8503a"]] as const) kit.tube([0.2, h, 0.18], [0.2, 1.02 + h / 2, z], c);
    kit.tube([0.5, 0.1, 0.4], [-0.15, 1.07, -1.6], "#d8d2c4");
    for (const [x, z] of [[-0.2, -1.6], [-0.08, -1.7], [-0.14, -1.5]]) kit.ball([0.15, 0.15, 0.15], [x, 1.18, z], "#9ac25a");
    // Shelf and pans
    kit.box([0.5, 0.07, 4.6], [0.4, 2.15, 0], WOOD);
    for (let i = 0; i < 9; i++) kit.tube([0.2, 0.26 + (i % 3) * 0.06, 0.2], [0.38, 2.33 + (i % 3) * 0.03, -2 + i * 0.5], ["#e8dcc2", "#8fb0a0", "#d98a3a"][i % 3]);
    for (let i = 0; i < 4; i++) {
      kit.tube([0.36 - i * 0.04, 0.07, 0.4 - i * 0.04], [0.1, 1.82, -0.9 + i * 0.55], "#b9773c", [0, 0, Math.PI / 2]);
      kit.box([0.03, 0.24, 0.04], [0.1, 2.05, -0.9 + i * 0.55], DARK);
    }
  });
  kit.sign("NAN'S GALLEY\nOPEN WHEN I SAY SO", 1.9, 0.62, [5.32, 3.0, 2.25], NOTE, [0, Math.PI / 2, 0]);
  // Table
  kit.at(2.75, 0, -4.4, 0, () => {
    kit.tube([1.5, 0.08, 1.5], [0, 0.78, 0], WOOD, undefined, 18);
    kit.tube([0.5, 0.78, 0.2], [0, 0.39, 0], DARK);
    for (const a of [0.4, 2.4, 4.4]) kit.tube([0.42, 0.48, 0.42], [Math.cos(a) * 1.1, 0.24, Math.sin(a) * 1.1], "#8c3f3a");
    for (const [x, z] of [[0.35, 0.2], [-0.4, 0.1]]) kit.tube([0.24, 0.09, 0.32], [x, 0.87, z], CREAM);
    kit.tube([0.1, 0.24, 0.08], [0, 0.94, -0.35], TEAL);
    kit.ball([0.2, 0.2, 0.2], [0, 1.12, -0.35], "#e85f8a");
    kit.solid([1.2, 0.9, 1.2], [0, 0.45, 0]);
    kit.only("box", () => {
      kit.box([0.6, 0.46, 0.46], [-0.1, 1.05, 0.1], "#b98a5a", [0, 0.3, 0]);
      kit.box([0.62, 0.05, 0.12], [-0.1, 1.27, 0.1], "#e8dcc2", [0, 0.3, 0]);
      kit.sign("FRAGILE-ISH", 0.4, 0.12, [-0.03, 1.08, -0.14], NOTE, [0, 0.3, 0]);
    });
  });
}

function buildBunks(kit: LevelKit): void {
  [[-2.6, "#3f6f80"], [2.2, "#8a6a9a"]].forEach(([z, color]) => kit.at(-4.75, 0, z as number, 0, () => {
    for (const y of [0.45, 1.95]) {
      kit.box([1.25, 0.14, 2.7], [0, y, 0], WOOD);
      kit.box([1.1, 0.2, 2.5], [0, y + 0.16, 0], CREAM);
      kit.box([1.14, 0.22, 1.6], [0, y + 0.18, -0.42], color as string);
      kit.box([0.8, 0.16, 0.42], [0, y + 0.32, 1.0], "#f4ecd8");
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box([0.1, 2.75, 0.1], [a * 0.6, 1.38, b * 1.32], DARK);
    for (let i = 0; i < 5; i++) kit.box([0.05, 0.05, 0.42], [0.66, 0.6 + i * 0.36, -0.95], "#b9a98a");
    kit.solid([1.35, 2.8, 2.8], [0, 1.4, 0]);
  }));
  kit.sign("QUIET HOURS: ALL OF THEM", 1.7, 0.32, [-5.32, 3.1, -0.2], NOTE, [0, -Math.PI / 2, 0]);
  // The mirror
  kit.at(-5.25, 0, 7.25, 0, () => {
    kit.box([0.16, 2.3, 1.3], [0, 1.35, 0], "#e0a63a");
    kit.box([0.18, 2.1, 1.1], [0.01, 1.35, 0], "#a9c4d4");
    for (const s of [-1, 1]) for (const y of [0.6, 1.1, 1.6, 2.1]) kit.light([0.08, 0.1, 0.1], [0.1, y, s * 0.62], "#fff0c8");
  });
}

function buildBack(kit: LevelKit): void {
  kit.box([11.4, 4.6, 0.3], [0, 2.3, -9.5], HULL);
  kit.solid([16, 7, 3], [0, 2.5, -10.85]);
  kit.box([2.7, 3, 0.2], [0, 1.5, -9.3], ORANGE);
  kit.box([2.3, 2.75, 0.24], [0, 1.4, -9.28], DARK);
  kit.box([0.06, 2.6, 0.26], [0, 1.4, -9.26], PANEL);
  for (const s of [-1, 1]) kit.light([0.14, 0.4, 0.1], [s * 1.55, 1.7, -9.3], "#6fe0a8");
  kit.sign("OUTSIDE\n(MIND THE GAP)", 1.9, 0.5, [0, 3.32, -9.2], WARN, [0, Math.PI, 0]);
  const crate = (x: number, y: number, z: number, s: number, r: number, color: string) => kit.at(x, y, z, r, () => {
    kit.box([s, s, s], [0, s / 2, 0], color);
    for (const a of [-1, 1]) kit.box([s + 0.03, 0.1, s + 0.03], [0, s / 2 + (a * s) / 2.4, 0], DARK);
  });
  crate(-4.5, 0, -8.2, 1.2, 0.1, "#9a7248");
  crate(-3.2, 0, -8.4, 1.0, -0.15, "#6f7a5a");
  crate(-4.3, 1.2, -8.3, 0.85, 0.4, "#a8503a");
  kit.solid([2.8, 2, 1.5], [-4, 1, -8.4]);
  // The workbench. Everything on it is either a spare part or lunch.
  kit.at(-4.95, 0, -5.8, 0, () => {
    kit.box([0.95, 0.1, 2], [0, 0.95, 0], WOOD);
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box([0.1, 0.95, 0.1], [a * 0.38, 0.47, b * 0.88], DARK);
    kit.box([0.36, 0.3, 0.3], [-0.15, 1.15, 0.55], "#a8503a");
    kit.tube([0.24, 0.3, 0.24], [0.05, 1.12, -0.2], "#7a8494", [Math.PI / 2, 0.4, 0]);
    kit.box([0.5, 0.05, 0.08], [0.15, 1.02, 0.15], "#c9c6c2", [0, 0.5, 0]);
    kit.light([0.1, 0.1, 0.1], [0.05, 1.12, -0.38], "#6fd8ff");
    kit.tube([0.2, 0.08, 0.26], [0, 1.03, -0.7], CREAM);
    kit.solid([0.95, 1.1, 2], [0, 0.55, 0]);
  });
  kit.sign("NAN'S GARAGE", 1.3, 0.3, [-5.32, 2.05, -5.8], WARN, [0, -Math.PI / 2, 0]);
  // The dog's bed. He has never used it.
  kit.tube([1.3, 0.16, 1.15], [4.3, 0.08, -7.75], "#8c3f3a", undefined, 16);
  kit.tube([1.0, 0.1, 1.0], [4.3, 0.15, -7.75], CREAM, undefined, 16);
  kit.sign("RECEIPT", 0.8, 0.2, [5.32, 0.8, -7.75], NOTE, [0, Math.PI / 2, 0]);
}

/** Just married: bunting, a joint sign, and one chair too many. */
function buildJust(kit: LevelKit): void {
  kit.only("married", () => {
    for (const z of [-4, 1, 6]) for (let i = 0; i < 11; i++) {
      const x = -4.5 + i * 0.9;
      kit.box([0.34, 0.4, 0.03], [x, 4.15 - 0.45 * (1 - (x / 4.6) ** 2), z], ["#e85f8a", "#ffd166", "#f4ecd8"][i % 3], [0, 0, Math.PI / 4]);
    }
    kit.sign("OUR SHIP (CREDITORS PERMITTING)", 2.3, 0.36, [-5.32, 3.1, 4.6], NOTE, [0, -Math.PI / 2, 0]);
  });
  // Dinner for two, by the big window
  kit.only("dinner", () => kit.at(1.75, 0, 9.5, 0, () => {
    kit.tube([0.85, 0.06, 0.85], [0, 0.78, 0], CREAM, undefined, 16);
    kit.tube([0.4, 0.78, 0.14], [0, 0.39, 0], DARK);
    for (const s of [-1, 1]) kit.tube([0.22, 0.07, 0.3], [0, 0.85, s * 0.22], "#ffffff");
    for (const s of [-1, 1]) {
      kit.tube([0.05, 0.26, 0.05], [s * 0.2, 0.94, 0], "#f4ecd8");
      kit.light([0.04, 0.08, 0.04], [s * 0.2, 1.11, 0], "#ffd166");
    }
  }));
}

/** A shelf that remembers what you did. */
function buildTrophies(kit: LevelKit): void {
  kit.at(5.1, 0, 7.25, 0, () => {
    for (const y of [1.15, 1.95]) kit.box([0.5, 0.07, 2.1], [0, y, 0], WOOD);
    for (const z of [-1.03, 1.03]) kit.box([0.45, 1.2, 0.06], [0.02, 1.5, z], WOOD);
    kit.sign("THINGS THAT HAPPENED", 1.95, 0.32, [0.2, 2.75, 0], NOTE, [0, Math.PI / 2, 0]);
    const label = (words: string, y: number, z: number) => kit.sign(words, 0.9, 0.17, [-0.26, y - 0.13, z], NOTE, [0, Math.PI / 2, 0]);
    kit.only("miners", () => {
      kit.tube([0.24, 0.2, 0.42], [0, 1.3, -0.52], "#d98a3a");
      kit.tube([0.36, 0.02, 0.36], [0, 1.39, -0.52], "#f0c060");
      label("SOUP, FOR LIFE", 1.15, -0.52);
    });
    kit.only("company", () => {
      kit.tube([0.28, 0.32, 0.28], [0, 1.35, -0.52], "#f4f7fa");
      kit.ring(0.2, 0.04, [0, 1.35, -0.87], "#f4f7fa", [0, 0, Math.PI / 2]);
      kit.box([0.02, 0.14, 0.16], [-0.14, 1.36, -0.52], "#ff5fa2");
      label("EMPLOYEE MUG", 1.15, -0.52);
    });
    kit.only("both", () => {
      kit.box([0.04, 0.42, 0.04], [0, 1.38, -0.52], "#6d7480");
      kit.ball([0.15, 0.17, 0.15], [0, 1.64, -0.52], DARK);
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
export function buildSpace(scene: Scene, planetAt = ORIGIN.add(new Vector3(48, -34, 260)), size = 1): { all: Mesh[]; planets: Record<string, Mesh[]> } {
  const [w, h] = [2048, 1024];
  const tex = new DynamicTexture("stars", { width: w, height: h }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const g = ctx.createLinearGradient(0, 0, w, h);
  for (const [at, c] of [[0, "#070814"], [0.4, "#120f2a"], [0.6, "#1a1236"], [1, "#070814"]] as const) g.addColorStop(at, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rand = random(31);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [rand() * w, h * (0.25 + rand() * 0.5), 60 + rand() * 170];
    const c = ctx.createRadialGradient(x, y, 0, x, y, r);
    c.addColorStop(0, ["rgba(190,90,160,.16)", "rgba(80,110,220,.16)", "rgba(240,150,90,.12)"][i % 3]);
    c.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = c;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2600; i++) {
    const s = rand() < 0.04 ? 2.6 : 0.7 + rand() * 1.1;
    ctx.fillStyle = `rgba(${rand() < 0.3 ? "255,220,180" : "220,232,255"},${0.35 + rand() * 0.65})`;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
  tex.update();
  const sky = new StandardMaterial("space", scene);
  sky.backFaceCulling = false;
  sky.disableLighting = true;
  sky.emissiveTexture = tex;
  sky.fogEnabled = false;
  const dome = MeshBuilder.CreateSphere("space", { diameter: 1500, segments: 16, sideOrientation: 1 }, scene);
  dome.material = sky;
  dome.infiniteDistance = true;

  const planet = (name: string, paint: (c: CanvasRenderingContext2D) => void, ringColor: string | null, isSquare = false): Mesh[] => {
    const t = new DynamicTexture(name, { width: 512, height: 256 }, scene, true);
    paint(t.getContext() as CanvasRenderingContext2D);
    t.update();
    const m = new StandardMaterial(name, scene);
    m.diffuseTexture = t;
    m.emissiveTexture = t;
    m.emissiveColor = new Color3(0.55, 0.55, 0.55);
    m.specularColor = Color3.Black();
    m.disableLighting = true;
    m.fogEnabled = false;
    const ball = isSquare ? MeshBuilder.CreateBox(name, { size: 140 }, scene) : MeshBuilder.CreateSphere(name, { diameter: 190, segments: 32 }, scene);
    ball.position.copyFrom(planetAt);
    ball.scaling.setAll(size);
    ball.rotation.z = 0.35;
    ball.material = m;
    if (!ringColor) return [ball];
    const rm = new StandardMaterial(`${name} ring`, scene);
    rm.disableLighting = true;
    rm.emissiveColor = Color3.FromHexString(ringColor);
    rm.alpha = 0.55;
    rm.fogEnabled = false;
    const ring = MeshBuilder.CreateTorus(`${name} ring`, { diameter: 290, thickness: 16, tessellation: 64 }, scene);
    ring.scaling.set(size, 0.03 * size, size);
    ring.position.copyFrom(ball.position);
    ring.rotation.set(0.35, 0, 0.4);
    ring.material = rm;
    return [ball, ring];
  };
  const spots = (c: CanvasRenderingContext2D, seed: number, base: string, colors: string[], n: number, size: number) => {
    const r = random(seed);
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < n; i++) {
      c.fillStyle = colors[i % colors.length];
      const [x, y, s] = [r() * 512, r() * 256, size * (0.3 + r())];
      for (const dx of [-512, 0, 512]) {
        c.beginPath();
        c.ellipse(x + dx, y, s * 2.4, s * 0.7, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  };
  const planets = {
    overtime: planet("Overtime", (c) => spots(c, 5, "#c8713f", ["#d98a55", "#a85530", "#8f4528", "#e0a06a"], 90, 15), null),
    casino: planet("Golden Exit", (c) => {
      spots(c, 8, "#4a2a66", ["#5c3480", "#3a2054", "#6f3f8f"], 70, 16);
      const r = random(12);
      for (let i = 0; i < 700; i++) { // city lights, all of them on
        c.fillStyle = ["#ffd166", "#ff5fa2", "#fff0c8"][i % 3];
        const k = Math.floor(r() * 5);
        c.fillRect((60 + k * 95 + (r() + r() - 1) * 55 + 512) % 512, 90 + k * 17 + (r() + r() - 1) * 45, 1.6, 1.6);
      }
    }, "#ffd98a"),
    office: planet("Head Office", (c) => { // windows, and nobody home
      c.fillStyle = "#6f8496";
      c.fillRect(0, 0, 512, 256);
      const r = random(9);
      for (let x = 0; x < 64; x++) for (let y = 0; y < 32; y++) {
        c.fillStyle = r() < 0.45 ? "#dcecf8" : r() < 0.5 ? "#50647a" : "#8fa6b8";
        c.fillRect(x * 8 + 1.5, y * 8 + 1.5, 5, 5);
      }
    }, null, true),
  };
  const all = [dome, ...Object.values(planets).flat()];
  for (const m of all) m.isPickable = false;
  return { all, planets };
}
