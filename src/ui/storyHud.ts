// STORY HUD — the quest, the way to it, what you can use, what people shout, and what the galaxy thinks.

import type { Vector3 } from "../core/babylon";
import type { ToScreen } from "./hud";

export interface StoryInfo {
  quest: string;
  objective: string;
  /** The main quest, while a job is in the way. */
  also: string;
  fighting: boolean;
  credits: number;
  title: string;
  /** -100..100 */
  good: number;
  /** "F  Talk to Dot", or nothing. */
  use: string;
  /** Where to go, and how far that is. */
  marks: { at: Vector3; meters: number }[];
  /** During talks and cutscenes everything steps aside. */
  hidden: boolean;
}

interface Bubble {
  el: HTMLElement;
  at: () => Vector3;
  left: number;
}

export class StoryHud {
  private root = document.createElement("div");
  private bubbles = new Map<string, Bubble>();
  private marks: HTMLElement[] = [];
  private last = "";

  constructor() {
    this.root.id = "story";
    this.root.innerHTML = `
      <style>
        #story { position: fixed; z-index: 5; inset: 0; pointer-events: none; overflow: hidden; color: #fff4e2; font: 14px/1.4 system-ui, sans-serif; text-shadow: 0 1px 3px #0009; }
        #story > * { position: absolute; }
        #story .quest { left: calc(18px + env(safe-area-inset-left)); top: calc(16px + env(safe-area-inset-top)); max-width: 300px; padding: 9px 14px 10px; background: #1a121099; border-radius: 8px; border-left: 3px solid #ffb13d; }
        #story .quest b { display: block; color: #ffc880; font-size: 13px; }
        #story .quest span { font-size: 16px; font-weight: 600; }
        #story.flying .quest, #story.flying .use, #story.flying .hint, #story.flying .bubbles, #story.flying .toasts { display: none; }
        #story .quest em { display: block; font-style: normal; font-size: 13px; color: #e2cfb4; margin-top: 3px; } #story .quest em:empty { display: none; }
        #story.touch.fighting .quest { display: none; }
        #story .quest i { display: block; font-style: normal; margin-top: 6px; color: #ffe3ae; }
        #story .use { left: 0; right: 0; bottom: 74px; text-align: center; }
        #story .use span { display: inline-block; background: #1a1210e0; border: 1px solid #c98a4a; border-radius: 8px; padding: 7px 16px; font-weight: 600; text-shadow: none; }
        #story .use:empty { display: none; }
        #story .mark { left: 0; top: 0; display: grid; justify-items: center; font-weight: 700; font-size: 12px; color: #ffdf9a; will-change: transform; }
        #story .mark::before { content: ""; width: 13px; height: 13px; background: #ffb13d; border: 2px solid #3a2415; transform: rotate(45deg); margin-bottom: 6px; }
        #story .bubble { left: 0; top: 0; max-width: 220px; background: #fff6e6; color: #2a1d18; text-shadow: none; border-radius: 10px; padding: 6px 11px; font-weight: 500; font-size: 14px; line-height: 1.3; width: max-content; will-change: transform; }
        #story .toasts { right: calc(18px + env(safe-area-inset-right)); top: 104px; display: grid; gap: 8px; justify-items: end; }
        #story .toast { background: #1a1210e8; border: 1px solid #6b4a34; border-left: 4px solid var(--c, #ffb866); border-radius: 6px; padding: 8px 14px; max-width: 300px; text-shadow: none; animation: toast 5.5s forwards; }
        #story .toast small { display: block; color: #e2cfb4; font-size: 13px; }
        @keyframes toast { 0% { opacity: 0; transform: translateX(30px); } 5%, 88% { opacity: 1; transform: none; } 100% { opacity: 0; } }
        #story .hint { left: 0; right: 0; bottom: 124px; text-align: center; font-size: 15px; font-weight: 600; opacity: 0; transition: opacity .4s; }
        #story .hint span { background: #1a1210c8; border-radius: 8px; padding: 6px 14px; text-shadow: none; }
        #story.hidden .quest, #story.hidden .use, #story.hidden .mark, #story.hidden .hint { visibility: hidden; }
        #story .card { inset: 0; display: none; place-items: center; background: #0d0806d9; pointer-events: auto; cursor: pointer; padding: 24px; text-align: center; }
        #story .card div { max-width: 620px; }
        #story .card.scenic { place-items: end start; text-align: left; background: linear-gradient(#0000 30%, #080503d9 78%); padding: 24px clamp(20px, 6vw, 90px) calc(max(9vh, 34px) + 3vh); text-shadow: 0 1px 12px #000; }
        #story .card h2 { margin: 0 0 12px; font-size: 34px; color: #ffc880; line-height: 1.15; }
        #story .card p { margin: 0 0 14px; font: 20px/1.5 Georgia, serif; }
        #story .card small { color: #cbb294; }
        #story.touch .use { display: none; }
        #story.touch .quest { left: calc(146px + env(safe-area-inset-left)); top: calc(8px + env(safe-area-inset-top)); max-width: 190px; font-size: 12px; padding: 4px 9px 5px; } #story.touch .quest span { font-size: 13px; } #story.touch .quest b { font-size: 11px; }
        #story.touch .toasts { top: 108px; } #story.touch .toast { font-size: 13px; padding: 6px 10px; max-width: 230px; }
        #story.touch .hint { bottom: 56px; font-size: 13px; }
        #story.touch .card h2 { font-size: 24px; } #story.touch .card p { font-size: 16px; }
        @media (orientation: portrait) { #story.touch .quest { top: calc(56px + env(safe-area-inset-top)); max-width: 220px; } #story.touch .toasts { top: 206px; } #story.touch .hint { bottom: 280px; } }
        #story .curtain { z-index: 2; inset: 0; display: grid; place-items: center; text-align: center; background: #07050b; opacity: 0; visibility: hidden; transition: opacity .3s, visibility 0s .3s; padding: 24px; }
        #story .curtain.on { opacity: 1; visibility: visible; transition: opacity .3s; }
        #story .curtain h2 { margin: 0 0 8px; font-size: 30px; color: #ffc880; line-height: 1.15; } #story .curtain p { margin: 0; max-width: 520px; font: 18px/1.5 Georgia, serif; } #story .curtain div { position: relative; }
        #story .curtain.fly::before { content: ""; position: absolute; inset: -60%; background: repeating-conic-gradient(from 0deg, #fff0 0 2.4deg, #bcd8ff55 2.6deg 2.8deg, #fff0 3deg 5.5deg, #ffd9a044 5.6deg 5.8deg, #fff0 6deg 9deg); -webkit-mask: radial-gradient(circle, #0000 12%, #000 60%); mask: radial-gradient(circle, #0000 12%, #000 60%); animation: warp 2.4s linear infinite; }
        @keyframes warp { from { transform: scale(.7) rotate(0); } to { transform: scale(1.5) rotate(3deg); } }
        @media (prefers-reduced-motion: reduce) { #story .curtain.fly::before { animation: none; } }
        @media (prefers-reduced-motion: reduce) { #story .toast { animation-timing-function: step-end; } }
      </style>
      <div class="bubbles"></div><div class="quest"><b></b><span></span><em></em><i></i></div><div class="use"></div><div class="hint"><span></span></div><div class="toasts" role="status"></div><div class="card"><div></div></div><div class="curtain"><div><h2></h2><p></p></div></div>`;
    document.body.append(this.root);
  }

