# Technical design

**Owner:** Gameplay Engineer · **Approver:** Anthony

## Stack

| Layer | Choice | Version |
|---|---|---|
| Engine | Babylon.js (`@babylonjs/core`) | 9.x |
| Physics | Havok (`@babylonjs/havok`) via Babylon physics v2 | 1.3.x |
| Language / build | TypeScript + Vite | TS 7, Vite 8 |
| Hosting | GitHub Pages via Actions; single-file build for sharing | |

## Code map

| Path | Responsibility |
|---|---|
| `src/main.ts` | Boot, wiring, game loop order |
| `src/core/babylon.ts` | The only Babylon import point (tree-shaking: 7.4 MB → 1.5 MB) |
| `src/core/input.ts` | Keys → actions; pointer lock with drag-look fallback |
| `src/core/physics.ts` | Havok boot (wasm inlined in single-file build) |
| `src/hero/hero.ts` | `PhysicsCharacterController` capsule + placeholder visual |
| `src/camera/chaseCamera.ts` | Over-the-shoulder camera, raycast wall collision |
| `src/world/testLevel.ts` | Gray-box test range |
| `src/ui/hud.ts` | HTML overlay HUD |
| `src/config/tuning.ts` | All feel numbers |

## Frame order (current)

Havok step → `onAfterPhysicsObservable`: input → camera look → hero step → camera follow → render → HUD → `input.endFrame()`.

## Architecture principles

See `CLAUDE.md` and GDD §5. Not built yet: fixed tick (M1 #1), Deed event bus, save system, zone loading.

## Decisions log

| Date | Decision | Why |
|---|---|---|
| 2026-12-18 | Use Babylon's `PhysicsCharacterController`, not a dynamic rigid body | Handles slopes and steps; doesn't tip over |
| 2026-12-18 | Deep imports via `src/core/babylon.ts` | Bundle 7.4 MB → 1.5 MB |
| 2026-12-18 | Physics steps with clamped frame time (≤ 1/20 s) for now | Fixed tick deferred to M1 #1 |
| 2026-12-18 | Drag-to-look fallback when pointer lock is refused | Embedded previews can block pointer lock |

## Known technical debt

- Fixed-tick simulation not yet in place (M1 #1).
- Single-file build is ~7.6 MB (Havok wasm inlined as base64); fine for now.
