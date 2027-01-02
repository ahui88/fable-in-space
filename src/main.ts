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
import { Arsenal } from "./combat/arsenal";
import { DELEGATION_NAME, GRAVITY_WELL_NAME, HeroFighter } from "./combat/heroFighter";
import type { Style } from "./combat/xp";
import { BLASTER, GRAVITY_WELL, type EnemyKind } from "./config/combatData";
import { DELEGATION } from "./config/internData";
import { InternView } from "./hero/internView";
import { TRIP_OBJECTIVES } from "./config/casinoData";
import { OBJECTIVES } from "./config/storyData";
import { FIRST_GUN, GUN_IDS } from "./config/gunData";
import { TUNING } from "./config/tuning";
import { Engine, Matrix, Scene, Vector3 } from "./core/babylon";
import { FixedTickLoop } from "./core/gameLoop";
import { Input } from "./core/input";
import { enablePhysics, LAYER } from "./core/physics";
import { Quality } from "./core/quality";
import { Settings } from "./core/settings";
import { writeNote } from "./core/storage";
import { EnemyModels } from "./enemies/enemyModels";
import { Effects } from "./fx/effects";
import { Sounds } from "./fx/sounds";
import { Hero } from "./hero/hero";
import { HeroLook } from "./hero/heroLook";
import { HeroModel } from "./hero/heroModel";
import { GunRack } from "./hero/gunModel";
import { gunKeys } from "./core/bindings";
import { SwordModel } from "./hero/swordModel";
import { PeopleModels } from "./people/peopleModels";
import { Director } from "./story/director";
import { readSave, useTestSave, writeSave } from "./story/save";
import type { PanelName } from "./story/director";
import { StoryState } from "./story/story";
import { transform, type Transformation } from "./story/transformation";
import { LOOK_NEWS } from "./config/transformData";
import { WorldRays } from "./core/physics";
import { Mirror } from "./ui/mirror";
import { GalaxyMap } from "./ui/galaxyMap";
import { Hud } from "./ui/hud";
import { Menus } from "./ui/menus";
import { StoryHud } from "./ui/storyHud";
import { ShiftScreens } from "./ui/shiftScreens";
import { TouchControls, wantsTouch } from "./ui/touchControls";
import { UpgradeMenu } from "./ui/upgradeMenu";
import { WorkBook } from "./ui/workBook";
import type { Level } from "./world/levelKit";
import { buildCasino } from "./world/casino";
import { loadLanding } from "./world/parkedShip";
import { buildPaintedPlanet } from "./world/paintedPlanet";
import { buildHeadOffice } from "./world/headOffice";
import { buildMiningTown } from "./world/miningTown";
import { Lighting, Places, type Place } from "./world/place";
import { Brush } from "./look/brush";
import { Film } from "./look/film";
import { ShipModel } from "./look/shipModel";
import { loadSurfaces } from "./look/surface";
import { viewAt, Viewpoint } from "./look/viewpoint";
import { SEEN_NEWS } from "./config/viewData";
import { SHIP } from "./config/flightData";
import { FINAL_OBJECTIVES } from "./config/officeData";
import { Flight } from "./flight/flight";
import { Garage } from "./ui/garage";
import { prefetchShip } from "./world/bakedShip";
import { buildShipInterior } from "./world/shipInterior";
import { isPlaytest, Playtest, tester } from "./playtest/playtest";
import { Day } from "./real/day";
import { ground } from "./real/body";
import { Campus } from "./real/campus";
import { Cinema } from "./story/cinema";
import type { Enemy } from "./enemies/enemy";
import { GoldenExit } from "./real/goldenExit";
import { realLook } from "./real/look";
import { OPEN_HOUSES, toTown, turnOf } from "./config/townData";
import { House, type Lit } from "./world/house";
import { buildTownGround, townHeight } from "./real/townGround";
import { standingOf, Town } from "./real/town";
import { PadControls } from "./ui/padControls";
import { PAD } from "./config/padData";
import { WarningSigns } from "./ui/warningSigns";
import { TEXT_SIZE_STYLE } from "./ui/textSize";
import { SpeedLog } from "./core/speedLog";
import { IS_PREVIEW } from "./core/preview";
import { PreviewPanel } from "./real/panel";
import { trial } from "./real/trial";
import { loadRobots } from "./real/robots";
import { TOWN_SKY } from "./world/miningTown";
import { buildTestLevel } from "./world/testLevel";

/** Seconds between automatic saves. Important moments save right away. */
const SAVE_EVERY = 20;

