# Browser test of the playtest panel (?playtest): its own save, the good-and-evil slider, jumping around, the final boss, and phones.
# Usage: python3 scripts/playtest-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; window.S = () => g.director.story;
  window.RUN = (s) => { for (let i = 0; i < s * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } }; }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        ctx = await b.new_context(viewport={"width": 1280, "height": 720})
        errors = []
        async def page(c, query):
            pg = await c.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text else None)
            await pg.goto(URL + query); await pg.wait_for_selector("text=Settings", timeout=120000); return pg
        real = '{"version":1,"mine":true}'
        pg = await page(ctx, ""); ev = pg.evaluate
        check("ordinary players never see it", await ev("!document.getElementById('playtest-tab') && !game.playtest"))
        await ev("(s) => localStorage.setItem('fable-in-space.save', s)", real); await pg.close()

        pg = await page(ctx, "?playtest"); ev = pg.evaluate
        async def shot(name):
            await ev("RUN(0.2)"); await ev("game.scene.render()"); await ev("Promise.race([game.scene.whenReadyAsync(), new Promise((d) => setTimeout(d, 15000))])"); await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/playtest-{name}.png")
        await pg.click("text=Continue as Tester"); await pg.wait_for_function("window.game?.director && game.input.hasMouse", timeout=30000); await ev(HELPERS); await ev("RUN(1)")
        await shot("closed")
        await pg.keyboard.press("p"); check("P opens it and the game waits", await ev("game.playtest.isOpen && !game.input.hasMouse"))
        looks = {}
        for name, good in (("Wicked", -100), ("Good", 100), ("Neutral", 0)):
            await pg.click(f"#playtest button:text-is('{name}')"); await ev("RUN(0.1)"); looks[name] = await ev("[S().good, game.viewpoint.mood]"); await shot(name.lower())
        check("the three ends, at once", looks == {"Wicked": [-100, -1], "Good": [100, 1], "Neutral": [0, 0]}, looks)
        await pg.locator("#playtest input[type=range]").fill("-45"); half = await ev("[S().good, game.viewpoint.mood, document.querySelector('#playtest output').textContent]")
        check("the slider goes in between", half[0] == -45 and -1 < half[1] < -0.2 and half[2] == "-45, partly wicked", half)
        await pg.click("text=Neutral"); await pg.click("text=Like in the game"); await pg.click("#playtest button:text-is('Good')"); await ev("RUN(0.1)"); jolt = await ev("game.viewpoint.mood")
        await pg.click("text=Done"); await ev("RUN(8)"); later = await ev("game.viewpoint.mood"); await ev("RUN(70)"); end = await ev("game.viewpoint.mood")
        check("like in the game: a jolt, then a drift", 0 < jolt < 1 and 0 < later < 0.6 and end == 1, [jolt, later, end])
        for name, place in (("Your ship", "ship"), ("Casino", "casino"), ("Head Office", "office"), ("Mining town", "overtime")):
            await pg.keyboard.press("p"); await pg.click(f"#playtest button:text-is('{name}')"); at = await ev("game.places.here.id"); await pg.keyboard.press("Escape"); await ev("RUN(0.5)"); check(f"go to: {name}", at == place and await ev("!game.playtest.isOpen && game.world.enemies.filter((e) => e.kind !== 'dummy').length === 0"), at)
        await pg.keyboard.press("p"); await pg.check("[data-set=unhurtable]"); await pg.check("[data-set=fps]"); await pg.wait_for_timeout(700); check("frames per second", "per second" in await pg.text_content("#playtest-fps"))
        for n in range(2): # also again, in the middle of the fight
            await pg.click("text=Fight the final boss"); await ev("RUN(2)"); boss = await ev("game.world.headliner?.name"); check(f"the final boss, time {n + 1}", boss == "The Chair" and await ev("game.world.isFighting && !game.playtest.isOpen"), boss)
            if n == 0: await shot("boss"); await pg.keyboard.press("p")
        hurt = await ev("game.fighter.hurt(5000, game.hero.feet.add(game.hero.feet), game.hero.feet)"); check("can't be hurt", await ev("game.fighter.health.fraction === 1 && !game.fighter.isDown"), hurt)
        await pg.keyboard.press("p"); await pg.uncheck("[data-set=unhurtable]"); await pg.click("text=Your ship"); await pg.keyboard.press("p"); await ev("RUN(1)"); check("leaving a fight ends it", await ev("!game.world.isFighting && game.places.here.id === 'ship'"))
        await ev("game.hero.feet; game.fighter.safeLeft = 0; game.fighter.hurt(20, game.hero.feet.scale(2), game.hero.feet)"); check("can be hurt again", await ev("game.fighter.health.fraction < 1"))
        await pg.keyboard.press("p"); await pg.click("text=Done")
        check("the real save isn't touched", await ev("localStorage.getItem('fable-in-space.save')") == real and "Tester" in (await ev("localStorage.getItem('fable-in-space.playtest')") or ""))
        await pg.close()

        for name, size in (("phone", (390, 780)), ("phone-wide", (780, 360))):
            c = await b.new_context(viewport={"width": size[0], "height": size[1]}, has_touch=True, is_mobile=True)
            pg = await page(c, "?playtest"); ev = pg.evaluate
            await pg.tap("text=Continue as Tester"); await pg.wait_for_function("window.game?.director && game.input.hasMouse", timeout=30000); await ev(HELPERS); await ev("RUN(1)"); await shot(name + "-closed")
            await pg.tap("#playtest-tab"); await pg.tap("#playtest button:text-is('Wicked')"); await shot(name); check(f"{name}: works with a finger", await ev("game.viewpoint.mood === -1 && document.documentElement.scrollWidth <= innerWidth"))
            await pg.tap("text=Done"); await ev("RUN(0.2)"); check(f"{name}: playing goes on", await ev("game.input.hasMouse")); await c.close()
        check("no errors", not errors, errors[:3])
        print("all passed" if failures == 0 else f"{failures} failed"); await b.close()
asyncio.run(main()); sys.exit(failures > 0)
