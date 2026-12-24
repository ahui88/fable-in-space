// ─────────────────────────────────────────────────────────────────────────────
// MAIN — the entry point. Creates the engine and scene, wires the systems
// together, and runs the game loop.
//
// Two places to be: the planet Overtime with its story (normal), or the test range
// with endless waves (add ?range to the address). Both use the same hero and fights.
//
// Each frame, in order:
//   1. Read input; turn the camera     → ChaseCamera.handleInput
//   2. Run 0, 1 or more fixed ticks    → FixedTickLoop.advance (issue #1)
//        each tick: Havok physics step, then the hero (and his weapons), then
//        the combat world (enemies, bolts, Gravity Wells), then the story
//   3. Smooth the hero's visual        → Hero.renderInterpolated
//   4. Move the camera to follow       → ChaseCamera.follow
//   5. Draw                            → Babylon renders the scene
// ─────────────────────────────────────────────────────────────────────────────

import { ChaseCamera } from "./camera/chaseCamera";
import { CombatWorld } from "./combat/combatWorld";
import { GRAVITY_WELL_NAME, HeroFighter } from "./combat/heroFighter";
import type { Style } from "./combat/xp";
import { BLASTER } from "./config/combatData";
import { OBJECTIVES } from "./config/storyData";
import { TUNING } from "./config/tuning";
import { Engine, Matrix, Scene, Vector3 } from "./core/babylon";
import { FixedTickLoop } from "./core/gameLoop";
import { Input } from "./core/input";
import { enablePhysics } from "./core/physics";
import { Quality } from "./core/quality";
import { Settings } from "./core/settings";
import { writeNote } from "./core/storage";
import { EnemyModels } from "./enemies/enemyModels";
import { Effects } from "./fx/effects";
import { Sounds } from "./fx/sounds";
import { Hero } from "./hero/hero";
import { HeroModel } from "./hero/heroModel";
import { PeopleModels } from "./people/peopleModels";
import { Director } from "./story/director";
import { readSave, writeSave } from "./story/save";
import { StoryState } from "./story/story";
import { Hud } from "./ui/hud";
import { Menus } from "./ui/menus";
import { StoryHud } from "./ui/storyHud";
import { TouchControls, wantsTouch } from "./ui/touchControls";
import { UpgradeMenu } from "./ui/upgradeMenu";
import type { Level } from "./world/levelKit";
import { buildMiningTown, type Town } from "./world/miningTown";
import { buildTestLevel } from "./world/testLevel";

/** Seconds between automatic saves. Important moments save right away. */
const SAVE_EVERY = 20;

