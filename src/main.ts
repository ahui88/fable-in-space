// ─────────────────────────────────────────────────────────────────────────────
// MAIN — the entry point. Creates the engine and scene, wires the systems
// together, and runs the game loop.
//
// Each frame, in order:
//   1. Havok steps the physics world (crates, etc.)
//   2. Read input; turn the camera     → ChaseCamera.handleInput
//   3. Move the hero                   → Hero.physicsStep
//   4. Move the camera to follow       → ChaseCamera.follow
//   5. Draw                            → Babylon renders the scene
// ─────────────────────────────────────────────────────────────────────────────

import { Engine, Scene } from "./core/babylon";
import { ChaseCamera } from "./camera/chaseCamera";
import { Input } from "./core/input";
import { enablePhysics } from "./core/physics";
import { Hero } from "./hero/hero";
import { Hud } from "./ui/hud";
import { buildTestLevel } from "./world/testLevel";

async function start(): Promise<void> {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const hud = new Hud(document.getElementById("hud") as HTMLElement);

  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true }, true);
  const scene = new Scene(engine);

  await enablePhysics(scene);

  const input = new Input(canvas);
  const level = buildTestLevel(scene);
  const hero = new Hero(scene, level.spawnPoint, level.shadows);
  const cam = new ChaseCamera(scene);
  scene.activeCamera = cam.camera;

  // Cap the timestep so a hitch (e.g. switching tabs) can't fling the hero through a wall.
  const frameDt = () => Math.min(engine.getDeltaTime() / 1000, 1 / 20);

  // Everything gameplay-related runs right after Havok finishes its physics step,
  // so the hero and camera always see up-to-date collision data.
  scene.onAfterPhysicsObservable.add(() => {
    const dt = frameDt();
    cam.handleInput(input);
    hero.handleInput(input);
    if (input.wasPressed("toggleDebug")) hud.toggleDebug();
    hero.physicsStep(dt, input, cam.yaw);
    cam.follow(hero.position, dt, hero.isSprinting && hero.speed > 6);
  });

  scene.onAfterRenderObservable.add(() => {
    hud.updateDebug({ fps: engine.getFps(), speed: hero.speed, state: hero.state, pos: hero.position });
    input.endFrame();
  });

  const refreshPrompt = () =>
    hud.setPointerLocked(input.isPointerLocked || (input.dragLookMode && input.started));
  document.addEventListener("pointerlockchange", refreshPrompt);
  document.addEventListener("pointerlockerror", () => setTimeout(refreshPrompt, 0));
  canvas.addEventListener("click", () => setTimeout(refreshPrompt, 150));
  window.addEventListener("resize", () => engine.resize());

  // Handy for poking at things from the browser console: `game.hero`, `game.scene`, ...
  (window as unknown as { game: unknown }).game = { engine, scene, hero, cam, input };

  hud.setReady();
  engine.runRenderLoop(() => scene.render());
}

start().catch((err) => {
  console.error(err);
  const hud = document.getElementById("hud");
  if (hud) hud.innerHTML = `<pre style="color:#ff8080;padding:20px">Failed to start:\n${String(err)}</pre>`;
});
