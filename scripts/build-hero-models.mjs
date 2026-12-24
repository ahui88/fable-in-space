// ─────────────────────────────────────────────────────────────────────────────
// Turns the downloaded character packs into the two small files in src/assets/models/.
// Only needed again when we want different animations. Run it outside the repo:
//   npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp
//   node build-hero-models.mjs <kaykit Rogue.glb> <folder with the Quaternius files> <output folder>
//
// Both heroes get the same animation names, so the game doesn't care which one it shows.
// ─────────────────────────────────────────────────────────────────────────────
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, resample, textureCompress, unpartition } from "@gltf-transform/functions";
import sharp from "sharp";

const KAYKIT = {
  Idle: "Idle", Walk: "Walking_A", Run: "Running_A", Sprint: "Running_B", JumpStart: "Jump_Start", JumpLoop: "Jump_Idle", JumpLand: "Jump_Land",
  Slash1: "1H_Melee_Attack_Slice_Diagonal", Slash2: "1H_Melee_Attack_Slice_Horizontal", Slash3: "1H_Melee_Attack_Chop",
  Aim: "1H_Ranged_Aiming", Shoot: "1H_Ranged_Shoot", Dodge: "Dodge_Forward", Cast: "Spellcast_Shoot", Hurt: "Hit_A", Death: "Death_A", GetUp: "Lie_StandUp",
};
const QUATERNIUS = {
  UAL1_Standard: { Idle: "Sword_Idle", Walk: "Walk_Loop", Run: "Jog_Fwd_Loop", Sprint: "Sprint_Loop", JumpStart: "Jump_Start", JumpLoop: "Jump_Loop", JumpLand: "Jump_Land",
    Aim: "Pistol_Aim_Neutral", Shoot: "Pistol_Shoot", Dodge: "Roll", Cast: "Spell_Simple_Shoot", Hurt: "Hit_Chest", Death: "Death01" },
  UAL2_Standard: { Slash1: "Sword_Regular_A", Slash2: "Sword_Regular_B", Slash3: "Sword_Regular_C", Heavy: "Sword_Heavy_Combo", GetUp: "LayToIdle", Block: "Sword_Block" },
};

const [kaykitFile, quaterniusDir, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

async function finish(doc, file, size) {
  await doc.transform(resample(), dedup(), prune(), unpartition(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [size, size], quality: 85 }));
  await io.write(`${out}/${file}`, doc);
}

function keepAnimations(doc, names) {
  const wanted = new Map(Object.entries(names).map(([ours, theirs]) => [theirs, ours]));
  for (const a of doc.getRoot().listAnimations()) {
    if (wanted.has(a.getName())) a.setName(wanted.get(a.getName()));
    else a.dispose();
  }
}

// ── The space suit: off-white with orange and slate, like our placeholder hero. ──
const SUIT = [225, 228, 236], ORANGE = [242, 140, 51], SLATE = [62, 68, 86];

/** KayKit's colors sit in one picture of 8 x 4 swatches. Repaint the ones its clothes use, keeping their shading. */
async function recolor(texture) {
  const swatches = { "0,1": SUIT, "7,1": SUIT, "1,1": ORANGE, "6,0": ORANGE, "5,0": SLATE, "5,2": SLATE, "3,2": SLATE };
  const { data, info } = await sharp(texture.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const color = swatches[`${Math.floor((x / info.width) * 8)},${Math.floor((y / info.height) * 4)}`];
      if (!color) continue;
      const shade = 1.05 - 0.35 * (((y / info.height) * 4) % 1);
      for (let i = 0; i < 3; i++) data[(y * info.width + x) * 3 + i] = Math.min(255, color[i] * shade);
    }
  }
  texture.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType("image/png");
}

