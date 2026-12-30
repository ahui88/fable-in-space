# Browser test of The Last Straw: walking in and out, what's solid, the doors, Gus behind the bar, both looks. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/saloon-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.4) { g.input.held.clear(); g.hero.placeAt(new V(-9 + x, y, -2 + z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; S.run(0.5); },
    at() { const f = g.hero.feet; return [+(f.x + 9).toFixed(2), +f.y.toFixed(2), +(f.z + 2).toFixed(2)]; },
    walk(yaw, seconds, each) { g.cam.yaw = yaw; g.input.held.add('moveForward'); S.run(seconds, () => { g.cam.yaw = yaw; g.input.held.add('moveForward'); each?.(); }); g.input.held.delete('moveForward'); S.run(0.3); return S.at(); },
    key(code) { dispatchEvent(new KeyboardEvent('keydown', { code })); S.run(0.05); dispatchEvent(new KeyboardEvent('keyup', { code })); } }; }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await (await b.new_context(viewport={"width": 640, "height": 360})).new_page()
        pg.set_default_timeout(240000)
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "404" not in m.text and "GL Driver" not in m.text else None)
        ev = pg.evaluate
        await pg.goto(URL); await pg.wait_for_selector("text=New game"); await pg.click("text=New game"); await pg.keyboard.type("Ada"); await pg.click("text=Begin")
        await pg.wait_for_function("window.game?.director && game.input.hasMouse")
        for _ in range(5): await pg.keyboard.press("Enter"); await pg.wait_for_timeout(800)
        # Without a graphics card, drawing would take all the time that loading needs. So don't draw, just let the game go on
        await ev("""async () => { const g = game, h = () => g.houses[0]; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
          for (let i = 0; i < 1500 && !(h()?.isShown && h().patrons.every((p) => p.figure.real.isReady) && g.hero.model.real.isReady); i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); await new Promise((r) => setTimeout(r, 300)); } }"""); await ev(HELPERS)
        W = "-Math.PI / 2"
        r = await ev(f"S.put(4.5, 0, {W}); S.walk({W}, 1.1)"); check("up onto the porch without a jump, and in through the doors", r[0] < -0.5 and abs(r[1] - 0.16) < 0.06, r)
        r = await ev("(() => { S.put(3, 0, -Math.PI/2); let most = 0; const d = game.scene.getMeshByName('built saloon doorL'); S.walk(-Math.PI/2, 1.2, () => { most = Math.max(most, Math.abs(d.rotation.y)); }); S.run(5); return [most, d.rotation.y]; })()"); check("the doors swing open and come to rest", r[0] > 0.9 and abs(r[1]) < 0.03, r)
        r = await ev(f"S.put(-3, 0, {W}); S.walk({W}, 2.5)"); check("the bar stops you", -6.4 < r[0] < -5.7, r)
        r = await ev("(() => { S.put(-6, -0.55, -Math.PI/2); return [game.director.usable()?.words, game.director.folk.get('gus').at.x + 9]; })()"); check("you can talk to Gus across the bar", r[0] == "Talk to Gus" and r[1] < -7.4, r)
        r = await ev("(() => { S.put(-5.6, 2.95, -Math.PI/2); S.walk(-Math.PI/2, 0.55); return S.walk(Math.PI, 1.0); })()"); check("you can walk around behind it", r[0] < -7 and r[2] < 2.2, r)
        out = []
        for i in range(12):
            r = await ev(f"(() => {{ S.put(-4.2, 0, 0); let far = 0; for (let k = 0; k < 6; k++) {{ S.walk({i} * 0.524 + k * 1.9, 0.9); }} return S.at(); }})()"); out.append(r)
        inside = [o for o in out if -9.1 < o[0] < 0 and abs(o[2]) < 5.3]; ok = all((-9.1 < o[0] < 0 and abs(o[2]) < 5.3) or o[0] >= 0 for o in out) and all(-0.2 < o[1] < 1.7 for o in out)
        check("no way through walls or floor, wherever you run", ok, out)
        r = await ev("(() => { S.put(-4.2, -1, 0); const c = game.scene.activeCamera.position; let bad = 0, n = 0; for (let i = 0; i < 24; i++) { game.cam.yaw = i * 0.262; game.cam.pitch = [0.5, 0.1, -0.2][i % 3]; S.run(0.1); n++; const [x, y, z] = [c.x + 9, c.y, c.z + 2]; if (x > -0.1 || x < -9.1 || Math.abs(z) > 5.2 || y > 4.6 || y < 0.1) bad++; } return [bad, n]; })()"); check("the camera stays in the room", r[0] == 0, r)
        r = await ev("(() => { S.put(-2.5, 0, Math.PI/2); return S.walk(Math.PI/2, 1.6); })()"); check("and out again, down to the street", r[0] > 2.2 and r[1] < 0.1, r)
        r = await ev("(() => { S.put(-4, 0, 0); S.key('KeyB'); S.run(0.3); const a = game.houses[0].isShown; S.put(6, 0, 0); S.run(0.3); const b = game.houses[0].isShown, x = game.director.folk.get('gus').at.x; S.walk(-Math.PI/2, 2.2); const w = S.at(); S.put(6, 0, 0); S.key('KeyB'); S.run(0.5); return [a, b, x, w[0], game.houses[0].isShown, game.director.folk.get('gus').at.x]; })()"); check("today's look: the house changes only once you're out, and Gus with it", r[0] and not r[1] and r[2] == -6.9 and r[3] > -0.2 and r[4] and r[5] < -16, r)
        r = await ev("(() => { const l = game.scene.getLightByName('skyLight'); S.put(6, 0, 0); S.run(0.2); const a = l.excludedMeshes.length; for (let i = 0; i < 5; i++) { S.put(-4, 0, 0); S.put(6, 0, 0); } return [a, l.excludedMeshes.length]; })()"); check("coming and going leaves nothing behind", r[0] == r[1], r)
        r = await ev("(() => { const t = performance.now(); S.put(-4, 0, 0); S.run(4); return (performance.now() - t) / 270; })()"); check("cheap: under 4 ms of thinking per picture", r < 4, round(r, 2))
        r = await ev("(() => { S.put(-4, 0, 0); game.director.jump('ship'); S.run(1); const a = game.houses[0].isShown; game.director.jump('overtime'); S.run(1); return [a, game.houses[0].isShown]; })()"); check("away on the ship and back", not r[0] and r[1], r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
