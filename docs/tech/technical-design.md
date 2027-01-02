# Technical design

**Owner:** Gameplay Engineer · **Approver:** Anthony

## Stack

| Layer | Choice | Version |
|---|---|---|
| Engine | Babylon.js (`@babylonjs/core`) | 9.x |
| Physics | Havok (`@babylonjs/havok`) via Babylon physics v2 | 1.3.x |
| Language / build | TypeScript + Vite | TS 7, Vite 8 |
| Hosting | GitHub Pages via Actions; single-file build for sharing | |

## Code map

| Path | Responsibility |
|---|---|
| `src/main.ts` | Boot, wiring, game loop order |
| `src/core/babylon.ts` | The only Babylon import point (tree-shaking: 7.4 MB → 1.5 MB) |
| `src/core/gameLoop.ts` | Fixed 60 Hz tick loop (accumulator pattern) |
| `src/core/input.ts`, `src/core/bindings.ts` | Keys and mouse buttons → actions; which key means what, changeable by the player (tested); mouse capture with a move-to-look fallback |
| `src/core/settings.ts`, `src/core/storage.ts` | Settings, and the only place that touches browser storage |
| `src/ui/touchControls.ts`, `src/core/stick.ts` | Thumbstick and buttons for phones; feeds `input.ts` like keys do. Stick maths is tested |
| `src/core/quality.ts` | Phones only: draws fewer pixels when the frame rate drops |
| `src/core/math.ts` | Small shared math helpers |
| `src/hero/combatInput.ts` | Ready/Aim stance rules: buttons → combat intentions |
| `src/core/physics.ts` | Havok boot (wasm inlined in single-file build) |
| `src/hero/hero.ts` | `PhysicsCharacterController` capsule; the animated model follows it |
| `src/hero/heroAnimator.ts`, `src/config/heroAnimData.ts` | Which clip shows, at which second (tested). The fight sets the timing; clips are stretched to fit |
| `src/hero/heroModel.ts`, `track.ts` | Mixes clips, bends the bones. Upper and lower body can do different things |
| `src/hero/weaponView.ts` | Sword in the hand or on the hip, blaster, light trail |
| `src/hero/swordFold.ts`, `swordModel.ts`, `src/assets/sword/` | The folding sword: where each plate is (only math, tested), and the model (`scripts/sword/`). Every plate is a bone, so the whole sword is seven things to draw |
| `src/config/gunData.ts`, `src/hero/gunModel.ts`, `src/assets/guns/` | The blasters: numbers and colors, and the model (`scripts/guns/`). One body with baked paint; what shines or moves is a part of its own, driven by the heat. A gun is downloaded when the hero gets it (`GunRack`) |
| `src/combat/arsenal.ts`, `guns.test.ts` | Which blasters he owns and holds, saved with the story. The tests also keep the five balanced |
| `src/enemies/stickers.ts` | Labels and soup on robots: copies of a few small meshes that share one picture, so they cost one draw per kind |
| `src/hero/jumpAssist.ts` | Coyote time + jump buffer timers (no Babylon, unit-tested) |
| `src/camera/chaseCamera.ts` | Over-the-shoulder camera, raycast wall collision |
| `src/people/performer.ts` | The actor: feelings, words, eyes, breath and posture together (tested, no Babylon). Uses `expression.ts` (muscles, blinks), `gaze.ts` (eyes and head), `speech.ts` (text → mouth), `random.ts` (springs, wandering) |
| `src/people/faceRig.ts`, `faceShapes.ts`, `pose.ts` | Put that on a body: skin, eyeballs, teeth, and the bones from the hips up |
| `src/config/faceData.ts`, `src/config/feelingData.ts` | Every number of a face; how every line is meant |
| `src/faceTest/main.ts`, `faces.html` | A page to look at people up close |
| `src/world/place.ts` | What a place is; building, entering and leaving places; shared light and shadows |
| `src/world/casino.ts`, `src/world/shipInterior.ts` | The Golden Exit; the inside of the ship |
| `src/look/` | How everything looks: `surface.ts` (the one material), `skies.ts`, `film.ts` (developing the picture), `viewpoint.ts` (good and evil, pure rules), `shapes.ts`, `shipModel.ts` |
| `src/world/shipKit.ts`, `shipFurniture.ts`, `shipInterior.ts` | The ship inside. The furniture. The kit sorts everything into hold, below, above and cockpit by itself, and each lamp lights only its own part. Two lights follow the hero and copy the nearest lamps, so people never need more than four lights. `low()` stops feet but not the camera |
| `src/look/squeeze/` | Lifelike preview: packs pictures for the graphics card in the background (BC7, ASTC; the packing is tested) |
| `src/world/bakedShip.ts`, `shipPlan.ts`, `shipScreens.ts`, `src/assets/ship/` | Walls, floors, stairs and cockpit, modeled and lit beforehand (`scripts/ship-interior/`). The loader keeps one of three conditions in memory and swaps it after the workbench. The plan holds the numbers that models and collisions share |
| `src/config/homeData.ts`, `src/combat/practice.ts` | Meals, sleep, and what the training dummy adds up (tested) |
| `src/config/paintData.ts`, `src/world/paintedPlanet.ts`, `canvasArt.ts`, `src/look/brush.ts` | Still Life: words and rules (tested); the place; its painted sky and ground; the paint over the whole picture |
| `src/config/viewData.ts` | The three ways of seeing, and how fast they change |
| `src/config/flightData.ts`, `src/flight/dogfight.ts`, `src/story/fleet.ts` | Space combat: numbers, the battle as pure rules, and the ship's parts (tested with a bot) |
| `src/flight/flight.ts`, `flightView.ts`, `craftModels.ts`, `src/ui/flightHud.ts` | Keys, camera, models and screen for a battle. While it runs, the world on foot sleeps |
| `src/config/officeData.ts`, `src/world/headOffice.ts` | The final chapter: every word, the epilogue, and the place |
| `src/config/loveData.ts`, `src/story/love.ts` | Courting and marriage: words, and rules as a small state machine (tested) |
| `src/config/fameData.ts`, `src/world/statue.ts` | Billboards and statues: when, which pose, and casting the hero in bronze |
| `src/config/workData.ts`, `src/story/work.ts` | Jobs, shops, paydays: data and rules (tested) |
| `src/story/shifts.ts`, `src/ui/shiftScreens.ts` | The bar and the vein: rules (tested) and screens |
| `src/story/gossip.ts` | What people could be saying about you right now |
| `src/ui/workBook.ts` | The job board, your job, your shops and their prices |
| `src/people/dog.ts` | The dog: follows your trail of crumbs, moved by code |
| `src/ui/galaxyMap.ts` | Where to fly |
| `src/world/miningTown.ts` | The planet Overtime: layout, decor per ending, gate |
| `src/world/levelKit.ts` | Building blocks for levels; glues everything static into a few meshes; all signs share one picture |
| `src/playtest/playtest.ts` | Playtest panel (`?playtest` in the address): good and evil slider, travel, final boss. Has its own save, so it never touches a real one |
| `src/world/testLevel.ts` | Gray-box test range (`?range` in the address) |
| `src/config/storyData.ts` | The quest as data: deeds, people, every line and choice |
| `src/story/story.ts`, `conversation.ts`, `save.ts` | Rules of the story, walking through a conversation, the save file (all tested, no engine code) |
| `src/story/director.ts` | Makes the story happen in the world: fights, camera, gate, music, the town's look |
| `src/config/looks.ts` | What everyone looks like, as data |
| `src/config/transformData.ts`, `src/story/transformation.ts` | How deeds and upgrades become a body: age, build, gray, good, evil (tested) |
| `src/hero/heroLook.ts` | Puts that body, the outfit, halo, horns and sparks on the hero |
| `src/people/skinMarks.ts` | Glowing lines, veins and wrinkles, computed from places on the body (tested) |
| `src/ui/mirror.ts` | The "Your hero" screen |
| `src/people/peopleModels.ts` | Turns a look into a person: body, build, painted skin and clothes |
| `src/people/garment.ts` | Cuts loose clothes out of a body (tested) |
| `src/people/townsperson.ts`, `crowd.ts` | What townspeople do all day, and playing recorded moves |
| `src/ui/dialogueBox.ts`, `storyHud.ts`, `menus.ts` | Conversations; quest, markers and notes; title, pause and settings |
| `src/fx/music.ts` | Music played from rules: calm, fight, smiling |
| `src/config/combatData.ts` | Every weapon, enemy, wave and XP number |
| `src/combat/*.ts` | Rules without engine code, each with unit tests: `blade`, `dodge`, `blasterHeat`, `health`, `timers`, `targeting`, `xp` |
| `src/config/upgradeData.ts`, `src/combat/upgrades.ts`, `src/ui/upgradeMenu.ts` | What XP buys, the buying rules (tested), and the menu |
| `src/combat/heroFighter.ts` | The hero's fighting half: decides which action wins, and how it changes movement |
| `src/combat/combatWorld.ts` | Enemies, bolts, wells, waves; all damage goes through `damageEnemy` |
| `src/enemies/` | `brain` (decisions, tested; every enemy has a list of attacks), `enemy` (body and steering), `nav` (pathfinding), `enemyModels` (loads the robots), `enemyPose` (how they hold themselves, tested), `enemyView` (moves the parts, eyes, health bar) |
| `src/combat/interns.ts` | Delegation: where the two helpers stand and which robot each takes (tested) |
| `src/hero/internView.ts` | Draws them: the hero's own meshes and bones again, somewhere else |
| `src/combat/whirl.ts` | Gravity Well math: how far it may be placed, and how the caught ones circle (tested) |
| `src/fx/drain.ts` | What a Gravity Well looks like: whirlpool, twister, pebbles, geyser, and the outline |
| `src/combat/parry.ts` | Timing of the parry (tested) |
| `scripts/build-enemies.py` | Models the robots in Blender |
| `src/fx/` | `effects` (sparks, trails, blasts) and `sounds` (generated audio) |
| `src/ui/hud.ts` | HTML overlay HUD |
| `src/config/tuning.ts` | All feel numbers |

