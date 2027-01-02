// ─────────────────────────────────────────────────────────────────────────────
// STILL LIFE — a planet that is a painting, with a frame around it and three spots left empty.
//
// South to north: the landing pad, a winding path past the cottage and the portrait, and the
// lake. The hill with the sky's easel stands in the east. Beyond the last strokes is bare
// canvas, and then the frame. Meters, relative to ORIGIN.
// How it's drawn: canvasArt.ts (sky and ground), look/brush.ts (everything on screen).
// ─────────────────────────────────────────────────────────────────────────────

import { artNow, type Art, type PaintSpot } from "../config/paintData";
import { Color3, type DynamicTexture, MeshBuilder, StandardMaterial, Vector3, type Mesh, type Scene } from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import { surface } from "../look/surface";
import { EDGE, GROUND, groundStrokes, LAKE, lakeStrokes, PAPER, skyStrokes, type Strokes } from "./canvasArt";
import { LevelKit, type SignStyle } from "./levelKit";
import { parkedShip } from "./parkedShip";
import { random, type Air, type Lighting, type Place, type Spot } from "./place";

const ORIGIN = new Vector3(1800, 0, 0);
const GOLD = "#d9a441", DARK_GOLD = "#a8752c", WOOD = "#8a5f3f", WHITE = "#f1ead8", ROOF = "#b8563a", BLUE = "#4a78a8", BARK = "#5f4636";
const KINDS = { [GOLD]: "metal", [DARK_GOLD]: "metal", [WOOD]: "wood", [WHITE]: "smooth", [ROOF]: "smooth", [BLUE]: "smooth", [BARK]: "wood", "#5f8f3f": "smooth", "#3f6a3c": "smooth", "#8ab456": "smooth", "#e0b040": "smooth", "#8a2f3a": "cloth" } as const;
const PLAQUE: SignStyle = { ink: "#3b2f1c", paper: "#e0a63a" };
const NOTE: SignStyle = { ink: "#3a3a48", paper: "#f6f0e0" };
const CORP: SignStyle = { ink: "#eaf6ff", paper: "#24507a" };

/** In the meadow, right ahead of whoever steps out of the ship. */
const SIGNATURE = new Vector3(0.5, 1.1, 1.5);
/** Which way the portrait looks: at whoever comes up the path. */
const FACING = -2.05;

/** Light for each sky, and for the one that stops halfway. */
const AIR: Record<"none" | NonNullable<Art["sky"]>, Air> = {
  none: { background: [0.8, 0.8, 0.74], fog: { density: 0.004, color: [0.86, 0.86, 0.78] }, sky: { strength: 1.05, color: [1, 0.98, 0.92], ground: [0.55, 0.56, 0.42] }, sun: { strength: 0.85, color: [1, 0.96, 0.86], direction: [0.5, -1, 0.35] } },
  dawn: { background: [0.95, 0.72, 0.52], fog: { density: 0.007, color: [0.98, 0.76, 0.56] }, sky: { strength: 0.85, color: [0.95, 0.85, 0.95], ground: [0.6, 0.45, 0.35] }, sun: { strength: 1.15, color: [1, 0.74, 0.45], direction: [0.35, -0.42, -0.85] } },
  storm: { background: [0.35, 0.42, 0.48], fog: { density: 0.011, color: [0.42, 0.49, 0.54] }, sky: { strength: 0.8, color: [0.72, 0.82, 0.95], ground: [0.32, 0.36, 0.36] }, sun: { strength: 0.5, color: [0.8, 0.88, 1], direction: [-0.3, -1, -0.4] } },
  moons: { background: [0.22, 0.34, 0.5], fog: { density: 0.006, color: [0.3, 0.44, 0.6] }, sky: { strength: 0.72, color: [0.6, 0.74, 1], ground: [0.24, 0.3, 0.42] }, sun: { strength: 0.62, color: [0.82, 0.88, 1], direction: [0.3, -0.75, -0.6] } },
};

/** Where the portrait hangs: the hero's likeness stands here, pressed flat. */
export interface PaintedPlace extends Place {
  portrait: Spot;
  signature: Vector3;
  /** Shows what has been painted. @param fresh this spot is being painted right now. @param name for the signature */
  repaint(art: Art, name: string, fresh?: PaintSpot | null): void;
}
export const isPainted = (p: Place): p is PaintedPlace => p.id === "painted";

