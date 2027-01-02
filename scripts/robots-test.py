# Browser test of the lifelike robots: all kinds dress, follow the old parts, flash, take labels, dim when hurt, both looks, bounties, tidy up. Owned by the QA & Playtest Lead.
# Usage: python3 scripts/robots-test.py <game URL> <screenshot folder>
import asyncio, json, sys
from playwright.async_api import async_playwright

URL, OUT = sys.argv[1], sys.argv[2]
ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
failures = 0
HELPERS = """async () => { const g = game, V = g.hero.feet.constructor; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60; g.director.quiet = true; g.fighter.isUnhurtable = true;
  const tick = (n) => { for (let i = 0; i < n * 60; i++) { g.scene.onBeforeRenderObservable.notifyObservers(g.scene); g.input.endFrame(); } };
  window.S = { tick, V, key(code) { dispatchEvent(new KeyboardEvent('keydown', { code })); tick(0.05); dispatchEvent(new KeyboardEvent('keyup', { code })); },
    send(kind, x, z, think = false) { const e = g.world.spawn(kind, new V(x, 0.1, z)); e.facing = 0; if (!think) e.brain.tick = () => 'stay'; g.world.isFighting = true; return e; },
    clear() { g.world.clearWave(); tick(0.1); },
    seen(e) { const v = e.view; return { real: v.real?.all.filter((m) => m.isVisible).length ?? -1, old: [...v.covered].filter((m) => m.isVisible).length }; } };
  let e; for (let i = 0; i < 1200; i++) { e = ['rusher', 'drone', 'shield', 'boss', 'chair'].map((k, i) => S.send(k, i * 3 - 4, -8)); tick(0.05); const ok = e.every((x) => x.view.real?.isShown); if (ok) { S.clear(); return i; } for (let j = 0; j < 400 && e.every((x) => x.view.real) && !e.every((x) => x.view.real.isShown); j++) { S.tick(0.03); g.scene.render(); await new Promise((r) => setTimeout(r, 300)); } S.clear(); await new Promise((r) => setTimeout(r, 300)); } return -1; }"""

