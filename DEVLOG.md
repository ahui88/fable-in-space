# Dev log

Newest entries at the top. A few lines per session: what got built, what you learned, what's next.

---

## 2026-12-22 — Issue #3: combat input + aim mode (IN PROGRESS, awaiting playtest)

**Status:** built on branch `issue-3-aim-mode`, not merged to `main`. Anthony has not signed off on the feel yet.

**Built** (mode: Watch)
- Hold right click to aim: camera zooms over the shoulder, crosshair becomes a ring, hero strafes at 3 m/s facing the crosshair, sprint is cancelled.
- Left click: tap = light blade, hold 0.35 s and release = heavy, while aiming = blaster. Q = Gravity Well. For now each one only shows a text label.
- Stance and attack logic is in `src/combat/combatControls.ts` with 8 tests. All numbers are in `src/config/tuning.ts`.
- Babylon's own mouse handling is switched off (`scene.detachControl()` in `main.ts`), because it stopped mouse-button events from reaching the game.

**Left for later:** the 0.15 s attack buffer comes with the blade (#4); the crosshair turning red over enemies needs enemies (#8).

**Next:** Anthony playtests zoom, aim speed and heavy timing. If happy: merge to `main`, close #3, then start #4 (energy blade; spec approved). Ask for the learning mode first.

---

## 2026-12-20 — Issue #2: coyote time + jump buffering

**Built** (mode: Watch)
- Jumps still work 0.1 s after leaving a ledge, and a jump pressed up to 0.1 s before landing fires on landing. Both are tunable in `src/config/tuning.ts`; 0 turns them off.
- The logic lives in `src/hero/jumpAssist.ts` with 8 tests. Anthony playtested it: happy with the feel.

**Learned (concepts)**
- *Coyote time and jump buffer:* two small countdown timers that forgive slightly late or early presses.
- *Keep rules separate from physics:* a small piece with no engine code is easy to read and test.

**Next:** issue #3 (combat input + aim mode); the spec is already approved.

---

## 2026-12-20 — Issue #1: fixed-tick game loop

**Built**
- Gameplay now runs in identical 1/60 s ticks, whatever the frame rate (`src/core/gameLoop.ts`). Anthony wrote the input check and the deposit step; Claude wrote the rest with explanations (switched from Code with guidance to Watch).
- All 11 loop tests pass. Anthony playtested it locally: good.
- Development moved from Claude on the web to VS Code, and the Game Design Document moved into `docs/`.

**Learned (concepts)**
- *Accumulator:* treat time like a bank balance. Frames deposit, ticks withdraw, and the remainder carries over.
- *Spiral of death:* after a freeze, drop the backlog instead of catching up.
- *`this`:* values stored on the object last between frames; local values don't.

**Deferred:** smoothing the hero between ticks (`renderInterpolated` in `src/hero/hero.ts`), mainly useful on screens faster than 60 Hz.

**Next:** issue #2 (coyote time + jump buffering).

---

## 2026-12-18 — Studio setup + M1 planning

**Built**
- Jump raised from ~1.0 m to ~1.45 m after playtest; speeds and camera confirmed good.
- Repo on GitHub with auto-deploy to https://ahui88.github.io/fable-in-space/.
- M1 broken into 11 GitHub issues (#1–#11), each tagged with a learning mode and a discipline area.
- Studio structure: six Claude specialist roles in `.claude/agents/`, a `CLAUDE.md` guide with the feature pipeline, and a living doc per discipline in `docs/`.
- Smoke test moved into the repo as `scripts/smoke-test.py`.

**Decided**
- Controls: LMB blade, hold RMB to aim + LMB to fire. First power: Gravity Well, on cooldowns. First enemies: Rusher bot + Hover drone.

**Next:** issue #1 (fixed-tick loop). Pipeline step 1 is a spec from the Lead Game Designer for the combat issues.

---

## 2026-12-18 — Milestone 0: setup + test range

**Built**
- Project scaffold: Vite + TypeScript + Babylon.js 9 + Havok physics.
- Capsule hero driven by Havok's character controller: walk, sprint, jump, climbs stairs (≤0.45 m steps) and ramps, pushes crates.
- Over-the-shoulder chase camera with mouse look and wall collision (it slides in front of walls instead of clipping through them).
- Input "action" layer, so gamepad support later is a drop-in.
- Gray-box test range on an alien moon: stairs, ramp, bridge, tall wall, cover, pushable crates, beacons, starfield + ringed planet.
- `src/config/tuning.ts` holds every feel number.
- Tree-shaken Babylon imports (bundle 7.4 MB → 1.5 MB).
- GitHub Pages deploy workflow; single-file build for easy sharing.

**Learned (concepts)**
- *Gray-boxing:* test how it plays with plain shapes before making art.
- *Physics body vs. visual:* the hero is an invisible capsule; the meshes just follow it. Swapping in a real character model later won't touch movement code.
- *Character controller:* a special physics body that handles slopes and stairs and doesn't tip over like a normal rigid body.
- *Actions, not keys:* game code asks "is the player jumping?", not "is Space pressed?".

**Known gaps / deferred**
- Fixed-tick simulation (GDD principle #5) is deferred to M1; physics currently steps with a clamped frame time. It matters once combat timing needs to be exact.
- Hero visual is a placeholder capsule; real model + animations come in M2.

**Next: Milestone 1, hero & combat gray box**
Blade combo, free-aim blaster, one psionic power, two dumb enemy types, health, hit feedback.

**Try it yourself (Code it, ~15 min):** open `src/config/tuning.ts` and tune `walkSpeed`, `jumpSpeed`, `gravity` and `camera.distance` until movement feels right to you. Note your favorite values here.
