// ─────────────────────────────────────────────────────────────────────────────
// Turns the downloaded Quaternius packs into the files in src/assets/people/.
// Only needed again when we want other animations or hairstyles. Run it outside the repo:
//   npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
//   node build-people.mjs <folder with the Quaternius files> <output folder>
//
// man.glb and woman.glb: a body, eyes and every hairstyle. man.glb also holds all animations;
// both bodies have the same skeleton, so they work for either.
// man-regions.png says which piece of clothing covers each spot of the skin picture. The game
// colors those pieces when it dresses someone (src/people/). That's why there is only one body
// here and a whole town in the game.
// ─────────────────────────────────────────────────────────────────────────────
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, resample, textureCompress, unpartition } from "@gltf-transform/functions";
import sharp from "sharp";

const CLIPS = {
  UAL1_Standard: { Idle: "Sword_Idle", Walk: "Walk_Loop", Run: "Jog_Fwd_Loop", Sprint: "Sprint_Loop", JumpStart: "Jump_Start", JumpLoop: "Jump_Loop", JumpLand: "Jump_Land",
    Aim: "Pistol_Aim_Neutral", Shoot: "Pistol_Shoot", Dodge: "Roll", Cast: "Spell_Simple_Shoot", Hurt: "Hit_Chest", Death: "Death01",
    Stand: "Idle_Loop", Talk: "Idle_Talking_Loop", Dance: "Dance_Loop", Sit: "Sitting_Idle_Loop", Punch: "Punch_Cross", Fix: "Fixing_Kneeling" },
  UAL2_Standard: { Slash1: "Sword_Regular_A", Slash2: "Sword_Regular_B", Slash3: "Sword_Regular_C", Heavy: "Sword_Heavy_Combo", Block: "Sword_Block",
    FoldArms: "Idle_FoldArms_Loop", ShakeHead: "Idle_No_Loop", Nod: "Yes", Zombie: "Zombie_Walk_Fwd_Loop", Phone: "Idle_TalkingPhone_Loop" },
};
const HAIR = ["Beard", "Buns", "Buzzed", "Long", "SimpleParted"];

const [dir, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** Which clothing covers each pixel: 0 skin, 1 shirt, 2 trousers, 3 gloves, 4 boots, 5 trim, 6 lower sleeves. Stored times 40. */
async function regions(node, file, belt) {
  const joints = node.getSkin().listJoints().map((j) => j.getName());
  const body = node.getMesh().listPrimitives()[0];
  const [bone, weight, position, uv] = ["JOINTS_0", "WEIGHTS_0", "POSITION", "TEXCOORD_0"].map((a) => body.getAttribute(a));
  const groups = [/^(head|neck)/i, /^(hand|index|middle|ring|pinky|thumb)/, /^(foot|ball|calf)/, /^(pelvis|thigh)/, /^lowerarm/, /^(spine|clavicle|upperarm)/];
  const vertex = (v) => {
    const b = bone.getElement(v, []);
    const w = weight.getElement(v, []);
    return [position.getElement(v, [])[1], ...groups.map((g) => w.reduce((sum, x, k) => sum + (g.test(joints[b[k]]) ? x : 0), 0))];
  };
  const size = 1024;
  const data = new Uint8Array(size * size);
  const index = body.getIndices();
  for (let t = 0; t < index.getCount(); t += 3) {
    const v = [0, 1, 2].map((k) => index.getScalar(t + k));
    const [a, b, c] = v.map((i) => uv.getElement(i, []).map((x) => (x - Math.floor(x)) * size));
    const values = v.map(vertex);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (!area) continue;
    // Every pixel of this triangle, and three around it so no skin shows at the seams.
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])) - 3; y <= Math.max(a[1], b[1], c[1]) + 3; y++) {
      for (let x = Math.floor(Math.min(a[0], b[0], c[0])) - 3; x <= Math.max(a[0], b[0], c[0]) + 3; x++) {
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const wb = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / area;
        const wc = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / area;
        const margin = Math.min(0.9, (3 * Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1]))) / Math.abs(area));
        const inside = wb >= 0 && wc >= 0 && wb + wc <= 1;
        if (!inside && (wb < -margin || wc < -margin || wb + wc > 1 + margin || data[y * size + x])) continue;
        const [height, head, hand, foot, hips, forearm] = values[0].map((n, k) => n + wb * (values[1][k] - n) + wc * (values[2][k] - n));
        if (head > 0.5) continue;
        const low = foot > 0.5;
        const isTrim = (hips > 0.3 && Math.abs(height - belt) < 0.025) || (low && height > 0.36 && height < 0.385);
        const region = hand > 0.5 ? 3 : isTrim ? 5 : low && height < 0.37 ? 4 : height < belt && hips + foot > 0.35 ? 2 : forearm > 0.5 ? 6 : 1;
        data[y * size + x] = region * 40;
      }
    }
  }
  await sharp(data, { raw: { width: size, height: size, channels: 1 } }).png({ palette: true, colours: 8, dither: 0 }).toFile(`${out}/${file}`);
}

