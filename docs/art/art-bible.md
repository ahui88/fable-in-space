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

### Hero model test (#16) · *proposed 2026-12-23, awaiting Anthony's pick*

| | **Quaternius Universal Base Characters** *(recommended)* | **KayKit Adventurers** |
|---|---|---|
| Look | Stylized human proportions | Chunky, toy-like, cartoonish |
| Bodies | 6: Teen, Regular and Superhero, each male and female; 20 hairstyles | 4 dungeon-themed characters |
| Animations | Two separate libraries, 120+ and 130+ moves, including melee combos with separate recoveries | 75, including melee, aiming, shooting and dodging |
| Size | ~13,000 triangles; 122 MB pack, to be cut down to what we use | Low-poly |
| License | CC0 | CC0 |

**Decided 2026-12-23 (Anthony): try both** (#16).

**KayKit, checked 2026-12-23:** CC0, on GitHub. Each character is one 3.6 MB file with 76 animations, 41 bones, about 6,000-7,000 triangles and separate weapon slots in each hand. No morph targets, so aging and morality would have to come from bone scaling, materials and swapped parts.

**Why Quaternius:** Teen, Regular and Superhero bodies are close to what the hero arc needs: young, adult and strong. **To find out in the test:** whether those bodies share the same mesh, so one can blend into the next. If they don't, we reshape a single body by scaling its bones, plus morph targets made in Blender.

## Asset pipeline

- Formats: glTF/GLB. Textures power-of-two, ≤ 2048 px.
- Sources: CC0 packs (Quaternius, Kenney, Poly Pizza), Mixamo animations, Blender edits by Anthony, AI generators for props only.
- Every asset gets a `CREDITS.md` entry in the same commit.

## Open questions

- Reference images / mood board for the galaxy's look.
- Hero base model: CC0 pack vs. custom Blender build.
