# Browser test of the game controller, text size, warning signs and the speed report. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/pad-test.py <game URL> <screenshot folder>
# Same needs as smoke-test.py. There is no real controller here: the browser is told that one is plugged in. Exits 1 if a check fails.
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
FAKE = """(() => { const B = ['A','B','X','Y','LB','RB','LT','RT','VIEW','MENU','L3','R3','UP','DOWN','LEFT','RIGHT'];
  window.felt = []; const pad = { id: 'Xbox 360 Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0,0,0,0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    vibrationActuator: { playEffect: (k, o) => { felt.push([o.strongMagnitude, o.weakMagnitude]); return Promise.resolve(); } } };
  window.isPlugged = false; window.PAD = pad; navigator.getGamepads = () => (isPlugged ? [pad, null, null, null] : [null, null, null, null]);
  window.P = { hold(b, on) { pad.buttons[B.indexOf(b)] = { pressed: on, value: on ? 1 : 0 }; }, axes(...a) { pad.axes = a; } }; })()"""
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; if (g.director) g.director.quiet = true;
  window.T = { V, run(n) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } },
    tap(b, n = 0.05) { P.hold(b, true); T.run(n); P.hold(b, false); T.run(0.05); },
    put(x, z, yaw) { g.hero.placeAt(new V(x, 1.2, z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; T.run(0.5); } }; }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await (await b.new_context(viewport={"width": 1280, "height": 720})).new_page()
        await pg.add_init_script(FAKE)
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        ev = pg.evaluate
        async def shot(name):
            await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/pad-{name}.png")
        focus = "document.activeElement === document.body ? '' : document.activeElement.textContent"
        await pg.goto(URL); await pg.wait_for_selector("text=Settings", timeout=180000); await ev(HELPERS)

        # ── the title, without touching mouse or keys
        check("before: keys and mouse", not await ev("T.run(.1), game.input.isPad"))
        await ev("isPlugged = true; T.run(.1)")
        check("plugged in but not touched: still keys", not await ev("game.input.isPad"))
        await ev("T.tap('A')"); await pg.wait_for_timeout(60)
        check("the first press switches over and stands on a button, without pressing it", await ev("game.input.isPad && game.menus.isTitleOpen && document.activeElement.tagName === 'BUTTON'"), await ev(focus))
        await ev("T.tap('DOWN')"); second = await ev(focus)
        check("down goes to the next button", "Settings" in second, second)
        await ev("T.tap('A')"); await pg.wait_for_timeout(80)
        check("A opens the settings", await ev("game.menus.isSettingsOpen"), await ev(focus))
        for _ in range(14):
            if await ev("document.activeElement.dataset.set === 'textSize'"): break
            await ev("T.tap('DOWN')")
        size = await ev("game.settings.textSize"); await ev("T.tap('RIGHT'), T.tap('RIGHT')")
        check("right moves a slider", await ev("game.settings.textSize") > size + .05, [size, await ev("game.settings.textSize")])
        await shot("settings")
        await ev("T.tap('B')"); await pg.wait_for_timeout(60); check("B goes back, onto a button", await ev("!game.menus.isSettingsOpen && document.activeElement.tagName === 'BUTTON'"))
        await ev("game.settings.textSize = 1; document.documentElement.style.setProperty('--text', '1')")
        for _ in range(4):
            if "New game" in await ev(focus): break
            await ev("T.tap('UP')")
        await ev("T.tap('A')"); await pg.wait_for_timeout(80)
        for _ in range(3):
            if "Begin" in await ev(focus): break
            await ev("T.tap('DOWN')")
        await ev("T.tap('A')"); await pg.wait_for_function("game.director && game.input.hasMouse", timeout=30000); await ev(HELPERS)
        check("a whole new game without a mouse", await ev("game.input.hasMouse && !game.input.isPointerLocked"), await ev("game.director.story.name"))
        for _ in range(4): await pg.wait_for_timeout(420); await ev("T.tap('A')")
        for _ in range(60):
            if not await ev("game.input.isListening"): break
            await ev("T.run(.4), T.tap('A')")
        check("cards and talk go on with A", not await ev("game.input.isListening"))

        # ── walking and looking
        await ev("game.hero.fighter ?? 0; game.fighter.isUnhurtable = true; T.put(0, -12, 0)")
        z = await ev("game.hero.feet.z"); await ev("P.axes(0, -.5, 0, 0), T.run(1)"); half = await ev("game.hero.feet.z") - z
        z = await ev("game.hero.feet.z"); await ev("P.axes(0, -1, 0, 0), T.run(1)"); full = await ev("game.hero.feet.z") - z
        check("half a push walks, a full one runs", 0.3 < half < full * .75, [round(half, 2), round(full, 2)])
        await ev("T.put(0, -12, 0), P.axes(0, -1, 0, 0), T.tap('L3')"); z = await ev("game.hero.feet.z"); await ev("T.run(1)"); sprint = await ev("game.hero.feet.z") - z
        check("L3 sprints", sprint > full * 1.2, [round(full, 2), round(sprint, 2)])
        await ev("P.axes(0, 0, 0, 0), T.run(.3)")
        yaw = await ev("game.cam.yaw"); await ev("P.axes(0, 0, 1, 0), T.run(.5)"); await ev("P.axes(0, 0, 0, 0)")
        check("the right stick looks right", 0.9 < await ev("game.cam.yaw") - yaw < 2.6, round(await ev("game.cam.yaw") - yaw, 2))
        y = await ev("game.hero.feet.y"); await ev("P.hold('A', true), T.run(.25)"); up = await ev("game.hero.feet.y") - y; await ev("P.hold('A', false), T.run(1)")
        check("A jumps", up > .5, round(up, 2))
        before = await ev("game.fighter.arsenal.held"); await ev("T.tap('RIGHT')"); after = await ev("game.fighter.arsenal.held"); await ev("T.tap('LEFT')")
        check("D-pad changes the blaster, both ways", before != after and await ev("game.fighter.arsenal.held") == before, [before, after])
        check("hints name the controller's buttons", await ev("game.settings.bindings.label('parry') === 'LB' && document.querySelector('#hud .power.first').textContent.includes('RB')"), await ev("document.querySelector('#hud .help').textContent.slice(0, 160)"))

        # ── gestures
        await ev("P.hold('UP', true), T.run(.5)"); on = await ev("document.querySelector('#gestures').classList.contains('on')"); await shot("gestures"); await ev("T.tap('B'), P.hold('UP', false), T.run(.2)")
        check("holding D-pad up shows the gestures", on and not await ev("document.querySelector('#gestures').classList.contains('on')"))

        # ── pages
        await ev("T.tap('VIEW')"); one = await ev("game.menu.isOpen"); await ev("T.tap('RB')"); two = await ev("game.mirror.isOpen && !game.menu.isOpen"); await ev("T.tap('LB'), T.tap('LB')"); three = await ev("game.book.isOpen")
        await shot("pages"); await ev("T.tap('B')")
        check("View opens upgrades, RB and LB turn the page, B closes", one and two and three and await ev("!game.book.isOpen && game.input.hasMouse"), [one, two, three])
        await ev("T.tap('MENU')"); paused = await ev("!game.input.hasMouse"); await shot("pause"); z = await ev("game.hero.feet.z"); await ev("P.axes(0, -1, 0, 0), T.run(.5), P.axes(0, 0, 0, 0)")
        check("Menu pauses", paused and abs(await ev("game.hero.feet.z") - z) < .01); await ev("T.run(.1), T.tap('B')")
        check("B goes on", await ev("game.input.hasMouse"))

        # ── a fight: signs, rumble, help with aiming
        await ev("game.settings.warningSigns = true; felt.length = 0; T.put(0, -12, 0); game.world.startFight([], 'TEST', '', () => {}); window.E = game.world.spawn('rusher', new T.V(3, 0.1, -6)); E.brain.wake(); T.run(.1)")
        yaw = await ev("game.cam.yaw"); await ev("T.tap('R3'), T.run(.4)")
        want = await ev("Math.atan2(E.position.x - game.cam.camera.position.x, E.position.z - game.cam.camera.position.z)")
        check("R3 turns to the nearest robot", abs(await ev("game.cam.yaw") - want) < .25, [round(yaw, 2), round(await ev("game.cam.yaw"), 2), round(want, 2)])
        sign = None
        for _ in range(120):
            await ev("T.run(.05)")
            sign = await ev("(() => { const s = [...document.querySelectorAll('#signs > div')].find((e) => e.style.display === 'block'); return s && [s.className, s.textContent, E.brain.attack?.canParry]; })()")
            if sign: break
        await shot("sign")
        check("a sign over whoever is about to hit, with the button to press", bool(sign) and sign[0] == ("" if sign[2] else "away") and sign[1] == ("LB" if sign[2] else "B"), sign)
        await ev("game.fighter.isUnhurtable = false; T.run(4)")
        check("you feel it in your hands", await ev("felt.length") > 0, await ev("felt.slice(0, 4)"))
        n = await ev("felt.length"); await ev("game.settings.rumble = 0; game.sounds.onPlay('pop', 1)"); check("unless you switched that off", await ev("felt.length") == n); await ev("game.settings.rumble = 1")
        await ev("for (const e of [...game.world.enemies]) { e.health.damage(1e9); game.world.remove(e); } T.run(1); game.settings.warningSigns = false")

        # ── shake, text size, report
        await ev("game.settings.shake = 0; game.cam.shakiness = 0; game.cam.addShake(1)"); a = await ev("(T.run(.02), game.cam.camera.getTarget().subtract(game.cam.camera.position).normalize().x)"); bb = await ev("(T.run(.05), game.cam.camera.getTarget().subtract(game.cam.camera.position).normalize().x)")
        check("no shake when it's switched off", abs(a - bb) < 1e-4, [a, bb]); await ev("game.cam.shakiness = 1")
        small = await ev("document.querySelector('#story .quest').getBoundingClientRect().height"); await ev("document.documentElement.style.setProperty('--text', '1.5'); T.run(.1)")
        big = await ev("document.querySelector('#story .quest').getBoundingClientRect().height"); await shot("big-text")
        wide = await ev("[...document.querySelectorAll('#hud > *, #story > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && r.height < 600 && (r.right > innerWidth + 2 || r.left < -2); }).map((e) => e.className)")
        check("larger text is larger, and stays on the screen", big > small * 1.3 and wide == [], [small, big, wide]); await ev("document.documentElement.style.setProperty('--text', '1')")
        await ev("game.menus.openSettings(); document.querySelector('[data-do=speed]').click()"); words = await ev("document.querySelector('#settings pre').textContent"); await shot("report")
        check("the speed report names the place and its numbers", "overtime" in words and "fps" in words and "Graphics card" in words, words)
        await ev("document.querySelector('#settings [data-do=close]').click()")

        # ── back to the keyboard, and the cable comes out
        await pg.keyboard.press("KeyW"); await ev("T.run(.1)")
        check("a key takes over again, and the hints follow", await ev("!game.input.isPad && game.settings.bindings.label('parry') === 'E'"))
        await ev("T.tap('A'), T.run(.2)"); await ev("window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: PAD }))")
        check("unplugged: the game waits", await ev("game.input.isPad && !game.input.hasMouse"))
        check("no errors", errors == [], errors)
        await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(failures > 0)

asyncio.run(main())
