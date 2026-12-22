# Test plan

**Owner:** QA & Playtest Lead

## How to run the automated smoke test

```bash
npm run build && npm run preview          # serves on http://localhost:4173
python3 scripts/smoke-test.py http://localhost:4173/ /tmp/shots
```

Needs Python Playwright and Chrome. It loads the game in a headless browser, simulates input, prints the hero's position and state at each step, and saves screenshots to the output folder. The cloud workspace has no GPU (~6 fps), so it checks behavior, not feel.

## Regression checks (run before closing any issue)

| Area | Check | Expected | Last pass |
|---|---|---|---|
| Boot | Page loads, "Click to play" shows, no console errors | | 2026-12-22 |
| Walk | Hold W | ~5 m/s, grounded | 2026-12-22 |
| Sprint | Shift + W | ~9 m/s | 2026-12-22 |
| Jump | Space | Airborne, lands grounded, ~1.45 m peak | 2026-12-22 (airborne at 1.27 m mid-jump, lands; exact peak not measured) |
| Stairs | Walk up the stairs (hidden ramp) | Climbs without jumping | 2026-12-22 |
| Ramp | Walk up the ~17.5° ramp | Climbs smoothly | 2026-12-22 |
| Camera vs wall | Back toward the tall wall | Camera stays in front of it | 2026-12-22 |
| Physics | Walk into crates | Crates get pushed | 2026-12-22 |
| Mouse look | Click, then move mouse | Camera turns; Esc releases | 2026-12-18 |
| Builds | `typecheck`, `build`, `build:single` | All succeed | 2026-12-18 |
| Unit tests | `npm test` | 19 pass (loop 11, jump assist 8) | 2026-12-22 |
| Smooth motion | Simulated 144 Hz walk at 5 m/s | Even 3.5 cm per frame | 2026-12-22 |

## Feature test sections

_Add a section per M1 issue as each is built: its "Done when" checks, edge cases, and playtest prompts for Anthony._

## Known issues

- Single-file build is ~7.6 MB, so it takes a few seconds to load.
