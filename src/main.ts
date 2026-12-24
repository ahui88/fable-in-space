// ─────────────────────────────────────────────────────────────────────────────
// MAIN — the entry point. Creates the engine and scene, wires the systems
// together, and runs the game loop.
//
// Each frame, in order:
//   1. Read input; turn the camera     → ChaseCamera.handleInput
//   2. Run 0, 1 or more fixed ticks    → FixedTickLoop.advance (issue #1)
//        each tick: Havok physics step, then the hero (and his weapons), then
//        the combat world (enemies, bolts, Gravity Wells)
//   3. Smooth the hero's visual        → Hero.renderInterpolated
//   4. Move the camera to follow       → ChaseCamera.follow
//   5. Draw                            → Babylon renders the scene
// ─────────────────────────────────────────────────────────────────────────────

import { Engine, Matrix, Scene, Vector3 } from "./core/babylon";
import { ChaseCamera } from "./camera/chaseCamera";
import { CombatWorld } from "./combat/combatWorld";
import { GRAVITY_WELL_NAME, HeroFighter } from "./combat/heroFighter";
import { BLASTER } from "./config/combatData";
import { FixedTickLoop } from "./core/gameLoop";
import { Input } from "./core/input";
import { Quality } from "./core/quality";
import { enablePhysics } from "./core/physics";
import { EnemyModels } from "./enemies/enemyModels";
import type { Style } from "./combat/xp";
import { Effects } from "./fx/effects";
import { Sounds } from "./fx/sounds";
import { Hero } from "./hero/hero";
import { HeroModel } from "./hero/heroModel";
import { TUNING } from "./config/tuning";
import { Hud } from "./ui/hud";
import { TouchControls, wantsTouch } from "./ui/touchControls";
import { UpgradeMenu } from "./ui/upgradeMenu";
import { buildTestLevel } from "./world/testLevel";

