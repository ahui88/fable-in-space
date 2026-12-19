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
| Boot | Page loads, "Click to play" shows, no console errors | | 2026-12-18 |
| Walk | Hold W | ~5 m/s, grounded | 2026-12-18 |
| Sprint | Shift + W | ~9 m/s | 2026-12-18 |
| Jump | Space | Airborne, lands grounded, ~1.45 m peak | height re-check after 2026-12-18 change |
| Stairs | Walk up 0.3 m steps | Climbs without jumping | 2026-12-18 |
| Ramp | Walk up the ~17.5° ramp | Climbs smoothly | 2026-12-18 |
| Camera vs wall | Back toward the tall wall | Camera stays in front of it | 2026-12-18 |
| Physics | Walk into crates | Crates get pushed | 2026-12-18 |
| Mouse look | Click, then move mouse | Camera turns; Esc releases | 2026-12-18 |
| Builds | `typecheck`, `build`, `build:single` | All succeed | 2026-12-18 |

## Feature test sections

_Add a section per M1 issue as each is built: its "Done when" checks, edge cases, and playtest prompts for Anthony._

## Known issues

- Single-file build is ~7.6 MB, so it takes a few seconds to load.
