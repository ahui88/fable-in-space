// FLIGHT HUD — what you need to know while flying: crosshair, bars, who is where, and Nan on the radio.

import { ENCOUNTERS, RADIO, SHIP, type EncounterId } from "../config/flightData";
import type { Dogfight } from "../flight/dogfight";
import type { V } from "../flight/vec";

const SPEAKERS: Record<string, string> = { nan: "Nan", dog: "Receipt", tilly: "Tilly", pip: "Pip", lou: "Aunt Lou", vesper: "Vesper" };

export class FlightHud {
  private root = document.createElement("div");
  private marks: HTMLElement[] = [];
  private radioLeft = 0;
  private hintLeft = 0;

  constructor() {
    this.root.id = "flight";
    this.root.style.display = "none";
    this.root.innerHTML = `
      <style>
        #flight { position: fixed; inset: 0; z-index: 3; pointer-events: none; overflow: hidden; color: #f3ecdc; font: 600 13px/1.35 system-ui, sans-serif; text-shadow: 0 1px 3px #000c; }
        #flight .cross { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px 0 0 -23px; border: 2px solid #ffffffb0; border-radius: 50%; box-sizing: border-box; } #flight .cross::after { content: ""; position: absolute; inset: 19px; background: #fff; border-radius: 50%; } #flight .cross.hot { border-color: #ff5a3a; } #flight .cross.lock { border-color: #ffd166; border-style: dashed; }
        #flight .title { position: absolute; top: calc(14px + env(safe-area-inset-top)); left: 0; right: 0; text-align: center; } #flight .title b { display: block; font-size: 17px; letter-spacing: .05em; color: #ffc880; }
        #flight .boss { width: min(420px, 60vw); height: 10px; margin: 6px auto 0; border: 1px solid #ffb0a0; border-radius: 6px; background: #2a0d0acc; overflow: hidden; } #flight .boss i { display: block; height: 100%; background: #ff5a3a; }
        #flight .bars { position: absolute; right: calc(20px + env(safe-area-inset-right)); bottom: calc(24px + env(safe-area-inset-bottom)); width: min(290px, 34vw); display: grid; gap: 5px; }
        #flight .bar { position: relative; height: 13px; border-radius: 7px; background: #0b0a14b8; border: 1px solid #ffffff40; overflow: hidden; } #flight .bar i { position: absolute; inset: 0 auto 0 0; } #flight .bar span { position: absolute; left: 8px; top: -1px; font-size: 10px; line-height: 13px; letter-spacing: .04em; }
        #flight .hull i { background: #63d68a; } #flight .hull.low i { background: #ff5a3a; } #flight .shield i { background: #57b8ff; } #flight .boost { height: 9px; } #flight .boost i { background: #ffb13d; } #flight .heat { height: 9px; } #flight .heat i { background: #ff8a5a; } #flight .boost span, #flight .heat span { top: -3px; }
        #flight .extra { text-align: right; } #flight.touch .extra { text-align: center; } #flight .extra em { font-style: normal; color: #ffd166; }
        #flight .mark { position: absolute; left: 0; top: 0; display: none; } #flight .mark i { position: absolute; width: 34px; height: 34px; margin: -17px 0 0 -17px; border: 2px solid #ff7a5a; border-radius: 5px; box-sizing: border-box; } #flight .mark span { position: absolute; top: 19px; left: -40px; width: 80px; text-align: center; font-size: 11px; } #flight .mark.big i { width: 60px; height: 60px; margin: -30px 0 0 -30px; } #flight .mark.big span { top: 32px; } #flight .mark.locked i { border-color: #ffd166; } #flight .mark.sealed i { border-style: dashed; border-color: #b8b0c8; }
        #flight .mark.off i { width: 0; height: 0; margin: -9px 0 0 -9px; border: 9px solid transparent; border-left: 15px solid #ff7a5a; border-radius: 0; } #flight .mark.off span { display: none; }
        #flight .lead { position: absolute; width: 12px; height: 12px; margin: -6px 0 0 -6px; border: 2px solid #9ff0ff; border-radius: 50%; box-sizing: border-box; display: none; }
        #flight .radio { position: absolute; left: calc(18px + env(safe-area-inset-left)); bottom: calc(26px + env(safe-area-inset-bottom)); max-width: min(330px, 40vw); background: #1a1210e8; border: 1px solid #c98a4a; border-radius: 10px; padding: 9px 13px; font: 15px/1.4 Georgia, serif; text-shadow: none; visibility: hidden; } #flight .radio b { display: block; font: 700 12px/1.3 system-ui, sans-serif; color: #ffb866; } #flight .radio.on { visibility: visible; }
        #flight .hint { position: absolute; left: 50%; top: 26%; transform: translateX(-50%); width: max-content; max-width: 86vw; text-align: center; background: #0b0a14c8; border-radius: 9px; padding: 8px 14px; line-height: 1.6; } #flight .hint:empty { display: none; }
        #flight .flash { position: absolute; inset: 0; box-shadow: inset 0 0 90px 20px #ff3a2a; opacity: 0; }
        #flight.touch .radio { bottom: auto; top: calc(84px + env(safe-area-inset-top)); left: calc(10px + env(safe-area-inset-left)); font-size: 13px; } #flight.touch .bars { right: auto; left: 50%; transform: translateX(-50%); width: min(240px, 30vw); bottom: calc(12px + env(safe-area-inset-bottom)); }
        #flight.touch .hint { top: 84px; max-width: 58vw; }
        @media (max-width: 600px) { #flight.touch .title { text-align: left; left: 14px; right: 150px; } #flight.touch .hint { top: 176px; max-width: 86vw; } #flight.touch .bars { bottom: auto; top: calc(74px + env(safe-area-inset-top)); width: 60vw; } #flight.touch .radio { top: calc(168px + env(safe-area-inset-top)); max-width: 62vw; } }
      </style>
      <div class="flash"></div><div class="marks"></div><div class="lead"></div><div class="cross"></div>
      <div class="title"><b></b><span></span><div class="boss"><i></i></div></div><div class="hint"></div>
      <div class="bars"><div class="extra"></div><div class="bar shield"><i></i><span>SHIELD</span></div><div class="bar hull"><i></i><span>HULL</span></div><div class="bar boost"><i></i><span>BOOST</span></div><div class="bar heat"><i></i><span>GUNS</span></div></div>
      <div class="radio" role="status"><b></b><span></span></div>`;
    document.body.append(this.root);
  }

