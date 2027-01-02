# Realism preview (branch `realism-preview`, not in the live game)

2026-12-27. Anthony: "Changing time of day. What would it look like to get the hyper realism, I need a full build preview but not necessarily live in game yet. Just build it."

**Status: a preview to judge, not approved for `main`.** The whole game plays with it. Key **B** switches between today's look and this one.

## What it has
- **People** (`src/real/body.ts`, `skin.ts`, `cast.ts`): the hero, 21 characters and 5 passers-by have photo-based bodies and faces from Microsoft Rocketbox (MIT). They stand, walk, run and talk with recorded movements. Rolls, jumps, swings and aiming copy today's animations, so the fight is the same.
- **Light** (`day.ts`): the town has a day of 16 minutes. The sun moves, lamps come on, the striped planet lights the night. Only the town.
- **Ground** (`townGround.ts`): ruts, stones, dry grass. Up to a few centimeters, only for the eye. Feet follow it.
- **Passers-by** (`passersby.ts`), **panel** (`panel.ts`): a clock, and the switch.

## The Last Straw (2026-12-27)
Anthony: "Get started with The Last Straw, we'll also like to be able to enter buildings so build that out."

- **You walk in** through two swinging doors: no button, no loading screen. Gus stands behind his bar. Three regulars come and go by the hour. Doors, collisions, light on people: `src/world/house.ts`. Numbers: `src/config/townData.ts`.
- **What it's made of:** scanned planks, iron and furniture (Poly Haven, CC0). Every surface is a layer in one stack of pictures, so one material draws it all (`src/world/built.ts`).
- **Light:** how much sky and how much lamplight reaches each spot is worked out beforehand and mixed by the hour. The sun is real: it moves, and falls in through windows and skylight.
- **With today's look (B)** the old house stands there, and Gus in front of it.
- **Make another building:** `scripts/buildings/`: `kit.py` (carpentry), `saloon.py` (this one), `layers.py` and `signs.py` (pictures), then `light.py saloon look 12` for test pictures, `light.py saloon bake 48` for the light (8 minutes), `light.py saloon look 160 mirror`, `pack.py saloon`. Test: `scripts/saloon-test.py`.

**Not yet:** the mirror shows the empty room, not you. You can't sit down or break anything.

## The Walk-It-Off Clinic (2026-12-27)
Anthony: "Do the clinic."

- **You walk in** up a ramp, through two sliding doors. The right one sticks for a moment. They open for people; closed, they stop the camera and shots.
- **You wake up in here after a knockout:** on the edge of a bed, until you move (`wake` in `townData.ts`, `Director.wakeUp`). The dog waits in front of you. Only in the town and only with the new look: other places and today's look keep their old spot.
- **Doc works inside.** One patient waits (number 4016, now serving 3), one lies on the other bed, day and night.
- **What's in it:** two beds, one license (expired) and a drawer you'd better not open, as her lines say. Her operating chair was a barber's.
- **With today's look (B)** the old clinic stands there, with Doc in front of it.
- **Test:** `scripts/clinic-test.py`.
- **One kind of building:** the saloon's code is now for any building. `src/config/townData.ts` has the numbers, `src/world/houseShapes.ts` what's solid, `src/world/house.ts` doors, people and light. `scripts/buildings/shell.py` has walls and windows for all, `clinic.py` this one.

**Not yet:** Doc doesn't walk around or treat anybody. Patients don't talk.

**Fixed on the way:** skin with and without pores shared one shader, whichever was made first. By chance, a body part could be missing after starting the game (`src/real/skin.ts`).

## The Company Store (2026-12-27)
Anthony: "Move on to the next building."

