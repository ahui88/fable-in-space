# Fable in Space *(working title)*

A cheeky, satirical third-person action RPG in space, inspired by Fable.
Built with **Babylon.js** + **Havok physics** + **TypeScript**, running in the browser.

The full design lives in the [**Game Design Document**](docs/game-design-document.md).

## Run it locally

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install      # first time only
npm run dev      # starts the game at http://localhost:5173 with hot reload
```

Open the URL and choose New game. The game saves by itself, in your browser.
Add `?range` to the address for the test range: endless waves of robots, no story.

Add `?playtest` for the playtest panel (P): be wicked or good at once, go anywhere, fight the final boss. It keeps its own save.

| Key | Action |
|---|---|
| WASD / arrows | Move (relative to the camera) |
| Mouse | Look (click the game first; Esc releases the mouse) |
| Shift | Sprint (while moving forward) |
| Space | Jump |
| Left mouse | Blade; keep holding for a heavy. While aiming: fire |
| Right mouse (hold) | Aim |
| Left Alt | Dodge |
| E | Parry |
| Q | Gravity Well |
| F | Talk, use (test range: start the next wave) |
| 1 2 3 4 | Nod, dance, mock, threaten |
| U | Upgrades |
| C | Your hero: how you look, and what you wear |
| J | Jobs, shops, and who likes you |
| M | Sound on/off |
| ` (backtick) | List of keys and debug readout |

**In space:** the mouse steers, left click shoots, right click launches junk, Space or Left Alt rolls, Shift boosts, Q dumps the trash, W and S change speed.

Every key can be changed in Settings.

### On a phone or tablet

Open the same link. Touch controls appear by themselves; it plays best sideways.
Left thumb moves (push past the edge to sprint), right thumb looks around and taps the buttons. AIM switches on and off, and BLADE becomes FIRE.
On a computer, add `?touch` to the address to try them with the mouse.

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Production build into `dist/` (what GitHub Pages serves) |
| `npm run build:single` | One self-contained `dist-single/index.html` you can send to anyone |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Check the TypeScript for errors without building |

## Sharing with friends

Every push to `main` deploys automatically to GitHub Pages
(one-time setup: repo **Settings → Pages → Source: GitHub Actions**).
Your link will be `https://<your-username>.github.io/<repo-name>/`.

## Project layout

```
src/
  main.ts              Entry point: creates the scene and runs the game loop
  config/tuning.ts     ★ Every "feel" number (speeds, jump, camera). Start tweaking here.
  core/babylon.ts      The one place Babylon.js is imported from (keeps the bundle small)
  core/input.ts        Keys → actions ("jump", "sprint"); gamepad slots in here later
  core/physics.ts      Boots the Havok physics engine
  hero/hero.ts         Player character: physics capsule + animated model
  camera/chaseCamera.ts  Over-the-shoulder third-person camera with wall collision
  world/testLevel.ts   Gray-box test range (stairs, ramp, wall, crates)
  ui/hud.ts            Crosshair, controls help, debug readout
```

## The studio

This is a solo project run like a small studio. **Anthony is Creative Director and Executive Producer.** Claude works as six specialist roles defined in `.claude/agents/`: Producer, Lead Game Designer, Gameplay Engineer, Technical Artist, Narrative Designer, and QA & Playtest Lead. Each role owns a doc in `docs/`. See [`CLAUDE.md`](CLAUDE.md) for the full guide and the feature pipeline (spec → approve → build → QA → playtest → retro).

## How we work

At the start of each task (GitHub issue), Anthony picks how it gets built:
**Watch** (Claude builds and explains) · **Code with guidance** (Anthony writes it, Claude coaches) · **Just build it** (Claude builds it quietly).
After each session, add a few lines to [`DEVLOG.md`](DEVLOG.md).

Asset sources and licenses are tracked in [`CREDITS.md`](CREDITS.md).
