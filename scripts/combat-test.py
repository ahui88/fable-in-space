# Browser test of the whole fight (issues #4-#12, #14). Owned by the QA & Playtest Lead.
# Usage: python3 scripts/combat-test.py <game URL> <screenshot folder>
# Stops the drawing loop and runs the game's real frame code step by step, so timing
# is exact even on a slow machine. Exits 1 if a check fails.
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
failures = 0

HELPERS = """() => {
  const g = game; g.engine.stopRenderLoop();
  g.engine.getDeltaTime = () => 1000 / 60;
  const V = g.hero.feet.constructor;
  window.T = {
    V,
    frame() { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); },
    run(seconds, each) { for (let i = 0; i < Math.round(seconds * 60); i++) { if (each) each(i); T.frame(); } },
    hold(...a) { for (const x of a) g.input.press(x); },
    release(...a) { for (const x of a) g.input.held.delete(x); },
    tap(a) { g.input.press(a); T.frame(); g.input.held.delete(a); },
    put(x, z, yaw = 0, y = 1) { g.hero.controller.setPosition(new V(x, y, z)); g.hero.controller.setVelocity(V.Zero()); g.hero.smoothedMove.setAll(0);
      g.cam.yaw = yaw; g.cam.pitch = 0.1; g.hero.facingYaw = yaw; g.cam.hasPivot = false; T.run(0.4); },
    clear() { g.world.clearWave(); g.fighter.health.refill(); g.fighter.cooldowns.clear(); g.fighter.heat.reset(); g.fighter.blade.reset(); T.run(1); },
    add(kind, x, z) { const e = g.world.spawn(kind, new V(x, 0, z)); return e; },
    dummy() { return g.world.enemies.find((e) => e.kind === 'dummy'); },
    freeze(e) { e.brain.tick = () => 'stay'; },
    look(e) { // point the crosshair at an enemy
      for (let i = 0; i < 12; i++) { T.frame(); const p = g.cam.camera.position, c = e.center; g.cam.yaw = Math.atan2(c.x - p.x, c.z - p.z);
        g.cam.pitch = -Math.atan2(c.y - p.y, Math.hypot(c.x - p.x, c.z - p.z)); } },
  }; }"""

