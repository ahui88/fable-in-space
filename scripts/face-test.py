# Browser test of faces: every muscle, everybody's face, lips, eyes, scars, conversations. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/face-test.py <game URL> <screenshot folder>
# Same needs as smoke-test.py. Steps people itself so timing is exact. Exits 1 if a check fails.
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1].rstrip("/") + "/", sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0


def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:400], flush=True)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await b.new_page(viewport={"width": 640, "height": 640})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" and "404" not in m.text else None)
        ev = pg.evaluate

        # ── The page for looking at faces ──
        await pg.goto(URL + "faces.html#test")
        await pg.wait_for_function("!!window.faces && !document.getElementById('wait')", timeout=120000)
        names = await ev("[...document.querySelectorAll('#who option')].map((o) => o.value)")
        check("everybody is there", len(names) == 22, names)
        for who in names:
            r = await ev("""(who) => { faces.show({ who, yaw: 0.2, view: 'Face', fixed: null }); const { actor, figure } = faces.guest(), skin = figure.person.meshes.find((m) => m.name === 'Body');
              for (let i = 0; i < 20; i++) faces.frame(1 / 30, false); const before = Float32Array.from(skin.getVerticesData('position'));
              if (faces.lines().length) faces.say(0); else actor.say('Mama, look at that beautiful view!', ['happy']);
              let open = 0, bad = 0, n = 0, shut = 0, far = 0; while (actor.isSpeaking && n++ < 3000) { faces.frame(1 / 30, false); open = Math.max(open, actor.face.now.open); shut = Math.max(shut, actor.face.now.press); for (const k in actor.face.now) if (!Number.isFinite(actor.face.now[k])) bad++;
                if (n % 10 === 0) { const now = skin.getVerticesData('position'); for (let i = 0; i < now.length; i++) far = Math.max(far, Math.abs(now[i] - before[i])); } }
              return { open, shut, bad, far, seconds: n / 30 }; }""", who)
            check(f"{who} speaks and stops", r["open"] > 0.15 and r["bad"] == 0 and 0.002 < r["far"] < 0.05 and r["seconds"] < 60, r)
        for feeling in ["happy", "laugh", "sad", "angry", "shocked", "puzzled", "worried", "smug", "calm", "forced"]:
            await ev("(f) => { faces.show({ who: 'odette', yaw: 0.2, view: 'Face' }); faces.guest().actor.feel(f, 1, 9); for (let i = 0; i < 25; i++) faces.frame(1 / 30, false); faces.frame(1 / 60); }", feeling)
            await pg.screenshot(timeout=240000, path=f"{OUT}/face-{feeling}.png")

        r = await ev("""() => { faces.show({ who: 'odette', yaw: 0.2, view: 'Face', fixed: { pulls: { open: 0.05 }, eyes: { side: 0, up: 0 } } }); faces.frame(1e-4, false); const m = faces.scene.meshes.find((x) => x.name.includes('lower teeth') && x.isEnabled());
          const top = () => { m.computeWorldMatrix(true); m.refreshBoundingInfo(); return m.getBoundingInfo().boundingBox.maximumWorld.y; }; const a = top(); faces.show({ fixed: { pulls: { open: 1 }, eyes: { side: 0, up: 0 } } }); faces.frame(1e-4, false); const b = top(); faces.show({ fixed: null }); return a - b; }""")
        check("the lower teeth go down with the jaw", r > 0.004, r)

        # Eyes: whoever isn't glancing away looks at the camera, wherever it stands.
        for yaw in (0, 0.5, -0.5):
            off = await ev("""(yaw) => { faces.show({ who: 'hero', yaw, view: 'Face' }); const { actor, figure } = faces.guest(); actor.isListening = true; let n = 0, best = 99;
              for (let i = 0; i < 400; i++) { faces.frame(1 / 30, false); if (actor.gaze.isAway) continue; const f = figure.layer.faces, want = -yaw * 180 / Math.PI; best = Math.min(best, Math.abs(f.side + actor.eyes.side - want)); n++; } return { off: best, looks: n / 400 }; }""", yaw)
            check(f"looks you in the eye from {yaw}", off["off"] < 4 and off["looks"] > 0.45, off)

        # ── In the game ──
        await pg.set_viewport_size({"width": 1280, "height": 720})
        await pg.goto(URL)
        await pg.wait_for_selector("text=Settings", timeout=120000)
        await pg.click("text=New game"); await pg.keyboard.type("Ada"); await pg.click("text=Begin")
        await pg.wait_for_function("game.director && game.input.hasMouse", timeout=20000)
        await ev("""() => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true;
          window.D = g.director; window.run = (n) => { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } };
          window.near = (id) => { const p = D.folk.get(id).at, w = D.place.people[id].yaw; g.hero.placeAt(new V(p.x + Math.sin(w) * 1.9, 1.2, p.z + Math.cos(w) * 1.9), w + Math.PI); g.cam.yaw = w + Math.PI; g.cam.hasPivot = false; run(0.5); }; }""")
        for _ in range(3):
            await pg.wait_for_timeout(420); await pg.keyboard.press("Enter"); await ev("run(0.05)")
        await ev("near('pip')"); await pg.keyboard.press("KeyF"); await ev("run(1.2)")
        r = await ev("({ speaks: D.folk.get('pip').actor.isSpeaking, feels: D.folk.get('pip').actor.face.feeling, hero: game.hero.model.actor.isListening, fov: game.cam.camera.fov })")
        check("Pip speaks his line, the hero listens, the camera is close", r["speaks"] and r["feels"] == "happy" and r["hero"] and r["fov"] < 0.8, r)
        await ev("game.scene.render()"); await pg.screenshot(timeout=240000, path=f"{OUT}/face-pip.png")
        await pg.keyboard.press("Space"); await ev("run(0.2)"); await pg.keyboard.press("Digit3"); await ev("run(0.1)"); await pg.keyboard.press("Space"); await ev("run(0.2)")
        await pg.keyboard.press("Digit2"); await ev("run(0.2)")
        first = await ev("D.folk.get('pip').actor.face.feeling")
        await ev("run(0.6)")
        check("he reacts to your answer before he speaks", first == "warm" and await ev("D.folk.get('pip').actor.face.feeling") == "sad", first)
        await ev("D.box.close()")
        check("and stops when you leave", not await ev("D.folk.get('pip').actor.isSpeaking"))
        r = await ev("""() => { const t = performance.now(); run(30); return { ms: (performance.now() - t) / 1800, nan: [...D.folk.values()].some((p) => Object.values(p.actor.posture).some((x) => !Number.isFinite(x))) }; }""")
        check("half a minute in town: nothing breaks", not r["nan"], r)
        # The body changes while the face moves: older, stronger, with a beard, scars and a moustache.
        r = await ev("""() => { const m = game.hero.model; for (const s of ['cheek', 'eye', 'jaw', 'ear']) m.addScar(s); m.wear('moustache'); m.person.restyle({ ...m.person.look, age: 0.8, beard: true, build: 0.8 });
          const f = m.person.face(), o = Object.fromEntries(Object.keys(m.actor.face.now).map((k) => [k, 0])); f.pose({ ...o, open: 1, smileL: 0.6 }, { side: 10, up: 0 }); f.pose(o, { side: 0, up: 0 }); return true; }""")
        check("the hero keeps his face through age, scars and a beard", r)
        check("no errors", not errors, errors[:3])
        await b.close()

asyncio.run(main())
print("ALL CHECKS PASSED" if failures == 0 else f"{failures} CHECKS FAILED")
sys.exit(failures > 0)
