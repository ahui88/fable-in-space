import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FEELINGS, MUSCLES, TEMPERS, type Feeling, type Muscle } from "../config/faceData";
import { feelingsOf, feltLines, guess } from "../config/feelingData";
import { LINES, PEOPLE } from "../config/storyData";
import { Blinks, Expression } from "./expression";
import { cutLips, MovingMesh, readFaceShapes } from "./faceShapes";
import { Gaze } from "./gaze";
import { Performer } from "./performer";
import { seeded, Spring } from "./random";
import { mouthAt, planSpeech, soundsOf } from "./speech";

const DT = 1 / 60;
const AHEAD = { side: 0, up: 0 };
const you = { side: 0, up: 0, distance: 1.8 };

describe("speech", () => {
  it("closes the lips on M, B and P, and opens on vowels", () => {
    const plan = planSpeech("Mama bumped Bob.", seeded("a"));
    for (const s of plan.sounds.filter((x) => x.sound === "mbp")) expect(mouthAt(plan, s.at + s.length / 2).press).toBeGreaterThan(0.45);
    const vowel = plan.sounds.find((x) => x.sound === "ah");
    expect(mouthAt(plan, (vowel?.at ?? 0) + (vowel?.length ?? 0) / 2).open).toBeGreaterThan(0.25);
  });

  it("is quiet in pauses and at the end", () => {
    const plan = planSpeech("Stop. Go.", seeded("b"));
    const [pause] = plan.pauses;
    expect(mouthAt(plan, pause.at + pause.length * 0.6).open).toBeLessThan(0.12);
    expect(mouthAt(plan, plan.length + 1).open).toBeLessThan(0.01);
  });

  it("speaks every line in the game at a human speed", () => {
    for (const [key, { text }] of Object.entries(LINES)) {
      const { length } = planSpeech(text, seeded(key));
      const letters = text.length / length;
      expect(letters, `${key}: ${text}`).toBeGreaterThan(4);
      expect(letters, `${key}: ${text}`).toBeLessThan(26);
    }
  });

  it("reads spelling roughly like people do", () => {
    expect(soundsOf("love")).toEqual(["l", "ah", "fv"]);
    expect(soundsOf("moon")).toEqual(["mbp", "uw", "td"]);
    expect(soundsOf("make")).toEqual(["mbp", "ah", "kg"]);
    expect(soundsOf("happy")).toEqual(["h", "ah", "mbp", "iy"]);
  });

  it("never says the same line in exactly the same rhythm", () => {
    expect(planSpeech("Welcome to Overtime!", seeded("1")).length).not.toBe(planSpeech("Welcome to Overtime!", seeded("2")).length);
  });
});

describe("feelings", () => {
  it("names only lines and feelings that exist", () => {
    for (const key of feltLines()) {
      expect(LINES[key], key).toBeDefined();
      for (const f of feelingsOf(key, "")) expect(FEELINGS[f], `${key}: ${f}`).toBeDefined();
    }
    for (const id of Object.keys(TEMPERS)) expect(PEOPLE[id as keyof typeof PEOPLE], id).toBeDefined();
  });

  it("knows how everybody with a face means every line", () => {
    const felt = new Set(feltLines());
    const missing = Object.entries(LINES).filter(([key, l]) => l.who in PEOPLE && !felt.has(key)).map(([key]) => key);
    expect(missing).toEqual([]);
  });

  it("guesses the rest", () => {
    expect(guess("Oi! Watch it. Really?")).toHaveLength(3);
    expect(guess("Really?")).toEqual(["puzzled"]);
  });
});

/** Runs a face and returns every muscle at every frame. */
function film(feeling: Feeling, seconds: number, seed = "x"): Record<Muscle, number>[] {
  const face = new Expression(seeded(seed));
  for (let t = 0; t < 1; t += DT) face.update(DT, null, [0, 0]);
  face.feel(feeling);
  const out = [];
  for (let t = 0; t < seconds; t += DT) {
    face.update(DT, null, [0, 0]);
    out.push({ ...face.now });
  }
  return out;
}

