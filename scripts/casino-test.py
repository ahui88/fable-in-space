# Browser test of the lifelike Golden Exit: it loads, the pools and the gate are solid, the water arch is over the carpet, key B brings
# today's look back, banners follow the story, the mirror has a switch, and leaving puts the light back. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/casino-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.day.pace = 0; g.day.hour = 11; if (g.day.refresh) g.day.refresh(); g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true; g.fighter.isUnhurtable = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.2) { g.input.held.clear(); g.hero.placeAt(new V(-600 + x, y, z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; S.run(0.4); },
    at() { const f = g.hero.feet; return [+(f.x + 600).toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)]; },
    walk(yaw, seconds) { g.cam.yaw = yaw; S.run(seconds, () => { g.cam.yaw = yaw; g.input.held.add('moveForward'); }); g.input.held.delete('moveForward'); S.run(0.3); return S.at(); },
    key(code) { dispatchEvent(new KeyboardEvent('keydown', { code })); S.run(0.05); dispatchEvent(new KeyboardEvent('keyup', { code })); S.run(0.1); },
    on: (n) => { const m = g.scene.getMeshByName(n); return !!m && m.isEnabled(); }, all: (n) => g.scene.meshes.filter((m) => m.name === n && m.isEnabled()).length,
    async fly(to) { g.director.jump(to); for (let i = 0; i < 900 && !(i > 60 && (to !== 'casino' || (g.casino.isShown && g.director.crowd.every((b) => b.figure.real?.isReady)))); i++) { S.run(0.05); await new Promise((r) => setTimeout(r, 60)); } } }; }"""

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
        await pg.goto(URL); await pg.wait_for_selector("text=New game"); await pg.click("text=New game"); await pg.keyboard.type("Ada"); await pg.click("text=Begin"); await pg.wait_for_function("window.game?.director && game.input.hasMouse")
        for _ in range(5): await pg.keyboard.press("Enter"); await pg.wait_for_timeout(800)
        await ev(HELPERS); town = await ev("(() => { S.run(0.5); const i = game.scene.imageProcessingConfiguration; return [i.exposure, i.contrast, game.scene.fogDensity]; })()")
        await ev("(async () => { game.director.jump('ship'); for (let i = 0; i < 1500 && !game.casino.isReady; i++) { S.run(0.05); await new Promise((r) => setTimeout(r, 60)); } })()"); r = await ev("[game.casino.isReady, game.casino.isShown, S.on('built casino hall')]"); check("it loads while you're still on the ship, and doesn't show", r == [True, False, False], r)
        await ev("(() => { game.director.jump('casino'); S.run(0.1); })()"); r = await ev("game.casino.isShown"); check("so you never land in today's casino", r is True, r)
        await ev("S.fly('casino')")
        r = await ev("[game.casino.isReady, game.casino.isShown, S.on('built casino hall'), S.on('built casino floor'), S.on('water ropes'), S.on('water face'), S.all('pool'), S.on('carpet'), S.on('roulette')]"); check("the lake is there, and today's floors are away", r == [True] * 6 + [5, False, False], r)
        r = await ev("game.director.crowd.map((b) => b.figure.real?.isReady === true)"); check("all six guests have lifelike bodies", r == [True] * 6, r)
        r = await ev("(() => { S.put(0, -31, 0); return S.walk(0, 3.6); })()"); check("in over the carpet, under the arch", abs(r[0]) < 0.6 and r[2] > -17 and r[1] < 0.1, r)
        r = await ev("(() => { S.put(6.3, -24.2, Math.PI / 2); const a = S.walk(Math.PI / 2, 1.6); S.put(-6.9, -25.8, -Math.PI / 2); return [a, S.walk(-Math.PI / 2, 1.6)]; })()"); check("you can't walk into the pools", 7.5 < r[0][0] < 8.5 and -8.6 < r[1][0] < -7.5, r)
        r = await ev("(() => { S.put(12, -24, 0); const a = S.at(); S.put(0, 2.4, 0); const b = S.at(); S.put(8.6, -24, 0, 1.9); return [a, b, S.at()]; })()"); check("inside you wade: feet on the bottom, not on the water; and you can stand on the rim", r[0][1] < 0.1 and r[1][1] < 0.1 and 0.55 < r[2][1] < 0.75, r)
        r = await ev("(() => { S.put(0, -4, 0); return S.walk(0, 1.6); })()"); check("nor into the flower beds", r[2] < -1.2, r)
        r = await ev("(() => { S.put(-9, 19, 0); const a = S.walk(0, 1.5)[2]; S.put(-9, 25, Math.PI); return [a, S.walk(Math.PI, 1.5)[2]]; })()"); check("nor into the planters along the gate wall", r[0] < 21.0 and r[1] > 23.0, r)
        r = await ev("(() => { S.put(0, 20, 0); const g = game.scene.getMeshByName('built casino gate'), a = [S.walk(0, 1.5)[2], g.position.y]; game.director.place.setGate(true); S.run(2.5); const b = [g.isEnabled()]; S.put(0, 19, 0); b.push(S.walk(0, 1.5)[2]); S.put(0, 17, 0); game.director.place.setGate(false); S.run(1.5); return [a, b, g.position.y, g.isEnabled(), S.all('gateBar')]; })()")
        check("the gate stops you, sinks into the ground when it opens, and comes back", r[0][0] < 21.8 and r[0][1] == 0 and r[1][0] is False and r[1][1] > 23 and r[2] == 0 and r[3] and r[4] == 0, r)
        r = await ev("""(() => { const P = game.director.place, out = {}; for (const e of ['open', 'partner', 'swindle', 'queueing']) { for (const q of ['open', 'partner', 'swindle', 'queueing']) P.show(q, q === e); S.run(0.1); out[e] = game.scene.meshes.filter((m) => m.name.startsWith('built casino end ') && m.isEnabled()).map((m) => m.name.slice(17)); } return out; })()"""); check("the banner follows the story", all(v == [k] for k, v in r.items()), r)
        r = await ev("(() => { S.put(0, -12, 0); const t = game.scene.customRenderTargets, has = () => t.filter((x) => x.name === 'casino mirror').length; game.film.setGraphics('full'); S.run(0.2); const a = has(); S.key('KeyL'); const b = has(); S.key('KeyL'); const c = has(); game.film.setGraphics('medium'); S.run(0.1); const d = has(); game.film.setGraphics('light'); S.run(0.1); return [a, b, c, d, has()]; })()"); check("the mirror in the floor: on, off with L, and never on light graphics", r == [1, 0, 1, 1, 0], r)
        r = await ev("(() => { const ids = game.director.place.usables.map((u) => u.id); const words = []; for (const [x, z, yaw] of [[10.3, -8, 1.57], [-10.3, -6.6, -1.57], [-5.4, -24.3, 0]]) { S.put(x, z, yaw); words.push(game.director.usable()?.words ?? null); } return [ids.length, words]; })()"); check("machines and the job board still work where they stand", all(r[1]), r)
        r = await ev("""(() => { S.put(-9, 31, 0); const d = game.director.place.lake.dice; const a = [d[0].isVisible, d[0].getChildMeshes().map((m) => m.isEnabled())]; S.key('KeyB'); S.run(0.3); const b = [game.casino.isShown, S.on('built casino hall'), S.on('water ropes'), S.on('carpet'), S.on('roulette'), d[0].isVisible, S.all('gateBar'), S.all('house eye')];
          S.put(6.9, -25.8, Math.PI / 2); const c = S.walk(Math.PI / 2, 1)[0]; S.key('KeyB'); S.run(0.3); return [a, b, c, game.casino.isShown, S.on('carpet')]; })()"""); check("B: today's look comes back whole, without the pools, and goes away again", r[0] == [False, [True]] and r[1] == [False, False, False, True, True, True, 7, 2] and r[2] > 8.6 and r[3] and not r[4], r)
        r = await ev("(() => { S.put(0, 30, 0); const t = performance.now(); S.run(4); return (performance.now() - t) / 240; })()"); check("cheap: under 5 ms of thinking per picture", r < 5, round(r, 2))
        await ev("S.fly('overtime')"); r = await ev("(() => { S.run(1); const i = game.scene.imageProcessingConfiguration, l = ['casino lamp 0', 'casino lamp 1'].map((n) => game.scene.getLightByName(n).intensity); return [[i.exposure, i.contrast, game.scene.fogDensity], l, game.casino.isShown, S.on('water drops'), game.scene.customRenderTargets.length]; })()")
        check("back in town everything is as it was", abs(r[0][0] - town[0]) < 0.06 and abs(r[0][1] - town[1]) < 0.06 and r[1] == [0, 0] and not r[2] and not r[3], [town, r])
        await ev("S.fly('casino')"); r = await ev("[game.casino.isShown, S.on('built casino pit'), S.all('pool')]"); check("and it's all there when you come back", r == [True, True, 5], r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