- **You walk in** through two glass doors on springs. A bell rings. Closed, they keep the camera on your side.
- **Nessa stands behind the counter** she comes with. Talk to her across it: the shop itself (clothes, presents, warranty, buying the store) is the same as before.
- **What she sells is there to see:** hard hats, moustaches, shades, chocolates (mostly), plastic flowers, Form 27 (last one), motivational lunch, the warranty. Nearly all the axes are sold, as she says.
- **The tuxedo is barely haunted:** it stands in the window and turns to you, but only while you aren't looking (`House.haunt`).
- **Two customers:** one just looking, from 8 to 21. One waits at the refunds window (back in 5 years), day and night.
- **On the other side of the street:** a house can be `turned` in `townData.ts`. Its numbers and its script stay the same.
- **Pictures:** 41 layers now. The numbering has room for 64 (`code` in `pack.py` and `built.ts`: layer + 64 x shine). On Full and medium graphics they take about 380 MB of a graphics card's memory, on Light about 115. Since 2026-12-29 they are packed (see "Pictures packed for the graphics card"), so there is room for a fifth building.
- **People's pictures got lighter:** they come in the size that fits the graphics setting (`setPeopleDetail` in `src/real/skin.ts`). All pictures together on Light: 839 MB, was 1,458.
- **Test:** `scripts/store-test.py`.

**Not yet:** you can't pick anything up or see the clothes on a mirror in there. (The bunkhouse and the office opened on 2026-12-29.)

## The bunkhouse and the regional office (2026-12-29)
Anthony chose from three rooms each (`bunkhouse-ideas.jpg`, `conev-office-ideas.jpg`): **B for both**, "Just build it".

**The bunkhouse: the filing cabinet.** Two walls of steel drawers, thirty beds, "You are filed under: TIRED".
- Two drawers are open, and somebody sleeps in each, eyes shut, under a blanket (`does: "sleeps"` in `townData.ts`).
- By the door: a price list (sleep 8 an hour, dreams 5 each), a coin box, a bench for whoever waits for a drawer.
- Outside: plum boards, the washing on the porch, everybody's boots by the door. Nobody runs the place, so a house's `keeper` may be left out now.

**The office: the open plan.** Twelve desks behind low walls, and the Regional Manager's glass box two steps above them.
- **Pip works in there.** He stands in front of the glass box, so the first errand of the game leads you up the whole aisle. With today's look (key B) he stands in the street as before.
- Three colleagues: two at their desks, one looking at the water (10 credits; 20 to be seen looking).
- Robots don't fit through to the back corners beside the glass box. Open question: clever spot, or cheating?
- The suggestion box is right above the bin. You can walk into the glass box. The chair is empty.
- When a fight starts, people hide behind the office's windows, too.

- **Scripts:** `scripts/buildings/bunkhouse.py`, `office.py`, and `rooms.py` for what they share (front, doors, bedding, signs on walls). The first ideas are in `scripts/buildings/ideas/`.
- **Five new people** (Microsoft Rocketbox, MIT): `sleeper1`, `sleeper2`, `clerk1` to `clerk3`, 4 MB together.
- **Graphics memory with all five buildings:** 903 MB on Full, 517 MB on Light (before: 774 and 443). The QA round also found that four shiny materials were never packed: their metal picture is half as big as the rest, and the packer refused. It sent a whole stack back to the big format (128 MB on Full). Now the packer enlarges the metal picture first (`worker.ts`).
- **Pictures:** 52 layers of 64. Eleven new ones: plum, blue and navy boards, carpet, partitions, blankets, painted steel, brass, two sheets of signs.
- **Tests:** `scripts/bunkhouse-test.py`, `scripts/office-test.py`.

**Not yet:** you can't rent a drawer, and nobody notices when you sit in the manager's chair. All five buildings of the street are open now.

**Learned:** light is kept at the corners of every board. A panel laid on top of a bigger board hides those corners, so they stay black and shine through as a dark rim. Build a frame around the panel instead.

## Pictures packed for the graphics card (2026-12-29)
The download stays the same. What changes is how much of the graphics card's memory the pictures take, with the same look.

| Everything in the town, at 960 x 540 | Before | Now |
|---|---|---|
| Full graphics | about 1,850 MB | 774 MB |
| Light graphics | about 910 MB | 443 MB |

