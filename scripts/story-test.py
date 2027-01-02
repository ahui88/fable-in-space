# Browser test of Milestone 3: title, saves, conversations, all endings, scars, shop, settings. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/story-test.py <game URL> <screenshot folder>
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
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/story-{name}.png")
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
        state = lambda: ev("({ stage: S().stage, ending: S().ending, good: S().good, miners: S().factions.miners, company: S().factions.company, credits: S().credits, scars: S().scars, fighting: game.world.isFighting })")
        async def yard():
            await ev("T.put(0, 26, 0)"); await ev("T.run(0.3)")
        async def win(limit=4):
            for _ in range(limit):
                if not await ev("game.world.isFighting"): break
                await ev("T.beat()"); await ev("T.run(0.3)")

        # ── Settings, from the title ──
        await open_title()
        check("title: no save yet, so no Continue", not await pg.query_selector("text=Continue as"))
        await pg.click("#title >> text=Settings"); await pg.click("[data-key=parry]"); await pg.keyboard.press("KeyR")
        a = await pg.text_content("[data-key=parry]")
        await pg.click("[data-key=jump]"); await pg.keyboard.press("KeyR"); news = await pg.text_content("#settings .news"); c = await pg.text_content("[data-key=parry]")
        await pg.click("[data-key=parry]"); await pg.mouse.click(500, 420, button="middle"); d = await pg.text_content("[data-key=parry]")
        await pg.screenshot(timeout=240000, path=f"{OUT}/story-settings.png")
        check("settings: rebind, a clash is flagged, mouse buttons work", a == "R" and "Parry" in news and c == "Not set" and d == "Middle click", [a, news, c, d])
        await pg.click("[data-do=close]"); await open_title(); await pg.click("#title >> text=Settings")
        check("settings survive a reload", await pg.text_content("[data-key=jump]") == "R" and await pg.text_content("[data-key=parry]") == "Middle click")
        await pg.click("[data-do=reset]"); await pg.click("[data-do=close]")

        # ── The good way ──
        typed = await new_game("Wade Sad")
        check("the name box takes every letter, also W, A, S and D", typed == "Wade Sad" and await ev("S().name") == typed, typed)
        await shot("intro")
        # Esc in the middle of the cards: a click goes on and takes the mouse back
        await ev("document.exitPointerLock()"); await pg.wait_for_timeout(1400); lost = await ev("game.input.hasMouse")
        for _ in range(3): await pg.wait_for_timeout(500); await pg.mouse.click(640, 360)
        await pg.wait_for_timeout(300)
        check("Esc during the cards doesn't lock you out", not lost and await ev("game.input.hasMouse && !D().isBusyTalking"), lost)
        s = await state()
        check("a new game starts with three cards, then you can walk", not await ev("D().isBusyTalking") and s["stage"] == "deliver", s)
        z = await ev("game.hero.feet.z"); await pg.keyboard.down("KeyW"); await ev("T.run(1)"); await pg.keyboard.up("KeyW")
        check("walking up the street", await ev("game.hero.feet.z") > z + 3)
        await ev("T.put(0, 20, 0)"); await pg.keyboard.down("KeyW"); await ev("T.run(1.5)"); await pg.keyboard.up("KeyW")
        check("the gate is closed at first", await ev("game.hero.feet.z") < 22)
        await talk("tilly", "Dozens"); await talk("dot")
        check("small talk doesn't skip the quest", (await state())["stage"] == "deliver")
        await ev("T.near('pip')"); await key("KeyF"); await ev("T.run(1.2)"); await shot("pip")
        await pg.keyboard.down("KeyW"); await ev("T.run(0.5)"); await pg.keyboard.up("KeyW")
        check("the hero stands still while talking", await ev("game.hero.speed") < 0.3 and await ev("D().box.isOpen"))
        await key("Digit1")
        for _ in range(12):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Enter")
        check("Pip sends you to Dot (Enter alone gets you through)", (await state())["stage"] == "listen", await state())
        await talk("dot", "your side", "I'll do it")
        check("Dot opens the gate", (await state())["stage"] == "yard", await state())
        await yard()
        s = await state(); await shot("yard")
        check("robots attack in the yard, and the gate closes", s["fighting"] and await ev("game.world.foesLeft") == 1)
        await ev("game.hero.controller.setPosition(new T.V(0, 1.2, 24)); game.cam.yaw = Math.PI; T.run(0.1)")
        await pg.keyboard.down("KeyW"); await ev("T.run(1)"); await pg.keyboard.up("KeyW")
        check("no running away through the closed gate", await ev("game.hero.feet.z") > 22)

        # Knocked out: clinic, scar, bill, try again
        await ev("game.fighter.health.damage(99.5); game.fighter.safeLeft = 0; game.fighter.hurt(5, new T.V(0, 0, 30), game.hero.feet)"); await ev("T.run(4)")
        s = await state(); at = await ev("[game.hero.feet.x, game.hero.feet.z]")
        await ev("game.cam.yaw = -Math.PI / 2; game.cam.pitch = 0.1; T.run(0.5)"); await shot("clinic")
        check("a knockout: the clinic, a scar and a bill", s["scars"] == 1 and s["credits"] == 10 and at[1] < 0 and not s["fighting"] and await ev("game.world.enemies.length") == 0, [s, at])
        await yard()
        check("the fight starts over", (await state())["fighting"] and await ev("game.world.foesLeft") == 1)
        await win(); s = await state()
        check("three fights, then the yard is clear", s["stage"] == "choose" and s["credits"] == 50 and not s["fighting"], s)
        await open_title(); await pg.click("text=Continue as Wade"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=20000); await ev(HELPERS)
        await ev("T.run(3)"); await shot("parcel")
        check("the parcel wakes up, even after a reload in between", await ev("D().box.isOpen") and "BING" in await pg.text_content("#talk p"))
        for _ in range(8):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Digit1") ; await key("Enter")
        await ev("T.near('pip')"); await key("KeyF"); await ev("T.run(6)"); await key("Enter"); await key("Enter")
        check("the big choice can't be made by pressing on", (await state())["stage"] == "choose" and await ev("D().box.isOpen"))
        await key("Digit3"); await talk("pip", "think about it")
        check("you can think it over", (await state())["stage"] == "choose")
        saved = await ev("JSON.parse(localStorage.getItem('fable-in-space.save'))")

        # A reload in the middle
        await open_title(); await pg.click("text=Continue as Wade"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=20000); await ev(HELPERS); await ev("T.run(0.3)")
        s = await state()
        check("continue after a reload: same stage, money and scar", s["stage"] == "choose" and s["scars"] == 1 and s["credits"] == saved["story"]["credits"], s)
        parcel = await ev("game.hero.model.worn.get('parcel').meshes[0].isEnabled()")
        await talk("dot", "Take it"); s = await state()
        check("Dot takes the parcel", s["ending"] == "miners" and s["good"] >= 40 and s["miners"] >= 50 and s["company"] <= -45 and parcel and not await ev("game.hero.model.worn.get('parcel').meshes[0].isEnabled()"), s)
        await yard(); boss = await ev("game.world.boss?.data.name"); await shot("boss"); await win()
        check("good: the Regional Manager, then the strike is won", boss == "The Regional Manager" and (await state())["stage"] == "wrapup", boss)
        await talk("dot"); await ev("T.run(1)"); await shot("ending-good")
        check("the quest ends with a card", (await state())["stage"] == "done" and await ev("D().isBusyTalking") and "Friend of the Working Person" in await pg.text_content("#story .card"))
        await pg.wait_for_timeout(420); await key("Enter"); await ev("T.put(0, -5, 0); T.run(0.5)"); await shot("town-good")
        await yard(); await key("KeyF"); practicing = await ev("game.world.isFighting"); await win(1); await ev("T.run(0.5)")
        check("afterwards: ring for practice fights", practicing and not await ev("game.world.isFighting") and await ev("game.world.wave") == 1)

        holes = await ev("""() => { const out = []; for (const [x, z] of [[22, 18], [-22, 18], [22, -43], [-22, -43], [0, -44], [15.5, 44], [-17.8, 46], [0, 44]]) for (let a = 0; a < 8; a++) {
          T.put(x, z, (a * Math.PI) / 4); g.input.held.add('moveForward'); T.run(2.5); g.input.held.delete('moveForward'); const p = g.hero.feet;
          if (Math.abs(p.x) > 25.5 || p.z < -47.5 || p.z > 49 || p.y < -0.5 || p.y > 4) out.push([x, z, a, Math.round(p.x), Math.round(p.z)]); } return out; }""".replace("g.", "game."))
        check("no way off the planet", holes == [], holes)
        await ev("T.put(5.6, 11.5, 0)"); await pg.keyboard.down("KeyW"); await ev("T.run(1)"); await pg.keyboard.up("KeyW")
        check("tents that are gone are really gone", await ev("game.hero.feet.z") > 15.5, await ev("game.hero.feet.z"))

        # ── The evil way, with shopping ──
        await new_game("Rex"); await skip_intro()
        await ev("S().credits = 200"); await talk("nessa", "to wear", "Hard Hat"); await talk("nessa", "to wear", "Moustache"); await talk("nessa", "isn't clothes", "Lunch"); await talk("nessa", "isn't clothes", "Warranty")
        s = await ev("[S().credits, [...S().items], game.fighter.health.max]")
        check("the shop: buy, wear, and get turned away without money", s == [30, ["hardHat", "moustache", "lunch"], 115], s)
        await ev("T.put(0, -11, 2.4); game.cam.yaw = 2.4 + Math.PI; T.run(0.3)"); await shot("hat")
        await ev("T.near('gus')"); op = await ev("S().opinion('gus')"); await key("Digit4"); await ev("T.run(0.4)"); await pg.wait_for_timeout(700); await ev("T.run(0.2)"); await shot("threaten")
        check("emotes: a threat, a reaction, a worse opinion", await ev("S().opinion('gus')") == op - 2 and await ev("game.storyHud.isSaying('gus')"))
        await talk("pip", "Sign here", "miners' fault"); await talk("dot", "lazy", "What do I get"); await yard(); await win(); await ev("T.run(3)")
        for _ in range(8):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Digit1"); await key("Enter")
        await talk("pip", "Hand over"); s = await state()
        check("Pip gets the parcel and pays", s["ending"] == "company" and s["good"] <= -40 and s["credits"] >= 500, s)
        await yard(); n = await ev("game.world.foesLeft"); await ev("T.run(0.5)"); await shot("union"); await win()
        check("evil: the robot picket line, twice", n == 3 and (await state())["stage"] == "wrapup", n)
        await ev("T.put(0, 4.6, 0); T.run(2)"); await shot("town-evil")
        await talk("pip", "Pleasure"); await pg.wait_for_timeout(420); await key("Enter")
        check("Employee of the Month", (await state())["stage"] == "done" and await ev("S().title") == "Employee of the Month")
        await talk("tilly")
        check("the happy miners only have barks left", not await ev("D().box.isOpen") and await ev("game.storyHud.isSaying('tilly')"))

        # ── What it did to him (Milestone 4) ──
        look = """() => { game.showBody(); const m = game.hero.model.person, l = m.look; return { eyes: m.meshes.find((x) => x.name.startsWith('Eyes')).metadata.dark, horns: game.hero.model.worn.get('shards')?.meshes[0].isEnabled() ?? false, halo: game.heroLook.hasHalo ?? game.heroLook.halo.isEnabled(), hair: l.hairColor, beard: !!l.beard, build: l.build }; }"""
        evil = await ev(look)
        check("evil shows: red eyes and horns, no halo", evil["eyes"] is False and evil["horns"] and not evil["halo"], evil)
        await ev("game.fighter.xp.total.strength = 900; game.fighter.xp.total.will = 900"); await key("KeyU")
        for name in ["longBlade", "airCombo", "bladeHeal", "plunge", "bigWell", "quickWell", "vulnerable", "lastChance"]: await pg.click(f"[data-buy={name}]")
        words = await pg.text_content("#upgrades .page > .from"); await shot("upgrades"); await pg.click("#upgrades [data-do=mirror]"); await ev("T.run(0.5)"); await shot("mirror-old")
        old = await ev(look)
        check("eight upgrades later: 52, strong, gray, bearded", "You are 52" in words and "52" in await pg.text_content("#mirror h1") and old["beard"] and old["build"] > 0.5 and old["hair"] != evil["hair"], [words[:20], old])
        yaw = await ev("game.cam.camera.position.asArray()"); await pg.click("#mirror [data-do=right]"); await ev("T.run(0.1)")
        moved = await ev("game.cam.camera.position.asArray()") != yaw
        await pg.click("[data-wear=hardHat]"); hat = await ev("[S().worn.has('hardHat'), game.hero.model.worn.get('hardHat').meshes[0].isEnabled()]"); await ev("game.director.story.credits = 999")
        await pg.click("#mirror [data-do=close]"); await ev("T.run(0.6)")
        check("the mirror: turn around him, take the hat off, and back to the game", moved and hat == [False, False] and await ev("game.input.hasMouse && !game.mirror.isOpen"), [moved, hat])
        news = await ev("document.querySelector('#story .toasts').textContent"); check("the birthday news waits until the menus are closed", "You're 50" in news, news[:60])
        await talk("nessa", "to wear", "Tuxedo"); await key("KeyC"); await ev("T.run(0.3)"); await shot("mirror-tuxedo"); tux = await ev("[S().worn.has('tuxedo'), !!game.hero.model.person.look.loose, game.mirror.isOpen]"); await key("KeyC")
        check("a tuxedo replaces the space suit; C opens and closes the mirror", tux == [True, True, True] and not await ev("game.mirror.isOpen"), tux)
        await ev("(() => { const p = game.director.folk.get('tilly'), h = p.home, at = p.at.clone(); at.x += Math.sin(h) * 1.4; at.y = 1.2; at.z += Math.cos(h) * 1.4; game.hero.placeAt(at, h + Math.PI); T.run(0.3); })()")
        await pg.wait_for_function("game.input.hasMouse", timeout=5000) # the browser needs a moment to give the mouse back
        await key("KeyC"); await ev("T.run(0.2)"); hidden = await ev("[...game.director.folk.values()].filter(p => !p.figure.root.isEnabled()).map(p => p.id).join()")
        await pg.mouse.move(200, 300); await pg.mouse.down(); await pg.mouse.move(320, 300); await pg.mouse.up(); await pg.keyboard.press("Escape")
        check("whoever stands in front of the mirror steps aside; Esc works after turning him", hidden == "tilly" and await ev("!game.mirror.isOpen && [...game.director.folk.values()].every(p => p.figure.root.isEnabled())"), hidden)
        await open_title(); await pg.click("text=Continue as Rex"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=20000); await ev(HELPERS); back = await ev(look)
        check("a reload keeps body and clothes", back["beard"] and back["horns"] and await ev("[...S().worn].sort().join()") == "moustache,tuxedo", back)
        await key("KeyU"); await pg.click("#upgrades [data-do=refund]"); await pg.click("#upgrades [data-do=close]"); await ev("T.run(0.2)"); young = await ev(look)
        check("a refund gives the years back", not young["beard"] and young["build"] < 0, young)
        n, same = -1, 0 # buildings and their people still arrive in the background: count once nothing new has come in for a while
        for _ in range(60):
            before, n = n, await ev("game.scene.meshes.length + game.scene.textures.length + game.scene.materials.length"); same = same + 1 if n == before else 0
            if same >= 4: break
            await pg.wait_for_timeout(4000)
        await ev("for (let i = 0; i < 12; i++) { game.director.story.good = i % 2 ? 80 : -80; game.showBody(); }")
        after = await ev("game.scene.meshes.length + game.scene.textures.length + game.scene.materials.length")
        check("changing back and forth leaves nothing behind", abs(after - n) <= 6, [n, after])

        # ── The cheeky way ──
        await new_game("Moe"); await skip_intro()
        await talk("pip", "Why is everyone", "paid more"); await talk("dot", "opinions", "I'll do it"); await yard(); await win(); await ev("T.run(3)")
        for _ in range(8):
            if not await ev("D().box.isOpen"): break
            await ev("T.run(6)"); await key("Digit2"); await key("Digit1"); await key("Enter")
        await talk("dot", "Sell her"); await yard(); await win(); s = await state()
        check("selling it twice works too", s["ending"] == "both" and s["stage"] == "wrapup" and s["credits"] > 400, s)
        await ev("T.near('pip')"); await key("KeyF"); await ev("T.run(4)"); await key("Digit1"); await ev("T.run(1.5)"); await shot("roof")
        for _ in range(3): await ev("T.run(4)"); await key("Enter")
        await pg.wait_for_timeout(420); await key("Enter")
        check("Freelance Consultant", (await state())["stage"] == "done", await state())
        await ev("game.settings.bindings.set('interact', 'Digit1')"); await ev("T.near('gus')"); await key("Digit1"); opened = await ev("D().box.isOpen"); await ev("T.run(4)"); await key("Digit2"); await ev("T.run(4)"); await key("Digit2"); await ev("T.run(5)"); await key("Digit1"); await ev("T.run(0.1)")
        check("talk works on any key, and the same key goes on", opened and not await ev("D().box.isOpen"), opened)
        check("no page errors", not errors, errors[:3])
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
