# Browser test of Milestone 9: the letter, the blockade, Head Office, the last choice, the Chair, the epilogue, and what's left afterwards. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/final-test.py <game URL> <screenshot folder>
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
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/final-{name}.png")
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
            await ev("([x, z, yaw, y]) => { const o = { ship: 600, casino: -600, overtime: 0, office: 1200 }[D().place.id]; T.put(o + x, z, yaw, y); }", [x, z, yaw, y])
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

        async def fight_through(rounds):
            await at(0, 26.5, 0); await ev("T.run(0.4)")
            for _ in range(rounds):
                if not await ev("game.world.isFighting"): break
                await ev("T.beat()"); await ev("T.run(3.7)")
        async def say(*picks):
            """Through a conversation that's open."""
            picks = list(picks)
            for _ in range(40):
                if not await ev("D().box.isOpen"): break
                await ev("T.run(7)")
                if picks and await ev("(w) => D().box.choices.some((c) => c.text.includes(w))", picks[0]): await answer(picks.pop(0))
                elif await ev("D().box.choices.length"): await key("Digit1"); await ev("T.run(0.2)")
                else: await key("Space")
            await ev("T.run(0.5)")
        ENDINGS = [("close", "Lunch is over", "miners", "open", "Nothing"), ("chair", "Sit down", "company", "partner", ""), ("loop", "Please confirm", "both", "swindle", ""), ("nan", "Nan?", "company", "open", "")]
        for n, (v, words, ending, house, _) in enumerate(ENDINGS):
            await start("Rex", ending, f"s.trip = 'wrapup'; s.house = '{house}'; s.credits = 900; s.crew.add('lou').add('tilly'); s.renown = 170; s.love.bonds.doc.state = 'married'; s.scars = 1; s.event('houseDone')")
            await ev("D().cards.length = 0"); await board(); info = await ev("D().info")
            if n == 0:
                check("a letter, and no hurry", info["quest"] == "Performance Review" and "No hurry" in info["objective"], info["objective"]); await ev("T.near('nan')"); await key("KeyF"); await ev("T.run(5)"); await shot("letter"); await say()
                check("Nan reads it to you", await ev("S().final") == "fly"); await map_to("[data-fly=office]") if False else None
                await ev("D().quiet = false"); await at(0, 8.8, 0, 4.4); await use("galaxy map"); await shot("map"); await pg.click("[data-fly=office]"); await pg.wait_for_timeout(300); await ev("T.run(5)"); check("there's a wall in the way, and it can't be bribed", await ev("D().box.isOpen && !D().box.choices.some((c) => c.text.includes('Pay'))")); await answer("entrance"); await flying(); await ev("T.run(1.6)")
                await ev(beat_all); await ev("T.run(4)"); await pg.wait_for_function("S().planet === 'office' && !game.flight.isOn && !D().isBusyTalking && game.input.hasMouse", timeout=40000); await ev("T.run(0.3); D().quiet = true"); check("through the blockade, for good", await ev("S().fleet.hasBroken && S().final === 'lobby' && D().place.id === 'ship'")); await at(0, 8.8, 0, 4.4); await shot("orbit")
            else:
                await ev("S().event('gotReview'); S().fleet.hasBroken = true"); await fly("office")
            await step_out("office")
            if n == 0:
                await shot("parking"); early = await ev("D().fights.length"); await at(0, 21, 0); await ev("T.run(0.2)"); gate = await ev("D().gateIsOpen"); check("the boardroom is closed at first", early == 0 and not gate)
            await ev("T.near('wren')"); await key("KeyF"); await ev("T.run(4)"); await (shot("wren") if n == 0 else ev("1")); await say()
            await ev("T.near('barnaby')"); await key("KeyF"); await ev("T.run(4)"); await (shot("barnaby") if n == 0 else ev("1")); await say()
            if n == 0:
                for who in ("ottoline", "hollis"): await ev("(w) => T.near(w)", who); await key("KeyF"); await ev("T.run(4)"); await shot(who); await say()
            await fight_through(3); stage = await ev("S().final"); await at(0, 40.4, 0); ok = await use("empty desk"); await ev("T.run(4)"); await (shot("company") if n == 0 else ev("1")); await say()
            await use("the Company"); await ev("T.run(6)"); offers = await ev("D().box.choices.map((c) => c.text)"); await shot(f"choice-{v}"); await say(words)
            if n == 0: check("the review, the desk, and the choice", stage == "desk" and ok and len(offers) == 5, [stage, ok, offers])
            await at(0, 26.5, 0); await ev("T.run(0.4)"); await ev("T.beat()"); await ev("T.run(4.4)"); await (shot("chair") if n == 0 else ev("1")); boss = await ev("game.world.headliner?.name"); await ev("T.beat()"); await ev("T.run(4)")
            if n == 0: check("the Chair is the last one", boss == "The Chair", boss)
            await ev("T.near('hollis')"); await key("KeyF"); await say(); await ev("T.run(0.3)"); pages = []
            for _ in range(14):
                if not await ev("D().isCardOpen"): break
                pages.append(await pg.text_content("#story .card")); await (shot(f"page{len(pages)}") if n == 0 else ev("1")); await pg.wait_for_timeout(420); await key("Enter")
            await ev("T.run(0.5)"); check(f"ending: {v}", await ev("S().final") == "done" and len(pages) >= 9 and "Thank you for playing" in pages[-1] and "undefined" not in "".join(pages), [len(pages), pages[0][:60]]); await at(2, -4, 0.1); await shot(f"after-{v}")
            if v == "nan":
                await board(); await fly("overtime"); await step_out("overtime"); await at(0, 2, 0); await shot("freed"); check("the smiling has stopped on Overtime", await ev("D().moodOf('dot') === 'freed' && !D().folk.get('dot').isSmiling"))
        await ev("game.save?.()"); await pg.reload(); await pg.wait_for_selector("text=Continue", timeout=60000); await pg.click("text=Continue"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=60000); await ev(HELPERS); check("the galaxy is still there after the end", await ev("S().final === 'done' && S().verdict === 'nan' && D().info.quest === 'Free time'"))
        check("no page errors", not errors, errors[:4])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
