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
| Unit tests | `npm test` | 32 pass | 2026-12-22 |
| Smooth motion | Simulated 144 Hz walk at 5 m/s | Even 3.5 cm per frame | 2026-12-22 |

## Feature test sections

_Add a section per M1 issue as each is built: its "Done when" checks, edge cases, and playtest prompts for Anthony._

### #3 Combat input & aim mode · 2026-12-22 · **Pass** (4 bugs found by QA, all fixed and rechecked the same day)

Automated check: `python3 scripts/combat-input-test.py <URL> <screenshot folder>` (23 checks, all pass). The rest came from one-off scripts that ran the game's real frame code at simulated frame rates.

| Check | Result |
|---|---|
| Presses at simulated 30, 60, 75, 144 and 240 Hz | 100 of 100 taps and 20 of 20 jumps at each rate, none doubled |
| Aim blend in / out | 0.12–0.13 s / 0.15–0.17 s |
| Heavy while holding | Once per hold, about 0.2 s after the press |
| Left + right button in both orders, rapid aim toggling | Correct stance; no zoom jump |
| Sprint held through aim and out | Slows to 3 m/s, returns to 9 m/s |
| Aim mid-air, land, respawn while aiming | Stance kept; no stuck state |
| Lose focus while holding buttons (simulated) | Everything released |
| Camera against the wall, both stances | Never inside the wall; the hero no longer covers the crosshair |
| Click soon after Esc (real Chrome window) | Failed at first (bug 1); passes since the fix |

**Bugs found and fixed**

1. **Medium:** Click within about a second of Esc and Chrome refuses the mouse. The game treats that as "capture unavailable", so the next click swings the blade as well as capturing. The spec says a resuming click never attacks.
2. **Medium, fix before #5:** Aim with your back to a wall and the camera is pulled into the hero, who covers the crosshair. The wall logic is older than #3, but aiming makes it matter.
3. **Low:** If a shot and the release of aim land in the same tick, the blade swings instead of the blaster firing.
4. **Low:** Aiming out of a sprint, the zoom takes about 0.5 s to settle fully because the sprint view fades separately.

**Not verified:** feel on real hardware, Firefox (its Shift + right-click may open the browser menu during sprint-to-aim), real Alt+Tab.

**Playtest prompts**

- Sprint, then aim without letting go of Shift. Does the switch feel instant?
- Tap and hold left click. Do taps ever turn into heavies?
- Is the 0.7× aim mouse speed too slow, or about right?
- Sprint-jump, then aim in the air. Is the mid-air slowdown welcome?
- Stand with your back to the tall wall and aim. Is the over-the-shoulder view clear enough?

## Known issues

- Single-file build is ~7.6 MB, so it takes a few seconds to load.