async function start(): Promise<void> {
  const isRange = new URLSearchParams(location.search).has("range");
  const canvas = document.getElementById("game") as HTMLCanvasElement;
  const hud = new Hud(document.getElementById("hud") as HTMLElement);
  const settings = new Settings();

  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: !wantsTouch() }, true);
  const scene = new Scene(engine);
  // We read the mouse ourselves (core/input.ts). By default Babylon cancels the browser's
  // mouse events whenever the mouse isn't captured, and our clicks would never arrive.
  scene.preventDefaultOnPointerDown = false;
  scene.preventDefaultOnPointerUp = false;

  await enablePhysics(scene);

  const input = new Input(canvas, settings.bindings);
  const town: Town | null = isRange ? null : buildMiningTown(scene);
  const level: Level = town ?? buildTestLevel(scene);
  const [people, enemyModels] = await Promise.all([PeopleModels.load(scene, level.shadows), EnemyModels.load(scene)]);
  const hero = new Hero(scene, level.spawnPoint, HeroModel.create(scene, people, level.shadows));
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
    if (director) return director.wakeUp();
    world.clearWave();
    hero.respawn();
  };
  hero.fighter = fighter;

  // ── Story ────────────────────────────────────────────────────────────────
  const storyHud = new StoryHud();
  storyHud.setVisible(false);
  let director: Director | null = null;
  let played = 0;
  let untilSave = SAVE_EVERY;
  const save = () => {
    untilSave = SAVE_EVERY;
    if (director) writeSave(director.story, fighter.xp, fighter.upgrades, played);
  };

  // The mouse is free while the menu is open, and the game waits.
  const setMenu = (open: boolean) => {
    if (open) menu.open();
    else menu.close();
    input.setMenu(open);
    refreshPrompt();
    if (!open) save();
  };
  const menu = new UpgradeMenu(fighter.upgrades, fighter.xp, () => setMenu(false), () => sounds.play("buy"));
  window.addEventListener("keydown", (e) => {
    if (menu.isOpen && !e.repeat && input.bindings.actionFor(e.code) === "upgrades") {
      e.stopImmediatePropagation(); // or the same press would open it again
      setMenu(false);
    }
  }, true);

  const applySettings = () => {
    cam.lookSpeed = settings.lookSpeed;
    cam.invertY = settings.invertY;
    sounds.setLevels(settings.sound, settings.music);
    hud.setKeys(settings.bindings);
  };
  const menus = new Menus(settings, applySettings, () => {
    save();
    if (isRange) location.assign(location.pathname);
    else location.reload();
  });

  // ── Touch: the same game, played with two thumbs ─────────────────────────
  let quality: Quality | null = null;
  const begin = () => {
    // A tap or click is the moment browsers allow sound, mouse capture and full screen.
    sounds.unlock();
    input.capture();
    const page = document.documentElement;
    if (input.isTouch && !document.fullscreenElement) {
      const turn = () => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape");
      void page.requestFullscreen?.({ navigationUI: "hide" }).then(turn).catch(() => {}); // iPhones don't have it; no harm done
    }
    refreshPrompt();
  };
  const touch = new TouchControls(input, () => {
    sounds.unlock();
    if (!input.hasMouse && !menu.isOpen && !menus.isTitleOpen) begin();
  });
  const setTouch = (on: boolean) => {
    if (input.isTouch === on) return;
    input.isTouch = on;
    touch.show(on);
    hud.setTouch(on);
    storyHud.setTouch(on);
    if (on) quality ??= new Quality(engine, scene);
  };
  if (town) hud.setStory();
  setTouch(wantsTouch());
  applySettings();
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
      if (director) director.tick(dt);
      else if (isRange && input.wasPressedThisTick("interact")) world.startNextWave();
      input.endTick(); // presses have now been used
    },
  });

  /** Where a point in the world appears on screen, in page pixels. */
  const toScreen = (at: Vector3) => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const look = cam.camera.getTarget().subtract(cam.camera.position); // not lookDirection: in a conversation the camera looks elsewhere
    if (Vector3.Dot(at.subtract(cam.camera.position), look) <= 0.1) return null; // behind us
    return Vector3.Project(at, Matrix.IdentityReadOnly, scene.getTransformMatrix(), cam.camera.viewport.toGlobal(w, h));
  };

  const pool = (style: Style) => ({ available: fighter.xp.available(style), next: fighter.upgrades.nextCost(style) });

  let alpha = 0;
  let wasPlaying = false;
  let titleTime = 0;

  // Once per rendered frame (however often the screen refreshes):
  scene.onBeforeRenderObservable.add(() => {
    const frameSeconds = engine.getDeltaTime() / 1000;
    const step = Math.min(frameSeconds, 1 / 20);

    // Input and camera look are per-frame, so the mouse always feels instant.
    const { snap, onEnemy } = TUNING.touch;
    if (input.isTouch && input.wasPressed("aim")) {
      const target = world.aimHelp(snap.range, snap.angle);
      if (target) cam.turnTo(target, snap.seconds);
    }
    const nearEnemy = input.isTouch && world.aim(hero.feet).enemy !== null;
    cam.handleInput(input, step, nearEnemy ? onEnemy : 1);
    if (input.wasPressed("toggleDebug")) hud.toggleDebug();
    if (input.wasPressed("upgrades")) setMenu(!menu.isOpen);
    if (input.wasPressed("mute")) sounds.muted = !sounds.muted;

    // Run however many gameplay ticks this frame's time pays for.
    // Without the mouse (Esc, or another window) the game is paused.
    const isWaiting = menu.isOpen || (input.started && !input.hasMouse);
    const paused = isWaiting || menus.isTitleOpen;
    if (!paused) alpha = loop.advance(frameSeconds);
    if (input.isTouch) {
      if (input.started && !paused) quality?.frame(frameSeconds);
      if (wasPlaying !== input.hasMouse) refreshPrompt(); // e.g. back from a phone call
    }
    wasPlaying = input.hasMouse;

    // Draw everyone smoothly between ticks.
    hero.renderInterpolated(alpha, cam.pitch);
    world.render(alpha, paused ? 0 : frameSeconds);
    fx.update(paused ? 0 : step);

    cam.follow(hero.position, step, hero.isSprinting && hero.speed > 6, hero.isAiming);
    if (menus.isTitleOpen) showTown((titleTime += step));
    level.update?.(isWaiting ? 0 : step, menus.isTitleOpen ? new Vector3(0, 0, -8) : hero.position);
    director?.box.setPaused(isWaiting);
    if (director && !isWaiting) director.frame(step);
    else if (!isRange && !director) sounds.music.play("calm");
    else if (isRange) sounds.music.play(world.isFighting ? "fight" : "off");
    sounds.music.update();
    if (director && !paused) {
      played += frameSeconds;
      untilSave -= frameSeconds;
      if (untilSave <= 0) save();
    }

    hud.setCrosshair(hero.isAiming, hero.isAiming && world.aim(hero.feet).enemy !== null);
    scene.updateTransformMatrix(true); // the camera just moved: numbers must use its new view
    hud.updateNumbers(frameSeconds, toScreen);
    if (director) {
      const { info } = director;
      storyHud.update({ ...info, hidden: info.hidden || menu.isOpen }, isWaiting ? 0 : step, toScreen);
      hud.setHidden(info.hidden);
    }
    const waveKey = input.bindings.label("interact");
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
      wave: !isRange ? "" : world.isFighting ? `Wave ${world.wave + 1}  ·  ${world.foesLeft} left` : input.isTouch ? "" : `Press ${waveKey} to start wave ${world.wave + 1}`,
      boss: world.boss && { name: world.boss.data.name, health: world.boss.health.fraction, raging: world.boss.brain.phase === 2 },
      muted: sounds.muted,
    });
    if (input.isTouch) {
      const powerLeft = fighter.cooldowns.secondsLeft(GRAVITY_WELL_NAME);
      const use = director?.usable()?.words ?? "";
      touch.update(input.hasMouse && !input.isListening, {
        aiming: input.isHeld("aim"),
        powerLeft,
        powerWait: powerLeft / fighter.wellCooldown,
        use: isRange ? (world.isFighting ? "" : `START WAVE ${world.wave + 1}`) : use.startsWith("Talk") ? "TALK" : use && "RING",
        hasEmotes: !isRange && !world.isFighting,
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

  /** Behind the title: a slow flight down the street. */
  function showTown(t: number): void {
    const s = Math.sin(t * 0.07);
    const from = new Vector3(-3.4 + s * 1.6, 2.5 + Math.sin(t * 0.11) * 0.25, -25 + Math.sin(t * 0.05) * 4);
    cam.setShot({ from, to: new Vector3(-6 + s, 2.9, 8) }, true);
  }

  function refreshPrompt(): void {
    const playing = input.hasMouse || menu.isOpen || menus.isTitleOpen;
    hud.setPlaying(playing, input.started);
    menus.showPause(!playing && input.started);
  }
  document.addEventListener("pointerlockchange", refreshPrompt);
  document.addEventListener("pointerlockerror", () => setTimeout(refreshPrompt, 0));
  canvas.addEventListener("click", () => setTimeout(refreshPrompt, 150));
  window.addEventListener("resize", () => engine.resize());
  window.addEventListener("pagehide", save);

  // ── Title, then the planet ───────────────────────────────────────────────
  const enter = (story: StoryState, isNew: boolean) => {
    menus.hideTitle();
    input.isAtTitle = false;
    (document.activeElement as HTMLElement | null)?.blur(); // or keys would still go to a button of the title
    cam.setShot(null, true);
    storyHud.setVisible(true);
    hud.setHidden(false);
    director = new Director({ scene, town: town as Town, hero, fighter, world, cam, input, sounds, hud: storyHud, people, isTouch: () => input.isTouch, save }, story);
    cam.yaw = 0;
    begin();
    if (isNew) director.intro();
    save();
    game.director = director;
  };
  if (town) {
    hud.setHidden(true);
    input.isAtTitle = true;
    hud.setPlaying(true, false);
    const saved = readSave();
    const old = saved && StoryState.from(saved.story);
    menus.showTitle({
      saved: old && { name: old.name, detail: `${OBJECTIVES[old.stage].text} · ${Math.max(1, Math.round((saved?.played ?? 0) / 60))} min` },
      canStore: writeNote("fable-in-space.test", 1),
      onContinue: () => {
        fighter.xp.load(saved?.xp);
        fighter.upgrades.load(saved?.upgrades);
        played = saved?.played ?? 0;
        enter(old as StoryState, false);
      },
      onNew: (name) => {
        const story = new StoryState();
        story.name = name;
        enter(story, true);
      },
      // The one-file version has no address of its own to open the range with.
      onRange: import.meta.env.MODE === "single" ? null : () => location.assign("?range"),
    });
  } else hud.setReady();

  // Handy for poking at things from the browser console: `game.hero`, `game.scene`, ...
  const game: Record<string, unknown> = { engine, scene, hero, cam, input, loop, fighter, world, sounds, menu, touch, menus, settings, town, storyHud, director };
  (window as unknown as { game: unknown }).game = game;

  engine.runRenderLoop(() => scene.render());
}

start().catch((err) => {
  console.error(err);
  const message = document.createElement("pre");
  message.style.cssText = "position:fixed;inset:0;margin:0;padding:20px;color:#ff8080;background:#05060d;white-space:pre-wrap";
  message.textContent = `The game failed to start:\n${String(err)}`;
  document.body.append(message);
});
