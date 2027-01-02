# Browser test of Milestone 5: the ship, flying, the casino quest with all endings, crew, dog, slot machines, house rules. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/ship-test.py <game URL> <screenshot folder>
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
        errors = []; rules = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text else None)
        ev = pg.evaluate
        async def shot(name):
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/ship-{name}.png")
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

        # ── The good way ──
        await start("Ada", "miners")
        check("the first quest leads to the second: mail on the ship", (await state())["trip"] == "mail" and "mail" in await pg.text_content("#story .quest span"))
        await talk("tilly", "Not this time"); no = (await state())["crew"]; await talk("tilly", "Get your things"); yes = (await state())["crew"]
        check("Tilly can move in, if you want", no == [] and yes == ["tilly"], [no, yes])
        ok = await board(); s = await ev("[...D().folk.keys()]"); await ev("T.run(1)"); await shot("home")
        check("on board: Nan, Tilly and nobody else", ok and sorted(s) == ["nan", "tilly"], s)
        locked = await ev("(() => { game.setPanel('map'); const d = document.querySelector('[data-fly=casino]').disabled; game.setPanel(null); return d; })()")
        await pg.wait_for_function("game.input.hasMouse", timeout=5000)
        walls = await ev("""() => { const out = []; for (const [x, z] of [[0, -7], [0, 4], [0, 9], [3.6, 8], [-3.6, 9]]) for (let a = 0; a < 8; a++) { T.put(600 + x, z, (a * Math.PI) / 4); game.input.held.add('moveForward'); T.run(2); game.input.held.delete('moveForward'); const p = game.hero.feet; if (Math.abs(p.x - 600) > 5.6 || p.z < -9.6 || p.z > 14.4 || p.y < -0.3 || p.y > 3.2) out.push([x, z, a, p.x - 600, p.z]); } return out; }""")
        check("no way out through the walls", walls == [], walls)
        await talk("nan", "bring her home"); s = await state()
        check("Nan reads the letter, then the map opens up", locked and s["trip"] == "fly", s)
        await talk("nan", "cooking"); check("Nan's stew: more health", await ev("game.fighter.health.max") == 120)
        await at(0, 0, 0); await ev("T.run(3)"); await ev("(() => { const d = D().dog.at; T.put(d.x + 0.9, d.z, -Math.PI / 2); T.run(2.5); })()"); petted = await use("Pet Receipt"); await ev("T.run(0.3)"); await shot("dog")
        check("you can pet the dog", petted and await ev("game.storyHud.isSaying('dog')"))
        await at(0, 8.8, 0, 4.4); await key("KeyF"); await shot("map"); await pg.keyboard.press("Escape"); await ev("T.run(0.2)")
        await pg.wait_for_function("game.input.hasMouse", timeout=5000); closed = not await ev("game.map.isOpen")
        money = (await state())["credits"]; ok = await fly("casino"); s = await state(); await ev("T.run(1)"); await shot("orbit")
        check("flying: the map, the trip, and Tilly's find", closed and ok and s["trip"] == "host" and s["credits"] == money + 25, s)
        await open_title(); await pg.click("text=Continue as Ada"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=30000); await ev(HELPERS)
        check("a reload wakes up on the ship, over the right planet", await ev("D().place.id") == "ship" and await ev("S().planet") == "casino" and (await state())["crew"] == ["tilly"])
        ok = await step_out("casino"); await ev("T.run(1)"); await shot("resort")
        check("stepping out: the Golden Exit", ok and await ev("D().folk.size") == 6)
        await at(0, 20, 0); await pg.keyboard.down("KeyW"); await ev("T.run(1.5)"); await pg.keyboard.up("KeyW")
        check("the gold gate is closed at first", await ev("game.hero.feet.z") < 22)
        await talk("lou"); check("Lou sends you to the manager first", (await state())["trip"] == "host")
        await ev("T.near('vesper')"); await key("KeyF"); await ev("T.run(1.2)"); await shot("vesper"); await key("Escape")
        for _ in range(14):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Digit1"); await key("Enter")
        await talk("lou", "Nan wants"); check("Vesper, then Lou, then the Pit", (await state())["trip"] == "pit", await state())
        before = (await state())["credits"]; await ev("S().credits = 7"); await at(8.9, -8, 1.57); played = await use("slots"); left = (await state())["credits"]; await ev("T.run(0.2)"); await shot("slots"); await ev("S().credits = 3; T.run(0.1)")
        check("slot machines take your money, and not more than you have", played and left in (2, 7, 17, 62) and "Not enough" in await ev("D().usable().words"), left)
        await ev(f"S().credits = {before}")
        await at(-16, -29.3, 0); await ev("T.run(4)"); digs = await use("Dig here"); await ev("T.run(0.2)"); again = await ev("(T.run(3), D().usable()?.words ?? '')")
        check("the dog finds something, once", digs and "Dig" not in again and await ev("S().dug.size") == 1, again)
        found = await ev("""() => { const out = []; for (const [i, d] of D().place.digs.entries()) { let ok = false; for (const [dx, dz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { S().dug.clear(); T.put(d.x + dx, d.z + dz, 0); T.run(2.5); if (D().usable()?.words === 'Dig here') { ok = true; break; } } if (!ok) out.push(i); } return out; }""")
        check("every buried thing here can be dug up", found == [], found)
        await at(0, 26, 0); await ev("T.run(0.4)"); spinning = await ev("D().wheelLeft > 0 && !game.world.isFighting"); await shot("wheel"); await ev("T.run(3.7)"); await shot("pit"); s = await state()
        check("the wheel picks a rule, then they attack", spinning and s["fighting"] and await ev("!!game.world.rule") and "House rule" in await pg.text_content("#hud"), s)
        await ev("game.fighter.health.damage(game.fighter.health.current - 0.5); game.fighter.safeLeft = 0; game.fighter.hurt(5, new T.V(-600, 0, 30), game.hero.feet)"); await ev("T.run(4)"); s = await state()
        check("a knockout: the clinic's west branch, and the stew is gone", s["scars"] == 1 and await ev("game.hero.feet.z") < -16 and await ev("game.fighter.health.max") == 100 and not s["fighting"] and await ev("game.world.rule") is None, s)
        await pit(); await win(); s = await state()
        check("three rounds, three different rules in a row", s["trip"] == "choose" and all(a != b for a, b in zip(rules, rules[1:])) and len(rules) == 3, [s, rules])
        await shot("house"); check("the House introduces itself", await ev("D().box.isOpen") and "Good evening" in await pg.text_content("#talk p"))
        for _ in range(12):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Digit2"); await key("Enter")
        await talk("lou", "Open the doors"); s = await state(); check("the doors open", s["trip"] == "finale" and s["house"] == "open" and s["good"] >= 40, s)
        await pit(); boss = await ev("game.world.boss && game.world.bossName"); await shot("pitboss"); await win(); check("the Pit Boss", boss == "The Pit Boss" and (await state())["trip"] == "wrapup", boss)
        await talk("lou", "And what about you", "Come on, Lou"); await ev("T.run(0.5)"); s = await state(); await shot("card")
        check("Lou comes home, and the quest ends with a card", s["trip"] == "done" and "lou" in s["crew"] and "Opener of Doors" in await pg.text_content("#story .card"), s)
        await pg.wait_for_timeout(420); await key("Enter"); await at(0, -3, 0); await ev("T.run(0.5)"); await shot("empty")
        await at(0, 30, 0); await use("Spin the wheel"); await ev("T.run(3.7)"); on = await ev("game.world.isFighting && !!game.world.rule"); await win(1)
        check("afterwards: spin the wheel for more", on and not await ev("game.world.isFighting"))
        await board(); await at(0, -2, 0); await ev("T.run(1.5)"); await shot("family"); s = await ev("[...D().folk.keys()].sort().join()"); check("the family is together", s == "lou,nan,tilly", s)
        await ev("T.near('lou')"); await key("KeyF"); talking = await ev("D().box.isOpen"); 
        for _ in range(4): await ev("T.run(6)"); await key("Enter")
        await fly("overtime"); await step_out("overtime"); check("and back to Overtime, where Tilly is missing", talking and not await ev("D().folk.has('tilly')") and await ev("D().folk.has('dot')"))
        found = await ev("""() => { const out = []; for (const [i, d] of D().place.digs.entries()) { let ok = false; for (const [dx, dz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) { S().dug.clear(); T.put(d.x + dx, d.z + dz, 0); T.run(2.5); if (D().usable()?.words === 'Dig here') { ok = true; break; } } if (!ok) out.push(i); } return out; }""")
        check("every buried thing here can be dug up, too", found == [], found)

        # ── The evil way ──
        await start("Rex", "company", "s.trip = 'host'; s.good = -40")
        await talk("pip", "Welcome to anywhere"); await board(); await fly("casino"); await step_out("casino")
        holes = await ev("""() => { const out = []; for (const [x, z] of [[22, 14], [-22, 14], [22, -43], [-22, -43], [0, -44], [15.5, 44], [-17.8, 46], [0, 44], [0, 10], [14, 18], [-15, -13]]) for (let a = 0; a < 8; a++) { D().place.setGate(true);
          T.put(-600 + x, z, (a * Math.PI) / 4); game.input.held.add('moveForward'); T.run(2.5); game.input.held.delete('moveForward'); const p = game.hero.feet;
          if (Math.abs(p.x + 600) > 25.5 || p.z < -47.5 || p.z > 49 || p.y < -0.5 || p.y > 4) out.push([x, z, a, Math.round(p.x), Math.round(p.z)]); } return out; }""")
        check("no way off this planet either", holes == [], holes)
        await ev("S().trip = 'pit'"); await pit(); await win(); await ev("S().heardHouse = true; D().voiceIn = -1; D().box.close()")
        await talk("vesper", "Where do I sign"); s = await state(); await pit(); n = await ev("game.world.foesLeft"); await shot("rush"); await win()
        check("evil: partner, and the guests' luggage attacks", s["house"] == "partner" and s["credits"] >= 1000 and n == 4 and (await state())["trip"] == "wrapup", [s, n])
        await talk("vesper", "Count it again"); await pg.wait_for_timeout(420); await key("Enter"); await talk("vesper", "fit right in"); s = await state()
        check("Vesper joins a partner", s["trip"] == "done" and sorted(s["crew"]) == ["pip", "vesper"], s)
        await board(); await at(0, -2, 0); await ev("T.run(1.5)"); await shot("crew-evil"); await talk("nan"); s = await ev("[...D().folk.keys()].sort().join()"); check("a different ship", s == "nan,pip,vesper", s)
        # Lifelike people arrive when their pictures have: count when everybody is there
        everybody = "[...D().folk.values()].every((p) => !p.figure.real || p.figure.real.isReady)"
        await step_out("casino"); await pg.wait_for_function(everybody, timeout=200000); await board(); await pg.wait_for_function(everybody, timeout=200000)
        # Guests indoors, robots and bounties arrive one after another, each once, and trips here take no time. Something left behind would grow forever
        seen = [await ev("game.scene.meshes.length")]
        for _ in range(16):
            await step_out("casino"); await board(); seen.append(await ev("game.scene.meshes.length"))
            if seen[-1] == seen[-2]: break
            await pg.wait_for_timeout(4000)
        check("coming and going leaves nothing behind", seen[-1] == seen[-2], seen)

        # ── The cheeky way ──
        await start("Moe", "both", "s.trip = 'choose'; s.heardHouse = true; s.planet = 'casino'"); await board(); await step_out("casino")
        await at(0, 41, 0); ok = await use("Talk to the House"); await ev("T.run(6)"); await key("Digit1")
        for _ in range(5):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Enter")
        s = await state(); await at(0, 20, 0); await pit(); await win(); await at(0, 41, 0); await use("Talk to the House"); await ev("T.run(6)"); await key("Digit2")
        for _ in range(5):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Enter")
        await pg.wait_for_timeout(420); await key("Enter"); t = await state()
        check("beating the House at its own game", ok and s["house"] == "swindle" and t["trip"] == "done" and await ev("S().title") == "Winner, Technically", [s, t])
        await talk("lou", "Come on, Lou"); await talk("vesper", "start today"); s = await state(); check("both can come", sorted(s["crew"]) == ["lou", "vesper"], s)
        await at(0, -3, 0); await ev("T.run(0.5)"); await shot("swindle")
        check("no page errors", not errors, errors[:3])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