const W = 2048, H = 1024;

export function buildPaintedPlanet(scene: Scene, lighting: Lighting): PaintedPlace {
  const { shadows, glow } = lighting;
  const kit = new LevelKit(scene, shadows, 8, KINDS);
  const w = (x: number, z: number, y = 0) => ORIGIN.add(new Vector3(x, y, z));
  kit.at(ORIGIN.x, 0, ORIGIN.z, 0, () => {
    kit.solid([140, 1, 140], [0, -0.5, 0]);
    parkedShip(kit, -39, "#b8a888", "#a09070", "nothing");
    buildFrame(kit);
    buildCottage(kit);
    buildGarden(kit);
    buildEasels(kit);
    buildLake(kit);
    buildEndings(kit);
  });
  kit.finish();

  const ground = picture(scene, "painted ground", W, W);
  const plane = MeshBuilder.CreateGround("painted ground", { width: GROUND * 2, height: GROUND * 2 }, scene);
  plane.position.copyFrom(w(0, 0, 0.015));
  const mat = surface("painted ground", scene, { kind: "smooth" });
  mat.albedoTexture = ground;
  mat.roughness = 1;
  mat.specularIntensity = 0; // the sun would leave a white spot on the grass
  plane.material = mat;
  plane.receiveShadows = true;
  plane.isPickable = false;
  plane.metadata = { dark: true };
  const groundCtx = ground.getContext() as CanvasRenderingContext2D;
  groundStrokes(groundCtx, W).paint(Infinity);
  ground.update();

  const sky = picture(scene, "painted sky", W, H);
  sky.wrapU = sky.wrapV = 1; // the sky goes round
  sky.vScale = -1; // we stand inside the ball, and it counts from below
  const dome = MeshBuilder.CreateSphere("painted sky", { diameter: 820, segments: 24, sideOrientation: 1 }, scene);
  dome.infiniteDistance = true;
  const skyMat = new StandardMaterial("painted sky", scene);
  skyMat.disableLighting = true;
  skyMat.emissiveTexture = sky;
  skyMat.emissiveColor = Color3.Black(); // the picture is added to it
  skyMat.fogEnabled = false;
  skyMat.backFaceCulling = false;
  dome.material = skyMat;
  dome.applyFog = false;
  dome.isPickable = false;
  dome.metadata = { dark: true };
  const skyCtx = sky.getContext() as CanvasRenderingContext2D;

  const name = signature(scene);
  let shown: Art["sky"] | undefined;
  let hasLake = false;
  const work: { strokes: Strokes; on: DynamicTexture; perSecond: number }[] = [];
  let sinceUpdate = 0;

  const paint = (strokes: Strokes, on: DynamicTexture, seconds: number, count: number) => {
    if (seconds === 0) {
      strokes.paint(Infinity);
      on.update();
    } else work.push({ strokes, on, perSecond: count / seconds });
  };

  const place: PaintedPlace = {
    id: "painted",
    air: AIR.none,
    spawnPoint: w(0, -27.6, 1.2),
    shadows, glow, crates: [],
    halfSize: 24,
    navCenter: w(0, 0),
    enemySpawns: [w(-13, 5), w(13, 5)],
    dummySpot: null,
    people: {
      ida: { at: w(-7.2, -6.4), yaw: 2.3 },
      bertram: { at: w(10.4, -22.4), yaw: -1.5 },
    },
    usables: [
      { id: "ship", at: w(0, -32.4), reach: 2.3 },
      { id: "easel sky", at: w(18.6, 5.2), reach: 2.6 },
      { id: "easel lake", at: w(-4.6, 7.4), reach: 2.6 },
      { id: "easel sitter", at: w(5.2, -18.2), reach: 2.6 },
    ],
    door: { at: w(0, -27.6, 1.2), yaw: 0 },
    wake: { at: w(-9.5, -4.6, 1.2), yaw: 2 },
    digs: [w(-20, 16), w(20.5, -20), w(-21, -19)],
    gateSpot: w(0, 2),
    portrait: { at: w(8.2 + Math.sin(FACING) * 0.13, -19.6 + Math.cos(FACING) * 0.13, 0.42), yaw: FACING },
    signature: ORIGIN.add(SIGNATURE),
    isInYard: () => false,
    setGate: () => {},
    show: (group, visible) => kit.show(group, visible),
    repaint: (art, who, fresh = null) => {
      const now = artNow(art);
      if (now.sky !== shown) {
        shown = now.sky;
        work.length = 0;
        paint(skyStrokes(skyCtx, W, H, shown), sky, fresh === "sky" ? 4.5 : 0, 11000);
        place.air = AIR[shown ?? "none"];
        lighting.set(place.air);
      }
      if (now.lake && !hasLake) {
        hasLake = true;
        paint(lakeStrokes(groundCtx, W), ground, fresh === "lake" ? 1.6 : 0, 60000);
      }
      for (const l of ["boat", "swans", "bridge"]) kit.show(l, now.lake === l);
      kit.show("emptySitter", art.sitter === null);
      kit.show("sold", art.end === "sold");
      kit.show("open", art.end === "open");
      for (const s of ["sky", "lake", "sitter"] as const) kit.show(`brush ${s}`, art[s] === null);
      name.write(art.end === "signed" ? who : null);
    },
    update: (dt) => {
      const [job] = work;
      if (!job || dt <= 0) return;
      job.strokes.paint(Math.ceil(job.perSecond * dt));
      sinceUpdate += dt;
      // Sending the picture to the graphics card is the slow part.
      if (sinceUpdate < 0.05 && !job.strokes.isDone) return;
      sinceUpdate = 0;
      job.on.update();
      if (job.strokes.isDone) work.shift();
    },
  };
  return place;
}

