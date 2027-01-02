# Browser test for the touch controls. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/touch-test.py <game URL> <screenshot folder>
# Same needs as smoke-test.py. Uses real touch events, several fingers at once. Exits 1 if a check fails.
import asyncio, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
STATE = """() => { const g = game, p = g.hero.feet; return { x: p.x, y: p.y, z: p.z, yaw: g.cam.yaw, pitch: g.cam.pitch, aim: g.hero.isAiming, sprint: g.hero.isSprinting, speed: g.hero.speed,
  playing: g.input.hasMouse, held: [...g.input.held], menu: g.menu.isOpen, seen: Object.keys(window.seen ?? {}) }; }"""
failures = 0

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print(("PASS " if ok else "FAIL ") + name, detail, flush=True)

class Fingers:
    """Several fingers at once, which Playwright itself can't do."""
    def __init__(self, cdp):
        self.cdp, self.on = cdp, {}
    async def send(self, kind):
        await self.cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in self.on.items()]})
    async def down(self, i, x, y):
        self.on[i] = (x, y); await self.send("touchStart")
    async def move(self, i, x, y, steps=4):
        x0, y0 = self.on[i]
        for k in range(1, steps + 1):
            self.on[i] = (x0 + (x - x0) * k / steps, y0 + (y - y0) * k / steps); await self.send("touchMove")
    async def up(self, i):
        del self.on[i]; await self.send("touchMove" if self.on else "touchEnd") # a finger missing from the list is a finger lifted

