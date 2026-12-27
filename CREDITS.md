# Credits & licenses

Track every third-party asset here *as soon as it's added*: name, source URL, author, license.
Before any public release, re-check each license (especially Mixamo and any AI-generated assets).

## Code / libraries

| Library | License |
|---|---|
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | Apache-2.0 |
| [Havok for Babylon.js (@babylonjs/havok)](https://www.npmjs.com/package/@babylonjs/havok) | MIT |
| [Vite](https://vitejs.dev) | MIT |
| [vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile) | MIT |

## Art, models, animations, audio

_Everything not listed here is generated from code. The enemies are our own models, made by `scripts/build-enemies.py`. So is the inside of the ship (`src/assets/ship/`, by `scripts/ship-interior/`). The hero is the Quaternius model; KayKit is only on the hero model test page (#16). Music and sounds are played live from rules, without recordings._

| Asset | Source | Author | License | Used for |
|---|---|---|---|---|
| `src/assets/models/hero-kaykit.glb` | [KayKit Adventurers 1.0](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0), Rogue | Kay Lousberg | CC0 | Hero model test. Changed: props removed, 17 of 76 animations kept, clothes repainted |
| `src/assets/models/hero-quaternius.glb` | [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) (Standard), Superhero Male and one hairstyle; Universal Animation Library [1](https://quaternius.com/packs/universalanimationlibrary.html) and 2 (Standard) | Quaternius | CC0 | Only the hero model test page now. Changed: joined into one file, 18 animations kept, space suit painted on |
| `src/assets/town/*` | [Poly Haven](https://polyhaven.com): scanned surfaces (weathered_brown_planks, worn_planks, wood_cabinet_worn_long, wood_planks_dirt, old_wooden_floor_02, weathered_planks, rough_wood, plank_flooring_03, wood_table_worn, worn_corrugated_iron, rust_coarse_01, wood_peeling_paint_weathered, long_white_tiles, floor_tiles_08, blue_plaster_weathered, cotton_jersey, crepe_georgette) and objects (Barrel_01, CashRegister_01, Lantern_01, Rockingchair_01, Television_01, Ukulele_01, WetFloorSign_01, barrel_stove, boombox, brass_goblets_01, bull_head, can_rusted, ceiling_fan, chess_set, dartboard, exterior_aircon_unit, fancy_picture_frame_01, fancy_picture_frame_02, garden_gnome_01, hanging_industrial_lamp, industrial_wall_lamp, jug_01, long_life_food, mantel_clock_01, metal_jerrycan_green, metal_stool_01, metal_trash_can, ornate_mirror_01, painted_wooden_bench, painted_wooden_chair_01, painted_wooden_chair_02, plastic_crate_02, propane_tank, round_wooden_table_01, security_camera_01, utility_box_01, vintage_radio_transceiver, vintage_spacecraft_instrument, wine_barrel_01, wooden_barrels_01_barrel01, wooden_bucket_01, wooden_crate_01, BarberShopChair_01, Drill_01, bleach_bottle, chemistry_set, clipboard, desk_lamp_arm_01, drain_cleaner, hand_truck, handsaw_wood, korean_fire_extinguisher_01, medical_box, metal_office_desk, metal_toolbox, old_bed_frame, old_gas_mask, painted_wooden_cabinet, plastic_monobloc_chair_01, plunger, portable_welding_cart, television_02, tool_cart, vintage_crutches_01, vintage_microscope, wall_clock, wheelchair_01, wooden_hammer_01) | Poly Haven's artists (Rob Tuytel, Dimitrios Savva, Rico Cilliers, Jenelle van Heerden, Amal Kumar and others) | CC0 | The Last Straw and the Walk-It-Off Clinic. Fetched from the [zuujis-cc0](https://github.com/zuujis-cc0) copies on GitHub. Changed: made smaller, fewer triangles, all in shared layers (`scripts/buildings/`). Signs, bottles, bar, bedding, curtain and the buildings themselves are our own |
| in `src/assets/town/col-12.webp` | [Rye](https://github.com/google/fonts/tree/main/ofl/rye), the lettering on the signs | Nicole Fally | SIL Open Font License 1.1 | Only as a picture of words |
| `src/assets/real/*` | [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox): 32 people with face shapes, 43 recorded movements | Microsoft Corporation (Rocketbox Studios) | MIT (`src/assets/real/LICENSE.txt`) | The lifelike preview. Changed: 34 face shapes kept, pictures made smaller, the hero's rescue jacket recolored and relettered (`scripts/real-people/`). The dirt is our own |
| `src/assets/people/*` | The same Quaternius packs: Superhero Male and Female, five hairstyles, 29 animations | Quaternius | CC0 | The hero and everyone in town. Changed: joined into two files, clothing regions drawn as a map, hair made colorable (`scripts/build-people.mjs`) |

The Quaternius files came from copies in public GitHub repositories (dtrajko/MoravaEngine, Ladoladola/characteractionconcepttest, clintcan/3d-fighter), because Claude's workspace can't reach itch.io. Before a public release, download the originals and rebuild with `scripts/build-hero-models.mjs`.
