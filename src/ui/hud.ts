// ─────────────────────────────────────────────────────────────────────────────
// HUD — plain HTML layered over the 3D canvas: crosshair with heat ring, health,
// power, XP pools, damage numbers, messages, controls help and a debug readout.
// ─────────────────────────────────────────────────────────────────────────────

import type { Style } from "../combat/xp";
import type { Vector3 } from "../core/babylon";
import type { Bindings } from "../core/bindings";

export interface CombatInfo {
  /** 0..1 */
  health: number;
  hitPoints: number;
  heat: number;
  overheated: boolean;
  heatWarning: number;
  /** Seconds until the power is ready, and its full cooldown. */
  powerLeft: number;
  powerCooldown: number;
  /** The Gravity Well is armed. */
  placing: boolean;
  /** The second power, once he has it: seconds until it's ready, how long that takes in all, and whether it's on. */
  second: { left: number; cooldown: number; isOn: boolean } | null;
  /** XP to spend, and the price of the next upgrade (null: all bought). */
  xp: Record<Style, { available: number; next: number | null }>;
  canUpgrade: boolean;
  boosted: boolean;
  /** Wave line at the top. */
  wave: string;
  boss: { name: string; health: number; raging: boolean } | null;
  muted: boolean;
}

/** Turns a place in the world into a place on screen, or null when it's behind the camera. */
export type ToScreen = (world: Vector3) => { x: number; y: number } | null;

interface DamageNumber {
  el: HTMLElement;
  at: Vector3;
  age: number;
  drift: number;
}

const RING = 2 * Math.PI * 20;
const NUMBER_LIFE = 0.8;

export class Hud {
  private readonly $: (selector: string) => HTMLElement;
  private debugVisible = true;
  private isTouch = false;
  private isStory = false;
  private isPad = false;
  private powerKey = "Q";
  private secondKey = "V";
  private backKey = "B";
  private ready = false;
  private numbers: DamageNumber[] = [];
  private gunTimer = 0;
  private announceTimer = 0;
  private lastText = new Map<HTMLElement, string>();

