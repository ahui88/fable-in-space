# Browser test of the clinic: walking in and out, what's solid, the doors, Doc, waking up on the bed, both looks. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/clinic-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.4) { g.input.held.clear(); g.hero.placeAt(new V(-9 + x, y, -14 + z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; S.run(0.5); },
    at() { const f = g.hero.feet; return [+(f.x + 9).toFixed(2), +f.y.toFixed(2), +(f.z + 14).toFixed(2)]; },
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
        await ev("""async () => { const g = game, h = () => g.houses[1]; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
          for (let i = 0; i < 1500 && !(h()?.isShown && h().patrons.every((p) => p.figure.real.isReady) && g.hero.model.real.isReady); i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); await new Promise((r) => setTimeout(r, 300)); } }"""); await ev(HELPERS)
        W = "-Math.PI / 2"
        r = await ev(f"S.put(5, 0, {W}); S.walk({W}, 1.3)"); check("up the ramp without a jump, and in through the doors", r[0] < -0.5 and abs(r[1] - 0.16) < 0.06, r)
        r = await ev(f"S.put(4.5, 3, {W}); S.walk({W}, 1.3)"); check("the railing stops you beside it", r[0] > 1.7, r)
        r = await ev("(() => { S.put(5, 0, -Math.PI/2); const m = (n) => game.scene.getMeshByName('built clinic ' + n), p = ['doorL', 'glassL', 'doorR', 'glassR'].map(m); const at = () => p.map((d) => +d.position.z.toFixed(3)); const shut = at(); S.put(1.6, 0, -Math.PI/2); const soon = at(); S.run(1.5); const open = at(); S.put(6, 0, 0); S.run(3); return [shut, soon, open, at()]; })()")
        check("the doors slide open, the right one after a think, and close again", r[0] == r[3] == [0, 0, 0, 0] and r[1][0] < -0.8 and 0.3 < r[1][2] < 0.6 and r[2] == [-0.93, -0.93, 0.93, 0.93], r)
        r = await ev("(() => { S.put(-3.2, 0.5, -Math.PI/2); return [game.director.usable()?.words, game.director.folk.get('doc').at.x + 9]; })()"); check("you can talk to Doc in here", r[0] == "Talk to Dr. Maybe" and r[1] < -4, r)
        out = []
        for i in range(12): out.append(await ev(f"(() => {{ S.put(-3.4, 0, 0); for (let k = 0; k < 6; k++) S.walk({i} * 0.524 + k * 1.9, 0.9); return S.at(); }})()"))
        ok = all((-8.3 < o[0] < 0 and abs(o[2]) < 4.5) or o[0] >= 0 for o in out) and all(-0.2 < o[1] < 1.7 for o in out); check("no way through walls or floor, wherever you run", ok, out)
        r = await ev("(() => { S.put(-3.3, -0.6, 0); const c = game.scene.activeCamera.position; let bad = 0, n = 0; for (let i = 0; i < 24; i++) { game.cam.yaw = i * 0.262; game.cam.pitch = [0.5, 0.1, -0.2][i % 3]; S.run(0.1); n++; const [x, y, z] = [c.x + 9, c.y, c.z + 14]; if ((x > -0.1 && Math.abs(z) > 0.9) || x < -8.25 || Math.abs(z) > 4.4 || y > 3.3 || y < 0.1) { bad++; S.bad = [i, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2)]; } } return [bad, n, S.bad]; })()"); check("the camera stays in the room", r[0] == 0, r)
        r = await ev("(() => { S.put(8, 3, 0); game.fighter.health.damage?.(1); game.director.wakeUp(); S.run(1.5); const h = game.hero; return [S.at(), h.isSitting, game.houses[1].holds(h.feet)]; })()"); check("after a knockout you wake up sitting on the bed", r[1] and r[2] and abs(r[0][0] + 2.46) < 0.1 and abs(r[0][1] - 0.16) < 0.06, r)
        r = await ev("(() => { S.run(6); const a = [S.at(), game.hero.isSitting]; const b = S.walk(-Math.PI/2, 0.35); return [a, b, game.hero.isSitting, S.walk(Math.PI/2, 1)]; })()"); check("you stay there until you move, then the bed is solid again", r[0][1] and not r[2] and r[1][0] < -2.8 and r[3][0] < -2.7, r)
        r = await ev("(() => { game.hero.respawn(); S.run(1); return S.at(); })()"); check("no getting stuck in the bed", abs(r[0] + 2.46) < 0.1, r)
        r = await ev("(() => { S.put(-2.5, 0, Math.PI/2); return S.walk(Math.PI/2, 1.6); })()"); check("and out again, down to the street", r[0] > 2.2 and r[1] < 0.1, r)
        r = await ev("(() => { S.put(-4, -0.5, 0); S.key('KeyB'); S.run(0.3); const a = game.houses[1].isShown; S.put(7, 0, 0); S.run(0.3); const b = game.houses[1].isShown, x = game.director.folk.get('doc').at.x; game.director.wakeUp(); S.run(0.5); const w = S.at(), sits = game.hero.isSitting; S.put(7, 0, 0); S.key('KeyB'); S.run(0.5); return [a, b, x, w, sits, game.houses[1].isShown, game.director.folk.get('doc').at.x]; })()"); check("today's look: the old house, Doc in the street, and you wake up outside it", r[0] and not r[1] and r[2] == -6.9 and abs(r[3][0] - 3.6) < 0.2 and not r[4] and r[5] and r[6] < -13, r)
        r = await ev("(() => { const l = game.scene.getLightByName('skyLight'), n = () => [l.excludedMeshes.length, game.scene.getLightByName('clinic room light').includedOnlyMeshes.length, game.scene.getLightByName('saloon room light').includedOnlyMeshes.length]; S.put(7, 0, 0); S.run(0.2); const a = n(); for (let i = 0; i < 4; i++) { S.put(-4, -0.5, 0); S.put(-4, 12, 0); S.put(-4, -0.5, 0); S.put(7, 0, 0); } return [a, n()]; })()"); check("from house to house: nobody keeps the wrong light", r[0] == r[1], r)
        r = await ev("(() => { const t = performance.now(); S.put(-3.3, -0.5, 0); S.run(4); return (performance.now() - t) / 270; })()"); check("cheap: under 4 ms of thinking per picture", r < 4, round(r, 2))
        r = await ev("(() => { S.put(-4, -0.5, 0); game.director.jump('ship'); S.run(1); const a = game.houses[1].isShown; game.director.jump('overtime'); S.run(1); return [a, game.houses[1].isShown]; })()"); check("away on the ship and back", not r[0] and r[1], r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
