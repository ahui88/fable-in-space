# Realism preview (branch `realism-preview`, not in the live game)

2026-12-27. Anthony: "Changing time of day. What would it look like to get the hyper realism, I need a full build preview but not necessarily live in game yet. Just build it."

**Status: a preview to judge, not approved for `main`.** The whole game plays with it. Key **B** switches between today's look and this one.

## What it has
- **People** (`src/real/body.ts`, `skin.ts`, `cast.ts`): the hero, 21 characters and 5 passers-by have photo-based bodies and faces from Microsoft Rocketbox (MIT). They stand, walk, run and talk with recorded movements. Rolls, jumps, swings and aiming copy today's animations, so the fight is the same.
- **Light** (`day.ts`): the town has a day of 16 minutes. The sun moves, lamps come on, the striped planet lights the night. Only the town.
- **Ground** (`townGround.ts`): ruts, stones, dry grass. Up to a few centimeters, only for the eye. Feet follow it.
- **Passers-by** (`passersby.ts`), **panel** (`panel.ts`): a clock, and the switch.

## Rebuild the people
`scripts/real-people/`: `cast.py` (who plays whom), `build.py` (Blender), `pack.mjs`, `moves.py`, `ground.py`. Publish build: `npx vite build -c vite.preview.config.ts`.

## Missing before it could go live
- Aging, scars, horns, good and evil, and bought clothes don't show on the new hero.
- Buildings, dog and robots are today's. Other places have the new people, but not the new light or ground.
- Passers-by can't be bumped into. Smiles are mild while speaking.
- About 34 MB more files. Speed on real computers not measured yet.
