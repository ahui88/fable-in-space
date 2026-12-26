// FACES — a page to look at people up close (faces.html). Pick someone, give them a feeling or a line, and watch.
// It uses the same bodies, actors and numbers as the game, so what looks good here looks good there.

import { FEELINGS, MUSCLES, type Feeling, type Muscle } from "../config/faceData";
import { feelingsOf } from "../config/feelingData";
import { HERO_LOOK, LOOKS, type Look } from "../config/looks";
import { LINES } from "../config/storyData";
import { Color3, Color4, type DirectionalLight, Engine, Mesh, MeshBuilder, Scene, type TransformNode, UniversalCamera, Vector3 } from "../core/babylon";
import { Film } from "../look/film";
import { viewAt } from "../look/viewpoint";
import { Lighting } from "../world/place";
import { loadSurfaces, surface } from "../look/surface";
import { Figure } from "../people/crowd";
import { PeopleModels } from "../people/peopleModels";
import { Performer } from "../people/performer";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const people: Record<string, Look> = { hero: HERO_LOOK, ...LOOKS };
const NAMES = Object.keys(people);
const VIEWS = { Face: [-0.02, 0.62], Half: [-0.22, 1.7], "In the game": [-0.33, 1.95], Whole: [-0.75, 4.4] } as const;

interface Guest {
  figure: Figure;
  actor: Performer;
}