function picture(scene: Scene, name: string, width: number, height: number): DynamicTexture {
  const t = new PaintedTexture(name, { width, height }, scene, true);
  t.anisotropicFilteringLevel = 8;
  return t;
}

/** Red, in the corner of the meadow, where a painter would put it. Much too big. */
function signature(scene: Scene): { write(name: string | null): void } {
  const t = new PaintedTexture("signature", { width: 1024, height: 256 }, scene, true);
  t.hasAlpha = true;
  const m: Mesh = MeshBuilder.CreateGround("signature", { width: 13, height: 3.25 }, scene);
  m.position.copyFrom(ORIGIN.add(SIGNATURE));
  m.rotation.set(-0.7, 0, 0); // tilted, so you can read it from where you arrive
  const mat = new StandardMaterial("signature", scene);
  mat.diffuseTexture = mat.emissiveTexture = t;
  mat.emissiveColor = Color3.Black();
  mat.specularColor = Color3.Black();
  mat.useAlphaFromDiffuseTexture = true;
  mat.disableLighting = true;
  mat.zOffset = -2;
  m.material = mat;
  m.isPickable = false;
  m.metadata = { dark: true };
  let last: string | null = "";
  return {
    write(name) {
      m.isVisible = name !== null;
      if (name === last || name === null) return;
      last = name;
      const c = t.getContext() as CanvasRenderingContext2D;
      c.clearRect(0, 0, 1024, 256);
      c.fillStyle = c.strokeStyle = "#c42a20";
      c.textAlign = "center";
      let size = 190;
      c.font = `italic 700 ${size}px "Brush Script MT", "Segoe Script", "Snell Roundhand", cursive`;
      size *= Math.min(1, 900 / c.measureText(name).width);
      c.font = c.font.replace(/\d+px/, `${Math.floor(size)}px`);
      c.fillText(name, 512, 165);
      c.lineWidth = 12;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(150, 215);
      c.quadraticCurveTo(520, 180, 900, 222);
      c.stroke();
      t.update();
    },
  };
}