async function start(): Promise<void> {
  let loadSeconds = 0;
  const isRange = new URLSearchParams(location.search).has("range");
  if (isPlaytest()) useTestSave();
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
  await Promise.all([loadSurfaces(scene), ShipModel.load(scene), loadLanding(scene)]);

  const input = new Input(canvas, settings.bindings);
  const places = isRange ? null : new Places(scene, new Lighting(scene), { overtime: buildMiningTown, casino: buildCasino, office: buildHeadOffice, painted: buildPaintedPlanet, ship: buildShipInterior });
  const level: Level = places?.enter("overtime") ?? buildTestLevel(scene);
  const guns = new GunRack(scene, level.shadows);
  const [people, enemyModels, sword] = await Promise.all([PeopleModels.load(scene, level.shadows), EnemyModels.load(scene), SwordModel.load(scene), guns.load(FIRST_GUN)]);
  const hero = new Hero(scene, level.spawnPoint, HeroModel.create(scene, people, sword, guns, level.shadows));
  const cam = new ChaseCamera(scene);
  scene.activeCamera = cam.camera;
  const film = new Film(scene, cam.camera);
  const brush = new Brush(scene, cam.camera);
  const viewpoint = new Viewpoint();

  // ── The lifelike preview ─────────────────────────────────────────────────
  void loadRobots(scene, level.shadows, level.glow);
  const day = places && new Day(scene, cam.camera, places.lighting, film, TOWN_SKY.look, TOWN_SKY.sun, TOWN_SKY.planets);
  const land = places ? buildTownGround(scene, level.shadows) : [];
  const flat = scene.getMeshByName("ground");
  const showLand = () => {
    const here = places?.here.id === "overtime" && !places.isAsleep;
    for (const m of land) if (m.isEnabled() !== (here && realLook.on)) m.setEnabled(here && realLook.on);
    const low = realLook.on ? -0.12 : 0;
    if (flat && here && flat.position.y !== low) {
      flat.unfreezeWorldMatrix();
      flat.position.y = low;
      flat.freezeWorldMatrix();
    }
    ground.height = here && realLook.on ? townHeight : () => 0;
  };
  const panel = !IS_PREVIEW || !day ? null : new PreviewPanel(day, () => sendRobots(), () => {
    if (!flight?.isOn && !isPanelOpen() && input.hasMouse) director?.tryBounty();
  }, () => {
    // The next thing they think of you: a nobody, loved, feared
    if (!director || director.isBusyTalking) return;
    director.story.good = { nobody: 75, loved: -75, feared: 0 }[standingOf(director.story.good)];
    viewpoint.settle(director.story.good);
    showBody();
  }, () => standingOf(director?.story.good ?? 0), () => showBody(), { isHere: () => polished() !== null, says: () => polished()?.floor ?? "", flip: () => polished()?.setMirror(!polished()?.wantsMirror) });
  const viewpointColor = () => viewAt(viewpoint.mood).color;
  const casino = places && new GoldenExit(scene, places.lighting, film, viewpointColor);
  const campus = places && new Campus(scene, places.lighting, film, viewpointColor);
  const indoors = () => places?.here.id === "overtime" && houses.some((h) => h.isShown && h.holds(hero.position));
  /** The place with a floor that mirrors, if you're in one. */
  const polished = () => (campus?.isShown ? campus : casino?.isShown ? casino : null);
  const houses = places ? OPEN_HOUSES.map((h) => new House(h, scene, level.shadows, people, viewpointColor, () => {
    const near = Math.min(1, 4 / Math.max(4, Math.hypot(hero.feet.x - h.at[0], hero.feet.z - h.at[2])));
    if (near > 0.15) sounds.play(({ swing: "hinge", slide: "slide", shop: "bell" } as const)[h.door.kind], near * near);
  })) : [];
  /** Where you used to wake up: beside the clinic, in the street. */
  let oldWake: Place["wake"] | null = null;
  const lit: Lit[] = [];
  /** The buildings you can walk into, or the houses that used to stand there. */
  const showHouses = (dt: number) => {
    if (!day || !places) return;
    const { here } = places;
    const isHere = here.id === "overtime" && !places.isAsleep;
    if (isHere) void loadHouses();
    if (director && seenDirector !== director) {
      seenDirector = director;
      lit.length = 0;
      const { dog } = director;
      lit.push({ at: hero.root.position, meshes: () => hero.root.getChildMeshes() }, { at: dog.at, meshes: () => dog.parts });
      for (const { figure } of town?.passersby.walkers ?? []) lit.push({ at: figure.root.position, meshes: () => figure.root.getChildMeshes(), isGone: () => !figure.root.isEnabled() });
    }
    for (const house of houses) {
      const { floor, old, keeper, wake } = house.house;
      const turn = turnOf(house.house);
      const isIn = isHere && house.isShown && house.holds(hero.feet);
      const wants = house.isReady && isHere && (realLook.on || isIn);
      const spot = (p: readonly [number, number], y: number) => {
        const [x, z] = toTown(house.house, p);
        return new Vector3(x, y, z);
      };
      if (wants !== house.isShown && isHere) {
        house.show(wants);
        if (!wants) house.empty();
        here.show(old, !wants);
        if (keeper) here.people[keeper.id] = wants ? { at: spot(keeper.at, floor), yaw: keeper.yaw + turn } : { at: new Vector3(keeper.before.at[0], 0, keeper.before.at[1]), yaw: keeper.before.yaw };
        oldWake ??= here.wake;
        if (wake) here.wake = wants ? { at: spot(wake.at, floor + 1), yaw: wake.yaw + turn, view: wake.view + turn, sits: true } : oldWake;
        if (keeper) director?.resettle(keeper.id);
      } else if (!isHere && house.isShown) house.show(false);
      const owner = keeper && director?.folk.get(keeper.id);
      if (owner && !lit.some((l) => l.at === owner.at)) lit.push({ at: owner.at, meshes: () => owner.everything, isGone: () => !house.isShown });
      house.update(dt, day.hour, day.dark, scene.imageProcessingConfiguration.exposure, lit);
    }
  };
  let isLoadingHouses = false;
  /** One after the other: the first one brings the pictures that all of them use. */
  const loadHouses = async () => {
    if (isLoadingHouses) return;
    isLoadingHouses = true;
    for (const h of houses) await h.load(film.graphics === "light").catch((e) => console.warn(`The ${h.house.name} didn't load`, e));
  };
  let seenDirector: Director | null = null;

  // ── Combat ───────────────────────────────────────────────────────────────
  const fx = new Effects(scene);
  const sounds = new Sounds();
  canvas.addEventListener("click", () => sounds.unlock());
  /** The street, and what it thinks of you. */
  const town = places && new Town(people, scene, level.shadows, houses, () => sounds.play("sign"));
  const fighter = new HeroFighter();
  if (isRange) {
    // The test range has one of everything.
    fighter.arsenal = new Arsenal(GUN_IDS);
    fighter.upgrades.gifts.add("delegation");
  }
  const world = new CombatWorld(scene, level, enemyModels, fighter, cam, hud, fx, sounds);
  fighter.connect(world);
  const internView = new InternView(scene, hero.body);
  /** What the screen shows about the second power. Null until he has it. */
  const second = () => (fighter.upgrades.has("delegation") ? { left: fighter.cooldowns.secondsLeft(DELEGATION_NAME), cooldown: DELEGATION.cooldown, isOn: world.interns.isOn } : null);
  fighter.onWakeUp = () => {
    if (director) return director.wakeUp();
    world.clearWave();
    hero.respawn();
  };
  hero.fighter = fighter;

  // ── Story ────────────────────────────────────────────────────────────────
  const storyHud = new StoryHud();
  storyHud.setVisible(false);
  world.onCall = (words) => storyHud.toast("Nan, on the radio", words, "#8ff0a4");
  let director: Director | null = null;
  let played = 0;
  let untilSave = SAVE_EVERY;
  const save = () => {
    untilSave = SAVE_EVERY;
    if (director && !director.isOut) writeSave(director.story, fighter.xp, fighter.upgrades, played);
  };

  // ── What he has become (Milestone 4) ─────────────────────────────────────
  const heroLook = new HeroLook(scene, hero.model, fx);
  const body = (): Transformation => transform(fighter.upgrades.bought, director?.story.good ?? 0);
  let before: Transformation | null = null;
  const celebrated = new Set<number>();
  /** Rebuilds the hero if anything changed, and tells the player about the big moments. */
  const showBody = () => {
    const t = body();
    if (director) director.story.years = t.years;
    const worn = director?.story.worn;
    const hat = worn?.has("hardHat") ?? false;
    heroLook.apply(trial.aged(t), trial.outfit ?? (worn?.has("tuxedo") ? "tuxedo" : worn?.has("goldSuit") ? "goldSuit" : null), hat || (worn?.has("topHat") ?? false));
    hero.model.wear("hardHat", hat);
    hero.model.wear("topHat", worn?.has("topHat") ?? false);
    hero.model.wear("monocle", worn?.has("monocle") ?? false);
    director?.dog.dress(t.good > 0.25 ? "good" : t.evil > 0.25 ? "evil" : "neutral", worn?.has("dogBow") ?? false);
    hero.model.wear("shades", worn?.has("shades") ?? false);
    hero.model.wear("moustache", (worn?.has("moustache") ?? false) && !t.beard); // the beard brings its own
    director?.refreshPortrait();
    // Kindness and cruelty settle in a face.
    hero.model.actor.mood = t.good > 0.25 ? "warm" : t.evil > 0.55 ? "angry" : t.evil > 0.25 ? "smug" : "calm";
    if (isPanelOpen()) return; // the news would be hidden behind it
    if (before && director) {
      const was = before;
      const birthday = LOOK_NEWS.age.filter((n) => was.years < n.at && t.years >= n.at).pop();
      if (birthday && !celebrated.has(birthday.at)) storyHud.toast(birthday.title, birthday.text, "#dcdcd8");
      if (birthday) celebrated.add(birthday.at);
      if (was.good <= 0.25 && t.good > 0.25) storyHud.toast(LOOK_NEWS.good.title, LOOK_NEWS.good.text, "#ffe28a");
      if (was.evil <= 0.25 && t.evil > 0.25) storyHud.toast(LOOK_NEWS.evil.title, LOOK_NEWS.evil.text, "#ff2a1a");
    }
    before = t;
  };

  // The mouse is free while a menu is open, and the game waits.
  type Panel = "upgrades" | "work" | PanelName | null;
  const setPanel = (panel: Panel) => {
    menu.close();
    mirror.close();
    map.close();
    book.close();
    shift.close();
    garage.close();
    director?.clearView(null);
    if (panel === null) {
      showBody();
      director?.refit();
    }
    if (panel === "upgrades") menu.open();
    if (panel === "map") map.open();
    if (panel === "work" || panel === "board") book.open(panel === "board");
    if (panel === "garage") garage.open();
    if (panel === "bar" || panel === "mine") shift.open(panel);
    if (panel === "mirror") {
      mirror.open();
      showBody();
      mirror.turn = bestTurn();
    }
    cam.setShot(null);
    input.setMenu(panel !== null);
    refreshPrompt();
    if (panel === null) save();
  };
  const isPanelOpen = () => menu.isOpen || mirror.isOpen || map.isOpen || book.isOpen || shift.isOpen || garage.isOpen || (playtest?.isOpen ?? false);
  const menu = new UpgradeMenu(fighter.upgrades, fighter.xp, () => setPanel(null), () => sounds.play("buy"), () => setPanel("mirror"), () => body().years, isRange ? null : () => setPanel("work"));
  const mirror = new Mirror(body, () => director?.story ?? null, showBody, () => setPanel(null));
  const map = new GalaxyMap(() => director?.story ?? null, (to) => {
    setPanel(null);
    director?.fly(to);
  }, () => {
    setPanel(null);
    director?.lookForTrouble();
  }, () => setPanel(null));
  const garage = new Garage(() => director?.story ?? null, () => sounds.play("buy"), () => (input.isTouch ? "SWAP" : gunKeys(input.bindings)), () => setPanel(null));
  const flight = places && new Flight({ scene, cam, input, fx, sounds, lighting: places.lighting });
  const book = new WorkBook(() => director?.story ?? null, () => {
    sounds.play("quest");
    setPanel(null);
    director?.jobTaken();
  }, () => director?.jobDropped(), () => world.isFighting, () => setPanel(null));
  const shift = new ShiftScreens(() => director?.story ?? null, (sound) => sounds.play(sound), () => setPanel(null));
  const rays = new WorldRays(scene);
  const playtest = !isPlaytest() || isRange ? null : new Playtest({
    good: () => director?.story.good ?? 0,
    setGood: (good, atOnce) => {
      if (!director) return;
      director.story.good = good;
      if (atOnce) viewpoint.settle(good);
      showBody();
    },
    place: () => places?.here.id ?? "overtime",
    goTo: (to) => {
      if (flight?.isOn) return "You're out flying. Land first.";
      if (!director?.jump(to)) return "Not right now. Close this, wait a moment and try again.";
      showBody();
      return null;
    },
    setUnhurtable: (on) => (fighter.isUnhurtable = on),
    fps: () => engine.getFps(),
    open: () => {
      if (menu.isOpen || mirror.isOpen || map.isOpen || book.isOpen || shift.isOpen || garage.isOpen) setPanel(null);
      input.setMenu(true);
      refreshPrompt();
    },
    close: () => {
      input.setMenu(false);
      refreshPrompt();
      save();
    },
  });
  window.addEventListener("keydown", (e) => {
    const action = input.bindings.actionFor(e.code);
    if (isPanelOpen() && !e.repeat && (action === "upgrades" || action === "mirror" || action === "work") && !playtest?.isOpen && !shift.isOpen && !map.isOpen && !garage.isOpen) {
      e.stopImmediatePropagation(); // or the same press would open it again
      const same = action === "upgrades" ? menu.isOpen : action === "work" ? book.isOpen : mirror.isOpen;
      setPanel(same ? null : action);
    }
  }, true);

  const quality = new Quality(engine, scene, (g) => film.setGraphics(g));
  // Good and evil change what the hero sees. Skies, light and surfaces follow in small steps.
  let seenBy: Director | null = null;
  let seenMood = 9;
  const told = new Set<"good" | "evil">();
  const seeWorld = (dt: number) => {
    const good = director?.story.good ?? 0;
    if (director !== seenBy) viewpoint.settle(good); // a loaded game: it has looked like this for a while
    seenBy = director;
    viewpoint.tick(dt, good);
    if (Math.abs(viewpoint.mood - seenMood) < 0.004) return;
    seenMood = viewpoint.mood;
    const view = viewAt(seenMood);
    places?.lighting.see(view);
    film.see(view);
    day?.refresh();
    const side = viewpoint.lasting > SEEN_NEWS.at ? "good" : viewpoint.lasting < -SEEN_NEWS.at ? "evil" : null;
    if (side && director && !told.has(side) && !isPanelOpen()) {
      if (viewpoint.age > 5) storyHud.toast(SEEN_NEWS[side].title, SEEN_NEWS[side].text, side === "good" ? "#8fe6e0" : "#c9a37a");
      told.add(side);
    }
  };
  seeWorld(0);
  const applySettings = () => {
    cam.lookSpeed = settings.lookSpeed;
    cam.invertY = settings.invertY;
    cam.shakiness = settings.shake;
    document.documentElement.style.setProperty("--text", String(settings.textSize));
    sounds.setLevels(settings.sound, settings.music);
    hud.setKeys(settings.bindings);
    viewpoint.on = settings.moralView;
    quality.choose(settings.graphics);
  };
  const menus = new Menus(settings, applySettings, () => {
    save();
    if (isRange) location.assign(location.pathname);
    else location.reload();
  });

  // ── Touch: the same game, played with two thumbs ─────────────────────────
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
    if (!input.hasMouse && !isPanelOpen() && !menus.isTitleOpen) begin();
  });
  const setTouch = (on: boolean) => {
    if (input.isTouch === on) return;
    input.isTouch = on;
    touch.show(on);
    hud.setTouch(on);
    storyHud.setTouch(on);
    quality.setTouch(on);
    applySettings();
  };
  // ── A game controller: same actions, and every hint names its buttons ────
  document.head.append(Object.assign(document.createElement("style"), { textContent: TEXT_SIZE_STYLE }));
  const PAGES = ["work", "upgrades", "mirror"] as const;
  const pageNow = () => PAGES.findIndex((p) => (p === "work" ? book : p === "upgrades" ? menu : mirror).isOpen);
  const pad = new PadControls(input, settings, {
    switched: () => {
      applySettings();
      refreshPrompt();
    },
    resume: () => begin(),
    paused: () => refreshPrompt(),
    page: (by) => {
      const pages = PAGES.filter((p) => p !== "work" || director);
      setPanel(pages[(pages.indexOf(PAGES[pageNow()]) + by + pages.length) % pages.length]);
    },
    snap: () => {
      const target = world.aimHelp(PAD.snap.range, PAD.snap.angle);
      if (target) cam.turnTo(target, PAD.snap.seconds);
    },
  });
  sounds.onPlay = (name, near) => pad.feel(name, near);
  const signs = new WarningSigns();
  const speed = new SpeedLog();
  menus.speedReport = () => {
    const gl = engine.getGlInfo();
    const rows = speed.report().map((r) => `${r.place.padEnd(14)}${r.graphics.padEnd(9)}${`${r.average.toFixed(0)} fps`.padStart(8)}${`${r.low.toFixed(0)} fps`.padStart(14)}${String(r.hitches).padStart(10)}${`${(r.seconds / 60).toFixed(1)} min`.padStart(11)}`);
    return [`Fable in Space, speed report`, `Graphics card: ${gl.renderer}`, `Picture: ${engine.getRenderWidth()} x ${engine.getRenderHeight()} (window ${innerWidth} x ${innerHeight}, x${devicePixelRatio})`, `Setting: ${settings.graphics}, now ${quality.graphics}`, `Loaded in ${loadSeconds.toFixed(0)} s`, "",
      `${"Place".padEnd(14)}${"Graphics".padEnd(9)}${"average".padStart(8)}${"slowest 1%".padStart(14)}${"hitches".padStart(10)}${"played".padStart(11)}`, ...(rows.length ? rows : ["Nothing measured yet. Play a little first."])].join("\n");
  };
  if (places) hud.setStory();
  setTouch(wantsTouch());
  applySettings();
  // A laptop with a touchscreen: the first finger switches, a mouse click switches back.
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") setTouch(true);
    else if (e.pointerType === "mouse" && !wantsTouch()) setTouch(false);
  }, true);

  // Only in the private preview: robots on demand, in front of the hero.
  const PARTIES: EnemyKind[][] = [["rusher", "rusher", "rusher"], ["rusher", "rusher", "shield", "drone"], ["rusher", "rusher", "shield", "shield", "drone", "drone"], ["boss"]];
  let party = 0;
  function sendRobots(): void {
    if (!director || director.isBusyTalking || world.isFighting || fighter.isDown || flight?.isOn || places?.here.id === "ship" || isPanelOpen() || !input.hasMouse) return;
    const chest = hero.feet.add(new Vector3(0, 1.2, 0));
    const spots: Vector3[] = [];
    for (let i = 0; i < 40 && spots.length < 6; i++) {
      const a = cam.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.16, far = 9 + (i % 3) * 2;
      const p = chest.add(new Vector3(Math.sin(a) * far, 0, Math.cos(a) * far));
      const floor = rays.cast(p, p.add(new Vector3(0, -3, 0)), LAYER.world);
      if (rays.isClear(chest, p, LAYER.world) && floor && Math.abs(floor.point.y - hero.feet.y) < 0.4 && spots.every((q) => Vector3.Distance(p, q) > 1.8)) spots.push(p);
    }
    if (spots.length === 0) return;
    const kinds = PARTIES[party++ % PARTIES.length];
    world.startFight([], "ROBOTS, AS ORDERED", `${kinds.length} of them. Press N again when they're gone.`, () => {});
    kinds.forEach((kind, i) => world.spawn(kind, spots[i % spots.length].add(new Vector3(0, -1.1, 0))).brain.wake());
  }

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

      if (flight?.isOn) {
        flight.tick(dt);
        input.endTick();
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

  const cinema = new Cinema(cam, (a, b) => rays.isClear(a, b));
  /** Everybody gets one entrance. The second time you know who he is. */
  const introduced = new Set<string>();
  world.onEntrance = (e, name, detail) => {
    sounds.music.sting("boss");
    if (introduced.has(name)) return;
    arriving = { e, waited: 0, go: () => {
      e.facing = Math.atan2(hero.feet.x - e.position.x, hero.feet.z - e.position.z);
      e.holdStill();
      if (!cinema.entrance({ name, detail, height: e.data.height, width: e.data.radius, at: () => e.position, yaw: () => e.facing, face: () => e.face, roar: () => {
        e.flourish = 1.1;
        sounds.play("rage", 0.7);
      } }, () => hero.position)) return;
      introduced.add(name);
    } };
  };
  /** About to walk on, as soon as he's dressed. */
  let arriving: { e: Enemy; waited: number; go: () => void } | null = null;
  world.onLastBlow = (e) => {
    if (cinema.finish(e.position, e.data.height, hero.position, e.drop)) e.flash(0.01); // slowly, one white frame is plenty
  };

  let alpha = 0;
  let wasPlaying = false;
  let titleTime = 0;

  // Once per rendered frame (however often the screen refreshes):
  scene.onBeforeRenderObservable.add(() => {
    const frameSeconds = engine.getDeltaTime() / 1000;
    const step = Math.min(frameSeconds, 1 / 20);
    pad.update(frameSeconds, { isFlying: flight?.isOn ?? false, hasPages: pageNow() >= 0 });
    if (flight?.isOn) return flyFrame(frameSeconds, step);

    // Input and camera look are per-frame, so the mouse always feels instant.
    const { snap, onEnemy } = TUNING.touch;
    const arms = input.wasPressed("power1") && !fighter.isPlacing && fighter.cooldowns.isReady(GRAVITY_WELL_NAME);
    const isLoose = input.isTouch || input.isPad; // a thumb is no mouse: it gets a little help
    if (isLoose && (input.wasPressed("aim") || arms)) {
      const target = world.aimHelp(arms ? GRAVITY_WELL.castRange + Vector3.Distance(cam.camera.position, hero.position) : snap.range, snap.angle);
      if (target) cam.turnTo(target, snap.seconds);
    }
    const nearEnemy = isLoose && world.aim(hero.feet).enemy !== null;
    if (cinema.isOn) input.consumeMouseDelta(step);
    else cam.handleInput(input, step, nearEnemy ? onEnemy : 1);
    if (input.wasPressed("toggleDebug")) hud.toggleDebug();
    if (input.wasPressed("upgrades")) setPanel(menu.isOpen ? null : "upgrades");
    if (input.wasPressed("mirror")) setPanel(mirror.isOpen ? null : "mirror");
    if (input.wasPressed("work") && director) setPanel(book.isOpen ? null : "work");
    if (input.wasPressed("mute")) sounds.muted = !sounds.muted;
    const turn = input.consumeWheel() || (input.wasPressed("nextGun") ? 1 : 0);
    if (turn && !isPanelOpen()) {
      if (fighter.arsenal.turn(turn)) sounds.play("swap");
      hud.showGun(fighter.gun.name);
    }

    // Run however many gameplay ticks this frame's time pays for.
    // Without the mouse (Esc, or another window) the game is paused.
    const isWaiting = isPanelOpen() || (input.started && !input.hasMouse);
    const paused = isWaiting || menus.isTitleOpen;
    cinema.isWanted = settings.bigMoments;
    // Somebody still swinging wants to see his last blow land
    const skips = cinema.isBlow ? (["jump", "dodge", "interact"] as const) : (["jump", "attack", "dodge", "interact", "parry"] as const);
    const wasWaiting = cinema.isOn && cinema.pace === 0;
    if (cinema.isOn && !cinema.isTour && !paused && (skips.some((a) => input.wasPressed(a)) || cinema.isTapped)) {
      cinema.stop();
      input.endTick();
    }
    if (arriving && !paused && !cinema.isOn) {
      arriving.waited += step;
      if (arriving.e.isDressed || arriving.waited > 1) {
        const { e, go, waited } = arriving;
        arriving = null;
        if (e.isDressed && waited < 1.2 && world.enemies.includes(e)) go(); // too late: the fight is on
      }
    }
    cinema.update(paused && !cinema.isTour ? 0 : step);
    cinema.isHeld = paused && !cinema.isTour;
    if (wasWaiting && cinema.pace > 0) input.endTick(); // what was pressed during the scene was not meant for the fight
    const pace = cinema.pace;
    if (!paused && pace > 0) alpha = loop.advance(frameSeconds * pace);
    const show = cinema.show;
    if (input.started && !paused) {
      quality.frame(frameSeconds);
      speed.frame(places?.here.id ?? "range", frameSeconds, quality.graphics);
    }
    if (input.isTouch) {
      if (wasPlaying !== input.hasMouse) refreshPrompt(); // e.g. back from a phone call
    }
    wasPlaying = input.hasMouse;

    // Draw everyone smoothly between ticks.
    hero.renderInterpolated(alpha, cam.pitch);
    if (mirror.isOpen) hero.watches = cam.at.clone(); // he looks himself in the eye
    if (hero.model.real.change) {
      const head = hero.position.add(new Vector3(0, 0.9, 0));
      hero.model.real.change.roof = rays.cast(head, head.add(new Vector3(0, 4, 0)), LAYER.world)?.point.y ?? 99;
    }
    hero.perform(paused && !mirror.isOpen ? 0 : step * show, cam.at);
    world.render(alpha, paused ? 0 : frameSeconds * show);
    if (fighter.upgrades.has("delegation")) internView.prepare();
    internView.update(world.interns, alpha, paused ? 0 : step, !mirror.isOpen);
    fx.update(paused ? 0 : step * show);

    heroLook.update(isWaiting ? 0 : step);
    seeWorld(isWaiting ? 0 : step);
    shift.update(step);
    if (shift.isOpen) director?.passTime(step); // paydays don't wait for the end of a shift
    if (mirror.isOpen) lookInMirror();
    cam.follow(hero.position, step, hero.isSprinting && hero.speed > 6, hero.isAiming);
    if (menus.isTitleOpen) showTown((titleTime += step));
    const center = menus.isTitleOpen ? new Vector3(0, 0, -8) : hero.position;
    (places?.here ?? level).update?.(isWaiting ? 0 : step, center);
    day?.update(isWaiting ? 0 : step, places?.here.id === "overtime" && !places.isAsleep, center);
    showLand();
    showHouses(isWaiting ? 0 : step);
    casino?.update(isWaiting ? 0 : step, places && !places.isAsleep ? places.here : null, center, world.isFighting);
    if (places?.here.id === "ship") flight?.prepare();
    campus?.update(places && !places.isAsleep ? places.here : null, center);
    if (day) town?.update(isWaiting ? 0 : step, {
      isHere: places?.here.id === "overtime" && !places.isAsleep, isTalking: director?.isBusyTalking ?? false, hour: day.hour,
      hero: hero.position, camera: cam.at, ahead: cam.lookDirection, isFighting: world.isFighting, foes: world.enemies, heat: fighter.heat.heat,
      good: director?.story.good ?? 0, folk: director?.folk.values() ?? [],
    });
    panel?.update(menus.isTitleOpen, director?.box.isOpen ?? false, world.isFighting);
    places?.lighting.follow(center);
    director?.box.setPaused(isWaiting);
    if (director?.isBusyTalking) {
      fighter.putAway();
      world.dismissInterns();
    }
    if (director && !isWaiting) director.frame(step);
    else if (!isRange && !director) sounds.music.play("calm");
    else if (isRange) sounds.music.play(world.isFighting ? "fight" : "off");
    sounds.music.update();
    brush.fine = cam.closeness;
    brush.set(places?.here.id === "painted", film.graphics);
    if (director && !paused) {
      played += frameSeconds;
      untilSave -= frameSeconds;
      if (untilSave <= 0) save();
    }

    hud.setCrosshair(hero.isAiming, hero.isAiming && world.aim(hero.feet).enemy !== null);
    scene.updateTransformMatrix(true); // the camera just moved: numbers must use its new view
    hud.updateNumbers(frameSeconds, toScreen);
    signs.update(settings.warningSigns && !isPanelOpen(), world.enemies, settings.bindings, toScreen);
    if (director) {
      const { info } = director;
      storyHud.update({ ...info, hidden: info.hidden || isPanelOpen() }, isWaiting ? 0 : step, toScreen);
      hud.setHidden(info.hidden || mirror.isOpen || map.isOpen || shift.isOpen);
      if (!info.hidden && !isWaiting) showBody(); // cheap: it only does something after a change
    } else if (isRange) hud.setHidden(mirror.isOpen);
    const waveKey = input.bindings.label("interact");
    hud.setCombat({
      health: fighter.health.fraction,
      hitPoints: fighter.health.current,
      heat: fighter.heat.heat,
      overheated: fighter.heat.isOverheated,
      heatWarning: BLASTER.heat.warnAt,
      powerLeft: fighter.cooldowns.secondsLeft(GRAVITY_WELL_NAME),
      powerCooldown: fighter.wellCooldown,
      placing: fighter.isPlacing,
      second: second(),
      xp: { strength: pool("strength"), skill: pool("skill"), will: pool("will") },
      canUpgrade: fighter.upgrades.canBuySomething,
      boosted: fighter.isBoosted,
      wave: !isRange ? (world.rule && !(input.isTouch && canvas.clientWidth < canvas.clientHeight) ? `House rule: ${world.rule.title}` : "") : world.isFighting ? `Wave ${world.wave + 1}  ·  ${world.foesLeft} left` : input.isTouch ? "" : `Press ${waveKey} to start wave ${world.wave + 1}`,
      boss: world.headliner,
      muted: sounds.muted,
    });
    if (input.isTouch) {
      const powerLeft = fighter.cooldowns.secondsLeft(GRAVITY_WELL_NAME);
      const use = director?.usable()?.short ?? "";
      touch.update(input.hasMouse && !input.isListening, {
        aiming: input.isHeld("aim"),
        powerLeft,
        powerWait: powerLeft / fighter.wellCooldown,
        placing: fighter.isPlacing,
        second: second(),
        use: isRange ? (world.isFighting ? "" : `START WAVE ${world.wave + 1}`) : use,
        hasEmotes: !isRange && !world.isFighting,
        canUpgrade: fighter.upgrades.canBuySomething,
        canSwap: fighter.arsenal.owned.length > 1,
        muted: sounds.muted,
        flying: false,
      });
    }
  });

  /** A drawn frame out in space: nothing of the world on foot happens. */
  function flyFrame(frameSeconds: number, step: number): void {
    const paused = input.started && !input.hasMouse;
    if (input.wasPressed("mute")) sounds.muted = !sounds.muted;
    if (!paused) loop.advance(frameSeconds);
    input.consumeWheel(); // there's no other blaster out here
    if (!flight?.isOn) return;
    seeWorld(paused ? 0 : step);
    if (!paused) {
      quality.frame(frameSeconds);
      speed.frame("space", frameSeconds, quality.graphics);
    }
    if (input.isTouch) {
      if (wasPlaying !== input.hasMouse) refreshPrompt();
      const left = flight.fight?.ship.trashWait ?? 0;
      touch.update(input.hasMouse, { aiming: false, placing: false, second: null, powerLeft: left, powerWait: left / SHIP.trash.wait, use: "", hasEmotes: false, canUpgrade: false, canSwap: false, muted: sounds.muted, flying: true });
    }
    wasPlaying = input.hasMouse;
    fx.update(paused ? 0 : step);
    flight.frame(paused ? 0 : step);
    sounds.ambience(null, false);
    sounds.music.play(flight.fight?.foes.some((f) => f.kind === "contract") ? "boss" : "fight");
    sounds.music.update();
    if (!paused) played += frameSeconds;
  }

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

  /** Stand in front of him, a little to the side so the panel doesn't cover him. */
  /** Where the camera stands to look at him, and where it looks. */
  function mirrorView(turn: number): { from: Vector3; to: Vector3; room: number } {
    const yaw = hero.facing + turn;
    const isTall = engine.getRenderWidth() < engine.getRenderHeight();
    const away = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const chest = hero.position.add(new Vector3(0, 1.15, 0));
    const panel = mirror.panelSize;
    const at = (distance: number) => {
      // Move the view until he stands in the middle of what the panel leaves free.
      const meters = (2 * distance * Math.tan(cam.camera.fov / 2)) / canvas.clientHeight; // per pixel, at his distance
      const side = new Vector3(-away.z, 0, away.x).scale(isTall ? 0 : (panel.width / 2) * meters);
      // Upright, the view tilts down instead of sinking, or it would end up under the ground.
      const lower = new Vector3(0, isTall ? -(panel.height / 2) * meters - 0.1 : -0.12, 0);
      return { from: chest.add(away.scale(distance)).add(side).add(isTall ? new Vector3(0, 0.45, 0) : lower.add(new Vector3(0, 0.12, 0))), to: chest.add(side).add(lower) };
    };
    const wish = isTall ? 4.4 : 3.1;
    const far = at(wish);
    // Free all the way to the camera, and straight in front of him?
    const free = [far.from, chest.add(away.scale(wish))].map((end) => (rays.cast(chest, end)?.distance ?? 99) / Vector3.Distance(chest, end));
    const room = Math.min(1, ...free.map((f) => f - 0.1));
    return { ...at(wish * Math.max(0.35, room)), room };
  }

  /** The first side with enough room for the camera, starting from the front. */
  function bestTurn(): number {
    const turns = [0.35, -0.45, 1.1, -1.2, 1.9, -2, 2.7, -2.8];
    const rooms = turns.map((t) => mirrorView(t).room);
    const good = rooms.findIndex((r) => r >= 0.85);
    return turns[good >= 0 ? good : rooms.indexOf(Math.max(...rooms))];
  }

  function lookInMirror(): void {
    const { from, to } = mirrorView(mirror.turn);
    cam.setShot({ from, to }, true);
    director?.clearView(from); // whoever stands in between steps aside for a moment
  }

  function refreshPrompt(): void {
    const playing = input.hasMouse || isPanelOpen() || menus.isTitleOpen;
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
    fighter.arsenal = story.guns;
    for (const id of story.guns.owned) void guns.load(id);
    director = new Director({ scene, places: places as Places, hero, fighter, world, cam, input, sounds, fx, hud: storyHud, people, isTouch: () => input.isTouch, save, body, showBody, openPanel: setPanel,
      startFlight: (id, done) => {
        input.listen(null);
        hud.setHidden(true);
        storyHud.setFlying(true);
        flight?.begin(id, story, done);
      },
      landed: () => {
        flight?.end();
        storyHud.setFlying(false);
        hud.setHidden(false);
      } }, story);
    [director.isIndoors, director.cinema] = [indoors, cinema];
    cinema.isWanted = settings.bigMoments;
    if (story.aboard) director.wakeAboard();
    else setTimeout(() => void prefetchShip(story.fleet.condition), 6000);
    if (IS_PREVIEW) { // every blaster and both powers, to try them
      for (const id of GUN_IDS) {
        fighter.arsenal.add(id);
        void guns.load(id);
      }
      while (fighter.arsenal.held !== FIRST_GUN) fighter.arsenal.turn(1);
      fighter.upgrades.gifts.add("delegation");
    }
    begin();
    showBody();
    if (isNew) director.intro();
    else setTimeout(() => director?.story.collectGuns(), 2500);
    save();
    game.director = director;
    playtest?.ready();
  };
  if (places) {
    hud.setHidden(true);
    input.isAtTitle = true;
    hud.setPlaying(true, false);
    const saved = readSave();
    if ((saved?.story as { planet?: string } | undefined)?.planet === "casino") void casino?.load();
    if ((saved?.story as { planet?: string } | undefined)?.planet === "office") void campus?.load();
    const old = (saved && StoryState.from(saved.story)) || (playtest && tester());
    menus.showTitle({
      saved: old && { name: old.name, detail: playtest ? "Playtest: your real adventure isn't touched" : `${old.final !== "none" ? FINAL_OBJECTIVES[old.final] : old.trip === "none" ? OBJECTIVES[old.stage].text : TRIP_OBJECTIVES[old.trip]} · ${Math.max(1, Math.round((saved?.played ?? 0) / 60))} min` },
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
  } else {
    showBody();
    hud.setReady();
  }

  loadSeconds = performance.now() / 1000;

  // Handy for poking at things from the browser console: `game.hero`, `game.scene`, ...
  const game: Record<string, unknown> = { casino, campus, cinema, day, houses, town, passersby: town?.passersby, viewpoint, film, brush, engine, scene, hero, cam, input, loop, fighter, world, sounds, menu, touch, menus, mirror, heroLook, showBody, setPanel, settings, places, map, book, shift, garage, flight, storyHud, director, playtest, pad, speed };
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
