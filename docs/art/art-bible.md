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

## Asset pipeline

- Formats: glTF/GLB. Textures power-of-two, ≤ 2048 px.
- Sources: CC0 packs (Quaternius, Kenney, Poly Pizza), Mixamo animations, Blender edits by Anthony, AI generators for props only.
- Every asset gets a `CREDITS.md` entry in the same commit.

## Open questions

- Reference images / mood board for the galaxy's look.
- Hero base model: CC0 pack vs. custom Blender build.
