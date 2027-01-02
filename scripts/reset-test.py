# Browser test: the graphics card resets while you play (a laptop waking up, a driver update, a phone short of memory).
# The browser's graphics process is really crashed here: a polite WEBGL_lose_context leaves painted canvases
# alone, so it never shows the black signs and clothes this test is for.
# Every place is photographed, then comes the crash, then every place is photographed again.
# Usage: python3 scripts/reset-test.py <game URL> <screenshot folder>
import asyncio, io, json, sys
from PIL import Image, ImageChops
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
PLACES = ["overtime", "ship", "casino", "office", "painted"]
failures = 0
SETUP = """() => { const g = game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
  window.run = (n) => { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } };
  window.still = () => { const d = g.engine.getDeltaTime; g.engine.getDeltaTime = () => 0.001; g.scene.render(); g.engine.getDeltaTime = d; };
  const css = document.createElement('style'); css.textContent = 'body > *:not(canvas) { display: none !important }'; document.head.append(css); }"""
# The pictures the game paints itself: which of their originals are empty?
EMPTY = """() => { const all = game.scene.textures.filter((t) => t.getClassName() === 'DynamicTexture'), pen = Object.assign(document.createElement('canvas'), { width: 16, height: 16 }).getContext('2d', { willReadFrequently: true });
  return { of: all.length, empty: all.filter((t) => { pen.clearRect(0, 0, 16, 16); pen.drawImage(t.getContext().canvas, 0, 0, 16, 16); return !pen.getImageData(0, 0, 16, 16).data.some((v) => v); }).map((t) => t.name) }; }"""
# The ship's own mirrors come from files, and are fetched again. How bright is what they reflect? (0: nothing)
MIRRORS = """async () => { await game.director.ready; await new Promise((r) => setTimeout(r, 4000)); const all = game.scene.textures.filter((t) => t.getClassName() === 'HDRCubeTexture'), sums = [];
  for (const t of all) { const px = await t.readPixels(0, 0); let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i]; sums.push(sum > 0); }
  return { of: all.length, lit: sums.filter(Boolean).length }; }"""
# Pictures that still belong to the card as it was before the reset
STALE = """() => { const gl = game.engine._gl, held = (t) => t?._texture?._hardwareTexture?.underlyingResource;
  const all = new Set([...game.scene.textures, ...game.scene.materials.flatMap((m) => m.getActiveTextures()), game.scene.environmentTexture]);
  return [...all].filter((t) => held(t) && !gl.isTexture(held(t))).map((t) => t.name || t.getClassName()); }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)

def gone_dark(a, b):
    """How much of the picture was clearly lit before and is black now, in percent."""
    a, b = (Image.open(io.BytesIO(x)).convert("L") for x in (a, b))
    lit, black = a.point(lambda v: 255 * (v > 45)), b.point(lambda v: 255 * (v < 12))
    return round(100 * ImageChops.multiply(lit, black).histogram()[255] / (a.width * a.height), 2)

async def crash(b, pg):
    await pg.evaluate("window.back = new Promise((r) => game.engine.onContextRestoredObservable.addOnce(() => r(true))); 0")
    cdp = await b.new_browser_cdp_session()
    task = asyncio.ensure_future(cdp.send("Browser.crashGpuProcess")) # nobody is left to answer this
    task.add_done_callback(lambda t: t.cancelled() or t.exception())
    ok = await pg.evaluate("Promise.race([back, new Promise((r) => setTimeout(() => r(false), 30000))])")
    await pg.wait_for_timeout(3000) # pictures from files come back one by one
    return ok

async def main():
    async with async_playwright() as p:
        for where in ["game", "range"]:
            b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS) # a fresh one: browsers give up after several crashes
            pg = await b.new_page(viewport={"width": 960, "height": 540}); pg.set_default_timeout(120000)
            errors, gl = [], []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: gl.append(m.text) if "INVALID" in m.text else None)
            async def photo(name):
                for _ in range(4): await pg.evaluate("still()"); await pg.wait_for_timeout(300)
                await pg.evaluate("still()"); return await pg.screenshot(timeout=240000, path=f"{OUT}/reset-{name}.png")
            async def tour(when):
                if where == "range":
                    await pg.evaluate("run(0.5)"); return {"range": await photo(f"range-{when}")}
                shots = {}
                for place in PLACES:
                    await pg.evaluate("(id) => { const d = game.director; d.arrive(id); return Promise.resolve(d.ready).then(() => run(0.5)); }", place)
                    shots[place] = await photo(f"{place}-{when}")
                return shots
            if where == "game":
                await pg.goto(URL); await pg.wait_for_selector("text=Settings"); await pg.click("text=New game"); await pg.click("text=Begin")
                await pg.wait_for_function("window.game?.director && game.input.hasMouse")
                for _ in range(4): await pg.wait_for_timeout(420); await pg.keyboard.press("Enter")
                await pg.evaluate("game.director.quiet = true")
            else:
                await pg.goto(URL + "?range"); await pg.wait_for_function("window.game?.fighter", timeout=120000); await pg.wait_for_timeout(4000)
            await pg.evaluate(SETUP)
            before = await tour("before"); full = await pg.evaluate(EMPTY); shiny = await pg.evaluate(MIRRORS) if where == "game" else None
            check(f"{where}: every painted picture has something on it", full["of"] > 2 and set(full["empty"]) <= {"signature", "intern tag 0", "intern tag 1", "customer rating"}, full) # nobody has rated you yet, and you sign the painting last
            gl.clear(); check(f"{where}: the graphics crash, and come back", await crash(b, pg))
            empty, stale = await pg.evaluate(EMPTY), await pg.evaluate(STALE)
            check(f"{where}: painted pictures survive it (signs, clothes, screens)", empty["of"] >= full["of"] and empty["empty"] == full["empty"], empty)
            check(f"{where}: no picture is left on the old card", not stale, stale)
            after = await tour("after")
            for place in before:
                dark = gone_dark(before[place], after[place]); check(f"{where}: nothing turned black in: {place}", dark < 0.5, f"{dark}%")
            if shiny: now = await pg.evaluate(MIRRORS); check("game: the ship's mirrors reflect the same as before", shiny["of"] == now["of"] == now["lit"] > 0, [shiny, now])
            check(f"{where}: the graphics card has no complaints", not gl, [len(gl), *gl[:2]])
            check(f"{where}: no page errors", not errors, errors[:4])
            await b.close()
    print(f"{failures} failed" if failures else "all passed")
    sys.exit(1 if failures else 0)

asyncio.run(main())
