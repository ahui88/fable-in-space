# Browser test of the lifelike Head Office, the happy campus: it loads, the same walls stop you, key B brings today's look back, the
# story's parts come and go, the floor mirrors, and leaving puts the light back. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/campus-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.day.pace = 0; g.day.hour = 11; if (g.day.refresh) g.day.refresh(); g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true; g.fighter.isUnhurtable = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.2) { g.input.held.clear(); g.hero.placeAt(new V(1200 + x, y, z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; S.run(0.4); },
    at() { const f = g.hero.feet; return [+(f.x - 1200).toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)]; },
    walk(yaw, seconds) { g.cam.yaw = yaw; S.run(seconds, () => { g.cam.yaw = yaw; g.input.held.add('moveForward'); }); g.input.held.delete('moveForward'); S.run(0.3); return S.at(); },
    key(code) { dispatchEvent(new KeyboardEvent('keydown', { code })); S.run(0.05); dispatchEvent(new KeyboardEvent('keyup', { code })); S.run(0.1); },
    on: (n) => { const m = g.scene.getMeshByName(n); return !!m && m.isEnabled(); }, all: (n) => g.scene.meshes.filter((m) => m.name === n && m.isEnabled()).length,
    async fly(to) { g.director.jump(to); for (let i = 0; i < 900 && !(i > 60 && (to !== 'office' || g.campus.isShown)); i++) { S.run(0.05); await new Promise((r) => setTimeout(r, 60)); } } }; }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await (await b.new_context(viewport={"width": 640, "height": 360})).new_page(); pg.set_default_timeout(300000); errors = []
        pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "404" not in m.text and "GL Driver" not in m.text else None)
        ev = pg.evaluate
        await pg.goto(URL); await pg.wait_for_selector("text=New game"); await pg.click("text=New game"); await pg.keyboard.type("Ada"); await pg.click("text=Begin"); await pg.wait_for_function("window.game?.director")
        for _ in range(5): await pg.keyboard.press("Enter"); await pg.wait_for_timeout(800)
        await ev(HELPERS); town = await ev("(() => { S.run(0.5); const i = game.scene.imageProcessingConfiguration; return [i.exposure, i.contrast, game.scene.fogDensity]; })()")
        await ev("(async () => { game.director.jump('ship'); for (let i = 0; i < 1500 && !game.campus.isReady; i++) { S.run(0.05); await new Promise((r) => setTimeout(r, 60)); } })()"); r = await ev("game.campus.isReady"); check("fetched while you're on the ship", r is True, r)
        await ev("S.fly('office')")
        r = await ev("[game.campus.isShown, ...['hall','lot','board','floor','leaves','lit','towers','emptyChair'].map((n) => S.on('built campus ' + n)), S.on('memo')]"); check("the campus is there, all of it", all(r[:-1]), r)
        r = await ev("(() => { const P = game.director.place; const names = ['wren','barnaby','ottoline','hollis']; return names.map((n) => !!game.director.folk.get(n)); })()"); check("all four are at work", r == [True] * 4, r)
        r = await ev("(() => { S.put(0, -31, 0); return S.walk(0, 2.6); })()"); check("in through the front, and the desk stops you", abs(r[0]) < 0.6 and -19 < r[2] < -14.9, r)
        r = await ev("(() => { S.put(10, -24, 0); const a = S.walk(0, 1.4)[2]; S.put(20, 13, Math.PI / 2); const c = S.walk(Math.PI / 2, 1.5)[0]; S.put(-12, 18, 0); const d = S.walk(0, 1.5)[2]; return [a, c, d]; })()"); check("glass, drawers and the living wall are solid", r[0] < -20.4 and r[1] < 23.9 and r[2] < 21.8, r)
        r = await ev("(() => { S.put(4.5, 7.4, Math.PI / 2); const a = S.walk(Math.PI / 2, 2)[0]; S.put(-5, 2.6, -Math.PI / 2); const b = S.walk(-Math.PI / 2, 2)[0]; return [a, b]; })()"); check("so are Happiness Research and the memo table", r[0] < 12 and r[1] > -10.2, r)
        r = await ev("(() => { game.director.place.setGate(false); S.run(0.2); S.put(0, 20, 0); const a = S.walk(0, 1.5)[2]; game.director.place.setGate(true); S.run(0.5); S.put(0, 20, 0); const b = S.walk(0, 1.5)[2]; game.director.place.setGate(false); return [a, b]; })()"); check("the gate stops you until it opens", r[0] < 21.9 and r[1] > 23, r)
        r = await ev("""(() => { const P = game.director.place, out = {}; for (const e of ['close', 'chair', 'loop', 'nan']) { P.show(e, true); S.run(0.1); out[e] = ['close', 'chair', 'loop', 'nan'].filter((q) => S.on('built campus end ' + q)); P.show(e, false); } P.show('emptyChair', false); S.run(0.1); out.chairGone = !S.on('built campus emptyChair'); P.show('emptyChair', true); P.show('view', true); S.run(0.1); out.view = S.on('built campus view'); return out; })()"""); check("every ending has its own things, the chair can go, and the view hangs there once it's sold", r == {"close": ["close"], "chair": ["chair"], "loop": ["loop"], "nan": ["nan"], "chairGone": True, "view": True}, r)
        r = await ev("(() => { S.put(0, 5, 0); const t = game.scene.customRenderTargets, has = () => t.filter((x) => x.name === 'campus mirror').length; game.film.setGraphics('full'); S.run(0.2); const a = has(); game.film.setGraphics('light'); S.run(0.2); const b = has(); game.film.setGraphics('full'); S.run(0.2); return [a, b, has()]; })()"); check("the floor mirrors, except on Light graphics", r == [1, 0, 1], r)
        r = await ev("(() => { const a = game.scene.getLightByName('sun').intensity; S.put(0, -32, 0); S.run(0.3); return [a, game.scene.getLightByName('sun').intensity]; })()"); check("the sun only shines outside", r[1] > r[0] * 2, r)
        r = await ev("(() => { S.key('KeyB'); S.run(0.3); const a = [game.campus.isShown, S.on('built campus hall')]; S.key('KeyB'); S.run(0.3); return [a, game.campus.isShown]; })()"); check("B: today's look comes and goes", r == [[False, False], True], r)
        r = await ev("(() => { S.put(0, 30, 0); const t = performance.now(); S.run(4); return (performance.now() - t) / 240; })()"); check("cheap: under 5 ms of thinking per picture", r < 5, round(r, 2))
        await ev("S.fly('overtime')"); r = await ev("(() => { S.run(1); const i = game.scene.imageProcessingConfiguration; return [[i.exposure, i.contrast], S.on('built campus hall'), game.scene.customRenderTargets.some((x) => x.name === 'campus mirror')]; })()"); check("back in town everything is as it was", abs(r[0][0] - town[0]) < 0.06 and abs(r[0][1] - town[1]) < 0.06 and not r[1] and not r[2], [town, r])
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
