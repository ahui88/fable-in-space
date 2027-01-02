# Lifelike robots

Machines in real clothes, cyberpunk (Anthony, 2026-12-30). Models for the lifelike version; the game's own are in `scripts/build-enemies.py`.

- `neon.py`: the four robots as they are in the game. Based on `designs.py`, the three styles we chose from (A old office machines, B real clothes, C this year's model).
- `rk.py`: joints (the same as `build-enemies.py`, so the game's poses fit), posing, clothes, studio. `gk.py`: shapes and worn paint, from `scripts/guns/kit.py`.
- **For the game:** `python3 game.py <rusher|drone|shield|boss> <size>`, then `python3 bare.py ../../src/assets/real/`. 1024 for all, 2048 for the boss. 5 to 20 minutes each, no graphics card needed. Add `shapes` for only the shapes or `color` for only the colors: seconds to a minute.
- **For pictures:** `scene.py line N 24`, `scene.py street N 24 bg1` (needs a picture of the street and its camera), `boards.py`.
- Paths point to `/home/claude/robot-lab`: copy this folder there. Clothes come from the Rocketbox people (MIT).
