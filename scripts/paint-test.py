# Browser test of Still Life, the painted planet: map, brushes, every sky, all endings, saves, the look. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/paint-test.py <game URL> <screenshot folder>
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
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/paint-{name}.png")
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
        art = lambda: ev("S().art")
        async def colors():
            """Average color of the upper middle of the picture, and how flat it is (paint is flat between edges)."""
            return await ev("""async () => { game.scene.render(); const c = game.engine.getRenderingCanvas(), d = document.createElement('canvas'); d.width = 64; d.height = 36; game.scene.render(); const x = d.getContext('2d'); x.drawImage(c, 0, 0, 64, 36);
              const p = x.getImageData(20, 2, 24, 8).data; const s = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) s[k] += p[i + k] / (p.length / 4); return s.map(Math.round); }""")

        await new_game(); await skip_intro()
        check("not on the map before the first delivery", await ev("(() => { game.setPanel('map'); const b = document.querySelector('[data-fly=painted]'); const r = b.disabled; game.setPanel(null); return r; })()"))
        await ev("S().stage = 'done'; S().ending = 'miners'; S().trip = 'mail'; T.run(0.1)")
        check("on the map after it", await ev("(() => { game.setPanel('map'); const b = document.querySelector('[data-fly=painted]'); const r = !b.disabled && b.textContent.includes('Still Life'); game.setPanel(null); return r; })()"))
        check("no paint on ordinary planets", not await ev("game.brush.isOn"))
        await ev("D().jump('painted'); T.run(1)")
        check("the whole picture turns into paint", await ev("game.brush.isOn"))
        blank = await colors(); await shot("arrive")
        check("the brush waits until you've met Ida", await ev("(() => { T.put(1818.6, 3.6, 0); return !D().usable() || !D().usable().words.includes('brush'); })()"))
        await talk("ida", "PLANET")
        check("Ida explains", (await art())["met"], await ev("D().info.objective"))

        # Every brush, with real keys. The sky is painted while you watch.
        await ev("T.put(1818.6, 3.6, 0)"); await key("KeyF"); await ev("T.run(0.4)"); await key("Space"); await key("Digit1"); await ev("T.run(0.3)")
        early = await ev("game.places.here && D().s.places.here.id"); await shot("sky-begun")
        await ev("T.run(5)"); await shot("sky-done")
        await ev("T.put(1800, -14, 0); game.cam.pitch = -0.25; T.run(0.1)"); dawn = await colors()
        check("the sky changes", (await art())["sky"] == "dawn" and sum(abs(a - b) for a, b in zip(blank, dawn)) > 40, [blank, dawn])
        await ev("T.put(1818.6, 3.6, 0)")
        check("a painted sky isn't painted twice", await ev("!D().usable()?.words.includes('brush')"))
        await talk("ida")
        await ev("T.put(1795.4, 5.8, 0)"); await key("KeyF"); await ev("T.run(0.4)"); await key("Space"); await key("Digit3"); await ev("T.run(2.2)"); await shot("lake")
        await talk("ida")
        await ev("T.put(1805.2, -19.2, 0)"); await key("KeyF"); await ev("T.run(0.4)"); await key("Space"); await key("Digit3"); await ev("T.run(1.8)"); await shot("portrait")
        check("the hero hangs in the frame", await ev("D().portrait.figure.root.isEnabled()") and (await art())["sitter"] == "dance", await art())
        await ev("T.near('ida')"); await key("KeyF"); await ev("T.run(1.5)"); await shot("ida"); await ev("D().box.close()")
        await ev("T.near('bertram')"); await key("KeyF"); await ev("T.run(1.5)"); await shot("bertram"); await ev("D().box.close()")
        before = await ev("game.scene.materials.length + game.scene.textures.length")
        await ev("for (let i = 0; i < 6; i++) { S().good = i % 2 ? 90 : -90; game.showBody(); D().dressPlace(); } S().good = 0; game.showBody(); D().dressPlace()")
        after = await ev("game.scene.materials.length + game.scene.textures.length")
        check("his portrait ages with him and leaves nothing behind", after - before <= 4, [before, after])
        await talk("ida"); await talk("ida", "corner")
        check("she may leave it unfinished", (await art())["end"] == "open", await art())

        # Leave, and come back to another sky.
        await ev("S().fly('overtime'); D().jump('overtime'); T.run(1)")
        check("no paint elsewhere, and no portrait", not await ev("game.brush.isOn") and not await ev("D().portrait.figure.root.isEnabled()"))
        await ev("S().fly('painted'); D().jump('painted'); T.run(1); T.put(1800, -14, 0); game.cam.pitch = -0.25; T.run(0.1)")
        again = await colors(); await shot("repainted")
        check("Ida has repainted the sky", sum(abs(a - b) for a, b in zip(again, dawn)) > 40, [dawn, again])
        await ev("game.save && game.save()"); await ev("D().s.save()")
        await open_title(); await pg.click("text=Continue as"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=20000); await ev(HELPERS); await ev("T.run(1)")
        check("a saved painting is still there", (await art())["end"] == "open" and await ev("D().place.id") == "painted" and await ev("game.brush.isOn"), await art())
        for end in ("sold", "signed"):
            await ev(f"S().art.end = '{end}'; D().dressPlace(); T.put(1807, -31, 0.5); T.run(0.1)"); await shot(end)
        for g in ("light", "medium", "full", "light"):
            await ev(f"game.film.setGraphics('{g}'); T.run(0.1)")
            c = await colors(); check(f"painted in {g} graphics too", await ev("game.brush.isOn") and max(c) > 25, c)
        await ev("game.hero.placeAt(new T.V(1819.4, 3, 9.5), 0); T.run(1)")
        y = await ev("game.hero.feet.y"); check("you stand on the hill, not in it", 1.05 < y < 1.25, y)
        # A box with no papers, and an empty frame: the picture comes first, customs doesn't find you here.
        await ev("Object.assign(S().art, { end: null, sitter: null, fresh: null, met: true }); S().work.job = { kind: 'cargo', id: 'forms', checked: false, smooth: true, peeked: false }; D().dressPlace(); T.run(0.1)")
        t = await ev("(() => { const d = D(), i = d.info; return { also: i.also, target: d.targets().map((x) => x.id ?? x.words ?? String(x)), customs: S().work.customsWaits, sell: S().work.canSell }; })()")
        check("a job waits politely while you paint", "Also" in t["also"] and not t["customs"] and not t["sell"], t)
        await ev("S().work.job = null; S().art.sitter = 'brave'; S().worn.add('topHat'); D().dressPlace(); D().refreshPortrait()")
        check("he wears his hat in the portrait", await ev("D().portrait.worn.length") > 0)
        await ev("T.put(1800, 30, 0); T.run(1)")
        check("nobody walks on the lake or out of the frame", await ev("(() => { const h = game.hero; for (const yaw of [0, 1.6, 3.1, 4.7]) { h.placeAt(new T.V(1800, 1.2, -8), yaw); game.cam.yaw = yaw; game.input.held.add('moveForward'); game.input.held.add('sprint'); T.run(8); game.input.held.delete('moveForward'); game.input.held.delete('sprint'); if (Math.abs(h.feet.x - 1800) > 36 || h.feet.z > 38 || h.feet.z < -53 || h.feet.y < -0.5) return false; if (Math.hypot(h.feet.x - 1800, h.feet.z - 21) < 9) return false; } return true; })()"), await ev("game.hero.feet.asArray()"))
        check("no errors", not errors, errors[:3])
        await b.close()

asyncio.run(main())
print("ALL CHECKS PASSED" if failures == 0 else f"{failures} CHECKS FAILED")
sys.exit(failures > 0)
