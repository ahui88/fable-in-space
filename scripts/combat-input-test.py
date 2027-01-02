# Browser test for issue #3: combat input and aim mode. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/combat-input-test.py <game URL> <screenshot folder>
# Same needs as smoke-test.py. Uses real mouse and key events. Exits 1 if a check fails.
import asyncio, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
LOG = """() => { window.seen = []; const g = game, old = g.hero.onCombatIntent;
  g.hero.onCombatIntent = (i) => { old(i); for (const k of ['lightAttack','firing','power1']) if (i[k]) seen.push(k);
    if (g.fighter.blade.started && g.fighter.blade.isHeavy) seen.push('heavyAttack'); if (g.fighter.dodge.isRolling && !window.rolling) seen.push('dodge'); window.rolling = g.fighter.dodge.isRolling; };
  window.leaked = []; window.addEventListener('keydown', (e) => { if (!e.defaultPrevented) leaked.push(e.code); }); window.addEventListener('keyup', (e) => { if (e.code === 'AltLeft' && !e.defaultPrevented) leaked.push('up'); }); }"""
STATE = """() => { const g = game, c = g.cam.camera, p = g.hero.position; return { aiming: g.hero.isAiming, sprint: g.hero.isSprinting,
  speed: g.hero.speed, fov: c.fov, yaw: g.cam.yaw, facing: g.hero.facingYaw, dist: Math.hypot(c.position.x-p.x, c.position.y-p.y-1.55, c.position.z-p.z),
  locked: g.input.isPointerLocked, free: g.input.freeLookMode, held: [...g.input.held] }; }"""
# The game runs in real time here, but doesn't draw: a slow machine without a graphics card would skip half of every press.
FAST = """() => { const g = game; let last = performance.now(), dt = 16; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => dt;
  setInterval(() => { const n = performance.now(); dt = Math.min(50, n - last); last = n; g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.scene.onAfterRenderObservable.notifyObservers(g.scene); }, 12); }"""
failures = 0

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print(("PASS " if ok else "FAIL ") + name, detail)

async def open_game(browser, block_lock=False):
    page = await browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda e: check("no page errors", False, str(e)))
    if block_lock:
        await page.add_init_script("HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('blocked'))")
    await page.goto(URL + "?range")
    await page.wait_for_selector("text=Click to play", timeout=60000)
    await page.evaluate(LOG)
    await page.evaluate(FAST)
    await page.mouse.click(640, 360)
    await page.wait_for_timeout(1200)
    return page

