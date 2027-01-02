# Browser test of the ship as a home: both floors, stairs, bunk, stove, pilot seat, dummy, lamps, camera. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/home-test.py <game URL> <screenshot folder>
# Same needs as smoke-test.py. Talks and walks with real keys, but steps the game itself so timing is exact. Exits 1 if a check fails.
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
  window.D = () => g.director; if (g.director) g.director.quiet = true; window.S = () => g.director.story;
  window.T = { V, run(n) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } },
    put(x, z, yaw, y = 1.2) { g.hero.placeAt(new V(x, y, z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; T.run(0.5); },
    near(id) { const p = D().folk.get(id).at, w = D().place.people[id].yaw; T.put(p.x + Math.sin(w) * 1.9, p.z + Math.cos(w) * 1.9, w + Math.PI, p.y + 1.2); },
    beat() { for (const e of [...g.world.enemies]) { e.health.damage(1e9); g.world.remove(e); } T.run(0.1); } }; }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        ctx = await b.new_context(viewport={"width": 1280, "height": 720})
        pg = await ctx.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text else None)
        ev = pg.evaluate
        async def shot(name):
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/home-{name}.png")
        async def key(code):
            await pg.keyboard.press(code); await ev("T.run(0.05)")
        async def open_title():
            await pg.goto(URL); await pg.wait_for_selector("text=Settings", timeout=120000)
        async def new_game(name="Ada"):
            await open_title()
            await pg.click("text=New game")
            if await pg.query_selector("text=Start over"): await pg.click("text=Start over")
            await pg.keyboard.type(name); typed = await pg.input_value("#hero-name"); await pg.click("text=Begin")
            await pg.wait_for_function("game.director && game.input.hasMouse", timeout=20000); await ev(HELPERS); return typed
        async def skip_intro():
            for _ in range(3): await pg.wait_for_timeout(420); await key("Enter")
        async def talk(who, *answers):
            """Walk up, press F, then answer with the number keys. An answer is part of its words."""
            await ev("(w) => T.near(w)", who); await key("KeyF")
            answers = list(answers)
            for _ in range(40):
                if not await ev("D().box.isOpen"): break
                await ev("T.run(0.2)"); await key("Space"); # show all the words
                if not await ev("D().box.isOpen"): break
                options = await ev("[...document.querySelectorAll('#talk .answers button span')].map((x) => x.textContent)")
                if options:
                    want = answers.pop(0) if answers else options[-1]
                    n = next((i for i, o in enumerate(options) if want in o), 0)
                    await ev("T.run(0.2)"); await key(f"Digit{n + 1}")
            await ev("T.run(1)")
        async def at(x, z, yaw, y=1.2):
            await ev("([x, z, yaw, y]) => T.put(600 + x, z, yaw, y)", [x, z, yaw, y])
        words = lambda: ev("D().usable()?.words ?? ''")
        async def toast(): return await ev("document.querySelector('#story .toasts')?.textContent ?? ''")
        async def walk(seconds, sprint=False):
            await ev("([s, r]) => { const h = game.input.held; h.add('moveForward'); if (r) h.add('sprint'); T.run(s); h.delete('moveForward'); h.delete('sprint'); }", [seconds, sprint])

        await new_game(); await skip_intro()
        await ev("(() => { const s = S(); s.stage = 'done'; s.ending = 'miners'; s.trip = 'done'; s.house = 'open'; for (const c of ['tilly', 'pip', 'lou', 'vesper']) s.crew.add(c); D().jump('ship'); T.run(1); })()")
        await shot("in")

        # ── Two floors ──
        await at(-4.35, -4.9, 0); await walk(1.6); top = await ev("game.hero.feet.asArray()")
        check("up the stairs without jumping", 3 < top[1] < 3.2 and top[2] > 0.5, top)
        await ev("T.run(2.5)"); dog = await ev("D().dog.at.asArray()"); check("the dog comes along", abs(dog[1] - 3.1) < 0.4, dog); await shot("upstairs")
        await at(-4.35, 2, 3.14, 4.4); await walk(1.7); low = await ev("game.hero.feet.asArray()"); check("and down again", low[1] < 0.1 and low[2] < -3.7, low)
        await ev("T.run(3)"); dog = await ev("D().dog.at.asArray()"); check("so does the dog", dog[1] < 1.3 and dog[2] < 0, dog)
        air, tilt = await ev("""() => { T.put(595.65, 1.9, Math.PI, 4.4); const h = game.input.held; h.add('moveForward'); let n = 0, most = 0; for (let i = 0; i < 80; i++) { T.run(1 / 60); n += game.hero.state === 'airborne'; most = Math.max(most, game.cam.pitch); } h.delete('moveForward'); T.run(2); return [n, [most, game.cam.pitch]]; }""")
        check("he walks down, he doesn't hop", air < 9, air); check("the camera looks down the stairs, and up again", tilt[0] > 0.3 and tilt[1] < 0.2, tilt)
        await at(1, 3, 3.14, 4.4); await walk(2); edge = await ev("game.hero.feet.asArray()"); check("the rail holds", edge[1] > 3 and edge[2] > 0.5, edge)
        await ev("game.input.held.add('moveForward')"); await pg.keyboard.press("Space"); await ev("T.run(1.6); game.input.held.delete('moveForward')"); down = await ev("game.hero.feet.asArray()")
        check("jumping over it lands you in the hold", down[1] < 0.1 and down[2] < 0.6, down)
        lost = await ev("""() => { const out = []; for (const [x, z, y] of [[0, -7, 1.2], [0, -2, 1.2], [3, -1.8, 1.2], [0, 2, 1.2], [0, 6, 1.2], [-2.5, 5.4, 1.2], [2.2, 1.5, 1.2], [0, 2.2, 4.4], [-3, 4.6, 4.4], [0, 7.5, 4.4], [3, 6, 4.4], [0, 9.3, 4.4], [-2.9, 9.4, 4.4], [3, 9.6, 4.4], [0, 10.9, 3.9]]) for (let a = 0; a < 12; a++) {
          T.put(600 + x, z, (a * Math.PI) / 6, y); const h = game.input.held; h.add('moveForward'); h.add('sprint'); T.run(1.2); const one = game.hero.feet.clone(); T.run(1.2); h.delete('moveForward'); h.delete('sprint'); const p = game.hero.feet;
          if (!D().place.holds(p) || Math.abs(p.x - 600) > 5.1 || p.z > 13.7 || p.z < -9.9 || p.y < -0.2 || p.y > 4.6 || (y > 2 && p.y < (p.z > 9.9 ? 2.5 : 2.9) && p.z > 0.8)) out.push([x, z, a, p.x - 600, p.y, p.z].map((n) => Math.round(n * 10) / 10)); } return out; }""")
        check("nobody gets through a wall, a floor or the window", lost == [], lost)
        stuck = await ev("""() => { const out = []; for (const y of [1.2, 4.4]) for (let x = -4.6; x <= 4.7; x += 0.9) for (let z = y > 2 ? 1 : -9.3; z < (y > 2 ? 11.2 : 9); z += 0.9) { if (y < 2 && x < -3.6 && z > -2.4 && z < 0.6) continue; if (z > 9.4 && Math.abs(x) > 2.4 && Math.hypot(x / 3.4, (z - 9.4) / 2.6) > 1) continue; /* inside a desk */ let best = 0; for (const a of [0, 1.57, 3.14, 4.71]) { T.put(600 + x, z, a, y); const from = game.hero.feet.clone(), h = game.input.held; h.add('moveForward'); T.run(0.5); h.delete('moveForward'); best = Math.max(best, Math.hypot(game.hero.feet.x - from.x, game.hero.feet.z - from.z)); } if (best < 0.7) for (const a of [0, 1.57, 3.14, 4.71]) { T.put(600 + x, z, a, y); const from = game.hero.feet.clone(), h = game.input.held; h.add('moveForward'); game.input.pressedForTick.add('jump'); T.run(1); h.delete('moveForward'); best = Math.max(best, Math.hypot(game.hero.feet.x - from.x, game.hero.feet.z - from.z)); } if (best < 0.7) out.push([x, z, y, best].map((n) => Math.round(n * 10) / 10)); } return out; }""")
        check("wherever you land, you can walk away", len(stuck) == 0, stuck)
        near = await ev("""() => { const out = []; let low = 9; for (const [x, z, y] of [[-3.35, 5.2, 1.2], [0, 7.5, 1.2], [-4.35, -1.4, 3.2], [2, 3, 1.2], [-2.9, 7.5, 1.2], [3.4, 9.3, 4.4], [0, 10.8, 3.9], [-4.2, 4.8, 4.4], [0, -8.5, 1.2], [3, 4.8, 4.4]]) for (let a = 0; a < 8; a++) { T.put(600 + x, z, (a * Math.PI) / 4, y); T.run(0.3); const c = game.cam.at, d = V3(c, game.hero.feet); if (Math.abs(c.x - 600) > 5.25 || c.y > 6.55 || c.z > 14.1 || c.z < -10.1 || c.y < 0 || (c.z > 0.6 && Math.abs(c.y - 2.95) < 0.12)) out.push([x, z, a, c.x - 600, c.y, c.z].map((n) => Math.round(n * 10) / 10)); } return out; function V3(a, b) { return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); } }""")
        check("the camera stays inside, and out of the floor", near == [], near)

        # ── The cockpit ──
        await at(0, 9.2, 0, 4.4); await walk(1.1); pit = await ev("game.hero.feet.asArray()"); check("down the steps into the pit", 2.5 < pit[1] < 2.7 and pit[2] > 10.6, pit)
        await ev("T.put(game.hero.feet.x, game.hero.feet.z, Math.PI, 3.9)"); await walk(1.2); out = await ev("game.hero.feet.asArray()"); check("and up again without jumping", out[1] > 3.05 and out[2] < 10, out)
        rooms = "game.scene.meshes.filter((m) => m.parent?.name === 'ship rooms' && m.getTotalVertices() > 0 && m.isEnabled())"
        for _ in range(80):
            if await ev(rooms + ".length") > 20: break
            await pg.wait_for_timeout(500)
        first = await ev(rooms + ".map((m) => m.uniqueId)"); check("walls, floors and cockpit are there", len(first) > 20, len(first))
        await at(0, -6, 0); await shot("junker")
        async def upgrade(n):
            await ev("(n) => { const p = S().fleet.parts; for (const k in p) p[k] = 0; const ids = Object.keys(p); for (let i = 0; i < n; i++) p[ids[i % 4]]++; D().refit(); }", n)
            await ev("Promise.race([game.places.here.renew(S().fleet.condition), new Promise((d) => setTimeout(d, 40000))])"); await ev("T.run(0.2)")
        await upgrade(3); check("three improvements: still a junker", await ev(rooms + ".map((m) => m.uniqueId)") == first)
        await upgrade(4); second = await ev(rooms + ".map((m) => m.uniqueId)"); t = await toast(); await shot("patched"); check("four: patched up, and the old rooms are gone", len(second) > 20 and not set(first) & set(second) and "patched up" in t, t)
        await upgrade(9); t = await toast(); await shot("flagship"); check("nine: like new", "like new" in t, t)
        # Another place may still be arriving in the background: a leak grows every time, that only once
        for _ in range(3):
            textures = await ev("game.scene.textures.length"); await upgrade(0); await upgrade(9); await upgrade(0)
            if abs(await ev("game.scene.textures.length") - textures) <= 2: break
        check("changing back and forth leaves nothing behind", abs(await ev("game.scene.textures.length") - textures) <= 2, [textures, await ev("game.scene.textures.length")])

        # ── Upstairs is far from downstairs ──
        await at(3.3, 3.9, 0, 4.4); a = await words(); check("you don't talk through the floor", "Nan" not in a, a)
        await at(-0.2, 7.3, 0); c = await words(); check("nor read the map from below", "map" not in c, c)

        # ── The stove ──
        await at(3.4, 2.7, 1.57); w = await words(); await key("KeyF"); await ev("T.run(4)"); await key("Space"); await shot("stove"); await key("Digit2"); await ev("T.run(0.4)")
        check("the stove: chili, and a stronger blade", "cooking" in w and await ev("S().meal") == "chili" and await ev("game.fighter.comfort.blade") == 1.1 and "chili" in await toast(), [w, await ev("S().meal")])
        await key("KeyF"); await ev("T.run(4)"); await key("Space"); await key("Digit1"); await ev("T.run(0.4)"); check("one at a time: now it's stew", await ev("[S().meal, game.fighter.comfort.blade, game.fighter.health.max].join()") == "stew,1,120", await ev("S().meal"))

        # ── The dummy ──
        await at(-1.75, -7.9, -1.57)
        for _ in range(4): await pg.mouse.down(); await ev("T.run(0.05)"); await pg.mouse.up(); await ev("T.run(0.42)")
        xp = await ev("game.fighter.xp.available('strength')"); await shot("dummy"); await ev("T.run(2.2)"); t = await toast()
        check("the dummy adds up your hits, and teaches you nothing", "damage in" in t and "a second" in t and xp == 0, [t, xp])
        n = await ev("game.world.enemies.length"); await ev("D().jump('overtime'); T.run(0.5)"); away = await ev("game.world.enemies.length"); await ev("D().jump('ship'); T.run(0.5)")
        check("he stays on the ship", n == 1 and away == 0 and await ev("game.world.enemies.length") == 1, [n, away])

        # ── The bunk ──
        await ev("S().work.clock = 10; S().work.shops.gifts = 1"); await at(-2.9, 7.5, -1.57); w = await words(); await key("KeyF")
        async def slept():
            for _ in range(40):
                await pg.wait_for_timeout(150); await ev("T.run(0.1)")
                if not await ev("D().isBusyTalking"): break
            await pg.wait_for_timeout(300); await ev("T.run(0.2)")
        await slept(); check("not tired: just a rest", "Lie down" in w and not await ev("S().rested") and "Not tired" in await toast(), w)
        credits = await ev("S().credits"); await ev("S().work.clock = 80"); await at(-2.9, 7.5, -1.57); w = await words(); await key("KeyF"); await slept(); await shot("morning")
        check("tired: payday, and well rested", "Sleep" in w and await ev("S().rested") and await ev("game.fighter.comfort.xp") == 1.25 and await ev("S().credits") > credits and await ev("S().work.clock") < 20, [w, credits, await ev("S().credits")])

        # ── The pilot's seat ──
        await at(-0.8, 10.65, 0, 3.8); w = await words(); await key("KeyF"); await ev("T.run(6)"); sits = await ev("game.hero.isSitting"); alone = not await ev("game.map.isOpen"); framed = await ev("game.cam.hasShot"); await shot("seat"); check("sit down: only the view, no map", "seat" in w and sits and alone and framed, [w, sits, alone, framed])
        w = await words(); await key("KeyF"); opened = await ev("game.map.isOpen"); await pg.keyboard.press("Escape"); await pg.wait_for_function("game.input.hasMouse", timeout=5000); await ev("T.run(2)")
        still = await ev("game.hero.isSitting && game.cam.hasShot && !game.map.isOpen"); check("use it again: the map. Close it: still sitting, same view", "Where to" in w and opened and still, [w, opened, still])
        await walk(0.4); check("walking gets you up, and the camera comes along", not await ev("game.hero.isSitting") and not await ev("game.cam.hasShot"))

        await at(-0.8, 10.65, 0, 3.8); await key("KeyF"); await ev("T.run(0.3)"); await key("KeyF"); once = await ev("game.map.isOpen"); await pg.keyboard.press("Escape"); await pg.wait_for_function("game.input.hasMouse", timeout=5000); await ev("T.run(2.5)")
        check("closed is closed: the map doesn't come back by itself", once and not await ev("game.map.isOpen"), once)

        # ── Light ──
        for g, most in (("light", 3), ("medium", 12), ("full", 12)):
            await ev(f"game.film.setGraphics('{g}'); T.run(0.3)"); n = await ev("game.scene.lights.filter((l) => l.name === 'ship lamp' && l.isEnabled()).length"); await at(0.8, -6, 0); await shot(f"graphics-{g}")
            check(f"lamps in {g} graphics", (n == 3) if g == "light" else 6 < n <= most, n)
        await ev("D().jump('overtime'); T.run(0.3)"); n = await ev("game.scene.lights.filter((l) => l.isEnabled() && /^(near|ship) lamp/.test(l.name)).length"); check("they're off when you're out", n == 0, n)
        meshes = await ev("game.scene.meshes.length"); await ev("for (let i = 0; i < 3; i++) { D().jump('ship'); T.run(0.2); D().jump('overtime'); T.run(0.2); }"); again = await ev("game.scene.meshes.length"); check("coming and going leaves nothing behind", abs(again - meshes) <= 20, [meshes, again])
        # ── Continue aboard ──
        await ev("D().jump('ship'); T.run(0.3)"); await ev("Promise.race([D().ready, new Promise((d) => setTimeout(d, 40000))])"); await pg.wait_for_timeout(300)
        async def slow(route):
            await asyncio.sleep(3); await route.continue_()
        await ctx.route("**/rooms*.bin", slow); await open_title(); await pg.click("text=Continue")
        seen = "[document.querySelector('#story .curtain').classList.contains('on'), game.scene.meshes.filter((m) => m.parent?.name === 'ship rooms' && m.getTotalVertices() > 0 && m.isEnabled()).length]"
        await pg.wait_for_function("window.game?.director", timeout=60000); early = await ev(seen)
        await pg.wait_for_function("!document.querySelector('#story .curtain').classList.contains('on')", timeout=60000); late = await ev(seen)
        check("Continue aboard: the curtain stays until the walls are there", early == [True, 0] and late[1] > 20, [early, late]); await ctx.unroute("**/rooms*.bin")
        check("no errors", not errors, errors[:3])
        await b.close()

asyncio.run(main())
print("ALL CHECKS PASSED" if failures == 0 else f"{failures} CHECKS FAILED")
sys.exit(failures > 0)