  constructor(private readonly root: HTMLElement) {
    root.innerHTML = `
      <style>
        #hud { position: fixed; inset: 0; pointer-events: none; overflow: hidden; font: 13px/1.45 ui-monospace, Menlo, Consolas, monospace; color: #cfe6ff; }
        #hud > * { position: absolute; }
        #hud .gun { left: 0; right: 0; top: calc(50% + 54px); text-align: center; font-weight: 700; letter-spacing: .03em; color: #fff3d8; text-shadow: 0 1px 3px #000, 0 0 10px #000; opacity: 0; transition: opacity .25s; }
        #hud .placing { left: 50%; bottom: 66px; transform: translateX(-50%); white-space: nowrap; padding: 7px 14px; border-radius: 8px; background: #1a0f33d8; font-weight: 700; letter-spacing: .03em; color: #e6d8ff; display: none; }
        #hud .crosshair { left: 50%; top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px;
          border-radius: 50%; background: var(--c, #7fe3ff); box-shadow: 0 0 8px var(--c, #3fc8ff); opacity: .85; }
        #hud .crosshair::after { content: ""; position: absolute; inset: -10px; border: 2px solid var(--c, #7fe3ff); border-radius: 50%;
          opacity: 0; transform: scale(.4); transition: opacity .12s, transform .12s; }
        #hud .crosshair.aiming::after { opacity: 1; transform: scale(1); }
        #hud .crosshair.enemy { --c: #ff5a45; }
        #hud .heat { left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px; transform: rotate(-90deg); }
        #hud .heat circle { fill: none; stroke: #7fe3ff; stroke-width: 3; }
        #hud .heat.warn circle { stroke: #ff9a3d; }
        #hud .heat.locked circle { stroke: #ff4a35; }
        #hud .overheated { left: 0; right: 0; top: calc(50% + 34px); text-align: center; color: #ff6a50; letter-spacing: .12em; display: none; }
        #hud .boost { left: 0; right: 0; top: calc(50% + 34px); text-align: center; color: #ffcf5a; letter-spacing: .12em; display: none; }
        #hud .title { left: 16px; top: 12px; letter-spacing: .12em; font-size: 12px; opacity: .8; }
        #hud .title b { color: #ffb066; }
        #hud .help { left: 16px; top: 36px; opacity: .6; white-space: pre; font-size: 12px; }
        #hud .debug { right: 16px; top: 12px; text-align: right; opacity: .6; white-space: pre; font-size: 12px; }
        #hud .wave { left: 0; right: 0; top: 14px; text-align: center; letter-spacing: .08em; font-size: 14px; }
        #hud .boss { left: 50%; top: 42px; width: min(520px, 60vw); transform: translateX(-50%); text-align: center; letter-spacing: .1em; display: none; }
        #hud .boss .track { height: 12px; margin-top: 4px; background: #060a18cc; border: 1px solid #ffb06677; border-radius: 3px; overflow: hidden; position: relative; }
        #hud .boss .track i { display: block; height: 100%; transform-origin: left; background: #ff8a3a; }
        #hud .boss.raging .track i { background: #ff3b2a; }
        #hud .boss .track::after { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; background: #060a18; }
        #hud .vitals { left: 50%; bottom: 22px; width: 340px; margin-left: -170px; }
        #hud .bar { position: relative; height: 16px; background: #060a18cc; border: 1px solid #7fa8d077; border-radius: 3px; overflow: hidden; }
        #hud .bar i { display: block; height: 100%; width: 100%; transform-origin: left; background: #58e08c; }
        #hud .bar.low i { background: #ff5a45; }
        #hud .bar span { position: absolute; inset: 0; text-align: center; font-size: 11px; line-height: 15px; color: #fff; text-shadow: 0 1px 2px #000; }
        #hud .power { left: calc(50% + 186px); bottom: 14px; width: 40px; height: 40px; border-radius: 50%; border: 2px solid #b98cff;
          background: #1a0f33cc; color: #e6d8ff; text-align: center; line-height: 36px; font-size: 15px; font-weight: 700; }
        #hud .power.second { left: calc(50% + 234px); display: none; }
        #hud .power.armed { background: #b98cff; color: #1a0f33; box-shadow: 0 0 12px #b98cff; }
        #hud .power.waiting { border-color: #6b5a8a; color: #a594c4; }
        #hud .pools { right: 16px; bottom: 16px; width: 190px; font-size: 12px; }
        #hud .pools div { display: flex; justify-content: space-between; margin-top: 5px; }
        #hud .pools .spend { justify-content: flex-end; color: #ffcf5a; font-weight: 700; visibility: hidden; }
        #hud .pools .track { height: 4px; margin-top: 2px; background: #ffffff1c; border-radius: 2px; overflow: hidden; display: block; }
        #hud .pools .track i { display: block; height: 100%; transform-origin: left; }
        #hud .announce { left: 0; right: 0; top: 22%; text-align: center; opacity: 0; transition: opacity .25s; text-shadow: 0 2px 10px #000; }
        #hud .announce b { display: block; font-size: 34px; letter-spacing: .1em; color: #ffb066; }
        #hud .announce span { font-size: 15px; display: block; max-width: min(560px, 84vw); margin: 0 auto; line-height: 1.4; }
        #hud .hurt { inset: 0; opacity: 0; box-shadow: inset 0 0 140px 30px #ff2a18; }
        #hud .number { left: 0; top: 0; font-size: 18px; font-weight: 700; color: #fff; text-shadow: 0 0 3px #000, 0 1px 4px #000; will-change: transform; }
        #hud .number.word { white-space: nowrap; font-size: 15px; letter-spacing: .1em; color: #dff1ff; }
        #hud .number.strong { font-size: 27px; color: #ffcf5a; }
        #hud .prompt { inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(3,4,12,.45); font-size: 16px; letter-spacing: .08em; }
        #hud .prompt div { padding: 14px 22px; border: 1px solid #3fc8ff88; background: #060a18cc; border-radius: 6px; }
        #hud .prompt .loading { color: #ffb066; }
        /* Phones: buttons take the right side, so everything else moves to the left and shrinks. */
        #hud.touch .help, #hud.touch .title, #hud.touch .power { display: none; }
        #hud.touch .debug { top: auto; right: auto; left: calc(12px + env(safe-area-inset-left)); bottom: calc(4px + env(safe-area-inset-bottom)); font-size: 10px; }
        #hud.touch .pools { left: calc(12px + env(safe-area-inset-left)); right: auto; top: calc(8px + env(safe-area-inset-top)); bottom: auto; width: 118px; font-size: 10px; line-height: 1.2; }
        #hud.touch .pools .spend { display: none; }
        #hud.touch .pools div { margin-top: 3px; }
        #hud.touch .vitals { width: 200px; margin-left: -120px; bottom: calc(10px + env(safe-area-inset-bottom)); }
        #hud.touch .wave { top: calc(56px + env(safe-area-inset-top)); font-size: 12px; }
        #hud.touch .boss { top: calc(74px + env(safe-area-inset-top)); width: 44vw; font-size: 11px; }
        #hud.touch .boss .track { height: 8px; }
        #hud.touch .announce { top: 30%; } #hud.touch .announce b { font-size: 24px; } #hud.touch .announce span { font-size: 12px; }
        #hud.touch .prompt { text-align: center; font-size: 15px; letter-spacing: .02em; line-height: 1.6; }
        #hud.touch .prompt small { font-size: 12px; opacity: .85; }
        @media (orientation: portrait) {
          #hud.touch .vitals { left: calc(12px + env(safe-area-inset-left)); margin-left: 0; width: calc(100vw - 24px); bottom: calc(236px + env(safe-area-inset-bottom)); }
          #hud.touch .pools { top: calc(56px + env(safe-area-inset-top)); }
          #hud.touch .wave { top: calc(62px + env(safe-area-inset-top)); left: 130px; }
          #hud.touch .boss { top: calc(84px + env(safe-area-inset-top)); left: auto; right: 12px; transform: none; width: 55vw; }
        }
        #hud.quiet > *:not(.numbers):not(.prompt):not(.announce):not(.hurt) { visibility: hidden; }
        #hud.story .help { top: 110px; background: #1a1210c0; padding: 8px 12px; border-radius: 8px; opacity: .9; }
        #hud.story .pools { background: #1a121099; border-radius: 8px; padding: 4px 12px 10px; box-sizing: border-box; }
        #hud.story.touch .pools { padding: 3px 8px 6px; width: 126px; }
        @media (max-width: 1000px) { #hud:not(.touch) .pools { bottom: 70px; } #hud .title { display: none; } }
      </style>
      <div class="hurt"></div>
      <div class="numbers"></div>
      <div class="crosshair"></div>
      <svg class="heat" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" stroke-dasharray="0 ${RING}"/></svg>
      <div class="overheated">OVERHEATED</div>
      <div class="boost">DOUBLE DAMAGE</div>
      <div class="gun"></div>
      <div class="placing"></div>
      <div class="title"><b>FABLE IN SPACE</b> · TEST RANGE</div>
      <div class="help"></div>
      <div class="debug"></div>
      <div class="wave"></div>
      <div class="boss"><span></span><div class="track"><i></i></div></div>
      <div class="vitals"><div class="bar"><i></i><span></span></div></div>
      <div class="power first">Q</div>
      <div class="power second">V</div>
      <div class="pools">
        <div class="spend">Press U to upgrade</div>
        ${pool("strength", "Strength", "#ff8a4a")}${pool("skill", "Skill", "#5fd8ff")}${pool("will", "Will", "#b98cff")}
      </div>
      <div class="announce"><b></b><span></span></div>
      <div class="prompt"><div class="loading">Loading…</div></div>
    `;
    const found = new Map<string, HTMLElement>();
    this.$ = (selector) => {
      let el = found.get(selector);
      if (!el) found.set(selector, (el = root.querySelector(selector) as HTMLElement));
      return el;
    };
  }

