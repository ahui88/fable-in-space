// VIEW DATA — how good and evil change the way the hero SEES the world.
//
// The world itself never changes. A wicked hero sees rust, dirt and heavy skies. A good one
// sees chrome, clean paint and bright color. In between, the world looks as it is.
// The rules are in look/viewpoint.ts, the drawing in the other files of look/.

/** One way of seeing. Everything between two of them is a blend. */
export interface View {
  /** 0..1: how much paint has chipped off, and how much dirt has run down. */
  wear: number;
  dirt: number;
  /** 0..1: how polished everything is. */
  shine: number;
  /** Of painted things: 1 = as made. */
  color: number;
  light: number;
  /** Of the finished picture. */
  exposure: number;
  contrast: number;
  /** -100..100 */
  saturation: number;
  /** 0..100: teal in the shadows, cream in the light, like an old poster. */
  cool: number;
  grain: number;
  vignette: number;
  bloom: number;
  /** Of the air: 1 = as made. */
  sun: number;
  ambient: number;
  haze: number;
  /** Mixed into sky, haze and sunlight, this strongly. */
  tint: string;
  tinted: number;
  clouds: number;
}

export const VIEWS: { wicked: View; plain: View; good: View } = {
  wicked: { wear: 0.8, dirt: 0.95, shine: 0, color: 0.62, light: 0.92, exposure: 1.12, contrast: 1.26, saturation: -22, cool: 0, grain: 9, vignette: 1.7, bloom: 0.18, sun: 0.88, ambient: 0.92, haze: 1.4, tint: "#8d7a62", tinted: 0.5, clouds: 1 },
  plain: { wear: 0.28, dirt: 0.42, shine: 0.1, color: 1, light: 1.05, exposure: 1.08, contrast: 1.14, saturation: 2, cool: 5, grain: 0, vignette: 0.8, bloom: 0.25, sun: 1, ambient: 1.05, haze: 1, tint: "#ffffff", tinted: 0, clouds: 0.6 },
  good: { wear: 0, dirt: 0, shine: 1, color: 1.16, light: 1.16, exposure: 1.12, contrast: 1.14, saturation: 14, cool: 30, grain: 0, vignette: 0.3, bloom: 0.32, sun: 1.08, ambient: 1.18, haze: 0.5, tint: "#3fc4c4", tinted: 0.3, clouds: 0.05 },
};

export const SEEING = {
  /** Seconds to drift all the way from plain to one end. Slow on purpose: you notice it later. */
  drift: 60,
  /** A deed this big is felt at once. */
  shockFrom: 10,
  /** How far the view jumps per point, how far at most, and how many seconds that takes to fade. */
  shock: { perPoint: 0.022, most: 0.5, fade: 7 },
} as const;

/** Said once per game session, when the view has clearly turned. */
export const SEEN_NEWS = {
  at: 0.4,
  good: { title: "Everything gleams", text: "Has it always been this shiny? Nobody else seems to notice. (You can switch this off in Settings.)" },
  evil: { title: "Everything looks filthy", text: "It didn't use to. Everyone else says it's fine. (You can switch this off in Settings.)" },
} as const;
