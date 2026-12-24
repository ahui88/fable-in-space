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
| `src/core/input.ts` | Keys and mouse buttons → actions; mouse capture with a move-to-look fallback |
| `src/ui/touchControls.ts`, `src/core/stick.ts` | Thumbstick and buttons for phones; feeds `input.ts` like keys do. Stick maths is tested |
| `src/core/quality.ts` | Phones only: draws fewer pixels when the frame rate drops |
| `src/core/math.ts` | Small shared math helpers |
| `src/hero/combatInput.ts` | Ready/Aim stance rules: buttons → combat intentions |
| `src/core/physics.ts` | Havok boot (wasm inlined in single-file build) |
| `src/hero/hero.ts` | `PhysicsCharacterController` capsule; the animated model follows it |
| `src/hero/heroAnimator.ts`, `src/config/heroAnimData.ts` | Which clip shows, at which second (tested). The fight sets the timing; clips are stretched to fit |
| `src/hero/heroModel.ts`, `track.ts` | Loads the model, mixes clips, bends the bones. Upper and lower body can do different things |
| `src/hero/weaponView.ts` | Blade and blaster in the hand, blade trail |
| `src/hero/jumpAssist.ts` | Coyote time + jump buffer timers (no Babylon, unit-tested) |
| `src/camera/chaseCamera.ts` | Over-the-shoulder camera, raycast wall collision |
| `src/world/testLevel.ts` | Gray-box test range |
| `src/config/combatData.ts` | Every weapon, enemy, wave and XP number |
| `src/combat/*.ts` | Rules without engine code, each with unit tests: `blade`, `dodge`, `blasterHeat`, `health`, `timers`, `targeting`, `xp` |
| `src/config/upgradeData.ts`, `src/combat/upgrades.ts`, `src/ui/upgradeMenu.ts` | What XP buys, the buying rules (tested), and the menu |
| `src/combat/heroFighter.ts` | The hero's fighting half: decides which action wins, and how it changes movement |
| `src/combat/combatWorld.ts` | Enemies, bolts, wells, waves; all damage goes through `damageEnemy` |
| `src/enemies/` | `brain` (decisions, tested; every enemy has a list of attacks), `enemy` (body and steering), `nav` (pathfinding), `enemyModels` (loads the robots), `enemyPose` (how they hold themselves, tested), `enemyView` (moves the parts, eyes, health bar) |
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

## Known technical debt

- Touch controls were only tested in an emulated phone (Chrome). Real frame rate and iOS Safari are unchecked.
- Controller step-up (`maxStepHeight`) is unreliable at 60 Hz; use ramp colliders for stairs and avoid small ledges in level design until solved.
- Single-file build is ~7.6 MB (Havok wasm inlined as base64); fine for now.
- Pathfinding ignores crates (enemies push through them) and never drops off ledges: enemies always walk back down the ramp.
- Sparks and bolts are created and thrown away each time. Reuse them if big fights stutter.
