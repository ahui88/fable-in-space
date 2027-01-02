// TEXT SIZE — one number from the settings makes everything you read larger.
//
// The game's texts are laid out in pixels, so the whole box grows with its words (CSS "zoom").
// Things that follow a spot in the world are not in this list: growing would move them.

const BOXES = [
  "#hud .vitals", "#hud .power", "#hud .pools", "#hud .wave", "#hud .boss", "#hud .announce", "#hud .gun", "#hud .placing", "#hud .help", "#hud .prompt div",
  "#story .quest", "#story .use", "#story .hint", "#story .toasts", "#story .card > div", "#story .curtain > div",
  "#talk", "#title .side", "#settings .page", "#pause .menu", "#gestures",
];
export const TEXT_SIZE_STYLE = `${BOXES.join(", ")} { zoom: var(--text, 1); }
  #hud:not(.touch) .pools { bottom: calc(16px + (var(--text, 1) - 1) * 130px); }
  #story .bubble { font-size: calc(14px * var(--text, 1)) !important; max-width: calc(220px * var(--text, 1)) !important; }
  #hud .number { font-size: calc(18px * var(--text, 1)); } #hud .number.strong { font-size: calc(27px * var(--text, 1)); } #hud .number.word { font-size: calc(15px * var(--text, 1)); }`;
