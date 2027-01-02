# Test plan

**Owner:** QA & Playtest Lead

## How to run the automated tests

```bash
npm test                                  # unit tests, no browser
npm run build && npm run preview          # serves on http://localhost:4173
python3 scripts/smoke-test.py http://localhost:4173/ /tmp/shots         # boots, moves, jumps, takes pictures
python3 scripts/combat-input-test.py http://localhost:4173/ /tmp/shots  # stances, buttons, mouse capture (26 checks)
python3 scripts/combat-test.py http://localhost:4173/ /tmp/shots        # the whole fight, exact timing (117 checks)
python3 scripts/touch-test.py http://localhost:4173/ /tmp/shots         # touch controls and the quest on phone shapes (65 checks)
python3 scripts/work-test.py http://localhost:4173/ /tmp/shots          # job boards, bounties, cargo, customs, bar, vein, shops, rumors (25 checks)
python3 scripts/love-test.py http://localhost:4173/ /tmp/shots          # courting, presents, dinners, weddings, break-ups, statues, billboards (23 checks)
python3 scripts/flight-test.py http://localhost:4173/ /tmp/shots        # company on the way, flying, paying, being towed, workbench (17 checks)
python3 scripts/final-test.py http://localhost:4173/ /tmp/shots         # the letter, Head Office, all four endings, epilogue (14 checks)
python3 scripts/full-test.py http://localhost:4173/ /tmp/shots          # one whole game in one go, from New game to the credits (9 checks)
python3 scripts/look-test.py http://localhost:4173/ /tmp/shots          # good and evil change the view, the settings for it (11 checks)
python3 scripts/reset-test.py http://localhost:4173/ /tmp/shots         # the graphics card resets while you play; crashes it for real (19 checks)
python3 scripts/playtest-test.py http://localhost:4173/ /tmp/shots      # the ?playtest panel, also on phones (20 checks)
python3 scripts/ship-test.py http://localhost:4173/ /tmp/shots          # ship, flying, casino quest with all endings, crew, dog, slots, house rules (35 checks)
python3 scripts/story-test.py http://localhost:4173/ /tmp/shots         # title, saves, settings, quest with all endings, body and wardrobe (46 checks)
```

The five browser scripts need Python Playwright and Chrome. The cloud workspace has no GPU (~6 fps), so they check behavior, not feel. `combat-test.py` stops the drawing and steps the game itself, so its timing is exact.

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
| Unit tests | `npm test` | 232 pass | 2026-12-25 |
| Smooth motion | Simulated 144 Hz walk at 5 m/s | Even 3.5 cm per frame | 2026-12-22 |

## Feature test sections

_Add a section per M1 issue as each is built: its "Done when" checks, edge cases, and playtest prompts for Anthony._

### #58 The town reacts, second pass · 2026-12-29 · **Fail, then fixed**

A second, separate QA pass on `realism-preview` (f03dae9), with the pictures packed for the graphics card. The 11 findings of the first pass hold, except that people at the gate had the fault of bug 2 in a new place.

| # | Severity | Finding | State |
|---|---|---|---|
| 1 | Major | You become feared while people watch from the gate: they switch between leaving and coming about 60 times a second | Fixed: for this fight they've made up their mind (`shun` in `nerves.ts`), unit test, checked in the real street |
| 2 | Major | The soup blaster's coil was invisible (came with the packed pictures) | Fixed: both materials share their pictures (`gunModel.ts`), picture checked |
| 3 | Minor | Passers-by walk through Marl on the way to the gate | Fixed: they steer around people with names. Three yard fights, no contact |
| 4 | Cosmetic | Hard-edged shadow patches on a neck, on Full only. Older than this change | Open: look at it on a real graphics card |
| 5 | Cosmetic | A passer-by without a head while pictures load | Fixed: a body shows up when all its pictures are there |
| 6 | Cosmetic | Passers-by overlap for a moment now and then | Open, mostly under 0.7 s |
| 7 | Found on the way | The words on three blasters read backwards, in the live game too | Fixed in the models and in `scripts/guns/kit.py` |

**Not checked:** real speed, feel, sound, phones.

### #58 The town reacts · 2026-12-29 · **Fail: 4 medium bugs open, the worst: people walk through walls**

> **Fixed after this pass** (rechecked by the builder: 18 unit tests for the rules, one of them 150 people with random trouble for a minute each; eight stepped fights in the real street with no wall, crate, robot or jump; a real graphics reset; pictures; not by a second QA pass): bugs 1 to 11, and both older ones. Bug 4: passers-by now come to the gate for fights in the yard. The hands-up pose now has the arms up, and the sign stands higher than the hero's head.

Separate QA pass on `realism-preview` (5ea5984), lifelike look, dev server. Scripts stepped the real game in 1/60 s: about 90 fights, 24 of them with working robots and a hero who runs around. No crash, no page errors, nobody stuck except bug 2. `npm run typecheck` and `npm test` (324) pass. The browser tests in `scripts/`, the smoke test too, were not run in this pass.

| Done when | Result |
|---|---|
| Flinch, run, hide, look, go on: all three moods, street and yard | **Partly.** Works in all three moods in the street and in the square (z 4 to 14), boss included. Fights in the real yard behind the gate never reach the passers-by (bug 4) |
| Nobody walks through a wall, a crate, a closed door or a robot, or gets stuck | **Fail**: walls (bug 1), crates (bug 5), hands up for good (bug 2). Doors: open every time somebody went through them |
| Two never hide in the same place | **Partly.** Never the same place on the list, but two can stand in the same spot (bug 6) |
| Back to normal after a fight, a knockout, a trip, a conversation, pausing, B, the time | **Partly**: conversation (bug 7) and changing the mood (bug 2). The rest is fine |
| The sign shows the right time, never stands in your way | Time: pass. In your way: **fail**, you run through it (bug 3) |
| Still smooth with five people running | Pass as far as this machine can tell: `town.update` takes 0.2 ms calm, 0.5 ms with everybody running, 0.4 ms cheering (median). Real smoothness needs a real graphics card |

**Bugs**

1. **Medium-high:** people indoors walk out through the wall or the window. Four ways, all of them measured, one of them (the second) also seen in a picture:
   - nobody or loved: start a new fight while somebody is on the way out of a shop (N again, a few seconds after the last robot);
   - feared, after a fight: walk into the shop up to somebody at the window (hands up), then leave;
   - the same during the fight;
   - feared: meet somebody who is on the way to the door.

   `leave()` and `flee()` in `nerves.ts` only add the way to the door if `isIndoors`, and that is only true in "hide" and "look". In "surrender", "back" and "flinch" it's false, and `leave()` has already forgotten the house.
2. **Medium:** hands stay up when you aren't feared anymore. Feared, stand in front of a passer-by, press G: still hands up after 11 s as a loved hero, and after a change from feared to loved in a fight somebody still wasn't back to normal 60 s after it. "surrender" only ends when you're 5.2 m away; it never asks for the mood.
3. **Medium:** you run through the sign. It starts to sink at 1.5 m and needs 0.9 s. When you reach it, 67% of the way up is left at 5 m/s and 81% at 9 m/s, so the board goes through your chest. It isn't solid either. About 5 m would be enough for walking, 8 m for sprinting, or make it drop much faster.
4. **Medium, design:** in the real game no fight reaches the passers-by. They notice robots within 22 m, never walk farther north than z 0.2, and the gate locks every story fight, bounty and practice fight in at z 24.2 or more. A 25 s practice fight: Bo and Marl react 99% of the time, Dot 75%, the five passers-by 0%. Only "Send in robots" (preview), shots in the street and a feared hero move them.
5. **Low-medium:** through crates. With moving robots about 1 run in 13 and 1 walk in 20 goes through a corner of a stack, for up to 0.9 s. `steer()` turns away too late, and in the last 1.2 m it ignores the stack they hide behind.
6. **Low-medium:** two people in one spot. In 4 of 24 fights with moving robots two crouched 0.24 to 0.54 m apart, for up to 14 s. Each side of a stack is worked out from where the danger is at that moment. If the robot walks 37 degrees around the stack between the first and the second person, `behind()` gives exactly the same point for both.
7. **Low-medium:** a named person crouches again after your talk. Right after a fight, talk to Tilly while she crouches: she gets up and talks. 30 s later the talk ends, and she ducks again for 4.6 s with nothing around. `FolkNerves` skips people who are talking, so their clock stands still. Hands up can come back the same way (read in the code).
8. **Low:** the hatch at (0, -24) is on the outer lane. A passer-by walked through the board. `stroll()` doesn't know about the sign.
9. **Low:** indoors people walk through each other, for up to 3 s in the store's door. Other walkers are left out while they're on a floor.
10. **Low:** late in the evening they come out, take a few steps and vanish in the middle of the street (their hour is over). Older than this issue, but hiding makes it more visible.
11. **Low:** every door sounds equally loud, also from 20 m away. Four door sounds in one fight.

**Older, found on the way, not from #58**
- After a graphics reset every lifelike person, the hero too, is black and stays black (looked at after 5 s, after 30 s and 25 s of play later). The sign, the houses and the street come back. Seen with software rendering only; try it on a real card.
- After pressing G (or any big change of good and evil) a frame costs 11 to 34 ms of extra computing for more than 20 s here, against 1 ms before: the changing colors mark every material as new, every frame. Judge the smoothness of this feature a while after pressing G.

**Fine:** the sign's time (400, 361 and 2,520 steps: 7, 6 and 42 SEC; 5.92 s: no sign), 30.5% of 1,000 later fights, up for 24 s, never rises nearer than 2.6 m in 56 tries, comes up at the right moment when you walk back from the yard within 12 s of the end, sinks for B and is gone after a trip, never after a knockout; new time and text the second time; survives a graphics reset. Knockout in all three moods: everybody calm after 14 to 19 s. Pausing while they run: they freeze and go on. B in the middle, also with people indoors: back in the street, nobody left inside. To the ship while three were indoors: back to normal. Light: nobody keeps the room's light outside, nothing twice in the lists. Five more fights leave no mesh, material, texture or node (five phones and one sign are made once). You can talk to people who crouch; faces go back to normal. Dot folds her arms. Sliding feet, walking on the spot, spinning and jumping: none found.

**Not covered:** real frame rate, feel and sound, a phone, the whole first quest played through with this build (only its yard and people), loading a save in the middle of a fight (read in the code: the page reloads, so everything starts fresh).