async def phone(p, browser, name, w, h):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = await ctx.new_page()
    page.on("pageerror", lambda e: check(f"{name}: no page errors", False, str(e)))
    await page.goto(URL + "?range")
    await page.wait_for_selector("text=Tap to play", timeout=90000)
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-start.png")
    await page.evaluate("""() => { window.seen = {}; window.START = game.hero.feet.clone(); const g = game, old = g.hero.onCombatIntent; g.hero.onCombatIntent = (i) => { old(i); const f = g.fighter;
        if (i.lightAttack) seen.light = 1; if (i.firing) seen.firing = 1; if (g.world.wells.length) seen.well = 1; if (f.dodge.isRolling) seen.dodge = 1; if (f.parry.isBusy) seen.parry = 1; if (f.blade.isBusy && f.blade.isHeavy) seen.heavy = 1; if (g.hero.state === 'airborne') seen.jump = 1; }; }""")
    state = lambda: page.evaluate(STATE)
    f = Fingers(await ctx.new_cdp_session(page))
    async def spot(id):
        r = await page.evaluate("(id) => { const r = document.querySelector(`#touch [data-id=${id}]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", id)
        return r
    async def tap(id, ms=80):
        await f.down(9, *(await spot(id))); await page.wait_for_timeout(ms); await f.up(9); await page.wait_for_timeout(250)

    await f.down(1, w * 0.7, h * 0.4); await f.up(1); await page.wait_for_timeout(700)
    s = await state()
    check(f"{name}: a tap starts the game, and does nothing else", s["playing"] and not s["seen"], s["seen"])

    boxes = await page.evaluate("""() => [...document.querySelectorAll('#touch button')].filter((b) => b.offsetParent !== null).map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.id, r.left, r.top, r.right, r.bottom]; })""")
    inside = all(l >= 0 and t >= 0 and r <= w and b <= h for _, l, t, r, b in boxes)
    apart = [(a[0], b[0]) for i, a in enumerate(boxes) for b in boxes[i + 1:] if a[1] < b[3] and b[1] < a[3] and a[2] < b[4] and b[2] < a[4]
             and ((a[1] + a[3] - b[1] - b[3]) ** 2 + (a[2] + a[4] - b[2] - b[4]) ** 2) ** 0.5 < (a[3] - a[1] + b[3] - b[1]) - 1]
    small = [b[0] for b in boxes if min(b[3] - b[1], b[4] - b[2]) < 40]
    check(f"{name}: every button is on screen, apart and big enough", inside and not apart and not small, [inside, apart, small])

    # Left thumb walks while the right thumb looks around
    a = await state()
    await f.down(1, 100, h - 100); await f.move(1, 100, h - 148); await page.wait_for_timeout(500)
    await f.down(2, w * 0.75, h * 0.35); await f.move(2, w * 0.75 + 60, h * 0.35 + 20); await page.wait_for_timeout(300)
    b = await state()
    check(f"{name}: walk with one thumb, look with the other", b["z"] > a["z"] + 0.5 and b["yaw"] > a["yaw"] + 0.1 and b["pitch"] > a["pitch"] and not b["sprint"], [round(b["z"] - a["z"], 1), round(b["yaw"] - a["yaw"], 2)])
    await f.up(2); await f.move(1, 100, h - 185); await page.wait_for_timeout(700)
    s = await state()
    check(f"{name}: past the edge of the stick he sprints", s["sprint"], round(s["speed"], 1))
    await f.up(1); await page.wait_for_timeout(700)
    s = await state()
    check(f"{name}: letting go stops him", s["speed"] < 0.5 and not s["held"], s["held"])

    # Buttons
    await tap("attack"); await page.wait_for_timeout(500)
    await tap("jump"); await page.wait_for_timeout(1200)
    await tap("dodge"); await page.wait_for_timeout(700)
    await tap("parry"); await page.wait_for_timeout(900)
    await tap("power1"); await page.wait_for_timeout(400)
    says = await page.evaluate("['attack', 'power1'].map((x) => document.querySelector(`#touch [data-id=${x}]`).textContent)")
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-cast.png")
    check(f"{name}: WELL arms it, and the big button says CAST", says == ["CAST", "PUT AWAY"], says)
    await tap("attack"); await page.wait_for_timeout(900)
    await tap("power2"); await page.wait_for_timeout(400)
    check(f"{name}: INTERNS calls two of them", await page.evaluate("game.world.interns.crew.length") == 2)
    check(f"{name}: the round key symbols of the computer version stay hidden", await page.evaluate("[...document.querySelectorAll('#hud .power')].every((e) => getComputedStyle(e).display === 'none')"))
    boxes = await page.evaluate("[...document.querySelectorAll('#touch .fight button')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.id, r.x + r.width / 2, r.y + r.height / 2, r.width / 2]; })")
    close = [(p[0], q[0]) for i, p in enumerate(boxes) for q in boxes[i + 1:] if ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2) ** 0.5 < p[3] + q[3] - 1]
    check(f"{name}: no two fight buttons overlap, and all are on the screen", not close and all(0 <= b[1] - b[3] and b[1] + b[3] <= w for b in boxes), [close, len(boxes)])
    await tap("attack", 1500); await page.wait_for_timeout(800)
    s = await state()
    check(f"{name}: blade, heavy, jump, dodge, parry and Gravity Well", {"light", "heavy", "jump", "dodge", "parry", "well"} <= set(s["seen"]) and "firing" not in s["seen"], s["seen"])
    await tap("aim")
    a = await state()
    x, y = await spot("attack")
    await f.down(3, x, y); await f.move(3, x - 50, y - 10); await page.wait_for_timeout(500)
    b = await state()
    check(f"{name}: tap AIM, then hold FIRE and drag to turn", a["aim"] and "firing" in b["seen"] and b["yaw"] < a["yaw"] - 0.05, round(b["yaw"] - a["yaw"], 2))
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-aim.png")
    await f.up(3); await tap("aim")
    check(f"{name}: AIM again lowers the gun", not (await state())["aim"])

    # Wave, aim help, menu, pause
    await page.evaluate("game.fighter.health.refill(), game.fighter.xp.earn('will', 200)")
    await tap("interact")
    fighting = await page.evaluate("game.world.isFighting")
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-wave.png")
    await page.evaluate("""() => { const g = game; g.world.clearWave(); g.hero.placeAt(window.START, g.cam.yaw); const p = window.START, y = g.cam.yaw - 0.5; const e = g.world.spawn('rusher', p.clone().set(p.x + Math.sin(y) * 7, 0, p.z + Math.cos(y) * 7)); e.brain.tick = () => 'stay'; window.E = e; }""")
    await page.wait_for_timeout(300)
    await tap("aim"); await page.wait_for_timeout(500)
    # How far off he aims, in degrees. (Not "is the line free": a post of the test range may stand in between.)
    off = await page.evaluate("(() => { const to = window.E.center.subtract(game.cam.camera.position).normalize(), l = game.cam.lookDirection; return Math.acos(Math.min(1, to.x * l.x + to.y * l.y + to.z * l.z)) * 180 / Math.PI; })()")
    on = off < 3
    check(f"{name}: starting a wave; AIM turns to the nearest enemy", fighting and on, [fighting, round(off, 1)])
    await tap("aim"); await page.evaluate("""() => { const g = game; g.world.clearWave(); g.fighter.cooldowns.clear(); g.hero.placeAt(g.hero.feet.clone().set(0, 0.5, 0), 0); g.cam.jump(0); const p = g.hero.feet.clone().set(0, 0, 0), y = 0.3; window.E = g.world.spawn('rusher', p.clone().set(p.x + Math.sin(y) * 10, 0, p.z + Math.cos(y) * 10)); E.brain.tick = () => 'stay'; }""")
    await page.wait_for_timeout(900); await tap("power1"); await page.wait_for_timeout(1500) # out in the open
    miss = await page.evaluate("(() => { const s = game.world.wellSpot(game.hero.feet), e = E.position; return Math.hypot(s.x - e.x, s.z - e.z); })()")
    check(f"{name}: WELL turns to a robot 10 m away, it reaches 12", miss < 0.5, round(miss, 1))
    await page.evaluate("game.fighter.putAway(), game.world.clearWave()")
    await tap("upgrades")
    opened = (await state())["menu"]
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-menu.png")
    await page.tap("#upgrades article.affordable button"); await page.tap("text=Back to the fight"); await page.wait_for_timeout(300)
    s = await state()
    owned = await page.evaluate("game.fighter.upgrades.has('bigWell')")
    check(f"{name}: the upgrade menu opens, buys and closes", opened and owned and not s["menu"] and s["playing"], [opened, owned])
    await f.down(1, 100, h - 100); await f.move(1, 100, h - 148)
    await page.evaluate("Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    await page.wait_for_timeout(400)
    a = await state(); await page.wait_for_timeout(300); b = await state()
    await f.up(1); await page.wait_for_timeout(200)
    c = await state()
    check(f"{name}: switching apps pauses, and a tap continues", not a["playing"] and a["z"] == b["z"] and not a["held"] and c["playing"] and c["speed"] < 4, [a["playing"], c["playing"]])
    await tap("pause")
    paused = not (await state())["playing"]
    await f.down(1, w * 0.6, h * 0.4); await f.up(1); await page.wait_for_timeout(300)
    check(f"{name}: the pause button", paused and (await state())["playing"])
    zoom = await page.evaluate("[visualViewport.scale, document.documentElement.scrollWidth, scrollY]")
    check(f"{name}: the page itself never zooms or scrolls", zoom[0] == 1 and zoom[1] <= w and zoom[2] == 0, zoom)
    await ctx.close()

async def story(p, browser, name, w, h):
    """The quest on a phone: title, cards, talking, answering, emotes. All with taps."""
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = await ctx.new_page()
    page.on("pageerror", lambda e: check(f"{name}: no page errors", False, str(e)))
    await page.goto(URL); await page.wait_for_selector("text=New game", timeout=90000); await page.wait_for_timeout(800)
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-title.png")
    fits = await page.evaluate("[...document.querySelectorAll('#title button')].every((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })")
    await page.tap("text=New game"); await page.fill("#hero-name", "Tap"); await page.tap("text=Begin")
    await page.wait_for_function("window.game?.director", timeout=20000); await page.wait_for_timeout(1500)
    for _ in range(12):
        if not await page.evaluate("game.director.isBusyTalking"): break
        await page.touchscreen.tap(w / 2, h / 2); await page.wait_for_timeout(1200)
    check(f"{name}: title fits, and taps go through the cards", fits and await page.evaluate("!game.director.isBusyTalking && game.input.hasMouse"), fits)
    await page.evaluate("() => { const p = game.director.folk.get('pip').at, V = game.hero.feet.constructor; game.hero.placeAt(new V(p.x - 2, 1.2, p.z), Math.PI / 2); game.cam.yaw = Math.PI / 2; }"); await page.wait_for_timeout(1500)
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-town.png")
    button = await page.evaluate("(() => { const r = document.querySelector('#touch [data-id=interact]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; })()")
    await page.touchscreen.tap(button[0], button[1]); await page.wait_for_timeout(1500)
    opened = await page.evaluate("game.director.box.isOpen")
    await page.tap("#talk .words"); await page.wait_for_timeout(600)
    await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-talk.png")
    r = await page.evaluate("(() => { const a = document.querySelector('#talk').getBoundingClientRect(); return [a.left >= 0, a.right <= innerWidth, a.top > 0, a.bottom <= innerHeight, getComputedStyle(document.querySelector('#touch .fight')).visibility]; })()")
    await page.tap("#talk .answers button >> nth=1"); await page.wait_for_timeout(600)
    words = await page.evaluate("document.querySelector('#talk p').textContent")
    check(f"{name}: TALK opens the box, it fits, and a tap answers", opened and r == [True, True, True, True, "hidden"] and "morale solution" in words, [opened, r, words[:30]])
    for _ in range(30):
        if not await page.evaluate("game.director.box.isOpen"): break
        if await page.evaluate("document.querySelectorAll('#talk .answers button').length > 0 && getComputedStyle(document.querySelector('#talk .answers')).visibility === 'visible'"): await page.tap("#talk .answers button >> nth=0")
        else: await page.tap("#talk .words")
        await page.wait_for_timeout(450)
    check(f"{name}: the quest moves on", await page.evaluate("game.director.story.stage") == "listen" and await page.evaluate("game.input.hasMouse"))
    async def tap(id):
        b = await page.evaluate("(id) => { const r = document.querySelector(`#touch [data-id=${id}]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.left, r.right]; }", id)
        await page.touchscreen.tap(b[0], b[1]); await page.wait_for_timeout(700); return b
    await page.wait_for_timeout(500); await tap("emotes"); await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-emotes.png"); b = await tap("emote2"); await page.wait_for_timeout(600); said = await page.evaluate("game.storyHud.bubbles.size > 0") # whoever is near
    await tap("upgrades"); await page.tap("#upgrades [data-do=mirror]"); await page.wait_for_timeout(1500); await page.screenshot(timeout=240000, path=f"{OUT}/touch-{name}-mirror.png")
    ok = await page.evaluate("(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const a = r('#mirror .panel'), t = r('#mirror .turns'); return [game.mirror.isOpen, a.right <= innerWidth && a.bottom <= innerHeight + 1, t.left >= 0 && t.bottom <= innerHeight && (t.right <= a.left || t.bottom <= a.top)]; })()")
    await page.tap("#mirror [data-do=close]"); await page.wait_for_timeout(500)
    check(f"{name}: the mirror fits and closes", ok == [True, True, True] and await page.evaluate("game.input.hasMouse"), ok)
    check(f"{name}: emotes", b[2] >= 0 and said, b)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        await story(p, b, "story-sideways", 844, 390)
        await story(p, b, "story-upright", 390, 844)
        if "story" in sys.argv: sys.exit(1 if failures else 0)
        await phone(p, b, "sideways", 844, 390)
        await phone(p, b, "upright", 390, 844)
        await phone(p, b, "small", 667, 375)
        page = await b.new_page(viewport={"width": 1280, "height": 720})
        await page.goto(URL + "?range"); await page.wait_for_selector("text=Click to play", timeout=60000)
        check("on a desktop nothing of this shows", await page.evaluate("getComputedStyle(document.getElementById('touch')).display === 'none' && !game.input.isTouch"))
        await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
