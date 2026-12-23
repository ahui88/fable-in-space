// HERO MODEL TEST (#16) — two candidates side by side, doing the same things.
// A page of its own (model-test.html); the game doesn't use any of this yet.

import { Color3, Color4, DirectionalLight, Engine, GlowLayer, HemisphericLight, MeshBuilder, Scene, ShadowGenerator, StandardMaterial, Vector3 } from "../core/babylon";
import { ArcRotateCamera } from "../core/babylonModels";
import kaykitUrl from "../assets/models/hero-kaykit.glb?url";
import quaterniusUrl from "../assets/models/hero-quaternius.glb?url";
import { ModelHero, type Clip, type ModelInfo } from "./modelHero";

const HEROES: (ModelInfo & { note: string; megabytes: number })[] = [
  {
    name: "KayKit", note: "Rogue · chunky, toy-like", megabytes: 2.4, file: kaykitUrl,
    regions: [["upperarm", "arm"], ["lowerarm", "arm"], ["wrist", "hand"], ["hand", "hand"], ["upperleg", "leg"], ["lowerleg", "leg"], ["foot", "foot"], ["toes", "foot"], ["hips", "torso"], ["spine", "torso"], ["chest", "torso"], ["head", "head"]],
    stoop: ["spine", "chest"], neck: "head", hand: "handslot.r", grip: { at: Vector3.Zero(), turn: new Vector3(-Math.PI / 2, 0, 0) }, gunGrip: { at: Vector3.Zero(), turn: new Vector3(0, Math.PI / 2, 0) }, hair: ["Hair"],
  },
  {
    name: "Quaternius", note: "Superhero body · human proportions", megabytes: 1.5, file: quaterniusUrl,
    regions: [["upperarm", "arm"], ["lowerarm", "arm"], ["hand", "hand"], ["index", "hand"], ["middle", "hand"], ["pinky", "hand"], ["ring", "hand"], ["thumb", "hand"], ["thigh", "leg"], ["calf", "leg"], ["foot", "foot"], ["ball", "foot"], ["pelvis", "torso"], ["spine", "torso"], ["clavicle", "torso"], ["neck", "neck"], ["head", "head"]],
    stoop: ["spine_01", "spine_02", "spine_03"], neck: "neck_01", hand: "hand_r", grip: { at: new Vector3(0, 0.09, 0.03), turn: new Vector3(0, 0, 0) }, gunGrip: { at: new Vector3(0, 0.09, 0.03), turn: new Vector3(-Math.PI / 2, 0, Math.PI) }, hair: ["Hair"],
  },
];

