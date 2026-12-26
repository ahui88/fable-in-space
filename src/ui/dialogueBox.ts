// DIALOGUE BOX — shows a conversation: who speaks, the words appearing one by one, your answers.
// Works with mouse, keys (1-4, up/down, Enter) and fingers.

import { CREW, isCrewId } from "../config/crewData";
import { GIFTS } from "../config/loveData";
import { PEOPLE, VOICES, type Choice, type PersonId } from "../config/storyData";
import type { Conversation } from "../story/conversation";
import type { StoryState } from "../story/story";

/** Letters per second. */
const SPEED = 55;

export class DialogueBox {
  private root = document.createElement("div");
  private talk: Conversation | null = null;
  private shown = 0;
  private picked = 0;
  private sinceOpen = 0;
  private lastLine: unknown = null;

  constructor(
    private readonly story: StoryState,
    private readonly mumble: (pitch: number) => void,
    private readonly click: () => void,
    /** The words changed, or it's over (null). */
    private readonly onLine: (who: string | null, line: { key: string; text: string } | null) => void,
    /** You've picked an answer of this kind. */
    private readonly onAnswer: (tone: "good" | "evil" | "funny" | null) => void = () => {},
  ) {
    this.root.id = "talk";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "Conversation");
    this.root.innerHTML = `
      <style>
        #talk { position: fixed; z-index: 6; left: 50%; bottom: calc(26px + env(safe-area-inset-bottom)); transform: translateX(-50%); width: min(760px, calc(100vw - 28px)); display: none; box-sizing: border-box;
          color: #f6ecd9; font: 17px/1.5 Georgia, "Times New Roman", serif; }
        #talk .words { background: #1a1210f0; border: 1px solid #c98a4a; border-radius: 10px; padding: 14px 20px 16px; box-shadow: 0 8px 30px #0008; cursor: pointer; }
        #talk h2 { margin: 0 0 4px; font: 700 14px/1.3 system-ui, sans-serif; color: #ffb866; letter-spacing: .03em; }
        #talk h2 small { font-weight: 400; color: #cbb294; margin-left: 8px; }
        #talk p { margin: 0; min-height: 3em; }
        #talk p span { opacity: 0; }
        #talk .more { float: right; font: 600 12px/1 system-ui, sans-serif; color: #cbb294; margin-top: 6px; visibility: hidden; }
        #talk .done .more { visibility: visible; }
        #talk .answers { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; margin-top: 8px; }
        #talk button { width: 100%; box-sizing: border-box; font: 600 15px/1.35 system-ui, sans-serif; text-align: left; color: #f6ecd9; background: #2a1d18f2; border: 1px solid #6b4a34; border-radius: 8px; padding: 10px 14px; cursor: pointer; display: flex; gap: 10px; align-items: baseline; touch-action: manipulation; }
        #talk button b { color: #ffb866; min-width: 1em; }
        #talk button em { margin-left: auto; font-style: normal; font-weight: 400; font-size: 13px; color: #cbb294; white-space: nowrap; }
        #talk button.picked { background: #4a2f20; border-color: #ffb866; }
        #talk button[disabled] { opacity: .5; }
        @media (max-height: 480px) { #talk { font-size: 15px; bottom: calc(8px + env(safe-area-inset-bottom)); } #talk .words { padding: 8px 14px 9px; } #talk p { min-height: 2.6em; } #talk .answers { gap: 4px; margin-top: 5px; } #talk button { padding: 6px 12px; font-size: 14px; } }
      </style>
      <div class="words"><h2></h2><p></p><div class="more"></div></div>
      <div class="answers"></div>`;
    document.body.append(this.root);
    this.root.querySelector(".words")?.addEventListener("click", () => this.confirm(true));
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (b?.dataset.n) this.choose(Number(b.dataset.n));
    });
  }

  get isOpen(): boolean {
    return this.talk !== null;
  }

  open(talk: Conversation, continueKey: string): void {
    this.talk = talk;
    this.sinceOpen = 0;
    this.root.style.display = "block";
    (this.root.querySelector(".more") as HTMLElement).textContent = continueKey;
    this.draw();
  }

  /** The game waits: step aside for the pause screen. */
  setPaused(on: boolean): void {
    this.root.style.display = this.talk && !on ? "block" : "none";
  }

  close(): void {
    if (!this.talk) return;
    this.talk = null;
    this.lastLine = null;
    this.root.style.display = "none";
    this.onLine(null, null);
  }

  /** A key or mouse button, while the game has the mouse. */
  key(code: string, confirmKeys: readonly string[]): void {
    const choices = this.choices;
    const isConfirm = confirmKeys.includes(code);
    // The player's own key goes on, whatever it is, unless it also picks an answer.
    if (isConfirm && (choices.length === 0 || !this.isAllShown || !/^(Digit|Numpad)\d$/.test(code))) return this.confirm(false);
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    if (digit) return this.choose(Number(digit[1]) - 1);
    if (["ArrowDown", "KeyS"].includes(code) && choices.length) this.pick(this.picked + 1);
    else if (["ArrowUp", "KeyW"].includes(code) && choices.length) this.pick(this.picked - 1);
    else if (["Enter", "NumpadEnter", "Space", "Mouse0"].includes(code)) this.confirm(false);
  }

  update(dt: number): void {
    if (!this.talk?.line) return;
    this.sinceOpen += dt;
    const { text, who } = this.talk.line;
    if (this.shown >= text.length) return;
    const before = Math.floor(this.shown);
    this.shown = Math.min(text.length, this.shown + SPEED * dt);
    const now = Math.floor(this.shown);
    if (Math.floor(before / 4) !== Math.floor(now / 4) && /\w/.test(text[now - 1] ?? "")) this.mumble(VOICES[who]?.pitch ?? PEOPLE[who as PersonId].voice);
    this.reveal();
  }

  private get choices(): Choice[] {
    return this.talk?.choices ?? [];
  }

  private get isAllShown(): boolean {
    return this.shown >= (this.talk?.line?.text.length ?? 0);
  }

  /** @param pointed clicked on the words themselves, not on an answer */
  private confirm(pointed: boolean): void {
    if (!this.talk || this.sinceOpen < 0.15) return; // the click that opened it doesn't count
    if (!this.isAllShown) {
      this.shown = Infinity;
      return this.reveal();
    }
    if (this.choices.length > 0) {
      if (!pointed) this.choose(this.picked);
      return;
    }
    this.click();
    this.talk.next();
    this.draw();
  }

  private choose(n: number): void {
    const c = this.choices[n];
    if (!this.talk || !c || !this.isAllShown) return this.isAllShown ? undefined : this.confirm(true);
    this.click();
    this.onAnswer(c.tone ?? null);
    this.talk.choose(n);
    this.draw();
  }

  private pick(n: number): void {
    const count = this.choices.length;
    this.picked = this.picked < 0 ? (n < this.picked ? count - 1 : 0) : (n + count) % count;
    this.root.querySelectorAll(".answers button").forEach((b, i) => b.classList.toggle("picked", i === this.picked));
  }

  private draw(): void {
    const line = this.talk?.line;
    if (!line) return this.close();
    if (line !== this.lastLine) {
      this.lastLine = line;
      this.shown = 0;
      // A choice that decides the story is never made by pressing on: nothing is picked yet.
      this.picked = this.choices.some((c) => c.event) ? -1 : 0;
    }
    const heading = this.root.querySelector("h2") as HTMLElement;
    const person = line.who in VOICES ? null : PEOPLE[line.who as PersonId];
    const note = line.note?.(this.story);
    heading.textContent = person ? person.name : line.who === "you" ? this.story.name : VOICES[line.who].name;
    const job = document.createElement("small");
    job.textContent = note ?? (this.story.aboard && isCrewId(line.who) ? CREW[line.who].job : person?.job) ?? "";
    heading.append(job);
    (this.root.querySelector(".answers") as HTMLElement).replaceChildren(...this.choices.map((c, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.n = String(i);
      b.className = i === this.picked ? "picked" : "";
      const number = document.createElement("b");
      number.textContent = String(i + 1);
      const words = document.createElement("span");
      words.textContent = c.text;
      b.append(number, words);
      const note = document.createElement("em");
      note.textContent = c.note ? c.note(this.story) : c.buy ? `${this.story.price(c.buy)} credits` : c.gift ? `${GIFTS[c.gift].price} credits` : c.tone ? { good: "good", evil: "evil", funny: "cheeky" }[c.tone] : "";
      b.append(note);
      return b;
    }));
    this.reveal();
    this.onLine(line.who, { key: this.talk?.name ?? "", text: line.text });
  }

  /** The hidden rest keeps its space, so the box doesn't grow while they talk. */
  private reveal(): void {
    const text = this.talk?.line?.text ?? "";
    const p = this.root.querySelector("p") as HTMLElement;
    const rest = document.createElement("span");
    rest.textContent = text.slice(Math.floor(this.shown));
    p.replaceChildren(text.slice(0, Math.floor(this.shown)), rest);
    this.root.classList.toggle("done", this.isAllShown && this.choices.length === 0);
    (this.root.querySelector(".answers") as HTMLElement).style.visibility = this.isAllShown ? "visible" : "hidden";
  }
}
