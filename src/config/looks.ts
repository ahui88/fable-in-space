// ─────────────────────────────────────────────────────────────────────────────
// LOOKS — what everyone looks like, as data.
//
// There are two bodies, a man's and a woman's. Everything else is a choice here: skin,
// hair, build, age, clothes, and things to wear. To put someone new in the game, add
// a look. (From a photo: describe the person in these terms. The photo itself never
// goes into this public repository. Ask people before you put them in a game!)
// ─────────────────────────────────────────────────────────────────────────────

import type { Face } from "../people/face";
import type { PersonId } from "./storyData";

export type HairStyle = "parted" | "buzzed" | "long" | "buns" | "bald";
export type Extra =
  | "hardHat" | "cap" | "goggles" | "glasses" | "moustache" | "tie" | "apron" | "hammer" | "tablet" | "stethoscope" | "backpack" | "kerchief" | "parcel" | "bowTie" | "cummerbund" | "shades" | "shards" | "horns" | "topHat" | "monocle" | "pouches";

export interface Look {
  body: "man" | "woman";
  /** #rrggbb, like every color here. */
  skin: string;
  hair: HairStyle;
  hairColor: string;
  beard?: boolean;
  /** Leave out for the face the body comes with: stern and narrow. */
  face?: Face;
  /** 1 = normal height. */
  tall?: number;
  /** -1 thin .. 1 very strong. The body itself is heroic, so ordinary people sit around -0.7. */
  build: number;
  /** 0 grown up .. 1 old: thin, bent, and with a bigger nose for trouble. */
  age: number;
  shirt: string;
  /** Lower half of the sleeves. Leave out for the shirt's color, null for bare arms. */
  sleeves?: string | null;
  trousers: string;
  /** Null: bare hands. */
  gloves: string | null;
  boots: string;
  /** Belt and cuffs. */
  trim: string;
  /** Loose shirt and trousers. Without them clothes fit like a space suit. */
  loose?: boolean;
  /** Worn over the shirt. */
  jacket?: { color: string; sleeves: boolean };
  extras: Extra[];
}

export const HERO_LOOK: Look = {
  body: "man", skin: "#c98f6b", hair: "parted", hairColor: "#5c3a28", build: 0, age: 0,
  shirt: "#e1e4ec", trousers: "#e1e4ec", gloves: "#3e4456", boots: "#3e4456", trim: "#f28c33", extras: [],
};

