import { describe, it, expect } from "vitest";
import {
  Color,
  RED,
  BLUE,
  NONE,
  GRASS,
  LAVA,
  SLATEBLUE,
  colorByName,
  frozenColor,
  burntColor,
} from "../../src/core/color.js";

describe("Color class", () => {
  it("RED is a Color instance", () => {
    expect(RED).toBeInstanceOf(Color);
  });

  it("RED has correct name and hex", () => {
    expect(RED.name).toBe("Red");
    expect(RED.hex).toBe("#FF0000");
  });

  it("BLUE has correct name and hex", () => {
    expect(BLUE.name).toBe("Blue");
    expect(BLUE.hex).toBe("#0000FF");
  });

  it("toString() returns the hex string", () => {
    expect(RED.toString()).toBe("#FF0000");
    expect(String(RED)).toBe("#FF0000");
  });

  it("NONE is a Color instance with name None and hex #000000", () => {
    expect(NONE).toBeInstanceOf(Color);
    expect(NONE.name).toBe("None");
    expect(NONE.hex).toBe("#000000");
  });

  it("exports game-specific colors as Color instances", () => {
    expect(GRASS).toBeInstanceOf(Color);
    expect(GRASS.hex).toBe("#1DC943");
    expect(LAVA).toBeInstanceOf(Color);
    expect(LAVA.hex).toBe("#A50F15");
  });
});

describe("colorByName", () => {
  it("returns the same singleton for lowercase name", () => {
    expect(colorByName("red")).toBe(RED);
  });

  it("returns the same singleton for capitalized name", () => {
    expect(colorByName("Red")).toBe(RED);
  });

  it("returns the same singleton for multi-word names case-insensitively", () => {
    expect(colorByName("slate blue")).toBe(SLATEBLUE);
    expect(colorByName("Slate Blue")).toBe(SLATEBLUE);
    expect(colorByName("slateblue")).toBe(SLATEBLUE);
  });

  it("returns null for unknown names", () => {
    expect(colorByName("notacolor")).toBeNull();
  });

  it("returns null for empty input", () => {
    expect(colorByName("")).toBeNull();
    expect(colorByName(null)).toBeNull();
  });
});

describe("frozenColor", () => {
  it("lightens a color toward white", () => {
    const result = frozenColor(RED);
    expect(result).toMatch(/^rgb\(/);
    // avg of 255,0,0 = 85, +150 = 235
    expect(result).toBe("rgb(235,235,235)");
  });
});

describe("burntColor", () => {
  it("darkens and shifts a color toward brown", () => {
    const result = burntColor(RED);
    // r: 255*0.42=107, g: 0*0.21=0, b: 0*0.06=0
    expect(result).toBe("rgb(107,0,0)");
  });
});
