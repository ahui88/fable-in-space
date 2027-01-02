# Browser test of Milestone 6: job boards, bounties, cargo and customs, the bar and the vein, shops, prices, rumors. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/work-test.py <game URL> <screenshot folder>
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
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/work-{name}.png")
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

        # ── Too early ──
        await new_game("Ada"); await skip_intro()
        await at(-4.9, -25.4, 0); await use("job board"); words = await pg.text_content("#work"); await shot("early"); await close()
        check("the board has nothing for you before the quest is over", "FINISH WHAT YOU STARTED" in words)
        await ev("T.near('gus')"); await key("KeyF"); await ev("T.run(4)"); offers = await pg.text_content("#talk .answers"); await key("Escape")
        check("Gus has work, but doesn't sell yet", "Need a hand" in offers and "sell me" not in offers, offers)

        # ── Shifts ──
        await start("Rex", "miners", free)
        await talk("gus", "Need a hand"); check("a shift at the bar opens", await ev("game.shift.isOpen && game.shift.kind === 'bar'"))
        before = (await work())["credits"]; await ev("T.run(2.6)")
        for _ in range(9):
            for n in await ev("[...game.shift.bar.recipe]"): await pg.keyboard.press(f"Digit{n + 1}"); await ev("T.run(0.1)")
        await ev("T.run(0.1)"); await shot("bar"); await ev("T.run(2.2)"); hidden = await ev("!game.shift.bar.canSee") and "?" in await pg.text_content("#shift .recipe"); await shot("bar-hidden")
        n = await ev("[game.shift.bar.served, game.shift.bar.earned]"); wrong = await ev("(game.shift.bar.recipe[0] + 1) % 4"); await pg.click(f"[data-pour='{wrong}']"); spilled = await ev("game.shift.bar.combo") == 0
        await ev("T.run(45)"); await shot("bar-end"); w = await work()
        check("pouring: keys and clicks, recipes disappear, spills count, and you get paid", n[0] == 9 and hidden and spilled and w["credits"] == before + n[1], [n, w["credits"] - before])
        await pg.wait_for_timeout(700); await pg.click("#shift [data-do=again]"); await ev("T.run(50)"); w = await work(); check("a lazy second shift pays nothing", w["credits"] == before + n[1]); await pg.wait_for_timeout(700); await pg.click("#shift [data-do=close]"); await pg.wait_for_function("game.input.hasMouse", timeout=5000)
        await ev("(() => { const k = game.director.story.work; k.clock = 0; k.shifts = 2; })()"); await at(13, 14.6, 0); ok = await use("vein"); await ev("T.run(2.6)")
        for _ in range(4000):
            r = await ev("""() => { const m = game.shift.mine; for (let i = 0; i < 400 && !m.isOver; i++) { T.run(1 / 60); const z = m.zone; if (Math.abs(m.at - (z.from + z.to) / 2) < 0.03) return 'now'; } return m.isOver ? 'over' : 'wait'; }""")
            if r == "over": break
            if r == "now": await pg.keyboard.press("Space")
            if await ev("game.shift.mine.swings") == 6: await shot("mine")
        await ev("T.run(0.2)"); got = await ev("game.shift.mine.earned"); w2 = await work(); await shot("mine-end")
        check("digging: hit the gold, get paid, but tired", ok and got > 40 and w["credits"] < w2["credits"] < w["credits"] + got * 0.6, [got, w2["credits"] - w["credits"]])
        await pg.wait_for_timeout(700); await pg.click("#shift [data-do=close]"); await pg.wait_for_function("game.input.hasMouse", timeout=5000)

        # ── Shops ──
        await ev("S().credits = 100"); await talk("gus", "sell me", "Not today"); poor = await work(); await ev("S().credits = 2000")
        await talk("gus", "sell me", "Deal"); await talk("nessa", "sell me", "Deal"); w = await work()
        check("buying shops, if you have the money", poor["shops"] == {} and w["shops"] == {"bar": 1, "store": 1} and w["credits"] == 500, [poor, w])
        price = await ev("S().price('tuxedo')"); await key("KeyJ"); await pg.click("[data-price='bar 2']"); await pg.click("[data-price='store 2']"); await ev("T.run(0.1)"); await shot("shops"); words = await pg.text_content("#work"); await key("KeyJ"); await pg.wait_for_function("game.input.hasMouse", timeout=5000)
        check("J: set prices; the owner pays half", price == 110 and "299 credits every payday" in words and not await ev("game.book.isOpen"), [price, words[-600:-300]])
        g = (await work())["good"]; await ev("S().work.clock = 119.5; T.run(1)"); w = await work(); toast = await pg.text_content("#story .toasts")
        check("payday: money, and greed shows", w["credits"] == 799 and w["good"] == g - 1 and "Payday" in toast, w)
        await talk("gus", "How's business"); check("Gus tells you how it's going", "spitting" in (await ev("[...Object.keys(S())].length && document.querySelector('#talk p').textContent")))
        said = await ev("""() => { const out = new Set(); for (let i = 0; i < 900; i++) { const r = D().remark('dot'); if (r) out.add(r); } return [...out]; }""")
        check("people talk about your prices", any("crook" in x or "Ten credits" in x or "receipt" in x for x in said), said)

        # ── Bounties ──
        ok = await take("bounty gary"); w = await work(); await shot("job"); line = await pg.text_content("#story .quest span"); mark = await ev("D().targets().map((t) => [t.x, t.z])")
        check("a bounty from the board, and the way there", ok and w["job"]["id"] == "gary" and "Gary" in line and mark == [[0, 25.5]], [line, mark])
        await at(0, 26, 0); await ev("T.run(0.4)"); await ev("game.world.enemies[0].controller.setPosition(new T.V(1.5, 2, 33)); T.run(0.1)"); await shot("gary"); e = await ev("game.world.enemies.map((e) => [e.kind, Math.round(e.health.max), +e.data.height.toFixed(2)])"); bar = await ev("game.world.headliner")
        check("Gary is bigger and tougher than the others", bar["name"] == "Gary from Accounting" and e[0][1] > 150 and len(e) == 1, [e, bar])
        await ev("game.fighter.health.damage(game.fighter.health.current - 0.5); game.fighter.safeLeft = 0; game.fighter.hurt(5, new T.V(0, 0, 30), game.hero.feet)"); await ev("T.run(4)"); w = await work()
        check("a knockout doesn't lose you the job", w["job"]["id"] == "gary" and not w["fighting"] and await ev("game.world.headliner") is None)
        c = w["credits"]; await at(0, 26, 0); await ev("T.run(0.4)"); await win(); w = await work(); check("the bounty is paid", w["job"] is None and w["credits"] == c + 120 and not w["fighting"], w)
        await take("bounty kevins"); await at(0, 26, 0); await ev("T.run(0.4)"); n = await ev("game.world.enemies.length"); await win(); await at(-4.9, -25.4, 0); await key("KeyF"); words = await pg.text_content("#work"); await close()
        check("the second time pays half", n == 2 and "Bounty, again" in words and "45 credits" in words)
        await take("bounty intern"); await key("KeyJ"); await pg.click("[data-do=drop]"); await close(); gone = (await work())["job"] is None; await take("cargo forms"); await key("KeyJ"); await pg.click("[data-do=drop]"); await close(); check("you can give a job up, and the box goes too", gone and (await work())["job"] is None and not await ev("game.hero.model.worn.get('parcel').meshes[0].isEnabled()"))

        # ── Cargo ──
        await take("cargo forms"); await ev("S().work.job.smooth = false"); on_back = await ev("game.hero.model.worn.get('parcel').meshes[0].isEnabled()"); await board(); mark = await ev("D().targets().length")
        await at(3.2, -1.8, 0); await use("Look inside"); await ev("T.run(5)"); await shot("box"); inside = await pg.text_content("#talk p"); await key("Digit1"); await ev("T.run(0.3)"); kept = (await work())["job"] is not None
        check("cargo: on your back, then on the table, and you can peek", on_back and mark == 1 and "form 27" in inside and kept, inside)
        await fly("casino"); await step_out("casino"); await ev("T.run(2.4)"); await shot("customs"); who = await pg.text_content("#talk h2"); await ev("T.run(4)"); await key("Digit1"); await ev("T.run(6)"); await key("Enter"); w = await work()
        check("customs: a bad liar loses the box", "Customs" in who and w["job"] is None and not await ev("D().box.isOpen"), [who, w])
        await take("cargo dice"); await ev("S().work.job.smooth = true"); await board(); await fly("overtime"); await step_out("overtime"); await ev("T.run(6.5)"); await key("Digit1"); await ev("T.run(6)"); await key("Enter"); c = (await work())["credits"]; await ev("T.run(4)"); once = not await ev("D().box.isOpen")
        await talk("marl"); w = await work(); check("a smooth one gets through, once is enough, and Marl pays", once and w["job"] is None and w["credits"] == c + 155, [once, w])
        await take("cargo rocks"); await board(); await at(3.2, -1.8, 0); await use("Look inside"); await ev("T.run(5)"); early = await ev("document.querySelectorAll('#talk .answers button').length"); await key("Digit1"); await fly("casino"); g = (await work())["good"]; c = (await work())["credits"]; await at(3.2, -1.8, 0); await use("Look inside"); await ev("T.run(5)"); await key("Digit2"); await ev("T.run(5)"); await key("Enter"); w = await work()
        check("keeping it pays better, and costs you", early == 1 and w["credits"] == c + 81 and w["good"] == g - 6 and w["job"] is None, w)

        # ── Saves, and the other board ──
        await fly("overtime"); await step_out("overtime"); await take("bounty intern"); await board(); await fly("casino"); s1 = await ev("JSON.stringify(S().work)")
        await open_title(); await pg.click("text=Continue as Rex"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=30000); await ev(HELPERS); s2 = await ev("JSON.stringify(S().work)")
        check("jobs and shops survive a reload", s1.split('"clock"')[0] == s2.split('"clock"')[0], [s1, s2])
        await ev("S().work.drop()"); await step_out("casino"); await take("bounty bouncer"); await at(0, 26, 0); await ev("T.run(0.5)"); await ev("game.world.enemies[0].controller.setPosition(new T.V(-598.5, 2, 33)); T.run(0.1)"); await shot("tiny"); ok = await ev("game.world.headliner?.name === 'Tiny' && !game.world.rule"); await win(); check("the casino's board, without the wheel", ok and (await work())["job"] is None)
        said = await ev("""() => { const out = new Set(); for (let i = 0; i < 900; i++) { const r = D().remark('moss'); if (r) out.add(r); } return [...out]; }""")
        check("rumors have reached the casino", any("weekends" in x or "miners" in x for x in said) and not any("casino at cards" in x for x in said), said)
        check("no page errors", not errors, errors[:3])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
