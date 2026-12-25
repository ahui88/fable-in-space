// SHIFT SCREENS — what you see of the two small games: pouring at Gus's and digging at the vein.
// The rules are in story/shifts.ts. Works with keys, mouse and fingers.

import { PAYDAY } from "../config/workData";
import type { SoundName } from "../fx/sounds";
import { BAR, BarShift, MINE, MineShift, POURS } from "../story/shifts";
import type { StoryState } from "../story/story";

export type ShiftKind = "bar" | "mine";
const COLORS = ["#a8642a", "#d8eef2", "#ff9ad0", "#5fd8a0"];
const RESULTS: Record<ShiftKind, [number, string][]> = {
  bar: [[60, "Gus nodded. He's never nodded before."], [35, "Nobody died, and two people said thank you."], [12, "You poured most of it on Bo. He says it's fine."], [0, "Gus has mopped around you, slowly, without a word."]],
  mine: [[60, "The rock would like to know your name. For the complaint."], [35, "A decent day's digging. The day was 40 seconds."], [12, "You've taught that rock a lesson. A short one."], [0, "The rock won. The rock wasn't even trying."]],
};

export class ShiftScreens {
  isOpen = false;
  kind: ShiftKind = "bar";
  bar: BarShift | null = null;
  mine: MineShift | null = null;
  private root = document.createElement("div");
  private result: { pay: number; share: number } | null = null;
  private countdown = 0;
  private shown = "";

