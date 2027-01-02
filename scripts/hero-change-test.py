# Browser test of the lifelike hero who changes: age, beard, muscles, seams and cracks, the customer rating, what the clinic adds, suits, both looks, saves. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/hero-change-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, r = g.hero.model.real, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
  window.S = { run(n) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } },
    be(good, xp = 0, tree = null) { g.director.story.good = good; g.fighter.upgrades.refundAll(); g.fighter.xp.earn?.(xp); g.showBody(); S.run(6); },
    seen(n) { return r.part(n).length > 0 && r.part(n).every((m) => m.isVisible && m.isEnabled()); },
    all() { return [...new Set(r.meshes.filter((m) => m.isVisible).map((m) => r.parts.get(m)))].sort(); },
    shape(n) { return +(r.morphs.get(n)?.[0].influence ?? -1).toFixed(2); },
    stars() { const m = g.scene.getMeshByName('customer rating'); return [m.isEnabled(), +(m.material.alpha).toFixed(2), r.change.rating.shows, +(m.position.y - g.hero.feet.y).toFixed(2)]; },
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
        await ev("""async () => { const g = game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
          for (let i = 0; i < 1500 && !g.hero.model.real.isReady; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); await new Promise((r) => setTimeout(r, 300)); } }"""); await ev(HELPERS)
        PLAIN = ["body", "bodyHandL", "bodySleeveL", "eyeL", "eyes", "head", "opacity"]
        r = await ev("(S.be(0), [S.all(), S.shape('Old'), S.shape('Lean'), S.shape('Strong'), S.stars()[0]])"); check("starts as a lean nobody of 22: no beard, no stars", r == [PLAIN, 0, 0.5, 0, False], r)
        r = await ev("""(() => { const f = game.fighter, out = []; for (const k of ['strength', 'skill', 'will']) f.xp.total[k] = 9999; const ids = ['longBlade', 'airCombo', 'bladeHeal', 'plunge', 'coolRunning', 'airDodge', 'piercing', 'perfectDodge', 'bigWell', 'quickWell', 'vulnerable', 'lastChance', 'delegation'];
          const see = () => { game.showBody(); S.run(8); out.push([game.heroLook.now.years, S.seen('beard'), S.shape('Old'), S.shape('Long'), S.shape('Strong'), S.shape('Lean')]); };
          for (const n of [4, 4, 9]) { let left = n; for (let turn = 0; turn < 6; turn++) for (const id of ids) if (left > 0 && f.upgrades.buy(id)) left--; see(); } f.upgrades.refundAll(); see(); return out; })()""")
        check("upgrades age him: a new face, a beard at fifty that grows, muscles; a refund takes it all back", r[0][0] < r[1][0] < r[2][0] and r[2][0] >= 64 and all(x[1] == (x[0] >= 50) for x in r) and r[0][2] < r[1][2] < r[2][2] and r[2][3] > 0.8 and r[2][4] > 0.5 and r[3][1:] == [False, 0, 0, 0, 0.5], r)
        r = await ev("""(() => { const out = {}; for (const g of [8, 40, 70, -8, -40, -100]) { S.be(g); out[g] = S.stars(); } return out; })()""")
        check("stars and reviews follow what he did; below 15 nobody has an opinion", not r["8"][0] and not r["-8"][0] and r["70"][0] and r["70"][2].startswith("5 ") and r["40"][2].startswith("4 ") and r["-100"][2].startswith("1 ") and r["-40"][2].startswith("2 ") and 1.9 < r["70"][3] < 2.9, r)
        r = await ev("""(() => { const m = game.hero.model, out = []; S.be(0); for (const s of ['cheek', 'eye', 'arm', 'shoulder', 'jaw', 'ear']) { m.addScar(s); S.run(0.1); out.push(S.all().filter((n) => /mark|glow|Sleeve/.test(n))); } return [out, m.real.part('eyeL')[0].material.name, m.real.part('bodyHandL')[0].material.name]; })()""")
        check("each knockout adds its part; the metal arm takes the sleeve", r[0][0] == ["bodySleeveL"] and r[0][1] == ["bodySleeveL", "mark eye"] and r[0][2] == ["mark arm", "mark eye"] and len(r[0][5]) == 6 and r[1] == "hero eye" and "steelHand" in r[2], r)
        r = await ev("""(async () => { const s = game.director.story, out = []; for (const id of ['tuxedo', 'goldSuit']) { s.items.add(id); s.wear(id, true); game.showBody(); const at_once = S.seen('body'); for (let i = 0; i < 400 && S.seen('body'); i++) { await new Promise((r) => setTimeout(r, 100)); S.run(0.05); } out.push([at_once, S.all().filter((n) => /tux|gold|body|bow|arm|shoulder/.test(n)), game.hero.model.real.part(id === 'tuxedo' ? 'tuxHandL' : 'goldHandL')[0].material.name]); s.wear(id, false); game.showBody(); S.run(0.2); } out.push(S.seen('body')); return out; })()""")
        check("suits: his old clothes until the new ones are here, then those, and back", r[0][1] == ["bow", "tux", "tuxHandL", "tuxHandR"] and r[1][1] == ["gold", "goldHandL", "goldHandR"] and "steelHand" in r[0][2] and r[0][0] and r[2], r)
        r = await ev("""(() => { S.be(80); const a = S.all().length; S.key('KeyB'); S.run(1); const b = [S.all().length, S.stars()[0], game.heroLook.halo.isEnabled()]; S.key('KeyB'); S.run(2); return [a, b, S.all().length, S.stars()[0], game.heroLook.halo.isEnabled()]; })()""")
        check("today's look has the halo, the lifelike one has the stars", r[1] == [0, False, True] and r[0] == r[2] and r[3] and not r[4], r)
        r = await ev("""(() => { const g = game; S.be(80); g.director.jump('ship'); S.run(3); const m = g.scene.getMeshByName('customer rating'), top = m.position.y + 0.14 * m.scaling.y, out = [m.isEnabled(), +(top - g.hero.feet.y).toFixed(2), +(g.hero.model.real.change.rating.roof - g.hero.feet.y).toFixed(2)]; g.director.jump('overtime'); S.run(1); return out; })()"""); check("on the ship the stars stay under the ceiling", r[0] and r[1] < r[2], r)
        r = await ev("""(() => { const g = game; S.be(80); S.run(3); g.cam.yaw = 0; g.input.held.add('moveForward'); S.run(1.5); const v = g.hero.speed ?? 0, a = S.stars()[1]; g.input.held.clear(); S.run(0.5); return [+v.toFixed(1), a]; })()"""); check("he can walk without losing his stars", r[0] > 3 and r[1] > 0.3, r)
        r = await ev("""(() => { S.be(80); S.run(3); const calm = S.stars()[1]; const m = game.hero.model, was = m.real.change.update.bind(m.real.change); m.real.change.update = (dt, on) => was(dt, on, false); S.run(3); const fight = S.stars()[1]; m.real.change.update = was; return [calm, fight]; })()""")
        check("the stars fade while he fights", r[0] > 0.3 and r[1] < 0.3, r)
        r = await ev("""(() => { S.be(-90); const c = game.hero.model.real.change, was = c.update.bind(c); let mine = 0; c.update = (...a) => { const t = performance.now(); was(...a); mine += performance.now() - t; }; const t = performance.now(); S.run(4); c.update = was; return [(performance.now() - t) / 240, mine / 240]; })()"""); check("cheap: changing costs next to nothing", r[1] < 0.3, [round(v, 2) for v in r])
        r = await ev("""(() => { const g = game, n = () => g.scene.meshes.length + g.scene.materials.length + g.scene.getEngine().getLoadedTexturesCache().length, round = () => { for (let i = 0; i < 6; i++) { S.be(i % 2 ? 80 : -80); } return n(); }; round(); const a = round(); return [a, round()]; })()"""); check("changing back and forth leaves nothing behind", r[0] == r[1], r)
        r = await ev("""(() => { S.be(0); const own = S.all(), years = game.director.story.years; for (let i = 0; i < 4; i++) S.key('KeyY'); for (let i = 0; i < 2; i++) S.key('KeyH'); S.run(8); const tried = [S.seen('beard'), S.shape('Old'), S.all().filter((n) => n.startsWith('mark')), game.director.story.years === years]; S.key('KeyY'); for (let i = 0; i < 5; i++) S.key('KeyH'); S.run(8); return [tried, S.all().join() === own.join()]; })()"""); check("the preview's shortcuts: old and patched up, then himself again, and the game knows nothing of it", r == [[True, 1, ["mark eye"], True], True], r)
        await ev("(() => { const s = game.director.story; s.scars = 3; s.good = -90; game.showBody(); dispatchEvent(new Event('pagehide')); document.dispatchEvent(new Event('visibilitychange')); })()"); await pg.wait_for_timeout(300)
        await pg.reload(); await pg.wait_for_selector("text=Continue"); await pg.click("text=Continue"); await pg.wait_for_function("window.game?.director && game.input.hasMouse")
        r = await ev("""async () => { const g = game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; for (let i = 0; i < 1500 && !g.hero.model.real.isReady; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); await new Promise((r) => setTimeout(r, 300)); } }"""); await ev(HELPERS)
        r = await ev("(() => { S.run(3); return [game.director.story.scars, S.all().filter((n) => n.startsWith('mark')), S.stars()]; })()"); check("a saved game brings him back as he was", r[0] == 3 and r[1] == ["mark arm", "mark eye"] and r[2][2].startswith("1 "), r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