**Playtest questions for Anthony**
- Send in robots as a nobody, in the middle of the street. Do you notice anybody running before they're gone?
- Loved: do you look at the people cheering during the fight, or only afterwards?
- Feared: walk up and down the street for two minutes. Powerful, or a chore?
- Win a fight and run straight on. Do you read the sign before you're through it?
- Press N again right after a fight, and watch the shop doors.

### #57 Delegation · 2026-12-28 · **Pass with notes, medium bugs fixed the same day, awaiting playtest**

**Fixed after this pass** (rechecked by the builder with `combat-test.py` 116, `reset-test.py` 19, `combat-input-test.py` 26, `story-test.py` 46, and pictures of nine outfits; not by a second QA pass, and the phone tests were not run again): bugs 1 to 7, 9 and 10. Someone who already uses V gets a spare key (X, Z, G, T or B). Bug 8: gifts don't age him anymore; the 82% glow for old saves is left as is. The balance table is from before their close shots hit, so Delegation with a blaster is a little stronger now.

The findings below describe the build before these fixes.

Separate QA pass on the local build, with scripts that step the real game, on the test range and in all five places. No high bugs, no crash, no page errors. Two new checks in `combat-test.py` fail until bugs 1 and 2 are fixed.

| Done when | Result |
|---|---|
| Buy it; key and phone button only then | Pass. An old save with all 12 upgrades is offered the 13th (120 Will, 67 to 70 years old). Badge and button are absent without it. See bug 5 for players who use V for something else |
| Copy every swing and shot at 40%, earn Will XP | **Partly.** Exactly 40% with the blade and all five guns (six drops, jumps and hot shots included), one hit per person per swing, nothing for the dummy. But no shot of theirs hits a robot closer than about 2.5 m (bug 2), and their kills cost him healing (bug 1) |
| Different robots in a swing | Pass (1 to 3 robots, boss, officers turned in 12 directions: both interns land behind the shield every time) |
| Look like the hero as he is now | **Partly.** Clothes, hats, beard, halo, horns, build, scars, parcel and all five guns follow, also when changed while they're out. The open sword is a slab, and an evil hero's interns are brown (bug 3) |
| Never inside or behind walls; stairs, jumps, rolls | Pass with a note. In 14,400 samples of running and jumping on the range: 0.2% briefly behind a corner. Swinging in random corners: 0.6%. High ledges: bug 4 |
| Robots ignore them; gone after 6 s, knockout, talk, trip | Pass. V while talking, knocked out or in a menu does nothing. Golden Parachute keeps them, which fits: he isn't knocked out |
| Strong, not a must-have | Pass, see the table |
| Nothing left behind, no stutter on the first call | Pass as far as this machine can tell: 40 calls with gun changes leave no mesh, material, texture or skeleton; on the first call all 40 parts are ready in the first frame. Real smoothness needs a real graphics card |

**Bugs**

