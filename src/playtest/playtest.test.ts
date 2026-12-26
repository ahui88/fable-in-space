import { describe, expect, it } from "vitest";
import { StoryState } from "../story/story";
import { moralWords, tester } from "./playtest";

describe("playtest", () => {
  it("says how good he is in words", () => {
    expect([-100, -40, 0, 15, 40, 70].map(moralWords)).toEqual(["fully wicked", "partly wicked", "neutral", "neutral", "partly good", "fully good"]);
  });
  it("starts as someone a save can hold", () => {
    const back = StoryState.from(JSON.parse(JSON.stringify(tester())));
    expect([back?.name, back?.stage, back?.trip, back?.house, back?.final]).toEqual(["Tester", "done", "done", "open", "mail"]);
  });
});
