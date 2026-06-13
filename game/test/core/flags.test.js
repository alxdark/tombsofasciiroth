import { describe, it, expect } from "vitest";
import {
  PLAYER,
  PARALYZED,
  FIRE_RESISTANT,
  POISONED,
  TURNED_TO_STONE,
  MELEE_WEAPON,
  WEAPON,
  AQUATIC,
  PENETRABLE,
  ETHEREAL,
  is,
  not,
  description,
  getFlag,
} from "../../src/core/flags.ts";

describe("flag constants", () => {
  it("PLAYER is bit 0", () => {
    expect(PLAYER).toBe(1);
  });

  it("MELEE_WEAPON includes WEAPON", () => {
    expect(is(WEAPON, MELEE_WEAPON)).toBe(true);
  });

  it("AQUATIC includes PENETRABLE and ETHEREAL", () => {
    expect(is(PENETRABLE, AQUATIC)).toBe(true);
    expect(is(ETHEREAL, AQUATIC)).toBe(true);
  });
});

describe("is / not", () => {
  it("is() returns true when flag is set", () => {
    const flags = PLAYER | PARALYZED;
    expect(is(PLAYER, flags)).toBe(true);
    expect(is(PARALYZED, flags)).toBe(true);
  });

  it("is() returns false when flag is not set", () => {
    expect(is(POISONED, PLAYER)).toBe(false);
  });

  it("not() is the inverse of is()", () => {
    const flags = PLAYER;
    expect(not(POISONED, flags)).toBe(true);
    expect(not(PLAYER, flags)).toBe(false);
  });
});

describe("description", () => {
  it("returns empty string for no visible flags", () => {
    expect(description(PLAYER)).toBe("");
  });

  it("lists player-visible flags", () => {
    const flags = PARALYZED | FIRE_RESISTANT;
    const desc = description(flags);
    expect(desc).toContain("Paralyzed");
    expect(desc).toContain("Fire Resistant");
  });

  it("lists multiple flags comma-separated", () => {
    const desc = description(POISONED | TURNED_TO_STONE);
    expect(desc).toContain(",");
  });
});

describe("getFlag", () => {
  it("returns the flag constant for a known label", () => {
    expect(getFlag("Paralyzed")).toBe(PARALYZED);
    expect(getFlag("Fire Resistant")).toBe(FIRE_RESISTANT);
  });

  it("returns -1 for unknown label", () => {
    expect(getFlag("Unknown Thing")).toBe(-1);
  });
});