  setTouch(on: boolean): void {
    this.root.classList.toggle("touch", on);
  }

  /** In space only the curtain and messages are left. */
  setFlying(on: boolean): void {
    this.root.classList.toggle("flying", on);
  }

  setVisible(on: boolean): void {
    this.root.style.display = on ? "" : "none";
  }

  update(info: StoryInfo, dt: number, toScreen: ToScreen): void {
    const now = JSON.stringify([info.quest, info.objective, info.also, info.fighting, info.credits, info.title, info.good, info.use, info.hidden]);
    if (now !== this.last) {
      this.last = now;
      this.text(".quest b", info.quest);
      this.text(".quest span", info.objective);
      this.text(".quest em", info.also);
      this.root.classList.toggle("fighting", info.fighting);
      const morals = info.good >= 25 ? "Good" : info.good <= -25 ? "Wicked" : "Undecided";
      this.text(".quest i", `${info.credits} credits · ${info.title} · ${morals}`);
      this.root.classList.toggle("hidden", info.hidden);
      const use = this.root.querySelector(".use") as HTMLElement;
      use.replaceChildren();
      if (info.use) {
        const s = document.createElement("span");
        s.textContent = info.use;
        use.append(s);
      }
    }
    this.drawMarks(info.hidden ? [] : info.marks, toScreen);
    for (const [who, b] of this.bubbles) {
      b.left -= dt;
      const p = b.left > 0 ? toScreen(b.at()) : null;
      b.el.style.visibility = p ? "visible" : "hidden";
      if (p) b.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      if (b.left <= 0) {
        b.el.remove();
        this.bubbles.delete(who);
      }
    }
  }

