// ─────────────────────────────────────────────────────────────────────────────
// SHIP SCREENS — everything the instruments in the cockpit show: one big picture, drawn once.
//
// Four pictures side by side, six rows. The models know which picture belongs to which screen
// (CELL in scripts/ship-interior/geo.py has the same numbers).
// ─────────────────────────────────────────────────────────────────────────────

import { type DynamicTexture, type Scene } from "../core/babylon";
import { PaintedTexture } from "../look/painted";
import type { ShipCondition } from "./place";

const PI = Math.PI;
const CW = 512, CH = 320, COLS = 4, ROWS = 6;
const CELL = { planet: 0, map: 1, bars: 2, ship: 3, radar: 4, log: 5, waves: 6, dials: 7, keysA: 8, keysB: 9, keysC: 10, board: 11, dead: 12, lost: 13, strip: 14, amber: 18, warn: 19 } as const;
type Cell = keyof typeof CELL;

/** @param S the ship's condition: amber and flickering, then teal, then blue @param sharp 2 = double size */
export function drawInstruments(scene: Scene, S: ShipCondition, sharp: number): DynamicTexture {
  const texture = new PaintedTexture("instruments", { width: CW * COLS * sharp, height: CH * ROWS * sharp }, scene, true);
  const c = texture.getContext() as CanvasRenderingContext2D;
  let seed = 4242;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(R() * a.length)];
  const main = ["#ffb347", "#6fe0d0", "#7fdcff"][S - 1],
    second = ["#c9782a", "#3f9aa8", "#3f8fd0"][S - 1],
    hot = ["#ff6a3a", "#ffb04a", "#ff9a4a"][S - 1];
  c.scale(sharp, sharp);
  c.fillStyle = "#000"; c.fillRect(0, 0, CW * COLS, CH * ROWS);
  const cell = (name: Cell, draw: () => void, back = ["#120b05", "#051317", "#04111c"][S - 1]) => {
    const i = CELL[name]; c.save(); c.translate((i % COLS) * CW, Math.floor(i / COLS) * CH); c.beginPath(); c.rect(0, 0, CW, CH); c.clip(); c.fillStyle = back; c.fillRect(0, 0, CW, CH); draw();
    if (S === 1 && !name.startsWith("keys") && name !== "board") { c.fillStyle = "rgba(0,0,0,.28)"; for (let y = 0; y < CH; y += 5) c.fillRect(0, y, CW, 2); }
    c.restore();
  };
  const T = (t: string, x: number, y: number, s = 18, col = main, al: CanvasTextAlign = "left") => { c.fillStyle = col; c.font = `600 ${s}px "DejaVu Sans Mono", "Cascadia Mono", Menlo, Consolas, monospace`; c.textAlign = al; c.fillText(t, x, y); };
  const head = (t: string) => { c.fillStyle = second; c.fillRect(0, 0, CW, 34); T(t, 14, 24, 20, "#04090c"); T(`${10 + Math.floor(R() * 80)}.${Math.floor(R() * 9)}`, CW - 14, 24, 18, "#04090c", "right"); c.strokeStyle = second; c.lineWidth = 2; c.strokeRect(8, 44, CW - 16, CH - 54); };
  const line = (col: string, w: number, pts: [number, number][]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
  const globe = (x: number, y: number, r: number) => { for (let i = -3; i <= 3; i++) { c.strokeStyle = i === 0 ? main : second; c.lineWidth = i === 0 ? 3 : 1.6; c.beginPath(); c.ellipse(x, y, Math.abs(Math.sin((i / 4) * PI / 2)) * r, r, 0.3, 0, 7); c.stroke(); c.beginPath(); c.ellipse(x, y + Math.sin((i / 4) * PI / 2) * r * 0.9, Math.cos((i / 4) * PI / 2) * r, Math.cos((i / 4) * PI / 2) * r * 0.22, 0.3, 0, 7); c.stroke(); } c.strokeStyle = main; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };
  const shipLine = (x: number, y: number, k: number) => { line(main, 3, [[-150, 10], [-120, -26], [-40, -40], [70, -38], [130, -16], [152, 8], [130, 26], [40, 36], [-90, 36], [-150, 10]].map(([a, b]) => [x + a * k, y + b * k])); line(second, 2, [[-90, -34], [-70, -62], [-20, -62], [-10, -40]].map(([a, b]) => [x + a * k, y + b * k])); line(second, 2, [[-120, 30], [-150, 58], [-96, 58], [-80, 36]].map(([a, b]) => [x + a * k, y + b * k])); for (const [a, b] of [[-60, 0], [0, 0], [60, 0]]) { c.strokeStyle = second; c.strokeRect(x + a * k - 18 * k, y + b * k - 14 * k, 36 * k, 28 * k); } };
  cell("planet", () => { head("ORBIT"); globe(180, 180, 100); c.strokeStyle = hot; c.lineWidth = 2; c.beginPath(); c.ellipse(180, 180, 140, 44, -0.3, 0, 7); c.stroke(); c.fillStyle = hot; c.beginPath(); c.arc(306, 140, 7, 0, 7); c.fill(); ["ALT 412", "VEL 7.6", "INC 23", "PARKING", "UNPAID"].forEach((t, i) => T(t, 350, 90 + i * 40, 22, i > 2 ? hot : main)); });
  cell("map", () => { head("ROUTE"); for (let i = 0; i < 130; i++) { c.fillStyle = R() > 0.8 ? main : second; c.fillRect(14 + R() * 484, 50 + R() * 250, 2 + R() * 2, 2 + R() * 2); } const st: [number, number, string][] = [[90, 230, "OVERTIME"], [240, 120, "GOLDEN EXIT"], [420, 200, "HEAD OFFICE"]]; c.setLineDash([9, 8]); line(hot, 3, st.map(([x, y]) => [x, y])); c.setLineDash([]); for (const [x, y, t] of st) { c.strokeStyle = main; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 14, 0, 7); c.stroke(); T(t, x, y + 38, 17, main, "center"); } });
  cell("bars", () => { head("SYSTEMS"); ["FUEL", "AIR", "HULL", "HEAT", "SOUP"].forEach((t, i) => { const v = [0.16, 0.72, S * 0.31, 0.5, 0.97][i]; T(t, 24, 88 + i * 44, 24); c.strokeStyle = second; c.lineWidth = 2; c.strokeRect(120, 68 + i * 44, 360, 24); c.fillStyle = v < 0.3 ? hot : main; for (let q = 0; q < v * 24; q++) c.fillRect(124 + q * 14.8, 72 + i * 44, 11, 16); }); });
  cell("ship", () => { head("SECOND NOTICE"); shipLine(256, 160, 1.35); T(["HULL: MOSTLY", "HULL: YES", "HULL: PERFECT"][S - 1], 24, 292, 20, S === 1 ? hot : main); T("CREW 5  DOG 1", 488, 292, 20, main, "right"); });
  cell("radar", () => { head("CONTACTS"); const x = 170, y = 178; for (const r of [40, 80, 118]) { c.strokeStyle = second; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); } line(second, 1.5, [[x - 118, y], [x + 118, y]]); line(second, 1.5, [[x, y - 118], [x, y + 118]]); const g = c.createConicGradient(0.4, x, y); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.86, "rgba(0,0,0,0)"); g.addColorStop(1, main); c.globalAlpha = 0.6; c.fillStyle = g; c.beginPath(); c.arc(x, y, 118, 0, 7); c.fill(); c.globalAlpha = 1; for (let i = 0; i < 6; i++) { c.fillStyle = i ? main : hot; c.fillRect(x - 90 + R() * 180, y - 80 + R() * 150, 9, 9); } ["ENVELOPES 0", "DRONES    2", "DEBT      1", "", "ALL QUIET"].forEach((t, i) => T(t, 316, 96 + i * 38, 21, i === 2 ? hot : main)); });
  cell("log", () => { head("LOG"); ["0612 STAIRS: STILL THERE", "0640 KETTLE ON", "0641 POWER DIP", "0655 DOG IN AIRLOCK", "0656 DOG OUT OF AIRLOCK", "0702 INVOICE RECEIVED", "0702 INVOICE IGNORED", "_"].forEach((t, i) => T(t, 22, 78 + i * 30, 20, i === 5 ? hot : i % 3 ? main : second)); });
  cell("waves", () => { head("ENGINE"); for (let q = 0; q < 3; q++) line([main, second, hot][q], 3, Array.from({ length: 90 }, (_, i) => [16 + i * 5.4, 100 + q * 76 + Math.sin(i * (0.2 + q * 0.17)) * 24 * (0.5 + 0.5 * Math.sin(i * 0.07 + q)) + (S === 1 ? (R() - 0.5) * 18 : 0)] as [number, number])); for (let i = 0; i < 10; i++) line("rgba(120,160,170,.25)", 1, [[16 + i * 53, 48], [16 + i * 53, 306]]); });
  cell("dials", () => { head("THRUST"); for (let i = 0; i < 3; i++) { const x = 98 + i * 158, y = 176; c.strokeStyle = second; c.lineWidth = 14; c.beginPath(); c.arc(x, y, 56, 2.4, 7); c.stroke(); c.strokeStyle = i === 1 ? hot : main; c.beginPath(); c.arc(x, y, 56, 2.4, 2.4 + 4.6 * [0.6, 0.86, 0.35][i]); c.stroke(); T(["61", "88", "34"][i], x, y + 12, 34, main, "center"); T(["PORT", "MAIN", "STBD"][i], x, 280, 20, second, "center"); } });
  const keys = (rows: number, cols: number, lit: number) => { c.fillStyle = "#15171a"; c.fillRect(0, 0, CW, CH); const w = CW / cols, h = CH / rows; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const on = R() < lit; c.fillStyle = "#050607"; c.fillRect(x * w + 3, y * h + 3, w - 6, h - 6); c.fillStyle = on ? pick([main, hot, "#f2ead0", second, second]) : pick(["#2b2e33", "#34373c", "#25282c"]); c.fillRect(x * w + 6, y * h + 6, w - 12, h - 13); if (on) { c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(x * w + w * 0.28, y * h + h * 0.42, w * 0.44, 3); } } };
  cell("keysA", () => keys(8, 16, [0.16, 0.28, 0.34][S - 1]));
  cell("keysB", () => { keys(5, 12, [0.2, 0.34, 0.4][S - 1]); c.fillStyle = "#101214"; c.fillRect(300, 0, 212, CH); for (let i = 0; i < 5; i++) { c.fillStyle = "#000"; c.fillRect(322 + i * 38, 24, 9, 270); c.fillStyle = i % 2 ? main : "#c8c4b8"; const y = 40 + R() * 210; c.fillRect(312 + i * 38, y, 29, 18); } });
  cell("keysC", () => { c.fillStyle = "#141619"; c.fillRect(0, 0, CW, CH); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = 46 + i * 84, y = 58 + j * 100; c.fillStyle = "#34373c"; c.beginPath(); c.arc(x, y, 28, 0, 7); c.fill(); c.fillStyle = "#0a0b0c"; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill(); const a = R() * 5; line("#d8d4c8", 4, [[x, y], [x + Math.cos(a) * 24, y + Math.sin(a) * 24]]); c.fillStyle = R() > 0.5 ? main : hot; c.fillRect(x - 4, y + 34, 8, 6); } });
  cell("board", () => { c.fillStyle = "#1a1c1f"; c.fillRect(0, 0, CW, CH); for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) { const x = 40 + i * 33 + r * 5, y = 60 + r * 46; if (x > 470) continue; c.fillStyle = "#3a3d42"; c.fillRect(x, y, 28, 38); c.fillStyle = "#8f918f"; c.fillRect(x + 9, y + 10, 9, 3); } c.fillStyle = "#3a3d42"; c.fillRect(140, 250, 220, 34); });
  cell("dead", () => { c.fillStyle = "#070808"; c.fillRect(0, 0, CW, CH); line("#3c4040", 2, [[210, 120], [40, 20]]); line("#3c4040", 2, [[210, 120], [330, 10]]); line("#3c4040", 2, [[210, 120], [480, 190]]); line("#3c4040", 2, [[210, 120], [150, 310]]); line("#2a2d2d", 1.5, [[126, 70], [270, 66], [345, 155], [180, 215], [126, 70]]); });
  cell("lost", () => { for (let i = 0; i < 5200; i++) { const v = Math.floor(R() * 110); c.fillStyle = `rgb(${v},${v * 0.8},${v * 0.55})`; c.fillRect(R() * CW, R() * CH, 5, 3); } c.fillStyle = "#000"; c.fillRect(110, 124, 292, 70); T("NO SIGNAL", 256, 172, 42, hot, "center"); });
  cell("strip", () => { ["PWR", "AIR", "GRV", "TEA"].forEach((t, i) => { T(t, 24, 70 + i * 74, 40); for (let q = 0; q < 8; q++) { c.fillStyle = q < [5, 7, 6, 8][i] ? main : "#20262a"; c.fillRect(150 + q * 42, 40 + i * 74, 30, 34); } }); });
  cell("amber", () => { head("CAPTAIN'S NOTES"); ["1. DON'T TOUCH THE", "   RED ONE.", "2. IT'S ALL RED.", "3. ASK NAN."].forEach((t, i) => T(t, 26, 100 + i * 48, 30)); });
  cell("warn", () => { c.fillStyle = hot; c.fillRect(20, 56, CW - 40, CH - 90); T("CHECK", 256, 160, 74, "#140a04", "center"); T("ENGINE", 256, 236, 74, "#140a04", "center"); });
  texture.update();
  texture.anisotropicFilteringLevel = 16;
  texture.level = 1.35;
  return texture;
}
