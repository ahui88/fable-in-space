// TRANSFORM DATA — how what you do shows on your body. The rules are in story/transformation.ts.

export const TRANSFORM = {
  /** Age at the start, and how much XP spent makes you a year older. All thirteen upgrades: 22 to 70. */
  startAge: 22,
  xpPerYear: 37,
  /** Between these ages the body goes from grown up to old. */
  old: { from: 30, to: 66 },
  gray: { from: 36, to: 58 },
  beardFrom: 50,
  /** You start as a nobody: lean. A full tree makes you this much stronger, leaner, taller. */
  startBuild: -0.5,
  strengthBuild: 1.5,
  skillBuild: -0.3,
  skillHeight: 0.05,
  /** Good or evil starts to show here, and is complete there (0..100). */
  morals: { from: 15, to: 70 },
  colors: {
    gray: "#dcdcd8",
    /** Gloves and boots of someone with a full Skill tree. */
    skill: "#1c9cc4",
    good: { suit: "#ffffff", trim: "#ffcf5a", gear: "#e8b23c", eyes: "#9fe8ff", halo: "#ffe28a", marks: "#7fd4ff" },
    evil: { suit: "#2b2430", trim: "#a81f2d", gear: "#4a1019", eyes: "#ff2a1a", skin: "#a99c9c", marks: "#ff3355" },
    neutral: { marks: "#a487ff" },
  },
} as const;

/** Said once, when you cross a line. */
export const LOOK_NEWS = {
  age: [
    { at: 30, title: "You're 30", text: "Your knees have opened a file." },
    { at: 40, title: "You're 40", text: "First gray hair. It has seniority." },
    { at: 50, title: "You're 50", text: "The beard came by itself. It says it's staying." },
    { at: 60, title: "You're 60", text: "You make a noise when you sit down. It's a good noise." },
  ],
  good: { title: "You're glowing", text: "A halo has appeared. It's a hologram, and slightly crooked." },
  evil: { title: "Something's off", text: "Your eyes have turned red. Dr. Maybe says it's 'on trend'." },
} as const;

/** What people say about you when you look the part. */
export const LOOK_BARKS = {
  good: ["Is that a HALO? Is it licensed?", "You're so shiny I can see my regrets.", "Evening, saint. Mind the ceiling fan."],
  evil: ["Your eyes are doing a thing.", "I'll... stand over here.", "Lovely veins. Very... visible."],
  old: ["Need a hand crossing the street? It's a short street.", "My granddad had that beard. Different owner.", "You were younger this morning."],
  strong: ["Do you lift, or do things just leave?", "That suit is working overtime. Ha.", "Could you open this jar? And that safe?"],
  will: ["You're humming. And glowing. In that order.", "Are those tattoos on? Like, switched on?", "Don't touch the lamps, please."],
} as const;
export type Trait = keyof typeof LOOK_BARKS;
