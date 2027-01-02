# Browser test of Milestone 10: good and evil change how the hero sees the world, and the settings for it.
# Usage: python3 scripts/look-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
  window.D = () => g.director; window.S = () => g.director.story;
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
        errors = []; rules = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text else None)
        ev = pg.evaluate
        async def shot(name):
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/look-{name}.png")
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
        state = lambda: ev("({ trip: S().trip, house: S().house, crew: [...S().crew], stage: S().stage, ending: S().ending, good: S().good, miners: S().factions.miners, company: S().factions.company, credits: S().credits, scars: S().scars, fighting: game.world.isFighting })")
        async def at(x, z, yaw, y=1.2):
            """Coordinates of the place you're in."""
            await ev("([x, z, yaw, y]) => { const o = { ship: 600, casino: -600, overtime: 0 }[D().place.id]; T.put(o + x, z, yaw, y); }", [x, z, yaw, y])
        async def pit():
            await at(0, 26, 0); await ev("T.run(4)") # the wheel turns first
        async def moved(place):
            """Real time: the screen goes dark and comes back."""
            await pg.wait_for_function(f"D().place.id === '{place}' && !D().isBusyTalking && game.input.hasMouse", timeout=30000); await ev("T.run(0.3)")
        async def use(words):
            got = (await ev("D().usable()?.words")) or ""; await key("KeyF"); return words in got
        async def fly(to):
            await at(0, 8.8, 0, 4.4); ok = await use("galaxy map"); await pg.click(f"[data-fly={to}]"); await pg.wait_for_function(f"S().planet === '{to}' && !D().isBusyTalking && game.input.hasMouse", timeout=30000); await ev("T.run(0.3)"); return ok
        async def board():
            await at(0, -31, 3.14); ok = await use("Board"); await moved("ship"); await pg.wait_for_timeout(500); return ok
        async def step_out(place):
            await at(0, -7.6, 3.14); ok = await use("Step out"); await moved(place); await pg.wait_for_timeout(500); return ok
        async def start(name, ending, extra=""):
            """A game whose first quest is done."""
            await new_game(name); await skip_intro()
            await ev("([e, x]) => { const s = S(); s.deeds = []; s.credits = 400; s.ending = e; s.stage = 'wrapup'; s.event('wrappedUp'); eval(x); D().cards.length = 0; T.run(0.2); }", [ending, extra])
        async def win(limit=5):
            for _ in range(limit):
                if not await ev("game.world.isFighting"): break
                rules.append(await ev("game.world.rule?.title")); await ev("T.beat()"); await ev("T.run(3.7)")

        free = "s.trip = 'done'; s.house = 'open'; s.credits = 5000"
        async def close():
            await pg.keyboard.press("Escape"); await ev("T.run(0.2)"); await pg.wait_for_function("game.input.hasMouse", timeout=5000)
        async def take(what):
            await at(-4.9, -25.4, 0); ok = await use("job board"); await pg.click(f"[data-take='{what}']"); await pg.wait_for_function("game.input.hasMouse && document.pointerLockElement", timeout=5000); await pg.wait_for_timeout(120); await ev("T.run(0.2)"); return ok
        work = lambda: ev("({ job: S().work.job, credits: S().credits, shops: S().work.shops, good: S().good, fighting: game.world.isFighting })")

        F = "game.flight.fight"
        async def flying():
            await pg.wait_for_function("game.flight.isOn", timeout=30000); await pg.wait_for_timeout(700); await ev("T.run(0.1)")
        async def ashore(place="ship"):
            await pg.wait_for_function(f"!game.flight.isOn && D().place.id === '{place}' && !D().isBusyTalking && game.input.hasMouse", timeout=30000); await ev("T.run(0.3)")
        async def map_to(what):
            await at(0, 8.8, 0, 4.4); await use("galaxy map"); await pg.click(what); await pg.wait_for_timeout(300); await ev("T.run(0.2)")
        async def answer(words):
            await ev("T.run(6)"); n = await ev("(w) => D().box.choices.findIndex((c) => c.text.includes(w))", words); await key(f"Digit{n + 1}"); await ev("T.run(0.3)"); return n >= 0
        beat_all = "for (let i = 0; i < 12 && game.flight.fight.state === 'fighting'; i++) { for (const f of [...game.flight.fight.foes]) game.flight.fight.kill(f, true); T.run(2.4); }"
        # Turns the ship to the nearest enemy, with the mouse as the only way to steer
        PILOT = """(n) => { const G = game, d = G.flight.fight; for (let i = 0; i < n * 60 && d.state === 'fighting'; i++) { const f = [...d.foes].filter((x) => !x.sealed).sort((a, b) => Math.hypot(a.at.x - d.ship.at.x, a.at.z - d.ship.at.z) - Math.hypot(b.at.x - d.ship.at.x, b.at.z - d.ship.at.z))[0];
          if (f) { const x = f.at.x - d.ship.at.x, y = f.at.y - d.ship.at.y, z = f.at.z - d.ship.at.z, w = (a) => Math.atan2(Math.sin(a), Math.cos(a)); G.input.lookTouch(Math.max(-14, Math.min(14, w(Math.atan2(x, z) - G.flight.yaw) * 400)), Math.max(-14, Math.min(14, (-Math.atan2(y, Math.hypot(x, z)) - G.flight.pitch) * 400))); } T.run(1 / 60); } }"""

        mood = lambda: ev("game.viewpoint.mood"); seen = lambda: ev("({ fog: game.scene.fogDensity, light: game.scene.imageProcessingConfiguration.contrast, saturation: game.scene.imageProcessingConfiguration.colorCurves.globalSaturation })")
        async def setting(name, value):
            """Through the real settings page."""
            await ev("game.menus.openSettings()"); await pg.evaluate("([n, v]) => { const el = document.querySelector(`#settings [data-set=${n}]`); if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }", [name, value]); await pg.evaluate("document.querySelector('#settings [data-do=close]').click()"); await ev("T.run(0.1)")
        await start("Vera", "miners"); await ev("(() => { if (!game.day) return; game.day.pace = 0; game.day.hour = 12; game.day.refresh(); T.run(0.2); })()"); check("a nobody sees the world as it is", await mood() == 0)
        a = await seen(); await ev("S().good = -40; T.run(0.1)"); jolt = await mood(); await ev("T.run(9)"); later = await mood(); check("a big sin is felt at once, then it settles slowly", jolt < -0.3 and -0.3 < later < -0.1, [jolt, later])
        await ev("S().good = -100; T.run(27)"); news = await pg.text_content("#story .toasts"); await ev("T.run(45)"); b1 = await seen(); check("a wicked hero sees a heavy, faded world", await mood() == -1 and b1["fog"] > a["fog"] and b1["saturation"] < a["saturation"] - 8, [a, b1]); await shot("wicked")
        check("he notices", "filthy" in news, news)
        await setting("moralView", False); check("switched off: the world as it is", await mood() == 0 and abs((await seen())["fog"] - a["fog"]) < 1e-6)
        await setting("moralView", True); check("switched on again: as before", await mood() == -1)
        await ev("S().good = 100; T.run(140)"); g1 = await seen(); check("a good hero sees a clear, bright one", await mood() == 1 and g1["fog"] < a["fog"] and g1["saturation"] > a["saturation"] + 8, g1); await shot("good")
        eyes = await ev("""() => { const w = game.world; w.startFight(['rusher'], 'x', 'y', () => {}); T.run(0.5); const m = game.scene.materials.find((x) => x.name === 'eye'); return m.disableLighting; }"""); check("the robots' eyes are never tinted by the light", eyes); await ev("game.world.clearWave()")
        count = "[game.scene.textures.length, game.scene.materials.length, game.scene.postProcesses.length]"
        await setting("graphics", "full"); await setting("graphics", "light"); c1 = await ev(count)
        for _ in range(3): await setting("graphics", "full"); await pg.wait_for_timeout(300); await setting("graphics", "light")
        c2 = await ev(count); check("switching graphics back and forth leaves nothing behind", all(y - x <= 1 for x, y in zip(c1, c2)), [c1, c2])
        await setting("graphics", "full"); await ev("game.screenSave = 0"); await pg.reload(); await pg.wait_for_function("window.game?.film", timeout=60000); check("settings survive a reload", await ev("[game.settings.graphics, game.film.graphics, game.settings.moralView]") == ["full", "full", True])
        check("no page errors", not errors, errors[:4])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