  constructor(private readonly story: () => StoryState | null, private readonly play: (sound: SoundName) => void, private readonly onClose: () => void) {
    this.root.id = "shift";
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "A shift of work");
    this.root.style.display = "none";
    document.body.append(this.root);
    // Down, not click: in a game against the clock every tenth counts.
    this.root.addEventListener("pointerdown", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (b?.dataset.pour) this.pour(Number(b.dataset.pour));
      else if (b?.dataset.do === "swing") this.swing();
      else if (!b && this.kind === "mine" && !this.result) this.swing();
    });
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (this.result && performance.now() - this.endedAt < 600) return; // that click was meant for the game
      if (b?.dataset.do === "again") this.open(this.kind);
      if (b?.dataset.do === "close") this.onClose();
    });
    window.addEventListener("keydown", (e) => {
      if (!this.isOpen || e.repeat) return;
      if (e.key === "Escape") return this.onClose();
      if (this.result) return;
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (this.kind === "bar" && digit) this.pour(Number(digit[1]) - 1);
      if (this.kind === "mine" && (e.code === "Space" || e.code === "Enter")) this.swing();
      if (digit || e.code === "Space" || e.code === "Enter") e.preventDefault();
    });
  }

  open(kind: ShiftKind): void {
    this.kind = kind;
    this.isOpen = true;
    this.result = null;
    this.bar = kind === "bar" ? new BarShift() : null;
    this.mine = kind === "mine" ? new MineShift() : null;
    this.countdown = 2.4;
    this.shown = "";
    this.root.style.display = "block";
    this.build();
    this.draw();
  }

  /** Leaving early: you get nothing. Gus was clear about that. */
  close(): void {
    this.isOpen = false;
    this.root.style.display = "none";
  }

  /** Every frame while it's open. */
  update(dt: number): void {
    if (!this.isOpen || this.result) return;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown / 0.8);
      this.countdown -= dt;
      if (Math.ceil(this.countdown / 0.8) !== before) this.play(this.countdown > 0 ? "click" : "quest");
      return this.draw();
    }
    this.bar?.tick(dt);
    if (this.mine?.tick(dt) === "missed") this.react("miss", "clang");
    const game = this.bar ?? this.mine;
    if (game?.isOver) return this.finish(game.earned);
    this.draw();
  }

  private pour(n: number): void {
    if (this.countdown > 0 || !this.bar) return;
    const r = this.bar.pour(n);
    if (r === "right") this.react("", "click");
    if (r === "served") this.react("good", "coins");
    if (r === "spilled") this.react("miss", "clang");
    this.draw();
  }

  private swing(): void {
    if (this.countdown > 0 || !this.mine) return;
    const r = this.mine.swing();
    if (r === "perfect") this.react("great", "heavyHit");
    if (r === "hit") this.react("good", "hit");
    if (r === "missed") this.react("miss", "clang");
    this.draw();
  }

  private react(look: string, sound: SoundName): void {
    this.play(sound);
    const stage = this.root.querySelector(".stage");
    if (!stage || !look) return;
    stage.classList.remove("good", "great", "miss");
    void (stage as HTMLElement).offsetWidth; // restarts the little animation
    stage.classList.add(look);
  }

  private finish(earned: number): void {
    const s = this.story();
    if (!s) return;
    const share = s.work.energy;
    this.result = { pay: s.work.workedShift(this.kind, earned), share };
    this.play(this.result.pay > 0 ? "coins" : "clang");
    const words = RESULTS[this.kind].find(([from]) => earned >= from)?.[1] ?? "";
    (this.root.querySelector(".page") as HTMLElement).innerHTML = `<div class="end"><h1>${this.result.pay} credits</h1><p>${words}</p>
      <p class="small">${share < 1 ? `You were tired: ${Math.round(share * 100)}% pay. ` : ""}${s.work.energy < share || share === 1 ? `Another one now would pay ${Math.round(s.work.energy * 100)}%. You're rested again in ${Math.max(1, Math.ceil(PAYDAY - s.work.clock))} seconds.` : ""}</p>
      <div class="ends"><button type="button" data-do="again">Another one</button><button type="button" data-do="close">That's enough</button></div></div>`;
    this.endedAt = performance.now();
    setTimeout(() => this.result && this.root.querySelector<HTMLElement>("[data-do=close]")?.focus({ preventScroll: true }), 650);
  }
  private endedAt = 0;

  private build(): void {
    const isBar = this.kind === "bar";
    this.root.innerHTML = `
      <style>
        #shift { position: fixed; inset: 0; z-index: 10; overflow: auto; color: #fbeedb; font: 16px/1.45 system-ui, sans-serif; background: #140b08e8; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
        #shift .page { box-sizing: border-box; min-height: 100%; max-width: 640px; margin: 0 auto; display: flex; flex-direction: column; justify-content: center; gap: 14px; padding: calc(14px + env(safe-area-inset-top)) 18px calc(14px + env(safe-area-inset-bottom)); }
        #shift header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; } #shift h1 { margin: 0; font-size: 26px; line-height: 1.15; }
        #shift .score { font-weight: 700; color: #ffd166; } #shift .combo { color: #8ff0a4; min-height: 1.4em; text-align: center; font-weight: 700; margin: 0; }
        #shift .stage { background: #241510; border: 1px solid #6b4a34; border-radius: 12px; padding: 16px; text-align: center; }
        #shift .stage p { margin: 0 0 10px; min-height: 1.45em; font: 18px/1.4 Georgia, serif; }
        #shift .time { height: 8px; border-radius: 4px; background: #ffffff1f; overflow: hidden; } #shift .time i { display: block; height: 100%; background: #ffb13d; transform-origin: left; }
        #shift .recipe { display: flex; justify-content: center; gap: 8px; min-height: 58px; } #shift .recipe span { min-width: 44px; padding: 6px 8px; border-radius: 8px; border: 2px solid var(--c); font-size: 13px; font-weight: 600; } #shift .recipe span b { display: block; font-size: 19px; color: var(--c); } #shift .recipe .done { background: var(--c); color: #140b08; } #shift .recipe .done b { color: #140b08; } #shift .recipe .hidden { border-style: dashed; color: #0000; } #shift .recipe .hidden b { color: #cbb294; }
        #shift .glass { width: 74px; height: 104px; margin: 14px auto 0; border: 4px solid #ffffffa0; border-top: 0; border-radius: 0 0 14px 14px; display: flex; flex-direction: column-reverse; overflow: hidden; } #shift .glass i { flex: 0 0 20%; background: var(--c); }
        #shift .pours { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
        #shift button { font: inherit; font-weight: 700; color: #140b08; background: var(--c, #ffb13d); border: 0; border-radius: 10px; padding: 14px 6px; cursor: pointer; touch-action: manipulation; } #shift .pours button b { display: block; font-size: 20px; } #shift button:active { filter: brightness(1.25); } #shift button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
        #shift .quit { background: none; color: #cbb294; font-weight: 500; padding: 6px; align-self: center; }
        #shift .track { position: relative; height: 46px; border-radius: 10px; background: #3a2418; overflow: hidden; } #shift .track .gold { position: absolute; top: 0; bottom: 0; background: linear-gradient(90deg, #a8782a, #ffd166 35%, #fff2b8 50%, #ffd166 65%, #a8782a); border-radius: 6px; } #shift .track .mark { position: absolute; top: 0; bottom: 0; width: 6px; margin-left: -3px; background: #fff; border-radius: 3px; box-shadow: 0 0 10px #fff; }
        #shift svg { width: min(260px, 60vw); height: auto; display: block; margin: 0 auto 12px; overflow: visible; } #shift .pick { transform-origin: 178px 118px; }
        #shift .good .pick, #shift .great .pick, #shift .miss .pick { animation: pick .22s; } #shift .great .rock { animation: jolt .22s; } @keyframes pick { 40% { transform: rotate(-52deg); } } @keyframes jolt { 30% { transform: translate(-4px, 3px); } }
        #shift .good { border-color: #8ff0a4; } #shift .great { border-color: #ffd166; } #shift .miss { border-color: #ff5a4a; animation: no .25s; } @keyframes no { 25% { transform: translateX(-6px); } 75% { transform: translateX(6px); } }
        #shift .end { text-align: center; } #shift .end h1 { font-size: 40px; color: #ffd166; } #shift .end p { font: 19px/1.45 Georgia, serif; margin: 8px 0; } #shift .end .small { font: 15px/1.4 system-ui, sans-serif; color: #cbb294; } #shift .ends { display: flex; justify-content: center; gap: 10px; margin-top: 16px; } #shift .ends button { padding: 12px 20px; }
        @media (pointer: coarse) { #shift .key { display: none; } }
        @media (max-height: 480px) { #shift .page { gap: 7px; } #shift .stage { padding: 8px; } #shift .stage p { font-size: 15px; margin-bottom: 4px; } #shift .glass { display: none; } #shift svg { width: 110px; margin-bottom: 4px; } #shift button { padding: 9px 6px; } #shift .recipe { min-height: 50px; } }
        @media (prefers-reduced-motion: reduce) { #shift .stage, #shift .stage * { animation: none !important; } }
      </style>
      <div class="page">
        <header><h1>${isBar ? "Behind the bar" : "The staff vein"}</h1><span class="score"></span></header>
        <div class="time"><i></i></div>
        <div class="stage"><p class="words"></p>${isBar ? '<div class="recipe"></div><div class="glass"></div>' : `
          <svg viewBox="0 0 260 150" aria-hidden="true"><g class="rock"><path d="M18 146 L34 74 L78 34 L130 26 L168 62 L182 146 Z" fill="#6f4a5c"/><path d="M34 74 L78 34 L96 82 L60 146 L18 146 Z" fill="#8a6074"/><path d="M130 26 L168 62 L140 92 L96 82 Z" fill="#7d5468"/><g class="gems"></g></g><g class="pick"><path d="M168 92 L236 40" stroke="#8a5f3f" stroke-width="9" stroke-linecap="round"/><path d="M146 88 Q172 82 190 116 Q168 100 146 88Z" fill="#c9c6c2"/></g></svg>
          <div class="track"><i class="gold"></i><i class="mark"></i></div>`}</div>
        <p class="combo"></p>
        ${isBar ? `<div class="pours">${POURS.map((p, i) => `<button type="button" data-pour="${i}" style="--c:${COLORS[i]}"><b>${i + 1}</b>${p}</button>`).join("")}</div>` : '<button type="button" data-do="swing">Swing!<span class="key"> (Space)</span></button>'}
        <button type="button" class="quit" data-do="close">Leave (without pay)</button>
      </div>`;
  }

  private draw(): void {
    const el = (x: string) => this.root.querySelector(x) as HTMLElement;
    const { bar, mine } = this;
    if (this.countdown > 0) el(".words").textContent = `${bar ? "Pour what they ask for, in order." : "Swing when the mark is on the gold."} ${Math.ceil(this.countdown / 0.8)}`;
    const game = bar ?? mine;
    if (!game) return;
    el(".score").textContent = `${game.earned} credits`;
    el(".combo").textContent = game.combo > 1 ? `${game.combo} in a row` : "";
    el(".time i").style.transform = `scaleX(${bar ? bar.left / BAR.seconds : (mine as MineShift).swings / MINE.swings})`;
    if (mine) {
      if (this.countdown <= 0) el(".words").textContent = `${mine.swings} ${mine.swings === 1 ? "swing" : "swings"} left`;
      const gold = el(".gold").style;
      gold.left = `${mine.zone.from * 100}%`;
      gold.width = `${(mine.zone.to - mine.zone.from) * 100}%`;
      el(".mark").style.left = `${mine.at * 100}%`;
      const gems = `${mine.hits}`;
      if (gems !== this.shown) {
        this.shown = gems;
        el(".gems").innerHTML = Array.from({ length: Math.min(12, mine.hits) }, (_, i) => `<path transform="translate(${46 + ((i * 47) % 112)} ${62 + ((i * 29) % 70)}) rotate(${i * 40})" d="M0 -8 L6 0 L0 8 L-6 0Z" fill="#ffd166"/>`).join("");
      }
    }
    if (bar && this.countdown <= 0) {
      const now = `${bar.recipe} ${bar.poured} ${bar.canSee} ${bar.words}`;
      if (now === this.shown) return;
      this.shown = now;
      el(".words").textContent = `“${bar.words}”`;
      el(".recipe").innerHTML = bar.recipe.map((n, i) => {
        const isDone = i < bar.poured;
        const isShown = isDone || bar.canSee;
        return `<span class="${isDone ? "done" : isShown ? "" : "hidden"}" style="--c:${isShown ? COLORS[n] : "#6b4a34"}"><b>${isShown ? n + 1 : "?"}</b>${isShown ? POURS[n] : "?"}</span>`;
      }).join("");
      el(".glass").innerHTML = bar.recipe.slice(0, bar.poured).map((n) => `<i style="--c:${COLORS[n]}"></i>`).join("");
    }
  }
}