async def main():
    global failures
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await b.new_page(viewport={"width": 1280, "height": 720})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        await pg.goto(URL)
        await pg.wait_for_selector("text=Click to play", timeout=60000)
        await pg.evaluate(HELPERS)
        await pg.evaluate("document.querySelector('#hud .prompt').style.display = 'none'")

        async def check(name, js, ok):
            """Run js in the page and judge its result."""
            global failures
            try:
                r = await pg.evaluate("() => { const g = game, V = T.V; " + js + " }")
                good = ok(r)
            except Exception as e:
                r, good = str(e)[:300], False
            failures += not good
            print("PASS" if good else "FAIL", name, json.dumps(r))

        async def shot(name):
            await pg.evaluate("game.scene.render()")
            await pg.screenshot(path=f"{OUT}/{name}.png")

        near = lambda a, b, tol: abs(a - b) <= tol

        # ── Animation (#17): the picture has to agree with the rules ──
        anim = """const h = g.hero, mdl = h.model; const at = (n) => { const m = mdl.bones.find((b) => b.node.name === n)?.node ?? g.scene.getMeshByName(n); m.computeWorldMatrix(true); return m; };
            const local = (p) => { const d = p.subtract(h.root.position), y = h.facingYaw; return { x: d.x * Math.cos(y) - d.z * Math.sin(y), y: d.y, z: d.x * Math.sin(y) + d.z * Math.cos(y) }; };
            const tip = () => local(V.TransformCoordinates(new V(0, 0, 0.5), at('bladeEdge').getWorldMatrix()));"""
        await check("every swing: the blade is in front of the hero when damage lands, and reaches", anim + """T.clear(); T.put(0, -9, 0); const seen = {}; let last = '';
            const note = () => { const b = g.fighter.blade; if (b.phase !== 'active') return; const t = tip(); (seen[b.swing.name] ??= []).push([Math.atan2(t.x, t.z) * 57.3, Math.hypot(t.x, t.z)]); };
            T.run(1.7, (i) => { if (i % 6 === 0 && i < 60) g.input.press('attack'); else g.input.held.delete('attack'); note(); }); T.clear(); T.hold('attack'); T.run(1.4, note); T.release('attack');
            return Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, { first: Math.round(v[0][0]), to: Math.round(Math.min(...v.map((x) => x[0]))), reach: +Math.max(...v.map((x) => x[1])).toFixed(2) }]));""",
            lambda r: len(r) == 4 and all(abs(s["first"]) < 45 and s["to"] < 0 and s["reach"] > 1.6 for s in r.values()))
        for how, keys, yaw in [("running", "'moveForward'", 0), ("sprinting", "'moveForward', 'sprint'", 0), ("strafing while aiming", "'aim', 'moveRight'", 0), ("backing up while aiming", "'aim', 'moveBack'", 3.1416)]:
            await check(f"feet on the floor don't slide much when {how}", anim + f"""T.clear(); T.put(0, -9, {yaw}); T.hold({keys}); T.run(0.7); let slide = 0, n = 0, low = 9, went = 0; let was = null; T.run(0.8, () => {{ const f = ['ball_l', 'ball_r'].map((b) => at(b).getAbsolutePosition().clone()); const root = h.root.position.clone();
                if (was) {{ const v = [0, 1].map((i) => Math.hypot(f[i].x - was.f[i].x, f[i].z - was.f[i].z) * 60); if (Math.min(f[0].y, f[1].y) - root.y < 0.06) {{ slide += Math.min(...v); n++; }} }} low = Math.min(low, f[0].y - root.y, f[1].y - root.y); if (was) went += V.Distance(root, was.root); was = {{ f, root }}; }}); T.release({keys}); return {{ slide: +(slide / n).toFixed(2), speed: +(went / 0.8).toFixed(1), n, low: +low.toFixed(2) }};""",
                lambda r: r["n"] > 3 and r["slide"] < 0.4 * r["speed"] and -0.08 < r["low"] < 0.09)
        await check("the gun points where the crosshair does, up, level and down", anim + """T.clear(); T.put(0, -9, 0); T.hold('aim'); const out = []; for (const p of [-0.6, 0, 0.5]) { g.cam.pitch = p; T.run(0.5); const m = at('gunBody').getWorldMatrix(); const d = V.TransformNormal(new V(0, 0, 1), m).normalize(); out.push(+(Math.acos(V.Dot(d, g.cam.lookDirection)) * 57.3).toFixed(1)); } T.release('aim'); T.run(0.3); return out;""", lambda r: max(r) < 12)
        await check("bolts start at the muzzle", anim + """T.clear(); T.put(0, -9, 0); T.hold('aim'); T.run(0.5); const d = V.Distance(at('gunTip').getAbsolutePosition(), g.world.hand(h.feet, g.cam.yaw)); T.release('aim'); T.run(0.3); return +d.toFixed(2);""", lambda r: r < 0.15)
        await check("point-blank shots hit", """const out = []; for (const [kind, d] of [['rusher', 0.7], ['rusher', 1], ['rusher', 1.4], ['drone', 0.8], ['drone', 1.1], ['drone', 1.6]]) { T.clear(); T.put(0, -9, 0); const e = T.add(kind, 0, -9 + d); T.freeze(e); const back = e.position.clone(); T.hold('aim'); T.run(0.4); T.look(e); const h0 = e.health.current; for (let i = 0; i < 4; i++) { g.fighter.heat.reset(); T.hold('attack'); T.run(0.05); T.release('attack'); T.run(0.25); } T.release('aim'); T.run(0.1); out.push(Math.round((h0 - e.health.current) / 5)); } return out;""", lambda r: min(r) >= 3)
        await check("a dodge backward ends on his feet, and lying knocked out has no jumps", anim + """T.clear(); T.put(0, -9, 0); const head = () => at('Head').getAbsolutePosition().y - h.root.position.y; T.tap('dodge'); let low = 9; T.run(0.38); T.run(0.3, () => { low = Math.min(low, head()); }); T.run(1);
            g.fighter.health.damage(95); g.fighter.hurt(50, new V(0, 0, 0), h.feet); T.run(1.5); let high = 0; while (g.fighter.isDown) { high = Math.max(high, g.fighter.downLeft > 0.02 ? head() : 0); T.frame(); } T.run(2); return { low: +low.toFixed(2), high: +high.toFixed(2) };""", lambda r: r["low"] > 0.9 and r["high"] < 0.6)
        await check("hit-stop freezes the pose", anim + """T.clear(); T.put(0, -9, 0); T.tap('attack'); T.run(0.12); g.world.hitStop = 0.1; T.frame(); const a = tip(); T.frame(); T.frame(); const b = tip(); T.run(0.6); return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);""", lambda r: r < 0.001)

        # ── Blade ──
        await check("3-hit combo on the dummy = 40", """T.clear(); T.put(-5, 0.6); const d = T.dummy(); d.health.refill(); const h0 = d.health.current;
            T.run(1.6, (i) => { if (i % 6 === 0 && i < 60) g.input.press('attack'); else g.input.held.delete('attack'); }); return h0 - d.health.current;""", lambda r: r == 40)
        await check("hold = light + heavy = 30", """T.clear(); T.put(-5, 0.6); const d = T.dummy(); d.health.refill(); T.hold('attack'); T.run(1.5); T.release('attack'); return 100 - d.health.current;""", lambda r: r == 30)
        await check("assist lunges to an off-center target 4 m away", """T.clear(); const e = T.add('rusher', 1.8, -3); T.freeze(e); T.put(0, -6.6, 0); T.tap('attack'); T.run(0.4); return { hp: e.health.current };""", lambda r: r["hp"] == 40)
        await check("assist never turns to a target behind", """T.clear(); const e = T.add('rusher', 0, -8); T.freeze(e); T.put(0, -5.5, 0); T.tap('attack'); T.run(0.4); return e.health.current;""", lambda r: r == 50)
        await check("blade doesn't hit through a wall", """T.clear(); const e = T.add('rusher', 0, -17.3); T.freeze(e); T.put(0, -14.9, Math.PI); T.run(1.2, (i) => { if (i % 8 === 0) T.hold('attack'); else T.release('attack'); }); return e.health.current;""", lambda r: r == 50)
        await check("blade shoves crates", """T.clear(); T.put(5.1, -4.2, 0); const c = g.scene.getMeshByName('crate1'); const z = c.position.z; T.hold('attack'); T.run(1.6); T.release('attack'); return c.position.z - z;""", lambda r: r > 0.5)
        await check("lunge stops at a wall", """T.clear(); T.put(0, -14.6, Math.PI); T.run(2, (i) => { if (i % 8 === 0) T.hold('attack'); else T.release('attack'); }); return g.hero.feet.z;""", lambda r: r > -15.4)

        # ── Dodge ──
        await check("dodge covers 4 m and stops", """T.clear(); T.put(0, -5, 0); T.hold('moveRight'); T.frame(); const x = g.hero.feet.x; T.tap('dodge'); T.release('moveRight'); T.run(0.34); const roll = g.hero.feet.x - x; T.run(0.5); return { roll, end: g.hero.feet.x - x };""", lambda r: near(r["roll"], 4, 0.35) and r["end"] - r["roll"] < 0.8)
        await check("dodge without steering rolls backward", """T.clear(); T.put(0, -5, 0); T.tap('dodge'); T.run(0.4); return g.hero.feet.z + 5;""", lambda r: r < -3.4)
        await check("attacks pass through a roll, but hurt before and after", """T.clear(); T.put(0, -5, 0); const hit = () => g.fighter.hurt(5, new V(0, 0, 0), g.hero.feet); const out = [hit()]; T.run(1); T.tap('dodge'); T.run(0.1); out.push(hit()); T.run(0.5); out.push(hit()); return out;""", lambda r: r == ["hit", "missed", "hit"])

        # ── Rusher ──
        await check("a Rusher hurts a hero who stands still", """T.clear(); T.put(0, -5, 0); T.add('rusher', 6, -5); T.run(3); const r = 100 - g.fighter.health.current; return r;""", lambda r: r in (15, 30))
        await check("dodging at the last moment avoids the leap", """T.clear(); T.put(0, -5, 0); const e = T.add('rusher', 5, -5); let done = false; T.run(2.2, () => { if (!done && e.brain.state === 'windup' && e.brain.windupProgress > 0.8) { done = true; g.input.press('moveForward'); g.input.press('dodge'); } else g.input.held.delete('dodge'); if (e.brain.state === 'recover') e.brain.tick = () => 'stay'; }); T.release('moveForward', 'dodge'); return { done, hp: g.fighter.health.current };""", lambda r: r["done"] and r["hp"] == 100)
        await check("a Rusher finds its way around cover", """T.clear(); T.put(-6, -4.5, 0); const e = T.add('rusher', -6, -9); g.fighter.health.refill(); let min = 99; T.run(4, () => { min = Math.min(min, Math.hypot(e.position.x - g.hero.feet.x, e.position.z - g.hero.feet.z)); g.fighter.health.refill(); }); return min;""", lambda r: r < 2.7)
        await check("a Rusher follows the hero up to the platform", """T.clear(); T.put(12, 17, 0, 5); T.run(0.8); const e = T.add('rusher', 5, -4); let t = null; T.run(14, (i) => { g.fighter.health.refill(); if (t === null && e.position.y > 3.3) t = i / 60; }); return { y: e.position.y, seconds: t };""", lambda r: r["seconds"] is not None)
        await check("at most 2 Rushers attack at once, and they keep apart", """T.clear(); T.put(0, -5, 0); const es = [0,1,2,3,4].map((i) => T.add('rusher', 6 * Math.cos(i * 1.2), -5 + 6 * Math.sin(i * 1.2))); let max = 0, gap = 99; T.run(6, (f) => { g.fighter.health.refill(); max = Math.max(max, es.filter((e) => e.brain.isAttacking).length); if (f > 60) for (const a of es) for (const b of es) if (a !== b) gap = Math.min(gap, Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z)); }); return { max, gap };""", lambda r: r["max"] == 2 and r["gap"] > 0.3)
        await check("enemies stay above the floor and inside the level", """T.clear(); T.put(0, -5, 0); const es = [0,1,2].map((i) => T.add('rusher', i * 3 - 3, -9)); let low = 9; T.run(5, () => { g.fighter.health.refill(); for (const e of es) low = Math.min(low, e.position.y); }); return low;""", lambda r: r > -0.2)

        # ── Blaster ──
        await check("bolts land where the crosshair points, at 40 m", """T.clear(); T.put(-22, -4, 0); const e = T.add('rusher', 18, -4); T.freeze(e); T.hold('aim'); T.run(0.4); T.look(e); T.hold('attack'); T.run(1.1); T.release('attack', 'aim'); T.run(0.7); return { hp: e.health.current, m: 40 };""", lambda r: r["hp"] <= 25)
        await check("bolts land at 2 m too", """T.clear(); T.put(0, -5, 0); const e = T.add('rusher', 0, -3); T.freeze(e); T.hold('aim'); T.run(0.4); T.look(e); T.hold('attack'); T.run(0.55); T.release('attack', 'aim'); return e.health.current;""", lambda r: r <= 35)
        await check("a wall stops bolts", """T.clear(); T.put(0, -12, Math.PI); const e = T.add('rusher', 0, -19); T.freeze(e); T.hold('aim'); T.run(0.4); T.look(e); T.hold('attack'); T.run(1); T.release('attack', 'aim'); T.run(0.5); return e.health.current;""", lambda r: r == 50)
        await check("overheats on shot 9, locks briefly, then fires again while still hot", """T.clear(); T.put(0, -5, 0); let shots = 0; const f = g.world.fireHeroBolt.bind(g.world); g.world.fireHeroBolt = (...a) => { shots++; f(...a); }; T.hold('aim', 'attack'); T.run(1.6); const hot = g.fighter.heat.isOverheated; T.run(1); const locked = shots; T.run(0.45); const heat = g.fighter.heat.heat; T.release('aim', 'attack'); g.world.fireHeroBolt = f; return { locked, hot, after: shots, heat };""", lambda r: r["locked"] == 9 and r["hot"] and 9 < r["after"] <= 13 and r["heat"] > 0.6)

        # ── Drone ──
        await check("a drone keeps its distance, hovers and shoots", """T.clear(); T.put(0, -5, 0); const e = T.add('drone', 4, -5); let shots = 0; const f = g.world.enemyShoots.bind(g.world); g.world.enemyShoots = (x) => { shots++; f(x); }; T.run(8, () => g.fighter.health.refill()); g.world.enemyShoots = f; return { d: Math.hypot(e.position.x - g.hero.feet.x, e.position.z - g.hero.feet.z), y: e.position.y, shots };""", lambda r: 5.5 < r["d"] < 14 and 1.2 < r["y"] < 2.3 and r["shots"] >= 2)
        await check("drone bolts hurt a still hero and miss a strafing one", """const go = (move) => { T.clear(); T.put(0, -5, 0); const e = T.add('drone', 0, 5); if (move) T.hold('moveRight'); let hp = 100; T.run(3.2, (i) => { if (move && i % 90 === 45) { g.input.held.delete('moveRight'); g.input.press('moveLeft'); } if (move && i % 90 === 0) { g.input.held.delete('moveLeft'); g.input.press('moveRight'); } hp = Math.min(hp, g.fighter.health.current); }); T.release('moveLeft', 'moveRight'); return hp; }; return [go(false), go(true)];""", lambda r: r[0] < 100 and r[1] > r[0])
        await check("the blade can reach a drone", """T.clear(); T.put(0, -5, 0); const e = T.add('drone', 0, -2.5); T.freeze(e); T.tap('attack'); T.run(0.4); return e.health.current;""", lambda r: r == 15)

        # ── Gravity Well ──
        await check("well pulls enemies and crates in, then pops them out", """T.clear(); T.put(5, -6.2, 0); const es = [T.add('rusher', 2, -3), T.add('rusher', 8.5, -3), T.add('drone', 5, 0.5)]; const c = g.scene.getMeshByName('crate0');
            const will = g.fighter.xp.total.will; g.cam.pitch = 0.3; T.run(0.1); T.tap('power1'); T.run(0.4); const w = g.world.wells[0]; const at = w.position.clone(); T.run(1.5);
            const inside = es.map((e) => V.Distance(e.center, at)); const crate = V.Distance(c.position, at); T.run(1.2);
            return { open: w.open, inside, crate, crateAfter: V.Distance(c.position, at), hp: es.map((e) => e.health.current), will: g.fighter.xp.total.will - will, cooldown: g.fighter.cooldowns.secondsLeft('gravityWell') };""",
            lambda r: max(r["inside"]) < 1.5 and r["crate"] < 2 and r["crateAfter"] > r["crate"] + 0.5 and r["hp"] == [25, 25, 0] and r["will"] == 115 and 6 < r["cooldown"] < 8)
        await check("the power can't be used again during its cooldown", """T.clear(); T.put(0, -5, 0); T.tap('power1'); T.run(3); T.tap('power1'); T.run(0.2); return g.world.wells.length;""", lambda r: r == 0)

        # ── XP, waves, knockout ──
        await check("each style fills only its own pool", """T.clear(); T.put(0, -5, 0); const x0 = { ...g.fighter.xp.total }; const e = T.add('rusher', 0, -3); T.freeze(e); T.tap('attack'); T.run(0.5); const a = { ...g.fighter.xp.total }; T.hold('aim'); T.run(0.3); T.look(e); T.hold('attack'); T.run(0.1); T.release('attack', 'aim'); T.run(0.3); const b = g.fighter.xp.total; return [a.strength - x0.strength, a.skill - x0.skill, b.strength - a.strength, b.skill - a.skill, b.will - x0.will];""", lambda r: r == [10, 0, 0, 5, 0])
        await check("the dummy gives no XP and comes back", """T.clear(); T.put(-5, 0.6); const s = g.fighter.xp.total.strength; T.run(6, (i) => { if (i % 6 === 0) T.hold('attack'); else T.release('attack'); }); return [g.fighter.xp.total.strength - s, g.world.enemies.length, T.dummy().health.current > 0];""", lambda r: r == [0, 1, True])
        await check("F starts wave 1; clearing it leads to wave 2", """T.clear(); g.world.wave = 0; T.put(0, -5, 0); T.tap('startWave'); T.run(0.2); const n = g.world.foesLeft; T.tap('startWave'); const same = g.world.foesLeft; for (const e of [...g.world.enemies]) if (e.kind !== 'dummy') g.world.damageEnemy(e, { damage: 999, style: 'strength', from: g.hero.feet, knockback: 0, staggers: true, hitStop: 0, shake: 0, sound: null }); T.run(0.2); return { n, same, left: g.world.foesLeft, wave: g.world.wave, fighting: g.world.isFighting };""", lambda r: r == {"n": 2, "same": 2, "left": 0, "wave": 1, "fighting": False})
        await check("knocked out: falls, wakes up healthy on the pad, wave can be retried", """T.clear(); g.world.wave = 1; T.put(6, -6, 0); T.tap('startWave'); T.run(0.3); T.hold('moveForward', 'attack'); g.fighter.hurt(999, new V(0, 0, 0), g.hero.feet); T.run(1); const down = g.fighter.isDown, moved = g.hero.speed; T.run(2); T.release('moveForward', 'attack'); return { down, moved, up: !g.fighter.isDown, hp: g.fighter.health.current, foes: g.world.foesLeft, wave: g.world.wave, fighting: g.world.isFighting, d: Math.hypot(g.hero.feet.x, g.hero.feet.z) };""", lambda r: r["down"] and r["moved"] < 0.1 and r["up"] and r["hp"] == 100 and r["foes"] == 0 and r["wave"] == 1 and not r["fighting"] and r["d"] < 5)
        await check("health comes back after a while", """T.clear(); T.put(0, -5, 0); g.fighter.hurt(50, new V(0, 0, 0), g.hero.feet); T.run(4.5); const early = g.fighter.health.current; T.run(3); return [early, g.fighter.health.current];""", lambda r: r[0] == 50 and 70 < r[1] < 80)
        await check("a press during hit-stop isn't lost", """T.clear(); T.put(0, -5, 0); g.world.hitStop = 0.1; T.tap('jump'); T.run(0.3); return g.hero.feet.y;""", lambda r: r > 0.5)
        await check("ten waves in a row: no leftovers, no crash", """T.clear(); const count = () => g.scene.meshes.length; T.put(0, -5, 0); T.run(1); const m0 = count(), n0 = g.scene.transformNodes.length; g.world.wave = 0; for (let w = 0; w < 10; w++) { T.tap('startWave'); T.run(1, () => g.fighter.health.refill()); for (const e of [...g.world.enemies]) if (e.kind !== 'dummy') g.world.damageEnemy(e, { damage: 999, style: 'skill', from: g.hero.feet, knockback: 0, staggers: true, hitStop: 0, shake: 0, sound: null }); T.run(0.3); } T.run(4); return { meshes: count() - m0, nodes: g.scene.transformNodes.length - n0, wave: g.world.wave };""", lambda r: r == {"meshes": 0, "nodes": 0, "wave": 10})

        # ── Bugs found by QA on 2026-12-23: keep them dead ──
        reach = """const go = (x, y, z, ex, ez) => { T.clear(); T.put(x, z, 0, y + 1); T.run(0.6); const e = T.add('rusher', ex, ez); e.brain.wake(); let t = null; const f = g.fighter.hurt.bind(g.fighter); g.fighter.hurt = (...a) => { const r = f(...a); if (r === 'hit' && t === null) t = n; return r; }; let n = 0; T.run(25, (i) => { n = i / 60; g.fighter.health.refill(); }); delete g.fighter.hurt; return t; }; """
        await check("Rushers reach: bridge, behind the wall, beside the stairs, far corner, under the bridge", reach + "return [go(0, 3.6, 17.2, 13, -13), go(0, 0, -18, 0, -5), go(17, 0, 8, -20, 1), go(0, 0, 25, 13, -13), go(0, 0, 17.2, -18, -6)];", lambda r: all(t is not None for t in r))
        await check("a crate wedged beside the ramp doesn't trap a Rusher", reach + """const c = g.world.level.crates[0]; const p = c.transformNode.position; const old = p.clone(); const Z = V.Zero(); T.clear(); T.put(17, 8, 0, 1); T.run(0.4); c.disablePreStep = false; p.set(12.4, 0.6, 3.1); c.setLinearVelocity(Z); c.setAngularVelocity(Z); T.run(0.05); c.disablePreStep = true; const e = T.add('rusher', 8, 2.9); e.brain.wake(); let t = null; const f = g.fighter.hurt.bind(g.fighter); let n = 0; g.fighter.hurt = (...a) => { const r = f(...a); if (r === 'hit' && t === null) t = n; return r; }; T.run(15, (i) => { n = i / 60; g.fighter.health.refill(); }); delete g.fighter.hurt; c.disablePreStep = false; p.copyFrom(old); T.run(0.05); c.disablePreStep = true; return t;""", lambda t: t is not None)
        await check("Rushers reach a hero on a beacon and on stacked crates", """const go = (x, z, y) => { T.clear(); T.put(x, z, 0, y); T.run(0.5); const e = T.add('rusher', x + 5, z - 4); let hits = 0; T.run(6, () => { if (g.fighter.health.current < 100) { hits++; g.fighter.health.refill(); } }); return hits; }; const b = go(2.26, 2.26, 3); const c0 = g.world.level.crates; const V0 = V.Zero(); for (const [i, y] of [[0, 0.5], [1, 1.55]]) { c0[i].disablePreStep = false; c0[i].transformNode.position.set(-3, y, -4); c0[i].setLinearVelocity(V0); c0[i].setAngularVelocity(V0); } T.run(0.1); c0[0].disablePreStep = c0[1].disablePreStep = true; const stack = go(-3, -4, 3.3); for (const [i, x] of [[0, 6], [1, 8]]) { c0[i].disablePreStep = false; c0[i].transformNode.position.set(x, 0.6, -10); c0[i].setLinearVelocity(V0); c0[i].setAngularVelocity(V0); } T.run(0.1); c0[0].disablePreStep = c0[1].disablePreStep = true; return [b, stack];""", lambda r: r[0] > 0 and r[1] > 0)
        await check("jumping still avoids a leap", """T.clear(); T.put(0, -5, 0); const e = T.add('rusher', 5, -5); let done = false; T.run(2.2, () => { if (!done && e.brain.windupProgress > 0.4) { done = true; g.input.press('jump'); } else g.input.held.delete('jump'); if (e.brain.state === 'recover') e.brain.tick = () => 'stay'; }); return { done, hp: g.fighter.health.current };""", lambda r: r == {"done": True, "hp": 100})
        await check("a drone caught while firing shoots once, not every tick", """T.clear(); T.put(0, -5, 0); const e = T.add('drone', 0, 4); let shots = 0; const f = g.world.enemyShoots.bind(g.world); g.world.enemyShoots = (x) => { shots++; f(x); }; T.run(5, () => { g.fighter.health.refill(); if (shots === 1 && !g.world.wells.length) { g.fighter.cooldowns.clear(); g.world.throwWell(g.hero.feet, 0); g.world.wells[0].position = e.center; g.world.wells[0].rangeLeft = 0; } }); g.world.enemyShoots = f; return shots;""", lambda r: 1 <= r <= 2)
        await check("dodge + jump together: roll first, then jump, never an airborne roll", """T.clear(); T.put(0, -5, 0); T.hold('dodge', 'jump'); let top = 0, during = 0; T.run(0.33, () => { during = Math.max(during, g.hero.feet.y); }); T.release('dodge', 'jump'); return during;""", lambda r: r < 0.1)
        await check("Q during a roll goes off after it", """T.clear(); T.put(0, -5, 0); T.tap('dodge'); T.run(0.15); T.tap('power1'); T.run(0.4); return g.world.wells.length;""", lambda r: r == 1)
        await check("dodge right after a swing starts, and during a heavy charge, still happens", """const go = (wait, hold) => { T.clear(); T.put(0, -5, 0); T.hold('attack'); T.run(wait); if (!hold) T.release('attack'); T.tap('dodge'); let rolled = false; T.run(0.3, () => { rolled = rolled || g.fighter.dodge.isRolling; }); T.release('attack'); return rolled; }; return [go(0.02, false), go(0.3, true)];""", lambda r: r == [True, True])
        await check("raising the blaster doesn't cut a swing short", """T.clear(); T.put(0, -5, 0); T.tap('attack'); T.run(0.2); T.hold('aim'); T.frame(); const p = g.fighter.blade.phase; T.release('aim'); return p;""", lambda r: r == "recovery")
        await check("the stairs are solid from the side", """T.clear(); T.put(16.5, 10, -Math.PI / 2); T.hold('moveForward'); T.run(1.5); T.release('moveForward'); return g.hero.feet.x;""", lambda r: r > 14)
        await check("a well doesn't grab through a wall", """T.clear(); T.put(0, -13, Math.PI); const e = T.add('rusher', 0, -17.6); T.freeze(e); T.tap('power1'); T.run(3); return e.health.current;""", lambda r: r == 50)
        await check("without the mouse the fight is paused", """T.clear(); T.put(0, -5, 0); T.add('rusher', 4, -5); g.input.started = true; const t0 = g.loop.tickCount; T.run(2); const t1 = g.loop.tickCount; g.input.started = false; T.run(0.1); return [t1 - t0, g.loop.tickCount - t1];""", lambda r: r[0] == 0 and r[1] > 0)
        await check("finding a way is fast (ms, worst of 200)", """T.clear(); const n = g.world.nav; let worst = 0, total = 0; for (let i = 0; i < 200; i++) { const a = new V(-20 + (i * 7) % 40, 0, -14 + (i * 5) % 12), b = new V(0, 3.6, 17.2); const t = performance.now(); n.next(a, b); const d = performance.now() - t; worst = Math.max(worst, d); total += d; } return { worst: +worst.toFixed(2), average: +(total / 200).toFixed(2), points: n.nodes.length };""", lambda r: r["average"] < 4)

        # ── Upgrades (#18) ──
        own = "const own = (...ids) => { g.fighter.upgrades.owned.clear(); for (const i of ids) g.fighter.upgrades.owned.add(i); }; "
        await check("longer blade reaches farther", own + """const go = () => { T.clear(); const e = T.add('rusher', 2.9, -5); T.freeze(e); T.put(0, -5, Math.PI / 2); const f = g.fighter.beginSwing; g.fighter.lungeSpeed = 0; T.tap('attack'); g.fighter.lungeSpeed = 0; T.run(0.3); return e.health.current; }; own(); const a = go(); own('longBlade'); const b = go(); own(); return [a, b];""", lambda r: r == [50, 40])
        await check("air combo: three hits and hangs in the air", own + """const go = () => { T.clear(); T.put(-5, 0.6); T.dummy().health.refill(); T.tap('jump'); T.run(0.2); let air = 0; T.run(1.8, (i) => { if (i % 6 === 0) T.hold('attack'); else T.release('attack'); if (g.hero.state === 'airborne') air++; }); return air / 60; }; own(); const a = go(); own('airCombo'); const b = go(); own(); return [a, b];""", lambda r: r[1] > r[0] + 0.5)
        await check("plunge: slams down and hurts everyone around", own + """T.clear(); own('longBlade', 'airCombo', 'plunge'); T.put(0, -5, 0); const es = [T.add('rusher', 2.5, -5), T.add('rusher', -2.5, -5), T.add('rusher', 0, 2)]; es.forEach(T.freeze); T.tap('jump'); T.run(0.2); T.hold('attack'); let fast = 0; T.run(1, () => { if (g.fighter.isPlunging) fast++; }); T.release('attack'); T.run(0.5); const y = g.hero.feet.y, hp = es.map((e) => e.health.current); T.hold('moveForward'); T.run(0.3); T.release('moveForward'); own(); return { hp, fast, y, moves: g.hero.speed > 2 };""", lambda r: r["hp"][0] <= 20 and r["hp"][1] <= 20 and r["hp"][2] == 50 and r["fast"] > 0 and abs(r["y"]) < 0.1 and r["moves"])
        await check("blade kills heal, blaster kills don't", own + """T.clear(); own('bladeHeal'); T.put(0, -5, 0); g.fighter.health.damage(50); g.fighter.sinceHurt = 0; const kill = (style) => { const e = T.add('rusher', 5, 5); g.world.damageEnemy(e, { damage: 99, style, from: g.hero.feet, knockback: 0, staggers: false, hitStop: 0, shake: 0, sound: null }); return g.fighter.health.current; }; const r = [kill('skill'), kill('strength')]; own(); return r;""", lambda r: r == [50, 62])
        await check("cooler blaster: 12th shot overheats, not the 9th", own + """T.clear(); own('coolRunning'); T.put(0, -5, 0); let shots = 0; const f = g.world.fireHeroBolt.bind(g.world); g.world.fireHeroBolt = (...a) => { shots++; f(...a); }; T.hold('aim', 'attack'); T.run(3, () => { if (g.fighter.heat.isOverheated) T.release('attack'); }); T.release('aim', 'attack'); g.world.fireHeroBolt = f; own(); return shots;""", lambda r: r == 12)
        await check("air dodge: once per jump, about 4 m", own + """const go = () => { T.clear(); T.put(0, -5, 0); T.tap('jump'); T.run(0.2); T.hold('moveRight'); const x = g.hero.feet.x; T.tap('dodge'); const first = g.fighter.dodge.isRolling; T.run(0.36); const d = g.hero.feet.x - x; T.release('moveRight'); g.fighter.dodge.cooldownLeft = 0; T.tap('dodge'); const again = g.fighter.dodge.isRolling && g.hero.state === 'airborne'; T.run(1); return [first, again, d]; }; own(); const a = go(); own('airDodge'); const b = go(); own(); return [a, b];""", lambda r: r[0][0] is False and r[1][0] is True and r[1][1] is False and near(r[1][2], 4.1, 0.5))
        await check("piercing bolts hit two in a row, not three", own + """T.clear(); own('piercing'); T.put(-5, -4, Math.PI / 2); const es = [T.add('rusher', 0, -4), T.add('rusher', 3, -4), T.add('rusher', 6, -4)]; es.forEach(T.freeze); T.hold('aim'); T.run(0.3); T.look(es[0]); T.hold('attack'); T.frame(); T.release('attack', 'aim'); T.run(0.6); own(); return es.map((e) => e.health.current);""", lambda r: r == [45, 45, 50])
        await check("rolling through an attack: cold blaster, double damage for 3 s", own + """T.clear(); own('perfectDodge'); T.put(0, -5, 0); g.fighter.heat.heat = 0.8; T.tap('dodge'); T.run(0.1); g.fighter.hurt(5, new V(0, 0, 0), g.hero.feet); const heat = g.fighter.heat.heat, d = g.fighter.boltDamage; T.run(3.2); const later = g.fighter.boltDamage; own(); return [heat, d, later];""", lambda r: r == [0, 10, 5])
        await check("bigger, quicker well; caught enemies take 50% more", own + """T.clear(); own('bigWell', 'quickWell', 'vulnerable'); T.put(0, -5, 0); const e = T.add('rusher', 7.4, -5); T.freeze(e); g.world.throwWell(g.hero.feet, 0); const w = g.world.wells[0]; w.position = new V(0, 1, -5); w.rangeLeft = 0; T.run(2.4); const hp = e.health.current; T.clear(); T.tap('power1'); const cd = g.fighter.cooldowns.secondsLeft('gravityWell'); T.run(3); own(); return [hp, cd];""", lambda r: r[0] == 12.5 and 6.9 < r[1] <= 7)
        await check("golden parachute saves you once, then the power is on cooldown", own + """T.clear(); own('lastChance'); T.put(0, -5, 0); const e = T.add('rusher', 1.5, -5); T.freeze(e); const k = g.fighter.knockouts; g.fighter.hurt(500, new V(0, 0, 0), g.hero.feet); const a = [g.fighter.health.current, g.fighter.isDown, e.health.current]; T.run(1.5); g.fighter.hurt(500, new V(0, 0, 0), g.hero.feet); const b = g.fighter.isDown; T.run(4); own(); return [...a, b, g.fighter.knockouts - k];""", lambda r: r == [25, False, 25, True, 1])
        await check("golden parachute mid-crowd: enemies killed by it don't crash the game", own + """T.clear(); own('lastChance'); T.put(0, -5, 0); const es = [0,1,2,3].map((i) => T.add('rusher', 1.6 * Math.cos(i * 1.57), -5 + 1.6 * Math.sin(i * 1.57))); es.forEach((e) => { e.health.damage(30); e.brain.wake(); }); g.fighter.health.damage(90); g.fighter.sinceHurt = 0; const t0 = g.loop.tickCount; T.run(3, () => { g.fighter.sinceHurt = 0; }); own(); return { foes: g.world.foesLeft, ran: g.loop.tickCount - t0 > 150, hp: g.fighter.health.current };""", lambda r: r["foes"] == 0 and r["ran"])
        await check("plunge and air combo together: taps combo, holding slams, once per 4 s", own + """own('longBlade', 'airCombo', 'plunge'); const air = (each, s) => { T.tap('jump'); T.run(0.15); const names = []; let slams = 0, was = false; T.run(s, (i) => { each(i); const f = g.fighter; if (f.blade.started) names.push(f.blade.swing.name); if (f.isPlunging && !was) slams++; was = f.isPlunging; }); T.release('attack'); return [new Set(names).size, slams]; }; T.clear(); T.put(0, -5, 0); const taps = air((i) => { if (i % 18 === 0) T.hold('attack'); if (i % 18 === 7) T.release('attack'); }, 1.1); T.clear(); const hold = air((i) => { if (i === 0) T.hold('attack'); }, 1.2); T.run(0.6); const again = air((i) => { if (i === 0) T.hold('attack'); }, 1.2); own(); return { taps, hold: hold[1], again: again[1] };""", lambda r: r["taps"][0] >= 3 and r["taps"][1] == 0 and r["hold"] == 1 and r["again"] == 0)
        await check("a dodge pressed at the end of a slam's recovery isn't lost", own + """T.clear(); own('plunge'); T.put(0, -5, 0); T.tap('jump'); T.run(0.15); T.hold('attack'); let ok = false; T.run(1.5, () => { const f = g.fighter; if (f.slamPause > 0.04 && f.slamPause < 0.08) g.input.press('dodge'); else g.input.held.delete('dodge'); ok = ok || f.dodge.isRolling; }); T.release('attack'); own(); return ok;""", lambda r: r is True)
        await check("menu: U pauses, Buy works, refund works, U resumes", own + """T.clear(); own(); T.put(0, -5, 0); g.fighter.xp.spent = { strength: 0, skill: 0, will: 0 }; g.fighter.xp.total.strength = 100; T.add('rusher', 5, -5); T.tap('upgrades'); const t0 = g.loop.tickCount; T.run(1); const paused = g.loop.tickCount - t0; const q = (s) => document.querySelector('#upgrades ' + s); q('[data-buy=longBlade]').click(); const has = g.fighter.upgrades.has('longBlade'), left = g.fighter.xp.available('strength'); q('[data-do=refund]').click(); const back = g.fighter.xp.available('strength'); T.tap('upgrades'); g.input.started = false; const open = g.menu.isOpen; T.run(0.5); return { paused, has, left, back, open, runs: g.loop.tickCount - t0 > 10 };""", lambda r: r == {"paused": 0, "has": True, "left": 40, "back": 100, "open": False, "runs": True})

        # ── Pictures ──
        await pg.evaluate("""() => { const g = game; T.clear(); g.world.wave = 0; T.put(-5, 0.4, 0); T.tap('attack'); T.run(0.15); }""")
        await shot("blade")
        await pg.evaluate("""() => { const g = game; T.clear(); T.put(0, -9, 0); const es = [T.add('rusher', -1.8, -4.5), T.add('rusher', 2.4, -5), T.add('drone', 0.5, 0)]; T.run(0.9, () => g.fighter.health.refill()); }""")
        await shot("fight")
        await pg.evaluate("""() => { const g = game; T.clear(); T.put(0, -9, 0); const e = T.add('rusher', 0.5, -2); T.freeze(e); T.hold('aim'); T.run(0.4); T.look(e); T.hold('attack'); T.run(0.85); }""")
        await shot("blaster")
        await pg.evaluate("""() => { const g = game; T.release('aim', 'attack'); T.clear(); T.put(5, -7.5, 0); for (const x of [2.5, 7.5]) T.add('rusher', x, -2.5); g.cam.pitch = 0.22; T.run(0.1); T.tap('power1'); T.run(1.6); }""")
        await shot("well")
        await pg.evaluate("() => T.run(0.95)")
        await shot("pop")
        await pg.evaluate("""() => { const g = game; T.clear(); T.put(0, -5, 0); T.hold('moveRight'); T.run(0.2); T.tap('dodge'); T.run(0.12); }""")
        await shot("dodge")
        errors = [e for e in errors if "Failed to load resource" not in e]
        failures += bool(errors)
        print("PASS" if not errors else "FAIL", "no page errors", errors[:3])
        await b.close()
    sys.exit(1 if failures else 0)

asyncio.run(main())