  show(id: EncounterId | null, touch: boolean, hint = ""): void {
    this.root.style.display = id ? "" : "none";
    this.root.classList.toggle("touch", touch);
    this.radioLeft = 0;
    this.get(".radio").classList.remove("on");
    if (!id) return;
    this.get(".title b").textContent = ENCOUNTERS[id].title;
    this.get(".title span").textContent = ENCOUNTERS[id].detail;
    this.get(".hint").textContent = hint;
    this.hintLeft = touch ? 6 : 9;
  }

  say(line: readonly [string, string]): void {
    if (this.root.classList.contains("touch") && this.hintLeft > 0) return; // one thing at a time on a small screen
    this.get(".radio b").textContent = SPEAKERS[line[0]] ?? line[0];
    this.get(".radio span").textContent = line[1];
    this.get(".radio").classList.add("on");
    this.radioLeft = 1.8 + line[1].length * 0.05;
  }

  get isTalking(): boolean {
    return this.radioLeft > 0;
  }

  /** @param toScreen null: behind the camera; then `side` says which way */
  update(d: Dogfight, dt: number, toScreen: (at: V) => { x: number; y: number; behind: boolean }, leadAt: V | null, keys: { junk: string; trash: string }): void {
    const { ship } = d;
    this.radioLeft -= dt;
    if (this.radioLeft <= 0) this.get(".radio").classList.remove("on");
    this.hintLeft -= dt;
    if (this.hintLeft <= 0 && this.get(".hint").textContent) this.get(".hint").textContent = "";
    const bar = (name: string, share: number) => (this.get(`.${name} i`).style.width = `${Math.max(0, Math.min(1, share)) * 100}%`);
    bar("hull", ship.hull / d.stats.hull);
    bar("shield", ship.shield / SHIP.shield.most);
    bar("boost", ship.boost);
    bar("heat", ship.heat);
    this.get(".hull").classList.toggle("low", ship.hull < d.stats.hull * 0.35);
    this.get(".heat span").textContent = ship.isHot ? "TOO HOT" : "GUNS";
    this.get(".flash").style.opacity = String(Math.max(0, 0.75 - ship.sinceHit * 2));
    this.get(".cross").className = `cross ${ship.isHot ? "hot" : d.locked && ship.junk > 0 ? "lock" : ""}`;
    this.get(".extra").innerHTML = `Junk: <em>${"●".repeat(ship.junk)}${"○".repeat(Math.max(0, d.stats.junk - ship.junk))}</em>${keys.junk ? ` ${keys.junk}` : ""} &nbsp; Trash: <em>${ship.trashWait > 0 ? `${Math.ceil(ship.trashWait)} s` : "ready"}</em>${keys.trash ? ` ${keys.trash}` : ""}`;
    const boss = d.boss;
    this.get(".boss").style.display = boss ? "" : "none";
    if (boss) {
      bar("boss", boss.health);
      this.get(".title span").textContent = boss.parts ? `${boss.name} · ${boss.parts} subclause${boss.parts > 1 ? "s" : ""} left` : `${boss.name} · the signature is open!`;
    } else if (d.wave >= 0) this.get(".title span").textContent = `Wave ${d.wave + 1} of ${d.waves.length} · ${d.foesLeft ? `${d.foesLeft} left` : "clear"}`;

    const [w, h] = [this.root.clientWidth, this.root.clientHeight];
    const box = this.get(".marks");
    while (this.marks.length < d.foes.length) {
      const m = document.createElement("div");
      m.innerHTML = "<i></i><span></span>";
      box.append(m);
      this.marks.push(m);
    }
    this.marks.forEach((m, i) => {
      const f = d.foes[i];
      m.style.display = f ? "block" : "none";
      if (!f) return;
      const p = toScreen(f.at);
      const edge = 30;
      const off = p.behind || p.x < edge || p.x > w - edge || p.y < edge || p.y > h - edge;
      m.className = `mark ${off ? "off" : f.data.radius > 5 ? "big" : ""} ${f === d.locked ? "locked" : ""} ${f.sealed ? "sealed" : ""}`;
      if (off) {
        // An arrow on a circle around the middle, pointing where to turn.
        let [x, y] = [p.x - w / 2, p.y - h / 2];
        if (p.behind) [x, y] = [-x, -y];
        const a = Math.atan2(y, x);
        const r = Math.min(w, h) * 0.38;
        m.style.transform = `translate(${w / 2 + Math.cos(a) * r}px, ${h / 2 + Math.sin(a) * r}px) rotate(${a}rad)`;
      } else {
        m.style.transform = `translate(${p.x}px, ${p.y}px)`;
        const away = Math.hypot(f.at.x - ship.at.x, f.at.y - ship.at.y, f.at.z - ship.at.z);
        (m.lastElementChild as HTMLElement).textContent = `${Math.round(away)} m`;
      }
    });
    const l = this.get(".lead");
    const p = leadAt && toScreen(leadAt);
    l.style.display = p && !p.behind ? "block" : "none";
    if (p) l.style.transform = `translate(${p.x}px, ${p.y}px)`;
  }

  /** A line for this moment, if there is one. */
  static line(cue: keyof typeof RADIO, crew: ReadonlySet<string>): readonly [string, string] {
    const own = (RADIO[cue] as readonly (readonly [string, string])[]).filter(([who]) => who === "nan" || who === "dog" || crew.has(who));
    const friends = cue === "kill" ? (RADIO.crew as readonly (readonly [string, string])[]).filter(([who]) => crew.has(who)) : [];
    const all = [...own, ...friends];
    return all[Math.floor(Math.random() * all.length)];
  }

  private get(selector: string): HTMLElement {
    return this.root.querySelector(selector) as HTMLElement;
  }
}
