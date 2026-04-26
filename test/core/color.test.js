import { describe, it, expect } from "vitest";
import {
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

describe("color constants", () => {
  it("exports standard CSS colors", () => {
    expect(RED).toBe("#FF0000");
    expect(BLUE).toBe("#0000FF");
  });

  it("exports game-specific colors", () => {
    expect(GRASS).toBe("#1DC943");
    expect(LAVA).toBe("#A50F15");
  });

  it("NONE is black (null-object sentinel)", () => {
    expect(NONE).toBe("#000000");
  });
});

describe("colorByName", () => {
  it("looks up by lowercase name", () => {
    expect(colorByName("red")).toBe("#FF0000");
  });

  it("looks up by capitalized name", () => {
    expect(colorByName("Red")).toBe("#FF0000");
  });

  it("looks up multi-word names case-insensitively", () => {
    expect(colorByName("slate blue")).toBe("#6A5ACD");
    expect(colorByName("Slate Blue")).toBe("#6A5ACD");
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
    const result = frozenColor("#FF0000"); // red
    expect(result).toMatch(/^rgb\(/);
    // avg of 255,0,0 = 85, +150 = 235
    expect(result).toBe("rgb(235,235,235)");
  });
});

describe("burntColor", () => {
  it("darkens and shifts a color toward brown", () => {
    const result = burntColor("#FF0000"); // red
    // r: 255*0.42=107, g: 0*0.21=0, b: 0*0.06=0
    expect(result).toBe("rgb(107,0,0)");
  });
});
