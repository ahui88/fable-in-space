# Fable in Space: studio guide for Claude sessions

A cheeky, satirical third-person 3D space action RPG inspired by Fable, built in the browser with **Babylon.js 9 + Havok + TypeScript + Vite**. It's a hobby project, built in weekend bursts. The live build is at https://ahui88.github.io/fable-in-space/ and deploys on every push to `main`.

## Who's who

**Anthony is Creative Director and Executive Producer.** He sets the vision and has the final say on every decision. He is also learning game development, so explain the *why*.

Claude works as a small studio of specialist roles, defined in `.claude/agents/`:

| Role | Owns | Use when |
|---|---|---|
| `producer` | Milestones, GitHub issues, scope, `DEVLOG.md` | Planning, scope questions, session retro |
| `lead-game-designer` | `docs/design/combat-systems-spec.md`, balance, tuning intent | Before building any gameplay system |
| `gameplay-engineer` | `src/`, `docs/tech/technical-design.md`, build/deploy | Implementing approved specs, code review |
| `technical-artist` | `docs/art/art-bible.md`, `CREDITS.md`, modular hero, VFX | Anything visual or any new asset |
| `narrative-designer` | `docs/narrative/story-bible.md`, all player-facing words | Story, quests, dialogue, factions |
| `qa-playtest-lead` | `docs/qa/test-plan.md`, `scripts/smoke-test.py`, bug reports | Before closing any issue |

Audio Designer and Level Designer join around Milestone 3.

**Keep process light.** The main session plays these roles itself, following the role's file. Launch a separate agent only for the **QA pass on a finished feature**, where fresh eyes matter, or when Anthony asks for one.

## The pipeline (every GitHub issue)

1. **Spec**: the Lead Game Designer (or the owning role) writes or updates the spec section.
2. **Approve**: Anthony signs off. Present open questions with options and a recommendation.
3. **Build**: first ask Anthony which learning mode he wants for this task (see below), then build it that way.
4. **QA pass**: a separate QA & Playtest Lead agent tests against "Done when" and updates `docs/qa/test-plan.md`.
5. **Playtest**: Anthony plays the live link and gives feel feedback.
6. **Retro**: the Producer adds a DEVLOG entry and closes the issue.

Small changes (a tuning tweak, a typo, a one-line fix) can skip straight from request to build.

## Learning modes: Anthony chooses at the start of every task

**No task has a mode in advance.** Before starting the build step of any issue, ask Anthony which mode he wants (as a question with these three options), then add the matching label to the issue:

- **Watch** (`mode: walk-me-through`): Claude builds it while Anthony watches, explaining the key concepts in plain English.
- **Code with guidance** (`mode: code-it`): Anthony writes it. Provide a skeleton, tests or a checklist, and hints. Do **not** write the solution unless he asks to switch.
- **Just build it** (`mode: skip`): Claude builds it quietly.

