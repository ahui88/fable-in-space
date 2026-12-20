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
| 2026-12-18 | Approved #3–#5 spec. Dodge = **tap Shift** (hold = sprint). Heavy = **hold LMB**. Aim movement = **60% strafe**. Mid-air blade = **one light slash**, with richer air moves as future upgrade-tree unlocks |
| 2026-12-20 | Jump feel approved after playtest: coyote time 0.1 s, jump buffer 0.1 s (#2) |

## Movement (M0, shipped)

| Value | Current | Notes |
|---|---|---|
| Walk speed | 5.0 m/s | Feels good (playtest 2026-12-18) |
| Sprint speed | 9.0 m/s | Forward only |
| Jump height | ~1.45 m | jumpSpeed² / (2 × gravity) |
| Gravity | 18 m/s² | Snappier than Earth's 9.81 |
| Step height | 0.45 m | Stairs walkable |
| Max walkable slope | 50° | |
| Coyote time | 0.1 s | Jump still works just after leaving a ledge; never a double jump |
| Jump buffer | 0.1 s | A jump pressed just before landing fires on landing |

**Later (M2):** "human" feel through animation: anticipation, apex hang, landing squash.

---

## Combat input & aim mode (#3) · **approved 2026-12-18**

**Player fantasy:** switch from brawler to gunslinger in an instant. Blade by default, blaster the moment you raise your aim.

### Stances

| Stance | Enter / exit | LMB | Movement | Camera |
|---|---|---|---|---|
| **Ready** (default) | — | Blade light attack; *hold* for heavy | Full speed, sprint allowed | Normal chase cam |
| **Aim** | Hold RMB / release | Fire blaster (hold = auto-fire) | Strafe at 60% walk (3.0 m/s), no sprint; hero faces the crosshair | Zoomed over-shoulder |

`Q` throws Gravity Well toward the crosshair in either stance (spec in #7).

### Aim camera

| Value | Ready | Aim | Notes |
|---|---|---|---|
| Distance | 5.2 m | 2.6 m | |
| Shoulder offset | 0.85 m | 0.65 m | |
| FOV | 0.95 rad | 0.75 rad | ~1.3× zoom |
| Blend time | — | 0.12 s in / 0.15 s out | Eased |
| Mouse sensitivity | 1.0× | 0.7× | Finer aim |

Crosshair: small dot in Ready; in Aim it grows to a ring and turns red over an enemy.

### Input rules
- **Input buffer 0.15 s:** an attack pressed slightly early (during recovery or landing) fires as soon as it can.
- Entering Aim cancels sprint. Aim works mid-air (you can shoot while jumping).
- Releasing RMB mid-burst stops firing immediately.
- **Dodge:** tap Shift (spec below, issue #12).

### Dodge roll (#12)

| Value | Number | Notes |
|---|---|---|
| Input | Tap Shift (released within 0.2 s) | Holding Shift longer = sprint |
| Direction | Movement input, or backward if none | Relative to the camera |
| Distance / duration | 4 m over 0.35 s | *to tune* |
| Invulnerability (i-frames) | 0.05–0.30 s into the roll | Hits pass through you |
| Cooldown | 0.5 s after the roll ends | Prevents roll spam |
| Cancels | Blade recovery, blaster firing | Not attack windups |

Works on the ground only in M1. An air dash is an upgrade-tree candidate.

### Done when
- Holding RMB blends the camera in under 0.15 s, and LMB fires the blaster only while aiming.
- LMB in Ready swings the blade; holding it charges a heavy.
- No raw key checks in game code: all of this goes through the action layer.

---

## Energy blade (#4) · **approved 2026-12-18**

**Player fantasy:** a fast, weighty energy-blade dance where every swing feels like it was meant to land.

### Light combo (tap LMB)

| Hit | Windup | Active | Recovery | Damage | Reach / arc | Lunge |
|---|---|---|---|---|---|---|
| 1 | 0.10 s | 0.08 s | 0.22 s | 10 | 2.2 m / 100° | 0.6 m |
| 2 | 0.10 s | 0.08 s | 0.22 s | 10 | 2.2 m / 100° | 0.6 m |
| 3 (finisher) | 0.18 s | 0.10 s | 0.40 s | 20 + knockback 4 m/s | 2.4 m / 160° | 0.9 m |

- **Combo window:** pressing LMB during the last 60% of a hit's recovery chains the next hit. Otherwise the combo resets 0.5 s after the last hit.
- Full combo: 40 damage in ~1.5 s (~27 damage/s).

### Heavy attack (hold LMB ≥ 0.35 s, release)

| Windup (charge) | Active | Recovery | Damage | Reach / arc | Effect |
|---|---|---|---|---|---|
| 0.35 s | 0.12 s | 0.55 s | 35 | 2.6 m / 140° | Knockback 8 m/s, staggers Rushers |

### Soft-target assist (decided: replaces lock-on for the blade)
- On each swing, look for enemies within **6 m** and **±45°** of the direction you're steering (or the camera's forward if standing still).
- Pick the best target by distance and angle (closer and more centered wins).
- Turn the hero to face it over ≤ 0.1 s, and stretch the lunge up to **2.5 m** to close the gap.
- No camera lock, so the camera stays free.

### Rules and edge cases
- Each enemy can be hit **once per swing** (no multi-hits from one arc).
- Dodge cancels recovery (not windup). Taking a hit interrupts windup.
- No sprinting during an attack; movement input only steers the lunge.
- Walls: the lunge stops at walls (the character controller handles it).
- **Mid-air (approved):** one light slash (hit 1 only), no combo and no lunge. Air moves such as a downward plunge or an air combo are **upgrade-tree unlocks** for later (Strength tree, M2).
- Crates and physics objects take knockback impulse but no damage.

### Done when
- A 3-hit combo plus a heavy reliably connect with a target dummy or crate.
- The assist visibly helps you hit a target that's slightly off-center, and never snaps to one behind you.
- Mashing LMB can't skip windups or exceed the combo.

---

## Blaster (#5) · **approved 2026-12-18**

**Player fantasy:** snappy, precise shots that reward good aim, with heat as the reason you can't just hold the trigger forever.

### Firing (Aim stance only)

| Value | Number | Notes |
|---|---|---|
| Fire rate | 6 shots/s (hold to auto-fire) | |
| Damage | 5 per bolt | Burst ~30 damage/s; no headshots in M1 |
| Bolt speed | 60 m/s | Visible bolt, not instant |
| Max range | 80 m | |
| Spread | 0° standing · 1.5° moving · 3° airborne | |

### Heat (decided: heat, not ammo)

| Value | Number |
|---|---|
| Heat per shot | +12% |
| Cooling | 35%/s, starting 0.4 s after the last shot |
| Overheat | At 100%: locked out 1.5 s, then resets to 0% |

That's about 8 shots (~1.3 s) before overheating. A thin heat arc wraps the crosshair and turns orange above 75%.

### Aiming the shot (free aim)
1. Cast a ray from the camera through the crosshair (up to 80 m) to find the aim point.
2. Fire the bolt from the hero's hand toward that point.
3. If something sits between the hand and the aim point (the edge of cover), the bolt hits that. The player sees exactly why.

### Done when
- Bolts land where the crosshair points, at 2 m and at 40 m, and when shooting past cover.
- Holding fire overheats after about 8 shots, and the lockout is clearly visible.

---

## Upgrade-tree candidates (for M2 trees)

Collected as ideas come up; the M2 progression spec decides which make it.

| Tree | Idea | Source |
|---|---|---|
| Strength | Air combo / downward plunge attack | Anthony, 2026-12-18 |
| Skill | Air dash (dodge in mid-air) | Spec #12 |

---

## Sections to write before building (M1)

- [x] Combat input & aim mode (#3): approved 2026-12-18
- [x] Energy blade (#4): approved 2026-12-18
- [x] Blaster (#5): approved 2026-12-18
- [ ] Health & damage model (#6)
- [ ] Gravity Well: pull radius and strength, duration, pop damage, cooldown (#7)
- [ ] Rusher bot and Hover drone behavior and stats (#8, #9)
- [ ] Hit feedback values: hit-stop frames, shake, knockback (#10)
- [ ] XP pool gain rates (#11)
