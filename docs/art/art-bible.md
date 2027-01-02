# Art bible

**Owner:** Technical Artist · **Approver:** Anthony

## Direction (decided)

- **Style (decided by Anthony, 2026-12-25):** rich surfaces, soft edges, movie light. It replaces "low-poly".
- **Good and evil change the view (Anthony's idea, 2026-12-25).** A wicked hero sees a *gritty used future*, a good one a *sleek retro sci-fi*, and everything between is a blend. See "How the hero sees the world".
- **People:** more realistic (Anthony, 2026-12-25): leaner bodies, smaller eyes, no frown. This is about the limit of the Quaternius heads.
- **Tone:** cheeky and satirical. Readable silhouettes. Even the wicked view must stay easy to read in a fight.
- **Scale:** 1 unit = 1 meter; hero ≈ 1.8 m tall.

## Current placeholder palette (M0 test range)

| Use | Color |
|---|---|
| Space sky | Deep navy-to-violet gradient with stars |
| Floor grid | Slate `#2a2f45` with periwinkle lines `#4b5a8a` |
| Structures | Muted violet `#3a3550` / `#6b5f9a` |
| Accent / cover | Orange `≈ #f28c33` |
| Tech glow | Cyan `≈ #33e6ff` |
| Hero suit | Off-white with orange belt and cyan visor |

## How the hero sees the world (Milestone 10, 2026-12-25)

**The world never changes. Only the hero's view does.** Nobody else sees it.

| | Wicked | As it is | Good |
|---|---|---|---|
| Surfaces | Paint chips off, rust and dirt | Some wear | Polished, chrome, no scratches |
| Color | Muted | As painted | Strong, teal shadows and cream light |
| Air | Heavy, dusty | A few clouds | Clear, stars with rays |
| Film | Grain, dark edges | Clean | Clean, bright |

- **Numbers:** `src/config/viewData.ts` (three rows, and how fast it changes). **Rules:** `src/look/viewpoint.ts`.
- **Same steps as his body:** nothing below 15 points of good or evil, complete at 70.
- **It drifts** (a minute from plain to one end), and **jolts** at a deed of 10 points or more.
- **A switch in Settings** keeps the view as it is. Phones get the same view without after-work on the picture.
- **Never changes:** enemy eyes and warning rings, signs, menus.
- **Saved for later (Anthony):** *painterly storybook* as the look of one special planet, where everything turns into a painting.

### One material for everything

- `src/look/surface.ts`. A shape's corners carry its color and what it's made of (paint, metal, wood, rock, cloth...). The graphics card adds grain, dents, chips and dirt. Rust grows without swapping a single picture.
- `scripts/build-surfaces.py` draws the eleven surfaces. They hold no colors, only facts: where paint chips first, where dirt runs.
- A color's surface is guessed (`kindOf`). A place corrects wrong guesses in its `KINDS` list.
- **Boxes have soft edges** (`src/look/shapes.ts`): no edge is perfectly sharp in real life, and the thin line of light is what makes things look solid.
- **Skies and planets** (`src/look/skies.ts`) are worked out by the graphics card: sharp on every screen, nothing to download.

### Graphics levels

| Level | What you get |
|---|---|
| Full | Soft shadows in corners, bloom, grain, smooth edges, reliefs |
| Medium | Without corner shadows and bloom |
| Light (phones) | Colors, wear, reflections and skies. No reliefs, no after-work |

"Automatic" starts at full on computers and steps down when the game drops below 42 pictures a second.

### The Second Notice

`scripts/build-ship.py` (Blender). A beloved old junker: plates that don't match, one engine from another ship, tires as bumpers, luggage on the roof, Nan's flower box and washing line.

### Inside the Second Notice (#49) · *2026-12-26, awaiting playtest*

**Decided (Anthony, 2026-12-26): layout B, two levels,** from three previews (one deck, two levels, small and round).

- **Same colors as outside:** cream plates, teal below, an orange line at hip height, plates that don't match. Metal floor in the hold, wood where people live.
- **Every corner has its own lamp**, warm where people sit, cool only at the map and the controls. Never one light for the whole room.
- **Round edges** on everything you could bump into (`kit.r`), turned shapes for pots, stools and lamps (`kit.turn`).
- **Something always moves:** steam, buttons, dice, the crate on its hook, the little planets on the map table.
- **Budget:** about 190,000 triangles for the whole ship, at most four lamps per part. Phones get one lamp per part.

## The modular hero (required from day one, GDD §4.4)

- **Morph targets:** Strength → bulk, Skill → lean/tall, age stages.
- **Material layers:** morality look (good: clean glow tech; evil: corrupted cybernetics, red eyes, dark aura), Will markings (glowing psionic lines), scars.
- **Attachment sockets:** gear, implants, cybernetics.

### Hero model test (#16) · *2026-12-23, Quaternius is in the game*

| | **Quaternius Universal Base Characters** *(recommended)* | **KayKit Adventurers** |
|---|---|---|
| Look | Stylized human proportions | Chunky, toy-like, cartoonish |
| Bodies | Advertised: Teen, Regular and Superhero, each male and female. Free: Superhero | 4 dungeon-themed characters |
| Animations | Two separate libraries, 120+ and 130+ moves, including melee combos with separate recoveries | 75, including melee, aiming, shooting and dodging |
| Size | ~13,000 triangles; 122 MB pack, to be cut down to what we use | Low-poly |
| License | CC0 | CC0 |

**Decided 2026-12-23 (Anthony): try both** (#16).

**2026-12-23: the game uses Quaternius,** Claude's recommendation; Anthony can still switch. Test page: `model-test.html` on the live site. Both wear a space suit in our colors and play the same 17 moves.

| Result | **Quaternius** *(recommended)* | **KayKit** |
|---|---|---|
| Download | 1.5 MB | 2.4 MB |
| Triangles | 15,600 | 4,300 |
| Moves | Real swordplay (three swings, a heavy finish), dive roll, two-handed aiming | Short and cartoonish; the dodge is a hop |
| Bulky and lean | Clear difference | Clear difference |
| Old | Convincing: thin, bent, gray hair | Gray hair does most of it |
| Young | Reads as a smaller adult: the face stays grown-up | Always looks young |
| Blade and blaster | Stay in the hand in every move | Same |

- **The free Quaternius pack has one body type** (Superhero, male and female). Teen and Regular appear to come only with the $19.99 Source version, so we don't rely on them.
- **We don't need them for build and age:** `bodyShape.ts` computes bulky, lean, young and old from any body, by moving each vertex away from or toward the bones it follows. The bones stay put, so no animation breaks.
- **For #17:** the Quaternius roll lasts 1.5 s and our dodge about 0.35 s, so we'd use only its middle part, sped up.
- **Young hero:** needs a face edit in Blender, a helmet, or the paid Teen body.

### The hero in the game (#17)

- White suit, orange belt and cuffs, dark gloves and boots, all painted on by `scripts/build-hero-models.mjs`.
- **Sword:** see "The sword" below. In the right hand while there's something to fight, turned away from the body between swings (or running would swing it through his face). It leaves a trail of light only while it can hurt someone.
- **Blaster:** see "The starter blaster" below. Hangs on his left hip, and replaces the sword in his hand while he aims.

### The robots (2026-12-24)

**Lifelike version (2026-12-30, Anthony):** machines in real clothes, cyberpunk. See `realism-preview.md`.

Everyone who attacks you works for someone. All are modeled in Blender by `scripts/build-enemies.py`; change a size or color there, run it, and the game has the new robot.

| Robot | Idea | Colors |
|---|---|---|
| Rusher | A pushy salesman: big shoulders, big fists, a tie | Red, dark gray, gold tie |
| Drone | A security camera that quit its wall, marked "HR" | Teal, dark gray |
| Compliance officer | A guard with a cap, a baton and a riot shield: "COMPLIANCE, have your badge ready" | Navy, black, gold |
| Regional Manager | 3.2 m of suit, a red tie, a name tag, shoulder cannons, a comb-over | Charcoal, white, red |

- **Eyes are the warning light:** yellow calm, red can be parried, purple can't.
- **No skeletons:** each robot is 7 to 14 rigid parts, turned by `src/enemies/enemyPose.ts`. Colors are painted onto the corners, so each needs one material and no textures. All four together are under 1 MB.

### The people of Overtime (2026-12-24)

- **Two bodies, one skeleton** (Quaternius man and woman). Skin tone, hair, beard, build, age, clothes and things to wear are choices in `src/config/looks.ts`. A new townsperson is about ten lines.
- **Clothes:** loose shirts, trousers, boots, jackets, vests and aprons are cut out of the body by `garment.ts`: pushed outward and smoothed until the muscles are gone. The hero keeps his tight space suit, so he stands out.
- **Small things** (hats, goggles, glasses, scars) are simple shapes on a bone, in `parts.ts`.

### Faces and natural behavior (#48) · *2026-12-26, awaiting playtest*

**Decision (Anthony, 2026-12-26):** people keep exactly the look they had. What's new is that they act. Realistic and restrained; exaggeration only where a character or a feeling asks for it.

**What a face can do.** 23 muscles, left and right apart wherever a real face can: brows (inner, outer, down), lids, the ring around the eye, nose, corners of the mouth up and down, jaw, lips (round, wide, pressed, tucked under the teeth), chin, mouth to the side. Eyeballs turn. Teeth and tongue sit behind the lips.

**18 feelings** in `src/config/faceData.ts`, among them neutral (calm), happy, laugh, sad, angry, shocked, puzzled and worried. Each is a set of targets with a peak, a hold and a fade, never a picture. Rules every feeling follows:

1. **It builds and it fades.** Every muscle hangs on its own spring with its own delay: brows and lids first, mouth and cheeks after. Letting go takes two to three times as long as pulling.
2. **Never even.** One side does more. Which side belongs to the person. Only the Morale Adjuster's smile (`forced`) is even, and its eyes don't join in. That's the joke.
3. **Never still, never the same.** A held face drifts by a tenth. Most feelings have two versions, and every use varies in strength.
4. **Eyes lead, words follow.** A feeling starts 0.16 s before its sentence. After your answer they react for 0.4 s, then speak.

**Eyes.** They jump and rest instead of gliding. The head follows later and takes about two thirds of a big turn; feet turn only when they must. A listener looks at you most of the time, in turn at each eye and the mouth; a speaker looks away more. Blinks come about every 3.6 s with gaps from 0.7 to 9 s, some double, some not quite closed, more of them with a big look and in pauses. Upper lids follow the eyes down.

**Speech.** Text becomes 17 kinds of sounds with their own length. M, B and P close the lips. Stressed words open wider and get a nod or a brow. Commas and full stops are silence. The mumbled voice comes from the same plan, so sound and lips agree.

**Body.** Breath, weight from one leg to the other, small sways, shoulders and nods are added on top of the recorded animations. Recorded moves blend from the hips outward, hands last, and never play at exactly the same speed.

**Who they are:** `TEMPERS` in the same file. Ferris shows half of what Flo shows. Pip blinks too much, Vesper too little.

**How a line is meant:** `src/config/feelingData.ts`, one or more feelings per line. A test fails if a line with a face behind it has none. Passing remarks are guessed from their words.

**Look at it:** `faces.html` (also live, next to the game): pick a person, a feeling, or play all their lines.

**Changing the muscles:** `scripts/build-faces.py`. Run it again after changing a body, `lifelike.ts` or `face.ts`.

**Limits, known:** no wrinkles that come and go, no moving hair, hands use recorded gestures only, no single fingers. A photo-real face would need new head models.

### Adding a character from a photo

Anthony's wish (2026-12-24). It works like a caricature artist, not like a scanner:

1. Upload the picture in a chat with Claude and say who they should be in the game.
2. Claude turns it into a look: skin tone, hair, beard, glasses, build, age, clothes. The result is a cartoon in our style that resembles them, not a copy of their face.
3. **The photo never goes into the repository.** It's public, and so is the game.
4. **Ask the person first.** They'll be in a game anyone with the link can play, and people in it get hit by robots.

**Face shapes (2026-12-24):** `face` in a look reshapes the face the body comes with: `round`, `smile`, `nose`, `eyes`, `brows`, `shaven`. `src/people/face.ts` does it like pushing clay. Limits today: five hairstyles, brown eyes, no open smile.

### The ship and the Golden Exit (M5, 2026-12-24)

- **Three palettes, so you always know where you are:** Overtime is rust and dust; the ship is dark metal with warm lamps, wood and Nan's red runner (inside, #50 changed this); the casino is wine red, gold and pink neon under a violet night.
- **Everything is still built from code** with the level kit. The carpet, the wheel and the roulette floor are drawn on a canvas.
- **The dog** is about thirty soft shapes in nine parts, moved by sine waves. Three coats: brown, golden (good), dark with red eyes and spikes (evil).
- **The House** is only two eyes and a mouth on a wall of bulbs. It blinks. Nothing more is needed.

### How the hero changes (M4, 2026-12-24)

- **Same tools as the townspeople.** The hero is a look too, so changing him means giving the same body a new description. `src/hero/heroLook.ts` does it.
- **Lines on the skin** (Will lines, veins, wrinkles) are not a drawn picture. For every spot on the skin, `skinMarks.ts` asks where on the *body* it is. So lines run across seams, and one rule fits every body.
- **Colors:** Will is violet when neutral, light blue when good, red when evil. Halo is warm gold. Evil never uses pink: that belongs to the Morale Adjuster.

### Still Life, the painted planet (#47) · *2026-12-26, awaiting playtest*

Anthony's idea (2026-12-25): the painterly storybook style as one special planet, where everything turns into that look.

- **Everything on screen is painted**, the hero and the dog too. `src/look/brush.ts` works on the finished picture: around every spot it compares four patches and takes the color of the calmest. Edges stay, everything between becomes a dab. The dabs lie along outlines, like strokes. A second step adds the thickness of paint and the canvas. In conversations the strokes get finer, so faces still act.
- **Sky and ground are real paintings:** 11,000 and 26,000 strokes on two canvases (`src/world/canvasArt.ts`). A picture is a function: which color here, and which way does the brush run. That's why a new sky can be painted while you stand under it.
- **Bare canvas is a color, too.** Where Ida stopped you see paper and pencil lines.
- **The portrait** is the hero's own body, as old, strong, good or evil as he is now, pressed flat into a frame.
- Shapes are simple on purpose: flames for cypresses, clouds for trees. The brush does the detail.

### The Second Notice, inside (#50) · *2026-12-26, awaiting playtest*

**Decisions (Anthony, 2026-12-26):** realistic metal and machines in the whole ship, after a reference picture he sent; kitchen, bunks and lounge keep wood, fabric and warm light. She starts as a junker and gets newer as you upgrade her. Shapes flow, surfaces are sharp. This replaces "dark metal, wood and Nan's red runner" above.

| Condition | Improvements at the workbench | What you see |
|---|---|---|
| **Junker** | 0–3 | Rust, bare edges, dead lamps, loose cables, tape, a bucket, Nan's armchair as a pilot's seat. Amber screens, one without signal |
| **Patched up** | 4–8 | Clean gray, with orange and teal panels that came from other ships. Teal screens, every lamp works |
| **Flagship** | 9–12 | Pale metal, no scratches, light in every rib. Blue screens |

The rooms keep their shape. Only the condition changes, when you close the workbench. Limits: `NEWER_AT` in `src/config/flightData.ts`.

**Why it looks less like blocks**
- **One curve.** The cockpit's windows, ledges, ribs, pipes and desks are outlines pushed along the same curve. In the other rooms the walls bend into the ceiling, with a rib every 1.75 m.
- **Drawn heights.** A surface starts as a picture of how high every spot is. Light, scratches, rust and dirt are worked out from it, so they sit where they would: bare metal on edges, dirt in grooves.
- **Calculated light.** Blender follows the light through the rooms, off the walls and around the furniture, and saves the result as a picture (a light map). You and the crew still throw real shadows on it.

**Changing it:** everything is in `scripts/ship-interior/`; its README says what to run. Colors of lamps and small things: `src/world/bakedShip.ts`. Words on the screens: `src/world/shipScreens.ts`.

### Overtime, the look

Dusty red rock, a pale evening sky, low sun. Shops in worn colors with false fronts and big signs; ConEv is the only clean blue. Pink belongs to the Morale Adjuster: when the town turns pink, something is wrong.

### Gravity Well: Down the Drain (Anthony, 2026-12-28, #56)

- **Look:** the ground turns into a violet whirlpool, a twister of light and dust stands on it, pebbles are swept in; then a geyser. Chosen from five: Event Horizon (a real black hole), Written Off (paperwork), Small World (a tiny planet), Down the Drain, Breach of Contract (space cracks like glass).
- **Violet is Will's color.** Blade is orange, danger is red or purple eyes. The outline is pale violet; dashed and warm when it's at the limit of its range.
- **Order of reading:** the whirlpool's rim shows exactly how far the pull reaches. In the last 0.22 s everything draws in, a breath before the geyser.
- **Everything moves on the graphics card** (`src/fx/drain.ts`): five small shaders, no pictures. The pool is a cloth laid over the ground when it opens, so it follows steps and stops at ledges and walls.
- **Dust and pebbles** take their color from the air of the place.
- **Whoever is caught tumbles around the middle of the body** (`enemyView.ts`). Health bars stay level.

### Delegation: interns made of light (Anthony, 2026-12-28, #57)

- **They are him:** the same shapes on the same bones, in light violet, with his suit, hair, scars and weapon showing through. In one plain color they looked like undressed statues.
- **Read in a fight:** violet ring under their feet, a tag with a job title above their heads (words in `src/config/internData.ts`), violet slashes and shots. Right in front of the camera they nearly vanish. In the last second they flicker.
- **Code:** `src/hero/internView.ts`. New clothes or weapons need no work here.

## Asset pipeline

- Formats: glTF/GLB. Textures power-of-two, ≤ 2048 px (the ship's light maps: 3072).
- Sources: CC0 packs (Quaternius, Kenney, Poly Pizza), our own Blender models, AI generators for props only. No Mixamo: its files may not be passed on, and our repository is public.
- Every asset gets a `CREDITS.md` entry in the same commit.

### The starter blaster, "Return to Sender" (#52) · *2026-12-27, awaiting playtest*

**Decisions (Anthony, 2026-12-27):** he likes all five previews (Underhand, Formal Complaint, Soup of the Day, Return to Sender, Kind Regards). The parcel scanner is the starter; the others follow as weapons to buy or earn.

- **What it is:** a worn parcel scanner. Cream plastic with orange bumpers, a label printer on top, a small screen that looks back at you, a cable that isn't plugged into anything. 29 cm long.
- **Reading the heat:** one bar per step on the screen (eight), orange from 75%. The vents and the window warm up to orange. Locked, they blink. Everything is gold with double damage.
- **The shot (#54, chosen by Anthony 2026-12-28 from five previews, "Priority Mail"):** the label itself. It leaves the printer small, unfolds to 34 cm in the first few meters, flutters a little and faces the player, on a streak of green light that fades out behind it. The one that sticks says the same as the one that flew. Gold streak and a bigger label with double damage. Never red: red bolts are the robots'. A star of light at the muzzle, a beep, and the next label slides out of the printer. In a fight you read the streak first and the paper second, so the streak stays bright. *Not chosen:* bar code, rubber stamp, a real parcel, packing tape (the parcel may return for something special).
- **The labels:** RETURN TO SENDER, REFUSED, NOT AT THIS ADDRESS, POSTAGE DUE. They stick where the shot lands, on shields too.
- **Where it is:** on his left hip with the muzzle down, in his hand in 0.13 s when he aims.
- **Changing it:** shape in `scripts/guns/designs.py`, then `python3 scripts/guns/build.py D returnToSender` (four minutes; needs `pip install bpy opencv-python-headless`). Colors, words and numbers in `src/config/gunData.ts`. Where it sits in the fist and on the hip: the top of `src/hero/weaponView.ts`. A picture of any of the five: `python3 scripts/guns/shot.py <A..E> <hot 0 or 1> 40 1200 750 out.png`.

### The other four blasters (#53) · *2026-12-28, awaiting playtest*

Same rules as the starter: a real thing somebody would have lying around, worn, and you can read the heat on the gun itself.

| Gun | Made of | How it shows heat | The shot |
|---|---|---|---|
| **Formal Complaint** | Blued steel, brass, walnut; its name engraved on the barrel | One of eight cells lights up per shot, and the cylinder turns. From 75% they're red | A long, pale blue bar. The biggest flash |
| **Soup of the Day** | Copper pipe, a green enamel flask, a valve wheel | The coil glows from dark red to orange, a gauge needle climbs into the red | Six orange drops. They leave soup, noodles and carrot on the robot |
| **Underhand** | The sword's hull plates on a glowing wire, cargo-strap grip | The plates slide apart, and the wire goes from teal over white to orange. Six bars on the back fill up, teal, then orange | A thin bar that turns from teal to nearly white |
| **Kind Regards** | Teal enamel, chrome, ivory. A smile on each side | Four rings light up one by one, and with them a ring around the tail, for the one who holds it. The bulb at the tip goes from cream to orange | A blue ring that flies hole first |

- **From behind first:** the player sees the back of the gun nearly all the time. Heat has to read from there, the sides are a bonus.
- **Changing one:** shape in `scripts/guns/designs.py`, then `python3 scripts/guns/build.py <A, B, C or E> <name>` (about four minutes each). `part('...')` in there names what the game lights up or moves; `src/hero/gunModel.ts` knows what to do with `meter`, `spin`, `needle`, `plate 1` to `plate 7`, `label` and everything listed under `lights`.
- **Never glow brighter than about 1.7** in one color: above that the film look turns orange into yellow.

## Open questions

### The sword, "Overhead" (#51) · *2026-12-26, awaiting playtest*

**Decisions (Anthony, 2026-12-26):** this design from four previews (Red Ink, Night Shift, Night Shift heated, Overhead), with more glow and heat like the heated Night Shift; smaller than in the preview; it folds away smoothly, and when not in use only the hilt hangs on his hip.

- **What it is:** painted plates from an old ship's hull on a glowing teal wire, a ground steel edge, a cargo strap with a buckle for a grip. The steel has turned straw, violet and blue, as steel does after getting hot many times.
- **Size:** 1.02 m in all, blade 75 cm, handle 23 cm. The preview was 1.46 m.
- **Heat:** the edge glows red while ready, orange in a swing, nearly white at the top of a heavy. The light behind a swing is orange too; it was blue.
- **Folding:** like a carpenter's ruler, in a wave from the tip to the hand; then the stack slides into the hilt. 0.6 s to fold, 0.42 s to unfold, 0.07 s when an attack can't wait. In a swing the plates spread a little and show more wire.
- **Where it is:** in his hand while there are enemies, or for 3 seconds after a swing. Otherwise the hilt is on his right hip, also while aiming the blaster.
- **Extended Reach Program:** two more plates, a quarter more blade.
- **Changing it:** shape in `scripts/sword/model.py`, surfaces in `scripts/sword/tex.py` (run either with `python3`), colors of the glow in `src/hero/swordModel.ts`, timing in `src/config/heroAnimData.ts` under `sword`. If plates get longer, change `STEP` in `src/hero/swordFold.ts` as well.