async function start(): Promise<void> {
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const hud = new Hud(document.getElementById("hud") as HTMLElement);

  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: !wantsTouch() }, true);
  const scene = new Scene(engine);
  // We read the mouse ourselves (core/input.ts). By default Babylon cancels the browser's
  // mouse events whenever the mouse isn't captured, and our clicks would never arrive.
  scene.preventDefaultOnPointerDown = false;
  scene.preventDefaultOnPointerUp = false;

  await enablePhysics(scene);

  const input = new Input(canvas);
  const level = buildTestLevel(scene);
  const [heroModel, enemyModels] = await Promise.all([HeroModel.load(scene, level.shadows), EnemyModels.load(scene)]);
  const hero = new Hero(scene, level.spawnPoint, heroModel);
  const cam = new ChaseCamera(scene);
  scene.activeCamera = cam.camera;

  // ── Combat ───────────────────────────────────────────────────────────────
  const fx = new Effects(scene);
  const sounds = new Sounds();
  canvas.addEventListener("click", () => sounds.unlock());
  const fighter = new HeroFighter();
  const world = new CombatWorld(scene, level, enemyModels, fighter, cam, hud, fx, sounds);
  fighter.connect(world);
  fighter.onWakeUp = () => {
    world.clearWave();
    hero.respawn();
  };
  hero.fighter = fighter;

  // The mouse is free while the menu is open, and the game waits.
  const setMenu = (open: boolean) => {
    if (open) menu.open();
    else menu.close();
    input.setMenu(open);
    refreshPrompt();
  };
  const menu = new UpgradeMenu(fighter.upgrades, fighter.xp, () => setMenu(false), () => sounds.play("buy"));

  // ── Touch: the same game, played with two thumbs ─────────────────────────
  let quality: Quality | null = null;
  const touch = new TouchControls(input, () => {
    // A tap is the moment browsers allow sound and full screen.
    sounds.unlock();
    if (input.hasMouse || menu.isOpen) return;
    input.capture();
    const page = document.documentElement;
    if (!document.fullscreenElement) {
      const turn = () => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape");
      void page.requestFullscreen?.({ navigationUI: "hide" }).then(turn).catch(() => {}); // iPhones don't have it; no harm done
    }
    refreshPrompt();
  });
  const setTouch = (on: boolean) => {
    if (input.isTouch === on) return;
    input.isTouch = on;
    touch.show(on);
    hud.setTouch(on);
    if (on) quality ??= new Quality(engine, scene);
  };
  setTouch(wantsTouch());
  // A laptop with a touchscreen: the first finger switches, a mouse click switches back.
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") setTouch(true);
    else if (e.pointerType === "mouse" && !wantsTouch()) setTouch(false);
  }, true);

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
      ticksThisSecond++;

      // Hit-stop: a strong hit freezes the game for a few ticks, so you feel it.
      // Presses made meanwhile are kept, because endTick isn't called.
      if (world.hitStop > 1e-9) {
        world.hitStop -= dt;
        hero.holdStill();
        world.holdStill();
        return;
      }

      scene._advancePhysicsEngineStep(dt * 1000); // Havok moves crates etc. (wants milliseconds)
      hero.physicsStep(dt, input, cam.yaw); // the hero moves by exactly one tick
      world.tick(dt, hero.feet, hero.state === "grounded");
      const shove = fighter.takeShove();
      if (shove) hero.shove(shove);
      if (input.wasPressedThisTick("startWave")) world.startNextWave();
      input.endTick(); // presses have now been used
    },
  });

  /** Where a point in the world appears on screen, in page pixels. */
  const toScreen = (at: Vector3) => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (Vector3.Dot(at.subtract(cam.camera.position), cam.lookDirection) <= 0.1) return null; // behind us
    return Vector3.Project(at, Matrix.IdentityReadOnly, scene.getTransformMatrix(), cam.camera.viewport.toGlobal(w, h));
  };

  const pool = (style: Style) => ({ available: fighter.xp.available(style), next: fighter.upgrades.nextCost(style) });

  let alpha = 0;
  let wasPlaying = false;

  // Once per rendered frame (however often the screen refreshes):
  scene.onBeforeRenderObservable.add(() => {
    const frameSeconds = engine.getDeltaTime() / 1000;

    // Input and camera look are per-frame, so the mouse always feels instant.
    const { snap, onEnemy } = TUNING.touch;
    if (input.isTouch && input.wasPressed("aim")) {
      const target = world.aimHelp(snap.range, snap.angle);
      if (target) cam.turnTo(target, snap.seconds);
    }
    const nearEnemy = input.isTouch && world.aim(hero.feet).enemy !== null;
    cam.handleInput(input, Math.min(frameSeconds, 1 / 20), nearEnemy ? onEnemy : 1);
    if (input.wasPressed("toggleDebug")) hud.toggleDebug();
    if (input.wasPressed("upgrades")) setMenu(!menu.isOpen);
    if (input.wasPressed("mute")) sounds.muted = !sounds.muted;

    // Run however many gameplay ticks this frame's time pays for.
    // Without the mouse (Esc, or another window) the game is paused.
    const paused = menu.isOpen || (input.started && !input.hasMouse);
    if (!paused) alpha = loop.advance(frameSeconds);
    if (input.isTouch) {
      if (input.started && !paused) quality?.frame(frameSeconds);
      if (wasPlaying !== input.hasMouse) refreshPrompt(); // e.g. back from a phone call
    }
    wasPlaying = input.hasMouse;

    // Draw everyone smoothly between ticks.
    hero.renderInterpolated(alpha, cam.pitch);
    world.render(alpha, paused ? 0 : frameSeconds);
    fx.update(paused ? 0 : Math.min(frameSeconds, 1 / 20));

    cam.follow(hero.position, Math.min(frameSeconds, 1 / 20), hero.isSprinting && hero.speed > 6, hero.isAiming);
    hud.setCrosshair(hero.isAiming, hero.isAiming && world.aim(hero.feet).enemy !== null);
    scene.updateTransformMatrix(true); // the camera just moved: numbers must use its new view
    hud.updateNumbers(frameSeconds, toScreen);
    hud.setCombat({
      health: fighter.health.fraction,
      hitPoints: fighter.health.current,
      heat: fighter.heat.heat,
      overheated: fighter.heat.isOverheated,
      heatWarning: BLASTER.heat.warnAt,
      powerLeft: fighter.cooldowns.secondsLeft(GRAVITY_WELL_NAME),
      powerCooldown: fighter.wellCooldown,
      xp: { strength: pool("strength"), skill: pool("skill"), will: pool("will") },
      canUpgrade: fighter.upgrades.canBuySomething,
      boosted: fighter.isBoosted,
      wave: world.isFighting ? `Wave ${world.wave + 1}  ·  ${world.foesLeft} left` : input.isTouch ? "" : `Press F to start wave ${world.wave + 1}`,
      boss: world.boss && { name: world.boss.data.name, health: world.boss.health.fraction, raging: world.boss.brain.phase === 2 },
      muted: sounds.muted,
    });
    if (input.isTouch) {
      const powerLeft = fighter.cooldowns.secondsLeft(GRAVITY_WELL_NAME);
      touch.update(input.hasMouse, {
        aiming: input.isHeld("aim"),
        powerLeft,
        powerWait: powerLeft / fighter.wellCooldown,
        fighting: world.isFighting,
        wave: world.wave + 1,
        canUpgrade: fighter.upgrades.canBuySomething,
        muted: sounds.muted,
      });
    }
  });

  scene.onAfterRenderObservable.add(() => {
    hud.updateDebug({
      fps: engine.getFps(),
      tps: ticksPerSecond,
      speed: hero.speed,
      state: `${hero.state} · ${hero.isAiming ? "aim" : "ready"}`,
      pos: hero.position,
    });
    input.endFrame();
  });

  function refreshPrompt(): void {
    hud.setPlaying(input.hasMouse || menu.isOpen, input.started);
  }
  document.addEventListener("pointerlockchange", refreshPrompt);
  document.addEventListener("pointerlockerror", () => setTimeout(refreshPrompt, 0));
  canvas.addEventListener("click", () => setTimeout(refreshPrompt, 150));
  window.addEventListener("resize", () => engine.resize());

  // Handy for poking at things from the browser console: `game.hero`, `game.scene`, ...
  (window as unknown as { game: unknown }).game = { engine, scene, hero, cam, input, loop, fighter, world, sounds, menu, touch };

  hud.setReady();
  engine.runRenderLoop(() => scene.render());
}

start().catch((err) => {
  console.error(err);
  const message = document.createElement("pre");
  message.style.cssText = "position:fixed;inset:0;margin:0;padding:20px;color:#ff8080;background:#05060d;white-space:pre-wrap";
  message.textContent = `The game failed to start:\n${String(err)}`;
  document.body.append(message);
});
