# Test plan

**Owner:** QA & Playtest Lead

## How to run the automated tests

```bash
npm test                                  # unit tests, no browser
npm run build && npm run preview          # serves on http://localhost:4173
python3 scripts/smoke-test.py http://localhost:4173/ /tmp/shots         # boots, moves, jumps, takes pictures
python3 scripts/combat-input-test.py http://localhost:4173/ /tmp/shots  # stances, buttons, mouse capture (26 checks)
python3 scripts/combat-test.py http://localhost:4173/ /tmp/shots        # the whole fight, exact timing (45 checks)
```

The three browser scripts need Python Playwright and Chrome. The cloud workspace has no GPU (~6 fps), so they check behavior, not feel. `combat-test.py` stops the drawing and steps the game itself, so its timing is exact.

**Before updating the Claude preview artifact:** open `dist-single/index.html` in the artifact viewer check, not just as a local file. The viewer has stricter rules; a local check missed a black page (fixed 2026-12-23).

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
| Unit tests | `npm test` | 69 pass | 2026-12-23 |
| Smooth motion | Simulated 144 Hz walk at 5 m/s | Even 3.5 cm per frame | 2026-12-22 |

## Feature test sections

_Add a section per M1 issue as each is built: its "Done when" checks, edge cases, and playtest prompts for Anthony._

### #3 Combat input & aim mode · 2026-12-22 · **Pass** (4 bugs found by QA, all fixed and rechecked the same day)

Automated check: `python3 scripts/combat-input-test.py <URL> <screenshot folder>` (all pass). The rest came from one-off scripts that ran the game's real frame code at simulated frame rates.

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

### Milestone 1 combat (#4-#12, #14) · 2026-12-23 · **Pass, after fixing 12 bugs QA found**

One-off scripts stepped the real game code: random button mashing, simple bots, and set-up edge cases.

| Check | Result |
|---|---|
| 80 random-input runs (60 simulated min) in the open, and at the wall, stairs, ramp, bridge and crates | Nobody pushed through a wall or floor, no broken positions, never stuck; the hero could always move afterwards |
| Same inputs at 20, 30, 60 and 144 Hz; one 10 s hitch | Identical roll, jump and damage; a hitch runs at most 5 ticks |
| Gravity Well on the wall, platform, bridge, at your feet; two overlapping | Opens in free space, damages once per pop, blocked by walls since the fix |
| Knocked out in mid-air, past the edge, with a well open; F while down; falling off mid-wave | Always recovers. Falling off is a free trip back to the pad; the wave goes on |
| 17 simulated minutes of waves | No leftover objects, tick time steady at ~0.25 ms |
| HUD at 1920x1080, 1280x720, 800x600 | Clean (the title is hidden on narrow screens since the fix) |

**Waves won out of 6 tries, and average damage taken** (bots, starting at full health)

| Bot | W1 | W2 | W3 | W4 | W5 | W6 |
|---|---|---|---|---|---|---|
| Mash the blade | 6 (30) | 6 (45) | 6 (38) | 5 (67) | 3 (89) | 0 |
| Heavy only | 6 (30) | 6 (45) | 6 (38) | 4 (89) | 0 | 0 |
| Blade + dodge | 6 (0) | 6 (15) | 6 (0) | 6 (27) | 6 (41) | 6 (62) |
| Blade + dodge + Gravity Well | 6 (2) | 6 (0) | 6 (0) | 6 (0) | 6 (0) | 6 (10) |
| Blaster, standing still | 6 (58) | 0 | 6 (90) | 0 | 0 | 0 |
| Blaster, sprinting away to cool down | 6 (0) | 6 (0) | 6 (0) | 6 (8) | 6 (0) | 6 (0) |
| Blaster from the bridge | 6 (62) | 0 | 6 (60) | 0 | 0 | 0 |
| Blaster on stacked crates | 6 (5) | 6 (45) | 6 (59) | 0 | 0 | 0 |

Measured after the fixes below. Before them, the bridge and the crates won every wave almost unhurt. Sprinting away and shooting is still the safest way to win, but the slowest (36 s for wave 6, against 15 s with blade, dodge and well).

**Bugs found by QA, all fixed the same day** (rechecked by the builder with `combat-test.py`, not by a second QA pass)

1. **High (#14, #7):** A drone caught by a Gravity Well on the exact tick it fires shoots on every tick until the well ends: 58-76 bolts, which knocked out a standing hero. Rare: 1 tick in each ~2.6 s firing cycle.
2. **High (#8):** Rushers never reach a hero on the bridge (0 hits in 90 s, 6 of 6 tries). They leave the ramp two thirds of the way up, fall and start over.
3. **High (#8, #14):** Enemies that appear more than 30 m (Rusher) or 35 m (drone) away never wake up. Start a wave beside the stairs or on a platform and some or all of them just stand there.
4. **Medium (#8):** Rushers get stuck behind the tall wall (6 of 6 after 40 s) and against the side of the ramp.
5. **Medium:** Esc doesn't pause. The fight goes on behind "Click to play" and knocks you out.
6. **Medium (#4):** Tapping aim cancels a swing's recovery: 41 damage/s against the combo's 24-27, with perfect timing. The spec gives this only to the dodge.
7. **Medium (#8):** Rushers can't touch a hero on two stacked crates or on a beacon.
8. **Low (#12):** Jump and dodge pressed together just before landing give a roll 1.5 m up in the air.
9. **Low:** Q pressed during a roll, and jump pressed during a swing, are forgotten.
10. **Low (#10):** Blaster bolts flicker back and forth during a freeze.
11. **Low (level):** The stairs have no sides, so you can walk into them and hide.
12. **Low (#7, #10):** Any later hit replaces a knockback: one blaster bolt cuts a big push from 1.35 m to 0.5 m.

**Not verified:** feel, sound, real Left Alt / Alt+Space on Windows, frame rate with 9 enemies on a real graphics card, Firefox.

**Playtest prompts**

- Fight wave 4 with blade and dodge only. Is the Rusher's warning readable when two attack at once?
- Press dodge right after a swing, and while holding for a heavy. Does it feel ignored?
- Throw a Gravity Well into three or more enemies, then use the heavy as it pops. Is that the best moment in the game?
- Try to win wave 3 with the blaster only, on open ground. Hard but fair, or hopeless?
- Left Alt, then Space, quickly. Does Windows open a menu?

## Known issues

- Single-file build is ~7.6 MB, so it takes a few seconds to load.
