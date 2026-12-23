// ─────────────────────────────────────────────────────────────────────────────
// TEST LEVEL — a gray-box "test range" on an alien moon.
//
// Gray-boxing means building with plain shapes to test how things *play*
// before any real art exists. This range has stairs (step height), a ramp
// (slopes), a tall wall (camera collision), pushable crates (physics), and
// open space (running feel), a training dummy, and places for waves of enemies.
// ─────────────────────────────────────────────────────────────────────────────

import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  GlowLayer,
  HemisphericLight,
  MeshBuilder,
  PhysicsAggregate,
  PhysicsShapeType,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  Vector3,
  type Mesh,
  type PhysicsBody,
  type Scene,
} from "../core/babylon";
import { LAYER } from "../core/physics";

export interface Level {
  spawnPoint: Vector3;
  shadows: ShadowGenerator;
  glow: GlowLayer;
  /** Loose objects that blades, bolts and Gravity Wells can move. */
  crates: PhysicsBody[];
  /** The playable area reaches this far from the middle. */
  halfSize: number;
  /** Where waves of enemies appear. */
  enemySpawns: Vector3[];
  dummySpot: Vector3;
}

export function buildTestLevel(scene: Scene): Level {
  scene.clearColor = new Color4(0.02, 0.025, 0.05, 1);
  scene.ambientColor = new Color3(0.25, 0.25, 0.3);
  scene.fogMode = 2; // exponential fog fades the far edge of the range
  scene.fogDensity = 0.008;
  scene.fogColor = new Color3(0.05, 0.06, 0.11);

  // ── Lighting ───────────────────────────────────────────────────────────────
  const sky = new HemisphericLight("skyLight", new Vector3(0.2, 1, 0.1), scene);
  sky.intensity = 0.55;
  sky.diffuse = new Color3(0.75, 0.8, 1.0);
  sky.groundColor = new Color3(0.2, 0.12, 0.25);

  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.35), scene);
  sun.position = new Vector3(40, 60, -30);
  sun.intensity = 1.6;
  sun.diffuse = new Color3(1.0, 0.9, 0.8);

  const shadows = new ShadowGenerator(2048, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.bias = 0.0008;
  shadows.normalBias = 0.02;

  const glow = new GlowLayer("glow", scene);
  glow.intensity = 0.7;

  // ── Materials ──────────────────────────────────────────────────────────────
  const floorMat = gridMaterial(scene, "floorMat", "#2a2f45", "#4b5a8a", 2);
  const blockMat = gridMaterial(scene, "blockMat", "#3a3550", "#6b5f9a", 1);
  const accentMat = solidMaterial(scene, "accentMat", new Color3(0.95, 0.55, 0.2));
  const crateMat = gridMaterial(scene, "crateMat", "#6a4a2a", "#a07040", 1);
  const beaconMat = solidMaterial(scene, "beaconMat", new Color3(0.2, 0.9, 1.0), true);

  // ── Ground ────────────────────────────────────────────────────────────────
  const ground = MeshBuilder.CreateBox("ground", { width: 140, depth: 140, height: 1 }, scene);
  ground.position.y = -0.5;
  ground.material = floorMat;
  setUV(floorMat, 70);
  ground.receiveShadows = true;
  makeStatic(ground, scene);

  // ── Helper to place solid blocks ───────────────────────────────────────────
  const block = (
    name: string,
    size: { w: number; h: number; d: number },
    pos: Vector3,
    mat: StandardMaterial = blockMat,
    rotX = 0,
    rotY = 0,
    solid = true,
  ): Mesh => {
    const m = MeshBuilder.CreateBox(name, { width: size.w, height: size.h, depth: size.d }, scene);
    m.position = pos;
    m.rotation.x = rotX;
    m.rotation.y = rotY;
    m.material = mat;
    m.receiveShadows = true;
    shadows.addShadowCaster(m);
    if (solid) makeStatic(m, scene);
    return m;
  };

  // Stairs up to a platform. The steps you see have no collision; instead an
  // invisible ramp lies along their edges. Shipped games do this a lot: it makes
  // stairs feel smooth to walk on (no bumping up each step).
  const stepH = 0.3;
  const steps = 12; // 12 × 0.3 m = 3.6 m tall
  for (let i = 0; i < steps; i++) {
    block(
      `stair${i}`,
      { w: 4, h: stepH * (i + 1), d: 0.8 },
      new Vector3(12, (stepH * (i + 1)) / 2, 4 + i * 0.8),
      blockMat,
      0,
      0,
      false,
    );
  }
  {
    // Ramp surface runs from the floor in front of the first step up to the platform's edge.
    const startZ = 4 - 0.4 - 0.8; // one step-depth in front of the first stair
    const endZ = 4 + (steps - 1) * 0.8 + 0.4; // the platform's near edge
    const run = endZ - startZ;
    const rise = stepH * steps;
    const angle = Math.atan2(rise, run);
    const thick = 0.2;
    const stairRamp = MeshBuilder.CreateBox("stairRamp", { width: 4, height: thick, depth: Math.hypot(run, rise) }, scene);
    stairRamp.rotation.x = -angle;
    stairRamp.position = new Vector3(
      12,
      rise / 2 - (thick / 2) * Math.cos(angle),
      (startZ + endZ) / 2 + (thick / 2) * Math.sin(angle),
    );
    stairRamp.isVisible = false;
    makeStatic(stairRamp, scene);

    // Solid filling just under the ramp, so nobody walks in from the side.
    for (let i = 0; i < steps; i++) {
      const top = (rise * 0.8 * (i + 1)) / run - 0.06;
      const fill = MeshBuilder.CreateBox("stairFill", { width: 4, height: top, depth: 0.8 }, scene);
      fill.position.set(12, top / 2, 4 + i * 0.8);
      fill.isVisible = false;
      makeStatic(fill, scene);
    }
  }
  const platformTop = stepH * steps;
  const platformZ = 17.2; // starts right where the top stair ends
  block("stairPlatform", { w: 8, h: platformTop, d: 8 }, new Vector3(12, platformTop / 2, platformZ));

  // Ramp up to a second platform (tests slopes)
  const rampLen = 12;
  const rampAngle = Math.asin(platformTop / rampLen); // ~17.5°, so the top meets the platform
  const rampZ = platformZ - 4 - Math.cos(rampAngle) * (rampLen / 2);
  block(
    "ramp",
    { w: 4, h: 0.4, d: rampLen },
    new Vector3(-12, Math.sin(rampAngle) * (rampLen / 2) - 0.1, rampZ),
    blockMat,
    -rampAngle,
  );
  block("rampPlatform", { w: 8, h: platformTop, d: 8 }, new Vector3(-12, platformTop / 2, platformZ));

  // A bridge between the two platforms
  block("bridge", { w: 16, h: 0.3, d: 2.5 }, new Vector3(0, platformTop - 0.15, platformZ), accentMat);

  // Tall wall to test camera collision (back the camera into it)
  block("wall", { w: 20, h: 6, d: 1 }, new Vector3(0, 3, -16));

  // Pillars
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    block(`pillar${i}`, { w: 1.2, h: 5, d: 1.2 }, new Vector3(Math.cos(a) * 26, 2.5, Math.sin(a) * 26 - 4));
  }

  // Low cover walls (future firefight cover)
  block("cover1", { w: 4, h: 1.1, d: 0.6 }, new Vector3(-6, 0.55, -6), accentMat);
  block("cover2", { w: 4, h: 1.1, d: 0.6 }, new Vector3(5, 0.55, -8), accentMat, 0, 0.5);
  block("cover3", { w: 0.6, h: 1.1, d: 4 }, new Vector3(-2, 0.55, -11), accentMat);

  // Pushable crates (dynamic physics bodies)
  const crates: PhysicsBody[] = [];
  for (let i = 0; i < 6; i++) {
    const c = MeshBuilder.CreateBox(`crate${i}`, { size: 1 }, scene);
    c.position = new Vector3(4 + (i % 3) * 1.1, 0.5 + Math.floor(i / 3) * 1.05, -2);
    c.material = crateMat;
    c.receiveShadows = true;
    shadows.addShadowCaster(c);
    const crate = new PhysicsAggregate(c, PhysicsShapeType.BOX, { mass: 8, friction: 0.6, restitution: 0.05 }, scene);
    crate.shape.filterMembershipMask = LAYER.crate;
    crate.shape.filterCollideMask = LAYER.world | LAYER.crate | LAYER.fighter;
    crates.push(crate.body);
  }

  // Glowing beacons around the spawn pad
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = MeshBuilder.CreateCylinder(`beacon${i}`, { height: 1.6, diameter: 0.25 }, scene);
    b.position = new Vector3(Math.cos(a) * 3.2, 0.8, Math.sin(a) * 3.2);
    b.material = beaconMat;
    makeStatic(b, scene, PhysicsShapeType.CYLINDER);
  }
  const pad = MeshBuilder.CreateCylinder("spawnPad", { height: 0.06, diameter: 5, tessellation: 48 }, scene);
  pad.position.y = 0.03;
  const padMat = solidMaterial(scene, "padMat", new Color3(0.06, 0.16, 0.22));
  padMat.emissiveColor = new Color3(0.03, 0.1, 0.13);
  pad.material = padMat;
  glow.addExcludedMesh(pad);
  pad.receiveShadows = true;

  for (const m of buildSky(scene)) glow.addExcludedMesh(m);

  return {
    spawnPoint: new Vector3(0, 1.5, 0),
    shadows,
    glow,
    crates,
    halfSize: 33,
    enemySpawns: [
      new Vector3(18, 0, -6),
      new Vector3(-18, 0, -6),
      new Vector3(20, 0, 1),
      new Vector3(-20, 0, 1),
      new Vector3(13, 0, -13),
      new Vector3(-13, 0, -13),
    ],
    dummySpot: new Vector3(-5, 0, 3),
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeStatic(mesh: Mesh, scene: Scene, shape = PhysicsShapeType.BOX): void {
  putInWorldLayer(new PhysicsAggregate(mesh, shape, { mass: 0, friction: 0.8 }, scene));
}

function putInWorldLayer(a: PhysicsAggregate): void {
  a.shape.filterMembershipMask = LAYER.world;
  a.shape.filterCollideMask = LAYER.crate | LAYER.fighter;
}

function solidMaterial(scene: Scene, name: string, color: Color3, emissive = false): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.specularColor = new Color3(0.1, 0.1, 0.1);
  if (emissive) m.emissiveColor = color.scale(0.9);
  return m;
}