- **How:** `src/look/squeeze/`. `blocks.ts` turns every 4 x 4 pixels into 16 bytes: BC7 on computers, ASTC on phones, tablets and Macs. `worker.ts` does that in the background, on up to four processor cores. `squeeze.ts` hands out the work and puts the result on the card.
- **Who uses it:** lifelike people, buildings, blasters, sword, suit, the ship's walls. Not the desert sand (it loses too much) and not painted pictures (signs, today's clothes).
- **Order:** hero first, then buildings, then everybody else. Packing takes about a fifth of a second for a million pixels on one core. Buildings appear a few seconds later than before; most of that happens behind the title screen.
- **If a browser or card can't do it,** or something fails, pictures go the ordinary way. `?plain` in the address switches it off, to compare.
- **After a reset of the graphics card** everything is packed again: the hero is back first.
- **The shadow map** kept a picture with four numbers per pixel that nobody looks at. Now one number: 96 MB less on Full.

## The hero changes with you (2026-12-30)
Anthony chose from pictures: a **customer rating** over his head together with **gold seams or glowing cracks**, and ageing that **takes its toll**. "Just build it."

| What you do | What the lifelike hero shows |
|---|---|
| Get older (22 to about 70) | Real older skin, gray strand by strand, a beard at 50 that is long at 70 |
| Be good (from +15) | Up to five stars, friendly reviews, gold seams in skin and jacket, golden eyes |
| Be evil (from -15) | Down to one star, less friendly reviews, a black jacket, cracks with embers that creep up from the collar, burning eyes |
| Strength, Skill, Will | Muscles; blue shoulders, cuffs and boots; violet stripes that glow a little |
| Get knocked out | Scar, red eye in a steel ring, metal left arm, plate on the right shoulder, jaw plate, antenna |
| Wear a suit | A photographed tuxedo or gold suit under his own head |

- **One set of rules.** `story/transformation.ts` decides, as before. `real/heroChange.ts` shows it on the lifelike hero, `hero/heroLook.ts` on today's. Key B switches; the halo and the horns are still there.
- **Nothing is painted anew.** The graphics card mixes the skin in every frame from eight numbers (`real/heroSkin.ts`). So changes are gradual, and going back costs nothing.
- **The older face:** all men in the Rocketbox library share one layout for face pictures. Wrinkles and shape come from an older man, colors and features stay the hero's.
- **Beard:** 462 locks of hair. Each one follows the skin at its root, so it moves when he talks.
- **Suits** load when they're first worn. Until then he keeps his jacket on.
- **Rating:** `config/ratingData.ts` (ten reviews), `real/rating.ts`. It fades in fights.
- **Try it:** the preview's bar has shortcuts (`real/trial.ts`): G loved or feared, Y age, H knockouts, O clothes. Nothing of that is saved.
- **Graphics memory:** 931 MB on Full (903 before).
- **Rebuild:** `scripts/real-people/hero/make.py`, then `pack.mjs`. The studio pictures come from `final.py` and `boards.py` in the same folder.
- **Test:** `scripts/hero-change-test.py`.

**Learned:** store a line not as a line, but as "how far is it to the line?" That stays smooth when it gets smaller, and one number decides how wide the line is. So the cracks can grow.

## The office cast: robots and aliens (2026-12-31)
Replaces the first set (machines in real clothes, cyberpunk, 2026-12-30; still in the history of this branch). Anthony sent a reference picture and wrote **"Something along the lines of this as reference"**. The cast is our own; his picture is not in the repository. His choices: all six; Manager **A: The deep one**; Compliance officer **D: The gate**; the ones he didn't pick come back **as bounties**. "Just build it."

| Who | Fights as | Looks like | Joke |
|---|---|---|---|
| **The Salesman** | Rusher | Bare android with a red shell; his face is a card terminal | The receipt keeps coming |
| **HR drone** | HR drone | Three lenses, rotors, collar and tie | "HR CARES. this is being recorded" |
| **The gate** | Compliance officer | A walking security scanner: a conveyor for a chest, a shield of light | "have your forms ready" |
| **The deep one** | Regional Manager | A tentacled alien in pinstripes, headset on, four arms' worth of meetings | Coffee in one of the small hands, a falling chart in the other |
| **The Chair** | The Chair | Mirror face, no features, a cane, a briefcase of light | His chair follows him everywhere |
| **The Intern** | Bounty | Small, two worn tracks, a sad face on a screen | Carries everybody's coffee and files |

| Bounty | Comes as |
|---|---|
| The Kevins | Crabs. Sideways is a career path |
| Gary from Accounting | A tortoise, since before the company |
| Tiny | A beetle the size of a door |
| Former Employee of the Month | A deep-sea fish with its own desk lamp |
| The Pit Boss (casino quest) | A toad |
| **The Committee** (new, casino, 240 credits) | Five heads on one suit |

