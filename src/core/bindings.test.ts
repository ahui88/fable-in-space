import { describe, expect, it } from "vitest";
import { ACTIONS, Bindings, DEFAULT_KEYS } from "./bindings";
import { Settings } from "./settings";

describe("Bindings", () => {
  it("no key does two things by default", () => {
    const all = ACTIONS.flatMap((a) => DEFAULT_KEYS[a]);
    expect(new Set(all).size).toBe(all.length);
  });
  it("a new key replaces the old one", () => {
    const b = new Bindings();
    expect(b.set("parry", "KeyT")).toBeNull();
    expect(b.actionFor("KeyT")).toBe("parry");
    expect(b.actionFor("KeyE")).toBeUndefined();
    expect(b.label("parry")).toBe("T");
  });
  it("says who loses the key when two actions want it", () => {
    const b = new Bindings();
    expect(b.set("parry", "Space")).toBe("jump");
    expect(b.unset).toEqual(["jump"]);
    expect(b.label("jump")).toBe("(no key)");
    b.reset();
    expect(b.unset).toEqual([]);
    expect(b.actionFor("Space")).toBe("jump");
  });
  it("mouse buttons work, Esc can't be used", () => {
    const b = new Bindings();
    expect(b.set("attack", "Mouse2")).toBe("aim");
    expect(b.set("aim", "Escape")).toBe("reserved");
  });
  it("survives a reload, and ignores nonsense", () => {
    const b = new Bindings();
    b.set("dodge", "KeyC");
    const back = new Bindings(JSON.parse(JSON.stringify(b)));
    expect(back.toJSON()).toEqual(b.toJSON());
    const odd = new Bindings({ jump: "Space", dodge: [4, "KeyC", "Escape"], parry: ["KeyC"], power1: undefined });
    expect(odd.codes("dodge")).toEqual(["KeyC"]);
    expect(odd.codes("parry")).toEqual([]);
    expect(odd.codes("power1")).toEqual(["KeyQ"]);
    expect(new Settings({ sound: 7, music: "loud", keys: 3 })).toMatchObject({ sound: 1, music: 0.6 });
  });

  it("gives a new action a spare key when an older save already uses its default", () => {
    const old = new Bindings({ jump: ["KeyV"], attack: ["Mouse0"] });
    expect(old.codes("jump")).toEqual(["KeyV"]);
    expect(old.codes("power2")).toEqual(["KeyX"]);
    expect(new Bindings({ jump: ["Space"] }).codes("power2")).toEqual(["KeyV"]);
    expect(new Bindings({ power2: [] }).codes("power2")).toEqual([]); // cleared on purpose
  });
});
