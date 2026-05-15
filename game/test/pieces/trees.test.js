import { describe, it, expect, beforeAll } from "vitest";
import { registerTrees } from "../../src/pieces/agents/trees.js";
import { Registry } from "../../src/core/registry.js";
import { ORGANIC, PENETRABLE } from "../../src/core/flags.js";
import {
  BURNTWOOD,
  BUSHES,
  DARKGREEN,
  DARKOLIVEGREEN,
  FOREST,
  GRASS,
  SADDLEBROWN,
} from "../../src/core/color.js";

beforeAll(() => {
  registerTrees();
});

// ── registerTrees ─────────────────────────────────────────────────────────────

describe("registerTrees", () => {
  it("registers without throwing", () => {
    expect(() => registerTrees()).not.toThrow();
  });

  it("registers all eleven tree types", () => {
    const types = [
      "Alder",
      "Cactus",
      "Cypress",
      "Elm",
      "Fir",
      "Hemlock",
      "Maple",
      "Oak",
      "Spruce",
      "Willow",
      "Stump",
    ];
    for (const type of types) {
      expect(() => Registry.get(type)).not.toThrow();
    }
  });
});

// ── Shared tree properties ────────────────────────────────────────────────────

describe.each([
  ["Alder", "Alder Tree", "ϒ", FOREST],
  ["Cactus", "Cactus", "ψ", DARKOLIVEGREEN],
  ["Cypress", "Cypress Tree", "ϒ", GRASS],
  ["Elm", "Elm Tree", "♣", BUSHES],
  ["Fir", "Fir Tree", "♠", FOREST],
  ["Hemlock", "Hemlock Tree", "♠", BUSHES],
  ["Maple", "Maple Tree", "♣", GRASS],
  ["Oak", "Oak Tree", "♣", FOREST],
  ["Spruce", "Spruce Tree", "♠", GRASS],
  ["Willow", "Willow Tree", "ϒ", BUSHES],
])("%s", (typeId, expectedName, expectedChar, expectedColor) => {
  it("has correct name", () => {
    expect(Registry.get(typeId).name).toBe(expectedName);
  });

  it("has ORGANIC flag", () => {
    expect(Registry.get(typeId).flags & ORGANIC).toBeTruthy();
  });

  it("does not have PENETRABLE flag", () => {
    expect(Registry.get(typeId).flags & PENETRABLE).toBeFalsy();
  });

  it("has isTree = true", () => {
    expect(Registry.get(typeId).isTree).toBe(true);
  });

  it("has correct symbol character", () => {
    expect(Registry.get(typeId).symbol.entity).toBe(expectedChar);
  });

  it("has correct symbol color", () => {
    expect(Registry.get(typeId).symbol.color).toBe(expectedColor);
  });

  it("serializer stores as typeId", () => {
    expect(Registry.serialize(Registry.get(typeId))).toBe(typeId);
  });
});

// ── Stump ─────────────────────────────────────────────────────────────────────

describe("Stump", () => {
  it("has name Stump", () => {
    expect(Registry.get("Stump").name).toBe("Stump");
  });

  it("has ORGANIC flag", () => {
    expect(Registry.get("Stump").flags & ORGANIC).toBeTruthy();
  });

  it("has PENETRABLE flag", () => {
    expect(Registry.get("Stump").flags & PENETRABLE).toBeTruthy();
  });

  it("has isTree = true", () => {
    expect(Registry.get("Stump").isTree).toBe(true);
  });

  it("has correct symbol character", () => {
    expect(Registry.get("Stump").symbol.entity).toBe("╨");
  });

  it("has correct symbol foreground color", () => {
    expect(Registry.get("Stump").symbol.color).toBe(SADDLEBROWN);
  });

  it("serializer stores as Stump", () => {
    expect(Registry.serialize(Registry.get("Stump"))).toBe("Stump");
  });
});

// ── Serializer behaviour ──────────────────────────────────────────────────────

describe.each([
  "Alder",
  "Cactus",
  "Cypress",
  "Elm",
  "Fir",
  "Hemlock",
  "Maple",
  "Oak",
  "Spruce",
  "Willow",
  "Stump",
])("%s serializer", (typeId) => {
  it("tag() is 'Trees'", () => {
    expect(Registry.getExample(typeId).constructor.SERIALIZER.tag()).toBe(
      "Trees",
    );
  });

  it("create() returns a fresh instance", () => {
    const a = Registry.getExample(typeId);
    const b = Registry.getExample(typeId);
    expect(a).not.toBe(b);
    expect(a.name).toBe(b.name);
  });
});
