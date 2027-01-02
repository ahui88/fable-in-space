# Browser test of the six bounties with a trick: closed they take nothing, the trick opens them, Nan calls, all can be beaten with the starting kit. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/trick-test.py <game URL> <screenshot folder> [kevins gary tiny employee toad committee]
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT, ONLY = sys.argv[1], sys.argv[2], sys.argv[3:]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), yaw = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const LOOKS = { kevins: [['shield', 'shield'], { look: 'crab' }, true], gary: [['shield'], { look: 'tortoise', size: 1.45 }], tiny: [['rusher'], { look: 'beetle', size: 1.6 }], employee: [['boss'], { look: 'angler' }], committee: [['boss'], { look: 'committee' }], toad: null };
  const T = window.T = { V, flat, yaw, words: [], calls: [], swing: 90000, each: null,
    tick(n) { for (let i = 0; i < Math.round(n * 60); i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); T.each?.(); } },
    key(code) { dispatchEvent(new KeyboardEvent('keydown', { code })); T.tick(0.05); dispatchEvent(new KeyboardEvent('keyup', { code })); },
    begin(id) { g.world.clearWave(); g.hero.placeAt(new V(0, 1, 34), 0); T.tick(0.3); T.words = []; T.calls = []; T.won = false; g.fighter.health.refill(); const x = LOOKS[id];
      if (x) g.world.startFight(x[0], id, '', () => (T.won = true), undefined, id, null, { name: id, mod: x[1], all: !!x[2] }); else g.world.startFight(['boss'], id, '', () => (T.won = true), undefined, id, null, null, 'toad'); T.trick = g.world.trick; },
    things: () => g.scene.meshes.filter((m) => /open ring|lamp|wing|tongue|approval|eyelid|receipt|dark|landing|vote|form/.test(m.name)).length,
    get foes() { return g.world.enemies.filter((e) => e.kind !== 'dummy'); },
    get health() { return T.foes.reduce((n, e) => n + e.health.current, 0); },
    get open() { return T.foes.filter((e) => g.world.trick?.isOpen(e)); },
    stand(x, z, y = 1) { g.hero.placeAt(new V(x, y, z), 0); },
    cut(e, heavy = false) { const f = g.hero.feet, to = T.yaw(f, e.position ?? e); g.world.bladeSweep({ name: heavy ? 'heavy' : 'light 1', damage: heavy ? 20 : 10, reach: 2.4, arc: 120, knockback: 2, staggers: heavy, breaksShield: heavy, hitStop: 0, shake: 0 }, ++T.swing, f, to); },
    shoot(at) { const f = g.hero.feet, from = f.add(new V(0, 1.4, 0)), way = at.subtract(from).normalize().scale(60), b = g.world.addBolt(from, way, 60, null); b.damage = 5; b.gun = g.fighter.gun; },
    /** Walks up to somebody and hits him with everything a beginner has, at a beginner's pace. */
    beat(seconds) { const e = T.open[0]; if (!e) return 0; const was = T.health; let next = 0; for (let t = 0; t < seconds && T.foes.includes(e) && g.world.trick?.isOpen(e); t += 1 / 60) { const f = g.hero.feet, d = T.flat(f, e.position); if (d > 1.9 + e.data.radius * 0.5) { const s = Math.min(0.1, d - 1.5) / d; T.stand(f.x + (e.position.x - f.x) * s, f.z + (e.position.z - f.z) * s); } else if ((next -= 1 / 60) <= 0) { T.cut(e); next = 0.4; } T.tick(1 / 60); } return was - T.health; } };
  const say = g.world.hud.showWord.bind(g.world.hud); g.world.hud.showWord = (at, w) => { T.words.push(w); say(at, w); }; const call = g.world.onCall; g.world.onCall = (w) => { T.calls.push(w); call(w); }; }"""

# How each of them is opened, the way a player would: where he stands, when he steps aside, what he presses.
OPEN = {
    "kevins": """(() => { game.fighter.isUnhurtable = true; for (let t = 0; t < 30 && !T.open.length; t += 1 / 60) { const c = T.foes.filter((e) => e.brain.attack?.name === 'charge' && (e.brain.state === 'attack' || e.brain.windupProgress > 0.76)); if (c.length) { const f = game.hero.feet, a = c[0], y = a.facing + Math.PI / 2; for (let i = 0; i < 24; i++) { T.stand(f.x + Math.sin(y) * 0.085, f.z + Math.cos(y) * 0.085); T.tick(1 / 60); } } T.tick(1 / 60); } return T.open.length; })()""",
    "gary": """(() => { for (let t = 0; t < 30 && !T.open.length; t += 1 / 60) { const e = T.foes[0], b = e.brain, d = T.flat(e.position, game.hero.feet); if (b.attack?.name === 'spin' && (b.state === 'attack' ? d < 3.1 : b.windupProgress > 0.92 && d < 2.6)) T.key('KeyE'); T.tick(1 / 60); } return T.open.length; })()""",
    "tiny": """(() => { let wait = 0; for (let t = 0; t < 30 && !T.open.length; t += 1 / 60) { const e = T.foes[0]; if (e.act === 'fly' && (wait -= 1 / 60) <= 0) { T.shoot(e.center); wait = 0.25; } T.tick(1 / 60); } return T.open.length; })()""",
    "employee": """(() => { for (let t = 0; t < 30 && !T.open.length; t += 1 / 60) { const e = T.foes[0], k = game.world.trick; if (k.isDark && k.left < 11) { T.shoot(k.aimSpots[0]); T.tick(0.5); } T.tick(1 / 60); } return T.open.length; })()""",
    "toad": """(() => { let went = null; for (let t = 0; t < 40 && !T.open.length; t += 1 / 60) { const e = T.foes[0], k = game.world.trick, f = game.hero.feet; if (e.brain.state !== 'windup') went = null; else if (!went && e.brain.attack.name === 'tongue' && e.brain.windupProgress > 0.8) { went = true; const y = e.facing + Math.PI / 2; T.stand(f.x + Math.sin(y) * 1.6, f.z + Math.cos(y) * 1.6); } if (k.bladeTargets.length) T.cut(k.bladeTargets[0]); T.tick(1 / 60); } return T.open.length; })()""",
    "committee": """(() => { let wait = 0; for (let t = 0; t < 30 && !T.open.length; t += 1 / 60) { const k = game.world.trick; if ((wait -= 1 / 60) <= 0 && k.aimSpots?.length) { T.shoot(k.aimSpots[0]); wait = 0.25; } T.tick(1 / 60); } return T.open.length; })()""",
}

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:600], flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await (await b.new_context(viewport={"width": 640, "height": 360})).new_page()
        pg.set_default_timeout(400000)
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type in ("error", "warning") and "404" not in m.text and "GL Driver" not in m.text else None)
        ev = pg.evaluate
        await pg.goto(URL); await pg.wait_for_selector("text=New game"); await pg.click("text=New game"); await pg.keyboard.type("Ada"); await pg.click("text=Begin")
        await pg.wait_for_function("window.game?.director && game.input.hasMouse")
        for _ in range(5): await pg.keyboard.press("Enter"); await pg.wait_for_timeout(800)
        await ev(HELPERS)
        before = None
        for who in ONLY or OPEN:
            # Nothing but the trick helps.
            r = await ev("""(who) => { game.fighter.isUnhurtable = true; T.begin(who); T.tick(1); const full = T.health, seen = {}; const e = T.foes[0], try_ = (name, f) => { const n = T.openings = game.world.trick.openings; f(); seen[name] = T.health === full && game.world.trick.openings === n; };
              const near = () => T.stand(e.position.x + 1.4, e.position.z);
              try_('blade', () => { near(); T.cut(e); T.tick(0.1); }); try_('heavy', () => { near(); T.cut(e, true); T.tick(0.1); }); try_('slam', () => { near(); game.world.slam(game.hero.feet); T.tick(0.1); });
              if (who !== 'committee') try_('bolt', () => { near(); T.shoot(e.center); T.tick(0.3); });
              return [seen, T.words.slice(0, 6), T.foes.map((x) => x.health.max)]; }""", who)
            check(f"{who}: closed, nothing hurts", all(r[0].values()) and len(r[1]) > 0, r)
            r = await ev("""(who) => { game.fighter.isUnhurtable = true; T.begin(who); T.tick(56); return [T.calls, T.health, game.world.trick?.openings]; }""", who)
            check(f"{who}: Nan calls twice when nothing works", r[2] > 0 or len(r[0]) == 2, r)
            await ev("(who) => { game.fighter.isUnhurtable = true; T.begin(who); T.tick(1); }", who)
            full = await ev("T.health"); rounds = []
            for _ in range(9):
                await ev("T.foes.length === 0 && T.tick(2)") # the last blow goes slowly
                if await ev("T.won"): break
                n = await ev(OPEN[who]); dealt = await ev("T.beat(7)"); rounds.append([n, round(dealt)])
                if n == 0 and dealt == 0: break
            await ev("T.tick(2)")
            w = await ev("[T.won, [...new Set(T.words)].slice(0, 12), game.world.trick === null, T.things()]")
            check(f"{who}: the trick opens him, and three to six openings beat him", w[0] and 2 <= len(rounds) <= 7, [full, rounds, w[1]])
            await ev("(() => { game.world.clearWave(); T.tick(2); })()"); left = await ev("T.things()"); before = before or left # the town's own lamps may still be arriving during the first
            check(f"{who}: nothing is left behind", w[2] and left == before, [w[2], left, before])
        check("no errors", not errors, errors[:3])
        await b.close()
    print("all passed" if failures == 0 else f"{failures} failed"); sys.exit(failures > 0)

asyncio.run(main())
