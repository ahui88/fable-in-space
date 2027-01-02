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
| 2026-12-22 | **Dodge = Left Alt**, fires on press. Shift is sprint only (replaces tap Shift, which could only fire on release, up to 0.2 s late) |
| 2026-12-22 | Blade swings **on press**; keep holding to flow into the heavy (replaces charge-and-release, which delayed every light swing) |
| 2026-12-22 | Heavy damage 35 → 20, so repeating it (~25 damage/s) no longer beats the combo (~27). Its value is knockback and stagger |
| 2026-12-22 | Blaster cooling 35 → 60%/s after 0.3 s, overheat lockout 1.5 → 2.5 s, so overheating is a penalty, not a shortcut |
| 2026-12-22 | Key binds will be changeable in a settings menu (M3) |
| 2026-12-24 | "Build the rest" (Anthony): parry on E as proposed; Compliance officer, Regional Manager and all enemy models are Claude's first version, to be judged by playing |
| 2026-12-27 | Five blasters (Anthony). **Return to Sender** is the starter, the other four are bought or earned. Each is a different way to fight, with about the same damage over a whole fight |
| 2026-12-24 | The heavy is the only swing that breaks a shield |
| 2026-12-24 | M3 in Just build it mode: story systems below are Claude's first version, to be judged by playing |
| 2026-12-24 | M6 (Anthony): bounties, cargo, bartending, mining; buy shops and set prices; subtle reactions |
| 2026-12-24 | M5 (Anthony): casino planet; dog, relative and recruited friends on the ship |
| 2026-12-24 | M4 (Anthony): **buying upgrades makes you older**; morality look **bold, like Fable** |
| 2026-12-24 | The transformation is only looks: reach, speed, health and hitboxes never depend on it |
| 2026-12-23 | Upgrade trees built in Just build it mode; the 12 upgrades, names and costs are Claude's first version. Air combo and plunge come from Anthony's idea of 2026-12-18 |
| 2026-12-23 | Anthony, after playing: overheating no longer resets the heat to 0. It locks the blaster briefly, then you can shoot again while it's still hot |
| 2026-12-23 | Anthony asked Claude to build the rest of M1. The health, enemy, Gravity Well, feedback and XP numbers below are Claude's first version, to be judged by playing |
| 2026-12-28 | Gravity Well (Anthony): **Q to arm, left click to cast, limited range**; look "Down the Drain". The 12 m, the lift and the circling are Claude's first version |
| 2026-12-28 | Second power (Anthony, from five ideas): **Delegation**, two interns made of light who copy him. Own key (V) and bought with Will XP as proposed; the numbers are Claude's first version. The other ideas, for later: Forklift Certified (lift and throw things), Hostile Takeover (a robot fights for you), Paid Leave (time stops in a bubble), Golden Handcuffs (chained robots share damage) |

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

