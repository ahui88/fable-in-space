# Issue #1: Build the fixed-tick game loop

**Mode:** Code with guidance · **Difficulty:** ★★☆ medium · **Time:** ~2–3 h (plus ~30 min one-time setup)

You'll write about 15 lines in one function, `advance()` in `src/core/gameLoop.ts`. Eleven automated tests tell you when it's right. Everything around it (wiring it into Babylon, the HUD readout) is already done.

---

## 1. The idea (10 min)

Your screen draws frames at uneven intervals: 16 ms, then 21 ms, then 9 ms. A 144 Hz monitor draws more than twice as often as a 60 Hz one. If gameplay moved by "however long the last frame took", a dodge's invulnerability window or a combo timing would come out slightly different on every machine and every frame. Combat would feel inconsistent and bugs would be hard to reproduce.

The fix used by nearly every action game is to run gameplay in **identical fixed steps called ticks**: 60 per second, each exactly 1/60 s (≈ 16.7 ms), no matter how the frames arrive.

**Think of it as a cash account with a fixed withdrawal size:**

| Bank | Game loop |
|---|---|
| Deposits arrive in uneven amounts | Each frame adds however much real time passed |
| You only ever withdraw in fixed $16.67 bills | Each tick spends exactly 1/60 s |
| Withdraw as many bills as the balance covers | Run as many ticks as the time covers (0, 1, 2…) |
| The remainder stays in the account | Leftover time carries to the next frame |
| A fraud limit caps withdrawals per day | `maxTicksPerFrame` caps ticks per frame |
| Balance ÷ bill size = how close you are to the next bill | **alpha**: how far we are toward the next tick (0 to just under 1) |

The account balance is called the **accumulator**, and this is the "accumulator pattern".

**Why the cap?** If the tab freezes for a full second, catching up would mean 60 ticks in one frame. That makes *that* frame slow, so the next frame needs even more ticks, and the game death-spirals. So we run at most 5 ticks per frame and throw away the excess. The game briefly runs in slow motion instead of freezing.

---

## 2. One-time setup on your computer (~30 min)

1. Install **Node.js** (LTS version) from nodejs.org, **Git** from git-scm.com, and **VS Code** from code.visualstudio.com.
2. Open a terminal (in VS Code: *Terminal → New Terminal*) and run:
   ```bash
   git clone https://github.com/ahui88/fable-in-space.git
   cd fable-in-space
   git checkout issue-1-fixed-tick
   npm install
   ```
3. Open the folder in VS Code (*File → Open Folder…*).

---

## 3. Watch the tests fail (5 min)

```bash
npm run test:watch
```

You'll see **9 red ✗** tests (2 already pass by accident, since doing nothing is right for them). Leave this running: it re-runs every time you save. Your goal is all **11 green ✓**.

Tests live in `src/core/gameLoop.test.ts`. Read them. Each one is a plain-English promise your code must keep, and they're your best spec.

---

## 4. Write the code (1.5–2 h)

Open `src/core/gameLoop.ts`. Work through **TODO 1 → 5** inside `advance()`. Delete the `void [...]` placeholder line once you start.

| TODO | What | Makes these tests pass |
|---|---|---|
| 1 | Ignore bad frame times | 10 |
| 2 + 3 | Deposit, then withdraw whole ticks | 1–6, 11 |
| 4 | Throw away excess after hitting the cap | 7, 8 |
| 5 | Return alpha | 9 |

### TypeScript you'll need (it's close to R and SQL logic)

```ts
this.accumulator            // a value stored on the object (like a column on this row)
this.accumulator += x;      // add x to it
x >= y                      // greater than or equal
a && b                      // AND
!a                          // NOT
Number.isFinite(x)          // false for NaN, Infinity, -Infinity
a % b                       // remainder after dividing (like MOD in Excel)
let n = 0;                  // a local variable you can change
while (condition) { ... }   // repeat while condition is true
return value;               // hand back the answer
```

### Hints (open only when stuck, one at a time)

<details><summary>TODO 1: hint</summary>

A single `if` with an early `return` works. "Positive and finite" means two checks. Careful: `NaN > 0` is `false`, which helps you here.
</details>

<details><summary>TODO 3: hint 1</summary>

You need a counter for "ticks run this frame" that starts at 0 each time `advance()` is called. That's what the cap compares against.
</details>

<details><summary>TODO 3: hint 2</summary>

The loop's condition has two parts joined with AND: "there's at least one tick's worth in the account" and "we haven't hit the cap". Inside the loop there are four small steps (the TODO lists three, plus your counter).
</details>

<details><summary>Test 2 fails but 5 passes?</summary>

Check `>` vs `>=`. A frame of *exactly* one tick should run one tick.
</details>

<details><summary>TODO 4: hint</summary>

After the loop, if the balance is *still* at least one tick, you stopped because of the cap. You can either set the balance to 0, or keep only the remainder smaller than one tick (the `%` operator). Both pass. Which feels better is a judgment call.
</details>

<details><summary>TODO 5: hint</summary>

Alpha is "what fraction of a tick is left in the account". It's one division. TODO 1's early return should also return alpha.
</details>

<details><summary>Last resort: the whole thing in plain English</summary>

1. If the frame time isn't a positive, finite number, return balance ÷ tick length.
2. Add the frame time to the balance.
3. Set a counter to 0. While the balance ≥ one tick AND counter < cap: run onTick with the tick length, subtract one tick from the balance, add 1 to tickCount, add 1 to the counter.
4. If the balance is still ≥ one tick, shrink it below one tick.
5. Return balance ÷ tick length.
</details>

---

## 5. Play it (15 min)

In a **second terminal**:

```bash
npm run dev
```

Open the address it prints (usually http://localhost:5173), click the game, and check:

- [ ] The debug readout (top right) says **≈ 60 ticks/s**. (Until your code works, the hero is frozen: no ticks, no movement.)
- [ ] Walking, sprinting and jumping work. The stairs and ramp work.
- [ ] Switch to another tab for 5 seconds and come back. The game shouldn't lurch forward.

**Heads-up on the jump:** while setting this up I found and fixed a bug (already live) that was secretly cutting jumps short. That's probably why the jump felt small before. Jumps now reach the full height the numbers say, about **1.45 m**. If that now feels too high, change `jumpSpeed` in `src/config/tuning.ts`: 6.0 → 1.0 m, 6.5 → 1.17 m, 7.2 → 1.44 m.

---

## 6. Bonus: smoothing (done 2026-12-22 by Claude; see `renderInterpolated`)

At 60 ticks/s on a 144 Hz screen, the hero only moves every ~2.4 frames, so motion can look slightly steppy. Fill in `renderInterpolated(alpha)` in `src/hero/hero.ts`: place the hero partway between where it was last tick and where it is now.

<details><summary>Hint</summary>

Babylon has `Vector3.LerpToRef(start, end, amount, result)`. "Lerp" means linear interpolation: amount 0 gives start, 1 gives end, 0.5 the midpoint. The result goes into `this.root.position`.
</details>

---

## 7. Hand it in

```bash
git add -A
git commit -m "Fixed-tick game loop (#1)"
git push
```

Then tell Claude **"review #1"**. The Gameplay Engineer reviews your code, QA runs the checks, and once you're happy it gets merged into the live game.

**Stuck for more than ~20 minutes?** Ask. You can also switch this task to Watch at any point.
