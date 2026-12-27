# FURNITURE: saves the ship's furniture as the game builds it, so that it can block the light. Usage: python3 save-furniture.py <game URL, e.g. of `npm run dev`>
# Needs playwright and google-chrome, like the browser tests.
import asyncio, json, sys
from playwright.async_api import async_playwright

COLLECT = """() => {
  const V = game.hero.feet.constructor, p = [], i = [], c = [];
  for (const m of game.scene.meshes) {
    // Parties, trophies and other things that come and go throw no shadow into the picture.
    if (m.material?.name !== 'ship furniture' || (m.parent && !/^group (hold|below|above|bridge)$/.test(m.parent.name))) continue;
    const at = m.getVerticesData('position'), color = m.getVerticesData('color'), before = p.length / 3, world = m.computeWorldMatrix(true);
    for (let k = 0; k < at.length / 3; k++) {
      const v = V.TransformCoordinates(new V(...at.slice(k * 3, k * 3 + 3)), world);
      p.push(+(v.x - 600).toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3));
      c.push(...Array.from(color.slice(k * 4, k * 4 + 3), (n) => +n.toFixed(2)));
    }
    for (const n of m.getIndices()) i.push(n + before);
  }
  const lamps = game.scene.lights.filter((l) => l.name === 'ship lamp' && l.isEnabled()).map((l) => [+(l.position.x - 600).toFixed(2), +l.position.y.toFixed(2), +l.position.z.toFixed(2), l.diffuse.r, l.diffuse.g, l.diffuse.b, l.intensity]);
  return { p, i, c, lamps };
}"""

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        g = await b.new_page()
        await g.goto(sys.argv[1]); await g.wait_for_selector("text=Settings", timeout=120000)
        await g.click("text=New game"); await g.click("text=Begin"); await g.wait_for_function("window.game?.director && game.input.hasMouse", timeout=60000)
        await g.evaluate("game.film.setGraphics('full'); game.director.jump('ship')"); await g.wait_for_timeout(3000)
        found = await g.evaluate(COLLECT); json.dump(found, open("furniture.json", "w"), separators=(",", ":")); print(len(found["i"]) // 3, "triangles,", len(found["lamps"]), "lamps")
        await b.close()

asyncio.run(main())