/** The whole planet has a gold frame. You can't walk out of a picture. */
function buildFrame(kit: LevelKit): void {
  const [x, south, north] = [EDGE + 6, -52, 38];
  const [mid, long] = [(south + north) / 2, north - south];
  const side = (at: [number, number], size: [number, number]) => {
    const along = size[0] > size[1];
    kit.box([size[0], 2.4, size[1]], [at[0], 1.2, at[1]], GOLD);
    kit.box([size[0] + (along ? 0 : -1.5), 3.2, size[1] + (along ? -1.5 : 0)], [at[0], 1.6, at[1]], DARK_GOLD);
    kit.solid([size[0], 14, size[1]], [at[0], 7, at[1]]);
  };
  side([-x, mid], [3.4, long]);
  side([x, mid], [3.4, long]);
  side([0, south], [x * 2 + 3.4, 3.4]);
  side([0, north], [x * 2 + 3.4, 3.4]);
  for (const sx of [-1, 1]) for (const z of [south, north]) kit.ball([5, 3.6, 5], [sx * x, 2, z], GOLD);
  // Studs along the frame, and pots left where the paint ran out
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) kit.ball([0.9, 0.9, 0.9], [s * x, 3.2, south + 6 + i * 9.6], GOLD);
  const pot = random(4);
  for (const [px, pz, c] of [[-30.6, 4, "#e0b040"], [30.4, -12, "#d8402e"], [-30.8, -16, "#5f8f3f"], [30.8, 18, "#4a78a8"], [31.6, 17, "#f1ead8"]] as const) {
    kit.tube([0.7, 0.75, 0.7], [px, 0.37, pz], "#c9c2b0");
    kit.tube([0.6, 0.06, 0.6], [px, 0.75, pz], c);
    kit.ball([1.3 + pot() * 0.6, 0.05, 1 + pot() * 0.5], [px + 0.9, 0.03, pz + 0.4], c);
  }
  kit.sign("PLEASE DO NOT STEP OUT OF THE PICTURE", 6.4, 0.8, [0, 3.6, north - 1.9], PLAQUE);
}

function buildCottage(kit: LevelKit): void {
  kit.at(-14.5, 0, -8, 0.5, () => {
    kit.block([6.4, 3, 5], [0, 1.5, 0], WHITE);
    // Crooked, because straight lines are for offices
    for (const s of [-1, 1]) kit.box([7.4, 0.28, 3.7], [0, 3.9, s * 1.5], ROOF, [s * 0.62, 0, 0.03]);
    for (const s of [-1, 1]) kit.tube([4.9, 1.75, 0.2], [s * 2.98, 3.75, 0], WHITE, [0, 0, 0], 4);
    kit.box([0.8, 1.9, 0.8], [1.9, 4.9, -0.7], "#a86a4a", [0, 0, 0.06]);
    kit.box([1.2, 2.1, 0.14], [0.4, 1.05, -2.53], BLUE);
    kit.ball([0.12, 0.12, 0.12], [0.85, 1.05, -2.64], GOLD);
    for (const s of [-2, 2.1]) {
      kit.light([1, 1, 0.08], [s, 1.65, -2.52], "#ffd98a");
      kit.box([0.08, 1.1, 0.12], [s, 1.65, -2.56], BLUE);
      kit.box([1.1, 0.08, 0.12], [s, 1.65, -2.56], BLUE);
      kit.box([1.3, 0.22, 0.34], [s, 1.03, -2.66], WOOD);
      for (let i = 0; i < 5; i++) kit.ball([0.24, 0.24, 0.24], [s - 0.5 + i * 0.25, 1.24, -2.68], i % 2 ? "#d8402e" : "#f0cc6a");
    }
  });
  // The letter that started it, and forty years of cleaning brushes
  kit.at(-8.6, 0, -11.6, -0.6, () => {
    for (const s of [-1, 1]) kit.box([0.12, 1.9, 0.12], [s * 0.75, 0.95, 0], WOOD);
    kit.sign("CONSOLIDATED EVERYTHING ORDERS:\n1 (ONE) VIEW. FOR INDOORS.\nPAYMENT WHEN FINISHED", 1.9, 0.9, [0, 1.55, -0.08], CORP);
    kit.box([2.06, 1.06, 0.05], [0, 1.55, 0.03], WOOD);
  });
  kit.at(-6, 0, -9, -0.4, () => {
    kit.box([1.8, 0.1, 0.9], [0, 0.85, 0], WOOD);
    for (const s of [-1, 1]) for (const d of [-1, 1]) kit.box([0.1, 0.85, 0.1], [s * 0.8, 0.42, d * 0.36], WOOD);
    ["#d8402e", "#e0b040", "#4a78a8", "#5f8f3f", "#f1ead8"].forEach((c, i) => {
      kit.tube([0.2, 0.26, 0.2], [-0.7 + i * 0.34, 1.03, 0.1 * (i % 2)], "#c9c2b0");
      kit.tube([0.17, 0.03, 0.17], [-0.7 + i * 0.34, 1.17, 0.1 * (i % 2)], c);
    });
    kit.solid([1.9, 1, 1], [0, 0.5, 0]);
  });
}

