# Browser test of the bunkhouse: walking in and out, the drawers, who sleeps in them, both looks. All in its own meters and directions. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/bunkhouse-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.4) { g.input.held.clear(); g.hero.placeAt(new V(x - 9, y, z + 9.5), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; S.run(0.5); },
    at() { const f = g.hero.feet; return [+(f.x + 9).toFixed(2), +f.y.toFixed(2), +(f.z - 9.5).toFixed(2)]; },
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
        await ev("""async () => { const g = game, h = () => g.houses[3]; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
          for (let i = 0; i < 1500 && !(h()?.isShown && h().patrons.every((p) => p.figure.real.isReady) && g.hero.model.real.isReady); i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); await new Promise((r) => setTimeout(r, 300)); } }"""); await ev(HELPERS)
        W = "-Math.PI / 2"
        r = await ev(f"S.put(5, 0, {W}); S.walk({W}, 1.4)"); check("up onto the porch without a jump, and in through the doors", r[0] < -0.4 and abs(r[1] - 0.16) < 0.06, r)
        r = await ev("(() => { S.put(5, 0, -Math.PI/2); game.director.dog.come(game.hero.feet, 0); S.run(4); const m = (n) => game.scene.getMeshByName('built bunkhouse ' + n), p = ['doorL', 'glassL', 'doorR', 'glassR'].map(m); const at = () => p.map((d) => +d.rotation.y.toFixed(2)); const shut = at(); S.near = [...game.director.folk.values()].map((f) => [f.id, f.at]).concat([['dog', game.director.dog.at]], game.town.passersby.walkers.filter((w) => w.figure.root.isEnabled()).map((w, i) => ['walker' + i, w.figure.root.position])).filter(([, a]) => { const h = game.houses[3].house.at; return Math.hypot(a.x - h[0], a.z - h[2]) < 1.8; }).map(([n]) => n); S.put(1.2, 0, -Math.PI/2); let most = 0; S.walk(-Math.PI/2, 0.5, () => { most = Math.max(most, Math.abs(p[0].rotation.y)); }); const open = at(); S.walk(-Math.PI/2, 1); S.run(8); return [shut, +most.toFixed(2), open, at(), S.near]; })()")
        check("the doors swing open, glass and all, and close again", all(abs(v) < 0.02 for v in r[0] + r[3]) and r[1] > 0.9 and r[2][0] == r[2][1] and r[2][2] == r[2][3], r)
        r = await ev(f"S.put(-1.2, -0.2, {W}); S.walk({W}, 3.5)"); check("all the way to the back wall", r[0] < -6.9, r)
        r = await ev("(() => { S.put(-4.5, -0.4, 0); const a = S.walk(0, 1); S.put(-5.68, 0.6, Math.PI); const b = S.walk(Math.PI, 1); S.put(-3.0, 0, 0); const c = S.walk(0, 1.2); return [a, b, c]; })()"); check("the open drawers stop you, the shut ones too", r[0][2] < 0.35 and r[1][2] > -0.8 and 0.9 < r[2][2] < 1.65, r)
        r = await ev("(() => { const h = game.houses[3], s = h.patrons.map((p) => ({ on: p.figure.root.isEnabled(), real: p.figure.real.isReady, shut: ['AK_09_EyeBlinkLeft', 'AK_10_EyeBlinkRight'].every((n) => p.figure.real.morphs.get(n).every((t) => t.influence === 1)), at: (() => { const b = p.figure.real.joints.find((j) => j.name === 'Bip01 Head').node; b.computeWorldMatrix(true); const q = b.getAbsolutePosition(); return [+(q.x + 9).toFixed(2), +q.y.toFixed(2), +(q.z - 9.5).toFixed(2)]; })() })); return s; })()"); check("two people asleep, eyes shut, heads on their pillows", len(r) == 2 and all(p["on"] and p["real"] and p["shut"] for p in r) and abs(r[0]["at"][2] - 0.65) < 0.25 and abs(r[1]["at"][2] + 1.05) < 0.25, r)
        r = await ev("(() => { S.put(-0.8, 0, 0); return [S.walk(0, 1.3), (S.put(-0.8, 0, 0), S.walk(Math.PI, 1.3))]; })()"); check("room on both sides of the door", r[0][2] > 1.7 and r[1][2] < -1.6, r)
        out = []
        for i in range(12): out.append(await ev(f"(() => {{ S.put(-3.2, -0.4, 0); for (let k = 0; k < 6; k++) S.walk({i} * 0.524 + k * 1.9, 0.9); return S.at(); }})()"))
        ok = all((-7.7 < o[0] < 0 and abs(o[2]) < 4) or o[0] >= 0 or abs(o[2]) > 4.3 for o in out) and all(-0.2 < o[1] < 2.6 for o in out); check("no way through walls or floor, wherever you run", ok, out)
        r = await ev("(() => { S.put(-3.4, -0.2, 0); const c = game.scene.activeCamera.position; let bad = 0, n = 0; for (let i = 0; i < 24; i++) { game.cam.yaw = i * 0.262; game.cam.pitch = [0.5, 0.1, -0.2][i % 3]; S.run(0.1); n++; const [x, y, z] = [c.x + 9, c.y, c.z - 9.5]; const isThrough = Math.abs(z) < 1 && x > -0.05 && game.houses[3].doors.some((d) => !d.isShut); /* the dog holds the door */ if ((x > -0.05 && !isThrough) || x < -7.65 || Math.abs(z) > (x < -1.5 ? 1.62 : 3.85) || y > 3.2 || y < 0.1) { bad++; S.bad = [i, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2)]; } } return [bad, n, S.bad]; })()"); check("the camera stays in the room", r[0] == 0, r)
        r = await ev("(() => { S.put(-2.5, 0, Math.PI/2); return S.walk(Math.PI/2, 1.8); })()"); check("and out again, down to the street", r[0] > 2.2 and r[1] < 0.1, r)
        r = await ev("(() => { S.put(-3.2, 0, 0); S.key('KeyB'); S.run(0.3); const a = game.houses[3].isShown; S.put(6.5, 0, 0); S.run(0.3); const b = game.houses[3].isShown; S.walk(-Math.PI/2, 2); const at = S.at(); S.put(6.5, 0, 0); S.key('KeyB'); S.run(0.5); return [a, b, at[0], game.houses[3].isShown]; })()"); check("today's look: the old bunkhouse, shut", r[0] and not r[1] and r[2] > -0.6 and r[3], r)
        r = await ev("(() => { S.put(-3.2, 0, 0); game.director.jump('ship'); S.run(1); const a = game.houses[3].isShown; game.director.jump('overtime'); S.run(1); return [a, game.houses[3].isShown]; })()"); check("away on the ship and back", not r[0] and r[1], r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