- **Nothing about fighting changes.** The game's old robot goes on moving, unseen. The new body has bones of its own (as long as it likes) that turn the way the old parts turn. Reach, timing, health and size of what you can hit are the same.
- **Eyes stay the warning:** yellow, red, purple, with a streak of light over them while an attack is on its way, sized for each face. No other *light* on them is yellow, red or purple.
- **Shots** stick to a rough shape of the new body, one per bone.
- **Bounties' looks are fetched when you land** on the planet where they live. Until a body can be drawn, the old robot stays.
- **Paint:** bounties keep the colors they were modeled in. In today's look they are still painted.
- **Key B** switches to today's robots.
- **Where:** `src/real/robots.ts`; who plays whom, lights and sizes in `src/config/realRobotData.ts`; models in `scripts/office-cast/`. **Test:** `scripts/robots-test.py`.

- **Tailoring:** `scripts/office-cast/trim.py` cuts sleeves inside the cuff and straightens hems after every export.
- **Known:** the Chair's tall back hides his warning from behind, as in today's game. Open question: fair, or not?

**Learned:** give a body its own skeleton and let it *copy* the movement. The first set had to fit the old joints to the centimeter. Now a crab and a two-legged security gate can share one set of attacks.

## The Golden Exit by the lake (2027-01-01)
Anthony: "Let's start on the casino." Of three looks (neon after rain, faded glory, the palace) he asked: "Can you take some influence from the bellagio in Las Vegas?" That became a fourth, the lake. Then: "Make the fountains on both sides be an arch shooting over to each other." Mode: Just build it.

**What we took, and what we made of it.** Ideas only, no copies: a lake with dancing fountains, an Italian lakeside village, a ceiling of blown glass, an indoor garden. Ours: two long pools whose jets **cross over the red carpet as an arch you walk in through**; a villa with arches, shutters and flower boxes; three clouds of glass that hang from nothing, where **every piece is an unpaid bill**; flower beds around the "9" coin; silk awnings over the tables; and **The House as a face in falling water**. Don't drift toward the real place: no glass flowers, no logo, no copy of its buildings.

- **Everything you use, bump into or fight around is where it was.** `src/world/casino.ts` still says where things are. The lifelike look lays itself over it (`src/real/goldenExit.ts`) and adds only low things to bump into: rims, flower beds, planters, two corner towers. You can hop into the pools: the water comes to your knees.
- **Shapes and light:** `scripts/casino/`: `layers.py` (15 surfaces: mosaic, four marbles, stucco, gold...), `kit.py` (shapes), `casino.py` (the plan), then `light.py 40` (half an hour: how much sky and lamplight reaches every corner) and `pack.py`. About 300,000 triangles in parts you can see one at a time. `scripts/casino/ideas/` drew the four looks.
- **Water** (`src/real/water.ts`, numbers in `src/config/lakeData.ts`): the graphics card does all of it. What you see halfway along a jet left the nozzle a second ago, so a gap travels over your head the way water would. The program: a steady tunnel, a chase down the carpet, both sides answering each other, short leaps. The jets round the Pit leap higher while you fight.
- **A floor that mirrors:** everything is drawn a second time, from under the floor. Full graphics: people too. Medium: only the building and the water. Light: none. **Key L** in the preview switches it, because it's the costliest thing here.
- **The gate** sinks into the ground. **Banners** change with how the story ended. The six guests in the queue have lifelike bodies now, borrowed from passers-by on other planets (`cast.ts`).
- **The night** is quieter than today's: a real moon, a muted planet, a darker sky, so that the lamps are the stars.
- **Test:** `scripts/casino-test.py`.

- **Loading:** it starts on the ship, or behind the title screen if your saved game is here, so you don't land in today's casino and see it change.
- **Light for fighting:** one lamp high over the Pit comes up as you walk through the gate. Without it, dark robots disappeared in front of dark cliffs (QA).

**Not yet:** People and the dog don't get wet.

## Head Office: the happy campus (2027-01-01)
Of three looks Anthony picked **"C: Happy campus"**. White, glossy and pastel, with living walls and a smile on everything. A little too friendly.