/** Hair comes in files of its own, on the same skeleton but with the bones in another order. */
async function addHair(doc, name, skin, buffer) {
  const from = await io.read(`${dir}/Hair_${name}.gltf`);
  const copy = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buffer);
  const source = from.getRoot().listNodes().find((n) => n.getMesh());
  const ours = skin.listJoints().map((j) => j.getName());
  const order = source.getSkin().listJoints().map((j) => ours.indexOf(j.getName()));
  const mesh = doc.createMesh(`Hair_${name}`);
  for (const p of source.getMesh().listPrimitives()) {
    const long = p.getMaterial().getName() === "MI_Hair_2";
    const prim = doc.createPrimitive().setMaterial(hairMaterial(doc, long ? "Hair2" : "Hair1")).setIndices(copy(p.getIndices()));
    for (const a of p.listSemantics()) if (a !== "TANGENT") prim.setAttribute(a, copy(p.getAttribute(a)));
    const j = prim.getAttribute("JOINTS_0");
    j.setArray(Uint16Array.from(j.getArray(), (i) => Math.max(0, order[i])));
    mesh.addPrimitive(prim);
  }
  doc.getRoot().listScenes()[0].addChild(doc.createNode(`Hair_${name}`).setMesh(mesh).setSkin(skin));
}

const strands = {};
for (const [name, file] of [["Hair1", "T_Hair_1_BaseColor.png"], ["Hair2", "T_Hair_2_BaseColor.png"]]) {
  // A light gray picture times a color, so hair can have any color.
  strands[name] = await sharp(`${dir}/${file}`).removeAlpha().grayscale().normalise().linear(0.5, 125).toColourspace("srgb").resize(256).png().toBuffer();
}
function hairMaterial(doc, name) {
  const known = doc.getRoot().listMaterials().find((m) => m.getName() === name);
  if (known) return known;
  const picture = doc.createTexture(name).setImage(strands[name]).setMimeType("image/png");
  return doc.createMaterial(name).setBaseColorTexture(picture).setRoughnessFactor(0.75).setMetallicFactor(0).setDoubleSided(true);
}

for (const [who, file, bodyName, belt] of [["man", "Superhero_Male_FullBody", "SuperHero_Male", 1.01], ["woman", "Superhero_Female_FullBody", "Superhero_Female", 0.99]]) {
  const doc = await io.read(`${dir}/${file}.gltf`);
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0];
  const body = root.listNodes().find((n) => n.getName() === bodyName);
  const skin = body.getSkin();
  await regions(body, `${who}-regions.png`, belt);
  body.setName("Body");
  body.getMesh().listPrimitives()[0].getMaterial().setName("Body").setBaseColorTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8);
  const brows = root.listNodes().find((n) => n.getName() === "Eyebrows");
  for (const p of brows.getMesh().listPrimitives()) p.setMaterial(hairMaterial(doc, p.getMaterial().getName() === "MI_Hair_2" ? "Hair2" : "Hair1"));
  for (const m of root.listMaterials()) if (m.getName() === "MI_Eyes") m.setName("Eyes").setNormalTexture(null);
  for (const h of HAIR) if (who === "man" || h !== "Beard") await addHair(doc, h, skin, buffer);
  if (who === "man") {
    const bones = new Map(root.listNodes().map((n) => [n.getName(), n]));
    const copy = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buffer);
    for (const [lib, names] of Object.entries(CLIPS)) {
      const library = await io.read(`${dir}/${lib}.glb`);
      for (const [ours, theirs] of Object.entries(names)) {
        const from = library.getRoot().listAnimations().find((a) => a.getName() === theirs);
        const to = doc.createAnimation(ours);
        for (const channel of from.listChannels()) {
          const bone = bones.get(channel.getTargetNode().getName());
          const path = channel.getTargetPath();
          // Only the hips really move. Copying other bone positions would give everyone the mannequin's proportions.
          if (!bone || path === "scale" || (path === "translation" && !["root", "pelvis"].includes(bone.getName()))) continue;
          const s = channel.getSampler();
          const sampler = doc.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation());
          to.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(bone).setTargetPath(path).setSampler(sampler));
        }
      }
    }
  }
  await doc.transform(resample(), dedup(), prune({ keepLeaves: true }), unpartition(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024], quality: 80, slots: /normal/ }),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [256, 256], quality: 85, slots: /baseColor/ }));
  await io.write(`${out}/${who}.glb`, doc);
}

for (const [who, light] of [["man", "T_Superhero_Male_Light.png"], ["woman", "T_Superhero_Female_Light_BaseColor.png"]]) {
  await sharp(`${dir}/${light}`).resize(1024).removeAlpha().webp({ quality: 82 }).toFile(`${out}/${who}-skin.webp`);
}
