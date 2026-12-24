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

_Everything not listed here is generated from code. The enemies are our own models, made by `scripts/build-enemies.py`. The hero is the Quaternius model; KayKit is only on the hero model test page (#16)._

| Asset | Source | Author | License | Used for |
|---|---|---|---|---|
| `src/assets/models/hero-kaykit.glb` | [KayKit Adventurers 1.0](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0), Rogue | Kay Lousberg | CC0 | Hero model test. Changed: props removed, 17 of 76 animations kept, clothes repainted |
| `src/assets/models/hero-quaternius.glb` | [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) (Standard), Superhero Male and one hairstyle; Universal Animation Library [1](https://quaternius.com/packs/universalanimationlibrary.html) and 2 (Standard) | Quaternius | CC0 | The hero. Changed: joined into one file, 18 animations kept, space suit painted on |

The Quaternius files came from copies in public GitHub repositories (dtrajko/MoravaEngine, Ladoladola/characteractionconcepttest, clintcan/3d-fighter), because Claude's workspace can't reach itch.io. Before a public release, download the originals and rebuild with `scripts/build-hero-models.mjs`.