- **Same plan, same walls:** `src/world/headOffice.ts` still says where things are. The lifelike look (`src/real/campus.ts`, numbers in `src/config/campusData.ts`) lays itself over it.
- **What's there:** hedges instead of cabinets around the parking lot, other towers (smiling), a glass front, 25 ceiling lamps the size of rooms, 900 white drawers, tubes with mail under way, Happiness Research, a boardroom with smiles woven into the carpet. The founder's chair, the bought view and all four endings have their own things.
- **Made in** `scripts/campus/` with the casino's tools: `PLACE=$PWD python3 layers.py`, `python3 ../casino/light.py 34` (half an hour), `python3 retouch.py`, `python3 ../casino/pack.py`.
- **The mirror floor** is shared with the casino now (`src/real/floorMirror.ts`). Key L works in both.
- **Test:** `scripts/campus-test.py`.

## Real space (2027-01-01)
Anthony picked **"1: Real space"**: black sky, one hard sun, huge planets with air you can see, lit gray rocks.

- **Planets** (`scripts/planets/planets.py`): one picture each with color, relief, clouds and night lights. Overtime has open-pit mines with lamps that never go off. The Golden Exit's night side is a city. Head Office has paved everything, and its clouds smile. **Still Life stays painted.**
- **Stationery** (`scripts/build-stationery.py`): envelopes with a wax seal, red paper darts, a filing cabinet with open drawers, The Fine Print with real fine print. Same sizes and weak spots as before.
- **No air, no fireball that hangs around:** bangs are short, and the paper goes on flying.
- Code: `src/real/space.ts` (drawn by the graphics card), `src/config/spaceData.ts`. The same sky hangs in the ship's windows (`src/world/space.ts`).

## Fame, and how the ship parks (2027-01-01)
- **The statue** is the lifelike hero in old bronze: his age, build, beard and horns at that moment (`src/world/statue.ts`).
- **Billboards** have a hand-painted poster of him in three moods (`src/world/courierPoster.ts`). Not made from any photo.
- **Landing gear, ramp and pad:** `scripts/build-landing.py`, `src/world/parkedShip.ts`.

## Big moments (2027-01-01)
`src/story/cinema.ts`, numbers in `src/config/cinemaData.ts`. Any button skips them, and a switch in the settings ("Big moments on camera") turns them off. So does the system's "reduce motion".
- **Entrances:** a boss or a face from a poster gets three shots, 3.6 seconds, once each time you start the game.
- **Last blow:** the last one of a fight goes down in slow motion, seen from the side.
- **Robots fall over** now, spark, and sink away. Before, they were simply gone.
- **Endings and the opening** show the place they're about, behind the words.
- **Test:** `scripts/moments-test.py`.

## Sound (2027-01-01)
Music: **"B: Caper"**. Effects: the first three styles were "Need better options"; the second batch (D tight, E wide screen, F back office) is on the sound board. **D is in the game for now, until Anthony has chosen.** Changing it is one command: `python3 scripts/sounds/fx_game.py wide`.
- **Music in layers** (`src/fx/music.ts`, `src/config/musicData.ts`): rhythm, brass and solos always start together, so a change lands on the beat. Until the recordings are here, the old synth plays (`src/fx/synth.ts`).
- **Effects** come from one file (`src/fx/soundSheet.ts`), from the side they happen on, never the same one twice in a row. Robots have footsteps.
- **Places** have a background sound (`src/config/ambienceData.ts`), and boots sound like the floor they're on.

## Rebuild the people
`scripts/real-people/`: `cast.py` (who plays whom), `build.py` (Blender), `pack.mjs`, `moves.py`, `ground.py`. Publish build: `npx vite build -c vite.preview.config.ts`.

## Missing before it could go live
- **The dog stays a cartoon** (Anthony, 2027-01-01: "I like the dog staying cartoonish"). Not missing: decided.
- The training dummy is today's. The painted planet stays painted.
- Passers-by can't be bumped into. Smiles are mild while speaking.
- About 38 MB more files. Speed on real computers and phones not measured yet. The phone format (ASTC) was only checked with a separate decoder, not on a phone.
