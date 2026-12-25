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
  | "hardHat" | "cap" | "goggles" | "glasses" | "moustache" | "tie" | "apron" | "hammer" | "tablet" | "stethoscope" | "backpack" | "kerchief" | "parcel" | "bowTie" | "cummerbund" | "shades" | "shards" | "horns";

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
