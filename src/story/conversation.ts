// CONVERSATION — walks through the lines in config/storyData.ts. Knows nothing about the screen.

import { ITEMS, LINES, VARIANTS, type Choice, type Line } from "../config/storyData";
import { GIFTS } from "../config/loveData";
import type { StoryState } from "./story";

export class Conversation {
  private key: string | null;

  constructor(first: string, private readonly story: StoryState) {
    this.key = null;
    this.open(first);
  }

  /** Null when it's over. */
  get line(): Line | null {
    return this.key === null ? null : LINES[this.key];
  }

  /** Its name in config/storyData.ts. */
  get name(): string {
    return this.key ?? "";
  }

  /** The answers you can give right now. Empty: just carry on. */
  get choices(): Choice[] {
    return (this.line?.choices ?? []).filter((c) => !c.if || c.if(this.story));
  }

  /** On to the next line, for lines without choices. */
  next(): void {
    if (this.choices.length === 0) this.leaveFor(this.line?.to ?? null);
  }

  choose(index: number): void {
    const c = this.choices[index];
    if (!c) return;
    if (c.buy && !this.story.buy(c.buy)) return this.leaveFor(`${ITEMS[c.buy].shop} poor`);
    if (c.gift && !this.story.love.buy(c.gift)) return this.leaveFor(`${GIFTS[c.gift].shop} poor`);
    if (c.deed) this.story.deed(c.deed);
    if (c.event) this.story.event(c.event);
    this.leaveFor(c.to);
  }

  private leaveFor(key: string | null): void {
    // What a line sets in motion happens when you've read it.
    if (this.line?.deed) this.story.deed(this.line.deed);
    if (this.line?.event) this.story.event(this.line.event);
    this.open(key);
  }

  private open(key: string | null): void {
    if (key !== null && key in VARIANTS) key = VARIANTS[key](this.story);
    if (key !== null && !(key in LINES)) throw new Error(`There is no line called "${key}"`);
    this.key = key;
  }
}