/** Trees like flames and trees like clouds. */
function buildGarden(kit: LevelKit): void {
  const c = random(12);
  const cypress = (x: number, z: number, h: number) => {
    kit.tube([0.5, 1.2, 0.4], [x, 0.6, z], BARK);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const wide = (1 - t) ** 0.7 * 1.9 + 0.25;
      kit.ball([wide, h * 0.3, wide], [x + Math.sin(i * 1.7) * 0.16, 1.1 + t * (h - 1), z + Math.cos(i * 1.3) * 0.14], i % 2 ? "#3f6a3c" : "#2f5438");
    }
    kit.solid([1.2, 6, 1.2], [x, 3, z]);
  };
  const oak = (x: number, z: number, s: number, color = "#5f8f3f") => {
    kit.tube([0.7 * s, 2.6 * s, 0.4 * s], [x, 1.3 * s, z], BARK, [0.05, 0, 0.08]);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      kit.ball([(1.7 + c()) * s, (1.4 + c() * 0.7) * s, (1.7 + c()) * s], [x + Math.cos(a) * 1.1 * s * (i / 9 + 0.2), (3 + (i % 3) * 0.6) * s, z + Math.sin(a) * 1.1 * s * (i / 9 + 0.2)], [color, "#8ab456", "#4c7a3a"][i % 3]);
    }
    kit.solid([0.9 * s, 4, 0.9 * s], [x, 2, z]);
  };
  cypress(-22, -14, 9);
  cypress(-24.4, -11.6, 7);
  cypress(22.5, -6, 10);
  cypress(20.6, 21, 8);
  cypress(-19.6, 24, 9.5);
  oak(-20.5, -2.6, 1.25);
  oak(22.8, -16, 1.35, "#c87a3a");
  oak(6.8, -6.2, 1.1);
  oak(-15.4, 18.4, 1.3, "#d8a040");
  // Sheaves in the wheat, all leaning on each other
  for (const [x, z] of [[-18, 2], [-22, 5.4], [-17, 8.6], [-23, 10.6]]) for (let i = 0; i < 6; i++) kit.tube([0.5, 1.5, 0.16], [x + Math.cos(i) * 0.36, 0.7, z + Math.sin(i) * 0.36], "#e0b040", [Math.sin(i) * -0.28, 0, Math.cos(i) * 0.28], 7);
  // The hill in the east, with the best view of what isn't there
  kit.ball([13, 3, 11], [19.4, -0.35, 9.5], "#74a44a");
  kit.mound([13, 3, 11], [19.4, -0.35, 9.5]);
  // Garden fence along the path, drawn freehand
  for (let i = 0; i < 9; i++) {
    const z = -24 + i * 2.1;
    kit.box([0.1, 1 + c() * 0.25, 0.1], [-4.4 + Math.sin(z * 0.16) * 2.6, 0.5, z], WOOD, [0, 0, (c() - 0.5) * 0.24]);
    if (i < 8) kit.box([0.06, 0.09, 2.2], [-4.4 + Math.sin((z + 1) * 0.16) * 2.6, 0.72, z + 1.05], WOOD, [(c() - 0.5) * 0.1, 0.12 * Math.cos(z * 0.16), 0]);
  }
}

function easel(kit: LevelKit, x: number, z: number, yaw: number, words: string, spot: PaintSpot, y = 0): void {
  kit.at(x, y, z, yaw, () => {
    for (const s of [-1, 1]) kit.box([0.08, 2.1, 0.08], [s * 0.42, 1.02, 0.1], WOOD, [0.12, 0, s * -0.12]);
    kit.box([0.08, 2, 0.08], [0, 0.95, 0.55], WOOD, [-0.34, 0, 0]);
    kit.box([1.1, 0.07, 0.16], [0, 0.86, -0.04], WOOD);
    kit.box([1.2, 0.95, 0.05], [0, 1.38, -0.02], PAPER, [0.12, 0, 0]);
    kit.only(`brush ${spot}`, () => {
      kit.sign(words, 1.05, 0.34, [0, 1.36, -0.07], NOTE, [0.12, 0, 0]);
      // Red and shining, so you see it from the path
      kit.box([0.05, 0.05, 0.95], [0.36, 0.98, -0.16], "#d8402e", [0, 0.5, 0]);
      kit.light([0.09, 0.09, 0.2], [0.12, 0.98, -0.58], "#ffb13d", [0, 0.5, 0]);
    });
    kit.solid([1, 1.8, 0.7], [0, 0.9, 0.2]);
  });
}