  /** Every hint on the screen names the player's own keys. */
  setKeys(b: Bindings): void {
    this.isPad = b.pad !== null;
    this.backKey = b.label("dodge");
    const move = (["moveForward", "moveLeft", "moveBack", "moveRight"] as const).map((a) => b.label(a)).join("");
    const rows: [string, string][] = [
      [move, "move"], [b.label("sprint"), "sprint"], [b.label("jump"), "jump"], [b.label("dodge"), "dodge"], [b.label("parry"), "parry (red eyes: yes, purple: dodge!)"],
      [b.label("attack"), "blade (keep holding: heavy)"], [b.label("aim"), `aim, then ${b.label("attack").toLowerCase()} fires`], [b.label("nextGun"), "next blaster (or the wheel)"], [b.label("power1"), `Gravity Well, then ${b.label("attack").toLowerCase()} casts it`], [b.label("power2"), "Delegation (buy it with Will)"],
      [b.label("interact"), this.isStory ? "talk, use" : "start a wave"], [b.label("upgrades"), "upgrades"], [b.label("mirror"), "look at your hero"], ...(this.isStory ? [[b.label("work"), "jobs and shops"] as [string, string]] : []), [b.label("mute"), "sound on/off"],
      ...(this.isStory ? [[["emote1", "emote2", "emote3", "emote4"].map((e) => b.label(e as "emote1")).join(" "), "nod, dance, mock, threaten"] as [string, string]] : []),
      [b.label("toggleDebug"), "show/hide this"], ["Esc", "release the mouse"],
    ];
    this.$(".help").textContent = rows.map(([key, what]) => key.padEnd(13) + what).join("\n");
    this.powerKey = b.label("power1");
    this.secondKey = b.label("power2").replace("D-pad ", "");
    this.text(".placing", `${b.label("attack")}: cast  ·  ${b.label("power1")}: put away`);
    this.text(".spend", `Press ${b.label("upgrades")} to upgrade`);
  }

