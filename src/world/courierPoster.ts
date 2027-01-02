// THE COURIER, as painted by someone who has had him described. For billboards: an old travel poster in five colors.

type Mood = "plain" | "good" | "evil";
const INKS: Record<Mood, { sky: string; ray: string; skin: string; shade: string; hair: string; suit: string; trim: string; line: string }> = {
  plain: { sky: "#e9b667", ray: "#f2cb86", skin: "#dca27a", shade: "#a9633f", hair: "#4a2c20", suit: "#ece6d6", trim: "#d2622b", line: "#2c1b16" },
  good: { sky: "#7fb7ae", ray: "#a5cfbf", skin: "#e5b08a", shade: "#b87350", hair: "#5a3826", suit: "#f6efdc", trim: "#e0a63a", line: "#24322f" },
  evil: { sky: "#7a1f1c", ray: "#992c22", skin: "#c99076", shade: "#5c2622", hair: "#1c1214", suit: "#3a3238", trim: "#e0431f", line: "#150b0c" },
};

export function paintCourier(c: CanvasRenderingContext2D, w: number, h: number, mood: Mood): void {
  const ink = INKS[mood];
  const k = w / 236;
  const shape = (color: string, draw: () => void) => {
    c.fillStyle = color;
    c.beginPath();
    draw();
    c.fill();
  };
  c.fillStyle = ink.sky;
  c.fillRect(0, 0, w, h);
  c.scale(k, k);
  const H = h / k;
  // Rays behind him
  for (let i = 0; i < 18; i += 2) shape(ink.ray, () => {
    c.moveTo(118, 118);
    c.lineTo(118 + Math.cos((i * Math.PI) / 9) * 260, 118 + Math.sin((i * Math.PI) / 9) * 260);
    c.lineTo(118 + Math.cos(((i + 1) * Math.PI) / 9) * 260, 118 + Math.sin(((i + 1) * Math.PI) / 9) * 260);
  });
  if (mood === "good") {
    c.strokeStyle = "#ffe9a8";
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(120, 30, 44, 11, -0.08, 0, 7);
    c.stroke();
  }
  if (mood === "evil") for (const s of [-1, 1]) shape("#d8c2a0", () => {
    c.moveTo(118 + s * 30, 62);
    c.quadraticCurveTo(118 + s * 66, 50, 118 + s * 62, 14);
    c.quadraticCurveTo(118 + s * 84, 52, 118 + s * 46, 80);
  });
  // Shoulders, collar
  shape(ink.suit, () => {
    c.moveTo(6, H);
    c.quadraticCurveTo(14, 214, 78, 200);
    c.lineTo(158, 200);
    c.quadraticCurveTo(222, 214, 230, H);
  });
  shape(ink.line, () => { c.moveTo(118, 236); c.lineTo(112, H); c.lineTo(124, H); });
  for (const s of [-1, 1]) {
    shape(ink.trim, () => { c.moveTo(118 + s * 84, 218); c.lineTo(118 + s * 104, 232); c.lineTo(118 + s * 94, H); c.lineTo(118 + s * 68, H); });
    shape(ink.trim, () => { c.moveTo(118 + s * 42, 190); c.lineTo(118 + s * 54, 212); c.lineTo(118 + s * 6, 244); c.lineTo(118, 226); });
  }
  // Neck, face
  shape(ink.shade, () => c.rect(90, 160, 56, 50));
  shape(ink.skin, () => {
    c.moveTo(68, 92);
    c.bezierCurveTo(66, 150, 84, 188, 118, 194);
    c.bezierCurveTo(152, 188, 170, 150, 168, 92);
    c.bezierCurveTo(166, 50, 70, 50, 68, 92);
  });
  for (const s of [-1, 1]) shape(s < 0 ? ink.skin : ink.shade, () => c.ellipse(118 + s * 51, 118, 9, 16, s * 0.15, 0, 7));
  // The side away from the sun, cut in one piece
  shape(ink.shade, () => {
    c.moveTo(168, 92);
    c.bezierCurveTo(170, 150, 152, 188, 118, 194);
    c.bezierCurveTo(136, 180, 140, 164, 134, 150);
    c.lineTo(126, 140);
    c.lineTo(132, 132);
    c.lineTo(126, 106);
    c.bezierCurveTo(150, 104, 158, 96, 154, 66);
  });
  // Eyes: he looks at whoever owes him an explanation
  for (const s of [-1, 1]) {
    const x = 118 + s * 24;
    shape(mood === "evil" ? "#ffb23d" : "#fbf4e2", () => c.ellipse(x, 110, 11, mood === "evil" ? 4.6 : 6.4, 0, 0, 7));
    shape(mood === "evil" ? "#a5160c" : ink.line, () => c.ellipse(x + 2, 110, 4.6, 4.8, 0, 0, 7));
    shape(ink.line, () => {
      const t = mood === "evil" ? 7 : mood === "good" ? -2 : 1.5;
      c.moveTo(x - s * 15, 96 + t); c.lineTo(x + s * 15, 95 - t); c.lineTo(x + s * 16, 99 - t); c.lineTo(x - s * 14, 103 + t);
    });
  }
  // Mouth, a day without shaving
  c.globalAlpha = 0.28;
  shape(ink.line, () => { c.moveTo(74, 138); c.bezierCurveTo(84, 184, 104, 194, 118, 194); c.bezierCurveTo(132, 194, 152, 184, 162, 138); c.bezierCurveTo(146, 160, 130, 152, 118, 152); c.bezierCurveTo(106, 152, 90, 160, 74, 138); });
  c.globalAlpha = 1;
  c.strokeStyle = ink.line;
  c.lineCap = "round";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(100, 168);
  c.quadraticCurveTo(118, mood === "plain" ? 170 : 178, 138, mood === "evil" ? 160 : mood === "good" ? 163 : 166);
  c.stroke();
  // Hair
  shape(ink.hair, () => {
    c.moveTo(64, 104);
    c.bezierCurveTo(52, 44, 92, 26, 126, 32);
    c.bezierCurveTo(166, 30, 184, 62, 172, 104);
    c.bezierCurveTo(166, 88, 160, 80, 150, 74);
    c.bezierCurveTo(128, 82, 102, 78, 88, 70);
    c.bezierCurveTo(78, 78, 70, 88, 64, 104);
  });
  // Years in the sun: specks where the paint has gone, and the joints between the sheets
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.globalAlpha = 0.34;
  for (let i = 0; i < 420; i++) shape(i % 3 ? "#f4ead2" : ink.line, () => c.rect(rand() * 236, rand() * H, 0.6 + rand() ** 4 * 5, 0.6 + rand() ** 4 * 4));
  c.globalAlpha = 0.22;
  c.fillStyle = ink.line;
  c.fillRect(0, H / 2, 236, 1.4);
  c.fillRect(118, 0, 1.4, H);
  c.globalAlpha = 1;
}