function buildEasels(kit: LevelKit): void {
  easel(kit, 18.6, 6.2, 0, "SKY:\nto be continued", "sky", 0.76);
  easel(kit, -4.6, 8.4, 0, "LAKE:\nsomething here?", "lake");
  easel(kit, 6, -17.4, 0.7, "BERTRAM'S FRIEND:\n???", "sitter");
  // The frame beside Bertram, as tall as a door
  kit.at(8.2, 0, -19.6, FACING, () => {
    kit.box([2.3, 2.9, 0.12], [0, 1.75, -0.1], "#6a5a48");
    kit.box([2.1, 2.7, 0.05], [0, 1.75, -0.02], "#8a9a94");
    for (const s of [-1, 1]) {
      kit.box([0.26, 3.3, 0.3], [s * 1.2, 1.75, 0], GOLD);
      kit.box([2.6, 0.26, 0.3], [0, 1.75 + s * 1.5, 0], GOLD);
      kit.box([0.14, 3.4, 0.14], [s * 0.9, 1.6, -0.5], WOOD, [0.16, 0, 0]);
    }
    for (const sx of [-1, 1]) for (const s of [-1, 1]) kit.ball([0.42, 0.42, 0.42], [sx * 1.2, 1.75 + s * 1.5, 0.04], GOLD);
    kit.sign("SOMEBODY", 0.9, 0.18, [0, 0.24, 0.17], PLAQUE, [0, Math.PI, 0]);
    kit.solid([2.8, 3.4, 0.9], [0, 1.7, -0.3]);
    kit.only("emptySitter", () => kit.box([2.08, 2.68, 0.03], [0, 1.75, 0.02], PAPER));
  });
}

function buildLake(kit: LevelKit): void {
  // You can't swim in a painting. You'd only smear it.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    kit.solid([4.9, 1.6, 0.6], [LAKE.x + Math.sin(a) * (LAKE.r + 0.3), 0.8, LAKE.z + Math.cos(a) * (LAKE.r - 1)], [0, a, 0]);
    if (i % 2) for (let k = 0; k < 4; k++) kit.box([0.06, 0.9 + (k % 3) * 0.25, 0.06], [LAKE.x + Math.sin(a + k * 0.05) * (LAKE.r + 0.2), 0.45, LAKE.z + Math.cos(a + k * 0.05) * (LAKE.r - 1)], "#5f8f3f", [0.1 * k - 0.15, 0, 0.12]);
  }
  kit.at(LAKE.x, 0, LAKE.z, 0, () => {
    kit.only("boat", () => {
      kit.at(0.6, 0, -0.5, 0.7, () => {
        kit.box([1.7, 0.5, 4], [0, 0.32, 0], "#a8503a");
        for (const s of [-1, 1]) kit.box([1.15, 0.5, 1.15], [0, 0.33, s * 2], "#a8503a", [0, Math.PI / 4, 0]);
        kit.box([1.35, 0.1, 3.7], [0, 0.56, 0], WOOD);
        kit.box([0.12, 4.4, 0.12], [0, 2.6, 0.3], WOOD);
        for (let i = 0; i < 6; i++) kit.box([0.06, 0.62, 2.5 - i * 0.4], [0.1, 1.5 + i * 0.6, -1 + i * 0.2], i % 2 ? "#f1ead8" : "#e8a04a");
        kit.box([1.3, 0.1, 0.4], [0, 0.72, -1.2], WOOD);
        // Somebody's lunch
        kit.box([0.34, 0.16, 0.26], [0.2, 0.85, -1.2], "#e4d4a0");
      });
    });
    kit.only("swans", () => {
      for (const [x, z, yaw, s] of [[-2.2, -1.4, 0.5, 1], [0.4, 0.6, 0.1, 1.15], [2.6, -1.8, -0.5, 0.95], [1.4, -3.4, 0.2, 0.8]]) kit.at(x, 0, z, yaw + Math.PI, () => {
        kit.ball([0.9 * s, 0.7 * s, 1.5 * s], [0, 0.36 * s, 0], WHITE);
        for (const k of [-1, 1]) kit.ball([0.3 * s, 0.6 * s, 1.2 * s], [k * 0.42 * s, 0.56 * s, -0.14], "#fffdf4");
        for (let i = 0; i < 6; i++) kit.ball([0.24 * s, 0.3 * s, 0.24 * s], [0, (0.55 + i * 0.17) * s, (0.62 + Math.sin(i * 0.62) * 0.2) * s], WHITE);
        kit.ball([0.28 * s, 0.26 * s, 0.4 * s], [0, 1.56 * s, 0.72 * s], WHITE);
        kit.box([0.12 * s, 0.09 * s, 0.24 * s], [0, 1.52 * s, 1.0 * s], "#e8803a");
        // Angry ones
        for (const k of [-1, 1]) kit.box([0.12 * s, 0.035 * s, 0.03 * s], [k * 0.08 * s, 1.66 * s, 0.88 * s], "#1c1830", [0, 0, k * 0.5]);
      });
    });
    kit.only("bridge", () => {
      const n = 11;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const z = 8.6 - t * 9;
        const y = 0.5 + Math.sin(t * Math.PI * 0.52) * 2.3;
        kit.box([2.4, 0.16, 0.98], [0, y, z], i % 2 ? WOOD : "#9a6f4a", [0.32 - t * 0.3, 0, 0]);
        for (const s of [-1, 1]) {
          kit.box([0.12, 1, 0.12], [s * 1.12, y + 0.5, z], ROOF);
          kit.box([0.1, 0.1, 1.02], [s * 1.12, y + 1.02, z], ROOF, [0.32 - t * 0.3, 0, 0]);
        }
        if (i % 3 === 1) for (const s of [-1, 1]) kit.box([0.22, y, 0.22], [s * 0.9, y / 2, z], BARK);
      }
      kit.sign("MIND THE GAP", 1.6, 0.36, [0, 3.35, -0.95], PLAQUE);
    });
  });
}

