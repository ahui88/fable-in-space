// ─────────────────────────────────────────────────────────────────────────────
// MAIN — the entry point. Creates the engine and scene, wires the systems
// together, and runs the game loop.
//
// Each frame, in order:
//   1. Read input; turn the camera     → ChaseCamera.handleInput
//   2. Run 0, 1 or more fixed ticks    → FixedTickLoop.advance (issue #1)
//        each tick: Havok physics step, then Hero.physicsStep
//   3. Smooth the hero's visual        → Hero.renderInterpolated (optional)
//   4. Move the camera to follow       → ChaseCamera.follow
//   5. Draw                            → Babylon renders the scene
// ─────────────────────────────────────────────────────────────────────────────

import { Engine, Scene } from "./core/babylon";
import { ChaseCamera } from "./camera/chaseCamera";
import { CombatControls, type Attack } from "./combat/combatControls";
import { FixedTickLoop } from "./core/gameLoop";
import { Input } from "./core/input";
import { enablePhysics } from "./core/physics";
import { Hero } from "./hero/hero";
import { TUNING } from "./config/tuning";
import { Hud } from "./ui/hud";
import { buildTestLevel } from "./world/testLevel";

/** Placeholder on-screen names until the real attacks exist (#4, #5). */
const ATTACK_LABELS: Record<Attack, string> = {
  bladeLight: "Blade: light",
  bladeHeavy: "Blade: HEAVY",
  blaster: "Blaster: fire",
};

async function start(): Promise<void> {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const hud = new Hud(document.getElementById("hud") as HTMLElement);

  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true }, true);
  const scene = new Scene(engine);
  // We handle all input ourselves (core/input.ts). Babylon's own mouse handling is on by
  // default and cancels the browser's mouse-button events, so clicks would never reach us.
  scene.detachControl();

  await enablePhysics(scene);

  const input = new Input(canvas);
  const level = buildTestLevel(scene);
  const hero = new Hero(scene, level.spawnPoint, level.shadows);
  const cam = new ChaseCamera(scene);
  const combat = new CombatControls(TUNING.combat);
  scene.activeCamera = cam.camera;

  // ── Fixed-tick loop (issue #1) ───────────────────────────────────────────
  // Babylon normally steps physics once per rendered frame, by however long
  // that frame took. We switch that off and step physics ourselves, inside
  // your FixedTickLoop, in identical 1/60 s ticks.
  scene.physicsEnabled = false;

  let ticksThisSecond = 0;
  let ticksPerSecond = 0;
  setInterval(() => {
    ticksPerSecond = ticksThisSecond;
    ticksThisSecond = 0;
  }, 1000);

  const loop = new FixedTickLoop({
    tickRate: TUNING.loop.tickRate,
    maxTicksPerFrame: TUNING.loop.maxTicksPerFrame,
    onTick: (dt) => {
      // Everything that is *gameplay* happens here, in fixed-size steps.
      scene._advancePhysicsEngineStep(dt * 1000); // Havok moves crates etc. (wants milliseconds)
      hero.physicsStep(dt, input, cam.yaw); // the hero moves by exactly one tick

      const intent = combat.tick(dt); // which attack did the player ask for?
      if (combat.heavyReady) hud.showAction("Blade: heavy ready, let go!");
      if (intent.attack) hud.showAction(ATTACK_LABELS[intent.attack]);
      if (intent.power1) hud.showAction("Power: Gravity Well");
      ticksThisSecond++;
    },
  });

  // Once per rendered frame (however often the screen refreshes):
  scene.onBeforeRenderObservable.add(() => {
    const frameSeconds = engine.getDeltaTime() / 1000;

    // Input and camera look are per-frame, so the mouse always feels instant.
    cam.handleInput(input);
    combat.handleInput(input);
    const aiming = combat.stance === "aim";
    hero.handleInput(input, aiming);
    hud.setAiming(aiming);
    if (input.wasPressed("toggleDebug")) hud.toggleDebug();

    // Run however many gameplay ticks this frame's time pays for.
    const alpha = loop.advance(frameSeconds);

    // Step 4 (optional): draw the hero smoothly between ticks.
    hero.renderInterpolated(alpha);

    cam.follow(hero.position, Math.min(frameSeconds, 1 / 20), hero.isSprinting && hero.speed > 6, aiming);
  });

  scene.onAfterRenderObservable.add(() => {
    hud.updateDebug({
      fps: engine.getFps(),
      tps: ticksPerSecond,
      speed: hero.speed,
      state: hero.state,
      pos: hero.position,
    });
    input.endFrame();
  });

  const refreshPrompt = () =>
    hud.setPointerLocked(input.isPointerLocked || (input.dragLookMode && input.started));
  document.addEventListener("pointerlockchange", refreshPrompt);
  document.addEventListener("pointerlockerror", () => setTimeout(refreshPrompt, 0));
  canvas.addEventListener("click", () => setTimeout(refreshPrompt, 150));
  window.addEventListener("resize", () => engine.resize());

  // Handy for poking at things from the browser console: `game.hero`, `game.scene`, ...
  (window as unknown as { game: unknown }).game = { engine, scene, hero, cam, input, loop, combat, hud };

  hud.setReady();
  engine.runRenderLoop(() => scene.render());
}

start().catch((err) => {
  console.error(err);
  const hud = document.getElementById("hud");
  if (hud) hud.innerHTML = `<pre style="color:#ff8080;padding:20px">Failed to start:\n${String(err)}</pre>`;
});