1. **Medium:** interns take kills he would have made himself. `bladeSweep` in `combatWorld.ts` lets them hit before him. A Rusher with 4 health left, one light swing, Asset Liquidation owned: without interns he gets the heal and 14 Strength XP; with them, no heal, and the 14 XP go to Will. Whole fights: 5 heals become 4 (wave 5), 6 become 4.9 (endless). The hero's hits should come first.
2. **Medium:** up close their shots all miss. Aim at a Rusher 1.6 or 2 m away with interns out: he hits 6 of 6, they hit 0 of 12; at 2.5 m 5 of 12, from 3 m on 12 of 12. Against the boss still only 6 of 12 at 3 m. They stand 2.3 m to the side and 0.9 m ahead, so the robot is beside them, and `shoot` (`combatWorld.ts`, the `Vector3.Dot(dir, look) < 0.3` line, meant for the hero's own hand) then fires straight ahead.
3. **Medium, looks:** `lightOf` in `internView.ts` treats every material alike.
   - The open sword is a flat violet plank several times as wide as his. It's the soft glow around the blade (`sword halo`), copied as a solid surface. With only those copies hidden the sword is right. The muzzle flash turns into solid violet spikes the same way.
   - Good at -95: their suit is brown, dirty glass, with bright white boots. A dark suit has a dark picture, and that picture is also their light. Dark clothes without a picture (tuxedo trousers, boots) turn white instead. The parcel on their backs is burnt out to white in daylight.
4. **Low:** beside a drop of about 2 m or more they stand in the air at his height (roofs, the parked ship, the upper deck's railing on board). `tickInterns` looks 3 m down from his chest, then gives up.
5. **Low:** a player whose saved keys already use V gets no key for Delegation. That's by design, but the badge then says "(no" (`"(no key)".slice(0, 3)` in `hud.ts`), and nobody tells him to set one after he paid 120 XP.
6. **Low:** `reset-test.py` fails twice, "every painted picture has something on it": the two name tags are empty until the first call. Harmless in the game; paint them once at the start, or make an exception in the test.
7. **Low:** Kind Regards: when an intern's ring jumps to a second robot, the copy is the hero's color, not violet (`passOn`). Damage and XP are right.
8. **Low:** the free Delegation counts as bought for his looks: on the test range he starts at 25 instead of 22, with glowing lines. And because the Will tree now costs 650 and not 530, a save that owned all of it drops to 82% of the glow.
9. **Low:** "Refund all" while they're out: XP back, badge gone, but the interns stay until their 6 s are over.
10. **Low, older:** when the boss dies in a swing that also reaches his helper, the helper is hit once more after he's gone (4 XP). The copied lists in `internSweep` and `bladeSweep` aren't checked again.

**Fine:** V in the middle of a swing, roll, jump, plunge or parry (they come when it ends), while aiming, with a well armed, in the same frame as Q. Boss: his second phase can't be skipped. Double damage and Margin Call count for them too, Two-for-One as well. Badges at 1920x1080, 1280x720, 1001x700 and 800x600: never on the XP pools; the closest is 16 px, at 1001 wide. INTERNS on six phone and tablet shapes: clear of every button; on 320x568 its corner touches the resting stick's box by 6 px. Light graphics look right. "Your hero" hides them.

Also run on this build: `combat-input-test` 26, `story-test` 46, `look-test` 11, `playtest-test` 21, `home-test` 38, all pass; `reset-test` 17 of 19 (bug 6).

**Balance.** One simple bot per weapon that dodges late, no upgrades, powers ready at the start, 24 fights each (boss 16). Seconds, damage taken:

| Fight | No powers | Gravity Well | Delegation | Both |
|---|---|---|---|---|
| Blade, wave 3 (two Rushers, drone) | 10.6 s, 11 | 9.6 s, 3 | 8.8 s, 3 | 8.5 s, 3 |
| Blade, wave 5 (officer, two Rushers, two drones) | 28.7 s, 91 | 15.9 s, 32 | 13.8 s, 29 | 14.2 s, 25 |
| Blade, boss | 29.3 s, 72 | 27.6 s, 65 | 23.7 s, 61 | 23 s, 57 |
| Blade, first endless wave (six robots) | 22 s, 79 | 21.5 s, 64 | 20.3 s, 69 | 21.3 s, 60 |
| Blaster, wave 3 (two Rushers, drone) | 10.1 s, 4 | 5.7 s, 0 | 6.5 s, 0 | 5.7 s, 0 |
| Blaster, wave 5 (officer, two Rushers, two drones) | 39.1 s, 36 | 20.1 s, 45 | 26.2 s, 28 | 16.5 s, 41 |
| Blaster, boss | 47.3 s, 179 | 44.2 s, 146 | 37.9 s, 159 | 36.6 s, 135 |
| Blaster, first endless wave (six robots) | 43.1 s, 26 | 19.5 s, 14 | 32.2 s, 25 | 17.1 s, 6 |

Delegation saves 8 to 19% of the time with the blade (52% in wave 5, but there a few fights without powers ran very long; with Extended Reach and 16 fights it's 23%) and 20 to 36% with the blaster. With a blaster the well is clearly better against big groups; Delegation is the better one against the boss, where the well does little. Both together never beat the better one by more than a fifth. 40%, 6 s and 18 s can stay. All the bots start with the power ready; in a long fight it's on a third of the time.

**Not covered:** real frame rate, stutter and feel, sounds, a real phone, dinner and space flight with them out (only read in the code), the Chair, a graphics reset while they're out, changing the key by hand in the settings.

**Playtest questions for Anthony**
- V in the middle of a crowd: can you still see your own hero, or is it too much violet?
- While you aim, one of them is off the screen on the left. Do you miss him?
- Does a swing with three robots around you feel like three people fighting, or like one with an echo?
- Do you save it for the boss, or press it whenever it's ready? The second would mean 18 s is too short.
- Their names and goodbyes: still funny the tenth time?

### #56 Gravity Well: Down the Drain · 2026-12-28 · **First pass failed, all medium bugs fixed the same day, awaiting playtest**

**Fixed after this pass** (rechecked by the builder with `combat-test.py`, 104, and `touch-test.py`, 56, plus pictures; not by a second QA pass): bugs 1 to 6, 8 and 9. Bug 7: a click during the same roll or parry counts now, and nothing is forgotten during a parry. Left as is: Q and a click in the very same frame swings the blade. The balance table below is from before robots flew up; that gives a little more time after the geyser.

The findings below describe the build before these fixes.

Separate QA pass with scripts that step the real game, in the test range and in all five places. Five new checks fail until bugs 1-3 are fixed: two in `combat-test.py`, one on each of the three phone shapes in `touch-test.py`.

| Done when | Result |
|---|---|
| Outline follows the crosshair, stops at the limit and at walls | Pass. 400 random views in the yard: never farther than 12.00 m, on the crosshair wherever it points at open ground |
| Click casts, never swings or fires | Pass, also held, in the air, during a freeze, with the blaster up, one frame after Q at 20 fps. The only exception is bug 7 |
| Cooldown starts when it's cast | Pass |
| Robots are lifted and circle apart | Pass. 20 robots at once still get turns, but overlap |
| Whirlpool follows stairs, stops at ledges | **Fail** on stairs and low walls (bug 2). Bridge and platform edges are fine |
| Works on phones | **Partly**: buttons and labels are fine, but WELL often doesn't turn to the robot (bug 3) |
| Damage, pull range, cooldown as before | Pass (25, 6 m, 4 m, 10 s) |

**Bugs**

1. **Medium:** the geyser doesn't throw anybody up. Robots rise 0.00 m after the pop (the spec says 6 m/s, which would be about 1 m), hang for 0.1 s, drop, and land 0.45 s later. On the tick of the pop, `tickWells` first sets `caughtBy`, then `blast` calls `launch()`, and `Enemy.moveBody` sets the speed back to 0 because the robot still counts as caught. The Golden Parachute does throw them.
2. **Medium:** the whirlpool is missing where the outline promised one. Cast on a low wall (four in every yard; aiming at the side of one is enough): the outline is a full circle, but only 7% of the whirlpool is drawn, so a twister stands on a wall. On stairs a side is cut off and curtains hang in the air. `cloth()` in `drain.ts`: the step it accepts depends on the ring width (1.2 m for the outline, 0.62 m for the pool), and once a corner is rejected, everything behind it is too.
3. **Medium, phones:** WELL only turns to robots up to about 7 m away, though it reaches 12. `aimHelp` measures from the camera, 5 m behind the hero. A robot 10 m away: the well opens 2 to 3 m next to it.
4. **Medium, older than this issue (M1):** looking south (toward -z), every robot's health bar is empty: the red part is behind the black one. `barMesh` in `enemyView.ts` puts it 1 cm toward -z instead of toward the camera.
5. **Low:** the outline climbs the sides of low walls and casino chips as an upright ribbon.
6. **Low:** "Left click: cast · Q: put away" lies across the hero in small letters without a background; hard to read on the painted planet and in town.
7. **Low:** Q and a click during the same roll: the well is armed after it, but the click is lost. Q and a click in the same frame swings the blade. Pressed in the first quarter second of a missed parry, both are forgotten (0.6 s of parry, 0.35 s of memory); the spec says they count right after it.
8. **Low:** 1.5% of the caught robots (8 of 502) circle behind a corner or pillar at the wrong moment, and the geyser misses them.
9. **Low, older:** on 320 x 568, START WAVE covers most of the WELL button.

**Fine:** arming and putting away in every state (swing, plunge, roll, air, knocked out, waking up, Golden Parachute, blaster up, U and C, Esc, talking, going aboard, another place); Q mashed; two wells at once; FREE REFILLS. Nobody gets stuck: about 850 wells in the range, town, casino, office and on the painted planet, in town also bigger ones and two at once, about 3800 catches, and every caught robot found its way back to the hero (a few that were never caught didn't: the test had put them in tight corners of the town and casino yards). That also holds with bug 1 fixed by hand; the first new warning then comes just as they land. Killed while caught, last of the wave killed by the geyser, boss and Chair (don't move, take 25), helpers, sizes 0.6 to 1.6, always upright at the end, labels stay on. XP can't be farmed: a robot gives at most its health plus 10 per catch and 10 for the kill. 40 wells leave nothing behind. 20 robots in a well cost the same per frame as 20 standing around; opening one costs 3 to 9 ms once. Pictures in all five places, full and light graphics, from close, from inside and from the ship's upper floor: robots stay readable.

**Balance**, the same simple bot before and after, 120 fights each:

| Fight | Before: seconds, damage taken | Now | Now, without the well |
|---|---|---|---|
| Three Rushers | 5.4, 12 | 6.3, 14 | 7.1, 72 |
| Wave 5 | 13.1, 37 | 14.3, 61 | 21.7, 156 |
| Endless wave | 13.7, 29 | 14.9, 69 | 20.1, 211 |

Still the strongest thing he has, but no longer a free win against six: one swing can't reach everybody anymore (blade damage during the pull in the endless wave: 125 before, 58 now).

**Not covered:** real frame rate and feel, sounds, a real phone, a real mouse, changing the keys (only read in the code), the ship's cockpit with Q as trash, colors for color-blind players.

**Playtest questions for Anthony**
- Q, then click, in the middle of a fight: natural after five minutes, or one click too many?
- Is 12 m enough, or do you keep hitting the dashed outline?
- Stand in the middle and swing while they circle. Fun, or do you miss too often?
- Does the geyser feel like a payoff? Ask this after bug 1 is fixed.
- On a phone: WELL, then CAST. Does it land where you meant?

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

### #18 Upgrade trees · 2026-12-23 · **First pass failed, all findings fixed the same day, awaiting playtest**

Typecheck, 77 unit tests, build, `smoke-test.py`, `combat-input-test.py` (26) and `combat-test.py` (56) all pass. The findings below come from one-off scripts that stepped the real game code, plus real key presses in Chrome for the menu.

| Check | Result |
|---|---|
| Golden Parachute: two hits on one tick, exactly lethal hit, mid-air, mid-slam, killing the wave's last enemy | Works; roll-through is covered by the dodge |
| Golden Parachute killing another nearby enemy | **Game freezes for good** (bug 1) |
| 24 random-input runs (16 simulated min), random upgrade sets swapped mid-fight, crash patched out | No stuck state, nothing pushed through a wall, highest point 5.1 m, longest time in the air 2.6 s |
| 6,721 slams onto platforms, bridge, cover, crates and beacons; 40 onto jumbled crates | Always land, never inside a solid |
| Knocked out while slamming or hanging; refund while slamming | Always recovers |
| Just-in-Time with 3 attackers at once, in the air, overheated | One boost, blaster cold, no damage |
| Piercing: overlapping enemies, first one dies | Each enemy hit once, two at most |
| Margin Call | 50% more during the pull and on the pop; ends 1 tick later |
| Menu: before the first click, holding buttons, while paused, 800x600 and 480x400 | Works, scrolls, nothing stays held |

**Bugs found by QA, all fixed.** Bugs 1, 2, 4 and 7 have automatic checks now; 5 and 6 were retested with real keys. The slam now needs a held press and works once every 4 s, and each enemy a well catches pays 10 Will, not 5.

1. **Critical:** if the parachute's blast kills an enemy that comes later in the enemy list than the attacker, that removed enemy still gets its tick and the game stops. Only a reload helps. 14 of 16 wave 8 fights with blade and power upgrades ended this way.
2. **High:** owning Downward Trend disables Scheduled Layover. The second click of the air combo counts as "still holding", so the hero slams after hit 1 at every rhythm tried (8 of 8).
3. **High (balance):** jump and hold attack, over and over: 52 damage/s on one target (combo: 24), 30 to everyone near, and five unkillable Rushers never landed a hit in 15 s.
4. **Medium:** dodge, attack and Gravity Well pressed during the slam or the 0.3 s after it are lost, even in the last 0.05 s.
5. **Medium:** holding U makes the menu open and close about 30 times a second (31 switches from 30 key repeats).
6. **Low:** keyboard use of the menu: Space doesn't press buttons, focus is lost after every purchase, Esc does nothing.
7. **Low:** waiting out the combo between air swings gives unlimited swings per jump: 4.7 s and 30 m from the bridge, against 1.2 s and 10 m.
8. **Low:** slamming off the edge of the level carries on after the respawn, with a free slam on the pad.

9. **High (older bug, found while rechecking):** a crate wedged beside a ramp trapped a Rusher forever, so the wave couldn't end. Rushers now step around whatever stops them: 45 of 45 random crate layouts solved.

**After the fixes:** the slam-only bot wins 3 of 5 (wave 6), 2 of 5 (wave 8) and 1 of 5 (wave 10), down from all of them. Mashing the blade with all Strength and Will upgrades wins 14 of 15 without a crash, but takes about 150 damage a wave, so the parachute carries it.

**Balance before the fixes** (bots, full health at the start of each wave)

| Bot | Upgrades | Wave 6 | Wave 8 |
|---|---|---|---|
| Mash the blade | none | 0 of 12 (100) | 0 of 12 (100) |
| Mash the blade | full Strength | 5 of 6 (131) | 0 of 6 (136) |
| Blade + dodge | none | 11 of 12 (65) | 6 of 12 (95) |
| Blade + dodge | full Strength | 6 of 6 (64) | 4 of 6 (89) |
| **Slam only, no dodging** | Downward Trend alone | **6 of 6 (21)** | **6 of 6 (31)** |
| Blade + dodge + well | none | 12 of 12 (16) | 10 of 12 (74) |
| Blade + dodge + well | full Will | 6 of 6 (30) | 6 of 6 (28) |
| Blaster, sprinting away | none | 6 of 6 (0), 36 s | 6 of 6 (17), 51 s |
| Blaster, sprinting away | full Skill | 6 of 6 (0), 25 s | 6 of 6 (4), 31 s |

Waves won (average damage taken).

A wave pays 120, 180, 155, 250, 310, 370 XP, then 465 from wave 8 on. One style alone fills its tree in wave 4. Will is far slower: 10-35 XP a wave for the bots up to wave 6, about 90 in wave 8.

**Not verified:** feel, sound, frame rate and readability of the slam and gold bolts on real hardware; Firefox. The bots aim the well poorly, so a person earns more Will than they do.

**Playtest prompts**

- Buy Downward Trend and use nothing else for a wave. Fun, or a button to hold?
- Air combo from the bridge onto Rushers. Do you hang too long, or just long enough?
- Roll through a Rusher's leap, then shoot. Do you notice the double damage while fighting?
- Buy one Will upgrade. How many waves did it take?

### #17 Animated hero · 2026-12-23 · **First pass failed, findings fixed the same day, awaiting playtest**

**Fixed after this pass:** point-blank shots, the backward dodge, the snap before waking up, the gun after a Gravity Well, trail length, muzzle at steep angles, and the hero model stored twice in the single file. Every swing's clip was shifted so damage lands with the blade in front of the hero (within about 30°). Checks for the first three and for the blade are now in `combat-test.py`. **Left as is:** the first bolt can leave a moment before the gun is fully up, and the physics engine is still stored twice in the single file. The findings below describe the build before these fixes.

Typecheck, 96 unit tests, `combat-input-test.py` (26) and `combat-test.py` (68) pass on this build. The rest comes from one-off scripts that stepped the real frame code, plus 12 still pictures.

| Check | Result |
|---|---|
| Same inputs with the animation on and off (3 random fights of 20 s) | Same positions and health: the animation changes nothing in the rules |
| Random input: 8 min at 60 fps, 2 min 40 s at 144, 4 min at 30; upgrades off, all on, mixed | Every bone finite and normalized |
| 18 states x 10 next moves, largest jump of head, hands and feet per frame | Two real pops: bugs 2 and 3 |
| Bolts: 11 distances, two enemy kinds, old against new muzzle | **Nothing within 1.2 m gets hit** (bug 1) |
| Bolts over the low walls, down from the platform edge, up to the bridge, along the tall wall | Same as before |
| Feet on flat floor, ramp, stairs, platform, after landing | Within 10 cm of the ground; running into a wall shows him standing |
| Weapon in hand; trail after a respawn, after a swing, after the menu | Right weapon; the trail never stays behind |
| 160 fights: meshes, nodes, geometries, materials | No growth |
| Model slow / missing | "Loading physics…" stays up / a readable error. A download that never answers waits forever |

**Bugs found by QA (fixed)**

1. **High (#6):** the new muzzle (1.45 m up, 0.75 m ahead) starts past or above a close enemy. Bolts miss a Rusher at 0.7-1.2 m every time (old muzzle: every shot hit). With 3 live Rushers 37% of shots land, down from 80%.
2. **High (looks):** a dodge without steering ends upside down. He then sinks headfirst into the floor and flips upright in one frame, just after the roll. Every time.
3. **Medium (looks):** knocked out, he snaps to standing for the last 4-5 frames before waking up.
4. **Low:** Gravity Well while firing: the gun hangs at his side for 0.4 s, but bolts keep coming from the old spot.
5. **Low:** the blade trail counts frames, not time. It fades to nothing during the freeze of a hit, and on a 144 Hz screen it is about half as long.
6. **Low:** the first bolt leaves before the gun is up; aiming far up or down, bolts start 0.8 m from the muzzle.

**Feel note:** a hit counts on the first tick of the active part, so the freeze shows the blade 39° (light) to 79° (heavy, finisher) short of the enemy. Same timing as before #17, but a real arm makes it easier to see.

**Not verified:** feel, frame rate and shadows on a real graphics card; Firefox; phones.

**Playtest prompts**

- Let Rushers come right up to you and shoot them. Do your bolts land?
- Press dodge while standing still. Does he land on his feet?
- Hold attack for a heavy on the dummy. Does the blade seem to touch it when the game freezes?
- Strafe in circles while aiming. Do the legs look natural when he switches to walking backward?

### #19 Parry, #20 Compliance officer, #21 Regional Manager, new enemy models · 2026-12-24 · **all findings fixed the same day, awaiting playtest**

**Fixed after this pass:** all four bugs. Ways are checked in both directions, the boss plans his own (wider, with headroom) and his collision shape is 2.9 m tall, so he fits under the bridge. Reeling after a broken shield 1.6 → 1.3 s. Eight bolts in a row crack a shield. The boss sometimes repeats an attack, never three times in a row. New checks in `combat-test.py`: nobody gets stuck, eight bolts.

**Replayed with QA's bots (6 fights each, no upgrades), average damage taken:** blaster + dodge wins waves 4, 5 and 6 (0, 8, 10); blade + dodge too (2, 37, 72); blade + parry too (16, 52, 64); mashing wins only wave 4 (51).

Everything below describes the build before these fixes.

Typecheck, 110 unit tests, `combat-test.py` (84) and `combat-input-test.py` (26) pass. The rest comes from one-off scripts that stepped the real game code, plus 8 still pictures.

| Check | Result |
|---|---|
| Parry timing: leap, bash, sweep | Works when pressed 0.2 to 0.02 s before contact (12 ticks), at every distance tried |
| Parry: two attackers, bolt and leap together, mid-air, during a freeze, menu open, knocked out, bolt whose owner is gone | Correct. A second attack within 0.3 s is harmless; a later one needs its own parry |
| Holding E / mashing E | One guard per press / parries about 1 in 3, loses every wave from 4 on |
| Shield against every damage source, front to back | Blocks blade and bolts up to 75° either side; heavy breaks it at half damage; well, slam and parachute ignore it |
| Phase change during every boss attack, at a parry, on the same tick as a knockout; retry | Correct, the boss starts fresh |
| Boss attacks against a hero reacting after 0.25 s | All avoidable. Dodge works from 0.5 to 0.07 s before the hit |
| Boss: 21 hero positions x 2 phases, 45 random ones | Stuck in 3 random ones and behind the ramp platform (bug 1) |
| 25 boss and late waves | No growth in meshes, nodes or geometry; 0.16 ms (boss) to 0.36 ms (wave 10) per tick |
| Draw calls, one view of wave 10 | 144 (206 before the new models) |
| Feet, hit flash, poses | Feet within 5 cm of the floor when standing or walking; flash comes and goes; nothing detached |
| Waves 1-3 against the previous build | Same difficulty (mash 38, dodge 18 against 15 damage in wave 3, 40 fights each) |

**Bugs found by QA (all fixed)**

1. **High (#21, #8):** walkers get stuck for good while the hero stays behind a platform (120 s, every try). Two causes. (a) The way-finding grid has 39 one-way links that lead into the solid platforms, because `link()` checks only one direction and a ray that starts inside a block sees no wall. This also traps Rushers and officers beside the stairs, and is older than #21. (b) The boss is 3.2 m tall, and the grid ignores headroom: he sticks under the ramp and against the bridge (3.3 m).
2. **Medium (#21):** because of (b), a hero 5.5 m behind the bridge can't be reached: no sweep, no slam, and charges end at the bridge. Only volleys and drones still work.
3. **Low (#21):** at arm's length across low cover the boss's sweep and slam do nothing (0 of 12) while the blade hits him. He looks at the hero's chest (1.2 m) but strikes at 1.0 m. Hard to use, since every swing slides you out of cover.
4. **Low (looks):** during a hit's freeze the enemies keep moving their arms and legs.

**Waves won, and average damage taken** (12 fights each; human-like bots: 0.25 s to react, about 0.05 s of timing error)

| Bot | Upgrades | W4 | W5 | W6 (boss) |
|---|---|---|---|---|
| Mash the blade | none | 12 (51) | 0 | 0 |
| Heavy only | none | 12 (15) | 0 | 0 |
| Blade + dodge | none | 12 (8) | 12 (38) | 11 (81) |
| Blade + dodge, twice the timing error | none | 12 (5) | 12 (41) | 8 (102) |
| Blade + parry (dodges purple) | none | 12 (6) | 12 (54) | 7 (107) |
| Blade + parry, twice the timing error | none | 12 (12) | 11 (58) | 4 (109) |
| Blade + parry (dodges purple) | all | 12 (3) | 12 (51) | 12 (92) |
| Parry only | none | 12 (4) | 10 (50) | 0 |
| Dodge only, never attacks | none | 0, time ran out | 0 | 0 |
| Blaster from afar + dodge | none | 0, time ran out | 0, time ran out | 11 (17), 53 s |

The boss takes 21-31 s with the blade. Wave 12 (boss and a Rusher): dodge wins 8 of 8, parry 3 of 8 without upgrades.

**Balance notes:** a blaster-only player never kills an officer (150 s, no damage taken). One officer never gets to attack a hero who repeats light + heavy (0 attacks in 30 s): the shield stays down 1.6 s, the loop takes 1.2 s. Up close the boss strictly alternates sweep and slam.

**Not verified:** feel, sound, frame rate on a real graphics card, whether red and purple eyes are easy to tell apart in motion, Firefox. `smoke-test.py` was not run in this pass.

**Playtest prompts**

- Parry a Rusher three times in a row. Is waiting for the leap natural, or do you press too early?
- Meet the first officer with the blaster only. Do you work out what to do, or get annoyed?
- Fight the boss without upgrades. How many tries, and did you know why you lost?
- Lure him to the bridge and the ramps. Where does he get stuck?

### Milestone 3: Overtime, the first quest, saves, settings (#15, #22-#27) · 2026-12-24 · **first pass failed, all findings fixed the same day, awaiting playtest**

Separate QA pass. Four blockers, all fixed and covered by `story-test.py`:
1. W, A, S and D couldn't be typed in the name box.
2. Esc during the story cards locked the game.
3. The planet had holes at the two north corners of the town.
4. A corner behind the conveyor where no robot could reach you.

Also fixed: drones stuck behind props, keys counting while paused, invisible tents after two endings, the parcel's explanation lost on a reload, morals that could be farmed, talk key on a digit, wrong small talk after the choice, lamps shining through people.

**Bots without upgrades** (5 fights each, after the fixes): the yard is won by everyone who swings, 3 of 5 with blaster only from afar. The Regional Manager: dodging 4/5, parrying 2/5, only swinging 0/5. The robot picket line: blade 3-5 of 5, blaster alone 0/5 (shields).

**Never verified here:** feel, sound and music by ear, frame rate on a real graphics card or phone, Firefox, Safari.

**Playtest questions for Anthony**
- Is the Regional Manager too hard for a first boss? How many tries?
- Did you notice the red and purple eyes in time, and did the hints help?
- Is the walk between places too long, or too short?
- Which joke fell flat?
- Did the evil ending make you a little uncomfortable? It should.

### Milestone 5: ship, flying, casino quest, crew, dog (#31-#33) · 2026-12-24 · **pass with notes, findings fixed the same day, awaiting playtest**

Separate QA pass: no dead ends in 74 combinations of stage, ending and place; seven real saves from Milestone 4 load. Fixed afterwards:
- With Aunt Lou on board, the slot machines paid out more than they took, without limit.
- You could squeeze out through a corner of the ship. The walls are thick now, and there's a safety net.
- The parcel spoke up in place of the House, and the House could miss its introduction.
- The first view after stepping out had the ship's nose in it.
- Slot messages covered the phone's buttons. Tilly's credits could be farmed in orbit.
- Lines and job titles that didn't fit what had happened.
- The first round in the Pit was too easy (now with a drone), and the rule went by too fast (now 1.3 s to read it).

Known and accepted: the dog walks through things you jump over. The first visit to the casino takes about 2 s behind the travel screen, longer on slow machines. Simple bots without upgrades mostly lose to the Pit Boss.

**Playtest questions for Anthony**
- Is the first view of the casino exciting?
- Do you notice the house rule while fighting?
- The Pit Boss: tense or tedious?
- Does the ship feel like home, and is the flight still fun the fifth time?

### Milestone 4: the hero changes, wardrobe, "Your hero" screen (#28-#30) · 2026-12-24 · **pass with notes, findings fixed the same day, awaiting playtest**

Separate QA pass: no crash, no lost save, fight balance untouched. Fixed afterwards:
- The camera of "Your hero" could end up inside a rock or behind a person. It now looks for a free side, and people in the way step aside.
- Esc didn't work after dragging to turn him.
- Bald patches at the back of a strong hero's head.
- Birthday news hidden behind the menu; red sparks piling up while paused; a moustache that stayed brown.
- Worn parts now follow the body: arm brace, straps, bow tie, buttons. No horns under a hard hat.
- Hard to read from behind: gold (good) or red (evil) gloves and boots, blue ones for Skill, colored Will lines, a bigger halo leaning back.
- Wicked remarks could almost never be heard.
- The cliffs around the town are solid now. You could walk into them.

Known and accepted: the antenna scar pokes through the hard hat. One change of look takes 40-190 ms on a slow machine without a graphics card.

**Playtest questions for Anthony**
- Can you tell from behind what you've become?
- Does paying with years make you think twice about an upgrade?
- Do you notice a hitch when a deed changes your look?
- As evil with all of Will: does the glow distract from the robots' red eyes?

### Faces and natural behavior (#48) · 2026-12-26 · **first pass: fail, one high bug open, awaiting fixes and playtest**

Covered:
- `face-test.py`: all 20 people speak a line and stop, ten feelings, eye contact, a conversation with Pip, half a minute in town, the hero with scars, age and beard.
- `performer.test.ts`: blinks, gaze, lips and feelings without a picture.
- Separate QA pass: everybody in all four places filmed from up to 18 spots each, box against face on computer and phone (sideways and upright), pause, moving between places, a wedding, circling someone, the smiling town, leaks, cost per frame.

Found, to be fixed:
- **High:** the lower teeth go up when the mouth opens. At full open they cover the upper row.
- **Medium:** people you threaten or swing a blade at smile. The words overrule the fright one frame later, and most words with "!" are guessed as happy.
- **Medium:** hit-stop no longer froze the hero's pose (`combat-test.py` caught it; changed in the source during this pass, needs a rerun).
- **Medium:** somebody makes a remark the moment a conversation ends, often the same person, with moving lips and no voice. It also fails `face-test.py` now and then.
- **Medium, older:** at a wedding Nan speaks her lines with her back to the camera.
- **Low:** Bo's sign and Pip's bunk can hide a face; at arm's length the hero's head hides half of it. With four answers on a phone held sideways, the box covers the chin.
- **Low:** every new statue with a moustache leaves two entries in memory.

Not covered: timing and feel at full frame rate, how the voice sounds with the lips, frame rate on a real phone, iOS Safari.

Regression checks: lower teeth move down when `open` goes up; threaten Pip and he still looks shocked half a second later; nobody speaks in the first two seconds after a conversation.

**Playtest questions for Anthony**
- Talk to Pip, then Ferris: can you tell who they are with the sound off?
- Do the lips and the mumbling feel like one thing, and is the voice too long now that text appears much faster?
- Does anybody stare, twitch or blink in a way that bothers you?
- Give a kind answer, then a cruel one: did you see it land before they spoke?
- Is the closer camera better, or do you miss seeing more of the place?

### Milestone 10: a new look · 2026-12-25 · **automated checks pass, awaiting playtest**

Covered by `look-test.py`, unit tests for the view rules, all older browser suites, and a separate QA pass with pictures of every place at both ends.

Found and fixed:
- Dark picture edges stayed after stepping down to light graphics.
- **The slam ring was hard to see** on purple floors. It has a nearly white rim now.
- The stronger sun washed out the robots' warning eyes and the blade. Both ignore the light now.
- A new statue left a picture behind in memory each time.
- The first version drew twice as many triangles as before. Now it's about 13% more.
- "Everything gleams" could show too early and use up its one time.
- Bare toes in boots, a rusty carpet, a ramp that led nowhere, a woolen gold suit.

Not checked: real frame rates, real phones, Safari and Firefox. This machine has no graphics card.

**For Anthony** (quickest with `?playtest` at the end of the address, then P):
- Does it run smoothly on your computer? (Settings has a Graphics choice.)
- Make a big story choice. Does the jolt feel good, or like a glitch?
- Ten minutes fully wicked on the ship: too dark?
- Is the good end sleek enough, or still a sunny western?

### Milestones 8 and 9: space combat and the end · 2026-12-25 · **automated checks pass, awaiting the full review**

Covered by `flight-test.py`, `final-test.py`, `full-test.py` (one continuous game), the unit tests, and a separate QA pass over the whole game.

Found and fixed:
- **High:** you could walk around the boardroom and out of Head Office.
- **High:** the Chair could run into the same table forever. After hitting a wall it now walks for a while.
- Turning back made the next flight free. Whoever waits out there now waits until you fight or pay.
- The blockade was a wall for beginners (3% with a novice bot). Now what you shoot down stays down, and Nan adds hull after every second loss.
- Company escorts were too hard, too early. They come after three wins.
- After the ending nobody on the ship mentioned it. Now Nan and all four friends do.
- Escorts kept coming after the company had closed, with no explanation.
- Flying into a rock held you there until you were scrap.

**For the full review, Anthony:**
- Flick the mouse behind you in a space fight: weighty or sluggish?
- The blockade without upgrades: tense or annoying?
- Ten ordinary flights: too many interruptions?
- Is the Chair a good last boss, or a joke that goes on too long?
- Which ending did you pick, and did the epilogue feel like yours?

### Milestone 7: love and fame (#38-#40) · 2026-12-25 · **automated checks pass, awaiting playtest**

Covered by `love-test.py` (23 checks), the unit tests in `love.test.ts`, and a separate QA pass.

Found and fixed:
- **Medium-high:** after both wicked endings, Ferris could never be married: there wasn't enough good left to do.
- Every new statue left its bones and pictures in memory.
- Dr. Maybe spoke of patching up a hero who had never been hurt. Now she wants one knockout before dinner.
- Vesper asked his own husband for a room, and was offended by his own wedding.
- Reloading during dinner cost you the evening. Now it starts over.
- A courtship was over after two dinners, before you'd seen most of the writing. Now it takes three.
- The best answer was the longest one in 26 of 40 questions. Now in fewer than 18.

Known and accepted: swinging a blade next to your spouse seven times ends a happy marriage. Casting a statue takes 50-110 ms on a slow machine without a graphics card.

**Playtest questions for Anthony**
- Did the courtship feel earned, or over before it began?
- Could you guess the best answers from who they are?
- Did you notice what your spouse does for you?
- Did the statue make you laugh, and did you stop for it unprompted?
- If someone left you: did it feel fair?

### Still Life, the painted planet (#47) · 2026-12-26 · **QA findings fixed 2026-12-26, awaiting playtest**

Covered by `paint-test.py`, the unit tests in `paint.test.ts`, and a separate QA pass:
- The trip there through the real galaxy map, out of the ship and back aboard; a save from before this planet existed.
- Every sky, lake and portrait; leaving in the middle of a painting sky; all three endings; "a bit longer" and coming back.
- Continue on the planet, the title screen, a knockout, the mirror, the dog's three spots, customs, a fight in space afterwards.
- All three graphics levels, a wicked hero's view, phones sideways and upright.

Not covered: real frame rate and feel (no graphics card here), a real phone, courting or the finale with a half-painted planet, the epilogue page on screen (its text was read, not played).

Check again after the fixes:
- At Head Office the bought view shows its front to the room and stands clear of the chairs.
- After signing, you can read your name from Ida and from the path.
- On the hill you stand on the grass, not in it.
- With a job, the marker and the objective agree.
- After Continue, the portrait wears what you wear.

**Playtest questions for Anthony**
- When you painted the sky, did you stop and watch it?
- Does the paint make anything hard to see or read, or tire your eyes after five minutes?
- Which ending did you pick, and did you notice what it changed without being told?
- Did you want to fly back once it was done?

### The Second Notice, rebuilt inside (#50) · 2026-12-26 · **QA findings fixed, awaiting playtest**

Covered by `home-test.py` (cockpit steps, three conditions, light graphics), the unit tests, and a separate QA pass with about 480 screenshots:
- Every room from many sides in all three conditions, and a search for holes with space painted pink.
- The workbench with real clicks: 3, 4, 8 and 9 improvements. The old rooms stay until the new ones are there, then the message comes.
- The door with a slow connection (6 and more than 15 seconds) and with a missing file, then out and back in: the rooms are there again. Continue aboard.
- Pit, chairs and consoles on foot and jumping, the dog, the pilot's seat, the day's box, all six trophies, dinner with all four, two weddings (Ferris, Vesper), each of the four as a spouse.
- Light graphics, a phone upright and sideways (simulated), wicked and good views.

Found and fixed (2026-12-26):
- **Medium:** Continue from a save made aboard shows the furniture floating in space until the rooms have loaded. No curtain waits there.
- **Medium:** in the pilot's seat you don't see yourself: the high back of the chair hides you. Only some hair shows.
- **Medium:** shadows under people are so faint that they seem to float. Furniture upstairs (rug, plant, telescope) throws its shadow through the floor onto Nan's floor, and yours disappears in it.
- Low: Dr. Maybe's white coat was far too bright at dinner.
- Low: change the graphics while a refit is still loading and the ship keeps its old condition, without a message, until you come aboard again.
- Low: if the refit's files can't be loaded, the message says "looks like new" anyway.
- Low: the pit's handrail goes through both side chairs.
- Low: thin gaps to space where the hold meets the living rooms, on both sides and both floors.
- Low: ribs stick through four signs (THINGS THAT HAPPENED, NAN'S, DAYS SINCE LAST EXPLOSION, TRAINING).
- Low: walking out of the pit, the plain backs of the hanging screens cover part of the view. You can walk through the plant at the balcony's rail. In the junker, the bucket stands under the dinner table. The crane's cable goes through a lamp (older than #50).

Not covered: real frame rate and feel (no graphics card here), a real phone, its memory and loading times, sound, flicker while moving, buying on a phone.

Check again after the fixes:
- Continue aboard with a slow connection: no furniture in space.
- Sit down in all three conditions: you see yourself.
- Stand on Nan's rug: you have a shadow, and the rug upstairs doesn't.
- Buy the fourth improvement, close, and change the graphics at once: the ship still gets patched up.

**Playtest questions for Anthony**
- Does the junker feel like yours, or just dirty? Did you want to upgrade her because of it?
- When the ship changed after the workbench, did you notice at once? Did it feel earned?
- Is it still home downstairs, next to all that metal?
- Walk into the pit, around the consoles and out again. Did you bump into anything you didn't see?
- How long is the first trip aboard on your computer and on your phone, and does it run smoothly?

### Ship interior on two levels, home comforts (#49) · 2026-12-26 · **QA findings fixed, awaiting playtest**

Covered by `home-test.py`, the unit tests in `home.test.ts`, and a separate QA pass with about 120 looked-at screenshots:
- The box on its stand and PEEK, all six trophies, bunting and the married sign, dinners with Nessa, Ferris and Dr. Maybe, weddings with all four, each of the four as a spouse on board.
- A talk with everyone on both floors (Aunt Lou from the front and from behind), workbench, mirror, map from the seat, flying while seated, a space fight started from the seat, Continue, a save from before the menu.
- Stove, bunk and seat pressed several times in a row, sleeping with a forbidden box, a knockout, a practice fight after a good night, the dummy with light and heavy swings, blaster, Gravity Well and chili.
- Wicked and good views, light graphics, a phone sideways and upright, the camera going up and down the stairs, in corners and under the balcony.

Found and fixed (2026-12-26):
- **Medium:** pressing F twice at the pilot's seat (or opening another panel within 1.5 seconds) makes the map open again by itself, also after a flight, with the old planet on it.
- **Medium:** going down the stairs, the potted plant and the top steps hide the hero. You also walk through the plant.
- **Medium:** stars shine through the seams of the hull and around the outside door, also downstairs.
- Low: the dummy swallows damage when his 100 health runs out, so his totals are too small. One Gravity Well gives no result at all.
- Low: "OUR SHIP" covers "QUIET HOURS"; "THINGS THAT HAPPENED" is outside the hull; the mug's handle floats next to the mug.
- Low: after a sleep the camera is so close that you don't see yourself.

Not covered: real frame rate and feel (no graphics card here), a real phone, sound, losing a space fight, the workbench's purchases, the whole courting path (that's `love-test.py`), a rebound or gamepad layout.

Check again after the fixes:
- F, F at the seat, close the map, wait two seconds: it stays closed. The same after flying somewhere.
- Walk down the stairs without touching the mouse: you see the hero all the way.
- Look along the hull in the hold, behind the trophy shelf and behind your dinner guest: no stars, no pink lines.
- With chili, ten swings at the dummy: no small numbers in between, and the total is right.
- Married: both signs on the wall under the balcony can be read.

**Playtest questions for Anthony**
- Go up and down the stairs a few times. Did you ever lose sight of yourself or fight the camera?
- Did you pick a meal because of how you wanted to fight, or just take the first one?
- Do you sit down to fly, or walk to the map table? Is the pause before the map opens nice or in the way?
- After ten minutes at home: where did you go by yourself, and which corner did you never visit?

### #51 The sword, "Overhead" · 2026-12-27 · **Pass with notes, awaiting fixes and playtest**

Covered by `swordFold.test.ts`, one check in `combat-test.py`, and a QA pass that stepped the game and took pictures.

Open:
- **Medium:** knocked out, the sword sinks into the ground: from about 1.2 s until he wakes up you don't see it at all.
- **Medium:** the glow around the edge is hard to see on "Full" graphics and clear on "Light".
- **Medium:** between hip and hand the sword is a mirror image of itself, so the edge jumps to the other side when it arrives. Shows most in a quick draw and when raising the blaster.
- Low: the hilt's lower end is inside his thigh and touches his fist when he stands still.
- Low: if `sword.bin` can't be loaded, or the browser is too old to unzip it, the game doesn't start.

Fine: 700 random presses (never open on the hip, always ends right), pausing, upgrade bought and refunded mid-fight, pilot's seat, all five places, good and evil, tuxedo, builds from thin to bulky, the single file opened from disk.

Not covered: real frame rate and feel, a real phone, dinners and sleeping (only read in the code).

**Playtest questions for Anthony**
- Attack with the sword on your hip. Does it feel instant, and do you see it unfold?
- Swing at a robot just out of reach. Does a hit beyond the tip feel fair?
- Is there enough glow in daylight, on the graphics setting you normally use?
- Tap aim quickly in a fight. Does the switch between sword and blaster look clean?
- Let a robot knock you out and watch the sword.

### #52 The starter blaster, "Return to Sender" · 2026-12-27 · **Pass, awaiting playtest**

Covered by `combat.test.ts`, three checks in `combat-test.py`, and a QA pass that stepped the game and took pictures.

Fixed the same day and checked again with pictures:
- Medium: on the hip it floated 9 cm behind him, and knocked out it sank into the ground. The holster moved forward and a little outward; it now lies against his thigh standing, running, jumping and knocked out.
- Low: labels could cover part of an eye. Their middle now stays 13 cm away from the eyes (150 shots at each face; the closest was 12.7 cm).
- Low: gold bar on the small screen, no flash on a very quick first shot, the cut-off lettering on the left side, labels buried at edges.

Open:
- Low: in the pilot's seat it sticks through the chair. The game's own camera doesn't show it.

Fine: 1500 random presses (lettering never mirrored, always ends on the hip), rolling and parrying while overheated, both graphics modes, good and evil, all five places, labels on every robot, the last boss and the dummy, nothing left behind after six waves, 6 more draw calls for the gun and 4 for 56 labels, missing model or pictures (the game starts, the gun is invisible).

Not covered: real frame rate and feel, sound, a real phone, dinners (only read in the code: he stands there, and he is never seen in bed).

**Playtest questions for Anthony**
- Run through town and watch his left hip. Does the blaster belong to him?
- Fire until it locks, without looking at the bar on the screen. Does the gun tell you in time?
- Shoot a Rusher in the face until he attacks. Do you still see his eyes turn red?
- Tap aim and fire at the same moment. Does the first shot feel right?
- Read the labels in a real fight. Funny, or too small?

### #54 Priority Mail (Return to Sender's shot) · 2026-12-28 · **Pass, awaiting playtest**

A change of looks only, so checked by the main session, without a separate QA pass. `combat-test.py`: the label that flies is the one that sticks, gold streak with double damage, nothing left in the air. Pictures of real shots from the game's own camera.

Found on the way, older than this change:
- **Fixed 2026-12-28 (#55): after the graphics card reset, signs and clothes stayed black.** `reset-test.py` crashes the browser's graphics for real, in all five places and on the test range: painted pictures, reflections and the ship's mirrors all come back. Checked in Chrome only; not on a real phone or a laptop waking up, nor in Safari or Firefox. Browsers from before 2023 still show black until you reload.

**Playtest questions for Anthony**
- Can you still follow your shots in a busy fight?
- Do you read the labels in the air, or only the streak?

### #53 Four more blasters · 2026-12-28 · **Pass, awaiting playtest**

Covered by `guns.test.ts`, the checks per gun in `combat-test.py`, and a QA pass that played the story path by script, stepped fights with a bot and took pictures. Everything under "Done when" works.

Fixed the same day, and checked again with tests and pictures:
- Medium: switching got around overheating (28 soup shots in 20 s without a lockout). The wait before cooling now belongs to the gun that fired last; `guns.test.ts` plays the trick and overheats after six.
- Medium: Underhand and Kind Regards hid their heat from the player. Underhand has six bars on its back, Kind Regards a ring around its tail that closes in four steps.
- Medium: not equal when you hold the trigger (9.4 to 18.9 a second). Soup is weaker (15 per shot, not 18); now 9.4 to 15.7, and the test checks both ways of playing.
- Low: the workbench says how to switch; the wheel does nothing in flight; one flick on a touchpad is one step; Shift + wheel works sideways too; the message names the wheel if R is taken; SWAP has its own place on phones (no overlap at 844 x 390, 390 x 844, 320 x 568); a gun whose file didn't come is tried again every 10 s; Formal Complaint shoots pale blue and its cells have clean edges.

Open:
- Low: a splash of soup can hang in the air next to a drone's thin arm.
- To judge by playing: soup and Underhand are still the strongest against one big robot, the starter and Kind Regards the weakest. Soup pays for it at a distance, Kind Regards gets it back with a second robot.

Fine: the whole path (Nessa with 399 credits: no sale; 400; half price if you own the store; three bounties, not after two; workbench with 449 and with enough; Former Employee), message, sound, save and reload; a save without `guns` and with beaten bounties gets both guns and both messages; R while rolling, swinging, jumping and knocked out; not while someone is talking; a held R counts once; 1500 random presses (always exactly one gun, the right one, never away from him); a slow connection; hip and hand standing, running, jumping, rolling, sitting, knocked out, bulky; lettering the right way round in the hand; both graphics modes, good and evil; soup never on the eyes, also when aimed at them; soup and hot Underhand shots don't look like robots' bolts; Formal Complaint doesn't keep a Rusher from attacking (7 attacks in 15 s with every gun); Two-for-One Offer with Kind Regards hits the second robot twice, as written; double damage doubles every gun; nothing left behind after three rounds of 50 s fire (195 meshes, 108 materials, 51 textures each time); 0.6 ms for a soup shot and 8 more draw calls while the drops fly; Underhand itself costs about 13 more than the starter (its plates).

Not covered: real frame rate and feel, how anything sounds, a real phone, a real mouse wheel or touchpad (sent by script), the casino's house rules with each gun, dinners, the wheel with a menu open (only read in the code: it's ignored), lettering on the hip (too small in the pictures).

**Playtest questions for Anthony**
- Fight a wave with Underhand without looking at the ring around the crosshair. Do you know how hot it is?
- Beat the Regional Manager with soup, then with the starter. Is soup too good, or is walking up to him price enough?
- Scroll the wheel in the middle of a fight, also while sprinting. Do you get the gun you wanted?
- Formal Complaint on Overtime, at noon: do you see where your shots go?
- Which one do you keep using after ten minutes, and which one never?

### Milestone 6: work, shops and rumors (#34-#37) · 2026-12-25 · **automated checks pass, awaiting playtest**

Covered by `work-test.py` (25 checks) and a separate QA pass with bots and simulated shifts.

Found and fixed:
- **High:** a box could be sold on the ship before flying anywhere. Endless free money.
- Giving up a job left the box behind, and a bounty could be given up in the middle of its fight.
- Reloading while customs was talking skipped customs.
- Shopkeepers complained about their own shop, and about shops you don't own.
- Seven drones could all shoot at once. Now three at most, in every fight.
- Shops took 35 minutes to pay back. Now about 17.
- The vein paid two to three times as much per second as the bar.
- One extra tap closed the result of a shift unread.
- On phones the quest box covered the target's health bar. It hides during fights.

Bots without upgrades (100 health): Lucky Seven 17 of 24 won, Tiny 12 of 12, the Former Employee about as hard as the Regional Manager.

Known and accepted: with the casino empty after the "open" ending, its gift shop still earns.

**Playtest questions for Anthony**
- Does the gold zone at the vein still feel fair after ten hits in a row?
- Do you ever have to remember a drink, or can you always finish while the recipe shows?
- Is Lucky Seven chaotic and fun, or just unfair?
- Lie to customs, then bribe them next time. Which one do you want to do again?
- Is waiting for payday exciting at all?

### The Golden Exit by the lake (lifelike preview only) · 2027-01-01 · **pass with notes, findings fixed, awaiting playtest**

Separate QA pass (2d67d10): about 80 pictures, walks by script, a comparison of what you see with what stops you on a 25 cm grid. The arch does what Anthony asked for: both sides cross over the carpet, and all four steps (tunnel, chase, answer, fish) read as an arch or as water in the air. Everything you use is where it was. No page errors.

| # | Severity | Finding | How to see it | State |
|---|---|---|---|---|
| 1 | Medium | On the cliff side of the Pit, robots are hard to see: dark clothes before dark chips and dark rock. A rusher's red warning there covers 60 pixels (today 212), before The House 136 (today 386), at 960x540. Purple warnings are as strong as today's | Stand at (0, 32), robot at (7, 30) | Fixed: a light high over the Pit shows cliffs and robots |
| 2 | Medium | One jump puts you on top of a pool: you stand in the air 1.6 m up, above 7.7 x 13.5 m of open water. The same above the flower bed (4.9 x 4.9 m, with empty corners). Today only the two small fountains and the middle one do this | Sprint and jump from the carpet to (12, -24.5); from (0, -7) to (0, 1) | Fixed: low rims, and water you wade in |
| 3 | Medium | A cliff rock pokes through both walls in the north-east corner of the hall, a dark hole from about 2 m up. Today's look has it too, but on a lit wall you notice it | (13.5, 18.5), look at (17, 22) | Fixed: a tower in each far corner |
| 4 | Medium | A column stands in front of both signs on the gate wall: "YOU ARE A MOST WINNING" and the photograph of the shrimp | (10.5, 19) and (-9, 19), look north | Fixed: the signs hang in front |
| 5 | Medium | The dice have holes: all eight cut corners are missing, you look through to the floor. Six dice, all in the Pit. Single corners of flower boxes, too | Any die | Fixed |
| 6 | Medium | The lake look only starts to load once you stand there. First visit, and "Continue" in the casino: today's pink casino, then it changes before your eyes. 236 s here; how long on a real computer isn't known | Save in the casino, reload, Continue | Fixed: it loads on the ship, or behind the title screen |
| 7 | Low | In the Former Employee's dark, the jets round the Pit stay bright white and compete with his lamps. The House, wheel and gate go dark as they should | K until the Former Employee | Fixed: drawn before the darkness |
| 8 | Low | One jet (12.3, 39.1) stands inside the pile of red chips, and another (13.1, 37.6) touches it | (9.5, 36), look at the pile | Fixed: two jets less |
| 9 | Low | Flower boxes and columns on both sides of the gate wall aren't solid: you walk about 0.4 m into them | (-9, 18), walk north | Fixed: solid |
| 10 | Low | On Light the button says "Floor reflects". It doesn't there, and L does nothing you can see | Settings: Light | Fixed: says "can't reflect on Light graphics" |
| 11 | Low | The House looks like a blue screen from more than about 10 m; the falling water only shows up close. The red pointer covers part of the HOUSE RULES sign | From the gate | Fixed: wider bands of falling water, sign moved up |
| 12 | Low | One suitcase of the "open" ending lies in the flower bed. The dog walks through corners (a cypress pot, the covered machines) | (-0.7, -1.3) | Suitcase fixed. The dog: open |

**What it costs** per picture, everything drawn counted (shadows and mirror, too):

| Place and graphics | Lake, mirror on | Lake, mirror off | Today's casino | Town, lifelike |
|---|---|---|---|---|
| Full, carpet | 328 draws, 1.36 M triangles | 203, 0.82 M | 314, 1.13 M | 222, 1.48 M |
| Full, Pit | 316, 1.26 M | 191, 0.72 M | 268, 1.00 M | |
| Medium, carpet | 253, 1.25 M | 193, 0.82 M | 304, 1.13 M | 216, 1.48 M |
| Light, carpet | no mirror | 234, 0.99 M | 303, 1.13 M | 215, 1.48 M |

With the mirror it draws fewer triangles than the town, without it fewer than today's casino. Light only saves the mirror here, hardly any triangles. Pictures, worked out and not measured: about 42 MB packed, about 170 MB if a graphics card can't unpack them.

**Checked and fine**
- Key B 60 times in six places and 8 times in the Former Employee's dark: no leftovers. B in the middle of a pool: you can walk out. Five trips to town and back: same number of textures, meshes and render targets every time. L and Full, Medium, Light: the mirror comes and goes. Save and Continue: the ending, banner and statue are right.
- Endings: banner, desk sign, guests and luggage for all four. Statue and three billboards: no water or pool rim cuts through them.
- No spot found where you get stuck (pools, tent, cypresses, desk, shop, machines, behind The House). Nobody stands inside something solid. The rest of what you see and what stops you agrees.
- Phone-sized view (390x700, Light): looks right without the mirror, and the Pit is easier to read there than on Full.

**Not tested here:** feel, frame rate, flicker while moving (only still pictures), loading time on a real computer, a real phone, a whole fight played by hand in the Pit, the arch in motion. After a crash of the test machine's graphics process (out of memory) the place came back whole, but robots still had their old bodies ten minutes later; the game wasn't running normally then, so this may be the test.

**After the fixes** (aa0a824): 349 unit tests, and casino, story, ship, work, combat, trick and reset tests in the browser all pass. The full last chapter (`final-test`) passed on 2d67d10, before the fixes, and wasn't run again. Finding 1 was only checked by eye on pictures: how many pixels the red warning covers now hasn't been measured. No second separate QA pass.

**Regression checks:** jump at a pool and at the flower bed · both gate wall signs · a die up close · a robot on the cliff side of the Pit · Continue in the casino.

**Playtest questions for Anthony**
- Walk in from the ship and stop halfway: do the crossing jets feel like a gate, and do they make the sign hard to read?
- Fight in the Pit with your back to The House: do you see the robots in time? Try L on and off.
- Fly there fresh: do you see the old casino first, and for how long?

### Lifelike robots: machines in real clothes (lifelike preview only) · 2026-12-31 · **first pass failed on the warnings, fixed the same day, second pass: pass with notes, awaiting playtest**

Separate QA pass in two rounds (9d27769, then b43e431), mostly robots held in a pose. No page errors.

Found in round 1 and fixed: the warning eyes were half as large as today's; the officer's eyes sat behind the word COMPLIANCE; a red share price, a red hologram and a yellow triangle looked like warnings; the boss's tie stayed lit while stunned; the Chair looked black, not brown.

How much of the picture changes when an attack is coming, in pixels at 960x540 (hero's camera, 4.4 m behind him):

| | Today | Round 1, day | Round 2, day | Round 2, night |
|---|---|---|---|---|
| Boss sweep, red, 6 m | 78 | 32 | 631 | 835 |
| Boss slam, purple, 6 m | 76 | 31 | 631 | 867 |
| Officer, 3 m | 31 | 16 | 240 | 510 |
| Rusher, 3 m | 123 | 46 | 204 | 465 |
| Drone, 9 m | 229 | 189 | 303 | 511 |

| Check | Result |
|---|---|
| Six robots at once (four of them warning), casino, head office | Pass: each warning belongs to one robot, the calm ones stay calm |
| Key B during a warning, a white flash, a stun | Pass: never two bodies, never none, the warning goes along |
| New robots in town, ship, casino, head office, painted planet | Pass: drawn from the first frame |
| Graphics reset | Pass with a note: the old bodies fill in; for more than a minute on the test machine, and it was busy |
| Bounties, labels, tumbling, flicker | Pass, except the color of drones (below) |
| 20 waves of eight | Nothing left behind |
| Eight robots, new against today's | 0.056 ms against 0.028 per frame for their updates; about 95 more draws against 180; 162,000 triangles against 49,000 |

Known:
- Fixed after this pass: painted drones stayed nearly black. Lucky Seven is pink now.
- **Low, maybe good:** the warning shows through the back of the head. Today you see nothing from behind.
- A tab crashed once in the fourth place on Full: the test machine (8 GB, no graphics card) ran out of memory. The next time all places loaded, at half resolution. Not compared with the version before the robots.

Not covered: real frame rate and feel, a whole fight played with a mouse, aiming with the streak in view, the very first robot of a session, how they look when they are destroyed. Run afterwards on the final build, all passed: `robots-test.py` (12), `combat-test.py` (117), `story-test.py` (27), `reset-test.py` (19), unit tests (340).

**Playtest questions for Anthony**
- Boss: do you know in time whether to parry (red) or get away (purple), without looking at the floor?
- Is the streak of light a warning, or too much of a laser show with four robots around you?
- Aim at a robot's head while it warns you. Is the light in the way?
- A robot behind you, between you and the camera: does the light through its head help, or look wrong?
- Take the Lucky Seven bounty. Is the pink right?

### Six bounties with a trick each (lifelike preview only) · 2026-12-31 · **pass with notes: 1 high and 3 medium findings open, awaiting playtest**

Separate QA pass (ab6a0ff). A bot with real key and mouse events, 270 ms reaction time and shaky aim played every fight with the starting kit and 100 health. It knew the trick.

| Who | Time to win | Damage taken | Openings | If you don't do the trick |
|---|---|---|---|---|
| Kevins | 21-31 s | 0-12 | 3-4 | Standing still: knocked out after 47 s. Running in circles: 61 s, 108 s, not in 180 s |
| Gary | 54-83 s waiting, 39-43 s feeding him receipts | 0-64 | 3-4 | Parrying only once he moves: not in 180 s |
| Tiny | 34-57 s | 0-20 | 3-5 | |
| Former Employee | 45-65 s | 0-48 | 4-5 | Hitting lamps at random: 59-66 s |
| Pit Boss | 68-127 s | 0-148 | 6-9 | Walking aside without a roll: not in 180 s |
| Committee | 41-69 s | 0-44 | 4 | Aiming at the body: not in 180 s |

| # | Severity | Finding | State |
|---|---|---|---|
| 1 | High | In the dark, the orange "where are they" marker with the distance hangs over the real Former Employee for 40 of 45 dark seconds (`lostFoes` in `director.ts`: 7 s without health changing). It also covers the Committee's heads | Open in ab6a0ff |
| 2 | Medium | The Kevins do nothing at all while you stand in a yard corner or behind the north-west container (10 of 153 spots, 50 s without a charge or a bash). Breaks "within 12 s" | Open in ab6a0ff |
| 3 | Medium | Gary's spin: his red eyes go into the shell with him, so the warning can't be seen, worst at night | Open in ab6a0ff |
| 4 | Medium | The Pit Boss takes 6-9 openings instead of 3-4: half of each 3.5 s goes into walking to him | Open in ab6a0ff |
| 5 | Low | The Kevins are over in 21-31 s | Open in ab6a0ff |
| 6 | Low | A Gravity Well on the Kevins while they lie open opens them again when it lets go: `heldTogether` is checked before `isOpen` in `kevins.ts` | Open in ab6a0ff |
| 7 | Low | Words: the poster says the other Kevin never signs, the label says APPROVED. Nan's first hint for Gary advises the slower way | Open in ab6a0ff |

Fixes for most of these appeared in the working tree while this pass was running. **Nothing in this section was tested with them:** the build under test was ab6a0ff.

**Checked and fine:** nothing hurts a closed one (60 s of all upgrades, five blasters, Gravity Well, interns, plunge blast, parachute blast and two house rules, each of the six three times). Knocked out, K, or won in 17 different phases: no dark, lamps, wings, ring or tongue left, gate open, the next fight at full health. Tiny shot down beside eight piles of chips gets off by himself. Committee from the poster to the pay, save and load. Key B in all six. Page errors: none.

**Regression checks:** marker in the dark · Kevins with the hero in all four corners · Gary's warning at 23:00 · a well on opened Kevins.

**Changed after this pass** (by the builder, rechecked with the tester's own bot and `trick-test.py`, not by a second separate pass): bugs 1 to 8.
- The marker stays away. The Kevins charge within 7 s in the corners that failed before, have 200 health each and take 23 to 38 s with the trick known. A Gravity Well no longer opens them twice.
- Gary spins slower, with a red ring that flashes before he arrives: a bot that only reacts to the flash won 5 of 5 (67 to 87 s, 20 to 46 damage). Before: never.
- Pit Boss 60 to 72 s, 5 to 6 openings (before 6 to 9). Former Employee: looking 43 to 66 s, guessing 60 to 79 s. Committee 44 to 50 s.
- Wrong lamps are replaced, heads and wings no longer flash the whole body, and during a fight the preview panel shrinks to two buttons.

### The office cast: robots and aliens (lifelike preview only) · 2026-12-31 · **pass with notes, awaiting playtest**

Separate QA pass (c300a0a). All 12 looks from four sides, at rest, walking, warning, striking and stunned. All six posters with a look of their own taken from the board and fought with real sword swings until paid (by a script, and the hero couldn't be hurt). No page errors.

How much of the picture changes when an attack is coming, in pixels at 960x540. Same pose with and without the warning. Town, hero's camera 4.4 m behind him, robot 6 m in front of him:

| | Red, day | Red, night | Purple, day | Purple, night |
|---|---|---|---|---|
| Salesman | 105 | 260 | | |
| Intern | 144 | 253 | | |
| HR drone | 441 | 724 | | |
| Gate | 217 | 398 | | |
| Crab | 236 | 472 | | |
| Tortoise | 441 | 744 | | |
| Beetle | 561 | 874 | | |
| Deep one | 817 | 1072 | 846 | 1088 |
| Angler | 557 | 1056 | 611 | 1078 |
| Toad | 772 | 1073 | 876 | 1110 |
| Committee | 786 | 1530 | 1040 | 1614 |
| Chair | 468 | 711 | 544 | 759 |

In the casino, where the walls are purple, with the game's own closer camera: Committee 2730 (purple), today's boss 167.

| Check | Result |
|---|---|
| Holes, inside-out or black parts, loose props | Pass, except the sleeves and hems below. The Chair's cushion is whole from the front and from behind |
| Anything else that shines red, purple or yellow | Pass. The ties (Angler red, Toad yellow, Committee pink) are painted, not lit |
| What you see against what you can hit | Pass: trunk and head stay inside the radius (the HR drone's lens sticks out 0.1 m). On top, the Beetle's horn is 0.4 m above what you can hit, the Salesman's head 0.2 m. The Crab and the Tortoise were only measured with their shield |
| Kevins fought right after loading | Pass: two old robots, then two crabs in the middle of the fight, never both and never nobody |
| Pay | Pass: 90, 120, 60, 120, 220, 240. The Committee again: 120 |
| Save with the Committee job, load, fight | Pass |
| The board at 390x844, 844x390, 360x640 | Pass: it scrolls, nothing is cut off, buttons are 42 pixels high |
| Key B six times in a fight, and during a warning | Pass: the warning goes along |
| The real graphics crash with the toad present | Pass with a note: the old robot fills in, for almost 5 minutes on the test machine (drawn by hand, 4 frames a second at most) |

Known:
- **Fixed after this pass** (checked with pictures and `robots-test.py` by the builder): sleeves, trouser hems, and everybody standing 5 cm above the sand. The art doc now describes the Salesman he is.
- **Low:** the sleeves of all four bosses (Deep one, Toad, Angler, Committee) run on into the left palm and end in white shards. You see it up close.
- **Low:** the backs of their trouser legs, and the Chair's, end in jagged points.
- **Low, as today:** from behind, the back of the Chair hides his warning. Everybody else's shows through. A slam has its ring on the floor; a sweep and a charge have nothing.
- **Low:** everybody stands about 5 cm above the sand. Only seen with the camera near the ground.
- **Low:** in a small window the preview panel covers the boss's name and part of his health.
- **Words:** "I heard he only hunts robots" (casino rumor) isn't true anymore. The art doc promises the Salesman a blazer and a hologram with -70%; he has neither.

Not covered: frame rate, feel, a phone with a touch screen, a boss's last moment on screen, the new looks on the office floor and the painted planet.

**Playtest questions for Anthony**
- Take the Committee's poster. Purple heads, purple hall: do you see the purple warning in time, above all when it charges?
- The Salesman is red and so are the rocks. At noon, do you see his leap coming?
- Run around the Chair. Is it fair that his back hides the warning?
- Land on Overtime, take the Kevins and run to the yard. Do you ever see old robots turn into crabs?
- The Unpaid Intern cries while you hit him. Funny, or too sad?

### The hero changes with you (lifelike preview only) · 2026-12-30 · **passed with notes, awaiting playtest**

`hero-change-test.py` (14 checks), `combat-test.py` (117), `story-test.py`, `reset-test.py` pass. `touch-test.py` ran out of time on the test machine after two checks; the layout was looked at in pictures. Two checks of `look-test.py` fail in the lifelike version since the light changes with the hour (not new).

Separate QA pass: no blockers. Fixed afterwards: the stars were too small at playing distance and faded whenever he walked; the metal hand could turn back into skin; the short beard looked like scales; cracks merged from afar.

Known: the antenna goes through the brim of hats. After a graphics reset, head and jacket come back a moment later than the rest.

**Playtest questions for Anthony**
- Do you notice the stars while playing, or do they get in the way?
- Do you want to know what the next review says?
- Good or evil: which one would you rather look at for ten hours?

### Bunkhouse and regional office (lifelike preview only) · 2026-12-30 · **passed with notes, awaiting playtest**

Separate QA pass: first errand, all four states of the town, 500 s of random running and 218 bursts in tight corners, fights, sleepers, dialogue. No blockers.

Fixed afterwards: the two clerks sat in front of their chairs; people ran through the man at the water; rocks stuck in the porch; drawer numbers repeated; a dotted bright line along the carpet.

Known: **robots can't reach the office's back corners** beside the glass box. The gap is narrower than they are. You can hide there, and shoot from there.

**Playtest questions for Anthony**
- Is the back corner a clever spot, or cheating?
- Does the first errand still feel quick, now that Pip is indoors?
- Does the edge of the carpet flicker when you turn?

### Touch controls (phone testing version) · 2026-12-24 · **automated checks pass, awaiting a real phone**

Covered by `touch-test.py`, sideways, upright and on a small phone. Not covered: real frame rate, feel, iOS Safari, sound on a phone.

Try on a phone:
- The fps number at the bottom left during wave 4 or later.
- Move and look at the same time; hold FIRE and drag to aim.
- Can you reach PARRY and DODGE in time?
- Switch to another app and back: paused, nothing stuck?

### The rest of it: Head Office, space, sound, big moments · 2027-01-02 · **pass with notes: 2 high and 6 medium findings open, flights not checked by this pass**

Separate QA pass on the live build, cut short by a restart. Code read in full, then the game stepped frame by frame, with pictures.

**Open findings**
- High: the picture behind the casino's ending is black. The camera starts inside the parked ship.
- High: M (mute) doesn't silence the background sound of a place.
- Medium: robots killed in the air fall over in the air and stay there. (Gravity Well, launches.)
- Medium: the last blow shows a white shape that never falls. The flash and the "last moment on his feet" are slowed down, too.
- Medium: The Board's last blow is cut off after a moment by The Chair's entrance.
- Medium: six bunches of leaves float over the office floor. They belong to one ending only.
- Medium: skipping a scene makes you let go of W. And a power you press during an entrance goes off afterwards.
- Medium, not sure: a game saved aboard showed the hero in empty space. The ship's rooms weren't there when the curtain opened.
- Low: see the QA report. Entrance over the shoulder of Gary and The Chair, no "click to continue" when paused in a scene, skipping on a phone, music in a hidden tab, `?playtest` jump during an ending.

**Checked and fine**
- Head Office: in through the front, round the desk, through the gate, to the founder's desk. All four people, all three digs. All four endings stand where they should.
- Saved games load on all four planets, with the right light, music and background sound.
- Entrances: pause, menus, the settings switch, leaving, being knocked out with the last blow. Nothing stays stuck.
- Five big fights: no leftovers in memory.
- The private preview isn't in the live build.

**Not checked**
- Flights, paying and being towed by this pass. Broken or missing sound files. Music over minutes. Every ending picture from start to finish. A phone, a controller, real speed.

**Playtest questions for Anthony**
- Beat the last robot of a fight while holding W. Do you keep running, and is the slow moment worth it?
- Finish a fight with a Gravity Well. Where do the robots land?
- Board the ship, and press M. Is it really quiet?
- Is 1.5 seconds enough to read a bounty's text?
- Does Head Office still feel funny after ten minutes, or only bright?

## Known issues

- Single-file build is 20.3 MB (was ~7.6), so it takes a few seconds to load. It holds the physics engine and the hero model twice each, about 4.9 MB of waste.