function buildEndings(kit: LevelKit): void {
  kit.only("sold", () => {
    // A velvet rope along the path
    for (let i = 0; i < 7; i++) {
      const z = -22 + i * 4;
      const x = 3 + Math.sin(z * 0.16) * 2.6;
      kit.tube([0.4, 0.08, 0.4], [x, 0.04, z], GOLD);
      kit.tube([0.08, 1, 0.08], [x, 0.5, z], GOLD);
      kit.ball([0.18, 0.18, 0.18], [x, 1.05, z], GOLD);
      if (i < 6) for (let k = 1; k < 24; k++) kit.ball([0.12, 0.12, 0.26], [3 + Math.sin((z + k / 6) * 0.16) * 2.6, 0.92 - Math.sin((k / 24) * Math.PI) * 0.32, z + k / 6], "#8a2f3a");
    }
    kit.at(4.6, 0, -23.4, 0, () => {
      for (const s of [-1, 1]) kit.box([0.12, 1.6, 0.12], [s * 1.3, 0.8, 0.06], WOOD);
      kit.sign("VIEW (1 OF 1)\nPROPERTY OF CONSOLIDATED EVERYTHING\nLOOKING: 2 CREDITS", 3.2, 1.2, [0, 1.6, 0], CORP);
      kit.box([3.36, 1.36, 0.05], [0, 1.6, 0.13], WOOD);
    });
  });
  kit.only("open", () => {
    // The corner nobody may finish
    kit.at(22.4, 0, -23.6, 0, () => {
      kit.box([7, 0.04, 6], [0, 0.03, 0], PAPER);
      for (const s of [-1, 1]) kit.box([0.1, 3, 0.1], [s * 0.42, 1.45, 1.6], WOOD, [0.25, 0, 0]);
      for (let i = 0; i < 5; i++) kit.box([0.8, 0.07, 0.12], [0, 0.45 + i * 0.52, 1.24 + i * 0.13], WOOD);
      kit.sign("NOT FINISHED\n(do not finish)", 2, 0.7, [-1.9, 1.3, 0.8], NOTE, [0, 2.5, 0]);
      for (const s of [-1, 1]) kit.box([0.08, 1.2, 0.08], [-1.9 + s * 0.7, 0.6, 0.86], WOOD);
    });
  });
}
