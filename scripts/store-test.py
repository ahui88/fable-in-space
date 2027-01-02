# Browser test of the Company Store: walking in and out, what's solid, the doors, Nessa, the tuxedo, both looks. All in the store's own meters and directions. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/store-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.4) { g.input.held.clear(); g.hero.placeAt(new V(9 - x, y, -10.5 - z), yaw + Math.PI); g.cam.yaw = yaw + Math.PI; g.cam.hasPivot = false; S.run(0.5); },
    at() { const f = g.hero.feet; return [+(9 - f.x).toFixed(2), +f.y.toFixed(2), +(-10.5 - f.z).toFixed(2)]; },
    walk(yaw, seconds, each) { yaw += Math.PI; g.cam.yaw = yaw; g.input.held.add('moveForward'); S.run(seconds, () => { g.cam.yaw = yaw; g.input.held.add('moveForward'); each?.(); }); g.input.held.delete('moveForward'); S.run(0.3); return S.at(); },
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
        await ev("""async () => { const g = game, h = () => g.houses[2]; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
          for (let i = 0; i < 1500 && !(h()?.isShown && h().patrons.every((p) => p.figure.real.isReady) && g.hero.model.real.isReady); i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); await new Promise((r) => setTimeout(r, 300)); } }"""); await ev(HELPERS)
        W = "-Math.PI / 2"
        r = await ev(f"S.put(5, 0, {W}); S.walk({W}, 1.3)"); check("up onto the boardwalk without a jump, and in through the doors", r[0] < -0.5 and abs(r[1] - 0.16) < 0.06, r)
        r = await ev("(() => { S.put(5, 0, -Math.PI/2); S.run(3); const m = (n) => game.scene.getMeshByName('built store ' + n), p = ['doorL', 'glassL', 'doorR', 'glassR'].map(m); const at = () => p.map((d) => +d.rotation.y.toFixed(2)); const shut = at(); S.put(1.2, 0, -Math.PI/2); let most = 0; S.walk(-Math.PI/2, 0.5, () => { most = Math.max(most, Math.abs(p[0].rotation.y)); }); const open = at(); S.walk(-Math.PI/2, 1); S.run(8); return [shut, +most.toFixed(2), open, at()]; })()")
        check("the doors swing open, glass and all, and close again", all(abs(v) < 0.02 for v in r[0] + r[3]) and r[1] > 0.9 and r[2][0] == r[2][1] and r[2][2] == r[2][3], r)
        r = await ev(f"S.put(-3.6, -0.4, {W}); S.walk({W}, 2)"); check("the counter stops you", -5.8 < r[0] < -5, r)
        r = await ev("(() => { S.put(-5.4, -0.45, -Math.PI/2); return [game.director.usable()?.words, 9 - game.director.folk.get('nessa').at.x]; })()"); check("you can talk to Nessa across it", "Nessa" in (r[0] or "") and r[1] < -7, r)
        r = await ev("(() => { S.put(-5.0, 1.9, -Math.PI/2); S.walk(-Math.PI/2, 0.6); return S.walk(Math.PI, 0.7); })()"); check("you can walk around behind it", r[0] < -6.5 and r[2] < 1.4, r)
        r = await ev("(() => { S.put(-0.7, -1.2, -Math.PI/2); const a = S.walk(-2.2, 0.35); S.put(-4.9, -3.6, Math.PI/2); const b = S.walk(Math.PI/2, 0.7); return [a, b]; })()"); check("there's room between the shelf and the axes", r[1][0] > -2.8, r)
        out = []
        for i in range(12): out.append(await ev(f"(() => {{ S.put(-4.6, 0.2, 0); for (let k = 0; k < 6; k++) S.walk({i} * 0.524 + k * 1.9, 0.9); return S.at(); }})()"))
        ok = all((-8.7 < o[0] < 0 and abs(o[2]) < 4.9) or o[0] >= 0 for o in out) and all(-0.2 < o[1] < 1.7 for o in out); check("no way through walls or floor, wherever you run", ok, out)
        r = await ev("(() => { S.put(-4.6, 0.3, 0); const c = game.scene.activeCamera.position; let bad = 0, n = 0; for (let i = 0; i < 24; i++) { game.cam.yaw = i * 0.262; game.cam.pitch = [0.5, 0.1, -0.2][i % 3]; S.run(0.1); n++; const [x, y, z] = [9 - c.x, c.y, -10.5 - c.z]; if (x > -0.05 || x < -8.7 || Math.abs(z) > 4.8 || y > 3.55 || y < 0.1) { bad++; S.bad = [i, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2)]; } } return [bad, n, S.bad]; })()"); check("the camera stays in the room", r[0] == 0, r)
        r = await ev("(() => { const s = game.scene.getMeshByName('built store suit'), off = () => { const h = game.hero.feet, w = Math.atan2(-((-10.5 - h.z) - 3.1), (9 - h.x) + 0.95); return +Math.abs(Math.atan2(Math.sin(w - s.rotation.y), Math.cos(w - s.rotation.y))).toFixed(2); }; S.put(-4.6, 1.0, 1.0); S.run(1); const a = s.rotation.y; S.run(2); const same = s.rotation.y === a, before = off(); S.put(-4.6, 1.0, -2.0); S.run(3); return [same, before, off()]; })()"); check("the tuxedo only turns to you while you look away", r[0] and r[2] < 0.05, r)
        r = await ev("(() => { S.put(-2.5, 0, Math.PI/2); return S.walk(Math.PI/2, 1.6); })()"); check("and out again, down to the street", r[0] > 2 and r[1] < 0.1, r)
        r = await ev("(() => { S.put(-4.6, 0, 0); S.key('KeyB'); S.run(0.3); const a = game.houses[2].isShown; S.put(8, 0, 0); S.run(0.3); const b = game.houses[2].isShown, n = game.director.folk.get('nessa').at, w = [n.x, n.z]; S.walk(-Math.PI/2, 2); const at = S.at(); S.put(8, 0, 0); S.key('KeyB'); S.run(0.5); return [a, b, w, at[0], game.houses[2].isShown, +game.director.folk.get('nessa').at.x.toFixed(1)]; })()"); check("today's look: the old house, and Nessa in the street", r[0] and not r[1] and r[2] == [6.9, -11] and r[3] > -0.3 and r[4] and r[5] > 16, r)
        r = await ev("(() => { const l = game.scene.getLightByName('skyLight'), n = () => (game.director.dog.come(game.hero.feet, 0), S.run(0.5), [l.excludedMeshes.length, ...['clinic', 'saloon', 'store'].map((h) => game.scene.getLightByName(h + ' room light').includedOnlyMeshes.length)]); S.put(8, 0, 0); S.run(0.5); const a = n(); for (let i = 0; i < 4; i++) { S.put(-4.6, 0, 0); S.put(22, 3.5, 0); S.put(-4.6, 0, 0); S.put(8, 0, 0); } return [a, n()]; })()"); check("from house to house: nobody keeps the wrong light", r[0] == r[1], r)
        r = await ev("(() => { const t = performance.now(); S.put(-4.6, 0, 0); S.run(4); return (performance.now() - t) / 270; })()"); check("cheap: under 4 ms of thinking per picture", r < 4, round(r, 2))
        r = await ev("(() => { S.put(-4.6, 0, 0); game.director.jump('ship'); S.run(1); const a = game.houses[2].isShown; game.director.jump('overtime'); S.run(1); return [a, game.houses[2].isShown]; })()"); check("away on the ship and back", not r[0] and r[1], r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
