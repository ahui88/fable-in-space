# Automated smoke test for Fable in Space (owned by the QA & Playtest Lead).
# Usage: python3 scripts/smoke-test.py <game URL> <screenshot folder>
# Needs: pip install playwright, plus Chrome at /usr/bin/google-chrome (or edit executable_path).
# Checks behavior (movement, stairs, ramp, camera vs wall, crate pushing), not feel.
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = sys.argv[1]; OUT = sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
            args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":1280,"height":720})
        logs=[]
        pg.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
        pg.on("pageerror", lambda e: logs.append(f"PAGEERROR: {e}"))
        await pg.goto(URL + "?range")
        await pg.wait_for_selector("text=Click to play", timeout=60000)
        await pg.wait_for_timeout(2500)
        pos = lambda: pg.evaluate("(()=>{const p=game.hero.position;return {x:+p.x.toFixed(2),y:+p.y.toFixed(2),z:+p.z.toFixed(2),state:game.hero.state,speed:+game.hero.speed.toFixed(2),fps:+game.engine.getFps().toFixed(0)}})()")
        await pg.evaluate("document.querySelector('#hud .prompt').style.display='none'")
        r={}
        r["spawn"]=await pos(); await pg.screenshot(timeout=240000, path=f"{OUT}/1_spawn.png")
        await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(1500); r["walk"]=await pos(); await pg.keyboard.up("KeyW")
        await pg.keyboard.down("ShiftLeft"); await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(1000); r["sprint"]=await pos()
        await pg.screenshot(timeout=240000, path=f"{OUT}/2_sprint.png")
        await pg.keyboard.up("KeyW"); await pg.keyboard.up("ShiftLeft"); await pg.wait_for_timeout(600)
        await pg.keyboard.press("Space"); await pg.wait_for_timeout(250); r["jump_mid"]=await pos(); await pg.screenshot(timeout=240000, path=f"{OUT}/3_jump.png")
        await pg.wait_for_timeout(1500); r["landed"]=await pos()
        # stairs
        await pg.evaluate("game.hero.controller.setPosition(new game.hero.position.constructor(12,1.0,1.5)); game.cam.yaw=0; game.cam.pitch=0.3")
        await pg.wait_for_timeout(400)
        await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(4000); r["stairs"]=await pos(); await pg.keyboard.up("KeyW")
        await pg.screenshot(timeout=240000, path=f"{OUT}/4_stairs_top.png")
        # ramp
        await pg.evaluate("game.hero.controller.setPosition(new game.hero.position.constructor(-12,1.0,-1)); game.cam.yaw=0")
        await pg.wait_for_timeout(400)
        await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(4500); r["ramp"]=await pos(); await pg.keyboard.up("KeyW")
        # camera vs wall: wall at z=-16, stand in front facing +z so camera is pushed into wall
        await pg.evaluate("game.hero.controller.setPosition(new game.hero.position.constructor(0,1.0,-14.6)); game.cam.yaw=0; game.cam.pitch=0.2")
        await pg.wait_for_timeout(800); r["camWall"]=await pg.evaluate("(()=>{const c=game.cam.camera.position;return {z:+c.z.toFixed(2)}})()")
        await pg.screenshot(timeout=240000, path=f"{OUT}/5_wall.png")
        # crates
        await pg.evaluate("game.hero.controller.setPosition(new game.hero.position.constructor(5.1,1.0,-6)); game.cam.yaw=0; game.cam.pitch=0.3")
        await pg.wait_for_timeout(400)
        before=await pg.evaluate("game.scene.getMeshByName('crate1').position.z")
        await pg.keyboard.down("KeyW"); await pg.wait_for_timeout(2500); await pg.keyboard.up("KeyW")
        after=await pg.evaluate("game.scene.getMeshByName('crate1').position.z")
        r["crate1_z"]=[round(before,2),round(after,2)]
        await pg.screenshot(timeout=240000, path=f"{OUT}/6_crates.png")
        # look around view
        await pg.evaluate("game.hero.controller.setPosition(new game.hero.position.constructor(0,1.0,-3)); game.cam.yaw=Math.PI*0.85; game.cam.pitch=0.05")
        await pg.wait_for_timeout(800); await pg.screenshot(timeout=240000, path=f"{OUT}/7_vista.png")
        print(json.dumps(r,indent=1)); print("\n".join(l for l in logs if "error" in l.lower() or "PAGEERROR" in l)[:3000])
        await b.close()
asyncio.run(main())