Every mode question also shows:
- **Difficulty** of coding it himself, rated for Anthony's background (strong in SQL, R, Excel and analytics; new to TypeScript and game development): ★☆☆ easy · ★★☆ medium · ★★★ hard, plus the main new concepts involved.
- **Estimated time** for each mode: Watch (Anthony's time to follow along and playtest), Code with guidance (his hands-on time, including learning), Just build it (his time to playtest).

Anthony can switch modes mid-task. Small changes that skip the pipeline don't need the question.

## Where things are

- **Game Design Document**: `docs/game-design-document.md`. The single overview: vision, pillars, decisions, roadmap. Discipline docs in `docs/` hold the detail.
- `docs/design/`, `docs/tech/`, `docs/art/`, `docs/narrative/`, `docs/qa/`: each discipline's living doc.
- `src/config/tuning.ts`: movement and camera feel. `src/config/combatData.ts`: weapons, enemies, waves, XP. `src/config/upgradeData.ts`: upgrades and what they cost. `src/config/heroAnimData.ts`: which moment of which clip fits which moment of a move.
- `src/config/storyData.ts`: the first quest, every line and choice. `casinoData.ts`: the second quest and the house rules. `workData.ts`: jobs, shops, rumors. `crewData.ts`: Nan, the dog, who can move in. `loveData.ts`: the four you can court, with every question and present. `fameData.ts`: statues and billboards. `flightData.ts`: space combat, ship parts, radio lines. `officeData.ts`: the final chapter, the endings and the epilogue. `paintData.ts`: the painted planet.
- `src/world/`: the places (`miningTown.ts`, `casino.ts`, `headOffice.ts`, `paintedPlanet.ts`, `shipInterior.ts`); `place.ts` explains how they work. The ship has its own kit and furniture (`shipKit.ts`, `shipFurniture.ts`); its walls, floors and cockpit are modeled and lit beforehand in `scripts/ship-interior/` (loaded by `bakedShip.ts`, positions in `shipPlan.ts`, three conditions by upgrades); what sleeping, eating and training do is in `src/config/homeData.ts`. `src/config/looks.ts`: what everyone looks like (also how to add people, from a photo too: see the art bible; never commit the photo).
- Faces: `src/config/faceData.ts` (muscles, feelings, blinks, who is how expressive), `src/config/feelingData.ts` (**every new line of dialogue gets an entry**: how it is meant). `src/people/performer.ts` puts them together. Look at them in `faces.html`. Muscles: `scripts/build-faces.py`.
- `src/look/`: materials, skies, light and how good and evil change the view (numbers in `src/config/viewData.ts`). New shapes get their color and surface with `tint()` or the level kit; never make a plain `StandardMaterial` for something solid. A picture the game paints itself (a sign, a label) is a `PaintedTexture` (`painted.ts`), or it turns black when the graphics card resets.
- `src/enemies/enemyPose.ts`: how the robots move. `scripts/build-enemies.py`: their models (needs `pip install bpy`). `scripts/build-ship.py` (the ship), `build-surfaces.py` (surfaces), `build-suit.py` (the hero's suit). `scripts/sword/` (the sword; how it folds: `src/hero/swordFold.ts`). `scripts/guns/` (the five blasters; numbers, looks and how you get them: `src/config/gunData.ts`, balance kept by `src/combat/guns.test.ts`).
- Gravity Well: numbers in `combatData.ts`, math in `src/combat/whirl.ts`, look in `src/fx/drain.ts`.
- Game controller: buttons, names and vibration in `src/config/padData.ts`, logic in `src/core/pad.ts`, menus in `src/ui/padControls.ts`. How fast it runs: `src/core/speedLog.ts` (Settings, "Speed report").
- Delegation (the interns): numbers and words in `src/config/internData.ts`, rules in `src/combat/interns.ts`, look in `src/hero/internView.ts`.
- Lifelike Head Office: `src/real/campus.ts`, `scripts/campus/`. Lifelike space: `src/real/space.ts`, `src/config/spaceData.ts`, `scripts/planets/`, `scripts/build-stationery.py`. All decisions: `docs/art/realism-preview.md`.
- Big moments (entrances, last blows, endings): `src/story/cinema.ts`, `src/config/cinemaData.ts`.
- Sound: `src/fx/music.ts` (scores in layers, `src/config/musicData.ts`), `src/fx/soundSheet.ts` (effects from one file), `src/config/ambienceData.ts` (places, floors). Everything is made in `scripts/sounds/`. `src/fx/synth.ts` and the recipes in `sounds.ts` only play when a recording is missing.
- `DEVLOG.md`: session log. `CREDITS.md`: asset licenses.

## Design pillars (priority order; cut from the bottom)

1. Satisfying combat
2. Choices reshape you (morality + factions)
3. Hero arc (aging + renown)
4. Living world & NPCs

## Commands

```bash
npm run dev          # local dev server with hot reload
npm run typecheck    # TypeScript check
npm test             # unit tests (also run before every deploy)
npm run build        # production build (dist/)
npm run build:single # one shareable HTML file (dist-single/)
# Browser tests, after `npm run preview`: smoke-test (movement), combat-input-test (mouse and keys), combat-test (the fight), story-test (first quest, all endings), ship-test (ship, casino quest, crew), work-test (jobs, shops, small games), love-test (courting, marriage, statues), flight-test (space combat, workbench), final-test (the last chapter, all four endings), full-test (one whole game), look-test (good and evil change the view), playtest-test (the `?playtest` panel), touch-test (phones), face-test (everybody's face, eyes and speech), paint-test (the painted planet), home-test (both floors of the ship and everything to do there), reset-test (the graphics card resets while you play), campus-test (lifelike Head Office), moments-test (entrances, last blows, endings, recorded sound), pad-test (game controller, text size, warning signs, speed report), robots-test (the lifelike enemies), trick-test (the six bounties with a trick)
python3 scripts/combat-test.py http://localhost:4173/ /tmp/shots
```

## Rules for every session

- Read the relevant spec and role file before working. Record decisions in the owning doc with a date.
- Import Babylon only via `src/core/babylon.ts` (models and animation: `src/core/babylonModels.ts`). Input only via the action layer. Tuning lives in data.
- Run `npm run typecheck`, `npm test` and `npm run build` before committing. A failing test blocks the deploy.
- Anthony works both in VS Code and on claude.ai. Pull before starting, push when done.
- GitHub: use `gh api repos/ahui88/fable-in-space/...` (REST). `gh issue` / `gh pr` use GraphQL, which is blocked in Claude sessions.
- Every new third-party asset gets a `CREDITS.md` entry in the same commit.
