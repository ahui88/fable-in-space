# Game Design Document — "Fable in Space" (working title)

_Living document. Last updated: 2026-12-24. Owner: Anthony Hui. Lives in the repo at `docs/game-design-document.md` (moved from the "Game Building" Claude Project on 2026-12-19)._

## 1. Vision
A cheeky, satirical, third-person 3D action RPG set in space. You start as a nobody and grow old and famous. Your choices visibly reshape your body, your reputation, and the galaxy's opinion of you. It's Fable's soul in a mock-corporate sci-fi galaxy, playable in a desktop browser.

**Purpose:** fun to play ourselves, shareable with friends via a link, and a vehicle for learning game dev.

## 2. Design pillars (in build priority order)
All four stay. We polish them in this order rather than all at once.

1. **Satisfying combat** — the polish priority right after the foundation is built
2. **Choices reshape you** — morality and factions, visible transformation, NPC reactions
3. **Hero arc** — aging + renown, from nobody to legend
4. **Living world & NPCs** — reactive townsfolk, property, jobs, relationships

When scope gets tight, cut from the bottom of this list first.

## 3. Core decisions

| Area | Decision |
|---|---|
| Genre / reference | Action RPG, Fable-inspired |
| Setting / tone | Space / sci-fi; cheeky & satirical |
| Session model | Long save-file game |
| Time model | Real-time |
| Players | Single-player only (no server) |
| Platform | Desktop browser (primary). Phones and tablets: playable with touch controls, for testing (2026-12-24) |
| Visuals | Lifelike (Anthony, 2026-12-27 to 2027-01-01): photographed surfaces, light worked out beforehand, scanned-looking people, a clock that moves the sun. The dog stays a cartoon and Still Life stays painted. Good and evil change how the hero sees the world. Before that: Good and evil change how the hero sees the world: gritty used future to sleek retro sci-fi (2026-12-25). See the art bible |
| Camera | Third-person chase cam |
| World structure | Ship hub + hopping between self-contained planets/stations |
| Combat | Full Fable trio: energy blade (Strength), blasters (Skill), psionics/tech powers (Will) |
| Targeting | Free aim (see note in §4.1) |
| Controls | Keyboard and mouse, controller (2026-12-31), touch |
| Morality | Both: personal good/evil axis + per-faction reputation |
| Hero arc | Aging + renown (titles, fame, NPC recognition) |
| Progression | Fable XP pools: using melee/ranged/powers earns that pool's XP |
| Transformation | Morality look + stat-driven body + scars & cybernetics + gear/cosmetics |
| NPC interaction | Both: emotes/expressions for ambient play, dialogue choices for quests |
| Ship | Walkable home base + full space combat (space combat is a late milestone) |
| Death | Lasting scars: you survive, but defeats leave permanent marks or consequences |
| Audio | Our own recorded files (2027-01-01): a caper score that adds instruments as trouble grows, designed effects, a background for every place. The old sounds made live by the browser stand in until the files have arrived |
| Hero | One set hero, the player picks a name. Every character's look is data, so new people (also from photos) can be added (2026-12-24) |
| Premise | The Cargo Hauler, first planet: a mining town on strike (2026-12-24). See the story bible |

## 4. Systems

