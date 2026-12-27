# The ship from inside

Models, surfaces and light for the inside of the Second Notice, in three conditions (1 junker, 2 patched up, 3 flagship). The results live in `src/assets/ship/`.

```bash
pip install bpy numpy opencv-python-headless cairocffi pyoidn
cd scripts/ship-interior && mkdir -p out
python3 tex.py                  # surfaces -> tex/ (a minute)
python3 light.py 1 look 14      # four quick pictures in /tmp/t, to check shapes (two minutes)
python3 light.py 1 bake 24      # the light, slow: about a quarter of an hour on two cores
python3 light.py 1 mirrors 64   # what polished things reflect
python3 pack.py 1               # cleans, shrinks, and writes to src/assets/ship/
```

| File | What it is |
|---|---|
| `geo.py` | Tools: outlines pushed along a curve, tubes, cushions, frames. Also the cockpit's curve; `src/world/shipPlan.ts` has the same numbers for what you bump into |
| `cockpit.py` | The cockpit |
| `rooms.py` | Hold, home, lounge, stairs, balcony |
| `tex.py` | Surfaces, drawn as heights first |
| `light.py` | Builds it all in Blender and calculates the light |
| `clean.py` | Takes the noise out of the light |
| `pack.py` | Makes the files small, and sets how bright and how warm each condition is |
| `furniture.json` | The furniture as the game builds it, because it blocks light. After moving furniture, save it again and calculate the light again, or old shadows stay behind |

**Saving the furniture again:** `python3 save-furniture.py http://localhost:5173/` while `npm run dev` runs.