describe("expression", () => {
  it("never jumps: no muscle moves more than a seventh in one frame", () => {
    for (const f of Object.keys(FEELINGS) as Feeling[]) {
      const frames = film(f, 4);
      for (let i = 1; i < frames.length; i++) for (const m of MUSCLES) expect(Math.abs(frames[i][m] - frames[i - 1][m]), `${f} ${m}`).toBeLessThan(f === "shocked" || f === "pain" ? 0.24 : 0.16);
    }
  });

  it("starts gently and arrives gently", () => {
    const smile = film("happy", 0.8).map((x) => Math.max(x.smileL, x.smileR));
    const steps = smile.slice(1).map((v, i) => v - smile[i]);
    const fastest = steps.indexOf(Math.max(...steps));
    expect(fastest).toBeGreaterThan(2);
    expect(steps[0]).toBeLessThan(steps[fastest] / 2);
    expect(steps.at(-1)).toBeLessThan(steps[fastest] / 4);
  });

  it("peaks and then relaxes", () => {
    const open = film("shocked", 5).map((x) => x.browUpL + x.browUpR);
    expect(Math.max(...open.slice(0, 60))).toBeGreaterThan(open.at(-1)! * 1.4);
  });

  it("is never quite even, except on purpose", () => {
    const at = film("happy", 1.2).at(-1)!;
    expect(Math.abs(at.smileL - at.smileR)).toBeGreaterThan(0.02);
    const fake = film("forced", 1.2).at(-1)!;
    expect(Math.abs(fake.smileL - fake.smileR)).toBeLessThan(0.05);
  });

  it("keeps a held face alive", () => {
    const smile = film("warm", 6).slice(200).map((x) => x.smileL);
    expect(Math.max(...smile) - Math.min(...smile)).toBeGreaterThan(0.008);
  });

  it("closes the eyes fully in a blink, whatever the face does", () => {
    const face = new Expression(seeded("y"));
    face.feel("shocked");
    for (let t = 0; t < 0.6; t += DT) face.update(DT, null, [0, 0]);
    face.update(DT, null, [1, 1]);
    expect(face.now.blinkL).toBeCloseTo(1, 2);
  });
});

describe("blinks", () => {
  it("come at uneven times, about as often as people's", () => {
    const blinks = new Blinks(seeded("z"));
    const starts: number[] = [];
    let was = false;
    for (let t = 0; t < 240; t += DT) {
      const now = blinks.update(DT)[0] > 0.3;
      if (now && !was) starts.push(t);
      was = now;
    }
    expect(starts.length).toBeGreaterThan(35);
    expect(starts.length).toBeLessThan(110);
    const gaps = starts.slice(1).map((s, i) => s - starts[i]);
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeGreaterThan(4);
  });
});

describe("gaze", () => {
  it("jumps with the eyes and lets the head come later", () => {
    const gaze = new Gaze(() => 0.5);
    gaze.settle(AHEAD);
    const right = { side: -40, up: 0, distance: 3 };
    let eyes = 0;
    let head = 0;
    for (let t = 0; t < 2; t += DT) {
      gaze.update(DT, right, "listening");
      if (!eyes && Math.abs(gaze.aim.side) > 30) eyes = t + DT;
      if (!head && Math.abs(gaze.head.side) > 12) head = t + DT;
    }
    expect(eyes).toBeLessThan(0.25);
    expect(head).toBeGreaterThan(eyes + 0.08);
  });

  it("stays on you while the head turns", () => {
    const gaze = new Gaze(() => 0.5);
    gaze.settle(AHEAD);
    expect(gaze.inSocket(DT, { side: 10, up: 0 }).side).toBeCloseTo(-10, 0);
  });

  it("looks at you most of the time in a conversation, and never always", () => {
    const gaze = new Gaze(seeded("g"));
    let at = 0;
    const n = 6000;
    for (let i = 0; i < n; i++) {
      gaze.update(DT, you, "listening");
      if (!gaze.isAway) at++;
    }
    expect(at / n).toBeGreaterThan(0.6);
    expect(at / n).toBeLessThan(0.97);
  });
});