### 4.1 Combat (priority pillar)
- Three styles, freely mixed: **blade** (combos, heavy attacks, parry), **blaster** (over-the-shoulder free aim), **powers** (cooldown or energy-based psionics/tech).
- Dodge roll with brief invulnerability frames.
- **Free-aim note:** free aim works well for blasters and powers, but pure free-aim melee tends to feel whiffy. Plan: melee gets a *soft target assist* (attacks magnetize toward the nearest enemy in front of you). This keeps free aim for ranged while making blades feel good. Revisit after playtesting M1.
- Hit feedback ("juice"): hit-stop, camera shake, knockback, damage numbers, enemy flash.
- **Controls (decided 2026-12-18):** LMB = blade (keep holding for heavy); hold RMB = aim blaster, then LMB fires while aiming. Dodge = Left Alt, sprint = Shift. Powers on keys (first: Q). Key binds become changeable in a settings menu in M3.
- **First psionic power: Gravity Well** — Q shows where, a click opens it (since 2026-12-28): the ground becomes a whirlpool that lifts nearby enemies and debris into a twister, then a geyser throws them out. Combos with blade and blaster.
- **Second power: Delegation** (2026-12-28) — V calls two interns made of light who copy your swings and shots.
- **Power cost: cooldowns** — each power has its own timer (no psi energy bar for now).
- **First enemies:** *Rusher bot* (charges and melees, tests dodge + blade) and *Hover drone* (keeps distance and shoots, tests blaster / closing the gap).
- **Movement tuning (playtest):** speeds and camera feel good; jump raised to ~1.45 m. Add coyote time + jump buffering in M1; "human" feel (anticipation, apex hang, landing squash) comes with M2 animation.

### 4.2 Progression — Fable XP pools
- Melee hits earn Strength XP, blaster hits earn Skill XP, power use earns Will XP. Small general XP goes to the hero's level/renown.
- Each pool is spent on its own upgrade tree.
- Stat growth feeds the visual transformation (§4.4).

### 4.3 Morality & factions
- **Personal alignment:** a single good↔evil axis (e.g. −100 to +100).
- **Faction reputation:** a separate standing per faction (factions to be defined).
- Every meaningful act is a **Deed event** (e.g. `{ type: "spared_enemy", alignment: +5, factions: { rebels: +10, corp: -5 } }`). One event bus feeds morality, factions, renown, NPC memory, and gossip, so all those systems stay consistent.

### 4.4 Modular hero & transformation
The hero is a **modular character from day one**:
- **Morph targets** for body shape (Strength → bulk, Skill → lean/tall, age → aging stages).
- **Decided 2026-12-24 (Anthony):** power costs years. Buying upgrades makes you older, as in the first Fable; a refund gives the years back. The morality look is bold: halo and glow against red eyes, veins and sparking tech.
- **Material/texture layers** for morality (good: clean glow tech; evil: corrupted cybernetics, red eyes, dark aura), Will markings (glowing psionic lines), and scars.
- **Attachment sockets** for gear, implants, and cybernetics.
- Aging: 22 at the start, 70 with every upgrade bought.

### 4.5 Hero arc — aging + renown
- Start as a nobody: a broke cargo hauler (decided 2026-12-24).
- Renown grows with deeds; it unlocks titles, NPC recognition, and maybe statues/holo-billboards.
- Visible aging over the course of the game.

### 4.6 NPCs & interaction
- **Emotes/expressions** (flirt, threaten, mock, applaud, etc.) shift individual NPC opinion; cheap to build and very on-tone.
- **Dialogue choices** (good / evil / funny) for quests and key characters.
- NPCs remember the hero's deeds and react (cheer, flee, comment).

### 4.7 Living world (roadmap)
- **Decided 2026-12-24 (Anthony):** four kinds of work (bounties, cargo runs, bartending, mining), shops you buy and set prices for, and *subtle* reactions: different remarks and prices, nobody cheers or runs away.
- Own property & businesses (station shops, cantinas, homes; rent; pricing)
- Jobs & side activities (bounties, cargo runs, smuggling, mini-games)
- Reactive townsfolk + gossip that spreads between planets
- **Decided 2026-12-25 (Anthony):** you can court Nessa, Vesper, Dr. Maybe and Ferris, up to marriage (no children). Fame shows as statues and billboards. Not chosen: picking your own title, fans, rivals.

### 4.8 Ship
- **Decided 2026-12-24 (Anthony):** a dog-like companion, a relative and recruited friends live on board; the second planet is a casino resort.
- **Walkable interior** = the "Fable house": decorate it, crew hangs out there. Travel via galaxy map.
- **Decided 2026-12-25 (Anthony):** full space combat, as arcade dogfights with ship upgrades.

