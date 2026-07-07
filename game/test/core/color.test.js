import { describe, it, expect } from "vitest";
import {
  Color,
  RED,
  BLUE,
  NONE,
  GRASS,
  LAVA,
  SLATEBLUE,
  WHITE,
  colorByName,
  nameByColor,
  allColors,
  frozenColor,
  burntColor,
  randomColor,
} from "../../src/core/color.ts";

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

describe("Color constructor — register param", () => {
  it("registers by default", () => {
    const c = new Color("Test Registered Color", "#123123");
    expect(colorByName("Test Registered Color")).toBe(c);
    expect(nameByColor("#123123")).toBe(c);
  });

  it("does not register into byName/byHex when register is false", () => {
    const before = allColors().size;
    const c = new Color("Test Unregistered Color", "#654654", false);
    expect(allColors().size).toBe(before);
    expect(colorByName("Test Unregistered Color")).toBeNull();
    expect(nameByColor("#654654")).toBeNull();
    expect(c.hex).toBe("#654654");
  });

  it("still behaves like a normal Color (toString) when unregistered", () => {
    const c = new Color("", "rgb(1,2,3)", false);
    expect(String(c)).toBe("rgb(1,2,3)");
  });
});

describe("colorByName", () => {
  it("returns the same singleton for lowercase name", () => {
    expect(colorByName("red")).toBe(RED);
  });

  it("returns the same singleton for capitalized name", () => {
    expect(colorByName("Red")).toBe(RED);
  });

  it("returns null for unknown names", () => {
    expect(colorByName("notacolor")).toBeNull();
  });

  it("returns null for empty input", () => {
    expect(colorByName("")).toBeNull();
    expect(colorByName(null)).toBeNull();
  });

  it("resolves multi-word names case-insensitively", () => {
    expect(colorByName("slate blue")).toBe(SLATEBLUE);
    expect(colorByName("Slate Blue")).toBe(SLATEBLUE);
  });
});

describe("frozenColor", () => {
  it("lightens a color toward white", () => {
    const result = frozenColor(RED);
    expect(result).toMatch(/^rgb\(/);
    // avg of 255,0,0 = 85, +150 = 235
    expect(result).toBe("rgb(235,235,235)");
  });

  it("clamps the lightened value to 255", () => {
    // WHITE is #FFFFFF: avg = floor(765/3)+150 = 255+150, clamped to 255
    expect(frozenColor(WHITE)).toBe("rgb(255,255,255)");
  });
});

describe("burntColor", () => {
  it("darkens and shifts a color toward brown", () => {
    const result = burntColor(RED);
    // r: 255*0.42=107, g: 0*0.21=0, b: 0*0.06=0
    expect(result).toBe("rgb(107,0,0)");
  });

  it("applies per-channel factors to all channels", () => {
    // WHITE is #FFFFFF: r=floor(255*0.42)=107, g=floor(255*0.21)=53, b=floor(255*0.06)=15
    expect(burntColor(WHITE)).toBe("rgb(107,53,15)");
  });
});

describe("nameByColor", () => {
  it("returns the Color instance for a known hex", () => {
    expect(nameByColor("#FF0000")).toBe(RED);
    expect(nameByColor("#0000FF")).toBe(BLUE);
  });

  it("returns null for an unknown hex", () => {
    expect(nameByColor("#123456")).toBeNull();
  });

  it("returns null for falsy input", () => {
    expect(nameByColor(null)).toBeNull();
    expect(nameByColor("")).toBeNull();
  });
});

describe("allColors", () => {
  it("returns a Map", () => {
    expect(allColors()).toBeInstanceOf(Map);
  });

  it("contains known color entries by their registered name", () => {
    const map = allColors();
    expect(map.get("Red")).toBe(RED);
    expect(map.get("Blue")).toBe(BLUE);
    expect(map.get("None")).toBe(NONE);
  });

  it("returns a defensive copy each call", () => {
    const map1 = allColors();
    const map2 = allColors();
    expect(map1).not.toBe(map2);
    map1.clear();
    expect(allColors().size).toBeGreaterThan(0);
  });

  it("has a large number of colors registered", () => {
    expect(allColors().size).toBeGreaterThan(100);
  });
});

describe("randomColor", () => {
  it("returns a Color instance", () => {
    expect(randomColor()).toBeInstanceOf(Color);
  });

  it("always returns a color that exists in allColors", () => {
    const map = allColors();
    for (let i = 0; i < 20; i++) {
      const color = randomColor();
      expect(map.has(color.name)).toBe(true);
    }
  });
});