**Built 2026-12-23 (#17):** the hero is animated: takeoff, a pose in the air, and a landing that bends the knees. Speeds and jump height did not change.

---

## Combat input & aim mode (#3) · **approved 2026-12-18**

**Player fantasy:** switch from brawler to gunslinger in an instant. Blade by default, blaster the moment you raise your aim.

### Stances

| Stance | Enter / exit | LMB | Movement | Camera |
|---|---|---|---|---|
| **Ready** (default) | — | Blade light attack on press; *keep holding* for heavy | Full speed, sprint allowed | Normal chase cam |
| **Aim** | Hold RMB / release | Fire blaster (hold = auto-fire) | Strafe at 60% walk (3.0 m/s), no sprint; hero faces the crosshair | Zoomed over-shoulder |

`Q` arms the Gravity Well in either stance, the next LMB casts it (see Gravity Well).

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
- **Dodge:** Left Alt (spec below, issue #12).
- **Capturing the mouse never attacks:** the click that starts the game (or resumes after Esc) must not swing the blade.
- **Presses are never lost:** gameplay runs in ticks, and a fast screen draws some frames with no tick. A press is remembered until the next tick uses it (jump already does this).
- **Preview fallback:** where the browser refuses mouse capture, left-drag currently turns the camera, which would clash with attacks. In that fallback, moving the mouse turns the camera with no button held.
- Right-click must not open the browser's menu over the game.

### Dodge roll (#12)

| Value | Number | Notes |
|---|---|---|
| Input | Press Left Alt | Fires on press, so there is no delay. Sprint stays on Shift |
| Direction | Movement input, or backward if none | Relative to the camera |
| Distance / duration | 4 m over 0.35 s | *to tune* |
| Invulnerability (i-frames) | 0.05–0.30 s into the roll | Hits pass through you |
| Cooldown | 0.5 s after the roll ends | Prevents roll spam |
| Cancels | Blade recovery, a heavy's charge, blaster firing | Not a light windup or the hit itself; pressed then, the roll follows right after |

Works on the ground only in M1. An air dash is an upgrade-tree candidate.

**Left Alt and the browser:** browsers and Windows use some Alt shortcuts (Alt alone can focus the menu, Alt+D the address bar, Alt+Left goes back). The game must block these while playing. **Alt+Space** (dodge then jump) can open the Windows window menu, and a web page may not be able to stop that. Test it on Anthony's machine during #12; if it gets in the way, pick another default key.

### Done when
- Holding RMB blends the camera in under 0.15 s, and LMB fires the blaster only while aiming.
- LMB in Ready registers a blade attack the moment it's pressed; holding it registers a heavy. (Swings themselves are #4.)
- No raw key checks in game code: all of this goes through the action layer.

---

## Energy blade (#4) · **approved 2026-12-18**

**Player fantasy:** a fast, weighty energy-blade dance where every swing feels like it was meant to land.

**The sword itself (#51, 2026-12-26):** folds into its hilt, which hangs on his hip, whenever there's nobody to fight. That is only for show: pressing LMB swings exactly as fast from the hip as from the hand. The sword is shorter than the old beam, but **the reach below is unchanged**, so a hit can land a bit beyond the tip; the arc of light shows how far.

### Light combo (tap LMB)

| Hit | Windup | Active | Recovery | Damage | Reach / arc | Lunge |
|---|---|---|---|---|---|---|
| 1 | 0.10 s | 0.08 s | 0.22 s | 10 | 2.2 m / 100° | 0.6 m |
| 2 | 0.10 s | 0.08 s | 0.22 s | 10 | 2.2 m / 100° | 0.6 m |
| 3 (finisher) | 0.18 s | 0.10 s | 0.40 s | 20 + knockback 4 m/s | 2.4 m / 160° | 0.9 m |

- **Combo window:** pressing LMB during the last 60% of a hit's recovery queues the next hit, which starts when that recovery ends. Otherwise the combo resets 0.5 s after the last hit.
- Full combo: 40 damage in ~1.5 s (~27 damage/s).

### Heavy attack (keep holding LMB)

| Windup (charge) | Active | Recovery | Damage | Reach / arc | Effect |
|---|---|---|---|---|---|
| 0.35 s | 0.12 s | 0.55 s | 20 | 2.6 m / 140° | Knockback 8 m/s, staggers Rushers |

- LMB always swings light **on press**. If it's still held when hit 1 or hit 2 finishes its active part, the hero skips that recovery and charges, and the heavy lands by itself when the charge completes.
- Letting go during the charge cancels into the light hit's normal recovery.
- No heavy after the finisher or in mid-air.
- Light + heavy: 30 damage in 1.2 s (~25 damage/s), just under the combo. You choose it to push and stagger, not for damage.

### Soft-target assist (decided: replaces lock-on for the blade)
- On each swing, look for enemies within **6 m** and **±45°** of the direction you're steering (or the camera's forward if standing still).
- Pick the best target by distance and angle (closer and more centered wins).
- Turn the hero to face it over ≤ 0.1 s, and stretch the lunge up to **2.5 m** to close the gap.
- No camera lock, so the camera stays free.

### Rules and edge cases
- Each enemy can be hit **once per swing** (no multi-hits from one arc).
- Dodge cancels recovery and a heavy's charge (not a light windup). Taking a hit interrupts windup.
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
| Cooling | 60%/s, starting 0.3 s after the last shot |
| Overheat | At 100%: can't fire for 1.5 s while the heat ticks down to 60%, then you can fire again |

That's 8 safe shots; the 9th overheats. Cooling down from 8 shots takes ~1.9 s, so stopping in time (~13 damage/s overall) beats firing on through overheats (~10): from 60% you get only 4 shots before the next one. *To tune.* A thin heat arc wraps the crosshair and turns orange above 75%.

### Aiming the shot (free aim)
1. Cast a ray from the camera through the crosshair (up to 80 m) to find the aim point.
2. Fire the bolt from the hero's hand toward that point.
3. If something sits between the hand and the aim point (the edge of cover), the bolt hits that. The player sees exactly why.

### Done when
- Bolts land where the crosshair points, at 2 m and at 40 m, and when shooting past cover.
- Holding fire overheats on the 9th shot, and the lockout is clearly visible.

---


## The five blasters · **approved 2026-12-27**, all built (#52, #53), awaiting playtest

Anthony, 2026-12-27: likes all five designs. **Return to Sender is the starter.** The others are bought or earned from jobs and quests, and each shoots differently at about equal damage. Switch with **R or the scroll wheel**, any time, also in a fight.

**Rule: a new gun is a different way to fight, not a better number.** Over a whole fight each does about the same damage, counting the cooling: `src/combat/guns.test.ts` checks that all five stay between 9 and 16 a second against one robot, both for someone careful and for someone who never lets go of the trigger. Overheating and the Skill upgrades work the same on all of them. All numbers live in `src/config/gunData.ts`. *To tune.*

| Gun | How it shoots | Shots/s | Damage | Safe shots | How you get it |
|---|---|---|---|---|---|
| **Return to Sender** | Shoots labels. They stay on the robot | 6 | 5 | 8 | You start with it |
| **Formal Complaint** | Slow and heavy, pushes robots back. One cell lights up per shot. Four hits crack a shield, not eight | 2.5 | 9 | 8 | Beat all three bounties on Overtime, in any order |
| **Soup of the Day** | Six drops in a cone. Full damage up to 8 m, a third from 16 m. The drops fall a little | 1.4 | 6 x 2.5 | 5 | Company Store, 400 credits (discounts count) |
| **Underhand** | Hits harder the hotter it is. Best kept close to overheating | 6 | 3 cold, 9 hot | 8 | Workbench on the ship, 450 credits |
| **Kind Regards** | The shot jumps on to the nearest second robot within 8 m that it can see | 4.5 | 5, then 3 | 8 | Beat the Former Employee of the Month at the Golden Exit |

- **They share a battery.** Switching doesn't cool the gun and doesn't end a lockout, and it cools only after the pause of the gun that fired last, so it's never a way around overheating. It does mean you can warm up with one gun and finish with Underhand.
- **Slow guns wait longer before they cool** (0.45 s and 0.8 s, the others 0.3 s). Otherwise the pause between two shots would be enough, and they'd never overheat.
- **A new gun goes straight into his hand,** with a message saying what it is and how to switch back. An old save that has already beaten the bounties gets the guns a moment after loading.
- **Piercing** (Two-for-One Offer) works on all of them. With Kind Regards the shot goes through *and* jumps, once.
- **Soup** adds up its drops: one number on the screen, not six. All drops of one shot together count as two bolts against a shield.
- **On the test range** you have all five.
- **Your hero's screen** (C) lists what you own, and how to get the rest.

## Health & damage (#6) · *built 2026-12-23, awaiting playtest*

**Player fantasy:** you can take a few hits, and every one of them is your own fault.

- One `Health` component for the hero and every enemy. All damage to enemies goes through one function, whatever dealt it.
- Hero: 100 HP. After 5 s without being hurt, health returns at 10 HP/s.
- **Knocked out at 0 HP:** you fall, wake up on the spawn pad after 2.5 s at full health, and are safe for 1.5 s. The wave is cleared and can be tried again. Knockouts are counted; lasting scars grow out of that in M3.

## Enemies (#8, #9, #14) · *built 2026-12-23, awaiting playtest*

All numbers live in `src/config/combatData.ts`. One brain runs every enemy: idle → chase → windup → attack → recover, and stagger when hit hard.

| | Rusher bot | Hover drone |
|---|---|---|
| **Tests** | Dodge and blade | Blaster, or closing the gap |
| Health | 50 | 25 |
| Speed | 5.8 m/s (you walk at 5, sprint at 9) | 4 m/s, floats 1.7 m up |
| Attacks from | Within 2.6 m, by leaping at you | 7-13 m, and only with a clear view |
| Warning | 0.5 s: coils back, eye turns red | 0.6 s: a red ball grows |
| Damage | 15 | 8 per bolt; bolts fly at 16 m/s, so sidestep them |
| Opening after | 0.7 s | 0.4 s, then 1.6 s before the next shot |
| Staggered by | Finisher, heavy, Gravity Well | Any blade hit, Gravity Well |

- The attack's direction locks in the last quarter of the warning, so a late dodge works. It aims 0.3 s ahead of a walking hero, so just walking on isn't enough. A jump clears it too.
- **At most 2 Rushers attack at once.** The others circle.
- Rushers find their way around walls, up the ramps and onto the bridge, and can hit you on top of crates or a beacon: there is no safe perch.
- Enemies in a wave hunt you from the start, wherever you are.
- **Waves:** press F. Waves 1-6 are written by hand: 4 introduces the Compliance officer, 6 is the boss. After that each wave grows, up to 10 enemies, and every sixth is a boss again.
- **Training dummy:** never dies, gives no XP.

## Parry (#19) · *built 2026-12-24, awaiting playtest*

**Player fantasy:** you saw it coming, and now it's their problem.

| Value | Number |
|---|---|
| Button | E. The hero turns to the nearest attacker by himself |
| Guard | An attack that lands within 0.2 s is parried: no damage |
| Miss | Stuck for another 0.4 s: no moving, dodging or swinging |
| Reward, melee | The attacker reels (Rusher 1.5 s, Compliance officer 2 s, boss 1.8 s), and you can strike at once |
| Reward, bolt | It flies back at twice the speed, finds whoever fired it and does 25 damage |
| Also | 10 Strength XP, and 0.3 s of safety so a second attacker can't punish it |

- It can cancel the same things a dodge can: a blade's recovery and a heavy's charge.
- **Red eyes can be parried, purple eyes can't.** Purple attacks also have a lower, darker warning sound.
- **Dodge or parry?** The dodge is safe for 0.25 s, takes you away from everyone and works on everything. The parry is as short, leaves you standing there when you miss, but wins you a free combo.

## Compliance officer, the Shield grunt (#20) · *built 2026-12-24, awaiting playtest*

**Tests:** whether you can do anything besides mash. Slow, sure of the rules, and behind a shield.

- The shield stops blade and blaster from the front (150°). It's down while he attacks, recovers or reels.
- **Six ways in:** a **heavy** breaks the shield (half damage, then he reels for 1.3 s); walk or roll **around** him, he turns slowly; **parry** his bash; **bait** the bash and use the 1.1 s opening; or a **Gravity Well**. Blaster only? **Eight bolts in a row** crack the shield, just short of overheating. The slam from the Strength tree works too.
- This gives the heavy a job nothing else does.

## The Regional Manager, the mini-boss (#21) · *built 2026-12-24, awaiting playtest*

**Tests:** everything so far. Wave 6, then every sixth wave, later with company.

| Attack | Warning | Eyes | Answer |
|---|---|---|---|
| **Sweep** | Right arm far out | Red | Parry, or roll |
| **Slam** | Both fists overhead, a purple circle fills | Purple | Get out of the circle, jump, or roll at the last moment |
| **Volley** (from afar) | Crouches, cannons level | Red | Sidestep, or parry a bolt back |
| **Charge** (phase two) | Head down like a bull | Purple | Sidestep. Into a wall, or at the edge of the level, he stuns himself for 2 s |

- He can't be staggered, pushed or caught in a Gravity Well (its pop still hurts). Only a parry or a wall stops him.
- **Half health: "Restructuring".** He pauses and can't be hurt, pushes you back and calls two drones. After that his warnings are 20% shorter and he can charge. No hit, however hard, skips this.
- He never uses the same attack three times in a row.
- Beating him sends his helpers home. Knocked out: the wave starts over with a fresh boss.

## Six bounties with a trick each · **approved and built 2026-12-31**, awaiting playtest (lifelike version only, mode: Just build it, all six at once)

Anthony, 2026-12-31: *"The ones not picked should have different abilities, things that need to be done to beat them. Unique."*

**Player fantasy:** you don't beat these by hitting harder. You work out how their job works, and use it against them.

**The rule for all six:** closed, they take no damage at all. One thing opens them, for a few seconds. Three or four openings finish the fight, about a minute and a half once you know the trick. Every trick uses moves everybody has from the start, and no two use the same one.

| Who | Tests | Closed because | What opens them | Open for |
|---|---|---|---|---|
| **The Kevins** (crabs) | Where you stand | Each signs off the other's damage: a line of light joins them, hits say APPROVED | Stand between them and step aside: they charge sideways and crash into each other. A Gravity Well does it too | 4 s, both on their backs |
| **Gary** (tortoise) | Patience and the parry | He's in his shell. Every hit is FILED as a receipt on it | At 5 receipts, or after 10 s, he spins at you, faster the more receipts there are. **Parry** it and he lands on his back | 5 s |
| **Tiny** (beetle) | Aiming | Armor all round | He opens his wing cases, takes off and dives at his own shadow on the floor. **Shoot his wings** while he hovers (4 bolts) and he falls | 4.5 s |
| **Former Employee** (deep-sea fish) | Looking closely | He turns off the lights. In the dark, all you see is desk lamps | One lamp is his: it sways with his steps and flickers before he bites. **Hit that one.** A wrong one pops, he bites harder, and hangs up another | 4 s, lights on |
| **The Pit Boss** (toad) | The roll and the blade | His belly throws everything back, bolts too | His tongue shoots out. **Roll aside** and it sticks to the floor for 1.9 s: **cut it**. Or let him swallow a Gravity Well | 4.5 s |
| **The Committee** (five heads) | Going for parts | Nothing happens to them without a majority: OVERRULED, 5 to 0 | **Put three heads to sleep**: 3 bolts to a head, or parry their sweep (two at once). With no majority they can't even attack | 6 s |

**Numbers** (all first guesses, to tune by playing)

| Who | Health | Their attacks | Changes at half health |
|---|---|---|---|
| The Kevins | 200 each | Sideways charge 14 (purple, 0.85 s warning). It ends if it hits you: TEAMWORK, bash 12 (red) | When one is gone nobody signs for the other: he stays open, and panics |
| Gary | 330 | Spin 14 + 2 per receipt (red ring around the shell; it flashes and ticks 0.4 s before he arrives: parry now), bash 20 (red) | The spin bounces off one wall first |
| Tiny | 300 | Dive 24 (purple, shadow for 1.1 s), horn 20 (red) | Two dives in a row |
| Former Employee | 330 | Bite 22 (red), sweep 16 (red) | Five lamps instead of three |
| The Pit Boss | 340 | Tongue 18 and pulls you in (purple, 0.9 s), belly flop 26 (purple ring), bolts bounce back for 6 | Tongue twice, the second one quicker |
| The Committee | 420 | Every attack is put to the vote: you see the heads light up red or purple for 1 s, the majority wins | Sleeping heads wake after 8 s instead of 10 |

**How you find out**
- A hit on somebody closed shows a word instead of a number (APPROVED, FILED 2/5, NOT ON THE LIST, WHO'S ASKING?, BOUNCED, OVERRULED) and a dull sound. Opening them has its own sound, and a **gold ring** on the floor around them that shrinks as the time runs out. The same for all six.
- The poster holds the hint already. After 25 s without an opening, Nan calls with a plainer one; after 50 s she just says it.
- Red and purple keep their meaning everywhere, also in the dark.

**Rules and edge cases**
- They fight alone. Gary's drone, Tiny's two helpers and the managers' contractors stay home; RESTRUCTURING is for the Regional Manager.
- Openings can't be chained: they get up safely, and the trick is needed again.
- Delegation: the interns' hits count while open, and never open anybody themselves.
- Strong upgrades shorten the fight (bigger openings used better), they never skip the trick.
- With your back in a corner there's no room for a Kevin on each side. After 7 s they charge anyway, from wherever they can.
- No "here he is" marker in these fights: it gave away the right lamp.
- No aim needed on phones beyond today's aim help: it goes to wings, lamps and heads.
- Knocked out: the fight starts over, and Nan's hints stay known.
- Pay stays as it is. First wins count toward the Formal Complaint as before.
- Key B (today's robots): the tricks still work, shown by words and lights only.

- More ways in, for whoever finds them: parrying the Former Employee's bite in the dark finds him, too. A heavy on the Committee while they're bent over from a slam puts one head to sleep. Parrying Gary's stamp files three receipts at once.
- **Where:** numbers and words in `src/config/trickData.ts`, rules in `src/combat/tricks/` (one file each), looks in `src/fx/trickKit.ts`. **Tests:** `tricks.test.ts`, `scripts/trick-test.py`. In the preview, **K** starts the next of the six for practice.

**Done when**
1. Each of the six can't be hurt while closed, by anything the player owns, and can be beaten with the starting kit alone.
2. Each trick works on a phone.
3. Nobody can get stuck: a closed enemy always offers his opening again within 12 s.
4. A tester who wasn't told finds each trick with Nan's second hint at the latest.

**Decided:** all six at once (Anthony, 2026-12-31). Claude had suggested two first.

## Gravity Well (#7, #56) · *built 2026-12-23, new casting and look 2026-12-28, awaiting playtest*

**Player fantasy:** gather everyone in one spot, then decide what to do about it.

**Decided by Anthony, 2026-12-28:** the look is **Down the Drain** (from five previews, see the art bible). **Q arms it, left click casts it, and it can only be placed within a limited range.**

| Value | Number |
|---|---|
| Arm | Q shows the outline of the pull on the ground, where you look. Nothing is used up yet |
| Cast | Left click. That click never swings or shoots, even when held. 0.3 s later it opens |
| Put away | Q again, or raise the blaster. Free. Being knocked out or talking to someone does it too |
| Range | 12 m from the hero (it used to fly up to 18 m). Point farther and it stays at the limit, with a dashed outline |
| Pull | 2 s, 6 m radius; enemies can't act while caught |
| Hold | They're lifted 0.9 m and circle the middle at 1.8 m, apart from each other. The blade reaches them |
| Geyser | 25 damage within 4 m, 10 m/s outward, 6 m/s up |
| Cooldown | 10 s from the cast |

- It always opens on the ground. Pointing at a robot means under that robot. It never opens behind a wall, and walls block the pull and the blast.
- You can arm and cast it while the blaster is already raised, and walk, jump, roll and parry with it armed. Pressed during a roll or parry, a button counts right after it.
- Crates are pulled and thrown too. The dummy is bolted down, the boss is too heavy.
- **Phones:** WELL arms it and turns to the nearest robot in range, the big button says CAST.
- Damage, pull radius and cooldown are as they were. Shorter range and an extra click make it a bit slower to use; the lift means caught robots need a moment to land. To be judged by playing.

## Delegation (#57) · *built 2026-12-28, awaiting playtest*

**Player fantasy:** be three people. Two of them are unpaid.

| Value | Number |
|---|---|
| Get it | 120 Will XP in the upgrade menu, needs nothing first. The test range has it for free |
| Call | V, at once, also in the middle of a swing, a roll or a jump. No aiming |
| How long | 6 s, ready again 18 s after the call |
| Damage | Each does 40% of yours, so 1.8 times in all at best |
| Where | 1.6 m to either side. While you aim: 2.3 m, a step ahead, out of the camera's way |

- **Blade:** each steps up to a robot of his own within 4.5 m and makes the same swing. If there's only yours, all three hit it. They walk around shields. Their hits throw nobody off balance and break no shield. Your own hit always counts first.
- **Blaster:** they fire the gun he holds, at what he aims at. Shields stop those shots without wearing down.
- **XP:** their damage counts as Will. A kill by an intern's blade heals 40% of Asset Liquidation (4.8 instead of 12), like the damage (Anthony, 2026-12-28). Nan's chili only works for your own hits.
- Robots neither see nor hurt them. They don't copy a Gravity Well or a plunge's damage, and they don't push crates.
- Never inside a wall. They leave after 6 s, a knockout, when you talk to someone or go somewhere else.

## The town reacts (#58) · *built 2026-12-28 in the lifelike version only (branch `realism-preview`)*

**Decided by Anthony, 2026-12-28:** a mix of four previews. What people do depends on who you are.

Numbers: `src/config/townReactionData.ts`. Rules: `src/people/nerves.ts` (passers-by, tested), `src/real/folkNerves.ts` (people with names). Walking: `src/real/passersby.ts`. Together: `src/real/town.ts`.

| | You're a nobody | Loved (good 40 or more) | Feared (good -40 or less) |
|---|---|---|---|
| Afraid of | the nearest robot | the nearest robot | **you** |
| During a fight | run behind crates or into a shop, crouch, watch through the window | stand behind the crates and cheer, clap, film. A robot down: everybody cheers. Too near (4.5 m): crouch | run from you, indoors if they can |
| Afterwards | 1.5 to 5 s later: a careful look, then on their way | applause for 4 to 7 s | stay in for 6 to 11 s, and until you're 9 m away |
| **A fight in the yard** (behind the shut gate: most of the real ones) | 3 in 5 come running to the gate and watch, some film | all of them come, cheer, clap and film, and applaud until you're out | nobody comes |
| No fight | nothing | nothing | within 3 m: arms up until you're 5.2 m away, or not feared anymore, then they run |

- **Who notices:** whoever is within 22 m of a robot or of you, after 0.12 to 0.7 s. Shots without robots count within 14 m, for 3.5 s.
- **Places:** six behind three stacks of crates, six behind windows in the three open buildings, five at the gate. One person each. No place left: down where they stand.
- **Ways:** always worked out from where they stand at that moment: out by the door, back through the square, around the crates. Whatever happens, whenever.
- **Found:** a robot within 3.2 m, or on their side of the crates, for 0.8 s: they run somewhere else.
- **People with names stay put**, so quests always find them. They crouch, cheer, clap or put their hands up (3.5 s, then not for 25 s). Dot folds her arms. Nobody reacts in a conversation, on a chair, behind a counter, or while dancing for the Company.
- **In the evening** they go home when nobody is looking.
- **Nobody gets hurt.** Robots, shots and powers ignore them, and they block nothing.
- **ConEv's lunch sign:** rises out of the street 1.6 s after a fight of 6 s or more, with the real time on it. The first fight always, then 3 in 10. It waits up to 12 s until you look down the street, stays for 24 s, and drops when you come within 1.5 m (up to 7 m when you run at it), start a fight or a conversation.
- **Today's look:** no change.

### Done when
- [ ] Flinch, run, hide, look, go on: all three moods, in the street and in the yard
- [ ] Nobody walks through a wall, a crate, a closed door or a robot, or gets stuck
- [ ] Two never hide in the same place
- [ ] Everybody goes back to normal after a fight, a knockout, a trip, a conversation, pausing, changing the look (B) or the time
- [ ] The sign shows the right time, and never stands in your way
- [ ] Still smooth with five people running

## Controller and comfort · *built 2027-01-01, awaiting playtest* (Anthony: all four parts, mode: Just build it)

**Buttons** (Xbox names; a PlayStation controller sees its own): left stick walks, right stick looks, **A** jump, **B** dodge, **X** or **RT** blade, **LT** aim (then RT fires), **LB** parry, **RB** Gravity Well, **D-pad down** Delegation, **D-pad left/right** blaster, **Y** talk/use, **L3** sprint until you stop, **R3** turn to the nearest robot, **D-pad up** nod (held: pick one of four gestures), **View** upgrades (LB/RB: jobs, your hero), **Menu** pause. In space LB is the boost.

- The first press only switches over. A key or click switches back, and every hint changes along. Unplugged while playing: the game pauses.
- A thumb gets the same help as a finger on a phone: aiming starts at a robot near the crosshair, and turning slows down on one. Mouse and keys are unchanged.
- Vibration follows the sounds (`RUMBLE` in `config/padData.ts`): whatever you hear hit, you feel.
- Buttons can't be changed yet. Keys still can.

**Settings:** text size 80 to 160%, camera shake, vibration, and **signs over attacks**: round with the parry button = parry, pointed with the dodge button = get away. They grow while the robot winds up. For anyone who can't tell red from purple; off by default.

**Speed report** (Settings): average, slowest 1 in 100 and visible hitches for every place you've been, with the graphics card. Made to be copied and sent.

## Hit feedback & sounds (#10) · *built 2026-12-23, awaiting playtest*

| Hit | Freeze | Shake (0-1) | Extra |
|---|---|---|---|
| Light | 0.04 s | 0.12 | White flash, sparks, number |
| Finisher | 0.08 s | 0.3 | Bigger number, knockback 4 m/s |
| Heavy | 0.1 s | 0.4 | Bigger number, knockback 8 m/s |
| Gravity Well geyser | 0.08 s | 0.6 | A column of light, a wave along the ground |
| Being hurt | 0.05 s | 0.35+ | Red screen edges, a shove |

- Buttons pressed during a freeze still count.
- Esc pauses the game.
- No shake for people whose system asks for reduced motion.
- All sounds are generated by code (`src/fx/sounds.ts`), so there is nothing to license. M turns sound off.

## XP pools (#11) · *built 2026-12-23, awaiting playtest*

1 XP per point of damage that lands, to the style that dealt it: blade → Strength, blaster → Skill, powers → Will. The style that finishes an enemy gets 10 more. Will also gets 10 for each enemy a well catches. XP buys upgrades, see below.

---

## Upgrade trees (#18) · *built 2026-12-23, awaiting playtest*

**Player fantasy:** the way you fight decides what you become, and every purchase changes how the next fight plays.

- Press **U**. The game pauses. Each pool buys only from its own tree, some upgrades need an earlier one, and "Refund all" gives everything back so you can experiment.
- XP and upgrades are saved with the story (since M3). The test range starts fresh every time.
- Costs, texts and numbers live in `src/config/upgradeData.ts`.

| Tree | Upgrade | Cost | Needs | What it does |
|---|---|---|---|---|
| **Strength** | Extended Reach Program | 60 | | Blade reaches 25% farther |
| | Scheduled Layover | 100 | Extended Reach | The full 3-hit combo in mid-air, hanging there meanwhile |
| | Asset Liquidation | 150 | Extended Reach | Finishing an enemy with the blade restores 12 health |
| | Downward Trend | 220 | Layover | Keep holding attack in mid-air (0.25 s): slam down, 30 damage within 3.5 m, once every 4 s |
| **Skill** | Discount Thermal Paste | 60 | | 25% less heat per shot, with every blaster: 11 safe shots with the first one, not 8 |
| | Frequent Flyer | 100 | Thermal Paste | One dodge in mid-air |
| | Two-for-One Offer | 150 | Thermal Paste | Bolts go through the first enemy |
| | Just-in-Time Delivery | 220 | Frequent Flyer | Roll through an attack: cold blaster and double blaster damage for 3 s |
| **Will** | Economies of Scale | 60 | | Gravity Well pull and blast 35% bigger |
| | Express Processing | 100 | Economies | Cooldown 7 s, not 10 |
| | Margin Call | 150 | Economies | Caught enemies take 50% more damage from everything |
| | Delegation | 120 | | A second power: two interns copy you for 6 s, see Delegation |
| | Golden Parachute | 220 | Express | A knockout blow sets off the well instead (if it's ready) and leaves you at 25 health |

Wave 1 earns about 120 XP in total, so the first upgrade comes early and a whole tree (530 XP) takes a while.

---

## Story systems (M3) · *built 2026-12-24, awaiting playtest*

**Player fantasy:** the galaxy notices what you do, and has a comment.

- **Deeds** (`DEEDS` in `storyData.ts`): every act that matters is one deed with its effect on good/evil (-100..100), miners, company, credits and renown. One table, so nothing can contradict itself. The player sees each deed as a small note.
- **Conversations:** answers are marked good, evil or cheeky. The choice that decides the quest has nothing preselected: you can't make it by pressing on.
- **Emotes** (1-4: nod, dance, mock, threaten): everyone nearby reacts. Each kind changes a person's opinion once, ever. At 3 or more, Nessa gives 20% off.
- **Swinging a blade next to people** costs a little goodness.
- **Yard fights:** one Rusher (a lesson: hints appear at his first red eye), two Rushers, then officer + Rusher + drone. You're healed before each. The gate closes until it's over. The last two robots get a marker when nobody has been hit for 7 s. After the quest you can ring for practice fights (15 credits each): the same waves as on the test range.
- **Knocked out:** you wake up at the clinic, the fight starts over, Dr. Maybe takes 25 credits (never more than half of what you have) and leaves a mark: scar, red eye, metal arm, shoulder, jaw, antenna. After six she only charges. The second knockout earns a free Motivational Lunch (+15 health).
- **Small deeds** (tips, threats) count for your morals only the first few times.
- **Shop:** hard hat 30, moustache 60, lunch 80 (+15 health), warranty 150 (+25 health).
- **Saves:** one save, written after every important moment and every 20 seconds. Never in the middle of a fight's progress: a reload starts the fight over.

## Space combat (M8) · *built 2026-12-25, awaiting playtest*

**Player fantasy:** a delivery van in a dogfight, with your grandmother on the radio.

Numbers are in `src/config/flightData.ts`. The fight itself is `src/flight/dogfight.ts`: rules only, so a test pilot can fly hundreds of battles without a screen.

- **Steering:** you look somewhere, the ship turns to follow. It always flies forward. Slide, slow down, speed up, boost.
- **Guns** bend a little toward whatever is near the crosshair, and overheat. The **junk launcher** follows its target. A **roll** makes shots miss. **Dumping the trash** clears everything close by.
- **Shield** comes back after 3.5 seconds of peace, the hull doesn't.
- **At most two enemies shoot at once**, and they aim ahead of you, but not perfectly.

| Enemy | What it does | Answer |
|---|---|---|
| Friendly Reminder (envelope) | Swoops, shoots, turns away | Shoot it as it leaves |
| Final Notice (paper plane) | Rams | Roll, or shoot it first |
| Collections Agent (filing cabinet) | Keeps its distance, shoots fans | Junk |
| The Fine Print (contract) | Sealed until its four subclauses are gone | Subclauses first, then the signature |

- **Company on the way:** always on the first flight, then 45% of the time, never twice in a row. Fight, pay, or turn back (they'll wait). Company escorts only after three wins.
- **Losing** costs 40 credits, never progress. At the blockade, waves you've beaten stay beaten, and Nan adds 40 hull after every second loss (twice at most).
- **Workbench:** hull, engine, guns, junk launcher, three levels each: 150, 350, 700.

## The Chair (M9) · *built 2026-12-25, awaiting playtest*

The Regional Manager's body with an office chair on its back: it charges from the start, its shock wave is wider, and in the second half its memos come five at a time.

## Love and fame (M7) · *built 2026-12-25, awaiting playtest*

**Player fantasy:** somebody in this galaxy likes you, and everybody knows your face.

Numbers are in `LOVE` (`src/config/loveData.ts`) and `src/config/fameData.ts`; the rules are in `src/story/love.ts` and tested.

- **Who:** Nessa and Dr. Maybe once Overtime's quest is over, Vesper and Ferris once the casino's is.
- **How fond they are** is one number, 0 to 100, shown as five hearts. Once a day (a payday, 2 minutes) each has time for one talk, one present and one dinner.
- **Talks and dinners** are questions with three answers. The best answer is the one that fits who they are, not the nicest one.
- **Presents:** everyone loves one and dislikes one. Clues are in the notes (J).
- **Dinner** from 30 hearts, **the ring question** from 75 and three dinners. Everyone wants one thing first:

| Who | Wants | Brings |
|---|---|---|
| Nessa | You own a shop | Shops earn 20% more |
| Vesper | You're no saint (good at most 40) | Bounties and cargo pay 35% more |
| Dr. Maybe | To have patched you up once | +30 health |
| Ferris | You're no scoundrel (good at least -45) | Customs never stops you |

- **Two at once:** the other one hears about it.
- **Marriage** needs a little attention but never dies of neglect. Threats, and things they can't stand, can end it. They leave with half your credits, 500 at most. You can win them back.

**Fame** comes from renown. Billboards change at 40, 120 and 190. From 80, each planet whose quest is over puts up a bronze statue: your body as it is now, in a pose that depends on what you did.

## Work, shops and rumors (M6) · *built 2026-12-24, awaiting playtest*

**Player fantasy:** the galaxy has work for you, and an opinion about how you do it.

All numbers are in `src/config/workData.ts` and `src/story/shifts.ts`; the rules are in `src/story/work.ts` and tested.

| Work | What you do | Pays |
|---|---|---|
| Bounty | Fight one named robot with a twist, in that planet's arena | 60 to 220, half when repeated |
| Cargo | Carry a box to someone on the other planet | 60 to 65, plus 15 if you never looked inside |
| Cargo, no questions asked | The same, but customs may ask | 140, plus 15 |
| Bar | Pour drinks in the right order, 40 seconds. From the fifth on, the recipe disappears | about 50 to 90, more if you're very quick |
| Vein | Swing while the mark is on the gold, 22 times, about 20 seconds | about 30 to 60 |

- **Boards open when the planet's quest is over.** The bar and the vein are open from the start.
- **Any box can be opened** on the ship. On the *other* planet, past customs, it can be sold for 1.25 times the fee, which makes you more wicked every time. (Until QA it could be sold before you left: endless free money.)
- **Customs:** lie (works 70% of the time, decided when you take the job), bribe (60 credits, always works), or tell the truth.
- **Drones take turns** (all fights): at most three shoot at once.
- **Tired:** each shift pays 70% of the one before, until the next payday. So nobody has to grind.

**Shops**

| Shop | Price | Income per payday (generous / fair / greedy) |
|---|---|---|
| The Last Straw | 600 | 36 / 72 / 122 |
| Walk-It-Off Clinic | 750 | 44 / 88 / 150 |
| Company Store | 900 | 52 / 104 / 177 |
| Gift Shop | 1200 | 68 / 136 / 231 |

- A payday is every 2 minutes of playing. At fair prices a shop pays for itself in about 17 minutes, at greedy ones in about 10.
- Prices shift your morals by 1 per payday, and never by more than 25 in total. They're a nudge, not a substitute for deeds.
- Owners pay half in their own shop. Otherwise the miners' view of you moves Nessa's prices, and the guests' view moves Odette's.

**Rumors** travel to the *other* planet, and some of them are wrong.

## Ship, crew and casino (M5) · *built 2026-12-24, awaiting playtest*

**Player fantasy:** you have a home, and it fills up with people because of what you did.

- **Travel:** the ship's door leads to the planet you're at; the map at the front flies to another one. The casino appears on the map once Nan has read you the letter.
- **Nan's stew:** +20 health until the next knockout.
- **The dog** follows you everywhere, sits out fights at the gate, and finds three buried things on each planet (15 to 40 credits). You can pet him.
- **Crew perks:** see the story bible. Rules in `src/story/story.ts`, all tested.
- **Slot machines:** 5 credits a pull, and on average you get back about 90% of it.
- **Shelf on the ship:** something to remember each quest by.

**House rules.** Before every fight in the High Roller Pit, a wheel picks one rule (never the same twice in a row). Numbers are in `HOUSE_RULES`, `src/config/casinoData.ts`.

| Rule | Effect | Why |
|---|---|---|
| Glass Jaws | You deal ×2, they deal ×1.5 | Fast and risky |
| Bouncy Castle | Knockback ×2.6 | Silly, and buys room |
| Double Tips | XP ×2 | A lucky break |
| Happy Hour | They're 20% faster, you deal ×1.6 | Reaction test |
| Free Refills | Gravity Well waits half as long | Makes you use the power |

Every rule either helps you or cuts both ways. A rule that's only bad would feel like the game cheating, even in a casino.

## Transformation & wardrobe (M4) · *built 2026-12-24, awaiting playtest*

**Player fantasy:** your body is your report card.

The look is worked out from what you did (upgrades, good/evil), never stored. So it can't disagree with the game, and a refund undoes it. Numbers are in `src/config/transformData.ts`.

| What you do | What people see |
|---|---|
| Buy Strength upgrades | Lean at the start, very muscular with the full tree |
| Buy Skill upgrades | Taller and leaner (up to 5%), gloves and boots turn blue |
| Buy Will upgrades | Glowing lines across chest, back and arms |
| Buy anything | A year older per 37 XP: 22 at the start, 70 with all thirteen. Gray from 36, a beard at 50, wrinkles |
| Be good (from +15, complete at +70) | Whiter suit, gold gloves and boots, bright eyes, a slightly crooked halo |
| Be evil (from -15, complete at -70) | Dark suit, red eyes and veins, pale skin, horns, sparking metal shards |
| Get knocked out | Scars, as in M3 |

- **Your hero** (C, or the button in Upgrades): turn around, see your age, training, morals, scars, and change clothes.
- **Wardrobe:** what you buy is worn at once and can be taken off. One thing per place. New at Nessa's: sunglasses (45), tuxedo (220). Hard hat and moustache now belong here too.
- **People comment** on how you look, but not when they have something more important to say.

## Still open for the playtest

- Do the Rusher's 0.5 s warning and the dodge's safe window (0.05-0.30 s) feel fair together?
- Does the hero feel stuck during attack recovery? (No walking until a swing ends; only a dodge gets you out.)
- Is health returning after 5 s too forgiving?

## Home comforts (#49) · *built 2026-12-26, awaiting playtest*

First version by Claude, inside the scope Anthony approved (bunk, stove, pilot's seat, training corner). Numbers in `src/config/homeData.ts`.

| Where | What it does | Rule |
|---|---|---|
| Stove | Stew: +20 health · Chili: blade hits 10% harder · Tea: Gravity Well back 25% sooner | One at a time, free, until the next knockout. Talking to Nan still gives stew |
| Bunk | Sleeps to the next payday; 25% more experience in the next fight | Only when half the day (60 s) is over. Before that: full health, nothing else |
| Pilot's seat | Sit down and enjoy the view, as long as you like. Use it again and the map opens | Walking gets you up. The map never opens by itself (Anthony, 2026-12-26) |
| Dummy | Adds up damage, hits and damage per second after 1.8 s of peace | No experience, never breaks |

**Why like this:** each meal belongs to one of the three styles, so it's a question about how you want to fight. Sleep can at most double what your shops earn, and only if you come home every minute.
