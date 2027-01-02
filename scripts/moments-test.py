# Browser test of the big moments and the sound: entrances, last blows, robots that fall over, endings with a view, and the recorded
# effects and music that go with them. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/moments-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.day.pace = 0; g.day.hour = 11; if (g.day.refresh) g.day.refresh(); g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true; g.fighter.isUnhurtable = true;
  window.S = { V, run(n, each) { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); each?.(); } },
    put(x, z, yaw, y = 1.2) { g.input.held.clear(); g.hero.placeAt(new V(x, y, z), yaw); g.cam.yaw = yaw; g.cam.hasPivot = false; S.run(0.4); },
    at() { const f = g.hero.feet; return [+(f.x).toFixed(2), +f.y.toFixed(2), +f.z.toFixed(2)]; },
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
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS + ["--autoplay-policy=no-user-gesture-required"])
        pg = await (await b.new_context(viewport={"width": 640, "height": 360})).new_page(); pg.set_default_timeout(300000); errors = []
        pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "404" not in m.text and "GL Driver" not in m.text else None)
        ev = pg.evaluate
        await pg.goto(URL); await pg.wait_for_selector("text=New game"); await pg.click("text=New game"); await pg.keyboard.type("Ada"); await pg.click("text=Begin"); await pg.wait_for_function("window.game?.director")
        r = await ev("[game.cinema.isTour, !!document.querySelector('#story .card.scenic')]"); check("the story starts with a look around the town", r == [True, True], r)
        for _ in range(5): await pg.keyboard.press("Enter"); await pg.wait_for_timeout(800)
        r = await ev("[game.cinema.isOn, document.body.classList.contains('cinema')]"); check("and then it's yours", r == [False, False], r)
        await pg.wait_for_function("game.sounds.hears.recorded", timeout=60000); check("the recorded effects are here", True)
        await ev(HELPERS); await ev("""(async () => { game.director.quiet = true; game.fighter.isUnhurtable = true; for (let i = 0; i < 400; i++) { S.run(0.05); await new Promise((r) => setTimeout(r, 60)); if (i > 100 && game.sounds.music.playing.score === 'town') break; } })()""")
        r = await ev("[game.sounds.music.playing, game.sounds.hears]"); check("a walk through town: the band plays, and the wind", r[0]["score"] == "town" and r[1]["place"] == "town", r)
        await ev("""window.BOSS = async (name) => { const W = game.world; S.put(0, 27, 0); for (const e of [...W.enemies]) W.remove(e); W.isFighting = false; window.won = 0; W.startFight(['boss', 'rusher'], 'T', 'A word, please.', () => window.won++, undefined, name); for (let i = 0; i < 300 && !W.boss.isDressed; i++) { S.run(0.016); await new Promise((r) => setTimeout(r, 60)); } S.run(0.1); }""")
        await ev("BOSS('Rehearsal')"); await ev("game.cinema.stop()"); await ev("BOSS('The Regional Manager')")
        r = await ev("(() => { const W = game.world, at = W.boss.position.asArray(); const on = game.cinema.isOn; S.run(1.6); return [on, document.querySelector('#cinema.names b')?.textContent, W.boss.position.asArray().every((x, i) => Math.abs(x - at[i]) < 0.01), game.sounds.music.playing.mood]; })()"); check("a boss gets an entrance: his name, and the fight waits", r == [True, "The Regional Manager", True, "boss"], r)
        await pg.screenshot(timeout=240000, path=f"{OUT}/entrance.png")
        r = await ev("(() => { S.run(2.6); return [game.cinema.isOn, document.body.classList.contains('cinema')]; })()"); check("it ends by itself", r == [False, False], r)
        await ev("BOSS('The Regional Manager')"); r = await ev("game.cinema.isOn"); check("the second time he just walks on", r is False, r)
        await ev("BOSS('Somebody Else')"); r = await ev("(() => { const a = game.cinema.isOn; S.key('Space'); return [a, game.cinema.isOn, game.hero.state]; })()"); check("any button skips it, and doesn't make you jump", r[0] is True and r[1] is False and r[2] == "grounded", r)
        r = await ev("""(() => { const W = game.world, h = game.hero; h.placeAt(W.boss.position.add(new S.V(0, 0.3, -2.2)), 0); S.run(0.2); const hit = (e) => W.damageEnemy(e, { damage: 99999, style: 'strength', from: h.feet, knockback: 4, staggers: true, shield: 'ignores', hitStop: 0, shake: 0 });
          for (let i = 0; i < 60 && W.boss; i++) { hit(W.boss); if (W.boss) S.run(0.1); } S.run(0.05); const on = game.cinema.isOn, pace = game.cinema.pace, lying = W.wrecks.length; S.run(1.6); const after = game.cinema.isOn; S.run(0.6); const fallen = Math.max(...W.wrecks.map((w) => w.fallen)); S.run(4); return { on, pace, lying, after, fallen, left: W.wrecks.length, won: window.won, enemies: W.enemies.length }; })()""")
        check("the last blow: slow, from the side, and he falls over and is gone", r["on"] and r["pace"] < 0.3 and r["lying"] >= 1 and not r["after"] and r["fallen"] == 1 and r["left"] == 0 and r["won"] == 1, r)
        r = await ev("game.sounds.music.playing"); check("the calm music comes back", r["mood"] == "calm", r)
        await ev("game.settings ? (game.settings.bigMoments = false) : 0"); await ev("BOSS('Third One')"); r = await ev("[!!game.settings, game.cinema.isOn]"); check("switched off in the settings: no camera work", r == [True, False], r); await ev("(() => { game.settings.bigMoments = true; S.run(0.1); })()")
        r = await ev("(() => { for (const e of [...game.world.enemies]) game.world.remove(e); game.world.isFighting = false; game.director.showEnding([['One', 'a'], ['Two', 'b']]); S.run(0.5); const a = game.cam.at.asArray(); game.director.cardShownAt = 0; game.director.nextCard(); S.run(0.3); const b = game.cam.at.asArray(); game.director.cardShownAt = 0; game.director.nextCard(); S.run(0.3); return [Math.hypot(a[0] - b[0], a[2] - b[2]), game.cinema.isOn]; })()"); check("an ending: another view with every page, then back to you", r[0] > 4 and r[1] is False, r)
        r = await ev("(async () => { const o = []; for (const [to, score, place] of [['ship', 'home', 'ship'], ['casino', 'lounge', 'casino'], ['office', 'smile', 'office']]) { game.director.jump(to); for (let i = 0; i < 500 && (game.sounds.music.playing.score !== score || game.sounds.hears.place !== place); i++) { S.run(0.03); await new Promise((r) => setTimeout(r, 50)); } o.push([game.sounds.music.playing.score, game.sounds.hears.place]); } return o; })()"); check("every place has its own band and its own air", r == [["home", "ship"], ["lounge", "casino"], ["smile", "office"]], r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