def check(name, ok, detail=""):
    global failures
    failures += not ok
    print("PASS" if ok else "FAIL", name, json.dumps(detail)[:500], flush=True)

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
        r = await ev(HELPERS); check("all four kinds arrive", r >= 0, r)
        r = await ev("(() => { const out = {}; for (const k of ['rusher', 'drone', 'shield', 'boss', 'chair', 'dummy']) { const e = S.send(k, 0, -8); S.tick(0.1); out[k] = S.seen(e); } S.clear(); return out; })()")
        check("each wears its new body and hides the old one; the chair keeps his chair; the dummy is a dummy", all(r[k]["real"] >= 3 and r[k]["old"] == 0 for k in ("rusher", "drone", "shield", "boss", "chair")) and r["dummy"]["real"] == -1, r)
        r = await ev("""(() => { const out = {}; for (const k of ['rusher', 'drone', 'shield', 'boss', 'chair']) { const e = S.send(k, 0, -8), v = e.view, m = { state: 'windup', attack: { name: 'slam', canParry: true }, seconds: 1, windup: 1, raging: false, health: 1, speed: 0, tumbles: false }; for (let i = 0; i < 60; i++) v.update(1 / 60, e.position, 0, m);
          const s = v.real.skeleton; s.prepare(true); const M = s.getTransformMatrices(v.real.all[0]); let turn = 0, off = 0, low = 9; v.bones.computeWorldMatrix(true);
          s.bones.forEach((b, n) => { const node = v.real.bones.get(b.name), p = v.parts.get(b.name), line = []; for (let q = node; q; q = q.parent) line.unshift(q); line.forEach((x) => x.computeWorldMatrix(true)); if (p) turn = Math.max(turn, S.V.Distance(node.rotation, p.rotation)); const [x, y, z] = v.real.kit.bones[n].at, o = n * 16, at = new S.V(x * M[o] + y * M[o + 4] + z * M[o + 8] + M[o + 12], x * M[o + 1] + y * M[o + 5] + z * M[o + 9] + M[o + 13], x * M[o + 2] + y * M[o + 6] + z * M[o + 10] + M[o + 14]); off = Math.max(off, S.V.Distance(S.V.TransformCoordinates(at, v.bones.getWorldMatrix()), node.getAbsolutePosition())); if (b.name.startsWith('foot')) low = Math.min(low, node.getAbsolutePosition().y - e.position.y); });
          out[k] = [s.bones.length, +turn.toFixed(4), +off.toFixed(4), +low.toFixed(2)]; } S.clear(); return out; })()""")
        check("the new bones turn like the old parts, the skin follows, feet near the floor", all(v[1] < 0.001 and v[2] < 0.01 and (v[3] == 9 or -0.12 < v[3] < 0.4) for v in r.values()), r)
        r = await ev("""(() => { const g = game, out = {}; for (const k of ['rusher', 'drone', 'shield', 'boss']) { const e = S.send(k, 0, -8); S.tick(0.2); const v = e.view, before = v.real.body.map((b) => b.mesh.material.name); v.flash(); v.update(0.01, e.position, 0, { state: 'idle', attack: null, seconds: 0, windup: 0, raging: false, health: 1, speed: 0, tumbles: false }); const white = v.real.body.every((b) => b.mesh.material === v.flashSkin); S.tick(0.3); out[k] = [white, v.real.body.every((b, i) => b.mesh.material.name === before[i])]; } S.clear(); return out; })()""")
        check("a hit turns them white for a moment", all(v == [True, True] for v in r.values()), r)
        r = await ev("""(() => { const g = game, out = {}, gun = g.fighter.guns?.now ?? [...(g.guns?.all ?? [])][0]; let find = null; for (const x of [g.gun, g.fighter.gun, g.fighter.blaster?.gun, gun]) if (x?.marks) find ??= g.world.stickersOf(x); find ??= g.world.stickersOf({ marks: { kind: 'label', texts: ['FRAGILE', 'THIS WAY UP'] } }); if (!find) return 'no stickers';
          for (const k of ['rusher', 'drone', 'shield', 'boss']) { const e = S.send(k, 0, -8); S.tick(0.2); let n = 0; for (const h of [e.view.root, ...e.view.root.getDescendants(false)]) h.computeWorldMatrix?.(true); for (let i = 0; i < 24; i++) { const a = i * 0.26, h = e.position.y + e.data.height * (0.25 + 0.5 * (i % 5) / 4), from = new S.V(Math.sin(a) * 4, h, -8 + Math.cos(a) * 4), had = e.view.labels.length ? e.view.labels.at(-1) : null; e.view.stick(find, from, new S.V(-Math.sin(a) * 30, 0, -Math.cos(a) * 30), e.center); const l = e.view.labels.at(-1); if (l && l !== had) { n++; l.computeWorldMatrix(true); } } out[k] = [n, e.view.labels.every((l) => !l.isDisposed() && l.parent && e.view.real.hits.includes(l.parent))]; } S.clear(); return out; })()""")
        check("labels stick to the new body from all sides", isinstance(r, dict) and all(v[0] >= (6 if k == "drone" else 16) and v[1] for k, v in r.items()), r)
        r = await ev("""(() => { const e = S.send('rusher', 0, -8); S.tick(0.3); const v = e.view, calm = v.real.neon.emissiveColor.b, m = { state: 'idle', attack: null, seconds: 0, windup: 0, raging: false, health: 1, speed: 0, tumbles: false }; const see = (o, n) => { let low = 9, high = 0; for (let i = 0; i < n; i++) { v.update(1 / 60, e.position, 0, { ...m, ...o }); const b = v.real.neon.emissiveColor.b; low = Math.min(low, b); high = Math.max(high, b); } return [+low.toFixed(2), +high.toFixed(2)]; };
          const hurt = see({ health: 0.08 }, 240), out = see({ state: 'stagger' }, 60), back = see({}, 60); S.clear(); return { calm: +calm.toFixed(2), hurt, out, back }; })()""")
        check("hurt, the lights flicker; stunned, they go out; then they come back", r["hurt"][0] < 0.45 * r["calm"] and r["hurt"][1] > 0.8 * r["calm"] and r["out"][0] < 0.25 * r["calm"] and r["back"][1] > 0.9 * r["calm"], r)
        r = await ev("""(() => { const g = game, out = {}; for (const k of ['rusher', 'drone', 'shield', 'boss']) { const e = S.send(k, 0, -8); S.tick(0.2); g.scene.render(); const v = e.view, m = { state: 'idle', attack: null, seconds: 0, windup: 0, raging: false, health: 1, speed: 0, tumbles: false }, calm = v.real.alarm.isVisible; v.update(0.02, e.position, 0, { ...m, state: 'windup', windup: 1, attack: { name: 'x', canParry: false } }); const l = v.real.alarm, c = v.real.eyes.getBoundingInfo().boundingSphere.centerWorld, cam = g.scene.activeCamera.globalPosition, D = S.V.Distance; out[k] = [calm, l.isVisible, +(D(c, cam) - D(l.position, cam)).toFixed(2), l.material.emissiveColor.b > l.material.emissiveColor.r]; } S.clear(); return out; })()""")
        check("a warning lights up in front of the eyes, in their color", all(not v[0] and v[1] and v[2] > 0.3 and v[3] for v in r.values()), r)
        r = await ev("(() => { const e = S.send('boss', 0, -8); S.tick(0.2); const a = S.seen(e); S.key('KeyB'); S.tick(0.2); const b = S.seen(e); S.key('KeyB'); S.tick(0.2); const c = S.seen(e); S.clear(); return [a, b, c]; })()")
        check("key B: today's robot and back", r[0]["old"] == 0 and r[1]["real"] == 0 and r[1]["old"] > 10 and r[2] == r[0], r)
        r = await ev("""(() => { const C = game.scene.clearColor.constructor, out = {}; for (const k of ['rusher', 'drone', 'shield', 'boss']) { const e = S.send(k, 0, -8), other = S.send(k, 3, -8); S.tick(0.1); e.repaint(e.view.eye.emissiveColor.clone()); const m = e.view.real.body.map((b) => b.mesh.material), n = other.view.real.body.map((b) => b.mesh.material); out[k] = m.some((x, i) => x !== n[i] && x.albedoColor.r !== n[i].albedoColor.r); } S.clear(); return out; })()""")
        check("a bounty's paint shows on him alone", all(r.values()), r)
        r = await ev("""(async () => { const g = game, W = { intern: ['rusher', 0.8], crab: ['shield', 1], tortoise: ['shield', 1.45], beetle: ['rusher', 1.6], angler: ['boss', 1], toad: ['boss', 1], committee: ['boss', 1] }, out = {}; for (const [look, [k, size]] of Object.entries(W)) { let e = null; for (let i = 0; i < 700; i++) { e = g.world.spawn(k, new S.V(0, 0.1, -8), { size, look }); e.brain.tick = () => 'stay'; S.tick(0.05); for (let j = 0; j < 60 && e.view.real && !e.view.real.isShown; j++) { S.tick(0.03); g.scene.render(); await new Promise((r) => setTimeout(r, 200)); } if (e.view.real?.isShown) break; S.clear(); await new Promise((r) => setTimeout(r, 300)); } const v = e.view, box = v.real?.body.map((b) => { b.mesh.computeWorldMatrix(true); return b.mesh.getBoundingInfo().boundingBox; }) ?? []; out[look] = [v.real?.kit.look ?? null, v.real?.hits.length ?? 0, +Math.max(...box.map((b) => b.maximumWorld.y)).toFixed(2), +(e.data.height).toFixed(2)]; S.clear(); } return out; })()""")
        check("every bounty and the Pit Boss come as themselves, about as tall as what you can hit", all(v[0] == k and v[1] > 3 and v[3] * 0.85 < v[2] < v[3] * 1.5 for k, v in r.items()), r)
        r = await ev("""(() => { const g = game, n = () => g.scene.meshes.length + g.scene.materials.length + g.scene.skeletons.length + g.scene.transformNodes.length, round = () => { for (const k of ['rusher', 'drone', 'shield', 'boss', 'chair']) S.send(k, 0, -8); S.tick(0.2); S.clear(); }; round(); round(); const a = n(); for (let i = 0; i < 5; i++) round(); return [a, n()]; })()""")
        check("nothing is left behind after a fight", r[0] == r[1], r)
        r = await ev("""(() => { const g = game, e = S.send('rusher', g.hero.feet.x, g.hero.feet.z + 5, true), h = S.send('shield', g.hero.feet.x + 2, g.hero.feet.z + 5, true); e.brain.wake(); h.brain.wake(); const seen = new Set(); let eye = []; for (let i = 0; i < 500; i++) { S.tick(1 / 60); seen.add(e.brain.state); } S.clear(); return [...seen]; })()""")
        check("they still fight: warning, blow, recovery", {"windup", "attack"} <= set(r), r)
        check("no errors", not errors, errors[:3]); await b.close()
    print("all passed" if not failures else f"{failures} CHECKS FAILED"); sys.exit(1 if failures else 0)

asyncio.run(main())