async def seen(page):
    return await page.evaluate("() => seen.splice(0)")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await open_game(b)
        s = await pg.evaluate(STATE)
        check("first click captures the mouse", s["locked"])
        check("capturing click doesn't attack", await seen(pg) == [])
        await pg.evaluate("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/ready.png")

        await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(700)
        a = await seen(pg); check("tap = one light", a == ["lightAttack"], a)
        await pg.mouse.down(); await pg.wait_for_timeout(1800); await pg.mouse.up(); await pg.wait_for_timeout(300)
        a = await seen(pg); check("hold = light then one heavy", a == ["lightAttack", "heavyAttack"], a)
        await pg.keyboard.press("q"); await pg.wait_for_timeout(500)
        a = await seen(pg); check("Q = power once", a == ["power1"], a)

        await pg.keyboard.press("Alt"); await pg.wait_for_timeout(1500)
        a = await seen(pg); check("Left Alt = one dodge", a == ["dodge"], a)
        await pg.keyboard.down("Alt"); await pg.keyboard.press("d"); await pg.keyboard.press("e"); await pg.keyboard.press("Space"); await pg.keyboard.up("Alt")
        a = await pg.evaluate("() => leaked"); check("browser never sees Alt shortcuts while playing", a == [], a)
        await pg.wait_for_timeout(2500); await seen(pg)

        await pg.evaluate("() => { game.cam.yaw = 1.2 }")
        await pg.mouse.down(button="right"); await pg.wait_for_timeout(1800)
        s = await pg.evaluate(STATE)
        check("aim stance and zoom", s["aiming"] and abs(s["fov"] - 0.75) < 0.01, round(s["fov"], 3))
        check("aim camera is closer", s["dist"] < 3.0, round(s["dist"], 2))
        check("hero faces the crosshair", abs(s["facing"] - s["yaw"]) < 0.02, round(s["facing"] - s["yaw"], 3))
        await pg.evaluate("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/aim.png")
        await pg.keyboard.down("Shift"); await pg.keyboard.down("d"); await pg.wait_for_timeout(1800)
        s = await pg.evaluate(STATE)
        check("strafe at 3 m/s, no sprint", abs(s["speed"] - 3) < 0.1 and not s["sprint"], round(s["speed"], 2))
        check("still faces the crosshair while strafing", abs(s["facing"] - s["yaw"]) < 0.02)
        await pg.keyboard.up("d"); await pg.keyboard.up("Shift")
        await seen(pg); await pg.mouse.down(); await pg.wait_for_timeout(900)
        a = await seen(pg); check("aim + left = firing only", len(a) > 5 and set(a) == {"firing"}, len(a))
        await pg.mouse.up(button="right"); await pg.wait_for_timeout(400); await seen(pg); await pg.wait_for_timeout(1000)
        a = await seen(pg); check("letting go of aim: no firing, no swing", a == [], a)
        await pg.mouse.up(); await pg.wait_for_timeout(1000)
        s = await pg.evaluate(STATE)
        check("camera returns to normal", not s["aiming"] and abs(s["fov"] - 0.95) < 0.01, round(s["fov"], 3))
        menu = await pg.evaluate("() => !document.getElementById('game').dispatchEvent(new MouseEvent('contextmenu', {cancelable: true, bubbles: true}))")
        check("right-click menu is blocked", menu)
        await pg.mouse.down(button="right"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.exitPointerLock()"); await pg.wait_for_timeout(600)
        s = await pg.evaluate(STATE); check("losing the mouse releases every button", s["held"] == [], s["held"])
        t0 = await pg.evaluate("game.loop.tickCount"); await pg.wait_for_timeout(900); t1 = await pg.evaluate("game.loop.tickCount")
        check("losing the mouse pauses the game", t0 == t1 and await pg.is_visible("text=Paused"), t1 - t0)
        # Chrome refuses capture for about a second after Esc. Clicking through that must never attack.
        await seen(pg)
        for _ in range(8):
            await pg.mouse.click(640, 360); await pg.wait_for_timeout(300)
            if (await pg.evaluate(STATE))["locked"]: break
        await pg.wait_for_timeout(500)
        s = await pg.evaluate(STATE); a = await seen(pg)
        check("re-capturing after Esc never attacks, and aim is released", s["locked"] and not s["free"] and a == [] and not s["aiming"], a)

        # Back to the tall wall: the hero must not cover the crosshair (camera stays out at the shoulder).
        side = "() => { const g = game, c = g.cam.camera.position, p = g.hero.position; return { side: c.x - p.x, z: c.z }; }"
        await pg.mouse.down(button="right")
        for gap in (0.5, 1.1, 2.0):
            await pg.evaluate("(z) => { game.hero.controller.setPosition(new game.hero.position.constructor(0, 1, z)); game.cam.yaw = 0; game.cam.pitch = 0.1 }", -15.5 + gap)
            await pg.wait_for_timeout(1500)
            w = await pg.evaluate(side)
            check(f"aim {gap} m from a wall: view clear, camera not in wall", w["side"] > 0.55 and w["z"] > -15.4, {k: round(v, 2) for k, v in w.items()})
            await pg.evaluate("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/wall_{gap}.png")
        await pg.mouse.up(button="right")
        await pg.close()

        pg = await open_game(b, block_lock=True)
        s = await pg.evaluate(STATE)
        check("capture refused: fallback on, click didn't attack", s["free"] and await seen(pg) == [])
        y0 = s["yaw"]; await pg.mouse.move(800, 360, steps=6); await pg.wait_for_timeout(500)
        y1 = (await pg.evaluate(STATE))["yaw"]; check("fallback: moving looks, no button needed", y1 - y0 > 0.2, round(y1 - y0, 2))
        await pg.mouse.move(1270, 360, steps=6); await pg.wait_for_timeout(600)
        y2 = (await pg.evaluate(STATE))["yaw"]; await pg.wait_for_timeout(1500)
        y3 = (await pg.evaluate(STATE))["yaw"]; check("fallback: keeps turning at the edge", y3 - y2 > 0.1, round(y3 - y2, 2))
        await seen(pg); await pg.mouse.down(); await pg.mouse.up(); await pg.wait_for_timeout(600)
        a = await seen(pg); check("fallback: click attacks", a == ["lightAttack"], a)
        await b.close()
    sys.exit(1 if failures else 0)

asyncio.run(main())