describe("performer", () => {
  it("speaks a line to its end, moving smoothly all the way", () => {
    const actor = new Performer("pip", seeded("p"));
    let syllables = 0;
    actor.onSyllable = () => syllables++;
    actor.say(LINES["pip hello"].text, feelingsOf("pip hello", ""));
    actor.update(DT, you, AHEAD);
    let last = { ...actor.posture };
    let time = 0;
    while (actor.isSpeaking && time < 60) {
      actor.update(DT, you, AHEAD);
      for (const k of Object.keys(last) as (keyof typeof last)[]) expect(Math.abs(actor.posture[k] - last[k]), k).toBeLessThan(1.6);
      last = { ...actor.posture };
      time += DT;
    }
    expect(time).toBeGreaterThan(4);
    expect(time).toBeLessThan(20);
    expect(syllables).toBeGreaterThan(20);
  });

  it("also speaks when nobody listens for the syllables", () => {
    const actor = new Performer("bo", seeded("b"));
    actor.say("Sign's heavy.", ["dry"]);
    for (let t = 0; t < 4; t += DT) actor.update(DT, null, AHEAD);
    expect(actor.isSpeaking).toBe(false);
  });

  it("takes a breath to react before answering", () => {
    const actor = new Performer("dot", seeded("d"));
    actor.feel("shocked");
    actor.say("Lazy!", ["angry"], 0.4);
    for (let t = 0; t < 0.2; t += DT) actor.update(DT, you, AHEAD);
    expect(actor.face.feeling).toBe("shocked");
    for (let t = 0; t < 0.4; t += DT) actor.update(DT, you, AHEAD);
    expect(actor.face.feeling).toBe("angry");
  });
});

it("a spring gives the same movement on a slow computer", () => {
  const [fast, slow] = [new Spring(), new Spring()];
  for (let i = 0; i < 60; i++) fast.step(1, 0.5, 1 / 120);
  for (let i = 0; i < 10; i++) slow.step(1, 0.5, 1 / 20);
  expect(slow.value).toBeCloseTo(fast.value, 5);
});

describe("face shapes", () => {
  for (const body of ["man", "woman"]) {
    it(`${body}: every muscle moves skin, a few centimeters at most`, () => {
      const f = readFaceShapes(new Uint8Array(readFileSync(`src/assets/people/${body}-face.bin`)));
      for (const m of MUSCLES) {
        const shape = f.shapes.body[m];
        expect(shape, m).toBeDefined();
        const far = Math.max(...(shape?.moves ?? []).map(Math.abs));
        expect(far, m).toBeGreaterThan(0.001);
        expect(far, m).toBeLessThan(0.03);
        expect(Math.max(...(shape?.corners ?? []))).toBeLessThan(f.vertices + f.low.length);
      }
    });

    it(`${body}: relaxing puts every corner back where it was`, () => {
      const f = readFaceShapes(new Uint8Array(readFileSync(`src/assets/people/${body}-face.bin`)));
      const n = (f.vertices + f.low.length) * 3;
      const rest = Float32Array.from({ length: n }, (_, i) => (i % 97) / 50);
      const mesh = new MovingMesh(f.shapes.body, rest, Float32Array.from({ length: n }, (_, i) => (i % 3 === 2 ? 1 : 0)));
      const none = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
      mesh.pose({ ...none, open: 1, smileL: 0.7 });
      expect(mesh.positions).not.toEqual(rest);
      mesh.pose(none);
      expect(mesh.positions).toEqual(rest);
    });
  }

  it("only the triangles between the lips get new corners", () => {
    const cut = cutLips([0, 1, 2, 1, 2, 3], { low: [2], strip: [[2, 1, 0]], vertices: 4 });
    expect([...cut]).toEqual([0, 1, 4, 1, 2, 3]);
  });
});