  /** On a planet: no lists of keys and numbers in the corner, unless you ask for them. */
  setStory(): void {
    this.isStory = true;
    this.root.classList.add("story");
    this.debugVisible = false;
    for (const s of [".debug", ".help", ".title"]) this.$(s).style.display = "none";
  }

  /** Everything off, for the title and for conversations. */
  setHidden(hidden: boolean): void {
    this.root.classList.toggle("quiet", hidden);
  }

  setReady(): void {
    this.ready = true;
    this.$(".prompt").innerHTML = this.isTouch
      ? "<div>Tap to play<br><small>Left thumb: move, push past the edge to sprint<br>Right thumb: look around and fight · hold BLADE for a heavy<br>Red eyes: parry · purple eyes: dodge<br>Best with the phone sideways</small></div>"
      : "<div>Click to play</div>";
  }

  /** Fingers instead of mouse and keys: other places, other words. */
  setTouch(on: boolean): void {
    this.isTouch = on;
    this.root.classList.toggle("touch", on);
    if (this.ready) this.setReady();
  }

  setPlaying(playing: boolean, started: boolean): void {
    if (started) this.$(".prompt").innerHTML = `<div>Paused · ${this.isTouch ? "tap" : this.isPad ? this.backKey : "click"} to continue</div>`;
    this.$(".prompt").style.display = playing ? "none" : "flex";
  }

  /** Small dot normally, a ring while aiming, red over an enemy. */
  setCrosshair(aiming: boolean, overEnemy: boolean): void {
    this.$(".crosshair").classList.toggle("aiming", aiming);
    this.$(".crosshair").classList.toggle("enemy", overEnemy);
  }

  /** A power's round badge: its key, or the seconds until it's ready. */
  private badge(which: string, key: string, left: number, cooldown: number, isOn: boolean): void {
    const waiting = left > 0;
    const el = this.$(which);
    el.classList.toggle("waiting", waiting && !isOn);
    el.classList.toggle("armed", isOn);
    this.text(which, waiting ? String(Math.ceil(left)) : key.startsWith("(") ? "?" : key.slice(0, 3));
    el.style.background = waiting && !isOn ? `conic-gradient(#5a3a99cc ${360 * (1 - left / cooldown)}deg, #1a0f33cc 0)` : "";
  }

  setCombat(c: CombatInfo): void {
    this.$(".bar i").style.transform = `scaleX(${c.health})`;
    this.$(".bar").classList.toggle("low", c.health <= 0.3);
    this.text(".bar span", String(Math.ceil(c.hitPoints)));

    const heat = this.$(".heat");
    heat.style.opacity = c.heat > 0 ? "0.95" : "0";
    heat.classList.toggle("warn", c.heat >= c.heatWarning);
    heat.classList.toggle("locked", c.overheated);
    this.$(".heat circle").setAttribute("stroke-dasharray", `${c.heat * RING} ${RING}`);
    this.$(".overheated").style.display = c.overheated ? "block" : "none";

    this.badge(".power.first", this.powerKey, c.powerLeft, c.powerCooldown, c.placing);
    this.$(".power.second").style.display = c.second && !this.isTouch ? "block" : "none";
    if (c.second) this.badge(".power.second", this.secondKey, c.second.left, c.second.cooldown, c.second.isOn);
    this.$(".placing").style.display = c.placing && !this.isTouch ? "block" : "none";

    for (const style of ["strength", "skill", "will"] as const) {
      const { available, next } = c.xp[style];
      this.text(`.${style} b`, next === null ? String(Math.floor(available)) : `${Math.floor(available)} / ${next}`);
      this.$(`.${style}-track i`).style.transform = `scaleX(${next === null ? 1 : Math.min(1, available / next)})`;
    }
    this.$(".spend").style.visibility = c.canUpgrade ? "visible" : "hidden";
    this.$(".boost").style.display = c.boosted && !c.overheated ? "block" : "none";
    this.$(".boss").style.display = c.boss ? "block" : "none";
    if (c.boss) {
      this.text(".boss span", c.boss.name);
      this.$(".boss i").style.transform = `scaleX(${c.boss.health})`;
      this.$(".boss").classList.toggle("raging", c.boss.raging);
    }
    this.text(".wave", c.wave + (c.muted ? "  ·  sound off" : ""));
  }

