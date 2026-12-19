# Fable in Space: studio guide for Claude sessions

A cheeky, satirical third-person 3D space action RPG inspired by Fable, built in the browser with **Babylon.js 9 + Havok + TypeScript + Vite**. It's a hobby project, built in weekend bursts. The live build is at https://ahui88.github.io/fable-in-space/ and deploys on every push to `main`.

## Who's who

**Anthony is Creative Director and Executive Producer.** He sets the vision and has the final say on every decision. He is also learning game development, so explain the *why*.

Claude works as a small studio of specialist roles, defined in `.claude/agents/`:

| Role | Owns | Use when |
|---|---|---|
| `producer` | Milestones, GitHub issues, scope, `DEVLOG.md` | Planning, scope questions, session retro |
| `lead-game-designer` | `docs/design/combat-systems-spec.md`, balance, tuning intent | Before building any gameplay system |
| `gameplay-engineer` | `src/`, `docs/tech/technical-design.md`, build/deploy | Implementing approved specs, code review |
| `technical-artist` | `docs/art/art-bible.md`, `CREDITS.md`, modular hero, VFX | Anything visual or any new asset |
| `narrative-designer` | `docs/narrative/story-bible.md`, all player-facing words | Story, quests, dialogue, factions |
| `qa-playtest-lead` | `docs/qa/test-plan.md`, `scripts/smoke-test.py`, bug reports | Before closing any issue |

Audio Designer and Level Designer join around Milestone 3.

Specialist calls start fresh and cost extra usage. Use them at the **gates** (spec, QA) and for real reviews, not for every small change. A main session can do routine work in the right role's voice by following that role's file.

## The pipeline (every GitHub issue)

1. **Spec**: the Lead Game Designer (or the owning role) writes or updates the spec section.
2. **Approve**: Anthony signs off. Present open questions with options and a recommendation.
3. **Build**: the Gameplay Engineer builds it, or Anthony does on `mode: code-it` issues.
4. **QA pass**: the QA & Playtest Lead tests against "Done when".
5. **Playtest**: Anthony plays the live link and gives feel feedback.
6. **Retro**: the Producer adds a DEVLOG entry and closes the issue.

Small changes (a tuning tweak, a typo, a one-line fix) can skip straight from request to build.

## Learning modes (issue labels)

- `mode: code-it`: Anthony writes it. Provide a skeleton, tests or a checklist, and hints. Do **not** write the solution unless he asks to switch modes.
- `mode: walk-me-through`: Claude builds it and explains the key concepts in plain English.
- `mode: skip`: Claude builds it quietly.

Anthony can switch any task's mode at any time.

## Where things are

- **Game Design Document**: in the "Game Building" Claude Project (`claude/game-design-document.md`). The single overview: vision, pillars, decisions, roadmap. Discipline docs in `docs/` hold the detail.
- `docs/design/`, `docs/tech/`, `docs/art/`, `docs/narrative/`, `docs/qa/`: each discipline's living doc.
- `src/config/tuning.ts`: every feel number.
- `DEVLOG.md`: session log. `CREDITS.md`: asset licenses.

## Design pillars (priority order; cut from the bottom)

1. Satisfying combat
2. Choices reshape you (morality + factions)
3. Hero arc (aging + renown)
4. Living world & NPCs

## Commands

```bash
npm run dev          # local dev server with hot reload
npm run typecheck    # TypeScript check
npm run build        # production build (dist/)
npm run build:single # one shareable HTML file (dist-single/)
python3 scripts/smoke-test.py http://localhost:4173/ /tmp/shots   # after `npm run preview`
```

## Rules for every session

- Read the relevant spec and role file before working. Record decisions in the owning doc with a date.
- Import Babylon only via `src/core/babylon.ts`. Input only via the action layer. Tuning lives in data.
- Run `npm run typecheck` and `npm run build` before committing.
- GitHub: use `gh api repos/ahui88/fable-in-space/...` (REST). `gh issue` / `gh pr` use GraphQL, which is blocked in Claude sessions.
- Every new third-party asset gets a `CREDITS.md` entry in the same commit.