/** The Quaternius body wears underwear. Paint a suit onto its skin picture, everywhere below the neck. */
async function dress(doc) {
  const node = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === "SuperHero_Male");
  const joints = node.getSkin().listJoints().map((j) => j.getName());
  const body = node.getMesh().listPrimitives()[0];
  const [bone, weight, position, uv] = ["JOINTS_0", "WEIGHTS_0", "POSITION", "TEXCOORD_0"].map((a) => body.getAttribute(a));
  // How much each vertex belongs to the head, the hands, the feet and lower legs, or the middle.
  const groups = [/^(head|neck)/i, /^(hand|index|middle|ring|pinky|thumb)/, /^(foot|ball|calf)/, /^(pelvis|spine|thigh)/];
  const vertex = (v) => {
    const b = bone.getElement(v, []);
    const w = weight.getElement(v, []);
    const share = groups.map((g) => w.reduce((sum, x, k) => sum + (g.test(joints[b[k]]) ? x : 0), 0));
    return [position.getElement(v, [])[1], ...share];
  };
  const texture = body.getMaterial().getBaseColorTexture();
  const size = 1024;
  const { data } = await sharp(texture.getImage()).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const index = body.getIndices();
  for (let t = 0; t < index.getCount(); t += 3) {
    const v = [0, 1, 2].map((k) => index.getScalar(t + k));
    const [a, b, c] = v.map((i) => uv.getElement(i, []).map((x) => (x - Math.floor(x)) * size));
    const values = v.map(vertex);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (!area) continue;
    // Every pixel of this triangle, and two around it so no skin shows at the seams.
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])) - 2; y <= Math.max(a[1], b[1], c[1]) + 2; y++) {
      for (let x = Math.floor(Math.min(a[0], b[0], c[0])) - 2; x <= Math.max(a[0], b[0], c[0]) + 2; x++) {
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const wb = ((x + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y + 0.5 - a[1])) / area;
        const wc = ((b[0] - a[0]) * (y + 0.5 - a[1]) - (x + 0.5 - a[0]) * (b[1] - a[1])) / area;
        const margin = Math.min(0.9, (2 * Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1]))) / Math.abs(area));
        if (wb < -margin || wc < -margin || wb + wc > 1 + margin) continue;
        const [height, head, hand, foot, middle] = values[0].map((n, k) => n + wb * (values[1][k] - n) + wc * (values[2][k] - n));
        if (head > 0.5) continue;
        const color = hand > 0.5 || (foot > 0.5 && height < 0.36) ? SLATE : middle > 0.5 && height > 0.985 && height < 1.035 ? ORANGE : foot > 0.5 && height < 0.385 ? ORANGE : SUIT;
        for (let i = 0; i < 3; i++) data[(y * size + x) * 3 + i] = color[i];
      }
    }
  }
  texture.setImage(await sharp(data, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer()).setMimeType("image/png");
}

const HAIR = [92, 58, 40];
const linear = (c) => [...c.map((x) => (x / 255) ** 2.2), 1];

/** Hair becomes a light gray picture times a color, so the game can turn it gray with age. */
async function colorableHair(material) {
  const texture = material.getBaseColorTexture();
  texture.setImage(await sharp(texture.getImage()).removeAlpha().grayscale().normalise().linear(0.5, 125).toColourspace("srgb").png().toBuffer()).setMimeType("image/png");
  material.setName("Hair").setBaseColorFactor(linear(HAIR));
}

/** KayKit's hair is part of the head, painted with the second swatch. Give it a material of its own. */
function splitHair(doc) {
  const head = doc.getRoot().listNodes().find((n) => n.getMesh() && n.getName() === "Rogue_Head");
  const all = head.getMesh().listPrimitives()[0];
  const [index, uv] = [all.getIndices(), all.getAttribute("TEXCOORD_0")];
  const hair = [], rest = [];
  for (let t = 0; t < index.getCount(); t += 3) {
    const v = [0, 1, 2].map((k) => index.getScalar(t + k));
    const [x, y] = uv.getElement(v[0], []);
    (Math.floor(x * 8) === 1 && y < 0.25 ? hair : rest).push(...v);
  }
  const mat = all.getMaterial().clone().setName("Hair").setBaseColorTexture(null).setBaseColorFactor(linear([150, 88, 62]));
  head.getMesh().addPrimitive(all.clone().setMaterial(mat).setIndices(index.clone().setArray(new Uint16Array(hair))));
  all.setIndices(index.clone().setArray(new Uint16Array(rest)));
}

