# Combat & systems spec

**Owner:** Lead Game Designer · **Approver:** Anthony (Creative Director)
Living document. Each feature gets a section: player fantasy, rules, numbers, edge cases, "Done when", open questions. Overview and pillars live in the GDD.

---

## Decisions log

| Date | Decision |
|---|---|
| 2026-12-18 | Combat mix: energy blade (Strength), blaster (Skill), psionic powers (Will), Fable trio |
| 2026-12-18 | Targeting: free aim for blaster and powers; **soft-target assist** for blade swings |
| 2026-12-18 | Controls: LMB = blade; hold RMB = aim, LMB fires blaster while aiming; Q = first power |
| 2026-12-18 | First psionic power: **Gravity Well** |
| 2026-12-18 | Power cost: **per-power cooldowns** (no psi energy bar for now) |
| 2026-12-18 | First enemies: **Rusher bot** and **Hover drone** |
| 2026-12-18 | Progression: Fable-style use-based XP pools (Strength / Skill / Will) |
| 2026-12-18 | Death: lasting scars (knocked out, wake up safe, permanent mark or consequence) |
| 2026-12-18 | Movement playtest: speeds and camera good; jump raised to ~1.45 m (`jumpSpeed` 7.2, gravity 18) |

## Movement (M0, shipped)

| Value | Current | Notes |
|---|---|---|
| Walk speed | 5.0 m/s | Feels good (playtest 2026-12-18) |
| Sprint speed | 9.0 m/s | Forward only |
| Jump height | ~1.45 m | jumpSpeed² / (2 × gravity) |
| Gravity | 18 m/s² | Snappier than Earth's 9.81 |
| Step height | 0.45 m | Stairs walkable |
| Max walkable slope | 50° | |

**Next (M1 #2):** coyote time and jump buffering, ~0.1 s each, *to tune*.
**Later (M2):** "human" feel through animation: anticipation, apex hang, landing squash.

---

## Sections to write before building (M1)

- [ ] Combat input & aim mode (#3)
- [ ] Energy blade: combo timings, heavy attack, assist cone and range (#4)
- [ ] Blaster: fire rate, projectile speed, heat per shot, overheat (#5)
- [ ] Health & damage model (#6)
- [ ] Gravity Well: pull radius and strength, duration, pop damage, cooldown (#7)
- [ ] Rusher bot and Hover drone behavior and stats (#8, #9)
- [ ] Hit feedback values: hit-stop frames, shake, knockback (#10)
- [ ] XP pool gain rates (#11)
