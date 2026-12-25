# Art bible

**Owner:** Technical Artist · **Approver:** Anthony

## Direction (decided)

- **Style:** 3D, low-poly / stylized. Placeholder shapes until a milestone calls for real art (hero model in M2).
- **Tone:** cheeky and satirical. Readable silhouettes, playful exaggeration, not gritty realism.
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
- **Blade:** in the right hand. Short and turned away from the body at rest (or running would swing it through his face), full length in a fight. It leaves a trail of light only while it can hurt someone.
- **Blaster:** replaces the blade while aiming. The tip turns red when overheated, gold with double damage.

### The robots (2026-12-24)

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

### Adding a character from a photo

Anthony's wish (2026-12-24). It works like a caricature artist, not like a scanner:

1. Upload the picture in a chat with Claude and say who they should be in the game.
2. Claude turns it into a look: skin tone, hair, beard, glasses, build, age, clothes. The result is a cartoon in our style that resembles them, not a copy of their face.
3. **The photo never goes into the repository.** It's public, and so is the game.
4. **Ask the person first.** They'll be in a game anyone with the link can play, and people in it get hit by robots.

**Face shapes (2026-12-24):** `face` in a look reshapes the face the body comes with: `round`, `smile`, `nose`, `eyes`, `brows`, `shaven`. `src/people/face.ts` does it like pushing clay. Limits today: five hairstyles, brown eyes, no open smile.

### The ship and the Golden Exit (M5, 2026-12-24)

- **Three palettes, so you always know where you are:** Overtime is rust and dust; the ship is dark metal with warm lamps, wood and Nan's red runner; the casino is wine red, gold and pink neon under a violet night.
- **Everything is still built from code** with the level kit. The carpet, the wheel and the roulette floor are drawn on a canvas.
- **The dog** is about thirty soft shapes in nine parts, moved by sine waves. Three coats: brown, golden (good), dark with red eyes and spikes (evil).
- **The House** is only two eyes and a mouth on a wall of bulbs. It blinks. Nothing more is needed.

### How the hero changes (M4, 2026-12-24)

- **Same tools as the townspeople.** The hero is a look too, so changing him means giving the same body a new description. `src/hero/heroLook.ts` does it.
- **Lines on the skin** (Will lines, veins, wrinkles) are not a drawn picture. For every spot on the skin, `skinMarks.ts` asks where on the *body* it is. So lines run across seams, and one rule fits every body.
- **Colors:** Will is violet when neutral, light blue when good, red when evil. Halo is warm gold. Evil never uses pink: that belongs to the Morale Adjuster.

### Overtime, the look

Dusty red rock, a pale evening sky, low sun. Shops in worn colors with false fronts and big signs; ConEv is the only clean blue. Pink belongs to the Morale Adjuster: when the town turns pink, something is wrong.

## Asset pipeline

- Formats: glTF/GLB. Textures power-of-two, ≤ 2048 px.
- Sources: CC0 packs (Quaternius, Kenney, Poly Pizza), our own Blender models, AI generators for props only. No Mixamo: its files may not be passed on, and our repository is public.
- Every asset gets a `CREDITS.md` entry in the same commit.

## Open questions

- Reference images / mood board for the galaxy's look.