export const LOOKS: Record<PersonId, Look> = {
  pip: {
    loose: true, body: "man", skin: "#e8bfa0", hair: "parted", hairColor: "#b5863f", build: -1, age: 0,
    shirt: "#eef1f5", trousers: "#2c3550", gloves: null, boots: "#1b1f2c", trim: "#1b1f2c", jacket: { color: "#34406a", sleeves: true }, extras: ["tie", "glasses", "tablet"],
  },
  dot: {
    loose: true, body: "woman", skin: "#a8714d", hair: "buns", hairColor: "#c9c6c2", build: -0.2, age: 0.35,
    shirt: "#7a4a38", trousers: "#4a4238", gloves: "#3a322a", boots: "#2b2520", trim: "#d9a441", jacket: { color: "#e2852e", sleeves: false }, extras: ["kerchief", "goggles"],
  },
  doc: {
    loose: true, body: "woman", skin: "#e6c3a4", hair: "long", hairColor: "#3a2430", build: -0.8, age: 0.1,
    shirt: "#6fb3a8", trousers: "#5b6470", gloves: "#8fd0c4", boots: "#3a3f48", trim: "#c94f4f", jacket: { color: "#f1efe8", sleeves: true }, extras: ["goggles", "stethoscope"],
  },
  gus: {
    loose: true, body: "man", skin: "#8a5a3c", hair: "bald", hairColor: "#2a2220", beard: true, build: 0.55, age: 0.1,
    shirt: "#6b7a4a", sleeves: null, trousers: "#3c3a34", gloves: null, boots: "#2a2622", trim: "#2a2622", extras: ["apron"],
  },
  nessa: {
    loose: true, body: "woman", skin: "#6f452f", hair: "long", hairColor: "#1d1716", build: -0.5, age: 0,
    shirt: "#c2417a", trousers: "#38305a", gloves: null, boots: "#241f38", trim: "#ffd166", extras: ["cap"],
  },
  tilly: {
    loose: true, body: "woman", skin: "#efc9ae", hair: "buns", hairColor: "#c0522d", build: -0.7, age: 0,
    shirt: "#d8c9a3", sleeves: null, trousers: "#556b7a", gloves: "#4a3b2c", boots: "#33291f", trim: "#d9a441", extras: ["hardHat", "goggles"],
  },
  marl: {
    loose: true, body: "man", skin: "#d9ab88", hair: "buzzed", hairColor: "#dcdad4", beard: true, build: -0.6, age: 0.95,
    shirt: "#8a7a62", trousers: "#55503f", gloves: null, boots: "#30291f", trim: "#6b5836", jacket: { color: "#5f6b52", sleeves: false }, extras: ["cap"],
  },
  bo: {
    loose: true, body: "man", skin: "#5d3a28", hair: "buzzed", hairColor: "#17110f", build: 0.8, age: 0,
    shirt: "#c7713a", sleeves: null, trousers: "#4a4f5a", gloves: "#3a322a", boots: "#2b2520", trim: "#d9a441", extras: ["hardHat"],
  },
  // The Second Notice
  nan: {
    loose: true, body: "woman", skin: "#d2a07c", hair: "buns", hairColor: "#eeece6", build: -0.55, age: 1, tall: 0.92,
    shirt: "#7a8fb8", trousers: "#5a4a5e", gloves: null, boots: "#8c3f3a", trim: "#e8dcc2", jacket: { color: "#b8576a", sleeves: false }, extras: ["glasses", "kerchief"],
  },
  // The Golden Exit
  vesper: {
    loose: true, body: "man", skin: "#dcb79c", hair: "parted", hairColor: "#17131c", build: -0.85, age: 0.25, tall: 1.05,
    shirt: "#f3f1ea", trousers: "#1d1626", gloves: "#f3f1ea", boots: "#101116", trim: "#e0b03a", jacket: { color: "#8a1f4a", sleeves: true }, extras: ["bowTie", "moustache"],
  },
  lou: {
    loose: true, body: "woman", skin: "#cf9a76", hair: "long", hairColor: "#c9a06a", build: -0.35, age: 0.6,
    shirt: "#f28c5a", trousers: "#3f8f8a", gloves: null, boots: "#d9cbb0", trim: "#ffd166", jacket: { color: "#d94a7a", sleeves: false }, extras: ["shades", "backpack"],
  },
  ferris: {
    loose: true, body: "man", skin: "#b98a68", hair: "bald", hairColor: "#8a8a8a", build: -0.7, age: 0.7,
    shirt: "#c9d4dc", trousers: "#3a4a5e", gloves: null, boots: "#22262e", trim: "#22262e", jacket: { color: "#4a5a72", sleeves: false }, extras: ["glasses", "tie"],
  },
  odette: {
    loose: true, body: "woman", skin: "#8a5a3c", hair: "buns", hairColor: "#2a1a2a", build: -0.6, age: 0,
    shirt: "#ffd166", trousers: "#7a2a50", gloves: null, boots: "#4a1a34", trim: "#7a2a50", extras: ["kerchief"],
  },
  flo: {
    loose: true, body: "woman", skin: "#efc9ae", hair: "long", hairColor: "#e0502e", build: -0.8, age: 0.15,
    shirt: "#8a5ad0", trousers: "#e85f9a", gloves: null, boots: "#f0e2c8", trim: "#ffd166", extras: ["shades"],
  },
  moss: {
    loose: true, body: "man", skin: "#c98f6b", hair: "buzzed", hairColor: "#8a7a62", beard: true, build: -0.3, age: 0.5,
    shirt: "#3f9f7a", trousers: "#d9c9a3", gloves: null, boots: "#6b4a34", trim: "#6b4a34", extras: ["cap"],
  },
  // Head Office
  wren: {
    loose: true, body: "woman", skin: "#e8bfa0", hair: "buns", hairColor: "#6a4a8a", build: -0.7, age: 0.15,
    shirt: "#eef1f5", trousers: "#2c3550", gloves: null, boots: "#1b1f2c", trim: "#24507a", jacket: { color: "#3f6fa0", sleeves: true }, extras: ["glasses", "kerchief"],
  },
  barnaby: {
    loose: true, body: "man", skin: "#d9ab88", hair: "parted", hairColor: "#c9c6c2", build: -0.9, age: 0.75,
    shirt: "#f0e6d2", trousers: "#5a4a3a", gloves: null, boots: "#2b2118", trim: "#2b2118", jacket: { color: "#8a6a4a", sleeves: false }, extras: ["glasses", "bowTie", "moustache"],
  },
  ottoline: {
    loose: true, body: "woman", skin: "#8a5a3c", hair: "long", hairColor: "#1d1716", build: -0.6, age: 0.3,
    shirt: "#ff8fc0", trousers: "#5b6470", gloves: "#f4f7fa", boots: "#3a3f48", trim: "#ff5fa2", jacket: { color: "#f4f7fa", sleeves: true }, extras: ["tablet"],
  },
  hollis: {
    loose: true, body: "man", skin: "#5d3a28", hair: "buzzed", hairColor: "#dcdad4", beard: true, build: -0.35, age: 0.8,
    shirt: "#5f7a6a", trousers: "#3f4f48", gloves: "#e0b03a", boots: "#2a2622", trim: "#2a2622", extras: ["cap"],
  },
  // Still Life
  ida: {
    loose: true, body: "woman", skin: "#e0b698", hair: "buns", hairColor: "#dcd6cc", build: -0.55, age: 0.8, tall: 0.95,
    shirt: "#6f95a8", trousers: "#5a4a3e", gloves: null, boots: "#7a4a30", trim: "#e0b040", extras: ["apron", "kerchief"],
  },
  bertram: {
    loose: true, body: "man", skin: "#e4b896", hair: "parted", hairColor: "#6b4326", build: -0.6, age: 0.4, tall: 1.02,
    shirt: "#f3f1ea", trousers: "#3a3f4a", gloves: "#e9e2d0", boots: "#241f1c", trim: "#e0b03a", jacket: { color: "#5a2f4a", sleeves: true }, extras: ["topHat", "monocle", "bowTie", "moustache"],
  },
};

/** What the clinic leaves you with, one knockout after the other. */
export const SCARS = ["cheek", "eye", "arm", "shoulder", "jaw", "ear"] as const;
export type Scar = (typeof SCARS)[number];
export const SCAR_NEWS: Record<Scar, string> = {
  cheek: "Dr. Maybe has given you a scar. It has character. It's not yours.",
  eye: "Dr. Maybe has replaced your left eye. It was on offer.",
  arm: "Dr. Maybe has reinforced your arm with part of a fridge.",
  shoulder: "Dr. Maybe has bolted something to your shoulder. She won't say what.",
  jaw: "Dr. Maybe has upgraded your jaw. Soup is now mandatory.",
  ear: "Dr. Maybe has fitted an antenna. You can hear adverts.",
};
