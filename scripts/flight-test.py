# Browser test of Milestone 8: company on the way, flying and fighting, paying up, being towed, the workbench, looking for trouble. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/flight-test.py <game URL> <screenshot folder>
# Same needs as smoke-test.py. Talks and walks with real keys, but steps the game itself so timing is exact. Exits 1 if a check fails.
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
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/flight-{name}.png")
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

        # ── Company ──
        await start("Rex", "miners", "s.trip = 'fly'"); await board(); await map_to("[data-fly=casino]")
        check("the first flight has company", await ev("D().box.isOpen") and "Repo men" in await pg.evaluate("D().box.talk.line.text")); await answer("Turn back"); await ev("T.run(0.5)")
        check("you can turn back", await ev("S().planet === 'overtime' && !D().isBusyTalking && !game.flight.isOn"))
        await ev("S().fleet.hasMet = false"); await map_to("[data-fly=casino]"); await answer("take the wheel"); await flying(); await ev("T.run(0.6)"); await shot("start")
        y = await ev("game.flight.yaw"); await ev("game.input.lookTouch(200, 0); T.run(0.5)"); turned = await ev("[game.flight.yaw, Math.atan2(game.flight.fight.ship.facing.x, game.flight.fight.ship.facing.z)]"); check("the mouse steers, and the ship follows", turned[0] > y + 0.2 and turned[1] > 0.15, turned)
        await ev(f"{F}.ship.rollWait = 0"); await pg.keyboard.press("Space"); await ev("T.run(0.1)"); check("Space rolls", await ev(f"{F}.ship.rolling") > 0); await ev("T.run(0.15)"); await shot("roll")
        await pg.keyboard.down("Shift"); await ev("T.run(0.8)"); b0 = await ev(f"[{F}.ship.isBoosting, {F}.ship.boost]"); await shot("boost"); await pg.keyboard.up("Shift"); check("Shift boosts", b0[0] and b0[1] < 1, b0)
        await pg.keyboard.press("KeyQ"); await ev("T.run(0.05)"); check("Q dumps the trash", await ev(f"{F}.ship.trashWait") > 11)
        await ev("T.run(1.5)"); await pg.mouse.down(); await ev("(() => { const f = game.flight.fight.foes[0]; for (const x of game.flight.fight.foes) x.data = { ...x.data, gun: null }; })()"); await ev(PILOT, 2.5); await shot("fight"); shots = await ev(f"{F}.shots.length"); 
        for _ in range(12):
            if await ev(f"{F}.kills"): break
            await ev(PILOT, 1.5)
        await shot("kill"); await pg.mouse.up()
        check("the guns work: something has been returned to sender", shots > 0 and await ev(f"{F}.kills") > 0, [shots, await ev(f"{F}.kills")])
        for k in ("KeyU", "KeyJ", "KeyC"): await pg.keyboard.press(k)
        await ev("T.run(0.1)"); check("no menus while flying", await ev("game.input.hasMouse && !game.menu.isOpen && !game.book.isOpen && !game.mirror.isOpen"))
        t = await ev(f"{F}.time"); await ev("document.exitPointerLock()"); await pg.wait_for_function("!game.input.hasMouse"); await ev("T.run(1)"); paused = await ev(f"{F}.time") - t < 0.05; await pg.wait_for_timeout(1300); await shot("paused"); await pg.mouse.click(640, 60); await pg.wait_for_function("game.input.hasMouse", timeout=5000); check("Esc pauses the fight", paused)
        c = (await state())["credits"]; await ev(beat_all); await ev("T.run(4)"); await pg.wait_for_function("S().planet === 'casino' && !game.flight.isOn && !D().isBusyTalking && game.input.hasMouse", timeout=30000); await ev("T.run(0.4)")
        check("won: paid, and on to where you were going", (await state())["credits"] == c + 70 and await ev("S().fleet.wins === 1 && D().place.id === 'ship'"), await state()); await shot("arrived")

        # ── Paying, and being towed ──
        await ev("S().trip = 'done'; S().house = 'open'; S().fleet.wasQuiet = true; Math.random = () => 0.1"); c = (await state())["credits"]; await map_to("[data-fly=overtime]"); await shot("pirates"); await answer("Pay them"); await key("Space"); await key("Space"); await pg.wait_for_function("S().planet === 'overtime' && !D().isBusyTalking && game.input.hasMouse", timeout=30000)
        check("paying the toll", (await state())["credits"] == c - 40, [c, (await state())["credits"]])
        await map_to("[data-do=trouble]"); await flying(); await ev("T.run(2.4)"); n = await ev(f"{F}.foes.length"); await ev(f"{F}.ship.shield = 0; {F}.ship.hull = 1; {F}.hurt(50)"); await ev("T.run(0.4)"); await shot("lost"); c = (await state())["credits"]; await ev("T.run(3.2)"); await ashore()
        check("looking for trouble, and losing: towed home for 40 credits", n == 2 and (await state())["credits"] == c - 40 and await ev("S().planet === 'overtime' && game.hero.model.root.isEnabled()"), [n, c, await state()])
        at_ship = await ev("[...D().folk.keys()]"); check("home is still home", "nan" in at_ship, at_ship); await shot("home")

        # ── The workbench ──
        await ev("S().credits = 600"); await at(-3.4, -5.7, -1.57); await shot("bench"); ok = await use("Work on the ship"); await pg.click("[data-part=guns]"); await pg.click("[data-part=guns]"); await shot("garage"); parts = await ev("[S().fleet.parts.guns, S().credits, S().fleet.stats.damage]"); await close()
        check("the workbench improves the guns", ok and parts == [2, 100, 14.5], parts)

        # ── The big one ──
        await ev("game.setPanel(null); S().fleet.parts.hull = 3"); await ev("D().dogfight('blockade', null)"); await flying(); await ev("T.run(1.5)"); await ev("(() => { const d = game.flight.fight; d.stats.hull = 1e6; d.ship.hull = 1e6; for (let w = 0; w < 2; w++) { for (const f of [...d.foes]) d.kill(f, true); T.run(2.4); } })()"); await ev(PILOT, 1.5); await ev("T.run(0.3)"); await shot("contract"); parts = await ev(f"[{F}.boss.parts, {F}.foes[0].sealed]")
        await ev("(() => { const d = game.flight.fight; for (const f of d.foes.slice(1)) d.kill(f, true); T.run(0.2); })()"); await ev(PILOT, 2.5); await shot("signature"); check("The Fine Print opens once its subclauses are gone", parts == [4, True] and not await ev(f"{F}.foes[0].sealed"), parts)
        await ev(beat_all); await shot("boom"); await ev("T.run(4)"); await ashore()
        # People in town are still being fetched meanwhile. Only what belongs to a flight counts
        LITTER = "[game.scene.meshes, game.scene.materials].map((l) => l.filter((x) => /craft|stationery|asteroid|bolt|shot|scrap|bang|flame|shield|dust|junk|gas/.test(x.name)).length)"
        # One fight first: what's fetched on the way (robots, blasters, stationery) isn't litter
        await ev("D().lookForTrouble()"); await flying(); await ev("T.run(2.5)"); await ev(beat_all); await ev("T.run(4)"); await ashore(); await pg.wait_for_timeout(4000); await ev("T.run(1)")
        counts = await ev(LITTER); await ev("D().lookForTrouble()"); await flying(); await ev("T.run(2.5)"); await ev(beat_all); await ev("T.run(4)"); await ashore(); after = await ev(LITTER); check("fights clean up after themselves", after[0] - counts[0] <= 6 and after[1] - counts[1] <= 1, [counts, after])
        check("no page errors", not errors, errors[:4])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