async function start(): Promise<void> {
  const canvas = $<HTMLCanvasElement>("stage");
  const engine = new Engine(canvas, true, { stencil: true, preserveDrawingBuffer: location.hash === "#test" }, false);
  engine.setHardwareScalingLevel(1 / Math.min(1.5, devicePixelRatio || 1));
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.27, 0.19, 0.16, 1);
  const camera = new UniversalCamera("camera", new Vector3(0, 1.7, 1), scene);
  camera.minZ = 0.05;
  camera.fov = 0.55;
  const film = new Film(scene, camera);
  film.setGraphics("light");
  const lighting = new Lighting(scene);
  const sun = lighting.shadows.getLight() as DirectionalLight;
  [sun.orthoLeft, sun.orthoRight, sun.orthoTop, sun.orthoBottom] = [-2.5, 2.5, 2.5, -2.5];
  film.see(viewAt(0));
  lighting.see(viewAt(0));
  lighting.set({ background: [0.5, 0.36, 0.29], fog: { density: 0, color: [0.93, 0.68, 0.52] }, sky: { strength: 1.15, color: [0.9, 0.91, 1], ground: [0.5, 0.34, 0.28] }, sun: { strength: 1.35, color: [1, 0.88, 0.74], direction: [0.55, -0.5, -0.85] } });
  scene.clearColor = new Color4(0.27, 0.19, 0.16, 1);
  await loadSurfaces(scene);
  const floor = MeshBuilder.CreateDisc("floor", { radius: 30, tessellation: 48 }, scene);
  floor.rotation.x = Math.PI / 2;
  floor.receiveShadows = true;
  floor.material = surface("floor", scene, { kind: "ground", scale: 0.5 });
  (floor.material as unknown as { albedoColor: Color3 }).albedoColor = Color3.FromHexString("#8a5238");
  const models = await PeopleModels.load(scene, lighting.shadows);

  const guests = new Map<string, Guest>();
  let who = NAMES.includes(location.search.slice(1)) ? location.search.slice(1) : "dot";
  let view: keyof typeof VIEWS = "Face";
  let yaw = 0.25;
  let line = -1;
  let playing = false;
  /** Set by the tests: exactly this face, nothing else. */
  let fixed: { pulls: Partial<Record<Muscle, number>>; eyes: { side: number; up: number } } | null = null;

  const guest = (): Guest => {
    let g = guests.get(who);
    if (!g) {
      const figure = new Figure(models, people[who], who);
      for (const m of figure.person.meshes) m.receiveShadows = true;
      guests.set(who, (g = { figure, actor: new Performer(who) }));
      g.actor.isListening = true;
    }
    for (const [name, x] of guests) x.figure.root.setEnabled(name === who);
    return g;
  };
  const lines = () => Object.entries(LINES).filter(([, l]) => l.who === (who === "hero" ? "you" : who));

  const say = (n: number): void => {
    const all = lines();
    if (!all.length) return;
    line = (n + all.length) % all.length;
    const [key, l] = all[line];
    const feelings = feelingsOf(key, l.text);
    guest().actor.say(l.text, feelings);
    guest().figure.play("Talk");
    $("line").textContent = l.text;
    $("felt").textContent = feelings.join(", then ");
  };

  const chips = (id: string, names: readonly string[], act: (n: string) => void, now: () => string) => {
    const draw = () => {
      for (const b of $(id).querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.n === now()));
    };
    $(id).replaceChildren(...names.map((n) => {
      const b = document.createElement("button");
      b.dataset.n = b.textContent = n;
      b.onclick = () => {
        act(n);
        draw();
      };
      return b;
    }));
    draw();
  };
  const pick = $<HTMLSelectElement>("who");
  pick.replaceChildren(...NAMES.map((n) => new Option(n[0].toUpperCase() + n.slice(1), n, n === who, n === who)));
  pick.onchange = () => {
    guests.get(who)?.actor.hush();
    who = pick.value;
    line = -1;
    $("line").textContent = $("felt").textContent = "";
    guest();
  };
  let last = "";
  chips("feelings", Object.keys(FEELINGS), (n) => {
    last = n;
    guest().actor.hush();
    guest().actor.feel(n as Feeling, 1, 6);
    $("line").textContent = $("felt").textContent = "";
  }, () => last);
  chips("views", Object.keys(VIEWS), (n) => (view = n as keyof typeof VIEWS), () => view);
  $("say").onclick = () => say(line + 1);
  $("again").onclick = () => say(Math.max(0, line));
  $("play").onclick = () => {
    playing = !playing;
    $("play").setAttribute("aria-pressed", String(playing));
    if (playing) say(line + 1);
  };

  let drag: number | null = null;
  canvas.onpointerdown = (e) => {
    drag = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag === null) return;
    yaw += (e.clientX - drag) * 0.008;
    drag = e.clientX;
  };
  canvas.onpointerup = canvas.onpointercancel = () => (drag = null);

  let [height, away] = [-0.02, 0.62];
  let quiet = 0;
  const middle = Vector3.Zero();
  const frame = (dt: number, draws = true): void => {
    const { figure, actor } = guest();
    const [h, d] = VIEWS[view];
    const t = 1 - Math.exp(-7 * dt);
    height += (h - height) * t;
    away += (d * Math.max(1, (view === "Whole" ? 0.45 : 0.8) / engine.getAspectRatio(camera)) - away) * t;
    // The middle of the face, wherever posture has put it.
    const bone = figure.person.bones.find((b) => b.name === "Head") as TransformNode;
    bone.computeWorldMatrix(true);
    Vector3.LerpToRef(middle, Vector3.TransformCoordinates(new Vector3(0, 0.06, 0.05), bone.getWorldMatrix()), middle.y === 0 ? 1 : 1 - Math.exp(-4 * dt), middle);
    const top = middle.y;
    camera.position.set(middle.x + Math.sin(yaw) * away, top + height + away * 0.03, middle.z + Math.cos(yaw) * away);
    camera.setTarget(new Vector3(middle.x, top + height, middle.z));
    const c = camera.position;
    if (!actor.isSpeaking) {
      if (quiet === 0) figure.play("Stand");
      quiet += dt;
      if (playing && quiet > 2.2) say(line + 1);
    } else quiet = 0;
    figure.update(dt, actor, { side: (-Math.atan2(c.x, c.z) * 180) / Math.PI, up: (Math.atan2(c.y - top, away) * 180) / Math.PI, distance: away }, !fixed);
    if (fixed) figure.person.face().pose({ ...(Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>), ...fixed.pulls }, fixed.eyes);
    if (draws) scene.render();
  };

  Object.assign(window, {
    faces: {
      frame, guest, say, scene, lines,
      show: (o: { who?: string; view?: keyof typeof VIEWS; yaw?: number; fixed?: typeof fixed }) => {
        if (o.who) who = o.who;
        if (o.view) [height, away] = VIEWS[(view = o.view)];
        yaw = o.yaw ?? yaw;
        fixed = o.fixed === undefined ? fixed : o.fixed;
        guest();
        middle.setAll(0);
      },
      /** For scripts/build-faces.py: the faces before any muscle pulls. */
      resting: () => Object.fromEntries((["man", "woman"] as const).map((body) => {
        const p = models.create({ ...(body === "man" ? HERO_LOOK : LOOKS.nessa), beard: body === "man", age: 0, build: 0 }, `resting ${body}`);
        const lips = models.twins(body);
        const out = Object.fromEntries(p.meshes.filter((m) => m instanceof Mesh && m.skeleton && /^(Body|Eyes|Eyebrows|Hair_Beard)$/.test(m.name)).map((m) => {
          const n = m.getTotalVertices() - (m.name === "Body" ? lips.count : 0);
          const back = (i: number) => (m.name === "Body" && i >= n ? lips.low[i - n] : i);
          const take = (kind: string) => Array.from(m.getVerticesData(kind) ?? []).slice(0, n * 3);
          return [m.name, { p: take("position"), n: take("normal"), i: Array.from(m.getIndices() ?? [], back) }];
        }));
        p.root.dispose();
        return [body, out];
      })),
    },
  });
  await scene.whenReadyAsync();
  $("wait").remove();
  engine.resize();
  window.addEventListener("resize", () => engine.resize());
  if (location.hash !== "#test") engine.runRenderLoop(() => frame(Math.min(0.06, engine.getDeltaTime() / 1000)));
}
start().catch((e) => {
  console.error(e);
  $("wait").textContent = "The faces couldn't be loaded here.";
});
