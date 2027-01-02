# Browser test of Milestone 7: courting, presents, dinner on the ship, a wedding, a break-up, statues and billboards. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/love-test.py <game URL> <screenshot folder>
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
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/love-{name}.png")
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
            await pg.wait_for_function(f"D().place.id === '{place}' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000); await ev("T.run(0.3)")
        async def use(words):
            got = (await ev("D().usable()?.words")) or ""; await key("KeyF"); return words in got
        async def fly(to):
            await at(0, 8.8, 0, 4.4); ok = await use("galaxy map"); await pg.click(f"[data-fly={to}]"); await pg.wait_for_function(f"S().planet === '{to}' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000); await ev("T.run(0.3)"); return ok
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
            await at(-4.9, -25.4, 0); ok = await use("job board"); await pg.click(f"[data-take='{what}']"); await pg.wait_for_function("game.input.hasMouse", timeout=5000); await ev("T.run(0.2)"); return ok
        work = lambda: ev("({ job: S().work.job, credits: S().credits, shops: S().work.shops, good: S().good, fighting: game.world.isFighting })")

        hearts = lambda who: ev("(w) => S().love.bonds[w]", who)
        async def answer(best=True):
            """Through whatever is being said, with number keys: the best (or worst) answer to every question."""
            asked = 0
            for _ in range(60):
                if not await ev("D().box.isOpen"): break
                await ev("T.run(0.2)"); await key("Space")
                if not await ev("D().box.isOpen"): break
                n = await ev("(q) => D().box.choices.findIndex((c) => new RegExp('(chat|answer) ' + q + '$').test(c.event ?? ''))", 0 if best else 2)
                count = await ev("D().box.choices.length")
                if count: await ev("T.run(0.2)"); await key(f"Digit{(n if n >= 0 else count - 1) + 1}"); asked += n >= 0
            await ev("T.run(0.3)"); return asked
        async def pick(words):
            await ev("T.run(6)"); n = await ev("(w) => D().box.choices.findIndex((c) => c.text.includes(w))", words); await key(f"Digit{n + 1}"); await ev("T.run(0.2)"); return n >= 0
        async def hello(who):
            await pg.wait_for_function("!D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000); await pg.wait_for_timeout(300); await ev("(w) => T.near(w)", who) # nobody presses a key in the same blink as the curtain opens
            if "Pet" in ((await ev("D().usable()?.words")) or ""): await key("KeyF"); await ev("T.run(4)"); await ev("(w) => T.near(w)", who) # the dog was closer
            await key("KeyF"); await ev("T.run(5)")
        async def private(who):
            await hello(who)
            if await ev("D().box.choices.some((c) => c.text.includes('Got a minute'))"): await pick("Got a minute")
        day = lambda: ev("S().work.clock = 119.99; T.run(0.1)")
        async def dinner(who, best=True):
            await private(who); ok = await pick("dinner"); await key("Space"); await key("Space")
            await pg.wait_for_function("D().place.id === 'ship' && D().box.isOpen", timeout=30000); await ev("T.run(2)"); return ok

        # ── Too early ──
        await new_game("Ada"); await skip_intro(); await hello("nessa"); offers = await pg.text_content("#talk .answers"); await key("Escape")
        check("nobody flirts with a courier who has a parcel to deliver", "minute" not in offers and await ev("!D().statue.figure"), offers)

        # ── Courting Nessa ──
        await start("Rex", "miners", "s.trip = 'done'; s.house = 'open'; s.credits = 5000; s.renown = 90")
        await private("nessa"); note = await pg.text_content("#talk h2"); await shot("hello"); await pick("Ask me"); await shot("question"); await answer()
        check("a talk moves a heart, and says so", (await hearts("nessa"))["hearts"] == 10 and "Getting to know" in note, note)
        await private("nessa"); await ev("T.run(4)"); again = await ev("D().box.choices.map((c) => c.text)"); await answer(); check("once a day", "Ask me something." not in again, again)
        await hello("nessa"); await pick("isn't clothes"); await pick("present for someone"); await shot("presents"); c = (await work())["credits"]; await pick("Flowers"); await answer(); check("presents cost money and go in your pocket", (await work())["credits"] == c - 15 and await ev("S().love.gifts.flowers") == 1)
        await private("nessa"); await pick("brought you"); await pick("Flowers"); await shot("hated"); await answer(); check("the wrong present is worse than none", (await hearts("nessa"))["hearts"] == 4, await hearts("nessa"))
        await ev("S().love.gifts.bell = 2")
        await day(); await private("nessa"); await pick("Ask me"); await answer(); await private("nessa"); await pick("brought you"); await pick("bell"); await answer(); await day()
        await private("nessa"); await pick("Ask me"); await answer(); h = (await hearts("nessa"))["hearts"]
        before = await ev("[game.hero.feet.x, game.hero.feet.z]")
        ok = await dinner("nessa"); await shot("dinner"); n = await answer()
        await pg.wait_for_function("D().place.id === 'overtime' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000); await ev("T.run(0.3)"); d = await hearts("nessa"); back = await ev("[game.hero.feet.x, game.hero.feet.z]")
        check("dinner on the ship: three questions, then back to where you were", ok and n >= 3 and d["state"] == "dating" and d["dates"] == 1 and d["hearts"] == h + 18 and abs(back[0] - before[0]) + abs(back[1] - before[1]) < 4, [ok, n, h, d, before, back])
        await key("KeyJ"); await shot("book"); book = await pg.text_content("#work"); await close(); check("J keeps notes on everyone", "Matters of the heart" in book and "cash register" in book and "Dating" in book)
        await day(); await private("nessa"); await pick("Ask me"); await answer(); await private("nessa"); await pick("brought you"); await pick("bell"); await answer()
        await dinner("nessa"); await answer(); await pg.wait_for_function("D().place.id === 'overtime' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000)
        await ev("S().love.gifts.ring = 1; S().love.bonds.nessa.hearts = 80; S().love.bonds.nessa.dates = 3; S().love.bonds.doc.state = 'dating'")
        await private("nessa"); ok = await pick("marry me"); await ev("T.run(5)"); no = await pg.text_content("#talk p"); await answer(); check("she won't marry a customer", ok and "customer" in no and await ev("S().love.spouse") is None, no)
        await ev("S().work.buy('bar')"); await private("nessa"); await pick("marry me"); await ev("T.run(4)"); await shot("yes"); await key("Space"); await key("Space")
        await pg.wait_for_function("D().place.id === 'ship' && D().box.isOpen", timeout=30000); await ev("T.run(4)"); await shot("wedding"); await pick("I do"); await ev("T.run(4)"); await shot("vow"); await answer()
        await pg.wait_for_function("D().isCardOpen", timeout=10000); await shot("married"); await pg.wait_for_timeout(500); await key("Enter")
        await pg.wait_for_function("D().place.id === 'overtime' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000); await ev("T.run(0.3)")
        check("a wedding: married, ring gone, the others told, 20% more rent", await ev("S().love.spouse === 'nessa' && S().love.gifts.ring === 0 && S().love.bonds.doc.state === 'over' && S().work.rent('bar') === 86"))
        await hello("nessa"); check("she still runs the shop", "Company Store" in await pg.text_content("#talk p")); await key("Space"); await answer()
        await board(); check("and lives on the ship, under bunting", await ev("D().folk.has('nessa') && !D().folk.has('doc')")); await at(0, 1, 0.3); await shot("home")
        await hello("nessa"); await pick("evening together"); await key("Space"); await key("Space"); await pg.wait_for_function("D().box.isOpen && D().guest === 'nessa'", timeout=30000); await answer(); await pg.wait_for_function("!D().guest && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000)
        check("an evening in, from the ship to the ship", await ev("D().place.id === 'ship' && D().folk.has('nessa')"))
        await ev("game.save?.()"); await pg.reload(); await pg.click("text=Continue"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=60000); await ev(HELPERS); check("still married after a reload", await ev("S().love.spouse === 'nessa' && D().folk.has('nessa')"))
        c = (await work())["credits"]; await ev("S().love.bonds.nessa.hearts = 14"); await ev("T.near('nessa')"); await key("Digit4"); await pg.wait_for_timeout(700); await ev("T.run(0.5)"); await shot("left")
        check("threaten her once too often, and she leaves with her half", await ev("S().love.spouse === null && !D().folk.has('nessa')") and (await work())["credits"] == c - min(500, c // 2), [c, (await work())["credits"]])
        await step_out("overtime"); await private("nessa"); await ev("T.run(4)"); ex = await pg.text_content("#talk p"); await answer(); check("she remembers", "closed" in ex, ex)

        await ev("(() => { const b = S().love.bonds.doc; b.hearts = 50; b.dateDay = -1; S().scars = 1; })()"); await dinner("doc"); saved = await ev("game.save?.()"); await pg.reload(); await pg.click("text=Continue"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=60000); await ev(HELPERS)
        check("a reload in the middle of dinner starts the evening over", await ev("D().place.id === 'overtime' && S().love.canDate('doc') && S().love.bonds.doc.dates === 0"), await hearts("doc"))

        # ── The others ──
        for who, place in (("doc", "overtime"), ("vesper", "casino"), ("ferris", "casino")):
            await start("Bea", "miners", "s.trip = 'done'; s.house = 'open'; s.credits = 5000; s.renown = 90; s.scars = 1; s.work.buy('bar')")
            if place == "casino": await board(); await fly("casino"); await step_out("casino")
            await ev("(w) => { Object.assign(S().love.bonds[w], { hearts: 80, dates: 1, state: 'dating' }); S().love.gifts.ring = 1; }", who)
            await dinner(who); await shot(f"dinner-{who}"); n = await answer(); await pg.wait_for_function(f"D().place.id === '{place}' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000)
            await ev("(w) => { S().love.bonds[w].dates = 3; }", who); await private(who); await pick("marry me"); await key("Space"); await key("Space"); await pg.wait_for_function("D().place.id === 'ship' && D().box.isOpen", timeout=30000); await answer()
            await pg.wait_for_function("D().isCardOpen", timeout=10000); await pg.wait_for_timeout(500); await key("Enter"); await pg.wait_for_function(f"D().place.id === '{place}' && !D().isMoving && !D().isBusyTalking && game.input.hasMouse && !document.querySelector('#story .curtain.on, #story .curtain.show')", timeout=30000)
            check(f"a second dinner and a wedding with {who}", n >= 3 and await ev("S().love.spouse") == who, [n, await ev("S().love.bonds")])

        # ── Fame ──
        await start("Ivo", "miners", "s.renown = 78"); none = await ev("!D().statue.figure"); await ev("S().deed('deliveredCargo')"); await at(1.4, 0.6, -0.4); ok = await use("Admire the statue"); await ev("T.run(4)"); await shot("statue"); await pick("moustache"); await ev("T.run(3)"); await shot("statue-drawn"); await answer()
        check("a statue the moment you've earned it, and you can improve it", none and ok and await ev("S().scribbled.has('overtime') && D().statue.figure.root.isEnabled()"))
        await ev("S().renown = 100; S().deed('gaveToMiners')"); await ev("T.run(0.5)"); news = await pg.text_content("#story .toasts"); check("fame changes the billboards", "getting famous" in news, news)
        counts = "[game.scene.skeletons.length, game.scene.textures.length, game.scene.materials.length, game.scene.meshes.length, D().s.places.lighting.shadows.getShadowMap().renderList.length]"
        for _ in range(3): # other things may still be arriving: a pile grows every time
            a = await ev(counts); await ev("for (let i = 0; i < 10; i++) { S().scribbled[i % 2 ? 'add' : 'delete']('overtime'); D().dressPlace(); }"); b2 = await ev(counts);
            if all(y - x <= 1 for x, y in zip(a, b2)): break
            await pg.wait_for_timeout(3000)
        check("statues don't pile up", all(y - x <= 1 for x, y in zip(a, b2)), [a, b2])
        check("no page errors", not errors, errors[:5])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