## Frame order (with the fixed-tick loop, issue #1)

Each rendered frame (`onBeforeRenderObservable`): input → camera look → `FixedTickLoop.advance(frameSeconds)` runs 0–5 ticks, each tick = Havok step (`scene._advancePhysicsEngineStep`, automatic stepping disabled via `scene.physicsEnabled = false`) then `Hero.physicsStep(1/60)` → `Hero.renderInterpolated(alpha)` → camera follow → render → HUD → `input.endFrame()`.

## Architecture principles

See `CLAUDE.md` and GDD §5. Not built yet: Deed event bus, save system, zone loading.

## Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-18 | Use Babylon's `PhysicsCharacterController`, not a dynamic rigid body | Handles slopes and steps; doesn't tip over |
| 2026-12-18 | Deep imports via `src/core/babylon.ts` | Bundle 7.4 MB → 1.5 MB |
| 2026-12-18 | Physics steps with clamped frame time (≤ 1/20 s) for now | Fixed tick deferred to M1 #1 |
| 2026-12-18 | Drag-to-look fallback when pointer lock is refused | Embedded previews can block pointer lock |
| 2026-12-19 | Ignore ground contact for 0.15 s after a jump (`jumpGroundIgnoreTime`) | Controller treats ≤ ~10 cm as ground; at 60 Hz it cancelled jumps on the next step |
| 2026-12-19 | Stairs use an invisible ramp collider; visible steps have no collision | Controller step-up fails at small timesteps; ramps also feel smoother (standard practice) |
| 2026-12-19 | Gameplay on a 60 Hz fixed tick, max 5 ticks/frame; physics stepped manually | Exact, frame-rate-independent timing for combat (#1) |
| 2026-12-22 | Hero drawn between the last two ticks (`renderInterpolated`) | Uneven motion on screens faster than 60 Hz |
| 2026-12-22 | Unit tests run before every deploy | A push with failing tests used to go live |
| 2026-12-22 | Gameplay reads presses per tick (`wasPressedThisTick`), menus per frame (`wasPressed`) | Fast screens draw frames with no tick; a press there would be lost (#3) |
| 2026-12-22 | Stance rules live in `src/hero/combatInput.ts`, with no engine code; the hero reports them through `onCombatIntent` | Blade, blaster and powers react to what the player meant, not to buttons (#3) |
| 2026-12-22 | One camera with a single 0-1 `aimBlend`, not two cameras | Everything moves together and can reverse mid-way (#3) |
| 2026-12-22 | Babylon's `preventDefaultOnPointerDown/Up` turned off | It cancelled our mouse clicks whenever the mouse wasn't captured (#3) |
| 2026-12-23 | Collision layers: fighters collide with the world, not with each other | Dodging through enemies works and nobody gets stuck; enemies keep apart by steering |
| 2026-12-23 | Single-file build unpacks Havok's .wasm itself instead of fetching a data URL | Claude artifacts block such fetches, so the preview was a black page from M0 until this fix |
| 2026-12-23 | Pathfinding on a 3 m grid built from the level when it loads (`src/enemies/nav.ts`) | Steering alone left Rushers stuck behind walls and off the bridge; works for new levels without extra work (~1 ms per search, 3 per second per walker) |
| 2026-12-23 | Bolts and blade use plain geometry against enemies, Havok rays against the world | Exact, testable, and fast bolts can't skip through a target |
| 2026-12-23 | Hit-stop skips whole ticks and keeps button presses | Freezes everything together and loses no input |
| 2026-12-23 | `scripts/combat-test.py` drives the real frame code without drawing | Exact timing checks on a machine with no graphics card |
| 2026-12-24 | Touch is another input source in the same build, not a separate mobile version | One game to maintain; gameplay code never knows |
| 2026-12-24 | Touch gets aim help (AIM turns to the nearest enemy, slower look on an enemy); mouse doesn't | A thumb is far less precise than a mouse |
| 2026-12-24 | Two bodies on one skeleton + looks as data, instead of one model per person | A whole town for 3.4 MB, any outfit is a few colors, and new people need no artist |
| 2026-12-24 | Clothes are computed from the body (offset, smoothed, straight hem) | They follow the bones, so every animation works without extra modeling |
| 2026-12-24 | The save carries a version number and is checked field by field | Old or broken saves must never lock anyone out |
| 2026-12-24 | Shadows only in a 52 m square around the hero | One picture of the whole town would be too coarse |
| 2026-12-24 | Title, planet and test range are chosen when the page loads | Simplest thing that works with one planet |
| 2026-12-24 | The hero's look is computed from upgrades and morals, never saved | One source of truth: a refund or an old save can't leave a wrong body behind |
| 2026-12-24 | A new look repaints and reshapes the body once (~50 ms here), nothing per frame | Changes are rare; frames are not |
| 2026-12-24 | All places share one world, 600 m apart. Built on first visit, switched off when you leave | No loading and unloading to get wrong, and a place stays as you left it. Costs memory per place: fine for a handful |
| 2026-12-24 | The save got new fields, but no new version | A missing field gets its starting value; old saves simply start the second quest |
| 2026-12-24 | The small games are flat screens over a paused world | Works the same with keys, mouse and fingers, and can't break the 3D game |
| 2026-12-24 | A bounty is an ordinary robot with multipliers for size, speed, health and damage | A new opponent is one line of data |
| 2026-12-26 | Face muscles are added up by the processor, not blended as morph targets by the graphics card | 23 shapes for 20 people would be about 100 MB of mostly empty data. Only 1,500 corners of a head move, everybody shares 350 KB, and changing someone's body needs no special case. About 0.3 ms per close face here |
| 2026-12-26 | Posture is a layer of angles on top of the recorded clips, for townspeople and the hero alike | No clip had to change, and in a fight the layer fades out, so fight timing is untouched |
| 2026-12-26 | The voice follows the mouth's plan instead of the letters appearing on screen | Letters appear at 55 a second, nobody talks that fast. Text speed stays; the voice now lasts as long as the sentence would |
| 2026-12-26 | The painted look is two steps on the finished picture, attached only while you're on that planet | No second set of materials, and everything new is painted automatically. The picture is drawn at 60 to 75% size underneath, which saves more work than the paint costs |
| 2026-12-26 | The hero's portrait is one body that gets restyled, never thrown away and made again | Clothes share materials with everyone. Disposing of a person can undress others |
| 2026-12-26 | The conversation camera checks whether something hides the face and changes shoulders | Closer shots made signs and posts a problem |
| 2026-12-26 | The ship's rooms use light maps: Blender calculates the light once, the game multiplies it on | Light that bounces is what makes a room look real, and no phone can calculate it live. Costs about 10 MB for each condition, and a new calculation (15 minutes) when a wall moves |
| 2026-12-26 | On light-mapped surfaces, 62% of the light counts as coming from the sun, the rest from everywhere. Together they're always the same. Mirror pictures give no soft light of their own, and floors are painted rather than polished | So people still throw a shadow, without lighting anything twice. Reflections don't know about people |
| 2026-12-26 | The curtain waits for the ship's rooms, 15 seconds at most; on a planet the browser fetches them ahead of time | You never see a ship without walls, and nobody is stuck behind a slow connection |
| 2026-12-28 | Pictures the game paints itself are a `PaintedTexture` (`src/look/painted.ts`), never a plain `DynamicTexture` | When the graphics card resets, browsers wipe ordinary canvases, so signs and clothes turned black (#55). An offscreen canvas kept in ordinary memory survives. `reset-test.py` proves it with a real crash |
| 2026-12-28 | After a reset the ship's rooms are fetched again; the sky mirror is put on Babylon's rebuild list by hand | Babylon 9 forgets raw cube textures, and rebuilds HDR ones in the wrong format |
| 2026-12-28 | An armed power changes what the attack button means, and `CombatInput` decides that | One place knows what a click is for. The click that casts is "spent" until the button is let go, so it can't also swing or shoot |
| 2026-12-28 | The whirlpool is a cloth with a ray under every corner: 281 rays for the outline (only when it moves), 433 once when it opens (1.2 ms) | It follows stairs and stops at ledges. Patches that would hang down a wall like a curtain are left out. A flat disc would float or sink in |
| 2026-12-28 | The interns share the hero's skeleton instead of having their own | Same pose at the same moment for free: no second set of animations, nothing to keep in step. The price: they can't be a beat late |
| 2026-12-28 | `enemy.lastSwingHit` has one place per attacker | With a single number, two people hitting the same robot would each hit it again on every tick |
| 2026-12-28 | A new action whose default key is already taken in an older save gets a spare key | Otherwise a player who uses V for something else would buy the power and have no way to call it |
| 2027-01-01 | A controller presses the same actions as keys (`core/pad.ts`, no browser inside, tested) and clicks the same HTML buttons (`ui/padControls.ts`) | No screen or system had to learn what a controller is |
| 2027-01-01 | Text size is CSS `zoom` on boxes of text, never on things that follow a spot in the world | Zoom would also move those |
| 2027-01-01 | The speed report counts frames in buckets and shows the slowest 1 in 100 | An average hides the hitches you feel |

## Known technical debt

- Touch controls were only tested in an emulated phone (Chrome). Real frame rate and iOS Safari are unchecked.
- Controller step-up (`maxStepHeight`) is unreliable at 60 Hz; use ramp colliders for stairs and avoid small ledges in level design until solved.
- Single-file build is ~15 MB (physics and people inlined as base64); fine for now.
- Going back to the title reloads the page. Places are never unloaded: from about six planets on, unload the ones you left long ago.
- Pathfinding ignores crates (enemies push through them) and never drops off ledges: enemies always walk back down the ramp.
- Sparks and bolts are created and thrown away each time. Reuse them if big fights stutter.