  /** The way to go: over the spot, or at the edge of the screen when it's elsewhere. */
  private drawMarks(marks: StoryInfo["marks"], toScreen: ToScreen): void {
    while (this.marks.length < marks.length) {
      const el = document.createElement("div");
      el.className = "mark";
      this.root.append(el);
      this.marks.push(el);
    }
    this.marks.forEach((el, i) => {
      const m = marks[i];
      el.style.display = m ? "grid" : "none";
      if (!m) return;
      const p = toScreen(m.at);
      const [w, h] = [innerWidth, innerHeight];
      // Behind you: at the bottom edge, on the side you'd turn to.
      const x = Math.min(w - 40, Math.max(40, p ? p.x : w / 2));
      const low = h - (w < h && this.root.classList.contains("touch") ? 300 : 150); // clear of the buttons
      const y = p ? Math.min(low, Math.max(90, p.y)) : low;
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      const words = p ? `${Math.round(m.meters)} m` : `behind you · ${Math.round(m.meters)} m`;
      if (el.textContent !== words) el.textContent = words;
    });
  }

  /** Someone says something in passing. */
  say(who: string, words: string, at: () => Vector3, seconds = 1.6 + words.length * 0.05): void {
    this.bubbles.get(who)?.el.remove();
    const el = document.createElement("div");
    el.className = "bubble";
    el.style.position = "absolute";
    el.style.visibility = "hidden";
    el.textContent = words;
    this.root.querySelector(".bubbles")?.append(el);
    this.bubbles.set(who, { el, at, left: seconds });
  }

  /** Somewhere else, nobody is still saying what they said here. */
  hush(): void {
    for (const { el } of this.bubbles.values()) el.remove();
    this.bubbles.clear();
  }

  isSaying(who: string): boolean {
    return this.bubbles.has(who);
  }

  /** @param kind a new message of this kind replaces the old one */
  toast(title: string, detail: string, color = "#ffb866", kind = ""): void {
    const box = this.root.querySelector(".toasts") as HTMLElement;
    const el = document.createElement("div");
    el.className = "toast";
    if (kind) {
      for (const old of box.querySelectorAll(`[data-kind="${kind}"]`)) old.remove();
      el.dataset.kind = kind;
    }
    el.style.setProperty("--c", color);
    el.textContent = title;
    if (detail) {
      const small = document.createElement("small");
      small.textContent = detail;
      el.append(small);
    }
    box.append(el);
    while (box.children.length > 4) box.firstElementChild?.remove();
    setTimeout(() => el.remove(), 5500);
  }

  private hintTimer = 0;
  hint(words: string, seconds = 6): void {
    this.text(".hint span", words);
    const el = this.root.querySelector(".hint") as HTMLElement;
    el.style.opacity = words ? "1" : "0";
    clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => (el.style.opacity = "0"), seconds * 1000);
  }

  /** A page of text over everything. Continues with a click or any key. */
  card(title: string, text: string, more: string, isScenic = false): void {
    const box = this.root.querySelector(".card") as HTMLElement;
    box.classList.toggle("scenic", isScenic);
    const inner = box.firstElementChild as HTMLElement;
    inner.replaceChildren();
    if (title) inner.append(Object.assign(document.createElement("h2"), { textContent: title }));
    inner.append(Object.assign(document.createElement("p"), { textContent: text }), Object.assign(document.createElement("small"), { textContent: more }));
    box.style.display = "grid";
  }

  /** Everything goes dark, `work` happens where nobody can see it, and the light comes back when it's done. */
  async curtain(title: string, text: string, isFlight: boolean, work: () => void | Promise<unknown>, isSudden = false): Promise<void> {
    const el = this.root.querySelector(".curtain") as HTMLElement;
    this.text(".curtain h2", title);
    this.text(".curtain p", text);
    el.classList.toggle("fly", isFlight);
    el.style.transition = isSudden ? "none" : "";
    el.classList.add("on");
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    await wait(isFlight ? 2600 : 420);
    await work();
    await wait(isFlight ? 300 : 350); // the first pictures of a new place are slow
    el.style.transition = "";
    el.classList.remove("on");
  }

  closeCard(): void {
    (this.root.querySelector(".card") as HTMLElement).style.display = "none";
  }

  /** For fingers and free mice: a click on the card itself. */
  listenForCard(onClick: () => void): void {
    (this.root.querySelector(".card") as HTMLElement).onclick = onClick;
  }

  private text(selector: string, words: string): void {
    (this.root.querySelector(selector) as HTMLElement).textContent = words;
  }
}