  /** Which blaster is in his hand now, for a moment. */
  showGun(name: string): void {
    this.text(".gun", name);
    this.$(".gun").style.opacity = "1";
    clearTimeout(this.gunTimer);
    this.gunTimer = window.setTimeout(() => (this.$(".gun").style.opacity = "0"), 1300);
  }

  /** A big message in the middle that fades by itself. */
  announce(title: string, detail: string): void {
    this.$(".announce b").textContent = title;
    this.$(".announce span").textContent = detail;
    this.$(".announce").style.opacity = "1";
    clearTimeout(this.announceTimer);
    this.announceTimer = window.setTimeout(() => (this.$(".announce").style.opacity = "0"), 2300);
  }

  /** The message in the middle is no longer true. */
  clearAnnounce(): void {
    clearTimeout(this.announceTimer);
    this.$(".announce").style.opacity = "0";
  }

  /** Red edges for a moment. */
  hurt(): void {
    this.$(".hurt").animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 450, easing: "ease-out" });
  }

  showDamage(at: Vector3, amount: number, strong: boolean): void {
    this.float(at, String(Math.round(amount)), strong ? "strong" : "");
  }

  /** A short word instead of a number: BLOCKED, PARRIED. */
  showWord(at: Vector3, word: string): void {
    this.float(at, word, "word");
  }

  private float(at: Vector3, words: string, kind: string): void {
    if (this.numbers.length > 40) return;
    const el = document.createElement("div");
    el.className = `number ${kind}`;
    el.style.position = "absolute";
    el.style.visibility = "hidden"; // until the next frame puts it in place
    el.textContent = words;
    this.$(".numbers").append(el);
    this.numbers.push({ el, at: at.clone(), age: 0, drift: Math.random() * 40 - 20 });
  }

  updateNumbers(dt: number, toScreen: ToScreen): void {
    this.numbers = this.numbers.filter((n) => {
      n.age += dt;
      if (n.age >= NUMBER_LIFE) {
        n.el.remove();
        return false;
      }
      const t = n.age / NUMBER_LIFE;
      const p = toScreen(n.at);
      n.el.style.visibility = p ? "visible" : "hidden";
      if (p) {
        const pop = 1 + Math.max(0, 0.15 - n.age) * 4; // starts big, settles fast
        n.el.style.transform = `translate(${p.x + n.drift * t}px, ${p.y - 46 * t}px) translate(-50%, -50%) scale(${pop})`;
        n.el.style.opacity = String(Math.min(1, (1 - t) * 2));
      }
      return true;
    });
  }

  toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    for (const s of [".debug", ".help"]) this.$(s).style.display = this.debugVisible ? "block" : "none";
  }

  updateDebug(info: { fps: number; tps: number; speed: number; state: string; pos: { x: number; y: number; z: number } }): void {
    if (!this.debugVisible) return;
    if (this.isTouch) return this.text(".debug", `${info.fps.toFixed(0)} fps`);
    this.$(".debug").textContent =
      `${info.fps.toFixed(0)} fps · ${info.tps} ticks/s\n` +
      `speed ${info.speed.toFixed(1)} m/s\n` +
      `${info.state}\n` +
      `x ${info.pos.x.toFixed(1)}  y ${info.pos.y.toFixed(1)}  z ${info.pos.z.toFixed(1)}`;
  }

  /** Only touch the page when the words changed: this runs every frame. */
  private text(selector: string, value: string): void {
    const el = this.$(selector);
    if (this.lastText.get(el) === value) return;
    this.lastText.set(el, value);
    el.textContent = value;
  }
}

function pool(style: Style, label: string, color: string): string {
  return `<div class="${style}"><span>${label}</span><b>0</b></div>
        <div class="track ${style}-track"><i style="background:${color};transform:scaleX(0)"></i></div>`;
}