/** Hair comes as a file of its own, on the same skeleton but with the bones in another order. */
async function addHair(doc, file) {
  const from = await io.read(file);
  const source = from.getRoot().listNodes().find((n) => n.getMesh());
  const skin = doc.getRoot().listSkins()[0];
  const ours = skin.listJoints().map((j) => j.getName());
  const order = source.getSkin().listJoints().map((j) => ours.indexOf(j.getName()));
  const mesh = doc.createMesh("Hair");
  for (const p of source.getMesh().listPrimitives()) {
    const prim = doc.createPrimitive().setMaterial(doc.getRoot().listMaterials().find((m) => m.getName() === "MI_Hair_1")).setIndices(copy(p.getIndices()));
    for (const name of p.listSemantics()) prim.setAttribute(name, copy(p.getAttribute(name)));
    const j = prim.getAttribute("JOINTS_0");
    j.setArray(Uint16Array.from(j.getArray(), (i) => Math.max(0, order[i])));
    mesh.addPrimitive(prim);
  }
  const node = doc.createNode("Hair").setMesh(mesh).setSkin(skin);
  doc.getRoot().listScenes()[0].addChild(node);
}

// ── KayKit: one file with everything. Drop the props and the animations we don't use. ──
const kaykit = await io.read(kaykitFile);
for (const node of kaykit.getRoot().listNodes()) if (node.getMesh() && !node.getSkin()) node.dispose();
keepAnimations(kaykit, KAYKIT);
// Its helper bones (for animating in Blender) move nothing.
for (const a of kaykit.getRoot().listAnimations()) for (const c of a.listChannels()) if (/IK|control-/.test(c.getTargetNode().getName())) c.dispose();
await recolor(kaykit.getRoot().listTextures()[0]);
splitHair(kaykit);
await finish(kaykit, "hero-kaykit.glb", 1024);

// ── Quaternius: the body in one file, the animations in two others, all on the same skeleton. ──
const body = await io.read(`${quaterniusDir}/Superhero_Male_FullBody.gltf`);
const bones = new Map(body.getRoot().listNodes().map((n) => [n.getName(), n]));
const buffer = body.getRoot().listBuffers()[0];
const copy = (a) => body.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buffer);
for (const [file, names] of Object.entries(QUATERNIUS)) {
  const library = await io.read(`${quaterniusDir}/${file}.glb`);
  keepAnimations(library, names);
  for (const from of library.getRoot().listAnimations()) {
    const to = body.createAnimation(from.getName());
    for (const channel of from.listChannels()) {
      const bone = bones.get(channel.getTargetNode().getName());
      const path = channel.getTargetPath();
      // Only the hips really move. Copying other bone positions would give our hero the mannequin's proportions.
      if (!bone || path === "scale" || (path === "translation" && !["root", "pelvis"].includes(bone.getName()))) continue;
      const s = channel.getSampler();
      const sampler = body.createAnimationSampler().setInput(copy(s.getInput())).setOutput(copy(s.getOutput())).setInterpolation(s.getInterpolation());
      to.addSampler(sampler).addChannel(body.createAnimationChannel().setTargetNode(bone).setTargetPath(path).setSampler(sampler));
    }
  }
}
await dress(body);
await addHair(body, `${quaterniusDir}/Hair_SimpleParted.gltf`);
await colorableHair(body.getRoot().listMaterials().find((m) => m.getName() === "MI_Hair_1"));
await finish(body, "hero-quaternius.glb", 1024);