type Step = [Clip, number?];
type Weapon = "blade" | "gun" | "none";
/** Each button: the moves it plays in order, and what's in the hand. A looping move has loop: true. */
const MOVES: Record<string, { steps: Step[]; weapon: Weapon; loop?: boolean }> = {
  Idle: { steps: [["Idle"]], weapon: "blade", loop: true },
  Walk: { steps: [["Walk"]], weapon: "blade", loop: true },
  Run: { steps: [["Run"]], weapon: "blade", loop: true },
  Sprint: { steps: [["Sprint"]], weapon: "blade", loop: true },
  Jump: { steps: [["JumpStart", 1.3], ["JumpLoop"], ["JumpLand"]], weapon: "blade" },
  "Blade combo": { steps: [["Slash1", 1.3], ["Slash2", 1.3], ["Slash3", 1.2]], weapon: "blade" },
  "Aim and shoot": { steps: [["Aim"], ["Shoot"], ["Shoot"], ["Shoot"]], weapon: "gun" },
  Dodge: { steps: [["Dodge", 1.4]], weapon: "blade" },
  "Gravity Well": { steps: [["Cast"]], weapon: "none" },
  "Get hurt": { steps: [["Hurt"]], weapon: "blade" },
  "Knocked out": { steps: [["Death"], ["GetUp", 1.5]], weapon: "none" },
};
const SHOW = ["Run", "Blade combo", "Dodge", "Aim and shoot", "Jump", "Gravity Well", "Get hurt", "Knocked out"];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function start(): Promise<void> {
  const canvas = $<HTMLCanvasElement>("stage");
  const engine = new Engine(canvas, true);
  engine.setHardwareScalingLevel(1 / Math.min(2, window.devicePixelRatio || 1));
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.02, 0.025, 0.05, 1);

  // The same kind of light as in the game.
  const sky = new HemisphericLight("sky", new Vector3(0.2, 1, 0.1), scene);
  sky.intensity = 0.9;
  sky.groundColor = new Color3(0.2, 0.18, 0.35);
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, -0.6), scene);
  sun.position = new Vector3(6, 12, 8);
  sun.intensity = 2.2;
  const shadows = new ShadowGenerator(1024, sun);
  shadows.useBlurExponentialShadowMap = true;
  new GlowLayer("glow", scene).intensity = 0.6;
  const floor = MeshBuilder.CreateCylinder("floor", { diameter: 9, height: 0.2, tessellation: 64 }, scene);
  floor.position.y = -0.1;
  const floorMat = new StandardMaterial("floor", scene);
  floorMat.diffuseColor = new Color3(0.045, 0.05, 0.085);
  floorMat.specularColor = Color3.Black();
  floor.material = floorMat;
  floor.receiveShadows = true;

  const camera = new ArcRotateCamera("camera", Math.PI / 2, 1.35, 6, new Vector3(0, 0.75, 0), scene);
  camera.minZ = 0.05;
  camera.lowerRadiusLimit = 1.5;
  camera.upperRadiusLimit = 14;
  camera.upperBetaLimit = 1.55;
  camera.wheelDeltaPercentage = 0.02;
  camera.attachControl(canvas, true);

  const heroes = await Promise.all(HEROES.map((h) => ModelHero.load(scene, h, shadows)));
  heroes.forEach((h, i) => {
    h.root.position.x = i === 0 ? 1.15 : -1.15; // the camera looks from the front, so left and right are swapped
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `<h2>${HEROES[i].name}</h2><p>${HEROES[i].note}</p><p>${Math.round(h.triangles).toLocaleString("en-US")} triangles · ${HEROES[i].megabytes} MB</p>`;
    $("top").append(card);
  });

  // ── Playing moves ──
  let slow = 1;
  let turn = 0; // goes up whenever something new is asked for, which ends the old sequence
  let showing = false;
  const button = (parent: string, label: string, onClick: () => void) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.addEventListener("click", onClick);
    $(parent).append(b);
    return b;
  };
  const buttons = new Map<string, HTMLButtonElement>();
  const mark = (name: string) => buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === name)));

  /** Both heroes do the move, each at its own pace. Done when the slower one is. */
  const perform = async (name: string, mine: number): Promise<void> => {
    mark(name);
    const move = MOVES[name];
    await Promise.all(heroes.map(async (h) => {
      h.hold(move.weapon);
      for (const [clip, speed] of move.steps) {
        if (mine !== turn) return;
        await h.play(clip, !!move.loop, speed);
      }
      if (mine === turn && !move.loop) {
        h.hold("blade");
        void h.play("Idle", true);
      }
    }));
  };
  const ask = async (name: string) => {
    showing = false;
    fight.setAttribute("aria-pressed", "false");
    const mine = ++turn;
    await perform(name, mine);
    if (mine === turn) mark("Idle");
  };
  for (const name of Object.keys(MOVES)) buttons.set(name, button("moves", name, () => void ask(name)));

  const wait = (s: number) => new Promise((r) => setTimeout(r, (s * 1000) / slow));
  const fight = button("options", "Play everything", async () => {
    showing = !showing;
    fight.setAttribute("aria-pressed", String(showing));
    const mine = ++turn;
    for (let i = 0; showing && mine === turn; i = (i + 1) % SHOW.length) {
      const name = SHOW[i];
      if (MOVES[name].loop) {
        void perform(name, mine);
        await wait(2.2);
      } else {
        await perform(name, mine);
        await wait(0.3);
      }
    }
    if (mine === turn) void perform("Idle", mine);
  });
  const slowButton = button("options", "Slow motion", () => {
    slow = slow === 1 ? 0.25 : 1;
    scene.animationTimeScale = slow;
    slowButton.setAttribute("aria-pressed", String(slow !== 1));
  });
  const view = (radius: number, beta: number, alpha: number) => {
    camera.radius = radius;
    camera.beta = beta;
    camera.alpha = alpha;
  };
  button("options", "Front", () => view(6, 1.35, Math.PI / 2));
  button("options", "Close-up", () => view(3.6, 1.45, Math.PI / 2 + 0.35));
  button("options", "As in the game", () => view(7.5, 1.25, -Math.PI / 2));

  // ── Sliders ──
  const shape = () => heroes.forEach((h) => h.setShape(+$<HTMLInputElement>("build").value / 100, +$<HTMLInputElement>("age").value / 100));
  $("build").addEventListener("input", shape);
  $("age").addEventListener("input", shape);
  button("options", "Reset body", () => {
    $<HTMLInputElement>("build").value = $<HTMLInputElement>("age").value = "0";
    shape();
  });

  await scene.whenReadyAsync();
  $("message").remove();
  $("panel").hidden = false;
  void ask("Idle");
  scene.onBeforeAnimationsObservable.add(() => {
    const dt = Math.min(0.1, engine.getDeltaTime() / 1000) * slow;
    heroes.forEach((h) => h.update(dt));
  });
  engine.runRenderLoop(() => {
    // Seen from behind, the heroes swap sides. Keep each name above its hero.
    $("top").style.flexDirection = Math.sin(camera.alpha) >= 0 ? "row" : "row-reverse";
    // In a narrow window, fit the width instead of the height.
    camera.fovMode = engine.getAspectRatio(camera) < 1.1 ? 1 : 0;
    scene.render();
  });
  window.addEventListener("resize", () => engine.resize());
  Object.assign(window, { modelTest: { engine, scene, camera, heroes, ask, shape } });
}

start().catch((e) => {
  console.error(e);
  const m = document.getElementById("message");
  if (m) m.textContent = `This page couldn't start: ${e instanceof Error ? e.message : e}`;
});