### 4.9 Death — lasting scars
- On defeat you are knocked out and wake up somewhere safe.
- Each defeat leaves a permanent scar or cybernetic replacement, and can carry a small story/reputation consequence.
- Design guardrail: consequences should be interesting, not punishing.

## 5. Tech stack & architecture

| Layer | Choice |
|---|---|
| Engine | Babylon.js (rendering, animation blending, morph targets, inspector) |
| Physics | Havok (Babylon's physics plugin) |
| Language / build | TypeScript + Vite |
| Repo / workflow | GitHub repo; built with Claude Code (VS Code extension, local clone); run locally with one command |
| Hosting (sharing) | GitHub Pages or itch.io (static, free) |
| Assets | CC0 packs (Quaternius, Kenney, Poly Pizza); robots and props modeled in Blender by script (Claude) or by hand (Anthony, coached), AI 3D generators for props (check licensing) |

**Architecture principles**
1. **Game state separate from rendering:** plain data + systems that update it, which makes saves, testing, and balancing easy.
2. **Data-driven content:** quests, dialogue, items, enemies, and upgrade trees live in JSON/YAML, not code.
3. **Deed event bus:** one source of truth for consequences (§4.3).
4. **Input abstraction:** game code reads *actions* ("attack", "dodge"), not keys, so gamepad support is a drop-in later.
5. **Fixed-tick simulation** for consistent behavior across machines.
6. **Versioned save format** from the first save, so old saves don't break as the game grows.
7. **Zone-based loading:** each planet/station/ship interior is its own scene, loaded on travel.

**Asset licensing note:** keep a `CREDITS.md` listing every asset's source and license from day one; check any AI tool's terms before any public release. **No Mixamo** (2026-12-24): its raw files may not be passed on, and our repository is public.

## 6. Workflow

**Studio structure (set up 2026-12-18):** Anthony is Creative Director + Executive Producer (vision, final say). Claude works as six specialist roles defined in the repo's `.claude/agents/`, each owning a doc in `docs/`:

| Role | Owns |
|---|---|
| Producer | Milestones, GitHub issues, scope, DEVLOG |
| Lead Game Designer | `docs/design/combat-systems-spec.md`, balance, tuning intent |
| Gameplay Engineer | `src/`, `docs/tech/technical-design.md`, build/deploy |
| Technical Artist | `docs/art/art-bible.md`, CREDITS, modular hero, VFX |
| Narrative Designer | `docs/narrative/story-bible.md`, all player-facing words |
| QA & Playtest Lead | `docs/qa/test-plan.md`, smoke test, bug reports |

Audio Designer and Level Designer join around M3. **Feature pipeline:** spec → Anthony approves → build → QA pass → Anthony playtests → retro in DEVLOG. Small changes skip to build. The main session plays the roles itself; a separate specialist agent is used only for the QA pass on finished features (simplified 2026-12-22). This GDD stays the overview; detail lives in the discipline docs. The repo's `CLAUDE.md` explains all of this to any new session. Team chart: "Fable in Space studio team" whiteboard (on claude.ai).

**Learning modes:** no task has a mode in advance. When each task starts, Claude asks Anthony to choose one (decided 2026-12-18):
- **Watch**: Claude builds it while Anthony watches, explaining as it goes
- **Code with guidance**: Anthony writes it with coaching
- **Just build it**: Claude builds it quietly

**Cadence:** weekend bursts. Milestones are sized to ~1 weekend each, and every session ends with something playable.

**Tracking:**
- This **GDD** (`docs/game-design-document.md` in the repo): design, decisions, and roadmap
- **GitHub Issues + Milestones** in the repo: the task list, each issue tagged with its learning mode
- **`DEVLOG.md`** in the repo: a few lines per session on what was built, what was learned, and what's next, so we can pick up cold

## 7. Roadmap (each ≈ 1–3 weekends)

| # | Milestone | Done when |
|---|---|---|
| M0 ✅ | **Setup** (done 2026-12-18) | Repo + Vite/TS/Babylon/Havok running; capsule hero walks around a test plane; deployed to a shareable link |
| M1 ✅ | **Hero & combat gray box** (done 2026-12-23) | Chase cam; move/sprint/dodge; blade combo; free-aim blaster; one psionic power; 2 enemy types; health and hit feedback **with basic hit sounds** |
| M2 | **Combat polish** *(priority pillar)*, built 2026-12-24, awaiting playtest | **First, a small test: one hero model that animates, bulks up, ages and holds an attachment, before committing to it**; animated hero; combos and parry; enemy variety + mini-boss; XP pools earned by use; first upgrade trees |
| M3 | **Vertical slice**, built 2026-12-24, awaiting playtest | One small planet zone; one hub NPC with dialogue + emotes; one quest with a moral choice; alignment + 1–2 factions; save/load; scar-on-defeat; **settings menu with changeable key binds**; fuller SFX + first music |
| M4 | **Modular hero & transformation**, built 2026-12-24, awaiting playtest | Morph targets for stats/age; morality look; scars/cybernetics; gear sockets; first aging stage change |
| M5 | **Ship hub & travel**, built 2026-12-24, awaiting playtest | Walkable ship interior; galaxy-map travel; second planet; more factions |
| M6 | **Living world I**, built 2026-12-25, awaiting playtest | Reactive townsfolk + gossip; jobs/side activities; property ownership |
| M7 | **Living world II**, built 2026-12-25, awaiting playtest | Four people to court and marry; statues and billboards |
| M8 | **Space combat**, built 2026-12-25, awaiting playtest | Arcade dogfights on ordinary flights, ship upgrades, "Look for trouble" |
| M10 | **A new look**, built 2026-12-25, awaiting playtest | Every place, ship, robot and person in the new look; the view follows good and evil; can be switched off |
| M11 | **Faces that act**, built 2026-12-26, awaiting playtest | 23 face muscles, 18 feelings, real eye movement, lips that match the words, breath and posture for everyone |
| M12 | **The painted planet** (idea: Anthony), built 2026-12-26, awaiting playtest | Still Life: a side trip where everything is a painting and you fill in what's missing. Three endings |
| M13 | **One thing at a time** (Anthony, 2026-12-26: story on hold, first mechanics, look and skills). The ship inside, then weapons one by one, starting with the sword (#51) and the starter blaster (#52), built 2026-12-26 and 27, awaiting playtest. Four more blasters to buy or earn, each with its own way of shooting (#53), built 2026-12-28 | Two levels, real furniture and light, and things to do at home: sleep, eat, sit down to fly, train. A smaller, hotter sword that folds into its hilt |
| M14 | **Lifelike** (Anthony, 2026-12-27 on), built 2026-12-27 to 2027-01-01, awaiting playtest | Every place, person and robot redone; buildings you can walk into; the casino as a lakeside villa; Head Office as a happy campus; space as it looks; six bosses with their own trick |
| M15 | **Big moments and sound** (Anthony, 2027-01-01), built 2027-01-01, awaiting playtest | Camera work for boss entrances, last blows and the endings (can be switched off); the caper score; new effects; controller, vibration, text size, color-blind help, speed report |
| M9 | **The final chapter**, built 2026-12-25, awaiting playtest | Head Office, four endings, an epilogue from your choices, credits |
| Next | **Full playthrough and review** (Anthony, 2026-12-25: review when the whole game is ready) | Feel, balance and story notes from one complete game |

**M1 build order (decided 2026-12-22): reach a real fight as early as possible.** Aim & input (#3) → blade (#4) → health (#6) → Rusher bot with its stats and damage numbers (#8, #9) → dodge (#12) → hit feedback and sounds (#10) → *playtest: is this fight fun?* → blaster (#5) → Hover drone → Gravity Well (#7) → XP pools (#11).

## 8. Open questions (next design round)
- Working title
- ~~Main villain~~ **Decided 2026-12-25 (Anthony):** nobody. The company runs on memos answering memos. Not chosen: a third quest planet, New Game Plus.
- More factions than miners and company
- Psionic powers list and blaster/blade variety
- What scars change besides your looks and your wallet