/** A material with a drawn grid so you can judge distance and speed while moving. */
function gridMaterial(scene: Scene, name: string, base: string, line: string, cells: number): StandardMaterial {
  const size = 256;
  const tex = new DynamicTexture(`${name}Tex`, size, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  const step = size / cells;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }
  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 8;

  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = tex;
  m.specularColor = new Color3(0.08, 0.08, 0.1);
  return m;
}

function setUV(mat: StandardMaterial, repeat: number): void {
  const t = mat.diffuseTexture as Texture;
  t.uScale = repeat;
  t.vScale = repeat;
}

/** Starfield + a big ringed planet hanging in the sky. */
function buildSky(scene: Scene): Mesh[] {
  const size = 2048;
  const tex = new DynamicTexture("starsTex", { width: size, height: size / 2 }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  const grad = ctx.createLinearGradient(0, 0, 0, size / 2);
  grad.addColorStop(0, "#03030a");
  grad.addColorStop(0.5, "#0a0c1e");
  grad.addColorStop(1, "#1a1030");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size / 2);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * size;
    const y = rand() * (size / 2) * 0.62;
    const r = rand() < 0.94 ? rand() * 1.2 + 0.3 : rand() * 2.2 + 1;
    ctx.fillStyle = `rgba(${200 + rand() * 55},${200 + rand() * 55},255,${0.4 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  tex.update();

  const skyMat = new StandardMaterial("skyMat", scene);
  skyMat.backFaceCulling = false;
  skyMat.disableLighting = true;
  skyMat.emissiveTexture = tex;
  skyMat.fogEnabled = false;
  const dome = MeshBuilder.CreateSphere("skyDome", { diameter: 900, segments: 24, sideOrientation: 1 }, scene);
  dome.material = skyMat;
  dome.infiniteDistance = true;
  dome.isPickable = false;

  const planetMat = new StandardMaterial("planetMat", scene);
  planetMat.diffuseColor = new Color3(0.85, 0.45, 0.35);
  planetMat.emissiveColor = new Color3(0.25, 0.08, 0.1);
  planetMat.specularColor = Color3.Black();
  planetMat.fogEnabled = false;
  const planet = MeshBuilder.CreateSphere("planet", { diameter: 120, segments: 48 }, scene);
  planet.position = new Vector3(-160, 140, 260);
  planet.material = planetMat;
  planet.isPickable = false;

  const ringMat = new StandardMaterial("ringMat", scene);
  ringMat.emissiveColor = new Color3(0.6, 0.5, 0.45);
  ringMat.disableLighting = true;
  ringMat.alpha = 0.45;
  ringMat.backFaceCulling = false;
  ringMat.fogEnabled = false;
  const ring = MeshBuilder.CreateTorus("planetRing", { diameter: 210, thickness: 14, tessellation: 96 }, scene);
  ring.scaling.y = 0.02;
  ring.position = planet.position.clone();
  ring.rotation = new Vector3(0.35, 0, 0.25);
  ring.material = ringMat;
  ring.isPickable = false;
  return [dome, planet, ring];
}
